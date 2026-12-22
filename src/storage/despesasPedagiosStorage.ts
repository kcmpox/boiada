import {
  debitarSaldoTag,
  estornarDebitoTagPorReferencia,
} from './carteiraTagsStorage';

export type ResponsavelPagamentoPedagio =
  | 'minha_despesa'
  | 'frigorifico_desconta'
  | 'frigorifico_ressarce';

export const RESPONSAVEIS_PAGAMENTO_PEDAGIO: Array<{
  valor: ResponsavelPagamentoPedagio;
  label: string;
}> = [
  { valor: 'minha_despesa', label: 'Minha despesa' },
  { valor: 'frigorifico_desconta', label: 'Frigorífico desconta' },
  { valor: 'frigorifico_ressarce', label: 'Frigorífico ressarce' },
];

export interface DespesaPedagio {
  id: string;
  dataHora: string;
  caminhaoId?: string;
  motoristaId?: string;
  viagemId?: string;
  pedagioId?: string;
  nomePedagio: string;
  rodovia?: string;
  km?: number;
  cidade?: string;
  direcao?: string;
  latitude?: number | null;
  longitude?: number | null;
  valor: number;
  semParar: boolean;
  tagId?: string;
  tagOperadora?: string;
  tagCodigo?: string;
  utilizouSaldoCarteiraTag?: boolean;
  valorDebitadoCarteiraTag?: number;
  valorExcedentePagamento?: number;
  responsavelPagamento?: ResponsavelPagamentoPedagio;
  arquivado?: boolean;
  semViagemConfirmado?: boolean;
  grupoDuplicidadeId?: string;
  idsAgrupados?: string[];
  agrupadoEmId?: string;
  registroPrincipalId?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export type SalvarDespesaPedagioInput = Omit<
  DespesaPedagio,
  'id' | 'criadoEm' | 'atualizadoEm'
> & {
  id?: string;
};

const CHAVE_DESPESAS_PEDAGIOS = 'bt_despesas_pedagios_v1';
export const EVENTO_DESPESAS_PEDAGIOS_UPDATED = 'bt-despesas-pedagios-updated';

function notificarAtualizacao(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENTO_DESPESAS_PEDAGIOS_UPDATED));
  }
}

export function lerDespesasPedagios(): DespesaPedagio[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHAVE_DESPESAS_PEDAGIOS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DespesaPedagio[]) : [];
  } catch {
    return [];
  }
}

