/* Thrive To Strive 95 — domain model, scoring and calculations.
   Tracker data is stored in Supabase (see cloud-sync.js). Nothing is saved in this browser. */
function localISODate(d) {
  const dt = d || new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
const TODAY_ISO = localISODate();

const CATEGORY_ORDER = ['ot', 'ftw', 'mos', 'moc', 'rzc', 'ctp'];
const CATEGORIES = {
  ot: {
    id: 'ot', name: 'Overtime / Doubletime', short: 'OT Hours', unit: 'hours', unitOne: 'hour', unitShort: 'hrs',
    step: 0.01, decimals: 2, defaultQty: 1,
    color: '#22e4ff', rgb: '34,228,255', icon: 'clock', weight: 18,
    desc: 'Every overtime or doubletime hour worked to protect the shift, cover gaps, and finish the job.'
  },
  ftw: {
    id: 'ftw', name: 'Flow-to-Work', short: 'FTW', unit: 'flows', unitOne: 'flow', unitShort: 'flows',
    step: 1, decimals: 0, defaultQty: 1,
    color: '#ffb31f', rgb: '255,179,31', icon: 'flow', weight: 24,
    desc: 'Every time you flow to work and keep product moving from inbound to outbound without delay.'
  },
  mos: {
    id: 'mos', name: 'Safety WO Input', short: 'WO Input', unit: 'orders', unitOne: 'order', unitShort: 'ord',
    step: 1, decimals: 0, defaultQty: 5,
    color: '#ff7a2f', rgb: '255,122,47', icon: 'clipboardPlus', weight: 18,
    desc: 'Safety work orders entered for faults, wear, or preventive care. Each safety WO input earns points.'
  },
  moc: {
    id: 'moc', name: 'Safety WO Completed', short: 'WO Completed', unit: 'orders', unitOne: 'order', unitShort: 'ord',
    step: 1, decimals: 0, defaultQty: 3,
    color: '#3f8cff', rgb: '63,140,255', icon: 'clipboardCheck', weight: 22,
    desc: 'Safety work orders closed out and equipment returned to service. Each safety WO completed earns points.'
  },
  rzc: {
    id: 'rzc', name: 'RedZone Comments', short: 'RZ Comments', unit: 'comments', unitOne: 'comment', unitShort: 'cmts',
    step: 1, decimals: 0, defaultQty: 100,
    color: '#dbe7f5', rgb: '219,231,245', icon: 'message', weight: 18,
    desc: 'Coaching, recognition, and safety notes logged in RedZone. Every comment earns points.'
  },
  ctp: {
    id: 'ctp', name: 'Call to Play', short: 'Call to Play', unit: 'calls', unitOne: 'call', unitShort: 'calls',
    step: 1, decimals: 0, defaultQty: 1,
    color: '#c084fc', rgb: '192,132,252', icon: 'radio', weight: 18,
    desc: 'Calls to Play for Team Leads: each time a Team Lead calls the play to keep the crew moving. Every call earns points.'
  }
};

const ROLE_ORDER = ['Technician', 'Tech Specialist', 'Team Lead', 'Designate'];
const ROLES = {
  'Technician': { id: 'Technician', short: 'TECH', color: '#dbe7f5', rgb: '219,231,245', icon: 'wrench', desc: 'Front-line problem solvers who keep work flowing.' },
  'Tech Specialist': { id: 'Tech Specialist', short: 'SPEC', color: '#22e4ff', rgb: '34,228,255', icon: 'cpu', desc: 'Technical depth for troubleshooting, maintenance, and standards.' },
  'Team Lead': { id: 'Team Lead', short: 'LEAD', color: '#ffb31f', rgb: '255,179,31', icon: 'crown', desc: 'Sets the pace, coaches the crew, and owns the shift result.' },
  'Designate': { id: 'Designate', short: 'DESIG', color: '#ff7a2f', rgb: '255,122,47', icon: 'shield', desc: 'Shift leadership backup and standard-work owner.' }
};

const SHIFT_META = {
  1: { id: 1, label: 'Shift 1', short: 'S1', color: '#ffb31f', rgb: '255,179,31', tag: 'First crew on the floor' },
  2: { id: 2, label: 'Shift 2', short: 'S2', color: '#22e4ff', rgb: '34,228,255', tag: 'The daytime surge' },
  3: { id: 3, label: 'Shift 3', short: 'S3', color: '#ff7a2f', rgb: '255,122,47', tag: 'Night-line precision' },
  4: { id: 4, label: 'Shift 4', short: 'S4', color: '#dbe7f5', rgb: '219,231,245', tag: 'The closing kick' }
};

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Tracking window. The owner sets it in Data Vault → Tracking Period and can add one
   month at a time after the last month ends. Default: December 2026 → December 2027. */
const DEFAULT_PERIOD = { start: '2026-12', end: '2027-12' };
const MIN_PERIOD_YM = '2020-01';
const MAX_PERIOD_YM = '2099-12';
const MAX_PERIOD_MONTHS = 60;

function ymIndex(ym) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(ym || ''));
  if (!m) return NaN;
  return Number(m[1]) * 12 + (Number(m[2]) - 1);
}
function ymFromIndex(i) {
  const year = Math.floor(i / 12);
  const month = (i % 12) + 1;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}
