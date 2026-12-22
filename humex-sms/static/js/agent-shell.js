/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — Agent panel shell + dashboard
   Identical sidebar & frame structure to the Owner panel with Agent-scoped folders.
   Loads AFTER agent-engine.js / agent-pages.js.
   ═══════════════════════════════════════════════════════════════ */

/* Theme engine & sidebar toggle are provided by shared-brand-theme.js & shared-ui-kit.js */
const ZY_LOGO_SRC = window.ZY_LOGO_SRC || '/static/img/humex-sms-logo.png';

/* ── Agent menu model (exact Owner folder structure) ───────── */
const ZY_AGENT_MENU = [
  { t: null, c: '#2563eb', items: [
      ['Dashboard', 'dashboard', 'fa-gauge-high'],
  ] },
  { t: null, c: '#7c3aed', items: [
      ['Apps Method', 'method-vault', 'fa-film'],
  ] },
  { t: null, c: '#0891b2', items: [
      ['Own API & Numbers', 'own-api', 'fa-plug-circle-bolt'],
  ] },
  { t: null, c: '#059669', items: [
      ['CDR SMS', 'detailed-sms', 'fa-comment-sms'],
  ] },
  { t: "RANGES", i: 'fa-sim-card', c: '#2563eb', items: [
      ['My Numbers', 'my-sms-numbers', 'fa-mobile-screen'],
      ['Ranges Add', 'sms-ranges', 'fa-table-list'],
      ['Bulk Allocation', 'bulk-add', 'fa-cloud-arrow-up'],
  ] },
  { t: "CLIENT USERS", i: 'fa-users', c: '#0284c7', items: [
      ['Clients', 'my-clients', 'fa-users'],
      ['Client Rate Set', 'client-rate-set', 'fa-tags'],
      ['Client Number Requests', 'client-requests', 'fa-sim-card'],
      ['Client Payment Requests', 'client-payment-requests', 'fa-money-bill-transfer'],
      ['Client Payment Tracker', 'client-payment-tracker', 'fa-bullseye'],
      ['Subscriptions', 'subscriptions', 'fa-id-card'],
      ['Top 5 Leaderboard', 'top-leaderboard', 'fa-trophy'],
      ['Allocation History', 'allocation-history', 'fa-clock-rotate-left'],
  ] },
  { t: "MY PROFILE", i: 'fa-user-shield', c: '#4f46e5', items: [
      ['My Profile', 'my-profile', 'fa-user'],
      ['My Payment Requests', 'payment-requests', 'fa-hand-holding-dollar'],
      ['Credit Notes', 'credit-notes', 'fa-receipt'],
      ['Statements', 'usd-statements', 'fa-file-invoice-dollar'],
  ] },
  { t: null, c: '#f59e0b', items: [
      ['Notifications', 'notifications', 'fa-bell'],
  ] },
  { t: null, c: '#0284c7', items: [
      ['Apps Links', 'app-links', 'fa-link'],
  ] },
  { t: null, c: '#10b981', items: [
      ['Live Access', 'live-access', 'fa-tower-broadcast'],
  ] },
  { t: null, c: '#0d9488', items: [
      ['Whitenoise', 'wn-workspace-enter', 'fa-tower-cell'],
  ] }
];

const ZY_AGENT_WN_MENU = [
  { t: null, c: '#0d9488', items: [
      ['Dashboard', 'wn-dashboard', 'fa-tower-cell'],
  ] },
  { t: "RANGES", i: 'fa-sim-card', c: '#0d9488', items: [
      ['My Numbers', 'wn-numbers', 'fa-mobile-screen'],
      ['Ranges Add', 'wn-ranges', 'fa-table-list'],
      ['Bulk Allocation', 'wn-bulk-add', 'fa-cloud-arrow-up'],
  ] },
  { t: "CDR 2", i: 'fa-chart-line', c: '#059669', items: [
      ['Show Report', 'wn-cdr', 'fa-tower-cell'],
  ] },
  { t: null, c: '#0d9488', items: [
      ['Whitenoise', 'wn-portal', 'fa-globe'],
  ] },
  { t: "CLIENT USERS", i: 'fa-users', c: '#0284c7', items: [
      ['Return & Number Requests', 'wn-client-requests', 'fa-sim-card'],
      ['Client Tracking', 'wn-client-tracker', 'fa-bullseye'],
      ['Client Payments', 'wn-client-payments', 'fa-money-bill-transfer'],
      ['Allocation History', 'allocation-history', 'fa-clock-rotate-left'],
  ] },
  { t: "PAYMENTS", i: 'fa-wallet', c: '#16a34a', items: [
      ['My Payments', 'wn-payments', 'fa-hand-holding-dollar'],
  ] },
  { t: null, c: '#2563eb', items: [
      ['HUMAX Panel', 'ws-switch-main', 'fa-arrow-left', true],
  ] }
];

