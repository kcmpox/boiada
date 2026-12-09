const DB_NAME = 'boiada-fs-db';
const STORE_NAME = 'handles';
const KEY_PASTA_RAIZ = 'pasta_raiz_bacchiega';

export type EstadoPermissaoPasta =
  | 'nao_suportado'
  | 'nao_configurada'
  | 'autorizada'
  | 'pendente_autorizacao'
  | 'negada';

export interface StatusPastaLocal {
  estado: EstadoPermissaoPasta;
  nomePasta: string | null;
}

function abrirDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function salvarHandlePasta(
  handle: FileSystemDirectoryHandle
): Promise<void> {
  const db = await abrirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(handle, KEY_PASTA_RAIZ);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function obterHandlePasta(): Promise<FileSystemDirectoryHandle | null> {
  if (typeof window === 'undefined' || !('showDirectoryPicker' in window)) {
    return null;
  }
  const db = await abrirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(KEY_PASTA_RAIZ);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function removerHandlePasta(): Promise<void> {
  const db = await abrirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(KEY_PASTA_RAIZ);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function obterStatusPastaLocal(): Promise<StatusPastaLocal> {
  if (typeof window === 'undefined' || !('showDirectoryPicker' in window)) {
    return { estado: 'nao_suportado', nomePasta: null };
  }

  const handle = await obterHandlePasta();
  if (!handle) {
    return { estado: 'nao_configurada', nomePasta: null };
  }

  const perm = await (handle as any).queryPermission({ mode: 'readwrite' });

  if (perm === 'granted') {
    return { estado: 'autorizada', nomePasta: handle.name };
  }
  if (perm === 'denied') {
    return { estado: 'negada', nomePasta: handle.name };
  }
  return { estado: 'pendente_autorizacao', nomePasta: handle.name };
}

// 1. Chamado no clique do botão "Selecionar Pasta" em Configurações
export async function selecionarPastaTrabalho(): Promise<FileSystemDirectoryHandle> {
  const handle = await (window as any).showDirectoryPicker({
    id: 'bacchiega-transporte-dados',
    mode: 'readwrite',
    startIn: 'documents',
  });
  await salvarHandlePasta(handle);
  return handle;
}

// 2. Garante permissão antes de ler ou gravar qualquer arquivo
export async function garantirPermissaoPasta(
  solicitarSeNecessario = true
): Promise<FileSystemDirectoryHandle | null> {
  const handle = await obterHandlePasta();
  if (!handle) return null;

  const opts = { mode: 'readwrite' as const };
  if ((await (handle as any).queryPermission(opts)) === 'granted') {
    return handle;
  }

  if (solicitarSeNecessario) {
    if ((await (handle as any).requestPermission(opts)) === 'granted') {
      return handle;
    }
  }

  return null;
}

// 3. Salva um arquivo (foto, comprovante ou PDF) em uma subpasta
export async function salvarArquivoNaPasta(
  subpasta: 'fotos' | 'comprovantes' | 'relatorios',
  nomeArquivo: string,
  conteudo: Blob | File
): Promise<string> {
  const raiz = await garantirPermissaoPasta(true);
  if (!raiz) {
    throw new Error('Pasta local não configurada ou sem permissão de acesso.');
  }

  const dir = await raiz.getDirectoryHandle(subpasta, { create: true });
  const fileHandle = await dir.getFileHandle(nomeArquivo, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(conteudo);
  await writable.close();

  // Retorna o caminho lógico para salvar no objeto da viagem/despesa no localStorage
  return `${subpasta}/${nomeArquivo}`;
}

// 4. Lê um arquivo salvo para exibir na tela (ex.: URL.createObjectURL)
export async function lerArquivoDaPasta(
  caminhoRelativo: string
): Promise<File | null> {
  const raiz = await garantirPermissaoPasta(false);
  if (!raiz) return null;

  const [subpasta, nomeArquivo] = caminhoRelativo.split('/');
  if (!subpasta || !nomeArquivo) return null;

  try {
    const dir = await raiz.getDirectoryHandle(subpasta);
    const fileHandle = await dir.getFileHandle(nomeArquivo);
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}