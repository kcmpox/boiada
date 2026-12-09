import { useRef, useState, useEffect, useCallback } from 'react';
import {
  Download,
  Upload,
  Check,
  AlertCircle,
  FolderSync,
  FolderOpen,
  FolderCheck,
  ShieldAlert,
  RefreshCw,
  Unlink,
  AlertTriangle,
  ShieldCheck,
  CopyCheck,
  CalendarClock,
  ArrowUpDown,
} from 'lucide-react';
import {
  gerarPayloadBackup,
  importarPayloadBackup,
} from '../../storage/configuracoesStorage';
import {
  obterStatusPastaLocal,
  selecionarPastaTrabalho,
  garantirPermissaoPasta,
  removerHandlePasta,
  type StatusPastaLocal,
} from '../../storage/pastaLocalStorage';
import { ModalRegistrosDuplicados } from './verificacao_dados/ModalRegistrosDuplicados';
import { ModalOrdenarPorData } from './verificacao_dados/ModalOrdenarPorData';

export function SecaoControleDados() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [modalDuplicadosAberto, setModalDuplicadosAberto] = useState(false);
  const [modalOrdenarDataAberto, setModalOrdenarDataAberto] = useState(false);
  const [mensagem, setMensagem] = useState<{
    tipo: 'sucesso' | 'erro';
    texto: string;
  } | null>(null);

  // Estados da Pasta Local (File System Access API)
  const [statusPasta, setStatusPasta] = useState<StatusPastaLocal>({
    estado: 'nao_configurada',
    nomePasta: null,
  });
  const [carregandoPasta, setCarregandoPasta] = useState(true);
  const [erroPasta, setErroPasta] = useState<string | null>(null);

  const atualizarStatusPasta = useCallback(async () => {
    setCarregandoPasta(true);
    try {
      const res = await obterStatusPastaLocal();
      setStatusPasta(res);
    } finally {
      setCarregandoPasta(false);
    }
  }, []);

  useEffect(() => {
    atualizarStatusPasta();
  }, [atualizarStatusPasta]);

  const handleSelecionarPasta = async () => {
    setErroPasta(null);
    try {
      await selecionarPastaTrabalho();
      await atualizarStatusPasta();
      window.dispatchEvent(new Event('bt-pasta-local-updated'));
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        setErroPasta('Não foi possível vincular a pasta selecionada.');
      }
    }
  };

  const handleReautorizarPasta = async () => {
    setErroPasta(null);
    try {
      const handle = await garantirPermissaoPasta(true);
      if (!handle) {
        setErroPasta(
          'Permissão negada pelo navegador. Tente selecionar a pasta novamente.'
        );
      }
      await atualizarStatusPasta();
      window.dispatchEvent(new Event('bt-pasta-local-updated'));
    } catch {
      setErroPasta('Erro ao solicitar permissão da pasta.');
    }
  };

  const handleDesvincularPasta = async () => {
    setErroPasta(null);
    await removerHandlePasta();
    await atualizarStatusPasta();
    window.dispatchEvent(new Event('bt-pasta-local-updated'));
  };

  const handleExportarDados = () => {
    try {
      const payload = gerarPayloadBackup();

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dataFormatada = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `backup-${dataFormatada}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setMensagem({
        tipo: 'sucesso',
        texto: 'Backup exportado com sucesso!',
      });
    } catch {
      setMensagem({
        tipo: 'erro',
        texto: 'Não foi possível exportar os dados.',
      });
    }
  };

  const handleImportarArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        importarPayloadBackup(event.target?.result as string);

        setMensagem({
          tipo: 'sucesso',
          texto: 'Dados importados! Recarregando aplicação...',
        });

        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } catch {
        setMensagem({
          tipo: 'erro',
          texto: 'Arquivo inválido. Selecione um backup JSON válido do sistema.',
        });
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };

    reader.readAsText(arquivo);
  };

  return (
    <div className="space-y-5">
      {/* 1. Card: Backup do LocalStorage */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Backup e Restauração de Dados
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Exporte todos os cadastros, viagens, despesas e configurações em um arquivo{' '}
            <code className="text-brand-600 dark:text-brand-400">.json</code> ou restaure uma
            cópia salva anteriormente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportarDados}
            className="h-9 px-4 rounded-lg text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-brand-contrast shadow-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar Dados (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-4 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Importar Dados (.json)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportarArquivo}
            className="hidden"
          />
        </div>

        {mensagem && (
          <div
            className={`flex items-center gap-2 text-xs font-medium px-3.5 py-2.5 rounded-lg border ${
              mensagem.tipo === 'sucesso'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-400'
            }`}
          >
            {mensagem.tipo === 'sucesso' ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{mensagem.texto}</span>
          </div>
        )}
      </div>

      {/* 2. Card: Pasta Local de Imagens e Comprovantes */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400 shrink-0">
              <FolderSync className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pasta Local de Imagens e Comprovantes
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                Selecione uma pasta no computador para salvar fotos, comprovantes e relatórios diretamente no disco (via File System Access API), sem consumir o limite do{' '}
                <code className="text-brand-600 dark:text-brand-400">localStorage</code>.
              </p>
            </div>
          </div>

          {!carregandoPasta && (
            <div>
              {statusPasta.estado === 'autorizada' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                  <FolderCheck className="w-3.5 h-3.5" />
                  Conectada
                </span>
              )}

              {statusPasta.estado === 'pendente_autorizacao' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Aguardando Permissão
                </span>
              )}

              {statusPasta.estado === 'negada' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/25">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Permissão Negada
                </span>
              )}

              {statusPasta.estado === 'nao_configurada' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  Não configurada
                </span>
              )}
            </div>
          )}
        </div>

        {statusPasta.estado === 'nao_suportado' ? (
          <div className="flex items-center gap-2 text-xs font-medium px-3.5 py-2.5 rounded-lg border bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Este navegador não suporta acesso direto a pastas locais. Utilize Google Chrome, Microsoft Edge ou Brave para habilitar este recurso.
            </span>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Diretório Vinculado
              </div>
              <div className="text-sm font-mono font-bold text-slate-800 dark:text-slate-200">
                {statusPasta.nomePasta
                  ? `/${statusPasta.nomePasta}`
                  : 'Nenhuma pasta selecionada'}
              </div>
              {statusPasta.estado === 'pendente_autorizacao' && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 pt-0.5">
                  Por segurança do navegador, clique em <strong>Reautorizar Acesso</strong> para liberar leitura e gravação nesta sessão.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {statusPasta.estado === 'pendente_autorizacao' && (
                <button
                  type="button"
                  onClick={handleReautorizarPasta}
                  className="h-9 px-3.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reautorizar Acesso
                </button>
              )}

              <button
                type="button"
                onClick={handleSelecionarPasta}
                className="h-9 px-4 rounded-lg text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-brand-contrast shadow-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                {statusPasta.nomePasta ? 'Alterar Pasta' : 'Selecionar Pasta'}
              </button>

              {statusPasta.nomePasta && (
                <button
                  type="button"
                  onClick={handleDesvincularPasta}
                  title="Desvincular pasta"
                  className="h-9 px-3.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  Desvincular
                </button>
              )}
            </div>
          </div>
        )}

        {erroPasta && (
          <div className="flex items-center gap-2 text-xs font-medium px-3.5 py-2.5 rounded-lg border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{erroPasta}</span>
          </div>
        )}
      </div>

      {/* 3. Card: Verificação e Correção de Dados */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Verificação e Correção de Dados
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Ferramentas de diagnóstico para localizar inconsistências no armazenamento local e corrigir registros manualmente com confirmação antes e depois.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          {/* Funcionalidade 1: Registros Duplicados */}
          <button
            type="button"
            onClick={() => setModalDuplicadosAberto(true)}
            className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-brand-500 hover:bg-brand-50/40 dark:hover:bg-brand-500/10 text-left transition-all cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 group-hover:text-brand-500 shrink-0 transition-colors">
              <CopyCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Procurar Registros Duplicados
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                Verifica viagens e demais coleções em busca de IDs repetidos, exibindo o card e o JSON para editar ou apagar cópias.
              </p>
            </div>
          </button>

          {/* Funcionalidade 2: Organizar Dados por Data */}
          <button
            type="button"
            onClick={() => setModalOrdenarDataAberto(true)}
            className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-brand-500 hover:bg-brand-50/40 dark:hover:bg-brand-500/10 text-left transition-all cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 group-hover:text-brand-500 shrink-0 transition-colors">
              <ArrowUpDown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Organizar Registros por Data
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                Reordena viagens, recebimentos e despesas pela data do lançamento para manter o armazenamento e o backup .json organizados.
              </p>
            </div>
          </button>

          {/* Funcionalidade 3: Viagens sem Previsão de Recebimento (Em Construção) */}
          <div className="flex items-start gap-3 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 text-left opacity-75">
            <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-400 shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
                  Viagens sem Previsão de Recebimento
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  Em construção
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                Identificará viagens ativas sem data prevista de recebimento preenchida para recálculo automático.
              </p>
            </div>
          </div>
        </div>
      </div>

      <ModalRegistrosDuplicados
        aberto={modalDuplicadosAberto}
        onFechar={() => setModalDuplicadosAberto(false)}
      />

      <ModalOrdenarPorData
        aberto={modalOrdenarDataAberto}
        onFechar={() => setModalOrdenarDataAberto(false)}
      />
    </div>
  );
}