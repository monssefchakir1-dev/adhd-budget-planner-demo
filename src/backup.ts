import type { State } from "./model";

const IDB_NAME = "adhd-budget-backup";
const IDB_STORE = "handles";
const HANDLE_KEY = "folder";
const META_KEY = "adhd-backup-meta-v1";
const FILE_NAME = "adhd-budget-autosave.json";

export type BackupTarget = "app" | "desktop" | "gdrive" | "icloud";

export type BackupFile = {
  kind: "adhd-budget-backup";
  version: 1;
  /** @deprecated kept optional for old backup files */
  licenseCode?: string;
  savedAt: string;
  state: State;
};

export type BackupMeta = {
  target?: BackupTarget;
  folderName?: string;
  lastSavedAt?: string;
  lastError?: string;
};

function supportsFolderBackup(): boolean {
  return typeof window !== "undefined" && typeof window.showDirectoryPicker === "function";
}

export function canLinkBackupFolder(): boolean {
  return supportsFolderBackup();
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb"));
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error("idb get"));
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("idb set"));
  });
}

async function idbDel(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("idb del"));
  });
}

export function getBackupMeta(): BackupMeta {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return { target: "app" };
    const parsed = JSON.parse(raw) as BackupMeta;
    return { target: "app", ...parsed };
  } catch {
    return { target: "app" };
  }
}

function setBackupMeta(patch: Partial<BackupMeta>) {
  const next = { ...getBackupMeta(), ...patch };
  localStorage.setItem(META_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("adhd-backup-changed"));
}

export function buildBackup(state: State): BackupFile {
  return {
    kind: "adhd-budget-backup",
    version: 1,
    savedAt: new Date().toISOString(),
    state,
  };
}

export function parseBackup(raw: unknown): BackupFile | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<BackupFile> & { state?: State };
  if (data.state && typeof data.state === "object") {
    if (data.kind && data.kind !== "adhd-budget-backup") return null;
    return {
      kind: "adhd-budget-backup",
      version: 1,
      licenseCode: typeof data.licenseCode === "string" ? data.licenseCode : undefined,
      savedAt: typeof data.savedAt === "string" ? data.savedAt : new Date().toISOString(),
      state: data.state,
    };
  }
  if ("paycheck" in (raw as object) || "bills" in (raw as object) || "spends" in (raw as object)) {
    return {
      kind: "adhd-budget-backup",
      version: 1,
      savedAt: new Date().toISOString(),
      state: raw as State,
    };
  }
  return null;
}

async function ensurePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const opts = { mode: "readwrite" as const };
  const current = await handle.queryPermission(opts);
  if (current === "granted") return true;
  const next = await handle.requestPermission(opts);
  return next === "granted";
}

/** App-only: numbers stay in the browser. No external folder. */
export async function chooseAppOnlyBackup(): Promise<void> {
  await idbDel(HANDLE_KEY);
  setBackupMeta({
    target: "app",
    folderName: undefined,
    lastSavedAt: undefined,
    lastError: undefined,
  });
}

export async function linkBackupFolder(
  target: Exclude<BackupTarget, "app">,
): Promise<"ok" | "unsupported" | "denied"> {
  if (!supportsFolderBackup() || typeof window.showDirectoryPicker !== "function") return "unsupported";
  try {
    const options: { mode: "readwrite"; startIn?: "desktop" | "documents" } = { mode: "readwrite" };
    if (target === "desktop") options.startIn = "desktop";
    const handle = await window.showDirectoryPicker(options);
    const allowed = await ensurePermission(handle);
    if (!allowed) return "denied";
    await idbSet(HANDLE_KEY, handle);
    setBackupMeta({ target, folderName: handle.name, lastError: undefined });
    return "ok";
  } catch {
    return "denied";
  }
}

export async function unlinkBackupFolder(): Promise<void> {
  await idbDel(HANDLE_KEY);
  setBackupMeta({
    target: "app",
    folderName: undefined,
    lastSavedAt: undefined,
    lastError: undefined,
  });
}

export async function hasLinkedFolder(): Promise<boolean> {
  const handle = await idbGet<FileSystemDirectoryHandle>(HANDLE_KEY);
  return Boolean(handle);
}

export async function writeAutoBackup(state: State): Promise<"ok" | "skip" | "error"> {
  const meta = getBackupMeta();
  if (!meta.target || meta.target === "app") return "skip";
  const handle = await idbGet<FileSystemDirectoryHandle>(HANDLE_KEY);
  if (!handle) return "skip";
  try {
    const allowed = await ensurePermission(handle);
    if (!allowed) {
      setBackupMeta({ lastError: "permission" });
      return "error";
    }
    const payload = buildBackup(state);
    const fileHandle = await handle.getFileHandle(FILE_NAME, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(payload, null, 2));
    await writable.close();
    setBackupMeta({ lastSavedAt: payload.savedAt, lastError: undefined, folderName: handle.name });
    return "ok";
  } catch {
    setBackupMeta({ lastError: "write" });
    return "error";
  }
}

export function downloadBackupFile(state: State) {
  const payload = buildBackup(state);
  const stamp = payload.savedAt.slice(0, 10);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `adhd-budget-backup-${stamp}.json`;
  link.click();
  URL.revokeObjectURL(url);
  setBackupMeta({ lastSavedAt: payload.savedAt, lastError: undefined });
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      mode?: "read" | "readwrite";
      startIn?: "desktop" | "documents" | "downloads" | "music" | "pictures" | "videos";
    }) => Promise<FileSystemDirectoryHandle>;
  }

  interface FileSystemDirectoryHandle {
    queryPermission: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionState>;
    requestPermission: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionState>;
  }
}
