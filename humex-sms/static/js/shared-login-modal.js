/* ═══════════════════════════════════════════════════════════════
   OWNER — "Login Panel" connections
   Add as many external panels as you like. For each one we store the
   username / password / panel link / SMS-OTP link, then Start it and
   HUMEX SMS keeps logging in and pulling the SMS.

   From the remote panel we only take  NUMBER · CLI · SMS.
   Range, payout/rate, agent/client and IP always come from OUR panel.
   ═══════════════════════════════════════════════════════════════ */

/* the admin panel has no escaping helper of its own */
const lpEsc = v => String(v ?? '').replace(/[<>&"']/g, ch =>
  ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[ch]));

let _lpSyncTimer = null;
let _lpSyncBusy = false;

const isLpCaptchaOrCookieError = err =>
  /recaptcha|hcaptcha|cloudflare|captcha|session cookie/i.test(String(err || ''));

function buildLoginPanelTableHtml(panelsList) {
  return buildTable(
    ['#', 'Panel', 'Username', 'Panel Link', 'SMS / OTP Link', 'Every', 'SMS Pulled', 'Last Run', 'Status', 'Actions'],
    panelsList.length ? panelsList.map(p => [
      p.id,
      `<strong>${lpEsc(p.name || '—')}</strong>${p.has_session_cookie
        ? `<span class="badge badge-blue" style="font-size:10px;padding:2px 6px;margin-left:6px;"><i class="fas fa-cookie-bite" style="margin-right:3px;"></i>Cookie Auth</span>`
        : ''}${p.last_error
        ? `<div class="text-danger fs-11" style="white-space:normal;word-break:break-word;max-width:260px;margin-top:3px;" title="${lpEsc(p.last_error)}">${lpEsc(p.last_error).slice(0, 140)}</div>${isLpCaptchaOrCookieError(p.last_error)
          ? `<div style="margin-top:4px;"><button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:11px;" onclick="openEditLoginPanelModal(${p.id}, true)"><i class="fas fa-sliders"></i> Advanced Bypass</button></div>`
          : ''}`
        : ''}`,
      `<span class="monospace">${lpEsc(p.username || '—')}</span>`,
      `<span class="monospace fs-11">${lpEsc(p.panel_url || '—')}</span>`,
      `<span class="monospace fs-11">${lpEsc(p.data_url || '—')}</span>`,
      `${p.interval || 10}s`,
      `<strong class="text-success">${p.total_sms || 0}</strong>`,
      p.last_run ? `<span class="fs-11">${String(p.last_run).replace('T', ' ').slice(0, 19)}</span>` : '—',
      `<span class="status-indicator ${p.status === 'running' ? 'online' : 'offline'}"></span> ${
        p.status === 'running' ? '<span class="badge badge-green">Running</span>'
                               : '<span class="badge badge-red">Stopped</span>'}`,
      `<button class="btn btn-${p.status === 'running' ? 'warning' : 'success'} btn-sm"
               onclick="toggleLoginPanel(${p.id}, '${p.status}')">
         <i class="fas fa-${p.status === 'running' ? 'stop' : 'play'}"></i> ${p.status === 'running' ? 'Stop' : 'Start'}
       </button>
       <button class="btn btn-outline btn-sm" onclick="pullLoginPanelNow(${p.id})" title="Scrape &amp; Pull latest SMS now">
         <i class="fas fa-rotate"></i> Pull
       </button>
       <button class="btn btn-outline btn-sm" onclick="testLoginPanel(${p.id})" title="Test login &amp; preview rows">
         <i class="fas fa-plug"></i> Test
       </button>
       <button class="btn btn-outline btn-sm" onclick="openEditLoginPanelModal(${p.id})" title="Edit">
         <i class="fas fa-pen"></i>
       </button>
       ${p.status === 'running' ? '' : `<button class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fecaca;" data-name="${lpEsc(p.name || 'Login Panel')}" onclick="deleteLoginPanel(${Number(p.id)}, this.dataset.name || 'Login Panel')" title="Protected Remove (Owner Password Required)">
         <i class="fas fa-shield-halved"></i>
       </button>`}`
    ]) : []
  ) + (panelsList.length ? '' : `<div class="empty-state">
    <i class="fas fa-right-to-bracket" style="font-size:34px;color:var(--text-muted);"></i>
    <p>No login panels yet. Press <strong>Add Login Panel</strong> to connect one.</p></div>`);
}

