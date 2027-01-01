/* ═══════════════════════════════════════════════════════════════════
   HUMEX SMS / Unified Role-Based Brand & Theme Engine
   Synchronizes semantic CSS tokens (--theme-*) across Owner, Agent,
   Client & Login portals with crisp white/slate cards, unified action
   buttons, Owner-published catalog, and per-user Profile selection.
   ═══════════════════════════════════════════════════════════════════ */

(function () {
  if (typeof window.escapeHtml !== 'function') {
    window.escapeHtml = function (str) {
      if (str === null || str === undefined) return '';
      return String(str).replace(/[&<>"']/g, function (m) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
      });
    };
  }

  /* ── Built-in Starter Role Themes (Mirrors server.js) ─────────────── */
  const DEFAULT_ROLE_THEMES = [
    {
      key: 'porcelain_sapphire',
      name: 'Porcelain Stone & Sapphire',
      description: 'Sculpted cool blue-slate stone surfaces with Royal Sapphire actions and Emerald accents',
      is_builtin: true,
      structure_tone: 'light',
      structure_bg: '#dce5ef',
      structure_side_bg: '#dce5ef',
      structure_text: '#0b1526',
      structure_muted: '#40526d',
      structure_item_bg: '#e3ebf3',
      structure_item_hover: '#d3dde8',
      structure_border: 'rgba(100, 120, 148, 0.24)',
      structure_table_bg: '#ccd6e2',
      structure_table_text: '#1e2d45',
      primary_btn: '#1d4ed8',
      primary_btn_hover: '#1e40af',
      primary_btn_text: '#ffffff',
      warning_btn: '#b45309',
      warning_btn_hover: '#92400e',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    },
    {
      key: 'ivory_slate',
      name: 'Ivory Stone & Slate',
      description: 'Warm carved limestone surfaces with Deep Slate actions and Mineral Teal accents',
      is_builtin: true,
      structure_tone: 'light',
      structure_bg: '#e5dcd0',
      structure_side_bg: '#e5dcd0',
      structure_text: '#1c1917',
      structure_muted: '#524a42',
      structure_item_bg: '#ece5d9',
      structure_item_hover: '#ddd3c3',
      structure_border: 'rgba(110, 96, 78, 0.24)',
      structure_table_bg: '#d4cab9',
      structure_table_text: '#292524',
      primary_btn: '#1e293b',
      primary_btn_hover: '#0f172a',
      primary_btn_text: '#ffffff',
      warning_btn: '#b45309',
      warning_btn_hover: '#92400e',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    },
    {
      key: 'cobalt_emerald',
      name: 'Royal Blue & Emerald',
      description: 'Clean white surfaces, Royal Blue primary actions & Emerald Green accents with locked neutral ink',
      is_builtin: true,
      structure_tone: 'light',
      structure_bg: '#ffffff',
      structure_side_bg: '#ffffff',
      structure_text: '#0f172a',
      structure_muted: '#64748b',
      structure_item_bg: '#f8fafc',
      structure_item_hover: '#eff6ff',
      structure_border: '#e2e8f0',
      structure_table_bg: '#f1f5f9',
      structure_table_text: '#334155',
      primary_btn: '#1d4ed8',
      primary_btn_hover: '#1e40af',
      primary_btn_text: '#ffffff',
      warning_btn: '#d97706',
      warning_btn_hover: '#b45309',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    },
    {
      key: 'daylight_cobalt',
      name: 'Daylight Crisp & Cobalt',
      description: 'White header & sidebar, Slate table headers, Cobalt buttons, Amber exports',
      is_builtin: true,
      structure_tone: 'light',
      structure_bg: '#ffffff',
      structure_side_bg: '#ffffff',
      structure_text: '#0f172a',
      structure_muted: '#64748b',
      structure_item_bg: '#f1f5f9',
      structure_item_hover: '#eff6ff',
      structure_border: '#e2e8f0',
      structure_table_bg: '#f1f5f9',
      structure_table_text: '#334155',
      primary_btn: '#2563eb',
      primary_btn_hover: '#1d4ed8',
      primary_btn_text: '#ffffff',
      warning_btn: '#d97706',
      warning_btn_hover: '#b45309',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    },
    {
      key: 'emerald_executive',
      name: 'Emerald Executive',
      description: 'Forest Emerald header & sidebar, crisp white cards, Pine primary actions',
      is_builtin: true,
      structure_tone: 'dark',
      structure_bg: '#064e3b',
      structure_side_bg: '#064e3b',
      structure_text: '#ffffff',
      structure_muted: '#a7f3d0',
      structure_item_bg: 'rgba(255, 255, 255, 0.08)',
      structure_item_hover: 'rgba(255, 255, 255, 0.16)',
      structure_border: '#047857',
      structure_table_bg: '#065f46',
      structure_table_text: '#ffffff',
      primary_btn: '#059669',
      primary_btn_hover: '#047857',
      primary_btn_text: '#ffffff',
      warning_btn: '#d97706',
      warning_btn_hover: '#b45309',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    },
    {
      key: 'midnight_navy',
      name: 'Midnight Navy Command',
      description: 'Deep Navy frame & table headers, white workspace cards, Electric Blue CTAs',
      is_builtin: true,
      structure_tone: 'dark',
      structure_bg: '#0f172a',
      structure_side_bg: '#0f172a',
      structure_text: '#ffffff',
      structure_muted: '#94a3b8',
      structure_item_bg: 'rgba(255, 255, 255, 0.07)',
      structure_item_hover: 'rgba(255, 255, 255, 0.15)',
      structure_border: '#1e293b',
      structure_table_bg: '#1e293b',
      structure_table_text: '#f8fafc',
      primary_btn: '#2563eb',
      primary_btn_hover: '#1d4ed8',
      primary_btn_text: '#ffffff',
      warning_btn: '#d97706',
      warning_btn_hover: '#b45309',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    },
    {
      key: 'teal_meridian',
      name: 'Teal Meridian',
      description: 'Ocean Teal structure frame, Jade table headers, Teal action buttons',
      is_builtin: true,
      structure_tone: 'dark',
      structure_bg: '#134e4a',
      structure_side_bg: '#134e4a',
      structure_text: '#ffffff',
      structure_muted: '#99f6e4',
      structure_item_bg: 'rgba(255, 255, 255, 0.08)',
      structure_item_hover: 'rgba(255, 255, 255, 0.16)',
      structure_border: '#115e59',
      structure_table_bg: '#115e59',
      structure_table_text: '#ffffff',
      primary_btn: '#0d9488',
      primary_btn_hover: '#0f766e',
      primary_btn_text: '#ffffff',
      warning_btn: '#d97706',
      warning_btn_hover: '#b45309',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    },
    {
      key: 'indigo_command',
      name: 'Indigo Command',
      description: 'Royal Indigo frame & table headers, white cards, Vivid Indigo buttons',
      is_builtin: true,
      structure_tone: 'dark',
      structure_bg: '#1e1b4b',
      structure_side_bg: '#1e1b4b',
      structure_text: '#ffffff',
      structure_muted: '#c7d2fe',
      structure_item_bg: 'rgba(255, 255, 255, 0.08)',
      structure_item_hover: 'rgba(255, 255, 255, 0.16)',
      structure_border: '#312e81',
      structure_table_bg: '#312e81',
      structure_table_text: '#ffffff',
      primary_btn: '#4f46e5',
      primary_btn_hover: '#4338ca',
      primary_btn_text: '#ffffff',
      warning_btn: '#d97706',
      warning_btn_hover: '#b45309',
      warning_btn_text: '#ffffff',
      danger_btn: '#dc2626',
      danger_btn_hover: '#b91c1c'
    }
  ];

  const FONT_DEFS = {
    inter: {
      family: "'Inter', sans-serif",
      url: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
    },
    poppins: {
      family: "'Poppins', sans-serif",
      url: 'https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap'
    },
    roboto: {
      family: "'Roboto', sans-serif",
      url: 'https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700&display=swap'
    },
    outfit: {
      family: "'Outfit', sans-serif",
      url: 'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap'
    },
    montserrat: {
      family: "'Montserrat', sans-serif",
      url: 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap'
    },
    opensans: {
      family: "'Open Sans', sans-serif",
      url: 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&display=swap'
    },
    jakarta: {
      family: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      url: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&display=swap'
    },
    system: {
      family: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      url: null
    },
    monospace: {
      family: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
      url: null
    }
  };

  /* ── Color & Contrast Utilities ───────────────────────────────────── */
  function normalizeHexColor(hex, fallback = '#2563eb') {
    if (typeof hex !== 'string') return fallback;
    let s = hex.trim();
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
  }

  function hexToRgb(hex) {
    const clean = normalizeHexColor(hex, '#2563eb').slice(1);
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function hexLuminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const chan = [r, g, b].map(v => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
  }

  function contrastRatio(hexA, hexB) {
    const l1 = hexLuminance(hexA);
    const l2 = hexLuminance(hexB);
    const bright = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
  }

  function autoContrastText(hex) {
    return hexLuminance(hex) > 0.36 ? '#0f172a' : '#ffffff';
  }

  function shadeHex(hex, amount = -0.14) {
    const { r, g, b } = hexToRgb(hex);
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    const adj = c => (amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
    return '#' + [clamp(adj(r)), clamp(adj(g)), clamp(adj(b))]
      .map(n => n.toString(16).padStart(2, '0'))
      .join('');
  }

  function hexToRgba(hex, alpha = 0.2) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function buildCompleteRoleTheme(input = {}, isBuiltin = false) {
    const structBg = normalizeHexColor(input.structure_bg || input.structureBg, '#0f172a');
    const isLightStruct = hexLuminance(structBg) > 0.36;
    const tone = isLightStruct ? 'light' : 'dark';
    const primaryBtn = normalizeHexColor(input.primary_btn || input.primaryBtn, '#2563eb');
    const warningBtn = normalizeHexColor(input.warning_btn || input.warningBtn, '#d97706');
    const dangerBtn = normalizeHexColor(input.danger_btn || input.dangerBtn, '#dc2626');
    const structTableBg = normalizeHexColor(
      input.structure_table_bg || input.structureTableBg,
      isLightStruct ? '#f1f5f9' : shadeHex(structBg, 0.06)
    );
    const cleanKey = String(input.key || ('custom_' + Date.now()))
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || ('custom_' + Date.now());

    return {
      key: cleanKey,
      name: String(input.name || cleanKey).trim().slice(0, 80),
      description: String(input.description || input.desc || `${structBg} frame · ${primaryBtn} CTA · ${warningBtn} warn`).trim().slice(0, 140),
      is_builtin: Boolean(isBuiltin || input.is_builtin),
      structure_tone: tone,
      structure_bg: structBg,
      structure_side_bg: normalizeHexColor(input.structure_side_bg, structBg),
      structure_text: input.structure_text || (isLightStruct ? '#0f172a' : '#ffffff'),
      structure_muted: input.structure_muted || (isLightStruct ? '#64748b' : 'rgba(255, 255, 255, 0.72)'),
      structure_item_bg: input.structure_item_bg || (isLightStruct ? '#f1f5f9' : 'rgba(255, 255, 255, 0.08)'),
      structure_item_hover: input.structure_item_hover || (isLightStruct ? hexToRgba(primaryBtn, 0.1) : 'rgba(255, 255, 255, 0.16)'),
      structure_border: input.structure_border || (isLightStruct ? '#e2e8f0' : shadeHex(structBg, 0.12)),
      structure_table_bg: structTableBg,
      structure_table_text: input.structure_table_text || (hexLuminance(structTableBg) > 0.36 ? '#334155' : '#ffffff'),
      primary_btn: primaryBtn,
      primary_btn_hover: input.primary_btn_hover ? normalizeHexColor(input.primary_btn_hover, shadeHex(primaryBtn, -0.14)) : shadeHex(primaryBtn, -0.14),
      primary_btn_text: autoContrastText(primaryBtn),
      warning_btn: warningBtn,
      warning_btn_hover: input.warning_btn_hover ? normalizeHexColor(input.warning_btn_hover, shadeHex(warningBtn, -0.14)) : shadeHex(warningBtn, -0.14),
      warning_btn_text: autoContrastText(warningBtn),
      danger_btn: dangerBtn,
      danger_btn_hover: input.danger_btn_hover ? normalizeHexColor(input.danger_btn_hover, shadeHex(dangerBtn, -0.14)) : shadeHex(dangerBtn, -0.14)
    };
  }

  /* ── Universal Light / Dark Controller (Scoped per User+Role & Honors System Default Display Mode) ── */
  (function initHumexTheme() {
    function getUserThemeStorageKey() {
      try {
        const u = window.__INITIAL_SESSION_USER__ ||
          JSON.parse(sessionStorage.getItem('admin_user') || localStorage.getItem('admin_user') || 'null');
        if (u && u.username) {
          const role = String(u.role || sessionStorage.getItem('session_role') || 'user').toLowerCase();
          return `humex_theme_${role}_${String(u.username).toLowerCase()}`;
        }
      } catch (_) {}
      const p = String((typeof window !== 'undefined' && window.location && window.location.pathname) || '').toLowerCase();
      const roleFallback = p.includes('/agent') ? 'agent' : (p.includes('/client') ? 'client' : 'owner');
      return `humex_theme_${roleFallback}_guest`;
    }

    function getLocalDateStamp() {
      const now = new Date();
      return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    function getScheduledAutoTheme() {
      try {
        const s = window.__BRAND_SETTINGS__ || JSON.parse(localStorage.getItem('app_brand_settings') || '{}');
        const ut = window.__USER_THEME__ || {};
        if (ut.theme_mode === 'dark' || ut.theme_mode === 'light') return ut.theme_mode;
        if (s.theme_mode === 'dark' || s.theme_mode === 'light') return s.theme_mode;
        const cat = Array.isArray(s.theme_catalog) ? s.theme_catalog : [];
        const pickKey = ut.theme_key || s.default_theme_key || 'porcelain_sapphire';
        const th = cat.find(t => t && t.key === pickKey) || null;
        if (th && th.structure_tone === 'dark') return 'dark';
      } catch (_) {}
      return 'light';
    }

    function getValidManualThemeOverride() {
      try {
        const scopedKey = getUserThemeStorageKey();
        const stored = String(localStorage.getItem(scopedKey) || '').trim().toLowerCase();
        if (stored === 'dark' || stored === 'light') return stored;
        const raw = localStorage.getItem(`${scopedKey}_manual`);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.mode === 'dark' || parsed.mode === 'light')) {
          return parsed.mode;
        }
      } catch (e) {}
      return null;
    }

    function setManualThemeOverride(mode) {
      try {
        const scopedKey = getUserThemeStorageKey();
        if (mode === 'dark' || mode === 'light') {
          localStorage.setItem(`${scopedKey}_manual`, JSON.stringify({ mode, date: getLocalDateStamp() }));
          localStorage.setItem(scopedKey, mode);
        } else {
          localStorage.removeItem(`${scopedKey}_manual`);
          localStorage.removeItem(scopedKey);
        }
        // Clean legacy unscoped browser-wide keys so panels never pollute each other
        localStorage.removeItem('theme_manual_override');
        localStorage.removeItem('theme');
      } catch (e) {}
    }

    function getThemePref() {
      const manual = getValidManualThemeOverride();
      if (manual) return manual;
      return getScheduledAutoTheme();
    }

    function applyTheme(pref) {
      const locPath = String((typeof window !== 'undefined' && window.location && window.location.pathname) || '').toLowerCase();
      if (locPath === '/login' || locPath === '/ints/login' || locPath.endsWith('/login.html') || locPath === '/') {
        if (document.documentElement) {
          document.documentElement.setAttribute('data-theme', 'light');
          document.documentElement.setAttribute('data-role-theme', 'porcelain_sapphire');
          document.documentElement.style.colorScheme = 'light';
        }
        if (document.body) {
          document.body.classList.remove('dark');
          document.body.classList.add('light');
        }
        return 'light';
      }
      let choice = pref;
      if (choice === 'system') {
        const prefersDark = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
        choice = prefersDark ? 'dark' : 'light';
      } else if (!choice || choice === 'auto') {
        choice = getThemePref();
      }
      const effective = choice === 'dark' ? 'dark' : 'light';
      if (document.documentElement) {
        document.documentElement.setAttribute('data-theme', effective);
        document.documentElement.style.colorScheme = effective;
      }
      if (document.body) {
        document.body.classList.remove('dark', 'light');
        document.body.classList.add(effective, 'rmsui', 'adminui');
      }
      try {
        document.querySelectorAll('.zy-theme-toggle-btn').forEach(btn => {
          btn.classList.toggle('is-dark', effective === 'dark');
        });
        const icon = document.getElementById('theme-icon');
        if (icon) {
          icon.className = effective === 'light' ? 'fas fa-moon' : 'fas fa-sun';
        }
      } catch (_) {}
      try {
        if (typeof window.__reapplyBrandThemeOnToggle === 'function') {
          window.__reapplyBrandThemeOnToggle();
        }
      } catch (_) {}
      return effective;
    }

    window.getScheduledAutoTheme = getScheduledAutoTheme;
    window.setManualThemeOverride = setManualThemeOverride;
    window.toggleTheme = function () {
      const cur = (document.documentElement && document.documentElement.getAttribute('data-theme')) ||
        (document.body && document.body.classList.contains('dark') ? 'dark' : 'light');
      const next = cur === 'dark' ? 'light' : 'dark';
      setManualThemeOverride(next);
      if (typeof window.applyThemePreference === 'function') {
        window.applyThemePreference(next);
      } else {
        applyTheme(next);
      }
    };
    window.applyThemePreference = applyTheme;
    window.getThemePreference = getThemePref;

    applyTheme();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => applyTheme());
    }
  })();

  const DEFAULT_PRIMARY_SETTINGS = {
    site_name: 'HUMAX SMS',
    logo_url: '/static/img/humex-sms-logo.png',
    default_theme_key: 'porcelain_sapphire',
    theme_mode: 'light',
    font_family: 'jakarta',
    custom_themes: [],
    theme_catalog: DEFAULT_ROLE_THEMES
  };

  let _currentSettings = { ...DEFAULT_PRIMARY_SETTINGS };
  let _userThemeKey = '';
  let _previewThemeOverride = null;

  try {
    if (window.__BRAND_SETTINGS__ && typeof window.__BRAND_SETTINGS__ === 'object') {
      _currentSettings = { ..._currentSettings, ...window.__BRAND_SETTINGS__ };
    } else {
      const cached = localStorage.getItem('app_brand_settings');
      if (cached) _currentSettings = { ..._currentSettings, ...JSON.parse(cached) };
    }
    if (window.__USER_THEME__ && window.__USER_THEME__.theme_key) {
      _userThemeKey = String(window.__USER_THEME__.theme_key);
    } else {
      const cachedUser = JSON.parse(sessionStorage.getItem('admin_user') || localStorage.getItem('admin_user') || '{}');
      if (cachedUser && cachedUser.theme_key) _userThemeKey = String(cachedUser.theme_key);
    }
  } catch (e) {}

  function getThemes(settingsOverride) {
    const s = settingsOverride || _currentSettings || {};
    const builtins = DEFAULT_ROLE_THEMES.map(t => buildCompleteRoleTheme(t, true));
    const byKey = new Map();
    builtins.forEach(t => byKey.set(t.key, t));

    if (Array.isArray(s.theme_catalog) && s.theme_catalog.length) {
      s.theme_catalog.forEach(t => {
        if (!t || !t.key) return;
        const built = buildCompleteRoleTheme(t, byKey.has(t.key) ? byKey.get(t.key).is_builtin : Boolean(t.is_builtin));
        byKey.set(built.key, built);
      });
    }
    if (Array.isArray(s.custom_themes)) {
      s.custom_themes.forEach(ct => {
        if (!ct || !ct.key) return;
        const built = buildCompleteRoleTheme(ct, byKey.has(ct.key) ? byKey.get(ct.key).is_builtin : false);
        byKey.set(built.key, built);
      });
    }
    return Array.from(byKey.values());
  }

  function resolveEffectiveTheme(settingsOverride, explicitTheme) {
    if (explicitTheme && typeof explicitTheme === 'object') {
      return buildCompleteRoleTheme(explicitTheme, Boolean(explicitTheme.is_builtin));
    }
    const s = settingsOverride || _currentSettings || {};
    const catalog = getThemes(s);
    const byKey = new Map(catalog.map(t => [t.key, t]));
    const defKey = (s.default_theme_key && byKey.has(s.default_theme_key)) ? s.default_theme_key : 'porcelain_sapphire';
    const picked = (_userThemeKey && _userThemeKey !== 'default' && byKey.has(_userThemeKey)) ? _userThemeKey : defKey;
    return byKey.get(picked) || catalog[0];
  }

  function getActiveThemeKey() {
    const catalog = getThemes();
    if (_userThemeKey && _userThemeKey !== 'default' && catalog.some(t => t.key === _userThemeKey)) {
      return _userThemeKey;
    }
    return '';
  }

  function loadGoogleFont(fontKey) {
    const def = FONT_DEFS[fontKey] || FONT_DEFS.jakarta;
    if (def.url) {
      const linkId = 'dynamic-google-font-' + fontKey;
      if (!document.getElementById(linkId)) {
        const link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href = def.url;
        document.head.appendChild(link);
      }
    }
    return def.family;
  }

  function setUserTheme(themeKey, themeMode) {
    const cleanKey = (themeKey && themeKey !== 'default') ? String(themeKey).trim() : '';
    _userThemeKey = cleanKey;
    window.__USER_THEME__ = {
      ...(window.__USER_THEME__ || {}),
      theme_key: cleanKey,
      ...(themeMode ? { theme_mode: themeMode } : {})
    };
    // Always respect the 6 AM / 6 PM automatic schedule (or today's manual override only)
    if (typeof window.applyThemePreference === 'function') {
      window.applyThemePreference();
    }
    _previewThemeOverride = null;
    applyBrandTheme(_currentSettings);
  }

  function previewRoleTheme(themeOrKey) {
    if (!themeOrKey) {
      _previewThemeOverride = null;
      applyBrandTheme(_currentSettings);
      return;
    }
    if (typeof themeOrKey === 'string') {
      const found = getThemes().find(t => t.key === themeOrKey);
      if (found) {
        _previewThemeOverride = found;
        applyBrandTheme(_currentSettings, found);
      }
      return;
    }
    if (typeof themeOrKey === 'object') {
      _previewThemeOverride = buildCompleteRoleTheme(themeOrKey, Boolean(themeOrKey.is_builtin));
      applyBrandTheme(_currentSettings, _previewThemeOverride);
    }
  }

  function applyBrandTheme(settings, previewThemeOverride) {
    if (settings && typeof settings === 'object') {
      _currentSettings = { ..._currentSettings, ...settings };
      try {
        localStorage.setItem('app_brand_settings', JSON.stringify(_currentSettings));
      } catch (e) {}
    }

    const activeOverride = previewThemeOverride !== undefined ? previewThemeOverride : _previewThemeOverride;
    const theme = resolveEffectiveTheme(_currentSettings, activeOverride);

    const siteName = _currentSettings.site_name || 'HUMAX SMS';
    const logoUrl = _currentSettings.logo_url || '/static/img/humex-sms-logo.png';
    const fontKey = _currentSettings.font_family || 'jakarta';
    const fontFamily = loadGoogleFont(fontKey);

    const isLightChrome = theme.structure_tone === 'light';
    const itemText = isLightChrome ? '#334155' : theme.structure_text;
    const subText = isLightChrome ? '#475569' : theme.structure_muted;
    const ctrlBg = isLightChrome ? '#f8fafc' : 'rgba(255, 255, 255, 0.14)';
    const ctrlBorder = isLightChrome ? '#cbd5e1' : 'rgba(255, 255, 255, 0.25)';

    if (document.documentElement) {
      const onLogin = isLoginPage();
      document.documentElement.setAttribute('data-chrome-tone', onLogin ? 'light' : (theme.structure_tone || 'light'));
      document.documentElement.setAttribute('data-role-theme', onLogin ? 'porcelain_sapphire' : (theme.key || 'porcelain_sapphire'));
      if (onLogin) {
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.style.colorScheme = 'light';
      }
    }

    // 1. Update Document Title
    const curTitle = document.title || '';
    if (curTitle.includes('—') || curTitle.includes('|')) {
      const sep = curTitle.includes('—') ? ' — ' : ' | ';
      const parts = curTitle.split(sep);
      document.title = parts[0].trim() + sep + siteName;
    } else {
      document.title = curTitle.replace(/HUMEX SMS|HUMAX SMS/g, siteName) || siteName;
    }

    // 2. Update Favicon
    let icon = document.querySelector("link[rel*='icon']");
    if (!icon && document.head) {
      icon = document.createElement('link');
      icon.rel = 'icon';
      document.head.appendChild(icon);
    }
    if (icon) icon.href = logoUrl;

    // 3. Apply CSS Variables synchronously on :root
    try {
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--app-font', fontFamily);
      rootStyle.setProperty('--theme-struct-bg', theme.structure_bg);
      rootStyle.setProperty('--theme-struct-side-bg', theme.structure_side_bg);
      rootStyle.setProperty('--theme-struct-text', theme.structure_text);
      rootStyle.setProperty('--theme-struct-muted', theme.structure_muted);
      rootStyle.setProperty('--theme-struct-item-bg', theme.structure_item_bg);
      rootStyle.setProperty('--theme-struct-item-hover', theme.structure_item_hover);
      rootStyle.setProperty('--theme-struct-item-text', itemText);
      rootStyle.setProperty('--theme-struct-sub-text', subText);
      rootStyle.setProperty('--theme-struct-border', theme.structure_border);
      rootStyle.setProperty('--theme-struct-table-bg', theme.structure_table_bg);
      rootStyle.setProperty('--theme-struct-table-text', theme.structure_table_text);
      rootStyle.setProperty('--theme-struct-ctrl-bg', ctrlBg);
      rootStyle.setProperty('--theme-struct-ctrl-border', ctrlBorder);
      rootStyle.setProperty('--theme-btn-primary', theme.primary_btn);
      rootStyle.setProperty('--theme-btn-primary-hover', theme.primary_btn_hover);
      rootStyle.setProperty('--theme-btn-primary-text', theme.primary_btn_text);
      rootStyle.setProperty('--theme-btn-primary-tint', hexToRgba(theme.primary_btn, 0.10));
      rootStyle.setProperty('--theme-accent-blue', '#1d4ed8');
      rootStyle.setProperty('--theme-accent-blue-hover', '#1e40af');
      rootStyle.setProperty('--theme-accent-blue-tint', 'rgba(29, 78, 216, 0.10)');
      rootStyle.setProperty('--theme-accent-green', '#059669');
      rootStyle.setProperty('--theme-accent-green-hover', '#047857');
      rootStyle.setProperty('--theme-accent-green-tint', 'rgba(5, 150, 105, 0.10)');
      rootStyle.setProperty('--theme-btn-warn', theme.warning_btn);
      rootStyle.setProperty('--theme-btn-warn-hover', theme.warning_btn_hover);
      rootStyle.setProperty('--theme-btn-warn-text', theme.warning_btn_text);
      rootStyle.setProperty('--theme-btn-danger', theme.danger_btn);
      rootStyle.setProperty('--theme-btn-danger-hover', theme.danger_btn_hover);
      rootStyle.setProperty('--theme-focus-ring', hexToRgba(theme.primary_btn, 0.22));
      rootStyle.setProperty('--brand-primary', theme.primary_btn);
      rootStyle.setProperty('--brand-hover', theme.primary_btn_hover);
      rootStyle.setProperty('--brand-accent', '#059669');
      rootStyle.setProperty('--brand-glow', hexToRgba(theme.primary_btn, 0.24));
      rootStyle.setProperty('--sp-primary', theme.primary_btn);
      rootStyle.setProperty('--sp-primary-hover', theme.primary_btn_hover);
      rootStyle.setProperty('--sp-primary-contrast', theme.primary_btn_text);
      rootStyle.setProperty('--sp-success', '#059669');
      rootStyle.setProperty('--sp-warning', theme.warning_btn);
      rootStyle.setProperty('--sp-danger', theme.danger_btn);
      rootStyle.setProperty('--sp-danger-hover', theme.danger_btn_hover);
      rootStyle.setProperty('--sp-focus-ring', hexToRgba(theme.primary_btn, 0.22));
      rootStyle.setProperty('--header-gradient', theme.structure_bg);
      rootStyle.setProperty('--header-text-color', theme.structure_text);
    } catch (e) {}

    // Update dark-mode adaptation rules (ensure ALL structure/header vars flip cleanly on dark mode)
    const isDarkDisplay = document.documentElement?.getAttribute('data-theme') === 'dark' || document.body?.classList.contains('dark');
    if (isDarkDisplay) {
      try {
        const rs = document.documentElement.style;
        if (isLightChrome) {
          rs.setProperty('--theme-struct-bg', '#0f172a');
          rs.setProperty('--theme-struct-side-bg', '#131c2e');
          rs.setProperty('--theme-struct-item-bg', '#1e293b');
          rs.setProperty('--theme-struct-item-hover', '#24334a');
          rs.setProperty('--theme-struct-border', '#26354a');
          rs.setProperty('--theme-struct-table-bg', '#18253d');
          rs.setProperty('--theme-struct-ctrl-bg', '#1e293b');
          rs.setProperty('--theme-struct-ctrl-border', '#334155');
          rs.setProperty('--header-gradient', '#0f172a');
        }
        rs.setProperty('--theme-struct-text', '#f8fafc');
        rs.setProperty('--theme-struct-muted', '#94a3b8');
        rs.setProperty('--theme-struct-item-text', '#e2e8f0');
        rs.setProperty('--theme-struct-sub-text', '#cbd5e1');
        rs.setProperty('--theme-struct-table-text', '#f1f5f9');
        rs.setProperty('--header-text-color', '#f8fafc');
      } catch (e) {}
    }
    window.__reapplyBrandThemeOnToggle = function () {
      try { applyBrandTheme(_currentSettings); } catch (_) {}
    };

    let styleTag = document.getElementById('dynamic-brand-styles');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'dynamic-brand-styles';
      (document.head || document.documentElement).appendChild(styleTag);
    }

    styleTag.textContent = `
      body, button, input, select, textarea, .card, .dt, .zy-sidenav, .page-title, h1, h2, h3, h4 {
        font-family: ${fontFamily} !important;
      }
      .zy-logo img, .zy-head-title img, .zy-badge-logo {
        height: 32px !important;
        width: auto !important;
        max-width: 140px !important;
        object-fit: contain !important;
        display: inline-block !important;
        vertical-align: middle !important;
      }
      .brand-logo-img {
        width: auto !important;
        height: auto !important;
        max-width: 220px !important;
        max-height: 115px !important;
        object-fit: contain !important;
        display: block !important;
        margin: 0 auto !important;
      }
      .zy-panel-badge {
        font-size: 15px !important;
        font-weight: 700 !important;
        color: var(--theme-struct-text) !important;
        letter-spacing: -0.01em !important;
        display: inline-flex !important;
        align-items: center !important;
        gap: 8px !important;
      }
      .zy-panel-badge .zy-badge-name {
        color: var(--theme-struct-text) !important;
        font-weight: 700 !important;
      }
      body.rmsui .stat-value, .stat-value, .zy-strip-txt i, .zy-circle-txt b {
        color: var(--sp-text-primary, #0f172a) !important;
      }
      .zy-strip-up, .tpui .zy-tile-on span {
        color: var(--theme-accent-green, #059669) !important;
      }
      .stat-card-ims.blue {
        background: linear-gradient(135deg, #1d4ed8, #1e40af) !important;
        color: #ffffff !important;
      }
      .stat-card-ims.green {
        background: linear-gradient(135deg, #059669, #047857) !important;
        color: #ffffff !important;
      }
      .zy-gentoken {
        background: var(--theme-btn-primary) !important;
        border-color: var(--theme-btn-primary) !important;
        color: var(--theme-btn-primary-text) !important;
      }
      .logo-circle {
        border-color: var(--theme-btn-primary) !important;
        box-shadow: 0 8px 30px var(--brand-glow) !important;
      }
      .captcha-box input:focus, .input-group input:focus {
        border-color: var(--theme-btn-primary) !important;
        box-shadow: 0 0 0 3px var(--theme-focus-ring) !important;
      }

      /* ── Universal Responsive Layout (PC vs Mobile) ── */
      @media (max-width: 991px) {
        .settings-two-col, body.rmsui .settings-two-col {
          display: flex !important;
          flex-direction: column !important;
          width: 100% !important;
          gap: 18px !important;
        }
        .settings-sticky-card {
          position: static !important;
          top: auto !important;
          width: 100% !important;
        }
        .settings-subgrid-2 {
          grid-template-columns: 1fr !important;
          gap: 10px !important;
        }
        .two-col, .two-col-panel, .three-col, .form-row,
        body.rmsui .two-col, body.rmsui .two-col-panel, body.rmsui .three-col,
        .adminui .zy-dash-panels, .adminui .zy-dash-mid {
          display: flex !important;
          flex-direction: column !important;
          width: 100% !important;
          gap: 16px !important;
        }
        .stats-grid, body.rmsui .stats-grid, .adminui .zy-strips {
          grid-template-columns: repeat(2, 1fr) !important;
          gap: 12px !important;
        }
        .charts-grid { grid-template-columns: 1fr !important; }
        .page-content {
          padding: 14px 10px !important;
          width: 100% !important;
          box-sizing: border-box !important;
        }
        .zy-body { padding: 12px 8px !important; }
        .card, body.rmsui .card {
          padding: 14px 12px !important;
          margin-bottom: 14px !important;
          box-sizing: border-box !important;
          width: 100% !important;
        }
        .card-header, body.rmsui .card-header {
          margin: -14px -12px 14px !important;
          padding: 10px 12px !important;
        }
        .table-wrap, .zy-dt-wrap, body.rmsui .table-wrap, body.rmsui .zy-dt-wrap {
          overflow-x: auto !important;
          -webkit-overflow-scrolling: touch !important;
          width: 100% !important;
          display: block !important;
          border-radius: 6px !important;
        }
        table.zy-dt, table.zy-dt2-table, .table-wrap > table, .zy-dt-wrap > table, table.data-table {
          min-width: 520px;
        }
        #modal table, .zy-modal table, .modal table, .modal-box table, .zy-modal-body table {
          min-width: 0 !important;
          width: 100% !important;
        }
        .modal, #modal.zy-modal {
          width: calc(100% - 20px) !important;
          max-width: 100% !important;
          margin: 10px auto !important;
          max-height: 90vh !important;
          overflow-y: auto !important;
        }
        .page-header {
          flex-direction: column !important;
          align-items: flex-start !important;
          gap: 10px !important;
          margin-bottom: 16px !important;
        }
        .page-actions {
          display: flex !important;
          flex-wrap: wrap !important;
          gap: 8px !important;
          align-items: center !important;
          justify-content: flex-start !important;
          width: auto !important;
        }
        .zy-logo img, .zy-head-title img, .zy-badge-logo {
          height: 26px !important;
          max-width: 110px !important;
        }
      }
      @media (max-width: 768px) {
        .stats-grid, body.rmsui .stats-grid,
        .stat-grid, .kpi-grid, .sp-kpi-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          display: grid !important;
          gap: 8px 10px !important;
          width: 100% !important;
          box-sizing: border-box !important;
        }
        .stat-card, body.rmsui .stat-card, .stat-card-ims {
          width: 100% !important;
          min-width: 0 !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
          padding: 8px 10px !important;
          min-height: 56px !important;
          border-radius: 8px !important;
          overflow: hidden !important;
        }
        .zy-filterbar {
          grid-template-columns: 1fr !important;
          display: flex !important;
          flex-direction: column !important;
          gap: 8px !important;
          padding: 10px 10px 18px !important;
        }
      }
    `;

    // 4. Update Images / Logos across page (never overwrite user's personal profile avatar in sidebar)
    const logoImgs = document.querySelectorAll('#zy-side-logo, #login-logo-img, .brand-logo-img, .zy-badge-logo, .zy-avatar-lg img:not([data-user-avatar="1"]), .zy-ava img, .zy-ava-dp-img:not([data-user-avatar="1"]), .logo-circle img, #preview-bar-logo, #logo-preview-img');
    logoImgs.forEach(img => {
      if (img && img.src !== logoUrl) {
        img.src = logoUrl;
        img.alt = siteName;
      }
    });

    document.querySelectorAll('.zy-avatar-lg, .zy-ava, .adminui .zy-user .zy-ava, .zy-avatar-circle').forEach(av => {
      if (av.classList.contains('zy-avatar-lg') && av.getAttribute('data-user-avatar') === '1') {
        return;
      }
      av.style.backgroundColor = '#ffffff';
      let img = av.querySelector('img');
      if (!img) {
        av.innerHTML = `<img src="${logoUrl}" class="zy-ava-dp-img" alt="${window.escapeHtml(siteName)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;background-color:#ffffff;">`;
      } else if (img.getAttribute('data-user-avatar') !== '1') {
        img.style.backgroundColor = '#ffffff';
        if (img.src !== logoUrl) {
          img.src = logoUrl;
          img.alt = siteName;
        }
      }
    });

    if (typeof window.zySyncUserSidebarAvatar === 'function' && window.__CURRENT_USER_AVATAR_URL__) {
      window.zySyncUserSidebarAvatar(window.__CURRENT_USER_AVATAR_URL__);
    }

    // 5. Update Header Panel Name & Logo
    const headerLogoContainer = document.getElementById('zy-logo');
    if (headerLogoContainer) {
      headerLogoContainer.innerHTML = `<span class="zy-panel-badge"><img class="zy-badge-logo" src="${logoUrl}" alt="${window.escapeHtml(siteName)}" onerror="this.style.display='none';"> <span class="zy-badge-name">${window.escapeHtml(siteName)}</span></span>`;
      headerLogoContainer.onclick = null;
      headerLogoContainer.style.cursor = 'default';
    }

    document.querySelectorAll('.zy-badge-name, .brand-name, .app-name, .site-name, [data-brand="site-name"]').forEach(el => {
      el.textContent = siteName;
    });

    document.querySelectorAll('.zy-panel-badge').forEach(badge => {
      const nameEl = badge.querySelector('.zy-badge-name');
      if (nameEl) {
        nameEl.textContent = siteName;
      } else {
        badge.innerHTML = `<img class="zy-badge-logo" src="${logoUrl}" alt="${window.escapeHtml(siteName)}" onerror="this.style.display='none';"> <span class="zy-badge-name">${window.escapeHtml(siteName)}</span>`;
      }
    });

    document.querySelectorAll('.inv-footer').forEach(inv => {
      inv.textContent = `Generated by ${siteName} Panel · System-generated payout invoice.`;
    });

    const loginHeaderP = document.querySelector('.login-header p');
    if (loginHeaderP) {
      loginHeaderP.textContent = `Sign in to your ${siteName} account`;
    }

    const footers = document.querySelectorAll('.zy-footer, .footer, .login-footer');
    footers.forEach(f => {
      f.textContent = _currentSettings.footer_text || `© ${new Date().getFullYear()} ${siteName}. All rights reserved.`;
    });

    // 6. Initialize Mobile Drawer, Maintenance Banner (Owner) & Sidebar Controls
    initSidebarDrawer();
    syncMaintenanceNotice(_currentSettings.maintenance_mode);

    // 7. Propagate to parent/child iframes
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'BRAND_THEME_UPDATE', settings: _currentSettings }, '*');
      }
      document.querySelectorAll('iframe').forEach(f => {
        try { f.contentWindow.postMessage({ type: 'BRAND_THEME_UPDATE', settings: _currentSettings }, '*'); } catch (_) {}
      });
    } catch (_) {}
  }

  /* ── Universal Mobile Drawer & Desktop Sidebar Controller ─────────── */
  function initSidebarDrawer() {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    let backdrop = document.getElementById('zy-side-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'zy-side-backdrop';
      backdrop.className = 'zy-side-backdrop';
      backdrop.setAttribute('aria-label', 'Close sidebar backdrop');
      backdrop.addEventListener('click', zyCloseSidebar);
      document.body.appendChild(backdrop);
    }

    const sideHead = sidebar.querySelector('.zy-side-head');
    if (sideHead && !sidebar.querySelector('.zy-side-close')) {
      const closeBtn = document.createElement('button');
      closeBtn.className = 'zy-side-close';
      closeBtn.type = 'button';
      closeBtn.innerHTML = '<i class="fas fa-times"></i>';
      closeBtn.setAttribute('aria-label', 'Close');
      closeBtn.setAttribute('title', 'Close');
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        zyCloseSidebar();
      });
      sideHead.appendChild(closeBtn);
    }

    const headRow = document.querySelector('.zy-header-row');
    if (headRow) {
      let headLeft = headRow.querySelector('.zy-head-left');
      if (!headLeft) {
        headLeft = document.createElement('div');
        headLeft.className = 'zy-head-left';
        const logoEl = headRow.querySelector('#zy-logo, .zy-head-title');
        if (logoEl) {
          headRow.insertBefore(headLeft, logoEl);
          headLeft.appendChild(logoEl);
        } else {
          headRow.prepend(headLeft);
        }
      }
      if (!headLeft.querySelector('.zy-side-toggle')) {
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'zy-side-toggle';
        toggleBtn.type = 'button';
        toggleBtn.title = 'Toggle Sidebar';
        toggleBtn.setAttribute('aria-label', 'Toggle Sidebar');
        toggleBtn.innerHTML = '<i class="fas fa-bars"></i>';
        toggleBtn.onclick = function (e) {
          e.stopPropagation();
          zyToggleSidebar();
        };
        headLeft.prepend(toggleBtn);
      }
    }

    if (!sidebar.dataset.zyDrawerBound) {
      sidebar.dataset.zyDrawerBound = '1';
      sidebar.addEventListener('click', (e) => {
        const item = e.target.closest('.zy-snav, .zy-ssub div, a');
        if (item && window.innerWidth < 992) {
          const isExpander = item.hasAttribute('aria-controls') ||
            (item.hasAttribute('onclick') && (item.getAttribute('onclick').includes('zyToggleGroup') || item.getAttribute('onclick').includes('zySideSub')));
          if (!isExpander) {
            setTimeout(zyCloseSidebar, 120);
          }
        }
      });
    }
  }

  function zyToggleSidebar() {
    if (window.innerWidth < 992) {
      if (document.body.classList.contains('sidebar-open')) {
        zyCloseSidebar();
      } else {
        zyOpenSidebar();
      }
    } else {
      document.body.classList.remove('sidebar-collapsed');
    }
  }

  function zyOpenSidebar() {
    document.body.classList.add('sidebar-open');
    const side = document.getElementById('sidebar');
    if (side) side.classList.add('mobile-open');
    const bd = document.getElementById('zy-side-backdrop');
    if (bd) bd.classList.add('active');
  }

  function zyCloseSidebar() {
    document.body.classList.remove('sidebar-open');
    const side = document.getElementById('sidebar');
    if (side) side.classList.remove('mobile-open');
    const bd = document.getElementById('zy-side-backdrop');
    if (bd) bd.classList.remove('active');
  }

  window.zyToggleSidebar = zyToggleSidebar;
  window.zyCloseSidebar = zyCloseSidebar;
  window.zyOpenSidebar = zyOpenSidebar;
  window.zyToggleMenu = zyToggleSidebar;
  window.toggleSidebar = zyToggleSidebar;

  window.zySwitchPanelRole = function (role) {
    if (window.HumexAuth && typeof window.HumexAuth.switchRole === 'function') {
      window.HumexAuth.switchRole(role);
      return;
    }
    const routes = { owner: '/', agent: '/agent', client: '/client' };
    window.location.replace(routes[role] || '/');
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('sidebar-open')) {
      zyCloseSidebar();
    }
  });

  let touchStartX = 0;
  let touchStartY = 0;
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (e.changedTouches && e.changedTouches.length === 1) {
      const diffX = e.changedTouches[0].clientX - touchStartX;
      const diffY = Math.abs(e.changedTouches[0].clientY - touchStartY);
      if (document.body.classList.contains('sidebar-open') && diffX < -60 && diffY < 60) {
        zyCloseSidebar();
      }
    }
  }, { passive: true });

  // Re-evaluate dark/light surface overrides whenever display mode toggles
  const _origApplyPref = window.applyThemePreference;
  if (typeof _origApplyPref === 'function') {
    window.applyThemePreference = function (pref) {
      const res = _origApplyPref(pref);
      applyBrandTheme(_currentSettings);
      return res;
    };
  }

  // Initial synchronous execution (skip redundant /api/settings round-trip if server already injected __BRAND_SETTINGS__)
  const _hasServerInjectedBrand = Boolean(window.__BRAND_SETTINGS__ && typeof window.__BRAND_SETTINGS__ === 'object');
  applyBrandTheme(_currentSettings);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initSidebarDrawer();
      applyBrandTheme(_currentSettings);
      if (!_hasServerInjectedBrand) fetchLiveSettings();
    });
  } else {
    initSidebarDrawer();
    if (!_hasServerInjectedBrand) fetchLiveSettings();
  }

  // Cross-tab & Cross-frame sync
  window.addEventListener('storage', (e) => {
    if (e.key === 'app_brand_settings' && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), ...parsed };
        _previewThemeOverride = null;
        applyBrandTheme(parsed);
        if (window.HumexHeaderTools && typeof window.HumexHeaderTools.syncThemeToggleUi === 'function') {
          window.HumexHeaderTools.syncThemeToggleUi();
        }
      } catch (err) {}
    } else if (e.key && e.key.startsWith('humex_theme_') && !e.key.endsWith('_manual') && e.newValue) {
      if (typeof window.applyThemePreference === 'function') {
        window.applyThemePreference(e.newValue);
      }
      if (window.HumexHeaderTools && typeof window.HumexHeaderTools.syncThemeToggleUi === 'function') {
        window.HumexHeaderTools.syncThemeToggleUi();
      }
    }
  });

  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'BRAND_THEME_UPDATE' && e.data.settings) {
      applyBrandTheme(e.data.settings);
    }
  });

  function getPanelRoleNormalized() {
    try {
      const sRaw = window.__INITIAL_SESSION_USER__ || JSON.parse(sessionStorage.getItem('admin_user') || localStorage.getItem('admin_user') || 'null');
      const role = String((sRaw && sRaw.role) || sessionStorage.getItem('session_role') || '').trim().toLowerCase();
      if (role) return role;
    } catch (_) {}
    const p = String((window.location && window.location.pathname) || '').toLowerCase();
    if (p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID)) return 'agent';
    if (p.includes('/client') || (typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID)) return 'client';
    return 'owner';
  }

  function syncMaintenanceNotice(isActive) {
    try {
      if (isLoginPage()) return;
      const role = getPanelRoleNormalized();
      const existing = document.getElementById('zy-owner-maint-banner');
      if (!isActive || (role !== 'owner' && role !== 'admin')) {
        if (existing) existing.remove();
        return;
      }
      if (existing) return;
      const mainCol = document.querySelector('.zy-main');
      const headerEl = document.querySelector('.zy-header');
      if (!mainCol || !headerEl) return;
      const banner = document.createElement('div');
      banner.id = 'zy-owner-maint-banner';
      banner.className = 'zy-maint-owner-banner';
      banner.innerHTML = '<i class="fas fa-screwdriver-wrench"></i><span><strong>Maintenance Mode Active:</strong> Agent &amp; Client panels are paused with a Maintenance screen. Only Owner / Admin has access.</span>';
      headerEl.insertAdjacentElement('afterend', banner);
    } catch (_) {}
  }

  function isLoginPage() {
    const p = String(window.location.pathname || '').toLowerCase();
    return p === '/login' || p === '/ints/login' || p.endsWith('/login.html') || p === '/';
  }

  // Shared Single WebSocket Hub per Tab (replaces 3 duplicate WS connections per tab!)
  (function initSharedWsHub() {
    try {
      if (typeof window === 'undefined' || !window.WebSocket) return;
      const msgListeners = new Set();
      const statusListeners = new Set();
      let ws = null;
      let connected = false;
      let attempts = 0;
      let everConnected = false;
      let reconnectTimer = null;
      let pongWatchTimer = null;
      let offlineGraceTimer = null;
      let lastActivityAt = 0;
      let stopped = false;

      function notifyStatus(isUp, wasReconnect) {
        statusListeners.forEach(fn => {
          try { fn(isUp, wasReconnect); } catch (_) {}
        });
      }

      function clearPongWatch() {
        if (pongWatchTimer) {
          clearTimeout(pongWatchTimer);
          pongWatchTimer = null;
        }
      }

      function forceReconnectNow() {
        if (stopped || window.__AUTH_BLOCKED__ || isLoginPage()) return;
        clearTimeout(reconnectTimer);
        clearPongWatch();
        attempts = 0;
        if (ws) {
          const old = ws;
          ws = null;
          connected = false;
          try { old.onclose = null; old.onerror = null; old.close(); } catch (_) {}
        }
        connect();
      }

      function probeOrReconnect() {
        if (stopped || window.__AUTH_BLOCKED__ || isLoginPage()) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
          clearTimeout(reconnectTimer);
          attempts = 0;
          connect();
          return;
        }
        if (ws.readyState === WebSocket.OPEN) {
          const idleMs = Date.now() - lastActivityAt;
          if (idleMs > 18000) {
            // Verify half-open mobile/NAT socket with fast app-level ping
            try { ws.send(JSON.stringify({ type: 'ping', ts: Date.now() })); } catch (_) {
              forceReconnectNow();
              return;
            }
            clearPongWatch();
            const probeStart = Date.now();
            pongWatchTimer = setTimeout(() => {
              pongWatchTimer = null;
              if (lastActivityAt < probeStart) {
                forceReconnectNow();
              }
            }, 4000);
          }
        }
      }

      function connect() {
        if (stopped || window.__AUTH_BLOCKED__ || isLoginPage()) return;
        if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
        const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
        try {
          const sock = new WebSocket(proto + '//' + location.host + '/ws');
          ws = sock;
          sock.onopen = function () {
            if (offlineGraceTimer) { clearTimeout(offlineGraceTimer); offlineGraceTimer = null; }
            const wasReconnect = everConnected || attempts > 0;
            connected = true;
            everConnected = true;
            attempts = 0;
            lastActivityAt = Date.now();
            clearPongWatch();
            notifyStatus(true, wasReconnect);
          };
          sock.onmessage = function (ev) {
            lastActivityAt = Date.now();
            clearPongWatch();
            let payload;
            try { payload = JSON.parse(ev.data); } catch (_) { return; }
            if (!payload || typeof payload !== 'object' || payload.type === 'pong') return;
            msgListeners.forEach(fn => {
              try { fn(payload); } catch (_) {}
            });
          };
          sock.onclose = function (ev) {
            connected = false;
            clearPongWatch();
            if (ws === sock) ws = null;
            // Grace period (3.5s) before flipping Live indicator to Reconnecting so brief net blips don't flash red dots
            if (!offlineGraceTimer) {
              offlineGraceTimer = setTimeout(() => {
                offlineGraceTimer = null;
                if (!connected) notifyStatus(false, false);
              }, 3500);
            }
            if (stopped || window.__AUTH_BLOCKED__ || isLoginPage()) return;
            // Verify session validity before permanently stopping on 1008 (prevents permanent WS death on transient race/proxy hiccups)
            if (ev && ev.code === 1008) {
              if (offlineGraceTimer) { clearTimeout(offlineGraceTimer); offlineGraceTimer = null; }
              notifyStatus(false, false);
              fetch('/api/auth/me?peek=1', { credentials: 'include' })
                .then(res => {
                  if (res && (res.status === 401 || res.status === 403)) {
                    stopped = true;
                    if (window.HumexAuth && typeof window.HumexAuth.verifySessionAlive === 'function') {
                      window.HumexAuth.verifySessionAlive();
                    }
                    return;
                  }
                  const delay = Math.min(5000, 900 * Math.pow(1.6, Math.min(attempts++, 4)));
                  clearTimeout(reconnectTimer);
                  reconnectTimer = setTimeout(connect, delay);
                })
                .catch(() => {
                  const delay = Math.min(5000, 1200 * Math.pow(1.6, Math.min(attempts++, 4)));
                  clearTimeout(reconnectTimer);
                  reconnectTimer = setTimeout(connect, delay);
                });
              return;
            }
            const delay = Math.min(5000, 600 * Math.pow(1.6, Math.min(attempts++, 5)));
            clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(connect, delay);
          };
          sock.onerror = function () {
            try { sock.close(); } catch (_) {}
          };
        } catch (_) {}
      }

      // Instant recovery when user wakes phone, switches back to tab, or network comes back online
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) probeOrReconnect();
      });
      window.addEventListener('online', function () {
        clearTimeout(reconnectTimer);
        attempts = 0;
        connect();
      });
      window.addEventListener('pageshow', function () {
        probeOrReconnect();
      });
      setInterval(function () {
        if (!document.hidden) probeOrReconnect();
      }, 20000);

      window.ZySharedWs = {
        connect,
        isConnected: () => connected && Boolean(ws && ws.readyState === WebSocket.OPEN),
        everConnected: () => everConnected,
        send: (obj) => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            try { ws.send(JSON.stringify(obj)); return true; } catch (_) {}
          }
          return false;
        },
        subscribe: (fn) => {
          if (typeof fn !== 'function') return () => {};
          msgListeners.add(fn);
          connect();
          return () => msgListeners.delete(fn);
        },
        onStatus: (fn) => {
          if (typeof fn !== 'function') return () => {};
          statusListeners.add(fn);
          try { fn(connected, false); } catch (_) {}
          return () => statusListeners.delete(fn);
        }
      };

      // Subscribe brand/theme, live access & method vault real-time events to the shared hub
      window.ZySharedWs.subscribe(function (payload) {
        if (!payload) return;
        if (payload.type === 'maintenance_mode_updated') {
          const isMaint = Boolean(payload.maintenance_mode);
          window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), maintenance_mode: isMaint };
          _currentSettings = { ..._currentSettings, maintenance_mode: isMaint };
          try { localStorage.setItem('app_brand_settings', JSON.stringify(_currentSettings)); } catch (_) {}
          syncMaintenanceNotice(isMaint);
          if (typeof window.zySyncMaintUi === 'function') {
            window.zySyncMaintUi(isMaint);
          }
          const curRole = getPanelRoleNormalized();
          if (isMaint && curRole !== 'owner' && curRole !== 'admin' && !isLoginPage()) {
            try { window.ZyInstantUi?.clearCache?.(); } catch (_) {}
            window.location.reload();
            return;
          }
        }
        if (payload.type === 'brand_theme_updated' || payload.type === 'brand_updated' || payload.type === 'settings_updated') {
          const newSettings = payload.settings || payload.data;
          if (newSettings && typeof newSettings === 'object') {
            window.__BRAND_SETTINGS__ = { ...(window.__BRAND_SETTINGS__ || {}), ...newSettings };
            const shouldReset = Boolean(payload.reset_user_themes || newSettings.reset_user_themes);
            if (shouldReset) {
              _userThemeKey = '';
              if (window.__USER_THEME__) {
                window.__USER_THEME__.theme_key = '';
                delete window.__USER_THEME__.theme_mode;
              }
              if (typeof window.setManualThemeOverride === 'function') {
                window.setManualThemeOverride(null);
              }
            }
            _previewThemeOverride = null;
            if ((shouldReset || ('theme_mode' in newSettings) || ('default_theme_key' in newSettings)) && typeof window.applyThemePreference === 'function') {
              window.applyThemePreference();
            }
            applyBrandTheme(newSettings);
            if (window.HumexHeaderTools && typeof window.HumexHeaderTools.syncThemeToggleUi === 'function') {
              window.HumexHeaderTools.syncThemeToggleUi();
            }
            if ('maintenance_mode' in newSettings) {
              syncMaintenanceNotice(Boolean(newSettings.maintenance_mode));
              const curRole = getPanelRoleNormalized();
              if (Boolean(newSettings.maintenance_mode) && curRole !== 'owner' && curRole !== 'admin' && !isLoginPage()) {
                try { window.ZyInstantUi?.clearCache?.(); } catch (_) {}
                window.location.reload();
                return;
              }
            }
          }
        }
        if (payload.type === 'live_access_otp' && typeof window.zyHandleLiveAccessWsEvent === 'function') {
          window.zyHandleLiveAccessWsEvent(payload.data || payload);
        }
        if (payload.type === 'live_access_config_updated' || payload.type === 'settings_updated') {
          const cfg = payload.type === 'settings_updated' ? (payload.settings || payload.data || {}) : payload;
          const hasKeys = ('live_access_agents_enabled' in cfg) || ('live_access_clients_enabled' in cfg);
          if (hasKeys) {
            const p = String(window.location.pathname || '').toLowerCase();
            const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
            const isClientPanel = p.includes('/client') || (!isAgentPanel && typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID);
            if (isAgentPanel) {
              if ('live_access_clients_enabled' in cfg) {
                window.ZY_LIVE_ACCESS_CLIENTS_ENABLED = Boolean(cfg.live_access_clients_enabled);
              }
              if ('live_access_agents_enabled' in cfg && typeof window.zySyncLiveAccessNav === 'function') {
                const enabled = Boolean(cfg.live_access_agents_enabled);
                window.zySyncLiveAccessNav(enabled);
                const curAgPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('agent_current_page') || '').toLowerCase();
                if (!enabled && (curAgPage === 'live-access' || document.getElementById('zy-live-access-tbody'))) {
                  try { sessionStorage.setItem('agent_current_page', 'dashboard'); } catch (_) {}
                  if (typeof window.loadPage === 'function') window.loadPage('dashboard');
                } else if (!(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
                  const safeRun = fn => window.ZyInstantUi ? window.ZyInstantUi.preserveScroll(fn) : fn();
                  if (curAgPage === 'dashboard' && typeof window.pgDashboard === 'function') {
                    safeRun(() => window.pgDashboard());
                  } else if (curAgPage === 'my-clients' && typeof window.loadPage === 'function') {
                    safeRun(() => window.loadPage('my-clients'));
                  } else if (document.getElementById('zy-la-clients-panel') && typeof window.zyLoadAgentLiveAccessClients === 'function') {
                    safeRun(() => window.zyLoadAgentLiveAccessClients(true));
                  }
                }
              } else if (document.getElementById('zy-la-clients-panel') && typeof window.zyLoadAgentLiveAccessClients === 'function' && !(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
                if (window.ZyInstantUi) window.ZyInstantUi.preserveScroll(() => window.zyLoadAgentLiveAccessClients(true));
                else window.zyLoadAgentLiveAccessClients(true);
              }
            } else if (isClientPanel && ('live_access_clients_enabled' in cfg) && !Boolean(cfg.live_access_clients_enabled)) {
              if (typeof window.zySyncLiveAccessNav === 'function') window.zySyncLiveAccessNav(false);
              const curClPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('client_current_page') || '').toLowerCase();
              if (curClPage === 'live-access' || document.getElementById('zy-live-access-tbody')) {
                try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
                if (typeof window.loadPage === 'function') window.loadPage('dashboard');
              } else if ((curClPage === 'dashboard' || document.getElementById('zy-ud-live-access-body')) && typeof window.pgDashboard === 'function' && !(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
                if (window.ZyInstantUi) window.ZyInstantUi.preserveScroll(() => window.pgDashboard());
                else window.pgDashboard();
              }
            }
          }
        }
        if (payload.type === 'live_access_access_updated') {
          const p = String(window.location.pathname || '').toLowerCase();
          const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
          const isClientPanel = p.includes('/client') || (!isAgentPanel && typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID);
          if ((isAgentPanel && (!payload.target_role || payload.target_role === 'agent')) ||
              (isClientPanel && (!payload.target_role || payload.target_role === 'client'))) {
            const enabled = Boolean(payload.live_access_enabled);
            window._zyAuthMeLoaded = true;
            if (isAgentPanel && typeof payload.live_access_clients_enabled === 'boolean') {
              window.ZY_LIVE_ACCESS_CLIENTS_ENABLED = payload.live_access_clients_enabled;
            }
            try {
              if (window.AGENT_USER && isAgentPanel) window.AGENT_USER.live_access_enabled = enabled;
              if (window.CLIENT_USER && isClientPanel) window.CLIENT_USER.live_access_enabled = enabled;
              const rawSess = sessionStorage.getItem('admin_user');
              if (rawSess) {
                const sessObj = JSON.parse(rawSess);
                sessObj.live_access_enabled = enabled;
                sessionStorage.setItem('admin_user', JSON.stringify(sessObj));
              }
            } catch (_) {}
            if (typeof window.zySyncLiveAccessNav === 'function') {
              window.zySyncLiveAccessNav(enabled);
            }
            const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem(isClientPanel ? 'client_current_page' : 'agent_current_page') || '').toLowerCase();
            if (!enabled && (curPage === 'live-access' || document.getElementById('zy-live-access-tbody'))) {
              try { sessionStorage.setItem(isClientPanel ? 'client_current_page' : 'agent_current_page', 'dashboard'); } catch (_) {}
              if (typeof window.loadPage === 'function') window.loadPage('dashboard');
            } else if (!(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
              const safeRun = fn => window.ZyInstantUi ? window.ZyInstantUi.preserveScroll(fn) : fn();
              if ((curPage === 'dashboard' || document.getElementById('zy-client-week-chart') || document.getElementById('zy-agent-week-chart')) && typeof window.pgDashboard === 'function') {
                safeRun(() => window.pgDashboard());
              } else if (isAgentPanel && document.getElementById('zy-la-clients-panel') && typeof window.zyLoadAgentLiveAccessClients === 'function') {
                safeRun(() => window.zyLoadAgentLiveAccessClients(true));
              } else if (isAgentPanel && curPage === 'my-clients' && typeof window.loadPage === 'function') {
                safeRun(() => window.loadPage('my-clients'));
              }
            }
          }
        }
        if (payload.type === 'live_access_dedupe_updated') {
          const p = String(window.location.pathname || '').toLowerCase();
          const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
          const isClientPanel = p.includes('/client') || (!isAgentPanel && typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID);
          const nextMode = payload.mode === 'duplicate' ? 'duplicate' : 'deactive_duplicate';
          if (isAgentPanel && Number(payload.agent_id) === Number(window.AGENT_ID || 0)) {
            if (payload.client_id == null) {
              window._zyAgentLaDedupeMode = nextMode;
              if (typeof window.zySyncAgentDedupeButtons === 'function') window.zySyncAgentDedupeButtons();
            }
            if (document.getElementById('zy-la-clients-panel') && typeof window.zyLoadAgentLiveAccessClients === 'function' && !(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
              if (window.ZyInstantUi) window.ZyInstantUi.preserveScroll(() => window.zyLoadAgentLiveAccessClients(true));
              else window.zyLoadAgentLiveAccessClients(true);
            }
          } else if (isClientPanel) {
            window._zyLiveAccessDedupeMode = nextMode;
            if (document.getElementById('zy-live-access-tbody') && typeof window.zyFetchLiveAccessFeed === 'function') {
              if (window.ZyInstantUi) window.ZyInstantUi.preserveScroll(() => window.zyFetchLiveAccessFeed(true, window._zyLiveAccessPage || 1));
              else window.zyFetchLiveAccessFeed(true, window._zyLiveAccessPage || 1);
            } else if (document.getElementById('zy-ud-live-access-body') && typeof window.pgDashboard === 'function' && !(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
              if (window.ZyInstantUi) window.ZyInstantUi.preserveScroll(() => window.pgDashboard());
              else window.pgDashboard();
            }
          }
        }
        if (payload.type === 'live_access_columns_updated') {
          window._zyLiveAccessHideDatetime = Boolean(payload.hide_datetime);
          if (typeof window.zySyncLiveAccessDatetimeColumn === 'function') window.zySyncLiveAccessDatetimeColumn();
          if (document.getElementById('zy-live-access-tbody') && typeof window.zyRenderLiveAccessTableBody === 'function') {
            window.zyRenderLiveAccessTableBody();
          }
        }
        if (payload.type === 'own_api_access_updated') {
          const p = String(window.location.pathname || '').toLowerCase();
          const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
          if (isAgentPanel) {
            const enabled = Boolean(payload.own_api_access);
            window.ZY_OWN_API_ACCESS = enabled;
            const navEl = document.getElementById('nav-own-api');
            if (navEl) {
              navEl.classList.toggle('zy-nav-hidden', !enabled);
              navEl.hidden = !enabled;
              if (enabled) navEl.style.removeProperty('display');
              else navEl.style.setProperty('display', 'none', 'important');
            }
            const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('agent_current_page') || '').toLowerCase();
            if (!enabled && curPage === 'own-api') {
              if (typeof window.toast === 'function') window.toast('Own API & Private Numbers access has been disabled by the Owner.', 'info');
              try { sessionStorage.setItem('agent_current_page', 'dashboard'); } catch (_) {}
              if (typeof window.loadPage === 'function') window.loadPage('dashboard');
            }
          }
        }
        if (payload.type === 'client_leaderboard_visibility_updated') {
          const p = String(window.location.pathname || '').toLowerCase();
          const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
          const isClientPanel = p.includes('/client') || (!isAgentPanel && typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID);
          const vis = Boolean(payload.visible);
          if (isClientPanel && typeof window.zySyncLeaderboardNav === 'function') {
            window.zySyncLeaderboardNav(vis);
            const curClPage = String(sessionStorage.getItem('client_current_page') || '').toLowerCase();
            if (!vis && (curClPage === 'top-leaderboard' || document.getElementById('zy-client-leaderboard-root'))) {
              if (typeof window.toast === 'function') window.toast('Top 5 Leaderboard has been hidden by your Agent.', 'info');
              if (typeof window.loadPage === 'function') window.loadPage('dashboard');
            }
          } else if (typeof window.zyHandleLeaderboardLiveUpdate === 'function') {
            window.zyHandleLeaderboardLiveUpdate(payload);
          }
        }
        if (payload.type === 'client_live_chat_config_updated') {
          const p = String(window.location.pathname || '').toLowerCase();
          const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
          const isClientPanel = p.includes('/client') || (!isAgentPanel && typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID);
          const enabled = payload.enabled !== false;
          if (isAgentPanel) {
            window.ZY_AGENT_CLIENT_LIVE_CHAT_ENABLED = enabled;
            if (typeof window.zySyncAgentClientLiveChatUi === 'function') {
              window.zySyncAgentClientLiveChatUi(enabled);
            }
          } else if (isClientPanel) {
            window._zyAuthMeLoaded = true;
            window.ZY_LIVE_CHAT_ENABLED = enabled;
            try {
              if (window.CLIENT_USER) window.CLIENT_USER.live_chat_enabled = enabled;
              const rawSess = sessionStorage.getItem('admin_user');
              if (rawSess) {
                const sessObj = JSON.parse(rawSess);
                sessObj.live_chat_enabled = enabled;
                sessionStorage.setItem('admin_user', JSON.stringify(sessObj));
              }
            } catch (_) {}
            if (typeof window.zySyncLiveChatNav === 'function') {
              window.zySyncLiveChatNav(enabled);
            } else if (typeof window.zySyncClientLiveChatUi === 'function') {
              window.zySyncClientLiveChatUi(enabled);
            }
            const curClPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('client_current_page') || '').toLowerCase();
            if ((curClPage === 'dashboard' || document.getElementById('zy-client-week-chart')) && typeof window.pgDashboard === 'function' && !(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
              if (window.ZyInstantUi) window.ZyInstantUi.preserveScroll(() => window.pgDashboard());
              else window.pgDashboard();
            }
          }
        }
        if (payload.type === 'client_leaderboard_updated') {
          if (typeof window.zyHandleLeaderboardLiveUpdate === 'function') {
            window.zyHandleLeaderboardLiveUpdate(payload);
          }
        }
        if (payload.type === 'whitenoise_access_updated') {
          const p = String(window.location.pathname || '').toLowerCase();
          const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
          const isClientPanel = p.includes('/client') || (!isAgentPanel && typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID);
          if ((isAgentPanel && (!payload.target_role || payload.target_role === 'agent')) ||
              (isClientPanel && (!payload.target_role || payload.target_role === 'client'))) {
            const enabled = Boolean(payload.whitenoise_access);
            window.ZY_WHITENOISE_ACCESS = enabled;
            window._zyAuthMeLoaded = true;
            try {
              if (window.AGENT_USER && isAgentPanel) window.AGENT_USER.whitenoise_access = enabled;
              if (window.CLIENT_USER && isClientPanel) window.CLIENT_USER.whitenoise_access = enabled;
              const rawSess = sessionStorage.getItem('admin_user');
              if (rawSess) {
                const sessObj = JSON.parse(rawSess);
                sessObj.whitenoise_access = enabled;
                sessionStorage.setItem('admin_user', JSON.stringify(sessObj));
              }
            } catch (_) {}
            const navEl = document.getElementById('nav-cdr2');
            if (navEl) {
              navEl.classList.toggle('zy-nav-hidden', !enabled);
              navEl.hidden = !enabled;
              if (enabled) navEl.style.removeProperty('display');
              else navEl.style.setProperty('display', 'none', 'important');
            }
            const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem(isClientPanel ? 'client_current_page' : 'agent_current_page') || '').toLowerCase();
            if (!enabled && (curPage === 'cdr2' || document.getElementById('cdr2-limit'))) {
              try { sessionStorage.setItem(isClientPanel ? 'client_current_page' : 'agent_current_page', 'dashboard'); } catch (_) {}
              if (typeof window.loadPage === 'function') window.loadPage('dashboard');
            } else if (!(window.ZyInstantUi && window.ZyInstantUi.isUserEditingOrModalOpen())) {
              const safeRun = fn => window.ZyInstantUi ? window.ZyInstantUi.preserveScroll(fn) : fn();
              if (curPage === 'dashboard' && typeof window.pgDashboard === 'function') {
                safeRun(() => window.pgDashboard());
              } else if ([
                'payout-requests', 'my-balance', 'payment-requests', 'my-clients',
                'my-numbers', 'my-sms-numbers', 'sms-overview', 'sms-ranges',
                'client-rate-set', 'bulk-add', 'detailed-sms', 'my-sms'
              ].includes(curPage) && typeof window.loadPage === 'function') {
                safeRun(() => window.loadPage(curPage));
              }
            }
          }
        }
        if (payload.type === 'payout_cleared') {
          const rec = payload.receipt || payload.data || payload;
          if (rec && window.ZyPayoutReceiptModal && typeof window.ZyPayoutReceiptModal.enqueue === 'function') {
            window.ZyPayoutReceiptModal.enqueue(rec);
          }
        }
        if (payload.type === 'payout_reverted') {
          if (window.HumexNotifications && typeof window.HumexNotifications.refresh === 'function') {
            safeRun(() => window.HumexNotifications.refresh(true));
          }
          const curPage = typeof window.getCurrentPage === 'function' ? window.getCurrentPage() : (window.CURRENT_PAGE || '');
          if (['dashboard', 'payout-requests', 'my-balance', 'my-earnings'].includes(curPage) && typeof window.loadPage === 'function') {
            safeRun(() => window.loadPage(curPage));
          }
        }
        if (payload.type === 'app_links_access_updated') {
          const p = String(window.location.pathname || '').toLowerCase();
          const isAgentPanel = p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID);
          const isClientPanel = p.includes('/client') || (!isAgentPanel && typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID);
          if ((isAgentPanel && (!payload.target_role || payload.target_role === 'agent')) ||
              (isClientPanel && (!payload.target_role || payload.target_role === 'client'))) {
            const enabled = Boolean(payload.app_links_access);
            window.ZY_APP_LINKS_ACCESS = enabled;
            window._zyAuthMeLoaded = true;
            try {
              if (window.AGENT_USER && isAgentPanel) window.AGENT_USER.app_links_access = enabled;
              if (window.CLIENT_USER && isClientPanel) window.CLIENT_USER.app_links_access = enabled;
              const rawSess = sessionStorage.getItem('admin_user');
              if (rawSess) {
                const sessObj = JSON.parse(rawSess);
                sessObj.app_links_access = enabled;
                sessionStorage.setItem('admin_user', JSON.stringify(sessObj));
              }
            } catch (_) {}
            const navEl = document.getElementById('nav-app-links');
            if (navEl) {
              navEl.classList.toggle('zy-nav-hidden', !enabled);
              navEl.hidden = !enabled;
              if (enabled) navEl.style.removeProperty('display');
              else navEl.style.setProperty('display', 'none', 'important');
            }
            const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem(isClientPanel ? 'client_current_page' : 'agent_current_page') || '').toLowerCase();
            if (!enabled && (curPage === 'app-links' || document.getElementById('client-applinks-body') || document.getElementById('agent-applinks-body'))) {
              try { sessionStorage.setItem(isClientPanel ? 'client_current_page' : 'agent_current_page', 'dashboard'); } catch (_) {}
              if (typeof window.loadPage === 'function') window.loadPage('dashboard');
            }
          }
        }
      });

      if (!isLoginPage()) {
        setTimeout(connect, 250);
      }
    } catch (e) {}
  })();

  async function fetchLiveSettings() {
    try {
      const res = await fetch('/api/settings', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object') {
          applyBrandTheme(data);
        }
      }
    } catch (e) {
      console.warn('BrandTheme live fetch failed:', e);
    }
  }

  function zySideSub(id, trigger) {
    if (typeof window.zyToggleGroup === 'function') {
      return window.zyToggleGroup(id || trigger);
    }
  }
  window.zySideSub = window.zyToggleGroup || zySideSub;

  /* ── Clean Human-Readable Frontend Error Formatter (No Raw HTTP Codes) ── */
  function zyHumanizeError(raw, statusCode) {
    let text = '';
    if (raw && typeof raw === 'object') {
      text = raw.error || raw.detail || raw.message || '';
    } else {
      text = String(raw ?? '').trim();
    }

    // Unwrap raw JSON error strings such as '{"error":"..."}' or 'API Error 400: {"error":"..."}'
    const jsonStart = text.indexOf('{');
    if (jsonStart !== -1 && text.endsWith('}')) {
      try {
        const parsed = JSON.parse(text.slice(jsonStart));
        if (parsed && typeof parsed === 'object') {
          const inner = parsed.error || parsed.detail || parsed.message;
          if (inner) text = String(inner).trim();
        }
      } catch (_) {}
    }

    // Strip technical prefixes & raw HTTP status codes (400, 403, 404, 409, 429, 430, 500, etc.)
    text = text
      .replace(/^(?:API\s*Error|HTTP\s*Error|HTTP|Error|Request\s*failed)\s*\d{3}\s*[:\-–—]?\s*/i, '')
      .replace(/\s*\((?:HTTP\s*)?\d{3}\)\s*$/i, '')
      .replace(/^Error:\s*/i, '')
      .trim();

    const lower = text.toLowerCase();

    // Never show raw HTML pages or stack traces to users
    if (!text || text.startsWith('<') || lower.includes('<!doctype') || lower.includes('<html')) {
      const code = Number(statusCode || 0);
      if (code === 400) return 'Please check your input and try again.';
      if (code === 401) return 'Your session has expired. Please sign in again.';
      if (code === 403) return 'You do not have permission to perform this action.';
      if (code === 404) return 'The requested item could not be found.';
      if (code === 409) return 'A request for this item is already pending.';
      if (code === 429) return 'Your daily or weekly limit for this range has been reached. Please try again later.';
      if (code >= 500) return 'Unable to complete your request right now. Please try again in a moment.';
      return 'Something went wrong. Please try again.';
    }

    if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
      return 'Connection interrupted. Please check your internet connection and try again.';
    }
    if (lower.includes('no available numbers') || lower.includes('no free numbers')) {
      return text;
    }
    if (lower.includes('request header fields too large') || Number(statusCode) === 431 || Number(statusCode) === 430) {
      return 'This action could not be completed right now. Please refresh the page and try again.';
    }
    if (/^\d{3}\s*(bad request|forbidden|not found|too many requests|internal server error|conflict)?$/i.test(text)) {
      const code = Number(statusCode || parseInt(text, 10) || 0);
      if (code === 429) return 'Your limit for this range has been reached. Please try again later.';
      if (code === 409) return 'A pending request already exists for this range.';
      if (code === 403) return 'You do not have permission to perform this action.';
      if (code === 404) return 'The requested item could not be found.';
      return 'Please check your selection and try again.';
    }

    return text;
  }

  /* ── Shared SPA Navigation Guard + AbortController + SWR Cache + Resilient Fetch ── */
  const ZyNavCtrl = (function () {
    let seq = 0;
    let activePage = '';
    let activeController = null;

    function begin(page) {
      seq += 1;
      activePage = String(page || '');
      if (activeController) {
        try { activeController.abort('navigated'); } catch (_) {}
      }
      activeController = typeof AbortController !== 'undefined' ? new AbortController() : null;
      return seq;
    }

    function getSeq() { return seq; }
    function getPage() { return activePage; }
    function getSignal() { return activeController ? activeController.signal : undefined; }
    function isStale(checkSeq) { return checkSeq != null && Number(checkSeq) !== seq; }

    function mountFreshHost(targetId = 'page-content') {
      const host = document.getElementById(targetId);
      if (!host || !host.parentNode) return host;
      const fresh = host.cloneNode(false);
      fresh.dataset.zyNavSeq = String(seq);
      host.parentNode.replaceChild(fresh, host);
      return fresh;
    }

    return { begin, getSeq, getPage, getSignal, isStale, mountFreshHost };
  })();
  window.ZyNavCtrl = ZyNavCtrl;
  window.zyGetNavSeq = () => ZyNavCtrl.getSeq();
  window.zyIsNavStale = (s) => ZyNavCtrl.isStale(s);
  window.zyGetActiveNavSignal = () => ZyNavCtrl.getSignal();

  const ZyApiCache = (function () {
    const store = new Map();
    const revalidating = new Set();
    const FRESH_TTL_MS = 15000;   // Instant sub-millisecond return when < 15s old
    const STALE_FALLBACK_MS = 90000; // Serve recent stale snapshot if network blips
    const CACHEABLE_PREFIXES = [
      '/api/numbers/sms-ranges',
      '/api/numbers/no-rate-ranges',
      '/api/client/rate-card',
      '/api/agent/client-rates',
      '/api/rates/agent-card',
      '/api/whitenoise/portal',
      '/api/whitenoise/dashboard-summary',
      '/api/payments',
      '/api/dashboard/stats',
      '/api/sms/daily-stats',
      '/api/sms/period-stats',
      '/api/agents',
      '/api/clients',
      '/api/app-links',
      '/api/numbers/allocation-policy',
      '/api/settings',
      '/api/agent/client-payment-tracker'
    ];

    function isCacheable(path) {
      const clean = String(path || '').split('?')[0];
      if (/^\/api\/(agent|client)\/\d+\/earnings$/.test(clean)) return true;
      return CACHEABLE_PREFIXES.some(p => clean === p || clean.startsWith(p + '/'));
    }

    function cloneVal(val) {
      try { return val === undefined ? null : JSON.parse(JSON.stringify(val)); } catch (_) { return val; }
    }

    function getFresh(key) {
      const entry = store.get(key);
      if (!entry) return null;
      const age = Date.now() - entry.ts;
      if (age <= FRESH_TTL_MS) {
        return { data: cloneVal(entry.data), needsRevalidate: age > 5000 };
      }
      return null;
    }

    function getStaleFallback(key) {
      const entry = store.get(key);
      if (!entry) return null;
      if ((Date.now() - entry.ts) <= STALE_FALLBACK_MS) {
        return cloneVal(entry.data);
      }
      return null;
    }

    function set(key, data) {
      if (data == null) return;
      if (store.size > 60) {
        const firstKey = store.keys().next().value;
        if (firstKey !== undefined) store.delete(firstKey);
      }
      store.set(key, { ts: Date.now(), data: cloneVal(data) });
    }

    function invalidateAll() {
      store.clear();
      revalidating.clear();
    }

    return { isCacheable, getFresh, getStaleFallback, set, invalidateAll, revalidating };
  })();
  window.ZyApiCache = ZyApiCache;

  const _zyRecentToasts = new Map();
  window.zyShowToast = function (msg, type = 'info') {
    const cleanText = String(msg == null ? '' : msg).trim();
    if (!cleanText) return;
    const now = Date.now();
    const key = `${type}::${cleanText}`;
    const lastTs = _zyRecentToasts.get(key) || 0;
    if (now - lastTs < 4500) return;
    _zyRecentToasts.set(key, now);
    if (_zyRecentToasts.size > 40) {
      for (const [k, ts] of _zyRecentToasts.entries()) {
        if (now - ts > 10000) _zyRecentToasts.delete(k);
      }
    }

    const icons = {
      success: 'fa-circle-check',
      error: 'fa-circle-xmark',
      warning: 'fa-triangle-exclamation',
      info: 'fa-circle-info'
    };
    const container = document.getElementById('toast-container');
    if (!container) return;

    while (container.children.length >= 3) {
      container.removeChild(container.firstElementChild);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span>${cleanText}</span>`;
    container.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 4000);
  };

  window.zyCoreApiFetch = async function (apiPrefix, extraHeaders, path, opts = {}, retriesOverride = null) {
    const options = opts || {};
    const method = String(options.method || 'GET').toUpperCase();
    const isGet = method === 'GET' || method === 'HEAD';
    const isAuthPath = path.includes('/auth/login') || path.includes('/auth/me');
    const isNoNavAbort = Boolean(options.noNavAbort || options.silent || !isGet || isAuthPath || options.signal);
    const reqNavSeq = ZyNavCtrl.getSeq();
    const cacheKey = `${apiPrefix || ''}${path}`;
    const canCache = isGet && !options.noCache && !options.fresh && !options.signal && ZyApiCache.isCacheable(path);

    let retries = retriesOverride != null
      ? Number(retriesOverride)
      : (options.retries != null ? Number(options.retries) : (isGet ? 2 : 0));

    if (canCache) {
      const hit = ZyApiCache.getFresh(cacheKey);
      if (hit) {
        if (hit.needsRevalidate && !ZyApiCache.revalidating.has(cacheKey)) {
          ZyApiCache.revalidating.add(cacheKey);
          window.zyCoreApiFetch(apiPrefix, extraHeaders, path, { ...options, fresh: true, silent: true, noNavAbort: true }, 0)
            .catch(() => null)
            .finally(() => ZyApiCache.revalidating.delete(cacheKey));
        }
        return hit.data;
      }
    }

    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : (isGet ? 20000 : 25000);

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      if (!isNoNavAbort && ZyNavCtrl.isStale(reqNavSeq)) {
        return null;
      }

      const attemptCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      let navAborted = false;
      let timerId = null;
      const cleanupCallbacks = [];

      if (attemptCtrl) {
        if (timeoutMs > 0) {
          timerId = setTimeout(() => {
            timedOut = true;
            try { attemptCtrl.abort('timeout'); } catch (_) {}
          }, timeoutMs);
        }
        const bindExternal = (extSig, markNav) => {
          if (!extSig) return;
          if (extSig.aborted) {
            if (markNav || extSig.reason === 'navigated') navAborted = true;
            try { attemptCtrl.abort(extSig.reason || 'aborted'); } catch (_) {}
            return;
          }
          const fn = () => {
            if (markNav || extSig.reason === 'navigated') navAborted = true;
            try { attemptCtrl.abort(extSig.reason || 'aborted'); } catch (_) {}
          };
          extSig.addEventListener('abort', fn, { once: true });
          cleanupCallbacks.push(() => extSig.removeEventListener('abort', fn));
        };
        bindExternal(options.signal, false);
        if (!isNoNavAbort) {
          bindExternal(ZyNavCtrl.getSignal(), true);
        }
      }

      try {
        const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
        const headers = {
          ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
          ...(extraHeaders || {}),
          ...(options.headers || {})
        };
        if (isFormData) {
          delete headers['Content-Type'];
          delete headers['content-type'];
        }
        const { headers: _h, silent: _s, noCache: _nc, fresh: _fr, noNavAbort: _nna, timeoutMs: _tm, retries: _rt, ...restOpts } = options;
        const response = await fetch((apiPrefix || '') + path, {
          credentials: 'include',
          ...restOpts,
          ...(attemptCtrl ? { signal: attemptCtrl.signal } : {}),
          headers
        });

        if (response.status === 401) {
          if (typeof window !== 'undefined' && !isAuthPath) {
            try {
              sessionStorage.removeItem('admin_logged_in');
              sessionStorage.removeItem('admin_user');
              sessionStorage.removeItem('session_token');
              localStorage.removeItem('admin_logged_in');
              localStorage.removeItem('session_token');
              localStorage.removeItem('active_session_active');
            } catch (_) {}
            if (window.HumexAuth && typeof window.HumexAuth.clearSession === 'function') {
              window.HumexAuth.clearSession();
            } else {
              window.location.replace('/ints/login?logout=1');
            }
          }
          return null;
        }

        if (!response.ok) {
          if (isGet && [502, 503, 504].includes(response.status) && attempt < retries && (isNoNavAbort || !ZyNavCtrl.isStale(reqNavSeq))) {
            await new Promise(r => setTimeout(r, 350 * (attempt + 1)));
            continue;
          }
          const errorText = await response.text();
          let detail = errorText;
          try {
            const parsed = JSON.parse(errorText);
            detail = parsed.error || parsed.detail || parsed.message || errorText;
          } catch (_) {}
          const cleanMsg = zyHumanizeError(detail, response.status);
          throw new Error(cleanMsg);
        }

        const data = await response.json();
        if (data && data.error && !('success' in data)) {
          throw new Error(zyHumanizeError(data.error));
        }

        if (!isGet) {
          ZyApiCache.invalidateAll();
        } else if (canCache || (!options.noCache && !options.signal && ZyApiCache.isCacheable(path))) {
          ZyApiCache.set(cacheKey, data);
        }
        return data;
      } catch (err) {
        const isAbortErr = Boolean(err && err.name === 'AbortError');
        if (navAborted || (!isNoNavAbort && ZyNavCtrl.isStale(reqNavSeq))) {
          return null;
        }
        if (isAbortErr && !timedOut) {
          return null;
        }
        const msgLow = String(err && err.message || '').toLowerCase();
        const isTransient = timedOut ||
          (err && err.name === 'TypeError') ||
          msgLow.includes('failed to fetch') ||
          msgLow.includes('networkerror') ||
          msgLow.includes('load failed');

        const canRetryAttempt = isGet && isTransient && attempt < retries && (!timedOut || attempt === 0);
        if (canRetryAttempt) {
          await new Promise(r => setTimeout(r, 350 * (attempt + 1)));
          continue;
        }
        if (canCache) {
          const fallback = ZyApiCache.getStaleFallback(cacheKey);
          if (fallback !== null) return fallback;
        }
        if (!options.silent && (isNoNavAbort || !ZyNavCtrl.isStale(reqNavSeq))) {
          const cleanMsg = timedOut
            ? 'Connection is taking longer than expected. Please try again.'
            : zyHumanizeError((err && err.message) || err);
          console.warn(`apiFetch [${path}]:`, (err && err.message) || err);
          window.zyShowToast(cleanMsg, 'error');
        }
        return null;
      } finally {
        if (timerId) clearTimeout(timerId);
        cleanupCallbacks.forEach(fn => { try { fn(); } catch (_) {} });
      }
    }
    return null;
  };

  function zyNudgeModal(targetEl) {
    const el = targetEl || document.getElementById('modal');
    if (!el) return;
    el.classList.remove('zy-modal-nudge');
    // Force reflow so rapid outside clicks re-trigger the gentle feedback pulse
    void el.offsetWidth;
    el.classList.add('zy-modal-nudge');
    clearTimeout(el._zyNudgeTimer);
    el._zyNudgeTimer = setTimeout(() => el.classList.remove('zy-modal-nudge'), 320);
  }

  function zySetModalAlert(containerId, rawMsg, type) {
    const box = document.getElementById(containerId);
    if (!box) return;
    if (!rawMsg) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    const clean = zyHumanizeError(rawMsg);
    const kind = type === 'success' ? 'is-success' : (type === 'info' ? 'is-info' : 'is-error');
    const icon = type === 'success' ? 'fa-circle-check' : (type === 'info' ? 'fa-circle-info' : 'fa-circle-exclamation');
    box.className = `zy-modal-alert ${kind}`;
    box.style.display = 'flex';
    box.innerHTML = `<i class="fas ${icon}"></i><span>${window.escapeHtml ? window.escapeHtml(clean) : clean}</span>`;
  }

  window.zyHumanizeError = zyHumanizeError;
  window.zyNudgeModal = zyNudgeModal;
  window.zySetModalAlert = zySetModalAlert;

  window.BrandTheme = {
    apply: applyBrandTheme,
    applyBrand: applyBrandTheme,
    preview: previewRoleTheme,
    getSettings: () => ({ ..._currentSettings }),
    getThemes: getThemes,
    getActiveThemeKey: getActiveThemeKey,
    getEffectiveTheme: () => resolveEffectiveTheme(_currentSettings, _previewThemeOverride),
    setUserTheme: setUserTheme,
    buildRoleTheme: buildCompleteRoleTheme,
    contrastRatio: contrastRatio,
    autoContrastText: autoContrastText,
    defaultThemes: DEFAULT_ROLE_THEMES,
    fonts: FONT_DEFS,
    reload: fetchLiveSettings,
    syncMaintenanceNotice: syncMaintenanceNotice
  };

  /* ═══════════════════════════════════════════════════════════════
     PAYOUT PROOF PICKER, LIGHTBOX & LIVE CELEBRATION RECEIPT MODAL
     ═══════════════════════════════════════════════════════════════ */
  function escHtmlSafe(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImgSrc(url) {
    const raw = String(url || '').trim();
    if (/^\/api\/payout-requests\/\d+\/proof-image(\?v=\d+)?$/.test(raw)) return raw;
    if (/^\/uploads\/[a-zA-Z0-9_./-]+$/.test(raw)) return raw;
    return '';
  }

  window.zyPreviewPayoutProof = function (url, title) {
    const clean = safeImgSrc(url);
    if (!clean) return;
    let lb = document.getElementById('zy-proof-lightbox');
    if (lb) lb.remove();
    lb = document.createElement('div');
    lb.id = 'zy-proof-lightbox';
    lb.className = 'zy-pr-lightbox';
    lb.innerHTML = `
      <div class="zy-pr-lb-card" role="dialog" aria-modal="true">
        <div class="zy-pr-lb-head">
          <span><i class="fas fa-receipt"></i> ${escHtmlSafe(title || 'Payment Proof')}</span>
          <button type="button" class="zy-pr-lb-close" aria-label="Close proof preview">&times;</button>
        </div>
        <div class="zy-pr-lb-body">
          <img src="${escHtmlSafe(clean)}" alt="Payment Proof">
        </div>
      </div>
    `;
    const closeLb = () => { if (lb && lb.parentNode) lb.parentNode.removeChild(lb); };
    lb.addEventListener('click', (e) => { if (e.target === lb) closeLb(); });
    lb.querySelector('.zy-pr-lb-close')?.addEventListener('click', closeLb);
    document.body.appendChild(lb);
  };

  window.zyInitPayoutProofPicker = function (containerId) {
    const root = document.getElementById(containerId);
    if (!root) return null;
    let selectedFile = null;
    let previewObjectUrl = '';

    root.innerHTML = `
      <div class="zy-proof-picker">
        <input type="file" class="zy-proof-file-input" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
        <div class="zy-proof-dropzone" tabindex="0">
          <i class="fas fa-cloud-arrow-up"></i>
          <div class="zy-proof-dz-text">
            <strong>Click, drag &amp; drop, or Ctrl+V paste</strong>
            <span>Optional payment screenshot (JPG, PNG, WebP · max 5 MB)</span>
          </div>
        </div>
        <div class="zy-proof-preview-wrap" style="display:none;">
          <img class="zy-proof-preview-img" src="" alt="Proof preview">
          <div class="zy-proof-preview-meta">
            <span class="zy-proof-file-name"></span>
            <button type="button" class="btn btn-outline btn-xs zy-proof-remove-btn"><i class="fas fa-trash"></i> Remove</button>
          </div>
        </div>
      </div>
    `;

    const fileInput = root.querySelector('.zy-proof-file-input');
    const dz = root.querySelector('.zy-proof-dropzone');
    const prevWrap = root.querySelector('.zy-proof-preview-wrap');
    const prevImg = root.querySelector('.zy-proof-preview-img');
    const fileNameEl = root.querySelector('.zy-proof-file-name');
    const rmBtn = root.querySelector('.zy-proof-remove-btn');

    function clearFile() {
      selectedFile = null;
      if (previewObjectUrl) {
        try { URL.revokeObjectURL(previewObjectUrl); } catch (_) {}
        previewObjectUrl = '';
      }
      if (fileInput) fileInput.value = '';
      if (prevImg) prevImg.src = '';
      if (prevWrap) prevWrap.style.display = 'none';
      if (dz) dz.style.display = 'flex';
    }

    function applyFile(f) {
      if (!f) return;
      if (!/^image\/(jpeg|png|webp|gif)$/i.test(f.type || '')) {
        if (typeof window.toast === 'function') window.toast('Only JPG, PNG, WebP, or GIF screenshots allowed.', 'error');
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        if (typeof window.toast === 'function') window.toast('Proof image exceeds 5 MB limit.', 'error');
        return;
      }
      clearFile();
      selectedFile = f;
      previewObjectUrl = URL.createObjectURL(f);
      if (prevImg) prevImg.src = previewObjectUrl;
      if (fileNameEl) fileNameEl.textContent = `${f.name || 'screenshot.png'} (${Math.max(1, Math.round(f.size / 1024))} KB)`;
      if (dz) dz.style.display = 'none';
      if (prevWrap) prevWrap.style.display = 'flex';
    }

    dz?.addEventListener('click', () => fileInput?.click());
    dz?.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('is-dragover'); });
    dz?.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz?.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('is-dragover');
      const f = e.dataTransfer?.files?.[0];
      if (f) applyFile(f);
    });
    dz?.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items || [];
      for (const it of items) {
        if (it.kind === 'file' && it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) { applyFile(f); break; }
        }
      }
    });
    fileInput?.addEventListener('change', () => {
      if (fileInput.files?.[0]) applyFile(fileInput.files[0]);
    });
    rmBtn?.addEventListener('click', clearFile);

    return {
      getFile: () => selectedFile,
      clear: clearFile
    };
  };

  window.zyUploadPayoutProofFile = async function (payoutId, file) {
    if (!file) return '';
    const fd = new FormData();
    fd.append('proof', file);
    const res = await fetch(`/api/payout-requests/${Number(payoutId)}/proof`, {
      method: 'POST',
      credentials: 'include',
      body: fd
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to upload payment proof');
    }
    return data.proof_url || '';
  };

  (function initGlobalPayoutReceiptModal() {
    if (isLoginPage()) return;
    const shownIds = new Set();
    const queue = [];
    let activeId = null;
    let checkingUnseen = false;

    function detectReceiptPanelRole() {
      const p = String(window.location.pathname || '').toLowerCase();
      if (p.includes('/ints/agent') || p.endsWith('agent.html') || p.includes('/agent') || (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID)) {
        return 'agent';
      }
      if (p.includes('/ints/client') || p.endsWith('client.html') || p.includes('/client') || (typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID)) {
        return 'client';
      }
      try {
        const sess = JSON.parse(sessionStorage.getItem('admin_user') || localStorage.getItem('admin_user') || '{}');
        const sr = String(sess.role || '').trim().toLowerCase();
        if (sr === 'client' || sr === 'agent' || sr === 'owner') return sr;
      } catch (_) {}
      if (p === '/' || p.includes('/ints/admin') || p.includes('/ints/owner') || p.endsWith('index.html')) {
        return 'owner';
      }
      return '';
    }

    function formatWalletDisplay(w) {
      const s = String(w || '').trim();
      if (!s) return '—';
      if (s.length <= 28) return s;
      return s.slice(0, 10) + '…' + s.slice(-8);
    }

    function formatPayoutAmtDisplay(rec) {
      const cur = String(rec.currency || 'PKR').toUpperCase();
      if (cur === 'PKR') {
        const val = Number(rec.amount_pkr ?? rec.amount ?? 0);
        return `${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} pkr`;
      }
      const usd = Number(rec.amount || 0);
      return `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur === 'USD' ? 'USDT' : cur}`;
    }

    async function markSeenOnServer(id) {
      if (!id) return;
      try {
        await fetch(`/api/payout-requests/${Number(id)}/receipt-seen`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
      } catch (_) {}
    }

    function renderReceiptModal(rec, opts = {}) {
      const pid = Number(rec?.payout_id || rec?.id || 0);
      if (!pid) return false;
      activeId = pid;

      const existing = document.getElementById('zy-payout-receipt-overlay');
      if (existing) existing.remove();

      const siteName = rec.brand_name || (_currentSettings && _currentSettings.site_name) || 'HUMAXSMS';
      const uname = rec.recipient_username || 'User';
      const amtDisp = formatPayoutAmtDisplay(rec);
      const walletTxt = formatWalletDisplay(rec.wallet);
      const dateRangeTxt = String(
        rec.date_range ||
        ((rec.date_from && rec.date_to) ? `${rec.date_from} to ${rec.date_to}` : '') ||
        (rec.paid_at ? String(rec.paid_at).slice(0, 10) : '')
      ).trim() || '—';
      const methodTxt = String(rec.method || 'Direct Transfer').trim() || 'Direct Transfer';
      const rawTx = String(rec.txid || '').trim();
      const txDisplay = (rawTx && rawTx.toLowerCase() !== 'settled' && rawTx !== '—')
        ? `${methodTxt} · ${rawTx}`
        : methodTxt;
      const proofSrc = safeImgSrc(rec.proof_url);
      const isClientModal = (String(rec.recipient_role || '').toLowerCase() === 'client') || detectReceiptPanelRole() === 'client';
      const alreadySeen = Boolean(opts.alreadySeen || rec.receipt_seen === true);
      const skipMarkSeen = Boolean(opts.skipMarkSeen || alreadySeen);

      const overlay = document.createElement('div');
      overlay.id = 'zy-payout-receipt-overlay';
      overlay.className = 'zy-pr-overlay';
      overlay.innerHTML = `
        <div class="zy-pr-card" role="dialog" aria-modal="true" aria-labelledby="zy-pr-title">
          <div class="zy-pr-glow" aria-hidden="true"></div>
          <div class="zy-pr-top-row">
            <span class="zy-pr-brand-pill">${escHtmlSafe(siteName)}</span>
            <button type="button" class="zy-pr-x-btn" aria-label="Close" title="Close">&times;</button>
          </div>
          <div class="zy-pr-icon-wrap">
            <div class="zy-pr-icon-ring"><i class="fas fa-check"></i></div>
          </div>
          <h3 class="zy-pr-title" id="zy-pr-title">💸 Payout Sent Successfully</h3>
          <p class="zy-pr-sub">Hi <strong>${escHtmlSafe(uname)}</strong>, your payout is on its way! 🎉</p>

          <div class="zy-pr-details">
            <div class="zy-pr-row">
              <span class="zy-pr-lbl">📅 Date to Date</span>
              <span class="zy-pr-val">${escHtmlSafe(dateRangeTxt)}</span>
            </div>
            ${Number(rec.subscription_deduction_total_pkr || 0) > 0 ? `
              <div class="zy-pr-row">
                <span class="zy-pr-lbl">🧾 Gross Payout</span>
                <span class="zy-pr-val">PKR ${Number(rec.gross_amount_pkr || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div class="zy-pr-row">
                <span class="zy-pr-lbl">🎫 Subscription</span>
                <span class="zy-pr-val" style="color:#dc2626;font-weight:700;">- PKR ${Number(rec.subscription_deduction_total_pkr || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              ${(Array.isArray(rec.subscription_deductions) ? rec.subscription_deductions : []).map(d => `
                <div class="zy-pr-row" style="font-size:11.5px;opacity:0.9;">
                  <span class="zy-pr-lbl" style="padding-left:14px;">• ${escHtmlSafe(d.title || 'Plan')}</span>
                  <span class="zy-pr-val">${escHtmlSafe(d.duration_label || '')}${d.expires_at ? ` (till ${escHtmlSafe(String(d.expires_at).slice(0, 10))})` : ''}</span>
                </div>
              `).join('')}
            ` : ''}
            <div class="zy-pr-row">
              <span class="zy-pr-lbl">${Number(rec.subscription_deduction_total_pkr || 0) > 0 ? '💵 Net Sent' : '💵 Amount'}</span>
              <strong class="zy-pr-val zy-pr-amt">${escHtmlSafe(amtDisp)}</strong>
            </div>
            <div class="zy-pr-row">
              <span class="zy-pr-lbl">👛 Wallet</span>
              <span class="zy-pr-val zy-pr-wallet">${escHtmlSafe(walletTxt)}</span>
            </div>
            ${isClientModal ? `
              <div class="zy-pr-row">
                <span class="zy-pr-lbl">✅ Status</span>
                <span class="zy-pr-val" style="color:#059669;font-weight:700;">Cleared</span>
              </div>
            ` : `
              <div class="zy-pr-row">
                <span class="zy-pr-lbl">🔗 Transaction</span>
                <span class="zy-pr-val zy-pr-tx">${escHtmlSafe(txDisplay)}</span>
              </div>
            `}
            ${proofSrc ? `
              <div class="zy-pr-proof-box">
                <div class="zy-pr-proof-head">
                  <span><i class="fas fa-image"></i> Payment Proof</span>
                  <button type="button" class="zy-pr-zoom-btn">View Full</button>
                </div>
                <img class="zy-pr-proof-thumb" src="${escHtmlSafe(proofSrc)}" alt="Payment Proof Receipt">
              </div>
            ` : ''}
          </div>

          <div class="zy-pr-thanks">Thank you for working with <strong>${escHtmlSafe(siteName === 'HUMAX SMS' ? 'HUMAXSMS' : siteName)}</strong>! 💙</div>

          <div class="zy-pr-actions">
            ${alreadySeen
              ? `<button type="button" class="zy-pr-close-btn" id="zy-pr-close-btn"><i class="fas fa-check"></i> Close</button>`
              : `<button type="button" class="zy-pr-close-btn" id="zy-pr-mark-read-btn"><i class="fas fa-check-double"></i> Mark as Read</button>
                 <button type="button" class="zy-pr-dismiss-btn" id="zy-pr-close-btn">Close</button>`}
          </div>
        </div>
      `;

      const cardEl = overlay.querySelector('.zy-pr-card');
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay && cardEl) {
          zyNudgeModal(cardEl);
        }
      });

      const closeHandler = () => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (!skipMarkSeen) markSeenOnServer(pid);
        activeId = null;
        showNext();
      };

      overlay.querySelector('#zy-pr-mark-read-btn')?.addEventListener('click', closeHandler);
      overlay.querySelector('#zy-pr-close-btn')?.addEventListener('click', closeHandler);
      overlay.querySelector('.zy-pr-x-btn')?.addEventListener('click', closeHandler);
      if (proofSrc) {
        const openZoom = () => window.zyPreviewPayoutProof(proofSrc, isClientModal ? 'Payment Proof' : `Payout #${pid} — Payment Proof`);
        overlay.querySelector('.zy-pr-zoom-btn')?.addEventListener('click', openZoom);
        overlay.querySelector('.zy-pr-proof-thumb')?.addEventListener('click', openZoom);
      }

      document.body.appendChild(overlay);
      return true;
    }

    function showNext() {
      if (activeId !== null || !queue.length) return;
      if (!document.body) {
        setTimeout(showNext, 120);
        return;
      }
      const rec = queue.shift();
      const pid = Number(rec.payout_id || rec.id || 0);
      if (!pid) { showNext(); return; }
      renderReceiptModal(rec, { alreadySeen: false, skipMarkSeen: false });
    }

    function open(rec, opts = {}) {
      if (!rec || typeof rec !== 'object') return false;
      const pid = Number(rec.payout_id || rec.id || 0);
      if (!pid) return false;
      if (!document.body) {
        setTimeout(() => open(rec, opts), 120);
        return true;
      }
      shownIds.add(pid);
      return renderReceiptModal(rec, opts);
    }

    function enqueue(rec) {
      if (!rec || typeof rec !== 'object') return;
      const pid = Number(rec.payout_id || rec.id || 0);
      if (!pid || shownIds.has(pid)) return;
      const panelRole = detectReceiptPanelRole();
      if (panelRole === 'owner') return;
      const rRole = String(rec.recipient_role || '').toLowerCase();
      if (panelRole && rRole && rRole !== panelRole) return;
      shownIds.add(pid);
      queue.push(rec);
      showNext();
    }

    let lastUnseenCheckAt = 0;
    async function checkUnseenOnBoot(force = false) {
      if (window.__AUTH_BLOCKED__ || isLoginPage()) return;
      const panelRole = detectReceiptPanelRole();
      if (panelRole === 'owner') return;
      const now = Date.now();
      if (!force && lastUnseenCheckAt && (now - lastUnseenCheckAt) < 5000) return;
      if (checkingUnseen) return;
      checkingUnseen = true;
      lastUnseenCheckAt = now;
      try {
        const res = await fetch('/api/payout-requests/unseen-receipts', { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (data && Array.isArray(data.receipts)) {
          data.receipts.forEach(enqueue);
        }
      } catch (_) {
      } finally {
        checkingUnseen = false;
      }
    }

    window.ZyPayoutReceiptModal = { enqueue, open, checkUnseenOnBoot };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => setTimeout(() => checkUnseenOnBoot(true), 250));
    } else {
      setTimeout(() => checkUnseenOnBoot(true), 250);
    }

    if (window.ZySharedWs && typeof window.ZySharedWs.onStatus === 'function') {
      window.ZySharedWs.onStatus((isUp) => {
        if (isUp) setTimeout(checkUnseenOnBoot, 200);
      });
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkUnseenOnBoot();
    });
    window.addEventListener('focus', () => checkUnseenOnBoot());
    setInterval(() => {
      if (!document.hidden && !window.__AUTH_BLOCKED__ && !isLoginPage()) {
        checkUnseenOnBoot();
      }
    }, 10000);
  })();

  window.zySyncCopyText = function (text, anchorEl) {
    const val = String(text == null ? '' : text);
    if (!val) return false;
    let copied = false;
    let ta = null;
    const prevFocus = document.activeElement;
    try {
      const modalHost = (anchorEl && anchorEl.closest && anchorEl.closest('.zy-modal, .modal, .modal-content, [role="dialog"]')) || null;
      const mount = modalHost || document.body || document.documentElement;
      ta = document.createElement('textarea');
      ta.value = val;
      ta.setAttribute('aria-hidden', 'true');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.width = '2px';
      ta.style.height = '2px';
      ta.style.padding = '0';
      ta.style.border = 'none';
      ta.style.outline = 'none';
      ta.style.boxShadow = 'none';
      ta.style.background = 'transparent';
      ta.style.opacity = '0.01';
      ta.style.fontSize = '16px';
      ta.style.zIndex = '99999';
      mount.appendChild(ta);
      if (typeof ta.focus === 'function') {
        try { ta.focus({ preventScroll: true }); } catch (_) { ta.focus(); }
      }
      ta.select();
      try { ta.setSelectionRange(0, val.length); } catch (_) {}
      copied = Boolean(document.execCommand && document.execCommand('copy'));
    } catch (_) {
      copied = false;
    } finally {
      try {
        if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
      } catch (_) {}
      try {
        if (prevFocus && typeof prevFocus.focus === 'function' && prevFocus !== document.body && document.contains(prevFocus)) {
          prevFocus.focus({ preventScroll: true });
        }
      } catch (_) {}
    }
    if (!copied && window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        return navigator.clipboard.writeText(val).then(() => true).catch(() => false);
      } catch (_) {}
    }
    return copied;
  };

  window.zyCopyAccountBtn = function (btnEl) {
    if (!btnEl) return;
    let val = String(btnEl.getAttribute('data-copy') || '').trim();
    if (!val || val === '—') {
      const siblingCell = btnEl.closest('.zy-wallet-copy-cell');
      if (siblingCell) {
        const textNode = siblingCell.querySelector('strong, span, code');
        if (textNode) val = String(textNode.textContent || '').trim();
      }
    }
    if (!val || val === '—') {
      if (typeof window.toast === 'function') window.toast('Nothing to copy yet.', 'warning');
      return;
    }

    const markCopied = () => {
      if (!btnEl.dataset.origHtml) {
        btnEl.dataset.origHtml = btnEl.innerHTML;
      }
      btnEl.classList.add('is-copied');
      btnEl.innerHTML = '<i class="fas fa-check"></i> Copied';
      if (btnEl._zyCopyTimer) clearTimeout(btnEl._zyCopyTimer);
      btnEl._zyCopyTimer = setTimeout(() => {
        btnEl.classList.remove('is-copied');
        if (btnEl.dataset.origHtml) btnEl.innerHTML = btnEl.dataset.origHtml;
      }, 1600);
      if (typeof window.toast === 'function') {
        window.toast('Copied to clipboard!', 'success');
      }
    };

    const res = window.zySyncCopyText(val, btnEl);
    if (res && typeof res.then === 'function') {
      res.then(ok => {
        if (ok) markCopied();
        else if (typeof window.toast === 'function') window.toast('Unable to copy account details', 'error');
      });
    } else if (res) {
      markCopied();
    } else {
      if (typeof window.toast === 'function') window.toast('Unable to copy account details', 'error');
    }
  };
})();

