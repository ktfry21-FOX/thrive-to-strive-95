/* THRIVE TO STRIVE 95 — OneDrive-ready folder backup using the File System Access API.
   The app writes a versioned JSON file into a folder the user chooses (for example, their OneDrive folder).
   OneDrive handles the cloud sync. No Microsoft sign-in or secrets are needed. */
const Cloud = (() => {
  const SUPPORTED = typeof window !== 'undefined' && 'showDirectoryPicker' in window && window.isSecureContext;
  const DB_NAME = 'tts95_cloud';
  const STORE = 'kv';
  const HANDLE_KEY = 'folderHandle';
  const META_KEY = 'tts95.cloud.meta';
  const MAIN_FILE = 'TTS95-Data.json';
  const BACKUP_DIR = 'Backups';

  let handle = null;
  let saveTimer = null;
  let status = SUPPORTED ? 'local' : 'unsupported';
  let message = '';
  let meta = readMeta();

  function readMeta() {
    try { return Object.assign({ lastSavedAt: null, lastSnapshotDate: null, folderName: '' }, JSON.parse(localStorage.getItem(META_KEY) || '{}')); }
    catch (e) { return { lastSavedAt: null, lastSnapshotDate: null, folderName: '' }; }
  }
  function writeMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ }
  }
  function stamp() {
    const d = new Date();
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  }
  function emit() {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tts:cloud', { detail: info() }));
  }
  function info() {
    return {
      supported: SUPPORTED, connected: !!handle, folderName: meta.folderName || (handle && handle.name) || '',
      status, message, lastSavedAt: meta.lastSavedAt, lastSnapshotDate: meta.lastSnapshotDate,
      mainFile: MAIN_FILE, autoBackup: !!(Store.state && Store.state.settings.autoBackup)
    };
  }
  function friendlyError(err) {
    if (!err) return 'Something went wrong.';
    if (err.name === 'AbortError') return '';
    if (err.name === 'SecurityError') return 'Folder access is blocked in this embedded view. Open the app in its own browser tab, or use Download backup.';
    if (err.name === 'NotAllowedError') return 'Folder permission was not granted. Click Save now to try again.';
    if (err.name === 'NotFoundError') return 'No backup file was found in the selected folder yet. Click Save now first.';
    return err.message || String(err);
  }

  /* Tiny IndexedDB key/value store for the folder handle */
  function idb(mode, fn) {
    return new Promise(resolve => {
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { resolve(null); return; }
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        const db = req.result;
        let tx;
        try { tx = db.transaction(STORE, mode); } catch (e) { db.close(); resolve(null); return; }
        let result = null;
        try {
          const store = tx.objectStore(STORE);
          const out = fn(store);
          if (out && typeof out === 'object' && 'result' in out) result = out.result;
        } catch (e) { /* ignore */ }
        tx.oncomplete = () => { db.close(); resolve(result); };
        tx.onerror = () => { db.close(); resolve(null); };
        tx.onabort = () => { db.close(); resolve(null); };
      };
    });
  }
  const idbGet = key => idb('readonly', s => s.get(key));
  const idbSet = (key, val) => idb('readwrite', s => s.put(val, key));
  const idbDel = key => idb('readwrite', s => s.delete(key));

  async function ensurePermission(interactive) {
    if (!handle) return false;
    try {
      let p = await handle.queryPermission({ mode: 'readwrite' });
      if (p === 'granted') return true;
      if (!interactive) return false;
      p = await handle.requestPermission({ mode: 'readwrite' });
      return p === 'granted';
    } catch (e) { return false; }
  }

  async function init() {
    if (!SUPPORTED) { status = 'unsupported'; emit(); return; }
    try {
      const saved = await idbGet(HANDLE_KEY);
      if (saved) {
        handle = saved;
        meta.folderName = saved.name || meta.folderName;
        const p = await handle.queryPermission({ mode: 'readwrite' });
        status = p === 'granted' ? 'connected' : 'needs-permission';
        if (p === 'granted' && Store.state.settings.autoBackup) scheduleSave(1200);
      } else {
        status = 'local';
      }
    } catch (e) {
      handle = null; status = 'local';
    }
    emit();
  }

  async function writeAll(opts) {
    const options = Object.assign({ silent: false, snapshot: false }, opts || {});
    if (!SUPPORTED) throw new Error('This browser does not support folder saving. Download a backup instead.');
    if (!handle) throw new Error('No folder is connected yet.');
    const allowed = await ensurePermission(!options.silent);
    if (!allowed) {
      status = 'needs-permission';
      message = 'Click "Save now" to grant folder access again.';
      emit();
      if (!options.silent) throw new Error(message);
      return false;
    }
    const prevStatus = status;
    if (!options.silent || prevStatus !== 'connected') { status = 'saving'; emit(); }
    try {
      const json = JSON.stringify(Store.exportObject(), null, 2);
      const mainHandle = await handle.getFileHandle(MAIN_FILE, { create: true });
      const writable = await mainHandle.createWritable();
      await writable.write(json);
      await writable.close();

      const now = new Date();
      meta.lastSavedAt = now.toISOString();
      let wroteSnapshot = false;
      if (options.snapshot || meta.lastSnapshotDate !== TODAY_ISO) {
        const backups = await handle.getDirectoryHandle(BACKUP_DIR, { create: true });
        const fileName = options.snapshot
          ? `TTS95-Snapshot-${stamp()}.json`
          : `TTS95-${TODAY_ISO}.json`;
        const snapHandle = await backups.getFileHandle(fileName, { create: true });
        const snapWriter = await snapHandle.createWritable();
        await snapWriter.write(json);
        await snapWriter.close();
        wroteSnapshot = fileName;
        if (!options.snapshot) meta.lastSnapshotDate = TODAY_ISO;
      }
      writeMeta();
      await idbSet(HANDLE_KEY, handle);
      status = 'connected';
      message = '';
      emit();
      return { ok: true, wroteSnapshot };
    } catch (err) {
      status = 'error';
      message = friendlyError(err);
      emit();
      if (!options.silent) throw err;
      return false;
    }
  }

  function scheduleSave(delay) {
    if (!handle || !SUPPORTED) return;
    if (!Store.state.settings.autoBackup) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { writeAll({ silent: true }).catch(() => {}); }, typeof delay === 'number' ? delay : 900);
  }

  async function connect() {
    if (!SUPPORTED) {
      const err = new Error('This browser cannot save directly to a folder. Use Download backup and keep the file in OneDrive.');
      err.name = 'UnsupportedError';
      throw err;
    }
    try {
      const dir = await window.showDirectoryPicker({ id: 'tts95-onedrive', mode: 'readwrite' });
      handle = dir;
      meta.folderName = dir.name || 'Selected folder';
      writeMeta();
      status = 'connected';
      message = '';
      await idbSet(HANDLE_KEY, handle);
      emit();
      const result = await writeAll({ silent: false, snapshot: true });
      return result;
    } catch (err) {
      if (err && err.name === 'AbortError') return { cancelled: true };
      if (!handle) { status = SUPPORTED ? 'local' : 'unsupported'; }
      else { status = 'needs-permission'; }
      message = friendlyError(err);
      emit();
      const wrapped = new Error(message || 'Could not connect the folder.');
      wrapped.name = err && err.name ? err.name : 'Error';
      throw wrapped;
    }
  }

  async function saveNow() {
    if (!handle) return connect();
    try {
      const result = await writeAll({ silent: false });
      return result;
    } catch (err) {
      throw new Error(friendlyError(err) || 'Could not save to the folder.');
    }
  }

  async function snapshot() {
    if (!handle) throw new Error('Connect a OneDrive folder first.');
    try { return await writeAll({ silent: false, snapshot: true }); }
    catch (err) { throw new Error(friendlyError(err) || 'Could not create a snapshot.'); }
  }

  async function readFromFolder() {
    if (!handle) throw new Error('Connect your OneDrive folder first.');
    const allowed = await ensurePermission(true);
    if (!allowed) throw new Error('Folder permission was not granted.');
    try {
      const fh = await handle.getFileHandle(MAIN_FILE);
      const file = await fh.getFile();
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = Store.validateImport(parsed);
      status = 'connected'; message = ''; emit();
      return { data, savedAt: file.lastModified ? new Date(file.lastModified).toISOString() : null };
    } catch (err) {
      if (err instanceof SyntaxError) throw new Error('The OneDrive data file is not valid JSON.');
      throw new Error(friendlyError(err) || 'Could not read the OneDrive data file.');
    }
  }

  async function disconnect() {
    clearTimeout(saveTimer);
    handle = null;
    meta.folderName = '';
    writeMeta();
    await idbDel(HANDLE_KEY);
    status = SUPPORTED ? 'local' : 'unsupported';
    message = '';
    emit();
  }

  function autoSave(metaInfo) {
    if (typeof document !== 'undefined' && document.body && document.body.dataset.page === 'data') emit();
  }

  window.addEventListener('tts:change', e => {
    if (!handle) return;
    if (e.detail && e.detail.source === 'restore') return;
    scheduleSave();
  });

  return {
    SUPPORTED, MAIN_FILE, BACKUP_DIR,
    init, connect, saveNow, snapshot, readFromFolder, disconnect, scheduleSave, info, friendlyError, autoSave
  };
})();
