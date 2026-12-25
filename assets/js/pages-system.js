/* THRIVE TO STRIVE 95 — Data Vault (master users, backups, category values & targets) and Field Guide */

let mastersBusy = false;
let pendingRemoveMaster = '';
function fetchMasters() {
  if (mastersBusy) return;
  if (typeof CloudSync === 'undefined' || !CloudSync.info().signedIn) return;
  mastersBusy = true;
  CloudSync.listMasters().then(rows => {
    App.local.masters = rows;
    App.local.mastersError = false;
  }).catch(() => {
    /* Keep a list that is already on screen; show the retry line only when there is nothing to show. */
    if (!Array.isArray(App.local.masters)) { App.local.masters = null; App.local.mastersError = true; }
  }).then(() => {
    mastersBusy = false;
    fillMasterList();
  });
}

function masterListHTML() {
  const cs = CloudSync.info();
  const me = String(cs.email || '').toLowerCase();
  const owner = String(cs.masterEmail || '').toLowerCase();
  const rows = App.local.masters;
  if (App.local.mastersError) return `<p class="masters-empty">Could not load the master list. <button type="button" class="text-btn" data-action="masters-reload">${icon('refresh')}Try again</button></p>`;
  if (!Array.isArray(rows)) return `<p class="masters-empty">Loading master users…</p>`;
  if (!rows.length) return `<p class="masters-empty">No master users yet.</p>`;
  return `<ul class="masters-list">${rows.map(row => {
    const email = String(row.email || '').toLowerCase();
    const isOwner = row.role === 'owner' || email === owner;
    const isMe = email === me;
    return `<li class="masters-row">
      <span class="masters-row__ico">${icon(isOwner ? 'crown' : 'shield')}</span>
      <div class="masters-row__txt">
        <strong>${esc(email)}</strong>
        <span class="masters-row__tags">${isOwner ? '<em class="masters-tag masters-tag--owner">Owner</em>' : ''}${isMe ? '<em class="masters-tag">You</em>' : ''}</span>
      </div>
      <div class="masters-row__actions">
        <button type="button" class="btn btn--ghost btn--sm" data-action="master-send-link" data-email="${esc(email)}">${icon('link')}<span>Send link</span></button>
        ${!isOwner && !isMe ? `<button type="button" class="btn btn--danger-ghost btn--sm" data-action="master-remove" data-email="${esc(email)}">${icon('trash')}<span>Remove</span></button>` : ''}
      </div>
    </li>`;
  }).join('')}</ul>`;
}

function fillMasterList() {
  const box = document.getElementById('masterList');
  if (box) box.innerHTML = masterListHTML();
}

/* ============================================================
   DATA VAULT PAGE
   ============================================================ */
