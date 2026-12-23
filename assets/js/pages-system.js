/* THRIVE TO STRIVE 95 — Data Vault (OneDrive backup, export/import, targets) and Field Guide */

function cloudView() {
  const c = Cloud.info();
  const s = Store.state;
  const tone = c.status === 'connected' ? 'connected' : c.status === 'saving' ? 'saving' : c.status === 'needs-permission' ? 'warn' : c.status === 'error' ? 'error' : 'local';
  let title = 'Not connected yet', detail = 'Your data is saved in this browser. Connect a folder to add an automatic OneDrive copy.';
  if (c.status === 'connected') {
    title = `Connected to ${c.folderName || 'selected folder'}`;
    detail = `${c.lastSavedAt ? 'Last written ' + fmtDateTime(c.lastSavedAt) : 'Ready to write the first backup'} · Auto-save ${s.settings.autoBackup ? 'on' : 'off'}`;
  } else if (c.status === 'saving') {
    title = `Saving to ${c.folderName || 'folder'}…`;
    detail = 'Writing TTS95-Data.json into your folder.';
  } else if (c.status === 'needs-permission') {
    title = 'Reconnect needed';
    detail = 'The browser needs folder permission again after a restart. Click Save now and allow access.';
  } else if (c.status === 'error') {
    title = 'Backup needs attention';
    detail = c.message || 'The last folder write did not finish. Click Save now to try again.';
  } else if (c.status === 'unsupported') {
    title = 'Folder backup needs Chrome or Edge';
    detail = 'This browser can still save a backup file. Download it and keep the file in OneDrive.';
  }
  return { c, tone, title, detail };
}

/* ============================================================
   DATA VAULT PAGE
   ============================================================ */