function addMonthsYM(ym, delta) { return ymFromIndex(ymIndex(ym) + delta); }
function monthMetaFromYM(ym) {
  const idx = ymIndex(ym);
  const year = Math.floor(idx / 12);
  const monthNum = (idx % 12) + 1;
  const m = monthNum - 1;
  return {
    ym, key: ym, year, monthNum, m,
    label: MONTH_LABELS[m], name: MONTH_NAMES[m],
    full: `${MONTH_NAMES[m]} ${year}`, shortFull: `${MONTH_LABELS[m]} ${year}`
  };
}
/* Any window is clamped to the allowed years and to MAX_PERIOD_MONTHS months. */
function sanitizePeriod(raw) {
  const minI = ymIndex(MIN_PERIOD_YM), maxI = ymIndex(MAX_PERIOD_YM);
  let si = raw && typeof raw === 'object' ? ymIndex(raw.start) : NaN;
  let ei = raw && typeof raw === 'object' ? ymIndex(raw.end) : NaN;
  if (!Number.isFinite(si) || si < minI || si > maxI) si = ymIndex(DEFAULT_PERIOD.start);
  if (!Number.isFinite(ei) || ei < minI || ei > maxI) ei = ymIndex(DEFAULT_PERIOD.end);
  if (ei < si) ei = si;
  if (ei - si + 1 > MAX_PERIOD_MONTHS) ei = si + MAX_PERIOD_MONTHS - 1;
  return { start: ymFromIndex(si), end: ymFromIndex(ei) };
}
function lastDayOfMonth(ym) {
  const idx = ymIndex(ym);
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  const last = new Date(year, month, 0).getDate();
  return `${ym}-${String(last).padStart(2, '0')}`;
}
function monthRangeLabel(range) {
  const r = sanitizePeriod(range);
  const a = monthMetaFromYM(r.start), b = monthMetaFromYM(r.end);
  return r.start === r.end ? a.shortFull : `${a.shortFull} – ${b.shortFull}`;
}
function monthRangeLongLabel(range) {
  const r = sanitizePeriod(range);
  const a = monthMetaFromYM(r.start), b = monthMetaFromYM(r.end);
  return r.start === r.end ? a.full : `${a.full} – ${b.full}`;
}
function periodMonthCount(range) {
  const r = sanitizePeriod(range);
  return ymIndex(r.end) - ymIndex(r.start) + 1;
}

/* PERIODS is rebuilt from the tracking window whenever tracker data changes.
   'ytd' is the Full Season range (kept as the id for saved views), 'all' is All Time,
   and every month in the window uses its own id: 'YYYY-MM' (for example '2026-12').
   Every target is the yearly target scaled by time: a month = 1/12, Full Season = months/12. */
