import { useEffect, useMemo, useState } from 'react';
import {
  X,
  ArrowUpDown,
  Check,
  AlertCircle,
  CalendarArrowDown,
  CalendarArrowUp,
} from 'lucide-react';

interface ModalOrdenarPorDataProps {
  aberto: boolean;
  onFechar: () => void;
}

type DirecaoOrdenacao = 'desc' | 'asc';

interface ColecaoAnalisada {
  chaveStorage: string;
  titulo: string;
  campoData: string;
  campoDesempate: string;
  totalItens: number;
  foraDeOrdem: boolean;
  amostraAntes: string[];
  amostraDepois: string[];
  itensOrdenados: Record<string, unknown>[];
}

const COLECOES_COM_DATA = [
  {
    chaveStorage: 'bt_viagens',
    titulo: 'Viagens Ativas',
    campoData: 'data',
    campoDesempate: 'dataCriacao',
  },
  {
    chaveStorage: 'bt_viagens_arquivadas',
    titulo: 'Viagens Arquivadas',
    campoData: 'data',
    campoDesempate: 'dataCriacao',
  },
  {
    chaveStorage: 'bt_recebimentos',
    titulo: 'Recebimentos',
    campoData: 'dataPagamento',
    campoDesempate: 'criadoEm',
  },
  {
    chaveStorage: 'bt_abastecimentos',
    titulo: 'Abastecimentos',
    campoData: 'data',
    campoDesempate: 'criadoEm',
  },
  {
    chaveStorage: 'bt_manutencoes',
    titulo: 'Manutenções',
    campoData: 'data',
    campoDesempate: 'criadoEm',
  },
  {
    chaveStorage: 'bt_pedagios_lancamentos',
    titulo: 'Pedágios Lançados',
    campoData: 'data',
    campoDesempate: 'criadoEm',
  },
  {
    chaveStorage: 'bt_carteira_movimentos',
    titulo: 'Extrato da Carteira',
    campoData: 'data',
    campoDesempate: 'criadoEm',
  },
];

function extrairDataComparavel(
  item: Record<string, unknown>,
  campoPrincipal: string
): string {
  const candidatos = [
    item[campoPrincipal],
    item.data,
    item.dataPagamento,
    item.criadoEm,
    item.dataCriacao,
  ];
  for (const val of candidatos) {
    if (typeof val === 'string' && val.trim()) {
      return val.trim().slice(0, 10);
    }
  }
  return '';
}

