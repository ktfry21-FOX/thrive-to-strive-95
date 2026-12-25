/* THRIVE TO STRIVE 95 — My Tracker (home), Leaderboard, Shift Arena */

function activityIcon(type) {
  return { approve: 'checkCircle', reject: 'rotateCcw', win: 'bolt', team: 'users', system: 'compass', backup: 'cloudCheck' }[type] || 'sparkles';
}
function sortWinsNewest(a, b) {
  return String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
}
function scoreText(row, cat) {
  if (cat) return `${fmtValue(cat.id, row.metrics[cat.id].value)}<small>${esc(cat.unit)}</small>`;
  return `${fmtInt(row.points)}<small>pts</small>`;
}

function chartCardHTML(cfg) {
  const cat = cfg.catId !== 'all' ? CATEGORIES[cfg.catId] : null;
  const unit = cat ? cat.unit : 'pts';
  let peak = cfg.series[0];
  cfg.series.forEach(s => { if (s.value > peak.value) peak = s; });
  const period = PERIODS[cfg.period] || PERIODS.ytd;
  const dimmed = cfg.period !== 'ytd' && cfg.period !== 'all';
  const monthN = PERIOD_MONTHS.length;
  const outsideApproved = cfg.period === 'all' ? Store.state.wins.filter(w => w.status === 'approved' && !inPeriod(w.date, 'ytd')).length : 0;
  const windowNote = (monthN === 1
    ? `The single month of the tracking window (${esc(seasonRangeLabel())}).`
    : `All ${monthN} months of the tracking window (${esc(seasonRangeLabel())}).`) +
    (outsideApproved ? ` All Time also counts ${outsideApproved} approved win${outsideApproved === 1 ? '' : 's'} dated outside this window.` : '');
  const highlightNote = `${esc(period.kind === 'month' ? period.label : period.short)} is highlighted; other months are shown for context.`;
  const meta = cfg.meta || (cat
    ? `Monthly approved ${esc(cat.name)} (${esc(unit)}). ${dimmed ? highlightNote : windowNote}`
    : `Monthly Strive Points across all six metrics. ${dimmed ? highlightNote : windowNote}`);
  const right = cfg.right || `<span class="chart-pill"${cat ? ` style="--c:${cat.color};--c-rgb:${cat.rgb}"` : ''}>${icon(cat ? cat.icon : 'sparkles')}${cat ? esc(cat.short) : 'Strive Points'}</span>`;
  return `<section class="panel chart-panel">
    ${sectionHead(cfg.kicker || 'SEASON MOMENTUM', cfg.title || 'Momentum Curve', right)}
    <p class="chart-meta">${meta}</p>
    ${buildChart(cfg.series, cfg.catId, cfg.period, { aria: (cfg.title || 'Momentum Curve') + ' by month' })}
    <div class="chart-foot">
      <div class="chart-legend">
        <span><i class="lg-bar"${cat ? ` style="background:${cat.color}"` : ''}></i>${cat ? 'Monthly ' + esc(cat.unit) : 'Monthly points'}</span>
        <span><i class="lg-line"${cat ? ` style="background:#ffe27a"` : ''}></i>Trend line</span>
        ${dimmed ? `<span><i class="lg-out"></i>Outside selected period</span>` : ''}
      </div>
      <div class="chart-peak">${icon('flame')} Peak: <strong>${esc(peak.shortFull || peak.label)} · ${cat ? fmtValue(cat.id, peak.value) + ' ' + esc(cat.unit) : fmtInt(peak.points) + ' pts'}</strong></div>
    </div>
  </section>`;
}

/* ============================================================
   MY TRACKER (HOME)
   ============================================================ */