TTS.pages.data = function renderData() {
  const s = Store.state;
  const cv = cloudView();
  const c = cv.c;
  const cs = CloudSync.info();
  const csTone = !cs.configured ? 'warn' : cs.status === 'synced' ? 'connected' : cs.status === 'error' ? 'error' : (cs.status === 'saving' || cs.status === 'loading') ? 'saving' : 'local';
  const csToneColor = cs.status === 'error' ? '#ff8a93' : !cs.configured ? '#ff9a2e' : cs.status === 'synced' ? '#dbe7f5' : '#22e4ff';
  const csToneRgb = cs.status === 'error' ? '255,138,147' : !cs.configured ? '255,154,46' : cs.status === 'synced' ? '219,231,245' : '34,228,255';
  const csTitle = !cs.configured ? 'Supabase sync is not configured yet'
    : cs.status === 'saving' ? 'Pushing to Supabase…'
    : cs.status === 'loading' ? 'Reading from Supabase…'
    : cs.status === 'synced' ? 'Connected to ' + esc(cs.host)
    : cs.status === 'error' ? 'Supabase needs attention' : 'Ready to sync with ' + esc(cs.host);
  const csDetail = !cs.configured
    ? 'Add the Project URL and anon key in assets/js/config.js to turn sync on.'
    : cs.status === 'error' && cs.message ? cs.message
    : cs.status === 'synced'
      ? (cs.lastPushedAt ? 'Last push ' + fmtDateTime(cs.lastPushedAt) : 'Cloud copy is current.') + ' · Auto-push ' + (cs.autoPush ? 'on' : 'off')
      : (cs.status === 'saving' || cs.status === 'loading') ? 'Talking to Supabase…'
      : 'Auto-push ' + (cs.autoPush ? 'on' : 'off') + '. Push now to create or update the cloud copy.';
  const emps = empIndex();
  const approved = s.wins.filter(w => w.status === 'approved');
  const pending = s.wins.filter(w => w.status === 'pending');
  const rejected = s.wins.filter(w => w.status === 'rejected');
  let sizeKb = 0;
  try { sizeKb = Math.max(1, Math.round(new Blob([JSON.stringify(s)]).size / 1024)); } catch (e) { sizeKb = 0; }
  const latestSnapshotName = `TTS95-${TODAY_ISO}.json`;

  const hero = pageHero({
    eyebrow: 'SYSTEM // DATA VAULT',
    tone: 'cyan',
    title: 'Data Vault &amp; Cloud Sync',
    desc: 'Every change saves to this browser right away. Add a OneDrive folder backup, optional Supabase cloud sync for every device, JSON/CSV export, and import. No sign-in is needed for local use.',
    actions: `<button type="button" class="btn btn--ghost" data-action="download-json">${icon('download')}<span>Download backup</span></button><a class="btn btn--gold" href="guide.html#cloud">${icon('bookOpen')}<span>How sync works</span></a>`
  });

  const statusCards = `<section class="vault-status-grid">
    <article class="panel status-card" style="--c:#ffb31f;--c-rgb:255,179,31">
      <span class="status-card__ico">${icon('hardDrive')}</span>
      <div class="status-card__body"><span class="section-kicker">LOCAL SAVE</span><strong>Saved in this browser</strong><small>Updated ${timeAgo(s.meta.updatedAt)} · ${sizeKb ? 'about ' + sizeKb + ' KB' : 'local data'}</small></div>
      <span class="status-card__ok">${icon('checkCircle')}Active</span>
    </article>
    <article class="panel status-card" style="--c:${c.status === 'connected' ? '#dbe7f5' : '#22e4ff'};--c-rgb:${c.status === 'connected' ? '219,231,245' : '34,228,255'}">
      <span class="status-card__ico">${icon(c.status === 'connected' ? 'cloudCheck' : 'cloud')}</span>
      <div class="status-card__body"><span class="section-kicker">ONEDRIVE FOLDER</span><strong>${c.connected ? esc(c.folderName || 'Folder connected') : cv.title}</strong><small>${c.connected ? 'Folder backup ' + (s.settings.autoBackup ? 'with auto-save' : 'manual only') : 'Connect a folder below to begin'}</small></div>
      <span class="status-card__ok ${c.connected ? '' : 'is-muted'}">${icon(c.connected ? 'checkCircle' : 'info')}${c.connected ? 'Connected' : 'Not set'}</span>
    </article>
    <article class="panel status-card" style="--c:#ff7a2f;--c-rgb:255,122,47">
      <span class="status-card__ico">${icon('save')}</span>
      <div class="status-card__body"><span class="section-kicker">LAST FOLDER BACKUP</span><strong>${c.lastSavedAt ? timeAgo(c.lastSavedAt) : 'No backup yet'}</strong><small>${c.lastSavedAt ? fmtDateTime(c.lastSavedAt) : 'Connect a folder or download a backup file'}</small></div>
      <span class="status-card__ok ${c.lastSavedAt ? '' : 'is-muted'}">${icon('fileText')}${c.lastSavedAt ? 'JSON written' : 'Waiting'}</span>
    </article>
    <article class="panel status-card" style="--c:#ff9a2e;--c-rgb:255,154,46">
      <span class="status-card__ico">${icon('layers')}</span>
      <div class="status-card__body"><span class="section-kicker">SEASON RECORDS</span><strong>${s.employees.length} teammates · ${s.wins.length} wins</strong><small>${approved.length} verified · ${pending.length} pending · ${rejected.length} returned</small></div>
      <span class="status-card__ok">${icon('activity')}JSON v3</span>
    </article>
    <article class="panel status-card" style="--c:${csToneColor};--c-rgb:${csToneRgb}">
      <span class="status-card__ico">${icon('database')}</span>
      <div class="status-card__body"><span class="section-kicker">SUPABASE CLOUD</span><strong>${cs.configured ? (cs.status === 'error' ? 'Cloud sync needs attention' : cs.status === 'synced' ? 'Cloud copy synced' : 'Connected · ' + esc(cs.host || 'Supabase')) : 'Not configured yet'}</strong><small>${cs.configured ? (cs.lastPushedAt ? 'Last push ' + fmtDateTime(cs.lastPushedAt) : 'No push from this browser yet') : 'Add Supabase for multi-device sync'}</small></div>
      <span class="status-card__ok ${cs.configured && cs.status !== 'error' ? '' : 'is-muted'}">${icon(cs.configured ? 'checkCircle' : 'info')}${cs.configured ? (cs.status === 'error' ? 'Check setup' : 'Connected') : 'Optional'}</span>
    </article>
  </section>`;

  /* OneDrive panel */
  const cloudActions = c.connected
    ? `<button type="button" class="btn btn--gold" data-action="cloud-save">${icon('cloudUpload')}<span>Save now</span></button>
       <button type="button" class="btn btn--ghost" data-action="cloud-snapshot">${icon('save')}<span>Create snapshot</span></button>
       <button type="button" class="btn btn--ghost" data-action="cloud-load">${icon('rotateCcw')}<span>Load from OneDrive</span></button>
       <button type="button" class="btn btn--danger-ghost" data-action="cloud-disconnect">${icon('x')}<span>Disconnect</span></button>`
    : `<button type="button" class="btn btn--gold" data-action="cloud-connect" ${c.supported ? '' : 'disabled'}>${icon('folderOpen')}<span>Connect OneDrive folder</span></button>
       <button type="button" class="btn btn--ghost" data-action="download-json">${icon('download')}<span>Download backup instead</span></button>`;

  const cloudPanel = `<section class="panel cloud-panel" id="onedrive">
    <div class="cloud-panel__grid">
      <div class="cloud-panel__main">
        <div class="cloud-head">
          <span class="cloud-head__ico">${icon('cloudUpload')}</span>
          <div><span class="section-kicker">ONEDRIVE-READY BACKUP</span><h2>Save every change to your OneDrive folder</h2></div>
        </div>
        <p class="cloud-desc">Choose a folder inside OneDrive. Thrive To Strive 95 writes <code>${esc(Cloud.MAIN_FILE)}</code> there after each change and adds a dated copy to <code>${esc(Cloud.BACKUP_DIR)}/</code> once a day. OneDrive syncs those files to your account automatically.</p>
        <div class="cloud-status cloud-status--${cv.tone}">
          <span class="cloud-status__dot"></span>
          <div><strong>${esc(cv.title)}</strong><span>${esc(cv.detail)}</span></div>
        </div>
        ${!c.supported ? `<div class="callout callout--warn">${icon('info')}<div><strong>Folder backup works in Chrome and Edge on desktop.</strong><p>Your browser cannot open a folder directly. Use <strong>Download backup</strong>, then move the JSON file into OneDrive. You can still import it here on any browser.</p></div></div>` : ''}
        ${c.status === 'needs-permission' ? `<div class="callout callout--warn">${icon('info')}<div><strong>Folder permission needs a refresh.</strong><p>Click <strong>Save now</strong> and allow access when the browser asks. This is a browser security step and takes one click.</p></div></div>` : ''}
        ${c.status === 'error' && c.message ? `<div class="callout callout--error">${icon('alertTriangle')}<div><strong>Backup issue</strong><p>${esc(c.message)}</p></div></div>` : ''}
        <div class="cloud-actions">${cloudActions}</div>
        ${c.connected ? `<label class="switch-row">
          <span class="switch"><input type="checkbox" data-cloud-auto ${s.settings.autoBackup ? 'checked' : ''}><i></i></span>
          <span><strong>Auto-save changes to the folder</strong><small>Writes the main JSON file about one second after each change. Turn off to use manual Save now only.</small></span>
        </label>` : ''}
      </div>
      <aside class="cloud-panel__side">
        <div class="cloud-file-card">
          <div class="cloud-file-card__head">
            <span class="folder-chip">${icon('folder')}${esc(c.folderName || 'OneDrive folder')}</span>
            ${c.connected ? `<span class="file-state file-state--ok">${icon('checkCircle')}Connected</span>` : `<span class="file-state">${icon('cloud')}Not connected</span>`}
          </div>
          <div class="file-row">
            <span class="file-ico">${icon('fileText')}</span>
            <div><strong>${esc(Cloud.MAIN_FILE)}</strong><small>${c.lastSavedAt ? 'Last written ' + fmtDateTime(c.lastSavedAt) : 'Live data mirror · auto-saved'}</small></div>
          </div>
          <div class="file-row file-row--sub">
            <span class="file-ico">${icon('folder')}</span>
            <div><strong>${esc(Cloud.BACKUP_DIR)}/</strong><small>Daily copy: ${esc(latestSnapshotName)}${c.lastSnapshotDate ? ' · last ' + fmtDate(c.lastSnapshotDate) : ''}</small></div>
          </div>
          <div class="file-row file-row--sub">
            <span class="file-ico">${icon('save')}</span>
            <div><strong>Manual snapshots</strong><small>TTS95-Snapshot-YYYYMMDD-HHMM.json</small></div>
          </div>
        </div>
        <ol class="cloud-steps">
          <li><span>1</span><div><strong>Choose your OneDrive folder</strong><small>In the folder picker, pick OneDrive or a folder inside it.</small></div></li>
          <li><span>2</span><div><strong>Work as usual</strong><small>Every change writes the same JSON file in that folder.</small></div></li>
          <li><span>3</span><div><strong>OneDrive syncs it</strong><small>On another device, connect the folder and use Load from OneDrive.</small></div></li>
        </ol>
        <div class="future-note">
          ${icon('compass')}
          <div><strong>Need sync without a folder?</strong><p>Use the Supabase panel below. Local saves, OneDrive backups, and imports all share the same version 3 JSON format, so every copy stays compatible.</p></div>
        </div>
      </aside>
    </div>
    <div class="cloud-privacy">${icon('lock')} Folder access stays in this browser. The OneDrive connection never sees your Microsoft account. Data goes only to a folder or cloud project you choose.</div>
  </section>`;

  /* Supabase cloud sync panel */
  const supabaseActions = !cs.configured
    ? `<a class="btn btn--gold" href="guide.html#cloud">${icon('bookOpen')}<span>Cloud sync setup</span></a>`
    : `<button type="button" class="btn btn--gold" data-action="supabase-push" ${cs.status === 'saving' || cs.status === 'loading' ? 'disabled' : ''}>${icon('cloudUpload')}<span>Push to Supabase</span></button>
       <button type="button" class="btn btn--ghost" data-action="supabase-pull" ${cs.status === 'saving' || cs.status === 'loading' ? 'disabled' : ''}>${icon('rotateCcw')}<span>Pull latest</span></button>
       <button type="button" class="btn btn--ghost" data-action="supabase-snapshot" ${cs.status === 'saving' || cs.status === 'loading' ? 'disabled' : ''}>${icon('save')}<span>Cloud snapshot</span></button>`;

  const supabasePanel = `<section class="panel cloud-panel supabase-panel" id="supabase">
    <div class="cloud-panel__grid">
      <div class="cloud-panel__main">
        <div class="cloud-head">
          <span class="cloud-head__ico cloud-head__ico--supabase">${icon('database')}</span>
          <div><span class="section-kicker">SUPABASE CLOUD SYNC</span><h2>${cs.configured ? 'Keep every device on the same scoreboard' : 'Add Supabase to sync every device'}</h2></div>
        </div>
        ${cs.configured
          ? `<p class="cloud-desc">This browser still works offline. With Supabase on, every change is pushed to <code>${esc(cs.table)}</code> as workspace <code>${esc(cs.stateId)}</code>. Pull on another device to load the newest cloud copy.</p>
             <div class="cloud-status cloud-status--${csTone}"><span class="cloud-status__dot"></span><div><strong>${csTitle}</strong><span>${esc(csDetail)}</span></div></div>
             <div class="cloud-actions">${supabaseActions}</div>
             <label class="switch-row"><span class="switch"><input type="checkbox" data-supabase-auto ${cs.autoPush ? 'checked' : ''}><i></i></span><span><strong>Auto-push changes to Supabase</strong><small>Waits about 1.5 seconds after each change, then upserts the workspace row. Turn off to use Push to Supabase only.</small></span></label>`
          : `<p class="cloud-desc">Supabase stores the tracker in a hosted Postgres table so every shift sees the same numbers. The sync client is already built into this app. You only need to connect a project.</p>
             <div class="callout callout--gold">${icon('info')}<div><strong>Three setup steps</strong><p>1. Create a Supabase project. 2. Run <code>supabase/schema.sql</code> in the SQL Editor. 3. Paste the Project URL and anon key into <code>assets/js/config.js</code>. The anon key is a public client key, so never use a service_role key here.</p></div></div>
             <div class="cloud-actions">${supabaseActions}</div>`}
      </div>
      <aside class="cloud-panel__side">
        <div class="cloud-file-card">
          <div class="cloud-file-card__head">
            <span class="folder-chip">${icon('database')}${cs.configured ? esc(cs.host) : 'Supabase project'}</span>
            <span class="file-state ${cs.configured ? (cs.status === 'error' ? 'file-state--err' : 'file-state--ok') : ''}">${icon(cs.configured ? 'link' : 'info')}${cs.configured ? (cs.status === 'error' ? 'Needs attention' : 'Configured') : 'Not configured'}</span>
          </div>
          <div class="file-row"><span class="file-ico">${icon('layers')}</span><div><strong>${esc(cs.table)}</strong><small>Workspace row · id = ${esc(cs.stateId)}</small></div></div>
          <div class="file-row file-row--sub"><span class="file-ico">${icon('save')}</span><div><strong>${esc(cs.snapshotTable)}</strong><small>Append-only cloud snapshots</small></div></div>
          <div class="file-row file-row--sub"><span class="file-ico">${icon('refresh')}</span><div><strong>Last push</strong><small>${cs.lastPushedAt ? esc(fmtDateTime(cs.lastPushedAt)) : 'No push from this browser yet'}</small></div></div>
        </div>
        <ol class="cloud-steps">
          <li><span>1</span><div><strong>Configure once</strong><small>Set the URL and anon key in <code>assets/js/config.js</code>.</small></div></li>
          <li><span>2</span><div><strong>Push from this browser</strong><small>The first push creates the workspace row.</small></div></li>
          <li><span>3</span><div><strong>Pull on other devices</strong><small>Open Data Vault and choose Pull latest. You confirm before local data is replaced.</small></div></li>
        </ol>
        <div class="future-note">${icon('lock')}<div><strong>Local-first by design</strong><p>Local saves always work. Supabase sync is optional, and data stays in a project you own.</p></div></div>
      </aside>
    </div>
    <div class="cloud-privacy">${icon('shield')} The anon key is public by design and protected by the Row Level Security rules in <code>supabase/schema.sql</code>. Use Supabase Auth for private data.</div>
  </section>`;

  /* Backup & transfer */
  const backupPanel = `<section class="panel backup-panel">
    ${sectionHead('QUICK BACKUP & TRANSFER', 'Backup, Import &amp; Export', `<span class="head-hint">${icon('shield')}No account needed</span>`)}
    <div class="backup-grid">
      <div class="backup-tile">
        <span class="backup-tile__ico" style="--c:#ffb31f;--c-rgb:255,179,31">${icon('download')}</span>
        <h3>Download JSON backup</h3>
        <p>One file with every teammate, win, target, and activity entry. Move it into OneDrive, a USB drive, or a shared folder.</p>
        <button type="button" class="btn btn--gold btn--sm" data-action="download-json">${icon('download')}<span>Download backup (.json)</span></button>
      </div>
      <div class="backup-tile">
        <span class="backup-tile__ico" style="--c:#22e4ff;--c-rgb:34,228,255">${icon('barChart')}</span>
        <h3>Export wins for Excel</h3>
        <p>A spreadsheet-ready CSV of every entry with teammate, shift, designation, metric, quantity, points, status, and note.</p>
        <button type="button" class="btn btn--ghost btn--sm" data-action="export-csv">${icon('download')}<span>Download wins (.csv)</span></button>
      </div>
      <div class="backup-tile">
        <span class="backup-tile__ico" style="--c:#ff7a2f;--c-rgb:255,122,47">${icon('upload')}</span>
        <h3>Import a backup</h3>
        <p>Restore from a JSON backup file. You will see what is inside before anything replaces your local data.</p>
        <label class="btn btn--ghost btn--sm file-btn">${icon('upload')}<span>Choose backup file…</span><input type="file" id="importFile" accept=".json,application/json" data-import-file aria-label="Choose a JSON backup file"></label>
      </div>
    </div>
    <div class="backup-panel__foot">
      <span>${icon('info')} Importing replaces all local data. Download a backup first if you are unsure.</span>
      <button type="button" class="btn btn--danger-ghost btn--sm" data-action="reset-demo">${icon('refresh')}<span>Reset to demo data</span></button>
    </div>
  </section>`;

  /* Targets */
  const targetsPanel = `<section class="panel targets-panel">
    ${sectionHead('SEASON GOALS', 'Season Targets', `<span class="head-hint">${icon('target')}Drives progress bars</span>`)}
    <p class="chart-meta">Set the annual verified target for each metric in its own unit (days, flows, orders, comments). Smaller periods scale the target automatically (Q4 uses 34%, December uses 12%).</p>
    <form id="targetsForm" class="targets-form" novalidate autocomplete="off">
      ${CATEGORY_ORDER.map(id => {
        const c2 = CATEGORIES[id];
        return `<label class="target-field" style="--c:${c2.color};--c-rgb:${c2.rgb}">
          <span class="target-field__label"><i>${icon(c2.icon)}</i><span><strong>${esc(c2.name)}</strong><small>${esc(c2.rateLabel)}</small></span></span>
          <span class="target-field__input"><input type="number" name="target_${id}" value="${esc(Store.state.settings.targets[id])}" min="1" step="1" inputmode="numeric" aria-label="${esc(c2.name)} annual target"><em>${esc(c2.unit)}</em></span>
        </label>`;
      }).join('')}
      <p class="form-error" id="targetsError" role="alert" hidden></p>
      <div class="targets-form__foot">
        <span>${icon('info')} Changes recalculate Metric Pulse, the Metrics Vault, and every target bar.</span>
        <div>
          <button type="button" class="btn btn--ghost btn--sm" data-action="targets-reset">${icon('rotateCcw')}<span>Defaults</span></button>
          <button type="submit" class="btn btn--gold btn--sm">${icon('save')}<span>Save targets</span></button>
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
      </div>`).join('') : emptyState('activity', 'No activity yet', 'Changes will appear here as you record and verify wins.')}
    </div>
  </section>`;

  return `<div class="page page--data">
    ${hero}
    ${statusCards}
    ${cloudPanel}
    ${supabasePanel}
    <div class="grid grid--12">
      <div class="col-7">${backupPanel}</div>
      <div class="col-5">${targetsPanel}</div>
    </div>
    ${activityPanel}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Data Vault</span><span>Format: versioned JSON (v3) · Local save + OneDrive folder + optional Supabase cloud.</span></footer>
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
  toast('Backup downloaded. Keep the file in OneDrive or upload it to Supabase Storage for safekeeping.', { type: 'success', icon: 'download' });
}
function exportWinsCSV() {
  const emps = empIndex();
  const rows = Store.state.wins.slice().sort(sortWinsNewest).map(w => {
    const e = emps[w.employeeId];
    const c = CATEGORIES[w.categoryId];
    return [
      w.id, w.date, e ? e.name : '', e ? e.role : '', e ? 'Shift ' + e.shift : '',
      c ? c.name : '', c ? c.short : '', w.value, c ? c.unit : '', w.points,
      STATUS_META[w.status] ? STATUS_META[w.status].label : w.status,
      w.note || '', w.createdAt || '', w.reviewedAt || ''
    ];
  });
  const header = ['Win ID', 'Date', 'Teammate', 'Designation', 'Shift', 'Metric', 'Metric Short', 'Quantity', 'Unit', 'Strive Points', 'Status', 'Win Note', 'Submitted At', 'Reviewed At'];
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
  const remotePts = sum(data.wins.filter(w => w.status === 'approved'), w => w.points);
  const localPts = sum(local.wins.filter(w => w.status === 'approved'), w => w.points);
  const title = kind === 'cloud' ? 'Load from OneDrive?' : kind === 'supabase' ? 'Load from Supabase?' : 'Replace local data with this backup?';
  const sourceLine = kind === 'cloud'
    ? `This file was read from <strong>${esc(Cloud.info().folderName || 'your OneDrive folder')}/${esc(Cloud.MAIN_FILE)}</strong>.`
    : kind === 'supabase'
      ? `This is the newest cloud copy in <strong>${esc(CloudSync.info().table)}</strong>${CloudSync.info().host ? ' on ' + esc(CloudSync.info().host) : ''}.`
      : `Selected file: <strong>${esc(sourceName || 'backup.json')}</strong>.`;
  return `<div class="modal-head">
      <span class="modal-head__ico">${icon(kind === 'cloud' ? 'cloudUpload' : kind === 'supabase' ? 'database' : 'upload')}</span>
      <div class="modal-head__copy"><span class="eyebrow">RESTORE BACKUP</span><h2>${title}</h2><p>${sourceLine}</p></div>
      <button type="button" class="icon-btn modal-close" data-action="import-cancel" aria-label="Close dialog">${icon('x')}</button>
    </div>
    <div class="confirm-body">
      <div class="confirm-compare">
        <div class="confirm-col confirm-col--incoming">
          <span class="section-kicker">INCOMING BACKUP</span>
          <strong>${counts.wins} wins · ${fmtInt(remotePts)} pts</strong>
          <span>${counts.emp} teammates · ${counts.approved} verified · ${counts.pending} pending</span>
          <small>Last saved ${data.meta && data.meta.updatedAt ? fmtDateTime(data.meta.updatedAt) : 'unknown date'}</small>
        </div>
        <span class="confirm-arrow">${icon('arrowRight')}</span>
        <div class="confirm-col">
          <span class="section-kicker">CURRENT LOCAL DATA</span>
          <strong>${local.wins.length} wins · ${fmtInt(localPts)} pts</strong>
          <span>${local.employees.length} teammates · ${local.wins.filter(w => w.status === 'approved').length} verified</span>
          <small>Updated ${timeAgo(local.meta.updatedAt)}</small>
        </div>
      </div>
      <div class="callout callout--warn">${icon('alertTriangle')}<div><strong>This replaces everything in this browser.</strong><p>Teammates, wins, targets, and activity will be replaced by the incoming backup. Download a backup first if you might need the current data.</p></div></div>
      ${kind === 'file' && Cloud.info().connected ? `<p class="field__help">${icon('info')} After restoring, click <strong>Save now</strong> in the Data Vault to copy the restored data into your OneDrive folder.</p>` : ''}
    </div>
    <div class="modal-foot">
      <button type="button" class="btn btn--ghost" data-action="import-cancel">Cancel</button>
      <button type="button" class="btn btn--gold" data-action="import-confirm">${icon('rotateCcw')}<span>${kind === 'cloud' ? 'Use OneDrive data' : kind === 'supabase' ? 'Use cloud data' : 'Replace local data'}</span></button>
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
    st.activity.unshift(makeActivity('backup', entry.kind === 'cloud' ? 'Data restored from OneDrive folder' : entry.kind === 'supabase' ? 'Data restored from Supabase' : `Data restored from backup file${entry.sourceName ? ': ' + entry.sourceName : ''}`));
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
  const msg = `Data restored · ${Store.state.employees.length} teammates, ${Store.state.wins.length} wins`;
  const opts = { type: 'success', icon: 'cloudCheck', duration: 6500 };
  if (Cloud.info().connected) {
    opts.action = {
      label: 'Save now', run: async () => {
        try { await Cloud.saveNow(); toast('Restored data saved to your OneDrive folder.', { type: 'success', icon: 'cloudCheck' }); }
        catch (err) { toast(err.message || 'Could not write to the folder.', { type: 'error', duration: 6000 }); }
      }
    };
  }
  toast(msg, opts);
}

function handleImportFile(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) {
    toast('That file is larger than 8 MB. Check that it is an Thrive To Strive 95 JSON backup.', { type: 'error' });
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
      if (res && res.ok) toast('Pushed to Supabase · ' + CloudSync.info().host, { type: 'success', icon: 'cloudCheck' });
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not push to Supabase.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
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
      toast('Cloud snapshot saved to ' + CloudSync.info().snapshotTable + '.', { type: 'success', icon: 'save' });
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not save a cloud snapshot.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'cloud-connect': async () => {
    if (!Cloud.SUPPORTED) {
      toast('Folder backup needs Chrome or Edge on desktop. Use Download backup instead.', { type: 'info', icon: 'info', duration: 6000 });
      return;
    }
    try {
      const res = await Cloud.connect();
      if (res && res.cancelled) { toast('Folder selection cancelled. Nothing changed.', { type: 'info', icon: 'info' }); return; }
      if (res && res.ok) {
        toast(`OneDrive folder connected · ${Cloud.info().folderName || 'folder'}`, { type: 'success', icon: 'cloudCheck', duration: 5500 });
      }
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not connect the folder.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'cloud-save': async () => {
    try {
      const res = await Cloud.saveNow();
      if (res && res.cancelled) return;
      if (res && res.ok) toast('Saved to OneDrive folder · ' + Cloud.MAIN_FILE, { type: 'success', icon: 'cloudCheck' });
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not save to the folder.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'cloud-snapshot': async () => {
    try {
      const res = await Cloud.snapshot();
      if (res && res.ok) toast('Snapshot saved inside the Backups folder in OneDrive.', { type: 'success', icon: 'save' });
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not create a snapshot.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'cloud-load': async () => {
    try {
      const res = await Cloud.readFromFolder();
      openImportConfirm('cloud', res.data, res.savedAt || '');
    } catch (err) {
      toast(err && err.message ? err.message : 'Could not read from the OneDrive folder.', { type: 'error', icon: 'alertTriangle', duration: 7000 });
    }
  },

  'cloud-disconnect': () => {
    Modal.open(confirmDialogHTML({
      icon: 'cloud', eyebrow: 'ONEDRIVE FOLDER', title: 'Disconnect OneDrive folder?',
      sub: 'Local data stays safe in this browser.',
      body: `Auto-save to <strong>${esc(Cloud.info().folderName || 'your folder')}</strong> will stop. Files already written to OneDrive are not deleted. You can reconnect the folder at any time.`,
      confirmAction: 'cloud-disconnect-confirm', confirmLabel: 'Disconnect folder', confirmIcon: 'x', danger: true
    }), { size: 'md', label: 'Disconnect OneDrive folder' });
  },
  'cloud-disconnect-confirm': async () => {
    await Cloud.disconnect();
    Modal.close();
    toast('OneDrive folder disconnected. Local saving continues.', { type: 'info', icon: 'hardDrive' });
    renderPage({ preserve: true });
  },

  'targets-reset': () => {
    CATEGORY_ORDER.forEach(id => {
      const input = document.querySelector(`#targetsForm [name="target_${id}"]`);
      if (input) input.value = DEFAULT_TARGETS[id];
    });
    const err = document.getElementById('targetsError');
    if (err) err.hidden = true;
    toast('Default targets filled in. Click Save targets to apply them.', { type: 'info', icon: 'info' });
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

  'reset-demo': () => {
    Modal.open(confirmDialogHTML({
      icon: 'refresh', eyebrow: 'RESET WORKSPACE', title: 'Reset to demo data?',
      sub: 'Start over with the original Building 1195 demo season.',
      body: `This replaces every local teammate, win, target, and activity entry with the original demo dataset. <strong>This cannot be undone.</strong> If you connected a OneDrive folder, the reset data will be written there too. Download a backup first if you need your current records.`,
      confirmAction: 'reset-demo-confirm', confirmLabel: 'Reset to demo data', confirmIcon: 'refresh', danger: true
    }), { size: 'md', label: 'Reset to demo data' });
  },
  'reset-demo-confirm': () => {
    Store.resetDemo();
    App.filters = Object.assign({}, DEFAULT_FILTERS);
    saveFilters();
    App.local.queueSelected.clear();
    App.local.queuePage = 1;
    App.local.metricPage = 1;
    App.local.rosterSearch = '';
    App.local.rosterShift = 'all';
    App.local.rosterRole = 'all';
    Modal.close();
    renderPage({ preserve: false });
    window.scrollTo(0, 0);
    toast('Demo season restored. Building 1195 is back to its original roster and wins.', { type: 'success', icon: 'refresh' });
  }
});

