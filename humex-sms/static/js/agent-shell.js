/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — Agent panel shell + dashboard
   Identical sidebar & frame structure to the Owner panel with Agent-scoped folders.
   Loads AFTER agent-engine.js / agent-pages.js.
   ═══════════════════════════════════════════════════════════════ */

/* Theme engine & sidebar toggle are provided by shared-brand-theme.js & shared-ui-kit.js */
const ZY_LOGO_SRC = window.ZY_LOGO_SRC || '/static/img/humex-sms-logo.png';

/* ── Agent menu model (exact Owner folder structure) ───────── */
const ZY_AGENT_MENU = [
  { t: null, c: '#1d4ed8', items: [
      ['Dashboard', 'dashboard', 'fa-gauge-high'],
  ] },
  { t: null, c: '#0284c7', items: [
      ['Apps Links', 'app-links', 'fa-link'],
  ] },
  { t: null, c: '#7c3aed', items: [
      ['Apps Method', 'method-vault', 'fa-film'],
  ] },
  { t: null, c: '#10b981', items: [
      ['Live Access', 'live-access', 'fa-tower-broadcast'],
  ] },
  { t: "NUMBERS & INVENTORY", i: 'fa-sim-card', c: '#1d4ed8', items: [
      ['My Numbers', 'my-sms-numbers', 'fa-mobile-screen'],
      ['Ranges Add', 'sms-ranges', 'fa-table-list'],
      ['Client Rate Set', 'client-rate-set', 'fa-tags'],
      ['Bulk Allocation', 'bulk-add', 'fa-cloud-arrow-up'],
      ['Blocked Numbers', 'blocked-numbers', 'fa-ban'],
  ] },
  { t: "SMS & ANALYTICS", i: 'fa-chart-line', c: '#059669', items: [
      ['Show Report', 'detailed-sms', 'fa-comment-sms'],
      ['Whitenoise Reports', 'cdr2', 'fa-tower-cell'],
  ] },
  { t: "USERS & NOTIFICATIONS", i: 'fa-users', c: '#0284c7', items: [
      ['Clients', 'my-clients', 'fa-users'],
      ['Notifications', 'notifications', 'fa-bell'],
  ] },
  { t: "PAYMENTS", i: 'fa-wallet', c: '#059669', items: [
      ['My Payment Requests', 'payment-requests', 'fa-hand-holding-dollar'],
      ['Client Payment Requests', 'client-payment-requests', 'fa-money-bill-transfer'],
      ['Client Payment Tracker', 'client-payment-tracker', 'fa-bullseye'],
      ['Credit Notes', 'credit-notes', 'fa-receipt'],
      ['Statements', 'usd-statements', 'fa-file-invoice-dollar'],
  ] },
  { t: "CLIENT REQUESTS", i: 'fa-inbox', c: '#0d9488', items: [
      ['Client Number Requests', 'client-requests', 'fa-sim-card'],
  ] },
  { t: null, c: '#1d4ed8', items: [
      ['My Profile', 'my-profile', 'fa-user'],
  ] },
  { t: null, c: '#0284c7', items: [
      ['Allocation History', 'allocation-history', 'fa-clock-rotate-left'],
  ] }
];

const ZY_LABELS = {
  'dashboard': 'Dashboard',
  'live-chat': 'Live Chat',
  'app-links': 'Apps Links',
  'method-vault': 'Apps Method',
  'live-access': 'Live Access',
  'sms-ranges': 'Ranges Add',
  'sms-overview': 'Ranges Add',
  'sms-ratecard': 'Ranges Add',
  'client-rate-set': 'Client Rate Set',
  'my-sms-numbers': 'My Numbers',
  'bulk-add': 'Bulk Allocation',
  'blocked-numbers': 'Blocked Numbers',
  'client-requests': 'Client Number Requests',
  'client-payment-requests': 'Client Payment Requests',
  'client-payment-tracker': 'Client Payment Tracker',
  'my-clients': 'Clients',
  'notifications': 'Notifications',
  'news-clients': 'Notifications',
  'detailed-sms': 'Show Report',
  'cdr2': 'Whitenoise Reports',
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
  'audit-logs': 'My Profile'
};
window.ZY_LABELS = ZY_LABELS;