const ZY_LABELS = {
  'dashboard': 'Dashboard',
  'live-chat': 'Live Chat',
  'app-links': 'Apps Links',
  'method-vault': 'Apps Method',
  'own-api': 'Own API & Numbers',
  'live-access': 'Live Access',
  'sms-ranges': 'Ranges Add',
  'sms-overview': 'Ranges Add',
  'sms-ratecard': 'Ranges Add',
  'client-rate-set': 'Client Rate Set',
  'my-sms-numbers': 'My Numbers',
  'bulk-add': 'Bulk Allocation',
  'client-requests': 'Client Number Requests',
  'client-payment-requests': 'Client Payment Requests',
  'client-payment-tracker': 'Client Payment Tracker',
  'subscriptions': 'Subscriptions',
  'top-leaderboard': 'Top 5 Leaderboard',
  'my-clients': 'Clients',
  'notifications': 'Notifications',
  'news-clients': 'Notifications',
  'detailed-sms': 'Show Report',
  'cdr2': 'Show Report',
  'transfer-history': 'Transfer History',
  'allocation-history': 'Allocation History',
  'credit-notes': 'Credit Notes',
  'payment-requests': 'My Payment Requests',
  'bank-accounts': 'Bank Accounts',
  'usd-statements': 'USD Statements',
  'eur-statements': 'EUR Statements',
  'gbp-statements': 'GBP Statements',
  'profile': 'My Profile',
  'my-profile': 'My Profile',
  'profile-security': 'My Profile',
  '2fa': 'My Profile',
  'audit-logs': 'My Profile',
  'wn-dashboard': 'Dashboard',
  'wn-cdr': 'Show Report',
  'wn-ranges': 'Ranges Add',
  'wn-numbers': 'My Numbers',
  'wn-bulk-add': 'Bulk Allocation',
  'wn-client-rate-set': 'Client Rate Set',
  'wn-client-requests': 'Return & Number Requests',
  'wn-payments': 'My Payments',
  'wn-client-payments': 'Client Payments',
  'wn-client-tracker': 'Client Tracking',
  'wn-portal': 'Whitenoise',
  'wn-credit-notes': 'Credit Notes',
  'wn-workspace-enter': 'Whitenoise',
  'ws-switch-main': 'HUMAX Panel'
};
window.ZY_LABELS = ZY_LABELS;

const AGENT_ROUTE_PARENT = {
  'sms-overview': 'sms-ranges',
  'sms-ratecard': 'sms-ranges',
  'assign-to-client': 'my-sms-numbers',
  'transfer-history': 'my-sms-numbers',
  'cdr2': 'wn-cdr',
  'news-clients': 'notifications',
  'bank-accounts': 'payment-requests',
  'eur-statements': 'usd-statements',
  'gbp-statements': 'usd-statements',
  'my-earnings': 'payment-requests',
  'profile': 'my-profile',
  'profile-security': 'my-profile',
  '2fa': 'my-profile',
  'audit-logs': 'my-profile'
};
window.AGENT_ROUTE_PARENT = AGENT_ROUTE_PARENT;

