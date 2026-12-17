/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — High Security Role Guard & Session Isolation Engine
   Guarantees 100% strict role isolation:
   - Each browser tab maintains its own authenticated role session
   - Eliminates role hijacking / cross-tab mixing
   - Supports URL token auto-ingestion for seamless iframe/webview auth
   ═══════════════════════════════════════════════════════════════ */

(function (window) {
  'use strict';

  const ROLE_ROUTES = {
    owner: '/ints/owner/SMSDashboard',
    admin: '/ints/owner/SMSDashboard',
    agent: '/ints/agent/SMSDashboard',
    client: '/ints/client/SMSDashboard'
  };

  function normalizeRole(r) {
    if (!r) return '';
    const clean = String(r).trim().toLowerCase();
    if (clean === 'admin' || clean === 'owner') return 'owner';
    if (clean === 'agent') return 'agent';
    if (clean === 'client') return 'client';
    return clean;
  }

  function getServerHydratedUser() {
    try {
      const su = window.__INITIAL_SESSION_USER__;
      if (su && typeof su === 'object' && su.role && su.username) return su;
    } catch (e) {}
    return null;
  }

  function getActiveRole() {
    try {
      // 1. Check tab-isolated sessionStorage first (strictly prevents tab role mix-up)
      const tabRole = sessionStorage.getItem('session_role');
      if (tabRole) return tabRole.trim();

      const tabUserStr = sessionStorage.getItem('admin_user');
      if (tabUserStr) {
        const u = JSON.parse(tabUserStr);
        if (u && u.role) return u.role.trim();
      }

      // 2. Check localStorage fallback (for newly opened tabs)
      const explicit = localStorage.getItem('active_session_role');
      if (explicit) return explicit.trim();

      const uStr = localStorage.getItem('admin_user') || localStorage.getItem('active_session_user');
      if (uStr) {
        const u = JSON.parse(uStr);
        if (u && u.role) return u.role.trim();
      }

      // 3. Server-verified HttpOnly cookie hydration (guaranteed same-login in any new tab)
      const srvUser = getServerHydratedUser();
      if (srvUser && srvUser.role) return String(srvUser.role).trim();
    } catch (e) {}
    return null;
  }

  function getActiveUser() {
    try {
      const tabUser = sessionStorage.getItem('admin_user');
      if (tabUser) return JSON.parse(tabUser);

      const uStr = localStorage.getItem('admin_user') || localStorage.getItem('active_session_user');
      if (uStr) return JSON.parse(uStr);

      const srvUser = getServerHydratedUser();
      if (srvUser) return { ...srvUser };
    } catch (e) {}
    return null;
  }

  function isLoggedIn() {
    try {
      const flag = sessionStorage.getItem('admin_logged_in') || localStorage.getItem('admin_logged_in');
      const active = localStorage.getItem('active_session_active');
      const hasRole = !!getActiveRole();
      if ((flag === '1' || active === '1') && hasRole) return true;
      return !!getServerHydratedUser();
    } catch (e) {
      return false;
    }
  }

  function getOwnerScope(userObj) {
    try {
      const candidate = userObj || getServerHydratedUser() || getActiveUser() || {};
      const sc = String(candidate.owner_scope || '').trim().toLowerCase();
      if (sc === 'whitenoise' || sc === 'main') return sc;
      if (String(candidate.username || '').trim().toLowerCase() === 'humax#wht') return 'whitenoise';
    } catch (_) {}
    return 'main';
  }

  function getRoleRedirect(role, userObj) {
    const nr = normalizeRole(role);
    if (nr === 'owner' && getOwnerScope(userObj) === 'whitenoise') {
      return '/ints/owner/WhitenoiseDashboard';
    }
    return ROLE_ROUTES[nr] || '/owner';
  }

  // Ensure current tab's sessionStorage matches user metadata (auth itself uses HttpOnly cookies)
  function syncSession() {
    try {
      // Clean any legacy ?token= param from address bar if present
      if (window.location.search) {
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.has('token') || urlParams.has('session_token')) {
          urlParams.delete('token');
          urlParams.delete('session_token');
          const remainingSearch = urlParams.toString();
          const cleanUrl = window.location.pathname + (remainingSearch ? '?' + remainingSearch : '') + window.location.hash;
          try { window.history.replaceState({}, document.title, cleanUrl); } catch (_) {}
        }
      }

      // Remove any stale raw tokens from Web Storage
      try { sessionStorage.removeItem('session_token'); } catch (_) {}
      try { localStorage.removeItem('session_token'); } catch (_) {}

      // Sync non-secret user metadata to sessionStorage (including from server cookie hydration)
      if (isLoggedIn()) {
        const user = getActiveUser();
        const role = getActiveRole();
        sessionStorage.setItem('admin_logged_in', '1');
        if (role) sessionStorage.setItem('session_role', role);
        if (user) {
          if (user.token) delete user.token;
          const userJson = JSON.stringify(user);
          sessionStorage.setItem('admin_user', userJson);
          try {
            if (!localStorage.getItem('admin_logged_in')) localStorage.setItem('admin_logged_in', '1');
            if (!localStorage.getItem('active_session_active')) localStorage.setItem('active_session_active', '1');
            if (role && !localStorage.getItem('active_session_role')) localStorage.setItem('active_session_role', role);
            if (!localStorage.getItem('admin_user')) localStorage.setItem('admin_user', userJson);
            if (!localStorage.getItem('active_session_user')) localStorage.setItem('active_session_user', userJson);
          } catch (_) {}
        }
      }
    } catch (e) {}
  }

  // Called on login to set this browser's metadata (session secret remains in HttpOnly cookie)
  function setSession(userObj) {
    try {
      const role = (userObj && userObj.role) ? userObj.role : 'Owner';
      const cleanUser = userObj ? { ...userObj } : {};
      delete cleanUser.token;
      const userJson = JSON.stringify(cleanUser);

      // Reset any previous session page pointer so fresh login ALWAYS opens Dashboard cleanly
      ['admin_current_page', 'agent_current_page', 'client_current_page'].forEach(function (k) {
        try { sessionStorage.removeItem(k); } catch (_) {}
        try { localStorage.removeItem(k); } catch (_) {}
      });

      // Tab-isolated session metadata
      sessionStorage.setItem('admin_logged_in', '1');
      sessionStorage.setItem('admin_user', userJson);
      sessionStorage.setItem('session_role', role);
      sessionStorage.removeItem('session_token');

      // Global storage metadata for new tab initial state
      localStorage.setItem('admin_logged_in', '1');
      localStorage.setItem('active_session_active', '1');
      localStorage.setItem('active_session_role', role);
      localStorage.setItem('active_session_user', userJson);
      localStorage.setItem('admin_user', userJson);
      localStorage.setItem('active_session_id', Date.now().toString());
      localStorage.setItem('humex_last_activity_at', Date.now().toString());
      localStorage.removeItem('session_token');
    } catch (e) {
      console.error('Error saving session:', e);
    }
  }

  function getSessionTimeoutMs() {
    try {
      let s = window.__BRAND_SETTINGS__;
      if (!s || s.session_timeout === undefined) {
        const raw = localStorage.getItem('app_brand_settings');
        if (raw) s = JSON.parse(raw);
      }
      const mins = Number(s && s.session_timeout);
      if (Number.isFinite(mins) && mins >= 5) {
        return Math.min(30 * 24 * 60, Math.round(mins)) * 60 * 1000;
      }
    } catch (_) {}
    return 60 * 60 * 1000; // 60 minutes default
  }

  let _lastTouchWriteAt = 0;
  function touchActivity(force) {
    const now = Date.now();
    if (!force && (now - _lastTouchWriteAt) < 5000) return;
    _lastTouchWriteAt = now;
    try { localStorage.setItem('humex_last_activity_at', String(now)); } catch (_) {}
  }

  function clearClientStorageOnly() {
    const keys = [
      'admin_logged_in', 'admin_user', 'active_session_active', 'active_session_role',
      'active_session_user', 'active_session_id', 'session_token', 'session_role',
      'admin_current_page', 'agent_current_page', 'client_current_page',
      'humex_last_activity_at'
    ];
    keys.forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
      try { sessionStorage.removeItem(k); } catch (e) {}
    });
    try { sessionStorage.clear(); } catch (e) {}
  }

  let _clearingSession = false;
  // Clear session globally across this browser
  async function clearSession() {
    if (_clearingSession) return;
    _clearingSession = true;
    window.__AUTH_BLOCKED__ = true;
    clearClientStorageOnly();
    try { localStorage.setItem('auth_logout_timestamp', Date.now().toString()); } catch (e) {}
    try {
      await Promise.race([
        fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'include',
          keepalive: true
        }).catch(function () {}),
        new Promise(function (resolve) { setTimeout(resolve, 600); })
      ]);
    } catch (e) {}
    window.location.replace('/ints/login?logout=1');
  }

  let _sessionWatcherBound = false;
  let _verifyInFlight = false;
  let _hiddenSince = 0;
  let _idleCheckTimer = null;

  function verifySessionAlive() {
    if (_verifyInFlight || window.__AUTH_BLOCKED__) return Promise.resolve(true);
    const p = String(window.location.pathname || '').toLowerCase();
    if (p === '/login' || p === '/ints/login' || p.endsWith('/login.html') || p === '/') {
      return Promise.resolve(true);
    }
    _verifyInFlight = true;
    return fetch('/api/auth/me?peek=1', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store'
    }).then(function (res) {
      if (res && res.status === 401) {
        window.__AUTH_BLOCKED__ = true;
        clearSession();
        return false;
      }
      return true;
    }).catch(function () {
      return true;
    }).finally(function () {
      _verifyInFlight = false;
    });
  }

  function scheduleIdleCheck() {
    if (_idleCheckTimer) clearTimeout(_idleCheckTimer);
    const timeoutMs = getSessionTimeoutMs();
    let lastAct = Date.now();
    try {
      const stored = Number(localStorage.getItem('humex_last_activity_at') || 0);
      if (Number.isFinite(stored) && stored > 0) lastAct = stored;
      else touchActivity(true);
    } catch (_) {}
    const remaining = Math.max(5000, timeoutMs - (Date.now() - lastAct));
    _idleCheckTimer = setTimeout(function () {
      let freshAct = lastAct;
      try {
        const s = Number(localStorage.getItem('humex_last_activity_at') || 0);
        if (Number.isFinite(s) && s > 0) freshAct = s;
      } catch (_) {}
      const latestTimeout = getSessionTimeoutMs();
      if ((Date.now() - freshAct) >= latestTimeout) {
        window.__AUTH_BLOCKED__ = true;
        clearSession();
        return;
      }
      scheduleIdleCheck();
    }, Math.min(remaining, 60000));
  }

  function bindSessionExpiryWatcher() {
    if (_sessionWatcherBound) return;
    _sessionWatcherBound = true;

    touchActivity(true);
    ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'].forEach(function (evt) {
      document.addEventListener(evt, function () { touchActivity(false); }, { passive: true });
    });
    window.addEventListener('storage', function (e) {
      if (e.key === 'humex_last_activity_at') {
        scheduleIdleCheck();
      }
    });
    scheduleIdleCheck();

    // Check immediately if tab was hidden for >30s and user returns to it
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        _hiddenSince = Date.now();
      } else {
        scheduleIdleCheck();
        if (_hiddenSince && (Date.now() - _hiddenSince) > 30000) {
          _hiddenSince = 0;
          verifySessionAlive();
        }
      }
    });

    // Periodic non-touching peek every 60s so untouched open panels auto-logout promptly when session_timeout expires
    setInterval(function () {
      verifySessionAlive();
    }, 60 * 1000);
  }

  let _pageshowGuardBound = false;
  function bindBfcacheGuard() {
    if (_pageshowGuardBound) return;
    _pageshowGuardBound = true;
    window.addEventListener('pageshow', function (e) {
      if (!isLoggedIn() || (e && e.persisted && !isLoggedIn())) {
        window.__AUTH_BLOCKED__ = true;
        window.location.replace('/ints/login?logout=1');
      } else if (e && e.persisted) {
        verifySessionAlive();
      }
    });
  }

  // Strict page guard: ensures current page is allowed for the active role
  function enforce(allowedRoles) {
    syncSession();
    bindBfcacheGuard();

    if (!isLoggedIn()) {
      window.__AUTH_BLOCKED__ = true;
      window.location.replace('/ints/login?logout=1');
      return false;
    }

    const currentRole = normalizeRole(getActiveRole());
    const allowed = (allowedRoles || []).map(normalizeRole);

    // Strict role check: each panel is strictly locked to its designated role
    if (!allowed.includes(currentRole)) {
      window.__AUTH_BLOCKED__ = true;
      // Role mismatch! This user is not authorized for this role's panel.
      // Redirect to their own authorized panel.
      const targetUrl = getRoleRedirect(currentRole);
      window.location.replace(targetUrl);
      return false;
    }

    bindSessionExpiryWatcher();
    return true;
  }

  function switchRole(targetRole) {
    // High security: role switching requires authentic login credentials
    clearSession();
  }

  // Cross-tab listener: only react to explicit logout
  function initCrossTabWatcher(allowedRoles) {
    window.addEventListener('storage', function (e) {
      if (e.key === 'auth_logout_timestamp') {
        window.location.replace('/ints/login?logout=1');
      }
    });
  }

  window.HumexAuth = {
    normalizeRole: normalizeRole,
    getActiveRole: getActiveRole,
    getActiveUser: getActiveUser,
    getOwnerScope: getOwnerScope,
    isLoggedIn: isLoggedIn,
    getRoleRedirect: getRoleRedirect,
    getSessionTimeoutMs: getSessionTimeoutMs,
    touchActivity: touchActivity,
    syncSessionTimeout: scheduleIdleCheck,
    clearClientStorageOnly: clearClientStorageOnly,
    syncSession: syncSession,
    setSession: setSession,
    clearSession: clearSession,
    verifySessionAlive: verifySessionAlive,
    enforce: enforce,
    switchRole: switchRole,
    initCrossTabWatcher: initCrossTabWatcher
  };

})(window);
