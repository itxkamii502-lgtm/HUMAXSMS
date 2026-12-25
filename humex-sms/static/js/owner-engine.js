/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — Main Application (Production Ready v4.0)
   ═══════════════════════════════════════════════════════════════ */

const API = '';  // same origin

// ── Auth guard ────────────────────────────────────────────────────
(function initUser() {
  try {
    if (window.HumexAuth) {
      if (!window.HumexAuth.enforce(['Owner', 'Admin'])) return;
    } else {
      if (sessionStorage.getItem('admin_logged_in') !== '1') {
        window.location.replace('/ints/login?logout=1');
        return;
      }
      const checkU = JSON.parse(sessionStorage.getItem('admin_user') || '{}');
      if (!['Admin', 'Owner'].includes(checkU.role)) {
        sessionStorage.removeItem('admin_logged_in');
        sessionStorage.removeItem('admin_user');
        window.location.replace('/ints/login?logout=1');
        return;
      }
    }
    const u = JSON.parse(sessionStorage.getItem('admin_user') || localStorage.getItem('admin_user') || '{}');
    const el = document.getElementById('topbar-user');
    const roleSub = document.getElementById('brand-role');
    if (roleSub) roleSub.textContent = (u.role === 'Admin' || u.role === 'Owner') ? 'Owner Panel' : ((u.role || 'User') + ' Account');
    if (el && u.username) {
      const roleColor = {
        Owner: 'purple',
        Admin: 'purple',
        Agent: 'cyan',
        Client: 'green',
        User: 'gray'
      };
      const displayRole = (u.role === 'Admin' || u.role === 'Owner') ? 'Owner' : u.role;
      el.innerHTML = `<i class="fas fa-crown" style="color:#e0a030;"></i><span>${escapeHtml(u.username)}</span>
        <span class="badge badge-${roleColor[displayRole] || 'purple'}" style="font-size:10px;">${escapeHtml(displayRole)}</span>`;
    }
  } catch (e) {}
})();

function getAuthToken() {
  return '';
}

// ── API Helpers ──────────────────────────────────────────────────
async function apiFetch(path, opts = {}, retries = null) {
  if (typeof window !== 'undefined' && typeof window.zyCoreApiFetch === 'function') {
    return window.zyCoreApiFetch(API, {}, path, opts, retries);
  }
  try {
    const isFormData = typeof FormData !== 'undefined' && opts && opts.body instanceof FormData;
    const headers = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(opts.headers || {})
    };
    if (isFormData) {
      delete headers['Content-Type'];
      delete headers['content-type'];
    }
    const { headers: _h, ...restOpts } = opts || {};
    const response = await fetch(API + path, { credentials: 'include', ...restOpts, headers });
    if (response.status === 401) {
      if (window.HumexAuth && typeof window.HumexAuth.clearSession === 'function') window.HumexAuth.clearSession();
      else window.location.replace('/ints/login');
      return null;
    }
    if (!response.ok) throw new Error(await response.text());
    return await response.json();
  } catch (err) {
    if (err && err.name === 'AbortError') return null;
    if (!opts.silent) toast(err.message || 'Connection error. Please try again.', 'error');
    return null;
  }
}

// ── Toast System ──────────────────────────────────────────────────
function toast(msg, type = 'info') {
  if (typeof window !== 'undefined' && typeof window.zyShowToast === 'function') {
    window.zyShowToast(msg, type);
    return;
  }
  const icons = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 4000);
}

// ── Real-Time Username Uniqueness Checker ─────────────────────────
window.setupUsernameAvailabilityCheck = function(inputId, feedbackId, submitBtnId, table = 'users', excludeId = null) {
  const input = document.getElementById(inputId);
  const feedback = document.getElementById(feedbackId);
  const btn = document.getElementById(submitBtnId);
  if (!input) return;

  let timer = null;
  const check = async () => {
    const val = input.value.trim();
    if (!val) {
      if (feedback) feedback.innerHTML = '';
      input.style.borderColor = '';
      if (btn) btn.disabled = false;
      return;
    }
    try {
      const q = `/api/check-username?username=${encodeURIComponent(val)}${excludeId ? `&exclude_id=${excludeId}` : ''}${table ? `&table=${table}` : ''}`;
      const token = getAuthToken();
      const headers = token ? { 'Authorization': `Bearer ${token}`, 'X-Session-Token': token } : {};
      const res = await fetch(q, { headers, credentials: 'include' });
      const data = await res.json();
      if (data.exists) {
        if (feedback) {
          feedback.innerHTML = `<span style="color:#ef4444;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;"><i class="fas fa-exclamation-circle"></i> This username already exists</span>`;
        }
        input.style.borderColor = '#ef4444';
        if (btn) btn.disabled = true;
      } else {
        if (feedback) {
          feedback.innerHTML = `<span style="color:#10b981;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;"><i class="fas fa-check-circle"></i> Username is available</span>`;
        }
        input.style.borderColor = '#10b981';
        if (btn) btn.disabled = false;
      }
    } catch (_) {}
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(check, 200);
  });
  input.addEventListener('blur', check);
  if (input.value && input.value.trim()) {
    check();
  }
};

// ── Modal System (Explicit Close Only — Never Dismisses on Outside Click) ──
function openModal(title, html) {
  const overlay = document.getElementById('modal-overlay');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  if (!overlay || !titleEl || !bodyEl) return;

  if (typeof title === 'string' && title.includes('<')) {
    titleEl.innerHTML = title;
  } else {
    titleEl.textContent = title;
  }
  bodyEl.innerHTML = html;
  overlay.classList.add('show');
  document.body.classList.add('zy-modal-open');
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  const modalEl = document.getElementById('modal');
  if (modalEl) modalEl.classList.remove('modal-lg', 'modal-xl', 'wn-excel-modal');
  if (window._logoCropper) {
    try { window._logoCropper.destroy(); } catch(e){}
    window._logoCropper = null;
  }
  if (overlay) {
    overlay.classList.remove('show', 'active');
    overlay.style.display = '';
  }
  document.body.classList.remove('zy-modal-open');
}

document.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('modal-overlay');
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && typeof window.zyNudgeModal === 'function') {
        window.zyNudgeModal(document.getElementById('modal'));
      }
    });
  }
});

// ── UI Helpers ────────────────────────────────────────────────────
function badge(text, color = 'blue') {
  const validColors = ['green', 'red', 'yellow', 'blue', 'purple', 'gray', 'cyan', 'black'];
  const c = validColors.includes(color) ? color : 'blue';
  return `<span class="badge badge-${c}">${text}</span>`;
}

function statusBadge(s) {
  const map = {
    active: 'green', connected: 'green', delivered: 'green', paid: 'green',
    approved: 'green', completed: 'green', inactive: 'gray',
    disconnected: 'gray', idle: 'gray', pending: 'yellow',
    blocked: 'red', failed: 'red', rejected: 'red', suspended: 'red',
    connecting: 'yellow', assigned: 'blue'
  };
  return badge(s, map[s] || 'blue');
}

function roleBadge(r) {
  const map = {
    Owner: 'purple',
    Admin: 'purple',
    Agent: 'cyan',
    Client: 'green',
    User: 'gray'
  };
  const displayRole = (r === 'Admin' || r === 'Owner') ? 'Owner' : r;
  return badge(displayRole, map[displayRole] || 'blue');
}

function formatCleanDate(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) {
      return String(iso).replace('T', ' ').replace('Z', '').split('.')[0];
    }
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  } catch (_) {
    return String(iso).replace('T', ' ').replace('Z', '').split('.')[0] || '—';
  }
}

function fmtDate(iso) {
  return formatCleanDate(iso);
}

function fmtShort(iso) {
  return formatCleanDate(iso);
}
window.formatCleanDate = formatCleanDate;
window.fmtDate = fmtDate;
window.fmtShort = fmtShort;

// ─── SHARED PERSISTENT TABS ───────────────────────────────────────
function renderManagementTabs(activeTab = 'agents') {
  return `
    <div class="tabs" style="margin-bottom:16px;display:flex;gap:8px;border-bottom:1px solid var(--border);padding-bottom:12px;overflow-x:auto;">
      <button class="btn ${activeTab === 'agents' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="renderAdminAgents()"><i class="fas fa-user-secret"></i> Agents</button>
      <button class="btn ${activeTab === 'all' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="renderUsers(1)"><i class="fas fa-users"></i> All Accounts</button>
    </div>
  `;
}

function renderSecurityTabs(activeTab = 'firewall') {
  return `
    <div class="tabs" style="margin-bottom:16px;display:flex;gap:8px;border-bottom:1px solid var(--border);padding-bottom:12px;overflow-x:auto;flex-wrap:wrap;">
      <button class="btn ${activeTab === 'firewall' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadPage('firewall-dashboard')"><i class="fas fa-shield-halved"></i> Security Overview</button>
      <button class="btn ${activeTab === 'blocked-ips' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadPage('blocked-ips')"><i class="fas fa-ban"></i> Blocked IPs</button>
      <button class="btn ${activeTab === 'firewall-events' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadPage('firewall-events')"><i class="fas fa-file-shield"></i> Firewall Events</button>
      <button class="btn ${activeTab === 'login-activity' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadPage('login-activity')"><i class="fas fa-clock-rotate-left"></i> Login Activity</button>
      <button class="btn ${activeTab === 'ratelimits' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadPage('rate-limits')"><i class="fas fa-lock"></i> Rate Limits</button>
      <button class="btn ${activeTab === 'permissions' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadPage('permissions')"><i class="fas fa-user-lock"></i> Permissions</button>
    </div>
  `;
}

function renderOwnerHubTabs(hub, activePage, ws = 'main') {
  const isWn = ws === 'whitenoise';
  const hubs = {
    numbers: [
      ['my-numbers', 'fa-mobile-screen', 'My Numbers'],
      ['verify-numbers', 'fa-check-double', 'Number Verify'],
      ['bulk-allocation', 'fa-diagram-project', 'Bulk Allocation'],
      ['blocked-numbers', 'fa-ban', 'Blocked Numbers']
    ],
    upload: [
      ['upload-numbers', 'fa-cloud-arrow-up', 'Import to Range'],
      ['bulk-range-import', 'fa-layer-group', 'Bulk Range Import'],
      ['blacklist-management', 'fa-ban', 'Blacklist']
    ],
    history: [
      ['allocation-history', 'fa-clock-rotate-left', 'Allocation History'],
      ['number-transfers-log', 'fa-right-left', 'Transfer History']
    ],
    live: [
      ['live-otp-feed', 'fa-tower-broadcast', 'Live OTP Feed'],
      ['live-traffic', 'fa-wave-square', 'Live Traffic MPS']
    ],
    analytics: isWn ? [
      ['wn-analytics', 'fa-chart-line', 'SMS Analytics'],
      ['wn-profit-stats', 'fa-coins', 'Profit Stats'],
      ['wn-business-reports', 'fa-briefcase', 'Business Reports']
    ] : [
      ['sms-analytics', 'fa-chart-line', 'SMS Analytics'],
      ['profit-stats', 'fa-coins', 'Profit Stats'],
      ['business-reports', 'fa-briefcase', 'Business Reports']
    ],
    comm: [
      ['announcements', 'fa-bullhorn', 'Announcements'],
      ['support-tickets', 'fa-headset', 'Support Tickets']
    ]
  };
  const items = hubs[hub] || [];
  if (!items.length) return '';
  return `
    <div class="tabs" style="margin-bottom:16px;display:flex;gap:8px;border-bottom:1px solid var(--border);padding-bottom:12px;overflow-x:auto;flex-wrap:wrap;">
      ${items.map(([p, icon, label]) => `
        <button type="button" class="btn ${activePage === p ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="loadPage('${p}')">
          <i class="fas ${icon}"></i> ${label}
        </button>
      `).join('')}
    </div>
  `;
}


function appColor(app) {
  const colors = {
    WhatsApp: '#25d366', Telegram: '#2aabee', Google: '#4285f4',
    Amazon: '#ff9900', Facebook: '#1877f2', Twitter: '#1da1f2',
    Instagram: '#e1306c', Netflix: '#e50914', Uber: '#000000', Discord: '#5865f2'
  };
  return colors[app] || '#334155';
}

let _appTblCounter = 0;
function buildTable(headers, rows, options = {}) {
  const tableId = typeof options === 'string' ? options : (options && options.id ? options.id : ('tbl-auto-' + (++_appTblCounter)));
  const thead = headers.map(h => `<th>${h}</th>`).join('');
  let tbody;
  if (rows && rows.length) {
    tbody = rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
  } else {
    tbody = `<tr><td colspan="${headers.length}" class="empty-state"><i class="fas fa-inbox"></i><br>No data</td></tr>`;
  }
  const showToolbar = (options && options.toolbar !== false && (options.toolbar === true || options.id || typeof options === 'string'));
  const toolbarHtml = (showToolbar && typeof window.zyRenderTableToolbar === 'function')
    ? window.zyRenderTableToolbar(tableId, { title: (options && options.title) || '' })
    : '';
  return `${toolbarHtml}<div class="table-wrap apx-table-scroll"><table id="${tableId}" data-table-id="${tableId}" class="apx-table"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

function statCard(label, icon, value, color, sub = '', trend = 'up') {
  const safeLabel = String(label || '').replace(/"/g, '&quot;');
  const safeVal = String(value ?? '').replace(/"/g, '&quot;');
  const safeSub = String(sub || '').replace(/"/g, '&quot;');
  return `<div class="stat-card stat-card-ims ${color}">
    <div class="stat-label" title="${safeLabel}">${label}</div>
    <div class="stat-value" title="${safeVal}">${value}</div>
    ${sub ? `<div class="stat-change" title="${safeSub}">${sub}</div>` : ''}
    <div class="stat-icon-corner"><i class="fas fa-arrow-${trend === 'down' ? 'down' : 'up'}"></i></div>
  </div>`;
}

function progressRow(label, val, max, color) {
  const pct = Math.min(100, Math.round((val / max) * 100));
  return `<div>
    <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
      <span>${label}</span><span class="text-muted">${pct}%</span>
    </div>
    <div class="progress-bar"><div class="progress-bar-fill ${color}" style="width:${pct}%"></div></div>
  </div>`;
}

function chartOpts(extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: {
        grid: { color: 'rgba(255,255,255,0.04)' },
        ticks: { color: '#656d76', font: { size: 10 }, maxTicksLimit: 8 }
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.04)' },
        ticks: { color: '#656d76', font: { size: 10 } }
      }
    },
    ...extra
  };
}

function pagination(current, total, perPage, onPage) {
  const pages = Math.ceil(total / perPage) || 1;
  window._pgnCb = onPage;

  const info = `Showing ${Math.min((current - 1) * perPage + 1, total)}–${Math.min(current * perPage, total)} of ${total}`;
  const first = `<button class="pg-text" onclick="window._pgnCb(1)" ${current <= 1 ? 'disabled' : ''}>First</button>`;
  const prev = `<button class="pg-text" onclick="window._pgnCb(${current - 1})" ${current <= 1 ? 'disabled' : ''}>Previous</button>`;
  const next = `<button class="pg-text" onclick="window._pgnCb(${current + 1})" ${current >= pages ? 'disabled' : ''}>Next</button>`;
  const last = `<button class="pg-text" onclick="window._pgnCb(${pages})" ${current >= pages ? 'disabled' : ''}>Last</button>`;

  let nums = '';
  const start = Math.max(1, current - 2);
  const end = Math.min(pages, current + 2);
  for (let p = start; p <= end; p++) {
    nums += `<button class="${p === current ? 'active' : ''}" onclick="window._pgnCb(${p})">${p}</button>`;
  }

  return `<div class="pagination"><span class="pg-info">${info}</span>${first}${prev}${nums}${next}${last}</div>`;
}

// ── Theme ─────────────────────────────────────────────────────────
// ── GLOBAL SEARCH ─────────────────────────────────────────────────
let _searchDebounce = null;
function openGlobalSearch() {
  openModal('Search', `
    <input id="gs-input" placeholder="Search number, client, agent…" autofocus
      oninput="clearTimeout(_searchDebounce);_searchDebounce=setTimeout(runGlobalSearch,300)"
      style="width:100%;font-size:15px;padding:10px 12px;">
    <div id="gs-results" style="margin-top:14px;max-height:400px;overflow-y:auto;"></div>
  `);
  setTimeout(() => document.getElementById('gs-input')?.focus(), 100);
}

async function runGlobalSearch() {
  const q = document.getElementById('gs-input')?.value || '';
  const results = document.getElementById('gs-results');
  if (q.trim().length < 2) { results.innerHTML = ''; return; }

  results.innerHTML = `<div class="flex-center" style="padding:16px;"><div class="spinner"></div></div>`;
  const data = await apiFetch(`/api/search?q=${encodeURIComponent(q)}`);
  if (!data) { results.innerHTML = ''; return; }

  const sections = [];
  if (data.numbers?.length) {
    sections.push(`
      <div style="margin-bottom:14px;">
        <div class="fs-12 text-muted fw-600" style="margin-bottom:6px;">NUMBERS</div>
        ${data.numbers.map(n => `
          <div class="search-result-row" onclick="closeModal();loadPage('my-numbers')">
            <span class="monospace">${n.number}</span>
            <span style="margin-left:auto;">${statusBadge(n.status)}</span>
          </div>`).join('')}
      </div>`);
  }
  if (data.clients?.length) {
    sections.push(`
      <div style="margin-bottom:14px;">
        <div class="fs-12 text-muted fw-600" style="margin-bottom:6px;">CLIENTS</div>
        ${data.clients.map(c => `
          <div class="search-result-row" onclick="closeModal();loadPage('clients')">
            <strong>${c.username}</strong>
            <span class="text-success" style="margin-left:auto;">$${zyFmtMoney((c.balance||0), 2)}</span>
          </div>`).join('')}
      </div>`);
  }
  if (data.agents?.length) {
    sections.push(`
      <div style="margin-bottom:14px;">
        <div class="fs-12 text-muted fw-600" style="margin-bottom:6px;">AGENTS</div>
        ${data.agents.map(a => `
          <div class="search-result-row" onclick="closeModal();loadPage('agents')">
            <strong>${a.username}</strong>
            <span class="text-success" style="margin-left:auto;">$${zyFmtMoney((a.balance||0), 2)}</span>
          </div>`).join('')}
      </div>`);
  }

  results.innerHTML = sections.length ? sections.join('') :
    `<div class="empty-state" style="padding:24px;"><i class="fas fa-magnifying-glass"></i><p>No results for "${q}"</p></div>`;
}

function toggleTheme() {
  if (window.HumexHeaderTools && typeof window.HumexHeaderTools.toggleDarkLight === 'function') {
    window.HumexHeaderTools.toggleDarkLight();
    return;
  }
  const cur = (document.documentElement && document.documentElement.getAttribute('data-theme')) ||
    (document.body && document.body.classList.contains('dark') ? 'dark' : 'light');
  const next = cur === 'dark' ? 'light' : 'dark';
  if (typeof window.setManualThemeOverride === 'function') {
    window.setManualThemeOverride(next);
  }
  if (typeof window.applyThemePreference === 'function') {
    window.applyThemePreference(next);
  } else {
    if (document.documentElement) document.documentElement.setAttribute('data-theme', next);
    if (document.body) {
      document.body.classList.remove('dark', 'light');
      document.body.classList.add(next);
    }
  }
}

(function initTheme() {
  try {
    if (typeof window.applyThemePreference === 'function') {
      window.applyThemePreference();
    }
  } catch {}
})();

// ── Sidebar ───────────────────────────────────────────────────────
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const wrapper = document.querySelector('.main-wrapper');
  if (window.innerWidth < 992) {
    // Mobile: slide-in overlay behavior
    if (sidebar) sidebar.classList.toggle('open');
  } else {
    // Desktop: Fixed and solid permanent sidebar; dashboard never slides
    if (sidebar) sidebar.classList.remove('collapsed');
    if (wrapper) wrapper.classList.remove('sidebar-collapsed');
  }
}

function toggleGroup(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('closed');
  const header = el.previousElementSibling;
  if (header) {
    const icon = header.querySelector('i');
    if (icon) {
      icon.style.transform = el.classList.contains('closed') ? 'rotate(-90deg)' : '';
    }
  }
}

// ── Logout ────────────────────────────────────────────────────────
let _zyOwnerLoggingOut = false;
async function doLogout() {
  if (window.HumexAuth && typeof window.HumexAuth.clearSession === 'function') {
    window.HumexAuth.clearSession();
    return;
  }
  if (_zyOwnerLoggingOut) return;
  _zyOwnerLoggingOut = true;
  try {
    ['admin_logged_in', 'admin_user', 'active_session_active', 'active_session_role', 'admin_current_page', 'agent_current_page', 'client_current_page'].forEach(k => {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    });
    sessionStorage.clear();
  } catch (e) {}
  try {
    await Promise.race([
      fetch('/api/auth/logout', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => {}),
      new Promise(r => setTimeout(r, 600))
    ]);
  } catch (e) {}
  window.location.replace('/ints/login?logout=1');
}

// ── Router ────────────────────────────────────────────────────────
let currentPage = '';
let activeWS = [];
let activePollers = [];

function stopWebSockets() {
  activeWS.forEach(ws => { try { ws.close(); } catch (e) {} });
  activeWS = [];
  activePollers.forEach(id => { try { clearInterval(id); } catch (e) {} });
  activePollers = [];
  if (window._vpsHealthTimer) { try { clearInterval(window._vpsHealthTimer); } catch (_) {} window._vpsHealthTimer = null; }
  if (window._zyDashLiveAccessTimer) { try { clearInterval(window._zyDashLiveAccessTimer); } catch (_) {} window._zyDashLiveAccessTimer = null; }
}

async function renderOwnerWnDashboard() {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  const c = document.getElementById('page-content');
  if (typeof zyUpdateBreadcrumb === 'function') {
    zyUpdateBreadcrumb('wn-dashboard', 'Dashboard');
  }
  try {
    const summary = await apiFetch('/api/whitenoise/dashboard-summary');
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    if (typeof window.zyRenderWhitenoiseDashboard === 'function') {
      window.zyRenderWhitenoiseDashboard({
        containerId: 'page-content',
        role: 'owner',
        roleLabel: 'Owner',
        summary,
        cdrRoute: 'wn-cdr',
        rangesRoute: 'wn-ranges',
        numbersRoute: 'wn-numbers',
        paymentsRoute: 'wn-payout-requests',
        panelsRoute: 'wn-panels'
      });
    } else if (c) {
      c.innerHTML = '<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;">Whitenoise dashboard module loading…</div></div>';
    }
  } catch (err) {
    console.error('Owner WN dashboard error:', err);
    if (c) {
      c.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;">Failed to load Whitenoise Dashboard. <button class="btn btn-primary btn-sm" onclick="renderOwnerWnDashboard()">Retry</button></div></div>`;
    }
  }
}

function renderOwnerWnPortal() {
  if (typeof window.loadPage === 'function') {
    return window.loadPage('wn-dashboard');
  }
  return renderOwnerWnDashboard();
}

function loadPage(page) {
  const oScope = (typeof window.zyGetOwnerScope === 'function') ? window.zyGetOwnerScope() : 'main';
  const wnOwnerPages = new Set([
    'wn-dashboard', 'wn-panels', 'wn-cdr', 'wn-ranges', 'wn-smart-import', 'smart-sheet-import',
    'wn-numbers', 'wn-bulk-allocation', 'wn-blocked-numbers', 'wn-agent-requests', 'wn-agents',
    'wn-payout-requests', 'wn-account-balances', 'wn-credit-notes', 'wn-analytics', 'wn-profit-stats',
    'wn-business-reports', 'wn-portal', 'cdr2', 'whitenoise-panels',
    'my-profile', 'profile', 'profile-security', '2fa', 'notifications', 'allocation-history', 'number-transfers-log'
  ]);
  if (oScope === 'whitenoise') {
    if (page === 'dashboard' || page === 'overview' || page === 'wn-portal' || !wnOwnerPages.has(String(page || '').toLowerCase())) {
      page = 'wn-dashboard';
    }
  } else if (String(page || '').startsWith('wn-') || page === 'cdr2' || page === 'whitenoise-panels' || page === 'smart-sheet-import' || page === 'wn-workspace-enter') {
    page = 'dashboard';
  }
  if (window.ZY_OWNER_HIDE_REQUEST_RECORDS !== false && window.ZY_OWNER_HIDDEN_PAGES && window.ZY_OWNER_HIDDEN_PAGES.has(page)) {
    page = oScope === 'whitenoise' ? 'wn-dashboard' : 'dashboard';
  }
  stopWebSockets();
  if (page !== 'live-chat' && window.HumexLiveChat) window.HumexLiveChat.unmount();
  currentPage = page;
  sessionStorage.setItem('admin_current_page', page);

  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const navEl = document.getElementById(`nav-${page}`);
  if (navEl) navEl.classList.add('active');

  const label = navEl ? navEl.querySelector('span')?.textContent || page : page;
  const bcEl = document.getElementById('breadcrumb') || document.querySelector('[data-breadcrumb="1"]');
  if (bcEl) bcEl.textContent = label;

  const pages = {
    'dashboard': (...args) => (typeof window.renderDashboard === 'function' ? window.renderDashboard(...args) : (typeof renderDashboard === 'function' ? renderDashboard(...args) : null)),
    'wn-dashboard': renderOwnerWnDashboard,
    'wn-panels': renderWhitenoisePanels,
    'wn-cdr': () => renderOwnerCdr2(),
    'wn-ranges': () => renderSmsRanges({ workspace: 'whitenoise' }),
    'wn-smart-import': () => renderSmartSheetImport({ workspace: 'whitenoise' }),
    'wn-numbers': () => renderMyNumbers(1, '', '', { workspace: 'whitenoise' }),
    'wn-bulk-allocation': () => renderBulkAllocation({ workspace: 'whitenoise' }),
    'wn-blocked-numbers': () => renderBlockedNumbers({ workspace: 'whitenoise' }),
    'wn-agent-requests': () => renderAgentRequests({ workspace: 'whitenoise' }),
    'wn-agents': () => renderAdminAgents(1, '', { workspace: 'whitenoise' }),
    'wn-payout-requests': () => renderPayoutRequests('all', { workspace: 'whitenoise' }),
    'wn-account-balances': () => renderAccountBalances({ workspace: 'whitenoise' }),
    'wn-credit-notes': () => renderCreditNotesHub({ workspace: 'whitenoise' }),
    'wn-analytics': () => renderSmsAnalytics({ workspace: 'whitenoise' }),
    'wn-profit-stats': () => renderProfitStats({ workspace: 'whitenoise' }),
    'wn-business-reports': () => renderBusinessReports({ workspace: 'whitenoise' }),
    'wn-portal': renderOwnerWnPortal,
    'vps-health': () => { if (typeof window.renderVpsHealth === 'function') window.renderVpsHealth(); },
    'my-numbers': () => renderMyNumbers(1, '', '', { workspace: 'main' }),
    'verify-numbers': renderVerifyNumbers,
    'bulk-allocation': () => renderBulkAllocation({ workspace: 'main' }),
    'allocation-history': () => renderAllocationHistory(1),
    'sms-ranges': () => renderSmsRanges({ workspace: 'main' }),
    'lamix-ranges': renderLamixRanges,
    'sms-rate-card': () => renderSmsRanges({ workspace: 'main' }),
    'live-access': () => { if (typeof window.zyRenderLiveAccessPage === 'function') window.zyRenderLiveAccessPage({ role: 'owner' }); },
    'upload-numbers': () => renderUploadNumbers('existing', { workspace: 'main' }),
    'smart-sheet-import': () => renderSmartSheetImport({ workspace: 'whitenoise' }),
    'bulk-range-import': () => renderUploadNumbers('bulk', { workspace: 'main' }),
    'blacklist-management': renderBlacklist,
    'revoke-numbers': () => renderBlockedNumbers({ workspace: 'main' }),
    'blocked-numbers': () => renderBlockedNumbers({ workspace: 'main' }),
    'my-sms': renderMySms,
    'cdr2': () => renderOwnerCdr2(),
    'profit-stats': () => renderProfitStats({ workspace: 'main' }),
    'live-otp-feed': renderLiveOtpFeed,
    'sms-analytics': () => renderSmsAnalytics({ workspace: 'main' }),
    'search-sms': renderMySms,
    'delivery-logs': renderMySms,
    'failed-sms': renderFailedSms,
    'live-traffic': renderLiveTraffic,
    'login-panels': renderLoginPanels,
    'cr-api-panels': renderCrApiPanels,
    'lamix-panels': renderLamixPanels,
    'whitenoise-panels': renderWhitenoisePanels,
    'registration-requests': renderRegistrationRequests,
    'payout-requests': () => renderPayoutRequests('all', { workspace: 'main' }),
    'agent-requests': () => renderAgentRequests({ workspace: 'main' }),
    'number-requests': () => renderAgentRequests({ workspace: 'main' }),
    'statements': () => renderStatementsHub('USD', '', { workspace: 'main' }),
    'usd-statements': () => renderStatementsHub('USD', '', { workspace: 'main' }),
    'eur-statements': () => renderStatementsHub('EUR', '', { workspace: 'main' }),
    'gbp-statements': () => renderStatementsHub('GBP', '', { workspace: 'main' }),
    'credit-notes': () => renderCreditNotesHub({ workspace: 'main' }),
    'users': renderUsers,
    'agents': () => renderAdminAgents(1, '', { workspace: 'main' }),
    'clients': () => renderAdminAgents(1, '', { workspace: 'main' }),
    'hierarchy': () => renderAdminAgents(1, '', { workspace: 'main' }),
    'account-balances': () => renderAccountBalances({ workspace: 'main' }),
    'audit-logs': renderAuditLogs,
    'login-activity': renderLoginActivity,
    'business-reports': () => renderBusinessReports({ workspace: 'main' }),
    'permissions': renderPermissions,
    'announcements': renderAnnouncements,
    'notifications': () => window.HumexNotifications && window.HumexNotifications.renderPage('page-content'),
    'live-chat': () => window.HumexLiveChat && window.HumexLiveChat.renderPage('page-content'),
    'app-links': renderOwnerAppLinks,
    'support-tickets': renderSupportTickets,
    'my-profile': () => renderMyProfile('details'),
    'profile': () => renderMyProfile('details'),
    'profile-security': () => renderMyProfile('security'),
    '2fa': () => renderMyProfile('2fa'),
    'my-payouts': () => renderMyPayouts({ workspace: 'main' }),
    'firewall-dashboard': renderFirewallDashboard,
    'blocked-ips': renderBlockedIps,
    'firewall-events': renderFirewallEvents,
    'rate-limits': renderRateLimits,
    'firewall-rates': renderRateLimits,
    'general-settings': renderGeneralSettings,
    'fx-limits-settings': renderFxLimitsSettings,
    'theme-settings': renderThemeSettings,
    'method-vault-settings': renderMethodVaultSettings,
    'security-settings': renderSecuritySettings,
    'backup-restore': renderBackupRestore,
    'cli-manager': renderCliManager,
    'services-manager': renderServicesManager,
    'services-cli': renderServicesManager,
    'number-transfers-log': renderNumberTransfersLog,
  };

  if (pages[page]) {
    pages[page]();
  } else {
    content.innerHTML = `<div class="empty-state"><i class="fas fa-circle-exclamation"></i><p>Page not found: ${page}</p></div>`;
  }
}

// ── Live MPS ticker ───────────────────────────────────────────────
(function liveTicker() {
  if (!document.getElementById('live-mps')) return;
  const wsProto = location.protocol === 'https:' ? 'wss' : 'ws';
  try {
    const ws = new WebSocket(`${wsProto}://${location.host}/ws/live-traffic`);
    ws.onmessage = e => {
      const el = document.getElementById('live-mps');
      if (!el) { try { ws.close(); } catch (_) {} return; }
      const d = JSON.parse(e.data);
      el.textContent = d.mps + ' MPS';
    };
  } catch (err) {}
})();

// ════════════════════════════════════════════════════════════════════
//  PROVIDERS — CR API, WEB SCRAPING PANELS & WHITENOISE EXCEL REPORTS
// ════════════════════════════════════════════════════════════════════

function fmtCrTzOffset(mins) {
  const m = Number(mins || 0);
  if (!Number.isFinite(m) || m === 0) return 'UTC (0)';
  const sign = m > 0 ? '+' : '-';
  const abs = Math.abs(Math.round(m));
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

function buildCrApiTableHtml(connections) {
  window._crApiConnsCache = Array.isArray(connections) ? connections : [];
  return connections.length ? buildTable(
    ['#', 'Panel Name', 'Panel URL', 'Token', 'Auto-Pull', 'Last Pull', 'Sync Status & Diagnostics', 'Total Pulled', 'Active', 'Actions'],
    connections.map(cn => {
      const fetched = Number(cn.last_fetched_rows || 0);
      const dupCnt = Number(cn.last_dup_skipped || 0);
      const invCnt = Number(cn.last_invalid_skipped || 0);
      const tzOff = Number(cn.tz_offset_minutes || 0);
      const isErr = String(cn.last_status || '').startsWith('Error');
      const diagBadges = [];
      if (fetched > 0) diagBadges.push(`<span class="fs-11 text-muted">Batch: <b>${fetched.toLocaleString()}</b></span>`);
      if (dupCnt > 0) diagBadges.push(`<span class="fs-11 text-muted">Dup: ${dupCnt.toLocaleString()}</span>`);
      if (invCnt > 0) diagBadges.push(`<span class="fs-11 text-danger">Invalid: <b>${invCnt}</b></span>`);
      if (cn.last_saturated) diagBadges.push(`<span class="badge badge-warning" style="font-size:10px;padding:1px 6px;">Cap Hit — Use Sync Today</span>`);
      const isMdr = Boolean(cn.is_mdr_api);
      return [
        cn.id,
        `<div><strong>${escapeHtml(cn.panel_name || '—')}</strong><div class="fs-11 text-muted">TZ: ${escapeHtml(fmtCrTzOffset(tzOff))}${isMdr ? ' · <span class="badge badge-blue" style="font-size:10px;padding:1px 5px;">MDR · 200</span>' : ''}</div></div>`,
        `<span class="fs-12 text-muted">${escapeHtml((cn.panel_url || '').length > 40 ? cn.panel_url.slice(0, 40) + '…' : (cn.panel_url || ''))}</span>`,
        `<span class="monospace">${escapeHtml(cn.token_masked || '—')}</span>`,
        `<span class="badge badge-blue"><i class="fas fa-bolt"></i> ${Number(cn.interval) || 10}s</span>`,
        cn.last_pulled_at ? fmtShort(cn.last_pulled_at) : '<span class="text-muted">Not polled yet</span>',
        `<div>
          <div class="fs-12 ${isErr ? 'text-danger' : 'text-success'}">${escapeHtml(cn.last_status || '—')}</div>
          ${diagBadges.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:3px;">${diagBadges.join('')}</div>` : ''}
        </div>`,
        Number(cn.total_pulled) || 0,
        statusBadge(cn.active ? 'active' : 'paused'),
        `<div style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="pullCrApiConnNow(${cn.id}, false)" title="Pull latest ${isMdr ? '200' : '2,000'} OTPs now"><i class="fas fa-rotate"></i> Pull</button>
          <button class="btn btn-primary btn-sm" onclick="pullCrApiConnNow(${cn.id}, true)" title="Deep Sync Today (${isMdr ? 'up to 200 OTPs + fromdate/todate' : 'up to 5,000 OTPs + date range backfill'})"><i class="fas fa-cloud-arrow-down"></i> Sync Today</button>
          <button class="btn btn-outline btn-sm" onclick="openEditCrApiModal(${cn.id})" title="Edit interval, format &amp; upstream timezone"><i class="fas fa-sliders"></i></button>
          <button class="btn btn-${cn.active ? 'warning' : 'success'} btn-sm" onclick="toggleCrApiConn(${cn.id}, ${!cn.active})" title="${cn.active ? 'Stop / Pause connection' : 'Start / Resume connection'}"><i class="fas fa-${cn.active ? 'stop' : 'play'}"></i> ${cn.active ? 'Stop' : 'Resume'}</button>
          ${cn.active ? '' : `<button class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fecaca;" onclick="deleteCrApiConn(${cn.id}, '${escapeHtml(String(cn.panel_name || 'CR API Connection')).replace(/'/g, "\\'")}')" title="Protected Remove (Owner Password Required)"><i class="fas fa-shield-halved"></i></button>`}
        </div>`
      ];
    })
  ) : `<div class="empty-state"><i class="fas fa-link"></i><p>No CR API connections yet — click "Add Connection" to pull OTPs in from another panel.</p></div>`;
}

async function renderCrApiPanels() {
  try {
    const raw = await apiFetch('/api/cr-api-connections');
    const connections = Array.isArray(raw) ? raw : (raw?.data || []);

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">CR API Connected Panel</div>
          <div class="page-subtitle">Auto-pulling up to 2,000 OTPs/poll (5,000 on Today Sync) with lossless occurrence deduplication &amp; timezone alignment</div>
        </div>
        <div class="page-actions" style="display:flex;align-items:center;gap:8px;">
          <span class="badge badge-blue" style="font-size:11px;padding:5px 9px;">
            <i class="fas fa-rotate fa-spin" style="margin-right:4px;"></i> Live Sync
          </span>
          <button class="btn btn-primary btn-sm" onclick="openAddCrApiModal()"><i class="fas fa-plus"></i> Add Connection</button>
        </div>
      </div>
      <div class="card" id="cr-api-table-card">
        ${buildCrApiTableHtml(connections)}
      </div>
    `;

    // Safe live status refresh every 5s (automatically cleaned up on page switch via activePollers)
    const crPoller = setInterval(async () => {
      const card = document.getElementById('cr-api-table-card');
      if (!card || currentPage !== 'cr-api-panels') {
        clearInterval(crPoller);
        return;
      }
      try {
        const liveRaw = await apiFetch('/api/cr-api-connections', { silent: true });
        const liveConns = Array.isArray(liveRaw) ? liveRaw : (liveRaw?.data || []);
        const target = document.getElementById('cr-api-table-card');
        if (target && currentPage === 'cr-api-panels') {
          target.innerHTML = buildCrApiTableHtml(liveConns);
        }
      } catch (_) {}
    }, 5000);
    activePollers.push(crPoller);
  } catch (err) {
    console.error('CR API panels error:', err);
    toast('Failed to load CR API connections', 'error');
  }
}

function crTzSelectOptionsHtml(selectedMin = 0) {
  const opts = [
    [0, 'UTC / GMT (+00:00) — Default'],
    [60, 'UTC+01:00 (CET / Europe)'],
    [120, 'UTC+02:00 (EET / Cairo)'],
    [180, 'UTC+03:00 (MSK / Riyadh)'],
    [240, 'UTC+04:00 (Dubai / GST)'],
    [300, 'UTC+05:00 (Pakistan / PKT)'],
    [330, 'UTC+05:30 (India / IST)'],
    [360, 'UTC+06:00 (Bangladesh / BST)'],
    [480, 'UTC+08:00 (Singapore / CST)'],
    [-240, 'UTC-04:00 (EDT / AST)'],
    [-300, 'UTC-05:00 (EST / US East)'],
    [-360, 'UTC-06:00 (CST / US Central)']
  ];
  const sel = Number(selectedMin || 0);
  return opts.map(([val, lbl]) => `<option value="${val}" ${val === sel ? 'selected' : ''}>${lbl}</option>`).join('');
}

function crApiStyleOptionsHtml(selected = 'auto') {
  const cur = String(selected || 'auto').toLowerCase();
  const opts = [
    ['auto', 'Auto-Detect by URL (Recommended)'],
    ['standard', 'Standard CR API (viewstats / dt1 / up to 2,000 records)'],
    ['mdr', 'Reseller MDR API (mdr.php · fromdate/todate · max 200 records)']
  ];
  return opts.map(([val, lbl]) => `<option value="${val}" ${val === cur ? 'selected' : ''}>${lbl}</option>`).join('');
}

function openAddCrApiModal() {
  openModal('Add CR API Connection', `
    <form id="cr-api-form" onsubmit="submitAddCrApi(event)">
      <p class="fs-12 text-muted" style="margin-bottom:14px;">Connect external panel's CR API — supports both Standard CR APIs and Reseller MDR endpoints (<code>/crapi/reseller/mdr.php</code>).</p>
      <div class="form-group">
        <label class="form-label">Panel Name *</label>
        <input id="cr-panel-name" placeholder="e.g. HUMAX SMS / MOAPI Purple" required>
      </div>
      <div class="form-group">
        <label class="form-label">Panel URL (CR API URL) *</label>
        <input id="cr-panel-url" placeholder="https://panel.com/api/viewstats or http://ip/crapi/reseller/mdr.php" required>
      </div>
      <div class="form-group">
        <label class="form-label">Token *</label>
        <input id="cr-token" placeholder="token key" required>
      </div>
      <div class="form-group">
        <label class="form-label">API Format</label>
        <select id="cr-api-style">${crApiStyleOptionsHtml('auto')}</select>
        <div class="fs-11 text-muted" style="margin-top:4px;">Leave as Auto-Detect — URLs ending in <code>mdr.php</code> automatically use <code>fromdate</code>/<code>todate</code> and max 200 records.</div>
      </div>
      <div class="form-group">
        <label class="form-label">Auto-Pull Every (seconds, min 5s)</label>
        <input id="cr-interval" type="number" min="5" value="10" placeholder="10">
      </div>
      <div class="form-group">
        <label class="form-label">Upstream Panel Timezone</label>
        <select id="cr-tz-offset">${crTzSelectOptionsHtml(0)}</select>
        <div class="fs-11 text-muted" style="margin-top:4px;">Match the main upstream panel's clock so Today's UTC count aligns 100% with the main panel.</div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="cr-api-submit-btn"><i class="fas fa-link"></i> Connect</button>
      </div>
    </form>
  `);
}

function openEditCrApiModal(id) {
  const cn = (window._crApiConnsCache || []).find(x => Number(x.id) === Number(id));
  if (!cn) { toast('Connection not found', 'error'); return; }
  openModal(`Edit CR API — ${escapeHtml(cn.panel_name || '')}`, `
    <form id="cr-api-edit-form" onsubmit="submitEditCrApi(event, ${Number(cn.id)})">
      <div class="form-group">
        <label class="form-label">Panel Name *</label>
        <input id="cr-edit-name" value="${escapeHtml(cn.panel_name || '')}" required>
      </div>
      <div class="form-group">
        <label class="form-label">API Format</label>
        <select id="cr-edit-api-style">${crApiStyleOptionsHtml(cn.api_style || 'auto')}</select>
      </div>
      <div class="form-group">
        <label class="form-label">Auto-Pull Interval (seconds, min 5s)</label>
        <input id="cr-edit-interval" type="number" min="5" value="${Number(cn.interval) || 10}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Upstream Panel Timezone</label>
        <select id="cr-edit-tz">${crTzSelectOptionsHtml(cn.tz_offset_minutes || 0)}</select>
        <div class="fs-11 text-muted" style="margin-top:4px;">If the main panel shows timestamps in a non-UTC timezone (e.g. PKT/CET/EET), select it here so daily counts match exactly.</div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-check"></i> Save Changes</button>
      </div>
    </form>
  `);
}

async function submitEditCrApi(event, id) {
  event.preventDefault();
  const panel_name = document.getElementById('cr-edit-name')?.value.trim();
  const api_style = document.getElementById('cr-edit-api-style')?.value || 'auto';
  const interval = Math.max(5, parseInt(document.getElementById('cr-edit-interval')?.value) || 10);
  const tz_offset_minutes = parseInt(document.getElementById('cr-edit-tz')?.value || '0', 10) || 0;
  try {
    await apiFetch(`/api/cr-api-connections/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ panel_name, api_style, interval, tz_offset_minutes })
    });
    closeModal();
    toast('✅ CR API settings saved', 'success');
    await renderCrApiPanels();
  } catch (err) {
    toast(err?.message || 'Failed to update CR API settings', 'error');
  }
}

async function submitAddCrApi(event) {
  event.preventDefault();
  const panel_name = document.getElementById('cr-panel-name')?.value.trim();
  const panel_url = document.getElementById('cr-panel-url')?.value.trim();
  const token = document.getElementById('cr-token')?.value.trim();
  const api_style = document.getElementById('cr-api-style')?.value || 'auto';
  const interval = Math.max(5, parseInt(document.getElementById('cr-interval')?.value) || 10);
  const tz_offset_minutes = parseInt(document.getElementById('cr-tz-offset')?.value || '0', 10) || 0;
  if (!panel_name || !panel_url || !token) { toast('Fill in all required fields', 'error'); return; }
  try {
    await apiFetch('/api/cr-api-connections', {
      method: 'POST', body: JSON.stringify({ panel_name, panel_url, token, api_style, interval, tz_offset_minutes })
    });
    closeModal();
    toast('✅ Connected! Auto-pulling every ' + interval + 's...', 'success');
    await renderCrApiPanels();
  } catch (err) {
    console.error('Add CR API error:', err);
    toast(err?.message || 'Failed to add connection', 'error');
  }
}

async function pullCrApiConnNow(id, backfill = false) {
  toast(backfill ? 'Running Today Deep Sync (up to 5,000 OTPs)...' : 'Pulling latest OTPs from remote panel...', 'info');
  try {
    const res = await apiFetch(`/api/cr-api-connections/${id}/pull`, {
      method: 'POST',
      body: JSON.stringify({ backfill: Boolean(backfill) })
    });
    if (res && res.success) {
      toast(`✅ ${backfill ? 'Today Sync' : 'Pull'}: +${res.pulled} new (fetched ${res.fetched || 0}, dup ${res.dup_skipped || 0})`, 'success');
    } else {
      toast(`⚠️ ${res?.error || res?.status || 'Failed'}`, 'error');
    }
    await renderCrApiPanels();
  } catch (e) {
    toast('Failed to pull: ' + e.message, 'error');
  }
}

async function toggleCrApiConn(id, active) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      await apiFetch(`/api/cr-api-connections/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) });
      toast(active ? '✅ Connection enabled' : '⏸️ Connection paused', 'info');
      await (ui ? ui.preserveScroll(() => renderCrApiPanels()) : renderCrApiPanels());
    } catch (err) { toast('Failed to update connection', 'error'); }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `cr-conn-${id}`, silentError: true });
  return run();
}

window._zyProtectedDeleteCfg = null;

window.openProtectedConnDeleteModal = function(cfg) {
  window._zyProtectedDeleteCfg = cfg;
  const cachedUser = (() => {
    try { return JSON.parse(sessionStorage.getItem('admin_user') || localStorage.getItem('admin_user') || '{}'); } catch (_) { return {}; }
  })();
  const needs2fa = Boolean(cachedUser && cachedUser.two_fa);
  openModal(cfg.title || 'Protected Connection Removal', `
    <div id="zy-pdel-err" class="zy-modal-alert is-error" style="display:none;"></div>
    <div class="zy-modal-summary-card" style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;margin-bottom:14px;">
      <div style="font-weight:800;color:#991b1b;font-size:13.5px;"><i class="fas fa-shield-halved" style="margin-right:6px;"></i>Security Verification Required</div>
      <div style="font-size:12px;color:#7f1d1d;margin-top:4px;line-height:1.45;">
        You are permanently removing <strong>${escapeHtml(cfg.label || 'this stopped connection')}</strong>. Existing SMS logs and earnings remain intact.
      </div>
    </div>
    <form onsubmit="submitProtectedConnDelete(event)">
      <div class="form-group">
        <label class="form-label">Owner Password *</label>
        <input type="password" id="zy-pdel-pwd" required placeholder="Enter your Owner password" autocomplete="current-password">
      </div>
      <div class="form-group">
        <label class="form-label">2FA Authenticator Code ${needs2fa ? '*' : '(if 2FA enabled)'}</label>
        <input type="text" id="zy-pdel-2fa" ${needs2fa ? 'required' : ''} placeholder="6-digit code" maxlength="8" inputmode="numeric">
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-danger" id="zy-pdel-btn"><i class="fas fa-trash-can"></i> Permanently Remove</button>
      </div>
    </form>
  `);
};

async function submitProtectedConnDelete(event) {
  event.preventDefault();
  const cfg = window._zyProtectedDeleteCfg;
  if (!cfg) return;
  const password = (document.getElementById('zy-pdel-pwd')?.value || '').trim();
  const two_fa_code = (document.getElementById('zy-pdel-2fa')?.value || '').trim();
  const btn = document.getElementById('zy-pdel-btn');
  if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('zy-pdel-err', '');
  if (!password) {
    if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('zy-pdel-err', 'Please enter your Owner password.');
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
  try {
    const token = getAuthToken();
    const res = await fetch(cfg.endpoint, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}`, 'X-Session-Token': token } : {})
      },
      body: JSON.stringify({ password, two_fa_code })
    });
    const text = await res.text();
    let parsed = null;
    try { parsed = JSON.parse(text); } catch (_) {}
    if (!res.ok || !parsed || !parsed.success) {
      const msg = typeof window.zyHumanizeError === 'function'
        ? window.zyHumanizeError((parsed && (parsed.error || parsed.message)) || text, res.status)
        : ((parsed && parsed.error) || 'Could not remove connection.');
      if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('zy-pdel-err', msg);
      else toast(msg, 'error');
      return;
    }
    closeModal();
    if (typeof cfg.onDone === 'function') await cfg.onDone();
  } catch (err) {
    const msg = typeof window.zyHumanizeError === 'function' ? window.zyHumanizeError(err.message || err) : 'Connection error.';
    if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('zy-pdel-err', msg);
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-trash-can"></i> Permanently Remove'; }
  }
}

async function deleteCrApiConn(id, name) {
  window.openProtectedConnDeleteModal({
    title: 'Protected Remove: CR API Connection',
    label: name || `CR API Connection #${id}`,
    endpoint: `/api/cr-api-connections/${id}`,
    onDone: async () => {
      toast('CR API connection permanently removed.', 'warning');
      await renderCrApiPanels();
    }
  });
}

// ════════════════════════════════════════════════════════════════════
//  LAMIX REST API v1 (Bearer Auth · Extended Sync · Combine Ranges)
// ════════════════════════════════════════════════════════════════════

function buildLamixTableHtml(connections) {
  window._lamixConnsCache = Array.isArray(connections) ? connections : [];
  if (!connections.length) {
    return `<div class="empty-state">
      <i class="fas fa-bolt" style="color:#0284c7;"></i>
      <p>No Lamix REST API connections yet — click <b>"Add Lamix Connection"</b> and paste your Lamix Bearer API Token.</p>
    </div>`;
  }
  return buildTable(
    ['#', 'Panel & Rules', 'Token', 'Extended API', 'Last SMS Poll', 'Pool Sync & Reclaim', 'Totals', 'Status', 'Actions'],
    connections.map(cn => {
      const smsErr = String(cn.last_sms_status || '').startsWith('Error');
      const syncErr = /error/i.test(String(cn.last_inventory_status || ''));
      const cachedCount = Array.isArray(cn.cached_lamix_ranges) ? cn.cached_lamix_ranges.length : 0;
      const mappedCount = cn.range_mappings ? Object.keys(cn.range_mappings).filter(k => !k.startsWith('name:')).length : 0;
      const extBadge = cn.extended_api_enabled === true
        ? `<span class="badge badge-green">Extended ON (${cachedCount} ranges)</span>`
        : (cn.extended_api_enabled === false
          ? `<span class="badge badge-yellow">Basic (/messages only)</span>`
          : `<span class="badge badge-gray">Not Tested</span>`);
      const syncIntLbl = Number(cn.sync_interval_min || 0) > 0 ? `Sync ${Number(cn.sync_interval_min)}m` : 'Manual Sync';
      const watchCnt = Number(cn.pending_reclaim_watch_count || 0);
      const reclaimAction = String(cn.reclaim_action || 'block').toLowerCase() === 'remove' ? 'remove' : 'block';
      const reclaimBadge = cn.auto_reclaim_numbers !== false
        ? (reclaimAction === 'remove'
          ? `<span class="badge badge-red" style="font-size:10px;">2-Pass Auto-Remove</span>`
          : `<span class="badge badge-purple" style="font-size:10px;">2-Pass Auto-Block</span>`)
        : `<span class="badge badge-gray" style="font-size:10px;">Reclaim OFF</span>`;
      const hasReport = Boolean(cn.last_inventory_report);
      const repUnmapped = hasReport && Array.isArray(cn.last_inventory_report.unmapped_ranges) ? cn.last_inventory_report.unmapped_ranges.length : 0;
      return [
        cn.id,
        `<div>
          <strong>${escapeHtml(cn.panel_name || 'Lamix')}</strong>
          <div class="fs-11 text-muted">${escapeHtml(cn.panel_url || 'https://panel.lamix.org')}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px;">
            <span class="badge badge-blue" style="font-size:10px;"><i class="fas fa-bolt"></i> ${Number(cn.poll_interval_sec) || 10}s SMS</span>
            <span class="badge badge-cyan" style="font-size:10px;">${syncIntLbl}</span>
            ${reclaimBadge}
          </div>
        </div>`,
        `<span class="monospace">${escapeHtml(cn.token_masked || '—')}</span>`,
        `<div>
          ${extBadge}
          <div class="fs-11 text-muted" style="margin-top:3px;">Mapped: <b>${mappedCount}</b> range(s)</div>
        </div>`,
        `<div>
          <div class="fs-12 ${smsErr ? 'text-danger' : 'text-success'}">${escapeHtml(cn.last_sms_status || '—')}</div>
          <div class="fs-11 text-muted">${cn.last_sms_pulled_at ? fmtShort(cn.last_sms_pulled_at) : 'Not polled yet'}</div>
        </div>`,
        `<div>
          <div class="fs-12 ${syncErr ? 'text-danger' : 'text-muted'}">${escapeHtml(cn.last_inventory_status || 'Not synced yet')}</div>
          <div class="fs-11 text-muted">${cn.last_inventory_sync_at ? fmtShort(cn.last_inventory_sync_at) : '—'}${watchCnt > 0 ? ` · <span style="color:#b45309;font-weight:700;">Watch: ${watchCnt}</span>` : ''}${repUnmapped > 0 ? ` · <span style="color:#dc2626;font-weight:700;">Unmapped: ${repUnmapped}</span>` : ''}</div>
        </div>`,
        `<div class="fs-12">
          <div>SMS: <b>${Number(cn.total_sms_pulled || 0).toLocaleString()}</b></div>
          <div>Nums: <b>+${Number(cn.total_numbers_imported || 0).toLocaleString()}</b> / <span style="color:#dc2626;">-${Number(cn.total_numbers_reclaimed || 0).toLocaleString()}</span></div>
        </div>`,
        statusBadge(cn.active ? 'active' : 'paused'),
        `<div style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;max-width:360px;">
          <button class="btn btn-outline btn-sm" onclick="testLamixConnNow(${cn.id})" title="Test Bearer Token & Extended API (/messages + /ranges)"><i class="fas fa-vial"></i> Test</button>
          <button class="btn btn-outline btn-sm" onclick="pullLamixSmsNow(${cn.id}, false)" title="Pull latest SMS now"><i class="fas fa-rotate"></i> Pull SMS</button>
          <button class="btn btn-outline btn-sm" onclick="pullLamixSmsNow(${cn.id}, true)" title="24h SMS Backfill (uses /cdrs if Extended API enabled)"><i class="fas fa-clock-rotate-left"></i> 24h</button>
          <button class="btn btn-primary btn-sm" onclick="openLamixCombineModal(${cn.id})" title="Combine 2-5+ Lamix sub-ranges into 1 HUMAX range & map Owner vs Agent rates"><i class="fas fa-object-group"></i> Combine Ranges</button>
          <button class="btn btn-outline btn-sm" onclick="openLamixSyncModal(${cn.id})" title="Sync Ranges & Numbers from Lamix (/numbers) with Safe Reclaim"><i class="fas fa-cloud-arrow-down"></i> Sync Pool</button>
          <button class="btn btn-outline btn-sm" onclick="openLamixReportModal(${cn.id})" title="View Lamix vs HUMAX per-range comparison, unmapped ranges & pending reclaim watch list"><i class="fas fa-chart-column"></i> Report</button>
          <button class="btn btn-outline btn-sm" onclick="openLamixClientsAssignModal(${cn.id})" title="Manage Lamix Sub-Clients & Remote Assign / Unassign Numbers"><i class="fas fa-users-gear"></i> Clients &amp; Assign</button>
          <button class="btn btn-outline btn-sm" onclick="openEditLamixModal(${cn.id})" title="Edit connection settings"><i class="fas fa-sliders"></i></button>
          <button class="btn btn-${cn.active ? 'warning' : 'success'} btn-sm" onclick="toggleLamixConn(${cn.id}, ${!cn.active})" title="${cn.active ? 'Pause polling' : 'Resume polling'}"><i class="fas fa-${cn.active ? 'stop' : 'play'}"></i></button>
          ${cn.active ? '' : `<button class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fecaca;" onclick="deleteLamixConn(${cn.id}, '${escapeHtml(String(cn.panel_name || 'Lamix Connection')).replace(/'/g, "\\'")}')" title="Protected Remove (Owner Password Required)"><i class="fas fa-shield-halved"></i></button>`}
        </div>`
      ];
    })
  );
}

async function renderLamixPanels() {
  try {
    const raw = await apiFetch('/api/lamix-connections');
    const connections = Array.isArray(raw) ? raw : (raw?.data || []);

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title"><i class="fas fa-bolt" style="color:#0284c7;"></i> Lamix REST API v1 Connector</div>
          <div class="page-subtitle">Direct Bearer Token integration with safe per-endpoint rate limiting, multi-range combine, Owner-only buy rate isolation, and 2-pass pool reclaim (all SMS history stays saved).</div>
        </div>
        <div class="page-actions" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge badge-blue" style="font-size:11px;padding:5px 9px;">
            <i class="fas fa-shield-halved" style="margin-right:4px;"></i> Owner-Only API Rates
          </span>
          <button class="btn btn-success btn-sm" onclick="loadPage('lamix-ranges')"><i class="fas fa-layer-group"></i> Lamix Ranges Add</button>
          <button class="btn btn-primary btn-sm" onclick="openAddLamixModal()"><i class="fas fa-plus"></i> Add Lamix Connection</button>
        </div>
      </div>

      <div class="card" style="padding:12px 16px;margin-bottom:14px;background:#f8fafc;border:1px solid #cbd5e1;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;font-size:12px;margin-bottom:10px;">
          <div><i class="fas fa-lock" style="color:#0f766e;"></i> <b>Rate Isolation:</b> Lamix API payout sirf <b>Owner</b> buy cost hai. Agents &amp; Clients sirf aapka custom <b>Agent Rate</b> dekhte hain.</div>
          <div><i class="fas fa-object-group" style="color:#2563eb;"></i> <b>Combine Ranges:</b> Same country ki 2–5+ Lamix sub-ranges ko ek hi unified HUMAX range me combine karein.</div>
          <div><i class="fas fa-user-shield" style="color:#dc2626;"></i> <b>Safe Reclaim:</b> Lamix unused number wapas le to sirf Agent/Client pool se withdraw hoga — <b>SMS history &amp; payouts 100% safe</b> rehte hain.</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;border-top:1px solid #e2e8f0;padding-top:8px;font-size:11px;">
          <b>Supported Lamix v1 Endpoints (8/8):</b>
          <span class="badge badge-blue">GET /ranges</span>
          <span class="badge badge-blue">GET /numbers (500/pg)</span>
          <span class="badge badge-blue">GET /cdrs (500/pg)</span>
          <span class="badge badge-blue">GET /messages (500/pg)</span>
          <span class="badge badge-purple">POST /numbers/assign (1000/call)</span>
          <span class="badge badge-purple">POST /numbers/unassign</span>
          <span class="badge badge-green">GET /clients</span>
          <span class="badge badge-green">POST /clients</span>
        </div>
      </div>

      <div class="card" id="lamix-table-card">
        ${buildLamixTableHtml(connections)}
      </div>
    `;

    const lamixPoller = setInterval(async () => {
      const card = document.getElementById('lamix-table-card');
      if (!card || currentPage !== 'lamix-panels') {
        clearInterval(lamixPoller);
        return;
      }
      try {
        const liveRaw = await apiFetch('/api/lamix-connections', { silent: true });
        const liveConns = Array.isArray(liveRaw) ? liveRaw : (liveRaw?.data || []);
        const target = document.getElementById('lamix-table-card');
        if (target && currentPage === 'lamix-panels') {
          target.innerHTML = buildLamixTableHtml(liveConns);
        }
      } catch (_) {}
    }, 5000);
    activePollers.push(lamixPoller);
  } catch (err) {
    console.error('Lamix panels error:', err);
    toast('Failed to load Lamix connections', 'error');
  }
}

function openAddLamixModal() {
  openModal('Add Lamix REST API Connection', `
    <form onsubmit="submitAddLamixConn(event)">
      <p class="fs-12 text-muted" style="margin-bottom:12px;">
        Paste your Lamix Bearer API Token. Idle or paused connections create <b>0% VPS load</b> and respect Lamix's 40 req/min rate limit automatically.
      </p>
      <div class="form-group">
        <label class="form-label">Provider / Panel Name *</label>
        <input id="lamix-add-name" value="Lamix" placeholder="e.g. Lamix Main" required>
      </div>
      <div class="form-group">
        <label class="form-label">Lamix Base URL *</label>
        <input id="lamix-add-url" value="https://panel.lamix.org" placeholder="https://panel.lamix.org" required>
      </div>
      <div class="form-group">
        <label class="form-label">Bearer API Token *</label>
        <input id="lamix-add-token" type="password" placeholder="Paste your $TOKEN from Lamix profile" required autocomplete="off">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">SMS Pull Interval (sec, min 5s)</label>
          <input id="lamix-add-poll" type="number" min="5" max="300" value="10">
        </div>
        <div class="form-group">
          <label class="form-label">Pool Auto-Sync (min, 0 = Manual)</label>
          <input id="lamix-add-sync" type="number" min="0" max="1440" value="15">
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin:10px 0 14px 0;font-size:12.5px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="lamix-add-autosync" checked>
          <span>Auto-import new numbers &amp; restore returned numbers (when Extended API is enabled)</span>
        </label>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="lamix-add-reclaim" checked>
          <span>Safe Reclaim: withdraw reclaimed numbers from Agent &amp; Client pools after 2 consecutive missing syncs (keeps all SMS history)</span>
        </label>
        <div class="form-group" style="margin:2px 0 4px 24px;">
          <label class="form-label" style="font-size:11px;font-weight:700;">When Lamix Reclaims a Number</label>
          <select id="lamix-add-reclaim-action" style="height:30px;font-size:12px;">
            <option value="block" selected>Move to Blocked Numbers (Owner reviews &amp; deletes)</option>
            <option value="remove">Auto-Remove from Pool immediately (keeps SMS &amp; payouts)</option>
          </select>
        </div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="lamix-add-cdrs" checked>
          <span>Use <code>/api/v1/cdrs</code> for 24h backfill when Extended API is active</span>
        </label>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="lamix-add-submit"><i class="fas fa-bolt"></i> Save &amp; Connect</button>
      </div>
    </form>
  `);
}

async function submitAddLamixConn(event) {
  event.preventDefault();
  const payload = {
    panel_name: document.getElementById('lamix-add-name')?.value.trim() || 'Lamix',
    panel_url: document.getElementById('lamix-add-url')?.value.trim() || 'https://panel.lamix.org',
    token: document.getElementById('lamix-add-token')?.value.trim(),
    poll_interval_sec: Math.max(5, parseInt(document.getElementById('lamix-add-poll')?.value, 10) || 10),
    sync_interval_min: Math.max(0, parseInt(document.getElementById('lamix-add-sync')?.value, 10) || 0),
    auto_sync_numbers: Boolean(document.getElementById('lamix-add-autosync')?.checked),
    auto_reclaim_numbers: Boolean(document.getElementById('lamix-add-reclaim')?.checked),
    reclaim_action: document.getElementById('lamix-add-reclaim-action')?.value === 'remove' ? 'remove' : 'block',
    use_cdrs_fallback: Boolean(document.getElementById('lamix-add-cdrs')?.checked)
  };
  if (!payload.token) { toast('Bearer API Token is required', 'error'); return; }
  const btn = document.getElementById('lamix-add-submit');
  if (btn) { btn.disabled = true; btn.textContent = 'Connecting...'; }
  try {
    await apiFetch('/api/lamix-connections', { method: 'POST', body: JSON.stringify(payload) });
    closeModal();
    toast('Lamix connection added! Click "Test" or "Combine Ranges" next.', 'success');
    await renderLamixPanels();
  } catch (err) {
    toast(err?.message || 'Failed to add Lamix connection', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-bolt"></i> Save & Connect'; }
  }
}

function openEditLamixModal(id) {
  const cn = (window._lamixConnsCache || []).find(x => Number(x.id) === Number(id));
  if (!cn) { toast('Lamix connection not found', 'error'); return; }
  openModal(`Edit Lamix — ${escapeHtml(cn.panel_name || '')}`, `
    <form onsubmit="submitEditLamixConn(event, ${Number(cn.id)})">
      <div class="form-group">
        <label class="form-label">Provider / Panel Name *</label>
        <input id="lamix-edit-name" value="${escapeHtml(cn.panel_name || 'Lamix')}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Lamix Base URL *</label>
        <input id="lamix-edit-url" value="${escapeHtml(cn.panel_url || 'https://panel.lamix.org')}" required>
      </div>
      <div class="form-group">
        <label class="form-label">New Bearer API Token (leave blank to keep existing)</label>
        <input id="lamix-edit-token" type="password" placeholder="Keep existing token (${escapeHtml(cn.token_masked || '••••')})" autocomplete="off">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">SMS Pull Interval (sec, min 5s)</label>
          <input id="lamix-edit-poll" type="number" min="5" max="300" value="${Number(cn.poll_interval_sec) || 10}">
        </div>
        <div class="form-group">
          <label class="form-label">Pool Auto-Sync (min, 0 = Manual)</label>
          <input id="lamix-edit-sync" type="number" min="0" max="1440" value="${cn.sync_interval_min != null ? Number(cn.sync_interval_min) : 15}">
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin:10px 0 14px 0;font-size:12.5px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="lamix-edit-autosync" ${cn.auto_sync_numbers !== false ? 'checked' : ''}>
          <span>Auto-import new numbers &amp; restore returned numbers</span>
        </label>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="lamix-edit-reclaim" ${cn.auto_reclaim_numbers !== false ? 'checked' : ''}>
          <span>Auto-Reclaim missing Lamix numbers from Agent &amp; Client pools (2-pass check)</span>
        </label>
        <div class="form-group" style="margin:2px 0 4px 24px;">
          <label class="form-label" style="font-size:11px;font-weight:700;">When Lamix Reclaims a Number</label>
          <select id="lamix-edit-reclaim-action" style="height:30px;font-size:12px;">
            <option value="block" ${String(cn.reclaim_action || 'block').toLowerCase() !== 'remove' ? 'selected' : ''}>Move to Blocked Numbers (Owner reviews &amp; deletes)</option>
            <option value="remove" ${String(cn.reclaim_action || 'block').toLowerCase() === 'remove' ? 'selected' : ''}>Auto-Remove from Pool immediately (keeps SMS &amp; payouts)</option>
          </select>
        </div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="lamix-edit-cdrs" ${cn.use_cdrs_fallback !== false ? 'checked' : ''}>
          <span>Use <code>/api/v1/cdrs</code> for 24h backfill</span>
        </label>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary"><i class="fas fa-check"></i> Save Changes</button>
      </div>
    </form>
  `);
}

async function submitEditLamixConn(event, id) {
  event.preventDefault();
  const tok = document.getElementById('lamix-edit-token')?.value.trim();
  const payload = {
    panel_name: document.getElementById('lamix-edit-name')?.value.trim(),
    panel_url: document.getElementById('lamix-edit-url')?.value.trim(),
    poll_interval_sec: Math.max(5, parseInt(document.getElementById('lamix-edit-poll')?.value, 10) || 10),
    sync_interval_min: Math.max(0, parseInt(document.getElementById('lamix-edit-sync')?.value, 10) || 0),
    auto_sync_numbers: Boolean(document.getElementById('lamix-edit-autosync')?.checked),
    auto_reclaim_numbers: Boolean(document.getElementById('lamix-edit-reclaim')?.checked),
    reclaim_action: document.getElementById('lamix-edit-reclaim-action')?.value === 'remove' ? 'remove' : 'block',
    use_cdrs_fallback: Boolean(document.getElementById('lamix-edit-cdrs')?.checked),
    ...(tok ? { token: tok } : {})
  };
  try {
    await apiFetch(`/api/lamix-connections/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    closeModal();
    toast('Lamix settings saved', 'success');
    await renderLamixPanels();
  } catch (err) {
    toast(err?.message || 'Failed to save Lamix settings', 'error');
  }
}

async function testLamixConnNow(id) {
  toast('Testing Lamix Bearer token & Extended API (/messages + /ranges)...', 'info');
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/test`, { method: 'POST', body: JSON.stringify({}) });
    if (res && res.success) {
      toast(res.message || 'Lamix connection verified!', res.extended_api_enabled ? 'success' : 'warning');
    } else {
      toast(res?.error || 'Lamix connection test failed', 'error');
    }
    await renderLamixPanels();
  } catch (err) {
    toast('Test error: ' + (err?.message || 'failed'), 'error');
  }
}

async function pullLamixSmsNow(id, backfill = false) {
  toast(backfill ? 'Pulling last 24h Lamix SMS / CDRs...' : 'Pulling latest Lamix SMS...', 'info');
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/pull-sms`, {
      method: 'POST',
      body: JSON.stringify({ backfill: Boolean(backfill), use_cdrs: Boolean(backfill) })
    });
    if (res && res.success) {
      toast(`Lamix ${backfill ? '24h Backfill' : 'Pull'}: +${res.pulled || 0} new SMS (fetched ${res.fetched || 0}, dup ${res.dupSkipped || 0})`, 'success');
    } else {
      toast(res?.error || res?.status || 'Lamix SMS pull failed', 'error');
    }
    await renderLamixPanels();
  } catch (err) {
    toast('Pull error: ' + (err?.message || 'failed'), 'error');
  }
}

function openLamixSyncModal(id) {
  const cn = (window._lamixConnsCache || []).find(x => Number(x.id) === Number(id));
  if (!cn) { toast('Lamix connection not found', 'error'); return; }
  const curAction = String(cn.reclaim_action || 'block').toLowerCase() === 'remove' ? 'remove' : 'block';
  openModal(`Sync Lamix Ranges & Numbers — ${escapeHtml(cn.panel_name || '')}`, `
    <div style="font-size:12.5px;color:#334155;line-height:1.5;margin-bottom:14px;">
      This pulls your active ranges &amp; assigned numbers from Lamix (<code>/api/v1/ranges</code> + <code>/api/v1/numbers</code>), routes them into your mapped or combined HUMAX ranges, restores any re-added numbers, checks reclaimed numbers, and builds a live Lamix vs HUMAX comparison report.
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;margin-bottom:14px;font-size:12.5px;">
      <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;">
        <input type="checkbox" id="lamix-sync-autocreate">
        <span><b>Auto-create missing HUMAX ranges</b> (starts Agent Rate at <code>$0</code> so you set Agent payout manually; API cost remains Owner-only)</span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;">
        <input type="checkbox" id="lamix-sync-immediate-reclaim">
        <span><b>Immediate 1-Pass Reclaim:</b> Process numbers missing from Lamix right now (otherwise waits for 2 consecutive sync misses). <i>All SMS logs &amp; earnings always stay saved.</i></span>
      </label>
      <div class="form-group" style="margin:2px 0 0 0;">
        <label class="form-label" style="font-size:11.5px;font-weight:700;">Action for Reclaimed Numbers (this sync)</label>
        <select id="lamix-sync-reclaim-action" style="height:32px;font-size:12px;">
          <option value="block" ${curAction !== 'remove' ? 'selected' : ''}>Move to Blocked Numbers (Owner reviews &amp; deletes)</option>
          <option value="remove" ${curAction === 'remove' ? 'selected' : ''}>Auto-Remove from Pool (SMS &amp; payouts stay saved)</option>
        </select>
      </div>
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-primary" id="lamix-run-sync-btn" onclick="runLamixInventorySync(${Number(id)})"><i class="fas fa-cloud-arrow-down"></i> Run Pool Sync Now</button>
    </div>
  `);
}

function openLamixReportModal(id, overrideReport = null) {
  const cn = (window._lamixConnsCache || []).find(x => Number(x.id) === Number(id));
  const rep = overrideReport || cn?.last_inventory_report || null;
  const titleName = escapeHtml(cn?.panel_name || 'Lamix');
  if (!rep) {
    openModal(`Lamix Live Report — ${titleName}`, `
      <div style="text-align:center;padding:28px;color:#64748b;">
        <i class="fas fa-chart-column" style="font-size:26px;color:#94a3b8;display:block;margin-bottom:8px;"></i>
        <b>No Sync Report Yet</b>
        <div style="font-size:12px;margin-top:4px;">Run <b>Sync Pool</b> once to generate a full Lamix vs HUMAX per-range comparison and reclaim report.</div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Close</button>
        <button type="button" class="btn btn-primary" onclick="openLamixSyncModal(${Number(id)})"><i class="fas fa-cloud-arrow-down"></i> Sync Pool Now</button>
      </div>
    `);
    return;
  }
  const modalEl = document.getElementById('modal');
  if (modalEl) modalEl.classList.add('modal-xl');

  const unmapped = Array.isArray(rep.unmapped_ranges) ? rep.unmapped_ranges : [];
  const watchList = Array.isArray(rep.watch_pending_sample) ? rep.watch_pending_sample : (Array.isArray(cn?.pending_reclaim_watch_sample) ? cn.pending_reclaim_watch_sample : []);
  const cmpRows = Array.isArray(rep.range_comparison) ? rep.range_comparison : [];
  const reclaimedCount = Number(rep.reclaimed || 0);
  const watchCount = Number(rep.watch_pending_count ?? cn?.pending_reclaim_watch_count ?? watchList.length);
  const actionLbl = String(rep.reclaim_action || cn?.reclaim_action || 'block').toLowerCase() === 'remove' ? 'Auto-Remove' : 'Move to Blocked';

  const unmappedHtml = unmapped.length
    ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:10px 12px;margin-bottom:12px;">
        <div style="font-weight:700;color:#92400e;font-size:12px;margin-bottom:6px;"><i class="fas fa-triangle-exclamation"></i> Unmapped Lamix Ranges (${unmapped.length}) — not imported yet</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${unmapped.map(u => `<span class="badge badge-yellow">${escapeHtml(u.name || u.range || 'Unknown')} (${Number(u.count || 0)})</span>`).join('')}
        </div>
      </div>`
    : '';

  const cmpHtml = cmpRows.length
    ? `<div style="overflow-x:auto;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:12px;">
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead style="background:#f8fafc;">
            <tr>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid #e2e8f0;">Lamix Range &rarr; HUMAX Range</th>
              <th style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;">Lamix Live</th>
              <th style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;">HUMAX Active</th>
              <th style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;">Free Pool</th>
              <th style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;">Held</th>
              <th style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;">Blocked</th>
              <th style="text-align:right;padding:8px 10px;border-bottom:1px solid #e2e8f0;">Diff</th>
            </tr>
          </thead>
          <tbody>
            ${cmpRows.map(row => {
              const isMapped = Boolean(row.mapped_range_id);
              const diffVal = row.diff === null || row.diff === undefined ? null : Number(row.diff);
              const diffColor = !isMapped ? '#64748b' : (diffVal === 0 ? '#059669' : (diffVal > 0 ? '#b45309' : '#2563eb'));
              const diffTxt = !isMapped ? 'Unmapped' : (diffVal === 0 ? '0 (Matched)' : (diffVal > 0 ? `+${diffVal} extra` : `${diffVal} missing`));
              const lamixLabel = escapeHtml(row.lamix_name || row.range_name || 'Lamix Range');
              const humexLabel = isMapped ? `<span style="color:#0f766e;">&rarr; ${escapeHtml(row.mapped_range_name || ('Range #' + row.mapped_range_id))}</span>` : `<span style="color:#b45309;font-size:11px;">(Not mapped)</span>`;
              return `<tr>
                <td style="padding:7px 10px;border-bottom:1px solid #f1f5f9;font-weight:700;">${lamixLabel} <div style="font-weight:600;font-size:11px;">${humexLabel}</div></td>
                <td style="padding:7px 10px;border-bottom:1px solid #f1f5f9;text-align:right;" class="monospace">${Number(row.lamix_numbers || 0).toLocaleString()}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #f1f5f9;text-align:right;" class="monospace">${isMapped ? Number(row.humex_active || 0).toLocaleString() : '—'}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #f1f5f9;text-align:right;" class="monospace">${isMapped ? Number(row.humex_free || 0).toLocaleString() : '—'}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #f1f5f9;text-align:right;" class="monospace">${isMapped ? Number(row.humex_held || 0).toLocaleString() : '—'}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #f1f5f9;text-align:right;color:#dc2626;" class="monospace">${isMapped ? Number(row.humex_blocked || 0).toLocaleString() : '—'}</td>
                <td style="padding:7px 10px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;color:${diffColor};" class="monospace">${diffTxt}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`
    : `<div style="font-size:12px;color:#64748b;margin-bottom:12px;">No mapped range comparison rows available in last report.</div>`;

  const watchHtml = watchList.length
    ? `<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:10px 12px;margin-bottom:12px;">
        <div style="font-weight:700;color:#991b1b;font-size:12px;margin-bottom:6px;"><i class="fas fa-eye"></i> Watch List — Missing on 1st Sync (${watchCount})</div>
        <div style="font-size:11px;color:#7f1d1d;margin-bottom:6px;">These numbers will be ${actionLbl === 'Auto-Remove' ? 'removed from pool' : 'moved to Blocked Numbers'} if missing on the next sync pass:</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;max-height:110px;overflow-y:auto;">
          ${watchList.slice(0, 30).map(w => {
            const num = typeof w === 'string' ? w : (w.number || w.digits || '');
            const rnm = typeof w === 'object' && w?.range_name ? ` (${escapeHtml(w.range_name)})` : '';
            return `<span class="badge badge-red monospace" style="font-size:10.5px;">${escapeHtml(String(num))}${rnm}</span>`;
          }).join('')}
        </div>
      </div>`
    : '';

  openModal(`Lamix Live Sync Report — ${titleName}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-bottom:12px;">
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:8px 10px;"><div style="font-size:10.5px;color:#166534;">Added</div><div style="font-size:18px;font-weight:800;color:#15803d;">+${Number(rep.imported || 0).toLocaleString()}</div></div>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:8px 10px;"><div style="font-size:10.5px;color:#1e40af;">Restored</div><div style="font-size:18px;font-weight:800;color:#1d4ed8;">${Number(rep.restored || 0).toLocaleString()}</div></div>
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;"><div style="font-size:10.5px;color:#475569;">Duplicates Skipped</div><div style="font-size:18px;font-weight:800;color:#334155;">${Number(rep.duplicates_skipped || 0).toLocaleString()}</div></div>
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;"><div style="font-size:10.5px;color:#991b1b;">Lamix Blocked</div><div style="font-size:18px;font-weight:800;color:#dc2626;">${Number(rep.lamix_blocked || 0).toLocaleString()}</div></div>
      <div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;padding:8px 10px;"><div style="font-size:10.5px;color:#9f1239;">Reclaimed (${escapeHtml(actionLbl)})</div><div style="font-size:18px;font-weight:800;color:#be123c;">${reclaimedCount.toLocaleString()}</div></div>
    </div>
    <div style="font-size:11.5px;color:#64748b;margin-bottom:10px;">
      Synced at: <b>${rep.synced_at ? escapeHtml(fmtShort(rep.synced_at)) : '—'}</b> · Mode: <b>${escapeHtml(actionLbl)}</b> · Lamix Total Live: <b>${Number(rep.numbers_fetched || 0).toLocaleString()}</b>
    </div>
    ${unmappedHtml}
    ${cmpHtml}
    ${watchHtml}
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Close</button>
      <button type="button" class="btn btn-primary" onclick="openLamixSyncModal(${Number(id)})"><i class="fas fa-rotate"></i> Sync Again</button>
    </div>
  `);
}

async function runLamixInventorySync(id) {
  const autoCreate = Boolean(document.getElementById('lamix-sync-autocreate')?.checked);
  const immediateReclaim = Boolean(document.getElementById('lamix-sync-immediate-reclaim')?.checked);
  const reclaimAction = document.getElementById('lamix-sync-reclaim-action')?.value === 'remove' ? 'remove' : 'block';
  const btn = document.getElementById('lamix-run-sync-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Syncing with Lamix...'; }
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/sync-inventory`, {
      method: 'POST',
      body: JSON.stringify({
        auto_create_unmapped: autoCreate,
        immediate_reclaim: immediateReclaim,
        reclaim_action: reclaimAction,
        sync_mapping_to_existing: true
      })
    });
    if (res && res.success) {
      toast(`Sync OK: +${res.imported || 0} added, ${res.restored || 0} restored, ${res.lamix_blocked || 0} Lamix-blocked, ${Number(res.reclaimed || 0)} ${reclaimAction === 'remove' ? 'removed' : 'reclaimed'}`, 'success');
      await renderLamixPanels();
      openLamixReportModal(id, {
        synced_at: new Date().toISOString(),
        reclaim_action: reclaimAction,
        numbers_fetched: res.numbers_fetched ?? 0,
        imported: res.imported || 0,
        restored: res.restored || 0,
        duplicates_skipped: res.duplicates_skipped || 0,
        lamix_blocked: res.lamix_blocked || 0,
        reclaimed: res.reclaimed || 0,
        removed: res.removed || 0,
        watch_pending_count: res.watch_pending_count || 0,
        watch_pending_sample: res.watch_pending_sample || [],
        unmapped_ranges: res.unmapped_ranges || [],
        range_comparison: res.range_comparison || []
      });
    } else {
      toast(res?.status || res?.error || 'Extended API not available on this Lamix account', 'warning');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-cloud-arrow-down"></i> Run Pool Sync Now'; }
    }
  } catch (err) {
    toast('Sync error: ' + (err?.message || 'failed'), 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-cloud-arrow-down"></i> Run Pool Sync Now'; }
  }
}

window._lamixCombineState = { connId: null, conn: null, humexRanges: [] };

async function openLamixCombineModal(id) {
  try {
    const [connsRes, rangesRes] = await Promise.all([
      apiFetch('/api/lamix-connections'),
      apiFetch('/api/numbers/sms-ranges')
    ]);
    const conns = Array.isArray(connsRes) ? connsRes : (connsRes?.data || []);
    const conn = conns.find(c => Number(c.id) === Number(id));
    if (!conn) { toast('Lamix connection not found', 'error'); return; }
    const humexRanges = Array.isArray(rangesRes) ? rangesRes : (rangesRes?.data || []);
    window._lamixCombineState = { connId: Number(id), conn, humexRanges };

    const modalEl = document.getElementById('modal');
    if (modalEl) modalEl.classList.add('modal-xl');

    const cached = Array.isArray(conn.cached_lamix_ranges) ? conn.cached_lamix_ranges : [];
    const mappings = conn.range_mappings || {};
    const humexById = new Map(humexRanges.map(r => [Number(r.id), r]));

    const lamixRowsHtml = cached.length
      ? cached.map((lr, idx) => {
          const mapKey = lr.id || `name:${String(lr.name || '').toLowerCase()}`;
          const mappedTid = mappings[mapKey] ?? (lr.name ? mappings[`name:${String(lr.name).toLowerCase()}`] : null);
          const mappedRng = mappedTid ? humexById.get(Number(mappedTid)) : null;
          const ownerUsd = Number(lr.owner_payout_usd || 0);
          return `
            <tr class="lamix-comb-row" data-name="${escapeHtml(String(lr.name || '').toLowerCase())}" data-mapped="${mappedRng ? '1' : '0'}">
              <td><input type="checkbox" class="lamix-comb-chk" value="${escapeHtml(mapKey)}" data-prefix="${escapeHtml(lr.prefix || '')}" data-cost="${ownerUsd}" onchange="zyLamixOnCombSelectionChange()"></td>
              <td>
                <b>${escapeHtml(lr.name || 'Unnamed')}</b>
                <div class="fs-11 text-muted">Prefix: <code>${escapeHtml(lr.prefix || '—')}</code> · ${lr.active === false ? '<span style="color:#dc2626;">Inactive</span>' : '<span style="color:#16a34a;">Active</span>'}</div>
              </td>
              <td class="monospace">${Number(lr.numbers || 0).toLocaleString()}</td>
              <td class="monospace" style="color:#0f766e;font-weight:700;">$${ownerUsd.toFixed(4)} <span class="fs-10 text-muted">(Owner)</span></td>
              <td>${mappedRng ? `<span class="badge badge-blue">${escapeHtml(mappedRng.range_name || mappedRng.name)}</span>` : `<span class="badge badge-gray">Unmapped</span>`}</td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="5" style="text-align:center;padding:24px;color:#64748b;">No cached Lamix ranges yet. Click <b>"Fetch Ranges from Lamix"</b> below first (requires Extended API enabled).</td></tr>`;

    const existingRangeOpts = humexRanges.map(r => {
      const rName = r.range_name || r.name || `Range #${r.id}`;
      const agRate = Number(r.payout ?? r.rate ?? 0);
      return `<option value="${Number(r.id)}">${escapeHtml(rName)} (${escapeHtml(r.country || '—')} · Agent Rate $${agRate.toFixed(4)})</option>`;
    }).join('');

    openModal(`Combine & Map Lamix Ranges — ${escapeHtml(conn.panel_name || '')}`, `
      <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:14px;align-items:start;">
        <!-- Left: Lamix Sub-Ranges List -->
        <div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
          <div style="background:#f8fafc;padding:10px 12px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div>
              <b style="font-size:13px;">Lamix Ranges (${cached.length})</b>
              <div class="fs-11 text-muted">Check 1, 2, 3, 4, 5+ ranges to combine into 1 HUMAX range</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="zyLamixRefreshRangesInModal(${Number(id)})"><i class="fas fa-rotate"></i> Fetch Ranges</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="zyLamixSelectUnmappedComb()">Select Unmapped</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="zyLamixClearComb()">Clear</button>
            </div>
          </div>
          <div style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">
            <input type="text" id="lamix-comb-search" class="form-control" placeholder="Search Lamix range name..." oninput="zyLamixFilterCombRows()" style="height:30px;font-size:12px;">
          </div>
          <div style="max-height:360px;overflow:auto;">
            <table class="table" style="margin:0;font-size:12px;">
              <thead><tr><th style="width:30px;"></th><th>Lamix Range</th><th>Nums</th><th>API Rate (Owner)</th><th>Mapped To</th></tr></thead>
              <tbody>${lamixRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <!-- Right: Target Unified HUMAX Range Form -->
        <form onsubmit="submitLamixCombineRanges(event, ${Number(id)})" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <b style="font-size:13.5px;color:#1e293b;"><i class="fas fa-object-group" style="color:#2563eb;"></i> Unified HUMAX Target Range</b>
            <span id="lamix-comb-sel-badge" class="badge badge-blue">0 selected</span>
          </div>

          <div id="lamix-comb-owner-rate-box" style="background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;border-radius:6px;padding:8px 10px;font-size:11.5px;margin-bottom:12px;">
            <i class="fas fa-lock"></i> Selected Owner API Rate: <b id="lamix-comb-owner-cost-val">—</b> · Agents/Clients will ONLY see your custom Agent Rate below.
          </div>

          <div style="display:flex;gap:8px;margin-bottom:12px;">
            <label style="flex:1;display:flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;padding:7px 9px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:700;">
              <input type="radio" name="lamix_comb_mode" value="create" checked onchange="zyLamixToggleCombMode()"> Create 1 New Range
            </label>
            <label style="flex:1;display:flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;padding:7px 9px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:700;">
              <input type="radio" name="lamix_comb_mode" value="existing" onchange="zyLamixToggleCombMode()"> Existing Range
            </label>
          </div>

          <div id="lamix-comb-existing-box" style="display:none;margin-bottom:12px;">
            <div class="form-group">
              <label class="form-label">Select Target HUMAX Range *</label>
              <select id="lamix-comb-target" style="width:100%;">
                <option value="">-- Choose Existing Range --</option>
                ${existingRangeOpts}
              </select>
            </div>
          </div>

          <div id="lamix-comb-create-box">
            <div class="form-group" style="margin-bottom:8px;">
              <label class="form-label">Combined HUMAX Range Name *</label>
              <input id="lamix-comb-new-name" placeholder="e.g. Pakistan_All_Combined">
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Country</label>
                <input id="lamix-comb-new-country" placeholder="e.g. Pakistan">
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Provider Name</label>
                <input id="lamix-comb-new-provider" value="${escapeHtml(conn.panel_name || 'Lamix')}">
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Prefix (auto or custom)</label>
                <input id="lamix-comb-new-prefix" placeholder="e.g. 923">
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Owner's Custom Agent Rate ($) *</label>
                <input id="lamix-comb-new-payout" type="number" step="0.0001" min="0" value="0.0100" required>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Payterm</label>
                <select id="lamix-comb-new-payterm">
                  <option value="Weekly" selected>Weekly (7/3)</option>
                  <option value="Monthly30_5">Monthly (30/5)</option>
                </select>
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Max OTP / Day</label>
                <input id="lamix-comb-new-otplimit" type="number" min="0" value="0">
              </div>
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Auto-Block</label>
                <div style="font-size:11px;color:#64748b;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 8px;">Time-based disabled</div>
              </div>
            </div>
          </div>

          <label style="display:flex;align-items:center;gap:8px;font-size:12px;margin:8px 0 12px 0;cursor:pointer;">
            <input type="checkbox" id="lamix-comb-apply-existing" checked>
            <span>Move already-imported numbers &amp; route live SMS into this single range</span>
          </label>

          <div class="form-actions" style="margin-top:6px;">
            <button type="button" class="btn btn-outline" onclick="closeModal()">Close</button>
            <button type="submit" class="btn btn-primary" id="lamix-comb-submit-btn"><i class="fas fa-check"></i> Combine &amp; Map Selected</button>
          </div>
        </form>
      </div>
    `);
    zyLamixToggleCombMode();
  } catch (err) {
    toast('Failed to open Combine Ranges: ' + (err?.message || 'error'), 'error');
  }
}

function zyLamixToggleCombMode() {
  const mode = document.querySelector('input[name="lamix_comb_mode"]:checked')?.value || 'create';
  const createBox = document.getElementById('lamix-comb-create-box');
  const existBox = document.getElementById('lamix-comb-existing-box');
  if (createBox) createBox.style.display = mode === 'create' ? '' : 'none';
  if (existBox) existBox.style.display = mode === 'existing' ? '' : 'none';
}

function zyLamixFilterCombRows() {
  const q = (document.getElementById('lamix-comb-search')?.value || '').trim().toLowerCase();
  document.querySelectorAll('.lamix-comb-row').forEach(row => {
    const nm = row.getAttribute('data-name') || '';
    row.style.display = !q || nm.includes(q) ? '' : 'none';
  });
}

function zyLamixSelectUnmappedComb() {
  document.querySelectorAll('.lamix-comb-row').forEach(row => {
    if (row.style.display === 'none') return;
    const chk = row.querySelector('.lamix-comb-chk');
    if (chk && row.getAttribute('data-mapped') === '0') chk.checked = true;
  });
  zyLamixOnCombSelectionChange();
}

function zyLamixClearComb() {
  document.querySelectorAll('.lamix-comb-chk').forEach(chk => { chk.checked = false; });
  zyLamixOnCombSelectionChange();
}

function zyLamixOnCombSelectionChange() {
  const chks = Array.from(document.querySelectorAll('.lamix-comb-chk:checked'));
  const badgeEl = document.getElementById('lamix-comb-sel-badge');
  if (badgeEl) badgeEl.textContent = `${chks.length} selected`;
  const costs = chks.map(c => Number(c.getAttribute('data-cost') || 0)).filter(v => v > 0);
  const costEl = document.getElementById('lamix-comb-owner-cost-val');
  if (costEl) {
    costEl.textContent = costs.length ? `$${Math.min(...costs).toFixed(4)} – $${Math.max(...costs).toFixed(4)}` : '—';
  }
  const pfxEl = document.getElementById('lamix-comb-new-prefix');
  if (pfxEl && !pfxEl.value.trim() && chks.length) {
    const firstPfx = chks.map(c => c.getAttribute('data-prefix') || '').find(Boolean);
    if (firstPfx) pfxEl.value = firstPfx;
  }
}

async function zyLamixRefreshRangesInModal(id) {
  toast('Fetching latest ranges from Lamix...', 'info');
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/test`, { method: 'POST', body: JSON.stringify({}) });
    if (res && res.extended_api_enabled) {
      await openLamixCombineModal(id);
      toast(`Loaded ${res.ranges_count || 0} Lamix ranges`, 'success');
    } else {
      toast(res?.message || res?.error || 'Extended API is not enabled on this Lamix account yet', 'warning');
    }
  } catch (err) {
    toast('Failed to fetch Lamix ranges: ' + (err?.message || 'error'), 'error');
  }
}

async function submitLamixCombineRanges(event, id) {
  event.preventDefault();
  const keys = Array.from(document.querySelectorAll('.lamix-comb-chk:checked')).map(c => c.value).filter(Boolean);
  if (!keys.length) { toast('Please check at least 1 Lamix range on the left first', 'warning'); return; }

  const mode = document.querySelector('input[name="lamix_comb_mode"]:checked')?.value || 'create';
  const applyExisting = Boolean(document.getElementById('lamix-comb-apply-existing')?.checked);
  const payload = {
    lamix_range_keys: keys,
    mode,
    apply_to_existing_numbers: applyExisting
  };

  if (mode === 'existing') {
    const tid = Number(document.getElementById('lamix-comb-target')?.value || 0);
    if (!tid) { toast('Select a target HUMAX range', 'warning'); return; }
    payload.target_range_id = tid;
  } else {
    const rName = document.getElementById('lamix-comb-new-name')?.value.trim();
    if (!rName) { toast('Enter a Combined HUMAX Range Name', 'warning'); return; }
    const pt = document.getElementById('lamix-comb-new-payterm')?.value || 'Weekly';
    const agentRate = Math.max(0, Number(document.getElementById('lamix-comb-new-payout')?.value || 0) || 0);
    payload.new_range = {
      range_name: rName,
      country: document.getElementById('lamix-comb-new-country')?.value.trim() || '',
      provider: document.getElementById('lamix-comb-new-provider')?.value.trim() || 'Lamix',
      prefix: document.getElementById('lamix-comb-new-prefix')?.value.trim() || '',
      payout: agentRate,
      payterm: pt,
      payterms: { [pt]: agentRate },
      otp_limit: parseInt(document.getElementById('lamix-comb-new-otplimit')?.value || '0', 10) || 0,
      inactivity_days: 0
    };
  }

  const btn = document.getElementById('lamix-comb-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/combine-ranges`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.success) {
      toast(`Combined ${res.mapped_count} Lamix range(s) into "${res.target_range?.range_name || 'Target'}" (moved ${res.moved_numbers || 0} numbers)`, 'success');
      await openLamixCombineModal(id);
      await renderLamixPanels();
    } else {
      toast(res?.error || 'Could not combine ranges', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Combine ranges failed', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Combine & Map Selected'; }
  }
}

async function toggleLamixConn(id, active) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      await apiFetch(`/api/lamix-connections/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) });
      toast(active ? 'Lamix connection resumed' : 'Lamix connection paused (0% idle load)', 'info');
      await (ui ? ui.preserveScroll(() => renderLamixPanels()) : renderLamixPanels());
    } catch (err) {
      toast('Failed to update Lamix connection', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `lamix-conn-${id}`, silentError: true });
  return run();
}

async function deleteLamixConn(id, name) {
  window.openProtectedConnDeleteModal({
    title: 'Protected Remove: Lamix Connection',
    label: name || `Lamix Connection #${id}`,
    endpoint: `/api/lamix-connections/${id}`,
    onDone: async () => {
      toast('Lamix connection permanently removed.', 'warning');
      await renderLamixPanels();
    }
  });
}

async function openLamixClientsAssignModal(id) {
  const cn = (window._lamixConnsCache || []).find(x => Number(x.id) === Number(id));
  if (!cn) { toast('Lamix connection not found', 'error'); return; }

  const modalEl = document.getElementById('modal');
  if (modalEl) modalEl.classList.add('modal-xl');

  const cachedClients = Array.isArray(cn.cached_lamix_clients) ? cn.cached_lamix_clients : [];
  const renderClientsOpts = (list) => (list || []).map(cl =>
    `<option value="${escapeHtml(cl.id)}">${escapeHtml(cl.name || cl.username || cl.id)} (${Number(cl.numbers || 0)} nums · ${escapeHtml(cl.status || 'active')})</option>`
  ).join('');

  const renderClientsTable = (list) => {
    if (!list || !list.length) {
      return `<tr><td colspan="4" style="text-align:center;padding:18px;color:#64748b;">Click <b>"Load Clients"</b> to fetch from <code>GET /api/v1/clients</code> (requires Clients permission on Lamix).</td></tr>`;
    }
    return list.map(cl => `
      <tr>
        <td class="monospace fs-11">${escapeHtml(cl.id || '—')}</td>
        <td><b>${escapeHtml(cl.name || '—')}</b><div class="fs-11 text-muted">${escapeHtml(cl.username || '')}</div></td>
        <td class="monospace">${Number(cl.numbers || 0).toLocaleString()}</td>
        <td>${statusBadge(String(cl.status || 'active').toLowerCase())}</td>
      </tr>
    `).join('');
  };

  openModal(`Lamix Clients &amp; Number Assign/Unassign — ${escapeHtml(cn.panel_name || '')}`, `
    <div style="display:grid;grid-template-columns:1fr 1.15fr;gap:14px;align-items:start;">
      <!-- Left: GET /clients + POST /clients -->
      <div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
        <div style="background:#f8fafc;padding:10px 12px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <b style="font-size:13px;"><i class="fas fa-users" style="color:#0284c7;"></i> Lamix Sub-Clients</b>
            <div class="fs-11 text-muted"><code>GET</code> &amp; <code>POST /api/v1/clients</code></div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="lamix-cl-refresh-btn" onclick="zyLamixRefreshClients(${Number(id)})"><i class="fas fa-rotate"></i> Load Clients</button>
        </div>
        <div style="max-height:220px;overflow:auto;">
          <table class="table" style="margin:0;font-size:12px;">
            <thead><tr><th>ID</th><th>Client</th><th>Nums</th><th>Status</th></tr></thead>
            <tbody id="lamix-cl-tbody">${renderClientsTable(cachedClients)}</tbody>
          </table>
        </div>
        <form onsubmit="submitCreateLamixClient(event, ${Number(id)})" style="padding:12px;background:#f8fafc;border-top:1px solid #e2e8f0;">
          <div style="font-weight:700;font-size:12px;margin-bottom:8px;">Create Lamix Client (<code>POST /api/v1/clients</code>)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input id="lamix-newcl-name" placeholder="Client Name *" required style="height:32px;font-size:12px;">
            <input id="lamix-newcl-user" placeholder="Username (optional)" style="height:32px;font-size:12px;">
          </div>
          <div style="display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:8px;">
            <input id="lamix-newcl-pass" type="password" placeholder="Password (optional)" autocomplete="new-password" style="height:32px;font-size:12px;">
            <button type="submit" class="btn btn-primary btn-sm" id="lamix-newcl-btn"><i class="fas fa-user-plus"></i> Create</button>
          </div>
        </form>
      </div>

      <!-- Right: POST /numbers/assign & POST /numbers/unassign -->
      <div style="border:1px solid #cbd5e1;border-radius:8px;padding:14px;background:#f8fafc;">
        <div style="font-weight:700;font-size:13px;margin-bottom:4px;"><i class="fas fa-right-left" style="color:#7c3aed;"></i> Assign / Unassign Numbers on Lamix</div>
        <div class="fs-11 text-muted" style="margin-bottom:10px;">Supports up to 1,000+ numbers/call (auto-batched). Always sends <code>clientPayoutRate</code> (default <code>0</code>).</div>

        <div class="form-group" style="margin-bottom:8px;">
          <label class="form-label">Target Lamix Client (for Assign)</label>
          <select id="lamix-assign-client-sel" style="width:100%;height:34px;font-size:12px;" onchange="const inp=document.getElementById('lamix-assign-client-id');if(inp&&this.value)inp.value=this.value;">
            <option value="">-- Select Loaded Client or Enter ID Below --</option>
            ${renderClientsOpts(cachedClients)}
          </select>
          <input id="lamix-assign-client-id" placeholder="Or paste Lamix Client ID directly..." style="margin-top:6px;height:32px;font-size:12px;">
        </div>

        <div class="form-group" style="margin-bottom:8px;">
          <label class="form-label"><code>clientPayoutRate</code> (Required by Lamix, 0 = earn nothing)</label>
          <input id="lamix-assign-rate" type="number" step="0.0001" min="0" value="0" style="height:32px;font-size:12px;">
        </div>

        <div class="form-group" style="margin-bottom:10px;">
          <label class="form-label">Numbers List (1 per line or comma-separated)</label>
          <textarea id="lamix-assign-numbers" rows="5" placeholder="+923001112201&#10;+923001112202" style="width:100%;font-family:monospace;font-size:12px;"></textarea>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
          <button type="button" class="btn btn-outline" onclick="closeModal()">Close</button>
          <button type="button" class="btn btn-warning btn-sm" id="lamix-unassign-btn" onclick="submitLamixRemoteUnassign(${Number(id)})"><i class="fas fa-arrow-rotate-left"></i> Take Back (Unassign)</button>
          <button type="button" class="btn btn-primary btn-sm" id="lamix-assign-btn" onclick="submitLamixRemoteAssign(${Number(id)})"><i class="fas fa-share"></i> Assign on Lamix</button>
        </div>
      </div>
    </div>
  `);

  zyLamixRefreshClients(id, true);
}

async function zyLamixRefreshClients(id, silent = false) {
  const btn = document.getElementById('lamix-cl-refresh-btn');
  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/clients`);
    const list = Array.isArray(res?.clients) ? res.clients : [];
    const tbody = document.getElementById('lamix-cl-tbody');
    if (tbody) {
      tbody.innerHTML = list.length
        ? list.map(cl => `
            <tr>
              <td class="monospace fs-11">${escapeHtml(cl.id || '—')}</td>
              <td><b>${escapeHtml(cl.name || '—')}</b><div class="fs-11 text-muted">${escapeHtml(cl.username || '')}</div></td>
              <td class="monospace">${Number(cl.numbers || 0).toLocaleString()}</td>
              <td>${statusBadge(String(cl.status || 'active').toLowerCase())}</td>
            </tr>
          `).join('')
        : `<tr><td colspan="4" style="text-align:center;padding:16px;color:#64748b;">${escapeHtml(res?.error || 'No clients found on this Lamix account')}</td></tr>`;
    }
    const sel = document.getElementById('lamix-assign-client-sel');
    if (sel && list.length) {
      sel.innerHTML = '<option value="">-- Select Loaded Client --</option>' + list.map(cl =>
        `<option value="${escapeHtml(cl.id)}">${escapeHtml(cl.name || cl.username || cl.id)} (${Number(cl.numbers || 0)} nums · ${escapeHtml(cl.status || 'active')})</option>`
      ).join('');
    }
    if (!silent) {
      toast(res?.success ? `Loaded ${list.length} Lamix client(s)` : (res?.error || 'Clients permission disabled on Lamix'), res?.success ? 'success' : 'warning');
    }
  } catch (err) {
    if (!silent) toast('Clients fetch failed: ' + (err?.message || 'error'), 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function submitCreateLamixClient(event, id) {
  event.preventDefault();
  const name = document.getElementById('lamix-newcl-name')?.value.trim();
  const username = document.getElementById('lamix-newcl-user')?.value.trim();
  const password = document.getElementById('lamix-newcl-pass')?.value.trim();
  if (!name && !username) { toast('Enter client name', 'warning'); return; }
  const btn = document.getElementById('lamix-newcl-btn');
  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/clients`, {
      method: 'POST',
      body: JSON.stringify({ name, username, password })
    });
    if (res && res.success) {
      toast(`Lamix client "${name || username}" created!`, 'success');
      if (document.getElementById('lamix-newcl-name')) document.getElementById('lamix-newcl-name').value = '';
      if (document.getElementById('lamix-newcl-user')) document.getElementById('lamix-newcl-user').value = '';
      if (document.getElementById('lamix-newcl-pass')) document.getElementById('lamix-newcl-pass').value = '';
      await zyLamixRefreshClients(id, true);
    } else {
      toast(res?.error || 'Could not create Lamix client (check 403 permission)', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Create client failed', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function submitLamixRemoteAssign(id) {
  const clientId = (document.getElementById('lamix-assign-client-id')?.value || document.getElementById('lamix-assign-client-sel')?.value || '').trim();
  const clientPayoutRate = Math.max(0, Number(document.getElementById('lamix-assign-rate')?.value || 0) || 0);
  const numbers = document.getElementById('lamix-assign-numbers')?.value || '';
  if (!clientId) { toast('Select or paste Target Lamix Client ID', 'warning'); return; }
  if (!numbers.trim()) { toast('Paste at least 1 number to assign', 'warning'); return; }
  const btn = document.getElementById('lamix-assign-btn');
  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/numbers/assign`, {
      method: 'POST',
      body: JSON.stringify({ clientId, numbers, clientPayoutRate })
    });
    if (res && res.success) {
      toast(`Assigned ${res.assigned || res.total_sent} number(s) (reassigned/moved: ${res.reassigned || 0})`, 'success');
      await zyLamixRefreshClients(id, true);
    } else {
      toast(res?.error || 'Lamix assign failed', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Assign failed', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function submitLamixRemoteUnassign(id) {
  const clientId = (document.getElementById('lamix-assign-client-id')?.value || document.getElementById('lamix-assign-client-sel')?.value || '').trim();
  const numbers = document.getElementById('lamix-assign-numbers')?.value || '';
  if (!numbers.trim()) { toast('Paste at least 1 number to take back (unassign)', 'warning'); return; }
  const btn = document.getElementById('lamix-unassign-btn');
  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch(`/api/lamix-connections/${id}/numbers/unassign`, {
      method: 'POST',
      body: JSON.stringify({ ...(clientId ? { clientId } : {}), numbers })
    });
    if (res && res.success) {
      toast(`Unassigned ${res.unassigned || res.total_sent} number(s) back from client on Lamix`, 'success');
      await zyLamixRefreshClients(id, true);
    } else {
      toast(res?.error || 'Lamix unassign failed', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Unassign failed', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ════════════════════════════════════════════════════════════════════
//  UNIFIED LAMIX RANGES ADD & CROSS-API COMBINE STUDIO
// ════════════════════════════════════════════════════════════════════
window._zyLamixStudio = window._zyLamixStudio || {
  connId: null,
  filter: 'all',
  search: '',
  actionMode: 'combine_new',
  selectedKeys: new Set()
};

function zyLamixResolveRangeStatus(conn, lr, humexById) {
  const mappings = (conn && conn.range_mappings && typeof conn.range_mappings === 'object') ? conn.range_mappings : {};
  const skippedSet = new Set(Array.isArray(conn?.skipped_ranges) ? conn.skipped_ranges.map(x => String(x || '').trim().toLowerCase()) : []);
  const unboundSet = new Set(Array.isArray(conn?.unbound_ranges) ? conn.unbound_ranges.map(x => String(x || '').trim().toLowerCase()) : []);
  const lrId = String(lr?.id || '').trim();
  const lrName = String(lr?.name || '').trim();
  const key = lrId || (lrName ? `name:${lrName.toLowerCase()}` : '');
  const nameKey = lrName ? `name:${lrName.toLowerCase()}` : '';

  const mappedId = (lrId && mappings[lrId]) ? Number(mappings[lrId]) : ((nameKey && mappings[nameKey]) ? Number(mappings[nameKey]) : 0);
  const mappedRng = mappedId ? (humexById.get(mappedId) || null) : null;
  const isSkipped = Boolean((lrId && skippedSet.has(lrId.toLowerCase())) || (nameKey && skippedSet.has(nameKey)));
  const isUnbound = Boolean(!mappedRng && ((lrId && unboundSet.has(lrId.toLowerCase())) || (nameKey && unboundSet.has(nameKey))));

  let state = 'new';
  if (mappedRng) state = 'mapped';
  else if (isSkipped) state = 'skipped';

  return { key, lrId, lrName, nameKey, mappedId, mappedRng, isSkipped, isUnbound, state };
}

function zyLamixGetEffectiveCachedRanges(conn, humexRanges) {
  const base = Array.isArray(conn?.cached_lamix_ranges) ? conn.cached_lamix_ranges : [];
  const humexById = new Map((Array.isArray(humexRanges) ? humexRanges : []).filter(Boolean).map(r => [Number(r.id), r]));
  const connId = Number(conn?.id || 0);
  const seenIds = new Set();
  const seenNames = new Set();
  const out = [];

  for (const lr of base) {
    if (!lr) continue;
    const lid = String(lr.id || '').trim().toLowerCase();
    const lname = String(lr.name || '').trim().toLowerCase();
    if (lid) seenIds.add(lid);
    if (lname) seenNames.add(lname);
    out.push(lr);
  }

  const pushMissing = (rawKey, srcObj, boundId) => {
    const k = String(rawKey || '').trim();
    if (!k) return;
    const isNameKey = k.toLowerCase().startsWith('name:');
    const cid = srcObj?.id != null ? String(srcObj.id).trim() : (isNameKey ? '' : k);
    const cname = srcObj?.name != null ? String(srcObj.name).trim() : (isNameKey ? k.slice(5).trim() : k);
    const cidLow = cid.toLowerCase();
    const cnameLow = cname.toLowerCase();
    if ((cidLow && seenIds.has(cidLow)) || (cnameLow && seenNames.has(cnameLow))) return;
    if (cidLow) seenIds.add(cidLow);
    if (cnameLow) seenNames.add(cnameLow);
    const boundRng = boundId ? humexById.get(Number(boundId)) : null;
    out.push({
      id: cid,
      name: cname,
      prefix: String(srcObj?.prefix || boundRng?.prefix || ''),
      currency: String(boundRng?.currency || 'USD'),
      active: false,
      numbers: 0,
      unassignedNumbers: 0,
      owner_payout_usd: 0,
      rates: [],
      upstream_missing: true,
      bound_range_id: boundRng ? Number(boundRng.id) : (boundId ? Number(boundId) : null),
      bound_range_name: boundRng ? String(boundRng.range_name || boundRng.name || '') : ''
    });
  };

  for (const r of (Array.isArray(humexRanges) ? humexRanges : [])) {
    if (!r || !Array.isArray(r.lamix_source_ranges)) continue;
    for (const s of r.lamix_source_ranges) {
      if (!s) continue;
      const sCid = s.conn_id != null ? Number(s.conn_id) : (r.lamix_conn_id != null ? Number(r.lamix_conn_id) : 0);
      if (connId && sCid !== connId) continue;
      const sk = s.id ? String(s.id) : (s.name ? `name:${String(s.name).toLowerCase()}` : '');
      pushMissing(sk, s, r.id);
    }
  }
  const mappings = (conn && conn.range_mappings && typeof conn.range_mappings === 'object') ? conn.range_mappings : {};
  for (const [mKey, mRid] of Object.entries(mappings)) {
    const rid = Number(mRid || 0);
    if (rid && humexById.has(rid)) pushMissing(mKey, null, rid);
  }
  return out;
}

async function renderLamixRanges(preferredConnId = null) {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  try {
    const [rawConns, rawRanges] = await Promise.all([
      apiFetch('/api/lamix-connections').catch(() => []),
      apiFetch('/api/numbers/sms-ranges').catch(() => [])
    ]);
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;

    const conns = Array.isArray(rawConns) ? rawConns : (rawConns?.data || []);
    const humexRanges = Array.isArray(rawRanges) ? rawRanges : [];
    const st = window._zyLamixStudio;
    st.conns = conns;
    st.humexRanges = humexRanges;

    if (preferredConnId != null && conns.some(x => Number(x.id) === Number(preferredConnId))) {
      if (Number(st.connId) !== Number(preferredConnId)) st.selectedKeys = new Set();
      st.connId = Number(preferredConnId);
    } else if (!conns.some(x => Number(x.id) === Number(st.connId))) {
      st.connId = conns.length ? Number(conns[0].id) : null;
      st.selectedKeys = new Set();
    }

    const c = document.getElementById('page-content');
    if (!c) return;

    if (!conns.length) {
      c.innerHTML = `
        <div class="page-header">
          <div>
            <div class="page-title"><i class="fas fa-layer-group" style="color:#0284c7;"></i> Lamix Ranges Add</div>
            <div class="page-subtitle">Fetch, skip, add, and combine ranges across all connected Lamix API panels in one place.</div>
          </div>
          <div class="page-actions">
            <button class="btn btn-primary btn-sm" onclick="loadPage('lamix-panels')"><i class="fas fa-bolt"></i> Add Lamix API Connection</button>
          </div>
        </div>
        <div class="card" style="padding:28px;text-align:center;">
          <div style="font-size:32px;color:#0284c7;margin-bottom:10px;"><i class="fas fa-plug-circle-plus"></i></div>
          <div style="font-weight:700;font-size:15px;margin-bottom:6px;">No Lamix API Connections Added Yet</div>
          <p class="fs-13 text-muted" style="max-width:460px;margin:0 auto 14px auto;">
            Add your first Lamix REST API connection (API 1, API 2, etc.) inside <b>Providers &rarr; Lamix REST API</b> to fetch and combine ranges here.
          </p>
          <button class="btn btn-primary" onclick="loadPage('lamix-panels')"><i class="fas fa-bolt"></i> Go to Lamix REST API</button>
        </div>
      `;
      return;
    }

    const activeConn = conns.find(x => Number(x.id) === Number(st.connId)) || conns[0];
    const humexById = new Map(humexRanges.map(r => [Number(r.id), r]));
    const cached = zyLamixGetEffectiveCachedRanges(activeConn, humexRanges);

    let newCount = 0, mappedCount = 0, skippedCount = 0, endedLinkedCount = 0;
    const enriched = cached.map(lr => {
      const info = zyLamixResolveRangeStatus(activeConn, lr, humexById);
      if (info.state === 'mapped') {
        mappedCount++;
        if (lr.upstream_missing) endedLinkedCount++;
      } else if (info.state === 'skipped') skippedCount++;
      else newCount++;
      return { lr, info };
    });

    const q = String(st.search || '').trim().toLowerCase();
    const visible = enriched.filter(({ lr, info }) => {
      if (st.filter !== 'all' && info.state !== st.filter) return false;
      if (q) {
        const hay = `${lr.name || ''} ${lr.prefix || ''} ${info.mappedRng?.range_name || ''} ${lr.bound_range_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const apiTabsHtml = conns.map((cn, idx) => {
      const isActive = Number(cn.id) === Number(activeConn.id);
      const cnt = zyLamixGetEffectiveCachedRanges(cn, humexRanges).length;
      const extBadge = cn.extended_api_enabled === true
        ? '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#16a34a;margin-right:4px;"></span>'
        : '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#f59e0b;margin-right:4px;"></span>';
      return `
        <button type="button"
          class="btn ${isActive ? 'btn-primary' : 'btn-outline'} btn-sm"
          style="display:inline-flex;align-items:center;gap:6px;font-weight:700;"
          onclick="zyLamixStudioSwitchConn(${Number(cn.id)})">
          ${extBadge}
          <span>API ${idx + 1}: ${escapeHtml(cn.panel_name || ('Lamix #' + cn.id))}</span>
          <span class="badge ${isActive ? 'badge-blue' : 'badge-gray'}" style="font-size:10px;padding:1px 6px;">${cnt}</span>
        </button>
      `;
    }).join('');

    const humexOptionsHtml = humexRanges.map(r => {
      const srcCnt = Array.isArray(r.lamix_source_ranges) ? r.lamix_source_ranges.length : 0;
      const combTag = srcCnt > 0 ? ` · [${srcCnt} Lamix src]` : '';
      const rName = r.range_name || r.name || ('Range #' + r.id);
      return `<option value="${Number(r.id)}">#${Number(r.id)} — ${escapeHtml(rName)} (Agent $${Number(r.payout || 0).toFixed(4)} · ${escapeHtml(r.payterm || 'Weekly')}${escapeHtml(combTag)})</option>`;
    }).join('');

    const selectedList = enriched.filter(x => st.selectedKeys.has(x.info.key));
    const selCosts = selectedList.map(x => Number(x.lr.owner_payout_usd || 0)).filter(v => v > 0);
    const selCostText = selCosts.length
      ? (Math.min(...selCosts) === Math.max(...selCosts)
          ? `$${Math.min(...selCosts).toFixed(4)}`
          : `$${Math.min(...selCosts).toFixed(4)} – $${Math.max(...selCosts).toFixed(4)}`)
      : '—';
    const autoPrefix = selectedList.map(x => String(x.lr.prefix || '').trim()).find(Boolean) || '';

    const rowsHtml = visible.length
      ? visible.map(({ lr, info }) => {
          const checked = st.selectedKeys.has(info.key) ? 'checked' : '';
          const costStr = Number(lr.owner_payout_usd || 0) > 0
            ? `$${Number(lr.owner_payout_usd).toFixed(4)}`
            : '<span class="text-muted">—</span>';
          const numFree = lr.unassignedNumbers != null ? `${Number(lr.unassignedNumbers).toLocaleString()} free` : '';
          const numText = lr.upstream_missing
            ? `<span style="color:#b45309;font-weight:700;">0</span><div class="fs-11" style="color:#b45309;">Upstream ended</div>`
            : `${Number(lr.numbers || 0).toLocaleString()}${numFree ? `<div class="fs-11 text-muted">${numFree}</div>` : ''}`;

          const boundRngObj = info.mappedRng || (lr.bound_range_id ? humexById.get(Number(lr.bound_range_id)) : null);
          let statusHtml = info.isUnbound
            ? `<span class="badge badge-amber" title="Unbound — numbers will NOT sync until re-bound"><i class="fas fa-unlink"></i> Unbound · New</span>`
            : `<span class="badge badge-blue"><i class="fas fa-sparkles"></i> New</span>`;
          if ((info.state === 'mapped' || boundRngObj) && boundRngObj) {
            const srcCount = Array.isArray(boundRngObj.lamix_source_ranges) ? boundRngObj.lamix_source_ranges.length : 0;
            const srcApis = new Set((boundRngObj.lamix_source_ranges || []).map(s => s.conn_name || s.conn_id).filter(Boolean));
            const origName = boundRngObj.range_name || boundRngObj.name || `Range #${boundRngObj.id}`;
            statusHtml = `
              <span class="badge badge-green" title="Mapped to HUMAX Range #${boundRngObj.id}">
                <i class="fas fa-link"></i> #${Number(boundRngObj.id)} · ${escapeHtml(origName)}
              </span>
              <div class="fs-11 text-muted" style="margin-top:2px;">
                Linked: <b>${escapeHtml(lr.name || lr.id || '—')}</b>${lr.upstream_missing ? ' · <span style="color:#b45309;font-weight:700;">Kept (0 upstream)</span>' : ''}
              </div>
              ${srcCount > 1 ? `<div class="fs-11 text-muted" style="margin-top:1px;">Combined (${srcCount} ranges${srcApis.size > 1 ? ` · ${srcApis.size} APIs` : ''})</div>` : ''}
            `;
          } else if (info.state === 'skipped') {
            statusHtml = `<span class="badge badge-gray"><i class="fas fa-ban"></i> Skipped</span>`;
          }

          const safeKeyAttr = escapeHtml(info.key);
          let actionsHtml = '';
          if (info.state === 'mapped') {
            actionsHtml = `
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioUnmapSingle('${safeKeyAttr}')" title="Unbind / Unmap from HUMAX range — future syncs will ignore its numbers until re-bound"><i class="fas fa-unlink"></i> Unbind</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioSkipSingle('${safeKeyAttr}', true)" title="Skip this range"><i class="fas fa-ban"></i></button>
            `;
          } else if (info.state === 'skipped') {
            actionsHtml = `
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioSkipSingle('${safeKeyAttr}', false)" title="Restore range"><i class="fas fa-rotate-left"></i> Unskip</button>
              <button type="button" class="btn btn-primary btn-xs" onclick="zyLamixStudioQuickAddSingle('${safeKeyAttr}')" title="Add as HUMAX range"><i class="fas fa-plus"></i> Add</button>
            `;
          } else {
            actionsHtml = `
              <button type="button" class="btn btn-primary btn-xs" onclick="zyLamixStudioQuickAddSingle('${safeKeyAttr}')" title="Add this range to HUMAX"><i class="fas fa-plus"></i> Add</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioSkipSingle('${safeKeyAttr}', true)" title="Skip this range"><i class="fas fa-ban"></i> Skip</button>
            `;
          }

          return `
            <tr${lr.upstream_missing ? ' style="background:#fffbeb;"' : ''}>
              <td style="width:30px;text-align:center;">
                <input type="checkbox" class="zy-lmx-st-chk" value="${safeKeyAttr}" ${checked} onchange="zyLamixStudioToggleKey('${safeKeyAttr}', this.checked)">
              </td>
              <td>
                <div style="font-weight:700;font-size:12.5px;">
                  ${escapeHtml(lr.name || lr.id || 'Unnamed')}
                  ${lr.upstream_missing ? '<span class="badge badge-amber" style="font-size:10px;padding:1px 6px;margin-left:5px;">Upstream 0 / Kept Linked</span>' : ''}
                </div>
                <div class="fs-11 text-muted monospace">
                  Pfx: ${escapeHtml(lr.prefix || '—')} · ${escapeHtml(lr.currency || 'USD')}
                  ${lr.active === false && !lr.upstream_missing ? ' · <span style="color:#dc2626;font-weight:700;">Paused</span>' : ''}
                </div>
              </td>
              <td class="monospace" style="color:#0f766e;font-weight:700;">${costStr}</td>
              <td class="monospace">${numText}</td>
              <td>${statusHtml}</td>
              <td style="white-space:nowrap;display:flex;gap:4px;align-items:center;">${actionsHtml}</td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="6" style="text-align:center;padding:24px;color:#64748b;">
          ${cached.length
            ? 'No ranges match your current filter/search.'
            : 'No cached Lamix ranges for this API yet. Click <b>"Get Live Ranges"</b> above to load from <code>GET /api/v1/ranges</code>.'}
        </td></tr>`;

    c.innerHTML = `
      <div class="page-header" style="margin-bottom:12px;">
        <div>
          <div class="page-title"><i class="fas fa-layer-group" style="color:#0284c7;"></i> Lamix Ranges Add &amp; Combine Studio</div>
          <div class="page-subtitle">Switch between API 1, API 2, etc. — Get live ranges, skip unwanted ranges, add new ranges, or combine ranges across multiple APIs into 1 unified HUMAX range.</div>
        </div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="loadPage('sms-ranges')"><i class="fas fa-table-list"></i> Ranges Catalog</button>
          <button class="btn btn-outline btn-sm" onclick="loadPage('lamix-panels')"><i class="fas fa-bolt"></i> Lamix APIs</button>
        </div>
      </div>

      <!-- Connected API Switcher + Fetch Toolbar -->
      <div class="card" style="padding:12px 14px;margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="fs-12" style="font-weight:700;color:#475569;"><i class="fas fa-server"></i> Select Lamix API:</span>
            ${apiTabsHtml}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn btn-primary btn-sm" id="zy-lmx-fetch-btn" onclick="zyLamixStudioFetchRanges(${Number(activeConn.id)})">
              <i class="fas fa-cloud-arrow-down"></i> Get Live Ranges
            </button>
            <button type="button" class="btn btn-success btn-sm" id="zy-lmx-sync-btn" onclick="zyLamixStudioSyncNumbers(${Number(activeConn.id)})">
              <i class="fas fa-rotate"></i> Sync Numbers
            </button>
          </div>
        </div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;padding-top:9px;border-top:1px solid #e2e8f0;font-size:12px;align-items:center;">
          <span><b>Selected Panel:</b> ${escapeHtml(activeConn.panel_name || '')}</span>
          <span><b>Extended API:</b> ${activeConn.extended_api_enabled === true ? '<span class="badge badge-green">Enabled</span>' : (activeConn.extended_api_enabled === false ? '<span class="badge badge-amber">Disabled</span>' : '<span class="badge badge-gray">Click Get Live Ranges</span>')}</span>
          <span><b>Total:</b> <span class="badge badge-blue">${cached.length}</span></span>
          <span><b>New:</b> <span class="badge badge-amber">${newCount}</span></span>
          <span><b>Added / Combined:</b> <span class="badge badge-green">${mappedCount}</span></span>
          ${endedLinkedCount > 0 ? `<span><b>Linked (0 Upstream):</b> <span class="badge badge-amber">${endedLinkedCount}</span></span>` : ''}
          <span><b>Skipped:</b> <span class="badge badge-gray">${skippedCount}</span></span>
        </div>
      </div>

      <!-- Main Split Studio -->
      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;">
        <!-- Left: Live Ranges List -->
        <div class="card" style="flex:1.55 1 540px;min-width:0;overflow:hidden;">
          <div style="padding:10px 12px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${[
                ['all', `All (${cached.length})`],
                ['new', `New (${newCount})`],
                ['mapped', `Added / Combined (${mappedCount})`],
                ['skipped', `Skipped (${skippedCount})`]
              ].map(([fk, flbl]) => `<button type="button" class="btn ${st.filter === fk ? 'btn-primary' : 'btn-outline'} btn-xs" onclick="zyLamixStudioSetFilter('${fk}')">${flbl}</button>`).join('')}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <input id="zy-lmx-st-search" placeholder="Search name or prefix..." value="${escapeHtml(st.search || '')}" oninput="zyLamixStudioSetSearch(this.value)" style="height:30px;font-size:12px;width:185px;">
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioSelectBulk('new')">Select New</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioSelectBulk('mapped')">Select Mapped</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioSelectBulk('visible')">Select Visible</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="zyLamixStudioSelectBulk('clear')">Clear</button>
            </div>
          </div>
          <div style="max-height:540px;overflow:auto;">
            <table class="table" style="margin:0;font-size:12px;">
              <thead>
                <tr>
                  <th style="width:30px;text-align:center;"><input type="checkbox" onchange="zyLamixStudioSelectBulk(this.checked ? 'visible' : 'clear')"></th>
                  <th>Lamix Range</th>
                  <th>Owner Buy $</th>
                  <th>Numbers</th>
                  <th>HUMAX Mapping</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>

        <!-- Right: Add / Combine / Skip Workbench -->
        <div class="card" style="flex:1 1 330px;min-width:290px;padding:14px;position:sticky;top:12px;border:1px solid #cbd5e1;background:#f8fafc;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div style="font-weight:800;font-size:14px;"><i class="fas fa-sliders" style="color:#0284c7;"></i> Add / Combine Workbench</div>
            <span class="badge badge-blue" id="zy-lmx-st-sel-badge">${st.selectedKeys.size} selected</span>
          </div>

          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;padding:8px 10px;font-size:11.5px;margin-bottom:12px;">
            <div><b>Owner Lamix Cost (Owner Only):</b> <span id="zy-lmx-st-cost" class="monospace">${selCostText}</span></div>
            <div class="text-muted">Agents &amp; Clients only see your custom Agent Rate below.</div>
          </div>

          <form onsubmit="zyLamixStudioExecute(event)">
            <div class="form-group" style="margin-bottom:10px;">
              <label class="form-label">Action Mode</label>
              <select id="zy-lmx-st-mode" onchange="zyLamixStudioOnModeChange(this.value)" style="width:100%;height:34px;font-size:12.5px;font-weight:600;">
                <option value="combine_new" ${st.actionMode === 'combine_new' ? 'selected' : ''}>Combine Selected into 1 New HUMAX Range</option>
                <option value="combine_existing" ${st.actionMode === 'combine_existing' ? 'selected' : ''}>Combine into Existing HUMAX Range (Cross-API)</option>
                <option value="add_individual" ${st.actionMode === 'add_individual' ? 'selected' : ''}>Add Each Selected Range Separately</option>
                <option value="skip_selected" ${st.actionMode === 'skip_selected' ? 'selected' : ''}>Skip Selected Ranges</option>
                <option value="unskip_selected" ${st.actionMode === 'unskip_selected' ? 'selected' : ''}>Unskip / Restore Selected Ranges</option>
                <option value="unbind_selected" ${st.actionMode === 'unbind_selected' ? 'selected' : ''}>Unbind / Unmap Selected Ranges (Stop Syncing Numbers)</option>
              </select>
            </div>

            <div id="zy-lmx-st-existing-box" style="display:${st.actionMode === 'combine_existing' ? '' : 'none'};margin-bottom:10px;">
              <div class="form-group" style="margin-bottom:8px;">
                <label class="form-label">Target Existing HUMAX Range *</label>
                <select id="zy-lmx-st-target-id" style="width:100%;height:34px;font-size:12px;">
                  <option value="">-- Select HUMAX Range (works across API 1 &amp; API 2) --</option>
                  ${humexOptionsHtml}
                </select>
              </div>
              <div class="fs-11 text-muted">
                Tip: Pick any range created from API 1, then switch to API 2 and combine API 2's ranges into this same HUMAX range.
              </div>
            </div>

            <div id="zy-lmx-st-create-fields" style="display:${(st.actionMode === 'combine_new' || st.actionMode === 'add_individual') ? '' : 'none'};">
              <div id="zy-lmx-st-name-wrap" class="form-group" style="margin-bottom:8px;display:${st.actionMode === 'combine_new' ? '' : 'none'};">
                <label class="form-label">Combined HUMAX Range Name *</label>
                <input id="zy-lmx-st-new-name" placeholder="e.g. Pakistan_Unified_All" style="height:34px;font-size:12.5px;">
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label">Country</label>
                  <input id="zy-lmx-st-country" placeholder="e.g. Pakistan" style="height:32px;font-size:12px;">
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label">Provider Label</label>
                  <input id="zy-lmx-st-provider" value="${escapeHtml(activeConn.panel_name || 'Lamix')}" style="height:32px;font-size:12px;">
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div class="form-group" id="zy-lmx-st-pfx-wrap" style="margin-bottom:8px;display:${st.actionMode === 'combine_new' ? '' : 'none'};">
                  <label class="form-label">Prefix (optional)</label>
                  <input id="zy-lmx-st-prefix" value="${escapeHtml(autoPrefix)}" placeholder="auto from selected" style="height:32px;font-size:12px;">
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label">Owner's Custom Agent Rate ($) *</label>
                  <input id="zy-lmx-st-payout" type="number" step="0.0001" min="0" value="0.0100" style="height:32px;font-size:12px;" required>
                </div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label">Payterm</label>
                  <select id="zy-lmx-st-payterm" style="height:32px;font-size:12px;">
                    <option value="Weekly" selected>Weekly (7/3)</option>
                    <option value="Monthly30_5">Monthly (30/5)</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label">Max OTP / Day</label>
                  <input id="zy-lmx-st-otplimit" type="number" min="0" value="0" style="height:32px;font-size:12px;">
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                  <label class="form-label">Auto-Block</label>
                  <div style="font-size:11px;color:#64748b;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 8px;">Time-based disabled</div>
                </div>
              </div>
            </div>

            <label id="zy-lmx-st-apply-wrap" style="display:${(st.actionMode === 'combine_new' || st.actionMode === 'combine_existing' || st.actionMode === 'add_individual') ? 'flex' : 'none'};align-items:center;gap:8px;font-size:12px;margin:8px 0 12px 0;cursor:pointer;">
              <input type="checkbox" id="zy-lmx-st-apply-existing" checked>
              <span>Move already-imported numbers &amp; route live SMS immediately</span>
            </label>

            <button type="submit" class="btn btn-primary" id="zy-lmx-st-submit-btn" style="width:100%;">
              <i class="fas fa-check-double"></i> Apply Action to Selected
            </button>
          </form>
        </div>
      </div>
    `;
  } catch (err) {
    console.error('renderLamixRanges error:', err);
    toast('Failed to load Lamix Ranges Studio', 'error');
  }
}

function zyLamixStudioSwitchConn(connId) {
  window._zyLamixStudio.selectedKeys = new Set();
  renderLamixRanges(Number(connId));
}

function zyLamixStudioSetFilter(filter) {
  window._zyLamixStudio.filter = filter;
  renderLamixRanges(window._zyLamixStudio.connId);
}

function zyLamixStudioSetSearch(val) {
  window._zyLamixStudio.search = val;
  clearTimeout(window._zyLamixStudioSearchTimer);
  window._zyLamixStudioSearchTimer = setTimeout(() => renderLamixRanges(window._zyLamixStudio.connId), 160);
}

function zyLamixStudioOnModeChange(mode) {
  window._zyLamixStudio.actionMode = mode;
  const exBox = document.getElementById('zy-lmx-st-existing-box');
  const crBox = document.getElementById('zy-lmx-st-create-fields');
  const nmWrap = document.getElementById('zy-lmx-st-name-wrap');
  const pfxWrap = document.getElementById('zy-lmx-st-pfx-wrap');
  const appWrap = document.getElementById('zy-lmx-st-apply-wrap');
  if (exBox) exBox.style.display = mode === 'combine_existing' ? '' : 'none';
  if (crBox) crBox.style.display = (mode === 'combine_new' || mode === 'add_individual') ? '' : 'none';
  if (nmWrap) nmWrap.style.display = mode === 'combine_new' ? '' : 'none';
  if (pfxWrap) pfxWrap.style.display = mode === 'combine_new' ? '' : 'none';
  if (appWrap) appWrap.style.display = (mode === 'combine_new' || mode === 'combine_existing' || mode === 'add_individual') ? 'flex' : 'none';
}

function zyLamixStudioUpdateSelMeta() {
  const st = window._zyLamixStudio;
  const conn = (st.conns || []).find(x => Number(x.id) === Number(st.connId));
  const cached = zyLamixGetEffectiveCachedRanges(conn, st.humexRanges || []);
  const humexById = new Map((st.humexRanges || []).map(r => [Number(r.id), r]));
  const selected = cached.filter(lr => st.selectedKeys.has(zyLamixResolveRangeStatus(conn, lr, humexById).key));

  const badge = document.getElementById('zy-lmx-st-sel-badge');
  if (badge) badge.textContent = `${st.selectedKeys.size} selected`;
  const costs = selected.map(x => Number(x.owner_payout_usd || 0)).filter(v => v > 0);
  const costEl = document.getElementById('zy-lmx-st-cost');
  if (costEl) {
    costEl.textContent = costs.length
      ? (Math.min(...costs) === Math.max(...costs)
          ? `$${Math.min(...costs).toFixed(4)}`
          : `$${Math.min(...costs).toFixed(4)} – $${Math.max(...costs).toFixed(4)}`)
      : '—';
  }
  const pfxEl = document.getElementById('zy-lmx-st-prefix');
  if (pfxEl && !pfxEl.value.trim() && selected.length) {
    const fp = selected.map(x => String(x.prefix || '').trim()).find(Boolean);
    if (fp) pfxEl.value = fp;
  }
}

function zyLamixStudioToggleKey(key, checked) {
  if (!key) return;
  if (checked) window._zyLamixStudio.selectedKeys.add(key);
  else window._zyLamixStudio.selectedKeys.delete(key);
  zyLamixStudioUpdateSelMeta();
}

function zyLamixStudioSelectBulk(kind) {
  const st = window._zyLamixStudio;
  if (kind === 'clear') {
    st.selectedKeys = new Set();
    document.querySelectorAll('.zy-lmx-st-chk').forEach(ch => { ch.checked = false; });
    zyLamixStudioUpdateSelMeta();
    return;
  }
  if (kind === 'visible') {
    document.querySelectorAll('.zy-lmx-st-chk').forEach(ch => {
      ch.checked = true;
      if (ch.value) st.selectedKeys.add(ch.value);
    });
    zyLamixStudioUpdateSelMeta();
    return;
  }
  if (kind === 'new' || kind === 'mapped') {
    const conn = (st.conns || []).find(x => Number(x.id) === Number(st.connId));
    const cached = zyLamixGetEffectiveCachedRanges(conn, st.humexRanges || []);
    const humexById = new Map((st.humexRanges || []).map(r => [Number(r.id), r]));
    st.selectedKeys = new Set();
    for (const lr of cached) {
      const info = zyLamixResolveRangeStatus(conn, lr, humexById);
      if (info.state === kind && info.key) st.selectedKeys.add(info.key);
    }
    document.querySelectorAll('.zy-lmx-st-chk').forEach(ch => {
      ch.checked = st.selectedKeys.has(ch.value);
    });
    zyLamixStudioUpdateSelMeta();
  }
}

async function zyLamixStudioFetchRanges(connId) {
  const btn = document.getElementById('zy-lmx-fetch-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Fetching...'; }
  try {
    const res = await apiFetch(`/api/lamix-connections/${connId}/fetch-ranges`, { method: 'POST', body: JSON.stringify({}) });
    if (res && res.success) {
      toast(`Loaded ${res.total || 0} live Lamix range(s)`, 'success');
    } else {
      toast(res?.error || 'Could not load ranges from Lamix', 'warning');
    }
    await renderLamixRanges(connId);
  } catch (err) {
    toast('Fetch failed: ' + (err?.message || 'error'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-cloud-arrow-down"></i> Get Live Ranges'; }
  }
}

async function zyLamixStudioSyncNumbers(connId) {
  const btn = document.getElementById('zy-lmx-sync-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Syncing...'; }
  try {
    const res = await apiFetch(`/api/lamix-connections/${connId}/sync-inventory`, {
      method: 'POST',
      body: JSON.stringify({ auto_create_unmapped: false, sync_mapping_to_existing: true })
    });
    if (res && res.success !== false) {
      toast(`Sync complete! Imported: ${res.imported ?? 0}, Restored: ${res.restored ?? 0}, Reclaimed: ${res.reclaimed ?? 0}, Skipped: ${res.unmapped_skipped ?? 0}`, 'success');
    } else {
      toast(res?.error || res?.status || 'Sync returned warning', 'warning');
    }
    await renderLamixRanges(connId);
  } catch (err) {
    toast('Sync failed: ' + (err?.message || 'error'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-rotate"></i> Sync Numbers'; }
  }
}

async function zyLamixStudioSkipSingle(key, skipped) {
  const connId = window._zyLamixStudio.connId;
  if (!connId || !key) return;
  try {
    const res = await apiFetch(`/api/lamix-connections/${connId}/skip-ranges`, {
      method: 'POST',
      body: JSON.stringify({ lamix_range_keys: [key], skipped })
    });
    if (res && res.success) {
      toast(skipped ? 'Range marked Skipped' : 'Range restored from Skipped', 'info');
      window._zyLamixStudio.selectedKeys.delete(key);
      await renderLamixRanges(connId);
    } else {
      toast(res?.error || 'Skip update failed', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to update skip status', 'error');
  }
}

async function zyLamixStudioUnmapSingle(key) {
  const connId = window._zyLamixStudio.connId;
  if (!connId || !key) return;
  try {
    const res = await apiFetch(`/api/lamix-connections/${connId}/unmap-ranges`, {
      method: 'POST',
      body: JSON.stringify({ lamix_range_keys: [key] })
    });
    if (res && res.success) {
      toast('Range unbound — future syncs will skip its numbers until re-bound (HUMAX catalog & existing data preserved)', 'info');
      await renderLamixRanges(connId);
    } else {
      toast(res?.error || 'Unbind failed', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to unbind range', 'error');
  }
}

async function zyLamixStudioQuickAddSingle(key) {
  const connId = window._zyLamixStudio.connId;
  if (!connId || !key) return;
  const pt = document.getElementById('zy-lmx-st-payterm')?.value || 'Weekly';
  const payout = Math.max(0, Number(document.getElementById('zy-lmx-st-payout')?.value || 0) || 0);
  const country = document.getElementById('zy-lmx-st-country')?.value.trim() || '';
  const provider = document.getElementById('zy-lmx-st-provider')?.value.trim() || '';
  const otpLimit = parseInt(document.getElementById('zy-lmx-st-otplimit')?.value || '0', 10) || 0;
  const inactDays = 0;
  try {
    const res = await apiFetch(`/api/lamix-connections/${connId}/add-individual-ranges`, {
      method: 'POST',
      body: JSON.stringify({
        lamix_range_keys: [key],
        payout,
        payterm: pt,
        payterms: { [pt]: payout },
        country,
        provider,
        otp_limit: otpLimit,
        inactivity_days: inactDays,
        apply_to_existing_numbers: true
      })
    });
    if (res && res.success) {
      toast(`Range added! Created: ${res.created_count || 0}, Linked: ${res.linked_count || 0}, Numbers moved: ${res.moved_numbers || 0}`, 'success');
      window._zyLamixStudio.selectedKeys.delete(key);
      await renderLamixRanges(connId);
    } else {
      toast(res?.error || 'Could not add range', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Add range failed', 'error');
  }
}

async function zyLamixStudioExecute(event) {
  event.preventDefault();
  const st = window._zyLamixStudio;
  const connId = st.connId;
  const keys = Array.from(st.selectedKeys || []).filter(Boolean);
  if (!connId) return;
  if (!keys.length) { toast('Please check at least 1 Lamix range from the table first', 'warning'); return; }

  const mode = document.getElementById('zy-lmx-st-mode')?.value || st.actionMode || 'combine_new';
  const applyExisting = Boolean(document.getElementById('zy-lmx-st-apply-existing')?.checked);
  const btn = document.getElementById('zy-lmx-st-submit-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...'; }

  try {
    if (mode === 'unbind_selected') {
      const res = await apiFetch(`/api/lamix-connections/${connId}/unmap-ranges`, {
        method: 'POST',
        body: JSON.stringify({ lamix_range_keys: keys })
      });
      if (res && res.success) {
        toast(`Unbound ${keys.length} Lamix range(s) — future syncs will skip their numbers until re-bound`, 'success');
        st.selectedKeys = new Set();
        await renderLamixRanges(connId);
      } else {
        toast(res?.error || 'Failed to unbind selected ranges', 'error');
      }
      return;
    }

    if (mode === 'skip_selected' || mode === 'unskip_selected') {
      const skipped = mode === 'skip_selected';
      const res = await apiFetch(`/api/lamix-connections/${connId}/skip-ranges`, {
        method: 'POST',
        body: JSON.stringify({ lamix_range_keys: keys, skipped })
      });
      if (res && res.success) {
        toast(`${skipped ? 'Skipped' : 'Restored'} ${keys.length} Lamix range(s)`, 'success');
        st.selectedKeys = new Set();
        await renderLamixRanges(connId);
      } else {
        toast(res?.error || 'Failed to update skip list', 'error');
      }
      return;
    }

    const pt = document.getElementById('zy-lmx-st-payterm')?.value || 'Weekly';
    const agentRate = Math.max(0, Number(document.getElementById('zy-lmx-st-payout')?.value || 0) || 0);
    const country = document.getElementById('zy-lmx-st-country')?.value.trim() || '';
    const provider = document.getElementById('zy-lmx-st-provider')?.value.trim() || '';
    const otpLimit = parseInt(document.getElementById('zy-lmx-st-otplimit')?.value || '0', 10) || 0;
    const inactivityDays = 0;

    if (mode === 'add_individual') {
      const res = await apiFetch(`/api/lamix-connections/${connId}/add-individual-ranges`, {
        method: 'POST',
        body: JSON.stringify({
          lamix_range_keys: keys,
          country,
          provider,
          payout: agentRate,
          payterm: pt,
          payterms: { [pt]: agentRate },
          otp_limit: otpLimit,
          inactivity_days: inactivityDays,
          apply_to_existing_numbers: applyExisting
        })
      });
      if (res && res.success) {
        toast(`Added ${res.created_count || 0} new & linked ${res.linked_count || 0} existing HUMAX range(s) (moved ${res.moved_numbers || 0} numbers)`, 'success');
        st.selectedKeys = new Set();
        await renderLamixRanges(connId);
      } else {
        toast(res?.error || 'Failed adding individual ranges', 'error');
      }
      return;
    }

    const payload = {
      lamix_range_keys: keys,
      mode: mode === 'combine_existing' ? 'existing' : 'create',
      apply_to_existing_numbers: applyExisting
    };
    if (mode === 'combine_existing') {
      const tid = Number(document.getElementById('zy-lmx-st-target-id')?.value || 0);
      if (!tid) { toast('Select a target existing HUMAX range', 'warning'); return; }
      payload.target_range_id = tid;
    } else {
      const rName = document.getElementById('zy-lmx-st-new-name')?.value.trim();
      if (!rName) { toast('Enter a Combined HUMAX Range Name', 'warning'); return; }
      payload.new_range = {
        range_name: rName,
        country,
        provider: provider || 'Lamix',
        prefix: document.getElementById('zy-lmx-st-prefix')?.value.trim() || '',
        payout: agentRate,
        payterm: pt,
        payterms: { [pt]: agentRate },
        otp_limit: otpLimit,
        inactivity_days: inactivityDays
      };
    }

    const res = await apiFetch(`/api/lamix-connections/${connId}/combine-ranges`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.success) {
      toast(`Combined ${res.mapped_count || keys.length} Lamix range(s) into "${res.target_range?.range_name || 'HUMAX Range'}" (moved ${res.moved_numbers || 0} numbers)`, 'success');
      st.selectedKeys = new Set();
      await renderLamixRanges(connId);
    } else {
      toast(res?.error || 'Combine failed', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Action failed', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check-double"></i> Apply Action to Selected'; }
  }
}

// ════════════════════════════════════════════════════════════════════
//  WHITENOISE API CONNECTIONS (PURE NODE ADAPTER + HYBRID SCRAPER)
// ════════════════════════════════════════════════════════════════════
let _whitenoiseCache = [];

async function renderWhitenoisePanels() {
  try {
    const [raw, mcRes] = await Promise.all([
      apiFetch('/api/whitenoise-connections').catch(() => []),
      apiFetch('/api/monthly-cycle').catch(() => null)
    ]);
    const connections = Array.isArray(raw) ? raw : (raw?.data || []);
    _whitenoiseCache = connections;
    const mc = mcRes?.monthly_cycle || { start_date: '', end_date: '', clear_date: '', payout_date: '', cycle_days: 30, hold_days: 5, auto_advance: true };
    const mcCycles = Array.isArray(mcRes?.monthly_cycles) ? mcRes.monthly_cycles : [];
    const mcHoldDays = Number.isFinite(Number(mc.hold_days)) ? Number(mc.hold_days) : 5;
    const mcCycleDays = Number.isFinite(Number(mc.cycle_days)) ? Number(mc.cycle_days) : 30;
    const mcLabelText = 'Monthly (1st–End · 5th–8th / 8th) {W}';
    const mcCountdownText = mc.days_remaining != null
      ? `${mc.month_label || 'Calendar Month'} · Day ${mc.day_in_cycle || 1}/${mcCycleDays} · ${mc.days_remaining}d left`
      : 'Calendar Month (1st–End)';

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
        <div>
          <div class="page-title" style="display:flex;align-items:center;gap:8px;">
            <i class="fas fa-file-excel" style="color:#2563eb;"></i>
            <span>Whitenoise Excel Reports &amp; Monthly Cycle</span>
          </div>
          <div class="page-subtitle">Excel-Only Daily Stats mode · 1st–End Calendar Month · Withdraw Window 5th–8th · Payout Date 8th of next month.</div>
        </div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" onclick="if(typeof openWhitenoiseExcelUploadModal==='function')openWhitenoiseExcelUploadModal()"><i class="fas fa-cloud-arrow-up"></i> Upload Excel Stats</button>
        </div>
      </div>
      <div class="card" style="margin-bottom:14px;border:1px solid #e2e8f0;padding:14px 16px;">
        <div style="font-size:12.5px;color:#334155;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <strong><i class="fas fa-calendar-check" style="color:#2563eb;"></i> ${escapeHtml(mcLabelText)}:</strong>
            Every calendar month runs <b>1st to last day of month</b> — Agents &amp; Clients withdraw <b>5th–8th</b> and payouts settle on the <b>8th</b> (No Minimum Target).
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="badge" style="background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;font-weight:700;"><i class="fas fa-rotate"></i> Calendar Month #${mc.cycle_number || 1}</span>
            <span class="badge" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-weight:700;"><i class="fas fa-hourglass-half"></i> ${escapeHtml(mcCountdownText)}</span>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;align-items:end;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;">
          <div>
            <label class="form-label" style="font-size:11.5px;margin-bottom:4px;">Cycle Anchor Start</label>
            <input type="date" id="wn-mc-start" value="${escapeHtml(mc.anchor_start_date || mc.start_date || '')}" oninput="zySyncMonthlyCycleInputs('wn-mc')" style="width:100%;height:34px;">
          </div>
          <div>
            <label class="form-label" style="font-size:11.5px;margin-bottom:4px;">Hold Days (System-Wide)</label>
            <input type="number" id="wn-mc-hold" min="0" max="90" step="1" value="${mcHoldDays}" oninput="zySyncMonthlyCycleInputs('wn-mc')" style="width:100%;height:34px;" placeholder="e.g. 5, 10, 15">
          </div>
          <div>
            <label class="form-label" style="font-size:11.5px;margin-bottom:4px;">Active 30d End (Auto)</label>
            <input type="date" id="wn-mc-end" value="${escapeHtml(mc.end_date || '')}" readonly style="width:100%;height:34px;opacity:0.85;cursor:not-allowed;">
          </div>
          <div>
            <label class="form-label" style="font-size:11.5px;margin-bottom:4px;">Clear Date (+${mcHoldDays}d Auto)</label>
            <input type="date" id="wn-mc-clear" value="${escapeHtml(mc.clear_date || '')}" readonly style="width:100%;height:34px;opacity:0.85;cursor:not-allowed;">
          </div>
          <div>
            <button type="button" class="btn btn-primary btn-sm" id="wn-mc-save-btn" onclick="zySaveMonthlyCycleFromPanels()" style="height:34px;width:100%;">
              <i class="fas fa-calendar-check"></i> Save Cycle &amp; Hold
            </button>
          </div>
        </div>
        <div id="wn-mc-preview-line" style="font-size:11.5px;color:#475569;margin-top:8px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <span>Active Cycle: <b>${escapeHtml(mc.start_date || '—')} → ${escapeHtml(mc.end_date || '—')}</b> (${mcCycleDays} days) · Unlocks: <b>${escapeHtml(mc.clear_date || '—')}</b> (${mcHoldDays}d hold)</span>
          <span>Next Auto Cycle Starts: <b>${escapeHtml(mc.next_cycle_start || '—')}</b></span>
        </div>
      </div>

      ${mcCycles.length ? `
      <div class="card" style="margin-bottom:14px;padding:14px 16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:14px;font-weight:700;color:#0f172a;"><i class="fas fa-layer-group" style="color:#4f46e5;margin-right:6px;"></i> Whitenoise 30-Day Cycle Ledger (Active &amp; Completed)</div>
            <div style="font-size:11.5px;color:#64748b;">Completed 30-day cycles automatically roll over into separate closed records below with live ${mcHoldDays}-day hold tracking.</div>
          </div>
        </div>
        ${buildTable(
          ['Cycle', '30-Day Window', 'Status', 'SMS Count', 'Earnings (USD)', 'Clear Date'],
          mcCycles.map(cy => {
            const stBadge = cy.status === 'cleared'
              ? '<span class="badge badge-green">Cleared / Ready</span>'
              : (cy.status === 'holding'
                  ? `<span class="badge badge-yellow">Completed · Hold (${cy.days_until_clear}d left)</span>`
                  : '<span class="badge badge-blue">Active 30d Cycle</span>');
            return [
              `<strong>Cycle #${cy.cycle_number}</strong>`,
              `<span class="monospace">${escapeHtml(cy.start_date)} → ${escapeHtml(cy.end_date)}</span>`,
              stBadge,
              `<strong>${Number(cy.sms_count || 0).toLocaleString()}</strong>`,
              `<span class="monospace" style="color:#059669;font-weight:700;">$${Number(cy.earned_usd || 0).toFixed(4)}</span>`,
              `<span class="monospace">${escapeHtml(cy.clear_date)}</span>`
            ];
          })
        )}
      </div>` : ''}

      <div class="card" style="margin-bottom:14px;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:14.5px;font-weight:700;color:#0f172a;">Daily Excel Upload History</div>
            <div style="font-size:12px;color:#64748b;">Re-uploading cumulative reports is 100% idempotent; 1-click rollback restores exact pre-batch state.</div>
          </div>
        </div>
        <div id="wn-panel-batches-body">
          <div style="padding:20px;text-align:center;color:#64748b;">Loading batches…</div>
        </div>
      </div>

      <details style="border:1px solid #e2e8f0;border-radius:8px;background:#fff;padding:12px 14px;">
        <summary style="cursor:pointer;font-size:13px;font-weight:600;color:#64748b;">
          Legacy Whitenoise API / Web Connections (${connections.length}) — Background Polling Retired
        </summary>
        <div style="margin-top:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12px;color:#64748b;">Automatic background polling is permanently disabled to keep VPS load at zero.</span>
            <button class="btn btn-outline btn-sm" onclick="openAddWhitenoiseModal()"><i class="fas fa-plus"></i> Add Legacy Connection</button>
          </div>
          ${connections.length ? buildTable(
            ['#', 'Panel Name', 'Mode', 'Status', 'Actions'],
            connections.map(cn => [
              cn.id,
              `<strong>${escapeHtml(cn.panel_name || cn.name || 'Whitenoise')}</strong>`,
              escapeHtml(cn.mode || 'api_key'),
              escapeHtml(cn.last_status || 'Polling Retired'),
              `<div style="display:inline-flex;gap:4px;flex-wrap:wrap;">
                <button class="btn btn-${cn.active !== false ? 'warning' : 'success'} btn-sm" onclick="toggleWhitenoiseConn(${cn.id}, ${cn.active === false})"><i class="fas fa-${cn.active !== false ? 'stop' : 'play'}"></i> ${cn.active !== false ? 'Stop' : 'Resume'}</button>
                <button class="btn btn-outline btn-sm" onclick="openEditWhitenoiseModal(${cn.id})" title="Edit"><i class="fas fa-pen"></i></button>
                ${cn.active !== false ? '' : `<button class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fecaca;" onclick="deleteWhitenoiseConn(${cn.id}, '${escapeHtml(String(cn.panel_name || cn.name || 'Whitenoise')).replace(/'/g, "\\'")}')" title="Protected Remove (Owner Password Required)"><i class="fas fa-shield-halved"></i></button>`}
              </div>`
            ])
          ) : `<div style="font-size:12.5px;color:#94a3b8;padding:8px 0;">No legacy API connections configured (recommended for Excel-only mode).</div>`}
        </div>
      </details>
    `;
    if (typeof window.zyLoadWhitenoiseBatches === 'function') {
      window.zyLoadWhitenoiseBatches('wn-panel-batches-body');
    }
  } catch (err) {
    console.error('Whitenoise panels error:', err);
    toast('Failed to load Whitenoise Excel hub', 'error');
  }
}

function zyComputeRollingCycleClient(anchorStartYmd, holdDaysRaw) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(anchorStartYmd || ''))) return null;
  const addD = (ymd, d) => {
    const dt = new Date(`${ymd}T00:00:00.000Z`);
    dt.setUTCDate(dt.getUTCDate() + d);
    return dt.toISOString().slice(0, 10);
  };
  const todayYmd = new Date().toISOString().slice(0, 10);
  const diffD = Math.round((Date.parse(`${todayYmd}T00:00:00.000Z`) - Date.parse(`${anchorStartYmd}T00:00:00.000Z`)) / 86400000);
  const holdDays = Math.max(0, Math.min(90, Number.isFinite(Number(holdDaysRaw)) ? Math.round(Number(holdDaysRaw)) : 5));
  const cycleIndex = diffD >= 0 ? Math.floor(diffD / 30) : 0;
  const start_date = addD(anchorStartYmd, cycleIndex * 30);
  const end_date = addD(start_date, 29);
  const clear_date = addD(end_date, holdDays);
  const next_cycle_start = addD(start_date, 30);
  return { anchor_start_date: anchorStartYmd, start_date, end_date, clear_date, hold_days: holdDays, cycle_number: cycleIndex + 1, next_cycle_start };
}

function zySyncMonthlyCycleInputs(prefix) {
  const startEl = document.getElementById(`${prefix}-start`);
  const holdEl = document.getElementById(`${prefix}-hold`);
  const endEl = document.getElementById(`${prefix}-end`);
  const clearEl = document.getElementById(`${prefix}-clear`);
  const previewEl = document.getElementById(`${prefix}-preview-line`);
  if (!startEl || !startEl.value) return;
  const calc = zyComputeRollingCycleClient(startEl.value, holdEl ? holdEl.value : 5);
  if (!calc) return;
  if (endEl) endEl.value = calc.end_date;
  if (clearEl) clearEl.value = calc.clear_date;
  if (previewEl) {
    previewEl.innerHTML = `<span>Active Cycle #${calc.cycle_number}: <b>${escapeHtml(calc.start_date)} → ${escapeHtml(calc.end_date)}</b> (30 days) · Unlocks: <b>${escapeHtml(calc.clear_date)}</b> (${calc.hold_days}d hold)</span><span>Next Auto Cycle Starts: <b>${escapeHtml(calc.next_cycle_start)}</b></span>`;
  }
}

async function zySaveMonthlyCycleFromPanels() {
  const start_date = document.getElementById('wn-mc-start')?.value || '';
  const holdRaw = document.getElementById('wn-mc-hold')?.value;
  const hold_days = (holdRaw !== '' && holdRaw != null && Number.isFinite(Number(holdRaw))) ? Math.max(0, Math.min(90, Math.round(Number(holdRaw)))) : 5;
  if (!start_date) {
    toast('Please choose a Cycle Start Date.', 'error');
    return;
  }
  const btn = document.getElementById('wn-mc-save-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Saving...'; }
  try {
    const res = await apiFetch('/api/monthly-cycle', {
      method: 'POST',
      body: JSON.stringify({ anchor_start_date: start_date, start_date, cycle_days: 30, hold_days, auto_advance: true })
    });
    if (res && res.success) {
      const m = res.monthly_cycle;
      toast(`Auto 30-Day Cycle saved: ${m.start_date} → ${m.end_date} · Hold ${m.hold_days}d (Clears ${m.clear_date})`, 'success');
      renderWhitenoisePanels();
    } else {
      toast(res?.error || 'Failed to save Monthly Cycle', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to save Monthly Cycle', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-calendar-check"></i> Save Cycle &amp; Hold'; }
  }
}

function openAddWhitenoiseModal() {
  openModal('Add Whitenoise Connection', buildWhitenoiseFormHtml(null));
  onWhitenoiseModeChange();
}

function openEditWhitenoiseModal(id) {
  const cn = _whitenoiseCache.find(x => Number(x.id) === Number(id));
  if (!cn) return;
  openModal(`Edit Whitenoise — ${escapeHtml(cn.panel_name || cn.name || 'Connection')}`, buildWhitenoiseFormHtml(cn));
  onWhitenoiseModeChange();
}

function onWhitenoiseModeChange() {
  const mode = document.getElementById('wn-mode')?.value || 'web_login';
  const hint = document.getElementById('wn-mode-hint');
  const webBox = document.getElementById('wn-web-creds-box');
  const apiBox = document.getElementById('wn-api-creds-box');
  if (webBox) webBox.style.display = mode === 'api_key' ? 'none' : 'block';
  if (apiBox) apiBox.style.display = mode === 'web_login' ? 'none' : 'block';
  if (hint) {
    if (mode === 'web_login') {
      hint.innerHTML = '<i class="fas fa-circle-check" style="color:#16a34a;"></i> <b>Web Panel Auto-Login:</b> Logs directly into <code>https://whitenoise.one</code> using your Email & Password (no API IP-whitelist required, auto-refreshes APPSID session).';
    } else if (mode === 'hybrid') {
      hint.innerHTML = '<i class="fas fa-layer-group" style="color:#6366f1;"></i> <b>Hybrid Mode:</b> Uses Web Auto-Login/Cookie for full inbox sync AND API Key for fast per-number fetch & conversion registration (auto-falls back to Web if API is blocked).';
    } else {
      hint.innerHTML = '<i class="fas fa-key" style="color:#2563eb;"></i> <b>API Key Mode:</b> Queries <code>https://api.whitenoise.one</code> directly. Make sure your VPS outbound IP is whitelisted in your Whitenoise API settings.';
    }
  }
}

function buildWhitenoiseFormHtml(cn) {
  const isEdit = Boolean(cn && cn.id);
  const modeVal = cn?.mode || 'web_login';
  const convVal = cn?.conversion_mode || 'on_client_match';
  return `
    <form id="wn-conn-form" onsubmit="submitWhitenoiseForm(event, ${isEdit ? Number(cn.id) : 'null'})">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Panel Name *</label>
          <input id="wn-panel-name" value="${escapeHtml(cn?.panel_name || cn?.name || 'Whitenoise Main')}" required>
        </div>
        <div class="form-group">
          <label class="form-label">Connection Mode *</label>
          <select id="wn-mode" onchange="onWhitenoiseModeChange()">
            <option value="web_login" ${modeVal === 'web_login' ? 'selected' : ''}>Web Panel Auto-Login (Recommended)</option>
            <option value="hybrid" ${modeVal === 'hybrid' ? 'selected' : ''}>Hybrid (Web Login/Cookie + API Key)</option>
            <option value="api_key" ${modeVal === 'api_key' ? 'selected' : ''}>API Key Only (api.whitenoise.one)</option>
          </select>
        </div>
      </div>
      <div id="wn-mode-hint" style="font-size:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;margin-bottom:12px;color:#334155;"></div>

      <div id="wn-web-creds-box" style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:12px;background:#fcfdff;">
        <div style="font-size:12px;font-weight:700;color:#1e293b;margin-bottom:8px;"><i class="fas fa-globe"></i> Whitenoise Web Panel (Login URL + SMS Location URL)</div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Login URL *</label>
            <input id="wn-web-url" value="${escapeHtml(cn?.web_login_url || cn?.web_url || 'https://whitenoise.one')}" placeholder="https://whitenoise.one">
          </div>
          <div class="form-group">
            <label class="form-label">SMS Location URL *</label>
            <input id="wn-web-sms-url" value="${escapeHtml(cn?.web_sms_url || 'https://whitenoise.one/sms')}" placeholder="https://whitenoise.one/sms">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Whitenoise Account Email</label>
            <input id="wn-web-email" type="email" value="${escapeHtml(cn?.web_email || '')}" placeholder="you@example.com">
          </div>
          <div class="form-group">
            <label class="form-label">Whitenoise Password ${isEdit && cn?.has_web_password ? '(saved — leave blank to keep)' : ''}</label>
            <input id="wn-web-password" type="password" placeholder="${isEdit && cn?.has_web_password ? '••••••••' : 'Whitenoise panel password'}">
          </div>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Manual Session Cookie (optional — auto-handled if Email + Password entered)</label>
          <textarea id="wn-cookie" rows="2" placeholder="${isEdit ? escapeHtml(cn.cookie_masked || 'Leave blank to keep existing cookie') : 'APPSID=...'}" style="width:100%;font-family:monospace;font-size:12px;"></textarea>
        </div>
      </div>

      <div id="wn-api-creds-box" style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:12px;background:#fcfdff;">
        <div style="font-size:12px;font-weight:700;color:#1e293b;margin-bottom:8px;"><i class="fas fa-key"></i> Whitenoise API Settings (api.whitenoise.one)</div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">API Base URL</label>
            <input id="wn-base-url" value="${escapeHtml(cn?.base_url || 'https://api.whitenoise.one')}">
          </div>
          <div class="form-group">
            <label class="form-label">Conversion Registration</label>
            <select id="wn-conv-mode">
              <option value="on_client_match" ${convVal === 'on_client_match' ? 'selected' : ''}>On Client Match (Recommended)</option>
              <option value="always" ${convVal === 'always' ? 'selected' : ''}>Always Register</option>
              <option value="off" ${convVal === 'off' ? 'selected' : ''}>Disabled (Off)</option>
            </select>
          </div>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">API Key ${isEdit && cn?.has_api_key ? '(leave blank to keep existing)' : ''}</label>
          <input id="wn-api-key" placeholder="${isEdit ? escapeHtml(cn.api_key_masked || 'Keep existing') : 'Whitenoise API key'}">
        </div>
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Client Sweep Interval (sec)</label>
          <input id="wn-interval" type="number" min="10" max="1800" value="${Number(cn?.poll_interval_sec || cn?.interval || 240)}">
        </div>
        <div class="form-group">
          <label class="form-label">Pool Sweep Interval (sec, ~9m)</label>
          <input id="wn-pool-interval" type="number" min="60" max="3600" value="${Number(cn?.pool_interval_sec || 540)}">
        </div>
        <div class="form-group">
          <label class="form-label">Request Timeout (ms)</label>
          <input id="wn-timeout" type="number" min="3000" max="60000" value="${Number(cn?.timeout_ms || 15000)}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">User-Agent (optional)</label>
        <input id="wn-ua" value="${escapeHtml(cn?.user_agent || '')}" placeholder="Leave blank for default Chrome User-Agent">
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="wn-submit-btn"><i class="fas fa-save"></i> ${isEdit ? 'Save Changes' : 'Connect Whitenoise'}</button>
      </div>
    </form>
  `;
}

async function submitWhitenoiseForm(event, editId) {
  event.preventDefault();
  const panelName = document.getElementById('wn-panel-name')?.value.trim();
  const mode = document.getElementById('wn-mode')?.value || 'web_login';
  const clientSweep = parseInt(document.getElementById('wn-interval')?.value, 10) || 240;
  const poolSweep = parseInt(document.getElementById('wn-pool-interval')?.value, 10) || 540;
  const payload = {
    name: panelName,
    panel_name: panelName,
    base_url: document.getElementById('wn-base-url')?.value.trim() || 'https://api.whitenoise.one',
    web_url: document.getElementById('wn-web-url')?.value.trim() || 'https://whitenoise.one',
    web_login_url: document.getElementById('wn-web-url')?.value.trim() || 'https://whitenoise.one',
    web_sms_url: document.getElementById('wn-web-sms-url')?.value.trim() || 'https://whitenoise.one/sms',
    mode,
    conversion_mode: document.getElementById('wn-conv-mode')?.value || 'on_client_match',
    interval: clientSweep,
    poll_interval_sec: clientSweep,
    client_interval_sec: clientSweep,
    pool_interval_sec: poolSweep,
    timeout_ms: parseInt(document.getElementById('wn-timeout')?.value, 10) || 15000,
    user_agent: document.getElementById('wn-ua')?.value.trim() || ''
  };
  const apiKey = document.getElementById('wn-api-key')?.value.trim();
  const cookie = document.getElementById('wn-cookie')?.value.trim();
  const webEmail = document.getElementById('wn-web-email')?.value.trim();
  const webPassword = document.getElementById('wn-web-password')?.value || '';

  if (apiKey) payload.api_key = apiKey;
  if (cookie) { payload.cookie = cookie; payload.web_cookie = cookie; }
  if (webEmail !== undefined) payload.web_email = webEmail;
  if (webPassword) payload.web_password = webPassword;

  if (!payload.panel_name) { toast('Panel name is required', 'error'); return; }
  if (!editId) {
    const hasWeb = Boolean(cookie || (webEmail && webPassword));
    if (mode === 'api_key' && !apiKey) { toast('API Key is required for API Key mode', 'error'); return; }
    if (mode === 'web_login' && !hasWeb) { toast('Enter Whitenoise Email + Password (or APPSID Cookie)', 'error'); return; }
    if (mode === 'hybrid' && !hasWeb && !apiKey) { toast('Enter Whitenoise Email + Password, Cookie, or API Key', 'error'); return; }
  }

  const btn = document.getElementById('wn-submit-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Saving...'; }
  try {
    const url = editId ? `/api/whitenoise-connections/${editId}` : '/api/whitenoise-connections';
    const method = editId ? 'PATCH' : 'POST';
    const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
    if (res && !res.error) {
      closeModal();
      toast(editId ? 'Whitenoise connection updated — click Verify to test live.' : 'Whitenoise connection saved — click Verify to test live.', 'success');
      await renderWhitenoisePanels();
    } else {
      toast(res?.error || 'Failed to save connection', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to save connection', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = `<i class="fas fa-save"></i> ${editId ? 'Save Changes' : 'Connect Whitenoise'}`; }
  }
}

async function verifyWhitenoiseConn(id) {
  toast('Testing live Whitenoise connection…', 'info');
  try {
    const res = await apiFetch(`/api/whitenoise-connections/${id}/test-connection`, { method: 'POST', body: JSON.stringify({}) });
    const summary = (res?.checks || []).map(ch => `${ch.ok ? '✓' : '✗'} ${ch.channel}: ${ch.detail}`).join(' | ');
    if (res && res.success) {
      toast(summary || 'Whitenoise connection verified!', 'success');
    } else {
      toast(res?.error || summary || 'Connection verification failed', 'error');
    }
    await renderWhitenoisePanels();
  } catch (err) {
    toast(err.message || 'Connection test failed', 'error');
    await renderWhitenoisePanels();
  }
}

function openTestWhitenoiseModal(id, panelName) {
  openModal(`Test Single Number — ${escapeHtml(panelName)}`, `
    <form onsubmit="submitTestWhitenoise(event, ${Number(id)})">
      <p class="fs-12 text-muted" style="margin-bottom:12px;">Preview SMS directly from Whitenoise for a single number (read-only — CDR 2 is strictly Excel-Only and never ingests live SMS).</p>
      <div class="form-group">
        <label class="form-label">Phone Number *</label>
        <input id="wn-test-number" placeholder="e.g. 923001234567" required>
      </div>
      <input type="hidden" id="wn-test-ingest" value="">
      <div id="wn-test-result" style="margin-bottom:12px;"></div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Close</button>
        <button type="submit" class="btn btn-primary" id="wn-test-btn"><i class="fas fa-vial"></i> Run Test</button>
      </div>
    </form>
  `);
}

async function submitTestWhitenoise(event, id) {
  event.preventDefault();
  const number = document.getElementById('wn-test-number')?.value.trim();
  const ingest = Boolean(document.getElementById('wn-test-ingest')?.checked);
  const resEl = document.getElementById('wn-test-result');
  const btn = document.getElementById('wn-test-btn');
  if (!number) return;
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Testing...'; }
  if (resEl) resEl.innerHTML = '<div class="text-muted fs-12">Querying Whitenoise…</div>';
  try {
    const res = await apiFetch(`/api/whitenoise-connections/${id}/test-number`, {
      method: 'POST',
      body: JSON.stringify({ number, ingest })
    });
    const rows = Array.isArray(res?.messages) ? res.messages : [];
    if (resEl) {
      resEl.innerHTML = `
        <div class="badge ${res?.success ? 'badge-green' : 'badge-red'}" style="margin-bottom:8px;">
          ${res?.success ? `OK (${escapeHtml(res.source || 'whitenoise')}) · ${rows.length} message(s), ${res.ingested || 0} new ingested` : escapeHtml(res?.error || 'Request failed')}
        </div>
        ${res?.api_warning ? `<div class="fs-12 text-muted" style="margin-bottom:6px;"><i class="fas fa-info-circle"></i> API note: ${escapeHtml(res.api_warning)}</div>` : ''}
        ${rows.length ? `<div style="max-height:220px;overflow:auto;border:1px solid #cbd5e1;border-radius:6px;padding:8px;font-size:12px;">
          ${rows.slice(0, 15).map(m => `<div style="border-bottom:1px dashed #e2e8f0;padding:4px 0;">
            <b>${escapeHtml(m.cli || m.sender || m.src || 'CLI')}</b> <span class="text-muted">${escapeHtml(m.timestamp || m.time || '')}</span>
            <div>${escapeHtml(m.message || m.text || '')}</div>
          </div>`).join('')}
        </div>` : ''}
      `;
    }
  } catch (err) {
    if (resEl) resEl.innerHTML = `<div class="text-danger fs-12">${escapeHtml(err.message || 'Test failed')}</div>`;
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-vial"></i> Run Test'; }
  }
}

async function pullWhitenoiseNow(id) {
  toast('Syncing Whitenoise connection…', 'info');
  try {
    const res = await apiFetch(`/api/whitenoise-connections/${id}/pull`, { method: 'POST' });
    if (res && res.success) {
      toast(res.status || `Synced · ${res.pulled || 0} new SMS`, 'success');
    } else {
      toast(res?.error || res?.status || 'Sync completed with error', 'error');
    }
    await renderWhitenoisePanels();
  } catch (err) {
    toast('Failed to pull Whitenoise: ' + err.message, 'error');
  }
}

async function toggleWhitenoiseConn(id, active) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      await apiFetch(`/api/whitenoise-connections/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) });
      toast(active ? 'Whitenoise connection active' : 'Whitenoise connection paused', 'info');
      await (ui ? ui.preserveScroll(() => renderWhitenoisePanels()) : renderWhitenoisePanels());
    } catch (err) {
      toast('Failed to update Whitenoise connection', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `wn-conn-${id}`, silentError: true });
  return run();
}

async function deleteWhitenoiseConn(id, name) {
  window.openProtectedConnDeleteModal({
    title: 'Protected Remove: Whitenoise Connection',
    label: name || `Whitenoise Connection #${id}`,
    endpoint: `/api/whitenoise-connections/${id}`,
    onDone: async () => {
      toast('Whitenoise connection permanently removed.', 'warning');
      await renderWhitenoisePanels();
    }
  });
}

// ════════════════════════════════════════════════════════════════════
//  MY NUMBERS
// ════════════════════════════════════════════════════════════════════

let ZY_OWNER_RANGES = [], ZY_OWNER_AGENTS = [], ZY_OWNER_CLIENTS = [], ZY_OWNER_ALL_NUMS = [], ZY_OWNER_NUMROWS = [];
let ZY_OWNER_RANGE_BY_ID = {}, ZY_OWNER_RANGE_LOOKUP = {}, ZY_OWNER_RATE_LOOKUP = {}, ZY_OWNER_AG_BY_ID = {}, ZY_OWNER_CL_BY_ID = {};

async function renderMyNumbers(page = 1, search = '', status = '', opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    window._zyOwnerNumWorkspace = ws;
    const c = document.getElementById('page-content');
    if (typeof zyCrumb === 'function') {
      zyCrumb([isWnWs ? 'RANGES' : 'Virtual Numbers', isWnWs ? 'Numbers Pool' : 'Manage Numbers Pool']);
    }

    if (typeof window.zyResetMyNumDisplayMode === 'function') window.zyResetMyNumDisplayMode();

    c.innerHTML = `
      <div class="zy-intro">${isWnWs ? 'Manage Whitenoise (Monthly {W}) virtual phone numbers, allocate to Agents, or add new inventory.' : 'Here you can view, filter, and manage virtual phone numbers in the Master Pool, allocate numbers to Agents or Clients, or unallocate back to pool.'}</div>

      <!-- APX Telecom-Switch My Numbers Filter & Actions Card -->
      <div class="apx-card zy-num-card">
        <div class="apx-card-header">
          <div class="apx-card-title">
            <i class="fas fa-filter"></i> Filters &amp; Pool Controls
          </div>
          <div class="apx-card-actions">
            <button type="button" class="apx-btn apx-btn-primary apx-btn-small" onclick="zyOwnerAllocateAll()" data-apx-tooltip="Allocate Selected Numbers">
              <i class="fas fa-user-plus"></i> Allocate
            </button>
            <button type="button" class="apx-btn apx-btn-small" style="background:#0284c7;border-color:#0369a1;color:#ffffff;text-shadow:0 -1px 0 rgba(0,0,0,0.2);" onclick="zyOwnerMoveRangeSelected()" data-apx-tooltip="Move Selected Free Pool Numbers to Another Range">
              <i class="fas fa-right-left"></i> Move
            </button>
            <button type="button" class="apx-btn apx-btn-warning apx-btn-small" onclick="zyOwnerUnassignSelected()" data-apx-tooltip="Unallocate back to Pool">
              <i class="fas fa-rotate-left"></i> Unallocate
            </button>
            <button type="button" class="apx-btn apx-btn-success apx-btn-small" onclick="openAuraAddNumberModal()" data-apx-tooltip="Add Virtual Numbers">
              <i class="fas fa-plus"></i> Add
            </button>
            <button type="button" class="apx-btn apx-btn-danger apx-btn-small" onclick="zyOwnerDeleteSelected()" data-apx-tooltip="Delete Selected">
              <i class="fas fa-trash"></i> Delete
            </button>
          </div>
        </div>
        <div class="apx-card-body" style="padding:14px;">
          <div class="apx-filter-fields-row" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(165px, 1fr));gap:12px;align-items:flex-end;">
            <div style="${isWnWs ? 'display:none;' : ''}">
              <label class="zy-filter-label" for="num-provider-filter" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:5px;">Provider</label>
              <select id="num-provider-filter" class="apx-select" style="width:100%;height:38px;max-height:38px;border:1.5px solid #cbd5e1;border-radius:6px;background:#ffffff;padding:0 10px;font-size:13px;color:#1e293b;box-sizing:border-box;" onchange="zyOwnerNumFilter()">
                <option value="">All Providers</option>
              </select>
            </div>
            <div>
              <label class="zy-filter-label" for="num-range-filter" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:5px;">Range</label>
              <select id="num-range-filter" class="apx-select" style="width:100%;height:38px;max-height:38px;border:1.5px solid #cbd5e1;border-radius:6px;background:#ffffff;padding:0 10px;font-size:13px;color:#1e293b;box-sizing:border-box;" onchange="zyOwnerNumFilter()">
                <option value="">All Ranges</option>
              </select>
            </div>
            <div>
              <label class="zy-filter-label" for="num-agent-filter" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:5px;">Agent</label>
              <select id="num-agent-filter" class="apx-select" style="width:100%;height:38px;max-height:38px;border:1.5px solid #cbd5e1;border-radius:6px;background:#ffffff;padding:0 10px;font-size:13px;color:#1e293b;box-sizing:border-box;" onchange="zyOwnerNumFilter()">
                <option value="">All Agents</option>
              </select>
            </div>
            <div>
              <label class="zy-filter-label" for="num-status" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:5px;">Status</label>
              <select id="num-status" class="apx-select" style="width:100%;height:38px;max-height:38px;border:1.5px solid #cbd5e1;border-radius:6px;background:#ffffff;padding:0 10px;font-size:13px;color:#1e293b;box-sizing:border-box;" onchange="zyOwnerNumFilter()">
                <option value="">All Statuses</option>
                <option value="unassigned">Master Pool (Free)</option>
                <option value="assigned">Assigned</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div>
              <label class="zy-filter-label" for="num-filter" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:5px;">Search Number</label>
              <input type="text" id="num-filter" class="apx-input" placeholder="e.g. 447123, range, agent..." style="width:100%;height:38px;max-height:38px;border:1.5px solid #cbd5e1;border-radius:6px;background:#ffffff;padding:0 10px;font-size:13px;color:#1e293b;box-sizing:border-box;" oninput="zyOwnerNumSearchInput()" onkeydown="if(event.key==='Enter'){event.preventDefault();zyOwnerNumFilter();}">
            </div>
          </div>
          <div class="zy-filter-actions" style="display:flex;gap:8px;align-items:center;margin-top:14px;flex-wrap:wrap;">
            <button type="button" class="zy-btn-blue-solid" style="height:38px;padding:0 22px;font-size:12.5px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;background:#2563eb;color:#ffffff;border:none;cursor:pointer;" onclick="zyOwnerNumFilter()">
              <i class="fas fa-filter"></i> Apply Filter
            </button>
            <button type="button" class="zy-btn-reset" style="height:38px;padding:0 18px;font-size:12.5px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;" onclick="zyOwnerResetNumFilter()" title="Reset Filters">
              <i class="fas fa-undo"></i> Reset Filters
            </button>
          </div>
        </div>
      </div>

      <!-- Table Panel with Toolbar matching Frame 02 -->
      <div class="apx-card zy-panel">
        <div class="apx-card-header zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <div class="apx-card-title">
            <i class="fas fa-hashtag"></i> ${isWnWs ? 'Numbers Pool' : 'Manage Numbers Pool'}
            <span id="owner-numbers-total-badge" class="badge badge-blue" style="margin-left:8px;font-size:11px;display:none;"></span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${typeof window.zyRenderMyNumDisplayControl === 'function' ? window.zyRenderMyNumDisplayControl('zyOwnerOnNumDisplayChange', 'dt-numbers') : ''}
          </div>
        </div>
        <div class="apx-card-body zy-panel-body" id="owner-numbers-body" style="padding:0;"><div class="zy-loading" style="padding:30px;text-align:center;">Loading numbers pool…</div></div>
      </div>
      ${typeof zyRenderFab === 'function' ? zyRenderFab('Need numbers? Tap here', 'zyOwnerAllocateAll()') : ''}
    `;

    const [rangesData, rateCardData, agentsData, providersData] = await Promise.all([
      apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`),
      apiFetch('/api/numbers/rate-card'),
      apiFetch(`/api/agents?limit=5000&workspace=${encodeURIComponent(ws)}`),
      apiFetch('/api/providers').catch(() => ({ data: [] }))
    ]);

    const ranges = ((rangesData && rangesData.data) || (Array.isArray(rangesData) ? rangesData : []))
      .slice().sort((a, b) => String(a.range_name || a.name || a.country || '').localeCompare(String(b.range_name || b.name || b.country || ''), undefined, { sensitivity: 'base' }));
    const rateCard = (rateCardData && rateCardData.data) || (Array.isArray(rateCardData) ? rateCardData : []);
    const agents = ((agentsData && agentsData.data) || (Array.isArray(agentsData) ? agentsData : []))
      .slice().sort((a, b) => String(a.username || a.name || '').localeCompare(String(b.username || b.name || ''), undefined, { sensitivity: 'base' }));
    const providers = (providersData && Array.isArray(providersData.data)) ? providersData.data : [];

    ZY_OWNER_RANGES = ranges;
    ZY_OWNER_AGENTS = agents;
    ZY_OWNER_CLIENTS = [];

    ZY_OWNER_RANGE_BY_ID = {}; ranges.forEach(r => { ZY_OWNER_RANGE_BY_ID[r.id] = r; });
    ZY_OWNER_RANGE_LOOKUP = {}; ranges.forEach(r => { ZY_OWNER_RANGE_LOOKUP[`${r.country}|${r.provider}`] = r; });
    ZY_OWNER_RATE_LOOKUP = {}; rateCard.forEach(r => { ZY_OWNER_RATE_LOOKUP[`${r.country}|${r.provider}`] = r; });
    ZY_OWNER_AG_BY_ID = {}; agents.forEach(a => { ZY_OWNER_AG_BY_ID[a.id] = a.username; });
    ZY_OWNER_CL_BY_ID = {};

    // Populate Provider Filter (Owner-only)
    const provSel = document.getElementById('num-provider-filter');
    if (provSel) {
      const provNames = new Set();
      providers.forEach(p => { const nm = String(p.name || p.provider_name || '').trim(); if (nm) provNames.add(nm); });
      ranges.forEach(r => { const nm = String(r.provider || '').trim(); if (nm) provNames.add(nm); });
      const sortedProvs = Array.from(provNames).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      provSel.innerHTML = '<option value="">All Providers</option>' + sortedProvs.map(nm =>
        `<option value="${escapeHtml(nm)}">${escapeHtml(nm)}</option>`
      ).join('');
    }

    // Populate Range Filter (A-Z)
    const rangeSel = document.getElementById('num-range-filter');
    if (rangeSel) {
      rangeSel.innerHTML = '<option value="">All Ranges</option>' + ranges.map(r => {
        const rName = r.range_name || r.name || r.country || 'Range';
        const extra = r.prefix ? ` (${r.prefix})` : '';
        return `<option value="${escapeHtml(String(r.id))}">${escapeHtml(rName + extra)}</option>`;
      }).join('');
    }

    // Populate Agent Filter (A-Z)
    const agSel = document.getElementById('num-agent-filter');
    if (agSel) {
      agSel.innerHTML = '<option value="">All Agents</option>' + agents.map(a => `<option value="${escapeHtml(String(a.id))}">${escapeHtml(a.username || '')}</option>`).join('');
    }

    if (search) {
      const fEl = document.getElementById('num-filter');
      if (fEl) fEl.value = search;
    }
    if (status) {
      const sEl = document.getElementById('num-status');
      if (sEl) sEl.value = status;
    }

    await zyOwnerLoadNumbers(page || 1);
  } catch (err) {
    console.error('My Numbers error:', err);
    toast('Failed to load numbers', 'error');
  }
}

async function zyOwnerLoadNumbers(targetPage = 1) {
  const bodyEl = document.getElementById('owner-numbers-body');
  if (!bodyEl) return;

  if (window._zyOwnerNumAbort) {
    try { window._zyOwnerNumAbort.abort(); } catch (_) {}
  }
  window._zyOwnerNumAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const reqSignal = window._zyOwnerNumAbort ? window._zyOwnerNumAbort.signal : undefined;

  const provVal = document.getElementById('num-provider-filter')?.value || '';
  const rangeVal = document.getElementById('num-range-filter')?.value || '';
  const agVal = document.getElementById('num-agent-filter')?.value || '';
  const statusVal = document.getElementById('num-status')?.value || '';
  const searchVal = (document.getElementById('num-filter')?.value || '').trim();
  const perPage = Number(window._zyOwnerNumLimit) || 25;

  if (!window._zyOwnerNumSort) {
    window._zyOwnerNumSort = { col: 0, dir: -1, sortKey: 'date' };
  }
  const activeSort = window._zyOwnerNumSort;

  const ws = window._zyOwnerNumWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const params = new URLSearchParams();
  params.set('workspace', ws);
  params.set('page', String(Math.max(1, parseInt(targetPage, 10) || 1)));
  params.set('limit', String(perPage));
  if (provVal) params.set('provider', provVal);
  if (rangeVal) params.set('range', rangeVal);
  if (agVal) params.set('agent_id', agVal);
  if (statusVal) params.set('status', statusVal);
  if (searchVal) params.set('search', searchVal);
  if (activeSort.sortKey) {
    params.set('sort_by', activeSort.sortKey);
    params.set('sort_dir', activeSort.dir === 1 ? 'asc' : 'desc');
  }

  bodyEl.innerHTML = '<div class="zy-loading" style="padding:30px;text-align:center;">Loading numbers…</div>';

  try {
    const res = await apiFetch(`/api/numbers?${params.toString()}`, { signal: reqSignal });
    if (!res) return;

    const numbers = Array.isArray(res.data) ? res.data : [];
    const total = Number(res.total != null ? res.total : numbers.length);
    const totalPages = Math.max(1, Number(res.total_pages) || Math.ceil(total / perPage));
    const currentPage = Math.max(1, Math.min(Number(res.page) || targetPage || 1, totalPages));

    window._zyOwnerNumPage = currentPage;
    window._zyOwnerNumLastMeta = { numbers, total, totalPages, currentPage, perPage };
    ZY_OWNER_ALL_NUMS = numbers;
    window._currentNumbersList = numbers;

    const badge = document.getElementById('owner-numbers-total-badge');
    if (badge) {
      badge.textContent = `${total.toLocaleString()} number${total === 1 ? '' : 's'}`;
      badge.style.display = 'inline-flex';
    }

    zyOwnerRenderNumbersTable();
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.error('My Numbers load error:', err);
    bodyEl.innerHTML = '<div class="zy-empty" style="padding:30px;text-align:center;color:#ef4444;">Failed to load numbers pool. Please try again.</div>';
  }
}

window.zyOwnerOnNumDisplayChange = function(mode) {
  if (typeof window.zySetMyNumDisplayMode === 'function') {
    window.zySetMyNumDisplayMode(mode, () => zyOwnerRenderNumbersTable());
  }
};

function zyOwnerRenderNumbersTable() {
  const bodyEl = document.getElementById('owner-numbers-body');
  const meta = window._zyOwnerNumLastMeta;
  if (!bodyEl || !meta) return;
  const { numbers, total, totalPages, currentPage, perPage } = meta;

  const rows = (numbers || []).map(n => {
    const rInfo = (n.range_id && ZY_OWNER_RANGE_BY_ID[n.range_id]) || ZY_OWNER_RANGE_LOOKUP[`${n.country}|${n.provider}`] || null;
    const rateInfo = ZY_OWNER_RATE_LOOKUP[`${n.country}|${n.provider}`] || null;

    // Agents column: show ONLY the Agent username (never client username or extra tags)
    let agentVal = '';
    if (n.agent_id && ZY_OWNER_AG_BY_ID[n.agent_id]) {
      agentVal = ZY_OWNER_AG_BY_ID[n.agent_id];
    } else if (n.agent_username && String(n.agent_username).trim()) {
      agentVal = String(n.agent_username).trim();
    } else if (n.agent && !['unassigned', 'unallocated', '—', '-'].includes(String(n.agent).trim().toLowerCase())) {
      agentVal = String(n.agent).trim();
    }
    const agentHtml = agentVal ? `<span class="fw-600">${escapeHtml(agentVal)}</span>` : '—';

    const dateCell = typeof zyFormatNumberDateCell === 'function'
      ? zyFormatNumberDateCell(n, 'owner')
      : { v: String(n.assigned_at || n.created_at || n.created || '').slice(0, 10), h: String(n.assigned_at || n.created_at || n.created || '—').slice(0, 10) };

    const rangeDisplayName = n.range_name || n.range_label || rInfo?.range_name || rInfo?.name || n.country || '—';
    const rawPrefix = rInfo?.prefix || n.prefix || '';
    const prefixClean = String(rawPrefix).trim().replace(/^\++/, '');
    const prefixDisplay = prefixClean || '—';
    const cleanNumber = String(n.number || '').trim().replace(/^\++/, '');
    const displayNumber = typeof window.zyFormatMyNumberDisplay === 'function'
      ? window.zyFormatMyNumberDisplay(cleanNumber, prefixClean)
      : cleanNumber;
    const carrierCost = (rInfo?.cost ?? rInfo?.company_cost ?? rateInfo?.buy_rate ?? n.cost) ?? 0;
    const agentPayout = (rInfo?.payout ?? rateInfo?.sell_rate ?? n.agent_rate ?? n.payout) ?? 0;
    const isAssigned = !!(n.client_id || n.agent_id);

    const isBlockedNum = String(n.status || '').toLowerCase() === 'blocked' || Boolean(n.owner_reclaimed) || Boolean(n.reclaimed_by_lamix) || Boolean(n.lamix_blocked) || Boolean(n.manual_blocked);
    const isWnNum = Boolean(
      n.is_whitenoise ||
      (rInfo && rInfo.is_whitenoise) ||
      String(n.provider || (rInfo && rInfo.provider) || '').toLowerCase().includes('whitenoise') ||
      String(n.payout_schedule || (rInfo && rInfo.payout_schedule) || '').toLowerCase() === 'monthly30_5' ||
      String(n.payterm || (rInfo && rInfo.payterm) || '').toLowerCase() === 'monthly'
    );
    const rawNumBox = typeof zyRenderNumberCopyBox === 'function'
      ? zyRenderNumberCopyBox(displayNumber, { isWn: isWnNum })
      : `<span class="monospace fw-600${isWnNum ? ' zy-wn-number' : ''}">${escapeHtml(displayNumber || '—')}</span>`;
    const numBox = isBlockedNum
      ? `<span style="font-family:monospace;font-weight:800;color:#dc2626;background:#fef2f2;padding:3px 7px;border-radius:6px;border:1px solid #fecaca;display:inline-flex;align-items:center;gap:5px;"><i class="fas fa-ban" style="font-size:11px;"></i>${escapeHtml(displayNumber || '—')}</span>`
      : rawNumBox;
    const blockedTag = n.owner_reclaimed ? 'Owner Reclaimed' : (n.lamix_blocked ? 'Lamix Blocked' : (n.reclaimed_by_lamix ? 'Lamix Reclaimed' : 'Blocked'));
    const statusCell = isBlockedNum
      ? `<span class="badge badge-red" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-weight:700;"><i class="fas fa-ban"></i> ${blockedTag}</span>`
      : statusBadge(n.status || 'active');
    const rangeCellHtml = isBlockedNum
      ? `<span style="color:#dc2626;font-weight:700;">${escapeHtml(rangeDisplayName)}</span>`
      : (isWnNum ? `<span class="zy-wn-range-name">${escapeHtml(rangeDisplayName)}</span>` : escapeHtml(rangeDisplayName));
    const providerName = String((rInfo && rInfo.provider) || n.provider || 'Manual').trim() || 'Manual';
    const providerCellHtml = `<span style="display:inline-flex;align-items:center;gap:4px;font-weight:700;font-size:11.5px;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;padding:2px 8px;border-radius:6px;white-space:nowrap;">${escapeHtml(providerName)}</span>`;
    const r = [
      dateCell,
      { v: providerName, h: providerCellHtml },
      { v: rangeDisplayName, h: rangeCellHtml },
      escapeHtml(prefixDisplay),
      { v: displayNumber, h: numBox },
      { v: agentVal || '—', h: agentHtml },
      `$ ${carrierCost}`,
      `$ ${agentPayout}`,
      { v: '', h: `<span style="font-size:11px;color:var(--text-muted);">SD: <b>${n.sd_limit ?? 0}</b> | OTP: <b>${n.otp_limit ?? 0}</b></span>` },
      statusCell,
      { v: '', h: `<div style="display:inline-flex;gap:4px;align-items:center;justify-content:center;">` +
        (isAssigned
          ? `<button class="zy-rowbtn" onclick="zyOwnerUnassignOne(${n.id})" title="Unallocate back to Master Pool">${typeof zyImg === 'function' ? zyImg('btn_row_x') : '<i class="fas fa-rotate-left"></i>'}</button>`
          : `<button class="zy-rowbtn" onclick="zyOwnerAllocateOne(${n.id})" title="Allocate to Agent">${typeof zyImg === 'function' ? zyImg('btn_alloc') : '<i class="fas fa-user-plus"></i>'}</button>` +
            (!isBlockedNum ? `<button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#0284c7;border-color:#bae6fd;background:#f0f9ff;width:26px;height:25px;border-radius:4px;" onclick="zyOwnerMoveRangeOne(${n.id})" title="Move Free Pool Number to Another Range"><i class="fas fa-right-left"></i></button>` : '')) +
        `<button class="zy-rowbtn" onclick="zyOwnerDeleteOne(${n.id},'${cleanNumber.replace(/'/g, "\\'")}')" title="Delete Number">${typeof zyImg === 'function' ? zyImg('btn_unassign') : '<i class="fas fa-trash"></i>'}</button>` +
        `</div>` }
    ];
    r.__id = n.id;
    r.__raw = n;
    return r;
  });

  ZY_OWNER_NUMROWS = rows;
  if (typeof zyDT2 === 'function') {
    const activeSort = window._zyOwnerNumSort || { col: 0, dir: -1, sortKey: 'date' };
    const sortKeys = ['date', 'provider', 'range', 'prefix', 'number', 'agent', 'cost', 'payout', null, 'status', null];
    bodyEl.innerHTML = zyDT2('dt-numbers', {
      cols: ['Date', 'Provider', 'Range', 'Prefix', 'Number', 'Agents', 'Cost', 'Payout', 'Limits', 'Status', 'Action'],
      rows,
      hiddenCols: { 1: true },
      sortKeys,
      sort: activeSort.col,
      dir: activeSort.dir,
      check: true,
      perPage,
      serverMode: true,
      totalRecords: total,
      totalPages,
      page: currentPage,
      onPageChange: (p) => zyOwnerLoadNumbers(p),
      onSortChange: (colIdx, dirVal, sortKey) => {
        window._zyOwnerNumSort = { col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'date' };
        zyOwnerLoadNumbers(1);
      },
      onSizeChange: (s) => {
        window._zyOwnerNumLimit = s;
        zyOwnerLoadNumbers(1);
      }
    });
    if (typeof zy2Render === 'function') zy2Render('dt-numbers');
  } else {
    bodyEl.innerHTML = '<div class="zy-empty-state">Data engine ready.</div>';
  }
}

function zyOwnerNumSearchInput() {
  if (window._zyOwnerNumSearchTimer) clearTimeout(window._zyOwnerNumSearchTimer);
  window._zyOwnerNumSearchTimer = setTimeout(() => {
    zyOwnerLoadNumbers(1);
  }, 280);
}

function zyOwnerNumFilter() {
  if (window._zyOwnerNumSearchTimer) clearTimeout(window._zyOwnerNumSearchTimer);
  zyOwnerLoadNumbers(1);
}

function zyOwnerResetNumFilter() {
  if (window._zyOwnerNumSearchTimer) clearTimeout(window._zyOwnerNumSearchTimer);
  const p = document.getElementById('num-provider-filter'); if (p) p.value = '';
  const r = document.getElementById('num-range-filter'); if (r) r.value = '';
  const a = document.getElementById('num-agent-filter'); if (a) a.value = '';
  const c = document.getElementById('num-client-filter'); if (c) c.value = '';
  const s = document.getElementById('num-status'); if (s) s.value = '';
  const f = document.getElementById('num-filter'); if (f) f.value = '';

  zyOwnerLoadNumbers(1);
  toast('Filters reset', 'info');
}

function zyOwnerAllocateAll() {
  const ids = typeof zy2Checked === 'function' ? zy2Checked('dt-numbers') : [];
  if (!ids.length) {
    toast('Please select numbers from the table first', 'warning');
    return;
  }
  const picked = (ZY_OWNER_ALL_NUMS || []).filter(n => ids.includes(String(n.id))).map(n => n.number || n.id);

  const modalHtml = `
    <div style="font-size:13px;line-height:1.5;">
      <label class="zy-lbl" style="font-weight:700;margin-bottom:4px;display:block;">Selected Numbers (${picked.length})</label>
      <div class="zy-numlist" style="max-height:85px;overflow-y:auto;background:#f8fafc;padding:8px 10px;border:1px solid #cbd5e1;border-radius:4px;font-size:12px;margin-bottom:12px;color:#334155;word-break:break-all;">
        ${picked.length ? picked.join(', ') : 'No numbers selected'}
      </div>

      <input type="hidden" id="al-owner-type" value="agent">

      <div id="al-owner-ag-wrap">
        <label class="zy-lbl" style="font-weight:700;margin-bottom:4px;display:block;">Select Agent *</label>
        <select id="al-owner-agent" class="zy-input" style="height:34px;margin-bottom:12px;">
          <option value="">— Select Agent —</option>
          ${(ZY_OWNER_AGENTS || []).filter(a => a.status !== 'inactive').map(a => `<option value="${a.id}">${escapeHtml(mUsername(a))}</option>`).join('')}
        </select>
      </div>

      <label class="zy-lbl" style="font-weight:700;margin-bottom:4px;display:block;">Payterm</label>
      ${(() => {
        const isWn = (window._zyOwnerNumWorkspace === 'whitenoise') || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise());
        return `<select id="al-owner-pay" class="zy-input" style="height:34px;margin-bottom:12px;">
          ${isWn
            ? `<option value="Monthly" selected>Monthly (30/5) {W} — 5 Day Hold</option>`
            : `<option value="Weekly" selected>Weekly (7/3) — 3 Day Hold</option>`}
        </select>`;
      })()}
    </div>
  `;

  const footerHtml = `
    <button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button class="zy-btn-blue" onclick="zyDoOwnerAllocate(${JSON.stringify(ids).replace(/"/g, '&quot;')})"><i class="fas fa-user-plus" style="margin-right:4px;"></i> Allocate Now</button>
  `;

  if (typeof zyModal === 'function') {
    zyModal(`Allocate ${ids.length} Number(s)`, modalHtml, footerHtml);
  } else {
    openModal(`Allocate ${ids.length} Number(s)`, modalHtml + `<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">${footerHtml}</div>`);
  }
}

function mUsername(u) { return u && u.username ? u.username : ''; }

function zyToggleOwnerTargetType() {
  const type = document.getElementById('al-owner-type')?.value || 'agent';
  const agWrap = document.getElementById('al-owner-ag-wrap');
  const clWrap = document.getElementById('al-owner-cl-wrap');
  if (agWrap) agWrap.style.display = type === 'agent' ? 'block' : 'none';
  if (clWrap) clWrap.style.display = type === 'client' ? 'block' : 'none';
}

async function zyDoOwnerAllocate(ids) {
  const type = document.getElementById('al-owner-type')?.value || 'agent';
  const targetId = document.getElementById(`al-owner-${type === 'agent' ? 'agent' : 'client'}`)?.value;
  const payterm = document.getElementById('al-owner-pay')?.value || 'Weekly';

  if (!targetId) {
    toast(`Please select a ${type}`, 'error');
    return;
  }
  if (!ids || !ids.length) {
    toast('No numbers selected', 'error');
    return;
  }

  try {
    const payload = {
      number_ids: ids.map(Number),
      target_type: type,
      target_id: Number(targetId),
      payterm,
      notes: 'Allocated from Owner panel'
    };
    if (type === 'agent') payload.agent_id = Number(targetId);
    if (type === 'client') payload.client_id = Number(targetId);

    const res = await apiFetch('/api/numbers/bulk-assign-many', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    closeModal();
    toast(`✅ Allocated ${res?.assigned || ids.length} number(s) to ${type}!`, 'success');
    zyOwnerLoadNumbers(window._zyOwnerNumPage || 1);
  } catch (err) {
    console.error(err);
    toast(err?.message || 'Failed to allocate numbers', 'error');
  }
}

function zyOwnerAllocateOne(numberId) {
  const n = (ZY_OWNER_ALL_NUMS || []).find(x => x.id === numberId || String(x.id) === String(numberId)) || {};
  const numStr = n.number || numberId;

  const modalHtml = `
    <div style="font-size:13px;line-height:1.5;">
      <div style="margin-bottom:12px;padding:8px 10px;background:#f8fafc;border-radius:4px;border:1px solid #cbd5e1;font-weight:600;">
        Number: <span class="monospace" style="color:var(--brand-primary,#166534);">${numStr}</span>
      </div>

      <input type="hidden" id="al-single-type" value="agent">

      <div id="al-single-ag-wrap">
        <label class="zy-lbl" style="font-weight:700;margin-bottom:4px;display:block;">Select Agent *</label>
        <select id="al-single-ag" class="zy-input" style="height:34px;margin-bottom:12px;">
          <option value="">— Select Agent —</option>
          ${(ZY_OWNER_AGENTS || []).filter(a => a.status !== 'inactive').map(a => `<option value="${a.id}">${escapeHtml(a.username)}</option>`).join('')}
        </select>
      </div>

      <label class="zy-lbl" style="font-weight:700;margin-bottom:4px;display:block;">Payterm</label>
      ${(() => {
        const isWn = Boolean(n.is_whitenoise) || (window._zyOwnerNumWorkspace === 'whitenoise') || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise());
        return `<select id="al-single-pay" class="zy-input" style="height:34px;margin-bottom:12px;">
          ${isWn
            ? `<option value="Monthly" selected>Monthly (30/5) {W} — 5 Day Hold</option>`
            : `<option value="Weekly" selected>Weekly (7/3) — 3 Day Hold</option>`}
        </select>`;
      })()}
    </div>
  `;

  const footerHtml = `
    <button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button class="zy-btn-blue" onclick="zyDoOwnerAllocateOne(${numberId})"><i class="fas fa-user-plus" style="margin-right:4px;"></i> Allocate</button>
  `;

  if (typeof zyModal === 'function') {
    zyModal(`Allocate Number — ${numStr}`, modalHtml, footerHtml);
  } else {
    openModal(`Allocate Number — ${numStr}`, modalHtml + `<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">${footerHtml}</div>`);
  }
}

function zyToggleSingleTargetType() {
  const type = document.getElementById('al-single-type')?.value || 'agent';
  const agWrap = document.getElementById('al-single-ag-wrap');
  const clWrap = document.getElementById('al-single-cl-wrap');
  if (agWrap) agWrap.style.display = type === 'agent' ? 'block' : 'none';
  if (clWrap) clWrap.style.display = type === 'client' ? 'block' : 'none';
}

async function zyDoOwnerAllocateOne(numberId) {
  const type = document.getElementById('al-single-type')?.value || 'agent';
  const targetId = document.getElementById(`al-single-${type === 'agent' ? 'ag' : 'cl'}`)?.value;
  const payterm = document.getElementById('al-single-pay')?.value || 'Weekly';

  if (!targetId) {
    toast(`Please select a ${type}`, 'error');
    return;
  }

  try {
    const payload = { target_type: type, target_id: Number(targetId), payterm };
    if (type === 'agent') payload.agent_id = Number(targetId);
    if (type === 'client') payload.client_id = Number(targetId);

    const res = await apiFetch(`/api/numbers/${numberId}/assign`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.error) {
      toast(res.error, 'error');
    } else {
      closeModal();
      toast('✅ Number allocated successfully!', 'success');
      zyOwnerLoadNumbers(window._zyOwnerNumPage || 1);
    }
  } catch (err) {
    console.error(err);
    toast('Failed to allocate number', 'error');
  }
}

async function zyOwnerUnassignSelected() {
  const ids = typeof zy2Checked === 'function' ? zy2Checked('dt-numbers') : [];
  if (!ids.length) {
    toast('Please select numbers from the table first', 'warning');
    return;
  }
  if (!(await zyConfirm(`Unallocate ${ids.length} selected number(s) back to the Master Pool?`, { title: 'Unallocate Numbers', confirmLabel: 'Unallocate' }))) return;

  try {
    const res = await apiFetch('/api/numbers/bulk-unassign-many', {
      method: 'POST',
      body: JSON.stringify({ number_ids: ids.map(Number) })
    });
    toast(`✅ Unallocated ${res?.revoked || ids.length} number(s) to Master Pool`, 'warning');
    zyOwnerLoadNumbers(window._zyOwnerNumPage || 1);
  } catch (err) {
    console.error(err);
    toast('Failed to unallocate numbers', 'error');
  }
}

async function zyOwnerUnassignOne(numberId) {
  if (!(await zyConfirm('Unallocate this number back to Master Pool?', { title: 'Unallocate Number', confirmLabel: 'Unallocate' }))) return;
  try {
    const res = await apiFetch(`/api/numbers/${numberId}/unassign`, { method: 'POST' });
    if (res && (res.success || res.id)) {
      toast('✅ Number unallocated to Master Pool', 'warning');
      zyOwnerLoadNumbers(window._zyOwnerNumPage || 1);
    } else {
      toast(res?.error || 'Failed to unallocate number', 'error');
    }
  } catch (err) {
    console.error(err);
    toast('Failed to unallocate number', 'error');
  }
}

async function zyOwnerDeleteSelected() {
  const ids = typeof zy2Checked === 'function' ? zy2Checked('dt-numbers') : [];
  if (!ids.length) {
    toast('Please select numbers from the table first', 'warning');
    return;
  }
  if (!(await zyConfirm(`Permanently delete ${ids.length} selected number(s)? This cannot be undone.`, { title: 'Delete Numbers', confirmLabel: 'Delete', danger: true }))) return;

  try {
    const res = await apiFetch('/api/numbers/bulk-delete-many', {
      method: 'POST',
      body: JSON.stringify({ number_ids: ids.map(Number) })
    });
    toast(`🗑️ Permanently deleted ${res?.deleted ?? ids.length} number(s)`, 'warning');
    zyOwnerLoadNumbers(window._zyOwnerNumPage || 1);
  } catch (err) {
    console.error(err);
    toast('Failed to delete numbers', 'error');
  }
}

async function zyOwnerDeleteOne(numberId, numStr) {
  const displayNum = numStr || numberId;
  if (!(await zyConfirm(`Permanently delete number ${displayNum}? This cannot be undone.`, { title: 'Delete Number', confirmLabel: 'Delete', danger: true }))) return;

  try {
    const res = await apiFetch(`/api/numbers/${encodeURIComponent(numberId)}`, { method: 'DELETE' });
    if (!res) return;
    toast('🗑️ Number permanently deleted', 'warning');
    zyOwnerLoadNumbers(window._zyOwnerNumPage || 1);
  } catch (err) {
    console.error(err);
    toast('Failed to delete number', 'error');
  }
}

function _zyIsOwnerFreePoolNum(n) {
  if (!n) return false;
  if (n.agent_id || n.client_id) return false;
  const st = String(n.status || 'active').trim().toLowerCase();
  if (st === 'blocked' || n.owner_reclaimed || n.reclaimed_by_lamix || n.lamix_blocked || n.manual_blocked) return false;
  const usr = String(n.user || '').trim().toLowerCase();
  if (usr && usr !== 'unassigned' && usr !== 'unallocated') return false;
  return true;
}

function zyOwnerMoveRangeSelected() {
  const ids = typeof zy2Checked === 'function' ? zy2Checked('dt-numbers') : [];
  if (!ids.length) {
    toast('Please select Free Pool numbers from the table first', 'warning');
    return;
  }
  zyOwnerOpenMoveRangeModal(ids);
}

function zyOwnerMoveRangeOne(numberId) {
  if (numberId == null) return;
  zyOwnerOpenMoveRangeModal([numberId]);
}

async function zyOwnerOpenMoveRangeModal(rawIds) {
  const requestedIds = Array.from(new Set((Array.isArray(rawIds) ? rawIds : []).map(v => String(v).trim()).filter(Boolean)));
  if (!requestedIds.length) {
    toast('Please select Free Pool numbers first', 'warning');
    return;
  }

  const byId = new Map((ZY_OWNER_ALL_NUMS || []).map(n => [String(n.id), n]));
  const eligibleIds = [];
  const eligibleNums = [];
  let excludedNonFreeCount = 0;

  requestedIds.forEach(idStr => {
    const rec = byId.get(idStr);
    if (!rec) {
      eligibleIds.push(Number(idStr) || idStr);
      return;
    }
    if (_zyIsOwnerFreePoolNum(rec)) {
      eligibleIds.push(Number(rec.id) || rec.id);
      eligibleNums.push(rec);
    } else {
      excludedNonFreeCount++;
    }
  });

  if (!eligibleIds.length) {
    toast('Only Free Pool (unallocated, non-blocked) numbers can be moved to another range.', 'warning');
    return;
  }

  let ranges = Array.isArray(ZY_OWNER_RANGES) ? ZY_OWNER_RANGES.slice() : [];
  let hasRatePin = false;
  try {
    const [rangesRes, meRes] = await Promise.all([
      apiFetch('/api/numbers/sms-ranges', { silent: true }).catch(() => null),
      apiFetch('/api/auth/me', { silent: true }).catch(() => null)
    ]);
    const freshRanges = (rangesRes && rangesRes.data) || (Array.isArray(rangesRes) ? rangesRes : null);
    if (Array.isArray(freshRanges) && freshRanges.length) {
      ranges = freshRanges;
      ZY_OWNER_RANGES = freshRanges.slice().sort((a, b) => String(a.range_name || a.name || a.country || '').localeCompare(String(b.range_name || b.name || b.country || ''), undefined, { sensitivity: 'base' }));
      ZY_OWNER_RANGE_BY_ID = {};
      ZY_OWNER_RANGES.forEach(r => { ZY_OWNER_RANGE_BY_ID[r.id] = r; });
    }
    if (meRes && typeof meRes.has_rate_pin === 'boolean') {
      hasRatePin = meRes.has_rate_pin;
    }
  } catch (_) {}

  ranges = (ranges || []).slice().sort((a, b) => String(a.range_name || a.name || a.country || '').localeCompare(String(b.range_name || b.name || b.country || ''), undefined, { sensitivity: 'base' }));
  if (!ranges.length) {
    toast('No destination ranges available. Please create a range first.', 'warning');
    return;
  }

  const currentRangeIds = new Set(eligibleNums.map(n => n.range_id != null ? String(n.range_id) : '').filter(Boolean));
  const singleSourceRangeId = currentRangeIds.size === 1 ? Array.from(currentRangeIds)[0] : '';
  const sourceLabels = Array.from(new Set(eligibleNums.map(n => String(n.range_name || n.range_label || n.country || (n.range_id ? `Range #${n.range_id}` : 'Pool')).trim()).filter(Boolean)));
  const previewNumbersText = eligibleNums.slice(0, 40).map(n => escapeHtml(String(n.number || n.id))).join(', ')
    + (eligibleNums.length > 40 ? `, +${eligibleNums.length - 40} more` : '');

  window._zyMoveRangeState = {
    ids: eligibleIds,
    rangesById: Object.fromEntries(ranges.map(r => [String(r.id), r])),
    hasRatePin,
    forgotMode: false
  };

  const rangeOptionsHtml = ranges.map(r => {
    const resolved = typeof zyResolveRangePaytermRates === 'function' ? zyResolveRangePaytermRates(r) : { isWn: Boolean(r.is_whitenoise), primaryPayterm: r.payterm || 'Weekly' };
    const rName = r.range_name || r.name || r.country || `Range #${r.id}`;
    const pfx = r.prefix ? ` (${r.prefix})` : '';
    const sch = resolved.isWn ? ' [Monthly 30/5 {W}]' : ' [Weekly 7/3]';
    const curTag = singleSourceRangeId && String(r.id) === singleSourceRangeId ? ' — Current Range' : '';
    return `<option value="${escapeHtml(String(r.id))}">${escapeHtml(rName + pfx + sch + curTag)}</option>`;
  }).join('');

  const pinSectionHtml = hasRatePin ? `
    <div id="zy-move-pin-verify-box" style="margin-top:12px;padding:12px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
        <label for="zy-move-range-pin" class="form-label" style="font-size:12px;font-weight:700;color:#0f172a;margin:0;">
          <i class="fas fa-shield-halved" style="color:#0284c7;margin-right:5px;"></i>Security PIN Required *
        </label>
        <button type="button" class="btn btn-outline btn-xs" onclick="zyToggleMovePinForgot(true)" style="font-size:11px;padding:2px 8px;">
          Forgot PIN?
        </button>
      </div>
      <input type="password" id="zy-move-range-pin" class="form-control monospace" maxlength="12" autocomplete="off"
             placeholder="Enter your Security PIN" style="width:100%;height:38px;font-size:15px;letter-spacing:3px;font-weight:700;">
      <div style="font-size:11px;color:#64748b;margin-top:5px;">Select destination range, enter PIN, and press <strong>Enter</strong> to move.</div>
    </div>
    <div id="zy-move-pin-forgot-box" style="display:none;margin-top:12px;padding:12px;border:1px solid #fed7aa;border-radius:8px;background:#fff7ed;">
      <div style="font-size:12px;color:#9a3412;font-weight:700;margin-bottom:8px;">
        <i class="fas fa-key" style="margin-right:5px;"></i>Reset Forgotten Security PIN
      </div>
      <div class="form-group" style="margin-bottom:8px;">
        <label class="form-label" for="zy-move-fgt-pwd" style="font-size:11px;font-weight:700;">Account Login Password *</label>
        <input type="password" id="zy-move-fgt-pwd" class="form-control" placeholder="Enter login password" autocomplete="current-password" style="width:100%;height:34px;">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
        <div>
          <label class="form-label" for="zy-move-fgt-new" style="font-size:11px;font-weight:700;">New PIN (4–12 chars) *</label>
          <input type="password" id="zy-move-fgt-new" class="form-control monospace" minlength="4" maxlength="12" placeholder="New PIN" autocomplete="new-password" style="width:100%;height:34px;">
        </div>
        <div>
          <label class="form-label" for="zy-move-fgt-conf" style="font-size:11px;font-weight:700;">Confirm PIN *</label>
          <input type="password" id="zy-move-fgt-conf" class="form-control monospace" minlength="4" maxlength="12" placeholder="Repeat PIN" autocomplete="new-password" style="width:100%;height:34px;">
        </div>
      </div>
      <button type="button" class="btn btn-outline btn-xs" onclick="zyToggleMovePinForgot(false)" style="font-size:11px;padding:2px 8px;">
        Back to Enter PIN
      </button>
    </div>
  ` : `
    <div id="zy-move-pin-setup-box" style="margin-top:12px;padding:12px;border:1px solid #bfdbfe;border-radius:8px;background:#eff6ff;">
      <div style="font-size:12px;color:#1e3a8a;font-weight:700;margin-bottom:6px;">
        <i class="fas fa-shield-halved" style="margin-right:5px;"></i>Create Your Security PIN (One-Time Setup)
      </div>
      <div style="font-size:11.5px;color:#1e40af;margin-bottom:10px;line-height:1.4;">
        Moving Free Pool numbers between ranges is protected by your personal Security PIN (4–12 characters). Create it below and press <strong>Enter</strong> to save PIN &amp; move numbers.
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div>
          <label class="form-label" for="zy-move-pin-new" style="font-size:11px;font-weight:700;">New Security PIN *</label>
          <input type="password" id="zy-move-pin-new" class="form-control monospace" minlength="4" maxlength="12" placeholder="4–12 chars" autocomplete="new-password" style="width:100%;height:36px;">
        </div>
        <div>
          <label class="form-label" for="zy-move-pin-conf" style="font-size:11px;font-weight:700;">Confirm Security PIN *</label>
          <input type="password" id="zy-move-pin-conf" class="form-control monospace" minlength="4" maxlength="12" placeholder="Repeat PIN" autocomplete="new-password" style="width:100%;height:36px;">
        </div>
      </div>
    </div>
  `;

  openModal(`Move Free Pool Numbers (${eligibleIds.length})`, `
    <form id="zy-move-range-form" onsubmit="zyDoOwnerMoveRange(event)" autocomplete="off">
      ${excludedNonFreeCount > 0 ? `
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:8px 10px;margin-bottom:10px;font-size:12px;color:#92400e;font-weight:600;">
          <i class="fas fa-circle-info" style="margin-right:5px;"></i>
          ${excludedNonFreeCount} assigned or blocked number(s) were excluded. Only <strong>${eligibleIds.length}</strong> Free Pool number(s) will be moved.
        </div>
      ` : ''}

      <div style="margin-bottom:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;flex-wrap:wrap;">
          <label class="form-label" style="font-size:11.5px;font-weight:700;margin:0;color:#334155;">
            Selected Free Pool Numbers (${eligibleIds.length})
          </label>
          ${sourceLabels.length ? `<span style="font-size:11px;color:#64748b;">From: <strong>${escapeHtml(sourceLabels.slice(0, 3).join(', '))}${sourceLabels.length > 3 ? ` +${sourceLabels.length - 3}` : ''}</strong></span>` : ''}
        </div>
        <div style="max-height:72px;overflow-y:auto;background:#f8fafc;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;font-family:monospace;color:#1e293b;word-break:break-all;">
          ${previewNumbersText || escapeHtml(eligibleIds.join(', '))}
        </div>
      </div>

      <div class="form-group" style="margin-bottom:10px;">
        <label class="form-label" for="zy-move-range-target" style="font-size:12px;font-weight:700;color:#0f172a;margin-bottom:5px;display:block;">
          <i class="fas fa-right-left" style="color:#0284c7;margin-right:5px;"></i>Select Destination Range *
        </label>
        <select id="zy-move-range-target" class="form-control" required
                onchange="zyUpdateMoveRangePreview()"
                onkeydown="if(event.key==='Enter'){event.preventDefault();zyHandleMoveRangeEnter();}"
                style="width:100%;height:38px;font-size:13px;border:1.5px solid #cbd5e1;border-radius:6px;background:#fff;">
          <option value="">— Choose Destination Range —</option>
          ${rangeOptionsHtml}
        </select>
      </div>

      <div id="zy-move-range-preview" style="display:none;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 12px;margin-bottom:4px;"></div>

      ${pinSectionHtml}

      <div id="zy-move-range-err" style="display:none;margin-top:10px;padding:8px 10px;border-radius:6px;background:#fee2e2;color:#b91c1c;font-size:12px;font-weight:700;"></div>

      <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
        <button type="submit" id="zy-move-range-submit" class="btn btn-primary btn-sm" style="background:#0284c7;border-color:#0369a1;color:#fff;">
          <i class="fas fa-right-left"></i> ${hasRatePin ? 'Verify PIN & Move Numbers' : 'Save PIN & Move Numbers'}
        </button>
      </div>
    </form>
  `);

  setTimeout(() => {
    const sel = document.getElementById('zy-move-range-target');
    if (sel) sel.focus();
  }, 50);
}

window.zyUpdateMoveRangePreview = function() {
  const st = window._zyMoveRangeState;
  const sel = document.getElementById('zy-move-range-target');
  const box = document.getElementById('zy-move-range-preview');
  if (!st || !sel || !box) return;
  const rId = String(sel.value || '').trim();
  const rng = rId ? st.rangesById[rId] : null;
  if (!rng) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  const resolved = typeof zyResolveRangePaytermRates === 'function' ? zyResolveRangePaytermRates(rng) : { isWn: Boolean(rng.is_whitenoise), primaryPayterm: rng.payterm || 'Weekly', payoutRate: rng.payout || 0 };
  const rName = rng.range_name || rng.name || rng.country || `Range #${rng.id}`;
  const costVal = Number(rng.cost ?? rng.company_cost ?? 0) || 0;
  const payoutVal = Number(resolved.payoutRate ?? rng.payout ?? 0) || 0;
  const schLabel = resolved.isWn ? 'Monthly (30/5) {W}' : 'Weekly (7/3)';
  const prov = rng.provider || (resolved.isWn ? 'Whitenoise' : 'Manual');
  const otpLim = parseInt(rng.otp_limit || 0, 10) || 0;

  box.style.display = 'block';
  box.innerHTML = `
    <div style="font-size:11.5px;font-weight:700;color:#0369a1;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
      <span><i class="fas fa-check-circle" style="margin-right:4px;"></i>Inherited Settings: ${escapeHtml(rName)}</span>
      <span style="font-size:10.5px;background:#e0f2fe;color:#075985;padding:1px 7px;border-radius:4px;">${escapeHtml(schLabel)}</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:6px;font-size:11.5px;color:#0f172a;">
      <div><span style="color:#64748b;">Cost:</span> <strong>$${escapeHtml(String(costVal))}</strong></div>
      <div><span style="color:#64748b;">Payout:</span> <strong>$${escapeHtml(String(payoutVal))}</strong></div>
      <div><span style="color:#64748b;">Provider:</span> <strong>${escapeHtml(prov)}</strong></div>
      <div><span style="color:#64748b;">Prefix:</span> <strong>${escapeHtml(rng.prefix || '—')}</strong></div>
      <div><span style="color:#64748b;">Country:</span> <strong>${escapeHtml(rng.country || '—')}</strong></div>
      <div><span style="color:#64748b;">OTP Limit:</span> <strong>${otpLim}</strong></div>
    </div>
  `;
};

window.zyToggleMovePinForgot = function(showForgot) {
  const st = window._zyMoveRangeState;
  if (st) st.forgotMode = Boolean(showForgot);
  const vBox = document.getElementById('zy-move-pin-verify-box');
  const fBox = document.getElementById('zy-move-pin-forgot-box');
  const errEl = document.getElementById('zy-move-range-err');
  const btn = document.getElementById('zy-move-range-submit');
  if (errEl) errEl.style.display = 'none';
  if (vBox) vBox.style.display = showForgot ? 'none' : 'block';
  if (fBox) fBox.style.display = showForgot ? 'block' : 'none';
  if (btn) {
    btn.innerHTML = showForgot
      ? '<i class="fas fa-rotate"></i> Reset PIN & Move Numbers'
      : '<i class="fas fa-right-left"></i> Verify PIN & Move Numbers';
  }
  setTimeout(() => {
    const target = document.getElementById(showForgot ? 'zy-move-fgt-pwd' : 'zy-move-range-pin');
    if (target) target.focus();
  }, 30);
};

window.zyHandleMoveRangeEnter = function() {
  const st = window._zyMoveRangeState;
  const sel = document.getElementById('zy-move-range-target');
  const errEl = document.getElementById('zy-move-range-err');
  if (!sel || !sel.value) {
    if (errEl) { errEl.textContent = 'Please select a destination range first.'; errEl.style.display = 'block'; }
    if (sel) sel.focus();
    return;
  }
  if (errEl) errEl.style.display = 'none';
  if (st && st.hasRatePin) {
    if (st.forgotMode) {
      const pwd = document.getElementById('zy-move-fgt-pwd');
      const np = document.getElementById('zy-move-fgt-new');
      const cp = document.getElementById('zy-move-fgt-conf');
      if (pwd && np && cp && pwd.value && np.value.trim() && cp.value.trim()) {
        zyDoOwnerMoveRange();
      } else if (pwd) {
        pwd.focus();
      }
      return;
    }
    const pinInp = document.getElementById('zy-move-range-pin');
    if (pinInp && pinInp.value.trim()) {
      zyDoOwnerMoveRange();
    } else if (pinInp) {
      pinInp.focus();
    }
  } else {
    const np = document.getElementById('zy-move-pin-new');
    const cp = document.getElementById('zy-move-pin-conf');
    if (np && cp && np.value.trim() && cp.value.trim()) {
      zyDoOwnerMoveRange();
    } else if (np) {
      np.focus();
    }
  }
};

async function zyDoOwnerMoveRange(ev) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const st = window._zyMoveRangeState;
  const sel = document.getElementById('zy-move-range-target');
  const errEl = document.getElementById('zy-move-range-err');
  const btn = document.getElementById('zy-move-range-submit');

  const showErr = (msg, focusEl) => {
    if (errEl) {
      errEl.textContent = msg || 'Unable to move numbers.';
      errEl.style.display = 'block';
    }
    if (focusEl) focusEl.focus();
  };

  if (errEl) errEl.style.display = 'none';
  if (!st || !Array.isArray(st.ids) || !st.ids.length) {
    showErr('No Free Pool numbers selected.');
    return;
  }

  const targetRangeId = Number(sel?.value || 0);
  if (!targetRangeId) {
    showErr('Please select a destination range.', sel);
    return;
  }

  let effectivePin = '';
  const setLoading = (loading, label) => {
    if (!btn) return;
    btn.disabled = loading;
    btn.innerHTML = loading
      ? `<i class="fas fa-spinner fa-spin"></i> ${label || 'Processing...'}`
      : `<i class="fas fa-right-left"></i> ${st.hasRatePin ? (st.forgotMode ? 'Reset PIN & Move Numbers' : 'Verify PIN & Move Numbers') : 'Save PIN & Move Numbers'}`;
  };

  try {
    if (!st.hasRatePin) {
      const npEl = document.getElementById('zy-move-pin-new');
      const cpEl = document.getElementById('zy-move-pin-conf');
      const np = String(npEl?.value || '').trim();
      const cp = String(cpEl?.value || '').trim();
      if (np.length < 4 || np.length > 12) {
        showErr('Security PIN must be 4 to 12 characters long.', npEl);
        return;
      }
      if (np !== cp) {
        showErr('Security PIN and confirmation do not match.', cpEl);
        return;
      }
      setLoading(true, 'Creating PIN...');
      const pinResp = await fetch('/api/user/rate-pin/create', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: np, confirm_pin: cp })
      });
      const pinData = await pinResp.json().catch(() => ({}));
      if (!pinResp.ok || !pinData.success) {
        setLoading(false);
        showErr(pinData?.error || 'Could not create Security PIN.', npEl);
        return;
      }
      st.hasRatePin = true;
      effectivePin = np;
    } else if (st.forgotMode) {
      const pwdEl = document.getElementById('zy-move-fgt-pwd');
      const npEl = document.getElementById('zy-move-fgt-new');
      const cpEl = document.getElementById('zy-move-fgt-conf');
      const password = String(pwdEl?.value || '');
      const new_pin = String(npEl?.value || '').trim();
      const confirm_pin = String(cpEl?.value || '').trim();
      if (!password) {
        showErr('Enter your account login password.', pwdEl);
        return;
      }
      if (new_pin.length < 4 || new_pin.length > 12) {
        showErr('New Security PIN must be 4 to 12 characters long.', npEl);
        return;
      }
      if (new_pin !== confirm_pin) {
        showErr('New PIN and confirmation do not match.', cpEl);
        return;
      }
      setLoading(true, 'Resetting PIN...');
      const fgtResp = await fetch('/api/user/rate-pin/forgot', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, new_pin, confirm_pin })
      });
      const fgtData = await fgtResp.json().catch(() => ({}));
      if (!fgtResp.ok || !fgtData.success) {
        setLoading(false);
        showErr(fgtData?.error || 'Could not reset Security PIN.', pwdEl);
        return;
      }
      st.forgotMode = false;
      effectivePin = new_pin;
    } else {
      const pinEl = document.getElementById('zy-move-range-pin');
      effectivePin = String(pinEl?.value || '').trim();
      if (!effectivePin) {
        showErr('Please enter your Security PIN.', pinEl);
        return;
      }
    }

    setLoading(true, 'Moving...');
    const resp = await fetch(`${API}/api/numbers/move-range`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Rate-Pin': effectivePin
      },
      body: JSON.stringify({
        number_ids: st.ids,
        target_range_id: targetRangeId,
        rate_pin: effectivePin
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      setLoading(false);
      if (data && data.require_rate_pin_setup) {
        st.hasRatePin = false;
        toast(data.error || 'Please create a Security PIN first.', 'warning');
        zyOwnerOpenMoveRangeModal(st.ids);
        return;
      }
      const pinEl = document.getElementById('zy-move-range-pin');
      if (pinEl && resp.status === 403) pinEl.value = '';
      showErr(data?.error || 'Failed to move numbers.', pinEl || sel);
      return;
    }

    closeModal();
    const rateTxt = data.rate ? ` ($${data.rate.payout} • ${data.rate.label})` : '';
    toast(`Moved ${data.moved} Free Pool number(s) to ${data.target_range_name}${rateTxt}`, 'success');
    zyOwnerLoadNumbers(window._zyOwnerNumPage || 1);
  } catch (err) {
    console.error('zyDoOwnerMoveRange error:', err);
    setLoading(false);
    showErr(err?.message || 'Network error while moving numbers.');
  }
}

// Backward-compatible bindings for My Numbers
function resetNumberFilters() { zyOwnerResetNumFilter(); }
function adminAssignSelected() { zyOwnerAllocateAll(); }
function adminRevokeSelected() { zyOwnerUnassignSelected(); }
function adminDeleteSelected() { zyOwnerDeleteSelected(); }
function adminReturnSelected() { zyOwnerUnassignSelected(); }
function adminRevokeOne(numberId) { zyOwnerUnassignOne(numberId); }
function adminDeleteOne(numberId, number) { zyOwnerDeleteOne(numberId, number); }
function adminQuickAssign(numberId, number) { zyOwnerAllocateOne(numberId); }

// ══════════════════════════════════════════════════════════════
// AURA SOFTSWITCH 4-IN-1 ADD NUMBERS ENGINE
// Modes: 1=Single, 2=Series (Start+Count), 3=List (Textarea), 4=CSV
// ══════════════════════════════════════════════════════════════
async function openAuraAddNumberModal() {
  const ws = window._zyOwnerNumWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  let ranges = [], agents = [];
  try {
    const [rangesRes, agentsRes] = await Promise.all([
      apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`).catch(() => []),
      apiFetch(`/api/agents?limit=1000&workspace=${encodeURIComponent(ws)}`).catch(() => ({ data: [] }))
    ]);
    ranges = (((Array.isArray(rangesRes) ? rangesRes : (rangesRes && rangesRes.data)) || []))
      .slice().sort((a, b) => String(a.range_name || a.name || a.country || '').localeCompare(String(b.range_name || b.name || b.country || ''), undefined, { sensitivity: 'base' }));
    agents = (((agentsRes && agentsRes.data) || []))
      .slice().sort((a, b) => String(a.username || a.name || '').localeCompare(String(b.username || b.name || ''), undefined, { sensitivity: 'base' }));
  } catch (err) {
    console.warn('Could not pre-fetch ranges/agents:', err);
  }

  window._auraModalRangesById = {};
  ranges.forEach(r => { window._auraModalRangesById[String(r.id)] = r; });

  const rangeOptions = ranges.map(r => {
    const resolved = typeof zyResolveRangePaytermRates === 'function' ? zyResolveRangePaytermRates(r) : { isWn: Boolean(r.is_whitenoise) };
    const tag = resolved.isWn ? ' [Monthly 30/5 {W}]' : '';
    return `<option value="${r.id}">${zyEsc(r.range_name || r.name || r.country || r.id)} (${zyEsc(r.prefix || '')})${tag}</option>`;
  }).join('');
  const agentOptions = agents.map(a => `<option value="${a.id}">${zyEsc(a.username || a.name || a.id)}</option>`).join('');

  openModal('Add Numbers (AURA 4-in-1 Softswitch)', `
    <form id="aura-add-num-form" onsubmit="submitAuraAddNumber(event)">
      <div class="aura-modal-3col">
        <!-- Col 1: Range & Number Input Modes -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-list-ol"></i> Number Creation Mode
          </h5>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Select Range *</label>
            <select id="aura-num-range" class="form-control" required style="width:100%;height:30px;font-size:12px;" onchange="zySyncAuraRangePayterm(this.value)">
              <option value="">-- Choose Range --</option>
              ${rangeOptions}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Category</label>
            <select id="aura-num-category" class="form-control" style="width:100%;height:30px;font-size:12px;">
              <option value="General" selected>General</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:10px;">
            <label class="form-label" style="font-size:11px;font-weight:700;display:block;margin-bottom:4px;">Creation Mode:</label>
            <div style="display:flex;gap:8px;font-size:11.5px;flex-wrap:wrap;">
              <label><input type="radio" name="aura_mode" value="single" checked onchange="switchAuraNumMode('single')"> Single</label>
              <label><input type="radio" name="aura_mode" value="series" onchange="switchAuraNumMode('series')"> Series</label>
              <label><input type="radio" name="aura_mode" value="list" onchange="switchAuraNumMode('list')"> List</label>
            </div>
          </div>

          <!-- Single Mode -->
          <div id="aura-mode-single" class="aura-mode-box">
            <label class="form-label" style="font-size:11px;font-weight:700;">Single MSISDN *</label>
            <input type="text" id="aura-num-single" class="form-control" placeholder="e.g. 44712345678" style="width:100%;height:30px;font-size:12px;font-family:monospace;">
          </div>

          <!-- Series Mode -->
          <div id="aura-mode-series" class="aura-mode-box" style="display:none;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <div>
                <label class="form-label" style="font-size:11px;font-weight:700;">Start Number *</label>
                <input type="text" id="aura-num-start" class="form-control" placeholder="e.g. 44712345600" style="width:100%;height:30px;font-size:12px;font-family:monospace;">
              </div>
              <div>
                <label class="form-label" style="font-size:11px;font-weight:700;">Count / Length *</label>
                <input type="number" id="aura-num-count" class="form-control" value="50" min="1" max="10000" style="width:100%;height:30px;font-size:12px;">
              </div>
            </div>
          </div>

          <!-- List Mode -->
          <div id="aura-mode-list" class="aura-mode-box" style="display:none;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Paste Numbers (1 per line) *</label>
            <textarea id="aura-num-list" class="form-control" rows="5" placeholder="44712345601&#10;44712345602&#10;44712345603" style="width:100%;font-size:11px;font-family:monospace;"></textarea>
          </div>
        </div>

        <!-- Col 2: Limits & Test Numbers -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-gauge"></i> Daily Limits
          </h5>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Maximum SMS / Day</label>
            <input type="number" id="aura-num-max-day" class="form-control" value="0" style="width:100%;height:30px;font-size:12px;">
            <small style="color:#64748b;font-size:10px;">0 = Unlimited</small>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Maximum SMS / Week</label>
            <input type="number" id="aura-num-max-week" class="form-control" value="0" style="width:100%;height:30px;font-size:12px;">
            <small style="color:#64748b;font-size:10px;">0 = Unlimited</small>
          </div>
        </div>

        <!-- Col 3: Direct Allocation Option -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-user-plus"></i> Optional Agent Allocation
          </h5>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Allocate to Agent (Optional)</label>
            <select id="aura-num-agent" class="form-control" style="width:100%;height:30px;font-size:12px;">
              <option value="">-- Keep in Master Pool (Free) --</option>
              ${agentOptions}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Payterm</label>
            <select id="aura-num-payterm" class="form-control" style="width:100%;height:30px;font-size:12px;">
              ${isWnWs
                ? `<option value="Monthly" selected>Monthly (30/5) {W} — 5d Hold</option>`
                : `<option value="Weekly" selected>Weekly (7/3) — 3d Hold</option><option value="Monthly">Monthly (30/5) {W} — 5d Hold</option>`}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Custom Agent Rate (Optional)</label>
            <input type="number" id="aura-num-rate" class="form-control" placeholder="${isWnWs ? 'Fixed $0.008 (Whitenoise)' : 'Inherit from Range'}" value="${isWnWs ? '0.008' : ''}" ${isWnWs ? 'readonly' : ''} step="0.0001" style="width:100%;height:30px;font-size:12px;font-family:monospace;${isWnWs ? 'background:#f1f5f9;font-weight:700;' : ''}">
          </div>
        </div>
      </div>

      <div class="form-actions" style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary btn-sm" id="aura-num-submit-btn"><i class="fas fa-check"></i> Create Numbers</button>
      </div>
    </form>
  `);
}

window.zySyncAuraRangePayterm = function(rangeId) {
  const r = (window._auraModalRangesById || {})[String(rangeId)];
  const ptEl = document.getElementById('aura-num-payterm');
  const rateEl = document.getElementById('aura-num-rate');
  if (!r || !ptEl) return;
  const resolved = typeof zyResolveRangePaytermRates === 'function' ? zyResolveRangePaytermRates(r) : { isWn: Boolean(r.is_whitenoise) };
  ptEl.value = resolved.isWn ? 'Monthly' : 'Weekly';
  if (rateEl) {
    if (resolved.isWn) {
      rateEl.value = '0.008';
      rateEl.readOnly = true;
      rateEl.style.background = '#f1f5f9';
      rateEl.style.fontWeight = '700';
      rateEl.title = 'Fixed Whitenoise Agent Rate ($0.008)';
    } else {
      rateEl.readOnly = false;
      rateEl.style.background = '';
      rateEl.style.fontWeight = '';
      rateEl.title = '';
      if (rateEl.value === '0.008') rateEl.value = '';
    }
  }
};

window.switchAuraNumMode = function(mode) {
  document.getElementById('aura-mode-single').style.display = mode === 'single' ? 'block' : 'none';
  document.getElementById('aura-mode-series').style.display = mode === 'series' ? 'block' : 'none';
  document.getElementById('aura-mode-list').style.display = mode === 'list' ? 'block' : 'none';
};

async function submitAuraAddNumber(event) {
  event.preventDefault();
  const rangeId = document.getElementById('aura-num-range').value;
  if (!rangeId) {
    toast('Please select a range', 'error');
    return;
  }

  const mode = document.querySelector('input[name="aura_mode"]:checked')?.value || 'single';
  let numberList = [];

  if (mode === 'single') {
    const single = (document.getElementById('aura-num-single').value || '').trim();
    if (!single) {
      toast('Please enter a number', 'error');
      return;
    }
    numberList.push(single);
  } else if (mode === 'series') {
    const startStr = (document.getElementById('aura-num-start').value || '').trim();
    const count = parseInt(document.getElementById('aura-num-count').value, 10) || 0;
    if (!startStr || count <= 0) {
      toast('Please enter a valid start number and count', 'error');
      return;
    }
    try {
      const startBig = BigInt(startStr);
      for (let i = 0; i < count; i++) {
        numberList.push((startBig + BigInt(i)).toString());
      }
    } catch (e) {
      toast('Invalid start number format', 'error');
      return;
    }
  } else if (mode === 'list') {
    const raw = document.getElementById('aura-num-list').value || '';
    numberList = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!numberList.length) {
      toast('Please enter at least one number in the list', 'error');
      return;
    }
  }

  const btn = document.getElementById('aura-num-submit-btn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Creating...';
  }

  try {
    const selectedRange = (window._auraModalRangesById || {})[String(rangeId)] || null;
    const rangeIsWn = selectedRange && typeof zyResolveRangePaytermRates === 'function' ? zyResolveRangePaytermRates(selectedRange).isWn : false;
    const rawPt = document.getElementById('aura-num-payterm')?.value || (rangeIsWn ? 'Monthly' : 'Weekly');
    const isMonthlyPt = rawPt === 'Monthly' || rangeIsWn;
    const payload = {
      range_id: rangeId,
      numbers: numberList.join('\n'),
      category: document.getElementById('aura-num-category')?.value || 'General',
      max_sms_day: parseInt(document.getElementById('aura-num-max-day')?.value, 10) || 0,
      max_sms_week: parseInt(document.getElementById('aura-num-max-week')?.value, 10) || 0,
      test_auto: 'none',
      agent_id: document.getElementById('aura-num-agent')?.value || '',
      payterm: isMonthlyPt ? 'Monthly' : 'Weekly',
      payout_schedule: isMonthlyPt ? 'monthly30_5' : 'weekly7_3',
      is_whitenoise: isMonthlyPt,
      agent_rate: isMonthlyPt ? 0.008 : (parseFloat(document.getElementById('aura-num-rate')?.value) || 0)
    };

    const res = await apiFetch('/api/numbers/import-to-range', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (res && (res.success || res.imported != null)) {
      closeModal();
      let msg = `✅ Successfully created ${res.imported ?? numberList.length} numbers!`;
      if (res.skipped_duplicates) {
        msg += ` (${res.skipped_duplicates} duplicate(s) skipped)`;
      }
      toast(msg, (res.imported > 0 || !res.skipped_duplicates) ? 'success' : 'warning');
      if (typeof renderMyNumbers === 'function') renderMyNumbers(1, '', '', { workspace: window._zyOwnerNumWorkspace || 'main' });
    } else {
      toast(res?.error || 'Failed to create numbers', 'error');
    }
  } catch (err) {
    console.error('Error creating numbers:', err);
    toast('Failed to create numbers', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-check"></i> Create Numbers';
    }
  }
}

function copyAdminNumbers() {
  const nums = (ZY_OWNER_ALL_NUMS || []).map(n => n.number || '').filter(Boolean);
  if (typeof window.zyCopyTextSafe === 'function') {
    window.zyCopyTextSafe(nums.join('\n'), 'Numbers');
    return;
  }
  navigator.clipboard && navigator.clipboard.writeText(nums.join('\n')).then(() => toast('Numbers copied', 'success')).catch(() => toast('Copy failed', 'error'));
}

function exportAdminNumbersCsv() {
  if (typeof zy2Export === 'function') {
    zy2Export('dt-numbers', 'csv');
  } else if (typeof zyDownloadFile === 'function') {
    zyDownloadFile('/api/numbers/download', 'numbers.csv');
  }
}

function exportAdminNumbersPdf() {
  if (typeof zy2Export === 'function') {
    zy2Export('dt-numbers', 'pdf');
  } else {
    window.print();
  }
}

// ════════════════════════════════════════════════════════════════════
//  OTHER PAGES — Placeholder functions (will work with real API)
// ════════════════════════════════════════════════════════════════════

// ─── BULK ALLOCATION ──────────────────────────────────────────────
async function renderBulkAllocation(opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    window._zyOwnerAllocWorkspace = ws;
    const [agentsData, ranges] = await Promise.all([
      apiFetch(`/api/agents?limit=1000&workspace=${encodeURIComponent(ws)}`),
      apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`)
    ]);
    const agents = (agentsData?.data || []).filter(a => a && a.status !== 'inactive' && a.status !== 'suspended' && a.status !== 'blocked');
    const rangeList = Array.isArray(ranges) ? ranges.filter(r => r.active !== false) : [];

    const c = document.getElementById('page-content');
    if (typeof zyCrumb === 'function') {
      zyCrumb([isWnWs ? 'RANGES' : 'SMS RANGES', 'Bulk Allocation']);
    }
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Bulk Allocation</div><div class="page-subtitle">${isWnWs ? 'Transfer Whitenoise (Monthly {W}) numbers to Agents in bulk' : 'Transfer numbers to Agents in bulk'}</div></div>
      </div>
      <div class="two-col">
        <div class="card">
          <div class="card-header"><div class="card-title">Allocate Numbers</div></div>
          <form id="bulk-alloc-form" onsubmit="doBulkAllocate(event)">
            <input type="hidden" id="alloc-target-type" value="agent">
            <div class="form-group" id="alloc-agent-wrap">
              <label class="form-label">Select Agent *</label>
              ${zySelectSearch('alloc-agent', 'Search agents…')}
              <select id="alloc-agent">
                <option value="">— Select Agent —</option>
                ${agents.map(a => `<option value="${a.id}">${escapeHtml(a.username)}${a.whitenoise_access && isWnWs ? ' (WN)' : ''}</option>`).join('')}
              </select>
              ${!agents.length ? '<small class="text-danger">No active agents found.</small>' : ''}
            </div>
            <div class="form-group">
              <label class="form-label">${isWnWs ? 'Select Whitenoise Range' : 'Select Range (Block / Location)'}</label>
              <select id="alloc-range-id" onchange="onAllocRangeChange()">
                <option value="">— None (manual range or whole pool) —</option>
                ${rangeList.map(r => `<option value="${r.id}" data-available="${r.available ?? 0}">
                  ${r.range_name || r.country} — ${r.country || ''} / ${r.provider || ''} (${r.available ?? 0} available)
                </option>`).join('')}
              </select>
              <small id="alloc-range-avail" style="display:block;margin-top:4px;color:var(--text-muted);"></small>
            </div>
            <div class="form-group">
              <label class="form-label">Payterm (Settlement Schedule)</label>
              <select id="alloc-payterm">
                ${isWnWs
                  ? `<option value="Monthly" selected>Monthly (30/5) {W} — 5 Day Hold</option><option value="From range">From range (inherit WN monthly)</option>`
                  : `<option value="From range">From range (inherit range payterm)</option><option value="Weekly">Weekly (7/3) — 3 Day Hold</option>`}
              </select>
              <small style="display:block;margin-top:4px;color:var(--text-muted);">${isWnWs ? 'Whitenoise uses Monthly (30/5) {W} 5-day hold settlement.' : 'Weekly (7/3) 3-day hold settlement schedule for this batch.'}</small>
            </div>
            <div class="form-group">
              <label class="form-label">Amount (how many numbers)</label>
              <input type="number" placeholder="100" id="alloc-count" min="1">
              <small style="display:block;margin-top:4px;color:var(--text-muted);">Pick a range above and an amount — that many numbers are pulled from that range only. Leave the range empty and only enter an amount to auto-pick from the whole free pool. If not enough numbers are free, you'll get "No free numbers available" instead of a partial allocation.</small>
            </div>
            <div class="form-group">
              <label class="form-label">Or — manual exact Number Range (advanced, optional)</label>
              <div class="form-row">
                <input placeholder="Start e.g. +12000000000" id="range-start">
                <input placeholder="End e.g. +12000999999" id="range-end">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Note (optional)</label>
              <textarea id="alloc-note" rows="2" placeholder="Allocation reason…"></textarea>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary" id="alloc-submit-btn"><i class="fas fa-plus"></i> Allocate</button>
            </div>
          </form>
        </div>
        <div class="card">
          <div class="card-header" style="display:flex;align-items:center;justify-content:space-between;">
            <div class="card-title">Recent Allocation History</div>
          </div>
          <div id="alloc-history-box" style="padding:12px;">
            <div class="loading"><div class="spinner"></div> Loading history…</div>
          </div>
        </div>
      </div>
    `;
    setTimeout(loadRecentAllocHistory, 50);
  } catch (err) {
    console.error('Bulk allocation error:', err);
    toast('Failed to load users', 'error');
  }
}

async function loadRecentAllocHistory() {
  const box = document.getElementById('alloc-history-box');
  if (!box) return;
  const ws = window._zyOwnerAllocWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  try {
    const res = await apiFetch(`/api/numbers/allocation-history?limit=50&workspace=${encodeURIComponent(ws)}`);
    const list = (res && res.data) || (Array.isArray(res) ? res : []);
    if (!list.length) {
      box.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted);"><i class="fas fa-history" style="font-size:32px;margin-bottom:8px;"></i><p>No allocation history yet.</p></div>';
      return;
    }
    const rows = list.map(h => {
      const isUndone = h.status === 'undone';
      return `
      <tr style="${isUndone ? 'opacity:0.6;' : ''}">
        <td style="font-size:12px;color:var(--text-muted);">${(h.created || h.timestamp || '').replace('T', ' ').slice(0, 19)}</td>
        <td><strong style="color:var(--text-primary);">${zyEsc(h.to_user || h.target || h.agent || '—')}</strong> <span class="badge" style="font-size:10px;">${zyEsc(h.to_role || 'Agent')}</span></td>
        <td style="font-size:12px;">${zyEsc(h.range_name || 'General')}</td>
        <td><span class="badge badge-purple" style="font-size:11px;">${zyEsc(h.payterm || 'From range')}</span></td>
        <td><span class="badge badge-primary" style="font-weight:700;">${h.count || h.qty_each || 0}</span></td>
        <td>
          <div style="display:inline-flex;gap:4px;align-items:center;">
            <a href="/api/numbers/allocation-history/${h.id}/export?format=txt" class="btn btn-xs btn-outline" download title="Download TXT"><i class="fas fa-file-lines"></i> TXT</a>
            <a href="/api/numbers/allocation-history/${h.id}/export?format=csv" class="btn btn-xs btn-outline" download title="Download CSV"><i class="fas fa-file-csv"></i> CSV</a>
            ${isUndone
              ? '<span class="badge badge-muted" style="font-size:10px;">Undone</span>'
              : `<button type="button" class="btn btn-xs btn-danger" onclick="undoAllocation(${h.id}, ${h.count || 0})" title="Revert to free pool"><i class="fas fa-undo"></i> Undo</button>`}
          </div>
        </td>
      </tr>
    `;
    }).join('');
    box.innerHTML = `
      <div class="table-container" style="max-height:450px;overflow-y:auto;">
        <table class="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>To User</th>
              <th>Range</th>
              <th>Payterm</th>
              <th>Qty</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    box.innerHTML = '<div class="text-danger" style="padding:10px;">Failed to load history</div>';
  }
}

async function undoAllocation(id, count) {
  if (!(await zyConfirm(`Are you sure you want to revert allocation #${id} (${count} numbers)? These numbers will be returned to the unassigned pool.`, { title: 'Revert Allocation', confirmLabel: 'Revert', danger: true }))) return;
  try {
    toast('Reverting allocation...', 'info');
    const res = await apiFetch(`/api/numbers/allocation-history/${id}/undo`, { method: 'POST' });
    if (res && res.success) {
      toast(res.message || 'Allocation successfully undone', 'success');
      loadRecentAllocHistory();
      if (typeof renderAllocationHistory === 'function') renderAllocationHistory();
    } else {
      toast(res?.error || 'Failed to undo allocation', 'error');
    }
  } catch (err) {
    toast('Error: ' + err.message, 'error');
  }
}

function onAllocRangeChange() {
  const sel = document.getElementById('alloc-range-id');
  const opt = sel?.selectedOptions?.[0];
  const availEl = document.getElementById('alloc-range-avail');
  if (!opt || !opt.value) { if (availEl) availEl.textContent = ''; return; }
  const avail = opt.getAttribute('data-available') || '0';
  if (availEl) availEl.textContent = `${avail} number(s) currently unassigned in this range.`;
}

function toggleAllocTargetOptions() {
  const type = document.getElementById('alloc-target-type')?.value;
  document.getElementById('alloc-agent-wrap').style.display = type === 'agent' ? 'block' : 'none';
  document.getElementById('alloc-client-wrap').style.display = type === 'client' ? 'block' : 'none';
}

async function doBulkAllocate(event) {
  event.preventDefault();

  try {
    const targetType = document.getElementById('alloc-target-type').value;
    const targetId = parseInt(document.getElementById(`alloc-${targetType}`)?.value);
    const count = parseInt(document.getElementById('alloc-count').value) || 0;
    const rangeId = parseInt(document.getElementById('alloc-range-id').value) || null;
    const payterm = document.getElementById('alloc-payterm')?.value || 'From range';
    const rangeStart = document.getElementById('range-start').value.trim();
    const rangeEnd = document.getElementById('range-end').value.trim();
    const note = document.getElementById('alloc-note').value || '';

    if (!targetId) {
      toast(`Please select a ${targetType}`, 'error');
      return;
    }
    if (!count && !rangeId && !(rangeStart && rangeEnd)) {
      toast('Enter an amount, or select a range, or enter a manual number range', 'error');
      return;
    }

    const btn = document.getElementById('alloc-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Allocating...';
    }

    const result = await apiFetch('/api/numbers/bulk-allocate', {
      method: 'POST',
      body: JSON.stringify({
        target_type: targetType, target_id: targetId,
        count, range_id: rangeId, payterm, range_start: rangeStart, range_end: rangeEnd, notes: note
      })
    });

    if (result && result.success) {
      toast(`Allocated ${result.allocated || count} numbers to ${result.to_user || 'user'}`, 'success');
      document.getElementById('bulk-alloc-form')?.reset();
      if (typeof loadRecentAllocHistory === 'function') loadRecentAllocHistory();
      else loadPage('allocation-history');
    } else {
      toast(result?.error || result?.detail || 'Allocation failed', 'error');
    }
  } catch (err) {
    console.error('Bulk allocate error:', err);
    toast(err.message || 'No free numbers available for this selection', 'error');
  } finally {
    const btn = document.getElementById('alloc-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-plus"></i> Allocate';
    }
  }
}

// ─── ALLOCATION HISTORY ───────────────────────────────────────────
async function renderAllocationHistory(page = 1, opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    const data = await apiFetch(`/api/numbers/allocation-history?page=${page}&limit=15&workspace=${encodeURIComponent(ws)}`);
    if (!data) return;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Allocation History</div><div class="page-subtitle">${isWnWs ? 'Complete log of Whitenoise number allocations' : 'Complete log of number allocations'}</div></div>
      </div>
      ${isWnWs ? '' : renderOwnerHubTabs('history', 'allocation-history')}
      <div class="card">
        ${buildTable(
          ['#', 'From', 'To User', 'Range', 'Payterm', 'Count', 'Time', 'Status', 'Actions'],
          (data.data || []).map(a => [
            a.id || '—',
            a.from_user || '—',
            `<strong>${zyEsc(a.to_user || '—')}</strong> <span class="badge" style="font-size:10px;">${zyEsc(a.to_role || 'Agent')}</span>`,
            zyEsc(a.range_name || (a.range_start ? `${a.range_start} - ${a.range_end}` : 'General')),
            `<span class="badge badge-purple">${zyEsc(a.payterm || 'From range')}</span>`,
            `<span class="badge badge-primary" style="font-weight:700;">${a.count || 0}</span>`,
            fmtShort(a.timestamp),
            statusBadge(a.status),
            `<div style="display:inline-flex;gap:4px;align-items:center;">
              <a href="/api/numbers/allocation-history/${a.id}/export?format=txt" class="btn btn-xs btn-outline" download title="Download TXT"><i class="fas fa-file-lines"></i> TXT</a>
              <a href="/api/numbers/allocation-history/${a.id}/export?format=csv" class="btn btn-xs btn-outline" download title="Download CSV"><i class="fas fa-file-csv"></i> CSV</a>
              ${a.status === 'undone' ? '<span class="badge badge-muted" style="font-size:10px;">Undone</span>' : `<button type="button" class="btn btn-xs btn-danger" onclick="undoAllocation(${a.id}, ${a.count || 0})" title="Revert to free pool"><i class="fas fa-undo"></i> Undo</button>`}
            </div>`
          ]),
          { id: 'tbl-alloc-history', title: 'Bulk Allocation History', toolbar: true }
        )}
        ${pagination(page, data.total || 0, 15, (p) => renderAllocationHistory(p, { workspace: ws }))}
      </div>
    `;
  } catch (err) {
    console.error('Allocation history error:', err);
    toast('Failed to load allocation history', 'error');
  }
}

// ─── SMS RANGES ───────────────────────────────────────────────────
function zyNormalizeRangePaytermKey(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('month') || s.includes('30/5')) return 'Monthly';
  return 'Weekly';
}

function zyFormatRangePaytermText(key) {
  const k = zyNormalizeRangePaytermKey(key);
  if (k === 'Monthly') return 'Monthly (30/5) {W}';
  return 'Weekly (7/3)';
}

function zyResolveRangePaytermRates(r) {
  const pts = (r && r.payterms && typeof r.payterms === 'object') ? r.payterms : {};
  const readNum = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : null;
  };
  const rawW = readNum(pts['Weekly'] !== undefined ? pts['Weekly'] : pts['7/3']);
  const rawM = readNum(pts['Monthly'] !== undefined ? pts['Monthly'] : pts['30/5']);
  const ptStr = String((r && (r.payterm || r.client_payterm || r.agent_payterm)) || '').toLowerCase();
  const activePts = Array.isArray(r && r.active_payterms) ? r.active_payterms.map(x => String(x || '').toLowerCase()) : [];
  const isWn = Boolean(
    (r && r.is_whitenoise) ||
    String((r && r.provider) || '').toLowerCase().includes('whitenoise') ||
    String((r && r.payout_schedule) || '').toLowerCase() === 'monthly30_5' ||
    String((r && (r.range_name || r.name)) || '').toLowerCase().includes('whitenoise') ||
    ptStr === 'monthly' || ptStr === '30/5' || ptStr === 'monthly30_5' ||
    (activePts.includes('monthly') && !activePts.includes('weekly')) ||
    (rawM !== null && rawW === null)
  );
  const fallbackRate = readNum(r && r.payout) ?? 0;

  if (isWn) {
    return {
      isWn: true,
      activeKeys: ['Monthly'],
      Weekly: null,
      Monthly: rawM !== null ? rawM : fallbackRate
    };
  }
  return {
    isWn: false,
    activeKeys: ['Weekly'],
    Weekly: rawW !== null ? rawW : fallbackRate,
    Monthly: null
  };
}

async function renderSmsRanges(opts = {}) {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  const ws = (opts && opts.workspace) || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyOwnerRangesWorkspace = ws;
  if (typeof zyUpdateBreadcrumb === 'function') {
    zyUpdateBreadcrumb(isWnWs ? 'wn-ranges' : 'sms-ranges', 'Ranges Add');
  }
  try {
    const [data, noRateData] = await Promise.all([
      apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`).then(r => r || []).catch(() => []),
      apiFetch(`/api/numbers/no-rate-ranges?workspace=${encodeURIComponent(ws)}`).catch(() => ({ ranges: [], count: 0 }))
    ]);
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;

    const c = document.getElementById('page-content');
    if (!c) return;
    const activeRangeIds = new Set((Array.isArray(data) ? data : []).map(r => Number(r.id)));
    const noRateList = ((noRateData && noRateData.ranges) || []).filter(nr => activeRangeIds.size === 0 || activeRangeIds.has(Number(nr.id)));
    const totalRanges = data.length;

    c.innerHTML = `
      <div class="page-header zy-cl-ranges-zoom-head" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <div class="page-title" style="font-size:19px;font-weight:800;">
            <i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-table-list'}" style="color:${isWnWs ? '#1d4ed8' : '#0ea5e9'};margin-right:6px;"></i> ${isWnWs ? 'Ranges Add (Monthly {W})' : 'Ranges Add'}
          </div>
          <div class="page-subtitle" style="font-size:12.5px;font-weight:600;">
            ${isWnWs
              ? 'Whitenoise isolated catalog: Monthly {W} ranges · Fixed Owner $0.01 · Agent $0.008 · Client Rs. 2'
              : 'Standard API telecom master catalog: Country prefixes, carrier costs &amp; Weekly (7/3) payout rates'}
          </div>
        </div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          ${isWnWs ? '' : `<button class="btn btn-outline btn-sm" onclick="loadPage('lamix-ranges')">
            <i class="fas fa-layer-group" style="color:#0284c7;"></i> Lamix Ranges Add
          </button>`}
          <button class="btn btn-primary btn-sm" onclick="openAddRangeModal()">
            <i class="fas fa-plus"></i> Add Range &amp; Rates
          </button>
        </div>
      </div>

      <!-- No-Rate Warning List (Owner Only) -->
      ${noRateList.length ? `
      <div class="card" style="margin-bottom:14px;padding:12px 16px;border-radius:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <strong style="font-size:13px;">
            <i class="fas fa-triangle-exclamation" style="margin-right:6px;"></i> Notice: ${noRateList.length} Range(s) Missing Cost or Payout Rate
          </strong>
        </div>
        ${buildTable(
          ['Range Name', 'Country', 'Company Cost', 'Has Payout', 'Affected Numbers', 'Action'],
          noRateList.map(nr => [
            `<strong>${escapeHtml(nr.range_name || '—')}</strong>`,
            escapeHtml(nr.country || '—'),
            nr.cost ? `$${nr.cost}` : 'Missing Cost',
            nr.has_payout ? 'Yes' : 'Missing Payout',
            `${nr.affected_numbers_count || 0} numbers`,
            `<button class="btn btn-primary btn-sm" onclick="findAndEditRange(${nr.id})"><i class="fas fa-wrench"></i> Set Rates</button>`
          ])
        )}
      </div>
      ` : ''}

      <!-- Master Compact DataTable (All Columns Visible) -->
      <div class="apx-card zy-theme-card zy-cl-ranges-zoom zy-cl-ranges-compact zy-owner-ranges-compact" style="border-radius:10px;overflow:hidden;">
        <div class="apx-card-header zy-panel-head" style="padding:10px 14px;">
          <div class="apx-card-title">
            <i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-table-list'}"></i> Ranges &amp; Rate Card
            <span style="margin-left:8px;font-size:11.5px;font-weight:600;">(${totalRanges.toLocaleString()} range${totalRanges === 1 ? '' : 's'})</span>
          </div>
        </div>
        <div class="apx-card-body zy-panel-body" id="owner-ranges-body" style="padding:0;"></div>
      </div>
    `;

    window._zyOwnerRangesById = {};
    data.forEach(r => { window._zyOwnerRangesById[r.id] = r; });

    const fmtOwnerRate = (val) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return '0.00';
      const fixed4 = n.toFixed(4);
      const trimmed = fixed4.replace(/0+$/, '').replace(/\.$/, '');
      const parts = trimmed.split('.');
      if (!parts[1] || parts[1].length < 2) return n.toFixed(2);
      return trimmed;
    };

    const rangeRows = data.map(r => {
      const resolved = zyResolveRangePaytermRates(r);
      const costVal = parseFloat(r.company_cost !== undefined ? r.company_cost : (r.cost ?? 0)) || 0;
      const qty = Number(r.total_count ?? r.numbers_count ?? r.qty ?? 0);
      const blk = Number(r.blocked_count ?? 0);
      const free = Number(r.free_count ?? r.unassigned_count ?? 0);
      const held = Number(r.held_count ?? Math.max(0, qty - free));
      const rangeName = String(r.range_name || r.name || r.country || '—').trim();
      const providerName = String(r.provider || 'Direct').trim();
      const cleanPrefix = String(r.prefix || '').trim().replace(/^\++/, '') || '—';
      const currencyCode = String(r.currency || 'USD').trim().toUpperCase();
      const currSym = escapeHtml(currencyCode === 'EUR' ? '€' : (currencyCode === 'GBP' ? '£' : '$'));
      const paytermDisplay = resolved.activeKeys.map(zyFormatRangePaytermText).join(', ');
      const isBlockedRng = String(r.range_status || r.status || '').toLowerCase() === 'blocked' || r.active === false;
      const safeDelName = (r.range_name || r.country || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

      const fmtRateCell = (val) => val !== null
        ? { v: Number(val), h: `<span class="zy-cl-rate-plain">${currSym} ${fmtOwnerRate(val)}</span>` }
        : { v: 'N/A', h: `<span class="zy-na">N/A</span>` };

      const statusCellHtml = isBlockedRng
        ? `<span class="badge badge-red" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;font-weight:700;"><i class="fas fa-ban"></i> Blocked</span>`
        : `<span class="badge badge-green" style="font-weight:700;">Active</span>`;

      const totalTip = blk > 0 ? `Total: ${qty.toLocaleString()} (${blk.toLocaleString()} blocked)` : `Total Numbers: ${qty.toLocaleString()}`;
      const freeTip = `Free Pool Stock: ${free.toLocaleString()} unassigned`;
      const heldTip = `Held by Agents/Clients: ${held.toLocaleString()}`;

      return [
        {
          v: rangeName,
          h: `<span class="zy-cl-rc-rname ${resolved.isWn ? 'zy-wn-range-name' : ''}">${escapeHtml(rangeName)}</span>`
        },
        { v: providerName, h: `<span style="font-weight:700;">${escapeHtml(providerName)}</span>` },
        { v: cleanPrefix, h: `<span class="zy-cl-rate-plain">${escapeHtml(cleanPrefix)}</span>` },
        { v: currencyCode, h: `<span style="font-weight:700;">${escapeHtml(currencyCode)}</span>` },
        { v: paytermDisplay, h: `<span style="font-size:12px;font-weight:700;">${escapeHtml(paytermDisplay)}</span>` },
        { v: costVal, h: `<span class="zy-cl-rate-plain">${currSym} ${fmtOwnerRate(costVal)}</span>` },
        isWnWs ? fmtRateCell(resolved.Monthly) : fmtRateCell(resolved.Weekly),
        { v: qty, h: `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-hold" title="${escapeHtml(totalTip)}">${qty.toLocaleString()}</span></div>` },
        { v: free, h: `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-free-col ${free > 0 ? 'is-free' : 'is-empty'}" title="${escapeHtml(freeTip)}">${free.toLocaleString()}</span></div>` },
        { v: held, h: `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-qty" title="${escapeHtml(heldTip)}">${held.toLocaleString()}</span></div>` },
        { v: isBlockedRng ? 'Blocked' : 'Active', h: statusCellHtml },
        {
          v: '',
          h: `<div class="zy-owner-act-row">
                <button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#0284c7;border-color:#bae6fd;background:#f0f9ff;" onclick="zyOwnerViewRangeById(${r.id})" title="View Range Details" data-apx-tooltip="View"><i class="fas fa-eye"></i></button>
                <button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#2563eb;border-color:#bfdbfe;background:#eff6ff;" onclick="zyOwnerEditRangeById(${r.id})" title="Edit Rates" data-apx-tooltip="Edit"><i class="fas fa-pen"></i></button>
                <button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#d97706;border-color:#fde68a;background:#fffbeb;" onclick="adminDeleteRangeNumbersOnly(${r.id},'${safeDelName}',${qty})" title="Delete Numbers Only" data-apx-tooltip="Delete Numbers Only"><i class="fas fa-eraser"></i></button>
                <button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#dc2626;border-color:#fecaca;background:#fef2f2;" onclick="adminDeleteRange(${r.id},'${safeDelName}')" title="Delete Range" data-apx-tooltip="Delete"><i class="fas fa-trash"></i></button>
              </div>`
        }
      ];
    });

    const rangesHost = document.getElementById('owner-ranges-body');
    if (rangesHost && typeof zyDT2 === 'function') {
      rangesHost.innerHTML = zyDT2('dt-ranges', {
        cols: ['Range', 'Provider', 'Prefix', 'Currency', 'Payterm', 'Cost', isWnWs ? '30/5 {W}' : '7/3', 'Total', 'Free Pool', 'Held', 'Status', 'Action'],
        sortKeys: ['range', 'provider', 'prefix', 'currency', 'payterm', 'cost', isWnWs ? 'monthly' : 'weekly', 'total', 'free', 'held', 'status', null],
        showSearch: true,
        searchPlaceholder: 'Search range name or provider...',
        rows: rangeRows,
        perPage: 25
      });
      if (typeof zy2Render === 'function') zy2Render('dt-ranges');
    }
  } catch (err) {
    console.error('SMS Ranges error:', err);
    toast('Failed to load SMS ranges', 'error');
  }
}

function zyOwnerViewRangeById(rangeId) {
  const r = window._zyOwnerRangesById && window._zyOwnerRangesById[rangeId];
  if (r) openViewRangeModal(r);
  else toast('Range not found', 'error');
}

function zyOwnerEditRangeById(rangeId) {
  const r = window._zyOwnerRangesById && window._zyOwnerRangesById[rangeId];
  if (r) openEditRangeModal(r);
  else findAndEditRange(rangeId);
}

async function findAndEditRange(rangeId) {
  try {
    const ws = window._zyOwnerRangesWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const ranges = await apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`) || [];
    const r = ranges.find(x => x.id === rangeId);
    if (r) openEditRangeModal(r);
    else toast('Range not found', 'error');
  } catch (e) {
    toast('Failed to open range', 'error');
  }
}

function adminDeleteRange(rangeId, rangeName) {
  const safeName = escapeHtml(rangeName || ('#' + rangeId));
  openModal('Delete Range — Security Verification', `
    <form id="del-range-pin-form" onsubmit="doAdminDeleteRange(event, ${Number(rangeId)})" autocomplete="off" style="padding:6px 0;">
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px 14px;margin-bottom:14px;">
        <div style="font-size:13.5px;font-weight:700;color:#991b1b;margin-bottom:4px;">
          <i class="fas fa-triangle-exclamation" style="margin-right:6px;"></i>Delete range "${safeName}"?
        </div>
        <div style="font-size:12.5px;color:#7f1d1d;line-height:1.45;">
          This will permanently remove this range and <strong>all numbers belonging to it across the entire system</strong>. This action cannot be undone.
        </div>
      </div>

      <div class="form-group" style="margin-bottom:12px;">
        <label for="del-range-pin-input" class="form-label" style="display:block;font-size:12.5px;font-weight:700;color:#1e293b;margin-bottom:6px;">
          <i class="fas fa-shield-halved" style="color:#dc2626;margin-right:5px;"></i>Enter Security PIN to Confirm
        </label>
        <input
          type="password"
          id="del-range-pin-input"
          inputmode="numeric"
          autocomplete="new-password"
          maxlength="16"
          placeholder="••••••"
          required
          style="width:100%;height:42px;padding:0 14px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:18px;letter-spacing:6px;text-align:center;font-weight:700;color:#0f172a;background:#fff;outline:none;"
        />
        <div id="del-range-pin-err" style="display:none;margin-top:8px;padding:8px 10px;border-radius:6px;background:#fee2e2;color:#b91c1c;font-size:12.5px;font-weight:600;"></div>
      </div>

      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" id="del-range-pin-submit" class="btn btn-danger">
          <i class="fas fa-trash"></i> Verify PIN & Delete Range
        </button>
      </div>
    </form>
  `);
  setTimeout(() => {
    const inp = document.getElementById('del-range-pin-input');
    if (inp) inp.focus();
  }, 60);
}

async function doAdminDeleteRange(ev, rangeId) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const inp = document.getElementById('del-range-pin-input');
  const errEl = document.getElementById('del-range-pin-err');
  const btn = document.getElementById('del-range-pin-submit');
  const pin = String(inp ? inp.value : '').trim();

  const showErr = (msg) => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = 'block';
    }
    if (inp) {
      inp.value = '';
      inp.style.borderColor = '#dc2626';
      inp.focus();
    }
  };

  if (!pin) {
    showErr('Please enter your Security PIN.');
    return;
  }

  if (errEl) errEl.style.display = 'none';
  if (inp) inp.style.borderColor = '#cbd5e1';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying…';
  }

  try {
    const response = await fetch(`${API}/api/numbers/sms-ranges/${encodeURIComponent(rangeId)}?delete_numbers=true`, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Delete-Pin': pin
      },
      body: JSON.stringify({ pin })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result?.success) {
      showErr(result?.error || 'Invalid Security PIN. Range was not deleted.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-trash"></i> Verify PIN & Delete Range';
      }
      return;
    }
    closeModal();
    toast(`Range deleted — ${result.deleted_numbers ?? 0} number(s) permanently removed from the system`, 'warning');
    renderSmsRanges({ workspace: window._zyOwnerRangesWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main') });
  } catch (err) {
    console.error('Delete range error:', err);
    showErr('Connection error while verifying PIN. Please try again.');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-trash"></i> Verify PIN & Delete Range';
    }
  }
}

function adminDeleteRangeNumbersOnly(rangeId, rangeName, numCount) {
  const safeName = escapeHtml(rangeName || ('#' + rangeId));
  const cnt = Number(numCount || 0);
  openModal('Delete Numbers Only — Security Verification', `
    <form id="del-range-nums-pin-form" onsubmit="doAdminDeleteRangeNumbersOnly(event, ${Number(rangeId)})" autocomplete="off" style="padding:6px 0;">
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px 14px;margin-bottom:14px;">
        <div style="font-size:13.5px;font-weight:700;color:#92400e;margin-bottom:4px;">
          <i class="fas fa-eraser" style="margin-right:6px;"></i>Delete numbers only for "${safeName}"?
        </div>
        <div style="font-size:12.5px;color:#78350f;line-height:1.45;">
          This will permanently delete <strong>${cnt > 0 ? cnt.toLocaleString() + ' number(s)' : 'all numbers'}</strong> belonging to this range across the entire system (Owner, Agent &amp; Client pools) and <strong>automatically reset all client hold counts, daily/weekly quotas &amp; pending requests</strong> for this range.<br>
          <strong>The range itself, its rates, and existing SMS/CDR logs will stay untouched.</strong>
        </div>
      </div>

      <div class="form-group" style="margin-bottom:12px;">
        <label for="del-range-nums-pin-input" class="form-label" style="display:block;font-size:12.5px;font-weight:700;color:#1e293b;margin-bottom:6px;">
          <i class="fas fa-shield-halved" style="color:#d97706;margin-right:5px;"></i>Enter Security PIN to Confirm
        </label>
        <input
          type="password"
          id="del-range-nums-pin-input"
          inputmode="numeric"
          autocomplete="new-password"
          maxlength="16"
          placeholder="••••••"
          required
          style="width:100%;height:42px;padding:0 14px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:18px;letter-spacing:6px;text-align:center;font-weight:700;color:#0f172a;background:#fff;outline:none;"
        />
        <div id="del-range-nums-pin-err" style="display:none;margin-top:8px;padding:8px 10px;border-radius:6px;background:#fee2e2;color:#b91c1c;font-size:12.5px;font-weight:600;"></div>
      </div>

      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" id="del-range-nums-pin-submit" class="btn btn-warning" style="background:#d97706;border-color:#d97706;color:#fff;">
          <i class="fas fa-eraser"></i> Verify PIN &amp; Delete Numbers Only
        </button>
      </div>
    </form>
  `);
  setTimeout(() => {
    const inp = document.getElementById('del-range-nums-pin-input');
    if (inp) inp.focus();
  }, 60);
}

async function doAdminDeleteRangeNumbersOnly(ev, rangeId) {
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  const inp = document.getElementById('del-range-nums-pin-input');
  const errEl = document.getElementById('del-range-nums-pin-err');
  const btn = document.getElementById('del-range-nums-pin-submit');
  const pin = String(inp ? inp.value : '').trim();

  const showErr = (msg) => {
    if (errEl) {
      errEl.textContent = msg;
      errEl.style.display = 'block';
    }
    if (inp) {
      inp.value = '';
      inp.style.borderColor = '#dc2626';
      inp.focus();
    }
  };

  if (!pin) {
    showErr('Please enter your Security PIN.');
    return;
  }

  if (errEl) errEl.style.display = 'none';
  if (inp) inp.style.borderColor = '#cbd5e1';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying…';
  }

  try {
    const response = await fetch(`${API}/api/numbers/sms-ranges/${encodeURIComponent(rangeId)}/numbers`, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Delete-Pin': pin
      },
      body: JSON.stringify({ pin })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result?.success) {
      showErr(result?.error || 'Invalid Security PIN. Numbers were not deleted.');
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-eraser"></i> Verify PIN &amp; Delete Numbers Only';
      }
      return;
    }
    closeModal();
    toast(`${result.deleted_numbers ?? 0} number(s) deleted from "${result.range_name || ('#' + rangeId)}" — range kept intact & client limits reset`, 'warning');
    renderSmsRanges();
  } catch (err) {
    console.error('Delete range numbers only error:', err);
    showErr('Connection error while verifying PIN. Please try again.');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-eraser"></i> Verify PIN &amp; Delete Numbers Only';
    }
  }
}

async function zyOwnerLoadProviderChoices(selectId, inputId, currentVal = '', autoFillFirstApi = false) {
  const sel = document.getElementById(selectId);
  const inp = document.getElementById(inputId);
  if (!sel || !inp) return;
  try {
    const res = await apiFetch('/api/providers', { silent: true });
    const list = (res && Array.isArray(res.data)) ? res.data : [];
    const apiList = list.filter(p => p && p.is_api);
    const otherList = list.filter(p => p && !p.is_api);
    const defaultApi = String((res && res.default_api_provider) || (apiList[0] && apiList[0].name) || '').trim();

    let html = '';
    if (apiList.length) {
      html += '<optgroup label="Connected API Providers">';
      apiList.forEach(p => {
        const nm = String(p.name || p.provider_name || '').trim();
        const src = p.source ? ` (${p.source})` : '';
        html += `<option value="${escapeHtml(nm)}">${escapeHtml(nm + src)}</option>`;
      });
      html += '</optgroup>';
    }
    if (otherList.length) {
      html += '<optgroup label="Saved Range Providers">';
      otherList.forEach(p => {
        const nm = String(p.name || p.provider_name || '').trim();
        html += `<option value="${escapeHtml(nm)}">${escapeHtml(nm)}</option>`;
      });
      html += '</optgroup>';
    }
    html += '<option value="__custom__">✏️ Manual / Custom Provider...</option>';
    sel.innerHTML = html;

    const cleanCur = String(currentVal || '').trim();
    const matchExact = (val) => Array.from(sel.options).find(o => o.value !== '__custom__' && o.value.toLowerCase() === val.toLowerCase());

    if (cleanCur) {
      const m = matchExact(cleanCur);
      if (m) {
        sel.value = m.value;
        inp.value = m.value;
      } else {
        sel.value = '__custom__';
        inp.value = cleanCur;
      }
    } else if (autoFillFirstApi && defaultApi) {
      const m = matchExact(defaultApi);
      if (m) sel.value = m.value;
      inp.value = defaultApi;
    } else {
      sel.value = '__custom__';
    }
  } catch (_) {}
}

function zyOwnerOnProviderSelectChange(selectId, inputId) {
  const sel = document.getElementById(selectId);
  const inp = document.getElementById(inputId);
  if (!sel || !inp) return;
  if (sel.value && sel.value !== '__custom__') {
    inp.value = sel.value;
  } else {
    inp.focus();
    inp.select();
  }
}

function openAddRangeModal() {
  const isWnWs = window._zyOwnerRangesWorkspace === 'whitenoise' || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise());
  openModal(isWnWs ? 'Add Whitenoise Range (Monthly 30/5 {W})' : 'Add New Range (AURA Standard)', `
    <form id="add-range-form" onsubmit="submitAddRange(event)">
      <div class="aura-modal-3col">
        <!-- Col 1: General Info -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-tower-broadcast"></i> General Info
          </h5>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Select Provider (API / Manual) *</label>
            <select id="range-provider-select" class="form-control" onchange="zyOwnerOnProviderSelectChange('range-provider-select','range-provider')" style="width:100%;height:30px;font-size:12px;margin-bottom:5px;">
              <option value="__custom__">Loading API providers…</option>
            </select>
            <input id="range-provider" class="form-control" value="${isWnWs ? 'Whitenoise' : ''}" placeholder="Auto-filled from API or type manually (e.g. MTN, Whale)" required style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Range Name *</label>
            <input id="range-name" class="form-control" placeholder="${isWnWs ? 'e.g. UK_Whitenoise_WN' : 'e.g. Ghana_MTN_Live'}" required style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Country *</label>
            <input id="range-country" class="form-control" placeholder="e.g. Ghana" required style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Range Prefix *</label>
            <input id="range-prefix" class="form-control" placeholder="e.g. 23355" required style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Currency *</label>
            <select id="range-currency" class="form-control" style="width:100%;height:30px;font-size:12px;">
              <option value="USD" selected>USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;color:#0f766e;"><i class="fas fa-lock"></i> My Wholesale Payout / Buy Rate *${isWnWs ? ' (Fixed $0.01)' : ''}</label>
            <input type="number" id="range-company-cost" class="form-control" placeholder="${isWnWs ? '0.01' : '0.02'}" step="0.0001" value="${isWnWs ? '0.01' : '0.02'}" ${isWnWs ? 'readonly' : ''} required style="width:100%;height:30px;font-family:monospace;font-weight:700;font-size:12px;${isWnWs ? 'background:#f1f5f9;color:#0f172a;' : ''}">
          </div>
        </div>

        <!-- Col 2: Limits & Memo -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-sliders"></i> Limits (0 = Unlimited)
          </h5>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Max SMS Limit / Day</label>
            <input type="number" id="range-otplimit" class="form-control" value="0" style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Status</label>
            <select id="range-active" class="form-control" style="width:100%;height:30px;font-size:12px;">
              <option value="active" selected>Active</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <div style="font-size:11px;color:#475569;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;line-height:1.45;">
              <i class="fas fa-shield-halved" style="color:#0f766e;"></i> <b>Time-based auto-block is disabled.</b> Numbers move to Blocked only via <b>Lamix Reclaim</b>, <b>Owner Reclaim</b>, or <b>manual Block</b>.
            </div>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Memo Text / Instructions</label>
            <textarea id="range-memo" class="form-control" rows="5" placeholder="e.g. No Payout for UK CLI. Testing required before live traffic." style="width:100%;font-size:11.5px;"></textarea>
          </div>
        </div>

        <!-- Col 3: Payterm Agent Payout Matrix (Workspace Locked) -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-coins"></i> Your Agent's Payout
          </h5>
          <div style="font-size:10.5px;margin-bottom:8px;">${isWnWs ? 'Whitenoise routes lock to <b>Monthly (30/5) {W}</b> (30d cycle + 5d hold).' : 'Standard API routes lock to <b>Weekly (7/3)</b> (7d cycle + 3d hold).'}</div>
          <table style="width:100%;font-size:11.5px;border-collapse:collapse;">
            ${isWnWs ? `
              <tr>
                <td style="padding:6px 0;"><b>Monthly (30/5) {W}</b><div style="font-size:10px;">Whitenoise routes · Fixed $0.008</div></td>
                <td align="right"><input type="number" id="pt-monthly" value="0.008" readonly step="0.0001" required style="width:90px;height:26px;font-family:monospace;font-size:11.5px;text-align:right;background:#f1f5f9;font-weight:700;color:#0f172a;"></td>
              </tr>
            ` : `
              <tr>
                <td style="padding:6px 0;"><b>Weekly (7/3)</b><div style="font-size:10px;">Standard routes · 3 day hold</div></td>
                <td align="right"><input type="number" id="pt-weekly" value="0.012" placeholder="0.012" step="0.0001" required style="width:90px;height:26px;font-family:monospace;font-size:11.5px;text-align:right;"></td>
              </tr>
            `}
          </table>
          ${isWnWs
            ? `<div style="font-size:10.5px;margin-top:8px;padding:6px 8px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:4px;color:#1e3a8a;"><i class="fas fa-lock"></i> Fixed Whitenoise Rates: <b>Owner $0.01 · Agent $0.008 · Client 2 PKR</b>.</div>`
            : `<div style="font-size:10.5px;margin-top:8px;"><i class="fas fa-calendar-check"></i> Strictly <b>Main API Mode · Weekly (7/3)</b> only.</div>`}
        </div>
      </div>

      <div class="form-actions" style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary btn-sm" id="range-submit-btn"><i class="fas fa-plus"></i> Add Range &amp; Rates</button>
      </div>
    </form>
  `);
  zyOwnerLoadProviderChoices('range-provider-select', 'range-provider', isWnWs ? 'Whitenoise' : '', !isWnWs);
}

async function submitAddRange(event) {
  event.preventDefault();

  try {
    const range_name = document.getElementById('range-name').value.trim();
    const country = document.getElementById('range-country').value.trim();
    const provider = document.getElementById('range-provider').value.trim() || 'Manual';
    const prefix = document.getElementById('range-prefix').value.trim();
    const currency = document.getElementById('range-currency')?.value || 'USD';
    const memo = document.getElementById('range-memo')?.value || '';
    let companyCost = parseFloat(document.getElementById('range-company-cost').value) || 0;

    const rawW = (document.getElementById('pt-weekly')?.value ?? '').trim();
    const rawM = (document.getElementById('pt-monthly')?.value ?? '').trim();

    if (!country || !prefix) {
      toast('Please fill all required fields', 'error');
      return;
    }

    const parsedW = rawW !== '' && !isNaN(parseFloat(rawW)) ? parseFloat(rawW) : null;
    const parsedM = rawM !== '' && !isNaN(parseFloat(rawM)) ? parseFloat(rawM) : null;
    const isWn = Boolean(
      window._zyOwnerRangesWorkspace === 'whitenoise' ||
      (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise()) ||
      provider.toLowerCase().includes('whitenoise') ||
      range_name.toLowerCase().includes('whitenoise') ||
      (parsedM !== null && parsedW === null)
    );
    const payterms = {};

    if (isWn) {
      companyCost = 0.01;
      payterms['Monthly'] = 0.008;
    } else {
      const wkRate = parsedW !== null ? parsedW : parsedM;
      if (wkRate === null) {
        toast('Please enter the Weekly (7/3) payout rate', 'error');
        return;
      }
      payterms['Weekly'] = wkRate;
    }

    const active_payterms = isWn ? ['Monthly'] : ['Weekly'];
    const primaryPayterm = active_payterms[0];
    const primaryPayout = payterms[primaryPayterm] ?? 0;

    const btn = document.getElementById('range-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Adding...';
    }

    const payload = {
      range_name: range_name || country,
      name: range_name || country,
      country,
      provider,
      prefix,
      currency,
      memo,
      company_cost: companyCost,
      cost: companyCost,
      payout: primaryPayout,
      payterm: primaryPayterm,
      payout_schedule: isWn ? 'monthly30_5' : 'weekly7_3',
      cycle_days: isWn ? 30 : 7,
      hold_days: isWn ? 5 : 3,
      is_whitenoise: isWn,
      payterms,
      active_payterms,
      otp_limit: parseInt(document.getElementById('range-otplimit')?.value) || 0,
      inactivity_days: 0,
      range_status: (document.getElementById('range-active')?.value === 'blocked' || document.getElementById('range-active')?.value === '0') ? 'blocked' : 'active',
      active: !(document.getElementById('range-active')?.value === 'blocked' || document.getElementById('range-active')?.value === '0')
    };

    const result = await apiFetch('/api/numbers/sms-ranges', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (result && result.id) {
      closeModal();
      toast('Range and rate card saved successfully', 'success');
      renderSmsRanges({ workspace: window._zyOwnerRangesWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main') });
    } else if (result && result.error) {
      toast(result.error, 'error');
    }
  } catch (err) {
    console.error('submitAddRange error:', err);
    toast('Error adding range: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('range-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-plus"></i> Save Range & Rates';
    }
  }
}

function openViewRangeModal(r) {
  const resolved = zyResolveRangePaytermRates(r);
  const compCost = r.company_cost !== undefined ? r.company_cost : (r.cost ?? 0);
  const clis = r.cli_list || (Array.isArray(r.clis) && r.clis.length ? r.clis.join(', ') : 'All CLIs');
  const currSym = escapeHtml(r.currency === 'EUR' ? '€' : (r.currency === 'GBP' ? '£' : '$'));
  const fmtVal = (v) => v !== null ? `${currSym}${zyFmtMoney(Number(v), 4)}` : 'N/A';

  openModal(`Range Specification: ${escapeHtml(r.range_name || r.name || 'Details')}`, `
    <div class="aura-modal-3col">
      <!-- Col 1: General Info -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-tower-broadcast"></i> General Info
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span>Provider:</span> <b>${escapeHtml(r.provider || 'Direct')}</b></div>
          <div><span>Range Name:</span> <b>${escapeHtml(r.range_name || r.name || '—')}</b></div>
          <div><span>Country:</span> <b>${escapeHtml(r.country || '—')}</b></div>
          <div><span>Prefix:</span> <b class="monospace">${escapeHtml(String(r.prefix || '').trim().replace(/^\++/, '') || '—')}</b></div>
          <div><span>Currency:</span> <b>${escapeHtml(r.currency || 'USD')}</b></div>
          <div><span>Company Cost:</span> <b class="monospace">${currSym}${zyFmtMoney(Number(compCost), 4)}</b></div>
        </div>
      </div>

      <!-- Col 2: Limits & Routing -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-sliders"></i> Limits &amp; Status
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span>Status:</span> <b>${r.active !== false ? 'Active' : 'Inactive'}</b></div>
          <div><span>Daily Limit:</span> <b>${r.otp_limit || 'Unlimited'}</b></div>
          <div><span>Total Numbers:</span> <b>${r.numbers_count || r.qty || 0}</b></div>
          <div><span>Free in Pool:</span> <b>${r.free_count ?? (r.numbers_count || 0)}</b></div>
          <div><span>Allowed CLIs:</span> <small style="display:block;">${escapeHtml(clis)}</small></div>
        </div>
      </div>

      <!-- Col 3: Payterm Rates -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-coins"></i> Payterms Rate Card
        </h5>
        <table style="width:100%;font-size:11.5px;border-collapse:collapse;">
          <tr style="border-bottom:1px solid #e2e8f0;"><td style="padding:6px 0;">Weekly (7/3) · 3d Hold</td><td align="right" class="monospace"><b>${fmtVal(resolved.Weekly)}</b></td></tr>
          <tr><td style="padding:6px 0;">Monthly (30/5) {W} · 5d Hold</td><td align="right" class="monospace"><b>${fmtVal(resolved.Monthly)}</b></td></tr>
        </table>
      </div>
    </div>
    <div style="margin-top:14px;display:flex;justify-content:flex-end;">
      <button type="button" class="btn btn-primary btn-sm" onclick="closeModal()">Close</button>
    </div>
  `);
}

function openEditRangeModal(r) {
  const resolved = zyResolveRangePaytermRates(r);
  const isWnRange = Boolean(
    resolved.isWn ||
    r.is_whitenoise ||
    String(r.provider || '').toLowerCase().includes('whitenoise') ||
    String(r.range_name || r.name || '').toLowerCase().includes('whitenoise') ||
    String(r.payout_schedule || '').toLowerCase() === 'monthly30_5' ||
    String(r.payterm || '').toLowerCase().includes('month')
  );
  const weeklyVal = resolved.Weekly !== null ? resolved.Weekly : '';
  const monthlyVal = isWnRange ? 0.008 : (resolved.Monthly !== null ? resolved.Monthly : '');
  const compCost = isWnRange ? 0.01 : (r.company_cost !== undefined ? r.company_cost : (r.cost ?? 0));

  openModal(isWnRange ? 'Edit Whitenoise Range (Fixed Rates)' : 'Edit Range & Rate Card (AURA Standard)', `
    <form id="edit-range-form" onsubmit="submitEditRange(event, ${r.id})">
      <div class="aura-modal-3col">
        <!-- Col 1: General Info -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-tower-broadcast"></i> General Info
          </h5>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Range Name *</label>
            <input id="er-name" class="form-control" value="${escapeHtml(r.range_name || r.name || '')}" required style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Country *</label>
            <input id="er-country" class="form-control" value="${escapeHtml(r.country || '')}" required style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Provider (API / Manual)</label>
            <select id="er-provider-select" class="form-control" onchange="zyOwnerOnProviderSelectChange('er-provider-select','er-provider')" style="width:100%;height:30px;font-size:12px;margin-bottom:5px;">
              <option value="__custom__">Loading API providers…</option>
            </select>
            <input id="er-provider" class="form-control" value="${escapeHtml(r.provider || '')}" placeholder="Select API provider or type manually" style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Prefix *</label>
            <input id="er-prefix" class="form-control" value="${escapeHtml(r.prefix || '')}" required style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;"><i class="fas fa-lock"></i> Company Wholesale Cost *${isWnRange ? ' (Fixed $0.01)' : ''}</label>
            <input type="number" id="er-company-cost" class="form-control" value="${compCost}" step="0.0001" ${isWnRange ? 'readonly' : ''} required style="width:100%;height:30px;font-family:monospace;font-weight:700;font-size:12px;${isWnRange ? 'background:#f1f5f9;color:#0f172a;' : ''}">
          </div>
        </div>

        <!-- Col 2: Limits & Status -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-sliders"></i> Limits &amp; Status
          </h5>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Max SMS Limit / Day</label>
            <input type="number" id="er-otplimit" class="form-control" value="${r.otp_limit || 0}" style="width:100%;height:30px;font-size:12px;">
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <label class="form-label" style="font-size:11px;font-weight:700;">Status</label>
            <select id="er-active" class="form-control" style="width:100%;height:30px;font-size:12px;">
              <option value="active" ${(r.active !== false && String(r.range_status || r.status || '').toLowerCase() !== 'blocked') ? 'selected' : ''}>Active</option>
              <option value="blocked" ${(r.active === false || String(r.range_status || r.status || '').toLowerCase() === 'blocked') ? 'selected' : ''}>Blocked</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:8px;">
            <div style="font-size:11px;color:#475569;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px;line-height:1.45;">
              <i class="fas fa-shield-halved" style="color:#0f766e;"></i> <b>Time-based auto-block is disabled.</b> Numbers only move to Blocked via <b>Lamix Reclaim</b>, <b>Owner Reclaim</b>, or <b>manual Block</b> (use <b>Blocked Numbers &rarr; Block Range Numbers</b>).
            </div>
          </div>
        </div>

        <!-- Col 3: Payterm Rate Card (Locked to Range Workspace) -->
        <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:4px;">
          <h5 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
            <i class="fas fa-coins"></i> Payterm Rate ($)
          </h5>
          <div style="font-size:10.5px;margin-bottom:8px;">${isWnRange ? 'Whitenoise route locked to <b>Monthly (30/5) {W}</b>.' : 'Standard API route locked to <b>Weekly (7/3)</b>.'}</div>
          <table style="width:100%;font-size:11.5px;border-collapse:collapse;">
            ${isWnRange ? `
              <tr>
                <td style="padding:6px 0;"><b>Monthly (30/5) {W}</b><div style="font-size:10px;">Whitenoise routes · Fixed $0.008</div></td>
                <td align="right"><input type="number" id="er-pt-monthly" value="0.008" readonly step="0.0001" required style="width:85px;height:26px;font-family:monospace;font-size:11px;text-align:right;background:#f1f5f9;font-weight:700;color:#0f172a;"></td>
              </tr>
            ` : `
              <tr>
                <td style="padding:6px 0;"><b>Weekly (7/3)</b><div style="font-size:10px;">Standard routes · 3d hold</div></td>
                <td align="right"><input type="number" id="er-pt-weekly" value="${weeklyVal}" placeholder="0.012" step="0.0001" required style="width:85px;height:26px;font-family:monospace;font-size:11px;text-align:right;"></td>
              </tr>
            `}
          </table>
          ${isWnRange ? `<div style="font-size:10.5px;margin-top:8px;padding:6px 8px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:4px;color:#1e3a8a;"><i class="fas fa-lock"></i> Fixed Whitenoise Rates: <b>Owner $0.01 · Agent $0.008 · Client 2 PKR</b>.</div>` : ''}
        </div>
      </div>

      <div class="form-actions" style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary btn-sm" id="er-submit-btn"><i class="fas fa-save"></i> Save Changes</button>
      </div>
    </form>
  `);
  zyOwnerLoadProviderChoices('er-provider-select', 'er-provider', r.provider || '', false);
}

async function submitEditRange(event, rangeId) {
  event.preventDefault();
  try {
    const range_name = document.getElementById('er-name').value.trim();
    const providerVal = document.getElementById('er-provider').value.trim() || 'Manual';
    let companyCost = parseFloat(document.getElementById('er-company-cost').value) || 0;
    const rawW = (document.getElementById('er-pt-weekly')?.value ?? '').trim();
    const rawM = (document.getElementById('er-pt-monthly')?.value ?? '').trim();
    const parsedW = rawW !== '' && !isNaN(parseFloat(rawW)) ? parseFloat(rawW) : null;
    const parsedM = rawM !== '' && !isNaN(parseFloat(rawM)) ? parseFloat(rawM) : null;
    const existingR = (window._zyOwnerRangesById && window._zyOwnerRangesById[rangeId]) || null;
    const isWn = Boolean(
      (existingR && existingR.is_whitenoise) ||
      providerVal.toLowerCase().includes('whitenoise') ||
      range_name.toLowerCase().includes('whitenoise') ||
      (parsedM !== null && parsedW === null)
    );
    const payterms = {};

    if (isWn) {
      companyCost = 0.01;
      payterms['Monthly'] = 0.008;
    } else {
      const wkRate = parsedW !== null ? parsedW : parsedM;
      if (wkRate === null) {
        toast('Please enter the Weekly (7/3) payout rate', 'error');
        return;
      }
      payterms['Weekly'] = wkRate;
    }

    const active_payterms = isWn ? ['Monthly'] : ['Weekly'];
    const primaryPayterm = active_payterms[0];
    const primaryPayout = payterms[primaryPayterm] ?? 0;

    const btn = document.getElementById('er-submit-btn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Saving...'; }

    const payload = {
      range_name: range_name,
      name: range_name,
      country: document.getElementById('er-country').value.trim(),
      provider: providerVal,
      prefix: document.getElementById('er-prefix').value.trim(),
      company_cost: companyCost,
      cost: companyCost,
      payout: primaryPayout,
      payterm: primaryPayterm,
      payout_schedule: isWn ? 'monthly30_5' : 'weekly7_3',
      cycle_days: isWn ? 30 : 7,
      hold_days: isWn ? 5 : 3,
      is_whitenoise: isWn,
      payterms,
      active_payterms,
      otp_limit: parseInt(document.getElementById('er-otplimit').value) || 0,
      inactivity_days: 0,
      range_status: (document.getElementById('er-active')?.value === 'blocked' || document.getElementById('er-active')?.value === '0') ? 'blocked' : 'active',
      active: !(document.getElementById('er-active')?.value === 'blocked' || document.getElementById('er-active')?.value === '0')
    };

    const sendPatch = async (extraPin) => {
      const bodyPayload = extraPin ? { ...payload, rate_pin: extraPin } : payload;
      const resp = await fetch(`${API}/api/numbers/sms-ranges/${encodeURIComponent(rangeId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload)
      });
      const data = await resp.json().catch(() => ({}));
      return { ok: resp.ok, status: resp.status, data };
    };

    let patchRes = await sendPatch('');
    if (!patchRes.ok && patchRes.data && patchRes.data.require_rate_pin) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Save Changes'; }
      openModal('Enter Security PIN to Update Rates', `
        <div style="font-size:12.5px;color:var(--sp-text-secondary);margin-bottom:10px;">
          Enter your personal <strong>Rate Security PIN</strong> to save updated rates for <b>${escapeHtml(range_name)}</b>.
        </div>
        <div class="form-group">
          <label class="form-label" style="font-size:11px;font-weight:700;">Security PIN</label>
          <input type="password" id="er-owner-rate-pin" class="form-control monospace" maxlength="12" placeholder="Enter PIN" autocomplete="off">
        </div>
        <div id="er-owner-pin-err" style="display:none;color:#dc2626;font-size:12px;font-weight:700;margin-top:6px;"></div>
        <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" id="er-owner-pin-confirm-btn"><i class="fas fa-check"></i> Verify PIN &amp; Save</button>
        </div>
      `);
      setTimeout(() => {
        const pinInp = document.getElementById('er-owner-rate-pin');
        const cBtn = document.getElementById('er-owner-pin-confirm-btn');
        if (pinInp) pinInp.focus();
        if (cBtn) {
          cBtn.onclick = async () => {
            const pVal = String(pinInp?.value || '').trim();
            const errEl = document.getElementById('er-owner-pin-err');
            if (!pVal) {
              if (errEl) { errEl.textContent = 'Please enter your Security PIN.'; errEl.style.display = 'block'; }
              return;
            }
            cBtn.disabled = true;
            const retryRes = await sendPatch(pVal);
            if (retryRes.ok && retryRes.data && retryRes.data.id) {
              closeModal();
              toast('Range and rates updated successfully', 'success');
              renderSmsRanges({ workspace: window._zyOwnerRangesWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main') });
            } else {
              cBtn.disabled = false;
              if (errEl) { errEl.textContent = retryRes.data?.error || 'Invalid Security PIN.'; errEl.style.display = 'block'; }
            }
          };
        }
      }, 40);
      return;
    }

    const result = patchRes.ok ? patchRes.data : null;
    if (result && result.id) {
      closeModal();
      toast('Range and rates updated successfully', 'success');
      renderSmsRanges({ workspace: window._zyOwnerRangesWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main') });
    } else {
      toast(patchRes.data?.error || 'Failed to update range', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Save Changes'; }
    }
  } catch (err) {
    console.error('submitEditRange error:', err);
    toast('Error updating range: ' + err.message, 'error');
    const btn = document.getElementById('er-submit-btn');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Save Changes'; }
  }
}

// ─── UPLOAD NUMBERS ───────────────────────────────────────────────
let _uploadTab = 'existing';
function renderBulkRangeImport() {
  return renderUploadNumbers('bulk');
}
async function renderUploadNumbers(mode = 'existing', opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyUploadWorkspace = ws;
  _uploadTab = (mode === 'bulk') ? 'bulk' : 'existing';
  const ranges = await apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`) || [];
  const c = document.getElementById('page-content');
  c.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">${_uploadTab === 'bulk' ? 'Bulk Range Import' : 'Upload Numbers'}</div></div>
    </div>
    ${isWnWs ? '' : renderOwnerHubTabs('upload', _uploadTab === 'bulk' ? 'bulk-range-import' : 'upload-numbers')}
    <div id="upload-tab-content"></div>
  `;
  window._uploadRangesCache = ranges;
  renderUploadTabContent();
}

function renderUploadTabContent() {
  const wrap = document.getElementById('upload-tab-content');
  const ranges = window._uploadRangesCache || [];
  const isWnWs = window._zyUploadWorkspace === 'whitenoise';
  if (_uploadTab === 'existing') {
    wrap.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">Import Numbers to Range</div>
          <p class="text-muted fs-12">Select a range, then paste or upload numbers (TXT/CSV — one per line).</p></div>
          <span class="badge badge-blue">${ranges.length} RANGES</span>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Destination Range *</label>
            <select id="ex-range" onchange="toggleNewRangeFields()">
              <option value="">Select range…</option>
              <option value="__new__">+ Create New Range…</option>
              ${ranges.map(r => `<option value="${r.id}">${r.range_name || r.name || r.country}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Country Override</label>
            <input id="ex-country-override" placeholder="Leave blank to use range country">
          </div>
        </div>
        <div id="new-range-fields" style="display:none;background:var(--bg-hover);border-radius:var(--radius);padding:14px;margin-bottom:16px;">
          <p class="fs-12 text-muted" style="margin-bottom:10px;">Name this range and set your own payout — nothing is auto-generated.</p>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Range Name *</label>
              <input id="nr-name" placeholder="e.g. Afghanistan Apple KM 16Aug-1"></div>
            <div class="form-group"><label class="form-label">Country *</label>
              <input id="nr-country" placeholder="e.g. Afghanistan"></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Prefix</label>
              <input id="nr-prefix" placeholder="e.g. 9377056"></div>
            <div class="form-group"><label class="form-label">Carrier Rate — what they pay you ($)${isWnWs ? ' (Fixed $0.01)' : ''}</label>
              <input id="nr-cost" type="number" step="0.0001" placeholder="${isWnWs ? '0.01' : '0.004'}" value="${isWnWs ? '0.01' : ''}" ${isWnWs ? 'readonly style="background:#f1f5f9;font-weight:700;"' : ''}></div>
          </div>
          <div class="form-group">
            <label class="form-label">Payment Term *</label>
            <select id="nr-term" onchange="toggleNrTermRate()">
              ${isWnWs
                ? `<option value="Monthly" selected>Monthly (30/5) {W} — 5d Hold</option>`
                : `<option value="Weekly" selected>Weekly (7/3) — 3d Hold</option>`}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" id="nr-term-rate-label">${isWnWs ? 'Monthly (30/5) {W}' : 'Weekly (7/3)'} Payment ($) *${isWnWs ? ' (Fixed $0.008)' : ''}</label>
            <input id="nr-term-rate" type="number" step="0.0001" placeholder="${isWnWs ? '0.008' : '0.012'}" value="${isWnWs ? '0.008' : ''}" ${isWnWs ? 'readonly style="background:#f1f5f9;font-weight:700;"' : ''}>
          </div>
          ${isWnWs ? `<div style="font-size:11.5px;margin-bottom:10px;padding:7px 10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;color:#1e3a8a;"><i class="fas fa-lock"></i> Fixed Whitenoise Rates: <b>Owner $0.01 · Agent $0.008 · Client 2 PKR</b></div>` : ''}
          <div class="form-group">
            <label class="form-label">OTP Limit (per number)</label>
            <input id="nr-otp-limit" type="number" min="1" placeholder="e.g. 10">
            <small class="text-muted">Max OTPs allowed per number — shown to whoever the number is assigned to.</small>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" style="display:flex;justify-content:space-between;">
            Numbers *
            <button class="btn btn-outline btn-sm" onclick="document.getElementById('ex-file').click()"><i class="fas fa-upload"></i> Upload File (TXT/CSV/Excel)</button>
          </label>
          <textarea id="ex-numbers" rows="8" placeholder="+1234567890&#10;+9876543210&#10;001234567890"></textarea>
          <input type="file" id="ex-file" accept=".txt,.csv" style="display:none" onchange="loadNumbersFileIntoTextarea(this,'ex-numbers')">
        </div>
        <button class="btn btn-primary" style="width:100%;" onclick="submitImportToRange()"><i class="fas fa-cloud-arrow-up"></i> Import Numbers</button>
      </div>
    `;
  } else {
    wrap.innerHTML = `
      <div class="card">
        <div class="card-header"><div class="card-title">Bulk Range Import</div></div>
        <p class="text-muted fs-12" style="margin-bottom:14px;">Upload a provider file (CSV / Excel / TXT). Ranges are auto-created per termination, using the Cost/Payout you set below — nothing is auto-calculated for you.</p>
        <div style="background:var(--bg-hover);border-radius:var(--radius);padding:12px 14px;margin-bottom:16px;font-size:12px;">
          <strong>Range Name Format:</strong> Country Provider SSP MonthDay — e.g. <em>Afghanistan Vonage SSP Jul 10</em>
        </div>
        <div class="form-group">
          <label class="form-label">Provider Name (required for plain TXT, optional for CSV/Excel)</label>
          <input id="bri-provider" value="${isWnWs ? 'Whitenoise' : ''}" placeholder="e.g. IPRN, Telecom1…">
        </div>
        <div class="form-row" style="margin-bottom:16px;">
          <div class="form-group">
            <label class="form-label">Carrier Rate — what they pay you ($) *${isWnWs ? ' (Fixed $0.01)' : ''}</label>
            <input id="bri-cost" type="number" step="0.0001" placeholder="${isWnWs ? '0.01' : 'e.g. 0.02'}" value="${isWnWs ? '0.01' : ''}" ${isWnWs ? 'readonly style="background:#f1f5f9;font-weight:700;"' : ''} required>
          </div>
        </div>
        <div class="form-group" style="margin-bottom:16px;">
          <label class="form-label">Payment Term *</label>
          <select id="bri-term" onchange="toggleBriTermRate()">
            ${isWnWs
              ? `<option value="Monthly" selected>Monthly (30/5) {W} — 5d Hold</option>`
              : `<option value="Weekly" selected>Weekly (7/3) — 3d Hold</option>`}
          </select>
        </div>
        <div class="form-group" style="margin-bottom:16px;">
          <label class="form-label" id="bri-term-rate-label">${isWnWs ? 'Monthly (30/5) {W}' : 'Weekly (7/3)'} Payment ($) *${isWnWs ? ' (Fixed $0.008)' : ''}</label>
          <input id="bri-term-rate" type="number" step="0.0001" placeholder="${isWnWs ? '0.008' : 'e.g. 0.01'}" value="${isWnWs ? '0.008' : ''}" ${isWnWs ? 'readonly style="background:#f1f5f9;font-weight:700;"' : ''}>
        </div>
        ${isWnWs ? `<div style="font-size:12px;margin-bottom:14px;padding:8px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;color:#1e3a8a;"><i class="fas fa-lock"></i> Fixed Whitenoise Rates applied automatically: <b>Owner $0.01 · Agent $0.008 · Client 2 PKR</b></div>` : ''}
        <div class="form-group" style="margin-bottom:16px;">
          <label class="form-label">OTP Limit (per number)</label>
          <input id="bri-otp-limit" type="number" min="1" placeholder="e.g. 10">
          <small class="text-muted">Max OTPs allowed per number — applies to every range created from this file.</small>
        </div>
        <div class="upload-zone" id="bri-drop-zone" onclick="document.getElementById('bri-file').click()">
          <i class="fas fa-cloud-arrow-up"></i>
          <p>Drop file here or click to browse</p>
          <small>Supports CSV, Excel (.xlsx/.xls), TXT · Max 25 MB</small>
        </div>
        <input type="file" id="bri-file" accept=".csv,.txt,.xlsx,.xls" style="display:none" onchange="submitBulkRangeImport(this)">
        <div id="bri-result" style="margin-top:16px;"></div>
      </div>
    `;
    const zone = document.getElementById('bri-drop-zone');
    if (zone) {
      zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('dragover'); });
      zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
      zone.addEventListener('drop', e => {
        e.preventDefault();
        zone.classList.remove('dragover');
        const f = e.dataTransfer.files[0];
        if (f) submitBulkRangeImportFile(f);
      });
    }
  }
}

function toggleNewRangeFields() {
  const sel = document.getElementById('ex-range')?.value;
  const box = document.getElementById('new-range-fields');
  if (box) box.style.display = sel === '__new__' ? 'block' : 'none';
}

function toggleNrTermRate() {
  const term = document.getElementById('nr-term')?.value || 'Weekly';
  const label = document.getElementById('nr-term-rate-label');
  const title = term === 'Monthly' ? 'Monthly (30/5) {W}' : 'Weekly (7/3)';
  if (label) label.textContent = `${title} Payment ($) *`;
}

function toggleBriTermRate() {
  const term = document.getElementById('bri-term')?.value || 'Weekly';
  const label = document.getElementById('bri-term-rate-label');
  const title = term === 'Monthly' ? 'Monthly (30/5) {W}' : 'Weekly (7/3)';
  if (label) label.textContent = `${title} Payment ($) *`;
}

function loadNumbersFileIntoTextarea(input, textareaId) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const ta = document.getElementById(textareaId);
    if (ta) ta.value = e.target.result;
  };
  reader.readAsText(file);
}

async function submitImportToRange() {
  const rangeSel = document.getElementById('ex-range')?.value;
  const numbers = document.getElementById('ex-numbers')?.value.trim();
  const countryOverride = document.getElementById('ex-country-override')?.value.trim() || '';

  if (!rangeSel) { toast('Select a destination range', 'error'); return; }
  if (!numbers) { toast('Paste or upload at least one number', 'error'); return; }

  const payload = { numbers, country_override: countryOverride };
  if (rangeSel === '__new__') {
    const name = document.getElementById('nr-name')?.value.trim();
    const country = document.getElementById('nr-country')?.value.trim();
    const isWnMode = (window._zyUploadWorkspace === 'whitenoise') || String(name || '').toLowerCase().includes('whitenoise') || (document.getElementById('nr-term')?.value === 'Monthly');
    const term = isWnMode ? 'Monthly' : (document.getElementById('nr-term')?.value || 'Weekly');
    const rate = isWnMode ? 0.008 : document.getElementById('nr-term-rate')?.value;
    const costVal = isWnMode ? 0.01 : (document.getElementById('nr-cost')?.value || 0);
    if (!name || !country) { toast('Range name and country are required', 'error'); return; }
    if (!isWnMode && !rate) { toast(`Set the ${term} payment amount`, 'error'); return; }
    payload.new_range = {
      name, country,
      provider: isWnMode ? 'Whitenoise' : 'Manual',
      prefix: document.getElementById('nr-prefix')?.value.trim() || '',
      cost: costVal,
      payterm: term,
      payout_schedule: term === 'Monthly' ? 'monthly30_5' : 'weekly7_3',
      is_whitenoise: isWnMode,
      payout: rate,
      otp_limit: document.getElementById('nr-otp-limit')?.value || 0
    };
  } else {
    payload.range_id = parseInt(rangeSel);
  }

  const result = await apiFetch('/api/numbers/import-to-range', { method: 'POST', body: JSON.stringify(payload) });
  if (!result) return;
  let uploadMsg = `✅ Imported ${result.imported} number(s) into "${result.range_name}"`;
  if (result.skipped_duplicates) {
    uploadMsg += ` (${result.skipped_duplicates} duplicate(s) skipped)`;
  }
  toast(uploadMsg, (result.imported > 0 || !result.skipped_duplicates) ? 'success' : 'warning');
  renderUploadNumbers(_uploadTab, { workspace: window._zyUploadWorkspace || 'main' });
}

function submitBulkRangeImport(input) {
  const file = input.files?.[0];
  if (file) submitBulkRangeImportFile(file);
}

async function submitBulkRangeImportFile(file) {
  const res = document.getElementById('bri-result');
  const mode = 'iprn';
  const isWnMode = (window._zyUploadWorkspace === 'whitenoise') || (document.getElementById('bri-term')?.value === 'Monthly');
  const providerName = (document.getElementById('bri-provider')?.value.trim() || '') || (isWnMode ? 'Whitenoise' : '');
  const myCost = isWnMode ? '0.01' : (document.getElementById('bri-cost')?.value || '');
  const term = isWnMode ? 'Monthly' : (document.getElementById('bri-term')?.value || 'Weekly');
  const rate = isWnMode ? '0.008' : (document.getElementById('bri-term-rate')?.value || '');

  if (!myCost) {
    toast('Please enter your Carrier Rate before uploading', 'error');
    return;
  }
  if (!rate) {
    toast(`Set the ${term} payment amount`, 'error');
    return;
  }

  if (res) res.innerHTML = `<div class="flex-center gap-2"><div class="spinner"></div> Processing ${escapeHtml(file.name)}…</div>`;

  const form = new FormData();
  form.append('file', file);
  form.append('provider_name', providerName);
  form.append('mode', mode);
  form.append('override_cost', myCost);
  form.append('payout_schedule', term);
  form.append('override_payout', rate);
  form.append('otp_limit', document.getElementById('bri-otp-limit')?.value || '0');

  try {
    const token = getAuthToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['X-Session-Token'] = token;
    }
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    const response = await fetch('/api/numbers/bulk-range-import' + query, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: form
    });
    const d = await response.json();
    if (!response.ok) throw new Error(d.detail || 'Import failed');

    if (res) {
      res.innerHTML = `
        <div class="alert alert-success" style="margin-bottom:12px;">
          ✅ Created ${d.ranges_created} range(s), imported ${d.numbers_imported} number(s).
        </div>
        ${buildTable(['Range', 'Country', 'Provider', 'Cost', 'Term', 'Payout'],
          d.ranges.map(r => [r.name, r.country, r.provider, '$' + r.cost, r.payterm || (r.payout_schedule === 'monthly30_5' ? 'Monthly (30/5) {W}' : 'Weekly (7/3)'), '$' + r.payout]))}
      `;
    }
    toast('Bulk import complete', 'success');
  } catch (err) {
    console.error('Bulk import error:', err);
    if (res) res.innerHTML = `<div class="alert alert-danger">Failed: ${escapeHtml(err.message)}</div>`;
    toast('Bulk import failed', 'error');
  }
}

function handleFileUpload(input) {
  if (input.files && input.files[0]) uploadFile(input.files[0]);
}

async function uploadFile(file) {
  const res = document.getElementById('upload-result');
  if (!res) return;

  res.innerHTML = `<div class="flex-center gap-2"><div class="spinner"></div> Uploading ${escapeHtml(file.name)}…</div>`;

  try {
    const form = new FormData();
    form.append('file', file);
    form.append('user_id', document.getElementById('upload-user')?.value || '');
    form.append('country', document.getElementById('upload-country')?.value || '');

    const token = getAuthToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['X-Session-Token'] = token;
    }
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    const response = await fetch('/api/numbers/upload' + query, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: form
    });
    const d = await response.json();

    if (response.ok && d.imported) {
      res.innerHTML = `<div class="badge badge-green" style="font-size:13px;padding:8px 14px;">
        <i class="fas fa-circle-check"></i> Imported ${d.imported} numbers. Total: ${d.total || d.imported}</div>`;
      toast(`Imported ${d.imported} numbers`, 'success');
      loadPage('my-numbers');
    } else {
      res.innerHTML = `<div class="badge badge-red">${d.error || 'Upload failed'}</div>`;
      toast(d.error || 'Upload failed', 'error');
    }
  } catch (e) {
    res.innerHTML = `<div class="badge badge-red">Upload failed</div>`;
    toast('Upload failed', 'error');
  }
}

// ─── BLACKLIST ────────────────────────────────────────────────────
async function renderBlacklist() {
  try {
    const data = await apiFetch('/api/numbers/blacklist') || [];

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Blacklist Management</div><div class="page-subtitle">Block numbers, apps, or country patterns</div></div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" onclick="openAddBlacklistModal()"><i class="fas fa-plus"></i> Add Rule</button>
        </div>
      </div>
      ${renderOwnerHubTabs('upload', 'blacklist-management')}
      <div class="card">
        ${buildTable(
          ['#', 'Pattern', 'Type', 'Reason', 'Date Added', 'Actions'],
          data.map(b => [
            b.id || '—',
            `<span class="monospace">${b.pattern || '—'}</span>`,
            badge(b.type || 'number', 'blue'),
            b.reason || '—',
            fmtShort(b.created),
            `<button class="btn btn-danger btn-sm" onclick="deleteBlacklist(${b.id})"><i class="fas fa-trash"></i></button>`
          ])
        )}
      </div>
    `;
  } catch (err) {
    console.error('Blacklist error:', err);
    toast('Failed to load blacklist', 'error');
  }
}

function openAddBlacklistModal() {
  openModal('Add Blacklist Rule', `
    <form id="add-blacklist-form" onsubmit="submitBlacklist(event)">
      <div class="form-group"><label class="form-label">Pattern (number, prefix, or app name) *</label>
        <input id="bl-pattern" placeholder="+18005555…" required></div>
      <div class="form-group"><label class="form-label">Type</label>
        <select id="bl-type">
          <option value="number">Number</option>
          <option value="app">App</option>
          <option value="country">Country</option>
          <option value="prefix">Prefix</option>
        </select></div>
      <div class="form-group"><label class="form-label">Reason</label>
        <input id="bl-reason" placeholder="Spam, abuse…"></div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-danger" id="bl-submit-btn"><i class="fas fa-ban"></i> Block</button>
      </div>
    </form>
  `);
}

async function submitBlacklist(event) {
  event.preventDefault();

  try {
    const pattern = document.getElementById('bl-pattern').value.trim();
    const type = document.getElementById('bl-type').value;
    const reason = document.getElementById('bl-reason').value || '';

    if (!pattern) {
      toast('Pattern is required', 'error');
      return;
    }

    const btn = document.getElementById('bl-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Blocking...';
    }

    const result = await apiFetch('/api/numbers/blacklist', {
      method: 'POST',
      body: JSON.stringify({ pattern, type, reason })
    });

    if (result && result.id) {
      closeModal();
      toast('Rule added to blacklist', 'success');
      renderBlacklist();
    } else {
      toast(result?.error || 'Failed to add rule', 'error');
    }
  } catch (err) {
    console.error('Add blacklist error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('bl-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-ban"></i> Block';
    }
  }
}

async function deleteBlacklist(id) {
  if (!(await zyConfirm('Delete this blacklist rule?', { title: 'Delete Rule', confirmLabel: 'Delete', danger: true }))) return;

  try {
    await apiFetch(`/api/numbers/blacklist/${id}`, { method: 'DELETE' });
    toast('Rule removed', 'warning');
    renderBlacklist();
  } catch (err) {
    console.error('Delete blacklist error:', err);
    toast('Failed to delete rule', 'error');
  }
}

// ─── BLOCKED / INACTIVE NUMBERS (Replaces Revoke Numbers) ─────────
window._zyOwnerBlockedList = [];

async function renderBlockedNumbers(opts = {}) {
  const ws = opts?.workspace || window._zyOwnerBlockedWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  window._zyOwnerBlockedWorkspace = ws;
  const isWnWs = ws === 'whitenoise';
  const c = document.getElementById('page-content');
  if (!c) return;
  if (typeof zyCrumb === 'function') {
    zyCrumb([isWnWs ? 'RANGES' : 'SMS RANGES', 'Blocked Numbers']);
  }
  c.innerHTML = `
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title" style="color:#dc2626;"><i class="fas fa-ban"></i> Blocked Numbers</div>
        <div class="page-subtitle">${isWnWs ? 'Blocked Whitenoise numbers (Owner-reclaimed or manually blocked) hidden from Agent &amp; Client panels.' : 'Owner-reclaimed, Lamix-reclaimed/blocked, and manually blocked numbers are permanently stamped here and hidden from Agent &amp; Client pools. Time-based auto-block is disabled.'}</div>
      </div>
      <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-warning btn-sm" onclick="zyOwnerOpenBlockRangeModal()"><i class="fas fa-ban"></i> Block Range Numbers</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnerScanInactiveNumbers()"><i class="fas fa-rotate"></i> Sync Blocked Pool</button>
        <button type="button" class="btn btn-success btn-sm" onclick="zyOwnerUnblockSelectedNumbers(false)"><i class="fas fa-rotate-left"></i> Unblock to Free Pool</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="zyOwnerUnblockSelectedNumbers(true)" title="Unblock and return numbers to their previous Agent/Client"><i class="fas fa-user-check"></i> Restore to Agent/Client</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="zyOwnerDeleteBlockedNumbers()"><i class="fas fa-trash"></i> Delete Selected from System</button>
      </div>
    </div>
    <div class="apx-card zy-panel">
      <div class="apx-card-header zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div class="apx-card-title" style="color:#dc2626;">
          <i class="fas fa-triangle-exclamation"></i> Blocked Numbers (<span id="owner-blocked-count">0</span>)
        </div>
        <input type="text" id="owner-blocked-search" class="form-control" placeholder="Search number, range, agent…" oninput="zyOwnerRenderBlockedTable()" style="max-width:260px;height:32px;font-size:12.5px;">
      </div>
      <div class="apx-card-body zy-panel-body" id="owner-blocked-body" style="padding:14px;">
        <div style="text-align:center;padding:30px;color:#64748b;"><i class="fas fa-spinner fa-spin"></i> Loading blocked numbers…</div>
      </div>
    </div>`;

  try {
    const res = await apiFetch(`/api/numbers/blocked?workspace=${encodeURIComponent(ws)}`);
    window._zyOwnerBlockedList = Array.isArray(res?.data) ? res.data : [];
    zyOwnerRenderBlockedTable();
  } catch (err) {
    console.error('Blocked numbers error:', err);
    const body = document.getElementById('owner-blocked-body');
    if (body) body.innerHTML = `<div style="text-align:center;padding:24px;color:#dc2626;">${escapeHtml(err?.message || 'Failed to load blocked numbers')}</div>`;
  }
}
const renderRevokeNumbers = renderBlockedNumbers;

window.zyOwnerRenderBlockedTable = function () {
  const body = document.getElementById('owner-blocked-body');
  if (!body) return;
  const q = (document.getElementById('owner-blocked-search')?.value || '').trim().toLowerCase();
  const list = (window._zyOwnerBlockedList || []).filter(n => {
    if (!q) return true;
    return `${n.number || ''} ${n.range_name || ''} ${n.agent_username || ''} ${n.blocked_reason || ''}`.toLowerCase().includes(q);
  });
  const cnt = document.getElementById('owner-blocked-count');
  if (cnt) cnt.textContent = list.length.toLocaleString();

  if (!list.length) {
    body.innerHTML = `<div style="text-align:center;padding:36px;color:#64748b;">
      <i class="fas fa-shield-check" style="font-size:26px;color:#10b981;display:block;margin-bottom:8px;"></i>
      <b>No Blocked Numbers</b>
      <div style="font-size:12px;margin-top:4px;">Numbers appear here when reclaimed by Owner, reclaimed/blocked by Lamix, or manually blocked (per number or whole range).</div>
    </div>`;
    return;
  }

  const rows = list.map(n => {
    const cleanNum = String(n.number || '').replace(/^\++/, '');
    const reasonLow = String(n.blocked_reason || '').toLowerCase();
    let stampHtml = '<span class="badge badge-red">Manual Block</span>';
    if (n.lamix_blocked || reasonLow.includes('blocked on lamix')) {
      stampHtml = '<span class="badge badge-red"><i class="fas fa-bolt" style="margin-right:3px;"></i>Lamix Blocked</span>';
    } else if (n.reclaimed_by_lamix || reasonLow.includes('lamix')) {
      stampHtml = '<span class="badge badge-red"><i class="fas fa-bolt" style="margin-right:3px;"></i>Lamix Reclaimed</span>';
    } else if (n.owner_reclaimed || reasonLow.includes('reclaimed by owner')) {
      stampHtml = '<span class="badge badge-red"><i class="fas fa-hand" style="margin-right:3px;"></i>Owner Reclaimed</span>';
    } else if (n.manual_blocked) {
      stampHtml = '<span class="badge badge-red"><i class="fas fa-ban" style="margin-right:3px;"></i>Manual Block</span>';
    } else if (reasonLow.includes('provider')) {
      stampHtml = '<span class="badge badge-red">Provider Verify</span>';
    }
    const r = [
      { v: cleanNum, h: `<span style="font-family:monospace;font-weight:800;color:#dc2626;background:#fef2f2;padding:3px 7px;border-radius:6px;border:1px solid #fecaca;"><i class="fas fa-ban" style="margin-right:4px;font-size:10.5px;"></i>${escapeHtml(cleanNum)}</span>` },
      { v: n.range_name || '—', h: `<span style="font-weight:700;color:#dc2626;">${escapeHtml(n.range_name || '—')}</span>` },
      { v: n.agent_username || 'Unassigned', h: n.agent_username && n.agent_username !== 'Unassigned' ? `<span class="fw-600">${escapeHtml(n.agent_username)}</span>` : '<span style="color:#94a3b8;">Master Pool</span>' },
      { v: stampHtml.replace(/<[^>]+>/g, ''), h: stampHtml },
      { v: n.last_sms_at || '', h: `<span style="font-size:11.5px;color:#64748b;">${n.last_sms_at ? escapeHtml(String(n.last_sms_at).slice(0, 16).replace('T', ' ')) : 'No SMS received'}</span>` },
      { v: n.blocked_reason || 'Blocked', h: `<span style="color:#dc2626;font-weight:700;font-size:12px;">${escapeHtml(n.blocked_reason || 'Blocked')}</span>` }
    ];
    r.__id = n.id;
    return r;
  });

  body.innerHTML = zyDT2('dt-owner-blocked', {
    cols: ['Number', 'Range', 'From Agent', 'Source / Stamp', 'Last SMS', 'Reason'],
    rows,
    check: true,
    perPage: 25
  });
  if (typeof zy2Render === 'function') zy2Render('dt-owner-blocked');
};

window.zyOwnerOpenBlockRangeModal = async function () {
  const ws = window._zyOwnerBlockedWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  try {
    const raw = await apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`);
    const ranges = Array.isArray(raw) ? raw : (raw?.data || []);
    if (!ranges.length) { toast('No ranges found in this workspace', 'warning'); return; }
    openModal('Block All Active Numbers in Range', `
      <form onsubmit="zyOwnerSubmitBlockRange(event)">
        <p class="fs-12 text-muted" style="margin-bottom:12px;">
          All active numbers in the selected range will be withdrawn from Agent &amp; Client pools and moved to <b>Blocked Numbers</b> (stamped as Manual Block). SMS history &amp; payouts stay saved.
        </p>
        <div class="form-group">
          <label class="form-label">Select Range *</label>
          <select id="owner-block-range-id" required style="width:100%;height:34px;font-size:12.5px;">
            <option value="">— Choose a Range —</option>
            ${ranges.map(r => `<option value="${Number(r.id)}">${escapeHtml(r.range_name || r.name || r.country || ('Range #' + r.id))} (${Number(r.numbers_count ?? r.qty ?? 0)} total · ${Number(r.free_count ?? 0)} free)</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Reason (Optional)</label>
          <input id="owner-block-range-reason" placeholder="e.g. Range paused / manually blocked by Owner" style="width:100%;height:34px;font-size:12.5px;">
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-danger" id="owner-block-range-submit"><i class="fas fa-ban"></i> Block Range Numbers</button>
        </div>
      </form>
    `);
  } catch (err) {
    toast(err?.message || 'Failed to load ranges', 'error');
  }
};

window.zyOwnerSubmitBlockRange = async function (event) {
  event.preventDefault();
  const ws = window._zyOwnerBlockedWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const rangeId = Number(document.getElementById('owner-block-range-id')?.value || 0);
  const reason = document.getElementById('owner-block-range-reason')?.value.trim() || 'Blocked manually by Owner (range)';
  if (!rangeId) { toast('Please select a range', 'warning'); return; }
  const btn = document.getElementById('owner-block-range-submit');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Blocking...'; }
  try {
    const res = await apiFetch('/api/numbers/blocked/block', {
      method: 'POST',
      body: JSON.stringify({ range_id: rangeId, reason })
    });
    if (res && res.success) {
      closeModal();
      toast(`Blocked ${res.blocked || 0} number(s) from selected range`, 'success');
      renderBlockedNumbers({ workspace: ws });
    } else {
      toast(res?.error || 'Failed to block range numbers', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to block range numbers', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-ban"></i> Block Range Numbers'; }
  }
};

window.zyOwnerScanInactiveNumbers = async function () {
  const ws = window._zyOwnerBlockedWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  try {
    const res = await apiFetch('/api/numbers/blocked/scan', { method: 'POST', body: JSON.stringify({}) });
    if (res && res.success) {
      toast(`Blocked pool synced: ${res.total_flagged || 0} total blocked (time-based auto-block is disabled).`, 'success');
      renderBlockedNumbers({ workspace: ws });
    } else {
      toast(res?.error || 'Sync failed', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Sync failed', 'error');
  }
};

window.zyOwnerUnblockSelectedNumbers = async function (restoreAssignments = false) {
  const ws = window._zyOwnerBlockedWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const ids = (typeof zy2Checked === 'function' ? zy2Checked('dt-owner-blocked') : []).map(Number).filter(Number.isFinite);
  if (!ids.length) { toast('Select at least one blocked number to unblock', 'warning'); return; }
  try {
    const res = await apiFetch('/api/numbers/blocked/unblock', {
      method: 'POST',
      body: JSON.stringify({ number_ids: ids, restore_assignments: Boolean(restoreAssignments) })
    });
    if (res && res.success) {
      const msg = restoreAssignments
        ? `Unblocked ${res.unblocked || ids.length} number(s) (restored ${res.restored_assignments || 0} previous Agent/Client assignment(s))`
        : `Unblocked ${res.unblocked || ids.length} number(s) back to active free pool`;
      toast(msg, 'success');
      renderBlockedNumbers({ workspace: ws });
    } else {
      toast(res?.error || 'Failed to unblock numbers', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to unblock numbers', 'error');
  }
};

window.zyOwnerDeleteBlockedNumbers = async function () {
  const ws = window._zyOwnerBlockedWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const ids = (typeof zy2Checked === 'function' ? zy2Checked('dt-owner-blocked') : []).map(Number).filter(Number.isFinite);
  if (!ids.length) { toast('Select at least one blocked number to delete', 'warning'); return; }
  const ok = typeof zyConfirm === 'function'
    ? await zyConfirm(`Permanently delete ${ids.length} blocked number(s) from the entire system (Owner, Agent & Client)? This cannot be undone.`, { title: 'Delete Blocked Numbers', confirmLabel: 'Delete Permanently', danger: true })
    : true;
  if (!ok) return;
  try {
    const res = await apiFetch('/api/numbers/blocked/delete', { method: 'POST', body: JSON.stringify({ number_ids: ids }) });
    if (res && res.success) {
      toast(`Permanently deleted ${res.deleted || 0} blocked number(s) from system pool`, 'success');
      renderBlockedNumbers({ workspace: ws });
    } else {
      toast(res?.error || 'Failed to delete blocked numbers', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to delete blocked numbers', 'error');
  }
};

// ─── NUMBER VERIFY & DUPLICATE INTEGRITY HUB ──────────────────────
window._zyVerifyState = {
  ranges: [],
  providers: [],
  rangesAll: [],
  systemTotals: null,
  providerKey: 'all',
  providerLabel: 'All Providers',
  audit: null,
  verifyId: null,
  scope: 'range',
  rangeId: '',
  rangeName: '',
  summary: null,
  category: 'missing_active',
  pool: 'all',
  search: '',
  page: 1,
  limit: 50,
  total: 0,
  totalPages: 1,
  items: [],
  selectedIds: new Set(),
  selectAllActiveMissing: false,
  searchTimer: null
};

async function renderVerifyNumbers() {
  const c = document.getElementById('page-content');
  if (!c) return;
  if (typeof zyCrumb === 'function') {
    zyCrumb(['Virtual Numbers', 'Number Verify']);
  }

  c.innerHTML = `
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title" style="font-size:18px;font-weight:800;">
          <i class="fas fa-check-double" style="color:#2563eb;margin-right:6px;"></i> Number Verify &amp; Provider Reconciliation
        </div>
        <div class="page-subtitle" style="font-size:12.5px;">
          Paste or upload your active numbers from the upstream provider panel to verify which numbers are still active, block removed/dead numbers in bulk, and detect cross-range or duplicate-range collisions.
        </div>
      </div>
      <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" onclick="zyVerifyRefreshAudit(true)">
          <i class="fas fa-shield-halved"></i> Scan System Duplicates
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('blocked-numbers')">
          <i class="fas fa-ban"></i> View Blocked Numbers
        </button>
      </div>
    </div>

    <div id="zy-verify-audit-banner"></div>

    <div id="zy-verify-providers-panel" style="margin-bottom:14px;"></div>

    <div class="apx-card zy-panel" style="margin-bottom:16px;">
      <div class="apx-card-header zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div class="apx-card-title"><i class="fas fa-list-check"></i> Step 1 — Select Provider, Range &amp; Paste Active Provider Numbers</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge badge-gray" title="Whitenoise numbers are verified separately in Humax#WHT">HUMAX Main Only (Whitenoise Separate)</span>
          <span id="zy-verify-line-count" class="badge badge-blue">0 numbers pasted</span>
        </div>
      </div>
      <div class="apx-card-body" style="padding:16px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:14px;margin-bottom:14px;align-items:end;">
          <div>
            <label for="zy-verify-provider-select" class="zy-filter-label" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;display:block;margin-bottom:6px;">Select Provider</label>
            <select id="zy-verify-provider-select" class="apx-select" onchange="zyVerifyOnProviderChange(this.value)" style="width:100%;height:38px;border:1.5px solid #cbd5e1;border-radius:6px;background:#fff;padding:0 10px;font-size:13px;color:#1e293b;">
              <option value="all">All Providers (Loading…)</option>
            </select>
          </div>

          <div>
            <label class="zy-filter-label" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;display:block;margin-bottom:6px;">Verification Scope</label>
            <div style="display:flex;gap:8px;">
              <label style="flex:1;display:flex;align-items:center;gap:6px;padding:8px 12px;border:1.5px solid #cbd5e1;border-radius:6px;cursor:pointer;font-size:12.5px;font-weight:600;background:#fff;color:#1e293b;">
                <input type="radio" name="zy-verify-scope" value="range" checked onchange="zyVerifyOnScopeChange('range')"> Specific Range
              </label>
              <label style="flex:1;display:flex;align-items:center;gap:6px;padding:8px 12px;border:1.5px solid #cbd5e1;border-radius:6px;cursor:pointer;font-size:12.5px;font-weight:600;background:#fff;color:#1e293b;">
                <input type="radio" name="zy-verify-scope" value="all" onchange="zyVerifyOnScopeChange('all')"> All Ranges
              </label>
            </div>
          </div>

          <div id="zy-verify-range-wrap">
            <label for="zy-verify-range-select" class="zy-filter-label" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;display:block;margin-bottom:6px;">Select Range to Verify *</label>
            <select id="zy-verify-range-select" class="apx-select" style="width:100%;height:38px;border:1.5px solid #cbd5e1;border-radius:6px;background:#fff;padding:0 10px;font-size:13px;color:#1e293b;">
              <option value="">Loading ranges…</option>
            </select>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
            <input type="file" id="zy-verify-file" accept=".txt,.csv,.xlsx,.xls" style="display:none" onchange="zyVerifyOnFileSelected(this)">
            <button type="button" class="btn btn-outline btn-sm" style="height:38px;" onclick="document.getElementById('zy-verify-file').click()">
              <i class="fas fa-file-arrow-up"></i> Load TXT / CSV / Excel
            </button>
            <button type="button" class="btn btn-outline btn-sm" style="height:38px;" onclick="zyVerifyClearInput()">
              <i class="fas fa-eraser"></i> Clear
            </button>
          </div>
        </div>

        <div class="form-group" style="margin-bottom:12px;">
          <label for="zy-verify-textarea" class="form-label" style="font-size:12px;font-weight:700;margin-bottom:6px;display:block;">
            Provider Active Numbers List (Supports 10,000+ numbers — newline, comma, or space separated)
          </label>
          <textarea id="zy-verify-textarea" rows="7" class="form-control monospace" placeholder="Paste active numbers copied from your upstream provider panel here...&#10;e.g.&#10;233551234567&#10;233551234568&#10;..." oninput="zyVerifyUpdateCounter()" style="width:100%;font-size:12.5px;line-height:1.45;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:8px;resize:vertical;"></textarea>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="font-size:12px;color:#64748b;">
            <i class="fas fa-circle-info" style="color:#2563eb;margin-right:4px;"></i>
            When a <b>Provider</b> is selected (e.g. <b>Lamix</b>), only that provider's numbers are checked — even inside shared/mixed ranges. <b>Whitenoise</b> stays completely separate.
          </div>
          <button type="button" id="zy-verify-run-btn" class="btn btn-primary" style="height:40px;padding:0 22px;font-weight:700;" onclick="zyVerifyRun()">
            <i class="fas fa-magnifying-glass-chart"></i> Verify Numbers Against Panel
          </button>
        </div>
      </div>
    </div>

    <div id="zy-verify-results-host"></div>
  `;

  await Promise.all([zyVerifyLoadScopeRanges(), zyVerifyRefreshAudit(false)]);
}

function zyVerifyRenderProvidersStrip() {
  const host = document.getElementById('zy-verify-providers-panel');
  const st = window._zyVerifyState;
  if (!host) return;
  const totals = st.systemTotals || {};
  const providers = Array.isArray(st.providers) ? st.providers : [];
  if (!providers.length && !Number(totals.total || 0)) {
    host.innerHTML = '';
    return;
  }
  const activeKey = String(st.providerKey || 'all');
  const allCard = `
    <button type="button" onclick="zyVerifyOnProviderChange('all')"
      style="text-align:left;padding:10px 12px;border-radius:8px;cursor:pointer;border:1.5px solid ${activeKey === 'all' ? '#2563eb' : '#e2e8f0'};background:${activeKey === 'all' ? '#eff6ff' : '#fff'};transition:0.15s;">
      <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;"><i class="fas fa-layer-group" style="color:#2563eb;margin-right:4px;"></i>All Providers (System Total)</div>
      <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:2px;">${Number(totals.total || 0).toLocaleString()} <span style="font-size:11px;font-weight:600;color:#64748b;">nums</span></div>
      <div style="font-size:11px;color:#059669;">${Number(totals.active || 0).toLocaleString()} active · <span style="color:#dc2626;">${Number(totals.blocked || 0).toLocaleString()} blocked</span></div>
    </button>`;
  const pCards = providers.map(p => {
    const isSel = activeKey === p.key;
    return `
      <button type="button" onclick="zyVerifyOnProviderChange('${String(p.key).replace(/'/g, "\\'")}')"
        style="text-align:left;padding:10px 12px;border-radius:8px;cursor:pointer;border:1.5px solid ${isSel ? (p.is_lamix ? '#0284c7' : '#2563eb') : '#e2e8f0'};background:${isSel ? (p.is_lamix ? '#f0f9ff' : '#eff6ff') : '#fff'};transition:0.15s;">
        <div style="font-size:11px;font-weight:700;color:${p.is_lamix ? '#0369a1' : '#475569'};text-transform:uppercase;display:flex;align-items:center;gap:5px;">
          <i class="fas ${p.is_lamix ? 'fa-bolt' : 'fa-server'}"></i>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.label)}</span>
        </div>
        <div style="font-size:18px;font-weight:800;color:#0f172a;margin-top:2px;">${Number(p.total || 0).toLocaleString()} <span style="font-size:11px;font-weight:600;color:#64748b;">· ${Number(p.ranges_count || 0)} rng</span></div>
        <div style="font-size:11px;color:#059669;">${Number(p.active || 0).toLocaleString()} active · <span style="color:#dc2626;">${Number(p.blocked || 0).toLocaleString()} blocked</span></div>
      </button>`;
  }).join('');

  host.innerHTML = `
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
        <div style="font-size:11.5px;font-weight:800;color:#334155;text-transform:uppercase;">
          <i class="fas fa-database" style="color:#0284c7;margin-right:5px;"></i> System Numbers by Provider (Whitenoise Excluded)
        </div>
        <span style="font-size:11px;color:#64748b;">Click any provider card to filter ranges &amp; verify only its numbers</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(185px, 1fr));gap:8px;">
        ${allCard}${pCards}
      </div>
    </div>`;
}

function zyVerifyRebuildRangeOptions() {
  const sel = document.getElementById('zy-verify-range-select');
  if (!sel) return;
  const st = window._zyVerifyState;
  const pk = String(st.providerKey || 'all');
  const prev = st.rangeId || '';

  let list = [];
  if (pk === 'all') {
    list = Array.isArray(st.rangesAll) && st.rangesAll.length ? st.rangesAll : (st.ranges || []);
  } else {
    const pObj = (st.providers || []).find(p => p.key === pk);
    list = pObj && Array.isArray(pObj.ranges) ? pObj.ranges : [];
  }

  const pTag = pk === 'all' ? '' : ` — ${st.providerLabel || pk}`;
  sel.innerHTML = `<option value="">-- Select Range${list.length ? ` (${list.length})` : ' (0 for provider)'} --</option>` + list.map(r => {
    const rName = r.range_name || r.name || r.country || `Range #${r.id}`;
    const totalCnt = Number(r.total ?? r.total_count ?? r.numbers_count ?? 0);
    const blockedCnt = Number(r.blocked ?? r.blocked_count ?? 0);
    const activeCnt = Number(r.active ?? r.active_count ?? Math.max(0, totalCnt - blockedCnt));
    const mixNote = (pk === 'all' && Array.isArray(r.providers_summary) && r.providers_summary.length > 1)
      ? ` · ${r.providers_summary.length} providers`
      : pTag;
    const meta = blockedCnt > 0
      ? `${activeCnt.toLocaleString()} active · ${blockedCnt.toLocaleString()} blocked${mixNote}`
      : `${totalCnt.toLocaleString()} nums${mixNote}`;
    return `<option value="${escapeHtml(String(r.id))}"${String(r.id) === String(prev) ? ' selected' : ''}>${escapeHtml(rName)} (${escapeHtml(meta)})</option>`;
  }).join('');
}

window.zyVerifyOnProviderChange = function (providerKey) {
  const st = window._zyVerifyState;
  const pk = (!providerKey || providerKey === 'all') ? 'all' : String(providerKey);
  st.providerKey = pk;
  const pObj = (st.providers || []).find(p => p.key === pk);
  st.providerLabel = pk === 'all' ? 'All Providers' : (pObj ? pObj.label : pk);

  const pSel = document.getElementById('zy-verify-provider-select');
  if (pSel && pSel.value !== pk) pSel.value = pk;

  // Reset range selection if current range does not contain this provider's numbers
  if (pk !== 'all' && pObj && st.rangeId) {
    const exists = (pObj.ranges || []).some(r => String(r.id) === String(st.rangeId));
    if (!exists) st.rangeId = '';
  }

  zyVerifyRenderProvidersStrip();
  zyVerifyRebuildRangeOptions();
};

async function zyVerifyLoadScopeRanges() {
  const sel = document.getElementById('zy-verify-range-select');
  const pSel = document.getElementById('zy-verify-provider-select');
  if (!sel) return;
  try {
    const res = await apiFetch('/api/numbers/verify/providers?workspace=main');
    if (res && res.success) {
      const st = window._zyVerifyState;
      st.systemTotals = res.system_totals || null;
      st.providers = Array.isArray(res.providers) ? res.providers : [];
      st.rangesAll = Array.isArray(res.ranges_all) ? res.ranges_all : [];
      st.ranges = st.rangesAll;

      if (pSel) {
        const curPk = st.providerKey || 'all';
        const sysTot = Number(st.systemTotals?.total || 0);
        pSel.innerHTML = `<option value="all"${curPk === 'all' ? ' selected' : ''}>All Providers (${sysTot.toLocaleString()} nums total)</option>` +
          st.providers.map(p => `<option value="${escapeHtml(p.key)}"${curPk === p.key ? ' selected' : ''}>${p.is_lamix ? '⚡ ' : ''}${escapeHtml(p.label)} (${Number(p.total || 0).toLocaleString()} nums · ${Number(p.active || 0).toLocaleString()} active · ${Number(p.ranges_count || 0)} rng)</option>`).join('');
      }
      zyVerifyRenderProvidersStrip();
      zyVerifyRebuildRangeOptions();
      return;
    }
    const data = await apiFetch('/api/numbers/sms-ranges?workspace=main');
    const ranges = (Array.isArray(data) ? data : (data?.data || []))
      .slice()
      .sort((a, b) => String(a.range_name || a.name || '').localeCompare(String(b.range_name || b.name || ''), undefined, { sensitivity: 'base' }));
    window._zyVerifyState.ranges = ranges;
    window._zyVerifyState.rangesAll = ranges;
    zyVerifyRebuildRangeOptions();
  } catch (err) {
    sel.innerHTML = '<option value="">Failed to load ranges</option>';
  }
}

async function zyVerifyRefreshAudit(showToast = false) {
  const host = document.getElementById('zy-verify-audit-banner');
  if (!host) return;
  try {
    const res = await apiFetch('/api/numbers/verify/audit?workspace=main', { silent: !showToast });
    if (!res || !res.success) return;
    window._zyVerifyState.audit = res;
    zyVerifyRenderAuditBanner();
    if (showToast) {
      const dr = res.duplicate_ranges_count || 0;
      const dn = res.duplicate_numbers_count || 0;
      if (!dr && !dn) toast('System integrity clean: 0 duplicate range names & 0 cross-range duplicate numbers.', 'success');
      else toast(`Audit found ${dr} duplicate range name group(s) and ${dn} duplicate number(s).`, 'warning');
    }
  } catch (_) {}
}

function zyVerifyRenderAuditBanner() {
  const host = document.getElementById('zy-verify-audit-banner');
  const audit = window._zyVerifyState.audit;
  if (!host || !audit) return;

  const totals = audit.totals || {};
  const dupRanges = audit.duplicate_ranges || [];
  const dupNumsCount = Number(audit.duplicate_numbers_count || 0);
  const dupNums = audit.duplicate_numbers || [];

  const dupRangeHtml = dupRanges.length ? `
    <div style="background:#fef2f2;border:1.5px solid #fca5a5;border-radius:8px;padding:14px 16px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <div style="font-size:13.5px;font-weight:800;color:#991b1b;">
          <i class="fas fa-triangle-exclamation" style="margin-right:6px;"></i>
          Duplicate Range Names Detected (${dupRanges.length} group${dupRanges.length === 1 ? '' : 's'}) — Rename to Restore Accurate Prediction
        </div>
        <span class="badge badge-red">New duplicate range names are now blocked automatically</span>
      </div>
      <div style="display:grid;gap:8px;">
        ${dupRanges.map(grp => `
          <div style="background:#fff;border:1px solid #fecaca;border-radius:6px;padding:10px 12px;">
            <div style="font-size:12px;font-weight:700;color:#7f1d1d;margin-bottom:6px;">
              Colliding Name: "${escapeHtml(grp.display_name)}" (${grp.count} ranges)
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${(grp.ranges || []).map(r => `
                <div style="display:inline-flex;align-items:center;gap:8px;padding:5px 10px;border-radius:6px;background:#fef2f2;border:1px solid #fecaca;font-size:12px;">
                  <span><b>#${r.id}</b> ${escapeHtml(r.range_name)} <small style="color:#64748b;">(${escapeHtml(r.provider || 'Direct')} · ${r.active_numbers} active)</small></span>
                  <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;font-size:11px;" onclick="zyOwnerQuickRenameDuplicateRange(${r.id}, '${String(r.range_name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}')">
                    <i class="fas fa-pen"></i> Rename
                  </button>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  const dupNumHtml = dupNumsCount > 0 ? `
    <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:8px;padding:12px 16px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <div style="font-size:13px;font-weight:800;color:#92400e;">
          <i class="fas fa-clone" style="margin-right:6px;"></i>
          Legacy Cross-Range Duplicate Numbers Detected: ${dupNumsCount.toLocaleString()} number(s)
        </div>
        <button type="button" class="btn btn-outline btn-sm" onclick="zyVerifyToggleDupNumbersPanel()">
          <i class="fas fa-eye"></i> Inspect Duplicates
        </button>
      </div>
      <div id="zy-verify-dup-nums-panel" style="display:none;margin-top:10px;max-height:240px;overflow:auto;background:#fff;border:1px solid #fde68a;border-radius:6px;padding:8px;">
        <table class="table" style="width:100%;font-size:12px;margin:0;">
          <thead><tr><th>Number</th><th>Occurrences Across Ranges</th></tr></thead>
          <tbody>
            ${dupNums.slice(0, 50).map(dn => `
              <tr>
                <td class="monospace fw-700">${escapeHtml(dn.digits)}</td>
                <td>${(dn.occurrences || []).map(o => `<span class="badge ${o.status === 'blocked' ? 'badge-red' : 'badge-blue'}" style="margin-right:4px;">${escapeHtml(o.range_name)} (${escapeHtml(o.status)} · ${escapeHtml(o.pool_tier)})</span>`).join('')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  ` : '';

  const statsStrip = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(150px, 1fr));gap:10px;margin-bottom:14px;">
      <div class="card" style="padding:10px 14px;margin:0;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Panel Active Numbers</div>
        <div style="font-size:20px;font-weight:800;color:#059669;">${Number(totals.numbers_active || 0).toLocaleString()}</div>
      </div>
      <div class="card" style="padding:10px 14px;margin:0;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Blocked Numbers</div>
        <div style="font-size:20px;font-weight:800;color:#dc2626;">${Number(totals.numbers_blocked || 0).toLocaleString()}</div>
      </div>
      <div class="card" style="padding:10px 14px;margin:0;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Master Pool (Free)</div>
        <div style="font-size:20px;font-weight:800;color:#2563eb;">${Number(totals.master_free || 0).toLocaleString()}</div>
      </div>
      <div class="card" style="padding:10px 14px;margin:0;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Agent &amp; Client Held</div>
        <div style="font-size:20px;font-weight:800;color:#7c3aed;">${(Number(totals.agent_held || 0) + Number(totals.client_assigned || 0)).toLocaleString()}</div>
      </div>
    </div>
  `;

  host.innerHTML = statsStrip + dupRangeHtml + dupNumHtml;
}

window.zyVerifyToggleDupNumbersPanel = function () {
  const el = document.getElementById('zy-verify-dup-nums-panel');
  if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
};

window.zyOwnerQuickRenameDuplicateRange = function (rangeId, currentName) {
  openModal('Rename Duplicate Range', `
    <form onsubmit="zyOwnerSubmitQuickRenameRange(event, ${Number(rangeId)})">
      <div style="font-size:12.5px;color:#475569;margin-bottom:10px;">
        Current colliding name: <b>${escapeHtml(currentName)}</b> (#${Number(rangeId)}). Enter a unique name so SMS traffic and rates map accurately.
      </div>
      <div class="form-group" style="margin-bottom:12px;">
        <label class="form-label" style="font-size:12px;font-weight:700;">New Unique Range Name *</label>
        <input id="zy-rename-range-inp" class="form-control" value="${escapeHtml(currentName)}" required style="width:100%;height:38px;">
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary btn-sm" id="zy-rename-range-btn"><i class="fas fa-save"></i> Save Unique Name</button>
      </div>
    </form>
  `);
  setTimeout(() => {
    const inp = document.getElementById('zy-rename-range-inp');
    if (inp) { inp.focus(); inp.select(); }
  }, 50);
};

window.zyOwnerSubmitQuickRenameRange = async function (ev, rangeId) {
  ev.preventDefault();
  const nextName = String(document.getElementById('zy-rename-range-inp')?.value || '').trim();
  if (!nextName) { toast('Range name is required', 'error'); return; }
  const btn = document.getElementById('zy-rename-range-btn');
  if (btn) btn.disabled = true;
  const res = await apiFetch(`/api/numbers/sms-ranges/${encodeURIComponent(rangeId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ range_name: nextName, name: nextName })
  });
  if (btn) btn.disabled = false;
  if (res && res.id) {
    closeModal();
    toast(`Range #${rangeId} renamed to "${res.range_name}"`, 'success');
    await Promise.all([zyVerifyLoadScopeRanges(), zyVerifyRefreshAudit(false)]);
  }
};

window.zyVerifyOnScopeChange = function (scope) {
  window._zyVerifyState.scope = scope === 'all' ? 'all' : 'range';
  const wrap = document.getElementById('zy-verify-range-wrap');
  if (wrap) wrap.style.display = scope === 'all' ? 'none' : 'block';
};

window.zyVerifyClearInput = function () {
  const ta = document.getElementById('zy-verify-textarea');
  if (ta) ta.value = '';
  const f = document.getElementById('zy-verify-file');
  if (f) f.value = '';
  zyVerifyUpdateCounter();
};

window.zyVerifyUpdateCounter = function () {
  const ta = document.getElementById('zy-verify-textarea');
  const badge = document.getElementById('zy-verify-line-count');
  if (!ta || !badge) return;
  const val = ta.value || '';
  if (!val.trim()) {
    badge.textContent = '0 numbers pasted';
    return;
  }
  const tokens = val.split(/[\r\n,;|\t\s]+/).filter(Boolean);
  badge.textContent = `${tokens.length.toLocaleString()} entries pasted`;
};

window.zyVerifyOnFileSelected = function (input) {
  const file = input?.files?.[0];
  if (!file) return;
  const ext = String(file.name || '').toLowerCase();
  const ta = document.getElementById('zy-verify-textarea');
  if (!ta) return;

  if ((ext.endsWith('.xlsx') || ext.endsWith('.xls')) && typeof XLSX !== 'undefined') {
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array', cellDates: false });
        const extracted = [];
        for (const sName of (wb.SheetNames || [])) {
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1, raw: true, defval: '' });
          for (const row of rows) {
            for (const cell of (row || [])) {
              if (cell === '' || cell === null || cell === undefined) continue;
              const digits = String(typeof cell === 'number' ? Math.trunc(cell) : cell).replace(/\D/g, '');
              if (digits.length >= 6 && digits.length <= 16) extracted.push(digits);
            }
          }
        }
        ta.value = extracted.join('\n');
        zyVerifyUpdateCounter();
        toast(`Loaded ${extracted.length.toLocaleString()} numbers from ${file.name}`, 'success');
      } catch (err) {
        toast('Could not read Excel file: ' + (err.message || err), 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  } else {
    const reader = new FileReader();
    reader.onload = function (e) {
      ta.value = String(e.target.result || '');
      zyVerifyUpdateCounter();
      toast(`Loaded ${file.name}`, 'success');
    };
    reader.readAsText(file);
  }
};

async function zyVerifyRun() {
  const st = window._zyVerifyState;
  const scopeRadio = document.querySelector('input[name="zy-verify-scope"]:checked');
  const scope = scopeRadio ? scopeRadio.value : st.scope || 'range';
  const rangeId = document.getElementById('zy-verify-range-select')?.value || '';
  const providerKey = document.getElementById('zy-verify-provider-select')?.value || st.providerKey || 'all';
  const numbersText = document.getElementById('zy-verify-textarea')?.value || '';

  if (scope === 'range' && !rangeId) {
    toast('Please select a Range to verify against (or switch to All Ranges).', 'error');
    return;
  }
  if (!numbersText.trim()) {
    toast('Please paste or load your active provider numbers list first.', 'error');
    return;
  }

  const btn = document.getElementById('zy-verify-run-btn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying…';
  }

  try {
    const res = await apiFetch('/api/numbers/verify?workspace=main', {
      method: 'POST',
      body: JSON.stringify({
        workspace: 'main',
        scope,
        provider_key: providerKey,
        range_id: scope === 'range' ? Number(rangeId) : null,
        numbers_text: numbersText
      })
    });
    if (!res || !res.success) return;

    st.verifyId = res.verify_id;
    st.scope = res.scope;
    st.providerKey = res.provider_key || 'all';
    st.providerLabel = res.provider_label || 'All Providers';
    st.rangeId = res.range_id || '';
    st.rangeName = res.range_name || 'All Ranges';
    st.summary = res.summary || {};
    st.category = res.initial_category || 'missing_active';
    st.pool = 'all';
    st.search = '';
    st.page = 1;
    st.limit = 50;
    st.items = res.initial_items || [];
    st.total = Number(res.initial_total || st.items.length);
    st.totalPages = Math.max(1, Math.ceil(st.total / st.limit));
    st.selectedIds = new Set();
    st.selectAllActiveMissing = false;

    if (res.integrity_audit) {
      st.audit = { ...(st.audit || {}), ...res.integrity_audit };
      zyVerifyRenderAuditBanner();
    }

    zyVerifyRenderResultsShell();
    toast(`Verified ${Number(st.summary.matched_count || 0).toLocaleString()} active · Found ${Number(st.summary.missing_active_count || 0).toLocaleString()} missing from provider`, st.summary.missing_active_count > 0 ? 'warning' : 'success');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-magnifying-glass-chart"></i> Verify Numbers Against Panel';
    }
  }
}

function zyVerifyRenderResultsShell() {
  const host = document.getElementById('zy-verify-results-host');
  const st = window._zyVerifyState;
  const s = st.summary;
  if (!host || !s) return;

  const tabs = [
    { key: 'missing_active', label: 'Missing from Provider (Active)', count: s.missing_active_count || 0, color: '#dc2626', icon: 'fa-triangle-exclamation' },
    { key: 'matched_active', label: 'Verified Active', count: s.matched_count || 0, color: '#059669', icon: 'fa-circle-check' },
    { key: 'missing_blocked', label: 'Already Blocked', count: s.missing_blocked_count || 0, color: '#64748b', icon: 'fa-ban' },
    { key: 'other_range_dup', label: 'Other Range / Provider', count: s.other_range_dup_count || 0, color: '#d97706', icon: 'fa-clone' },
    { key: 'new_unadded', label: 'New (Not in Panel)', count: s.new_unadded_count || 0, color: '#2563eb', icon: 'fa-plus-circle' }
  ];

  const scopeProvTag = (s.provider_label && s.provider_label !== 'All Providers')
    ? ` · ${escapeHtml(s.provider_label)}`
    : '';
  host.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(175px, 1fr));gap:10px;margin-bottom:14px;">
      <div class="card" style="padding:12px 14px;margin:0;border-left:4px solid #334155;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Panel Scope (${escapeHtml(st.rangeName)}${scopeProvTag})</div>
        <div style="font-size:22px;font-weight:800;color:#0f172a;">${Number(s.scope_total || 0).toLocaleString()}</div>
        <div style="font-size:11.5px;color:#475569;">${Number(s.scope_active || 0).toLocaleString()} active · ${Number(s.scope_blocked || 0).toLocaleString()} blocked</div>
      </div>

      <div class="card" style="padding:12px 14px;margin:0;border-left:4px solid #059669;">
        <div style="font-size:11px;font-weight:700;color:#047857;text-transform:uppercase;">Verified Active (Matched)</div>
        <div style="font-size:22px;font-weight:800;color:#059669;">${Number(s.matched_count || 0).toLocaleString()}</div>
        <div style="font-size:11.5px;color:#047857;">From ${Number(s.input_unique_valid || 0).toLocaleString()} unique provider numbers</div>
      </div>

      <div class="card" style="padding:12px 14px;margin:0;border-left:4px solid #dc2626;background:#fef2f2;">
        <div style="font-size:11px;font-weight:700;color:#991b1b;text-transform:uppercase;">Missing from Provider (Active)</div>
        <div style="font-size:22px;font-weight:800;color:#dc2626;">${Number(s.missing_active_count || 0).toLocaleString()}</div>
        <div style="font-size:11.5px;color:#991b1b;">Master: ${Number(s.missing_master_count || 0).toLocaleString()} · Agent: ${Number(s.missing_agent_count || 0).toLocaleString()} · Client: ${Number(s.missing_client_count || 0).toLocaleString()}</div>
      </div>

      <div class="card" style="padding:12px 14px;margin:0;border-left:4px solid #d97706;">
        <div style="font-size:11px;font-weight:700;color:#b45309;text-transform:uppercase;">Other Ranges / Dupes</div>
        <div style="font-size:22px;font-weight:800;color:#d97706;">${Number(s.other_range_dup_count || 0).toLocaleString()}</div>
        <div style="font-size:11.5px;color:#64748b;">Batch dupes ignored: ${Number(s.input_batch_duplicates || 0).toLocaleString()}</div>
      </div>

      <div class="card" style="padding:12px 14px;margin:0;border-left:4px solid #2563eb;">
        <div style="font-size:11px;font-weight:700;color:#1d4ed8;text-transform:uppercase;">Brand-New (Not Added)</div>
        <div style="font-size:22px;font-weight:800;color:#2563eb;">${Number(s.new_unadded_count || 0).toLocaleString()}</div>
        <div style="font-size:11.5px;color:#64748b;">Present on provider, absent in panel</div>
      </div>
    </div>

    <div class="apx-card zy-panel">
      <div class="apx-card-header zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${tabs.map(t => `
            <button type="button" class="btn btn-sm ${st.category === t.key ? 'btn-primary' : 'btn-outline'}" onclick="zyVerifySwitchCategory('${t.key}')">
              <i class="fas ${t.icon}"></i> ${t.label}
              <span class="badge" style="margin-left:4px;background:${st.category === t.key ? '#fff' : '#e2e8f0'};color:${t.color};font-weight:800;">${Number(t.count).toLocaleString()}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="apx-card-body" style="padding:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${st.category !== 'new_unadded' ? `
              <select id="zy-verify-pool-filter" class="form-control" style="height:34px;font-size:12.5px;width:auto;" onchange="zyVerifyOnFilterChange()">
                <option value="all"${st.pool === 'all' ? ' selected' : ''}>All Pool Tiers</option>
                <option value="master"${st.pool === 'master' ? ' selected' : ''}>Master Pool (Free)</option>
                <option value="agent"${st.pool === 'agent' ? ' selected' : ''}>Agent Pool</option>
                <option value="client"${st.pool === 'client' ? ' selected' : ''}>Assigned to Client (via Agent)</option>
              </select>
            ` : ''}
            <input type="text" id="zy-verify-search" class="form-control" value="${escapeHtml(st.search)}" placeholder="Search number, range, agent…" oninput="zyVerifyOnSearchInput()" style="height:34px;width:230px;font-size:12.5px;">
            <select id="zy-verify-limit" class="form-control" style="height:34px;font-size:12.5px;width:auto;" onchange="zyVerifyOnLimitChange()">
              <option value="50"${st.limit === 50 ? ' selected' : ''}>50 / page</option>
              <option value="100"${st.limit === 100 ? ' selected' : ''}>100 / page</option>
              <option value="250"${st.limit === 250 ? ' selected' : ''}>250 / page</option>
            </select>
          </div>

          <div id="zy-verify-bulk-actions" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"></div>
        </div>

        <div id="zy-verify-table-wrap"></div>
      </div>
    </div>
  `;

  zyVerifyRenderBulkBar();
  zyVerifyRenderTable();
}

function zyVerifyRenderBulkBar() {
  const bar = document.getElementById('zy-verify-bulk-actions');
  const st = window._zyVerifyState;
  if (!bar || !st.summary) return;

  if (st.category === 'missing_active') {
    const missingTotal = Number(st.summary.missing_active_count || 0);
    const selCount = st.selectAllActiveMissing ? st.total : st.selectedIds.size;
    if (!missingTotal) {
      bar.innerHTML = `<span class="badge badge-green"><i class="fas fa-check"></i> All panel numbers verified active</span>`;
      return;
    }
    bar.innerHTML = `
      <button type="button" class="btn btn-outline btn-sm" onclick="zyVerifyToggleSelectAllMissing()">
        <i class="fas fa-check-double"></i> ${st.selectAllActiveMissing ? 'Clear All Selection' : `Select All ${st.total.toLocaleString()} Missing`}
      </button>
      <button type="button" class="btn btn-warning btn-sm" style="background:#ea580c;border-color:#ea580c;color:#fff;" ${selCount > 0 ? '' : 'disabled'} onclick="zyVerifyBlockSelected()">
        <i class="fas fa-ban"></i> Block Selected (${selCount.toLocaleString()})
      </button>
      <button type="button" class="btn btn-danger btn-sm" onclick="zyVerifyBlockAllMissing()">
        <i class="fas fa-ban"></i> Block All ${st.total.toLocaleString()} Missing
      </button>
    `;
  } else if (st.category === 'new_unadded' && Number(st.summary.new_unadded_count || 0) > 0 && st.rangeId) {
    bar.innerHTML = `
      <button type="button" class="btn btn-success btn-sm" onclick="zyVerifyAddNewToRange()">
        <i class="fas fa-plus-circle"></i> Add All ${Number(st.summary.new_unadded_count).toLocaleString()} New to ${escapeHtml(st.rangeName)}
      </button>
    `;
  } else {
    bar.innerHTML = '';
  }
}

function zyVerifyRenderTable() {
  const wrap = document.getElementById('zy-verify-table-wrap');
  const st = window._zyVerifyState;
  if (!wrap) return;

  const items = st.items || [];
  if (!items.length) {
    wrap.innerHTML = `<div style="text-align:center;padding:34px;color:#64748b;font-size:13px;">No numbers match this tab/filter.</div>`;
    return;
  }

  const showChecks = st.category === 'missing_active';
  const allPageChecked = showChecks && items.length > 0 && items.every(x => st.selectAllActiveMissing || st.selectedIds.has(Number(x.id)));

  const rowsHtml = items.map(item => {
    const id = Number(item.id || 0);
    const checked = st.selectAllActiveMissing || st.selectedIds.has(id);
    const statusBadge = item.status === 'blocked'
      ? '<span class="badge badge-red">Blocked</span>'
      : (item.status === 'not_in_panel'
        ? '<span class="badge badge-blue">Not Added</span>'
        : (item.pool_tier === 'master'
          ? '<span class="badge badge-green">Active (Master Free)</span>'
          : '<span class="badge badge-blue">Active (Assigned)</span>'));
    const tierTxt = item.pool_label || (st.category === 'new_unadded' ? 'New Provider Number' : '—');
    const agTxt = item.agent_username ? escapeHtml(item.agent_username) : '—';
    const rangeCol = st.category === 'other_range_dup'
      ? `<span class="badge badge-amber" style="background:#fef3c7;color:#92400e;">Exists in: ${escapeHtml(item.existing_range_name || item.range_name || '—')}${item.existing_provider_label ? ` · ${escapeHtml(item.existing_provider_label)}` : ''}</span>`
      : escapeHtml(item.range_name || '—');
    const provBadge = item.provider_label
      ? `<span class="badge ${item.is_lamix ? 'badge-blue' : 'badge-gray'}" style="font-size:11px;">${item.is_lamix ? '<i class="fas fa-bolt" style="margin-right:3px;"></i>' : ''}${escapeHtml(item.provider_label)}</span>`
      : '—';

    return `
      <tr>
        ${showChecks ? `<td><input type="checkbox" ${checked ? 'checked' : ''} onchange="zyVerifyToggleRow(${id}, this.checked)"></td>` : ''}
        <td class="monospace fw-700">${escapeHtml(item.number || item.digits || '')}</td>
        <td>${rangeCol}</td>
        <td>${provBadge}</td>
        <td>${escapeHtml(tierTxt)}</td>
        <td>${agTxt}</td>
        <td>${statusBadge}</td>
        <td>${Number(item.sms_count || 0).toLocaleString()}</td>
      </tr>
    `;
  }).join('');

  const pageFrom = ((st.page - 1) * st.limit) + 1;
  const pageTo = Math.min(st.total, pageFrom + items.length - 1);

  wrap.innerHTML = `
    ${st.selectAllActiveMissing ? `
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:8px 12px;margin-bottom:10px;font-size:12.5px;color:#991b1b;font-weight:700;">
        <i class="fas fa-check-double" style="margin-right:5px;"></i>
        All ${st.total.toLocaleString()} matching active missing numbers across all pages are selected for blocking.
      </div>
    ` : ''}
    <div style="overflow-x:auto;">
      <table class="table" style="width:100%;font-size:12.5px;">
        <thead>
          <tr>
            ${showChecks ? `<th style="width:34px;"><input type="checkbox" ${allPageChecked ? 'checked' : ''} onchange="zyVerifyTogglePageAll(this.checked)"></th>` : ''}
            <th>Number</th>
            <th>Range</th>
            <th>Provider</th>
            <th>Pool Tier</th>
            <th>Agent</th>
            <th>Status</th>
            <th>SMS</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:12px;font-size:12px;color:#64748b;">
      <div>Showing <b>${pageFrom.toLocaleString()}–${pageTo.toLocaleString()}</b> of <b>${st.total.toLocaleString()}</b></div>
      <div style="display:flex;align-items:center;gap:6px;">
        <button type="button" class="btn btn-outline btn-sm" ${st.page <= 1 ? 'disabled' : ''} onclick="zyVerifyGoPage(${st.page - 1})"><i class="fas fa-chevron-left"></i> Prev</button>
        <span style="padding:0 6px;">Page <b>${st.page}</b> / <b>${st.totalPages}</b></span>
        <button type="button" class="btn btn-outline btn-sm" ${st.page >= st.totalPages ? 'disabled' : ''} onclick="zyVerifyGoPage(${st.page + 1})">Next <i class="fas fa-chevron-right"></i></button>
      </div>
    </div>
  `;
}

async function zyVerifyLoadItems(targetPage = 1) {
  const st = window._zyVerifyState;
  if (!st.verifyId) return;
  const params = new URLSearchParams({
    category: st.category,
    pool: st.pool,
    search: st.search,
    page: String(Math.max(1, targetPage)),
    limit: String(st.limit)
  });
  const res = await apiFetch(`/api/numbers/verify/${encodeURIComponent(st.verifyId)}/items?${params.toString()}`);
  if (!res || !res.success) return;
  st.items = res.items || [];
  st.total = Number(res.total || 0);
  st.page = Number(res.page || 1);
  st.totalPages = Number(res.total_pages || 1);
  if (res.summary) st.summary = res.summary;
  zyVerifyRenderResultsShell();
}

window.zyVerifySwitchCategory = function (cat) {
  const st = window._zyVerifyState;
  st.category = cat;
  st.page = 1;
  st.selectedIds = new Set();
  st.selectAllActiveMissing = false;
  zyVerifyLoadItems(1);
};

window.zyVerifyOnFilterChange = function () {
  const st = window._zyVerifyState;
  st.pool = document.getElementById('zy-verify-pool-filter')?.value || 'all';
  st.page = 1;
  st.selectedIds = new Set();
  st.selectAllActiveMissing = false;
  zyVerifyLoadItems(1);
};

window.zyVerifyOnLimitChange = function () {
  const st = window._zyVerifyState;
  st.limit = parseInt(document.getElementById('zy-verify-limit')?.value, 10) || 50;
  st.page = 1;
  zyVerifyLoadItems(1);
};

window.zyVerifyOnSearchInput = function () {
  const st = window._zyVerifyState;
  st.search = (document.getElementById('zy-verify-search')?.value || '').trim();
  clearTimeout(st.searchTimer);
  st.searchTimer = setTimeout(() => {
    st.page = 1;
    st.selectAllActiveMissing = false;
    zyVerifyLoadItems(1);
  }, 250);
};

window.zyVerifyGoPage = function (p) {
  zyVerifyLoadItems(p);
};

window.zyVerifyToggleRow = function (id, checked) {
  const st = window._zyVerifyState;
  st.selectAllActiveMissing = false;
  if (checked) st.selectedIds.add(Number(id));
  else st.selectedIds.delete(Number(id));
  zyVerifyRenderBulkBar();
};

window.zyVerifyTogglePageAll = function (checked) {
  const st = window._zyVerifyState;
  st.selectAllActiveMissing = false;
  for (const item of (st.items || [])) {
    const id = Number(item.id);
    if (!Number.isFinite(id) || id <= 0) continue;
    if (checked) st.selectedIds.add(id);
    else st.selectedIds.delete(id);
  }
  zyVerifyRenderBulkBar();
  zyVerifyRenderTable();
};

window.zyVerifyToggleSelectAllMissing = function () {
  const st = window._zyVerifyState;
  st.selectAllActiveMissing = !st.selectAllActiveMissing;
  if (!st.selectAllActiveMissing) st.selectedIds.clear();
  zyVerifyRenderBulkBar();
  zyVerifyRenderTable();
};

async function zyVerifyExecuteBlock(blockAll) {
  const st = window._zyVerifyState;
  if (!st.verifyId) return;
  const count = blockAll ? st.total : st.selectedIds.size;
  if (!count) { toast('Select at least one number to block.', 'warning'); return; }

  const ok = typeof zyConfirm === 'function'
    ? await zyConfirm(
        `Block ${count.toLocaleString()} number(s) removed by the provider? They will move to Blocked Numbers (Red) and cannot be allocated.`,
        { title: 'Confirm Bulk Block', confirmLabel: `Block ${count.toLocaleString()} Numbers`, danger: true }
      )
    : true;
  if (!ok) return;

  const payload = blockAll
    ? { block_all: true, pool: st.pool, search: st.search, reason: 'Removed by Provider (Verify Sync)' }
    : { block_all: false, number_ids: Array.from(st.selectedIds), reason: 'Removed by Provider (Verify Sync)' };

  const res = await apiFetch(`/api/numbers/verify/${encodeURIComponent(st.verifyId)}/block-missing`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  if (!res || !res.success) return;

  toast(`Blocked ${Number(res.blocked || 0).toLocaleString()} number(s) successfully.`, 'success');
  st.selectedIds.clear();
  st.selectAllActiveMissing = false;
  if (res.summary) st.summary = res.summary;
  await Promise.all([zyVerifyLoadItems(1), zyVerifyLoadScopeRanges(), zyVerifyRefreshAudit(false)]);
}

window.zyVerifyBlockSelected = function () {
  const st = window._zyVerifyState;
  zyVerifyExecuteBlock(Boolean(st.selectAllActiveMissing));
};

window.zyVerifyBlockAllMissing = function () {
  zyVerifyExecuteBlock(true);
};

window.zyVerifyAddNewToRange = async function () {
  const st = window._zyVerifyState;
  if (!st.verifyId || !st.rangeId) return;
  const cnt = Number(st.summary?.new_unadded_count || 0);
  if (!cnt) return;
  const ok = typeof zyConfirm === 'function'
    ? await zyConfirm(`Add ${cnt.toLocaleString()} brand-new verified number(s) into "${st.rangeName}"? Duplicate checks remain active.`, {
        title: 'Add New Numbers to Range',
        confirmLabel: `Add ${cnt.toLocaleString()} Numbers`
      })
    : true;
  if (!ok) return;

  const res = await apiFetch(`/api/numbers/verify/${encodeURIComponent(st.verifyId)}/add-new`, {
    method: 'POST',
    body: JSON.stringify({ range_id: Number(st.rangeId) })
  });
  if (!res || !res.success) return;
  toast(`Added ${Number(res.inserted || 0).toLocaleString()} new number(s) into "${res.range_name}".`, 'success');
  if (res.summary) st.summary = res.summary;
  await Promise.all([zyVerifyLoadItems(1), zyVerifyLoadScopeRanges(), zyVerifyRefreshAudit(false)]);
};

async function doRevokeNumbers(event) {
  event.preventDefault();

  try {
    const userId = document.getElementById('revoke-user').value;
    const number = document.getElementById('revoke-number').value.trim();
    const count = parseInt(document.getElementById('revoke-count').value) || 0;
    const reason = document.getElementById('revoke-reason').value || '';

    if (!userId) {
      toast('Please select a user', 'error');
      return;
    }

    const btn = document.getElementById('revoke-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Revoking...';
    }

    const payload = { user_id: parseInt(userId), reason };
    if (number) payload.number = number;
    if (count > 0) payload.count = count;

    const result = await apiFetch('/api/numbers/revoke', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (result && result.success) {
      toast(`Revoked ${result.revoked || count || 'numbers'} from user`, 'warning');
      document.getElementById('revoke-form')?.reset();
      loadPage('my-numbers');
    } else {
      toast(result?.error || 'Revocation failed', 'error');
    }
  } catch (err) {
    console.error('Revoke error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('revoke-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-rotate-right"></i> Revoke Numbers';
    }
  }
}

// ─── HELPERS ──────────────────────────────────────────────────────
function zyHighlightOtp(msg) {
  if (!msg) return '—';
  return (typeof zyEsc === 'function')
    ? zyEsc(msg)
    : String(msg).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
}

function zyToolbarFilterTable(tableId, val) {
  const table = document.getElementById(tableId);
  if (!table) return;
  const q = String(val || '').toLowerCase().trim();
  const rows = table.querySelectorAll('tbody tr');
  rows.forEach(r => {
    const txt = r.textContent.toLowerCase();
    r.style.display = (!q || txt.includes(q)) ? '' : 'none';
  });
}

// ─── PROFIT STATS ─────────────────────────────────────────────────
async function renderProfitStats(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  try {
    const stats = await apiFetch(`/api/sms/stats?workspace=${encodeURIComponent(ws)}`);
    if (!stats) return;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">${isWnWs ? 'Whitenoise Profit Stats' : 'Profit Stats'}</div><div class="page-subtitle">${isWnWs ? 'Monthly {W} Whitenoise earnings overview & analytics' : 'Main API earnings overview and analytics'}</div></div>
      </div>
      ${renderOwnerHubTabs('analytics', isWnWs ? 'wn-profit-stats' : 'profit-stats', ws)}
      <div class="stats-grid">
        ${statCard('Total Revenue', 'fas fa-dollar-sign', '$' + (stats.total_profit || 0), 'green', 'All time')}
        ${statCard('Delivered SMS', 'fas fa-circle-check', stats.delivered || 0, 'blue', 'Billed messages')}
        ${statCard('Success Rate', 'fas fa-chart-line', stats.total_sms ? Math.round((stats.delivered / stats.total_sms) * 100) + '%' : '0%', 'purple', 'Delivery success')}
        ${statCard('Avg per SMS', 'fas fa-coins', '$' + (stats.total_sms ? zyFmtMoney((stats.total_profit / stats.total_sms), 5) : '0'), 'yellow', 'Per message')}
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">Daily Profit (Last 30 Days)</div></div>
        <div class="chart-container"><canvas id="profit-chart"></canvas></div>
      </div>
    `;

    try {
      const ctx = document.getElementById('profit-chart');
      const profitData = stats.daily_profit || Array.from({ length: 30 }, () => 0);
      if (ctx && typeof Chart !== 'undefined') {
        new Chart(ctx, {
          type: 'bar',
          data: {
            labels: Array.from({ length: 30 }, (_, i) => `Day ${i + 1}`),
            datasets: [{
              data: profitData,
              label: 'Profit ($)',
              backgroundColor: 'rgba(51,65,85,0.2)',
              borderColor: '#334155',
              borderWidth: 1,
              borderRadius: 3
            }]
          },
          options: chartOpts()
        });
      }
    } catch (err) {
      console.warn('Chart render error:', err);
    }
  } catch (err) {
    console.error('Profit stats error:', err);
    toast('Failed to load profit stats', 'error');
  }
}

// ─── LIVE OTP FEED ────────────────────────────────────────────────
function renderLiveOtpFeed() {
  const c = document.getElementById('page-content');
  c.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Live OTP Feed</div><div class="page-subtitle">Real-time incoming OTP messages</div></div>
      <div class="page-actions">
        <span class="badge badge-red" style="font-size:12px;padding:5px 12px;">
          <span class="pulse-dot" style="display:inline-block;"></span> LIVE
        </span>
        <button class="btn btn-outline btn-sm" id="feed-pause" onclick="toggleFeedPause()"><i class="fas fa-pause"></i> Pause</button>
        <button class="btn btn-outline btn-sm" onclick="document.getElementById('otp-feed').innerHTML=''"><i class="fas fa-trash"></i> Clear</button>
      </div>
    </div>
    ${renderOwnerHubTabs('live', 'live-otp-feed')}
    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);">
      <div class="stat-card"><div class="stat-icon green"><i class="fas fa-bell"></i></div>
        <div><div class="stat-label">Total Today</div><div class="stat-value" id="otp-total">0</div></div></div>
      <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-mobile-screen"></i></div>
        <div><div class="stat-label">WhatsApp</div><div class="stat-value" id="otp-whatsapp">0</div></div></div>
      <div class="stat-card"><div class="stat-icon cyan"><i class="fas fa-paper-plane"></i></div>
        <div><div class="stat-label">Telegram</div><div class="stat-value" id="otp-telegram">0</div></div></div>
      <div class="stat-card"><div class="stat-icon yellow"><i class="fas fa-google"></i></div>
        <div><div class="stat-label">Google</div><div class="stat-value" id="otp-google">0</div></div></div>
    </div>
    <div class="card">
      <div class="card-header"><div class="card-title">Incoming OTPs</div></div>
      <div id="otp-feed" class="live-feed" style="max-height:500px;">
        <div class="empty-state" style="padding:40px 20px;">
          <i class="fas fa-satellite-dish" style="font-size:28px;color:var(--text-muted);margin-bottom:10px;display:block;"></i>
          <p style="color:var(--text-muted);">Waiting for real incoming OTPs — this feed only shows genuine messages received through your CR API and Web Scraping connections.</p>
        </div>
      </div>
    </div>
  `;
  startOtpFeed();
}

let otpPaused = false;
let otpCounts = { total: 0, WhatsApp: 0, Telegram: 0, Google: 0 };

function toggleFeedPause() {
  otpPaused = !otpPaused;
  const btn = document.getElementById('feed-pause');
  if (btn) {
    btn.innerHTML = otpPaused ? '<i class="fas fa-play"></i> Resume' : '<i class="fas fa-pause"></i> Pause';
  }
}

function startOtpFeed() {
  otpPaused = false;
  otpCounts = { total: 0, WhatsApp: 0, Telegram: 0, Google: 0 };
  const seenOtpIds = new Set();

  const appendOtpItem = (d) => {
    const feed = document.getElementById('otp-feed');
    if (!feed) return false;
    const dedupKey = d.id != null ? `id:${d.id}` : `m:${d.number || ''}|${d.timestamp || ''}|${d.message || ''}`;
    if (seenOtpIds.has(dedupKey)) return true;
    seenOtpIds.add(dedupKey);

    const emptyState = feed.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    otpCounts.total++;
    if (otpCounts[d.app] !== undefined) otpCounts[d.app]++;

    const el = document.getElementById('otp-total');
    if (el) el.textContent = otpCounts.total;

    ['WhatsApp', 'Telegram', 'Google'].forEach(a => {
      const e2 = document.getElementById('otp-' + a.toLowerCase());
      if (e2) e2.textContent = otpCounts[a] || 0;
    });

    const item = document.createElement('div');
    item.className = 'feed-item';
    const timeLabel = d.timestamp
      ? String(d.timestamp).replace('T', ' ').replace(/Z$/i, '').slice(0, 19)
      : (d.date || new Date().toLocaleTimeString());
    item.innerHTML = `
      <div class="feed-app-icon" style="background:${appColor(d.app)};min-width:36px">${escapeHtml(d.app ? d.app[0] : '?')}</div>
      <div class="feed-info">
        <div class="feed-number"><strong>${escapeHtml(d.app || '—')}</strong> &nbsp;<span class="monospace">${escapeHtml(d.number || '—')}</span> ${d.otp ? `<span class="badge badge-green" style="margin-left:6px;font-size:12px;font-weight:700;"><i class="fas fa-key" style="margin-right:3px;"></i>OTP: ${escapeHtml(d.otp)}</span>` : ''}</div>
        <div class="feed-msg">${escapeHtml(d.message || '—')}</div>
      </div>
      <div class="feed-meta">
        <div class="feed-time">${escapeHtml(timeLabel)}</div>
        <div class="feed-country">${escapeHtml(d.country || '—')} · ${escapeHtml(d.provider || '—')}</div>
      </div>
    `;
    feed.prepend(item);
    if (feed.children.length > 50) feed.lastChild.remove();
    return true;
  };

  const syncLatestOtps = async () => {
    const feed = document.getElementById('otp-feed');
    if (!feed) return false;
    if (otpPaused) return true;
    try {
      const logs = await apiFetch('/api/sms/logs?limit=30&workspace=main');
      const data = (logs && logs.data) || [];
      const ordered = [...data].reverse();
      for (const d of ordered) {
        appendOtpItem(d);
      }
    } catch (_) {}
    return true;
  };

  // Load recent OTPs immediately when page opens
  syncLatestOtps();

  const wsProto = location.protocol === 'https:' ? 'wss' : 'ws';
  try {
    const ws = new WebSocket(`${wsProto}://${location.host}/ws/live-otp`);
    activeWS.push(ws);

    ws.onmessage = e => {
      if (otpPaused) return;
      try {
        const raw = JSON.parse(e.data);
        if (raw.type !== 'otp') return; // ignore heartbeat/keep-alive pings
        const d = raw.data || raw;
        if (!appendOtpItem(d)) ws.close();
      } catch (err) {
        console.warn('WebSocket message error:', err);
      }
    };
  } catch (_) {}

  // Live 4-second syncing fallback (shared dedup with WebSocket)
  const otpPoller = setInterval(async () => {
    const alive = await syncLatestOtps();
    if (!alive) clearInterval(otpPoller);
  }, 4000);
  activePollers.push(otpPoller);
}

// ─── SMS ANALYTICS ────────────────────────────────────────────────
async function renderSmsAnalytics(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  try {
    const stats = await apiFetch(`/api/sms/stats?workspace=${encodeURIComponent(ws)}`);
    if (!stats) return;

    const delivRate = stats.total_sms > 0 ? Math.round((stats.delivered / stats.total_sms) * 100) : 0;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">${isWnWs ? 'Whitenoise SMS Analytics' : 'SMS Analytics'}</div><div class="page-subtitle">${isWnWs ? 'Monthly {W} Whitenoise traffic, delivery & performance metrics' : 'Main API traffic, delivery & performance metrics'}</div></div>
      </div>
      ${renderOwnerHubTabs('analytics', isWnWs ? 'wn-analytics' : 'sms-analytics', ws)}
      <div class="stats-grid">
        ${statCard('Total SMS', 'fas fa-comment-sms', stats.total_sms || 0, 'blue', 'All messages')}
        ${statCard('Delivery Rate', 'fas fa-chart-line', delivRate + '%', 'green', 'Success %')}
        ${statCard('Failed', 'fas fa-xmark', stats.failed || 0, 'red', 'Delivery failures')}
        ${statCard('Total Profit', 'fas fa-dollar-sign', '$' + (stats.total_profit || 0), 'yellow', 'Earned')}
      </div>
      <div class="charts-grid">
        <div class="card">
          <div class="card-header"><div class="card-title">Hourly Traffic</div></div>
          <div class="chart-container"><canvas id="hourly-chart"></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">App Distribution</div></div>
          <div class="chart-container"><canvas id="app-dist-chart"></canvas></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">Delivery Success Gauge</div></div>
        <div style="text-align:center;padding:20px;">
          <div style="font-size:64px;font-weight:800;color:var(--green-light)">${delivRate}%</div>
          <div class="text-muted">Overall Delivery Success Rate</div>
          <div class="progress-bar" style="margin-top:16px;height:12px;">
            <div class="progress-bar-fill green" style="width:${delivRate}%"></div>
          </div>
        </div>
      </div>
    `;

    try {
      const trafficData = stats.hourly_traffic || Array.from({ length: 24 }, () => 0);
      const ctx1 = document.getElementById('hourly-chart');
      if (ctx1 && typeof Chart !== 'undefined') {
        new Chart(ctx1, {
          type: 'line',
          data: {
            labels: Array.from({ length: 24 }, (_, i) => `${i}:00`),
            datasets: [{
              data: trafficData,
              label: 'SMS/hr',
              borderColor: '#334155',
              backgroundColor: 'rgba(51,65,85,0.08)',
              fill: true,
              tension: 0.4,
              pointRadius: 0,
              borderWidth: 2
            }]
          },
          options: chartOpts()
        });
      }

      const ctx2 = document.getElementById('app-dist-chart');
      if (ctx2 && typeof Chart !== 'undefined') {
        const dist = stats.app_breakdown || { WhatsApp: 30, Telegram: 25, Google: 20, Amazon: 15, Others: 10 };
        new Chart(ctx2, {
          type: 'doughnut',
          data: {
            labels: Object.keys(dist),
            datasets: [{
              data: Object.values(dist),
              backgroundColor: ['#25d366', '#2aabee', '#4285f4', '#ff9900', '#8b949e'],
              borderColor: 'transparent',
              hoverOffset: 6
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: 'right',
                labels: {
                  color: '#8b949e',
                  font: { size: 11 }
                }
              }
            }
          }
        });
      }
    } catch (err) {
      console.warn('Chart render error:', err);
    }
  } catch (err) {
    console.error('SMS Analytics error:', err);
    toast('Failed to load analytics', 'error');
  }
}

// ─── FAILED SMS ───────────────────────────────────────────────────
async function renderFailedSms(page = 1) {
  try {
    const data = await apiFetch(`/api/sms/logs?page=${page}&limit=20&status=failed&workspace=main`);
    if (!data) return;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Failed SMS</div><div class="page-subtitle">Delivery failures and errors</div></div>
        <div class="page-actions">
          <button class="btn btn-outline btn-sm" onclick="toast('Export started', 'info')"><i class="fas fa-download"></i> Export</button>
        </div>
      </div>
      <div class="card">
        ${buildTable(
          ['#', 'Number', 'App', 'Error', 'Timestamp'],
          (data.data || []).map(s => [
            s.id || '—',
            `<span class="monospace">${s.number || '—'}</span>`,
            `<span style="color:${appColor(s.app)}">${s.app || '—'}</span>`,
            badge(s.error || 'Route Error', 'red'),
            fmtShort(s.timestamp)
          ])
        )}
        ${pagination(page, data.total || 0, 20, renderFailedSms)}
      </div>
    `;
  } catch (err) {
    console.error('Failed SMS error:', err);
    toast('Failed to load failed SMS', 'error');
  }
}

// ─── LIVE TRAFFIC ─────────────────────────────────────────────────
function renderLiveTraffic() {
  const c = document.getElementById('page-content');
  c.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Live Traffic</div><div class="page-subtitle">Real-time SMS throughput monitor</div></div>
      <div class="page-actions"><span class="badge badge-green"><span class="pulse-dot" style="display:inline-block;"></span> Live</span></div>
    </div>
    ${renderOwnerHubTabs('live', 'live-traffic')}
    <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);">
      <div class="stat-card"><div class="stat-icon green"><i class="fas fa-chart-line"></i></div>
        <div><div class="stat-label">Messages/sec</div><div class="stat-value" id="lt-mps">—</div></div></div>
      <div class="stat-card"><div class="stat-icon blue"><i class="fas fa-comment-sms"></i></div>
        <div><div class="stat-label">Total This Session</div><div class="stat-value" id="lt-total">0</div></div></div>
      <div class="stat-card"><div class="stat-icon yellow"><i class="fas fa-percent"></i></div>
        <div><div class="stat-label">Success Rate</div><div class="stat-value" id="lt-rate">—</div></div></div>
    </div>
    <div class="card">
      <div class="chart-container" style="height:280px;"><canvas id="live-traffic-chart"></canvas></div>
    </div>
  `;

  const labels = [],
    data = [];
  let total = 0;

  const ctx = document.getElementById('live-traffic-chart');
  const chart = (ctx && typeof Chart !== 'undefined') ? new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data,
        label: 'MPS',
        borderColor: '#334155',
        backgroundColor: 'rgba(51,65,85,0.08)',
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        borderWidth: 2
      }]
    },
    options: chartOpts()
  }) : null;

  const wsProto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${wsProto}://${location.host}/ws/live-traffic`);
  activeWS.push(ws);

  ws.onmessage = e => {
    try {
      const d = JSON.parse(e.data);
      const mpsEl = document.getElementById('lt-mps');
      const totEl = document.getElementById('lt-total');
      const rateEl = document.getElementById('lt-rate');
      if (!mpsEl) { ws.close(); return; }

      mpsEl.textContent = d.mps || '—';
      total += d.mps || 0;
      totEl.textContent = total;
      rateEl.textContent = (d.success_rate || 0) + '%';

      labels.push(new Date(d.timestamp || Date.now()).toLocaleTimeString());
      data.push(d.mps || 0);

      if (labels.length > 60) { labels.shift();
        data.shift(); }
      if (chart) chart.update('none');
    } catch (err) {
      console.warn('WebSocket message error:', err);
    }
  };

  ws.onerror = () => {
    const mpsEl = document.getElementById('lt-mps');
    if (mpsEl) mpsEl.textContent = '⚠️';
  };
}

// ─── REGISTRATION REQUESTS ────────────────────────────────────────
async function renderRegistrationRequests() {
  try {
    const raw = await apiFetch('/api/registration-requests');
    const data = Array.isArray(raw) ? raw : (raw?.data || []);
    const pending = data.filter(r => r.status === 'pending').length;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Registration Requests</div>
        <div class="page-subtitle">${pending} pending</div></div>
      </div>
      <div class="card">
        ${buildTable(
          ['Username', 'Email', 'Role', 'Company', 'Status', 'Time', 'Actions'],
          data.map(r => [
            `<span class="zy-col-username"><strong>${escapeHtml(r.username || '—')}</strong></span>`,
            r.email || '—',
            roleBadge(r.role),
            r.company || '—',
            statusBadge(r.status),
            fmtShort(r.timestamp),
            r.status === 'pending' ? `
              <button class="btn btn-success btn-sm" onclick="approveReg(${r.id})"><i class="fas fa-check"></i> Approve</button>
              <button class="btn btn-danger btn-sm" onclick="rejectReg(${r.id})"><i class="fas fa-times"></i> Reject</button>
            ` : '—'
          ])
        )}
      </div>
    `;
  } catch (err) {
    console.error('Registration requests error:', err);
    toast('Failed to load registration requests', 'error');
  }
}

async function approveReg(id) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      await apiFetch(`/api/registration-requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
      toast('Registration approved', 'success');
      if (ui) await ui.preserveScroll(() => renderRegistrationRequests());
      else renderRegistrationRequests();
    } catch (err) {
      console.error('Approve error:', err);
      toast('Failed to approve', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `reg-act-${id}`, silentError: true });
  return run();
}

async function rejectReg(id) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      await apiFetch(`/api/registration-requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) });
      toast('Registration rejected', 'warning');
      if (ui) await ui.preserveScroll(() => renderRegistrationRequests());
      else renderRegistrationRequests();
    } catch (err) {
      console.error('Reject error:', err);
      toast('Failed to reject', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `reg-act-${id}`, silentError: true });
  return run();
}

// ─── PAYOUT REQUESTS ──────────────────────────────────────────────
// ─── PAYOUT REQUESTS ──────────────────────────────────────────────
async function renderPayoutRequests(activeTab = 'all', opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    const [result, settings] = await Promise.all([
      apiFetch(`/api/payout-requests?workspace=${encodeURIComponent(ws)}&limit=1000`),
      apiFetch('/api/settings')
    ]);
    const rawData = result?.data || [];
    window._zyOwnerPayoutsCache = rawData;
    const pendingList = rawData.filter(r => !['paid', 'completed'].includes((r.status || '').toLowerCase()));
    const paidList = rawData.filter(r => ['paid', 'completed'].includes((r.status || '').toLowerCase()));
    const pendingCount = pendingList.length;
    const pendingSum = pendingList.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const paidSum = paidList.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const minPayout = settings?.min_payout ?? 0;
    const fxRate = Number(settings?.usd_to_pkr_rate || 280);

    let filtered = rawData;
    if (activeTab === 'pending') filtered = pendingList;
    else if (activeTab === 'paid') filtered = paidList;

    const c = document.getElementById('page-content');
    if (typeof zyCrumb === 'function') {
      zyCrumb([isWnWs ? 'AGENTS & PAYOUTS' : 'PAYMENTS', isWnWs ? 'Agent Payouts' : 'Agent Payment Requests']);
    }
    c.innerHTML = `
      <div class="page-header" style="margin-bottom:18px;">
        <div>
          <div class="page-title">${isWnWs ? 'Agent Payouts (Monthly {W})' : 'Agent Payment Requests (Weekly 7/3)'}</div>
          <div class="page-subtitle">${isWnWs ? 'Whitenoise 1st–End Calendar Month settlements · Withdraw 5th–8th · Paid on 8th (No Minimum)' : 'Agent-to-Owner Weekly API USD settlement ledger · Min payout: $' + zyFmtMoney(Number(minPayout), 2) + ' USD'} · FX Reference: 1 USD = Rs. ${zyFmtMoney(fxRate, 2)} PKR</div>
        </div>
        ${isWnWs ? '' : `<div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="sp-btn-secondary" style="height:36px;padding:0 14px;font-size:13px;display:inline-flex;align-items:center;gap:6px;" onclick="openSetMinPayoutModal(${minPayout})">
            <i class="fas fa-sliders"></i> Minimum Payout
          </button>
        </div>`}
      </div>

      <!-- Financial Metrics Strip -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin-bottom:20px;">
        <div class="sp-card" style="padding:16px 18px;border-left:4px solid #f59e0b;">
          <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Pending Settlement</div>
          <div style="font-size:24px;font-weight:800;color:#f59e0b;margin-top:4px;">${pendingCount} <span style="font-size:14px;font-weight:600;color:var(--sp-text-secondary);">($${zyFmtMoney(pendingSum, 2)})</span></div>
        </div>
        <div class="sp-card" style="padding:16px 18px;border-left:4px solid #10b981;">
          <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Total Paid Out</div>
          <div style="font-size:24px;font-weight:800;color:#10b981;margin-top:4px;">$${zyFmtMoney(paidSum, 2)}</div>
        </div>
        <div class="sp-card" style="padding:16px 18px;border-left:4px solid #3b82f6;">
          <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Total Requests</div>
          <div style="font-size:24px;font-weight:800;color:var(--sp-text);margin-top:4px;">${rawData.length}</div>
        </div>
        <div class="sp-card" style="padding:16px 18px;border-left:4px solid #8b5cf6;">
          <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Min Payout Rule</div>
          <div style="font-size:24px;font-weight:800;color:#8b5cf6;margin-top:4px;">$${zyFmtMoney(Number(minPayout), 2)}</div>
        </div>
      </div>

      <!-- Main Ledger Panel -->
      <div class="zy-panel">
        <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span>${isWnWs ? 'Monthly {W} Settlement Requests' : 'Weekly Settlement Requests'}</span>
            <div style="display:inline-flex;background:var(--sp-bg-surface);border:1px solid var(--sp-border);border-radius:8px;padding:2px;margin-left:8px;">
              <button type="button" style="padding:4px 12px;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;background:${activeTab==='all'?'var(--sp-primary)':'transparent'};color:${activeTab==='all'?'#fff':'var(--sp-text-secondary)'};" onclick="renderPayoutRequests('all', { workspace: '${ws}' })">All (${rawData.length})</button>
              <button type="button" style="padding:4px 12px;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;background:${activeTab==='pending'?'var(--sp-primary)':'transparent'};color:${activeTab==='pending'?'#fff':'var(--sp-text-secondary)'};" onclick="renderPayoutRequests('pending', { workspace: '${ws}' })">Pending (${pendingCount})</button>
              <button type="button" style="padding:4px 12px;border:none;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;background:${activeTab==='paid'?'var(--sp-primary)':'transparent'};color:${activeTab==='paid'?'#fff':'var(--sp-text-secondary)'};" onclick="renderPayoutRequests('paid', { workspace: '${ws}' })">Paid (${paidList.length})</button>
            </div>
          </div>
        </div>
        <div class="zy-panel-body" style="padding:16px;">
          ${buildTable(
            ['Requester', 'Cycle', 'Amount', 'Method', 'Wallet / IBAN', 'Status', 'Requested At', 'Actions'],
            filtered.map(r => {
              const stLow = String(r.status || 'pending').toLowerCase();
              const isPaid = stLow === 'paid' || stLow === 'completed';
              const isMonthlyReq = String(r.payout_type || '').toLowerCase() === 'monthly' || String(r.schedule || r.payterm || '').toLowerCase().includes('monthly');
              const cycleBadge = isMonthlyReq
                ? `<span class="badge" style="background:#ede9fe;color:#5b21b6;font-weight:700;">Monthly {W} (Whitenoise)</span>`
                : `<span class="badge badge-blue" style="font-weight:700;">Weekly (API)</span>`;
              const ownerRaw = String(r.account_owner || r.account_title || '').trim();
              const walletRaw = String(r.wallet || r.account || '').trim();
              const walletCellHtml = (ownerRaw || (walletRaw && walletRaw !== '—'))
                ? `<div style="display:flex;flex-direction:column;gap:3px;">
                     ${ownerRaw ? `<div class="zy-wallet-copy-cell"><strong style="font-size:12px;">${escapeHtml(ownerRaw)}</strong><button type="button" class="zy-copy-mini-btn" data-copy="${escapeHtml(ownerRaw)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account Owner Name"><i class="far fa-copy"></i> Copy</button></div>` : ''}
                     ${walletRaw && walletRaw !== '—' ? `<div class="zy-wallet-copy-cell"><span class="monospace text-muted" style="font-size:11.5px;">${escapeHtml(walletRaw)}</span><button type="button" class="zy-copy-mini-btn" data-copy="${escapeHtml(walletRaw)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account / Wallet"><i class="far fa-copy"></i> Copy</button></div>` : ''}
                   </div>`
                : `<span class="monospace text-muted" style="font-size:11px;">—</span>`;
              return [
                `<div class="zy-col-username"><strong>${escapeHtml(r.user || r.username || '—')}</strong><div style="font-size:11px;color:var(--sp-text-muted);">${escapeHtml(r.role || 'Agent')}</div></div>`,
                cycleBadge,
                `<strong style="color:#10b981;font-size:15px;">$${zyFmtMoney((Number(r.amount) || 0), 2)}</strong>`,
                `<span class="badge badge-blue">${escapeHtml(r.method || 'Transfer')}</span>`,
                walletCellHtml,
                statusBadge(isPaid ? 'paid' : 'pending'),
                fmtShort(r.timestamp),
                !isPaid ? `
                  <div style="display:inline-flex;gap:6px;justify-content:center;">
                    <button class="sp-btn-primary" style="height:30px;padding:0 12px;font-size:12px;" onclick="approvePayout(${Number(r.id)})"><i class="fas fa-check"></i> Pay</button>
                    <button class="btn btn-warning btn-sm" style="height:30px;padding:0 10px;font-size:12px;" onclick="markPayoutPending(${Number(r.id)})" title="Keep in Pending queue &amp; notify requester"><i class="fas fa-clock"></i> Pending</button>
                  </div>
                ` : `
                  <div style="display:inline-flex;gap:6px;justify-content:center;align-items:center;">
                    ${r.proof_url ? `<button type="button" class="sp-btn-secondary" style="height:30px;padding:0 10px;font-size:12px;display:inline-flex;align-items:center;gap:4px;" onclick="window.zyPreviewPayoutProof && window.zyPreviewPayoutProof('${escapeHtml(r.proof_url)}', 'Payout #${Number(r.id)} Proof')"><i class="fas fa-image"></i> Proof</button>` : ''}
                    <button class="sp-btn-secondary" style="height:30px;padding:0 12px;font-size:12px;display:inline-flex;align-items:center;gap:5px;" onclick="downloadPayoutInvoiceById(${Number(r.id)})">
                      <i class="fas fa-file-invoice"></i> Invoice
                    </button>
                  </div>
                `
              ];
            }),
            { id: 'tbl-payout-requests', title: 'Settlement Requests', toolbar: true }
          )}
        </div>
      </div>
    `;
  } catch (err) {
    console.error('Payout requests error:', err);
    toast('Failed to load payout requests', 'error');
  }
}

// ── PAYOUT INVOICE (PDF via print) ─────────────────────────────────
function downloadPayoutInvoiceById(id) {
  const rec = (window._zyOwnerPayoutsCache || []).find(x => Number(x.id) === Number(id));
  if (rec) downloadPayoutInvoice(rec);
}
function downloadPayoutInvoice(r) {
  const siteName = (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.site_name) || 'HUMAX SMS';
  const prefix = siteName.replace(/[^A-Za-z0-9]/g, '').slice(0, 5).toUpperCase() || 'HUMAX';
  const invoiceNo = `${prefix}-INV-${String(r.id).padStart(5, '0')}`;
  const dateStr = fmtShort(r.paid_at || r.timestamp);
  const isMonthlyReq = String(r.payout_type || '').toLowerCase() === 'monthly' || String(r.schedule || r.payterm || '').toLowerCase().includes('monthly');
  const cycleLabel = isMonthlyReq ? 'Monthly (30/5) {W} — Whitenoise' : 'Weekly (7/3) — API';
  const invoiceHtml = `
    <html><head><title>${invoiceNo}</title>
    <style>
      body{font-family:'Segoe UI',Arial,sans-serif;padding:30px;color:#222;max-width:700px;margin:0 auto;}
      .inv-header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #1e293b;padding-bottom:18px;margin-bottom:24px;}
      .inv-logo{font-size:22px;font-weight:800;}
      .inv-logo span{color:#1e293b;}
      .inv-meta{text-align:right;font-size:13px;color:#666;}
      .inv-title{font-size:26px;font-weight:700;margin-bottom:4px;}
      table{width:100%;border-collapse:collapse;margin-top:16px;}
      th{background:#f5f6fa;text-align:left;padding:10px 12px;font-size:12px;text-transform:uppercase;color:#666;}
      td{padding:10px 12px;border-bottom:1px solid #eee;font-size:14px;}
      .inv-total{font-size:20px;font-weight:800;color:#2ba84a;text-align:right;margin-top:18px;}
      .inv-footer{margin-top:30px;font-size:11px;color:#999;text-align:center;}
      .paid-stamp{display:inline-block;border:2px solid #2ba84a;color:#2ba84a;padding:4px 14px;border-radius:6px;font-weight:700;font-size:12px;letter-spacing:1px;}
    </style></head>
    <body>
      <div class="inv-header">
        <div>
          <div class="inv-logo">${escapeHtml(siteName)}</div>
          <div class="inv-title" style="margin-top:10px;">Payout Invoice</div>
          <span class="paid-stamp">✔ PAID</span>
        </div>
        <div class="inv-meta">
          <div><strong>${invoiceNo}</strong></div>
          <div>Cycle: ${escapeHtml(cycleLabel)}</div>
          <div>Date: ${dateStr}</div>
        </div>
      </div>
      <table>
        <tr><th>Paid To</th><th>Cycle</th><th>Method</th><th>Account Owner &amp; Wallet</th><th>Request #</th></tr>
        <tr>
          <td>${escapeHtml(r.user || '—')}</td>
          <td>${escapeHtml(cycleLabel)}</td>
          <td>${escapeHtml(r.method || '—')}</td>
          <td style="font-size:12px;">${r.account_owner ? `<strong>${escapeHtml(r.account_owner)}</strong><br>` : ''}<span style="font-family:monospace;">${escapeHtml(r.wallet || '—')}</span></td>
          <td>#${escapeHtml(r.id)}</td>
        </tr>
      </table>
      <div class="inv-total">Total Paid: $${zyFmtMoney((Number(r.amount) || 0), 2)}</div>
      <div class="inv-footer">Generated by ${escapeHtml(siteName)} Panel · System-generated payout invoice.</div>
    </body></html>
  `;
  if (typeof zyPrintHtml === 'function') { zyPrintHtml(invoiceHtml); return; }
  openModal(`Payout Invoice — #${escapeHtml(invoiceNo)}`, `
    <div style="background:#fff;border:1px solid var(--border);border-radius:8px;overflow:hidden;margin-bottom:14px;">
      ${invoiceHtml}
    </div>
    <div class="form-actions">
      <button class="btn btn-outline" onclick="closeModal()">Close</button>
      <button class="btn btn-primary" onclick="window.print()"><i class="fas fa-print"></i> Print Invoice</button>
    </div>
  `);
}

// ─── AGENT NUMBER REQUESTS ────────────────────────────────────────
async function renderAgentRequests(opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    const raw = await apiFetch(`/api/agent-requests?workspace=${encodeURIComponent(ws)}`);
    const data = Array.isArray(raw) ? raw : (raw?.data || []);
    window._zyOwnerNumRequestsCache = data;
    const pending = data.filter(r => (r.status || '').toLowerCase() === 'pending').length;

    const c = document.getElementById('page-content');
    if (typeof zyCrumb === 'function') {
      zyCrumb([isWnWs ? 'AGENTS & PAYOUTS' : 'AGENTS', 'Number Requests']);
    }
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Number Requests</div>
          <div class="page-subtitle">${pending} pending ${isWnWs ? 'Whitenoise' : ''} number inventory requests across accounts</div>
        </div>
      </div>
      <div class="card">
        ${buildTable(
          ['#', 'Requester', 'Range / Service', 'App', 'Free', 'Qty', 'Urgency', 'Status', 'Date', 'Actions'],
          data.map(r => {
            const reqQty = Number(r.quantity || 1);
            const freeCnt = Number(r.free_count != null ? r.free_count : 0);
            const freeBadgeCls = freeCnt === 0 ? 'badge-red' : (freeCnt < reqQty ? 'badge-yellow' : 'badge-green');
            const reqUser = escapeHtml(r.requester_username || r.agent_username || r.agent_name || ('Account #' + (r.requester_id || r.agent_id || '—')));
            const rngName = escapeHtml(r.range_name || ('Range #' + (r.range_id || '—')));
            const qtyDisplay = (r.fulfilled_count != null && Number(r.fulfilled_count) !== reqQty && String(r.status || '').toLowerCase() === 'approved')
              ? `<span class="badge badge-blue fw-600" title="Allocated ${r.fulfilled_count} of ${reqQty} requested">${r.fulfilled_count} / ${reqQty}</span>`
              : `<span class="badge badge-blue fw-600">${reqQty}</span>`;
            return [
              r.id || '—',
              `<strong>${reqUser}</strong> <span class="badge badge-blue" style="font-size:10px;">${escapeHtml(r.requester_role || r.agent_role || 'Agent')}</span>`,
              rngName,
              escapeHtml(r.app_name || r.service_name || 'General'),
              `<span class="badge ${freeBadgeCls} fw-600" title="Available unassigned numbers in Owner pool for this range">${freeCnt.toLocaleString()}</span>`,
              qtyDisplay,
              badge(r.urgency || 'normal', r.urgency === 'high' ? 'red' : 'blue'),
              statusBadge(r.status),
              fmtShort(r.created_at || r.created),
              (r.status || '').toLowerCase() === 'pending' ? `
                <div style="display:inline-flex;gap:5px;justify-content:center;">
                  <button class="btn btn-success btn-sm" onclick="fulfillAgentRequestPrompt(${Number(r.id)})"><i class="fas fa-check"></i> Fulfill</button>
                  <button class="btn btn-danger btn-sm" onclick="rejectAgentRequestPrompt(${Number(r.id)})"><i class="fas fa-times"></i> Reject</button>
                </div>
              ` : (r.rejected_reason || r.reason ? `<span class="text-muted fs-12">${escapeHtml(r.rejected_reason || r.reason)}</span>` : '—')
            ];
          }),
          { id: 'tbl-agent-requests', title: 'Agent Number Requests', toolbar: true }
        )}
      </div>
    `;
  } catch (err) {
    console.error('Agent requests error:', err);
    toast('Failed to load number requests', 'error');
  }
}

function fulfillAgentRequestPrompt(id) {
  const req = (window._zyOwnerNumRequestsCache || []).find(x => Number(x.id) === Number(id)) || {};
  const reqQty = Number(req.quantity || 1);
  const freeCnt = Number(req.free_count != null ? req.free_count : 0);
  const rangeId = req.range_id || null;
  const rangeName = escapeHtml(req.range_name || ('Range #' + (rangeId || '—')));
  const requester = escapeHtml(req.requester_username || req.agent_username || 'Agent');
  const suggested = freeCnt > 0 ? Math.min(reqQty, freeCnt) : 0;

  let stockNotice = '';
  if (freeCnt === 0) {
    stockNotice = `<div style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;border-radius:8px;padding:10px 12px;font-size:12.5px;font-weight:600;margin-bottom:12px;">
      <i class="fas fa-circle-exclamation"></i> 0 free numbers available in Master Pool for "${rangeName}". Please upload/import numbers into this range before accepting.
    </div>`;
  } else if (freeCnt < reqQty) {
    stockNotice = `<div style="background:#fffbeb;border:1px solid #fde68a;color:#b45309;border-radius:8px;padding:10px 12px;font-size:12.5px;font-weight:600;margin-bottom:12px;">
      <i class="fas fa-triangle-exclamation"></i> Requested <b>${reqQty}</b>, but only <b>${freeCnt}</b> free number(s) exist in "${rangeName}". You can allocate up to <b>${freeCnt}</b> now.
    </div>`;
  }

  openModal('Fulfill Number Request', `
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;background:var(--sp-bg-subtle,#f8fafc);border:1px solid var(--sp-border,#e2e8f0);border-radius:8px;padding:10px;text-align:center;">
      <div><div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Range</div><div style="font-size:12.5px;font-weight:700;margin-top:2px;">${rangeName}</div></div>
      <div><div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Requested</div><div style="font-size:15px;font-weight:800;color:#2563eb;margin-top:2px;">${reqQty}</div></div>
      <div><div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Free Pool</div><div style="font-size:15px;font-weight:800;color:${freeCnt === 0 ? '#dc2626' : (freeCnt < reqQty ? '#d97706' : '#059669')};margin-top:2px;">${freeCnt}</div></div>
    </div>
    ${stockNotice}
    <div class="form-group">
      <label class="form-label">Allocate Qty to ${requester} (Max available: ${freeCnt}) *</label>
      <input type="number" id="fulfill-count-input" value="${suggested}" min="${freeCnt > 0 ? 1 : 0}" max="${freeCnt}" ${freeCnt === 0 ? 'disabled' : ''} required>
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-success" id="fulfill-btn" ${freeCnt === 0 ? 'disabled' : ''} onclick="submitFulfillRequest(${Number(id)}, ${rangeId || 'null'}, ${freeCnt})"><i class="fas fa-check"></i> Fulfill Allocation</button>
    </div>
  `);
}

async function submitFulfillRequest(id, rangeId, maxFree) {
  const count = parseInt(document.getElementById('fulfill-count-input')?.value, 10) || 0;
  if (count <= 0) {
    toast('Enter a valid quantity (at least 1).', 'error');
    return;
  }
  if (typeof maxFree === 'number' && count > maxFree) {
    toast(`Only ${maxFree} free number(s) available in pool. Please enter ${maxFree} or fewer.`, 'error');
    return;
  }
  const btn = document.getElementById('fulfill-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Allocating...'; }
  try {
    const res = await apiFetch(`/api/agent-requests/${id}/fulfill`, {
      method: 'POST',
      body: JSON.stringify({ count, range_id: rangeId })
    });
    if (res && res.success) {
      closeModal();
      toast(`Allocated ${res.allocated || count} number(s) and fulfilled request!`, 'success');
      renderAgentRequests();
    } else {
      toast(res?.error || 'Failed to fulfill request', 'error');
    }
  } catch (e) {
    toast('Error: ' + e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Fulfill Allocation'; }
  }
}

function rejectAgentRequestPrompt(id) {
  openModal('Decline Number Request', `
    <div style="font-size:13px;color:var(--text-secondary);margin-bottom:14px;">
      Please specify a reason for rejecting this number request. The agent will be notified immediately.
    </div>
    <div class="form-group">
      <label class="form-label">Reason for rejection *</label>
      <input type="text" id="reject-reason-input" value="No inventory currently available in this range" required>
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-danger" id="reject-btn" onclick="submitRejectRequest(${id})"><i class="fas fa-times"></i> Reject Request</button>
    </div>
  `);
}

async function submitRejectRequest(id) {
  const reason = document.getElementById('reject-reason-input')?.value || 'Rejected by administrator';
  const btn = document.getElementById('reject-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Rejecting...'; }
  try {
    const res = await apiFetch(`/api/agent-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
    if (res && res.success) {
      closeModal();
      toast('Request rejected', 'warning');
      renderAgentRequests();
    } else {
      toast(res?.error || 'Failed to reject request', 'error');
    }
  } catch (e) {
    toast('Error: ' + e.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function openSetMinPayoutModal(current) {
  openModal('Set Minimum Payout', `
    <p class="text-muted fs-12" style="margin-bottom:12px;">
      Any Agent requesting a payout below this amount will be blocked with a "Payment low" message.
    </p>
    <div class="form-group">
      <label class="form-label">Minimum Payout ($) *</label>
      <input type="number" id="min-payout-input" step="0.01" min="0" value="${current}" required>
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-primary" onclick="submitMinPayout()"><i class="fas fa-check"></i> Save</button>
    </div>
  `);
}

async function submitMinPayout() {
  const val = parseFloat(document.getElementById('min-payout-input')?.value);
  if (isNaN(val) || val < 0) { toast('Enter a valid amount', 'error'); return; }
  const result = await apiFetch('/api/settings', { method: 'POST', body: JSON.stringify({ min_payout: val }) });
  if (!result) return;
  closeModal();
  toast(`✅ Minimum payout set to $${zyFmtMoney(val, 4)}`, 'success');
  renderPayoutRequests();
}

let _zyOwnerProofPicker = null;

function approvePayout(id) {
  const rec = (window._zyOwnerPayoutsCache || []).find(x => Number(x.id) === Number(id)) || { id };
  const cur = String(rec.currency || 'USD').toUpperCase();
  const amtTxt = cur === 'PKR' ? `Rs. ${zyFmtMoney(Number(rec.amount || 0), 2)} PKR` : `$${zyFmtMoney(Number(rec.amount || 0), 2)}`;
  const uName = escapeHtml(rec.user || rec.username || 'Agent');
  const methodTxt = escapeHtml(rec.method || 'Direct Transfer');
  const rawOwner = String(rec.account_owner || rec.account_title || '').trim();
  const rawWallet = String(rec.wallet || rec.account || '').trim();
  const walletTxt = escapeHtml(rawWallet || '—');
  const ownerCopyBtn = rawOwner
    ? ` <button type="button" class="zy-copy-mini-btn" data-copy="${escapeHtml(rawOwner)}" onclick="window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account Owner Name"><i class="far fa-copy"></i> Copy</button>`
    : '';
  const modalCopyBtn = rawWallet && rawWallet !== '—'
    ? ` <button type="button" class="zy-copy-mini-btn" data-copy="${escapeHtml(rawWallet)}" onclick="window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account / Wallet"><i class="far fa-copy"></i> Copy</button>`
    : '';

  openModal('Confirm Payout & Send Receipt', `
    <div style="background:var(--sp-bg-subtle,#f8fafc);border:1px solid var(--sp-border,#e2e8f0);border-radius:10px;padding:12px 14px;margin-bottom:14px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <span style="color:var(--sp-text-muted,#64748b);">Recipient:</span>
        <strong>${uName}</strong>
      </div>
      ${rawOwner ? `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <span style="color:var(--sp-text-muted,#64748b);">Account Owner:</span>
        <span class="zy-wallet-copy-cell" style="text-align:right;"><strong>${escapeHtml(rawOwner)}</strong>${ownerCopyBtn}</span>
      </div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <span style="color:var(--sp-text-muted,#64748b);">Method / Wallet:</span>
        <span class="zy-wallet-copy-cell" style="text-align:right;"><span>${methodTxt} · <code style="font-size:11.5px;">${walletTxt}</code></span>${modalCopyBtn}</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="color:var(--sp-text-muted,#64748b);">Payout Amount:</span>
        <strong style="color:#059669;font-size:15px;">${amtTxt}</strong>
      </div>
    </div>
    <div class="form-group" style="margin-bottom:12px;">
      <label class="form-label">Transaction ID / Slip Reference (Optional)</label>
      <input type="text" id="owner-pay-txid" placeholder="e.g. TXN-849201 or Binance Hash">
    </div>
    <div class="form-group" style="margin-bottom:6px;">
      <label class="form-label">Payment Proof Screenshot (Optional)</label>
      <div id="owner-pay-proof-picker"></div>
    </div>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-success" id="btn-owner-confirm-pay" onclick="submitApprovePayout(${Number(id)})"><i class="fas fa-check"></i> Confirm &amp; Mark Paid</button>
    </div>
  `);
  _zyOwnerProofPicker = typeof window.zyInitPayoutProofPicker === 'function'
    ? window.zyInitPayoutProofPicker('owner-pay-proof-picker')
    : null;
}

async function submitApprovePayout(id) {
  const txid = (document.getElementById('owner-pay-txid')?.value || '').trim();
  const btn = document.getElementById('btn-owner-confirm-pay');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Processing...'; }
  try {
    let proof_url = '';
    const proofFile = _zyOwnerProofPicker && typeof _zyOwnerProofPicker.getFile === 'function'
      ? _zyOwnerProofPicker.getFile()
      : null;
    if (proofFile && typeof window.zyUploadPayoutProofFile === 'function') {
      proof_url = await window.zyUploadPayoutProofFile(id, proofFile);
    }
    await apiFetch(`/api/payout-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'paid',
        ...(txid ? { txid } : {}),
        ...(proof_url ? { proof_url } : {})
      })
    });
    _zyOwnerProofPicker = null;
    closeModal();
    toast('Payout marked as paid & receipt sent!', 'success');
    if (window.ZyInstantUi) await window.ZyInstantUi.preserveScroll(() => renderPayoutRequests());
    else renderPayoutRequests();
  } catch (err) {
    console.error('Approve payout error:', err);
    toast(err.message || 'Failed to approve payout', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Confirm &amp; Mark Paid'; }
  }
}

async function markPayoutPending(id) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      await apiFetch(`/api/payout-requests/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'pending' }) });
      toast('Payout request kept in Pending queue and requester notified', 'info');
      if (ui) await ui.preserveScroll(() => renderPayoutRequests());
      else renderPayoutRequests();
    } catch (err) {
      console.error('Pending payout error:', err);
      toast(err.message || 'Failed to mark payout as pending', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `payout-pending-${id}`, silentError: true });
  return run();
}

// ─── MULTI-CURRENCY STATEMENTS & CREDIT NOTES ────────────────────
let _lastStatementRows = [];
let _lastStatementCurrency = 'USD';

async function renderStatementsHub(currency = 'USD', agentId = '', opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    window._zyOwnerStmtWorkspace = ws;
    const cur = ['USD', 'EUR', 'GBP'].includes(String(currency).toUpperCase()) ? String(currency).toUpperCase() : 'USD';
    _lastStatementCurrency = cur;
    const params = new URLSearchParams({ currency: cur, workspace: ws });
    if (agentId) params.append('agent_id', agentId);

    const [res, agentsRes] = await Promise.all([
      apiFetch(`/api/statements?${params.toString()}`),
      apiFetch(`/api/agents?limit=500&workspace=${encodeURIComponent(ws)}`).catch(() => ({ data: [] }))
    ]);
    const rows = (res && res.data) || [];
    _lastStatementRows = rows;
    const agents = (agentsRes && agentsRes.data) || [];
    const sym = cur === 'EUR' ? '€' : cur === 'GBP' ? '£' : '$';
    const totCredit = rows.reduce((s, r) => s + (Number(r.credit) || 0), 0);
    const totDebit = rows.reduce((s, r) => s + (Number(r.debit) || 0), 0);
    const totBal = rows.reduce((s, r) => s + (Number(r.balance) || 0), 0);

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Multi-Currency Statements (${cur})</div>
          <div class="page-subtitle">Monthly wholesale revenue vs payouts settlement statements</div>
        </div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="exportStatementsCsv()"><i class="fas fa-file-csv"></i> Export CSV</button>
        </div>
      </div>
      <div class="card" style="margin-bottom:16px;">
        <div class="filters-bar" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          ${['USD', 'EUR', 'GBP'].map(k => `
            <button type="button" class="btn btn-sm ${cur === k ? 'btn-primary' : 'btn-outline'}" onclick="renderStatementsHub('${k}', document.getElementById('stmt-agent')?.value || '')">${k}</button>
          `).join('')}
          <select id="stmt-agent" style="min-width:180px;" onchange="renderStatementsHub('${cur}', this.value)">
            <option value="">All Agents (Owner Ledger)</option>
            ${agents.map(a => `<option value="${a.id}" ${String(agentId) === String(a.id) ? 'selected' : ''}>${escapeHtml(a.username || ('Agent #' + a.id))}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px;">
        ${statCard(`Total Credited (${cur})`, 'fas fa-arrow-trend-up', `${sym}${zyFmtMoney(totCredit, 4)}`, 'green', 'SMS revenue')}
        ${statCard(`Total Paid Out (${cur})`, 'fas fa-money-bill-transfer', `${sym}${zyFmtMoney(totDebit, 4)}`, 'blue', 'Settled payouts')}
        ${statCard(`Net Balance (${cur})`, 'fas fa-scale-balanced', `${sym}${zyFmtMoney(totBal, 4)}`, 'purple', 'Credit - Debit')}
      </div>
      <div class="card">
        ${buildTable(
          ['Month', 'Currency', 'SMS Count', 'Credit (Earned)', 'Debit (Paid)', 'Net Balance'],
          rows.map(r => [
            `<strong>${escapeHtml(r.month || '—')}</strong>`,
            badge(r.currency || cur, 'blue'),
            r.count || 0,
            `<span class="text-success fw-600">${sym}${zyFmtMoney(Number(r.credit || 0), 4)}</span>`,
            `<span class="text-muted">${sym}${zyFmtMoney(Number(r.debit || 0), 4)}</span>`,
            `<strong>${sym}${zyFmtMoney(Number(r.balance || 0), 4)}</strong>`
          ]),
          { id: 'tbl-statements', title: `${cur} Statements`, toolbar: true }
        )}
      </div>
    `;
  } catch (err) {
    console.error('Statements hub error:', err);
    toast('Failed to load statements', 'error');
  }
}

function exportStatementsCsv() {
  const rows = _lastStatementRows || [];
  const cur = _lastStatementCurrency || 'USD';
  let csv = `Month,Currency,SMS Count,Credit,Debit,Balance\n`;
  rows.forEach(r => {
    csv += `${r.month || ''},${r.currency || cur},${r.count || 0},${zyFmtMoney(Number(r.credit || 0), 4)},${zyFmtMoney(Number(r.debit || 0), 4)},${zyFmtMoney(Number(r.balance || 0), 4)}\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `humax_statements_${cur}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast(`Exported ${cur} statements CSV`, 'success');
}

async function renderCreditNotesHub(opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    const res = await apiFetch(`/api/credit-notes?workspace=${encodeURIComponent(ws)}`);
    const notes = (res && res.data) || [];
    const totalVal = notes.reduce((s, n) => s + (Number(n.amount) || 0), 0);

    const c = document.getElementById('page-content');
    if (typeof zyCrumb === 'function') {
      zyCrumb([isWnWs ? 'AGENTS & PAYOUTS' : 'PAYMENTS', 'Credit Notes']);
    }
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Credit Notes &amp; Settlement Vouchers</div>
          <div class="page-subtitle">${notes.length} ${isWnWs ? 'Whitenoise ' : ''}credit note(s) issued · Total $${zyFmtMoney(totalVal, 4)}</div>
        </div>
      </div>
      <div class="card">
        ${buildTable(
          ['Voucher #', 'Account', 'Role', 'Currency', 'Amount', 'Term', 'Reason', 'Date', 'Status', 'PDF'],
          notes.map(n => [
            `<span class="monospace fw-600">CN-${String(n.id).padStart(5, '0')}</span>`,
            `<span class="zy-col-username"><strong>${escapeHtml(n.username || 'Account Holder')}</strong></span>`,
            roleBadge(n.role || 'Agent'),
            badge(n.currency || 'USD', 'blue'),
            `<strong class="text-success">$${zyFmtMoney(Number(n.amount || 0), 2)}</strong>`,
            escapeHtml(n.term || 'Weekly'),
            escapeHtml(n.reason || 'SMS Wholesale Revenue'),
            fmtShort(n.date || n.created),
            statusBadge((n.status || 'settled').toLowerCase()),
            `<button class="btn btn-outline btn-sm" onclick="printCreditNotePdf(${Number(n.id)})"><i class="fas fa-file-pdf"></i> View / Print</button>`
          ]),
          { id: 'tbl-credit-notes', title: 'Credit Notes', toolbar: true }
        )}
      </div>
    `;
  } catch (err) {
    console.error('Credit notes error:', err);
    toast('Failed to load credit notes', 'error');
  }
}

async function printCreditNotePdf(id) {
  try {
    const res = await fetch(`/api/credit-notes/${id}/pdf`, { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load credit note');
    const html = await res.text();
    if (typeof zyPrintHtml === 'function') {
      zyPrintHtml(html);
      return;
    }
    openModal(`Credit Note #CN-${String(id).padStart(5, '0')}`, `<div style="max-height:70vh;overflow:auto;">${html}</div><div class="form-actions"><button class="btn btn-outline" onclick="closeModal()">Close</button><button class="btn btn-primary" onclick="window.print()">Print</button></div>`);
  } catch (err) {
    console.error('Print credit note error:', err);
    toast('Failed to open credit note', 'error');
  }
}

async function openAdminAddAgentModal() {
  if (Number(window._zyAdminAgentTotal || 0) >= 3) {
    toast('Maximum limit of 3 Agents reached. No more agents can be created.', 'warning');
    return;
  }
  const isWnOwner = (typeof window.zyGetOwnerScope === 'function' ? window.zyGetOwnerScope() : 'main') === 'whitenoise';
  openModal('Add New Agent', `
    <div class="zy-acct-search-box">
      <label class="form-label" for="aa-existing-search"><i class="fas fa-search" style="margin-right:5px;"></i>Search Existing Agents</label>
      <input id="aa-existing-search" type="text" placeholder="Search existing agent username or name..." autocomplete="off" oninput="zyOwnerFilterModalAccounts('agents', this.value, 'aa-existing-results')">
      <div id="aa-existing-results" class="zy-acct-search-results"></div>
    </div>
    <form id="admin-add-agent-form" onsubmit="submitAdminAddAgent(event)">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Username *</label>
          <input id="aa-user" placeholder="agent_name" required>
          <div id="aa-user-feedback" style="margin-top:4px;"></div>
        </div>
        <div class="form-group"><label class="form-label">Password *</label><input type="password" id="aa-pass" value="agent123" required></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Full Name</label><input id="aa-fullname" placeholder="Agent's full name"></div>
        <div class="form-group"><label class="form-label">Commission Rate (%)</label><input type="number" id="aa-commission" value="5" step="0.1"></div>
      </div>
      <div style="font-size:12px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;margin-bottom:12px;">
        <i class="fas fa-coins" style="color:#059669;margin-right:6px;"></i> Agent balance starts at <b>$0.00</b> and accumulates automatically from live SMS traffic (manual balance editing is disabled).
      </div>
      ${isWnOwner ? `
      <div class="form-group" style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;padding:10px 12px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:600;color:#312e81;margin:0;">
          <input type="checkbox" id="aa-wn-access"> Whitenoise Access (Numbers, Ranges &amp; CDR 2 · Monthly 30/5 {W})
        </label>
      </div>` : `
      <div class="form-group" style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 12px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:600;color:#075985;margin:0;">
          <input type="checkbox" id="aa-applinks-access"> Apps Links Access (Show Apps Links Directory &amp; Allow Sharing with Clients)
        </label>
      </div>
      <div class="form-group" style="background:#ecfeff;border:1px solid #a5f3fc;border-radius:8px;padding:10px 12px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:600;color:#155e75;margin:0;">
          <input type="checkbox" id="aa-own-api-access"> Own API &amp; Private Numbers Mode (Independent Sub-Owner · Private APIs &amp; Hidden Numbers)
        </label>
        <div style="font-size:11px;color:#0e7490;margin-top:4px;padding-left:22px;">
          Confirmed with the password entered above. Later changes will require this Agent&apos;s live 2FA OTP (if enabled) or live password.
        </div>
      </div>`}
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="aa-submit-btn"><i class="fas fa-user-plus"></i> Create Agent</button>
      </div>
    </form>
  `);
  setTimeout(() => window.setupUsernameAvailabilityCheck('aa-user', 'aa-user-feedback', 'aa-submit-btn', 'agents'), 50);
  if (!Array.isArray(window._zyAdminAgentsCache)) {
    apiFetch('/api/agents?page=1&limit=100').then(r => { window._zyAdminAgentsCache = r?.data || []; }).catch(() => {});
  }
}

window.zyOwnerFilterModalAccounts = async function(scope, q, resultsId) {
  const box = document.getElementById(resultsId);
  if (!box) return;
  const term = String(q || '').trim().toLowerCase();
  if (!term) { box.innerHTML = ''; box.style.display = 'none'; return; }
  let list = [];
  try {
    if (scope === 'agents') {
      if (!Array.isArray(window._zyAdminAgentsCache)) {
        const res = await apiFetch('/api/agents?page=1&limit=100');
        window._zyAdminAgentsCache = res?.data || [];
      }
      list = window._zyAdminAgentsCache;
    } else {
      if (!Array.isArray(window._zyAdminUsersCache)) {
        const res = await apiFetch('/api/users?page=1&limit=200');
        window._zyAdminUsersCache = (res?.data || []).filter(u => u.role !== 'Owner' && u.username !== 'HUMAX#SMS');
      }
      list = window._zyAdminUsersCache;
    }
  } catch (_) {}
  const matches = (list || []).filter(u =>
    String(u.username || '').toLowerCase().includes(term) ||
    String(u.full_name || '').toLowerCase().includes(term)
  ).slice(0, 8);
  box.style.display = 'block';
  if (!matches.length) {
    box.innerHTML = `<div class="zy-acct-search-empty">No existing account matches "${escapeHtml(q)}" — username is available.</div>`;
    return;
  }
  box.innerHTML = matches.map(u => `
    <div class="zy-acct-search-row">
      <span class="zy-col-username"><strong>${escapeHtml(u.username || '')}</strong>${u.full_name ? ` <span class="text-muted">(${escapeHtml(u.full_name)})</span>` : ''}</span>
      ${statusBadge(u.status || 'active')}
    </div>
  `).join('');
};

async function submitAdminAddAgent(event) {
  event.preventDefault();
  try {
    const username = document.getElementById('aa-user').value.trim();
    const password = document.getElementById('aa-pass').value;
    if (!username || !password) { toast('Username and password are required', 'error'); return; }

    const btn = document.getElementById('aa-submit-btn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Creating...'; }

    const isWnOwner = (typeof window.zyGetOwnerScope === 'function' ? window.zyGetOwnerScope() : 'main') === 'whitenoise';
    const payload = {
      username, password,
      full_name: document.getElementById('aa-fullname').value,
      commission_rate: parseFloat(document.getElementById('aa-commission').value) || 5,
      status: 'active'
    };
    if (isWnOwner) {
      payload.whitenoise_access = Boolean(document.getElementById('aa-wn-access')?.checked);
    } else {
      payload.app_links_access = Boolean(document.getElementById('aa-applinks-access')?.checked);
      payload.own_api_access = Boolean(document.getElementById('aa-own-api-access')?.checked);
    }

    const result = await apiFetch('/api/agents', { method: 'POST', body: JSON.stringify(payload) });
    if (result && result.id) {
      closeModal();
      zyFlash('Agent Added.');
      await renderAdminAgents();
      zyShowFlash();
    } else {
      toast(result?.error || 'Failed — username may already exist', 'error');
    }
  } catch (err) {
    console.error('Add agent error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('aa-submit-btn');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-user-plus"></i> Create Agent'; }
  }
}

// ─── AGENTS ──────────────────────────────────────────────────────────
async function renderAdminAgents(page = 1, search = '', opts = {}) {
  try {
    const lockedScope = (typeof window.zyGetOwnerScope === 'function') ? window.zyGetOwnerScope() : 'main';
    const ws = lockedScope === 'whitenoise' ? 'whitenoise' : 'main';
    const isWnWs = ws === 'whitenoise';
    const data = await apiFetch(`/api/agents?page=${page}&limit=25&workspace=${encodeURIComponent(ws)}`);
    const allAgents = [...(data?.data || [])].sort((a, b) => Number(a?.id || 0) - Number(b?.id || 0));
    window._zyAdminAgentsCache = allAgents;
    const totalAgents = Number(data?.total || 0);
    window._zyAdminAgentTotal = totalAgents;
    const limitReached = totalAgents >= 3;
    const slotById = new Map(allAgents.map((ag, i) => [Number(ag?.id), (page - 1) * 25 + i + 1]));
    const q = String(search || '').trim().toLowerCase().replace(/^#/, '');
    const visibleAgents = q
      ? allAgents.filter(a =>
          String(a.username || '').toLowerCase().includes(q) ||
          String(a.full_name || '').toLowerCase().includes(q) ||
          String(a.id || '').includes(q) ||
          String(slotById.get(Number(a.id)) || '') === q
        )
      : allAgents;

    const wnAllowedCount = allAgents.filter(a => Boolean(a.whitenoise_access)).length;
    const c = document.getElementById('page-content');
    if (typeof zyCrumb === 'function') {
      zyCrumb([isWnWs ? 'AGENTS & PAYOUTS' : 'AGENTS', 'Agents List']);
    }
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">${isWnWs ? 'Agents List · Whitenoise Access' : 'All Agents'}</div>
          <div class="page-subtitle">${isWnWs ? `${wnAllowedCount} / ${allAgents.length} Agent(s) allowed for Whitenoise · Only allowed Agents &amp; their approved Clients can see Whitenoise` : `${totalAgents} / 3 direct agents under Owner (Max 3 Agents allowed)`}</div>
        </div>
        <div class="page-actions">
          ${isWnWs ? '' : (limitReached
            ? `<button class="btn btn-outline btn-sm" disabled style="opacity:0.7;cursor:not-allowed;" title="Maximum limit of 3 Agents reached"><i class="fas fa-lock"></i> Max 3 Agents Reached</button>`
            : `<button class="btn btn-primary btn-sm" onclick="openAdminAddAgentModal()"><i class="fas fa-user-plus"></i> Add Agent (${totalAgents}/3)</button>`)}
        </div>
      </div>
      <div class="card">
        <div class="filters-bar" style="margin-bottom:12px;">
          <input id="ag-dir-search" placeholder="Search agent ID, username or full name…" value="${escapeHtml(search || '')}"
            oninput="if(window._agSearchT)clearTimeout(window._agSearchT);window._agSearchT=setTimeout(()=>renderAdminAgents(1,this.value),180)">
          ${search ? `<button class="btn btn-outline btn-sm" onclick="renderAdminAgents(1,'')"><i class="fas fa-times"></i> Clear</button>` : ''}
        </div>
        ${(() => {
          const hideReq = window.ZY_OWNER_HIDE_REQUEST_RECORDS !== false;
          const cols = isWnWs
            ? ['ID', 'Username', 'Full Name', 'Whitenoise Access', 'Balance', 'Numbers', 'Today OTP', 'Status', 'Actions']
            : (hideReq
                ? ['ID', 'Username', 'Full Name', 'Balance', 'Numbers', 'Today OTP', 'Commission', 'Status', 'Actions']
                : ['ID', 'Username', 'Full Name', 'Balance', 'Clients', 'Numbers', 'Today OTP', 'Commission', 'Status', 'Actions']);
          const fmtAgentIdCell = (a, idx) => {
            const realId = Number(a?.id || 0);
            const slotNum = slotById.get(realId) || ((page - 1) * 25 + idx + 1);
            const diffId = realId > 0 && realId !== slotNum;
            return `<span style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap;" title="Agent #${slotNum}${realId ? ` (Database ID: #${realId})` : ''}">
              <span class="badge monospace" style="background:rgba(37,99,235,0.1);color:#1d4ed8;border:1px solid rgba(37,99,235,0.28);font-weight:800;font-size:11.5px;min-width:30px;justify-content:center;">#${slotNum}</span>
              ${diffId ? `<span class="monospace" style="font-size:10.5px;color:#64748b;font-weight:600;">ID ${realId}</span>` : ''}
            </span>`;
          };
          return buildTable(
            cols,
            visibleAgents.map((a, idx) => {
              const idCell = fmtAgentIdCell(a, idx);
              if (isWnWs) {
                const isWnOn = Boolean(a.whitenoise_access);
                const wnBadge = isWnOn
                  ? `<span class="badge" style="background:#dcfce7;color:#166534;border:1px solid #86efac;font-weight:700;"><i class="fas fa-check-circle" style="margin-right:4px;"></i>Allowed</span>`
                  : `<span class="badge" style="background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1;font-weight:600;"><i class="fas fa-ban" style="margin-right:4px;"></i>Blocked</span>`;
                return [
                  idCell,
                  `<span class="zy-col-username"><strong>${escapeHtml(a.username || '—')}</strong>${isWnOn ? ' <span class="badge" style="background:#ccfbf1;color:#0f766e;border:1px solid #99f6e4;font-size:10px;">WN</span>' : ''}${a.two_fa ? ' <span class="badge" style="background:#ecfdf5;color:#059669;border:1px solid #a7f3d0;font-size:10px;"><i class="fas fa-shield-halved"></i> 2FA</span>' : ''}</span>`,
                  escapeHtml(a.full_name || '—'),
                  wnBadge,
                  `<span class="text-success fw-600" title="Whitenoise Monthly {W} Balance">$${zyFmtMoney((a.balance || 0), 4)}</span>`,
                  `<span class="monospace fw-600">${Number(a.numbers_assigned || 0).toLocaleString()}</span>`,
                  `<span class="badge badge-green">${Number(a.today_otp || 0).toLocaleString()}</span>`,
                  statusBadge(a.status || 'active'),
                  `<div style="display:inline-flex;gap:5px;align-items:center;">
                    <button class="btn btn-${isWnOn ? 'warning' : 'success'} btn-sm" onclick="toggleAgentWhitenoiseAccess(${Number(a.id)}, ${!isWnOn})" title="${isWnOn ? 'Revoke Whitenoise Access for this Agent' : 'Allow Whitenoise Access for this Agent'}">
                      <i class="fas fa-${isWnOn ? 'ban' : 'check'}"></i> ${isWnOn ? 'Disallow WN' : 'Allow WN'}
                    </button>
                    <button class="btn btn-outline btn-sm" onclick="openEditAgentModal(${Number(a.id)})" title="Edit Whitenoise Permissions"><i class="fas fa-pen"></i></button>
                  </div>`
                ];
              }
              const row = [
                idCell,
                `<span class="zy-col-username"><strong>${escapeHtml(a.username || '—')}</strong>${a.app_links_access ? ' <span class="badge" style="background:#f0f9ff;color:#0369a1;border:1px solid #bae6fd;font-size:10px;" title="Apps Links Enabled">APPS</span>' : ''}${a.own_api_access ? ' <span class="badge" style="background:#ecfeff;color:#0e7490;border:1px solid #a5f3fc;font-size:10px;" title="Own API &amp; Private Numbers Enabled (Sub-Owner Mode)">OWN API</span>' : ''}${a.two_fa ? ' <span class="badge" style="background:#ecfdf5;color:#059669;border:1px solid #a7f3d0;font-size:10px;" title="2FA Protected — Password changes require Agent Authenticator OTP"><i class="fas fa-shield-halved"></i> 2FA</span>' : ''}</span>`,
                escapeHtml(a.full_name || '—'),
                `<span class="text-success fw-600" title="Auto-earned from SMS traffic">$${zyFmtMoney((a.balance || 0), 4)}</span>`
              ];
              if (!hideReq) {
                row.push(`<span class="monospace fw-600">${Number(a.clients_count || 0).toLocaleString()}</span>`);
              }
              row.push(
                `<span class="monospace fw-600">${Number(a.numbers_assigned || 0).toLocaleString()}</span>`,
                `<span class="badge badge-green">${Number(a.today_otp || 0).toLocaleString()}</span>`,
                (a.commission_rate || 0) + '%',
                statusBadge(a.status || 'active'),
                `<div style="display:inline-flex;gap:4px;align-items:center;">
                  <button class="btn btn-outline btn-sm" onclick="openViewUserModal(${Number(a.id)},'agent')" title="View Agent Details"><i class="fas fa-eye"></i></button>
                  <button class="btn btn-outline btn-sm" onclick="openEditAgentModal(${Number(a.id)})" title="Edit Agent"><i class="fas fa-pen"></i></button>
                  <button class="btn btn-outline btn-sm" data-username="${escapeHtml(a.username || '')}" onclick="openResetPasswordModal(${Number(a.id)}, this.dataset.username || '', 'agents', ${Boolean(a.two_fa)})" title="${a.two_fa ? 'Reset Password (Requires Agent 2FA OTP)' : 'Reset Password'}"><i class="fas fa-key"></i></button>
                  <button class="btn btn-${(a.status || 'active') === 'active' ? 'warning' : 'success'} btn-sm" onclick="toggleAgentAdmin(${Number(a.id)},'${escapeHtml(a.status || 'active')}')" title="${(a.status || 'active') === 'active' ? 'Suspend' : 'Activate'}"><i class="fas fa-${(a.status || 'active') === 'active' ? 'pause' : 'play'}"></i></button>
                </div>`
              );
              return row;
            }),
            { id: 'tbl-agents', title: 'Agents List', toolbar: true }
          );
        })()}
        ${pagination(page, totalAgents, 25, p => renderAdminAgents(p, search))}
      </div>
    `;
  } catch (err) {
    console.error('Agents error:', err);
    toast('Failed to load agents', 'error');
  }
}

async function toggleAgentWhitenoiseAccess(id, allow) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      const res = await apiFetch(`/api/agents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ whitenoise_access: Boolean(allow) })
      });
      if (res) {
        toast(allow ? 'Whitenoise access enabled for Agent' : 'Whitenoise access revoked for Agent', allow ? 'success' : 'info');
        if (ui) await ui.preserveScroll(() => renderAdminAgents(1, '', { workspace: 'whitenoise' }));
        else renderAdminAgents(1, '', { workspace: 'whitenoise' });
      }
    } catch (err) {
      console.error('Toggle WN access error:', err);
      toast(err.message || 'Failed to update Whitenoise access', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `ag-wn-${id}`, silentError: true });
  return run();
}

function openAgentBalanceModal(id, username, current) {
  openModal(`Adjust Balance — ${escapeHtml(username)}`, `
    <p class="text-muted" style="margin-bottom:16px;">Current balance: <strong class="text-success">$${zyFmtMoney((current || 0), 2)}</strong></p>
    <form onsubmit="submitAgentBalance(event, ${id})">
      <div class="form-group">
        <label class="form-label">Operation</label>
        <select id="agbal-op">
          <option value="add">Add</option>
          <option value="subtract">Subtract</option>
          <option value="set">Set to</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Amount ($)</label>
        <input type="number" id="agbal-amt" placeholder="0.00" step="0.01" required>
      </div>
      <div class="form-group">
        <label class="form-label">Reason</label>
        <input id="agbal-reason" placeholder="e.g. Bonus, correction, refund…">
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="agbal-submit-btn"><i class="fas fa-check"></i> Apply</button>
      </div>
    </form>
  `);
}

async function submitAgentBalance(event, id) {
  event.preventDefault();
  const operation = document.getElementById('agbal-op').value;
  const amount = parseFloat(document.getElementById('agbal-amt').value);
  const reason = document.getElementById('agbal-reason').value;
  if (isNaN(amount) || amount < 0) { toast('Enter a valid amount', 'error'); return; }

  const adminUser = JSON.parse(sessionStorage.getItem('admin_user') || '{}');
  const result = await apiFetch(`/api/agents/${id}/adjust-balance`, {
    method: 'POST',
    body: JSON.stringify({ operation, amount, reason, adjusted_by: adminUser.username || 'Admin' })
  });
  if (!result) return;
  closeModal();
  toast(`✅ Balance updated: $${zyFmtMoney(result.before, 2)} → $${zyFmtMoney(result.after, 2)}`, 'success');
  renderAdminAgents();
}

async function toggleAgentAdmin(id, status) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      const newS = status === 'active' ? 'suspended' : 'active';
      await apiFetch(`/api/agents/${id}`, { method: 'PATCH', body: JSON.stringify({ status: newS }) });
      toast(`Agent ${newS}`, 'info');
      if (ui) await ui.preserveScroll(() => renderAdminAgents());
      else renderAdminAgents();
    } catch (err) {
      console.error('Toggle agent error:', err);
      toast('Failed to toggle agent', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `ag-toggle-${id}`, silentError: true });
  return run();
}

async function deleteAgentAdmin(id) {
  if (!(await zyConfirm('Delete this agent?', { title: 'Delete Agent', confirmLabel: 'Delete', danger: true }))) return;
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      await apiFetch(`/api/agents/${id}`, { method: 'DELETE' });
      toast('Deleted', 'warning');
      if (ui) await ui.preserveScroll(() => renderAdminAgents());
      else renderAdminAgents();
    } catch (err) {
      console.error('Delete agent error:', err);
      toast('Failed to delete agent', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `ag-del-${id}`, silentError: true });
  return run();
}

async function openEditAgentModal(id) {
  try {
    const isWnOwner = (typeof window.zyGetOwnerScope === 'function' ? window.zyGetOwnerScope() : 'main') === 'whitenoise';
    const agent = await apiFetch(`/api/agents/${id}`);
    if (!agent) return;
    openModal(`Edit Agent — ${escapeHtml(agent.username)}`, `
      <form id="edit-agent-form" onsubmit="submitEditAgent(event, ${Number(id)})" autocomplete="off">
        <div class="form-row">
          <div class="form-group"><label class="form-label">Username</label><input value="${escapeHtml(agent.username || '')}" id="edit-ag-user" required autocomplete="off"></div>
          <div class="form-group"><label class="form-label">Full Name</label><input value="${escapeHtml(agent.full_name || '')}" id="edit-ag-fullname" autocomplete="off"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">Email</label><input type="email" value="${escapeHtml(agent.email || '')}" id="edit-ag-email" autocomplete="off"></div>
          <div class="form-group"><label class="form-label">Commission %</label><input type="number" value="${Number(agent.commission_rate) || 0}" id="edit-ag-comm" step="0.1" min="0" max="100"></div>
        </div>
        <div class="form-group"><label class="form-label">New Password (optional)</label><input type="password" id="edit-ag-pass" autocomplete="new-password" placeholder="Leave blank to keep current"></div>
        ${agent.two_fa ? `
        <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:10px 12px;margin-bottom:14px;">
          <div style="font-size:12px;font-weight:700;color:#92400e;margin-bottom:6px;">
            <i class="fas fa-shield-halved"></i> Agent 2FA Protection Active
          </div>
          <div style="font-size:11.5px;color:#78350f;margin-bottom:6px;">
            Changing this Agent's password requires a live 6-digit code from the Agent's Authenticator app.
          </div>
          <input type="text" id="edit-ag-2fa-code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="Enter 6-digit Agent 2FA OTP (required only if changing password)" style="font-family:monospace;letter-spacing:2px;font-weight:700;">
        </div>` : ''}
        <div style="background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:14px;">
          <div style="font-weight:700;font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Number Acquisition Override (Optional)</div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Acquisition Mode</label>
              <select id="edit-ag-alloc-mode">
                <option value="" ${!agent.alloc_mode ? 'selected' : ''}>Inherit Default</option>
                <option value="request" ${agent.alloc_mode === 'request' ? 'selected' : ''}>Request Only</option>
                <option value="self_allocate" ${agent.alloc_mode === 'self_allocate' ? 'selected' : ''}>Self-Allocate Only</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Daily Limit (blank = inherit, 0 = unlimited)</label>
              <input type="number" id="edit-ag-alloc-daily" min="0" value="${agent.alloc_daily_limit ?? ''}" placeholder="Inherit">
            </div>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">Total Holding Limit (blank = inherit, 0 = unlimited)</label>
            <input type="number" id="edit-ag-alloc-total" min="0" value="${agent.alloc_total_limit ?? ''}" placeholder="Inherit">
          </div>
        </div>
        ${isWnOwner ? `
        <div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:10px;padding:10px 14px;margin-bottom:14px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;color:#312e81;margin:0;">
            <input type="checkbox" id="edit-ag-wn-access" ${agent.whitenoise_access ? 'checked' : ''}>
            Whitenoise Access (Numbers, Ranges &amp; CDR 2 · Monthly 30/5 {W})
          </label>
        </div>` : `
        <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:10px 14px;margin-bottom:10px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;color:#075985;margin:0;">
            <input type="checkbox" id="edit-ag-applinks-access" ${agent.app_links_access ? 'checked' : ''}>
            Apps Links Access (Show Apps Links Directory &amp; Allow Sharing with Clients)
          </label>
        </div>
        <div style="background:#ecfeff;border:1px solid #a5f3fc;border-radius:10px;padding:10px 14px;margin-bottom:14px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;color:#155e75;margin:0;">
            <input type="checkbox" id="edit-ag-own-api-access"
              data-orig-own-api="${agent.own_api_access ? '1' : '0'}"
              data-has-2fa="${agent.two_fa ? '1' : '0'}"
              onchange="window.zyToggleEditAgentOwnApiConfirm && window.zyToggleEditAgentOwnApiConfirm()"
              ${agent.own_api_access ? 'checked' : ''}>
            Own API &amp; Private Numbers Mode (Private CR/Lamix APIs &amp; Hidden Numbers · Owner sees CDR &amp; Live Access only)
          </label>
          <div style="font-size:11px;color:#0e7490;margin-top:4px;padding-left:22px;">
            ${agent.two_fa
              ? '<i class="fas fa-shield-halved"></i> Changing this setting requires this Agent&apos;s live 6-digit 2FA Authenticator OTP.'
              : '<i class="fas fa-lock"></i> Changing this setting requires this Agent&apos;s current live password.'}
          </div>
          <div id="edit-ag-own-api-confirm-box" style="display:none;margin-top:8px;padding:9px 10px;border-radius:8px;background:#fffbeb;border:1px solid #fcd34d;">
            ${agent.two_fa ? `
              <div style="font-size:11.5px;font-weight:700;color:#92400e;margin-bottom:5px;">
                <i class="fas fa-shield-halved"></i> Enter Agent&apos;s Live 6-Digit 2FA OTP to Confirm Change
              </div>
              <input type="text" id="edit-ag-own-api-otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="6-digit Authenticator OTP" style="font-family:monospace;letter-spacing:2px;font-weight:700;width:100%;">
            ` : `
              <div style="font-size:11.5px;font-weight:700;color:#92400e;margin-bottom:5px;">
                <i class="fas fa-key"></i> Enter Agent&apos;s Current Live Password to Confirm Change
              </div>
              <input type="password" id="edit-ag-own-api-pass" autocomplete="current-password" placeholder="Agent&apos;s current password" style="width:100%;">
            `}
          </div>
        </div>`}
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary" id="edit-ag-btn"><i class="fas fa-save"></i> Save Changes</button>
        </div>
      </form>
    `);
  } catch (err) {
    console.error('Edit agent error:', err);
    toast('Failed to load agent', 'error');
  }
}

window.zyToggleEditAgentOwnApiConfirm = function () {
  const chk = document.getElementById('edit-ag-own-api-access');
  const box = document.getElementById('edit-ag-own-api-confirm-box');
  if (!chk || !box) return;
  const changed = Boolean(chk.checked) !== (chk.dataset.origOwnApi === '1');
  box.style.display = changed ? 'block' : 'none';
  if (!changed) {
    const o = document.getElementById('edit-ag-own-api-otp');
    const p = document.getElementById('edit-ag-own-api-pass');
    if (o) o.value = '';
    if (p) p.value = '';
  }
};

async function submitEditAgent(event, id) {
  event.preventDefault();
  const isWnOwner = (typeof window.zyGetOwnerScope === 'function' ? window.zyGetOwnerScope() : 'main') === 'whitenoise';
  const username = document.getElementById('edit-ag-user').value.trim();
  if (!username) { toast('Username is required', 'error'); return; }
  const agMode = document.getElementById('edit-ag-alloc-mode')?.value || '';
  const agDailyRaw = document.getElementById('edit-ag-alloc-daily')?.value;
  const agTotalRaw = document.getElementById('edit-ag-alloc-total')?.value;
  const payload = {
    username,
    full_name: document.getElementById('edit-ag-fullname').value.trim(),
    email: document.getElementById('edit-ag-email').value.trim(),
    commission_rate: parseFloat(document.getElementById('edit-ag-comm').value) || 0,
    alloc_mode: agMode || null,
    alloc_daily_limit: agDailyRaw !== '' && agDailyRaw !== undefined ? Math.max(0, parseInt(agDailyRaw, 10) || 0) : null,
    alloc_total_limit: agTotalRaw !== '' && agTotalRaw !== undefined ? Math.max(0, parseInt(agTotalRaw, 10) || 0) : null
  };
  if (isWnOwner) {
    payload.whitenoise_access = Boolean(document.getElementById('edit-ag-wn-access')?.checked);
  } else {
    payload.app_links_access = Boolean(document.getElementById('edit-ag-applinks-access')?.checked);
    const ownApiEl = document.getElementById('edit-ag-own-api-access');
    if (ownApiEl) {
      const nextOwnApi = Boolean(ownApiEl.checked);
      const origOwnApi = ownApiEl.dataset.origOwnApi === '1';
      const agHas2fa = ownApiEl.dataset.has2fa === '1';
      if (nextOwnApi !== origOwnApi) {
        payload.own_api_access = nextOwnApi;
        if (agHas2fa) {
          const ownOtpEl = document.getElementById('edit-ag-own-api-otp');
          const ownOtp = (ownOtpEl?.value || '').trim().replace(/\s+/g, '');
          if (!/^\d{6}$/.test(ownOtp)) {
            toast("Enter the live 6-digit code from this Agent's Authenticator app to change Own API Mode", 'error');
            ownOtpEl?.focus();
            return;
          }
          payload.own_api_two_fa_code = ownOtp;
        } else {
          const ownPassEl = document.getElementById('edit-ag-own-api-pass');
          const ownPass = ownPassEl?.value || '';
          if (!ownPass) {
            toast("Enter this Agent's current live password to change Own API Mode", 'error');
            ownPassEl?.focus();
            return;
          }
          payload.own_api_agent_password = ownPass;
        }
      }
    }
  }
  const pass = document.getElementById('edit-ag-pass').value;
  if (pass) {
    if (pass.length < 6) { toast('Password must be at least 6 characters', 'error'); return; }
    payload.password = pass;
    const otpEl = document.getElementById('edit-ag-2fa-code');
    if (otpEl) {
      const code = otpEl.value.trim().replace(/\s+/g, '');
      if (!/^\d{6}$/.test(code)) {
        toast("Enter the live 6-digit code from this Agent's Authenticator app to change their password", 'error');
        otpEl.focus();
        return;
      }
      payload.two_fa_code = code;
    }
  }
  const btn = document.getElementById('edit-ag-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Saving...'; }
  try {
    const res = await apiFetch(`/api/agents/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    if (res) {
      closeModal();
      toast('Agent updated successfully', 'success');
      renderAdminAgents();
    }
  } catch (err) {
    console.error('Submit edit agent error:', err);
    toast(err.message || 'Failed to update agent', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Save Changes'; }
  }
}

// ─── CLIENTS (Owner visibility stops at Agent tier) ──────────────────
function formatOwnerClientPrivacyBadge(c) {
  const isPrivate = !c || c.privacy_redacted === true || c.balance === undefined;
  return isPrivate
    ? '<span class="badge" style="background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;"><i class="fas fa-lock" style="margin-right:4px;"></i>Private · Agent PKR</span>'
    : `<span class="text-success">$${zyFmtMoney(Number(c.balance || 0), 2)}</span>`;
}
async function renderAdminClients() {
  return renderAdminAgents();
}
async function toggleClientAdmin() {
  toast('Clients are managed exclusively by their assigned Agent.', 'info');
}
async function deleteClientAdmin() {
  toast('Clients are managed exclusively by their assigned Agent.', 'info');
}
function openClientBalanceModal() {
  toast('Client PKR balances are private and managed exclusively by their assigned Agent.', 'info');
}
async function openEditClientModal() {
  toast('Clients are managed exclusively by their assigned Agent.', 'info');
}
async function submitEditClient(event) {
  if (event) event.preventDefault();
  toast('Clients are managed exclusively by their assigned Agent.', 'info');
}

// ─── HIERARCHY VIEW (3-Tier: Owner -> Agent -> Client) ───────────
async function renderHierarchy() {
  try {
    const data = await apiFetch('/api/hierarchy');
    const c = document.getElementById('page-content');
    const nodes = Array.isArray(data) ? data : [];
    const rootEntry = nodes[0] || {};
    const ownerInfo = rootEntry.owner || { username: 'HUMAX#SMS', role: 'Owner' };
    const agentList = Array.isArray(rootEntry.agents) ? rootEntry.agents : [];

    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Hierarchy View</div><div class="page-subtitle">Direct 3-Tier Chain: Owner → Agent (USD) → Client (Basic Directory · PKR Private)</div></div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" onclick="openAdminAddAgentModal()"><i class="fas fa-user-plus"></i> Add Agent</button>
        </div>
      </div>
      <div class="card" style="margin-bottom:16px;">
        ${renderManagementTabs('hierarchy')}
      </div>
      <div class="card" style="margin-bottom:16px;background:linear-gradient(135deg,rgba(99,102,241,0.12) 0%,rgba(59,130,246,0.06) 100%);border:1px solid rgba(99,102,241,0.3);padding:14px 18px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="width:42px;height:42px;border-radius:10px;background:#6366f1;color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;">
            <i class="fas fa-crown"></i>
          </div>
          <div>
            <div style="font-weight:700;font-size:15px;color:var(--text);display:flex;align-items:center;gap:8px;">
              <span>${escapeHtml(ownerInfo.username || 'HUMAX#SMS')}</span>
              <span class="badge badge-purple" style="font-size:11px;">Company Owner</span>
            </div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
              Master Root Node · Controls Direct Agents (${agentList.length}) &amp; Master Number Pools
            </div>
          </div>
          <div style="margin-left:auto;">
            <span class="badge badge-green"><i class="fas fa-sitemap"></i> Root Controller</span>
          </div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px;">
        ${agentList.length ? agentList.map(agent => `
          <div class="card">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
              <div style="width:38px;height:38px;background:rgba(76,110,245,0.18);border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--accent);font-size:16px;">
                <i class="fas fa-user-secret"></i>
              </div>
              <div>
                <div style="font-size:15px;font-weight:700;">${escapeHtml(agent.username || '—')}</div>
                <div class="text-muted fs-12">${(agent.clients || []).length} client(s) · ${agent.commission_rate || 0}% commission · $${zyFmtMoney(Number(agent.balance || 0), 2)}</div>
              </div>
              <div style="margin-left:auto;display:flex;gap:8px;align-items:center;">
                ${statusBadge(agent.status)}
                <button class="btn btn-outline btn-sm" onclick="openEditAgentModal(${Number(agent.id)})" title="Edit Agent"><i class="fas fa-pen"></i></button>
              </div>
            </div>
            <div style="margin-left:18px;border-left:2px solid var(--border);padding-left:16px;display:flex;flex-wrap:wrap;gap:8px;">
              ${(agent.clients || []).length ? agent.clients.map(cl => {
                const isRedacted = cl.privacy_redacted === true || cl.balance === undefined;
                return `
                  <div style="background:var(--bg-secondary);border:1px solid var(--border);border-radius:8px;padding:6px 12px;font-size:12px;display:flex;align-items:center;gap:8px;">
                    <i class="fas fa-user" style="color:var(--text-muted);font-size:10px;"></i>
                    <strong>${escapeHtml(cl.username || '—')}</strong>
                    ${isRedacted
                      ? '<span class="text-muted" style="font-size:11px;"><i class="fas fa-lock" style="margin-right:3px;"></i>Private · Agent PKR</span>'
                      : `<span class="text-muted">$${zyFmtMoney(Number(cl.balance || 0), 2)}</span>`}
                    ${statusBadge(cl.status)}
                  </div>
                `;
              }).join('') : '<span class="text-muted fs-12">No clients created by this agent yet</span>'}
            </div>
          </div>
        `).join('') : `<div class="empty-state"><i class="fas fa-sitemap"></i><p>No direct agents created yet</p></div>`}
      </div>
    `;
  } catch (err) {
    console.error('Hierarchy error:', err);
    toast('Failed to load hierarchy', 'error');
  }
}

// ─── USERS ────────────────────────────────────────────────────────
async function renderUsers(page = 1, search = '', role = '') {
  try {
    const data = await apiFetch(`/api/users?page=${page}&limit=25&search=${encodeURIComponent(search)}&role=${role}`);
    if (!data) return;

    const rawList = (data.data || []);
    // Owner is fixed root controller and never displayed as an ordinary manageable user in the table
    const filteredUsers = rawList.filter(u => u.role !== 'Owner' && u.username !== 'HUMAX#SMS');

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Users &amp; Accounts Directory</div><div class="page-subtitle">${data.total || filteredUsers.length} system accounts · Platform Controller: <strong>HUMAX#SMS</strong></div></div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" onclick="openAddUserModal()"><i class="fas fa-user-plus"></i> Add Account</button>
        </div>
      </div>
      <div class="card" style="margin-bottom:16px;">
        ${renderManagementTabs('all')}
      </div>
      <div class="card">
        <div class="filters-bar">
          <input id="usr-search" placeholder="Username or email…" value="${search}"
            onkeyup="if(event.key==='Enter')renderUsers(1,this.value,document.getElementById('usr-role').value)">
          <select id="usr-role" onchange="renderUsers(1,document.getElementById('usr-search').value,this.value)">
            <option value="" ${role === '' ? 'selected' : ''}>All Roles</option>
            <option value="Agent" ${role === 'Agent' ? 'selected' : ''}>Agent</option>
            <option value="Client" ${role === 'Client' ? 'selected' : ''}>Client</option>
          </select>
          <button class="btn btn-outline btn-sm" onclick="renderUsers(1,document.getElementById('usr-search').value,document.getElementById('usr-role').value)">
            <i class="fas fa-search"></i>
          </button>
          <button class="btn btn-outline btn-sm" onclick="resetUserFilters()"><i class="fas fa-undo"></i> Reset</button>
        </div>
        ${buildTable(
          ['Username', 'Role', 'Email', 'Balance', 'Numbers', 'Status', 'Created', 'Actions'],
          filteredUsers.map(u => {
            const isPrivateClient = u.privacy_redacted === true || String(u.role || '').toLowerCase() === 'client';
            return [
              `<span class="zy-col-username"><strong>${escapeHtml(u.username || '—')}</strong></span>`,
              roleBadge(u.role),
              isPrivateClient ? '<span class="text-muted"><i class="fas fa-lock" style="margin-right:4px;"></i>Private</span>' : (u.email || '—'),
              isPrivateClient ? '<span class="badge" style="background:#f1f5f9;color:#475569;"><i class="fas fa-lock" style="margin-right:4px;"></i>Agent PKR</span>' : `<span class="text-success fw-600">$${u.balance || 0}</span>`,
              u.numbers || 0,
              statusBadge(u.status || 'active'),
              fmtShort(u.created),
              `<div style="display:inline-flex;gap:4px;align-items:center;">
                <button type="button" class="apx-btn apx-btn-icon apx-btn-mini" style="color:#0284c7;border-color:#bae6fd;background:#f0f9ff;" onclick="openViewUserModal(${u.id},'${(u.role || 'user').toLowerCase()}')" title="View Account Details" data-apx-tooltip="View Details"><i class="fas fa-eye"></i></button>
                <button type="button" class="apx-btn apx-btn-icon apx-btn-mini" style="color:#d97706;border-color:#fde68a;background:#fffbeb;" onclick="openEditUserModal(${Number(u.id)})" title="Edit Account" data-apx-tooltip="Edit Account"><i class="fas fa-pen"></i></button>
                <button type="button" class="apx-btn apx-btn-icon apx-btn-mini" style="color:#6366f1;border-color:#c7d2fe;background:#eef2ff;" data-username="${escapeHtml(u.username || '')}" onclick="openResetPasswordModal(${Number(u.id)}, this.dataset.username || '', 'users')" title="Reset Password" data-apx-tooltip="Reset Password"><i class="fas fa-key"></i></button>
                <button type="button" class="apx-btn apx-btn-icon apx-btn-mini ${(u.status || 'active') === 'active' ? 'apx-btn-warning' : 'apx-btn-success'}" onclick="toggleUser(${u.id},'${u.status || 'active'}')" title="${(u.status || 'active') === 'active' ? 'Suspend' : 'Activate'}" data-apx-tooltip="${(u.status || 'active') === 'active' ? 'Suspend' : 'Activate'}">
                  <i class="fas fa-${(u.status || 'active') === 'active' ? 'pause' : 'play'}"></i>
                </button>
              </div>`
            ];
          }),
          { id: 'tbl-users', title: 'Accounts Directory', toolbar: true }
        )}
        ${pagination(page, data.total || 0, 25, p => renderUsers(p, search, role))}
      </div>
    `;
  } catch (err) {
    console.error('Users error:', err);
    toast('Failed to load users', 'error');
  }
}

function resetUserFilters() {
  const searchInput = document.getElementById('usr-search');
  const roleSelect = document.getElementById('usr-role');
  if (searchInput) searchInput.value = '';
  if (roleSelect) roleSelect.value = '';
  renderUsers(1);
  toast('Filters reset', 'info');
}

function openAddUserModal() {
  openModal('Add New Account', `
    <div class="zy-acct-search-box">
      <label class="form-label" for="au-existing-search"><i class="fas fa-search" style="margin-right:5px;"></i>Search Existing Accounts</label>
      <input id="au-existing-search" type="text" placeholder="Search existing username or name..." autocomplete="off" oninput="zyOwnerFilterModalAccounts('users', this.value, 'au-existing-results')">
      <div id="au-existing-results" class="zy-acct-search-results"></div>
    </div>
    <form id="add-user-form" onsubmit="submitAddUser(event)" autocomplete="off">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Username *</label>
          <input id="au-user" placeholder="username" autocomplete="off" required>
          <div id="au-user-feedback" style="margin-top:4px;"></div>
        </div>
        <div class="form-group"><label class="form-label">Email</label><input type="email" id="au-email" placeholder="email@example.com" autocomplete="off"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Role</label>
          <select id="au-role">
            <option value="Agent">Agent</option>
          </select>
          <small class="text-muted">Owner creates Agents only. Clients are created by Agents.</small>
        </div>
        <div class="form-group"><label class="form-label">Initial Balance</label><input type="number" id="au-balance" placeholder="0.00" step="0.01"></div>
      </div>
      <div class="form-group"><label class="form-label">Password *</label><input type="password" id="au-pass" placeholder="••••••••" autocomplete="new-password" required></div>

      <div style="background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:14px;">
        <div style="font-weight:700;font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Default Permissions (Lamix Style)</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
            <input type="checkbox" id="au-can-ratecard" checked style="width:16px;height:16px;accent-color:#2563eb;">
            <span>View Rate Card</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
            <input type="checkbox" id="au-can-bulk" checked style="width:16px;height:16px;accent-color:#2563eb;">
            <span>Bulk Allocation</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
            <input type="checkbox" id="au-can-cdr" checked style="width:16px;height:16px;accent-color:#2563eb;">
            <span>View CDR Reports</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
            <input type="checkbox" id="au-can-payout" checked style="width:16px;height:16px;accent-color:#2563eb;">
            <span>Request Payout</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
            <input type="checkbox" id="au-can-export" checked style="width:16px;height:16px;accent-color:#2563eb;">
            <span>Export CSV/TXT</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
            <input type="checkbox" id="au-can-downline" checked style="width:16px;height:16px;accent-color:#2563eb;">
            <span>Manage Downline</span>
          </label>
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="au-submit-btn"><i class="fas fa-user-plus"></i> Create Account</button>
      </div>
    </form>
  `);
  setTimeout(() => window.setupUsernameAvailabilityCheck('au-user', 'au-user-feedback', 'au-submit-btn', 'users'), 50);
}

async function submitAddUser(event) {
  event.preventDefault();

  try {
    const username = document.getElementById('au-user').value.trim();
    const password = document.getElementById('au-pass').value;

    if (!username || !password) {
      toast('Username and password are required', 'error');
      return;
    }

    const role = document.getElementById('au-role').value || 'User';
    if (role.toLowerCase() === 'owner' || role.toLowerCase() === 'admin') {
      toast('New Owner cannot be created. HUMAX#SMS is the fixed Owner.', 'error');
      return;
    }

    const btn = document.getElementById('au-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Creating...';
    }

    const payload = {
      username,
      role: role,
      email: document.getElementById('au-email').value,
      password,
      balance: parseFloat(document.getElementById('au-balance').value) || 0,
      can_view_rate_card: document.getElementById('au-can-ratecard')?.checked !== false,
      can_bulk_allocate: document.getElementById('au-can-bulk')?.checked !== false,
      can_view_cdr: document.getElementById('au-can-cdr')?.checked !== false,
      can_request_payout: document.getElementById('au-can-payout')?.checked !== false,
      can_export_data: document.getElementById('au-can-export')?.checked !== false,
      can_manage_downline: document.getElementById('au-can-downline')?.checked !== false,
      status: 'active'
    };

    const result = await apiFetch('/api/users', { method: 'POST', body: JSON.stringify(payload) });

    if (result && result.id) {
      closeModal();
      zyFlash('User Added.');
      await renderUsers();
      zyShowFlash();
    } else {
      toast(result?.error || 'This username already exists', 'error');
    }
  } catch (err) {
    console.error('Add user error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('au-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-user-plus"></i> Create User';
    }
  }
}

async function openEditUserModal(id) {
  try {
    const user = await apiFetch(`/api/users/${id}`);
    if (!user) return;

    if (user.username === 'HUMAX#SMS' || user.role === 'Owner' || user.role === 'Admin') {
      toast('HUMAX#SMS is the fixed Owner account and cannot be modified here.', 'warning');
      return;
    }

    openModal(`Edit User — ${user.username}`, `
      <form id="edit-user-form" onsubmit="submitEditUser(event, ${id})" autocomplete="off">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Username</label>
            <input value="${user.username}" id="edit-username" autocomplete="off" required>
            <div id="edit-user-feedback" style="margin-top:4px;"></div>
          </div>
          <div class="form-group"><label class="form-label">Email</label><input value="${user.email || ''}" id="edit-email" autocomplete="off"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">Role</label>
            <select id="edit-role">
              ${['Agent', ...(user.role === 'Client' ? ['Client'] : [])].map(r =>
                `<option ${r === user.role ? 'selected' : ''}>${r}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">Commission %</label><input type="number" value="${user.commission_percent ?? user.commission_rate ?? 0}" id="edit-commission" min="0" max="100" step="0.1"></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label class="form-label">Balance ($)</label><input type="number" value="${user.balance || 0}" id="edit-balance" step="0.01"></div>
          <div class="form-group"><label class="form-label">New Password (optional)</label><input type="password" id="edit-pass" autocomplete="new-password" placeholder="Leave blank to keep current"></div>
        </div>
        <div style="background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:14px;">
          <div style="font-weight:700;font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Permissions &amp; Access (Lamix Style)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
              <input type="checkbox" id="edit-can-ratecard" ${user.can_view_rate_card !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:#2563eb;">
              <span>View Rate Card</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
              <input type="checkbox" id="edit-can-bulk" ${user.can_bulk_allocate !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:#2563eb;">
              <span>Bulk Allocation</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
              <input type="checkbox" id="edit-can-cdr" ${user.can_view_cdr !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:#2563eb;">
              <span>View CDR Reports</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
              <input type="checkbox" id="edit-can-payout" ${user.can_request_payout !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:#2563eb;">
              <span>Request Payout</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
              <input type="checkbox" id="edit-can-export" ${user.can_export_data !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:#2563eb;">
              <span>Export CSV/TXT</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
              <input type="checkbox" id="edit-can-downline" ${user.can_manage_downline !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:#2563eb;">
              <span>Manage Downline</span>
            </label>
          </div>
          <div style="margin-top:10px;padding-top:8px;border-top:1px solid #e2e8f0;">
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
              <input type="checkbox" id="edit-active" ${(user.status || 'active') === 'active' ? 'checked' : ''} style="width:16px;height:16px;accent-color:#10b981;">
              <span style="font-weight:600;">Active Account Status</span>
            </label>
          </div>
        </div>
        <div style="background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:14px;">
          <div style="font-weight:700;font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Number Acquisition Override (Optional)</div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Acquisition Mode</label>
              <select id="edit-alloc-mode">
                <option value="" ${!user.alloc_mode ? 'selected' : ''}>Inherit Default</option>
                <option value="request" ${user.alloc_mode === 'request' ? 'selected' : ''}>Request Only</option>
                <option value="self_allocate" ${user.alloc_mode === 'self_allocate' ? 'selected' : ''}>Self-Allocate Only</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Daily Limit (blank = inherit, 0 = unlimited)</label>
              <input type="number" id="edit-alloc-daily" min="0" value="${user.alloc_daily_limit ?? ''}" placeholder="Inherit">
            </div>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">Total Holding Limit (blank = inherit, 0 = unlimited)</label>
            <input type="number" id="edit-alloc-total" min="0" value="${user.alloc_total_limit ?? ''}" placeholder="Inherit">
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary" id="edit-submit-btn"><i class="fas fa-save"></i> Save Changes</button>
        </div>
      </form>
    `);
    setTimeout(() => window.setupUsernameAvailabilityCheck('edit-username', 'edit-user-feedback', 'edit-submit-btn', 'users', id), 50);
  } catch (err) {
    console.error('Edit user error:', err);
    toast('Failed to load user', 'error');
  }
}

async function submitEditUser(event, id) {
  event.preventDefault();

  try {
    const username = document.getElementById('edit-username').value.trim();
    if (!username) {
      toast('Username is required', 'error');
      return;
    }

    const btn = document.getElementById('edit-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Saving...';
    }

    const commVal = parseFloat(document.getElementById('edit-commission')?.value);
    const allocMode = document.getElementById('edit-alloc-mode')?.value || '';
    const allocDailyRaw = document.getElementById('edit-alloc-daily')?.value;
    const allocTotalRaw = document.getElementById('edit-alloc-total')?.value;
    const payload = {
      username,
      email: document.getElementById('edit-email').value,
      role: document.getElementById('edit-role').value,
      balance: parseFloat(document.getElementById('edit-balance').value) || 0,
      commission_percent: isNaN(commVal) ? 0 : commVal,
      commission_rate: isNaN(commVal) ? 0 : commVal,
      can_view_rate_card: document.getElementById('edit-can-ratecard')?.checked !== false,
      can_bulk_allocate: document.getElementById('edit-can-bulk')?.checked !== false,
      can_view_cdr: document.getElementById('edit-can-cdr')?.checked !== false,
      can_request_payout: document.getElementById('edit-can-payout')?.checked !== false,
      can_export_data: document.getElementById('edit-can-export')?.checked !== false,
      can_manage_downline: document.getElementById('edit-can-downline')?.checked !== false,
      status: document.getElementById('edit-active')?.checked ? 'active' : 'suspended',
      alloc_mode: allocMode || null,
      alloc_daily_limit: allocDailyRaw !== '' && allocDailyRaw !== undefined ? Math.max(0, parseInt(allocDailyRaw, 10) || 0) : null,
      alloc_total_limit: allocTotalRaw !== '' && allocTotalRaw !== undefined ? Math.max(0, parseInt(allocTotalRaw, 10) || 0) : null
    };

    const password = document.getElementById('edit-pass').value;
    if (password) {
      if (password.length < 6) {
        toast('Password must be at least 6 characters', 'error');
        return;
      }
      payload.password = password;
    }

    const result = await apiFetch(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });

    if (result) {
      closeModal();
      toast('User updated successfully', 'success');
      if (typeof renderUsers === 'function') renderUsers();
    } else {
      toast('Failed to update user', 'error');
    }
  } catch (err) {
    console.error('Edit user error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('edit-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
    }
  }
}

async function toggleUser(id, status) {
  try {
    const user = await apiFetch(`/api/users/${id}`);
    if (user && (user.username === 'HUMAX#SMS' || user.role === 'Owner' || user.role === 'Admin')) {
      toast('Owner account cannot be suspended.', 'error');
      return;
    }
    const newStatus = status === 'active' ? 'suspended' : 'active';
    const res = await apiFetch(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
    if (res && res.error) {
      toast(res.error, 'error');
    } else {
      toast(`User ${newStatus}`, 'info');
    }
    if (window.ZyInstantUi) await window.ZyInstantUi.preserveScroll(() => renderUsers());
    else renderUsers();
  } catch (err) {
    console.error('Toggle user error:', err);
    toast('Failed to toggle user', 'error');
  }
}

// ─── MODULAR VIEW DETAILS & RESET PASSWORD MODALS (Lamix Style) ───
async function openViewUserModal(id, role = 'user') {
  try {
    const table = role === 'agent' ? 'agents' : role === 'client' ? 'clients' : 'users';
    const u = await apiFetch(`/api/${table}/${id}`);
    if (!u) { toast('Record not found', 'error'); return; }

    const isAgent = role === 'agent';
    const isClient = role === 'client';
    const isPrivacyRedacted = isClient || u.privacy_redacted === true;
    const permissions = [
      { name: 'View Rate Card', val: u.can_view_rate_card !== false },
      { name: 'Bulk Allocation', val: u.can_bulk_allocate !== false },
      { name: 'View CDR Reports', val: u.can_view_cdr !== false },
      { name: 'Request Payout', val: u.can_request_payout !== false },
      { name: 'Export Data (CSV/TXT)', val: u.can_export_data !== false },
      { name: 'Manage Downline', val: u.can_manage_downline !== false }
    ];

    zyModal(`Account Details — ${escapeHtml(u.username || 'User')}`, `
      <div style="display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;align-items:center;gap:12px;background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e2e8f0;">
          <div style="width:48px;height:48px;border-radius:50%;background:#2563eb;color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;">
            ${(u.username || 'U')[0].toUpperCase()}
          </div>
          <div style="flex:1;">
            <div style="font-size:16px;font-weight:700;color:#0f172a;">${escapeHtml(u.username || '—')}</div>
            <div style="font-size:12px;color:#64748b;">
              ${isPrivacyRedacted
                ? `Client Directory · Agent: ${escapeHtml(u.agent_username || 'Assigned Agent')}`
                : escapeHtml(u.email || u.role || 'System Account')} · Created ${fmtShort(u.created || u.created_at)}
            </div>
          </div>
          <div>${statusBadge(u.status)}</div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;">
          <div style="background:#f1f5f9;padding:10px;border-radius:6px;">
            <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Role</div>
            <div style="font-size:14px;font-weight:700;color:#1e293b;margin-top:2px;">${roleBadge(u.role || (isClient ? 'Client' : 'Agent'))}</div>
          </div>
          ${isPrivacyRedacted ? `
            <div style="background:#f1f5f9;padding:10px;border-radius:6px;">
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Assigned Agent</div>
              <div style="font-size:14px;font-weight:700;color:#2563eb;margin-top:2px;">${escapeHtml(u.agent_username || 'Assigned Agent')}</div>
            </div>
            <div style="background:#f1f5f9;padding:10px;border-radius:6px;">
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Financial Ledger</div>
              <div style="font-size:13px;font-weight:700;color:#475569;margin-top:2px;"><i class="fas fa-lock" style="margin-right:4px;"></i>Private (Agent PKR)</div>
            </div>
          ` : `
            <div style="background:#f1f5f9;padding:10px;border-radius:6px;">
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Balance</div>
              <div style="font-size:14px;font-weight:700;color:#059669;margin-top:2px;">$${zyFmtMoney(Number(u.balance || 0), 2)}</div>
            </div>
            <div style="background:#f1f5f9;padding:10px;border-radius:6px;">
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Commission</div>
              <div style="font-size:14px;font-weight:700;color:#2563eb;margin-top:2px;">${u.commission_percent ?? u.commission_rate ?? 0}%</div>
            </div>
          `}
        </div>

        ${isPrivacyRedacted ? `
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;font-size:12px;color:#475569;">
            <i class="fas fa-shield-halved" style="color:#0284c7;margin-right:6px;"></i>
            <strong>Privacy Boundary:</strong> Client PKR balances, bank/wallet accounts, phone/email contact details, and SMS earnings are managed exclusively by their assigned Agent.
          </div>
        ` : ((u.phone || u.skype_id || u.full_name) ? `
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;font-size:12.5px;">
            ${u.full_name ? `<div style="margin-bottom:4px;"><strong>Full Name:</strong> ${escapeHtml(u.full_name)}</div>` : ''}
            ${u.phone ? `<div style="margin-bottom:4px;"><strong>Phone / Contact:</strong> ${escapeHtml(u.phone)}</div>` : ''}
            ${u.skype_id ? `<div><strong>Skype:</strong> ${escapeHtml(u.skype_id)}</div>` : ''}
          </div>
        ` : '')}

        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;">
          <div style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;margin-bottom:8px;">Active Permissions &amp; Capabilities</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            ${permissions.map(p => `
              <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:${p.val ? '#0f172a' : '#94a3b8'};">
                <i class="fas fa-${p.val ? 'circle-check' : 'circle-xmark'}" style="color:${p.val ? '#10b981' : '#cbd5e1'};font-size:13px;"></i>
                <span>${p.name}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `, `<button type="button" class="btn btn-outline" onclick="closeModal()">Close</button>`);
  } catch (err) {
    toast('Error loading details: ' + err.message, 'error');
  }
}

function openResetPasswordModal(id, username, table = 'users', has2fa = false) {
  const requireAgentOtp = table === 'agents' && Boolean(has2fa);
  openModal(`Reset Password — ${escapeHtml(username)}`, `
    <form id="reset-pwd-form" onsubmit="submitResetPassword(event, ${id}, '${table}', ${requireAgentOtp})" autocomplete="off">
      <div style="font-size:13px;color:#64748b;margin-bottom:14px;">
        Set a new secure password for <strong>${escapeHtml(username)}</strong>.
      </div>
      ${requireAgentOtp ? `
      <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:10px 12px;margin-bottom:14px;">
        <div style="font-size:12px;font-weight:700;color:#92400e;margin-bottom:4px;">
          <i class="fas fa-shield-halved"></i> Agent 2FA Protection Active
        </div>
        <div style="font-size:11.5px;color:#78350f;">
          This Agent has 2FA enabled. Password cannot be changed without a live 6-digit code from the Agent's Authenticator app.
        </div>
      </div>` : ''}
      <div class="form-group">
        <label class="form-label">New Password *</label>
        <input type="password" id="rp-pwd" placeholder="Minimum 6 characters" minlength="6" required autocomplete="new-password">
      </div>
      <div class="form-group">
        <label class="form-label">Confirm Password *</label>
        <input type="password" id="rp-pwd-confirm" placeholder="Re-enter password" minlength="6" required autocomplete="new-password">
      </div>
      ${requireAgentOtp ? `
      <div class="form-group">
        <label class="form-label">Agent 2FA OTP Code (6 digits) *</label>
        <input type="text" id="rp-2fa-code" inputmode="numeric" maxlength="6" placeholder="000000" required autocomplete="one-time-code" style="font-family:monospace;letter-spacing:3px;font-weight:700;">
      </div>` : ''}
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="rp-submit-btn"><i class="fas fa-key"></i> Update Password</button>
      </div>
    </form>
  `);
}

async function submitResetPassword(event, id, table = 'users', requireAgentOtp = false) {
  event.preventDefault();
  const pwd = document.getElementById('rp-pwd')?.value || '';
  const pwd2 = document.getElementById('rp-pwd-confirm')?.value || '';
  if (!pwd || pwd.length < 6) { toast('Password must be at least 6 characters', 'error'); return; }
  if (pwd !== pwd2) { toast('Passwords do not match', 'error'); return; }

  const body = { password: pwd };
  if (requireAgentOtp || document.getElementById('rp-2fa-code')) {
    const code = (document.getElementById('rp-2fa-code')?.value || '').trim().replace(/\s+/g, '');
    if (!/^\d{6}$/.test(code)) {
      toast("Enter the live 6-digit code from this Agent's Authenticator app", 'error');
      return;
    }
    body.two_fa_code = code;
  }

  const btn = document.getElementById('rp-submit-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Updating...'; }

  try {
    const res = await apiFetch(`/api/${table}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
    if (res && (res.id || res.success || !res.error)) {
      closeModal();
      toast('✅ Password updated successfully!', 'success');
    } else {
      toast(res?.error || 'Failed to update password', 'error');
    }
  } catch (err) {
    toast('Error: ' + err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-key"></i> Update Password'; }
  }
}

// ─── ACCOUNT BALANCES ─────────────────────────────────────────────
async function renderAccountBalances(opts = {}) {
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    const data = await apiFetch(`/api/users?workspace=${encodeURIComponent(ws)}`);

    const acctRows = (data?.data || []).filter(u => !(u.privacy_redacted === true || String(u.role || '').toLowerCase() === 'client'));
    const totalBalance = acctRows.reduce((a, u) => a + (Number(u.balance) || 0), 0);
    const downlineFunds = acctRows.filter(u => u.role === 'Agent').reduce((a, u) => a + (Number(u.balance) || 0), 0);
    const avgBalance = acctRows.length > 0 ? (totalBalance / acctRows.length) : 0;

    const c = document.getElementById('page-content');
    if (typeof zyCrumb === 'function') {
      zyCrumb([isWnWs ? 'AGENTS & PAYOUTS' : 'PAYMENTS', 'Account Balances']);
    }
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">${isWnWs ? 'Account Balances (Monthly {W})' : 'Account Balances'}</div><div class="page-subtitle">${isWnWs ? 'Whitenoise Owner &amp; Agent USD Balances' : 'Owner &amp; Direct Agent USD Balances (Client PKR wallets are managed privately by their Agent)'}</div></div>
      </div>
      <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);">
        ${statCard('Total Balance', 'fas fa-dollar-sign', '$' + zyFmtMoney(totalBalance, 2), 'green', 'Owner & Agent accounts')}
        ${statCard('Agent Funds', 'fas fa-users', '$' + zyFmtMoney(downlineFunds, 2), 'blue', 'Direct Agents (USD)')}
        ${statCard('Avg Balance', 'fas fa-chart-bar', '$' + zyFmtMoney(avgBalance, 2), 'yellow', 'Per USD account')}
      </div>
      <div class="card">
        ${buildTable(
          ['Username', 'Role', 'Balance', 'Numbers', 'Status', 'Action'],
          acctRows.map(u => [
            `<span class="zy-col-username"><strong>${escapeHtml(u.username || '—')}</strong></span>`,
            roleBadge(u.role),
            `<strong class="text-${(u.balance || 0) > 500 ? 'success' : 'warning'}">$${zyFmtMoney(Number(u.balance || 0), 2)}</strong>`,
            u.numbers || 0,
            statusBadge(u.status),
            (u.role === 'Owner' || u.username === 'HUMAX#SMS')
              ? `<span class="badge badge-purple" style="font-size:11px;">Company Reserve</span>`
              : `<span class="badge badge-blue" style="font-size:11px;" title="Accumulates automatically from live SMS traffic">Auto-Earned (Read-Only)</span>`
          ])
        )}
      </div>
    `;
  } catch (err) {
    console.error('Account balances error:', err);
    toast('Failed to load account balances', 'error');
  }
}

function openAdjustBalanceModal(id, username, current) {
  if (username === 'HUMAX#SMS') {
    toast('HUMAX#SMS is the fixed Owner account; company revenue is tracked via revenue ledger.', 'warning');
    return;
  }
  openModal(`Adjust Balance — ${username}`, `
    <p class="text-muted" style="margin-bottom:16px;">Current balance: <strong class="text-success">$${current || 0}</strong></p>
    <form id="adjust-balance-form" onsubmit="submitAdjustBalance(event, ${id}, ${current || 0})">
      <div class="form-group"><label class="form-label">Operation</label>
        <select id="adj-op">
          <option value="set">Set to</option>
          <option value="add">Add</option>
          <option value="subtract">Subtract</option>
        </select></div>
      <div class="form-group"><label class="form-label">Amount</label>
        <input type="number" id="adj-amount" placeholder="0.00" step="0.01" required></div>
      <div class="form-group"><label class="form-label">Reason</label>
        <input id="adj-reason" placeholder="Reason for adjustment…"></div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="adj-submit-btn"><i class="fas fa-check"></i> Apply</button>
      </div>
    </form>
  `);
}

async function submitAdjustBalance(event, id, current) {
  event.preventDefault();

  try {
    const op = document.getElementById('adj-op').value;
    const amount = parseFloat(document.getElementById('adj-amount').value) || 0;
    const reason = document.getElementById('adj-reason').value || '';

    if (amount <= 0) {
      toast('Please enter a valid amount', 'error');
      return;
    }

    let newBalance = current;
    if (op === 'add') newBalance = current + amount;
    else if (op === 'subtract') newBalance = Math.max(0, current - amount);
    else if (op === 'set') newBalance = amount;

    const btn = document.getElementById('adj-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Applying...';
    }

    const result = await apiFetch(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ balance: Math.round(newBalance * 100) / 100, balance_reason: reason })
    });

    if (result) {
      closeModal();
      toast(`Balance updated from $${zyFmtMoney(current, 2)} to $${zyFmtMoney(newBalance, 2)}`, 'success');
      renderAccountBalances();
    } else {
      toast('Failed to update balance', 'error');
    }
  } catch (err) {
    console.error('Adjust balance error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('adj-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-check"></i> Apply';
    }
  }
}

// ─── AUDIT LOGS ───────────────────────────────────────────────────
async function renderAuditLogs(page = 1) {
  try {
    const data = await apiFetch(`/api/audit-logs?page=${page}&limit=20`);
    if (!data) return;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Audit Logs</div><div class="page-subtitle">System activity trail</div></div>
        <div class="page-actions">
          <button class="btn btn-outline btn-sm text-danger" onclick="clearAuditLogs()"><i class="fas fa-trash-can"></i> Clear All Logs</button>
        </div>
      </div>
      <div class="card">
        ${buildTable(
          ['#', 'User', 'Action', 'IP Address', 'Details', 'Timestamp'],
          (data.data || []).map(l => [
            l.id || '—',
            `<strong>${l.user || '—'}</strong>`,
            badge(l.action || '—', 'blue'),
            `<span class="monospace">${l.ip || '—'}</span>`,
            l.details || '—',
            fmtShort(l.timestamp)
          ]),
          { id: 'tbl-audit', title: 'Audit Trail', toolbar: true }
        )}
        ${pagination(page, data.total || 0, 20, renderAuditLogs)}
      </div>
    `;
  } catch (err) {
    console.error('Audit logs error:', err);
    toast('Failed to load audit logs', 'error');
  }
}

async function clearAuditLogs() {
  if (!(await zyConfirm('Are you sure you want to clear ALL audit logs? This action cannot be undone.', { title: 'Clear Audit Logs', confirmLabel: 'Clear All', danger: true }))) return;
  try {
    const res = await apiFetch('/api/audit-logs/clear', { method: 'POST' });
    if (res && res.success) {
      toast('Audit logs cleared successfully', 'success');
      renderAuditLogs(1);
    } else {
      toast(res?.error || 'Failed to clear audit logs', 'error');
    }
  } catch (err) {
    toast(err.message || 'Error clearing logs', 'error');
  }
}

// ─── LOGIN ACTIVITY (Admin-only) ────────────────────────────────────
let laPage = 1, laPerPage = 25;
async function renderLoginActivity() {
  const c = document.getElementById('page-content');
  c.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Login Activity</div><div class="page-subtitle">Every login attempt — account, role, IP address, and time</div></div>
      <div class="page-actions">
        <button class="btn btn-outline btn-sm text-danger" onclick="clearLoginActivity()"><i class="fas fa-trash-can"></i> Clear Login Logs</button>
      </div>
    </div>
    ${renderSecurityTabs('login-activity')}
    <div class="card">
      <div class="filters-bar" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <input id="la-search" placeholder="Search username or IP…" onkeyup="if(event.key==='Enter'){laPage=1;loadLoginActivity();}">
        <select id="la-result" onchange="laPage=1;loadLoginActivity()">
          <option value="">All Results</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="blocked">Blocked IP</option>
          <option value="suspended">Suspended Account</option>
        </select>
        <button class="btn btn-outline btn-sm" onclick="laPage=1;loadLoginActivity()"><i class="fas fa-search"></i> Search</button>
      </div>
      <div id="la-wrap" style="margin-top:14px;"></div>
    </div>
  `;
  loadLoginActivity();
}

async function loadLoginActivity() {
  const wrap = document.getElementById('la-wrap');
  const search = document.getElementById('la-search')?.value || '';
  const result = document.getElementById('la-result')?.value || '';
  const params = new URLSearchParams();
  params.append('page', laPage);
  params.append('limit', laPerPage);
  if (search) params.append('search', search);
  if (result) params.append('result', result);

  const data = await apiFetch(`/api/login-activity?${params.toString()}`);
  const rows = data?.data || [];
  const total = data?.total || 0;

  const resultBadge = (r) => {
    if (r === 'success') return badge('Success', 'green');
    if (r === 'failed') return badge('Failed', 'red');
    if (r === 'blocked') return badge('Blocked IP', 'red');
    if (r === 'suspended') return badge('Suspended', 'yellow');
    return badge(r || '—', 'blue');
  };

  wrap.innerHTML = buildTable(
    ['Account', 'Role', 'IP Address', 'Result', 'Time', 'Action'],
    rows.map(a => [
      `<strong>${a.username || '—'}</strong>`,
      badge(a.role || '—', 'purple'),
      `<span class="monospace">${a.ip || '—'}</span>`,
      resultBadge(a.result),
      fmtShort(a.timestamp),
      `<button class="btn btn-danger btn-sm" onclick="quickBlockIp('${a.ip}')" title="Block this IP"><i class="fas fa-ban"></i> Block</button>`
    ])
  ) + `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
      <span style="font-size:13px;color:var(--text-muted);">Showing ${total === 0 ? 0 : Math.min((laPage-1)*laPerPage+1,total)}–${Math.min(laPage*laPerPage,total)} of ${total}</span>
      ${pagination(laPage, total, laPerPage, (p) => { laPage = p; loadLoginActivity(); })}
    </div>
  `;
}

async function quickBlockIp(ip) {
  if (!ip || ip === 'unknown') { toast('No IP address to block', 'error'); return; }
  if (!(await zyConfirm(`Block IP ${ip}? Anyone logging in from this address will be denied.`, { title: 'Block IP Address', confirmLabel: 'Block IP', danger: true }))) return;
  const result = await apiFetch('/api/firewall/block-ip', {
    method: 'POST',
    body: JSON.stringify({ ip, reason: 'Blocked from Login Activity' })
  });
  if (!result) return;
  toast(`✅ ${ip} blocked`, 'success');
  loadLoginActivity();
}

async function clearLoginActivity() {
  if (!(await zyConfirm('Are you sure you want to clear ALL login activity logs? This action cannot be undone.', { title: 'Clear Login Activity', confirmLabel: 'Clear All', danger: true }))) return;
  try {
    const res = await apiFetch('/api/login-activity/clear', { method: 'POST' });
    if (res && res.success) {
      toast('Login activity cleared successfully', 'success');
      loadLoginActivity();
    } else {
      toast(res?.error || 'Failed to clear login activity', 'error');
    }
  } catch (err) {
    toast(err.message || 'Error clearing login activity', 'error');
  }
}

// ─── BUSINESS REPORTS ──────────────────────────────────────────────
let _lastReportData = null;
async function renderBusinessReports(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  window._zyOwnerReportWorkspace = ws;
  const isWnWs = ws === 'whitenoise';
  const today = new Date().toISOString().split('T')[0];
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().split('T')[0];
  const c = document.getElementById('page-content');
  c.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">${isWnWs ? 'Whitenoise Business Reports' : 'Business Reports'}</div><div class="page-subtitle">${isWnWs ? 'Download a Whitenoise Monthly {W} summary for any date range' : 'Download a Main API summary for any date range'}</div></div>
    </div>
    ${renderOwnerHubTabs('analytics', isWnWs ? 'wn-business-reports' : 'business-reports', ws)}
    <div class="card" style="margin-bottom:16px;">
      <div class="filters-bar" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <label class="fs-12 text-muted">From</label>
        <input type="date" id="br-from" value="${monthAgo}">
        <label class="fs-12 text-muted">To</label>
        <input type="date" id="br-to" value="${today}">
        <button class="btn btn-primary btn-sm" onclick="generateBusinessReport()"><i class="fas fa-chart-column"></i> Generate Report</button>
      </div>
    </div>
    <div id="br-output"></div>
  `;
  generateBusinessReport();
}

async function generateBusinessReport() {
  const ws = window._zyOwnerReportWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const dateFrom = document.getElementById('br-from')?.value || '';
  const dateTo = document.getElementById('br-to')?.value || '';
  const output = document.getElementById('br-output');
  output.innerHTML = `<div class="flex-center" style="padding:30px;"><div class="spinner"></div></div>`;

  const params = new URLSearchParams();
  params.append('workspace', ws);
  if (dateFrom) params.append('date_from', dateFrom);
  if (dateTo) params.append('date_to', dateTo);
  const data = await apiFetch(`/api/reports/business?${params.toString()}`);
  if (!data) { output.innerHTML = ''; return; }
  // guard against a partial/empty response so the page still renders
  data.total_revenue = Number(data.total_revenue) || 0;
  data.total_sms = data.total_sms ?? 0;
  data.delivered = data.delivered ?? 0;
  data.failed = data.failed ?? 0;
  data.success_rate = data.success_rate ?? 0;
  data.top_agents = (data.top_agents || []).map(a => ({ ...a, revenue: Number(a.revenue) || 0 }));
  data.top_numbers = data.top_numbers || [];
  data.daily_breakdown = data.daily_breakdown || [];
  _lastReportData = data;

  output.innerHTML = `
    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:20px;">
      ${statCard('Total SMS', 'fas fa-comment-sms', data.total_sms, 'blue', `${data.date_from} → ${data.date_to}`)}
      ${statCard('Delivered', 'fas fa-circle-check', data.delivered, 'green', data.success_rate + '% success rate')}
      ${statCard('Failed', 'fas fa-circle-xmark', data.failed, 'red', '')}
      ${statCard('Revenue', 'fas fa-dollar-sign', '$' + zyFmtMoney(data.total_revenue, 2), 'yellow', '')}
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-header"><div class="card-title">Top Agents by Revenue</div></div>
        ${buildTable(['Agent', 'SMS Count', 'Revenue'],
          data.top_agents.length ? data.top_agents.map(a => [a.agent, a.sms_count, `$${zyFmtMoney(a.revenue, 2)}`]) : [])}
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">Top Numbers by SMS Count</div></div>
        ${buildTable(['Number', 'SMS Count'],
          data.top_numbers.length ? data.top_numbers.map(n => [`<span class="monospace">${n.number}</span>`, n.sms_count]) : [])}
      </div>
    </div>
    <div class="form-actions" style="margin-top:16px;">
      <button class="btn btn-outline" onclick="downloadReportCsv()"><i class="fas fa-file-csv"></i> Download CSV</button>
      <button class="btn btn-primary" onclick="downloadReportPdf()"><i class="fas fa-file-pdf"></i> Download PDF</button>
    </div>
  `;
}

function downloadReportCsv() {
  const d = _lastReportData;
  if (!d) return;
  let csv = `HUMAX SMS Business Report,${d.date_from} to ${d.date_to}\n\n`;
  csv += `Total SMS,${d.total_sms}\nDelivered,${d.delivered}\nFailed,${d.failed}\nSuccess Rate,${d.success_rate}%\nTotal Revenue,$${zyFmtMoney(d.total_revenue, 2)}\n\n`;
  csv += `Top Agents\nAgent,SMS Count,Revenue\n`;
  d.top_agents.forEach(a => csv += `${a.agent},${a.sms_count},$${zyFmtMoney(a.revenue, 2)}\n`);
  csv += `\nTop Numbers\nNumber,SMS Count\n`;
  d.top_numbers.forEach(n => csv += `${n.number},${n.sms_count}\n`);

  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const sitePrefix = ((window.__BRAND_SETTINGS__?.site_name) || 'humax_sms').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'humax_sms';
  a.href = url; a.download = `${sitePrefix}_report_${d.date_from}_to_${d.date_to}.csv`; a.click();
  URL.revokeObjectURL(url);
  toast('CSV downloaded', 'success');
}

function downloadReportPdf() {
  const d = _lastReportData;
  if (!d) return;
  const html = `
    <html><head><title>Business Report</title>
    <style>
      body{font-family:'Segoe UI',Arial,sans-serif;padding:40px;color:#222;max-width:800px;margin:0 auto;}
      h1{font-size:24px;border-bottom:3px solid #1e293b;padding-bottom:14px;}
      .stats{display:flex;gap:16px;margin:20px 0;flex-wrap:wrap;}
      .stat-box{flex:1;min-width:140px;background:#f5f6fa;border-radius:8px;padding:14px;}
      .stat-box .label{font-size:11px;color:#888;text-transform:uppercase;}
      .stat-box .value{font-size:20px;font-weight:800;margin-top:4px;}
      table{width:100%;border-collapse:collapse;margin:16px 0 30px;}
      th{background:#f5f6fa;text-align:left;padding:8px 10px;font-size:12px;text-transform:uppercase;color:#666;}
      td{padding:8px 10px;border-bottom:1px solid #eee;font-size:13px;}
      .footer{margin-top:30px;font-size:11px;color:#999;text-align:center;}
    </style></head>
    <body>
      <h1>HUMAX SMS — Business Report</h1>
      <p style="color:#666;">${escapeHtml(d.date_from)} → ${escapeHtml(d.date_to)}</p>
      <div class="stats">
        <div class="stat-box"><div class="label">Total SMS</div><div class="value">${Number(d.total_sms) || 0}</div></div>
        <div class="stat-box"><div class="label">Delivered</div><div class="value">${Number(d.delivered) || 0}</div></div>
        <div class="stat-box"><div class="label">Success Rate</div><div class="value">${Number(d.success_rate) || 0}%</div></div>
        <div class="stat-box"><div class="label">Revenue</div><div class="value">$${zyFmtMoney(Number(d.total_revenue || 0), 2)}</div></div>
      </div>
      <h3>Top Agents by Revenue</h3>
      <table><tr><th>Agent</th><th>SMS Count</th><th>Revenue</th></tr>
        ${d.top_agents.map(a => `<tr><td>${escapeHtml(a.agent)}</td><td>${Number(a.sms_count) || 0}</td><td>$${zyFmtMoney(Number(a.revenue || 0), 2)}</td></tr>`).join('') || '<tr><td colspan="3">No data</td></tr>'}
      </table>
      <h3>Top Numbers by SMS Count</h3>
      <table><tr><th>Number</th><th>SMS Count</th></tr>
        ${d.top_numbers.map(n => `<tr><td>${escapeHtml(n.number)}</td><td>${Number(n.sms_count) || 0}</td></tr>`).join('') || '<tr><td colspan="2">No data</td></tr>'}
      </table>
      <div class="footer">Generated by HUMAX SMS Panel on ${new Date().toISOString().split('T')[0]}</div>
    </body></html>
  `;
  if (typeof zyPrintHtml === 'function') { zyPrintHtml(html); return; }
  window.print();
}

// ─── PERMISSIONS ──────────────────────────────────────────────────
// ─── PERMISSIONS ──────────────────────────────────────────────────
async function renderPermissions() {
  const c = document.getElementById('page-content');
  try {
    const livePerms = await apiFetch('/api/permissions') || {};
    const roles = ['Admin', 'Agent', 'Client'];
    const modules = ['Numbers', 'SMS', 'Users', 'Finance', 'Settings', 'Security'];

    const getPerm = (r, m) => {
      if (livePerms[r] && livePerms[r][m] !== undefined) return livePerms[r][m];
      if (r === 'Admin') return 1;
      if (r === 'Agent') return ['Numbers', 'SMS', 'Users', 'Finance'].includes(m) ? 1 : 0;
      if (r === 'Client') return ['Numbers', 'SMS', 'Finance'].includes(m) ? 1 : 0;
      return 0;
    };

    const rows = roles.map(r => `<tr>
      <td>${roleBadge(r)}</td>
      ${modules.map(m => `<td>
        <input type="checkbox" id="perm-${r}-${m}" ${getPerm(r, m) ? 'checked' : ''} ${r === 'Admin' && m === 'Security' ? 'disabled' : ''}>
      </td>`).join('')}
    </tr>`).join('');

    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Permissions</div><div class="page-subtitle">Role-based access control (RBAC) matrix</div></div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" onclick="savePermissions()">
            <i class="fas fa-save"></i> Save All Permissions
          </button>
        </div>
      </div>
      ${renderSecurityTabs('permissions')}
      <div class="card">
        <div class="table-wrap"><table>
          <thead><tr><th>Role</th>${modules.map(m => `<th>${m}</th>`).join('')}</tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </div>
    `;
  } catch (err) {
    console.error('Render permissions error:', err);
    toast('Failed to load permissions', 'error');
  }
}

async function savePermissions() {
  const roles = ['Owner', 'Admin', 'Agent', 'Client'];
  const modules = ['Numbers', 'SMS', 'Users', 'Finance', 'Settings', 'Security'];
  const updated = {
    Owner: { Numbers: 1, SMS: 1, Users: 1, Finance: 1, Settings: 1, Security: 1 }
  };

  roles.filter(r => r !== 'Owner').forEach(r => {
    updated[r] = {};
    modules.forEach(m => {
      const el = document.getElementById(`perm-${r}-${m}`);
      updated[r][m] = el ? (el.checked ? 1 : 0) : (r === 'Admin' ? 1 : 0);
    });
  });

  try {
    const res = await apiFetch('/api/permissions', {
      method: 'POST',
      body: JSON.stringify(updated)
    });
    if (res && res.success) {
      toast('Permissions updated and saved successfully!', 'success');
      renderPermissions();
    } else {
      toast(res?.error || 'Failed to save permissions', 'error');
    }
  } catch (err) {
    toast(err.message || 'Error saving permissions', 'error');
  }
}

// ════════════════════════════════════════════════════════════════════
//  REMAINING PAGES — Placeholder functions (will work with real API)
// ════════════════════════════════════════════════════════════════════

// ─── ANNOUNCEMENTS ────────────────────────────────────────────────
async function renderAnnouncements() {
  try {
    const result = await apiFetch('/api/announcements?role=Admin');
    const data = result?.data || [];

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">News &amp; Announcements</div><div class="page-subtitle">Sent to everyone — Owner, Agents and Clients</div></div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" onclick="openNewAnnouncementModal()">
            <i class="fas fa-bullhorn"></i> New Broadcast
          </button>
          <button class="btn btn-outline btn-sm text-danger" onclick="clearAllAnnouncements()">
            <i class="fas fa-trash-can"></i> Clear All Announcements
          </button>
        </div>
      </div>
      ${renderOwnerHubTabs('comm', 'announcements')}
      ${data.length > 0 ? data.map(a => `
        <div class="card" style="margin-bottom:14px;border-left:3px solid var(--${a.type === 'warning' ? 'yellow-light' : a.type === 'success' ? 'green-light' : 'accent'});">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:10px;">
              ${badge(a.type || 'info', a.type === 'warning' ? 'yellow' : a.type === 'success' ? 'green' : 'blue')}
              <strong>${a.title || '—'}</strong>
              ${badge(a.target?.scope === 'agent' ? `Agent #${a.target.agent_id}` : a.target?.scope === 'client' ? 'Clients Only' : 'Everyone', 'purple')}
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="text-muted fs-12">${fmtShort(a.created)}</span>
              <button class="btn-icon" onclick="deleteAnnouncement(${a.id})" title="Delete"><i class="fas fa-trash" style="color:var(--red-light);"></i></button>
            </div>
          </div>
          <p class="text-secondary">${a.body || ''}</p>
        </div>
      `).join('') : `
        <div class="empty-state"><i class="fas fa-inbox"></i><p>No announcements yet</p></div>
      `}
    `;
  } catch (err) {
    console.error('Announcements error:', err);
    toast('Failed to load announcements', 'error');
  }
}

async function deleteAnnouncement(id) {
  if (!(await zyConfirm('Delete this announcement?', { title: 'Delete Announcement', confirmLabel: 'Delete', danger: true }))) return;
  await apiFetch(`/api/announcements/${id}`, { method: 'DELETE' });
  toast('Announcement deleted', 'warning');
  renderAnnouncements();
}

async function clearAllAnnouncements() {
  if (!(await zyConfirm('Are you sure you want to clear ALL announcements? This will remove all broadcast messages.', { title: 'Clear All Announcements', confirmLabel: 'Clear All', danger: true }))) return;
  try {
    const res = await apiFetch('/api/announcements/clear', { method: 'POST' });
    if (res && res.success) {
      toast('All announcements cleared successfully', 'success');
      renderAnnouncements();
    } else {
      toast(res?.error || 'Failed to clear announcements', 'error');
    }
  } catch (err) {
    toast(err.message || 'Error clearing announcements', 'error');
  }
}

function openNewAnnouncementModal() {
  openModal('System Broadcast & Announcement (Owner)', `
    <form id="new-announcement-form" onsubmit="submitAnnouncement(event)">
      <div class="form-group"><label class="form-label">Broadcast Target Audience *</label>
        <select id="ann-target">
          <option value="all">Entire System (Owner, Agents &amp; Clients)</option>
          <option value="agent">Agents Only</option>
          <option value="client">Clients Only</option>
        </select>
      </div>
      <div class="form-group"><label class="form-label">Announcement Title *</label><input id="ann-title" placeholder="e.g. Important System Update / Maintenance Notice" required></div>
      <div class="form-group"><label class="form-label">Broadcast Message Content *</label><textarea id="ann-body" rows="4" placeholder="Type your broadcast message to be shown across the system..." required></textarea></div>
      <div class="form-group"><label class="form-label">Display Style / Type</label>
        <select id="ann-type">
          <option value="info">Information (Blue)</option>
          <option value="success">Success / Important (Green)</option>
          <option value="warning">System Warning / Urgent (Amber)</option>
        </select>
      </div>
      <div class="form-group" style="display:flex;align-items:center;gap:10px;margin-top:12px;background:var(--bg-card);padding:10px 12px;border-radius:6px;border:1px solid var(--border);">
        <input type="checkbox" id="ann-popup" checked style="width:18px;height:18px;cursor:pointer;">
        <label for="ann-popup" style="margin:0;cursor:pointer;font-weight:600;font-size:13px;color:var(--text);">
          Pop-up on screen when users open their panel
        </label>
      </div>
      <div class="form-actions" style="margin-top:16px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="ann-submit-btn"><i class="fas fa-bullhorn"></i> Send Broadcast</button>
      </div>
    </form>
  `);
}

async function submitAnnouncement(event) {
  event.preventDefault();

  try {
    const title = document.getElementById('ann-title').value.trim();
    const body = document.getElementById('ann-body').value.trim();
    const type = document.getElementById('ann-type').value;
    const target_role = document.getElementById('ann-target').value;
    const is_popup = document.getElementById('ann-popup').checked;

    if (!title || !body) {
      toast('Title and body are required', 'error');
      return;
    }

    const btn = document.getElementById('ann-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Broadcasting...';
    }

    const result = await apiFetch('/api/announcements', {
      method: 'POST',
      body: JSON.stringify({
        title,
        body,
        type,
        target_role,
        is_popup,
        sender_role: 'Owner',
        sender_name: 'HUMAX#SMS'
      })
    });

    if (result && result.id) {
      closeModal();
      toast('System broadcast published successfully!', 'success');
      renderAnnouncements();
    } else {
      toast(result?.error || 'Failed to post broadcast', 'error');
    }
  } catch (err) {
    console.error('Submit announcement error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('ann-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-bullhorn"></i> Send Broadcast';
    }
  }
}

// ─── SUPPORT TICKETS ──────────────────────────────────────────────
async function renderSupportTickets() {
  try {
    const data = await apiFetch('/api/support-tickets') || [];

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Support Tickets</div><div class="page-subtitle">${data.filter(t => t.status !== 'closed').length} open</div></div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" onclick="toast('New ticket', 'info')"><i class="fas fa-plus"></i> New Ticket</button>
        </div>
      </div>
      ${renderOwnerHubTabs('comm', 'support-tickets')}
      <div class="card">
        ${buildTable(
          ['#', 'User', 'Subject', 'Priority', 'Status', 'Date', 'Actions'],
          data.map(t => [
            t.id || '—',
            t.user || '—',
            t.subject || '—',
            badge(t.priority || 'Medium', t.priority === 'High' ? 'red' : t.priority === 'Medium' ? 'yellow' : 'blue'),
            statusBadge(t.status),
            t.date || '—',
            `<button class="btn btn-outline btn-sm" onclick="toast('Ticket opened', 'info')"><i class="fas fa-eye"></i> View</button>`
          ])
        )}
      </div>
    `;
  } catch (err) {
    console.error('Support tickets error:', err);
    toast('Failed to load support tickets', 'error');
  }
}

// ─── MY PROFILE ───────────────────────────────────────────────────
function renderMyProfile(tab = 'details') {
  if (window.HumexProfile && typeof window.HumexProfile.render === 'function') {
    window.HumexProfile.render('page-content', tab || 'details');
  }
}

// ─── MY PAYOUTS ───────────────────────────────────────────────────
async function renderMyPayouts(opts = {}) {
  const c = document.getElementById('page-content');
  c.innerHTML = `<div class="empty-state"><div class="spinner"></div></div>`;
  try {
    const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
    const isWnWs = ws === 'whitenoise';
    const data = await apiFetch(`/api/payout-requests?workspace=${encodeURIComponent(ws)}`);
    const requests = data?.data || [];

    const paid = requests.filter(r => r.status === 'paid' || r.status === 'approved');
    const pending = requests.filter(r => r.status === 'pending');
    const totalPaid = paid.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
    const totalPending = pending.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
    const thisMonth = new Date().toISOString().slice(0, 7);
    const thisMonthPaid = paid.filter(r => (r.timestamp || '').slice(0, 7) === thisMonth)
                              .reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);

    const sorted = [...requests].sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));

    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">${isWnWs ? 'Whitenoise Payouts Overview' : 'Payouts Overview'}</div><div class="page-subtitle">${isWnWs ? 'Monthly (30/5) {W} Whitenoise payout activity' : 'Main API Weekly (7/3) payout activity'}</div></div>
      </div>
      <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);">
        ${statCard('Total Paid Out', 'fas fa-coins', '$' + zyFmtMoney(totalPaid, 2), 'blue', 'All time')}
        ${statCard('This Month', 'fas fa-calendar', '$' + zyFmtMoney(thisMonthPaid, 2), 'green', 'Paid so far this month')}
        ${statCard('Pending', 'fas fa-clock', '$' + zyFmtMoney(totalPending, 2), 'yellow', `${pending.length} request(s) awaiting`)}
      </div>
      <div class="card">
        ${sorted.length ? buildTable(
          ['#', 'To', 'Amount', 'Method', 'Status', 'Date'],
          sorted.map(r => [
            r.id || '—',
            r.user || r.username || '—',
            `$${zyFmtMoney((parseFloat(r.amount) || 0), 2)}`,
            r.method || '—',
            statusBadge(r.status),
            fmtShort(r.timestamp)
          ])
        ) : `<div class="empty-state"><i class="fas fa-receipt"></i><p>No payout requests yet</p></div>`}
      </div>
    `;
  } catch (err) {
    console.error('Payouts overview error:', err);
    toast('Failed to load payouts data', 'error');
  }
}

// ─── FIREWALL DASHBOARD ───────────────────────────────────────────
async function renderFirewallDashboard() {
  try {
    const [stats, events] = await Promise.all([
      apiFetch('/api/firewall/stats'),
      apiFetch('/api/firewall/events?limit=5')
    ]);

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Firewall & Security Control</div><div class="page-subtitle">Security overview and intrusion defense</div></div>
      </div>
      ${renderSecurityTabs('firewall')}
      <div class="stats-grid">
        ${statCard('Blocked IPs', 'fas fa-ban', stats?.total_blocked || 0, 'red', 'Active blocks')}
        ${statCard('Events (24h)', 'fas fa-bolt', stats?.events_24h || 0, 'yellow', 'Today')}
        ${statCard('Threat Level', 'fas fa-shield-halved', stats?.threat_level || '—', 'blue', 'Current')}
        ${statCard('Scanner Agents', 'fas fa-robot', stats?.scanner_agents || 0, 'purple', 'Detected')}
      </div>
      <div class="charts-grid">
        <div class="card">
          <div class="card-header"><div class="card-title">24h Firewall Events</div></div>
          <div class="chart-container"><canvas id="fw-chart"></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Recent Events</div></div>
          ${buildTable(['IP', 'Event', 'Reason', 'Time'],
            (events?.data || []).slice(0, 5).map(e => [
              e.ip || '—',
              badge(e.event || '—', e.event === 'Blocked' ? 'red' : e.event === 'Allowed' ? 'green' : 'yellow'),
              e.reason || '—',
              fmtShort(e.timestamp)
            ])
          )}
        </div>
      </div>
    `;

    try {
      const ctx = document.getElementById('fw-chart');
      const hourlyData = stats?.hourly_events || Array.from({ length: 24 }, () => 0);
      if (ctx && typeof Chart !== 'undefined') {
        new Chart(ctx, {
          type: 'bar',
          data: {
            labels: Array.from({ length: 24 }, (_, i) => `${i}:00`),
            datasets: [{
              data: hourlyData,
              label: 'Events',
              backgroundColor: 'rgba(218,54,51,0.5)',
              borderColor: '#f85149',
              borderWidth: 1,
              borderRadius: 3
            }]
          },
          options: chartOpts()
        });
      }
    } catch (err) {
      console.warn('Chart render error:', err);
    }
  } catch (err) {
    console.error('Firewall dashboard error:', err);
    toast('Failed to load firewall dashboard', 'error');
  }
}

// ─── BLOCKED IPs ──────────────────────────────────────────────────
async function renderBlockedIps() {
  try {
    const data = await apiFetch('/api/firewall/blocked-ips') || [];

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Blocked IP Addresses</div><div class="page-subtitle">${data.length} active IP blocks in firewall</div></div>
        <div class="page-actions">
          <button class="btn btn-danger btn-sm" onclick="openBlockIpModal()"><i class="fas fa-ban"></i> Block IP</button>
        </div>
      </div>
      ${renderSecurityTabs('blocked-ips')}
      <div class="card">
        ${buildTable(
          ['#', 'IP Address', 'Reason', 'Blocked At', 'Expires', 'Actions'],
          data.map(b => [
            b.id || '—',
            `<span class="monospace">${b.ip || '—'}</span>`,
            badge(b.reason || '—', b.reason === 'DDoS' || b.reason === 'Brute Force' ? 'red' : 'yellow'),
            fmtShort(b.blocked_at),
            b.expires === 'Permanent' ? badge('Permanent', 'red') : fmtShort(b.expires),
            `<button class="btn btn-success btn-sm" onclick="unblockIp(${b.id})"><i class="fas fa-unlock"></i> Unblock</button>`
          ])
        )}
      </div>
    `;
  } catch (err) {
    console.error('Blocked IPs error:', err);
    toast('Failed to load blocked IPs', 'error');
  }
}

function openBlockIpModal() {
  openModal('Block IP Address', `
    <form id="block-ip-form" onsubmit="doBlockIp(event)">
      <div class="form-group"><label class="form-label">IP Address *</label>
        <input id="block-ip" placeholder="192.168.1.1 or 192.168.1.0/24" required></div>
      <div class="form-group"><label class="form-label">Reason</label>
        <select id="block-reason">
          <option>DDoS</option>
          <option>Brute Force</option>
          <option>Spam</option>
          <option>Port Scan</option>
          <option>Manual</option>
        </select></div>
      <div class="form-group"><label class="form-label">Duration</label>
        <select id="block-duration">
          <option value="Permanent">Permanent</option>
          <option value="24h">24 hours</option>
          <option value="7d">7 days</option>
          <option value="30d">30 days</option>
        </select></div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-danger" id="block-submit-btn"><i class="fas fa-ban"></i> Block</button>
      </div>
    </form>
  `);
}

async function doBlockIp(event) {
  event.preventDefault();

  try {
    const ip = document.getElementById('block-ip').value.trim();
    const reason = document.getElementById('block-reason').value;
    const duration = document.getElementById('block-duration').value;

    if (!ip) {
      toast('IP address is required', 'error');
      return;
    }

    const btn = document.getElementById('block-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Blocking...';
    }

    const result = await apiFetch('/api/firewall/block-ip', {
      method: 'POST',
      body: JSON.stringify({ ip, reason, expires: duration })
    });

    if (result && result.success) {
      closeModal();
      toast(`${ip} blocked successfully`, 'warning');
      renderBlockedIps();
    } else {
      toast(result?.error || 'Failed to block IP', 'error');
    }
  } catch (err) {
    console.error('Block IP error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('block-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-ban"></i> Block';
    }
  }
}

async function unblockIp(id) {
  if (!(await zyConfirm('Unblock this IP?', { title: 'Unblock IP', confirmLabel: 'Unblock' }))) return;

  try {
    await apiFetch(`/api/firewall/blocked-ips/${id}`, { method: 'DELETE' });
    toast('IP unblocked', 'success');
    renderBlockedIps();
  } catch (err) {
    console.error('Unblock IP error:', err);
    toast('Failed to unblock IP', 'error');
  }
}

// ─── FIREWALL EVENTS ──────────────────────────────────────────────
async function renderFirewallEvents(page = 1) {
  try {
    const data = await apiFetch(`/api/firewall/events?page=${page}&limit=20`);
    if (!data) return;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Firewall Events</div><div class="page-subtitle">Security log</div></div>
      </div>
      ${renderSecurityTabs('firewall-events')}
      <div class="card">
        ${buildTable(
          ['#', 'IP Address', 'Event', 'Reason', 'Threat', 'Timestamp'],
          (data.data || []).map(e => [
            e.id || '—',
            `<span class="monospace">${e.ip || '—'}</span>`,
            badge(e.event || '—', e.event === 'Blocked' ? 'red' : e.event === 'Allowed' ? 'green' : 'yellow'),
            e.reason || '—',
            `<span class="threat-${(e.threat || 'low').toLowerCase()}">${e.threat || 'Low'}</span>`,
            fmtShort(e.timestamp)
          ])
        )}
        ${pagination(page, data.total || 0, 20, renderFirewallEvents)}
      </div>
    `;
  } catch (err) {
    console.error('Firewall events error:', err);
    toast('Failed to load firewall events', 'error');
  }
}

// ─── RATE LIMITS ──────────────────────────────────────────────────
let _rateLimitKeys = [];
async function renderRateLimits() {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  try {
    const res = await apiFetch('/api/rate-limits') || {};
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    const policies = (res && typeof res.policies === 'object' && !Array.isArray(res.policies))
      ? res.policies
      : (res && typeof res === 'object' && !Array.isArray(res) && !('data' in res) ? res : {});
    const entries = Object.entries(policies).filter(([, val]) => val && typeof val === 'object');
    _rateLimitKeys = entries.map(([k]) => k);

    const c = document.getElementById('page-content');
    if (!c) return;
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Rate Limits</div><div class="page-subtitle">DDoS protection configuration</div></div>
        <div class="page-actions">
          <button type="button" id="rl-save-btn" class="btn btn-primary btn-sm" onclick="saveRateLimits()"><i class="fas fa-save"></i> Save All</button>
        </div>
      </div>
      ${renderSecurityTabs('ratelimits')}
      ${entries.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;">
        ${entries.map(([key, val]) => `
          <div class="card" data-rl-key="${escapeHtml(key)}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <div>
                <div class="fw-600">${escapeHtml(val.label || key.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()))}</div>
                ${val.description ? `<div class="fs-11 text-muted">${escapeHtml(val.description)}</div>` : ''}
              </div>
              <input type="checkbox" ${val.enabled !== false ? 'checked' : ''} id="rl-${escapeHtml(key)}-enabled">
            </div>
            <div class="form-group"><label class="form-label">Max Requests</label>
              <input type="number" min="1" id="rl-${escapeHtml(key)}-limit" value="${Number(val.limit) || 100}"></div>
            <div class="form-group"><label class="form-label">Window (seconds)</label>
              <input type="number" min="1" id="rl-${escapeHtml(key)}-window" value="${Number(val.window) || 60}"></div>
          </div>
        `).join('')}
      </div>` : `<div class="card"><div class="empty-state"><i class="fas fa-shield-halved"></i><p>No rate limit buckets configured.</p></div></div>`}
    `;
  } catch (err) {
    console.error('Rate limits error:', err);
    toast('Failed to load rate limits', 'error');
  }
}

async function saveRateLimits() {
  const btn = document.getElementById('rl-save-btn');
  const policies = {};
  (_rateLimitKeys || []).forEach(key => {
    const enEl = document.getElementById(`rl-${key}-enabled`);
    const limEl = document.getElementById(`rl-${key}-limit`);
    const winEl = document.getElementById(`rl-${key}-window`);
    if (!enEl && !limEl && !winEl) return;
    policies[key] = {
      enabled: enEl ? Boolean(enEl.checked) : true,
      limit: Math.max(1, Number(limEl?.value || 100) || 100),
      window: Math.max(1, Number(winEl?.value || 60) || 60)
    };
  });
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Saving...';
  }
  try {
    const res = await apiFetch('/api/rate-limits', {
      method: 'PUT',
      body: JSON.stringify({ policies })
    });
    if (res && res.success) {
      toast('Rate limits saved', 'success');
      await renderRateLimits();
    } else {
      toast((res && res.error) || 'Failed to save rate limits', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to save rate limits', 'error');
  } finally {
    const liveBtn = document.getElementById('rl-save-btn');
    if (liveBtn) {
      liveBtn.disabled = false;
      liveBtn.innerHTML = '<i class="fas fa-save"></i> Save All';
    }
  }
}

// ─── GENERAL SETTINGS & UNIFIED ROLE THEME STUDIO ─────────────────
let _gsSelectedDefaultThemeKey = 'cobalt_emerald';
let _gsEditingThemeKey = '';

function gsBuildFontOptionsHtml(curFont) {
  const fontOptions = [
    { key: 'system', name: 'System Default (Native OS)' },
    { key: 'inter', name: 'Inter (Clean & Modern)' },
    { key: 'poppins', name: 'Poppins (Geometric & Friendly)' },
    { key: 'roboto', name: 'Roboto (Google Standard)' },
    { key: 'outfit', name: 'Outfit (Trendy & High-Tech)' },
    { key: 'montserrat', name: 'Montserrat (Bold & Modern)' },
    { key: 'opensans', name: 'Open Sans (Neutral & Legible)' },
    { key: 'jakarta', name: 'Plus Jakarta Sans (Premium UI)' },
    { key: 'monospace', name: 'Monospace (Terminal / Tech)' }
  ];
  return fontOptions.map(f => `<option value="${f.key}" ${curFont === f.key ? 'selected' : ''}>${f.name}</option>`).join('');
}

async function renderGeneralSettings() {
  try {
    const data = await apiFetch('/api/settings') || {};
    const curLogo = data.logo_url || '/static/img/humex-sms-logo.png';
    const curSiteName = data.site_name || 'HUMAX SMS';
    const curTagline = data.tagline || 'Wholesale SMS Termination Gateway';
    const curFooter = data.footer_text || `© ${new Date().getFullYear()} ${curSiteName}. All rights reserved.`;

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title"><i class="fas fa-gear" style="margin-right:8px;color:var(--theme-btn-primary,#2563eb);"></i> General Settings</div>
          <div class="page-subtitle">Configure brand identity, logo, timezone, currency defaults, maintenance mode &amp; system log cleanup</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" onclick="saveSettings()"><i class="fas fa-save"></i> Save General Settings</button>
        </div>
      </div>

      <div class="settings-two-col">
        <div style="display:flex; flex-direction:column; gap:20px; width:100%;">
          <div class="card">
            <div class="card-header" style="border-bottom:1px solid #eef2f6;padding-bottom:12px;margin-bottom:16px;">
              <div class="card-title"><i class="fas fa-building" style="color:var(--theme-btn-primary,#2563eb);margin-right:6px;"></i> Brand &amp; Logo Settings</div>
            </div>

            <div class="form-group">
              <label class="form-label" style="font-weight:600;">Panel / Site Name</label>
              <input type="text" value="${escapeHtml(curSiteName)}" id="s-site-name" placeholder="e.g. HUMAX SMS" style="font-size:15px;font-weight:600;">
              <div class="text-muted fs-12" style="margin-top:4px;">Displayed in header logo, login screen, and browser tab title across all panels.</div>
            </div>

            <div class="form-group">
              <label class="form-label" style="font-weight:600;">Tagline / Subtitle</label>
              <input type="text" value="${escapeHtml(curTagline)}" id="s-tagline" placeholder="e.g. Wholesale SMS Termination Gateway">
            </div>

            <div class="form-group">
              <label class="form-label" style="font-weight:600;">Brand Logo &amp; Icon</label>
              <div style="background:#f8fafc;padding:16px;border-radius:12px;border:1.5px dashed #cbd5e1;display:flex;flex-direction:column;gap:12px;">
                <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
                  <div style="width:80px;height:80px;background:#fff;border-radius:12px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.08);padding:8px;position:relative;border:1px solid #e2e8f0;flex-shrink:0;">
                    <img id="logo-preview-img" src="${escapeHtml(curLogo)}" alt="Logo Preview" style="max-height:100%;max-width:100%;object-fit:contain;">
                  </div>
                  <div style="flex:1;min-width:0;width:100%;">
                    <div style="font-size:13.5px;font-weight:700;color:#0f172a;margin-bottom:4px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span>Upload Picture Directly to Project</span>
                      <span class="badge" style="font-size:10px;padding:2px 8px;background:var(--theme-btn-primary,#2563eb);color:#fff;"><i class="fas fa-database"></i> Permanent Storage</span>
                    </div>
                    <div style="font-size:11.5px;color:#64748b;margin-bottom:8px;line-height:1.4;">
                      Image is saved permanently in project assets and persisted in settings across Owner, Agent, and Client portals.
                    </div>
                    <input type="file" id="logo-file-input" accept="image/*" onchange="directUploadLogo(event)" style="font-size:12px;display:block;margin-bottom:10px;">
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-primary btn-sm" onclick="document.getElementById('logo-file-input').click()" style="font-size:11.5px;padding:6px 14px;">
                        <i class="fas fa-upload" style="margin-right:4px;"></i> Upload Picture
                      </button>
                      <button type="button" class="btn btn-outline btn-sm" onclick="resetDefaultLogo()" style="font-size:11.5px;padding:6px 12px;" title="Reset to official HUMAX SMS logo">
                        <i class="fas fa-rotate-left" style="margin-right:4px;"></i> Reset HUMAX SMS Logo
                      </button>
                      <button type="button" class="btn btn-outline btn-sm" onclick="cropCurrentLogo()" style="font-size:11.5px;padding:6px 12px;">
                        <i class="fas fa-crop-alt" style="margin-right:4px;"></i> Crop &amp; Adjust
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" style="font-weight:600;">Logo Image URL (Optional Direct Link)</label>
              <input type="text" value="${escapeHtml(curLogo)}" id="s-logo-url" oninput="document.getElementById('logo-preview-img').src=this.value;" placeholder="/static/img/... or https://...">
            </div>

            <div class="form-group">
              <label class="form-label" style="font-weight:600;">Footer Copyright Text</label>
              <input type="text" value="${escapeHtml(curFooter)}" id="s-footer-text" placeholder="© 2026 Brand Name. All rights reserved.">
            </div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:20px; width:100%;">
          <div class="card">
            <div class="card-header" style="border-bottom:1px solid #eef2f6;padding-bottom:12px;margin-bottom:16px;">
              <div class="card-title"><i class="fas fa-server" style="color:var(--theme-btn-primary,#2563eb);margin-right:6px;"></i> System Defaults</div>
            </div>
            <div class="form-group">
              <label class="form-label">Default Currency</label>
              <select id="s-currency">
                <option ${data.default_currency === 'USD' ? 'selected' : ''}>USD</option>
                <option ${data.default_currency === 'EUR' ? 'selected' : ''}>EUR</option>
                <option ${data.default_currency === 'GBP' ? 'selected' : ''}>GBP</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" style="font-weight:600;"><i class="fas fa-clock" style="margin-right:4px;"></i> Panel Timezone &amp; Clock Setting</label>
              <select id="s-timezone" onchange="previewTimezoneChange(this.value)">
                <option value="UTC" ${data.timezone === 'UTC' ? 'selected' : ''}>UTC (Coordinated Universal Time +00:00)</option>
                <option value="Asia/Karachi" ${data.timezone === 'Asia/Karachi' ? 'selected' : ''}>Asia/Karachi (Pakistan Standard Time, PKT UTC +05:00)</option>
                <option value="Asia/Dubai" ${data.timezone === 'Asia/Dubai' ? 'selected' : ''}>Asia/Dubai (Gulf Standard Time, GST UTC +04:00)</option>
                <option value="Asia/Riyadh" ${data.timezone === 'Asia/Riyadh' ? 'selected' : ''}>Asia/Riyadh (Arabia Standard Time, AST UTC +03:00)</option>
                <option value="Asia/Kolkata" ${data.timezone === 'Asia/Kolkata' ? 'selected' : ''}>Asia/Kolkata (India Standard Time, IST UTC +05:30)</option>
                <option value="Asia/Dhaka" ${data.timezone === 'Asia/Dhaka' ? 'selected' : ''}>Asia/Dhaka (Bangladesh Standard Time, BST UTC +06:00)</option>
                <option value="Europe/London" ${data.timezone === 'Europe/London' ? 'selected' : ''}>Europe/London (GMT / BST UTC +00:00 / +01:00)</option>
                <option value="Europe/Berlin" ${data.timezone === 'Europe/Berlin' ? 'selected' : ''}>Europe/Berlin (Central European Time, CET UTC +01:00)</option>
                <option value="Europe/Paris" ${data.timezone === 'Europe/Paris' ? 'selected' : ''}>Europe/Paris (Central European Time, CET UTC +01:00)</option>
                <option value="Europe/Istanbul" ${data.timezone === 'Europe/Istanbul' ? 'selected' : ''}>Europe/Istanbul (Turkey Time, TRT UTC +03:00)</option>
                <option value="America/New_York" ${data.timezone === 'America/New_York' ? 'selected' : ''}>America/New_York (US Eastern Time, ET UTC -05:00)</option>
                <option value="America/Chicago" ${data.timezone === 'America/Chicago' ? 'selected' : ''}>America/Chicago (US Central Time, CT UTC -06:00)</option>
                <option value="America/Los_Angeles" ${data.timezone === 'America/Los_Angeles' ? 'selected' : ''}>America/Los_Angeles (US Pacific Time, PT UTC -08:00)</option>
                <option value="Asia/Singapore" ${data.timezone === 'Asia/Singapore' ? 'selected' : ''}>Asia/Singapore (Singapore Time, SGT UTC +08:00)</option>
                <option value="Asia/Hong_Kong" ${data.timezone === 'Asia/Hong_Kong' ? 'selected' : ''}>Asia/Hong_Kong (Hong Kong Time, HKT UTC +08:00)</option>
                <option value="Asia/Tokyo" ${data.timezone === 'Asia/Tokyo' ? 'selected' : ''}>Asia/Tokyo (Japan Standard Time, JST UTC +09:00)</option>
              </select>
              <div class="text-muted fs-11" style="margin-top:4px;">Affects sidebar clock, dashboard live time, and all SMS log timestamps across Owner, Agent, and Client panels.</div>
            </div>
            <div class="form-group">
              <label class="form-label">Admin Notification Email</label>
              <input value="${escapeHtml(data.admin_email || '')}" id="s-admin-email" placeholder="admin@domain.com">
            </div>
            <div id="s-maint-row" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px;background:${data.maintenance_mode ? '#ffe4e6' : '#fff1f2'};border-radius:8px;border:1.5px solid ${data.maintenance_mode ? '#e11d48' : '#fecdd3'};margin-top:10px;transition:all 0.18s ease;">
              <div>
                <div class="fw-600" style="color:#9f1239;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span>Maintenance Mode</span>
                  <span id="s-maint-status-badge" style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;letter-spacing:0.3px;background:${data.maintenance_mode ? '#be123c' : '#e2e8f0'};color:${data.maintenance_mode ? '#fff' : '#475569'};">${data.maintenance_mode ? 'ACTIVE' : 'OFF'}</span>
                </div>
                <div class="text-muted fs-12">Instant live toggle — locks/unlocks Agent &amp; Client panels immediately</div>
              </div>
              <input type="checkbox" ${data.maintenance_mode ? 'checked' : ''} id="s-maintenance" onchange="zyToggleMaintenanceMode(this.checked, this)" style="transform:scale(1.3);cursor:pointer;">
            </div>
          </div>

          <div class="card" style="border: 1px solid #fed7aa; background: #fffaf0;">
            <div class="card-header" style="border-bottom:1px solid #fde68a;padding-bottom:12px;margin-bottom:14px;">
              <div class="card-title" style="color:#b45309;"><i class="fas fa-trash-can" style="margin-right:6px;"></i> System Logs &amp; Notification Cleanup</div>
            </div>
            <p class="fs-12 text-muted" style="margin-bottom:14px;">Role: <strong>Owner / Admin only</strong>. Safely purge old activity records, notifications, or login history to keep the database fast and clean.</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fca5a5;background:#fff;" onclick="clearAuditLogs()"><i class="fas fa-file-shield"></i> Clear Audit Logs</button>
              <button type="button" class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fca5a5;background:#fff;" onclick="clearLoginActivity()"><i class="fas fa-user-clock"></i> Clear Login Logs</button>
              <button type="button" class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fca5a5;background:#fff;" onclick="clearAllNotifications()"><i class="fas fa-bell-slash"></i> Clear Notifications</button>
              <button type="button" class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fca5a5;background:#fff;" onclick="clearAllAnnouncements()"><i class="fas fa-bullhorn"></i> Clear Announcements</button>
              <button type="button" class="btn btn-outline btn-sm" style="color:#b91c1c;border-color:#fca5a5;background:#fff;" onclick="clearFirewallEvents()"><i class="fas fa-shield-halved"></i> Clear Firewall Logs</button>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    console.error('General settings error:', err);
    toast('Failed to load general settings', 'error');
  }
}

window.zySyncMaintUi = function(isOn) {
  const active = Boolean(isOn);
  const cb = document.getElementById('s-maintenance');
  if (cb && cb.checked !== active) cb.checked = active;
  const badge = document.getElementById('s-maint-status-badge');
  if (badge) {
    badge.textContent = active ? 'ACTIVE' : 'OFF';
    badge.style.background = active ? '#be123c' : '#e2e8f0';
    badge.style.color = active ? '#fff' : '#475569';
  }
  const row = document.getElementById('s-maint-row');
  if (row) {
    row.style.background = active ? '#ffe4e6' : '#fff1f2';
    row.style.borderColor = active ? '#e11d48' : '#fecdd3';
  }
};

window.zyToggleMaintenanceMode = async function(nextState, inputEl) {
  const enabled = Boolean(nextState);
  const ui = window.ZyInstantUi;
  const applyLocal = (val) => {
    window.zySyncMaintUi(val);
    if (window.BrandTheme && typeof window.BrandTheme.syncMaintenanceNotice === 'function') {
      window.BrandTheme.syncMaintenanceNotice(val);
    }
    window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), maintenance_mode: val };
    try {
      const bs = JSON.parse(localStorage.getItem('app_brand_settings') || '{}');
      bs.maintenance_mode = val;
      localStorage.setItem('app_brand_settings', JSON.stringify(bs));
    } catch (_) {}
  };
  const doReq = async () => apiFetch('/api/settings', {
    method: 'POST',
    body: JSON.stringify({ maintenance_mode: enabled })
  });
  if (!ui) {
    try {
      const res = await doReq();
      if (res && !res.error) {
        const finalVal = Boolean(res.maintenance_mode ?? enabled);
        applyLocal(finalVal);
        toast(finalVal ? 'Maintenance Mode ACTIVE — Agent & Client panels locked live.' : 'Maintenance Mode OFF — Agent & Client panels restored.', finalVal ? 'warning' : 'success');
      } else {
        applyLocal(!enabled);
        toast((res && res.error) || 'Failed to update Maintenance Mode', 'error');
      }
    } catch (err) {
      applyLocal(!enabled);
      toast('Failed to update Maintenance Mode', 'error');
    }
    return;
  }
  const { result: res } = await ui.withRowAction(inputEl, doReq, {
    lockKey: 'owner-maintenance-toggle',
    optimisticPatch: () => applyLocal(enabled),
    rollbackPatch: () => applyLocal(!enabled)
  });
  if (res && !res.error) {
    const finalVal = Boolean(res.maintenance_mode ?? enabled);
    applyLocal(finalVal);
    toast(finalVal ? 'Maintenance Mode ACTIVE — Agent & Client panels locked live.' : 'Maintenance Mode OFF — Agent & Client panels restored.', finalVal ? 'warning' : 'success');
  }
};

async function renderFxLimitsSettings() {
  try {
    const data = await apiFetch('/api/settings') || {};
    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title"><i class="fas fa-coins" style="margin-right:8px;color:var(--theme-btn-primary,#2563eb);"></i> FX, Payterms &amp; Limits</div>
          <div class="page-subtitle">Manage USD → PKR conversion rate, payout thresholds, monthly hold cycle &amp; number acquisition policy</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" onclick="saveSettings()"><i class="fas fa-save"></i> Save FX &amp; Limits</button>
        </div>
      </div>

      <div class="settings-two-col">
        <div class="card">
          <div class="card-header" style="border-bottom:1px solid #eef2f6;padding-bottom:12px;margin-bottom:16px;">
            <div class="card-title"><i class="fas fa-coins" style="color:var(--theme-btn-primary,#2563eb);margin-right:6px;"></i> OTP, Payout &amp; Currency FX Controls</div>
          </div>
          <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px 14px;margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <div style="font-size:12.5px;font-weight:700;color:#14532d;">
                <i class="fas fa-money-bill-transfer" style="margin-right:5px;color:#16a34a;"></i> Global Exchange Rate (USD → PKR)
              </div>
              <span id="s-fx-preview-badge" class="badge" style="background:#fff;color:#15803d;border:1px solid #86efac;font-size:11px;font-weight:700;">
                1 USD = Rs. ${zyFmtMoney(Number(data.usd_to_pkr_rate || 280), 4)} PKR
              </span>
            </div>
            <div class="form-row" style="align-items:end;margin-bottom:8px;">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" style="font-size:12px;font-weight:600;color:#166534;">PKR per 1 USD *</label>
                <input type="number" step="0.01" min="0.01" max="100000" value="${zyFmtMoney(Number(data.usd_to_pkr_rate || 280), 4)}" id="s-usd-to-pkr" oninput="zyUpdateFxPreview()" placeholder="280">
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label" style="font-size:12px;font-weight:600;color:#166534;">Client Min Payout (PKR)</label>
                <input type="number" step="1" min="0" value="${zyFmtMoney(data.min_payout_pkr != null ? Number(data.min_payout_pkr) : (Number(data.min_payout || 50) * Number(data.usd_to_pkr_rate || 280)), 4)}" id="s-min-payout-pkr" placeholder="Auto: Min USD × FX">
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div id="s-fx-preview-text" class="text-muted fs-11" style="color:#166534;">
                Used across Agent Client Rate Set margin caps and Client PKR conversion ($0.0100 USD ≈ Rs. ${zyFmtMoney((0.01 * Number(data.usd_to_pkr_rate || 280)), 4)} PKR).
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="s-save-fx-btn" onclick="zySaveFxRateOnly()" style="white-space:nowrap;">
                <i class="fas fa-check"></i> Update FX Rate
              </button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Global OTP Limit (per number / day)</label>
            <input type="number" value="${data.otp_limit || 5}" id="s-otp-limit">
          </div>
          <div class="form-group">
            <label class="form-label">Default Payout Rate (%)</label>
            <input type="number" value="${data.payout_rate || 0.85}" step="0.01" id="s-payout-rate">
          </div>
          <div class="form-group">
            <label class="form-label">Minimum Payout Threshold ($ USD for Agents)</label>
            <input type="number" value="${data.min_payout || 50}" id="s-min-payout">
          </div>
          <div class="form-group">
            <label class="form-label" style="font-weight:600;"><i class="fas fa-calendar-alt"></i> Master Payterm List (Owner Only)</label>
            <input type="text" value="${escapeHtml((data.payterms && data.payterms.length ? data.payterms.filter(p => !String(p).toLowerCase().includes('biweek') && !String(p).toLowerCase().includes('month')) : ['Weekly']).join(', '))}" id="s-payterms" placeholder="Weekly">
            <div class="text-muted fs-11" style="margin-top:4px;">Active schedule: Weekly (7/3 · 3d hold) for live API routes.</div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:20px; width:100%;">
          <div class="card">
            <div class="card-header" style="border-bottom:1px solid #eef2f6;padding-bottom:12px;margin-bottom:14px;">
              <div class="card-title"><i class="fas fa-sliders" style="color:var(--theme-btn-primary,#2563eb);margin-right:6px;"></i> Number Acquisition Mode &amp; Limits</div>
            </div>
            <p class="fs-12 text-muted" style="margin-bottom:14px;">Choose whether each tier can only <strong>Request</strong> numbers or only <strong>Self-Allocate</strong> directly (mutually exclusive — never both at once). Leave limits as <code>0</code> for unlimited.</p>
            <div style="display:grid;grid-template-columns:1fr;gap:12px;">
              ${[
                { key: 'agent',   label: 'Agents' },
                { key: 'client',  label: 'Clients' }
              ].map(t => {
                const modeVal = data[`${t.key}_alloc_mode`] === 'self_allocate' ? 'self_allocate' : 'request';
                const dailyVal = parseInt(data[`${t.key}_alloc_daily_limit`], 10) || 0;
                const totalVal = parseInt(data[`${t.key}_alloc_total_limit`], 10) || 0;
                return `
                  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;">
                    <div style="font-weight:700;font-size:12.5px;color:#0f172a;margin-bottom:8px;">${t.label} Default Policy</div>
                    <div style="display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:8px;align-items:end;">
                      <div>
                        <label class="form-label" style="font-size:11px;margin-bottom:3px;">Active Mode</label>
                        <select id="s-${t.key}-alloc-mode" style="width:100%;">
                          <option value="request" ${modeVal === 'request' ? 'selected' : ''}>Request Only</option>
                          <option value="self_allocate" ${modeVal === 'self_allocate' ? 'selected' : ''}>Self-Allocate Only</option>
                        </select>
                      </div>
                      <div>
                        <label class="form-label" style="font-size:11px;margin-bottom:3px;">Daily Limit</label>
                        <input type="number" id="s-${t.key}-alloc-daily" min="0" value="${dailyVal}" placeholder="0 = unlimited">
                      </div>
                      <div>
                        <label class="form-label" style="font-size:11px;margin-bottom:3px;">Total Limit</label>
                        <input type="number" id="s-${t.key}-alloc-total" min="0" value="${totalVal}" placeholder="0 = unlimited">
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;">
              <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;cursor:pointer;color:#1e293b;">
                <input type="checkbox" id="s-allow-ag-alloc" ${data.allow_agent_alloc_config !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--theme-btn-primary,#2563eb);">
                <span>Allow <strong>Agents</strong> to configure their downline Clients</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    console.error('FX & Limits settings error:', err);
    toast('Failed to load FX & Limits settings', 'error');
  }
}

async function renderThemeSettings() {
  try {
    const data = await apiFetch('/api/settings') || {};
    const curFont = data.font_family || 'system';
    const curLogo = data.logo_url || '/static/img/humex-sms-logo.png';
    const curSiteName = data.site_name || 'HUMAX SMS';

    const catalog = (window.BrandTheme && typeof window.BrandTheme.getThemes === 'function')
      ? window.BrandTheme.getThemes(data)
      : (Array.isArray(data.theme_catalog) ? data.theme_catalog : []);

    _gsSelectedDefaultThemeKey = (data.default_theme_key && catalog.some(t => t.key === data.default_theme_key))
      ? data.default_theme_key
      : (catalog[0]?.key || 'cobalt_emerald');
    _gsEditingThemeKey = '';

    const activeTheme = catalog.find(t => t.key === _gsSelectedDefaultThemeKey) || catalog[0] || {
      key: 'cobalt_emerald',
      name: 'Royal Blue & Emerald',
      structure_tone: 'light',
      structure_bg: '#ffffff',
      structure_text: '#0f172a',
      structure_table_bg: '#f1f5f9',
      structure_table_text: '#334155',
      primary_btn: '#1d4ed8',
      primary_btn_text: '#ffffff',
      warning_btn: '#d97706',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626'
    };

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title"><i class="fas fa-palette" style="margin-right:8px;color:var(--theme-btn-primary,#2563eb);"></i> Theme &amp; Appearance</div>
          <div class="page-subtitle">Customize unified Role Themes, live preview components, custom palettes, global typography &amp; default display mode</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" onclick="saveSettings()"><i class="fas fa-save"></i> Save Appearance Settings</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header" style="border-bottom:1px solid #eef2f6;padding-bottom:12px;margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div class="card-title">
            <i class="fas fa-palette" style="color:var(--theme-btn-primary,#2563eb);margin-right:6px;"></i> Role Theme Studio
          </div>
          <span class="badge" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-weight:700;font-size:11px;padding:4px 9px;">
            3-Role Unified System
          </span>
        </div>

        <div style="margin-bottom:18px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
            <span style="font-size:11px; text-transform:uppercase; letter-spacing:0.8px; color:#475569; font-weight:800;">
              <i class="fas fa-eye" style="margin-right:4px;"></i> Live Component Preview
            </span>
            <span id="gs-preview-label" style="font-size:11px; font-weight:700; color:var(--theme-btn-primary,#2563eb);">Active Default: ${escapeHtml(activeTheme.name)}</span>
          </div>

          <div id="gs-preview-shell" style="border-radius:10px; overflow:hidden; border:1px solid #cbd5e1; background:#f8fafc;">
            <div id="gs-prev-topbar" style="height:40px; display:flex; align-items:center; justify-content:space-between; padding:0 12px; background:${activeTheme.structure_bg}; color:${activeTheme.structure_text}; border-bottom:1px solid ${activeTheme.structure_border || '#e2e8f0'};">
              <div style="display:flex; align-items:center; gap:8px;">
                <img id="preview-bar-logo" src="${escapeHtml(curLogo)}" alt="Logo" style="height:22px; width:22px; border-radius:50%; background:#fff; padding:1px; object-fit:contain;">
                <span id="preview-bar-title" style="font-weight:800; font-size:12.5px;">${escapeHtml(curSiteName)}</span>
              </div>
              <span style="font-size:10.5px; font-weight:700; padding:2px 8px; border-radius:999px; background:${activeTheme.structure_item_bg || 'rgba(0,0,0,0.08)'};">Owner Panel</span>
            </div>

            <div style="display:grid; grid-template-columns:130px 1fr; min-height:142px;">
              <div id="gs-prev-sidebar" style="background:${activeTheme.structure_side_bg || activeTheme.structure_bg}; color:${activeTheme.structure_text}; padding:8px; border-right:1px solid ${activeTheme.structure_border || '#e2e8f0'}; display:flex; flex-direction:column; gap:5px;">
                <div id="gs-prev-nav-active" style="padding:6px 8px; border-radius:6px; font-size:11px; font-weight:700; background:${activeTheme.primary_btn}; color:${activeTheme.primary_btn_text};">
                  <i class="fas fa-gauge-high" style="margin-right:4px;"></i> Dashboard
                </div>
                <div id="gs-prev-nav-item" style="padding:6px 8px; border-radius:6px; font-size:11px; font-weight:600; background:${activeTheme.structure_item_bg || 'rgba(255,255,255,0.08)'};">
                  <i class="fas fa-comment-sms" style="margin-right:4px;"></i> SMS Reports
                </div>
                <div style="padding:6px 8px; border-radius:6px; font-size:11px; opacity:0.82;">
                  <i class="fas fa-user" style="margin-right:4px;"></i> My Profile
                </div>
              </div>

              <div style="background:#ffffff; padding:10px; display:flex; flex-direction:column; gap:8px;">
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <span id="gs-prev-btn-pri" style="font-size:10.5px; font-weight:700; padding:4px 9px; border-radius:6px; background:${activeTheme.primary_btn}; color:${activeTheme.primary_btn_text};">Submit / Save</span>
                  <span id="gs-prev-btn-warn" style="font-size:10.5px; font-weight:700; padding:4px 9px; border-radius:6px; background:${activeTheme.warning_btn}; color:${activeTheme.warning_btn_text};">Export CSV</span>
                  <span id="gs-prev-btn-dng" style="font-size:10.5px; font-weight:700; padding:4px 9px; border-radius:6px; background:${activeTheme.danger_btn}; color:#ffffff;">Delete</span>
                  <span style="font-size:10.5px; font-weight:700; padding:4px 9px; border-radius:6px; background:#ffffff; color:#334155; border:1px solid #cbd5e1;">Reset</span>
                </div>
                <div style="border:1px solid #e2e8f0; border-radius:6px; overflow:hidden;">
                  <div id="gs-prev-th" style="background:${activeTheme.structure_table_bg}; color:${activeTheme.structure_table_text}; padding:5px 8px; font-size:10.5px; font-weight:700; display:grid; grid-template-columns:1fr 1fr 1fr;">
                    <span>DATE</span><span>RANGE</span><span>STATUS</span>
                  </div>
                  <div style="background:#ffffff; color:#334155; padding:5px 8px; font-size:10.5px; display:grid; grid-template-columns:1fr 1fr 1fr; border-top:1px solid #f1f5f9;">
                    <span>Today</span><span>UK O2</span><span>Success</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style="margin-bottom:18px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
            <div>
              <div style="font-size:13.5px; font-weight:800; color:#0f172a;">Published Role Themes Catalog</div>
              <div style="font-size:11.5px; color:#64748b;">Agents &amp; Clients pick only from these published themes in their My Profile page.</div>
            </div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="gsResetLivePreview()">
                <i class="fas fa-rotate-left"></i> End Live Preview
              </button>
              <button type="button" class="btn btn-primary btn-sm" onclick="gsSyncAllPanelsTheme()" title="Push selected theme & display mode to all Owner, Agent, and Client panels">
                <i class="fas fa-sync-alt"></i> Sync All Panels
              </button>
            </div>
          </div>
          <div id="gs-role-catalog-grid" class="gs-role-studio-grid"></div>
        </div>

        <div style="border-top:1px solid #eef2f6; padding-top:16px; margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:6px;">
            <div>
              <div id="gs-builder-heading" style="font-size:13.5px; font-weight:800; color:#0f172a;"><i class="fas fa-wand-magic-sparkles" style="color:var(--theme-btn-primary,#2563eb);margin-right:5px;"></i> Create / Customize Role Theme</div>
              <div style="font-size:11.5px; color:#64748b;">Cards &amp; workspace stay crisp white; set Structure, Primary Buttons, Warning/Export, and Danger colors cleanly.</div>
            </div>
            <span id="gs-wcag-badge" class="badge" style="font-size:11px; padding:3px 8px;">WCAG AA Check</span>
          </div>

          <div class="form-group" style="margin-bottom:10px;">
            <label class="form-label" style="font-size:12px; font-weight:700;">Theme Name *</label>
            <input type="text" id="gs-build-name" placeholder="e.g. Royal Ocean Executive" value="">
          </div>

          <div class="settings-subgrid-2" style="gap:10px; margin-bottom:10px;">
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
              <label class="form-label" style="font-size:11.5px; font-weight:700; margin-bottom:5px; display:block;">1. Structure (Topbar, Sidebar &amp; Borders)</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="color" id="gs-build-struct" value="${activeTheme.structure_bg}" oninput="gsSyncBuilderHex('struct', this.value)" style="width:36px; height:32px; padding:2px; border-radius:6px; border:1px solid #cbd5e1; cursor:pointer;">
                <input type="text" id="gs-build-struct-hex" value="${activeTheme.structure_bg}" oninput="gsSyncBuilderColor('struct', this.value)" style="flex:1; font-family:monospace; font-size:12px; height:32px;">
              </div>
            </div>

            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
              <label class="form-label" style="font-size:11.5px; font-weight:700; margin-bottom:5px; display:block;">Table Header (&lt;thead&gt; / &lt;th&gt;)</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="color" id="gs-build-table" value="${activeTheme.structure_table_bg}" oninput="gsSyncBuilderHex('table', this.value)" style="width:36px; height:32px; padding:2px; border-radius:6px; border:1px solid #cbd5e1; cursor:pointer;">
                <input type="text" id="gs-build-table-hex" value="${activeTheme.structure_table_bg}" oninput="gsSyncBuilderColor('table', this.value)" style="flex:1; font-family:monospace; font-size:12px; height:32px;">
              </div>
            </div>

            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
              <label class="form-label" style="font-size:11.5px; font-weight:700; margin-bottom:5px; display:block;">2. Primary Action Buttons</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="color" id="gs-build-primary" value="${activeTheme.primary_btn}" oninput="gsSyncBuilderHex('primary', this.value)" style="width:36px; height:32px; padding:2px; border-radius:6px; border:1px solid #cbd5e1; cursor:pointer;">
                <input type="text" id="gs-build-primary-hex" value="${activeTheme.primary_btn}" oninput="gsSyncBuilderColor('primary', this.value)" style="flex:1; font-family:monospace; font-size:12px; height:32px;">
              </div>
            </div>

            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
              <label class="form-label" style="font-size:11.5px; font-weight:700; margin-bottom:5px; display:block;">3. Warning / Export Buttons</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="color" id="gs-build-warn" value="${activeTheme.warning_btn}" oninput="gsSyncBuilderHex('warn', this.value)" style="width:36px; height:32px; padding:2px; border-radius:6px; border:1px solid #cbd5e1; cursor:pointer;">
                <input type="text" id="gs-build-warn-hex" value="${activeTheme.warning_btn}" oninput="gsSyncBuilderColor('warn', this.value)" style="flex:1; font-family:monospace; font-size:12px; height:32px;">
              </div>
            </div>
          </div>

          <div style="display:flex; gap:10px; align-items:flex-end; flex-wrap:wrap; margin-bottom:12px;">
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px; flex:1; min-width:190px;">
              <label class="form-label" style="font-size:11.5px; font-weight:700; margin-bottom:5px; display:block;">4. Danger / Destructive Buttons</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <input type="color" id="gs-build-danger" value="${activeTheme.danger_btn}" oninput="gsSyncBuilderHex('danger', this.value)" style="width:36px; height:32px; padding:2px; border-radius:6px; border:1px solid #cbd5e1; cursor:pointer;">
                <input type="text" id="gs-build-danger-hex" value="${activeTheme.danger_btn}" oninput="gsSyncBuilderColor('danger', this.value)" style="flex:1; font-family:monospace; font-size:12px; height:32px;">
              </div>
            </div>
            <label style="display:flex; align-items:center; gap:6px; font-size:12px; font-weight:600; color:var(--sp-text-secondary,#334155); cursor:pointer; padding:0 4px;">
              <input type="checkbox" id="gs-build-apply-default" checked>
              Apply immediately to all panels
            </label>
            <button type="button" class="btn btn-outline" onclick="gsPreviewBuilderTheme()">
              <i class="fas fa-eye"></i> Preview Draft Live
            </button>
            <button type="button" class="btn btn-primary" onclick="gsSaveCustomRoleTheme()">
              <i class="fas fa-plus-circle"></i> Save Theme to Catalog
            </button>
          </div>
        </div>

        <div style="border-top:1px solid #eef2f6; padding-top:14px;">
          <div class="settings-subgrid-2" style="gap:10px;">
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
              <label class="form-label" style="font-size:12px; font-weight:700; margin-bottom:6px; display:block;">Global Font Family</label>
              <select id="s-font-family" onchange="previewFontFamily(this.value)" style="font-size:13px; padding:6px 10px; width:100%; border-radius:6px; border:1px solid #cbd5e1; height:36px;">
                ${gsBuildFontOptionsHtml(curFont)}
              </select>
            </div>
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px;">
              <span style="font-size:12px; font-weight:700; color:#334155; display:block; margin-bottom:8px;">System Default Display Mode</span>
              <div style="display:flex; gap:14px; align-items:center;">
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer; font-size:12.5px; font-weight:600;">
                  <input type="radio" name="s-theme-mode" value="light" ${(!data.theme_mode || data.theme_mode === 'light') ? 'checked' : ''}>
                  <i class="fas fa-sun" style="color:#f59e0b;"></i> Light
                </label>
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer; font-size:12.5px; font-weight:600;">
                  <input type="radio" name="s-theme-mode" value="dark" ${data.theme_mode === 'dark' ? 'checked' : ''}>
                  <i class="fas fa-moon" style="color:#64748b;"></i> Dark
                </label>
              </div>
            </div>
          </div>
        </div>

        <div style="margin-top:16px; text-align:right;">
          <button type="button" class="btn btn-primary" onclick="saveSettings()" style="padding:10px 24px; font-size:14px; font-weight:700;"><i class="fas fa-save"></i> Save Appearance Settings</button>
        </div>
      </div>
    `;

    window._roleThemeCatalog = catalog;
    gsRenderCatalogCards(catalog);
    gsUpdateLiveRolePreview(activeTheme);
  } catch (err) {
    console.error('Theme settings error:', err);
    toast('Failed to load theme settings', 'error');
  }
}

async function renderMethodVaultSettings() {
  try {
    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title"><i class="fas fa-film" style="margin-right:8px;color:#7c3aed;"></i> Method Vault Access</div>
          <div class="page-subtitle">Control the 25 GB Apps Method Video Vault storage cap and enable/disable per-Agent access</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="loadOwnerMethodVaultAccess()"><i class="fas fa-rotate"></i> Refresh</button>
        </div>
      </div>

      <div class="card" id="gs-method-vault-card">
        <div class="card-header" style="border-bottom:1px solid #eef2f6;padding-bottom:12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div class="card-title"><i class="fas fa-film" style="color:#7c3aed;margin-right:6px;"></i> Apps Method Video Vault — Agent Access &amp; 25 GB Storage Guard</div>
        </div>
        <div id="gs-method-vault-body">
          <div class="text-muted fs-12" style="padding:18px;text-align:center;"><i class="fas fa-spinner fa-spin"></i> Loading Method Vault storage &amp; agent access…</div>
        </div>
      </div>
    `;
    await loadOwnerMethodVaultAccess();
  } catch (err) {
    console.error('Method vault settings error:', err);
    toast('Failed to load Method Vault access settings', 'error');
  }
}

window.loadOwnerMethodVaultAccess = async function() {
  const host = document.getElementById('gs-method-vault-body');
  if (!host) return;
  try {
    const res = await apiFetch('/api/owner/method-vault/agents');
    if (!res) return;
    const st = res.storage || {};
    const agents = Array.isArray(res.agents) ? res.agents : [];
    const usedGb = Number(st.used_gb || 0).toFixed(2);
    const maxGb = Number(st.max_gb || 25).toFixed(0);
    const pct = Math.min(100, Math.max(0, Number(st.used_percent || 0)));
    const barColor = pct >= 90 ? '#dc2626' : (pct >= 75 ? '#d97706' : '#7c3aed');
    const freeDiskStr = st.disk_free_gb != null ? `${Number(st.disk_free_gb).toFixed(1)} GB free on VPS` : 'Isolated Vault Folder';

    host.innerHTML = `
      <div class="zy-mv-owner-meter">
        <div class="zy-mv-owner-meter-top">
          <div>
            <div style="font-size:13px;font-weight:800;color:#0f172a;">Hard 25 GB Vault Storage Cap <span class="badge" style="background:#f5f3ff;color:#6d28d9;border:1px solid #ddd6fe;font-size:10.5px;margin-left:6px;">${Number(st.file_count || 0)} Video Files</span></div>
            <div style="font-size:11.5px;color:#64748b;margin-top:2px;">Stored outside <code>humex-sms/data/</code> so SMS database &amp; backups stay 100% untouched. Automatic 15 GB VPS free-space safety guard active.</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:15px;font-weight:800;color:${barColor};font-variant-numeric:tabular-nums;">${usedGb} GB / ${maxGb} GB</div>
            <div style="font-size:11px;color:#64748b;">${escapeHtml(freeDiskStr)}</div>
          </div>
        </div>
        <div class="zy-mv-progress-track">
          <div class="zy-mv-progress-fill" style="width:${pct}%;background:${barColor};"></div>
        </div>
      </div>

      <div style="font-size:12.5px;font-weight:700;color:#334155;margin:14px 0 8px;">Per-Agent Apps Method Vault Access Control</div>
      <div class="zy-mv-owner-agent-list">
        ${agents.length ? agents.map(ag => `
          <div class="zy-mv-owner-agent-row">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;color:#0f172a;">${escapeHtml(ag.username)}</strong>
                ${ag.full_name ? `<span style="font-size:12px;color:#64748b;">(${escapeHtml(ag.full_name)})</span>` : ''}
                ${statusBadge(ag.status || 'active')}
              </div>
              <div style="font-size:11.5px;color:#64748b;margin-top:3px;display:flex;gap:12px;flex-wrap:wrap;">
                <span><i class="fas fa-film" style="color:#7c3aed;"></i> ${Number(ag.method_count || 0)} Methods</span>
                <span><i class="fas fa-hard-drive" style="color:#0284c7;"></i> ${Number(ag.used_mb || 0).toFixed(1)} MB used</span>
                ${window.ZY_OWNER_HIDE_REQUEST_RECORDS !== false ? '' : `<span><i class="fas fa-clock" style="color:#d97706;"></i> ${Number(ag.pending_requests || 0)} Pending Requests</span>`}
              </div>
            </div>
            <label class="zy-mv-switch-wrap" title="Enable or disable Apps Method Vault for this Agent and their Clients">
              <input type="checkbox" ${ag.method_vault_access ? 'checked' : ''} onchange="toggleOwnerAgentVaultAccess(${Number(ag.id)}, this.checked, this)">
              <span class="zy-mv-switch-slider"></span>
              <span class="zy-mv-switch-lbl">${ag.method_vault_access ? 'Enabled' : 'Disabled'}</span>
            </label>
          </div>
        `).join('') : '<div class="text-muted fs-12" style="padding:16px;text-align:center;">No agents created yet.</div>'}
      </div>
    `;
  } catch (err) {
    host.innerHTML = `<div class="text-danger fs-12" style="padding:14px;">Failed to load Method Vault access: ${escapeHtml(err.message || '')}</div>`;
  }
};

window.toggleOwnerAgentVaultAccess = async function(agentId, enabled, checkboxEl) {
  if (checkboxEl) checkboxEl.disabled = true;
  try {
    const res = await apiFetch(`/api/owner/method-vault/agents/${Number(agentId)}`, {
      method: 'PUT',
      body: JSON.stringify({ method_vault_access: Boolean(enabled), enabled: Boolean(enabled) })
    });
    if (res && res.success) {
      toast(`Apps Method Vault ${enabled ? 'enabled' : 'disabled'} for ${res.username || 'Agent'}`, 'success');
      await loadOwnerMethodVaultAccess();
    } else {
      if (checkboxEl) checkboxEl.checked = !enabled;
      toast(res?.error || 'Failed to update access', 'error');
    }
  } catch (err) {
    if (checkboxEl) checkboxEl.checked = !enabled;
    toast(err.message || 'Failed to update access', 'error');
  } finally {
    if (checkboxEl) checkboxEl.disabled = false;
  }
};

window.switchGsSectionTab = function(tab, btn) {
  document.querySelectorAll('#gs-section-tabs .gs-subtab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const grid = document.getElementById('gs-main-grid');
  if (grid) {
    grid.style.gridTemplateColumns = (tab === 'rates' || tab === 'system' || tab === 'vault') ? '1fr' : '';
  }
  document.querySelectorAll('.gs-card-section').forEach(el => {
    const sec = el.getAttribute('data-gs-sec');
    if (tab === 'all' || sec === tab) el.classList.remove('gs-hidden');
    else el.classList.add('gs-hidden');
  });
  if (tab === 'vault' && typeof window.loadOwnerMethodVaultAccess === 'function') {
    window.loadOwnerMethodVaultAccess();
  }
};

function gsRenderCatalogCards(catalog) {
  const host = document.getElementById('gs-role-catalog-grid');
  if (!host) return;
  const list = Array.isArray(catalog) ? catalog : (window._roleThemeCatalog || []);
  host.innerHTML = list.map(t => {
    const isActive = t.key === _gsSelectedDefaultThemeKey;
    const isProtected = Boolean(t.is_builtin) || isActive;
    return `
      <div class="gs-role-theme-card ${isActive ? 'active' : ''}" data-theme-key="${escapeHtml(t.key)}">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; margin-bottom:6px;">
          <div style="min-width:0; flex:1;">
            <div style="font-size:12.5px; font-weight:800; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</div>
            <div style="font-size:10.5px; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(t.description || '')}">${escapeHtml(t.description || '')}</div>
          </div>
          ${t.is_builtin
            ? '<span class="badge" style="background:#f1f5f9;color:#334155;font-size:9.5px;padding:2px 6px;">Built-in</span>'
            : '<span class="badge" style="background:#dbeafe;color:#1d4ed8;font-size:9.5px;padding:2px 6px;">Custom</span>'}
        </div>
        <div class="zy-pro-swatch-strip" style="margin-bottom:8px;">
          <span title="Structure" style="background:${escapeHtml(t.structure_bg)};"></span>
          <span title="Table Header" style="background:${escapeHtml(t.structure_table_bg)};"></span>
          <span title="Primary CTA" style="background:${escapeHtml(t.primary_btn)};"></span>
          <span title="Warning / Export" style="background:${escapeHtml(t.warning_btn)};"></span>
          <span title="Danger" style="background:${escapeHtml(t.danger_btn)};"></span>
        </div>
        <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}" onclick="gsSetDefaultRoleTheme('${escapeHtml(t.key)}')" style="font-size:10.5px; padding:4px 8px;">
            <i class="fas ${isActive ? 'fa-check-circle' : 'fa-star'}"></i> ${isActive ? 'Active Default' : 'Set Default'}
          </button>
          <button type="button" class="btn btn-sm btn-outline" onclick="gsPreviewRoleTheme('${escapeHtml(t.key)}')" style="font-size:10.5px; padding:4px 8px;" title="Live preview without saving">
            <i class="fas fa-eye"></i>
          </button>
          <button type="button" class="btn btn-sm btn-outline" onclick="gsLoadRoleThemeBuilder('${escapeHtml(t.key)}')" style="font-size:10.5px; padding:4px 8px;" title="Load into custom builder">
            <i class="fas fa-pen"></i>
          </button>
          ${!isProtected ? `
            <button type="button" class="btn btn-sm btn-danger" onclick="gsDeleteRoleTheme('${escapeHtml(t.key)}', '${escapeHtml(t.name).replace(/'/g, "\\'")}')" style="font-size:10.5px; padding:4px 8px;" title="Delete custom theme">
              <i class="fas fa-trash-alt"></i>
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function gsReadBuilderTheme() {
  const name = document.getElementById('gs-build-name')?.value?.trim() || 'Custom Role Theme';
  const structure_bg = document.getElementById('gs-build-struct')?.value || '#0f172a';
  const structure_table_bg = document.getElementById('gs-build-table')?.value || '#1e293b';
  const primary_btn = document.getElementById('gs-build-primary')?.value || '#2563eb';
  const warning_btn = document.getElementById('gs-build-warn')?.value || '#d97706';
  const danger_btn = document.getElementById('gs-build-danger')?.value || '#dc2626';
  if (window.BrandTheme && typeof window.BrandTheme.buildRoleTheme === 'function') {
    return window.BrandTheme.buildRoleTheme({
      key: _gsEditingThemeKey || undefined,
      name,
      structure_bg,
      structure_table_bg,
      primary_btn,
      warning_btn,
      danger_btn
    }, false);
  }
  return { key: _gsEditingThemeKey || ('custom_' + Date.now()), name, structure_bg, structure_table_bg, primary_btn, warning_btn, danger_btn };
}

function gsUpdateLiveRolePreview(themeObj) {
  const th = themeObj || gsReadBuilderTheme();
  const siteName = document.getElementById('s-site-name')?.value?.trim() || 'HUMAX SMS';
  const barTitle = document.getElementById('preview-bar-title');
  if (barTitle) barTitle.textContent = siteName;

  const topbar = document.getElementById('gs-prev-topbar');
  if (topbar) {
    topbar.style.background = th.structure_bg;
    topbar.style.color = th.structure_text || '#0f172a';
    topbar.style.borderBottomColor = th.structure_border || '#e2e8f0';
  }
  const sidebar = document.getElementById('gs-prev-sidebar');
  if (sidebar) {
    sidebar.style.background = th.structure_side_bg || th.structure_bg;
    sidebar.style.color = th.structure_text || '#0f172a';
    sidebar.style.borderRightColor = th.structure_border || '#e2e8f0';
  }
  const navActive = document.getElementById('gs-prev-nav-active');
  if (navActive) {
    navActive.style.background = th.primary_btn;
    navActive.style.color = th.primary_btn_text || '#ffffff';
  }
  const navItem = document.getElementById('gs-prev-nav-item');
  if (navItem) {
    navItem.style.background = th.structure_item_bg || 'rgba(0,0,0,0.06)';
  }
  const btnPri = document.getElementById('gs-prev-btn-pri');
  if (btnPri) {
    btnPri.style.background = th.primary_btn;
    btnPri.style.color = th.primary_btn_text || '#ffffff';
  }
  const btnWarn = document.getElementById('gs-prev-btn-warn');
  if (btnWarn) {
    btnWarn.style.background = th.warning_btn;
    btnWarn.style.color = th.warning_btn_text || '#ffffff';
  }
  const btnDng = document.getElementById('gs-prev-btn-dng');
  if (btnDng) {
    btnDng.style.background = th.danger_btn;
  }
  const thEl = document.getElementById('gs-prev-th');
  if (thEl) {
    thEl.style.background = th.structure_table_bg;
    thEl.style.color = th.structure_table_text || '#334155';
  }

  // Update WCAG AA badge
  const wcagEl = document.getElementById('gs-wcag-badge');
  if (wcagEl && window.BrandTheme && typeof window.BrandTheme.contrastRatio === 'function') {
    const structRatio = window.BrandTheme.contrastRatio(th.structure_bg, th.structure_text || '#0f172a');
    const ctaRatio = window.BrandTheme.contrastRatio(th.primary_btn, th.primary_btn_text || '#ffffff');
    const minRatio = Math.min(structRatio, ctaRatio);
    const passAA = minRatio >= 4.5;
    wcagEl.textContent = `Contrast ${minRatio}:1 (${passAA ? 'WCAG AA Pass' : 'Low Contrast'})`;
    wcagEl.style.background = passAA ? '#dcfce7' : '#fef3c7';
    wcagEl.style.color = passAA ? '#166534' : '#92400e';
    wcagEl.style.border = `1px solid ${passAA ? '#86efac' : '#fcd34d'}`;
  }
}

function gsSyncBuilderHex(field, hex) {
  const hexEl = document.getElementById(`gs-build-${field}-hex`);
  if (hexEl) hexEl.value = String(hex || '').toLowerCase();
  gsUpdateLiveRolePreview(gsReadBuilderTheme());
}

function gsSyncBuilderColor(field, hex) {
  if (/^#[0-9a-fA-F]{6}$/.test(String(hex || '').trim())) {
    const colEl = document.getElementById(`gs-build-${field}`);
    if (colEl) colEl.value = hex.trim().toLowerCase();
    gsUpdateLiveRolePreview(gsReadBuilderTheme());
  }
}

async function gsSetDefaultRoleTheme(key) {
  const found = (window._roleThemeCatalog || []).find(t => t.key === key);
  if (!found) return;
  _gsSelectedDefaultThemeKey = key;
  gsRenderCatalogCards(window._roleThemeCatalog);
  gsUpdateLiveRolePreview(found);
  const lbl = document.getElementById('gs-preview-label');
  if (lbl) lbl.textContent = `Saving Default: ${found.name}...`;

  try {
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      body: JSON.stringify({ default_theme_key: key })
    });
    const saved = (res && res.settings) ? res.settings : res;
    if (saved && typeof saved === 'object') {
      try {
        localStorage.setItem('app_brand_settings', JSON.stringify(saved));
        window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), ...saved };
      } catch (_) {}
      if (window.BrandTheme) {
        if (typeof window.BrandTheme.setUserTheme === 'function') window.BrandTheme.setUserTheme('');
        window.BrandTheme.preview(null);
        window.BrandTheme.apply(saved);
      }
      if (lbl) lbl.textContent = `Active Default: ${found.name} (Saved)`;
      toast(`Theme "${found.name}" saved & applied!`, 'success');
    } else {
      if (lbl) lbl.textContent = `Selected Default: ${found.name} (Save failed — retry)`;
      toast('Could not save theme on server', 'error');
    }
  } catch (err) {
    if (lbl) lbl.textContent = `Selected Default: ${found.name}`;
    toast(err?.message || 'Failed to save default theme', 'error');
  }
}

async function gsSyncAllPanelsTheme() {
  const modeRadio = document.querySelector('input[name="s-theme-mode"]:checked');
  const chosenMode = modeRadio ? modeRadio.value : (window.__BRAND_SETTINGS__?.theme_mode || 'light');
  const chosenKey = _gsSelectedDefaultThemeKey || window.__BRAND_SETTINGS__?.default_theme_key || 'cobalt_emerald';
  try {
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      body: JSON.stringify({
        default_theme_key: chosenKey,
        theme_mode: chosenMode,
        reset_user_themes: true
      })
    });
    const saved = (res && res.settings) ? res.settings : res;
    if (saved && typeof saved === 'object') {
      try {
        localStorage.setItem('app_brand_settings', JSON.stringify(saved));
        window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), ...saved };
        if (window.__USER_THEME__) {
          window.__USER_THEME__.theme_key = '';
          delete window.__USER_THEME__.theme_mode;
        }
      } catch (_) {}
      if (typeof window.setManualThemeOverride === 'function') window.setManualThemeOverride(null);
      if (window.BrandTheme) {
        if (typeof window.BrandTheme.setUserTheme === 'function') window.BrandTheme.setUserTheme('');
        window.BrandTheme.preview(null);
        window.BrandTheme.apply(saved);
      }
      if (typeof window.applyThemePreference === 'function') window.applyThemePreference(chosenMode);
      if (window.HumexHeaderTools && typeof window.HumexHeaderTools.syncThemeToggleUi === 'function') {
        window.HumexHeaderTools.syncThemeToggleUi();
      }
      toast('Active theme & display mode synced across Owner, Agent, and Client panels!', 'success');
    }
  } catch (err) {
    toast(err?.message || 'Failed to sync panels', 'error');
  }
}

function gsPreviewRoleTheme(key) {
  const found = (window._roleThemeCatalog || []).find(t => t.key === key);
  if (!found) return;
  gsUpdateLiveRolePreview(found);
  const lbl = document.getElementById('gs-preview-label');
  if (lbl) lbl.textContent = `Live Preview: ${found.name}`;
  if (window.BrandTheme && typeof window.BrandTheme.preview === 'function') {
    window.BrandTheme.preview(found);
  }
}

function gsPreviewBuilderTheme() {
  const draft = gsReadBuilderTheme();
  gsUpdateLiveRolePreview(draft);
  const lbl = document.getElementById('gs-preview-label');
  if (lbl) lbl.textContent = `Draft Preview: ${draft.name}`;
  if (window.BrandTheme && typeof window.BrandTheme.preview === 'function') {
    window.BrandTheme.preview(draft);
  }
}

function gsResetLivePreview() {
  if (window.BrandTheme && typeof window.BrandTheme.preview === 'function') {
    window.BrandTheme.preview(null);
  }
  const active = (window._roleThemeCatalog || []).find(t => t.key === _gsSelectedDefaultThemeKey);
  if (active) gsUpdateLiveRolePreview(active);
  const lbl = document.getElementById('gs-preview-label');
  if (lbl && active) lbl.textContent = `Active Default: ${active.name}`;
}

function gsLoadRoleThemeBuilder(key) {
  const found = (window._roleThemeCatalog || []).find(t => t.key === key);
  if (!found) return;
  _gsEditingThemeKey = found.is_builtin ? '' : found.key;
  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  setVal('gs-build-name', found.is_builtin ? `${found.name} Copy` : found.name);
  setVal('gs-build-struct', found.structure_bg);
  setVal('gs-build-struct-hex', found.structure_bg);
  setVal('gs-build-table', found.structure_table_bg);
  setVal('gs-build-table-hex', found.structure_table_bg);
  setVal('gs-build-primary', found.primary_btn);
  setVal('gs-build-primary-hex', found.primary_btn);
  setVal('gs-build-warn', found.warning_btn);
  setVal('gs-build-warn-hex', found.warning_btn);
  setVal('gs-build-danger', found.danger_btn);
  setVal('gs-build-danger-hex', found.danger_btn);
  gsUpdateLiveRolePreview(found);
  toast(found.is_builtin ? `Cloned "${found.name}" into builder` : `Editing custom theme "${found.name}"`, 'info');
}

async function gsSaveCustomRoleTheme() {
  const name = document.getElementById('gs-build-name')?.value?.trim();
  if (!name) {
    toast('Please enter a Theme Name before saving to catalog.', 'error');
    document.getElementById('gs-build-name')?.focus();
    return;
  }
  const draft = gsReadBuilderTheme();
  const applyDefault = Boolean(document.getElementById('gs-build-apply-default')?.checked);
  const payload = {
    key: _gsEditingThemeKey || ('custom_' + Date.now()),
    name,
    structure_bg: draft.structure_bg,
    structure_table_bg: draft.structure_table_bg,
    primary_btn: draft.primary_btn,
    warning_btn: draft.warning_btn,
    danger_btn: draft.danger_btn,
    set_as_default: applyDefault
  };

  try {
    const res = await apiFetch('/api/settings/themes', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.success) {
      toast(applyDefault ? `Theme "${name}" saved & applied to all panels!` : `Theme "${name}" published to catalog!`, 'success');
      if (res.settings) {
        try {
          localStorage.setItem('app_brand_settings', JSON.stringify(res.settings));
          window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), ...res.settings };
        } catch (_) {}
        if (applyDefault) {
          _gsSelectedDefaultThemeKey = res.settings.default_theme_key || payload.key;
        }
        if (window.BrandTheme) {
          if (applyDefault && typeof window.BrandTheme.setUserTheme === 'function') {
            window.BrandTheme.setUserTheme('');
          }
          window.BrandTheme.preview(null);
          window.BrandTheme.apply(res.settings);
        }
      }
      await renderThemeSettings();
    } else {
      toast(res?.error || 'Failed to save theme to catalog', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to save theme', 'error');
  }
}

async function gsDeleteRoleTheme(key, name) {
  if (!(await zyConfirm(`Delete custom theme "${name}"? Users on this theme will safely fall back to the active default.`, { title: 'Delete Theme', confirmLabel: 'Delete', danger: true }))) {
    return;
  }
  try {
    const res = await apiFetch(`/api/settings/themes/${encodeURIComponent(key)}`, { method: 'DELETE' });
    if (res && res.success) {
      toast(`Custom theme "${name}" deleted`, 'success');
      if (res.settings && window.BrandTheme) {
        window.BrandTheme.apply(res.settings);
      }
      await renderThemeSettings();
    } else {
      toast(res?.error || 'Could not delete theme', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Could not delete theme', 'error');
  }
}

function previewFontFamily(fontKey) {
  if (window.BrandTheme && window.BrandTheme.fonts) {
    const def = window.BrandTheme.fonts[fontKey];
    if (def) {
      if (def.url && !document.getElementById('dynamic-google-font-' + fontKey)) {
        const link = document.createElement('link');
        link.id = 'dynamic-google-font-' + fontKey;
        link.rel = 'stylesheet';
        link.href = def.url;
        document.head.appendChild(link);
      }
      document.documentElement.style.setProperty('--app-font', def.family);
    }
  }
}

function resetDefaultLogo() {
  const def = '/static/img/humex-sms-logo.png';
  const logoInput = document.getElementById('s-logo-url');
  if (logoInput) logoInput.value = def;
  const previewImg = document.getElementById('logo-preview-img');
  if (previewImg) previewImg.src = def;
  const prevLogo = document.getElementById('preview-bar-logo');
  if (prevLogo) prevLogo.src = def;
  if (window.BrandTheme && typeof window.BrandTheme.apply === 'function') {
    window.BrandTheme.apply({ logo_url: def });
  }
  toast('Selected Official HUMAX SMS Logo. Click "Save All Settings" to apply.', 'info');
}

function setCircleLogo() {
  resetDefaultLogo();
}

// ── Logo Cropping System ──────────────────────────────────────────
let _pendingLogoOriginal = null;

function cropCurrentLogo() {
  const cur = document.getElementById('s-logo-url')?.value?.trim() || 
              document.getElementById('logo-preview-img')?.src || 
              '/static/img/humex-sms-logo.png';
  openLogoCropModal(cur, 'Current Logo');
}

async function directUploadLogo(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  if (file.size > 15 * 1024 * 1024) {
    toast('Image file too large (max 15MB)', 'error');
    e.target.value = '';
    return;
  }

  toast('Uploading picture directly into project...', 'info');
  const reader = new FileReader();
  reader.onload = async function(evt) {
    try {
      const dataUrl = evt.target.result;
      await uploadLogoData(dataUrl);
      toast('✅ Picture saved permanently inside project!', 'success');
    } catch(err) {
      toast('Upload failed: ' + err.message, 'error');
    }
    e.target.value = '';
  };
  reader.onerror = function() {
    toast('Could not read image file', 'error');
    e.target.value = '';
  };
  reader.readAsDataURL(file);
}

function handleLogoFileSelect(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  if (file.size > 12 * 1024 * 1024) {
    toast('Image file too large (max 12MB)', 'error');
    e.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = function(evt) {
    const dataUrl = evt.target.result;
    openLogoCropModal(dataUrl, file.name);
    e.target.value = '';
  };
  reader.onerror = function() {
    toast('Could not read image file', 'error');
    e.target.value = '';
  };
  reader.readAsDataURL(file);
}

function openLogoCropModal(imageUrl, filename = 'Brand Logo') {
  _pendingLogoOriginal = imageUrl;
  _isCircleMode = true;

  const modalEl = document.getElementById('modal');
  if (modalEl) modalEl.classList.add('modal-lg');

  const siteName = document.getElementById('s-site-name')?.value || 'HUMAX SMS';
  
  const title = 'Crop & Frame Logo';

  const html = `
    <div class="studio-cropper-wrap">
      <!-- Left: Workspace & Controls -->
      <div>
        <!-- Mode Switcher & Aspect presets bar -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
          <!-- Move vs Crop Mode Toggle -->
          <div class="studio-mode-pill">
            <button type="button" class="studio-mode-btn active" id="mode-btn-move" onclick="setStudioDragMode('move', this)">
              <i class="fas fa-arrows-alt"></i> <span>Pan</span>
            </button>
            <button type="button" class="studio-mode-btn" id="mode-btn-crop" onclick="setStudioDragMode('crop', this)">
              <i class="fas fa-vector-square"></i> <span>Frame</span>
            </button>
          </div>

          <!-- Stencil / Aspect Presets -->
          <div class="studio-aspect-group">
            <button type="button" class="studio-aspect-btn active" id="asp-circle" onclick="setStudioCircleMode(true, this)">
              <i class="fas fa-circle"></i> Round
            </button>
            <button type="button" class="studio-aspect-btn" id="asp-1-1" onclick="setStudioAspect(1, false, this)">
              <i class="fas fa-square"></i> 1:1
            </button>
            <button type="button" class="studio-aspect-btn" id="asp-3-1" onclick="setStudioAspect(3/1, false, this)">
              <i class="fas fa-window-maximize"></i> 3:1
            </button>
            <button type="button" class="studio-aspect-btn" id="asp-16-9" onclick="setStudioAspect(16/9, false, this)">
              <i class="fas fa-tv"></i> 16:9
            </button>
            <button type="button" class="studio-aspect-btn" id="asp-free" onclick="setStudioAspect(NaN, false, this)">
              <i class="fas fa-crop-alt"></i> Free
            </button>
          </div>
        </div>

        <!-- Main Studio Viewport (Native drag & Google Lens strictly blocked) -->
        <div class="studio-viewport cropper-circle-mode" id="studio-viewport"
             draggable="false"
             oncontextmenu="event.preventDefault(); return false;"
             ondragstart="event.preventDefault(); return false;"
             onselectstart="event.preventDefault(); return false;">
          <img id="cropper-image" src="${imageUrl}"
               draggable="false"
               oncontextmenu="event.preventDefault(); return false;"
               ondragstart="event.preventDefault(); return false;"
               alt="Logo Workspace"
               style="max-height:100%;max-width:100%;opacity:0;">
        </div>

        <!-- Zoom Slider & Control Dock -->
        <div class="studio-control-dock">
          <div class="studio-slider-wrap">
            <span style="font-size:11px;font-weight:700;color:#94a3b8;" title="Zoom Out"><i class="fas fa-search-minus"></i></span>
            <input type="range" class="studio-slider" id="studio-zoom-slider" min="0.2" max="3" step="0.01" value="1" oninput="onStudioZoomSlider(this.value)">
            <span style="font-size:11px;font-weight:700;color:#94a3b8;" title="Zoom In"><i class="fas fa-search-plus"></i></span>
            <span id="studio-zoom-val" class="studio-badge">100%</span>
          </div>

          <div style="display:flex;gap:5px;align-items:center;">
            <button type="button" class="studio-tool-btn" onclick="cropperRotate(-90)" title="Rotate Left 90°"><i class="fas fa-undo"></i> -90°</button>
            <button type="button" class="studio-tool-btn" onclick="cropperRotate(90)" title="Rotate Right 90°"><i class="fas fa-redo"></i> +90°</button>
            <button type="button" class="studio-tool-btn" onclick="cropperFlip('h')" title="Flip Horizontal"><i class="fas fa-arrows-alt-h"></i> Flip</button>
            <button type="button" class="studio-tool-btn" onclick="cropperReset()" title="Reset"><i class="fas fa-sync-alt"></i> Reset</button>
          </div>
        </div>

        <div style="font-size:11px;color:#94a3b8;margin-top:8px;display:flex;align-items:center;justify-content:flex-end;">
          <span id="cropper-dims" class="studio-badge" style="background:#0f172a;color:#38bdf8;">800 × 800 px</span>
        </div>
      </div>

      <!-- Right: Real-time Platform Previews -->
      <div>
        <div class="studio-previews-panel">
          <div style="font-size:12px;font-weight:700;color:#f8fafc;border-bottom:1px solid #1e293b;padding-bottom:8px;display:flex;align-items:center;justify-content:space-between;">
            <span><i class="fas fa-eye" style="margin-right:5px;color:var(--brand-accent,#38bdf8);"></i> Live Previews</span>
          </div>

          <!-- Header Bar Look -->
          <div class="studio-preview-card">
            <div class="studio-preview-title">
              <span>Header</span>
              <span style="font-size:9px;color:#64748b;">Top bar</span>
            </div>
            <div style="background:var(--header-gradient, linear-gradient(180deg, #1b4332 0%, #143627 50%, #081c15 100%));padding:7px 10px;border-radius:6px;display:flex;align-items:center;gap:8px;box-shadow:0 2px 6px rgba(0,0,0,0.35);">
              <div style="height:32px;width:32px;background:#fff;border-radius:50%;padding:2px;display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0;box-shadow:0 1px 3px rgba(0,0,0,0.2);">
                <img id="crop-prev-hdr" style="max-height:100%;max-width:100%;object-fit:contain;" alt="Header Preview">
              </div>
              <span style="color:var(--header-text-color,#fff);font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${siteName}</span>
            </div>
          </div>

          <!-- Sidebar Avatar Look (Circle) -->
          <div class="studio-preview-card">
            <div class="studio-preview-title">
              <span>Profile Avatar</span>
              <span style="font-size:9px;color:#64748b;">Circle</span>
            </div>
            <div style="background:#030712;padding:12px;border-radius:6px;display:flex;align-items:center;justify-content:center;border:1px dashed #1e293b;">
              <div style="width:62px;height:62px;border-radius:50%;border:2px solid var(--brand-accent,#38bdf8);overflow:hidden;background:#ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px rgba(56,189,248,0.3);padding:3px;">
                <img id="crop-prev-circle" style="max-height:100%;max-width:100%;object-fit:contain;" alt="Circle Preview">
              </div>
            </div>
          </div>

          <!-- Favicon / App Icon -->
          <div class="studio-preview-card">
            <div class="studio-preview-title">
              <span>App Icon</span>
              <span style="font-size:9px;color:#64748b;">Square</span>
            </div>
            <div style="background:#0f172a;padding:10px;border-radius:6px;display:flex;align-items:center;justify-content:center;gap:12px;">
              <div style="width:44px;height:44px;border-radius:8px;background:#ffffff;border:1px solid #334155;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:3px;box-shadow:0 2px 6px rgba(0,0,0,0.25);">
                <img id="crop-prev-square" style="max-height:100%;max-width:100%;object-fit:contain;" alt="Square Preview">
              </div>
              <div style="font-size:11px;color:#94a3b8;line-height:1.4;">
                <div style="color:#f8fafc;font-weight:600;">Browser Tab</div>
                <div style="font-size:10px;">Generated</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Footer Actions -->
    <div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid #1e293b;padding-top:14px;margin-top:16px;">
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="applyOriginalLogo()" style="color:#94a3b8;border-color:#334155;">
          <i class="fas fa-image" style="margin-right:4px;"></i> Use Original
        </button>
      </div>
      <div style="display:flex;gap:10px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()" style="border-color:#334155;color:#cbd5e1;">Cancel</button>
        <button type="button" class="btn btn-primary btn-sm" id="btn-apply-crop" onclick="applyCroppedLogo()" style="font-weight:600;padding:8px 20px;">
          <i class="fas fa-check-circle" style="margin-right:6px;"></i> Apply & Save
        </button>
      </div>
    </div>
  `;

  openModal(title, html);

  setTimeout(() => {
    initCropperInstance();
  }, 120);
}

function initCropperInstance() {
  if (window._logoCropper) {
    try { window._logoCropper.destroy(); } catch(e){}
    window._logoCropper = null;
  }

  const imgEl = document.getElementById('cropper-image');
  if (!imgEl) return;

  imgEl.setAttribute('draggable', 'false');
  imgEl.oncontextmenu = () => false;
  imgEl.ondragstart = () => false;

  if (typeof Cropper === 'undefined') {
    imgEl.style.opacity = '1';
    toast('Cropper ready', 'info');
    return;
  }

  window._logoCropper = new Cropper(imgEl, {
    aspectRatio: 1,
    viewMode: 1,
    dragMode: 'move',
    autoCropArea: 0.85,
    restore: false,
    guides: true,
    center: true,
    highlight: false,
    cropBoxMovable: true,
    cropBoxResizable: true,
    toggleDragModeOnDblclick: false,
    ready: function() {
      imgEl.style.opacity = '1';
      const vp = document.getElementById('studio-viewport');
      if (vp && _isCircleMode) vp.classList.add('cropper-circle-mode');

      try {
        const canvasData = window._logoCropper.getCanvasData();
        const initialRatio = (canvasData.width && canvasData.naturalWidth) ? 
                             (canvasData.width / canvasData.naturalWidth) : 1;
        _initialZoomRatio = initialRatio || 1;
        const slider = document.getElementById('studio-zoom-slider');
        if (slider) {
          slider.min = (initialRatio * 0.3).toFixed(3);
          slider.max = (initialRatio * 4.0).toFixed(3);
          slider.value = initialRatio.toFixed(3);
        }
      } catch(e) {}

      updateCropperPreviews();
    },
    zoom: function(e) {
      const slider = document.getElementById('studio-zoom-slider');
      const zoomBadge = document.getElementById('studio-zoom-val');
      if (slider && e.detail && e.detail.ratio) {
        slider.value = e.detail.ratio.toFixed(3);
        if (zoomBadge && _initialZoomRatio) {
          zoomBadge.textContent = Math.round((e.detail.ratio / _initialZoomRatio) * 100) + '%';
        }
      }
    },
    crop: function() {
      updateCropperPreviews();
    }
  });
}

function setStudioDragMode(mode, btn) {
  if (!window._logoCropper) return;
  window._logoCropper.setDragMode(mode);
  document.querySelectorAll('.studio-mode-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

function setStudioCircleMode(isCircle, btn) {
  _isCircleMode = !!isCircle;
  const vp = document.getElementById('studio-viewport');
  if (vp) {
    if (_isCircleMode) vp.classList.add('cropper-circle-mode');
    else vp.classList.remove('cropper-circle-mode');
  }
  if (window._logoCropper) {
    window._logoCropper.setAspectRatio(1);
  }
  document.querySelectorAll('.studio-aspect-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  updateCropperPreviews();
}

function setStudioAspect(ratio, isCircle, btn) {
  _isCircleMode = !!isCircle;
  const vp = document.getElementById('studio-viewport');
  if (vp) vp.classList.remove('cropper-circle-mode');
  if (window._logoCropper) {
    window._logoCropper.setAspectRatio(ratio);
  }
  document.querySelectorAll('.studio-aspect-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  updateCropperPreviews();
}

function onStudioZoomSlider(val) {
  if (!window._logoCropper) return;
  const num = parseFloat(val);
  const zoomBadge = document.getElementById('studio-zoom-val');
  if (zoomBadge && _initialZoomRatio) {
    zoomBadge.textContent = Math.round((num / _initialZoomRatio) * 100) + '%';
  }
  window._logoCropper.zoomTo(num);
}

function cropperRotate(deg) {
  if (window._logoCropper) window._logoCropper.rotate(deg);
}

let _cropFlipH = 1;
function cropperFlip(dir) {
  if (!window._logoCropper) return;
  _cropFlipH = -_cropFlipH;
  window._logoCropper.scaleX(_cropFlipH);
}

function cropperReset() {
  if (!window._logoCropper) return;
  _cropFlipH = 1;
  window._logoCropper.reset();
  setStudioCircleMode(true, document.getElementById('asp-circle'));
  setStudioDragMode('move', document.getElementById('mode-btn-move'));
}

function updateCropperPreviews() {
  if (!window._logoCropper) return;
  try {
    const data = window._logoCropper.getData(true);
    const dimsEl = document.getElementById('cropper-dims');
    if (dimsEl) {
      dimsEl.textContent = `${Math.round(data.width)} × ${Math.round(data.height)} px`;
    }

    const canvas = window._logoCropper.getCroppedCanvas({
      maxWidth: 300,
      maxHeight: 300,
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'medium'
    });
    if (!canvas) return;

    let finalCanvas = canvas;
    if (_isCircleMode) {
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const ctx = c.getContext('2d');
      ctx.beginPath();
      ctx.arc(c.width / 2, c.height / 2, Math.min(c.width, c.height) / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(canvas, 0, 0);
      finalCanvas = c;
    }

    const url = finalCanvas.toDataURL('image/png');
    const pHdr = document.getElementById('crop-prev-hdr');
    const pCir = document.getElementById('crop-prev-circle');
    const pSqr = document.getElementById('crop-prev-square');
    if (pHdr) pHdr.src = url;
    if (pCir) pCir.src = url;
    if (pSqr) pSqr.src = url;
  } catch(e) {}
}

async function applyCroppedLogo() {
  if (!window._logoCropper) {
    applyOriginalLogo();
    return;
  }

  const applyBtn = document.getElementById('btn-apply-crop');
  if (applyBtn) {
    applyBtn.disabled = true;
    applyBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing & Uploading...';
  }

  try {
    let canvas = window._logoCropper.getCroppedCanvas({
      maxWidth: 480,
      maxHeight: 480,
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'high'
    });

    if (!canvas) throw new Error('Could not generate cropped image');

    if (_isCircleMode) {
      const circleCanvas = document.createElement('canvas');
      circleCanvas.width = canvas.width;
      circleCanvas.height = canvas.height;
      const ctx = circleCanvas.getContext('2d');
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(canvas, 0, 0);
      canvas = circleCanvas;
    }

    const base64Data = canvas.toDataURL('image/png');
    await uploadLogoData(base64Data);
    closeModal();
  } catch(err) {
    console.error('Crop save error:', err);
    toast('Failed to apply cropped logo: ' + err.message, 'error');
    if (applyBtn) {
      applyBtn.disabled = false;
      applyBtn.innerHTML = '<i class="fas fa-check-circle"></i> Apply & Save';
    }
  }
}

async function applyOriginalLogo() {
  if (!_pendingLogoOriginal) return;
  toast('Uploading original logo...', 'info');
  try {
    const optimized = await optimizeBase64Image(_pendingLogoOriginal, 480);
    await uploadLogoData(optimized);
    closeModal();
  } catch(err) {
    toast('Failed to upload logo: ' + err.message, 'error');
  }
}

async function optimizeBase64Image(dataUrl, maxDim = 480) {
  return new Promise((resolve) => {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image')) {
      return resolve(dataUrl);
    }
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      const scale = Math.min(maxDim / Math.max(width, 1), maxDim / Math.max(height, 1), 1);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
      const cvs = document.createElement('canvas');
      cvs.width = width;
      cvs.height = height;
      const ctx = cvs.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(cvs.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function uploadLogoData(base64Data) {
  const prevLogo = document.getElementById('preview-bar-logo');
  const previewImg = document.getElementById('logo-preview-img');
  if (previewImg) previewImg.src = base64Data;
  if (prevLogo) prevLogo.src = base64Data;

  const optimizedData = await optimizeBase64Image(base64Data, 480);

  const res = await apiFetch('/api/settings/upload-logo', {
    method: 'POST',
    body: JSON.stringify({ image: optimizedData })
  });

  if (res && res.success && res.logo_url) {
    const sLogo = document.getElementById('s-logo-url');
    if (sLogo) sLogo.value = res.logo_url;
    if (previewImg) previewImg.src = res.logo_url;
    if (prevLogo) prevLogo.src = res.logo_url;
    toast('✅ Logo uploaded successfully!', 'success');
    if (window.BrandTheme) {
      window.BrandTheme.apply({ logo_url: res.logo_url });
    }
  } else {
    throw new Error(res?.error || 'Server rejected logo upload');
  }
}

async function saveSettings(event) {
  if (event) event.preventDefault();

  try {
    const payload = {};

    const siteNameEl = document.getElementById('s-site-name');
    if (siteNameEl) payload.site_name = siteNameEl.value.trim() || 'HUMAX SMS';

    const taglineEl = document.getElementById('s-tagline');
    if (taglineEl) payload.tagline = taglineEl.value.trim();

    const logoEl = document.getElementById('s-logo-url');
    if (logoEl) payload.logo_url = logoEl.value.trim() || '/static/img/humex-sms-logo.png';

    const footerEl = document.getElementById('s-footer-text');
    if (footerEl) {
      const sn = payload.site_name || window.__BRAND_SETTINGS__?.site_name || 'HUMAX SMS';
      payload.footer_text = footerEl.value.trim() || `© ${new Date().getFullYear()} ${sn}. All rights reserved.`;
    }

    if (document.getElementById('gs-role-catalog-grid')) {
      payload.default_theme_key = _gsSelectedDefaultThemeKey || 'cobalt_emerald';
    }
    const modeRadio = document.querySelector('input[name="s-theme-mode"]:checked');
    if (modeRadio) payload.theme_mode = modeRadio.value || 'light';

    const fontEl = document.getElementById('s-font-family');
    if (fontEl) payload.font_family = fontEl.value || 'system';

    const otpLimitEl = document.getElementById('s-otp-limit');
    if (otpLimitEl) payload.otp_limit = parseInt(otpLimitEl.value, 10) || 5;

    const payoutRateEl = document.getElementById('s-payout-rate');
    if (payoutRateEl) payload.payout_rate = parseFloat(payoutRateEl.value) || 0.85;

    const minPayoutEl = document.getElementById('s-min-payout');
    if (minPayoutEl) payload.min_payout = parseFloat(minPayoutEl.value) || 50;

    const currencyEl = document.getElementById('s-currency');
    if (currencyEl) payload.default_currency = currencyEl.value || 'USD';

    const tzEl = document.getElementById('s-timezone');
    if (tzEl) payload.timezone = tzEl.value || 'UTC';

    const adminEmailEl = document.getElementById('s-admin-email');
    if (adminEmailEl) payload.admin_email = adminEmailEl.value.trim();

    const maintEl = document.getElementById('s-maintenance');
    if (maintEl) payload.maintenance_mode = Boolean(maintEl.checked);

    const paytermsEl = document.getElementById('s-payterms');
    if (paytermsEl) {
      const paytermsList = paytermsEl.value.split(',').map(s => s.trim()).filter(Boolean);
      if (!paytermsList.length) {
        toast('Master Payterm List cannot be empty (e.g. Weekly, Monthly).', 'error');
        return;
      }
      payload.payterms = paytermsList;
    }

    const agModeEl = document.getElementById('s-agent-alloc-mode');
    if (agModeEl) {
      payload.agent_alloc_mode = agModeEl.value || 'request';
      payload.agent_alloc_daily_limit = Math.max(0, parseInt(document.getElementById('s-agent-alloc-daily')?.value, 10) || 0);
      payload.agent_alloc_total_limit = Math.max(0, parseInt(document.getElementById('s-agent-alloc-total')?.value, 10) || 0);
    }
    const clModeEl = document.getElementById('s-client-alloc-mode');
    if (clModeEl) {
      payload.client_alloc_mode = clModeEl.value || 'request';
      payload.client_alloc_daily_limit = Math.max(0, parseInt(document.getElementById('s-client-alloc-daily')?.value, 10) || 0);
      payload.client_alloc_total_limit = Math.max(0, parseInt(document.getElementById('s-client-alloc-total')?.value, 10) || 0);
    }
    const allowAgAllocEl = document.getElementById('s-allow-ag-alloc');
    if (allowAgAllocEl) {
      payload.allow_agent_alloc_config = allowAgAllocEl.checked !== false;
    }

    const fxEl = document.getElementById('s-usd-to-pkr');
    if (fxEl) {
      const fxVal = parseFloat(fxEl.value);
      if (!Number.isFinite(fxVal) || fxVal <= 0 || fxVal > 100000) {
        toast('USD to PKR FX rate must be between 0.01 and 100,000.', 'error');
        return;
      }
      payload.usd_to_pkr_rate = Math.round(fxVal * 100) / 100;
    }
    const minPkrEl = document.getElementById('s-min-payout-pkr');
    if (minPkrEl && minPkrEl.value !== '') {
      const mpPkr = parseFloat(minPkrEl.value);
      if (!Number.isFinite(mpPkr) || mpPkr < 0) {
        toast('Client Minimum Payout (PKR) must be 0 or greater.', 'error');
        return;
      }
      payload.min_payout_pkr = Math.round(mpPkr * 100) / 100;
    }
    const mcStart = document.getElementById('s-mc-start')?.value || '';
    const mcHoldRaw = document.getElementById('s-mc-hold')?.value;
    const mcHold = (mcHoldRaw !== '' && mcHoldRaw != null && Number.isFinite(Number(mcHoldRaw))) ? Math.max(0, Math.min(90, Math.round(Number(mcHoldRaw)))) : 5;
    if (mcStart) {
      payload.monthly_cycle = { anchor_start_date: mcStart, start_date: mcStart, cycle_days: 30, hold_days: mcHold, auto_advance: true };
    }

    const result = await apiFetch('/api/settings', { method: 'POST', body: JSON.stringify(payload) });

    if (result) {
      toast('Settings saved successfully!', 'success');
      const savedSettings = (result && result.settings) ? result.settings : result;
      try {
        let bs = JSON.parse(localStorage.getItem('app_brand_settings') || '{}');
        bs = { ...bs, ...savedSettings };
        localStorage.setItem('app_brand_settings', JSON.stringify(bs));
        window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), ...savedSettings };
        if ('theme_mode' in payload) {
          if (window.__USER_THEME__) {
            delete window.__USER_THEME__.theme_mode;
          }
          if (typeof window.setManualThemeOverride === 'function') {
            window.setManualThemeOverride(null);
          }
        }
      } catch (e) {}

      if ('theme_mode' in payload && typeof window.applyThemePreference === 'function') {
        window.applyThemePreference(savedSettings.theme_mode || payload.theme_mode);
      }
      if (window.BrandTheme) {
        if ('default_theme_key' in payload && typeof window.BrandTheme.setUserTheme === 'function') {
          window.BrandTheme.setUserTheme('');
        }
        window.BrandTheme.preview(null);
        window.BrandTheme.apply(savedSettings);
        if (typeof window.BrandTheme.syncMaintenanceNotice === 'function') {
          window.BrandTheme.syncMaintenanceNotice(Boolean(savedSettings.maintenance_mode));
        }
      }
      if (typeof window.zySyncMaintUi === 'function') {
        window.zySyncMaintUi(Boolean(savedSettings.maintenance_mode));
      }
      if (window.HumexHeaderTools && typeof window.HumexHeaderTools.syncThemeToggleUi === 'function') {
        window.HumexHeaderTools.syncThemeToggleUi();
      }
      if (typeof window.zyUpdateClockLive === 'function') {
        window.zyUpdateClockLive();
      }
      zyUpdateFxPreview();
      if (Array.isArray(savedSettings.theme_catalog)) {
        window._roleThemeCatalog = savedSettings.theme_catalog;
        gsRenderCatalogCards(savedSettings.theme_catalog);
      }
      const activeAfterSave = (window._roleThemeCatalog || []).find(t => t.key === (savedSettings.default_theme_key || _gsSelectedDefaultThemeKey));
      const lbl = document.getElementById('gs-preview-label');
      if (lbl && activeAfterSave) lbl.textContent = `Active Default: ${activeAfterSave.name}`;
    } else {
      toast('Failed to save settings', 'error');
    }
  } catch (err) {
    console.error('Save settings error:', err);
    toast('Error: ' + err.message, 'error');
  }
}

function zyUpdateFxPreview() {
  const fxVal = parseFloat(document.getElementById('s-usd-to-pkr')?.value);
  const badgeEl = document.getElementById('s-fx-preview-badge');
  const textEl = document.getElementById('s-fx-preview-text');
  if (Number.isFinite(fxVal) && fxVal > 0) {
    if (badgeEl) badgeEl.textContent = `1 USD = Rs. ${zyFmtMoney(fxVal, 2)} PKR`;
    if (textEl) textEl.textContent = `Used across Agent Client Rate Set margin caps and Client PKR conversion ($0.01 USD ≈ Rs. ${zyFmtMoney((0.01 * fxVal), 4)} PKR).`;
  } else {
    if (badgeEl) badgeEl.textContent = 'Invalid FX Rate';
  }
}

async function zySaveFxRateOnly() {
  const fxEl = document.getElementById('s-usd-to-pkr');
  const minPkrEl = document.getElementById('s-min-payout-pkr');
  const fxVal = parseFloat(fxEl?.value);
  if (!Number.isFinite(fxVal) || fxVal <= 0 || fxVal > 100000) {
    toast('USD to PKR FX rate must be between 0.01 and 100,000.', 'error');
    return;
  }
  const body = { usd_to_pkr_rate: Math.round(fxVal * 100) / 100 };
  if (minPkrEl && minPkrEl.value !== '') {
    const mpPkr = parseFloat(minPkrEl.value);
    if (!Number.isFinite(mpPkr) || mpPkr < 0) {
      toast('Client Minimum Payout (PKR) must be 0 or greater.', 'error');
      return;
    }
    body.min_payout_pkr = Math.round(mpPkr * 100) / 100;
  }
  const btn = document.getElementById('s-save-fx-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Saving...'; }
  try {
    const res = await apiFetch('/api/settings', { method: 'POST', body: JSON.stringify(body) });
    if (res && !res.error) {
      try {
        let bs = JSON.parse(localStorage.getItem('app_brand_settings') || '{}');
        bs = { ...bs, ...body };
        localStorage.setItem('app_brand_settings', JSON.stringify(bs));
        if (window.__BRAND_SETTINGS__) window.__BRAND_SETTINGS__ = { ...window.__BRAND_SETTINGS__, ...body };
      } catch (_) {}
      zyUpdateFxPreview();
      toast(`FX Rate updated: 1 USD = Rs. ${zyFmtMoney(body.usd_to_pkr_rate, 4)} PKR`, 'success');
    } else {
      toast(res?.error || 'Failed to update FX rate', 'error');
    }
  } catch (err) {
    toast('Failed to update FX rate: ' + (err.message || 'Error'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Update FX Rate'; }
  }
}

async function zySaveMonthlyCycleOnly() {
  const start_date = document.getElementById('s-mc-start')?.value || '';
  const holdRaw = document.getElementById('s-mc-hold')?.value;
  const hold_days = (holdRaw !== '' && holdRaw != null && Number.isFinite(Number(holdRaw))) ? Math.max(0, Math.min(90, Math.round(Number(holdRaw)))) : 5;
  if (!start_date) {
    toast('Cycle Start Date is required.', 'error');
    return;
  }
  const btn = document.getElementById('s-save-mc-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Saving...'; }
  try {
    const res = await apiFetch('/api/monthly-cycle', {
      method: 'POST',
      body: JSON.stringify({ anchor_start_date: start_date, start_date, cycle_days: 30, hold_days, auto_advance: true })
    });
    if (res && res.success) {
      const m = res.monthly_cycle;
      zySyncMonthlyCycleInputs('s-mc');
      toast(`Auto 30-Day Monthly Cycle saved: ${m.start_date} → ${m.end_date} · Hold ${m.hold_days}d (Clears ${m.clear_date})`, 'success');
    } else {
      toast(res?.error || 'Failed to save Monthly Cycle', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to save Monthly Cycle', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Save Monthly Cycle'; }
  }
}

function previewTimezoneChange(tz) {
  try {
    let bs = JSON.parse(localStorage.getItem('app_brand_settings') || '{}');
    bs.timezone = tz;
    localStorage.setItem('app_brand_settings', JSON.stringify(bs));
    if (window.__BRAND_SETTINGS__) window.__BRAND_SETTINGS__.timezone = tz;
    if (typeof window.zyUpdateClockLive === 'function') {
      window.zyUpdateClockLive();
    }
  } catch (e) {}
}

async function clearAllNotifications() {
  if (!(await zyConfirm('Are you sure you want to clear ALL user notifications? This cannot be undone.', { title: 'Clear All Notifications', confirmLabel: 'Clear All', danger: true }))) return;
  try {
    const res = await apiFetch('/api/notifications/clear?clear_all=true', {
      method: 'POST',
      body: JSON.stringify({ clear_all: true })
    });
    if (res && res.success) {
      toast('Notifications cleared successfully', 'success');
    } else {
      toast(res?.error || 'Failed to clear notifications', 'error');
    }
  } catch (err) {
    toast(err.message || 'Error clearing notifications', 'error');
  }
}

async function clearFirewallEvents() {
  if (!(await zyConfirm('Are you sure you want to clear ALL firewall security event logs?', { title: 'Clear Firewall Logs', confirmLabel: 'Clear All', danger: true }))) return;
  try {
    const res = await apiFetch('/api/firewall/events/clear', { method: 'POST' });
    if (res && res.success) {
      toast('Firewall security logs cleared successfully', 'success');
    } else {
      toast(res?.error || 'Failed to clear firewall events', 'error');
    }
  } catch (err) {
    toast(err.message || 'Error clearing firewall events', 'error');
  }
}

// ─── SECURITY SETTINGS ────────────────────────────────────────────
async function renderSecuritySettings() {
  try {
    const data = await apiFetch('/api/settings') || {};

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Security Settings</div></div>
      </div>
      <div class="two-col">
        <div class="card">
          <div class="card-header"><div class="card-title">Credentials &amp; Two-Factor Auth</div></div>
          <p class="text-muted fs-12" style="margin-bottom:0;">Manage your Owner login password, TOTP 2FA authenticator setup, and personal audit history from <strong>My Profile</strong> in the sidebar.</p>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Session Settings</div></div>
          <div class="form-group"><label class="form-label">Session Timeout (minutes)</label>
            <input type="number" min="5" value="${data.session_timeout || 60}" id="sec-timeout"></div>
          <div class="form-group"><label class="form-label">Max Concurrent Sessions</label>
            <input type="number" min="1" value="${data.max_sessions || 3}" id="sec-sessions"></div>
          <div class="form-actions">
            <button class="btn btn-primary" onclick="saveSecuritySettings()"><i class="fas fa-save"></i> Save</button>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    console.error('Security settings error:', err);
    toast('Failed to load security settings', 'error');
  }
}

async function saveSecuritySettings() {
  try {
    const payload = {
      session_timeout: parseInt(document.getElementById('sec-timeout').value, 10) || 60,
      max_sessions: parseInt(document.getElementById('sec-sessions').value, 10) || 3
    };

    const result = await apiFetch('/api/settings', { method: 'POST', body: JSON.stringify(payload) });

    if (result && (result.success || result.session_timeout !== undefined)) {
      try {
        if (window.__BRAND_SETTINGS__) window.__BRAND_SETTINGS__.session_timeout = payload.session_timeout;
        const cached = JSON.parse(localStorage.getItem('app_brand_settings') || '{}');
        cached.session_timeout = payload.session_timeout;
        localStorage.setItem('app_brand_settings', JSON.stringify(cached));
        if (window.HumexAuth && typeof window.HumexAuth.syncSessionTimeout === 'function') {
          window.HumexAuth.syncSessionTimeout();
        }
      } catch (_) {}
      toast('Security settings saved', 'success');
    } else {
      toast(result?.error || 'Failed to save settings', 'error');
    }
  } catch (err) {
    console.error('Save security settings error:', err);
    toast('Error: ' + err.message, 'error');
  }
}

// ─── BACKUP & RESTORE ─────────────────────────────────────────────
function renderBackupRestore() {
  const c = document.getElementById('page-content');
  c.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Backup &amp; Restore</div><div class="page-subtitle">Full system export — every client, agent, number, and log</div></div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-header"><div class="card-title">Create Backup</div></div>
        <p class="text-secondary" style="margin-bottom:16px;">Downloads a single .zip containing everything: numbers, clients, agents, SMS logs, settings, rate cards, audit logs — the entire <span class="monospace">data/</span> folder.</p>
        <div class="form-actions">
          <button class="btn btn-primary" onclick="doBackup()" id="backup-btn"><i class="fas fa-download"></i> Download Backup</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">Restore</div></div>
        <p class="text-secondary" style="margin-bottom:16px;">Upload a backup .zip (from this same panel) to restore all data — useful when moving to a new server: install the script fresh, then restore your last backup here.</p>
        <div style="background:rgba(210,153,34,0.1);border:1px solid rgba(210,153,34,0.25);border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:12px;">
          <i class="fas fa-triangle-exclamation" style="color:var(--yellow-light);"></i>
          This <strong>overwrites</strong> all current data. A safety copy of what's there now is kept automatically before restoring.
        </div>
        <div class="upload-zone" onclick="document.getElementById('restore-file-input').click()">
          <i class="fas fa-cloud-arrow-up"></i>
          <p>Click to select backup .zip file</p>
          <small>Only accepts backups exported from this panel</small>
        </div>
        <input type="file" id="restore-file-input" accept=".zip" style="display:none" onchange="handleRestoreFile(this)">
        <div id="restore-result" style="margin-top:14px;"></div>
      </div>
    </div>
  `;
}

async function doBackup() {
  const btn = document.getElementById('backup-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Preparing backup...'; }
  try {
    const token = getAuthToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['X-Session-Token'] = token;
    }
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    const response = await fetch('/api/backup/export' + query, {
      method: 'GET',
      credentials: 'include',
      headers
    });
    if (!response.ok) {
      let msg = 'Export failed';
      try {
        const errJson = await response.json();
        if (errJson && errJson.error) msg = errJson.error;
        else if (errJson && errJson.message) msg = errJson.message;
      } catch (_) {}
      if (response.status === 401) {
        msg = 'Unauthorized. Please log in again to export backup.';
      }
      throw new Error(msg);
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename=(?:["']?)([^"';]+)(?:["']?)/);
    const sitePrefix = ((window.__BRAND_SETTINGS__?.site_name) || 'humax_sms').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'humax_sms';
    const filename = match ? match[1].replace(/['"]/g, '').trim() : `${sitePrefix}_backup_${new Date().toISOString().split('T')[0]}.zip`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('✅ Backup downloaded', 'success');
  } catch (err) {
    console.error('Backup error:', err);
    toast('Failed to create backup: ' + (err.message || 'Export error'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-download"></i> Download Backup'; }
  }
}

async function handleRestoreFile(input) {
  const file = input.files?.[0];
  if (!file) return;
  if (!(await zyConfirm(`This will overwrite ALL current data with the contents of "${file.name}". Continue?`, { title: 'Restore System Backup', confirmLabel: 'Restore', danger: true }))) {
    input.value = '';
    return;
  }

  const result = document.getElementById('restore-result');
  result.innerHTML = `<div class="flex-center gap-2"><div class="spinner"></div> Restoring from ${escapeHtml(file.name)}...</div>`;

  const form = new FormData();
  form.append('file', file);
  try {
    const token = getAuthToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['X-Session-Token'] = token;
    }
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    const response = await fetch('/api/backup/restore' + query, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: form
    });
    const d = await response.json();
    if (!response.ok) throw new Error(d.error || d.detail || 'Restore failed');
    result.innerHTML = `<div class="alert alert-success">✅ Restored ${Number(d.restored_files) || 0} file(s) successfully. Reloading...</div>`;
    toast('✅ Restore complete', 'success');
    setTimeout(() => window.location.reload(), 1500);
  } catch (err) {
    console.error('Restore error:', err);
    result.innerHTML = `<div class="alert alert-danger">Failed: ${escapeHtml(err.message)}</div>`;
    toast('Restore failed: ' + err.message, 'error');
  }
  input.value = '';
}

// ─── SERVICES MANAGER ────────────────────────────────────────────
async function renderServicesManager() {
  try {
    const data = await apiFetch('/api/services') || [];

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Services Manager</div>
        <div class="page-subtitle">Manage OTP service labels &amp; icons (rates are controlled dynamically via Ranges &amp; Client Rate Set)</div></div>
        <div class="page-actions">
          <button class="btn btn-primary btn-sm" onclick="openAddServiceModal()"><i class="fas fa-plus"></i> Add Service</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
        <button class="btn btn-primary btn-sm" onclick="loadPage('services-manager')"><i class="fas fa-mobile-screen"></i> Services Manager</button>
        <button class="btn btn-outline btn-sm" onclick="loadPage('cli-manager')"><i class="fas fa-terminal"></i> CLI Routes Manager</button>
      </div>
      <div class="card">
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;padding:8px 0;">
          ${data.length ? data.map(s => `
            <div class="stat-card" style="border-left:4px solid ${escapeHtml(s.color || '#334155')};position:relative;">
              <div class="stat-icon" style="background:${escapeHtml(s.color || '#334155')}22;color:${escapeHtml(s.color || '#334155')}">
                <i class="${escapeHtml(s.icon || 'fas fa-mobile-screen')}"></i>
              </div>
              <div style="flex:1;padding-right:76px;">
                <div class="stat-label" style="font-size:15px;font-weight:700;">${escapeHtml(s.name || '—')}</div>
                <div class="text-muted fs-12" style="margin-top:4px;">${escapeHtml(s.description || 'OTP Service Tag')}</div>
              </div>
              <div style="position:absolute;top:12px;right:12px;display:flex;gap:6px;align-items:center;">
                <span class="badge badge-${s.active !== false ? 'green' : 'red'}">${s.active !== false ? 'Active' : 'Inactive'}</span>
                <button class="btn-icon" onclick="openEditServiceModal(${Number(s.id)})" title="Edit Service"><i class="fas fa-pen"></i></button>
                <button class="btn-icon text-danger" onclick="deleteService(${Number(s.id)})" title="Delete Service"><i class="fas fa-trash"></i></button>
              </div>
            </div>
          `).join('') : '<div class="empty-state" style="grid-column:1/-1;"><i class="fas fa-mobile-screen"></i><p>No services configured yet</p></div>'}
        </div>
      </div>
    `;
  } catch (err) {
    console.error('Services manager error:', err);
    toast('Failed to load services', 'error');
  }
}

function openAddServiceModal() {
  openModal('Add New Service', `
    <form id="add-service-form" onsubmit="submitAddService(event)">
      <div class="form-row">
        <div class="form-group"><label class="form-label">Service Name *</label>
          <input id="svc-name" placeholder="e.g. WhatsApp, Google" required></div>
        <div class="form-group"><label class="form-label">Icon (FontAwesome class)</label>
          <input id="svc-icon" placeholder="fab fa-whatsapp" value="fas fa-mobile-screen"></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Color (hex)</label>
          <input id="svc-color" type="color" value="#334155"></div>
        <div class="form-group"><label class="form-label">Description</label>
          <input id="svc-desc" placeholder="Brief description"></div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="svc-submit-btn"><i class="fas fa-plus"></i> Add Service</button>
      </div>
    </form>
  `);
}

async function submitAddService(event) {
  event.preventDefault();

  try {
    const name = document.getElementById('svc-name').value.trim();
    if (!name) {
      toast('Service name is required', 'error');
      return;
    }

    const btn = document.getElementById('svc-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Adding...';
    }

    const payload = {
      name,
      icon: document.getElementById('svc-icon').value.trim() || 'fas fa-mobile-screen',
      color: document.getElementById('svc-color').value || '#334155',
      description: document.getElementById('svc-desc').value.trim() || ''
    };

    const result = await apiFetch('/api/services', { method: 'POST', body: JSON.stringify(payload) });

    if (result && result.id) {
      closeModal();
      toast(`Service "${name}" added`, 'success');
      renderServicesManager();
    } else {
      toast(result?.error || 'Failed to add service', 'error');
    }
  } catch (err) {
    console.error('Add service error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('svc-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-plus"></i> Add Service';
    }
  }
}

// ─── CLI MANAGER ──────────────────────────────────────────────────
async function renderCliManager() {
  try {
    const cliData = await apiFetch('/api/cli-routes') || [];
    const rows = Array.isArray(cliData) ? cliData : [];

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">CLI Manager</div>
        <div class="page-subtitle">Clean Caller Line Identity (CLI) directory (rates are managed separately via Ranges &amp; Client Rate Set)</div></div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="exportCli()"><i class="fas fa-file-csv"></i> Export CSV</button>
          <button class="btn btn-primary btn-sm" onclick="openAddCliModal()"><i class="fas fa-plus"></i> Add CLI</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
        <button class="btn btn-outline btn-sm" onclick="loadPage('services-manager')"><i class="fas fa-mobile-screen"></i> Services Manager</button>
        <button class="btn btn-primary btn-sm" onclick="loadPage('cli-manager')"><i class="fas fa-terminal"></i> CLI Routes Manager</button>
      </div>
      <div class="card">
        <div class="filters-bar" style="margin-bottom:12px;">
          <input id="cli-search" placeholder="Search CLI, country or description…" onkeyup="if(event.key==='Enter')searchCli()">
          <select id="cli-status-filter" onchange="searchCli()">
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button type="button" class="btn btn-outline btn-sm" onclick="searchCli()"><i class="fas fa-search"></i> Search</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="resetCliFilters()"><i class="fas fa-rotate-left"></i> Reset</button>
        </div>
        ${buildTable(
          ['#', 'CLI Number', 'Country', 'Description', 'Status', 'Actions'],
          rows.map(cl => [
            `<span class="monospace fw-600">#${Number(cl.id) || '—'}</span>`,
            `<span class="monospace fw-600">${escapeHtml(cl.cli || '—')}</span>`,
            escapeHtml(cl.country || '—'),
            escapeHtml(cl.description || '—'),
            statusBadge(cl.status),
            `<div style="display:inline-flex;gap:4px;align-items:center;">
              <button class="btn btn-outline btn-sm" onclick="openEditCliModal(${Number(cl.id)})" title="Edit CLI"><i class="fas fa-pen"></i></button>
              <button class="btn btn-${cl.status === 'active' ? 'warning' : 'success'} btn-sm" onclick="toggleCliRoute(${Number(cl.id)},'${escapeHtml(cl.status || 'active')}')" title="${cl.status === 'active' ? 'Deactivate' : 'Activate'}">
                <i class="fas fa-${cl.status === 'active' ? 'pause' : 'play'}"></i>
              </button>
              <button class="btn btn-danger btn-sm" onclick="deleteCliRoute(${Number(cl.id)})" title="Delete CLI"><i class="fas fa-trash"></i></button>
            </div>`
          ]),
          { id: 'tbl-cli-manager', title: 'CLI Routes', toolbar: true }
        )}
      </div>
    `;
  } catch (err) {
    console.error('CLI manager error:', err);
    toast('Failed to load CLI routes', 'error');
  }
}

function openAddCliModal() {
  openModal('Add New CLI', `
    <form id="add-cli-form" onsubmit="submitAddCli(event)">
      <div class="form-group"><label class="form-label">CLI Number *</label>
        <input id="cli-num" placeholder="e.g. WhatsApp or +12025551234" required></div>
      <div class="form-group"><label class="form-label">Country</label>
        <input id="cli-country" placeholder="e.g. US, UK, PK"></div>
      <div class="form-group"><label class="form-label">Description</label>
        <input id="cli-desc" placeholder="Brief description"></div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="cli-submit-btn"><i class="fas fa-plus"></i> Add CLI</button>
      </div>
    </form>
  `);
}

async function submitAddCli(event) {
  event.preventDefault();

  try {
    const cli = document.getElementById('cli-num').value.trim();
    if (!cli) {
      toast('CLI number is required', 'error');
      return;
    }

    const btn = document.getElementById('cli-submit-btn');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Adding...';
    }

    const payload = {
      cli,
      country: document.getElementById('cli-country').value.trim(),
      description: document.getElementById('cli-desc').value.trim() || ''
    };

    const result = await apiFetch('/api/cli-routes', { method: 'POST', body: JSON.stringify(payload) });

    if (result && result.id) {
      closeModal();
      toast(`CLI "${cli}" added`, 'success');
      renderCliManager();
    } else {
      toast(result?.error || 'Failed to add CLI', 'error');
    }
  } catch (err) {
    console.error('Add CLI error:', err);
    toast('Error: ' + err.message, 'error');
  } finally {
    const btn = document.getElementById('cli-submit-btn');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-plus"></i> Add CLI';
    }
  }
}

function openEditCliModal(id) {
  apiFetch('/api/cli-routes').then(data => {
    const cl = (data || []).find(c => Number(c.id) === Number(id));
    if (!cl) { toast('CLI not found', 'error'); return; }
    openModal('Edit CLI', `
      <form id="edit-cli-form" onsubmit="submitEditCli(event, ${Number(id)})">
        <div class="form-group"><label class="form-label">CLI Number *</label>
          <input id="ecli-num" value="${escapeHtml(cl.cli || '')}" required></div>
        <div class="form-group"><label class="form-label">Country</label>
          <input id="ecli-country" value="${escapeHtml(cl.country || '')}"></div>
        <div class="form-group"><label class="form-label">Description</label>
          <input id="ecli-desc" value="${escapeHtml(cl.description || '')}"></div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary" id="ecli-submit-btn"><i class="fas fa-check"></i> Save</button>
        </div>
      </form>
    `);
  }).catch(() => toast('Failed to load CLI', 'error'));
}

async function submitEditCli(event, id) {
  event.preventDefault();
  const cli = document.getElementById('ecli-num')?.value.trim();
  if (!cli) { toast('CLI number is required', 'error'); return; }
  const btn = document.getElementById('ecli-submit-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Saving...'; }
  try {
    const payload = {
      cli,
      country: document.getElementById('ecli-country').value.trim(),
      description: document.getElementById('ecli-desc').value.trim()
    };
    const result = await apiFetch(`/api/cli-routes/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    if (result && !result.error) {
      closeModal();
      toast('CLI updated', 'success');
      renderCliManager();
    } else {
      toast(result?.error || 'Failed to update CLI', 'error');
    }
  } catch (err) {
    toast('Error: ' + err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Save'; }
  }
}

async function toggleCliRoute(id, currentStatus) {
  const ui = window.ZyInstantUi;
  const run = async () => {
    try {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
      const res = await apiFetch(`/api/cli-routes/${id}`, { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
      if (res && !res.error) {
        toast(`CLI ${newStatus === 'active' ? 'activated' : 'deactivated'}`, 'success');
        if (ui) await ui.preserveScroll(() => renderCliManager());
        else renderCliManager();
      } else {
        toast(res?.error || 'Failed to update CLI status', 'error');
      }
    } catch (err) {
      toast('Failed to update CLI status', 'error');
    }
  };
  if (ui) return ui.withRowAction(null, run, { lockKey: `cli-toggle-${id}`, silentError: true });
  return run();
}

async function deleteCliRoute(id) {
  if (!(await zyConfirm('Delete this CLI number?', { title: 'Delete CLI', confirmLabel: 'Delete', danger: true }))) return;
  try {
    const res = await apiFetch(`/api/cli-routes/${id}`, { method: 'DELETE' });
    if (res && !res.error) {
      toast('CLI deleted', 'warning');
      renderCliManager();
    } else {
      toast(res?.error || 'Failed to delete CLI', 'error');
    }
  } catch (err) {
    toast('Failed to delete CLI', 'error');
  }
}


// ─── NUMBER TRANSFERS LOG ─────────────────────────────────────────
async function renderNumberTransfersLog(page = 1) {
  try {
    const data = await apiFetch(`/api/number-transfers?page=${page}&limit=20`);

    const c = document.getElementById('page-content');
    c.innerHTML = `
      <div class="page-header">
        <div><div class="page-title">Number Transfer History</div>
        <div class="page-subtitle">Complete log of all number transfers</div></div>
        <div class="page-actions">
          <button class="btn btn-outline btn-sm" onclick="toast('Exporting...', 'info')"><i class="fas fa-download"></i> Export CSV</button>
        </div>
      </div>
      ${renderOwnerHubTabs('history', 'number-transfers-log')}
      <div class="card">
        ${buildTable(
          ['#', 'From', 'Role', 'To', 'Role', 'Count', 'Service', 'Notes', 'Time', 'Status'],
          (data?.data || []).map(t => [
            t.id || '—',
            `<strong>${zyEsc(t.from_username || '—')}</strong>`,
            `<span class="badge badge-${(t.from_role === 'Owner' || t.from_role === 'Admin') ? 'purple' : 'cyan'}">${zyEsc(t.from_role || '—')}</span>`,
            `<strong>${zyEsc(t.to_username || '—')}</strong>`,
            `<span class="badge badge-${t.to_role === 'Agent' ? 'cyan' : 'green'}">${zyEsc(t.to_role || '—')}</span>`,
            `<span class="badge badge-blue">${t.count || 0}</span>`,
            zyEsc(t.range_name || t.service || '—'),
            zyEsc(t.notes || '—'),
            fmtShort(t.timestamp),
            statusBadge(t.status)
          ])
        )}
        ${pagination(page, data?.total || 0, 20, renderNumberTransfersLog)}
      </div>
    `;
  } catch (err) {
    console.error('Number transfers log error:', err);
    toast('Failed to load transfer history', 'error');
  }
}

// ─── Browser-wide Session Timeout Sync (Managed by HumexAuth) ───────
// Idle timeout follows Security Settings (session_timeout) across all open tabs.
function resetIdleTimer() {
  if (window.HumexAuth && typeof window.HumexAuth.touchActivity === 'function') {
    window.HumexAuth.touchActivity(false);
  }
}

// ══════════════════════════════════════════════════════════════════
//  SMART MULTI-COUNTRY / MULTI-RANGE EXCEL NUMBER SHEET IMPORTER
//  Strictly Whitenoise · Monthly (30/5) {W} Only
// ══════════════════════════════════════════════════════════════════
let _smartImportStates = { whitenoise: null };
let _smartImportWorkspace = 'whitenoise';
let _smartImportState = null;

function zyGetSmartImportWorkspace() {
  return 'whitenoise';
}

function _safeHttpUrlFrontend(raw) {
  const s = String(raw || '').trim();
  if (!/^https?:\/\//i.test(s)) return '#';
  return s;
}

async function renderSmartSheetImport() {
  const ws = 'whitenoise';
  _smartImportWorkspace = ws;
  _smartImportState = _smartImportStates[ws] || null;
  if (typeof zyCrumb === 'function') {
    zyCrumb(['RANGES', 'Smart Excel Import']);
  }
  const c = document.getElementById('page-content');
  if (!c) return;
  c.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title"><i class="fas fa-file-excel" style="color:#0d9488;margin-right:8px;"></i>Whitenoise Smart Excel Sheet Import (Monthly {W})</div>
        <div class="page-subtitle">Upload any Whitenoise multi-country / multi-range Excel sheet — auto-detects ranges, checks duplicates, lets you Create Ranges inline or map any detected group to any Monthly {W} range.</div>
      </div>
      <div class="page-actions" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <span class="badge" style="background:#ccfbf1;color:#0f766e;font-weight:700;">
          <i class="fas fa-tower-cell"></i> Whitenoise · Monthly (30/5) {W} · Fixed $0.01 / $0.008 / Rs. 2
        </span>
        ${_smartImportState ? `<button type="button" class="btn btn-outline btn-sm" onclick="zyResetSmartSheetImport()"><i class="fas fa-rotate-left"></i> Upload Another Sheet</button>` : ''}
      </div>
    </div>
    <div id="smart-import-host"></div>
  `;
  renderSmartSheetImportBody();
}

function zyResetSmartSheetImport() {
  const ws = 'whitenoise';
  _smartImportStates[ws] = null;
  _smartImportState = null;
  renderSmartSheetImport();
}

function renderSmartSheetImportBody() {
  const ws = 'whitenoise';
  _smartImportState = _smartImportStates[ws] || _smartImportState || null;
  const host = document.getElementById('smart-import-host');
  if (!host) return;

  if (!_smartImportState) {
    host.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Whitenoise Multi-Range Number Sheet Analyzer (Monthly {W})</div>
            <p class="text-muted fs-12" style="margin:4px 0 0;">
              Strictly dedicated to Whitenoise Monthly (30/5) {W} ranges. Auto-detects sheet ranges, checks duplicates across the live pool, lets you Create Range inline or add into any existing Monthly {W} range below.
            </p>
          </div>
          <span class="badge badge-green">MONTHLY {W} · AUTO DEDUP</span>
        </div>
        <div class="upload-zone zy-smart-dropzone" id="smart-sheet-dropzone" onclick="document.getElementById('smart-sheet-file').click()">
          <i class="fas fa-file-excel" style="color:#0d9488;"></i>
          <p id="smart-sheet-file-label">Drop Whitenoise Excel / CSV / TXT file here or click to browse</p>
          <small>Supports .xlsx, .xls, .csv, .txt · Auto range detection · Create new Monthly {W} ranges inline or add into existing ranges below</small>
        </div>
        <input type="file" id="smart-sheet-file" accept=".xlsx,.xls,.csv,.txt" style="display:none;" onchange="zyHandleSmartSheetSelected(this)">
        <div id="smart-sheet-loading" style="display:none;margin-top:14px;text-align:center;padding:16px;">
          <div class="spinner" style="margin:0 auto 8px;"></div>
          <div class="fs-13 fw-600">Scanning all sheets &amp; verifying numbers against existing inventory…</div>
        </div>
      </div>
    `;
    const dz = document.getElementById('smart-sheet-dropzone');
    if (dz) {
      dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
      dz.addEventListener('drop', e => {
        e.preventDefault();
        dz.classList.remove('dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) zyAnalyzeSmartSheetFile(f);
      });
    }
    return;
  }

  const st = _smartImportState;
  const s = st.summary || {};
  const ownerRanges = st.owner_ranges || [];
  const pendingMatched = (st.groups || []).filter(g => !g.imported && g.new_count > 0 && (g.selected_range_id || g.suggested_range_id));
  const pendingMatchedNewTotal = pendingMatched.reduce((acc, g) => acc + Number(g.new_count || 0), 0);

  const rangeOptionsHtml = (selectedId) => {
    const opts = [`<option value="">-- Select Whitenoise Monthly {W} Range --</option>`];
    for (const r of ownerRanges) {
      const wnTag = ' [Monthly {W}]';
      const prefTag = r.prefix ? ` (+${r.prefix})` : '';
      const newBadge = r._justCreated ? '★ NEW · ' : '';
      const sel = (selectedId != null && Number(selectedId) === Number(r.id)) ? ' selected' : '';
      opts.push(`<option value="${Number(r.id)}"${sel}>${newBadge}${escapeHtml(r.range_name)}${escapeHtml(prefTag)}${escapeHtml(wnTag)}</option>`);
    }
    return opts.join('');
  };

  const groupsHtml = (st.groups || []).map(g => {
    const activeTargetId = g.selected_range_id !== undefined ? g.selected_range_id : g.suggested_range_id;
    const isImported = Boolean(g.imported);
    const hasNew = Number(g.new_count || 0) > 0;
    const confBadge = g.match_confidence === 'high'
      ? `<span class="badge badge-green" title="${escapeHtml(g.match_reason || '')}"><i class="fas fa-wand-magic-sparkles"></i> Auto-Matched</span>`
      : g.match_confidence === 'medium'
        ? `<span class="badge badge-blue" title="${escapeHtml(g.match_reason || '')}"><i class="fas fa-wand-magic-sparkles"></i> Suggested Match</span>`
        : g.match_confidence === 'low'
          ? `<span class="badge badge-orange" title="${escapeHtml(g.match_reason || '')}">Possible Match</span>`
          : `<span class="badge" style="background:var(--bg-hover);color:var(--text-muted);">Manual Range Pick</span>`;

    const sampleNewHtml = (g.sample_new || []).length
      ? `<div class="zy-smart-samples">
           <span class="zy-smart-samples-lbl">New Numbers Preview:</span>
           ${(g.sample_new || []).map(n => `<code class="zy-num-chip">${escapeHtml(n)}</code>`).join('')}
           ${g.new_count > (g.sample_new || []).length ? `<span class="fs-11 text-muted">+${g.new_count - g.sample_new.length} more</span>` : ''}
         </div>`
      : '';

    const sampleExistHtml = (g.sample_existing || []).length
      ? `<div class="zy-smart-samples zy-smart-samples-warn">
           <span class="zy-smart-samples-lbl">Already in System (Skipped):</span>
           ${(g.sample_existing || []).map(e => `<code class="zy-num-chip zy-num-chip-skip">${escapeHtml(e.number)} <small>(${escapeHtml(e.existing_range)})</small></code>`).join('')}
         </div>`
      : '';

    return `
      <div class="zy-smart-group-card ${isImported ? 'is-imported' : (!hasNew ? 'is-empty' : '')}" data-group-key="${escapeHtml(g.group_key)}">
        <div class="zy-smart-group-head">
          <div class="zy-smart-group-title-wrap">
            <div class="zy-smart-group-title">
              <i class="fas ${isImported ? 'fa-circle-check' : 'fa-layer-group'}" style="color:${isImported ? '#059669' : '#0d9488'};"></i>
              <span>${escapeHtml(g.label)}</span>
              ${g.sheet_name && g.sheet_name !== g.label ? `<span class="zy-smart-sheet-tag">Sheet: ${escapeHtml(g.sheet_name)}</span>` : ''}
            </div>
            <div class="zy-smart-group-badges">
              <span class="badge badge-blue">In Sheet: ${g.total_count}</span>
              <span class="badge ${hasNew ? 'badge-green' : ''}">Verified New: ${g.new_count}</span>
              ${g.existing_count ? `<span class="badge badge-orange">Already Exists: ${g.existing_count}</span>` : ''}
              ${g.duplicate_in_file_count ? `<span class="badge" style="background:var(--bg-hover);color:var(--text-muted);">File Dupes: ${g.duplicate_in_file_count}</span>` : ''}
              ${confBadge}
            </div>
          </div>
        </div>

        ${sampleNewHtml}
        ${sampleExistHtml}

        <div class="zy-smart-group-actions">
          ${isImported ? `
            <div class="zy-smart-imported-banner">
              <i class="fas fa-check-circle"></i>
              <span>Imported <strong>${g.imported_count}</strong> verified new number(s) into <strong>${escapeHtml(g.imported_range_name || 'Range')}</strong></span>
            </div>
          ` : !hasNew ? `
            <div class="zy-smart-all-dup-banner">
              <i class="fas fa-shield-check"></i>
              <span>All numbers in this section already exist in your system — nothing to add.</span>
            </div>
          ` : `
            <div class="zy-smart-range-picker">
              <label class="form-label" style="margin-bottom:4px;font-size:11.5px;">Target Whitenoise Range ${g.match_reason ? `<span class="text-muted">(${escapeHtml(g.match_reason)})</span>` : ''}</label>
              <select class="zy-smart-range-select" id="smart-sel-${escapeHtml(g.group_key)}" onchange="zySmartSelectGroupRange('${escapeHtml(g.group_key)}', this.value)">
                ${rangeOptionsHtml(activeTargetId)}
              </select>
            </div>
            <div class="zy-smart-actions-btns">
              <button type="button" class="btn btn-outline zy-smart-create-btn" onclick="zyOpenSmartQuickCreateRange('${escapeHtml(g.group_key)}')" title="Create a new Whitenoise Monthly {W} Range right here — immediately available in all dropdowns below">
                <i class="fas fa-folder-plus"></i> Create Range
              </button>
              <button type="button" class="btn btn-primary zy-smart-commit-btn" id="smart-btn-${escapeHtml(g.group_key)}" onclick="zyCommitSmartGroup('${escapeHtml(g.group_key)}')">
                <i class="fas fa-plus-circle"></i> Add ${g.new_count} New Numbers
              </button>
            </div>
          `}
        </div>
      </div>
    `;
  }).join('');

  host.innerHTML = `
    <div class="zy-smart-kpi-grid">
      <div class="zy-smart-kpi">
        <div class="zy-smart-kpi-val">${s.total_in_file || 0}</div>
        <div class="zy-smart-kpi-lbl">Total in File</div>
      </div>
      <div class="zy-smart-kpi zy-kpi-green">
        <div class="zy-smart-kpi-val">${s.verified_new || 0}</div>
        <div class="zy-smart-kpi-lbl">Verified Brand-New</div>
      </div>
      <div class="zy-smart-kpi zy-kpi-amber">
        <div class="zy-smart-kpi-val">${s.already_exists || 0}</div>
        <div class="zy-smart-kpi-lbl">Already in System</div>
      </div>
      <div class="zy-smart-kpi">
        <div class="zy-smart-kpi-val">${s.duplicates_in_file || 0}</div>
        <div class="zy-smart-kpi-lbl">Duplicates in File</div>
      </div>
      <div class="zy-smart-kpi zy-kpi-blue">
        <div class="zy-smart-kpi-val">${s.groups_count || 0}</div>
        <div class="zy-smart-kpi-lbl">Detected Ranges</div>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <div class="zy-smart-toolbar">
        <div>
          <div class="fw-700 fs-14"><i class="fas fa-file-excel" style="color:#0d9488;margin-right:6px;"></i>${escapeHtml(st.filename || 'Uploaded Sheet')}</div>
          <div class="fs-12 text-muted">Click <strong>Create Range</strong> on any group or select any existing / newly created Monthly {W} range from any dropdown below to import.</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${pendingMatched.length > 1 ? `
            <button type="button" class="btn btn-success btn-sm" id="smart-commit-all-btn" onclick="zyCommitAllMatchedSmartGroups()">
              <i class="fas fa-bolt"></i> Import All ${pendingMatched.length} Matched Ranges (${pendingMatchedNewTotal} New)
            </button>
          ` : ''}
          <button type="button" class="btn btn-outline btn-sm" onclick="zyResetSmartSheetImport()">
            <i class="fas fa-upload"></i> Upload New File
          </button>
        </div>
      </div>
    </div>

    <div class="zy-smart-groups-list">
      ${groupsHtml || '<div class="empty-state">No groups detected.</div>'}
    </div>
  `;
}

function zyHandleSmartSheetSelected(input) {
  const file = input?.files?.[0];
  if (file) zyAnalyzeSmartSheetFile(file);
}

async function zyAnalyzeSmartSheetFile(file) {
  const ws = 'whitenoise';
  const lbl = document.getElementById('smart-sheet-file-label');
  const loader = document.getElementById('smart-sheet-loading');
  if (lbl) lbl.textContent = `Analyzing: ${file.name}…`;
  if (loader) loader.style.display = 'block';

  try {
    const fd = new FormData();
    fd.append('file', file);
    const data = await apiFetch(`/api/numbers/smart-sheet-preview?workspace=${encodeURIComponent(ws)}`, { method: 'POST', body: fd });
    if (!data || !data.preview_token) {
      if (loader) loader.style.display = 'none';
      if (lbl) lbl.textContent = 'Drop Whitenoise Excel / CSV / TXT file here or click to browse';
      return;
    }
    data.workspace = ws;
    data.groups = (data.groups || []).map(g => ({
      ...g,
      selected_range_id: g.suggested_range_id ?? null
    }));
    _smartImportStates[ws] = data;
    _smartImportState = data;
    toast(`Verified ${data.summary?.verified_new || 0} new number(s) across ${data.summary?.groups_count || 0} range(s).`, 'success');
    renderSmartSheetImport();
  } catch (err) {
    if (loader) loader.style.display = 'none';
    if (lbl) lbl.textContent = 'Drop Whitenoise Excel / CSV / TXT file here or click to browse';
    toast(err.message || 'Failed to analyze file', 'error');
  }
}

function zySmartSelectGroupRange(groupKey, val) {
  const st = _smartImportStates.whitenoise || _smartImportState;
  if (!st) return;
  const grp = (st.groups || []).find(g => g.group_key === groupKey);
  if (grp) {
    grp.selected_range_id = val ? Number(val) : null;
  }
}

async function zyCommitSmartGroup(groupKey) {
  const ws = 'whitenoise';
  const st = _smartImportStates[ws] || _smartImportState;
  if (!st) return;
  const grp = (st.groups || []).find(g => g.group_key === groupKey);
  if (!grp) return;
  const selEl = document.getElementById(`smart-sel-${groupKey}`);
  const targetRangeId = selEl ? Number(selEl.value) : Number(grp.selected_range_id || grp.suggested_range_id || 0);
  if (!targetRangeId) {
    toast('Please select a target Whitenoise range first.', 'error');
    if (selEl) selEl.focus();
    return;
  }
  const btn = document.getElementById(`smart-btn-${groupKey}`);
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Importing…'; }

  const res = await apiFetch('/api/numbers/smart-sheet-commit', {
    method: 'POST',
    body: JSON.stringify({
      preview_token: st.preview_token,
      workspace: ws,
      group_key: groupKey,
      target_range_id: targetRangeId
    })
  });
  if (!res || !res.success) {
    if (btn) { btn.disabled = false; btn.innerHTML = `<i class="fas fa-plus-circle"></i> Add ${grp.new_count} New Numbers`; }
    return;
  }
  const r0 = (res.results || [])[0] || {};
  if (r0.error) {
    toast(r0.error, 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = `<i class="fas fa-plus-circle"></i> Add ${grp.new_count} New Numbers`; }
    return;
  }
  grp.imported = true;
  grp.imported_count = r0.inserted ?? res.inserted ?? 0;
  grp.imported_range_name = r0.target_range_name || 'Selected Range';
  toast(res.message || `Imported ${grp.imported_count} number(s)`, grp.imported_count > 0 ? 'success' : 'warning');
  renderSmartSheetImportBody();
}

async function zyCommitAllMatchedSmartGroups() {
  const ws = 'whitenoise';
  const st = _smartImportStates[ws] || _smartImportState;
  if (!st) return;
  const items = (st.groups || [])
    .filter(g => !g.imported && g.new_count > 0 && (g.selected_range_id || g.suggested_range_id))
    .map(g => ({
      group_key: g.group_key,
      target_range_id: Number(g.selected_range_id || g.suggested_range_id)
    }));
  if (!items.length) {
    toast('Select target ranges for at least one group first.', 'warning');
    return;
  }
  const btn = document.getElementById('smart-commit-all-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Importing all…'; }

  const res = await apiFetch('/api/numbers/smart-sheet-commit', {
    method: 'POST',
    body: JSON.stringify({
      preview_token: st.preview_token,
      workspace: ws,
      items
    })
  });
  if (!res || !res.success) {
    if (btn) btn.disabled = false;
    return;
  }
  for (const r of (res.results || [])) {
    const grp = (st.groups || []).find(g => g.group_key === r.group_key);
    if (grp && !r.error) {
      grp.imported = true;
      grp.imported_count = r.inserted || 0;
      grp.imported_range_name = r.target_range_name || '';
    }
  }
  toast(res.message || `Imported ${res.inserted || 0} number(s)`, (res.inserted || 0) > 0 ? 'success' : 'warning');
  renderSmartSheetImportBody();
}

let _smartQuickRangePrefsByWs = {
  whitenoise: { provider: 'Whitenoise', currency: 'USD', cost: '0.01', payout: '0.008' }
};

function zyInferSmartGroupPrefix(grp) {
  if (grp && grp.detected_prefix) return String(grp.detected_prefix).replace(/\D/g, '');
  const nums = (grp && Array.isArray(grp.sample_new) ? grp.sample_new : [])
    .map(n => String(n || '').replace(/\D/g, ''))
    .filter(Boolean);
  if (!nums.length) return '';
  let lcp = nums[0];
  for (let i = 1; i < nums.length && lcp.length > 0; i++) {
    let j = 0;
    const maxLen = Math.min(lcp.length, nums[i].length, 8);
    while (j < maxLen && lcp[j] === nums[i][j]) j++;
    lcp = lcp.slice(0, j);
  }
  return lcp.length >= 2 ? lcp.slice(0, 6) : nums[0].slice(0, 5);
}

function zyInferSmartGroupCountry(grp) {
  if (grp && grp.detected_country) return String(grp.detected_country).trim();
  const lbl = String((grp && grp.label) || '').trim();
  const clean = lbl.replace(/[_-]+/g, ' ').replace(/\d+/g, ' ').trim();
  return clean.split(/\s+/).slice(0, 2).join(' ') || lbl;
}

function zySmartQuickSyncPayterm() {
  const payoutLbl = document.getElementById('sqr-payout-lbl');
  if (payoutLbl) {
    payoutLbl.innerHTML = '<i class="fas fa-coins"></i> Agent Payout — Monthly (30/5) {W} * (Fixed $0.008)';
  }
}

function zyOpenSmartQuickCreateRange(groupKey) {
  const ws = 'whitenoise';
  const st = _smartImportStates[ws] || _smartImportState;
  if (!st) return;
  const grp = (st.groups || []).find(g => g.group_key === groupKey);
  if (!grp) return;

  const prefs = _smartQuickRangePrefsByWs.whitenoise || { provider: 'Whitenoise', currency: 'USD', cost: '0.01', payout: '0.008' };
  const defaultName = String(grp.label || '').trim();
  const defaultPrefix = zyInferSmartGroupPrefix(grp);
  const defaultCountry = zyInferSmartGroupCountry(grp);
  const defaultCurrency = prefs.currency || 'USD';

  openModal(`Create Whitenoise Range: ${escapeHtml(defaultName)}`, `
    <form id="smart-quick-range-form" onsubmit="zySubmitSmartQuickCreateRange(event, '${escapeHtml(groupKey)}')">
      <div class="zy-sqr-banner">
        <i class="fas fa-wand-magic-sparkles"></i>
        <span>Range name &amp; prefix auto-filled from sheet (<b>Monthly 30/5 {W} · Fixed Owner $0.01 · Agent $0.008 · Client 2 PKR</b>). Once created, this new range immediately appears in all range dropdowns below.</span>
      </div>

      <div class="zy-sqr-grid">
        <div class="form-group">
          <label class="form-label">Range Name *</label>
          <input id="sqr-name" class="form-control" value="${escapeHtml(defaultName)}" required>
        </div>
        <div class="form-group">
          <label class="form-label">Provider *</label>
          <input id="sqr-provider" class="form-control" value="Whitenoise" readonly style="background:#f1f5f9;font-weight:700;" required>
        </div>
      </div>

      <div class="zy-sqr-grid">
        <div class="form-group">
          <label class="form-label">Country *</label>
          <input id="sqr-country" class="form-control" value="${escapeHtml(defaultCountry)}" placeholder="e.g. Ghana" required>
        </div>
        <div class="form-group">
          <label class="form-label">Range Prefix *</label>
          <input id="sqr-prefix" class="form-control monospace" value="${escapeHtml(defaultPrefix)}" placeholder="e.g. 23355" required>
        </div>
      </div>

      <div class="zy-sqr-grid">
        <div class="form-group">
          <label class="form-label" style="color:#0f766e;"><i class="fas fa-lock"></i> Provider / Buy Rate * (Fixed $0.01)</label>
          <input type="number" id="sqr-cost" class="form-control monospace" step="0.0001" min="0" value="0.01" readonly style="background:#f1f5f9;font-weight:700;" required>
        </div>
        <div class="form-group">
          <label class="form-label">Currency</label>
          <select id="sqr-currency" class="form-control">
            <option value="USD"${defaultCurrency === 'USD' ? ' selected' : ''}>USD ($)</option>
            <option value="EUR"${defaultCurrency === 'EUR' ? ' selected' : ''}>EUR (€)</option>
            <option value="GBP"${defaultCurrency === 'GBP' ? ' selected' : ''}>GBP (£)</option>
          </select>
        </div>
      </div>

      <div class="zy-sqr-grid">
        <div class="form-group">
          <label class="form-label"><i class="fas fa-calendar-check"></i> Payterm *</label>
          <select id="sqr-payterm" class="form-control">
            <option value="Monthly" selected>Monthly (30/5) {W} — Whitenoise Only</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" id="sqr-payout-lbl"><i class="fas fa-coins"></i> Agent Payout — Monthly (30/5) {W} * (Fixed $0.008)</label>
          <input type="number" id="sqr-payout" class="form-control monospace" step="0.0001" min="0" value="0.008" readonly style="background:#f1f5f9;font-weight:700;" required>
        </div>
      </div>

      <label class="zy-sqr-auto-import">
        <input type="checkbox" id="sqr-auto-import" checked>
        <span>Create Range &amp; immediately import all <strong>${Number(grp.new_count || 0)}</strong> verified new number(s) into it</span>
      </label>

      <div class="form-actions" style="margin-top:14px;display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline btn-sm" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary btn-sm" id="sqr-submit-btn">
          <i class="fas fa-plus-circle"></i> Create Range &amp; Save
        </button>
      </div>
    </form>
  `);

  zySmartQuickSyncPayterm();
  setTimeout(() => {
    const focusEl = document.getElementById('sqr-name');
    if (focusEl) focusEl.focus();
  }, 60);
}

async function zySubmitSmartQuickCreateRange(event, groupKey) {
  event.preventDefault();
  const ws = 'whitenoise';
  const st = _smartImportStates[ws] || _smartImportState;
  if (!st) return;
  const grp = (st.groups || []).find(g => g.group_key === groupKey);
  if (!grp) return;

  const range_name = String(document.getElementById('sqr-name')?.value || '').trim();
  const provider = String(document.getElementById('sqr-provider')?.value || '').trim() || 'Whitenoise';
  const country = String(document.getElementById('sqr-country')?.value || '').trim();
  const prefix = String(document.getElementById('sqr-prefix')?.value || '').trim().replace(/^\++/, '');
  const currency = document.getElementById('sqr-currency')?.value || 'USD';
  const autoImport = Boolean(document.getElementById('sqr-auto-import')?.checked);

  if (!range_name || !country || !prefix) {
    toast('Please fill Range Name, Country, and Prefix.', 'error');
    return;
  }

  const companyCost = 0.01;
  const payoutVal = 0.008;
  const primaryPayterm = 'Monthly';
  const payterms = { Monthly: payoutVal };

  const btn = document.getElementById('sqr-submit-btn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div> Creating…';
  }

  try {
    const payload = {
      range_name,
      name: range_name,
      country,
      provider,
      prefix,
      currency,
      memo: '',
      company_cost: companyCost,
      cost: companyCost,
      payout: payoutVal,
      payterm: primaryPayterm,
      payout_schedule: 'monthly30_5',
      cycle_days: 30,
      hold_days: 5,
      is_whitenoise: true,
      payterms,
      active_payterms: ['Monthly'],
      otp_limit: 0,
      inactivity_days: 0,
      range_status: 'active',
      active: true
    };

    const created = await apiFetch('/api/numbers/sms-ranges', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (!created || !created.id) {
      if (created && created.error) toast(created.error, 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-plus-circle"></i> Create Range &amp; Save'; }
      return;
    }

    _smartQuickRangePrefsByWs.whitenoise = {
      provider,
      currency,
      cost: '0.01',
      payout: '0.008'
    };

    const newOption = {
      id: Number(created.id),
      range_name: created.range_name || created.name || range_name,
      country: created.country || country,
      prefix: created.prefix || prefix,
      provider: created.provider || provider,
      is_whitenoise: true,
      payterm: 'Monthly',
      _justCreated: true
    };
    st.owner_ranges = (st.owner_ranges || []).filter(r => Number(r.id) !== newOption.id);
    st.owner_ranges.unshift(newOption);

    grp.selected_range_id = newOption.id;
    grp.suggested_range_id = newOption.id;
    grp.suggested_range_name = newOption.range_name;
    grp.match_confidence = 'high';
    grp.match_reason = 'Created from sheet';

    closeModal();
    toast(`Range "${newOption.range_name}" created! Available in all dropdowns below.`, 'success');
    renderSmartSheetImportBody();

    if (autoImport && Number(grp.new_count || 0) > 0) {
      await zyCommitSmartGroup(groupKey);
    }
  } catch (err) {
    toast(err.message || 'Failed to create range.', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-plus-circle"></i> Create Range &amp; Save'; }
  }
}

// ══════════════════════════════════════════════════════════════════
//  OWNER APPS LINKS DIRECTORY (Global · 25–1500/Page · Apps/Websites · Checked · Adult Filter)
// ══════════════════════════════════════════════════════════════════
let _ownerAppLinksTab = 'all';
let _ownerAppLinksList = [];
let _ownerAppLinksQuery = '';
let _ownerAppLinksPage = 1;
let _ownerAppLinksLimit = (() => {
  try {
    const v = parseInt(localStorage.getItem('owner_applinks_limit') || '25', 10);
    return [25, 50, 100, 250, 500, 1000, 1500].includes(v) ? v : 25;
  } catch (_) { return 25; }
})();
let _ownerAppLinksMeta = { total: 0, filtered_total: 0, page: 1, limit: 25, total_pages: 1, latest_count: 0, all_count: 0, apps_count: 0, websites_count: 0, checked_count: 0, blocked_adult_count: 0, visible_count: 0, hidden_count: 0 };
let _ownerAppLinksSearchTimer = null;

async function renderOwnerAppLinks(tabOverride, pageOverride) {
  if (tabOverride) {
    const nextTab = (tabOverride === 'links' || tabOverride === 'access') ? 'all' : tabOverride;
    if (nextTab !== _ownerAppLinksTab) {
      _ownerAppLinksTab = nextTab;
      _ownerAppLinksPage = 1;
    }
  }
  if (pageOverride != null) {
    _ownerAppLinksPage = Math.max(1, Number(pageOverride) || 1);
  }
  const c = document.getElementById('page-content');
  if (!c) return;

  if (!document.getElementById('owner-applinks-body')) {
    c.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title"><i class="fas fa-link" style="color:#0284c7;margin-right:8px;"></i>Apps Links Directory</div>
          <div class="page-subtitle">Apps and Websites are separated automatically. Mark items Checked to highlight them red and move them into your Checked tab. Adult/NSFW links are auto-detected, blocked from Clients, and reported here.</div>
        </div>
        <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" id="owner-al-scan-btn" onclick="zyOwnerRunAppLinksSafetyScan()">
            <i class="fas fa-shield-halved" style="color:#dc2626;"></i> Safety Scan
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('owner-applinks-excel').click()">
            <i class="fas fa-file-excel" style="color:#059669;"></i> Upload Excel
          </button>
          <input type="file" id="owner-applinks-excel" accept=".xlsx,.xls,.csv" style="display:none;" onchange="zyOwnerUploadAppLinksExcel(this)">
          <button type="button" class="btn btn-primary btn-sm" onclick="zyOpenAppLinkModal(null)">
            <i class="fas fa-plus"></i> Add Link
          </button>
        </div>
      </div>

      <div class="zy-smart-kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(145px,1fr));margin-bottom:14px;">
        <div class="zy-smart-kpi zy-kpi-blue">
          <div class="zy-smart-kpi-val" id="own-al-kpi-total">—</div>
          <div class="zy-smart-kpi-lbl">Active Links</div>
        </div>
        <div class="zy-smart-kpi zy-kpi-green">
          <div class="zy-smart-kpi-val" id="own-al-kpi-apps">—</div>
          <div class="zy-smart-kpi-lbl">Apps</div>
        </div>
        <div class="zy-smart-kpi zy-kpi-amber">
          <div class="zy-smart-kpi-val" id="own-al-kpi-websites">—</div>
          <div class="zy-smart-kpi-lbl">Websites</div>
        </div>
        <div class="zy-smart-kpi" style="border-color:rgba(220,38,38,0.32);">
          <div class="zy-smart-kpi-val" id="own-al-kpi-checked" style="color:#dc2626;">—</div>
          <div class="zy-smart-kpi-lbl">Checked</div>
        </div>
        <div class="zy-smart-kpi" style="border-color:rgba(153,27,27,0.38);">
          <div class="zy-smart-kpi-val" id="own-al-kpi-blocked" style="color:#991b1b;">—</div>
          <div class="zy-smart-kpi-lbl">Blocked Adult</div>
        </div>
      </div>

      <div class="card">
        <div class="zy-applinks-tabbar" style="flex-wrap:wrap;gap:8px;">
          <button type="button" id="own-al-tab-all" class="zy-applinks-tab" onclick="renderOwnerAppLinks('all', 1)">
            <i class="fas fa-table-cells"></i> All (<span id="own-al-cnt-all">0</span>)
          </button>
          <button type="button" id="own-al-tab-apps" class="zy-applinks-tab" onclick="renderOwnerAppLinks('apps', 1)">
            <i class="fas fa-mobile-screen-button"></i> Apps (<span id="own-al-cnt-apps">0</span>)
          </button>
          <button type="button" id="own-al-tab-websites" class="zy-applinks-tab" onclick="renderOwnerAppLinks('websites', 1)">
            <i class="fas fa-globe"></i> Websites (<span id="own-al-cnt-websites">0</span>)
          </button>
          <button type="button" id="own-al-tab-latest" class="zy-applinks-tab" onclick="renderOwnerAppLinks('latest', 1)">
            <i class="fas fa-bolt"></i> Latest (<span id="own-al-cnt-latest">0</span>)
          </button>
          <button type="button" id="own-al-tab-checked" class="zy-applinks-tab is-checked-tab" onclick="renderOwnerAppLinks('checked', 1)">
            <i class="fas fa-check-double"></i> Checked (<span id="own-al-cnt-checked">0</span>)
          </button>
          <button type="button" id="own-al-tab-blocked_adult" class="zy-applinks-tab is-danger" onclick="renderOwnerAppLinks('blocked_adult', 1)">
            <i class="fas fa-ban"></i> Blocked Adult (<span id="own-al-cnt-blocked">0</span>)
          </button>
          <div style="margin-left:auto;min-width:210px;">
            <input type="search" id="owner-applinks-search" placeholder="Search name, link, category…" value="${escapeHtml(_ownerAppLinksQuery)}" oninput="zyOwnerFilterAppLinks(this.value)" style="width:100%;padding:7px 10px;font-size:12.5px;">
          </div>
        </div>
        <div id="owner-applinks-body"></div>
      </div>
    `;
  }

  await zyLoadOwnerAppLinksPage();
}

async function zyLoadOwnerAppLinksPage() {
  const host = document.getElementById('owner-applinks-body');
  if (!host) return;
  const ui = window.ZyInstantUi;
  const hasExisting = Boolean(host.querySelector('.zy-applinks-tbl'));
  if (!hasExisting) {
    host.innerHTML = `<div style="padding:32px;text-align:center;color:var(--text-muted);font-size:13px;"><i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i>Loading app links…</div>`;
  }

  const doLoad = async () => {
    const qs = new URLSearchParams({
      tab: _ownerAppLinksTab || 'all',
      page: String(_ownerAppLinksPage || 1),
      limit: String(_ownerAppLinksLimit || 25)
    });
    if (_ownerAppLinksQuery.trim()) qs.set('search', _ownerAppLinksQuery.trim());

    const res = await apiFetch('/api/app-links?' + qs.toString()).catch(() => null);
    _ownerAppLinksList = Array.isArray(res?.data) ? res.data : [];
    _ownerAppLinksMeta = {
      total: Number(res?.total || 0),
      filtered_total: Number(res?.filtered_total ?? res?.total ?? _ownerAppLinksList.length),
      page: Number(res?.page || _ownerAppLinksPage || 1),
      limit: Number(res?.limit || _ownerAppLinksLimit || 25),
      total_pages: Number(res?.total_pages || 1),
      all_count: Number(res?.all_count ?? res?.total ?? 0),
      apps_count: Number(res?.apps_count || 0),
      websites_count: Number(res?.websites_count || 0),
      checked_count: Number(res?.checked_count || 0),
      blocked_adult_count: Number(res?.blocked_adult_count || 0),
      latest_count: Number(res?.latest_count || 0),
      visible_count: Number(res?.visible_count || 0),
      hidden_count: Number(res?.hidden_count || 0)
    };
    _ownerAppLinksPage = _ownerAppLinksMeta.page;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('own-al-kpi-total', _ownerAppLinksMeta.all_count.toLocaleString());
    setTxt('own-al-kpi-apps', _ownerAppLinksMeta.apps_count.toLocaleString());
    setTxt('own-al-kpi-websites', _ownerAppLinksMeta.websites_count.toLocaleString());
    setTxt('own-al-kpi-checked', _ownerAppLinksMeta.checked_count.toLocaleString());
    setTxt('own-al-kpi-blocked', _ownerAppLinksMeta.blocked_adult_count.toLocaleString());
    setTxt('own-al-cnt-all', _ownerAppLinksMeta.all_count.toLocaleString());
    setTxt('own-al-cnt-apps', _ownerAppLinksMeta.apps_count.toLocaleString());
    setTxt('own-al-cnt-websites', _ownerAppLinksMeta.websites_count.toLocaleString());
    setTxt('own-al-cnt-latest', _ownerAppLinksMeta.latest_count.toLocaleString());
    setTxt('own-al-cnt-checked', _ownerAppLinksMeta.checked_count.toLocaleString());
    setTxt('own-al-cnt-blocked', _ownerAppLinksMeta.blocked_adult_count.toLocaleString());

    ['all', 'apps', 'websites', 'latest', 'checked', 'blocked_adult'].forEach(t => {
      const el = document.getElementById(`own-al-tab-${t}`);
      if (el) el.classList.toggle('active', _ownerAppLinksTab === t);
    });

    zyRenderOwnerAppLinksBody();
  };

  if (hasExisting && ui) {
    await ui.refreshKeepContent(host, doLoad);
  } else {
    await doLoad();
  }
}

window.zyOwnerAppLinksGoPage = function(p) {
  _ownerAppLinksPage = Math.max(1, Number(p) || 1);
  zyLoadOwnerAppLinksPage();
};

window.zyOwnerAppLinksSetLimit = function(val) {
  const n = Math.max(1, Math.min(2000, parseInt(val, 10) || 25));
  _ownerAppLinksLimit = n;
  _ownerAppLinksPage = 1;
  try { localStorage.setItem('owner_applinks_limit', String(n)); } catch (_) {}
  zyLoadOwnerAppLinksPage();
};

function zyOwnerFilterAppLinks(q) {
  _ownerAppLinksQuery = String(q || '');
  clearTimeout(_ownerAppLinksSearchTimer);
  _ownerAppLinksSearchTimer = setTimeout(() => {
    _ownerAppLinksPage = 1;
    zyLoadOwnerAppLinksPage();
  }, 240);
}

window.zyOwnerToggleAppLinkCheck = async function(id, nextChecked, btnEl) {
  const tr = btnEl && btnEl.closest ? btnEl.closest('tr') : null;
  const ui = window.ZyInstantUi;
  const doReq = async () => apiFetch('/api/app-links/check-toggle', {
    method: 'POST',
    body: JSON.stringify({ id: Number(id), checked: Boolean(nextChecked) })
  });
  if (!ui) {
    if (tr && nextChecked) tr.classList.add('is-checked-row');
    const res = await doReq();
    if (res && res.success) {
      toast(nextChecked ? 'Marked Checked — moved to Checked tab.' : 'Moved back to active list.', nextChecked ? 'warning' : 'success');
      setTimeout(() => zyLoadOwnerAppLinksPage(), nextChecked ? 180 : 0);
    } else if (tr && nextChecked) {
      tr.classList.remove('is-checked-row');
    }
    return;
  }
  const { result: res } = await ui.withRowAction(btnEl, doReq, {
    lockKey: `own-al-chk-${id}`,
    optimisticPatch: () => { if (tr) tr.classList.toggle('is-checked-row', Boolean(nextChecked)); },
    rollbackPatch: () => { if (tr) tr.classList.toggle('is-checked-row', !nextChecked); }
  });
  if (res && res.success) {
    toast(nextChecked ? 'Marked Checked — moved to Checked tab.' : 'Moved back to active list.', nextChecked ? 'warning' : 'success');
    if (tr) await ui.patchRowOut(tr, 180);
    await zyLoadOwnerAppLinksPage();
  }
};

window.zyOwnerBulkCheckPageAppLinks = async function(nextChecked) {
  const ids = _ownerAppLinksList.map(x => Number(x.id)).filter(n => Number.isFinite(n) && n > 0);
  if (!ids.length) return;
  const ui = window.ZyInstantUi;
  const run = async () => apiFetch('/api/app-links/check-toggle', {
    method: 'POST',
    body: JSON.stringify({ ids, checked: Boolean(nextChecked) })
  });
  const res = ui ? (await ui.withRowAction(null, run, { lockKey: 'own-al-bulk-chk' })).result : await run();
  if (res && res.success) {
    toast(nextChecked ? `Marked ${ids.length} item(s) Checked.` : `Unchecked ${ids.length} item(s).`, 'success');
    await zyLoadOwnerAppLinksPage();
  }
};

window.zyOwnerRunAppLinksSafetyScan = async function() {
  const btn = document.getElementById('owner-al-scan-btn');
  if (btn) btn.disabled = true;
  toast('Scanning links for adult / NSFW content…', 'info');
  try {
    const res = await apiFetch('/api/app-links/safety-scan', {
      method: 'POST',
      body: JSON.stringify({ deep_check: true })
    });
    if (res && res.success) {
      toast(res.message || 'Safety scan finished.', res.newly_blocked ? 'warning' : 'success');
      if (res.newly_blocked > 0) _ownerAppLinksTab = 'blocked_adult';
      _ownerAppLinksPage = 1;
      await zyLoadOwnerAppLinksPage();
    }
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.zyOwnerSafetyAction = async function(id, action, btnEl) {
  const tr = btnEl && btnEl.closest ? btnEl.closest('tr') : null;
  const ui = window.ZyInstantUi;
  const doReq = async () => apiFetch(`/api/app-links/${id}/safety-action`, {
    method: 'POST',
    body: JSON.stringify({ action })
  });
  const res = ui ? (await ui.withRowAction(btnEl, doReq, { lockKey: `own-al-safety-${id}`, showSpinner: true })).result : await doReq();
  if (res && res.success) {
    toast(action === 'approve' ? 'Approved and restored to active list.' : 'Moved to Blocked Adult.', action === 'approve' ? 'success' : 'warning');
    if (ui && tr) await ui.patchRowOut(tr, 180);
    await zyLoadOwnerAppLinksPage();
  }
};

function zyRenderOwnerAppLinksBody() {
  const host = document.getElementById('owner-applinks-body');
  if (!host) return;
  const isCheckedTab = _ownerAppLinksTab === 'checked';
  const isBlockedTab = _ownerAppLinksTab === 'blocked_adult';

  const limitSelectTop = typeof window.zyRenderAppLinksLimitSelect === 'function'
    ? window.zyRenderAppLinksLimitSelect({ limit: _ownerAppLinksLimit, onLimitFn: 'zyOwnerAppLinksSetLimit', id: 'own-al-top-limit' })
    : '';

  if (!_ownerAppLinksList.length) {
    const emptyTitle = isBlockedTab
      ? 'No Adult / NSFW Links Blocked'
      : isCheckedTab
        ? 'No Checked Items Yet'
        : (_ownerAppLinksMeta.all_count || _ownerAppLinksMeta.checked_count ? 'No matching Links' : 'No App Links Added Yet');
    const emptyDesc = isBlockedTab
      ? 'Auto-detected adult or explicit links will appear here, completely hidden from Clients.'
      : isCheckedTab
        ? 'Click "Unchecked" on any App or Website row to mark it red and move it here.'
        : 'Upload your Services Excel file (.xlsx / .csv) or click "+ Add Link" to get started.';
    host.innerHTML = `
      <div class="zy-al-toolbar" style="padding:0 2px;">
        <div class="zy-al-toolbar-left">${limitSelectTop}</div>
      </div>
      <div class="empty-state" style="padding:36px 16px;">
        <i class="fas fa-${isBlockedTab ? 'shield-halved' : isCheckedTab ? 'check-double' : 'link'}" style="font-size:28px;color:var(--text-muted);margin-bottom:10px;"></i>
        <div class="fw-700 fs-14" style="margin-bottom:4px;">${emptyTitle}</div>
        <div class="fs-12 text-muted" style="margin-bottom:14px;">${emptyDesc}</div>
        ${!isBlockedTab && !isCheckedTab ? `
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('owner-applinks-excel').click()"><i class="fas fa-file-excel" style="color:#059669;"></i> Upload Excel</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="zyOpenAppLinkModal(null)"><i class="fas fa-plus"></i> Add Link</button>
          </div>
        ` : ''}
      </div>
    `;
    return;
  }

  const offset = (_ownerAppLinksMeta.page - 1) * _ownerAppLinksMeta.limit;
  const pagerHtml = typeof window.zyRenderAppLinksPager === 'function'
    ? window.zyRenderAppLinksPager({
        page: _ownerAppLinksMeta.page,
        totalPages: _ownerAppLinksMeta.total_pages,
        total: _ownerAppLinksMeta.filtered_total,
        limit: _ownerAppLinksMeta.limit,
        onPageFn: 'zyOwnerAppLinksGoPage',
        onLimitFn: 'zyOwnerAppLinksSetLimit',
        idPrefix: 'own-al'
      })
    : '';

  host.innerHTML = `
    <div class="zy-al-toolbar">
      <div class="zy-al-toolbar-left">
        ${limitSelectTop}
        <span style="font-size:12px;color:var(--text-muted);">
          Showing <strong>${_ownerAppLinksList.length.toLocaleString()}</strong> of <strong>${_ownerAppLinksMeta.filtered_total.toLocaleString()}</strong>
        </span>
      </div>
      <div class="zy-al-toolbar-right">
        ${!isBlockedTab ? (isCheckedTab
          ? `<button type="button" class="zy-al-check-btn is-checked" onclick="zyOwnerBulkCheckPageAppLinks(false)"><i class="fas fa-rotate-left"></i> Uncheck Page (${_ownerAppLinksList.length})</button>`
          : `<button type="button" class="zy-al-check-btn" onclick="zyOwnerBulkCheckPageAppLinks(true)"><i class="fas fa-check-double"></i> Mark Page Checked (${_ownerAppLinksList.length})</button>`) : ''}
      </div>
    </div>
    <div class="zy-applinks-tbl-wrap">
      <table class="zy-dt zy-applinks-tbl zy-applinks-excel">
        <thead>
          <tr>
            <th style="width:58px;text-align:center;">#</th>
            <th style="width:24%;">Name</th>
            <th style="width:105px;text-align:center;">Type</th>
            <th style="width:26%;">Link</th>
            ${isBlockedTab
              ? `<th style="width:170px;">Detection Reason</th>`
              : `<th style="width:128px;text-align:center;">Checked / Unchecked</th>`}
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${_ownerAppLinksList.map((item, idx) => {
            const vis = item.visible !== false;
            const safeHref = _safeHttpUrlFrontend(item.url);
            const rawUrl = String(item.url || '').trim();
            const isApp = item.item_type === 'app';
            const isChecked = Boolean(item.is_checked || isCheckedTab);
            const rowCls = isBlockedTab ? 'is-adult-row' : (isChecked ? 'is-checked-row' : (vis ? '' : 'is-hidden-row'));
            return `
              <tr class="${rowCls}">
                <td class="zy-applink-num-td"><span class="zy-applink-num">${(offset + idx + 1).toLocaleString()}</span></td>
                <td class="zy-applink-name-td">
                  <div class="zy-applink-name-line">
                    <span class="zy-applink-name-txt">${escapeHtml(item.name || 'App Link')}</span>
                    ${item.pinned_top ? `<span class="zy-applink-top-tag"><i class="fas fa-thumbtack"></i> TOP</span>` : ''}
                    ${item.category ? `<span class="zy-applink-cat-tag">${escapeHtml(item.category)}</span>` : ''}
                    ${(!vis && !isBlockedTab) ? `<span class="zy-applink-cat-tag">Hidden</span>` : ''}
                  </div>
                  ${item.notes ? `<div class="zy-applink-card-note">${escapeHtml(item.notes)}</div>` : ''}
                </td>
                <td style="text-align:center;">
                  <span class="zy-al-type-badge ${isApp ? 'is-app' : 'is-website'}">
                    <i class="fas fa-${isApp ? 'mobile-screen-button' : 'globe'}"></i> ${isApp ? 'App' : 'Website'}
                  </span>
                </td>
                <td class="zy-applink-url-td">
                  <a class="zy-applink-url-anchor" href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(rawUrl)}">${escapeHtml(rawUrl || safeHref)}</a>
                </td>
                ${isBlockedTab ? `
                  <td>
                    <span class="zy-al-adult-reason"><i class="fas fa-triangle-exclamation"></i> ${escapeHtml(item.safety_reason || 'Adult / NSFW content')}</span>
                  </td>
                ` : `
                  <td style="text-align:center;">
                    <button type="button" class="zy-al-check-btn ${isChecked ? 'is-checked' : ''}" onclick="zyOwnerToggleAppLinkCheck(${Number(item.id)}, ${isChecked ? 'false' : 'true'}, this)" title="${isChecked ? 'Click to Uncheck and restore' : 'Click to mark Checked (turns red & moves to Checked tab)'}">
                      <i class="fas fa-${isChecked ? 'check-square' : 'square'}"></i> ${isChecked ? 'Checked' : 'Unchecked'}
                    </button>
                  </td>
                `}
                <td style="text-align:right;white-space:nowrap;">
                  <div class="zy-applink-row-actions" style="justify-content:flex-end;">
                    ${isBlockedTab ? `
                      <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnerSafetyAction(${Number(item.id)}, 'approve', this)" title="Approve & Restore for Agents/Clients"><i class="fas fa-check" style="color:#059669;"></i> Approve</button>
                      <button type="button" class="btn btn-danger btn-sm" onclick="zyConfirmDeleteAppLink(${Number(item.id)})" title="Delete"><i class="fas fa-trash"></i></button>
                    ` : `
                      <button type="button" class="zy-applink-copy-btn" data-url="${escapeHtml(rawUrl || safeHref)}" onclick="zyCopyAppLinkUrl(this)" title="Copy Link"><i class="far fa-copy"></i> Copy</button>
                      <a class="zy-applink-open-btn" href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" title="Open Link"><i class="fas fa-arrow-up-right-from-square"></i></a>
                      <label class="zy-applink-vis-toggle" title="${vis ? 'Visible to All Agents — click to hide' : 'Hidden — click to show'}">
                        <input type="checkbox" ${vis ? 'checked' : ''} onchange="zyOwnerToggleAppLinkVisible(${Number(item.id)}, this.checked, this)">
                        <span>${vis ? 'Show' : 'Hide'}</span>
                      </label>
                      <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnerReorderAppLink(${Number(item.id)}, 'top')" title="Move to Top">Top</button>
                      <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnerReorderAppLink(${Number(item.id)}, 'up')" title="Move Up"><i class="fas fa-arrow-up"></i></button>
                      <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnerReorderAppLink(${Number(item.id)}, 'down')" title="Move Down"><i class="fas fa-arrow-down"></i></button>
                      <button type="button" class="btn btn-outline btn-sm" onclick="zyOpenAppLinkModal(${Number(item.id)})" title="Edit"><i class="fas fa-pen"></i></button>
                      <button type="button" class="btn btn-danger btn-sm" onclick="zyConfirmDeleteAppLink(${Number(item.id)})" title="Delete"><i class="fas fa-trash"></i></button>
                    `}
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
    ${pagerHtml}
  `;
}

async function zyOwnerUploadAppLinksExcel(input) {
  const file = input?.files?.[0];
  if (!file) return;
  try {
    toast('Uploading and importing App Links…', 'info');
    const fd = new FormData();
    fd.append('file', file);
    const res = await apiFetch('/api/app-links/import-excel', { method: 'POST', body: fd });
    if (res && res.success) {
      toast(res.message || `Imported ${res.added || 0} app link(s)`, res.blocked_adult ? 'warning' : 'success');
      _ownerAppLinksPage = 1;
      await zyLoadOwnerAppLinksPage();
    }
  } finally {
    if (input) input.value = '';
  }
}

function zyOpenAppLinkModal(id) {
  const existing = id != null ? _ownerAppLinksList.find(x => Number(x.id) === Number(id)) : null;
  const curType = existing?.explicit_item_type || '';
  openModal(existing ? `Edit Link — ${escapeHtml(existing.name)}` : 'Add New App / Website Link', `
    <form onsubmit="zySaveAppLinkForm(event, ${existing ? Number(existing.id) : 'null'})">
      <div class="form-group">
        <label class="form-label">App / Website Name *</label>
        <input id="al-name" required value="${escapeHtml(existing?.name || '')}" placeholder="e.g. WhatsApp Business, Telegram, Facebook">
      </div>
      <div class="form-group">
        <label class="form-label">Link (Play Store / App Store / Website URL) *</label>
        <input id="al-url" type="url" required value="${escapeHtml(existing?.url || '')}" placeholder="https://play.google.com/store/apps/details?id=...">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Type</label>
          <select id="al-type">
            <option value="" ${curType === '' ? 'selected' : ''}>Auto Detect (App / Website)</option>
            <option value="app" ${curType === 'app' ? 'selected' : ''}>App</option>
            <option value="website" ${curType === 'website' ? 'selected' : ''}>Website</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Category (optional)</label>
          <input id="al-category" value="${escapeHtml(existing?.category || '')}" placeholder="e.g. Social, Banking, OTP">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Short Note (optional)</label>
        <input id="al-notes" value="${escapeHtml(existing?.notes || '')}" placeholder="Optional note for users">
      </div>
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:14px;background:var(--bg-hover);padding:10px 12px;border-radius:8px;">
        <label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-size:13px;font-weight:600;margin:0;">
          <input type="checkbox" id="al-visible" ${existing ? (existing.visible !== false ? 'checked' : '') : 'checked'}> Visible to All Agents
        </label>
        <label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-size:13px;font-weight:600;margin:0;">
          <input type="checkbox" id="al-pinned" ${existing?.pinned_top ? 'checked' : ''}> Pin to Top
        </label>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="al-save-btn"><i class="fas fa-save"></i> ${existing ? 'Save Changes' : 'Add Link'}</button>
      </div>
    </form>
  `);
}

async function zySaveAppLinkForm(event, id) {
  event.preventDefault();
  const name = document.getElementById('al-name')?.value.trim();
  const url = document.getElementById('al-url')?.value.trim();
  const item_type = document.getElementById('al-type')?.value || '';
  const category = document.getElementById('al-category')?.value.trim() || '';
  const notes = document.getElementById('al-notes')?.value.trim() || '';
  const visible = Boolean(document.getElementById('al-visible')?.checked);
  const pinned_top = Boolean(document.getElementById('al-pinned')?.checked);

  if (!name || !url) { toast('App name and link are required.', 'error'); return; }
  const btn = document.getElementById('al-save-btn');
  if (btn) btn.disabled = true;

  const res = id != null
    ? await apiFetch(`/api/app-links/${id}`, { method: 'PATCH', body: JSON.stringify({ name, url, item_type, category, notes, visible, pinned_top }) })
    : await apiFetch('/api/app-links', { method: 'POST', body: JSON.stringify({ name, url, item_type, category, notes, visible, pinned_top }) });

  if (btn) btn.disabled = false;
  if (res && res.success) {
    closeModal();
    if (res.safety_blocked) {
      toast(res.message || 'Adult/NSFW link auto-blocked and hidden from Clients.', 'warning');
    } else {
      toast(id != null ? 'Link updated.' : 'Link added.', 'success');
    }
    await zyLoadOwnerAppLinksPage();
  }
}

async function zyOwnerToggleAppLinkVisible(id, visible, inputEl) {
  const tr = inputEl && inputEl.closest ? inputEl.closest('tr') : null;
  const lbl = inputEl && inputEl.closest ? inputEl.closest('.zy-applink-vis-toggle') : null;
  const span = lbl ? lbl.querySelector('span') : null;
  const ui = window.ZyInstantUi;
  const doReq = async () => apiFetch(`/api/app-links/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ visible: Boolean(visible) })
  });
  if (!ui) {
    const res = await doReq();
    if (res && res.success) {
      toast(visible ? 'Link is now visible to all Agents.' : 'Link hidden from Agents.', 'info');
      await zyLoadOwnerAppLinksPage();
    }
    return;
  }
  const { result: res } = await ui.withRowAction(inputEl, doReq, {
    lockKey: `own-al-vis-${id}`,
    optimisticPatch: () => {
      if (tr) tr.classList.toggle('is-hidden-row', !visible);
      if (span) span.textContent = visible ? 'Show' : 'Hide';
    },
    rollbackPatch: () => {
      if (inputEl) inputEl.checked = !visible;
      if (tr) tr.classList.toggle('is-hidden-row', Boolean(visible));
      if (span) span.textContent = !visible ? 'Show' : 'Hide';
    }
  });
  if (res && res.success) {
    toast(visible ? 'Link is now visible to all Agents.' : 'Link hidden from Agents.', 'info');
  }
}

async function zyOwnerReorderAppLink(id, action) {
  const res = await apiFetch('/api/app-links/reorder', {
    method: 'POST',
    body: JSON.stringify({ id, action })
  });
  if (res && res.success) {
    await zyLoadOwnerAppLinksPage();
  }
}

function zyConfirmDeleteAppLink(id) {
  const item = _ownerAppLinksList.find(x => Number(x.id) === Number(id));
  if (!item) return;
  openModal('Delete Link', `
    <p style="margin-bottom:16px;">Remove <strong>${escapeHtml(item.name)}</strong> from Apps Links directory?</p>
    <div class="form-actions">
      <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      <button type="button" class="btn btn-danger" onclick="zyExecuteDeleteAppLink(${Number(id)})"><i class="fas fa-trash"></i> Delete</button>
    </div>
  `);
}

async function zyExecuteDeleteAppLink(id) {
  const res = await apiFetch(`/api/app-links/${id}`, { method: 'DELETE' });
  if (res && res.success) {
    closeModal();
    toast('Link deleted.', 'warning');
    await zyLoadOwnerAppLinksPage();
  }
}

/* Owner leaderboard access removed to enforce strict Owner-Client privacy */


// ─── Init ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  if (typeof window !== 'undefined' && (window.__AUTH_BLOCKED__ || (window.HumexAuth && !window.HumexAuth.isLoggedIn()))) {
    return;
  }
  const urlPage = (typeof window.zyPageFromUrl === 'function') ? window.zyPageFromUrl() : null;
  const lastPage = urlPage || sessionStorage.getItem('admin_current_page') || 'dashboard';
  loadPage(lastPage);
});