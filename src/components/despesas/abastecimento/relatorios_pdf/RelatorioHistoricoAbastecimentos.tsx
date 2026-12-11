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
  type StatusFiltroAbastecimento,
} from './types';

interface Props {
  onPayloadChange: (p: PayloadGeracaoPdfAbastecimentos | null) => void;
  onFiltrosAtivosChange: (ativo: boolean) => void;
  sinalLimpar: number;
  abastecimentos: Abastecimento[];
  caminhoes: OpcaoSimples[];
  motoristas: OpcaoSimples[];
  mapaCaminhoes: Map<string, string>;
  mapaMotoristas: Map<string, string>;
  mapaViagens: Map<string, string>;
  filtroInicial?: FiltroInicialAbastecimentosPDF | null;
}

export function RelatorioHistoricoAbastecimentos({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  abastecimentos,
  caminhoes,
  motoristas,
  mapaCaminhoes,
  mapaMotoristas,
  mapaViagens,
  filtroInicial,
}: Props) {
  const [dataInicio, setDataInicio] = useState(filtroInicial?.dataInicio || '');
  const [dataFim, setDataFim] = useState(filtroInicial?.dataFim || '');
  const [caminhaoId, setCaminhaoId] = useState('');
  const [motoristaId, setMotoristaId] = useState(
    filtroInicial?.motoristaId || ''
  );
  const [responsavel, setResponsavel] =
    useState<ResponsavelFiltroAbastecimento>(
      filtroInicial?.responsavel || 'todos'
    );
  const [status, setStatus] = useState<StatusFiltroAbastecimento>(
    filtroInicial?.status || 'todos'
  );

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setDataInicio('');
    setDataFim('');
    setCaminhaoId('');
    setMotoristaId('');
    setResponsavel('todos');
    setStatus('todos');
  }, [sinalLimpar]);

  const haFiltros = Boolean(
    dataInicio ||
      dataFim ||
      caminhaoId ||
      motoristaId ||
      responsavel !== 'todos' ||
      status !== 'todos'
  );

  useEffect(() => {
    onFiltrosAtivosChange(haFiltros);
  }, [haFiltros, onFiltrosAtivosChange]);

  const filtrados = useMemo(() => {
    return abastecimentos
      .filter((ab) => {
        const dataIso = extrairDataIsoAbastecimento(ab.dataHora);
        if (dataInicio && (!dataIso || dataIso < dataInicio)) return false;
        if (dataFim && (!dataIso || dataIso > dataFim)) return false;
        if (caminhaoId && String(ab.caminhaoId) !== caminhaoId) return false;
        if (motoristaId) {
          if (motoristaId === 'sem_motorista' && ab.motoristaId) return false;
          if (
            motoristaId !== 'sem_motorista' &&
            String(ab.motoristaId || '') !== motoristaId
          )
            return false;
        }
        if (responsavel !== 'todos') {
          const resumo = resumirItensAbastecimento(ab);
          if (!resumo.responsaveis.includes(responsavel)) return false;
        }
        if (status !== 'todos') {
          const pago = abastecimentoEstaPagoPdf(ab);
          if (status === 'pago' && !pago) return false;
          if (status === 'pendente' && pago) return false;
        }
        return true;
      })
      .sort((a, b) => (a.dataHora || '').localeCompare(b.dataHora || ''));
  }, [
    abastecimentos,
    dataInicio,
    dataFim,
    caminhaoId,
    motoristaId,
    responsavel,
    status,
  ]);

  useEffect(() => {
    let somaLitros = 0;
    let somaValor = 0;

    const linhas = filtrados.map((ab) => {
      const resumo = resumirItensAbastecimento(ab);
      const pago = abastecimentoEstaPagoPdf(ab);
      const precoLitro =
        resumo.litros > 0 ? resumo.valorTotal / resumo.litros : 0;

      somaLitros += resumo.litros;
      somaValor += resumo.valorTotal;

      const respTexto = resumo.responsaveis
        .map((r) => LABELS_RESPONSAVEL[r] || r)
        .join(', ');

      return [
        formatarDataBrAbastecimento(ab.dataHora),
        mapaCaminhoes.get(String(ab.caminhaoId)) || `#${ab.caminhaoId}`,
        ab.motoristaId
          ? mapaMotoristas.get(String(ab.motoristaId)) || '—'
          : 'Sem motorista',
        ab.viagemId ? mapaViagens.get(String(ab.viagemId)) || 'Vinculada' : 'Avulso',
        resumo.descricaoItens,
        resumo.litros > 0 ? `${resumo.litros.toFixed(2)} L` : '—',
        precoLitro > 0 ? formatarMoeda(precoLitro) : '—',
        respTexto,
        pago ? 'Pago' : 'Pendente',
        formatarMoeda(resumo.valorTotal),
      ];
    });

    const mediaGeral = somaLitros > 0 ? somaValor / somaLitros : 0;

    const filtrosResumo: string[] = [];
    if (dataInicio || dataFim) {
      filtrosResumo.push(
        `Período: ${dataInicio || 'Início'} a ${dataFim || 'Hoje'}`
      );
    }
    if (caminhaoId)
      filtrosResumo.push(`Caminhão: ${mapaCaminhoes.get(caminhaoId)}`);
    if (motoristaId)
      filtrosResumo.push(
        `Motorista: ${
          motoristaId === 'sem_motorista'
            ? 'Sem motorista'
            : mapaMotoristas.get(motoristaId)
        }`
      );
    if (responsavel !== 'todos')
      filtrosResumo.push(`Responsável: ${LABELS_RESPONSAVEL[responsavel]}`);
    if (status !== 'todos')
      filtrosResumo.push(`Status: ${status === 'pago' ? 'Pagos' : 'Pendentes'}`);

    onPayloadChange({
      tipo: 'historico_abastecimentos',
      titulo: 'Relatório Geral de Abastecimentos',
      subtitulo: `${filtrados.length} lançamento(s)`,
      orientacao: 'landscape',
      nomeArquivo: `abastecimentos-${new Date().toISOString().slice(0, 10)}.pdf`,
      filtrosResumo,
      blocosResumo: [
        { label: 'Lançamentos', valor: String(filtrados.length) },
        { label: 'Volume Total', valor: `${somaLitros.toFixed(2)} L` },
        { label: 'Preço Médio / L', valor: formatarMoeda(mediaGeral) },
        { label: 'Total Gasto', valor: formatarMoeda(somaValor) },
      ],
      colunas: [
        'Data',
        'Caminhão',
        'Motorista',
        'Viagem',
        'Posto / Descrição',
        'Litros',
        'R$/L',
        'Responsável',
        'Status',
        'Valor Total',
      ],
      linhas,
      rodapeTotais: [
        'TOTAL GERAL',
        '',
        '',
        '',
        '',
        `${somaLitros.toFixed(2)} L`,
        mediaGeral > 0 ? formatarMoeda(mediaGeral) : '',
        '',
        '',
        formatarMoeda(somaValor),
      ],
    });
  }, [
    filtrados,
    dataInicio,
    dataFim,
    caminhaoId,
    motoristaId,
    responsavel,
    status,
    mapaCaminhoes,
    mapaMotoristas,
    mapaViagens,
    onPayloadChange,
  ]);

  return (
    <div className="space-y-3 text-xs">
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
          <option value="">Todos os caminhões</option>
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
          <option value="">Todos os motoristas</option>
          {motoristas.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
          <option value="sem_motorista">Sem motorista</option>
        </select>
      </div>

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
          <option value="todos">Todos os responsáveis</option>
          <option value="minha_despesa">Minha despesa</option>
          <option value="frigorifico_desconta">Frigorífico desconta</option>
          <option value="frigorifico_ressarce">Frigorífico ressarce</option>
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Status
        </label>
        <select
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as StatusFiltroAbastecimento)
          }
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="todos">Todos</option>
          <option value="pendente">Pendentes</option>
          <option value="pago">Pagos</option>
        </select>
      </div>
    </div>
  );
}