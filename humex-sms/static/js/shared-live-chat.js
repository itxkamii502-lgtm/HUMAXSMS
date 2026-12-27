/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — WhatsApp-Style Role-Based Live Chat Engine
   - Strictly Role- & Tenant-Isolated (server-enforced)
   - Owner: 1-to-1 with Agents only
   - Agent: 1-to-1 with Owner + Own Clients + Admin-Controlled Client Groups
   - Client: 1-to-1 with Assigned Agent + Joined Agent Groups only
   - Text, Categorized Emoji Picker, Quote-Reply, Pin, Typing, Presence, Ticks
   - Tiered Alerts: Silent sidebar unread counter by default;
     Sound chime + Live alert toast when Admin/Authority sends a message
   ═══════════════════════════════════════════════════════════════ */
(function () {
  if (typeof window === 'undefined' || window.HumexLiveChat) return;

  const EMOJI_GROUPS = [
    {
      label: 'Smileys',
      icon: '😀',
      items: [
        '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇','🥰','😍','🤩',
        '😘','😗','☺️','😚','😋','😛','😜','🤪','😝','🤗','🤭','🤫','🤔','🤐','🤨','😐',
        '😑','😶','😏','😒','🙄','😬','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤧',
        '🥵','🥶','🥴','😵','🤯','🤠','🥳','😎','🤓','🧐','😕','😟','🙁','😮','😯','😲',
        '😳','🥺','😦','😧','😨','😰','😥','😢','😭','😱','😖','😣','😞','😓','😩','😫',
        '😤','😡','😠','🤬','😈','👿','💀','💩','🤡','👻','👽','🤖','😺','😸','😹','😻'
      ]
    },
    {
      label: 'Hands',
      icon: '👍',
      items: [
        '👍','👎','👋','🤚','🖐️','✋','🖖','👌','🤌','🤏','✌️','🤞','🤟','🤘','🤙','👈',
        '👉','👆','🖕','👇','☝️','✊','👊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✍️',
        '💪','🦾','🫶','🫰','🫵','🫱','🫲','🫳','🫴','🫡','🤦','🤷','🙋','🙆','🙅','💁'
      ]
    },
    {
      label: 'Hearts',
      icon: '❤️',
      items: [
        '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖',
        '💘','💝','💟','❤️‍🔥','❤️‍🩹','💌','💋','💯','💢','💥','💫','💦','💨','✨','⭐','🌟',
        '🔥','🌈','☀️','🌙','🌹','🌸','🌺','🌻','💐','🍀','🎉','🎊','🎁','🎈','🏆','🥇'
      ]
    },
    {
      label: 'Daily',
      icon: '🎉',
      items: [
        '✅','❌','⚠️','❗','❓','‼️','✔️','☑️','⭕','🚫','🔴','🟠','🟡','🟢','🔵','🟣',
        '📱','📞','💬','📩','📨','📧','🔔','🔕','🔒','🔓','🕒','⏰','📅','📌','📍','🔗',
        '💵','💰','💳','💸','🧾','📝','📄','📷','🎥','🎵','🎶','🚀','⚡','🌍','🏠','☕'
      ]
    }
  ];

  const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

  const SENDER_COLORS = ['#0f766e', '#1d4ed8', '#b45309', '#7c3aed', '#be123c', '#047857', '#0369a1', '#9333ea'];

  const state = {
    me: null,
    contacts: [],
    conversations: [],
    messagesByConv: new Map(), // convId -> Message[]
    hasMoreByConv: new Map(),
    typingByConv: new Map(),   // convId -> Map(actorKey -> { name, timer })
    activeConvId: null,
    search: '',
    filterTab: 'all',          // 'all' | 'unread' | 'requests'
    replyTo: null,             // { id, sender_name, body }
    emojiOpen: false,
    emojiTab: 0,
    drawerOpen: false,
    createModalOpen: false,
    createModalMode: 'group',  // 'group' | 'channel'
    createModalAvatar: '',     // base64 data URI preview during creation
    createModalSearch: '',
    reactionPickerMsgId: null,
    reactionPickerBelow: false,
    reactEmojiExpanded: false,
    reactEmojiTab: 0,
    ignoreOutsideClickUntil: 0,
    seenModal: null,           // { loading, convId, msgId, data, error }
    uploadingGroupAvatar: false,
    confirmDeleteGroup: false,
    mobileShowThread: false,
    mounted: false,
    containerId: 'page-content',
    loadingThread: false,
    sending: false,
    ws: null,
    wsConnected: false,
    wsAttempts: 0,
    wsReconnectTimer: null,
    typingSentTimer: null,
    isTypingActive: false,
    audioCtx: null,
    audioUnlocked: false,
    totalUnread: 0,
    pendingImages: [],
    dragDepth: 0,
    scheduleTickTimer: null,
    scheduleExpiryRefreshing: false,
    selectMode: false,
    selectedMsgIds: new Set(),
    expandedDeletedIds: new Set(),
    nightOverlayMinimized: new Set(),
    togglingStealth: false,
    moreMenuOpen: false,
    viewportCleanup: null,
    draftsByConv: new Map(),
    draftsLoadedKey: '',
    // V2 Floating Pill Dock & Video-Matched Experience State
    dockTab: 'groups',         // 'groups' | 'chat' | 'channel' | 'profile'
    isFloatingWin: false,
    floatingOpen: false,
    cacheHydrated: false,
    bootstrapLoaded: false,
    reqBusyIds: new Set(),
    declinePromptReqId: null,
    uploadingMyAvatar: false,
    quickNumModalOpen: false,
    quickNumRanges: [],
    quickNumLoading: false,
    newChatSheetOpen: false,
    themePref: '',
    autoScrollBtnVisible: false
  };

  // ── Instant Zero-Lag Cache (sessionStorage + memory) ──
  function getLcCacheKey() {
    const uid = (state.me && state.me.key) ? String(state.me.key) : (window.ZY_USER_ID || window.CURRENT_USER_ROLE || 'me');
    return `zy_lc_fastcache_v2_${uid}`;
  }
  function hydrateLcCache() {
    if (state.cacheHydrated) return;
    state.cacheHydrated = true;
    try {
      const raw = sessionStorage.getItem(getLcCacheKey()) || sessionStorage.getItem('zy_lc_fastcache_v2_last');
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return;
      if (obj.me && !state.me) state.me = obj.me;
      if (Array.isArray(obj.contacts) && !state.contacts.length) state.contacts = obj.contacts;
      if (Array.isArray(obj.conversations) && !state.conversations.length) {
        state.conversations = obj.conversations;
        recomputeUnread();
      }
      if (obj.msgs && typeof obj.msgs === 'object') {
        Object.keys(obj.msgs).forEach(k => {
          const cid = Number(k);
          const list = obj.msgs[k];
          if (cid > 0 && Array.isArray(list) && list.length && !state.messagesByConv.has(cid)) {
            state.messagesByConv.set(cid, list);
          }
        });
      }
    } catch (_) {}
  }
  let _cachePersistTimer = null;
  function schedulePersistLcCache() {
    if (_cachePersistTimer) return;
    _cachePersistTimer = setTimeout(() => {
      _cachePersistTimer = null;
      try {
        const msgsOut = {};
        let cnt = 0;
        for (const [cid, list] of state.messagesByConv.entries()) {
          if (cnt >= 10) break;
          if (!Array.isArray(list) || !list.length) continue;
          msgsOut[cid] = list.filter(m => m && !m._optimistic).slice(-40);
          cnt++;
        }
        const payload = JSON.stringify({
          ts: Date.now(),
          me: state.me || null,
          contacts: (state.contacts || []).slice(0, 80),
          conversations: (state.conversations || []).slice(0, 80),
          msgs: msgsOut
        });
        if (payload.length < 1800000) {
          sessionStorage.setItem(getLcCacheKey(), payload);
          sessionStorage.setItem('zy_lc_fastcache_v2_last', payload);
        }
      } catch (_) {}
    }, 350);
  }
  let _prefetchedOnce = false;
  function prefetchTopThreads() {
    if (_prefetchedOnce) return;
    _prefetchedOnce = true;
    const roleLower = String((state.me && state.me.role) || '').toLowerCase();
    const picks = [];
    const grp = state.conversations.find(c => c.type === 'agent_group');
    const dm = state.conversations.find(c => c.type === (roleLower === 'owner' ? 'owner_agent' : 'agent_client'));
    const ch = state.conversations.find(c => c.type === 'agent_channel');
    [grp, dm, ch].forEach(c => {
      if (c && !picks.some(p => Number(p.id) === Number(c.id))) picks.push(c);
    });
    picks.slice(0, 3).forEach((c, idx) => {
      setTimeout(() => {
        if (!state.messagesByConv.has(Number(c.id))) {
          loadMessages(c.id, { silent: true, backgroundPrefetch: true });
        }
      }, 150 + idx * 250);
    });
  }

  function getDraftStorageKey() {
    const key = (state.me && state.me.key) ? String(state.me.key) : 'anon';
    return `zy_chat_drafts_v1_${key}`;
  }

  function loadDraftsFromStorage() {
    const sKey = getDraftStorageKey();
    if (state.draftsLoadedKey === sKey) return;
    state.draftsLoadedKey = sKey;
    try {
      const raw = localStorage.getItem(sKey);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach(k => {
          const cid = Number(k);
          const val = typeof obj[k] === 'string' ? obj[k] : '';
          if (Number.isInteger(cid) && cid > 0 && val) {
            state.draftsByConv.set(cid, val);
          }
        });
      }
    } catch (_) {}
  }

  function persistDraftsToStorage() {
    try {
      const obj = {};
      state.draftsByConv.forEach((val, cid) => {
        if (val && String(val).length > 0) obj[String(cid)] = String(val);
      });
      localStorage.setItem(getDraftStorageKey(), JSON.stringify(obj));
    } catch (_) {}
  }

  function saveDraft(convId, text) {
    const cid = Number(convId);
    if (!Number.isInteger(cid) || cid <= 0) return;
    const val = String(text == null ? '' : text);
    if (val.length > 0) {
      state.draftsByConv.set(cid, val);
    } else {
      state.draftsByConv.delete(cid);
    }
    persistDraftsToStorage();
  }

  function getDraft(convId) {
    const cid = Number(convId);
    if (!Number.isInteger(cid) || cid <= 0) return '';
    return state.draftsByConv.get(cid) || '';
  }

  function clearDraft(convId) {
    const cid = Number(convId);
    if (!Number.isInteger(cid) || cid <= 0) return;
    state.draftsByConv.delete(cid);
    persistDraftsToStorage();
  }

  function captureActiveComposerState() {
    const inp = document.getElementById('zy-chat-input');
    const cid = Number(state.activeConvId || 0);
    if (!inp || !cid) return null;
    const val = String(inp.value || '');
    saveDraft(cid, val);
    return {
      convId: cid,
      value: val,
      selStart: typeof inp.selectionStart === 'number' ? inp.selectionStart : val.length,
      selEnd: typeof inp.selectionEnd === 'number' ? inp.selectionEnd : val.length,
      focused: document.activeElement === inp
    };
  }

  function restoreComposerState(convId, snap, allowFocus = true) {
    const inp = document.getElementById('zy-chat-input');
    const cid = Number(convId || 0);
    if (!inp || !cid) return;
    const draft = (snap && snap.convId === cid && typeof snap.value === 'string') ? snap.value : getDraft(cid);
    if (draft) {
      inp.value = draft;
      inp.style.height = 'auto';
      inp.style.height = Math.min(120, inp.scrollHeight) + 'px';
    }
    if (allowFocus && snap && snap.focused && snap.convId === cid) {
      try {
        inp.focus({ preventScroll: true });
        if (typeof inp.setSelectionRange === 'function') {
          inp.setSelectionRange(snap.selStart, snap.selEnd);
        }
      } catch (_) {}
    }
  }

  function syncMethodVaultAccessFromMe(meObj) {
    if (!meObj || typeof meObj.method_vault_access !== 'boolean') return;
    const allowed = Boolean(meObj.method_vault_access);
    window.ZY_METHOD_VAULT_ACCESS = allowed;
    const role = String(meObj.role || '').toLowerCase();
    const setNav = (el, show) => {
      if (!el) return;
      el.classList.toggle('zy-nav-hidden', !show);
      el.hidden = !show;
      if (show) el.style.removeProperty('display');
      else el.style.setProperty('display', 'none', 'important');
    };
    if (role === 'client') {
      setNav(document.getElementById('nav-apps-method'), allowed);
      if (!allowed && typeof window.zyCloseClientAppsMethodDrawer === 'function') {
        window.zyCloseClientAppsMethodDrawer();
      }
    } else if (role === 'agent') {
      setNav(document.getElementById('nav-method-vault'), allowed);
    }
  }

  function isGroupConv(c) {
    return Boolean(c && c.type === 'agent_group');
  }
  function isChannelConv(c) {
    return Boolean(c && c.type === 'agent_channel');
  }
  function isGroupOrChannel(c) {
    return Boolean(c && (c.type === 'agent_group' || c.type === 'agent_channel'));
  }

  const DEFAULT_CLOSE_MSG = '🌙 Good Night everyone! Group chat filhal band hai. Subah chat automatically dobara open ho jayegi. Allah Hafiz! ✨';
  const DEFAULT_OPEN_MSG = '☀️ Assalam-o-Alaikum everyone! Good morning! Group chat ab open hai. Umeed hai sab ka din acha guzray! 🚀';

  function formatTime12h(hhmm) {
    const parts = String(hhmm || '').split(':');
    if (parts.length !== 2) return String(hhmm || '');
    const h = Number(parts[0]);
    const m = String(parts[1]).padStart(2, '0');
    if (!Number.isFinite(h)) return String(hhmm || '');
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${suffix}`;
  }

  function formatCountdownHMS(totalSeconds) {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = n => String(n).padStart(2, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }

  function getRemainingScheduleSeconds(conv) {
    const st = conv && conv.schedule_state;
    if (!st || !st.enabled || !st.is_closed || !st.reopen_at_iso) return 0;
    const ms = new Date(st.reopen_at_iso).getTime() - Date.now();
    return Math.max(0, Math.ceil(ms / 1000));
  }

  function stopScheduleCountdownTick() {
    if (state.scheduleTickTimer) {
      clearInterval(state.scheduleTickTimer);
      state.scheduleTickTimer = null;
    }
  }

  function startScheduleCountdownTick() {
    stopScheduleCountdownTick();
    const conv = getActiveConv();
    if (!conv || conv.type !== 'agent_group' || !conv.schedule_state || !conv.schedule_state.enabled || !conv.schedule_state.is_closed) {
      return;
    }
    const updateDom = () => {
      const active = getActiveConv();
      if (!state.mounted || !active || !active.schedule_state || !active.schedule_state.is_closed) {
        stopScheduleCountdownTick();
        return;
      }
      const rem = getRemainingScheduleSeconds(active);
      const formatted = formatCountdownHMS(rem);
      document.querySelectorAll('[data-zy-sched-countdown]').forEach(el => {
        el.textContent = formatted;
      });
      if (rem <= 0 && !state.scheduleExpiryRefreshing) {
        state.scheduleExpiryRefreshing = true;
        stopScheduleCountdownTick();
        setTimeout(async () => {
          try {
            await fetchBootstrap(true);
            if (state.activeConvId) await loadMessages(state.activeConvId, { silent: true });
          } finally {
            state.scheduleExpiryRefreshing = false;
          }
        }, 1200);
      }
    };
    updateDom();
    state.scheduleTickTimer = setInterval(updateDom, 1000);
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Safely convert http(s), www., and bare domain links inside chat/group messages into clickable new-tab links
  const CHAT_URL_RE = /(?:https?:\/\/[^\s<>"'`]+|(?<![@\w./-])(?:www\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s<>"'`]*)?|[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.(?:com|net|org|io|co|me|ly|app|dev|pk|uk|in|us|gg|tv|xyz|info|biz|site|online|store|live|pro|cloud|ai|shop|link|click|top|vip|cc|to|be|nz|ru|de|fr|ca|au|edu|gov)(?:\/[^\s<>"'`]*)?))/gi;

  function linkifyChatText(raw) {
    const str = String(raw == null ? '' : raw);
    if (!str) return '';
    let out = '';
    let lastIdx = 0;
    CHAT_URL_RE.lastIndex = 0;
    let m;
    while ((m = CHAT_URL_RE.exec(str)) !== null) {
      const start = m.index;
      let token = m[0];
      let trail = '';
      // Strip trailing sentence punctuation while keeping balanced parentheses inside URLs
      while (token.length > 0) {
        const ch = token[token.length - 1];
        if (/[.,!?;:'"\]}>]/.test(ch)) {
          trail = ch + trail;
          token = token.slice(0, -1);
        } else if (ch === ')' && (token.split('(').length - 1) < (token.split(')').length - 1)) {
          trail = ch + trail;
          token = token.slice(0, -1);
        } else {
          break;
        }
      }
      if (start > lastIdx) {
        out += esc(str.slice(lastIdx, start)).replace(/\n/g, '<br>');
      }
      let safeHref = '';
      if (token) {
        const candidate = /^https?:\/\//i.test(token) ? token : `https://${token}`;
        try {
          const parsed = new URL(candidate);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            safeHref = parsed.href;
          }
        } catch (_) {}
      }
      if (safeHref) {
        out += `<a class="zy-chat-link" href="${esc(safeHref)}" target="_blank" rel="noopener noreferrer">${esc(token)}</a>`;
      } else {
        out += esc(token).replace(/\n/g, '<br>');
      }
      if (trail) {
        out += esc(trail).replace(/\n/g, '<br>');
      }
      lastIdx = start + m[0].length;
    }
    if (lastIdx < str.length) {
      out += esc(str.slice(lastIdx)).replace(/\n/g, '<br>');
    }
    return out;
  }

  function initials(name) {
    const parts = String(name || '?').trim().split(/[\s_.-]+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function sortConversations() {
    state.conversations.sort((a, b) => {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) return a.is_pinned ? -1 : 1;
      if (a.is_pinned && b.is_pinned) {
        const pd = new Date(b.pinned_at || 0).getTime() - new Date(a.pinned_at || 0).getTime();
        if (pd !== 0) return pd;
      }
      const aHas = Boolean(a.has_messages || Number(a.last_message_id || 0) > 0);
      const bHas = Boolean(b.has_messages || Number(b.last_message_id || 0) > 0);
      if (aHas !== bHas) return aHas ? -1 : 1;
      const ta = new Date(a.last_message_at || 0).getTime();
      const tb = new Date(b.last_message_at || 0).getTime();
      if (tb !== ta) return tb - ta;
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
  }

  function renderVerifiedCheckSvg(variant) {
    if (variant === 'header') {
      return '<span class="zy-ch-verified is-header" title="Official Verified Channel" aria-label="Verified"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8.5 12.3l2.3 2.3 4.8-5"/></svg></span>';
    }
    return '<span class="zy-ch-verified is-card" title="Official Verified Channel" aria-label="Verified"><svg viewBox="0 0 24 24" width="16" height="16" fill="none"><circle cx="12" cy="12" r="10" fill="#1d72f3"/><path d="M8.2 12.2l2.5 2.5 5.2-5.3" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  }

  function renderAvatarInner(avatarUrl, label, isGroup, isOnline, isChannelFlag, peerRole) {
    if (isGroup || isChannelFlag) {
      const iconHtml = isChannelFlag
        ? `<i class="fas fa-bullhorn"></i>`
        : `<i class="fas fa-users"></i>`;
      if (avatarUrl) {
        return `
          <span class="zy-chat-ava-fallback">${iconHtml}</span>
          <img class="zy-chat-ava-img" src="${esc(avatarUrl)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">
        `;
      }
      return iconHtml;
    }
    const imgHtml = avatarUrl
      ? `<img class="zy-chat-ava-img" src="${esc(avatarUrl)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`
      : '';
    const isAdminPeer = peerRole === 'owner' || peerRole === 'agent';
    const dotHtml = isOnline
      ? `<span class="zy-chat-dot-online ${isAdminPeer ? 'is-admin-live' : ''}" title="${isAdminPeer ? 'Admin Live Online' : 'Online'}"></span>`
      : '';
    return `
      <span class="zy-chat-ava-fallback">${esc(initials(label))}</span>
      ${imgHtml}
      ${dotHtml}
    `;
  }

  function colorForKey(key) {
    let h = 0;
    const s = String(key || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i);
    return SENDER_COLORS[Math.abs(h) % SENDER_COLORS.length];
  }

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function formatDayLabel(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (sameDay(d, now)) return 'Today';
    const yest = new Date(now.getTime() - 86400000);
    if (sameDay(d, yest)) return 'Yesterday';
    return d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatInboxTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
      return formatTime(iso);
    }
    const yest = new Date(now.getTime() - 86400000);
    if (d.getFullYear() === yest.getFullYear() && d.getMonth() === yest.getMonth() && d.getDate() === yest.getDate()) {
      return 'Yesterday';
    }
    return d.toLocaleDateString([], { day: '2-digit', month: 'short' });
  }

  function formatLastSeen(iso) {
    if (!iso) return 'Offline';
    return `Last seen ${formatInboxTime(iso)} ${formatTime(iso)}`.trim();
  }

  async function reqJson(url, opts = {}) {
    const res = await fetch(url, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.status = res.status;
      err.code = data.code || '';
      throw err;
    }
    return data;
  }

  function isClientPanelContext() {
    try {
      const role = String((state.me && state.me.role) || '').toLowerCase();
      if (role) return role === 'client';
      const p = String(window.location.pathname || '').toLowerCase();
      if (p.startsWith('/ints/client') || p.includes('/client')) return true;
      if (typeof window.AGENT_ID !== 'undefined' && window.AGENT_ID) return false;
      if (typeof window.CLIENT_ID !== 'undefined' && window.CLIENT_ID) return true;
      const raw = sessionStorage.getItem('admin_user');
      if (raw) {
        const u = JSON.parse(raw);
        return String((u && u.role) || '').toLowerCase() === 'client';
      }
    } catch (_) {}
    return false;
  }

  function isClientLiveChatDisabled() {
    if (!isClientPanelContext()) return false;
    return window.ZY_LIVE_CHAT_ENABLED === false;
  }

  function canShowFloatingChatBall() {
    if (window.__AUTH_BLOCKED__) return false;
    if (isClientPanelContext()) {
      return window.ZY_LIVE_CHAT_ENABLED === true;
    }
    return true;
  }

  function removeFloatingChatBallAndAlerts() {
    const fab = document.getElementById('zy-live-chat-fab');
    if (fab && fab.parentNode) fab.parentNode.removeChild(fab);
    const stack = document.getElementById('zy-chat-alert-stack');
    if (stack && stack.parentNode) stack.parentNode.removeChild(stack);
  }

  window.zySyncClientLiveChatUi = function (enabled) {
    const on = Boolean(enabled);
    window.ZY_LIVE_CHAT_ENABLED = on;
    if (!on) {
      removeFloatingChatBallAndAlerts();
    }
    document.querySelectorAll('.zy-mv-chat-btn').forEach(el => {
      el.style.display = on ? '' : 'none';
    });
    const nav = document.getElementById('nav-live-chat');
    if (nav) {
      nav.classList.toggle('zy-nav-hidden', !on);
      nav.hidden = !on;
      if (on) nav.style.removeProperty('display');
      else nav.style.setProperty('display', 'none', 'important');
    }
    if (!on && isClientPanelContext()) {
      const curPage = String(document.body?.dataset?.zyPage || sessionStorage.getItem('client_current_page') || '').toLowerCase();
      if (state.mounted || curPage === 'live-chat' || document.getElementById('zy-chat-shell')) {
        HumexLiveChat.unmount();
        try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
        if (typeof window.loadPage === 'function') window.loadPage('dashboard');
      }
    } else if (on && isClientPanelContext()) {
      ensureFloatingChatBall();
      syncSidebarBadge();
      fetchBootstrap(true);
    }
  };

  // ── Audio Chime (ONLY triggered for Admin/Authority messages) ──
  function unlockAudio() {
    if (state.audioUnlocked) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!state.audioCtx) state.audioCtx = new AC();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume().catch(() => {});
      state.audioUnlocked = true;
    } catch (_) {}
  }
  ['click', 'keydown', 'touchstart'].forEach(ev => {
    window.addEventListener(ev, unlockAudio, { once: true, passive: true });
  });

  function playAdminAlertChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!state.audioCtx) state.audioCtx = new AC();
      const ctx = state.audioCtx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      // Crisp two-note WhatsApp-inspired chime
      [
        { freq: 659.25, start: 0, dur: 0.14 },
        { freq: 880.0, start: 0.12, dur: 0.22 }
      ].forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(0.18, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      });
    } catch (_) {}
  }

  function showAdminAlertToast(ev) {
    if (isClientLiveChatDisabled()) return;
    let stack = document.getElementById('zy-chat-alert-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'zy-chat-alert-stack';
      stack.className = 'zy-chat-alert-stack';
      document.body.appendChild(stack);
    }
    const msg = ev.message || {};
    const isChannel = ev.conversation_type === 'agent_channel';
    const isGroup = ev.conversation_type === 'agent_group';
    const roleTag = msg.sender_role === 'owner' ? 'Owner' : 'Agent Admin';
    const heading = isChannel
      ? `Announcement · ${esc(ev.conversation_title || 'Channel')}`
      : (isGroup
          ? `${esc(ev.conversation_title || 'Group')} · ${esc(msg.sender_name || roleTag)}`
          : `${esc(msg.sender_name || roleTag)} · ${roleTag}`);
    const snippetText = msg.image
      ? (msg.body ? `📷 ${String(msg.body).slice(0, 100)}` : '📷 Photo')
      : String(msg.body || '').slice(0, 110);
    const snippet = esc(snippetText);

    const el = document.createElement('div');
    el.className = 'zy-chat-alert-toast';
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.innerHTML = `
      <div class="zy-chat-alert-ico"><i class="fas ${isChannel ? 'fa-bullhorn' : 'fa-comments'}"></i></div>
      <div class="zy-chat-alert-body">
        <div class="zy-chat-alert-title">${heading}</div>
        <div class="zy-chat-alert-text">${snippet}</div>
      </div>
      <button type="button" class="zy-chat-alert-close" aria-label="Dismiss">&times;</button>
    `;

    const dismiss = () => {
      el.classList.add('zy-chat-alert-out');
      setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 200);
    };

    el.querySelector('.zy-chat-alert-close').addEventListener('click', (e) => {
      e.stopPropagation();
      dismiss();
    });

    el.addEventListener('click', () => {
      dismiss();
      openConversationFromAnywhere(Number(ev.conversation_id));
    });

    stack.appendChild(el);
    setTimeout(dismiss, 6500);
  }

  function openConversationFromAnywhere(convId) {
    state.activeConvId = Number(convId);
    state.mobileShowThread = true;
    const targetConv = state.conversations.find(c => Number(c.id) === Number(convId));
    if (targetConv) {
      if (targetConv.type === 'agent_channel') state.dockTab = 'channel';
      else if (targetConv.type === 'agent_group') state.dockTab = 'groups';
      else state.dockTab = 'chat';
    }
    const isAlreadyOnChat = state.mounted && document.getElementById('zy-chat-shell');
    if (isAlreadyOnChat) {
      selectConversation(convId);
    } else if (window.innerWidth > 900) {
      openFloatingChat({ convId: Number(convId) });
    } else if (typeof window.loadPage === 'function') {
      window.loadPage('live-chat');
    }
  }

  function ensureFloatingChatWindow() {
    let win = document.getElementById('zy-lc-float-win');
    if (win) return win;
    win = document.createElement('aside');
    win.id = 'zy-lc-float-win';
    win.className = 'zy-lc-float-win';
    win.setAttribute('aria-label', 'Live Chat Floating Window');
    win.innerHTML = `<div class="zy-lc-float-mount" id="zy-lc-float-mount"></div>`;
    document.body.appendChild(win);
    return win;
  }

  function closeFloatingChat() {
    captureActiveComposerState();
    state.floatingOpen = false;
    state.isFloatingWin = false;
    state.mounted = false;
    state.emojiOpen = false;
    state.reactionPickerMsgId = null;
    state.seenModal = null;
    state.moreMenuOpen = false;
    renderSeenModalOverlay();
    const win = document.getElementById('zy-lc-float-win');
    if (win) win.classList.remove('is-open');
    try { document.body.classList.remove('zy-lc-float-open'); } catch (_) {}
    stopScheduleCountdownTick();
    stopMethodCardCountdownTick();
    syncSidebarBadge();
  }

  function expandFloatingToFullPage() {
    const keepConv = state.activeConvId;
    closeFloatingChat();
    if (keepConv) state.activeConvId = keepConv;
    if (typeof window.loadPage === 'function') {
      window.loadPage('live-chat');
    } else {
      window.location.href = '/ints/live-chat';
    }
  }

  async function openFloatingChat(opts = {}) {
    if (isClientLiveChatDisabled()) {
      window.zySyncClientLiveChatUi(false);
      return;
    }
    hydrateLcCache();
    const win = ensureFloatingChatWindow();
    win.classList.add('is-open');
    try { document.body.classList.add('zy-lc-float-open'); } catch (_) {}
    state.containerId = 'zy-lc-float-mount';
    state.isFloatingWin = true;
    state.floatingOpen = true;
    state.mounted = true;
    state.filterTab = 'all';

    // Pick initial tab/conversation synchronously from cache so window opens in 0ms!
    if (opts.convId && state.conversations.some(c => Number(c.id) === Number(opts.convId))) {
      const cObj = state.conversations.find(c => Number(c.id) === Number(opts.convId));
      state.activeConvId = cObj.id;
      state.dockTab = cObj.type === 'agent_channel' ? 'channel' : (cObj.type === 'agent_group' ? 'groups' : 'chat');
      state.mobileShowThread = true;
    } else if (!state.activeConvId || !state.conversations.some(c => Number(c.id) === Number(state.activeConvId))) {
      const roleLower = String((state.me && state.me.role) || '').toLowerCase();
      const grps = state.conversations.filter(c => c.type === 'agent_group');
      const dms = state.conversations.filter(c => c.type === 'agent_client' || c.type === 'owner_agent');
      if (roleLower === 'owner') {
        state.dockTab = 'groups';
        state.activeConvId = dms.length === 1 ? dms[0].id : null;
        state.mobileShowThread = Boolean(state.activeConvId);
      } else if (grps.length === 1) {
        state.dockTab = 'groups';
        state.activeConvId = grps[0].id;
        state.mobileShowThread = true;
      } else if (grps.length >= 2) {
        state.dockTab = 'groups';
        state.activeConvId = null;
        state.mobileShowThread = false;
      } else if (dms.length >= 1) {
        state.dockTab = 'chat';
        state.activeConvId = dms[0].id;
        state.mobileShowThread = roleLower === 'client';
      } else {
        state.dockTab = 'groups';
        state.mobileShowThread = false;
      }
    }

    renderWorkspace();
    if (state.activeConvId) {
      loadMessages(state.activeConvId, { silent: state.messagesByConv.has(Number(state.activeConvId)) });
    }
    // Silent background sync — never blocks opening!
    fetchBootstrap(true);
    connectWs();
  }

  // ── Sidebar Unread Badge Sync ──
  function recomputeUnread() {
    state.totalUnread = state.conversations.reduce((s, c) => s + Number(c.unread_count || 0), 0);
    syncSidebarBadge();
  }

  function ensureFloatingChatBall() {
    if (!canShowFloatingChatBall()) {
      removeFloatingChatBallAndAlerts();
      return null;
    }
    let btn = document.getElementById('zy-live-chat-fab');
    if (btn) return btn;
    if (!document.body) return null;

    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'zy-live-chat-fab';
    btn.className = 'zy-live-chat-fab';
    btn.setAttribute('aria-label', 'Open Live Chat');
    btn.setAttribute('title', 'Live Chat');
    btn.innerHTML = `
      <span class="zy-live-chat-fab-ring" aria-hidden="true"></span>
      <span class="zy-live-chat-fab-core" aria-hidden="true">
        <svg class="zy-live-chat-fab-wa-svg" viewBox="0 0 32 32" fill="currentColor" focusable="false" aria-hidden="true">
          <path d="M16.002 3.2c-7.058 0-12.8 5.742-12.8 12.8 0 2.256.592 4.458 1.716 6.398L3.1 28.8l6.582-1.726A12.74 12.74 0 0 0 16.002 28.8c7.058 0 12.8-5.742 12.8-12.8s-5.742-12.8-12.8-12.8zm0 23.434c-2.01 0-3.98-.54-5.702-1.564l-.408-.242-3.906 1.024 1.044-3.808-.266-.424a10.587 10.587 0 0 1-1.628-5.62c0-5.864 4.77-10.634 10.634-10.634 2.842 0 5.514 1.106 7.522 3.114a10.57 10.57 0 0 1 3.114 7.52c0 5.864-4.772 10.634-10.404 10.634zm5.834-7.962c-.32-.16-1.894-.934-2.188-1.042-.294-.106-.508-.16-.72.16-.214.32-.826 1.042-1.014 1.254-.186.214-.374.24-.694.08-.32-.16-1.352-.498-2.574-1.588-.952-.85-1.594-1.898-1.78-2.218-.188-.32-.02-.494.14-.654.144-.144.32-.374.48-.56.16-.186.214-.32.32-.534.106-.214.054-.4-.026-.56-.08-.16-.72-1.734-.988-2.374-.26-.624-.524-.54-.72-.55l-.614-.01c-.214 0-.56.08-.854.4-.294.32-1.12 1.094-1.12 2.668 0 1.574 1.146 3.094 1.306 3.308.16.214 2.256 3.446 5.466 4.832.764.33 1.36.526 1.824.674.766.244 1.464.21 2.016.126.614-.092 1.894-.774 2.16-1.522.268-.748.268-1.388.188-1.522-.08-.134-.294-.214-.614-.374z"/>
        </svg>
      </span>
      <span class="zy-live-chat-fab-tip" aria-hidden="true">Live Chat</span>
      <span class="zy-live-chat-fab-badge" id="zy-live-chat-fab-badge" style="display:none;">0</span>
    `;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // On PC (> 900px), open sleek floating half-screen window so the Panel keeps running live alongside!
      if (window.innerWidth > 900) {
        if (state.floatingOpen && state.isFloatingWin) {
          closeFloatingChat();
        } else {
          openFloatingChat();
        }
        return;
      }
      if (typeof window.loadPage === 'function') {
        window.loadPage('live-chat');
      } else {
        window.location.href = '/ints/live-chat';
      }
    });
    document.body.appendChild(btn);
    return btn;
  }

  function syncSidebarBadge() {
    const count = Number(state.totalUnread || 0);
    const label = count > 99 ? '99+' : String(count);

    // Sync floating Live Chat ball unread badge (Owner, Agent, Client)
    const fab = ensureFloatingChatBall();
    const fabBadge = fab ? fab.querySelector('#zy-live-chat-fab-badge') : document.getElementById('zy-live-chat-fab-badge');
    if (fabBadge) {
      if (count > 0) {
        fabBadge.textContent = label;
        fabBadge.style.display = 'inline-flex';
      } else {
        fabBadge.textContent = '0';
        fabBadge.style.display = 'none';
      }
    }
    if (fab) {
      fab.classList.toggle('has-unread', count > 0);
    }

    // Keep sidebar badge helper safe if any custom view still mounts #nav-live-chat
    const nav = document.getElementById('nav-live-chat');
    if (!nav) return;
    let badge = nav.querySelector('.zy-chat-nav-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'zy-chat-nav-badge';
      const caret = nav.querySelector('.zy-caret');
      if (caret) nav.insertBefore(badge, caret);
      else nav.appendChild(badge);
    }
    if (count > 0) {
      badge.textContent = label;
      badge.style.display = 'inline-flex';
    } else {
      badge.textContent = '0';
      badge.style.display = 'none';
    }
  }

  // ── Bootstrap & Data Synchronization ──
  async function fetchBootstrap(silent = true) {
    if (isClientLiveChatDisabled()) {
      window.zySyncClientLiveChatUi(false);
      return;
    }
    try {
      const data = await reqJson('/api/chat/bootstrap');
      const prevMv = state.me ? Boolean(state.me.method_vault_access) : null;
      const prevActiveConv = getActiveConv();
      const prevCanSend = prevActiveConv ? Boolean(prevActiveConv.can_send) : null;
      const prevNightClosed = prevActiveConv ? Boolean(prevActiveConv.schedule_state && prevActiveConv.schedule_state.is_closed) : null;

      state.me = data.me || state.me;
      if (state.me && state.me.role === 'agent' && typeof state.me.client_live_chat_enabled === 'boolean') {
        window.ZY_AGENT_CLIENT_LIVE_CHAT_ENABLED = state.me.client_live_chat_enabled;
        if (typeof window.zySyncAgentClientLiveChatUi === 'function') {
          window.zySyncAgentClientLiveChatUi(state.me.client_live_chat_enabled);
        }
      }
      if (state.me && state.me.role === 'client' && typeof state.me.live_chat_enabled === 'boolean') {
        window.ZY_LIVE_CHAT_ENABLED = state.me.live_chat_enabled;
        if (!state.me.live_chat_enabled) {
          window.zySyncClientLiveChatUi(false);
          return;
        }
      } else if (isClientPanelContext()) {
        window.ZY_LIVE_CHAT_ENABLED = true;
      }
      loadDraftsFromStorage();
      syncMethodVaultAccessFromMe(state.me);

      state.contacts = Array.isArray(data.contacts) ? data.contacts : [];
      state.conversations = Array.isArray(data.conversations) ? data.conversations : [];
      let activeRemoved = false;
      if (state.activeConvId && !state.conversations.some(c => Number(c.id) === Number(state.activeConvId))) {
        state.activeConvId = null;
        state.drawerOpen = false;
        activeRemoved = true;
      }
      recomputeUnread();
      state.bootstrapLoaded = true;
      schedulePersistLcCache();
      prefetchTopThreads();
      if (state.mounted) {
        const shellMounted = Boolean(document.getElementById('zy-chat-shell'));
        const nextActiveConv = getActiveConv();
        const nextCanSend = nextActiveConv ? Boolean(nextActiveConv.can_send) : null;
        const nextNightClosed = nextActiveConv ? Boolean(nextActiveConv.schedule_state && nextActiveConv.schedule_state.is_closed) : null;
        const nextMv = state.me ? Boolean(state.me.method_vault_access) : null;
        const threadNeedsRebuild = activeRemoved || prevCanSend !== nextCanSend || prevNightClosed !== nextNightClosed || prevMv !== nextMv;
        if (state.isFloatingWin && !state.activeConvId && state.dockTab === 'groups') {
          const grps = state.conversations.filter(c => c.type === 'agent_group');
          const dms = state.conversations.filter(c => c.type === 'agent_client' || c.type === 'owner_agent');
          if (grps.length === 1) {
            state.activeConvId = grps[0].id;
            state.mobileShowThread = true;
            renderWorkspace();
            loadMessages(grps[0].id, { silent: state.messagesByConv.has(Number(grps[0].id)) });
            return;
          } else if (grps.length === 0 && state.me && state.me.role === 'client' && dms.length >= 1) {
            state.dockTab = 'chat';
            state.activeConvId = dms[0].id;
            state.mobileShowThread = true;
            renderWorkspace();
            loadMessages(dms[0].id, { silent: state.messagesByConv.has(Number(dms[0].id)) });
            return;
          }
        }

        // Avoid tearing down the whole workspace & wiping the user's typed message on silent WS reconnects / background syncs
        if (silent && shellMounted && !state.createModalOpen) {
          renderInboxList();
          updateConnectionStatus();
          if (threadNeedsRebuild) {
            renderThreadArea(false);
          } else {
            updateThreadHeaderSubtitle();
          }
        } else {
          renderWorkspace();
        }
      }
    } catch (err) {
      if ((err && (err.status === 403 || err.code === 'LIVE_CHAT_DISABLED')) && isClientPanelContext()) {
        window.zySyncClientLiveChatUi(false);
        return;
      }
      if (!silent && typeof toast === 'function') toast(err.message || 'Failed to load Live Chat', 'error');
    }
  }

  // ── Real-Time WebSocket Connection (Shared Multiplexed Hub) ──
  let _chatSharedWsBound = false;
  function connectWs() {
    if (window.__AUTH_BLOCKED__) return;
    if (window.ZySharedWs && typeof window.ZySharedWs.subscribe === 'function') {
      if (!_chatSharedWsBound) {
        _chatSharedWsBound = true;
        window.ZySharedWs.onStatus((isUp, wasReconnect) => {
          state.wsConnected = Boolean(isUp);
          updateConnectionStatus();
          if (isUp && wasReconnect) {
            fetchBootstrap(true).then(() => {
              if (state.mounted && state.activeConvId) loadMessages(state.activeConvId, { silent: true });
            });
          }
        });
        window.ZySharedWs.subscribe((data) => {
          if (!data || !data.type || !String(data.type).startsWith('chat:')) return;
          handleWsEvent(data);
        });
      }
      state.wsConnected = window.ZySharedWs.isConnected();
      updateConnectionStatus();
      window.ZySharedWs.connect();
      return;
    }
    if (state.ws && (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING)) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    try {
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      state.ws = ws;

      ws.onopen = () => {
        const wasReconnect = state.wsAttempts > 0;
        state.wsConnected = true;
        state.wsAttempts = 0;
        updateConnectionStatus();
        if (wasReconnect) {
          fetchBootstrap(true).then(() => {
            if (state.mounted && state.activeConvId) loadMessages(state.activeConvId, { silent: true });
          });
        }
      };

      ws.onmessage = (ev) => {
        let data;
        try { data = JSON.parse(ev.data); } catch (_) { return; }
        if (!data || !data.type || !String(data.type).startsWith('chat:')) return;
        handleWsEvent(data);
      };

      ws.onclose = () => {
        state.wsConnected = false;
        state.ws = null;
        updateConnectionStatus();
        const delay = Math.min(15000, 1200 * Math.pow(1.6, Math.min(state.wsAttempts++, 6)));
        clearTimeout(state.wsReconnectTimer);
        state.wsReconnectTimer = setTimeout(connectWs, delay);
      };

      ws.onerror = () => { try { ws.close(); } catch (_) {} };
    } catch (_) {}
  }

  function sendWsFrame(obj) {
    if (window.ZySharedWs && typeof window.ZySharedWs.send === 'function') {
      window.ZySharedWs.send(obj);
      return;
    }
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      try { state.ws.send(JSON.stringify(obj)); } catch (_) {}
    }
  }

  function updateConnectionStatus() {
    const el = document.getElementById('zy-chat-conn-status');
    if (!el) return;
    if (state.wsConnected) {
      el.textContent = 'Live';
      el.className = 'zy-chat-conn is-live';
    } else {
      const everUp = Boolean(window.ZySharedWs && typeof window.ZySharedWs.everConnected === 'function' && window.ZySharedWs.everConnected());
      el.textContent = everUp ? 'Reconnecting...' : 'Connecting...';
      el.className = 'zy-chat-conn is-warn';
    }
  }

  function handleWsEvent(ev) {
    if (isClientLiveChatDisabled()) return;
    if (ev.type === 'chat:message' && ev.message) {
      const msg = ev.message;
      const convId = Number(ev.conversation_id);
      const isSelf = state.me && msg.sender_key === state.me.key;
      const isViewingThis = state.mounted && document.getElementById('zy-chat-shell') &&
        Number(state.activeConvId) === convId && !document.hidden;

      // Clear typing state for sender
      const tMap = state.typingByConv.get(convId);
      if (tMap && tMap.has(msg.sender_key)) {
        clearTimeout(tMap.get(msg.sender_key).timer);
        tMap.delete(msg.sender_key);
      }

      // Append idempotently if thread messages are loaded
      if (state.messagesByConv.has(convId)) {
        const arr = state.messagesByConv.get(convId);
        // Replace optimistic pending message if any or deduplicate by id
        const existingIdx = arr.findIndex(m => Number(m.id) === Number(msg.id));
        if (existingIdx === -1) {
          const optIdx = isSelf
            ? arr.findIndex(m => m._optimistic && (
                (ev.client_temp_id && m._clientTempId && m._clientTempId === ev.client_temp_id) ||
                (!m._isMedia && !msg.image && m.body === msg.body)
              ))
            : -1;
          if (optIdx !== -1) {
            const oldPreview = arr[optIdx]._localPreviewUrl;
            arr[optIdx] = msg;
            if (oldPreview && msg.image && msg.image.url) {
              preloadAndRevoke(msg.image.url, oldPreview);
            }
          } else {
            arr.push(msg);
          }
        }
      }

      const conv = state.conversations.find(c => Number(c.id) === convId);
      if (!conv) {
        // Brand new conversation initiated by someone else — re-bootstrap cleanly
        fetchBootstrap(true);
      } else {
        conv.has_messages = true;
        conv.last_message_id = Number(msg.id);
        conv.last_message_preview = msg.image
          ? (msg.body ? `📷 ${String(msg.body)}`.slice(0, 120) : '📷 Photo')
          : String(msg.body || '').slice(0, 120);
        conv.last_message_sender_key = msg.sender_key;
        conv.last_message_sender_name = msg.sender_name;
        conv.last_message_at = msg.created_at;
        if (!conv.read_cursors) conv.read_cursors = {};
        conv.read_cursors[msg.sender_key] = Number(msg.id);

        if (!isSelf) {
          if (isViewingThis) {
            conv.unread_count = 0;
            conv.read_cursors[state.me.key] = Number(msg.id);
            sendWsFrame({ type: 'chat:read', conversation_id: convId, last_read_id: Number(msg.id) });
          } else {
            conv.unread_count = Number(conv.unread_count || 0) + 1;
          }
        }
        sortConversations();
        recomputeUnread();
      }

      // Tiered Sound & Alert Rule:
      // - Silent sidebar badge by default
      // - Sound + Live Alert popup ONLY when Admin/Authority sends message (Owner->Agent, Agent->Client/Group)
      if (!isSelf && ev.alert_priority === 'admin_alert' && !isViewingThis) {
        playAdminAlertChime();
        showAdminAlertToast(ev);
      }

      if (state.mounted) {
        renderInboxList();
        if (Number(state.activeConvId) === convId) {
          renderMessagesPane(true);
        }
      }
      return;
    }

    if (ev.type === 'chat:read') {
      const convId = Number(ev.conversation_id);
      const conv = state.conversations.find(c => Number(c.id) === convId);
      if (conv) {
        if (!conv.read_cursors) conv.read_cursors = {};
        conv.read_cursors[ev.actor_key] = Math.max(Number(conv.read_cursors[ev.actor_key] || 0), Number(ev.last_read_id || 0));
        if (state.me && ev.actor_key === state.me.key) {
          conv.unread_count = 0;
          recomputeUnread();
          if (state.mounted) renderInboxList();
        }
        if (state.mounted && Number(state.activeConvId) === convId) {
          const feed = document.getElementById('zy-chat-feed');
          const prevScroll = feed ? feed.scrollTop : null;
          renderMessagesPane(false);
          if (feed && prevScroll != null) feed.scrollTop = prevScroll;
        }
        if (state.seenModal && Number(state.seenModal.convId) === convId && !state.seenModal.loading) {
          refreshSeenModalData(convId, state.seenModal.msgId);
        }
      }
      return;
    }

    if (ev.type === 'chat:reaction') {
      const convId = Number(ev.conversation_id);
      const msgId = Number(ev.message_id);
      const arr = state.messagesByConv.get(convId);
      if (arr) {
        const target = arr.find(m => Number(m.id) === msgId);
        if (target) {
          target.reactions_summary = Array.isArray(ev.reactions_summary) ? ev.reactions_summary : [];
        }
      }
      if (state.mounted && Number(state.activeConvId) === convId) {
        const feed = document.getElementById('zy-chat-feed');
        const prevScroll = feed ? feed.scrollTop : null;
        renderMessagesPane(false);
        if (feed && prevScroll != null) feed.scrollTop = prevScroll;
      }
      if (state.seenModal && Number(state.seenModal.convId) === convId && Number(state.seenModal.msgId) === msgId) {
        refreshSeenModalData(convId, msgId);
      }
      return;
    }

    if (ev.type === 'chat:typing') {
      const convId = Number(ev.conversation_id);
      if (!state.typingByConv.has(convId)) state.typingByConv.set(convId, new Map());
      const map = state.typingByConv.get(convId);
      if (map.has(ev.actor_key)) clearTimeout(map.get(ev.actor_key).timer);
      if (ev.is_typing) {
        const timer = setTimeout(() => {
          map.delete(ev.actor_key);
          if (state.mounted) {
            renderInboxList();
            if (Number(state.activeConvId) === convId) updateThreadHeaderSubtitle();
          }
        }, 3500);
        map.set(ev.actor_key, { name: ev.sender_name || 'Someone', timer });
      } else {
        map.delete(ev.actor_key);
      }
      if (state.mounted) {
        renderInboxList();
        if (Number(state.activeConvId) === convId) updateThreadHeaderSubtitle();
      }
      return;
    }

    if (ev.type === 'chat:avatar_updated') {
      const newUrl = String(ev.avatar_url || '');
      if (state.me && state.me.key === ev.actor_key) {
        state.me.avatar_url = newUrl;
      }
      state.contacts.forEach(c => {
        if (c.key === ev.actor_key) c.avatar_url = newUrl;
      });
      state.conversations.forEach(conv => {
        if (conv.peer && conv.peer.key === ev.actor_key) {
          conv.peer.avatar_url = newUrl;
        }
        if (Array.isArray(conv.members)) {
          conv.members.forEach(m => {
            if (m.key === ev.actor_key) m.avatar_url = newUrl;
          });
        }
      });
      if (state.mounted) {
        renderInboxList();
        renderThreadArea(false);
      }
      return;
    }

    if (ev.type === 'chat:presence') {
      state.contacts.forEach(c => {
        if (c.key === ev.actor_key) {
          c.online = Boolean(ev.online);
          if (ev.last_seen) c.last_seen = ev.last_seen;
        }
      });
      state.conversations.forEach(conv => {
        if (conv.peer && conv.peer.key === ev.actor_key) {
          conv.peer.online = Boolean(ev.online);
          if (ev.last_seen) conv.peer.last_seen = ev.last_seen;
        }
        if (Array.isArray(conv.members)) {
          conv.members.forEach(m => {
            if (m.key === ev.actor_key) {
              m.online = Boolean(ev.online);
              if (ev.last_seen) m.last_seen = ev.last_seen;
            }
          });
        }
      });
      if (state.mounted) {
        renderInboxList();
        updateThreadHeaderSubtitle();
      }
      return;
    }

    if (ev.type === 'chat:card_updated') {
      const convId = Number(ev.conversation_id);
      const msgId = Number(ev.message_id);
      const arr = state.messagesByConv.get(convId);
      if (arr && ev.card_meta) {
        const idx = arr.findIndex(m => Number(m.id) === msgId);
        if (idx !== -1) {
          arr[idx] = ev.message ? { ...arr[idx], ...ev.message } : { ...arr[idx], card_meta: ev.card_meta };
        }
      }
      const conv = state.conversations.find(c => Number(c.id) === convId);
      if (conv) {
        const loaded = state.messagesByConv.get(convId);
        if (loaded) {
          conv.pending_request_count = loaded.filter(m => m && !m.deleted && m.card_meta && m.card_meta.status === 'pending').length;
        } else {
          fetchBootstrap(true);
        }
      }
      if (state.mounted) {
        renderInboxList();
        syncDockBadges();
        if (Number(state.activeConvId) === convId) {
          const feed = document.getElementById('zy-chat-feed');
          const prevScroll = feed ? feed.scrollTop : null;
          renderMessagesPane(false);
          if (feed && prevScroll != null) feed.scrollTop = prevScroll;
          renderPendingRequestsBanner();
        }
      }
      return;
    }

    if (ev.type === 'chat:message_deleted') {
      const convId = Number(ev.conversation_id);
      const msgId = Number(ev.message_id);
      const silentOrHidden = Boolean(ev.hidden_for_self || ev.silent_removed);
      const arr = state.messagesByConv.get(convId);
      if (arr) {
        const idx = arr.findIndex(m => Number(m.id) === msgId);
        if (idx !== -1) {
          if (silentOrHidden) {
            arr.splice(idx, 1);
            state.selectedMsgIds.delete(msgId);
            if (Number(state.reactionPickerMsgId) === msgId) state.reactionPickerMsgId = null;
          } else {
            const target = arr[idx];
            target.deleted = true;
            target.body = 'This message was deleted';
            target.image = null;
            target.reply_to = null;
            target.reactions_summary = [];
            if (ev.can_preview_deleted) {
              target.can_preview_deleted = true;
              target.deleted_preview_body = typeof ev.deleted_preview_body === 'string' ? ev.deleted_preview_body : '';
              target.deleted_preview_image = ev.deleted_preview_image || null;
              if (ev.deleted_by_role) target.deleted_by_role = ev.deleted_by_role;
              if (ev.deleted_at) target.deleted_at = ev.deleted_at;
            }
          }
        }
      }
      const conv = state.conversations.find(c => Number(c.id) === convId);
      if (conv) {
        if (Number(conv.pinned_message_id) === msgId) {
          conv.pinned_message_id = null;
          conv.pinned_message = null;
        }
        if (silentOrHidden && ev.last_message_preview !== undefined) {
          conv.last_message_id = Number(ev.last_message_id || 0);
          conv.last_message_preview = String(ev.last_message_preview || '');
        } else if (Number(conv.last_message_id) === msgId) {
          if (silentOrHidden && arr) {
            const latest = arr.length ? arr[arr.length - 1] : null;
            conv.last_message_id = latest ? Number(latest.id) : 0;
            conv.last_message_preview = latest
              ? (latest.deleted ? 'This message was deleted' : (latest.image ? (latest.body ? `📷 ${String(latest.body)}`.slice(0, 120) : '📷 Photo') : String(latest.body || '').slice(0, 120)))
              : '';
          } else {
            conv.last_message_preview = 'This message was deleted';
          }
        }
      }
      if (state.mounted) {
        renderInboxList();
        if (Number(state.activeConvId) === convId) renderThreadArea();
      }
      return;
    }

    if (ev.type === 'chat:history_cleared') {
      const convId = Number(ev.conversation_id);
      if (convId > 0) {
        state.messagesByConv.set(convId, []);
        state.selectedMsgIds.clear();
        if (Number(state.activeConvId) === convId) {
          state.selectMode = false;
          state.reactionPickerMsgId = null;
        }
        state.expandedDeletedIds.clear();
        const conv = state.conversations.find(c => Number(c.id) === convId);
        if (conv) {
          conv.pinned_message_id = null;
          conv.pinned_message = null;
          conv.last_message_id = Number(ev.last_message_id || 0);
          conv.last_message_preview = String(ev.last_message_preview || '');
          conv.has_messages = Boolean(conv.last_message_id);
          conv.unread_count = 0;
        }
        recomputeUnread();
        if (state.mounted) {
          renderInboxList();
          if (Number(state.activeConvId) === convId) renderThreadArea(false);
        }
      }
      return;
    }

    if (ev.type === 'chat:group_created' || ev.type === 'chat:group_updated') {
      fetchBootstrap(true);
      return;
    }

    if (ev.type === 'chat:method_vault_access') {
      const allowed = Boolean(ev.method_vault_access);
      if (state.me) {
        state.me.method_vault_access = allowed;
        syncMethodVaultAccessFromMe(state.me);
      } else {
        window.ZY_METHOD_VAULT_ACCESS = allowed;
      }
      if (state.mounted && state.activeConvId) {
        renderThreadArea(false);
        loadMessages(state.activeConvId, { silent: true });
      }
      return;
    }

    if (ev.type === 'chat:group_removed') {
      const convId = Number(ev.conversation_id);
      state.conversations = state.conversations.filter(c => Number(c.id) !== convId);
      state.messagesByConv.delete(convId);
      if (Number(state.activeConvId) === convId) {
        state.activeConvId = null;
        state.drawerOpen = false;
        state.mobileShowThread = false;
      }
      recomputeUnread();
      if (state.mounted) renderWorkspace();
    }
  }

  window.zySyncChatMethodVaultAccess = function(allowed) {
    const flag = Boolean(allowed);
    if (state.me) {
      state.me.method_vault_access = flag;
      syncMethodVaultAccessFromMe(state.me);
    } else {
      window.ZY_METHOD_VAULT_ACCESS = flag;
    }
    if (state.mounted && state.activeConvId) {
      renderThreadArea(false);
      loadMessages(state.activeConvId, { silent: true });
    }
  };

  // ── Thread Operations ──
  async function loadMessages(convId, opts = {}) {
    convId = Number(convId);
    const hasCached = state.messagesByConv.has(convId);
    if (!opts.silent && !hasCached) {
      state.loadingThread = true;
      renderThreadArea();
    }
    try {
      const data = await reqJson(`/api/chat/conversations/${convId}/messages?limit=120`);
      state.messagesByConv.set(convId, Array.isArray(data.messages) ? data.messages : []);
      state.hasMoreByConv.set(convId, Boolean(data.has_more));
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === convId);
        if (idx !== -1) state.conversations[idx] = data.conversation;
        else state.conversations.unshift(data.conversation);
        recomputeUnread();
      }
      schedulePersistLcCache();
    } catch (err) {
      if (!opts.silent && !opts.backgroundPrefetch && typeof toast === 'function') toast(err.message || 'Could not load messages', 'error');
    } finally {
      if (!opts.backgroundPrefetch) state.loadingThread = false;
      if (state.mounted && !opts.backgroundPrefetch) {
        renderInboxList();
        const feedAlreadyMounted = Boolean(document.getElementById('zy-chat-feed') && Number(state.activeConvId) === convId);
        if ((opts.silent || hasCached) && feedAlreadyMounted) {
          const feed = document.getElementById('zy-chat-feed');
          const nearBottom = !feed || (feed.scrollHeight - feed.scrollTop - feed.clientHeight) < 120;
          renderMessagesPane(nearBottom);
          updateThreadHeaderSubtitle();
        } else if (Number(state.activeConvId) === convId) {
          renderThreadArea(true);
        }
      }
    }
  }

  function syncChatUrlId(convId, pushEntry = false) {
    if (state.isFloatingWin) return;
    try {
      const u = new URL(window.location.href);
      const prevSearch = u.search;
      const cid = Number(convId);
      if (Number.isInteger(cid) && cid > 0) {
        u.searchParams.set('chat', String(cid));
      } else {
        u.searchParams.delete('chat');
      }
      const nextUrl = u.pathname + u.search;
      const baseState = Object.assign({}, history.state || {}, {
        page: 'live-chat',
        zySpa: true,
        chatId: (Number.isInteger(cid) && cid > 0) ? cid : null
      });
      if (pushEntry && u.search !== prevSearch) {
        history.pushState(baseState, '', nextUrl);
      } else {
        history.replaceState(baseState, '', nextUrl);
      }
    } catch (_) {}
  }

  function closeProfileChatInternal(updateUrl = true) {
    captureActiveComposerState();
    state.activeConvId = null;
    state.mobileShowThread = false;
    state.drawerOpen = false;
    state.confirmDeleteGroup = false;
    state.selectMode = false;
    state.selectedMsgIds.clear();
    state.emojiOpen = false;
    state.reactionPickerMsgId = null;
    state.reactEmojiExpanded = false;
    state.seenModal = null;
    state.replyTo = null;
    clearPendingImages();
    if (updateUrl) syncChatUrlId(null, false);
    if (state.mounted) renderWorkspace();
  }

  function closeProfileChat() {
    const roleLower = String((state.me && state.me.role) || '').toLowerCase();
    const isFullDesktopSplit = window.innerWidth > 900 && !state.isFloatingWin;
    if (roleLower === 'client') {
      if (state.dockTab === 'groups') {
        const grps = state.conversations.filter(c => c.type === 'agent_group');
        if (grps.length > 1 && !isFullDesktopSplit) {
          closeProfileChatInternal(true);
          return;
        }
      } else if (state.dockTab === 'channel') {
        const chs = state.conversations.filter(c => c.type === 'agent_channel');
        if (chs.length > 1 && !isFullDesktopSplit) {
          closeProfileChatInternal(true);
          return;
        }
      }
      exitLiveChatToPanel();
      return;
    }
    if (isFullDesktopSplit) {
      exitLiveChatToPanel();
      return;
    }
    if (state.dockTab === 'channel') {
      const chs = state.conversations.filter(c => c.type === 'agent_channel');
      if (chs.length <= 1) {
        exitLiveChatToPanel();
        return;
      }
      closeProfileChatInternal(true);
      return;
    }
    if (state.dockTab === 'groups') {
      const grps = state.conversations.filter(c => c.type === (roleLower === 'owner' ? 'owner_agent' : 'agent_group'));
      if (grps.length <= 1) {
        exitLiveChatToPanel();
        return;
      }
      closeProfileChatInternal(true);
      return;
    }
    if (state.dockTab === 'chat') {
      const dms = state.conversations.filter(c => c.type === 'agent_client' || c.type === 'owner_agent');
      if (dms.length <= 1) {
        exitLiveChatToPanel();
        return;
      }
      closeProfileChatInternal(true);
      return;
    }
    exitLiveChatToPanel();
  }

  function exitLiveChatToPanel() {
    if (state.isFloatingWin) {
      closeFloatingChat();
      return;
    }
    captureActiveComposerState();
    syncChatUrlId(null, false);
    try { document.body.classList.remove('zy-is-live-chat'); } catch (_) {}
    if (typeof window.loadPage === 'function') {
      window.loadPage('dashboard');
    }
  }

  async function selectConversation(convId, opts = {}) {
    captureActiveComposerState();
    const prevConvId = Number(state.activeConvId || 0);
    state.activeConvId = Number(convId);
    clearPendingImages();
    state.replyTo = null;
    state.emojiOpen = false;
    state.reactionPickerMsgId = null;
    state.seenModal = null;
    state.drawerOpen = false;
    state.confirmDeleteGroup = false;
    state.selectMode = false;
    state.selectedMsgIds.clear();
    state.expandedDeletedIds.clear();
    state.mobileShowThread = true;
    const shouldPush = !opts.fromHistory && !opts.replaceHistory && prevConvId !== Number(convId);
    syncChatUrlId(state.activeConvId, shouldPush);
    const conv = state.conversations.find(c => Number(c.id) === Number(convId));
    if (conv && conv.unread_count > 0) {
      conv.unread_count = 0;
      recomputeUnread();
    }
    renderWorkspace();
    const hasCachedMsgs = state.messagesByConv.has(Number(convId));
    await loadMessages(convId, { silent: hasCachedMsgs });
    const inp = document.getElementById('zy-chat-input');
    if (inp && !opts.skipFocus) inp.focus();
  }

  async function openDirectWithContact(targetKey) {
    // Check if conversation already exists
    const existing = state.conversations.find(c =>
      (c.type === 'owner_agent' || c.type === 'agent_client') &&
      c.peer && c.peer.key === targetKey
    );
    if (existing) {
      return selectConversation(existing.id);
    }
    try {
      const data = await reqJson('/api/chat/direct', {
        method: 'POST',
        body: JSON.stringify({ target_key: targetKey })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(data.conversation.id));
        if (idx === -1) state.conversations.push(data.conversation);
        else state.conversations[idx] = data.conversation;
        sortConversations();
        recomputeUnread();
        await selectConversation(data.conversation.id);
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Cannot start chat', 'error');
    }
  }

  function formatByteSize(bytes) {
    const n = Number(bytes || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function preloadAndRevoke(finalUrl, blobUrl) {
    if (!blobUrl) return;
    try {
      const pre = new Image();
      pre.onload = pre.onerror = () => {
        setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (_) {} }, 1500);
      };
      pre.src = finalUrl;
    } catch (_) {
      try { URL.revokeObjectURL(blobUrl); } catch (__) {}
    }
  }

  function clearPendingImages() {
    if (Array.isArray(state.pendingImages)) {
      state.pendingImages.forEach(item => {
        if (item && item.previewUrl && !item._sent) {
          try { URL.revokeObjectURL(item.previewUrl); } catch (_) {}
        }
      });
    }
    state.pendingImages = [];
  }

  // Fast WhatsApp-style client-side image compression (WebP/JPEG max 1440px, ~60-180KB typical)
  async function compressImageFast(file) {
    const MAX_DIM = 1440;
    const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
    if (isGif && file.size <= 4 * 1024 * 1024) {
      return { blob: file, ext: 'gif', width: 0, height: 0, size: file.size };
    }

    let bmp = null;
    let imgEl = null;
    let origW = 0;
    let origH = 0;

    try {
      if (typeof createImageBitmap === 'function') {
        bmp = await createImageBitmap(file);
        origW = bmp.width;
        origH = bmp.height;
      } else {
        imgEl = await new Promise((resolve, reject) => {
          const im = new Image();
          const u = URL.createObjectURL(file);
          im.onload = () => { URL.revokeObjectURL(u); resolve(im); };
          im.onerror = () => { URL.revokeObjectURL(u); reject(new Error('Invalid image')); };
          im.src = u;
        });
        origW = imgEl.naturalWidth || imgEl.width;
        origH = imgEl.naturalHeight || imgEl.height;
      }
    } catch (_) {
      return { blob: file, ext: 'jpg', width: 0, height: 0, size: file.size };
    }

    // Already tiny and within max dimensions -> upload directly with zero delay
    if (file.size <= 120 * 1024 && origW <= MAX_DIM && origH <= MAX_DIM &&
        /^image\/(jpeg|png|webp)$/i.test(file.type || '')) {
      if (bmp && typeof bmp.close === 'function') bmp.close();
      const ext = file.type === 'image/png' ? 'png' : (file.type === 'image/webp' ? 'webp' : 'jpg');
      return { blob: file, ext, width: origW, height: origH, size: file.size };
    }

    const scale = Math.min(1, MAX_DIM / Math.max(origW || 1, origH || 1));
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp || imgEl, 0, 0, targetW, targetH);
    if (bmp && typeof bmp.close === 'function') bmp.close();

    const encode = (mime, quality) => new Promise(resolve => {
      try {
        canvas.toBlob(b => resolve(b), mime, quality);
      } catch (_) {
        resolve(null);
      }
    });

    // Prefer WebP for blazing fast upload speed; fallback to JPEG if browser lacks WebP encoder
    let outBlob = await encode('image/webp', 0.82);
    let outExt = 'webp';
    if (!outBlob || outBlob.type !== 'image/webp') {
      outBlob = await encode('image/jpeg', 0.82);
      outExt = 'jpg';
    }
    if (!outBlob || (outBlob.size > file.size && origW <= MAX_DIM && origH <= MAX_DIM)) {
      const origExt = file.type === 'image/png' ? 'png' : (file.type === 'image/webp' ? 'webp' : 'jpg');
      return { blob: file, ext: origExt, width: origW, height: origH, size: file.size };
    }
    return { blob: outBlob, ext: outExt, width: targetW, height: targetH, size: outBlob.size };
  }

  function queueImagesForPreview(fileList) {
    const conv = getActiveConv();
    if (!conv || !conv.can_send) return;
    const files = Array.from(fileList || []).filter(f => f && /^image\/(jpeg|jpg|png|webp|gif)$/i.test(f.type || ''));
    if (!files.length) {
      if (typeof toast === 'function') toast('Only JPG, PNG, WebP or GIF images are supported.', 'warning');
      return;
    }
    const maxSlots = Math.max(0, 5 - state.pendingImages.length);
    if (maxSlots <= 0) {
      if (typeof toast === 'function') toast('Maximum 5 photos can be queued at once.', 'warning');
      return;
    }

    const picked = files.slice(0, maxSlots);
    picked.forEach(file => {
      if (file.size > 20 * 1024 * 1024) {
        if (typeof toast === 'function') toast(`${file.name} is too large (max 20 MB).`, 'warning');
        return;
      }
      const item = {
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        blob: null,
        ext: 'webp',
        previewUrl: URL.createObjectURL(file),
        width: 0,
        height: 0,
        size: file.size,
        compressing: true,
        promise: null
      };
      item.promise = compressImageFast(file).then(res => {
        item.blob = res.blob;
        item.ext = res.ext;
        item.width = res.width;
        item.height = res.height;
        item.size = res.size;
        item.compressing = false;
        renderMediaStrip();
        return item;
      }).catch(() => {
        item.blob = file;
        item.compressing = false;
        renderMediaStrip();
        return item;
      });
      state.pendingImages.push(item);
    });

    state.emojiOpen = false;
    renderEmojiPopover();
    renderMediaStrip();
    const inp = document.getElementById('zy-chat-input');
    if (inp) inp.focus();
  }

  function renderMediaStrip() {
    const el = document.getElementById('zy-chat-media-strip');
    const inp = document.getElementById('zy-chat-input');
    const sendBtn = document.getElementById('zy-chat-send');
    if (inp) {
      inp.placeholder = state.pendingImages.length ? 'Add a caption...' : 'Message';
    }
    if (sendBtn) {
      sendBtn.classList.toggle('has-text', Boolean((inp && (inp.value || '').trim()) || state.pendingImages.length));
    }
    if (!el) return;
    if (!state.pendingImages.length) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.style.display = 'flex';
    el.innerHTML = `
      <div class="zy-chat-media-thumbs">
        ${state.pendingImages.map(item => `
          <div class="zy-chat-media-thumb-card" data-pimg="${esc(item.id)}">
            <img src="${item.previewUrl}" alt="Preview">
            <button type="button" class="zy-chat-media-remove" data-rm-pimg="${esc(item.id)}" title="Remove"><i class="fas fa-times"></i></button>
            <span class="zy-chat-media-size">${item.compressing ? '<i class="fas fa-spinner fa-spin"></i>' : esc(formatByteSize(item.size))}</span>
          </div>
        `).join('')}
        ${state.pendingImages.length < 5 ? `
          <button type="button" class="zy-chat-media-add-more" id="zy-chat-media-add-more" title="Add another photo">
            <i class="fas fa-plus"></i>
          </button>
        ` : ''}
      </div>
    `;
    el.querySelectorAll('[data-rm-pimg]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.rmPimg;
        const idx = state.pendingImages.findIndex(x => x.id === id);
        if (idx !== -1) {
          const [removed] = state.pendingImages.splice(idx, 1);
          if (removed && removed.previewUrl) {
            try { URL.revokeObjectURL(removed.previewUrl); } catch (_) {}
          }
          renderMediaStrip();
        }
      });
    });
    const addMore = document.getElementById('zy-chat-media-add-more');
    if (addMore) {
      addMore.addEventListener('click', () => {
        const fi = document.getElementById('zy-chat-file-input');
        if (fi) fi.click();
      });
    }
  }

  function uploadChatImageXhr(convId, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/chat/conversations/${convId}/messages-media`, true);
      xhr.withCredentials = true;
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && typeof onProgress === 'function') {
          onProgress(Math.min(99, Math.max(5, Math.round((ev.loaded / ev.total) * 100))));
        }
      };
      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch (_) {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || `Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Network error while uploading image'));
      xhr.send(formData);
    });
  }

  async function sendPendingImages(captionText, replySnapshot) {
    const convId = Number(state.activeConvId);
    if (!convId || !state.pendingImages.length) return;

    const batch = state.pendingImages.splice(0, state.pendingImages.length);
    batch.forEach(item => { item._sent = true; });
    renderMediaStrip();

    if (!state.messagesByConv.has(convId)) state.messagesByConv.set(convId, []);
    const arr = state.messagesByConv.get(convId);

    // Push instant 0ms optimistic bubbles for every photo in the batch
    const tasks = batch.map((item, idx) => {
      const caption = idx === 0 ? captionText : '';
      const replyForThis = idx === 0 ? replySnapshot : null;
      const tempId = -(Date.now() + idx + Math.floor(Math.random() * 999));
      const clientTempId = `ct_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`;
      const optimistic = {
        id: tempId,
        conversation_id: convId,
        sender_key: state.me.key,
        sender_role: state.me.role,
        sender_name: state.me.display_name || state.me.username,
        body: caption,
        image: {
          url: item.previewUrl,
          width: item.width || undefined,
          height: item.height || undefined,
          size: item.size
        },
        reply_to: replyForThis ? {
          id: replyForThis.id,
          sender_name: replyForThis.sender_name,
          body_snippet: String(replyForThis.body || '').slice(0, 120)
        } : null,
        deleted: false,
        created_at: new Date().toISOString(),
        _optimistic: true,
        _isMedia: true,
        _clientTempId: clientTempId,
        _localPreviewUrl: item.previewUrl,
        _uploadProgress: 8
      };
      arr.push(optimistic);
      return { item, caption, replyForThis, tempId, clientTempId };
    });

    renderMessagesPane(true);

    // Upload all images concurrently for blazing-fast delivery
    await Promise.all(tasks.map(async ({ item, caption, replyForThis, tempId, clientTempId }) => {
      try {
        if (item.compressing && item.promise) {
          await item.promise;
        }
        const blobToSend = item.blob || item.file;
        const fd = new FormData();
        fd.append('image', blobToSend, `photo.${item.ext || 'webp'}`);
        if (caption) fd.append('body', caption);
        if (replyForThis && replyForThis.id) fd.append('reply_to_id', String(replyForThis.id));
        if (item.width) fd.append('width', String(item.width));
        if (item.height) fd.append('height', String(item.height));
        fd.append('client_temp_id', clientTempId);

        const data = await uploadChatImageXhr(convId, fd, (pct) => {
          const bar = document.querySelector(`[data-upload-bar="${tempId}"]`);
          if (bar) bar.style.width = `${pct}%`;
          const lbl = document.querySelector(`[data-upload-pct="${tempId}"]`);
          if (lbl) lbl.textContent = `${pct}%`;
        });

        const list = state.messagesByConv.get(convId) || [];
        const optIdx = list.findIndex(m => m.id === tempId || (m._clientTempId && m._clientTempId === clientTempId));
        if (data.message) {
          const dupIdx = list.findIndex(m => Number(m.id) === Number(data.message.id));
          if (dupIdx !== -1 && optIdx !== -1 && dupIdx !== optIdx) {
            list.splice(optIdx, 1);
          } else if (optIdx !== -1) {
            list[optIdx] = data.message;
          } else if (dupIdx === -1) {
            list.push(data.message);
          }
          if (data.message.image && data.message.image.url) {
            preloadAndRevoke(data.message.image.url, item.previewUrl);
          }
        }
        if (data.conversation) {
          const cIdx = state.conversations.findIndex(c => Number(c.id) === convId);
          if (cIdx !== -1) state.conversations[cIdx] = data.conversation;
          sortConversations();
        }
        renderInboxList();
        if (Number(state.activeConvId) === convId) renderMessagesPane(true);
      } catch (err) {
        const list = state.messagesByConv.get(convId) || [];
        const optIdx = list.findIndex(m => m.id === tempId);
        if (optIdx !== -1) list.splice(optIdx, 1);
        try { URL.revokeObjectURL(item.previewUrl); } catch (_) {}
        if (Number(state.activeConvId) === convId) renderMessagesPane(false);
        if (caption && Number(state.activeConvId) === convId) {
          saveDraft(convId, caption);
          const liveInp = document.getElementById('zy-chat-input');
          if (liveInp && !liveInp.value.trim()) {
            liveInp.value = caption;
            liveInp.style.height = 'auto';
            liveInp.style.height = Math.min(120, liveInp.scrollHeight) + 'px';
          }
        }
        if (typeof toast === 'function') toast(err.message || 'Failed to upload photo', 'error');
      }
    }));
  }

  function openImageLightbox(url, caption, sender, timeStr) {
    closeImageLightbox();
    const lb = document.createElement('div');
    lb.id = 'zy-chat-lightbox';
    lb.className = 'zy-chat-lightbox';
    lb.innerHTML = `
      <div class="zy-chat-lb-bar">
        <div class="zy-chat-lb-meta">
          <div class="zy-chat-lb-who">${esc(sender || 'Photo')}</div>
          ${timeStr ? `<div class="zy-chat-lb-time">${esc(timeStr)}</div>` : ''}
        </div>
        <div class="zy-chat-lb-actions">
          <a class="zy-chat-lb-btn" href="${esc(url)}" download title="Download"><i class="fas fa-download"></i></a>
          <button type="button" class="zy-chat-lb-btn" id="zy-chat-lb-close" title="Close"><i class="fas fa-times"></i></button>
        </div>
      </div>
      <div class="zy-chat-lb-stage">
        <img class="zy-chat-lb-img" src="${esc(url)}" alt="${esc(caption || 'Chat Photo')}">
      </div>
      ${caption ? `<div class="zy-chat-lb-caption">${esc(caption)}</div>` : ''}
    `;
    const onKey = (e) => {
      if (e.key === 'Escape') closeImageLightbox();
    };
    lb._escHandler = onKey;
    document.addEventListener('keydown', onKey);
    lb.addEventListener('click', (e) => {
      if (e.target === lb || e.target.classList.contains('zy-chat-lb-stage')) closeImageLightbox();
    });
    lb.querySelector('#zy-chat-lb-close').addEventListener('click', closeImageLightbox);
    document.body.appendChild(lb);
  }

  function closeImageLightbox() {
    const lb = document.getElementById('zy-chat-lightbox');
    if (lb) {
      if (lb._escHandler) document.removeEventListener('keydown', lb._escHandler);
      lb.remove();
    }
  }

  async function sendMessage() {
    if (!state.activeConvId) return;
    const input = document.getElementById('zy-chat-input');
    if (!input) return;
    const body = String(input.value || '').trim();
    const hasPendingPhotos = state.pendingImages.length > 0;
    if (!body && !hasPendingPhotos) return;

    const convId = Number(state.activeConvId);
    const replySnapshot = state.replyTo ? { ...state.replyTo } : null;

    if (hasPendingPhotos) {
      input.value = '';
      input.style.height = 'auto';
      const sb1 = document.getElementById('zy-chat-send');
      if (sb1) sb1.classList.remove('has-text');
      clearDraft(convId);
      state.replyTo = null;
      state.emojiOpen = false;
      stopTypingSignal(convId);
      renderReplyStrip();
      renderEmojiPopover();
      await sendPendingImages(body, replySnapshot);
      return;
    }

    if (state.sending) return;

    // Optimistic insert (text) — keep draft persisted until server confirms delivery!
    const tempId = -Date.now();
    const optimistic = {
      id: tempId,
      conversation_id: convId,
      sender_key: state.me.key,
      sender_role: state.me.role,
      sender_name: state.me.display_name || state.me.username,
      body,
      reply_to: replySnapshot ? {
        id: replySnapshot.id,
        sender_name: replySnapshot.sender_name,
        body_snippet: String(replySnapshot.body || '').slice(0, 120)
      } : null,
      deleted: false,
      created_at: new Date().toISOString(),
      _optimistic: true
    };
    if (!state.messagesByConv.has(convId)) state.messagesByConv.set(convId, []);
    state.messagesByConv.get(convId).push(optimistic);

    saveDraft(convId, body);
    input.value = '';
    input.style.height = 'auto';
    const sb2 = document.getElementById('zy-chat-send');
    if (sb2) sb2.classList.remove('has-text');
    state.replyTo = null;
    state.emojiOpen = false;
    stopTypingSignal(convId);
    renderReplyStrip();
    renderEmojiPopover();
    renderMessagesPane(true);

    state.sending = true;
    try {
      const data = await reqJson(`/api/chat/conversations/${convId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          body,
          reply_to_id: replySnapshot ? replySnapshot.id : null
        })
      });
      // Server confirmed delivery -> clear saved draft if user hasn't started typing a newer message
      const liveInpOk = document.getElementById('zy-chat-input');
      if (!liveInpOk || !liveInpOk.value) {
        clearDraft(convId);
      } else {
        saveDraft(convId, liveInpOk.value);
      }
      const arr = state.messagesByConv.get(convId) || [];
      const optIdx = arr.findIndex(m => m.id === tempId);
      if (data.message) {
        const dupIdx = arr.findIndex(m => Number(m.id) === Number(data.message.id));
        if (dupIdx !== -1 && optIdx !== -1 && dupIdx !== optIdx) {
          arr.splice(optIdx, 1);
        } else if (optIdx !== -1) {
          arr[optIdx] = data.message;
        } else if (dupIdx === -1) {
          arr.push(data.message);
        }
      }
      if (data.conversation) {
        const cIdx = state.conversations.findIndex(c => Number(c.id) === convId);
        if (cIdx !== -1) state.conversations[cIdx] = data.conversation;
        sortConversations();
      }
      renderInboxList();
      renderMessagesPane(true);
    } catch (err) {
      // Rollback optimistic bubble & restore text into BOTH persistent draft and the live input DOM element
      const arr = state.messagesByConv.get(convId) || [];
      const optIdx = arr.findIndex(m => m.id === tempId);
      if (optIdx !== -1) arr.splice(optIdx, 1);
      saveDraft(convId, body);
      if (Number(state.activeConvId) === convId) {
        const liveInp = document.getElementById('zy-chat-input');
        if (liveInp && !liveInp.value.trim()) {
          liveInp.value = body;
          liveInp.style.height = 'auto';
          liveInp.style.height = Math.min(120, liveInp.scrollHeight) + 'px';
        }
        if (replySnapshot && !state.replyTo) {
          state.replyTo = replySnapshot;
          renderReplyStrip();
        }
        renderMessagesPane(false);
      }
      if (typeof toast === 'function') {
        toast((err.message ? `${err.message} — ` : '') + 'Message kept in box so you can resend.', 'error');
      }
    } finally {
      state.sending = false;
    }
  }

  function emitTypingSignal(convId) {
    if (!convId) return;
    if (!state.isTypingActive) {
      state.isTypingActive = true;
      sendWsFrame({ type: 'chat:typing', conversation_id: Number(convId), is_typing: true });
    }
    clearTimeout(state.typingSentTimer);
    state.typingSentTimer = setTimeout(() => stopTypingSignal(convId), 2000);
  }

  function stopTypingSignal(convId) {
    clearTimeout(state.typingSentTimer);
    if (state.isTypingActive && convId) {
      state.isTypingActive = false;
      sendWsFrame({ type: 'chat:typing', conversation_id: Number(convId), is_typing: false });
    }
  }

  async function deleteMessage(convId, msgId) {
    try {
      const data = await reqJson(`/api/chat/conversations/${convId}/messages/${msgId}?hide_self=1`, { method: 'DELETE' });
      const arr = state.messagesByConv.get(Number(convId));
      if (arr) {
        const idx = arr.findIndex(m => Number(m.id) === Number(msgId));
        if (idx !== -1) arr.splice(idx, 1);
      }
      state.selectedMsgIds.delete(Number(msgId));
      if (data && data.conversation) {
        const cIdx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (cIdx !== -1) state.conversations[cIdx] = data.conversation;
      }
      if (state.mounted) {
        renderInboxList();
        if (Number(state.activeConvId) === Number(convId)) renderThreadArea(false);
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Cannot delete message', 'error');
    }
  }

  async function bulkDeleteSelectedMessages(convId) {
    const ids = Array.from(state.selectedMsgIds).map(Number).filter(n => n > 0);
    if (!ids.length) {
      if (typeof toast === 'function') toast('Select at least one message first', 'warning');
      return;
    }
    try {
      const data = await reqJson(`/api/chat/conversations/${convId}/messages/bulk-delete`, {
        method: 'POST',
        body: JSON.stringify({ message_ids: ids })
      });
      const idSet = new Set(ids);
      const arr = state.messagesByConv.get(Number(convId)) || [];
      state.messagesByConv.set(Number(convId), arr.filter(m => !idSet.has(Number(m.id))));
      state.selectedMsgIds.clear();
      state.selectMode = false;
      if (data && data.conversation) {
        const cIdx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (cIdx !== -1) state.conversations[cIdx] = data.conversation;
      }
      recomputeUnread();
      if (state.mounted) {
        renderInboxList();
        renderThreadArea(false);
      }
      if (typeof toast === 'function') {
        toast(`${ids.length} message${ids.length === 1 ? '' : 's'} deleted`, 'success');
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to delete selected messages', 'error');
    }
  }

  function openClearChatChoiceModal(conv, onChoose) {
    const existing = document.getElementById('zy-clear-chat-backdrop');
    if (existing) existing.remove();

    const isCh = isChannelConv(conv);
    const kindLabel = isCh ? 'Channel' : 'Group';
    const backdrop = document.createElement('div');
    backdrop.className = 'zy-chat-modal-backdrop zy-clear-chat-backdrop';
    backdrop.id = 'zy-clear-chat-backdrop';
    backdrop.innerHTML = `
      <div class="zy-chat-modal zy-clear-chat-modal" role="dialog" aria-modal="true" aria-label="Clear ${kindLabel} Chat">
        <div class="zy-chat-modal-head">
          <span><i class="fas fa-eraser" style="margin-right:7px;color:#dc2626;"></i>Clear ${kindLabel} Chat</span>
          <button type="button" class="zy-chat-icon-btn" id="zy-clear-chat-close" aria-label="Close"><i class="fas fa-times"></i></button>
        </div>
        <div class="zy-chat-modal-body zy-clear-chat-body">
          <p class="zy-clear-chat-desc">Choose how you want to clear messages in <strong>${esc(conv.title || kindLabel)}</strong>:</p>
          <div class="zy-clear-choice-list">
            <button type="button" class="zy-clear-choice-btn is-danger" data-clear-scope="everyone">
              <span class="zy-clear-choice-ico"><i class="fas fa-trash-can"></i></span>
              <span class="zy-clear-choice-txt">
                <strong>Clear for Everyone</strong>
                <small>Deletes all messages for you and every client in this ${kindLabel.toLowerCase()}.</small>
              </span>
            </button>
            <button type="button" class="zy-clear-choice-btn" data-clear-scope="me">
              <span class="zy-clear-choice-ico"><i class="fas fa-eye-slash"></i></span>
              <span class="zy-clear-choice-txt">
                <strong>Clear for Me Only</strong>
                <small>Hides messages only from your view. Clients will still see them.</small>
              </span>
            </button>
          </div>
          <div class="zy-clear-chat-foot">
            <button type="button" class="zy-clear-cancel-btn" id="zy-clear-chat-cancel">Cancel</button>
          </div>
        </div>
      </div>
    `;

    const cleanup = () => {
      document.removeEventListener('keydown', onKeyDown);
      if (backdrop.parentNode) backdrop.remove();
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') cleanup();
    };
    document.addEventListener('keydown', onKeyDown);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) cleanup();
    });
    const closeBtn = backdrop.querySelector('#zy-clear-chat-close');
    const cancelBtn = backdrop.querySelector('#zy-clear-chat-cancel');
    if (closeBtn) closeBtn.addEventListener('click', cleanup);
    if (cancelBtn) cancelBtn.addEventListener('click', cleanup);

    backdrop.querySelectorAll('[data-clear-scope]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const chosenScope = btn.getAttribute('data-clear-scope') === 'everyone' ? 'everyone' : 'me';
        backdrop.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
          await onChoose(chosenScope);
        } finally {
          cleanup();
        }
      });
    });

    document.body.appendChild(backdrop);
  }

  async function clearChatHistory(convId) {
    const conv = state.conversations.find(c => Number(c.id) === Number(convId)) || null;
    const isManagedMulti = Boolean(conv && (isGroupConv(conv) || isChannelConv(conv)) && conv.can_manage);

    const runClear = async (scope = 'me') => {
      try {
        const data = await reqJson(`/api/chat/conversations/${convId}/clear-history`, {
          method: 'POST',
          body: JSON.stringify({ scope })
        });
        state.messagesByConv.set(Number(convId), []);
        state.selectedMsgIds.clear();
        state.selectMode = false;
        state.expandedDeletedIds.clear();
        state.reactionPickerMsgId = null;
        if (data && data.conversation) {
          const cIdx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
          if (cIdx !== -1) state.conversations[cIdx] = data.conversation;
        }
        recomputeUnread();
        if (state.mounted) {
          renderInboxList();
          renderThreadArea(false);
        }
        if (typeof toast === 'function') {
          toast(scope === 'everyone' ? 'Chat cleared for everyone' : 'Chat cleared from your view', 'success');
        }
      } catch (err) {
        if (typeof toast === 'function') toast(err.message || 'Failed to clear chat history', 'error');
      }
    };

    if (isManagedMulti) {
      openClearChatChoiceModal(conv, runClear);
      return;
    }

    if (typeof window.zyConfirm === 'function') {
      const ok = await window.zyConfirm('Clear Chat History', 'Remove all messages in this chat from your view?');
      if (ok) await runClear('me');
    } else {
      await runClear('me');
    }
  }

  function updateSelectBarUi() {
    const bar = document.getElementById('zy-chat-select-bar');
    if (!bar) return;
    const cnt = state.selectedMsgIds.size;
    const cntEl = document.getElementById('zy-chat-sel-count');
    const delBtn = document.getElementById('zy-chat-sel-del');
    if (cntEl) cntEl.textContent = `${cnt} selected`;
    if (delBtn) delBtn.disabled = cnt === 0;
  }

  async function pinMessage(convId, msgId) {
    try {
      const data = await reqJson(`/api/chat/groups/${convId}/pin`, {
        method: 'POST',
        body: JSON.stringify({ message_id: msgId || null })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
        renderThreadArea(false);
      }
      if (typeof toast === 'function') toast(msgId ? 'Message pinned to group' : 'Pinned message cleared', 'success');
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to pin message', 'error');
    }
  }

  async function togglePinConversation(convId) {
    try {
      const data = await reqJson(`/api/chat/conversations/${convId}/pin-chat`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      if (data && data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
        sortConversations();
        if (state.mounted) {
          renderInboxList();
          if (Number(state.activeConvId) === Number(convId)) renderThreadArea(false);
        }
      }
      if (typeof toast === 'function') {
        toast(data && data.is_pinned ? 'Chat pinned to top' : 'Chat unpinned', 'success');
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to update pin', 'error');
    }
  }

  async function togglePresenceStealth() {
    if (!state.me || (state.me.role !== 'owner' && state.me.role !== 'agent') || state.togglingStealth) return;
    state.togglingStealth = true;
    const nextStealth = !Boolean(state.me.chat_stealth);
    try {
      const data = await reqJson('/api/chat/presence-mode', {
        method: 'POST',
        body: JSON.stringify({ stealth: nextStealth })
      });
      state.me.chat_stealth = Boolean(data && data.chat_stealth);
      const btn = document.getElementById('zy-chat-stealth-btn');
      if (btn) {
        btn.classList.toggle('is-stealth', state.me.chat_stealth);
        btn.classList.toggle('is-live', !state.me.chat_stealth);
        btn.title = state.me.chat_stealth
          ? 'Hidden from users (Appear Offline) — click to appear Live Online'
          : 'Visible as Live Online (Red Dot) — click to Appear Offline';
        btn.innerHTML = state.me.chat_stealth
          ? '<span class="zy-stealth-dot is-off"></span><span>Hidden</span>'
          : '<span class="zy-stealth-dot is-red"></span><span>Online</span>';
      }
      if (typeof toast === 'function') {
        toast(state.me.chat_stealth ? 'Invisible Mode ON — users cannot see you online' : 'Live Online ON — red online dot is visible', 'success');
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to update online visibility', 'error');
    } finally {
      state.togglingStealth = false;
    }
  }

  async function toggleAgentClientLiveChat() {
    if (!state.me || state.me.role !== 'agent' || state.togglingClientLiveChat) return;
    state.togglingClientLiveChat = true;
    const curOn = state.me.client_live_chat_enabled !== undefined
      ? Boolean(state.me.client_live_chat_enabled)
      : (window.ZY_AGENT_CLIENT_LIVE_CHAT_ENABLED !== false);
    const nextOn = !curOn;
    try {
      const data = await reqJson('/api/agent/live-chat-config', {
        method: 'PUT',
        body: JSON.stringify({ enabled: nextOn })
      });
      const finalOn = data && typeof data.client_live_chat_enabled === 'boolean'
        ? data.client_live_chat_enabled
        : nextOn;
      state.me.client_live_chat_enabled = finalOn;
      if (typeof window.zySyncAgentClientLiveChatUi === 'function') {
        window.zySyncAgentClientLiveChatUi(finalOn);
      } else {
        window.ZY_AGENT_CLIENT_LIVE_CHAT_ENABLED = finalOn;
        const chatBtn = document.getElementById('zy-chat-client-toggle-btn');
        if (chatBtn) {
          chatBtn.classList.toggle('is-stealth', !finalOn);
          chatBtn.classList.toggle('is-live', finalOn);
          chatBtn.innerHTML = `<i class="fas fa-${finalOn ? 'comments' : 'comment-slash'}"></i><span>Clients Chat: ${finalOn ? 'ON' : 'OFF'}</span>`;
        }
      }
      if (typeof toast === 'function') {
        toast(
          finalOn
            ? 'Client Live Chat turned ON — Live Chat & floating ball visible to your clients.'
            : 'Client Live Chat turned OFF — Live Chat & floating ball removed for your clients.',
          'success'
        );
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to update Client Live Chat setting', 'error');
    } finally {
      state.togglingClientLiveChat = false;
    }
  }

  // ── Reactions, Seen Inspector & Group/Channel Avatar Helpers ──
  async function fileToAvatarDataUri(file) {
    if (!file) throw new Error('No image selected');
    if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.type || '')) {
      throw new Error('Only JPG, PNG, WebP or GIF images are allowed');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Image is too large (max 10 MB)');
    }
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      const url = URL.createObjectURL(file);
      im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Invalid image file')); };
      im.src = url;
    });
    const w = img.naturalWidth || img.width || 1;
    const h = img.naturalHeight || img.height || 1;
    const side = Math.min(w, h);
    const sx = Math.floor((w - side) / 2);
    const sy = Math.floor((h - side) / 2);
    const outSize = Math.min(512, Math.max(128, side));
    const canvas = document.createElement('canvas');
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
    let dataUrl = '';
    try {
      dataUrl = canvas.toDataURL('image/webp', 0.86);
    } catch (_) {}
    if (!dataUrl || !dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    }
    return dataUrl;
  }

  async function uploadGroupAvatar(convId, file) {
    if (!file || state.uploadingGroupAvatar) return;
    state.uploadingGroupAvatar = true;
    renderThreadArea(false);
    try {
      const image = await fileToAvatarDataUri(file);
      const data = await reqJson(`/api/chat/groups/${convId}/avatar`, {
        method: 'POST',
        body: JSON.stringify({ image })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
      }
      if (typeof toast === 'function') toast('Photo updated successfully', 'success');
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to upload photo', 'error');
    } finally {
      state.uploadingGroupAvatar = false;
      if (state.mounted) {
        renderInboxList();
        renderThreadArea(false);
      }
    }
  }

  async function removeGroupAvatar(convId) {
    if (state.uploadingGroupAvatar) return;
    state.uploadingGroupAvatar = true;
    renderThreadArea(false);
    try {
      const data = await reqJson(`/api/chat/groups/${convId}/avatar`, {
        method: 'POST',
        body: JSON.stringify({ remove: true })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
      }
      if (typeof toast === 'function') toast('Photo removed', 'success');
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to remove photo', 'error');
    } finally {
      state.uploadingGroupAvatar = false;
      if (state.mounted) {
        renderInboxList();
        renderThreadArea(false);
      }
    }
  }

  async function toggleMessageReaction(convId, msgId, emoji) {
    convId = Number(convId);
    msgId = Number(msgId);
    state.reactionPickerMsgId = null;
    const arr = state.messagesByConv.get(convId);
    const msg = arr ? arr.find(m => Number(m.id) === msgId) : null;
    const prevSummary = msg && Array.isArray(msg.reactions_summary)
      ? msg.reactions_summary.map(r => ({ ...r }))
      : [];

    // Optimistic WhatsApp single-reaction toggle/switch
    if (msg) {
      const next = prevSummary.map(r => ({ ...r }));
      const mineIdx = next.findIndex(r => r.me);
      let togglingOff = false;
      if (mineIdx !== -1) {
        if (next[mineIdx].emoji === emoji) togglingOff = true;
        next[mineIdx].count = Math.max(0, Number(next[mineIdx].count || 1) - 1);
        next[mineIdx].me = false;
        if (next[mineIdx].count <= 0) next.splice(mineIdx, 1);
      }
      if (!togglingOff) {
        const targetIdx = next.findIndex(r => r.emoji === emoji);
        if (targetIdx !== -1) {
          next[targetIdx].count = Number(next[targetIdx].count || 0) + 1;
          next[targetIdx].me = true;
        } else {
          next.push({ emoji, count: 1, me: true });
        }
      }
      msg.reactions_summary = next;
      const feed = document.getElementById('zy-chat-feed');
      const prevScroll = feed ? feed.scrollTop : null;
      renderMessagesPane(false);
      if (feed && prevScroll != null) feed.scrollTop = prevScroll;
    }

    try {
      const data = await reqJson(`/api/chat/conversations/${convId}/messages/${msgId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji })
      });
      if (msg && Array.isArray(data.reactions_summary)) {
        msg.reactions_summary = data.reactions_summary;
        const feed = document.getElementById('zy-chat-feed');
        const prevScroll = feed ? feed.scrollTop : null;
        renderMessagesPane(false);
        if (feed && prevScroll != null) feed.scrollTop = prevScroll;
      }
    } catch (err) {
      if (msg) {
        msg.reactions_summary = prevSummary;
        const feed = document.getElementById('zy-chat-feed');
        const prevScroll = feed ? feed.scrollTop : null;
        renderMessagesPane(false);
        if (feed && prevScroll != null) feed.scrollTop = prevScroll;
      }
      if (typeof toast === 'function') toast(err.message || 'Could not update reaction', 'error');
    }
  }

  async function refreshSeenModalData(convId, msgId) {
    try {
      const data = await reqJson(`/api/chat/conversations/${convId}/messages/${msgId}/seen`);
      if (state.seenModal && Number(state.seenModal.convId) === Number(convId) && Number(state.seenModal.msgId) === Number(msgId)) {
        state.seenModal.loading = false;
        state.seenModal.data = data;
        state.seenModal.error = '';
        if (state.seenModal.activeEmoji && state.seenModal.activeEmoji !== 'all') {
          const groups = Array.isArray(data.reactions_detail) ? data.reactions_detail : [];
          if (!groups.some(g => g.emoji === state.seenModal.activeEmoji)) {
            state.seenModal.activeEmoji = 'all';
          }
        }
        renderSeenModalOverlay();
      }
    } catch (err) {
      if (state.seenModal && Number(state.seenModal.convId) === Number(convId) && Number(state.seenModal.msgId) === Number(msgId)) {
        state.seenModal.loading = false;
        state.seenModal.error = err.message || 'Failed to load message info';
        renderSeenModalOverlay();
      }
    }
  }

  function openMessageSeenModal(convId, msgId, initialTab = 'seen', initialEmoji = 'all') {
    state.reactionPickerMsgId = null;
    state.seenModal = {
      loading: true,
      convId: Number(convId),
      msgId: Number(msgId),
      activeTab: initialTab === 'reactions' ? 'reactions' : 'seen',
      activeEmoji: initialEmoji || 'all',
      data: null,
      error: ''
    };
    renderSeenModalOverlay();
    refreshSeenModalData(convId, msgId);
  }

  function closeMessageSeenModal() {
    state.seenModal = null;
    renderSeenModalOverlay();
  }

  // ── Agent Group & Announcement Channel Admin Actions ──
  async function createGroupFromModal() {
    const isChannel = state.createModalMode === 'channel';
    const titleEl = document.getElementById('zy-cg-title');
    const descEl = document.getElementById('zy-cg-desc');
    const adminOnlyEl = document.getElementById('zy-cg-admin-only');
    const checks = Array.from(document.querySelectorAll('.zy-cg-member-cb:checked'));
    const title = titleEl ? titleEl.value.trim() : '';
    const description = descEl ? descEl.value.trim() : '';
    const admin_only = isChannel ? true : Boolean(adminOnlyEl && adminOnlyEl.checked);
    const member_client_ids = checks.map(cb => Number(cb.value)).filter(n => n > 0);

    if (!title) {
      if (typeof toast === 'function') toast(isChannel ? 'Please enter a channel name' : 'Please enter a group name', 'warning');
      return;
    }
    if (!member_client_ids.length) {
      if (typeof toast === 'function') toast('Select at least 1 of your clients', 'warning');
      return;
    }

    const submitBtn = document.getElementById('zy-cg-submit');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const payload = {
        title,
        description,
        admin_only,
        is_channel: isChannel,
        type: isChannel ? 'agent_channel' : 'agent_group',
        member_client_ids
      };
      if (state.createModalAvatar) payload.avatar = state.createModalAvatar;
      const data = await reqJson('/api/chat/groups', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      state.createModalOpen = false;
      state.createModalAvatar = '';
      state.createModalSearch = '';
      if (data.conversation) {
        state.conversations.unshift(data.conversation);
        recomputeUnread();
        await selectConversation(data.conversation.id);
      }
      if (typeof toast === 'function') {
        toast(isChannel ? `Announcement Channel "${title}" created` : `Group "${title}" created`, 'success');
      }
    } catch (err) {
      if (submitBtn) submitBtn.disabled = false;
      if (typeof toast === 'function') toast(err.message || (isChannel ? 'Failed to create channel' : 'Failed to create group'), 'error');
    }
  }

  async function saveGroupMeta(convId) {
    const conv = state.conversations.find(c => Number(c.id) === Number(convId));
    const isCh = isChannelConv(conv);
    const titleEl = document.getElementById('zy-gd-title');
    const descEl = document.getElementById('zy-gd-desc');
    const title = titleEl ? titleEl.value.trim() : '';
    const description = descEl ? descEl.value.trim() : '';
    if (!title) {
      if (typeof toast === 'function') toast(isCh ? 'Channel name cannot be empty' : 'Group name cannot be empty', 'warning');
      return;
    }
    try {
      const data = await reqJson(`/api/chat/groups/${convId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title, description })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
        renderWorkspace();
      }
      if (typeof toast === 'function') toast(isCh ? 'Announcement Channel updated' : 'Group info updated', 'success');
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to update settings', 'error');
    }
  }

  async function toggleGroupAdminOnly(convId, nextVal) {
    try {
      const data = await reqJson(`/api/chat/groups/${convId}`, {
        method: 'PATCH',
        body: JSON.stringify({ admin_only: Boolean(nextVal) })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
        renderWorkspace();
      }
      if (typeof toast === 'function') {
        toast(nextVal ? 'Admin-only mode enabled (Clients muted)' : 'Open mode enabled (Members can chat via anonymous ID)', 'success');
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to update setting', 'error');
    }
  }

  async function saveGroupSchedule(convId) {
    const enEl = document.getElementById('zy-gd-sched-enabled');
    const closeEl = document.getElementById('zy-gd-sched-close');
    const openEl = document.getElementById('zy-gd-sched-open');
    const closeMsgEl = document.getElementById('zy-gd-sched-close-msg');
    const openMsgEl = document.getElementById('zy-gd-sched-open-msg');

    const enabled = Boolean(enEl && enEl.checked);
    const close_time = (closeEl && closeEl.value) ? closeEl.value.trim() : '23:00';
    const open_time = (openEl && openEl.value) ? openEl.value.trim() : '09:00';
    const close_message = (closeMsgEl && closeMsgEl.value) ? closeMsgEl.value.trim() : DEFAULT_CLOSE_MSG;
    const open_message = (openMsgEl && openMsgEl.value) ? openMsgEl.value.trim() : DEFAULT_OPEN_MSG;

    if (enabled && close_time === open_time) {
      if (typeof toast === 'function') toast('Close time and Open time cannot be the same.', 'warning');
      return;
    }

    try {
      const data = await reqJson(`/api/chat/groups/${convId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          schedule: { enabled, close_time, open_time, close_message, open_message }
        })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
        await loadMessages(convId, { silent: true });
        renderWorkspace();
      }
      if (typeof toast === 'function') {
        toast(
          enabled
            ? `Auto schedule saved (${formatTime12h(close_time)} – ${formatTime12h(open_time)} PKT)`
            : 'Auto night/morning schedule disabled',
          'success'
        );
      }
    } catch (err) {
      const msg = typeof window.zyHumanizeError === 'function' ? window.zyHumanizeError(err) : (err.message || 'Failed to save schedule');
      if (typeof toast === 'function') toast(msg, 'error');
    }
  }

  async function updateGroupMembers(convId, addIds, removeIds) {
    const conv = state.conversations.find(c => Number(c.id) === Number(convId));
    const isCh = isChannelConv(conv);
    try {
      const data = await reqJson(`/api/chat/groups/${convId}/members`, {
        method: 'POST',
        body: JSON.stringify({ add_client_ids: addIds || [], remove_client_ids: removeIds || [] })
      });
      if (data.conversation) {
        const idx = state.conversations.findIndex(c => Number(c.id) === Number(convId));
        if (idx !== -1) state.conversations[idx] = data.conversation;
        renderWorkspace();
      }
      if (typeof toast === 'function') {
        const addCount = Array.isArray(addIds) ? addIds.length : 0;
        const lbl = isCh ? 'channel' : 'group';
        toast(addCount > 0 ? `${addCount} member${addCount === 1 ? '' : 's'} added to ${lbl}` : `Member removed from ${lbl}`, 'success');
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to update members', 'error');
    }
  }

  async function deleteGroup(convId) {
    const conv = state.conversations.find(c => Number(c.id) === Number(convId));
    const isCh = isChannelConv(conv);
    try {
      await reqJson(`/api/chat/groups/${convId}`, { method: 'DELETE' });
      state.conversations = state.conversations.filter(c => Number(c.id) !== Number(convId));
      state.messagesByConv.delete(Number(convId));
      state.activeConvId = null;
      state.drawerOpen = false;
      state.confirmDeleteGroup = false;
      state.mobileShowThread = false;
      recomputeUnread();
      renderWorkspace();
      if (typeof toast === 'function') toast(isCh ? 'Announcement Channel deleted' : 'Group deleted', 'success');
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Failed to delete', 'error');
    }
  }

  // ── Rendering Helpers ──
  function getActiveConv() {
    return state.conversations.find(c => Number(c.id) === Number(state.activeConvId)) || null;
  }

  function getTypingText(convId) {
    const map = state.typingByConv.get(Number(convId));
    if (!map || map.size === 0) return '';
    const names = Array.from(map.values()).map(v => v.name);
    if (names.length === 1) return `${names[0]} is typing...`;
    return `${names.slice(0, 2).join(', ')} typing...`;
  }

  function computeLiveAdminSeen(msg, conv) {
    if (!conv || !conv.can_manage || !isGroupOrChannel(conv) || msg._optimistic || msg.deleted) return null;
    const joinedAfter = (conv.member_joined_after_id && typeof conv.member_joined_after_id === 'object') ? conv.member_joined_after_id : {};
    const clientKeys = (conv.participants || []).filter(k =>
      String(k).startsWith('client:') &&
      k !== msg.sender_key &&
      Number(msg.id) > Number(joinedAfter[k] || 0)
    );
    const total = clientKeys.length;
    const cursors = conv.read_cursors || {};
    let seen = 0;
    for (let i = 0; i < clientKeys.length; i++) {
      if (Number(cursors[clientKeys[i]] || 0) >= Number(msg.id)) seen++;
    }
    if (typeof msg.seen_count === 'number' && msg.seen_count > seen && msg.seen_count <= total) {
      seen = msg.seen_count;
    }
    return { seen, total };
  }

  function computeTickHtml(msg, conv) {
    if (!state.me || msg.sender_key !== state.me.key) return '';
    if (msg._optimistic) {
      return '<span class="zy-chat-tick is-pending" title="Sending"><i class="far fa-clock"></i></span>';
    }
    const joinedAfter = (conv.member_joined_after_id && typeof conv.member_joined_after_id === 'object') ? conv.member_joined_after_id : {};
    const others = (conv.participants || []).filter(k =>
      k !== state.me.key &&
      (!isGroupOrChannel(conv) || !String(k).startsWith('client:') || Number(msg.id) > Number(joinedAfter[k] || 0))
    );
    const cursors = conv.read_cursors || {};
    const anySeen = others.some(k => Number(cursors[k] || 0) >= Number(msg.id));
    if (anySeen) {
      return '<span class="zy-chat-tick zy-chat-tick-circle is-seen" title="Seen"><i class="fas fa-check-double"></i></span>';
    }
    const peerOnline = isGroupOrChannel(conv)
      ? (conv.members || []).some(m => m.key !== state.me.key && m.online)
      : Boolean(conv.peer && conv.peer.online);
    if (peerOnline) {
      return '<span class="zy-chat-tick zy-chat-tick-circle is-delivered" title="Delivered"><i class="fas fa-check-double"></i></span>';
    }
    return '<span class="zy-chat-tick zy-chat-tick-circle is-sent" title="Sent"><i class="fas fa-check"></i></span>';
  }

  function syncAgentTabBadges() {
    const unreadTabBadge = document.getElementById('zy-chat-unread-tab-cnt');
    if (!unreadTabBadge) return;
    const unreadChats = state.conversations.filter(c => Number(c.unread_count || 0) > 0).length;
    if (unreadChats > 0) {
      unreadTabBadge.textContent = unreadChats > 99 ? '99+' : String(unreadChats);
      unreadTabBadge.style.display = 'inline-flex';
    } else {
      unreadTabBadge.textContent = '0';
      unreadTabBadge.style.display = 'none';
    }
  }

  function renderInboxList() {
    const listEl = document.getElementById('zy-chat-inbox-list');
    if (!listEl) return;
    syncAgentTabBadges();

    const q = state.search.trim().toLowerCase();
    const isAgent = state.me && state.me.role === 'agent';
    const isOwner = state.me && state.me.role === 'owner';
    const isAdminRole = Boolean(isAgent || isOwner);
    const activeTab = state.filterTab || 'active';

    const filteredConvs = state.conversations.filter(c => {
      // Strictly isolate each Floating Dock tab (no duplicate Groups inside Chats!)
      if (state.dockTab === 'channel') {
        if (c.type !== 'agent_channel') return false;
      } else if (state.dockTab === 'groups') {
        if (isOwner) {
          if (c.type !== 'owner_agent') return false;
        } else {
          if (c.type !== 'agent_group') return false;
        }
        if (activeTab === 'unread' && Number(c.unread_count || 0) <= 0) return false;
      } else {
        // 'chat' tab: Support DM for Client; Client/Owner DMs list for Agent; Agents DMs for Owner
        if (c.type === 'agent_group' || c.type === 'agent_channel') return false;
        if (isAdminRole) {
          if (activeTab === 'unread' && Number(c.unread_count || 0) <= 0) return false;
          if (activeTab === 'requests' && Number(c.pending_request_count || 0) <= 0) return false;
        }
      }
      if (!q) return true;
      const hay = `${c.title || ''} ${c.last_message_preview || ''} ${(c.peer && c.peer.username) || ''}`.toLowerCase();
      return hay.includes(q);
    });

    // Contacts that do not yet have an open 1-to-1 thread (ONLY on Chat/Support tab, or Owner's Agents tab)
    const existingPeerKeys = new Set(
      state.conversations
        .filter(c => !isGroupOrChannel(c) && c.peer)
        .map(c => c.peer.key)
    );
    const availableContacts = state.contacts.filter(ct => {
      if (existingPeerKeys.has(ct.key)) return false;
      if (state.dockTab === 'channel') return false;
      if (state.dockTab === 'groups' && !isOwner) return false;
      if (isAdminRole && (activeTab === 'unread' || activeTab === 'requests')) return false;
      if (!q) return true;
      return `${ct.display_name || ''} ${ct.username || ''}`.toLowerCase().includes(q);
    }).sort((a, b) => String(a.display_name || a.username || '').localeCompare(String(b.display_name || b.username || ''), undefined, { sensitivity: 'base' }));

    let html = '';

    const isClientActor = Boolean(state.me && state.me.role === 'client');
    if (filteredConvs.length) {
      html += filteredConvs.map(c => {
        const active = Number(c.id) === Number(state.activeConvId);
        const isCh = isChannelConv(c);
        const isGrp = isGroupConv(c);
        const isMulti = isCh || isGrp;
        const hideMembers = Boolean(isClientActor || c.hide_members);
        const isOnline = !isMulti && Boolean(c.peer && c.peer.online);
        const peerRole = !isMulti && c.peer ? c.peer.role : '';
        const typingText = getTypingText(c.id);
        const schedClosed = isGrp && c.schedule_state && c.schedule_state.enabled && c.schedule_state.is_closed;

        let roleSub = '';
        if (isCh) {
          roleSub = hideMembers
            ? 'Official channel · announcements'
            : `Official channel · ${(c.members || []).length} members`;
        } else if (isGrp) {
          roleSub = hideMembers
            ? `Group${schedClosed ? ` · Closed until ${formatTime12h(c.schedule_state.open_time)}` : (c.admin_only ? ' · Admin only' : '')}`
            : `Group · ${(c.members || []).length} members${schedClosed ? ` · Closed until ${formatTime12h(c.schedule_state.open_time)}` : (c.admin_only ? ' · Admin only' : '')}`;
        } else {
          roleSub = peerRole === 'owner' ? 'Owner' : (peerRole === 'agent' ? 'Agent' : 'Client');
        }

        const previewHtml = typingText
          ? `<span class="zy-chat-typing-mini">${esc(typingText)}</span>`
          : esc(c.last_message_preview || (isCh ? 'Official announcements' : 'No messages yet'));

        const avaUrl = isMulti ? (c.avatar_url || '') : (c.peer ? (c.peer.avatar_url || '') : '');
        const avaBg = isCh ? '#1d72f3' : (isGrp ? '#0f766e' : colorForKey(c.peer ? c.peer.key : c.id));
        const pinBtnHtml = isAdminRole
          ? `<span class="zy-chat-row-pin-btn ${c.is_pinned ? 'is-pinned' : ''}" role="button" tabindex="0" data-pin-conv="${c.id}" title="${c.is_pinned ? 'Unpin chat' : 'Pin chat to top'}"><i class="fas fa-thumbtack"></i></span>`
          : '';
        return `
          <div class="zy-chat-row ${active ? 'is-active' : ''} ${isCh ? 'is-channel-row' : ''} ${c.is_pinned ? 'is-pinned-row' : ''}" role="button" tabindex="0" data-conv-id="${c.id}">
            <div class="zy-chat-ava ${isCh ? 'is-channel' : (isGrp ? 'is-group' : '')} ${avaUrl ? 'has-img' : ''}" style="--ava-bg:${avaBg};">
              ${renderAvatarInner(avaUrl, c.title, isGrp, isOnline, isCh, peerRole)}
            </div>
            <div class="zy-chat-row-body">
              <div class="zy-chat-row-top">
                <span class="zy-chat-row-name-wrap">
                  <span class="zy-chat-row-name">${esc(c.title)}</span>
                  ${isCh ? renderVerifiedCheckSvg('card') : ''}
                </span>
                <span class="zy-chat-row-top-right">
                  ${pinBtnHtml}
                  <span class="zy-chat-row-time">${esc(formatInboxTime(c.last_message_at))}</span>
                </span>
              </div>
              <div class="zy-chat-row-sub">${esc(roleSub)}</div>
              <div class="zy-chat-row-bottom">
                <span class="zy-chat-row-preview">${previewHtml}</span>
                <span class="zy-chat-row-badges">
                  ${Number(c.pending_request_count || 0) > 0 ? `<span class="zy-lc-req-dot" title="${Number(c.pending_request_count)} pending request(s)"><i class="fas fa-bolt"></i> ${Number(c.pending_request_count)}</span>` : ''}
                  ${c.unread_count > 0 ? `<span class="zy-chat-unread-pill">${c.unread_count > 99 ? '99+' : c.unread_count}</span>` : ''}
                </span>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    if (availableContacts.length) {
      const heading = state.me && state.me.role === 'owner'
        ? 'Agents Directory'
        : (state.me && state.me.role === 'agent' ? 'Start Direct Chat' : 'Your Assigned Agent');
      html += `<div class="zy-chat-sec-label">${esc(heading)}</div>`;
      html += availableContacts.map(ct => {
        const roleLabel = ct.role === 'owner' ? 'Owner' : (ct.role === 'agent' ? 'Agent' : 'My Client');
        const ctAvatar = ct.avatar_url || '';
        return `
          <button type="button" class="zy-chat-row is-contact" data-contact-key="${esc(ct.key)}">
            <div class="zy-chat-ava ${ctAvatar ? 'has-img' : ''}" style="--ava-bg:${colorForKey(ct.key)};">
              ${renderAvatarInner(ctAvatar, ct.display_name || ct.username, false, Boolean(ct.online), false, ct.role)}
            </div>
            <div class="zy-chat-row-body">
              <div class="zy-chat-row-top">
                <span class="zy-chat-row-name-wrap">
                  <span class="zy-chat-row-name">${esc(ct.display_name || ct.username)}</span>
                </span>
                <span class="zy-chat-row-time">${ct.online ? (ct.role === 'owner' || ct.role === 'agent' ? 'Live' : 'Online') : ''}</span>
              </div>
              <div class="zy-chat-row-sub">${esc(roleLabel)} · Tap to open chat</div>
            </div>
          </button>
        `;
      }).join('');
    }

    if (!html) {
      let emptyMsg = 'No groups assigned to your account yet.';
      if (state.dockTab === 'channel') {
        emptyMsg = isAgent ? 'No announcement channels yet. Tap "+ Channel" to create one.' : 'No updates posted yet.';
      } else if (state.dockTab === 'groups' && isAgent) {
        emptyMsg = activeTab === 'unread' ? 'All caught up! No unread group messages.' : 'No groups yet. Tap "+ Group" to create one.';
      } else if (isOwner) {
        emptyMsg = activeTab === 'unread' ? 'All caught up! No unread messages.' : 'No agents available yet.';
      } else if (isAgent) {
        if (activeTab === 'unread') emptyMsg = 'All caught up! No unread messages.';
        else if (activeTab === 'requests') emptyMsg = 'No pending number requests right now.';
        else emptyMsg = 'No client chats yet. Tap "New chat" to message a client.';
      } else if (state.dockTab === 'chat') {
        emptyMsg = 'Your assigned agent support chat will appear here.';
      }
      html = `
        <div class="zy-chat-inbox-empty">
          <i class="far ${activeTab === 'unread' ? 'fa-circle-check' : 'fa-comments'}"></i>
          <div>${esc(emptyMsg)}</div>
        </div>
      `;
    }

    listEl.innerHTML = html;

    listEl.querySelectorAll('[data-pin-conv]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePinConversation(Number(btn.dataset.pinConv));
      });
    });
    listEl.querySelectorAll('[data-conv-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        if (e.target.closest('[data-pin-conv]')) return;
        selectConversation(Number(btn.dataset.convId));
      });
    });
    listEl.querySelectorAll('[data-contact-key]').forEach(btn => {
      btn.addEventListener('click', () => openDirectWithContact(btn.dataset.contactKey));
    });
  }

  function updateThreadHeaderSubtitle() {
    const subEl = document.getElementById('zy-chat-thread-sub');
    if (!subEl) return;
    const conv = getActiveConv();
    if (!conv) return;
    const typing = getTypingText(conv.id);
    if (typing) {
      subEl.innerHTML = `<span class="zy-chat-typing-mini">${esc(typing)}</span>`;
      return;
    }
    const hideMembers = Boolean((state.me && state.me.role === 'client') || conv.hide_members);
    if (isChannelConv(conv)) {
      if (hideMembers) {
        subEl.textContent = 'Official channel · announcements';
      } else {
        const subCnt = Math.max(0, (conv.members || []).filter(m => m.role === 'client').length);
        subEl.textContent = `Official channel · announcements · ${subCnt} client${subCnt === 1 ? '' : 's'}`;
      }
    } else if (isGroupConv(conv)) {
      const parts = [];
      if (!hideMembers) {
        const onlineCnt = (conv.members || []).filter(m => m.online).length;
        parts.push(`${(conv.members || []).length} members`);
        if (onlineCnt > 0) parts.push(`${onlineCnt} online`);
      } else {
        parts.push('Group Chat');
      }
      if (conv.schedule_state && conv.schedule_state.enabled && conv.schedule_state.is_closed) {
        parts.push(`🌙 Closed · Reopens ${formatTime12h(conv.schedule_state.open_time)} PKT`);
      } else if (conv.schedule && conv.schedule.enabled) {
        parts.push(`Auto ${formatTime12h(conv.schedule.close_time)}–${formatTime12h(conv.schedule.open_time)} PKT`);
      }
      if (conv.admin_only) parts.push('Only Admin can send');
      subEl.textContent = parts.join(' · ');
    } else if (conv.peer) {
      if (conv.peer.online) {
        const isAdminPeer = conv.peer.role === 'owner' || conv.peer.role === 'agent';
        subEl.innerHTML = isAdminPeer
          ? '<span class="zy-chat-live-sub"><span class="zy-live-mini-dot"></span>Live Online</span>'
          : 'Online';
      } else {
        subEl.textContent = formatLastSeen(conv.peer.last_seen);
      }
    }
  }

  function renderMessagesPane(scrollBottom) {
    const feed = document.getElementById('zy-chat-feed');
    if (!feed) return;
    const conv = getActiveConv();
    if (!conv) return;

    if (state.loadingThread && !state.messagesByConv.has(conv.id)) {
      feed.innerHTML = `
        <div class="zy-chat-skeleton-wrap">
          <div class="zy-chat-skel is-in"></div>
          <div class="zy-chat-skel is-out"></div>
          <div class="zy-chat-skel is-in"></div>
        </div>
      `;
      return;
    }

    const msgs = state.messagesByConv.get(conv.id) || [];
    const isCh = isChannelConv(conv);
    const isGrp = isGroupConv(conv);
    const isMulti = isCh || isGrp;
    feed.classList.toggle('is-channel-feed', isCh);
    feed.classList.toggle('is-group-feed', isGrp);

    if (!msgs.length) {
      feed.innerHTML = `
        <div class="zy-chat-thread-empty">
          <div class="zy-chat-thread-empty-card">
            <i class="fas ${isCh ? 'fa-bullhorn' : 'fa-lock'}"></i>
            <div class="zy-chat-empty-title">${isCh ? esc(conv.title || 'Official Channel') : 'Private Role-Isolated Chat'}</div>
            <div class="zy-chat-empty-desc">
              ${isCh
                ? (conv.can_manage
                    ? 'Post official announcements here. Every post appears as a clean full-width broadcast card.'
                    : 'No announcements posted yet. New updates will appear here automatically.')
                : (isGrp
                    ? 'Messages in this group are private to your Agent and group members.'
                    : 'Send your first message below to start the conversation.')}
            </div>
          </div>
        </div>
      `;
      return;
    }

    let lastDay = '';
    const isGroupAdmin = Boolean(conv.can_manage);
    const isOwnerAdmin = Boolean(state.me && state.me.role === 'owner' && conv.type === 'owner_agent');
    const isAgentAdmin = Boolean(state.me && state.me.role === 'agent' && (conv.can_manage || conv.type === 'agent_client'));
    const chAvaUrl = conv.avatar_url || '';

    const html = msgs.map((m, idx) => {
      const dayLabel = formatDayLabel(m.created_at);
      let divider = '';
      if (dayLabel && dayLabel !== lastDay) {
        lastDay = dayLabel;
        divider = `<div class="zy-chat-day-sep"><span>${esc(dayLabel)}</span></div>`;
      }
      // Centered system status event pill (approved / declined / unallocated — matches video!)
      if (m.system_event && !m.deleted) {
        const tone = m.system_tone === 'success' ? 'is-ok' : (m.system_tone === 'danger' ? 'is-bad' : 'is-info');
        const ico = m.system_tone === 'success' ? 'fa-circle-check' : (m.system_tone === 'danger' ? 'fa-circle-xmark' : 'fa-circle-info');
        return `
          ${divider}
          <div class="zy-lc-sys-pill-row" data-msg-id="${m.id}">
            <div class="zy-lc-sys-pill ${tone}">
              <i class="fas ${ico}"></i>
              <span>${esc(m.body || '')}</span>
            </div>
          </div>
        `;
      }

      const prevMsg = idx > 0 ? msgs[idx - 1] : null;
      const samePrevSender = Boolean(
        !isCh && prevMsg && !prevMsg.system_event && prevMsg.sender_key === m.sender_key &&
        formatDayLabel(prevMsg.created_at) === dayLabel &&
        !prevMsg.deleted && !m.deleted
      );
      const isMine = state.me && m.sender_key === state.me.key;
      const canDelete = !m.deleted && !(isCh && state.me && state.me.role === 'client') && (isMine || isGroupAdmin || isOwnerAdmin || isAgentAdmin);
      const isPinned = Number(conv.pinned_message_id) === Number(m.id);
      const isSelected = state.selectMode && state.selectedMsgIds.has(Number(m.id));
      const canPreviewDeleted = Boolean(m.deleted && m.can_preview_deleted);
      const isPreviewOpen = canPreviewDeleted && state.expandedDeletedIds.has(Number(m.id));
      const isReactOpen = Number(state.reactionPickerMsgId) === Number(m.id);
      const seenMeta = computeLiveAdminSeen(m, conv);

      const hidePeerClientIdentity = Boolean(isMulti && ((state.me && state.me.role === 'client') || conv.hide_members));
      const senderLabel = isGrp && !isMine && !samePrevSender
        ? (() => {
            if (m.sender_role === 'agent') {
              return `<div class="zy-chat-sender is-tight is-admin-tag" style="color:${colorForKey(m.sender_key)};">${esc(m.sender_name)} · Admin</div>`;
            }
            if (hidePeerClientIdentity) {
              const peerIdLabel = m.sender_chat_id ? `ID: ${m.sender_chat_id}` : (m.sender_name || 'Member');
              return `<div class="zy-chat-sender zy-chat-sender-id is-tight" style="color:${colorForKey(m.sender_key)};">${esc(peerIdLabel)}</div>`;
            }
            const idSuffix = m.sender_chat_id ? ` · ID ${m.sender_chat_id}` : '';
            return `<div class="zy-chat-sender is-tight" style="color:${colorForKey(m.sender_key)};">${esc(m.sender_name)}${esc(idSuffix)}</div>`;
          })()
        : '';

      const replyWho = (hidePeerClientIdentity && m.reply_to && m.reply_to.sender_role === 'client')
        ? (m.reply_to.sender_chat_id ? `ID: ${m.reply_to.sender_chat_id}` : (m.reply_to.sender_name || 'Member'))
        : (m.reply_to && m.reply_to.sender_name
            ? (m.reply_to.sender_chat_id && !hidePeerClientIdentity ? `${m.reply_to.sender_name} · ID ${m.reply_to.sender_chat_id}` : m.reply_to.sender_name)
            : 'Message');
      const replyBlock = m.reply_to && !m.deleted
        ? `<div class="zy-chat-quote" data-jump-msg="${m.reply_to.id}">
             <div class="zy-chat-quote-who">${esc(replyWho)}</div>
             <div class="zy-chat-quote-txt">${esc(m.reply_to.body_snippet || '')}</div>
           </div>`
        : '';

      const copyableText = getCopyableMessageText(m);
      const hasCopyable = Boolean(copyableText);

      const actionsHtml = !state.selectMode && !m.deleted && !m._optimistic
        ? `<div class="zy-chat-msg-actions ${isReactOpen ? 'is-force-show' : ''} ${isCh ? 'is-channel-actions' : ''}">
             ${hasCopyable ? `<button type="button" class="zy-chat-act-btn" data-act="copy" data-mid="${m.id}" title="Copy"><i class="far fa-copy"></i></button>` : ''}
             <button type="button" class="zy-chat-act-btn ${isReactOpen ? 'is-active' : ''}" data-act="react" data-mid="${m.id}" title="React"><i class="far fa-face-smile"></i></button>
             ${conv.can_send ? `<button type="button" class="zy-chat-act-btn" data-act="reply" data-mid="${m.id}" title="Reply"><i class="fas fa-reply"></i></button>` : ''}
             ${seenMeta ? `<button type="button" class="zy-chat-act-btn" data-act="seen" data-mid="${m.id}" title="Seen Info (${seenMeta.seen}/${seenMeta.total})"><i class="fas fa-eye"></i></button>` : ''}
             ${isGroupAdmin ? `<button type="button" class="zy-chat-act-btn ${isPinned ? 'is-pinned' : ''}" data-act="pin" data-mid="${m.id}" title="${isPinned ? 'Unpin' : 'Pin message'}"><i class="fas fa-thumbtack"></i></button>` : ''}
             ${canDelete ? `<button type="button" class="zy-chat-act-btn is-del" data-act="del" data-mid="${m.id}" title="Delete"><i class="fas fa-trash-can"></i></button>` : ''}
           </div>`
        : '';

      const canShowPicker = isReactOpen && !m._optimistic && (!m.deleted || hasCopyable);
      const reactTabGrp = EMOJI_GROUPS[state.reactEmojiTab] || EMOJI_GROUPS[0];
      const reactPickerHtml = canShowPicker
        ? `<div class="zy-chat-react-picker ${state.reactEmojiExpanded ? 'is-expanded' : ''} ${isCh ? 'is-left' : (isMine ? 'is-right' : 'is-left')} ${state.reactionPickerBelow ? 'is-below' : ''}" data-react-picker="${m.id}">
             <div class="zy-chat-react-quick-row">
               ${hasCopyable ? `<button type="button" class="zy-chat-react-copy" data-copy-react="${m.id}" title="Copy message"><i class="far fa-copy"></i><span>Copy</span></button>` : ''}
               ${hasCopyable && !m.deleted ? `<span class="zy-chat-react-sep" aria-hidden="true"></span>` : ''}
               ${!m.deleted ? QUICK_REACTIONS.map(em => {
                 const mineActive = Array.isArray(m.reactions_summary) && m.reactions_summary.some(r => r.emoji === em && r.me);
                 return `<button type="button" class="zy-chat-react-opt ${mineActive ? 'is-mine' : ''}" data-pick-react="${m.id}" data-emoji="${em}">${em}</button>`;
               }).join('') : ''}
               ${!m.deleted ? `<button type="button" class="zy-chat-react-more ${state.reactEmojiExpanded ? 'is-active' : ''}" data-open-full-react="${m.id}" title="More emojis"><i class="fas ${state.reactEmojiExpanded ? 'fa-chevron-up' : 'fa-plus'}"></i></button>` : ''}
             </div>
             ${(!m.deleted && state.reactEmojiExpanded) ? `
               <div class="zy-chat-react-full">
                 <div class="zy-chat-react-tabs">
                   ${EMOJI_GROUPS.map((g, i) => `<button type="button" class="zy-chat-react-tab ${i === state.reactEmojiTab ? 'is-active' : ''}" data-rtab="${i}" title="${esc(g.label)}">${g.icon}</button>`).join('')}
                 </div>
                 <div class="zy-chat-react-grid">
                   ${reactTabGrp.items.map(em => `<button type="button" class="zy-chat-react-grid-btn" data-pick-react="${m.id}" data-emoji="${em}">${em}</button>`).join('')}
                 </div>
               </div>
             ` : ''}
           </div>`
        : '';

      const canSwipeReply = Boolean(conv.can_send && !m.deleted && !m._optimistic && !state.selectMode);
      const swipeReplyIcoHtml = canSwipeReply
        ? `<span class="zy-chat-swipe-ico" aria-hidden="true"><i class="fas fa-reply"></i></span>`
        : '';

      const reactionsSummary = !m.deleted && Array.isArray(m.reactions_summary) ? m.reactions_summary : [];
      const canInspectReactInfo = Boolean(isGroupAdmin && isMulti && !m._optimistic);
      const reactionsBarHtml = reactionsSummary.length
        ? `<div class="zy-chat-reactions ${isCh ? 'is-channel-reacts' : (isMine ? 'is-out' : 'is-in')}">
             ${reactionsSummary.map(r => `
               <button type="button" class="zy-chat-react-chip ${r.me ? 'is-mine' : ''}" data-chip-react="${m.id}" data-emoji="${esc(r.emoji)}" title="${canInspectReactInfo ? 'Tap to see who reacted' : 'Tap to react'}">
                 <span class="zy-chat-react-em">${esc(r.emoji)}</span>
                 <span class="zy-chat-react-cnt">${Number(r.count || 1)}</span>
               </button>
             `).join('')}
           </div>`
        : '';

      const hasImage = !m.deleted && m.image && m.image.url;
      const hasMethodCard = Boolean(!m.deleted && m.method_card && typeof m.method_card === 'object');
      const hasReqCard = Boolean(!m.deleted && m.card_meta && typeof m.card_meta === 'object');
      const hasCaption = Boolean(!m.deleted && !hasMethodCard && !hasReqCard && m.body && String(m.body).trim());
      if (!m.deleted && !hasImage && !hasMethodCard && !hasReqCard && !hasCaption) return '';
      const imgOverlayMeta = !isCh && hasImage && !hasCaption && !hasMethodCard && !hasReqCard;

      let methodCardHtml = '';
      if (hasMethodCard) {
        const mc = m.method_card;
        const isClientViewer = String(state.me?.role || '').toLowerCase() === 'client';
        const cd = (typeof window.zyMvFormatCountdown === 'function')
          ? window.zyMvFormatCountdown(mc.expires_at)
          : { expired: Boolean(mc.expired), text: mc.expired ? 'Expired' : 'Active' };
        const isExpiredNow = Boolean(mc.expired) || (isClientViewer && cd.expired);
        const safeLinks = (Array.isArray(mc.links) ? mc.links : [])
          .map(l => {
            const rawUrl = String(l?.url || (typeof l === 'string' ? l : '')).trim();
            const rawLbl = String(l?.label || '').trim();
            const href = (typeof window.zyMvSafeHref === 'function') ? window.zyMvSafeHref(rawUrl) : '';
            const normUrl = rawUrl.replace(/\/+$/, '').toLowerCase();
            const normLbl = rawLbl.replace(/\/+$/, '').toLowerCase();
            const hasCustomLabel = Boolean(rawLbl && normLbl !== normUrl && !/^https?:\/\//i.test(rawLbl));
            return { label: hasCustomLabel ? rawLbl : '', href };
          })
          .filter(l => l.href);

        const fmtDur = (sec) => {
          const s = Math.max(0, Math.round(Number(sec || 0)));
          if (!s) return '';
          const mins = Math.floor(s / 60);
          const rem = s % 60;
          return `${mins}:${String(rem).padStart(2, '0')}`;
        };
        const durText = fmtDur(mc.video_duration_sec);
        const sizeMb = Number(mc.video_size || 0) > 0
          ? `${(Number(mc.video_size) / (1024 * 1024)).toFixed(1)} MB`
          : '';
        const metaBadgeText = durText || sizeMb || 'Video';
        const isPortrait = Number(mc.video_height || 0) > Number(mc.video_width || 0);
        const thumbUrl = String(mc.thumb_url || '').trim();
        const expText = cd.expired ? 'Expired' : `${cd.text} left`;

        if (isExpiredNow) {
          methodCardHtml = `
            <div class="zy-mv-wa-wrap is-expired" data-mv-chat-card="${m.id}">
              <div class="zy-mv-wa-exp-row">
                <span class="zy-mv-wa-title">${esc(mc.app_name || 'App Method')}</span>
                <span class="zy-mv-wa-exp-pill is-expired"><i class="fas fa-lock"></i> Expired</span>
              </div>
              <div class="zy-mv-chat-expired-msg">
                <i class="fas fa-eye-slash"></i> Method access timer ended — automatically hidden.
              </div>
            </div>
          `;
        } else {
          const allUnlabeled = safeLinks.length > 0 && safeLinks.every(l => !l.label);
          const linksHtml = safeLinks.length
            ? `<div class="zy-mv-wa-links">
                 ${allUnlabeled ? `<div class="zy-mv-wa-link-heading">${safeLinks.length === 1 ? 'App link' : 'App links'}</div>` : ''}
                 ${safeLinks.map(l => `
                   <div class="zy-mv-wa-link-item">
                     ${l.label ? `<div class="zy-mv-wa-link-heading">${esc(l.label)}</div>` : ''}
                     <a class="zy-mv-wa-link zy-chat-link" href="${esc(l.href)}" target="_blank" rel="noopener noreferrer">${esc(l.href)}</a>
                   </div>
                 `).join('')}
               </div>`
            : '';

          const videoPosterHtml = mc.has_video
            ? `<div class="zy-mv-wa-media ${isPortrait ? 'is-portrait' : ''}" data-open-mv-player="${m.id}" role="button" tabindex="0" aria-label="Play ${esc(mc.app_name || 'Method')} video">
                 ${thumbUrl ? `<img class="zy-mv-wa-thumb" src="${esc(thumbUrl)}" alt="${esc(mc.app_name || 'Method video')}" loading="lazy" decoding="async" onload="if(this.naturalHeight>this.naturalWidth&&this.parentElement)this.parentElement.classList.add('is-portrait')" onerror="this.style.display='none'">` : ''}
                 <div class="zy-mv-wa-scrim"></div>
                 <span class="zy-mv-wa-exp-overlay ${cd.expired ? 'is-expired' : ''}" data-zy-mv-exp="${esc(mc.expires_at || '')}">
                   <i class="fas fa-hourglass-half"></i> ${esc(cd.expired ? 'Expired for Client' : expText)}
                 </span>
                 <span class="zy-mv-wa-play" aria-hidden="true">
                   <i class="fas fa-play"></i>
                 </span>
                 <span class="zy-mv-wa-dur">
                   <span class="zy-mv-wa-hd">HD</span>
                   <span>${esc(metaBadgeText)}</span>
                 </span>
               </div>`
            : `<div class="zy-mv-wa-exp-row">
                 <span class="zy-mv-wa-exp-pill ${cd.expired ? 'is-expired' : ''}" data-zy-mv-exp="${esc(mc.expires_at || '')}">
                   <i class="fas fa-hourglass-half"></i> ${esc(cd.expired ? 'Expired for Client' : expText)}
                 </span>
               </div>`;

          methodCardHtml = `
            <div class="zy-mv-wa-wrap ${mc.has_video ? 'has-video' : 'no-video'}" data-mv-chat-card="${m.id}" data-mv-exp="${esc(mc.expires_at || '')}">
              ${videoPosterHtml}
              <div class="zy-mv-wa-body">
                <div class="zy-mv-wa-title">${esc(mc.app_name || 'App Method')}</div>
                ${mc.description ? `<div class="zy-mv-wa-caption">${linkifyChatText(mc.description)}</div>` : ''}
                ${linksHtml}
              </div>
            </div>
          `;
        }
      }

      const mediaHtml = hasImage
        ? `<div class="zy-chat-img-wrap ${isCh ? 'is-channel-img' : ''} ${m._optimistic ? 'is-uploading' : ''}" data-open-img="${esc(m.image.url)}" data-img-mid="${m.id}">
             <img class="zy-chat-img" src="${esc(m.image.url)}" alt="${esc(m.body || 'Photo')}" loading="lazy" decoding="async">
             ${m._optimistic ? `
               <div class="zy-chat-img-progress">
                 <div class="zy-chat-img-prog-track"><div class="zy-chat-img-prog-fill" data-upload-bar="${m.id}" style="width:${Number(m._uploadProgress || 10)}%;"></div></div>
                 <span class="zy-chat-img-prog-pct" data-upload-pct="${m.id}">${Number(m._uploadProgress || 10)}%</span>
               </div>
             ` : ''}
           </div>`
        : '';

      let textHtml = '';
      if (m.deleted) {
        if (canPreviewDeleted) {
          const prevImg = m.deleted_preview_image && m.deleted_preview_image.url ? m.deleted_preview_image : null;
          const prevBody = typeof m.deleted_preview_body === 'string' ? m.deleted_preview_body.trim() : '';
          textHtml = `
            <div class="zy-chat-del-audit">
              <div class="zy-chat-del-head">
                <span class="zy-chat-del-lbl"><i class="fas fa-ban"></i> Deleted by sender</span>
                <button type="button" class="zy-chat-del-toggle" data-toggle-del-preview="${m.id}">
                  <i class="fas ${isPreviewOpen ? 'fa-eye-slash' : 'fa-eye'}"></i>
                  <span>${isPreviewOpen ? 'Hide' : 'Preview'}</span>
                </button>
              </div>
              ${isPreviewOpen ? `
                <div class="zy-chat-del-preview-box">
                  <div class="zy-chat-del-preview-tag">Original message</div>
                  ${prevImg ? `<div class="zy-chat-img-wrap" data-open-del-img="${esc(prevImg.url)}" data-img-mid="${m.id}" style="margin-bottom:${prevBody ? '6px' : '0'};"><img class="zy-chat-img" src="${esc(prevImg.url)}" alt="Deleted photo" loading="lazy" decoding="async"></div>` : ''}
                  ${prevBody ? `<div class="zy-chat-del-preview-txt">${linkifyChatText(prevBody)}</div>` : (!prevImg ? '<div class="zy-chat-del-preview-txt" style="opacity:.7;">(Empty message)</div>' : '')}
                </div>
              ` : ''}
            </div>`;
        } else {
          textHtml = `<div class="zy-chat-text"><i class="fas fa-ban"></i> This message was deleted</div>`;
        }
      } else if (hasCaption) {
        textHtml = `<div class="${isCh ? 'zy-ch-post-body' : 'zy-chat-text'}">${linkifyChatText(m.body)}</div>`;
      }

      const autoBadgeHtml = m.is_auto_schedule && !m.deleted
        ? `<div class="zy-chat-auto-tag ${m.auto_type === 'night_close' ? 'is-night' : 'is-morning'}">
             <i class="fas ${m.auto_type === 'night_close' ? 'fa-moon' : 'fa-sun'}"></i>
             <span>${m.auto_type === 'night_close' ? 'Scheduled Quiet Hours' : 'Auto Morning Opening'}</span>
           </div>`
        : '';

      const selectCheckboxHtml = state.selectMode && !m._optimistic
        ? `<label class="zy-chat-sel-chk-wrap" title="Select message">
             <input type="checkbox" class="zy-chat-sel-chk" data-sel-mid="${m.id}" ${isSelected ? 'checked' : ''}>
           </label>`
        : '';

      const seenPillHtml = seenMeta
        ? `<button type="button" class="zy-chat-seen-pill" data-open-seen="${m.id}" title="Seen by ${seenMeta.seen} of ${seenMeta.total} members — click for details">
             <i class="fas fa-eye"></i> ${seenMeta.seen}/${seenMeta.total}
           </button>`
        : '';

      // Official Channel: 100% Full-Width Rounded White Post Card (Screenshot 1)
      if (isCh) {
        return `
          ${divider}
          <div class="zy-chat-msg-row is-channel-post ${state.selectMode ? 'is-selectable' : ''} ${isSelected ? 'is-selected' : ''} ${reactionsSummary.length ? 'has-reactions' : ''} ${canShowPicker ? 'has-react-open' : ''}" data-msg-id="${m.id}">
            ${swipeReplyIcoHtml}
            ${selectCheckboxHtml}
            <div class="zy-ch-post-wrap">
              ${reactPickerHtml}
              <article class="zy-ch-post-card ${m.deleted ? 'is-deleted' : ''}">
                ${actionsHtml}
                <div class="zy-ch-post-head">
                  <div class="zy-ch-post-author">
                    <div class="zy-chat-ava is-sm is-channel ${chAvaUrl ? 'has-img' : ''}" style="--ava-bg:#1d72f3;">
                      ${renderAvatarInner(chAvaUrl, conv.title, false, false, true)}
                    </div>
                    <span class="zy-ch-post-title">${esc(conv.title || 'Channel')}</span>
                    ${renderVerifiedCheckSvg('card')}
                    ${isPinned ? '<span class="zy-chat-pin-ico" title="Pinned"><i class="fas fa-thumbtack"></i></span>' : ''}
                  </div>
                  <div class="zy-ch-post-time-wrap">
                    ${seenPillHtml}
                    <span class="zy-ch-post-time">${esc(formatTime(m.created_at))}</span>
                  </div>
                </div>
                ${replyBlock}
                ${mediaHtml}
                ${methodCardHtml}
                ${textHtml}
              </article>
              ${reactionsBarHtml}
            </div>
          </div>
        `;
      }

      // Inline Number / Payment Request Card (ZERO .txt attachments!)
      if (hasReqCard) {
        const reqCardHtml = buildInlineRequestCardHtml(m, conv);
        return `
          ${divider}
          <div class="zy-chat-msg-row zy-lc-card-row ${isMine ? 'is-out' : 'is-in'}" data-msg-id="${m.id}">
            ${reqCardHtml}
          </div>
        `;
      }

      // Direct & Group: Spacious Blue/White Rounded Bubbles (Screenshot 2)
      return `
        ${divider}
        <div class="zy-chat-msg-row ${isMine ? 'is-out' : 'is-in'} ${samePrevSender ? 'is-grouped' : ''} ${state.selectMode ? 'is-selectable' : ''} ${isSelected ? 'is-selected' : ''} ${reactionsSummary.length ? 'has-reactions' : ''} ${canShowPicker ? 'has-react-open' : ''}" data-msg-id="${m.id}">
          ${swipeReplyIcoHtml}
          ${selectCheckboxHtml}
          <div class="zy-chat-bubble-col ${isMine ? 'is-out' : 'is-in'}">
            ${reactPickerHtml}
            <div class="zy-chat-bubble ${isMine ? 'is-out' : 'is-in'} ${samePrevSender ? 'is-grouped' : ''} ${m.deleted ? 'is-deleted' : ''} ${canPreviewDeleted ? 'has-del-preview' : ''} ${hasImage ? 'has-image' : ''} ${hasMethodCard ? 'has-method-card' : ''} ${imgOverlayMeta ? 'is-img-only' : ''} ${m.is_auto_schedule ? 'is-auto-sched' : ''}">
              ${actionsHtml}
              ${autoBadgeHtml}
              ${senderLabel}
              ${replyBlock}
              ${mediaHtml}
              ${methodCardHtml}
              ${textHtml}
              <div class="zy-chat-meta ${imgOverlayMeta ? 'is-img-overlay' : ''}">
                ${isPinned ? '<span class="zy-chat-pin-ico" title="Pinned"><i class="fas fa-thumbtack"></i></span>' : ''}
                ${seenPillHtml}
                <span class="zy-chat-ts">${esc(formatTime(m.created_at))}</span>
                ${computeTickHtml(m, conv)}
              </div>
            </div>
            ${reactionsBarHtml}
          </div>
        </div>
      `;
    }).join('');

    feed.innerHTML = html;

    // Bind selection mode toggling
    if (state.selectMode) {
      feed.querySelectorAll('.zy-chat-msg-row[data-msg-id]').forEach(row => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('[data-toggle-del-preview]')) return;
          const mid = Number(row.dataset.msgId);
          if (!mid) return;
          const chk = row.querySelector('.zy-chat-sel-chk');
          if (e.target !== chk) {
            if (state.selectedMsgIds.has(mid)) state.selectedMsgIds.delete(mid);
            else state.selectedMsgIds.add(mid);
            if (chk) chk.checked = state.selectedMsgIds.has(mid);
          } else {
            if (chk.checked) state.selectedMsgIds.add(mid);
            else state.selectedMsgIds.delete(mid);
          }
          row.classList.toggle('is-selected', state.selectedMsgIds.has(mid));
          updateSelectBarUi();
        });
      });
    }

    // Ensure clicking any chat/group link opens cleanly in a new tab (and blocks accidental open in selectMode)
    feed.querySelectorAll('a.zy-chat-link').forEach(linkEl => {
      linkEl.addEventListener('click', (e) => {
        if (state.selectMode) {
          e.preventDefault();
          return;
        }
        e.stopPropagation();
      });
    });

    // Bind upline deleted-message preview toggles
    feed.querySelectorAll('[data-toggle-del-preview]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = Number(btn.dataset.toggleDelPreview);
        if (state.expandedDeletedIds.has(mid)) state.expandedDeletedIds.delete(mid);
        else state.expandedDeletedIds.add(mid);
        const prevScroll = feed.scrollTop;
        renderMessagesPane(false);
        feed.scrollTop = prevScroll;
      });
    });

    // Bind deleted-preview photo lightbox zoom
    feed.querySelectorAll('[data-open-del-img]').forEach(wrap => {
      wrap.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = Number(wrap.dataset.imgMid);
        const target = msgs.find(x => Number(x.id) === mid);
        openImageLightbox(
          wrap.dataset.openDelImg,
          target ? (target.deleted_preview_body || 'Deleted photo') : 'Deleted photo',
          target ? `${target.sender_name || ''} (Deleted)` : 'Deleted',
          target ? `${formatDayLabel(target.created_at)} · ${formatTime(target.created_at)}` : ''
        );
      });
    });

    // Bind photo lightbox zoom
    feed.querySelectorAll('[data-open-img]').forEach(wrap => {
      wrap.addEventListener('click', (e) => {
        if (state.selectMode || wrap.classList.contains('is-uploading') || Date.now() < state.ignoreOutsideClickUntil) return;
        e.stopPropagation();
        const mid = Number(wrap.dataset.imgMid);
        const target = msgs.find(x => Number(x.id) === mid);
        openImageLightbox(
          wrap.dataset.openImg,
          target ? (target.body || '') : '',
          target ? (target.sender_name || '') : '',
          target ? `${formatDayLabel(target.created_at)} · ${formatTime(target.created_at)}` : ''
        );
      });
    });

    // Bind Protected Method Video Card playback
    feed.querySelectorAll('[data-open-mv-player]').forEach(btn => {
      const openMvPlayer = (e) => {
        if (state.selectMode || Date.now() < state.ignoreOutsideClickUntil) return;
        e.stopPropagation();
        const mid = Number(btn.dataset.openMvPlayer);
        const target = msgs.find(x => Number(x.id) === mid);
        const mc = target && target.method_card;
        if (!mc || typeof window.zyOpenSecureMethodPlayer !== 'function') return;
        const isAgentSelf = String(state.me?.role || '').toLowerCase() === 'agent';
        window.zyOpenSecureMethodPlayer({
          grantId: mc.grant_id,
          methodId: mc.method_id,
          appName: mc.app_name,
          description: mc.description,
          links: mc.links,
          expiresAt: mc.expires_at,
          isAgentPreview: isAgentSelf,
          onExpired: () => renderMessagesPane(false)
        });
      };
      btn.addEventListener('click', openMvPlayer);
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openMvPlayer(e);
        }
      });
    });
    startMethodCardCountdownTick();

    // Bind quote jump
    feed.querySelectorAll('[data-jump-msg]').forEach(el => {
      el.addEventListener('click', () => {
        if (state.selectMode || Date.now() < state.ignoreOutsideClickUntil) return;
        jumpToMessage(Number(el.dataset.jumpMsg));
      });
    });

    // Bind Admin Seen Info pill
    feed.querySelectorAll('[data-open-seen]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openMessageSeenModal(conv.id, Number(btn.dataset.openSeen));
      });
    });

    // Bind quick reaction picker buttons, copy action & existing reaction chips
    feed.querySelectorAll('[data-copy-react]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = Number(btn.dataset.copyReact);
        const target = msgs.find(x => Number(x.id) === mid);
        if (target) copyChatMessageText(target, btn);
      });
    });
    feed.querySelectorAll('[data-pick-react]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.reactEmojiExpanded = false;
        toggleMessageReaction(conv.id, Number(btn.dataset.pickReact), btn.dataset.emoji);
      });
    });
    feed.querySelectorAll('[data-open-full-react]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.reactEmojiExpanded = !state.reactEmojiExpanded;
        state.ignoreOutsideClickUntil = Date.now() + 300;
        const prevScroll = feed.scrollTop;
        renderMessagesPane(false);
        feed.scrollTop = prevScroll;
      });
    });
    feed.querySelectorAll('[data-rtab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.reactEmojiTab = Number(btn.dataset.rtab) || 0;
        state.ignoreOutsideClickUntil = Date.now() + 300;
        const prevScroll = feed.scrollTop;
        renderMessagesPane(false);
        feed.scrollTop = prevScroll;
      });
    });
    feed.querySelectorAll('[data-chip-react]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.selectMode) return;
        const mid = Number(btn.dataset.chipReact);
        const emoji = btn.dataset.emoji || '';
        if (isGroupAdmin && isMulti) {
          openMessageSeenModal(conv.id, mid, 'reactions', emoji || 'all');
          return;
        }
        toggleMessageReaction(conv.id, mid, emoji);
      });
    });

    // Bind actions
    feed.querySelectorAll('.zy-chat-act-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = Number(btn.dataset.mid);
        const act = btn.dataset.act;
        const target = msgs.find(x => Number(x.id) === mid);
        if (act === 'copy' && target) {
          copyChatMessageText(target, btn);
        } else if (act === 'react') {
          if (Number(state.reactionPickerMsgId) === mid) {
            state.reactionPickerMsgId = null;
            state.reactionPickerBelow = false;
            const prevScroll = feed.scrollTop;
            renderMessagesPane(false);
            feed.scrollTop = prevScroll;
          } else {
            const anchorEl = btn.closest('.zy-chat-bubble, .zy-ch-post-card') || btn;
            openReactionPickerForMessage(mid, anchorEl, false);
          }
        } else if (act === 'seen') {
          openMessageSeenModal(conv.id, mid);
        } else if (act === 'reply' && target) {
          activateReplyToMessage(target);
        } else if (act === 'pin') {
          const isAlreadyPinned = Number(conv.pinned_message_id) === mid;
          pinMessage(conv.id, isAlreadyPinned ? null : mid);
        } else if (act === 'del') {
          deleteMessage(conv.id, mid);
        }
      });
    });

    // Bind Inline Request Card actions (Accept & Allocate / Decline)
    bindInlineRequestCardEvents(feed, conv);

    // Bind WhatsApp-style Long-Press Emoji & Copy Bar + Swipe-to-Reply Gestures
    if (!state.selectMode) {
      bindMessageGestures(feed, conv, msgs);
    }

    // Track scroll position for floating scroll-to-bottom button
    const scrollBtn = document.getElementById('zy-lc-scroll-bottom');
    if (scrollBtn) {
      const updateBtn = () => {
        const dist = feed.scrollHeight - feed.scrollTop - feed.clientHeight;
        scrollBtn.classList.toggle('is-visible', dist > 160);
      };
      feed.onscroll = updateBtn;
      scrollBtn.onclick = () => {
        feed.scrollTo({ top: feed.scrollHeight, behavior: 'smooth' });
      };
      updateBtn();
    }

    if (scrollBottom) {
      requestAnimationFrame(() => {
        feed.scrollTop = feed.scrollHeight;
      });
    }
  }

  function triggerSubtleHaptic(ms) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(ms || 14);
    } catch (_) {}
  }

  function getCopyableMessageText(m) {
    if (!m || m._optimistic) return '';
    if (m.deleted) {
      if (m.can_preview_deleted && state.expandedDeletedIds.has(Number(m.id)) && typeof m.deleted_preview_body === 'string') {
        return m.deleted_preview_body.trim();
      }
      return '';
    }
    if (m.method_card && typeof m.method_card === 'object') {
      const mc = m.method_card;
      const isClientViewer = String(state.me?.role || '').toLowerCase() === 'client';
      const cd = (typeof window.zyMvFormatCountdown === 'function')
        ? window.zyMvFormatCountdown(mc.expires_at)
        : { expired: Boolean(mc.expired) };
      if (Boolean(mc.expired) || (isClientViewer && cd.expired)) return '';
      const parts = [];
      if (mc.app_name && String(mc.app_name).trim()) parts.push(String(mc.app_name).trim());
      if (mc.description && String(mc.description).trim()) parts.push(String(mc.description).trim());
      if (Array.isArray(mc.links)) {
        mc.links.forEach(l => {
          const rawUrl = String(l?.url || (typeof l === 'string' ? l : '')).trim();
          const href = (typeof window.zyMvSafeHref === 'function') ? window.zyMvSafeHref(rawUrl) : rawUrl;
          if (href) parts.push(href);
        });
      }
      return parts.join('\n').trim();
    }
    return String(m.body || '').trim();
  }

  function fallbackCopyPlainText(text) {
    let copied = false;
    let ta = null;
    try {
      ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('aria-hidden', 'true');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0.01';
      ta.style.fontSize = '16px';
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (_) {}
      copied = Boolean(document.execCommand && document.execCommand('copy'));
    } catch (_) {
      copied = false;
    } finally {
      try { if (ta && ta.parentNode) ta.parentNode.removeChild(ta); } catch (_) {}
    }
    if (!copied && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
    }
    return copied;
  }

  function copyChatMessageText(target, anchorEl) {
    const text = getCopyableMessageText(target);
    if (!text) {
      if (typeof toast === 'function') toast('No text available to copy', 'warning');
      return;
    }

    const onCopiedSuccess = () => {
      if (state.reactionPickerMsgId != null) {
        state.reactionPickerMsgId = null;
        state.reactionPickerBelow = false;
        const feed = document.getElementById('zy-chat-feed');
        const prevScroll = feed ? feed.scrollTop : null;
        renderMessagesPane(false);
        if (feed && prevScroll != null) feed.scrollTop = prevScroll;
      }
      const row = document.querySelector(`.zy-chat-msg-row[data-msg-id="${target.id}"]`);
      if (row) {
        row.classList.remove('is-copied-flash');
        void row.offsetWidth;
        row.classList.add('is-copied-flash');
        setTimeout(() => row.classList.remove('is-copied-flash'), 1100);
      }
      triggerSubtleHaptic(18);
      if (typeof toast === 'function') toast('Message copied!', 'success');
    };

    const res = (typeof window.zySyncCopyText === 'function')
      ? window.zySyncCopyText(text, anchorEl)
      : fallbackCopyPlainText(text);

    if (res && typeof res.then === 'function') {
      res.then(ok => {
        if (ok) onCopiedSuccess();
        else if (typeof toast === 'function') toast('Unable to copy message', 'error');
      });
    } else if (res) {
      onCopiedSuccess();
    } else if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(() => onCopiedSuccess()).catch(() => {
        if (typeof toast === 'function') toast('Unable to copy message', 'error');
      });
    } else {
      if (typeof toast === 'function') toast('Unable to copy message', 'error');
    }
  }

  function activateReplyToMessage(target) {
    if (!target || target.deleted || target._optimistic) return;
    const conv = getActiveConv();
    if (!conv || !conv.can_send) return;
    const replyBody = target.image
      ? (target.body ? `📷 ${target.body}` : '📷 Photo')
      : target.body;
    state.replyTo = { id: target.id, sender_name: target.sender_name, body: replyBody };
    if (state.reactionPickerMsgId != null) {
      state.reactionPickerMsgId = null;
      state.reactionPickerBelow = false;
      const feed = document.getElementById('zy-chat-feed');
      const prevScroll = feed ? feed.scrollTop : null;
      renderMessagesPane(false);
      if (feed && prevScroll != null) feed.scrollTop = prevScroll;
    }
    renderReplyStrip();
    const strip = document.getElementById('zy-chat-reply-strip');
    if (strip) {
      strip.classList.remove('is-pop');
      void strip.offsetWidth;
      strip.classList.add('is-pop');
    }
    const inp = document.getElementById('zy-chat-input');
    if (inp) inp.focus();
  }

  function openReactionPickerForMessage(mid, anchorEl, fromLongPress) {
    const feed = document.getElementById('zy-chat-feed');
    if (!feed) return;
    let placeBelow = false;
    try {
      if (anchorEl) {
        const aRect = anchorEl.getBoundingClientRect();
        const fRect = feed.getBoundingClientRect();
        if ((aRect.top - fRect.top) < 76) placeBelow = true;
      }
    } catch (_) {}
    state.reactionPickerMsgId = Number(mid);
    state.reactionPickerBelow = placeBelow;
    state.reactEmojiExpanded = false;
    if (fromLongPress) {
      state.ignoreOutsideClickUntil = Date.now() + 500;
      const extendOnRelease = () => {
        state.ignoreOutsideClickUntil = Date.now() + 420;
      };
      window.addEventListener('touchend', extendOnRelease, { once: true, capture: true, passive: true });
      window.addEventListener('mouseup', extendOnRelease, { once: true, capture: true });
      triggerSubtleHaptic(14);
      try {
        const sel = window.getSelection && window.getSelection();
        if (sel && sel.removeAllRanges) sel.removeAllRanges();
      } catch (_) {}
    }
    const prevScroll = feed.scrollTop;
    renderMessagesPane(false);
    feed.scrollTop = prevScroll;
  }

  function bindMessageGestures(feed, conv, msgs) {
    const LONG_PRESS_TOUCH_MS = 360;
    const LONG_PRESS_MOUSE_MS = 400;
    const MOVE_CANCEL_PX = 9;
    const SWIPE_LOCK_PX = 11;
    const SWIPE_TRIGGER_PX = 48;
    const SWIPE_MAX_PX = 72;

    const msgById = new Map();
    msgs.forEach(m => { if (m && m.id != null) msgById.set(Number(m.id), m); });

    const isInteractiveControl = (el) => Boolean(
      el && el.closest('button, a, input, textarea, select, label, .zy-chat-react-picker, .zy-chat-react-chip, .zy-chat-msg-actions, .zy-chat-seen-pill, .zy-chat-del-toggle')
    );

    const calcDampedOffset = (rawDx) => {
      const abs = Math.abs(rawDx);
      const damped = abs <= 52 ? abs : 52 + (abs - 52) * 0.25;
      return Math.min(SWIPE_MAX_PX, damped) * (rawDx >= 0 ? 1 : -1);
    };

    feed.querySelectorAll('.zy-chat-msg-row[data-msg-id]').forEach(row => {
      const mid = Number(row.dataset.msgId);
      const target = msgById.get(mid);
      const canLongPressCopyDeleted = Boolean(target && target.deleted && getCopyableMessageText(target));
      if (!target || target._optimistic || (target.deleted && !canLongPressCopyDeleted)) return;

      const bubbleEl = row.querySelector('.zy-chat-bubble, .zy-ch-post-card');
      const slideEl = row.querySelector('.zy-chat-bubble-col, .zy-ch-post-wrap');
      const swipeIco = row.querySelector('.zy-chat-swipe-ico');
      const isOut = row.classList.contains('is-out');
      const canReply = Boolean(conv && conv.can_send && !target.deleted && slideEl && swipeIco);
      if (!bubbleEl) return;

      let pressTimer = null;
      let holdVisualTimer = null;
      let longPressFired = false;

      let swipeActive = false;
      let swipeLockedDir = null; // 'h' | 'v' | null
      let swipeArmed = false;
      let swipeRawDx = 0;
      let startX = 0;
      let startY = 0;

      const clearPressTimers = () => {
        if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
        if (holdVisualTimer) { clearTimeout(holdVisualTimer); holdVisualTimer = null; }
        bubbleEl.classList.remove('is-longpress-holding');
      };

      const resetSwipeVisual = (animate) => {
        if (slideEl) {
          if (animate) {
            slideEl.classList.add('is-swipe-returning');
            setTimeout(() => { slideEl.classList.remove('is-swipe-returning'); }, 240);
          } else {
            slideEl.classList.remove('is-swipe-returning');
          }
          slideEl.style.transform = '';
        }
        row.classList.remove('is-swiping');
        if (swipeIco) {
          swipeIco.style.opacity = '';
          swipeIco.style.transform = '';
          swipeIco.classList.remove('is-armed', 'is-right');
        }
      };

      const updateSwipeVisual = (rawDx) => {
        if (!slideEl || !swipeIco) return;
        const clamped = calcDampedOffset(rawDx);
        const absRaw = Math.abs(rawDx);
        const progress = Math.min(1, absRaw / SWIPE_TRIGGER_PX);
        const armedNow = absRaw >= SWIPE_TRIGGER_PX;

        slideEl.classList.remove('is-swipe-returning');
        slideEl.style.transform = `translate3d(${clamped.toFixed(1)}px, 0, 0)`;

        swipeIco.classList.toggle('is-right', clamped < 0);
        swipeIco.classList.toggle('is-armed', armedNow);
        const scale = armedNow ? 1.1 : (0.5 + progress * 0.5);
        swipeIco.style.opacity = String(Math.min(1, progress * 1.15).toFixed(2));
        swipeIco.style.transform = `translateY(-50%) scale(${scale.toFixed(2)})`;

        if (armedNow && !swipeArmed) {
          swipeArmed = true;
          triggerSubtleHaptic(16);
        } else if (!armedNow && swipeArmed) {
          swipeArmed = false;
        }
      };

      const isAllowedSwipeDx = (dx) => {
        // Incoming & Channel: slide right; Outgoing: slide right (WhatsApp) OR slide left (inward)
        if (isOut) return dx !== 0;
        return dx > 0;
      };

      // Suppress mobile native long-press menu when our emoji reaction bar triggered
      row.addEventListener('contextmenu', (e) => {
        if (longPressFired || Date.now() < state.ignoreOutsideClickUntil + 160) {
          e.preventDefault();
        }
      });

      // ── Touch Gestures (Mobile / Tablet): Long-Press Emoji Bar + Swipe-to-Reply ──
      row.addEventListener('touchstart', (e) => {
        if (state.selectMode || !e.touches || e.touches.length !== 1) return;
        if (isInteractiveControl(e.target)) return;

        const t = e.touches[0];
        startX = t.clientX;
        startY = t.clientY;
        longPressFired = false;
        swipeActive = false;
        swipeLockedDir = null;
        swipeArmed = false;
        swipeRawDx = 0;

        const startedInsideBubble = Boolean(e.target && e.target.closest('.zy-chat-bubble, .zy-ch-post-card'));
        if (startedInsideBubble) {
          holdVisualTimer = setTimeout(() => {
            if (!swipeActive) bubbleEl.classList.add('is-longpress-holding');
          }, 90);
          pressTimer = setTimeout(() => {
            longPressFired = true;
            clearPressTimers();
            openReactionPickerForMessage(mid, bubbleEl, true);
          }, LONG_PRESS_TOUCH_MS);
        }
      }, { passive: true });

      row.addEventListener('touchmove', (e) => {
        if (!e.touches || e.touches.length !== 1) {
          clearPressTimers();
          return;
        }
        const t = e.touches[0];
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;

        if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
          clearPressTimers();
        }
        if (longPressFired || !canReply) return;

        if (!swipeLockedDir) {
          if (Math.abs(dy) > SWIPE_LOCK_PX && Math.abs(dy) >= Math.abs(dx) * 1.1) {
            swipeLockedDir = 'v';
            return;
          }
          if (Math.abs(dx) > SWIPE_LOCK_PX && Math.abs(dx) > Math.abs(dy) * 1.25 && isAllowedSwipeDx(dx)) {
            swipeLockedDir = 'h';
            swipeActive = true;
            row.classList.add('is-swiping');
          }
        }

        if (swipeLockedDir === 'h' && swipeActive) {
          if (e.cancelable) e.preventDefault();
          const effectiveDx = isOut ? dx : Math.max(0, dx);
          swipeRawDx = effectiveDx;
          updateSwipeVisual(effectiveDx);
        }
      }, { passive: false });

      const finishTouch = () => {
        clearPressTimers();
        if (swipeActive) {
          const shouldReply = swipeArmed && Math.abs(swipeRawDx) >= SWIPE_TRIGGER_PX;
          swipeActive = false;
          swipeLockedDir = null;
          swipeArmed = false;
          swipeRawDx = 0;
          resetSwipeVisual(true);
          state.ignoreOutsideClickUntil = Date.now() + 360;
          if (shouldReply) {
            activateReplyToMessage(target);
          }
        } else {
          swipeLockedDir = null;
        }
      };

      row.addEventListener('touchend', finishTouch, { passive: true });
      row.addEventListener('touchcancel', () => {
        clearPressTimers();
        if (swipeActive) {
          swipeActive = false;
          swipeLockedDir = null;
          swipeArmed = false;
          swipeRawDx = 0;
          resetSwipeVisual(true);
        }
      }, { passive: true });

      // ── Mouse Gestures (Desktop): Hold-to-React + Non-Text Horizontal Slide-to-Reply ──
      row.addEventListener('mousedown', (e) => {
        if (state.selectMode || e.button !== 0) return;
        if (isInteractiveControl(e.target)) return;

        startX = e.clientX;
        startY = e.clientY;
        longPressFired = false;
        swipeActive = false;
        swipeLockedDir = null;
        swipeArmed = false;
        swipeRawDx = 0;

        const startedInsideBubble = Boolean(e.target && e.target.closest('.zy-chat-bubble, .zy-ch-post-card'));
        const startedOnSelectableText = Boolean(e.target && e.target.closest('.zy-chat-text, .zy-ch-post-body, .zy-chat-del-preview-txt'));

        if (startedInsideBubble) {
          holdVisualTimer = setTimeout(() => {
            if (!swipeActive) bubbleEl.classList.add('is-longpress-holding');
          }, 110);
          pressTimer = setTimeout(() => {
            longPressFired = true;
            clearPressTimers();
            openReactionPickerForMessage(mid, bubbleEl, true);
          }, LONG_PRESS_MOUSE_MS);
        }

        const onMouseMove = (me) => {
          const dx = me.clientX - startX;
          const dy = me.clientY - startY;
          if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
            clearPressTimers();
          }
          if (longPressFired || !canReply || startedOnSelectableText) return;

          if (!swipeLockedDir) {
            if (Math.abs(dy) > SWIPE_LOCK_PX && Math.abs(dy) >= Math.abs(dx) * 1.1) {
              swipeLockedDir = 'v';
              return;
            }
            if (Math.abs(dx) > SWIPE_LOCK_PX && Math.abs(dx) > Math.abs(dy) * 1.35 && isAllowedSwipeDx(dx)) {
              swipeLockedDir = 'h';
              swipeActive = true;
              row.classList.add('is-swiping');
            }
          }

          if (swipeLockedDir === 'h' && swipeActive) {
            me.preventDefault();
            const effectiveDx = isOut ? dx : Math.max(0, dx);
            swipeRawDx = effectiveDx;
            updateSwipeVisual(effectiveDx);
          }
        };

        const onMouseUp = () => {
          window.removeEventListener('mousemove', onMouseMove);
          window.removeEventListener('mouseup', onMouseUp);
          clearPressTimers();
          if (swipeActive) {
            const shouldReply = swipeArmed && Math.abs(swipeRawDx) >= SWIPE_TRIGGER_PX;
            swipeActive = false;
            swipeLockedDir = null;
            swipeArmed = false;
            swipeRawDx = 0;
            resetSwipeVisual(true);
            state.ignoreOutsideClickUntil = Date.now() + 360;
            if (shouldReply) {
              activateReplyToMessage(target);
            }
          } else {
            swipeLockedDir = null;
          }
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
      });
    });
  }

  function jumpToMessage(msgId) {
    const row = document.querySelector(`.zy-chat-msg-row[data-msg-id="${msgId}"]`);
    if (!row) return;
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.add('is-flash');
    setTimeout(() => row.classList.remove('is-flash'), 1400);
  }

  function renderReplyStrip() {
    const el = document.getElementById('zy-chat-reply-strip');
    if (!el) return;
    if (!state.replyTo) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.style.display = 'flex';
    el.innerHTML = `
      <div class="zy-chat-reply-bar">
        <div class="zy-chat-reply-who">Replying to ${esc(state.replyTo.sender_name)}</div>
        <div class="zy-chat-reply-txt">${esc(String(state.replyTo.body || '').slice(0, 120))}</div>
      </div>
      <button type="button" class="zy-chat-icon-btn" id="zy-chat-reply-cancel" aria-label="Cancel reply"><i class="fas fa-times"></i></button>
    `;
    const cancel = document.getElementById('zy-chat-reply-cancel');
    if (cancel) cancel.addEventListener('click', () => { state.replyTo = null; renderReplyStrip(); });
  }

  function renderEmojiPopover() {
    const el = document.getElementById('zy-chat-emoji-pop');
    if (!el) return;
    if (!state.emojiOpen) {
      el.style.display = 'none';
      return;
    }
    const grp = EMOJI_GROUPS[state.emojiTab] || EMOJI_GROUPS[0];
    el.style.display = 'flex';
    el.innerHTML = `
      <div class="zy-chat-emoji-tabs">
        ${EMOJI_GROUPS.map((g, i) => `<button type="button" class="zy-chat-emoji-tab ${i === state.emojiTab ? 'is-active' : ''}" data-etab="${i}">${g.icon} ${esc(g.label)}</button>`).join('')}
      </div>
      <div class="zy-chat-emoji-grid">
        ${grp.items.map(em => `<button type="button" class="zy-chat-emoji-btn" data-em="${em}">${em}</button>`).join('')}
      </div>
    `;
    el.querySelectorAll('[data-etab]').forEach(b => {
      b.addEventListener('click', () => { state.emojiTab = Number(b.dataset.etab); renderEmojiPopover(); });
    });
    el.querySelectorAll('[data-em]').forEach(b => {
      b.addEventListener('click', () => {
        const inp = document.getElementById('zy-chat-input');
        if (!inp) return;
        const em = b.dataset.em;
        const start = inp.selectionStart || inp.value.length;
        const end = inp.selectionEnd || inp.value.length;
        inp.value = inp.value.slice(0, start) + em + inp.value.slice(end);
        saveDraft(state.activeConvId, inp.value);
        inp.focus();
        inp.setSelectionRange(start + em.length, start + em.length);
      });
    });
  }

  function renderGroupDrawerHtml(conv) {
    if (!state.drawerOpen || !conv || !isGroupOrChannel(conv)) return '';
    const isAdmin = Boolean(conv.can_manage);
    const isCh = isChannelConv(conv);
    const hideMembers = Boolean((state.me && state.me.role === 'client') || conv.hide_members);
    if (hideMembers && !isAdmin) return '';
    const memberKeys = new Set(conv.participants || []);
    const addableClients = isAdmin
      ? state.contacts
          .filter(c => c.role === 'client' && !memberKeys.has(c.key))
          .sort((a, b) => String(a.display_name || a.username || '').localeCompare(String(b.display_name || b.username || ''), undefined, { sensitivity: 'base' }))
      : [];
    const entityLabel = isCh ? 'Announcement Channel' : 'Group';
    const avaUrl = conv.avatar_url || '';

    return `
      <aside class="zy-chat-drawer" aria-label="${esc(entityLabel)} Settings">
        <div class="zy-chat-drawer-head">
          <span>${isAdmin ? `${entityLabel} Settings` : `${entityLabel} Info`}</span>
          <button type="button" class="zy-chat-icon-btn" id="zy-gd-close" aria-label="Close"><i class="fas fa-times"></i></button>
        </div>
        <div class="zy-chat-drawer-body">
          ${isAdmin ? `
            <div class="zy-gd-section">
              <div class="zy-gd-label">${isCh ? 'Channel Photo' : 'Group Photo'}</div>
              <div class="zy-gd-ava-row">
                <div class="zy-chat-ava is-gd-preview ${isCh ? 'is-channel' : 'is-group'} ${avaUrl ? 'has-img' : ''}" style="--ava-bg:${isCh ? '#b45309' : '#0f766e'};">
                  ${renderAvatarInner(avaUrl, conv.title, !isCh, false, isCh)}
                </div>
                <div class="zy-gd-ava-actions">
                  <input type="file" id="zy-gd-ava-input" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none;">
                  <button type="button" class="zy-gd-btn-ava" id="zy-gd-ava-pick" ${state.uploadingGroupAvatar ? 'disabled' : ''}>
                    <i class="fas ${state.uploadingGroupAvatar ? 'fa-spinner fa-spin' : 'fa-camera'}"></i>
                    <span>${state.uploadingGroupAvatar ? 'Saving...' : (avaUrl ? 'Change Photo' : 'Upload Photo')}</span>
                  </button>
                  ${avaUrl ? `
                    <button type="button" class="zy-gd-btn-ava-rm" id="zy-gd-ava-rm" ${state.uploadingGroupAvatar ? 'disabled' : ''}>
                      <i class="fas fa-trash-can"></i> Remove
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>
            <div class="zy-gd-section">
              <label class="zy-gd-label">${isCh ? 'Channel Name' : 'Group Name'}</label>
              <input type="text" id="zy-gd-title" class="zy-gd-input" maxlength="80" value="${esc(conv.title)}">
              <label class="zy-gd-label" style="margin-top:10px;">Description</label>
              <textarea id="zy-gd-desc" class="zy-gd-input" rows="2" maxlength="240" placeholder="Optional description">${esc(conv.description || '')}</textarea>
              <button type="button" class="zy-gd-btn-primary" id="zy-gd-save-meta">Save ${isCh ? 'Channel' : 'Group'} Info</button>
            </div>
            ${isCh ? `
              <div class="zy-gd-section zy-gd-ch-notice">
                <div class="zy-gd-ch-notice-head"><i class="fas fa-bullhorn"></i> Official Announcement Channel</div>
                <div class="zy-gd-toggle-sub">Only you (Admin) can send messages here. Clients can read all posts and react with emojis. Member count &amp; subscriber list stay completely hidden from clients.</div>
              </div>
            ` : `
              <div class="zy-gd-section">
                <label class="zy-gd-toggle-row">
                  <div>
                    <div class="zy-gd-toggle-title">Only Admin Can Send</div>
                    <div class="zy-gd-toggle-sub">ON = Admin only · OFF = Members chat via anonymous ID</div>
                  </div>
                  <input type="checkbox" id="zy-gd-admin-only" ${conv.admin_only ? 'checked' : ''}>
                </label>
              </div>
              <div class="zy-gd-section zy-gd-sched-box">
                <label class="zy-gd-toggle-row" style="margin-bottom:8px;">
                  <div>
                    <div class="zy-gd-toggle-title"><i class="fas fa-moon" style="color:#6366f1;margin-right:4px;"></i> Auto Night Close &amp; Morning Open</div>
                    <div class="zy-gd-toggle-sub">Daily quiet hours (PKT) with countdown &amp; auto messages</div>
                  </div>
                  <input type="checkbox" id="zy-gd-sched-enabled" ${conv.schedule && conv.schedule.enabled ? 'checked' : ''}>
                </label>
                <div id="zy-gd-sched-fields" style="display:${conv.schedule && conv.schedule.enabled ? 'block' : 'none'};margin-top:8px;">
                  <div class="zy-gd-time-grid">
                    <div>
                      <label class="zy-gd-label" for="zy-gd-sched-close">Close Time (PKT)</label>
                      <input type="time" id="zy-gd-sched-close" class="zy-gd-input" value="${esc((conv.schedule && conv.schedule.close_time) || '23:00')}">
                    </div>
                    <div>
                      <label class="zy-gd-label" for="zy-gd-sched-open">Open Time (PKT)</label>
                      <input type="time" id="zy-gd-sched-open" class="zy-gd-input" value="${esc((conv.schedule && conv.schedule.open_time) || '09:00')}">
                    </div>
                  </div>
                  <label class="zy-gd-label" for="zy-gd-sched-close-msg" style="margin-top:10px;">Night Close Message (Auto Sent)</label>
                  <textarea id="zy-gd-sched-close-msg" class="zy-gd-input" rows="3" maxlength="500" placeholder="Good Night message...">${esc((conv.schedule && conv.schedule.close_message) || DEFAULT_CLOSE_MSG)}</textarea>
                  <label class="zy-gd-label" for="zy-gd-sched-open-msg" style="margin-top:10px;">Morning Open Message (Auto Sent)</label>
                  <textarea id="zy-gd-sched-open-msg" class="zy-gd-input" rows="3" maxlength="500" placeholder="Assalam-o-Alaikum morning message...">${esc((conv.schedule && conv.schedule.open_message) || DEFAULT_OPEN_MSG)}</textarea>
                </div>
                <button type="button" class="zy-gd-btn-primary" id="zy-gd-save-sched" style="margin-top:10px;">
                  <i class="fas fa-clock"></i> Save Schedule
                </button>
              </div>
            `}
            <div class="zy-gd-section">
              <div class="zy-gd-label">Add My Clients</div>
              ${addableClients.length ? `
                <div class="zy-gd-add-row">
                  <select id="zy-gd-add-select" class="zy-gd-input">
                    <option value="">Select client to add...</option>
                    ${addableClients.map(c => `<option value="${c.id}">${esc(c.display_name || c.username)}${c.chat_id ? ` (ID: ${esc(c.chat_id)})` : ''}</option>`).join('')}
                  </select>
                  <button type="button" class="zy-gd-btn-add" id="zy-gd-add-btn">Add</button>
                </div>
                ${addableClients.length > 1 ? `
                  <button type="button" class="zy-gd-btn-add-all" id="zy-gd-add-all-btn">
                    <i class="fas fa-user-plus"></i> Add All Remaining (${addableClients.length})
                  </button>
                ` : ''}
                <div class="zy-gd-muted" style="margin-top:6px;">Newly added clients will only see new messages sent after they are added (previous chat history stays hidden).</div>
              ` : `<div class="zy-gd-muted">All of your assigned clients are already in this ${isCh ? 'channel' : 'group'}.</div>`}
            </div>
          ` : `
            <div class="zy-gd-section">
              <div class="zy-gd-ro-title">${esc(conv.title)}</div>
              ${conv.description ? `<div class="zy-gd-muted">${esc(conv.description)}</div>` : ''}
            </div>
          `}

          <div class="zy-gd-section">
            <div class="zy-gd-label">${isCh ? 'Subscribers & Admin' : 'Members'} (${(conv.members || []).length})</div>
            <div class="zy-gd-members">
              ${(conv.members || []).map(m => `
                <div class="zy-gd-member-row">
                  <div class="zy-chat-ava is-sm ${m.avatar_url ? 'has-img' : ''}" style="--ava-bg:${colorForKey(m.key)};">
                    ${renderAvatarInner(m.avatar_url || '', m.display_name || m.username, false, Boolean(m.online), false)}
                  </div>
                  <div class="zy-gd-member-info">
                    <div class="zy-gd-member-name">${esc(m.display_name || m.username)}${m.role === 'client' && m.chat_id ? ` <span style="font-size:11px;font-weight:700;color:#2563eb;font-family:monospace;">(ID: ${esc(m.chat_id)})</span>` : ''}</div>
                    <div class="zy-gd-member-sub">${m.role === 'agent' ? (isCh ? 'Channel Admin (Agent)' : 'Group Admin (Agent)') : (m.online ? 'Client · Online' : 'Client')}</div>
                  </div>
                  ${isAdmin && m.role === 'client'
                    ? `<button type="button" class="zy-gd-remove-btn" data-remove-cid="${m.id}" title="Remove client"><i class="fas fa-user-minus"></i></button>`
                    : ''}
                </div>
              `).join('')}
            </div>
          </div>

          ${isAdmin ? `
            <div class="zy-gd-section zy-gd-danger">
              ${state.confirmDeleteGroup ? `
                <div class="zy-gd-confirm-box">
                  <div class="zy-gd-confirm-txt">Delete this ${isCh ? 'Announcement Channel' : 'group'} and all its messages permanently?</div>
                  <div class="zy-gd-confirm-btns">
                    <button type="button" class="zy-gd-btn-danger" id="zy-gd-del-confirm">Yes, Delete</button>
                    <button type="button" class="zy-gd-btn-cancel" id="zy-gd-del-cancel">Cancel</button>
                  </div>
                </div>
              ` : `<button type="button" class="zy-gd-btn-danger-outline" id="zy-gd-del-btn"><i class="fas fa-trash-can"></i> Delete ${isCh ? 'Announcement Channel' : 'Group'}</button>`}
            </div>
          ` : ''}
        </div>
      </aside>
    `;
  }

  function renderCreateGroupModalHtml() {
    if (!state.createModalOpen || !state.me || state.me.role !== 'agent') return '';
    const isCh = state.createModalMode === 'channel';
    const myClients = state.contacts
      .filter(c => c.role === 'client')
      .sort((a, b) => String(a.display_name || a.username || '').localeCompare(String(b.display_name || b.username || ''), undefined, { sensitivity: 'base' }));
    const avaPreview = state.createModalAvatar || '';

    return `
      <div class="zy-chat-modal-backdrop" id="zy-cg-backdrop">
        <div class="zy-chat-modal" role="dialog" aria-modal="true" aria-label="${isCh ? 'Create Announcement Channel' : 'Create Client Group'}">
          <div class="zy-chat-modal-head">
            <span><i class="fas ${isCh ? 'fa-bullhorn' : 'fa-users'}" style="margin-right:6px;"></i>${isCh ? 'New Announcement Channel' : 'New Client Group'}</span>
            <button type="button" class="zy-chat-icon-btn" id="zy-cg-close" aria-label="Close"><i class="fas fa-times"></i></button>
          </div>
          <div class="zy-chat-modal-body">
            <div class="zy-cg-mode-switch" role="tablist">
              <button type="button" class="zy-cg-mode-btn ${!isCh ? 'is-active' : ''}" data-cg-mode="group">
                <i class="fas fa-users"></i> Client Group
              </button>
              <button type="button" class="zy-cg-mode-btn ${isCh ? 'is-active is-ch' : ''}" data-cg-mode="channel">
                <i class="fas fa-bullhorn"></i> Announcement Channel
              </button>
            </div>

            <div class="zy-gd-ava-row" style="margin-top:12px;">
              <div class="zy-chat-ava is-gd-preview ${isCh ? 'is-channel' : 'is-group'} ${avaPreview ? 'has-img' : ''}" style="--ava-bg:${isCh ? '#b45309' : '#0f766e'};">
                ${renderAvatarInner(avaPreview, isCh ? 'CH' : 'GR', !isCh, false, isCh)}
              </div>
              <div class="zy-gd-ava-actions">
                <input type="file" id="zy-cg-ava-input" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none;">
                <button type="button" class="zy-gd-btn-ava" id="zy-cg-ava-pick">
                  <i class="fas fa-camera"></i>
                  <span>${avaPreview ? 'Change Photo' : `Add ${isCh ? 'Channel' : 'Group'} Photo`}</span>
                </button>
                ${avaPreview ? `<button type="button" class="zy-gd-btn-ava-rm" id="zy-cg-ava-rm"><i class="fas fa-times"></i> Remove</button>` : ''}
              </div>
            </div>

            <label class="zy-gd-label" style="margin-top:12px;">${isCh ? 'Announcement Channel Name' : 'Group Name'}</label>
            <input type="text" id="zy-cg-title" class="zy-gd-input" maxlength="80" placeholder="${isCh ? 'e.g. Official Rates & Announcements' : 'e.g. VIP Clients Chat'}">
            <label class="zy-gd-label" style="margin-top:10px;">Description (Optional)</label>
            <input type="text" id="zy-cg-desc" class="zy-gd-input" maxlength="240" placeholder="${isCh ? 'Broadcast-only announcements for my clients' : 'Updates and anonymous ID chat for my clients'}">

            ${isCh ? `
              <div class="zy-gd-ch-notice" style="margin-top:12px;">
                <div class="zy-gd-ch-notice-head"><i class="fas fa-bullhorn"></i> WhatsApp-Style Announcement Channel</div>
                <div class="zy-gd-toggle-sub">Only you (Admin) can send messages. Members &amp; counts are strictly hidden from clients. Clients can react with emojis on every post.</div>
              </div>
            ` : `
              <label class="zy-gd-toggle-row" style="margin-top:12px;">
                <div>
                  <div class="zy-gd-toggle-title">Only Admin Can Send</div>
                  <div class="zy-gd-toggle-sub">OFF = Clients chat via anonymous ID · ON = Admin only (toggle anytime)</div>
                </div>
                <input type="checkbox" id="zy-cg-admin-only">
              </label>
            `}

            <div class="zy-cg-clients-head" style="margin-top:14px;">
              <div class="zy-gd-label" style="margin:0;">Select Your Clients (${myClients.length} available)</div>
              ${myClients.length ? `<button type="button" class="zy-cg-selall-btn" id="zy-cg-sel-all">Select All</button>` : ''}
            </div>
            ${myClients.length ? `
              <input type="text" id="zy-cg-client-search" class="zy-gd-input" placeholder="Search clients by name or ID..." value="${esc(state.createModalSearch)}" style="margin:6px 0 8px;">
              <div class="zy-cg-checklist" id="zy-cg-checklist">
                ${myClients.map(c => `
                  <label class="zy-cg-check-item" data-cg-hay="${esc(`${c.display_name || ''} ${c.username || ''} ${c.chat_id || ''}`.toLowerCase())}">
                    <input type="checkbox" class="zy-cg-member-cb" value="${c.id}">
                    <span class="zy-cg-check-name">${esc(c.display_name || c.username)}${c.chat_id ? ` <small style="color:#2563eb;font-family:monospace;">(ID: ${esc(c.chat_id)})</small>` : ''}</span>
                    <span class="zy-cg-check-sub">${c.online ? 'Online' : 'Offline'}</span>
                  </label>
                `).join('')}
              </div>
            ` : `<div class="zy-gd-muted" style="padding:12px 0;">You do not have any assigned clients yet. Add clients first to create a ${isCh ? 'channel' : 'group'}.</div>`}
          </div>
          <div class="zy-chat-modal-foot">
            <button type="button" class="zy-gd-btn-cancel" id="zy-cg-cancel">Cancel</button>
            <button type="button" class="zy-gd-btn-primary" id="zy-cg-submit" ${!myClients.length ? 'disabled' : ''}>
              ${isCh ? 'Create Announcement Channel' : 'Create Group'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderSeenModalHtml() {
    const sm = state.seenModal;
    if (!sm) return '';
    const d = sm.data;
    const activeTab = sm.activeTab === 'reactions' ? 'reactions' : 'seen';
    const activeEmoji = sm.activeEmoji || 'all';
    const reactionGroups = (d && Array.isArray(d.reactions_detail)) ? d.reactions_detail : [];
    const allReactors = (() => {
      if (!d) return [];
      if (Array.isArray(d.reactions_list)) return d.reactions_list;
      const flat = [];
      reactionGroups.forEach(g => {
        if (Array.isArray(g.users)) {
          g.users.forEach(u => flat.push({ ...u, emoji: u.emoji || g.emoji }));
        } else if (g.display_name || g.username) {
          flat.push(g);
        }
      });
      return flat;
    })();
    const totalReactionsCount = Number(d && typeof d.reactions_count === 'number' ? d.reactions_count : allReactors.length);
    const filteredReactors = activeEmoji === 'all'
      ? allReactors
      : allReactors.filter(r => r.emoji === activeEmoji);
    const myKey = state.me ? state.me.key : '';

    return `
      <div class="zy-chat-modal-backdrop" id="zy-seen-backdrop">
        <div class="zy-chat-modal zy-chat-seen-modal" role="dialog" aria-modal="true" aria-label="Message Info">
          <div class="zy-chat-modal-head">
            <span><i class="fas ${activeTab === 'reactions' ? 'fa-face-smile' : 'fa-eye'}" style="margin-right:6px;color:#0ea5e9;"></i>Message Info</span>
            <button type="button" class="zy-chat-icon-btn" id="zy-seen-close" aria-label="Close"><i class="fas fa-times"></i></button>
          </div>
          <div class="zy-chat-modal-body">
            ${sm.loading ? `
              <div class="zy-seen-loading"><i class="fas fa-spinner fa-spin"></i> Loading message info...</div>
            ` : sm.error ? `
              <div class="zy-seen-error"><i class="fas fa-circle-exclamation"></i> ${esc(sm.error)}</div>
            ` : d ? `
              <div class="zy-seen-tabs" role="tablist">
                <button type="button" class="zy-seen-tab ${activeTab === 'seen' ? 'is-active' : ''}" data-seen-tab="seen" role="tab" aria-selected="${activeTab === 'seen'}">
                  <i class="fas fa-eye"></i>
                  <span>Seen</span>
                  <span class="zy-seen-tab-cnt">${Number(d.seen_count || 0)}/${Number(d.total_members || 0)}</span>
                </button>
                <button type="button" class="zy-seen-tab ${activeTab === 'reactions' ? 'is-active' : ''}" data-seen-tab="reactions" role="tab" aria-selected="${activeTab === 'reactions'}">
                  <i class="far fa-face-smile"></i>
                  <span>Reactions</span>
                  <span class="zy-seen-tab-cnt">${totalReactionsCount}</span>
                </button>
              </div>

              ${activeTab === 'seen' ? `
                <div class="zy-seen-summary-grid">
                  <div class="zy-seen-stat is-total">
                    <div class="zy-seen-stat-val">${Number(d.total_members || 0)}</div>
                    <div class="zy-seen-stat-lbl">Total Clients</div>
                  </div>
                  <div class="zy-seen-stat is-seen">
                    <div class="zy-seen-stat-val">${Number(d.seen_count || 0)}</div>
                    <div class="zy-seen-stat-lbl">Seen</div>
                  </div>
                  <div class="zy-seen-stat is-unseen">
                    <div class="zy-seen-stat-val">${Number(d.unseen_count || 0)}</div>
                    <div class="zy-seen-stat-lbl">Not Seen Yet</div>
                  </div>
                </div>

                <div class="zy-seen-sec">
                  <div class="zy-seen-sec-head is-seen">
                    <i class="fas fa-check-double"></i> Seen By (${(d.seen || []).length})
                  </div>
                  ${(d.seen && d.seen.length) ? `
                    <div class="zy-seen-list">
                      ${d.seen.map(u => `
                        <div class="zy-seen-row">
                          <div class="zy-chat-ava is-sm ${u.avatar_url ? 'has-img' : ''}" style="--ava-bg:${colorForKey(u.key)};">
                            ${renderAvatarInner(u.avatar_url || '', u.display_name || u.username, false, Boolean(u.online), false)}
                          </div>
                          <div class="zy-seen-info">
                            <div class="zy-seen-name">${esc(u.display_name || u.username)}${u.chat_id ? ` <span class="zy-seen-id">ID: ${esc(u.chat_id)}</span>` : ''}</div>
                            <div class="zy-seen-sub">${u.seen_at ? `Seen ${esc(formatInboxTime(u.seen_at))} · ${esc(formatTime(u.seen_at))}` : 'Seen'}</div>
                          </div>
                          <span class="zy-seen-tick is-ok"><i class="fas fa-check-double"></i></span>
                        </div>
                      `).join('')}
                    </div>
                  ` : `<div class="zy-gd-muted" style="padding:8px 2px;">No members have seen this message yet.</div>`}
                </div>

                <div class="zy-seen-sec">
                  <div class="zy-seen-sec-head is-unseen">
                    <i class="far fa-clock"></i> Not Seen Yet (${(d.unseen || []).length})
                  </div>
                  ${(d.unseen && d.unseen.length) ? `
                    <div class="zy-seen-list">
                      ${d.unseen.map(u => `
                        <div class="zy-seen-row">
                          <div class="zy-chat-ava is-sm ${u.avatar_url ? 'has-img' : ''}" style="--ava-bg:${colorForKey(u.key)};">
                            ${renderAvatarInner(u.avatar_url || '', u.display_name || u.username, false, Boolean(u.online), false)}
                          </div>
                          <div class="zy-seen-info">
                            <div class="zy-seen-name">${esc(u.display_name || u.username)}${u.chat_id ? ` <span class="zy-seen-id">ID: ${esc(u.chat_id)}</span>` : ''}</div>
                            <div class="zy-seen-sub">${u.online ? 'Online · Unread' : 'Offline · Unread'}</div>
                          </div>
                          <span class="zy-seen-tick is-wait"><i class="far fa-clock"></i></span>
                        </div>
                      `).join('')}
                    </div>
                  ` : `<div class="zy-gd-muted" style="padding:8px 2px;">All members have seen this message!</div>`}
                </div>
              ` : `
                ${totalReactionsCount > 0 ? `
                  <div class="zy-react-filter-bar">
                    <button type="button" class="zy-react-filter-pill ${activeEmoji === 'all' ? 'is-active' : ''}" data-react-filter="all">
                      <span>All</span>
                      <span class="zy-react-filter-cnt">${totalReactionsCount}</span>
                    </button>
                    ${reactionGroups.map(g => `
                      <button type="button" class="zy-react-filter-pill ${activeEmoji === g.emoji ? 'is-active' : ''}" data-react-filter="${esc(g.emoji)}">
                        <span class="zy-react-filter-em">${esc(g.emoji)}</span>
                        <span class="zy-react-filter-cnt">${Number(g.count || (g.users ? g.users.length : 0))}</span>
                      </button>
                    `).join('')}
                  </div>

                  <div class="zy-seen-sec">
                    <div class="zy-seen-sec-head">
                      <i class="far fa-face-smile"></i> ${activeEmoji === 'all' ? `All Reactions (${filteredReactors.length})` : `Reacted ${esc(activeEmoji)} (${filteredReactors.length})`}
                    </div>
                    <div class="zy-seen-list is-tall">
                      ${filteredReactors.map(r => {
                        const isSelf = Boolean(myKey && r.key === myKey);
                        const roleLbl = r.role === 'agent' ? 'Admin' : 'Client';
                        const timeLbl = r.reacted_at ? `${formatInboxTime(r.reacted_at)} · ${formatTime(r.reacted_at)}` : '';
                        const subText = isSelf
                          ? `${roleLbl}${timeLbl ? ` · ${timeLbl}` : ''} · Tap to remove`
                          : `${roleLbl}${timeLbl ? ` · ${timeLbl}` : (r.online ? ' · Online' : '')}`;
                        return `
                          <div class="zy-seen-row ${isSelf ? 'is-self-react' : ''}" ${isSelf ? `data-remove-my-react="${esc(r.emoji)}" role="button" tabindex="0" title="Tap to remove your reaction"` : ''}>
                            <div class="zy-chat-ava is-sm ${r.avatar_url ? 'has-img' : ''}" style="--ava-bg:${colorForKey(r.key || r.username)};">
                              ${renderAvatarInner(r.avatar_url || '', r.display_name || r.username, false, Boolean(r.online), false)}
                            </div>
                            <div class="zy-seen-info">
                              <div class="zy-seen-name">
                                ${esc(r.display_name || r.username || 'Member')}
                                ${isSelf ? `<span class="zy-seen-you-tag">You</span>` : ''}
                                ${r.chat_id ? `<span class="zy-seen-id">ID: ${esc(r.chat_id)}</span>` : ''}
                              </div>
                              <div class="zy-seen-sub">${esc(subText)}</div>
                            </div>
                            <span class="zy-seen-react-em">${esc(r.emoji)}</span>
                          </div>
                        `;
                      }).join('')}
                    </div>
                  </div>
                ` : `
                  <div class="zy-seen-empty-reacts">
                    <i class="far fa-face-smile"></i>
                    <div>No reactions on this message yet.</div>
                  </div>
                `}
              `}
            ` : ''}
          </div>
          <div class="zy-chat-modal-foot">
            <button type="button" class="zy-gd-btn-primary" id="zy-seen-ok">Close</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderSeenModalOverlay() {
    let host = document.getElementById('zy-seen-modal-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'zy-seen-modal-host';
      document.body.appendChild(host);
    }
    if (!state.seenModal) {
      host.innerHTML = '';
      return;
    }
    host.innerHTML = renderSeenModalHtml();
    const closeBtn = document.getElementById('zy-seen-close');
    const okBtn = document.getElementById('zy-seen-ok');
    const bd = document.getElementById('zy-seen-backdrop');
    if (closeBtn) closeBtn.addEventListener('click', closeMessageSeenModal);
    if (okBtn) okBtn.addEventListener('click', closeMessageSeenModal);
    if (bd) {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) closeMessageSeenModal();
      });
    }
    host.querySelectorAll('[data-seen-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.seenModal) return;
        const nextTab = btn.dataset.seenTab === 'reactions' ? 'reactions' : 'seen';
        if (state.seenModal.activeTab === nextTab) return;
        state.seenModal.activeTab = nextTab;
        renderSeenModalOverlay();
      });
    });
    host.querySelectorAll('[data-react-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!state.seenModal) return;
        state.seenModal.activeEmoji = btn.dataset.reactFilter || 'all';
        renderSeenModalOverlay();
      });
    });
    host.querySelectorAll('[data-remove-my-react]').forEach(row => {
      const removeMine = async () => {
        if (!state.seenModal) return;
        const { convId, msgId } = state.seenModal;
        const emoji = row.dataset.removeMyReact || '';
        if (!emoji) return;
        await toggleMessageReaction(convId, msgId, emoji);
        refreshSeenModalData(convId, msgId);
      };
      row.addEventListener('click', removeMine);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          removeMine();
        }
      });
    });
  }

  function renderThreadArea(scrollBottom = false) {
    const rightEl = document.getElementById('zy-chat-right');
    if (!rightEl) return;
    const compSnap = captureActiveComposerState();
    const conv = getActiveConv();

    if (!conv) {
      const roleHint = state.me && state.me.role === 'owner'
        ? 'Select any Agent from the left to chat directly 1-to-1.'
        : (state.me && state.me.role === 'agent'
            ? 'Chat privately with the Owner, message your Clients 1-to-1, or create a Client Group or Announcement Channel.'
            : 'Select your Agent, a joined Group, or an Announcement Channel from the left.');
      rightEl.innerHTML = `
        <div class="zy-chat-welcome">
          <div class="zy-chat-welcome-ico"><i class="fab fa-whatsapp"></i></div>
          <div class="zy-chat-welcome-title">Live Chat Workspace</div>
          <div class="zy-chat-welcome-sub">${esc(roleHint)}</div>
        </div>
      `;
      return;
    }

    const isCh = isChannelConv(conv);
    const isGrp = isGroupConv(conv);
    const isMulti = isCh || isGrp;
    const isAdminRole = Boolean(state.me && (state.me.role === 'owner' || state.me.role === 'agent'));
    const meRoleLower = String(state.me?.role || '').toLowerCase();
    const hasMvAccess = state.me && typeof state.me.method_vault_access === 'boolean'
      ? Boolean(state.me.method_vault_access)
      : Boolean(window.ZY_METHOD_VAULT_ACCESS);
    const isAgentConv = conv.type === 'agent_client' || conv.type === 'agent_group' || conv.type === 'agent_channel';
    const showAgentMvBtn = meRoleLower === 'agent' && hasMvAccess && isAgentConv;
    const showClientMvBtn = meRoleLower === 'client' && hasMvAccess && isAgentConv;
    const hideGroupDrawer = Boolean(isMulti && !conv.can_manage && ((state.me && state.me.role === 'client') || conv.hide_members));
    const isOnline = !isMulti && Boolean(conv.peer && conv.peer.online);
    const peerRole = !isMulti && conv.peer ? conv.peer.role : '';
    const pinned = conv.pinned_message;
    const headAvaUrl = isMulti ? (conv.avatar_url || '') : (conv.peer ? (conv.peer.avatar_url || '') : '');
    const headAvaBg = isCh ? '#ffffff' : (isGrp ? '#0f766e' : colorForKey(conv.peer ? conv.peer.key : conv.id));
    const allowClearAndSelect = Boolean(!isCh || conv.can_manage);
    const isNightClosed = Boolean(isGrp && conv.schedule_state && conv.schedule_state.enabled && conv.schedule_state.is_closed);
    const showNightOverlay = isNightClosed && (!conv.can_manage || !state.nightOverlayMinimized.has(Number(conv.id)));
    state.moreMenuOpen = false;

    const lockedBarText = (() => {
      if (conv.lock_reason === 'scheduled_closed') {
        return `Quiet hours active · Reopens in <strong data-zy-sched-countdown>${esc(formatCountdownHMS(getRemainingScheduleSeconds(conv)))}</strong> (${esc(formatTime12h(conv.schedule_state && conv.schedule_state.open_time))} PKT)`;
      }
      return 'Only your Agent (Group Admin) can send messages in this group. Tap any message to react.';
    })();

    const displayConvTitle = (isCh && !isAdminRole && (!conv.title || /^channel$/i.test(String(conv.title).trim())))
      ? 'HUMAX Updates'
      : conv.title;
    const backBtnTitle = (meRoleLower === 'client' || window.innerWidth > 900) ? 'Back to Panel' : 'Back';
    const showChannelHeadAva = !(isCh && !isAdminRole);
    const showHeaderMoreMenu = Boolean(isAdminRole || showClientMvBtn);
    const useDesktopMoreMenu = meRoleLower === 'agent';

    rightEl.innerHTML = `
      <div class="zy-chat-thread-col ${isCh ? 'is-channel-col' : ''}">
        <div class="zy-chat-thread-head ${isCh ? 'is-channel-header' : ''}">
          <button type="button" class="zy-chat-back-btn zy-chat-back-profile" id="zy-chat-back" title="${backBtnTitle}" aria-label="${backBtnTitle}">
            <i class="fas fa-arrow-left"></i>
          </button>
          ${showChannelHeadAva ? `
            <div class="zy-chat-ava is-profile-ava ${isCh ? 'is-channel is-channel-head-ava' : (isGrp ? 'is-group' : '')} ${headAvaUrl ? 'has-img is-clickable' : ''}" id="zy-chat-head-ava" style="--ava-bg:${headAvaBg};" ${headAvaUrl ? 'role="button" tabindex="0" title="View Photo"' : ''}>
              ${renderAvatarInner(headAvaUrl, displayConvTitle, isGrp, isOnline, isCh, peerRole)}
            </div>
          ` : ''}
          <div class="zy-chat-thread-meta" id="zy-chat-head-meta" ${(isMulti && !hideGroupDrawer) ? 'role="button" tabindex="0"' : ''}>
            <div class="zy-chat-thread-name-row">
              <span class="zy-chat-thread-name">${esc(displayConvTitle)}</span>
              ${isCh ? renderVerifiedCheckSvg('header') : ''}
            </div>
            <div class="zy-chat-thread-sub" id="zy-chat-thread-sub"></div>
          </div>
          <div class="zy-chat-thread-actions zy-chat-thread-actions-inline">
            ${(meRoleLower === 'client' && conv.type === 'agent_client') ? `
              <button type="button" class="zy-lc-pill-cta" id="zy-lc-req-numbers-btn" title="Request Numbers directly inside chat">
                <i class="fas fa-plus"></i>
                <span>Numbers</span>
              </button>
            ` : ''}
            ${(isAdminRole && (conv.type === 'agent_client' || conv.type === 'owner_agent')) ? `
              <button type="button" class="zy-lc-pill-cta" id="zy-lc-allocate-btn" title="Open Allocation Panel">
                <i class="fas fa-plus"></i>
                <span>Allocate</span>
              </button>
            ` : ''}
            ${showClientMvBtn ? `
              <button type="button" class="zy-chat-head-btn zy-chat-head-mv-btn" id="zy-chat-head-method-btn" title="Apps Method — Request or Watch Method Video">
                <i class="fas fa-film"></i>
                <span>Apps Method</span>
              </button>
            ` : ''}
            ${(!useDesktopMoreMenu && isAdminRole) ? `
              <button type="button" class="zy-chat-head-btn ${conv.is_pinned ? 'is-active' : ''}" id="zy-chat-pin-conv-btn" title="${conv.is_pinned ? 'Unpin Chat' : 'Pin Chat to Top'}">
                <i class="fas fa-thumbtack"></i>
                <span>${conv.is_pinned ? 'Pinned' : 'Pin'}</span>
              </button>
            ` : ''}
            ${(!useDesktopMoreMenu && isAdminRole && allowClearAndSelect) ? `
              <button type="button" class="zy-chat-head-btn ${state.selectMode ? 'is-active' : ''}" id="zy-chat-select-btn" title="${state.selectMode ? 'Exit Selection' : 'Select Messages to Delete'}">
                <i class="fas ${state.selectMode ? 'fa-times' : 'fa-check-double'}"></i>
                <span>${state.selectMode ? 'Cancel' : 'Select'}</span>
              </button>
              <button type="button" class="zy-chat-head-btn is-danger" id="zy-chat-clear-btn" title="Clear Chat History">
                <i class="fas fa-eraser"></i>
                <span>Clear</span>
              </button>
            ` : ''}
            ${(!useDesktopMoreMenu && isAdminRole && isMulti && !hideGroupDrawer) ? `
              <button type="button" class="zy-chat-head-btn" id="zy-chat-group-info-btn" title="${conv.can_manage ? (isCh ? 'Channel Settings' : 'Group Admin Settings') : 'Info'}">
                <i class="fas ${conv.can_manage ? 'fa-sliders' : 'fa-circle-info'}"></i>
                <span>${conv.can_manage ? 'Manage' : 'Info'}</span>
              </button>
            ` : ''}
          </div>
          ${showHeaderMoreMenu ? `
            <div class="zy-chat-more-wrap ${useDesktopMoreMenu ? 'is-always-visible' : ''}">
              ${showClientMvBtn ? `
                <button type="button" class="zy-chat-more-btn zy-chat-mob-mv-btn" id="zy-chat-mob-quick-method-btn" aria-label="Apps Method" title="Apps Method">
                  <i class="fas fa-film"></i>
                </button>
              ` : ''}
              ${isAdminRole ? `
                <button type="button" class="zy-chat-more-btn" id="zy-chat-more-btn" aria-label="Chat options" title="Menu">
                  <i class="fas fa-bars"></i>
                </button>
                <div class="zy-chat-more-menu" id="zy-chat-more-menu" style="display:none;">
                  ${(isMulti && !hideGroupDrawer) ? `
                    <button type="button" class="zy-chat-more-item" id="zy-chat-mob-group-info">
                      <i class="fas ${conv.can_manage ? 'fa-sliders' : 'fa-circle-info'}"></i>
                      <span>${conv.can_manage ? (isCh ? 'Channel Settings' : 'Manage Group') : 'Group Info'}</span>
                    </button>
                  ` : ''}
                  <button type="button" class="zy-chat-more-item ${conv.is_pinned ? 'is-active' : ''}" id="zy-chat-mob-pin-conv">
                    <i class="fas fa-thumbtack"></i>
                    <span>${conv.is_pinned ? 'Unpin Chat' : 'Pin Chat'}</span>
                  </button>
                  ${allowClearAndSelect ? `
                    <button type="button" class="zy-chat-more-item ${state.selectMode ? 'is-active' : ''}" id="zy-chat-mob-select">
                      <i class="fas ${state.selectMode ? 'fa-times' : 'fa-check-double'}"></i>
                      <span>${state.selectMode ? 'Cancel Select' : 'Select Messages'}</span>
                    </button>
                    <div class="zy-chat-more-divider"></div>
                    <button type="button" class="zy-chat-more-item is-danger" id="zy-chat-mob-clear">
                      <i class="fas fa-eraser"></i>
                      <span>Clear Chat</span>
                    </button>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>

        ${pinned ? `
          <div class="zy-chat-pinned-bar ${isCh ? 'is-channel-pin' : ''}" id="zy-chat-pinned-bar">
            <div class="zy-chat-pinned-left" data-jump-pin="${pinned.id}">
              <span class="zy-chat-pin-push">📌</span>
              <div class="zy-chat-pinned-content">
                <span class="zy-chat-pinned-who">${isCh ? 'Pinned message' : `Pinned · ${esc(pinned.sender_name)}`}</span>
                <span class="zy-chat-pinned-txt">${esc(pinned.body)}</span>
              </div>
            </div>
            ${conv.can_manage ? `<button type="button" class="zy-chat-icon-btn" id="zy-chat-unpin-btn" title="Unpin message"><i class="fas fa-times"></i></button>` : ''}
          </div>
        ` : ''}

        <div class="zy-chat-feed-stage">
          <div class="zy-chat-feed ${isCh ? 'is-channel-feed' : ''}" id="zy-chat-feed"></div>
          ${showNightOverlay ? `
            <div class="zy-chat-night-overlay" id="zy-chat-night-overlay">
              <div class="zy-chat-night-card">
                <div class="zy-night-sky" aria-hidden="true">
                  <span class="zy-night-star s1">✦</span>
                  <span class="zy-night-star s2">★</span>
                  <span class="zy-night-star s3">✦</span>
                  <div class="zy-night-moon-orb"><i class="fas fa-moon"></i></div>
                </div>
                <div class="zy-night-card-badge">Quiet Hours Active</div>
                <div class="zy-night-card-msg">${esc((conv.schedule_state && conv.schedule_state.close_message) || DEFAULT_CLOSE_MSG)}</div>
                <div class="zy-night-countdown-pill" title="Time remaining until auto-open">
                  <i class="far fa-clock"></i>
                  <span>Reopens in</span>
                  <strong data-zy-sched-countdown>${esc(formatCountdownHMS(getRemainingScheduleSeconds(conv)))}</strong>
                </div>
                <div class="zy-night-card-sub">
                  Auto-opens at <strong>${esc(formatTime12h(conv.schedule_state.open_time))} PKT</strong>
                </div>
                ${conv.can_manage ? `
                  <div class="zy-night-card-actions">
                    <button type="button" class="zy-night-card-btn" id="zy-night-dismiss-btn">
                      <i class="fas fa-eye"></i> View Group (Admin)
                    </button>
                    <button type="button" class="zy-night-card-btn is-primary" id="zy-night-manage-btn">
                      <i class="fas fa-sliders"></i> Manage Schedule
                    </button>
                  </div>
                ` : ''}
              </div>
            </div>
          ` : (isNightClosed && conv.can_manage ? `
            <button type="button" class="zy-night-mini-pill" id="zy-night-restore-btn" title="Show Night Mode Popup">
              <i class="fas fa-moon"></i>
              <span>Quiet Hours · <strong data-zy-sched-countdown>${esc(formatCountdownHMS(getRemainingScheduleSeconds(conv)))}</strong></span>
            </button>
          ` : '')}
        </div>
        <div class="zy-chat-drop-overlay" id="zy-chat-drop-overlay" style="display:none;">
          <div class="zy-chat-drop-card">
            <i class="far fa-image"></i>
            <span>Drop photo to send</span>
          </div>
        </div>

        ${state.selectMode ? `
          <div class="zy-chat-select-bar" id="zy-chat-select-bar">
            <span class="zy-chat-sel-count" id="zy-chat-sel-count">${state.selectedMsgIds.size} selected</span>
            <div class="zy-chat-sel-actions">
              <button type="button" class="zy-chat-sel-btn" id="zy-chat-sel-all">Select All</button>
              <button type="button" class="zy-chat-sel-btn is-danger" id="zy-chat-sel-del" ${state.selectedMsgIds.size === 0 ? 'disabled' : ''}>
                <i class="fas fa-trash-can"></i> Delete Selected
              </button>
              <button type="button" class="zy-chat-sel-btn" id="zy-chat-sel-cancel">Cancel</button>
            </div>
          </div>
        ` : ''}

        ${conv.can_send ? `
          <div class="zy-chat-composer-wrap">
            <div class="zy-lc-pending-bar" id="zy-lc-pending-bar" style="display:none;"></div>
            <button type="button" class="zy-lc-scroll-bottom" id="zy-lc-scroll-bottom" title="Jump to latest" aria-label="Scroll to bottom"><i class="fas fa-chevron-down"></i></button>
            <div class="zy-chat-emoji-pop" id="zy-chat-emoji-pop" style="display:none;"></div>
            <div class="zy-chat-reply-strip" id="zy-chat-reply-strip" style="display:none;"></div>
            <div class="zy-chat-media-strip" id="zy-chat-media-strip" style="display:none;"></div>
            <div class="zy-chat-composer">
              <div class="zy-chat-composer-pill">
                <button type="button" class="zy-chat-icon-btn" id="zy-chat-emoji-toggle" title="Emoji" aria-label="Emoji"><i class="far fa-face-smile"></i></button>
                <textarea id="zy-chat-input" class="zy-chat-input" rows="1" maxlength="2000" enterkeyhint="enter" placeholder="${isCh ? 'Post announcement...' : 'Message'}"></textarea>
                ${showAgentMvBtn
                  ? `<button type="button" class="zy-chat-icon-btn zy-chat-mv-btn" id="zy-chat-method-btn" title="Send App Method from Vault" aria-label="Send App Method"><i class="fas fa-film"></i></button>`
                  : (showClientMvBtn
                    ? `<button type="button" class="zy-chat-icon-btn zy-chat-mv-btn" id="zy-chat-client-method-btn" title="Apps Method — Request or Watch Method Video" aria-label="Apps Method"><i class="fas fa-film"></i></button>`
                    : '')}
                <button type="button" class="zy-chat-icon-btn" id="zy-chat-img-btn" title="Send Photo" aria-label="Send Photo"><i class="far fa-image"></i></button>
                <input type="file" id="zy-chat-file-input" accept="image/jpeg,image/png,image/webp,image/gif" multiple style="display:none;">
              </div>
              <button type="button" class="zy-chat-send-btn" id="zy-chat-send" title="Send" aria-label="Send"><i class="fas fa-paper-plane"></i></button>
            </div>
          </div>
        ` : (isCh || isNightClosed ? '' : `
          <div class="zy-chat-locked-bar">
            <div class="zy-chat-locked-bar-txt">
              <i class="fas fa-lock"></i>
              <span>${lockedBarText}</span>
            </div>
            ${showClientMvBtn ? `
              <button type="button" class="zy-chat-locked-mv-btn" id="zy-chat-locked-method-btn" title="Apps Method — Request or Watch Method Video">
                <i class="fas fa-film"></i>
                <span>Apps Method</span>
              </button>
            ` : ''}
          </div>
        `)}
      </div>
      ${renderGroupDrawerHtml(conv)}
    `;

    updateThreadHeaderSubtitle();
    renderMessagesPane(scrollBottom);
    renderPendingRequestsBanner();
    renderReplyStrip();
    renderMediaStrip();
    renderEmojiPopover();
    startScheduleCountdownTick();

    // Wire header & composer events
    const reqNumBtn = document.getElementById('zy-lc-req-numbers-btn');
    if (reqNumBtn) {
      reqNumBtn.addEventListener('click', () => openQuickNumbersRequestModal());
    }
    const allocBtn = document.getElementById('zy-lc-allocate-btn');
    if (allocBtn) {
      allocBtn.addEventListener('click', () => {
        const isAg = state.me && state.me.role === 'agent';
        if (typeof window.loadPage === 'function') {
          exitLiveChatToPanel();
          setTimeout(() => window.loadPage(isAg ? 'allocate-numbers' : 'agent-requests'), 40);
        }
      });
    }
    const backBtn = document.getElementById('zy-chat-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        closeProfileChat();
      });
    }
    const threadExitBtn = document.getElementById('zy-chat-thread-exit-panel');
    if (threadExitBtn) {
      threadExitBtn.addEventListener('click', () => {
        exitLiveChatToPanel();
      });
    }
    const pinConvBtn = document.getElementById('zy-chat-pin-conv-btn');
    if (pinConvBtn) {
      pinConvBtn.addEventListener('click', () => togglePinConversation(conv.id));
    }
    const nightDismissBtn = document.getElementById('zy-night-dismiss-btn');
    if (nightDismissBtn) {
      nightDismissBtn.addEventListener('click', () => {
        state.nightOverlayMinimized.add(Number(conv.id));
        renderThreadArea(false);
      });
    }
    const nightManageBtn = document.getElementById('zy-night-manage-btn');
    if (nightManageBtn) {
      nightManageBtn.addEventListener('click', () => {
        state.nightOverlayMinimized.add(Number(conv.id));
        state.drawerOpen = true;
        renderThreadArea(false);
      });
    }
    const nightRestoreBtn = document.getElementById('zy-night-restore-btn');
    if (nightRestoreBtn) {
      nightRestoreBtn.addEventListener('click', () => {
        state.nightOverlayMinimized.delete(Number(conv.id));
        renderThreadArea(false);
      });
    }

    const infoBtn = document.getElementById('zy-chat-group-info-btn');
    const headMeta = document.getElementById('zy-chat-head-meta');
    const toggleDrawer = () => {
      if (!isMulti || hideGroupDrawer) return;
      state.drawerOpen = !state.drawerOpen;
      state.confirmDeleteGroup = false;
      renderThreadArea(false);
    };
    if (infoBtn) infoBtn.addEventListener('click', toggleDrawer);
    if (headMeta && isMulti && !hideGroupDrawer) headMeta.addEventListener('click', toggleDrawer);
    const headAva = document.getElementById('zy-chat-head-ava');
    if (headAva && headAvaUrl) {
      headAva.addEventListener('click', () => openImageLightbox(headAvaUrl, '', conv.title, isCh ? 'Channel Photo' : (isGrp ? 'Group Photo' : 'Profile Photo')));
    }

    const selectBtn = document.getElementById('zy-chat-select-btn');
    const toggleSelectMode = () => {
      state.selectMode = !state.selectMode;
      state.selectedMsgIds.clear();
      state.reactionPickerMsgId = null;
      renderThreadArea(false);
    };
    if (selectBtn) selectBtn.addEventListener('click', toggleSelectMode);
    const clearBtn = document.getElementById('zy-chat-clear-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => clearChatHistory(conv.id));
    }

    // Mobile 3-dot overflow menu wiring
    const moreBtn = document.getElementById('zy-chat-more-btn');
    const moreMenu = document.getElementById('zy-chat-more-menu');
    const closeMoreMenu = () => {
      state.moreMenuOpen = false;
      if (moreMenu) moreMenu.style.display = 'none';
    };
    if (moreBtn && moreMenu) {
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.moreMenuOpen = !state.moreMenuOpen;
        moreMenu.style.display = state.moreMenuOpen ? 'flex' : 'none';
      });
    }
    const openClientAppsMethodFromChat = () => {
      closeMoreMenu();
      if (!hasMvAccess) return;
      window.ZY_METHOD_VAULT_ACCESS = true;
      if (typeof window.zyOpenClientAppsMethodDrawer === 'function') {
        window.zyOpenClientAppsMethodDrawer({
          conversationId: conv.id,
          conversationType: conv.type,
          conversationTitle: conv.title
        });
      }
    };
    const mobMethodBtn = document.getElementById('zy-chat-mob-method-btn');
    if (mobMethodBtn) mobMethodBtn.addEventListener('click', openClientAppsMethodFromChat);
    const mobQuickMethodBtn = document.getElementById('zy-chat-mob-quick-method-btn');
    if (mobQuickMethodBtn) mobQuickMethodBtn.addEventListener('click', openClientAppsMethodFromChat);
    const headMethodBtn = document.getElementById('zy-chat-head-method-btn');
    if (headMethodBtn) headMethodBtn.addEventListener('click', openClientAppsMethodFromChat);
    const lockedMethodBtn = document.getElementById('zy-chat-locked-method-btn');
    if (lockedMethodBtn) lockedMethodBtn.addEventListener('click', openClientAppsMethodFromChat);

    const mobPinConv = document.getElementById('zy-chat-mob-pin-conv');
    if (mobPinConv) mobPinConv.addEventListener('click', () => { closeMoreMenu(); togglePinConversation(conv.id); });
    const mobSel = document.getElementById('zy-chat-mob-select');
    if (mobSel) mobSel.addEventListener('click', () => { closeMoreMenu(); toggleSelectMode(); });
    const mobClr = document.getElementById('zy-chat-mob-clear');
    if (mobClr) mobClr.addEventListener('click', () => { closeMoreMenu(); clearChatHistory(conv.id); });
    const mobInfo = document.getElementById('zy-chat-mob-group-info');
    if (mobInfo) mobInfo.addEventListener('click', () => { closeMoreMenu(); toggleDrawer(); });
    const mobExit = document.getElementById('zy-chat-mob-exit-panel');
    if (mobExit) mobExit.addEventListener('click', () => { closeMoreMenu(); exitLiveChatToPanel(); });
    const selAllBtn = document.getElementById('zy-chat-sel-all');
    if (selAllBtn) {
      selAllBtn.addEventListener('click', () => {
        const list = state.messagesByConv.get(Number(conv.id)) || [];
        const allIds = list.filter(m => !m._optimistic).map(m => Number(m.id));
        const allSelected = allIds.length > 0 && allIds.every(id => state.selectedMsgIds.has(id));
        state.selectedMsgIds.clear();
        if (!allSelected) allIds.forEach(id => state.selectedMsgIds.add(id));
        renderMessagesPane(false);
        updateSelectBarUi();
      });
    }
    const selDelBtn = document.getElementById('zy-chat-sel-del');
    if (selDelBtn) {
      selDelBtn.addEventListener('click', () => bulkDeleteSelectedMessages(conv.id));
    }
    const selCancelBtn = document.getElementById('zy-chat-sel-cancel');
    if (selCancelBtn) {
      selCancelBtn.addEventListener('click', () => {
        state.selectMode = false;
        state.selectedMsgIds.clear();
        renderThreadArea(false);
      });
    }

    const pinJump = rightEl.querySelector('[data-jump-pin]');
    if (pinJump) pinJump.addEventListener('click', () => jumpToMessage(Number(pinJump.dataset.jumpPin)));
    const unpinBtn = document.getElementById('zy-chat-unpin-btn');
    if (unpinBtn) unpinBtn.addEventListener('click', () => pinMessage(conv.id, null));

    const emojiBtn = document.getElementById('zy-chat-emoji-toggle');
    if (emojiBtn) {
      emojiBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.emojiOpen = !state.emojiOpen;
        renderEmojiPopover();
      });
    }

    const imgBtn = document.getElementById('zy-chat-img-btn');
    const fileInput = document.getElementById('zy-chat-file-input');
    if (imgBtn && fileInput) {
      imgBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length) {
          queueImagesForPreview(fileInput.files);
          fileInput.value = '';
        }
      });
    }

    const mvBtn = document.getElementById('zy-chat-method-btn');
    if (mvBtn) {
      mvBtn.addEventListener('click', () => openChatMethodPickerModal(conv));
    }
    const clientMvBtn = document.getElementById('zy-chat-client-method-btn');
    if (clientMvBtn) {
      clientMvBtn.addEventListener('click', openClientAppsMethodFromChat);
    }

    // Drag & Drop photos directly onto thread pane
    if (conv.can_send) {
      const threadCol = rightEl.querySelector('.zy-chat-thread-col');
      const dropOverlay = document.getElementById('zy-chat-drop-overlay');
      if (threadCol && dropOverlay) {
        let dragDepth = 0;
        const hasImageFiles = (e) => {
          const dt = e.dataTransfer;
          if (!dt) return false;
          if (dt.types && Array.from(dt.types).includes('Files')) return true;
          return false;
        };
        threadCol.addEventListener('dragenter', (e) => {
          if (!hasImageFiles(e)) return;
          e.preventDefault();
          dragDepth++;
          dropOverlay.style.display = 'flex';
        });
        threadCol.addEventListener('dragover', (e) => {
          if (!hasImageFiles(e)) return;
          e.preventDefault();
        });
        threadCol.addEventListener('dragleave', (e) => {
          if (!hasImageFiles(e)) return;
          dragDepth = Math.max(0, dragDepth - 1);
          if (dragDepth === 0) dropOverlay.style.display = 'none';
        });
        threadCol.addEventListener('drop', (e) => {
          e.preventDefault();
          dragDepth = 0;
          dropOverlay.style.display = 'none';
          const files = e.dataTransfer && e.dataTransfer.files;
          if (files && files.length) queueImagesForPreview(files);
        });
      }
    }

    const inp = document.getElementById('zy-chat-input');
    const sendBtn = document.getElementById('zy-chat-send');
    if (inp) {
      inp.addEventListener('focus', () => {
        setTimeout(() => {
          syncChatViewport();
          const feed = document.getElementById('zy-chat-feed');
          if (feed) feed.scrollTop = feed.scrollHeight;
        }, 120);
      });
      const syncSendState = () => {
        if (sendBtn) {
          sendBtn.classList.toggle('has-text', Boolean((inp.value || '').trim() || state.pendingImages.length));
        }
      };
      inp.addEventListener('input', () => {
        inp.style.height = 'auto';
        inp.style.height = Math.min(120, inp.scrollHeight) + 'px';
        saveDraft(conv.id, inp.value);
        emitTypingSignal(conv.id);
        syncSendState();
      });
      restoreComposerState(conv.id, compSnap, true);
      syncSendState();
      inp.addEventListener('paste', (e) => {
        const items = e.clipboardData && e.clipboardData.items;
        if (!items) return;
        const pastedImgs = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].kind === 'file' && /^image\//.test(items[i].type || '')) {
            const f = items[i].getAsFile();
            if (f) pastedImgs.push(f);
          }
        }
        if (pastedImgs.length) {
          e.preventDefault();
          queueImagesForPreview(pastedImgs);
        }
      });
      // Enter inserts a new line (never prematurely sends while typing);
      // users send via the Send button or Ctrl/Cmd+Enter on desktop.
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          sendMessage();
        }
      });
    }
    if (sendBtn) sendBtn.addEventListener('click', sendMessage);

    // Wire drawer controls
    const gdClose = document.getElementById('zy-gd-close');
    if (gdClose) gdClose.addEventListener('click', () => { state.drawerOpen = false; renderThreadArea(false); });
    const gdAvaPick = document.getElementById('zy-gd-ava-pick');
    const gdAvaInput = document.getElementById('zy-gd-ava-input');
    if (gdAvaPick && gdAvaInput) {
      gdAvaPick.addEventListener('click', () => gdAvaInput.click());
      gdAvaInput.addEventListener('change', () => {
        const f = gdAvaInput.files && gdAvaInput.files[0];
        gdAvaInput.value = '';
        if (f) uploadGroupAvatar(conv.id, f);
      });
    }
    const gdAvaRm = document.getElementById('zy-gd-ava-rm');
    if (gdAvaRm) gdAvaRm.addEventListener('click', () => removeGroupAvatar(conv.id));
    const gdSave = document.getElementById('zy-gd-save-meta');
    if (gdSave) gdSave.addEventListener('click', () => saveGroupMeta(conv.id));
    const gdAdminOnly = document.getElementById('zy-gd-admin-only');
    if (gdAdminOnly) gdAdminOnly.addEventListener('change', (e) => toggleGroupAdminOnly(conv.id, e.target.checked));
    const gdSchedToggle = document.getElementById('zy-gd-sched-enabled');
    const gdSchedFields = document.getElementById('zy-gd-sched-fields');
    if (gdSchedToggle && gdSchedFields) {
      gdSchedToggle.addEventListener('change', (e) => {
        gdSchedFields.style.display = e.target.checked ? 'block' : 'none';
      });
    }
    const gdSaveSched = document.getElementById('zy-gd-save-sched');
    if (gdSaveSched) gdSaveSched.addEventListener('click', () => saveGroupSchedule(conv.id));
    const gdAddBtn = document.getElementById('zy-gd-add-btn');
    if (gdAddBtn) {
      gdAddBtn.addEventListener('click', () => {
        const sel = document.getElementById('zy-gd-add-select');
        const cid = sel ? Number(sel.value) : 0;
        if (!cid) return;
        updateGroupMembers(conv.id, [cid], []);
      });
    }
    const gdAddAllBtn = document.getElementById('zy-gd-add-all-btn');
    if (gdAddAllBtn) {
      gdAddAllBtn.addEventListener('click', () => {
        const memberKeys = new Set(conv.participants || []);
        const ids = state.contacts
          .filter(c => c.role === 'client' && !memberKeys.has(c.key))
          .map(c => Number(c.id))
          .filter(n => n > 0);
        if (ids.length) updateGroupMembers(conv.id, ids, []);
      });
    }
    rightEl.querySelectorAll('[data-remove-cid]').forEach(btn => {
      btn.addEventListener('click', () => updateGroupMembers(conv.id, [], [Number(btn.dataset.removeCid)]));
    });
    const gdDel = document.getElementById('zy-gd-del-btn');
    if (gdDel) gdDel.addEventListener('click', () => { state.confirmDeleteGroup = true; renderThreadArea(false); });
    const gdDelCancel = document.getElementById('zy-gd-del-cancel');
    if (gdDelCancel) gdDelCancel.addEventListener('click', () => { state.confirmDeleteGroup = false; renderThreadArea(false); });
    const gdDelConfirm = document.getElementById('zy-gd-del-confirm');
    if (gdDelConfirm) gdDelConfirm.addEventListener('click', () => deleteGroup(conv.id));
  }

  function getCurrentThemeChoice() {
    if (state.themePref === 'system' || state.themePref === 'light' || state.themePref === 'dark') {
      return state.themePref;
    }
    const meTheme = String((state.me && state.me.theme_mode) || '').toLowerCase();
    if (meTheme === 'system' || meTheme === 'light' || meTheme === 'dark') return meTheme;
    const domTheme = String(document.documentElement.getAttribute('data-theme') || '').toLowerCase();
    return domTheme === 'dark' ? 'dark' : 'light';
  }

  function applyLiveChatThemeChoice(mode) {
    const clean = (mode === 'dark' || mode === 'light' || mode === 'system') ? mode : 'system';
    state.themePref = clean;
    if (state.me) state.me.theme_mode = clean;
    try {
      if (typeof window.applyThemePreference === 'function') {
        window.applyThemePreference(clean);
      } else {
        const eff = clean === 'system'
          ? ((window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light')
          : clean;
        document.documentElement.setAttribute('data-theme', eff);
        document.body.classList.remove('dark', 'light');
        document.body.classList.add(eff);
      }
      localStorage.setItem('zy_lc_theme_choice', clean);
    } catch (_) {}
    reqJson('/api/user/profile/update', {
      method: 'POST',
      body: JSON.stringify({ theme_mode: clean })
    }).catch(() => {});
    document.querySelectorAll('[data-lc-theme]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.lcTheme === clean);
    });
  }

  function formatMemberSince(raw) {
    if (!raw) return 'Active Member';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return String(raw).slice(0, 10);
    try {
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (_) {
      return String(raw).slice(0, 10);
    }
  }

  function buildInlineRequestCardHtml(m, conv) {
    const cm = m.card_meta || {};
    const status = String(cm.status || 'pending').toLowerCase();
    const isNum = cm.card_type !== 'payment_request';
    const isPending = status === 'pending';
    const isApproved = status === 'approved';
    const isDeclined = status === 'declined';
    const statusLabel = isApproved ? 'Approved' : (isDeclined ? 'Declined' : 'Pending');
    const statusCls = isApproved ? 'is-ok' : (isDeclined ? 'is-bad' : 'is-pending');
    const roleLower = String((state.me && state.me.role) || '').toLowerCase();
    const isReviewer = Boolean((roleLower === 'agent' && conv.type === 'agent_client') || (roleLower === 'owner' && conv.type === 'owner_agent'));
    const canAct = Boolean(isNum && isPending && isReviewer);
    const reqId = Number(cm.request_id || 0);
    const isBusy = state.reqBusyIds && state.reqBusyIds.has(reqId);
    const showDeclineBox = Number(state.declinePromptReqId) === reqId && canAct;

    if (isNum) {
      const rangeTitle = String(cm.range_name || 'Number Range').trim();
      const existingCnt = Number(cm.existing_count || 0);
      const qtyCnt = Number(cm.quantity || 0);
      const availCnt = cm.available_count !== undefined && cm.available_count !== null ? Number(cm.available_count) : null;
      const appName = String(cm.app_name || '').trim();

      return `
        <div class="zy-lc-req-card is-v3 ${statusCls}" data-req-card-id="${reqId}">
          <div class="zy-lc-req-head">
            <div class="zy-lc-req-range-title">${esc(rangeTitle)}</div>
            <span class="zy-lc-req-badge ${statusCls}">${statusLabel}</span>
          </div>
          <div class="zy-lc-req-stat-grid">
            <div class="zy-lc-req-stat-box">
              <span class="zy-lc-req-stat-lbl">Already Has</span>
              <span class="zy-lc-req-stat-val">${existingCnt.toLocaleString()}</span>
            </div>
            <div class="zy-lc-req-stat-box is-accent">
              <span class="zy-lc-req-stat-lbl">Requested</span>
              <span class="zy-lc-req-stat-val">${qtyCnt.toLocaleString()}</span>
            </div>
          </div>
          ${appName ? `
            <div class="zy-lc-req-app-row">
              <i class="fas fa-mobile-screen"></i>
              <span class="zy-lc-req-app-lbl">App:</span>
              <span class="zy-lc-req-app-val">${esc(appName)}</span>
            </div>
          ` : ''}
          ${cm.notes ? `<div class="zy-lc-req-note">${esc(cm.notes)}</div>` : ''}
          ${(isReviewer && isPending && availCnt !== null) ? `
            <div class="zy-lc-req-avail-bar ${availCnt > 0 ? 'is-ok' : 'is-empty'}">
              <i class="fas ${availCnt > 0 ? 'fa-circle-check' : 'fa-circle-exclamation'}"></i>
              <span>Available Numbers: <strong>${availCnt.toLocaleString()}</strong></span>
            </div>
          ` : ''}
          ${isApproved && cm.allocated_count ? `<div class="zy-lc-req-outcome is-ok"><i class="fas fa-circle-check"></i> ${Number(cm.allocated_count).toLocaleString()} number${Number(cm.allocated_count) === 1 ? '' : 's'} added to account</div>` : ''}
          ${isDeclined && cm.reason ? `<div class="zy-lc-req-outcome is-bad"><i class="fas fa-circle-xmark"></i> ${esc(cm.reason)}</div>` : ''}
          ${canAct ? `
            ${showDeclineBox ? `
              <div class="zy-lc-req-decline-box">
                <input type="text" class="zy-lc-req-reason-inp" id="zy-lc-dec-reason-${reqId}" placeholder="Decline reason (optional)" value="Not available right now">
                <div class="zy-lc-req-actions">
                  <button type="button" class="zy-lc-req-btn is-muted" data-req-cancel-decline="${reqId}">Cancel</button>
                  <button type="button" class="zy-lc-req-btn is-decline" data-req-confirm-decline="${reqId}" ${isBusy ? 'disabled' : ''}>
                    ${isBusy ? '<i class="fas fa-spinner fa-spin"></i>' : '<i class="fas fa-xmark"></i>'} Confirm Decline
                  </button>
                </div>
              </div>
            ` : `
              <div class="zy-lc-req-actions">
                <button type="button" class="zy-lc-req-btn is-accept" data-req-accept="${reqId}" ${(isBusy || availCnt === 0) ? 'disabled' : ''}>
                  ${isBusy ? '<i class="fas fa-spinner fa-spin"></i> Working...' : '<i class="fas fa-check"></i> Accept'}
                </button>
                <button type="button" class="zy-lc-req-btn is-decline" data-req-decline="${reqId}" ${isBusy ? 'disabled' : ''}>
                  <i class="fas fa-xmark"></i> Decline
                </button>
              </div>
            `}
          ` : ''}
          <div class="zy-lc-req-time-foot">${esc(formatTime(m.created_at))}</div>
        </div>
      `;
    }

    const amtStr = Number(cm.amount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
    const payCurr = cm.currency === 'USD' ? '$' : 'Rs. ';
    const metaChips = [];
    metaChips.push(`<span><i class="fas fa-wallet"></i> ${esc(payCurr)}${esc(amtStr)} ${esc(cm.currency || 'PKR')}</span>`);
    if (cm.method) metaChips.push(`<span><i class="fas fa-building-columns"></i> ${esc(cm.method)}</span>`);
    if (cm.txid) metaChips.push(`<span><i class="fas fa-receipt"></i> ${esc(cm.txid)}</span>`);

    return `
      <div class="zy-lc-req-card is-v3 ${statusCls}" data-req-card-id="${reqId}">
        <div class="zy-lc-req-head">
          <div class="zy-lc-req-title-wrap">
            <span class="zy-lc-req-ico is-pay"><i class="fas fa-money-bill-wave"></i></span>
            <div class="zy-lc-req-range-title">Payment</div>
          </div>
          <span class="zy-lc-req-badge ${statusCls}">${statusLabel}</span>
        </div>
        ${metaChips.length ? `<div class="zy-lc-req-chips">${metaChips.join('')}</div>` : ''}
        ${cm.notes ? `<div class="zy-lc-req-note">${esc(cm.notes)}</div>` : ''}
        ${isDeclined && cm.reason ? `<div class="zy-lc-req-outcome is-bad"><i class="fas fa-circle-xmark"></i> ${esc(cm.reason)}</div>` : ''}
        <div class="zy-lc-req-time-foot">${esc(formatTime(m.created_at))}</div>
      </div>
    `;
  }

  function bindInlineRequestCardEvents(feed, conv) {
    feed.querySelectorAll('[data-req-accept]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const reqId = Number(btn.dataset.reqAccept);
        if (!reqId || state.reqBusyIds.has(reqId)) return;
        state.reqBusyIds.add(reqId);
        renderMessagesPane(false);
        try {
          const data = await reqJson(`/api/agent-requests/${reqId}/fulfill`, {
            method: 'POST',
            body: JSON.stringify({})
          });
          if (typeof toast === 'function') {
            toast(`Approved! ${Number(data && data.allocated || 0)} number(s) allocated.`, 'success');
          }
          await loadMessages(conv.id, { silent: true });
          fetchBootstrap(true);
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Could not allocate numbers', 'error');
        } finally {
          state.reqBusyIds.delete(reqId);
          if (state.mounted) renderMessagesPane(false);
        }
      });
    });
    feed.querySelectorAll('[data-req-decline]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.declinePromptReqId = Number(btn.dataset.reqDecline);
        renderMessagesPane(false);
      });
    });
    feed.querySelectorAll('[data-req-cancel-decline]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.declinePromptReqId = null;
        renderMessagesPane(false);
      });
    });
    feed.querySelectorAll('[data-req-confirm-decline]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const reqId = Number(btn.dataset.reqConfirmDecline);
        if (!reqId || state.reqBusyIds.has(reqId)) return;
        const reasonInp = document.getElementById(`zy-lc-dec-reason-${reqId}`);
        const reason = String((reasonInp && reasonInp.value) || 'Not available right now').trim();
        state.reqBusyIds.add(reqId);
        state.declinePromptReqId = null;
        renderMessagesPane(false);
        try {
          await reqJson(`/api/agent-requests/${reqId}/reject`, {
            method: 'POST',
            body: JSON.stringify({ reason })
          });
          if (typeof toast === 'function') toast('Request declined.', 'success');
          await loadMessages(conv.id, { silent: true });
          fetchBootstrap(true);
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Could not decline request', 'error');
        } finally {
          state.reqBusyIds.delete(reqId);
          if (state.mounted) renderMessagesPane(false);
        }
      });
    });
  }

  function renderPendingRequestsBanner() {
    const bar = document.getElementById('zy-lc-pending-bar');
    if (!bar) return;
    const conv = getActiveConv();
    if (!conv) { bar.style.display = 'none'; return; }
    const msgs = state.messagesByConv.get(conv.id) || [];
    const pending = msgs.filter(m => m && !m.deleted && m.card_meta && m.card_meta.status === 'pending');
    if (!pending.length) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    bar.style.display = 'flex';
    bar.innerHTML = `
      <span class="zy-lc-pb-txt"><i class="fas fa-hourglass-half"></i> ${pending.length} Pending Request${pending.length === 1 ? '' : 's'}</span>
      <button type="button" class="zy-lc-pb-jump" id="zy-lc-pb-jump">View</button>
    `;
    const jmp = document.getElementById('zy-lc-pb-jump');
    if (jmp) {
      jmp.onclick = () => {
        const last = pending[pending.length - 1];
        const el = document.querySelector(`[data-msg-id="${last.id}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
    }
  }

  async function openQuickNumbersRequestModal() {
    state.quickNumModalOpen = true;
    state.quickNumLoading = true;
    renderWorkspace();
    try {
      const data = await reqJson('/api/numbers/sms-ranges');
      const list = Array.isArray(data) ? data : (Array.isArray(data && data.data) ? data.data : (Array.isArray(data && data.ranges) ? data.ranges : []));
      state.quickNumRanges = list.filter(r => r && r.status !== 'inactive' && r.status !== 'disabled');
    } catch (_) {
      state.quickNumRanges = [];
    } finally {
      state.quickNumLoading = false;
      if (state.quickNumModalOpen) renderWorkspace();
    }
  }

  function renderQuickNumbersModalHtml() {
    if (!state.quickNumModalOpen) return '';
    return `
      <div class="zy-cg-backdrop" id="zy-qn-backdrop">
        <div class="zy-cg-modal zy-lc-qn-modal" role="dialog" aria-modal="true" aria-label="Request Numbers">
          <div class="zy-cg-head">
            <div class="zy-cg-title"><i class="fas fa-sim-card"></i> Request Numbers</div>
            <button type="button" class="zy-chat-icon-btn" id="zy-qn-close"><i class="fas fa-times"></i></button>
          </div>
          <div class="zy-cg-body">
            ${state.quickNumLoading ? `
              <div style="padding:24px;text-align:center;opacity:.7;"><i class="fas fa-spinner fa-spin"></i> Loading available ranges...</div>
            ` : `
              <label class="zy-gd-label">Range</label>
              <select id="zy-qn-range" class="zy-gd-input">
                <option value="">Select a range...</option>
                ${state.quickNumRanges.map(r => {
                  const name = r.range_name || r.name || `Range #${r.id}`;
                  const country = r.country ? ` (${r.country})` : '';
                  return `<option value="${Number(r.id)}" data-rname="${esc(name)}">${esc(name)}${esc(country)}</option>`;
                }).join('')}
              </select>
              <div class="zy-lc-qn-grid">
                <div>
                  <label class="zy-gd-label">Quantity</label>
                  <input type="number" id="zy-qn-qty" class="zy-gd-input" min="1" max="5000" value="50">
                </div>
                <div>
                  <label class="zy-gd-label">Payterm</label>
                  <select id="zy-qn-term" class="zy-gd-input">
                    <option value="Weekly">Weekly</option>
                    <option value="Monthly">Monthly</option>
                  </select>
                </div>
              </div>
              <label class="zy-gd-label" style="margin-top:10px;">App / CLI (Optional)</label>
              <input type="text" id="zy-qn-app" class="zy-gd-input" maxlength="80" placeholder="e.g. WhatsApp, Telegram, ebay">
              <label class="zy-gd-label" style="margin-top:10px;">Notes (Optional)</label>
              <textarea id="zy-qn-notes" class="zy-gd-input" rows="2" maxlength="240" placeholder="Any preference..."></textarea>
            `}
          </div>
          <div class="zy-cg-foot">
            <button type="button" class="zy-gd-btn-ghost" id="zy-qn-cancel">Cancel</button>
            <button type="button" class="zy-gd-btn-primary" id="zy-qn-submit" ${state.quickNumLoading ? 'disabled' : ''}>
              <i class="fas fa-paper-plane"></i> Send Request
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderProfileViewHtml() {
    const me = state.me || {};
    const roleLower = String(me.role || 'client').toLowerCase();
    const roleLabel = roleLower === 'owner' ? 'Owner' : (roleLower === 'agent' ? 'Agent' : 'Client');
    const avaUrl = me.avatar_url || '';
    const displayName = me.display_name || me.username || 'Member';
    const walletStr = roleLower === 'client'
      ? `Rs. ${Number(me.balance_pkr || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR`
      : `$${Number(me.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })} USD`;
    const memberSince = formatMemberSince(me.created_at);
    const themeChoice = getCurrentThemeChoice();
    const isStealth = Boolean(me.chat_stealth);
    const agentChatOn = roleLower === 'agent'
      ? (me.client_live_chat_enabled !== undefined ? Boolean(me.client_live_chat_enabled) : (window.ZY_AGENT_CLIENT_LIVE_CHAT_ENABLED !== false))
      : true;

    return `
      <div class="zy-lc-profile-view" id="zy-lc-profile-view">
        <div class="zy-lc-prof-topbar">
          <button type="button" class="zy-chat-back-btn zy-lc-prof-exit-btn" id="zy-lc-prof-exit-btn" title="Back to Panel" aria-label="Back to Panel">
            <i class="fas fa-arrow-left"></i>
          </button>
          <span class="zy-lc-prof-topbar-title">Profile</span>
        </div>
        <div class="zy-lc-prof-hero">
          <div class="zy-lc-prof-ava-wrap">
            <div class="zy-lc-prof-ava ${avaUrl ? 'has-img' : ''}" style="--ava-bg:#1d4ed8;">
              ${avaUrl
                ? `<img src="${esc(avaUrl)}" alt="${esc(displayName)}">`
                : `<span>${esc(String(displayName).slice(0, 2).toUpperCase())}</span>`}
            </div>
            <input type="file" id="zy-lc-prof-ava-inp" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none;">
            <button type="button" class="zy-lc-prof-ava-edit" id="zy-lc-prof-ava-btn" title="Change Profile Photo" ${state.uploadingMyAvatar ? 'disabled' : ''}>
              <i class="fas ${state.uploadingMyAvatar ? 'fa-spinner fa-spin' : 'fa-camera'}"></i>
            </button>
          </div>
          <div class="zy-lc-prof-name">${esc(displayName)}</div>
          <div class="zy-lc-prof-handle">@${esc(me.username || 'user')}</div>
          <span class="zy-lc-prof-role-pill">${esc(roleLabel)}</span>
          ${avaUrl ? `<button type="button" class="zy-lc-prof-rm-photo" id="zy-lc-prof-ava-rm"><i class="fas fa-trash-can"></i> Remove Photo</button>` : ''}
        </div>

        <div class="zy-lc-prof-cards">
          <div class="zy-lc-prof-card">
            <div class="zy-lc-prof-card-title">Account</div>
            <div class="zy-lc-prof-row">
              <span class="zy-lc-prof-row-lbl"><i class="fas fa-envelope"></i> Email</span>
              <span class="zy-lc-prof-row-val">${esc(me.email || 'Not set')}</span>
            </div>
            <div class="zy-lc-prof-row">
              <span class="zy-lc-prof-row-lbl"><i class="fas fa-phone"></i> Contact</span>
              <span class="zy-lc-prof-row-val">${esc(me.phone || 'Not set')}</span>
            </div>
            <div class="zy-lc-prof-row">
              <span class="zy-lc-prof-row-lbl"><i class="fas fa-wallet"></i> Wallet</span>
              <span class="zy-lc-prof-row-val is-mono">${esc(walletStr)}</span>
            </div>
            <div class="zy-lc-prof-row">
              <span class="zy-lc-prof-row-lbl"><i class="fas fa-calendar-check"></i> Member since</span>
              <span class="zy-lc-prof-row-val">${esc(memberSince)}</span>
            </div>
          </div>

          <div class="zy-lc-prof-card">
            <div class="zy-lc-prof-card-title">Appearance</div>
            <div class="zy-lc-theme-seg" role="group" aria-label="Theme">
              <button type="button" class="zy-lc-theme-btn ${themeChoice === 'system' ? 'is-active' : ''}" data-lc-theme="system">
                <i class="fas fa-desktop"></i><span>System</span>
              </button>
              <button type="button" class="zy-lc-theme-btn ${themeChoice === 'light' ? 'is-active' : ''}" data-lc-theme="light">
                <i class="fas fa-sun"></i><span>Light</span>
              </button>
              <button type="button" class="zy-lc-theme-btn ${themeChoice === 'dark' ? 'is-active' : ''}" data-lc-theme="dark">
                <i class="fas fa-moon"></i><span>Dark</span>
              </button>
            </div>
          </div>

          ${(roleLower === 'agent' || roleLower === 'owner') ? `
            <div class="zy-lc-prof-card">
              <div class="zy-lc-prof-card-title">Chat Controls</div>
              <div class="zy-lc-prof-row">
                <span class="zy-lc-prof-row-lbl"><i class="fas fa-eye${isStealth ? '-slash' : ''}"></i> Presence Mode</span>
                <button type="button" class="zy-chat-stealth-btn ${isStealth ? 'is-stealth' : 'is-live'}" id="zy-chat-stealth-btn">
                  <span class="zy-stealth-dot ${isStealth ? 'is-off' : 'is-red'}"></span>
                  <span>${isStealth ? 'Hidden' : 'Online'}</span>
                </button>
              </div>
              ${roleLower === 'agent' ? `
                <div class="zy-lc-prof-row">
                  <span class="zy-lc-prof-row-lbl"><i class="fas fa-${agentChatOn ? 'comments' : 'comment-slash'}"></i> Clients Live Chat</span>
                  <button type="button" class="zy-chat-stealth-btn ${agentChatOn ? 'is-live' : 'is-stealth'}" id="zy-chat-client-toggle-btn">
                    <span>${agentChatOn ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              ` : ''}
            </div>
          ` : ''}

          <div class="zy-lc-prof-card zy-lc-prof-actions">
            <button type="button" class="zy-lc-prof-act-btn" id="zy-lc-prof-back-panel">
              <span><i class="fas fa-arrow-left"></i> Back to Panel</span>
              <i class="fas fa-chevron-right"></i>
            </button>
            <button type="button" class="zy-lc-prof-act-btn is-danger" id="zy-lc-prof-logout">
              <span><i class="fas fa-right-from-bracket"></i> Log out</span>
              <i class="fas fa-chevron-right"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function syncDockBadges() {
    const groupsBadge = document.getElementById('zy-lc-dock-groups-badge');
    const chatBadge = document.getElementById('zy-lc-dock-chat-badge');
    const chBadge = document.getElementById('zy-lc-dock-channel-badge');
    const roleLower = String((state.me && state.me.role) || 'client').toLowerCase();
    const grpUnread = state.conversations.filter(c => c.type === 'agent_group').reduce((s, c) => s + Number(c.unread_count || 0), 0);
    const reqCount = state.conversations.filter(c => c.type === 'agent_client' || c.type === 'owner_agent').reduce((s, c) => s + Number(c.pending_request_count || 0), 0);
    const chUnread = state.conversations.filter(c => c.type === 'agent_channel').reduce((s, c) => s + Number(c.unread_count || 0), 0);
    const dmUnread = state.conversations.filter(c => c.type === 'agent_client' || c.type === 'owner_agent').reduce((s, c) => s + Number(c.unread_count || 0), 0);

    const setB = (el, n) => {
      if (!el) return;
      if (n > 0) { el.textContent = n > 99 ? '99+' : String(n); el.style.display = 'inline-flex'; }
      else { el.style.display = 'none'; }
    };
    setB(groupsBadge, roleLower === 'owner' ? dmUnread : grpUnread);
    setB(chatBadge, roleLower === 'client' ? dmUnread : (dmUnread + reqCount));
    setB(chBadge, chUnread);
  }

  function renderFloatingDockHtml() {
    const roleLower = String((state.me && state.me.role) || 'client').toLowerCase();
    const groupsLbl = roleLower === 'owner' ? 'Agents' : 'Groups';
    const supportSvg = `<svg class="zy-lc-dock-svg" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8.5L4 21.5V18a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2.5 5.2a.9.9 0 0 0 0 1.8h11a.9.9 0 0 0 0-1.8h-11zm0 4a.9.9 0 0 0 0 1.8h7.5a.9.9 0 0 0 0-1.8H6.5z"/></svg>`;
    const items = [
      { key: 'groups', label: groupsLbl, icon: roleLower === 'owner' ? 'fa-user-tie' : 'fa-user-group', svg: '', colCls: 'is-col-blue', title: groupsLbl, badgeId: 'zy-lc-dock-groups-badge' },
      { key: 'chat', label: roleLower === 'client' ? 'Support' : 'Chats', svg: supportSvg, icon: '', colCls: 'is-col-green', title: roleLower === 'client' ? 'Support Chat' : 'Chats', badgeId: 'zy-lc-dock-chat-badge' },
      { key: 'channel', label: 'Channel', icon: 'fa-bullhorn', svg: '', colCls: 'is-col-amber', title: 'Channel', badgeId: 'zy-lc-dock-channel-badge' },
      { key: 'profile', label: 'Profile', icon: 'fa-user', svg: '', colCls: 'is-col-teal', title: 'Profile Settings', badgeId: '' }
    ];
    return `
      <nav class="zy-lc-dock" aria-label="Live Chat Navigation">
        ${items.map(it => `
          <button type="button" class="zy-lc-dock-btn ${it.colCls} ${state.dockTab === it.key ? 'is-active' : ''}" data-dock-tab="${it.key}" title="${esc(it.title)}" aria-label="${esc(it.title)}">
            ${it.svg ? it.svg : `<i class="fas ${it.icon}"></i>`}
            <span class="zy-lc-dock-lbl">${it.label}</span>
            ${it.badgeId ? `<span class="zy-lc-dock-badge" id="${it.badgeId}" style="display:none;">0</span>` : ''}
          </button>
        `).join('')}
      </nav>
    `;
  }

  async function switchDockTab(tab) {
    state.dockTab = tab;
    state.filterTab = 'all';
    state.drawerOpen = false;
    state.emojiOpen = false;
    state.reactionPickerMsgId = null;
    state.reactEmojiExpanded = false;
    const roleLower = String((state.me && state.me.role) || 'client').toLowerCase();

    if (tab === 'groups') {
      if (roleLower === 'owner') {
        const dms = state.conversations.filter(c => c.type === 'owner_agent');
        if (dms.length === 1) {
          state.activeConvId = dms[0].id;
          state.mobileShowThread = window.innerWidth > 900;
        } else {
          state.mobileShowThread = false;
        }
        renderWorkspace();
        return;
      }
      // Agent & Client: if exactly 1 group, keep it directly open! If 2+, show list.
      const myGroups = state.conversations.filter(c => c.type === 'agent_group');
      if (myGroups.length === 1) {
        state.activeConvId = myGroups[0].id;
        state.mobileShowThread = true;
        renderWorkspace();
        await loadMessages(myGroups[0].id, { silent: true });
        return;
      }
      state.activeConvId = myGroups.length && window.innerWidth > 900 ? myGroups[0].id : null;
      state.mobileShowThread = false;
      renderWorkspace();
      if (state.activeConvId) await loadMessages(state.activeConvId, { silent: true });
      return;
    }

    if (tab === 'channel') {
      const chs = state.conversations.filter(c => c.type === 'agent_channel');
      if (chs.length === 1) {
        state.activeConvId = chs[0].id;
        state.mobileShowThread = true;
        renderWorkspace();
        await loadMessages(chs[0].id, { silent: true });
        return;
      }
      if (chs.length >= 2) {
        const activeIsCh = chs.some(c => Number(c.id) === Number(state.activeConvId));
        if (!activeIsCh) state.activeConvId = chs[0].id;
        state.mobileShowThread = false;
      } else {
        state.activeConvId = null;
        state.mobileShowThread = false;
      }
      renderWorkspace();
      if (state.activeConvId && window.innerWidth > 900) await loadMessages(state.activeConvId, { silent: true });
      return;
    }

    if (tab === 'chat') {
      if (roleLower === 'client') {
        const dm = state.conversations.find(c => c.type === 'agent_client');
        if (dm) {
          state.activeConvId = dm.id;
          state.mobileShowThread = true;
          renderWorkspace();
          await loadMessages(dm.id, { silent: true });
          return;
        }
        const agContact = state.contacts.find(ct => ct.role === 'agent');
        if (agContact) {
          await openDirectWithContact(agContact.key);
          return;
        }
      } else {
        const dmList = state.conversations.filter(c => c.type === 'agent_client' || c.type === 'owner_agent');
        if (window.innerWidth > 900 && dmList.length > 0) {
          const curIsDm = dmList.some(c => Number(c.id) === Number(state.activeConvId));
          state.activeConvId = curIsDm ? state.activeConvId : dmList[0].id;
          state.mobileShowThread = false;
          renderWorkspace();
          await loadMessages(state.activeConvId, { silent: true });
          return;
        }
        state.activeConvId = null;
        state.mobileShowThread = false;
        renderWorkspace();
        return;
      }
      state.mobileShowThread = false;
      renderWorkspace();
      return;
    }

    // Profile tab
    state.mobileShowThread = false;
    renderWorkspace();
  }

  function renderWorkspace() {
    const root = document.getElementById(state.containerId);
    if (!root) { state.mounted = false; return; }
    captureActiveComposerState();
    const isAgent = state.me && state.me.role === 'agent';
    const isOwner = state.me && state.me.role === 'owner';
    const isAdminRole = Boolean(isAgent || isOwner);
    const isProfileTab = state.dockTab === 'profile';
    const isThreadOpen = Boolean(state.mobileShowThread && state.activeConvId && !isProfileTab);
    const dmConvs = state.conversations.filter(c => c.type === 'agent_client' || c.type === 'owner_agent');
    const grpConvs = state.conversations.filter(c => c.type === 'agent_group');
    const unreadDmCount = dmConvs.filter(c => Number(c.unread_count || 0) > 0).length;
    const unreadGrpCount = grpConvs.filter(c => Number(c.unread_count || 0) > 0).length;
    const reqChatsCount = dmConvs.filter(c => Number(c.pending_request_count || 0) > 0).length;

    const tabsList = (state.dockTab === 'chat' && isAdminRole)
      ? [
          ['all', 'All'],
          ['unread', 'Unread'],
          ['requests', 'Requests']
        ]
      : ((state.dockTab === 'groups' && isAgent && grpConvs.length > 1)
          ? [['all', 'All'], ['unread', 'Unread']]
          : []);

    const showListCreateGroup = Boolean(isAgent && state.dockTab === 'groups');
    const showListCreateCh = Boolean(isAgent && state.dockTab === 'channel');

    root.innerHTML = `
      <div class="zy-chat-shell zy-lc-v2 ${state.isFloatingWin ? 'is-pc-float' : ''} is-dock-${state.dockTab} ${isThreadOpen ? 'is-mobile-thread is-profile-open' : ''}" id="zy-chat-shell">
        ${state.isFloatingWin ? `
          <div class="zy-lc-float-ctrl-bar">
            <span class="zy-lc-float-brand"><span class="zy-lc-float-dot"></span>Live Chat</span>
            <div class="zy-lc-float-ctrl-btns">
              <button type="button" class="zy-lc-float-ctrl-btn" id="zy-lc-float-expand" title="Open Full Screen" aria-label="Open Full Screen"><i class="fas fa-up-right-and-down-left-from-center"></i></button>
              <button type="button" class="zy-lc-float-ctrl-btn is-close" id="zy-lc-float-close" title="Minimize" aria-label="Minimize"><i class="fas fa-minus"></i></button>
            </div>
          </div>
        ` : ''}
        <div class="zy-lc-body">
          ${isProfileTab ? renderProfileViewHtml() : `
            <aside class="zy-chat-left zy-lc-list-pane">
              <div class="zy-lc-list-head">
                <button type="button" class="zy-chat-back-btn zy-lc-list-exit-btn" id="zy-chat-exit-panel" title="Back to Panel" aria-label="Back to Panel">
                  <i class="fas fa-arrow-left"></i>
                </button>
                <div class="zy-chat-search-wrap zy-lc-search-wrap">
                  <i class="fas fa-magnifying-glass"></i>
                  <input type="text" id="zy-chat-search" class="zy-chat-search" placeholder="Search ${state.dockTab === 'groups' ? (isOwner ? 'agents' : 'groups') : (state.dockTab === 'channel' ? 'updates' : (isAgent ? 'clients' : 'chats'))}..." value="${esc(state.search)}">
                </div>
                ${showListCreateCh ? `
                  <button type="button" class="zy-chat-new-grp-btn is-ch zy-lc-list-add-btn" id="zy-chat-new-channel" title="Create Announcement Channel"><i class="fas fa-plus"></i></button>
                ` : (showListCreateGroup ? `
                  <button type="button" class="zy-chat-new-grp-btn zy-lc-list-add-btn" id="zy-chat-new-group" title="Create Group"><i class="fas fa-plus"></i></button>
                ` : '')}
              </div>
              ${tabsList.length ? `
                <div class="zy-chat-tabs zy-lc-filter-chips" role="tablist">
                  ${tabsList.map(([k, lbl]) => `
                    <button type="button" class="zy-chat-tab zy-lc-chip ${state.filterTab === k ? 'is-active' : ''}" data-ftab="${k}">
                      <span>${lbl}</span>
                      ${k === 'unread' ? `<span class="zy-chat-tab-cnt" id="zy-chat-unread-tab-cnt" style="display:${(state.dockTab === 'groups' ? unreadGrpCount : unreadDmCount) > 0 ? 'inline-flex' : 'none'};">${(state.dockTab === 'groups' ? unreadGrpCount : unreadDmCount) > 99 ? '99+' : (state.dockTab === 'groups' ? unreadGrpCount : unreadDmCount)}</span>` : ''}
                      ${k === 'requests' && reqChatsCount > 0 ? `<span class="zy-chat-tab-cnt is-req">${reqChatsCount}</span>` : ''}
                    </button>
                  `).join('')}
                </div>
              ` : ''}
              <div class="zy-chat-inbox-list" id="zy-chat-inbox-list"></div>
              ${(isAgent && state.dockTab === 'chat') ? `
                <button type="button" class="zy-lc-fab-newchat" id="zy-lc-fab-newchat">
                  <i class="fas fa-pen-to-square"></i>
                  <span>New chat</span>
                </button>
              ` : ''}
            </aside>
            <section class="zy-chat-right" id="zy-chat-right"></section>
          `}
        </div>

        ${renderFloatingDockHtml()}
      </div>
      ${renderCreateGroupModalHtml()}
      ${renderQuickNumbersModalHtml()}
    `;

    // Wire Floating Bottom Dock
    root.querySelectorAll('[data-dock-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchDockTab(btn.dataset.dockTab));
    });
    syncDockBadges();

    const exitPanelBtn = document.getElementById('zy-chat-exit-panel');
    if (exitPanelBtn) exitPanelBtn.addEventListener('click', () => exitLiveChatToPanel());
    const floatExpandBtn = document.getElementById('zy-lc-float-expand');
    if (floatExpandBtn) floatExpandBtn.addEventListener('click', () => expandFloatingToFullPage());
    const floatCloseBtn = document.getElementById('zy-lc-float-close');
    if (floatCloseBtn) floatCloseBtn.addEventListener('click', () => closeFloatingChat());
    const topReqBtn = document.getElementById('zy-lc-top-req-btn');
    if (topReqBtn) topReqBtn.addEventListener('click', () => openQuickNumbersRequestModal());

    // Wire Profile View events
    if (isProfileTab) {
      const pExitTop = document.getElementById('zy-lc-prof-exit-btn');
      if (pExitTop) pExitTop.addEventListener('click', () => exitLiveChatToPanel());
      const pBack = document.getElementById('zy-lc-prof-back-panel');
      if (pBack) pBack.addEventListener('click', () => exitLiveChatToPanel());
      const pLogout = document.getElementById('zy-lc-prof-logout');
      if (pLogout) {
        pLogout.addEventListener('click', () => {
          if (typeof window.logout === 'function') window.logout();
          else if (typeof window.handleLogout === 'function') window.handleLogout();
          else window.location.href = '/logout';
        });
      }
      root.querySelectorAll('[data-lc-theme]').forEach(btn => {
        btn.addEventListener('click', () => applyLiveChatThemeChoice(btn.dataset.lcTheme));
      });
      const avaBtn = document.getElementById('zy-lc-prof-ava-btn');
      const avaInp = document.getElementById('zy-lc-prof-ava-inp');
      if (avaBtn && avaInp) {
        avaBtn.addEventListener('click', () => avaInp.click());
        avaInp.addEventListener('change', async () => {
          const f = avaInp.files && avaInp.files[0];
          avaInp.value = '';
          if (!f) return;
          state.uploadingMyAvatar = true;
          renderWorkspace();
          try {
            const dataUri = await fileToAvatarDataUri(f);
            const res = await reqJson('/api/user/profile/avatar', {
              method: 'POST',
              body: JSON.stringify({ image: dataUri })
            });
            if (res && res.avatar_url && state.me) {
              state.me.avatar_url = res.avatar_url;
              if (typeof toast === 'function') toast('Profile photo updated!', 'success');
            }
          } catch (err) {
            if (typeof toast === 'function') toast(err.message || 'Could not update photo', 'error');
          } finally {
            state.uploadingMyAvatar = false;
            if (state.mounted) renderWorkspace();
          }
        });
      }
      const avaRm = document.getElementById('zy-lc-prof-ava-rm');
      if (avaRm) {
        avaRm.addEventListener('click', async () => {
          state.uploadingMyAvatar = true;
          renderWorkspace();
          try {
            await reqJson('/api/user/profile/avatar', { method: 'DELETE' });
            if (state.me) state.me.avatar_url = '';
            if (typeof toast === 'function') toast('Profile photo removed.', 'success');
          } catch (err) {
            if (typeof toast === 'function') toast(err.message || 'Failed to remove photo', 'error');
          } finally {
            state.uploadingMyAvatar = false;
            if (state.mounted) renderWorkspace();
          }
        });
      }
    }

    const stealthBtn = document.getElementById('zy-chat-stealth-btn');
    if (stealthBtn) stealthBtn.addEventListener('click', () => togglePresenceStealth());
    const clientChatToggleBtn = document.getElementById('zy-chat-client-toggle-btn');
    if (clientChatToggleBtn) clientChatToggleBtn.addEventListener('click', () => toggleAgentClientLiveChat());

    const fabNewChat = document.getElementById('zy-lc-fab-newchat');
    if (fabNewChat) {
      fabNewChat.addEventListener('click', () => {
        state.filterTab = 'all';
        const srch = document.getElementById('zy-chat-search');
        renderWorkspace();
        setTimeout(() => {
          const s = document.getElementById('zy-chat-search');
          if (s) s.focus();
        }, 40);
      });
    }

    const searchInp = document.getElementById('zy-chat-search');
    if (searchInp) {
      searchInp.addEventListener('input', (e) => {
        state.search = e.target.value || '';
        renderInboxList();
      });
    }

    root.querySelectorAll('[data-ftab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.filterTab = btn.dataset.ftab;
        root.querySelectorAll('[data-ftab]').forEach(b => b.classList.toggle('is-active', b.dataset.ftab === state.filterTab));
        renderInboxList();
      });
    });

    // Wire Quick Numbers Request Modal
    const qnClose = () => { state.quickNumModalOpen = false; renderWorkspace(); };
    const qnC1 = document.getElementById('zy-qn-close');
    const qnC2 = document.getElementById('zy-qn-cancel');
    if (qnC1) qnC1.addEventListener('click', qnClose);
    if (qnC2) qnC2.addEventListener('click', qnClose);
    const qnSub = document.getElementById('zy-qn-submit');
    if (qnSub) {
      qnSub.addEventListener('click', async () => {
        const rangeSel = document.getElementById('zy-qn-range');
        const rangeId = Number((rangeSel && rangeSel.value) || 0);
        const opt = rangeSel && rangeSel.options[rangeSel.selectedIndex];
        const rangeName = (opt && opt.getAttribute('data-rname')) || '';
        const quantity = Math.max(1, parseInt(document.getElementById('zy-qn-qty')?.value || '0', 10) || 0);
        const payterm = document.getElementById('zy-qn-term')?.value || 'Weekly';
        const appName = String(document.getElementById('zy-qn-app')?.value || '').trim();
        const notes = String(document.getElementById('zy-qn-notes')?.value || '').trim();
        if (!rangeId || !quantity) {
          if (typeof toast === 'function') toast('Please select a range and quantity.', 'error');
          return;
        }
        qnSub.disabled = true;
        qnSub.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
        try {
          await reqJson('/api/client-requests', {
            method: 'POST',
            body: JSON.stringify({ range_id: rangeId, range_name: rangeName, quantity, payterm, app_name: appName, notes })
          });
          state.quickNumModalOpen = false;
          if (typeof toast === 'function') toast('Number request sent inside chat!', 'success');
          if (state.activeConvId) await loadMessages(state.activeConvId, { silent: true });
          else await switchDockTab('chat');
          renderWorkspace();
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Could not submit request', 'error');
          qnSub.disabled = false;
          qnSub.innerHTML = '<i class="fas fa-paper-plane"></i> Send Request';
        }
      });
    }

    const newGrpBtn = document.getElementById('zy-chat-new-group');
    if (newGrpBtn) {
      newGrpBtn.addEventListener('click', () => {
        state.createModalMode = 'group';
        state.createModalAvatar = '';
        state.createModalSearch = '';
        state.createModalOpen = true;
        renderWorkspace();
      });
    }
    const newChBtn = document.getElementById('zy-chat-new-channel');
    if (newChBtn) {
      newChBtn.addEventListener('click', () => {
        state.createModalMode = 'channel';
        state.createModalAvatar = '';
        state.createModalSearch = '';
        state.createModalOpen = true;
        renderWorkspace();
      });
    }

    // Wire Create Group / Announcement Channel Modal
    const cgClose = document.getElementById('zy-cg-close');
    const cgCancel = document.getElementById('zy-cg-cancel');
    const cgBackdrop = document.getElementById('zy-cg-backdrop');
    const cgSubmit = document.getElementById('zy-cg-submit');
    const closeCreate = () => {
      state.createModalOpen = false;
      state.createModalAvatar = '';
      state.createModalSearch = '';
      renderWorkspace();
    };
    if (cgClose) cgClose.addEventListener('click', closeCreate);
    if (cgCancel) cgCancel.addEventListener('click', closeCreate);
    if (cgBackdrop) {
      cgBackdrop.addEventListener('click', (e) => {
        if (e.target === cgBackdrop && typeof window.zyNudgeModal === 'function') {
          window.zyNudgeModal(cgBackdrop.querySelector('.zy-cg-modal, .zy-chat-modal') || cgBackdrop.firstElementChild);
        }
      });
    }
    root.querySelectorAll('[data-cg-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.cgMode === 'channel' ? 'channel' : 'group';
        if (state.createModalMode !== nextMode) {
          state.createModalMode = nextMode;
          renderWorkspace();
        }
      });
    });
    const cgAvaPick = document.getElementById('zy-cg-ava-pick');
    const cgAvaInput = document.getElementById('zy-cg-ava-input');
    if (cgAvaPick && cgAvaInput) {
      cgAvaPick.addEventListener('click', () => cgAvaInput.click());
      cgAvaInput.addEventListener('change', async () => {
        const f = cgAvaInput.files && cgAvaInput.files[0];
        cgAvaInput.value = '';
        if (!f) return;
        try {
          state.createModalAvatar = await fileToAvatarDataUri(f);
          renderWorkspace();
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Invalid image', 'error');
        }
      });
    }
    const cgAvaRm = document.getElementById('zy-cg-ava-rm');
    if (cgAvaRm) {
      cgAvaRm.addEventListener('click', () => {
        state.createModalAvatar = '';
        renderWorkspace();
      });
    }
    const cgClientSearch = document.getElementById('zy-cg-client-search');
    if (cgClientSearch) {
      cgClientSearch.addEventListener('input', (e) => {
        const q = String(e.target.value || '').trim().toLowerCase();
        state.createModalSearch = e.target.value || '';
        document.querySelectorAll('#zy-cg-checklist .zy-cg-check-item').forEach(row => {
          const hay = row.dataset.cgHay || '';
          row.style.display = !q || hay.includes(q) ? '' : 'none';
        });
      });
    }
    const cgSelAll = document.getElementById('zy-cg-sel-all');
    if (cgSelAll) {
      cgSelAll.addEventListener('click', () => {
        const visibleCbs = Array.from(document.querySelectorAll('#zy-cg-checklist .zy-cg-check-item'))
          .filter(r => r.style.display !== 'none')
          .map(r => r.querySelector('.zy-cg-member-cb'))
          .filter(Boolean);
        const allChecked = visibleCbs.length > 0 && visibleCbs.every(cb => cb.checked);
        visibleCbs.forEach(cb => { cb.checked = !allChecked; });
        cgSelAll.textContent = allChecked ? 'Select All' : 'Clear All';
      });
    }
    if (cgSubmit) cgSubmit.addEventListener('click', createGroupFromModal);

    renderInboxList();
    renderThreadArea(true);
    renderSeenModalOverlay();
  }

  // Close emoji popover, reaction picker & mobile more menu on outside click
  document.addEventListener('click', (e) => {
    if (state.emojiOpen) {
      const pop = document.getElementById('zy-chat-emoji-pop');
      const btn = document.getElementById('zy-chat-emoji-toggle');
      if (pop && !pop.contains(e.target) && (!btn || !btn.contains(e.target))) {
        state.emojiOpen = false;
        renderEmojiPopover();
      }
    }
    if (state.reactionPickerMsgId != null) {
      if (Date.now() < state.ignoreOutsideClickUntil) return;
      if (!e.target.closest('.zy-chat-react-picker') && !e.target.closest('[data-act="react"]')) {
        state.reactionPickerMsgId = null;
        state.reactionPickerBelow = false;
        const feed = document.getElementById('zy-chat-feed');
        const prevScroll = feed ? feed.scrollTop : null;
        renderMessagesPane(false);
        if (feed && prevScroll != null) feed.scrollTop = prevScroll;
      }
    }
    if (state.moreMenuOpen) {
      const menu = document.getElementById('zy-chat-more-menu');
      const mBtn = document.getElementById('zy-chat-more-btn');
      if (menu && !menu.contains(e.target) && (!mBtn || !mBtn.contains(e.target))) {
        state.moreMenuOpen = false;
        menu.style.display = 'none';
      }
    }
  });

  // Pin Live Chat shell to visualViewport so mobile keyboard NEVER pushes top bar / username off-screen
  function syncChatViewport() {
    try {
      const vv = window.visualViewport;
      const h = vv ? Math.round(vv.height) : window.innerHeight;
      const top = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      const rootStyle = document.documentElement.style;
      if (h > 180) rootStyle.setProperty('--zy-chat-vvh', `${h}px`);
      rootStyle.setProperty('--zy-chat-vvt', `${top}px`);
      if (state.mounted && window.innerWidth <= 768) {
        if (window.scrollY !== 0) window.scrollTo(0, 0);
      }
    } catch (_) {}
  }

  function bindViewportPin() {
    unbindViewportPin();
    syncChatViewport();
    const onVpChange = () => {
      syncChatViewport();
      const feed = document.getElementById('zy-chat-feed');
      if (feed && document.activeElement && document.activeElement.id === 'zy-chat-input') {
        feed.scrollTop = feed.scrollHeight;
      }
    };
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', onVpChange);
      window.visualViewport.addEventListener('scroll', onVpChange);
    }
    window.addEventListener('resize', onVpChange);
    state.viewportCleanup = () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', onVpChange);
        window.visualViewport.removeEventListener('scroll', onVpChange);
      }
      window.removeEventListener('resize', onVpChange);
      try {
        document.documentElement.style.removeProperty('--zy-chat-vvh');
        document.documentElement.style.removeProperty('--zy-chat-vvt');
      } catch (_) {}
    };
  }

  function unbindViewportPin() {
    if (typeof state.viewportCleanup === 'function') {
      try { state.viewportCleanup(); } catch (_) {}
      state.viewportCleanup = null;
    }
  }

  let _mvCardTickTimer = null;
  function stopMethodCardCountdownTick() {
    if (_mvCardTickTimer) {
      clearInterval(_mvCardTickTimer);
      _mvCardTickTimer = null;
    }
  }
  function startMethodCardCountdownTick() {
    stopMethodCardCountdownTick();
    const isClientViewer = String(state.me?.role || '').toLowerCase() === 'client';
    _mvCardTickTimer = setInterval(() => {
      if (!state.mounted) { stopMethodCardCountdownTick(); return; }
      const nodes = document.querySelectorAll('[data-zy-mv-exp]');
      if (!nodes.length) return;
      let anyClientExpired = false;
      nodes.forEach(el => {
        const exp = el.getAttribute('data-zy-mv-exp');
        if (!exp || typeof window.zyMvFormatCountdown !== 'function') return;
        const cd = window.zyMvFormatCountdown(exp);
        if (cd.expired) {
          if (isClientViewer) {
            anyClientExpired = true;
          } else {
            el.classList.add('is-expired');
            el.innerHTML = `<i class="fas fa-lock"></i> Expired for Client`;
          }
        } else {
          el.innerHTML = `<i class="fas fa-hourglass-half"></i> ${esc(cd.text)} left`;
        }
      });
      if (anyClientExpired) {
        renderMessagesPane(false);
      }
    }, 1000);
  }

  async function openChatMethodPickerModal(conv) {
    if (!conv || !conv.id) return;
    let methods = [];
    try {
      const ov = await apiFetch('/api/method-vault/agent/overview');
      methods = Array.isArray(ov?.methods) ? ov.methods : [];
    } catch (err) {
      if (typeof toast === 'function') toast(err.message || 'Could not load Method Vault', 'error');
      return;
    }
    if (!methods.length) {
      if (typeof toast === 'function') toast('No saved App Methods in your Vault yet. Upload one in Apps Method first.', 'warning');
      return;
    }
    const existing = document.getElementById('zy-chat-mv-modal');
    if (existing) existing.remove();
    const wrap = document.createElement('div');
    wrap.id = 'zy-chat-mv-modal';
    wrap.className = 'zy-mv-player-backdrop';
    wrap.innerHTML = `
      <div class="zy-mv-chat-send-dialog" role="dialog" aria-modal="true" aria-label="Send App Method">
        <div class="zy-mv-player-head">
          <div class="zy-mv-player-title-wrap">
            <span class="zy-mv-player-ico"><i class="fas fa-film"></i></span>
            <div style="min-width:0;">
              <div class="zy-mv-player-title">Send App Method from Vault</div>
              <div class="zy-mv-player-sub">To: ${esc(conv.title || 'Chat')}</div>
            </div>
          </div>
          <button type="button" class="zy-mv-head-btn is-close" id="zy-cmv-close"><i class="fas fa-times"></i></button>
        </div>
        <div style="padding:16px;display:flex;flex-direction:column;gap:12px;">
          <div>
            <label class="zy-lbl">Select App Method *</label>
            <select id="zy-cmv-method" class="zy-input">
              ${methods.map(m => `<option value="${Number(m.id)}" data-def-hrs="${Number(m.default_hours || 24)}">${esc(m.app_name)}${m.has_video ? ' 🎬' : ''}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="zy-lbl">Quick Auto-Hide Timer</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap;" id="zy-cmv-presets">
              ${[['30m', 30], ['1h', 60], ['2h', 120], ['4h', 240], ['12h', 720], ['24h', 1440], ['48h', 2880]].map(([lbl, mins]) =>
                `<button type="button" class="btn btn-outline btn-xs" data-cmv-mins="${mins}">${lbl}</button>`
              ).join('')}
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div>
              <label class="zy-lbl">Hours</label>
              <input type="number" id="zy-cmv-hrs" class="zy-input" value="${Number(methods[0]?.default_hours || 24)}" min="0" max="720">
            </div>
            <div>
              <label class="zy-lbl">Minutes</label>
              <input type="number" id="zy-cmv-mins" class="zy-input" value="0" min="0" max="59">
            </div>
          </div>
          <div>
            <label class="zy-lbl">Custom Caption / Note (Optional)</label>
            <textarea id="zy-cmv-note" class="zy-input" rows="2" placeholder="Leave blank to use saved caption…"></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
            <button type="button" class="zy-btn-grey" id="zy-cmv-cancel">Cancel</button>
            <button type="button" class="zy-btn-blue" id="zy-cmv-send"><i class="fas fa-paper-plane"></i> Send Method</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    const closeMe = () => wrap.remove();
    wrap.addEventListener('click', (e) => { if (e.target === wrap) closeMe(); });
    wrap.querySelector('#zy-cmv-close')?.addEventListener('click', closeMe);
    wrap.querySelector('#zy-cmv-cancel')?.addEventListener('click', closeMe);
    const sel = wrap.querySelector('#zy-cmv-method');
    const hrsIn = wrap.querySelector('#zy-cmv-hrs');
    const minsIn = wrap.querySelector('#zy-cmv-mins');
    if (sel && hrsIn && minsIn) {
      sel.addEventListener('change', () => {
        const opt = sel.options[sel.selectedIndex];
        const dh = Number(opt?.getAttribute('data-def-hrs') || 24);
        hrsIn.value = String(dh);
        minsIn.value = '0';
      });
    }
    wrap.querySelectorAll('[data-cmv-mins]').forEach(b => {
      b.addEventListener('click', () => {
        const total = Number(b.getAttribute('data-cmv-mins') || 60);
        if (hrsIn) hrsIn.value = String(Math.floor(total / 60));
        if (minsIn) minsIn.value = String(total % 60);
      });
    });
    const sendBtn = wrap.querySelector('#zy-cmv-send');
    if (sendBtn) {
      sendBtn.addEventListener('click', async () => {
        const method_id = Number(sel?.value || 0);
        const totalMinutes = (Math.max(0, parseInt(hrsIn?.value || '0', 10) || 0) * 60)
          + Math.max(0, parseInt(minsIn?.value || '0', 10) || 0);
        if (!method_id || totalMinutes < 1) {
          if (typeof toast === 'function') toast('Pick a method and set at least 1 minute timer', 'error');
          return;
        }
        sendBtn.disabled = true;
        sendBtn.textContent = 'Sending…';
        try {
          const res = await apiFetch('/api/method-vault/agent/send', {
            method: 'POST',
            body: JSON.stringify({
              method_id,
              conversation_id: Number(conv.id),
              duration_minutes: totalMinutes,
              custom_note: (wrap.querySelector('#zy-cmv-note')?.value || '').trim()
            })
          });
          if (res && res.success) {
            closeMe();
            if (typeof toast === 'function') toast('Timed Method Video sent!', 'success');
            await loadMessages(conv.id, { silent: true });
          } else {
            if (typeof toast === 'function') toast(res?.error || 'Could not send method', 'error');
            sendBtn.disabled = false;
            sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Send Method';
          }
        } catch (err) {
          if (typeof toast === 'function') toast(err.message || 'Could not send method', 'error');
          sendBtn.disabled = false;
          sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Send Method';
        }
      });
    }
  }

  // Public API
  const HumexLiveChat = {
    async renderPage(containerId = 'page-content') {
      if (isClientLiveChatDisabled()) {
        window.zySyncClientLiveChatUi(false);
        return;
      }
      if (state.floatingOpen) closeFloatingChat();
      hydrateLcCache();
      state.isFloatingWin = false;
      state.containerId = containerId;
      state.mounted = true;
      try {
        document.documentElement.classList.add('zy-is-live-chat-html');
        document.body.classList.add('zy-is-live-chat');
      } catch (_) {}
      bindViewportPin();
      if (typeof window.zyUpdateBreadcrumb === 'function') {
        window.zyUpdateBreadcrumb('live-chat', 'Live Chat');
      }
      let urlChatId = null;
      try {
        const m = String(window.location.search || '').match(/[?&]chat=(\d+)/);
        if (m) {
          const parsed = Number(m[1]);
          if (Number.isInteger(parsed) && parsed > 0) urlChatId = parsed;
        }
      } catch (_) {}
      if (urlChatId && !state.activeConvId) {
        state.activeConvId = urlChatId;
        state.mobileShowThread = true;
      }
      // Render instantly from memory/cache first (zero blocking wait!)
      const hadCache = state.conversations.length > 0;
      renderWorkspace();
      if (hadCache && state.activeConvId) {
        loadMessages(state.activeConvId, { silent: state.messagesByConv.has(Number(state.activeConvId)) });
      }
      await fetchBootstrap(hadCache);
      if (isClientLiveChatDisabled()) {
        HumexLiveChat.unmount();
        return;
      }
      connectWs();
      if (window.__ZY_PENDING_CHAT_PEER__) {
        const targetPeer = String(window.__ZY_PENDING_CHAT_PEER__);
        window.__ZY_PENDING_CHAT_PEER__ = '';
        state.dockTab = 'chat';
        await openDirectWithContact(targetPeer);
        return;
      }
      const isDesktopVp = window.innerWidth > 900;
      if (state.activeConvId && state.conversations.some(c => Number(c.id) === Number(state.activeConvId))) {
        const activeConvObj = state.conversations.find(c => Number(c.id) === Number(state.activeConvId));
        if (activeConvObj && activeConvObj.type === 'agent_channel') state.dockTab = 'channel';
        else if (activeConvObj && activeConvObj.type === 'agent_group') state.dockTab = 'groups';
        else state.dockTab = 'chat';
        state.mobileShowThread = true;
        syncChatUrlId(state.activeConvId, false);
        renderWorkspace();
        await loadMessages(state.activeConvId, { silent: state.messagesByConv.has(Number(state.activeConvId)) });
      } else if (state.me && (state.me.role === 'client' || state.me.role === 'agent')) {
        // Default landing: Tab 1 (Groups) — 1 group opens directly, 2+ shows list!
        const grps = state.conversations.filter(c => c.type === 'agent_group');
        const dm = state.conversations.find(c => c.type === 'agent_client');
        state.dockTab = 'groups';
        state.filterTab = 'all';
        if (grps.length === 1) {
          await selectConversation(grps[0].id, { replaceHistory: true, skipFocus: true });
        } else if (grps.length >= 2) {
          state.activeConvId = isDesktopVp ? grps[0].id : null;
          state.mobileShowThread = false;
          renderWorkspace();
          if (state.activeConvId) await loadMessages(state.activeConvId, { silent: state.messagesByConv.has(Number(state.activeConvId)) });
        } else if (state.me.role === 'client' && dm) {
          state.dockTab = 'chat';
          await selectConversation(dm.id, { replaceHistory: true, skipFocus: true });
        } else {
          renderWorkspace();
        }
      } else if (isDesktopVp && state.conversations.length > 0) {
        state.dockTab = 'groups';
        state.filterTab = 'all';
        await selectConversation(state.conversations[0].id, { replaceHistory: true, skipFocus: true });
      } else {
        state.dockTab = 'groups';
        state.filterTab = 'all';
        renderWorkspace();
      }
      if (urlChatId && !state.activeConvId) {
        syncChatUrlId(null, false);
      }
    },
    handleHistoryPop(nextChatId) {
      if (!state.mounted || state.isFloatingWin) return;
      const cid = Number(nextChatId || 0);
      if (cid > 0 && state.conversations.some(c => Number(c.id) === cid)) {
        if (Number(state.activeConvId) !== cid || !state.mobileShowThread) {
          selectConversation(cid, { fromHistory: true, skipFocus: true });
        }
      } else if (state.activeConvId || state.mobileShowThread) {
        closeProfileChatInternal(false);
      }
    },
    unmount() {
      if (state.isFloatingWin) return;
      captureActiveComposerState();
      state.mounted = false;
      state.emojiOpen = false;
      state.reactionPickerMsgId = null;
      state.seenModal = null;
      state.moreMenuOpen = false;
      renderSeenModalOverlay();
      unbindViewportPin();
      try {
        document.documentElement.classList.remove('zy-is-live-chat-html');
        document.body.classList.remove('zy-is-live-chat');
      } catch (_) {}
      stopScheduleCountdownTick();
      stopMethodCardCountdownTick();
    },
    refreshBadge: () => fetchBootstrap(true),
    getUnreadCount: () => state.totalUnread,
    openConversation: openConversationFromAnywhere,
    openFloating: openFloatingChat,
    closeFloating: closeFloatingChat,
    openConversationByPeerKey: async (peerKey) => {
      if (!peerKey) return;
      window.__ZY_PENDING_CHAT_PEER__ = String(peerKey);
      if (!state.mounted || !document.getElementById('zy-chat-shell')) {
        if (window.innerWidth > 900) {
          await openFloatingChat();
        } else if (typeof window.loadPage === 'function') {
          window.loadPage('live-chat');
          return;
        }
      }
      state.dockTab = 'chat';
      await openDirectWithContact(String(peerKey));
      window.__ZY_PENDING_CHAT_PEER__ = '';
    }
  };

  window.HumexLiveChat = HumexLiveChat;

  // Boot background live sync + bottom-right floating Live Chat ball on every panel page
  function initBackground() {
    if (window.__AUTH_BLOCKED__) return;
    if (isClientLiveChatDisabled()) {
      window.zySyncClientLiveChatUi(false);
      return;
    }
    hydrateLcCache();
    if (canShowFloatingChatBall()) {
      ensureFloatingChatBall();
      syncSidebarBadge();
    }
    fetchBootstrap(true);
    connectWs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initBackground, 120));
  } else {
    setTimeout(initBackground, 120);
  }
})();
