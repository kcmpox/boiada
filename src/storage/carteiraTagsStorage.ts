export type OrigemSaldoTag = 'proprio' | 'frigorifico' | 'intermediario';

export type TipoMovimentacaoTag = 'recarga' | 'debito' | 'estorno';

export interface MovimentacaoCarteiraTag {
  id: string;
  tagId: string;
  caminhaoId?: string;
  tipo: TipoMovimentacaoTag;
  origem?: OrigemSaldoTag;
  origemId?: string; // ID de frigorifico ou intermediario cadastrado
  origemNome?: string; // Snapshot legível para histórico/PDF
  valor: number; // Sempre positivo; sinal definido por `tipo`
  data: string; // YYYY-MM-DD ou ISO local
  observacao?: string;
  referenciaId?: string; // Ex.: id de DespesaPedagio para evitar débito duplicado
  criadoEm: string;
}

export interface NovaRecargaTagInput {
  tagId: string;
  caminhaoId?: string;
  origem: OrigemSaldoTag;
  origemId?: string;
  origemNome?: string;
  valor: number;
  data: string;
  observacao?: string;
}

const CHAVE_CARTEIRA_TAGS = 'bt_carteira_tags_movimentacoes_v1';
export const EVENTO_CARTEIRA_TAGS_UPDATED = 'bt-carteira-tags-updated';

function notificarAtualizacao(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENTO_CARTEIRA_TAGS_UPDATED));
  }
}

export function lerMovimentacoesCarteiraTag(): MovimentacaoCarteiraTag[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHAVE_CARTEIRA_TAGS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MovimentacaoCarteiraTag[]) : [];
  } catch {
    return [];
  }
}

export function salvarMovimentacoesCarteiraTag(
  lista: MovimentacaoCarteiraTag[]
): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(CHAVE_CARTEIRA_TAGS, JSON.stringify(lista));
  notificarAtualizacao();
}

export function calcularSaldoTag(tagId: string): number {
  const idStr = String(tagId);
  const total = lerMovimentacoesCarteiraTag()
    .filter((m) => String(m.tagId) === idStr)
    .reduce((acc, m) => {
      if (m.tipo === 'recarga' || m.tipo === 'estorno') return acc + m.valor;
      return acc - m.valor;
    }, 0);

  return Number(total.toFixed(2));
}

export function listarMovimentacoesPorTag(
  tagId: string
): MovimentacaoCarteiraTag[] {
  const idStr = String(tagId);
  return lerMovimentacoesCarteiraTag()
    .filter((m) => String(m.tagId) === idStr)
    .sort((a, b) => b.data.localeCompare(a.data));
}

export function adicionarSaldoTag(
  input: NovaRecargaTagInput
): MovimentacaoCarteiraTag {
  const valorLimpo = Number(input.valor);
  if (Number.isNaN(valorLimpo) || valorLimpo <= 0) {
    throw new Error('O valor da recarga deve ser maior que zero.');
  }

  const mov: MovimentacaoCarteiraTag = {
    id: crypto.randomUUID(),
    tagId: String(input.tagId),
    caminhaoId: input.caminhaoId ? String(input.caminhaoId) : undefined,
    tipo: 'recarga',
    origem: input.origem,
    origemId: input.origemId || undefined,
    origemNome:
      input.origem === 'proprio'
        ? 'Saldo próprio'
        : input.origemNome?.trim() || undefined,
    valor: Number(valorLimpo.toFixed(2)),
    data: input.data,
    observacao: input.observacao?.trim() || undefined,
    criadoEm: new Date().toISOString(),
  };

  const atual = lerMovimentacoesCarteiraTag();
  salvarMovimentacoesCarteiraTag([mov, ...atual]);
  return mov;
}

export function debitarSaldoTag(params: {
  tagId: string;
  caminhaoId?: string;
  valor: number;
  data: string;
  referenciaId: string;
  observacao?: string;
}): MovimentacaoCarteiraTag {
  const atual = lerMovimentacoesCarteiraTag();
  const existente = atual.find(
    (m) => m.tipo === 'debito' && m.referenciaId === params.referenciaId
  );

  const valorLimpo = Number(params.valor.toFixed(2));

  if (existente) {
    const proxima = atual.map((m) =>
      m.id === existente.id
        ? {
            ...m,
            tagId: String(params.tagId),
            caminhaoId: params.caminhaoId
              ? String(params.caminhaoId)
              : undefined,
            valor: valorLimpo,
            data: params.data,
            observacao: params.observacao?.trim() || m.observacao,
          }
        : m
    );
    salvarMovimentacoesCarteiraTag(proxima);
    return { ...existente, valor: valorLimpo };
  }

  const mov: MovimentacaoCarteiraTag = {
    id: crypto.randomUUID(),
    tagId: String(params.tagId),
    caminhaoId: params.caminhaoId ? String(params.caminhaoId) : undefined,
    tipo: 'debito',
    valor: valorLimpo,
    data: params.data,
    referenciaId: params.referenciaId,
    observacao: params.observacao?.trim() || undefined,
    criadoEm: new Date().toISOString(),
  };

  salvarMovimentacoesCarteiraTag([mov, ...atual]);
  return mov;
}

export function estornarDebitoTagPorReferencia(referenciaId: string): void {
  const atual = lerMovimentacoesCarteiraTag();
  const filtrada = atual.filter((m) => m.referenciaId !== referenciaId);
  if (filtrada.length !== atual.length) {
    salvarMovimentacoesCarteiraTag(filtrada);
  }
}

export function excluirMovimentacaoCarteiraTag(id: string): void {
  const filtrada = lerMovimentacoesCarteiraTag().filter((m) => m.id !== id);
  salvarMovimentacoesCarteiraTag(filtrada);
}