async function renderLoginPanels() {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  const c = document.getElementById('page-content');
  if (c && typeof window.zyShowSkeleton !== 'function') {
    c.innerHTML = `<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p>Loading…</p></div>`;
  }

  if (_lpSyncTimer) {
    clearInterval(_lpSyncTimer);
    _lpSyncTimer = null;
  }

  const res = await apiFetch('/api/login-panels');
  if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
  const data = Array.isArray(res) ? res : ((res && res.data) || []);

  function buildLoginPanelsHtml(panelsList) {
    return `
    <div class="page-header">
      <div>
        <div class="page-title">Login Panel</div>
        <div class="page-subtitle">Log into another provider's panel and pull its SMS/OTP with Date &amp; Time (Auto-refresh every 10s)</div>
      </div>
      <div class="page-actions" style="display:flex;align-items:center;gap:8px;">
        <span class="badge badge-blue" style="font-size:11px;padding:5px 9px;">
          <i class="fas fa-rotate fa-spin" style="margin-right:4px;"></i> Live Sync
        </span>
        <button class="btn btn-primary btn-sm" onclick="openAddLoginPanelModal()">
          <i class="fas fa-plus"></i> Add Login Panel
        </button>
      </div>
    </div>

    <div class="card" style="margin-bottom:16px;background:rgba(76,110,245,0.08);border-color:rgba(76,110,245,0.2);">
      <div style="display:flex;align-items:flex-start;gap:10px;font-size:12px;color:var(--text-secondary);">
        <i class="fas fa-circle-info" style="color:var(--accent);margin-top:2px;"></i>
        <div>
          Just enter your <strong>Username</strong>, <strong>Password</strong>, <strong>Panel Link</strong>, and <strong>SMS / OTP Link</strong>, then press <strong>Start</strong>.
          HUMAX SMS logs in automatically (handling math captchas, tokens, redirects &amp; DataTables feeds) and pulls live SMS/OTP every <strong>10 seconds</strong>.
        </div>
      </div>
    </div>

    <div class="stats-grid" id="lp-stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:20px;">
      ${statCard('Total Panels', 'fas fa-layer-group', panelsList.length, 'blue', 'Configured')}
      ${statCard('Running', 'fas fa-play', panelsList.filter(p => p.status === 'running').length, 'green', 'Auto Pulling 10s')}
      ${statCard('SMS Pulled', 'fas fa-inbox', panelsList.reduce((n, p) => n + (p.total_sms || 0), 0), 'purple', 'All time')}
    </div>

    <div class="card" id="lp-table-card">
      ${buildLoginPanelTableHtml(panelsList)}
    </div>`;
  }

  c.innerHTML = buildLoginPanelsHtml(data);

  // Auto-sync login panels every 5 seconds
  _lpSyncTimer = setInterval(async () => {
    if (!document.getElementById('lp-table-card')) {
      clearInterval(_lpSyncTimer);
      _lpSyncTimer = null;
      return;
    }
    if (_lpSyncBusy) return;
    _lpSyncBusy = true;
    try {
      const liveRes = await apiFetch('/api/login-panels', { silent: true });
      if (!liveRes) return;
      const liveData = Array.isArray(liveRes) ? liveRes : ((liveRes && liveRes.data) || []);
      const card = document.getElementById('lp-table-card');
      const statGrid = document.getElementById('lp-stats-grid');
      if (card && statGrid) {
        statGrid.innerHTML = `
          ${statCard('Total Panels', 'fas fa-layer-group', liveData.length, 'blue', 'Configured')}
          ${statCard('Running', 'fas fa-play', liveData.filter(p => p.status === 'running').length, 'green', 'Auto Pulling 10s')}
          ${statCard('SMS Pulled', 'fas fa-inbox', liveData.reduce((n, p) => n + (p.total_sms || 0), 0), 'purple', 'All time')}
        `;
        card.innerHTML = buildLoginPanelTableHtml(liveData);
      }
    } catch (e) {
    } finally {
      _lpSyncBusy = false;
    }
  }, 5000);
  if (typeof activePollers !== 'undefined' && Array.isArray(activePollers)) {
    activePollers.push(_lpSyncTimer);
  }
}

function fillWhitenoiseLoginPreset() {
  const u = document.getElementById('lp-url');
  const d = document.getElementById('lp-data');
  const n = document.getElementById('lp-name');
  if (u) u.value = 'https://whitenoise.one';
  if (d) d.value = 'https://whitenoise.one/sms';
  if (n && !n.value.trim()) n.value = 'Whitenoise';
  if (typeof toast === 'function') toast('Whitenoise Login & SMS URLs filled — ab sirf Email aur Password dalein.', 'info');
}

