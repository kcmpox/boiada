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
  type PagadorFiltroOption,
} from './types';
import { SeletorModoKmPdf } from './SeletorModoKmPdf';

interface Props {
  onPayloadChange: (p: PayloadGeracaoPdfViagens | null) => void;
  onFiltrosAtivosChange: (ativo: boolean) => void;
  sinalLimpar: number;
  viagens: Viagem[];
  pagadores: PagadorFiltroOption[];
  mapaPlacas: Map<string, string>;
  mapaFrigorificos: Map<string, string>;
  mapaPagadores: Map<string, string>;
  filtroInicial?: FiltroInicialViagensPDF | null;
}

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

export function RelatorioConferenciaPagador({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  viagens,
  pagadores,
  mapaPlacas,
  mapaFrigorificos,
  mapaPagadores,
  filtroInicial,
}: Props) {
  const [pagadorChave, setPagadorChave] = useState(
    filtroInicial?.pagadorChave || pagadores[0]?.chave || ''
  );
  const [dataInicio, setDataInicio] = useState(filtroInicial?.dataInicio || '');
  const [dataFim, setDataFim] = useState(filtroInicial?.dataFim || '');
  const [apenasPendentes, setApenasPendentes] = useState(true);
  const [modoKm, setModoKm] = useState<ModoExibicaoKmPdf>('uma_perna');

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setDataInicio('');
    setDataFim('');
    setApenasPendentes(true);
    setModoKm('uma_perna');
  }, [sinalLimpar]);

  useEffect(() => {
    onFiltrosAtivosChange(
      Boolean(
        dataInicio || dataFim || !apenasPendentes || modoKm !== 'uma_perna'
      )
    );
  }, [dataInicio, dataFim, apenasPendentes, modoKm, onFiltrosAtivosChange]);

  const filtradas = useMemo(() => {
    return viagens.filter((v) => {
      if (pagadorChave && `${v.pagadorTipo}:${v.pagadorId}` !== pagadorChave)
        return false;
      if (dataInicio && (!v.data || v.data < dataInicio)) return false;
      if (dataFim && (!v.data || v.data > dataFim)) return false;
      if (apenasPendentes && viagemJaFoiPaga(v.id)) return false;
      return true;
    });
  }, [viagens, pagadorChave, dataInicio, dataFim, apenasPendentes]);

  useEffect(() => {
    const nomePagador = pagadorChave
      ? mapaPagadores.get(pagadorChave) || 'Cliente'
      : 'Todos os Pagadores';

    let totalFrete = 0;
    let totalKm = 0;

    const linhas = filtradas.map((v) => {
      const kmCalc = calcularKmParaRelatorio(v, modoKm);
      totalFrete += Number(v.valorViagem) || 0;
      totalKm += kmCalc.valor;

      return [
        fmtData(v.data),
        mapaPlacas.get(String(v.caminhaoId)) || '—',
        v.localDesembarque
          ? `${v.localEmbarque} → ${v.localDesembarque}`
          : v.localEmbarque,
        v.pecuarista || mapaFrigorificos.get(String(v.frigorificoId)) || '—',
        v.tipoGado === 'boi_gordo' ? 'Boi Gordo' : 'Boi Magro',
        [v.cte && `CTe ${v.cte}`, v.minuta && `Min ${v.minuta}`]
          .filter(Boolean)
          .join(' / ') || '—',
        kmCalc.texto,
        v.dataPrevistaRecebimento ? fmtData(v.dataPrevistaRecebimento) : '—',
        fmtMoeda(v.valorViagem),
      ];
    });

    const tituloColunaKm = obterTituloColunaKm(modoKm);

    onPayloadChange({
      tipo: 'conferencia_pagador',
      titulo: `Extrato de Fretes — ${nomePagador}`,
      subtitulo: 'Conferência de Fechamento',
      orientacao: 'landscape',
      nomeArquivo: `extrato-frete-${nomePagador.toLowerCase().replace(/\s+/g, '-')}.pdf`,
      filtrosResumo: [
        `Pagador: ${nomePagador}`,
        obterLabelModoKm(modoKm),
        apenasPendentes ? 'Apenas viagens em aberto' : 'Todas as viagens',
        ...(dataInicio || dataFim
          ? [`Período: ${fmtData(dataInicio)} a ${fmtData(dataFim)}`]
          : []),
      ],
      blocosResumo: [
        { label: 'Pagador / Destinatário', valor: nomePagador },
        { label: 'Qtd. Viagens', valor: String(filtradas.length) },
        { label: tituloColunaKm, valor: `${totalKm.toFixed(1)} km` },
        { label: 'Total a Faturar', valor: fmtMoeda(totalFrete) },
      ],
      colunas: [
        'Data',
        'Placa',
        'Origem → Destino',
        'Pecuarista / Frigorífico',
        'Carga',
        'CTe / Minuta',
        tituloColunaKm,
        'Prev. Pgto',
        'Valor Frete',
      ],
      linhas,
      rodapeTotais: [
        'TOTAL GERAL',
        '',
        '',
        '',
        '',
        '',
        `${totalKm.toFixed(1)} km`,
        '',
        fmtMoeda(totalFrete),
      ],
    });
  }, [
    filtradas,
    pagadorChave,
    dataInicio,
    dataFim,
    apenasPendentes,
    modoKm,
    mapaPagadores,
    mapaPlacas,
    mapaFrigorificos,
    onPayloadChange,
  ]);

  return (
    <div className="space-y-3 text-xs">
      <SeletorModoKmPdf valor={modoKm} onChange={setModoKm} />

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Pagador (Intermediário / Frigorífico)
        </label>
        <select
          value={pagadorChave}
          onChange={(e) => setPagadorChave(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">Todos os pagadores</option>
          {pagadores.map((p) => (
            <option key={p.chave} value={p.chave}>
              {p.nome}
            </option>
          ))}
        </select>
      </div>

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

      <label className="flex items-center gap-2 pt-1 text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={apenasPendentes}
          onChange={(e) => setApenasPendentes(e.target.checked)}
          className="rounded border-slate-300 text-brand-500"
        />
        <span>Listar apenas viagens pendentes de pagamento</span>
      </label>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/70 p-2.5 rounded-lg">
        Este modelo oculta descontos internos de aluguel de carreta e valores líquidos, exibindo apenas o valor bruto contratado.
      </p>
    </div>
  );
}