function formatarDataCurta(iso: string): string {
  if (!iso) return 'Sem data';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

export function ModalOrdenarPorData({
  aberto,
  onFechar,
}: ModalOrdenarPorDataProps) {
  const [direcao, setDirecao] = useState<DirecaoOrdenacao>('desc');
  const [concluido, setConcluido] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setConcluido(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aberto, onFechar]);

  const analise = useMemo<ColecaoAnalisada[]>(() => {
    if (!aberto) return [];

    const resultado: ColecaoAnalisada[] = [];

    for (const cfg of COLECOES_COM_DATA) {
      const bruto = localStorage.getItem(cfg.chaveStorage);
      if (!bruto) continue;

      let lista: unknown;
      try {
        lista = JSON.parse(bruto);
      } catch {
        continue;
      }

      if (!Array.isArray(lista) || lista.length === 0) continue;

      const registros = lista as Record<string, unknown>[];

      const ordenados = [...registros].sort((a, b) => {
        const dataA = extrairDataComparavel(a, cfg.campoData);
        const dataB = extrairDataComparavel(b, cfg.campoData);

        const cmp =
          direcao === 'desc'
            ? dataB.localeCompare(dataA)
            : dataA.localeCompare(dataB);

        if (cmp !== 0) return cmp;

        const desempA = String(a[cfg.campoDesempate] || '');
        const desempB = String(b[cfg.campoDesempate] || '');
        return direcao === 'desc'
          ? desempB.localeCompare(desempA)
          : desempA.localeCompare(desempB);
      });

      const foraDeOrdem = registros.some(
        (item, idx) => JSON.stringify(item) !== JSON.stringify(ordenados[idx])
      );

      resultado.push({
        chaveStorage: cfg.chaveStorage,
        titulo: cfg.titulo,
        campoData: cfg.campoData,
        campoDesempate: cfg.campoDesempate,
        totalItens: registros.length,
        foraDeOrdem,
        amostraAntes: registros
          .slice(0, 5)
          .map((i) => formatarDataCurta(extrairDataComparavel(i, cfg.campoData))),
        amostraDepois: ordenados
          .slice(0, 5)
          .map((i) => formatarDataCurta(extrairDataComparavel(i, cfg.campoData))),
        itensOrdenados: ordenados,
      });
    }

    return resultado;
  }, [aberto, direcao, concluido]);

  const colecoesDesordenadas = analise.filter((c) => c.foraDeOrdem);

  const handleAplicarOrdenacao = () => {
    for (const col of colecoesDesordenadas) {
      localStorage.setItem(
        col.chaveStorage,
        JSON.stringify(col.itensOrdenados)
      );
    }
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('bt-recebimentos-updated'));
    setConcluido(true);
  };

  if (!aberto) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onFechar}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 dark:bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400">
              <ArrowUpDown className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Organizar Registros por Data
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reordena os arrays salvos no armazenamento local e no arquivo JSON de backup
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

        {/* Corpo */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Seletor de Ordem */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setDirecao('desc');
                setConcluido(false);
              }}
              className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                direcao === 'desc'
                  ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'
              }`}
            >
              <CalendarArrowDown className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Mais recentes primeiro (Decrescente)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ex.: Dia 12 antes do dia 8 (padrão da interface)
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setDirecao('asc');
                setConcluido(false);
              }}
              className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                direcao === 'asc'
                  ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40'
              }`}
            >
              <CalendarArrowUp className="w-4 h-4 text-brand-500 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Mais antigas primeiro (Cronológica)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ex.: Dia 8 antes do dia 12 (ordem do calendário)
                </div>
              </div>
            </button>
          </div>

          {concluido && (
            <div className="flex items-center gap-2 text-xs font-medium px-3.5 py-2.5 rounded-lg border bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                Registros organizados com sucesso! Ao exportar o backup .json agora, os itens já sairão nessa ordem.
              </span>
            </div>
          )}

          {/* Diagnóstico Antes x Depois */}
          {analise.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-800 rounded-xl">
              Nenhuma coleção com registros encontrada no armazenamento local.
            </div>
          ) : colecoesDesordenadas.length === 0 ? (
            <div className="flex items-center gap-2 text-xs font-medium px-3.5 py-3 rounded-xl border bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              <Check className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                Todas as {analise.length} coleções verificadas já estão perfeitamente ordenadas nessa direção.
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {colecoesDesordenadas.length}{' '}
                  {colecoesDesordenadas.length === 1
                    ? 'coleção precisa de reorganização:'
                    : 'coleções precisam de reorganização:'}
                </span>
              </div>

              {colecoesDesordenadas.map((col) => (
                <div
                  key={col.chaveStorage}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {col.titulo}{' '}
                      <code className="font-normal text-[11px] text-slate-400">
                        ({col.chaveStorage})
                      </code>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {col.totalItens} registros
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                      <span className="block text-[10px] uppercase text-slate-400 mb-0.5">
                        Ordem Atual (Primeiros)
                      </span>
                      <span className="text-red-600 dark:text-red-400">
                        {col.amostraAntes.join(' → ')}
                      </span>
                    </div>

                    <div className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                      <span className="block text-[10px] uppercase text-slate-400 mb-0.5">
                        Nova Ordem (Primeiros)
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {col.amostraDepois.join(' → ')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={onFechar}
            className="h-9 px-4 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Fechar
          </button>

          <button
            type="button"
            disabled={colecoesDesordenadas.length === 0}
            onClick={handleAplicarOrdenacao}
            className="h-9 px-4 rounded-xl text-xs font-semibold bg-brand-500 hover:bg-brand-600 text-brand-contrast inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            Aplicar Ordenação
          </button>
        </div>
      </div>
    </div>
  );
}