import { useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Save,
  RotateCcw,
  Wand2,
  Check,
  AlertCircle,
  Search,
  Copy,
  ChevronRight,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  FolderTree,
  FileCode2,
} from 'lucide-react';
import {
  gerarPayloadBackup,
  importarPayloadBackup,
} from '../../storage/configuracoesStorage';

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

function gerarResumoFechado(valor: JsonValue): string {
  if (Array.isArray(valor)) {
    return `[ ${valor.length} ${valor.length === 1 ? 'item' : 'itens'} ]`;
  }
  if (valor && typeof valor === 'object') {
    const keys = Object.keys(valor);
    const previewCampos = ['data', 'nome', 'placa', 'localEmbarque', 'id']
      .filter((k) => valor[k] !== undefined && valor[k] !== '')
      .slice(0, 2)
      .map((k) => `${k}: ${JSON.stringify(valor[k])}`)
      .join(', ');
    return previewCampos
      ? `{ ${previewCampos}${keys.length > 2 ? ', ...' : ''} }`
      : `{ ${keys.length} ${keys.length === 1 ? 'campo' : 'campos'} }`;
  }
  return '';
}

interface JsonNodeProps {
  chave?: string;
  valor: JsonValue;
  caminho: string;
  nivel: number;
  expandidos: Set<string>;
  onToggle: (caminho: string) => void;
  onAlterarValor: (caminho: string, novoValor: JsonValue) => void;
}

function JsonNode({
  chave,
  valor,
  caminho,
  nivel,
  expandidos,
  onToggle,
  onAlterarValor,
}: JsonNodeProps) {
  const isArray = Array.isArray(valor);
  const isObject = !isArray && valor !== null && typeof valor === 'object';
  const isContainer = isArray || isObject;
  const aberto = expandidos.has(caminho);

  if (!isContainer) {
    return (
      <div
        className="flex items-center gap-2 py-0.5 hover:bg-slate-900/80 rounded px-1.5"
        style={{ paddingLeft: `${nivel * 16 + 20}px` }}
      >
        {chave !== undefined && (
          <span className="text-sky-300 shrink-0">"{chave}":</span>
        )}

        {typeof valor === 'string' && (
          <input
            type="text"
            value={valor}
            onChange={(e) => onAlterarValor(caminho, e.target.value)}
            className="flex-1 min-w-0 bg-slate-900/90 border border-slate-800 focus:border-purple-500 rounded px-1.5 py-0.5 text-emerald-300 font-mono text-xs focus:outline-none"
          />
        )}

        {typeof valor === 'number' && (
          <input
            type="number"
            step="any"
            value={valor}
            onChange={(e) => {
              const num = Number(e.target.value);
              onAlterarValor(caminho, Number.isFinite(num) ? num : 0);
            }}
            className="w-36 bg-slate-900/90 border border-slate-800 focus:border-purple-500 rounded px-1.5 py-0.5 text-amber-300 font-mono text-xs focus:outline-none"
          />
        )}

        {typeof valor === 'boolean' && (
          <button
            type="button"
            onClick={() => onAlterarValor(caminho, !valor)}
            className={`px-2 py-0.5 rounded text-xs font-bold cursor-pointer ${
              valor
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-red-500/20 text-red-300'
            }`}
          >
            {String(valor)}
          </button>
        )}

        {valor === null && (
          <span className="text-slate-500 italic">null</span>
        )}
      </div>
    );
  }

  const entradas: [string, JsonValue][] = isArray
    ? valor.map((item, idx) => [String(idx), item])
    : Object.entries(valor);

  return (
    <div>
      <div
        onClick={() => onToggle(caminho)}
        className="flex items-center gap-1.5 py-1 hover:bg-slate-900 rounded px-1.5 cursor-pointer select-none"
        style={{ paddingLeft: `${nivel * 16 + 4}px` }}
      >
        {aberto ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-purple-400 shrink-0" />
        )}

        {chave !== undefined && (
          <span className="text-sky-300 font-semibold">
            {isArray && !Number.isNaN(Number(chave))
              ? `[${chave}]`
              : `"${chave}":`}
          </span>
        )}

        {!aberto ? (
          <span className="text-slate-400 text-[11px] bg-slate-900 border border-slate-800 px-2 py-0.2 rounded">
            {gerarResumoFechado(valor)}
          </span>
        ) : (
          <span className="text-slate-500">
            {isArray ? `[ (${entradas.length})` : '{'}
          </span>
        )}
      </div>

      {aberto && (
        <div>
          {entradas.map(([subChave, subValor]) => {
            const subCaminho = `${caminho}.${subChave}`;
            return (
              <JsonNode
                key={subCaminho}
                chave={subChave}
                valor={subValor}
                caminho={subCaminho}
                nivel={nivel + 1}
                expandidos={expandidos}
                onToggle={onToggle}
                onAlterarValor={onAlterarValor}
              />
            );
          })}
          <div
            className="text-slate-500 py-0.5"
            style={{ paddingLeft: `${nivel * 16 + 20}px` }}
          >
            {isArray ? ']' : '}'}
          </div>
        </div>
      )}
    </div>
  );
}