const PERIODS = {};
let PERIOD_MONTHS = [];
let PERIOD_MONTH_INDEX = new Map();
let SEASON_PERIOD_ORDER = ['ytd', 'all'];
let MONTH_PERIOD_ORDER = [];

function rebuildPeriods(range) {
  const r = sanitizePeriod(range || activePeriodRange());
  const si = ymIndex(r.start), ei = ymIndex(r.end);
  PERIOD_MONTHS = [];
  for (let i = si; i <= ei; i++) PERIOD_MONTHS.push(monthMetaFromYM(ymFromIndex(i)));
  PERIOD_MONTH_INDEX = new Map(PERIOD_MONTHS.map((pm, i) => [pm.ym, i]));
  Object.keys(PERIODS).forEach(k => delete PERIODS[k]);
  const allIdx = PERIOD_MONTHS.map((_, i) => i);
  const n = PERIOD_MONTHS.length;
  PERIODS.ytd = {
    id: 'ytd', kind: 'range', label: 'Full Season', short: 'Season',
    start: `${r.start}-01`, end: lastDayOfMonth(r.end),
    activeMonths: allIdx, targetFactor: n / 12, monthCount: n, rangeLabel: monthRangeLabel(r)
  };
  PERIOD_MONTHS.forEach((pm, i) => {
    PERIODS[pm.ym] = {
      id: pm.ym, kind: 'month', label: pm.full, short: pm.label,
      start: `${pm.ym}-01`, end: lastDayOfMonth(pm.ym),
      activeMonths: [i], targetFactor: 1 / 12,
      ym: pm.ym, year: pm.year, monthNum: pm.monthNum
    };
  });
  PERIODS.all = {
    id: 'all', kind: 'range', label: 'All Time', short: 'All',
    start: '0000-01-01', end: '9999-12-31',
    activeMonths: allIdx, targetFactor: 1, monthCount: n
  };
  SEASON_PERIOD_ORDER = ['ytd', 'all'];
  MONTH_PERIOD_ORDER = PERIOD_MONTHS.map(pm => pm.ym);
}
function activePeriodRange() {
  return sanitizePeriod(Store && Store.state && Store.state.settings ? Store.state.settings.period : null);
}
function seasonRangeLabel() { return monthRangeLabel(activePeriodRange()); }
function seasonRangeLongLabel() { return monthRangeLongLabel(activePeriodRange()); }
function seasonStartISO() { return `${activePeriodRange().start}-01`; }
function seasonEndISO() { return lastDayOfMonth(activePeriodRange().end); }
/* Own keys only, so values like "constructor" never pass as a period. */
function hasPeriod(periodId) { return typeof periodId === 'string' && Object.prototype.hasOwnProperty.call(PERIODS, periodId); }
/* The current month id ('YYYY-MM'), or null when the clock is outside the tracking window. */
function currentMonthPeriodId() {
  const d = new Date();
  const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  return PERIOD_MONTH_INDEX.has(ym) ? ym : null;
}

/* Annual targets (in each metric's own unit) and points per unit.
   Both are editable in Data Vault → Category Values & Targets. */
const DEFAULT_TARGETS = { ot: 880, ftw: 1200, mos: 2350, moc: 1300, rzc: 10200, ctp: 240 };
const DEFAULT_RATES = { ot: 2, ftw: 100, mos: 10, moc: 50, rzc: 10, ctp: 20 };

/* ---------- small utilities ---------- */
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function sum(arr, pick) { return arr.reduce((a, x) => a + (pick ? pick(x) : x), 0); }

/* Points per unit come from Store.state.settings.rates (defaults: overtime hour 2 ·
   flow-to-work 100 · safety WO input 10 · safety WO completed 50 · RedZone comment 10 ·
   Call to Play 20). */