TTS.pages.data = function renderData() {
  const s = Store.state;
  const cs = CloudSync.info();

  const hero = pageHero({
    eyebrow: 'SYSTEM // DATA VAULT',
    tone: 'cyan',
    title: 'Data Vault',
    desc: 'Master users, tracking period, category values and targets, JSON and CSV backups, and the activity log.',
    actions: `<button type="button" class="btn btn--ghost" data-action="download-json">${icon('download')}<span>Download backup</span></button>`
  });

  /* Master users panel */
  const masterPanel = `<section class="panel master-panel" id="master">
    ${sectionHead('MASTER ACCESS', 'Master Users', `<span class="head-hint">${icon('lock')}People who can open my tracker</span>`)}
    <div class="master-grid">
      <div class="masters-block">
        <div class="master-card">
          <span class="master-card__ico">${icon('shield')}</span>
          <div class="master-card__txt"><span class="section-kicker">SIGNED IN AS</span><strong>${esc(cs.email || cs.masterEmail)}</strong><small>Every master user can open the same tracker on any device.</small></div>
          <span class="file-state file-state--ok">${icon('checkCircle')}Master</span>
        </div>
        <div id="masterList" class="masters-list-wrap">${masterListHTML()}</div>
        <form id="masterAddForm" class="master-add" novalidate autocomplete="off">
          <label class="field">
            <span class="field__label">Add another master user</span>
            <span class="master-add__row">
              <input class="input" type="email" name="email" id="masterAddEmail" placeholder="name@example.com" maxlength="120" autocomplete="off" required aria-label="New master email">
              <button type="submit" class="btn btn--gold btn--sm">${icon('userPlus')}<span>Add master</span></button>
            </span>
          </label>
          <p class="form-error" id="masterAddError" role="alert" hidden></p>
          <p class="field__help">${icon('info')}<span>They get a sign-in link by email. After they sign in, they can set their own password here. The owner account cannot be removed.</span></p>
        </form>
      </div>
      <form id="passwordForm" class="master-form" novalidate autocomplete="off">
        <span class="master-form__title">${icon('lock')}Set or change your password</span>
        <div class="field-row">
          <label class="field"><span class="field__label">New password</span><input class="input" type="password" name="password" id="masterPassword" minlength="8" autocomplete="new-password" placeholder="At least 8 characters" required></label>
          <label class="field"><span class="field__label">Confirm password</span><input class="input" type="password" name="confirm" id="masterPassword2" minlength="8" autocomplete="new-password" placeholder="Type it again" required></label>
        </div>
        <p class="field__help">${icon('info')}<span>Use this password with <strong>${esc(cs.email || cs.masterEmail)}</strong> to sign in on any device. First sign-in? Use <strong>Email me a sign-in link</strong> on the sign-in screen, then set your password here.</span></p>
        <p class="form-error" id="passwordError" role="alert" hidden></p>
        <div class="master-form__foot">
          <button type="submit" class="btn btn--gold btn--sm">${icon('lock')}<span>Save password</span></button>
          <button type="button" class="btn btn--ghost btn--sm" data-action="sign-out">${icon('power')}<span>Sign out</span></button>
        </div>
      </form>
    </div>
  </section>`;

  /* Backup & transfer */
  const backupPanel = `<section class="panel backup-panel">
    ${sectionHead('EXTRA SAFETY NET', 'Backup, Import &amp; Export', `<span class="head-hint">${icon('shield')}JSON file · works anywhere</span>`)}
    <div class="backup-grid">
      <div class="backup-tile">
        <span class="backup-tile__ico" style="--c:#ffb31f;--c-rgb:255,179,31">${icon('download')}</span>
        <h3>Download JSON backup</h3>
        <p>One file with every person, win, category value, target, and activity entry from the tracker. Keep it on a USB drive or my own storage.</p>
        <button type="button" class="btn btn--gold btn--sm" data-action="download-json">${icon('download')}<span>Download backup (.json)</span></button>
      </div>
      <div class="backup-tile">
        <span class="backup-tile__ico" style="--c:#22e4ff;--c-rgb:34,228,255">${icon('barChart')}</span>
        <h3>Export wins for Excel</h3>
        <p>A spreadsheet-ready CSV of every entry with date, month, person, shift, designation, category, quantity, points, status, source, and note.</p>
        <button type="button" class="btn btn--ghost btn--sm" data-action="export-csv">${icon('download')}<span>Download wins (.csv)</span></button>
      </div>
      <div class="backup-tile">
        <span class="backup-tile__ico" style="--c:#ff7a2f;--c-rgb:255,122,47">${icon('upload')}</span>
        <h3>Import a backup</h3>
        <p>Restore a JSON backup into the tracker. You see what is inside before anything is replaced.</p>
        <label class="btn btn--ghost btn--sm file-btn">${icon('upload')}<span>Choose backup file…</span><input type="file" id="importFile" accept=".json,application/json" data-import-file aria-label="Choose a JSON backup file"></label>
      </div>
    </div>
    <div class="backup-panel__foot">
      <span>${icon('info')} Importing replaces the tracker for every device. Download a backup first if you are unsure.</span>
      <button type="button" class="btn btn--danger-ghost btn--sm" data-action="wipe-data">${icon('trash')}<span>Clear all data</span></button>
    </div>
  </section>`;

  /* Tracking period (owner sets the window and adds months) */
  const pRange = activePeriodRange();
  const pCount = PERIOD_MONTHS.length;
  const pAtCount = pCount >= MAX_PERIOD_MONTHS;
  const pAtEnd = ymIndex(pRange.end) >= ymIndex(MAX_PERIOD_YM);
  const pMaxed = pAtCount || pAtEnd;
  const pLimitMsg = pAtCount ? `Window limit reached (${MAX_PERIOD_MONTHS} months).` : `The window cannot go past ${monthMetaFromYM(MAX_PERIOD_YM).full}.`;
  const pNext = pMaxed ? null : monthMetaFromYM(addMonthsYM(pRange.end, 1));
  const pStartISO = seasonStartISO();
  const pEndISO = seasonEndISO();
  const pStatus = TODAY_ISO > pEndISO
    ? { ico: 'alertTriangle', text: `The window ended ${fmtDate(pEndISO)}. Add the next month so new wins keep counting.` }
    : TODAY_ISO < pStartISO
      ? { ico: 'clock', text: `The window opens ${fmtDate(pStartISO)}. Wins dated before then stay outside Full Season.` }
      : { ico: 'checkCircle', text: `Now tracking ${monthMetaFromYM(TODAY_ISO.slice(0, 7)).full}. ${pCount} month${pCount === 1 ? '' : 's'} in this window.` };
  const periodPanel = `<section class="panel targets-panel period-panel" id="period">
    ${sectionHead('TRACKING WINDOW', 'Tracking Period', `<span class="head-hint">${icon('calendar')}${esc(seasonRangeLabel())} · ${pCount} month${pCount === 1 ? '' : 's'}</span>`)}
    <p class="chart-meta">Set the first and last month of this tracker. Full Season totals, targets, and month-to-month comparisons count only wins dated inside this window. Wins dated outside it stay in All Time and in backups. When the last month ends, click <strong>Add next month</strong> to extend the window one month at a time.</p>
    <form id="periodForm" class="period-form" novalidate autocomplete="off">
      <div class="period-form__grid">
        <label class="field">
          <span class="field__label">First month</span>
          <input class="input" type="month" name="start" id="periodStart" value="${esc(pRange.start)}" min="${MIN_PERIOD_YM}" max="${MAX_PERIOD_YM}" required>
        </label>
        <span class="period-form__to" aria-hidden="true">${icon('arrowRight')}</span>
        <label class="field">
          <span class="field__label">Last month</span>
          <input class="input" type="month" name="end" id="periodEnd" value="${esc(pRange.end)}" min="${MIN_PERIOD_YM}" max="${MAX_PERIOD_YM}" required>
        </label>
      </div>
      <div class="period-status">${icon(pStatus.ico)}<span>${esc(pStatus.text)}</span></div>
      <p class="form-error" id="periodError" role="alert" hidden></p>
      <div class="targets-form__foot">
        <span>${icon('info')} ${esc(seasonRangeLongLabel())}. Saving updates every board, chart, target, and monthly total at once.</span>
        <div>
          ${pNext
            ? `<button type="button" class="btn btn--ghost btn--sm" data-action="period-extend">${icon('plus')}<span>Add next month (${esc(pNext.label)} ${pNext.year})</span></button>`
            : `<span class="period-max">${esc(pLimitMsg)}</span>`}
          <button type="submit" class="btn btn--gold btn--sm">${icon('save')}<span>Save period</span></button>
        </div>
      </div>
    </form>
  </section>`;

  /* Category values & targets */
  const valuesPanel = `<section class="panel targets-panel values-panel" id="values">
    ${sectionHead('WHAT EACH CATEGORY IS WORTH', 'Category Values &amp; Targets', `<span class="head-hint">${icon('sliders')}Points per unit · annual targets</span>`)}
    <p class="chart-meta">Set what one unit of each category is worth in Strive Points, and the yearly target in its own unit. Every board and chart can show Full Season (${esc(seasonRangeLabel())}), any single month in the window, or All Time. Period targets are the yearly target scaled by time: each month uses 1/12, and Full Season uses ${pCount}/12 (${pCount} month${pCount === 1 ? '' : 's'}). When I change a value, every win recalculates with the new value.</p>
    <form id="targetsForm" class="targets-form values-form" novalidate autocomplete="off">
      ${CATEGORY_ORDER.map(id => {
        const c2 = CATEGORIES[id];
        return `<div class="target-field target-field--values" style="--c:${c2.color};--c-rgb:${c2.rgb}">
          <span class="target-field__label"><i>${icon(c2.icon)}</i><span><strong>${esc(c2.name)}</strong><small>${esc(rateLabel(id))}</small></span></span>
          <span class="target-field__inputs">
            <label class="value-input"><input type="number" name="rate_${id}" value="${esc(getRate(id))}" min="1" max="1000" step="1" inputmode="numeric" aria-label="${esc(c2.name)} points per ${esc(c2.unitOne)}"><em>pts / ${esc(c2.unitOne)}</em></label>
            <label class="value-input"><input type="number" name="target_${id}" value="${esc(Store.state.settings.targets[id])}" min="1" step="1" inputmode="numeric" aria-label="${esc(c2.name)} yearly target"><em>${esc(c2.unit)} target</em></label>
          </span>
        </div>`;
      }).join('')}
      <p class="form-error" id="targetsError" role="alert" hidden></p>
      <div class="targets-form__foot">
        <span>${icon('info')} Values and targets recalculate every board and total right away.</span>
        <div>
          <button type="button" class="btn btn--ghost btn--sm" data-action="targets-reset">${icon('rotateCcw')}<span>Defaults</span></button>
          <button type="submit" class="btn btn--gold btn--sm">${icon('save')}<span>Save values</span></button>
        </div>
      </div>
    </form>
  </section>`;

  const log = s.activity.slice(0, 28);
  const activityPanel = `<section class="panel data-log-panel">
    ${sectionHead('AUDIT TRAIL', 'Activity Log', `<span class="head-hint">${icon('activity')}Latest ${log.length} of ${s.activity.length} events</span>`)}
    <div class="data-log">
      ${log.length ? log.map(a => `<div class="data-log__row">
        <span class="act-ico act-ico--${esc(a.type)}">${icon(activityIcon(a.type))}</span>
        <span class="data-log__text">${esc(a.text)}</span>
        <span class="data-log__time" title="${esc(fmtDateTime(a.ts))}">${timeAgo(a.ts)}</span>
      </div>`).join('') : emptyState('activity', 'No activity yet', 'Changes will appear here as I log and approve wins.')}
    </div>
  </section>`;

  /* Refresh the list on every visit so a master added or removed on another device shows up. */
  if (!mastersBusy) setTimeout(() => fetchMasters(), 0);

  return `<div class="page page--data">
    ${hero}
    ${masterPanel}
    ${periodPanel}
    ${valuesPanel}
    ${backupPanel}
    ${activityPanel}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Data Vault</span><span>Format: versioned JSON (v3) · JSON backup for export and restore.</span></footer>
  </div>`;
};

/* ============================================================
   FILE HELPERS
   ============================================================ */
