import { useState, useMemo } from 'react';
import {
  Tag,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Truck,
  ShieldCheck,
} from 'lucide-react';
import type { Caminhao, TagPedagio } from '../../storage/cadastrosStorage';

interface SecaoTagsPedagioProps {
  tags: TagPedagio[];
  caminhoes: Caminhao[];
  onAtualizar: (novaLista: TagPedagio[]) => void;
}

interface FormTagState {
  operadora: string;
  codigo: string;
  caminhaoId: string;
  possuiValePedagio: boolean;
  ativo: boolean;
  observacao: string;
}

const FORM_VAZIO: FormTagState = {
  operadora: '',
  codigo: '',
  caminhaoId: '',
  possuiValePedagio: false,
  ativo: true,
  observacao: '',
};

export function SecaoTagsPedagio({
  tags,
  caminhoes,
  onAtualizar,
}: SecaoTagsPedagioProps) {
  const [filtroCaminhaoId, setFiltroCaminhaoId] = useState<string>('todos');
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [form, setForm] = useState<FormTagState>(FORM_VAZIO);
  const [erro, setErro] = useState('');

  const mapaCaminhoes = useMemo(() => {
    const map = new Map<string, Caminhao>();
    for (const c of caminhoes) map.set(String(c.id), c);
    return map;
  }, [caminhoes]);

  const tagsFiltradas = useMemo(() => {
    if (filtroCaminhaoId === 'todos') return tags;
    if (filtroCaminhaoId === 'sem-vinculo') {
      return tags.filter((t) => !t.caminhaoId);
    }
    return tags.filter((t) => String(t.caminhaoId) === filtroCaminhaoId);
  }, [tags, filtroCaminhaoId]);

  const iniciarCriacao = () => {
    setEditandoId(null);
    setCriando(true);
    setErro('');
    setForm({
      ...FORM_VAZIO,
      caminhaoId:
        filtroCaminhaoId !== 'todos' && filtroCaminhaoId !== 'sem-vinculo'
          ? filtroCaminhaoId
          : '',
    });
  };

  const iniciarEdicao = (tag: TagPedagio) => {
    setCriando(false);
    setEditandoId(tag.id);
    setErro('');
    setForm({
      operadora: tag.operadora,
      codigo: tag.codigo,
      caminhaoId: tag.caminhaoId || '',
      possuiValePedagio: tag.possuiValePedagio,
      ativo: tag.ativo,
      observacao: tag.observacao || '',
    });
  };

  const cancelarForm = () => {
    setCriando(false);
    setEditandoId(null);
    setErro('');
    setForm(FORM_VAZIO);
  };

  const salvarForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.operadora.trim() || !form.codigo.trim()) {
      setErro('Informe a operadora e o código/identificação da tag.');
      return;
    }

    const agora = new Date().toISOString();

    if (editandoId) {
      const atualizada = tags.map((t) =>
        t.id === editandoId
          ? {
              ...t,
              operadora: form.operadora.trim(),
              codigo: form.codigo.trim(),
              caminhaoId: form.caminhaoId || undefined,
              possuiValePedagio: form.possuiValePedagio,
              ativo: form.ativo,
              observacao: form.observacao.trim() || undefined,
              atualizadoEm: agora,
            }
          : t
      );
      onAtualizar(atualizada);
    } else {
      const nova: TagPedagio = {
        id: crypto.randomUUID(),
        operadora: form.operadora.trim(),
        codigo: form.codigo.trim(),
        caminhaoId: form.caminhaoId || undefined,
        possuiValePedagio: form.possuiValePedagio,
        ativo: form.ativo,
        observacao: form.observacao.trim() || undefined,
        criadoEm: agora,
        atualizadoEm: agora,
      };
      onAtualizar([nova, ...tags]);
    }

    cancelarForm();
  };

  const handleExcluir = (id: string) => {
    onAtualizar(tags.filter((t) => t.id !== id));
    if (editandoId === id) cancelarForm();
  };

  const handleAlternarAtivo = (id: string) => {
    const agora = new Date().toISOString();
    onAtualizar(
      tags.map((t) =>
        t.id === id ? { ...t, ativo: !t.ativo, atualizadoEm: agora } : t
      )
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={filtroCaminhaoId}
          onChange={(e) => setFiltroCaminhaoId(e.target.value)}
          className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
        >
          <option value="todos">Todos os caminhões ({tags.length})</option>
          <option value="sem-vinculo">Sem vínculo com caminhão</option>
          {caminhoes.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.nome} ({c.placa})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={iniciarCriacao}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-brand-contrast text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Tag
        </button>
      </div>

      {(criando || editandoId) && (
        <form
          onSubmit={salvarForm}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4"
        >
          {erro && (
            <div className="text-xs text-red-600 dark:text-red-400 font-medium">
              {erro}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Operadora *
              </label>
              <input
                type="text"
                list="operadoras-tag-sugestoes"
                placeholder="Ex: Sem Parar, Caixa"
                value={form.operadora}
                onChange={(e) =>
                  setForm((f) => ({ ...f, operadora: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              />
              <datalist id="operadoras-tag-sugestoes">
                <option value="Sem Parar" />
                <option value="Caixa" />
                <option value="ConectCar" />
                <option value="Veloe" />
                <option value="Move Mais" />
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Código / Identificação *
              </label>
              <input
                type="text"
                placeholder="Ex: TAG-001"
                value={form.codigo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, codigo: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Caminhão (opcional)
              </label>
              <select
                value={form.caminhaoId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, caminhaoId: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
              >
                <option value="">Sem vínculo (tag avulsa)</option>
                {caminhoes.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nome} ({c.placa})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.possuiValePedagio}
                onChange={(e) =>
                  setForm((f) => ({ ...f, possuiValePedagio: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              Possui opção de vale-pedágio
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.ativo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, ativo: e.target.checked }))
                }
                className="rounded border-slate-300"
              />
              Tag ativa
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Observação (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex: Tag principal no para-brisa"
              value={form.observacao}
              onChange={(e) =>
                setForm((f) => ({ ...f, observacao: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={cancelarForm}
              className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-brand-500 hover:bg-brand-600 text-brand-contrast text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {editandoId ? 'Salvar alterações' : 'Adicionar tag'}
            </button>
          </div>
        </form>
      )}

      {tagsFiltradas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
          Nenhuma tag cadastrada para o filtro selecionado.
        </div>
      ) : (
        <div className="space-y-3">
          {tagsFiltradas.map((tag) => {
            const cam = tag.caminhaoId
              ? mapaCaminhoes.get(String(tag.caminhaoId))
              : undefined;

            return (
              <div
                key={tag.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag className="w-4 h-4 text-brand-500" />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {tag.operadora}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300">
                      {tag.codigo}
                    </span>
                    {tag.possuiValePedagio && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="w-3 h-3" />
                        Vale-pedágio
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleAlternarAtivo(tag.id)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                        tag.ativo
                          ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {tag.ativo ? 'Ativa' : 'Inativa'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5" />
                      {cam ? `${cam.nome} (${cam.placa})` : 'Sem caminhão vinculado'}
                    </span>
                    {tag.observacao && <span>• {tag.observacao}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => iniciarEdicao(tag)}
                    className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Editar tag"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExcluir(tag.id)}
                    className="p-2 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
                    title="Excluir tag"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
