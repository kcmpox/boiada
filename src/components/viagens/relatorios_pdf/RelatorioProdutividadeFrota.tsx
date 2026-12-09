import { useEffect, useMemo, useState } from 'react';
import type { Viagem } from '../../../storage/viagensStorage';
import type { PayloadGeracaoPdfViagens } from '../../../utils/pdfViagensGenerator';
import {
  calcularKmParaRelatorio,
  obterLabelModoKm,
  obterTituloColunaKm,
  type FiltroInicialViagensPDF,
  type ModoExibicaoKmPdf,
} from './types';
import { SeletorModoKmPdf } from './SeletorModoKmPdf';

interface Props {
  onPayloadChange: (p: PayloadGeracaoPdfViagens | null) => void;
  onFiltrosAtivosChange: (ativo: boolean) => void;
  sinalLimpar: number;
  viagens: Viagem[];
  mapaCaminhoes: Map<string, string>;
  mapaMotoristas: Map<string, string>;
  filtroInicial?: FiltroInicialViagensPDF | null;
}

const fmtMoeda = (v: number) =>
  (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

export function RelatorioProdutividadeFrota({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  viagens,
  mapaCaminhoes,
  mapaMotoristas,
  filtroInicial,
}: Props) {
  const [dataInicio, setDataInicio] = useState(filtroInicial?.dataInicio || '');
  const [dataFim, setDataFim] = useState(filtroInicial?.dataFim || '');
  const [agruparPor, setAgruparPor] = useState<'caminhao' | 'motorista'>('caminhao');
  const [modoKm, setModoKm] = useState<ModoExibicaoKmPdf>('uma_perna');

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setDataInicio('');
    setDataFim('');
    setModoKm('uma_perna');
  }, [sinalLimpar]);

  useEffect(() => {
    onFiltrosAtivosChange(
      Boolean(dataInicio || dataFim || modoKm !== 'uma_perna')
    );
  }, [dataInicio, dataFim, modoKm, onFiltrosAtivosChange]);

  const filtradas = useMemo(() => {
    return viagens.filter((v) => {
      if (dataInicio && (!v.data || v.data < dataInicio)) return false;
      if (dataFim && (!v.data || v.data > dataFim)) return false;
      return true;
    });
  }, [viagens, dataInicio, dataFim]);

  useEffect(() => {
    const grupos = new Map<
      string,
      {
        nome: string;
        viagens: number;
        km: number;
        bruto: number;
        aluguel: number;
        liquido: number;
      }
    >();

    for (const v of filtradas) {
      const chave =
        agruparPor === 'caminhao'
          ? String(v.caminhaoId || 'sem_caminhao')
          : String(v.motoristaId || 'sem_motorista');
      const nome =
        agruparPor === 'caminhao'
          ? mapaCaminhoes.get(chave) || 'Caminhão não identificado'
          : mapaMotoristas.get(chave) || 'Sem motorista';

      const atual = grupos.get(chave) || {
        nome,
        viagens: 0,
        km: 0,
        bruto: 0,
        aluguel: 0,
        liquido: 0,
      };

      const liq =
        v.valorLiquidoViagem !== undefined
          ? v.valorLiquidoViagem
          : v.valorViagem - v.valorAluguelCarreta;

      const kmCalc = calcularKmParaRelatorio(v, modoKm);

      atual.viagens += 1;
      atual.km += kmCalc.valor;
      atual.bruto += Number(v.valorViagem) || 0;
      atual.aluguel += Number(v.valorAluguelCarreta) || 0;
      atual.liquido += liq;

      grupos.set(chave, atual);
    }

    let totViagens = 0;
    let totKm = 0;
    let totBruto = 0;
    let totAluguel = 0;
    let totLiquido = 0;

    const linhas = Array.from(grupos.values()).map((g) => {
      totViagens += g.viagens;
      totKm += g.km;
      totBruto += g.bruto;
      totAluguel += g.aluguel;
      totLiquido += g.liquido;

      return [
        g.nome,
        String(g.viagens),
        `${g.km.toFixed(1)} km`,
        fmtMoeda(g.bruto),
        fmtMoeda(g.aluguel),
        fmtMoeda(g.liquido),
      ];
    });

    const tituloColunaKm = obterTituloColunaKm(modoKm);

    onPayloadChange({
      tipo: 'produtividade_frota',
      titulo:
        agruparPor === 'caminhao'
          ? 'Produtividade Consolidada por Caminhão'
          : 'Produtividade Consolidada por Motorista',
      orientacao: 'portrait',
      nomeArquivo: `produtividade-${agruparPor}-${new Date().toISOString().slice(0, 10)}.pdf`,
      filtrosResumo: [
        obterLabelModoKm(modoKm),
        ...(dataInicio || dataFim
          ? [`Período: ${dataInicio || 'Início'} a ${dataFim || 'Hoje'}`]
          : ['Todo o histórico']),
      ],
      colunas: [
        agruparPor === 'caminhao' ? 'Caminhão' : 'Motorista',
        'Viagens',
        tituloColunaKm,
        'Faturamento Bruto',
        'Aluguel Carreta',
        'Saldo Líquido',
      ],
      linhas,
      rodapeTotais: [
        'TOTAL',
        String(totViagens),
        `${totKm.toFixed(1)} km`,
        fmtMoeda(totBruto),
        fmtMoeda(totAluguel),
        fmtMoeda(totLiquido),
      ],
    });
  }, [
    filtradas,
    agruparPor,
    dataInicio,
    dataFim,
    modoKm,
    mapaCaminhoes,
    mapaMotoristas,
    onPayloadChange,
  ]);

  return (
    <div className="space-y-3 text-xs">
      <SeletorModoKmPdf valor={modoKm} onChange={setModoKm} />

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Agrupar Resultados Por
        </label>
        <select
          value={agruparPor}
          onChange={(e) =>
            setAgruparPor(e.target.value as 'caminhao' | 'motorista')
          }
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="caminhao">Caminhão</option>
          <option value="motorista">Motorista</option>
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
    </div>
  );
}