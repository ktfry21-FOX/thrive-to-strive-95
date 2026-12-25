/* Thrive To Strive 95 — Metrics Vault, Inbox & QR, People, Hall of Fame */

const METRIC_MINI = { ot: 'OT', ftw: 'FTW', mos: 'WO Input', moc: 'WO Done', rzc: 'RZ', ctp: 'Calls' };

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
    eyebrow: `METRICS VAULT // SIX WAYS TO WIN // ${esc(period.label.toUpperCase())}`,
    tone: cat.id === 'moc' ? 'lime' : cat.id === 'rzc' ? 'pink' : 'cyan',
    title: 'Metrics Vault',
    desc: 'Go deep on any one category: totals, targets, monthly momentum, top contributors, and the full win ledger. Every number comes from approved wins in the current filters. Points use my current category values.',
    actions: `<a class="btn btn--ghost" href="data.html#values">${icon('sliders')}<span>Adjust values</span></a><button type="button" class="btn btn--gold" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log a Win</span></button>`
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
  const periodWord = (scope.period === 'ytd' || scope.period === 'all') ? 'season target' : period.kind === 'month' ? period.short + ' pace target' : period.short + ' target';
  const targetCaption = period.kind === 'month'
    ? `${period.label} pace target: ${fmtValue(metricId, target)} ${cat.unit} (yearly ÷ 12)`
    : `${period.label} target: ${fmtValue(metricId, target)} ${cat.unit}`;
  const vaultHero = `<section class="panel vault-hero" style="--c:${cat.color};--c-rgb:${cat.rgb};--i:0">
    <span class="vault-hero__wash" aria-hidden="true"></span>
    <div class="vault-hero__grid">
      <div class="vault-hero__main">
        <div class="vault-hero__head">
          <span class="vault-ico">${icon(cat.icon)}</span>
          <div class="vault-hero__title"><span class="section-kicker">${esc(period.label)} // TRACKED METRIC</span><h2>${esc(cat.name)}</h2><p>${esc(cat.desc)}</p></div>
          <span class="rate-pill">${esc(rateLabel(metricId))}</span>
        </div>
        <div class="vault-hero__numbers">
          <div class="vault-total"><strong>${fmtValue(metricId, m.value)}</strong><span>${esc(cat.unit)} approved</span></div>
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
        <small class="vault-gauge__caption">${esc(targetCaption)}</small>
      </div>
    </div>
    <div class="vault-stats">
      <div class="vault-stat"><span class="vault-stat__ico">${icon('checkCircle')}</span><div><small>Approved wins</small><strong>${fmtInt(m.wins)}</strong></div></div>
      <div class="vault-stat"><span class="vault-stat__ico">${icon('users')}</span><div><small>Contributors</small><strong>${contributors}<em> / ${teamInScope.length}</em></strong></div></div>
      <div class="vault-stat"><span class="vault-stat__ico">${icon('activity')}</span><div><small>Avg per entry</small><strong>${m.wins ? fmtValue(metricId, avg) : '0'} <em>${esc(cat.unit)}</em></strong></div></div>
      <div class="vault-stat"><span class="vault-stat__ico">${icon('inbox')}</span><div><small>Pending in view</small><strong>${pending.length} <em>${pending.length ? '· ' + fmtInt(pendingPts) + ' pts' : 'none'}</em></strong></div></div>
    </div>
  </section>`;

  /* Chart + contributors */
  const chart = chartCardHTML({
    series, catId: metricId, period: scope.period,
    kicker: `${PERIOD_MONTHS.length}-MONTH PULSE`, title: 'Metric Momentum'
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
    ${sectionHead('TOP CONTRIBUTORS', esc(cat.short) + ' Leaders', `<span class="head-hint">${leaders.length} ${leaders.length === 1 ? 'person' : 'people'}</span>`)}
    <p class="chart-meta">Ranked by approved ${esc(cat.name)} (${esc(cat.unit)}) in ${esc(period.label)}.</p>
    <div class="contrib-list">${contribRows || emptyState(cat.icon, 'No approved wins yet', 'No one has an approved ' + esc(cat.short) + ' win in this view yet.', `<button type="button" class="btn btn--gold btn--sm" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log ${esc(cat.short)}</span></button>`)}</div>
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
  const tabDefs = [{ v: 'all', l: 'All entries' }, { v: 'approved', l: 'Approved' }, { v: 'pending', l: 'Pending' }, { v: 'rejected', l: 'Returned' }];
  const statusTabs = `<div class="seg-tabs" role="tablist" aria-label="Filter ledger by status">
    ${tabDefs.map(t => `<button type="button" role="tab" aria-selected="${status === t.v}" class="seg-tab${status === t.v ? ' is-active' : ''}" data-action="metric-status" data-value="${t.v}">${t.l}<span>${counts[t.v]}</span></button>`).join('')}
  </div>`;

  const ledgerRows = slice.length ? slice.map(w => {
    const e = emps[w.employeeId];
    if (!e) return '';
    return `<tr>
      <td class="td-date"><strong>${fmtShort(w.date)}</strong><small>${w.date.slice(0, 4)}</small></td>
      <td><button type="button" class="person-cell person-cell--sm" data-action="open-profile" data-id="${esc(e.id)}">${avatar(e, 'xs')}<span class="person-cell__txt"><strong>${esc(e.name)}</strong><small>Shift ${e.shift} · ${esc(e.role)}</small></span></button></td>
      <td class="td-note"><p>${esc(w.note || 'No note added.')}</p><small class="ref">${esc(w.id)}${w.source === 'qr' ? ' · via QR' : ''}</small></td>
      <td class="num td-qty"><strong>${fmtValue(metricId, w.value)}</strong> <small>${esc(cat.unit)}</small></td>
      <td class="num td-points"><strong>+${fmtInt(w.points)}</strong></td>
      <td>${statusChip(w.status, true)}</td>
      <td class="td-actions">${w.status === 'pending'
        ? `<div class="row-actions"><button type="button" class="mini-btn mini-btn--approve" data-action="approve-win" data-id="${esc(w.id)}" aria-label="Approve win" title="Approve">${icon('check')}</button><button type="button" class="mini-btn mini-btn--reject" data-action="reject-win" data-id="${esc(w.id)}" aria-label="Return win" title="Return">${icon('x')}</button></div>`
        : `<button type="button" class="row-arrow" data-action="open-profile" data-id="${esc(e.id)}" aria-label="Open ${esc(e.name)} profile">${icon('chevronRight')}</button>`}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="7">${emptyState(q ? 'search' : 'inbox', q ? 'No entries match that search' : 'No entries with this status', q ? 'Try a person name, note keyword, or win ID.' : 'Switch the status tab or log a new ' + esc(cat.short) + ' win for this view.', q ? `<button type="button" class="btn btn--ghost btn--sm" data-action="clear-metric-search">Clear search</button>` : `<button type="button" class="btn btn--gold btn--sm" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log ${esc(cat.short)}</span></button>`)}</td></tr>`;

  const ledger = `<section class="panel ledger-panel">
    ${sectionHead('ENTRY LEDGER', esc(cat.short) + ' Win Ledger', `<span class="head-hint">${icon('shield')}Approved wins drive every total</span><button type="button" class="btn btn--gold btn--sm" data-action="open-win" data-cat="${metricId}">${icon('plus')}<span>Log ${esc(cat.short)}</span></button>`)}
    <p class="chart-meta">Every entry for this category inside the current period, shift, and designation filters. Search by person, note, or win ID.</p>
    <div class="ledger-tools">
      ${statusTabs}
      <div class="search-box">${icon('search')}<input type="search" data-search="metricSearch" value="${esc(App.local.metricSearch)}" placeholder="Search person, note, or win ID…" aria-label="Search ledger" autocomplete="off"></div>
    </div>
    <div class="table-scroll">
      <table class="data-table ledger-table">
        <thead><tr><th>Date</th><th>Person</th><th>Win note</th><th class="num">Quantity</th><th class="num">Points</th><th>Status</th><th></th></tr></thead>
        <tbody>${ledgerRows}</tbody>
      </table>
    </div>
    ${filtered.length ? pagerHTML(page, totalPages, fromIdx + 1, Math.min(fromIdx + PAGE, filtered.length), filtered.length, 'ledger-page') : ''}
  </section>`;

  return `<div class="page">
    ${hero}
    ${filterBar(['period', 'shift', 'role'], `${esc(period.label)} · ${fmtInt(approved.length)} approved ${esc(cat.short)} win${approved.length === 1 ? '' : 's'} · ${fmtInt(m.points)} pts in view`)}
    ${tabs}
    ${vaultHero}
    <div class="grid grid--12">
      <div class="col-8">${chart}</div>
      <div class="col-4">${contributorsPanel}</div>
    </div>
    ${ledger}
    <footer class="page-foot">      <span>${brandMark(22)} Thrive To Strive 95 · Metrics Vault</span><span>${esc(cat.name)} · ${esc(rateLabel(metricId))} · ${esc(cat.desc)}</span></footer>
  </div>`;
};

/* ============================================================
   INBOX & QR (review submissions, approve or return)
   ============================================================ */
TTS.pages.review = function renderReview() {
  const scope = getScope();
  const period = PERIODS[scope.period];
  const allEntries = winScope(scope, { status: 'all' });
  /* My inbox is never filtered: every pending win waits here until I approve or return it. */
  const pending = pendingWins();
  const approved = allEntries.filter(w => w.status === 'approved');
  const rejected = allEntries.filter(w => w.status === 'rejected');
  const pendingPts = sum(pending, w => w.points);
  const approvalRate = (approved.length + rejected.length) > 0 ? pct(approved.length, approved.length + rejected.length) : null;
  const deckFiltered = scope.period !== 'ytd' || scope.category !== 'all' || scope.shift !== 'all' || scope.role !== 'all';

  const hero = pageHero({
    eyebrow: `INBOX & QR // MY CALL ON EVERY WIN // ${esc(period.label.toUpperCase())}`,
    tone: 'pink',
    title: 'Inbox & QR',
    desc: 'Wins sent in through the QR code wait here for my call. Approve a win to count it on every board, or return it when the details are thin. Share the QR code below so people can send their wins in from the floor.',
    actions: `<a class="btn btn--ghost" href="guide.html#qr">${icon('bookOpen')}<span>QR how-to</span></a><button type="button" class="btn btn--ghost" data-action="print-qr">${icon('save')}<span>Print QR</span></button><button type="button" class="btn btn--gold" data-action="open-win">${icon('plus')}<span>Log a Win</span></button>`
  });

  const stats = `<section class="review-stats" id="inbox">
    <article class="panel review-stat review-stat--pending" style="--c:#ff7a2f;--c-rgb:255,122,47">
      <span class="review-stat__ico">${icon('inbox')}</span>
      <div><span class="section-kicker">AWAITING MY CALL</span><strong>${pending.length}</strong><small>${pending.length ? fmtInt(pendingPts) + ' pts waiting for my call' : 'Inbox is clear'}</small></div>
    </article>
    <article class="panel review-stat" style="--c:#dbe7f5;--c-rgb:219,231,245">
      <span class="review-stat__ico">${icon('checkCircle')}</span>
      <div><span class="section-kicker">APPROVED · COUNTED</span><strong>${approved.length}</strong><small>${fmtInt(sum(approved, w => w.points))} pts ${deckFiltered ? 'in this view' : 'on my boards'}</small></div>
    </article>
    <article class="panel review-stat" style="--c:#ff9f43;--c-rgb:255,159,67">
      <span class="review-stat__ico">${icon('rotateCcw')}</span>
      <div><span class="section-kicker">RETURNED</span><strong>${rejected.length}</strong><small>Need more detail before they count</small></div>
    </article>
    <article class="panel review-stat" style="--c:#22e4ff;--c-rgb:34,228,255">
      <span class="review-stat__ico">${icon('shield')}</span>
      <div><span class="section-kicker">APPROVAL RATE</span><strong>${approvalRate === null ? '—' : approvalRate + '%'}</strong><small>${approved.length} of ${approved.length + rejected.length} decided wins approved</small></div>
    </article>
  </section>`;

  const tabsDef = [
    { v: 'pending', l: 'To approve', n: pending.length },
    { v: 'approved', l: 'Approved', n: approved.length },
    { v: 'rejected', l: 'Returned', n: rejected.length },
    { v: 'all', l: 'All entries', n: allEntries.length }
  ];
  let tab = App.local.queueTab;
  if (!tabsDef.some(t => t.v === tab)) tab = 'pending';

  const isPendingTab = tab === 'pending';
  /* To approve reads every pending win, not just the filtered view. */
  const baseList = isPendingTab ? pending.slice() : tab === 'all' ? allEntries.slice() : allEntries.filter(w => w.status === tab);
  const q = App.local.queueSearch.trim().toLowerCase();
  const emps = empIndex();
  const searched = baseList.filter(w => {
    if (!q) return true;
    const e = emps[w.employeeId];
    const c = CATEGORIES[w.categoryId];
    const hay = `${e ? e.name + ' ' + e.role + ' shift ' + e.shift : ''} ${w.note} ${w.id} ${c ? c.name + ' ' + c.short : ''} ${w.status} ${w.source === 'qr' ? 'qr' : ''} ${w.date}`.toLowerCase();
    return hay.includes(q);
  });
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

  const queueTabs = `<div class="seg-tabs seg-tabs--queue" role="tablist" aria-label="Inbox status">
    ${tabsDef.map(t => `<button type="button" role="tab" aria-selected="${tab === t.v}" class="seg-tab${tab === t.v ? ' is-active' : ''}" data-action="queue-tab" data-tab="${t.v}">${t.l}<span>${t.n}</span></button>`).join('')}
  </div>`;

  const bulkBar = `<div class="bulk-bar${selected.size ? ' is-active' : ''}">
    <div class="bulk-bar__left">
      ${isPendingTab ? `<button type="button" class="btn btn--soft btn--xs" data-action="queue-select-page">${icon(allPageSelected ? 'x' : 'check')}<span>${allPageSelected ? 'Clear page' : 'Select page'}</span></button>` : ''}
      <span>${selected.size ? `<strong>${selected.size}</strong> win${selected.size === 1 ? '' : 's'} selected` : isPendingTab ? 'Tick wins to approve or return several at once.' : 'Switch to To approve to act on wins.'}</span>
    </div>
    ${selected.size ? `<div class="bulk-bar__actions">
      <button type="button" class="btn btn--approve btn--sm" data-action="queue-bulk-approve">${icon('check')}<span>Approve selected</span></button>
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
          ${w.source === 'qr' ? `<span class="qr-tag">${icon('inbox')}via QR</span>` : ''}
          <span class="ref">${esc(w.id)}</span>
          ${w.status !== 'pending' && w.reviewedAt ? `<span>${icon(w.status === 'approved' ? 'checkCircle' : 'rotateCcw')}${STATUS_META[w.status].label} ${fmtShort(w.reviewedAt)}</span>` : ''}
        </div>
      </div>
      <div class="review-item__side">
        <span class="review-pts">+${fmtInt(w.points)}<small>pts</small></span>
        ${w.status === 'pending'
          ? `<div class="review-actions">
              <button type="button" class="btn btn--approve btn--sm" data-action="approve-win" data-id="${esc(w.id)}">${icon('check')}<span>Approve</span></button>
              <button type="button" class="btn btn--reject btn--sm" data-action="reject-win" data-id="${esc(w.id)}">${icon('x')}<span>Return</span></button>
            </div>`
          : `<div class="review-result">${statusChip(w.status)}<button type="button" class="row-arrow" data-action="open-profile" data-id="${esc(e.id)}" aria-label="Open ${esc(e.name)} profile">${icon('chevronRight')}</button></div>`}
      </div>
    </article>`;
  }).join('') : '';

  let emptyHTML;
  if (!pageSlice.length) {
    if (q) emptyHTML = emptyState('search', 'No entries match that search', 'Try a person name, note keyword, category, or win ID.', `<button type="button" class="btn btn--ghost btn--sm" data-action="clear-queue-search">Clear search</button>`);
    else if (tab === 'pending') emptyHTML = emptyState('checkCircle', 'Inbox clear', 'No wins waiting for my call. Share the QR code so people can send wins in, or log a win myself.', `<button type="button" class="btn btn--gold btn--sm" data-action="open-win">${icon('plus')}<span>Log a Win</span></button>`);
    else if (tab === 'approved') emptyHTML = emptyState('inbox', 'No approved wins here yet', 'Switch tabs or widen the filters to see wins I have approved.');
    else if (tab === 'rejected') emptyHTML = emptyState('rotateCcw', 'No returned wins', 'Nothing has been sent back in this view.');
    else emptyHTML = emptyState('inbox', 'No entries in this view', 'Change the filter deck or log a new win.');
  }

  const queuePanel = `<section class="panel queue-panel">
    <div class="queue-tools">
      ${queueTabs}
      <div class="search-box">${icon('search')}<input type="search" data-search="queueSearch" value="${esc(App.local.queueSearch)}" placeholder="Search person, note, category, or win ID…" aria-label="Search inbox" autocomplete="off"></div>
    </div>
    ${isPendingTab ? bulkBar : ''}
    ${isPendingTab && deckFiltered ? `<p class="chart-meta queue-note">${icon('info')} Every pending win shows here, whatever the Filter Deck says. The Approved, Returned, and All entries tabs follow the filters.</p>` : ''}
    <div class="review-list">${itemRows || emptyHTML}</div>
    ${sorted.length ? pagerHTML(page, totalPages, fromIdx + 1, Math.min(fromIdx + PAGE, sorted.length), sorted.length, 'queue-page') : ''}
  </section>`;

  return `<div class="page">
    ${hero}
    ${filterBar(['period', 'category', 'shift', 'role'], `${esc(period.label)} · ${fmtInt(allEntries.length)} entr${allEntries.length === 1 ? 'y' : 'ies'} in view · ${pending.length} awaiting my call`)}
    ${qrCardHTML()}
    ${stats}
    ${queuePanel}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Inbox &amp; QR</span><span>Approved and returned actions can be undone from the toast.</span></footer>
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
    eyebrow: 'PEOPLE // BUILDING 1195',
    tone: 'lime',
    title: 'People',
    desc: allEmployees.length
      ? `Everyone I track at Building 1195, organized by shift and designation. <strong>${allEmployees.length} ${allEmployees.length === 1 ? 'person' : 'people'}</strong> across <strong>4 shifts</strong> and <strong>4 designations</strong>.`
      : 'No one is on my tracker yet. Add yourself first, then add anyone whose wins I record. Pick Shift 1–4 and a designation: Technician, Tech Specialist, Team Lead, or Designate.',
    actions: `<a class="btn btn--ghost" href="leaderboard.html">${icon('trophy')}<span>View leaderboard</span></a><button type="button" class="btn btn--gold" data-action="open-add-employee">${icon('userPlus')}<span>Add Person</span></button>`
  });

  const shiftCounts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const roleCounts = {};
  ROLE_ORDER.forEach(r => { roleCounts[r] = 0; });
  allEmployees.forEach(e => { if (shiftCounts[e.shift] != null) shiftCounts[e.shift] += 1; if (roleCounts[e.role] != null) roleCounts[e.role] += 1; });

  const controls = `<section class="panel roster-controls">
    <div class="roster-search-row">
      <div class="search-box search-box--wide">${icon('search')}<input type="search" data-search="rosterSearch" value="${esc(App.local.rosterSearch)}" placeholder="Search people by name, designation, or shift…" aria-label="Search people" autocomplete="off"></div>
      <div class="roster-result-count">Showing <strong>${filtered.length}</strong> of <strong>${allEmployees.length}</strong> ${allEmployees.length === 1 ? 'person' : 'people'}</div>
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
        <span><small>Approved Wins</small><b>${r.wins}</b></span>
        <span><small>Top Category</small><b>${r.wins ? esc(METRIC_MINI[CATEGORY_ORDER.slice().sort((a, b) => r.metrics[b].points - r.metrics[a].points)[0]]) : '—'}</b></span>
      </span>
      <span class="crew-card__metrics">
        ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; return `<span class="crew-metric" style="--c:${c.color};--c-rgb:${c.rgb}"><i>${icon(c.icon)}</i><small>${METRIC_MINI[id]}</small><b>${fmtValue(id, r.metrics[id].value)}</b></span>`; }).join('')}
      </span>
      <span class="crew-card__foot"><span>Open profile</span>${icon('arrowRight')}</span>
    </button>`;
  }).join('');

  const grid = filtered.length
    ? `<section class="crew-grid" aria-label="People">${cards}</section>`
    : allEmployees.length
      ? `<section class="panel">${emptyState('search', 'No people match those filters', 'Try a different name, shift, or designation.', `<button type="button" class="btn btn--ghost btn--sm" data-action="roster-clear-filters">${icon('rotateCcw')}<span>Clear filters</span></button>`)}</section>`
      : `<section class="panel">${emptyState('users', 'No one on my tracker yet', 'Add yourself first, then add anyone whose wins I record, to start the season.', `<button type="button" class="btn btn--gold btn--sm" data-action="open-add-employee">${icon('userPlus')}<span>Add first person</span></button>`)}</section>`;

  const legend = `<div class="role-legend">
    ${ROLE_ORDER.map(r => { const rm = ROLES[r]; return `<div class="role-legend__item" style="--c:${rm.color};--c-rgb:${rm.rgb}"><span class="role-legend__ico">${icon(rm.icon)}</span><div><strong>${esc(r)}</strong><span>${esc(rm.desc)}</span></div></div>`; }).join('')}
  </div>`;

  return `<div class="page">
    ${hero}
    <div class="roster-summary">
      <div><span>People</span><strong>${allEmployees.length}</strong></div>
      <div><span>Approved wins</span><strong>${fmtInt(headline.wins)}</strong></div>
      <div><span>Strive Points</span><strong>${fmtInt(headline.points)}</strong></div>
      <div><span>Shifts</span><strong>4</strong></div>
      <div><span>Designations</span><strong>4</strong></div>
    </div>
    ${controls}
    ${grid}
    ${legend}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · People</span><span>Open any person to edit their details or review their wins.</span></footer>
  </div>`;
};

