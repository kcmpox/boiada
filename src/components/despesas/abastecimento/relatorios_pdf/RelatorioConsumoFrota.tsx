import { useEffect, useMemo, useState } from 'react';
import type { Abastecimento } from '../../../../storage/abastecimentosStorage';
import type { PayloadGeracaoPdfAbastecimentos } from '../../../../utils/pdfAbastecimentosGenerator';
import {
  extrairDataIsoAbastecimento,
  formatarMoeda,
  resumirItensAbastecimento,
  type FiltroInicialAbastecimentosPDF,
} from './types';

interface Props {
  onPayloadChange: (p: PayloadGeracaoPdfAbastecimentos | null) => void;
  onFiltrosAtivosChange: (ativo: boolean) => void;
  sinalLimpar: number;
  abastecimentos: Abastecimento[];
  mapaCaminhoes: Map<string, string>;
  mapaMotoristas: Map<string, string>;
  filtroInicial?: FiltroInicialAbastecimentosPDF | null;
}

export function RelatorioConsumoFrota({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  abastecimentos,
  mapaCaminhoes,
  mapaMotoristas,
  filtroInicial,
}: Props) {
  const [dataInicio, setDataInicio] = useState(filtroInicial?.dataInicio || '');
  const [dataFim, setDataFim] = useState(filtroInicial?.dataFim || '');
  const [agruparPor, setAgruparPor] = useState<'caminhao' | 'motorista'>(
    'caminhao'
  );

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setDataInicio('');
    setDataFim('');
  }, [sinalLimpar]);

  useEffect(() => {
    onFiltrosAtivosChange(Boolean(dataInicio || dataFim));
  }, [dataInicio, dataFim, onFiltrosAtivosChange]);

  const filtrados = useMemo(() => {
    return abastecimentos.filter((ab) => {
      const dataIso = extrairDataIsoAbastecimento(ab.dataHora);
      if (dataInicio && (!dataIso || dataIso < dataInicio)) return false;
      if (dataFim && (!dataIso || dataIso > dataFim)) return false;
      return true;
    });
  }, [abastecimentos, dataInicio, dataFim]);

  useEffect(() => {
    const grupos = new Map<
      string,
      { nome: string; qtd: number; litros: number; valor: number }
    >();

    for (const ab of filtrados) {
      const chave =
        agruparPor === 'caminhao'
          ? String(ab.caminhaoId || 'sem_caminhao')
          : String(ab.motoristaId || 'sem_motorista');

      const nome =
        agruparPor === 'caminhao'
          ? mapaCaminhoes.get(chave) || 'Caminhão não identificado'
          : ab.motoristaId
            ? mapaMotoristas.get(chave) || 'Motorista não identificado'
            : 'Sem motorista';

      const resumo = resumirItensAbastecimento(ab);
      const atual = grupos.get(chave) || {
        nome,
        qtd: 0,
        litros: 0,
        valor: 0,
      };

      atual.qtd += 1;
      atual.litros += resumo.litros;
      atual.valor += resumo.valorTotal;
      grupos.set(chave, atual);
    }

    let totQtd = 0;
    let totLitros = 0;
    let totValor = 0;

    const linhas = Array.from(grupos.values()).map((g) => {
      totQtd += g.qtd;
      totLitros += g.litros;
      totValor += g.valor;
      const media = g.litros > 0 ? g.valor / g.litros : 0;

      return [
        g.nome,
        String(g.qtd),
        `${g.litros.toFixed(2)} L`,
        media > 0 ? formatarMoeda(media) : '—',
        formatarMoeda(g.valor),
      ];
    });

    const mediaTotal = totLitros > 0 ? totValor / totLitros : 0;

    onPayloadChange({
      tipo: 'consumo_frota',
      titulo:
        agruparPor === 'caminhao'
          ? 'Consumo de Combustível por Caminhão'
          : 'Consumo de Combustível por Motorista',
      orientacao: 'portrait',
      nomeArquivo: `consumo-combustivel-${agruparPor}-${new Date().toISOString().slice(0, 10)}.pdf`,
      filtrosResumo:
        dataInicio || dataFim
          ? [`Período: ${dataInicio || 'Início'} a ${dataFim || 'Hoje'}`]
          : ['Todo o histórico'],
      colunas: [
        agruparPor === 'caminhao' ? 'Caminhão' : 'Motorista',
        'Abastecimentos',
        'Volume (Litros)',
        'Preço Médio / L',
        'Total Gasto',
      ],
      linhas,
      rodapeTotais: [
        'TOTAL',
        String(totQtd),
        `${totLitros.toFixed(2)} L`,
        mediaTotal > 0 ? formatarMoeda(mediaTotal) : '',
        formatarMoeda(totValor),
      ],
    });
  }, [
    filtrados,
    agruparPor,
    dataInicio,
    dataFim,
    mapaCaminhoes,
    mapaMotoristas,
    onPayloadChange,
  ]);

  return (
    <div className="space-y-3 text-xs">
      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Agrupar Por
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