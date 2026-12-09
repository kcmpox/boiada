import { useEffect, useMemo, useState } from 'react';
import type { Viagem } from '../../../storage/viagensStorage';
import { viagemJaFoiPaga } from '../../../storage/recebimentosStorage';
import type { PayloadGeracaoPdfViagens } from '../../../utils/pdfViagensGenerator';
import {
  calcularKmParaRelatorio,
  obterLabelModoKm,
  obterTituloColunaKm,
  type FiltroInicialViagensPDF,
  type ModoExibicaoKmPdf,
  type OpcaoFiltroSimples,
  type PagadorFiltroOption,
  type StatusFiltroViagem,
} from './types';
import { SeletorModoKmPdf } from './SeletorModoKmPdf';

interface Props {
  onPayloadChange: (p: PayloadGeracaoPdfViagens | null) => void;
  onFiltrosAtivosChange: (ativo: boolean) => void;
  sinalLimpar: number;
  viagens: Viagem[];
  caminhoes: OpcaoFiltroSimples[];
  motoristas: OpcaoFiltroSimples[];
  frigorificos: OpcaoFiltroSimples[];
  pagadores: PagadorFiltroOption[];
  mapaCaminhoes: Map<string, string>;
  mapaMotoristas: Map<string, string>;
  mapaFrigorificos: Map<string, string>;
  mapaPagadores: Map<string, string>;
  filtroInicial?: FiltroInicialViagensPDF | null;
}

const COLUNAS_DISPONIVEIS = [
  { id: 'data', label: 'Data', padrao: true },
  { id: 'caminhao', label: 'Caminhão', padrao: true },
  { id: 'motorista', label: 'Motorista', padrao: false },
  { id: 'rota', label: 'Embarque → Desembarque', padrao: true },
  { id: 'tipo', label: 'Tipo Gado', padrao: true },
  { id: 'pagador', label: 'Pagador', padrao: true },
  { id: 'docs', label: 'CTe / Minuta', padrao: true },
  { id: 'km', label: 'KM', padrao: true },
  { id: 'bruto', label: 'Valor Bruto', padrao: true },
  { id: 'aluguel', label: 'Aluguel Carreta', padrao: true },
  { id: 'liquido', label: 'Valor Líquido', padrao: true },
  { id: 'status', label: 'Status', padrao: true },
] as const;

type ColunaId = (typeof COLUNAS_DISPONIVEIS)[number]['id'];

