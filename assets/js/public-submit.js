/* Thrive To Strive 95 — public win submission page (opened from the QR code).
   Anyone with the link can SEND a win. This page can only INSERT a new row into
   the public intake table (tts95_submissions). It cannot read, change, or delete
   any tracker data, and it never sees the owner's tracker state. */
(function () {
  'use strict';
  var cfg = window.TTS95_CONFIG || {};
  var url = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
  var key = String(cfg.supabaseAnonKey || '').trim();
  var table = 'tts95_submissions';

  var form = document.getElementById('pubForm');
  var shiftSel = document.getElementById('pubShift');
  var catList = document.getElementById('pubCatList');
  var nameInput = document.getElementById('pubName');
  var noteInput = document.getElementById('pubNote');
  var errEl = document.getElementById('pubError');
  var submitBtn = document.getElementById('pubSubmit');
  var donePanel = document.getElementById('pubDone');
  var doneMsg = document.getElementById('pubDoneMsg');
  var doneList = document.getElementById('pubDoneList');
  var againBtn = document.getElementById('pubAgain');
  if (!form || !shiftSel || !catList || !nameInput || !noteInput || !errEl || !submitBtn) return;

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function ico(name) { return (typeof icon === 'function') ? icon(name) : ''; }
  function fail(msg) {
    errEl.textContent = msg;
    errEl.hidden = false;
    try { errEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }

  if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.supabase\.co$/i.test(url) || key.length < 20) {
    fail('This form is not connected yet. Ask the tracker owner to check the site settings.');
    return;
  }
  if (typeof CATEGORIES === 'undefined' || typeof CATEGORY_ORDER === 'undefined') {
    fail('This page could not load its category list. Reload and try again.');
    return;
  }

  /* Shift choices */
  shiftSel.innerHTML = [1, 2, 3, 4].map(function (n) {
    return '<option value="' + n + '">Shift ' + n + '</option>';
  }).join('');

  /* One whole-number quantity per category. 0 or blank means "not sent". */
  catList.innerHTML = CATEGORY_ORDER.map(function (id) {
    var c = CATEGORIES[id];
    if (!c) return '';
    return '<div class="pub-cat" style="--c:' + c.color + ';--c-rgb:' + c.rgb + '">' +
      '<span class="pub-cat__ico">' + ico(c.icon) + '</span>' +
      '<span class="pub-cat__txt"><strong>' + escHtml(c.name) + '</strong><small>' + escHtml(c.desc) + '</small></span>' +
      '<span class="pub-cat__qty">' +
        '<input type="number" inputmode="numeric" min="0" max="100000" step="1" value="0" data-pub-cat="' + id + '" aria-label="' + escHtml(c.name) + ' quantity in ' + escHtml(c.unit) + '">' +
        '<em>' + escHtml(c.unit) + '</em>' +
      '</span>' +
    '</div>';
  }).join('');

  form.hidden = false;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;
    var name = String(nameInput.value || '').trim().replace(/\s+/g, ' ');
    var shift = Number(shiftSel.value);
    var note = String(noteInput.value || '').trim();
    if (name.length < 2) { fail('Enter your name (at least 2 letters).'); nameInput.focus(); return; }
    if (name.length > 60) { fail('Keep your name to 60 characters or fewer.'); nameInput.focus(); return; }
    if ([1, 2, 3, 4].indexOf(shift) === -1) { fail('Pick your shift.'); shiftSel.focus(); return; }
    if (note.length > 240) { fail('Keep the note to 240 characters or fewer.'); noteInput.focus(); return; }

    var picks = [];
    for (var i = 0; i < CATEGORY_ORDER.length; i++) {
      var id = CATEGORY_ORDER[i];
      var input = catList.querySelector('[data-pub-cat="' + id + '"]');
      if (!input) continue;
      var raw = String(input.value || '').trim();
      if (raw === '' || raw === '0') continue;
      var qty = Number(raw);
      var label = CATEGORIES[id].name;
      if (!isFinite(qty) || Math.round(qty) !== qty) { fail('Use a whole number for ' + label + '.'); input.focus(); return; }
      if (qty < 0) { fail('The quantity for ' + label + ' cannot be negative.'); input.focus(); return; }
      if (qty > 100000) { fail('The quantity for ' + label + ' is too large.'); input.focus(); return; }
      if (qty > 0) picks.push({ id: id, qty: qty });
    }
    if (!picks.length) { fail('Enter a quantity for at least one category.'); var first = catList.querySelector('input'); if (first) first.focus(); return; }

    var rows = picks.map(function (p) {
      return { name: name, shift: shift, category_id: p.id, qty: p.qty, note: note };
    });
    var oldLabel = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Sending…</span>';

    fetch(url + '/rest/v1/' + table, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(rows),
      cache: 'no-store'
    }).then(function (res) {
      if (res.ok) return null;
      return res.text().then(function (text) {
        var detail = '';
        try { var j = JSON.parse(text); detail = j.message || j.hint || ''; } catch (e2) { /* not JSON */ }
        if (res.status === 401 || res.status === 403) {
          throw new Error('The tracker did not accept that entry. Check your name, shift, and quantities, then try again.');
        }
        if (res.status === 429) throw new Error('Too many sends in a row. Wait a minute and try again.');
        throw new Error('Could not send your win. Check your connection and try again.' + (detail ? ' (' + detail + ')' : ''));
      });
    }).then(function () {
      /* Success: show what was sent, then let them send another. */
      doneList.innerHTML = picks.map(function (p) {
        var c = CATEGORIES[p.id];
        return '<li><span>' + ico(c.icon) + '</span><strong>' + escHtml(c.name) + '</strong><em>' +
          p.qty + ' ' + escHtml(p.qty === 1 ? c.unitOne : c.unit) + '</em></li>';
      }).join('');
      if (doneMsg) {
        doneMsg.textContent = 'Thanks, ' + name + '. Your ' + (picks.length === 1 ? 'win is' : picks.length + ' wins are') +
          ' now waiting for approval on Shift ' + shift + '.';
      }
      form.reset();
      var qtyInputs = catList.querySelectorAll('input[data-pub-cat]');
      for (var k = 0; k < qtyInputs.length; k++) qtyInputs[k].value = '0';
      form.hidden = true;
      if (donePanel) {
        donePanel.hidden = false;
        try { donePanel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e3) { /* ignore */ }
      }
    }).catch(function (err) {
      var msg = (err && err.message) || 'Could not send your win.';
      if (/Failed to fetch|NetworkError|Load failed|Network request failed/i.test(msg)) {
        msg = 'Could not reach the tracker. Check your internet connection and try again.';
      }
      fail(msg);
    }).then(function () {
      submitBtn.disabled = false;
      submitBtn.innerHTML = oldLabel;
    });
  });

  if (againBtn) {
    againBtn.addEventListener('click', function () {
      if (donePanel) donePanel.hidden = true;
      form.hidden = false;
      try { nameInput.focus(); } catch (e) { /* ignore */ }
      try { form.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* ignore */ }
    });
  }
})();