/* ── build the shell ───────────────────────────────────────── */
(function zyBuildShell() {
  const logo = document.getElementById('zy-logo');
  if (logo) {
    const siteName = (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.site_name) || 'HUMAX SMS';
    const logoUrl = (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.logo_url) || '/static/img/humex-sms-logo.png';
    logo.innerHTML = `<span class="zy-panel-badge"><img class="zy-badge-logo" src="${logoUrl}" alt="${siteName}" onerror="this.style.display='none';"> <span class="zy-badge-name">${siteName}</span></span>`;
    logo.onclick = null;
    logo.style.cursor = 'default';
  }

  window.zyRebuildSidebarMenu = function () {
    const side = document.getElementById('zy-sidenav');
    if (!side) return;
    const isWn = Boolean(window.ZyWorkspace && window.ZyWorkspace.isWhitenoise());
    const activeMenu = isWn ? ZY_AGENT_WN_MENU : ZY_AGENT_MENU;
    side.innerHTML = activeMenu.map((g, gi) => {
      if (!g.t) {
        return g.items.map(([label, page, icon, isSwitchBtn]) => {
          const href = page === 'ws-switch-main'
            ? '/ints/agent/SMSDashboard'
            : (page === 'wn-workspace-enter'
              ? '/ints/agent/WhitenoiseDashboard'
              : ((typeof window.zyPageUrl === 'function') ? window.zyPageUrl(page) : `/ints/agent/${page}`));
          const hideDef = (page === 'live-access' || page === 'method-vault' || page === 'app-links' || page === 'own-api' || page === 'wn-workspace-enter');
          const extraCls = isSwitchBtn ? ' zy-ws-switch-nav' : '';
          return `<a class="zy-snav nav-item${extraCls}${hideDef ? ' zy-nav-hidden' : ''}" id="nav-${page}" data-page="${page}" href="${href}"
                ${hideDef ? 'hidden style="display:none !important;"' : ''}
                onclick="return window.zyNavClick ? window.zyNavClick(event, '${page}') : (event.preventDefault(), loadPage('${page}'), false)">
             <span class="zy-ic" style="--ic-accent:${g.c};"><i class="fas ${icon}"></i></span><span class="zy-snav-txt">${label}</span>
             <i class="fas fa-chevron-right zy-caret zy-caret-sm"></i>
           </a>`;
        }).join('');
      }
      const subItems = g.items.map(([label, page, icon]) => {
        const href = (typeof window.zyPageUrl === 'function') ? window.zyPageUrl(page) : `/ints/agent/${page}`;
        const hideSub = (page === 'cdr2');
        const subId = (page === 'notifications') ? 'nav-notifications-profile' : `nav-${page}`;
        return `<a class="zy-ssub-item${hideSub ? ' zy-nav-hidden' : ''}" id="${subId}" data-page="${page}" href="${href}"
              ${hideSub ? 'hidden style="display:none !important;"' : ''}
              onclick="return window.zyNavClick ? window.zyNavClick(event, '${page}') : (event.preventDefault(), loadPage('${page}'), false)">
           <i class="fas ${icon || 'fa-circle-dot'} zy-sub-ic" aria-hidden="true"></i><span class="zy-sub-txt">${label}</span>
         </a>`;
      }).join('');
      return `<div class="zy-snav" id="grp-agt-${gi}" role="button" tabindex="0" aria-expanded="false" aria-controls="sb-${gi}"
                   onclick="zyToggleGroup('sb-${gi}', this)"
                   onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();zyToggleGroup('sb-${gi}', this);}">
                <span class="zy-ic" style="--ic-accent:${g.c};"><i class="fas ${g.i || 'fa-layer-group'}"></i></span><span class="zy-snav-txt">${g.t}</span>
                <i class="fas fa-chevron-down zy-caret"></i>
              </div>
              <div class="zy-ssub" id="sb-${gi}" style="--ic-accent:${g.c};" role="region">${subItems}</div>`;
    }).join('');

    const sub = document.getElementById('agent-name-sub');
    if (sub) sub.textContent = isWn ? 'Whitenoise Workspace' : 'Agent Panel';

    _zySetNavVisible(document.getElementById('nav-wn-workspace-enter'), Boolean(window.ZY_WHITENOISE_ACCESS));
    _zySetNavVisible(document.getElementById('nav-app-links'), Boolean(window.ZY_APP_LINKS_ACCESS));
    _zySetNavVisible(document.getElementById('nav-method-vault'), Boolean(window.ZY_METHOD_VAULT_ACCESS));
    _zySetNavVisible(document.getElementById('nav-own-api'), Boolean(window.ZY_OWN_API_ACCESS));
    _zySetNavVisible(document.getElementById('nav-live-access'), Boolean(window.ZY_LIVE_ACCESS_ENABLED));

    const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('agent_current_page') || (isWn ? 'wn-dashboard' : 'dashboard'));
    if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(AGENT_ROUTE_PARENT[curPage] || curPage);
    if (window.HumexI18n && typeof window.HumexI18n.applyTranslations === 'function') {
      try { window.HumexI18n.applyTranslations(); } catch (_) {}
    }
  };
  window.zyRebuildSidebarMenu();

  const foot = document.querySelector('.zy-side-foot');
  if (foot) {
    foot.innerHTML = `<button type="button" class="zy-side-logout" onclick="doLogout()" aria-label="Logout"><i class="fas fa-arrow-right-from-bracket"></i><span>Logout</span></button>`;
  }

  function tick() {
    const el = document.getElementById('zy-clock'); if (!el) return;
    if (typeof window.zyFormatUtc === 'function') {
      el.textContent = window.zyFormatUtc(new Date());
    } else {
      const d = new Date(), p = n => String(n).padStart(2, '0');
      el.textContent = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    }
  }
  tick();
  if (window._zyAgentClockTimer) clearInterval(window._zyAgentClockTimer);
  window._zyAgentClockTimer = setInterval(tick, 1000);

  let sess = {};
  try { sess = JSON.parse(sessionStorage.getItem('admin_user') || '{}'); } catch (e) {}
  const u = (window.AGENT_USER && AGENT_USER.username) || sess.username || 'Agent';
  ['panel-username-side', 'agent-username'].forEach(id => {
    const el = document.getElementById(id); if (el) el.textContent = u;
  });
  const sub = document.getElementById('agent-name-sub');
  if (sub) sub.textContent = (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise()) ? 'Whitenoise Workspace' : 'Agent Panel';

  // Sync active accordion group on initial load
  setTimeout(() => {
    const urlPage = (typeof window.zyPageFromUrl === 'function') ? window.zyPageFromUrl() : null;
    const initPage = urlPage || (document.body && document.body.dataset && document.body.dataset.zyPage) || sessionStorage.getItem('agent_current_page') || 'dashboard';
    if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(AGENT_ROUTE_PARENT[initPage] || initPage);
  }, 100);
})();

