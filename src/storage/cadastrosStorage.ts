export interface Motorista {
  id: string;
  nome: string;
  telefone: string;
  ativo: boolean;
  ajudaCustoMensal?: number; // Valor fixo mensal pago para despesas da estrada
}

export interface Caminhao {
  id: string;
  nome: string;
  placa: string;
  motoristaId: string;
  ativo: boolean;
}

export type DirecaoPedagio = 'N' | 'S' | 'L' | 'O' | 'N/S' | 'L/O';

export interface Pedagio {
  id: string;
  nome: string;
  rodovia: string;
  km: number;
  cidade: string;
  direcao: DirecaoPedagio;
  latitude: number | null;
  longitude: number | null;
}

export interface Frigorifico {
  id: string;
  nome: string;
  cidade: string;
  uf: string;
  telefone: string;
  contato: string;
  observacoes: string;
}

export interface Intermediario {
  id: string;
  nome: string;
  cidade: string;
  uf: string;
  telefone: string;
  contato: string;
  contatosFinanceiros: string;
  outrosContatos: string;
  observacoes: string;
  ativo: boolean;
}

const KEYS = {
  MOTORISTAS: 'bt_cad_motoristas',
  CAMINHOES: 'bt_cad_caminhoes',
  PEDAGIOS: 'bt_cad_pedagios',
  FRIGORIFICOS: 'bt_cad_frigorificos',
  INTERMEDIARIOS: 'bt_cad_intermediarios',
} as const;

export function listarMotoristas(): Motorista[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEYS.MOTORISTAS) || '[]');
    return Array.isArray(raw)
      ? raw.map((m: Partial<Motorista>) => ({
          id: m.id || crypto.randomUUID(),
          nome: m.nome || '',
          telefone: m.telefone || '',
          ativo: m.ativo ?? true,
          ajudaCustoMensal: Number(m.ajudaCustoMensal) || 0,
        }))
      : [];
  } catch {
    return [];
  }
}

export function salvarMotoristas(lista: Motorista[]): void {
  localStorage.setItem(KEYS.MOTORISTAS, JSON.stringify(lista));
}

export function listarCaminhoes(): Caminhao[] {
  try {
    return JSON.parse(localStorage.getItem(KEYS.CAMINHOES) || '[]');
  } catch {
    return [];
  }
}

export function salvarCaminhoes(lista: Caminhao[]): void {
  localStorage.setItem(KEYS.CAMINHOES, JSON.stringify(lista));
}

export function listarPedagios(): Pedagio[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEYS.PEDAGIOS) || '[]');
    return Array.isArray(raw)
      ? raw.map((p: Partial<Pedagio>) => ({
          id: p.id || crypto.randomUUID(),
          nome: p.nome || '',
          rodovia: p.rodovia || '',
          km: Number(p.km) || 0,
          cidade: p.cidade || '',
          direcao: (p.direcao as DirecaoPedagio) || 'N/S',
          latitude:
            p.latitude !== null && p.latitude !== undefined && p.latitude !== ('' as unknown)
              ? Number(p.latitude)
              : null,
          longitude:
            p.longitude !== null && p.longitude !== undefined && p.longitude !== ('' as unknown)
              ? Number(p.longitude)
              : null,
        }))
      : [];
  } catch {
    return [];
  }
}

export function salvarPedagios(lista: Pedagio[]): void {
  localStorage.setItem(KEYS.PEDAGIOS, JSON.stringify(lista));
}

export function listarFrigorificos(): Frigorifico[] {
  try {
    return JSON.parse(localStorage.getItem(KEYS.FRIGORIFICOS) || '[]');
  } catch {
    return [];
  }
}

export function salvarFrigorificos(lista: Frigorifico[]): void {
  localStorage.setItem(KEYS.FRIGORIFICOS, JSON.stringify(lista));
}

export function listarIntermediarios(): Intermediario[] {
  try {
    return JSON.parse(localStorage.getItem(KEYS.INTERMEDIARIOS) || '[]');
  } catch {
    return [];
  }
}

export function salvarIntermediarios(lista: Intermediario[]): void {
  localStorage.setItem(KEYS.INTERMEDIARIOS, JSON.stringify(lista));
}

export interface TagPedagio {
  id: string;
  operadora: string; // Ex.: "Sem Parar", "Caixa", "ConectCar"
  codigo: string; // Identificação / número da tag
  caminhaoId?: string; // Opcional: permite tag avulsa ou vinculada a 1 caminhão
  possuiValePedagio: boolean;
  ativo: boolean;
  observacao?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export type NovaTagPedagio = Omit<TagPedagio, 'id' | 'criadoEm' | 'atualizadoEm'>;

const CHAVE_TAGS_PEDAGIO = 'bt_cadastros_tags_pedagio_v1';
export const EVENTO_TAGS_PEDAGIO_UPDATED = 'bt-tags-pedagio-updated';

function notificarAtualizacaoTags(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENTO_TAGS_PEDAGIO_UPDATED));
  }
}

export function listarTagsPedagio(): TagPedagio[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHAVE_TAGS_PEDAGIO);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TagPedagio[]) : [];
  } catch {
    return [];
  }
}

export function salvarTagsPedagio(tags: TagPedagio[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(CHAVE_TAGS_PEDAGIO, JSON.stringify(tags));
  notificarAtualizacaoTags();
}

export function listarTagsPorCaminhao(
  caminhaoId: string,
  apenasAtivas = false
): TagPedagio[] {
  const idStr = String(caminhaoId);
  return listarTagsPedagio().filter((tag) => {
    const mesmoCaminhao = String(tag.caminhaoId ?? '') === idStr;
    if (!mesmoCaminhao) return false;
    return apenasAtivas ? tag.ativo : true;
  });
}

export function criarTagPedagio(dados: NovaTagPedagio): TagPedagio {
  const agora = new Date().toISOString();
  const nova: TagPedagio = {
    ...dados,
    id: crypto.randomUUID(),
    operadora: dados.operadora.trim(),
    codigo: dados.codigo.trim(),
    caminhaoId: dados.caminhaoId || undefined,
    observacao: dados.observacao?.trim() || undefined,
    criadoEm: agora,
    atualizadoEm: agora,
  };

  const atual = listarTagsPedagio();
  salvarTagsPedagio([nova, ...atual]);
  return nova;
}

export function atualizarTagPedagio(
  id: string,
  patch: Partial<NovaTagPedagio>
): TagPedagio | null {
  const atual = listarTagsPedagio();
  let atualizada: TagPedagio | null = null;

  const proxima = atual.map((tag) => {
    if (tag.id !== id) return tag;
    atualizada = {
      ...tag,
      ...patch,
      operadora:
        patch.operadora !== undefined ? patch.operadora.trim() : tag.operadora,
      codigo: patch.codigo !== undefined ? patch.codigo.trim() : tag.codigo,
      caminhaoId:
        patch.caminhaoId !== undefined
          ? patch.caminhaoId || undefined
          : tag.caminhaoId,
      observacao:
        patch.observacao !== undefined
          ? patch.observacao.trim() || undefined
          : tag.observacao,
      atualizadoEm: new Date().toISOString(),
    };
    return atualizada;
  });

  if (!atualizada) return null;
  salvarTagsPedagio(proxima);
  return atualizada;
}

export function excluirTagPedagio(id: string): void {
  const filtrada = listarTagsPedagio().filter((tag) => tag.id !== id);
  salvarTagsPedagio(filtrada);
}