function coletarTodosCaminhos(valor: JsonValue, prefixo = 'root'): string[] {
  const caminhos: string[] = [];
  if (Array.isArray(valor)) {
    caminhos.push(prefixo);
    valor.forEach((item, idx) => {
      caminhos.push(...coletarTodosCaminhos(item, `${prefixo}.${idx}`));
    });
  } else if (valor && typeof valor === 'object') {
    caminhos.push(prefixo);
    Object.entries(valor).forEach(([k, v]) => {
      caminhos.push(...coletarTodosCaminhos(v, `${prefixo}.${k}`));
    });
  }
  return caminhos;
}

function atualizarPorCaminho(
  raiz: JsonValue,
  caminho: string,
  novoValor: JsonValue
): JsonValue {
  const partes = caminho.split('.').slice(1); // remove 'root'
  if (partes.length === 0) return novoValor;

  const clonarAtualizar = (atual: any, idx: number): any => {
    if (idx === partes.length) return novoValor;
    const chave = partes[idx];
    if (Array.isArray(atual)) {
      const copia = [...atual];
      copia[Number(chave)] = clonarAtualizar(atual[Number(chave)], idx + 1);
      return copia;
    }
    return {
      ...atual,
      [chave]: clonarAtualizar(atual[chave], idx + 1),
    };
  };

  return clonarAtualizar(raiz, 0);
}