window.ZY_WHITENOISE_ACCESS = false;
window.ZY_APP_LINKS_ACCESS = false;
window.ZY_LIVE_ACCESS_ENABLED = false;
window.ZY_LIVE_ACCESS_CLIENTS_ENABLED = false;
window.ZY_METHOD_VAULT_ACCESS = false;
window.ZY_OWN_API_ACCESS = false;
window._zyAuthMeLoaded = false;
window.zyOnWorkspaceChange = function () {
  if (typeof window.zyRebuildSidebarMenu === 'function') window.zyRebuildSidebarMenu();
};
function _zySetNavVisible(el, visible) {
  if (!el) return;
  const show = Boolean(visible);
  el.classList.toggle('zy-nav-hidden', !show);
  el.hidden = !show;
  if (show) {
    el.style.removeProperty('display');
  } else {
    el.style.setProperty('display', 'none', 'important');
  }
}
window.zySyncLiveAccessNav = function(enabled) {
  window.ZY_LIVE_ACCESS_ENABLED = Boolean(enabled);
  _zySetNavVisible(document.getElementById('nav-live-access'), window.ZY_LIVE_ACCESS_ENABLED);
};
window.zyRefreshWhitenoiseNav = function(me) {
  window._zyAuthMeLoaded = true;
  const allowed = Boolean(me && me.whitenoise_access);
  window.ZY_WHITENOISE_ACCESS = allowed;
  _zySetNavVisible(document.getElementById('nav-wn-workspace-enter'), allowed);
  _zySetNavVisible(document.getElementById('nav-cdr2'), allowed);
  const appAllowed = Boolean(me && me.app_links_access);
  window.ZY_APP_LINKS_ACCESS = appAllowed;
  _zySetNavVisible(document.getElementById('nav-app-links'), appAllowed);
  const mvAllowed = Boolean(me && me.method_vault_access);
  window.ZY_METHOD_VAULT_ACCESS = mvAllowed;
  _zySetNavVisible(document.getElementById('nav-method-vault'), mvAllowed);
  const ownApiAllowed = Boolean(me && me.own_api_access);
  window.ZY_OWN_API_ACCESS = ownApiAllowed;
  _zySetNavVisible(document.getElementById('nav-own-api'), ownApiAllowed);
  if (me && typeof me.live_access_clients_enabled === 'boolean') {
    window.ZY_LIVE_ACCESS_CLIENTS_ENABLED = me.live_access_clients_enabled;
  }
  if (me && typeof me.live_access_enabled === 'boolean') {
    window.zySyncLiveAccessNav(me.live_access_enabled);
  }
  const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('agent_current_page') || '').toLowerCase();
  if ((curPage === 'cdr2' || curPage.startsWith('wn-')) && !allowed) {
    if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
      window.ZyWorkspace.set('main', 'dashboard');
    } else {
      try { sessionStorage.setItem('agent_current_page', 'dashboard'); } catch (_) {}
      if (typeof window.loadPage === 'function') window.loadPage('dashboard');
    }
    return;
  }
  if (
    (curPage === 'app-links' && !appAllowed) ||
    (curPage === 'method-vault' && !mvAllowed) ||
    (curPage === 'own-api' && !ownApiAllowed) ||
    (curPage === 'live-access' && !window.ZY_LIVE_ACCESS_ENABLED)
  ) {
    try { sessionStorage.setItem('agent_current_page', 'dashboard'); } catch (_) {}
    if (typeof window.loadPage === 'function') window.loadPage('dashboard');
  }
};
if (typeof apiFetch === 'function') {
  window._zyAgentBootMePromise = apiFetch('/api/auth/me', { silent: true })
    .then(me => {
      if (!me) return null;
      if (me.id != null) {
        AGENT_ID = me.id;
        AGENT_USER = Object.assign({}, AGENT_USER || {}, me);
        AGENT_USERNAME = me.username || AGENT_USERNAME || 'Agent';
        window.AGENT_ID = AGENT_ID;
        window.AGENT_USER = AGENT_USER;
        window.AGENT_USERNAME = AGENT_USERNAME;
        try { sessionStorage.setItem('admin_user', JSON.stringify(AGENT_USER)); } catch (_) {}
        const uEl = document.getElementById('panel-username-side') || document.getElementById('agent-username');
        if (uEl) uEl.textContent = AGENT_USERNAME;
      }
      window.zyRefreshWhitenoiseNav(me);
      if (window.BrandTheme && typeof window.BrandTheme.setUserTheme === 'function') {
        window.BrandTheme.setUserTheme(me.theme_key, me.theme_mode);
      }
      return me;
    })
    .catch(() => null);
}

