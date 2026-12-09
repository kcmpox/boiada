import type { Viagem } from '../../../storage/viagensStorage';

export type StatusFiltroViagem = 'todos' | 'pendente' | 'paga';

export type ModoExibicaoKmPdf = 'original' | 'uma_perna' | 'ida_volta';

export interface FiltroInicialViagensPDF {
  dataInicio?: string;
  dataFim?: string;
  caminhaoId?: string;
  motoristaId?: string;
  pagadorChave?: string;
  frigorificoId?: string;
  status?: StatusFiltroViagem;
}

export interface OpcaoFiltroSimples {
  id: string;
  nome: string;
}

export interface PagadorFiltroOption {
  chave: string;
  nome: string;
}

export function calcularKmParaRelatorio(
  viagem: Pick<Viagem, 'kmInformado' | 'baseKmInformada'>,
  modo: ModoExibicaoKmPdf
): { valor: number; texto: string } {
  const kmBase = Number(viagem.kmInformado) || 0;
  const ehIdaVolta = viagem.baseKmInformada === 'ida_volta';

  if (modo === 'uma_perna') {
    const convertido = ehIdaVolta ? kmBase / 2 : kmBase;
    const limpo = Number(convertido.toFixed(2));
    return { valor: limpo, texto: `${limpo} km` };
  }

  if (modo === 'ida_volta') {
    const convertido = ehIdaVolta ? kmBase : kmBase * 2;
    const limpo = Number(convertido.toFixed(2));
    return { valor: limpo, texto: `${limpo} km` };
  }

  const limpo = Number(kmBase.toFixed(2));
  return {
    valor: limpo,
    texto: `${limpo} km (${ehIdaVolta ? '2x' : '1x'})`,
  };
}

export function obterLabelModoKm(modo: ModoExibicaoKmPdf): string {
  if (modo === 'uma_perna') return 'Base KM: 1 Perna (Só Ida)';
  if (modo === 'ida_volta') return 'Base KM: 2 Pernas (Ida e Volta)';
  return 'Base KM: Conforme registro';
}

export function obterTituloColunaKm(modo: ModoExibicaoKmPdf): string {
  if (modo === 'uma_perna') return 'KM (1x)';
  if (modo === 'ida_volta') return 'KM (2x)';
  return 'KM';
}