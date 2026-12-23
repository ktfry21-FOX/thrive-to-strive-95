/* Thrive To Strive 95 — Metrics Vault, Review Queue, Team Roster, Hall of Fame */

const METRIC_MINI = { ot: 'OT', ftw: 'FTW', mos: 'WO Sub', moc: 'MO Done', rzc: 'RZ' };

function pagerHTML(page, totalPages, from, to, total, action) {
  return `<div class="pager">
    <span class="pager__info">Showing <strong>${from}–${to}</strong> of <strong>${total}</strong></span>
    <div class="pager__btns">
      <button type="button" class="pager-btn" data-action="${action}" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevronLeft')}<span>Prev</span></button>
      <span class="pager__count">Page ${page} / ${totalPages}</span>
      <button type="button" class="pager-btn" data-action="${action}" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Next page"><span>Next</span>${icon('chevronRight')}</button>
    </div>
  </div>`;
}

/* ============================================================
   METRICS VAULT
   ============================================================ */
TTS.pages.metrics = function renderMetrics() {
  let metricId = App.local.metricId;
  if (!CATEGORIES[metricId]) metricId = 'ftw';
  const cat = CATEGORIES[metricId];
  const scope = getScope({ category: metricId });
  const period = PERIODS[scope.period];
  const approved = winScope(scope, { status: 'approved' });
  const pending = winScope(scope, { status: 'pending' });
  const ledgerAll = winScope(scope, { status: 'all' }).slice().sort(sortWinsNewest);
  const summary = summarizeWins(approved);
  const m = summary.metrics[metricId];
  const target = getTarget(metricId, scope.period);
  const progress = target > 0 ? clamp((m.value / target) * 100, 0, 100) : 0;
  const teamInScope = scopedEmployees({ shift: scope.shift, role: scope.role });
  const contributors = new Set(approved.map(w => w.employeeId)).size;
  const avg = m.wins ? m.value / m.wins : 0;
  const pendingPts = sum(pending, w => w.points);
  const leaders = categoryLeaders({ period: scope.period, shift: scope.shift, role: scope.role }, metricId);
  const allMetricTotals = summarizeWins(winScope(getScope({ category: 'all' }), { status: 'approved' }));
  const series = monthlySeries({ category: metricId, shift: scope.shift, role: scope.role });

  const hero = pageHero({
    eyebrow: `METRICS VAULT // FIVE WAYS TO WIN // ${esc(period.label.toUpperCase())}`,
    tone: cat.id === 'moc' ? 'lime' : cat.id === 'rzc' ? 'pink' : 'cyan',
    title: 'Metrics Vault',
    desc: 'Go deep on any one metric: totals, targets, monthly momentum, top contributors, and the full entry ledger. Every number comes from verified wins in the current filters.',
    actions: `<a class="btn btn--ghost" href="guide.html#scoring">${icon('bookOpen')}<span>Scoring rules</span></a><button type="button" class="btn btn--gold" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log a Win</span></button>`
  });

  const tabs = `<div class="vault-tabs" role="tablist" aria-label="Tracked metrics">
    ${CATEGORY_ORDER.map(mid => {
      const c = CATEGORIES[mid];
      const mm = allMetricTotals.metrics[mid];
      const active = mid === metricId;
      return `<button type="button" role="tab" aria-selected="${active}" class="vault-tab${active ? ' is-active' : ''}" style="--c:${c.color};--c-rgb:${c.rgb}" data-action="metric-tab" data-metric="${mid}">
        <span class="vault-tab__ico">${icon(c.icon)}</span>
        <span class="vault-tab__txt"><strong>${esc(c.short)}</strong><small>${fmtValue(mid, mm.value)} ${esc(c.unit)}</small></span>
      </button>`;
    }).join('')}
  </div>`;

  /* Vault hero */
  const C = 2 * Math.PI * 52;
  const offset = C * (1 - progress / 100);
  const periodWord = (scope.period === 'ytd' || scope.period === 'all') ? 'season target' : period.short + ' target';
  const vaultHero = `<section class="panel vault-hero" style="--c:${cat.color};--c-rgb:${cat.rgb};--i:0">
    <span class="vault-hero__wash" aria-hidden="true"></span>
    <div class="vault-hero__grid">
      <div class="vault-hero__main">
        <div class="vault-hero__head">
          <span class="vault-ico">${icon(cat.icon)}</span>
          <div class="vault-hero__title"><span class="section-kicker">${esc(period.label)} // TRACKED METRIC</span><h2>${esc(cat.name)}</h2><p>${esc(cat.desc)}</p></div>
          <span class="rate-pill">${esc(cat.rateLabel)}</span>
        </div>
        <div class="vault-hero__numbers">
          <div class="vault-total"><strong>${fmtValue(metricId, m.value)}</strong><span>${esc(cat.unit)} verified</span></div>
          <div class="vault-points"><span>${icon('sparkles')}Strive Points</span><b>${fmtInt(m.points)}</b></div>
        </div>
        <div class="vault-progress">
          <div class="vault-progress__top"><span>${Math.round(progress)}% of ${esc(periodWord)}</span><span>${fmtValue(metricId, m.value)} / ${fmtValue(metricId, target)} ${esc(cat.unit)}</span></div>
          <div class="vault-progress__bar"><i style="width:${progress}%"></i></div>
        </div>
      </div>
      <div class="vault-gauge">
        <div class="gauge">
          <svg viewBox="0 0 132 132" role="img" aria-label="${Math.round(progress)} percent of target">
            <circle cx="66" cy="66" r="52" class="gauge__track"/>
            <circle cx="66" cy="66" r="52" class="gauge__value" stroke="${cat.color}" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"/>
          </svg>
          <div class="gauge__center"><strong>${Math.round(progress)}%</strong><span>of target</span></div>
        </div>
        <small class="vault-gauge__caption">${esc(period.label)} target: ${fmtValue(metricId, target)} ${esc(cat.unit)}</small>
      </div>
    </div>
    <div class="vault-stats">
      <div class="vault-stat"><span class="vault-stat__ico">${icon('checkCircle')}</span><div><small>Verified entries</small><strong>${fmtInt(m.wins)}</strong></div></div>
      <div class="vault-stat"><span class="vault-stat__ico">${icon('users')}</span><div><small>Contributors</small><strong>${contributors}<em> / ${teamInScope.length}</em></strong></div></div>
      <div class="vault-stat"><span class="vault-stat__ico">${icon('activity')}</span><div><small>Avg per entry</small><strong>${m.wins ? fmtValue(metricId, avg) : '0'} <em>${esc(cat.unit)}</em></strong></div></div>
      <div class="vault-stat"><span class="vault-stat__ico">${icon('inbox')}</span><div><small>Pending review</small><strong>${pending.length} <em>${pending.length ? '· ' + fmtInt(pendingPts) + ' pts' : 'all clear'}</em></strong></div></div>
    </div>
  </section>`;

  /* Chart + contributors */
  const chart = chartCardHTML({
    series, catId: metricId, period: scope.period,
    kicker: '12-MONTH PULSE', title: 'Metric Momentum'
  });

  const maxVal = leaders.length ? leaders[0].value : 1;
  const contribRows = leaders.slice(0, 6).map((r, i) => `<button type="button" class="contrib-row" data-action="open-profile" data-id="${esc(r.employee.id)}">
      <span class="rank-pill rank-pill--${i < 3 ? i + 1 : 'n'}">${i + 1}</span>
      ${avatar(r.employee, 'sm')}
      <span class="contrib-name"><strong>${esc(r.employee.name)}</strong><small>${esc(r.employee.role)} · Shift ${r.employee.shift}</small></span>
      <span class="contrib-val"><strong>${fmtValue(metricId, r.value)} <small>${esc(cat.unit)}</small></strong><small>${fmtInt(r.points)} pts</small></span>
      <span class="contrib-bar"><i style="width:${Math.max(3, pct(r.value, maxVal))}%"></i></span>
    </button>`).join('');

  const contributorsPanel = `<section class="panel contributors-panel">
    ${sectionHead('TOP CONTRIBUTORS', esc(cat.short) + ' Leaders', `<span class="head-hint">${leaders.length} teammate${leaders.length === 1 ? '' : 's'}</span>`)}
    <p class="chart-meta">Ranked by verified ${esc(cat.name)} (${esc(cat.unit)}) in ${esc(period.label)}.</p>
    <div class="contrib-list">${contribRows || emptyState(cat.icon, 'No verified wins yet', 'No teammate has a verified ' + esc(cat.short) + ' win in this view yet.', `<button type="button" class="btn btn--gold btn--sm" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log ${esc(cat.short)}</span></button>`)}</div>
    ${leaders.length > 6 ? `<div class="panel-foot-link"><a class="text-link" href="leaderboard.html">See all on the leaderboard${icon('arrowRight')}</a></div>` : ''}
  </section>`;

  /* Ledger */
  const counts = {
    all: ledgerAll.length,
    approved: ledgerAll.filter(w => w.status === 'approved').length,
    pending: ledgerAll.filter(w => w.status === 'pending').length,
    rejected: ledgerAll.filter(w => w.status === 'rejected').length
  };
  const status = App.local.metricStatus;
  const q = App.local.metricSearch.trim().toLowerCase();
  const emps = empIndex();
  const filtered = ledgerAll.filter(w => {
    if (status !== 'all' && w.status !== status) return false;
    if (!q) return true;
    const e = emps[w.employeeId];
    const hay = `${e ? e.name + ' ' + e.role + ' shift ' + e.shift : ''} ${w.note} ${w.id} ${w.date} ${w.status} ${w.value}`.toLowerCase();
    return hay.includes(q);
  });
  const PAGE = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE));
  App.local.metricPage = clamp(App.local.metricPage || 1, 1, totalPages);
  const page = App.local.metricPage;
  const fromIdx = (page - 1) * PAGE;
  const slice = filtered.slice(fromIdx, fromIdx + PAGE);
  const tabDefs = [{ v: 'all', l: 'All entries' }, { v: 'approved', l: 'Verified' }, { v: 'pending', l: 'Pending' }, { v: 'rejected', l: 'Returned' }];
  const statusTabs = `<div class="seg-tabs" role="tablist" aria-label="Filter ledger by status">
    ${tabDefs.map(t => `<button type="button" role="tab" aria-selected="${status === t.v}" class="seg-tab${status === t.v ? ' is-active' : ''}" data-action="metric-status" data-value="${t.v}">${t.l}<span>${counts[t.v]}</span></button>`).join('')}
  </div>`;

  const ledgerRows = slice.length ? slice.map(w => {
    const e = emps[w.employeeId];
    if (!e) return '';
    return `<tr>
      <td class="td-date"><strong>${fmtShort(w.date)}</strong><small>${w.date.slice(0, 4)}</small></td>
      <td><button type="button" class="person-cell person-cell--sm" data-action="open-profile" data-id="${esc(e.id)}">${avatar(e, 'xs')}<span class="person-cell__txt"><strong>${esc(e.name)}</strong><small>Shift ${e.shift} · ${esc(e.role)}</small></span></button></td>
      <td class="td-note"><p>${esc(w.note || 'No note added.')}</p><small class="ref">${esc(w.id)}</small></td>
      <td class="num td-qty"><strong>${fmtValue(metricId, w.value)}</strong> <small>${esc(cat.unit)}</small></td>
      <td class="num td-points"><strong>+${fmtInt(w.points)}</strong></td>
      <td>${statusChip(w.status, true)}</td>
      <td class="td-actions">${w.status === 'pending'
        ? `<div class="row-actions"><button type="button" class="mini-btn mini-btn--approve" data-action="approve-win" data-id="${esc(w.id)}" aria-label="Verify win" title="Verify">${icon('check')}</button><button type="button" class="mini-btn mini-btn--reject" data-action="reject-win" data-id="${esc(w.id)}" aria-label="Return win" title="Return">${icon('x')}</button></div>`
        : `<button type="button" class="row-arrow" data-action="open-profile" data-id="${esc(e.id)}" aria-label="Open ${esc(e.name)} profile">${icon('chevronRight')}</button>`}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="7">${emptyState(q ? 'search' : 'inbox', q ? 'No entries match that search' : 'No entries with this status', q ? 'Try a teammate name, note keyword, or win ID.' : 'Switch the status tab or log a new ' + esc(cat.short) + ' win for this view.', q ? `<button type="button" class="btn btn--ghost btn--sm" data-action="clear-metric-search">Clear search</button>` : `<button type="button" class="btn btn--gold btn--sm" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log ${esc(cat.short)}</span></button>`)}</td></tr>`;

  const ledger = `<section class="panel ledger-panel">
    ${sectionHead('ENTRY LEDGER', esc(cat.short) + ' Win Ledger', `<span class="head-hint">${icon('shield')}Verified wins drive every total</span><button type="button" class="btn btn--gold btn--sm" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log ${esc(cat.short)}</span></button>`)}
    <p class="chart-meta">Every submitted entry for this metric inside the current period, shift, and designation filters. Search by teammate, note, or win ID.</p>
    <div class="ledger-tools">
      ${statusTabs}
      <div class="search-box">${icon('search')}<input type="search" data-search="metricSearch" value="${esc(App.local.metricSearch)}" placeholder="Search teammate, note, or win ID…" aria-label="Search ledger" autocomplete="off"></div>
    </div>
    <div class="table-scroll">
      <table class="data-table ledger-table">
        <thead><tr><th>Date</th><th>Teammate</th><th>Win note</th><th class="num">Quantity</th><th class="num">Points</th><th>Status</th><th></th></tr></thead>
        <tbody>${ledgerRows}</tbody>
      </table>
    </div>
    ${filtered.length ? pagerHTML(page, totalPages, fromIdx + 1, Math.min(fromIdx + PAGE, filtered.length), filtered.length, 'ledger-page') : ''}
  </section>`;

  return `<div class="page">
    ${hero}
    ${filterBar(['period', 'shift', 'role'], `${fmtInt(approved.length)} verified ${esc(cat.short)} win${approved.length === 1 ? '' : 's'} · ${fmtInt(m.points)} pts in view`)}
    ${tabs}
    ${vaultHero}
    <div class="grid grid--12">
      <div class="col-8">${chart}</div>
      <div class="col-4">${contributorsPanel}</div>
    </div>
    ${ledger}
    <footer class="page-foot">      <span>${brandMark(22)} Thrive To Strive 95 · Metrics Vault</span><span>${esc(cat.name)} · ${esc(cat.rateLabel)} · ${esc(cat.desc)}</span></footer>
  </div>`;
};

/* ============================================================
   REVIEW QUEUE
   ============================================================ */
TTS.pages.review = function renderReview() {
  const scope = getScope();
  const period = PERIODS[scope.period];
  const catFilter = scope.category !== 'all' ? CATEGORIES[scope.category] : null;
  const allEntries = winScope(scope, { status: 'all' });
  const pending = allEntries.filter(w => w.status === 'pending');
  const approved = allEntries.filter(w => w.status === 'approved');
  const rejected = allEntries.filter(w => w.status === 'rejected');
  const pendingPts = sum(pending, w => w.points);
  const approvalRate = (approved.length + rejected.length) > 0 ? pct(approved.length, approved.length + rejected.length) : null;

  const hero = pageHero({
    eyebrow: `VERIFICATION BAY // EVERY WIN GETS A FAIR CALL // ${esc(period.label.toUpperCase())}`,
    tone: 'pink',
    title: 'Review Queue',
    desc: 'New wins wait here until a reviewer verifies or returns them. Verified wins count on the boards. Returned wins stay in the history for a clean resubmission.',
    actions: `<a class="btn btn--ghost" href="guide.html#verification">${icon('bookOpen')}<span>Verification rules</span></a><button type="button" class="btn btn--gold" data-action="open-win">${icon('plus')}<span>Record a Win</span></button>`
  });

  const stats = `<section class="review-stats">
    <article class="panel review-stat review-stat--pending" style="--c:#ff7a2f;--c-rgb:255,122,47">
      <span class="review-stat__ico">${icon('inbox')}</span>
      <div><span class="section-kicker">PENDING REVIEW</span><strong>${pending.length}</strong><small>${pending.length ? fmtInt(pendingPts) + ' pts waiting for a call' : 'Queue is clear'}</small></div>
    </article>
    <article class="panel review-stat" style="--c:#dbe7f5;--c-rgb:219,231,245">
      <span class="review-stat__ico">${icon('checkCircle')}</span>
      <div><span class="section-kicker">VERIFIED</span><strong>${approved.length}</strong><small>${fmtInt(sum(approved, w => w.points))} pts on the boards</small></div>
    </article>
    <article class="panel review-stat" style="--c:#ff9f43;--c-rgb:255,159,67">
      <span class="review-stat__ico">${icon('rotateCcw')}</span>
      <div><span class="section-kicker">RETURNED</span><strong>${rejected.length}</strong><small>Need more detail before they count</small></div>
    </article>
    <article class="panel review-stat" style="--c:#22e4ff;--c-rgb:34,228,255">
      <span class="review-stat__ico">${icon('shield')}</span>
      <div><span class="section-kicker">APPROVAL RATE</span><strong>${approvalRate === null ? '—' : approvalRate + '%'}</strong><small>${approved.length} of ${approved.length + rejected.length} reviewed wins verified</small></div>
    </article>
  </section>`;

  const tabsDef = [
    { v: 'pending', l: 'Pending', n: pending.length },
    { v: 'approved', l: 'Verified', n: approved.length },
    { v: 'rejected', l: 'Returned', n: rejected.length },
    { v: 'all', l: 'All entries', n: allEntries.length }
  ];
  let tab = App.local.queueTab;
  if (!tabsDef.some(t => t.v === tab)) tab = 'pending';

  const baseList = tab === 'all' ? allEntries.slice() : allEntries.filter(w => w.status === tab);
  const q = App.local.queueSearch.trim().toLowerCase();
  const emps = empIndex();
  const searched = baseList.filter(w => {
    if (!q) return true;
    const e = emps[w.employeeId];
    const c = CATEGORIES[w.categoryId];
    const hay = `${e ? e.name + ' ' + e.role + ' shift ' + e.shift : ''} ${w.note} ${w.id} ${c ? c.name + ' ' + c.short : ''} ${w.status} ${w.date}`.toLowerCase();
    return hay.includes(q);
  });
  const isPendingTab = tab === 'pending';
  const sorted = isPendingTab
    ? searched.slice().sort(sortWinsNewest)
    : tab === 'all' ? searched.slice().sort(sortWinsNewest)
      : searched.slice().sort((a, b) => String(b.reviewedAt || b.createdAt).localeCompare(String(a.reviewedAt || a.createdAt)));

  const PAGE = 8;
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE));
  App.local.queuePage = clamp(App.local.queuePage || 1, 1, totalPages);
  const page = App.local.queuePage;
  const fromIdx = (page - 1) * PAGE;
  const pageSlice = sorted.slice(fromIdx, fromIdx + PAGE);
  const selected = App.local.queueSelected;
  /* Drop selections that are no longer pending or no longer visible in the scope */
  const validPendingIds = new Set(pending.map(w => w.id));
  [...selected].forEach(id => { if (!validPendingIds.has(id)) selected.delete(id); });
  const pagePendingIds = isPendingTab ? pageSlice.filter(w => w.status === 'pending').map(w => w.id) : [];
  const allPageSelected = pagePendingIds.length > 0 && pagePendingIds.every(id => selected.has(id));

  const queueTabs = `<div class="seg-tabs seg-tabs--queue" role="tablist" aria-label="Review status">
    ${tabsDef.map(t => `<button type="button" role="tab" aria-selected="${tab === t.v}" class="seg-tab${tab === t.v ? ' is-active' : ''}" data-action="queue-tab" data-tab="${t.v}">${t.l}<span>${t.n}</span></button>`).join('')}
  </div>`;

  const bulkBar = `<div class="bulk-bar${selected.size ? ' is-active' : ''}">
    <div class="bulk-bar__left">
      ${isPendingTab ? `<button type="button" class="btn btn--soft btn--xs" data-action="queue-select-page">${icon(allPageSelected ? 'x' : 'check')}<span>${allPageSelected ? 'Clear page' : 'Select page'}</span></button>` : ''}
      <span>${selected.size ? `<strong>${selected.size}</strong> pending win${selected.size === 1 ? '' : 's'} selected` : isPendingTab ? 'Tick wins to verify or return several at once.' : 'Switch to Pending to verify or return wins.'}</span>
    </div>
    ${selected.size ? `<div class="bulk-bar__actions">
      <button type="button" class="btn btn--approve btn--sm" data-action="queue-bulk-approve">${icon('check')}<span>Verify selected</span></button>
      <button type="button" class="btn btn--reject btn--sm" data-action="queue-bulk-reject">${icon('x')}<span>Return selected</span></button>
      <button type="button" class="btn btn--ghost btn--sm" data-action="queue-clear-selected" aria-label="Clear selection">${icon('x')}</button>
    </div>` : ''}
  </div>`;

  const itemRows = pageSlice.length ? pageSlice.map(w => {
    const e = emps[w.employeeId];
    const c = CATEGORIES[w.categoryId];
    if (!e || !c) return '';
    const sel = selected.has(w.id);
    return `<article class="review-item${w.status === 'pending' ? ' review-item--pending' : ''}${sel ? ' is-selected' : ''}">
      <div class="review-item__lead">
        ${w.status === 'pending'
          ? `<label class="checkbox" title="Select this win"><input type="checkbox" data-action="queue-toggle-select" data-id="${esc(w.id)}" ${sel ? 'checked' : ''} aria-label="Select win for ${esc(e.name)}"><span class="checkbox__box">${icon('check')}</span></label>`
          : `<span class="review-item__ico" style="--c:${c.color};--c-rgb:${c.rgb}">${icon(c.icon)}</span>`}
      </div>
      <div class="review-item__main">
        <div class="review-item__top">
          <button type="button" class="person-cell person-cell--plain" data-action="open-profile" data-id="${esc(e.id)}">
            ${avatar(e, 'sm')}
            <span class="person-cell__txt"><strong>${esc(e.name)}</strong><span class="review-badges">${roleBadge(e.role)}${shiftChip(e.shift)}</span></span>
          </button>
          <div class="review-item__metric">${metricChip(w.categoryId)}<strong>${fmtValue(w.categoryId, w.value)} <small>${esc(c.unit)}</small></strong></div>
        </div>
        <p class="review-item__note">${esc(w.note || 'No note added.')}</p>
        <div class="review-item__meta">
          <span>${icon('calendar')}${fmtDate(w.date)}</span>
          <span class="ref">${esc(w.id)}</span>
          ${w.status !== 'pending' && w.reviewedAt ? `<span>${icon(w.status === 'approved' ? 'checkCircle' : 'rotateCcw')}${STATUS_META[w.status].label} ${fmtShort(w.reviewedAt)}</span>` : ''}
        </div>
      </div>
      <div class="review-item__side">
        <span class="review-pts">+${fmtInt(w.points)}<small>pts</small></span>
        ${w.status === 'pending'
          ? `<div class="review-actions">
              <button type="button" class="btn btn--approve btn--sm" data-action="approve-win" data-id="${esc(w.id)}">${icon('check')}<span>Verify</span></button>
              <button type="button" class="btn btn--reject btn--sm" data-action="reject-win" data-id="${esc(w.id)}">${icon('x')}<span>Return</span></button>
            </div>`
          : `<div class="review-result">${statusChip(w.status)}<button type="button" class="row-arrow" data-action="open-profile" data-id="${esc(e.id)}" aria-label="Open ${esc(e.name)} profile">${icon('chevronRight')}</button></div>`}
      </div>
    </article>`;
  }).join('') : '';

  let emptyHTML;
  if (!pageSlice.length) {
    if (q) emptyHTML = emptyState('search', 'No entries match that search', 'Try a teammate name, note keyword, metric, or win ID.', `<button type="button" class="btn btn--ghost btn--sm" data-action="clear-queue-search">Clear search</button>`);
    else if (tab === 'pending') emptyHTML = emptyState('checkCircle', 'Queue clear', `No pending wins in this view${catFilter ? ' for ' + esc(catFilter.name) : ''}. Every entry has a decision.`, `<button type="button" class="btn btn--gold btn--sm" data-action="open-win">${icon('plus')}<span>Record a Win</span></button>`);
    else if (tab === 'approved') emptyHTML = emptyState('inbox', 'No verified wins here yet', 'Switch tabs or widen the filters to see reviewed wins.');
    else if (tab === 'rejected') emptyHTML = emptyState('rotateCcw', 'No returned wins', 'Nothing has been sent back in this view.');
    else emptyHTML = emptyState('inbox', 'No entries in this view', 'Change the filter deck or record a new win.');
  }

  const queuePanel = `<section class="panel queue-panel">
    <div class="queue-tools">
      ${queueTabs}
      <div class="search-box">${icon('search')}<input type="search" data-search="queueSearch" value="${esc(App.local.queueSearch)}" placeholder="Search teammate, note, metric, or win ID…" aria-label="Search review queue" autocomplete="off"></div>
    </div>
    ${isPendingTab ? bulkBar : ''}
    <div class="review-list">${itemRows || emptyHTML}</div>
    ${sorted.length ? pagerHTML(page, totalPages, fromIdx + 1, Math.min(fromIdx + PAGE, sorted.length), sorted.length, 'queue-page') : ''}
  </section>`;

  return `<div class="page">
    ${hero}
    ${filterBar(['period', 'category', 'shift', 'role'], `${fmtInt(allEntries.length)} entr${allEntries.length === 1 ? 'y' : 'ies'} in view · ${pending.length} awaiting a call`)}
    ${stats}
    ${queuePanel}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Verification Bay</span><span>Approved and returned actions can be undone from the toast.</span></footer>
  </div>`;
};