function getRate(categoryId) {
  if (!CATEGORIES[categoryId]) return 0;
  const rates = Store.state.settings && Store.state.settings.rates ? Store.state.settings.rates : null;
  const r = rates ? Number(rates[categoryId]) : NaN;
  return Number.isFinite(r) && r > 0 ? Math.round(r) : DEFAULT_RATES[categoryId];
}
function calcPoints(categoryId, value) {
  if (!CATEGORIES[categoryId]) return 0;
  return Math.round(Number(value) * getRate(categoryId));
}
/* fmtInt lives in app.js; fall back to a plain number on pages without it (submit.html). */
function rateNum(n) { return typeof fmtInt === 'function' ? fmtInt(n) : String(n); }
function rateLabel(categoryId) {
  const cat = CATEGORIES[categoryId];
  if (!cat) return '';
  const rate = getRate(categoryId);
  if (categoryId === 'rzc') return `100 comments = ${rateNum(rate * 100)} pts`;
  return `${rate} ${rate === 1 ? 'pt' : 'pts'} / ${cat.unitOne}`;
}
function rateHelp(categoryId) {
  const cat = CATEGORIES[categoryId];
  if (!cat) return '';
  const rate = getRate(categoryId);
  const pts = rate === 1 ? '1 Strive Point' : rateNum(rate) + ' Strive Points';
  if (categoryId === 'rzc') return `Each RedZone comment adds ${pts}.`;
  if (categoryId === 'ot') return `Each ${cat.unitOne} adds ${pts}. Points round to the nearest whole point.`;
  return `Each ${cat.unitOne} adds ${pts}.`;
}
function countLabel(categoryId) {
  const cat = CATEGORIES[categoryId];
  if (!cat) return '';
  const rate = getRate(categoryId);
  if (categoryId === 'rzc') return `100 comments = ${rateNum(rate * 100)} pts (${rate} per comment)`;
  return `${cat.name} × ${rate}`;
}

function normalizeValue(categoryId, value) {
  const cat = CATEGORIES[categoryId];
  if (!cat) return Number(value) || 0;
  const factor = cat.decimals === 0 ? 1 : Math.pow(10, cat.decimals);
  return Math.round(Number(value) * factor) / factor;
}

/* ---------- empty workspace (fresh roster, no names) ---------- */
function makeEmptyData() {
  const now = new Date().toISOString();
  return {
    version: 3,
    meta: { app: 'Thrive To Strive 95', building: '1195', season: Number(DEFAULT_PERIOD.start.slice(0, 4)), createdAt: now, updatedAt: now },
    settings: { targets: Object.assign({}, DEFAULT_TARGETS), rates: Object.assign({}, DEFAULT_RATES), period: Object.assign({}, DEFAULT_PERIOD) },
    employees: [],
    wins: [],
    activity: [{
      id: 'a-' + Date.now().toString(36) + '-init', type: 'system',
      text: 'Tracker created for Building 1195', ts: now
    }]
  };
}

/* ---------- data validation / normalization ---------- */
function emptyMetrics() {
  const m = {};
  CATEGORY_ORDER.forEach(id => { m[id] = { value: 0, points: 0, wins: 0 }; });
  return m;
}

