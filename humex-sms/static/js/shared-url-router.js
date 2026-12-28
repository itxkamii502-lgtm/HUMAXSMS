/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — Universal SPA Router, Deep Links & History Sync (V4)
   - Zero full-page reloads
   - 1:1 Canonical URL /ints/:role/:CanonicalSlug for every sidebar route
   - Preserves human-readable breadcrumb & <title> labels across all roles
   - Synchronizes active sidebar item, accordion group & Back/Forward state
   ═══════════════════════════════════════════════════════════════ */
(function () {
  const MAPS = {
    owner: {
      'dashboard': 'SMSDashboard',
      'live-chat': 'LiveChat',
      'my-numbers': 'SMSNumbers',
      'verify-numbers': 'NumberVerify',
      'bulk-allocation': 'SMSBulkAllocations',
      'allocation-history': 'AllocationHistory',
      'sms-ranges': 'SMSRanges',
      'lamix-ranges': 'LamixRanges',
      'sms-rate-card': 'SMSRateCard',
      'upload-numbers': 'UploadNumbers',
      'smart-sheet-import': 'SmartSheetImport',
      'bulk-range-import': 'BulkRangeImport',
      'blacklist-management': 'Blacklist',
      'revoke-numbers': 'BlockedNumbers',
      'blocked-numbers': 'BlockedNumbers',
      'number-transfers-log': 'TransferHistory',
      'my-sms': 'SMSReports',
      'cdr2': 'CDR2',
      'profit-stats': 'ProfitStats',
      'live-otp-feed': 'LiveOtpFeed',
      'sms-analytics': 'SMSAnalytics',
      'failed-sms': 'FailedSMS',
      'live-traffic': 'LiveTraffic',
      'login-panels': 'LoginPanels',
      'cr-api-panels': 'CRAPIPanels',
      'lamix-panels': 'LamixPanels',
      'whitenoise-panels': 'WhitenoiseReports',
      'registration-requests': 'RegistrationRequests',
      'agent-requests': 'NumberRequests',
      'number-requests': 'AgentNumberRequests',
      'payout-requests': 'PaymentRequests',
      'my-payouts': 'MyPayouts',
      'statements': 'Statements',
      'usd-statements': 'USDStatements',
      'eur-statements': 'EURStatements',
      'gbp-statements': 'GBPStatements',
      'credit-notes': 'CreditNotes',
      'users': 'Users',
      'agents': 'Agents',
      'clients': 'Clients',
      'hierarchy': 'Hierarchy',
      'account-balances': 'AccountBalances',
      'audit-logs': 'AuditLogs',
      'login-activity': 'LoginActivity',
      'firewall-dashboard': 'FirewallDashboard',
      'blocked-ips': 'BlockedIPs',
      'firewall-events': 'FirewallEvents',
      'rate-limits': 'RateLimits',
      'firewall-rates': 'FirewallRates',
      'business-reports': 'BusinessReports',
      'permissions': 'Permissions',
      'services-cli': 'ServicesCLI',
      'cli-manager': 'CLIManager',
      'services-manager': 'ServicesManager',
      'backup-restore': 'BackupRestore',
      'announcements': 'Announcements',
      'notifications': 'Notifications',
      'support-tickets': 'SupportTickets',
      'my-profile': 'Profile',
      'profile': 'Profile',
      'profile-security': 'ProfileSecurity',
      '2fa': 'TwoFactorAuth',
      'general-settings': 'GeneralSettings',
      'fx-limits-settings': 'FXLimitsSettings',
      'theme-settings': 'ThemeSettings',
      'method-vault-settings': 'MethodVaultSettings',
      'security-settings': 'SecuritySettings',
      'vps-health': 'VPSHealth',
      'system-health': 'SystemHealth',
      'app-links': 'AppsLinks',
      'wn-dashboard': 'WhitenoiseDashboard',
      'wn-cdr': 'WhitenoiseCDR',
      'wn-panels': 'WhitenoiseExcel',
      'wn-ranges': 'WhitenoiseRanges',
      'wn-smart-import': 'WhitenoiseSmartImport',
      'wn-numbers': 'WhitenoiseNumbers',
      'wn-bulk-allocation': 'WhitenoiseBulkAllocation',
      'wn-blocked-numbers': 'WhitenoiseBlockedNumbers',
      'wn-agent-requests': 'WhitenoiseAgentRequests',
      'wn-agents': 'WhitenoiseAgents',
      'wn-payout-requests': 'WhitenoisePayouts',
      'wn-account-balances': 'WhitenoiseBalances',
      'wn-credit-notes': 'WhitenoiseCreditNotes',
      'wn-analytics': 'WhitenoiseAnalytics',
      'wn-profit-stats': 'WhitenoiseProfitStats',
      'wn-business-reports': 'WhitenoiseBusinessReports'
    },
    agent: {
      'dashboard': 'SMSDashboard',
      'live-chat': 'LiveChat',
      'my-sms-numbers': 'MySMSNumbers',
      'bulk-add': 'BulkAllocation',
      'client-requests': 'NumberRequests',
      'sms-ranges': 'SMSRanges',
      'sms-overview': 'SMSRanges',
      'sms-ratecard': 'SMSRateCard',
      'client-rate-set': 'ClientRateSet',
      'transfer-history': 'TransferHistory',
      'allocation-history': 'AllocationHistory',
      'my-clients': 'Clients',
      'notifications': 'Notifications',
      'news-clients': 'Notifications',
      'detailed-sms': 'DetailedSMSReports',
      'cdr2': 'CDR2',
      'payment-requests': 'MyPaymentRequests',
      'client-payment-requests': 'ClientPaymentRequests',
      'client-payment-tracker': 'ClientPaymentTracker',
      'subscriptions': 'Subscriptions',
      'credit-notes': 'CreditNotes',
      'usd-statements': 'USDStatements',
      'eur-statements': 'EURStatements',
      'gbp-statements': 'GBPStatements',
      'bank-accounts': 'BankAccounts',
      'my-earnings': 'PaymentRequests',
      'profile': 'Profile',
      'my-profile': 'Profile',
      'profile-security': 'ProfileSecurity',
      '2fa': 'TwoFactorAuth',
      'audit-logs': 'AuditLogs',
      'app-links': 'AppsLinks',
      'method-vault': 'MethodVault',
      'own-api': 'OwnApi',
      'live-access': 'LiveAccess',
      'my-team': 'MyTeam',
      'top-leaderboard': 'TopLeaderboard',
      'wn-dashboard': 'WhitenoiseDashboard',
      'wn-cdr': 'WhitenoiseCDR',
      'wn-ranges': 'WhitenoiseRanges',
      'wn-numbers': 'WhitenoiseNumbers',
      'wn-bulk-add': 'WhitenoiseBulkAdd',
      'wn-client-rate-set': 'WhitenoiseClientRateSet',
      'wn-client-requests': 'WhitenoiseClientRequests',
      'wn-payments': 'WhitenoisePayments',
      'wn-client-payments': 'WhitenoiseClientPayments',
      'wn-client-tracker': 'WhitenoiseClientTracker',
      'wn-credit-notes': 'WhitenoiseCreditNotes',
      'wn-portal': 'WhitenoisePortal'
    },
    client: {
      'dashboard': 'SMSDashboard',
      'live-chat': 'LiveChat',
      'my-numbers': 'MySMSNumbers',
      'sms-overview': 'SMSRanges',
      'sms-ranges': 'SMSRanges',
      'sms-ratecard': 'SMSRateCard',
      'news': 'Notifications',
      'notifications': 'Notifications',
      'my-sms': 'SMSCDRStats',
      'cdr2': 'CDR2',
      'payout-requests': 'PaymentRequests',
      'my-balance': 'MyBalance',
      'my-earnings': 'CreditNotes',
      'my-profile': 'Profile',
      'profile': 'Profile',
      'profile-security': 'ProfileSecurity',
      '2fa': 'TwoFactorAuth',
      'audit-logs': 'AuditLogs',
      'app-links': 'AppsLinks',
      'live-access': 'LiveAccess',
      'my-team': 'MyTeam',
      'top-leaderboard': 'TopLeaderboard',
      'wn-dashboard': 'WhitenoiseDashboard',
      'wn-cdr': 'WhitenoiseCDR',
      'wn-ranges': 'WhitenoiseRanges',
      'wn-numbers': 'WhitenoiseNumbers',
      'wn-payments': 'WhitenoisePayments',
      'wn-credit-notes': 'WhitenoiseCreditNotes',
      'wn-portal': 'WhitenoisePortal'
    }
  };
  MAPS.admin = MAPS.owner;

  const CANONICAL_URL_TO_PAGE = {
    owner: {
      profile: 'my-profile',
      livechat: 'live-chat',
      numberrequests: 'agent-requests',
      agentpaymentrequests: 'payout-requests',
      searchsms: 'my-sms',
      deliverylogs: 'my-sms',
      liveaccess: 'live-access',
      vpshealth: 'vps-health',
      fxlimitssettings: 'fx-limits-settings',
      themesettings: 'theme-settings',
      methodvaultsettings: 'method-vault-settings',
      notifications: 'notifications',
      appslinks: 'app-links',
      smartsheetimport: 'smart-sheet-import',
      numberverify: 'verify-numbers',
      lamixpanels: 'lamix-panels',
      lamixranges: 'lamix-ranges'
    },
    agent: {
      profile: 'my-profile',
      livechat: 'live-chat',
      appslinks: 'app-links',
      smsranges: 'sms-ranges',
      clientrateset: 'client-rate-set',
      clientpaymentrequests: 'client-payment-requests',
      clientpaymenttracker: 'client-payment-tracker',
      subscriptions: 'subscriptions',
      mypaymentrequests: 'payment-requests',
      notifications: 'notifications',
      bulkadd: 'bulk-add',
      assigntoclient: 'my-sms-numbers',
      summarysms: 'detailed-sms',
      clientsmsstats: 'detailed-sms',
      smsrangestats: 'detailed-sms',
      smsnumberstats: 'detailed-sms',
      allocationhistory: 'allocation-history',
      methodvault: 'method-vault',
      ownapi: 'own-api',
      liveaccess: 'live-access',
      topleaderboard: 'top-leaderboard'
    },
    client: {
      profile: 'my-profile',
      livechat: 'live-chat',
      appslinks: 'app-links',
      smsranges: 'sms-overview',
      notifications: 'news',
      liveaccess: 'live-access',
      topleaderboard: 'top-leaderboard'
    }
  };

  const parts = location.pathname.split('/').filter(Boolean);
  let role = parts[0] === 'ints' ? parts[1] : null;
  if (!role) {
    const p = location.pathname.toLowerCase();
    if (p.includes('client')) role = 'client';
    else if (p.includes('agent')) role = 'agent';
    else role = 'owner';
  }
  role = role.toLowerCase();
  if (role === 'admin') role = 'owner';
  const map = MAPS[role] || MAPS.owner;

  const reverse = {};
  Object.keys(map).forEach(k => {
    const segKey = map[k].toLowerCase();
    if (!reverse[segKey]) reverse[segKey] = k;
  });
  const overrides = CANONICAL_URL_TO_PAGE[role] || {};
  Object.keys(overrides).forEach(segKey => {
    reverse[segKey] = overrides[segKey];
  });

  function fallbackSlug(page) {
    return String(page || 'dashboard')
      .split(/[-_]+/)
      .filter(Boolean)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join('') || 'SMSDashboard';
  }

  function slugFor(page) {
    return map[page] || fallbackSlug(page);
  }

  function urlFor(page) {
    return `/ints/${role}/${slugFor(page)}`;
  }

  function syncAllNavHrefs(root) {
    try {
      const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
      scope.querySelectorAll('a[data-page]').forEach(a => {
        const p = a.getAttribute('data-page');
        if (p) a.setAttribute('href', urlFor(p));
      });
    } catch (e) {}
  }

  const WS_KEY = `humex_ws_${role}`;
  const WN_PAGE_SET = new Set([
    'wn-dashboard', 'wn-cdr', 'wn-panels', 'wn-ranges', 'wn-smart-import', 'smart-sheet-import',
    'wn-numbers', 'wn-bulk-allocation', 'wn-blocked-numbers', 'wn-agent-requests', 'wn-agents',
    'wn-payout-requests', 'wn-account-balances', 'wn-credit-notes',
    'wn-analytics', 'wn-profit-stats', 'wn-business-reports',
    'wn-bulk-add', 'wn-client-rate-set', 'wn-client-requests',
    'wn-payments', 'wn-client-payments', 'wn-client-tracker', 'wn-portal'
  ]);
  const SHARED_WS_PAGE_SET = new Set([
    'live-chat', 'allocation-history', 'number-transfers-log'
  ]);

  const WN_OWNER_ALLOWED_PAGES = new Set([
    ...WN_PAGE_SET,
    'cdr2', 'whitenoise-panels', 'smart-sheet-import',
    'my-profile', 'profile', 'profile-security', '2fa',
    'notifications', 'allocation-history', 'number-transfers-log'
  ]);

  function getOwnerPortalScope() {
    if (role !== 'owner' && role !== 'admin') return '';
    try {
      if (window.HumexAuth && typeof window.HumexAuth.getOwnerScope === 'function') {
        return window.HumexAuth.getOwnerScope();
      }
    } catch (_) {}
    try {
      const initU = window.__INITIAL_SESSION_USER__;
      if (initU && initU.owner_scope) return String(initU.owner_scope).toLowerCase();
      if (initU && String(initU.username || '').trim().toLowerCase() === 'humax#wht') return 'whitenoise';
    } catch (_) {}
    if (window._zyOwnerScope) return String(window._zyOwnerScope).toLowerCase();
    return 'main';
  }

  function canAccessWhitenoiseWs() {
    if (role === 'owner' || role === 'admin') {
      return getOwnerPortalScope() === 'whitenoise';
    }
    if (!window._zyAuthMeLoaded) return true;
    return Boolean(window.ZY_WHITENOISE_ACCESS);
  }

  function readWorkspaceMode() {
    if (role === 'owner' || role === 'admin') {
      return getOwnerPortalScope() === 'whitenoise' ? 'whitenoise' : 'main';
    }
    try {
      const saved = String(sessionStorage.getItem(WS_KEY) || '').toLowerCase();
      if (saved === 'whitenoise' && canAccessWhitenoiseWs()) return 'whitenoise';
    } catch (_) {}
    return 'main';
  }

  function syncWorkspaceBodyAttr(mode) {
    try {
      let m;
      if (role === 'owner' || role === 'admin') {
        m = getOwnerPortalScope() === 'whitenoise' ? 'whitenoise' : 'main';
      } else if (mode === 'whitenoise' || mode === 'main') {
        m = mode;
      } else if (typeof mode === 'string' && mode.trim()) {
        const raw = mode.trim().toLowerCase();
        m = (WN_PAGE_SET.has(raw) && canAccessWhitenoiseWs()) ? 'whitenoise' : readWorkspaceMode();
      } else {
        m = readWorkspaceMode();
      }
      if (document.body) {
        document.body.dataset.zyWorkspace = m;
        document.body.classList.toggle('zy-ws-whitenoise', m === 'whitenoise');
        document.body.classList.toggle('zy-ws-main', m !== 'whitenoise');
      }
      if (typeof window.zyOnWorkspaceChange === 'function') {
        window.zyOnWorkspaceChange(m);
      }
      return m;
    } catch (_) {
      return 'main';
    }
  }

  window.ZyWorkspace = {
    get: readWorkspaceMode,
    isWhitenoise: () => readWorkspaceMode() === 'whitenoise',
    isWnPage: (p) => WN_PAGE_SET.has(String(p || '').toLowerCase().trim()),
    isSharedPage: (p) => SHARED_WS_PAGE_SET.has(String(p || '').toLowerCase().trim()),
    sync: syncWorkspaceBodyAttr,
    set: function (mode, targetPage) {
      let next = (String(mode || '').toLowerCase() === 'whitenoise' && canAccessWhitenoiseWs()) ? 'whitenoise' : 'main';
      if (role === 'owner' || role === 'admin') {
        next = getOwnerPortalScope() === 'whitenoise' ? 'whitenoise' : 'main';
      }
      try { sessionStorage.setItem(WS_KEY, next); } catch (_) {}
      syncWorkspaceBodyAttr(next);
      const dest = (role === 'owner' || role === 'admin')
        ? (next === 'whitenoise' ? (WN_OWNER_ALLOWED_PAGES.has(String(targetPage || '').toLowerCase()) ? targetPage : 'wn-dashboard') : (WN_PAGE_SET.has(String(targetPage || '').toLowerCase()) ? 'dashboard' : (targetPage || 'dashboard')))
        : (targetPage || (next === 'whitenoise' ? 'wn-dashboard' : 'dashboard'));
      if (typeof window.zyCloseSidebar === 'function') window.zyCloseSidebar();
      if (typeof window.loadPage === 'function') window.loadPage(dest);
      return next;
    }
  };
  syncWorkspaceBodyAttr(readWorkspaceMode());

  function syncWorkspaceForPage(page) {
    const p = String(page || 'dashboard').toLowerCase().trim();
    if (role === 'owner' || role === 'admin') {
      const oScope = getOwnerPortalScope();
      if (oScope === 'whitenoise') {
        try { sessionStorage.setItem(WS_KEY, 'whitenoise'); } catch (_) {}
        syncWorkspaceBodyAttr('whitenoise');
        if (p === 'dashboard' || p === 'overview' || p === 'wn-portal' || !WN_OWNER_ALLOWED_PAGES.has(p)) {
          return 'wn-dashboard';
        }
        return p;
      }
      try { sessionStorage.setItem(WS_KEY, 'main'); } catch (_) {}
      syncWorkspaceBodyAttr('main');
      if (WN_PAGE_SET.has(p) || p === 'cdr2' || p === 'whitenoise-panels' || p === 'smart-sheet-import' || p === 'wn-workspace-enter') {
        return 'dashboard';
      }
      return p;
    }
    if (WN_PAGE_SET.has(p)) {
      if (!canAccessWhitenoiseWs()) {
        try { sessionStorage.setItem(WS_KEY, 'main'); } catch (_) {}
        syncWorkspaceBodyAttr('main');
        return 'dashboard';
      }
      if (readWorkspaceMode() !== 'whitenoise') {
        try { sessionStorage.setItem(WS_KEY, 'whitenoise'); } catch (_) {}
        syncWorkspaceBodyAttr('whitenoise');
      }
      return p;
    }
    if (!SHARED_WS_PAGE_SET.has(p)) {
      if (readWorkspaceMode() !== 'main') {
        try { sessionStorage.setItem(WS_KEY, 'main'); } catch (_) {}
        syncWorkspaceBodyAttr('main');
      }
    }
    return p;
  }

  function isFeaturePageBlocked(p) {
    if (role !== 'agent' && role !== 'client') return false;
    if (!window._zyAuthMeLoaded) return false;
    const k = String(p || '').toLowerCase();
    if (WN_PAGE_SET.has(k) || k === 'cdr2') return !window.ZY_WHITENOISE_ACCESS;
    if (k === 'app-links') return !window.ZY_APP_LINKS_ACCESS;
    if (k === 'live-access') return !window.ZY_LIVE_ACCESS_ENABLED;
    if (k === 'method-vault' || k === 'apps-method') return !window.ZY_METHOD_VAULT_ACCESS;
    if (k === 'own-api' && role === 'agent') return !window.ZY_OWN_API_ACCESS;
    if (k === 'top-leaderboard' && role === 'client') return !window.ZY_LEADERBOARD_VISIBLE;
    if (k === 'my-team' && role === 'client') return !window.ZY_IS_SUB_AGENT;
    if (k === 'live-chat' && role === 'client') return window.ZY_LIVE_CHAT_ENABLED === false;
    return false;
  }

  window.zyPageUrl = urlFor;
  window.zySyncNavHrefs = syncAllNavHrefs;
  window.zyNavClick = function (e, page) {
    if (page === 'apps-method') {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (!window.ZY_METHOD_VAULT_ACCESS) return false;
      if (typeof window.zyCloseSidebar === 'function') window.zyCloseSidebar();
      if (typeof window.zyOpenClientAppsMethodDrawer === 'function') {
        window.zyOpenClientAppsMethodDrawer();
      }
      return false;
    }
    if (isFeaturePageBlocked(page)) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      return false;
    }
    // Allow native browser new-tab / new-window actions (Ctrl+Click, Cmd+Click, Shift+Click, Middle-Click)
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button === 1)) {
      return true;
    }
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof window.loadPage === 'function') window.loadPage(page);
    return false;
  };
  syncAllNavHrefs();

  function resolveLabel(page) {
    if (!page || page === 'dashboard') return 'Dashboard';
    if (window.ZY_ADMIN_LABELS && window.ZY_ADMIN_LABELS[page]) return window.ZY_ADMIN_LABELS[page];
    if (window.ZY_LABELS && window.ZY_LABELS[page]) return window.ZY_LABELS[page];
    const navEl = document.getElementById(`nav-${page}`) || document.querySelector(`[data-page="${page}"]`);
    const navText = navEl && (navEl.querySelector('span')?.textContent || navEl.textContent);
    if (navText && navText.trim()) return navText.trim();
    const rawCode = slugFor(page);
    return rawCode
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .trim() || page;
  }

  function formatTitle(page) {
    const label = resolveLabel(page);
    const roleTitle = role.charAt(0).toUpperCase() + role.slice(1);
    const siteName = (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.site_name) || 'HUMAX SMS';
    return `${label} — ${roleTitle} Panel | ${siteName}`;
  }

  function pageFromUrl() {
    const seg = (location.pathname.split('/').filter(Boolean)[2] || '').toLowerCase();
    if (!seg) return null;
    if (reverse[seg]) return reverse[seg];
    // Kebab-case fallback for any non-map PascalCase deep link
    const rawSeg = location.pathname.split('/').filter(Boolean)[2] || '';
    const kebab = rawSeg.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    return kebab || null;
  }
  window.zyPageFromUrl = pageFromUrl;

  function syncBodyPageClass(page) {
    try {
      const p = String(page || 'dashboard').toLowerCase().trim();
      const isDash = (!p || p === 'dashboard' || p === 'overview' || p === 'wn-dashboard');
      const isLiveChat = (p === 'live-chat');
      if (document.body) {
        document.body.classList.toggle('zy-is-dashboard', isDash);
        document.body.classList.toggle('zy-is-subpage', !isDash);
        document.body.classList.toggle('zy-is-live-chat', isLiveChat);
        document.body.dataset.zyPage = p || 'dashboard';
      }
    } catch (e) {}
  }
  window.zySyncBodyPageClass = syncBodyPageClass;
  const _ownerHome = (role === 'owner' && getOwnerPortalScope() === 'whitenoise') ? 'wn-dashboard' : 'dashboard';
  const _initPage = pageFromUrl() || _ownerHome;
  if (role === 'owner') {
    const _oWs = getOwnerPortalScope() === 'whitenoise' ? 'whitenoise' : 'main';
    try { sessionStorage.setItem(WS_KEY, _oWs); } catch (_) {}
    syncWorkspaceBodyAttr(_oWs);
  } else if (WN_PAGE_SET.has(_initPage) && canAccessWhitenoiseWs()) {
    try { sessionStorage.setItem(WS_KEY, 'whitenoise'); } catch (_) {}
    syncWorkspaceBodyAttr('whitenoise');
  }
  syncBodyPageClass(_initPage);

  let isNavigatingHistory = false;
  let first = true;
  let historyInitialized = false;
  let activeRouterPage = pageFromUrl() || _ownerHome;
  const prev = window.loadPage;

  function currentUrlKey() {
    return `${location.pathname}${location.search || ''}`;
  }

  function closeOpenOverlaysForBackNav() {
    let closedAny = false;
    try {
      const player = document.getElementById('zy-mv-player-backdrop');
      if (player && typeof window.zyCloseSecureMethodPlayer === 'function') {
        window.zyCloseSecureMethodPlayer();
        closedAny = true;
      }
      const drawer = document.getElementById('zy-mv-client-drawer-wrap');
      if (drawer && drawer.classList.contains('is-open') && typeof window.zyCloseClientAppsMethodDrawer === 'function') {
        window.zyCloseClientAppsMethodDrawer(true);
        closedAny = true;
      }
      const chatLb = document.getElementById('zy-chat-lightbox');
      if (chatLb) {
        chatLb.remove();
        closedAny = true;
      }
      if (typeof window.zyCloseSidebar === 'function') {
        window.zyCloseSidebar();
      }
    } catch (_) {}
    return closedAny;
  }

  if (typeof prev === 'function') {
    window.loadPage = function (page) {
      if (page === 'wn-workspace-enter') {
        first = false;
        if (role === 'owner') {
          window.loadPage(getOwnerPortalScope() === 'whitenoise' ? 'wn-dashboard' : 'dashboard');
        } else {
          window.ZyWorkspace.set('whitenoise', 'wn-dashboard');
        }
        return;
      }
      if (page === 'ws-switch-main') {
        first = false;
        if (role === 'owner') {
          window.loadPage(getOwnerPortalScope() === 'whitenoise' ? 'wn-dashboard' : 'dashboard');
        } else {
          window.ZyWorkspace.set('main', 'dashboard');
        }
        return;
      }
      if (page === 'smart-sheet-import' && role === 'owner') {
        first = false;
        window.loadPage(getOwnerPortalScope() === 'whitenoise' ? 'wn-smart-import' : 'dashboard');
        return;
      }
      if (page === 'apps-method') {
        if (!window.ZY_METHOD_VAULT_ACCESS) return;
        if (typeof window.zyCloseSidebar === 'function') window.zyCloseSidebar();
        if (typeof window.zyOpenClientAppsMethodDrawer === 'function') {
          window.zyOpenClientAppsMethodDrawer();
        }
        return;
      }
      const isInitialCall = first;
      if (first) {
        first = false;
        const want = pageFromUrl();
        if (want && want !== page) page = want;
      }
      if ((role === 'owner' || role === 'admin') && String(page || '').toLowerCase() === 'wn-portal') {
        page = 'wn-dashboard';
      }
      if (isFeaturePageBlocked(page)) {
        page = 'dashboard';
      }
      page = syncWorkspaceForPage(page);

      const prevActivePage = activeRouterPage;
      activeRouterPage = page;

      if (prevActivePage === 'live-chat' && page !== 'live-chat' && window.HumexLiveChat && typeof window.HumexLiveChat.unmount === 'function') {
        try { window.HumexLiveChat.unmount(); } catch (_) {}
      }

      syncBodyPageClass(page);

      // 1. Abort prior page's in-flight fetches & isolate DOM container so slow prior pages never bounce back
      if (window.ZyNavCtrl) {
        window.ZyNavCtrl.begin(page);
        window.ZyNavCtrl.mountFreshHost('page-content');
      }

      // 2. Schedule quiet delayed hairline loader (no jarring skeleton stripes on fast renders)
      if (typeof window.zyScheduleQuietLoader === 'function') {
        window.zyScheduleQuietLoader('page-content');
      }

      // 3. Delegate to real page renderer
      prev(page);

      // 3. Push browser history entries for real in-app navigation so Back button steps back through pages
      const label = resolveLabel(page);
      if (!isNavigatingHistory) {
        try {
          let targetUrl = urlFor(page);
          if (String(page || '').toLowerCase() === 'live-chat') {
            const chatMatch = String(location.search || '').match(/[?&]chat=(\d+)/);
            if (chatMatch) targetUrl = `${targetUrl}?chat=${chatMatch[1]}`;
          }
          const curKey = currentUrlKey();
          if (isInitialCall || !historyInitialized) {
            historyInitialized = true;
            const homeSlug = (role === 'owner' && getOwnerPortalScope() === 'whitenoise') ? 'wn-dashboard' : 'dashboard';
            // If user landed directly on a deep subpage (not dashboard), seed Home behind it so Back returns cleanly instead of Chrome New Tab
            if (page && page !== homeSlug && page !== 'dashboard' && (!history.state || !history.state.zySpa)) {
              history.replaceState({ page: homeSlug, role, zySpa: true }, '', urlFor(homeSlug));
              history.pushState({ page, role, zySpa: true }, '', targetUrl);
            } else {
              history.replaceState({ page, role, zySpa: true }, '', targetUrl);
            }
          } else if (targetUrl !== curKey || (history.state && history.state.page !== page)) {
            history.pushState({ page, role, zySpa: true }, '', targetUrl);
          } else {
            history.replaceState({ page, role, zySpa: true }, '', targetUrl);
          }
          document.title = formatTitle(page);
        } catch (e) {}
      } else {
        try { document.title = formatTitle(page); } catch (e) {}
      }

      // 4. Sync active accordion group, canonical breadcrumb label & link hrefs
      if (typeof window.zySyncAccordionActive === 'function') {
        window.zySyncAccordionActive(page);
      }
      if (typeof window.zyUpdateBreadcrumb === 'function') {
        window.zyUpdateBreadcrumb(page, label);
      }
      setTimeout(() => syncAllNavHrefs(), 0);
    };
  }

  /* Browser / Mobile Back & Forward buttons (popstate) */
  window.addEventListener('popstate', e => {
    const st = e.state || {};
    // Close any open slide-over drawer / video player / lightbox cleanly on Back
    const closedOverlay = closeOpenOverlaysForBackNav();
    const page = st.page || pageFromUrl() || 'dashboard';

    // If Back merely dismissed the Apps Method overlay while staying on the same page, don't reload the page
    if (closedOverlay && page === activeRouterPage && !st.chatId && page !== 'live-chat') {
      return;
    }

    // Smooth in-place Back navigation inside Live Chat (e.g. from open group/client thread back to Chats list)
    if (activeRouterPage === 'live-chat' && page === 'live-chat' && window.HumexLiveChat && typeof window.HumexLiveChat.handleHistoryPop === 'function') {
      const m = String(location.search || '').match(/[?&]chat=(\d+)/);
      const nextChatId = st.chatId ? Number(st.chatId) : (m ? Number(m[1]) : null);
      window.HumexLiveChat.handleHistoryPop(nextChatId);
      try { document.title = formatTitle('live-chat'); } catch (_) {}
      return;
    }

    if (page && typeof prev === 'function') {
      isNavigatingHistory = true;
      try {
        if (activeRouterPage === 'live-chat' && page !== 'live-chat' && window.HumexLiveChat && typeof window.HumexLiveChat.unmount === 'function') {
          try { window.HumexLiveChat.unmount(); } catch (_) {}
        }
        let safePopPage = syncWorkspaceForPage(page);
        if ((role === 'owner' || role === 'admin') && safePopPage === 'wn-portal') {
          safePopPage = 'wn-dashboard';
        }
        activeRouterPage = safePopPage;
        syncBodyPageClass(safePopPage);
        if (window.ZyNavCtrl) {
          window.ZyNavCtrl.begin(safePopPage);
          window.ZyNavCtrl.mountFreshHost('page-content');
        }
        if (typeof window.zyScheduleQuietLoader === 'function') {
          window.zyScheduleQuietLoader('page-content');
        }
        prev(safePopPage);
        const label = resolveLabel(page);
        document.title = formatTitle(page);
        if (typeof window.zySyncAccordionActive === 'function') {
          window.zySyncAccordionActive(page);
        }
        if (typeof window.zyUpdateBreadcrumb === 'function') {
          window.zyUpdateBreadcrumb(page, label);
        }
      } finally {
        isNavigatingHistory = false;
      }
    }
  });

  /* Open the deep-linked page or normalize initial URL right after DOM is ready */
  function _zySyncInitialRoute() {
    setTimeout(() => {
      const page = pageFromUrl();
      if (first && page && typeof window.loadPage === 'function') {
        window.loadPage(page);
      } else if (!page && typeof history.replaceState === 'function') {
        try {
          const defaultHome = (role === 'owner' && getOwnerPortalScope() === 'whitenoise') ? 'wn-dashboard' : 'dashboard';
          let curPage = sessionStorage.getItem(
            role === 'owner' ? 'admin_current_page' : `${role}_current_page`
          ) || defaultHome;
          curPage = syncWorkspaceForPage(curPage);
          activeRouterPage = curPage;
          historyInitialized = true;
          syncBodyPageClass(curPage);
          history.replaceState({ page: curPage, role, zySpa: true }, '', urlFor(curPage));
          document.title = formatTitle(curPage);
        } catch (e) {}
      } else if (page) {
        activeRouterPage = page;
        historyInitialized = true;
        syncBodyPageClass(page);
        try {
          if (!history.state || !history.state.zySpa) {
            history.replaceState({ page, role, zySpa: true }, '', currentUrlKey());
          }
          document.title = formatTitle(page);
        } catch (e) {}
      }
    }, 0);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _zySyncInitialRoute);
  } else {
    _zySyncInitialRoute();
  }
})();
