import { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Building2,
  Handshake,
  User,
  Check,
  X,
  ShieldOff,
} from 'lucide-react';
import {
  type OrigemSaldoTag,
  type MovimentacaoCarteiraTag,
  EVENTO_CARTEIRA_TAGS_UPDATED,
  lerMovimentacoesCarteiraTag,
  calcularSaldoTag,
  adicionarSaldoTag,
  excluirMovimentacaoCarteiraTag,
} from '../../../storage/carteiraTagsStorage';
import {
  listarCaminhoes,
  listarFrigorificos,
  listarIntermediarios,
  listarTagsPedagio,
  EVENTO_TAGS_PEDAGIO_UPDATED,
  type TagPedagio,
} from '../../../storage/cadastrosStorage';

function hojeIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function rotuloOrigem(mov: MovimentacaoCarteiraTag): string {
  if (mov.tipo === 'debito') return 'Débito de vale-pedágio';
  if (mov.tipo === 'estorno') return 'Estorno de vale-pedágio';
  if (mov.origem === 'frigorifico') {
    return `Frigorífico${mov.origemNome ? ` • ${mov.origemNome}` : ''}`;
  }
  if (mov.origem === 'intermediario') {
    return `Intermediário${mov.origemNome ? ` • ${mov.origemNome}` : ''}`;
  }
  return 'Saldo próprio';
}