function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function csvEscape(v) {
  const s = String(v == null ? '' : v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function downloadJSONBackup() {
  const data = Store.exportObject();
  downloadBlob(`TTS95-Backup-${TODAY_ISO}.json`, JSON.stringify(data, null, 2), 'application/json');
  toast('Backup downloaded. Keep the JSON file somewhere safe.', { type: 'success', icon: 'download' });
}
function exportWinsCSV() {
  const emps = empIndex();
  const rows = Store.state.wins.slice().sort(sortWinsNewest).map(w => {
    const e = emps[w.employeeId];
    const c = CATEGORIES[w.categoryId];
    return [
      w.id, w.date, w.date ? w.date.slice(0, 7) : '', e ? e.name : '', e ? e.role : '', e ? 'Shift ' + e.shift : '',
      c ? c.name : '', c ? c.short : '', w.value, c ? c.unit : '', w.points,
      STATUS_META[w.status] ? STATUS_META[w.status].label : w.status,
      w.source === 'qr' ? 'QR' : 'Manual',
      w.note || '', w.createdAt || '', w.reviewedAt || ''
    ];
  });
  const header = ['Win ID', 'Date', 'Month', 'Person', 'Designation', 'Shift', 'Category', 'Category Short', 'Quantity', 'Unit', 'Strive Points', 'Status', 'Source', 'Win Note', 'Submitted At', 'Reviewed At'];
  const csv = '\uFEFF' + [header].concat(rows).map(r => r.map(csvEscape).join(',')).join('\r\n');
  downloadBlob(`TTS95-Wins-${TODAY_ISO}.csv`, csv, 'text/csv;charset=utf-8');
  toast(`Wins exported · ${rows.length} entries ready for Excel`, { type: 'success', icon: 'barChart' });
}

function importPreviewHTML(data, sourceName) {
  const counts = {
    emp: data.employees.length, wins: data.wins.length,
    approved: data.wins.filter(w => w.status === 'approved').length,
    pending: data.wins.filter(w => w.status === 'pending').length
  };
  const local = Store.state;
  const incomingPts = sum(data.wins.filter(w => w.status === 'approved'), w => w.points);
  const localPts = sum(local.wins.filter(w => w.status === 'approved'), w => w.points);
  return `<div class="modal-head">
      <span class="modal-head__ico">${icon('upload')}</span>
      <div class="modal-head__copy"><span class="eyebrow">RESTORE BACKUP</span><h2>Replace the tracker with this backup?</h2><p>Selected file: <strong>${esc(sourceName || 'backup.json')}</strong>.</p></div>
      <button type="button" class="icon-btn modal-close" data-action="import-cancel" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <div class="confirm-body">
      <div class="confirm-compare">
        <div class="confirm-col confirm-col--incoming">
          <span class="section-kicker">INCOMING BACKUP</span>
          <strong>${counts.wins} wins · ${fmtInt(incomingPts)} pts</strong>
          <span>${counts.emp} people · ${counts.approved} approved · ${counts.pending} pending</span>
          <small>Last saved ${data.meta && data.meta.updatedAt ? fmtDateTime(data.meta.updatedAt) : 'unknown date'}</small>
        </div>
        <span class="confirm-arrow">${icon('arrowRight')}</span>
        <div class="confirm-col">
          <span class="section-kicker">CURRENT TRACKER</span>
          <strong>${local.wins.length} wins · ${fmtInt(localPts)} pts</strong>
          <span>${local.employees.length} people · ${local.wins.filter(w => w.status === 'approved').length} approved</span>
          <small>Updated ${timeAgo(local.meta.updatedAt)}</small>
        </div>
      </div>
      <div class="callout callout--warn">${icon('alertTriangle')}<div><strong>This replaces the tracker for every device.</strong><p>People, wins, category values, targets, and activity will be replaced by the incoming backup, and every signed-in device will see the change. Download a backup first if you might need the current data.</p></div></div>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn--ghost" data-action="import-cancel">Cancel</button>
      <button type="button" class="btn btn--gold" data-action="import-confirm">${icon('rotateCcw')}<span>Replace data</span></button>
    </div>`;
}

function openImportConfirm(kind, data, sourceName) {
  App.local.pendingImport = { kind, data, sourceName: sourceName || '' };
  Modal.open(importPreviewHTML(data, sourceName), { size: 'lg', label: 'Confirm backup restore' });
}

function applyImportedData(entry) {
  if (!entry || !entry.data) return;
  const data = entry.data;
  Store.replaceAll(data, 'restore');
  Store.mutate(st => {
    st.activity.unshift(makeActivity('backup', `Backup restored${entry.sourceName ? ': ' + entry.sourceName : ''}`));
    st.activity = st.activity.slice(0, 240);
  }, 'restore');
  App.local.pendingImport = null;
  App.local.queueSelected.clear();
  App.local.queuePage = 1;
  App.local.metricPage = 1;
  if (!CATEGORIES[App.local.metricId]) App.local.metricId = 'ftw';
  Modal.close();
  updatePendingBadges();
  renderPage({ instant: true });
  setScrollInstant(0);
  const msg = `Data restored · ${Store.state.employees.length} people, ${Store.state.wins.length} wins`;
  toast(msg, { type: 'success', icon: 'checkCircle', duration: 6500 });
}

function handleImportFile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) {
    toast('That file is larger than 8 MB. Check that it is a Thrive To Strive 95 JSON backup.', { type: 'error' });
    input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      const data = Store.validateImport(parsed);
      openImportConfirm('file', data, file.name);
    } catch (err) {
      toast(err && err.message ? err.message : 'That file is not a valid Thrive To Strive 95 backup.', { type: 'error', duration: 6500 });
    } finally {
      input.value = '';
    }
  };
  reader.onerror = () => { toast('The file could not be read. Try again.', { type: 'error' }); input.value = ''; };
  reader.readAsText(file);
}

function confirmDialogHTML(o) {
  return `<div class="modal-head">
      <span class="modal-head__ico">${icon(o.icon || 'alertTriangle')}</span>
      <div class="modal-head__copy"><span class="eyebrow">${esc(o.eyebrow || 'CONFIRM')}</span><h2>${esc(o.title)}</h2><p>${o.sub || ''}</p></div>
      <button type="button" class="icon-btn modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <div class="confirm-body"><p class="confirm-copy">${o.body}</p></div>
    <div class="modal-foot">
      <button type="button" class="btn btn--ghost" data-action="close-modal">Cancel</button>
      <button type="button" class="btn ${o.danger ? 'btn--danger' : 'btn--gold'}" data-action="${esc(o.confirmAction)}">${icon(o.confirmIcon || 'check')}<span>${esc(o.confirmLabel || 'Confirm')}</span></button>
    </div>`;
}

/* ============================================================
   DATA VAULT ACTIONS
   ============================================================ */
