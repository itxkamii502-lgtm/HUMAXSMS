import fs from 'fs';
import os from 'os';
import path from 'path';
import vm from 'vm';
import { makeFixture, startServer, check, summary, ROOT } from './lib.js';

const PORT = 4729;
const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'humex-backups-'));
const dir = makeFixture({
  users: [
    { id: 1, username: 'HUMAX#SMS', password: 'ownerpass1', role: 'Owner', status: 'active', balance: 500 }
  ],
  agents: [
    { id: 1, username: 'agent_one', password: 'agentpass1', role: 'Agent', status: 'active', balance: 50 }
  ],
  clients: [
    { id: 1, username: 'client_one', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 25 }
  ],
  login_panels: [
    { id: 1, name: "O'Reilly <Panel>", username: 'demo', panel_url: 'https://example.com/login', data_url: 'https://example.com/sms', interval: 15, status: 'stopped', total_sms: 0 }
  ]
});

const srv = await startServer(dir, PORT, { BACKUP_DIR: backupDir });

try {
  // 1. Login & HTTPS/HTTP cookie clearing + no bounce on ?logout=1
  const ownerLogin = await srv.login('HUMAX#SMS', 'ownerpass1');
  check('Owner login succeeds cleanly', ownerLogin.ok);

  const httpsLogin = await srv.api('POST', '/api/auth/login', {
    headers: { 'X-Forwarded-Proto': 'https' },
    body: { username: 'HUMAX#SMS', password: 'ownerpass1' }
  });
  const httpsCookies = httpsLogin.headers.getSetCookie ? httpsLogin.headers.getSetCookie() : [];
  check('HTTPS login sets Partitioned SameSite=None; Secure cookie',
    httpsCookies.some(c => c.startsWith('humex_session_token=') && c.includes('SameSite=None') && c.includes('Secure') && c.includes('Partitioned'))
  );

  const httpsTok = httpsCookies.map(c => c.split(';')[0]).find(c => c.startsWith('humex_session_token='));
  const httpsLogout = await srv.api('POST', '/api/auth/logout', {
    cookie: httpsTok,
    headers: { 'X-Forwarded-Proto': 'https' }
  });
  const clrCookies = httpsLogout.headers.getSetCookie ? httpsLogout.headers.getSetCookie() : [];
  check('HTTPS logout emits both Lax and Partitioned/None clear cookies',
    clrCookies.some(c => c.startsWith('humex_session_token=;') && c.includes('SameSite=Lax')) &&
    clrCookies.some(c => c.startsWith('humex_session_token=;') && c.includes('SameSite=None; Secure; Partitioned')) &&
    String(httpsLogout.headers.get('cache-control') || '').includes('no-store')
  );

  // After logout, old token is dead and /api/auth/me rejects 401
  const afterLogoutMe = await srv.api('GET', '/api/auth/me?peek=1', { cookie: httpsTok });
  check('Revoked session rejected with 401 after POST /api/auth/logout', afterLogoutMe.status === 401);

  // /ints/login?logout=1 revokes cookie AND renders 200 login page (no redirect bounce)
  const ownerLogin2 = await srv.login('HUMAX#SMS', 'ownerpass1');
  const loginLogoutGet = await srv.api('GET', '/ints/login?logout=1', {
    cookie: ownerLogin2.cookie,
    headers: { Accept: 'text/html' }
  });
  check('GET /ints/login?logout=1 returns 200 HTML without bouncing back',
    loginLogoutGet.status === 200 && typeof loginLogoutGet.data === 'string' && loginLogoutGet.data.includes('loginForm')
  );
  const afterGetLogoutMe = await srv.api('GET', '/api/auth/me?peek=1', { cookie: ownerLogin2.cookie });
  check('GET /ints/login?logout=1 destroys active session server-side', afterGetLogoutMe.status === 401);

  // 2. Catch-all & /ints/:role/* route isolation + HTML cache-busting
  const ownerFresh = await srv.login('HUMAX#SMS', 'ownerpass1');
  const agentFresh = await srv.login('agent_one', 'agentpass1');

  const unauthCatch = await srv.api('GET', '/some/random/unmatched-route', { headers: { Accept: 'text/html' } });
  check('Unauthenticated unknown HTML path redirects to /ints/login (never Owner HTML)',
    unauthCatch.status === 302 && String(unauthCatch.headers.get('location') || '') === '/ints/login'
  );

  const agentCatch = await srv.api('GET', '/some/random/unmatched-route', { cookie: agentFresh.cookie, headers: { Accept: 'text/html' } });
  check('Agent unknown HTML path redirects to Agent home',
    agentCatch.status === 302 && String(agentCatch.headers.get('location') || '') === '/ints/agent/SMSDashboard'
  );

  const agentCrossWildcard = await srv.api('GET', '/ints/owner/foo/bar', { cookie: agentFresh.cookie, headers: { Accept: 'text/html' } });
  check('Agent hitting /ints/owner/foo/bar redirects to Agent home',
    agentCrossWildcard.status === 302 && String(agentCrossWildcard.headers.get('location') || '') === '/ints/agent/SMSDashboard'
  );

  const ownerHtml = await srv.api('GET', '/ints/owner/SMSDashboard', { cookie: ownerFresh.cookie, headers: { Accept: 'text/html' } });
  const ownerShellMatches = String(ownerHtml.data || '').match(/owner-shell\.js\?v=[a-z0-9]+/g) || [];
  check('Owner HTML rewrites pre-versioned static JS ?v= to current ASSET_BUILD_VER (exactly 1 ?v=)',
    ownerHtml.status === 200 && ownerShellMatches.length === 1 && !String(ownerHtml.data || '').includes('owner-shell.js?v=20261213_v4')
  );

  // 3. VPS Health Backup Now + Rate Limits API
  const agentBackupDeny = await srv.api('POST', '/api/backup/create', { cookie: agentFresh.cookie, body: {} });
  check('Agent cannot call POST /api/backup/create (403)', agentBackupDeny.status === 403);

  const ownerBackup = await srv.api('POST', '/api/backup/create', { cookie: ownerFresh.cookie, body: {} });
  check('Owner POST /api/backup/create succeeds and creates zip file',
    ownerBackup.status === 200 && ownerBackup.data?.success === true && ownerBackup.data?.filename?.endsWith('.zip') && fs.existsSync(path.join(backupDir, ownerBackup.data.filename))
  );

  const vpsHealthRes = await srv.api('GET', '/api/owner/vps-health', { cookie: ownerFresh.cookie });
  check('VPS Health reports newly created last_backup',
    vpsHealthRes.status === 200 && vpsHealthRes.data?.disk?.last_backup?.name === ownerBackup.data?.filename
  );

  const agentRlDeny = await srv.api('GET', '/api/rate-limits', { cookie: agentFresh.cookie });
  check('Agent cannot read /api/rate-limits (403)', agentRlDeny.status === 403);

  const rlGet = await srv.api('GET', '/api/rate-limits', { cookie: ownerFresh.cookie });
  check('GET /api/rate-limits returns structured policy buckets',
    rlGet.status === 200 && rlGet.data?.api_requests && typeof rlGet.data.api_requests.limit === 'number' && !('total_pages' in rlGet.data)
  );

  const rlPut = await srv.api('PUT', '/api/rate-limits', {
    cookie: ownerFresh.cookie,
    body: { policies: { api_requests: { enabled: true, limit: 450, window: 90 } } }
  });
  const rlVerify = await srv.api('GET', '/api/rate-limits', { cookie: ownerFresh.cookie });
  check('PUT /api/rate-limits persists updated policy buckets',
    rlPut.status === 200 && rlPut.data?.success === true && rlVerify.data?.api_requests?.limit === 450 && rlVerify.data?.api_requests?.window === 90
  );

  // 4. Owner Panel DOM/VM Boot + Render Regression (Catches TDZ crash & ReferenceErrors)
  const vmErrors = [];
  const els = new Map();
  const makeEl = (id = '') => {
    const cls = new Set();
    const el = {
      id,
      tagName: 'DIV',
      style: { setProperty() {}, removeProperty() {} },
      dataset: {},
      className: '',
      _html: '',
      _text: '',
      value: '',
      checked: false,
      disabled: false,
      parentNode: {
        replaceChild(newEl, oldEl) {
          if (oldEl && oldEl.id) els.set(oldEl.id, newEl);
          if (newEl) newEl.parentNode = this;
        }
      },
      cloneNode() {
        return makeEl(this.id);
      },
      classList: {
        add(...xs) { xs.forEach(x => cls.add(x)); },
        remove(...xs) { xs.forEach(x => cls.delete(x)); },
        toggle(x, f) { if (f === undefined) { if (cls.has(x)) { cls.delete(x); return false; } cls.add(x); return true; } if (f) cls.add(x); else cls.delete(x); return !!f; },
        contains(x) { return cls.has(x); }
      },
      set innerHTML(v) { this._html = String(v ?? ''); },
      get innerHTML() { return this._html; },
      set textContent(v) { this._text = String(v ?? ''); },
      get textContent() { return this._text; },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      getAttribute() { return ''; },
      setAttribute() {},
      removeAttribute() {},
      addEventListener() {},
      removeEventListener() {},
      appendChild() {},
      remove() {},
      getBoundingClientRect() { return { width: 400, height: 220, top: 0, left: 0 }; },
      getContext() {
        return {
          clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
          fillRect() {}, fillText() {}, measureText() { return { width: 20 }; },
          createLinearGradient() { return { addColorStop() {} }; }, save() {}, restore() {}
        };
      }
    };
    return el;
  };
  ['page-content', 'zy-sidenav', 'zy-logo', 'brand-role', 'topbar-user', 'panel-username-side', 'breadcrumb', 'zy-clock'].forEach(id => {
    els.set(id, makeEl(id));
  });
  const docEl = makeEl('html');
  const bodyEl = makeEl('body');
  const docObj = {
    readyState: 'complete',
    documentElement: docEl,
    body: bodyEl,
    head: makeEl('head'),
    title: '',
    getElementById(id) { return els.get(id) || null; },
    querySelector(sel) {
      if (sel === '.zy-side-foot') return els.get('.zy-side-foot') || (els.set('.zy-side-foot', makeEl('.zy-side-foot')), els.get('.zy-side-foot'));
      if (sel === '[data-breadcrumb="1"]') return els.get('breadcrumb');
      return null;
    },
    querySelectorAll() { return []; },
    createElement(tag) { return makeEl(tag); },
    addEventListener() {}
  };
  const storageStub = () => {
    const m = new Map();
    return {
      getItem(k) { return m.has(k) ? m.get(k) : null; },
      setItem(k, v) { m.set(k, String(v)); },
      removeItem(k) { m.delete(k); },
      clear() { m.clear(); }
    };
  };
  const lStore = storageStub();
  const sStore = storageStub();
  sStore.setItem('admin_logged_in', '1');
  sStore.setItem('admin_user', JSON.stringify({ id: 1, username: 'HUMAX#SMS', role: 'Owner' }));
  lStore.setItem('active_session_active', '1');
  lStore.setItem('active_session_role', 'Owner');
  lStore.setItem('admin_logged_in', '1');
  lStore.setItem('admin_user', JSON.stringify({ id: 1, username: 'HUMAX#SMS', role: 'Owner' }));

  const timers = [];
  const sandbox = {
    console: { log() {}, info() {}, warn() {}, error: (...a) => vmErrors.push(a.map(String).join(' ')) },
    Math, JSON, Date, Array, Object, String, Number, Boolean, RegExp, Error, Promise, Map, Set, URL, URLSearchParams,
    FormData, AbortController, encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isNaN, isFinite,
    setTimeout(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; },
    clearTimeout(t) { clearTimeout(t); },
    setInterval() { return 0; },
    clearInterval() {},
    requestAnimationFrame: () => 0,
    fetch: (url, opts = {}) => fetch(srv.base + url, { ...opts, headers: { Cookie: ownerFresh.cookie, ...(opts.headers || {}) } }),
    localStorage: lStore,
    sessionStorage: sStore,
    document: docObj,
    navigator: { userAgent: 'node-test' },
    history: { replaceState() {}, pushState() {}, state: null },
    location: {
      pathname: '/ints/owner/SMSDashboard', search: '', hash: '', host: `127.0.0.1:${PORT}`, protocol: 'http:',
      replace() {}
    },
    WebSocket: function MockWs() { this.close = () => {}; },
    scrollTo() {},
    addEventListener() {},
    __INITIAL_SESSION_USER__: { id: 1, username: 'HUMAX#SMS', role: 'Owner' },
    __BRAND_SETTINGS__: { site_name: 'HUMAX SMS', logo_url: '/static/img/humex-sms-logo.png' }
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const scripts = [
    'humex-sms/static/js/shared-auth-guard.js',
    'humex-sms/static/js/shared-brand-theme.js',
    'humex-sms/static/js/shared-ui-kit.js',
    'humex-sms/static/js/owner-engine.js',
    'humex-sms/static/js/owner-features.js',
    'humex-sms/static/js/owner-shell.js',
    'humex-sms/static/js/shared-login-modal.js',
    'humex-sms/static/js/shared-url-router.js'
  ];
  let bootThrew = null;
  try {
    for (const rel of scripts) {
      const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      vm.runInContext(code, sandbox, { filename: rel });
    }
  } catch (err) {
    bootThrew = err;
  }

  check('Owner shell + engine boot in VM with ZERO TDZ/ReferenceErrors',
    !bootThrew && typeof sandbox.OWNER_ROUTE_PARENT === 'object' && typeof sandbox.renderDashboard === 'function',
    bootThrew ? String(bootThrew.stack || bootThrew) : ''
  );
  check('Owner shell builds sidebar and logout button',
    els.get('zy-sidenav').innerHTML.includes('nav-dashboard') && els.get('.zy-side-foot').innerHTML.includes('doLogout()')
  );

  const waitPage = async (page, pred, timeoutMs = 4000) => {
    sandbox.loadPage(page);
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const h = els.get('page-content').innerHTML;
      if (pred(h)) return h;
      await new Promise(r => setTimeout(r, 25));
    }
    return els.get('page-content').innerHTML;
  };

  // Test loadPage across critical Owner routes
  const dashHtml = await waitPage('dashboard', h => h.length > 200 && !h.includes('zy-skeleton-screen'));
  check('Owner dashboard renders live data cards without errors',
    dashHtml.length > 200 && !dashHtml.includes('Dashboard could not load'),
    dashHtml.slice(0, 120)
  );

  const rlHtml = await waitPage('rate-limits', h => h.includes('rl-api_requests-limit'));
  check('Rate Limits page renders policy cards cleanly',
    rlHtml.includes('rl-api_requests-limit') && rlHtml.includes('450') && !rlHtml.includes('Total Pages'),
    rlHtml.slice(0, 160)
  );

  const lpHtml = await waitPage('login-panels', h => h.includes('lp-table-card'));
  check('Login Panels escapes single quotes safely via data-name attribute',
    lpHtml.includes("data-name=\"O&#39;Reilly &lt;Panel&gt;\"") && lpHtml.includes('this.dataset.name'),
    lpHtml.slice(0, 160)
  );

  const vpsHtml = await waitPage('vps-health', h => h.includes('zyVpsTriggerBackup'));
  check('VPS Health renders metrics & Backup Now button cleanly',
    vpsHtml.includes('zyVpsTriggerBackup'),
    vpsHtml.slice(0, 120)
  );

  timers.forEach(t => clearTimeout(t));

  check('Zero VM console errors during Owner boot & page navigation', vmErrors.length === 0, vmErrors.join(' | '));

  const ok = summary('Owner Auth & Panel Regression');
  await srv.stop();
  try { fs.rmSync(backupDir, { recursive: true, force: true }); } catch (_) {}
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  process.exit(ok ? 0 : 1);
} finally {
  await srv.stop().catch(() => {});
  try { fs.rmSync(backupDir, { recursive: true, force: true }); } catch (_) {}
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
}
