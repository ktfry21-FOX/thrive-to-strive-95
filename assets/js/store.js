/* Thrive To Strive 95 — domain model, seed data, local persistence and calculations */
const SEASON = 2026;
const TODAY_ISO = '2026-12-22';
const DAY_MS = 86400000;
const STORAGE_KEY = 'tts95.v3';
const FILTERS_KEY = 'tts95.filters';

const CATEGORY_ORDER = ['ot', 'ftw', 'mos', 'moc', 'rzc'];
const CATEGORIES = {
  ot: {
    id: 'ot', name: 'Overtime Days', short: 'OT Days', unit: 'days', unitOne: 'day', unitShort: 'd',
    rate: 10, step: 1, decimals: 0, defaultQty: 1, seedMin: 2, seedMax: 12,
    color: '#22e4ff', rgb: '34,228,255', icon: 'clock', weight: 18,
    desc: 'Every day of overtime worked to protect the shift, cover gaps, and finish the job.',
    rateLabel: '10 pts / day',
    rateHelp: 'Each overtime day adds 10 Strive Points.',
    countLabel: 'Overtime days × 10'
  },
  ftw: {
    id: 'ftw', name: 'Flow-to-Work', short: 'FTW', unit: 'flows', unitOne: 'flow', unitShort: 'flows',
    rate: 10, step: 1, decimals: 0, defaultQty: 1, seedMin: 2, seedMax: 11,
    color: '#ffb31f', rgb: '255,179,31', icon: 'flow', weight: 24,
    desc: 'Every time you flow to work and keep product moving from inbound to outbound without delay.',
    rateLabel: '10 pts / flow',
    rateHelp: 'Each time you flow to work adds 10 Strive Points.',
    countLabel: 'Flows to work × 10'
  },
  mos: {
    id: 'mos', name: 'Work Orders Submitted', short: 'WO Submitted', unit: 'orders', unitOne: 'order', unitShort: 'ord',
    rate: 5, step: 1, decimals: 0, defaultQty: 5, seedMin: 5, seedMax: 30,
    color: '#ff7a2f', rgb: '255,122,47', icon: 'clipboardPlus', weight: 18,
    desc: 'Work orders raised for faults, wear, or preventive care. Each work order submitted earns points.',
    rateLabel: '5 pts / order',
    rateHelp: 'Each work order submitted adds 5 Strive Points.',
    countLabel: 'Orders submitted × 5'
  },
  moc: {
    id: 'moc', name: 'Maintenance Orders Completed', short: 'MO Completed', unit: 'orders', unitOne: 'order', unitShort: 'ord',
    rate: 10, step: 1, decimals: 0, defaultQty: 3, seedMin: 3, seedMax: 14,
    color: '#3f8cff', rgb: '63,140,255', icon: 'clipboardCheck', weight: 22,
    desc: 'Maintenance orders closed out and equipment returned to service.',
    rateLabel: '10 pts / order',
    rateHelp: 'Each completed maintenance order adds 10 Strive Points.',
    countLabel: 'Orders completed × 10'
  },
  rzc: {
    id: 'rzc', name: 'RedZone Comments', short: 'RZ Comments', unit: 'comments', unitOne: 'comment', unitShort: 'cmts',
    rate: 1, step: 1, decimals: 0, defaultQty: 100, seedMin: 25, seedMax: 130,
    color: '#dbe7f5', rgb: '219,231,245', icon: 'message', weight: 18,
    desc: 'Coaching, recognition, and safety notes logged in RedZone. Every 100 comments earns 100 points.',
    rateLabel: '100 comments = 100 pts',
    rateHelp: 'Every comment adds 1 Strive Point.',
    countLabel: '100 comments = 100 pts (1 per comment)'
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

const PERIOD_ORDER = ['ytd', 'q4', 'dec', 'all'];
const PERIODS = {
  ytd: { id: 'ytd', label: 'YTD 2026', short: 'YTD', start: '2026-01-01', end: '2026-12-31', activeMonths: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], targetFactor: 1 },
  q4: { id: 'q4', label: 'Q4 2026', short: 'Q4', start: '2026-10-01', end: '2026-12-31', activeMonths: [9, 10, 11], targetFactor: 0.34 },
  dec: { id: 'dec', label: 'Dec 2026', short: 'Dec', start: '2026-12-01', end: '2026-12-31', activeMonths: [11], targetFactor: 0.12 },
  all: { id: 'all', label: 'All Time', short: 'All', start: '0000-01-01', end: '9999-12-31', activeMonths: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], targetFactor: 1 }
};

