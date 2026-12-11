import { useEffect, useMemo, useState } from 'react';
import type { Viagem } from '../../../storage/viagensStorage';
import type { PayloadGeracaoPdfViagens } from '../../../utils/pdfViagensGenerator';
import {
  calcularKmParaRelatorio,
  obterLabelModoKm,
  obterTituloColunaKm,
  type FiltroInicialViagensPDF,
  type ModoExibicaoKmPdf,
  type OpcaoFiltroSimples,
} from './types';
import { SeletorModoKmPdf } from './SeletorModoKmPdf';

interface Props {
  onPayloadChange: (p: PayloadGeracaoPdfViagens | null) => void;
  onFiltrosAtivosChange: (ativo: boolean) => void;
  sinalLimpar: number;
  viagens: Viagem[];
  caminhoes: OpcaoFiltroSimples[];
  mapaCaminhoes: Map<string, string>;
  mapaMotoristas: Map<string, string>;
  mapaFrigorificos: Map<string, string>;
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

export function RelatorioOperacionalViagens({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  viagens,
  caminhoes,
  mapaCaminhoes,
  mapaMotoristas,
  mapaFrigorificos,
  filtroInicial,
}: Props) {
  const [dataInicio, setDataInicio] = useState(filtroInicial?.dataInicio || '');
  const [dataFim, setDataFim] = useState(filtroInicial?.dataFim || '');
  const [caminhaoId, setCaminhaoId] = useState(filtroInicial?.caminhaoId || '');
  const [apenasComPerdas, setApenasComPerdas] = useState(false);
  const [modoKm, setModoKm] = useState<ModoExibicaoKmPdf>('uma_perna');

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setDataInicio('');
    setDataFim('');
    setCaminhaoId('');
    setApenasComPerdas(false);
    setModoKm('uma_perna');
  }, [sinalLimpar]);

  useEffect(() => {
    onFiltrosAtivosChange(
      Boolean(
        dataInicio ||
          dataFim ||
          caminhaoId ||
          apenasComPerdas ||
          modoKm !== 'uma_perna'
      )
    );
  }, [
    dataInicio,
    dataFim,
    caminhaoId,
    apenasComPerdas,
    modoKm,
    onFiltrosAtivosChange,
  ]);

  const filtradas = useMemo(() => {
    return viagens
      .filter((v) => {
        if (dataInicio && (!v.data || v.data < dataInicio)) return false;
        if (dataFim && (!v.data || v.data > dataFim)) return false;
        if (caminhaoId && String(v.caminhaoId) !== caminhaoId) return false;
        const qtdPerdida = Number((v as any).quantidadeAnimaisPerdidos || 0);
        if (apenasComPerdas && qtdPerdida <= 0) return false;
        return true;
      })
      .sort((a, b) => {
        const cmpData = (a.data || '').localeCompare(b.data || '');
        if (cmpData !== 0) return cmpData;
        return (a.dataCriacao || '').localeCompare(b.dataCriacao || '');
      });
  }, [viagens, dataInicio, dataFim, caminhaoId, apenasComPerdas]);

  useEffect(() => {
    let totalAnimaisPerdidos = 0;
    let totalPrejuizoPerdas = 0;
    let totalKm = 0;

    const linhas = filtradas.map((v: any) => {
      const qtdPerda = Number(v.quantidadeAnimaisPerdidos || 0);
      const valUnitPerda = Number(v.valorUnitarioAnimalPerdido || 0);
      const prejuizo = qtdPerda * valUnitPerda;
      const kmCalc = calcularKmParaRelatorio(v, modoKm);

      totalAnimaisPerdidos += qtdPerda;
      totalPrejuizoPerdas += prejuizo;
      totalKm += kmCalc.valor;

      const horarioSaida = v.dataHoraSaida || v.horaSaida || '—';
      const horarioChegada = v.dataHoraChegada || v.horaChegada || '—';

      return [
        fmtData(v.data),
        mapaCaminhoes.get(String(v.caminhaoId)) || '—',
        mapaMotoristas.get(String(v.motoristaId)) || '—',
        `${v.localEmbarque} → ${v.localDesembarque || mapaFrigorificos.get(String(v.frigorificoId)) || '—'}`,
        String(horarioSaida),
        String(horarioChegada),
        kmCalc.texto,
        qtdPerda > 0 ? `${qtdPerda} cab. (${fmtMoeda(prejuizo)})` : 'Sem perdas',
      ];
    });

    const tituloColunaKm = obterTituloColunaKm(modoKm);

    onPayloadChange({
      tipo: 'operacional_viagens',
      titulo: 'Relatório Operacional e Ocorrências',
      subtitulo: 'Saída, Chegada e Animais Perdidos',
      orientacao: 'landscape',
      nomeArquivo: `operacional-viagens-${new Date().toISOString().slice(0, 10)}.pdf`,
      filtrosResumo: [
        obterLabelModoKm(modoKm),
        ...(caminhaoId ? [`Caminhão: ${mapaCaminhoes.get(caminhaoId)}`] : []),
        ...(apenasComPerdas ? ['Somente viagens com animais perdidos'] : []),
      ],
      blocosResumo: [
        { label: 'Viagens Analisadas', valor: String(filtradas.length) },
        { label: tituloColunaKm, valor: `${totalKm.toFixed(1)} km` },
        { label: 'Animais Perdidos', valor: `${totalAnimaisPerdidos} cab.` },
        { label: 'Valor Total Perdas', valor: fmtMoeda(totalPrejuizoPerdas) },
      ],
      colunas: [
        'Data',
        'Caminhão',
        'Motorista',
        'Rota / Destino',
        'Saída',
        'Chegada',
        tituloColunaKm,
        'Animais Perdidos',
      ],
      linhas,
    });
  }, [
    filtradas,
    caminhaoId,
    apenasComPerdas,
    modoKm,
    mapaCaminhoes,
    mapaMotoristas,
    mapaFrigorificos,
    onPayloadChange,
  ]);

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

      <label className="flex items-center gap-2 pt-1 text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={apenasComPerdas}
          onChange={(e) => setApenasComPerdas(e.target.checked)}
          className="rounded border-slate-300 text-brand-500"
        />
        <span>Filtrar apenas viagens com animais perdidos</span>
      </label>
    </div>
  );
}