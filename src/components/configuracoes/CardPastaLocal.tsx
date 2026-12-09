import { useEffect, useState, useCallback } from 'react';
import {
  FolderOpen,
  FolderCheck,
  ShieldAlert,
  RefreshCw,
  Unlink,
  AlertTriangle,
} from 'lucide-react';
import {
  obterStatusPastaLocal,
  selecionarPastaTrabalho,
  garantirPermissaoPasta,
  removerHandlePasta,
  type StatusPastaLocal,
} from '../../storage/pastaLocalStorage';

export function CardPastaLocal() {
  const [status, setStatus] = useState<StatusPastaLocal>({
    estado: 'nao_configurada',
    nomePasta: null,
  });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const atualizarStatus = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await obterStatusPastaLocal();
      setStatus(res);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    atualizarStatus();
  }, [atualizarStatus]);

  const handleEscolherPasta = async () => {
    setErro(null);
    try {
      await selecionarPastaTrabalho();
      await atualizarStatus();
      window.dispatchEvent(new Event('bt-pasta-local-updated'));
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        setErro('Não foi possível vincular a pasta selecionada.');
      }
    }
  };

  const handleReconectar = async () => {
    setErro(null);
    try {
      const handle = await garantirPermissaoPasta(true);
      if (!handle) {
        setErro('Permissão negada pelo navegador. Tente selecionar a pasta novamente.');
      }
      await atualizarStatus();
      window.dispatchEvent(new Event('bt-pasta-local-updated'));
    } catch {
      setErro('Erro ao solicitar permissão da pasta.');
    }
  };

  const handleDesvincular = async () => {
    setErro(null);
    await removerHandlePasta();
    await atualizarStatus();
    window.dispatchEvent(new Event('bt-pasta-local-updated'));
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400 shrink-0">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pasta Local de Arquivos (Fotos e Comprovantes)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
              Define o diretório no computador onde as fotos e comprovantes de viagens, abastecimentos e manutenções serão gravados diretamente, sem ocupar espaço no navegador.
            </p>
          </div>
        </div>

        {/* Badge de Estado */}
        {!carregando && (
          <div>
            {status.estado === 'autorizada' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                <FolderCheck className="w-3.5 h-3.5" />
                Conectada
              </span>
            )}

            {status.estado === 'pendente_autorizacao' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                <ShieldAlert className="w-3.5 h-3.5" />
                Aguardando Permissão
              </span>
            )}

            {status.estado === 'nao_configurada' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                Não configurada
              </span>
            )}
          </div>
        )}
      </div>

      {/* Área de Status Detalhado */}
      {status.estado === 'nao_suportado' ? (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Este navegador não suporta acesso direto a pastas locais. Utilize Google Chrome, Microsoft Edge ou Brave para habilitar este recurso.
          </span>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Diretório Vinculado
            </div>
            <div className="text-sm font-mono font-bold text-slate-800 dark:text-slate-200">
              {status.nomePasta ? `/${status.nomePasta}` : 'Nenhuma pasta selecionada'}
            </div>
            {status.estado === 'pendente_autorizacao' && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 pt-0.5">
                Por segurança do navegador, clique em <strong>Reautorizar Acesso</strong> para liberar leitura e gravação nesta sessão.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {status.estado === 'pendente_autorizacao' && (
              <button
                type="button"
                onClick={handleReconectar}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reautorizar Acesso
              </button>
            )}

            <button
              type="button"
              onClick={handleEscolherPasta}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-brand-contrast inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              {status.nomePasta ? 'Alterar Pasta' : 'Selecionar Pasta'}
            </button>

            {status.nomePasta && (
              <button
                type="button"
                onClick={handleDesvincular}
                title="Desvincular pasta"
                className="h-9 px-3 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
                Desvincular
              </button>
            )}
          </div>
        </div>
      )}

      {erro && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400">
          {erro}
        </p>
      )}
    </div>
  );
}