function normalizeData(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('The backup file is empty or unreadable.');
  if (!Array.isArray(raw.employees) || !Array.isArray(raw.wins)) {
    throw new Error('This file is not a Thrive To Strive 95 backup. People and wins are missing.');
  }
  const legacyApp = raw.meta && /AURUM/i.test(String(raw.meta.app || ''));
  if (raw.version === 2 || legacyApp) {
    throw new Error('This backup is from AURUM 1195. It uses old scoring units (hours and comments). Start fresh with Thrive To Strive 95 data.');
  }
  const data = JSON.parse(JSON.stringify(raw));
  data.version = 3;
  data.meta = Object.assign({ app: 'Thrive To Strive 95', building: '1195', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, data.meta || {});
  data.meta.app = 'Thrive To Strive 95';
  data.meta.building = '1195';
  data.settings = Object.assign({ targets: {}, rates: {} }, data.settings || {});
  data.settings.period = sanitizePeriod(data.settings.period);
  data.meta.season = Number(data.settings.period.start.slice(0, 4));
  data.settings.targets = Object.assign({}, DEFAULT_TARGETS, data.settings.targets || {});
  data.settings.rates = Object.assign({}, DEFAULT_RATES, data.settings.rates || {});
  CATEGORY_ORDER.forEach(id => {
    const n = Number(data.settings.targets[id]);
    data.settings.targets[id] = Number.isFinite(n) && n > 0 ? n : DEFAULT_TARGETS[id];
    const r = Number(data.settings.rates[id]);
    data.settings.rates[id] = Number.isFinite(r) && r > 0 ? clamp(Math.round(r), 1, 1000) : DEFAULT_RATES[id];
  });
  delete data.settings.autoBackup;
  const seenEmp = new Set();
  data.employees = data.employees.filter(e => e && e.id && e.name).map(e => {
    const role = ROLES[e.role] ? e.role : 'Technician';
    const shift = [1, 2, 3, 4].includes(Number(e.shift)) ? Number(e.shift) : 1;
    const clean = { id: String(e.id), name: String(e.name).slice(0, 60), role, shift };
    seenEmp.add(clean.id);
    return clean;
  });
  data.wins = data.wins.filter(w => w && w.id && CATEGORIES[w.categoryId] && seenEmp.has(w.employeeId)).map(w => {
    const value = normalizeValue(w.categoryId, Number(w.value) || 0);
    const status = ['approved', 'pending', 'rejected'].includes(w.status) ? w.status : 'pending';
    return {
      id: String(w.id), employeeId: String(w.employeeId), categoryId: w.categoryId,
      value, points: calcPoints(w.categoryId, value),
      note: String(w.note || '').slice(0, 240), date: String(w.date || TODAY_ISO).slice(0, 10), status,
      source: w.source === 'qr' ? 'qr' : 'manual',
      createdAt: w.createdAt || new Date().toISOString(), reviewedAt: w.reviewedAt || null
    };
  });
  data.activity = Array.isArray(data.activity) ? data.activity.filter(a => a && a.text).map((a, i) => ({
    id: a.id || 'a' + i + '-' + Date.now(), type: a.type || 'system', text: String(a.text).slice(0, 240),
    ts: a.ts || new Date().toISOString(), winId: a.winId || null
  })) : [];
  return data;
}

/* ---------- store ---------- */
const Store = (() => {
  let data = null;
  const listeners = new Set();

  function emit(source) {
    const detail = { source: source || 'local', at: new Date().toISOString() };
    listeners.forEach(fn => { try { fn(detail); } catch (e) { console.error(e); } });
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tts:change', { detail }));
  }

  function init() {
    if (!data) data = makeEmptyData();
    return data;
  }

  function commit(source) {
    init();
    data.meta.updatedAt = new Date().toISOString();
    rebuildPeriods(data.settings.period);
    emit(source || 'local');
  }

  function mutate(fn, source) {
    init();
    const result = fn(data);
    commit(source || 'local');
    return result;
  }

  function newId(prefix, collection) {
    let id;
    let guard = 0;
    do {
      id = `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(100 + Math.random() * 900)}`;
      guard++;
    } while (collection.some(x => x.id === id) && guard < 20);
    return id;
  }

  function exportObject() {
    init();
    return JSON.parse(JSON.stringify(data));
  }

  function replaceAll(next, source) {
    data = normalizeData(next);
    commit(source || 'replace');
    return data;
  }

  function clearAll() {
    data = makeEmptyData();
    commit('clear');
    return data;
  }

  init();
  return {
    get state() { return data; },
    init, commit, mutate, newId, exportObject, replaceAll, clearAll,
    validateImport: normalizeData,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
/* Build the first set of periods from the workspace window (Dec 2026 – Dec 2027). */
rebuildPeriods(Store.state.settings.period);

/* ---------- activity helper ---------- */
function makeActivity(type, text, meta) {
  return Object.assign({
    id: 'a-' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    type: type || 'system', text, ts: new Date().toISOString()
  }, meta || {});
}

/* ---------- selectors & analytics ---------- */
function inPeriod(date, period) {
  const p = hasPeriod(period) ? PERIODS[period] : PERIODS.ytd;
  return date >= p.start && date <= p.end;
}

function empIndex() {
  return Store.state.employees.reduce((m, e) => { m[e.id] = e; return m; }, {});
}

/* Every pending win in the tracker, whatever the board filters say. Feeds the inbox badge,
   the My Tracker inbox, and Inbox & QR, so a pending win is never hidden by a month filter. */
function pendingWins() {
  const emps = empIndex();
  return Store.state.wins.filter(w => w.status === 'pending' && emps[w.employeeId]);
}

/**
 * scope: { period, category, shift, role }
 * opts.status: 'approved' (default) | 'pending' | 'rejected' | 'all'
 */
function winScope(scope, opts) {
  const s = Object.assign({ period: 'ytd', category: 'all', shift: 'all', role: 'all' }, scope || {});
  const status = (opts && opts.status) || 'approved';
  const emps = empIndex();
  return Store.state.wins.filter(w => {
    const e = emps[w.employeeId];
    if (!e) return false;
    if (!inPeriod(w.date, s.period)) return false;
    if (s.category !== 'all' && w.categoryId !== s.category) return false;
    if (s.shift !== 'all' && String(e.shift) !== String(s.shift)) return false;
    if (s.role !== 'all' && e.role !== s.role) return false;
    if (status !== 'all' && w.status !== status) return false;
    return true;
  });
}

function summarizeWins(wins) {
  const metrics = emptyMetrics();
  let points = 0;
  wins.forEach(w => {
    points += w.points;
    if (metrics[w.categoryId]) {
      metrics[w.categoryId].value += w.value;
      metrics[w.categoryId].points += w.points;
      metrics[w.categoryId].wins += 1;
    }
  });
  return { points, wins: wins.length, metrics };
}

function scopedEmployees(scope) {
  const s = Object.assign({ shift: 'all', role: 'all' }, scope || {});
  return Store.state.employees.filter(e =>
    (s.shift === 'all' || String(e.shift) === String(s.shift)) &&
    (s.role === 'all' || e.role === s.role)
  );
}

/** Full ladder for the current filters. Every scoped employee appears, even with zero points. */
function buildLeaderboard(scope) {
  initGuard();
  const s = Object.assign({ period: 'ytd', category: 'all', shift: 'all', role: 'all' }, scope || {});
  const emps = empIndex();
  const rows = scopedEmployees(s).map(e => ({ employee: e, points: 0, wins: 0, metrics: emptyMetrics(), rank: 0 }));
  const rowMap = new Map(rows.map(r => [r.employee.id, r]));
  Store.state.wins.forEach(w => {
    if (w.status !== 'approved') return;
    if (!inPeriod(w.date, s.period)) return;
    if (s.category !== 'all' && w.categoryId !== s.category) return;
    const row = rowMap.get(w.employeeId);
    if (!row) return;
    row.points += w.points;
    row.wins += 1;
    row.metrics[w.categoryId].value += w.value;
    row.metrics[w.categoryId].points += w.points;
    row.metrics[w.categoryId].wins += 1;
  });
  rows.sort((a, b) => b.points - a.points || b.wins - a.wins || a.employee.name.localeCompare(b.employee.name));
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

function initGuard() { /* Store is initialized on script load; kept for readability. */ }

/** Per-shift totals. Score/share uses raw units when a category filter is active. */
function shiftAggregates(scope) {
  const s = Object.assign({ period: 'ytd', category: 'all', shift: 'all', role: 'all' }, scope || {});
  const base = Object.assign({}, s, { shift: 'all' });
  const wins = winScope(base, { status: 'approved' });
  const emps = empIndex();
  const byShift = { 1: [], 2: [], 3: [], 4: [] };
  wins.forEach(w => { const e = emps[w.employeeId]; if (e && byShift[e.shift]) byShift[e.shift].push(w); });
  const staff = scopedEmployees(base);
  const aggregates = [1, 2, 3, 4].map(num => {
    const meta = SHIFT_META[num];
    const sw = byShift[num];
    const totals = summarizeWins(sw);
    const score = s.category === 'all' ? totals.points : totals.metrics[s.category].value;
    const members = staff.filter(e => e.shift === num);
    const perEmp = members.map(e => ({
      employee: e,
      points: sum(sw.filter(w => w.employeeId === e.id), w => w.points),
      raw: s.category === 'all' ? 0 : sum(sw.filter(w => w.employeeId === e.id && w.categoryId === s.category), w => w.value)
    }));
    perEmp.sort((a, b) => (s.category === 'all' ? b.points - a.points : b.raw - a.raw || b.points - a.points));
    return Object.assign({}, meta, {
      points: totals.points, wins: totals.wins, metrics: totals.metrics, score, share: 0,
      members, active: new Set(sw.map(w => w.employeeId)).size,
      top: perEmp[0] || null,
      teamLead: members.find(e => e.role === 'Team Lead') || null,
      designate: members.find(e => e.role === 'Designate') || null
    });
  });
  const totalScore = sum(aggregates, a => a.score);
  aggregates.forEach(a => { a.share = totalScore > 0 ? a.score / totalScore : 0; });
  return aggregates;
}

/**
 * Month-by-month series for charts and tables: one row for each month in the tracking
 * window, in order. Period is ignored so every chart shows the full window; pages dim
 * or highlight the months that sit outside the selected period. Wins dated outside the
 * window are not in this series (they still count in All Time).
 */
function monthlySeries(scope) {
  const s = Object.assign({ category: 'all', shift: 'all', role: 'all' }, scope || {});
  const emps = empIndex();
  const rows = PERIOD_MONTHS.map((pm, i) => Object.assign({ i, value: 0, points: 0, wins: 0, metrics: emptyMetrics() }, pm));
  Store.state.wins.forEach(w => {
    if (w.status !== 'approved') return;
    const e = emps[w.employeeId];
    if (!e) return;
    if (s.category !== 'all' && w.categoryId !== s.category) return;
    if (s.shift !== 'all' && String(e.shift) !== String(s.shift)) return;
    if (s.role !== 'all' && e.role !== s.role) return;
    const idx = PERIOD_MONTH_INDEX.get(String(w.date || '').slice(0, 7));
    if (idx === undefined) return;
    const row = rows[idx];
    row.points += w.points;
    row.wins += 1;
    row.value += s.category === 'all' ? w.points : w.value;
    row.metrics[w.categoryId].value += w.value;
    row.metrics[w.categoryId].points += w.points;
  });
  return rows;
}

function getTarget(categoryId, period) {
  const p = hasPeriod(period) ? PERIODS[period] : PERIODS.ytd;
  const annual = Number(Store.state.settings.targets[categoryId]) || DEFAULT_TARGETS[categoryId] || 1;
  return annual * p.targetFactor;
}

function categoryLeaders(scope, categoryId) {
  const s = Object.assign({ period: 'ytd', category: categoryId, shift: 'all', role: 'all' }, scope || {}, { category: categoryId });
  const wins = winScope(s, { status: 'approved' });
  const totals = new Map();
  wins.forEach(w => {
    const cur = totals.get(w.employeeId) || { employeeId: w.employeeId, value: 0, points: 0, wins: 0 };
    cur.value += w.value; cur.points += w.points; cur.wins += 1;
    totals.set(w.employeeId, cur);
  });
  const emps = empIndex();
  const rows = [...totals.values()].filter(r => emps[r.employeeId]).map(r => Object.assign(r, { employee: emps[r.employeeId] }));
  rows.sort((a, b) => b.value - a.value || b.points - a.points || a.employee.name.localeCompare(b.employee.name));
  return rows;
}

function employeeSeason(employeeId) {
  const allScope = { period: 'ytd', category: 'all', shift: 'all', role: 'all' };
  const rows = buildLeaderboard(allScope);
  const row = rows.find(r => r.employee.id === employeeId) || null;
  const wins = Store.state.wins.filter(w => w.employeeId === employeeId);
  const approved = wins.filter(w => w.status === 'approved' && inPeriod(w.date, 'ytd'));
  const pending = wins.filter(w => w.status === 'pending');
  return { row, sum: summarizeWins(approved), pendingCount: pending.length, wins: wins };
}
