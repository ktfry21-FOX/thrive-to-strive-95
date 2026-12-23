/* THRIVE TO STRIVE 95 — Data Vault (cloud store, master account, backups, category values & targets) and Field Guide */

let snapshotsLoading = false;
function fetchCloudSnapshots(force) {
  if (snapshotsLoading) return;
  if (!force && Array.isArray(App.local.cloudSnapshots)) return;
  if (typeof CloudSync === 'undefined' || !CloudSync.info().signedIn) return;
  snapshotsLoading = true;
  App.local.cloudSnapshotsError = false;
  CloudSync.listSnapshots().then(rows => {
    App.local.cloudSnapshots = rows;
    App.local.cloudSnapshotsError = false;
  }).catch(() => {
    App.local.cloudSnapshots = [];
    App.local.cloudSnapshotsError = true;
  }).then(() => {
    snapshotsLoading = false;
    scheduleVaultRerender();
  });
}

/* ============================================================
   DATA VAULT PAGE
   ============================================================ */
TTS.pages.data = function renderData() {
  const s = Store.state;
  const cs = CloudSync.info();
  const csTone = cs.status === 'error' ? 'error' : cs.status === 'synced' ? 'connected' : (cs.status === 'saving' || cs.status === 'loading') ? 'saving' : 'connected';
  const csColor = cs.status === 'error' ? '#ff8a93' : '#22e4ff';
  const csRgb = cs.status === 'error' ? '255,138,147' : '34,228,255';
  const csCardTitle = cs.status === 'error' ? 'Cloud save needs attention'
    : cs.status === 'saving' ? 'Saving to Supabase…'
    : cs.status === 'loading' ? 'Reading from Supabase…'
    : cs.status === 'synced' ? 'Cloud copy is up to date'
    : 'Connected to Supabase';
  const csTitle = cs.status === 'error' ? 'Supabase needs attention'
    : cs.status === 'saving' ? 'Saving to Supabase…'
    : cs.status === 'loading' ? 'Reading from Supabase…'
    : cs.status === 'synced' ? 'Connected · ' + esc(cs.host)
    : 'Connected · ' + esc(cs.host);
  const csDetail = cs.status === 'error' && cs.message
    ? cs.message
    : cs.status === 'synced'
      ? (cs.lastPushedAt ? 'Last save ' + fmtDateTime(cs.lastPushedAt) : 'Cloud copy is current.') + ' · Auto-save on'
      : (cs.status === 'saving' || cs.status === 'loading') ? 'Talking to Supabase…'
      : 'Signed in as ' + esc(cs.email || cs.masterEmail) + '. Auto-save is on: every change pushes about a second after you make it.';
  const emps = empIndex();
  const approved = s.wins.filter(w => w.status === 'approved');
  const pending = s.wins.filter(w => w.status === 'pending');
  const rejected = s.wins.filter(w => w.status === 'rejected');

  const hero = pageHero({
    eyebrow: 'SYSTEM // DATA VAULT',
    tone: 'cyan',
    title: 'Data Vault &amp; Cloud',
    desc: 'Every person, win, category value, target, and activity entry lives in my Supabase cloud workspace. No tracker data is stored in this browser. Sign in with the master account on any device to see the same boards. Category values, targets, JSON and CSV backups are all here.',
    actions: `<button type="button" class="btn btn--ghost" data-action="download-json">${icon('download')}<span>Download backup</span></button><a class="btn btn--gold" href="guide.html#cloud">${icon('bookOpen')}<span>How the cloud works</span></a>`
  });

  const statusCards = `<section class="vault-status-grid">
    <article class="panel status-card" style="--c:${csColor};--c-rgb:${csRgb}">
      <span class="status-card__ico">${icon('database')}</span>
      <div class="status-card__body"><span class="section-kicker">CLOUD STORE</span><strong>${csCardTitle}</strong><small>${esc(cs.host || 'Supabase')} · ${cs.lastPushedAt ? 'Last save ' + fmtDateTime(cs.lastPushedAt) : cs.lastPulledAt ? 'Loaded ' + fmtDateTime(cs.lastPulledAt) : 'Connected'}</small></div>
      <span class="status-card__ok ${cs.status === 'error' ? 'is-muted' : ''}">${icon(cs.status === 'error' ? 'alertTriangle' : 'checkCircle')}${cs.status === 'error' ? 'Check cloud' : 'Supabase'}</span>
    </article>
    <article class="panel status-card" style="--c:#ff9a2e;--c-rgb:255,154,46">
      <span class="status-card__ico">${icon('layers')}</span>
      <div class="status-card__body"><span class="section-kicker">SEASON RECORDS</span><strong>${s.employees.length} people · ${s.wins.length} wins</strong><small>${approved.length} approved · ${pending.length} pending · ${rejected.length} returned</small></div>
      <span class="status-card__ok">${icon('activity')}JSON v3</span>
    </article>
    <article class="panel status-card" style="--c:#ffb31f;--c-rgb:255,179,31">
      <span class="status-card__ico">${icon('shield')}</span>
      <div class="status-card__body"><span class="section-kicker">MASTER ACCOUNT</span><strong>${esc(cs.email || cs.masterEmail)}</strong><small>Signed in · only this account can read or write the tracker</small></div>
      <span class="status-card__ok">${icon('lock')}Master only</span>
    </article>
  </section>`;

  /* Cloud store panel */
  const busy = cs.status === 'saving' || cs.status === 'loading';
  const cloudActions = `<button type="button" class="btn btn--gold" data-action="supabase-push" ${busy ? 'disabled' : ''}>${icon('cloudUpload')}<span>Save to cloud now</span></button>
    <button type="button" class="btn btn--ghost" data-action="supabase-pull" ${busy ? 'disabled' : ''}>${icon('rotateCcw')}<span>Reload from cloud</span></button>
    <button type="button" class="btn btn--ghost" data-action="supabase-snapshot" ${busy ? 'disabled' : ''}>${icon('save')}<span>Cloud snapshot</span></button>`;

  const snaps = App.local.cloudSnapshots;
  let snapHTML;
  if (App.local.cloudSnapshotsError) snapHTML = `<p class="snap-empty">Could not read snapshots right now. They load again when the cloud answers.</p>`;
  else if (!Array.isArray(snaps)) snapHTML = `<p class="snap-empty">Loading snapshots…</p>`;
  else if (!snaps.length) snapHTML = `<p class="snap-empty">No cloud snapshots yet. Use <strong>Cloud snapshot</strong> before big changes to keep a dated copy.</p>`;
  else snapHTML = `<ul class="snap-list">${snaps.map(sn => `<li class="snap-list__item">
      <span class="snap-list__ico">${icon('save')}</span>
      <div><strong>${esc(sn.label || 'Cloud snapshot')}</strong><small>${timeAgo(sn.created_at)} · ${esc(fmtDateTime(sn.created_at))}</small></div>
    </li>`).join('')}</ul>`;

  const cloudPanel = `<section class="panel cloud-panel supabase-panel" id="cloud">
    <div class="cloud-panel__grid">
      <div class="cloud-panel__main">
        <div class="cloud-head">
          <span class="cloud-head__ico cloud-head__ico--supabase">${icon('database')}</span>
          <div><span class="section-kicker">SUPABASE CLOUD BACKEND</span><h2>One private workspace. Every device.</h2></div>
        </div>
        <p class="cloud-desc">The tracker saves to the <code>${esc(cs.table)}</code> row <code>${esc(cs.stateId)}</code> in your Supabase project. Every change pushes automatically about a second after you make it. Sign in on another phone, tablet, or computer and the same numbers load from the cloud. This browser keeps only your sign-in session, never a tracker copy.</p>
        <div class="cloud-status cloud-status--${csTone}"><span class="cloud-status__dot"></span><div><strong>${csTitle}</strong><span>${esc(csDetail)}</span></div></div>
        <div class="cloud-actions">${cloudActions}</div>
        <p class="cloud-privacy-note">${icon('shield')}<span>The publishable key in <code>assets/js/config.js</code> is public. Row Level Security lets only the signed-in master account read or write <code>${esc(cs.table)}</code>. Anyone else is refused, and no service key is ever placed in the app.</span></p>
      </div>
      <aside class="cloud-panel__side">
        <div class="cloud-file-card">
          <div class="cloud-file-card__head">
            <span class="folder-chip">${icon('database')}${esc(cs.host)}</span>
            <span class="file-state ${cs.status === 'error' ? 'file-state--err' : 'file-state--ok'}">${icon(cs.status === 'error' ? 'alertTriangle' : 'link')}${cs.status === 'error' ? 'Needs attention' : 'Connected'}</span>
          </div>
          <div class="file-row"><span class="file-ico">${icon('layers')}</span><div><strong>${esc(cs.table)}</strong><small>Workspace row · id = ${esc(cs.stateId)}</small></div></div>
          <div class="file-row file-row--sub"><span class="file-ico">${icon('save')}</span><div><strong>${esc(cs.snapshotTable)}</strong><small>Append-only cloud snapshots</small></div></div>
          <div class="file-row file-row--sub"><span class="file-ico">${icon('inbox')}</span><div><strong>${esc(cs.submissionTable)}</strong><small>Public QR intake · insert only</small></div></div>
          <div class="file-row file-row--sub"><span class="file-ico">${icon('cloudUpload')}</span><div><strong>Last save</strong><small>${cs.lastPushedAt ? esc(fmtDateTime(cs.lastPushedAt)) : 'No save from this session yet'}</small></div></div>
          <div class="file-row file-row--sub"><span class="file-ico">${icon('download')}</span><div><strong>Last cloud load</strong><small>${cs.lastPulledAt ? esc(fmtDateTime(cs.lastPulledAt)) : 'Not loaded yet'}</small></div></div>
        </div>
        <div class="snap-block">
          <span class="section-kicker">RECENT SNAPSHOTS</span>
          ${snapHTML}
        </div>
      </aside>
    </div>
  </section>`;

  /* Master account panel */
  const masterPanel = `<section class="panel master-panel" id="master">
    ${sectionHead('MASTER ACCESS', 'Master Account', `<span class="head-hint">${icon('lock')}Only this account opens my tracker</span>`)}
    <div class="master-grid">
      <div class="master-card">
        <span class="master-card__ico">${icon('shield')}</span>
        <div class="master-card__txt"><span class="section-kicker">SIGNED IN AS</span><strong>${esc(cs.email || cs.masterEmail)}</strong><small>Master login for ${esc(cs.host)} · workspace <code>${esc(cs.stateId)}</code></small></div>
        <span class="file-state file-state--ok">${icon('checkCircle')}Master</span>
      </div>
      <form id="passwordForm" class="master-form" novalidate autocomplete="off">
        <span class="master-form__title">${icon('lock')}Set or change the master password</span>
        <div class="field-row">
          <label class="field"><span class="field__label">New password</span><input class="input" type="password" name="password" id="masterPassword" minlength="8" autocomplete="new-password" placeholder="At least 8 characters" required></label>
          <label class="field"><span class="field__label">Confirm password</span><input class="input" type="password" name="confirm" id="masterPassword2" minlength="8" autocomplete="new-password" placeholder="Type it again" required></label>
        </div>
        <p class="field__help">${icon('info')}<span>Use this password with <strong>${esc(cs.masterEmail)}</strong> to sign in on any device. It goes only to Supabase Auth and is never stored in this app. First sign-in? Use <strong>Email me a sign-in link</strong> on the lock screen, then set the password here.</span></p>
        <p class="form-error" id="passwordError" role="alert" hidden></p>
        <div class="master-form__foot">
          <button type="submit" class="btn btn--gold btn--sm">${icon('lock')}<span>Save master password</span></button>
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
        <p>One file with every person, win, category value, target, and activity entry from the cloud workspace. Keep it on a USB drive or my own storage.</p>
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
        <p>Restore a JSON backup into the cloud workspace. You see what is inside before anything replaces the cloud copy.</p>
        <label class="btn btn--ghost btn--sm file-btn">${icon('upload')}<span>Choose backup file…</span><input type="file" id="importFile" accept=".json,application/json" data-import-file aria-label="Choose a JSON backup file"></label>
      </div>
    </div>
    <div class="backup-panel__foot">
      <span>${icon('info')} Importing replaces the cloud workspace for every device. Download a backup first if you are unsure.</span>
      <button type="button" class="btn btn--danger-ghost btn--sm" data-action="wipe-data">${icon('trash')}<span>Clear all data</span></button>
    </div>
  </section>`;

  /* Category values & targets */
  const valuesPanel = `<section class="panel targets-panel values-panel" id="values">
    ${sectionHead('WHAT EACH CATEGORY IS WORTH', 'Category Values &amp; Targets', `<span class="head-hint">${icon('sliders')}Points per unit · annual targets</span>`)}
    <p class="chart-meta">Set what one unit of each category is worth in Strive Points, and the yearly target in its own unit. Every board and chart can show the full year, a quarter, or any single month. Period targets are the yearly target scaled by time: Q4 uses 3/12 (25%) and each month uses 1/12. When I change a value, every win recalculates with the new value.</p>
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
        <span>${icon('info')} Values and targets save to Supabase and recalculate every board and total right away.</span>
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

  if (App.local.cloudSnapshots === null && !App.local.cloudSnapshotsError) setTimeout(() => fetchCloudSnapshots(false), 0);

  return `<div class="page page--data">
    ${hero}
    ${statusCards}
    ${cloudPanel}
    ${masterPanel}
    ${valuesPanel}
    ${backupPanel}
    ${activityPanel}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Data Vault</span><span>Format: versioned JSON (v3) · Cloud-backed by Supabase · JSON backup for export and restore.</span></footer>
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

function importPreviewHTML(kind, data, sourceName) {
  const counts = {
    emp: data.employees.length, wins: data.wins.length,
    approved: data.wins.filter(w => w.status === 'approved').length,
    pending: data.wins.filter(w => w.status === 'pending').length
  };
  const local = Store.state;
  const cs = CloudSync.info();
  const remotePts = sum(data.wins.filter(w => w.status === 'approved'), w => w.points);
  const localPts = sum(local.wins.filter(w => w.status === 'approved'), w => w.points);
  const isCloudCopy = kind === 'supabase';
  const title = isCloudCopy ? 'Reload the newest cloud copy?' : 'Replace the cloud workspace with this backup?';
  const sourceLine = isCloudCopy
    ? `This reads the newest saved copy from <strong>${esc(cs.table)}</strong> on ${esc(cs.host)}.`
    : `Selected file: <strong>${esc(sourceName || 'backup.json')}</strong>.`;
  return `<div class="modal-head">
      <span class="modal-head__ico">${icon(isCloudCopy ? 'database' : 'upload')}</span>
      <div class="modal-head__copy"><span class="eyebrow">${isCloudCopy ? 'CLOUD RELOAD' : 'RESTORE BACKUP'}</span><h2>${title}</h2><p>${sourceLine}</p></div>
      <button type="button" class="icon-btn modal-close" data-action="import-cancel" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <div class="confirm-body">
      <div class="confirm-compare">
        <div class="confirm-col confirm-col--incoming">
          <span class="section-kicker">${isCloudCopy ? 'CLOUD COPY' : 'INCOMING BACKUP'}</span>
          <strong>${counts.wins} wins · ${fmtInt(remotePts)} pts</strong>
          <span>${counts.emp} people · ${counts.approved} approved · ${counts.pending} pending</span>
          <small>Last saved ${data.meta && data.meta.updatedAt ? fmtDateTime(data.meta.updatedAt) : 'unknown date'}</small>
        </div>
        <span class="confirm-arrow">${icon('arrowRight')}</span>
        <div class="confirm-col">
          <span class="section-kicker">CURRENT ${isCloudCopy ? 'SCREEN DATA' : 'CLOUD WORKSPACE'}</span>
          <strong>${local.wins.length} wins · ${fmtInt(localPts)} pts</strong>
          <span>${local.employees.length} people · ${local.wins.filter(w => w.status === 'approved').length} approved</span>
          <small>Updated ${timeAgo(local.meta.updatedAt)}</small>
        </div>
      </div>
      ${isCloudCopy
        ? `<div class="callout callout--info">${icon('info')}<div><strong>This refreshes every board from Supabase.</strong><p>People, wins, category values, targets, and activity on screen are replaced by the newest saved cloud copy. Download a backup first if you want to keep the current view.</p></div></div>`
        : `<div class="callout callout--warn">${icon('alertTriangle')}<div><strong>This replaces the cloud workspace for every device.</strong><p>People, wins, category values, targets, and activity in Supabase will be replaced by the incoming backup, and every signed-in device will see the change. Download a backup first if you might need the current data.</p></div></div>`}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn--ghost" data-action="import-cancel">Cancel</button>
      <button type="button" class="btn btn--gold" data-action="import-confirm">${icon('rotateCcw')}<span>${isCloudCopy ? 'Reload cloud data' : 'Replace cloud data'}</span></button>
    </div>`;
}

function openImportConfirm(kind, data, sourceName) {
  App.local.pendingImport = { kind, data, sourceName: sourceName || '' };
  Modal.open(importPreviewHTML(kind, data, sourceName), { size: 'lg', label: 'Confirm backup restore' });
}

function applyImportedData(entry) {
  if (!entry || !entry.data) return;
  const data = entry.data;
  Store.replaceAll(data, 'restore');
  Store.mutate(st => {
    st.activity.unshift(makeActivity('backup', entry.kind === 'supabase' ? 'Cloud copy reloaded from Supabase' : `Backup restored to the cloud${entry.sourceName ? ': ' + entry.sourceName : ''}`));
    st.activity = st.activity.slice(0, 240);
  }, 'restore');
  App.local.pendingImport = null;
  App.local.queueSelected.clear();
  App.local.queuePage = 1;
  App.local.metricPage = 1;
  if (!CATEGORIES[App.local.metricId]) App.local.metricId = 'ftw';
  Modal.close();
  updatePendingBadges();
  updateSyncPill();
  renderPage({ preserve: false });
  window.scrollTo(0, 0);
  const msg = `Data restored · ${Store.state.employees.length} people, ${Store.state.wins.length} wins`;
  toast(msg, { type: 'success', icon: 'cloudCheck', duration: 6500 });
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

  'supabase-push': async () => {
    try {
      const res = await CloudSync.push();
      if (res && res.ok) toast('Saved to Supabase · ' + CloudSync.info().host, { type: 'success', icon: 'cloudCheck' });
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not save to Supabase.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'supabase-pull': async () => {
    try {
      const res = await CloudSync.pull();
      openImportConfirm('supabase', res.data);
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not read from Supabase.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'supabase-snapshot': async () => {
    try {
      await CloudSync.snapshot();
      App.local.cloudSnapshots = null;
      fetchCloudSnapshots(true);
      toast('Cloud snapshot saved to ' + CloudSync.info().snapshotTable + '.', { type: 'success', icon: 'save' });
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not save a cloud snapshot.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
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
      icon: 'trash', eyebrow: 'CLEAR CLOUD WORKSPACE', title: 'Clear all data?',
      sub: 'Remove every person and win from my Supabase workspace.',
      body: `This deletes every person, win, category value change, target change, and activity entry from the cloud workspace and pushes the empty tracker to every device. <strong>This cannot be undone.</strong> Download a backup first if I need the current records.`,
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
    renderPage({ preserve: false });
    window.scrollTo(0, 0);
    toast('Cloud workspace cleared. My tracker is empty and ready.', { type: 'success', icon: 'trash' });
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

/* Master password form submit */
TTS.submitHandlers.push(form => {
  if (form.id !== 'passwordForm') return false;
  const errEl = document.getElementById('passwordError');
  if (errEl) errEl.hidden = true;
  const pw = String(form.password.value || '');
  const pw2 = String(form.confirm.value || '');
  if (pw.length < 8) { showFormError('passwordError', 'Use at least 8 characters for the master password.'); return true; }
  if (pw !== pw2) { showFormError('passwordError', 'The two passwords do not match.'); return true; }
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  CloudSync.updatePassword(pw).then(() => {
    if (btn) btn.disabled = false;
    form.reset();
    toast('Master password saved. Sign in with your email and this password on any device.', { type: 'success', icon: 'lock', duration: 6500 });
  }).catch(err => {
    if (btn) btn.disabled = false;
    showFormError('passwordError', (err && err.message) || 'Could not save the master password. Try again.');
  });
  return true;
});

/* Import file input + cloud status changes */
TTS.changeHandlers.push(target => {
  if (target.matches && target.matches('[data-import-file]')) {
    handleImportFile(target);
  }
});

/* Re-render Data Vault when cloud status changes (keeps buttons and status current) */
let cloudRerenderTimer = null;
function scheduleVaultRerender() {
  if (document.body.dataset.page !== 'data') return;
  clearTimeout(cloudRerenderTimer);
  cloudRerenderTimer = setTimeout(() => {
    if (Modal.isOpen()) return;
    const ae = document.activeElement;
    if (ae && ae.closest && ae.closest('#passwordForm, #targetsForm')) return;
    renderPage({ preserve: true });
    if (typeof resettleHashScroll === 'function') resettleHashScroll();
  }, 80);
}
window.addEventListener('tts:supabase', scheduleVaultRerender);

/* ============================================================
   FIELD GUIDE PAGE
   ============================================================ */
TTS.pages.guide = function renderGuide() {
  const cs = CloudSync.info();
  const hero = pageHero({
    eyebrow: 'FIELD GUIDE // HOW MY TRACKER WORKS',
    tone: 'gold',
    title: 'Field Guide',
    desc: 'How I log wins, approve QR submissions, change what each category is worth, track any single month, and keep my tracker safe in Supabase. Everything I need in one place.',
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
    <a href="#cloud">${icon('database')}Cloud &amp; master login</a>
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

  const monthly = `<section class="guide-section" id="monthly">
    ${sectionHead('ONE MONTH AT A TIME', 'Track by Month', `<span class="head-hint">${icon('calendar')}Any month of 2026 on every board</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('calendar')}</span><div><strong>1 · Pick a month</strong><p>Open the Filter Deck on <a href="index.html">My Tracker</a>, <a href="leaderboard.html">Leaderboard</a>, <a href="shifts.html">Shift Arena</a>, <a href="metrics.html">Metrics Vault</a>, <a href="review.html">Inbox &amp; QR</a>, or <a href="awards.html">Hall of Fame</a>. In <strong>Period</strong>, choose any month from January 2026 to December 2026. Or click a month in the Month by Month table on My Tracker.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('barChart')}</span><div><strong>2 · Every board follows the month</strong><p>KPIs, target rings, the Leaderboard, Shift Arena, Metrics Vault, the inbox, and Hall of Fame all count only approved wins dated in that month. The Momentum Curve keeps all twelve months in view and highlights the month I pick, so I can compare it with the rest of the season.</p></div></div>
        <div class="guide-status guide-status--approved"><span>${icon('target')}</span><div><strong>3 · Monthly pace targets</strong><p>Period targets are my yearly target scaled by time: in a month view each category shows the monthly pace (yearly target ÷ 12), Q4 uses 3/12 of the yearly target, and YTD 2026 uses the full yearly target.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">GOOD TO KNOW</span>
        <ul>
          <li><strong>Month by Month table.</strong> My Tracker shows each month of 2026 with approved wins, every category total, and Strive Points, plus the season total and my peak month. Click any month to focus it.</li>
          <li><strong>Wins land in the month of their date.</strong> A win counts in the month shown on the entry, not the day I approved it.</li>
          <li><strong>Excel exports keep the month.</strong> Download wins (.csv) in Data Vault includes a Month column (for example 2026-03), so a spreadsheet can group and total by month.</li>
          <li><strong>My inbox ignores the month filter.</strong> Pending wins wait in Inbox &amp; QR and on My Tracker until I approve or return them, whatever month or season range is on the boards.</li>
          <li><strong>Back to the whole season.</strong> Choose YTD 2026 in the Period list, or press Reset in the Filter Deck, to see the full year again.</li>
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
        <div><span class="section-kicker">WORKED EXAMPLES (AT CURRENT VALUES)</span><p><strong>3 overtime days</strong>: 3 × ${getRate('ot')} = <strong>${fmtInt(calcPoints('ot', 3))} Strive Points</strong>. <strong>2 flows to work</strong>: 2 × ${getRate('ftw')} = <strong>${fmtInt(calcPoints('ftw', 2))} Strive Points</strong>. <strong>6 work orders submitted</strong>: 6 × ${getRate('mos')} = <strong>${fmtInt(calcPoints('mos', 6))} Strive Points</strong>.</p><p><strong>4 maintenance orders completed</strong>: 4 × ${getRate('moc')} = <strong>${fmtInt(calcPoints('moc', 4))} Strive Points</strong>. <strong>100 RedZone comments</strong>: 100 × ${getRate('rzc')} = <strong>${fmtInt(calcPoints('rzc', 100))} Strive Points</strong>.</p></div>
        <div><span class="section-kicker">GOOD TO KNOW</span><ul><li><strong>Defaults:</strong> OT day ${DEFAULT_RATES.ot} pts · FTW ${DEFAULT_RATES.ftw} pts · work order submitted ${DEFAULT_RATES.mos} pts · maintenance order completed ${DEFAULT_RATES.moc} pts · RedZone comment ${DEFAULT_RATES.rzc} pt (100 comments = ${DEFAULT_RATES.rzc * 100} pts).</li><li><strong>I set the values.</strong> Change any category from 1 to 1000 points per unit in <a href="data.html#values">Data Vault</a>. Every saved win recalculates with the new value and the boards update at once.</li><li><strong>Only approved wins count.</strong> Pending and returned entries sit outside rankings and targets.</li><li><strong>Graphs and comparisons stay.</strong> Momentum Curve, Season Target Rings, Shift Showdown, Shift Radar, Leaderboard, and Hall of Fame all use my current values and targets.</li></ul></div>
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
          <li><strong>One entry per real result.</strong> Do not split or duplicate the same overtime day, flow-to-work, work order, maintenance order, or comment.</li>
          <li><strong>Use the actual date.</strong> Entries must fall inside the 2026 season and cannot be dated in the future.</li>
          <li><strong>Write a useful note.</strong> Name the line, asset, or task. “Cleared a jam on Pack Line 2 before cut-off” beats “helped out.”</li>
          <li><strong>Use whole units.</strong> All five categories use whole numbers: overtime days, flow-to-work times, work orders submitted, maintenance orders completed, and RedZone comments.</li>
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
          <li><strong>The public link is send-only.</strong> Row Level Security lets the public page insert a new submission only. Only my master account can read submissions or mark them handled.</li>
        </ul>
      </div>
    </div>
  </section>`;

  const backup = `<section class="guide-section" id="backup">
    ${sectionHead('EXTRA SAFETY NET', 'JSON Backups in Three Steps', `<span class="head-hint">${icon('download')}JSON file · works in every browser</span>`)}
    <div class="panel guide-backup">
      <div class="guide-backup__steps">
        <div class="guide-backup-step"><span>1</span><div><h3>Download a backup</h3><p>Open <a href="data.html">Data Vault</a> and click <strong>Download backup</strong>. The file <code>TTS95-Backup-YYYY-MM-DD.json</code> holds every person, win, category value, target, and activity entry from the cloud workspace.</p></div></div>
        <div class="guide-backup-step"><span>2</span><div><h3>Keep the file safe</h3><p>Store the JSON file on a USB drive, a shared folder, or your own cloud storage. Do this after big changes or at the end of each week. Excel users can also export the wins as a CSV file.</p></div></div>
        <div class="guide-backup-step"><span>3</span><div><h3>Restore a backup</h3><p>Open Data Vault → <strong>Import a backup</strong> and choose the file. You see the incoming totals before anything replaces the cloud workspace. The change then shows on every signed-in device.</p></div></div>
      </div>
      <div class="guide-backup__side">
        <div class="guide-backup-card">
          <span class="section-kicker">WHAT IS IN A BACKUP</span>
          <div><code>TTS95-Backup-YYYY-MM-DD.json</code><small>Full tracker snapshot</small></div>
          <div><code>TTS95-Wins-YYYY-MM-DD.csv</code><small>Wins table for Excel</small></div>
          <div><code>${esc(cs.table)}</code><small>Live cloud copy in Supabase</small></div>
        </div>
        <div class="callout callout--info">${icon('database')}<div><strong>The cloud is the source of truth.</strong><p>Every change saves to Supabase right away. A JSON backup is your extra copy for exports, a paper trail, or disaster recovery.</p></div></div>
        <div class="callout callout--gold">${icon('lock')}<div><strong>Master account only.</strong><p>Only <strong>${esc(cs.masterEmail)}</strong> can open the cloud workspace. Set or change the password in <a href="data.html#master">Data Vault → Master Account</a>.</p></div></div>
      </div>
    </div>
  </section>`;

  const cloud = `<section class="guide-section" id="cloud">
    ${sectionHead('SUPABASE CLOUD + MASTER LOGIN', 'One Scoreboard, Every Device', `<span class="head-hint">${icon('database')}Private · master account only</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('cloudUpload')}</span><div><strong>Auto-save</strong><p>Every change pushes the whole tracker state to the <code>${esc(cs.table)}</code> workspace row about one second later. The top-bar pill shows <strong>Cloud synced</strong> when the save lands.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('lock')}</span><div><strong>Master login</strong><p>Sign in with <strong>${esc(cs.masterEmail)}</strong> and your password, or ask for a one-time email link. Other accounts are turned off. The session stays on the device so you do not sign in on every visit.</p></div></div>
        <div class="guide-status guide-status--approved"><span>${icon('save')}</span><div><strong>Reload &amp; snapshots</strong><p><strong>Reload from cloud</strong> pulls the newest saved copy and asks first. <strong>Cloud snapshot</strong> adds a dated row to <code>${esc(cs.snapshotTable)}</code>. Snapshots are append-only, so earlier copies stay safe.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">HOW ACCESS WORKS</span>
        <ul>
          <li><strong>Nothing is saved in the browser.</strong> People, wins, category values, and targets live in Supabase Postgres. The device keeps only my sign-in session, so my tracker is never left on a shared computer.</li>
          <li><strong>Row Level Security locks the tables.</strong> Only a signed-in user can read or write. The public publishable key in <code>assets/js/config.js</code> cannot read the tracker on its own.</li>
          <li><strong>First sign-in:</strong> on the lock screen choose <strong>Email me a sign-in link</strong>, open the email on the same device, then set your master password in <a href="data.html#master">Data Vault → Master Account</a>.</li>
          <li><strong>New device:</strong> open the site, enter the master email and password, and the boards load from the cloud. No export or import is needed.</li>
          <li><strong>Never put a service_role or secret key in this app.</strong> Only the public publishable key belongs in <code>assets/js/config.js</code>.</li>
        </ul>
        <p class="guide-note">${icon('shield')}<span><strong>Clear all data</strong> in Data Vault wipes every person and win in the cloud workspace and pushes the empty tracker to all devices. Download a backup first if I may need the records.</span></p>
      </div>
    </div>
  </section>`;

  const faqItems = [
    ['Where is my data stored?', 'In Supabase, the cloud backend for this app. Every person, win, category value, target, and activity entry lives in the tts95_state table (row building-1195). QR submissions wait in tts95_submissions until I check for new ones. Nothing is saved in this browser except my sign-in session.'],
    ['What are the five scoring rules?', 'By default: one overtime day = 10 points, one flow-to-work = 10 points, each work order submitted = 5 points, each maintenance order completed = 10 points, and each RedZone comment = 1 point (100 comments = 100 points). I can change any value from 1 to 1000 points per unit in Data Vault → Category Values & Targets. Only approved entries count.'],
    ['How do I sign in for the first time?', 'On the lock screen, tap Email me a sign-in link. Supabase sends a one-time link to ktfry21@gmail.com. Open it on the same device and the workspace loads. Then go to Data Vault → Master Account to set a password for quick sign-in on any device.'],
    ['I did not get the sign-in email. What now?', 'Check the spam or promotions folder. Supabase limits sign-in emails to about two per hour, so wait a few minutes before asking again. Once a master password is set, sign in with the email and password instead. Expired links show a clear message on the lock screen; request a fresh one.'],
    ['How do I open the tracker on another computer or phone?', 'Open the site on that device, sign in with the master email and password (or an email link), and every board loads from Supabase. There is no separate sync step.'],
    ['What happens when the internet is down?', 'The installed app shell can open from the offline cache, but sign-in and tracker data need Supabase. When the connection returns, sign in again and the boards reload from the cloud. If a save fails, the top-bar pill turns red and the next change or the Save to cloud now button retries it.'],
    ['How do I back up my data?', 'Open Data Vault and click Download backup. Keep the JSON file on a USB drive, a shared folder, or your own cloud storage. CSV export is there for Excel. Import a backup to restore it into the cloud workspace; every signed-in device then sees the restored data.'],
    ['Can I change people, shifts, or designations?', 'Yes. Open People to add a person, or open any profile and choose Edit. Wins and history stay attached when I edit a person. An unknown name from a QR submission is added automatically as a Technician on the submitted shift.'],
    ['Can I fix an entry after I approve it?', 'Approve and Return choices can be undone from the toast right after I click them. If an entry needs a correction after that, log a corrected entry. Ask the master account holder to restore an older JSON backup if a larger rollback is needed. Check quantities against the source before approving.'],
    ['How do I change what each category is worth?', 'Open Data Vault → Category Values & Targets. Set points per unit and the annual target for each category, then click Save values. Every saved win recalculates at once, and every board, ring, and target bar updates. When I track a single month, the target is the yearly target ÷ 12. Defaults are one click away.'],
    ['Can I track a single month?', 'Yes. Open Period in the Filter Deck on any board and pick a month from January 2026 to December 2026. You can also click a month in the Month by Month table on My Tracker. Every board then uses only approved wins dated in that month, and the Momentum Curve highlights that month inside the full season. In a month view the target is the yearly target ÷ 12 (Q4 uses 3/12). My inbox is never filtered: pending wins always wait in Inbox & QR until I approve or return them. Pick YTD 2026 or press Reset to return to the full year.'],
    ['Why does the Shift Arena ignore my shift filter?', 'The arena compares all four shifts. If it applied your shift filter, only one crew would appear. The Big Board still follows the Category filter, and the category-by-category bars and Shift Radar always show all five categories.'],
    ['What does Clear all data do?', 'It removes every person, win, category value change, target change, and activity entry from the cloud workspace and pushes the empty tracker to every device. It cannot be undone. Download a JSON backup first if I may need the records.'],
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
    <div><span class="section-kicker">READY WHEN I AM</span><h2>Every win on my board.</h2><p>Logging a win takes under a minute. QR submissions come to me for approval. Supabase and JSON backups keep it safe.</p></div>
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
    ${cloud}
    ${faq}
    ${cta}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Field Guide</span><span>Building 1195 · Four shifts · Five categories · One neon standard.</span></footer>
  </div>`;
};