/* Annual verified targets, in each metric's own unit. Tune in Data Vault → Season Targets. */
const DEFAULT_TARGETS = { ot: 880, ftw: 1200, mos: 2350, moc: 1300, rzc: 10200 };
const STATUS_LABELS = { approved: 'Verified', pending: 'Pending', rejected: 'Returned' };

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Edit these weights or names to fit your real crew before sharing the app. */
const SEED_ROSTER = [
  ['Blake Torrance', 'Team Lead', 1, 1.45],
  ['Carter Reeves', 'Designate', 1, 1.32],
  ['Mason Elliott', 'Tech Specialist', 1, 1.22],
  ['Riley Simmons', 'Tech Specialist', 1, 1.12],
  ['Elena Vasquez', 'Technician', 1, 1.05],
  ['Marcus Chen', 'Technician', 1, 0.92],
  ['Aisha Bello', 'Technician', 1, 0.86],
  ['Logan Hayes', 'Team Lead', 2, 1.38],
  ['Maya Sterling', 'Designate', 2, 1.25],
  ['Jordan Fields', 'Tech Specialist', 2, 1.26],
  ['Drew Lancaster', 'Tech Specialist', 2, 1.18],
  ['Sofia Navarro', 'Technician', 2, 1.08],
  ['Theo Okafor', 'Technician', 2, 0.95],
  ['Priya Nair', 'Technician', 2, 0.90],
  ['Tyler Nolan', 'Team Lead', 3, 1.28],
  ['Nia Brooks', 'Designate', 3, 1.15],
  ['Parker Collins', 'Tech Specialist', 3, 1.20],
  ['Devon Price', 'Tech Specialist', 3, 1.02],
  ['Hana Kim', 'Technician', 3, 1.00],
  ['Luis Ortega', 'Technician', 3, 0.88],
  ['Amara Diallo', 'Technician', 3, 0.94],
  ['Sienna Cole', 'Team Lead', 4, 1.42],
  ['Xavier Grant', 'Designate', 4, 1.30],
  ['Quinn Harper', 'Tech Specialist', 4, 1.24],
  ['Cameron Walsh', 'Tech Specialist', 4, 1.08],
  ['Zoe Whitfield', 'Technician', 4, 1.12],
  ['Jamal Rivers', 'Technician', 4, 0.97],
  ['Freya Lindqvist', 'Technician', 4, 0.91]
];

const SEED_ASSETS = ['Pick Mod B', 'Pack Line 2', 'Dock 3', 'Conveyor 4', 'Sort Cell A', 'Cold Bay 7', 'Turret 6', 'Inbound Lane 2', 'Wrapper 3', 'Mezzanine 1', 'Palletizer 5', 'Stretch Line 8'];

const NOTE_BANK = {
  ot: [
    'Worked overtime to cover a late inbound surge on {asset}',
    'Stayed over to clear backlog in {asset}',
    'Overtime day to support handoff and close open tasks in {asset}',
    'Extra day of coverage to recover {asset} downtime'
  ],
  ftw: [
    'Flowed to work and recovered stalled flow in {asset} before cut-off',
    'Flowed to work to keep {asset} moving through the peak wave',
    'Cleared the jam queue and restored flow in {asset}',
    'Flow-to-work shift to protect {asset} cut-off'
  ],
  mos: [
    'Raised a work order for {asset} after inspection',
    'Logged a repeat fault on {asset}',
    'Submitted a preventive work order for {asset}',
    'Opened a maintenance request for {asset} wear'
  ],
  moc: [
    'Closed a maintenance order for {asset} ahead of schedule',
    'Completed the repair on {asset} and returned it to service',
    'Finished planned maintenance on {asset} with zero downtime',
    'Verified the fix on {asset} and closed the order'
  ],
  rzc: [
    'Shared RedZone recognition for a safe catch in {asset}',
    'Coached an operator on standard work in {asset}',
    'Added RedZone notes on a safety observation in {asset}',
    'Documented the best practice for {asset} in RedZone'
  ]
};