/* Targets form submit */
TTS.submitHandlers.push(form => {
  if (form.id !== 'targetsForm') return false;
  const errEl = document.getElementById('targetsError');
  if (errEl) errEl.hidden = true;
  const next = {};
  for (const id of CATEGORY_ORDER) {
    const input = form.querySelector(`[name="target_${id}"]`);
    const val = Number(input ? input.value : NaN);
    if (!Number.isFinite(val) || val <= 0) {
      showFormError('targetsError', `Enter a target greater than zero for ${CATEGORIES[id].name}.`);
      if (input) input.focus();
      return true;
    }
    if (val > 10000000) {
      showFormError('targetsError', `That target is too large for ${CATEGORIES[id].name}.`);
      if (input) input.focus();
      return true;
    }
    next[id] = val;
  }
  Store.mutate(s => {
    s.settings.targets = next;
    s.activity.unshift(makeActivity('system', 'Updated season targets'));
    s.activity = s.activity.slice(0, 220);
  });
  renderPage({ preserve: true });
  toast('Season targets saved. Progress bars recalculated.', { type: 'success', icon: 'target' });
  return true;
});

/* Cloud auto-save toggle + import file input */
TTS.changeHandlers.push(target => {
  if (target.matches && target.matches('[data-cloud-auto]')) {
    const on = !!target.checked;
    Store.mutate(s => {
      s.settings.autoBackup = on;
      s.activity.unshift(makeActivity('system', on ? 'OneDrive auto-save turned on' : 'OneDrive auto-save turned off'));
      s.activity = s.activity.slice(0, 220);
    });
    renderPage({ preserve: true });
    toast(on ? 'Auto-save on. Changes will write to your OneDrive folder.' : 'Auto-save off. Use Save now to write updates to OneDrive.', { type: 'info', icon: 'cloud' });
  }
  if (target.matches && target.matches('[data-supabase-auto]')) {
    const on = !!target.checked;
    CloudSync.setAutoPush(on);
    toast(on ? 'Supabase auto-push on. Changes upload about 1.5 seconds after you save.' : 'Supabase auto-push off. Use Push to Supabase when you are ready.', { type: 'info', icon: 'cloud' });
    renderPage({ preserve: true });
  }
  if (target.matches && target.matches('[data-import-file]')) {
    handleImportFile(target);
  }
});

