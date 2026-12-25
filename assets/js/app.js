/* THRIVE TO STRIVE 95 — shared application shell, modals, drawer, filters, actions */
const DEFAULT_FILTERS = { period: 'ytd', category: 'all', shift: 'all', role: 'all' };
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  toast('App installed. Open Thrive To Strive 95 from your home screen.', { type: 'success', icon: 'download' });
});

const PAGE_META = {
  command: { title: 'My Tracker', file: 'index.html' },
  leaderboard: { title: 'Leaderboard', file: 'leaderboard.html' },
  shifts: { title: 'Shift Arena', file: 'shifts.html' },
  metrics: { title: 'Metrics Vault', file: 'metrics.html' },
  review: { title: 'Inbox & QR', file: 'review.html' },
  roster: { title: 'People', file: 'roster.html' },
  awards: { title: 'Hall of Fame', file: 'awards.html' },
  data: { title: 'Data Vault', file: 'data.html' },
  guide: { title: 'Field Guide', file: 'guide.html' }
};
const PAGE_BY_FILE = {};
Object.keys(PAGE_META).forEach(id => { PAGE_BY_FILE[PAGE_META[id].file] = id; });

const NAV_GROUPS = [
  {
    label: 'MY TRACKER',
    items: [
      { id: 'command', label: 'My Tracker', desc: 'My wins & progress', href: 'index.html', icon: 'grid' },
      { id: 'leaderboard', label: 'Leaderboard', desc: 'People compared', href: 'leaderboard.html', icon: 'trophy' },
      { id: 'shifts', label: 'Shift Arena', desc: 'Shifts compared', href: 'shifts.html', icon: 'zap' },
      { id: 'metrics', label: 'Metrics Vault', desc: 'Six things I track', href: 'metrics.html', icon: 'activity' }
    ]
  },
  {
    label: 'INTAKE',
    items: [
      { id: 'review', label: 'Inbox & QR', desc: 'Approve QR wins & share code', href: 'review.html', icon: 'inbox', badge: true },
      { id: 'roster', label: 'People', desc: 'Who I track', href: 'roster.html', icon: 'users' },
      { id: 'awards', label: 'Hall of Fame', desc: 'Top performers', href: 'awards.html', icon: 'award' }
    ]
  },
  {
    label: 'SYSTEM',
    items: [
      { id: 'data', label: 'Data Vault', desc: 'Masters, values & backup', href: 'data.html', icon: 'database' },
      { id: 'guide', label: 'Field Guide', desc: 'How my tracker works', href: 'guide.html', icon: 'bookOpen' }
    ]
  }
];

/* The QR code in assets/img/ is printed with this address baked in. */
const QR_TARGET = 'https://thrive-to-strive-95.vercel.app/submit.html';

/* View-only filter choices for this browser tab. Tracker data is never stored in the browser. */
const FILTERS_KEY = 'tts95.filters';
function loadFilters() {
  const out = Object.assign({}, DEFAULT_FILTERS);
  try {
    const raw = JSON.parse(sessionStorage.getItem(FILTERS_KEY) || '{}');
    if (raw && hasPeriod(raw.period)) out.period = raw.period;
    if (raw && (raw.category === 'all' || CATEGORIES[raw.category])) out.category = raw.category;
    if (raw && (raw.shift === 'all' || ['1', '2', '3', '4'].includes(String(raw.shift)))) out.shift = String(raw.shift);
    if (raw && (raw.role === 'all' || ROLES[raw.role])) out.role = raw.role;
  } catch (e) { /* default filters */ }
  return out;
}

function saveFilters() {
  try { sessionStorage.setItem(FILTERS_KEY, JSON.stringify(App.filters)); } catch (e) { /* ignore */ }
}

const TTS = {
  actions: {},
  pages: {},
  submitHandlers: [],
  changeHandlers: [],
  state: { metricId: 'ftw' }
};

const App = {
  filters: loadFilters(),
  authed: false,
  recoveryPending: false,
  local: {
    lbSearch: '',
    metricId: 'ftw', metricStatus: 'all', metricSearch: '', metricPage: 1,
    queueTab: 'pending', queueSearch: '', queuePage: 1, queueSelected: new Set(),
    rosterSearch: '', rosterShift: 'all', rosterRole: 'all',
    pendingImport: null, editReturnProfile: null, currentProfileId: null,
    masters: null, mastersError: false
  },
  chart: null,
  toastActions: new Map(),
  modalLastFocus: null,
  drawerLastFocus: null,
  lastCloudError: ''
};
let initialScrollY = 0;

App.local.metricId = App.filters.category !== 'all' ? App.filters.category : 'ftw';
TTS.state.metricId = App.local.metricId;

