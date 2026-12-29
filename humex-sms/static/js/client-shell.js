/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — Client panel (shell + dashboard)
   Identical sidebar & frame structure to the Owner panel with Client-scoped folders.
   Loads AFTER client-engine.js / client-pages.js.
   ═══════════════════════════════════════════════════════════════ */

/* Theme engine & sidebar toggle are provided by shared-brand-theme.js & shared-ui-kit.js */
/* ── Client flat menu model (direct links with custom colorful pictograms) ── */
const ZY_CLIENT_ICONS = {
  dashboard: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="8" height="9" rx="2.5" fill="currentColor" opacity="0.28"/>
    <rect x="3" y="3" width="8" height="9" rx="2.5" stroke="currentColor" stroke-width="1.8"/>
    <rect x="13" y="3" width="8" height="5.5" rx="2.2" fill="currentColor" opacity="0.88"/>
    <rect x="13" y="11" width="8" height="10" rx="2.5" fill="currentColor" opacity="0.28"/>
    <rect x="13" y="11" width="8" height="10" rx="2.5" stroke="currentColor" stroke-width="1.8"/>
    <rect x="3" y="14.5" width="8" height="6.5" rx="2.2" fill="currentColor" opacity="0.88"/>
  </svg>`,
  'live-chat': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4.5 6.5A3 3 0 0 1 7.5 3.5h9a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H10l-4.2 3.2c-.5.38-1.3.03-1.3-.62V6.5Z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="9.2" cy="10" r="1.15" fill="currentColor"/>
    <circle cx="12.2" cy="10" r="1.15" fill="currentColor"/>
    <circle cx="15.2" cy="10" r="1.15" fill="currentColor"/>
  </svg>`,
  'app-links': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2" fill="currentColor" opacity="0.26" stroke="currentColor" stroke-width="1.7"/>
    <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2" fill="currentColor" opacity="0.88"/>
    <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2" fill="currentColor" opacity="0.88"/>
    <path d="M14 17h6m-3-3 3 3-3 3" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  'apps-method': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="4.5" width="18" height="15" rx="3" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/>
    <path d="M10 9.2 15.5 12 10 14.8V9.2Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M7 4.5v3M17 4.5v3M7 16.5v3M17 16.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
  </svg>`,
  'live-access': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="2.6" fill="currentColor"/>
    <path d="M8.2 15.8a5.4 5.4 0 0 1 0-7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M5.2 18.8a9.6 9.6 0 0 1 0-13.6M18.8 5.2a9.6 9.6 0 0 1 0 13.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity="0.55"/>
  </svg>`,
  'my-numbers': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="5.5" y="2.5" width="13" height="19" rx="3" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8"/>
    <rect x="8.5" y="6" width="7" height="5.5" rx="1.2" fill="currentColor" opacity="0.88"/>
    <circle cx="9.2" cy="15" r="1" fill="currentColor"/>
    <circle cx="12" cy="15" r="1" fill="currentColor"/>
    <circle cx="14.8" cy="15" r="1" fill="currentColor"/>
    <path d="M10 18.2h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  'sms-overview': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 6.5C4 5.12 5.12 4 6.5 4h11C18.88 4 20 5.12 20 6.5v11c0 1.38-1.12 2.5-2.5 2.5h-11C5.12 20 4 18.88 4 17.5v-11Z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/>
    <path d="M4 9.5h16" stroke="currentColor" stroke-width="1.8"/>
    <rect x="7" y="12.2" width="4.5" height="2" rx="1" fill="currentColor"/>
    <rect x="13.5" y="12.2" width="3.5" height="2" rx="1" fill="currentColor" opacity="0.7"/>
    <rect x="7" y="15.8" width="6.5" height="2" rx="1" fill="currentColor" opacity="0.7"/>
    <circle cx="15.8" cy="16.8" r="1.2" fill="currentColor"/>
  </svg>`,
  'my-sms': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8.5a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.3c-.5.4-1.3.05-1.3-.6V16.5H6.5A2.5 2.5 0 0 1 4 14V5.5Z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M8 12.2V9.8M11.8 12.2V7.2M15.6 12.2V8.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  cdr2: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="10" r="2.4" fill="currentColor"/>
    <path d="M8.3 13.7a5.2 5.2 0 0 1 0-7.4M15.7 6.3a5.2 5.2 0 0 1 0 7.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M5.6 16.4a9 9 0 0 1 0-12.8M18.4 3.6a9 9 0 0 1 0 12.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
    <path d="M12 12.5 9.2 21h5.6L12 12.5Z" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  </svg>`,
  news: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3.5a5.8 5.8 0 0 0-5.8 5.8v3.1c0 .9-.36 1.76-1 2.4l-.7.7c-.45.45-.13 1.2.5 1.2h14c.63 0 .95-.75.5-1.2l-.7-.7a3.4 3.4 0 0 1-1-2.4V9.3A5.8 5.8 0 0 0 12 3.5Z" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M9.6 18.8a2.5 2.5 0 0 0 4.8 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="17.8" cy="6.2" r="2.2" fill="currentColor"/>
  </svg>`,
  'payout-requests': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="6" width="18" height="13" rx="3" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/>
    <path d="M15 11.2h6v3.6h-6a1.8 1.8 0 1 1 0-3.6Z" fill="currentColor" opacity="0.88"/>
    <path d="M6.5 6V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="1.8"/>
    <circle cx="16.8" cy="13" r="0.9" fill="#ffffff"/>
  </svg>`,
  'my-earnings': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M5.5 3.5h13v17l-2.6-1.7-2.6 1.7-2.6-1.7-2.6 1.7-2.6-1.7v-17Z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M8.8 8.2h6.4M8.8 11.7h6.4M8.8 15.1h3.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  'my-profile': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="8.2" r="3.8" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.8"/>
    <path d="M5 19.8c.7-3.4 3.4-5.3 7-5.3s6.3 1.9 7 5.3" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  'top-leaderboard': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M7.5 4.5h9v5.2a4.5 4.5 0 0 1-9 0V4.5Z" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M7.5 6.2H4.8a1.3 1.3 0 0 0-1.3 1.3v1.1a3.2 3.2 0 0 0 3.2 3.2h.9M16.5 6.2h2.7a1.3 1.3 0 0 1 1.3 1.3v1.1a3.2 3.2 0 0 1-3.2 3.2h-.9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M12 14.2v3.3M8.8 19.5h6.4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
  </svg>`,
  'wn-workspace-enter': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="10" r="2.4" fill="currentColor"/>
    <path d="M8.3 13.7a5.2 5.2 0 0 1 0-7.4M15.7 6.3a5.2 5.2 0 0 1 0 7.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M12 12.5 9.2 21h5.6L12 12.5Z" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
  </svg>`,
  'ws-switch-main': `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M10 17l-5-5 5-5M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
};
ZY_CLIENT_ICONS['wn-dashboard'] = ZY_CLIENT_ICONS.dashboard;
ZY_CLIENT_ICONS['wn-ranges'] = ZY_CLIENT_ICONS['sms-overview'];
ZY_CLIENT_ICONS['wn-numbers'] = ZY_CLIENT_ICONS['my-numbers'];
ZY_CLIENT_ICONS['wn-cdr'] = ZY_CLIENT_ICONS.cdr2;
ZY_CLIENT_ICONS['wn-portal'] = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/>
  <ellipse cx="12" cy="12" rx="4" ry="9" stroke="currentColor" stroke-width="1.6"/>
  <path d="M3.5 9.2h17M3.5 14.8h17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;
ZY_CLIENT_ICONS['wn-payments'] = ZY_CLIENT_ICONS['payout-requests'];
ZY_CLIENT_ICONS['wn-credit-notes'] = ZY_CLIENT_ICONS['my-earnings'];
ZY_CLIENT_ICONS['sa-paid-history'] = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/>
  <path d="m8.5 12.4 2.4 2.4 4.8-5.1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
ZY_CLIENT_ICONS['sa-my-payouts'] = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <rect x="3" y="5.5" width="18" height="13" rx="3" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8"/>
  <path d="M12 9v6m-2.5-2.5L12 9l2.5 3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const ZY_CLIENT_MENU = [
  { label: 'Dashboard', page: 'dashboard', color: '#2563eb', tint: 'rgba(37, 99, 235, 0.14)' },
  { label: 'Ranges Add', page: 'sms-overview', color: '#10b981', tint: 'rgba(16, 185, 129, 0.14)' },
  { label: 'My Numbers', page: 'my-numbers', color: '#0ea5e9', tint: 'rgba(14, 165, 233, 0.14)' },
  { label: 'Show Report', page: 'my-sms', color: '#4f46e5', tint: 'rgba(79, 70, 229, 0.14)' },
  { label: 'Live Access', page: 'live-access', color: '#16a34a', tint: 'rgba(22, 163, 74, 0.14)', hiddenByDefault: true },
  { label: 'Apps Links', page: 'app-links', color: '#0284c7', tint: 'rgba(2, 132, 199, 0.14)', hiddenByDefault: true },
  { label: 'Apps Method', page: 'apps-method', color: '#8b5cf6', tint: 'rgba(139, 92, 246, 0.14)', hiddenByDefault: true },
  { label: 'My Team', page: 'my-team', color: '#0ea5e9', tint: 'rgba(14, 165, 233, 0.14)', hiddenByDefault: true },
  { label: 'Notifications', page: 'news', color: '#f59e0b', tint: 'rgba(245, 158, 11, 0.15)' },
  { label: 'Top 5 Leaderboard', page: 'top-leaderboard', color: '#d97706', tint: 'rgba(217, 119, 6, 0.14)', hiddenByDefault: true },
  {
    label: 'My Profile',
    groupId: 'sb-cl-profile',
    icon: 'my-profile',
    color: '#2563eb',
    tint: 'rgba(37, 99, 235, 0.14)',
    children: [
      { label: 'My Profile', page: 'my-profile', color: '#2563eb' },
      { label: 'Payment Requests', page: 'payout-requests', color: '#10b981' },
      { label: 'Credit Notes', page: 'my-earnings', color: '#0d9488' }
    ]
  },
  { label: 'Whitenoise', page: 'wn-workspace-enter', color: '#0d9488', tint: 'rgba(13, 148, 136, 0.14)', hiddenByDefault: true }
];

const ZY_CLIENT_WN_MENU = [
  { label: 'Dashboard', page: 'wn-dashboard', color: '#0d9488', tint: 'rgba(13, 148, 136, 0.14)' },
  { label: 'Ranges Add', page: 'wn-ranges', color: '#10b981', tint: 'rgba(16, 185, 129, 0.14)' },
  { label: 'My Numbers', page: 'wn-numbers', color: '#0ea5e9', tint: 'rgba(14, 165, 233, 0.14)' },
  { label: 'Show Report', page: 'wn-cdr', color: '#4f46e5', tint: 'rgba(79, 70, 229, 0.14)' },
  { label: 'Whitenoise', page: 'wn-portal', color: '#0d9488', tint: 'rgba(13, 148, 136, 0.14)' },
  { label: 'Payments', page: 'wn-payments', color: '#16a34a', tint: 'rgba(22, 163, 74, 0.14)' },
  { label: 'HUMAX Panel', page: 'ws-switch-main', color: '#2563eb', tint: 'rgba(37, 99, 235, 0.14)', isSwitchBtn: true }
];

const ZY_SUB_AGENT_MENU = [
  { label: 'Dashboard', page: 'dashboard', color: '#2563eb', tint: 'rgba(37, 99, 235, 0.14)' },
  { label: 'Ranges Rate Card', page: 'sms-overview', color: '#10b981', tint: 'rgba(16, 185, 129, 0.14)' },
  { label: 'Payment Tracker', page: 'my-team', color: '#0284c7', tint: 'rgba(2, 132, 199, 0.14)' },
  { label: 'Client Requests', page: 'payout-requests', color: '#d97706', tint: 'rgba(217, 119, 6, 0.14)' },
  { label: 'Paid History', page: 'sa-paid-history', color: '#059669', tint: 'rgba(5, 150, 105, 0.14)' },
  { label: 'My Payouts', page: 'sa-my-payouts', color: '#4f46e5', tint: 'rgba(79, 70, 229, 0.14)' },
  { label: 'Apps Links', page: 'app-links', color: '#0284c7', tint: 'rgba(2, 132, 199, 0.14)', hiddenByDefault: true },
  { label: 'Apps Method', page: 'apps-method', color: '#8b5cf6', tint: 'rgba(139, 92, 246, 0.14)', hiddenByDefault: true },
  { label: 'Notifications', page: 'news', color: '#f59e0b', tint: 'rgba(245, 158, 11, 0.15)' },
  { label: 'My Profile', page: 'my-profile', color: '#2563eb', tint: 'rgba(37, 99, 235, 0.14)' }
];

const ZY_LABELS = {
  'dashboard': 'Dashboard',
  'live-chat': 'Live Chat',
  'app-links': 'Apps Links',
  'apps-method': 'Apps Method',
  'live-access': 'Live Access',
  'my-team': 'My Team',
  'sa-paid-history': 'Paid History',
  'sa-my-payouts': 'My Payouts',
  'top-leaderboard': 'Top 5 Leaderboard',
  'my-numbers': 'My Numbers',
  'sms-overview': 'Ranges Add',
  'sms-ranges': 'Ranges Add',
  'sms-ratecard': 'Ranges Add',
  'news': 'Notifications',
  'notifications': 'Notifications',
  'my-sms': 'Show Report',
  'cdr2': 'Show Report',
  'my-earnings': 'Credit Notes',
  'payout-requests': 'Payment Requests',
  'profile': 'My Profile',
  'my-profile': 'My Profile',
  'profile-security': 'My Profile',
  '2fa': 'My Profile',
  'audit-logs': 'My Profile',
  'wn-dashboard': 'Dashboard',
  'wn-ranges': 'Ranges Add',
  'wn-numbers': 'My Numbers',
  'wn-cdr': 'Show Report',
  'wn-portal': 'Whitenoise',
  'wn-payments': 'Payments',
  'wn-credit-notes': 'Credit Notes',
  'wn-workspace-enter': 'Whitenoise',
  'ws-switch-main': 'HUMAX Panel'
};
window.ZY_LABELS = ZY_LABELS;

const CLIENT_ROUTE_PARENT = {
  'sms-ranges': 'sms-overview',
  'sms-ratecard': 'sms-overview',
  'cdr2': 'wn-cdr',
  'notifications': 'news',
  'my-balance': 'payout-requests',
  'profile': 'my-profile',
  'profile-security': 'my-profile',
  '2fa': 'my-profile',
  'audit-logs': 'my-profile'
};
window.CLIENT_ROUTE_PARENT = CLIENT_ROUTE_PARENT;

/* ── shell ─────────────────────────────────────────────────── */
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
    const isSub = Boolean(!isWn && window.ZY_IS_SUB_AGENT);
    const activeMenu = isWn ? ZY_CLIENT_WN_MENU : (isSub ? ZY_SUB_AGENT_MENU : ZY_CLIENT_MENU);
    side.classList.add('zy-sidenav-flat');
    side.innerHTML = activeMenu.map((item) => {
      if (Array.isArray(item.children) && item.children.length) {
        const grpSvg = ZY_CLIENT_ICONS[item.icon] || ZY_CLIENT_ICONS['my-profile'];
        const subHtml = item.children.map((sub) => {
          const subSvg = ZY_CLIENT_ICONS[sub.page] || ZY_CLIENT_ICONS['my-profile'];
          const subHref = (sub.page === 'wn-workspace-enter')
            ? '/ints/client/WhitenoiseDashboard'
            : ((typeof window.zyPageUrl === 'function') ? window.zyPageUrl(sub.page) : `/ints/client/${sub.page}`);
          const subHidden = Boolean(sub.hiddenByDefault);
          return `<a class="zy-ssub-item${subHidden ? ' zy-nav-hidden' : ''}" id="nav-${sub.page}" data-page="${sub.page}" href="${subHref}"
                ${subHidden ? 'hidden style="display:none !important;"' : ''}
                onclick="return window.zyNavClick ? window.zyNavClick(event, '${sub.page}') : (event.preventDefault(), loadPage('${sub.page}'), false)">
             <span class="zy-sub-ic zy-cl-sub-ic" style="--ic-fg:${sub.color};" aria-hidden="true">${subSvg}</span>
             <span class="zy-sub-txt">${sub.label}</span>
           </a>`;
        }).join('');
        return `<div class="zy-snav zy-snav-direct" id="grp-cl-profile" role="button" tabindex="0" aria-expanded="false" aria-controls="${item.groupId}"
                     onclick="zyToggleGroup('${item.groupId}', this)"
                     onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();zyToggleGroup('${item.groupId}', this);}">
                  <span class="zy-ic zy-cl-ic-box" style="--ic-fg:${item.color};--ic-bg:${item.tint};">${grpSvg}</span>
                  <span class="zy-snav-lbl">${item.label}</span>
                  <i class="fas fa-chevron-down zy-caret" aria-hidden="true"></i>
                </div>
                <div class="zy-ssub" id="${item.groupId}" role="region">${subHtml}</div>`;
      }
      const svg = ZY_CLIENT_ICONS[item.page] || ZY_CLIENT_ICONS.dashboard;
      const href = (item.page === 'ws-switch-main')
        ? '/ints/client/SMSDashboard'
        : (item.page === 'wn-workspace-enter'
          ? '/ints/client/WhitenoiseDashboard'
          : ((typeof window.zyPageUrl === 'function') ? window.zyPageUrl(item.page) : `/ints/client/${item.page}`));
      const extraCls = item.isSwitchBtn ? ' zy-ws-switch-nav' : '';
      return `<a class="zy-snav nav-item zy-snav-direct${extraCls}${item.hiddenByDefault ? ' zy-nav-hidden' : ''}" id="nav-${item.page}" data-page="${item.page}" href="${href}"
            ${item.hiddenByDefault ? 'hidden style="display:none !important;"' : ''}
            onclick="return window.zyNavClick ? window.zyNavClick(event, '${item.page}') : (event.preventDefault(), loadPage('${item.page}'), false)">
         <span class="zy-ic zy-cl-ic-box" style="--ic-fg:${item.color};--ic-bg:${item.tint};">${svg}</span>
         <span class="zy-snav-lbl">${item.label}</span>
         <i class="fas fa-chevron-right zy-caret zy-caret-direct" aria-hidden="true"></i>
       </a>`;
    }).join('');

    const sub = document.getElementById('client-name-sub');
    if (sub) sub.textContent = isWn ? 'Whitenoise Workspace' : (isSub ? 'Sub-Agent Panel' : 'Client Panel');

    _zySetClientNavVisible(document.getElementById('nav-wn-workspace-enter'), !isSub && Boolean(window.ZY_WHITENOISE_ACCESS));
    _zySetClientNavVisible(document.getElementById('nav-app-links'), Boolean(window.ZY_APP_LINKS_ACCESS));
    _zySetClientNavVisible(document.getElementById('nav-apps-method'), Boolean(window.ZY_METHOD_VAULT_ACCESS));
    _zySetClientNavVisible(document.getElementById('nav-live-access'), !isSub && Boolean(window.ZY_LIVE_ACCESS_ENABLED));
    _zySetClientNavVisible(document.getElementById('nav-top-leaderboard'), !isSub && Boolean(window.ZY_LEADERBOARD_VISIBLE));
    if (!isSub) {
      _zySetClientNavVisible(document.getElementById('nav-my-team'), false);
    }

    const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('client_current_page') || (isWn ? 'wn-dashboard' : 'dashboard'));
    if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(curPage);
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
  if (window._zyClientClockTimer) clearInterval(window._zyClientClockTimer);
  window._zyClientClockTimer = setInterval(tick, 1000);

  let sess = {};
  try { sess = JSON.parse(sessionStorage.getItem('admin_user') || '{}'); } catch (e) {}
  const u = (window.CLIENT_USER && CLIENT_USER.username) || sess.username || 'Client';
  ['panel-username-side', 'client-username'].forEach(id => {
    const el = document.getElementById(id); if (el) el.textContent = u;
  });
  const sub = document.getElementById('client-name-sub');
  if (sub) sub.textContent = (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise()) ? 'Whitenoise Workspace' : 'Client Panel';

  setTimeout(() => {
    const urlPage = (typeof window.zyPageFromUrl === 'function') ? window.zyPageFromUrl() : null;
    const initPage = urlPage || (document.body && document.body.dataset && document.body.dataset.zyPage) || sessionStorage.getItem('client_current_page') || 'dashboard';
    if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(initPage);
  }, 100);
})();

window.ZY_WHITENOISE_ACCESS = false;
window.ZY_APP_LINKS_ACCESS = false;
window.ZY_LIVE_ACCESS_ENABLED = false;
window.ZY_METHOD_VAULT_ACCESS = false;
window.ZY_LEADERBOARD_VISIBLE = false;
window.ZY_LIVE_CHAT_ENABLED = null;
window._zyAuthMeLoaded = false;
window.zyOnWorkspaceChange = function () {
  if (typeof window.zyRebuildSidebarMenu === 'function') window.zyRebuildSidebarMenu();
};
function _zySetClientNavVisible(el, visible) {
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
  _zySetClientNavVisible(document.getElementById('nav-live-access'), window.ZY_LIVE_ACCESS_ENABLED);
};
window.zySyncLeaderboardNav = function(visible) {
  window.ZY_LEADERBOARD_VISIBLE = Boolean(visible);
  _zySetClientNavVisible(document.getElementById('nav-top-leaderboard'), window.ZY_LEADERBOARD_VISIBLE);
};
window.zySyncSubAgentNav = function(enabled) {
  const isSub = Boolean(enabled);
  const changed = window.ZY_IS_SUB_AGENT !== isSub;
  window.ZY_IS_SUB_AGENT = isSub;
  const isWn = Boolean(window.ZyWorkspace && window.ZyWorkspace.isWhitenoise());
  ZY_LABELS['my-team'] = isSub ? 'Payment Tracker' : 'My Team';
  ZY_LABELS['payout-requests'] = isSub ? 'Client Requests' : 'Payment Requests';
  ZY_LABELS['sms-overview'] = isSub ? 'Ranges Rate Card' : 'Ranges Add';
  ZY_LABELS['sms-ranges'] = isSub ? 'Ranges Rate Card' : 'Ranges Add';
  ZY_LABELS['sms-ratecard'] = isSub ? 'Ranges Rate Card' : 'Ranges Add';
  if (changed && typeof window.zyRebuildSidebarMenu === 'function') {
    window.zyRebuildSidebarMenu();
    return;
  }
  const teamEl = document.getElementById('nav-my-team');
  _zySetClientNavVisible(teamEl, isSub);
  const subTitle = document.getElementById('client-name-sub');
  if (subTitle && !isWn) {
    subTitle.textContent = isSub ? 'Sub-Agent Panel' : 'Client Panel';
  }
};
window.zySyncLiveChatNav = function(enabled) {
  const on = enabled !== false;
  window.ZY_LIVE_CHAT_ENABLED = on;
  if (typeof window.zySyncClientLiveChatUi === 'function') {
    window.zySyncClientLiveChatUi(on);
  } else {
    _zySetClientNavVisible(document.getElementById('nav-live-chat'), on);
    if (!on) {
      const fab = document.getElementById('zy-live-chat-fab');
      if (fab && fab.parentNode) fab.parentNode.removeChild(fab);
    }
  }
};
window.zyRefreshWhitenoiseNav = function(me) {
  window._zyAuthMeLoaded = true;
  const allowed = Boolean(me && me.whitenoise_access);
  window.ZY_WHITENOISE_ACCESS = allowed;
  _zySetClientNavVisible(document.getElementById('nav-wn-workspace-enter'), allowed);
  const appAllowed = Boolean(me && me.app_links_access);
  window.ZY_APP_LINKS_ACCESS = appAllowed;
  _zySetClientNavVisible(document.getElementById('nav-app-links'), appAllowed);
  const mvAllowed = Boolean(me && me.method_vault_access);
  window.ZY_METHOD_VAULT_ACCESS = mvAllowed;
  _zySetClientNavVisible(document.getElementById('nav-apps-method'), mvAllowed);
  if (me && typeof me.live_access_enabled === 'boolean') {
    window.zySyncLiveAccessNav(me.live_access_enabled);
  }
  const chatEnabled = (me && typeof me.live_chat_enabled === 'boolean') ? me.live_chat_enabled : true;
  window.zySyncLiveChatNav(chatEnabled);
  const lbVisible = me && typeof me.leaderboard_visible === 'boolean' ? me.leaderboard_visible : true;
  window.zySyncLeaderboardNav(lbVisible);
  window.zySyncSubAgentNav(Boolean(me && me.is_sub_agent));
  if (!mvAllowed && typeof window.zyCloseClientAppsMethodDrawer === 'function') {
    window.zyCloseClientAppsMethodDrawer();
  }
  const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('client_current_page') || '').toLowerCase();
  if ((curPage === 'cdr2' || curPage.startsWith('wn-')) && !allowed) {
    if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
      window.ZyWorkspace.set('main', 'dashboard');
    } else {
      try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
      if (typeof window.loadPage === 'function') window.loadPage('dashboard');
    }
    return;
  }
  if (
    (curPage === 'app-links' && !appAllowed) ||
    (curPage === 'live-access' && !window.ZY_LIVE_ACCESS_ENABLED) ||
    (curPage === 'top-leaderboard' && !window.ZY_LEADERBOARD_VISIBLE) ||
    (curPage === 'my-team' && !window.ZY_IS_SUB_AGENT) ||
    (curPage === 'sa-paid-history' && !window.ZY_IS_SUB_AGENT) ||
    (curPage === 'sa-my-payouts' && !window.ZY_IS_SUB_AGENT) ||
    (curPage === 'my-numbers' && window.ZY_IS_SUB_AGENT) ||
    (curPage === 'my-sms' && window.ZY_IS_SUB_AGENT) ||
    (curPage === 'live-chat' && window.ZY_LIVE_CHAT_ENABLED === false)
  ) {
    try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
    if (typeof window.loadPage === 'function') window.loadPage('dashboard');
  }
};
if (typeof apiFetch === 'function') {
  window._zyClientBootMePromise = apiFetch('/api/auth/me', { silent: true })
    .then(me => {
      if (!me) return null;
      if (me.id != null) {
        CLIENT_ID = me.id;
        CLIENT_USER = Object.assign({}, CLIENT_USER || {}, me);
        window.CLIENT_ID = CLIENT_ID;
        window.CLIENT_USER = CLIENT_USER;
        try { sessionStorage.setItem('admin_user', JSON.stringify(CLIENT_USER)); } catch (_) {}
      }
      if (window.ZyPayoutReceiptModal && typeof window.ZyPayoutReceiptModal.checkUnseenOnBoot === 'function') {
        window.ZyPayoutReceiptModal.checkUnseenOnBoot();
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
  if (page === 'apps-method') {
    if (window.zyCloseSidebar) window.zyCloseSidebar();
    if (typeof window.zyOpenClientAppsMethodDrawer === 'function') {
      window.zyOpenClientAppsMethodDrawer();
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
  if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(page);
  if (window.zyCloseSidebar) window.zyCloseSidebar();
  if (!keepScroll) window.scrollTo({ top: 0 });
};

/* ═══ DASHBOARD (client layout V4 — Main API Mode) ═════════ */
pgDashboard = async function () {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  const c = document.getElementById('page-content');
  if (typeof zyUpdateBreadcrumb === 'function') {
    zyUpdateBreadcrumb('dashboard', 'Dashboard');
  }
  try {
    const bootMePromise = window._zyClientBootMePromise;
    window._zyClientBootMePromise = null;
    if (!CLIENT_ID) {
      const me = await (bootMePromise || apiFetch('/api/auth/me', { silent: true }).catch(() => null));
      if (me && me.id != null) {
        CLIENT_ID = me.id;
        CLIENT_USER = Object.assign({}, CLIENT_USER || {}, me);
        window.CLIENT_ID = CLIENT_ID;
        window.CLIENT_USER = CLIENT_USER;
      }
    }
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    const mePromise = bootMePromise || Promise.resolve(CLIENT_USER && CLIENT_USER.id ? CLIENT_USER : null);
    const mePre = await mePromise;
    if (mePre && typeof window.zyRefreshWhitenoiseNav === 'function') {
      window.zyRefreshWhitenoiseNav(mePre);
    }
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    if (mePre && mePre.is_sub_agent) {
      if (typeof window.pgSubAgentDashboard === 'function') {
        await window.pgSubAgentDashboard();
        return;
      }
    }
    const [numbersRes, daily, periodStats, rateCardRes, appLinksRes, earnRes, meRes] = await Promise.all([
      apiFetch(CLIENT_ID ? `/api/numbers?client_id=${encodeURIComponent(CLIENT_ID)}&workspace=main&limit=1` : '/api/numbers?workspace=main&limit=1', { silent: true }).catch(() => ({ total: 0, data: [] })),
      apiFetch(`/api/sms/daily-stats?client_id=${CLIENT_ID}&workspace=main`, { silent: true }),
      apiFetch(`/api/sms/period-stats?client_id=${CLIENT_ID}&workspace=main`, { silent: true }).catch(() => null),
      apiFetch('/api/client/rate-card?workspace=main', { silent: true }).catch(() => ({ ranges: [] })),
      apiFetch('/api/app-links?dashboard=1&limit=10', { silent: true }).catch(() => ({ data: [] })),
      CLIENT_ID ? apiFetch(`/api/client/${CLIENT_ID}/earnings?workspace=main`, { silent: true }).catch(() => null) : Promise.resolve(null),
      mePromise
    ]);
    if (meRes && typeof window.zyRefreshWhitenoiseNav === 'function') {
      window.zyRefreshWhitenoiseNav(meRes);
    }
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    const appLinks = Array.isArray(appLinksRes?.data) ? appLinksRes.data.slice(0, 10) : [];

    const d = daily || {};
    const p = periodStats || {};
    const earn = earnRes || {};
    const fx = Number(p.usd_to_pkr_rate || rateCardRes?.usd_to_pkr_rate || earn.usd_to_pkr_rate || 280);
    window._zyClientFx = fx;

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
    const totalTodaySms = Number(p.today != null ? p.today : (apiTodaySms + wnTodaySms));
    const yestSmsVal = Number(p.yesterday != null ? p.yesterday : (d.yesterday || 0));
    const last7Val = Number(p.last_7_days != null ? p.last_7_days : weeklyTraffic.reduce((a, b) => a + (Number(b) || 0), 0));
    const last30Val = Number(p.last_30_days != null ? p.last_30_days : (d.this_month || 0));
    const yearSmsVal = Number(p.year != null ? p.year : (d.this_year || 0));

    const earnToday = Number(
      p.profit_today_pkr != null
        ? p.profit_today_pkr
        : (earn.today_pkr != null ? earn.today_pkr : ((p.profit_today != null ? p.profit_today : (earn.today || 0)) * fx))
    );
    const mainBalance = Number(
      earn.main_balance_pkr != null
        ? earn.main_balance_pkr
        : ((window.CLIENT_USER && CLIENT_USER.balance_pkr != null)
            ? CLIENT_USER.balance_pkr
            : ((earn.main_balance ?? earn.balance ?? (window.CLIENT_USER && CLIENT_USER.balance) ?? 0) * fx))
    );

    const rawRanges = Array.isArray(rateCardRes?.ranges) ? rateCardRes.ranges : [];
    const sortedRanges = rawRanges
      .filter(r => !(r.is_whitenoise || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5'))
      .slice()
      .sort((a, b) => Number(b.range_id || b.id || 0) - Number(a.range_id || a.id || 0));
    const latestRanges = sortedRanges.slice(0, 5).map(r => {
      const ratePkr = Number(r.client_rate_pkr ?? r.rate ?? r.payout ?? 0);
      const batchStr = Array.isArray(r.allowed_quantities) && r.allowed_quantities.length
        ? r.allowed_quantities.join(' / ')
        : '25 / 50';
      const isWn = Boolean(
        r.is_whitenoise ||
        String(r.provider || '').toLowerCase().includes('whitenoise') ||
        String(r.payout_schedule || '').toLowerCase() === 'monthly30_5'
      );
      return {
        name: r.range_name || r.name || r.country || '—',
        rateFormatted: `Rs. ${zyFmtMoney(ratePkr, 4)}`,
        dateAdded: r.requested_today ? 'Requested Today' : `Batch ${batchStr}`,
        isWn
      };
    });

    const fmtPkr = v => `Rs. ${Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

    const wtRaw = p.weekly_target || {};
    const wtStart = wtRaw.week_start || p.week_start || '';
    const wtEnd = wtRaw.week_end || p.week_end || '';
    const wtEarnedCombined = Number(wtRaw.earned_pkr != null ? wtRaw.earned_pkr : (p.profit_week_pkr || 0));
    const wtThisWeekOnly = Number(wtRaw.this_week_only_pkr != null ? wtRaw.this_week_only_pkr : (p.profit_week_pkr || 0));
    const wtCarried = Number(wtRaw.carried_over_pkr || 0);
    const wtCompletedPending = Number(wtRaw.completed_pending_pkr != null ? wtRaw.completed_pending_pkr : 0);
    const wtPendingReqPkr = Number(wtRaw.pending_request_pkr || 0);
    const wtCanWithdrawPending = Boolean(wtRaw.can_withdraw_pending);
    const wtNextWinStart = wtRaw.next_window_start || 'Monday';
    const wtTarget = Number(wtRaw.target_pkr != null ? wtRaw.target_pkr : 1500);
    // Top Weekly Target displays STRICTLY current Mon–Sun week progress; Old Pending / below-target carry-over stay separated below
    const wtRemainingCur = wtTarget > 0 ? Math.max(0, Math.round((wtTarget - wtThisWeekOnly) * 100) / 100) : 0;
    const wtRawPctCur = wtTarget > 0 ? Math.round((wtThisWeekOnly / wtTarget) * 1000) / 10 : (wtThisWeekOnly > 0 ? 100 : 0);
    const wtPctCur = Math.min(100, wtRawPctCur);
    const wtOverCur = wtTarget > 0 ? Math.max(0, Math.round((wtThisWeekOnly - wtTarget) * 100) / 100) : 0;
    const wtReachedCur = wtTarget > 0 ? (wtThisWeekOnly + 1e-6 >= wtTarget) : (wtThisWeekOnly > 0);
    const wtStatus = String(wtRaw.status || (wtReachedCur ? 'reached' : 'tracking'));
    const wtWeekSms = Number(wtRaw.week_sms != null ? wtRaw.week_sms : (p.api_week || 0));

    let wtBadgeText = `${wtRawPctCur.toFixed(1)}%`;
    let wtStatusNote = 'Current Week (Mon–Sun)';
    let wtBadgeTone = '';
    if (wtStatus === 'paid' && wtThisWeekOnly > 0) {
      wtBadgeText = 'Paid';
      wtStatusNote = `Settled ${fmtPkr(wtRaw.week_paid_pkr || wtThisWeekOnly)}`;
    } else if (wtReachedCur) {
      wtBadgeText = 'Target Hit';
    }

    const wtMeta = [`${wtWeekSms.toLocaleString()} SMS`];
    if (wtTarget > 0 && !wtReachedCur) {
      wtMeta.push(`Left: ${fmtPkr(wtRemainingCur)}`);
    } else if (wtReachedCur && wtOverCur > 0.01) {
      wtMeta.push(`+${fmtPkr(wtOverCur)} over target`);
    }

    let pendingStrip = null;
    if (wtCompletedPending > 0.01) {
      pendingStrip = {
        label: 'Old Pending (Completed Week)',
        amountText: fmtPkr(wtCompletedPending),
        tone: wtCanWithdrawPending ? 'ready' : 'amber',
        tagText: wtCanWithdrawPending ? 'Ready' : `Opens ${wtNextWinStart}`,
        action: wtCanWithdrawPending ? {
          label: 'Withdraw',
          onclick: `window.zyDashboardWithdrawPending(${wtCompletedPending}, ${wtTarget})`
        } : null
      };
    } else if (wtCarried > 0.01) {
      const combHit = wtTarget > 0 ? (wtEarnedCombined + 1e-6 >= wtTarget) : false;
      pendingStrip = {
        label: 'Old Pending (Target Incomplete)',
        amountText: fmtPkr(wtCarried),
        tone: combHit ? 'ready' : 'amber',
        tagText: combHit ? `Combined Hit (${fmtPkr(wtEarnedCombined)})` : `Combined: ${fmtPkr(wtEarnedCombined)} / ${fmtPkr(wtTarget)}`,
        action: null
      };
    } else if (wtPendingReqPkr > 0.01) {
      pendingStrip = {
        label: 'Withdraw Requested',
        amountText: fmtPkr(wtPendingReqPkr),
        tone: 'amber',
        tagText: 'Pending Payment',
        action: null
      };
    }

    window.zyDashboardWithdrawPending = function(amountPkr, targetPkr) {
      if (typeof window.zyClientRequestPayoutModal === 'function') {
        window.zyClientRequestPayoutModal(amountPkr, targetPkr, 'weekly');
      } else if (typeof window.loadPage === 'function') {
        window.loadPage('payout-requests');
      }
    };

    const agentHold = wtRaw.agent_hold && typeof wtRaw.agent_hold === 'object' ? wtRaw.agent_hold : null;
    const heldTotalPkr = Number(agentHold?.total_pkr || 0);
    const heldPeriods = Array.isArray(agentHold?.periods) ? agentHold.periods.filter(hp => hp && (Number(hp.amount_pkr || 0) > 0.009 || Number(hp.sms_count || 0) > 0)) : [];
    const holdStrip = (heldTotalPkr > 0.01 && heldPeriods.length > 0) ? {
      totalText: fmtPkr(heldTotalPkr),
      periods: heldPeriods.map(hp => ({
        rangeLabel: `${hp.date_from} → ${hp.date_to}`,
        amountText: fmtPkr(hp.amount_pkr || 0),
        reason: String(hp.reason || '').trim()
      }))
    } : null;

    const clientWeeklyTarget = {
      title: 'Weekly Target',
      rangeLabel: wtStart && wtEnd ? `${wtStart} → ${wtEnd}` : 'Mon–Sun',
      primaryValue: fmtPkr(wtThisWeekOnly),
      targetLabel: wtTarget > 0 ? `/ ${fmtPkr(wtTarget)}` : 'Mon–Sun',
      statusNote: wtStatusNote,
      badgeText: wtBadgeText,
      badgeTone: wtBadgeTone,
      percent: wtPctCur,
      displayPercent: wtRawPctCur,
      reached: wtReachedCur || (wtStatus === 'paid' && wtThisWeekOnly > 0),
      metaItems: wtMeta,
      pendingStrip,
      holdStrip
    };

    const clientHasLiveAccess = Boolean((meRes && typeof meRes.live_access_enabled === 'boolean') ? meRes.live_access_enabled : window.ZY_LIVE_ACCESS_ENABLED);
    if (typeof window.zyRenderUnifiedDashboard === 'function') {
      window.zyRenderUnifiedDashboard({
        containerId: 'page-content',
        roleLabel: 'Client',
        showQuickAccess: false,
        showLiveAccess: clientHasLiveAccess,
        weeklyTarget: clientWeeklyTarget,
        rangesRoute: 'sms-overview',
        reportsRoute: 'my-sms',
        notificationsRoute: 'news',
        chartId: 'zy-client-week-chart',
        chartTodayTotal: apiTodaySms,
        weeklyLabels,
        weeklyTraffic,
        hero: {
          label: 'Today SMS',
          value: apiTodaySms,
          yesterday: apiYestSms,
          subtitle: 'SMS on your numbers today (UTC)',
          icon: 'fa-check',
          page: 'my-sms'
        },
        moneyCards: [],
        shortcuts: [
          { label: 'My Numbers', page: 'my-numbers', icon: 'fa-mobile-screen', tone: 'blue' },
          { label: 'Ranges Add', page: 'sms-overview', icon: 'fa-table-list', tone: 'green' },
          { label: 'Show Report', page: 'my-sms', icon: 'fa-comment-sms', tone: 'blue' },
          ...((meRes && typeof meRes.live_chat_enabled === 'boolean' ? meRes.live_chat_enabled : window.ZY_LIVE_CHAT_ENABLED !== false)
            ? [{ label: 'Live Chat', page: 'live-chat', icon: 'fa-comments', tone: 'green' }]
            : []),
          { label: 'Payment Requests', page: 'payout-requests', icon: 'fa-wallet', tone: 'blue' },
          { label: 'Credit Notes', page: 'my-earnings', icon: 'fa-receipt', tone: 'green' }
        ],
        volumes: [
          { label: 'Yesterday SMS', value: yestSmsVal, page: 'my-sms' },
          { label: 'SMS Last 7 Days', value: last7Val, page: 'my-sms' },
          { label: 'SMS Last 30 Days', value: last30Val, page: 'my-sms' },
          { label: 'Yearly SMS', value: yearSmsVal, page: 'my-sms' }
        ],
        summaryTitle: 'Account Snapshot (PKR)',
        summaryRows: [
          { label: 'My Balance (PKR)', value: fmtPkr(mainBalance), icon: 'fa-wallet', page: 'my-balance' },
          { label: 'My Numbers', value: numberCount.toLocaleString(), icon: 'fa-mobile-screen', page: 'my-numbers' },
          { label: 'Today SMS', value: apiTodaySms.toLocaleString(), icon: 'fa-bolt', page: 'my-sms' },
          { label: 'SMS Last 7 Days', value: last7Val.toLocaleString(), icon: 'fa-comment-sms', page: 'my-sms' }
        ],
        latestRanges,
        appLinks
      });
    }
  } catch (err) {
    console.error('Client dashboard error:', err);
    c.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="text-align:center;padding:30px;">
        Dashboard could not load. <button class="zy-gear" onclick="pgDashboard()">Retry</button></div></div>`;
  }
};