/* ---------- small utilities ---------- */
function pad2(n) { return String(n).padStart(2, '0'); }
function isoDate(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}`; }
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
function sum(arr, pick) { return arr.reduce((a, x) => a + (pick ? pick(x) : x), 0); }

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(rnd, items, weights) {
  const total = sum(weights);
  let roll = rnd() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

/* Scoring rules (keep in sync with the Field Guide):
   overtime day 10 · flow-to-work 10 · work order submitted 5 · maintenance order completed 10 · RedZone comment 1 (100 comments = 100 pts) */
function calcPoints(categoryId, value) {
  const cat = CATEGORIES[categoryId];
  if (!cat) return 0;
  return Math.round(Number(value) * cat.rate);
}

function normalizeValue(categoryId, value) {
  const cat = CATEGORIES[categoryId];
  if (!cat) return Number(value) || 0;
  const factor = cat.decimals === 0 ? 1 : Math.pow(10, cat.decimals);
  return Math.round(Number(value) * factor) / factor;
}

/* ---------- seed generator ---------- */
function seedValue(catId, rnd) {
  const cat = CATEGORIES[catId];
  if (cat.decimals === 0) return cat.seedMin + Math.floor(rnd() * (cat.seedMax - cat.seedMin + 1));
  return cat.seedMin + Math.floor(rnd() * ((cat.seedMax - cat.seedMin) * 2 + 1)) * 0.5;
}

function makeSeedData() {
  const rnd = mulberry32(119501195);
  const employees = SEED_ROSTER.map((r, i) => ({
    id: 'e' + String(i + 1).padStart(2, '0'),
    name: r[0], role: r[1], shift: r[2]
  }));
  const shiftFactor = { 1: 1.02, 2: 1.06, 3: 0.90, 4: 1.12 };
  const monthWeights = [0.70, 0.76, 0.81, 0.86, 0.90, 0.94, 0.98, 1.02, 1.06, 1.12, 1.16, 1.24];
  const categoryIds = CATEGORY_ORDER.slice();
  const categoryWeights = CATEGORY_ORDER.map(id => CATEGORIES[id].weight);
  const wins = [];
  let seq = 0;

  function nextSeedId() { seq += 1; return 'w' + String(seq).padStart(4, '0'); }
  function timeFor(rnd, slot = 0) {
    const hour = 6 + Math.floor(rnd() * 15);
    const minute = Math.floor(rnd() * 60);
    return `${pad2(hour)}:${pad2(minute)}:00`;
  }
  function noteFor(catId, rnd) {
    const bank = NOTE_BANK[catId];
    const template = bank[Math.floor(rnd() * bank.length)];
    return template.replace('{asset}', SEED_ASSETS[Math.floor(rnd() * SEED_ASSETS.length)]);
  }
  function entry(emp, catId, value, date, status) {
    const clean = normalizeValue(catId, value);
    const createdAt = `${date}T${timeFor(rnd)}`;
    return {
      id: nextSeedId(), employeeId: emp.id, categoryId: catId, value: clean,
      points: calcPoints(catId, clean), note: noteFor(catId, rnd), date, status,
      createdAt, reviewedAt: status === 'pending' ? null : createdAt
    };
  }

  /* Verified season entries */
  SEED_ROSTER.forEach((r, i) => {
    const emp = employees[i];
    const weight = r[3];
    const shift = r[2];
    const count = Math.round(19.5 * weight * shiftFactor[shift] * (0.93 + rnd() * 0.14));
    for (let k = 0; k < count; k++) {
      const catId = pickWeighted(rnd, categoryIds, categoryWeights);
      const monthIndexes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      const month = pickWeighted(rnd, monthIndexes, monthWeights);
      const maxDay = month === 11 ? 22 : new Date(SEASON, month + 1, 0).getDate();
      const day = 1 + Math.floor(rnd() * maxDay);
      const date = isoDate(SEASON, month, day);
      wins.push(entry(emp, catId, seedValue(catId, rnd), date, 'approved'));
    }
  });

  /* Pending review entries: recent, balanced across shifts and metrics (values use the new units) */
  const shiftPools = { 1: [], 2: [], 3: [], 4: [] };
  employees.forEach(e => shiftPools[e.shift].push(e));
  const pendingPlan = [
    ['ftw', 1, 2], ['moc', 4, 1], ['ot', 2, 3], ['mos', 12, 4], ['rzc', 100, 2],
    ['mos', 8, 1], ['ftw', 2, 4], ['moc', 3, 3], ['rzc', 75, 1], ['ot', 1, 2],
    ['ftw', 1, 3], ['moc', 5, 4], ['mos', 6, 2], ['rzc', 60, 3], ['ot', 3, 4],
    ['ftw', 2, 1], ['mos', 10, 3], ['moc', 2, 2]
  ];
  pendingPlan.forEach((p, i) => {
    const catId = p[0], value = p[1], shift = p[2];
    const pool = shiftPools[shift];
    const emp = pool[Math.floor(rnd() * pool.length)];
    const day = Math.max(11, 22 - Math.floor(i / 2));
    const date = isoDate(SEASON, 11, day);
    wins.push(entry(emp, catId, value, date, 'pending'));
  });

  /* Returned entries for a realistic history */
  for (let i = 0; i < 8; i++) {
    const shift = (i % 4) + 1;
    const pool = shiftPools[shift];
    const emp = pool[Math.floor(rnd() * pool.length)];
    const catId = CATEGORY_ORDER[(i + 2) % CATEGORY_ORDER.length];
    const month = 8 + (i % 3);
    const day = 4 + ((i * 5) % 22);
    const date = isoDate(SEASON, month, day);
    const w = entry(emp, catId, seedValue(catId, rnd), date, 'rejected');
    w.reviewedAt = new Date(new Date(w.createdAt).getTime() + 2 * 3600000).toISOString();
    wins.push(w);
  }

  const empMap = Object.fromEntries(employees.map(e => [e.id, e]));
  const events = [];
  wins.forEach(w => {
    const emp = empMap[w.employeeId];
    const cat = CATEGORIES[w.categoryId];
    let type = 'win', text = '';
    let ts = w.createdAt;
    if (w.status === 'approved') {
      type = 'approve';
      text = `Verified ${cat.short} for ${emp.name} · +${w.points} pts`;
    } else if (w.status === 'pending') {
      type = 'win';
      text = `Logged ${cat.short} for ${emp.name} · awaiting review`;
    } else {
      type = 'reject';
      text = `Returned ${cat.short} for ${emp.name} · needs more detail`;
      ts = w.reviewedAt || w.createdAt;
    }
    events.push({ id: 'seed-a' + events.length, type, text, ts, winId: w.id });
  });
  events.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  const activity = events.slice(0, 34);
  activity.push({ id: 'seed-a-init', type: 'system', text: 'Season 2026 workspace opened for Building 1195', ts: `${SEASON}-01-02T08:00:00` });

  return {
    version: 3,
    meta: {
      app: 'Thrive To Strive 95', building: '1195', season: SEASON,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    },
    settings: { targets: { ...DEFAULT_TARGETS }, autoBackup: true },
    employees, wins, activity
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
    throw new Error('This file is not a Thrive To Strive 95 backup. Teammates and wins are missing.');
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
  data.settings = Object.assign({ targets: {}, autoBackup: true }, data.settings || {});
  data.settings.targets = Object.assign({}, DEFAULT_TARGETS, data.settings.targets || {});
  CATEGORY_ORDER.forEach(id => {
    const n = Number(data.settings.targets[id]);
    data.settings.targets[id] = Number.isFinite(n) && n > 0 ? n : DEFAULT_TARGETS[id];
  });
  data.settings.autoBackup = data.settings.autoBackup !== false;
  const seenEmp = new Set();
  data.employees = data.employees.filter(e => e && e.id && e.name).map(e => {
    const role = ROLES[e.role] ? e.role : 'Technician';
    const shift = [1, 2, 3, 4].includes(Number(e.shift)) ? Number(e.shift) : 1;
    const clean = { id: String(e.id), name: String(e.name).slice(0, 60), role, shift };
    seenEmp.add(clean.id);
    return clean;
  });
  if (!data.employees.length) throw new Error('The backup file has no teammates.');
  data.wins = data.wins.filter(w => w && w.id && CATEGORIES[w.categoryId] && seenEmp.has(w.employeeId)).map(w => {
    const value = normalizeValue(w.categoryId, Number(w.value) || 0);
    const status = ['approved', 'pending', 'rejected'].includes(w.status) ? w.status : 'pending';
    return {
      id: String(w.id), employeeId: String(w.employeeId), categoryId: w.categoryId,
      value, points: calcPoints(w.categoryId, value),
      note: String(w.note || '').slice(0, 240), date: String(w.date || TODAY_ISO).slice(0, 10), status,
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

  function writeLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
    catch (e) { console.warn('Local save failed', e); }
  }

  function init() {
    if (data) return data;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) data = normalizeData(JSON.parse(raw));
    } catch (e) { data = null; }
    if (!data) { data = makeSeedData(); writeLocal(); }
    return data;
  }

  function commit(source) {
    data.meta.updatedAt = new Date().toISOString();
    writeLocal();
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

  function resetDemo() {
    data = makeSeedData();
    commit('reset');
    return data;
  }

  init();
  return {
    get state() { return data; },
    init, commit, mutate, newId, exportObject, replaceAll, resetDemo,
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
  const p = PERIODS[period] || PERIODS.ytd;
  return date >= p.start && date <= p.end;
}

function empIndex() {
  return Store.state.employees.reduce((m, e) => { m[e.id] = e; return m; }, {});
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
    m, label, value: 0, points: 0, wins: 0,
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
  const p = PERIODS[period] || PERIODS.ytd;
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
