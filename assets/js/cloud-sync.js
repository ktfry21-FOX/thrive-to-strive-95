/* Thrive To Strive 95 — optional Supabase cloud sync.
   Uses the Supabase REST (PostgREST) API directly, so there is no external library and no build step.
   The whole tracker state is stored as one JSON document per workspace (id = config.stateId).
   Configure the project URL and anon key in assets/js/config.js and run supabase/schema.sql first. */
const CloudSync = (() => {
  const rawCfg = (typeof window !== 'undefined' && window.TTS95_CONFIG) || {};
  const config = Object.assign({
    supabaseUrl: '', supabaseAnonKey: '', table: 'tts95_state', snapshotTable: 'tts95_snapshots', stateId: 'building-1195'
  }, rawCfg);
  const url = String(config.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(config.supabaseAnonKey || '').trim();
  const table = String(config.table || 'tts95_state').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_state';
  const snapshotTable = String(config.snapshotTable || 'tts95_snapshots').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_snapshots';
  const stateId = String(config.stateId || 'building-1195');
  const CONFIGURED = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.supabase\.co$/i.test(url) && key.length > 20;
  const META_KEY = 'tts95.supabase.meta';

  /* off | ready | saving | loading | synced | error */
  let status = CONFIGURED ? 'ready' : 'off';
  let message = '';
  let timer = null;
  let meta = readMeta();

  function readMeta() {
    try { return Object.assign({ lastPushedAt: null, lastPulledAt: null, autoPush: true }, JSON.parse(localStorage.getItem(META_KEY) || '{}')); }
    catch (e) { return { lastPushedAt: null, lastPulledAt: null, autoPush: true }; }
  }
  function writeMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ }
  }
  function info() {
    return {
      configured: CONFIGURED, status, message,
      lastPushedAt: meta.lastPushedAt, lastPulledAt: meta.lastPulledAt, autoPush: meta.autoPush,
      stateId, table, snapshotTable, host: url.replace(/^https:\/\//, '')
    };
  }
  function emit() {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tts:supabase', { detail: info() }));
  }

  function headers(extra) {
    return Object.assign({ apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, extra || {});
  }

  async function request(path, opts) {
    const o = opts || {};
    let res;
    try {
      res = await fetch(`${url}/rest/v1/${path}`, {
        method: o.method || 'GET',
        headers: headers(o.headers),
        body: o.body ? JSON.stringify(o.body) : undefined,
        cache: 'no-store'
      });
    } catch (e) {
      throw new Error('Could not reach Supabase. Check your connection and the Project URL in assets/js/config.js.');
    }
    let payload = null;
    const text = await res.text();
    if (text) { try { payload = JSON.parse(text); } catch (e) { payload = text; } }
    if (!res.ok) {
      const detail = payload && typeof payload === 'object'
        ? (payload.message || payload.error_description || payload.hint || payload.error || '')
        : '';
      if (res.status === 401 || res.status === 403) {
        throw new Error('Supabase refused the request. Check the anon key and the RLS policies from supabase/schema.sql.' + (detail ? ' (' + detail + ')' : ''));
      }
      if (res.status === 404 || /relation|does not exist|schema cache/i.test(detail)) {
        throw new Error('Supabase tables were not found. Run supabase/schema.sql in the SQL Editor first.' + (detail ? ' (' + detail + ')' : ''));
      }
      throw new Error(detail || ('Supabase request failed (' + res.status + ').'));
    }
    return payload;
  }

  function validateConfigured() {
    if (!CONFIGURED) {
      const err = new Error('Supabase is not configured yet. Add the Project URL and anon key in assets/js/config.js.');
      err.name = 'NotConfiguredError';
      throw err;
    }
  }

  /* Push the current tracker state to Supabase (upsert the workspace row). */
  async function push() {
    validateConfigured();
    clearTimeout(timer);
    status = 'saving'; message = ''; emit();
    try {
      const now = new Date().toISOString();
      const row = { id: stateId, data: Store.exportObject(), updated_at: now };
      await request(`${table}?on_conflict=id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: row
      });
      meta.lastPushedAt = now;
      writeMeta();
      status = 'synced'; message = ''; emit();
      return { ok: true, at: now };
    } catch (err) {
      status = 'error'; message = err.message || 'Cloud push failed.'; emit();
      throw err;
    }
  }

  /* Pull the newest cloud copy. The caller confirms before it replaces local data. */
  async function pull() {
    validateConfigured();
    status = 'loading'; message = ''; emit();
    try {
      const rows = await request(`${table}?id=eq.${encodeURIComponent(stateId)}&select=data,updated_at&limit=1`);
      if (!Array.isArray(rows) || !rows.length) {
        status = 'ready'; message = 'No cloud copy exists yet. Push first.'; emit();
        const err = new Error('No cloud copy exists yet. Use Push to Supabase first.');
        err.name = 'NotFoundError';
        throw err;
      }
      const row = rows[0];
      const data = Store.validateImport(row.data);
      meta.lastPulledAt = row.updated_at || new Date().toISOString();
      writeMeta();
      status = 'synced'; message = ''; emit();
      return { data, updatedAt: meta.lastPulledAt };
    } catch (err) {
      if (!/No cloud copy exists/.test(err.message || '')) {
        status = 'error'; message = err.message || 'Cloud pull failed.'; emit();
      }
      throw err;
    }
  }

  /* Append a dated snapshot row to the snapshots table. */
  async function snapshot() {
    validateConfigured();
    clearTimeout(timer);
    status = 'saving'; message = ''; emit();
    try {
      const now = new Date().toISOString();
      await request(snapshotTable, {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: { label: 'Manual snapshot ' + now, data: Store.exportObject() }
      });
      status = 'synced'; message = ''; emit();
      return { ok: true, at: now };
    } catch (err) {
      status = 'error'; message = err.message || 'Snapshot failed.'; emit();
      throw err;
    }
  }

  function schedulePush(delay) {
    if (!CONFIGURED || !meta.autoPush) return;
    clearTimeout(timer);
    timer = setTimeout(() => { push().catch(() => {}); }, typeof delay === 'number' ? delay : 1500);
  }

  function setAutoPush(on) {
    meta.autoPush = !!on;
    writeMeta();
    if (meta.autoPush) schedulePush(300);
    emit();
  }

  /* Quick check that the URL, key, and table are reachable. */
  async function testConnection() {
    validateConfigured();
    const rows = await request(`${table}?select=id&limit=1`);
    return Array.isArray(rows);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('tts:change', e => {
      if (!CONFIGURED) return;
      if (e.detail && e.detail.source === 'restore') return;
      schedulePush();
    });
    window.addEventListener('online', () => {
      if (CONFIGURED && status === 'error' && meta.autoPush) schedulePush(300);
    });
  }

  return { CONFIGURED, info, push, pull, snapshot, schedulePush, setAutoPush, testConnection };
})();