export function CarteiraTagsPedagio() {
  const [versao, setVersao] = useState(0);
  const [filtroTagId, setFiltroTagId] = useState<string>('todas');
  const [formAberto, setFormAberto] = useState(false);

  const [tagIdForm, setTagIdForm] = useState('');
  const [origem, setOrigem] = useState<OrigemSaldoTag>('proprio');
  const [origemId, setOrigemId] = useState('');
  const [valor, setValor] = useState('');
  const [data, setData] = useState(hojeIso);
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    const atualizar = () => setVersao((v) => v + 1);
    window.addEventListener('storage', atualizar);
    window.addEventListener(EVENTO_CARTEIRA_TAGS_UPDATED, atualizar);
    window.addEventListener(EVENTO_TAGS_PEDAGIO_UPDATED, atualizar);
    return () => {
      window.removeEventListener('storage', atualizar);
      window.removeEventListener(EVENTO_CARTEIRA_TAGS_UPDATED, atualizar);
      window.removeEventListener(EVENTO_TAGS_PEDAGIO_UPDATED, atualizar);
    };
  }, []);

  const todasTags = useMemo<TagPedagio[]>(() => listarTagsPedagio(), [versao]);
  const tagsComVale = useMemo(
    () => todasTags.filter((t) => t.possuiValePedagio),
    [todasTags]
  );
  const tagsSemVale = useMemo(
    () => todasTags.filter((t) => !t.possuiValePedagio),
    [todasTags]
  );

  const caminhoes = useMemo(() => listarCaminhoes(), [versao]);
  const frigorificos = useMemo(() => listarFrigorificos(), [versao]);
  const intermediarios = useMemo(() => listarIntermediarios(), [versao]);
  const movimentacoes = useMemo(
    () => lerMovimentacoesCarteiraTag(),
    [versao]
  );

  const mapaCaminhoes = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of caminhoes) {
      map.set(String(c.id), `${c.nome}${c.placa ? ` (${c.placa})` : ''}`);
    }
    return map;
  }, [caminhoes]);

  const mapaTags = useMemo(() => {
    const map = new Map<string, TagPedagio>();
    for (const t of todasTags) map.set(String(t.id), t);
    return map;
  }, [todasTags]);

  const saldosPorTag = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tagsComVale) {
      map.set(String(t.id), calcularSaldoTag(t.id));
    }
    return map;
  }, [tagsComVale, movimentacoes]);

  const totalGeralCarteiras = useMemo(() => {
    let soma = 0;
    for (const saldo of saldosPorTag.values()) soma += saldo;
    return Number(soma.toFixed(2));
  }, [saldosPorTag]);

  const movimentacoesFiltradas = useMemo(() => {
    if (filtroTagId === 'todas') return movimentacoes;
    return movimentacoes.filter((m) => String(m.tagId) === filtroTagId);
  }, [movimentacoes, filtroTagId]);

  const abrirRecarga = (tagPreSelecionadaId?: string) => {
    const elegivel =
      tagsComVale.find((t) => String(t.id) === String(tagPreSelecionadaId)) ||
      tagsComVale[0];

    if (!elegivel) {
      setErro(
        'Nenhuma tag com vale-pedágio cadastrada para receber saldo em carteira.'
      );
      return;
    }

    setErro('');
    setTagIdForm(elegivel.id);
    setOrigem('proprio');
    setOrigemId('');
    setValor('');
    setData(hojeIso());
    setObservacao('');
    setFormAberto(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');

    const tagObj = mapaTags.get(String(tagIdForm));
    if (!tagObj || !tagObj.possuiValePedagio) {
      setErro('Apenas tags com vale-pedágio possuem saldo em carteira.');
      return;
    }

    const valorNum = Number(valor.trim().replace(',', '.'));
    if (Number.isNaN(valorNum) || valorNum <= 0) {
      setErro('Informe um valor de vale-pedágio maior que zero.');
      return;
    }

    let origemNome: string | undefined;
    if (origem === 'frigorifico') {
      const f = frigorificos.find((item) => String(item.id) === origemId);
      if (!f) {
        setErro('Selecione o frigorífico que colocou o saldo.');
        return;
      }
      origemNome = f.nome;
    } else if (origem === 'intermediario') {
      const inter = intermediarios.find(
        (item) => String(item.id) === origemId
      );
      if (!inter) {
        setErro('Selecione o intermediário que colocou o saldo.');
        return;
      }
      origemNome = inter.nome;
    }

    adicionarSaldoTag({
      tagId: tagObj.id,
      caminhaoId: tagObj.caminhaoId,
      origem,
      origemId: origem === 'proprio' ? undefined : origemId,
      origemNome,
      valor: valorNum,
      data: data || hojeIso(),
      observacao,
    });

    setFormAberto(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Carteira de Vale-Pedágio das Tags
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Saldo independente do módulo Wallet • Total em vale-pedágio:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatarMoeda(totalGeralCarteiras)}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => abrirRecarga()}
          disabled={tagsComVale.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-40 text-brand-contrast text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Adicionar Vale-Pedágio
        </button>
      </div>

      {erro && !formAberto && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          {erro}
        </div>
      )}

      {formAberto && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
              Novo Aporte de Vale-Pedágio
            </span>
            <button
              type="button"
              onClick={() => setFormAberto(false)}
              className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {erro && (
            <div className="text-xs text-red-600 dark:text-red-400 font-medium">
              {erro}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tag com Vale-Pedágio *
              </label>
              <select
                value={tagIdForm}
                onChange={(e) => setTagIdForm(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                {tagsComVale.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.operadora} ({t.codigo})
                    {t.caminhaoId
                      ? ` — ${mapaCaminhoes.get(String(t.caminhaoId)) || ''}`
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Origem do Saldo *
              </label>
              <select
                value={origem}
                onChange={(e) => {
                  setOrigem(e.target.value as OrigemSaldoTag);
                  setOrigemId('');
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                <option value="proprio">Próprio (você)</option>
                <option value="frigorifico">Frigorífico</option>
                <option value="intermediario">Intermediário</option>
              </select>
            </div>

            {origem === 'frigorifico' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Frigorífico *
                </label>
                <select
                  value={origemId}
                  onChange={(e) => setOrigemId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Selecione...</option>
                  {frigorificos.map((f) => (
                    <option key={f.id} value={String(f.id)}>
                      {f.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {origem === 'intermediario' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Intermediário *
                </label>
                <select
                  value={origemId}
                  onChange={(e) => setOrigemId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Selecione...</option>
                  {intermediarios.map((item) => (
                    <option key={item.id} value={String(item.id)}>
                      {item.nome}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Valor (R$) *
              </label>
              <input
                type="number"
                step="any"
                min={0.01}
                required
                placeholder="Ex: 500.00"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Data *
              </label>
              <input
                type="date"
                required
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Observação (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Vale-pedágio antecipado rota"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormAberto(false)}
              className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-brand-500 hover:bg-brand-600 text-brand-contrast text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Confirmar aporte
            </button>
          </div>
        </form>
      )}

      {tagsComVale.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
          Nenhuma tag possui vale-pedágio habilitado. Marque{' '}
          <strong>Possui opção de vale-pedágio</strong> em{' '}
          <strong>Cadastros &gt; Tags de Pedágio</strong> para usar a carteira.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {tagsComVale.map((tag) => {
            const saldo = saldosPorTag.get(String(tag.id)) ?? 0;
            const camNome = tag.caminhaoId
              ? mapaCaminhoes.get(String(tag.caminhaoId))
              : undefined;

            return (
              <div
                key={tag.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      <Wallet className="w-4 h-4 text-brand-500" />
                      {tag.operadora}
                    </span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {tag.codigo}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {camNome || 'Sem caminhão vinculado'}
                  </p>
                </div>

                <div className="flex items-end justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-slate-400">
                      Saldo vale-pedágio
                    </div>
                    <div
                      className={`text-base font-mono font-extrabold ${
                        saldo < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatarMoeda(saldo)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => abrirRecarga(tag.id)}
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    + Saldo
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tagsSemVale.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/30 p-3.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
          <ShieldOff className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            Tags sem vale-pedágio não usam carteira:{' '}
            <strong className="text-slate-700 dark:text-slate-300">
              {tagsSemVale
                .map((t) => `${t.operadora} (${t.codigo})`)
                .join(', ')}
            </strong>
          </span>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Histórico de Vale-Pedágio ({movimentacoesFiltradas.length})
          </h4>

          <select
            value={filtroTagId}
            onChange={(e) => setFiltroTagId(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
          >
            <option value="todas">Todas as tags</option>
            {tagsComVale.map((t) => (
              <option key={t.id} value={t.id}>
                {t.operadora} ({t.codigo})
              </option>
            ))}
          </select>
        </div>

        {movimentacoesFiltradas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
            Nenhuma movimentação de vale-pedágio registrada.
          </div>
        ) : (
          <div className="space-y-2">
            {movimentacoesFiltradas.map((mov) => {
              const tag = mapaTags.get(String(mov.tagId));
              const entrada = mov.tipo === 'recarga' || mov.tipo === 'estorno';

              return (
                <div
                  key={mov.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        entrada
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {entrada ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {tag ? `${tag.operadora} (${tag.codigo})` : 'Tag'} —{' '}
                        {rotuloOrigem(mov)}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{mov.data}</span>
                        {mov.origem === 'frigorifico' && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            Frigorífico
                          </span>
                        )}
                        {mov.origem === 'intermediario' && (
                          <span className="inline-flex items-center gap-1">
                            <Handshake className="w-3 h-3" />
                            Intermediário
                          </span>
                        )}
                        {mov.origem === 'proprio' && mov.tipo === 'recarga' && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3" />
                            Próprio
                          </span>
                        )}
                        {mov.observacao && <span>• {mov.observacao}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-mono font-bold ${
                        entrada
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {entrada ? '+' : '-'}
                      {formatarMoeda(mov.valor)}
                    </span>

                    {mov.tipo === 'recarga' && (
                      <button
                        type="button"
                        onClick={() => excluirMovimentacaoCarteiraTag(mov.id)}
                        title="Excluir recarga"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
