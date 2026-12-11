import type {
  Abastecimento,
  ResponsavelPagamentoAbastecimento,
} from '../../../../storage/abastecimentosStorage';
import { despesaJaFoiPaga } from '../../../../storage/recebimentosStorage';

export type StatusFiltroAbastecimento = 'todos' | 'pendente' | 'pago';
export type ResponsavelFiltroAbastecimento =
  | 'todos'
  | ResponsavelPagamentoAbastecimento;

export interface FiltroInicialAbastecimentosPDF {
  dataInicio?: string;
  dataFim?: string;
  motoristaId?: string;
  responsavel?: ResponsavelFiltroAbastecimento;
  status?: StatusFiltroAbastecimento;
}

export interface OpcaoSimples {
  id: string;
  nome: string;
}

export const LABELS_RESPONSAVEL: Record<string, string> = {
  minha_despesa: 'Minha despesa',
  frigorifico_desconta: 'Frigorífico desconta',
  frigorifico_ressarce: 'Frigorífico ressarce',
};

export function extrairDataIsoAbastecimento(dataHora: string): string {
  if (!dataHora) return '';
  if (dataHora.includes('T')) return dataHora.split('T')[0] || '';
  if (dataHora.includes(' ')) return dataHora.split(' ')[0] || '';
  return dataHora.slice(0, 10);
}

export function formatarDataBrAbastecimento(dataHora: string): string {
  const iso = extrairDataIsoAbastecimento(dataHora);
  if (!iso) return '—';
  const [a, m, d] = iso.split('-');
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

export function formatarMoeda(v: number): string {
  return (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function abastecimentoEstaPagoPdf(ab: Abastecimento): boolean {
  if (despesaJaFoiPaga(ab.id)) return true;
  return (ab.itens || []).some(
    (it) => despesaJaFoiPaga(`${ab.id}::${it.id}`) || despesaJaFoiPaga(it.id)
  );
}

function normalizarChaveResponsavel(raw: unknown): string {
  const txt = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (!txt) return 'minha_despesa';
  if (txt.includes('ressarc') || txt.includes('reembols')) {
    return 'frigorifico_ressarce';
  }
  if (txt.includes('descont') || txt.includes('abat')) {
    return 'frigorifico_desconta';
  }
  if (
    txt.includes('minha') ||
    txt.includes('propri') ||
    txt.includes('empresa')
  ) {
    return 'minha_despesa';
  }
  return txt;
}

export function resumirItensAbastecimento(
  ab: Abastecimento,
  responsavelFiltro?: string
): {
  litros: number;
  valorTotal: number;
  descricaoItens: string;
  responsaveis: string[];
  correspondeResponsavel: boolean;
} {
  const objAb = ab as unknown as Record<string, unknown>;
  const respRaizBruto =
    objAb.responsavelPagamento ??
    objAb.responsavel ??
    objAb.tipoResponsavel ??
    objAb.pagadorDespesa;
  const respRaiz = normalizarChaveResponsavel(respRaizBruto);
  const itens = ab.itens || [];

  const filtroNorm =
    !responsavelFiltro || responsavelFiltro === 'todos'
      ? null
      : normalizarChaveResponsavel(responsavelFiltro);

  if (itens.length === 0) {
    const litros = Number(objAb.litros || 0);
    const valorTotal = Number(objAb.valorTotal || objAb.valor || 0);
    const corresponde = !filtroNorm || respRaiz === filtroNorm;

    return {
      litros: corresponde ? litros : 0,
      valorTotal: corresponde ? valorTotal : 0,
      descricaoItens: String(
        objAb.posto || objAb.observacoes || 'Abastecimento'
      ),
      responsaveis: [respRaiz],
      correspondeResponsavel: corresponde,
    };
  }

  let litros = 0;
  let valorTotal = 0;
  const descricoes: string[] = [];
  const respSet = new Set<string>();
  let encontrouItemCorrespondente = false;

  for (const it of itens) {
    const objIt = it as unknown as Record<string, unknown>;
    const respItemBruto =
      objIt.responsavelPagamento ??
      objIt.responsavel ??
      objIt.tipoResponsavel ??
      objIt.pagadorDespesa;
    const respItem =
      respItemBruto !== undefined &&
      respItemBruto !== null &&
      respItemBruto !== ''
        ? normalizarChaveResponsavel(respItemBruto)
        : respRaiz;

    respSet.add(respItem);

    if (filtroNorm && respItem !== filtroNorm) continue;

    encontrouItemCorrespondente = true;
    litros += Number(objIt.litros || objIt.quantidade || 0);
    valorTotal += Number(objIt.valorTotal || objIt.valor || 0);

    const descItem = String(objIt.tipo || objIt.descricao || '').trim();
    if (descItem) descricoes.push(descItem);
  }

  return {
    litros,
    valorTotal,
    descricaoItens:
      descricoes.join(', ') || String(objAb.posto || 'Combustível'),
    responsaveis: Array.from(respSet),
    correspondeResponsavel: !filtroNorm || encontrouItemCorrespondente,
  };
}

export function extrairHodometroAbastecimento(ab: Abastecimento): number | null {
  const obj = ab as unknown as Record<string, unknown>;
  const candidatos = [
    obj.km,
    obj.hodometro,
    obj.odometro,
    obj.kmAtual,
    obj.quilometragem,
    obj.kmAbastecimento,
  ];

  for (const val of candidatos) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      return num;
    }
  }
  return null;
}

export function resumirCombustivelParaMedia(ab: Abastecimento): {
  litrosCombustivel: number;
  valorCombustivel: number;
  posto: string;
} {
  const itens = ab.itens || [];
  const posto = String(
    (ab as any).posto || (ab as any).local || (ab as any).observacoes || '—'
  );

  if (itens.length === 0) {
    return {
      litrosCombustivel: Number((ab as any).litros || 0),
      valorCombustivel: Number((ab as any).valorTotal || (ab as any).valor || 0),
      posto,
    };
  }

  let litrosCombustivel = 0;
  let valorCombustivel = 0;

  for (const it of itens) {
    const desc = String(
      (it as any).tipo || (it as any).descricao || ''
    ).toLowerCase();
    // Ignora ARLA-32 no cálculo de L/km do motor para não distorcer a média do diesel
    if (desc.includes('arla')) continue;

    litrosCombustivel += Number(
      (it as any).litros || (it as any).quantidade || 0
    );
    valorCombustivel += Number((it as any).valorTotal || (it as any).valor || 0);
  }

  if (litrosCombustivel === 0) {
    const geral = resumirItensAbastecimento(ab);
    return {
      litrosCombustivel: geral.litros,
      valorCombustivel: geral.valorTotal,
      posto,
    };
  }

  return { litrosCombustivel, valorCombustivel, posto };
}