Object.assign(TTS.actions, {
  'download-json': () => downloadJSONBackup(),
  'export-csv': () => exportWinsCSV(),

  'masters-reload': () => {
    App.local.masters = null;
    App.local.mastersError = false;
    fillMasterList();
    fetchMasters();
  },

  'master-send-link': async el => {
    const email = String(el.dataset.email || '');
    if (!email) return;
    const old = el.innerHTML;
    el.disabled = true;
    el.innerHTML = `${icon('clock')}<span>Sending…</span>`;
    try {
      await CloudSync.sendMasterInvite(email);
      toast('Sign-in link sent to ' + email + '.', { type: 'success', icon: 'link', duration: 6000 });
    } catch (err) {
      toast((err && err.message) || 'Could not send the sign-in email. Try again in a moment.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
    if (el.isConnected) { el.disabled = false; el.innerHTML = old; }
  },

  'master-remove': el => {
    const email = String(el.dataset.email || '');
    if (!email) return;
    pendingRemoveMaster = email;
    Modal.open(confirmDialogHTML({
      icon: 'trash', eyebrow: 'MASTER USERS', title: 'Remove this master user?',
      sub: 'They will lose access to the tracker on every device.',
      body: `<strong>${esc(email)}</strong> will be removed from the master list. They cannot open the tracker again until a master user adds them back. The tracker data stays the same.`,
      confirmAction: 'master-remove-confirm', confirmLabel: 'Remove master', confirmIcon: 'trash', danger: true
    }), { size: 'md', label: 'Remove master user' });
  },

  'master-remove-confirm': async () => {
    const email = pendingRemoveMaster;
    if (!email) { Modal.close(); return; }
    const btn = document.querySelector('#modalRoot [data-action="master-remove-confirm"]');
    if (btn) btn.disabled = true;
    try {
      await CloudSync.removeMaster(email);
      if (Array.isArray(App.local.masters)) App.local.masters = App.local.masters.filter(m => String(m.email || '').toLowerCase() !== email.toLowerCase());
      pendingRemoveMaster = '';
      Modal.close();
      fillMasterList();
      toast(email + ' removed from master users.', { type: 'success', icon: 'trash' });
    } catch (err) {
      if (btn) btn.disabled = false;
      toast((err && err.message) || 'Could not remove that master user.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'period-extend': () => {
    const range = activePeriodRange();
    const atCount = periodMonthCount(range) >= MAX_PERIOD_MONTHS;
    const atEnd = ymIndex(range.end) >= ymIndex(MAX_PERIOD_YM);
    if (atCount || atEnd) {
      toast(atCount ? `The tracking window is at its limit (${MAX_PERIOD_MONTHS} months).` : `The window cannot go past ${monthMetaFromYM(MAX_PERIOD_YM).full}.`, { type: 'info', icon: 'info' });
      return;
    }
    const nextEnd = addMonthsYM(range.end, 1);
    const added = monthMetaFromYM(nextEnd);
    const next = sanitizePeriod({ start: range.start, end: nextEnd });
    /* Keep unsaved edits in the Category Values & Targets form below this panel. */
    const draft = {};
    document.querySelectorAll('#targetsForm input[name]').forEach(inp => { draft[inp.name] = inp.value; });
    Store.mutate(s => {
      s.settings.period = next;
      s.activity.unshift(makeActivity('system', `Extended tracking period to ${added.full}: ${monthRangeLabel(next)} (${periodMonthCount(next)} months)`));
      s.activity = s.activity.slice(0, 220);
    });
    renderPage({ preserve: true });
    let keptDraft = false;
    Object.keys(draft).forEach(name => {
      const inp = document.querySelector(`#targetsForm [name="${name}"]`);
      if (!inp) return;
      inp.value = draft[name];
      if (draft[name] !== String(inp.defaultValue)) keptDraft = true;
    });
    if (keptDraft) { const terr = document.getElementById('targetsError'); if (terr) terr.hidden = true; }
    toast(`${added.full} added. The window is now ${seasonRangeLabel()} (${PERIOD_MONTHS.length} months).${keptDraft ? ' Unsaved category values stay in the form.' : ''}`, { type: 'success', icon: 'calendar', duration: 6000 });
  },

  'targets-reset': () => {
    CATEGORY_ORDER.forEach(id => {
      const rInput = document.querySelector(`#targetsForm [name="rate_${id}"]`);
      if (rInput) rInput.value = DEFAULT_RATES[id];
      const input = document.querySelector(`#targetsForm [name="target_${id}"]`);
      if (input) input.value = DEFAULT_TARGETS[id];
    });
    const err = document.getElementById('targetsError');
    if (err) err.hidden = true;
    toast('Default values and targets filled in. Click Save values to apply them.', { type: 'info', icon: 'info' });
  },

  'import-cancel': () => {
    App.local.pendingImport = null;
    Modal.close();
  },
  'import-confirm': () => {
    const entry = App.local.pendingImport;
    if (!entry) { Modal.close(); return; }
    applyImportedData(entry);
  },

  'wipe-data': () => {
    Modal.open(confirmDialogHTML({
      icon: 'trash', eyebrow: 'CLEAR ALL DATA', title: 'Clear all data?',
      sub: 'Remove every person and win from my tracker.',
      body: `This deletes every person, win, category value change, target change, and activity entry and pushes the empty tracker to every device. <strong>This cannot be undone.</strong> Download a backup first if I need the current records.`,
      confirmAction: 'wipe-data-confirm', confirmLabel: 'Clear all data', confirmIcon: 'trash', danger: true
    }), { size: 'md', label: 'Clear all data' });
  },
  'wipe-data-confirm': () => {
    Store.clearAll();
    App.filters = Object.assign({}, DEFAULT_FILTERS);
    saveFilters();
    App.local.queueSelected.clear();
    App.local.queuePage = 1;
    App.local.metricPage = 1;
    App.local.rosterSearch = '';
    App.local.rosterShift = 'all';
    App.local.rosterRole = 'all';
    App.local.lbSearch = '';
    App.local.metricSearch = '';
    App.local.queueSearch = '';
    Modal.close();
    renderPage({ instant: true });
    setScrollInstant(0);
    toast('All data cleared. My tracker is empty and ready.', { type: 'success', icon: 'trash' });
  }
});

/* Category values & targets form submit */
TTS.submitHandlers.push(form => {
  if (form.id !== 'targetsForm') return false;
  const errEl = document.getElementById('targetsError');
  if (errEl) errEl.hidden = true;
  const nextRates = {};
  const nextTargets = {};
  for (const id of CATEGORY_ORDER) {
    const cat = CATEGORIES[id];
    const rInput = form.querySelector(`[name="rate_${id}"]`);
    const tInput = form.querySelector(`[name="target_${id}"]`);
    const rate = Number(rInput ? rInput.value : NaN);
    const target = Number(tInput ? tInput.value : NaN);
    if (!Number.isFinite(rate) || Math.round(rate) !== rate || rate < 1 || rate > 1000) {
      showFormError('targetsError', `Enter a whole-number value from 1 to 1000 for one ${cat.unitOne} of ${cat.name}.`);
      if (rInput) rInput.focus();
      return true;
    }
    if (!Number.isFinite(target) || target <= 0) {
      showFormError('targetsError', `Enter a target greater than zero for ${cat.name}.`);
      if (tInput) tInput.focus();
      return true;
    }
    if (target > 10000000) {
      showFormError('targetsError', `That target is too large for ${cat.name}.`);
      if (tInput) tInput.focus();
      return true;
    }
    nextRates[id] = rate;
    nextTargets[id] = target;
  }
  const prevRates = Object.assign({}, Store.state.settings.rates);
  const before = sum(Store.state.wins.filter(w => w.status === 'approved'), w => w.points);
  Store.mutate(s => {
    s.settings.rates = nextRates;
    s.settings.targets = nextTargets;
    s.wins.forEach(w => { w.points = calcPoints(w.categoryId, w.value); });
    const rateLine = CATEGORY_ORDER.filter(id => prevRates[id] !== nextRates[id]).map(id => `${CATEGORIES[id].short} ${nextRates[id]} per ${CATEGORIES[id].unitOne}`).join(', ');
    s.activity.unshift(makeActivity('system', rateLine ? `Updated category values (${rateLine}) and targets` : 'Updated category targets'));
    s.activity = s.activity.slice(0, 220);
  });
  const after = sum(Store.state.wins.filter(w => w.status === 'approved'), w => w.points);
  renderPage({ preserve: true });
  const diff = after - before;
  toast(diff !== 0
    ? `Values saved. Approved wins now total ${fmtInt(after)} pts (${diff > 0 ? '+' : ''}${fmtInt(diff)}).`
    : 'Category values and targets saved. Every board recalculated.', { type: 'success', icon: 'sliders' });
  return true;
});

/* Tracking period form submit */
TTS.submitHandlers.push(form => {
  if (form.id !== 'periodForm') return false;
  const errEl = document.getElementById('periodError');
  if (errEl) errEl.hidden = true;
  const startInput = form.querySelector('[name="start"]');
  const endInput = form.querySelector('[name="end"]');
  const start = String(startInput ? startInput.value : '');
  const end = String(endInput ? endInput.value : '');
  const minI = ymIndex(MIN_PERIOD_YM), maxI = ymIndex(MAX_PERIOD_YM);
  const si = ymIndex(start), ei = ymIndex(end);
  if (!Number.isFinite(si) || !Number.isFinite(ei)) {
    showFormError('periodError', 'Choose a first month and a last month.');
    return true;
  }
  if (si < minI || si > maxI || ei < minI || ei > maxI) {
    showFormError('periodError', `Choose months between ${monthMetaFromYM(MIN_PERIOD_YM).full} and ${monthMetaFromYM(MAX_PERIOD_YM).full}.`);
    return true;
  }
  if (ei < si) {
    showFormError('periodError', 'The last month must be the same as or after the first month.');
    if (endInput) endInput.focus();
    return true;
  }
  if (ei - si + 1 > MAX_PERIOD_MONTHS) {
    showFormError('periodError', `The window can cover up to ${MAX_PERIOD_MONTHS} months. Choose a shorter range.`);
    if (endInput) endInput.focus();
    return true;
  }
  const prev = activePeriodRange();
  const next = sanitizePeriod({ start, end });
  if (next.start === prev.start && next.end === prev.end) {
    toast(`The tracking period is already ${seasonRangeLabel()}.`, { type: 'info', icon: 'calendar' });
    return true;
  }
  const months = periodMonthCount(next);
  Store.mutate(s => {
    s.settings.period = next;
    s.activity.unshift(makeActivity('system', `Updated tracking period: ${monthRangeLabel(next)} (${months} month${months === 1 ? '' : 's'})`));
    s.activity = s.activity.slice(0, 220);
  });
  if (!hasPeriod(App.filters.period)) { App.filters.period = 'ytd'; saveFilters(); }
  renderPage({ preserve: true });
  const outside = Store.state.wins.filter(w => w.status === 'approved' && !inPeriod(w.date, 'ytd')).length;
  const note = outside ? ` ${outside} approved win${outside === 1 ? ' shows' : 's show'} only in All Time.` : '';
  const monthWord = PERIOD_MONTHS.length === 1 ? 'month' : 'months';
  toast(`Tracking period saved · ${seasonRangeLabel()} (${PERIOD_MONTHS.length} ${monthWord}).${note}`, { type: outside ? 'info' : 'success', icon: 'calendar', duration: outside ? 8000 : 5500 });
  return true;
});

/* Add master user form submit */
TTS.submitHandlers.push(form => {
  if (form.id !== 'masterAddForm') return false;
  const errEl = document.getElementById('masterAddError');
  if (errEl) errEl.hidden = true;
  const input = form.querySelector('#masterAddEmail');
  const email = String(input ? input.value : '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showFormError('masterAddError', 'Enter a valid email address.');
    if (input) input.focus();
    return true;
  }
  const existing = Array.isArray(App.local.masters) && App.local.masters.some(m => String(m.email || '').toLowerCase() === email);
  if (existing) {
    showFormError('masterAddError', 'That email is already a master user.');
    return true;
  }
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  CloudSync.addMaster(email).then(row => {
    const added = row || { email, role: 'master' };
    App.local.masters = (Array.isArray(App.local.masters) ? App.local.masters : []).concat([added]);
    if (input) input.value = '';
    fillMasterList();
    if (btn) btn.disabled = false;
    return CloudSync.sendMasterInvite(email).then(() => {
      toast(email + ' added as a master user. A sign-in link is on its way to their inbox.', { type: 'success', icon: 'userPlus', duration: 7000 });
    }).catch(err => {
      const why = err && err.message ? ' ' + err.message : '';
      toast(email + ' was added as a master user, but the sign-in email did not send.' + why, { type: 'info', icon: 'info', duration: 9000 });
    });
  }).catch(err => {
    if (btn) btn.disabled = false;
    showFormError('masterAddError', (err && err.message) || 'Could not add that master user. Try again.');
  });
  return true;
});

/* Master password form submit */
TTS.submitHandlers.push(form => {
  if (form.id !== 'passwordForm') return false;
  const errEl = document.getElementById('passwordError');
  if (errEl) errEl.hidden = true;
  const pw = String(form.password.value || '');
  const pw2 = String(form.confirm.value || '');
  if (pw.length < 8) { showFormError('passwordError', 'Use at least 8 characters for your password.'); return true; }
  if (pw !== pw2) { showFormError('passwordError', 'The two passwords do not match.'); return true; }
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  CloudSync.updatePassword(pw).then(() => {
    if (btn) btn.disabled = false;
    form.reset();
    toast('Password saved. Sign in with your email and this password on any device.', { type: 'success', icon: 'lock', duration: 6500 });
  }).catch(err => {
    if (btn) btn.disabled = false;
    showFormError('passwordError', (err && err.message) || 'Could not save your password. Try again.');
  });
  return true;
});

/* Import file input */
TTS.changeHandlers.push(target => {
  if (target.matches && target.matches('[data-import-file]')) {
    handleImportFile(target);
  }
});

/* ============================================================
   FIELD GUIDE PAGE
   ============================================================ */
TTS.pages.guide = function renderGuide() {
  const cs = CloudSync.info();
  const hero = pageHero({
    eyebrow: 'FIELD GUIDE // HOW MY TRACKER WORKS',
    tone: 'gold',
    title: 'Field Guide',
    desc: 'How I log wins, approve QR submissions, change what each category is worth, and track any single month. Everything I need in one place.',
    actions: `<button type="button" class="btn btn--gold" data-action="open-win">${icon('bolt')}<span>Log a Win</span></button><a class="btn btn--ghost" href="review.html#qr">${icon('inbox')}<span>QR &amp; Inbox</span></a>`
  });

  const nav = `<nav class="guide-nav" aria-label="Guide sections">
    <a href="#loop">${icon('compass')}The win loop</a>
    <a href="#monthly">${icon('calendar')}Track by month</a>
    <a href="#scoring">${icon('target')}Category values</a>
    <a href="#designations">${icon('users')}Shifts &amp; designations</a>
    <a href="#qr">${icon('inbox')}QR intake</a>
    <a href="#verification">${icon('shield')}My approval call</a>
    <a href="#backup">${icon('download')}JSON backups</a>
    <a href="#access">${icon('shield')}Master login</a>
    <a href="#faq">${icon('info')}FAQ</a>
  </nav>`;

  const loop = `<section class="guide-section" id="loop">
    ${sectionHead('START HERE', 'The 60-Second Loop', `<span class="head-hint">${icon('bolt')}Four steps from floor to glory</span>`)}
    <div class="guide-steps">
      <article class="panel guide-step" style="--c:#ffb31f;--c-rgb:255,179,31"><span class="guide-step__num">01</span><span class="guide-step__ico">${icon('bolt')}</span><h3>Log</h3><p>Tap <strong>Log a Win</strong> in the top bar, or use the quick-log chips on <a href="index.html">My Tracker</a>. Pick who did it, the category, quantity, and date. Add a short note so I remember what happened. Wins I log by hand count as soon as I save them.</p></article>
      <article class="panel guide-step" style="--c:#ff7a2f;--c-rgb:255,122,47"><span class="guide-step__num">02</span><span class="guide-step__ico">${icon('inbox')}</span><h3>Collect</h3><p>People scan the QR code and send wins in without a login. Submissions wait as pending wins in <a href="review.html">Inbox &amp; QR</a>. Tap <strong>Check for new</strong> there, or just open the app, and they arrive for my call.</p></article>
      <article class="panel guide-step" style="--c:#22e4ff;--c-rgb:34,228,255"><span class="guide-step__num">03</span><span class="guide-step__ico">${icon('trophy')}</span><h3>Approve</h3><p>I approve a win to count it, or return it when the details are thin. Approved wins add Strive Points using my category values, and every board updates on every device I sign in on.</p></article>
      <article class="panel guide-step" style="--c:#dbe7f5;--c-rgb:219,231,245"><span class="guide-step__num">04</span><span class="guide-step__ico">${icon('award')}</span><h3>Compare</h3><p>Graphs and comparisons stay: Momentum Curve, Season Target Rings, Shift Showdown, the Shift Radar, the <a href="leaderboard.html">Leaderboard</a>, and the <a href="awards.html">Hall of Fame</a>. Slice them by period (any single month or the whole season), category, shift, or designation.</p></article>
    </div>
  </section>`;

  const guideRange = seasonRangeLongLabel();
  const guideShort = seasonRangeLabel();
  const guideMonths = PERIOD_MONTHS.length;
  const monthly = `<section class="guide-section" id="monthly">
    ${sectionHead('ONE MONTH AT A TIME', 'Track by Month', `<span class="head-hint">${icon('calendar')}Any month in the window on every board</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('calendar')}</span><div><strong>1 · Pick a month</strong><p>Open the Filter Deck on <a href="index.html">My Tracker</a>, <a href="leaderboard.html">Leaderboard</a>, <a href="shifts.html">Shift Arena</a>, <a href="metrics.html">Metrics Vault</a>, <a href="review.html">Inbox &amp; QR</a>, or <a href="awards.html">Hall of Fame</a>. In <strong>Period</strong>, choose any month from ${esc(guideRange)}. Or click a month in the Month by Month table on My Tracker.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('barChart')}</span><div><strong>2 · Every board follows the month</strong><p>KPIs, target rings, the Leaderboard, Shift Arena, Metrics Vault, the inbox, and Hall of Fame all count only approved wins dated in that month. The Momentum Curve keeps every month of the window in view and highlights the month I pick, so I can compare it with the rest of the season.</p></div></div>
        <div class="guide-status guide-status--approved"><span>${icon('target')}</span><div><strong>3 · Monthly pace targets</strong><p>Period targets are my yearly target scaled by time: in a month view each category shows the monthly pace (yearly target ÷ 12), and Full Season uses the yearly target × ${guideMonths} ÷ 12 because ${esc(guideShort)} covers ${guideMonths} month${guideMonths === 1 ? '' : 's'}.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">GOOD TO KNOW</span>
        <ul>
          <li><strong>Month by Month table.</strong> My Tracker shows each month in ${esc(guideShort)} with approved wins, every category total, and Strive Points, plus the season total and my peak month. Click any month to focus it.</li>
          <li><strong>Change or extend the window.</strong> Open <a href="data.html#period">Data Vault → Tracking Period</a> to set the first and last month, or click <strong>Add next month</strong> after the last month ends to extend the window one month at a time. Totals, charts, and comparisons update at once.</li>
          <li><strong>Wins land in the month of their date.</strong> A win counts in the month shown on the entry, not the day I approved it.</li>
          <li><strong>Excel exports keep the month.</strong> Download wins (.csv) in Data Vault includes a Month column (for example ${esc(activePeriodRange().start)}), so a spreadsheet can group and total by month.</li>
          <li><strong>My inbox ignores the month filter.</strong> Pending wins wait in Inbox &amp; QR and on My Tracker until I approve or return them, whatever month or season range is on the boards.</li>
          <li><strong>Back to the whole season.</strong> Choose Full Season in the Period list, or press Reset in the Filter Deck, to see the full window again. All Time keeps wins dated outside the window too.</li>
        </ul>
      </div>
    </div>
  </section>`;

  const scoring = `<section class="guide-section" id="scoring">
    ${sectionHead('THE MATH', 'Category Values, My Rules', `<span class="head-hint">${icon('sliders')}Editable in <a href="data.html#values">Data Vault → Category Values &amp; Targets</a></span>`)}
    <div class="panel guide-score-panel">
      <div class="table-scroll">
        <table class="data-table guide-score-table">
          <thead><tr><th>Category</th><th>What it tracks</th><th>Unit</th><th>How it is counted</th><th class="num">Current value</th></tr></thead>
          <tbody>
            ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; return `<tr>
              <td><span class="guide-metric" style="--c:${c.color};--c-rgb:${c.rgb}"><i>${icon(c.icon)}</i><strong>${esc(c.name)}</strong></span></td>
              <td>${esc(c.desc)}</td>
              <td><code>${esc(c.unit)}</code></td>
              <td>${esc(countLabel(id))}</td>
              <td class="num td-points"><strong>${esc(rateLabel(id))}</strong></td>
            </tr>`; }).join('')}
          </tbody>
        </table>
      </div>
      <div class="guide-example">
        <div><span class="section-kicker">WORKED EXAMPLES (AT CURRENT VALUES)</span><p><strong>3 overtime hours</strong>: 3 × ${getRate('ot')} = <strong>${fmtInt(calcPoints('ot', 3))} Strive Points</strong>. <strong>2 flows to work</strong>: 2 × ${getRate('ftw')} = <strong>${fmtInt(calcPoints('ftw', 2))} Strive Points</strong>. <strong>6 safety work orders input</strong>: 6 × ${getRate('mos')} = <strong>${fmtInt(calcPoints('mos', 6))} Strive Points</strong>.</p><p><strong>4 safety work orders completed</strong>: 4 × ${getRate('moc')} = <strong>${fmtInt(calcPoints('moc', 4))} Strive Points</strong>. <strong>100 RedZone comments</strong>: 100 × ${getRate('rzc')} = <strong>${fmtInt(calcPoints('rzc', 100))} Strive Points</strong>. <strong>10 calls to play</strong>: 10 × ${getRate('ctp')} = <strong>${fmtInt(calcPoints('ctp', 10))} Strive Points</strong>. Overtime and doubletime points round to the nearest whole point on each entry.</p></div>
        <div><span class="section-kicker">GOOD TO KNOW</span><ul><li><strong>Defaults:</strong> OT hour ${DEFAULT_RATES.ot} pts · FTW ${DEFAULT_RATES.ftw} pts · safety WO input ${DEFAULT_RATES.mos} pts · safety WO completed ${DEFAULT_RATES.moc} pts · RedZone comment ${DEFAULT_RATES.rzc} pts (100 comments = ${fmtInt(DEFAULT_RATES.rzc * 100)} pts) · Call to Play ${DEFAULT_RATES.ctp} pts per call.</li><li><strong>I set the values.</strong> Change any category from 1 to 1000 points per unit in <a href="data.html#values">Data Vault</a>. Every saved win recalculates with the new value and the boards update at once.</li><li><strong>Only approved wins count.</strong> Pending and returned entries sit outside rankings and targets.</li><li><strong>Graphs and comparisons stay.</strong> Momentum Curve, Season Target Rings, Shift Showdown, Shift Radar, Leaderboard, and Hall of Fame all use my current values and targets.</li></ul></div>
      </div>
    </div>
  </section>`;

  const designations = `<section class="guide-section" id="designations">
    ${sectionHead('WHO IS ON THE FLOOR', 'Four Shifts &amp; Four Designations', `<span class="head-hint">${icon('users')}Everyone competes on the same boards</span>`)}
    <div class="grid grid--12">
      <div class="col-6">
        <div class="panel guide-roles">
          <h3 class="guide-subtitle">${icon('users')}Designations</h3>
          ${ROLE_ORDER.map(r => { const rm = ROLES[r]; return `<div class="guide-role" style="--c:${rm.color};--c-rgb:${rm.rgb}"><span class="guide-role__ico">${icon(rm.icon)}</span><div><strong>${esc(r)}</strong><p>${esc(rm.desc)}</p></div></div>`; }).join('')}
          <p class="guide-note">${icon('info')} Designations describe a person’s job. They do not change category values. A Technician and a Team Lead earn the same points for the same approved result.</p>
        </div>
      </div>
      <div class="col-6">
        <div class="panel guide-shifts">
          <h3 class="guide-subtitle">${icon('zap')}Shifts</h3>
          ${[1, 2, 3, 4].map(n => { const sm = SHIFT_META[n]; return `<div class="guide-shift" style="--c:${sm.color};--c-rgb:${sm.rgb}"><span class="guide-shift__code">${sm.short}</span><div><strong>${sm.label}</strong><p>${sm.tag} · One Team Lead, one Designate, two Tech Specialists, and three Technicians.</p></div></div>`; }).join('')}
          <p class="guide-note">${icon('info')} The Shift Arena always compares all four crews, so the shift filter is locked there. Use the Category filter to change the Big Board and the category-by-category bars. Every other board respects the shift filter.</p>
        </div>
      </div>
    </div>
  </section>`;

  const verification = `<section class="guide-section" id="verification">
    ${sectionHead('KEEP IT FAIR', 'My Approval Call', `<span class="head-hint">${icon('shield')}Approved, pending, or returned</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('checkCircle')}</span><div><strong>Approved</strong><p>I checked the source and approved it. Counts toward points, targets, rankings, and honors.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('clock')}</span><div><strong>Pending</strong><p>Sent in by QR or logged by me, but not decided yet. Sits in my inbox and counts for nothing until I approve it.</p></div></div>
        <div class="guide-status guide-status--rejected"><span>${icon('rotateCcw')}</span><div><strong>Returned</strong><p>Sent back because the detail or quantity needs a fix. Stays in the ledger history. Log a corrected entry when ready.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">HOUSE RULES</span>
        <ul>
          <li><strong>One entry per real result.</strong> Do not split or duplicate the same overtime hour, flow-to-work, safety WO input, safety WO completed, or comment.</li>
          <li><strong>Use the actual date.</strong> Entries must fall inside the tracking window (${esc(seasonRangeLabel())}) and cannot be dated in the future.</li>
          <li><strong>Write a useful note.</strong> Name the line, asset, or task. “Cleared a jam on Pack Line 2 before cut-off” beats “helped out.”</li>
          <li><strong>Use the real unit.</strong> Overtime and doubletime are entered in hours and can use up to two decimals. Flow-to-work, safety WO inputs, safety WO completed, and RedZone comments use whole numbers.</li>
          <li><strong>Check with the source open.</strong> Compare the entry to the time system, work-order system, or RedZone before approving it.</li>
          <li><strong>Mistakes are recoverable.</strong> Approve and Return show an Undo toast. Returned entries stay visible in the ledger.</li>
        </ul>
      </div>
    </div>
  </section>`;

  const qr = `<section class="guide-section" id="qr">
    ${sectionHead('QR INTAKE', 'Let People Send Their Wins', `<span class="head-hint">${icon('inbox')}No login needed to send</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('inbox')}</span><div><strong>1 · Share the code</strong><p>Open <a href="review.html#qr">Inbox &amp; QR</a> or use the strip on <a href="index.html">My Tracker</a>. Copy the link, download the PNG, or print the poster for the floor.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('bolt')}</span><div><strong>2 · They send</strong><p>The code opens <code>submit.html</code>. They enter their name, pick their shift, choose one or more categories with a quantity, and can add a short note. The public page can only send a new submission. It cannot read, change, or delete anything.</p></div></div>
        <div class="guide-status guide-status--approved"><span>${icon('checkCircle')}</span><div><strong>3 · I check my inbox</strong><p>My tracker checks for new submissions when I open it, when I return to the tab, and every minute. I can also tap <strong>Check for new</strong> in Inbox &amp; QR. Each submission arrives as a pending win marked <em>via QR</em>.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">WHAT HAPPENS ON ARRIVAL</span>
        <ul>
          <li><strong>One category, one pending win.</strong> When someone sends several categories at once, each category becomes its own pending win with the same name and shift.</li>
          <li><strong>New names are added for me.</strong> An unknown name joins People as a Technician on the submitted shift. I can edit the designation or shift later.</li>
          <li><strong>Nothing counts until I approve.</strong> Pending QR wins sit outside points and targets. Approve to count them or Return them.</li>
          <li><strong>No duplicates.</strong> Each submission is imported once and then marked as handled, so another device will not import it again.</li>
          <li><strong>The public link is send-only.</strong> Row Level Security lets the public page insert a new submission only. Only a master user can read submissions or mark them handled.</li>
        </ul>
      </div>
    </div>
  </section>`;

  const backup = `<section class="guide-section" id="backup">
    ${sectionHead('EXTRA SAFETY NET', 'JSON Backups in Three Steps', `<span class="head-hint">${icon('download')}JSON file · works in every browser</span>`)}
    <div class="panel guide-backup">
      <div class="guide-backup__steps">
        <div class="guide-backup-step"><span>1</span><div><h3>Download a backup</h3><p>Open <a href="data.html">Data Vault</a> and click <strong>Download backup</strong>. The file <code>TTS95-Backup-YYYY-MM-DD.json</code> holds every person, win, category value, target, and activity entry from the tracker.</p></div></div>
        <div class="guide-backup-step"><span>2</span><div><h3>Keep the file safe</h3><p>Store the JSON file on a USB drive, a shared folder, or your own storage. Do this after big changes or at the end of each week. Excel users can also export the wins as a CSV file.</p></div></div>
        <div class="guide-backup-step"><span>3</span><div><h3>Restore a backup</h3><p>Open Data Vault → <strong>Import a backup</strong> and choose the file. You see the incoming totals before anything is replaced. The change then shows on every signed-in device.</p></div></div>
      </div>
      <div class="guide-backup__side">
        <div class="guide-backup-card">
          <span class="section-kicker">WHAT IS IN A BACKUP</span>
          <div><code>TTS95-Backup-YYYY-MM-DD.json</code><small>Full tracker snapshot</small></div>
          <div><code>TTS95-Wins-YYYY-MM-DD.csv</code><small>Wins table for Excel</small></div>
        </div>
        <div class="callout callout--info">${icon('info')}<div><strong>Backups are extra safety.</strong><p>Changes save on their own about a second after I make them. A JSON backup is my extra copy for exports, a paper trail, or disaster recovery.</p></div></div>
        <div class="callout callout--gold">${icon('lock')}<div><strong>Master users only.</strong><p>Only master users can open the tracker. Add or remove them in <a href="data.html#master">Data Vault → Master Users</a>.</p></div></div>
      </div>
    </div>
  </section>`;

  const access = `<section class="guide-section" id="access">
    ${sectionHead('MASTER LOGIN &amp; DEVICES', 'One Scoreboard, Every Device', `<span class="head-hint">${icon('shield')}Master users only</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('users')}</span><div><strong>Master users</strong><p>The owner account is <strong>${esc(cs.masterEmail)}</strong>. Open <a href="data.html#master">Data Vault → Master Users</a> to add another master user by email. They get a sign-in link and can then open the same tracker. Remove a master user at any time; the owner account stays.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('lock')}</span><div><strong>Sign in</strong><p>Enter your email and password, or ask for a one-time email link. The session stays on the device, so you do not sign in on every visit.</p></div></div>
        <div class="guide-status guide-status--approved"><span>${icon('cloudCheck')}</span><div><strong>Every device</strong><p>Sign in on another phone, tablet, or computer and the same boards load. Changes save on their own, with no save button to press.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">GOOD TO KNOW</span>
        <ul>
          <li><strong>Add a master user:</strong> Data Vault → Master Users → enter their email → <strong>Add master</strong>. A sign-in link goes to their inbox. They set their own password after they sign in.</li>
          <li><strong>First sign-in:</strong> on the sign-in screen choose <strong>Email me a sign-in link</strong>, open the email on the same device, then set your password in <a href="data.html#master">Data Vault → Master Users</a>.</li>
          <li><strong>New device:</strong> open the site, enter your email and password, and the boards load. No export or import is needed.</li>
          <li><strong>Removed master user:</strong> they lose access the next time the app checks. Their sign-in stops working for the tracker.</li>
          <li><strong>Shared computer:</strong> use the power icon in the top bar to sign out when you finish.</li>
        </ul>
        <p class="guide-note">${icon('alertTriangle')}<span><strong>Clear all data</strong> in Data Vault removes every person and win for every device. Download a backup first if I may need the records.</span></p>
      </div>
    </div>
  </section>`;

  const faqItems = [
    ['Do I need to save or sync anything?', 'No. Changes save on their own about a second after I make them, and every device with a master login shows the same boards.'],
    ['What are the six scoring rules?', 'By default: one overtime or doubletime hour = 2 points (rounded to the nearest whole point), one flow-to-work = 100 points, each safety WO input = 10 points, each safety WO completed = 50 points, each RedZone comment = 10 points (100 comments = 1,000 points), and each Call to Play = 20 points for Team Leads. I can change any value from 1 to 1000 points per unit in Data Vault → Category Values & Targets. Only approved entries count.'],
    ['How do I sign in for the first time?', 'On the sign-in screen, enter your email and tap Email me a sign-in link. Open the email on the same device and the tracker loads. Then go to Data Vault → Master Users to set a password for quick sign-in on any device.'],
    ['I did not get the sign-in email. What now?', 'Check the spam or promotions folder. Sign-in emails are limited to about two per hour, so wait a few minutes before asking again. Once your password is set, sign in with the email and password instead. Expired links show a clear message on the sign-in screen; request a fresh one.'],
    ['Can I add another master user?', 'Yes. Open Data Vault → Master Users, enter their email, and click Add master. A sign-in link goes to their inbox. They can set their own password after they sign in. To remove a master user, click Remove next to their email. The owner account cannot be removed.'],
    ['How do I open the tracker on another computer or phone?', 'Open the site on that device, sign in with your master email and password (or an email link), and every board shows the same data. There is no separate sync step.'],
    ['What happens when the internet is down?', 'The installed app can open from its offline cache, but sign-in and saving need a connection. When the connection returns, sign in again and the boards reload. If a save fails, a message tells me. The next change tries again.'],
    ['How do I back up my data?', 'Open Data Vault and click Download backup. Keep the JSON file on a USB drive, a shared folder, or your own storage. CSV export is there for Excel. Import a backup to restore it; every signed-in device then sees the restored data.'],
    ['Can I change people, shifts, or designations?', 'Yes. Open People to add a person, or open any profile and choose Edit. Wins and history stay attached when I edit a person. An unknown name from a QR submission is added automatically as a Technician on the submitted shift.'],
    ['Can I fix an entry after I approve it?', 'Approve and Return choices can be undone from the toast right after I click them. If an entry needs a correction after that, log a corrected entry. Ask a master user to restore an older JSON backup if a larger rollback is needed. Check quantities against the source before approving.'],
    ['How do I change what each category is worth?', 'Open Data Vault → Category Values & Targets. Set points per unit and the annual target for each category, then click Save values. Every saved win recalculates at once, and every board, ring, and target bar updates. When I track a single month, the target is the yearly target ÷ 12. Defaults are one click away.'],
    ['Can I track a single month?', `Yes. Open Period in the Filter Deck on any board and pick any month from ${seasonRangeLongLabel()}. You can also click a month in the Month by Month table on My Tracker. Every board then uses only approved wins dated in that month, and the Momentum Curve highlights that month inside the full window. In a month view the target is the yearly target ÷ 12. My inbox is never filtered: pending wins always wait in Inbox & QR until I approve or return them. Pick Full Season or press Reset to return to the whole window.`],
    ['How do I change or extend the tracking window?', 'Open Data Vault → Tracking Period. Set the first and last month and click Save period, or click Add next month to extend the window by one month (for example from December 2027 to January 2028). Every board, chart, target, and Month by Month total updates at once. Wins dated outside the window stay in All Time. The window can cover up to 60 months.'],
    ['Why does the Shift Arena ignore my shift filter?', 'The arena compares all four shifts. If it applied your shift filter, only one crew would appear. The Big Board still follows the Category filter, and the category-by-category bars and Shift Radar always show all six categories.'],
    ['What does Clear all data do?', 'It removes every person, win, category value change, target change, and activity entry and pushes the empty tracker to every device. It cannot be undone. Download a JSON backup first if I may need the records.'],
    ['How does the QR code work?', 'The QR code opens the submit page for this site. People scan it, enter their name and shift, pick one or more categories with quantities, and send. No login is needed, and the public page can only send, never read. I tap Check for new in Inbox & QR, or simply open the app, and each submission waits as a pending win marked via QR until I approve or return it.']
  ];

  const faq = `<section class="guide-section" id="faq">
    ${sectionHead('QUESTIONS', 'Frequently Asked', `<span class="head-hint">${icon('bookOpen')}Quick answers</span>`)}
    <div class="panel guide-faq">
      ${faqItems.map((q, i) => `<details${i === 0 ? ' open' : ''}><summary><span>${esc(q[0])}</span>${icon('chevronDown')}</summary><p>${esc(q[1])}</p></details>`).join('')}
    </div>
  </section>`;

  const cta = `<section class="panel guide-cta">
    <span class="guide-cta__ico">${icon('bolt')}</span>
    <div><span class="section-kicker">READY WHEN I AM</span><h2>Every win on my board.</h2><p>Logging a win takes under a minute. QR submissions come to me for approval. JSON backups keep it safe.</p></div>
    <div class="guide-cta__actions"><button type="button" class="btn btn--gold" data-action="open-win">${icon('bolt')}<span>Log a Win</span></button><a class="btn btn--ghost" href="data.html#values">${icon('sliders')}<span>Category Values</span></a></div>
  </section>`;

  return `<div class="page page--guide">
    ${hero}
    ${nav}
    ${loop}
    ${monthly}
    ${scoring}
    ${designations}
    ${qr}
    ${verification}
    ${backup}
    ${access}
    ${faq}
    ${cta}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Field Guide</span><span>Building 1195 · Four shifts · Six categories · One neon standard.</span></footer>
  </div>`;
};