const fmtMoeda = (v: number) =>
  (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

const fmtData = (iso: string) => {
  if (!iso) return '—';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
};

export function RelatorioHistoricoViagens({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  viagens,
  caminhoes,
  motoristas,
  frigorificos,
  pagadores,
  mapaCaminhoes,
  mapaMotoristas,
  mapaPagadores,
  filtroInicial,
}: Props) {
  const [dataInicio, setDataInicio] = useState(filtroInicial?.dataInicio || '');
  const [dataFim, setDataFim] = useState(filtroInicial?.dataFim || '');
  const [caminhaoId, setCaminhaoId] = useState(filtroInicial?.caminhaoId || '');
  const [motoristaId, setMotoristaId] = useState(filtroInicial?.motoristaId || '');
  const [pagadorChave, setPagadorChave] = useState(filtroInicial?.pagadorChave || '');
  const [frigorificoId, setFrigorificoId] = useState(filtroInicial?.frigorificoId || '');
  const [status, setStatus] = useState<StatusFiltroViagem>(
    filtroInicial?.status || 'todos'
  );
  const [modoKm, setModoKm] = useState<ModoExibicaoKmPdf>('uma_perna');
  const [colunasAtivas, setColunasAtivas] = useState<ColunaId[]>(
    COLUNAS_DISPONIVEIS.filter((c) => c.padrao).map((c) => c.id)
  );

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setDataInicio('');
    setDataFim('');
    setCaminhaoId('');
    setMotoristaId('');
    setPagadorChave('');
    setFrigorificoId('');
    setStatus('todos');
    setModoKm('uma_perna');
  }, [sinalLimpar]);

  const haFiltros = Boolean(
    dataInicio ||
      dataFim ||
      caminhaoId ||
      motoristaId ||
      pagadorChave ||
      frigorificoId ||
      status !== 'todos' ||
      modoKm !== 'uma_perna'
  );

  useEffect(() => {
    onFiltrosAtivosChange(haFiltros);
  }, [haFiltros, onFiltrosAtivosChange]);

  const filtradas = useMemo(() => {
    return viagens
      .filter((v) => {
        if (dataInicio && (!v.data || v.data < dataInicio)) return false;
        if (dataFim && (!v.data || v.data > dataFim)) return false;
        if (caminhaoId && String(v.caminhaoId) !== caminhaoId) return false;
        if (motoristaId && String(v.motoristaId) !== motoristaId) return false;
        if (frigorificoId && String(v.frigorificoId) !== frigorificoId) return false;
        if (pagadorChave && `${v.pagadorTipo}:${v.pagadorId}` !== pagadorChave)
          return false;
        if (status !== 'todos') {
          const paga = viagemJaFoiPaga(v.id);
          if (status === 'paga' && !paga) return false;
          if (status === 'pendente' && paga) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmpData = (a.data || '').localeCompare(b.data || '');
        if (cmpData !== 0) return cmpData;
        return (a.dataCriacao || '').localeCompare(b.dataCriacao || '');
      });
  }, [
    viagens,
    dataInicio,
    dataFim,
    caminhaoId,
    motoristaId,
    frigorificoId,
    pagadorChave,
    status,
  ]);

  useEffect(() => {
    const cols = COLUNAS_DISPONIVEIS.filter((c) => colunasAtivas.includes(c.id));
    if (cols.length === 0) {
      onPayloadChange(null);
      return;
    }

    let somaKm = 0;
    let somaBruto = 0;
    let somaAluguel = 0;
    let somaLiquido = 0;

    const linhas = filtradas.map((v) => {
      const liquido =
        v.valorLiquidoViagem !== undefined
          ? v.valorLiquidoViagem
          : v.valorViagem - v.valorAluguelCarreta;
      const paga = viagemJaFoiPaga(v.id);
      const kmCalc = calcularKmParaRelatorio(v, modoKm);

      somaKm += kmCalc.valor;
      somaBruto += Number(v.valorViagem) || 0;
      somaAluguel += Number(v.valorAluguelCarreta) || 0;
      somaLiquido += liquido;

      return cols.map((col) => {
        switch (col.id) {
          case 'data':
            return fmtData(v.data);
          case 'caminhao':
            return mapaCaminhoes.get(String(v.caminhaoId)) || '—';
          case 'motorista':
            return mapaMotoristas.get(String(v.motoristaId)) || '—';
          case 'rota':
            return v.localDesembarque
              ? `${v.localEmbarque} → ${v.localDesembarque}`
              : v.localEmbarque;
          case 'tipo':
            return v.tipoGado === 'boi_gordo' ? 'Gordo' : 'Magro';
          case 'pagador':
            return (
              mapaPagadores.get(`${v.pagadorTipo}:${v.pagadorId}`) || '—'
            );
          case 'docs':
            return [v.cte && `CTe:${v.cte}`, v.minuta && `Min:${v.minuta}`]
              .filter(Boolean)
              .join(' / ') || '—';
          case 'km':
            return kmCalc.texto;
          case 'bruto':
            return fmtMoeda(v.valorViagem);
          case 'aluguel':
            return fmtMoeda(v.valorAluguelCarreta);
          case 'liquido':
            return fmtMoeda(liquido);
          case 'status':
            return paga ? 'Paga' : 'Pendente';
        }
      });
    });

    const tituloColunaKm = obterTituloColunaKm(modoKm);
    const filtrosResumo: string[] = [obterLabelModoKm(modoKm)];

    if (dataInicio || dataFim) {
      filtrosResumo.push(
        `Período: ${dataInicio ? fmtData(dataInicio) : 'Início'} a ${dataFim ? fmtData(dataFim) : 'Hoje'}`
      );
    }
    if (caminhaoId)
      filtrosResumo.push(`Caminhão: ${mapaCaminhoes.get(caminhaoId)}`);
    if (motoristaId)
      filtrosResumo.push(`Motorista: ${mapaMotoristas.get(motoristaId)}`);
    if (pagadorChave)
      filtrosResumo.push(`Pagador: ${mapaPagadores.get(pagadorChave)}`);
    if (status !== 'todos')
      filtrosResumo.push(`Status: ${status === 'paga' ? 'Pagas' : 'Pendentes'}`);

    onPayloadChange({
      tipo: 'historico_viagens',
      titulo: 'Relatório Geral de Viagens',
      subtitulo: `${filtradas.length} viagem(ns)`,
      orientacao: cols.length > 7 ? 'landscape' : 'portrait',
      nomeArquivo: `historico-viagens-${new Date().toISOString().slice(0, 10)}.pdf`,
      filtrosResumo,
      blocosResumo: [
        { label: 'Total de Viagens', valor: String(filtradas.length) },
        { label: tituloColunaKm, valor: `${somaKm.toFixed(1)} km` },
        { label: 'Faturamento Bruto', valor: fmtMoeda(somaBruto) },
        { label: 'Aluguel Carreta', valor: fmtMoeda(somaAluguel) },
        { label: 'Saldo Líquido', valor: fmtMoeda(somaLiquido) },
      ],
      colunas: cols.map((c) => (c.id === 'km' ? tituloColunaKm : c.label)),
      linhas,
    });
  }, [
    filtradas,
    colunasAtivas,
    dataInicio,
    dataFim,
    caminhaoId,
    motoristaId,
    pagadorChave,
    status,
    modoKm,
    mapaCaminhoes,
    mapaMotoristas,
    mapaPagadores,
    onPayloadChange,
  ]);

  const toggleColuna = (id: ColunaId) => {
    setColunasAtivas((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-3 text-xs">
      <SeletorModoKmPdf valor={modoKm} onChange={setModoKm} />

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
            Data (De)
          </label>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
            Data (Até)
          </label>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Caminhão
        </label>
        <select
          value={caminhaoId}
          onChange={(e) => setCaminhaoId(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">Todos</option>
          {caminhoes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Motorista
        </label>
        <select
          value={motoristaId}
          onChange={(e) => setMotoristaId(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">Todos</option>
          {motoristas.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Pagador
        </label>
        <select
          value={pagadorChave}
          onChange={(e) => setPagadorChave(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">Todos</option>
          {pagadores.map((p) => (
            <option key={p.chave} value={p.chave}>
              {p.nome}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Frigorífico
        </label>
        <select
          value={frigorificoId}
          onChange={(e) => setFrigorificoId(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">Todos</option>
          {frigorificos.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nome}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Status
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusFiltroViagem)}
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="todos">Todos</option>
          <option value="pendente">Pendentes</option>
          <option value="paga">Pagas</option>
        </select>
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
        <span className="block text-[11px] font-semibold text-slate-400 uppercase mb-2">
          Colunas no PDF
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {COLUNAS_DISPONIVEIS.map((col) => (
            <label
              key={col.id}
              className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={colunasAtivas.includes(col.id)}
                onChange={() => toggleColuna(col.id)}
                className="rounded border-slate-300 text-brand-500"
              />
              <span className="truncate">{col.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}