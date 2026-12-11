import { useEffect, useMemo, useState } from 'react';
import type { Abastecimento } from '../../../../storage/abastecimentosStorage';
import type { PayloadGeracaoPdfAbastecimentos } from '../../../../utils/pdfAbastecimentosGenerator';
import {
  abastecimentoEstaPagoPdf,
  extrairDataIsoAbastecimento,
  formatarDataBrAbastecimento,
  formatarMoeda,
  LABELS_RESPONSAVEL,
  resumirItensAbastecimento,
  type FiltroInicialAbastecimentosPDF,
  type OpcaoSimples,
  type ResponsavelFiltroAbastecimento,
} from './types';

interface Props {
  onPayloadChange: (p: PayloadGeracaoPdfAbastecimentos | null) => void;
  onFiltrosAtivosChange: (ativo: boolean) => void;
  sinalLimpar: number;
  abastecimentos: Abastecimento[];
  caminhoes?: OpcaoSimples[];
  mapaCaminhoes: Map<string, string>;
  mapaViagens: Map<string, string>;
  filtroInicial?: FiltroInicialAbastecimentosPDF | null;
}

export function RelatorioAbastecimentosResponsavel({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  abastecimentos,
  caminhoes,
  mapaCaminhoes,
  mapaViagens,
  filtroInicial,
}: Props) {
  const [responsavel, setResponsavel] =
    useState<ResponsavelFiltroAbastecimento>(
      filtroInicial?.responsavel && filtroInicial.responsavel !== 'todos'
        ? filtroInicial.responsavel
        : 'frigorifico_ressarce'
    );
  const [caminhaoId, setCaminhaoId] = useState<string>('');
  const [dataInicio, setDataInicio] = useState(filtroInicial?.dataInicio || '');
  const [dataFim, setDataFim] = useState(filtroInicial?.dataFim || '');
  const [apenasPendentes, setApenasPendentes] = useState(false);

  const listaCaminhoes = useMemo<OpcaoSimples[]>(() => {
    if (caminhoes && caminhoes.length > 0) return caminhoes;
    return Array.from(mapaCaminhoes.entries()).map(([id, nome]) => ({
      id,
      nome,
    }));
  }, [caminhoes, mapaCaminhoes]);

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setCaminhaoId('');
    setDataInicio('');
    setDataFim('');
    setApenasPendentes(false);
  }, [sinalLimpar]);

  useEffect(() => {
    onFiltrosAtivosChange(
      Boolean(caminhaoId || dataInicio || dataFim || apenasPendentes)
    );
  }, [caminhaoId, dataInicio, dataFim, apenasPendentes, onFiltrosAtivosChange]);

  const filtrados = useMemo(() => {
    return abastecimentos
      .filter((ab) => {
        const dataIso = extrairDataIsoAbastecimento(ab.dataHora);
        if (dataInicio && (!dataIso || dataIso < dataInicio)) return false;
        if (dataFim && (!dataIso || dataIso > dataFim)) return false;
        if (caminhaoId && String(ab.caminhaoId) !== caminhaoId) return false;
        if (apenasPendentes && abastecimentoEstaPagoPdf(ab)) return false;

        const resumo = resumirItensAbastecimento(ab, responsavel);
        return resumo.correspondeResponsavel;
      })
      .sort((a, b) => (a.dataHora || '').localeCompare(b.dataHora || ''));
  }, [
    abastecimentos,
    responsavel,
    caminhaoId,
    dataInicio,
    dataFim,
    apenasPendentes,
  ]);

  useEffect(() => {
    let somaLitros = 0;
    let somaValor = 0;

    const linhas = filtrados.map((ab) => {
      const resumo = resumirItensAbastecimento(ab, responsavel);
      somaLitros += resumo.litros;
      somaValor += resumo.valorTotal;

      return [
        formatarDataBrAbastecimento(ab.dataHora),
        mapaCaminhoes.get(String(ab.caminhaoId)) || `#${ab.caminhaoId}`,
        ab.viagemId ? mapaViagens.get(String(ab.viagemId)) || 'Vinculada' : 'Avulso',
        resumo.descricaoItens,
        resumo.litros > 0 ? `${resumo.litros.toFixed(2)} L` : '—',
        abastecimentoEstaPagoPdf(ab) ? 'Baixado' : 'Em aberto',
        formatarMoeda(resumo.valorTotal),
      ];
    });

    const tituloResp =
      responsavel === 'todos'
        ? 'Todos os Responsáveis'
        : LABELS_RESPONSAVEL[responsavel] || responsavel;

    onPayloadChange({
      tipo: 'por_responsavel',
      titulo: `Abastecimentos — ${tituloResp}`,
      subtitulo: 'Conferência de Despesas e Acertos',
      orientacao: 'landscape',
      nomeArquivo: `abastecimentos-${responsavel}-${new Date().toISOString().slice(0, 10)}.pdf`,
      filtrosResumo: [
        `Responsável: ${tituloResp}`,
        ...(caminhaoId ? [`Caminhão: ${mapaCaminhoes.get(caminhaoId)}`] : []),
        ...(apenasPendentes ? ['Somente em aberto'] : []),
        ...(dataInicio || dataFim
          ? [`Período: ${dataInicio || 'Início'} a ${dataFim || 'Hoje'}`]
          : []),
      ],
      blocosResumo: [
        { label: 'Classificação', valor: tituloResp },
        { label: 'Lançamentos', valor: String(filtrados.length) },
        { label: 'Volume Total', valor: `${somaLitros.toFixed(2)} L` },
        { label: 'Valor Consolidado', valor: formatarMoeda(somaValor) },
      ],
      colunas: [
        'Data',
        'Caminhão',
        'Viagem',
        'Posto / Descrição',
        'Litros',
        'Situação',
        'Valor',
      ],
      linhas,
      rodapeTotais: [
        'TOTAL',
        '',
        '',
        '',
        `${somaLitros.toFixed(2)} L`,
        '',
        formatarMoeda(somaValor),
      ],
    });
  }, [
    filtrados,
    responsavel,
    caminhaoId,
    dataInicio,
    dataFim,
    apenasPendentes,
    mapaCaminhoes,
    mapaViagens,
    onPayloadChange,
  ]);

  return (
    <div className="space-y-3 text-xs">
      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Responsável pelo Pagamento
        </label>
        <select
          value={responsavel}
          onChange={(e) =>
            setResponsavel(e.target.value as ResponsavelFiltroAbastecimento)
          }
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="frigorifico_ressarce">Frigorífico ressarce</option>
          <option value="frigorifico_desconta">Frigorífico desconta</option>
          <option value="minha_despesa">Minha despesa</option>
          <option value="todos">Todos</option>
        </select>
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
          <option value="">Todos os caminhões</option>
          {listaCaminhoes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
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
        <span>Apenas lançamentos pendentes de acerto</span>
      </label>
    </div>
  );
}