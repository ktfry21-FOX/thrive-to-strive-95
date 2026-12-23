/* Thrive To Strive 95 — Supabase cloud backend: master sign-in + cloud-only tracker storage.
   Talks to Supabase Auth and PostgREST directly (no library, no build step).
   - The tracker state lives in one Supabase row (table tts95_state, id = config.stateId).
   - Row Level Security allows only signed-in users. The public client key alone cannot read it.
   - Only the master account (config.masterEmail) is accepted.
   - The browser keeps ONLY the sign-in session in localStorage. No tracker data is stored on the device. */
const CloudSync = (() => {
  const rawCfg = (typeof window !== 'undefined' && window.TTS95_CONFIG) || {};
  const config = Object.assign({
    supabaseUrl: '', supabaseAnonKey: '', masterEmail: '',
    table: 'tts95_state', snapshotTable: 'tts95_snapshots', submissionTable: 'tts95_submissions', stateId: 'building-1195'
  }, rawCfg);
  const url = String(config.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(config.supabaseAnonKey || '').trim();
  const masterEmail = String(config.masterEmail || '').trim().toLowerCase();
  const table = String(config.table || 'tts95_state').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_state';
  const snapshotTable = String(config.snapshotTable || 'tts95_snapshots').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_snapshots';
  const submissionTable = String(config.submissionTable || 'tts95_submissions').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_submissions';
  const stateId = String(config.stateId || 'building-1195');
  const CONFIGURED = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.supabase\.co$/i.test(url) && key.length > 20 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(masterEmail);
  const SESSION_KEY = 'tts95.session.v1';

  /* signed-out | ready | loading | saving | synced | error | off */
  let status = CONFIGURED ? 'signed-out' : 'off';
  let message = '';
  let timer = null;
  let lastPushedAt = null;
  let lastPulledAt = null;
  let lastSnapshotAt = null;
  let recoveryMode = false;
  let pendingNotice = null;
  let pendingRedirect = null;
  let pendingRedirectType = '';
  let session = readSession();

  /* ---------- session storage (login only, never tracker data) ---------- */
  function readSession() {
    try {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (s && s.access_token && s.user && s.user.email) return s;
    } catch (e) { /* ignore */ }
    return null;
  }
  function writeSession(s) {
    session = s;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) { /* private mode: session lasts for this tab */ }
  }
  function clearSession() {
    session = null;
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  }
  function isMasterEmail(email) {
    return !!masterEmail && String(email || '').trim().toLowerCase() === masterEmail;
  }
  function authError(text) {
    const err = new Error(text || 'Sign in again.');
    err.name = 'AuthError';
    err.code = 'signed_out';
    return err;
  }
  function info() {
    return {
      configured: CONFIGURED, status, message,
      signedIn: !!session, email: session && session.user ? session.user.email : '', masterEmail,
      lastPushedAt, lastPulledAt, lastSnapshotAt,
      stateId, table, snapshotTable, submissionTable, host: url.replace(/^https:\/\//, '')
    };
  }
  function emit() {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tts:supabase', { detail: info() }));
  }

  /* ---------- redirect handling (magic link / recovery link) ---------- */
  function cleanUrl(stripQueryAuth) {
    try {
      const u = new URL(location.href);
      u.hash = '';
      if (stripQueryAuth) ['error', 'error_code', 'error_description', 'code', 'state'].forEach(k => u.searchParams.delete(k));
      history.replaceState(null, '', u.pathname + u.search);
    } catch (e) { /* ignore */ }
  }
  function redirectErrorText(params) {
    const code = params.get('error_code') || params.get('error') || '';
    const desc = params.get('error_description') || '';
    if (/otp_expired|expired/i.test(code + ' ' + desc) || /expired|already used/i.test(desc)) {
      return 'That sign-in link expired or was already used. Send a new link, or sign in with your password.';
    }
    if (code === 'access_denied') return 'That sign-in link is no longer valid. Send a new link and try again.';
    return desc ? desc.replace(/\+/g, ' ') : 'That sign-in link could not be used. Send a new one.';
  }
  function consumeRedirect() {
    if (typeof location === 'undefined') return;
    const h = new URLSearchParams(String(location.hash || '').replace(/^#/, ''));
    if (h.has('error') || h.has('error_code') || h.has('error_description')) {
      pendingNotice = { type: 'error', text: redirectErrorText(h) };
      cleanUrl(false);
      return;
    }
    if (h.has('access_token')) {
      const now = Math.floor(Date.now() / 1000);
      pendingRedirect = {
        access_token: h.get('access_token'),
        refresh_token: h.get('refresh_token') || '',
        expires_at: Number(h.get('expires_at')) || (now + (Number(h.get('expires_in')) || 3600)),
        user: null
      };
      pendingRedirectType = h.get('type') || '';
      cleanUrl(false);
      return;
    }
    const q = new URLSearchParams(String(location.search || ''));
    if (q.has('error') || q.has('error_code')) {
      pendingNotice = { type: 'error', text: redirectErrorText(q) };
      cleanUrl(true);
    }
  }

  /* ---------- HTTP helpers ---------- */
  function networkError() {
    return new Error('Could not reach Supabase. Check your internet connection and try again.');
  }
  function authErrorText(code, msg, httpStatus) {
    if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg || '')) return 'That email and password do not match the master account. Use Email me a sign-in link if you have not set a password yet.';
    if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Too many sign-in emails were requested. Wait a few minutes and try again, or sign in with your password.';
    if (code === 'email_not_confirmed') return 'This email address is not confirmed yet.';
    if (code === 'user_banned') return 'This account is disabled.';
    if (code === 'weak_password') return 'Choose a stronger password (at least 8 characters).';
    if (code === 'signup_disabled' || code === 'email_provider_disabled') return 'Email sign-in is turned off for this project.';
    if (httpStatus === 429) return 'Too many attempts. Wait a minute and try again.';
    return msg || ('Supabase sign-in failed (' + httpStatus + ').');
  }
  async function authRequest(path, opts) {
    const o = opts || {};
    const headers = { apikey: key, 'Content-Type': 'application/json' };
    if (o.token) headers.Authorization = 'Bearer ' + o.token;
    let res;
    try {
      res = await fetch(url + '/auth/v1/' + path, {
        method: o.method || 'POST', headers,
        body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store'
      });
    } catch (e) { throw networkError(); }
    const text = await res.text();
    let payload = null;
    if (text) { try { payload = JSON.parse(text); } catch (e) { payload = text; } }
    if (!res.ok) {
      const code = payload && typeof payload === 'object' ? (payload.error_code || payload.code || '') : '';
      const msg = payload && typeof payload === 'object' ? (payload.msg || payload.error_description || payload.message || payload.error || '') : '';
      const err = new Error(authErrorText(code, msg, res.status));
      err.status = res.status; err.code = code;
      /* The token can still look valid while its server session was ended (sign-out elsewhere, admin revoke). */
      err.sessionMissing = code === 'session_not_found' || /session_id claim|session .*does not exist|session not found/i.test(msg || '');
      throw err;
    }
    return payload || {};
  }
  async function logoutToken(token) {
    if (!token) return;
    try {
      await fetch(url + '/auth/v1/logout', { method: 'POST', headers: { apikey: key, Authorization: 'Bearer ' + token } });
    } catch (e) { /* best effort */ }
  }

  function sessionFromPayload(p) {
    if (!p || !p.access_token || !p.user) throw new Error('Supabase did not return a session.');
    const now = Math.floor(Date.now() / 1000);
    return {
      access_token: p.access_token,
      refresh_token: p.refresh_token || '',
      expires_at: Number(p.expires_at) || (now + (Number(p.expires_in) || 3600)),
      user: { id: p.user.id, email: String(p.user.email || '').trim().toLowerCase() }
    };
  }
  async function refreshSession() {
    if (!session || !session.refresh_token) throw authError('Your session ended. Sign in again.');
    /* Another tab may have rotated the tokens already. */
    const stored = readSession();
    if (stored && stored.refresh_token && stored.refresh_token !== session.refresh_token && stored.access_token) session = stored;
    const usedToken = session.refresh_token;
    let p;
    try {
      p = await authRequest('token?grant_type=refresh_token', { body: { refresh_token: usedToken } });
    } catch (err) {
      if (err && (err.status === 400 || err.status === 401)) {
        /* Another tab may have rotated the token while this request was in flight. */
        const other = readSession();
        if (other && other.access_token && other.refresh_token && other.refresh_token !== usedToken && isMasterEmail(other.user && other.user.email)) {
          session = other;
          return session;
        }
        throw authError('Your session ended. Sign in again.');
      }
      throw err;
    }
    const next = sessionFromPayload(p);
    if (!isMasterEmail(next.user.email)) {
      clearSession();
      throw authError('This account is not the master account (' + masterEmail + ').');
    }
    writeSession(next);
    emit();
    return next;
  }
  async function ensureSession() {
    if (!session) throw authError('Sign in to open the cloud workspace.');
    if (!isMasterEmail(session.user && session.user.email)) {
      clearSession();
      throw authError('This account is not the master account (' + masterEmail + ').');
    }
    const now = Math.floor(Date.now() / 1000);
    if (session.expires_at && session.expires_at - now >= 90) return session;
    try {
      return await refreshSession();
    } catch (err) {
      if (err && err.name === 'AuthError') {
        clearSession(); status = 'signed-out'; message = err.message; emit();
        throw err;
      }
      throw err;
    }
  }

  async function rest(path, opts, retried) {
    const o = opts || {};
    const s = await ensureSession();
    let res;
    try {
      res = await fetch(url + '/rest/v1/' + path, {
        method: o.method || 'GET',
        headers: Object.assign({ apikey: key, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, o.headers || {}),
        body: o.body ? JSON.stringify(o.body) : undefined,
        cache: 'no-store'
      });
    } catch (e) { throw networkError(); }
    if (res.status === 401 && !retried) {
      try { await refreshSession(); } catch (err) {
        if (err && err.name === 'AuthError') { clearSession(); status = 'signed-out'; message = err.message; emit(); }
        throw err;
      }
      return rest(path, opts, true);
    }
    const text = await res.text();
    let payload = null;
    if (text) { try { payload = JSON.parse(text); } catch (e) { payload = text; } }
    if (!res.ok) {
      const detail = payload && typeof payload === 'object' ? (payload.message || payload.hint || payload.details || payload.error || '') : '';
      if (res.status === 401 || res.status === 403) {
        if (/jwt|token|expired/i.test(detail)) { clearSession(); status = 'signed-out'; message = 'Your session ended. Sign in again.'; emit(); throw authError(message); }
        throw new Error('Supabase refused the request for this account. Check the Row Level Security rules in supabase/schema.sql.' + (detail ? ' (' + detail + ')' : ''));
      }
      if (res.status === 404 || /relation .* does not exist|schema cache/i.test(detail)) {
        throw new Error('Supabase could not find the cloud table. Run supabase/schema.sql in the SQL Editor.' + (detail ? ' (' + detail + ')' : ''));
      }
      throw new Error(detail || ('Supabase request failed (' + res.status + ').'));
    }
    return payload;
  }

  function fail(err, fallback) {
    if (err && err.name === 'AuthError') {
      status = 'signed-out'; message = err.message || 'Your session ended. Sign in again.';
    } else {
      status = 'error'; message = (err && err.message) || fallback;
    }
    emit();
  }
  function requireConfig() {
    if (!CONFIGURED) { const e = new Error('Supabase is not configured.'); e.name = 'NotConfiguredError'; throw e; }
  }
  function redirectTarget() {
    if (typeof location === 'undefined' || location.protocol === 'file:') return 'https://thrive-to-strive-95.vercel.app/';
    return location.origin + location.pathname;
  }

  /* ---------- AUTH ---------- */
  async function restoreSession() {
    if (!CONFIGURED) { status = 'off'; return { signedIn: false, error: 'Supabase is not configured. Add the project URL and publishable key in assets/js/config.js.' }; }
    if (pendingNotice) {
      const notice = pendingNotice; pendingNotice = null;
      status = session ? 'ready' : 'signed-out';
      return { signedIn: !!session, notice };
    }
    if (pendingRedirect) {
      const cand = pendingRedirect; pendingRedirect = null;
      const type = pendingRedirectType; pendingRedirectType = '';
      try {
        const user = await authRequest('user', { method: 'GET', token: cand.access_token });
        const email = String(user.email || '').trim().toLowerCase();
        if (!user || !user.id || !email) throw new Error('Supabase did not return an account for this link.');
        if (!isMasterEmail(email)) {
          await logoutToken(cand.access_token);
          throw new Error('This link belongs to ' + email + ', not the master account (' + masterEmail + ').');
        }
        const s = Object.assign({}, cand, { user: { id: user.id, email } });
        writeSession(s);
        recoveryMode = type === 'recovery';
        status = 'ready'; message = ''; emit();
        return { signedIn: true, recovery: recoveryMode };
      } catch (err) {
        clearSession(); status = 'signed-out'; message = err.message || '';
        emit();
        return { signedIn: false, error: err.message || 'That sign-in link could not be used.' };
      }
    }
    if (session) {
      if (!isMasterEmail(session.user && session.user.email)) {
        clearSession(); status = 'signed-out';
        return { signedIn: false, error: 'The saved session is not the master account. Sign in again.' };
      }
      try {
        await ensureSession();
        status = 'ready'; message = '';
        emit();
        return { signedIn: true, recovery: recoveryMode };
      } catch (err) {
        status = 'signed-out';
        return { signedIn: false, error: err.message || 'Your session ended. Sign in again.' };
      }
    }
    status = 'signed-out';
    return { signedIn: false };
  }

  async function signInWithPassword(email, password) {
    requireConfig();
    const em = String(email || '').trim().toLowerCase();
    if (!isMasterEmail(em)) throw new Error('Only the master account (' + masterEmail + ') can sign in.');
    if (!password) throw new Error('Enter your master password, or choose Email me a sign-in link.');
    status = 'loading'; message = ''; emit();
    try {
      const p = await authRequest('token?grant_type=password', { body: { email: em, password: String(password) } });
      const s = sessionFromPayload(p);
      if (!isMasterEmail(s.user.email)) { await logoutToken(s.access_token); throw new Error('This account is not the master account.'); }
      writeSession(s);
      status = 'ready'; message = ''; emit();
      return true;
    } catch (err) {
      status = session ? 'ready' : 'signed-out'; message = err.message || 'Sign-in failed.';
      emit();
      throw err;
    }
  }

  async function sendMagicLink(email) {
    requireConfig();
    const em = String(email || '').trim().toLowerCase() || masterEmail;
    if (!isMasterEmail(em)) throw new Error('Only the master account (' + masterEmail + ') can sign in.');
    await authRequest('otp?redirect_to=' + encodeURIComponent(redirectTarget()), { body: { email: em, create_user: false } });
    return em;
  }

  async function sendRecovery(email) {
    requireConfig();
    const em = String(email || '').trim().toLowerCase() || masterEmail;
    if (!isMasterEmail(em)) throw new Error('Only the master account (' + masterEmail + ') can reset the password.');
    await authRequest('recover?redirect_to=' + encodeURIComponent(redirectTarget()), { body: { email: em } });
    return em;
  }

  async function updatePassword(password) {
    requireConfig();
    const pass = String(password || '');
    if (pass.length < 8) throw new Error('Use at least 8 characters for the master password.');
    const s = await ensureSession();
    try {
      await authRequest('user', { method: 'PUT', token: s.access_token, body: { password: pass } });
    } catch (err) {
      if (err && (err.status === 401 || err.sessionMissing)) {
        /* The access token may be unexpired while its session was ended elsewhere. Refresh once, then retry. */
        let fresh;
        try { fresh = await refreshSession(); }
        catch (e2) {
          if (e2 && e2.name === 'AuthError') { clearSession(); status = 'signed-out'; message = e2.message; emit(); }
          throw e2;
        }
        await authRequest('user', { method: 'PUT', token: fresh.access_token, body: { password: pass } });
      } else { throw err; }
    }
    recoveryMode = false;
    return true;
  }

  async function signOut() {
    clearTimeout(timer); timer = null;
    const tok = session && session.access_token;
    if (tok) await logoutToken(tok);
    clearSession();
    lastPushedAt = null; lastPulledAt = null; lastSnapshotAt = null;
    recoveryMode = false; message = '';
    status = CONFIGURED ? 'signed-out' : 'off';
    emit();
  }

  /* ---------- CLOUD DATA ---------- */
  async function fetchState() {
    requireConfig();
    status = 'loading'; message = ''; emit();
    try {
      const rows = await rest(`${table}?id=eq.${encodeURIComponent(stateId)}&select=data,updated_at&limit=1`);
      status = 'ready'; message = ''; emit();
      if (!Array.isArray(rows) || !rows.length) return null;
      lastPulledAt = rows[0].updated_at || new Date().toISOString();
      return { data: rows[0].data, updatedAt: rows[0].updated_at || null };
    } catch (err) { fail(err, 'Could not load the cloud workspace.'); throw err; }
  }

  async function push() {
    requireConfig();
    clearTimeout(timer); timer = null;
    status = 'saving'; message = ''; emit();
    try {
      const now = new Date().toISOString();
      await rest(`${table}?on_conflict=id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: { id: stateId, data: Store.exportObject() }
      });
      lastPushedAt = now; status = 'synced'; message = ''; emit();
      return { ok: true, at: now };
    } catch (err) { fail(err, 'Cloud save failed.'); throw err; }
  }

  async function pull() {
    const row = await fetchState();
    if (!row) {
      status = 'ready'; message = 'No cloud copy exists yet. Save first.'; emit();
      throw new Error('No cloud copy exists yet. Save to the cloud first.');
    }
    const data = Store.validateImport(row.data);
    lastPulledAt = row.updatedAt || new Date().toISOString();
    status = 'ready'; message = ''; emit();
    return { data, updatedAt: lastPulledAt };
  }

  async function snapshot(label) {
    requireConfig();
    /* Flush a pending auto-save first so the live row and the snapshot agree. */
    if (timer !== null) { clearTimeout(timer); timer = null; await push(); }
    status = 'saving'; message = ''; emit();
    try {
      const now = new Date().toISOString();
      await rest(snapshotTable, {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: { label: label || ('Manual snapshot · ' + now.slice(0, 16).replace('T', ' ') + ' UTC'), data: Store.exportObject() }
      });
      lastSnapshotAt = now; status = 'synced'; message = ''; emit();
      return { ok: true, at: now };
    } catch (err) { fail(err, 'Snapshot failed.'); throw err; }
  }

  async function listSnapshots() {
    requireConfig();
    const rows = await rest(`${snapshotTable}?select=id,label,created_at&order=created_at.desc&limit=6`);
    return Array.isArray(rows) ? rows : [];
  }

  /* ---------- QR SUBMISSIONS ----------
     The public form can only INSERT rows (status 'new'). The master account can read
     those rows and flip them to 'imported'. Nothing else is allowed by RLS. */
  async function fetchNewSubmissions() {
    requireConfig();
    const rows = await rest(`${submissionTable}?status=eq.new&select=id,created_at,name,shift,category_id,qty,note&order=created_at.asc&limit=200`);
    return Array.isArray(rows) ? rows : [];
  }

  async function markSubmissionImported(id) {
    requireConfig();
    await rest(`${submissionTable}?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: { status: 'imported' }
    });
    return true;
  }

  function schedulePush(delay) {
    if (!CONFIGURED || !session) return;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; push().catch(() => { /* status + chip show the error */ }); }, typeof delay === 'number' ? delay : 700);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('tts:change', e => {
      if (!CONFIGURED || !session) return;
      if (e.detail && e.detail.source === 'cloud-load') return;
      schedulePush();
    });
    window.addEventListener('storage', e => {
      if (e.key !== SESSION_KEY) return;
      if (!e.newValue) {
        /* Signed out in another tab: lock this tab too. */
        if (session) {
          clearTimeout(timer); timer = null;
          session = null; lastPushedAt = null; lastPulledAt = null; lastSnapshotAt = null;
          message = ''; status = CONFIGURED ? 'signed-out' : 'off';
          emit();
        }
        return;
      }
      /* Another tab saved new tokens (sign-in or refresh): adopt them quietly. */
      if (session) {
        const next = readSession();
        if (next && (next.access_token !== session.access_token || next.refresh_token !== session.refresh_token)) session = next;
      }
    });
    window.addEventListener('online', () => {
      if (CONFIGURED && session && status === 'error') schedulePush(300);
    });
  }
  consumeRedirect();

  return {
    CONFIGURED, info, restoreSession, signInWithPassword, sendMagicLink, sendRecovery, updatePassword, signOut,
    fetchState, push, pull, snapshot, listSnapshots, schedulePush, fetchNewSubmissions, markSubmissionImported
  };
})();