/* ============================================================
   FORMATTING & HTML HELPERS
   ============================================================ */
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtInt(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
function fmtNum(n, maxDigits) {
  const m = typeof maxDigits === 'number' ? maxDigits : 1;
  return (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: m });
}
function fmtCompact(n) {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (Math.abs(v) >= 10000) return Math.round(v / 1000) + 'k';
  if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return fmtNum(v, 1);
}
function fmtValue(catId, value) {
  const cat = CATEGORIES[catId];
  return fmtNum(value, cat ? cat.decimals : 1);
}
function fmtDate(iso, opts) {
  if (!iso) return '—';
  const raw = String(iso);
  const d = new Date(raw.length <= 10 ? raw + 'T12:00:00' : raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('en-US', opts || { month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtShort(iso) { return fmtDate(iso, { month: 'short', day: 'numeric' }); }
function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' · ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
function timeAgo(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'just now';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  const days = Math.floor(hrs / 24);
  if (days < 7) return days + 'd ago';
  return fmtShort(iso);
}
function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
function shortName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || 'Person';
  return parts[0] + ' ' + parts[parts.length - 1][0] + '.';
}
function pct(part, whole) { return whole > 0 ? Math.round((part / whole) * 100) : 0; }
function nowISO() { return new Date().toISOString(); }

function avatar(emp, size) {
  if (!emp) return '';
  const m = SHIFT_META[emp.shift] || SHIFT_META[1];
  return `<span class="avatar avatar--${size || 'md'}" style="--c:${m.color};--c-rgb:${m.rgb}" aria-hidden="true">${esc(initials(emp.name))}</span>`;
}
function roleBadge(role) {
  const r = ROLES[role] || ROLES['Technician'];
  return `<span class="badge badge--role" style="--c:${r.color};--c-rgb:${r.rgb}">${icon(r.icon)}<span>${esc(role)}</span></span>`;
}
function shiftChip(shift, short) {
  const m = SHIFT_META[shift] || SHIFT_META[1];
  return `<span class="shift-chip" style="--c:${m.color};--c-rgb:${m.rgb}"><i></i>${short ? m.short : 'Shift ' + m.id}</span>`;
}
function metricChip(catId) {
  const c = CATEGORIES[catId];
  if (!c) return '';
  return `<span class="badge badge--metric" style="--c:${c.color};--c-rgb:${c.rgb}">${icon(c.icon)}<span>${esc(c.short)}</span></span>`;
}
const STATUS_META = {
  approved: { label: 'Approved', icon: 'checkCircle' },
  pending: { label: 'Pending', icon: 'clock' },
  rejected: { label: 'Returned', icon: 'rotateCcw' }
};
function statusChip(status, small) {
  const m = STATUS_META[status] || STATUS_META.pending;
  return `<span class="status-chip status-chip--${status}${small ? ' status-chip--sm' : ''}">${icon(m.icon)}${m.label}</span>`;
}
function eyebrow(text, tone) {
  return `<span class="eyebrow${tone ? ' eyebrow--' + tone : ''}">${text}</span>`;
}
function sectionHead(kicker, title, rightHtml, tone) {
  return `<div class="section-head${tone ? ' section-head--' + tone : ''}">
    <div><span class="section-kicker">${kicker}</span><h2 class="section-title">${title}</h2></div>
    ${rightHtml ? `<div class="section-head__right">${rightHtml}</div>` : ''}
  </div>`;
}
function linkArrow(href, label) {
  return `<a class="text-link" href="${href}">${label}${icon('arrowRight')}</a>`;
}
function pageHero(o) {
  const actions = o.actions ? `<div class="page-hero__actions">${o.actions}</div>` : '';
  const desc = o.desc ? `<p class="page-hero__desc">${o.desc}</p>` : '';
  return `<header class="page-hero${o.cls ? ' ' + o.cls : ''}"${o.style ? ` style="${o.style}"` : ''}>
    <div class="page-hero__copy">${eyebrow(o.eyebrow || '', o.tone || 'gold')}<h1 class="page-hero__title">${o.title}</h1>${desc}</div>
    ${actions}
  </header>`;
}
function emptyState(ico, title, text, actionHtml) {
  return `<div class="empty-state"><span class="empty-state__icon">${icon(ico)}</span><h3>${title}</h3><p>${text}</p>${actionHtml ? `<div class="empty-state__action">${actionHtml}</div>` : ''}</div>`;
}

/* ============================================================
   SCOPE HELPERS
   ============================================================ */
function getScope(overrides) {
  const f = App.filters;
  return Object.assign({ period: f.period, category: f.category, shift: f.shift, role: f.role }, overrides || {});
}
function pendingCount() {
  return pendingWins().length;
}
/* One place to change the Period filter, used by the dropdown and by every month shortcut. */
function setPeriod(periodId) {
  if (!hasPeriod(periodId)) return;
  App.filters.period = periodId;
  saveFilters();
  App.local.queueSelected.clear();
  App.local.queuePage = 1;
  App.local.metricPage = 1;
  renderPage({ preserve: true });
}

/* ============================================================
   SHELL: SIDEBAR + TOPBAR
   ============================================================ */
function sidebarHTML(page) {
  const groups = NAV_GROUPS.map(g => `
    <div class="nav-group">
      <div class="nav-label">${g.label}</div>
      <div class="nav-list">
        ${g.items.map(it => `
          <a class="nav-item${it.id === page ? ' is-active' : ''}" href="${it.href}" ${it.id === page ? 'aria-current="page"' : ''}>
            <span class="nav-item__ico">${icon(it.icon)}</span>
            <span class="nav-item__txt"><strong>${it.label}</strong><small>${it.desc}</small></span>
            ${it.badge ? `<span class="nav-badge" data-pending-badge>${pendingCount() || ''}</span>` : ''}
          </a>`).join('')}
      </div>
    </div>`).join('');

  return `
    <div class="brand">
      <a class="brand__link" href="index.html" aria-label="Thrive To Strive 95 home">
        <span class="brand__badge"><img src="assets/img/mascot-badge.webp" width="58" height="58" alt="" decoding="async"></span>
        <span class="brand__text">
          <span class="brand__name"><span class="brand__thin">THRIVE TO</span><span class="brand__big">STRIVE 95</span></span>
          <span class="brand__sub">BUILDING 1195 · EST. 1995</span>
        </span>
      </a>
    </div>
    <div class="season-strip"><span class="pulse-dot"></span><span data-season-label>${esc(seasonRangeLabel().toUpperCase())}</span><span class="season-strip__sep"></span><span>LIVE</span></div>
    <nav class="nav" aria-label="Primary">${groups}</nav>
    <div class="sidebar-foot">
      <div class="side-card">
        <div class="side-card__row">
          <span class="side-card__ico">${icon('bolt')}</span>
          <div><strong>My tracker</strong><span>Building 1195 · Est. 1995</span></div>
        </div>
        <div class="side-card__meta"><span>4 shifts</span><span>5 categories</span><span>Est. 95</span></div>
        <button type="button" class="side-install" data-action="install-app" data-install-app>${icon('download')}<span>Add to Home Screen</span></button>
      </div>
    </div>`;
}

function accountChipHTML() {
  const cs = (typeof CloudSync !== 'undefined') ? CloudSync.info() : null;
  if (!cs || !cs.signedIn || !cs.email) return '';
  return `<span class="account-chip" title="Signed in as ${esc(cs.email)}"><span class="account-chip__dot"></span>${icon('shield')}<span class="account-chip__txt">${esc(cs.email)}</span></span>`;
}

function topbarHTML(page) {
  const meta = PAGE_META[page] || PAGE_META.command;
  return `
    <button type="button" class="icon-btn menu-btn" data-action="toggle-sidebar" aria-label="Open navigation">${icon('menu')}</button>
    <div class="topbar__crumb"><span class="topbar__bldg">BUILDING 1195</span><span class="topbar__slash">/</span><span class="topbar__page">${meta.title}</span></div>
    <div class="topbar__spacer"></div>
    <div class="topbar__actions">
      <span class="topbar__account">${accountChipHTML()}</span>
      <a class="icon-btn topbar__guide" href="guide.html" title="Field Guide" aria-label="Field Guide">${icon('bookOpen')}</a>
      <button type="button" class="btn btn--gold btn--sm" data-action="open-win">${icon('plus')}<span>Log a Win</span></button>
      <button type="button" class="icon-btn topbar__signout" data-action="sign-out" title="Sign out" aria-label="Sign out">${icon('power')}</button>
    </div>`;
}

function renderShell() {
  const page = document.body.dataset.page || 'command';
  const sidebar = document.getElementById('sidebar');
  const topbar = document.getElementById('topbar');
  if (sidebar) sidebar.innerHTML = sidebarHTML(page);
  if (topbar) topbar.innerHTML = topbarHTML(page);
}
function updateAccountChip() {
  const chip = document.querySelector('.topbar__account');
  if (chip) chip.innerHTML = accountChipHTML();
}
/* Keep the sidebar window label in step with the tracking period after saves, imports, or sync. */
function updateSeasonStrip() {
  const el = document.querySelector('[data-season-label]');
  if (el) el.textContent = seasonRangeLabel().toUpperCase();
}
function updatePendingBadges() {
  const n = pendingCount();
  document.querySelectorAll('[data-pending-badge]').forEach(el => {
    el.textContent = n ? String(n) : '';
    el.classList.toggle('is-empty', !n);
  });
}
function toggleSidebar(force) {
  const open = typeof force === 'boolean' ? force : !document.body.classList.contains('sidebar-open');
  document.body.classList.toggle('sidebar-open', open);
  const scrim = document.querySelector('.sidebar-scrim');
  if (scrim) scrim.classList.toggle('is-on', open);
}

/* ============================================================
   FILTER BAR
   ============================================================ */
function filterSelect(name, label, ico, options, value, groups) {
  const f = App.filters;
  const active = String(f[name]) !== String(DEFAULT_FILTERS[name]);
  const optHTML = o => `<option value="${esc(o.v)}"${String(o.v) === String(value) ? ' selected' : ''}>${esc(o.l)}</option>`;
  const optionsHTML = groups
    ? groups.map(g => `<optgroup label="${esc(g.label)}">${g.items.map(optHTML).join('')}</optgroup>`).join('')
    : (options || []).map(optHTML).join('');
  return `<label class="f-select${active ? ' is-active' : ''}">
    <span class="f-select__label">${icon(ico)}${label}</span>
    <span class="f-select__control">
      <select data-filter="${name}" aria-label="${label}">
        ${optionsHTML}
      </select>
      ${icon('chevronDown', 'f-select__chev')}
    </span>
  </label>`;
}

function filterBar(keys, summary) {
  const f = App.filters;
  const parts = [];
  if (keys.includes('period')) {
    parts.push(filterSelect('period', 'Period', 'calendar', [], f.period, [
      { label: 'Season', items: SEASON_PERIOD_ORDER.map(id => ({ v: id, l: PERIODS[id].label })) },
      { label: `Months (${MONTH_PERIOD_ORDER.length})`, items: MONTH_PERIOD_ORDER.map(id => ({ v: id, l: PERIODS[id].label })) }
    ]));
  }
  if (keys.includes('category')) {
    parts.push(filterSelect('category', 'Category', 'target', [{ v: 'all', l: 'All Categories' }].concat(CATEGORY_ORDER.map(id => ({ v: id, l: CATEGORIES[id].name }))), f.category));
  }
  if (keys.includes('shift')) {
    parts.push(filterSelect('shift', 'Shift', 'zap', [{ v: 'all', l: 'All Shifts' }, { v: '1', l: 'Shift 1' }, { v: '2', l: 'Shift 2' }, { v: '3', l: 'Shift 3' }, { v: '4', l: 'Shift 4' }], String(f.shift)));
  }
  if (keys.includes('role')) {
    parts.push(filterSelect('role', 'Designation', 'users', [{ v: 'all', l: 'All Designations' }].concat(ROLE_ORDER.map(r => ({ v: r, l: r }))), f.role));
  }
  const dirty = keys.some(k => String(f[k]) !== String(DEFAULT_FILTERS[k]));
  return `<section class="filter-bar panel" aria-label="Board filters">
    <div class="filter-bar__intro">
      <span class="filter-bar__ico">${icon('sliders')}</span>
      <div><span class="eyebrow">FILTER DECK</span><strong>${summary || 'Refine the board'}</strong></div>
    </div>
    <div class="filter-bar__fields" style="--cols:${parts.length}">${parts.join('')}</div>
    <button type="button" class="filter-reset${dirty ? ' is-dirty' : ''}" data-action="reset-filters" ${dirty ? '' : 'disabled'} title="Reset all filters">${icon('rotateCcw')}<span>Reset</span></button>
  </section>`;
}

/* ============================================================
   CHARTS & SPARKLINES
   ============================================================ */
function sparkline(values, color, w, h) {
  const width = w || 96, height = h || 30;
  const nums = (values || []).map(v => Number(v) || 0);
  if (nums.length < 2) return '';
  const max = Math.max(...nums), min = Math.min(...nums), range = max - min || 1;
  const pad = 3;
  const pts = nums.map((v, i) => {
    const x = pad + (i * (width - pad * 2)) / (nums.length - 1);
    const y = height - pad - ((v - min) / range) * (height - pad * 2);
    return [x, y];
  });
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const area = `${d} L${pts[pts.length - 1][0].toFixed(1)} ${height - 1} L${pts[0][0].toFixed(1)} ${height - 1} Z`;
  const ex = pts[pts.length - 1][0].toFixed(1), ey = pts[pts.length - 1][1].toFixed(1);
  return `<svg class="spark" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
    <path d="${area}" fill="${color}" opacity=".14"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 3px ${color})"/>
    <circle cx="${ex}" cy="${ey}" r="5.5" fill="${color}" opacity=".22"/>
    <circle cx="${ex}" cy="${ey}" r="2.4" fill="#fff" stroke="${color}" stroke-width="1.4"/>
  </svg>`;
}

function niceMax(v) {
  if (!v || v <= 0) return 4;
  const exp = Math.floor(Math.log10(v));
  const base = Math.pow(10, exp);
  const frac = v / base;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const chosen = steps.find(s => s >= frac - 1e-9) || 10;
  return chosen * base;
}

/**
 * Build a bar + line chart for the months in the tracking window.
 * series: monthlySeries() rows, catId: 'all' or a category id, period controls dimming.
 * The chart keeps all months in view (13 in Dec 2026 – Dec 2027, more after extension).
 */
function buildChart(series, catId, period, opts) {
  const o = opts || {};
  if (!series || !series.length) return '';
  const cat = catId !== 'all' ? CATEGORIES[catId] : null;
  const color = cat ? cat.color : '#ffb31f';
  const lineColor = cat ? '#ffe27a' : '#22e4ff';
  const unit = cat ? cat.unit : 'pts';
  const W = 880, H = 340, L = 58, R = 20, T = 26, B = 42;
  const plotW = W - L - R, plotH = H - T - B;
  const values = series.map(s => Math.max(0, s.value));
  const max = niceMax(Math.max(...values, 0));
  const active = (PERIODS[period] || PERIODS.ytd).activeMonths || [];
  const stepX = plotW / series.length;
  const barW = Math.min(42, stepX * 0.52);
  const baseY = T + plotH;
  const peakIndex = values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
  const uid = catId || 'all';
  const gradId = 'barGrad_' + uid;
  const areaId = 'areaGrad_' + uid;
  const glowId = 'barGlow_' + uid;
  const lineId = 'lineGrad_' + uid;
  const blurId = 'lineBlur_' + uid;

  const grid = [0, 1, 2, 3, 4].map(k => {
    const y = T + plotH - (k / 4) * plotH;
    const val = (max * k) / 4;
    return `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" class="chart-grid${k === 0 ? ' chart-grid--base' : ''}"/>
      <text x="${L - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis">${k === 0 ? '0' : fmtCompact(val)}</text>`;
  }).join('');
  const vgrid = series.map((s, i) => {
    const x = L + stepX * (i + 0.5);
    return `<line x1="${x.toFixed(1)}" y1="${baseY - 6}" x2="${x.toFixed(1)}" y2="${baseY + 5}" class="chart-tick"/>`;
  }).join('');
  const peakX = L + stepX * (peakIndex + 0.5);
  const peakLine = values[peakIndex] > 0 ? `<line x1="${peakX.toFixed(1)}" y1="${T}" x2="${peakX.toFixed(1)}" y2="${baseY}" class="chart-laser"/>` : '';

  const bars = series.map((s, i) => {
    const cx = L + stepX * (i + 0.5);
    const v = values[i];
    const h = (v / max) * plotH;
    const x = cx - barW / 2;
    const y = baseY - h;
    const inScope = active.includes(i);
    const isPeak = i === peakIndex && v > 0;
    return `<g class="chart-bar${inScope ? '' : ' is-out'}${isPeak ? ' is-peak' : ''}">
      ${h > 0 ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(2, h).toFixed(1)}" rx="5" fill="url(#${gradId})"${isPeak ? ` filter="url(#${glowId})"` : ''}/>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="2.4" rx="1.2" fill="#fff" opacity="${isPeak ? '.78' : '.42'}"/>` : `<rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="rgba(255,255,255,.12)"/>`}
    </g>`;
  }).join('');

  const points = series.map((s, i) => {
    const cx = L + stepX * (i + 0.5);
    const y = baseY - (values[i] / max) * plotH;
    return [cx, y];
  });
  const linePath = points.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${points[points.length - 1][0].toFixed(1)} ${baseY} L${points[0][0].toFixed(1)} ${baseY} Z`;
  const dots = points.map((p, i) => {
    const on = active.includes(i);
    return `<g class="chart-dot-g${on ? '' : ' is-out'}">
      ${on ? `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="8.5" fill="${lineColor}" opacity=".16"/>` : ''}
      <circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${on ? 3.8 : 2.2}" fill="#07121f" stroke="${lineColor}" stroke-width="2.2" class="chart-dot${on ? '' : ' is-out'}"/>
    </g>`;
  }).join('');
  /* Keep month labels readable as the window grows: thin them after 24 months and
     print the year under the first rendered month of each calendar year. */
  const labelEvery = series.length <= 24 ? 1 : Math.ceil(series.length / 24);
  let labelYear = null;
  const labels = series.map((s, i) => {
    if (labelEvery > 1 && i % labelEvery !== 0 && i !== series.length - 1) return '';
    const cx = L + stepX * (i + 0.5);
    const outCls = active.includes(i) ? '' : ' is-out';
    const showYear = labelYear !== s.year;
    labelYear = s.year;
    return `<text x="${cx.toFixed(1)}" y="${showYear ? H - 15 : H - 13}" text-anchor="middle" class="chart-xlabel${outCls}">${esc(s.label)}</text>` +
      (showYear ? `<text x="${cx.toFixed(1)}" y="${H - 3}" text-anchor="middle" class="chart-xlabel${outCls}" font-size="8.5" opacity=".72">${s.year}</text>` : '');
  }).join('');
  const hits = series.map((s, i) => {
    const x = L + stepX * i;
    return `<rect x="${x.toFixed(1)}" y="${T}" width="${stepX.toFixed(1)}" height="${plotH}" fill="transparent" data-chart-i="${i}" class="chart-hit"/>`;
  }).join('');

  App.chart = { series, catId, unit };

  return `<div class="chart-wrap chart-wrap--hud">
    <span class="chart-corner chart-corner--tl" aria-hidden="true"></span><span class="chart-corner chart-corner--tr" aria-hidden="true"></span><span class="chart-corner chart-corner--bl" aria-hidden="true"></span><span class="chart-corner chart-corner--br" aria-hidden="true"></span>
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || 'Monthly trend chart')}" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${color}" stop-opacity="1"/>
          <stop offset=".55" stop-color="${color}" stop-opacity=".62"/>
          <stop offset="1" stop-color="${color}" stop-opacity=".08"/>
        </linearGradient>
        <linearGradient id="${areaId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${lineColor}" stop-opacity=".3"/>
          <stop offset=".65" stop-color="${color}" stop-opacity=".07"/>
          <stop offset="1" stop-color="${lineColor}" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="${lineId}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="${color}"/><stop offset=".55" stop-color="${lineColor}"/><stop offset="1" stop-color="#ffffff"/>
        </linearGradient>
        <filter id="${glowId}" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="${lineColor}" flood-opacity=".75"/></filter>
        <filter id="${blurId}" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="3.4"/></filter>
      </defs>
      ${grid}${vgrid}${peakLine}
      <g>${bars}</g>
      <path d="${areaPath}" fill="url(#${areaId})"/>
      <path d="${linePath}" fill="none" stroke="${lineColor}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".32" filter="url(#${blurId})"/>
      <path d="${linePath}" fill="none" stroke="url(#${lineId})" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <g filter="url(#${glowId})">${dots}</g>
      ${labels}
      ${hits}
    </svg>
    <div class="chart-tip" id="chartTip" hidden></div>
  </div>`;
}

/**
 * Big neon column chart for shift vs shift. Each item: { short, label, color, value, points }.
 * opts: { mode: 'points' | 'value', catId, unit, unitShort, aria }
 */
function buildShiftColumns(items, opts) {
  const o = opts || {};
  const rows = (items || []).slice();
  if (!rows.length) return '';
  const isValue = o.mode === 'value';
  const W = 760, H = 330, L = 62, R = 18, T = 64, B = 56;
  const plotW = W - L - R, plotH = H - T - B, baseY = T + plotH;
  const values = rows.map(r => Math.max(0, Number(r.value) || 0));
  const max = niceMax(Math.max(...values, 0));
  const stepX = plotW / rows.length;
  const barW = Math.min(112, stepX * 0.5);
  const peak = values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
  const grid = [0, 1, 2, 3, 4].map(k => {
    const y = baseY - (k / 4) * plotH;
    return `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" class="sbc-grid"/>
      <text x="${L - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="sbc-axis">${k === 0 ? '0' : fmtCompact((max * k) / 4)}</text>`;
  }).join('');
  const bars = rows.map((r, i) => {
    const v = values[i];
    const h = (v / max) * plotH;
    const cx = L + stepX * (i + 0.5);
    const x = cx - barW / 2;
    const y = baseY - h;
    const gid = 'scGrad' + i, fid = 'scGlow' + i;
    const isPeak = i === peak && v > 0;
    const valText = isValue ? fmtValue(o.catId, v) : fmtInt(v);
    const unitText = isValue ? (o.unitShort || o.unit || '') : 'pts';
    return `<g class="sbc-col">
      <defs>
        <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${r.color}" stop-opacity="1"/><stop offset=".55" stop-color="${r.color}" stop-opacity=".66"/><stop offset="1" stop-color="${r.color}" stop-opacity=".16"/></linearGradient>
        <filter id="${fid}" x="-40%" y="-30%" width="180%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="${r.color}" flood-opacity=".55"/></filter>
      </defs>
      ${isPeak ? `<g transform="translate(${(cx - 8).toFixed(1)},${Math.max(2, y - 46).toFixed(1)})" fill="#ffe27a"><path d="M8 0l2.3 5.7 5.7.6-4.4 3.9 1.4 5.6L8 12.6 3 15.8l1.4-5.6L0 6.3l5.7-.6z"/></g>` : ''}
      <rect x="${x.toFixed(1)}" y="${(baseY - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="rgba(255,255,255,.12)"/>
      <rect x="${x.toFixed(1)}" y="${(baseY - Math.max(3, h)).toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(3, h).toFixed(1)}" rx="7" fill="url(#${gid})" filter="url(#${fid})"/>
      <rect x="${x.toFixed(1)}" y="${(baseY - Math.max(3, h)).toFixed(1)}" width="${barW.toFixed(1)}" height="3" rx="1.5" fill="#fff" opacity=".55"/>
      <text x="${cx.toFixed(1)}" y="${Math.max(14, y - 13).toFixed(1)}" text-anchor="middle" class="sbc-value">${valText}<tspan class="sbc-unit" dx="3">${esc(unitText)}</tspan></text>
      <text x="${cx.toFixed(1)}" y="${H - 27}" text-anchor="middle" class="sbc-label" fill="${r.color}">${esc(r.short || r.label)}</text>
      <text x="${cx.toFixed(1)}" y="${H - 11}" text-anchor="middle" class="sbc-sub">${esc(r.label)} · ${fmtInt(r.points)} pts</text>
    </g>`;
  }).join('');
  return `<div class="shift-chart-wrap"><svg class="shift-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || 'Shift comparison bar chart')}" preserveAspectRatio="xMidYMid meet">${grid}${bars}</svg></div>`;
}

/**
 * Neon radar chart for shift vs shift across all six metrics.
 * items: [{ short, label, color, points, values: { ot, ftw, mos, moc, rzc, ctp } }]
 * Each spoke scales to the leading shift on that metric, so every crew's strongest categories stand out.
 */
function buildRadar(items, opts) {
  const o = opts || {};
  const rows = (items || []).slice();
  if (!rows.length) return '';
  const axes = CATEGORY_ORDER.map(id => CATEGORIES[id]);
  const n = axes.length;
  const W = 540, H = 440, cx = 270, cy = 214, R = 140;
  const maxes = axes.map(a => Math.max(1, ...rows.map(r => Number(r.values[a.id]) || 0)));
  const angle = i => (-Math.PI / 2) + (i * 2 * Math.PI) / n;
  const pt = (i, f) => [cx + Math.cos(angle(i)) * R * f, cy + Math.sin(angle(i)) * R * f];
  const rings = [0.25, 0.5, 0.75, 1].map(f => {
    const pts = axes.map((_, i) => pt(i, f).map(v => v.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" class="radar-ring${f === 1 ? ' radar-ring--outer' : ''}"/>`;
  }).join('');
  const spokes = axes.map((a, i) => {
    const p = pt(i, 1);
    return `<line x1="${cx}" y1="${cy}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" class="radar-spoke"/>`;
  }).join('');
  const labels = axes.map((a, i) => {
    const p = pt(i, 1.2);
    const anchor = Math.abs(p[0] - cx) < 8 ? 'middle' : p[0] > cx ? 'start' : 'end';
    const best = Math.max(...rows.map(r => Number(r.values[a.id]) || 0));
    return `<g class="radar-axis" transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})">
      <text text-anchor="${anchor}" y="${anchor === 'middle' && p[1] < cy ? -6 : -2}" class="radar-axis__name" fill="${a.color}">${esc(a.short.toUpperCase())}</text>
      <text text-anchor="${anchor}" y="${anchor === 'middle' && p[1] < cy ? 8 : 12}" class="radar-axis__val">${best > 0 ? fmtValue(a.id, best) + ' ' + esc(a.unitShort || a.unit) : 'No data yet'}</text>
    </g>`;
  }).join('');
  const shapes = rows.map((r, idx) => {
    const vals = axes.map(a => Math.max(0, Math.min(1, (Number(r.values[a.id]) || 0) / maxes[axes.indexOf(a)])));
    const pts = vals.map((f, i) => pt(i, f).map(v => v.toFixed(1)).join(',')).join(' ');
    const total = axes.reduce((acc, a) => acc + (Number(r.values[a.id]) || 0), 0);
    const gid = 'radarFill' + idx, fid = 'radarGlow' + idx;
    return `<g class="radar-shape">
      <defs>
        <radialGradient id="${gid}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${r.color}" stop-opacity=".4"/><stop offset="1" stop-color="${r.color}" stop-opacity=".08"/></radialGradient>
        <filter id="${fid}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="3.6" flood-color="${r.color}" flood-opacity=".8"/></filter>
      </defs>
      <polygon points="${pts}" fill="url(#${gid})" stroke="${r.color}" stroke-width="2.3" stroke-linejoin="round" filter="url(#${fid})"${total > 0 ? '' : ' fill-opacity=".2" stroke-dasharray="4 5"'}/>
      ${vals.map((f, i) => { const p = pt(i, f); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4" fill="#06101c" stroke="${r.color}" stroke-width="2"/>`; }).join('')}
    </g>`;
  }).join('');
  const legend = rows.map(r => `<span class="radar-legend__item" style="--c:${r.color}"><i></i>${esc(r.label)}<b>${fmtInt(r.points)} pts</b></span>`).join('');
  return `<div class="radar-wrap">
    <svg class="radar-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || 'Shift radar chart')}" preserveAspectRatio="xMidYMid meet">
      <circle cx="${cx}" cy="${cy}" r="${R + 30}" class="radar-halo"/>
      <circle cx="${cx}" cy="${cy}" r="${R + 44}" class="radar-halo radar-halo--outer"/>
      ${rings}${spokes}${labels}${shapes}
    </svg>
    <div class="radar-legend">${legend}</div>
  </div>`;
}

/* ============================================================
   MODAL, DRAWER, TOASTS
   ============================================================ */
const Modal = {
  open(html, opts) {
    const o = opts || {};
    const root = document.getElementById('modalRoot');
    App.modalLastFocus = document.activeElement;
    root.innerHTML = `<div class="modal-overlay" data-modal-overlay>
      <div class="modal modal--${o.size || 'md'}" role="dialog" aria-modal="true" aria-label="${esc(o.label || 'Dialog')}">${html}</div>
    </div>`;
    document.body.classList.add('modal-open');
    const overlay = root.querySelector('.modal-overlay');
    overlay.addEventListener('mousedown', e => { if (e.target === overlay) Modal.close(); });
    requestAnimationFrame(() => {
      const field = root.querySelector('[autofocus]') || root.querySelector('.modal input:not([type=hidden]), .modal select, .modal textarea, .modal button');
      if (field) { try { field.focus({ preventScroll: true }); } catch (e) { field.focus(); } }
    });
  },
  close() {
    const root = document.getElementById('modalRoot');
    if (!root || !root.innerHTML) return;
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
    const last = App.modalLastFocus;
    App.modalLastFocus = null;
    if (last && document.contains(last)) { try { last.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  },
  isOpen() { const root = document.getElementById('modalRoot'); return !!(root && root.innerHTML); }
};

const Drawer = {
  open(html, label) {
    const root = document.getElementById('drawerRoot');
    App.drawerLastFocus = document.activeElement;
    root.innerHTML = `<div class="drawer-overlay" data-action="close-drawer"></div>
      <aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(label || 'Profile')}">${html}</aside>`;
    document.body.classList.add('drawer-open');
    requestAnimationFrame(() => {
      const d = root.querySelector('.drawer');
      if (d) d.classList.add('is-open');
      const closeBtn = root.querySelector('[data-drawer-autofocus]');
      if (closeBtn) { try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    });
  },
  close() {
    const root = document.getElementById('drawerRoot');
    if (!root || !root.innerHTML) return;
    root.innerHTML = '';
    document.body.classList.remove('drawer-open');
    App.local.currentProfileId = null;
    const last = App.drawerLastFocus;
    App.drawerLastFocus = null;
    if (last && document.contains(last)) { try { last.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  },
  isOpen() { const root = document.getElementById('drawerRoot'); return !!(root && root.innerHTML); }
};

let toastSeq = 0;
function dismissToast(id) {
  const root = document.getElementById('toastRoot');
  const node = root && root.querySelector(`[data-toast-id="${id}"]`);
  App.toastActions.delete(id);
  if (!node) return;
  node.classList.add('is-leaving');
  setTimeout(() => { if (node.parentNode) node.remove(); }, 190);
}
function toast(message, opts) {
  const o = Object.assign({ type: 'success', duration: 4800 }, opts || {});
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const id = 'toast' + (++toastSeq);
  if (o.action) App.toastActions.set(id, o.action);
  const ico = o.icon || (o.type === 'error' ? 'alertTriangle' : o.type === 'info' ? 'info' : 'checkCircle');
  const el = document.createElement('div');
  el.className = `toast toast--${o.type}`;
  el.dataset.toastId = id;
  el.setAttribute('role', o.type === 'error' ? 'alert' : 'status');
  el.innerHTML = `<span class="toast__ico">${icon(ico)}</span><span class="toast__msg">${esc(message)}</span>
    ${o.action ? `<button type="button" class="toast__action" data-toast-act="${id}">${esc(o.action.label)}</button>` : ''}
    <button type="button" class="toast__close" data-toast-close="${id}" aria-label="Dismiss">${icon('x')}</button>`;
  root.appendChild(el);
  while (root.children.length > 3) root.firstElementChild.remove();
  setTimeout(() => dismissToast(id), o.duration || 4800);
}

/* ============================================================
   RECORD A WIN MODAL
   ============================================================ */
function metricOptionsHTML(selected) {
  return CATEGORY_ORDER.map(id => `<option value="${id}"${id === selected ? ' selected' : ''}>${esc(CATEGORIES[id].name)}</option>`).join('');
}
function employeeOptionsHTML(selected) {
  const list = Store.state.employees.slice().sort((a, b) => a.shift - b.shift || ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name));
  return list.map(e => `<option value="${esc(e.id)}"${e.id === selected ? ' selected' : ''}>${esc(e.name)} · S${e.shift} · ${esc(e.role)}</option>`).join('');
}

/* Wins can be dated inside the tracking window and never in the future. */
function winDateBounds() {
  const min = seasonStartISO();
  const end = seasonEndISO();
  const max = TODAY_ISO < end ? TODAY_ISO : end;
  const notOpen = min > max;
  const value = notOpen ? min : (TODAY_ISO < min ? min : (TODAY_ISO > max ? max : TODAY_ISO));
  return { min, max, value, notOpen };
}

function openWinModal(opts) {
  const o = opts || {};
  if (!Store.state.employees.length) {
    toast('Add yourself first, then log wins.', { type: 'info', icon: 'userPlus' });
    openEmployeeModal(null);
    return;
  }
  let catId = o.categoryId || (App.filters.category !== 'all' ? App.filters.category : 'ftw');
  if (!CATEGORIES[catId]) catId = 'ftw';
  const empId = o.employeeId || '';
  const cat = CATEGORIES[catId];
  const dateBounds = winDateBounds();
  const html = `
    <div class="modal-head">
      <span class="modal-head__ico">${icon('bolt')}</span>
      <div class="modal-head__copy"><span class="eyebrow">NEW WIN</span><h2>Log a Win</h2><p>Pick who did it and what they finished. Points use my current category values.</p></div>
      <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <form id="winForm" class="win-form" novalidate autocomplete="off">
      <div class="win-form__grid">
        <div class="win-form__fields">
          <label class="field">
            <span class="field__label">Who</span>
            <span class="field__control field__control--select"><select name="employeeId" id="winEmployee" required>${employeeOptionsHTML(empId)}</select>${icon('chevronDown')}</span>
          </label>
          <div class="field-row">
            <label class="field">
              <span class="field__label">Category</span>
              <span class="field__control field__control--select"><select name="categoryId" id="winCat" required>${metricOptionsHTML(catId)}</select>${icon('chevronDown')}</span>
            </label>
            <label class="field">
              <span class="field__label">Date</span>
              <input class="input" type="date" name="date" id="winDate" value="${dateBounds.value}" min="${dateBounds.min}" max="${dateBounds.notOpen ? dateBounds.min : dateBounds.max}" required>
            </label>
          </div>
          ${dateBounds.notOpen ? `<p class="field__help">${icon('calendar')} The tracking window opens ${esc(fmtDate(dateBounds.min))}. Wins can be dated from that day.</p>` : ''}
          <div class="field">
            <span class="field__label">Quantity <span class="field__hint" id="winUnitHint"></span></span>
            <div class="qty-control">
              <button type="button" class="qty-btn" data-action="win-step" data-step="-1" aria-label="Decrease quantity">${icon('minus')}</button>
              <input type="number" name="value" id="winValue" value="${cat.defaultQty}" step="${cat.step}" min="${cat.step}" inputmode="decimal" required aria-label="Quantity">
              <span class="qty-unit" id="winUnit"></span>
              <button type="button" class="qty-btn" data-action="win-step" data-step="1" aria-label="Increase quantity">${icon('plus')}</button>
            </div>
            <span class="field__help" id="winRateHelp"></span>
          </div>
          <label class="field">
            <span class="field__label">Win note <small>optional</small></span>
            <textarea class="input" name="note" id="winNote" rows="2" maxlength="180" placeholder="What happened? Keep it specific, for example: Cleared the jam on Pack Line 2 before cut-off."></textarea>
          </label>
          <p class="form-error" id="winError" role="alert" hidden></p>
        </div>
        <aside class="win-preview" id="winPreview" aria-live="polite"></aside>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn--ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn--gold"${dateBounds.notOpen ? ' disabled' : ''}>${icon('bolt')}<span>Log this Win</span></button>
      </div>
    </form>`;
  Modal.open(html, { size: 'xl', label: 'Log a Win' });
  const form = document.getElementById('winForm');
  if (!form) return;
  form.addEventListener('change', e => {
    if (e.target.id === 'winCat') syncWinMetric(true); else updateWinPreview();
  });
  form.addEventListener('input', e => { if (e.target.id !== 'winCat') updateWinPreview(); });
  syncWinMetric(true);
}

function syncWinMetric(forceDefault) {
  const form = document.getElementById('winForm');
  if (!form) return;
  const cat = CATEGORIES[form.winCat.value] || CATEGORIES.ftw;
  const val = form.winValue;
  const changed = form.dataset.lastCat !== cat.id;
  val.step = String(cat.step);
  val.min = String(cat.step);
  if (forceDefault || changed || !val.value || !(Number(val.value) > 0)) val.value = cat.defaultQty;
  form.dataset.lastCat = cat.id;
  const unitEl = document.getElementById('winUnit');
  const hintEl = document.getElementById('winUnitHint');
  const helpEl = document.getElementById('winRateHelp');
  if (unitEl) unitEl.textContent = cat.unit;
  if (hintEl) hintEl.textContent = cat.unit;
  if (helpEl) helpEl.textContent = `${rateLabel(cat.id)} — ${rateHelp(cat.id)}`;
  updateWinPreview();
}

function updateWinPreview() {
  const form = document.getElementById('winForm');
  const box = document.getElementById('winPreview');
  if (!form || !box) return;
  const cat = CATEGORIES[form.winCat.value] || CATEGORIES.ftw;
  const raw = parseFloat(form.winValue.value);
  const val = Number.isFinite(raw) && raw > 0 ? raw : 0;
  const norm = val > 0 ? normalizeValue(cat.id, val) : 0;
  const pts = norm > 0 ? calcPoints(cat.id, norm) : 0;
  const rate = getRate(cat.id);
  const emp = Store.state.employees.find(e => e.id === form.winEmployee.value) || null;
  box.style.setProperty('--c', cat.color);
  box.style.setProperty('--c-rgb', cat.rgb);
  box.innerHTML = `
    <div class="preview-eyebrow">${icon('sparkles')} IMPACT PREVIEW</div>
    <div class="preview-metric"><span class="preview-metric__ico">${icon(cat.icon)}</span><div><strong>${esc(cat.name)}</strong><small>${esc(rateLabel(cat.id))}</small></div></div>
    <div class="preview-points"><span class="preview-plus">+</span><span class="preview-num">${fmtInt(pts)}</span><span class="preview-unit">pts</span></div>
    <p class="preview-calc">${norm > 0 ? `${fmtValue(cat.id, norm)} ${esc(val === 1 ? cat.unitOne : cat.unit)} × ${rate} = ${fmtInt(pts)} Strive Points` : 'Enter a quantity to see the points.'}</p>
    <div class="preview-divider"></div>
    <div class="preview-person">${emp ? avatar(emp, 'md') : ''}<div><strong>${emp ? esc(emp.name) : 'Choose who did it'}</strong>${emp ? `<span>${esc(emp.role)} · Shift ${emp.shift}</span>` : ''}</div></div>
    <div class="preview-note preview-note--approved">${icon('checkCircle')}<span>Counts on my boards as soon as I save it.</span></div>
    <div class="preview-tip">${icon('info')}<span>Points use my category values. Change them any time in Data Vault.</span></div>`;
}

function showFormError(id, message) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  if (el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ } }
}

function submitWinForm(form) {
  const errEl = document.getElementById('winError');
  if (errEl) errEl.hidden = true;
  const employeeId = form.winEmployee.value;
  const categoryId = form.winCat.value;
  const date = form.winDate.value;
  const rawVal = parseFloat(form.winValue.value);
  const note = String(form.winNote.value || '').trim();
  const emp = Store.state.employees.find(e => e.id === employeeId);
  const cat = CATEGORIES[categoryId];
  if (!emp) return showFormError('winError', 'Choose who did it.');
  if (!cat) return showFormError('winError', 'Choose a category for this win.');
  if (!Number.isFinite(rawVal) || rawVal <= 0) return showFormError('winError', 'Enter a quantity greater than zero.');
  if (rawVal > 100000) return showFormError('winError', 'That quantity is too large. Check the number and try again.');
  const bounds = winDateBounds();
  if (!date) return showFormError('winError', 'Choose the date of this win.');
  if (bounds.min > bounds.max) return showFormError('winError', `The tracking window opens ${fmtDate(bounds.min)}. Wins can be dated from that day.`);
  if (date < bounds.min || date > bounds.max) return showFormError('winError', `Choose a date between ${fmtDate(bounds.min)} and ${fmtDate(bounds.max)}.`);
  if (note.length > 180) return showFormError('winError', 'Keep the win note to 180 characters or fewer.');
  const value = normalizeValue(categoryId, rawVal);
  const points = calcPoints(categoryId, value);
  if (value <= 0 || points <= 0) return showFormError('winError', 'Enter a quantity that earns at least one point.');
  const ts = nowISO();
  const win = {
    id: Store.newId('W', Store.state.wins), employeeId, categoryId, value, points,
    note, date, status: 'approved', source: 'manual', createdAt: ts, reviewedAt: ts
  };
  Store.mutate(s => {
    s.wins.push(win);
    s.activity.unshift(makeActivity('win', `Logged ${cat.short} for ${emp.name} · +${points} pts`, { winId: win.id, employeeId, categoryId }));
    s.activity = s.activity.slice(0, 200);
  });
  Modal.close();
  renderPage({ preserve: true });
  toast(`Win logged for ${emp.name} · +${fmtInt(points)} pts`, {
    type: 'success', icon: 'checkCircle',
    action: { label: 'View profile', run: () => openProfileDrawer(employeeId) }
  });
}

/* ============================================================
   PERSON MODAL
   ============================================================ */
function openEmployeeModal(empId, opts) {
  const o = opts || {};
  const emp = empId ? Store.state.employees.find(e => e.id === empId) : null;
  App.local.editReturnProfile = (o.returnProfile && emp) ? emp.id : null;
  const shiftOpts = [1, 2, 3, 4].map(n => `<option value="${n}"${(emp ? emp.shift : 1) === n ? ' selected' : ''}>Shift ${n}</option>`).join('');
  const roleOpts = ROLE_ORDER.map(r => `<option value="${esc(r)}"${(emp ? emp.role : 'Technician') === r ? ' selected' : ''}>${esc(r)}</option>`).join('');
  const html = `
    <div class="modal-head">
      <span class="modal-head__ico">${icon(emp ? 'edit' : 'userPlus')}</span>
      <div class="modal-head__copy"><span class="eyebrow">${emp ? 'EDIT PERSON' : 'NEW PERSON'}</span><h2>${emp ? 'Edit Person' : 'Add a Person'}</h2><p>${emp ? 'Update name, shift, or designation. Wins stay attached.' : 'Add yourself first, then anyone else whose wins I track.'}</p></div>
      <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <form id="employeeForm" class="employee-form" novalidate autocomplete="off">
      <input type="hidden" name="empId" value="${emp ? esc(emp.id) : ''}">
      <label class="field">
        <span class="field__label">Full name</span>
        <input class="input" type="text" name="name" id="empName" value="${emp ? esc(emp.name) : ''}" placeholder="For example: Jordan Fields" maxlength="60" required autofocus>
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field__label">Shift</span>
          <span class="field__control field__control--select"><select name="shift" id="empShift">${shiftOpts}</select>${icon('chevronDown')}</span>
        </label>
        <label class="field">
          <span class="field__label">Designation</span>
          <span class="field__control field__control--select"><select name="role" id="empRole">${roleOpts}</select>${icon('chevronDown')}</span>
        </label>
      </div>
      <p class="field__help">${icon('info')} Designations: Technician, Tech Specialist, Team Lead, and Designate.</p>
      <p class="form-error" id="empError" role="alert" hidden></p>
      <div class="modal-foot">
        <button type="button" class="btn btn--ghost" data-action="close-modal">Cancel</button>
        <button type="submit" class="btn btn--gold">${icon(emp ? 'save' : 'userPlus')}<span>${emp ? 'Save Changes' : 'Add Person'}</span></button>
      </div>
    </form>`;
  Modal.open(html, { size: 'md', label: emp ? 'Edit Person' : 'Add a Person' });
}

function submitEmployeeForm(form) {
  const errEl = document.getElementById('empError');
  if (errEl) errEl.hidden = true;
  const id = String(form.empId.value || '');
  const name = String(form.empName.value || '').trim().replace(/\s+/g, ' ');
  const shift = Number(form.empShift.value);
  const role = form.empRole.value;
  if (name.length < 2) return showFormError('empError', 'Enter the person’s full name.');
  if (name.length > 60) return showFormError('empError', 'Keep the name to 60 characters or fewer.');
  if (![1, 2, 3, 4].includes(shift)) return showFormError('empError', 'Choose a shift from 1 to 4.');
  if (!ROLES[role]) return showFormError('empError', 'Choose a valid designation.');
  const dup = Store.state.employees.some(e => e.id !== id && e.name.toLowerCase() === name.toLowerCase());
  if (dup) return showFormError('empError', 'A person with that name already exists.');
  const returnProfile = App.local.editReturnProfile;
  let targetId = id;
  let wasEdit = false;
  if (id) {
    const existing = Store.state.employees.find(e => e.id === id);
    if (!existing) return showFormError('empError', 'That person could not be found.');
    wasEdit = true;
    Store.mutate(s => {
      const e = s.employees.find(x => x.id === id);
      const changes = [];
      if (e.name !== name) changes.push('name');
      if (e.shift !== shift) changes.push('shift');
      if (e.role !== role) changes.push('designation');
      e.name = name; e.shift = shift; e.role = role;
      s.activity.unshift(makeActivity('team', `Updated ${name}${changes.length ? ' · ' + changes.join(', ') : ''}`));
      s.activity = s.activity.slice(0, 200);
    });
  } else {
    targetId = Store.newId('E', Store.state.employees);
    Store.mutate(s => {
      s.employees.push({ id: targetId, name, shift, role });
      s.activity.unshift(makeActivity('team', `Added ${name} to Shift ${shift} as ${role}`));
      s.activity = s.activity.slice(0, 200);
    });
  }
  Modal.close();
  App.local.editReturnProfile = null;
  if (wasEdit && returnProfile === id) {
    renderPage({ preserve: true });
    openProfileDrawer(id);
  } else {
    renderPage({ preserve: true });
  }
  toast(wasEdit ? `${name} updated` : `${name} added to Shift ${shift}`, {
    type: 'success', icon: wasEdit ? 'save' : 'userPlus',
    action: wasEdit ? { label: 'View profile', run: () => openProfileDrawer(targetId) } : null
  });
}

/* ============================================================
   PROFILE DRAWER
   ============================================================ */
function openProfileDrawer(empId) {
  const emp = Store.state.employees.find(e => e.id === empId);
  if (!emp) { toast('That person could not be found.', { type: 'error' }); return; }
  App.local.currentProfileId = emp.id;
  Drawer.open(profileDrawerHTML(emp), `${emp.name} profile`);
}

function profileDrawerHTML(emp) {
  const sm = SHIFT_META[emp.shift] || SHIFT_META[1];
  const stats = employeeSeason(emp.id);
  const allCount = Store.state.employees.length;
  const totalPoints = stats.sum.points;
  const recent = stats.wins.slice().sort((a, b) => String(b.date + (b.createdAt || '')).localeCompare(String(a.date + (a.createdAt || '')))).slice(0, 7);

  const metricRows = CATEGORY_ORDER.map(id => {
    const cat = CATEGORIES[id];
    const m = stats.sum.metrics[id];
    const share = totalPoints > 0 ? Math.round((m.points / totalPoints) * 100) : 0;
    return `<div class="pd-metric" style="--c:${cat.color};--c-rgb:${cat.rgb}">
      <span class="pd-metric__ico">${icon(cat.icon)}</span>
      <div class="pd-metric__body">
        <div class="pd-metric__top"><span>${esc(cat.short)}</span><b>${fmtValue(id, m.value)} ${esc(cat.unit)}</b></div>
        <div class="pd-metric__bar"><i style="width:${share}%"></i></div>
        <div class="pd-metric__sub"><span>${m.wins} win${m.wins === 1 ? '' : 's'}</span><span>${fmtInt(m.points)} pts</span></div>
      </div>
    </div>`;
  }).join('');

  const timeline = recent.length ? recent.map(w => {
    const cat = CATEGORIES[w.categoryId];
    return `<div class="pd-win">
      <span class="pd-win__ico" style="--c:${cat.color};--c-rgb:${cat.rgb}">${icon(cat.icon)}</span>
      <div class="pd-win__main">
        <div class="pd-win__top"><strong>${esc(cat.short)} · ${fmtValue(w.categoryId, w.value)} ${esc(cat.unit)}</strong><span class="pd-win__pts">+${fmtInt(w.points)} pts</span></div>
        <p>${esc(w.note || 'No note added.')}</p>
        <div class="pd-win__meta"><span>${fmtDate(w.date)}</span>${statusChip(w.status, true)}</div>
      </div>
    </div>`;
  }).join('') : emptyState('bolt', 'No wins yet', 'No wins logged for this person yet.', '');

  return `
    <div class="drawer-head" style="--c:${sm.color};--c-rgb:${sm.rgb}">
      <button type="button" class="icon-btn drawer-close" data-action="close-drawer" aria-label="Close profile" data-drawer-autofocus>${icon('x')}</button>
      <span class="eyebrow">PERSON PROFILE // ${esc(seasonRangeLabel().toUpperCase())}</span>
      <div class="pd-identity">
        ${avatar(emp, 'xl')}
        <div class="pd-identity__text">
          <h2>${esc(emp.name)}</h2>
          <div class="badge-row">${roleBadge(emp.role)}${shiftChip(emp.shift)}</div>
        </div>
      </div>
      <div class="pd-rankline">${icon('trophy')} <span>Season rank <strong>#${stats.row ? stats.row.rank : '—'}</strong> of ${allCount}</span>${stats.pendingCount ? `<span class="pd-pending">${icon('clock')}${stats.pendingCount} pending</span>` : ''}</div>
    </div>
    <div class="drawer-body">
      <div class="pd-stats">
        <div><span>Strive Points</span><strong>${fmtInt(totalPoints)}</strong><small>${esc(seasonRangeLabel())}</small></div>
        <div><span>Approved Wins</span><strong>${fmtInt(stats.sum.wins)}</strong><small>${stats.pendingCount} waiting in my inbox</small></div>
        <div><span>Avg / Win</span><strong>${stats.sum.wins ? fmtInt(totalPoints / stats.sum.wins) : '0'}</strong><small>points per win</small></div>
      </div>
      <div class="pd-section-head"><h3>Metric Breakdown</h3><span>Share of points</span></div>
      <div class="pd-metrics">${metricRows}</div>
      <div class="pd-section-head"><h3>Recent Wins</h3><span>${stats.wins.length} total entries</span></div>
      <div class="pd-timeline">${timeline}</div>
    </div>
    <div class="drawer-foot">
      <button type="button" class="btn btn--ghost" data-action="edit-employee" data-id="${esc(emp.id)}" data-return-profile="1">${icon('edit')}<span>Edit</span></button>
      <button type="button" class="btn btn--gold" data-action="open-win" data-employee="${esc(emp.id)}">${icon('bolt')}<span>Log a Win</span></button>
    </div>`;
}

/* ============================================================
   REVIEW ACTIONS + UNDO
   ============================================================ */
function reviewWins(ids, nextStatus) {
  const idSet = new Set(ids || []);
  if (!idSet.size) return;
  const snapshots = [];
  const actIds = [];
  const names = [];
  let points = 0;
  const now = nowISO();
  Store.mutate(s => {
    s.wins.forEach(w => {
      if (!idSet.has(w.id) || w.status !== 'pending') return;
      snapshots.push({ id: w.id, status: w.status, reviewedAt: w.reviewedAt || null });
      w.status = nextStatus;
      w.reviewedAt = now;
      const emp = s.employees.find(e => e.id === w.employeeId);
      const cat = CATEGORIES[w.categoryId];
      const nm = emp ? emp.name : 'Person';
      if (nextStatus === 'approved') points += w.points;
      names.push(nm);
      const act = makeActivity(
        nextStatus === 'approved' ? 'approve' : 'reject',
        nextStatus === 'approved' ? `Approved ${cat.short} for ${nm} · +${w.points} pts` : `Returned ${cat.short} for ${nm} · needs more detail`,
        { winId: w.id }
      );
      actIds.push(act.id);
      s.activity.unshift(act);
    });
    s.activity = s.activity.slice(0, 200);
  });
  ids.forEach(id => App.local.queueSelected.delete(id));
  if (!snapshots.length) {
    refreshCurrentPage();
    toast('That win was already handled.', { type: 'info', icon: 'info' });
    return;
  }
  refreshCurrentPage();
  const undo = () => {
    Store.mutate(s => {
      snapshots.forEach(sn => {
        const w = s.wins.find(x => x.id === sn.id);
        if (w) { w.status = sn.status; w.reviewedAt = sn.reviewedAt; }
      });
      s.activity = s.activity.filter(a => !actIds.includes(a.id));
    });
    refreshCurrentPage();
    toast('Undone. The win is back in my inbox.', { type: 'info', icon: 'rotateCcw' });
  };
  let msg;
  if (snapshots.length === 1) {
    msg = nextStatus === 'approved' ? `Win approved for ${names[0]} · +${fmtInt(points)} pts` : `Win returned for ${names[0]}`;
  } else {
    msg = nextStatus === 'approved' ? `${snapshots.length} wins approved · +${fmtInt(points)} pts` : `${snapshots.length} wins returned`;
  }
  toast(msg, {
    type: nextStatus === 'approved' ? 'success' : 'info',
    icon: nextStatus === 'approved' ? 'checkCircle' : 'rotateCcw',
    action: { label: 'Undo', run: undo }
  });
}

/* ============================================================
   QR SUBMISSIONS (public form → my inbox)
   ============================================================ */
function qrCardHTML() {
  return `<section class="panel qr-panel" id="qr">
    <div class="qr-panel__code">
      <img src="assets/img/qr-submit.svg" width="220" height="220" alt="QR code that opens the win submission page" decoding="async">
      <span class="qr-panel__seal">${icon('inbox')} SCAN TO SEND A WIN</span>
    </div>
    <div class="qr-panel__body">
      <span class="section-kicker">QR INTAKE</span>
      <h2 class="qr-panel__title">Share this QR code</h2>
      <p class="qr-panel__desc">Anyone can scan this code with a phone camera. They enter their name, pick their shift, choose one or more categories, and send what they finished. Every submission lands in my inbox as a pending win. Nothing counts until I approve it.</p>
      <ol class="qr-steps">
        <li><span>1</span><div><strong>They scan</strong><small>The code opens the submission page. No login needed.</small></div></li>
        <li><span>2</span><div><strong>They send</strong><small>Name, shift, one or more categories, and an optional note.</small></div></li>
        <li><span>3</span><div><strong>I approve</strong><small>My tracker imports new sends on its own. I can also tap <em>Check for new</em>.</small></div></li>
      </ol>
      <div class="qr-link"><span>${icon('link')}</span><code id="qrLink">${esc(QR_TARGET)}</code></div>
      <div class="qr-actions">
        <button type="button" class="btn btn--gold btn--sm" data-action="check-submissions">${icon('refresh')}<span>Check for new</span></button>
        <button type="button" class="btn btn--ghost btn--sm" data-action="copy-qr-link">${icon('link')}<span>Copy link</span></button>
        <button type="button" class="btn btn--ghost btn--sm" data-action="print-qr">${icon('save')}<span>Print poster</span></button>
        <a class="btn btn--ghost btn--sm" href="assets/img/qr-submit.png" download="tts95-submit-qr.png">${icon('download')}<span>Download PNG</span></a>
      </div>
      <p class="qr-note">${icon('info')} The code opens <strong>submit.html</strong> on this site. If the site address changes, update <code>QR_TARGET</code> in app.js and reprint the poster.</p>
    </div>
  </section>`;
}

function printQrPoster() {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(frame);
  const doc = frame.contentDocument || frame.contentWindow.document;
  const origin = location.origin && location.origin !== 'null' ? location.origin : 'https://thrive-to-strive-95.vercel.app';
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Send a Win · QR Poster</title><style>
    @page { size: letter portrait; margin: 0.5in; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Arial, Helvetica, sans-serif; color: #0b1220; background: #fff; }
    .poster { max-width: 7.5in; margin: 0 auto; text-align: center; padding: 0.2in 0.15in; }
    .kicker { font-size: 12px; letter-spacing: 0.22em; font-weight: 800; color: #b06a00; }
    h1 { font-size: 46px; line-height: 1.02; margin: 12px 0 6px; text-transform: uppercase; letter-spacing: -0.01em; }
    h2 { font-size: 21px; margin: 0 0 20px; font-weight: 600; color: #23324a; }
    .code { display: inline-block; padding: 16px; border: 6px solid #03070f; border-radius: 18px; background: #fff; }
    .code img { display: block; width: 3.5in; height: 3.5in; }
    .steps { display: flex; justify-content: center; gap: 14px; margin: 24px 0 8px; padding: 0; list-style: none; text-align: left; }
    .steps li { flex: 1; max-width: 2.3in; font-size: 13px; line-height: 1.4; background: #f2f5fa; border-radius: 12px; padding: 10px 12px; }
    .steps b { display: block; font-size: 11px; letter-spacing: 0.14em; color: #b06a00; margin-bottom: 2px; }
    .cats { font-size: 13px; font-weight: 700; margin-top: 14px; color: #0b1220; }
    .url { font-size: 12px; color: #3d4b63; margin-top: 8px; word-break: break-all; }
    .foot { margin-top: 12px; font-size: 11px; color: #6a7890; letter-spacing: 0.08em; text-transform: uppercase; }
  </style></head><body><div class="poster">
    <div class="kicker">THRIVE TO STRIVE 95 · BUILDING 1195</div>
    <h1>Completed a win?</h1>
    <h2>Scan the code. Send it in. No login.</h2>
    <div class="code"><img src="${origin}/assets/img/qr-submit.png" alt="QR code"></div>
    <ol class="steps">
      <li><b>STEP 1</b>Scan with your phone camera.</li>
      <li><b>STEP 2</b>Enter your name and shift.</li>
      <li><b>STEP 3</b>Pick what you finished and send it.</li>
    </ol>
    <div class="cats">Overtime / Doubletime · Flow-to-Work · Safety WO Input · Safety WO Completed · RedZone Comments · Call to Play</div>
    <div class="url">${esc(QR_TARGET)}</div>
    <div class="foot">My tracker · ${esc(seasonRangeLabel())}</div>
  </div></body></html>`);
  doc.close();
  let fired = false;
  const go = () => {
    if (fired) return;
    fired = true;
    try { frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch (e) { toast('Could not open the print dialog.', { type: 'error' }); }
    setTimeout(() => { try { frame.remove(); } catch (e) { /* ignore */ } }, 60000);
  };
  const img = doc.querySelector('img');
  if (img && !img.complete) {
    img.onload = () => setTimeout(go, 40);
    img.onerror = () => setTimeout(go, 400);
    setTimeout(go, 1500);
  } else {
    setTimeout(go, 60);
  }
}

let qrCheckBusy = false;
async function checkQrSubmissions(manual) {
  if (qrCheckBusy || !App.authed || typeof CloudSync === 'undefined' || !CloudSync.CONFIGURED) return;
  qrCheckBusy = true;
  try {
    const rows = await CloudSync.fetchNewSubmissions();
    const invalid = [];   /* unusable rows: mark imported, nothing to save */
    const known = [];     /* rows whose win already exists on this device */
    const fresh = [];     /* rows to import now */
    rows.forEach(row => {
      const rowId = Number(row.id);
      if (!Number.isFinite(rowId)) return;
      const cat = CATEGORIES[row.category_id];
      const qty = Math.round(Number(row.qty));
      const name = String(row.name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const shift = [1, 2, 3, 4].includes(Number(row.shift)) ? Number(row.shift) : 1;
      const winId = `qr-${rowId}`;
      if (!cat || !name || !(qty > 0)) { invalid.push(rowId); return; }
      if (Store.state.wins.some(w => w.id === winId)) { known.push(rowId); return; }
      fresh.push({ row, cat, qty, name, shift, winId });
    });
    const mark = ids => Promise.all(ids.map(id => CloudSync.markSubmissionImported(id).catch(() => { /* a later check retries quietly */ })));
    if (invalid.length) await mark(invalid);
    if (fresh.length) {
      Store.mutate(s => {
        fresh.forEach(item => {
          const { row, cat, qty, name, shift, winId } = item;
          let emp = s.employees.find(e => e.name.trim().toLowerCase() === name.toLowerCase());
          if (!emp) {
            emp = { id: Store.newId('E', s.employees), name, shift, role: 'Technician' };
            s.employees.push(emp);
          }
          const value = normalizeValue(cat.id, qty);
          const points = calcPoints(cat.id, value);
          const sent = new Date(row.created_at);
          /* Use the local calendar day of the send, not the UTC day. */
          let date = isNaN(sent.getTime()) ? TODAY_ISO : localISODate(sent);
          const qb = winDateBounds();
          if (date > qb.max || date < qb.min) date = qb.notOpen ? TODAY_ISO : qb.value;
          s.wins.push({
            id: winId, employeeId: emp.id, categoryId: cat.id, value, points,
            note: String(row.note || '').trim().slice(0, 240), date, status: 'pending', source: 'qr',
            createdAt: row.created_at || nowISO(), reviewedAt: null
          });
          s.activity.unshift(makeActivity('win', `QR submission from ${emp.name}: ${cat.short} · ${fmtInt(points)} pts awaiting my call`, { winId, employeeId: emp.id, categoryId: cat.id }));
        });
        s.activity = s.activity.slice(0, 200);
      });
      renderPage({ preserve: true });
      const msg = fresh.length === 1 ? '1 new QR win is waiting in my inbox.' : `${fresh.length} new QR wins are waiting in my inbox.`;
      toast(msg, {
        type: 'success', icon: 'inbox',
        action: { label: 'Open inbox', run: () => {
          if ((document.body.dataset.page || '') === 'review') {
            const el = document.getElementById('inbox');
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else { navigate('review.html#inbox', { focus: true }); }
        } }
      });
    } else if (manual) {
      toast('No new QR submissions.', { type: 'info', icon: 'inbox' });
    }
    /* Durability: save the new wins to Supabase FIRST, then mark the rows as imported.
       If the save fails or the tab closes, the rows stay "new" and are imported again
       on the next check, so a submission is never lost. */
    if (fresh.length || known.length) {
      await CloudSync.push();
      await mark(fresh.map(item => Number(item.row.id)).concat(known));
    }
  } catch (err) {
    if (manual) toast((err && err.message) || 'Could not check for QR submissions.', { type: 'error', icon: 'alertTriangle' });
  } finally {
    qrCheckBusy = false;
  }
}

/* ============================================================
   IN-APP NAVIGATION (single-document app)
   Every tracker screen lives in this one document. Tapping a tab swaps
   the screen in place and updates the URL, so the app never reloads, never
   rebuilds the shell, and never flashes black between screens.
   ============================================================ */
function currentPageId() {
  return document.body.dataset.page || pageFromPath(location.pathname) || 'command';
}
function pageFromPath(pathname) {
  let seg = '';
  try { seg = decodeURIComponent(String(pathname || '').split('/').pop() || ''); }
  catch (e) { seg = String(pathname || '').split('/').pop() || ''; }
  seg = seg.toLowerCase();
  if (!seg || seg === 'index' || seg === 'index.html') return 'command';
  const file = seg.indexOf('.') === -1 ? seg + '.html' : seg;
  return Object.prototype.hasOwnProperty.call(PAGE_BY_FILE, file) ? PAGE_BY_FILE[file] : null;
}
function pageTitle(page) {
  return (PAGE_META[page] || PAGE_META.command).title + ' · Thrive To Strive 95';
}
/* Jump the viewport with zero animation, even though the page uses smooth scrolling.
   behavior:'instant' is honored right away; the CSS override fallback covers older browsers. */
function setScrollInstant(top) {
  const y = Math.max(0, Math.round(Number(top) || 0));
  try { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); } catch (e) { /* older browser */ }
  if (Math.abs(window.scrollY - y) > 1) {
    const root = document.documentElement;
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    try { window.scrollTo(0, y); } catch (e) { /* ignore */ }
    /* Keep the override until the browser has applied the jump. */
    requestAnimationFrame(() => { root.style.scrollBehavior = prev; });
  }
}
function scrollMarginTop(el) {
  try { return parseFloat(getComputedStyle(el).scrollMarginTop) || 0; } catch (e) { return 0; }
}
function updateShellPage(page) {
  const meta = PAGE_META[page] || PAGE_META.command;
  document.querySelectorAll('.nav-item').forEach(a => {
    const on = a.getAttribute('href') === meta.file;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const crumb = document.querySelector('.topbar__page');
  if (crumb) crumb.textContent = meta.title;
  updateAccountChip();
  updatePendingBadges();
}
function resetPageLocals() {
  const l = App.local;
  l.lbSearch = '';
  l.metricStatus = 'all';
  l.metricSearch = '';
  l.metricPage = 1;
  l.queueTab = 'pending';
  l.queueSearch = '';
  l.queuePage = 1;
  l.queueSelected.clear();
  l.rosterSearch = '';
  l.rosterShift = 'all';
  l.rosterRole = 'all';
  l.pendingImport = null;
  l.editReturnProfile = null;
  l.currentProfileId = null;
  if (!CATEGORIES[l.metricId]) l.metricId = 'ftw';
}
/* Close anything that floats above the page before the screen changes. */
function closeTransientUI() {
  if (Modal.isOpen()) Modal.close();
  if (Drawer.isOpen()) Drawer.close();
  toggleSidebar(false);
}
/* Draw one screen inside the existing document. No page reload. */
function showPage(page, opts) {
  const o = opts || {};
  const main = document.getElementById('main');
  if (!main) return;
  resetPageLocals();
  if (page === 'metrics' && App.filters.category !== 'all' && CATEGORIES[App.filters.category]) App.local.metricId = App.filters.category;
  TTS.state.metricId = App.local.metricId;
  closeTransientUI();
  document.body.dataset.page = page;
  document.title = pageTitle(page);
  updateShellPage(page);
  renderPage({ instant: true });
  const hashEl = hashTargetEl();
  if (hashEl) jumpToHashTarget(hashEl, true);
  else setScrollInstant(o.scrollY || 0);
  if (o.focus) { try { main.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
}
/* Swap screens in place: update the URL, then draw the page. */
function navigate(target, opts) {
  const o = opts || {};
  let url;
  try { url = new URL(target, location.href); } catch (e) { return; }
  if (url.origin !== location.origin) { location.href = url.href; return; }
  const page = pageFromPath(url.pathname);
  if (!page) { location.href = url.href; return; }
  if (!App.authed) { location.href = url.href; return; }
  const pageNow = currentPageId();
  const curURL = location.pathname + location.search + location.hash;
  const nextURL = url.pathname + url.search + url.hash;
  /* Remember where this screen was so Back returns to the same spot. */
  try { history.replaceState(Object.assign({}, history.state || {}, { page: pageNow, scrollY: Math.round(window.scrollY) }), '', curURL); } catch (e) { /* ignore */ }
  if (page === pageNow && nextURL === curURL) {
    /* Tapping the tab I am already on: jump back to the top. */
    closeTransientUI();
    if (url.hash) { const el = hashTargetEl(); if (el) jumpToHashTarget(el, true); }
    else {
      try { history.replaceState({ page, scrollY: 0 }, '', curURL); } catch (e) { /* ignore */ }
      setScrollInstant(0);
    }
    return;
  }
  try { history.pushState({ page, scrollY: 0 }, '', nextURL); } catch (e) { location.href = nextURL; return; }
  showPage(page, { scrollY: 0, focus: o.focus !== false });
}
/* Keep the current scroll spot in this history entry so Back, Forward, and a
   reload return to the same place on the screen. */
function saveScrollToHistory() {
  try {
    if (!App.authed) return;
    history.replaceState(Object.assign({}, history.state || {}, { page: currentPageId(), scrollY: Math.max(0, Math.round(window.scrollY)) }), '', location.href);
  } catch (e) { /* ignore */ }
}
let scrollSaveTimer = 0;
function rememberScrollSoon() {
  if (scrollSaveTimer) return;
  scrollSaveTimer = setTimeout(() => { scrollSaveTimer = 0; saveScrollToHistory(); }, 120);
}
/* Browser Back and Forward: draw the screen that matches the URL. */
function handlePopState() {
  const page = pageFromPath(location.pathname);
  if (!page) { location.reload(); return; }
  closeTransientUI();
  if (!App.authed) {
    document.body.dataset.page = page;
    document.title = pageTitle(page);
    updateShellPage(page);
    return;
  }
  const st = history.state || {};
  showPage(page, { scrollY: typeof st.scrollY === 'number' ? st.scrollY : 0 });
}
/* Links inside the app switch screens in place. Real page loads stay for
   submit.html, downloads, new-tab clicks, and modified clicks. */
function handleInternalLink(e, link) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return false;
  if (link.hasAttribute('data-action')) return false;
  const raw = link.getAttribute('href');
  if (!raw || raw.charAt(0) === '#') return false;
  if (/^(mailto:|tel:|sms:|blob:|data:|javascript:)/i.test(raw)) return false;
  let url;
  try { url = new URL(link.href, location.href); } catch (err) { return false; }
  if (url.origin !== location.origin) return false;
  const page = pageFromPath(url.pathname);
  if (!page) return false;
  if (!App.authed) return false;
  e.preventDefault();
  navigate(url.href, { focus: true });
  return true;
}

/* ============================================================
   PAGE RENDERING
   ============================================================ */
function renderPage(opts) {
  const o = opts || {};
  /* A saved period can disappear when the tracking window changes; fall back to Full Season. */
  if (!hasPeriod(App.filters.period)) { App.filters.period = 'ytd'; saveFilters(); }
  updateSeasonStrip();
  const page = document.body.dataset.page || 'command';
  const main = document.getElementById('main');
  if (!main) return;
  const fn = TTS.pages[page];
  const y = window.scrollY;
  main.classList.toggle('no-anim', !!o.preserve || !!o.instant);
  if (fn) {
    try { main.innerHTML = fn(); }
    catch (err) {
      console.error('Page render failed:', err);
      main.innerHTML = `<div class="page"><div class="panel">${emptyState('alertTriangle', 'This page could not be drawn', esc(err.message || 'Unexpected error'))}</div></div>`;
    }
  } else {
    main.innerHTML = `<div class="page"><div class="panel">${emptyState('compass', 'Page not found', 'This page is not registered.')}</div></div>`;
  }
  updatePendingBadges();
  if (o.preserve && typeof window.scrollTo === 'function') window.scrollTo(0, y);
}

function refreshCurrentPage() { renderPage({ preserve: true }); }

/* ============================================================
   BASE ACTIONS
   ============================================================ */
Object.assign(TTS.actions, {
  'install-app': async () => {
    if (installPrompt) {
      try {
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') toast('App installed. Open Thrive To Strive 95 from your home screen.', { type: 'success', icon: 'download' });
      } catch (err) { /* the browser can dismiss the prompt */ }
      installPrompt = null;
      return;
    }
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    toast(isIOS ? 'On iPhone or iPad: tap the Share button, then Add to Home Screen.' : 'Open your browser menu and choose Install app or Add to Home screen.', { type: 'info', icon: 'download', duration: 7000 });
  },
  'toggle-sidebar': () => toggleSidebar(),
  'close-sidebar': () => toggleSidebar(false),
  'close-modal': () => Modal.close(),
  'close-drawer': () => Drawer.close(),
  'open-win': el => {
    const employeeId = el.dataset.employee || '';
    const categoryId = el.dataset.cat || '';
    if (Drawer.isOpen()) Drawer.close();
    openWinModal({ employeeId, categoryId });
  },
  'open-add-employee': () => openEmployeeModal(null),
  'edit-employee': el => {
    const id = el.dataset.id;
    const fromProfile = el.dataset.returnProfile === '1' || Drawer.isOpen();
    if (Drawer.isOpen()) Drawer.close();
    openEmployeeModal(id, { returnProfile: fromProfile });
  },
  'open-profile': el => openProfileDrawer(el.dataset.id),
  'approve-win': el => reviewWins([el.dataset.id], 'approved'),
  'reject-win': el => reviewWins([el.dataset.id], 'rejected'),
  'pick-metric': el => {
    const cat = el.dataset.cat;
    App.filters.category = App.filters.category === cat ? 'all' : cat;
    saveFilters();
    App.local.queueSelected.clear();
    App.local.queuePage = 1;
    renderPage({ preserve: true });
  },
  'pick-period': el => setPeriod(el.dataset.period),
  'reset-filters': () => {
    App.filters = Object.assign({}, DEFAULT_FILTERS);
    saveFilters();
    App.local.queueSelected.clear();
    App.local.queuePage = 1;
    renderPage({ preserve: true });
  },
  'win-step': el => {
    const form = document.getElementById('winForm');
    if (!form) return;
    const cat = CATEGORIES[form.winCat.value] || CATEGORIES.ftw;
    const dir = Number(el.dataset.step) || 1;
    const cur = parseFloat(form.winValue.value) || 0;
    let next = Math.round((cur + dir * cat.step) * 100) / 100;
    next = Math.max(cat.step, next);
    form.winValue.value = normalizeValue(cat.id, next);
    updateWinPreview();
  },
  'check-submissions': () => checkQrSubmissions(true),
  'copy-qr-link': async () => {
    const link = QR_TARGET;
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(link); ok = true; }
    } catch (e) { ok = false; }
    if (!ok) {
      const tmp = document.createElement('textarea');
      tmp.value = link; tmp.setAttribute('readonly', ''); tmp.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(tmp); tmp.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      tmp.remove();
    }
    toast(ok ? 'Submit link copied.' : 'Copy failed. Select the link text and copy it.', { type: ok ? 'success' : 'error', icon: 'link' });
  },
  'print-qr': () => printQrPoster(),
  'auth-magic': () => requestAuthEmail('magic'),
  'auth-forgot': () => requestAuthEmail('recovery'),
  'auth-retry': () => { startBootWatch(); enterApp(); },
  'sign-out': () => openSignOutConfirm(),
  'sign-out-confirm': async () => {
    Modal.close();
    closeTransientUI();
    App.authed = false;
    try { await CloudSync.signOut(); } catch (e) { /* session is cleared locally either way */ }
    showAuthGate({});
  }
});

/* ============================================================
   GLOBAL EVENT DELEGATION
   ============================================================ */
function bindGlobalEvents() {
  document.addEventListener('click', e => {
    const toastAct = e.target.closest('[data-toast-act]');
    if (toastAct) {
      const id = toastAct.dataset.toastAct;
      const action = App.toastActions.get(id);
      dismissToast(id);
      if (action && typeof action.run === 'function') action.run();
      return;
    }
    const toastClose = e.target.closest('[data-toast-close]');
    if (toastClose) { dismissToast(toastClose.dataset.toastClose); return; }

    const link = e.target.closest ? e.target.closest('a[href]') : null;
    if (link && handleInternalLink(e, link)) return;

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    const fn = TTS.actions[action];
    if (fn) {
      if (el.tagName === 'A') e.preventDefault();
      fn(el, e);
    }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches && t.matches('[data-filter]')) {
      const key = t.dataset.filter;
      if (key === 'period') { setPeriod(t.value); return; }
      App.filters[key] = t.value;
      saveFilters();
      App.local.queueSelected.clear();
      App.local.queuePage = 1;
      App.local.metricPage = 1;
      renderPage({ preserve: true });
      return;
    }
    if (t.matches && t.matches('[data-metric-status]')) {
      App.local.metricStatus = t.value;
      App.local.metricPage = 1;
      renderPage({ preserve: true });
      return;
    }
    TTS.changeHandlers.forEach(fn => { try { fn(t, e); } catch (err) { console.error(err); } });
  });

  document.addEventListener('input', e => {
    const t = e.target;
    if (!t.matches || !t.matches('[data-search]')) return;
    const key = t.dataset.search;
    const val = t.value;
    const pos = t.selectionStart;
    if (key === 'lbSearch') App.local.lbSearch = val;
    else if (key === 'rosterSearch') App.local.rosterSearch = val;
    else if (key === 'metricSearch') { App.local.metricSearch = val; App.local.metricPage = 1; }
    else if (key === 'queueSearch') { App.local.queueSearch = val; App.local.queuePage = 1; }
    else return;
    renderPage({ preserve: true });
    const next = document.querySelector(`[data-search="${key}"]`);
    if (next) {
      next.focus();
      try { next.setSelectionRange(pos, pos); } catch (err) { /* ignore */ }
    }
  });

  document.addEventListener('submit', e => {
    const form = e.target;
    if (form.id === 'winForm') { e.preventDefault(); submitWinForm(form); return; }
    if (form.id === 'employeeForm') { e.preventDefault(); submitEmployeeForm(form); return; }
    if (form.id === 'authForm') { e.preventDefault(); handlePasswordSignIn(form); return; }
    TTS.submitHandlers.forEach(fn => {
      if (form.dataset.submitHandled === '1') return;
      try {
        const handled = fn(form, e);
        if (handled) { e.preventDefault(); form.dataset.submitHandled = '1'; setTimeout(() => { delete form.dataset.submitHandled; }, 0); }
      } catch (err) { console.error(err); }
    });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (Modal.isOpen()) { Modal.close(); return; }
      if (Drawer.isOpen()) { Drawer.close(); return; }
      if (document.body.classList.contains('sidebar-open')) toggleSidebar(false);
      return;
    }
    if (e.key === 'Tab') {
      const root = Modal.isOpen()
        ? document.querySelector('#modalRoot .modal')
        : Drawer.isOpen() ? document.querySelector('#drawerRoot .drawer') : null;
      if (!root) return;
      const focusables = [...root.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter(el => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  document.addEventListener('pointermove', e => {
    const tip = document.getElementById('chartTip');
    if (!tip) return;
    const hit = e.target.closest ? e.target.closest('[data-chart-i]') : null;
    const wrap = tip.closest('.chart-wrap');
    if (!hit || !wrap || !wrap.contains(hit) || !App.chart) { tip.hidden = true; return; }
    const i = Number(hit.dataset.chartI);
    const row = App.chart.series[i];
    if (!row) { tip.hidden = true; return; }
    const cat = App.chart.catId !== 'all' ? CATEGORIES[App.chart.catId] : null;
    const valueText = cat ? `${fmtValue(cat.id, row.value)} ${cat.unit}` : `${fmtInt(row.points)} pts`;
    tip.innerHTML = `<div class="chart-tip__head"><span>${esc(row.shortFull || (row.label + ' ' + row.year))}</span><strong>${valueText}</strong></div>
      <div class="chart-tip__row">${cat ? `<span>${fmtInt(row.points)} Strive Points</span>` : `<span>${fmtCompact(row.value)} pts</span>`}<span>${row.wins} approved win${row.wins === 1 ? '' : 's'}</span></div>`;
    tip.hidden = false;
    const wr = wrap.getBoundingClientRect();
    const hr = hit.getBoundingClientRect();
    let left = hr.left - wr.left + hr.width / 2 - tip.offsetWidth / 2;
    left = Math.max(8, Math.min(wr.width - tip.offsetWidth - 8, left));
    tip.style.left = left + 'px';
    tip.style.top = '6px';
  });

  window.addEventListener('tts:supabase', () => {
    updateAccountChip();
    const cs = (typeof CloudSync !== 'undefined') ? CloudSync.info() : null;
    if (App.authed && cs && cs.configured && !cs.signedIn) {
      App.authed = false;
      App.lastCloudError = '';
      closeTransientUI();
      showAuthGate({ notice: { type: 'info', text: cs.message || 'Your session ended. Sign in again to keep working.' } });
      return;
    }
    /* Saving is silent while it works. A failed save is worth one clear message. */
    if (App.authed && cs && cs.status === 'error' && cs.message) {
      if (App.lastCloudError !== cs.message) {
        App.lastCloudError = cs.message;
        toast('Could not save your change. ' + cs.message, { type: 'error', icon: 'alertTriangle', duration: 7000 });
      }
    } else if (cs && cs.status !== 'error') {
      App.lastCloudError = '';
    }
  });
}

/* ============================================================
   AUTH GATE + CLOUD BOOT
   ============================================================ */
function authNoticeHTML(n) {
  if (!n) return '';
  const tone = n.type === 'error' ? 'error' : n.type === 'info' ? 'info' : 'ok';
  const ico = tone === 'error' ? 'alertTriangle' : tone === 'info' ? 'info' : 'checkCircle';
  return `<div class="auth-gate__notice auth-gate__notice--${tone}" role="${tone === 'error' ? 'alert' : 'status'}">${icon(ico)}<span>${esc(n.text)}</span></div>`;
}

function authGateHTML(o) {
  const opts = o || {};
  const cs = (typeof CloudSync !== 'undefined') ? CloudSync.info() : { configured: false, host: '', masterEmail: '', lastEmail: '' };
  const email = cs.lastEmail || cs.masterEmail || '';
  const notice = opts.notice || App.authNotice || null;
  const slot = authNoticeHTML(notice) + (opts.retry ? `<button type="button" class="btn btn--gold btn--block auth-gate__retry" data-action="auth-retry">${icon('refresh')}<span>Try again</span></button>` : '');
  let body;
  if (!cs.configured) {
    body = `<div class="auth-gate__notice auth-gate__notice--error" role="alert">${icon('alertTriangle')}<span>The tracker is not configured. Open assets/js/config.js and set supabaseUrl, supabaseAnonKey, and masterEmail.</span></div>`;
  } else {
    body = `<div class="auth-gate__slot">${slot}</div>
    <form id="authForm" class="auth-gate__form" novalidate autocomplete="on">
      <label class="field">
        <span class="field__label">Email</span>
        <span class="field__control auth-gate__locked auth-gate__locked--input">${icon('shield')}<input type="email" name="email" id="authEmail" value="${esc(email)}" placeholder="you@example.com" autocomplete="username" aria-label="Email" ${!opts.retry && !email ? 'autofocus' : ''}></span>
      </label>
      <label class="field">
        <span class="field__label">Password</span>
        <input class="input" type="password" name="password" id="authPassword" placeholder="Enter your password" autocomplete="current-password" ${!opts.retry && email ? 'autofocus' : ''}>
      </label>
      <p class="form-error" id="authError" role="alert" hidden></p>
      <button type="submit" class="btn btn--gold btn--block auth-gate__submit" id="authSubmit">${icon('power')}<span>Sign in</span></button>
    </form>
    <div class="auth-gate__divider"><span>or</span></div>
    <button type="button" class="btn btn--ghost btn--block" data-action="auth-magic" id="authMagic">${icon('bolt')}<span>Email me a sign-in link</span></button>
    <div class="auth-gate__links">
      <button type="button" class="text-btn" data-action="auth-forgot">${icon('refresh')}Forgot password?</button>
      <span class="auth-gate__hint">First time here? Use the sign-in link, then set your password in Data Vault → Master Users.</span>
    </div>`;
  }
  return `<div class="auth-gate__bg" aria-hidden="true"></div>
    <div class="auth-gate__panel" role="dialog" aria-modal="true" aria-label="Sign in">
      <div class="auth-gate__brand">
        <span class="auth-gate__badge"><img src="assets/img/mascot-badge.webp" width="64" height="64" alt="" decoding="async"></span>
        <span class="auth-gate__brandtxt"><span class="auth-gate__kicker">BUILDING 1195 · ${esc(seasonRangeLabel().toUpperCase())}</span><span class="auth-gate__wordmark">THRIVE TO <b>STRIVE 95</b></span></span>
      </div>
      <div class="auth-gate__head">
        <span class="auth-gate__lock">${icon('lock')}</span>
        <span class="eyebrow eyebrow--gold">MY TRACKER · MASTER ACCESS</span>
        <h1>Sign in to my tracker</h1>
        <p>Use your master email and password to open my tracker on this device.</p>
      </div>
      ${body}
    </div>`;
}

function authGateEl() {
  let el = document.getElementById('authGate');
  if (!el) {
    el = document.createElement('div');
    el.id = 'authGate';
    el.className = 'auth-gate';
    document.body.appendChild(el);
  }
  return el;
}

function showAuthGate(opts) {
  const o = opts || {};
  stopBootWatch();
  initialScrollY = 0;
  App.authed = false;
  if (!o.keepNotice) App.authNotice = o.notice || null;
  document.body.classList.remove('auth-pending');
  document.body.classList.add('auth-locked');
  const el = authGateEl();
  el.innerHTML = authGateHTML({ notice: o.notice || null, retry: !!o.retry });
  el.hidden = false;
  requestAnimationFrame(() => {
    const f = el.querySelector('[autofocus]') || el.querySelector('#authEmail') || el.querySelector('.auth-gate__panel button');
    if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  });
}

function hideAuthGate() {
  stopBootWatch();
  const el = document.getElementById('authGate');
  if (el) { el.hidden = true; el.innerHTML = ''; }
  document.body.classList.remove('auth-locked');
  document.body.classList.remove('auth-pending');
}

function setAuthNotice(notice) {
  App.authNotice = notice || null;
  const slot = document.querySelector('#authGate .auth-gate__slot');
  if (slot) slot.innerHTML = authNoticeHTML(App.authNotice);
}

async function requestAuthEmail(kind) {
  const magicBtn = document.getElementById('authMagic');
  const errEl = document.getElementById('authError');
  const emailInput = document.getElementById('authEmail');
  const email = emailInput ? String(emailInput.value || '').trim() : '';
  if (errEl) errEl.hidden = true;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    if (emailInput) { try { emailInput.focus(); } catch (e) { /* ignore */ } }
    showFormError('authError', 'Enter your email address first.');
    return;
  }
  if (magicBtn) magicBtn.disabled = true;
  try {
    if (kind === 'magic') {
      const em = await CloudSync.sendMagicLink(email);
      setAuthNotice({ type: 'ok', text: 'Sign-in link sent to ' + em + '. Open that email on this device and tap the link. It works once and expires soon.' });
    } else {
      const em = await CloudSync.sendRecovery(email);
      setAuthNotice({ type: 'ok', text: 'Password reset link sent to ' + em + '. Open the email and follow the link to choose a new password.' });
    }
  } catch (err) {
    setAuthNotice({ type: 'error', text: (err && err.message) || 'Could not send the email. Try again in a moment.' });
  }
  if (magicBtn) magicBtn.disabled = false;
}

async function handlePasswordSignIn(form) {
  const errEl = document.getElementById('authError');
  if (errEl) errEl.hidden = true;
  const email = String(form.email.value || '').trim();
  const pw = String(form.password.value || '');
  if (!email) { showFormError('authError', 'Enter your email address.'); return; }
  if (!pw) { showFormError('authError', 'Enter your password, or choose Email me a sign-in link.'); return; }
  const btn = document.getElementById('authSubmit');
  if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
  try {
    await CloudSync.signInWithPassword(email, pw);
    await enterApp();
  } catch (err) {
    showFormError('authError', (err && err.message) || 'Sign-in failed. Try again.');
    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
    form.password.value = '';
    try { form.password.focus(); } catch (e) { /* ignore */ }
    return;
  }
  if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
}

/* Load the tracker into memory, then show the app. Runs after every sign-in. */
async function enterApp() {
  let row = null;
  try {
    row = await CloudSync.fetchState();
    if (row && row.data) {
      Store.replaceAll(row.data, 'cloud-load');
    } else {
      /* First run for this project: create the workspace row with the empty roster. */
      Store.commit('cloud-load');
      await CloudSync.push();
    }
  } catch (err) {
    const isAuth = err && err.name === 'AuthError';
    showAuthGate({
      notice: { type: 'error', text: isAuth ? (err.message || 'Your session ended. Sign in again.') : ('Could not load my tracker. ' + ((err && err.message) || 'Check your connection and try again.')) },
      retry: !isAuth
    });
    return;
  }
  App.authed = true;
  App.authNotice = null;
  App.lastCloudError = '';
  /* A fresh sign-in starts clean: no stale dialog, drawer, sidebar, search, or selection. */
  closeTransientUI();
  resetPageLocals();
  const page = pageFromPath(location.pathname) || currentPageId();
  document.body.dataset.page = page;
  document.title = pageTitle(page);
  const wantNew = new URLSearchParams(location.search).get('action') === 'new';
  const restoreY = wantNew ? 0 : initialScrollY;
  initialScrollY = 0;
  if (wantNew) { try { history.replaceState({ page, scrollY: 0 }, '', location.pathname + location.hash); } catch (e) { /* ignore */ } }
  updateShellPage(page);
  renderPage({ instant: true });
  scrollToHashTarget(true);
  if (!location.hash && restoreY) setScrollInstant(restoreY);
  hideAuthGate();
  if (wantNew) openWinModal({});
  if (App.recoveryPending) { App.recoveryPending = false; openRecoveryModal(); }
  setTimeout(() => { checkQrSubmissions(false); }, 500);
}

/* Jump to the section named in the URL hash (#master, #values, #scoring…) once the page has rendered. */
function hashTargetEl() {
  const raw = String(location.hash || '').replace(/^#/, '');
  if (!raw) return null;
  let id = raw;
  try { id = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
  return document.getElementById(id);
}
function jumpToHashTarget(el, instant) {
  if (!el) return;
  if (instant) {
    setScrollInstant(window.scrollY + el.getBoundingClientRect().top - scrollMarginTop(el));
    return;
  }
  try { el.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (e) { el.scrollIntoView(); }
}
function scrollToHashTarget(instant) {
  const el = hashTargetEl();
  if (!el) return;
  if (instant === true) { jumpToHashTarget(el, true); return; }
  requestAnimationFrame(() => jumpToHashTarget(el));
}

/* A slow or stalled network must never leave the cold-start splash up forever.
   If opening the tracker takes more than 12 seconds, show the sign-in screen with Retry. */
let bootWatchTimer = 0;
function stopBootWatch() {
  if (bootWatchTimer) { clearTimeout(bootWatchTimer); bootWatchTimer = 0; }
}
function startBootWatch() {
  stopBootWatch();
  bootWatchTimer = setTimeout(() => {
    bootWatchTimer = 0;
    if (App.authed) return;
    showAuthGate({
      notice: { type: 'info', text: 'This is taking longer than expected. Check your internet connection, then try again.' },
      retry: true
    });
  }, 12000);
}

async function bootAuth() {
  if (typeof CloudSync === 'undefined' || !CloudSync.CONFIGURED) { showAuthGate({}); return; }
  /* Restore the saved session quietly. The app waits behind body.auth-pending and the
     boot splash until the tracker is ready, so the sign-in panel never flashes. */
  startBootWatch();
  let res;
  try { res = await CloudSync.restoreSession(); }
  catch (err) {
    showAuthGate({
      notice: { type: 'error', text: (err && err.message) || 'Could not open the tracker. Check your internet connection and try again.' },
      retry: true
    });
    return;
  }
  if (res.signedIn) {
    App.recoveryPending = !!res.recovery;
    await enterApp();
    if (res.notice && res.notice.text && App.authed) toast(res.notice.text, { type: res.notice.type === 'error' ? 'error' : 'info', icon: 'info', duration: 7000 });
    return;
  }
  showAuthGate({ notice: res.error ? { type: 'error', text: res.error } : (res.notice || null) });
}

function openSignOutConfirm() {
  Modal.open(`<div class="modal-head">
      <span class="modal-head__ico">${icon('power')}</span>
      <div class="modal-head__copy"><span class="eyebrow">MASTER ACCESS</span><h2>Sign out?</h2><p>This device will lock and return to the sign-in screen.</p></div>
      <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <div class="confirm-body"><p class="confirm-copy">You need your password or a new email sign-in link to sign in again.</p></div>
    <div class="modal-foot">
      <button type="button" class="btn btn--ghost" data-action="close-modal">Cancel</button>
      <button type="button" class="btn btn--gold" data-action="sign-out-confirm">${icon('power')}<span>Sign out</span></button>
    </div>`, { size: 'md', label: 'Sign out' });
}

function openRecoveryModal() {
  const cs = CloudSync.info();
  const email = cs.email || cs.masterEmail || '';
  Modal.open(`<div class="modal-head">
      <span class="modal-head__ico">${icon('lock')}</span>
      <div class="modal-head__copy"><span class="eyebrow">MASTER ACCOUNT</span><h2>Set a new master password</h2><p>Your reset link for ${esc(email)} worked. Choose a password you can use on every device.</p></div>
      <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <form id="recoveryForm" class="employee-form" novalidate autocomplete="off">
      <label class="field"><span class="field__label">New password</span><input class="input" type="password" name="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters" required autofocus></label>
      <label class="field"><span class="field__label">Confirm password</span><input class="input" type="password" name="confirm" minlength="8" autocomplete="new-password" placeholder="Type it again" required></label>
      <p class="field__help">${icon('info')} Use this password on any device that opens the tracker.</p>
      <p class="form-error" id="recoveryError" role="alert" hidden></p>
      <div class="modal-foot">
        <button type="button" class="btn btn--ghost" data-action="close-modal">Later</button>
        <button type="submit" class="btn btn--gold">${icon('lock')}<span>Save password</span></button>
      </div>
    </form>`, { size: 'md', label: 'Set a new master password' });
}

TTS.submitHandlers.push(form => {
  if (form.id !== 'recoveryForm') return false;
  const errEl = document.getElementById('recoveryError');
  if (errEl) errEl.hidden = true;
  const pw = String(form.password.value || '');
  const pw2 = String(form.confirm.value || '');
  if (pw.length < 8) { showFormError('recoveryError', 'Use at least 8 characters for the master password.'); return true; }
  if (pw !== pw2) { showFormError('recoveryError', 'The two passwords do not match.'); return true; }
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  CloudSync.updatePassword(pw).then(() => {
    Modal.close();
    toast('Password saved. You can now sign in with your email and password on any device.', { type: 'success', icon: 'lock', duration: 6500 });
  }).catch(err => {
    if (btn) btn.disabled = false;
    showFormError('recoveryError', (err && err.message) || 'Could not save the password. Try again.');
  });
  return true;
});

/* ============================================================
   INIT
   ============================================================ */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (location.protocol !== 'https:' && !local) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline cache is optional */ });
  });
}
/* Delete tracker data left in this browser by the old HTML version. The app is
   cloud-only now: the login session and the last sign-in email are the only tts95
   keys allowed in localStorage. */
function cleanLegacyLocalData() {
  try {
    const keep = ['tts95.session.v1', 'tts95.lastEmail.v1'];
    const drop = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf('tts95.') === 0 && keep.indexOf(k) === -1) drop.push(k);
    }
    drop.forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
  } catch (e) { /* storage can be blocked; sign-in still works */ }
}
/* Pick up changes saved by another master user on another device when I come back to
   the tab. Skipped while a dialog, drawer, or form field is in use. */
let newerCheckBusy = false;
async function checkForNewerCloudData() {
  if (newerCheckBusy || !App.authed || typeof CloudSync === 'undefined' || !CloudSync.CONFIGURED) return;
  if (Modal.isOpen() || Drawer.isOpen()) return;
  const ae = document.activeElement;
  if (ae && ae.matches && ae.matches('input, textarea, select')) return;
  const cs = CloudSync.info();
  if (cs.pendingSave || cs.status === 'saving' || cs.status === 'loading') return;
  newerCheckBusy = true;
  try {
    const res = await CloudSync.checkForNewerState();
    if (res && res.updated && res.data) {
      Store.replaceAll(res.data, 'cloud-load');
      App.local.queueSelected.clear();
      updatePendingBadges();
      renderPage({ preserve: true });
    }
  } catch (e) { /* quiet: the next check tries again */ }
  newerCheckBusy = false;
}
function initApp() {
  cleanLegacyLocalData();
  /* One document for every screen: I control scroll restoration for Back and Forward. */
  if ('scrollRestoration' in history) { try { history.scrollRestoration = 'manual'; } catch (e) { /* ignore */ } }
  const firstPage = pageFromPath(location.pathname) || document.body.dataset.page || 'command';
  const prior = history.state;
  initialScrollY = prior && prior.page === firstPage && typeof prior.scrollY === 'number' ? prior.scrollY : Math.round(window.scrollY);
  try { history.replaceState({ page: firstPage, scrollY: initialScrollY }, '', location.href); } catch (e) { /* ignore */ }
  renderShell();
  bindGlobalEvents();
  /* Another master saved while this device was mid-change: push() merged both copies. Redraw quietly. */
  window.addEventListener('tts:tracker-merged', () => {
    if (!App.authed) return;
    App.local.queueSelected.clear();
    updatePendingBadges();
    renderPage({ preserve: true });
  });
  window.addEventListener('hashchange', () => scrollToHashTarget());
  window.addEventListener('popstate', handlePopState);
  window.addEventListener('scroll', rememberScrollSoon, { passive: true });
  window.addEventListener('pagehide', () => { if (scrollSaveTimer) { clearTimeout(scrollSaveTimer); scrollSaveTimer = 0; } saveScrollToHistory(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && App.authed) { checkQrSubmissions(false); checkForNewerCloudData(); }
  });
  window.addEventListener('online', () => { if (App.authed) { checkQrSubmissions(false); checkForNewerCloudData(); } });
  setInterval(() => { if (App.authed && document.visibilityState === 'visible') { checkQrSubmissions(false); checkForNewerCloudData(); } }, 60000);
  registerServiceWorker();
  bootAuth();
}
document.addEventListener('DOMContentLoaded', initApp);
