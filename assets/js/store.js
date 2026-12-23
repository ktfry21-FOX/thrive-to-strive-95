/* Thrive To Strive 95 — domain model, scoring and calculations.
   Tracker data is stored in Supabase (see cloud-sync.js). Nothing is saved in this browser. */
const SEASON = 2026;
function localISODate(d) {
  const dt = d || new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
const TODAY_ISO = localISODate();

const CATEGORY_ORDER = ['ot', 'ftw', 'mos', 'moc', 'rzc'];
const CATEGORIES = {
  ot: {
    id: 'ot', name: 'Overtime Days', short: 'OT Days', unit: 'days', unitOne: 'day', unitShort: 'd',
    step: 1, decimals: 0, defaultQty: 1,
    color: '#22e4ff', rgb: '34,228,255', icon: 'clock', weight: 18,
    desc: 'Every day of overtime worked to protect the shift, cover gaps, and finish the job.'
  },
  ftw: {
    id: 'ftw', name: 'Flow-to-Work', short: 'FTW', unit: 'flows', unitOne: 'flow', unitShort: 'flows',
    step: 1, decimals: 0, defaultQty: 1,
    color: '#ffb31f', rgb: '255,179,31', icon: 'flow', weight: 24,
    desc: 'Every time you flow to work and keep product moving from inbound to outbound without delay.'
  },
  mos: {
    id: 'mos', name: 'Work Orders Submitted', short: 'WO Submitted', unit: 'orders', unitOne: 'order', unitShort: 'ord',
    step: 1, decimals: 0, defaultQty: 5,
    color: '#ff7a2f', rgb: '255,122,47', icon: 'clipboardPlus', weight: 18,
    desc: 'Work orders raised for faults, wear, or preventive care. Each work order submitted earns points.'
  },
  moc: {
    id: 'moc', name: 'Maintenance Orders Completed', short: 'MO Completed', unit: 'orders', unitOne: 'order', unitShort: 'ord',
    step: 1, decimals: 0, defaultQty: 3,
    color: '#3f8cff', rgb: '63,140,255', icon: 'clipboardCheck', weight: 22,
    desc: 'Maintenance orders closed out and equipment returned to service.'
  },
  rzc: {
    id: 'rzc', name: 'RedZone Comments', short: 'RZ Comments', unit: 'comments', unitOne: 'comment', unitShort: 'cmts',
    step: 1, decimals: 0, defaultQty: 100,
    color: '#dbe7f5', rgb: '219,231,245', icon: 'message', weight: 18,
    desc: 'Coaching, recognition, and safety notes logged in RedZone. Every comment earns points.'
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
const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const SEASON_PERIOD_ORDER = ['ytd', 'q4', 'all'];
const MONTH_PERIOD_ORDER = MONTH_KEYS.slice();

function monthEndISO(monthNum) {
  const last = new Date(SEASON, monthNum, 0).getDate();
  return `${SEASON}-${String(monthNum).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

/* Periods: whole-season ranges plus each calendar month of 2026.
   Every target is the yearly target scaled by time: Q4 = 3/12, a month = 1/12. */
const PERIODS = {
  ytd: { id: 'ytd', kind: 'range', label: 'YTD 2026', short: 'YTD', start: '2026-01-01', end: '2026-12-31', activeMonths: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], targetFactor: 1 },
  q4: { id: 'q4', kind: 'range', label: 'Q4 2026', short: 'Q4', start: '2026-10-01', end: '2026-12-31', activeMonths: [9, 10, 11], targetFactor: 0.25 },
  all: { id: 'all', kind: 'range', label: 'All Time', short: 'All', start: '0000-01-01', end: '9999-12-31', activeMonths: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], targetFactor: 1 }
};
MONTH_KEYS.forEach((key, i) => {
  const m = i + 1;
  PERIODS[key] = {
    id: key, kind: 'month',
    label: `${MONTH_NAMES[i]} ${SEASON}`, short: MONTH_LABELS[i],
    start: `${SEASON}-${String(m).padStart(2, '0')}-01`, end: monthEndISO(m),
    activeMonths: [i], targetFactor: 1 / 12
  };
});
/* Own keys only, so values like "constructor" never pass as a period. */
function hasPeriod(periodId) { return typeof periodId === 'string' && Object.prototype.hasOwnProperty.call(PERIODS, periodId); }
/* The current month key, or null when the clock is outside the 2026 season. */
function currentMonthPeriodId() {
  const d = new Date();
  return d.getFullYear() === SEASON ? MONTH_KEYS[d.getMonth()] : null;
}

/* Annual targets (in each metric's own unit) and points per unit.
   Both are editable in Data Vault → Category Values & Targets. */
const DEFAULT_TARGETS = { ot: 880, ftw: 1200, mos: 2350, moc: 1300, rzc: 10200 };
const DEFAULT_RATES = { ot: 10, ftw: 10, mos: 5, moc: 10, rzc: 1 };

/* ---------- small utilities ---------- */
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function sum(arr, pick) { return arr.reduce((a, x) => a + (pick ? pick(x) : x), 0); }

/* Points per unit come from Store.state.settings.rates (defaults: overtime day 10 ·
   flow-to-work 10 · work order submitted 5 · maintenance order completed 10 · RedZone comment 1). */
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
    meta: { app: 'Thrive To Strive 95', building: '1195', season: SEASON, createdAt: now, updatedAt: now },
    settings: { targets: Object.assign({}, DEFAULT_TARGETS), rates: Object.assign({}, DEFAULT_RATES) },
    employees: [],
    wins: [],
    activity: [{
      id: 'a-' + Date.now().toString(36) + '-init', type: 'system',
      text: 'Season 2026 cloud workspace created for Building 1195', ts: now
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
  data.meta = Object.assign({ app: 'Thrive To Strive 95', building: '1195', season: SEASON, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, data.meta || {});
  data.meta.app = 'Thrive To Strive 95';
  data.meta.building = '1195';
  data.meta.season = SEASON;
  data.settings = Object.assign({ targets: {}, rates: {} }, data.settings || {});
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
 * 12-month series for charts. Period is ignored so the chart always shows the full season;
 * pages dim months that sit outside the selected period.
 */
function monthlySeries(scope) {
  const s = Object.assign({ category: 'all', shift: 'all', role: 'all' }, scope || {});
  const emps = empIndex();
  const rows = MONTH_LABELS.map((label, m) => ({
    m, label, key: MONTH_KEYS[m], name: MONTH_NAMES[m], value: 0, points: 0, wins: 0,
    metrics: emptyMetrics()
  }));
  Store.state.wins.forEach(w => {
    if (w.status !== 'approved') return;
    const e = emps[w.employeeId];
    if (!e) return;
    if (s.category !== 'all' && w.categoryId !== s.category) return;
    if (s.shift !== 'all' && String(e.shift) !== String(s.shift)) return;
    if (s.role !== 'all' && e.role !== s.role) return;
    if (!w.date.startsWith(SEASON + '-')) return;
    const m = Number(w.date.slice(5, 7)) - 1;
    const row = rows[m];
    if (!row) return;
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