function loginPanelForm(p, openAdvanced = false) {
  p = p || {};
  const hasCookie = Boolean(p.has_session_cookie);
  const hasPass = Boolean(p.has_password);
  return `
    ${!p.id ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;padding:8px 10px;border-radius:8px;background:rgba(79,70,229,0.08);border:1px solid rgba(79,70,229,0.2);">
      <span class="fs-12"><strong>Quick Setup:</strong> Whitenoise Panel (<code>whitenoise.one</code> + <code>/sms</code>)</span>
      <button type="button" class="btn btn-outline btn-sm" onclick="fillWhitenoiseLoginPreset()"><i class="fas fa-bolt"></i> Fill Whitenoise URLs</button>
    </div>` : ''}
    <div class="form-group">
      <label class="form-label">Email / Username *</label>
      <input id="lp-user" value="${lpEsc(p.username || '')}" placeholder="Panel username or email">
    </div>
    <div class="form-group">
      <label class="form-label">Password ${p.id && hasPass ? '(Saved — leave blank to keep)' : '*'}</label>
      <input id="lp-pass" type="password" placeholder="${p.id && hasPass ? 'Leave blank to keep saved password' : 'Panel password'}">
    </div>
    <div class="form-group">
      <label class="form-label">Panel Link (login page) *</label>
      <input id="lp-url" value="${lpEsc(p.panel_url || '')}" placeholder="https://example.com/login" required>
    </div>
    <div class="form-group">
      <label class="form-label">SMS / OTP Link (CDR page) *</label>
      <input id="lp-data" value="${lpEsc(p.data_url || '')}" placeholder="https://example.com/sms" required>
    </div>
    <div class="form-group">
      <label class="form-label">Panel Name</label>
      <input id="lp-name" value="${lpEsc(p.name || '')}" placeholder="optional — e.g. CORE SMS">
    </div>
    <div class="form-group">
      <label class="form-label">Check Every (seconds) — auto-pull interval (min 10s, default 15s)</label>
      <input id="lp-interval" type="number" min="10" value="${Math.max(10, Number(p.interval) || 15)}">
    </div>
    <details id="lp-adv-details" ${(hasCookie || openAdvanced) ? 'open' : ''} style="margin-top:8px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-color);background:var(--bg-secondary, rgba(148,163,184,0.06));">
      <summary style="cursor:pointer;font-size:12px;font-weight:600;color:var(--text-secondary);display:flex;align-items:center;justify-content:space-between;">
        <span><i class="fas fa-sliders" style="margin-right:6px;"></i>Optional: Manual Session Cookie (Only if reCAPTCHA blocks auto-login)</span>
        ${hasCookie ? '<span class="badge badge-blue" style="font-size:10px;padding:2px 6px;">Saved</span>' : ''}
      </summary>
      <div class="form-group" style="margin-top:10px;margin-bottom:4px;">
        <input id="lp-cookie" type="password" autocomplete="off" placeholder="${hasCookie ? 'Leave blank to keep saved cookie, or paste updated cookie' : 'Optional — leave empty for normal automatic login'}">
        <div class="fs-11 text-muted" style="margin-top:4px;line-height:1.45;">
          Leave this blank for automatic Username &amp; Password login. Only needed if the remote site strictly enforces a human "I'm not a robot" Google reCAPTCHA.
        </div>
        ${hasCookie ? `<label style="display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11px;cursor:pointer;color:var(--text-secondary);">
          <input type="checkbox" id="lp-clear-cookie" style="width:auto;"> Clear saved session cookie (use automatic login only)
        </label>` : ''}
      </div>
    </details>`;
}

function openAddLoginPanelModal() {
  openModal('Add Login Panel', `
    <form onsubmit="submitLoginPanel(event, 0, false, false)">
      ${loginPanelForm()}
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-floppy-disk"></i> Save</button>
      </div>
    </form>`);
}

async function openEditLoginPanelModal(id, focusCookie = false) {
  const res = await apiFetch('/api/login-panels');
  const list = Array.isArray(res) ? res : ((res && res.data) || []);
  const p = list.find(x => Number(x.id) === Number(id));
  if (!p) return;
  openModal('Edit Login Panel', `
    <form onsubmit="submitLoginPanel(event, ${id}, ${Boolean(p.has_password)}, ${Boolean(p.has_session_cookie)})">
      ${loginPanelForm(p, focusCookie)}
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-floppy-disk"></i> Save</button>
      </div>
    </form>`);
  if (focusCookie) {
    setTimeout(() => {
      const det = document.getElementById('lp-adv-details');
      if (det) det.open = true;
      const el = document.getElementById('lp-cookie');
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  }
}

async function submitLoginPanel(event, id, hasExistingPassword = false, hasExistingCookie = false) {
  event.preventDefault();
  const val = i => (document.getElementById(i) || {}).value || '';
  const clearCookie = Boolean(document.getElementById('lp-clear-cookie')?.checked);
  const payload = {
    name: val('lp-name').trim(),
    username: val('lp-user').trim(),
    password: val('lp-pass'),
    session_cookie: val('lp-cookie').trim(),
    clear_session_cookie: clearCookie,
    panel_url: val('lp-url').trim(),
    data_url: val('lp-data').trim(),
    interval: parseInt(val('lp-interval')) || 20
  };
  const hasCookieAfterSave = !clearCookie && (Boolean(payload.session_cookie) || Boolean(id && hasExistingCookie));
  const hasCredsAfterSave = Boolean(payload.username) && (Boolean(payload.password) || Boolean(id && hasExistingPassword));
  if (!payload.panel_url || !payload.data_url || (!hasCookieAfterSave && !hasCredsAfterSave)) {
    toast('Panel link and SMS/OTP link are required, along with Username & Password or a Session Cookie.', 'error');
    return;
  }
  const res = id
    ? await apiFetch(`/api/login-panels/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    : await apiFetch('/api/login-panels', { method: 'POST', body: JSON.stringify(payload) });
  if (!res) return;
  closeModal();
  zyFlash(id ? 'Login Panel Updated.' : 'Login Panel Added.');
  await renderLoginPanels();
  zyShowFlash();
}