const _zyPrevLoad = loadPage;
loadPage = function (page) {
  if (page === 'wn-workspace-enter') {
    if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
      window.ZyWorkspace.set('whitenoise', 'wn-dashboard');
    }
    return;
  }
  if (page === 'ws-switch-main') {
    if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
      window.ZyWorkspace.set('main', 'dashboard');
    }
    return;
  }
  const prevPage = String(window._zyLastRenderedPage || document.body?.dataset?.zyPage || '');
  const isSamePage = Boolean(prevPage && prevPage === String(page || ''));
  const keepScroll = isSamePage || Boolean(window.__ZY_PRESERVE_SCROLL__);
  window._zyLastRenderedPage = String(page || '');
  _zyPrevLoad(page);
  const bc = document.getElementById('breadcrumb');
  if (bc) bc.textContent = ZY_LABELS[page] || page;
  if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(AGENT_ROUTE_PARENT[page] || page);
  if (window.zyCloseSidebar) window.zyCloseSidebar();
  if (!keepScroll) window.scrollTo({ top: 0 });
};

/* ═══ DASHBOARD (agent layout V4 — Main API Mode) ══════════ */
pgDashboard = async function () {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  const c = document.getElementById('page-content');
  if (typeof zyUpdateBreadcrumb === 'function') {
    zyUpdateBreadcrumb('dashboard', 'Dashboard');
  }
  try {
    const mePromise = window._zyAgentBootMePromise || apiFetch('/api/auth/me', { silent: true }).catch(() => null);
    window._zyAgentBootMePromise = null;
    const [clients, daily, periodStats, numbersRes, rangesRes, appLinksRes, earnRes, clientRatesRes, meRes] = await Promise.all([
      apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=200`).catch(() => ({ data: [] })),
      apiFetch(`/api/sms/daily-stats?agent_id=${AGENT_ID}&workspace=main`),
      apiFetch(`/api/sms/period-stats?agent_id=${AGENT_ID}&workspace=main`).catch(() => null),
      apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&workspace=main&limit=1` : '/api/numbers?workspace=main&limit=1').catch(() => ({ total: 0, data: [] })),
      apiFetch('/api/numbers/sms-ranges?workspace=main').catch(() => []),
      apiFetch('/api/app-links?dashboard=1&limit=10', { silent: true }).catch(() => ({ data: [] })),
      apiFetch(`/api/agent/${AGENT_ID}/earnings?workspace=main`).catch(() => null),
      apiFetch('/api/agent/client-rates?workspace=main', { silent: true }).catch(() => null),
      mePromise
    ]);
    if (meRes && typeof window.zyRefreshWhitenoiseNav === 'function') {
      window.zyRefreshWhitenoiseNav(meRes);
    }
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    const appLinks = Array.isArray(appLinksRes?.data) ? appLinksRes.data.slice(0, 10) : [];

    const d = daily || {};
    const p = periodStats || {};
    const clientList = Array.isArray(clients) ? clients : ((clients && clients.data) || []);
    const numberCount = (numbersRes && typeof numbersRes.total === 'number')
      ? numbersRes.total
      : ((numbersRes && numbersRes.data && numbersRes.data.length) || 0);

    const weeklyTraffic = (p.weekly_traffic && p.weekly_traffic.length === 7)
      ? p.weekly_traffic
      : (d.weekly_traffic && d.weekly_traffic.length === 7 ? d.weekly_traffic : [0, 0, 0, 0, 0, 0, 0]);
    const weeklyLabels = (p.weekly_labels && p.weekly_labels.length === 7)
      ? p.weekly_labels
      : Array.from({ length: 7 }, (_, i) => {
          const dt = new Date(Date.now() - (6 - i) * 86400000);
          const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          return `${days[dt.getUTCDay()]} ${dt.getUTCDate()}`;
        });

    const apiTodaySms = Number(p.api_today != null ? p.api_today : (p.today != null ? p.today : (d.today || 0)));
    const apiYestSms = Number(p.api_yesterday != null ? p.api_yesterday : (p.yesterday != null ? p.yesterday : (d.yesterday || 0)));
    const yestSmsVal = Number(p.yesterday != null ? p.yesterday : (d.yesterday || 0));
    const last7Val = Number(p.last_7_days != null ? p.last_7_days : weeklyTraffic.reduce((a, b) => a + (Number(b) || 0), 0));
    const last30Val = Number(p.last_30_days != null ? p.last_30_days : (d.this_month || 0));
    const yearSmsVal = Number(p.year != null ? p.year : (d.this_year || 0));

    const rawRanges = Array.isArray(rangesRes) ? rangesRes : ((rangesRes && rangesRes.data) || []);
    const sortedRanges = rawRanges
      .filter(r => !(r.is_whitenoise || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5'))
      .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    const latestRanges = sortedRanges.slice(0, 5).map(r => {
      const pts = r.payterms || {};
      const wkRate = pts['Weekly'] !== undefined ? pts['Weekly'] : (pts['7/3'] !== undefined ? pts['7/3'] : (r.weekly_rate ?? r.agent_rate ?? r.rate ?? r.payout ?? 0.01));
      const curr = r.currency === 'EUR' ? '€' : (r.currency === 'GBP' ? '£' : '$');
      const rawDate = r.created_at || r.created || r.date_added || r.date || '';
      const dateAdded = rawDate ? String(rawDate).replace('T', ' ').slice(0, 10) : 'Active';
      return {
        name: r.range_name || r.name || r.country || '—',
        rateFormatted: `${curr}${typeof zyFmtMoney === 'function' ? zyFmtMoney(wkRate, 4) : Number(wkRate).toFixed(4)}`,
        dateAdded,
        isWn: false
      };
    });

    const dashAlertHtml = '';

    const agentHasLiveAccess = Boolean((meRes && typeof meRes.live_access_enabled === 'boolean') ? meRes.live_access_enabled : window.ZY_LIVE_ACCESS_ENABLED);
    if (typeof window.zyRenderUnifiedDashboard === 'function') {
      window.zyRenderUnifiedDashboard({
        containerId: 'page-content',
        roleLabel: 'Agent',
        alertHtml: dashAlertHtml,
        showQuickAccess: false,
        showLiveAccess: agentHasLiveAccess,
        weeklyTarget: null,
        rangesRoute: 'sms-ranges',
        reportsRoute: 'detailed-sms',
        notificationsRoute: 'notifications',
        chartId: 'zy-agent-week-chart',
        chartTodayTotal: apiTodaySms,
        weeklyLabels,
        weeklyTraffic,
        hero: {
          label: 'Today SMS',
          value: apiTodaySms,
          yesterday: apiYestSms,
          subtitle: 'SMS on your numbers today (UTC)',
          icon: 'fa-check',
          page: 'detailed-sms'
        },
        moneyCards: [],
        shortcuts: [
          { label: 'My Numbers', page: 'my-sms-numbers', icon: 'fa-mobile-screen', tone: 'blue' },
          { label: 'My Clients', page: 'my-clients', icon: 'fa-users', tone: 'green' },
          { label: 'Client Rate Set', page: 'client-rate-set', icon: 'fa-tags', tone: 'blue' },
          { label: 'Show Report', page: 'detailed-sms', icon: 'fa-comment-sms', tone: 'green' },
          { label: 'Bulk Allocation', page: 'bulk-add', icon: 'fa-cloud-arrow-up', tone: 'blue' },
          { label: 'Client Payouts', page: 'client-payment-requests', icon: 'fa-money-bill-transfer', tone: 'green' }
        ],
        volumes: [
          { label: 'Yesterday SMS', value: yestSmsVal, page: 'detailed-sms' },
          { label: 'SMS Last 7 Days', value: last7Val, page: 'detailed-sms' },
          { label: 'SMS Last 30 Days', value: last30Val, page: 'detailed-sms' },
          { label: 'Yearly SMS', value: yearSmsVal, page: 'detailed-sms' }
        ],
        summaryTitle: 'Agent Snapshot',
        summaryRows: [
          { label: 'My Clients', value: clientList.length.toLocaleString(), icon: 'fa-users', page: 'my-clients' },
          { label: 'My Numbers', value: numberCount.toLocaleString(), icon: 'fa-mobile-screen', page: 'my-sms-numbers' },
          { label: 'Yesterday SMS', value: yestSmsVal.toLocaleString(), icon: 'fa-chart-line', page: 'detailed-sms' },
          { label: 'SMS Last 7 Days', value: last7Val.toLocaleString(), icon: 'fa-comment-sms', page: 'detailed-sms' }
        ],
        latestRanges,
        appLinks
      });
    }
  } catch (err) {
    console.error('Agent dashboard error:', err);
    c.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="text-align:center;padding:30px;">
        Dashboard could not load. <button class="zy-gear" onclick="pgDashboard()">Retry</button></div></div>`;
  }
};