/* ============================================================
   HALL OF FAME
   ============================================================ */
TTS.pages.awards = function renderAwards() {
  const scope = getScope({ category: 'all', shift: 'all', role: 'all' });
  const periodId = scope.period;
  const period = PERIODS[periodId];
  const emps = empIndex();
  const approved = winScope(scope, { status: 'approved' });
  const lb = buildLeaderboard(scope);
  const champion = lb[0] && lb[0].points > 0 ? lb[0] : null;
  const runnerUp = lb[1] && lb[1].points > 0 ? lb[1] : null;
  const third = lb[2] && lb[2].points > 0 ? lb[2] : null;
  const championLabel = periodId === 'ytd' ? 'Full Season Champion'
    : periodId === 'all' ? 'All-Time Champion'
    : `${period.label} Champion`;
  const championLine = periodId === 'ytd' ? `The neon standard of Building 1195 for the ${seasonRangeLongLabel()} season.`
    : periodId === 'all' ? 'The all-time standard of Building 1195 across every metric and shift.'
    : `Owned ${period.label} across every metric and shift.`;
  const activePeople = lb.filter(r => r.wins > 0).length;

  const hero = pageHero({
    eyebrow: 'HALL OF FAME // LEGENDS OF BUILDING 1195',
    tone: 'gold',
    title: 'Hall of Fame',
    desc: 'Champions are earned on the floor and confirmed by approved wins. Pick the full season, or any single month in the window, to crown the overall champion, category leaders, role MVPs, and the top shift.',
    actions: `<button type="button" class="btn btn--gold" data-action="open-win">${icon('plus')}<span>Log a Win</span></button>`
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
          <p>${esc(championLine)}</p>
        </div>
      </div>
      <div class="honor-champion__score"><strong>${fmtInt(champion.points)}</strong><span>Strive Points</span><small>${champion.wins} approved win${champion.wins === 1 ? '' : 's'}${runnerUp ? ' · +' + fmtInt(champion.points - runnerUp.points) + ' ahead' : ''}</small></div>
      <div class="honor-metrics">
        ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; const m = champion.metrics[id]; return `<span class="honor-metric-chip" style="--c:${c.color};--c-rgb:${c.rgb}"><i>${icon(c.icon)}</i><small>${METRIC_MINI[id]}</small><b>${fmtValue(id, m.value)} <em>${esc(c.unit)}</em></b></span>`; }).join('')}
      </div>
      <div class="honor-champion__actions">
        <button type="button" class="btn btn--gold" data-action="open-profile" data-id="${esc(e.id)}">${icon('eye')}<span>View champion profile</span></button>
        <span class="honor-champion__meta">${icon('checkCircle')} Built from ${fmtInt(approved.length)} approved wins · ${activePeople} ${activePeople === 1 ? 'person' : 'people'} scored</span>
      </div>
    </section>`;
  } else {
    championHTML = `<section class="panel honor-champion honor-champion--empty"><div class="honor-champion__top"><span class="eyebrow eyebrow--gold">${icon('crown')}${esc(championLabel)}</span></div>${emptyState('trophy', 'No champion yet', 'Approve a win in this period to crown the first champion.')}</section>`;
  }

  const podiumRows = [
    { r: runnerUp, place: 2, label: 'Runner-up', ico: 'medal' },
    { r: third, place: 3, label: 'Third place', ico: 'award' }
  ].map(p => p.r ? `<button type="button" class="honor-podium-row" data-action="open-profile" data-id="${esc(p.r.employee.id)}">
      <span class="honor-place honor-place--${p.place}">${p.place}</span>
      ${avatar(p.r.employee, 'md')}
      <span class="honor-podium-name"><small>${p.label}</small><strong>${esc(p.r.employee.name)}</strong><span>${esc(p.r.employee.role)} · Shift ${p.r.employee.shift}</span></span>
      <span class="honor-podium-score"><strong>${fmtInt(p.r.points)}</strong><small>pts · ${p.r.wins} win${p.r.wins === 1 ? '' : 's'}</small></span>
    </button>` : `<div class="honor-podium-row honor-podium-row--empty"><span class="honor-place honor-place--${p.place}">${p.place}</span><span class="honor-podium-name"><small>${p.label}</small><strong>Open position</strong><span>Waiting for more approved wins</span></span></div>`).join('');

  const podiumPanel = `<section class="panel honor-podium">
    ${sectionHead('THE PODIUM', 'Chasing Neon', `<span class="head-hint">${icon('trophy')}${esc(period.label)}</span>`)}
    <div class="honor-podium-list">${podiumRows}</div>
    <div class="honor-podium-note">${icon('info')} Champions are recalculated from approved wins. Pending entries do not count until I approve them.</div>
    <button type="button" class="btn btn--soft btn--block" data-action="open-win">${icon('plus')}<span>Log a win and climb the podium</span></button>
  </section>`;

  /* Metric champions */
  const metricChampions = `<section class="honor-section">
    ${sectionHead('SIX CROWNS', 'Category Champions', `<span class="head-hint">${icon('target')}${esc(period.label)} leaders by raw approved output</span>`)}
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
            <div class="honor-metric__score"><strong>${fmtValue(id, top.value)} <small>${esc(c.unit)}</small></strong><span>${fmtInt(top.points)} pts · ${top.wins} approved win${top.wins === 1 ? '' : 's'}</span></div>
            <div class="honor-gap">${icon('target')}${leaders[1] ? `Ahead of ${esc(shortName(leaders[1].employee.name))} by ${fmtValue(id, top.value - leaders[1].value)} ${esc(c.unit)}` : 'Uncontested in this period'}</div>`
            : `<div class="honor-metric__none">${icon(c.icon)}<span>No approved ${esc(c.short)} wins in this period yet.</span></div>`}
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
        : `<div class="role-mvp__none">${icon('users')}<span>No approved wins from this designation yet.</span></div>`}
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
        <span class="shift-race-card__meta">${s.wins} approved win${s.wins === 1 ? '' : 's'} · ${s.active}/${s.members.length} active</span>
        <div class="shift-race-card__bar"><i style="width:${Math.max(2, pct(s.points, shiftTotal))}%"></i></div>
        <div class="shift-race-card__top-perf">${s.top && s.wins > 0 ? `<button type="button" data-action="open-profile" data-id="${esc(s.top.employee.id)}">${avatar(s.top.employee, 'xs')}<span>${esc(shortName(s.top.employee.name))}</span></button>` : `<span class="muted">No approved wins yet</span>`}</div>
      </article>`).join('')}
    </div>
  </section>`;

  /* Monthly roll of honor: every month in the tracking window, with its year */
  const monthRows = PERIOD_MONTHS.map((pm, i) => {
    const totals = new Map();
    Store.state.wins.forEach(w => {
      if (w.status !== 'approved' || !String(w.date || '').startsWith(pm.ym + '-')) return;
      const cur = totals.get(w.employeeId) || { employeeId: w.employeeId, points: 0, wins: 0 };
      cur.points += w.points; cur.wins += 1;
      totals.set(w.employeeId, cur);
    });
    const rows = [...totals.values()].filter(r => emps[r.employeeId]).map(r => Object.assign({ employee: emps[r.employeeId] }, r));
    rows.sort((a, b) => b.points - a.points || b.wins - a.wins || a.employee.name.localeCompare(b.employee.name));
    return { i, key: pm.ym, label: pm.label, year: pm.year, full: pm.full, top: rows[0] || null };
  });
  const inPeriodMonths = period.activeMonths;
  const roll = `<section class="panel honor-roll">
    ${sectionHead('MONTH BY MONTH', 'Roll of Honor', `<span class="head-hint">${icon('calendar')}${esc(seasonRangeLabel())} · each month’s points leader</span>`)}
    <div class="honor-roll__grid">
      ${monthRows.map(row => `<div class="roll-item${inPeriodMonths.includes(row.i) ? ' is-in' : ''}${periodId === row.key ? ' is-sel' : ''}">
        <button type="button" class="roll-month roll-month--btn" data-action="pick-period" data-period="${row.key}" title="Track ${esc(row.full)} on the boards">${esc(row.label)}<small>${row.year}</small></button>
        ${row.top ? `<button type="button" class="roll-winner" data-action="open-profile" data-id="${esc(row.top.employee.id)}">
            ${avatar(row.top.employee, 'xs')}
            <span><strong>${esc(shortName(row.top.employee.name))}</strong><small>${row.top.wins} win${row.top.wins === 1 ? '' : 's'}</small></span>
            <b>${fmtInt(row.top.points)}<small>pts</small></b>
          </button>` : `<span class="roll-empty">No approved wins</span>`}
      </div>`).join('')}
    </div>
  </section>`;

  return `<div class="page">
    ${hero}
    ${filterBar(['period'], `${esc(period.label)} · ${fmtInt(approved.length)} approved wins · ${activePeople} ${activePeople === 1 ? 'person' : 'people'} scored`)}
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
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Hall of Fame</span><span>Hall of Fame uses approved wins only · ${esc(period.label)}</span></footer>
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
  }
});

(function registerQueueSelectPage() {
  TTS.actions['queue-select-page'] = () => {
    const tab = App.local.queueTab;
    if (tab !== 'pending') return;
    /* Recompute the visible page using the same rules as the page renderer. */
    const pending = pendingWins();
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