const CHAMP_METRIC_SHORT = { ot: 'OT Hours', ftw: 'FTW', mos: 'WO Input', moc: 'WO Done', rzc: 'RZ', ctp: 'Calls' };
TTS.pages.command = function renderCommand() {
  const scope = getScope();
  const period = PERIODS[scope.period];
  const approved = winScope(scope, { status: 'approved' });
  const allEntries = winScope(scope, { status: 'all' });
  const pending = pendingWins().slice().sort(sortWinsNewest);
  const verifiedSum = summarizeWins(approved);
  const lb = buildLeaderboard(scope);
  const team = scopedEmployees(scope);
  const withWins = lb.filter(r => r.wins > 0);
  const cat = scope.category !== 'all' ? CATEGORIES[scope.category] : null;
  const metricScope = Object.assign({}, scope, { category: 'all' });
  const allMetrics = summarizeWins(winScope(metricScope, { status: 'approved' }));
  const series = monthlySeries(Object.assign({}, scope, { period: 'all' }));
  const pendingPoints = sum(pending, w => w.points);
  const avgPoints = verifiedSum.wins ? Math.round(verifiedSum.points / verifiedSum.wins) : 0;
  const verifiedRate = allEntries.length ? pct(approved.length, allEntries.length) : 0;

  /* Hero */
  const seasonSum = summarizeWins(winScope({ period: 'ytd', category: 'all', shift: 'all', role: 'all' }));
  const heroHTML = `<section class="hero panel">
    <div class="hero__bg" aria-hidden="true"></div>
    <div class="hero__copy">
      <div class="hero__chips">
        <span class="live-chip"><i></i>MY TRACKER</span>
        <span class="hero-chip">SEASON · ${esc(seasonRangeLabel().toUpperCase())}</span>
        <span class="hero-chip">BUILDING 1195</span>
        <span class="hero-chip">EST. 1995</span>
      </div>
      <h1 class="hero__title">Track every win.<br><span class="gold-text">Strive for my score.</span></h1>
      <p class="hero__desc">This is my tracker for Building 1195. I log wins here, and anyone on the floor can send theirs in with the QR code. Every win I approve adds Strive Points using my category values: overtime and doubletime hours, flow-to-work, safety WO input, safety WO completed, RedZone comments, and Call to Play. I can view the full season or track any single month.</p>
      <div class="hero__actions">
        <button type="button" class="btn btn--gold" data-action="open-win">${icon('bolt')}<span>Log a Win</span></button>
        <a class="btn btn--ghost" href="review.html#qr">${icon('inbox')}<span>QR &amp; Inbox</span></a>
      </div>
      <div class="quick-log" aria-label="Quick log">
        <span class="quick-log__label">${icon('bolt')}Quick log</span>
        ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; return `<button type="button" class="quick-log__btn" style="--c:${c.color};--c-rgb:${c.rgb}" data-action="open-win" data-cat="${id}">${icon(c.icon)}<span>${esc(c.short)}</span></button>`; }).join('')}
      </div>
    </div>
    <div class="hero__visual">
      <div class="hero__mascot">
        <span class="hero__mascot-ring" aria-hidden="true"></span>
        <img class="hero__mascot-img" src="assets/img/mascot.webp" width="640" height="640" alt="Thrive To Strive 95 lion mascot in gold and cyan armor" decoding="async">
      </div>
      <div class="hero__readout">
        <span><b>${fmtInt(seasonSum.points)}</b>season pts</span>
        <span><b>${seasonSum.wins}</b>counted wins</span>
        <span><b>${Store.state.employees.length}</b>people</span>
      </div>
    </div>
  </section>`;

  /* KPI row */
  const kpiHTML = `<section class="kpi-grid" aria-label="Key numbers">
    <article class="kpi-card kpi-card--gold" style="--c:#ffb31f;--c-rgb:255,179,31;--i:0">
      <div class="kpi-card__top"><span class="kpi-card__label">${icon('sparkles')}Strive Points</span><span class="kpi-card__tag">${cat ? esc(cat.short) : esc(period.label)}</span></div>
      <div class="kpi-card__value">${fmtInt(verifiedSum.points)}</div>
      <div class="kpi-card__foot"><span>${verifiedSum.wins ? fmtInt(avgPoints) + ' avg pts / win' : 'No counted wins in this view yet'}</span>${sparkline(series.map(r => r.points), '#ffb31f')}</div>
    </article>
    <article class="kpi-card kpi-card--cyan" style="--c:#22e4ff;--c-rgb:34,228,255;--i:1">
      <div class="kpi-card__top"><span class="kpi-card__label">${icon('checkCircle')}Counted Wins</span><span class="kpi-card__tag">${verifiedRate}% approved</span></div>
      <div class="kpi-card__value">${fmtInt(verifiedSum.wins)}</div>
      <div class="kpi-card__foot"><span>${allEntries.length ? verifiedRate + '% of ' + fmtInt(allEntries.length) + ' entries in view' : 'No entries in view'}</span>${sparkline(series.map(r => r.wins), '#22e4ff')}</div>
    </article>
    <article class="kpi-card kpi-card--lime" style="--c:#dbe7f5;--c-rgb:219,231,245;--i:2">
      <div class="kpi-card__top"><span class="kpi-card__label">${icon('users')}People Tracked</span><span class="kpi-card__tag">${team.length} in view</span></div>
      <div class="kpi-card__value">${fmtInt(team.length)}</div>
      <div class="kpi-card__foot"><span>${withWins.length} of ${team.length} logged a counted win</span>
        <span class="avatar-stack">${withWins.slice(0, 4).map(r => avatar(r.employee, 'xs')).join('')}</span>
      </div>
    </article>
    <article class="kpi-card ${pending.length ? 'kpi-card--pink' : 'kpi-card--calm'}" style="--c:${pending.length ? '#ff7a2f' : '#dbe7f5'};--c-rgb:${pending.length ? '255,122,47' : '219,231,245'};--i:3">
      <div class="kpi-card__top"><span class="kpi-card__label">${icon('inbox')}My Inbox</span><span class="kpi-card__tag">${pending.length ? 'Needs my call' : 'All clear'}</span></div>
      <div class="kpi-card__value">${fmtInt(pending.length)}</div>
      <div class="kpi-card__foot"><span>${pending.length ? fmtInt(pendingPoints) + ' pts waiting for my call' : 'No wins waiting for my call'}</span><a class="kpi-link" href="review.html">Open inbox${icon('arrowRight')}</a></div>
    </article>
  </section>`;

  /* Season target rings (neon dials) */
  const ringDefs = CATEGORY_ORDER.map(id => {
    const c = CATEGORIES[id];
    const m = allMetrics.metrics[id];
    const target = getTarget(id, scope.period);
    const prog = target > 0 ? clamp((m.value / target) * 100, 0, 100) : 0;
    const r = 30, C = 2 * Math.PI * r, off = C * (1 - prog / 100);
    const active = scope.category === id;
    return `<button type="button" class="ring-gauge${active ? ' is-active' : ''}" style="--c:${c.color};--c-rgb:${c.rgb}" data-action="pick-metric" data-cat="${id}" aria-label="${esc(c.name)}: ${Math.round(prog)} percent of target" aria-pressed="${active}">
      <span class="ring-gauge__dial">
        <svg viewBox="0 0 76 76" aria-hidden="true">
          <circle cx="38" cy="38" r="${r}" class="ring-gauge__track"/>
          <circle cx="38" cy="38" r="${r}" class="ring-gauge__ticks"/>
          <circle cx="38" cy="38" r="${r}" class="ring-gauge__val" stroke="${c.color}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
        </svg>
        <span class="ring-gauge__pct">${Math.round(prog)}<small>%</small></span>
      </span>
      <span class="ring-gauge__name">${esc(c.short)}</span>
      <span class="ring-gauge__sub">${fmtValue(id, m.value)} / ${fmtValue(id, target)} ${esc(c.unitShort || c.unit)}</span>
    </button>`;
  }).join('');
  const ringTitle = period.kind === 'month' ? `${esc(period.label)} Target Rings` : 'Season Target Rings';
  const ringHint = period.kind === 'month'
    ? 'Approved progress vs the monthly pace target (yearly ÷ 12) · tap a ring to focus'
    : `Approved progress vs ${esc(period.label)} target · tap a ring to focus`;
  const ringsHTML = `<section class="panel target-rings-panel">
    ${sectionHead('TARGET LOCK-ON', ringTitle, `<span class="head-hint">${icon('target')}${ringHint}</span>`)}
    <div class="ring-gauges">${ringDefs}</div>
  </section>`;

  /* Metric Pulse */
  const metricCards = CATEGORY_ORDER.map((id, idx) => {
    const c = CATEGORIES[id];
    const m = allMetrics.metrics[id];
    const target = getTarget(id, scope.period);
    const prog = target > 0 ? clamp((m.value / target) * 100, 0, 100) : 0;
    const top = categoryLeaders({ period: scope.period, shift: scope.shift, role: scope.role }, id)[0];
    const active = scope.category === id;
    return `<button type="button" class="metric-card${active ? ' is-active' : ''}" style="--c:${c.color};--c-rgb:${c.rgb};--i:${idx + 4}" data-action="pick-metric" data-cat="${id}" aria-pressed="${active}">
      <span class="metric-card__head"><span class="metric-card__ico">${icon(c.icon)}</span><span class="metric-card__rate">${esc(rateLabel(id))}</span></span>
      <span class="metric-card__name">${esc(c.name)}</span>
      <span class="metric-card__value">${fmtValue(id, m.value)}<small>${esc(c.unit)}</small></span>
      <span class="metric-card__points">${fmtInt(m.points)} pts <i></i> ${m.wins} win${m.wins === 1 ? '' : 's'}</span>
      <span class="metric-progress"><i style="width:${prog}%"></i></span>
      <span class="metric-card__foot"><span>${Math.round(prog)}% of target</span><span class="metric-card__top">${top ? esc(shortName(top.employee.name)) + ' leads' : 'Open race'}</span></span>
    </button>`;
  }).join('');

  const metricSection = `<section class="metric-section">
    ${sectionHead('WHAT I TRACK', 'Metric Pulse', `<span class="head-hint">${icon('info')}Tap a card to focus the whole board · <a href="data.html#values">adjust values</a></span>${linkArrow('metrics.html', 'Open vault')}`)}
    <div class="metric-grid">${metricCards}</div>
  </section>`;

  /* Chart + Shift Battle */
  const chartHTML = chartCardHTML({
    series, catId: scope.category, period: scope.period,
    kicker: 'SEASON MOMENTUM', title: 'Momentum Curve'
  });

  const shifts = shiftAggregates(scope);
  const shiftLeader = shifts.slice().sort((a, b) => b.score - a.score)[0];
  const shiftTitle = cat ? `Shift Battle · ${esc(cat.short)}` : 'Shift Battle';
  const shiftMiniCards = shifts.map(s => {
    const isLeader = shiftLeader && shiftLeader.score > 0 && shiftLeader.id === s.id;
    const share = Math.round(s.share * 100);
    return `<a class="shift-mini" href="shifts.html" style="--c:${s.color};--c-rgb:${s.rgb}">
      <div class="shift-mini__top">
        <span class="shift-mini__name"><i></i>${s.label}</span>
        ${isLeader ? `<span class="lead-chip">${icon('crown')}Leading</span>` : `<span class="shift-mini__share">${share}% share</span>`}
      </div>
      <div class="shift-mini__value">${cat ? fmtValue(cat.id, s.metrics[cat.id].value) + '<small>' + esc(cat.unit) + '</small>' : fmtInt(s.points) + '<small>pts</small>'}</div>
      <div class="shift-mini__bar"><i style="width:${Math.max(3, share)}%"></i></div>
      <div class="shift-mini__foot"><span>${s.wins} win${s.wins === 1 ? '' : 's'} · ${share}%</span><span>${s.top && s.wins > 0 ? esc(shortName(s.top.employee.name)) : 'No wins yet'}</span></div>
    </a>`;
  }).join('');

  const shiftPanel = `<section class="panel shift-battle-panel">
    ${sectionHead('FOUR-SHIFT BATTLE', shiftTitle, linkArrow('shifts.html', 'Arena'))}
    <p class="chart-meta">${cat ? 'Share of approved ' + esc(cat.name) + ' (' + esc(cat.unit) + ')' : 'Share of approved Strive Points'} · ${esc(period.label)}</p>
    <div class="shift-mini-grid">${shiftMiniCards}</div>
    <div class="shift-battle-total"><span>Combined shift output</span><strong>${cat ? fmtValue(cat.id, shifts.reduce((a, s) => a + s.metrics[cat.id].value, 0)) + ' ' + esc(cat.unit) : fmtInt(shifts.reduce((a, s) => a + s.points, 0)) + ' pts'}</strong></div>
  </section>`;

  /* Month by Month tracker (all six categories, follows shift and designation filters) */
  const curMonthKey = currentMonthPeriodId();
  const monthSeries = monthlySeries({ category: 'all', shift: scope.shift, role: scope.role });
  const monthTotals = { wins: sum(monthSeries, r => r.wins), points: sum(monthSeries, r => r.points), metrics: {} };
  CATEGORY_ORDER.forEach(id => { monthTotals.metrics[id] = sum(monthSeries, r => r.metrics[id].value); });
  const peakMonth = monthSeries.reduce((best, r) => (r.points > best.points ? r : best), monthSeries[0]);
  const activeMonthCount = monthSeries.filter(r => r.wins > 0).length;
  const avgMonthPts = activeMonthCount ? Math.round(monthTotals.points / activeMonthCount) : 0;
  const monthScopeBits = [];
  if (scope.shift !== 'all') monthScopeBits.push('Shift ' + scope.shift);
  if (scope.role !== 'all') monthScopeBits.push(scope.role);
  const monthScopeText = monthScopeBits.length ? ' · ' + esc(monthScopeBits.join(' · ')) : '';
  const monthTotalLabel = 'Season total' + monthScopeText;
  const windowEnded = TODAY_ISO > PERIODS.ytd.end;
  const outsideInView = scope.period === 'all'
    ? winScope({ period: 'all', category: 'all', shift: scope.shift, role: scope.role }, { status: 'approved' }).filter(w => !inPeriod(w.date, 'ytd')).length
    : 0;
  const monthMetaText = `Approved wins grouped by month${monthScopeText} · ${esc(seasonRangeLabel())}${scope.category !== 'all' ? ' · all six categories (Category only highlights a column)' : ''}. Click a month to track it on every board. Points use my current values.${period.kind === 'month' ? ' Showing <strong>' + esc(period.label) + '</strong> on the boards.' : ''}${outsideInView ? ` All Time also counts ${outsideInView} approved win${outsideInView === 1 ? '' : 's'} dated outside this window.` : ''}${windowEnded ? ` <span class="month-ended">The window ended ${esc(fmtDate(PERIODS.ytd.end))}. <a href="data.html#period">Add the next month</a> in Data Vault to keep tracking.</span>` : ''}`;
  const jumpPeriod = curMonthKey ? (scope.period === curMonthKey ? 'ytd' : curMonthKey) : (scope.period === 'ytd' ? '' : 'ytd');
  const jumpLabel = jumpPeriod && jumpPeriod === curMonthKey ? 'This month' : 'Full season';
  const monthRowsHTML = monthSeries.map(r => {
    const isSel = scope.period === r.key;
    const isCur = !!curMonthKey && r.key === curMonthKey;
    return `<tr class="month-row${isSel ? ' is-sel' : ''}${isCur ? ' is-current' : ''}">
      <td>
        <button type="button" class="month-pick" data-action="pick-period" data-period="${r.key}" aria-pressed="${isSel}" title="Track ${esc(r.full)} on every board">
          <strong>${esc(r.name)}</strong>
          <small>${r.year}</small>
          ${isCur ? '<span class="month-now">This month</span>' : ''}
        </button>
      </td>
      <td class="num">${fmtInt(r.wins)}</td>
      ${CATEGORY_ORDER.map(id => `<td class="num col-metric${scope.category === id ? ' is-sel' : ''}">${fmtValue(id, r.metrics[id].value)}</td>`).join('')}
      <td class="num td-points"><strong>${fmtInt(r.points)}</strong></td>
    </tr>`;
  }).join('');
  const monthTableHTML = monthTotals.wins
    ? `<div class="table-scroll">
        <table class="data-table month-table">
          <thead><tr>
            <th>Month</th><th class="num">Wins</th>
            ${CATEGORY_ORDER.map(id => `<th class="num col-metric${scope.category === id ? ' is-sel' : ''}" title="${esc(CATEGORIES[id].name)}">${esc(CATEGORIES[id].short)}</th>`).join('')}
            <th class="num">Points</th>
          </tr></thead>
          <tbody>${monthRowsHTML}</tbody>
          <tfoot><tr class="month-total">
            <td><strong>${esc(monthTotalLabel)}</strong></td>
            <td class="num">${fmtInt(monthTotals.wins)}</td>
            ${CATEGORY_ORDER.map(id => `<td class="num col-metric${scope.category === id ? ' is-sel' : ''}">${fmtValue(id, monthTotals.metrics[id])}</td>`).join('')}
            <td class="num td-points"><strong>${fmtInt(monthTotals.points)}</strong></td>
          </tr></tfoot>
        </table>
      </div>`
    : emptyState('calendar', 'No monthly totals yet', `Log a win and approve wins to fill in each month of the tracking window (${esc(seasonRangeLabel())}).`);
  const monthPanel = `<section class="panel table-panel month-panel" id="months">
    ${sectionHead('MONTH TRACKER · ' + esc(seasonRangeLabel().toUpperCase()), 'Month by Month', jumpPeriod ? `<button type="button" class="btn btn--ghost btn--sm month-jump" data-action="pick-period" data-period="${jumpPeriod}">${icon('calendar')}<span>${jumpLabel}</span></button>` : '')}
    <p class="month-meta chart-meta">${icon('info')} ${monthMetaText}</p>
    ${monthTableHTML}
    <div class="table-foot">
      <span>${icon('flame')} Peak month: <strong>${peakMonth.points > 0 ? esc(peakMonth.full) + ' · ' + fmtInt(peakMonth.points) + ' pts' : '—'}</strong></span>
      <span>${activeMonthCount ? activeMonthCount + ' active month' + (activeMonthCount === 1 ? '' : 's') + ' · ' + fmtInt(avgMonthPts) + ' avg pts per active month' : 'No active months yet'}</span>
    </div>
  </section>`;

  /* Big shift-vs-shift column chart (always all four crews) */
  const showdownShifts = shiftAggregates(Object.assign({}, scope, { shift: 'all' }));
  const showdownItems = showdownShifts.map(s => ({ short: s.short, label: s.label, color: s.color, value: s.score, points: s.points }));
  const showdown = `<section class="panel shift-showdown-panel">
    ${sectionHead('SHIFT VS SHIFT', cat ? 'Shift Showdown · ' + esc(cat.short) : 'Shift Showdown', linkArrow('shifts.html', 'Full arena'))}
    <p class="chart-meta">${cat ? 'Approved ' + esc(cat.name) + ' (' + esc(cat.unit) + ') by shift' : 'Approved Strive Points by shift'} · ${esc(period.label)}. All four crews, one big board.</p>
    ${buildShiftColumns(showdownItems, { mode: cat ? 'value' : 'points', catId: cat ? cat.id : 'all', unit: cat ? cat.unit : 'pts', unitShort: cat ? cat.unitShort : 'pts', aria: 'Shift showdown bar chart' })}
  </section>`;

  /* Leaderboard preview */
  const top5 = lb.slice(0, 5);
  const lbRows = top5.length ? top5.map(r => `<button type="button" class="lb-row" data-action="open-profile" data-id="${esc(r.employee.id)}">
      <span class="rank-pill rank-pill--${r.rank <= 3 ? r.rank : 'n'}">${r.rank}</span>
      ${avatar(r.employee, 'sm')}
      <span class="lb-person"><strong>${esc(r.employee.name)}</strong><small>${esc(r.employee.role)}</small></span>
      ${shiftChip(r.employee.shift, true)}
      <span class="lb-wins">${r.wins} win${r.wins === 1 ? '' : 's'}</span>
      <span class="lb-points">${scoreText(r, cat)}</span>
      <span class="lb-arrow">${icon('chevronRight')}</span>
    </button>`).join('') : '';
  const lbPreview = `<section class="panel lb-preview">
    ${sectionHead('TOP FIVE', cat ? 'Leaderboard · ' + esc(cat.short) : 'Leaderboard', linkArrow('leaderboard.html', 'Full ladder'))}
    <div class="lb-head"><span>#</span><span></span><span>Person</span><span>Shift</span><span>Wins</span><span>${cat ? esc(cat.short) : 'Points'}</span><span></span></div>
    <div class="lb-list">${lbRows || (Store.state.employees.length
      ? emptyState('trophy', 'No people in view', 'Try a wider shift or designation filter.')
      : emptyState('users', 'No people yet', 'Add yourself first, then anyone else you track, to start the season.', `<button type="button" class="btn btn--gold btn--sm" data-action="open-add-employee">${icon('userPlus')}<span>Add Person</span></button>`))}</div>
  </section>`;

  /* Champion spotlight */
  const lead = lb[0];
  let championHTML;
  if (lead && lead.points > 0) {
    const sm = SHIFT_META[lead.employee.shift];
    const second = lb[1];
    const leadScore = cat ? lead.metrics[cat.id].value : lead.points;
    const secondScore = second ? (cat ? second.metrics[cat.id].value : second.points) : 0;
    const gap = Math.max(0, leadScore - secondScore);
    const topMetricId = CATEGORY_ORDER.slice().sort((a, b) => lead.metrics[b].points - lead.metrics[a].points)[0];
    championHTML = `<section class="panel champion-card" style="--c:${sm.color};--c-rgb:${sm.rgb}">
      <span class="champion-card__rays" aria-hidden="true"></span>
      <div class="champion-card__top">
        <span class="section-kicker">CHAMPION SPOTLIGHT</span>
        ${cat ? metricChip(cat.id) : `<span class="champ-lead-tag">${icon('crown')}POINTS LEADER</span>`}
      </div>
      <div class="champion-card__main">
        <div class="champ-avatar">${avatar(lead.employee, 'xxl')}<span class="champ-crown">${icon('crown')}</span></div>
        <div class="champ-info">
          <h3>${esc(lead.employee.name)}</h3>
          <div class="badge-row">${roleBadge(lead.employee.role)}${shiftChip(lead.employee.shift)}</div>
          <p>${cat ? 'Leads Building 1195 in ' + esc(cat.name) + ' for ' + esc(period.label) + '.' : 'Sets the neon standard for Building 1195 in ' + esc(period.label) + '.'}</p>
        </div>
      </div>
      <div class="champ-score"><strong>${cat ? fmtValue(cat.id, leadScore) : fmtInt(lead.points)}</strong><span>${cat ? esc(cat.unit) + ' approved' : 'Strive Points'}</span></div>
      <div class="champ-stats">
        <div><span>Approved Wins</span><b>${lead.wins}</b></div>
        <div><span>${cat ? 'Strive Points' : 'Top Metric'}</span><b title="${cat ? '' : esc(CATEGORIES[topMetricId].name)}">${cat ? fmtInt(lead.points) : esc(CHAMP_METRIC_SHORT[topMetricId])}</b></div>
        <div><span>Gap to #2</span><b>+${cat ? fmtValue(cat.id, gap) + ' ' + esc(cat.unit) : fmtInt(gap) + ' pts'}</b></div>
      </div>
      <button type="button" class="btn btn--soft champ-btn" data-action="open-profile" data-id="${esc(lead.employee.id)}"><span>View Full Profile</span>${icon('arrowRight')}</button>
    </section>`;
  } else {
    championHTML = `<section class="panel champion-card champion-card--empty">
      <div class="champion-card__top"><span class="section-kicker">CHAMPION SPOTLIGHT</span></div>
      ${emptyState('crown', 'The crown is open', 'No approved wins match this view yet. Log a win to crown the first leader.')}
    </section>`;
  }

  /* Review preview */
  const reviewPreview = pending.length
    ? pending.slice(0, 3).map(w => {
        const emp = Store.state.employees.find(e => e.id === w.employeeId);
        const c = CATEGORIES[w.categoryId];
        if (!emp) return '';
        return `<div class="queue-mini">
          <span class="queue-mini__ico" style="--c:${c.color};--c-rgb:${c.rgb}">${icon(c.icon)}</span>
          <div class="queue-mini__main">
            <div class="queue-mini__top"><strong>${esc(emp.name)}</strong><span>+${fmtInt(w.points)} pts</span></div>
            <div class="queue-mini__meta">${w.source === 'qr' ? '<span class="qr-tag">via QR</span> · ' : ''}${esc(c.short)} · ${fmtValue(w.categoryId, w.value)} ${esc(c.unit)} · ${fmtShort(w.date)}</div>
            <p>${esc(w.note || 'No note added.')}</p>
          </div>
          <div class="queue-mini__actions">
            <button type="button" class="mini-btn mini-btn--approve" data-action="approve-win" data-id="${esc(w.id)}" title="Approve win" aria-label="Approve win for ${esc(emp.name)}">${icon('check')}</button>
            <button type="button" class="mini-btn mini-btn--reject" data-action="reject-win" data-id="${esc(w.id)}" title="Return win" aria-label="Return win for ${esc(emp.name)}">${icon('x')}</button>
          </div>
        </div>`;
      }).join('')
    : emptyState('checkCircle', 'Inbox zero', 'No QR submissions are waiting. Share the QR code so people can send wins in.', `<a class="btn btn--ghost btn--sm" href="review.html#qr">${icon('inbox')}<span>QR code</span></a>`);

  const reviewPanel = `<section class="panel review-preview">
    ${sectionHead('FROM THE FLOOR', 'My Inbox', `${pending.length ? `<span class="count-badge">${pending.length} waiting</span>` : ''}${linkArrow('review.html#qr', 'QR & inbox')}`)}
    <div class="queue-mini-list">${reviewPreview}</div>
    ${pending.length > 3 ? `<div class="panel-foot-link"><a href="review.html" class="text-link">See all ${pending.length} wins waiting for my call${icon('arrowRight')}</a></div>` : ''}
  </section>`;

  /* Activity */
  const activity = Store.state.activity.slice(0, 6);
  const activityPanel = `<section class="panel activity-panel">
    ${sectionHead('MY FEED', 'Recent Activity', `<span class="head-hint">${icon('bolt')}Latest first</span>`)}
    <div class="act-list">
      ${activity.length ? activity.map(a => `<div class="act-item">
        <span class="act-ico act-ico--${esc(a.type)}">${icon(activityIcon(a.type))}</span>
        <div class="act-body"><p>${esc(a.text)}</p><small>${timeAgo(a.ts)}</small></div>
      </div>`).join('') : emptyState('activity', 'No activity yet', 'Log a win to start the feed.')}
    </div>
  </section>`;

  /* QR intake strip */
  const qrBanner = `<section class="panel qr-banner" aria-label="QR intake">
    <div class="qr-banner__code"><img src="assets/img/qr-submit.svg" width="112" height="112" alt="QR code for the win submission page" decoding="async"></div>
    <div class="qr-banner__copy">
      <span class="section-kicker">QR INTAKE</span>
      <h2>Let people send their wins</h2>
      <p>Share or print this code. Anyone can scan it, pick one or more categories, and send what they finished. No login needed. Each submission waits in my inbox until I approve it.</p>
    </div>
    <div class="qr-banner__actions">
      <a class="btn btn--gold btn--sm" href="review.html#qr">${icon('inbox')}<span>QR &amp; Inbox</span></a>
      <button type="button" class="btn btn--ghost btn--sm" data-action="print-qr">${icon('save')}<span>Print QR</span></button>
    </div>
  </section>`;

  return `<div class="page">
    ${heroHTML}
    ${filterBar(['period', 'category', 'shift', 'role'], `${esc(period.label)} · ${fmtInt(approved.length)} approved win${approved.length === 1 ? '' : 's'} in view`)}
    ${kpiHTML}
    ${ringsHTML}
    ${metricSection}
    <div class="grid grid--12">
      <div class="col-8">${chartHTML}</div>
      <div class="col-4">${shiftPanel}</div>
    </div>
    ${monthPanel}
    ${showdown}
    ${qrBanner}
    <div class="grid grid--12">
      <div class="col-7">${lbPreview}</div>
      <div class="col-5">${championHTML}</div>
    </div>
    <div class="grid grid--12">
      <div class="col-7">${reviewPanel}</div>
      <div class="col-5">${activityPanel}</div>
    </div>
    <footer class="page-foot">
      <span>${brandMark(22)} Thrive To Strive 95 · My Tracker</span>
      <span>Season · ${esc(seasonRangeLabel())} · <a href="data.html#values">Category values</a> · <a href="data.html">Data Vault</a></span>
    </footer>
  </div>`;
};