function gravarDespesasPedagios(lista: DespesaPedagio[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(CHAVE_DESPESAS_PEDAGIOS, JSON.stringify(lista));
  notificarAtualizacao();
}

export function isPedagioPagoAutomaticamente(p: DespesaPedagio): boolean {
  const temExcedente = (p.valorExcedentePagamento ?? 0) > 0;
  if (p.utilizouSaldoCarteiraTag && !temExcedente) {
    return true;
  }
  if (p.responsavelPagamento === 'minha_despesa') {
    return true;
  }
  return false;
}

export function obterStatusPagamentoPedagio(
  p: DespesaPedagio,
  despesaJaFoiPagaFn: (id: string) => boolean
): boolean {
  if (isPedagioPagoAutomaticamente(p)) return true;
  return despesaJaFoiPagaFn(p.id);
}

function sincronizarCarteiraTag(despesa: DespesaPedagio): void {
  const deveDebitar = Boolean(despesa.utilizouSaldoCarteiraTag && despesa.tagId);
  if (!deveDebitar) {
    estornarDebitoTagPorReferencia(despesa.id);
    return;
  }

  const valorDebito = despesa.valorDebitadoCarteiraTag ?? despesa.valor;
  debitarSaldoTag({
    tagId: despesa.tagId!,
    caminhaoId: despesa.caminhaoId,
    valor: valorDebito,
    data: despesa.dataHora.slice(0, 10),
    referenciaId: despesa.id,
    observacao: `Pedágio: ${despesa.nomePedagio}`,
  });
}

export function salvarDespesaPedagio(
  input: SalvarDespesaPedagioInput
): DespesaPedagio {
  const agora = new Date().toISOString();
  const atual = lerDespesasPedagios();
  const existente = input.id
    ? atual.find((item) => item.id === input.id)
    : undefined;

  const utilizouSaldo = Boolean(input.utilizouSaldoCarteiraTag && input.tagId);
  const temExcedente = (input.valorExcedentePagamento ?? 0) > 0;
  const responsavelFinal =
    utilizouSaldo && !temExcedente
      ? undefined
      : input.responsavelPagamento || 'frigorifico_ressarce';

  const registro: DespesaPedagio = {
    ...input,
    id: existente?.id || input.id || crypto.randomUUID(),
    tagId: input.tagId || undefined,
    tagOperadora: input.tagOperadora || undefined,
    tagCodigo: input.tagCodigo || undefined,
    utilizouSaldoCarteiraTag: utilizouSaldo,
    responsavelPagamento: responsavelFinal,
    arquivado: input.arquivado ?? existente?.arquivado ?? false,
    semViagemConfirmado: input.viagemId
      ? false
      : (input.semViagemConfirmado ?? existente?.semViagemConfirmado ?? false),
    grupoDuplicidadeId:
      input.grupoDuplicidadeId ?? existente?.grupoDuplicidadeId,
    idsAgrupados: input.idsAgrupados ?? existente?.idsAgrupados,
    agrupadoEmId: input.agrupadoEmId ?? existente?.agrupadoEmId,
    registroPrincipalId:
      input.registroPrincipalId ?? existente?.registroPrincipalId,
    criadoEm: existente?.criadoEm || agora,
    atualizadoEm: agora,
  };

  const proxima = existente
    ? atual.map((item) => (item.id === registro.id ? registro : item))
    : [registro, ...atual];

  gravarDespesasPedagios(proxima);
  sincronizarCarteiraTag(registro);
  return registro;
}

export function salvarDespesaPedagioJson(
  payload: Partial<DespesaPedagio> & { id: string }
): DespesaPedagio {
  const atual = lerDespesasPedagios();
  const existente = atual.find((item) => item.id === payload.id);

  const merged: SalvarDespesaPedagioInput = {
    dataHora:
      payload.dataHora ??
      existente?.dataHora ??
      new Date().toISOString().slice(0, 16),
    caminhaoId: payload.caminhaoId ?? existente?.caminhaoId,
    motoristaId: payload.motoristaId ?? existente?.motoristaId,
    viagemId: payload.viagemId ?? existente?.viagemId,
    pedagioId: payload.pedagioId ?? existente?.pedagioId,
    nomePedagio:
      payload.nomePedagio ?? existente?.nomePedagio ?? 'Praça não informada',
    rodovia: payload.rodovia ?? existente?.rodovia,
    km: payload.km ?? existente?.km,
    cidade: payload.cidade ?? existente?.cidade,
    direcao: payload.direcao ?? existente?.direcao,
    latitude:
      payload.latitude !== undefined ? payload.latitude : existente?.latitude,
    longitude:
      payload.longitude !== undefined ? payload.longitude : existente?.longitude,
    valor: Number(payload.valor ?? existente?.valor ?? 0),
    semParar: payload.semParar ?? existente?.semParar ?? false,
    tagId: payload.tagId ?? existente?.tagId,
    tagOperadora: payload.tagOperadora ?? existente?.tagOperadora,
    tagCodigo: payload.tagCodigo ?? existente?.tagCodigo,
    utilizouSaldoCarteiraTag:
      payload.utilizouSaldoCarteiraTag ??
      existente?.utilizouSaldoCarteiraTag ??
      false,
    valorDebitadoCarteiraTag:
      payload.valorDebitadoCarteiraTag ?? existente?.valorDebitadoCarteiraTag,
    valorExcedentePagamento:
      payload.valorExcedentePagamento ?? existente?.valorExcedentePagamento,
    responsavelPagamento:
      payload.responsavelPagamento ?? existente?.responsavelPagamento,
    arquivado: payload.arquivado ?? existente?.arquivado ?? false,
    semViagemConfirmado:
      payload.semViagemConfirmado ?? existente?.semViagemConfirmado ?? false,
    grupoDuplicidadeId:
      payload.grupoDuplicidadeId ?? existente?.grupoDuplicidadeId,
    idsAgrupados: payload.idsAgrupados ?? existente?.idsAgrupados,
    agrupadoEmId: payload.agrupadoEmId ?? existente?.agrupadoEmId,
    registroPrincipalId:
      payload.registroPrincipalId ?? existente?.registroPrincipalId,
    id: payload.id,
  };

  return salvarDespesaPedagio(merged);
}

/**
 * Fechamento transitivo: dado um conjunto de IDs iniciais, expande
 * incluindo todos os registros que compartilham grupoDuplicidadeId,
 * agrupadoEmId ou idsAgrupados — garantindo que agrupar um membro
 * de um grupo sempre traga o grupo inteiro.
 */
export function expandirIdsPorGrupos(
  idsIniciais: string[],
  lista: DespesaPedagio[] = lerDespesasPedagios()
): string[] {
  const visitados = new Set<string>();
  const fila = [...idsIniciais];

  while (fila.length > 0) {
    const idAtual = fila.shift()!;
    if (!idAtual || visitados.has(idAtual)) continue;
    visitados.add(idAtual);

    const item = lista.find((r) => r.id === idAtual);
    if (!item) continue;

    if (item.agrupadoEmId && !visitados.has(item.agrupadoEmId)) {
      fila.push(item.agrupadoEmId);
    }

    if (item.idsAgrupados) {
      for (const sid of item.idsAgrupados) {
        if (!visitados.has(sid)) fila.push(sid);
      }
    }

    for (const outro of lista) {
      if (visitados.has(outro.id)) continue;
      const mesmoGrupo =
        Boolean(item.grupoDuplicidadeId) &&
        outro.grupoDuplicidadeId === item.grupoDuplicidadeId;
      const apontaParaAtual = outro.agrupadoEmId === idAtual;
      const listaAtual = Boolean(outro.idsAgrupados?.includes(idAtual));
      if (mesmoGrupo || apontaParaAtual || listaAtual) {
        fila.push(outro.id);
      }
    }
  }

  return Array.from(visitados);
}

export function obterIdsMembrosGrupo(
  referenciaId: string,
  lista: DespesaPedagio[] = lerDespesasPedagios()
): string[] {
  return expandirIdsPorGrupos([referenciaId], lista);
}

export function sincronizarVinculosGrupoPedagio(
  principalId: string,
  idsDesejados: string[]
): void {
  const todos = lerDespesasPedagios();
  const agora = new Date().toISOString();
  const alvoExistente = todos.find((r) => r.id === principalId);
  const raizId = alvoExistente?.agrupadoEmId || principalId;

  const grupoAnteriorIds = new Set<string>(
    expandirIdsPorGrupos([raizId], todos)
  );

  // Sempre expande os IDs desejados para trazer o grupo inteiro caso
  // qualquer membro de outro grupo tenha sido selecionado
  const desejadoExpandido = expandirIdsPorGrupos(
    [raizId, ...idsDesejados],
    todos
  );
  const desejadoSet = new Set<string>(desejadoExpandido);

  const grupoId =
    desejadoSet.size > 1
      ? todos.find((r) => desejadoSet.has(r.id) && r.grupoDuplicidadeId)
          ?.grupoDuplicidadeId || `grp_${crypto.randomUUID()}`
      : undefined;

  const secundarios = Array.from(desejadoSet).filter((id) => id !== raizId);

  const registroPrincipalAnterior = todos.find(
    (r) => desejadoSet.has(r.id) && r.registroPrincipalId
  )?.registroPrincipalId;
  const principalDefinidoValido =
    registroPrincipalAnterior && desejadoSet.has(registroPrincipalAnterior)
      ? registroPrincipalAnterior
      : undefined;

  const proxima = todos.map((item) => {
    if (item.id === raizId) {
      return {
        ...item,
        agrupadoEmId: undefined,
        grupoDuplicidadeId: secundarios.length > 0 ? grupoId : undefined,
        idsAgrupados: secundarios.length > 0 ? secundarios : undefined,
        registroPrincipalId:
          secundarios.length > 0 ? principalDefinidoValido : undefined,
        atualizadoEm: agora,
      };
    }

    if (secundarios.includes(item.id)) {
      return {
        ...item,
        agrupadoEmId: raizId,
        grupoDuplicidadeId: grupoId,
        idsAgrupados: undefined,
        registroPrincipalId: principalDefinidoValido,
        atualizadoEm: agora,
      };
    }

    if (
      grupoAnteriorIds.has(item.id) ||
      item.agrupadoEmId === raizId ||
      item.agrupadoEmId === principalId
    ) {
      return {
        ...item,
        agrupadoEmId: undefined,
        grupoDuplicidadeId: undefined,
        idsAgrupados: undefined,
        registroPrincipalId: undefined,
        atualizadoEm: agora,
      };
    }

    return item;
  });

  gravarDespesasPedagios(proxima);
}

export function agruparDespesasPedagiosEmCardUnico(
  principalId: string,
  idsSelecionados: string[]
): void {
  const todos = lerDespesasPedagios();
  const combinados = expandirIdsPorGrupos(
    [principalId, ...idsSelecionados],
    todos
  );
  sincronizarVinculosGrupoPedagio(principalId, combinados);
}

export function definirRegistroPrincipalDoGrupo(
  referenciaGrupoId: string,
  novoPrincipalId: string
): void {
  const todos = lerDespesasPedagios();
  const membros = new Set<string>(
    expandirIdsPorGrupos([referenciaGrupoId], todos)
  );
  const agora = new Date().toISOString();

  const proxima = todos.map((item) => {
    if (!membros.has(item.id)) return item;
    return {
      ...item,
      registroPrincipalId: novoPrincipalId,
      atualizadoEm: agora,
    };
  });

  gravarDespesasPedagios(proxima);
}

export function separarRegistroDoGrupoPedagio(
  registroId: string,
  referenciaGrupoId?: string
): void {
  const todos = lerDespesasPedagios();
  const agora = new Date().toISOString();
  const alvo = todos.find((r) => r.id === registroId);
  if (!alvo) return;

  const raizId =
    alvo.agrupadoEmId ||
    (referenciaGrupoId
      ? todos.find((r) => r.id === referenciaGrupoId)?.agrupadoEmId ||
        referenciaGrupoId
      : registroId);

  const membros = expandirIdsPorGrupos([raizId], todos).filter(
    (id) => id !== registroId
  );

  if (membros.length === 0) {
    desagruparTodosPedagios(raizId);
    return;
  }

  const novoRaizId = membros[0];
  const novosSecundarios = membros.slice(1);
  const grupoId =
    novosSecundarios.length > 0
      ? alvo.grupoDuplicidadeId ||
        todos.find((r) => r.id === raizId)?.grupoDuplicidadeId ||
        `grp_${crypto.randomUUID()}`
      : undefined;

  const principalAnterior = todos.find(
    (r) => membros.includes(r.id) && r.registroPrincipalId
  )?.registroPrincipalId;
  const principalValido =
    principalAnterior && membros.includes(principalAnterior)
      ? principalAnterior
      : undefined;

  const proxima = todos.map((item) => {
    if (item.id === registroId) {
      return {
        ...item,
        agrupadoEmId: undefined,
        grupoDuplicidadeId: undefined,
        idsAgrupados: undefined,
        registroPrincipalId: undefined,
        atualizadoEm: agora,
      };
    }
    if (item.id === novoRaizId) {
      return {
        ...item,
        agrupadoEmId: undefined,
        grupoDuplicidadeId: grupoId,
        idsAgrupados:
          novosSecundarios.length > 0 ? novosSecundarios : undefined,
        registroPrincipalId:
          novosSecundarios.length > 0 ? principalValido : undefined,
        atualizadoEm: agora,
      };
    }
    if (novosSecundarios.includes(item.id)) {
      return {
        ...item,
        agrupadoEmId: novoRaizId,
        grupoDuplicidadeId: grupoId,
        idsAgrupados: undefined,
        registroPrincipalId: principalValido,
        atualizadoEm: agora,
      };
    }
    return item;
  });

  gravarDespesasPedagios(proxima);
}

export function desagruparTodosPedagios(referenciaId: string): void {
  const todos = lerDespesasPedagios();
  const agora = new Date().toISOString();
  const membros = new Set<string>(expandirIdsPorGrupos([referenciaId], todos));

  const proxima = todos.map((item) => {
    if (!membros.has(item.id)) return item;
    return {
      ...item,
      agrupadoEmId: undefined,
      grupoDuplicidadeId: undefined,
      idsAgrupados: undefined,
      registroPrincipalId: undefined,
      atualizadoEm: agora,
    };
  });

  gravarDespesasPedagios(proxima);
}

export function vincularViagemDespesaPedagio(
  id: string,
  viagemId: string
): void {
  const agora = new Date().toISOString();
  const proxima = lerDespesasPedagios().map((p) =>
    p.id === id
      ? { ...p, viagemId, semViagemConfirmado: false, atualizadoEm: agora }
      : p
  );
  gravarDespesasPedagios(proxima);
}

export function confirmarPedagioSemViagem(
  id: string,
  confirmado: boolean
): void {
  const agora = new Date().toISOString();
  const proxima = lerDespesasPedagios().map((p) =>
    p.id === id
      ? { ...p, semViagemConfirmado: confirmado, atualizadoEm: agora }
      : p
  );
  gravarDespesasPedagios(proxima);
}

export function alternarArquivamentoDespesaPedagio(
  id: string,
  arquivado: boolean
): void {
  const agora = new Date().toISOString();
  const proxima = lerDespesasPedagios().map((p) =>
    p.id === id ? { ...p, arquivado, atualizadoEm: agora } : p
  );
  gravarDespesasPedagios(proxima);
}

export function excluirDespesaPedagio(id: string): void {
  estornarDebitoTagPorReferencia(id);
  const atual = lerDespesasPedagios();
  const membrosRestantes = expandirIdsPorGrupos([id], atual).filter(
    (rid) => rid !== id
  );
  const agora = new Date().toISOString();

  let proxima = atual.filter((p) => p.id !== id);

  if (membrosRestantes.length > 0) {
    const novoPrincipalId = membrosRestantes[0];
    const novosSecundarios = membrosRestantes.slice(1);
    const grupoId =
      novosSecundarios.length > 0
        ? proxima.find(
            (r) => membrosRestantes.includes(r.id) && r.grupoDuplicidadeId
          )?.grupoDuplicidadeId || `grp_${crypto.randomUUID()}`
        : undefined;

    proxima = proxima.map((item) => {
      if (item.id === novoPrincipalId) {
        return {
          ...item,
          agrupadoEmId: undefined,
          grupoDuplicidadeId: grupoId,
          idsAgrupados:
            novosSecundarios.length > 0 ? novosSecundarios : undefined,
          registroPrincipalId:
            item.registroPrincipalId === id
              ? undefined
              : item.registroPrincipalId,
          atualizadoEm: agora,
        };
      }
      if (novosSecundarios.includes(item.id)) {
        return {
          ...item,
          agrupadoEmId: novoPrincipalId,
          grupoDuplicidadeId: grupoId,
          idsAgrupados: undefined,
          registroPrincipalId:
            item.registroPrincipalId === id
              ? undefined
              : item.registroPrincipalId,
          atualizadoEm: agora,
        };
      }
      return item;
    });
  }

  gravarDespesasPedagios(proxima);
}