export function SecaoEditorJsonCompleto() {
  const [modoVisualizacao, setModoVisualizacao] = useState<'arvore' | 'texto'>(
    'arvore'
  );
  const [textoJson, setTextoJson] = useState<string>(() =>
    JSON.stringify(gerarPayloadBackup(), null, 2)
  );
  const [filtroChave, setFiltroChave] = useState<string>('');
  const [expandidos, setExpandidos] = useState<Set<string>>(
    () => new Set(['root', 'root.dados'])
  );
  const [copiado, setCopiado] = useState(false);
  const [mensagem, setMensagem] = useState<{
    tipo: 'sucesso' | 'erro';
    texto: string;
  } | null>(null);

  const validacao = useMemo(() => {
    try {
      const parsed = JSON.parse(textoJson) as JsonValue;
      if (!parsed || typeof parsed !== 'object') {
        return {
          valido: false,
          erro: 'O JSON raiz deve ser um objeto válido.',
          dados: null,
        };
      }
      const totalChaves = Object.keys(parsed).length;
      const tamanhoKb = (new Blob([textoJson]).size / 1024).toFixed(1);
      return { valido: true, erro: null, totalChaves, tamanhoKb, dados: parsed };
    } catch (e: any) {
      return {
        valido: false,
        erro: e?.message || 'Erro de sintaxe JSON.',
        dados: null,
      };
    }
  }, [textoJson]);

  const chavesDisponiveis = useMemo(() => {
    const completo = gerarPayloadBackup() as unknown as Record<string, unknown>;
    const fonte =
      completo.dados && typeof completo.dados === 'object'
        ? (completo.dados as Record<string, unknown>)
        : completo;
    return Object.keys(fonte).sort();
  }, []);

  const handleToggleNo = (caminho: string) => {
    setExpandidos((prev) => {
      const proximo = new Set(prev);
      if (proximo.has(caminho)) {
        proximo.delete(caminho);
      } else {
        proximo.add(caminho);
      }
      return proximo;
    });
  };

  const handleRecolherTudo = () => {
    setExpandidos(new Set(['root', 'root.dados']));
  };

  const handleExpandirTudo = () => {
    if (!validacao.dados) return;
    setExpandidos(new Set(coletarTodosCaminhos(validacao.dados)));
  };

  const handleAlterarValorNaArvore = (caminho: string, novoValor: JsonValue) => {
    if (!validacao.dados) return;
    const atualizado = atualizarPorCaminho(validacao.dados, caminho, novoValor);
    setTextoJson(JSON.stringify(atualizado, null, 2));
    if (mensagem) setMensagem(null);
  };

  const handleRecarregarDoStorage = () => {
    setTextoJson(JSON.stringify(gerarPayloadBackup(), null, 2));
    setFiltroChave('');
    setExpandidos(new Set(['root', 'root.dados']));
    setMensagem({
      tipo: 'sucesso',
      texto: 'Conteúdo recarregado a partir do armazenamento atual.',
    });
  };

  const handleFiltrarPorChave = (chaveSelecionada: string) => {
    setFiltroChave(chaveSelecionada);
    const completo = gerarPayloadBackup() as unknown as Record<string, unknown>;
    if (!chaveSelecionada) {
      setTextoJson(JSON.stringify(completo, null, 2));
      setExpandidos(new Set(['root', 'root.dados']));
      return;
    }

    const alvo =
      completo.dados && typeof completo.dados === 'object'
        ? (completo.dados as Record<string, unknown>)[chaveSelecionada]
        : completo[chaveSelecionada];

    setTextoJson(JSON.stringify({ [chaveSelecionada]: alvo }, null, 2));
    setExpandidos(new Set(['root', `root.${chaveSelecionada}`]));
  };

  const handleFormatarJson = () => {
    try {
      const obj = JSON.parse(textoJson);
      setTextoJson(JSON.stringify(obj, null, 2));
      setMensagem(null);
    } catch {
      setMensagem({
        tipo: 'erro',
        texto: 'Corrija o erro de sintaxe antes de formatar.',
      });
    }
  };

  const handleCopiar = async () => {
    await navigator.clipboard.writeText(textoJson);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  };

  const handleSalvarAlteracoes = () => {
    setMensagem(null);
    try {
      const editado = JSON.parse(textoJson);

      if (filtroChave) {
        const completo = gerarPayloadBackup() as unknown as Record<
          string,
          unknown
        >;
        if (completo.dados && typeof completo.dados === 'object') {
          (completo.dados as Record<string, unknown>)[filtroChave] =
            editado[filtroChave];
        } else {
          completo[filtroChave] = editado[filtroChave];
        }
        importarPayloadBackup(JSON.stringify(completo));
      } else {
        importarPayloadBackup(JSON.stringify(editado));
      }

      setMensagem({
        tipo: 'sucesso',
        texto: 'JSON salvo no sistema! Recarregando aplicação...',
      });

      setTimeout(() => {
        window.location.reload();
      }, 900);
    } catch (e: any) {
      setMensagem({
        tipo: 'erro',
        texto: e?.message || 'Não foi possível aplicar o JSON editado.',
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (validacao.valido) handleSalvarAlteracoes();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-purple-500/30 p-5 shadow-xs space-y-4">
      {/* Barra de Ferramentas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
            <Code2 className="w-3.5 h-3.5" />
            DevMode Ativo
          </span>
          {validacao.valido && (
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {validacao.totalChaves} bloco(s) • {validacao.tamanhoKb} KB
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Alternador Árvore Recolhível vs Texto Bruto */}
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => setModoVisualizacao('arvore')}
              disabled={!validacao.valido}
              className={`h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                modoVisualizacao === 'arvore'
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5" />
              Árvore
            </button>
            <button
              type="button"
              onClick={() => setModoVisualizacao('texto')}
              className={`h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                modoVisualizacao === 'texto'
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5" />
              Texto
            </button>
          </div>

          {modoVisualizacao === 'arvore' && (
            <>
              <button
                type="button"
                onClick={handleRecolherTudo}
                title="Recolher todos os blocos"
                className="h-8 px-2.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ChevronsDownUp className="w-3.5 h-3.5" />
                Recolher
              </button>
              <button
                type="button"
                onClick={handleExpandirTudo}
                title="Expandir todos os blocos"
                className="h-8 px-2.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ChevronsUpDown className="w-3.5 h-3.5" />
                Expandir
              </button>
            </>
          )}

          {/* Filtro rápido por coleção */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={filtroChave}
              onChange={(e) => handleFiltrarPorChave(e.target.value)}
              title="Filtrar coleção específica"
              className="h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">Backup completo (todas as chaves)</option>
              {chavesDisponiveis.map((chave) => (
                <option key={chave} value={chave}>
                  {chave}
                </option>
              ))}
            </select>
          </div>

          {modoVisualizacao === 'texto' && (
            <button
              type="button"
              onClick={handleFormatarJson}
              title="Formatar / Indentar JSON"
              className="h-8 px-3 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Formatar
            </button>
          )}

          <button
            type="button"
            onClick={handleCopiar}
            title="Copiar JSON"
            className="h-8 px-3 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {copiado ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiado ? 'Copiado' : 'Copiar'}
          </button>

          <button
            type="button"
            onClick={handleRecarregarDoStorage}
            title="Descartar edição e recarregar dados atuais"
            className="h-8 px-3 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Recarregar
          </button>
        </div>
      </div>

      {/* Área de Edição: Árvore Recolhível ou Texto Bruto */}
      {modoVisualizacao === 'arvore' && validacao.dados ? (
        <div className="w-full max-h-[62vh] overflow-auto p-3 rounded-xl border border-slate-800 bg-slate-950 font-mono text-xs">
          <JsonNode
            valor={validacao.dados}
            caminho="root"
            nivel={0}
            expandidos={expandidos}
            onToggle={handleToggleNo}
            onAlterarValor={handleAlterarValorNaArvore}
          />
        </div>
      ) : (
        <textarea
          value={textoJson}
          onChange={(e) => {
            setTextoJson(e.target.value);
            if (mensagem) setMensagem(null);
          }}
          spellCheck={false}
          rows={22}
          className={`w-full p-4 rounded-xl border font-mono text-xs leading-relaxed bg-slate-950 text-emerald-300 focus:outline-none focus:ring-2 resize-y ${
            validacao.valido
              ? 'border-slate-800 focus:ring-purple-500'
              : 'border-red-500 focus:ring-red-500'
          }`}
        />
      )}

      {/* Status de Sintaxe + Botão Salvar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs">
          {!validacao.valido ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {validacao.erro}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <Check className="w-4 h-4 shrink-0" />
              JSON válido • Clique nas setas para recolher/expandir ou use Ctrl+S para salvar
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!validacao.valido}
          onClick={handleSalvarAlteracoes}
          className="h-9 px-4 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white shadow-xs inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          Salvar e Aplicar no Sistema
        </button>
      </div>

      {mensagem && (
        <div
          className={`flex items-center gap-2 text-xs font-medium px-3.5 py-2.5 rounded-lg border ${
            mensagem.tipo === 'sucesso'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400'
              : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-400'
          }`}
        >
          {mensagem.tipo === 'sucesso' ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{mensagem.texto}</span>
        </div>
      )}
    </div>
  );
}