/* ============================================================
   LEADERBOARD
   ============================================================ */
TTS.pages.leaderboard = function renderLeaderboard() {
  const scope = getScope();
  const period = PERIODS[scope.period];
  const cat = scope.category !== 'all' ? CATEGORIES[scope.category] : null;
  const lb = buildLeaderboard(scope);
  const query = App.local.lbSearch.trim().toLowerCase();
  const filtered = query
    ? lb.filter(r => `${r.employee.name} ${r.employee.role} shift ${r.employee.shift} s${r.employee.shift}`.toLowerCase().includes(query))
    : lb;
  const top = lb.slice(0, 3);
  const scoreName = cat ? cat.name : 'Strive Points';
  const scoreOf = r => cat ? r.metrics[cat.id].value : r.points;
  const fmtScore = v => cat ? fmtValue(cat.id, v) + ' ' + esc(cat.unit) : fmtInt(v) + ' pts';

  const hero = pageHero({
    eyebrow: `HALL OF EXCELLENCE // ${esc(period.label.toUpperCase())}`,
    tone: 'gold',
    title: 'Leaderboard',
    desc: `Every approved win, ranked. ${cat ? 'Ordered by <strong>' + esc(cat.name) + '</strong> for this view.' : 'Ordered by <strong>Strive Points</strong> across all six categories.'} Use the filter deck to slice by month or season range, shift, designation, or category.`,
    actions: `<a class="btn btn--ghost" href="guide.html#scoring">${icon('bookOpen')}<span>Scoring rules</span></a><button type="button" class="btn btn--gold" data-action="open-win">${icon('plus')}<span>Log a Win</span></button>`
  });

  const ordered = [top[1], top[0], top[2]].filter(Boolean);
  const podium = ordered.length ? `<section class="podium" aria-label="Top three">${ordered.map(r => {
    const place = r.rank;
    const lead = top[0];
    const gap = place === 1 ? Math.max(0, scoreOf(r) - (top[1] ? scoreOf(top[1]) : 0)) : Math.max(0, scoreOf(lead) - scoreOf(r));
    const gapText = place === 1
      ? (top[1] && scoreOf(top[1]) > 0 ? `Leads #2 by ${fmtScore(gap)}` : 'Top of the board')
      : `Gap to #1: ${fmtScore(gap)}`;
    return `<article class="podium-card podium-card--${place}${place === 1 ? ' is-champion' : ''}" style="--i:${place}">
      <div class="podium-card__medal">${icon(place === 1 ? 'crown' : place === 2 ? 'medal' : 'award')}</div>
      <span class="podium-card__place">#${place}</span>
      <button type="button" class="podium-card__person" data-action="open-profile" data-id="${esc(r.employee.id)}">
        <span class="podium-card__avatar">${avatar(r.employee, 'xl')}</span>
        <span class="podium-card__name">${esc(r.employee.name)}</span>
        <span class="badge-row">${roleBadge(r.employee.role)}${shiftChip(r.employee.shift)}</span>
      </button>
      <div class="podium-card__score"><strong>${cat ? fmtValue(cat.id, r.metrics[cat.id].value) : fmtInt(r.points)}<small>${cat ? esc(cat.unit) : 'pts'}</small></strong><span>${r.wins} approved win${r.wins === 1 ? '' : 's'}${cat ? ' · ' + fmtInt(r.points) + ' pts' : ''}</span></div>
      <div class="podium-card__gap">${icon(place === 1 ? 'trendingUp' : 'target')}${gapText}</div>
    </article>`;
  }).join('')}</section>` : '';

  const emptyRow = !lb.length
    ? `<tr><td colspan="11">${emptyState('users', 'No people yet', 'The tracker starts fresh with no names. Add yourself first to open the season.', `<button type="button" class="btn btn--gold btn--sm" data-action="open-add-employee">${icon('userPlus')}<span>Add Person</span></button>`)}</td></tr>`
    : `<tr><td colspan="11">${emptyState('search', 'No people match that search', 'Try a different name, designation, or shift.', `<button type="button" class="btn btn--ghost btn--sm" data-action="clear-lb-search">Clear search</button>`)}</td></tr>`;
  const rowsHTML = filtered.length ? filtered.map(r => `<tr class="lb-tr${r.rank <= 3 ? ' is-top' : ''}">
      <td><span class="rank-pill rank-pill--${r.rank <= 3 ? r.rank : 'n'}">${r.rank}</span></td>
      <td>
        <button type="button" class="person-cell" data-action="open-profile" data-id="${esc(r.employee.id)}">
          ${avatar(r.employee, 'sm')}
          <span class="person-cell__txt"><strong>${esc(r.employee.name)}</strong>${roleBadge(r.employee.role)}</span>
        </button>
      </td>
      <td>${shiftChip(r.employee.shift, true)}</td>
      <td class="num">${r.wins}</td>
      ${CATEGORY_ORDER.map(id => `<td class="num col-metric${scope.category === id ? ' is-sel' : ''}">${fmtValue(id, r.metrics[id].value)}<small>${esc(CATEGORIES[id].unitShort || '')}</small></td>`).join('')}
      <td class="num td-points"><strong>${fmtInt(r.points)}</strong></td>
      <td class="td-arrow"><button type="button" class="row-arrow" data-action="open-profile" data-id="${esc(r.employee.id)}" aria-label="Open ${esc(r.employee.name)} profile">${icon('chevronRight')}</button></td>
    </tr>`).join('') : emptyRow;

  const table = `<section class="panel table-panel">
    <div class="table-tools">
      <div class="search-box">${icon('search')}<input type="search" data-search="lbSearch" value="${esc(App.local.lbSearch)}" placeholder="Search person, designation, or shift…" aria-label="Search leaderboard" autocomplete="off"></div>
      <div class="table-tools__meta">
        <span>${filtered.length} of ${lb.length} people</span>
        <span class="pill-note">${icon(cat ? cat.icon : 'trophy')} Ranked by ${esc(scoreName)}</span>
      </div>
    </div>
    <div class="table-scroll">
      <table class="data-table lb-table">
        <thead><tr>
          <th class="th-rank">Rank</th><th>Person</th><th>Shift</th><th class="num">Wins</th>
          ${CATEGORY_ORDER.map(id => `<th class="num col-metric${scope.category === id ? ' is-sel' : ''}" title="${esc(CATEGORIES[id].name)}">${esc(CATEGORIES[id].short)}</th>`).join('')}
          <th class="num">Points</th><th></th>
        </tr></thead>
        <tbody>${rowsHTML}</tbody>
      </table>
    </div>
    <div class="table-foot">
      <span>${icon('info')} Category columns show raw approved totals for the selected period. Points are calculated with each category’s current value.</span>
      <span>${lb.filter(r => r.wins > 0).length} people on the board</span>
    </div>
  </section>`;

  const formula = `<section class="formula-strip" aria-label="Scoring rates">
    ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; return `<div class="formula-item" style="--c:${c.color};--c-rgb:${c.rgb}"><span class="formula-item__ico">${icon(c.icon)}</span><div><strong>${esc(c.short)}</strong><span>${esc(rateLabel(id))}</span></div></div>`; }).join('')}
  </section>`;

  return `<div class="page">
    ${hero}
    ${filterBar(['period', 'category', 'shift', 'role'], `${esc(period.label)} · ${fmtInt(winScope(scope, { status: 'approved' }).length)} approved wins in view`)}
    ${podium}
    ${table}
    ${formula}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Hall of Excellence</span><span>Only approved wins count toward rankings · <a href="data.html#values">Adjust category values</a></span></footer>
  </div>`;
};

/* ============================================================
   SHIFT ARENA
   ============================================================ */
TTS.pages.shifts = function renderShifts() {
  const scope = getScope();
  const base = Object.assign({}, scope, { shift: 'all' });
  const period = PERIODS[scope.period];
  const cat = scope.category !== 'all' ? CATEGORIES[scope.category] : null;
  const shifts = shiftAggregates(base);
  const allShifts = shiftAggregates(Object.assign({}, base, { category: 'all' }));
  const totalScore = sum(shifts, s => s.score);
  const totalPoints = sum(shifts, s => s.points);
  const totalWins = sum(shifts, s => s.wins);
  const leader = shifts.slice().sort((a, b) => b.score - a.score || b.wins - a.wins)[0];
  const metricMax = {};
  CATEGORY_ORDER.forEach(id => { metricMax[id] = Math.max(...shifts.map(s => s.metrics[id].value), 1); });

  const hero = pageHero({
    eyebrow: `SHIFT ARENA // FOUR CREWS. ONE STANDARD. // ${esc(period.label.toUpperCase())}`,
    tone: 'cyan',
    title: 'Shift Arena',
    desc: `Four shifts go head-to-head across Building 1195. ${cat ? 'This board ranks crews by <strong>' + esc(cat.name) + '</strong>.' : 'This board ranks crews by <strong>Strive Points</strong>.'} Pick the full season or any single month with Period, then filter by category or designation.`,
    actions: `<a class="btn btn--ghost" href="roster.html">${icon('users')}<span>View people</span></a><button type="button" class="btn btn--gold" data-action="open-win">${icon('plus')}<span>Log a Win</span></button>`
  });

  const cards = shifts.map((s, idx) => {
    const isLeader = leader && leader.score > 0 && leader.id === s.id;
    const share = Math.round(s.share * 100);
    const showTop = s.top && s.top.employee && s.wins > 0;
    return `<article class="panel shift-card${isLeader ? ' is-leader' : ''}" style="--c:${s.color};--c-rgb:${s.rgb};--i:${idx}">
      <span class="shift-card__wash" aria-hidden="true"></span>
      <div class="shift-card__head">
        <div class="shift-card__title"><span class="shift-code">${s.short}</span><h3>${s.label}</h3><p>${s.tag}</p></div>
        ${isLeader ? `<span class="lead-chip">${icon('crown')}Leading</span>` : `<span class="share-chip">${share}% share</span>`}
      </div>
      <div class="shift-card__score"><strong>${cat ? fmtValue(cat.id, s.metrics[cat.id].value) : fmtInt(s.points)}</strong><span>${cat ? esc(cat.unit) : 'Strive Points'}</span></div>
      <div class="shift-card__meta"><span>${fmtInt(s.points)} pts</span><span>${s.wins} win${s.wins === 1 ? '' : 's'}</span><span>${s.active}/${s.members.length} active</span></div>
      <div class="shift-card__bar"><i style="width:${Math.max(2, share)}%"></i></div>
      <div class="shift-card__breakdown">
        ${CATEGORY_ORDER.map(id => {
          const c = CATEGORIES[id];
          const m = s.metrics[id];
          const w = Math.round((m.value / metricMax[id]) * 100);
          const best = m.value > 0 && m.value === Math.max(...shifts.map(x => x.metrics[id].value));
          return `<div class="sc-metric${best ? ' is-best' : ''}${scope.category === id ? ' is-sel' : ''}">
            <span class="sc-metric__label"><i style="background:${c.color}"></i>${esc(c.short)}${best ? icon('star', 'sc-star') : ''}</span>
            <span class="sc-metric__val">${fmtValue(id, m.value)} <small>${esc(c.unit)}</small></span>
            <span class="sc-metric__bar"><i style="width:${w}%;background:${c.color}"></i></span>
          </div>`;
        }).join('')}
      </div>
      <div class="shift-card__people">
        ${showTop ? `<button type="button" class="shift-top" data-action="open-profile" data-id="${esc(s.top.employee.id)}">
          ${avatar(s.top.employee, 'sm')}
          <span><small>Top performer</small><strong>${esc(s.top.employee.name)}</strong></span>
          <b>${cat ? fmtValue(cat.id, s.top.raw) + ' ' + esc(cat.unit) : fmtInt(s.top.points) + ' pts'}</b>
        </button>` : `<div class="shift-top shift-top--empty">${icon('target')}<span><small>Top performer</small><strong>No approved wins yet</strong></span></div>`}
        <div class="shift-chain">
          <span><small>Team Lead</small>${s.teamLead ? `<button type="button" data-action="open-profile" data-id="${esc(s.teamLead.id)}">${esc(shortName(s.teamLead.name))}</button>` : '—'}</span>
          <span><small>Designate</small>${s.designate ? `<button type="button" data-action="open-profile" data-id="${esc(s.designate.id)}">${esc(shortName(s.designate.name))}</button>` : '—'}</span>
        </div>
      </div>
    </article>`;
  }).join('');

  /* The Big Board: big neon columns for the selected scoring view */
  const showdownItems = shifts.map(s => ({ short: s.short, label: s.label, color: s.color, value: s.score, points: s.points }));
  const showdown = `<section class="panel shift-showdown-panel">
    ${sectionHead('SHIFT VS SHIFT', cat ? 'The Big Board · ' + esc(cat.short) : 'The Big Board', `<span class="chart-pill"${cat ? ` style="--c:${cat.color};--c-rgb:${cat.rgb}"` : ''}>${icon(cat ? cat.icon : 'sparkles')}${cat ? esc(cat.name) : 'Strive Points'}</span>`)}
    <p class="chart-meta">${cat ? 'Approved ' + esc(cat.name) + ' (' + esc(cat.unit) + ') per shift. The tallest bar wins this category.' : 'Approved Strive Points per shift. Each bar sums all six categories.'} ${esc(period.label)} · all four shifts.</p>
    ${buildShiftColumns(showdownItems, { mode: cat ? 'value' : 'points', catId: cat ? cat.id : 'all', unit: cat ? cat.unit : 'pts', unitShort: cat ? cat.unitShort : 'pts', aria: (cat ? cat.name : 'Strive Points') + ' by shift' })}
  </section>`;

  /* Six-axis neon radar: one closed shape per shift across all six metrics */
  const radarItems = allShifts.map(s => ({
    short: s.short, label: s.label, color: s.color, points: s.points,
    values: Object.fromEntries(CATEGORY_ORDER.map(id => [id, s.metrics[id].value]))
  }));
  const radarPanel = `<section class="panel shift-radar-panel">
    ${sectionHead('SIX-AXIS SCAN', 'Shift Radar', `<span class="chart-pill" style="--c:#22e4ff;--c-rgb:34,228,255">${icon('target')}All six metrics</span>`)}
    <p class="chart-meta">Each spoke is scaled to the leading crew on that metric, so the widest shape owns the most categories. Raw leader value sits on each axis. All four shifts · ${esc(period.label)}.</p>
    <div class="radar-layout">
      ${buildRadar(radarItems, { aria: 'Radar chart comparing four shifts across six metrics' })}
      <div class="radar-readout">
        ${CATEGORY_ORDER.map(id => {
          const c = CATEGORIES[id];
          const vals = allShifts.map(s => ({ s, v: s.metrics[id].value })).sort((a, b) => b.v - a.v);
          const top = vals[0];
          return `<div class="radar-readout__row" style="--c:${c.color};--c-rgb:${c.rgb}">
            <span class="radar-readout__ico">${icon(c.icon)}</span>
            <div><small>${esc(c.name)}</small><strong>${top.v > 0 ? esc(top.s.label) + ' leads · ' + fmtValue(id, top.v) + ' ' + esc(c.unit) : 'No approved wins yet'}</strong></div>
          </div>`;
        }).join('')}
      </div>
    </div>
  </section>`;

  /* Every metric, every shift: six head-to-head bar groups */
  const metricShift = `<section class="metric-shift-section">
    ${sectionHead('EVERY METRIC, EVERY SHIFT', 'Shift vs Shift · Metric by Metric', `<span class="head-hint">${icon('barChart')}Best shift in each metric gets the crown</span>`)}
    <div class="ms-grid">
      ${CATEGORY_ORDER.map(id => {
        const c = CATEGORIES[id];
        const vals = allShifts.map(s => ({ shift: s, value: s.metrics[id].value, points: s.metrics[id].points }));
        const top = Math.max(...vals.map(v => v.value), 0);
        return `<article class="panel ms-card${scope.category === id ? ' is-sel' : ''}" style="--c:${c.color};--c-rgb:${c.rgb}">
          <div class="ms-card__head">
            <span class="ms-card__ico">${icon(c.icon)}</span>
            <div class="ms-card__title"><h3>${esc(c.name)}</h3><span>${esc(rateLabel(id))}</span></div>
            <span class="ms-card__total">${fmtValue(id, vals.reduce((a, v) => a + v.value, 0))}<small>${esc(c.unit)}</small></span>
          </div>
          <div class="ms-rows">
            ${vals.map(v => {
              const w = top > 0 ? Math.max(2, Math.round((v.value / top) * 100)) : 0;
              const best = v.value > 0 && v.value === top;
              return `<div class="ms-row${best ? ' is-best' : ''}" style="--sc:${v.shift.color};--sc-rgb:${v.shift.rgb}">
                <span class="ms-row__shift"><i></i>${v.shift.short}</span>
                <span class="ms-row__bar"><i style="width:${w}%"></i></span>
                <span class="ms-row__val">${fmtValue(id, v.value)} <small>${esc(c.unitShort)}</small>${best ? icon('crown', 'ms-crown') : ''}</span>
              </div>`;
            }).join('')}
          </div>
          <div class="ms-card__foot">${icon('sparkles')}${fmtInt(vals.reduce((a, v) => a + v.points, 0))} Strive Points across all four shifts</div>
        </article>`;
      }).join('')}
    </div>
  </section>`;

  /* Head-to-head matrix (always all six metrics for context) */
  const matrixRows = [];
  matrixRows.push({
    key: 'wins', label: 'Approved Wins', icon: 'checkCircle', selected: false,
    values: allShifts.map(s => s.wins), fmt: v => fmtInt(v)
  });
  matrixRows.push({
    key: 'points', label: 'Strive Points', icon: 'sparkles', selected: false,
    values: allShifts.map(s => s.points), fmt: v => fmtInt(v)
  });
  CATEGORY_ORDER.forEach(id => {
    const c = CATEGORIES[id];
    matrixRows.push({
      key: id, label: c.name, icon: c.icon, color: c.color, selected: scope.category === id,
      values: allShifts.map(s => s.metrics[id].value), fmt: v => fmtValue(id, v) + ' ' + esc(c.unit)
    });
  });
  const matrixHTMLRows = matrixRows.map(row => {
    const max = Math.max(...row.values);
    const winners = row.values.map((v, i) => v === max && v > 0 ? i : -1).filter(i => i >= 0);
    return `<tr class="${row.selected ? 'is-sel' : ''}">
      <td><span class="matrix-label">${icon(row.icon)}<span>${esc(row.label)}${row.selected ? '<small>Selected metric</small>' : ''}</span></span></td>
      ${row.values.map((v, i) => `<td class="num${winners.includes(i) ? ' is-win' : ''}">${row.fmt(v)}${winners.includes(i) ? icon('crown', 'matrix-crown') : ''}</td>`).join('')}
    </tr>`;
  }).join('');

  const matrix = `<section class="panel matrix-panel">
    ${sectionHead('HEAD-TO-HEAD', 'The Shift Matrix', `<span class="head-hint">${icon('crown')}Crowned cells lead that row</span>`)}
    <div class="table-scroll">
      <table class="data-table matrix-table">
        <thead><tr><th>Measure</th>${allShifts.map(s => `<th class="num" style="color:${s.color}"><i class="dot" style="background:${s.color}"></i>${s.label}</th>`).join('')}</tr></thead>
        <tbody>${matrixHTMLRows}</tbody>
      </table>
    </div>
    <p class="matrix-note">${icon('info')} The matrix shows all six metrics for context. The cards above follow the metric filter in the Filter Deck.</p>
  </section>`;

  /* Insight cards */
  const metricRaces = CATEGORY_ORDER.map(id => {
    const vals = allShifts.map(s => ({ shift: s, value: s.metrics[id].value })).sort((a, b) => b.value - a.value);
    const gap = vals[0].value - (vals[1] ? vals[1].value : 0);
    return { id, top: vals[0], second: vals[1], gap, hasData: vals[0].value > 0 };
  }).filter(r => r.hasData);
  const closest = metricRaces.slice().sort((a, b) => a.gap - b.gap)[0];
  const biggest = metricRaces.slice().sort((a, b) => b.gap - a.gap)[0];
  const leaderLine = leader && leader.score > 0
    ? `${leader.label} leads ${cat ? esc(cat.short) : 'the arena'} at ${Math.round(leader.share * 100)}% share (${cat ? fmtValue(cat.id, leader.metrics[cat.id].value) + ' ' + esc(cat.unit) : fmtInt(leader.points) + ' pts'}).`
    : 'No approved wins in this view yet.';

  const insights = `<section class="insight-row">
    <article class="panel insight-card" style="--c:${leader ? leader.color : '#ffb31f'};--c-rgb:${leader ? leader.rgb : '255,179,31'}">
      <span class="insight-card__ico">${icon('crown')}</span>
      <div><span class="section-kicker">TOP CREW</span><h3>${leader && leader.score > 0 ? leader.label : 'Open race'}</h3><p>${leaderLine}</p></div>
    </article>
    <article class="panel insight-card" style="--c:#22e4ff;--c-rgb:34,228,255">
      <span class="insight-card__ico">${icon('target')}</span>
      <div><span class="section-kicker">CLOSEST RACE</span><h3>${closest ? esc(CATEGORIES[closest.id].name) : 'No data yet'}</h3><p>${closest ? `${closest.top.shift.label} leads ${closest.second.shift.label} by just ${fmtValue(closest.id, closest.gap)} ${esc(CATEGORIES[closest.id].unit)}.` : 'Log and approve wins to reveal the closest contest.'}</p></div>
    </article>
    <article class="panel insight-card" style="--c:#ff7a2f;--c-rgb:255,122,47">
      <span class="insight-card__ico">${icon('trendingUp')}</span>
      <div><span class="section-kicker">BIGGEST MARGIN</span><h3>${biggest ? esc(CATEGORIES[biggest.id].name) : 'No data yet'}</h3><p>${biggest ? `${biggest.top.shift.label} is ahead of ${biggest.second.shift.label} by ${fmtValue(biggest.id, biggest.gap)} ${esc(CATEGORIES[biggest.id].unit)}.` : 'Log and approve wins to reveal the biggest margin.'}</p></div>
    </article>
  </section>`;

  return `<div class="page">
    ${hero}
    ${filterBar(['period', 'category', 'role'], 'All four shifts · ' + esc(period.label) + ' · ' + fmtInt(totalWins) + ' approved wins · ' + fmtInt(totalPoints) + ' pts')}
    <div class="shift-summary-strip">
      <div><span>Total shift output</span><strong>${cat ? fmtValue(cat.id, shifts.reduce((a, s) => a + s.metrics[cat.id].value, 0)) + ' ' + esc(cat.unit) : fmtInt(totalPoints) + ' pts'}</strong></div>
      <div><span>Approved wins</span><strong>${fmtInt(totalWins)}</strong></div>
      <div><span>Leading crew</span><strong style="color:${leader && leader.score > 0 ? leader.color : 'inherit'}">${leader && leader.score > 0 ? leader.label + ' · ' + Math.round(leader.share * 100) + '%' : '—'}</strong></div>
      <div><span>Scoring view</span><strong>${cat ? esc(cat.name) : 'Strive Points'}</strong></div>
    </div>
    ${showdown}
    ${radarPanel}
    <section class="shift-grid">${cards}</section>
    ${metricShift}
    ${matrix}
    ${insights}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Shift Arena</span><span>Shift filter is locked here so all four crews can compete. Every metric has its own bar race above.</span></footer>
  </div>`;
};

/* Leaderboard search clear action */
TTS.actions['clear-lb-search'] = () => {
  App.local.lbSearch = '';
  renderPage({ preserve: true });
  const input = document.querySelector('[data-search="lbSearch"]');
  if (input) input.focus();
};
