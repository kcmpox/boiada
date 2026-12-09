import { useRef, useState, useEffect } from 'react';
import {
  X,
  Paperclip,
  Upload,
  FileText,
  Image as ImageIcon,
  Eye,
  Trash2,
  FolderX,
  Loader2,
} from 'lucide-react';
import type { Viagem } from '../../storage/viagensStorage';
import {
  salvarArquivoNaPasta,
  lerArquivoDaPasta,
  obterStatusPastaLocal,
} from '../../storage/pastaLocalStorage';

export interface AnexoViagem {
  id: string;
  nomeOriginal: string;
  caminhoRelativo: string;
  tipoMime: string;
  tamanhoBytes: number;
  adicionadoEm: string;
}

interface ModalAnexosViagemProps {
  viagem: Viagem | null;
  somenteLeitura?: boolean;
  onSalvarAnexos: (viagemId: string, anexosAtualizados: AnexoViagem[]) => void;
  onFechar: () => void;
}

function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ModalAnexosViagem({
  viagem,
  somenteLeitura = false,
  onSalvarAnexos,
  onFechar,
}: ModalAnexosViagemProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pastaConfigurada, setPastaConfigurada] = useState<boolean>(true);

  const anexos: AnexoViagem[] = (viagem as any)?.anexos || [];

  useEffect(() => {
    if (!viagem) return;
    setErro(null);
    obterStatusPastaLocal().then((st) => {
      setPastaConfigurada(
        st.estado !== 'nao_configurada' && st.estado !== 'nao_suportado'
      );
    });
  }, [viagem]);

  useEffect(() => {
    if (!viagem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viagem, onFechar]);

  if (!viagem) return null;

  const handleSelecionarArquivos = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setEnviando(true);
    setErro(null);

    try {
      const novosAnexos: AnexoViagem[] = [];

      for (const file of files) {
        const ext = file.name.includes('.')
          ? file.name.slice(file.name.lastIndexOf('.'))
          : '';
        const baseLimpa = file.name
          .replace(ext, '')
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 35);
        const nomeSeguro = `${viagem.data || 'viagem'}_${baseLimpa}_${Date.now()}${ext}`;
        const subpasta = file.type.startsWith('image/') ? 'fotos' : 'comprovantes';

        const caminhoRelativo = await salvarArquivoNaPasta(
          subpasta,
          nomeSeguro,
          file
        );

        novosAnexos.push({
          id: crypto.randomUUID(),
          nomeOriginal: file.name,
          caminhoRelativo,
          tipoMime: file.type || 'application/octet-stream',
          tamanhoBytes: file.size,
          adicionadoEm: new Date().toISOString(),
        });
      }

      onSalvarAnexos(viagem.id, [...anexos, ...novosAnexos]);
    } catch (err: any) {
      setErro(
        err?.message ||
          'Não foi possível gravar o arquivo. Verifique a permissão da pasta em Configurações.'
      );
    } finally {
      setEnviando(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleVisualizar = async (anexo: AnexoViagem) => {
    setErro(null);
    const arquivo = await lerArquivoDaPasta(anexo.caminhoRelativo);
    if (!arquivo) {
      setErro(
        'Arquivo não encontrado ou pasta sem permissão nesta sessão. Reautorize em Configurações > Controle de Dados.'
      );
      return;
    }
    const url = URL.createObjectURL(arquivo);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleExcluirAnexo = (anexoId: string) => {
    const atualizados = anexos.filter((a) => a.id !== anexoId);
    onSalvarAnexos(viagem.id, atualizados);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onFechar}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 dark:bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400">
              <Paperclip className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Anexos da Viagem
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs sm:max-w-sm">
                {viagem.localEmbarque}
                {viagem.localDesembarque ? ` → ${viagem.localDesembarque}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onFechar}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {!pastaConfigurada && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 text-xs text-amber-800 dark:text-amber-300">
              <FolderX className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Nenhuma pasta local vinculada. Vá em <strong>Configurações → Controle de Dados</strong> e selecione uma pasta no computador antes de anexar arquivos.
              </span>
            </div>
          )}

          {!somenteLeitura && (
            <div>
              <button
                type="button"
                disabled={enviando || !pastaConfigurada}
                onClick={() => inputRef.current?.click()}
                className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-500 bg-slate-50/60 dark:bg-slate-900/40 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer disabled:opacity-50"
              >
                {enviando ? (
                  <Loader2 className="w-5 h-5 text-brand-500 animate-spin" />
                ) : (
                  <Upload className="w-5 h-5 text-brand-500" />
                )}
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {enviando
                    ? 'Gravando na pasta local...'
                    : 'Clique para anexar comprovantes, canhotos ou fotos'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  PDF, JPG, PNG ou WebP • Salvo direto na sua pasta do PC
                </span>
              </button>

              <input
                ref={inputRef}
                type="file"
                multiple
                accept="image/*,.pdf,application/pdf"
                onChange={handleSelecionarArquivos}
                className="hidden"
              />
            </div>
          )}

          {erro && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/25 text-xs text-red-700 dark:text-red-400">
              {erro}
            </div>
          )}

          {/* Lista de Arquivos Anexados */}
          {anexos.length === 0 ? (
            <p className="text-xs text-center text-slate-500 dark:text-slate-400 py-4">
              Nenhum arquivo anexado nesta viagem.
            </p>
          ) : (
            <div className="space-y-2">
              {anexos.map((anexo) => {
                const isImagem = anexo.tipoMime.startsWith('image/');
                return (
                  <div
                    key={anexo.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-500 shrink-0">
                        {isImagem ? (
                          <ImageIcon className="w-4 h-4" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {anexo.nomeOriginal}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {anexo.caminhoRelativo} • {formatarTamanho(anexo.tamanhoBytes)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleVisualizar(anexo)}
                        title="Abrir arquivo"
                        className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {!somenteLeitura && (
                        <button
                          type="button"
                          onClick={() => handleExcluirAnexo(anexo.id)}
                          title="Remover anexo do card"
                          className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 flex justify-end">
          <button
            type="button"
            onClick={onFechar}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}