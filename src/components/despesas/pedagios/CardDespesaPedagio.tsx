import { useState, useMemo } from 'react';
import {
  Milestone,
  Calendar,
  Truck,
  User,
  Radio,
  Wallet,
  AlertTriangle,
  Pencil,
  FileJson,
  Archive,
  RotateCcw,
  Trash2,
  Wrench,
  X,
  Layers,
  MapPin,
  Navigation,
  Ungroup,
  Unlink,
  Crown,
} from 'lucide-react';
import {
  type DespesaPedagio,
  RESPONSAVEIS_PAGAMENTO_PEDAGIO,
  lerDespesasPedagios,
  separarRegistroDoGrupoPedagio,
  desagruparTodosPedagios,
  definirRegistroPrincipalDoGrupo,
  obterStatusPagamentoPedagio,
  isPedagioPagoAutomaticamente,
} from '../../../storage/despesasPedagiosStorage';
import { type AnomaliaDuplicidadeTag } from '../../../storage/anomaliaPedagios';
import { despesaJaFoiPaga } from '../../../storage/recebimentosStorage';

type RegistroComGrupo = DespesaPedagio & {
  grupoDuplicidadeId?: string;
  idsAgrupados?: string[];
  agrupadoEmId?: string;
  registroPrincipalId?: string;
};

interface CardDespesaPedagioProps {
  passagem: DespesaPedagio;
  registrosGrupo?: DespesaPedagio[];
  nomeCaminhao?: string;
  nomeMotorista?: string;
  mapaCaminhoes?: Map<string, string>;
  mapaMotoristas?: Map<string, string>;
  anomalia?: AnomaliaDuplicidadeTag;
  onEditar: (passagem: DespesaPedagio) => void;
  onEditarJson: (passagem: DespesaPedagio) => void;
  onArquivar?: (passagem: DespesaPedagio) => void;
  onRestaurar?: (passagem: DespesaPedagio) => void;
  onExcluir: (passagem: DespesaPedagio) => void;
  onAtualizado?: () => void;
}

