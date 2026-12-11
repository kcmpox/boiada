import { useEffect, useMemo, useState } from 'react';
import type { Abastecimento } from '../../../../storage/abastecimentosStorage';
import type { PayloadGeracaoPdfAbastecimentos } from '../../../../utils/pdfAbastecimentosGenerator';
import {
  extrairDataIsoAbastecimento,
  extrairHodometroAbastecimento,
  formatarDataBrAbastecimento,
  formatarMoeda,
  resumirCombustivelParaMedia,
  type FiltroInicialAbastecimentosPDF,
  type OpcaoSimples,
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
  filtroInicial?: FiltroInicialAbastecimentosPDF | null;
}

interface TrechoConsumo {
  id: string;
  caminhaoId: string;
  caminhaoNome: string;
  motoristaNome: string;
  dataAnterior: string;
  dataAtual: string;
  kmAnterior: number;
  kmAtual: number;
  kmPercorrido: number;
  litros: number;
  valor: number;
  qtdAbastecimentos: number;
  litrosPorKm: number;
  litrosPor100Km: number;
  kmPorLitro: number;
  custoPorKm: number;
}

interface ResumoCaminhaoConsumo {
  caminhaoId: string;
  caminhaoNome: string;
  trechos: number;
  kmTotal: number;
  litrosTotal: number;
  valorTotal: number;
  mediaLitrosPorKm: number;
  mediaLitrosPor100Km: number;
  mediaKmPorLitro: number;
  custoMedioKm: number;
  melhorTrechoLKm: number;
  piorTrechoLKm: number;
}

const VOLUME_MINIMO_CICLO_LITROS = 350;

function obterLitrosCombustivelReais(ab: Abastecimento): number {
  const itens = ab.itens || [];
  if (itens.length === 0) {
    const descRaiz = String(
      (ab as unknown as Record<string, unknown>).posto || ''
    ).toLowerCase();
    if (
      descRaiz.includes('arla') ||
      descRaiz.includes('aditivo') ||
      descRaiz.includes('oleo') ||
      descRaiz.includes('óleo')
    ) {
      return 0;
    }
    return Number((ab as unknown as Record<string, unknown>).litros || 0);
  }

  let litrosDiesel = 0;
  for (const it of itens) {
    const desc = String(
      (it as unknown as Record<string, unknown>).descricao ||
        (it as unknown as Record<string, unknown>).tipo ||
        ''
    ).toLowerCase();
    if (
      desc.includes('arla') ||
      desc.includes('aditivo') ||
      desc.includes('oleo') ||
      desc.includes('óleo')
    ) {
      continue;
    }
    litrosDiesel += Number(
      (it as unknown as Record<string, unknown>).quantidade ||
        (it as unknown as Record<string, unknown>).litros ||
        0
    );
  }

  return litrosDiesel;
}

function formatarDataCurta(dataBr: string): string {
  return dataBr.length >= 5 ? dataBr.slice(0, 5) : dataBr;
}