/* ============================================================
   TEAM ROSTER
   ============================================================ */
TTS.pages.roster = function renderRoster() {
  const allScope = { period: 'ytd', category: 'all', shift: 'all', role: 'all' };
  const lb = buildLeaderboard(allScope);
  const rowMap = new Map(lb.map(r => [r.employee.id, r]));
  const q = App.local.rosterSearch.trim().toLowerCase();
  const fShift = App.local.rosterShift;
  const fRole = App.local.rosterRole;
  const allEmployees = Store.state.employees.slice();
  const headline = summarizeWins(winScope(allScope, { status: 'approved' }));

  const filtered = lb.filter(r => {
    const e = r.employee;
    if (fShift !== 'all' && String(e.shift) !== String(fShift)) return false;
    if (fRole !== 'all' && e.role !== fRole) return false;
    if (q && !`${e.name} ${e.role} shift ${e.shift} s${e.shift}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const hero = pageHero({
    eyebrow: 'THE CREW // BUILDING 1195',
    tone: 'lime',
    title: 'Team Roster',
    desc: allEmployees.length
      ? `Every teammate on Building 1195, organized by shift and designation. <strong>${allEmployees.length} people</strong> across <strong>4 shifts</strong> and <strong>4 designations</strong> are chasing one standard.`
      : 'Building 1195 starts with an empty roster. Add your teammates to Shift 1–4 and pick a designation: Technician, Tech Specialist, Team Lead, or Designate.',
    actions: `<a class="btn btn--ghost" href="leaderboard.html">${icon('trophy')}<span>View leaderboard</span></a><button type="button" class="btn btn--gold" data-action="open-add-employee">${icon('userPlus')}<span>Add Teammate</span></button>`
  });

  const shiftCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const roleCounts = {};
  ROLE_ORDER.forEach(r => { roleCounts[r] = 0; });
  allEmployees.forEach(e => { if (shiftCounts[e.shift] != null) shiftCounts[e.shift] += 1; if (roleCounts[e.role] != null) roleCounts[e.role] += 1; });

  const controls = `<section class="panel roster-controls">
    <div class="roster-search-row">
      <div class="search-box search-box--wide">${icon('search')}<input type="search" data-search="rosterSearch" value="${esc(App.local.rosterSearch)}" placeholder="Search teammates by name, designation, or shift…" aria-label="Search roster" autocomplete="off"></div>
      <div class="roster-result-count">Showing <strong>${filtered.length}</strong> of <strong>${allEmployees.length}</strong> teammates</div>
    </div>
    <div class="roster-filter-row">
      <div class="filter-pills" role="group" aria-label="Filter by shift">
        <button type="button" class="filter-pill${fShift === 'all' ? ' is-active' : ''}" data-action="roster-filter-shift" data-shift="all">All shifts<span>${allEmployees.length}</span></button>
        ${[1, 2, 3, 4].map(n => `<button type="button" class="filter-pill${String(fShift) === String(n) ? ' is-active' : ''}" style="--c:${SHIFT_META[n].color};--c-rgb:${SHIFT_META[n].rgb}" data-action="roster-filter-shift" data-shift="${n}"><i></i>Shift ${n}<span>${shiftCounts[n]}</span></button>`).join('')}
      </div>
      <div class="filter-pills" role="group" aria-label="Filter by designation">
        <button type="button" class="filter-pill${fRole === 'all' ? ' is-active' : ''}" data-action="roster-filter-role" data-role="all">All designations<span>${allEmployees.length}</span></button>
        ${ROLE_ORDER.map(r => `<button type="button" class="filter-pill${fRole === r ? ' is-active' : ''}" style="--c:${ROLES[r].color};--c-rgb:${ROLES[r].rgb}" data-action="roster-filter-role" data-role="${esc(r)}"><i></i>${esc(r)}<span>${roleCounts[r]}</span></button>`).join('')}
      </div>
      ${(q || fShift !== 'all' || fRole !== 'all') ? `<div class="roster-filter-row__end"><button type="button" class="text-btn" data-action="roster-clear-filters">${icon('rotateCcw')}Clear roster filters</button></div>` : ''}
    </div>
  </section>`;

  const cards = filtered.map((r, idx) => {
    const e = r.employee;
    return `<button type="button" class="crew-card" style="--i:${Math.min(idx, 8)}" data-action="open-profile" data-id="${esc(e.id)}">
      <span class="crew-card__top">
        <span class="crew-card__avatar">${avatar(e, 'lg')}</span>
        <span class="crew-card__id"><strong>${esc(e.name)}</strong><span class="crew-card__badges">${roleBadge(e.role)}${shiftChip(e.shift)}</span></span>
        <span class="crew-card__rank" title="Season rank">#${r.rank}</span>
      </span>
      <span class="crew-card__stats">
        <span><small>Strive Points</small><b>${fmtInt(r.points)}</b></span>
        <span><small>Verified Wins</small><b>${r.wins}</b></span>
        <span><small>Top Metric</small><b>${r.wins ? esc(METRIC_MINI[CATEGORY_ORDER.slice().sort((a, b) => r.metrics[b].points - r.metrics[a].points)[0]]) : '—'}</b></span>
      </span>
      <span class="crew-card__metrics">
        ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; return `<span class="crew-metric" style="--c:${c.color};--c-rgb:${c.rgb}"><i>${icon(c.icon)}</i><small>${METRIC_MINI[id]}</small><b>${fmtValue(id, r.metrics[id].value)}</b></span>`; }).join('')}
      </span>
      <span class="crew-card__foot"><span>Open profile</span>${icon('arrowRight')}</span>
    </button>`;
  }).join('');

  const grid = filtered.length
    ? `<section class="crew-grid" aria-label="Teammates">${cards}</section>`
    : allEmployees.length
      ? `<section class="panel">${emptyState('search', 'No teammates match those filters', 'Try a different name, shift, or designation.', `<button type="button" class="btn btn--ghost btn--sm" data-action="roster-clear-filters">${icon('rotateCcw')}<span>Clear roster filters</span></button>`)}</section>`
      : `<section class="panel">${emptyState('users', 'No names on the roster yet', 'The roster is fresh and empty. Add your first teammate to start building the 2026 season.', `<button type="button" class="btn btn--gold btn--sm" data-action="open-add-employee">${icon('userPlus')}<span>Add first teammate</span></button>`)}</section>`;

  const legend = `<div class="role-legend">
    ${ROLE_ORDER.map(r => { const rm = ROLES[r]; return `<div class="role-legend__item" style="--c:${rm.color};--c-rgb:${rm.rgb}"><span class="role-legend__ico">${icon(rm.icon)}</span><div><strong>${esc(r)}</strong><span>${esc(rm.desc)}</span></div></div>`; }).join('')}
  </div>`;

  return `<div class="page">
    ${hero}
    <div class="roster-summary">
      <div><span>Teammates</span><strong>${allEmployees.length}</strong></div>
      <div><span>Verified wins</span><strong>${fmtInt(headline.wins)}</strong></div>
      <div><span>Strive Points</span><strong>${fmtInt(headline.points)}</strong></div>
      <div><span>Shifts</span><strong>4</strong></div>
      <div><span>Designations</span><strong>4</strong></div>
    </div>
    ${controls}
    ${grid}
    ${legend}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Team Roster</span><span>Open any teammate to edit their profile or review their wins.</span></footer>
  </div>`;
};

/* ============================================================
   HALL OF FAME
   ============================================================ */
TTS.pages.awards = function renderAwards() {
  let periodId = App.local.awardsPeriod;
  if (!['ytd', 'q4', 'dec'].includes(periodId)) periodId = 'ytd';
  const period = PERIODS[periodId];
  const scope = { period: periodId, category: 'all', shift: 'all', role: 'all' };
  const emps = empIndex();
  const approved = winScope(scope, { status: 'approved' });
  const lb = buildLeaderboard(scope);
  const champion = lb[0] && lb[0].points > 0 ? lb[0] : null;
  const runnerUp = lb[1] && lb[1].points > 0 ? lb[1] : null;
  const third = lb[2] && lb[2].points > 0 ? lb[2] : null;
  const championLabel = periodId === 'ytd' ? '2026 Season Champion' : periodId === 'q4' ? 'Q4 2026 Champion' : 'December 2026 Champion';
  const activePeople = lb.filter(r => r.wins > 0).length;

  const hero = pageHero({
    eyebrow: 'HALL OF FAME // LEGENDS OF BUILDING 1195',
    tone: 'gold',
    title: 'Hall of Fame',
    desc: 'Champions are earned on the floor and confirmed by verified wins. Pick a period to crown the overall champion, metric leaders, role MVPs, and the top shift.',
    actions: `<div class="seg-tabs seg-tabs--gold" role="tablist" aria-label="Honors period">
      ${['ytd', 'q4', 'dec'].map(id => `<button type="button" role="tab" aria-selected="${periodId === id}" class="seg-tab${periodId === id ? ' is-active' : ''}" data-action="awards-period" data-period="${id}">${esc(PERIODS[id].label)}</button>`).join('')}
    </div>`
  });

  /* Champion showcase + podium */
  let championHTML;
  if (champion) {
    const e = champion.employee;
    const sm = SHIFT_META[e.shift];
    championHTML = `<section class="panel honor-champion" style="--c:${sm.color};--c-rgb:${sm.rgb}">
      <span class="honor-champion__rays" aria-hidden="true"></span>
      <div class="honor-champion__top"><span class="eyebrow eyebrow--gold">${icon('crown')}${esc(championLabel)}</span><span class="honor-trophy">${icon('trophy')}</span></div>
      <div class="honor-champion__main">
        <div class="honor-avatar">${avatar(e, 'xxl')}<span>${icon('crown')}</span></div>
        <div class="honor-champion__id">
          <h2>${esc(e.name)}</h2>
          <div class="badge-row">${roleBadge(e.role)}${shiftChip(e.shift)}</div>
          <p>${periodId === 'ytd' ? 'The neon standard of Building 1195 for the 2026 season.' : periodId === 'q4' ? 'Owned the fourth quarter across every metric and shift.' : 'Closed December on top of Building 1195.'}</p>
        </div>
      </div>
      <div class="honor-champion__score"><strong>${fmtInt(champion.points)}</strong><span>Strive Points</span><small>${champion.wins} verified win${champion.wins === 1 ? '' : 's'}${runnerUp ? ' · +' + fmtInt(champion.points - runnerUp.points) + ' ahead' : ''}</small></div>
      <div class="honor-metrics">
        ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; const m = champion.metrics[id]; return `<span class="honor-metric-chip" style="--c:${c.color};--c-rgb:${c.rgb}"><i>${icon(c.icon)}</i><small>${METRIC_MINI[id]}</small><b>${fmtValue(id, m.value)} <em>${esc(c.unit)}</em></b></span>`; }).join('')}
      </div>
      <div class="honor-champion__actions">
        <button type="button" class="btn btn--gold" data-action="open-profile" data-id="${esc(e.id)}">${icon('eye')}<span>View champion profile</span></button>
        <span class="honor-champion__meta">${icon('checkCircle')} Built from ${fmtInt(approved.length)} verified wins · ${activePeople} teammates scored</span>
      </div>
    </section>`;
  } else {
    championHTML = `<section class="panel honor-champion honor-champion--empty"><div class="honor-champion__top"><span class="eyebrow eyebrow--gold">${icon('crown')}${esc(championLabel)}</span></div>${emptyState('trophy', 'No champion yet', 'Verify a win in this period to crown the first champion.')}</section>`;
  }

  const podiumRows = [
    { r: runnerUp, place: 2, label: 'Runner-up', ico: 'medal' },
    { r: third, place: 3, label: 'Third place', ico: 'award' }
  ].map(p => p.r ? `<button type="button" class="honor-podium-row" data-action="open-profile" data-id="${esc(p.r.employee.id)}">
      <span class="honor-place honor-place--${p.place}">${p.place}</span>
      ${avatar(p.r.employee, 'md')}
      <span class="honor-podium-name"><small>${p.label}</small><strong>${esc(p.r.employee.name)}</strong><span>${esc(p.r.employee.role)} · Shift ${p.r.employee.shift}</span></span>
      <span class="honor-podium-score"><strong>${fmtInt(p.r.points)}</strong><small>pts · ${p.r.wins} win${p.r.wins === 1 ? '' : 's'}</small></span>
    </button>` : `<div class="honor-podium-row honor-podium-row--empty"><span class="honor-place honor-place--${p.place}">${p.place}</span><span class="honor-podium-name"><small>${p.label}</small><strong>Open position</strong><span>Waiting for more verified wins</span></span></div>`).join('');

  const podiumPanel = `<section class="panel honor-podium">
    ${sectionHead('THE PODIUM', 'Chasing Neon', `<span class="head-hint">${icon('trophy')}${esc(period.label)}</span>`)}
    <div class="honor-podium-list">${podiumRows}</div>
    <div class="honor-podium-note">${icon('info')} Champions are recalculated from verified wins. Pending entries do not count until a reviewer approves them.</div>
    <button type="button" class="btn btn--soft btn--block" data-action="open-win">${icon('plus')}<span>Log a win and climb the podium</span></button>
  </section>`;

  /* Metric champions */
  const metricChampions = `<section class="honor-section">
    ${sectionHead('FIVE CROWNS', 'Metric Champions', `<span class="head-hint">${icon('target')}${esc(period.label)} leaders by raw verified output</span>`)}
    <div class="honor-metric-grid">
      ${CATEGORY_ORDER.map(id => {
        const c = CATEGORIES[id];
        const leaders = categoryLeaders({ period: periodId, shift: 'all', role: 'all' }, id);
        const top = leaders[0];
        return `<article class="panel honor-metric" style="--c:${c.color};--c-rgb:${c.rgb}">
          <div class="honor-metric__head"><span class="honor-metric__ico">${icon(c.icon)}</span><div><span class="section-kicker">${esc(c.short)} CHAMPION</span><h3>${esc(c.name)}</h3></div></div>
          ${top ? `<button type="button" class="honor-winner" data-action="open-profile" data-id="${esc(top.employee.id)}">
              ${avatar(top.employee, 'md')}
              <span><strong>${esc(top.employee.name)}</strong><small>${esc(top.employee.role)} · Shift ${top.employee.shift}</small></span>
              ${icon('chevronRight')}
            </button>
            <div class="honor-metric__score"><strong>${fmtValue(id, top.value)} <small>${esc(c.unit)}</small></strong><span>${fmtInt(top.points)} pts · ${top.wins} verified win${top.wins === 1 ? '' : 's'}</span></div>
            <div class="honor-gap">${icon('target')}${leaders[1] ? `Ahead of ${esc(shortName(leaders[1].employee.name))} by ${fmtValue(id, top.value - leaders[1].value)} ${esc(c.unit)}` : 'Uncontested in this period'}</div>`
            : `<div class="honor-metric__none">${icon(c.icon)}<span>No verified ${esc(c.short)} wins in this period yet.</span></div>`}
        </article>`;
      }).join('')}
    </div>
  </section>`;

  /* Role MVPs */
  const roleCards = ROLE_ORDER.map(role => {
    const r = lb.find(row => row.employee.role === role && row.points > 0);
    const rm = ROLES[role];
    return `<article class="panel role-mvp" style="--c:${rm.color};--c-rgb:${rm.rgb}">
      <div class="role-mvp__top"><span class="role-mvp__ico">${icon(rm.icon)}</span><div><span class="section-kicker">${esc(role.toUpperCase())} MVP</span><h3>${esc(role)}</h3></div></div>
      ${r ? `<button type="button" class="honor-winner honor-winner--compact" data-action="open-profile" data-id="${esc(r.employee.id)}">
          ${avatar(r.employee, 'md')}
          <span><strong>${esc(r.employee.name)}</strong><small>Shift ${r.employee.shift} · ${r.wins} win${r.wins === 1 ? '' : 's'}</small></span>
          ${icon('chevronRight')}
        </button>
        <div class="role-mvp__score"><strong>${fmtInt(r.points)} <small>pts</small></strong><span>Top ${esc(role)} in ${esc(period.label)}</span></div>`
        : `<div class="role-mvp__none">${icon('users')}<span>No verified wins from this designation yet.</span></div>`}
    </article>`;
  }).join('');

  const roleSection = `<section class="honor-section">
    ${sectionHead('EVERY DESIGNATION COUNTS', 'Designation MVPs', `<span class="head-hint">${icon('users')}Top scorer in each role</span>`)}
    <div class="role-mvp-grid">${roleCards}</div>
  </section>`;

  /* Shift race */
  const shifts = shiftAggregates(scope).slice().sort((a, b) => b.points - a.points || a.id - b.id);
  const shiftTotal = sum(shifts, s => s.points);
  const shiftRace = `<section class="panel shift-race">
    ${sectionHead('THE SHIFT RACE', 'Crew Honors', `<span class="head-hint">${icon('zap')}${esc(period.label)}</span>`)}
    <div class="shift-race__grid">
      ${shifts.map((s, i) => `<article class="shift-race-card${i === 0 && s.points > 0 ? ' is-winner' : ''}" style="--c:${s.color};--c-rgb:${s.rgb}">
        <div class="shift-race-card__top"><span class="shift-race-rank">#${i + 1}</span>${i === 0 && s.points > 0 ? `<span class="lead-chip">${icon('crown')}Top crew</span>` : `<span class="share-chip">${pct(s.points, shiftTotal)}% share</span>`}</div>
        <h3><i></i>${s.label}</h3>
        <strong class="shift-race-card__score">${fmtInt(s.points)} <small>pts</small></strong>
        <span class="shift-race-card__meta">${s.wins} verified win${s.wins === 1 ? '' : 's'} · ${s.active}/${s.members.length} active</span>
        <div class="shift-race-card__bar"><i style="width:${Math.max(2, pct(s.points, shiftTotal))}%"></i></div>
        <div class="shift-race-card__top-perf">${s.top && s.wins > 0 ? `<button type="button" data-action="open-profile" data-id="${esc(s.top.employee.id)}">${avatar(s.top.employee, 'xs')}<span>${esc(shortName(s.top.employee.name))}</span></button>` : `<span class="muted">No verified wins yet</span>`}</div>
      </article>`).join('')}
    </div>
  </section>`;

  /* Monthly roll of honor */
  const monthRows = MONTH_LABELS.map((label, m) => {
    const mm = String(m + 1).padStart(2, '0');
    const totals = new Map();
    Store.state.wins.forEach(w => {
      if (w.status !== 'approved' || !w.date.startsWith(`${SEASON}-${mm}-`)) return;
      const cur = totals.get(w.employeeId) || { employeeId: w.employeeId, points: 0, wins: 0 };
      cur.points += w.points; cur.wins += 1;
      totals.set(w.employeeId, cur);
    });
    const rows = [...totals.values()].filter(r => emps[r.employeeId]).map(r => Object.assign({ employee: emps[r.employeeId] }, r));
    rows.sort((a, b) => b.points - a.points || b.wins - a.wins || a.employee.name.localeCompare(b.employee.name));
    return { m, label, top: rows[0] || null };
  });
  const inPeriodMonths = period.activeMonths;
  const roll = `<section class="panel honor-roll">
    ${sectionHead('MONTH BY MONTH', '2026 Roll of Honor', `<span class="head-hint">${icon('calendar')}Each month’s points leader</span>`)}
    <div class="honor-roll__grid">
      ${monthRows.map(row => `<div class="roll-item${inPeriodMonths.includes(row.m) ? ' is-in' : ''}">
        <span class="roll-month">${row.label}<small>2026</small></span>
        ${row.top ? `<button type="button" class="roll-winner" data-action="open-profile" data-id="${esc(row.top.employee.id)}">
            ${avatar(row.top.employee, 'xs')}
            <span><strong>${esc(shortName(row.top.employee.name))}</strong><small>${row.top.wins} win${row.top.wins === 1 ? '' : 's'}</small></span>
            <b>${fmtInt(row.top.points)}<small>pts</small></b>
          </button>` : `<span class="roll-empty">No verified wins</span>`}
      </div>`).join('')}
    </div>
  </section>`;

  return `<div class="page">
    ${hero}
    <div class="grid grid--12 honors-top">
      <div class="col-7">${championHTML}</div>
      <div class="col-5">${podiumPanel}</div>
    </div>
    ${metricChampions}
    <div class="grid grid--12">
      <div class="col-7">${shiftRace}</div>
      <div class="col-5">${roleSection}</div>
    </div>
    ${roll}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Hall of Fame</span><span>Hall of Fame uses verified wins only · ${esc(period.label)}</span></footer>
  </div>`;
};

/* ============================================================
   ACTIONS & SEARCH CLEAR
   ============================================================ */
Object.assign(TTS.actions, {
  'metric-tab': el => {
    const id = el.dataset.metric;
    if (!CATEGORIES[id]) return;
    App.local.metricId = id;
    TTS.state.metricId = id;
    App.local.metricStatus = 'all';
    App.local.metricSearch = '';
    App.local.metricPage = 1;
    renderPage({ preserve: true });
  },
  'metric-status': el => {
    App.local.metricStatus = el.dataset.value || 'all';
    App.local.metricPage = 1;
    renderPage({ preserve: true });
  },
  'clear-metric-search': () => {
    App.local.metricSearch = '';
    App.local.metricPage = 1;
    renderPage({ preserve: true });
    const i = document.querySelector('[data-search="metricSearch"]');
    if (i) i.focus();
  },
  'ledger-page': el => {
    const p = Number(el.dataset.page);
    if (Number.isFinite(p)) { App.local.metricPage = p; renderPage({ preserve: true }); }
  },
  'queue-tab': el => {
    App.local.queueTab = el.dataset.tab || 'pending';
    App.local.queuePage = 1;
    App.local.queueSelected.clear();
    renderPage({ preserve: true });
  },
  'queue-page': el => {
    const p = Number(el.dataset.page);
    if (Number.isFinite(p)) { App.local.queuePage = p; renderPage({ preserve: true }); }
  },
  'queue-toggle-select': el => {
    const id = el.dataset.id;
    if (!id) return;
    if (el.checked) App.local.queueSelected.add(id); else App.local.queueSelected.delete(id);
    renderPage({ preserve: true });
  },
  'queue-clear-selected': () => {
    App.local.queueSelected.clear();
    renderPage({ preserve: true });
  },
  'queue-bulk-approve': () => {
    const ids = [...App.local.queueSelected];
    if (ids.length) reviewWins(ids, 'approved');
  },
  'queue-bulk-reject': () => {
    const ids = [...App.local.queueSelected];
    if (ids.length) reviewWins(ids, 'rejected');
  },
  'clear-queue-search': () => {
    App.local.queueSearch = '';
    App.local.queuePage = 1;
    renderPage({ preserve: true });
    const i = document.querySelector('[data-search="queueSearch"]');
    if (i) i.focus();
  },
  'roster-filter-shift': el => {
    const s = el.dataset.shift;
    App.local.rosterShift = String(s) === 'all' ? 'all' : String(s);
    renderPage({ preserve: true });
  },
  'roster-filter-role': el => {
    const r = el.dataset.role;
    App.local.rosterRole = r && ROLES[r] ? r : 'all';
    renderPage({ preserve: true });
  },
  'roster-clear-filters': () => {
    App.local.rosterSearch = '';
    App.local.rosterShift = 'all';
    App.local.rosterRole = 'all';
    renderPage({ preserve: true });
  },
  'awards-period': el => {
    const p = el.dataset.period;
    if (['ytd', 'q4', 'dec'].includes(p)) {
      App.local.awardsPeriod = p;
      renderPage({ preserve: true });
    }
  }
});

(function registerQueueSelectPage() {
  TTS.actions['queue-select-page'] = () => {
    const tab = App.local.queueTab;
    if (tab !== 'pending') return;
    /* Recompute the visible page using the same rules as the page renderer. */
    const scope = getScope();
    const allEntries = winScope(scope, { status: 'all' });
    const pending = allEntries.filter(w => w.status === 'pending');
    const q = App.local.queueSearch.trim().toLowerCase();
    const emps = empIndex();
    const searched = pending.filter(w => {
      if (!q) return true;
      const e = emps[w.employeeId];
      const c = CATEGORIES[w.categoryId];
      const hay = `${e ? e.name + ' ' + e.role + ' shift ' + e.shift : ''} ${w.note} ${w.id} ${c ? c.name + ' ' + c.short : ''} ${w.status} ${w.date}`.toLowerCase();
      return hay.includes(q);
    }).sort(sortWinsNewest);
    const PAGE = 8;
    const totalPages = Math.max(1, Math.ceil(searched.length / PAGE));
    const page = clamp(App.local.queuePage || 1, 1, totalPages);
    const ids = searched.slice((page - 1) * PAGE, page * PAGE).map(w => w.id);
    const selected = App.local.queueSelected;
    const allSelected = ids.length > 0 && ids.every(id => selected.has(id));
    if (allSelected) ids.forEach(id => selected.delete(id));
    else ids.forEach(id => selected.add(id));
    renderPage({ preserve: true });
  };
})();
