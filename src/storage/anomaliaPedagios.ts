import { type DespesaPedagio } from './despesasPedagiosStorage';

export interface AnomaliaDuplicidadeTag {
  passagemId: string;
  conflitosIds: string[];
  motivo: string;
  janelaMinutos: number;
  temCarteira: boolean;
  temResponsavelExterno: boolean;
}

function parseMs(iso?: string): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function mesmaPraca(a: DespesaPedagio, b: DespesaPedagio): boolean {
  if (a.pedagioId && b.pedagioId) {
    return String(a.pedagioId) === String(b.pedagioId);
  }
  const nomeA = (a.nomePedagio || '').trim().toLowerCase();
  const nomeB = (b.nomePedagio || '').trim().toLowerCase();
  return Boolean(nomeA && nomeB && nomeA === nomeB);
}

/**
 * Detecta duplicidade de pagamento entre tags para o mesmo caminhão dentro de uma
 * janela de tempo quando há cobranças concorrentes em que ao menos uma utiliza
 * saldo da carteira da tag e outra gera despesa com `responsavelPagamento`
 * (ou conflito equivalente entre tags distintas do mesmo veículo).
 */
export function calcularMapaAnomaliasPedagios(
  registros: DespesaPedagio[],
  janelaMinutos = 30
): Map<string, AnomaliaDuplicidadeTag> {
  const toleranciaMs = janelaMinutos * 60_000;
  const mapa = new Map<string, AnomaliaDuplicidadeTag>();

  const ativos = registros.filter((r) => !r.arquivado && r.caminhaoId);

  for (let i = 0; i < ativos.length; i++) {
    const a = ativos[i];
    const tsA = parseMs(a.dataHora);
    if (tsA === null) continue;

    const conflitos: DespesaPedagio[] = [];

    for (let j = 0; j < ativos.length; j++) {
      if (i === j) continue;
      const b = ativos[j];
      if (String(a.caminhaoId) !== String(b.caminhaoId)) continue;

      const tsB = parseMs(b.dataHora);
      if (tsB === null) continue;

      if (Math.abs(tsA - tsB) > toleranciaMs) continue;

      const tagDiferente =
        Boolean(a.tagId && b.tagId && String(a.tagId) !== String(b.tagId)) ||
        Boolean(
          a.tagOperadora && b.tagOperadora && a.tagOperadora !== b.tagOperadora
        );

      const carteiraVsResponsavel =
        (Boolean(a.utilizouSaldoCarteiraTag) &&
          Boolean(b.responsavelPagamento)) ||
        (Boolean(b.utilizouSaldoCarteiraTag) &&
          Boolean(a.responsavelPagamento));

      const conflitoEquivalenteEntreTags =
        tagDiferente && (carteiraVsResponsavel || mesmaPraca(a, b));

      if (carteiraVsResponsavel || conflitoEquivalenteEntreTags) {
        conflitos.push(b);
      }
    }

    if (conflitos.length > 0) {
      const grupo = [a, ...conflitos];
      const temCarteira = grupo.some((g) =>
        Boolean(g.utilizouSaldoCarteiraTag)
      );
      const temResponsavelExterno = grupo.some((g) =>
        Boolean(g.responsavelPagamento)
      );
      const teveCarteiraVsResponsavel = conflitos.some(
        (b) =>
          (Boolean(a.utilizouSaldoCarteiraTag) &&
            Boolean(b.responsavelPagamento)) ||
          (Boolean(b.utilizouSaldoCarteiraTag) &&
            Boolean(a.responsavelPagamento))
      );

      mapa.set(a.id, {
        passagemId: a.id,
        conflitosIds: conflitos.map((c) => c.id),
        motivo: teveCarteiraVsResponsavel
          ? 'Conflito entre saldo da carteira da tag e cobrança com responsável pelo pagamento'
          : 'Cobranças concorrentes em tags distintas do mesmo caminhão',
        janelaMinutos,
        temCarteira,
        temResponsavelExterno,
      });
    }
  }

  return mapa;
}