export function RelatorioMediaConsumoKm({
  onPayloadChange,
  onFiltrosAtivosChange,
  sinalLimpar,
  abastecimentos,
  caminhoes,
  mapaCaminhoes,
  mapaMotoristas,
  filtroInicial,
}: Props) {
  const [caminhaoId, setCaminhaoId] = useState<string>('');
  const [dataInicio, setDataInicio] = useState<string>(
    filtroInicial?.dataInicio || ''
  );
  const [dataFim, setDataFim] = useState<string>(filtroInicial?.dataFim || '');
  const [usarBaseAnteriorPeriodo, setUsarBaseAnteriorPeriodo] =
    useState<boolean>(true);
  const [agruparParciais, setAgruparParciais] = useState<boolean>(true);

  useEffect(() => {
    if (sinalLimpar === 0) return;
    setCaminhaoId('');
    setDataInicio('');
    setDataFim('');
    setUsarBaseAnteriorPeriodo(true);
    setAgruparParciais(true);
  }, [sinalLimpar]);

  useEffect(() => {
    onFiltrosAtivosChange(
      Boolean(
        caminhaoId ||
          dataInicio ||
          dataFim ||
          !usarBaseAnteriorPeriodo ||
          !agruparParciais
      )
    );
  }, [
    caminhaoId,
    dataInicio,
    dataFim,
    usarBaseAnteriorPeriodo,
    agruparParciais,
    onFiltrosAtivosChange,
  ]);

  const analiseConsumo = useMemo(() => {
    const ordenados = [...abastecimentos]
      .filter((ab) => !caminhaoId || String(ab.caminhaoId) === caminhaoId)
      .sort((a, b) => {
        const cmpData = (a.dataHora || '').localeCompare(b.dataHora || '');
        if (cmpData !== 0) return cmpData;
        const kmA = extrairHodometroAbastecimento(a) ?? 0;
        const kmB = extrairHodometroAbastecimento(b) ?? 0;
        return kmA - kmB;
      });

    const porCaminhao = new Map<string, Abastecimento[]>();
    for (const ab of ordenados) {
      const cId = String(ab.caminhaoId || 'sem_caminhao');
      const lista = porCaminhao.get(cId) || [];
      lista.push(ab);
      porCaminhao.set(cId, lista);
    }

    const todosTrechos: TrechoConsumo[] = [];
    let registrosSemHodometro = 0;
    let trechosInvalidosKm = 0;

    for (const [cId, listaCaminhao] of porCaminhao.entries()) {
      const caminhaoNome =
        mapaCaminhoes.get(cId) || `Caminhão #${cId}`;

      const apenasCombustivel = listaCaminhao.filter(
        (ab) => obterLitrosCombustivelReais(ab) > 0
      );

      let ancora: Abastecimento | null = null;
      let litrosAcumulados = 0;
      let valorAcumulado = 0;
      let qtdAcumulada = 0;

      for (const atual of apenasCombustivel) {
        const kmAtual = extrairHodometroAbastecimento(atual);
        const temHodometroReal = kmAtual !== null && !atual.hodometroEstimado;
        const litrosAtual = obterLitrosCombustivelReais(atual);
        const { valorCombustivel } = resumirCombustivelParaMedia(atual);

        if (!temHodometroReal) {
          registrosSemHodometro += 1;
          if (ancora && agruparParciais) {
            litrosAcumulados += litrosAtual;
            valorAcumulado += valorCombustivel;
            qtdAcumulada += 1;
          }
          continue;
        }

        const ehAbastecimentoCompleto =
          !agruparParciais || litrosAtual >= VOLUME_MINIMO_CICLO_LITROS;

        if (!ancora) {
          if (ehAbastecimentoCompleto) {
            ancora = atual;
            litrosAcumulados = 0;
            valorAcumulado = 0;
            qtdAcumulada = 0;
          }
          continue;
        }

        litrosAcumulados += litrosAtual;
        valorAcumulado += valorCombustivel;
        qtdAcumulada += 1;

        if (!ehAbastecimentoCompleto) {
          continue;
        }

        const kmAnterior = extrairHodometroAbastecimento(ancora)!;
        const kmPercorrido = Number((kmAtual - kmAnterior).toFixed(1));

        const dataAtualIso = extrairDataIsoAbastecimento(atual.dataHora);
        const dataAnteriorIso = extrairDataIsoAbastecimento(ancora.dataHora);

        const dentroFiltroData =
          (!dataInicio || (dataAtualIso && dataAtualIso >= dataInicio)) &&
          (!dataFim || (dataAtualIso && dataAtualIso <= dataFim)) &&
          (usarBaseAnteriorPeriodo ||
            !dataInicio ||
            (dataAnteriorIso && dataAnteriorIso >= dataInicio));

        if (kmPercorrido <= 0 || litrosAcumulados <= 0) {
          trechosInvalidosKm += 1;
        } else if (dentroFiltroData) {
          const litrosPorKm = litrosAcumulados / kmPercorrido;
          const litrosPor100Km = litrosPorKm * 100;
          const kmPorLitro = kmPercorrido / litrosAcumulados;
          const custoPorKm = valorAcumulado / kmPercorrido;

          todosTrechos.push({
            id: atual.id,
            caminhaoId: cId,
            caminhaoNome,
            motoristaNome: atual.motoristaId
              ? mapaMotoristas.get(String(atual.motoristaId)) || '—'
              : 'Sem motorista',
            dataAnterior: formatarDataBrAbastecimento(ancora.dataHora),
            dataAtual: formatarDataBrAbastecimento(atual.dataHora),
            kmAnterior,
            kmAtual,
            kmPercorrido,
            litros: litrosAcumulados,
            valor: valorAcumulado,
            qtdAbastecimentos: qtdAcumulada,
            litrosPorKm,
            litrosPor100Km,
            kmPorLitro,
            custoPorKm,
          });
        }

        ancora = atual;
        litrosAcumulados = 0;
        valorAcumulado = 0;
        qtdAcumulada = 0;
      }
    }

    const mapaResumoCaminhao = new Map<string, ResumoCaminhaoConsumo>();
    for (const t of todosTrechos) {
      const atual = mapaResumoCaminhao.get(t.caminhaoId) || {
        caminhaoId: t.caminhaoId,
        caminhaoNome: t.caminhaoNome,
        trechos: 0,
        kmTotal: 0,
        litrosTotal: 0,
        valorTotal: 0,
        mediaLitrosPorKm: 0,
        mediaLitrosPor100Km: 0,
        mediaKmPorLitro: 0,
        custoMedioKm: 0,
        melhorTrechoLKm: t.litrosPorKm,
        piorTrechoLKm: t.litrosPorKm,
      };

      atual.trechos += 1;
      atual.kmTotal += t.kmPercorrido;
      atual.litrosTotal += t.litros;
      atual.valorTotal += t.valor;
      if (t.litrosPorKm < atual.melhorTrechoLKm) {
        atual.melhorTrechoLKm = t.litrosPorKm;
      }
      if (t.litrosPorKm > atual.piorTrechoLKm) {
        atual.piorTrechoLKm = t.litrosPorKm;
      }

      mapaResumoCaminhao.set(t.caminhaoId, atual);
    }

    const resumosCaminhoes = Array.from(mapaResumoCaminhao.values()).map((r) => {
      const mediaLitrosPorKm = r.kmTotal > 0 ? r.litrosTotal / r.kmTotal : 0;
      return {
        ...r,
        mediaLitrosPorKm,
        mediaLitrosPor100Km: mediaLitrosPorKm * 100,
        mediaKmPorLitro: r.litrosTotal > 0 ? r.kmTotal / r.litrosTotal : 0,
        custoMedioKm: r.kmTotal > 0 ? r.valorTotal / r.kmTotal : 0,
      };
    });

    const kmGeral = todosTrechos.reduce((acc, t) => acc + t.kmPercorrido, 0);
    const litrosGeral = todosTrechos.reduce((acc, t) => acc + t.litros, 0);
    const valorGeral = todosTrechos.reduce((acc, t) => acc + t.valor, 0);

    const mediaGeralLKm = kmGeral > 0 ? litrosGeral / kmGeral : 0;
    const mediaGeralL100Km = mediaGeralLKm * 100;
    const mediaGeralKmL = litrosGeral > 0 ? kmGeral / litrosGeral : 0;
    const custoGeralKm = kmGeral > 0 ? valorGeral / kmGeral : 0;

    return {
      todosTrechos,
      resumosCaminhoes,
      kmGeral,
      litrosGeral,
      valorGeral,
      mediaGeralLKm,
      mediaGeralL100Km,
      mediaGeralKmL,
      custoGeralKm,
      registrosSemHodometro,
      trechosInvalidosKm,
    };
  }, [
    abastecimentos,
    caminhaoId,
    dataInicio,
    dataFim,
    usarBaseAnteriorPeriodo,
    agruparParciais,
    mapaCaminhoes,
    mapaMotoristas,
  ]);

  useEffect(() => {
    const {
      todosTrechos,
      resumosCaminhoes,
      kmGeral,
      litrosGeral,
      valorGeral,
      mediaGeralLKm,
      mediaGeralL100Km,
      mediaGeralKmL,
      custoGeralKm,
      registrosSemHodometro,
      trechosInvalidosKm,
    } = analiseConsumo;

    const mediaPorCaminhaoMap = new Map<string, number>();
    for (const r of resumosCaminhoes) {
      mediaPorCaminhaoMap.set(r.caminhaoId, r.mediaLitrosPorKm);
    }

    const linhasResumo = resumosCaminhoes.map((r) => [
      r.caminhaoNome,
      String(r.trechos),
      `${r.kmTotal.toFixed(1)} km`,
      `${r.litrosTotal.toFixed(2)} L`,
      `${r.mediaLitrosPorKm.toFixed(3)} L/km`,
      `${r.mediaLitrosPor100Km.toFixed(1)} L/100km`,
      `${r.mediaKmPorLitro.toFixed(2)} km/L`,
      `${r.melhorTrechoLKm.toFixed(3)} / ${r.piorTrechoLKm.toFixed(3)}`,
      `${formatarMoeda(r.custoMedioKm)}/km`,
    ]);

    const linhasTrechos = todosTrechos.map((t) => {
      const refMedia = mediaPorCaminhaoMap.get(t.caminhaoId) || mediaGeralLKm;
      const variacaoPct =
        refMedia > 0 ? ((t.litrosPorKm - refMedia) / refMedia) * 100 : 0;
      const sinal = variacaoPct > 0.5 ? '+' : '';
      const textoVar =
        Math.abs(variacaoPct) < 0.5
          ? 'Na média (0%)'
          : `${sinal}${variacaoPct.toFixed(1)}% ${
              variacaoPct > 0 ? '(Acima)' : '(Econ.)'
            }`;

      const infoLitros =
        t.qtdAbastecimentos > 1
          ? `${t.litros.toFixed(2)} L (${t.qtdAbastecimentos}x)`
          : `${t.litros.toFixed(2)} L`;

      return [
        t.dataAtual,
        `${formatarDataCurta(t.dataAnterior)} a ${formatarDataCurta(t.dataAtual)}`,
        t.caminhaoNome,
        t.motoristaNome,
        `${t.kmAnterior.toLocaleString('pt-BR')} - ${t.kmAtual.toLocaleString('pt-BR')}`,
        `${t.kmPercorrido.toFixed(1)} km`,
        infoLitros,
        `${t.litrosPorKm.toFixed(3)} L/km`,
        `${t.kmPorLitro.toFixed(2)} km/L`,
        `${formatarMoeda(t.custoPorKm)}/km`,
        textoVar,
      ];
    });

    const filtrosResumo: string[] = [];
    if (caminhaoId) {
      filtrosResumo.push(`Caminhão: ${mapaCaminhoes.get(caminhaoId)}`);
    } else {
      filtrosResumo.push('Frota: Todos os caminhões');
    }
    if (dataInicio || dataFim) {
      filtrosResumo.push(
        `Período: ${dataInicio || 'Início'} a ${dataFim || 'Hoje'}`
      );
    }
    filtrosResumo.push(
      agruparParciais
        ? `Modo: Consolidado por ciclo (>= ${VOLUME_MINIMO_CICLO_LITROS} L)`
        : 'Modo: Trecho a trecho individual'
    );

    const avisos: string[] = [
      agruparParciais
        ? `Nota: Abastecimentos parciais (< ${VOLUME_MINIMO_CICLO_LITROS} L) são acumulados automaticamente até o próximo abastecimento completo, desconsiderando Arla 32.`
        : 'Nota: Cálculo trecho a trecho entre abastecimentos de combustível com hodômetro registrado, desconsiderando Arla 32.',
    ];
    if (registrosSemHodometro > 0 && !agruparParciais) {
      avisos.push(
        `${registrosSemHodometro} lançamento(s) sem hodômetro real informado foram desconsiderados.`
      );
    }
    if (trechosInvalidosKm > 0) {
      avisos.push(
        `${trechosInvalidosKm} intervalo(s) com hodômetro menor ou igual ao anterior foram ignorados.`
      );
    }

    onPayloadChange({
      tipo: 'media_litro_km',
      titulo: 'Relatório Técnico de Consumo (Litro por KM)',
      subtitulo: `${todosTrechos.length} ciclo(s) apurado(s)`,
      orientacao: 'landscape',
      nomeArquivo: `consumo-litro-por-km-${new Date().toISOString().slice(0, 10)}.pdf`,
      filtrosResumo,
      blocosResumo: [
        {
          label: 'Média Geral (L/km)',
          valor:
            kmGeral > 0
              ? `${mediaGeralLKm.toFixed(3)} L/km (${mediaGeralL100Km.toFixed(1)} L/100km)`
              : 'Sem dados',
        },
        {
          label: 'Rendimento Médio',
          valor: litrosGeral > 0 ? `${mediaGeralKmL.toFixed(2)} km/L` : '—',
        },
        {
          label: 'Distância / Volume',
          valor: `${kmGeral.toFixed(1)} km | ${litrosGeral.toFixed(1)} L`,
        },
        {
          label: 'Custo Médio Comb.',
          valor:
            kmGeral > 0
              ? `${formatarMoeda(custoGeralKm)}/km (${formatarMoeda(valorGeral)})`
              : '—',
        },
      ],
      colunas: [
        'Caminhão',
        'Ciclos',
        'KM Apurado',
        'Litros',
        'Média (L/km)',
        'L / 100km',
        'Média (km/L)',
        'Melhor / Pior (L/km)',
        'Custo / KM',
      ],
      linhas: linhasResumo,
      rodapeTotais:
        resumosCaminhoes.length > 0
          ? [
              'MÉDIA GERAL FROTA',
              String(todosTrechos.length),
              `${kmGeral.toFixed(1)} km`,
              `${litrosGeral.toFixed(2)} L`,
              `${mediaGeralLKm.toFixed(3)} L/km`,
              `${mediaGeralL100Km.toFixed(1)} L/100km`,
              `${mediaGeralKmL.toFixed(2)} km/L`,
              '—',
              `${formatarMoeda(custoGeralKm)}/km`,
            ]
          : undefined,
      tabelasExtras:
        linhasTrechos.length > 0
          ? [
              {
                titulo:
                  'Detalhamento por Ciclo de Abastecimento (Ordem Cronológica)',
                colunas: [
                  'Data',
                  'Intervalo',
                  'Caminhão',
                  'Motorista',
                  'Hodômetro (Ant. - Atual)',
                  'Distância',
                  'Litros',
                  'Consumo (L/km)',
                  'Rendimento',
                  'Custo / KM',
                  'Vs. Média',
                ],
                linhas: linhasTrechos,
              },
            ]
          : undefined,
      notaRodape: avisos.join(' '),
    });
  }, [
    analiseConsumo,
    caminhaoId,
    dataInicio,
    dataFim,
    agruparParciais,
    mapaCaminhoes,
    onPayloadChange,
  ]);

  return (
    <div className="space-y-3 text-xs">
      <div>
        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
          Caminhão
        </label>
        <select
          value={caminhaoId}
          onChange={(e) => setCaminhaoId(e.target.value)}
          className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
        >
          <option value="">Todos os caminhões (separados por placa)</option>
          {caminhoes.map((c) => (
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

      <label className="flex items-start gap-2 pt-1 text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={agruparParciais}
          onChange={(e) => setAgruparParciais(e.target.checked)}
          className="rounded border-slate-300 text-brand-500 mt-0.5"
        />
        <span>
          Consolidar abastecimentos parciais (&lt; {VOLUME_MINIMO_CICLO_LITROS} L) no ciclo seguinte
        </span>
      </label>

      <label className="flex items-start gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={usarBaseAnteriorPeriodo}
          onChange={(e) => setUsarBaseAnteriorPeriodo(e.target.checked)}
          className="rounded border-slate-300 text-brand-500 mt-0.5"
        />
        <span>
          Usar último ciclo anterior ao período como hodômetro inicial do 1º trecho
        </span>
      </label>

      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Resumo Apurado
        </div>
        {analiseConsumo.kmGeral > 0 ? (
          <>
            <div className="flex justify-between">
              <span className="text-slate-500">Média Geral (L/km):</span>
              <strong className="font-mono text-brand-600 dark:text-brand-400">
                {analiseConsumo.mediaGeralLKm.toFixed(3)} L/km
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Consumo / 100 km:</span>
              <strong className="font-mono">
                {analiseConsumo.mediaGeralL100Km.toFixed(1)} L/100km
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Rendimento (km/L):</span>
              <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                {analiseConsumo.mediaGeralKmL.toFixed(2)} km/L
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Ciclos calculados:</span>
              <strong className="font-mono">
                {analiseConsumo.todosTrechos.length}
              </strong>
            </div>
          </>
        ) : (
          <p className="text-[11px] text-amber-600 dark:text-amber-400">
            São necessários pelo menos 2 ciclos de combustível com hodômetro registrado no mesmo caminhão para calcular o intervalo.
          </p>
        )}
      </div>
    </div>
  );
}