/* Re-render Data Vault when folder status changes (keeps buttons and status current) */
let cloudRerenderTimer = null;
function scheduleVaultRerender() {
  if (document.body.dataset.page !== 'data') return;
  clearTimeout(cloudRerenderTimer);
  cloudRerenderTimer = setTimeout(() => {
    if (Modal.isOpen()) return;
    renderPage({ preserve: true });
  }, 80);
}
window.addEventListener('tts:cloud', scheduleVaultRerender);
window.addEventListener('tts:supabase', scheduleVaultRerender);

/* ============================================================
   FIELD GUIDE PAGE
   ============================================================ */
TTS.pages.guide = function renderGuide() {
  const hero = pageHero({
    eyebrow: 'FIELD GUIDE // HOW THRIVE TO STRIVE 95 WORKS',
    tone: 'gold',
    title: 'Field Guide',
    desc: 'How to record wins, verify them, understand the five scoring rules, and keep your tracker backed up in OneDrive or Supabase. Everything a shift lead needs in one place.',
    actions: `<button type="button" class="btn btn--gold" data-action="open-win">${icon('bolt')}<span>Record a Win</span></button><a class="btn btn--ghost" href="data.html">${icon('cloudUpload')}<span>Open Data Vault</span></a>`
  });

  const nav = `<nav class="guide-nav" aria-label="Guide sections">
    <a href="#loop">${icon('compass')}The 60-second loop</a>
    <a href="#scoring">${icon('target')}Scoring</a>
    <a href="#designations">${icon('users')}Shifts &amp; designations</a>
    <a href="#verification">${icon('shield')}Verification</a>
    <a href="#backup">${icon('cloudUpload')}OneDrive backup</a>
    <a href="#cloud">${icon('database')}Supabase sync</a>
    <a href="#faq">${icon('info')}FAQ</a>
  </nav>`;

  const loop = `<section class="guide-section" id="loop">
    ${sectionHead('START HERE', 'The 60-Second Loop', `<span class="head-hint">${icon('bolt')}Four steps from floor to glory</span>`)}
    <div class="guide-steps">
      <article class="panel guide-step" style="--c:#ffb31f;--c-rgb:255,179,31"><span class="guide-step__num">01</span><span class="guide-step__ico">${icon('bolt')}</span><h3>Record</h3><p>Tap <strong>Record a Win</strong> in the top bar. Pick the teammate, metric, quantity, and date. Add a short note so anyone can understand what happened.</p></article>
      <article class="panel guide-step" style="--c:#ff7a2f;--c-rgb:255,122,47"><span class="guide-step__num">02</span><span class="guide-step__ico">${icon('inbox')}</span><h3>Verify</h3><p>New wins wait in the <a href="review.html">Review Queue</a>. A reviewer checks the result against the source and chooses <strong>Verify</strong> or <strong>Return</strong>. Decide fast; every action has an Undo.</p></article>
      <article class="panel guide-step" style="--c:#22e4ff;--c-rgb:34,228,255"><span class="guide-step__num">03</span><span class="guide-step__ico">${icon('trophy')}</span><h3>Rank</h3><p>Verified wins add Strive Points. Boards update by period, metric, shift, and designation. Use the Filter Deck on any board to focus the view.</p></article>
      <article class="panel guide-step" style="--c:#dbe7f5;--c-rgb:219,231,245"><span class="guide-step__num">04</span><span class="guide-step__ico">${icon('award')}</span><h3>Recognize</h3><p>Use the <a href="awards.html">Hall of Fame</a> to crown the period champion, metric leaders, role MVPs, and the top shift. Share it on the floor or in a huddle.</p></article>
    </div>
  </section>`;

  const scoring = `<section class="guide-section" id="scoring">
    ${sectionHead('THE MATH', 'Five Metrics, Five Ways to Score', `<span class="head-hint">${icon('info')}Rates live in assets/js/store.js</span>`)}
    <div class="panel guide-score-panel">
      <div class="table-scroll">
        <table class="data-table guide-score-table">
          <thead><tr><th>Metric</th><th>What it tracks</th><th>Unit</th><th>How it is counted</th><th class="num">Rate</th></tr></thead>
          <tbody>
            ${CATEGORY_ORDER.map(id => { const c = CATEGORIES[id]; return `<tr>
              <td><span class="guide-metric" style="--c:${c.color};--c-rgb:${c.rgb}"><i>${icon(c.icon)}</i><strong>${esc(c.name)}</strong></span></td>
              <td>${esc(c.desc)}</td>
              <td><code>${esc(c.unit)}</code></td>
              <td>${esc(c.countLabel)}</td>
              <td class="num td-points"><strong>${esc(c.rateLabel)}</strong></td>
            </tr>`; }).join('')}
          </tbody>
        </table>
      </div>
      <div class="guide-example">
        <div><span class="section-kicker">WORKED EXAMPLES</span><p>Maya works <strong>3 overtime days</strong>: 3 × 10 = <strong>30 Strive Points</strong>. Priya flows to work <strong>2 times</strong>: 2 × 10 = <strong>20 Strive Points</strong>. Andre submits <strong>6 work orders</strong>: 6 × 5 = <strong>30 Strive Points</strong>.</p><p>Luis completes <strong>4 maintenance orders</strong>: 4 × 10 = <strong>40 Strive Points</strong>. Sam logs <strong>100 RedZone comments</strong>: 100 ÷ 100 × 100 = <strong>100 Strive Points</strong> (1 point per comment).</p></div>
        <div><span class="section-kicker">GOOD TO KNOW</span><ul><li><strong>Only verified wins count.</strong> Pending and returned entries sit outside rankings and targets.</li><li><strong>Ranking by metric:</strong> choosing a metric in the Filter Deck limits the board to that metric’s points.</li><li><strong>Raw units stay visible.</strong> Tables show days, flows, orders, and comments alongside points so the story stays clear.</li><li><strong>Shift vs shift:</strong> the Shift Arena compares all four crews on every metric with bar charts, a head-to-head matrix, and the Big Board.</li></ul></div>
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
          <p class="guide-note">${icon('info')} Designations describe a teammate’s job. They do not change the scoring rate. A Technician and a Team Lead earn the same points for the same verified result.</p>
        </div>
      </div>
      <div class="col-6">
        <div class="panel guide-shifts">
          <h3 class="guide-subtitle">${icon('zap')}Shifts</h3>
          ${[1, 2, 3, 4].map(n => { const sm = SHIFT_META[n]; return `<div class="guide-shift" style="--c:${sm.color};--c-rgb:${sm.rgb}"><span class="guide-shift__code">${sm.short}</span><div><strong>${sm.label}</strong><p>${sm.tag} · One Team Lead, one Designate, two Tech Specialists, and three Technicians.</p></div></div>`; }).join('')}
          <p class="guide-note">${icon('info')} The Shift Arena always compares all four crews, so the shift filter is locked there. Use the Metric filter to change the Big Board and the metric-by-metric bars. Every other board respects the shift filter.</p>
        </div>
      </div>
    </div>
  </section>`;

  const verification = `<section class="guide-section" id="verification">
    ${sectionHead('KEEP IT FAIR', 'Verification Rules', `<span class="head-hint">${icon('shield')}Every win gets a fair call</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('checkCircle')}</span><div><strong>Verified</strong><p>Checked against the source and accepted. Counts toward points, targets, rankings, and honors.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('clock')}</span><div><strong>Pending</strong><p>Logged but not yet checked. Sits in the Review Queue and counts for nothing until verified.</p></div></div>
        <div class="guide-status guide-status--rejected"><span>${icon('rotateCcw')}</span><div><strong>Returned</strong><p>Sent back because the detail or quantity needs a fix. Stays in the ledger history. Log a corrected entry when ready.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">HOUSE RULES</span>
        <ul>
          <li><strong>One entry per real result.</strong> Do not split or duplicate the same overtime day, flow-to-work, work order, or comment.</li>
          <li><strong>Use the actual date.</strong> Entries must fall inside the 2026 season and cannot be dated in the future.</li>
          <li><strong>Write a useful note.</strong> Name the line, asset, or task. “Cleared a jam on Pack Line 2 before cut-off” beats “helped out.”</li>
          <li><strong>Use whole units.</strong> All five metrics use whole numbers: overtime days, flow-to-work times, work orders, completed orders, and RedZone comments. For RedZone, 100 comments earn 100 points, so every comment is worth 1 point.</li>
          <li><strong>Review with the source open.</strong> Compare the entry to the time system, work-order system, or RedZone before verifying.</li>
          <li><strong>Mistakes are recoverable.</strong> Verify and Return actions show an Undo toast. Returned entries stay visible in the ledger.</li>
        </ul>
      </div>
    </div>
  </section>`;

  const backup = `<section class="guide-section" id="backup">
    ${sectionHead('KEEP IT SAFE', 'OneDrive Backup in Three Steps', `<span class="head-hint">${icon('cloudUpload')}Chrome or Edge on desktop</span>`)}
    <div class="panel guide-backup">
      <div class="guide-backup__steps">
        <div class="guide-backup-step"><span>1</span><div><h3>Open the Data Vault</h3><p>Go to <a href="data.html">Data Vault</a> and click <strong>Connect OneDrive folder</strong>. In the folder picker, select OneDrive, or a folder inside it, and allow access.</p></div></div>
        <div class="guide-backup-step"><span>2</span><div><h3>Keep tracking wins</h3><p>Thrive To Strive 95 writes <code>TTS95-Data.json</code> into that folder after every change. Once a day it also writes a dated copy into <code>Backups/</code>. OneDrive syncs those files like any other document.</p></div></div>
        <div class="guide-backup-step"><span>3</span><div><h3>Move between devices</h3><p>On another computer, connect the same OneDrive folder and click <strong>Load from OneDrive</strong>. You will see the incoming totals before confirming the load.</p></div></div>
      </div>
      <div class="guide-backup__side">
        <div class="guide-backup-card">
          <span class="section-kicker">FILES IN YOUR FOLDER</span>
          <div><code>${esc(Cloud.MAIN_FILE)}</code><small>Live mirror of your tracker</small></div>
          <div><code>${esc(Cloud.BACKUP_DIR)}/${esc(latestGuideSnapshot())}</code><small>Daily automatic snapshot</small></div>
          <div><code>${esc(Cloud.BACKUP_DIR)}/TTS95-Snapshot-YYYYMMDD-HHMM.json</code><small>Manual snapshots</small></div>
        </div>
        <div class="callout callout--info">${icon('info')}<div><strong>Using another browser or a locked-down computer?</strong><p>Use <strong>Download backup</strong> to save the JSON file, then drag it into OneDrive yourself. Import it on any device from the Data Vault.</p></div></div>
        <div class="callout callout--gold">${icon('database')}<div><strong>Want sync without OneDrive?</strong><p>Add Supabase cloud sync in the next section. It stores the same version 3 JSON in a hosted Postgres table you own.</p></div></div>
      </div>
    </div>
  </section>`;

  const cloud = `<section class="guide-section" id="cloud">
    ${sectionHead('SUPABASE CLOUD SYNC', 'One Scoreboard, Every Device', `<span class="head-hint">${icon('database')}Optional · needs a Supabase project</span>`)}
    <div class="panel guide-verify">
      <div class="guide-verify__statuses">
        <div class="guide-status guide-status--approved"><span>${icon('cloudUpload')}</span><div><strong>Push</strong><p>Sends the whole tracker state to the <code>${esc(CloudSync.info().table)}</code> workspace row. With auto-push on, this happens about 1.5 seconds after each change.</p></div></div>
        <div class="guide-status guide-status--pending"><span>${icon('rotateCcw')}</span><div><strong>Pull</strong><p>Reads the newest cloud copy on another device. You see incoming totals before anything replaces local data.</p></div></div>
        <div class="guide-status guide-status--approved"><span>${icon('save')}</span><div><strong>Cloud snapshots</strong><p>Each snapshot adds a dated row to <code>${esc(CloudSync.info().snapshotTable)}</code>. Snapshots are append-only, so earlier copies stay safe.</p></div></div>
      </div>
      <div class="guide-verify__rules">
        <span class="section-kicker">SETUP IN THREE STEPS</span>
        <ul>
          <li><strong>Create the project.</strong> Sign in at supabase.com and create a project on the free plan.</li>
          <li><strong>Run the schema.</strong> Open SQL Editor, paste the contents of <code>supabase/schema.sql</code> from this repo, and run it. It creates both tables and their Row Level Security rules.</li>
          <li><strong>Add the keys.</strong> In Project Settings → API, copy the Project URL and the <code>anon</code> public key into <code>assets/js/config.js</code>. Reload, then open <a href="data.html#supabase">Data Vault → Supabase</a> and click <strong>Push to Supabase</strong>.</li>
        </ul>
        <p class="guide-note">${icon('shield')} The anon key is public by design. These policies let anyone with the app link read and edit the tracker, which fits a shared floor scoreboard. For private data, add Supabase Auth and restrict the policies to signed-in users. Never put a service_role key in the app.</p>
      </div>
    </div>
  </section>`;

  const faqItems = [
    ['Where is my data stored right now?', 'Every change saves in this browser’s local storage first. That is instant and works offline. If you connect a OneDrive folder, the same data is also written to TTS95-Data.json in that folder. If Supabase sync is configured, changes are also pushed to your Supabase project.'],
    ['What are the five scoring rules?', 'One overtime day = 10 points. One flow-to-work = 10 points. Each work order submitted = 5 points. Each completed maintenance order = 10 points. RedZone comments = 1 point each, so 100 comments = 100 points. Only verified entries count.'],
    ['How do I turn on Supabase sync?', 'Create a Supabase project, run supabase/schema.sql in its SQL Editor, and paste the Project URL and anon key into assets/js/config.js. Then open Data Vault → Supabase and click Push to Supabase. The app keeps saving locally while Supabase is off.'],
    ['Does OneDrive sync without the app open?', 'OneDrive syncs the JSON file like any other file in your folder. New changes are written only while the app is open in your browser. To save changes made while the app was closed, open the app, reconnect the folder if asked, and click Save now.'],
    ['How do I move the tracker to another computer?', 'Use Supabase: open Data Vault on the new computer and click Pull latest. With OneDrive, connect the same folder and click Load from OneDrive. With downloaded backups, import the JSON file instead.'],
    ['Can I change teammates, shifts, or designations?', 'Yes. Open Team Roster to add a teammate, or open any profile and choose Edit. Wins and history stay attached when you edit a teammate.'],
    ['Can I fix an entry after it was verified?', 'Review decisions can be undone from the toast right after clicking Verify or Return. If an entry needs a correction after that, log a corrected entry and return the pending one, or ask the tracker owner to edit the data file. Check quantities against the source before verifying.'],
    ['How do I change scoring rates or targets?', 'Targets are editable in Data Vault under Season Targets. Scoring rates are fixed in assets/js/store.js inside CATEGORIES. Change the rate there to match your site’s policy; recalculated points apply to every record.'],
    ['Why does the Shift Arena ignore my shift filter?', 'The arena compares all four shifts. If it applied your shift filter, only one crew would appear. The Big Board still follows the Metric filter, and the metric-by-metric bars always show all five metrics.']
  ];

  const faq = `<section class="guide-section" id="faq">
    ${sectionHead('QUESTIONS', 'Frequently Asked', `<span class="head-hint">${icon('bookOpen')}Quick answers</span>`)}
    <div class="panel guide-faq">
      ${faqItems.map((q, i) => `<details${i === 0 ? ' open' : ''}><summary><span>${esc(q[0])}</span>${icon('chevronDown')}</summary><p>${esc(q[1])}</p></details>`).join('')}
    </div>
  </section>`;

  const cta = `<section class="panel guide-cta">
    <span class="guide-cta__ico">${icon('bolt')}</span>
    <div><span class="section-kicker">READY WHEN YOU ARE</span><h2>The floor is moving. Put the wins on the board.</h2><p>Recording a win takes less than a minute. Verification keeps it fair. OneDrive and Supabase keep it safe.</p></div>
    <div class="guide-cta__actions"><button type="button" class="btn btn--gold" data-action="open-win">${icon('bolt')}<span>Record a Win</span></button><a class="btn btn--ghost" href="data.html">${icon('cloudUpload')}<span>Set up backup</span></a></div>
  </section>`;

  return `<div class="page page--guide">
    ${hero}
    ${nav}
    ${loop}
    ${scoring}
    ${designations}
    ${verification}
    ${backup}
    ${cloud}
    ${faq}
    ${cta}
    <footer class="page-foot"><span>${brandMark(22)} Thrive To Strive 95 · Field Guide</span><span>Building 1195 · Four shifts · Five metrics · One neon standard.</span></footer>
  </div>`;
};

function latestGuideSnapshot() { return `TTS95-${TODAY_ISO}.json`; }