function formatarDataHora(iso?: string): string {
  if (!iso) return '—';
  const [dataParte, horaParte] = iso.split('T');
  const [ano, mes, dia] = (dataParte || '').split('-');
  if (!ano || !mes || !dia) return iso;
  return `${dia}/${mes}/${ano}${horaParte ? ` às ${horaParte.slice(0, 5)}` : ''}`;
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function rotuloResponsavel(valor?: string): string {
  if (!valor) return 'Não aplicável';
  return (
    RESPONSAVEIS_PAGAMENTO_PEDAGIO.find((r) => r.valor === valor)?.label ||
    valor
  );
}

function descreverOrigemValor(item: DespesaPedagio): string[] {
  const fontes: string[] = [];
  const temExcedente = (item.valorExcedentePagamento ?? 0) > 0;
  const debitoCarteira = item.utilizouSaldoCarteiraTag
    ? (item.valorDebitadoCarteiraTag ?? item.valor)
    : 0;

  if (debitoCarteira > 0) {
    fontes.push(`Carteira vale-pedágio (${formatarMoeda(debitoCarteira)})`);
  }

  if (!item.utilizouSaldoCarteiraTag || temExcedente) {
    const valorRestante = item.utilizouSaldoCarteiraTag
      ? item.valorExcedentePagamento!
      : item.valor;

    if (item.responsavelPagamento === 'frigorifico_desconta') {
      fontes.push(`Descontado pelo pagador (${formatarMoeda(valorRestante)})`);
    } else if (item.responsavelPagamento === 'minha_despesa') {
      fontes.push(`Minha despesa (${formatarMoeda(valorRestante)})`);
    } else if (item.responsavelPagamento === 'frigorifico_ressarce') {
      fontes.push(`Frigorífico ressarce (${formatarMoeda(valorRestante)})`);
    }
  }

  return fontes;
}

function AcoesRegistro({
  item,
  onEditar,
  onEditarJson,
  onArquivar,
  onRestaurar,
  onExcluir,
  onSeparar,
  compacto = false,
}: {
  item: DespesaPedagio;
  onEditar: (passagem: DespesaPedagio) => void;
  onEditarJson: (passagem: DespesaPedagio) => void;
  onArquivar?: (passagem: DespesaPedagio) => void;
  onRestaurar?: (passagem: DespesaPedagio) => void;
  onExcluir: (passagem: DespesaPedagio) => void;
  onSeparar?: (passagem: DespesaPedagio) => void;
  compacto?: boolean;
}) {
  const pad = compacto ? 'p-1.5' : 'p-2';
  const iconSize = compacto ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div className="flex flex-wrap items-center gap-1">
      {onSeparar && (
        <button
          type="button"
          onClick={() => onSeparar(item)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 text-[11px] font-semibold cursor-pointer"
        >
          <Unlink className="w-3 h-3" />
          separar registro
        </button>
      )}
      <button
        type="button"
        onClick={() => onEditar(item)}
        title="Editar passagem"
        className={`${pad} rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer`}
      >
        <Pencil className={iconSize} />
      </button>
      <button
        type="button"
        onClick={() => onEditarJson(item)}
        title="Editar JSON"
        className={`${pad} rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer`}
      >
        <FileJson className={iconSize} />
      </button>
      {onArquivar && (
        <button
          type="button"
          onClick={() => onArquivar(item)}
          title="Arquivar passagem"
          className={`${pad} rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer`}
        >
          <Archive className={iconSize} />
        </button>
      )}
      {onRestaurar && (
        <button
          type="button"
          onClick={() => onRestaurar(item)}
          title="Restaurar passagem"
          className={`${pad} rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer`}
        >
          <RotateCcw className={iconSize} />
        </button>
      )}
      <button
        type="button"
        onClick={() => onExcluir(item)}
        title="Excluir passagem"
        className={`${pad} rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer`}
      >
        <Trash2 className={iconSize} />
      </button>
    </div>
  );
}

export function CardDespesaPedagio({
  passagem,
  registrosGrupo,
  nomeCaminhao,
  nomeMotorista,
  mapaCaminhoes,
  mapaMotoristas,
  anomalia,
  onEditar,
  onEditarJson,
  onArquivar,
  onRestaurar,
  onExcluir,
  onAtualizado,
}: CardDespesaPedagioProps) {
  const [modalAnomaliaAberto, setModalAnomaliaAberto] = useState(false);

  const membrosGrupo = useMemo<DespesaPedagio[]>(() => {
    if (registrosGrupo && registrosGrupo.length > 1) {
      return registrosGrupo;
    }

    const reg = passagem as RegistroComGrupo;
    const idsRelacionados = new Set<string>([
      passagem.id,
      ...(reg.idsAgrupados || []),
      ...(reg.agrupadoEmId ? [reg.agrupadoEmId] : []),
    ]);

    const todos = lerDespesasPedagios() as RegistroComGrupo[];
    const encontrados = todos.filter(
      (item) =>
        idsRelacionados.has(item.id) ||
        (reg.grupoDuplicidadeId &&
          item.grupoDuplicidadeId === reg.grupoDuplicidadeId)
    );

    if (encontrados.length > 1) {
      return [...encontrados].sort((a, b) =>
        a.id === passagem.id ? -1 : b.id === passagem.id ? 1 : 0
      );
    }

    return [];
  }, [passagem, registrosGrupo]);

  const ehGrupo = membrosGrupo.length > 1;
  const paga = obterStatusPagamentoPedagio(passagem, despesaJaFoiPaga);
  const pagoAuto = isPedagioPagoAutomaticamente(passagem);
  const temAnomalia = Boolean(anomalia);

  const totalGrupo = useMemo(
    () =>
      Number(
        membrosGrupo.reduce((acc, item) => acc + item.valor, 0).toFixed(2)
      ),
    [membrosGrupo]
  );

  // Verifica se todos os registros do grupo pertencem ao mesmo caminhão (informado)
  const todosMesmoCaminhao = useMemo(() => {
    if (!ehGrupo) return false;
    const primeiroCaminhao = membrosGrupo[0]?.caminhaoId;
    if (!primeiroCaminhao) return false;
    return membrosGrupo.every(
      (m) => Boolean(m.caminhaoId) && String(m.caminhaoId) === String(primeiroCaminhao)
    );
  }, [ehGrupo, membrosGrupo]);

  const registroPrincipalId = useMemo(() => {
    if (!todosMesmoCaminhao) return undefined;
    const encontrado = membrosGrupo.find((m) => m.registroPrincipalId)
      ?.registroPrincipalId;
    return encontrado && membrosGrupo.some((m) => m.id === encontrado)
      ? encontrado
      : undefined;
  }, [todosMesmoCaminhao, membrosGrupo]);

  const resumoPagamentoAMais = useMemo(() => {
    if (!registroPrincipalId) return null;
    const extras = membrosGrupo.filter((m) => m.id !== registroPrincipalId);
    if (extras.length === 0) return null;

    const totalExcedente = Number(
      extras.reduce((acc, m) => acc + m.valor, 0).toFixed(2)
    );

    const detalhesOrigens = extras.map((m) => ({
      id: m.id,
      label: m.tagOperadora
        ? `${m.tagOperadora}${m.tagCodigo ? ` (${m.tagCodigo})` : ''}`
        : m.semParar
          ? 'Sem Parar'
          : 'Avulso',
      valor: m.valor,
      fontes: descreverOrigemValor(m),
    }));

    return {
      totalExcedente,
      detalhesOrigens,
    };
  }, [registroPrincipalId, membrosGrupo]);

  const handleSepararRegistro = (item: DespesaPedagio) => {
    separarRegistroDoGrupoPedagio(item.id, passagem.id);
    onAtualizado?.();
  };

  const handleDesagruparTodos = () => {
    desagruparTodosPedagios(passagem.id);
    onAtualizado?.();
  };

  const handleDefinirPrincipal = (item: DespesaPedagio) => {
    definirRegistroPrincipalDoGrupo(passagem.id, item.id);
    onAtualizado?.();
  };

  const modalAnomalia = modalAnomaliaAberto && anomalia && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
      onClick={() => setModalAnomaliaAberto(false)}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Gerir Anomalia — Em construção
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Janela avaliada: ±{anomalia.janelaMinutos} min
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModalAnomaliaAberto(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {anomalia.motivo}. A resolução automatizada (estorno de carteira,
          conciliação ou marcação de falso-positivo) ainda está em construção.
        </p>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-[11px] font-mono text-slate-500 dark:text-slate-400">
          Registros em conflito: {anomalia.conflitosIds.length}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setModalAnomaliaAberto(false)}
            className="h-9 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-brand-contrast text-xs font-semibold cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );

  // CARD DE GRUPO: cada registro em uma coluna expansível no hover/focus
  if (ehGrupo) {
    return (
      <>
        <article
          className={`rounded-2xl border bg-white dark:bg-slate-900/80 p-4 sm:p-5 shadow-xs space-y-4 ${
            temAnomalia
              ? 'border-rose-400/80 dark:border-rose-500/50 ring-1 ring-rose-500/20'
              : 'border-amber-400/70 dark:border-amber-500/40'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold">
                <Layers className="w-4 h-4" />
                Grupo de Pedágios ({membrosGrupo.length} registros)
              </span>

              {temAnomalia && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                  <AlertTriangle className="w-3 h-3" />
                  Duplicidade entre tags
                </span>
              )}

              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Passe o mouse sobre uma coluna para expandir
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDesagruparTodos}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Ungroup className="w-3.5 h-3.5" />
                desagrupar todos
              </button>

              {temAnomalia && (
                <button
                  type="button"
                  onClick={() => setModalAnomaliaAberto(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Gerir anomalia
                </button>
              )}

              <div className="text-right pl-1">
                <div className="text-[10px] uppercase font-semibold text-slate-400">
                  Soma do grupo
                </div>
                <div className="text-sm font-mono font-extrabold text-brand-600 dark:text-brand-400">
                  {formatarMoeda(totalGrupo)}
                </div>
              </div>
            </div>
          </div>

          {/* Resumo do cálculo de pagamento a mais quando o registro principal está definido */}
          {resumoPagamentoAMais && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-500/10 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-300">
                  <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  Pago a mais em duplicidade (além do registro principal):
                </span>
                <span className="text-sm font-mono font-extrabold text-amber-800 dark:text-amber-200">
                  {formatarMoeda(resumoPagamentoAMais.totalExcedente)}
                </span>
              </div>

              <div className="space-y-1 text-[11px] text-amber-950/90 dark:text-amber-100/90">
                {resumoPagamentoAMais.detalhesOrigens.map((det) => (
                  <div
                    key={det.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-white/75 dark:bg-slate-950/50 rounded-lg px-2.5 py-1.5 border border-amber-500/20"
                  >
                    <span>
                      <strong>{det.label}</strong> — origem:{' '}
                      {det.fontes.join(' + ')}
                    </span>
                    <span className="font-mono font-bold">
                      {formatarMoeda(det.valor)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col md:flex-row gap-3 items-stretch">
            {membrosGrupo.map((item, idx) => {
              const camLabel = item.caminhaoId
                ? mapaCaminhoes?.get(String(item.caminhaoId)) ||
                  (item.id === passagem.id ? nomeCaminhao : undefined) ||
                  `Caminhão #${item.caminhaoId}`
                : 'Sem caminhão';

              const motLabel = item.motoristaId
                ? mapaMotoristas?.get(String(item.motoristaId)) ||
                  (item.id === passagem.id ? nomeMotorista : undefined)
                : undefined;

              const itemPago = obterStatusPagamentoPedagio(
                item,
                despesaJaFoiPaga
              );
              const temExcedente = (item.valorExcedentePagamento ?? 0) > 0;
              const ehPrincipal = registroPrincipalId === item.id;

              return (
                <section
                  key={item.id}
                  tabIndex={0}
                  className={`group/col flex-1 min-w-0 md:hover:flex-[2.4] md:focus-within:flex-[2.4] transition-all duration-300 ease-out rounded-xl border p-4 flex flex-col justify-between gap-3 overflow-hidden ${
                    ehPrincipal
                      ? 'border-emerald-400/80 dark:border-emerald-500/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60'
                  }`}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase text-slate-400">
                          <span>Registro #{idx + 1}</span>
                          {ehPrincipal && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-sans font-bold normal-case">
                              <Crown className="w-2.5 h-2.5" />
                              Principal
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover/col:whitespace-normal">
                          {item.nomePedagio}
                        </h4>
                      </div>
                      <span className="text-sm font-mono font-extrabold text-brand-600 dark:text-brand-400 shrink-0">
                        {formatarMoeda(item.valor)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.tagOperadora ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
                          <Radio className="w-3 h-3" />
                          {item.tagOperadora}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {item.semParar ? 'Sem Parar' : 'Avulso'}
                        </span>
                      )}

                      {item.utilizouSaldoCarteiraTag && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          <Wallet className="w-3 h-3" />
                          Carteira
                        </span>
                      )}

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          itemPago
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {itemPago ? 'Pago' : 'Pendente'}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div className="flex items-center gap-1.5 truncate">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{formatarDataHora(item.dataHora)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Truck className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                        <span className="truncate">{camLabel}</span>
                      </div>
                    </div>

                    <div className="max-h-0 opacity-0 md:group-hover/col:max-h-60 md:group-hover/col:opacity-100 md:group-focus-within/col:max-h-60 md:group-focus-within/col:opacity-100 transition-all duration-300 space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.tagCodigo && (
                        <div>
                          Código da tag:{' '}
                          <strong className="font-mono text-slate-700 dark:text-slate-200">
                            {item.tagCodigo}
                          </strong>
                        </div>
                      )}
                      {motLabel && (
                        <div className="flex items-center gap-1.5">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{motLabel}</span>
                        </div>
                      )}
                      {(item.rodovia || item.km !== undefined) && (
                        <div className="flex items-center gap-1.5">
                          <Navigation className="w-3 h-3 text-slate-400" />
                          <span>
                            {item.rodovia || 'Rodovia'}
                            {item.km !== undefined ? ` • Km ${item.km}` : ''}
                            {item.cidade ? ` • ${item.cidade}` : ''}
                          </span>
                        </div>
                      )}
                      <div>
                        Pagamento:{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {!item.utilizouSaldoCarteiraTag || temExcedente
                            ? rotuloResponsavel(item.responsavelPagamento)
                            : 'Coberto pela carteira'}
                        </strong>
                      </div>
                      {item.utilizouSaldoCarteiraTag && (
                        <div>
                          Débito carteira:{' '}
                          <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                            {formatarMoeda(
                              item.valorDebitadoCarteiraTag ?? item.valor
                            )}
                          </strong>
                          {temExcedente && (
                            <>
                              {' '}
                              • Excedente:{' '}
                              <strong className="font-mono text-amber-600 dark:text-amber-400">
                                {formatarMoeda(item.valorExcedentePagamento!)}
                              </strong>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      {todosMesmoCaminhao && !ehPrincipal && (
                        <button
                          type="button"
                          onClick={() => handleDefinirPrincipal(item)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/20 text-[11px] font-semibold cursor-pointer"
                        >
                          <Crown className="w-3 h-3" />
                          Definir como principal
                        </button>
                      )}
                    </div>

                    <AcoesRegistro
                      item={item}
                      onEditar={onEditar}
                      onEditarJson={onEditarJson}
                      onArquivar={onArquivar}
                      onRestaurar={onRestaurar}
                      onExcluir={onExcluir}
                      onSeparar={handleSepararRegistro}
                      compacto
                    />
                  </div>
                </section>
              );
            })}
          </div>
        </article>

        {modalAnomalia}
      </>
    );
  }

  // CARD INDIVIDUAL: visual refinado e completo para registros únicos
  const temExcedente = (passagem.valorExcedentePagamento ?? 0) > 0;

  return (
    <>
      <article
        className={`rounded-2xl border bg-white dark:bg-slate-900/80 p-4 sm:p-5 shadow-xs space-y-4 transition-all ${
          temAnomalia
            ? 'border-rose-400/80 dark:border-rose-500/50 border-l-4 border-l-rose-500 ring-1 ring-rose-500/20'
            : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-500/10 border border-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400 shrink-0">
                <Milestone className="w-4 h-4" />
              </div>
              <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {passagem.nomePedagio}
              </h4>

              {passagem.tagOperadora ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300">
                  <Radio className="w-3 h-3" />
                  {passagem.tagOperadora}
                  {passagem.tagCodigo ? ` (${passagem.tagCodigo})` : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {passagem.semParar ? 'Sem Parar' : 'Avulso'}
                </span>
              )}

              {passagem.utilizouSaldoCarteiraTag && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  <Wallet className="w-3 h-3" />
                  Carteira da tag
                </span>
              )}

              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  paga
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                {paga ? 'Pago' : 'Pendente'}
                {pagoAuto ? ' (automático)' : ''}
              </span>

              {temAnomalia && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                  <AlertTriangle className="w-3 h-3" />
                  Duplicidade entre tags
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{formatarDataHora(passagem.dataHora)}</span>
              </div>

              {nomeCaminhao && (
                <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                  <Truck className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                  <span className="truncate">{nomeCaminhao}</span>
                </div>
              )}

              {nomeMotorista && (
                <div className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{nomeMotorista}</span>
                </div>
              )}

              {(passagem.rodovia || passagem.km !== undefined) && (
                <div className="inline-flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    {passagem.rodovia || 'Rodovia'}
                    {passagem.km !== undefined ? ` • Km ${passagem.km}` : ''}
                    {passagem.direcao ? ` (${passagem.direcao})` : ''}
                  </span>
                </div>
              )}

              {passagem.cidade && (
                <div className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{passagem.cidade}</span>
                </div>
              )}
            </div>
          </div>

          <div className="sm:text-right shrink-0 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Tarifa
            </div>
            <div className="text-base font-mono font-extrabold text-brand-600 dark:text-brand-400">
              {formatarMoeda(passagem.valor)}
            </div>
            {passagem.utilizouSaldoCarteiraTag && (
              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                Carteira:{' '}
                {formatarMoeda(
                  passagem.valorDebitadoCarteiraTag ?? passagem.valor
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {!passagem.utilizouSaldoCarteiraTag || temExcedente ? (
              <span className="text-slate-600 dark:text-slate-300">
                {temExcedente
                  ? `Excedente (${formatarMoeda(passagem.valorExcedentePagamento!)}): `
                  : 'Responsável: '}
                <strong className="text-slate-900 dark:text-white">
                  {rotuloResponsavel(passagem.responsavelPagamento)}
                </strong>
              </span>
            ) : (
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                Coberto integralmente pela carteira da tag
              </span>
            )}

            {temAnomalia && (
              <button
                type="button"
                onClick={() => setModalAnomaliaAberto(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                Gerir anomalia
              </button>
            )}
          </div>

          <AcoesRegistro
            item={passagem}
            onEditar={onEditar}
            onEditarJson={onEditarJson}
            onArquivar={onArquivar}
            onRestaurar={onRestaurar}
            onExcluir={onExcluir}
          />
        </div>
      </article>

      {modalAnomalia}
    </>
  );
}
