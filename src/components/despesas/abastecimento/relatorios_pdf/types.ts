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

export function resumirItensAbastecimento(ab: Abastecimento): {
  litros: number;
  valorTotal: number;
  descricaoItens: string;
  responsaveis: string[];
} {
  const itens = ab.itens || [];
  if (itens.length === 0) {
    const litros = Number((ab as any).litros || 0);
    const valorTotal = Number((ab as any).valorTotal || (ab as any).valor || 0);
    const resp = String((ab as any).responsavelPagamento || 'minha_despesa');
    return {
      litros,
      valorTotal,
      descricaoItens: String(
        (ab as any).posto || (ab as any).observacoes || 'Abastecimento'
      ),
      responsaveis: [resp],
    };
  }

  let litros = 0;
  let valorTotal = 0;
  const descricoes: string[] = [];
  const respSet = new Set<string>();

  for (const it of itens) {
    const l = Number((it as any).litros || (it as any).quantidade || 0);
    const v = Number((it as any).valorTotal || (it as any).valor || 0);
    litros += l;
    valorTotal += v;
    if ((it as any).tipo || (it as any).descricao) {
      descricoes.push(String((it as any).tipo || (it as any).descricao));
    }
    respSet.add(
      String(
        (it as any).responsavelPagamento ||
          (ab as any).responsavelPagamento ||
          'minha_despesa'
      )
    );
  }

  return {
    litros,
    valorTotal,
    descricaoItens:
      descricoes.join(', ') || String((ab as any).posto || 'Combustível'),
    responsaveis: Array.from(respSet),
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