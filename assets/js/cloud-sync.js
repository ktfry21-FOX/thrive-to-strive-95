/* Thrive To Strive 95 — Supabase backend: master sign-in + tracker storage.
   Talks to Supabase Auth and PostgREST directly (no library, no build step).
   - The tracker state lives in one Supabase row (table tts95_state, id = config.stateId).
   - Row Level Security allows only signed-in master users (table tts95_masters).
   - The browser keeps ONLY the sign-in session in localStorage. No tracker data is stored on the device. */
const CloudSync = (() => {
  const rawCfg = (typeof window !== 'undefined' && window.TTS95_CONFIG) || {};
  const config = Object.assign({
    supabaseUrl: '', supabaseAnonKey: '', masterEmail: '',
    table: 'tts95_state', submissionTable: 'tts95_submissions', masterTable: 'tts95_masters', stateId: 'building-1195'
  }, rawCfg);
  const url = String(config.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(config.supabaseAnonKey || '').trim();
  const ownerEmail = String(config.masterEmail || '').trim().toLowerCase();
  const table = String(config.table || 'tts95_state').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_state';
  const submissionTable = String(config.submissionTable || 'tts95_submissions').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_submissions';
  const masterTable = String(config.masterTable || 'tts95_masters').replace(/[^a-zA-Z0-9_]/g, '') || 'tts95_masters';
  const stateId = String(config.stateId || 'building-1195');
  const CONFIGURED = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.supabase\.co$/i.test(url) && key.length > 20 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail);
  const SESSION_KEY = 'tts95.session.v1';
  const LAST_EMAIL_KEY = 'tts95.lastEmail.v1';
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const NOT_MASTER = 'This email is not a master user. Ask a master user to add it in Data Vault → Master Users.';

  /* signed-out | ready | loading | saving | synced | error | off */
  let status = CONFIGURED ? 'signed-out' : 'off';
  let message = '';
  let timer = null;
  let lastPushedAt = null;
  let lastPulledAt = null;
  let recoveryMode = false;
  let pendingNotice = null;
  let pendingRedirect = null;
  let pendingRedirectType = '';
  let session = readSession();
  let lastEmail = readLastEmail();
  let baseData = null; /* tracker state as of the last pull/push; memory only, for conflict merges */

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
  function readLastEmail() {
    try { return cleanEmail(localStorage.getItem(LAST_EMAIL_KEY) || ''); } catch (e) { return ''; }
  }
  function rememberEmail(email) {
    const em = cleanEmail(email);
    if (!EMAIL_RE.test(em)) return;
    lastEmail = em;
    try { localStorage.setItem(LAST_EMAIL_KEY, em); } catch (e) { /* ignore */ }
  }
  function cleanEmail(email) { return String(email == null ? '' : email).trim().toLowerCase(); }
  function validEmail(email) { return EMAIL_RE.test(cleanEmail(email)); }
  function authError(text) {
    const err = new Error(text || 'Sign in again.');
    err.name = 'AuthError';
    err.code = 'signed_out';
    return err;
  }
  function info() {
    return {
      configured: CONFIGURED, status, message,
      signedIn: !!session, email: session && session.user ? session.user.email : '',
      masterEmail: ownerEmail, lastEmail,
      lastPushedAt, lastPulledAt, pendingSave: timer !== null,
      stateId, table, submissionTable, masterTable, host: url.replace(/^https:\/\//, '')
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
    return new Error('Could not reach the server. Check your internet connection and try again.');
  }
  function authErrorText(code, msg, httpStatus) {
    if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg || '')) return 'That email and password do not match. Use Email me a sign-in link if you have not set a password yet.';
    if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Too many sign-in emails were requested. Wait a few minutes and try again, or sign in with your password.';
    if (code === 'email_not_confirmed') return 'This email address is not confirmed yet.';
    if (code === 'user_banned') return 'This account is disabled.';
    if (code === 'weak_password') return 'Choose a stronger password (at least 8 characters).';
    if (code === 'signup_disabled' || code === 'otp_disabled' || code === 'email_provider_disabled') return 'That email has no sign-in yet. Ask a master user to add it in Data Vault → Master Users.';
    if (httpStatus === 429) return 'Too many attempts. Wait a minute and try again.';
    return msg || ('Sign-in failed (' + httpStatus + ').');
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
    if (!p || !p.access_token || !p.user) throw new Error('Sign-in did not return a session.');
    const now = Math.floor(Date.now() / 1000);
    return {
      access_token: p.access_token,
      refresh_token: p.refresh_token || '',
      expires_at: Number(p.expires_at) || (now + (Number(p.expires_in) || 3600)),
      user: { id: p.user.id, email: String(p.user.email || '').trim().toLowerCase() }
    };
  }

  /* Ask the database whether this email is on the master list. The select policy on
     tts95_masters lets a signed-in account read only its own row, so a removed
     account gets an empty result. */
  async function isMasterAccount(email, token) {
    const em = cleanEmail(email);
    if (!EMAIL_RE.test(em) || !token) return false;
    let res;
    try {
      res = await fetch(url + '/rest/v1/' + masterTable + '?select=email&email=eq.' + encodeURIComponent(em), {
        headers: { apikey: key, Authorization: 'Bearer ' + token }, cache: 'no-store'
      });
    } catch (e) { throw networkError(); }
    if (res.status === 401) throw authError('Your session ended. Sign in again.');
    if (!res.ok) throw new Error('Could not check master access. Try again.');
    const rows = await res.json().catch(() => []);
    return Array.isArray(rows) && rows.some(r => cleanEmail(r && r.email) === em);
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
        if (other && other.access_token && other.refresh_token && other.refresh_token !== usedToken) {
          session = other;
          return session;
        }
        throw authError('Your session ended. Sign in again.');
      }
      throw err;
    }
    const next = sessionFromPayload(p);
    const ok = await isMasterAccount(next.user.email, next.access_token);
    if (!ok) {
      clearSession();
      status = CONFIGURED ? 'signed-out' : 'off';
      throw authError(NOT_MASTER);
    }
    writeSession(next);
    rememberEmail(next.user.email);
    emit();
    return next;
  }
  async function ensureSession() {
    if (!session) throw authError('Sign in to open the tracker.');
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
      const code = payload && typeof payload === 'object' ? (payload.code || '') : '';
      if (res.status === 401 || res.status === 403) {
        if (/jwt|token|expired/i.test(detail)) { clearSession(); status = 'signed-out'; message = 'Your session ended. Sign in again.'; emit(); throw authError(message); }
        const denied = new Error('This account cannot open the tracker. Ask a master user to check your access in Data Vault → Master Users.' + (detail ? ' (' + detail + ')' : ''));
        denied.accessDenied = true;
        throw denied;
      }
      if (res.status === 404 || /relation .* does not exist|schema cache/i.test(detail)) {
        throw new Error('The tracker backend is not ready. Run supabase/schema.sql in the SQL Editor.' + (detail ? ' (' + detail + ')' : ''));
      }
      if (res.status === 409 || code === '23505') {
        const dup = new Error('That email is already a master user.');
        dup.code = 'duplicate';
        throw dup;
      }
      throw new Error(detail || ('Request failed (' + res.status + ').'));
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
  /* Close the open tab's access when the account is removed from the master list or its session ends. */
  function lockOut(text) {
    clearTimeout(timer); timer = null;
    clearSession();
    lastPushedAt = null; lastPulledAt = null; baseData = null;
    status = CONFIGURED ? 'signed-out' : 'off';
    message = text || NOT_MASTER;
    emit();
    return authError(message);
  }
  function requireConfig() {
    if (!CONFIGURED) { const e = new Error('The backend is not configured.'); e.name = 'NotConfiguredError'; throw e; }
  }
  function redirectTarget() {
    if (typeof location === 'undefined' || location.protocol === 'file:') return 'https://thrive-to-strive-95.vercel.app/';
    return location.origin + location.pathname;
  }

  /* ---------- AUTH ---------- */
  async function restoreSession() {
    if (!CONFIGURED) { status = 'off'; return { signedIn: false, error: 'The backend is not configured. Add the project URL and publishable key in assets/js/config.js.' }; }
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
        const email = cleanEmail(user && user.email);
        if (!user || !user.id || !email) throw new Error('Sign-in did not return an account for this link.');
        const ok = await isMasterAccount(email, cand.access_token);
        if (!ok) {
          await logoutToken(cand.access_token);
          throw new Error(NOT_MASTER);
        }
        const s = Object.assign({}, cand, { user: { id: user.id, email } });
        writeSession(s); rememberEmail(email);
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
      try {
        const s = await ensureSession();
        let ok = true;
        try { ok = await isMasterAccount(s.user && s.user.email, s.access_token); }
        catch (e) { if (e && e.name === 'AuthError') throw e; ok = true; /* offline: enterApp shows the retry screen */ }
        if (!ok) {
          clearSession(); status = 'signed-out'; message = NOT_MASTER; emit();
          return { signedIn: false, error: NOT_MASTER };
        }
        rememberEmail(s.user && s.user.email);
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
    const em = cleanEmail(email);
    if (!EMAIL_RE.test(em)) throw new Error('Enter your email address.');
    if (!password) throw new Error('Enter your password, or choose Email me a sign-in link.');
    status = 'loading'; message = ''; emit();
    try {
      const p = await authRequest('token?grant_type=password', { body: { email: em, password: String(password) } });
      const s = sessionFromPayload(p);
      const ok = await isMasterAccount(s.user.email, s.access_token);
      if (!ok) { await logoutToken(s.access_token); throw new Error(NOT_MASTER); }
      writeSession(s);
      rememberEmail(s.user.email);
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
    const em = cleanEmail(email) || lastEmail || ownerEmail;
    if (!EMAIL_RE.test(em)) throw new Error('Enter your email address first.');
    await authRequest('otp?redirect_to=' + encodeURIComponent(redirectTarget()), { body: { email: em, create_user: false } });
    return em;
  }

  async function sendRecovery(email) {
    requireConfig();
    const em = cleanEmail(email) || lastEmail || ownerEmail;
    if (!EMAIL_RE.test(em)) throw new Error('Enter your email address first.');
    await authRequest('recover?redirect_to=' + encodeURIComponent(redirectTarget()), { body: { email: em } });
    return em;
  }

  async function updatePassword(password) {
    requireConfig();
    const pass = String(password || '');
    if (pass.length < 8) throw new Error('Use at least 8 characters for your password.');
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
    lastPushedAt = null; lastPulledAt = null; baseData = null;
    recoveryMode = false; message = '';
    status = CONFIGURED ? 'signed-out' : 'off';
    emit();
  }

  /* ---------- MASTER USERS ---------- */
  async function listMasters() {
    requireConfig();
    const rows = await rest(`${masterTable}?select=email,role,created_at&order=created_at.asc`);
    return Array.isArray(rows) ? rows : [];
  }

  async function addMaster(email) {
    requireConfig();
    const em = cleanEmail(email);
    if (!EMAIL_RE.test(em)) throw new Error('Enter a valid email address.');
    let rows;
    try {
      rows = await rest(masterTable, {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: { email: em, role: 'master' }
      });
    } catch (err) {
      if (err && err.code === 'duplicate') throw new Error('That email is already a master user.');
      throw err;
    }
    return Array.isArray(rows) && rows.length ? rows[0] : { email: em, role: 'master' };
  }

  async function removeMaster(email) {
    requireConfig();
    const em = cleanEmail(email);
    if (!EMAIL_RE.test(em)) throw new Error('Enter a valid email address.');
    if (em === ownerEmail) throw new Error('The owner account cannot be removed.');
    const rows = await rest(`${masterTable}?email=eq.${encodeURIComponent(em)}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' }
    });
    if (!Array.isArray(rows) || !rows.length) throw new Error('That master user cannot be removed.');
    return true;
  }

  /* Ask the admin function to send a sign-in link (invite for a new account, magic
     link for an existing one). The service key stays on the server side. */
  async function sendMasterInvite(email, retried) {
    requireConfig();
    const em = cleanEmail(email);
    if (!EMAIL_RE.test(em)) throw new Error('Enter a valid email address.');
    const s = await ensureSession();
    let res;
    try {
      res = await fetch(url + '/functions/v1/tts95-admin', {
        method: 'POST',
        headers: { apikey: key, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: em, redirectTo: redirectTarget() }),
        cache: 'no-store'
      });
    } catch (e) { throw networkError(); }
    if (res.status === 401 && !retried) {
      try { await refreshSession(); }
      catch (err) {
        if (err && err.name === 'AuthError') { clearSession(); status = 'signed-out'; message = err.message; emit(); }
        throw err;
      }
      return sendMasterInvite(em, true);
    }
    const text = await res.text();
    let payload = null;
    if (text) { try { payload = JSON.parse(text); } catch (e) { payload = null; } }
    if (!res.ok) {
      if (res.status === 401) { clearSession(); status = 'signed-out'; message = 'Your session ended. Sign in again.'; emit(); throw authError(message); }
      throw new Error((payload && payload.error) || 'Could not send the sign-in email. Try again in a moment.');
    }
    return payload || { ok: true };
  }

  /* ---------- CLOUD DATA ---------- */
  async function fetchState() {
    requireConfig();
    status = 'loading'; message = ''; emit();
    try {
      const rows = await rest(`${table}?id=eq.${encodeURIComponent(stateId)}&select=data,updated_at&limit=1`);
      status = 'ready'; message = ''; emit();
      if (!Array.isArray(rows) || !rows.length) { baseData = null; return null; }
      lastPulledAt = rows[0].updated_at || new Date().toISOString();
      baseData = cloneData(rows[0].data);
      return { data: rows[0].data, updatedAt: rows[0].updated_at || null };
    } catch (err) { fail(err, 'Could not load the tracker.'); throw err; }
  }

  function cloneData(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function sameJSON(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  /* Three-way merge of one id-keyed list. base = list at this device's last sync, remote = what
     another master saved, local = this device now. Local edits win a tie. A delete on either
     side removes the item, unless the other side edited that item after the base. */
  function mergeCollection(base, remote, local) {
    const bMap = new Map((base || []).filter(x => x && x.id).map(x => [x.id, x]));
    const rMap = new Map((remote || []).filter(x => x && x.id).map(x => [x.id, x]));
    const lMap = new Map((local || []).filter(x => x && x.id).map(x => [x.id, x]));
    const out = [];
    (remote || []).forEach(r => {
      if (!r || !r.id) return;
      const b = bMap.get(r.id), l = lMap.get(r.id);
      if (!l) { if (!b) out.push(r); return; }
      if (!b) { out.push(l); return; }
      out.push(!sameJSON(l, b) ? l : r);
    });
    (local || []).forEach(l => {
      if (!l || !l.id || rMap.has(l.id)) return;
      const b = bMap.get(l.id);
      if (!b || !sameJSON(l, b)) out.push(l);
    });
    return out;
  }
  function mergeStates(base, remote, local) {
    const out = cloneData(local) || {};
    const b = base || {}, r = remote || {};
    const bs = b.settings, rs = r.settings, ls = out.settings;
    if (rs && (!ls || (bs && sameJSON(ls, bs) && !sameJSON(rs, bs)))) out.settings = cloneData(rs);
    out.employees = mergeCollection(b.employees, r.employees, out.employees);
    out.wins = mergeCollection(b.wins, r.wins, out.wins);
    const act = mergeCollection(b.activity, r.activity, out.activity);
    act.sort((x, y) => String(y.ts || '').localeCompare(String(x.ts || '')));
    out.activity = act.slice(0, 220);
    out.version = out.version || r.version || 3;
    return out;
  }

  async function push() {
    requireConfig();
    clearTimeout(timer); timer = null;
    status = 'saving'; message = ''; emit();
    try {
      const now = new Date().toISOString();
      let outgoing = Store.exportObject();
      let merged = false;
      /* Look at the row first. If another master saved after this device's last sync,
         merge both copies by id instead of overwriting their changes. */
      const current = await rest(`${table}?id=eq.${encodeURIComponent(stateId)}&select=data,updated_at&limit=1`);
      const remote = Array.isArray(current) && current.length && current[0].data ? current[0] : null;
      if (remote && String(remote.updated_at || '') !== String(lastPulledAt || '')) {
        const localEmpty = (!outgoing.employees || !outgoing.employees.length) && (!outgoing.wins || !outgoing.wins.length);
        if (!baseData && localEmpty) {
          outgoing = Store.validateImport(remote.data);
        } else {
          outgoing = Store.validateImport(mergeStates(baseData, remote.data, outgoing));
        }
        merged = true;
      }
      const rows = await rest(`${table}?on_conflict=id&select=updated_at`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: { id: stateId, data: outgoing }
      });
      const savedAt = Array.isArray(rows) && rows[0] && rows[0].updated_at ? rows[0].updated_at : now;
      if (merged) {
        Store.replaceAll(outgoing, 'cloud-load');
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tts:tracker-merged'));
      }
      baseData = cloneData(Store.exportObject());
      lastPushedAt = now; lastPulledAt = savedAt; status = 'synced'; message = ''; emit();
      return { ok: true, at: now, merged };
    } catch (err) {
      if (err && err.accessDenied) throw lockOut(NOT_MASTER);
      const saveErr = (err && /Could not reach|Failed to fetch|NetworkError|network/i.test(err.message || ''))
        ? new Error('Check your internet connection. The next change will try again.')
        : err;
      fail(saveErr, 'Could not save. The next change will try again.');
      throw saveErr;
    }
  }

  /* Quiet check for changes saved by another master user on another device.
     Returns { updated: false } when this device already has the newest copy. */
  async function checkForNewerState() {
    requireConfig();
    const s = await ensureSession();
    async function stillMaster() {
      let ok = true;
      try { ok = await isMasterAccount(s.user && s.user.email, s.access_token); }
      catch (e) {
        if (e && e.name === 'AuthError') throw lockOut('Your session ended. Sign in again.');
        throw e; /* offline: keep the session and try again later */
      }
      if (!ok) throw lockOut(NOT_MASTER);
    }
    let res;
    try {
      res = await fetch(url + '/rest/v1/' + table + '?id=eq.' + encodeURIComponent(stateId) + '&select=updated_at&limit=1', {
        headers: { apikey: key, Authorization: 'Bearer ' + s.access_token, Accept: 'application/json' }, cache: 'no-store'
      });
    } catch (e) { throw networkError(); }
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) await stillMaster();
      return { updated: false };
    }
    const rows = await res.json().catch(() => []);
    const remoteAt = Array.isArray(rows) && rows[0] ? rows[0].updated_at : null;
    if (!remoteAt) {
      /* No visible tracker row: the row is missing, or this account was removed from the master list. */
      await stillMaster();
      return { updated: false };
    }
    if (lastPulledAt && (String(remoteAt) === String(lastPulledAt) || new Date(remoteAt).getTime() < new Date(lastPulledAt).getTime())) return { updated: false };
    const row = await fetchState();
    if (!row || !row.data) return { updated: false };
    return { updated: true, data: row.data };
  }

  /* ---------- QR SUBMISSIONS ----------
     The public form can only INSERT rows (status 'new'). Master users can read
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
    timer = setTimeout(() => { timer = null; push().catch(() => { /* the error notice is shown by the app shell */ }); }, typeof delay === 'number' ? delay : 700);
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
          session = null; lastPushedAt = null; lastPulledAt = null; baseData = null;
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
    listMasters, addMaster, removeMaster, sendMasterInvite,
    fetchState, push, checkForNewerState, schedulePush, fetchNewSubmissions, markSubmissionImported
  };
})();