const AGENT_ROUTE_PARENT = {
  'sms-overview': 'sms-ranges',
  'sms-ratecard': 'sms-ranges',
  'assign-to-client': 'my-sms-numbers',
  'transfer-history': 'my-sms-numbers',
  'cdr2': 'detailed-sms',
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

  const side = document.getElementById('zy-sidenav');
  if (side) {
    side.innerHTML = ZY_AGENT_MENU.map((g, gi) => {
      if (!g.t) {
        return g.items.map(([label, page, icon]) => {
          const href = (typeof window.zyPageUrl === 'function') ? window.zyPageUrl(page) : `/ints/agent/${page}`;
          const hideDef = (page === 'live-access' || page === 'method-vault' || page === 'app-links');
          return `<a class="zy-snav nav-item${hideDef ? ' zy-nav-hidden' : ''}" id="nav-${page}" data-page="${page}" href="${href}"
                ${hideDef ? 'hidden style="display:none !important;"' : ''}
                onclick="return window.zyNavClick ? window.zyNavClick(event, '${page}') : (event.preventDefault(), loadPage('${page}'), false)">
             <span class="zy-ic" style="--ic-accent:${g.c};"><i class="fas ${icon}" style="color:${g.c}"></i></span><span class="zy-snav-txt">${label}</span>
             <i class="fas fa-chevron-right zy-caret zy-caret-sm"></i>
           </a>`;
        }).join('');
      }
      const subItems = g.items.map(([label, page, icon]) => {
        const href = (typeof window.zyPageUrl === 'function') ? window.zyPageUrl(page) : `/ints/agent/${page}`;
        const hideSub = (page === 'cdr2' || page === 'notifications');
        return `<a class="zy-ssub-item${hideSub ? ' zy-nav-hidden' : ''}" id="nav-${page}" data-page="${page}" href="${href}"
              ${hideSub ? 'hidden style="display:none !important;"' : ''}
              onclick="return window.zyNavClick ? window.zyNavClick(event, '${page}') : (event.preventDefault(), loadPage('${page}'), false)">
           <i class="fas ${icon || 'fa-circle-dot'} zy-sub-ic" aria-hidden="true"></i><span class="zy-sub-txt">${label}</span>
         </a>`;
      }).join('');
      return `<div class="zy-snav" id="grp-agt-${gi}" role="button" tabindex="0" aria-expanded="false" aria-controls="sb-${gi}"
                   onclick="zyToggleGroup('sb-${gi}', this)"
                   onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();zyToggleGroup('sb-${gi}', this);}">
                <span class="zy-ic" style="--ic-accent:${g.c};"><i class="fas ${g.i || 'fa-layer-group'}" style="color:${g.c}"></i></span><span class="zy-snav-txt">${g.t}</span>
                <i class="fas fa-chevron-down zy-caret"></i>
              </div>
              <div class="zy-ssub" id="sb-${gi}" role="region">${subItems}</div>`;
    }).join('');
  }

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
  if (sub) sub.textContent = 'Agent Panel';

  // Sync active accordion group on initial load
  setTimeout(() => {
    const initPage = sessionStorage.getItem('agent_current_page') || 'dashboard';
    if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(initPage);
  }, 100);
})();

window.ZY_WHITENOISE_ACCESS = false;
window.ZY_APP_LINKS_ACCESS = false;
window.ZY_LIVE_ACCESS_ENABLED = false;
window.ZY_METHOD_VAULT_ACCESS = false;
window._zyAuthMeLoaded = false;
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
  _zySetNavVisible(document.getElementById('nav-cdr2'), allowed);
  const appAllowed = Boolean(me && me.app_links_access);
  window.ZY_APP_LINKS_ACCESS = appAllowed;
  _zySetNavVisible(document.getElementById('nav-app-links'), appAllowed);
  const mvAllowed = Boolean(me && me.method_vault_access);
  window.ZY_METHOD_VAULT_ACCESS = mvAllowed;
  _zySetNavVisible(document.getElementById('nav-method-vault'), mvAllowed);
  if (me && typeof me.live_access_enabled === 'boolean') {
    window.zySyncLiveAccessNav(me.live_access_enabled);
  }
  const curPage = String(sessionStorage.getItem('agent_current_page') || document.body?.dataset?.zyPage || '').toLowerCase();
  if (
    (curPage === 'cdr2' && !allowed) ||
    (curPage === 'app-links' && !appAllowed) ||
    (curPage === 'method-vault' && !mvAllowed) ||
    (curPage === 'live-access' && !window.ZY_LIVE_ACCESS_ENABLED)
  ) {
    try { sessionStorage.setItem('agent_current_page', 'dashboard'); } catch (_) {}
    if (typeof window.loadPage === 'function') window.loadPage('dashboard');
  }
};
if (typeof apiFetch === 'function') {
  apiFetch('/api/auth/me', { silent: true })
    .then(me => {
      if (!me) return;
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
    })
    .catch(() => {});
}