async function toggleLoginPanel(id, status) {
  const action = status === 'running' ? 'stop' : 'start';
  const res = await apiFetch(`/api/login-panels/${id}/${action}`, { method: 'POST' });
  if (!res) return;
  zyFlash(action === 'start' ? 'Login Panel Started.' : 'Login Panel Stopped.');
  await renderLoginPanels();
  zyShowFlash();
}

async function pullLoginPanelNow(id) {
  toast('Logging in and scraping latest SMS...', 'info');
  try {
    const res = await apiFetch(`/api/login-panels/${id}/pull`, { method: 'POST' });
    if (res && res.success) {
      toast(`✅ Pulled ${res.pulled || 0} new SMS. Total: ${res.total || 0}`, 'success');
    } else {
      toast(`⚠️ Scrape notice: ${res?.error || 'No new SMS or login issue'}`, 'error');
    }
    await renderLoginPanels();
  } catch (e) {
    toast('Pull error: ' + e.message, 'error');
  }
}

async function testLoginPanel(id) {
  openModal('Testing connection…', `<div class="empty-state">
    <i class="fas fa-spinner fa-spin" style="font-size:26px;"></i>
    <p>Logging in and reading the SMS page…</p></div>`);
  let res = null;
  try {
    res = await apiFetch(`/api/login-panels/${id}/test`, { method: 'POST', silent: true });
  } catch (err) {
    res = { success: false, error: err?.message || 'Connection test failed.' };
  }
  if (!res) {
    openModal('Connection Failed', `
      <div class="card" style="background:rgba(218,54,51,0.08);border-color:rgba(218,54,51,0.25);">
        <i class="fas fa-triangle-exclamation" style="color:var(--red-light);"></i>
        Request timed out or server did not respond. Please try again.
      </div>
      <div class="form-actions"><button class="btn btn-outline" onclick="closeModal()">Close</button></div>`);
    return;
  }
  if (!res.success) {
    const showCookieFix = isLpCaptchaOrCookieError(res.error);
    openModal('Connection Failed', `
      <div class="card" style="background:rgba(218,54,51,0.08);border-color:rgba(218,54,51,0.25);">
        <i class="fas fa-triangle-exclamation" style="color:var(--red-light);"></i>
        ${lpEsc(res.error || 'Unknown error')}
      </div>
      <div class="form-actions">
        ${showCookieFix ? `<button type="button" class="btn btn-outline" onclick="closeModal();openEditLoginPanelModal(${id}, true);"><i class="fas fa-sliders"></i> Advanced Bypass</button>` : ''}
        <button class="btn btn-outline" onclick="closeModal()">Close</button>
      </div>`);
    return;
  }
  const diag = res.diagnostics || null;
  const diagParts = [];
  if (diag) {
    if (diag.captcha_field) {
      diagParts.push(`Math Captcha: <strong>${diag.math_captcha_solved ? 'Solved Automatically' : 'Not Solved'}</strong>`);
    }
    if (diag.auto_navigated_cdr) {
      diagParts.push(`Auto-CDR: <code>${lpEsc(diag.auto_navigated_cdr)}</code>`);
    }
    if (diag.used_ajax_url) {
      diagParts.push(`AJAX Feed: <code>${lpEsc(diag.used_ajax_url)}</code>`);
    }
  }
  const diagHtml = diagParts.length
    ? `<div class="fs-11 text-muted" style="margin-top:6px;line-height:1.5;">${diagParts.join(' &middot; ')}</div>`
    : '';
  openModal('Connection OK', `
    <div class="card" style="background:${res.rows > 0 ? 'rgba(46,160,67,0.08)' : 'rgba(245,158,11,0.10)'};border-color:${res.rows > 0 ? 'rgba(46,160,67,0.25)' : 'rgba(245,158,11,0.3)'};margin-bottom:12px;">
      <i class="fas ${res.rows > 0 ? 'fa-circle-check' : 'fa-circle-info'}" style="color:${res.rows > 0 ? 'var(--green-light)' : '#d97706'};"></i>
      ${res.rows > 0
        ? `Logged in and read <strong>${res.rows}</strong> row(s). This is what will be taken:`
        : `Logged in successfully, but <strong>0</strong> SMS rows were found on the SMS/OTP Link right now.`}
      ${diagHtml}
    </div>
    ${buildTable(['Date & Time', 'Number', 'CLI', 'SMS', 'OTP'],
      (res.preview || []).map(p => [
        `<span class="fs-11 text-muted" style="white-space:nowrap;"><i class="fas fa-clock" style="margin-right:4px;"></i>${lpEsc(p.date || p.timestamp || '—')}</span>`,
        `<span class="monospace">${lpEsc(p.number || '—')}</span>`,
        lpEsc(p.cli || '—'),
        `<span class="fs-11">${lpEsc((p.message || '—').slice(0, 70))}</span>`,
        `<strong class="text-success">${lpEsc(p.otp || '—')}</strong>`
      ]))}
    <div class="form-actions"><button class="btn btn-outline" onclick="closeModal()">Close</button></div>`);
}

