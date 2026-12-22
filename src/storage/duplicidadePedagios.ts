import {
  type DespesaPedagio,
  lerDespesasPedagios,
} from './despesasPedagiosStorage';

export type JanelaDuplicidadeMinutos = 5 | 15 | 30;

export interface CandidatoDuplicidadePedagio {
  despesa: DespesaPedagio;
  diferencaMinutos: number;
  mesmoCaminhao: boolean;
  mesmaPraca: boolean;
}

function parseDataHoraMs(valor?: string): number | null {
  if (!valor) return null;
  const ms = new Date(valor).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function buscarPossiveisDuplicidadesPedagio(params: {
  dataHora: string;
  janelaMinutos: JanelaDuplicidadeMinutos;
  caminhaoId?: string;
  pedagioId?: string;
  nomePedagio?: string;
  ignorarId?: string;
  registros?: DespesaPedagio[];
}): CandidatoDuplicidadePedagio[] {
  const tsAtual = parseDataHoraMs(params.dataHora);
  if (tsAtual === null) return [];

  const toleranciaMs = params.janelaMinutos * 60_000;
  const nomeAlvo = (params.nomePedagio || '').trim().toLowerCase();
  const base = params.registros ?? lerDespesasPedagios();

  const encontrados: CandidatoDuplicidadePedagio[] = [];

  for (const item of base) {
    if (params.ignorarId && item.id === params.ignorarId) continue;

    const tsItem = parseDataHoraMs(item.dataHora);
    if (tsItem === null) continue;

    const diffMs = Math.abs(tsItem - tsAtual);
    if (diffMs > toleranciaMs) continue;

    const mesmoCaminhao = Boolean(
      params.caminhaoId &&
        item.caminhaoId &&
        String(item.caminhaoId) === String(params.caminhaoId)
    );

    const mesmaPraca = Boolean(
      (params.pedagioId &&
        item.pedagioId &&
        String(item.pedagioId) === String(params.pedagioId)) ||
        (nomeAlvo &&
          item.nomePedagio &&
          item.nomePedagio.trim().toLowerCase() === nomeAlvo)
    );

    encontrados.push({
      despesa: item,
      diferencaMinutos: Math.round(diffMs / 60_000),
      mesmoCaminhao,
      mesmaPraca,
    });
  }

  return encontrados.sort((a, b) => {
    if (a.diferencaMinutos !== b.diferencaMinutos) {
      return a.diferencaMinutos - b.diferencaMinutos;
    }
    const scoreA = (a.mesmoCaminhao ? 2 : 0) + (a.mesmaPraca ? 1 : 0);
    const scoreB = (b.mesmoCaminhao ? 2 : 0) + (b.mesmaPraca ? 1 : 0);
    return scoreB - scoreA;
  });
}