const _zyPrevLoad = loadPage;
loadPage = function (page) {
  _zyPrevLoad(page);
  const bc = document.getElementById('breadcrumb');
  if (bc) bc.textContent = ZY_LABELS[page] || page;
  if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(page);
  if (window.zyCloseSidebar) window.zyCloseSidebar();
  window.scrollTo({ top: 0 });
};

/* ═══ DASHBOARD (agent layout V4) ══════════════════════════ */
pgDashboard = async function () {
  const c = document.getElementById('page-content');
  if (typeof zyUpdateBreadcrumb === 'function') {
    zyUpdateBreadcrumb('dashboard', 'Dashboard');
  }
  try {
    const [clients, daily, periodStats, numbersRes, rangesRes, appLinksRes, earnRes, clientRatesRes, meRes] = await Promise.all([
      apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=200`).catch(() => ({ data: [] })),
      apiFetch(`/api/sms/daily-stats?agent_id=${AGENT_ID}`),
      apiFetch(`/api/sms/period-stats?agent_id=${AGENT_ID}`).catch(() => null),
      apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&limit=1` : '/api/numbers?limit=1').catch(() => ({ total: 0, data: [] })),
      apiFetch('/api/numbers/sms-ranges').catch(() => []),
      apiFetch('/api/app-links?dashboard=1&limit=10', { silent: true }).catch(() => ({ data: [] })),
      apiFetch(`/api/agent/${AGENT_ID}/earnings`).catch(() => null),
      apiFetch('/api/agent/client-rates', { silent: true }).catch(() => null),
      apiFetch('/api/auth/me', { silent: true }).catch(() => null)
    ]);
    if (meRes && typeof window.zyRefreshWhitenoiseNav === 'function') {
      window.zyRefreshWhitenoiseNav(meRes);
    }
    const agentHasWn = Boolean((meRes && meRes.whitenoise_access) || window.ZY_WHITENOISE_ACCESS);
    const appLinks = Array.isArray(appLinksRes?.data) ? appLinksRes.data.slice(0, 10) : [];

    const d = daily || {};
    const p = periodStats || {};
    const earn = earnRes || {};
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

    const apiTodaySms = Number(p.api_today != null ? p.api_today : (d.today || 0));
    const apiYestSms = Number(p.api_yesterday != null ? p.api_yesterday : (d.yesterday || 0));
    const wnTodaySms = Number(p.whitenoise_today || 0);
    const wnLast30Val = Number(p.whitenoise_last_30_days || 0);
    const totalTodaySms = Number(p.today != null ? p.today : (apiTodaySms + wnTodaySms));
    const yestSmsVal = Number(p.yesterday != null ? p.yesterday : (d.yesterday || 0));
    const last7Val = Number(p.last_7_days != null ? p.last_7_days : weeklyTraffic.reduce((a, b) => a + (Number(b) || 0), 0));
    const last30Val = Number(p.last_30_days != null ? p.last_30_days : (d.this_month || 0));
    const yearSmsVal = Number(p.year != null ? p.year : (d.this_year || 0));

    const rawRanges = Array.isArray(rangesRes) ? rangesRes : ((rangesRes && rangesRes.data) || []);
    const sortedRanges = rawRanges.slice().sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    const latestRanges = sortedRanges.slice(0, 5).map(r => {
      const pts = r.payterms || {};
      const wkRate = pts['Weekly'] !== undefined ? pts['Weekly'] : (pts['7/3'] !== undefined ? pts['7/3'] : (r.weekly_rate ?? r.agent_rate ?? r.rate ?? r.payout ?? 0.01));
      const curr = r.currency === 'EUR' ? '€' : (r.currency === 'GBP' ? '£' : '$');
      const rawDate = r.created_at || r.created || r.date_added || r.date || '';
      const dateAdded = rawDate ? String(rawDate).replace('T', ' ').slice(0, 10) : 'Active';
      const isWn = Boolean(
        r.is_whitenoise ||
        String(r.provider || '').toLowerCase().includes('whitenoise') ||
        String(r.payout_schedule || '').toLowerCase() === 'monthly30_5'
      );
      return {
        name: r.range_name || r.name || r.country || '—',
        rateFormatted: `${curr}${typeof zyFmtMoney === 'function' ? zyFmtMoney(wkRate, 4) : Number(wkRate).toFixed(4)}`,
        dateAdded,
        isWn
      };
    });

    const dashAlertHtml = '';

    const wtRaw = p.weekly_target || {};
    const wtStart = wtRaw.week_start || p.week_start || '';
    const wtEnd = wtRaw.week_end || p.week_end || '';
    const fmtPkr = v => `Rs. ${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    const hasCap = Boolean(wtRaw.has_budget_cap && Number(wtRaw.target_pkr || 0) > 0);
    const perClientTarget = Number(wtRaw.per_client_target_pkr || 1500);
    const reachedCnt = Number(wtRaw.reached_clients_count || 0);
    const totalClientsCnt = Number(wtRaw.total_clients_count != null ? wtRaw.total_clients_count : clientList.length);
    const clientWeekPkr = Number(wtRaw.client_week_total_pkr != null ? wtRaw.client_week_total_pkr : (p.weekly_pkr_used || 0));
    const carriedCnt = Number(wtRaw.carried_clients_count || 0);
    const totalCarriedPkr = Number(wtRaw.total_carried_pkr || 0);
    const reqWinOpen = Boolean(wtRaw.request_window_open);
    const winStart = wtRaw.window_start_date || wtStart;
    const winEnd = wtRaw.window_end_date || '';
    const nextWinStart = wtRaw.next_window_start || '';
    const nextWinEnd = wtRaw.next_window_end || '';
    const wtWeekSms = Number(wtRaw.week_sms != null ? wtRaw.week_sms : (p.api_week || 0));
    const wtReached = Boolean(wtRaw.reached);
    const wtPct = Number(wtRaw.percent != null ? wtRaw.percent : 0);
    const wtRawPct = Number(wtRaw.raw_percent != null ? wtRaw.raw_percent : wtPct);
    const wtStatusNote = hasCap
      ? (wtReached ? 'Weekly Target Completed' : `${fmtPkr(wtRaw.remaining_pkr || 0)} remaining`)
      : (carriedCnt > 0
          ? `${carriedCnt} client(s) rolled over (${fmtPkr(totalCarriedPkr)} combined) · ${reqWinOpen ? `2-Day Req Window Open (${winStart}–${winEnd})` : `Next 2-Day Window: ${nextWinStart}–${nextWinEnd}`}`
          : (wtReached && totalClientsCnt > 0
              ? `All Clients Completed · ${reqWinOpen ? `Req Window Open (${winStart}–${winEnd})` : `Next Window: ${nextWinStart}–${nextWinEnd}`}`
              : `Mon–Sun Client API: ${fmtPkr(clientWeekPkr)}`));
    const wtMeta = [
      `API SMS: ${wtWeekSms.toLocaleString()}`,
      `Client PKR: ${fmtPkr(clientWeekPkr)}`,
      `Reached: ${reachedCnt}/${totalClientsCnt}`,
      reqWinOpen ? 'Req Window: Open (Mon–Tue)' : `Next Window: ${nextWinStart || 'Mon'}`
    ];
    if (carriedCnt > 0) wtMeta.push(`Carried: ${fmtPkr(totalCarriedPkr)}`);
    const agentWeeklyTarget = {
      title: 'Weekly Target (Mon–Sun UTC)',
      rangeLabel: wtStart && wtEnd ? `${wtStart} → ${wtEnd} (Mon–Sun UTC)` : 'Monday → Sunday UTC',
      primaryValue: hasCap ? fmtPkr(wtRaw.earned_pkr || 0) : `${reachedCnt} / ${totalClientsCnt} Clients`,
      targetLabel: hasCap
        ? `/ ${fmtPkr(wtRaw.target_pkr || 0)} target`
        : `Per-Client Target: ${fmtPkr(perClientTarget)}`,
      statusNote: wtStatusNote,
      badgeText: wtReached
        ? 'Target Completed'
        : (reachedCnt > 0 ? `${reachedCnt} Ready` : `${wtRawPct.toFixed(1)}%`),
      badgeTone: (!wtReached && (reachedCnt > 0 || carriedCnt > 0)) ? 'amber' : '',
      percent: wtPct,
      displayPercent: wtRawPct,
      reached: wtReached,
      metaItems: wtMeta,
      page: 'client-payment-tracker'
    };

    if (typeof window.zyRenderUnifiedDashboard === 'function') {
      window.zyRenderUnifiedDashboard({
        containerId: 'page-content',
        roleLabel: 'Agent',
        alertHtml: dashAlertHtml,
        showQuickAccess: false,
        weeklyTarget: agentWeeklyTarget,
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
          agentHasWn
            ? { label: 'Whitenoise Reports', page: 'cdr2', icon: 'fa-tower-cell', tone: 'blue' }
            : { label: 'Live Chat', page: 'live-chat', icon: 'fa-comments', tone: 'blue' },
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
          { label: 'Monthly {W} (30d)', value: wnLast30Val.toLocaleString(), icon: 'fa-tower-cell', page: agentHasWn ? 'cdr2' : 'detailed-sms' },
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