async function deleteLoginPanel(id, name) {
  if (typeof window.openProtectedConnDeleteModal === 'function') {
    return window.openProtectedConnDeleteModal({
      title: 'Protected Remove: Login Panel',
      label: name || `Login Panel #${id}`,
      endpoint: `/api/login-panels/${id}`,
      onDone: async () => {
        zyFlash('Login Panel Deleted.');
        await renderLoginPanels();
        zyShowFlash();
      }
    });
  }
  openModal('Protected Remove: Login Panel', `
    <div id="lp-del-err" class="zy-modal-alert is-error" style="display:none;"></div>
    <p style="font-size:13px;margin-bottom:12px;">Enter your Owner password to permanently remove <strong>${lpEsc(name || 'this login panel')}</strong>. Existing SMS logs will stay safe.</p>
    <div class="form-group">
      <label class="form-label">Owner Password *</label>
      <input type="password" id="lp-del-pwd" placeholder="Enter Owner password" autocomplete="current-password">
    </div>
    <div class="form-group">
      <label class="form-label">2FA Code (if 2FA is enabled)</label>
      <input type="text" id="lp-del-2fa" placeholder="6-digit authenticator code" maxlength="8">
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-danger" onclick="doDeleteLoginPanel(${id})">Confirm Delete</button>
    </div>`);
}

async function doDeleteLoginPanel(id) {
  const password = (document.getElementById('lp-del-pwd')?.value || '').trim();
  const two_fa_code = (document.getElementById('lp-del-2fa')?.value || '').trim();
  if (!password) {
    if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('lp-del-err', 'Owner password is required.');
    else toast('Owner password is required.', 'error');
    return;
  }
  const res = await apiFetch(`/api/login-panels/${id}`, {
    method: 'DELETE',
    body: JSON.stringify({ password, two_fa_code }),
    silent: true
  });
  if (!res || !res.success) {
    const msg = (res && res.error) || 'Could not delete login panel. Please verify your password and ensure the panel is stopped.';
    if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('lp-del-err', msg);
    else toast(msg, 'error');
    return;
  }
  closeModal();
  zyFlash('Login Panel Deleted.');
  await renderLoginPanels();
  zyShowFlash();
}
