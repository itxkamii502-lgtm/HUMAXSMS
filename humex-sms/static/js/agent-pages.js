/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — AGENT pages. Requires shared-ui-kit.js
   ═══════════════════════════════════════════════════════════════ */

let ZY_RANGES = [], ZY_CLIENTS = [], ZY_NUMROWS = [];

async function zyFillClients(selectId, label) {
  const res = await apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=200`);
  ZY_CLIENTS = zyList(res).slice().sort((a, b) => String(a.username || '').localeCompare(String(b.username || ''), undefined, { sensitivity: 'base' }));
  const el = document.getElementById(selectId);
  if (el) el.innerHTML = `<option value="">${label || 'Filter Client'}</option>` +
    ZY_CLIENTS.map(c => `<option value="${c.id}">${zyEsc(c.username)}</option>`).join('');
  return ZY_CLIENTS;
}
const zyClientName = id => (ZY_CLIENTS.find(c => String(c.id) === String(id)) || {}).username || '';
const zyNA = v => (v === '' || v == null) ? '<span class="zy-na">NA</span>' : v;

/* ═══ 1. SMS RANGES & RATECARD MASTER CATALOG ═════════════════════════ */
let ZY_AGENT_RANGE_LIST = [];

async function pgSmsRanges(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyAgtRangesWorkspace = ws;
  window._zyAgtRangesReloadFn = () => pgSmsRanges({ workspace: ws });
  const c = document.getElementById('page-content');
  zyCrumb([isWnWs ? 'RANGES' : 'SMS Module', 'Ranges Add']);
  c.innerHTML = `
    <div class="page-header zy-cl-ranges-zoom-head" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>
        <div class="page-title" style="font-size:19px;font-weight:800;">
          <i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-table-list'}" style="color:${isWnWs ? '#0d9488' : '#0ea5e9'};margin-right:6px;"></i> Ranges Add
        </div>
        <div class="page-subtitle" style="font-size:12.5px;font-weight:600;">
          ${isWnWs ? 'Monthly (30/5) {W} termination ranges, agent payout rates, and real-time Whitenoise pool stock.' : 'Master catalog of available API termination ranges, payout rates, and real-time pool stock.'}
        </div>
      </div>
    </div>
    ${isWnWs ? '<div id="wn-auto25-card" style="margin-bottom:12px;"></div>' : ''}
    <div class="apx-card zy-theme-card zy-cl-ranges-zoom zy-cl-ranges-compact" style="border-radius:10px;overflow:hidden;">
      <div class="apx-card-body" id="agt-ranges-table-host" style="padding:0;"></div>
    </div>`;

  try {
    const [rangesRes, myNumsRes, policy, wnAutoRes] = await Promise.all([
      apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`).catch(() => []),
      apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&workspace=${encodeURIComponent(ws)}&limit=100000` : `/api/numbers?workspace=${encodeURIComponent(ws)}&limit=100000`).catch(() => ({ total: 0, data: [] })),
      typeof zyFetchAllocPolicy === 'function' ? zyFetchAllocPolicy() : Promise.resolve({ mode: 'request' }),
      isWnWs ? apiFetch('/api/agent/auto-first25-mode?workspace=whitenoise').catch(() => ({ wn_auto_first25_request_mode: false })) : Promise.resolve(null)
    ]);

    if (isWnWs) {
      window._zyWnAuto25Enabled = Boolean(wnAutoRes && (wnAutoRes.wn_auto_first25_request_mode ?? wnAutoRes.enabled));
      if (typeof zyWnRenderAuto25Card === 'function') zyWnRenderAuto25Card();
    }

    const list = zyList(rangesRes).slice().sort((a, b) => String(a.range_name || a.name || a.country || '').localeCompare(String(b.range_name || b.name || b.country || ''), undefined, { sensitivity: 'base' }));
    const myNums = zyList(myNumsRes);
    ZY_AGENT_RANGE_LIST = list;
    window._zyAgtPolicy = policy || { mode: 'request' };
    const isSelfAlloc = window._zyAgtPolicy.mode === 'self_allocate';

    const host = document.getElementById('agt-ranges-table-host');
    if (!host) return;
    if (!list.length) {
      host.innerHTML = typeof zyEmptyState === 'function'
        ? zyEmptyState(isWnWs ? 'fa-tower-cell' : 'fa-layer-group', isWnWs ? 'No Whitenoise Ranges Available' : 'No Termination Ranges Available', isWnWs ? 'No Monthly (30/5) {W} ranges are published yet.' : 'No active termination ranges are published yet.')
        : `<div style="padding:36px 20px;text-align:center;color:#64748b;">No termination ranges available yet.</div>`;
      return;
    }

    const naHtml = `<span class="zy-na">N/A</span>`;
    let hasAnyWeekly = false;
    let hasAnyMonthly = false;

    const fmtAgentRate = (val) => {
      if (typeof zyFmtMoney === 'function') return zyFmtMoney(val, 6);
      const n = Number(val);
      if (!Number.isFinite(n) || n === 0) return '0';
      return n.toFixed(6).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
    };

    const rows = list.map((r, i) => {
      const rName = r.range_name || r.name || r.country || '—';
      const pts = r.payterms || {};
      const ptInfo = typeof zyResolveRangeActivePayterms === 'function'
        ? zyResolveRangeActivePayterms(r)
        : { active: [r.payterm || 'Weekly'], primary: r.payterm || 'Weekly', isWn: Boolean(r.is_whitenoise) };
      const hasWeekly = ptInfo.active.includes('Weekly');
      const hasMonthly = ptInfo.active.includes('Monthly');
      if (hasWeekly) hasAnyWeekly = true;
      if (hasMonthly) hasAnyMonthly = true;
      const fallbackRate = Number(r.agent_rate ?? r.payout ?? r.rate ?? 0);
      const weeklyRate = hasWeekly ? Number(pts['Weekly'] ?? pts['7/3'] ?? fallbackRate) : null;
      const monthlyRate = hasMonthly ? Number(pts['Monthly'] ?? pts['30/5'] ?? fallbackRate) : null;
      const curr = r.currency || 'USD';
      const currSym = curr === 'EUR' ? '€' : (curr === 'GBP' ? '£' : '$');
      const myRangeNums = myNums.filter(n => {
        if (r.id && n.range_id && Number(n.range_id) === Number(r.id)) return true;
        const nr = n.range_name || n.name || n.country || '';
        return nr.toLowerCase() === rName.toLowerCase();
      });
      const heldCount = Number(r.agent_held_count ?? myRangeNums.length);
      const agentFreePool = Number(r.agent_free_count ?? myRangeNums.filter(n => !n.client_id).length);
      const agentClientHeld = Number(r.agent_client_held_count ?? myRangeNums.filter(n => Boolean(n.client_id)).length);
      const roomCount = Math.max(0, Number(r.owner_free_count ?? r.free_count ?? r.available ?? 0));
      const hasPendingReq = Boolean(r.has_pending_request || Number(r.pending_request_count || 0) > 0);
      const agPolicy = window._zyAgtPolicy || {};
      const agDailyBlocked = Number(agPolicy.daily_limit || 0) > 0 && Number(agPolicy.daily_remaining ?? 0) <= 0;
      const agTotalBlocked = Number(agPolicy.total_limit || 0) > 0 && Number(agPolicy.total_remaining ?? 0) <= 0;
      const agLimitBlocked = agDailyBlocked || agTotalBlocked;
      const agLimitTip = agDailyBlocked
        ? `Daily limit reached (${Number(agPolicy.used_today || 0)}/${Number(agPolicy.daily_limit)} used today). Resets at 00:00 UTC (05:00 AM PKT).`
        : `Overall number holding limit reached (${Number(agPolicy.total_held || 0)}/${Number(agPolicy.total_limit)}). Return numbers to add more.`;
      const isBlockedRange = String(r.range_status || r.status || '').toLowerCase() === 'blocked' || r.active === false;

      const returnBtnHtml = heldCount > 0
        ? `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn zy-btn-return-solid" onclick="zyOpenRangeReturnModal(${r.id || 'null'}, '${zyEsc(rName)}', window._zyAgtRangesReloadFn)" title="Return numbers from ${zyEsc(rName)} by date (${heldCount} held)"><i class="fas fa-rotate-left"></i> Return</button>`
        : `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn zy-btn-return-solid is-disabled" disabled title="No numbers held in this range to return"><i class="fas fa-rotate-left"></i> Return</button>`;

      let allocBtnHtml = '';
      if (isBlockedRange) {
        allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" disabled title="This range is currently blocked.">Blocked</button>`;
      } else if (isSelfAlloc) {
        if (agLimitBlocked) {
          allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" disabled title="${zyEsc(agLimitTip)}"><i class="fas fa-lock"></i> Limit</button>`;
        } else if (roomCount <= 0) {
          allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" disabled title="Not Available — no free numbers are currently in Owner pool.">Not Available</button>`;
        } else {
          allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn zy-btn-alloc-solid" onclick="zyOpenSelfAllocateModal('${zyEsc(rName)}', ${r.id || 'null'}, window._zyAgtPolicy, window._zyAgtRangesReloadFn, ZY_AGENT_RANGE_LIST[${i}])" title="Self-Allocate from ${roomCount.toLocaleString()} free pool numbers"><i class="fas fa-bolt"></i> Self-Alloc</button>`;
        }
      } else {
        if (hasPendingReq) {
          allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-pend" disabled title="You already have a pending request for this range. Please wait for Owner approval."><i class="fas fa-clock"></i> Pending</button>`;
        } else if (agLimitBlocked) {
          allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" disabled title="${zyEsc(agLimitTip)}"><i class="fas fa-lock"></i> Limit</button>`;
        } else if (roomCount <= 0) {
          allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" disabled title="Not Available — no free numbers are currently in Owner pool.">Not Available</button>`;
        } else {
          allocBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-req" onclick="zyOpenRequestNumbersModal('${zyEsc(rName)}', ${r.id || 'null'}, window._zyAgtPolicy, window._zyAgtRangesReloadFn, ZY_AGENT_RANGE_LIST[${i}])" title="Request Numbers (${roomCount.toLocaleString()} free in Owner pool)">Request</button>`;
        }
      }

      const rateLines = [];
      if (weeklyRate !== null) {
        rateLines.push(`<span class="zy-cl-rate-plain">${zyEsc(currSym)} ${fmtAgentRate(weeklyRate)}</span>`);
      }
      if (monthlyRate !== null) {
        rateLines.push(`<span class="zy-cl-rate-plain">${zyEsc(currSym)} ${fmtAgentRate(monthlyRate)}</span>${weeklyRate !== null ? '<span class="zy-cl-rate-sub">30/5</span>' : ''}`);
      }
      const paytermCellHtml = rateLines.length
        ? `<div class="zy-cl-rate-stack">${rateLines.join('')}</div>`
        : naHtml;
      const rateSortVal = Number(weeklyRate ?? monthlyRate ?? 0);

      const totalVal = heldCount;
      const holdVal = agentClientHeld;
      const myFreeVal = agentFreePool;
      const ownerFreeVal = roomCount;
      const totalTip = `Total: ${totalVal.toLocaleString()} number(s) in your account (${holdVal.toLocaleString()} held by Clients + ${myFreeVal.toLocaleString()} in your Free Pool)`;
      const holdTip = `Hold (Clients): ${holdVal.toLocaleString()} active number(s) currently assigned to your Clients`;
      const myFreeTip = `My Free Pool: ${myFreeVal.toLocaleString()} unassigned number(s) ready in your own Agent pool`;
      const ownerFreeTip = ownerFreeVal > 0
        ? `Owner Free Pool: ${ownerFreeVal.toLocaleString()} number(s) available to Self-Allocate / Request`
        : 'Owner Free Pool: 0 — Not currently available from Owner';

      const totalCellHtml = `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-qty" title="${zyEsc(totalTip)}">${totalVal.toLocaleString()}</span></div>`;
      const holdCellHtml = `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-hold" title="${zyEsc(holdTip)}">${holdVal.toLocaleString()}</span></div>`;
      const myFreeCellHtml = `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill ${myFreeVal > 0 ? 'is-agent-free' : 'is-agent-free-empty'}" title="${zyEsc(myFreeTip)}">${myFreeVal.toLocaleString()}</span></div>`;
      const ownerFreeCellHtml = `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-free-col ${ownerFreeVal > 0 ? 'is-free' : 'is-empty'}" title="${zyEsc(ownerFreeTip)}">${ownerFreeVal.toLocaleString()}</span></div>`;

      return [
        { v: rName, h: `<span class="zy-cl-rc-rname">${zyEsc(rName)}</span>${isBlockedRange ? '<span class="zy-cl-rate-sub" style="color:#dc2626;display:block;margin-top:2px;">Blocked</span>' : ''}` },
        { v: rateSortVal, h: paytermCellHtml },
        { v: totalVal, h: totalCellHtml },
        { v: holdVal, h: holdCellHtml },
        { v: myFreeVal, h: myFreeCellHtml },
        { v: ownerFreeVal, h: ownerFreeCellHtml },
        { v: '', h: `<div class="zy-cl-act-row">
          ${allocBtnHtml}
          ${returnBtnHtml}
        </div>` }
      ];
    });

    const payColHeader = isWnWs || (hasAnyMonthly && !hasAnyWeekly) ? '30/5' : '7/3';
    host.innerHTML = zyDT2('dt-ranges', {
      cols: ['Range', payColHeader, 'Total', 'Hold', 'My Free', 'Owner Free', 'Action'],
      sortKeys: ['range', 'rate', 'total', 'hold', 'my_free', 'owner_free', null],
      perPage: 50,
      showSearch: true,
      searchPlaceholder: 'Search range name...',
      rows
    });
    zy2Render('dt-ranges');
  } catch (err) {
    console.error('Failed to load ranges:', err);
    const host = document.getElementById('agt-ranges-table-host');
    if (host) host.innerHTML = `<div class="text-danger" style="padding:20px;text-align:center;">Failed to load SMS Ranges: ${zyEsc(err.message || 'Network error')}</div>`;
  }
}

/* 3-Column Range Specification Modal matching Owner Rate Card */
function zyViewAgentRange(i) {
  const r = ZY_AGENT_RANGE_LIST[i] || {};
  const rName = r.name || r.range_name || `${r.country || ''} ${r.provider || ''}`.trim() || 'Details';
  const pts = r.payterms || {};
  const ptInfo = typeof zyResolveRangeActivePayterms === 'function'
    ? zyResolveRangeActivePayterms(r)
    : { active: [r.payterm || 'Weekly'], primary: r.payterm || 'Weekly', isWn: Boolean(r.is_whitenoise) };
  const fallbackRate = Number(r.agent_rate ?? r.payout ?? r.rate ?? 0);
  const weeklyVal = ptInfo.active.includes('Weekly') ? Number(pts['Weekly'] ?? pts['7/3'] ?? fallbackRate) : null;
  const monthlyVal = ptInfo.active.includes('Monthly') ? Number(pts['Monthly'] ?? pts['30/5'] ?? fallbackRate) : null;
  const curr = r.currency || 'USD';
  const currSym = curr === 'EUR' ? '€' : (curr === 'GBP' ? '£' : '$');
  const clis = r.cli_list || (Array.isArray(r.clis) && r.clis.length ? r.clis.join(', ') : (r.cli || 'All CLIs'));
  const roomCount = Math.max(0, Number(r.owner_free_count ?? r.free_count ?? r.available ?? 0));
  const ptBadge = ptInfo.active.map(pt =>
    typeof zyPaytermBadge === 'function'
      ? zyPaytermBadge(pt)
      : `<b class="badge badge-purple" style="font-size:10.5px;">${zyEsc(pt)}</b>`
  ).join(' ');
  const naCell = `<span class="zy-na">N/A</span>`;
  const safeProvider = ptInfo.isWn || String(r.provider || '').toLowerCase().includes('whitenoise')
    ? 'Monthly Route {W}'
    : (r.provider || 'Direct');

  zyModal(`Range Specification: ${zyEsc(rName)}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:12px;margin-bottom:12px;">
      <!-- Col 1: General Info -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-tower-broadcast" style="color:#0284c7;margin-right:4px;"></i> General Info
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span style="color:#64748b;">Route Type:</span> <b>${zyEsc(safeProvider)}</b></div>
          <div><span style="color:#64748b;">Range Name:</span> <b>${zyEsc(rName)}</b></div>
          <div><span style="color:#64748b;">Country:</span> <b>${zyEsc(r.country || '—')}</b></div>
          <div><span style="color:#64748b;">Prefix:</span> <b class="monospace" style="color:#2563eb;">${zyEsc(r.prefix || '—')}</b></div>
          <div><span style="color:#64748b;">Currency:</span> <b>${zyEsc(curr)}</b></div>
          <div><span style="color:#64748b;">Active Payterm:</span> ${ptBadge}</div>
        </div>
      </div>

      <!-- Col 2: Limits & Routing -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-sliders" style="color:#10b981;margin-right:4px;"></i> Limits &amp; Routing
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span style="color:#64748b;">Status:</span> ${r.active !== false ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-red">Inactive</span>'}</div>
          <div><span style="color:#64748b;">Max SMS / Day:</span> <b>${r.max_sms_day != null ? r.max_sms_day : (r.otp_limit || 'Unlimited')}</b></div>
          <div><span style="color:#64748b;">My Free Pool:</span> <b style="color:#0891b2;">${Number(r.agent_free_count || 0).toLocaleString()} numbers</b></div>
          <div><span style="color:#64748b;">Owner Free Pool:</span> <b style="color:${roomCount > 0 ? '#10b981' : '#dc2626'};">${roomCount.toLocaleString()} numbers</b></div>
          <div><span style="color:#64748b;">Held by Clients:</span> <b>${Number(r.agent_client_held_count || 0).toLocaleString()} numbers</b></div>
          <div><span style="color:#64748b;">Memo:</span> <span style="font-style:italic;">${zyEsc(r.memo || 'None')}</span></div>
          <div><span style="color:#64748b;">Allowed CLIs:</span> <small style="display:block;color:#64748b;line-height:1.3;margin-top:2px;">${zyEsc(clis)}</small></div>
        </div>
      </div>

      <!-- Col 3: Payterm Rates -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-coins" style="color:#d97706;margin-right:4px;"></i> Payterms Rate Card
        </h5>
        <table style="width:100%;font-size:11.5px;border-collapse:collapse;">
          <thead>
            <tr style="border-bottom:1px solid #cbd5e1;text-align:left;color:#64748b;">
              <th style="padding:3px 0;">Schedule</th>
              <th style="padding:3px 0;text-align:right;">Payout Rate</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px dashed #e2e8f0;"><td style="padding:5px 0;">Weekly (7/3) · 3d Hold</td><td style="text-align:right;font-weight:700;color:#16a34a;font-family:monospace;">${weeklyVal !== null ? currSym + ' ' + zyFmtMoney(weeklyVal, 4) : naCell}</td></tr>
            <tr><td style="padding:5px 0;">Monthly (30/5) {W} · 5d Hold</td><td style="text-align:right;font-weight:700;color:#7c3aed;font-family:monospace;">${monthlyVal !== null ? currSym + ' ' + zyFmtMoney(monthlyVal, 4) : naCell}</td></tr>
          </tbody>
        </table>
      </div>
    </div>`,
     `<button class="zy-btn-grey" onclick="closeModal()">Close</button>
     <button class="zy-btn-grey" style="color:#dc2626;border-color:#fecaca;" onclick="closeModal();zyOpenRangeReturnModal(${r.id || 'null'}, '${zyEsc(rName)}', window._zyAgtRangesReloadFn || pgSmsRanges)"><i class="fas fa-rotate-left"></i> Return Numbers</button>
     ${(window._zyAgtPolicy && window._zyAgtPolicy.mode === 'self_allocate')
       ? `<button class="zy-btn-blue" onclick="closeModal();zyOpenSelfAllocateModal('${zyEsc(rName)}', ${r.id || 'null'}, window._zyAgtPolicy, window._zyAgtRangesReloadFn || pgSmsRanges, ZY_AGENT_RANGE_LIST[${i}])"><i class="fas fa-bolt"></i> Self-Allocate Numbers</button>`
       : `<button class="zy-btn-blue" onclick="closeModal();zyOpenRequestNumbersModal('${zyEsc(rName)}', ${r.id || 'null'}, window._zyAgtPolicy, window._zyAgtRangesReloadFn || pgSmsRanges, ZY_AGENT_RANGE_LIST[${i}])"><i class="fas fa-phone-volume"></i> Request Numbers</button>`}`);
}

/* ═══ CLIENT RATE SET (PKR Configuration & Weekly Target) ═════ */
window._zyCrsState = {
  workspace: 'main',
  fx: 280,
  weekly_target: null,
  ranges: [],
  filter: 'all',
  search: '',
  dirty: {}
};

async function zyFetchAgentClientRates(force = false, workspace = null) {
  const ws = workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  window._zyAgentRatesCacheByWs = window._zyAgentRatesCacheByWs || {};
  const cached = window._zyAgentRatesCacheByWs[ws];
  if (!force && cached && (Date.now() - cached._ts < 10000)) {
    return cached;
  }
  const res = await apiFetch(`/api/agent/client-rates?workspace=${encodeURIComponent(ws)}`, { silent: true });
  if (res && res.success) {
    res._ts = Date.now();
    window._zyAgentRatesCacheByWs[ws] = res;
    window._zyAgentRatesCache = res;
    window._zyAgentFxRate = Number(res.usd_to_pkr_rate || 280);
  }
  return res;
}

function zyFindClientRateForRange(ratesData, rangeId, rangeName) {
  const list = Array.isArray(ratesData?.ranges) ? ratesData.ranges : [];
  if (rangeId != null && rangeId !== '') {
    const byId = list.find(r => String(r.range_id) === String(rangeId));
    if (byId) return byId;
  }
  const rn = String(rangeName || '').trim().toLowerCase();
  if (rn) {
    return list.find(r => String(r.range_name || '').trim().toLowerCase() === rn) || null;
  }
  return null;
}

async function pgClientRateSet(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyCrsState.workspace = ws;
  const c = document.getElementById('page-content');
  zyCrumb([isWnWs ? 'CLIENT USERS' : 'NUMBERS & INVENTORY', 'Client Rate Set']);
  c.innerHTML = `
    <div class="page-header" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title" style="font-size:18px;font-weight:800;color:var(--sp-text-primary);">
          <i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-tags'}" style="color:${isWnWs ? '#0d9488' : 'var(--sp-primary)'};margin-right:6px;"></i> Client Rate Set (PKR)
        </div>
        <div class="page-subtitle" style="font-size:12.5px;color:var(--sp-text-secondary);">
          ${isWnWs ? 'All Whitenoise Monthly {W} ranges carry a fixed client payout of Rs. 2.00 PKR / SMS and auto-publish to clients in request-only mode.' : 'Set your per-range API client payout rates in PKR. Unconfigured ranges stay hidden from your clients\' Rate Card.'}
        </div>
      </div>
      <div id="crs-fx-header" style="font-size:12.5px;color:var(--sp-text-secondary);background:var(--sp-bg-surface);border:1px solid var(--sp-border);border-radius:8px;padding:7px 12px;">
        Loading FX rate…
      </div>
    </div>
    <div id="crs-top-cards" style="margin-bottom:14px;"><div class="zy-loading">Loading metric summaries…</div></div>
    <div id="crs-auto25-card" style="margin-bottom:14px;"></div>
    <div id="crs-vault-card" style="margin-bottom:14px;"></div>
    <div class="apx-card zy-theme-card" style="border-radius:10px;overflow:hidden;">
      <div class="zy-crs-toolbar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span style="font-weight:700;font-size:13px;color:var(--sp-text-primary);margin-right:4px;">
            <i class="fas fa-table-list" style="color:${isWnWs ? '#0d9488' : '#0ea5e9'};margin-right:4px;"></i> ${isWnWs ? 'Whitenoise Monthly {W} Ranges' : 'Termination Ranges'} (PKR Client Rates &amp; Per-Range Limits)
          </span>
          <div class="zy-crs-tabs" id="crs-filter-tabs">
            <button type="button" class="zy-crs-tab active" data-filter="all" onclick="zyCrsSetFilter('all')">All</button>
            <button type="button" class="zy-crs-tab" data-filter="pending" onclick="zyCrsSetFilter('pending')">Pending Setup</button>
            <button type="button" class="zy-crs-tab" data-filter="configured" onclick="zyCrsSetFilter('configured')">Published</button>
          </div>
          <input type="text" id="crs-search" class="zy-input" style="height:34px;width:220px;" placeholder="Search range…" oninput="zyCrsSetSearch(this.value)">
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" id="crs-pin-manage-btn" onclick="zyCrsOpenPinManagerModal()">
            <i class="fas fa-key"></i> Security PIN
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="zyCrsReload(true)"><i class="fas fa-rotate"></i> Refresh</button>
          <button type="button" class="btn btn-primary btn-sm" id="crs-save-all-btn" onclick="zyCrsSaveAllModified()" disabled>
            <i class="fas fa-floppy-disk"></i> Save All Modified (0)
          </button>
        </div>
      </div>
      <div class="apx-card-body" id="crs-table-host" style="padding:0;"><div class="zy-loading">Loading ranges…</div></div>
    </div>`;

  window._zyCrsState.dirty = {};
  await zyCrsReload(true);
}

function zyCrsUpdatePinButtonUi() {
  const btn = document.getElementById('crs-pin-manage-btn');
  if (!btn) return;
  const hasPin = Boolean(window._zyCrsState && window._zyCrsState.has_rate_pin);
  const pinEnabled = !window._zyCrsState || window._zyCrsState.rate_pin_enabled !== false;
  if (!pinEnabled) {
    btn.innerHTML = `<i class="fas fa-lock-open" style="color:#d97706;"></i> Rate PIN: OFF`;
  } else if (hasPin) {
    btn.innerHTML = `<i class="fas fa-shield-halved" style="color:#059669;"></i> Rate PIN: ON`;
  } else {
    btn.innerHTML = `<i class="fas fa-key" style="color:#d97706;"></i> Create Rate PIN`;
  }
}

async function zyCrsReload(force = true) {
  const host = document.getElementById('crs-table-host');
  const topEl = document.getElementById('crs-top-cards');
  const fxEl = document.getElementById('crs-fx-header');
  const ws = window._zyCrsState?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  try {
    const res = await zyFetchAgentClientRates(force, ws);
    if (!res || !res.success) {
      throw new Error(res?.error || 'Could not load Client Rate Set');
    }
    window._zyCrsState.fx = Number(res.usd_to_pkr_rate || 280);
    window._zyCrsState.has_rate_pin = Boolean(res.has_rate_pin);
    window._zyCrsState.rate_pin_enabled = res.rate_pin_enabled !== false;
    window._zyCrsState.auto_first25_request_mode = Boolean(res.auto_first25_request_mode);
    window._zyCrsState.weekly_target = res.weekly_target || {};
    window._zyCrsState.ranges = Array.isArray(res.ranges) ? res.ranges : [];
    window._zyCrsState.pending_count = Number(res.pending_count || 0);
    window._zyCrsState.configured_count = Number(res.configured_count || 0);
    window._zyCrsState.return_vault_client_id = res.return_vault_client_id || null;
    window._zyCrsState.return_vault_client_username = res.return_vault_client_username || '';
    window._zyCrsState.return_vault_held_count = Number(res.return_vault_held_count || 0);
    window._zyCrsState.agent_clients = Array.isArray(res.agent_clients) ? res.agent_clients : [];

    if (fxEl) {
      fxEl.innerHTML = `Active FX (Owner): <strong class="zy-crs-num" style="color:var(--sp-text-primary);">1 USD = Rs. ${window._zyCrsState.fx.toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR</strong>`;
    }

    zyCrsUpdatePinButtonUi();
    zyCrsRenderTopCards();
    zyCrsRenderAuto25Card();
    zyCrsRenderVaultCard();
    zyCrsUpdateTabs();
    zyCrsRenderTable();
  } catch (err) {
    if (topEl) topEl.innerHTML = '';
    if (host) {
      host.innerHTML = `<div style="padding:28px;text-align:center;color:var(--sp-danger);">
        <div style="font-weight:700;margin-bottom:6px;">Failed to load Client Rate Set</div>
        <div style="font-size:12.5px;color:var(--sp-text-secondary);margin-bottom:12px;">${zyEsc(err.message || 'Network error')}</div>
        <button type="button" class="btn btn-primary btn-sm" onclick="zyCrsReload(true)">Retry</button>
      </div>`;
    }
  }
}

function zyBuildAutoFirst25CardHtml({ enabled, scope, cbId, handlerName }) {
  const isWn = scope === 'whitenoise';
  const scopeTitle = isWn ? 'Whitenoise Auto Rule' : 'Auto Rule';
  const activeDesc = isWn
    ? 'Live held numbers per client are checked right now across Whitenoise Monthly {W} ranges: clients holding <strong>&lt; 25</strong> numbers in a range auto <strong>Self-Allocate</strong> up to 25; once holding <strong>25+</strong>, any additional numbers (including same-day add-ons) automatically use <strong>Request</strong>.'
    : 'Live held numbers per client are checked right now across API ranges: clients holding <strong>&lt; 25</strong> numbers in a range auto <strong>Self-Allocate</strong> up to 25; once holding <strong>25+</strong>, any additional numbers (including same-day add-ons up to your per-range Max Hold) automatically use <strong>Request</strong>.';
  const offDesc = isWn
    ? 'Tick this option if you want clients in Whitenoise to automatically Self-Allocate their first 25 numbers per range and switch to Request for anything above 25. While unticked, Whitenoise remains standard Request mode.'
    : 'Tick this option if you want clients to automatically Self-Allocate their first 25 numbers per range and switch to Request for anything above 25. While unticked, each range follows its own Client Mode &amp; limits.';
  return `
    <div class="apx-card zy-theme-card" style="border-radius:10px;padding:13px 16px;border:1.5px solid ${enabled ? '#10b981' : 'var(--sp-border,#cbd5e1)'};background:${enabled ? 'rgba(16,185,129,0.06)' : ''};">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="flex:1 1 360px;min-width:250px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:800;font-size:13.5px;color:var(--sp-text-primary);">
              <i class="fas fa-sliders" style="color:${enabled ? '#059669' : '#64748b'};margin-right:5px;"></i> ${scopeTitle}: First 25 Self-Allocate &rarr; Request (&gt;25)
            </span>
            ${enabled
              ? `<span class="badge badge-green" style="font-size:10.5px;">Active Live Rule</span>`
              : `<span class="badge" style="background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;font-size:10.5px;">${isWn ? 'Disabled (Request Only)' : 'Disabled (Per-Range Classic Mode)'}</span>`}
          </div>
          <div style="font-size:12px;color:var(--sp-text-secondary);margin-top:4px;line-height:1.45;">
            ${enabled ? activeDesc : offDesc}
          </div>
        </div>
        <label style="display:inline-flex;align-items:center;gap:10px;cursor:pointer;padding:8px 14px;border-radius:8px;border:1px solid ${enabled ? '#10b981' : 'var(--sp-border,#cbd5e1)'};background:var(--sp-bg-surface,#ffffff);font-weight:700;font-size:12.5px;color:var(--sp-text-primary);user-select:none;">
          <input type="checkbox" id="${cbId}" ${enabled ? 'checked' : ''} onchange="${handlerName}(this.checked, this)" style="width:17px;height:17px;accent-color:#059669;cursor:pointer;">
          <span>${enabled ? 'Enabled (First 25 Self &rarr; Request)' : 'Enable Auto First-25 Rule'}</span>
        </label>
      </div>
    </div>`;
}

function zyCrsRenderAuto25Card() {
  const host = document.getElementById('crs-auto25-card');
  if (!host) return;
  const enabled = Boolean(window._zyCrsState && window._zyCrsState.auto_first25_request_mode);
  host.innerHTML = zyBuildAutoFirst25CardHtml({
    enabled,
    scope: 'main',
    cbId: 'crs-auto25-checkbox',
    handlerName: 'zyCrsToggleAutoFirst25Mode'
  });
}

function zyWnRenderAuto25Card() {
  const host = document.getElementById('wn-auto25-card');
  if (!host) return;
  const enabled = Boolean(window._zyWnAuto25Enabled);
  host.innerHTML = zyBuildAutoFirst25CardHtml({
    enabled,
    scope: 'whitenoise',
    cbId: 'wn-auto25-checkbox',
    handlerName: 'zyWnToggleAutoFirst25Mode'
  });
}

window.zyCrsToggleAutoFirst25Mode = async function(checked, cbEl) {
  const prev = Boolean(window._zyCrsState && window._zyCrsState.auto_first25_request_mode);
  if (cbEl) cbEl.disabled = true;
  try {
    const res = await apiFetch('/api/agent/auto-first25-mode', {
      method: 'PUT',
      body: JSON.stringify({ enabled: Boolean(checked), workspace: 'main' })
    });
    if (res && res.success) {
      window._zyCrsState.auto_first25_request_mode = Boolean(res.auto_first25_request_mode);
      zyCrsRenderAuto25Card();
      zyCrsRenderTable();
      if (typeof toast === 'function') toast(res.message || 'Auto First-25 rule updated!', 'success');
    } else {
      throw new Error(res?.error || 'Failed to update Auto First-25 rule');
    }
  } catch (err) {
    if (window._zyCrsState) window._zyCrsState.auto_first25_request_mode = prev;
    zyCrsRenderAuto25Card();
    if (typeof toast === 'function') toast(err.message || 'Failed to update rule', 'error');
  }
};

window.zyWnToggleAutoFirst25Mode = async function(checked, cbEl) {
  const prev = Boolean(window._zyWnAuto25Enabled);
  if (cbEl) cbEl.disabled = true;
  try {
    const res = await apiFetch('/api/agent/auto-first25-mode', {
      method: 'PUT',
      body: JSON.stringify({ enabled: Boolean(checked), workspace: 'whitenoise' })
    });
    if (res && res.success) {
      window._zyWnAuto25Enabled = Boolean(res.wn_auto_first25_request_mode ?? res.enabled);
      zyWnRenderAuto25Card();
      if (typeof toast === 'function') toast(res.message || 'Whitenoise Auto First-25 rule updated!', 'success');
    } else {
      throw new Error(res?.error || 'Failed to update Whitenoise Auto First-25 rule');
    }
  } catch (err) {
    window._zyWnAuto25Enabled = prev;
    zyWnRenderAuto25Card();
    if (typeof toast === 'function') toast(err.message || 'Failed to update rule', 'error');
  }
};

function zyCrsRenderVaultCard() {
  const host = document.getElementById('crs-vault-card');
  if (!host) return;
  const st = window._zyCrsState || {};
  const clients = Array.isArray(st.agent_clients) ? st.agent_clients : [];
  const curId = st.return_vault_client_id ? Number(st.return_vault_client_id) : null;
  const curName = st.return_vault_client_username || '';
  const heldCnt = Number(st.return_vault_held_count || 0);

  const optsHtml = `<option value="">Default: Agent Free Pool (Re-allocatable)</option>` + clients.map(cl => {
    const sel = curId && Number(cl.id) === curId ? 'selected' : '';
    const extra = cl.full_name ? ` (${zyEsc(cl.full_name)})` : '';
    return `<option value="${Number(cl.id)}" ${sel}>${zyEsc(cl.username)}${extra} — ${Number(cl.held_count || 0)} held</option>`;
  }).join('');

  host.innerHTML = `
    <div class="apx-card zy-theme-card" style="border-radius:10px;padding:14px 16px;border:1.5px solid var(--sp-border,#cbd5e1);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
        <div style="flex:1 1 320px;min-width:240px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:800;font-size:13.5px;color:var(--sp-text-primary);">
              <i class="fas fa-vault" style="color:#4f46e5;margin-right:5px;"></i> Returned / Used Numbers Vault Panel
            </span>
            ${curId
              ? `<span class="badge badge-green" style="font-size:10.5px;">Active: ${zyEsc(curName)} (${heldCnt.toLocaleString()} isolated)</span>`
              : `<span class="badge badge-yellow" style="font-size:10.5px;">Not Connected (Free Pool)</span>`}
          </div>
          <div style="font-size:12px;color:var(--sp-text-secondary);margin-top:4px;line-height:1.45;">
            Connect one of your Client panels here as a holding vault. Whenever any client returns numbers (weekly direct returns or approved Monthly Route {W} returns), those used numbers automatically transfer to this Vault Client so they are <strong>never</strong> re-issued to other clients.
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <select id="crs-vault-client-select" class="zy-input" style="height:36px;min-width:240px;max-width:320px;margin:0;">
            ${optsHtml}
          </select>
          <button type="button" class="btn btn-primary btn-sm" id="crs-vault-save-btn" onclick="zyCrsSaveReturnVault()" style="height:36px;white-space:nowrap;">
            <i class="fas fa-shield-halved"></i> Save Vault
          </button>
        </div>
      </div>
    </div>`;
}

window.zyCrsSaveReturnVault = async function() {
  const sel = document.getElementById('crs-vault-client-select');
  const btn = document.getElementById('crs-vault-save-btn');
  if (!sel) return;
  const val = sel.value ? Number(sel.value) : null;
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…'; }
  try {
    const res = await apiFetch('/api/agent/return-vault', {
      method: 'PUT',
      body: JSON.stringify({ client_id: val })
    });
    if (res && res.success) {
      window._zyCrsState.return_vault_client_id = res.return_vault_client_id || null;
      window._zyCrsState.return_vault_client_username = res.return_vault_client_username || '';
      window._zyCrsState.return_vault_held_count = Number(res.return_vault_held_count || 0);
      zyCrsRenderVaultCard();
      if (typeof toast === 'function') toast(res.message || 'Vault Client updated!', 'success');
    } else {
      throw new Error(res?.error || 'Failed to save Vault Client');
    }
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Failed to save Vault Client', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-shield-halved"></i> Save Vault'; }
  }
};

function zyCrsRenderTopCards() {
  const el = document.getElementById('crs-top-cards');
  if (!el) return;
  const st = window._zyCrsState;
  const totalRanges = (st.ranges || []).length;
  const publishedRanges = (st.ranges || []).filter(r => r.configured && Number(r.client_rate_pkr) > 0);
  const avgPkr = publishedRanges.length
    ? (publishedRanges.reduce((s, r) => s + Number(r.client_rate_pkr || 0), 0) / publishedRanges.length)
    : 0;
  const totalOwnerPool = (st.ranges || []).reduce((s, r) => s + Number(r.owner_pool_available ?? r.pool_available ?? 0), 0);
  const totalAgentHeld = (st.ranges || []).reduce((s, r) => s + Number(r.agent_held_count || 0), 0);

  el.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(170px, 1fr));gap:10px;">
      <div class="zy-theme-card" style="border-radius:8px;padding:10px 14px;">
        <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Total Ranges</div>
        <div class="zy-crs-num" style="font-size:20px;font-weight:800;color:var(--sp-text-primary);margin-top:2px;">${totalRanges}</div>
        <div style="font-size:11px;color:var(--sp-text-muted);margin-top:2px;">My Nums: <b>${totalAgentHeld.toLocaleString()}</b> · Owner Pool: <b style="color:#059669;">${totalOwnerPool.toLocaleString()}</b></div>
      </div>
      <div class="zy-theme-card" style="border-radius:8px;padding:10px 14px;">
        <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Published to Clients</div>
        <div class="zy-crs-num" style="font-size:20px;font-weight:800;color:#059669;margin-top:2px;">${st.configured_count || 0}</div>
        <div style="font-size:11px;color:#059669;margin-top:2px;">Visible on Client Ranges Add</div>
      </div>
      <div class="zy-theme-card" style="border-radius:8px;padding:10px 14px;">
        <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Pending Setup</div>
        <div class="zy-crs-num" style="font-size:20px;font-weight:800;color:${(st.pending_count || 0) > 0 ? '#d97706' : 'var(--sp-text-muted)'};margin-top:2px;">${st.pending_count || 0}</div>
        <div style="font-size:11px;color:var(--sp-text-muted);margin-top:2px;">Hidden until PKR Rate Set</div>
      </div>
      <div class="zy-theme-card" style="border-radius:8px;padding:10px 14px;">
        <div style="font-size:11px;font-weight:700;color:var(--sp-text-muted);text-transform:uppercase;letter-spacing:0.5px;">Avg Client Rate (PKR)</div>
        <div class="zy-crs-num" style="font-size:20px;font-weight:800;color:#2563eb;margin-top:2px;">Rs. ${zyFmtMoney(avgPkr, 2)}</div>
        <div style="font-size:11px;color:var(--sp-text-muted);margin-top:2px;">FX: 1 USD = Rs. ${zyFmtMoney(Number(st.fx || 280), 2)}</div>
      </div>
    </div>`;
}

function zyCrsUpdateTabs() {
  const st = window._zyCrsState;
  const total = (st.ranges || []).length;
  document.querySelectorAll('#crs-filter-tabs .zy-crs-tab').forEach(btn => {
    const f = btn.getAttribute('data-filter');
    btn.classList.toggle('active', f === st.filter);
    if (f === 'all') btn.textContent = `All (${total})`;
    else if (f === 'pending') btn.textContent = `Pending Setup (${st.pending_count || 0})`;
    else if (f === 'configured') btn.textContent = `Published (${st.configured_count || 0})`;
  });
}

window.zyCrsSetFilter = function(f) {
  window._zyCrsState.filter = f || 'all';
  zyCrsUpdateTabs();
  zyCrsRenderTable();
};

window.zyCrsSetSearch = function(q) {
  window._zyCrsState.search = String(q || '').trim().toLowerCase();
  zyCrsRenderTable();
};

function zyCrsSyncSaveAllBtn() {
  const btn = document.getElementById('crs-save-all-btn');
  if (!btn) return;
  const count = Object.keys(window._zyCrsState.dirty || {}).length;
  btn.disabled = count === 0;
  btn.innerHTML = `<i class="fas fa-floppy-disk"></i> Save All Modified (${count})`;
}

function zyCrsGetRowDraft(r) {
  const dirty = (window._zyCrsState.dirty || {})[r.range_id];
  const isWnRow = Boolean(r.is_whitenoise || r.rate_locked || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5');
  const baseBatch = Math.max(1, parseInt(r.batch_size || (Array.isArray(r.allowed_quantities) ? r.allowed_quantities[0] : 25), 10) || 25);
  const baseDaily = Math.max(1, parseInt(r.daily_request_limit, 10) || 1);
  const baseMaxHold = Math.max(baseBatch, parseInt(r.max_hold_limit, 10) || Math.max(baseBatch, 25));
  const baseAllocMode = r.allocation_mode === 'self_allocate' ? 'self_allocate' : 'request';
  const baseRate = isWnRow ? '2' : (r.client_rate_pkr != null ? String(r.client_rate_pkr) : '');
  const baseKeepPct = isWnRow ? '100' : (r.sub_agent_agent_keep_pct != null ? String(r.sub_agent_agent_keep_pct) : '100');
  if (dirty) {
    if (isWnRow) {
      dirty.client_rate_pkr = '2';
      dirty.sub_agent_agent_keep_pct = '100';
    }
    return dirty;
  }
  return {
    client_rate_pkr: baseRate,
    sub_agent_agent_keep_pct: baseKeepPct,
    batch_size: baseBatch,
    allowed_quantities: [baseBatch],
    daily_request_limit: baseDaily,
    max_hold_limit: baseMaxHold,
    allocation_mode: baseAllocMode
  };
}

function zyCrsEnsureDirty(rangeId) {
  const st = window._zyCrsState;
  if (!st.dirty[rangeId]) {
    const base = (st.ranges || []).find(x => Number(x.range_id) === Number(rangeId));
    if (!base) return null;
    const isWnRow = Boolean(base.is_whitenoise || base.rate_locked || String(base.provider || '').toLowerCase().includes('whitenoise') || String(base.payout_schedule || '').toLowerCase() === 'monthly30_5');
    const baseBatch = Math.max(1, parseInt(base.batch_size || (Array.isArray(base.allowed_quantities) ? base.allowed_quantities[0] : 25), 10) || 25);
    const baseDaily = Math.max(1, parseInt(base.daily_request_limit, 10) || 1);
    const baseMaxHold = Math.max(baseBatch, parseInt(base.max_hold_limit, 10) || Math.max(baseBatch, 25));
    const baseAllocMode = base.allocation_mode === 'self_allocate' ? 'self_allocate' : 'request';
    st.dirty[rangeId] = {
      client_rate_pkr: isWnRow ? '2' : (base.client_rate_pkr != null ? String(base.client_rate_pkr) : ''),
      sub_agent_agent_keep_pct: isWnRow ? '100' : (base.sub_agent_agent_keep_pct != null ? String(base.sub_agent_agent_keep_pct) : '100'),
      batch_size: baseBatch,
      allowed_quantities: [baseBatch],
      daily_request_limit: baseDaily,
      max_hold_limit: baseMaxHold,
      allocation_mode: baseAllocMode
    };
  }
  return st.dirty[rangeId];
}

function zyCrsFormatMarginHtml(agentPkr, valStr, isWnRow = false) {
  const v = isWnRow ? 2 : parseFloat(valStr);
  if (!isWnRow && (valStr === '' || isNaN(v))) {
    return `<span style="color:var(--sp-text-muted);font-size:11px;">Not set</span>`;
  }
  if (v <= 0) {
    return `<span style="color:var(--sp-danger);font-size:11px;font-weight:700;">Must be &gt; 0</span>`;
  }
  if (!isWnRow && agentPkr > 0 && v >= agentPkr) {
    return `<span style="color:var(--sp-danger);font-size:11px;font-weight:700;">Exceeds max (&lt; Rs. ${zyFmtMoney(agentPkr, 4)})</span>`;
  }
  if (agentPkr <= 0) {
    return `<span class="zy-crs-num" style="color:var(--sp-text-secondary);font-size:11px;">Set</span>`;
  }
  const margin = agentPkr - v;
  if (isWnRow && margin <= 0) {
    return `<span class="zy-crs-num" style="color:#4338ca;font-size:11px;font-weight:700;">Fixed 2 PKR</span>`;
  }
  const pct = (margin / agentPkr) * 100;
  return `<span class="zy-crs-num" style="color:var(--sp-success);font-weight:700;font-size:11.5px;">+Rs. ${zyFmtMoney(margin, 2)} (${pct.toFixed(1)}%)</span>`;
}

window.zyCrsOnRateInput = function(rangeId, inpEl) {
  const r = (window._zyCrsState.ranges || []).find(x => Number(x.range_id) === Number(rangeId));
  const isWnRow = Boolean(r && (r.is_whitenoise || r.rate_locked || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5'));
  if (isWnRow) {
    inpEl.value = '2';
    return;
  }
  const draft = zyCrsEnsureDirty(rangeId);
  if (!draft) return;
  draft.client_rate_pkr = inpEl.value;
  const fx = window._zyCrsState.fx || 280;
  const agentPkr = Number(r?.agent_rate_pkr || 0);
  const v = parseFloat(inpEl.value);
  const invalid = inpEl.value !== '' && (isNaN(v) || v <= 0 || (agentPkr > 0 && v >= agentPkr));
  inpEl.classList.toggle('is-invalid', invalid);
  inpEl.classList.add('is-dirty');

  const mEl = document.getElementById(`crs-margin-${rangeId}`);
  if (mEl) mEl.innerHTML = zyCrsFormatMarginHtml(agentPkr, inpEl.value, false);
  const eqEl = document.getElementById(`crs-usdeq-${rangeId}`);
  if (eqEl) eqEl.textContent = (!isNaN(v) && v > 0) ? `≈ $${zyFmtMoney((v / fx), 4)} USD` : 'Hidden from clients';
  zyCrsRefreshSubCommHint(rangeId);
  zyCrsSyncSaveAllBtn();
};

function zyCrsFormatSubCommHintHtml(agentPkr, clientRateStr, keepPctStr, isWnRow = false, rangeObj = null) {
  if (isWnRow) return '';
  const cl = parseFloat(clientRateStr);
  const kp = keepPctStr === '' || keepPctStr == null ? 100 : parseFloat(keepPctStr);
  const nextKeep = (rangeObj && rangeObj.next_week_sub_agent_agent_keep_pct != null)
    ? Number(rangeObj.next_week_sub_agent_agent_keep_pct)
    : null;
  const schedHtml = (nextKeep != null && Number.isFinite(nextKeep) && rangeObj && rangeObj.next_week_effective_from)
    ? `<div style="margin-top:2px;font-size:10px;font-weight:700;color:#92400e;background:#fef3c7;border:1px solid #fcd34d;border-radius:4px;padding:1px 5px;display:inline-block;">Next wk (${zyEsc(rangeObj.next_week_effective_from)}): Keep ${nextKeep}% / Sub ${Math.max(0, +(100 - nextKeep).toFixed(2))}%</div>`
    : '';
  if (isNaN(kp) || kp < 0 || kp > 100) {
    return `<span style="color:var(--sp-danger);font-size:10.5px;font-weight:700;">Must be 0&ndash;100%</span>${schedHtml}`;
  }
  const subPct = Math.max(0, +(100 - kp).toFixed(2));
  if (isNaN(cl) || cl <= 0 || agentPkr <= 0) {
    return `<span style="color:var(--sp-text-muted);font-size:10.5px;">Sub share: ${subPct}%</span>${schedHtml}`;
  }
  const margin = Math.max(0, agentPkr - cl);
  const keepAmt = margin * (kp / 100);
  const subAmt = margin * (subPct / 100);
  if (subPct <= 0) {
    return `<span class="zy-crs-num" style="color:var(--sp-text-muted);font-size:10.5px;">Agent 100% · Sub 0%</span>${schedHtml}`;
  }
  return `<span class="zy-crs-num" style="color:#0369a1;font-size:10.5px;font-weight:700;">Keep ${kp}% (Rs. ${zyFmtMoney(keepAmt, 2)}) · Sub ${subPct}% (Rs. ${zyFmtMoney(subAmt, 2)})</span>${schedHtml}`;
}

function zyCrsRefreshSubCommHint(rangeId) {
  const r = (window._zyCrsState.ranges || []).find(x => Number(x.range_id) === Number(rangeId));
  if (!r) return;
  const isWnRow = Boolean(r.is_whitenoise || r.rate_locked || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5');
  if (isWnRow) return;
  const draft = zyCrsGetRowDraft(r);
  const agentPkr = Number(r.agent_rate_pkr || 0);
  const kp = draft.sub_agent_agent_keep_pct === '' || draft.sub_agent_agent_keep_pct == null ? 100 : parseFloat(draft.sub_agent_agent_keep_pct);
  const invalid = isNaN(kp) || kp < 0 || kp > 100;
  const inp = document.getElementById(`crs-subcomm-${rangeId}`);
  if (inp) inp.classList.toggle('is-invalid', invalid);
  const hint = document.getElementById(`crs-subcomm-hint-${rangeId}`);
  if (hint) hint.innerHTML = zyCrsFormatSubCommHintHtml(agentPkr, draft.client_rate_pkr, draft.sub_agent_agent_keep_pct, false, r);
}

window.zyCrsOnSubCommInput = function(rangeId, inpEl) {
  const r = (window._zyCrsState.ranges || []).find(x => Number(x.range_id) === Number(rangeId));
  const isWnRow = Boolean(r && (r.is_whitenoise || r.rate_locked || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5'));
  if (isWnRow) return;
  const draft = zyCrsEnsureDirty(rangeId);
  if (!draft) return;
  draft.sub_agent_agent_keep_pct = inpEl.value;
  inpEl.classList.add('is-dirty');
  zyCrsRefreshSubCommHint(rangeId);
  zyCrsSyncSaveAllBtn();
};

window.zyCrsOnBatchInput = function(rangeId, inpEl) {
  const draft = zyCrsEnsureDirty(rangeId);
  if (!draft) return;
  const b = Math.min(1000, Math.max(1, parseInt(inpEl.value, 10) || 25));
  draft.batch_size = b;
  draft.allowed_quantities = [b];
  if (draft.max_hold_limit < b) {
    draft.max_hold_limit = b;
    const holdInp = document.getElementById(`crs-hold-${rangeId}`);
    if (holdInp) holdInp.value = String(b);
  }
  inpEl.classList.add('is-dirty');
  zyCrsSyncSaveAllBtn();
};

window.zyCrsOnLimitInput = function(rangeId, val, inpEl) {
  const draft = zyCrsEnsureDirty(rangeId);
  if (!draft) return;
  draft.daily_request_limit = Math.min(50, Math.max(1, parseInt(val, 10) || 1));
  if (inpEl) inpEl.classList.add('is-dirty');
  zyCrsSyncSaveAllBtn();
};

window.zyCrsOnMaxHoldInput = function(rangeId, inpEl) {
  const draft = zyCrsEnsureDirty(rangeId);
  if (!draft) return;
  const mh = Math.min(5000, Math.max(1, parseInt(inpEl.value, 10) || 25));
  draft.max_hold_limit = mh;
  inpEl.classList.add('is-dirty');
  zyCrsSyncSaveAllBtn();
};

window.zyCrsOnAllocModeChange = function(rangeId, val, selEl) {
  const draft = zyCrsEnsureDirty(rangeId);
  if (!draft) return;
  const mode = val === 'self_allocate' ? 'self_allocate' : 'request';
  draft.allocation_mode = mode;
  if (selEl) {
    selEl.classList.add('is-dirty');
    selEl.classList.toggle('is-self', mode === 'self_allocate');
    selEl.classList.toggle('is-request', mode !== 'self_allocate');
  }
  const hintEl = document.getElementById(`crs-mode-hint-${rangeId}`);
  if (hintEl) {
    hintEl.textContent = mode === 'self_allocate' ? 'Instant pool add' : 'Agent approval';
  }
  zyCrsSyncSaveAllBtn();
};

function zyCrsRenderTable() {
  const host = document.getElementById('crs-table-host');
  if (!host) return;
  const st = window._zyCrsState;
  const fx = st.fx || 280;
  let rows = st.ranges || [];

  if (st.filter === 'pending') rows = rows.filter(r => !r.configured);
  else if (st.filter === 'configured') rows = rows.filter(r => r.configured);

  if (st.search) {
    rows = rows.filter(r =>
      String(r.range_name || '').toLowerCase().includes(st.search)
    );
  }

  if (!rows.length) {
    host.innerHTML = `<div class="zy-pro-empty">
      <div style="font-weight:700;color:var(--sp-text-primary);margin-bottom:4px;">No ranges match this view</div>
      <div>${st.filter === 'pending' ? 'All ranges already have Client PKR rates configured.' : 'Try clearing your search or switching tabs.'}</div>
    </div>`;
    zyCrsSyncSaveAllBtn();
    return;
  }

  host.innerHTML = `
    <div class="zy-pro-table-wrap" style="border:none;border-radius:0;">
      <table class="zy-pro-table">
        <thead>
          <tr>
            <th>Range</th>
            <th style="text-align:right;">Agent Payout</th>
            <th>Client Rate (PKR)</th>
            <th>Agent Keep % (Sub)</th>
            <th>Batch Size</th>
            <th>Daily Limit</th>
            <th>Max Hold / Client</th>
            <th>Client Mode</th>
            <th>Status</th>
            <th style="text-align:right;">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const isWnRow = Boolean(r.is_whitenoise || r.rate_locked || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5');
            const draft = zyCrsGetRowDraft(r);
            const isDirty = Boolean(st.dirty[r.range_id]);
            const agentUsd = Number(r.agent_rate_usd || 0);
            const agentPkr = Number(r.agent_rate_pkr || 0);
            const rateDisplayStr = isWnRow ? '2' : draft.client_rate_pkr;
            const valNum = isWnRow ? 2 : parseFloat(rateDisplayStr);
            const usdEqText = (!isNaN(valNum) && valNum > 0) ? `≈ $${zyFmtMoney((valNum / fx), 4)} USD` : 'Hidden from clients';
            const isInvalid = !isWnRow && rateDisplayStr !== '' && (isNaN(valNum) || valNum <= 0 || (agentPkr > 0 && valNum >= agentPkr));
            const statusText = r.configured
              ? `<span style="color:var(--sp-success);font-weight:700;font-size:12px;">Published</span>`
              : `<span style="color:#d97706;font-weight:700;font-size:12px;">Pending Setup</span>`;
            return `
              <tr class="${!r.configured ? 'zy-crs-row-pending' : ''}">
                <td>
                  <div class="${isWnRow ? 'zy-wn-range-name' : ''}" style="font-weight:700;${isWnRow ? '' : 'color:var(--sp-text-primary);'}">${zyEsc(r.range_name)}</div>
                  <div style="font-size:11px;color:var(--sp-text-muted);">
                    My Nums: <strong>${Number(r.agent_held_count || 0).toLocaleString()}</strong> · Owner Pool: <strong style="color:${Number(r.owner_pool_available ?? r.pool_available ?? 0) > 0 ? '#059669' : '#dc2626'};">${Number(r.owner_pool_available ?? r.pool_available ?? 0).toLocaleString()}</strong>
                  </div>
                </td>
                <td style="text-align:right;">
                  <div class="zy-crs-num" style="font-weight:700;color:var(--sp-text-primary);">Rs. ${zyFmtMoney(agentPkr, 4)}</div>
                  <div class="zy-crs-num" style="font-size:11px;color:var(--sp-text-muted);">$${zyFmtMoney(agentUsd, 4)} USD</div>
                </td>
                <td>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <input type="number" id="crs-inp-${r.range_id}" class="zy-crs-rate-inp ${isDirty && !isWnRow ? 'is-dirty' : ''} ${isInvalid ? 'is-invalid' : ''}"
                           step="0.01" min="0.01" value="${zyEsc(rateDisplayStr)}"
                           ${isWnRow ? 'readonly style="background:#f1f5f9;font-weight:800;color:#1e293b;"' : ''}
                           placeholder="${agentPkr > 0 ? zyFmtMoney((agentPkr * 0.8), 4) : '0.50'}"
                           oninput="zyCrsOnRateInput(${Number(r.range_id)}, this)">
                    ${isWnRow ? `<span class="badge" style="background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;font-size:10px;font-weight:700;white-space:nowrap;"><i class="fas fa-lock"></i> Fixed 2 PKR</span>` : ''}
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;">
                    <span id="crs-usdeq-${r.range_id}" class="zy-crs-num" style="font-size:11px;color:var(--sp-text-muted);">${usdEqText}</span>
                    <span id="crs-margin-${r.range_id}">${zyCrsFormatMarginHtml(agentPkr, rateDisplayStr, isWnRow)}</span>
                  </div>
                </td>
                <td>
                  ${isWnRow
                    ? `<span style="color:var(--sp-text-muted);font-size:12px;">—</span>`
                    : `<div style="display:flex;align-items:center;gap:4px;">
                         <input type="number" id="crs-subcomm-${r.range_id}" class="zy-input zy-crs-num ${isDirty ? 'is-dirty' : ''}"
                                step="1" min="0" max="100" style="width:76px;height:32px;padding:0 8px;font-weight:700;"
                                value="${zyEsc(draft.sub_agent_agent_keep_pct ?? '100')}"
                                placeholder="100"
                                title="Your keep % of Agent profit margin (0-100). Example: 60% means you keep 60% and Sub-Client gets 40%. Applies from today on Monday."
                                oninput="zyCrsOnSubCommInput(${Number(r.range_id)}, this)">
                         <span style="font-size:11.5px;font-weight:700;color:var(--sp-text-muted);">%</span>
                       </div>
                       <div id="crs-subcomm-hint-${r.range_id}" style="margin-top:2px;">${zyCrsFormatSubCommHintHtml(agentPkr, rateDisplayStr, draft.sub_agent_agent_keep_pct ?? '100', false, r)}</div>`}
                </td>
                <td>
                  <input type="number" id="crs-batch-${r.range_id}" class="zy-input zy-crs-num" min="1" max="1000" style="width:74px;height:32px;padding:0 8px;font-weight:700;"
                         value="${Number(draft.batch_size || 25)}"
                         title="Numbers per batch request/allocation (default 25)"
                         oninput="zyCrsOnBatchInput(${Number(r.range_id)}, this)">
                  <div style="font-size:10.5px;color:var(--sp-text-muted);margin-top:2px;">nums / batch</div>
                </td>
                <td>
                  <input type="number" id="crs-daily-${r.range_id}" class="zy-input zy-crs-num" min="1" max="50" style="width:66px;height:32px;padding:0 8px;font-weight:700;"
                         value="${Number(draft.daily_request_limit || 1)}"
                         title="How many times per day a client can add this range"
                         oninput="zyCrsOnLimitInput(${Number(r.range_id)}, this.value, this)">
                  <div style="font-size:10.5px;color:var(--sp-text-muted);margin-top:2px;">adds / day</div>
                </td>
                <td>
                  <input type="number" id="crs-hold-${r.range_id}" class="zy-input zy-crs-num" min="1" max="5000" style="width:78px;height:32px;padding:0 8px;font-weight:700;"
                         value="${Number(draft.max_hold_limit || 25)}"
                         title="Maximum active numbers 1 client can hold in this range (set 25, 50, 100, etc.)"
                         oninput="zyCrsOnMaxHoldInput(${Number(r.range_id)}, this)">
                  <div style="font-size:10.5px;color:var(--sp-text-muted);margin-top:2px;">max / client</div>
                </td>
                <td>
                  <select id="crs-mode-${r.range_id}"
                          class="zy-input zy-crs-mode-select ${draft.allocation_mode === 'self_allocate' ? 'is-self' : 'is-request'} ${isDirty ? 'is-dirty' : ''}"
                          title="Choose whether Clients Self-Allocate instantly or submit a Request on this range"
                          onchange="zyCrsOnAllocModeChange(${Number(r.range_id)}, this.value, this)">
                    <option value="request" ${draft.allocation_mode !== 'self_allocate' ? 'selected' : ''}>Request</option>
                    <option value="self_allocate" ${draft.allocation_mode === 'self_allocate' ? 'selected' : ''}>Self-Allocate</option>
                  </select>
                  <div id="crs-mode-hint-${r.range_id}" style="font-size:10.5px;color:${st.auto_first25_request_mode ? '#059669' : 'var(--sp-text-muted)'};margin-top:2px;">
                    ${st.auto_first25_request_mode ? 'Auto: &lt;25 Self &rarr; Req' : (draft.allocation_mode === 'self_allocate' ? 'Instant pool add' : 'Agent approval')}
                  </div>
                </td>
                <td>
                  ${statusText}
                  ${isWnRow
                    ? `<div><span class="badge" style="background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;font-size:10px;font-weight:700;">Monthly (30/5) {W}</span></div>`
                    : `<div style="font-size:11px;color:var(--sp-text-muted);">${typeof zyPaytermBadge === 'function' ? zyPaytermBadge(r.payterm || 'Weekly') : zyEsc(r.payterm || 'Weekly')}</div>`}
                </td>
                <td style="text-align:right;white-space:nowrap;">
                  <div style="display:inline-flex;align-items:center;gap:6px;">
                    <button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#0284c7;border-color:#bae6fd;background:#f0f9ff;" onclick="zyCrsViewRangeSpec(${Number(r.range_id)})" title="View Range Specification"><i class="fas fa-eye"></i></button>
                    <button type="button" class="btn btn-primary btn-xs" onclick="zyCrsSaveRow(${Number(r.range_id)})">
                      <i class="fas fa-check"></i> Save
                    </button>
                    ${r.configured ? `<button type="button" class="btn btn-outline btn-xs" onclick="zyCrsUnpublishRow(${Number(r.range_id)})" title="Hide from Client Ranges Add">Hide</button>` : ''}
                  </div>
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
  zyCrsSyncSaveAllBtn();
}

window.zyCrsViewRangeSpec = function(rangeId) {
  const st = window._zyCrsState;
  const r = (st.ranges || []).find(x => Number(x.range_id) === Number(rangeId));
  if (!r) return;
  const fx = Number(st.fx || 280);
  const pts = r.payterms || {};
  const ptInfo = typeof zyResolveRangeActivePayterms === 'function'
    ? zyResolveRangeActivePayterms(r)
    : { active: [r.payterm || 'Weekly'], primary: r.payterm || 'Weekly', isWn: Boolean(r.is_whitenoise) };
  const agentUsd = Number(r.agent_rate_usd || 0);
  const agentPkr = Number(r.agent_rate_pkr || 0);
  const draft = zyCrsGetRowDraft(r);
  const clPkr = ptInfo.isWn ? 2 : Number(draft.client_rate_pkr || r.client_rate_pkr || 0);
  const batchSize = Number(draft.batch_size || r.batch_size || 25);
  const dailyAdds = Number(draft.daily_request_limit || r.daily_request_limit || 1);
  const maxHold = Math.max(batchSize, Number(draft.max_hold_limit || r.max_hold_limit || 25));
  const naCell = `<span class="zy-na">N/A</span>`;
  const wUsd = ptInfo.active.includes('Weekly') ? Number(pts['Weekly'] ?? pts['7/3'] ?? agentUsd) : null;
  const mUsd = ptInfo.active.includes('Monthly') ? Number(pts['Monthly'] ?? pts['30/5'] ?? agentUsd) : null;

  zyModal(`Range Specification: ${zyEsc(r.range_name)}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:12px;margin-bottom:12px;">
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-tower-broadcast" style="color:#0284c7;margin-right:4px;"></i> General Info
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span style="color:#64748b;">Range Name:</span> <b class="${ptInfo.isWn ? 'zy-wn-range-name' : ''}">${zyEsc(r.range_name)}</b></div>
          <div><span style="color:#64748b;">Active Payterm:</span> <b class="badge badge-purple" style="font-size:10.5px;">${ptInfo.isWn ? 'Monthly (30/5) {W}' : 'Weekly (7/3)'}</b></div>
          <div><span style="color:#64748b;">Active FX:</span> <b class="monospace">1 USD = Rs. ${zyFmtMoney(fx, 2)}</b></div>
        </div>
      </div>

      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-sliders" style="color:#10b981;margin-right:4px;"></i> Per-Range Client Limits
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span style="color:#64748b;">Client Visibility:</span> ${r.configured ? '<span class="badge badge-green">Published</span>' : '<span class="badge badge-yellow">Pending Setup</span>'}</div>
          <div><span style="color:#64748b;">Client Add Mode:</span> <b>${draft.allocation_mode === 'self_allocate' ? 'Self-Allocate (Instant)' : 'Request (Agent Approval)'}</b></div>
          <div><span style="color:#64748b;">Batch Size:</span> <b>${batchSize} numbers</b></div>
          <div><span style="color:#64748b;">Daily Limit:</span> <b>${dailyAdds} add(s) / day (${batchSize * dailyAdds} nums/day)</b></div>
          <div><span style="color:#64748b;">Max Hold / Client:</span> <b>${maxHold} active numbers</b></div>
          <div><span style="color:#64748b;">My Numbers:</span> <b>${Number(r.agent_held_count || 0).toLocaleString()} numbers</b></div>
          <div><span style="color:#64748b;">Owner Pool Left:</span> <b style="color:${Number(r.owner_pool_available ?? r.pool_available ?? 0) > 0 ? '#10b981' : '#dc2626'};">${Number(r.owner_pool_available ?? r.pool_available ?? 0).toLocaleString()} numbers</b></div>
          <div><span style="color:#64748b;">Allowed CLIs:</span> <small style="display:block;color:#64748b;line-height:1.3;">${zyEsc(r.cli_list || 'All CLIs')}</small></div>
        </div>
      </div>

      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-coins" style="color:#d97706;margin-right:4px;"></i> Payout vs Client PKR
        </h5>
        <table style="width:100%;font-size:11.5px;border-collapse:collapse;">
          <tbody>
            <tr style="border-bottom:1px dashed #e2e8f0;"><td style="padding:4px 0;">Agent Payout (USD)</td><td style="text-align:right;font-weight:700;font-family:monospace;">$${zyFmtMoney(agentUsd, 4)}</td></tr>
            <tr style="border-bottom:1px dashed #e2e8f0;"><td style="padding:4px 0;">Agent Payout (PKR)</td><td style="text-align:right;font-weight:700;font-family:monospace;">Rs. ${zyFmtMoney(agentPkr, 4)}</td></tr>
            <tr style="border-bottom:1px dashed #e2e8f0;"><td style="padding:4px 0;">Client Rate (PKR)${ptInfo.isWn ? ' <small style="color:#4338ca;font-weight:700;">(Fixed)</small>' : ''}</td><td style="text-align:right;font-weight:800;color:#059669;font-family:monospace;">${clPkr > 0 ? 'Rs. ' + zyFmtMoney(clPkr, 4) : 'Not Set'}</td></tr>
            <tr style="border-bottom:1px dashed #e2e8f0;"><td style="padding:4px 0;">Your Margin / SMS</td><td style="text-align:right;font-weight:700;color:#2563eb;font-family:monospace;">${clPkr > 0 && agentPkr > clPkr ? '+Rs. ' + zyFmtMoney((agentPkr - clPkr), 4) : '—'}</td></tr>
            <tr style="border-bottom:1px dashed #e2e8f0;"><td style="padding:4px 0;">Weekly (7/3 USD)</td><td style="text-align:right;font-family:monospace;">${wUsd !== null ? '$' + zyFmtMoney(wUsd, 4) : naCell}</td></tr>
            <tr><td style="padding:4px 0;">Monthly (30/5) {W} USD</td><td style="text-align:right;font-family:monospace;">${mUsd !== null ? '$' + zyFmtMoney(mUsd, 4) : naCell}</td></tr>
          </tbody>
        </table>
      </div>
    </div>`, `<button type="button" class="zy-btn-grey" onclick="closeModal()">Close</button>`);
};

window._zyCrsPendingPinCb = null;

window.zyCrsOpenPinManagerModal = function(opts = {}) {
  const hasPin = Boolean(window._zyCrsState && window._zyCrsState.has_rate_pin);
  const pinEnabled = !window._zyCrsState || window._zyCrsState.rate_pin_enabled !== false;
  const forAction = Boolean(opts && opts.onSuccess);
  window._zyCrsPendingPinCb = forAction ? opts.onSuccess : null;
  const actionLabel = zyEsc((opts && opts.label) || 'save rate changes');

  if (!forAction && !pinEnabled) {
    zyModal(
      'Rate Security PIN (OFF)',
      `<div style="padding:10px 12px;border-radius:8px;border:1px solid #fcd34d;background:rgba(245,158,11,0.09);font-size:12.5px;color:#92400e;margin-bottom:12px;line-height:1.45;">
        <i class="fas fa-lock-open"></i> <strong>Rate PIN is currently OFF.</strong> You can change or hide range rates without entering a PIN. Turn it ON anytime below.
      </div>
      ${hasPin ? `
        <div style="font-size:12.5px;color:var(--sp-text-secondary);line-height:1.45;">
          Your saved Security PIN is still stored safely. Click <strong>Turn ON Rate PIN</strong> whenever you want PIN protection active again.
        </div>
      ` : `
        <div style="font-size:12.5px;color:var(--sp-text-secondary);margin-bottom:10px;line-height:1.45;">
          Create a 4–12 character Security PIN to turn ON rate-change protection.
        </div>
        <div class="zy-pro-field" style="margin-bottom:10px;">
          <label class="zy-pro-label" for="zy-crs-pin-new">New Security PIN (4–12 chars)</label>
          <input type="password" id="zy-crs-pin-new" class="zy-input monospace" minlength="4" maxlength="12" placeholder="Enter new PIN" autocomplete="new-password">
        </div>
        <div class="zy-pro-field">
          <label class="zy-pro-label" for="zy-crs-pin-conf">Confirm Security PIN</label>
          <input type="password" id="zy-crs-pin-conf" class="zy-input monospace" minlength="4" maxlength="12" placeholder="Repeat new PIN" autocomplete="new-password">
        </div>
      `}
      <div id="zy-crs-pin-err" style="display:none;color:#dc2626;font-size:12px;font-weight:700;margin-top:8px;"></div>`,
      `<button type="button" class="zy-btn-grey" onclick="closeModal()">Close</button>
       ${hasPin
         ? `<button type="button" class="btn btn-primary btn-sm" id="zy-crs-pin-toggle-btn" onclick="zyCrsToggleRatePin(true)"><i class="fas fa-shield-halved"></i> Turn ON Rate PIN</button>`
         : `<button type="button" class="btn btn-primary btn-sm" id="zy-crs-pin-save-btn" onclick="zyCrsSubmitCreatePin()"><i class="fas fa-shield-halved"></i> Create &amp; Turn ON</button>`}`
    );
    return;
  }

  if (!hasPin) {
    zyModal(
      forAction ? 'Create Your Security PIN First' : 'Create Rate-Change Security PIN',
      `<div style="font-size:12.5px;color:var(--sp-text-secondary);margin-bottom:12px;line-height:1.45;">
        ${forAction
          ? `Changing an already-set range rate requires a personal <strong>Security PIN</strong>. Create your private 4–12 character PIN now to ${actionLabel}, or turn PIN protection OFF if you prefer.`
          : 'Create your private 4–12 character Security PIN, or turn PIN requirement OFF if you do not want a PIN prompt when updating range rates.'}
      </div>
      <div class="zy-pro-field" style="margin-bottom:10px;">
        <label class="zy-pro-label" for="zy-crs-pin-new">New Security PIN (4–12 chars)</label>
        <input type="password" id="zy-crs-pin-new" class="zy-input monospace" minlength="4" maxlength="12" placeholder="Enter new PIN" autocomplete="new-password">
      </div>
      <div class="zy-pro-field">
        <label class="zy-pro-label" for="zy-crs-pin-conf">Confirm Security PIN</label>
        <input type="password" id="zy-crs-pin-conf" class="zy-input monospace" minlength="4" maxlength="12" placeholder="Repeat new PIN" autocomplete="new-password">
      </div>
      <div id="zy-crs-pin-err" style="display:none;color:#dc2626;font-size:12px;font-weight:700;margin-top:8px;"></div>`,
      `<button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
       <button type="button" class="btn btn-outline btn-sm" id="zy-crs-pin-toggle-btn" onclick="zyCrsToggleRatePin(false)">
         <i class="fas fa-lock-open"></i> Turn OFF PIN
       </button>
       <button type="button" class="btn btn-primary btn-sm" id="zy-crs-pin-save-btn" onclick="zyCrsSubmitCreatePin()">
         <i class="fas fa-shield-halved"></i> Create PIN${forAction ? ' &amp; Continue' : ''}
       </button>`
    );
    setTimeout(() => document.getElementById('zy-crs-pin-new')?.focus(), 50);
    return;
  }

  if (forAction) {
    zyModal(
      'Enter Rate Security PIN',
      `<div id="zy-crs-pin-verify-box">
        <div style="font-size:12.5px;color:var(--sp-text-secondary);margin-bottom:10px;line-height:1.45;">
          Enter your personal <strong>Security PIN</strong> to ${actionLabel}.
        </div>
        <div class="zy-pro-field">
          <label class="zy-pro-label" for="zy-crs-pin-enter">Security PIN</label>
          <input type="password" id="zy-crs-pin-enter" class="zy-input monospace" maxlength="12" placeholder="Enter your PIN" autocomplete="off"
                 onkeydown="if(event.key==='Enter'){event.preventDefault();zyCrsSubmitVerifyPin();}">
        </div>
        <div style="margin-top:8px;">
          <button type="button" class="btn btn-outline btn-xs" onclick="zyCrsToggleModalForgot(true)">
            Forgot PIN? Reset with Account Password
          </button>
        </div>
      </div>
      <div id="zy-crs-pin-forgot-box" style="display:none;">
        <div style="font-size:12.5px;color:var(--sp-text-secondary);margin-bottom:10px;line-height:1.45;">
          Enter your <strong>Account Login Password</strong> to reset your Security PIN and continue.
        </div>
        <div class="zy-pro-field" style="margin-bottom:8px;">
          <label class="zy-pro-label" for="zy-crs-fgt-pwd">Account Login Password</label>
          <input type="password" id="zy-crs-fgt-pwd" class="zy-input" placeholder="Enter login password" autocomplete="current-password">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <div class="zy-pro-field">
            <label class="zy-pro-label" for="zy-crs-fgt-new">New PIN</label>
            <input type="password" id="zy-crs-fgt-new" class="zy-input monospace" minlength="4" maxlength="12" placeholder="4–12 chars" autocomplete="new-password">
          </div>
          <div class="zy-pro-field">
            <label class="zy-pro-label" for="zy-crs-fgt-conf">Confirm PIN</label>
            <input type="password" id="zy-crs-fgt-conf" class="zy-input monospace" minlength="4" maxlength="12" placeholder="Repeat PIN" autocomplete="new-password">
          </div>
        </div>
        <div style="margin-top:8px;">
          <button type="button" class="btn btn-outline btn-xs" onclick="zyCrsToggleModalForgot(false)">Back to Enter PIN</button>
        </div>
      </div>
      <div id="zy-crs-pin-err" style="display:none;color:#dc2626;font-size:12px;font-weight:700;margin-top:8px;"></div>`,
      `<button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
       <button type="button" class="btn btn-primary btn-sm" id="zy-crs-pin-verify-btn" onclick="zyCrsSubmitVerifyPin()">
         <i class="fas fa-check"></i> Verify PIN &amp; Save
       </button>
       <button type="button" class="btn btn-primary btn-sm" id="zy-crs-pin-reset-btn" style="display:none;" onclick="zyCrsSubmitForgotModalPin()">
         <i class="fas fa-rotate"></i> Reset PIN &amp; Save
       </button>`
    );
    setTimeout(() => document.getElementById('zy-crs-pin-enter')?.focus(), 50);
    return;
  }

  zyModal(
    'Manage Rate Security PIN',
    `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:8px;border:1px solid rgba(16,185,129,0.35);background:rgba(16,185,129,0.08);margin-bottom:12px;flex-wrap:wrap;">
      <div style="font-size:12.5px;font-weight:700;color:#065f46;">
        <i class="fas fa-shield-halved"></i> Rate PIN is ON
      </div>
      <button type="button" class="btn btn-outline btn-xs" style="border-color:#d97706;color:#b45309;" onclick="zyCrsToggleModalOffBox()">
        <i class="fas fa-lock-open"></i> Turn OFF PIN
      </button>
    </div>
    <div id="zy-crs-pin-off-box" style="display:none;padding:10px 12px;border-radius:8px;border:1px solid #fcd34d;background:rgba(245,158,11,0.08);margin-bottom:12px;">
      <div style="font-size:12px;color:#92400e;margin-bottom:8px;line-height:1.4;">
        Enter your <strong>current Security PIN</strong> (or account login password if forgotten) to turn OFF PIN protection when editing range rates.
      </div>
      <div class="zy-pro-field" style="margin-bottom:8px;">
        <label class="zy-pro-label" for="zy-crs-off-pin">Current Security PIN</label>
        <input type="password" id="zy-crs-off-pin" class="zy-input monospace" maxlength="12" placeholder="Current PIN" autocomplete="off">
      </div>
      <div class="zy-pro-field" style="margin-bottom:8px;">
        <label class="zy-pro-label" for="zy-crs-off-pwd">OR Account Login Password</label>
        <input type="password" id="zy-crs-off-pwd" class="zy-input" placeholder="Only if you forgot your PIN" autocomplete="current-password">
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" id="zy-crs-pin-toggle-btn" style="background:#d97706;color:#fff;border:none;" onclick="zyCrsToggleRatePin(false)">
          <i class="fas fa-lock-open"></i> Confirm Turn OFF
        </button>
        <button type="button" class="btn btn-outline btn-xs" onclick="zyCrsToggleModalOffBox(false)">Cancel</button>
      </div>
    </div>
    <div id="zy-crs-pin-verify-box">
      <div style="font-size:12.5px;color:var(--sp-text-secondary);margin-bottom:10px;">
        Change your Security PIN anytime, or reset it with your account password if forgotten.
      </div>
      <div class="zy-pro-field" style="margin-bottom:8px;">
        <label class="zy-pro-label" for="zy-crs-chg-curr">Current Security PIN</label>
        <input type="password" id="zy-crs-chg-curr" class="zy-input monospace" maxlength="12" placeholder="Current PIN" autocomplete="off">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div class="zy-pro-field">
          <label class="zy-pro-label" for="zy-crs-chg-new">New PIN</label>
          <input type="password" id="zy-crs-chg-new" class="zy-input monospace" minlength="4" maxlength="12" placeholder="4–12 chars" autocomplete="new-password">
        </div>
        <div class="zy-pro-field">
          <label class="zy-pro-label" for="zy-crs-chg-conf">Confirm PIN</label>
          <input type="password" id="zy-crs-chg-conf" class="zy-input monospace" minlength="4" maxlength="12" placeholder="Repeat PIN" autocomplete="new-password">
        </div>
      </div>
      <div style="margin-top:8px;">
        <button type="button" class="btn btn-outline btn-xs" onclick="zyCrsToggleModalForgot(true)">Forgot PIN? Reset with Password</button>
      </div>
    </div>
    <div id="zy-crs-pin-forgot-box" style="display:none;">
      <div class="zy-pro-field" style="margin-bottom:8px;">
        <label class="zy-pro-label" for="zy-crs-fgt-pwd">Account Login Password</label>
        <input type="password" id="zy-crs-fgt-pwd" class="zy-input" placeholder="Enter login password" autocomplete="current-password">
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div class="zy-pro-field">
          <label class="zy-pro-label" for="zy-crs-fgt-new">New PIN</label>
          <input type="password" id="zy-crs-fgt-new" class="zy-input monospace" minlength="4" maxlength="12" placeholder="4–12 chars" autocomplete="new-password">
        </div>
        <div class="zy-pro-field">
          <label class="zy-pro-label" for="zy-crs-fgt-conf">Confirm PIN</label>
          <input type="password" id="zy-crs-fgt-conf" class="zy-input monospace" minlength="4" maxlength="12" placeholder="Repeat PIN" autocomplete="new-password">
        </div>
      </div>
      <div style="margin-top:8px;">
        <button type="button" class="btn btn-outline btn-xs" onclick="zyCrsToggleModalForgot(false)">Back to Change PIN</button>
      </div>
    </div>
    <div id="zy-crs-pin-err" style="display:none;color:#dc2626;font-size:12px;font-weight:700;margin-top:8px;"></div>`,
    `<button type="button" class="zy-btn-grey" onclick="closeModal()">Close</button>
     <button type="button" class="btn btn-primary btn-sm" id="zy-crs-pin-verify-btn" onclick="zyCrsSubmitChangeModalPin()">
       <i class="fas fa-key"></i> Update PIN
     </button>
     <button type="button" class="btn btn-primary btn-sm" id="zy-crs-pin-reset-btn" style="display:none;" onclick="zyCrsSubmitForgotModalPin()">
       <i class="fas fa-rotate"></i> Reset PIN
     </button>`
  );
};

window.zyCrsToggleModalOffBox = function(forceShow) {
  const offBox = document.getElementById('zy-crs-pin-off-box');
  const errEl = document.getElementById('zy-crs-pin-err');
  if (errEl) errEl.style.display = 'none';
  if (!offBox) return;
  const show = typeof forceShow === 'boolean' ? forceShow : (offBox.style.display === 'none');
  offBox.style.display = show ? 'block' : 'none';
  if (show) setTimeout(() => document.getElementById('zy-crs-off-pin')?.focus(), 40);
};

window.zyCrsToggleRatePin = async function(enabled) {
  const hasPin = Boolean(window._zyCrsState && window._zyCrsState.has_rate_pin);
  const body = { enabled: Boolean(enabled) };
  if (!enabled && hasPin) {
    const current_pin = String(document.getElementById('zy-crs-off-pin')?.value || '').trim();
    const password = String(document.getElementById('zy-crs-off-pwd')?.value || '');
    if (!current_pin && !password) {
      return _zyCrsShowModalPinErr('Enter your current Security PIN or account login password.');
    }
    if (current_pin) body.current_pin = current_pin;
    else body.password = password;
  }
  const btn = document.getElementById('zy-crs-pin-toggle-btn');
  if (btn) btn.disabled = true;
  try {
    const resp = await fetch('/api/user/rate-pin/toggle', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.success) {
      _zyCrsShowModalPinErr(data?.error || 'Could not update Rate PIN setting.');
      if (btn) btn.disabled = false;
      return;
    }
    window._zyCrsState.has_rate_pin = Boolean(data.has_rate_pin);
    window._zyCrsState.rate_pin_enabled = data.rate_pin_enabled !== false;
    zyCrsUpdatePinButtonUi();
    try {
      const cached = JSON.parse(localStorage.getItem('user') || 'null');
      if (cached && typeof cached === 'object') {
        cached.has_rate_pin = window._zyCrsState.has_rate_pin;
        cached.rate_pin_enabled = window._zyCrsState.rate_pin_enabled;
        localStorage.setItem('user', JSON.stringify(cached));
      }
    } catch (_) {}
    toast(data.message || (enabled ? 'Rate PIN turned ON.' : 'Rate PIN turned OFF.'), 'success');
    const cb = window._zyCrsPendingPinCb;
    window._zyCrsPendingPinCb = null;
    closeModal();
    if (!enabled && typeof cb === 'function') await cb('');
  } catch (err) {
    _zyCrsShowModalPinErr(err?.message || 'Network error.');
    if (btn) btn.disabled = false;
  }
};

window.zyCrsToggleModalForgot = function(showForgot) {
  const vBox = document.getElementById('zy-crs-pin-verify-box');
  const fBox = document.getElementById('zy-crs-pin-forgot-box');
  const vBtn = document.getElementById('zy-crs-pin-verify-btn');
  const fBtn = document.getElementById('zy-crs-pin-reset-btn');
  const errEl = document.getElementById('zy-crs-pin-err');
  if (errEl) errEl.style.display = 'none';
  if (vBox) vBox.style.display = showForgot ? 'none' : 'block';
  if (fBox) fBox.style.display = showForgot ? 'block' : 'none';
  if (vBtn) vBtn.style.display = showForgot ? 'none' : 'inline-flex';
  if (fBtn) fBtn.style.display = showForgot ? 'inline-flex' : 'none';
};

function _zyCrsShowModalPinErr(msg) {
  const el = document.getElementById('zy-crs-pin-err');
  if (el) {
    el.textContent = msg || 'Error';
    el.style.display = 'block';
  }
}

window.zyCrsSubmitCreatePin = async function() {
  const pin = String(document.getElementById('zy-crs-pin-new')?.value || '').trim();
  const confirm_pin = String(document.getElementById('zy-crs-pin-conf')?.value || '').trim();
  if (pin.length < 4 || pin.length > 12) return _zyCrsShowModalPinErr('PIN must be 4 to 12 characters long.');
  if (pin !== confirm_pin) return _zyCrsShowModalPinErr('PIN and confirmation do not match.');
  const btn = document.getElementById('zy-crs-pin-save-btn');
  if (btn) btn.disabled = true;
  try {
    const resp = await fetch('/api/user/rate-pin/create', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, confirm_pin })
    });
    const data = await resp.json();
    if (!resp.ok || !data.success) {
      _zyCrsShowModalPinErr(data?.error || 'Could not create PIN.');
      if (btn) btn.disabled = false;
      return;
    }
    window._zyCrsState.has_rate_pin = true;
    window._zyCrsState.rate_pin_enabled = true;
    zyCrsUpdatePinButtonUi();
    toast('Security PIN created and saved!', 'success');
    const cb = window._zyCrsPendingPinCb;
    window._zyCrsPendingPinCb = null;
    closeModal();
    if (typeof cb === 'function') await cb(pin);
  } catch (err) {
    _zyCrsShowModalPinErr(err?.message || 'Network error.');
    if (btn) btn.disabled = false;
  }
};

window.zyCrsSubmitVerifyPin = async function() {
  const pin = String(document.getElementById('zy-crs-pin-enter')?.value || '').trim();
  if (!pin) return _zyCrsShowModalPinErr('Please enter your Security PIN.');
  const cb = window._zyCrsPendingPinCb;
  if (typeof cb !== 'function') { closeModal(); return; }
  const btn = document.getElementById('zy-crs-pin-verify-btn');
  if (btn) btn.disabled = true;
  try {
    const ok = await cb(pin, _zyCrsShowModalPinErr);
    if (ok !== false) {
      window._zyCrsPendingPinCb = null;
      closeModal();
    }
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.zyCrsSubmitChangeModalPin = async function() {
  const current_pin = String(document.getElementById('zy-crs-chg-curr')?.value || '').trim();
  const new_pin = String(document.getElementById('zy-crs-chg-new')?.value || '').trim();
  const confirm_pin = String(document.getElementById('zy-crs-chg-conf')?.value || '').trim();
  if (!current_pin) return _zyCrsShowModalPinErr('Enter current Security PIN.');
  if (new_pin.length < 4 || new_pin.length > 12) return _zyCrsShowModalPinErr('New PIN must be 4 to 12 characters long.');
  if (new_pin !== confirm_pin) return _zyCrsShowModalPinErr('New PIN and confirmation do not match.');
  const btn = document.getElementById('zy-crs-pin-verify-btn');
  if (btn) btn.disabled = true;
  try {
    const resp = await fetch('/api/user/rate-pin/change', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current_pin, new_pin, confirm_pin })
    });
    const data = await resp.json();
    if (!resp.ok || !data.success) {
      _zyCrsShowModalPinErr(data?.error || 'Failed to update PIN.');
      if (btn) btn.disabled = false;
      return;
    }
    toast('Security PIN updated!', 'success');
    closeModal();
  } catch (err) {
    _zyCrsShowModalPinErr(err?.message || 'Network error.');
    if (btn) btn.disabled = false;
  }
};

window.zyCrsSubmitForgotModalPin = async function() {
  const password = String(document.getElementById('zy-crs-fgt-pwd')?.value || '');
  const new_pin = String(document.getElementById('zy-crs-fgt-new')?.value || '').trim();
  const confirm_pin = String(document.getElementById('zy-crs-fgt-conf')?.value || '').trim();
  if (!password) return _zyCrsShowModalPinErr('Enter your account login password.');
  if (new_pin.length < 4 || new_pin.length > 12) return _zyCrsShowModalPinErr('New PIN must be 4 to 12 characters long.');
  if (new_pin !== confirm_pin) return _zyCrsShowModalPinErr('New PIN and confirmation do not match.');
  const btn = document.getElementById('zy-crs-pin-reset-btn');
  if (btn) btn.disabled = true;
  try {
    const resp = await fetch('/api/user/rate-pin/forgot', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, new_pin, confirm_pin })
    });
    const data = await resp.json();
    if (!resp.ok || !data.success) {
      _zyCrsShowModalPinErr(data?.error || 'Could not reset PIN.');
      if (btn) btn.disabled = false;
      return;
    }
    window._zyCrsState.has_rate_pin = true;
    zyCrsUpdatePinButtonUi();
    toast('Security PIN reset successfully!', 'success');
    const cb = window._zyCrsPendingPinCb;
    window._zyCrsPendingPinCb = null;
    closeModal();
    if (typeof cb === 'function') await cb(new_pin);
  } catch (err) {
    _zyCrsShowModalPinErr(err?.message || 'Network error.');
    if (btn) btn.disabled = false;
  }
};

async function _zyCrsSendRatesWithPin(payload, onInlineErr) {
  const resp = await fetch('/api/agent/client-rates', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'X-Agent-ID': AGENT_ID || '' },
    body: JSON.stringify(payload)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.success) {
    if (data && data.require_rate_pin_setup) {
      window._zyCrsState.has_rate_pin = false;
      window._zyCrsState.rate_pin_enabled = true;
      zyCrsUpdatePinButtonUi();
    }
    const msg = data?.error || 'Failed to save client rate.';
    if (typeof onInlineErr === 'function') {
      onInlineErr(msg);
      return null;
    }
    toast(msg, 'error');
    return null;
  }
  return data;
}

window.zyCrsSaveRow = async function(rangeId) {
  const st = window._zyCrsState;
  const r = (st.ranges || []).find(x => Number(x.range_id) === Number(rangeId));
  if (!r) return;
  const isWnRow = Boolean(r.is_whitenoise || r.rate_locked || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5');
  const draft = zyCrsGetRowDraft(r);
  const pkr = isWnRow ? 2 : parseFloat(draft.client_rate_pkr);
  if (!isWnRow) {
    if (isNaN(pkr) || pkr <= 0) {
      toast(`Enter a valid positive PKR rate for ${r.range_name}`, 'error');
      return;
    }
    if (Number(r.agent_rate_pkr) > 0 && pkr >= Number(r.agent_rate_pkr)) {
      toast(`Client PKR rate (Rs. ${zyFmtMoney(pkr, 4)}) must be strictly less than Rs. ${zyFmtMoney(Number(r.agent_rate_pkr), 4)}`, 'error');
      return;
    }
  }
  const batchSize = Math.min(1000, Math.max(1, parseInt(draft.batch_size, 10) || 25));
  const dailyLimit = Math.min(50, Math.max(1, parseInt(draft.daily_request_limit, 10) || 1));
  const maxHold = Math.min(5000, Math.max(batchSize, parseInt(draft.max_hold_limit, 10) || batchSize));
  const allocMode = draft.allocation_mode === 'self_allocate' ? 'self_allocate' : 'request';
  const basePayload = {
    range_id: Number(rangeId),
    client_rate_pkr: pkr,
    batch_size: batchSize,
    allowed_quantities: [batchSize],
    daily_request_limit: dailyLimit,
    max_hold_limit: maxHold,
    allocation_mode: allocMode,
    published: true
  };
  if (!isWnRow) {
    const keepRaw = draft.sub_agent_agent_keep_pct === '' || draft.sub_agent_agent_keep_pct == null ? 100 : parseFloat(draft.sub_agent_agent_keep_pct);
    if (isNaN(keepRaw) || keepRaw < 0 || keepRaw > 100) {
      toast(`Agent Keep % for ${r.range_name} must be between 0 and 100`, 'error');
      return;
    }
    basePayload.sub_agent_agent_keep_pct = keepRaw;
  }
  const alreadySet = !isWnRow && Boolean(r.configured || (r.client_rate_pkr != null && Number(r.client_rate_pkr) > 0));
  const runSave = async (pinVal, onInlineErr) => {
    const payload = pinVal ? { ...basePayload, rate_pin: pinVal } : basePayload;
    const res = await _zyCrsSendRatesWithPin(payload, onInlineErr);
    if (!res) return false;
    delete st.dirty[rangeId];
    const savedItem = res.item || (Array.isArray(res.items) ? res.items[0] : null);
    const extras = [];
    if (Number(res.synced_numbers || 0) > 0) extras.push(`${Number(res.synced_numbers)} live number(s) synced`);
    if (Number(res.recalculated_sms || 0) > 0) extras.push(`${Number(res.recalculated_sms)} current-week SMS updated`);
    if (savedItem && savedItem.scheduled_for_next_week && savedItem.next_week_effective_from) {
      extras.push(`Split change scheduled for next week (Mon ${savedItem.next_week_effective_from})`);
    }
    const extraTxt = extras.length ? ` · ${extras.join(' · ')}` : '';
    toast(`Saved ${r.range_name} (Mode: ${allocMode === 'self_allocate' ? 'Self-Allocate' : 'Request'}, Batch: ${batchSize}, Daily: ${dailyLimit}x, Max Hold: ${maxHold})${extraTxt}`, 'success');
    await zyCrsReload(true);
    return true;
  };
  if (alreadySet && st.rate_pin_enabled !== false) {
    zyCrsOpenPinManagerModal({
      label: `update rate for "${r.range_name}"`,
      onSuccess: runSave
    });
    return;
  }
  await runSave('');
};

window.zyCrsSaveAllModified = async function() {
  const st = window._zyCrsState;
  const dirtyIds = Object.keys(st.dirty || {});
  if (!dirtyIds.length) return;
  const items = [];
  let touchesExisting = false;
  for (const idStr of dirtyIds) {
    const rid = Number(idStr);
    const r = (st.ranges || []).find(x => Number(x.range_id) === rid);
    const d = st.dirty[idStr];
    const isWnRow = Boolean(r && (r.is_whitenoise || r.rate_locked || String(r.provider || '').toLowerCase().includes('whitenoise') || String(r.payout_schedule || '').toLowerCase() === 'monthly30_5'));
    const pkr = isWnRow ? 2 : parseFloat(d.client_rate_pkr);
    if (!r || (!isWnRow && (isNaN(pkr) || pkr <= 0))) {
      toast(`Invalid PKR rate on ${r?.range_name || 'range #' + rid}`, 'error');
      return;
    }
    if (!isWnRow && Number(r.agent_rate_pkr) > 0 && pkr >= Number(r.agent_rate_pkr)) {
      toast(`${r.range_name}: Rs. ${zyFmtMoney(pkr, 4)} must be less than Rs. ${zyFmtMoney(Number(r.agent_rate_pkr), 4)}`, 'error');
      return;
    }
    if (!isWnRow && (r.configured || (r.client_rate_pkr != null && Number(r.client_rate_pkr) > 0))) {
      touchesExisting = true;
    }
    const batchSize = Math.min(1000, Math.max(1, parseInt(d.batch_size, 10) || 25));
    const dailyLimit = Math.min(50, Math.max(1, parseInt(d.daily_request_limit, 10) || 1));
    const maxHold = Math.min(5000, Math.max(batchSize, parseInt(d.max_hold_limit, 10) || batchSize));
    const allocMode = d.allocation_mode === 'self_allocate' ? 'self_allocate' : 'request';
    const itemPayload = {
      range_id: rid,
      client_rate_pkr: pkr,
      batch_size: batchSize,
      allowed_quantities: [batchSize],
      daily_request_limit: dailyLimit,
      max_hold_limit: maxHold,
      allocation_mode: allocMode,
      published: true
    };
    if (!isWnRow) {
      const keepRaw = d.sub_agent_agent_keep_pct === '' || d.sub_agent_agent_keep_pct == null ? 100 : parseFloat(d.sub_agent_agent_keep_pct);
      if (isNaN(keepRaw) || keepRaw < 0 || keepRaw > 100) {
        toast(`${r.range_name}: Agent Keep % must be between 0 and 100`, 'error');
        return;
      }
      itemPayload.sub_agent_agent_keep_pct = keepRaw;
    }
    items.push(itemPayload);
  }
  const runBulkSave = async (pinVal, onInlineErr) => {
    const payload = pinVal ? { items, rate_pin: pinVal } : { items };
    const res = await _zyCrsSendRatesWithPin(payload, onInlineErr);
    if (!res) return false;
    st.dirty = {};
    const savedList = Array.isArray(res.items) ? res.items : (res.item ? [res.item] : []);
    const schedCount = savedList.filter(x => x && x.scheduled_for_next_week).length;
    const extras = [];
    if (Number(res.synced_numbers || 0) > 0) extras.push(`${Number(res.synced_numbers)} live number(s) synced`);
    if (Number(res.recalculated_sms || 0) > 0) extras.push(`${Number(res.recalculated_sms)} current-week SMS updated`);
    if (schedCount > 0) extras.push(`${schedCount} split change(s) scheduled for next week`);
    const extraTxt = extras.length ? ` · ${extras.join(' · ')}` : '';
    toast(`Saved ${res.saved_count || items.length} range configuration(s)${extraTxt}`, 'success');
    await zyCrsReload(true);
    return true;
  };
  if (touchesExisting && st.rate_pin_enabled !== false) {
    zyCrsOpenPinManagerModal({
      label: `save changes to ${items.length} range(s)`,
      onSuccess: runBulkSave
    });
    return;
  }
  await runBulkSave('');
};

window.zyCrsUnpublishRow = async function(rangeId) {
  const st = window._zyCrsState;
  const r = (st.ranges || []).find(x => Number(x.range_id) === Number(rangeId));
  const runDelete = async (pinVal, onInlineErr) => {
    const resp = await fetch(`/api/agent/client-rates/${encodeURIComponent(rangeId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Agent-ID': AGENT_ID || '',
        ...(pinVal ? { 'x-rate-pin': pinVal } : {})
      },
      body: JSON.stringify(pinVal ? { rate_pin: pinVal } : {})
    });
    const res = await resp.json().catch(() => ({}));
    if (!resp.ok || !res.success) {
      const msg = res?.error || 'Could not hide range.';
      if (typeof onInlineErr === 'function') { onInlineErr(msg); return false; }
      toast(msg, 'error');
      return false;
    }
    delete window._zyCrsState.dirty[rangeId];
    toast('Range hidden from Client Rate Card', 'info');
    await zyCrsReload(true);
    return true;
  };
  if (st.rate_pin_enabled === false) {
    await runDelete('');
    return;
  }
  zyCrsOpenPinManagerModal({
    label: `hide "${r?.range_name || 'range'}" from Client Rate Card`,
    onSuccess: runDelete
  });
};

window.zyCrsSaveTarget = async function(reloadClientPayouts = false) {
  const valRaw = document.getElementById('crs-target-val')?.value;
  const val = (valRaw === '' || valRaw == null) ? 0 : parseFloat(valRaw);
  const mode = document.getElementById('crs-target-mode')?.value === 'block' ? 'block' : 'warn';
  if (isNaN(val) || val < 0) {
    toast('Enter 0 or a positive Weekly PKR Target amount', 'error');
    return;
  }
  const minEl = document.getElementById('crs-client-min-payout');
  const payload = { weekly_pkr_target: val, weekly_pkr_enforce_mode: mode };
  if (minEl) {
    const rawMin = String(minEl.value ?? '').trim();
    if (rawMin === '') {
      payload.client_min_payout_pkr = null;
    } else {
      const mp = parseFloat(rawMin);
      if (isNaN(mp) || mp < 0) {
        toast('Enter 0 or a positive Client Min Payout (PKR) amount', 'error');
        return;
      }
      payload.client_min_payout_pkr = mp;
    }
  }
  const btn = document.getElementById('crs-save-target-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  const res = await apiFetch('/api/agent/pkr-target', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
  if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Save Target'; }
  if (res && res.success) {
    window._zyAgentRatesCache = null;
    toast('Client PKR target & minimum payout updated', 'success');
    if (reloadClientPayouts || document.getElementById('cpr-agt-body')) {
      pgClientPaymentRequests(window._zyAgtCprTab || 'all', { workspace: window._zyAgtCprWorkspace || 'main' });
    } else {
      await zyCrsReload(true);
    }
  }
};

/* ═══ MY SMS NUMBERS ════════════════════════════════════════ */
let ZY_ALL_NUMS = [];
let ZY_RANGES_LOOKUP = {};

async function pgMySmsNumbers(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyAgtNumWorkspace = ws;
  window._zyAgtNumbersReloadFn = () => pgMySmsNumbers({ workspace: ws });
  const c = document.getElementById('page-content');
  zyCrumb([isWnWs ? 'RANGES' : 'SMS Module', isWnWs ? 'My Numbers' : 'My SMS Numbers']);
  if (typeof window.zyResetMyNumDisplayMode === 'function') window.zyResetMyNumDisplayMode();
  c.innerHTML = `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title"><i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-hashtag'}" style="color:${isWnWs ? '#0d9488' : '#2563eb'};"></i> ${isWnWs ? 'My Numbers' : 'My SMS Numbers'}</div>
        <div class="page-subtitle">${isWnWs ? 'Whitenoise Monthly (30/5) {W} numbers assigned to your account. Allocate to clients, return to pool, or move.' : 'Weekly (7/3) API numbers assigned to your account. Allocate to clients, return to pool, or move.'}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" class="apx-btn apx-btn-small zy-btn-alloc-solid" onclick="zyOpenAgentDirectAddModal({ workspace: '${zyEsc(ws)}', defaultTab: 'pool', onDone: window._zyAgtNumbersReloadFn })">
          <i class="fas fa-bolt"></i> Take from Owner Pool
        </button>
        <button type="button" class="apx-btn apx-btn-small" style="background:#0ea5e9;color:#fff;border-color:#0284c7;" onclick="zyOpenAgentDirectAddModal({ workspace: '${zyEsc(ws)}', defaultTab: 'import', onDone: window._zyAgtNumbersReloadFn })">
          <i class="fas fa-plus-circle"></i> Add / Paste Numbers
        </button>
      </div>
    </div>

    <!-- Video-Accurate My SMS Numbers Filter & Action Card (Frame 02) -->
    <div class="zy-num-card zy-filter-grid card" style="background:#ffffff;border:1.5px solid #cbd5e1;border-radius:10px;padding:14px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
      <div class="zy-filter-grid-fields" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:12px;align-items:flex-end;">
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="num-range" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;display:block;">Range</label>
          <select id="num-range" class="zy-filter-input" style="width:100%;height:38px;min-height:38px;border-radius:6px;border:1.5px solid #cbd5e1;padding:0 10px;font-size:13px;background:#ffffff;box-sizing:border-box;" onchange="zyApplyFilters()">
            <option value="">All Ranges</option>
          </select>
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="num-client" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;display:block;">Client</label>
          <select id="num-client" class="zy-filter-input" style="width:100%;height:38px;min-height:38px;border-radius:6px;border:1.5px solid #cbd5e1;padding:0 10px;font-size:13px;background:#ffffff;box-sizing:border-box;" onchange="zyApplyFilters()">
            <option value="">All</option>
          </select>
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="num-status" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;display:block;">Status</label>
          <select id="num-status" class="zy-filter-input" style="width:100%;height:38px;min-height:38px;border-radius:6px;border:1.5px solid #cbd5e1;padding:0 10px;font-size:13px;background:#ffffff;box-sizing:border-box;" onchange="zyApplyFilters()">
            <option value="">All</option>
            <option value="assigned">Assigned</option>
            <option value="unassigned">Unassigned</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="num-starts-with" style="font-size:11.5px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;display:block;">Number starts with</label>
          <input type="text" id="num-starts-with" class="zy-filter-input" placeholder="Number starts with..." style="width:100%;height:38px;min-height:38px;border-radius:6px;border:1.5px solid #cbd5e1;padding:0 10px;font-size:13px;background:#ffffff;box-sizing:border-box;" oninput="zyApplyFilters()">
        </div>
        <div class="zy-filter-field" style="grid-column: 1 / -1; display: none;">
          <input type="text" id="num-range-contains" class="zy-filter-input" placeholder="Range contains..." oninput="zyApplyFilters()">
        </div>
      </div>

      <div class="zy-filter-actions" style="margin-top:14px;margin-bottom:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        <button type="button" class="zy-btn-blue-solid" style="height:38px;padding:0 20px;font-size:12.5px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;" onclick="zyApplyFilters()">
          <i class="fas fa-filter"></i> Filter
        </button>
        <button type="button" class="zy-btn-reset" style="height:38px;padding:0 18px;font-size:12.5px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;" onclick="zyResetFilters()">
          <i class="fas fa-undo"></i> Reset
        </button>
      </div>

      <div class="zy-num-row-2">
        <button type="button" id="btn-act-allocate" class="zy-btn-allocate-light" onclick="zyActionAllocate()">
          <i class="fas fa-user-plus"></i> <span id="lbl-act-allocate">Allocate</span>
        </button>
        <button type="button" id="btn-act-unallocate" class="zy-btn-unallocate-light" onclick="zyActionUnallocate()">
          <i class="fas fa-rotate-left"></i> <span id="lbl-act-unallocate">Unallocate</span>
        </button>
      </div>

      <div class="zy-num-row-full">
        <button type="button" id="btn-act-return" class="zy-btn-return-light" onclick="zyActionReturn()">
          <i class="fas fa-arrow-up"></i> <span id="lbl-act-return">Return</span>
        </button>
      </div>
    </div>

    <!-- Table Panel with Toolbar matching Frame 02 -->
    <div class="zy-panel" style="border:1px solid #cbd5e1;border-radius:4px;background:#ffffff;box-shadow:0 1px 3px rgba(0,0,0,0.05);">
      <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#f8fafc;border-bottom:1px solid #cbd5e1;flex-wrap:wrap;gap:8px;">
        <span style="font-weight:700;font-size:14px;color:#1e293b;">My SMS Numbers</span>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${typeof window.zyRenderMyNumDisplayControl === 'function' ? window.zyRenderMyNumDisplayControl('zyAgentOnNumDisplayChange', 'dt-numbers') : ''}
          <button type="button" class="zy-act zy-act-blue zy-act-wide" onclick="zyActionMove()" title="Move number directly from Client A to Client B"><i class="fas fa-right-left" style="margin-right:4px;"></i> Move</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('transfer-history')" title="View Transfer History"><i class="fas fa-clock-rotate-left"></i> Transfer History</button>
        </div>
      </div>
      <div class="zy-panel-body" style="padding:14px;"><div class="zy-loading">Loading numbers…</div></div>
    </div>
    ${typeof zyRenderFab === 'function' ? zyRenderFab('Need numbers? Tap here', 'zyActionAllocate()') : ''}`;


  const [nums, ranges, clientsRes, crsRes] = await Promise.all([
    apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&workspace=${encodeURIComponent(ws)}&limit=100000` : `/api/numbers?workspace=${encodeURIComponent(ws)}&limit=100000`),
    apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`).catch(() => []),
    apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=500`).catch(() => ({ data: [] })),
    zyFetchAgentClientRates(true, ws).catch(() => null)
  ]);

  if (crsRes && Array.isArray(crsRes.ranges)) {
    window._zyAgentClientRatesCache = crsRes;
  }
  ZY_ALL_NUMS = zyList(nums);
  ZY_RANGES = zyList(ranges).slice().sort((a, b) => String(a.range_name || a.name || a.country || '').localeCompare(String(b.range_name || b.name || b.country || ''), undefined, { sensitivity: 'base' }));
  ZY_CLIENTS = zyList(clientsRes).slice().sort((a, b) => String(a.username || '').localeCompare(String(b.username || ''), undefined, { sensitivity: 'base' }));

  ZY_RANGES_LOOKUP = {};
  ZY_RANGES.forEach(r => {
    if (r.id) ZY_RANGES_LOOKUP[r.id] = r;
    if (r.range_name) ZY_RANGES_LOOKUP[r.range_name] = r;
    if (r.name) ZY_RANGES_LOOKUP[r.name] = r;
    if (r.country && r.provider) ZY_RANGES_LOOKUP[`${r.country}|${r.provider}`] = r;
  });

  // Populate Range dropdown (A-Z)
  const rangeSel = document.getElementById('num-range');
  if (rangeSel) {
    const uniqueRanges = [];
    const seenR = new Set();
    ZY_ALL_NUMS.forEach(n => {
      const rName = n.range_name || n.range_label || n.range || n.country || '';
      if (rName && !seenR.has(rName)) {
        seenR.add(rName);
        uniqueRanges.push({ id: n.range_id || rName, name: rName });
      }
    });
    uniqueRanges.sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: 'base' }));
    rangeSel.innerHTML = '<option value="">All Ranges</option>' +
      uniqueRanges.map(r => `<option value="${zyEsc(r.name)}">${zyEsc(r.name)}</option>`).join('');
  }

  // Populate Client dropdown (A-Z)
  const clientSel = document.getElementById('num-client');
  if (clientSel) {
    clientSel.innerHTML = '<option value="">All Clients</option>' +
      ZY_CLIENTS.map(cl => `<option value="${cl.id}">${zyEsc(cl.username)}</option>`).join('');
  }

  zyRenderNumbersTable(ZY_ALL_NUMS);
}

function zyGetRangeForNumber(n) {
  if (n.range_id && ZY_RANGES_LOOKUP[n.range_id]) return ZY_RANGES_LOOKUP[n.range_id];
  const rName = n.range_name || n.range_label || n.range;
  if (rName && ZY_RANGES_LOOKUP[rName]) return ZY_RANGES_LOOKUP[rName];
  if (n.country && n.provider && ZY_RANGES_LOOKUP[`${n.country}|${n.provider}`]) return ZY_RANGES_LOOKUP[`${n.country}|${n.provider}`];
  return null;
}

function zyGetAgentRateForNumber(n) {
  if (n.agent_rate !== undefined && n.agent_rate !== null && !isNaN(Number(n.agent_rate)) && Number(n.agent_rate) > 0) {
    return Number(n.agent_rate);
  }
  const r = zyGetRangeForNumber(n);
  if (r) {
    const term = n.payterm || n.agent_payterm || 'Weekly';
    const pts = r.payterms || {};
    if (pts[term] !== undefined && !isNaN(Number(pts[term]))) return Number(pts[term]);
    if (pts['Weekly'] !== undefined && !isNaN(Number(pts['Weekly']))) return Number(pts['Weekly']);
    if (r.payout !== undefined && !isNaN(Number(r.payout))) return Number(r.payout);
    if (r.sell_rate !== undefined && !isNaN(Number(r.sell_rate))) return Number(r.sell_rate);
  }
  if (n.payout !== undefined && n.payout !== null && !isNaN(Number(n.payout))) return Number(n.payout);
  return 0;
}

window.zySyncSelectionBar = function(id) {
  if (id === 'dt-numbers') {
    const n = (typeof zy2Checked === 'function' ? zy2Checked('dt-numbers') : []).length;
    const l1 = document.getElementById('lbl-act-allocate');
    const l2 = document.getElementById('lbl-act-unallocate');
    const l3 = document.getElementById('lbl-act-return');
    if (l1) l1.textContent = n > 0 ? `Allocate (${n})` : 'Allocate';
    if (l2) l2.textContent = n > 0 ? `Unallocate (${n})` : 'Unallocate';
    if (l3) l3.textContent = n > 0 ? `Return (${n})` : 'Return';
  }
};

function zyIsWhitenoiseObj(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const pt = String(obj.payterm || obj.client_payterm || obj.agent_payterm || '').toLowerCase();
  return Boolean(
    obj.is_whitenoise ||
    String(obj.provider || '').toLowerCase().includes('whitenoise') ||
    String(obj.payout_schedule || '').toLowerCase() === 'monthly30_5' ||
    pt === 'monthly' || pt === '30/5' || pt === 'monthly30_5'
  );
}

window.zyAgentFetchWhitenoiseOtp = async function(id, btn) {
  const prevHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Fetching…'; }
  try {
    const res = await apiFetch(`/api/numbers/${encodeURIComponent(id)}/whitenoise-fetch`, {
      method: 'POST',
      body: JSON.stringify({})
    });
    if (res && res.success) {
      const nNew = Number(res.new_sms ?? res.ingested ?? 0);
      const nTotal = Number(res.fetched_count ?? res.count ?? res.fetched ?? (res.latest_sms ? res.latest_sms.length : 0));
      toast(nNew > 0 ? `Fetched ${nNew} new OTP SMS (total matched: ${nTotal})` : `Checked live feed (${nTotal} matched, 0 new)`, nNew > 0 ? 'success' : 'info');
      if (nNew > 0 && typeof pgMySmsNumbers === 'function') pgMySmsNumbers();
    } else {
      toast(res?.error || 'Live OTP fetch failed', 'error');
    }
  } catch (err) {
    toast(err.message || 'Live OTP fetch failed', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = prevHtml || '<i class="fas fa-bolt"></i> Fetch OTP'; }
  }
};

function zyRenderNumbersTable(numsList) {
  const c = document.getElementById('page-content');
  if (!c) return;

  const rows = (numsList || []).map(n => {
    const dateCell = typeof zyFormatNumberDateCell === 'function'
      ? zyFormatNumberDateCell(n, 'agent')
      : { v: String(n.assigned_at || n.created || '').slice(0, 10), h: String(n.assigned_at || n.created || '—').slice(0, 10) };
    const rangeName = n.range_name || n.range_label || n.range || n.country || '—';
    const cleanPrefix = String(n.prefix || '').trim().replace(/^\++/, '');
    const cleanNumber = String(n.number || '').trim().replace(/^\++/, '');
    const agentRate = zyGetAgentRateForNumber(n);
    const clientName = n.client_id
      ? (zyClientName(n.client_id) || n.client_username || n.client_name || `Client #${n.client_id}`)
      : '';
    const clientPayoutVal = (n.client_rate !== undefined && n.client_rate !== null) ? n.client_rate : (n.client_payout ?? '');
    const clientPkrVal = (n.client_rate_pkr !== undefined && n.client_rate_pkr !== null && Number(n.client_rate_pkr) > 0) ? Number(n.client_rate_pkr) : null;
    const clientPayoutDisplay = clientPkrVal !== null
      ? `<span class="zy-crs-num" style="font-weight:700;color:#059669;">Rs. ${zyFmtMoney(clientPkrVal, 4)} PKR</span>` + (clientPayoutVal !== '' ? `<div class="zy-crs-num" style="font-size:10.5px;color:#64748b;">$${zyFmtMoney(Number(clientPayoutVal), 4)}</div>` : '')
      : (clientPayoutVal !== '' ? `$${zyFmtMoney(Number(clientPayoutVal), 4)}` : zyNA(''));
    const isWn = zyIsWhitenoiseObj(n) || zyIsWhitenoiseObj(zyGetRangeForNumber(n));
    const rawTerm = isWn ? 'Monthly' : String(n.client_payterm || n.payterm || n.agent_payterm || 'Weekly');
    const planDisplay = isWn
      ? `<span class="zy-payterm-badge zy-pt-monthly">Monthly (30/5) {W}</span>`
      : (typeof zyPaytermBadge === 'function' ? zyPaytermBadge(rawTerm) : `<span class="badge badge-blue" style="font-weight:700;">${zyEsc(rawTerm)}</span>`);
    const limitsDisplay = `<span class="zy-crs-num" style="font-size:11.5px;color:#475569;">${Number(n.sms_daily || 0)}/d · ${Number(n.sms_weekly || 0)}/w</span>`;
    const isBlockedNum = String(n.status || '').toLowerCase() === 'blocked' || Boolean(n.owner_reclaimed) || Boolean(n.reclaimed_by_lamix) || Boolean(n.lamix_blocked) || Boolean(n.manual_blocked);
    const statusDisplay = isBlockedNum
      ? `<span style="display:inline-flex;align-items:center;gap:4px;color:#dc2626;font-weight:700;background:#fef2f2;border:1px solid #fecaca;padding:2px 8px;border-radius:6px;"><i class="fas fa-ban" style="color:#dc2626;"></i> Blocked</span>`
      : `<span style="display:inline-flex;align-items:center;gap:4px;color:#10b981;font-weight:600;"><i class="fas fa-check-circle" style="color:#10b981;"></i> Active</span>`;
    const actionDisplay = isWn
      ? `<span class="badge" style="color:#4338ca;background:#eef2ff;border:1px solid #c7d2fe;font-weight:600;font-size:10.5px;"><i class="fas fa-file-excel"></i> Excel Report</span>`
      : `<span style="color:#94a3b8;font-size:11px;">—</span>`;

    const displayNumber = typeof window.zyFormatMyNumberDisplay === 'function'
      ? window.zyFormatMyNumberDisplay(cleanNumber, cleanPrefix)
      : cleanNumber;
    const rawNumberHtml = typeof zyRenderNumberCopyBox === 'function'
      ? zyRenderNumberCopyBox(displayNumber, { isWn })
      : `<span class="${isWn ? 'zy-wn-number' : ''}" style="font-family:monospace;font-weight:700;${isWn ? '' : 'color:var(--brand-primary,#166534);'}">${zyEsc(displayNumber)}</span>`;
    const numberHtml = isBlockedNum
      ? `<span style="font-family:monospace;font-weight:800;color:#dc2626;background:#fef2f2;padding:3px 7px;border-radius:6px;border:1px solid #fecaca;display:inline-flex;align-items:center;gap:5px;"><i class="fas fa-circle-xmark" style="font-size:11px;"></i>${zyEsc(displayNumber)}</span>`
      : rawNumberHtml;

    const rangeCellHtml = isWn
      ? `<div class="zy-wn-cell-accent"><span class="${isBlockedNum ? '' : 'zy-wn-range-name'}" style="font-weight:600;${isBlockedNum ? 'color:#dc2626;' : ''}">${zyEsc(rangeName)}</span> <span class="zy-wn-route-tag">{W} Monthly</span></div>`
      : `<span style="font-weight:600;${isBlockedNum ? 'color:#dc2626;' : ''}">${zyEsc(rangeName)}</span>`;

    const r = [
      dateCell,
      { v: rangeName, h: rangeCellHtml },
      { v: cleanPrefix, h: cleanPrefix || '—' },
      { v: displayNumber, h: numberHtml },
      { v: agentRate, h: `<span style="font-weight:700;color:var(--brand-accent,#4ade80);">$${zyFmtMoney(agentRate, 4)}</span>` },
      { v: clientName || '—', h: clientName ? `<span class="fw-600">${zyEsc(clientName)}</span>` : '—' },
      { v: clientPkrVal !== null ? clientPkrVal : (clientPayoutVal !== '' ? Number(clientPayoutVal) : 0), h: clientPayoutDisplay },
      { v: isWn ? 'Monthly (30/5) {W}' : rawTerm, h: planDisplay },
      { v: (n.sms_daily || 0) + (n.sms_weekly || 0), h: limitsDisplay },
      { v: n.status || 'active', h: statusDisplay },
      { v: isWn ? 'fetch' : '', h: actionDisplay }
    ];
    r.__id = n.id;
    r.__raw = n;
    return r;
  });

  ZY_NUMROWS = rows;
  const body = c.querySelector('.zy-panel-body');
  if (body) {
    body.innerHTML = zyDT2('dt-numbers', {
      cols: ['Date', 'Range', 'Prefix', 'Number', 'My Payout', 'Client', 'Client payout', 'Plan', 'Limits', 'Status', 'Actions'],
      rows,
      check: true
    });
    zy2Render('dt-numbers');
    if (typeof window.zySyncSelectionBar === 'function') window.zySyncSelectionBar('dt-numbers');
  }
}

window.zyAgentOnNumDisplayChange = function(mode) {
  if (typeof window.zySetMyNumDisplayMode === 'function') {
    window.zySetMyNumDisplayMode(mode, () => zyApplyFilters());
  }
};

function zyApplyFilters() {
  const rVal = (document.getElementById('num-range')?.value || '').toLowerCase();
  const cVal = document.getElementById('num-client')?.value || '';
  const sVal = document.getElementById('num-status')?.value || '';
  const startsWith = (document.getElementById('num-starts-with')?.value || '').trim().replace(/^\++/, '');
  const rangeContains = (document.getElementById('num-range-contains')?.value || '').toLowerCase().trim();

  const filtered = ZY_ALL_NUMS.filter(n => {
    if (rVal) {
      const rName = (n.range_name || n.range_label || n.range || n.country || '').toLowerCase();
      if (!rName.includes(rVal)) return false;
    }
    if (rangeContains) {
      const rName = (n.range_name || n.range_label || n.range || n.country || '').toLowerCase();
      if (!rName.includes(rangeContains)) return false;
    }
    if (startsWith) {
      const numStr = String(n.number || '').trim().replace(/^\++/, '');
      const localStr = typeof window.zyStripCountryPrefix === 'function' ? window.zyStripCountryPrefix(numStr, n.prefix) : numStr;
      if (!numStr.startsWith(startsWith) && !localStr.startsWith(startsWith)) return false;
    }
    if (cVal) {
      if (String(n.client_id) !== String(cVal)) return false;
    }
    if (sVal) {
      if (sVal === 'assigned' && !n.client_id) return false;
      if (sVal === 'unassigned' && n.client_id) return false;
      if (sVal === 'active' && n.status !== 'active') return false;
      if (sVal === 'inactive' && n.status !== 'inactive') return false;
    }
    return true;
  });

  zyRenderNumbersTable(filtered);
}

function zyResetFilters() {
  const r = document.getElementById('num-range'); if (r) r.value = '';
  const cl = document.getElementById('num-client'); if (cl) cl.value = '';
  const st = document.getElementById('num-status'); if (st) st.value = '';
  const sw = document.getElementById('num-starts-with'); if (sw) sw.value = '';
  const rc = document.getElementById('num-range-contains'); if (rc) rc.value = '';
  zyRenderNumbersTable(ZY_ALL_NUMS);
}

function zyGetSelectedNumbers() {
  const ids = zy2Checked('dt-numbers');
  const t = ZYT2['dt-numbers'];
  if (!t || !ids.length) return [];
  const idSet = new Set(ids.map(String));
  return t.rows.filter(r => idSet.has(String(r.__id))).map(r => r.__raw);
}

// ── BUTTON 1: ALLOCATE (auto-inherits Client Rate Set PKR rate; optional manual USD override) ──
async function zyActionAllocate() {
  const selected = zyGetSelectedNumbers();
  if (!selected.length) {
    toast('Select at least one number to Allocate', 'warning');
    return;
  }
  if (!ZY_CLIENTS.length) {
    toast('No clients found. Create a client first.', 'error');
    return;
  }

  const sampleNum = selected[0];
  const initialAgentRate = zyGetAgentRateForNumber(sampleNum);
  const range = zyGetRangeForNumber(sampleNum) || {};
  const rPts = range.payterms || {};

  const crData = await zyFetchAgentClientRates().catch(() => null);
  const fx = Number(crData?.usd_to_pkr_rate || window._zyAgentFxRate || 280);
  const rangeName = range.range_name || range.name || sampleNum.range_name || sampleNum.country || '';
  const acr = zyFindClientRateForRange(crData, sampleNum.range_id || range.id, rangeName);
  const hasAutoRate = Boolean(acr && acr.configured && Number(acr.client_rate_pkr) > 0);
  const safeDefaultUsd = hasAutoRate
    ? Number(acr.client_rate_usd_eq || (Number(acr.client_rate_pkr) / fx))
    : (initialAgentRate > 0 ? Number(zyFmtMoney((initialAgentRate * 0.9), 4)) : 0);

  window._allocSelectedNums = selected;
  window._allocRangePayterms = rPts;
  window._allocHasRateSet = hasAutoRate;
  window._allocAcrEntry = acr;
  window._allocFxRate = fx;
  const hasWn = selected.some(n => zyIsWhitenoiseObj(n) || zyIsWhitenoiseObj(zyGetRangeForNumber(n)));
  window._allocIsWhitenoise = hasWn;

  zyModal('Allocate Numbers to Client', `
    <div style="background:var(--sp-bg-subtle,#f8fafc);border:1px solid var(--sp-border,#e2e8f0);padding:10px 12px;border-radius:8px;margin-bottom:12px;font-size:12px;line-height:1.55;">
      <div><strong>Selected:</strong> ${selected.length} number(s) (${selected.slice(0, 3).map(n => n.number).join(', ')}${selected.length > 3 ? '...' : ''})</div>
      <div><strong>Range:</strong> ${zyEsc(rangeName || '—')}</div>
      <div><strong>My Payout (Agent Rate):</strong> <span id="alloc-agent-rate-val" class="zy-crs-num" style="color:#059669;font-weight:700;">$${zyFmtMoney(initialAgentRate, 4)} (Rs. ${zyFmtMoney((initialAgentRate * fx), 2)} PKR)</span></div>
    </div>
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" style="font-weight:600;">Target Client *</label>
      <select id="alloc-client-id" class="zy-input" style="width:100%;height:34px;">
        <option value="">— Select Client —</option>
        ${ZY_CLIENTS.map(c => `<option value="${c.id}">${zyEsc(c.username)}</option>`).join('')}
      </select>
    </div>
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" style="font-weight:600;">Client Payterm (client_payterm) *</label>
      <select id="alloc-client-payterm" class="zy-input" style="width:100%;height:34px;" onchange="zyOnAllocPaytermChange()" disabled>
        ${hasWn
          ? `<option value="Monthly" selected>Monthly (30/5) {W} — 5d Hold (Locked)</option>`
          : `<option value="Weekly" selected>Weekly (7/3) — 3 Day Hold (Locked)</option>`}
      </select>
      ${hasWn
        ? `<small style="display:block;margin-top:4px;color:#4338ca;font-weight:600;font-size:11px;">Monthly (30/5) {W} routes are locked to 5 day hold.</small>`
        : `<small style="display:block;margin-top:4px;color:#475569;font-weight:600;font-size:11px;">Standard routes are locked to Weekly (7/3) — 3 day hold.</small>`}
    </div>
    ${hasWn ? `
      <div style="background:rgba(67,56,202,0.08);border:1px solid rgba(67,56,202,0.28);border-radius:8px;padding:10px 12px;margin-bottom:10px;font-size:12.5px;">
        <div style="font-weight:700;color:#4338ca;"><i class="fas fa-lock"></i> Fixed Whitenoise Client Rate</div>
        <div class="zy-crs-num" style="margin-top:3px;font-weight:700;color:var(--sp-text-primary);">
          Rs. 2.0000 PKR / SMS
          <span style="font-size:11.5px;font-weight:500;color:var(--sp-text-secondary);">(≈ $${zyFmtMoney((2 / fx), 4)} @ ${fx} FX)</span>
        </div>
      </div>
    ` : (hasAutoRate ? `
      <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.3);border-radius:8px;padding:10px 12px;margin-bottom:10px;font-size:12.5px;">
        <div style="font-weight:700;color:#059669;">Auto-Inherited from Client Rate Set</div>
        <div class="zy-crs-num" style="margin-top:3px;font-weight:700;color:var(--sp-text-primary);">
          Rs. ${zyFmtMoney(Number(acr.client_rate_pkr), 4)} PKR / SMS
          <span style="font-size:11.5px;font-weight:500;color:var(--sp-text-secondary);">(≈ $${zyFmtMoney(Number(safeDefaultUsd), 4)} @ ${fx} FX)</span>
        </div>
        <label style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;cursor:pointer;font-size:12px;color:var(--sp-text-secondary);">
          <input type="checkbox" id="alloc-use-override" onchange="document.getElementById('alloc-override-wrap').style.display = this.checked ? 'block' : 'none';">
          Override rate manually (USD)
        </label>
      </div>
    ` : `
      <div style="background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.35);border-radius:8px;padding:9px 12px;margin-bottom:10px;font-size:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span>No Client Rate Set for this range yet.</span>
        <button type="button" class="btn btn-outline btn-xs" onclick="closeModal();loadPage('client-rate-set')">Configure PKR Rate</button>
      </div>
    `)}
    ${hasWn ? '' : `<div class="form-group" id="alloc-override-wrap" style="margin-bottom:12px;display:${hasAutoRate ? 'none' : 'block'};">
      <label class="zy-lbl" style="font-weight:600;">Custom Client Rate (client_rate USD) *</label>
      <input type="number" id="alloc-client-rate" class="zy-input zy-crs-num" step="0.0001" value="${zyFmtMoney(safeDefaultUsd, 4)}" style="width:100%;height:34px;">
      <small class="text-muted" style="display:block;margin-top:4px;font-size:11px;">
        Must be strictly below your Agent Rate (<span id="alloc-cap-hint">$${zyFmtMoney(initialAgentRate, 4)}</span>).
      </small>
    </div>`}
  `, `
    <button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button class="zy-btn-blue" id="btn-do-allocate" onclick="zySubmitAllocate()"><i class="fas fa-check"></i> Allocate</button>
  `);
}

function zyOnAllocPaytermChange() {
  const term = document.getElementById('alloc-client-payterm')?.value || 'Weekly';
  const rPts = window._allocRangePayterms || {};
  const selected = window._allocSelectedNums || [];
  const sample = selected[0] || {};
  const fx = window._allocFxRate || 280;

  let agentRate = (sample.agent_rate !== undefined && sample.agent_rate !== null && Number(sample.agent_rate) > 0)
    ? Number(sample.agent_rate)
    : null;

  if (!agentRate) {
    if (rPts[term] !== undefined && !isNaN(Number(rPts[term]))) {
      agentRate = Number(rPts[term]);
    } else if (rPts['Weekly'] !== undefined && !isNaN(Number(rPts['Weekly']))) {
      agentRate = Number(rPts['Weekly']);
    } else {
      agentRate = 0;
    }
  }

  const rateEl = document.getElementById('alloc-agent-rate-val');
  const capHint = document.getElementById('alloc-cap-hint');
  const input = document.getElementById('alloc-client-rate');
  if (rateEl) rateEl.textContent = `$${zyFmtMoney(agentRate, 4)} (Rs. ${zyFmtMoney((agentRate * fx), 2)} PKR)`;
  if (capHint) capHint.textContent = `$${zyFmtMoney(agentRate, 4)}`;
  if (input && !window._allocHasRateSet) {
    input.value = agentRate > 0 ? zyFmtMoney((agentRate * 0.9), 4) : '0';
  }
}

async function zySubmitAllocate() {
  const clientId = document.getElementById('alloc-client-id')?.value;
  const clientPayterm = document.getElementById('alloc-client-payterm')?.value || 'Weekly';
  const useOverride = window._allocIsWhitenoise ? false : (!window._allocHasRateSet || Boolean(document.getElementById('alloc-use-override')?.checked));
  const clientRate = parseFloat(document.getElementById('alloc-client-rate')?.value);
  const selected = window._allocSelectedNums || [];

  if (!clientId) { toast('Please select a client', 'error'); return; }
  if (useOverride && (isNaN(clientRate) || clientRate < 0)) { toast('Enter a valid client rate', 'error'); return; }
  if (!selected.length) { toast('No numbers selected', 'error'); return; }

  const btn = document.getElementById('btn-do-allocate');
  if (btn) { btn.disabled = true; btn.textContent = 'Allocating...'; }

  const numberIds = selected.map(n => n.id);
  const payload = {
    number_ids: numberIds,
    target_type: 'client',
    target_id: Number(clientId),
    client_id: Number(clientId),
    client_payterm: clientPayterm,
    payterm: clientPayterm
  };
  if (useOverride) {
    payload.client_rate = clientRate;
    payload.client_payout = clientRate;
  }

  try {
    const res = await apiFetch('/api/numbers/bulk-assign-many', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (res && (res.success || res.updated || res.count !== undefined)) {
      closeModal();
      toast(`Successfully allocated ${numberIds.length} number(s) to client`, 'success');
      if (window._zyAgtNumbersReloadFn) window._zyAgtNumbersReloadFn();
      else loadPage(window._zyAgtNumWorkspace === 'whitenoise' ? 'wn-numbers' : 'my-sms-numbers');
    } else {
      const errMsg = res?.error || res?.message || 'Server refused allocation';
      toast(errMsg, 'error');
      if (btn) { btn.disabled = false; btn.textContent = 'Allocate'; }
    }
  } catch (err) {
    console.error('Allocate error:', err);
    toast(err.message || 'Allocation rejected', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Allocate'; }
  }
}

// ── BUTTON 2: UNALLOCATE (take back into agent pool) ──
async function zyActionUnallocate() {
  const selected = zyGetSelectedNumbers();
  if (!selected.length) {
    toast('Select at least one number to Unallocate', 'warning');
    return;
  }
  const assigned = selected.filter(n => n.client_id);
  if (!assigned.length) {
    toast('None of the selected numbers are currently allocated to a client', 'warning');
    return;
  }
  if (!(await zyConfirm(`Unallocate ${assigned.length} number(s) back to your agent pool?`, { title: 'Unallocate Numbers', confirmLabel: 'Unallocate' }))) return;

  const ids = assigned.map(n => n.id);
  try {
    const res = await apiFetch('/api/numbers/bulk-unassign-many', {
      method: 'POST',
      body: JSON.stringify({ number_ids: ids })
    });
    if (res && res.error) {
      toast(res.error, 'error');
    } else {
      toast(`Unallocated ${assigned.length} number(s) back to pool`, 'success');
      if (window._zyAgtNumbersReloadFn) window._zyAgtNumbersReloadFn();
      else loadPage(window._zyAgtNumWorkspace === 'whitenoise' ? 'wn-numbers' : 'my-sms-numbers');
    }
  } catch (err) {
    toast(err.message || 'Failed to unallocate numbers', 'error');
  }
}

// ── BUTTON 3: RETURN (return to upstream holder, POST /api/numbers/return) ──
async function zyActionReturn() {
  const selected = zyGetSelectedNumbers();
  if (!selected.length) {
    toast('Select at least one number to Return', 'warning');
    return;
  }
  if (!(await zyConfirm(`Return ${selected.length} number(s) to your upstream holder?`, { title: 'Return Numbers', confirmLabel: 'Return' }))) return;

  const ids = selected.map(n => n.id);
  try {
    const res = await apiFetch('/api/numbers/return', {
      method: 'POST',
      body: JSON.stringify({ number_ids: ids })
    });
    if (res && res.error) {
      toast(res.error, 'error');
    } else {
      toast(`Returned ${res?.count || selected.length} number(s) to upstream holder`, 'success');
      if (window._zyAgtNumbersReloadFn) window._zyAgtNumbersReloadFn();
      else loadPage(window._zyAgtNumWorkspace === 'whitenoise' ? 'wn-numbers' : 'my-sms-numbers');
    }
  } catch (err) {
    toast(err.message || 'Failed to return numbers', 'error');
  }
}

// ── BUTTON 4: MOVE (client A -> client B, POST /api/numbers/:id/move) ──
async function zyActionMove() {
  const selected = zyGetSelectedNumbers();
  if (!selected.length) {
    toast('Select a number to Move', 'warning');
    return;
  }
  if (selected.length > 1) {
    toast('Please select exactly one number to Move between clients', 'info');
  }
  const targetNum = selected[0];
  if (!targetNum.client_id) {
    toast(`Number ${targetNum.number} is not assigned to any client yet. Use Allocate instead.`, 'warning');
    return;
  }
  const currentClient = ZY_CLIENTS.find(c => String(c.id) === String(targetNum.client_id));
  const currentName = currentClient?.username || targetNum.client_username || targetNum.client_name || targetNum.user || `Client #${targetNum.client_id}`;
  const otherClients = ZY_CLIENTS.filter(c => String(c.id) !== String(targetNum.client_id));

  if (!otherClients.length) {
    toast('No other clients available to move number to', 'warning');
    return;
  }

  const crData = await zyFetchAgentClientRates(false, window._zyAgtNumWorkspace || null).catch(() => null);
  const acrMove = zyFindClientRateForRange(crData, targetNum.range_id, targetNum.range_name || targetNum.country);
  const moveRateNote = (acrMove && acrMove.configured)
    ? `<div style="margin-top:4px;color:#059669;font-weight:700;">Destination inherits Client Rate Set: Rs. ${zyFmtMoney(Number(acrMove.client_rate_pkr), 4)} PKR</div>`
    : '';

  zyModal('Move Number Between Clients', `
    <div style="background:#f3f4f6;padding:10px 12px;border-radius:6px;margin-bottom:12px;font-size:12px;">
      <div><strong>Number:</strong> <span style="font-family:monospace;font-weight:700;">${targetNum.number}</span></div>
      <div><strong>Current Holder:</strong> <span class="badge badge-green">${zyEsc(currentName)}</span></div>
      ${moveRateNote}
      <div class="text-muted" style="margin-top:4px;">Moving preserves old client's SMS history while routing new SMS to the new client.</div>
    </div>
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" style="font-weight:600;">Destination Client *</label>
      <select id="move-dest-client" class="zy-input" style="width:100%;height:34px;">
        <option value="">— Select Destination Client —</option>
        ${otherClients.map(c => `<option value="${c.id}">${zyEsc(c.username)}</option>`).join('')}
      </select>
    </div>
  `, `
    <button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button class="zy-btn-blue" id="btn-do-move" onclick="zySubmitMove(${targetNum.id})"><i class="fas fa-right-left"></i> Move Number</button>
  `);
}

async function zySubmitMove(numberId) {
  const destClientId = document.getElementById('move-dest-client')?.value;
  if (!destClientId) { toast('Please select destination client', 'error'); return; }

  const btn = document.getElementById('btn-do-move');
  if (btn) { btn.disabled = true; btn.textContent = 'Moving...'; }

  try {
    const res = await apiFetch(`/api/numbers/${numberId}/move`, {
      method: 'POST',
      body: JSON.stringify({ to_client_id: Number(destClientId) })
    });

    if (res && (res.success || res.number || res.id)) {
      closeModal();
      toast('Number moved to new client successfully', 'success');
      if (window._zyAgtNumbersReloadFn) window._zyAgtNumbersReloadFn();
      else loadPage(window._zyAgtNumWorkspace === 'whitenoise' ? 'wn-numbers' : 'my-sms-numbers');
    } else {
      const errMsg = res?.error || res?.message || 'Move rejected by server';
      toast(errMsg, 'error');
      if (btn) { btn.disabled = false; btn.textContent = 'Move Number'; }
    }
  } catch (err) {
    console.error('Move error:', err);
    toast(err.message || 'Failed to move number', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Move Number'; }
  }
}

/* ═══ AGENT NOTIFICATIONS CENTER (Live Role-Aware Engine) ═══ */
async function pgNewsClients() {
  if (window.HumexNotifications && typeof window.HumexNotifications.renderPage === 'function') {
    window.HumexNotifications.renderPage('page-content');
    return;
  }
  const c = document.getElementById('page-content');
  zyCrumb(['Notifications']);
  c.innerHTML = `<div class="card zy-panel"><div class="card-body zy-panel-body" style="text-align:center;padding:48px 20px;">Loading Notifications...</div></div>`;
}

window.zyAgentMarkSingleRead = async function(id) {
  if (window.HumexNotifications) return window.HumexNotifications.markSingleRead(id);
};
window.zyAgentMarkAllRead = async function() {
  if (window.HumexNotifications) return window.HumexNotifications.markAllRead();
};
window.zyAgentWipeNotifications = async function() {
  if (window.HumexNotifications) return window.HumexNotifications.clearAll();
};

function zyAddNewsModal() {
  zyModal('Post News for Clients', `
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" style="font-weight:600;">Headline *</label>
      <input class="zy-input" id="nn-title" placeholder="News headline" style="width:100%;height:38px;">
    </div>
    <div class="form-group" style="margin-bottom:8px;">
      <label class="zy-lbl" style="font-weight:600;">Message Content *</label>
      <textarea class="zy-input" id="nn-body" rows="4" placeholder="Important announcement for downline clients" style="width:100%;height:100px;padding:8px 10px;"></textarea>
    </div>`,
    `<button class="zy-btn-grey" onclick="closeModal()">Close</button>
     <button class="sp-btn-primary" onclick="zySaveNews()"><i class="fas fa-bullhorn" style="margin-right:4px;"></i> Post News</button>`);
}

async function zySaveNews() {
  const p = {
    title: document.getElementById('nn-title').value.trim(),
    message: document.getElementById('nn-body').value.trim(),
    body: document.getElementById('nn-body').value.trim(),
    audience: 'Client',
    target_role: 'Client',
    created_by: AGENT_ID
  };
  if (!p.title || !p.message) { toast('Headline and message required', 'error'); return; }
  await apiFetch('/api/announcements', { method: 'POST', body: JSON.stringify(p) });
  closeModal();
  zyFlash('News Published.');
  loadPage('notifications');
}

/* ═══ MY CLIENTS ════════════════════════════════════════════ */
function zyRenderMyClientsTable() {
  const all = Array.isArray(ZY_CLIENTS) ? ZY_CLIENTS : [];
  const searchEl = document.getElementById('agt-clients-search');
  const clearBtn = document.getElementById('agt-clients-search-clear');
  const statusEl = document.getElementById('agt-clients-status-filter');
  const q = String(searchEl ? searchEl.value : '').trim().toLowerCase();
  const stFilter = String(statusEl ? statusEl.value : 'all').trim().toLowerCase();
  if (clearBtn) clearBtn.style.display = q ? 'inline-flex' : 'none';

  const filtered = all.filter(x => {
    const rawSt = String(x.status || 'active').trim().toLowerCase();
    const isAct = !['inactive', 'deactivated', 'suspended', 'disabled', 'deleted'].includes(rawSt);
    if (stFilter === 'active' && !isAct) return false;
    if (stFilter === 'inactive' && isAct) return false;
    if (stFilter === 'sub' && !x.is_sub_agent) return false;
    if (!q) return true;
    const hay = [
      x.username, x.full_name, x.email, x.phone, x.contact_no, x.skype_id, x.chat_id, x.id
    ].map(v => String(v || '').toLowerCase()).join(' ');
    return hay.includes(q);
  }).slice().sort((a, b) =>
    String(a.username || a.full_name || '').localeCompare(
      String(b.username || b.full_name || ''), undefined, { sensitivity: 'base', numeric: true }
    )
  );

  const countBadge = document.getElementById('dt-my-clients-count');
  if (countBadge) {
    countBadge.textContent = (q || stFilter !== 'all')
      ? `${filtered.length} / ${all.length} Client(s)`
      : `${all.length} Client(s)`;
  }

  const rows = filtered.map(x => {
    const rawSt = String(x.status || 'active').trim().toLowerCase();
    const isAct = !['inactive', 'deactivated', 'suspended', 'disabled', 'deleted'].includes(rawSt);
    const effClientWn = Boolean(window.ZY_WHITENOISE_ACCESS && (x.effective_whitenoise_access !== undefined ? x.effective_whitenoise_access : x.whitenoise_access));
    const effClientLive = Boolean(window.ZY_LIVE_ACCESS_CLIENTS_ENABLED && (x.effective_live_access !== undefined ? x.effective_live_access : x.live_access));
    const hasWnBadge = effClientWn ? ` <span class="badge" style="background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;font-size:10px;">M30</span>` : '';
    const hasAppLinksBadge = x.app_links_access ? ` <span class="badge" style="background:#f0f9ff;color:#0369a1;border:1px solid #bae6fd;font-size:10px;">APPS</span>` : '';
    const hasLiveBadge = effClientLive ? ` <span class="badge" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-size:10px;">LIVE</span>` : '';
    const hasSubBadge = x.is_sub_agent ? ` <span class="badge" style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;font-size:10px;" title="Sub-Client (hidden from clients &amp; Live Chat)">SUB</span>` : '';
    const actionHtml = `
      <div style="display:inline-flex;align-items:center;gap:5px;">
        <button type="button" class="apx-btn apx-btn-icon apx-btn-small" onclick="zyViewClientDetails(${x.id})" title="View Details" style="color:#0284c7;border-color:#bae6fd;background:#f0f9ff;"><i class="fas fa-eye"></i></button>
        <button type="button" class="apx-btn apx-btn-icon apx-btn-small" onclick="zyEditClientModal(${x.id})" title="Edit Client" style="color:#059669;border-color:#a7f3d0;background:#ecfdf5;"><i class="fas fa-pen"></i></button>
        <button type="button" class="apx-btn apx-btn-icon apx-btn-small" onclick="zyToggleClientStatus(${x.id},'${isAct ? 'active' : rawSt}')" title="${isAct ? 'Deactivate Client' : 'Activate Client'}" style="color:${isAct ? '#d97706' : '#16a34a'};border-color:${isAct ? '#fde68a' : '#bbf7d0'};background:${isAct ? '#fffbeb' : '#f0fdf4'};">
          <i class="fas fa-${isAct ? 'pause' : 'play'}"></i>
        </button>
        <button type="button" class="apx-btn apx-btn-icon apx-btn-small" onclick="zyDeleteClient(${x.id})" title="Delete Client" style="color:#dc2626;border-color:#fecaca;background:#fef2f2;">
          <i class="fas fa-trash"></i>
        </button>
      </div>`;
    const chatIdHtml = x.chat_id
      ? `<span class="monospace" style="font-weight:700;color:#2563eb;background:rgba(37,99,235,0.08);border:1px solid rgba(37,99,235,0.22);padding:2px 7px;border-radius:6px;font-size:11.5px;">${zyEsc(x.chat_id)}</span>`
      : '<span style="color:#94a3b8;">Auto</span>';
    const r = [
      { v: String(x.username || x.full_name || ''), h: `<span class="zy-col-username"><b>${zyEsc(x.username || '')}</b>${hasSubBadge}${hasWnBadge}${hasAppLinksBadge}${hasLiveBadge}</span>` },
      { v: x.chat_id || '', h: chatIdHtml },
      { v: '', h: zyBuildClientPassCellHtml(x) },
      zyEsc(x.full_name || '—'),
      zyEsc(x.email || '—'),
      zyEsc(x.phone || x.contact_no || '—'),
      zyEsc(x.skype_id || '—'),
      { v: isAct ? 'yes' : 'no', h: `<span class="badge ${isAct ? 'badge-green' : 'badge-red'}">${isAct ? 'Active' : 'Inactive'}</span>` },
      { v: '', h: actionHtml }
    ];
    r.__id = x.id;
    return r;
  });

  const host = document.getElementById('agt-clients-table-host');
  if (host) {
    host.innerHTML = zyDT2('dt-clients', {
      cols: ['Username', 'Chat ID', 'Password', 'Name', 'Email', 'Contact', 'Skype', 'Status', 'Actions'],
      sortKeys: ['username', 'chat_id', null, 'full_name', 'email', 'phone', 'skype_id', 'status', null],
      rows,
      sort: 0,
      dir: 1,
      check: true,
      showSearch: false
    });
    zy2Render('dt-clients');
    zySyncShowAllPassBtn();
  }
}

function zyClearMyClientsSearch() {
  const searchEl = document.getElementById('agt-clients-search');
  if (searchEl) {
    searchEl.value = '';
    searchEl.focus();
  }
  zyRenderMyClientsTable();
}

async function pgMyClients() {
  const c = document.getElementById('page-content');
  window._zyRevealedClientPass = new Set();
  zyCrumb(['Users Master', 'Clients']);
  c.innerHTML = `
    <div class="page-header" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title" style="font-size:18px;font-weight:800;color:#0f172a;">
          <i class="fas fa-users" style="color:#2563eb;margin-right:6px;"></i> Downline Clients Directory
        </div>
        <div class="page-subtitle" style="font-size:12.5px;color:#64748b;">Create clients, manage their credentials, control active status, and allocate number pools.</div>
      </div>
      <div class="page-actions" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${window.ZY_LIVE_ACCESS_CLIENTS_ENABLED ? `<button type="button" class="btn btn-sm" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-weight:700;" onclick="zyOpenClientLiveAccessManager()"><i class="fas fa-tower-broadcast"></i> Client Live Access</button>` : ''}
        <button type="button" class="btn btn-sm" style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;font-weight:700;" onclick="zyOpenSubAgentManagerModal()"><i class="fas fa-sitemap"></i> Sub-Clients &amp; Team</button>
        <button type="button" id="zy-clients-toggle-all-pass" class="zy-pass-header-btn" onclick="zyToggleAllClientPass(this)" title="Show or hide all client passwords">
          <i class="fas fa-eye"></i> <span>Show All Passwords</span>
        </button>
        <button class="btn btn-primary btn-sm" onclick="zyAddClientModal()"><i class="fas fa-user-plus"></i> Add Client</button>
      </div>
    </div>
    <div class="apx-card" style="border:1.5px solid #cbd5e1;border-radius:10px;background:#ffffff;box-shadow:0 1px 3px rgba(0,0,0,0.04);overflow:hidden;">
      <div class="apx-card-header" style="min-height:44px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:8px 14px;background:#f8fafc;border-bottom:1px solid #cbd5e1;">
        <span style="font-weight:700;font-size:13px;color:#1e293b;">
          <i class="fas fa-users" style="color:#2563eb;margin-right:6px;"></i> Downline Clients Directory
        </span>
        <span id="dt-my-clients-count" class="badge badge-blue" style="font-size:11px;">Loading…</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 14px 4px;background:#ffffff;">
        <div style="position:relative;flex:1;min-width:240px;max-width:440px;">
          <i class="fas fa-magnifying-glass" style="position:absolute;left:11px;top:50%;transform:translateY(-50%);color:#64748b;font-size:12.5px;pointer-events:none;"></i>
          <input type="text" id="agt-clients-search" placeholder="Search username, name, email, contact, Chat ID, Skype…" oninput="zyRenderMyClientsTable()" autocomplete="off"
                 style="width:100%;height:36px;padding:0 32px 0 34px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;background:#f8fafc;outline:none;box-sizing:border-box;">
          <button type="button" id="agt-clients-search-clear" onclick="zyClearMyClientsSearch()" title="Clear search" aria-label="Clear search"
                  style="display:none;position:absolute;right:7px;top:50%;transform:translateY(-50%);width:22px;height:22px;border:none;border-radius:50%;background:#e2e8f0;color:#475569;cursor:pointer;align-items:center;justify-content:center;font-size:12px;line-height:1;">
            &times;
          </button>
        </div>
        <select id="agt-clients-status-filter" onchange="zyRenderMyClientsTable()"
                style="height:36px;padding:0 10px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:12.5px;font-weight:600;color:#1e293b;background:#f8fafc;cursor:pointer;">
          <option value="all">All Status</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
          <option value="sub">Sub-Clients Only</option>
        </select>
        <span style="font-size:11.5px;color:#64748b;font-weight:600;margin-left:auto;"><i class="fas fa-arrow-down-a-z" style="color:#2563eb;margin-right:4px;"></i> Sorted A–Z</span>
      </div>
      <div class="apx-card-body" id="agt-clients-table-host" style="padding:10px 14px 14px;"><div class="zy-loading">Loading clients…</div></div>
    </div>`;

  const list = zyList(await apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=500`));
  list.sort((a, b) =>
    String(a.username || a.full_name || '').localeCompare(
      String(b.username || b.full_name || ''), undefined, { sensitivity: 'base', numeric: true }
    )
  );
  ZY_CLIENTS = list;
  zyRenderMyClientsTable();
}

function zyGetClientPasswordValue(id) {
  const c = (ZY_CLIENTS || []).find(x => String(x.id) === String(id));
  return c && typeof c.client_password === 'string' ? c.client_password : '';
}

function zyBuildClientPassCellHtml(client) {
  if (!client) return '<span class="zy-client-pass-empty">—</span>';
  const pass = typeof client.client_password === 'string' ? client.client_password : '';
  if (!pass) {
    return `<span class="zy-client-pass-empty" title="Password syncs automatically when client next logs in, changes password, or when updated via Edit"><i class="fas fa-lock"></i> Pending login sync</span>`;
  }
  const revealed = window._zyRevealedClientPass instanceof Set && window._zyRevealedClientPass.has(String(client.id));
  return `
    <div class="zy-client-pass-cell ${revealed ? 'is-revealed' : ''}" data-client-pass-wrap="${client.id}">
      <span class="zy-client-pass-val monospace" data-client-pass-text="${client.id}" onclick="event.stopPropagation();zyToggleClientPass(${client.id})" title="${revealed ? 'Click to hide password' : 'Click to view password'}">${revealed ? zyEsc(pass) : '••••••••'}</span>
      <button type="button" class="zy-pass-eye-btn" data-client-pass-eye="${client.id}" onclick="event.stopPropagation();zyToggleClientPass(${client.id})" title="${revealed ? 'Hide password' : 'Show password'}" aria-label="${revealed ? 'Hide password' : 'Show password'}">
        <i class="fas ${revealed ? 'fa-eye-slash' : 'fa-eye'}"></i>
      </button>
      <button type="button" class="zy-copy-mini-btn zy-pass-copy-btn" onclick="event.stopPropagation();zyCopyClientPass(${client.id}, this)" title="Copy Password">
        <i class="far fa-copy"></i>
      </button>
    </div>`;
}

function zySyncShowAllPassBtn() {
  const btn = document.getElementById('zy-clients-toggle-all-pass');
  if (!btn) return;
  const withPass = (ZY_CLIENTS || []).filter(x => x && x.client_password);
  const revealedSet = window._zyRevealedClientPass instanceof Set ? window._zyRevealedClientPass : new Set();
  const allShown = withPass.length > 0 && withPass.every(x => revealedSet.has(String(x.id)));
  btn.classList.toggle('is-active', allShown);
  const ic = btn.querySelector('i');
  const sp = btn.querySelector('span');
  if (ic) ic.className = `fas ${allShown ? 'fa-eye-slash' : 'fa-eye'}`;
  if (sp) sp.textContent = allShown ? 'Hide All Passwords' : 'Show All Passwords';
}

window.zyToggleClientPass = function(id) {
  const pass = zyGetClientPasswordValue(id);
  if (!pass) {
    toast('Password is not synced yet. It updates automatically on client login, password change, or Edit.', 'info');
    return;
  }
  if (!(window._zyRevealedClientPass instanceof Set)) window._zyRevealedClientPass = new Set();
  const key = String(id);
  const nextShown = !window._zyRevealedClientPass.has(key);
  if (nextShown) window._zyRevealedClientPass.add(key);
  else window._zyRevealedClientPass.delete(key);

  const client = (ZY_CLIENTS || []).find(x => String(x.id) === key);
  if (typeof ZYT2 !== 'undefined' && ZYT2['dt-clients'] && Array.isArray(ZYT2['dt-clients'].rows) && client) {
    const row = ZYT2['dt-clients'].rows.find(r => String(r.__id) === key);
    if (row && row[2]) row[2].h = zyBuildClientPassCellHtml(client);
  }

  document.querySelectorAll(`[data-client-pass-wrap="${key}"]`).forEach(wrap => {
    wrap.classList.toggle('is-revealed', nextShown);
    const txt = wrap.querySelector(`[data-client-pass-text="${key}"]`);
    if (txt) {
      txt.textContent = nextShown ? pass : '••••••••';
      txt.title = nextShown ? 'Click to hide password' : 'Click to view password';
    }
    const eyeBtn = wrap.querySelector(`[data-client-pass-eye="${key}"]`);
    if (eyeBtn) {
      eyeBtn.title = nextShown ? 'Hide password' : 'Show password';
      eyeBtn.setAttribute('aria-label', nextShown ? 'Hide password' : 'Show password');
      const ic = eyeBtn.querySelector('i');
      if (ic) ic.className = `fas ${nextShown ? 'fa-eye-slash' : 'fa-eye'}`;
    }
  });
  zySyncShowAllPassBtn();
};

window.zyToggleAllClientPass = function() {
  const withPass = (ZY_CLIENTS || []).filter(x => x && x.client_password);
  if (!withPass.length) {
    toast('No client passwords synced yet. They appear when clients are created, edited, or log in.', 'info');
    return;
  }
  if (!(window._zyRevealedClientPass instanceof Set)) window._zyRevealedClientPass = new Set();
  const allShown = withPass.every(x => window._zyRevealedClientPass.has(String(x.id)));
  if (allShown) {
    window._zyRevealedClientPass.clear();
  } else {
    withPass.forEach(x => window._zyRevealedClientPass.add(String(x.id)));
  }
  if (typeof ZYT2 !== 'undefined' && ZYT2['dt-clients'] && Array.isArray(ZYT2['dt-clients'].rows)) {
    ZYT2['dt-clients'].rows.forEach(row => {
      const c = (ZY_CLIENTS || []).find(x => String(x.id) === String(row.__id));
      if (c && row[2]) row[2].h = zyBuildClientPassCellHtml(c);
    });
    zy2Render('dt-clients');
  }
  zySyncShowAllPassBtn();
};

window.zyCopyClientPass = function(id, btnEl) {
  const pass = zyGetClientPasswordValue(id);
  if (!pass) {
    toast('No password available to copy', 'info');
    return;
  }
  const done = () => {
    if (btnEl) {
      const prev = btnEl.dataset.origHtml || btnEl.innerHTML;
      btnEl.dataset.origHtml = prev;
      btnEl.classList.add('is-copied');
      btnEl.innerHTML = '<i class="fas fa-check"></i>';
      setTimeout(() => {
        btnEl.classList.remove('is-copied');
        btnEl.innerHTML = btnEl.dataset.origHtml || prev;
      }, 1500);
    }
    toast('Client password copied!', 'success');
  };
  const res = typeof window.zySyncCopyText === 'function' ? window.zySyncCopyText(pass, btnEl) : false;
  if (res && typeof res.then === 'function') {
    res.then(ok => ok ? done() : toast('Could not copy password', 'error'));
  } else if (res) {
    done();
  } else if (window.isSecureContext && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(pass).then(done).catch(() => toast('Could not copy password', 'error'));
  } else {
    toast('Could not copy password', 'error');
  }
};

window.zyToggleInputPassVis = function(inputId, btnEl) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const nextType = inp.type === 'password' ? 'text' : 'password';
  inp.type = nextType;
  if (btnEl) {
    const ic = btnEl.querySelector('i');
    if (ic) ic.className = `fas ${nextType === 'text' ? 'fa-eye-slash' : 'fa-eye'}`;
    btnEl.title = nextType === 'text' ? 'Hide password' : 'Show password';
  }
};

window.zyGenRandomChatId = function(inputId) {
  const used = new Set((ZY_CLIENTS || []).map(c => String(c.chat_id || '').trim()).filter(Boolean));
  let cid = '';
  for (let i = 0; i < 100; i++) {
    cid = String(Math.floor(100000 + Math.random() * 900000));
    if (!used.has(cid)) break;
  }
  const el = document.getElementById(inputId);
  if (el) el.value = cid;
};

function zyAddClientModal() {
  const wnToggle = window.ZY_WHITENOISE_ACCESS ? `
    <div style="margin-top:10px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;padding:10px 12px;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;color:#312e81;">
        <input type="checkbox" id="nc-wn-access">
        <span>Allow Monthly Route Access (CDR 2 &amp; Monthly 30/5 {W})</span>
      </label>
    </div>` : '';
  const appLinksToggle = window.ZY_APP_LINKS_ACCESS ? `
    <div style="margin-top:10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 12px;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;color:#075985;">
        <input type="checkbox" id="nc-applinks-access">
        <span>Allow Apps Links Menu (Show Apps Links Directory in Client Sidebar)</span>
      </label>
    </div>` : '';
  const liveAccessToggle = window.ZY_LIVE_ACCESS_CLIENTS_ENABLED ? `
    <div style="margin-top:10px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:10px 12px;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;color:#065f46;">
        <input type="checkbox" id="nc-live-access">
        <span>Allow Live Access (Show Live Access in Client Sidebar &amp; Dashboard)</span>
      </label>
    </div>` : '';
  zyModal('Add New Client', `
    <div class="zy-acct-search-box">
      <label class="zy-lbl" for="nc-existing-search"><i class="fas fa-search" style="margin-right:5px;"></i>Search Existing Clients</label>
      <input class="zy-input" id="nc-existing-search" type="text" placeholder="Search existing client username or name..." autocomplete="off" oninput="zyFilterExistingClientsModal(this.value)">
      <div id="nc-existing-results" class="zy-acct-search-results"></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px;">
      <div><label class="zy-lbl">Username *</label><input class="zy-input" id="nc-user" placeholder="Minimum 6 Characters" autocomplete="off"></div>
      <div>
        <label class="zy-lbl">Password *</label>
        <div class="zy-pass-input-wrap">
          <input class="zy-input" id="nc-pass" type="password" placeholder="Minimum 6 Characters" autocomplete="new-password">
          <button type="button" class="zy-pass-eye-btn" onclick="zyToggleInputPassVis('nc-pass', this)" title="Show password"><i class="fas fa-eye"></i></button>
        </div>
      </div>
    </div>
    <div style="margin-bottom:8px;">
      <label class="zy-lbl">Group Chat ID (6–8 Digits — blank = Auto Generate)</label>
      <div style="display:flex;gap:8px;align-items:center;">
        <input class="zy-input monospace" id="nc-chat-id" placeholder="e.g. 482910 (6 to 8 digits)" maxlength="8" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'').slice(0,8)" style="flex:1;">
        <button type="button" class="zy-btn-grey" style="white-space:nowrap;height:36px;" onclick="zyGenRandomChatId('nc-chat-id')"><i class="fas fa-wand-magic-sparkles"></i> Auto ID</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px;">
      <div><label class="zy-lbl">Full Name</label><input class="zy-input" id="nc-name" placeholder="Client Name"></div>
      <div><label class="zy-lbl">Email</label><input class="zy-input" id="nc-mail" type="email" placeholder="client@example.com"></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px;">
      <div><label class="zy-lbl">Contact No.</label><input class="zy-input" id="nc-phone" placeholder="+44..."></div>
      <div><label class="zy-lbl">Skype ID</label><input class="zy-input" id="nc-skype" placeholder="Skype ID"></div>
    </div>
    ${wnToggle}
    ${appLinksToggle}
    ${liveAccessToggle}`,
    `<button class="zy-btn-grey" onclick="closeModal()">Close</button>
     <button class="zy-btn-blue" onclick="zySaveClient()"><i class="fas fa-user-plus" style="margin-right:4px;"></i> Create Client</button>`);
  if (!Array.isArray(ZY_CLIENTS) || !ZY_CLIENTS.length) {
    apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=500`).then(res => {
      ZY_CLIENTS = zyList(res);
      const inp = document.getElementById('nc-existing-search');
      if (inp && inp.value) zyFilterExistingClientsModal(inp.value);
    }).catch(() => {});
  }
}

window.zyFilterExistingClientsModal = function(q) {
  const box = document.getElementById('nc-existing-results');
  if (!box) return;
  const term = String(q || '').trim().toLowerCase();
  if (!term) { box.innerHTML = ''; box.style.display = 'none'; return; }
  const matches = (ZY_CLIENTS || []).filter(c =>
    String(c.username || '').toLowerCase().includes(term) ||
    String(c.full_name || '').toLowerCase().includes(term) ||
    String(c.chat_id || '').toLowerCase().includes(term)
  ).slice(0, 8);
  box.style.display = 'block';
  if (!matches.length) {
    box.innerHTML = `<div class="zy-acct-search-empty">No existing client matches "${zyEsc(q)}" — username is available.</div>`;
    return;
  }
  box.innerHTML = matches.map(c => {
    const cAct = !['inactive', 'deactivated', 'suspended', 'disabled', 'deleted'].includes(String(c.status || 'active').trim().toLowerCase());
    return `
    <div class="zy-acct-search-row">
      <span class="zy-col-username"><strong>${zyEsc(c.username || '')}</strong>${c.chat_id ? ` <span class="monospace" style="font-size:11px;color:#2563eb;">[ID: ${zyEsc(c.chat_id)}]</span>` : ''}${c.full_name ? ` <span class="text-muted">(${zyEsc(c.full_name)})</span>` : ''}</span>
      <span class="badge ${cAct ? 'badge-green' : 'badge-red'}" style="font-size:10px;">${cAct ? 'Active' : 'Inactive'}</span>
    </div>
  `;
  }).join('');
};

async function zySaveClient() {
  const wnEl = document.getElementById('nc-wn-access');
  const alEl = document.getElementById('nc-applinks-access');
  const laEl = document.getElementById('nc-live-access');
  const chatIdVal = (document.getElementById('nc-chat-id')?.value || '').trim();
  if (chatIdVal && !/^\d{6,8}$/.test(chatIdVal)) {
    toast('Group Chat ID must be 6 to 8 digits (numbers only).', 'error');
    return;
  }
  const p = {
    username: document.getElementById('nc-user').value.trim(),
    password: document.getElementById('nc-pass').value,
    email: document.getElementById('nc-mail').value.trim(),
    skype_id: document.getElementById('nc-skype').value.trim(),
    contact_no: document.getElementById('nc-phone').value.trim(),
    full_name: document.getElementById('nc-name').value.trim(),
    status: 'active',
    agent_id: AGENT_ID
  };
  if (chatIdVal) p.chat_id = chatIdVal;
  if (wnEl) p.whitenoise_access = Boolean(wnEl.checked);
  if (alEl) p.app_links_access = Boolean(alEl.checked);
  if (laEl) p.live_access = Boolean(laEl.checked);
  if (p.username.length < 6 || p.password.length < 6) { toast('Username and password need 6+ characters', 'error'); return; }
  const r = await apiFetch('/api/clients', { method: 'POST', body: JSON.stringify(p) });
  if (r && r.id) { closeModal(); zyFlash(`Client Added${r.chat_id ? ` (Chat ID: ${r.chat_id})` : ''}.`); loadPage('my-clients'); }
  else { toast(r?.error || 'Failed to create client', 'error'); }
}

window.zyToggleClientStatus = async function(id, currentStatus) {
  try {
    const newStatus = currentStatus === 'active' ? 'deactivated' : 'active';
    const res = await apiFetch(`/api/clients/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus })
    });
    if (res && (res.id || res.success)) {
      toast(`Client marked as ${newStatus}`, 'success');
      loadPage('my-clients');
    } else {
      toast(res?.error || 'Failed to update client status', 'error');
    }
  } catch (err) {
    toast('Error: ' + err.message, 'error');
  }
};

window.zyDeleteClient = async function(id) {
  const c = (ZY_CLIENTS || []).find(x => String(x.id) === String(id));
  const label = c && c.username ? c.username : 'this client';
  const ok = await zyConfirm(
    `Delete client "${label}"?\n\n• Active numbers will return to your Agent pool and login will be revoked.\n• All historical CDR & SMS logs remain permanently saved under "${label}" (marked Deleted).\n• Creating a new client with the same username later will start fresh with separate CDR rows.`,
    { title: 'Delete Client', confirmLabel: 'Delete Client', danger: true }
  );
  if (!ok) return;

  try {
    const cSt = String((c && c.status) || 'active').trim().toLowerCase();
    if (c && !['inactive', 'deactivated', 'suspended', 'disabled', 'deleted'].includes(cSt)) {
      const deact = await apiFetch(`/api/clients/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'deactivated' })
      });
      if (!deact || deact.error) {
        toast(deact?.error || 'Could not deactivate client before deletion', 'error');
        return;
      }
    }
    const res = await apiFetch(`/api/clients/${id}`, { method: 'DELETE' });
    if (res && (res.deleted || res.success || !res.error)) {
      toast(`Client "${label}" deleted. Historical CDR logs preserved.`, 'warning');
      loadPage('my-clients');
    } else {
      toast(res?.error || 'Failed to delete client', 'error');
    }
  } catch (err) {
    toast('Error: ' + (err.message || 'Failed to delete client'), 'error');
  }
};

window.zyEditClientModal = async function(id) {
  const c = ZY_CLIENTS.find(x => String(x.id) === String(id));
  if (!c) return;
  const policy = typeof zyFetchAllocPolicy === 'function' ? await zyFetchAllocPolicy() : {};
  const canConfig = !!policy?.can_configure_downline;
  const allocBlock = canConfig ? `
    <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-top:10px;">
      <div style="font-weight:700;font-size:11.5px;color:#475569;text-transform:uppercase;margin-bottom:6px;">Number Acquisition Policy</div>
      <label class="zy-lbl">Mode</label>
      <select class="zy-input" id="ec-alloc-mode" style="width:100%;">
        <option value="" ${!c.alloc_mode ? 'selected' : ''}>Inherit Default</option>
        <option value="request" ${c.alloc_mode === 'request' ? 'selected' : ''}>Request Only</option>
        <option value="self_allocate" ${c.alloc_mode === 'self_allocate' ? 'selected' : ''}>Self-Allocate Only</option>
      </select>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px;">
        <div><label class="zy-lbl">Daily Limit (blank = inherit)</label><input class="zy-input" type="number" min="0" id="ec-alloc-daily" value="${c.alloc_daily_limit ?? ''}" placeholder="Inherit"></div>
        <div><label class="zy-lbl">Total Limit (blank = inherit)</label><input class="zy-input" type="number" min="0" id="ec-alloc-total" value="${c.alloc_total_limit ?? ''}" placeholder="Inherit"></div>
      </div>
    </div>` : '';
  const wnToggle = window.ZY_WHITENOISE_ACCESS ? `
    <div style="margin-top:10px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;padding:10px 12px;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;color:#312e81;">
        <input type="checkbox" id="ec-wn-access" ${c.whitenoise_access ? 'checked' : ''}>
        <span>Allow Monthly Route Access (CDR 2 &amp; Monthly 30/5 {W})</span>
      </label>
    </div>` : '';
  const appLinksToggle = window.ZY_APP_LINKS_ACCESS ? `
    <div style="margin-top:10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:10px 12px;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;color:#075985;">
        <input type="checkbox" id="ec-applinks-access" ${c.app_links_access ? 'checked' : ''}>
        <span>Allow Apps Links Menu (Show Apps Links Directory in Client Sidebar)</span>
      </label>
    </div>` : '';
  const liveAccessToggle = window.ZY_LIVE_ACCESS_CLIENTS_ENABLED ? `
    <div style="margin-top:10px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:10px 12px;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;color:#065f46;">
        <input type="checkbox" id="ec-live-access" ${c.live_access ? 'checked' : ''}>
        <span>Allow Live Access (Show Live Access in Client Sidebar &amp; Dashboard)</span>
      </label>
    </div>` : '';
  const prevList = Array.isArray(c.previous_usernames) && c.previous_usernames.length
    ? `<div style="margin-top:4px;font-size:11px;color:#64748b;">Previous: ${c.previous_usernames.slice(0, 3).map(h => `<b>${zyEsc(h.old_username || '')}</b>`).join(', ')}</div>`
    : '';
  zyModal(`Edit Client — ${zyEsc(c.username)}`, `
    <div style="margin-bottom:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;">
      <label class="zy-lbl" style="margin-bottom:4px;">Client Username (changing updates all old SMS, CDR, numbers, payments &amp; history)</label>
      <div style="display:flex;gap:8px;align-items:center;">
        <input class="zy-input monospace" id="ec-username" value="${zyEsc(c.username || '')}" data-orig-username="${zyEsc(c.username || '')}" placeholder="6–40 characters (no spaces)" maxlength="40" autocomplete="off" oninput="zyCheckEditClientUsername(${id})" style="flex:1;font-weight:700;">
      </div>
      <div id="ec-username-status" style="margin-top:4px;font-size:11.5px;color:#64748b;">Leave unchanged to keep current username. Letters, numbers, . _ - @ # allowed.</div>
      ${prevList}
    </div>
    <div style="margin-bottom:10px;">
      <label class="zy-lbl">Group Chat ID (6–8 Digits — shown to peers in Group Chat)</label>
      <div style="display:flex;gap:8px;align-items:center;">
        <input class="zy-input monospace" id="ec-chat-id" value="${zyEsc(c.chat_id || '')}" placeholder="6 to 8 digits" maxlength="8" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'').slice(0,8)" style="flex:1;font-weight:700;">
        <button type="button" class="zy-btn-grey" style="white-space:nowrap;height:36px;" onclick="zyGenRandomChatId('ec-chat-id')"><i class="fas fa-wand-magic-sparkles"></i> Auto ID</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px;">
      <div><label class="zy-lbl">Full Name</label><input class="zy-input" id="ec-name" value="${zyEsc(c.full_name || '')}" placeholder="Full Name"></div>
      <div><label class="zy-lbl">Email</label><input class="zy-input" id="ec-mail" value="${zyEsc(c.email || '')}" placeholder="abc@xyz.com"></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px;">
      <div><label class="zy-lbl">Skype ID</label><input class="zy-input" id="ec-skype" value="${zyEsc(c.skype_id || '')}" placeholder="Skype ID"></div>
      <div><label class="zy-lbl">Contact No.</label><input class="zy-input" id="ec-phone" value="${zyEsc(c.phone || c.contact_no || '')}" placeholder="441768499506"></div>
    </div>
    <label class="zy-lbl">New Password (leave blank to keep current)</label>
    <div class="zy-pass-input-wrap">
      <input class="zy-input" id="ec-pass" type="password" placeholder="New Password">
      <button type="button" class="zy-pass-eye-btn" onclick="zyToggleInputPassVis('ec-pass', this)" title="Show password"><i class="fas fa-eye"></i></button>
    </div>
    ${wnToggle}
    ${appLinksToggle}
    ${liveAccessToggle}
    ${allocBlock}
  `,
  `<button class="zy-btn-grey" onclick="closeModal()">Close</button>
   <button class="zy-btn-blue" onclick="zySaveEditClient(${id})">Save Changes</button>`);
};

let _zyEditClientUserTimer = null;
window.zyCheckEditClientUsername = function(id) {
  clearTimeout(_zyEditClientUserTimer);
  const inp = document.getElementById('ec-username');
  const st = document.getElementById('ec-username-status');
  if (!inp || !st) return;
  const orig = String(inp.getAttribute('data-orig-username') || '').trim();
  const val = String(inp.value || '').trim();
  if (!val) {
    st.style.color = '#dc2626';
    st.textContent = 'Username cannot be empty.';
    return;
  }
  if (val === orig) {
    st.style.color = '#64748b';
    st.textContent = 'Unchanged — current username will be kept.';
    return;
  }
  if (!/^[A-Za-z0-9._@#-]{6,40}$/.test(val)) {
    st.style.color = '#dc2626';
    st.textContent = 'Use 6–40 characters: letters, numbers, . _ - @ # (no spaces).';
    return;
  }
  st.style.color = '#64748b';
  st.textContent = 'Checking availability…';
  _zyEditClientUserTimer = setTimeout(async () => {
    try {
      const res = await apiFetch(`/api/check-username?username=${encodeURIComponent(val)}&exclude_id=${encodeURIComponent(id)}&table=clients`, { silent: true });
      const cur = String(document.getElementById('ec-username')?.value || '').trim();
      if (cur !== val) return;
      if (res && res.available) {
        st.style.color = '#059669';
        st.textContent = `Available! All old data for "${orig}" will move to "${val}".`;
      } else {
        st.style.color = '#dc2626';
        st.textContent = res?.error || 'This username is already taken.';
      }
    } catch (_) {
      st.style.color = '#64748b';
      st.textContent = 'Could not check availability right now.';
    }
  }, 300);
};

window.zySaveEditClient = async function(id) {
  const userInp = document.getElementById('ec-username');
  const origUsername = String(userInp?.getAttribute('data-orig-username') || '').trim();
  const newUsername = String(userInp?.value || '').trim();
  const isRenaming = Boolean(userInp && newUsername !== origUsername);
  if (isRenaming) {
    if (!newUsername) { toast('Username cannot be empty.', 'error'); return; }
    if (!/^[A-Za-z0-9._@#-]{6,40}$/.test(newUsername)) {
      toast('Username must be 6–40 characters (letters, numbers, . _ - @ #, no spaces).', 'error');
      return;
    }
  }
  const chatIdVal = (document.getElementById('ec-chat-id')?.value || '').trim();
  if (chatIdVal && !/^\d{6,8}$/.test(chatIdVal)) {
    toast('Group Chat ID must be 6 to 8 digits (numbers only).', 'error');
    return;
  }
  const p = {
    full_name: document.getElementById('ec-name').value.trim(),
    email: document.getElementById('ec-mail').value.trim(),
    skype_id: document.getElementById('ec-skype').value.trim(),
    phone: document.getElementById('ec-phone').value.trim(),
    chat_id: chatIdVal
  };
  if (isRenaming) {
    p.username = newUsername;
  }
  const pass = document.getElementById('ec-pass').value;
  if (pass) {
    if (pass.length < 6) { toast('Password must be 6+ characters', 'error'); return; }
    p.password = pass;
  }
  const wnEl = document.getElementById('ec-wn-access');
  if (wnEl) {
    p.whitenoise_access = Boolean(wnEl.checked);
  }
  const alEl = document.getElementById('ec-applinks-access');
  if (alEl) {
    p.app_links_access = Boolean(alEl.checked);
  }
  const laEl = document.getElementById('ec-live-access');
  if (laEl) {
    p.live_access = Boolean(laEl.checked);
  }
  const modeEl = document.getElementById('ec-alloc-mode');
  if (modeEl) {
    const dRaw = document.getElementById('ec-alloc-daily')?.value;
    const tRaw = document.getElementById('ec-alloc-total')?.value;
    p.alloc_mode = modeEl.value || null;
    p.alloc_daily_limit = dRaw !== '' && dRaw !== undefined ? Math.max(0, parseInt(dRaw, 10) || 0) : null;
    p.alloc_total_limit = tRaw !== '' && tRaw !== undefined ? Math.max(0, parseInt(tRaw, 10) || 0) : null;
  }
  if (isRenaming) {
    const ok = await zyConfirm(
      `Change client username from "${origUsername}" to "${newUsername}"?\n\n• All old SMS/CDR logs, numbers, payments, holds, chat & history will automatically update to "${newUsername}".\n• The client stays logged in now and should use "${newUsername}" on their next login.`,
      { title: 'Change Client Username', confirmLabel: 'Change Username' }
    );
    if (!ok) return;
  }
  const r = await apiFetch(`/api/clients/${id}`, { method: 'PATCH', body: JSON.stringify(p) });
  if (r && (r.id || r.success)) {
    closeModal();
    if (isRenaming) {
      const synced = Number(r.rename_summary?.total || 0);
      toast(`Username changed to "${r.username || newUsername}" — ${synced} related record(s) synced!`, 'success');
    } else {
      toast('Client updated successfully', 'success');
    }
    loadPage('my-clients');
  } else {
    toast(r?.error || 'Failed to update client', 'error');
  }
};

window.zyOpenSubAgentManagerModal = async function() {
  zyModal('Sub-Clients &amp; Team Management', `<div class="zy-loading" style="padding:20px;">Loading Sub-Clients…</div>`,
    `<button class="zy-btn-grey" onclick="closeModal()">Close</button>`);
  const data = await apiFetch('/api/agent/sub-agents', { silent: true });
  if (!data || !data.success) {
    zyModal('Sub-Clients &amp; Team Management', `<div style="padding:14px;color:#dc2626;font-weight:600;">Failed to load Sub-Clients.</div>`,
      `<button class="zy-btn-grey" onclick="closeModal()">Close</button>`);
    return;
  }
  window._zySubAgentsData = data;
  const allClients = data.clients || [];
  const subAgents = data.sub_agents || [];
  const pendingReqs = Array.isArray(data.pending_requests) ? data.pending_requests : [];
  const targetPkr = Number(data.target_pkr || 0);
  const nonSubClients = allClients.filter(c => !c.is_sub_agent);

  const pendingHtml = pendingReqs.length
    ? `<div style="margin-bottom:14px;">
        <div style="font-weight:800;font-size:12.5px;color:#92400e;margin-bottom:6px;">
          <i class="fas fa-bell" style="margin-right:4px;"></i> Pending Targetable Payout Requests (${pendingReqs.length})
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${pendingReqs.map(pr => {
            const memberCount = Array.isArray(pr.team_client_payouts) ? pr.team_client_payouts.length : 0;
            return `<div style="border:1px solid #fcd34d;border-radius:10px;padding:10px 12px;background:#fffbeb;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <div style="font-weight:800;font-size:13px;color:#0f172a;">
                  ${zyEsc(pr.sub_agent_username || 'Sub-Client')} · <span style="color:#047857;">Rs. ${zyFmtMoney(pr.amount_pkr, 2)}</span>
                </div>
                <div style="font-size:11.5px;color:#475569;margin-top:2px;">
                  Week: <strong>${zyEsc(pr.week_start || '—')}</strong> · Team: <strong>Rs. ${zyFmtMoney(pr.team_total_pkr, 2)}</strong> (${memberCount} member(s)) · Comm.: <strong>Rs. ${zyFmtMoney(pr.sub_agent_commission_pkr, 2)}</strong>
                </div>
                ${pr.note ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${zyEsc(pr.note)}</div>` : ''}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" style="background:#059669;color:#fff;border:1px solid #047857;font-weight:700;" onclick="zyApproveSubAgentRequest(${Number(pr.sub_agent_id)}, ${Number(pr.id)}, ${Number(pr.amount_pkr || 0)})"><i class="fas fa-check"></i> Approve &amp; Mark Team Paid</button>
                <button type="button" class="btn btn-sm" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-weight:700;" onclick="zyRejectSubAgentRequest(${Number(pr.sub_agent_id)}, ${Number(pr.id)})">Reject</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>`
    : '';

  const subRowsHtml = subAgents.length
    ? subAgents.map(sa => `
        <div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:800;font-size:13.5px;color:#0f172a;">
              ${zyEsc(sa.username)} <span class="badge" style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;font-size:10px;">SUB-CLIENT</span>
            </div>
            <div style="font-size:11.5px;color:#475569;margin-top:3px;">
              Team: <strong>${sa.assigned_count}</strong> · Earned: <strong>Rs. ${zyFmtMoney(sa.earned_pkr, 2)}</strong> · Paid: <strong style="color:#059669;">Rs. ${zyFmtMoney(sa.paid_pkr, 2)}</strong> · Pending: <strong style="color:#d97706;">Rs. ${zyFmtMoney(sa.pending_pkr, 2)}</strong>
            </div>
            <div style="font-size:11.5px;margin-top:3px;display:flex;gap:10px;flex-wrap:wrap;">
              <span style="color:#047857;font-weight:700;">Withdrawable Team: Rs. ${zyFmtMoney(sa.targetable_team_pkr || 0, 2)} (${Number(sa.targetable_count || 0)})</span>
              <span style="color:#92400e;font-weight:700;">Below Target: Rs. ${zyFmtMoney(sa.below_target_team_pkr != null ? sa.below_target_team_pkr : (sa.hold_team_pkr || 0), 2)}</span>
              <span style="color:#b91c1c;font-weight:700;">Active Hold: Rs. ${zyFmtMoney(sa.active_hold_team_pkr || 0, 2)}</span>
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;font-weight:700;" onclick="zyEditSubAgentTeamModal(${sa.id})"><i class="fas fa-users-gear"></i> Team</button>
            <button type="button" class="btn btn-sm" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-weight:700;" onclick="zyPaySubAgentModal(${sa.id})"><i class="fas fa-money-bill-wave"></i> Pay</button>
            <button type="button" class="btn btn-sm" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-weight:700;" onclick="zyDisableSubAgent(${sa.id}, '${zyEsc(sa.username)}')">Remove</button>
          </div>
        </div>`).join('')
    : `<div style="padding:14px;text-align:center;color:#64748b;font-size:12.5px;border:1px dashed #cbd5e1;border-radius:10px;">No Sub-Clients configured yet. Promote a client below.</div>`;

  const promoteOpts = nonSubClients.map(c => `<option value="${c.id}">${zyEsc(c.username)}${c.full_name ? ' — ' + zyEsc(c.full_name) : ''}</option>`).join('');

  zyModal('Sub-Clients &amp; Team Management', `
    <div style="font-size:12px;color:#475569;margin-bottom:10px;line-height:1.45;">
      Assigned clients and Live Chat <strong>never</strong> see Sub-Client status. Sub-Clients see only their own profit share, their team&apos;s Mon&ndash;Sun working week, and payment records (never your profit, CDR, or numbers). Weekly target per client: <strong>Rs. ${zyFmtMoney(targetPkr, 2)}</strong>. Set your Keep % in <strong>Client Ranges Add</strong> (Sub-Client gets the remaining %); changes saved on Monday count immediately from Monday&apos;s SMS.
    </div>
    ${pendingHtml}
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap;">
      <select class="zy-input" id="zy-sa-promote-sel" style="flex:1;min-width:180px;">
        <option value="">Select client to make Sub-Client…</option>
        ${promoteOpts}
      </select>
      <button type="button" class="zy-btn-blue" onclick="zyPromoteSubAgent()"><i class="fas fa-user-shield"></i> Make Sub-Client</button>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;max-height:320px;overflow-y:auto;">
      ${subRowsHtml}
    </div>
  `, `<button class="zy-btn-grey" onclick="closeModal()">Close</button>`);
};

window.zyApproveSubAgentRequest = async function(subId, reqId, amt) {
  const ok = typeof window.zyConfirm === 'function'
    ? await window.zyConfirm('Approve & Mark Team Paid', `Approve payout request #${reqId} (Rs. ${zyFmtMoney(amt, 2)})? All covered targetable team members will automatically be marked Paid.`)
    : true;
  if (!ok) return;
  const res = await apiFetch(`/api/agent/sub-agents/${subId}/pay`, {
    method: 'POST',
    body: JSON.stringify({ request_id: reqId, method: 'Direct Transfer' })
  });
  if (res && res.success) {
    const cnt = Array.isArray(res.settled_member_payout_ids) ? res.settled_member_payout_ids.length : 0;
    toast(`Request #${reqId} paid! ${cnt} team member(s) marked Paid automatically.`, 'success');
    await zyOpenSubAgentManagerModal();
  } else {
    toast(res?.error || 'Could not approve request.', 'error');
  }
};

window.zyRejectSubAgentRequest = async function(subId, reqId) {
  const ok = typeof window.zyConfirm === 'function'
    ? await window.zyConfirm('Reject Payout Request', `Reject Sub-Client payout request #${reqId}? Balances will stay unpaid.`)
    : true;
  if (!ok) return;
  const res = await apiFetch(`/api/agent/sub-agents/${subId}/requests/${reqId}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason: 'Rejected by Agent' })
  });
  if (res && res.success) {
    toast(`Request #${reqId} rejected.`, 'info');
    await zyOpenSubAgentManagerModal();
  } else {
    toast(res?.error || 'Could not reject request.', 'error');
  }
};

window.zyPromoteSubAgent = async function() {
  const sel = document.getElementById('zy-sa-promote-sel');
  const cid = Number(sel && sel.value);
  if (!cid) { toast('Please select a client first.', 'info'); return; }
  const res = await apiFetch(`/api/agent/sub-agents/${cid}/config`, {
    method: 'POST',
    body: JSON.stringify({ is_sub_agent: true, assigned_client_ids: [] })
  });
  if (res && res.success) {
    toast('Client promoted to Sub-Client!', 'success');
    await zyOpenSubAgentManagerModal();
    if (document.getElementById('agt-clients-table-host')) loadPage('my-clients');
  } else {
    toast(res?.error || 'Could not enable Sub-Client.', 'error');
  }
};

window.zyDisableSubAgent = async function(cid, uname) {
  const ok = typeof window.zyConfirm === 'function'
    ? await window.zyConfirm('Remove Sub-Client', `Remove Sub-Client status from ${uname}? Assigned clients will remain active under your account.`)
    : true;
  if (!ok) return;
  const res = await apiFetch(`/api/agent/sub-agents/${cid}/config`, {
    method: 'POST',
    body: JSON.stringify({ is_sub_agent: false })
  });
  if (res && res.success) {
    toast('Sub-Client removed.', 'success');
    await zyOpenSubAgentManagerModal();
    if (document.getElementById('agt-clients-table-host')) loadPage('my-clients');
  } else {
    toast(res?.error || 'Failed to update.', 'error');
  }
};

window.zyEditSubAgentTeamModal = function(subId) {
  const data = window._zySubAgentsData || { clients: [] };
  const sa = (data.clients || []).find(c => Number(c.id) === Number(subId));
  if (!sa) return;
  const eligible = (data.clients || []).filter(c => Number(c.id) !== Number(subId) && !c.is_sub_agent);
  const currentSet = new Set((sa.assigned_client_ids || []).map(Number));
  const listHtml = eligible.length
    ? eligible.map(c => {
        const checked = currentSet.has(Number(c.id));
        const otherSub = (!checked && c.sub_agent_id && Number(c.sub_agent_id) !== Number(subId));
        return `<label style="display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:7px;border:1px solid #e2e8f0;background:#ffffff;cursor:pointer;font-size:12.5px;">
          <input type="checkbox" class="zy-sa-member-chk" value="${c.id}" ${checked ? 'checked' : ''}>
          <span style="font-weight:700;color:#0f172a;flex:1;">${zyEsc(c.username)}</span>
          ${otherSub ? '<span style="font-size:10.5px;color:#d97706;">(re-assign)</span>' : ''}
        </label>`;
      }).join('')
    : '<div style="color:#64748b;font-size:12.5px;padding:10px;">No other clients available to assign.</div>';
  zyModal(`Assign Team — ${zyEsc(sa.username)}`, `
    <div style="font-size:12px;color:#475569;margin-bottom:8px;">Tick clients whose payment records and live profit split <strong>${zyEsc(sa.username)}</strong> can track (stealth — clients won&apos;t know).</div>
    <div style="display:flex;flex-direction:column;gap:6px;max-height:300px;overflow-y:auto;">${listHtml}</div>
  `, `<button class="zy-btn-grey" onclick="zyOpenSubAgentManagerModal()">Back</button>
      <button class="zy-btn-blue" onclick="zySaveSubAgentTeam(${subId})">Save Team</button>`);
};

window.zySaveSubAgentTeam = async function(subId) {
  const ids = Array.from(document.querySelectorAll('.zy-sa-member-chk:checked')).map(el => Number(el.value));
  const res = await apiFetch(`/api/agent/sub-agents/${subId}/config`, {
    method: 'POST',
    body: JSON.stringify({ is_sub_agent: true, assigned_client_ids: ids })
  });
  if (res && res.success) {
    toast(`Team saved (${res.assigned_count} member(s)).`, 'success');
    await zyOpenSubAgentManagerModal();
  } else {
    toast(res?.error || 'Failed to save team.', 'error');
  }
};

window.zyPaySubAgentModal = function(subId) {
  const data = window._zySubAgentsData || { clients: [] };
  const sa = (data.clients || []).find(c => Number(c.id) === Number(subId));
  if (!sa) return;
  const targAmt = Number(sa.targetable_team_pkr || 0);
  const targCnt = Number(sa.targetable_count || 0);
  const suggested = sa.pending_pkr > 0 ? zyFmtMoney(sa.pending_pkr, 2) : '';
  zyModal(`Pay Commission — ${zyEsc(sa.username)}`, `
    <div style="font-size:12.5px;color:#475569;margin-bottom:10px;line-height:1.5;">
      Earned: <strong>Rs. ${zyFmtMoney(sa.earned_pkr, 2)}</strong> · Paid: <strong>Rs. ${zyFmtMoney(sa.paid_pkr, 2)}</strong> · Pending: <strong style="color:#d97706;">Rs. ${zyFmtMoney(sa.pending_pkr, 2)}</strong><br>
      Targetable Team: <strong style="color:#047857;">Rs. ${zyFmtMoney(targAmt, 2)} (${targCnt})</strong> · Hold: <strong style="color:#92400e;">Rs. ${zyFmtMoney(sa.hold_team_pkr || 0, 2)}</strong>
    </div>
    <label class="zy-lbl">Amount (PKR)</label>
    <input class="zy-input" type="number" step="0.01" min="0.01" id="zy-sa-pay-amt" value="${suggested}" placeholder="e.g. 5000">
    ${targCnt > 0 ? `<label style="display:flex;align-items:center;gap:8px;margin-top:10px;padding:8px 10px;border-radius:8px;border:1px solid #a7f3d0;background:#ecfdf5;font-size:12px;color:#065f46;font-weight:700;cursor:pointer;">
      <input type="checkbox" id="zy-sa-settle-team" onchange="zyToggleSubAgentSettleAmt(${subId}, this.checked)">
      <span>Settle targetable team members as Paid automatically (+Rs. ${zyFmtMoney(targAmt, 2)})</span>
    </label>` : ''}
    <label class="zy-lbl" style="margin-top:8px;">Method</label>
    <input class="zy-input" id="zy-sa-pay-method" value="Bank / JazzCash / Easypaisa" placeholder="Transfer method">
    <label class="zy-lbl" style="margin-top:8px;">Note (optional)</label>
    <input class="zy-input" id="zy-sa-pay-note" placeholder="Weekly commission payout">
  `, `<button class="zy-btn-grey" onclick="zyOpenSubAgentManagerModal()">Back</button>
      <button class="zy-btn-blue" onclick="zySubmitSubAgentPay(${subId})">Record Payment</button>`);
};

window.zyToggleSubAgentSettleAmt = function(subId, checked) {
  const data = window._zySubAgentsData || { clients: [] };
  const sa = (data.clients || []).find(c => Number(c.id) === Number(subId));
  const inp = document.getElementById('zy-sa-pay-amt');
  if (!sa || !inp) return;
  const base = Number(sa.pending_pkr || 0);
  const targ = Number(sa.targetable_team_pkr || 0);
  inp.value = zyFmtMoney(checked ? (base + targ) : base, 2);
};

window.zySubmitSubAgentPay = async function(subId) {
  const amt = parseFloat(document.getElementById('zy-sa-pay-amt')?.value || '0');
  if (!amt || amt <= 0) { toast('Enter a valid PKR amount.', 'error'); return; }
  const method = (document.getElementById('zy-sa-pay-method')?.value || '').trim();
  const note = (document.getElementById('zy-sa-pay-note')?.value || '').trim();
  const settleTeam = Boolean(document.getElementById('zy-sa-settle-team')?.checked);
  const res = await apiFetch(`/api/agent/sub-agents/${subId}/pay`, {
    method: 'POST',
    body: JSON.stringify({
      amount_pkr: amt,
      method,
      note,
      settle_targetable_team: settleTeam,
      idempotency_key: `sap-${subId}-${Date.now()}`
    })
  });
  if (res && res.success) {
    const cnt = Array.isArray(res.settled_member_payout_ids) ? res.settled_member_payout_ids.length : 0;
    toast(`Recorded Rs. ${zyFmtMoney(amt, 2)} payout${cnt ? ` (${cnt} member(s) marked Paid)` : ''}.`, 'success');
    await zyOpenSubAgentManagerModal();
  } else {
    toast(res?.error || 'Could not record payment.', 'error');
  }
};

window.zyOpenClientLiveAccessManager = function() {
  if (!window.ZY_LIVE_ACCESS_CLIENTS_ENABLED) {
    toast('Client Live Access is disabled by the Owner.', 'info');
    return;
  }
  window._zyLaModalSearch = '';
  zyModal('Client Live Access Permissions', `
    <div style="font-size:12.5px;color:#475569;margin-bottom:10px;padding:9px 12px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;">
      <i class="fas fa-tower-broadcast" style="color:#059669;margin-right:6px;"></i>
      Clients enabled below see <strong>Live Access</strong> in their Sidebar and Dashboard. Disabled Clients see zero trace of Live Access anywhere.
    </div>
    <input type="search" class="zy-input" placeholder="Search clients by username or name…" oninput="window._zyLaModalSearch=this.value;zyRenderClientLiveAccessModalList()" style="margin-bottom:10px;">
    <div id="zy-la-modal-list" style="max-height:360px;overflow-y:auto;"></div>
  `, `<button class="zy-btn-grey" onclick="closeModal()">Close</button>`);
  window.zyRenderClientLiveAccessModalList();
};

window.zyRenderClientLiveAccessModalList = function() {
  const host = document.getElementById('zy-la-modal-list');
  if (!host) return;
  const q = String(window._zyLaModalSearch || '').trim().toLowerCase();
  const list = (Array.isArray(ZY_CLIENTS) ? ZY_CLIENTS : [])
    .filter(cl => !q || String(cl.username || '').toLowerCase().includes(q) || String(cl.full_name || '').toLowerCase().includes(q))
    .sort((a, b) => String(a.username || '').localeCompare(String(b.username || ''), undefined, { sensitivity: 'base' }));
  if (!list.length) {
    host.innerHTML = `<div class="zy-empty" style="padding:24px;">No clients found.</div>`;
    return;
  }
  host.innerHTML = `<div class="zy-access-list">${list.map(cl => {
    const on = Boolean(cl.live_access);
    return `
      <div class="zy-access-row">
        <div>
          <div style="font-weight:700;font-size:13px;">${zyEsc(cl.username || '—')} <span style="font-weight:400;color:#64748b;font-size:12px;">${cl.full_name ? `· ${zyEsc(cl.full_name)}` : ''}</span></div>
          <div style="font-size:11.5px;color:#64748b;">Status: ${zyEsc(cl.status || 'active')}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge ${on ? 'badge-green' : ''}" style="${on ? '' : 'background:#f1f5f9;color:#64748b;'}">${on ? 'Visible' : 'Hidden'}</span>
          <button type="button" class="${on ? 'zy-btn-grey' : 'zy-btn-blue'}" onclick="zyAgentToggleClientLiveAccess(${Number(cl.id)}, ${on ? 'false' : 'true'})">
            <i class="fas fa-${on ? 'eye-slash' : 'check'}" style="margin-right:4px;"></i>${on ? 'Disable' : 'Enable'}
          </button>
        </div>
      </div>`;
  }).join('')}</div>`;
};

window.zyViewClientDetails = function(id) {
  const u = ZY_CLIENTS.find(x => String(x.id) === String(id));
  if (!u) return;
  const fx = Number(window._zyAgentFxRate || 280);
  const balPkr = u.balance_pkr != null ? Number(u.balance_pkr) : (Number(u.balance || 0) * fx);
  const line = (k, v) => `<div style="font-weight:700;font-size:11.5px;color:#64748b;margin-top:8px;text-transform:uppercase;letter-spacing:0.3px;">${k}</div><div style="font-size:13px;color:var(--sp-text-primary,#0f172a);margin-bottom:4px;font-weight:500;">${zyEsc(String(v ?? '—'))}</div>`;
  const passBlock = `<div>
    <div style="font-weight:700;font-size:11.5px;color:#64748b;margin-top:8px;text-transform:uppercase;letter-spacing:0.3px;">Current Password</div>
    <div style="margin-bottom:4px;">${zyBuildClientPassCellHtml(u)}</div>
  </div>`;
  zyModal(`Client Details — ${zyEsc(u.username)}`,
    `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">` +
    `<div>${line('Username', u.username)}</div>` +
    `<div>${line('Group Chat ID (6–8 Digits)', u.chat_id || 'Auto-assigned')}</div>` +
    passBlock +
    `<div>${line('Full Name', u.full_name)}</div>` +
    `<div>${line('Email', u.email)}</div>` +
    `<div>${line('Contact No.', u.phone || u.contact_no)}</div>` +
    `<div>${line('Skype ID', u.skype_id)}</div>` +
    `<div>${line('Balance (PKR)', `Rs. ${balPkr.toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR (≈ $${zyFmtMoney(Number(u.balance || 0), 2)})`)}</div>` +
    `<div>${line('Bank Name', u.bank_name || '—')}</div>` +
    `<div>${line('Account / IBAN', u.iban || u.account_number || '—')}</div>` +
    `<div>${line('PKR Wallet (JazzCash / Easypaisa)', u.wallet || '—')}</div>` +
    `<div>${line('Status', u.status || 'active')}</div>` +
    `<div>${line('Assigned Numbers', u.numbers_assigned || 0)}</div>` +
    `<div>${line('Monthly Route (CDR 2)', (window.ZY_WHITENOISE_ACCESS && (u.effective_whitenoise_access !== undefined ? u.effective_whitenoise_access : u.whitenoise_access))
      ? 'Enabled (CDR 2 · Monthly 30/5 {W})'
      : (u.whitenoise_access && !window.ZY_WHITENOISE_ACCESS ? 'Paused (Owner Disabled Agent Access · Saved)' : 'Disabled'))}</div>` +
    `<div>${line('Live Access', (window.ZY_LIVE_ACCESS_CLIENTS_ENABLED && (u.effective_live_access !== undefined ? u.effective_live_access : u.live_access))
      ? 'Enabled (Sidebar & Dashboard Live Stream)'
      : (u.live_access && !window.ZY_LIVE_ACCESS_CLIENTS_ENABLED ? 'Paused (Owner Disabled Client Live Access · Saved)' : 'Disabled'))}</div>` +
    `</div>`,
    `<button class="zy-btn-grey" onclick="closeModal()">Close</button>`);
};

/* ═══ SMS CDR REPORTS (Unified V5 — supports Group By presets) ═══ */
async function pgDetailedSms(defaultGroup = null) { zyCdrPage(defaultGroup); }

async function zyCdrPage(defaultGroup = null) {
  const c = document.getElementById('page-content');
  zyCrumb(['Show Report']);

  const defaultFrom = typeof zyDefaultFromDateTime === 'function' ? zyDefaultFromDateTime() : `${(typeof zyToday === 'function' ? zyToday() : new Date().toISOString().slice(0, 10))} 00:00:00`;
  const defaultTo = typeof zyDefaultToDateTime === 'function' ? zyDefaultToDateTime() : `${(typeof zyToday === 'function' ? zyToday() : new Date().toISOString().slice(0, 10))} 23:59:59`;

  const groupChips = [
    { id: 'hour', label: 'Hour', val: 'hour' },
    { id: 'date', label: 'Date', val: 'date' },
    { id: 'month', label: 'Month', val: 'month' },
    { id: 'range', label: 'Range', val: 'range' },
    { id: 'sub_agent', label: 'Sub-Client', val: 'sub_agent' },
    { id: 'client', label: 'Client', val: 'client' },
    { id: 'number', label: 'Number', val: 'number' },
    { id: 'cli', label: 'CLI', val: 'cli' }
  ];

  const chipsHtml = groupChips.map(g => {
    const isDefault = typeof defaultGroup === 'string' && defaultGroup === g.val;
    return `
      <label class="zy-chip-pill${isDefault ? ' active' : ''}" for="grp-ag-${g.id}">
        <input type="checkbox" id="grp-ag-${g.id}" class="grp-chk" value="${g.val}" ${isDefault ? 'checked' : ''} onchange="this.closest('.zy-chip-pill').classList.toggle('active', this.checked)">
        ${g.label}
      </label>
    `;
  }).join('');

  c.innerHTML = `
    <div class="zy-intro" style="font-size:13px;color:var(--sp-text-secondary,#475569);margin-bottom:14px;line-height:1.5;">Here you can view all call detail records, agent traffic, and export reports.</div>

    <!-- Unified Compact Filter Card -->
    <div class="zy-filter-grid" data-cdr-compact="1">
      <div class="zy-filter-grid-fields">
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="rp-from">From</label>
          <input type="text" id="rp-from" class="zy-filter-input" value="${defaultFrom}" placeholder="YYYY-MM-DD HH:mm:ss" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)" style="cursor:pointer;">
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="rp-to">To</label>
          <input type="text" id="rp-to" class="zy-filter-input" value="${defaultTo}" placeholder="YYYY-MM-DD HH:mm:ss" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)" style="cursor:pointer;">
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="rp-range">Range</label>
          <select id="rp-range" class="zy-filter-input">
            <option value="">All</option>
          </select>
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="rp-client">Client</label>
          <select id="rp-client" class="zy-filter-input">
            <option value="">All</option>
          </select>
        </div>
      </div>

      <!-- Inline Group By Strip -->
      <div class="zy-groupby-card">
        <div class="zy-groupby-title">
          <i class="fas fa-layer-group" style="font-size:11px;color:var(--sp-text-muted,#64748b);"></i>
          Group By :
        </div>
        <div class="zy-groupby-chips">
          ${chipsHtml}
        </div>
        <div class="zy-groupby-search-wrap">
          <input type="text" id="rp-search" class="zy-groupby-search-input"
            placeholder="Search Date, Range, Number, CLI, SMS, Client, Payout..."
            autocomplete="off"
            oninput="zyHandleCdrSearchInput(this, 'rp-search-clear', () => zyCdrLoad(1))"
            onkeydown="if(event.key==='Enter'){event.preventDefault();if(window._zyCdrSearchTimer){clearTimeout(window._zyCdrSearchTimer);}zyCdrLoad(1);}">
          <button type="button" id="rp-search-clear" class="zy-groupby-search-clear" title="Clear search" aria-label="Clear search" style="display:none;" onclick="zyClearCdrSearch('rp-search', 'rp-search-clear', () => zyCdrLoad(1))">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>

      <!-- Unified Action + Toolbar Row -->
      <div class="zy-table-toolbar zy-cdr-control-bar">
        <div class="zy-cdr-actions-left">
          <button type="button" class="zy-btn-blue-solid" id="btn-show-report" onclick="zyCdrLoad(1)">
            <i class="fas fa-chart-column"></i> Show Report
          </button>
        </div>
        <div class="zy-toolbar-right">
          <button type="button" class="zy-btn-pill zy-cols-btn" onclick="zyToggleColumnsModal('dt-cdr', this)"><i class="fas fa-columns"></i> Columns</button>
          <div class="zy-toolbar-select-wrap">
            <label class="zy-toolbar-label" for="rp-limit">Show Records</label>
            <select id="rp-limit" class="zy-toolbar-select" onchange="zyCdrLoad(1)">
              <option value="20" selected>20</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="500">500</option>
              <option value="1000">1000</option>
              <option value="5000">5000</option>
              <option value="10000">10000</option>
              <option value="15000">15000</option>
              <option value="all">All</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Results Table: seamless unified report body inside the single card -->
      <div class="zy-panel-body" id="rp-body" style="padding:0;margin-top:12px;">
        <div class="zy-loading" style="padding:40px;text-align:center;color:var(--sp-text-muted,#64748b);">Loading CDR records…</div>
      </div>
    </div>
    ${typeof zyRenderFab === 'function' ? zyRenderFab('Add Numbers in one tap', 'zyActionAllocate()') : ''}`;

  const ranges = zyList(await apiFetch('/api/numbers/sms-ranges?workspace=main'));
  ZY_RANGES = ranges;
  const rEl = document.getElementById('rp-range');
  if (rEl) {
    rEl.innerHTML = `<option value="">All</option>` +
      ranges.map(r => `<option value="${r.id}">${zyEsc(r.range_name || r.name || r.country || '')}${r.prefix ? ` (${zyEsc(r.prefix)})` : ''}</option>`).join('');
  }
  await zyFillClients('rp-client', 'All');
  // Auto-run first report
  zyCdrLoad(1);
}

window.zyAgentExportReport = function() {
  const val = id => (document.getElementById(id) || {}).value || '';
  const checkedBoxes = Array.from(document.querySelectorAll('.grp-chk:checked')).map(cb => cb.value);
  const st = window._agentCdrSort;
  zyExportCdrStream({
    agent_id: typeof AGENT_ID !== 'undefined' ? AGENT_ID : '',
    workspace: 'main',
    date_from: val('rp-from'),
    date_to: val('rp-to'),
    range: val('rp-range'),
    client_id: val('rp-client'),
    search: val('rp-search').trim(),
    status: val('rp-status') !== 'All' ? val('rp-status') : '',
    group_by: checkedBoxes.join(','),
    sort_by: st && st.sortKey ? st.sortKey : '',
    sort_dir: st ? (st.dir === 1 ? 'asc' : 'desc') : ''
  });
};

async function zyCdrLoad(page = 1) {
  const targetPage = typeof page === 'number' ? page : 1;

  const body = document.getElementById('rp-body');
  if (!body) return;

  // Cancel prior in-flight request if user quickly clicks page/filters
  if (window._agentCdrAbortController) {
    try { window._agentCdrAbortController.abort(); } catch (_) {}
  }
  window._agentCdrAbortController = new AbortController();
  const reqSignal = window._agentCdrAbortController.signal;

  body.innerHTML = `<div class="zy-loading" style="padding:40px;text-align:center;color:#64748b;">
    <div style="display:inline-block;margin-bottom:8px;"><i class="fas fa-spinner fa-spin fa-2x" style="color:#0ea5e9;"></i></div>
    <div>Loading CDR records…</div>
  </div>`;

  const val = id => (document.getElementById(id) || {}).value || '';
  const from = val('rp-from'), to = val('rp-to');
  const rangeId = val('rp-range'), clientId = val('rp-client');
  const search = val('rp-search').trim();
  const status = val('rp-status');

  const checkedBoxes = Array.from(document.querySelectorAll('.grp-chk:checked')).map(cb => cb.value);
  const groupSig = checkedBoxes.join(',');
  const defaultCol = checkedBoxes.length ? checkedBoxes.length : 0;
  const defaultSortKey = checkedBoxes.length ? 'sms_count' : 'date';
  if (!window._agentCdrSort || window._agentCdrSort.groupSig !== groupSig) {
    window._agentCdrSort = { groupSig, col: defaultCol, dir: -1, sortKey: defaultSortKey };
  }
  const activeSort = window._agentCdrSort;

  const params = new URLSearchParams();
  params.append('workspace', 'main');
  if (typeof AGENT_ID !== 'undefined' && AGENT_ID) params.append('agent_id', AGENT_ID);
  if (from) params.append('date_from', from);
  if (to) params.append('date_to', to);
  if (rangeId) params.append('range', rangeId);
  if (clientId) params.append('client_id', clientId);
  if (search) params.append('search', search);
  if (status && status !== 'All') params.append('status', status);
  if (checkedBoxes.length) params.append('group_by', checkedBoxes.join(','));
  if (activeSort.sortKey) {
    params.append('sort_by', activeSort.sortKey);
    params.append('sort_dir', activeSort.dir === 1 ? 'asc' : 'desc');
  }

  const limitVal = val('rp-limit') || '20';
  params.append('limit', limitVal);
  params.append('page', String(targetPage));

  try {
    const logs = await apiFetch(`/api/sms/logs?${params.toString()}`, { signal: reqSignal });
    if (!logs) return;
    const data = (logs && logs.data) || [];
    const effectiveLimit = limitVal === 'all'
      ? Math.max(1, Number(logs.limit) || data.length || Number(logs.total) || 20)
      : (parseInt(limitVal, 10) || 20);

    if (logs && logs.grouped && checkedBoxes.length) {
      const keyLabels = {
        hour: 'Hour',
        date: 'Date',
        daily: 'Date',
        month: 'Month',
        range: 'Range',
        sub_agent: 'Sub-Client',
        client: 'Client',
        number: 'Number',
        cli: 'CLI'
      };
      const cols = [
        ...checkedBoxes.map(k => keyLabels[k] || k),
        'Total SMS',
        'Curr.',
        'My Payout',
        'Client Payout',
        'My Profit'
      ];
      const renderGroupedClientCell = (g) => {
        const raw = String(g.client || '').trim();
        if (!raw) return '';
        const clean = raw.replace(/\s*\((?:Deleted\s*)?#\d+\)/gi, '').replace(/\s*\(Deleted\)/gi, '').trim();
        if (g.client_is_deleted || /\(Deleted/i.test(raw)) {
          return { v: clean, h: `${zyEsc(clean)} <span class="badge" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:10px;margin-left:4px;">Deleted</span>` };
        }
        return { v: clean, h: zyEsc(clean) };
      };
      const rows = data.map(g => [
        ...checkedBoxes.map(k => {
          if (k === 'client') return renderGroupedClientCell(g);
          if (k === 'sub_agent') {
            const name = String(g.sub_agent || 'Direct / No Sub-Client').trim();
            if (g.sub_agent_id) {
              return { v: name, h: `${zyEsc(name)} <span class="badge" style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;font-size:10px;margin-left:4px;">Sub-Client</span>` };
            }
            return { v: name, h: `<span style="color:var(--sp-text-muted,#64748b);font-size:12px;">${zyEsc(name)}</span>` };
          }
          if (k === 'agent') return g[k] ? zyEsc(g[k]) : '';
          return g[k] ? zyEsc(g[k]) : '—';
        }),
        g.sms_count || 0,
        g.currency || '$',
        zyFmtMoney(Number(g.payout || 0), 4),
        zyFmtMoney(Number(g.client_payout || 0), 4),
        zyFmtMoney(Number(g.profit != null ? g.profit : ((g.payout || 0) - (g.client_payout || 0))), 4)
      ]);

      const sumTotals = typeof zyBuildCdrTotalRow === 'function' ? zyBuildCdrTotalRow(data, true, { summary: logs.summary }) : null;
      const totalGroups = logs.total != null ? logs.total : (sumTotals ? sumTotals.count : data.length);
      const totalSms = sumTotals ? sumTotals.totalSms : (logs.summary && logs.summary.total_sms != null ? logs.summary.total_sms : data.reduce((sum, g) => sum + (g.sms_count || 0), 0));
      const totalPayout = sumTotals ? sumTotals.totalPayout : (logs.summary && logs.summary.payout != null ? logs.summary.payout : data.reduce((sum, g) => sum + (parseFloat(g.payout) || 0), 0));
      const totalClientPayout = sumTotals ? sumTotals.totalClientPayout : (logs.summary && logs.summary.client_payout != null ? logs.summary.client_payout : data.reduce((sum, g) => sum + (parseFloat(g.client_payout) || 0), 0));
      const totalProfit = sumTotals ? sumTotals.totalProfit : (logs.summary && logs.summary.profit != null ? logs.summary.profit : Math.max(0, totalPayout - totalClientPayout));

      const normGrpKey = (k) => (k === 'daily' || k === 'day') ? 'date' : (k === 'service' ? 'cli' : k);
      const sortKeys = [...checkedBoxes.map(normGrpKey), 'sms_count', 'currency', 'my_payout', 'client_payout', 'profit'];

      body.innerHTML = zyDT2('dt-cdr', {
        cols,
        rows,
        sortKeys,
        sort: activeSort.col,
        dir: activeSort.dir,
        perPage: effectiveLimit,
        serverMode: true,
        totalRecords: logs.total != null ? logs.total : data.length,
        totalPages: logs.total_pages || 1,
        page: logs.page || targetPage,
        onPageChange: (p) => zyCdrLoad(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._agentCdrSort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'sms_count' };
          zyCdrLoad(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('rp-limit');
          if (sel) sel.value = String(s);
          zyCdrLoad(1);
        },
        searchPlaceholder: 'Number, CLI, message, range',
        footRow: `<td><b>Total Groups: ${Number(totalGroups).toLocaleString()}</b></td>` +
                 '<td></td>'.repeat(Math.max(0, checkedBoxes.length - 1)) +
                 `<td><b>${totalSms.toLocaleString()}</b></td>` +
                 `<td><b>$</b></td>` +
                 `<td><b>${zyFmtMoney(totalPayout, 4)}</b></td>` +
                 `<td><b>${zyFmtMoney(totalClientPayout, 4)}</b></td>` +
                 `<td><b>${zyFmtMoney(totalProfit, 4)}</b></td>`
      });
      zy2Render('dt-cdr');
    } else {
      const cleanOrg = (v) => {
        const s = String(v || '').trim();
        if (!s) return '';
        return ['—', '-', 'direct', 'general', 'unallocated', 'unassigned', 'test panel', 'unknown', 'none', 'null'].includes(s.toLowerCase()) ? '' : s;
      };
      const cols = ['Date', 'Range', 'Number', 'CLI', 'SMS', 'Client', 'Curr.', 'My Payout', 'Client Payout', 'My Profit'];
      const rows = data.map(s => {
        const dtCell = typeof zyFormatDateTimeStacked === 'function'
          ? zyFormatDateTimeStacked(s.timestamp || s.date)
          : { v: (s.timestamp || s.date || '').replace('T', ' ').slice(0, 19), h: (s.timestamp || s.date || '').replace('T', ' ').slice(0, 19) };
        const myP = parseFloat(s.agent_payout != null ? s.agent_payout : (s.agent_rate != null ? s.agent_rate : (s.my_payout || 0))) || 0;
        const clP = parseFloat(s.client_payout != null ? s.client_payout : (s.client_rate || 0)) || 0;
        const prof = parseFloat(s.agent_amount != null ? s.agent_amount : Math.max(0, myP - clP)) || 0;
        const fullCli = String(s.cli || s.app || s.sender || '—').trim() || '—';
        const smsCellHtml = typeof zyRenderSmsCell === 'function' ? zyRenderSmsCell(s.message || '') : `<div class="zy-sms-cell">${zyEsc(s.message || '')}</div>`;
        const clNameRaw = cleanOrg(s.client || s.client_username || s.client_name || s.user);
        const clName = clNameRaw.replace(/\s*\((?:Deleted\s*)?#\d+\)/gi, '').replace(/\s*\(Deleted\)/gi, '').trim();
        const clDisplay = clName;
        const clHtml = clName
          ? (s.client_is_deleted
            ? `${zyEsc(clName)} <span class="badge" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:10px;margin-left:4px;">Deleted</span>`
            : zyEsc(clName))
          : '';
        const numStr = String(s.number || '').trim();

        return [
          dtCell,
          zyEsc(s.range_name || s.range_label || s.range || (s.country || '—')),
          { v: numStr, h: numStr ? `<span class="monospace" style="font-weight:600;">${zyEsc(numStr)}</span>` : '—' },
          { v: fullCli, h: `<span class="monospace">${zyEsc(fullCli)}</span>` },
          { v: s.message || '', h: smsCellHtml },
          { v: clDisplay, h: clHtml },
          zyEsc(s.currency || '$'),
          zyFmtMoney(Number(myP), 4),
          zyFmtMoney(Number(clP), 4),
          zyFmtMoney(Number(prof), 4)
        ];
      });

      const sum = logs.summary || {};
      const totalSms = (sum.total_sms != null) ? sum.total_sms : (logs.total != null ? logs.total : rows.length);
      const totalPayout = (sum.payout != null) ? sum.payout : (data.reduce((acc, s) => acc + (parseFloat(s.agent_payout != null ? s.agent_payout : (s.agent_rate != null ? s.agent_rate : (s.my_payout || 0))) || 0), 0));
      const totalClientPayout = (sum.client_payout != null) ? sum.client_payout : (data.reduce((acc, s) => acc + (parseFloat(s.client_payout != null ? s.client_payout : (s.client_rate || 0)) || 0), 0));
      const totalProfit = (sum.profit != null) ? sum.profit : Math.max(0, totalPayout - totalClientPayout);

      const footRow = `<td><b>Total SMS<br>${totalSms.toLocaleString()}</b></td>` +
        '<td></td>'.repeat(6) +
        `<td><b>My Payout<br>${zyFmtMoney(Number(totalPayout), 4)}</b></td>` +
        `<td><b>Client Payout<br>${zyFmtMoney(Number(totalClientPayout), 4)}</b></td>` +
        `<td><b>My Profit<br>${zyFmtMoney(Number(totalProfit), 4)}</b></td>`;

      const sortKeys = ['date', 'range', 'number', 'cli', 'message', 'client', 'currency', 'my_payout', 'client_payout', 'profit'];

      body.innerHTML = zyDT2('dt-cdr', {
        cols,
        rows,
        sortKeys,
        sort: activeSort.col,
        dir: activeSort.dir,
        perPage: effectiveLimit,
        serverMode: true,
        totalRecords: logs.total != null ? logs.total : data.length,
        totalPages: logs.total_pages || 1,
        page: logs.page || targetPage,
        onPageChange: (p) => zyCdrLoad(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._agentCdrSort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'date' };
          zyCdrLoad(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('rp-limit');
          if (sel) sel.value = String(s);
          zyCdrLoad(1);
        },
        searchPlaceholder: 'Number, CLI, message, range',
        footRow
      });
      zy2Render('dt-cdr');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.error('Agent CDR stats load error:', err);
    body.innerHTML = '<div class="zy-empty" style="padding:40px;text-align:center;color:#ef4444;">Failed to load CDR records. Please try again.</div>';
  }
}

/* ═══ CDR 2 (MONTHLY ROUTE — EXCEL DAILY STATS · MONTHLY 30/5 {W}) ═══ */
function _zyAgentCdr2YesterdayYmd() {
  return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
}

window.zyApplyAgentCdr2Preset = function(preset) {
  const yestYmd = _zyAgentCdr2YesterdayYmd();
  const today = (typeof zyToday === 'function' ? zyToday() : new Date().toISOString().slice(0, 10));
  const f = document.getElementById('cdr2-from');
  const t = document.getElementById('cdr2-to');
  if (preset === 'yesterday') {
    if (f) f.value = `${yestYmd} 00:00:00`;
    if (t) t.value = `${yestYmd} 23:59:59`;
  } else if (preset === '7d') {
    const start7 = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
    if (f) f.value = `${start7} 00:00:00`;
    if (t) t.value = `${yestYmd} 23:59:59`;
  } else if (preset === 'month') {
    if (f) f.value = `${today.slice(0, 7)}-01 00:00:00`;
    if (t) t.value = `${yestYmd} 23:59:59`;
  }
  document.querySelectorAll('.zy-cdr2-preset-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-preset') === preset);
  });
  zyAgentCdr2Load(1);
};

async function pgCdr2() {
  const c = document.getElementById('page-content');
  if (!c) return;

  try {
    const me = await apiFetch('/api/auth/me', { silent: true });
    if (typeof window.zyRefreshWhitenoiseNav === 'function') window.zyRefreshWhitenoiseNav(me);
    if (!me || !me.whitenoise_access) {
      if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
        window.ZyWorkspace.set('main', 'dashboard');
      }
      return;
    }
  } catch (_) {
    if (!window.ZY_WHITENOISE_ACCESS) {
      if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
        window.ZyWorkspace.set('main', 'dashboard');
      }
      return;
    }
  }

  zyCrumb(['WHITENOISE CDR', 'Whitenoise Reports (CDR 2)']);

  const yestYmd = _zyAgentCdr2YesterdayYmd();
  const defaultFrom = `${yestYmd} 00:00:00`;
  const defaultTo = `${yestYmd} 23:59:59`;

  const groupChips = [
    { id: 'date', label: 'Date', val: 'date' },
    { id: 'month', label: 'Month', val: 'month' },
    { id: 'range', label: 'Range', val: 'range' },
    { id: 'client', label: 'Client', val: 'client' },
    { id: 'number', label: 'Number', val: 'number' },
    { id: 'cli', label: 'Service / CLI', val: 'cli' }
  ];

  const chipsHtml = groupChips.map(g => `
    <label class="zy-chip-pill" for="grp-ag-cdr2-${g.id}">
      <input type="checkbox" id="grp-ag-cdr2-${g.id}" class="cdr2-grp-chk" value="${g.val}" onchange="this.closest('.zy-chip-pill').classList.toggle('active', this.checked)">
      ${g.label}
    </label>`).join('');

  c.innerHTML = `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title"><i class="fas fa-tower-cell" style="color:#0d9488;"></i> Whitenoise Reports (CDR 2)</div>
        <div class="page-subtitle">Monthly (30/5) {W} · 5-day hold · Updated next day from official Excel daily stats report</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" onclick="zyOpenAgentCdr2ClientAccessModal()"><i class="fas fa-users"></i> Client Access</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="zyAgentExportCdr2Report()"><i class="fas fa-download"></i> Export CSV</button>
      </div>
    </div>

    <div id="cdr2-agent-panel-access" style="margin-bottom:12px;"></div>
    <div id="cdr2-daily-banner" style="margin-bottom:10px;"></div>

    <div class="zy-filter-grid" data-cdr-compact="1">
      <div class="zy-cdr-head-row">
        <span><i class="fas fa-sliders" style="color:#0d9488;margin-right:6px;"></i> Daily Stats Filters</span>
        <span id="cdr2-sync-status" style="font-size:12px;color:#64748b;">Defaulting to Yesterday (${zyEsc(yestYmd)}) · Monthly (30/5) {W}</span>
      </div>
      <div class="zy-filter-grid-fields">
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="cdr2-from">From</label>
          <input type="text" id="cdr2-from" class="zy-filter-input" value="${defaultFrom}" placeholder="YYYY-MM-DD HH:mm:ss" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="cdr2-to">To</label>
          <input type="text" id="cdr2-to" class="zy-filter-input" value="${defaultTo}" placeholder="YYYY-MM-DD HH:mm:ss" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="cdr2-range">Monthly Range</label>
          <select id="cdr2-range" class="zy-filter-input"><option value="">All Monthly Ranges</option></select>
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="cdr2-client">Client</label>
          <select id="cdr2-client" class="zy-filter-input"><option value="">All</option></select>
        </div>
      </div>

      <div class="zy-groupby-card">
        <div class="zy-groupby-title"><i class="fas fa-layer-group" style="font-size:11px;color:var(--sp-text-muted,#64748b);"></i> Group By :</div>
        <div class="zy-groupby-chips">${chipsHtml}</div>
        <div class="zy-groupby-search-wrap">
          <input type="text" id="cdr2-search" class="zy-groupby-search-input"
            placeholder="Search Date, Range, Number, Service, Client..."
            autocomplete="off"
            oninput="zyHandleCdrSearchInput(this, 'cdr2-search-clear', () => zyAgentCdr2Load(1))"
            onkeydown="if(event.key==='Enter'){event.preventDefault();if(window._zyCdrSearchTimer){clearTimeout(window._zyCdrSearchTimer);}zyAgentCdr2Load(1);}">
          <button type="button" id="cdr2-search-clear" class="zy-groupby-search-clear" title="Clear search" aria-label="Clear search" style="display:none;" onclick="zyClearCdrSearch('cdr2-search', 'cdr2-search-clear', () => zyAgentCdr2Load(1))">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>

      <div class="zy-table-toolbar zy-cdr-control-bar">
        <div class="zy-cdr-actions-left" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="zy-btn-blue-solid" id="btn-show-cdr2" onclick="zyAgentCdr2Load(1)"><i class="fas fa-chart-column"></i> Show Report</button>
          <button type="button" class="btn btn-outline btn-sm zy-cdr2-preset-btn active" data-preset="yesterday" onclick="zyApplyAgentCdr2Preset('yesterday')">Yesterday</button>
          <button type="button" class="btn btn-outline btn-sm zy-cdr2-preset-btn" data-preset="7d" onclick="zyApplyAgentCdr2Preset('7d')">Last 7 Days</button>
          <button type="button" class="btn btn-outline btn-sm zy-cdr2-preset-btn" data-preset="month" onclick="zyApplyAgentCdr2Preset('month')">This Month</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="zyResetAgentCdr2Filters()"><i class="fas fa-rotate-left"></i> Reset</button>
        </div>
        <div class="zy-toolbar-right">
          <button type="button" class="zy-btn-pill zy-cols-btn" onclick="zyToggleColumnsModal('dt-cdr2', this)"><i class="fas fa-columns"></i> Columns</button>
          <div class="zy-toolbar-select-wrap">
            <label class="zy-toolbar-label" for="cdr2-limit">Show Records</label>
            <select id="cdr2-limit" class="zy-toolbar-select" onchange="zyAgentCdr2Load(1)">
              <option value="20" selected>20</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="500">500</option>
              <option value="1000">1000</option>
              <option value="all">All</option>
            </select>
          </div>
        </div>
      </div>

      <div class="zy-panel-body" id="cdr2-body" style="padding:0;margin-top:12px;">
        <div class="zy-loading" style="padding:40px;text-align:center;color:#64748b;">Loading CDR 2 daily stats…</div>
      </div>
    </div>`;

  const [rangesRaw, cdr2Status, panelAccessRes] = await Promise.all([
    apiFetch('/api/numbers/sms-ranges?workspace=whitenoise').catch(() => []),
    apiFetch('/api/cdr2/status', { silent: true }).catch(() => null),
    apiFetch('/api/cdr2/panel-access', { silent: true }).catch(() => null)
  ]);
  window._zyAgentCdr2PanelCache = (panelAccessRes && panelAccessRes.panel) || { url: '', username: '', password: '' };
  window.zyRenderAgentCdr2PanelAccess(window._zyAgentCdr2PanelCache);

  const ranges = zyList(rangesRaw).filter(r => zyIsWhitenoiseObj(r));
  const rEl = document.getElementById('cdr2-range');
  if (rEl) {
    rEl.innerHTML = `<option value="">All Monthly Ranges</option>` +
      ranges.map(r => `<option value="${r.id}">${zyEsc(r.range_name || r.name || r.country || '')}${r.prefix ? ` (${zyEsc(r.prefix)})` : ''}</option>`).join('');
  }
  if (cdr2Status && typeof window.zyRenderCdr2DailyBanner === 'function') {
    window.zyRenderCdr2DailyBanner('cdr2-daily-banner', cdr2Status);
  }
  await zyFillClients('cdr2-client', 'All');
  if (cdr2Status && !cdr2Status.terms_accepted && typeof window.zyOpenCdr2TermsModal === 'function') {
    window.zyOpenCdr2TermsModal({
      viewOnly: false,
      onAccepted: () => zyAgentCdr2Load(1)
    });
  } else {
    zyAgentCdr2Load(1);
  }
}

window.zyRenderAgentCdr2PanelAccess = function(panel) {
  const host = document.getElementById('cdr2-agent-panel-access');
  if (!host) return;
  const p = panel || window._zyAgentCdr2PanelCache || { url: '', username: '', password: '' };
  host.innerHTML = `
    <div class="zy-wn-portal-bar">
      <div class="zy-wn-portal-head">
        <div class="zy-wn-portal-title">
          <i class="fas fa-key" style="color:#2563eb;"></i>
          <span>Client Panel Access</span>
          <span class="zy-wn-portal-badge">Visible to Allowed Whitenoise Clients</span>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-save-agent-cdr2-pa" onclick="window.zySaveAgentCdr2PanelAccess()">
          <i class="fas fa-save"></i> Save Details
        </button>
      </div>
      <div class="zy-wn-portal-grid">
        <div class="zy-wn-portal-field">
          <label class="zy-wn-portal-lbl" for="cdr2-pa-url">Panel Link</label>
          <div class="zy-wn-portal-val-row">
            <input type="url" id="cdr2-pa-url" class="zy-cdr2-pa-input" autocomplete="off" placeholder="https://panel.example.com" value="${zyEsc(p.url || '')}">
            <button type="button" class="zy-wn-copy-btn" onclick="window.zyCopyTextSafe((document.getElementById('cdr2-pa-url')?.value || '').trim(), 'Panel link')" title="Copy Panel Link">
              <i class="far fa-copy"></i> Copy
            </button>
          </div>
        </div>
        <div class="zy-wn-portal-field">
          <label class="zy-wn-portal-lbl" for="cdr2-pa-user">Username</label>
          <div class="zy-wn-portal-val-row">
            <input type="text" id="cdr2-pa-user" class="zy-cdr2-pa-input" autocomplete="off" placeholder="Enter client username" value="${zyEsc(p.username || '')}">
            <button type="button" class="zy-wn-copy-btn" onclick="window.zyCopyTextSafe((document.getElementById('cdr2-pa-user')?.value || '').trim(), 'Username')" title="Copy Username">
              <i class="far fa-copy"></i> Copy
            </button>
          </div>
        </div>
        <div class="zy-wn-portal-field">
          <label class="zy-wn-portal-lbl" for="cdr2-pa-pass">Password</label>
          <div class="zy-wn-portal-val-row">
            <input type="text" id="cdr2-pa-pass" class="zy-cdr2-pa-input" autocomplete="off" placeholder="Enter client password" value="${zyEsc(p.password || '')}">
            <button type="button" class="zy-wn-copy-btn is-accent" onclick="window.zyCopyTextSafe(document.getElementById('cdr2-pa-pass')?.value || '', 'Password')" title="Copy Password">
              <i class="far fa-copy"></i> Copy
            </button>
          </div>
        </div>
      </div>
    </div>`;
};

window._zyAgentCdr2Clients = [];
window.zyOpenAgentCdr2ClientAccessModal = async function() {
  zyModal('Client Whitenoise Access', `<div id="zy-cdr2-client-access-list" style="padding:24px;text-align:center;color:#64748b;"><i class="fas fa-spinner fa-spin"></i> Loading clients…</div>`,
    `<button type="button" class="zy-btn-grey" onclick="closeModal()">Close</button>`);
  await window.zyRefreshAgentCdr2ClientAccessModal();
};
window.zyRefreshAgentCdr2ClientAccessModal = async function() {
  const host = document.getElementById('zy-cdr2-client-access-list');
  if (!host) return;
  try {
    const res = await apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=500`, { silent: true });
    const list = zyList(res).slice().sort((a, b) => String(a.username || '').localeCompare(String(b.username || ''), undefined, { sensitivity: 'base' }));
    window._zyAgentCdr2Clients = list;
    if (!list.length) {
      host.innerHTML = `<div class="zy-empty" style="padding:24px;">No clients found.</div>`;
      return;
    }
    host.style.textAlign = 'left';
    host.style.padding = '0';
    host.innerHTML = `
      <div style="font-size:12px;color:var(--text-muted,#64748b);margin-bottom:10px;padding:9px 12px;background:var(--bg-hover,#f8fafc);border-radius:8px;">
        <i class="fas fa-circle-info" style="color:#2563eb;margin-right:6px;"></i>
        Choose which of your Clients see <strong>Whitenoise Reports</strong> in their sidebar. Disabled clients have Whitenoise completely hidden.
      </div>
      <div class="zy-access-list" style="max-height:380px;overflow-y:auto;">
        ${list.map(cl => {
          const on = Boolean(cl.whitenoise_access);
          return `
            <div class="zy-access-row">
              <div>
                <div style="font-weight:700;font-size:13px;">${zyEsc(cl.username || '—')} <span style="font-weight:400;color:var(--text-muted,#64748b);font-size:12px;">${cl.full_name ? `· ${zyEsc(cl.full_name)}` : ''}</span></div>
                <div style="font-size:11.5px;color:var(--text-muted,#64748b);">Status: ${zyEsc(cl.status || 'active')}</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="badge ${on ? 'badge-green' : ''}" style="${on ? '' : 'background:var(--bg-hover,#f1f5f9);color:#64748b;'}">${on ? 'Visible' : 'Hidden'}</span>
                <button type="button" class="${on ? 'zy-btn-grey' : 'zy-btn-blue'}" onclick="zyAgentToggleClientWhitenoise(${Number(cl.id)}, ${on ? 'false' : 'true'})">
                  <i class="fas fa-${on ? 'eye-slash' : 'check'}" style="margin-right:4px;"></i>${on ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  } catch (err) {
    host.innerHTML = `<div class="zy-empty" style="padding:20px;color:#dc2626;">Could not load clients.</div>`;
  }
};
window.zyAgentToggleClientWhitenoise = async function(clientId, enable) {
  const res = await apiFetch(`/api/clients/${clientId}`, {
    method: 'PATCH',
    body: JSON.stringify({ whitenoise_access: Boolean(enable) })
  });
  if (res && (res.id || res.success)) {
    toast(enable ? 'Whitenoise Reports enabled for this client.' : 'Whitenoise Reports hidden for this client.', 'success');
    await window.zyRefreshAgentCdr2ClientAccessModal();
  } else {
    toast(res?.error || 'Could not update Whitenoise access.', 'error');
  }
};

window.zySaveAgentCdr2PanelAccess = async function() {
  const url = (document.getElementById('cdr2-pa-url')?.value || '').trim();
  const username = (document.getElementById('cdr2-pa-user')?.value || '').trim();
  const password = document.getElementById('cdr2-pa-pass')?.value || '';
  const btn = document.getElementById('btn-save-agent-cdr2-pa');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…'; }
  try {
    const res = await apiFetch('/api/cdr2/panel-access', {
      method: 'PUT',
      body: JSON.stringify({ url, username, password })
    });
    if (res && res.success) {
      window._zyAgentCdr2PanelCache = res.panel || { url, username, password };
      window.zyRenderAgentCdr2PanelAccess(window._zyAgentCdr2PanelCache);
      toast('Panel access saved for all your clients', 'success');
    } else if (res && res.error) {
      toast(res.error, 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to save panel access', 'error');
  } finally {
    const b = document.getElementById('btn-save-agent-cdr2-pa');
    if (b) { b.disabled = false; b.innerHTML = '<i class="fas fa-save"></i> Save Details'; }
  }
};

window.zyResetAgentCdr2Filters = function() {
  const yestYmd = _zyAgentCdr2YesterdayYmd();
  const f = document.getElementById('cdr2-from'); if (f) f.value = `${yestYmd} 00:00:00`;
  const t = document.getElementById('cdr2-to'); if (t) t.value = `${yestYmd} 23:59:59`;
  ['cdr2-range', 'cdr2-client', 'cdr2-search'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const clr = document.getElementById('cdr2-search-clear');
  if (clr) clr.style.display = 'none';
  document.querySelectorAll('.cdr2-grp-chk').forEach(cb => {
    cb.checked = false;
    cb.closest('.zy-chip-pill')?.classList.remove('active');
  });
  document.querySelectorAll('.zy-cdr2-preset-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-preset') === 'yesterday');
  });
  zyAgentCdr2Load(1);
};

window.zyAgentExportCdr2Report = function() {
  const val = id => (document.getElementById(id) || {}).value || '';
  const checkedBoxes = Array.from(document.querySelectorAll('.cdr2-grp-chk:checked')).map(cb => cb.value);
  const st = window._agentCdr2Sort;
  const p = new URLSearchParams({ export: 'csv' });
  if (typeof AGENT_ID !== 'undefined' && AGENT_ID) p.set('agent_id', AGENT_ID);
  if (val('cdr2-from')) p.set('date_from', val('cdr2-from'));
  if (val('cdr2-to')) p.set('date_to', val('cdr2-to'));
  if (val('cdr2-range')) p.set('range', val('cdr2-range'));
  if (val('cdr2-client')) p.set('client_id', val('cdr2-client'));
  if (val('cdr2-search').trim()) p.set('search', val('cdr2-search').trim());
  if (checkedBoxes.length) p.set('group_by', checkedBoxes.join(','));
  if (st && st.sortKey) {
    p.set('sort_by', st.sortKey);
    p.set('sort_dir', st.dir === 1 ? 'asc' : 'desc');
  }
  if (typeof zyDownloadFile === 'function') zyDownloadFile(`/api/cdr2/export?${p.toString()}`, 'cdr2_monthly.csv');
};

async function zyAgentCdr2Load(page = 1) {
  const targetPage = typeof page === 'number' ? page : 1;
  const body = document.getElementById('cdr2-body');
  if (!body) return;

  if (window._agentCdr2AbortController) {
    try { window._agentCdr2AbortController.abort(); } catch (_) {}
  }
  window._agentCdr2AbortController = new AbortController();
  const reqSignal = window._agentCdr2AbortController.signal;

  const val = id => (document.getElementById(id) || {}).value || '';
  const from = val('cdr2-from'), to = val('cdr2-to');
  const rangeId = val('cdr2-range'), clientId = val('cdr2-client');
  const search = val('cdr2-search').trim();

  body.innerHTML = `<div class="zy-loading" style="padding:36px;text-align:center;color:#64748b;"><i class="fas fa-spinner fa-spin fa-lg" style="color:#2563eb;"></i><div style="margin-top:8px;">Loading CDR 2 daily stats…</div></div>`;

  const checkedBoxes = Array.from(document.querySelectorAll('.cdr2-grp-chk:checked')).map(cb => cb.value);
  const groupSig = checkedBoxes.join(',');
  const defaultCol = checkedBoxes.length ? checkedBoxes.length : 0;
  const defaultSortKey = checkedBoxes.length ? 'sms_count' : 'date';
  if (!window._agentCdr2Sort || window._agentCdr2Sort.groupSig !== groupSig) {
    window._agentCdr2Sort = { groupSig, col: defaultCol, dir: -1, sortKey: defaultSortKey };
  }
  const activeSort = window._agentCdr2Sort;

  const params = new URLSearchParams();
  if (typeof AGENT_ID !== 'undefined' && AGENT_ID) params.append('agent_id', AGENT_ID);
  if (from) params.append('date_from', from);
  if (to) params.append('date_to', to);
  if (rangeId) params.append('range', rangeId);
  if (clientId) params.append('client_id', clientId);
  if (search) params.append('search', search);
  if (checkedBoxes.length) params.append('group_by', checkedBoxes.join(','));
  if (activeSort.sortKey) {
    params.append('sort_by', activeSort.sortKey);
    params.append('sort_dir', activeSort.dir === 1 ? 'asc' : 'desc');
  }
  const limitVal = val('cdr2-limit') || '20';
  params.append('limit', limitVal);
  params.append('page', String(targetPage));

  try {
    const logs = await apiFetch(`/api/cdr2/logs?${params.toString()}`, { signal: reqSignal });
    if (!logs) return;
    const data = (logs && logs.data) || [];
    const effectiveLimit = limitVal === 'all'
      ? Math.max(1, Number(logs.limit) || data.length || Number(logs.total) || 20)
      : (parseInt(limitVal, 10) || 20);

    if (!data.length) {
      body.innerHTML = `
        <div style="padding:40px 24px;text-align:center;border:1px solid #e2e8f0;border-radius:8px;background:#fff;">
          <i class="fas fa-chart-column" style="font-size:26px;color:#94a3b8;margin-bottom:8px;"></i>
          <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:4px;">No Daily Stats for Selected Dates</div>
          <div style="font-size:13px;color:#64748b;">Monthly Route (CDR 2) stats update daily once the official company Excel report is synced.</div>
        </div>`;
      return;
    }

    if (logs && logs.grouped && checkedBoxes.length) {
      const keyLabels = { date: 'Date', month: 'Month', range: 'Range', client: 'Client', number: 'Number', cli: 'Service / CLI' };
      const cols = [...checkedBoxes.map(k => keyLabels[k] || k), 'SMS Count', 'Cycle', 'My Payout (USD)', 'Client Payout (USD)', 'My Profit (USD)'];
      const rows = data.map(g => [
        ...checkedBoxes.map(k => {
          if (k === 'client') {
            const raw = String(g.client || '').trim();
            if (!raw) return 'Pool';
            const clean = raw.replace(/\s*\((?:Deleted\s*)?#\d+\)/gi, '').replace(/\s*\(Deleted\)/gi, '').trim();
            if (g.client_is_deleted || /\(Deleted/i.test(raw)) {
              return { v: clean, h: `${zyEsc(clean)} <span class="badge" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:10px;margin-left:4px;">Deleted</span>` };
            }
            return { v: clean, h: zyEsc(clean) };
          }
          if (k === 'range') {
            const rVal = g[k] || '—';
            return { v: rVal, h: `<span class="zy-wn-range-name">${zyEsc(rVal)}</span>` };
          }
          if (k === 'number') {
            const nVal = g[k] || '';
            return { v: nVal || '—', h: nVal ? `<span class="monospace zy-wn-number">${zyEsc(nVal)}</span>` : '—' };
          }
          return g[k] ? zyEsc(g[k]) : '—';
        }),
        { v: g.sms_count || 0, h: `<span class="monospace" style="font-weight:700;">${Number(g.sms_count || 0).toLocaleString()}</span>` },
        'Monthly (30/5) {W}',
        { v: Number(g.payout || 0), h: `<span class="monospace">$${zyFmtMoney(Number(g.payout || 0), 4)}</span>` },
        { v: Number(g.client_payout || 0), h: `<span class="monospace">$${zyFmtMoney(Number(g.client_payout || 0), 4)}</span>` },
        { v: Number(g.profit || 0), h: `<span class="monospace" style="color:#059669;font-weight:700;">$${zyFmtMoney(Number(g.profit != null ? g.profit : ((g.payout || 0) - (g.client_payout || 0))), 4)}</span>` }
      ]);
      const sum = logs.summary || {};
      const totalGroups = logs.total != null ? logs.total : (sum.total_groups != null ? sum.total_groups : data.length);
      const totalSms = sum.total_sms != null ? sum.total_sms : data.reduce((s, g) => s + (g.sms_count || 0), 0);
      const totalPayout = sum.payout != null ? Number(sum.payout) : data.reduce((s, g) => s + (parseFloat(g.payout) || 0), 0);
      const totalClPayout = sum.client_payout != null ? Number(sum.client_payout) : data.reduce((s, g) => s + (parseFloat(g.client_payout) || 0), 0);
      const totalProf = sum.profit != null ? Number(sum.profit) : Math.max(0, totalPayout - totalClPayout);

      const normGrpKey = (k) => (k === 'daily' || k === 'day') ? 'date' : (k === 'service' ? 'cli' : k);
      const sortKeys = [...checkedBoxes.map(normGrpKey), 'sms_count', 'cycle', 'my_payout', 'client_payout', 'profit'];

      body.innerHTML = zyDT2('dt-cdr2', {
        cols,
        rows,
        hideToolbar: true,
        sortKeys,
        sort: activeSort.col,
        dir: activeSort.dir,
        perPage: effectiveLimit,
        serverMode: true,
        totalRecords: logs.total != null ? logs.total : data.length,
        totalPages: logs.total_pages || 1,
        page: logs.page || targetPage,
        onPageChange: (p) => zyAgentCdr2Load(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._agentCdr2Sort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'sms_count' };
          zyAgentCdr2Load(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('cdr2-limit');
          if (sel) sel.value = String(s);
          zyAgentCdr2Load(1);
        },
        footRow: `<td><b>Total Groups: ${Number(totalGroups).toLocaleString()}</b></td>` + '<td></td>'.repeat(Math.max(0, checkedBoxes.length - 1)) +
          `<td class="monospace"><b>${totalSms.toLocaleString()}</b></td><td><b>Monthly (30/5) {W}</b></td><td class="monospace"><b>$${zyFmtMoney(totalPayout, 4)}</b></td><td class="monospace"><b>$${zyFmtMoney(totalClPayout, 4)}</b></td><td class="monospace" style="color:#059669;"><b>$${zyFmtMoney(totalProf, 4)}</b></td>`
      });
      zy2Render('dt-cdr2');
    } else {
      const cols = ['Date', 'Range', 'Number', 'Service / CLI', 'Client', 'SMS Count', 'Rate (USD)', 'My Payout', 'Client Payout', 'My Profit', 'Cycle'];
      const rows = data.map(s => {
        const dStr = s.date_ymd || String(s.date || s.timestamp || '').replace('T', ' ').slice(0, 10);
        const smsCnt = Number(s.sms_count) > 0 ? Math.round(Number(s.sms_count)) : 1;
        const myP = parseFloat(s.agent_payout ?? s.agent_rate ?? s.my_payout ?? 0) || 0;
        const unitRate = Number(s.unit_agent_rate_usd != null ? s.unit_agent_rate_usd : (smsCnt > 0 ? myP / smsCnt : 0));
        const clP = parseFloat(s.client_payout ?? s.client_rate ?? 0) || 0;
        const prof = parseFloat(s.agent_amount ?? Math.max(0, myP - clP)) || 0;
        const fullCli = String(s.cli || s.service || s.app || 'General').trim() || 'General';
        const clNameRaw = String(s.client || s.client_username || s.client_name || '').trim();
        const clName = clNameRaw.replace(/\s*\((?:Deleted\s*)?#\d+\)/gi, '').replace(/\s*\(Deleted\)/gi, '').trim();
        const clDisplay = clName;
        const clCellHtml = clName
          ? (s.client_is_deleted
            ? `${zyEsc(clName)} <span class="badge" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;font-size:10px;margin-left:4px;">Deleted</span>`
            : zyEsc(clName))
          : '<span style="color:#94a3b8;">Agent Pool</span>';
        const numStr = String(s.number || '').trim();
        const clearLabel = s.clears_at ? `Clears ${String(s.clears_at).slice(0, 10)}` : 'Monthly (30/5) {W}';

        const rngLbl = s.range_name || s.range_label || s.range || s.country || '—';
        return [
          { v: dStr, h: `<span class="monospace" style="font-weight:600;">${zyEsc(dStr)}</span>` },
          { v: rngLbl, h: `<span class="zy-wn-range-name">${zyEsc(rngLbl)}</span>` },
          { v: numStr, h: numStr ? `<span class="monospace zy-wn-number">${zyEsc(numStr)}</span>` : '—' },
          { v: fullCli, h: `<span class="monospace">${zyEsc(fullCli)}</span>` },
          { v: clDisplay || 'Agent Pool', h: clCellHtml },
          { v: smsCnt, h: `<span class="monospace" style="font-weight:700;">${smsCnt.toLocaleString()}</span>` },
          { v: unitRate, h: `<span class="monospace" style="color:#64748b;">$${zyFmtMoney(unitRate, 4)}</span>` },
          { v: myP, h: `<span class="monospace">$${zyFmtMoney(myP, 4)}</span>` },
          { v: clP, h: `<span class="monospace">$${zyFmtMoney(clP, 4)}</span>` },
          { v: prof, h: `<span class="monospace" style="color:#059669;font-weight:700;">$${zyFmtMoney(prof, 4)}</span>` },
          `<span style="font-size:11.5px;color:#4338ca;font-weight:600;">${zyEsc(clearLabel)}</span>`
        ];
      });
      const sum = logs.summary || {};
      const totalSms = sum.total_sms != null ? sum.total_sms : data.reduce((a, s) => a + (Number(s.sms_count) || 1), 0);
      const totalPayout = sum.payout != null ? Number(sum.payout) : data.reduce((a, s) => a + (parseFloat(s.agent_payout || s.agent_rate || 0) || 0), 0);
      const totalClPayout = sum.client_payout != null ? Number(sum.client_payout) : data.reduce((a, s) => a + (parseFloat(s.client_payout || s.client_rate || 0) || 0), 0);
      const totalProf = sum.profit != null ? Number(sum.profit) : Math.max(0, totalPayout - totalClPayout);

      const sortKeys = ['date', 'range', 'number', 'cli', 'client', 'sms_count', 'unit_rate', 'my_payout', 'client_payout', 'profit', 'cycle'];

      body.innerHTML = zyDT2('dt-cdr2', {
        cols, rows, hideToolbar: true, sortKeys, sort: activeSort.col, dir: activeSort.dir, perPage: effectiveLimit, serverMode: true,
        totalRecords: logs.total != null ? logs.total : data.length,
        totalPages: logs.total_pages || 1,
        page: logs.page || targetPage,
        onPageChange: (p) => zyAgentCdr2Load(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._agentCdr2Sort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'date' };
          zyAgentCdr2Load(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('cdr2-limit');
          if (sel) sel.value = String(s);
          zyAgentCdr2Load(1);
        },
        footRow: `<td><b>Rows: ${Number(logs.total || data.length).toLocaleString()}</b></td>` + '<td></td>'.repeat(4) +
          `<td class="monospace"><b>${totalSms.toLocaleString()}</b></td><td></td>` +
          `<td class="monospace"><b>$${zyFmtMoney(totalPayout, 4)}</b></td>` +
          `<td class="monospace"><b>$${zyFmtMoney(totalClPayout, 4)}</b></td>` +
          `<td class="monospace" style="color:#059669;"><b>$${zyFmtMoney(totalProf, 4)}</b></td>` +
          `<td><b>Monthly (30/5) {W}</b></td>`
      });
      zy2Render('dt-cdr2');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.error('Agent CDR 2 load error:', err);
    body.innerHTML = `<div class="zy-empty" style="padding:40px;text-align:center;color:#ef4444;">${zyEsc(err.message || 'Failed to load CDR 2 records.')}</div>`;
  }
}

/* ═══ TRANSFER HISTORY & CSV EXPORT ═══════════════════════════ */
function downloadAgentNumbers() {
  try {
    const url = `/api/numbers/download?agent_id=${AGENT_ID}`;
    if (typeof zyDownloadFile === 'function') zyDownloadFile(url, 'agent_numbers.csv');
    toast('Downloading numbers CSV...', 'info');
  } catch (err) {
    console.error('Download error:', err);
    toast('Failed to download', 'error');
  }
}

function exportTransferHistory() {
  try {
    toast('Exporting transfer history...', 'info');
    const url = `/api/number-transfers/export?agent_id=${AGENT_ID}`;
    if (typeof zyDownloadFile === 'function') zyDownloadFile(url, 'transfer_history.csv');
  } catch (err) {
    console.error('Export error:', err);
    toast('Failed to export', 'error');
  }
}

async function pgAgentTransferHistory(page = 1) {
  try {
    const data = await apiFetch(`/api/number-transfers?page=${page}&limit=20&user_id=${AGENT_ID}`);
    const transfers = data?.data || [];
    const total = data?.total || 0;
    const perPage = 20;

    const content = document.getElementById('page-content');
    zyCrumb(['My Numbers', 'Transfer History']);
    content.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Transfer History</div>
          <div class="page-subtitle">All number transfers involving your account</div>
        </div>
        <div class="page-actions">
          <button class="btn btn-outline btn-sm" onclick="exportTransferHistory()">
            <i class="fas fa-download"></i> Export CSV
          </button>
        </div>
      </div>

      <div class="card">
        ${buildTable(
          ['#', 'Direction', 'From', 'To', 'Count', 'Service', 'Notes', 'Time', 'Status'],
          transfers.map(t => [
            t.id || '—',
            t.from_user_id === AGENT_ID
              ? `<span class="badge badge-red">Sent</span>`
              : `<span class="badge badge-green">Received</span>`,
            `<strong>${zyEsc(t.from_username || '—')}</strong> <span class="badge badge-${t.from_role === 'Owner' || t.from_role === 'Admin' ? 'red' : 'purple'}">${zyEsc(t.from_role || '—')}</span>`,
            `<strong>${zyEsc(t.to_username || '—')}</strong> <span class="badge badge-${t.to_role === 'Agent' ? 'cyan' : 'green'}">${zyEsc(t.to_role || '—')}</span>`,
            `<span class="badge badge-blue">${t.count || 0}</span>`,
            zyEsc(t.service || '—'),
            zyEsc(t.notes || '—'),
            fmtShort(t.timestamp),
            statusBadge(t.status)
          ])
        )}
        ${pagination(page, total, perPage, pgAgentTransferHistory)}
      </div>
    `;
  } catch (err) {
    console.error('Transfer history error:', err);
    toast('Failed to load transfer history', 'error');
  }
}

/* ═══ MY CREDIT NOTES ═══════════════════════════════════════ */
async function pgCreditNotes(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyAgtCnWorkspace = ws;
  const c = document.getElementById('page-content');
  zyCrumb([isWnWs ? 'PAYMENTS' : 'MY PROFILE', 'Credit Notes']);
  c.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title"><i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-file-invoice'}" style="color:${isWnWs ? '#0d9488' : '#2563eb'};"></i> ${isWnWs ? 'Credit Notes' : 'My Credit Notes'}</div>
        <div class="page-subtitle">${isWnWs ? 'Official Monthly {W} Whitenoise credit notes (1st–End · Paid on 8th) and print-ready settlement vouchers.' : 'Official Weekly (API) SMS credit notes. Download print-ready settlement vouchers and track maturity dates.'}</div>
      </div>
    </div>
    <div class="zy-filterbox">
      <input class="zy-fb-input" id="cn-from" value="${zyMonthStart()} 00:00:00">
      <input class="zy-fb-input" id="cn-to" value="${zyToday()} 23:59:59">
      <div class="zy-fb-btns"><button class="zy-btn-blue" onclick="pgCreditNotesLoad()">Show Report</button></div>
    </div>
    <div class="card zy-panel">
      <div class="card-header zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;">
        <span class="card-title">${isWnWs ? 'Credit Notes' : 'My Credit Notes'}</span>
      </div>
      <div class="card-body zy-panel-body" id="cn-body"><div class="zy-loading">Loading…</div></div>
    </div>`;
  pgCreditNotesLoad();
}
async function pgCreditNotesLoad() {
  const body = document.getElementById('cn-body');
  if (!body) return;
  const ws = window._zyAgtCnWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  body.innerHTML = `<div class="zy-loading">Loading…</div>`;
  const list = zyList(await apiFetch(`/api/credit-notes?workspace=${encodeURIComponent(ws)}&limit=500`))
    .filter(n => String(n.agent_id) === String(AGENT_ID) || String(n.user_id) === String(AGENT_ID))
    .filter(n => zyInRange('cn', n.created || n.date));
  const rows = list.map(n => {
    const due = new Date(String(n.date || n.created || '').slice(0, 10));
    due.setDate(due.getDate() + 1);
    return [
      (n.date || n.created || '').slice(0, 10),
      n.reason ? zyEsc(n.reason) : 'Wholesale SMS Settlement',
      zyEsc(n.term || 'Weekly'),
      zyEsc(n.currency || 'USD'),
      zyFmtMoney(Number(n.amount || 0), 3),
      isNaN(due) ? '' : due.toISOString().slice(0, 10),
      { v: '', h: `<button class="zy-rowbtn" onclick="zyAgentCreditPdf(${Number(n.id)})" title="Download Credit Voucher"><i class="fas fa-file-invoice" style="color:var(--sp-primary);"></i></button>` }
    ];
  });
  body.innerHTML = zyDT2('dt-credit', {
    cols: ['Date', 'Description', 'Term', 'Currency', 'Amount', 'Due Date', 'Voucher'], rows, sort: 0, dir: -1 });
  zy2Render('dt-credit');
}
async function zyAgentCreditPdf(id) {
  try {
    const res = await fetch(`/api/credit-notes/${encodeURIComponent(id)}/pdf`, { credentials: 'include' });
    if (!res.ok) { toast('Failed to load voucher', 'error'); return; }
    const html = await res.text();
    if (typeof zyPrintHtml === 'function') zyPrintHtml(html);
  } catch (_) { toast('Failed to open voucher', 'error'); }
}

/* ═══ MY PAYMENT REQUESTS (Agent -> Owner USD Weekly API Payouts) ═══════ */
async function pgPaymentRequests() {
  window._zyAgtPrWorkspace = 'main';
  const c = document.getElementById('page-content');
  zyCrumb(['PAYMENTS', 'My Payment Requests']);

  let balUsd = 0;
  let thisWeekUsd = 0;
  let weekRangeStr = 'UTC Mon – Sun';
  let minPayout = 30;
  let payInfo = null;
  let holdNoticeHtml = '';
  try {
    const [earn, settings, pRes] = await Promise.all([
      apiFetch(`/api/agent/${AGENT_ID}/earnings?workspace=main`),
      apiFetch('/api/settings').catch(() => ({})),
      apiFetch('/api/payments?workspace=main', { silent: true }).catch(() => null)
    ]);
    payInfo = pRes;
    if (payInfo && typeof payInfo.whitenoise_access === 'boolean') {
      window.ZY_WHITENOISE_ACCESS = payInfo.whitenoise_access;
    }
    balUsd = Number(earn?.main_balance ?? earn?.balance ?? 0);
    thisWeekUsd = Number(earn?.this_week ?? 0);
    if (earn?.week_range) weekRangeStr = earn.week_range;
    if (settings?.min_payout != null) minPayout = Number(settings.min_payout);
    if (payInfo && payInfo.hold_summary) {
      const hs = payInfo.hold_summary;
      holdNoticeHtml = `
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:12px;color:#1e293b;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <span><i class="fas fa-hourglass-half" style="color:#d97706;margin-right:6px;"></i> <b>Weekly Hold Status:</b> Cleared <b>$${zyFmtMoney(Number(hs.cleared_usd || 0), 4)}</b> · On Hold <b>$${zyFmtMoney(Number(hs.held_usd || 0), 4)}</b>${hs.next_release_date ? ` · Next release: <b>${zyEsc(hs.next_release_date)}</b>` : ''}</span>
          <span style="font-size:11px;color:#475569;font-weight:600;">Weekly (7/3) API Only</span>
        </div>`;
    }
  } catch (e) { console.warn('Payment requests earnings fetch error:', e); }

  const ww = payInfo?.weekly_wallet || null;
  const weeklyAvailUsd = ww ? Number(ww.available_usd || 0) : balUsd;
  const weeklyPendingUsd = ww ? Number(ww.pending_usd || 0) : 0;
  const weeklyThisWeekLockedUsd = ww && ww.this_week_usd != null ? Number(ww.this_week_usd || 0) : thisWeekUsd;
  const weeklyNextMonday = ww?.next_monday_date || 'Next Monday';

  c.innerHTML = `
    <div class="page-header" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title"><i class="fas fa-wallet" style="color:#2563eb;"></i> My Payment Requests</div>
        <div class="page-subtitle">Submit Weekly (API) USD payout requests to Owner and track settlements.</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(290px, 1fr));gap:12px;margin-bottom:16px;">
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1.5px solid #bfdbfe;background:#ffffff;box-shadow:0 1px 3px rgba(37,99,235,0.05);display:flex;flex-direction:column;justify-content:space-between;min-height:132px;">
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="font-size:11.5px;font-weight:700;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.3px;">Weekly (API) Balance ($)</div>
            <span class="badge badge-blue" style="font-size:10px;font-weight:700;">WEEKLY (7/3) · API</span>
          </div>
          <div class="zy-crs-num" style="font-size:24px;font-weight:800;color:${weeklyAvailUsd > 0 ? '#059669' : '#0f172a'};margin:4px 0 6px;">$<span id="bal-usd">${zyFmtMoney(weeklyAvailUsd, 2)}</span> <span style="font-size:11.5px;font-weight:600;color:#64748b;">previous weeks</span></div>
          <div style="font-size:11.5px;color:#64748b;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span><i class="fas fa-info-circle" style="color:#0ea5e9;"></i> Min payout: <strong>$${zyFmtMoney(minPayout, 2)}</strong></span>
            <span>· <i class="fas fa-lock" style="color:#d97706;"></i> This Week (Unlocks Mon ${zyEsc(weeklyNextMonday)}): <b>$${zyFmtMoney(weeklyThisWeekLockedUsd, 4)}</b></span>
            ${weeklyPendingUsd > 0 ? `<span style="color:#d97706;">· Pending: <b>$${zyFmtMoney(weeklyPendingUsd, 2)}</b></span>` : ''}
          </div>
        </div>
        <div style="margin-top:12px;">
          ${weeklyAvailUsd > 0 ? `
            <button type="button" class="sp-btn-primary" style="height:32px;padding:0 14px;font-size:12px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;background:#10b981;border:none;color:#fff;cursor:pointer;" onclick="zyAgentRequestPayoutModal(${weeklyAvailUsd}, ${minPayout}, 'weekly')">
              <i class="fas fa-paper-plane"></i> Request Weekly (API) Payment
            </button>
          ` : `
            <button type="button" disabled style="height:32px;padding:0 14px;font-size:12px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;background:#e2e8f0;border:none;color:#64748b;cursor:not-allowed;" title="Current week's earnings unlock on Monday (${zyEsc(weeklyNextMonday)}) after this week finishes">
              <i class="fas fa-lock"></i> ${weeklyThisWeekLockedUsd > 0 ? `Unlocks Mon ${zyEsc(weeklyNextMonday)}` : 'No Completed-Week Balance'}
            </button>
          `}
        </div>
      </div>

      <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;box-shadow:0 1px 3px rgba(0,0,0,0.04);display:flex;flex-direction:column;justify-content:space-between;min-height:132px;">
        <div>
          <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.3px;">This Week Mon-Sun</div>
          <div class="zy-crs-num" style="font-size:24px;font-weight:800;color:#2563eb;margin:4px 0 6px;">$<span id="bal-week">${zyFmtMoney(thisWeekUsd, 4)}</span></div>
          <div style="font-size:11.5px;color:#64748b;display:flex;align-items:center;gap:4px;">
            <i class="fas fa-calendar-alt" style="color:#8b5cf6;"></i> <span>${zyEsc(weekRangeStr)}</span>
          </div>
        </div>
        <div style="margin-top:12px;font-size:11.5px;color:#059669;font-weight:600;display:flex;align-items:center;gap:5px;">
          <i class="fas fa-check-circle"></i> Auto-settles to Weekly (API) Balance at Sun 23:59:59 UTC
        </div>
      </div>
    </div>
    ${holdNoticeHtml}

    <div class="zy-filterbox" style="margin-bottom:14px;">
      <input class="zy-fb-input" id="pr-from" value="${zyMonthStart()} 00:00:00" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
      <input class="zy-fb-input" id="pr-to" value="${zyToday()} 23:59:59" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
      <div class="zy-fb-btns"><button class="zy-btn-blue" onclick="pgPaymentRequestsLoad()">Show Report</button></div>
    </div>

    <div class="zy-panel">
      <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;">
        <span>My Weekly (API) Payout Requests (To Owner)</span>
      </div>
      <div class="zy-panel-body" id="pr-body"><div class="zy-loading">Loading…</div></div>
    </div>`;

  pgPaymentRequestsLoad();
}

window.zyAgentRequestPayoutModal = async function(currentBal = 0, passedMin = null, payoutType = 'weekly') {
  const isMonthly = String(payoutType || 'weekly').toLowerCase() === 'monthly';
  if (isMonthly && !window.ZY_WHITENOISE_ACCESS) {
    toast('Monthly (30/5) {W} route access is currently disabled.', 'error');
    return;
  }
  const typeKey = isMonthly ? 'monthly' : 'weekly';
  const typeTitle = isMonthly ? 'Request Monthly {W} Payout' : 'Request Weekly (API) Payout';
  const typeBadge = isMonthly
    ? '<span class="badge" style="background:#ede9fe;color:#5b21b6;font-weight:700;">Monthly (30/5) {W} Pool</span>'
    : '<span class="badge badge-blue" style="font-weight:700;">Weekly (7/3) API Pool</span>';

  let minPayout = isMonthly ? 0.0001 : (passedMin != null ? Number(passedMin) : 10);
  let bankAccounts = [];
  let meData = null;
  try {
    const [settings, banks, meRes] = await Promise.all([
      apiFetch('/api/settings'),
      apiFetch(`/api/bank-accounts?agent_id=${AGENT_ID}`),
      apiFetch('/api/auth/me', { silent: true }).catch(() => null)
    ]);
    if (!isMonthly && settings?.min_payout != null) minPayout = Number(settings.min_payout);
    bankAccounts = Array.isArray(banks) ? banks : (banks?.data || []);
    if (meRes && meRes.id != null) {
      meData = meRes;
      if (typeof AGENT_USER !== 'undefined' && AGENT_USER) {
        Object.assign(AGENT_USER, meRes);
        window.AGENT_USER = AGENT_USER;
      }
    }
  } catch (e) { console.warn('Payout modal settings fetch error:', e); }

  const savedMethodRaw = String(meData?.saved_payment_method || meData?.payment_method || AGENT_USER?.saved_payment_method || AGENT_USER?.payment_method || '').trim();
  const savedOwnerRaw = String(meData?.saved_account_owner || meData?.account_owner || AGENT_USER?.saved_account_owner || AGENT_USER?.account_owner || '').trim();
  const savedWalletRaw = String(meData?.saved_wallet || meData?.wallet || meData?.iban || AGENT_USER?.saved_wallet || AGENT_USER?.wallet || AGENT_USER?.iban || '').trim();
  const baseMethods = ['USDT TRC20', 'Bank Transfer', 'Payoneer', 'PayPal'];
  const matchedMethod = baseMethods.find(m => m.toLowerCase() === savedMethodRaw.toLowerCase())
    || (savedMethodRaw ? savedMethodRaw : 'USDT TRC20');
  const methodOptions = baseMethods.includes(matchedMethod) ? baseMethods : [matchedMethod, ...baseMethods];
  const bankOptions = bankAccounts.map(b => `<option value="${zyEsc(b.account_no)}" data-bank-title="${zyEsc(b.account_title || b.bank_name || '')}">${zyEsc(b.bank_name)} (${zyEsc(b.currency || 'USD')} - ${zyEsc(b.account_no)})</option>`).join('');

  zyModal(typeTitle, `
    <div style="background:${isMonthly ? '#f5f3ff' : '#f8fafc'};border:1px solid ${isMonthly ? '#c7d2fe' : '#e2e8f0'};border-radius:8px;padding:12px 14px;margin-bottom:14px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="color:#64748b;">Payout Cycle:</span>
        ${typeBadge}
      </div>
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <span style="color:#64748b;">Available ${isMonthly ? 'Matured Monthly {W}' : 'Weekly (API)'} Balance:</span>
        <strong style="color:#10b981;font-size:15px;">$${zyFmtMoney(Number(currentBal), isMonthly ? 4 : 2)}</strong>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="color:#64748b;">${isMonthly ? 'Withdraw Schedule:' : 'Minimum Payout Limit:'}</span>
        <strong>${isMonthly ? '5th–8th Window · Paid on 8th (No Minimum)' : '$' + zyFmtMoney(Number(minPayout), 2)}</strong>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
      <div>
        <label class="zy-lbl" style="font-weight:600;">Payout Amount ($) *</label>
        <input type="number" id="apr-amount" class="zy-input" style="width:100%;height:38px;" step="${isMonthly ? '0.0001' : '0.01'}" min="${minPayout}" max="${currentBal}" value="${currentBal >= minPayout ? Number(currentBal).toFixed(isMonthly ? 4 : 2) : minPayout}">
      </div>
      <div>
        <label class="zy-lbl" style="font-weight:600;">Currency</label>
        <select id="apr-cur" class="zy-input" style="width:100%;height:38px;">
          <option value="USD" selected>USD ($)</option>
          <option value="EUR">EUR (€)</option>
          <option value="GBP">GBP (£)</option>
        </select>
      </div>
    </div>
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" style="font-weight:600;">Payment Method *</label>
      <select id="apr-method" class="zy-input" style="width:100%;height:38px;" onchange="zyUpdateAgentMethodHint()">
        ${methodOptions.map(m => `<option value="${zyEsc(m)}" ${m === matchedMethod ? 'selected' : ''}>${zyEsc(m === 'USDT TRC20' ? 'USDT (TRC-20)' : (m === 'Bank Transfer' ? 'Bank Wire Transfer' : m))}</option>`).join('')}
      </select>
    </div>
    ${bankOptions ? `
      <div class="form-group" style="margin-bottom:12px;">
        <label class="zy-lbl" style="font-weight:600;">Saved Bank Account</label>
        <select id="apr-quick-bank" class="zy-input" style="width:100%;height:36px;" onchange="if(this.value){document.getElementById('apr-wallet').value=this.value;var opt=this.options[this.selectedIndex];var ttl=opt?.getAttribute('data-bank-title');var oEl=document.getElementById('apr-owner-name');if(ttl&&oEl&&!oEl.value)oEl.value=ttl;}">
          <option value="">— Select Saved Bank Account —</option>
          ${bankOptions}
        </select>
      </div>
    ` : ''}
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" style="font-weight:600;">Account Owner Name * <span style="font-size:11px;font-weight:500;color:#64748b;">(Account Holder / Wallet Title)</span></label>
      <input type="text" id="apr-owner-name" class="zy-input" style="width:100%;height:38px;" value="${zyEsc(savedOwnerRaw)}" placeholder="Exact Account Owner Full Name" required>
    </div>
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" id="apr-wallet-lbl" style="font-weight:600;">Account Number / Wallet Address / IBAN *</label>
      <input type="text" id="apr-wallet" class="zy-input" style="width:100%;height:38px;" value="${zyEsc(savedWalletRaw)}" placeholder="TRC20 Wallet Address or Account Number / IBAN" required>
      ${(savedWalletRaw || savedOwnerRaw) ? `
        <div class="zy-saved-acc-hint">
          <span><i class="fas fa-circle-check"></i> Saved account loaded — submit directly or edit to update.</span>
          <button type="button" onclick="var o=document.getElementById('apr-owner-name'),w=document.getElementById('apr-wallet');if(w)w.value='';if(o){o.value='';o.focus();}">Change / Clear</button>
        </div>` : ''}
    </div>
    <div class="form-group" style="margin-bottom:8px;">
      <label class="zy-lbl" style="font-weight:600;">Notes (Optional)</label>
      <input type="text" id="apr-notes" class="zy-input" style="width:100%;height:38px;" placeholder="${isMonthly ? 'Monthly {W} cycle settlement' : 'Weekly API traffic settlement'}">
    </div>
  `, `
    <button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button class="sp-btn-primary" id="btn-submit-apr" onclick="zySubmitAgentPayout(${minPayout}, ${currentBal}, '${typeKey}')"><i class="fas fa-paper-plane"></i> Submit ${isMonthly ? 'Monthly {W}' : 'Weekly (API)'} Payout</button>
  `);
  if (typeof window.zyUpdateAgentMethodHint === 'function') window.zyUpdateAgentMethodHint();
};

window.zyUpdateAgentMethodHint = function() {
  const m = String(document.getElementById('apr-method')?.value || '').toLowerCase();
  const wInp = document.getElementById('apr-wallet');
  const wLbl = document.getElementById('apr-wallet-lbl');
  if (!wInp) return;
  if (m.includes('trc20') || m.includes('usdt')) {
    if (wLbl) wLbl.textContent = 'USDT (TRC-20) Wallet Address *';
    wInp.placeholder = 'T... (34-char TRC-20 wallet address required)';
  } else if (m.includes('bank')) {
    if (wLbl) wLbl.textContent = 'Bank Account Number / IBAN *';
    wInp.placeholder = 'IBAN (PK...) or Bank Account Number (digits required)';
  } else if (m.includes('payoneer') || m.includes('paypal')) {
    if (wLbl) wLbl.textContent = 'Registered Email / Account ID *';
    wInp.placeholder = 'you@example.com or Account ID';
  } else {
    if (wLbl) wLbl.textContent = 'Account Number / Wallet Address *';
    wInp.placeholder = 'Account Number, IBAN, or Wallet Address';
  }
};

window.zyValidateAgentPayoutAccount = function(method, ownerName, wallet) {
  const m = String(method || '').trim();
  const mLow = m.toLowerCase();
  const owner = String(ownerName || '').trim();
  const w = String(wallet || '').trim();
  if (!owner || owner.length < 2 || !/[A-Za-z\u0600-\u06FF]{2,}/.test(owner) || /^(n\/?a|na|none|null|test|owner|user|---|\.+)$/i.test(owner)) {
    return 'Account Owner Name is required (enter the full account holder name above).';
  }
  if (!w || w.length < 5) {
    return 'Account Number / Wallet Address / IBAN is required.';
  }
  if (w.toLowerCase() === owner.toLowerCase()) {
    return 'Account Number / Wallet cannot be the same as Account Owner Name.';
  }
  const digits = w.replace(/\D/g, '');
  const compact = w.replace(/[\s-]+/g, '');
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(w);
  if (/\s/.test(w) && digits.length === 0) {
    return 'Valid Wallet Address or Account Number is required — do not enter only a name.';
  }
  if (mLow.includes('trc20') || mLow.includes('usdt')) {
    const isTrc20 = /^T[1-9A-HJ-NP-Za-km-z]{16,40}$/.test(compact);
    const isNumericId = /^\d{7,20}$/.test(compact);
    const isCryptoStr = compact.length >= 12 && /\d/.test(compact) && !/\s/.test(w);
    if (!isTrc20 && !isNumericId && !isCryptoStr) {
      return 'Enter a valid USDT TRC-20 wallet address (starting with T...) or Binance Pay ID.';
    }
  } else if (mLow.includes('bank') || mLow.includes('iban')) {
    const isIban = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/i.test(compact);
    if (!isIban && digits.length < 8) {
      return 'Enter a valid Bank Account Number or IBAN (at least 8 digits required).';
    }
  } else if (mLow.includes('payoneer') || mLow.includes('paypal')) {
    if (!isEmail && digits.length < 6) {
      return `Enter a valid ${m} email address or numeric account ID.`;
    }
  } else if (!isEmail && digits.length < 6 && !/^T[1-9A-HJ-NP-Za-km-z]{16,40}$/.test(compact)) {
    return 'Enter a valid Account Number, IBAN, or Wallet Address.';
  }
  return '';
};

window.zySubmitAgentPayout = async function(minPayout, currentBal, payoutType = 'weekly') {
  const isMonthly = String(payoutType || 'weekly').toLowerCase() === 'monthly';
  const typeKey = isMonthly ? 'monthly' : 'weekly';
  const amt = parseFloat(document.getElementById('apr-amount')?.value);
  const cur = document.getElementById('apr-cur')?.value || 'USD';
  const method = document.getElementById('apr-method')?.value;
  const account_owner = document.getElementById('apr-owner-name')?.value.trim() || '';
  const wallet = document.getElementById('apr-wallet')?.value.trim() || '';
  const notes = document.getElementById('apr-notes')?.value.trim();

  if (isNaN(amt) || amt <= 0) { toast('Please enter a valid payout amount', 'error'); return; }
  if (!isMonthly && amt < minPayout) { toast(`Payment low. Minimum payout is $${zyFmtMoney(minPayout, 2)}`, 'error'); return; }
  if (amt > currentBal + 0.0001) { toast(`Amount cannot exceed available ${isMonthly ? 'Monthly {W}' : 'Weekly (API)'} balance of $${zyFmtMoney(currentBal, isMonthly ? 4 : 2)}`, 'error'); return; }
  const accErr = window.zyValidateAgentPayoutAccount(method, account_owner, wallet);
  if (accErr) { toast(accErr, 'error'); return; }

  const btn = document.getElementById('btn-submit-apr');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }

  try {
    const res = await apiFetch('/api/payout-requests', {
      method: 'POST',
      body: JSON.stringify({
        amount: amt,
        currency: cur,
        payout_type: typeKey,
        method,
        account_owner,
        wallet,
        notes,
        role: 'Agent',
        agent_id: AGENT_ID
      })
    });
    if (res && (res.id || res.success)) {
      try {
        if (typeof AGENT_USER !== 'undefined' && AGENT_USER) {
          AGENT_USER.payment_method = method;
          AGENT_USER.saved_payment_method = res.saved_payment_method || method;
          AGENT_USER.account_owner = res.saved_account_owner || account_owner;
          AGENT_USER.saved_account_owner = res.saved_account_owner || account_owner;
          AGENT_USER.wallet = wallet;
          AGENT_USER.saved_wallet = res.saved_wallet || wallet;
          window.AGENT_USER = AGENT_USER;
          sessionStorage.setItem('admin_user', JSON.stringify(AGENT_USER));
        }
      } catch (_) {}
      closeModal();
      toast(`${isMonthly ? 'Monthly {W}' : 'Weekly (API)'} payout request submitted & account saved`, 'success');
      const curPg = String(document.body?.dataset?.zyPage || '').toLowerCase();
      if (curPg === 'wn-dashboard' && typeof pgAgentWnDashboard === 'function') {
        pgAgentWnDashboard();
      } else if (isMonthly || window._zyAgtPrWorkspace === 'whitenoise') {
        if (typeof pgAgentWnPayments === 'function') pgAgentWnPayments();
      } else {
        pgPaymentRequests();
      }
    } else {
      toast(res?.error || 'Failed to submit payout request', 'error');
      if (btn) { btn.disabled = false; btn.textContent = 'Submit Payout'; }
    }
  } catch (err) {
    toast(err.message || 'Error submitting payout request', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Submit Payout'; }
  }
};

async function pgPaymentRequestsLoad(opts = {}) {
  const ws = opts?.workspace || window._zyAgtPrWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const body = document.getElementById('pr-body');
  if (!body) return;
  body.innerHTML = `<div class="zy-loading">Loading…</div>`;
  const allList = zyList(await apiFetch(`/api/payout-requests?workspace=${encodeURIComponent(ws)}&limit=500`))
    .filter(r => {
      const ts = r.timestamp || r.created || r.created_at || r.date;
      return zyInRange('pr', ts);
    });
  const myUsername = String(AGENT_USER?.username || '').toLowerCase();
  const myRequests = allList.filter(r => {
    const rRole = String(r.role || r.recipient_role || '').toLowerCase();
    const rUser = String(r.username || r.user || '').toLowerCase();
    return (rRole === 'agent' || rUser === myUsername || Number(r.user_id) === Number(AGENT_ID)) && rRole !== 'client';
  });

  const rows = myRequests.map(r => {
    const ts = r.timestamp || r.created || r.created_at || r.date;
    const st = (r.status || 'pending').toLowerCase();
    const isPaid = st === 'paid' || st === 'completed';
    const isRejected = st === 'rejected';
    const statusClass = isPaid ? 'status-active' : (isRejected ? 'status-inactive' : 'status-pending');
    const statusLabel = (r.status || 'Pending').toUpperCase();
    const isMonthlyReq = String(r.payout_type || '').toLowerCase() === 'monthly' || String(r.schedule || r.payterm || '').toLowerCase().includes('monthly');
    const cycleHtml = isMonthlyReq
      ? `<span class="badge" style="background:#ede9fe;color:#5b21b6;font-weight:700;">Monthly {W}</span>`
      : `<span class="badge badge-blue" style="font-weight:700;">Weekly (API)</span>`;
    const fmtUsd = v => `$${zyFmtMoney(Number(v || 0), 2)}`;
    const accOwner = String(r.account_owner || r.account_title || '').trim();
    const accWallet = String(r.wallet || r.address || '—').trim();
    const accCell = accOwner
      ? `<div><strong>${zyEsc(accOwner)}</strong></div><div class="monospace" style="font-size:11.5px;color:#475569;">${zyEsc(accWallet)}</div>`
      : zyEsc(accWallet);
    return [
      (ts || '').replace('T', ' ').slice(0, 19),
      { v: isMonthlyReq ? 'Monthly {W}' : 'Weekly (API)', h: cycleHtml },
      zyEsc(r.method || r.mode || 'USDT TRC20'),
      { v: Number(r.amount || 0), h: `<span class="zy-crs-num" style="font-weight:700;">${fmtUsd(r.amount)}</span>` },
      { v: r.status || 'Pending', h: `<span class="badge ${statusClass}">${statusLabel}</span>` },
      { v: `${accOwner} ${accWallet}`.trim(), h: accCell },
      isPaid ? `<span class="zy-crs-num">${fmtUsd(r.paid_amount || r.amount)}</span>` : '—',
      {
        v: String(r.txid || r.transaction_id || ''),
        h: `${zyEsc(r.txid || r.transaction_id || '—')}${r.proof_url ? ` <button type="button" class="btn btn-outline btn-xs" style="margin-left:5px;padding:2px 7px;font-size:11px;" onclick="window.zyPreviewPayoutProof && window.zyPreviewPayoutProof('${zyEsc(r.proof_url)}', 'Payout #${Number(r.id)} Proof')"><i class="fas fa-image"></i> Proof</button>` : ''}`
      },
      zyEsc(r.notes || r.remarks || '—'),
      r.updated_at ? zyDateOnly(r.updated_at) : (r.paid_at ? zyDateOnly(r.paid_at) : (isPaid ? 'Paid' : '—'))
    ];
  });

  body.innerHTML = zyDT2('dt-payreq', {
    cols: ['Date', 'Cycle', 'Mode', 'Amount', 'Status', 'Account Owner & Address', 'Paid', 'Transaction', 'Remarks', 'Updated On'],
    rows,
    sort: 0,
    dir: -1
  });
  zy2Render('dt-payreq');
}

/* ═══ CLIENT PAYMENT REQUESTS (Agent -> Client PKR Queue + Weekly Target) ═══ */
window._zyAgtCprTab = 'pending';
window._zyAgtCprCustomDate = false;
window._zyAgtClientPayoutsCache = [];
window._zyAgtActiveHoldsCache = [];

function zyAgtCprWorkingWeekBounds() {
  const now = new Date();
  const off = (now.getUTCDay() + 6) % 7;
  const curMon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - off));
  const curSun = new Date(curMon.getTime() + 6 * 86400000);
  return { from: curMon.toISOString().slice(0, 10), to: curSun.toISOString().slice(0, 10) };
}

function zyAgtCprCurWeekBounds() {
  return zyAgtCprWorkingWeekBounds();
}

function zyAgtPaidYmdForRow(r) {
  if (!r) return '';
  return String(r.paid_at || r.updated_at || r.timestamp || r.created || '').replace('T', ' ').slice(0, 10);
}

function zyAgtFindOverlappingHold(r, holds) {
  if (!r || !Array.isArray(holds) || !holds.length) return null;
  const isMonthlyReq = String(r.payout_type || '').toLowerCase() === 'monthly' || String(r.schedule || r.payterm || '').toLowerCase().includes('monthly');
  if (isMonthlyReq) return null;
  const cid = Number(r.client_id || r.user_id || 0);
  const rowWk = zyAgtPayoutWeekBoundsForRow(r);
  for (const h of holds) {
    if (!h) continue;
    if (h.client_id != null && Number(h.client_id) !== cid) continue;
    if (!rowWk) return h;
    if (String(h.date_to || '') >= rowWk.from && String(h.date_from || '') <= rowWk.to) {
      return h;
    }
  }
  return null;
}

function zyAgtPayoutWeekBoundsForRow(r) {
  if (!r) return null;
  const twStart = String(r.tracked_week_start || '').trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(twStart)) {
    let twEnd = String(r.tracked_week_end || '').trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(twEnd)) {
      const d = new Date(twStart + 'T00:00:00Z');
      twEnd = new Date(d.getTime() + 6 * 86400000).toISOString().slice(0, 10);
    }
    return { from: twStart, to: twEnd };
  }
  const isMonthlyReq = String(r.payout_type || '').toLowerCase() === 'monthly' || String(r.schedule || r.payterm || '').toLowerCase().includes('monthly');
  if (isMonthlyReq) return null;
  const rawTs = r.timestamp || r.created || r.created_at || r.paid_at || r.date;
  const parsed = rawTs ? new Date(String(rawTs).replace(' ', 'T')) : new Date();
  const dt = isNaN(parsed.getTime()) ? new Date() : parsed;
  const off = (dt.getUTCDay() + 6) % 7;
  const reqMon = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() - off));
  const prevMon = new Date(reqMon.getTime() - 7 * 86400000);
  const prevSun = new Date(prevMon.getTime() + 6 * 86400000);
  return { from: prevMon.toISOString().slice(0, 10), to: prevSun.toISOString().slice(0, 10) };
}

async function pgClientPaymentRequests(activeTab = 'pending', opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  if (!isWnWs && activeTab === 'hold_pending') {
    return pgClientPaymentTracker('hold');
  }
  if (!isWnWs && typeof window.zyCptStopLiveTimer === 'function') window.zyCptStopLiveTimer();
  const safeTab = (activeTab === 'paid' || activeTab === 'hold_pending' || activeTab === 'duplicate') ? activeTab : 'pending';
  window._zyAgtCprWorkspace = ws;
  window._zyAgtCprTab = safeTab === 'duplicate' && isWnWs ? 'pending' : safeTab;
  window._zyAgtCprCustomDate = false;
  const c = document.getElementById('page-content');
  zyCrumb([isWnWs ? 'CLIENT USERS' : 'CLIENT USERS', isWnWs ? 'Client Payments' : 'Client Payments Hub']);

  try {
    const [payoutRes, settings, ratesRes, clientsRes, holdsRes, dupRes] = await Promise.all([
      apiFetch(`/api/payout-requests?workspace=${encodeURIComponent(ws)}&limit=1000`),
      apiFetch('/api/settings').catch(() => ({})),
      zyFetchAgentClientRates(true, ws).catch(() => ({})),
      apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=300`).catch(() => ({ data: [] })),
      isWnWs ? Promise.resolve(null) : apiFetch('/api/agent/payment-holds', { silent: true }).catch(() => null),
      isWnWs ? Promise.resolve(null) : apiFetch('/api/agent/duplicate-payments', { silent: true }).catch(() => null)
    ]);

    const fx = Number(ratesRes?.usd_to_pkr_rate || settings?.usd_to_pkr_rate || 280);
    const wt = ratesRes?.weekly_target || {};
    const minPayoutPkr = wt.client_min_payout_pkr != null
      ? Number(wt.client_min_payout_pkr)
      : Number(settings?.min_payout_pkr ?? 0);
    const hasCustomClientMin = wt.agent_client_min_payout_pkr != null;
    const target = Number(wt.weekly_pkr_target || 0);
    const used = Number(wt.weekly_pkr_used || 0);
    const rem = wt.weekly_pkr_remaining != null ? Number(wt.weekly_pkr_remaining) : null;
    const pct = Number(wt.weekly_pkr_percent || 0);
    const mode = wt.weekly_pkr_enforce_mode === 'block' ? 'block' : 'warn';
    const fillCls = pct >= 100 ? 'is-over' : (pct >= 80 ? 'is-warn' : '');

    const activeHolds = (!isWnWs && Array.isArray(holdsRes?.active_holds)) ? holdsRes.active_holds : [];
    window._zyAgtActiveHoldsCache = activeHolds;
    const dupList = (!isWnWs && Array.isArray(dupRes?.duplicates)) ? dupRes.duplicates : [];
    window._zyAgtDupPaymentsCache = dupList;
    window._zyAgtDupSummaryCache = dupRes || { total_cases: 0, total_overpaid_pkr: 0, total_duplicate_records: 0 };

    const allPayouts = zyList(payoutRes);
    const clientRequests = allPayouts.filter(r => String(r.role || r.recipient_role || '').toLowerCase() === 'client');
    window._zyAgtClientPayoutsCache = clientRequests;

    const pkrAmt = r => {
      const isPkr = String(r.currency || 'PKR').toUpperCase() === 'PKR';
      return isPkr ? Number(r.amount_pkr != null ? r.amount_pkr : (r.amount || 0)) : (Number(r.amount || 0) * (Number(r.fx_usd_to_pkr) || fx));
    };
    const wkBounds = zyAgtCprWorkingWeekBounds();
    const isReqHoldPending = r => !isWnWs && (String(r.status || '').toLowerCase() === 'hold_pending' || Boolean(r.is_hold_pending) || Boolean(zyAgtFindOverlappingHold(r, activeHolds)));
    const allUnpaidList = clientRequests.filter(r => {
      const stLow = String(r.status || '').toLowerCase();
      return !['paid', 'completed', 'reverted', 'rejected', 'cancelled'].includes(stLow);
    });
    const heldPendingList = isWnWs ? [] : allUnpaidList.filter(r => isReqHoldPending(r));
    const pendingList = allUnpaidList.filter(r => !isReqHoldPending(r));
    const allPaidList = clientRequests.filter(r => ['paid', 'completed'].includes((r.status || '').toLowerCase()));
    const curWeekPaidList = isWnWs ? allPaidList : allPaidList.filter(r => {
      const paidYmd = zyAgtPaidYmdForRow(r);
      return paidYmd >= wkBounds.from && paidYmd <= wkBounds.to;
    });
    const pendingSumPkr = pendingList.reduce((acc, r) => acc + pkrAmt(r), 0);
    const heldPendingSumPkr = heldPendingList.reduce((acc, r) => acc + pkrAmt(r), 0);
    const paidSumPkr = curWeekPaidList.reduce((acc, r) => acc + pkrAmt(r), 0);

    const clientsArr = zyList(clientsRes);
    const clientOpts = clientsArr.map(cl => `<option value="${zyEsc(cl.username)}">${zyEsc(cl.username)}</option>`).join('');

    const heldQueueBannerHtml = heldPendingList.length > 0 ? `
      <div style="margin-bottom:14px;padding:12px 14px;border-radius:10px;background:#fffbeb;border:1.5px solid #f59e0b;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div style="font-size:12.5px;color:#92400e;">
          <div style="font-weight:800;margin-bottom:2px;">
            <i class="fas fa-pause-circle"></i> ${heldPendingList.length} Hold Request${heldPendingList.length > 1 ? 's' : ''} Parked (Rs. ${heldPendingSumPkr.toLocaleString(undefined, { maximumFractionDigits: 2 })})
          </div>
          <div style="color:#78350f;font-size:12px;">
            These requests are hidden from <strong>Pending</strong> and from the client&apos;s Pending list while on Hold.
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" style="border-color:#d97706;color:#92400e;background:#fff;white-space:nowrap;" onclick="zyAgtFilterClientPayouts('hold_pending')">
            <i class="fas fa-eye"></i> View Hold (${heldPendingList.length})
          </button>
          <button type="button" class="btn btn-outline btn-sm" style="border-color:#d97706;color:#92400e;background:#fff;white-space:nowrap;" onclick="pgClientPaymentTracker('hold')">
            <i class="fas fa-users-slash"></i> Hold Clients
          </button>
        </div>
      </div>` : '';
    const dupAlertBannerHtml = (!isWnWs && dupList.length > 0) ? `
      <div style="margin-bottom:14px;padding:12px 14px;border-radius:10px;background:#fef2f2;border:1.5px solid #ef4444;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div style="font-size:12.5px;color:#991b1b;">
          <div style="font-weight:800;margin-bottom:2px;">
            <i class="fas fa-triangle-exclamation"></i> ${dupList.length} Real Duplicate / Clash Case${dupList.length > 1 ? 's' : ''} (${Number(dupRes?.total_paid_paid_cases || 0)} Double Paid · ${Number(dupRes?.total_paid_pending_cases || 0)} Paid+Pending)
          </div>
          <div style="color:#7f1d1d;font-size:12px;">
            Checks only Paid+Paid doubles, reused TXIDs &amp; Paid+Pending week clashes. Single paid records are never flagged. Agent-only — no client notification sent.
          </div>
        </div>
        <button type="button" class="btn btn-sm" style="background:#dc2626;color:#fff;border:none;font-weight:700;white-space:nowrap;" onclick="zyAgtFilterClientPayouts('duplicate')">
          <i class="fas fa-magnifying-glass"></i> View Duplicate (${dupList.length})
        </button>
      </div>` : '';

    const weeklyCapCardHtml = isWnWs ? '' : `
      <div class="zy-crs-card" style="margin-bottom:16px;">
        <div class="zy-crs-head">
          <div class="zy-crs-title"><i class="fas fa-bullseye" style="color:var(--sp-success);"></i> Weekly Client PKR Target (Mon–Sun UTC · Agent Budget Cap)</div>
          <span class="zy-crs-num" style="font-size:12px;font-weight:700;color:var(--sp-text-secondary);">
            ${target > 0 ? `${pct}% used · ${mode === 'block' ? 'Hard Cap (Block enabled)' : 'Warn Only'}` : 'No weekly cap configured'}
          </span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;">
          <div class="zy-crs-num" style="font-size:20px;font-weight:800;color:var(--sp-text-primary);">
            Rs. ${used.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            <span style="font-size:13px;font-weight:600;color:var(--sp-text-secondary);">
              / ${target > 0 ? 'Rs. ' + target.toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' PKR' : 'Unlimited'}
            </span>
          </div>
          ${rem != null ? `<div class="zy-crs-num" style="font-size:12px;color:var(--sp-text-secondary);">Remaining Weekly Cap: <strong>Rs. ${rem.toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR</strong></div>` : ''}
        </div>
        <div class="zy-crs-track" aria-label="Weekly PKR target usage">
          <div class="zy-crs-fill ${fillCls}" style="width:${target > 0 ? Math.min(100, Math.max(0, pct)) : 0}%;"></div>
        </div>
        <div class="zy-crs-form-row">
          <div style="flex:1;min-width:165px;">
            <label class="zy-lbl" for="crs-client-min-payout">Client Min Payout (PKR)</label>
            <input type="number" id="crs-client-min-payout" class="zy-input zy-crs-num" min="0" step="10" value="${minPayoutPkr}" style="height:34px;" placeholder="0 = no minimum">
          </div>
          <div style="flex:1;min-width:165px;">
            <label class="zy-lbl" for="crs-target-val">Agent Weekly Cap (PKR)</label>
            <input type="number" id="crs-target-val" class="zy-input zy-crs-num" min="0" step="100" value="${target}" style="height:34px;" placeholder="0 = unlimited">
          </div>
          <div style="flex:1;min-width:190px;">
            <label class="zy-lbl" for="crs-target-mode">Cap Behavior</label>
            <select id="crs-target-mode" class="zy-input" style="height:34px;">
              <option value="warn" ${mode === 'warn' ? 'selected' : ''}>Warn Only (Track Budget)</option>
              <option value="block" ${mode === 'block' ? 'selected' : ''}>Block Client Requests at Cap</option>
            </select>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="crs-save-target-btn" style="height:34px;" onclick="zyCrsSaveTarget(true)">
            <i class="fas fa-check"></i> Save Target
          </button>
        </div>
      </div>`;

    c.innerHTML = `
      ${!isWnWs ? window.zyAgtClientPayHubBar(safeTab === 'paid' ? 'paid' : (safeTab === 'duplicate' ? 'duplicate' : 'pending'), {
        pendingCount: pendingList.length,
        paidCount: curWeekPaidList.length,
        dupCount: dupList.length,
        holdCount: activeHolds.length
      }) : ''}
      <div class="zy-page-head">
        <div>
          <h1 class="zy-page-h1">${isWnWs ? 'Client Payments (PKR · Monthly {W})' : (safeTab === 'paid' ? 'Paid History (Current Week)' : (safeTab === 'duplicate' ? 'Duplicate Payment Audit' : 'Pending Client Requests (PKR)'))}</h1>
          <div style="font-size:12.5px;color:var(--sp-text-muted,#64748b);margin-top:2px;">
            ${isWnWs
              ? 'Approve or review Monthly {W} Whitenoise client payout requests in PKR (1st–End · Withdraw 5th–8th · Paid on 8th).'
              : 'Pending shows all unpaid non-held requests. Paid shows payouts cleared in the current working week (Mon–Sun UTC). Hold Clients live in one single tab above.'}
          </div>
        </div>
        <div class="zy-page-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="pgClientPaymentRequests(window._zyAgtCprTab || 'pending', { workspace: '${ws}' })">
            <i class="fas fa-rotate"></i> Refresh
          </button>
        </div>
      </div>

      ${dupAlertBannerHtml}
      ${heldQueueBannerHtml}
      ${weeklyCapCardHtml}

      <!-- 4-Card PKR Financial Metrics Strip -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px;">
        <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1.5px solid #cbd5e1;background:#ffffff;">
          <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Payable Pending</div>
          <div class="zy-crs-num" style="font-size:22px;font-weight:800;color:#d97706;margin-top:4px;">${pendingList.length} <span style="font-size:13px;font-weight:600;color:#64748b;">(Rs. ${pendingSumPkr.toLocaleString(undefined, { maximumFractionDigits: 2 })})</span></div>
          ${heldPendingList.length > 0 ? `<div style="font-size:11px;font-weight:700;color:#b45309;margin-top:3px;"><i class="fas fa-pause-circle"></i> ${heldPendingList.length} Hold Pending (Rs. ${heldPendingSumPkr.toLocaleString(undefined, { maximumFractionDigits: 2 })})</div>` : ''}
        </div>
        <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1.5px solid #cbd5e1;background:#ffffff;">
          <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">${isWnWs ? 'Total Paid Out' : 'Paid (This Week)'}</div>
          <div class="zy-crs-num" style="font-size:22px;font-weight:800;color:#059669;margin-top:4px;">Rs. ${paidSumPkr.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
          ${!isWnWs ? `<div style="font-size:11px;color:#64748b;margin-top:3px;">${zyEsc(wkBounds.from)} → ${zyEsc(wkBounds.to)}</div>` : ''}
        </div>
        <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1.5px solid #cbd5e1;background:#ffffff;">
          <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">${isWnWs ? 'Paid Count' : 'Paid Count (This Week)'}</div>
          <div class="zy-crs-num" style="font-size:22px;font-weight:800;color:#0f172a;margin-top:4px;">${curWeekPaidList.length} <span style="font-size:12px;font-weight:600;color:#64748b;">${isWnWs ? 'Monthly {W}' : 'Working Wk'}</span></div>
        </div>
        <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1.5px solid #cbd5e1;background:#ffffff;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Client Min Payout</div>
            <span style="font-size:10px;font-weight:700;color:${isWnWs ? '#0d9488' : (hasCustomClientMin ? '#059669' : '#64748b')};">${isWnWs ? 'No Minimum (5th–8th)' : (hasCustomClientMin ? 'Agent Custom' : 'System Default')}</span>
          </div>
          <div class="zy-crs-num" style="font-size:22px;font-weight:800;color:#7c3aed;margin-top:4px;">${isWnWs ? 'No Limit' : `Rs. ${zyFmtMoney(minPayoutPkr, 2)}`}</div>
        </div>
      </div>

      <!-- Filter Strip + Strictly Pending / Paid Tabs + Settlement Table -->
      <div class="zy-panel">
        <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span>${isWnWs ? 'Downline Client Requests (Monthly {W})' : 'Downline Client PKR Requests'}</span>
            <div style="display:inline-flex;background:var(--sp-bg-surface);border:1px solid var(--sp-border);border-radius:8px;padding:2px;" id="cpr-agt-tabs">
              <button type="button" data-tab="pending" class="zy-crs-tab ${safeTab==='pending'?'active':''}" onclick="zyAgtFilterClientPayouts('pending')">Pending (${pendingList.length})</button>
              <button type="button" data-tab="paid" class="zy-crs-tab ${safeTab==='paid'?'active':''}" onclick="zyAgtFilterClientPayouts('paid')">Paid (${curWeekPaidList.length})</button>
              ${!isWnWs ? `<button type="button" data-tab="duplicate" class="zy-crs-tab ${safeTab==='duplicate'?'active':''}" onclick="zyAgtFilterClientPayouts('duplicate')" style="${dupList.length ? 'color:#dc2626;font-weight:700;' : ''}">Duplicate (${dupList.length})</button>` : ''}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <select id="cpr-agt-client-filter" class="zy-input" style="height:32px;width:155px;" onchange="zyAgtRenderClientPayoutTable()">
              <option value="">All Clients</option>
              ${clientOpts}
            </select>
            <input class="zy-input" id="cpr-agt-from" style="height:32px;width:140px;" value="${wkBounds.from} 00:00:00" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)" title="Manual From Date">
            <input class="zy-input" id="cpr-agt-to" style="height:32px;width:140px;" value="${wkBounds.to} 23:59:59" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)" title="Manual To Date">
            <button type="button" class="btn btn-primary btn-xs" style="height:32px;padding:0 12px;" onclick="window._zyAgtCprCustomDate=true;zyAgtRenderClientPayoutTable()">Filter</button>
            <button type="button" class="btn btn-outline btn-xs" style="height:32px;padding:0 10px;" onclick="zyAgtResetClientPayoutDates()" title="Reset Dates">Reset</button>
          </div>
        </div>
        <div class="zy-panel-body" id="cpr-agt-body"><div class="zy-loading">Loading…</div></div>
      </div>`;

    zyAgtRenderClientPayoutTable();
  } catch (err) {
    console.error('Client payment requests load error:', err);
    c.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;color:var(--sp-danger);">Failed to load Client Payment Requests: ${zyEsc(err.message)}</div></div>`;
  }
}

window.zyAgtResetClientPayoutDates = function() {
  const wk = zyAgtCprWorkingWeekBounds();
  const f = document.getElementById('cpr-agt-from');
  const t = document.getElementById('cpr-agt-to');
  if (f) f.value = `${wk.from} 00:00:00`;
  if (t) t.value = `${wk.to} 23:59:59`;
  window._zyAgtCprCustomDate = false;
  zyAgtRenderClientPayoutTable();
};

window.zyAgtFilterClientPayouts = function(tab) {
  const isWnWs = window._zyAgtCprWorkspace === 'whitenoise';
  if (!isWnWs && tab === 'hold_pending') {
    pgClientPaymentTracker('hold');
    return;
  }
  window._zyAgtCprTab = (tab === 'paid' || tab === 'duplicate') ? tab : 'pending';
  document.querySelectorAll('#cpr-agt-tabs button').forEach(b => {
    const bt = b.getAttribute('data-tab') || 'pending';
    b.classList.toggle('active', bt === window._zyAgtCprTab);
  });
  zyAgtRenderClientPayoutTable();
};

window.zyAgtOpenHeldRequestModal = function(payoutId, holdId) {
  const r = (window._zyAgtClientPayoutsCache || []).find(x => Number(x.id) === Number(payoutId));
  const effHoldId = Number(holdId || r?.held_by_hold_id || 0);
  const h = effHoldId ? (window._zyAgtActiveHoldsCache || []).find(x => Number(x.id) === effHoldId) : null;
  const hFrom = h?.date_from || r?.hold_date_from || '';
  const hTo = h?.date_to || r?.hold_date_to || '';
  const hReason = h?.reason || r?.hold_reason || '';
  const amt = Number(r?.amount_pkr != null ? r.amount_pkr : (r?.amount || 0));
  zyModal('Payment Request Is In Hold Pending', `
    <div style="font-size:13px;color:#78350f;background:#fffbeb;border:1px solid #f59e0b;border-radius:10px;padding:12px 14px;margin-bottom:12px;">
      <div style="font-weight:800;margin-bottom:4px;"><i class="fas fa-pause-circle"></i> Active Hold${(hFrom || hTo) ? `: ${zyEsc(hFrom)} → ${zyEsc(hTo)}` : ''}</div>
      <div>Client <strong>${zyEsc(r?.username || r?.user || 'Client')}</strong> submitted Request <strong>#${Number(payoutId)}</strong> for <strong>Rs. ${amt.toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR</strong>. It is locked in <strong>Hold Pending</strong> while the hold is active.</div>
      ${hReason ? `<div style="margin-top:6px;font-size:12px;"><strong>Hold Note:</strong> ${zyEsc(hReason)}</div>` : ''}
    </div>
    <div style="font-size:12.5px;color:var(--sp-text-muted,#475569);">
      Other unheld weeks remain payable right away. This request cannot be paid until you release the hold.
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Keep Hold Pending</button>
    ${h ? `<button type="button" class="btn btn-primary btn-sm" style="background:#d97706;border-color:#d97706;" onclick="zyAgtReleaseHoldFromQueue(${Number(h.id)})"><i class="fas fa-play"></i> Unhold / Release</button>` : ''}
  `);
};

window.zyAgtReleaseHoldFromQueue = async function(holdId) {
  try {
    const res = await apiFetch(`/api/agent/payment-holds/${Number(holdId)}/release`, { method: 'POST' });
    if (res && res.success) {
      closeModal();
      toast('Payment hold released — you can now pay this request.', 'success');
      pgClientPaymentRequests(window._zyAgtCprTab || 'pending', { workspace: window._zyAgtCprWorkspace || 'main' });
    } else {
      toast(res?.error || 'Could not release hold', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Could not release hold', 'error');
  }
};

window.zyAgtRenderClientPayoutTable = function() {
  const body = document.getElementById('cpr-agt-body');
  if (!body) return;
  const tab = (window._zyAgtCprTab === 'paid' || window._zyAgtCprTab === 'hold_pending' || window._zyAgtCprTab === 'duplicate') ? window._zyAgtCprTab : 'pending';
  const customDate = Boolean(window._zyAgtCprCustomDate);
  const wk = zyAgtCprWorkingWeekBounds();
  const isWnWs = window._zyAgtCprWorkspace === 'whitenoise';
  const activeHolds = Array.isArray(window._zyAgtActiveHoldsCache) ? window._zyAgtActiveHoldsCache : [];
  const clientFilter = String(document.getElementById('cpr-agt-client-filter')?.value || '').trim().toLowerCase();

  if (tab === 'duplicate' && !isWnWs) {
    const dupAll = Array.isArray(window._zyAgtDupPaymentsCache) ? window._zyAgtDupPaymentsCache : [];
    const dupSum = window._zyAgtDupSummaryCache || {};
    const filteredDups = dupAll.filter(d => !clientFilter || String(d.username || '').toLowerCase() === clientFilter);
    if (!filteredDups.length) {
      body.innerHTML = `
        <div style="padding:36px 20px;text-align:center;color:#059669;">
          <i class="fas fa-circle-check" style="font-size:32px;margin-bottom:8px;"></i>
          <div style="font-size:15px;font-weight:800;color:#0f172a;">No Real Duplicate Payments Found</div>
          <div style="font-size:12.5px;color:#64748b;margin-top:4px;">Checked all Paid+Paid doubles, reused TXIDs &amp; Already-Paid + Pending clashes. Single paid records are ignored. Agent-only — no client notification sent.</div>
        </div>`;
      return;
    }
    const fmt = v => `Rs. ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR`;
    const cardsHtml = filteredDups.map(d => {
      const isClashOnly = d.dup_kind === 'paid_pending';
      const borderCol = isClashOnly ? '#f59e0b' : '#fca5a5';
      const headBg = isClashOnly ? '#fffbeb' : '#fef2f2';
      const headBorder = isClashOnly ? '#fde68a' : '#fecaca';
      const badgeBg = isClashOnly ? '#d97706' : '#dc2626';
      const recRows = (Array.isArray(d.records) ? d.records : []).map(rec => {
        const isRecPaid = String(rec.record_status || 'paid').toLowerCase() === 'paid';
        const stBadge = isRecPaid
          ? `<span class="badge status-active" style="font-weight:700;">PAID</span>`
          : `<span class="badge status-pending" style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b;font-weight:700;">PENDING</span>`;
        return `
        <tr>
          <td class="monospace" style="font-weight:700;">#${Number(rec.id)}</td>
          <td>${stBadge}</td>
          <td class="monospace" style="font-size:11.5px;">${zyEsc(rec.week_start)} &rarr; ${zyEsc(rec.week_end)}</td>
          <td class="zy-crs-num" style="font-weight:700;color:${isRecPaid ? '#dc2626' : '#b45309'};">${fmt(rec.amount_pkr)}</td>
          <td>${zyEsc(rec.method || '—')}</td>
          <td class="monospace" style="font-size:11.5px;">${zyEsc(rec.txid || '—')}</td>
          <td style="font-size:11.5px;color:#475569;">${zyEsc(String(rec.paid_at || '').replace('T', ' ').slice(0, 19) || '—')}</td>
        </tr>`;
      }).join('');
      return `
        <div style="border:1.5px solid ${borderCol};border-radius:10px;background:#fff;margin-bottom:12px;overflow:hidden;">
          <div style="padding:10px 14px;background:${headBg};display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;border-bottom:1px solid ${headBorder};">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:14px;color:#0f172a;"><i class="fas fa-user" style="color:${badgeBg};"></i> ${zyEsc(d.username)}</strong>
              <span class="badge" style="background:${badgeBg};color:#fff;font-weight:700;">${zyEsc(d.reason)}</span>
              <span class="monospace" style="font-size:11.5px;color:#334155;background:rgba(255,255,255,0.75);padding:2px 7px;border-radius:5px;">Week: ${zyEsc(d.week_start)} &rarr; ${zyEsc(d.week_end)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:12px;">
              <span>Paid (${Number(d.paid_count || 0)}&times;): <strong style="color:#dc2626;">${fmt(d.total_paid_pkr)}</strong></span>
              ${Number(d.pending_count || 0) > 0 ? `<span>Pending (${Number(d.pending_count)}&times;): <strong style="color:#b45309;">${fmt(d.total_pending_pkr || 0)}</strong></span>` : ''}
              ${Number(d.overpaid_pkr || 0) > 0 ? `<span style="padding:2px 8px;border-radius:6px;background:${isClashOnly ? '#b45309' : '#991b1b'};color:#fff;font-weight:800;">${isClashOnly ? 'Duplicate Risk' : 'Overpaid'}: ${fmt(d.overpaid_pkr)}</span>` : ''}
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table class="zy-cpt-table" style="width:100%;font-size:12px;">
              <thead><tr><th>Req ID</th><th>Status</th><th>Week Covered</th><th>Amount</th><th>Method</th><th>TXID</th><th>Date / Time</th></tr></thead>
              <tbody>${recRows}</tbody>
            </table>
          </div>
        </div>`;
    }).join('');
    body.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;padding:10px 12px;border-radius:8px;background:#f8fafc;border:1px solid #cbd5e1;font-size:12px;">
        <div><strong><i class="fas fa-shield-halved" style="color:#dc2626;"></i> Agent-Only Duplicate Audit:</strong> ${filteredDups.length} case(s) · <strong>${Number(dupSum.total_paid_paid_cases || 0)}</strong> Double Paid · <strong>${Number(dupSum.total_paid_pending_cases || 0)}</strong> Paid+Pending · Single paid records ignored</div>
        <span style="color:#64748b;"><i class="fas fa-bell-slash"></i> No notification sent to members</span>
      </div>
      ${cardsHtml}`;
    return;
  }

  const list = (window._zyAgtClientPayoutsCache || []).filter(r => {
    if (r.merged_into_payout_id) return false;
    const st = String(r.status || 'pending').toLowerCase();
    if (st === 'reverted' || st === 'rejected' || st === 'cancelled') return false;
    const isPaid = st === 'paid' || st === 'completed';
    const isHoldPending = !isPaid && !isWnWs && (st === 'hold_pending' || Boolean(r.is_hold_pending) || Boolean(zyAgtFindOverlappingHold(r, activeHolds)));
    if (tab === 'pending' && (isPaid || isHoldPending)) return false;
    if (tab === 'hold_pending' && !isHoldPending) return false;
    if (tab === 'paid' && !isPaid) return false;
    if (clientFilter && String(r.username || r.user || '').toLowerCase() !== clientFilter) return false;
    const effTs = isPaid ? (r.paid_at || r.updated_at || r.timestamp || r.created) : (r.timestamp || r.created || r.created_at || r.date);
    if (customDate) {
      return zyInRange('cpr-agt', effTs);
    }
    if (tab === 'paid') {
      if (isWnWs) return true;
      // Paid tab strictly shows payouts cleared during the current working week (Mon–Sun UTC)
      const paidYmd = zyAgtPaidYmdForRow(r);
      return paidYmd >= wk.from && paidYmd <= wk.to;
    }
    return true;
  });

  const rows = list.map(r => {
    const ts = r.timestamp || r.created || r.created_at || r.date;
    const reqTsStr = (ts || '').replace('T', ' ').slice(0, 19);
    const st = String(r.status || 'pending').toLowerCase();
    const isPaid = st === 'paid' || st === 'completed';
    const matchedHold = (!isPaid && !isWnWs) ? zyAgtFindOverlappingHold(r, activeHolds) : null;
    const isHoldPending = !isPaid && !isWnWs && (st === 'hold_pending' || Boolean(matchedHold));
    const holdFrom = matchedHold?.date_from || r.hold_date_from || '';
    const holdTo = matchedHold?.date_to || r.hold_date_to || '';
    const holdReason = matchedHold?.reason || r.hold_reason || 'Active Payment Hold';
    const holdId = Number(matchedHold?.id || r.held_by_hold_id || 0);
    const statusClass = isPaid ? 'status-active' : (isHoldPending ? 'status-warn' : 'status-pending');
    const statusLabel = isPaid ? 'PAID' : (isHoldPending ? 'HOLD PENDING' : 'PENDING');
    const statusHtml = isHoldPending
      ? `<span class="badge" style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b;font-weight:700;" title="${zyEsc(holdReason)}"><i class="fas fa-pause-circle"></i> HOLD PENDING</span>${(holdFrom || holdTo) ? `<div style="font-size:10px;color:#b45309;margin-top:2px;">${zyEsc(holdFrom)}→${zyEsc(holdTo)}</div>` : ''}`
      : `<span class="badge ${statusClass}">${statusLabel}</span>`;
    const rawAmt = Number(r.amount_pkr != null ? r.amount_pkr : (r.amount || 0));
    const rawPaidAmt = Number(r.paid_amount_pkr != null ? r.paid_amount_pkr : (r.paid_amount || rawAmt));
    const fmtPkr = v => `Rs. ${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR`;

    const isMonthlyReq = String(r.payout_type || '').toLowerCase() === 'monthly' || String(r.schedule || r.payterm || '').toLowerCase().includes('monthly');
    const rowWk = zyAgtPayoutWeekBoundsForRow(r);
    const covLabel = String(r.covered_weeks_label || '').trim();
    const skippedHolds = Array.isArray(r.held_weeks_skipped) ? r.held_weeks_skipped : [];
    const wkNote = covLabel
      ? `<div style="font-size:10px;color:#0f766e;margin-top:2px;font-weight:600;">${zyEsc(covLabel)}</div>`
      : (rowWk ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">Wk: ${zyEsc(rowWk.from)}→${zyEsc(rowWk.to)}</div>` : '');
    const holdSkipNote = skippedHolds.length > 0
      ? `<div style="font-size:10px;color:#b45309;margin-top:2px;"><i class="fas fa-pause-circle"></i> Held skipped: ${skippedHolds.map(h => `${zyEsc(h.date_from)}→${zyEsc(h.date_to)}`).join(', ')}</div>`
      : '';
    const reqDateHtml = covLabel
      ? `<div><strong>${zyEsc(covLabel)}</strong></div>${holdSkipNote}${reqTsStr ? `<div style="font-size:10.5px;color:#64748b;">Req: ${zyEsc(reqTsStr)}</div>` : ''}`
      : (rowWk ? `<div><strong>${zyEsc(rowWk.from)} → ${zyEsc(rowWk.to)}</strong></div>${reqTsStr ? `<div style="font-size:10.5px;color:#64748b;">Req: ${zyEsc(reqTsStr)}</div>` : ''}` : zyEsc(reqTsStr || '—'));
    const cycleBadge = (isMonthlyReq
      ? `<span class="badge" style="background:#ede9fe;color:#5b21b6;font-weight:700;">Monthly {W}</span>`
      : `<span class="badge badge-blue" style="font-weight:700;">Weekly (API)</span>`) + wkNote;

    const ownerRaw = String(r.account_owner || r.account_title || '').trim();
    const walletRaw = String(r.wallet || r.address || '').trim();
    const walletCellHtml = (ownerRaw || (walletRaw && walletRaw !== '—'))
      ? `<div style="display:flex;flex-direction:column;gap:3px;">
           ${ownerRaw ? `<div class="zy-wallet-copy-cell"><strong style="font-size:12px;">${zyEsc(ownerRaw)}</strong><button type="button" class="zy-copy-mini-btn" data-copy="${zyEsc(ownerRaw)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account Owner Name"><i class="far fa-copy"></i> Copy</button></div>` : ''}
           ${walletRaw && walletRaw !== '—' ? `<div class="zy-wallet-copy-cell"><span class="monospace" style="font-size:11.5px;">${zyEsc(walletRaw)}</span><button type="button" class="zy-copy-mini-btn" data-copy="${zyEsc(walletRaw)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account / IBAN / Wallet"><i class="far fa-copy"></i> Copy</button></div>` : ''}
         </div>`
      : `<span class="monospace" style="font-size:11.5px;">—</span>`;

    return [
      `<span class="zy-col-username"><strong>${zyEsc(r.username || r.user || 'Client')}</strong></span>`,
      { v: isMonthlyReq ? 'Monthly {W}' : 'Weekly (API)', h: cycleBadge },
      `<span class="badge badge-blue">${zyEsc(r.method || r.mode || 'Bank Transfer (IBAN)')}</span>`,
      { v: rawAmt, h: `<span class="zy-crs-num" style="font-weight:700;color:#059669;">${fmtPkr(rawAmt)}</span>` },
      { v: isPaid ? 'Paid' : (isHoldPending ? 'Hold Pending' : 'Pending'), h: statusHtml },
      { v: `${ownerRaw} ${walletRaw}`.trim(), h: walletCellHtml },
      isPaid ? `<div class="zy-crs-num"><strong>${fmtPkr(rawPaidAmt)}</strong>${Number(r.subscription_deduction_total_pkr || 0) > 0 ? `<div><span class="zy-sub-ded-badge">Sub: -Rs. ${Number(r.subscription_deduction_total_pkr).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></div>` : ''}</div>` : '—',
      {
        v: String(r.txid || r.transaction_id || ''),
        h: `${zyEsc(r.txid || r.transaction_id || '—')}${r.proof_url ? ` <button type="button" class="btn btn-outline btn-xs" style="margin-left:5px;padding:2px 7px;font-size:11px;" onclick="window.zyPreviewPayoutProof && window.zyPreviewPayoutProof('${zyEsc(r.proof_url)}', 'Payout #${Number(r.id)} Proof')"><i class="fas fa-image"></i> Proof</button>` : ''}`
      },
      { v: rowWk ? `${rowWk.from} ${reqTsStr}` : reqTsStr, h: reqDateHtml },
      {
        v: '',
        h: !isPaid
          ? (isHoldPending
              ? `<div style="display:inline-flex;gap:4px;justify-content:center;align-items:center;">
                   <button type="button" class="btn btn-outline btn-xs" style="border-color:#d97706;color:#92400e;background:#fffbeb;" onclick="zyAgtOpenHeldRequestModal(${Number(r.id)}, ${holdId})"><i class="fas fa-lock"></i> Hold Pending</button>
                 </div>`
              : `<div style="display:inline-flex;gap:4px;justify-content:center;">
                   <button type="button" class="btn btn-success btn-xs" onclick="zyAgtManageClientPayout(${Number(r.id)}, 'paid')"><i class="fas fa-check"></i> Pay</button>
                   <button type="button" class="btn btn-warning btn-xs" onclick="zyAgtMarkClientPayoutPending(${Number(r.id)})" title="Keep Pending &amp; notify client"><i class="fas fa-clock"></i> Pending</button>
                 </div>`)
          : (() => {
              const paidMsRow = Date.parse(r.paid_at || r.receipt_created_at || r.updated_at || r.timestamp || r.created || '');
              const remainMs = Number.isFinite(paidMsRow) ? (36 * 3600 * 1000 - (Date.now() - paidMsRow)) : -1;
              const canRevert36h = remainMs > 0;
              const hrsLeft = canRevert36h ? Math.max(1, Math.ceil(remainMs / 3600000)) : 0;
              return `<div style="display:inline-flex;gap:4px;justify-content:center;align-items:center;flex-wrap:wrap;">
                ${r.proof_url ? `<button type="button" class="btn btn-outline btn-xs" onclick="window.zyPreviewPayoutProof && window.zyPreviewPayoutProof('${zyEsc(r.proof_url)}', 'Client Payout #${Number(r.id)} Proof')"><i class="fas fa-image"></i> Proof</button>` : ''}
                <button type="button" class="btn btn-outline btn-xs" onclick="zyAgtPrintClientPayoutReceipt(${Number(r.id)})"><i class="fas fa-file-invoice"></i> Receipt</button>
                ${canRevert36h ? `<button type="button" class="btn btn-outline btn-xs" style="border-color:#dc2626;color:#dc2626;background:#fef2f2;font-weight:700;" onclick="zyAgtOpenRevertPaidModal(${Number(r.id)})" title="Undo mistaken payment and return to unpaid (${hrsLeft}h left in 36h window)"><i class="fas fa-rotate-left"></i> Undo Paid (${hrsLeft}h)</button>` : ''}
              </div>`;
            })()
      }
    ];
  });

  body.innerHTML = zyDT2('dt-client-payreq', {
    cols: ['Client', 'Cycle', 'Method', 'Amount (PKR)', 'Status', 'Account Owner & IBAN / Number', 'Paid (PKR)', 'Transaction', 'Payout Week', 'Actions'],
    rows,
    sort: 8,
    dir: -1
  });
  zy2Render('dt-client-payreq');
};

window.zyAgtOpenRevertPaidModal = function(id) {
  const r = (window._zyAgtClientPayoutsCache || []).find(x => Number(x.id) === Number(id));
  if (!r) return;
  const paidMs = Date.parse(r.paid_at || r.receipt_created_at || r.updated_at || r.timestamp || r.created || '');
  const remainMs = Number.isFinite(paidMs) ? (36 * 3600 * 1000 - (Date.now() - paidMs)) : -1;
  if (remainMs <= 0) {
    toast('Undo window expired (36 hours limit).', 'error');
    return;
  }
  const hrsLeft = Math.max(1, Math.ceil(remainMs / 3600000));
  const grossAmt = Number(r.gross_amount_pkr != null ? r.gross_amount_pkr : (r.amount_pkr != null ? r.amount_pkr : (r.amount || 0)));
  const dedTotal = Number(r.subscription_deduction_total_pkr || 0);
  const uname = zyEsc(r.username || r.user || 'Client');
  zyModal('Undo Paid Payment (Revert to Unpaid)', `
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;margin-bottom:12px;font-size:12.5px;color:#7f1d1d;">
      <div style="font-weight:800;margin-bottom:4px;"><i class="fas fa-rotate-left"></i> Revert Payout #${Number(r.id)} for ${uname}</div>
      <div><strong>Rs. ${zyFmtMoney(grossAmt, 2)} PKR</strong> will be restored directly back to <strong>${uname}</strong>&apos;s unpaid balance.</div>
      <div style="margin-top:4px;font-size:12px;">Client&apos;s paid notification and voucher for this payout will be removed automatically${dedTotal > 0 ? ', and linked subscription deduction(s) will be revoked' : ''}.</div>
      <div style="margin-top:6px;font-size:11.5px;font-weight:700;color:#b91c1c;"><i class="far fa-clock"></i> Time left in 36-hour undo window: ~${hrsLeft} hour(s)</div>
    </div>
    <label class="zy-lbl" for="zy-revert-reason">Reason / Note (optional, Agent audit only)</label>
    <input type="text" class="zy-input" id="zy-revert-reason" maxlength="240" placeholder="e.g. Marked paid by mistake">
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn btn-sm" id="zy-revert-confirm-btn" style="background:#dc2626;color:#fff;border:none;font-weight:700;" onclick="zyAgtConfirmRevertPaid(${Number(r.id)})"><i class="fas fa-rotate-left"></i> Confirm Revert to Unpaid</button>
  `);
};

window.zyAgtConfirmRevertPaid = async function(id) {
  const btn = document.getElementById('zy-revert-confirm-btn');
  const reason = String(document.getElementById('zy-revert-reason')?.value || '').trim();
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Reverting…'; }
  try {
    const res = await apiFetch(`/api/payout-requests/${Number(id)}/revert`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
    if (res && res.success) {
      closeModal();
      toast(`Payment #${id} reverted to Unpaid! Rs. ${zyFmtMoney(res.restored_pkr || 0, 2)} PKR restored & client notifications cleared.`, 'success');
      await pgClientPaymentRequests(window._zyAgtCprTab || 'paid', { workspace: window._zyAgtCprWorkspace || 'main' });
    } else {
      toast(res?.error || 'Could not revert payout.', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-rotate-left"></i> Confirm Revert to Unpaid'; }
    }
  } catch (err) {
    toast(err?.message || 'Could not revert payout.', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-rotate-left"></i> Confirm Revert to Unpaid'; }
  }
};

window.zyAgtPrintClientPayoutReceipt = function(id) {
  const r = (window._zyAgtClientPayoutsCache || []).find(x => Number(x.id) === Number(id));
  if (!r) return;
  const siteName = (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.site_name) || 'HUMAX SMS';
  const grossAmt = Number(r.gross_amount_pkr != null ? r.gross_amount_pkr : (r.amount_pkr != null ? r.amount_pkr : (r.amount || 0)));
  const dedTotal = Number(r.subscription_deduction_total_pkr || 0);
  const netAmt = Number(r.paid_amount_pkr != null ? r.paid_amount_pkr : (grossAmt - dedTotal));
  const deds = Array.isArray(r.subscription_deductions) ? r.subscription_deductions : [];
  const accOwner = String(r.account_owner || r.account_title || '').trim();
  const dedHtml = dedTotal > 0 ? `
    <div style="margin-top:14px;padding:10px 12px;border:1px solid #fde68a;background:#fffbeb;border-radius:8px;font-size:12.5px;">
      <div style="font-weight:700;color:#92400e;margin-bottom:6px;">One-Time Subscription Deduction(s)</div>
      ${deds.map(d => `<div style="display:flex;justify-content:space-between;margin-bottom:3px;"><span>${zyEsc(d.title || 'Subscription')} (${zyEsc(d.duration_label || '')}${d.expires_at ? ` · Valid till ${zyEsc(String(d.expires_at).slice(0, 10))}` : ''})</span><strong>- Rs. ${zyFmtMoney(Number(d.amount_pkr || 0), 2)}</strong></div>`).join('')}
      <div style="border-top:1px solid #fcd34d;margin-top:6px;padding-top:5px;display:flex;justify-content:space-between;font-weight:700;"><span>Gross Payout: Rs. ${zyFmtMoney(grossAmt, 2)} PKR</span><span>Total Deducted: - Rs. ${zyFmtMoney(dedTotal, 2)} PKR</span></div>
    </div>` : '';
  const html = `<html><head><title>PKR Receipt #${Number(r.id)}</title><style>body{font-family:Arial,sans-serif;padding:28px;max-width:640px;margin:0 auto;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:13px}th{background:#f8fafc;color:#475569}</style></head><body><h2>${zyEsc(siteName)} — Client PKR Payout Receipt</h2><p>Receipt #PKR-${Number(r.id)} · Status: <strong>PAID</strong></p><table><tr><th>Client</th><th>Method</th><th>Account Owner &amp; Number</th><th>Tx Reference</th></tr><tr><td>${zyEsc(r.username || r.user || '—')}</td><td>${zyEsc(r.method || '—')}</td><td>${accOwner ? `<strong>${zyEsc(accOwner)}</strong><br>` : ''}<span style="font-family:monospace;">${zyEsc(r.wallet || '—')}</span></td><td>${zyEsc(r.txid || 'Paid')}</td></tr></table>${dedHtml}<h3 style="text-align:right;color:#059669;margin-top:18px;">Net Paid: Rs. ${zyFmtMoney(netAmt, 2)} PKR</h3></body></html>`;
  if (typeof zyPrintHtml === 'function') zyPrintHtml(html);
};

let _zyAgtProofPicker = null;

window.zyAgtManageClientPayout = function(id) {
  const rec = (window._zyAgtClientPayoutsCache || []).find(x => Number(x.id) === Number(id)) || { id };
  const rawAmt = Number(rec.amount_pkr != null ? rec.amount_pkr : (rec.amount || 0));
  const amtTxt = `Rs. ${rawAmt.toLocaleString(undefined, { maximumFractionDigits: 2 })} PKR`;
  const clientName = zyEsc(rec.username || rec.user || 'Client');
  const methodTxt = zyEsc(rec.method || rec.mode || 'Bank Transfer (IBAN)');
  const rawOwner = String(rec.account_owner || rec.account_title || '').trim();
  const rawWallet = String(rec.wallet || rec.address || '').trim();
  const walletTxt = zyEsc(rawWallet || '—');
  const ownerCopyBtn = rawOwner
    ? ` <button type="button" class="zy-copy-mini-btn" data-copy="${zyEsc(rawOwner)}" onclick="window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account Owner Name"><i class="far fa-copy"></i> Copy</button>`
    : '';
  const modalCopyBtn = rawWallet && rawWallet !== '—'
    ? ` <button type="button" class="zy-copy-mini-btn" data-copy="${zyEsc(rawWallet)}" onclick="window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)" title="Copy Account / IBAN / Wallet"><i class="far fa-copy"></i> Copy</button>`
    : '';

  zyModal('Confirm Client PKR Payout', `
    <div style="background:var(--sp-bg-subtle,#f8fafc);border:1px solid var(--sp-border,#e2e8f0);border-radius:10px;padding:10px 14px;margin-bottom:12px;font-size:12.5px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <span style="color:var(--sp-text-muted,#64748b);">Client:</span>
        <strong>${clientName}</strong>
      </div>
      ${rawOwner ? `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <span style="color:var(--sp-text-muted,#64748b);">Account Owner:</span>
        <span class="zy-wallet-copy-cell" style="text-align:right;"><strong>${zyEsc(rawOwner)}</strong>${ownerCopyBtn}</span>
      </div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
        <span style="color:var(--sp-text-muted,#64748b);">Method / Number:</span>
        <span class="zy-wallet-copy-cell" style="text-align:right;"><span>${methodTxt} · <code style="font-size:11px;">${walletTxt}</code></span>${modalCopyBtn}</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="color:var(--sp-text-muted,#64748b);">Amount:</span>
        <strong style="color:#059669;font-size:14.5px;">${amtTxt}</strong>
      </div>
    </div>
    <div id="agt-pay-sub-box"></div>
    <div class="form-group" style="margin-bottom:10px;">
      <label class="zy-lbl" style="font-weight:600;">Transaction Reference / Slip ID (Optional)</label>
      <input type="text" id="agt-pay-txid" class="zy-input" style="width:100%;height:36px;" placeholder="JazzCash / SadaPay / Bank Trx ID">
    </div>
    <div class="form-group" style="margin-bottom:6px;">
      <label class="zy-lbl" style="font-weight:600;">Payment Proof Screenshot (Optional)</label>
      <div id="agt-pay-proof-picker"></div>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn btn-success btn-sm" id="btn-confirm-cli-pay" onclick="zyAgtSubmitClientPayoutAction(${Number(id)}, 'paid')">
      <i class="fas fa-check"></i> Confirm &amp; Mark Paid
    </button>
  `);
  _zyAgtProofPicker = typeof window.zyInitPayoutProofPicker === 'function'
    ? window.zyInitPayoutProofPicker('agt-pay-proof-picker')
    : null;
  const subClientId = Number(rec.client_id || rec.user_id || 0);
  if (subClientId > 0 && typeof window.zyPayModalMountSubscriptions === 'function') {
    window.zyPayModalMountSubscriptions({
      clientId: subClientId,
      containerId: 'agt-pay-sub-box',
      confirmBtnId: 'btn-confirm-cli-pay',
      getGrossAmount: () => rawAmt
    });
  }
};

window.zyAgtMarkClientPayoutPending = async function(id) {
  try {
    const res = await apiFetch(`/api/payout-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'pending' })
    });
    if (res && !res.error) {
      toast('Client payout marked Pending and client notified', 'info');
      pgClientPaymentRequests(window._zyAgtCprTab || 'pending', { workspace: window._zyAgtCprWorkspace || 'main' });
    } else {
      toast(res?.error || 'Failed to update payout status', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to update payout status', 'error');
  }
};

window.zyAgtSubmitClientPayoutAction = async function(id, status) {
  const refVal = (document.getElementById('agt-pay-txid')?.value || '').trim();
  const subIds = typeof window.zyPayModalGetSelectedSubIds === 'function'
    ? window.zyPayModalGetSelectedSubIds('agt-pay-sub-box')
    : [];
  const btn = document.getElementById('btn-confirm-cli-pay');
  if (btn) { btn.disabled = true; btn.textContent = 'Processing…'; }
  try {
    let proof_url = '';
    const proofFile = _zyAgtProofPicker && typeof _zyAgtProofPicker.getFile === 'function'
      ? _zyAgtProofPicker.getFile()
      : null;
    if (proofFile && typeof window.zyUploadPayoutProofFile === 'function') {
      proof_url = await window.zyUploadPayoutProofFile(id, proofFile);
    }
    const payload = {
      status: 'paid',
      ...(refVal ? { txid: refVal } : {}),
      ...(proof_url ? { proof_url } : {}),
      ...(subIds.length > 0 ? { subscription_card_ids: subIds } : {})
    };
    const res = await apiFetch(`/api/payout-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    if (res && !res.error) {
      _zyAgtProofPicker = null;
      closeModal();
      const ded = Number(res.subscription_deduction_total_pkr || 0);
      toast(ded > 0 ? `Paid & subscription deducted (-Rs. ${zyFmtMoney(ded, 2)} PKR)!` : 'Client payout marked Paid & receipt sent!', 'success');
      pgClientPaymentRequests(window._zyAgtCprTab || 'pending', { workspace: window._zyAgtCprWorkspace || 'main' });
    } else {
      toast(res?.error || 'Failed to update payout request', 'error');
      if (btn) { btn.disabled = false; btn.textContent = 'Confirm & Mark Paid'; }
    }
  } catch (err) {
    toast(err.message || 'Failed to update payout request', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Confirm & Mark Paid'; }
  }
};

/* ═══ CLIENT LIVE PAYMENT TRACKER (2 Commands: Live Week Unpayable + Old Pending 1 Month) ═══ */
window._zyCptState = {
  mode: 'live', // Strictly 2 commands: 'live' | 'old'
  data: null,
  search: '',
  hideZero: false,
  showPaidArchive: false,
  autoLive: true,
  timer: null,
  loading: false,
  reqSeq: 0
};

window.zyCptStopLiveTimer = function() {
  if (window._zyCptState && window._zyCptState.timer) {
    clearInterval(window._zyCptState.timer);
    window._zyCptState.timer = null;
  }
};

window.zyCptStartLiveTimer = function() {
  window.zyCptStopLiveTimer();
  if (!window._zyCptState.autoLive) return;
  window._zyCptState.timer = setInterval(() => {
    const root = document.getElementById('zy-cpt-root');
    if (!root) {
      window.zyCptStopLiveTimer();
      return;
    }
    if (document.hidden) return;
    if (window._zyCptState.loading) return;
    const modalOv = document.getElementById('modal-overlay');
    if (modalOv && (modalOv.classList.contains('show') || modalOv.classList.contains('open'))) return;
    zyCptFetchAndRender(window._zyCptState.mode, true);
  }, 15000);
};

window.zyAgtClientPayHubBar = function(activeKey = 'live', counts = {}) {
  const k = String(activeKey || 'live');
  const dupCnt = counts.dupCount != null ? counts.dupCount : ((window._zyAgtDupPaymentsCache || []).length || null);
  const holdCnt = counts.holdCount != null ? counts.holdCount : ((window._zyCptState?.data?.total_held_clients) != null ? Number(window._zyCptState.data.total_held_clients) : null);
  const btn = (key, label, icon, onclickJs, extraStyle = '') => {
    const isAct = k === key;
    return `<button type="button" onclick="${onclickJs}" style="display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:8px;font-size:12.5px;font-weight:${isAct ? '800' : '600'};cursor:pointer;white-space:nowrap;border:1px solid ${isAct ? '#2563eb' : 'var(--sp-border,#cbd5e1)'};background:${isAct ? '#2563eb' : 'var(--sp-bg-surface,#ffffff)'};color:${isAct ? '#ffffff' : 'var(--sp-text,#0f172a)'};transition:all .15s ease;${isAct ? '' : extraStyle}"><i class="fas ${icon}"></i><span>${label}</span></button>`;
  };
  return `
    <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:14px;padding:8px 10px;border-radius:12px;background:var(--sp-bg-surface,#f8fafc);border:1.5px solid var(--sp-border,#e2e8f0);" role="tablist" aria-label="Client Payments Hub">
      ${btn('live', 'Live Tracker', 'fa-tower-broadcast', "pgClientPaymentTracker('live')")}
      ${btn('old', 'Old Pending', 'fa-clock-rotate-left', "pgClientPaymentTracker('old')")}
      ${btn('hold', holdCnt != null && holdCnt > 0 ? `Hold Clients (${holdCnt})` : 'Hold Clients', 'fa-pause-circle', "pgClientPaymentTracker('hold')", holdCnt > 0 ? 'color:#b91c1c;border-color:#fca5a5;background:#fef2f2;' : '')}
      ${btn('pending', counts.pendingCount != null ? `Pending Requests (${counts.pendingCount})` : 'Pending Requests', 'fa-hourglass-half', "pgClientPaymentRequests('pending',{workspace:'main'})")}
      ${btn('paid', counts.paidCount != null ? `Paid History (${counts.paidCount})` : 'Paid History', 'fa-circle-check', "pgClientPaymentRequests('paid',{workspace:'main'})")}
      ${btn('duplicate', dupCnt != null && dupCnt > 0 ? `Duplicate Check (${dupCnt})` : 'Duplicate Check', 'fa-shield-halved', "pgClientPaymentRequests('duplicate',{workspace:'main'})", dupCnt > 0 ? 'color:#dc2626;border-color:#fca5a5;background:#fef2f2;' : '')}
      ${btn('ledger', 'Client Ledger', 'fa-table-list', 'pgClientPaymentLedger()')}
    </div>`;
};

window._zyCplState = { data: null, search: '', filter: 'all' };

window.pgClientPaymentLedger = async function() {
  if (typeof window.zyCptStopLiveTimer === 'function') window.zyCptStopLiveTimer();
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['CLIENT USERS', 'Client Payments Hub', 'Client Ledger']);
  c.innerHTML = `${window.zyAgtClientPayHubBar('ledger')}<div class="zy-loading" style="padding:36px;">Loading all-time client payment ledger…</div>`;
  try {
    const res = await apiFetch('/api/agent/client-payment-ledger', { silent: true, timeoutMs: 25000 });
    if (!res || !res.success) {
      c.innerHTML = `${window.zyAgtClientPayHubBar('ledger')}<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;color:#dc2626;font-weight:700;">${zyEsc(res?.error || 'Could not load Client Payment Ledger.')}</div></div>`;
      return;
    }
    window._zyCplState.data = res;
    window.zyCplRender();
  } catch (err) {
    c.innerHTML = `${window.zyAgtClientPayHubBar('ledger')}<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;color:#dc2626;font-weight:700;">${zyEsc(err.message || 'Connection error')}</div></div>`;
  }
};

window.zyCplRender = function() {
  const c = document.getElementById('page-content');
  const d = window._zyCplState.data;
  if (!c || !d) return;
  const rows = Array.isArray(d.clients) ? d.clients : [];
  const t = d.totals || {};
  const q = String(window._zyCplState.search || '').trim().toLowerCase();
  const flt = String(window._zyCplState.filter || 'all');
  const fmtPkr = v => 'Rs. ' + Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: Number(v || 0) % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });

  const filtered = rows.filter(r => {
    if (q && !(`${r.username} ${r.full_name}`.toLowerCase().includes(q))) return false;
    if (flt === 'balance' && Number(r.balance_pkr || 0) <= 0.01) return false;
    if (flt === 'hold' && !r.hold_active && Number(r.hold_pkr || 0) <= 0.01) return false;
    if (flt === 'paid' && Number(r.total_paid_pkr || 0) <= 0.01) return false;
    if (flt === 'zero' && (Number(r.all_time_otp || 0) > 0 || Number(r.total_paid_pkr || 0) > 0 || Number(r.pending_pkr || 0) > 0)) return false;
    return true;
  });

  const holdClientsCnt = rows.filter(r => r.hold_active || Number(r.hold_pkr || 0) > 0.01).length;
  const fBtn = (k, lbl) => `<button type="button" class="btn btn-xs ${flt === k ? 'btn-primary' : 'btn-outline'}" onclick="window._zyCplState.filter='${k}';zyCplRender()">${lbl}</button>`;

  const tbodyHtml = filtered.length ? filtered.map(r => {
    const statusChip = r.hold_active
      ? `<span class="badge" style="background:#fee2e2;color:#b91c1c;font-weight:700;">On Hold</span>`
      : (r.overpaid_pkr > 0.01
        ? `<span class="badge" style="background:#fef3c7;color:#92400e;font-weight:700;">Overpaid</span>`
        : (r.balance_pkr > 0.01
          ? `<span class="badge badge-blue" style="font-weight:700;">Due</span>`
          : (r.total_paid_pkr > 0.01 ? `<span class="badge" style="background:#dcfce7;color:#166534;font-weight:700;">Clear</span>` : `<span class="badge" style="background:#f1f5f9;color:#64748b;">Idle</span>`)));
    return `
      <tr>
        <td><strong>${zyEsc(r.username)}</strong>${r.full_name ? `<div style="font-size:11px;color:#64748b;">${zyEsc(r.full_name)}</div>` : ''}</td>
        <td style="text-align:right;font-weight:700;">${Number(r.all_time_otp || 0).toLocaleString()}</td>
        <td style="text-align:right;font-weight:700;color:#0f172a;">${fmtPkr(r.total_earned_pkr)}</td>
        <td style="text-align:right;font-weight:700;color:#059669;">${fmtPkr(r.total_paid_pkr)}<div style="font-size:10.5px;color:#64748b;font-weight:500;">${Number(r.paid_count || 0)} payout(s)</div></td>
        <td style="text-align:right;color:${r.pending_pkr > 0 ? '#d97706' : '#94a3b8'};font-weight:700;">${fmtPkr(r.pending_pkr)}${r.pending_count ? `<div style="font-size:10.5px;color:#92400e;font-weight:500;">${r.pending_count} req</div>` : ''}</td>
        <td style="text-align:right;color:${r.hold_pkr > 0 ? '#b91c1c' : '#94a3b8'};font-weight:700;">${fmtPkr(r.hold_pkr)}${r.hold_sms ? `<div style="font-size:10.5px;color:#991b1b;font-weight:500;">${r.hold_sms} SMS</div>` : ''}</td>
        <td style="text-align:right;font-weight:800;color:${r.balance_pkr > 0 ? '#2563eb' : '#64748b'};">${fmtPkr(r.balance_pkr)}</td>
        <td style="text-align:center;">${statusChip}</td>
        <td style="font-size:11.5px;color:#64748b;white-space:nowrap;">${r.last_paid_at ? zyEsc(String(r.last_paid_at).slice(0, 10)) : '—'}</td>
      </tr>`;
  }).join('') : `<tr><td colspan="9" style="text-align:center;padding:28px;color:#64748b;">No clients match this filter.</td></tr>`;

  c.innerHTML = `
    ${window.zyAgtClientPayHubBar('ledger', { holdCount: holdClientsCnt })}
    <div class="zy-page-head">
      <div>
        <h1 class="zy-page-h1"><i class="fas fa-table-list" style="color:#2563eb;"></i> All-Time Client Payment Ledger</h1>
        <div style="font-size:12.5px;color:var(--sp-text-muted,#64748b);margin-top:2px;">Single read-only master view — 1 row per client showing lifetime OTP, earnings, paid, pending, hold and payable balance.</div>
      </div>
      <div class="zy-page-actions">
        <button type="button" class="btn btn-primary btn-sm" onclick="pgClientPaymentLedger()"><i class="fas fa-rotate"></i> Refresh</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:16px;">
      <div class="sp-card" style="padding:14px 16px;border-left:4px solid #2563eb;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">All-Time OTP</div>
        <div style="font-size:22px;font-weight:800;color:#0f172a;margin-top:4px;">${Number(t.all_time_otp || 0).toLocaleString()}</div>
        <div style="font-size:11px;color:#64748b;">${Number(t.active_clients || 0)} active / ${Number(t.total_clients || 0)} clients</div>
      </div>
      <div class="sp-card" style="padding:14px 16px;border-left:4px solid #0284c7;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Total Earned (PKR)</div>
        <div style="font-size:20px;font-weight:800;color:#0284c7;margin-top:4px;">${fmtPkr(t.total_earned_pkr)}</div>
      </div>
      <div class="sp-card" style="padding:14px 16px;border-left:4px solid #059669;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Total Paid (PKR)</div>
        <div style="font-size:20px;font-weight:800;color:#059669;margin-top:4px;">${fmtPkr(t.total_paid_pkr)}</div>
      </div>
      <div class="sp-card" style="padding:14px 16px;border-left:4px solid #7c3aed;">
        <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;">Net Payable Balance</div>
        <div style="font-size:20px;font-weight:800;color:#7c3aed;margin-top:4px;">${fmtPkr(t.total_balance_pkr)}</div>
        <div style="font-size:11px;color:#b91c1c;">Hold: ${fmtPkr(t.total_hold_pkr)} · Pending: ${fmtPkr(t.total_pending_pkr)}</div>
      </div>
    </div>

    <div class="zy-panel">
      <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${fBtn('all', `All (${rows.length})`)}
          ${fBtn('balance', 'With Balance')}
          ${fBtn('hold', `On Hold (${holdClientsCnt})`)}
          ${fBtn('paid', 'Has Paid')}
          ${fBtn('zero', 'Zero Activity')}
        </div>
        <input id="cpl-search" type="text" class="zy-input" style="height:32px;width:210px;" value="${zyEsc(window._zyCplState.search)}" placeholder="Search client username…" oninput="window._zyCplState.search=this.value;zyCplRender();const el=document.getElementById('cpl-search');if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}">
      </div>
      <div style="overflow-x:auto;">
        <table class="zy-table" style="width:100%;min-width:860px;">
          <thead><tr>
            <th>Client</th><th style="text-align:right;">All-Time OTP</th><th style="text-align:right;">Total Earned</th><th style="text-align:right;">Total Paid</th><th style="text-align:right;">Pending Req</th><th style="text-align:right;">On Hold</th><th style="text-align:right;">Payable Balance</th><th style="text-align:center;">Status</th><th>Last Paid</th>
          </tr></thead>
          <tbody>${tbodyHtml}</tbody>
        </table>
      </div>
    </div>`;
};

async function pgClientPaymentTracker(initialMode = 'live') {
  const c = document.getElementById('page-content');
  zyCrumb(['CLIENT USERS', 'Client Payments Hub']);
  window.zyCptStopLiveTimer();
  window._zyCptState.loading = false;
  window._zyCptState.mode = (initialMode === 'old' || initialMode === 'hold') ? initialMode : 'live';
  c.innerHTML = `<div id="zy-cpt-root" class="zy-cpt-root">${window.zyAgtClientPayHubBar(window._zyCptState.mode)}<div class="zy-loading">Loading live API payment tracker…</div></div>`;
  await zyCptFetchAndRender(window._zyCptState.mode, false);
  window.zyCptStartLiveTimer();
}

async function zyCptFetchAndRender(mode = 'live', silent = false) {
  const root = document.getElementById('zy-cpt-root');
  if (!root) return;
  if (silent && window._zyCptState.loading) return;
  const safeMode = (mode === 'old' || mode === 'hold') ? mode : 'live';
  const mySeq = ++window._zyCptState.reqSeq;
  window._zyCptState.loading = true;
  try {
    const data = await apiFetch(`/api/agent/client-payment-tracker?mode=${encodeURIComponent(safeMode)}&workspace=main`, {
      silent,
      timeoutMs: 25000
    });
    if (mySeq !== window._zyCptState.reqSeq) return;
    if (!document.getElementById('zy-cpt-root')) return;
    if (!data || data.error) {
      if (!silent) {
        const hasExisting = Boolean(window._zyCptState.data && (window._zyCptState.data.mode === safeMode || (safeMode === 'live' && window._zyCptState.data.mode === 'live')));
        if (hasExisting) {
          zyCptRender(false);
          if (typeof toast === 'function') toast(data?.error || 'Server is busy — showing last loaded data.', 'warning');
          return;
        }
        const errMsg = data?.error || 'Server took too long to respond or connection was interrupted.';
        document.getElementById('zy-cpt-root').innerHTML = `
          <div class="zy-panel">
            <div class="zy-panel-body" style="padding:36px 24px;text-align:center;">
              <div style="font-size:15px;font-weight:700;color:var(--sp-danger,#dc2626);margin-bottom:6px;">
                <i class="fas fa-triangle-exclamation"></i> Failed to load payment tracker
              </div>
              <div style="font-size:12.5px;color:var(--sp-text-muted,#64748b);margin-bottom:14px;">${zyEsc(errMsg)}</div>
              <button type="button" class="btn btn-primary btn-sm" onclick="zyCptFetchAndRender('${safeMode}', false)">
                <i class="fas fa-rotate"></i> Retry
              </button>
            </div>
          </div>`;
      }
      return;
    }
    window._zyCptState.data = data;
    window._zyCptState.mode = (data.mode === 'old' || data.mode === 'hold') ? data.mode : 'live';
    zyCptRender(silent);
  } catch (err) {
    if (mySeq !== window._zyCptState.reqSeq) return;
    const liveRoot = document.getElementById('zy-cpt-root');
    if (!silent && liveRoot) {
      liveRoot.innerHTML = `
        <div class="zy-panel">
          <div class="zy-panel-body" style="padding:36px 24px;text-align:center;">
            <div style="font-size:15px;font-weight:700;color:var(--sp-danger,#dc2626);margin-bottom:6px;">
              <i class="fas fa-triangle-exclamation"></i> Failed to load Client Payment Tracker
            </div>
            <div style="font-size:12.5px;color:var(--sp-text-muted,#64748b);margin-bottom:14px;">${zyEsc(err.message || 'Connection error')}</div>
            <button type="button" class="btn btn-primary btn-sm" onclick="zyCptFetchAndRender('${safeMode}', false)">
              <i class="fas fa-rotate"></i> Retry
            </button>
          </div>
        </div>`;
    }
  } finally {
    if (mySeq === window._zyCptState.reqSeq) {
      window._zyCptState.loading = false;
    }
  }
}

function zyCptFmtPkr(val) {
  const n = Number(val || 0);
  if (!Number.isFinite(n)) return 'Rs. 0';
  return 'Rs. ' + n.toLocaleString(undefined, { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
}

function zyCptFmtDayCell(val, sms) {
  const n = Number(val || 0);
  const cnt = Number(sms || 0);
  if (n <= 0 && cnt <= 0) {
    return `<span class="zy-cpt-zero">—</span>`;
  }
  return `<div class="zy-cpt-day-amt">${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div><div class="zy-cpt-day-sms">${cnt} SMS</div>`;
}

function zyCptRenderActiveHoldsPanel(d) {
  const holds = Array.isArray(d?.active_holds) ? d.active_holds : [];
  if (!holds.length) return '';
  const totalHeld = Number(d?.total_held_pkr || holds.reduce((s, h) => s + Number(h.held_amount_pkr || 0), 0));
  const itemsHtml = holds.map(h => {
    const scopeTxt = h.client_username ? `Client: ${zyEsc(h.client_username)}` : 'All Clients';
    const reasonHtml = h.reason ? ` <span class="text-muted">&middot; ${zyEsc(h.reason)}</span>` : '';
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,0.75);border:1px solid #fcd34d;">
        <div style="min-width:0;font-size:12px;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong style="color:#92400e;"><i class="fas fa-pause-circle"></i> ${zyEsc(h.date_from)} &rarr; ${zyEsc(h.date_to)}</strong>
            <span style="padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;">${scopeTxt}</span>
            <span style="font-weight:800;color:#b45309;">${zyCptFmtPkr(h.held_amount_pkr || 0)}</span>
            <span class="text-muted" style="font-size:11px;">(${Number(h.held_sms || 0)} SMS${h.affected_clients ? ` · ${Number(h.affected_clients)} client${Number(h.affected_clients) > 1 ? 's' : ''}` : ''})</span>
          </div>
          ${h.reason ? `<div style="font-size:11px;color:#78350f;margin-top:2px;">Note: ${zyEsc(h.reason)}</div>` : ''}
        </div>
        <button type="button" class="btn btn-outline btn-xs" style="border-color:#d97706;color:#92400e;background:#fff;white-space:nowrap;" onclick="zyCptReleaseHold(${Number(h.id)})">
          <i class="fas fa-play"></i> Unhold / Release
        </button>
      </div>`;
  }).join('');

  return `
    <div style="margin-bottom:14px;padding:12px 14px;border-radius:10px;background:#fffbeb;border:1px solid #f59e0b;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <div style="font-weight:800;font-size:13px;color:#92400e;display:flex;align-items:center;gap:7px;">
          <i class="fas fa-hand"></i> Payment Holds Active (${holds.length}) &middot; Held Total: <span>${zyCptFmtPkr(totalHeld)}</span>
        </div>
        <button type="button" class="btn btn-xs" style="background:#d97706;color:#fff;border:none;" onclick="zyCptOpenHoldModal()">
          <i class="fas fa-plus"></i> Hold Another Week
        </button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">${itemsHtml}</div>
      <div style="font-size:11px;color:#78350f;margin-top:7px;">Only SMS inside the held dates are paused. Earlier and newer working weeks continue normally toward target and payout.</div>
    </div>`;
}

function zyCptRender(preserveFocus = false) {
  const root = document.getElementById('zy-cpt-root');
  const d = window._zyCptState.data;
  if (!root || !d) return;

  const activeElId = preserveFocus ? document.activeElement?.id : null;
  const activeSelStart = preserveFocus && document.activeElement && typeof document.activeElement.selectionStart === 'number'
    ? document.activeElement.selectionStart : null;
  const prevScrolls = {};
  root.querySelectorAll('.zy-cpt-table-scroll').forEach((el, idx) => {
    prevScrolls[idx] = el.scrollLeft;
  });

  const isHoldMode = (d.mode === 'hold' || window._zyCptState.mode === 'hold');
  const isOldMode = !isHoldMode && (d.mode === 'old' || window._zyCptState.mode === 'old');
  const target = Number(d.target_pkr || 0);
  const heldClientsCount = Number(d.total_held_clients ?? (Array.isArray(d.held_clients) ? d.held_clients.length : 0));
  const searchQ = String(window._zyCptState.search || '').trim().toLowerCase();
  const hideZero = Boolean(window._zyCptState.hideZero);
  const showPaidArchive = Boolean(window._zyCptState.showPaidArchive);
  const matchSearch = r => !searchQ || String(r.username || '').toLowerCase().includes(searchQ) || String(r.full_name || '').toLowerCase().includes(searchQ);
  const lastSyncStr = d.server_time ? String(d.server_time).replace('T', ' ').slice(11, 19) + ' UTC' : 'Live';

  const modeTabsHtml = '';

  // Always hide Paid members from Old Pending view; show only genuine unpaid/pending accounts
  const isArchiveVisible = r => {
    if (!isOldMode) return true;
    if (r.status === 'paid') return false;
    const hasPending = Array.isArray(r.pending_requests) && r.pending_requests.length > 0;
    if (Number(r.week_remaining_unpaid_pkr || 0) <= 0.01 && !hasPending) return false;
    return true;
  };

  if (isHoldMode) {
    const heldAll = Array.isArray(d.held_clients) ? d.held_clients : [];
    const heldVisible = heldAll.filter(r => matchSearch(r));
    const heldTotalPkr = Math.round(heldVisible.reduce((a, x) => a + Number(x.total_held_pkr || 0), 0) * 100) / 100;
    const heldTotalSms = heldVisible.reduce((a, x) => a + Number(x.total_held_sms || 0), 0);
    const heldPendPkr = Math.round(heldVisible.reduce((a, x) => a + Number(x.hold_pending_pkr || 0), 0) * 100) / 100;
    const heldPendCnt = heldVisible.reduce((a, x) => a + (Array.isArray(x.hold_pending_requests) ? x.hold_pending_requests.length : 0), 0);

    const rowsHtml = heldVisible.map(hc => {
      const initials = String(hc.username || 'C').slice(0, 2).toUpperCase();
      const periodsHtml = (Array.isArray(hc.hold_periods) ? hc.hold_periods : []).map(hp => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:5px 8px;border-radius:6px;background:#fef2f2;border:1px solid #fecaca;margin-bottom:4px;font-size:11.5px;">
          <div>
            <strong style="color:#b91c1c;" class="monospace">${zyEsc(hp.date_from)} &rarr; ${zyEsc(hp.date_to)}</strong>
            <span style="margin-left:6px;font-weight:700;color:#991b1b;">${zyCptFmtPkr(hp.held_amount_pkr || 0)}</span>
            <span style="color:#7f1d1d;font-size:10.5px;">(${Number(hp.held_sms || 0)} SMS)</span>
            ${hp.reason ? `<div style="font-size:10.5px;color:#78350f;margin-top:2px;">Note: ${zyEsc(hp.reason)}</div>` : ''}
            ${hp.created_at ? `<div style="font-size:10px;color:#64748b;">Held since: ${zyEsc(String(hp.created_at).slice(0, 10))}</div>` : ''}
          </div>
          <button type="button" class="btn btn-outline btn-xs" style="border-color:#d97706;color:#92400e;background:#fff;white-space:nowrap;" onclick="zyCptReleaseHold(${Number(hp.hold_id)})">
            <i class="fas fa-play"></i> Unhold / Release
          </button>
        </div>`).join('') || '<span style="color:#64748b;font-size:11.5px;">—</span>';
      const parkedReqsHtml = (Array.isArray(hc.hold_pending_requests) ? hc.hold_pending_requests : []).map(pr => `
        <div style="font-size:11px;padding:2px 6px;border-radius:5px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;margin-bottom:3px;display:inline-block;">
          Req #${Number(pr.id)} &middot; <strong>${zyCptFmtPkr(pr.amount_pkr)}</strong> (${zyEsc(pr.week_start || '')})
        </div>`).join(' ') || '<span style="color:#94a3b8;font-size:11.5px;">None</span>';

      return `
        <tr class="zy-cpt-row">
          <td class="zy-cpt-td-client">
            <div class="zy-cpt-client-cell">
              <div class="zy-cpt-avatar" style="background:#fee2e2;color:#b91c1c;">${zyEsc(initials)}</div>
              <div class="zy-cpt-client-meta">
                <div class="zy-cpt-client-name">${zyEsc(hc.username)}</div>
                <div class="zy-cpt-client-sub">${hc.full_name ? zyEsc(hc.full_name) + ' · ' : ''}${Number(hc.total_held_sms || 0).toLocaleString()} SMS held</div>
              </div>
            </div>
          </td>
          <td style="min-width:290px;">${periodsHtml}</td>
          <td style="max-width:200px;">${parkedReqsHtml}</td>
          <td class="zy-cpt-td-total">
            <div class="zy-cpt-total-amt" style="color:#b91c1c;">${zyCptFmtPkr(hc.total_held_pkr || 0)}</div>
            <div class="zy-cpt-day-sms">${Number(hc.total_held_sms || 0).toLocaleString()} SMS</div>
          </td>
          <td class="zy-cpt-td-status">
            <span class="zy-cpt-badge" style="background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;"><i class="fas fa-lock"></i> On Hold</span>
            ${hc.oldest_hold_from ? `<div class="zy-cpt-sub-note">From ${zyEsc(hc.oldest_hold_from)}</div>` : ''}
          </td>
        </tr>`;
    }).join('');

    root.innerHTML = `
      ${window.zyAgtClientPayHubBar('hold', { holdCount: heldClientsCount })}
      <div class="zy-cpt-header">
        <div class="zy-cpt-header-left">
          <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span><i class="fas fa-pause-circle" style="color:#b91c1c;"></i> Hold Clients (Isolated Storage)</span>
            <span class="zy-cpt-live-chip" style="background:#fee2e2;color:#b91c1c;border-color:#fca5a5;">${heldVisible.length} Held</span>
          </div>
          <div class="page-subtitle">
            Held balances stay strictly isolated here (even for months or years) and do NOT appear in <strong>Old Pending</strong> until you release them.
          </div>
        </div>
        <div class="zy-cpt-header-controls">
          ${modeTabsHtml}
          <button type="button" class="btn btn-primary btn-sm" onclick="zyCptFetchAndRender('hold', false)">
            <i class="fas fa-rotate"></i> Refresh
          </button>
        </div>
      </div>

      <div class="zy-cpt-toolbar-card">
        <div class="zy-cpt-search-group" style="width:100%;justify-content:space-between;flex-wrap:wrap;">
          <div class="zy-cpt-search-wrap">
            <i class="fas fa-magnifying-glass"></i>
            <input type="text" id="cpt-search-input" class="zy-input" value="${zyEsc(window._zyCptState.search)}" placeholder="Search held client…" oninput="zyCptOnSearch(this.value)">
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" style="background:#d97706;color:#fff;border:none;font-weight:700;" onclick="zyCptOpenHoldModal()">
              <i class="fas fa-plus"></i> Hold Week / Dates
            </button>
            <button type="button" class="btn btn-outline btn-sm" onclick="zyCptSwitchMode('old')">
              <i class="fas fa-clock-rotate-left"></i> Back to Old Pending
            </button>
          </div>
        </div>
      </div>

      <div class="zy-cpt-kpi-grid">
        <div class="zy-cpt-kpi is-amber">
          <div class="zy-cpt-kpi-lbl">Held Clients</div>
          <div class="zy-cpt-kpi-val" style="color:#b91c1c;">${heldVisible.length}</div>
          <div class="zy-cpt-kpi-sub">Hidden from Old Pending</div>
        </div>
        <div class="zy-cpt-kpi is-amber">
          <div class="zy-cpt-kpi-lbl">Total Held Balance</div>
          <div class="zy-cpt-kpi-val" style="color:#b91c1c;">${zyCptFmtPkr(heldTotalPkr)}</div>
          <div class="zy-cpt-kpi-sub">${heldTotalSms.toLocaleString()} SMS paused</div>
        </div>
        <div class="zy-cpt-kpi is-blue">
          <div class="zy-cpt-kpi-lbl">Parked Requests</div>
          <div class="zy-cpt-kpi-val" style="color:#92400e;">${heldPendCnt}</div>
          <div class="zy-cpt-kpi-sub">${zyCptFmtPkr(heldPendPkr)} hidden from Pending</div>
        </div>
      </div>

      <div class="zy-cpt-box">
        <div class="zy-cpt-box-head">
          <div class="zy-cpt-box-title-wrap">
            <div class="zy-cpt-box-icon" style="background:#fee2e2;color:#b91c1c;"><i class="fas fa-users-slash"></i></div>
            <div>
              <div class="zy-cpt-box-title">All Clients Currently On Hold <span class="zy-cpt-count-badge" style="background:#fee2e2;color:#b91c1c;">${heldVisible.length}</span></div>
              <div class="zy-cpt-box-sub">When you click Unhold / Release, the client&apos;s balance returns directly to Old Pending for payout</div>
            </div>
          </div>
        </div>
        <div class="zy-cpt-box-body">
          ${heldVisible.length ? `
            <div class="zy-cpt-table-scroll">
              <table class="zy-cpt-table">
                <thead><tr><th>Client</th><th>Held Period(s) &amp; Release</th><th>Parked Requests</th><th class="zy-cpt-th-total">Total Held</th><th>Status</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>` : `
            <div class="zy-cpt-empty">
              <i class="fas fa-circle-check"></i>
              <div>
                <strong>No clients are currently on Hold</strong>
                <span>Use &ldquo;Hold Week / Dates&rdquo; to pause a specific client&apos;s payment period safely.</span>
              </div>
            </div>`}
        </div>
      </div>`;
    return;
  }

  if (isOldMode) {
    const rawWithdrawable = Array.isArray(d.old_withdrawable_items)
      ? d.old_withdrawable_items
      : (Array.isArray(d.old_pending_items) ? d.old_pending_items : []).filter(r =>
          isArchiveVisible(r) && (Boolean(r.target_reached) || (Array.isArray(r.pending_requests) && r.pending_requests.length > 0))
        );
    const rawNonWithdrawable = Array.isArray(d.old_non_withdrawable_items)
      ? d.old_non_withdrawable_items
      : (Array.isArray(d.old_pending_items) ? d.old_pending_items : []).filter(r =>
          isArchiveVisible(r) && !Boolean(r.target_reached) && !(Array.isArray(r.pending_requests) && r.pending_requests.length > 0)
        );
    const withdrawableVisible = rawWithdrawable.filter(r => matchSearch(r) && isArchiveVisible(r));
    const nonWithdrawableVisible = rawNonWithdrawable.filter(r => matchSearch(r) && isArchiveVisible(r));
    const withdrawableTotal = Math.round(withdrawableVisible.reduce((acc, r) => acc + Number(r.week_remaining_unpaid_pkr || 0), 0) * 100) / 100;
    const nonWithdrawableTotal = Math.round(nonWithdrawableVisible.reduce((acc, r) => acc + Number(r.week_remaining_unpaid_pkr || 0), 0) * 100) / 100;

    const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const oldDayHeadersHtml = DAY_LABELS.map(lbl => `
      <th class="zy-cpt-th-day">
        <div class="zy-cpt-th-day-name">${lbl}</div>
      </th>`).join('');

    const buildOldRow = (r, isWithdrawableBox) => {
      const initials = String(r.username || 'C').slice(0, 2).toUpperCase();
      const rowDaysPkr = Array.isArray(r.unpaid_days_pkr) ? r.unpaid_days_pkr : r.days_pkr;
      const rowDaysSms = Array.isArray(r.unpaid_days_sms) ? r.unpaid_days_sms : r.days_sms;
      const daysCells = DAY_LABELS.map((_, idx) => `
        <td class="zy-cpt-td-day">${zyCptFmtDayCell(rowDaysPkr?.[idx], rowDaysSms?.[idx])}</td>`
      ).join('');
      const hasPendingReq = Array.isArray(r.pending_requests) && r.pending_requests.length > 0;
      const firstPending = hasPendingReq ? r.pending_requests[0] : null;
      const selfUnpaid = Number(r.week_remaining_unpaid_pkr || 0);
      const canPay = isWithdrawableBox && r.status !== 'paid' && (selfUnpaid > 0.01 || hasPendingReq);
      const allWksList = Array.isArray(r.weeks_breakdown) ? r.weeks_breakdown : [];
      const unpaidWksList = allWksList.filter(wb => wb.status !== 'paid' && Number(wb.remaining_unpaid_pkr || 0) > 0.01);
      const unpaidWksCount = unpaidWksList.length || Number(r.unpaid_weeks_count || 1);
      const unpaidSmsCnt = Number(r.unpaid_sms_count ?? r.week_sms_count ?? 0);
      const payAnchorWs = String(r.pay_week_start || r.week_start || '');
      const neededMorePkr = target > 0 ? Math.max(0, Math.round((target - selfUnpaid) * 100) / 100) : 0;

      const breakdownHtml = unpaidWksList.length > 0 ? `
        <div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px;max-width:210px;">
          ${unpaidWksList.map(wb => {
            const shortMon = String(wb.week_start || '').slice(5);
            const valShown = Number(wb.remaining_unpaid_pkr || 0);
            return `<span title="${zyEsc(wb.week_start)} to ${zyEsc(wb.week_end)}: Unpaid ${zyCptFmtPkr(valShown)}" style="display:inline-flex;align-items:center;gap:3px;padding:1px 5px;border-radius:4px;font-size:10px;font-weight:700;background:#fef3c7;color:#b45309;border:1px solid #fcd34d;">${zyEsc(shortMon)}: ${zyCptFmtPkr(valShown)}</span>`;
          }).join('')}
        </div>` : '';

      let statusHtml = '';
      if (hasPendingReq) {
        statusHtml = `<span class="zy-cpt-badge is-pending"><i class="fas fa-clock"></i> Req #${Number(firstPending.id)}</span><div class="zy-cpt-sub-note">Withdrawable: <strong>${zyCptFmtPkr(selfUnpaid)}</strong></div>`;
      } else if (isWithdrawableBox) {
        statusHtml = `<span class="zy-cpt-badge is-ready"><i class="fas fa-bolt"></i> Withdrawable Ready</span><div class="zy-cpt-sub-note">Payable: <strong>${zyCptFmtPkr(selfUnpaid)}</strong>${unpaidWksCount > 1 ? ` (${unpaidWksCount} wks)` : ''}</div>`;
      } else {
        statusHtml = `<span class="zy-cpt-badge" style="background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;"><i class="fas fa-hourglass-half"></i> Below Target (Locked)</span><div class="zy-cpt-sub-note">${neededMorePkr > 0 ? `Needs <strong>${zyCptFmtPkr(neededMorePkr)}</strong> more` : 'Accumulating in record'}</div>`;
      }

      const actionHtml = canPay
        ? `<button type="button" class="btn btn-success btn-xs zy-cpt-pay-btn" onclick="zyCptOpenPayModal(${Number(r.client_id)}, '${zyEsc(payAnchorWs)}')">
             <i class="fas fa-money-bill-wave"></i> Pay Now
           </button>`
        : `<span class="zy-cpt-badge" style="background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;" title="Saved in member's Old Pending record until accumulated unpaid reaches target"><i class="fas fa-lock"></i> Held in Record</span>`;

      return `
        <tr class="zy-cpt-row ${isWithdrawableBox ? 'is-reached-row' : ''}">
          <td class="zy-cpt-td-client">
            <div class="zy-cpt-client-cell">
              <div class="zy-cpt-avatar ${isWithdrawableBox ? 'is-green' : 'is-blue'}">${zyEsc(initials)}</div>
              <div class="zy-cpt-client-meta">
                <div class="zy-cpt-client-name">${zyEsc(r.username)}</div>
                <div class="zy-cpt-client-sub">
                  <span>${unpaidSmsCnt.toLocaleString()} SMS${unpaidWksCount > 1 ? ` · ${unpaidWksCount} unpaid wks` : ''}</span>
                  ${r.saved_wallet ? `<span class="zy-cpt-wallet-dot">· ${zyEsc(r.saved_method)}</span>` : ''}
                </div>
                ${(r.saved_account_owner || r.saved_wallet) ? `
                  <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-top:3px;">
                    ${r.saved_account_owner ? `<button type="button" class="zy-copy-mini-btn" style="height:20px;padding:0 6px;font-size:10px;" data-copy="${zyEsc(r.saved_account_owner)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)"><i class="far fa-copy"></i> Owner</button>` : ''}
                    ${r.saved_wallet ? `<button type="button" class="zy-copy-mini-btn" style="height:20px;padding:0 6px;font-size:10px;" data-copy="${zyEsc(r.saved_wallet)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)"><i class="far fa-copy"></i> ${zyEsc(r.saved_wallet.length > 14 ? r.saved_wallet.slice(0, 12) + '…' : r.saved_wallet)}</button>` : ''}
                  </div>` : ''}
              </div>
            </div>
          </td>
          <td style="white-space:nowrap;padding:8px 10px;">
            <div style="font-size:11.5px;font-weight:700;color:#0f172a;font-family:'JetBrains Mono',monospace;">${zyEsc(r.week_start)}</div>
            <div style="font-size:10.5px;color:#64748b;font-family:'JetBrains Mono',monospace;">&rarr; ${zyEsc(r.week_end)}</div>
            ${breakdownHtml}
          </td>
          ${daysCells}
          <td class="zy-cpt-td-total">
            <div class="zy-cpt-total-amt ${isWithdrawableBox ? 'is-green' : ''}">${zyCptFmtPkr(selfUnpaid)}</div>
            <div class="zy-cpt-day-sms">${unpaidSmsCnt.toLocaleString()} SMS</div>
          </td>
          <td class="zy-cpt-td-status">${statusHtml}</td>
          <td class="zy-cpt-td-act">${actionHtml}</td>
        </tr>`;
    };

    root.innerHTML = `
      ${window.zyAgtClientPayHubBar('old', { holdCount: heldClientsCount })}
      <div class="zy-cpt-header">
        <div class="zy-cpt-header-left">
          <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span><i class="fas fa-clock-rotate-left" style="color:#d97706;"></i> Old Pending Tracker (Last 1 Month)</span>
            <span class="zy-cpt-live-chip">
              <span class="zy-cpt-pulse"></span>
              Unpaid Only &middot; Withdrawable &amp; Carrying
            </span>
          </div>
          <div class="page-subtitle">
            Completed weeks (<strong>${zyEsc(d.old_range?.from_ymd || '')}</strong> to <strong>${zyEsc(d.old_range?.to_ymd || '')}</strong>) &middot; Paid members hidden &middot; Current live week stays isolated in Live Tracker &middot; Updated ${zyEsc(lastSyncStr)}
          </div>
        </div>
        <div class="zy-cpt-header-controls">
          ${modeTabsHtml}
          <button type="button" class="btn btn-primary btn-sm" onclick="zyCptFetchAndRender('old', false)">
            <i class="fas fa-rotate"></i> Refresh
          </button>
        </div>
      </div>

      <div class="zy-cpt-toolbar-card">
        <div class="zy-cpt-target-group">
          <div class="zy-cpt-target-icon"><i class="fas fa-flag-checkered"></i></div>
          <div class="zy-cpt-target-fields">
            <label class="zy-lbl" for="cpt-target-input" style="margin:0 0 3px;">Withdrawable Target (PKR)</label>
            <div class="zy-cpt-target-input-row">
              <div class="zy-cpt-rs-wrap">
                <span class="zy-cpt-rs-prefix">Rs.</span>
                <input type="number" id="cpt-target-input" class="zy-input zy-crs-num" min="0" step="50" value="${target}" placeholder="1500">
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="cpt-save-target-btn" onclick="zyCptSaveTarget()">
                <i class="fas fa-check"></i> Save Target
              </button>
            </div>
            <div class="zy-cpt-target-hint">Members reaching ${zyCptFmtPkr(target)} appear in the <strong>Top (Withdrawable)</strong> box; unpaid balances below ${zyCptFmtPkr(target)} carry forward in the <strong>Bottom (Non-Withdrawable)</strong> record.</div>
          </div>
        </div>
        <div class="zy-cpt-search-group">
          <div class="zy-cpt-search-wrap">
            <i class="fas fa-magnifying-glass"></i>
            <input type="text" id="cpt-search-input" class="zy-input" value="${zyEsc(window._zyCptState.search)}" placeholder="Search client username…" oninput="zyCptOnSearch(this.value)">
          </div>
          <button type="button" class="btn btn-outline btn-sm" style="border-color:#d97706;color:#b45309;" onclick="zyCptOpenHoldModal()">
            <i class="fas fa-pause-circle"></i> Hold Week / Dates
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('client-payment-requests')">
            <i class="fas fa-money-bill-transfer"></i> Requests Queue
          </button>
        </div>
      </div>

      ${heldClientsCount > 0 ? `
        <div style="margin-bottom:14px;padding:10px 14px;border-radius:10px;background:#fef2f2;border:1px solid #fca5a5;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:12.5px;color:#991b1b;">
          <div><i class="fas fa-pause-circle"></i> <strong>${heldClientsCount} Hold Client${heldClientsCount > 1 ? 's' : ''}</strong> (${zyCptFmtPkr(d.total_held_pkr || 0)}) hidden from Old Pending until released.</div>
          <button type="button" class="btn btn-outline btn-xs" style="border-color:#dc2626;color:#b91c1c;background:#fff;font-weight:700;" onclick="zyCptSwitchMode('hold')">
            <i class="fas fa-users-slash"></i> Open Hold Clients (${heldClientsCount})
          </button>
        </div>` : ''}

      <div class="zy-cpt-kpi-grid">
        <div class="zy-cpt-kpi is-green">
          <div class="zy-cpt-kpi-lbl">Withdrawable (Ready to Pay)</div>
          <div class="zy-cpt-kpi-val">${zyCptFmtPkr(withdrawableTotal)}</div>
          <div class="zy-cpt-kpi-sub">${withdrawableVisible.length} Member(s) met ${zyCptFmtPkr(target)} rule</div>
        </div>
        <div class="zy-cpt-kpi is-blue">
          <div class="zy-cpt-kpi-lbl">Non-Withdrawable (Below Rule)</div>
          <div class="zy-cpt-kpi-val">${zyCptFmtPkr(nonWithdrawableTotal)}</div>
          <div class="zy-cpt-kpi-sub">${nonWithdrawableVisible.length} Member(s) accumulating</div>
        </div>
        <div class="zy-cpt-kpi is-teal">
          <div class="zy-cpt-kpi-lbl">Withdrawable Target</div>
          <div class="zy-cpt-kpi-val">${zyCptFmtPkr(target)}</div>
          <div class="zy-cpt-kpi-sub">Current Live Week stays in Command 1</div>
        </div>
      </div>

      <div class="zy-cpt-box is-reached">
        <div class="zy-cpt-box-head">
          <div class="zy-cpt-box-title-wrap">
            <div class="zy-cpt-box-icon is-green"><i class="fas fa-money-bill-wave"></i></div>
            <div>
              <div class="zy-cpt-box-title">
                1. Withdrawable Old Pending (${zyEsc(d.old_range?.from_ymd || '')} &rarr; ${zyEsc(d.old_range?.to_ymd || '')})
                <span class="zy-cpt-count-badge is-green">${withdrawableVisible.length}</span>
              </div>
              <div class="zy-cpt-box-sub">Members whose unpaid completed balance meets ${zyCptFmtPkr(target)} rule — ready for payout</div>
            </div>
          </div>
          <div class="zy-cpt-box-totals">
            <div class="zy-cpt-box-stat"><span>Withdrawable Total</span><strong style="color:#059669;">${zyCptFmtPkr(withdrawableTotal)}</strong></div>
          </div>
        </div>
        <div class="zy-cpt-box-body">
          ${withdrawableVisible.length > 0 ? `
            <div class="zy-cpt-table-scroll">
              <table class="zy-cpt-table">
                <thead>
                  <tr>
                    <th class="zy-cpt-th-client">Member</th>
                    <th style="text-align:left;padding:8px 10px;font-size:11px;font-weight:700;color:#475569;">Unpaid Weeks</th>
                    ${oldDayHeadersHtml}
                    <th class="zy-cpt-th-total">Withdrawable</th>
                    <th class="zy-cpt-th-status">Status</th>
                    <th class="zy-cpt-th-act">Action</th>
                  </tr>
                </thead>
                <tbody>${withdrawableVisible.map(r => buildOldRow(r, true)).join('')}</tbody>
              </table>
            </div>
          ` : `
            <div class="zy-cpt-empty">
              <i class="fas fa-circle-check"></i>
              <div>
                <strong>No withdrawable old balances right now</strong>
                <span>Members reaching ${zyCptFmtPkr(target)} in completed weeks will appear at the top here.</span>
              </div>
            </div>
          `}
        </div>
      </div>

      <div class="zy-cpt-box is-tracking">
        <div class="zy-cpt-box-head">
          <div class="zy-cpt-box-title-wrap">
            <div class="zy-cpt-box-icon is-blue"><i class="fas fa-hourglass-half"></i></div>
            <div>
              <div class="zy-cpt-box-title">
                2. Non-Withdrawable Old Pending (Accumulated Below ${zyCptFmtPkr(target)})
                <span class="zy-cpt-count-badge is-blue">${nonWithdrawableVisible.length}</span>
              </div>
              <div class="zy-cpt-box-sub">Unpaid completed balances below rule — saved per member and combined automatically until withdrawable</div>
            </div>
          </div>
          <div class="zy-cpt-box-totals">
            <div class="zy-cpt-box-stat"><span>Held Unpaid</span><strong style="color:#4338ca;">${zyCptFmtPkr(nonWithdrawableTotal)}</strong></div>
          </div>
        </div>
        <div class="zy-cpt-box-body">
          ${nonWithdrawableVisible.length > 0 ? `
            <div class="zy-cpt-table-scroll">
              <table class="zy-cpt-table">
                <thead>
                  <tr>
                    <th class="zy-cpt-th-client">Member</th>
                    <th style="text-align:left;padding:8px 10px;font-size:11px;font-weight:700;color:#475569;">Unpaid Weeks</th>
                    ${oldDayHeadersHtml}
                    <th class="zy-cpt-th-total">Accumulated Unpaid</th>
                    <th class="zy-cpt-th-status">Status</th>
                    <th class="zy-cpt-th-act">Action</th>
                  </tr>
                </thead>
                <tbody>${nonWithdrawableVisible.map(r => buildOldRow(r, false)).join('')}</tbody>
              </table>
            </div>
          ` : `
            <div class="zy-cpt-empty">
              <i class="fas fa-users"></i>
              <div>
                <strong>No non-withdrawable pending records</strong>
                <span>Unpaid weeks below ${zyCptFmtPkr(target)} automatically carry into this record every Sunday UTC close.</span>
              </div>
            </div>
          `}
        </div>
      </div>`;
  } else {
    // COMMAND 1: LIVE TRACKER (Current Mon–Sun UTC Week · Strictly Current Week Only, Unpayable Early)
    const days = Array.isArray(d.days) ? d.days : [];
    const reachedAll = Array.isArray(d.reached_clients) ? d.reached_clients : [];
    const trackingAll = Array.isArray(d.tracking_clients) ? d.tracking_clients : [];
    const reached = reachedAll.filter(r => matchSearch(r));
    const tracking = trackingAll.filter(r => matchSearch(r) && (!hideZero || Number(r.this_week_only_pkr || 0) > 0));

    const sumR = d.summary?.reached || {};
    const sumT = d.summary?.tracking || {};
    const sumO = d.summary?.overall || {};

    const dayHeadersHtml = days.map(day => `
      <th class="zy-cpt-th-day ${day.is_today ? 'is-today' : ''} ${day.is_future ? 'is-future' : ''}">
        <div class="zy-cpt-th-day-name">${zyEsc(day.label)}${day.is_today ? ' <span class="zy-cpt-today-dot" title="Today (Live)"></span>' : ''}</div>
        <div class="zy-cpt-th-day-date">${zyEsc(day.short_date)}</div>
      </th>`).join('');

    const buildLiveRow = (r, isTopBox) => {
      const initials = String(r.username || 'C').slice(0, 2).toUpperCase();
      const daysCells = days.map((day, idx) => `
        <td class="zy-cpt-td-day ${day.is_today ? 'is-today' : ''} ${day.is_future ? 'is-future' : ''}">
          ${zyCptFmtDayCell(r.days_pkr?.[idx], r.days_sms?.[idx])}
        </td>`).join('');

      const pct = Math.min(100, Math.max(0, Number(r.progress_pct || 0)));

      const statusHtml = isTopBox
        ? `<span class="zy-cpt-badge is-ready"><i class="fas fa-bolt"></i> Target Hit (Live)</span>
           <div class="zy-cpt-sub-note">This Week: <strong>${zyCptFmtPkr(r.this_week_only_pkr)}</strong></div>`
        : `<div class="zy-cpt-prog-wrap">
             <div class="zy-cpt-prog-meta">
               <span>${Number(r.progress_pct || 0).toFixed(1)}%</span>
               <span>${target > 0 ? `${zyCptFmtPkr(r.remaining_to_target_pkr)} left` : 'Tracking'}</span>
             </div>
             <div class="zy-cpt-prog-track"><div class="zy-cpt-prog-fill" style="width:${pct}%;"></div></div>
           </div>`;

      // Strictly current week only; prior pending balances live separately in Old Pending.
      const actionHtml = `
        <span class="zy-cpt-badge" style="background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;" title="Live week payments roll into Old Pending after Sunday closes">
          <i class="fas fa-lock"></i> Live Locked
        </span>`;

      const displayTotalAmt = Number(r.this_week_only_pkr ?? r.week_total_pkr ?? 0);
      const totalSubHtml = isTopBox
        ? (r.over_target_pkr > 0 ? `<div class="zy-cpt-over-tag">+${zyCptFmtPkr(r.over_target_pkr)} over target</div>` : `<div class="zy-cpt-over-tag">Target hit (${Number(r.progress_pct || 100).toFixed(0)}%)</div>`)
        : `<div class="zy-cpt-day-sms">${Number(r.week_sms_count || 0).toLocaleString()} SMS</div>`;

      return `
        <tr class="zy-cpt-row ${isTopBox ? 'is-reached-row' : ''}">
          <td class="zy-cpt-td-client">
            <div class="zy-cpt-client-cell">
              <div class="zy-cpt-avatar ${isTopBox ? 'is-green' : 'is-blue'}">${zyEsc(initials)}</div>
              <div class="zy-cpt-client-meta">
                <div class="zy-cpt-client-name">${zyEsc(r.username)}</div>
                <div class="zy-cpt-client-sub">
                  <span>${Number(r.week_sms_count || 0).toLocaleString()} SMS</span>
                  ${Number(r.held_pkr || 0) > 0.01 ? `<span style="color:#b45309;font-weight:700;">· Hold ${zyCptFmtPkr(r.held_pkr)}</span>` : ''}
                  ${r.saved_wallet ? `<span class="zy-cpt-wallet-dot">· ${zyEsc(r.saved_method)}</span>` : ''}
                </div>
              </div>
            </div>
          </td>
          ${daysCells}
          <td class="zy-cpt-td-total">
            <div class="zy-cpt-total-amt ${isTopBox ? 'is-green' : ''}">${zyCptFmtPkr(displayTotalAmt)}</div>
            ${totalSubHtml}
          </td>
          <td class="zy-cpt-td-status">${statusHtml}</td>
          <td class="zy-cpt-td-act">${actionHtml}</td>
        </tr>`;
    };

    const buildLiveFooter = (list, label) => {
      const daySums = [0, 0, 0, 0, 0, 0, 0];
      let totPkr = 0;
      let totSms = 0;
      for (const r of list) {
        for (let i = 0; i < 7; i++) daySums[i] += Number(r.days_pkr?.[i] || 0);
        totPkr += Number(r.this_week_only_pkr ?? r.week_total_pkr ?? 0);
        totSms += Number(r.week_sms_count || 0);
      }
      return `
        <tfoot>
          <tr class="zy-cpt-tfoot-row">
            <td class="zy-cpt-td-client"><strong>${zyEsc(label)} (${list.length})</strong></td>
            ${daySums.map((v, i) => `<td class="zy-cpt-td-day ${days[i]?.is_today ? 'is-today' : ''}"><strong>${v > 0 ? v.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—'}</strong></td>`).join('')}
            <td class="zy-cpt-td-total"><strong>${zyCptFmtPkr(totPkr)}</strong><div class="zy-cpt-day-sms">${totSms.toLocaleString()} SMS</div></td>
            <td class="zy-cpt-td-status"></td>
            <td class="zy-cpt-td-act"></td>
          </tr>
        </tfoot>`;
    };

    root.innerHTML = `
      ${window.zyAgtClientPayHubBar('live', { holdCount: heldClientsCount })}
      <div class="zy-cpt-header">
        <div class="zy-cpt-header-left">
          <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span><i class="fas fa-bullseye" style="color:#059669;"></i> Client Live Payment Tracker</span>
            <span class="zy-cpt-live-chip ${window._zyCptState.autoLive ? 'is-live' : ''}">
              <span class="zy-cpt-pulse"></span>
              LIVE &middot; Current Week Only (Unpayable)
            </span>
          </div>
          <div class="page-subtitle">
            Current Mon–Sun UTC: <strong>${zyEsc(d.week_start)}</strong> to <strong>${zyEsc(d.week_end)}</strong> &middot; Current working week only (moves to Old Pending automatically when week finishes) &middot; Updated ${zyEsc(lastSyncStr)}
          </div>
        </div>
        <div class="zy-cpt-header-controls">
          ${modeTabsHtml}
          <button type="button" class="btn ${window._zyCptState.autoLive ? 'btn-success' : 'btn-outline'} btn-sm" onclick="zyCptToggleAutoLive()" title="Toggle 15s automatic live tracking">
            <i class="fas fa-tower-broadcast"></i> ${window._zyCptState.autoLive ? 'Live: ON' : 'Live: OFF'}
          </button>
          <button type="button" class="btn btn-primary btn-sm" onclick="zyCptFetchAndRender('live', false)">
            <i class="fas fa-rotate"></i> Refresh
          </button>
        </div>
      </div>

      <div class="zy-cpt-toolbar-card">
        <div class="zy-cpt-target-group">
          <div class="zy-cpt-target-icon"><i class="fas fa-flag-checkered"></i></div>
          <div class="zy-cpt-target-fields">
            <label class="zy-lbl" for="cpt-target-input" style="margin:0 0 3px;">Per-Client Weekly Target (PKR)</label>
            <div class="zy-cpt-target-input-row">
              <div class="zy-cpt-rs-wrap">
                <span class="zy-cpt-rs-prefix">Rs.</span>
                <input type="number" id="cpt-target-input" class="zy-input zy-crs-num" min="0" step="50" value="${target}" placeholder="1500">
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="cpt-save-target-btn" onclick="zyCptSaveTarget()">
                <i class="fas fa-check"></i> Save Target
              </button>
            </div>
            <div class="zy-cpt-target-hint">Current working week shows live Mon–Sun traffic only. Completed weeks move to <strong>Old Pending (Last 1 Month)</strong> automatically every Monday UTC.</div>
          </div>
        </div>
        <div class="zy-cpt-search-group">
          <div class="zy-cpt-search-wrap">
            <i class="fas fa-magnifying-glass"></i>
            <input type="text" id="cpt-search-input" class="zy-input" value="${zyEsc(window._zyCptState.search)}" placeholder="Search client username…" oninput="zyCptOnSearch(this.value)">
          </div>
          <button type="button" class="btn btn-outline btn-sm" style="border-color:#d97706;color:#b45309;" onclick="zyCptOpenHoldModal()">
            <i class="fas fa-pause-circle"></i> Hold Week / Dates
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('client-payment-requests')">
            <i class="fas fa-money-bill-transfer"></i> Requests Queue
          </button>
        </div>
      </div>

      ${zyCptRenderActiveHoldsPanel(d)}

      <div class="zy-cpt-kpi-grid">
        <div class="zy-cpt-kpi is-green">
          <div class="zy-cpt-kpi-lbl">Target Reached (Current Week)</div>
          <div class="zy-cpt-kpi-val">${reached.length} <span class="zy-cpt-kpi-unit">Members</span></div>
          <div class="zy-cpt-kpi-sub">${zyCptFmtPkr(sumR.week_total_pkr)} · ${Number(sumR.week_sms_count || 0).toLocaleString()} SMS</div>
        </div>
        <div class="zy-cpt-kpi is-blue">
          <div class="zy-cpt-kpi-lbl">Tracking Below Target</div>
          <div class="zy-cpt-kpi-val">${tracking.length} <span class="zy-cpt-kpi-unit">Members</span></div>
          <div class="zy-cpt-kpi-sub">${zyCptFmtPkr(sumT.week_total_pkr)} · ${Number(sumT.week_sms_count || 0).toLocaleString()} SMS</div>
        </div>
        <div class="zy-cpt-kpi is-teal">
          <div class="zy-cpt-kpi-lbl">Current Week Live Total</div>
          <div class="zy-cpt-kpi-val">${zyCptFmtPkr(sumO.week_total_pkr || 0)}</div>
          <div class="zy-cpt-kpi-sub">${Number(sumO.week_sms_count || 0).toLocaleString()} SMS · Locked until Sun UTC</div>
        </div>
      </div>

      <div class="zy-cpt-box is-reached">
        <div class="zy-cpt-box-head">
          <div class="zy-cpt-box-title-wrap">
            <div class="zy-cpt-box-icon is-green"><i class="fas fa-trophy"></i></div>
            <div>
              <div class="zy-cpt-box-title">
                Target Reached (${target > 0 ? '≥ ' + zyCptFmtPkr(target) : 'Active'}) — Current Week Live
                <span class="zy-cpt-count-badge is-green">${reached.length}</span>
              </div>
              <div class="zy-cpt-box-sub">Live earnings for current Mon–Sun week · Payout unlocks in Old Pending once the week finishes on Sunday UTC</div>
            </div>
          </div>
          <div class="zy-cpt-box-totals">
            <div class="zy-cpt-box-stat"><span>Live Box Total</span><strong>${zyCptFmtPkr(sumR.week_total_pkr)}</strong></div>
          </div>
        </div>
        <div class="zy-cpt-box-body">
          ${reached.length > 0 ? `
            <div class="zy-cpt-table-scroll">
              <table class="zy-cpt-table">
                <thead>
                  <tr>
                    <th class="zy-cpt-th-client">Member</th>
                    ${dayHeadersHtml}
                    <th class="zy-cpt-th-total">Week Total</th>
                    <th class="zy-cpt-th-status">Live Status</th>
                    <th class="zy-cpt-th-act">Action</th>
                  </tr>
                </thead>
                <tbody>${reached.map(r => buildLiveRow(r, true)).join('')}</tbody>
                ${buildLiveFooter(reached, 'Top Box Total')}
              </table>
            </div>
          ` : `
            <div class="zy-cpt-empty">
              <i class="fas fa-bullseye"></i>
              <div>
                <strong>No clients have reached ${zyCptFmtPkr(target)} yet this week</strong>
                <span>As soon as any member's current Mon–Sun API earnings reach ${zyCptFmtPkr(target)}, they appear here.</span>
              </div>
            </div>
          `}
        </div>
      </div>

      <div class="zy-cpt-box is-tracking">
        <div class="zy-cpt-box-head">
          <div class="zy-cpt-box-title-wrap">
            <div class="zy-cpt-box-icon is-blue"><i class="fas fa-chart-line"></i></div>
            <div>
              <div class="zy-cpt-box-title">
                Live Member Tracking (${target > 0 ? '< ' + zyCptFmtPkr(target) : 'All Members'})
                <span class="zy-cpt-count-badge is-blue">${tracking.length}</span>
              </div>
              <div class="zy-cpt-box-sub">Daily Mon–Sun API earnings countdown for current live week</div>
            </div>
          </div>
          <div class="zy-cpt-box-totals">
            <label class="zy-cpt-hidezero-lbl">
              <input type="checkbox" ${hideZero ? 'checked' : ''} onchange="zyCptToggleHideZero(this.checked)">
              <span>Hide Rs. 0</span>
            </label>
            <div class="zy-cpt-box-stat"><span>Box Total</span><strong>${zyCptFmtPkr(sumT.week_total_pkr)}</strong></div>
          </div>
        </div>
        <div class="zy-cpt-box-body">
          ${tracking.length > 0 ? `
            <div class="zy-cpt-table-scroll">
              <table class="zy-cpt-table">
                <thead>
                  <tr>
                    <th class="zy-cpt-th-client">Member</th>
                    ${dayHeadersHtml}
                    <th class="zy-cpt-th-total">Week Total</th>
                    <th class="zy-cpt-th-status">Target Progress</th>
                    <th class="zy-cpt-th-act">Action</th>
                  </tr>
                </thead>
                <tbody>${tracking.map(r => buildLiveRow(r, false)).join('')}</tbody>
                ${buildLiveFooter(tracking, 'Tracking Box Total')}
              </table>
            </div>
          ` : `
            <div class="zy-cpt-empty">
              <i class="fas fa-users"></i>
              <div>
                <strong>${searchQ ? 'No matching clients in tracking box' : (hideZero ? 'No active below-target clients (Rs. 0 hidden)' : 'All members have reached the weekly target!')}</strong>
                <span>${hideZero ? 'Uncheck "Hide Rs. 0" to view all downline members.' : 'Every client meeting the target is listed in the Top Box above.'}</span>
              </div>
            </div>
          `}
        </div>
      </div>`;
  }

  root.querySelectorAll('.zy-cpt-table-scroll').forEach((el, idx) => {
    if (prevScrolls[idx]) el.scrollLeft = prevScrolls[idx];
  });
  if (activeElId) {
    const el = document.getElementById(activeElId);
    if (el) {
      el.focus();
      if (activeSelStart !== null && typeof el.setSelectionRange === 'function') {
        try { el.setSelectionRange(activeSelStart, activeSelStart); } catch (_) {}
      }
    }
  }
}

window.zyCptSwitchMode = function(mode) {
  window._zyCptState.mode = (mode === 'old' || mode === 'hold') ? mode : 'live';
  zyCptFetchAndRender(window._zyCptState.mode, false);
};

window.zyCptToggleAutoLive = function() {
  window._zyCptState.autoLive = !window._zyCptState.autoLive;
  if (window._zyCptState.autoLive) window.zyCptStartLiveTimer();
  else window.zyCptStopLiveTimer();
  zyCptRender(false);
};

window.zyCptToggleHideZero = function(checked) {
  window._zyCptState.hideZero = Boolean(checked);
  zyCptRender(false);
};

window.zyCptTogglePaidArchive = function() {
  window._zyCptState.showPaidArchive = !window._zyCptState.showPaidArchive;
  zyCptRender(false);
};

window.zyCptOnSearch = function(val) {
  window._zyCptState.search = String(val || '');
  zyCptRender(true);
};

window.zyCptSaveTarget = async function() {
  const inp = document.getElementById('cpt-target-input');
  const val = parseFloat(inp?.value);
  if (isNaN(val) || val < 0) {
    toast('Enter a valid PKR target (0 or positive amount)', 'error');
    return;
  }
  const btn = document.getElementById('cpt-save-target-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  try {
    const res = await apiFetch('/api/agent/client-payment-tracker/target', {
      method: 'PUT',
      body: JSON.stringify({ target_pkr: val })
    });
    if (res && res.success) {
      toast(`Client weekly target updated to ${zyCptFmtPkr(res.target_pkr)}`, 'success');
      await zyCptFetchAndRender(window._zyCptState.mode, false);
    } else {
      toast(res?.error || 'Failed to update target', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to update target', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Save Target'; }
  }
};

window.zyCptOpenHoldModal = function() {
  const d = window._zyCptState.data || {};
  const curWs = String(d.current_week_start || d.week_start || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const addDays = (ymd, delta) => {
    const dt = new Date(`${ymd}T00:00:00Z`);
    if (isNaN(dt.getTime())) return ymd;
    dt.setUTCDate(dt.getUTCDate() + delta);
    return dt.toISOString().slice(0, 10);
  };
  const snapMon = (ymd) => {
    const dt = new Date(`${ymd}T00:00:00Z`);
    if (isNaN(dt.getTime())) return ymd;
    const off = (dt.getUTCDay() + 6) % 7;
    dt.setUTCDate(dt.getUTCDate() - off);
    return dt.toISOString().slice(0, 10);
  };
  const baseMon = snapMon(curWs);
  const weekPresets = [];
  for (let i = 0; i < 6; i++) {
    const ws = addDays(baseMon, -7 * i);
    const we = addDays(ws, 6);
    const lbl = i === 0 ? `Current Week (${ws} → ${we})` : (i === 1 ? `Last Week (${ws} → ${we})` : `${ws} → ${we}`);
    weekPresets.push(`<option value="${ws}|${we}">${zyEsc(lbl)}</option>`);
  }
  const defaultWs = addDays(baseMon, -7);
  const defaultWe = addDays(defaultWs, 6);

  const clientMap = new Map();
  for (const r of [...(d.old_pending_items || []), ...(d.reached_clients || []), ...(d.tracking_clients || [])]) {
    if (r && r.client_id) clientMap.set(Number(r.client_id), String(r.username || `Client #${r.client_id}`));
  }
  const clientOpts = Array.from(clientMap.entries())
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([cid, uname]) => `<option value="${cid}">${zyEsc(uname)}</option>`)
    .join('');

  openModal('Hold Payment Week / Date Range', `
    <div style="font-size:12px;color:var(--sp-text-muted,#475569);margin-bottom:12px;padding:9px 11px;border-radius:8px;background:#fffbeb;border:1px solid #fcd34d;">
      <i class="fas fa-info-circle" style="color:#d97706;"></i>
      Only earnings inside the selected <strong>From &rarr; To</strong> dates will be held separately on each client's dashboard. Earlier and newer working weeks keep running normally toward target and payout.
    </div>
    <form onsubmit="zyCptSubmitHold(event)">
      <div class="form-group" style="margin-bottom:10px;">
        <label class="form-label">Quick Week Select (Mon–Sun)</label>
        <select class="form-control" id="zy-cpt-hold-preset" onchange="zyCptApplyHoldPreset(this.value)">
          <option value="">-- Custom Dates Below --</option>
          ${weekPresets.join('')}
        </select>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">From Date *</label>
          <input type="date" id="zy-cpt-hold-from" class="form-control" value="${defaultWs}" required>
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">To Date *</label>
          <input type="date" id="zy-cpt-hold-to" class="form-control" value="${defaultWe}" required>
        </div>
      </div>
      <div class="form-group" style="margin-bottom:10px;">
        <label class="form-label">Apply Hold To</label>
        <select id="zy-cpt-hold-client" class="form-control">
          <option value="all">All My Clients (Entire Week Pending)</option>
          ${clientOpts}
        </select>
      </div>
      <div class="form-group" style="margin-bottom:14px;">
        <label class="form-label">Reason / Note (shown to client)</label>
        <input type="text" id="zy-cpt-hold-reason" class="form-control" maxlength="200" placeholder="e.g. Week payment delayed / Pending provider settlement">
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" id="zy-cpt-hold-submit-btn" class="btn btn-primary" style="background:#d97706;border-color:#d97706;">
          <i class="fas fa-pause-circle"></i> Place Payment Hold
        </button>
      </div>
    </form>
  `);
};

window.zyCptApplyHoldPreset = function(val) {
  if (!val || !val.includes('|')) return;
  const [fromYmd, toYmd] = val.split('|');
  const f = document.getElementById('zy-cpt-hold-from');
  const t = document.getElementById('zy-cpt-hold-to');
  if (f) f.value = fromYmd;
  if (t) t.value = toYmd;
};

window.zyCptSubmitHold = async function(ev) {
  ev.preventDefault();
  const date_from = document.getElementById('zy-cpt-hold-from')?.value || '';
  const date_to = document.getElementById('zy-cpt-hold-to')?.value || '';
  const client_id = document.getElementById('zy-cpt-hold-client')?.value || 'all';
  const reason = (document.getElementById('zy-cpt-hold-reason')?.value || '').trim();
  if (!date_from || !date_to) { toast('Select both From and To dates', 'warning'); return; }
  if (date_from > date_to) { toast('From Date must be on or before To Date', 'warning'); return; }
  const btn = document.getElementById('zy-cpt-hold-submit-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving…'; }
  try {
    const res = await apiFetch('/api/agent/payment-holds', {
      method: 'POST',
      body: JSON.stringify({ date_from, date_to, client_id, reason })
    });
    if (res && res.success) {
      closeModal();
      toast(`Payment hold placed for ${date_from} → ${date_to} (${zyCptFmtPkr(res.hold?.held_amount_pkr || 0)} held)`, 'success');
      await zyCptFetchAndRender(window._zyCptState.mode, false);
    } else {
      toast(res?.error || 'Could not place payment hold', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to place payment hold', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-pause-circle"></i> Place Payment Hold'; }
  }
};

window.zyCptReleaseHold = async function(holdId) {
  if (!holdId) return;
  try {
    const res = await apiFetch(`/api/agent/payment-holds/${Number(holdId)}/release`, { method: 'POST' });
    if (res && res.success) {
      toast('Payment hold released — balance returned to normal payable pool', 'success');
      await zyCptFetchAndRender(window._zyCptState.mode, false);
    } else {
      toast(res?.error || 'Failed to release hold', 'error');
    }
  } catch (err) {
    toast(err?.message || 'Failed to release hold', 'error');
  }
};

window._zyCptFindClient = function(clientId, weekStart = null) {
  const d = window._zyCptState.data;
  if (!d) return null;
  const cid = Number(clientId);
  const pools = [
    ...(Array.isArray(d.old_withdrawable_items) ? d.old_withdrawable_items : []),
    ...(Array.isArray(d.old_non_withdrawable_items) ? d.old_non_withdrawable_items : []),
    ...(Array.isArray(d.old_pending_items) ? d.old_pending_items : [])
  ];
  if (pools.length) {
    const match = pools.find(r => Number(r.client_id) === cid && (!weekStart || r.pay_week_start === weekStart || r.week_start === weekStart))
      || pools.find(r => Number(r.client_id) === cid);
    if (match) return match;
  }
  return (d.reached_clients || []).find(r => Number(r.client_id) === cid)
    || (d.tracking_clients || []).find(r => Number(r.client_id) === cid)
    || null;
};

window.zyCptOpenPayModal = function(clientId, weekStart = null) {
  const d = window._zyCptState.data;
  if (!d || d.is_current_week || d.mode === 'live') {
    toast('Current live week cannot be paid early. Switch to Old Pending after Sunday closes.', 'error');
    return;
  }
  const r = window._zyCptFindClient(clientId, weekStart);
  if (!r) return;

  const isCombinedOld = Boolean(d.mode === 'old' || r.is_combined_client);
  const payWeekStart = String(r.pay_week_start || weekStart || r.week_start || d.week_start || '').trim();
  const rangeStart = String(r.week_start || payWeekStart || '').trim();
  const rangeEnd = String(r.week_end || d.week_end || '').trim();
  const pendingReqs = (Array.isArray(r.pending_requests) ? r.pending_requests : [])
    .filter(pr => pr && String(pr.status || '').toLowerCase() !== 'hold_pending' && !pr.hold_id);
  const firstPending = pendingReqs[0] || null;
  const totalNonHeldUnpaid = Math.max(0, Math.round(Number(r.week_remaining_unpaid_pkr || 0) * 100) / 100);
  const defaultAmt = totalNonHeldUnpaid;

  if (totalNonHeldUnpaid <= 0.01) {
    toast('No non-held payable balance available for this client. Held weeks stay in Hold Clients until released.', 'warning');
    return;
  }

  const methods = ['Bank Transfer (IBAN)', 'JazzCash', 'Easypaisa', 'SadaPay / NayaPay', 'Cash / Direct'];
  const savedMethod = methods.includes(firstPending?.method) ? firstPending.method : (methods.includes(r.saved_method) ? r.saved_method : 'Bank Transfer (IBAN)');
  const savedOwner = String(firstPending?.account_owner || r.saved_account_owner || '').trim();
  const savedWallet = String(firstPending?.wallet || r.saved_wallet || '').trim();

  const wksList = Array.isArray(r.weeks_breakdown) ? r.weeks_breakdown : [];
  const unpaidWks = wksList.filter(w => !w.is_held && Number(w.remaining_unpaid_pkr || 0) > 0.01);
  const wksSummaryText = unpaidWks.length > 0
    ? unpaidWks.map(w => `${w.week_start} → ${w.week_end}`).join(' + ')
    : `${rangeStart} → ${rangeEnd}`;
  const wksDetailHtml = unpaidWks.length > 0 ? `
    <div style="margin-bottom:10px;padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;font-size:11.5px;">
      <div style="font-weight:700;color:#166534;margin-bottom:4px;"><i class="fas fa-calendar-check"></i> Non-Held Week${unpaidWks.length > 1 ? 's' : ''} Included (${unpaidWks.length}):</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">
        ${unpaidWks.map(w => `<span style="padding:2px 7px;background:#dcfce7;color:#14532d;border:1px solid #86efac;border-radius:5px;font-weight:700;">${zyEsc(w.week_start)} → ${zyEsc(w.week_end)}: ${zyCptFmtPkr(w.remaining_unpaid_pkr)}</span>`).join('')}
      </div>
      ${r.has_separate_hold ? `<div style="margin-top:6px;font-size:11px;color:#92400e;"><i class="fas fa-pause-circle"></i> This client also has separate Held week(s) — they are <strong>NOT included</strong> here and stay safe in <strong>Hold Clients</strong>.</div>` : ''}
    </div>` : '';

  const pendingAutoNote = pendingReqs.length > 0 ? `
    <div style="margin-bottom:10px;padding:9px 11px;background:#eff6ff;border:1px solid #93c5fd;border-radius:8px;font-size:12px;color:#1e3a8a;">
      <div style="font-weight:800;margin-bottom:3px;">
        <i class="fas fa-circle-check" style="color:#2563eb;"></i> Auto-Settle Enabled (${pendingReqs.length} Pending Request${pendingReqs.length > 1 ? 's' : ''})
      </div>
      <div>Paying here will <strong>automatically clear &amp; mark PAID</strong>: ${pendingReqs.map(pr => `<strong>#${Number(pr.id)}</strong> (${zyCptFmtPkr(pr.amount_pkr)})`).join(', ')} and send <strong>1 combined receipt</strong> listing all covered week${unpaidWks.length > 1 ? 's' : ''}.</div>
    </div>` : '';

  zyModal(`Pay Old Pending — ${zyEsc(r.username)}`, `
    <input type="hidden" id="cpt-pay-week-start" value="${zyEsc(payWeekStart)}">
    <input type="hidden" id="cpt-pay-scope" value="${isCombinedOld ? 'old_combined' : 'week'}">
    <input type="hidden" id="cpt-pay-range-start" value="${zyEsc(rangeStart)}">
    <input type="hidden" id="cpt-pay-range-end" value="${zyEsc(rangeEnd)}">
    <div class="zy-cpt-modal-summary">
      <div class="zy-cpt-ms-item">
        <span>${unpaidWks.length > 1 ? `Combined (${unpaidWks.length} Weeks)` : 'Completed Week'}</span>
        <strong style="font-size:11.5px;">${zyEsc(wksSummaryText)}</strong>
      </div>
      <div class="zy-cpt-ms-item">
        <span>Withdrawable (Non-Held)</span>
        <strong style="color:#059669;">${zyCptFmtPkr(totalNonHeldUnpaid)}</strong>
      </div>
      <div class="zy-cpt-ms-item">
        <span>Pending Auto-Clear</span>
        <strong style="color:#1d4ed8;">${pendingReqs.length > 0 ? `${pendingReqs.length} Req` : 'None'}</strong>
      </div>
    </div>
    ${wksDetailHtml}
    ${pendingAutoNote}
    <div id="cpt-direct-fields">
      <div class="form-group" style="margin-bottom:10px;">
        <label class="zy-lbl" style="font-weight:600;">Payout Amount (PKR) *</label>
        <input type="number" id="cpt-pay-amount" class="zy-input zy-crs-num" min="1" max="${totalNonHeldUnpaid}" step="0.01" value="${defaultAmt > 0 ? defaultAmt : ''}" style="width:100%;height:38px;" oninput="window.zyPayModalRecalcSubs && window.zyPayModalRecalcSubs('cpt-pay-sub-box')">
        <div class="zy-cpt-quick-fills">
          <button type="button" class="zy-cpt-qf-btn" onclick="document.getElementById('cpt-pay-amount').value='${totalNonHeldUnpaid}';window.zyPayModalRecalcSubs && window.zyPayModalRecalcSubs('cpt-pay-sub-box')">Pay Full Non-Held (${zyCptFmtPkr(totalNonHeldUnpaid)})</button>
        </div>
      </div>
      <div class="form-group" style="margin-bottom:10px;">
        <label class="zy-lbl" style="font-weight:600;">Payment Method</label>
        <select id="cpt-pay-method" class="zy-input" style="width:100%;height:38px;">
          ${methods.map(m => `<option value="${zyEsc(m)}" ${m === savedMethod ? 'selected' : ''}>${zyEsc(m)}</option>`).join('')}
        </select>
      </div>
      ${savedOwner ? `
      <div class="form-group" style="margin-bottom:8px;">
        <label class="zy-lbl" style="font-weight:600;">Account Owner</label>
        <div style="display:flex;align-items:center;gap:8px;padding:7px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;">
          <strong style="flex:1;">${zyEsc(savedOwner)}</strong>
          <button type="button" class="zy-copy-mini-btn" data-copy="${zyEsc(savedOwner)}" onclick="window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)"><i class="far fa-copy"></i> Copy</button>
        </div>
      </div>` : ''}
      <div class="form-group" style="margin-bottom:10px;">
        <label class="zy-lbl" style="font-weight:600;">Client Account / IBAN / Number</label>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="text" id="cpt-pay-wallet" class="zy-input" style="flex:1;height:38px;" value="${zyEsc(savedWallet)}" placeholder="JazzCash / Easypaisa / Bank Account / IBAN">
          ${savedWallet ? `<button type="button" class="zy-copy-mini-btn" style="height:36px;" data-copy="${zyEsc(savedWallet)}" onclick="window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)"><i class="far fa-copy"></i> Copy</button>` : ''}
        </div>
      </div>
    </div>
    <div id="cpt-pay-sub-box"></div>
    <div class="form-group" style="margin-bottom:10px;">
      <label class="zy-lbl" style="font-weight:600;">Transaction Reference / Slip ID (Optional)</label>
      <input type="text" id="cpt-pay-txid" class="zy-input" style="width:100%;height:38px;" placeholder="TRX ID / Bank Reference">
    </div>
    <div class="form-group" style="margin-bottom:4px;">
      <label class="zy-lbl" style="font-weight:600;">Note (Optional)</label>
      <input type="text" id="cpt-pay-notes" class="zy-input" style="width:100%;height:36px;" placeholder="Weekly API settlement note">
    </div>
    <div style="font-size:11.5px;color:#64748b;margin-top:8px;">
      <i class="fas fa-shield-halved" style="color:#059669;"></i> Pays all non-held unpaid weeks listed above in <strong>1 single receipt</strong>. Held weeks, live week &amp; Whitenoise funds remain untouched.
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn btn-success btn-sm" id="btn-cpt-confirm-pay" onclick="zyCptSubmitPay(${Number(r.client_id)})">
      <i class="fas fa-check"></i> Confirm &amp; Mark Paid
    </button>
  `);
  if (typeof window.zyPayModalMountSubscriptions === 'function') {
    window.zyPayModalMountSubscriptions({
      clientId: Number(r.client_id),
      containerId: 'cpt-pay-sub-box',
      confirmBtnId: 'btn-cpt-confirm-pay',
      getGrossAmount: () => Math.max(0, parseFloat(document.getElementById('cpt-pay-amount')?.value || '0') || 0)
    });
  }
};

window.zyCptTogglePayMode = function() {
  if (typeof window.zyPayModalRecalcSubs === 'function') window.zyPayModalRecalcSubs('cpt-pay-sub-box');
};

window.zyCptSubmitPay = async function(clientId) {
  const weekStart = String(document.getElementById('cpt-pay-week-start')?.value || '').trim();
  const payScope = String(document.getElementById('cpt-pay-scope')?.value || '').trim();
  const rangeStart = String(document.getElementById('cpt-pay-range-start')?.value || '').trim();
  const rangeEnd = String(document.getElementById('cpt-pay-range-end')?.value || '').trim();
  const txid = String(document.getElementById('cpt-pay-txid')?.value || '').trim();
  const notes = String(document.getElementById('cpt-pay-notes')?.value || '').trim();
  const amt = parseFloat(document.getElementById('cpt-pay-amount')?.value || '0');
  if (!Number.isFinite(amt) || amt <= 0) {
    toast('Enter a valid positive PKR payout amount', 'error');
    return;
  }
  const subIds = typeof window.zyPayModalGetSelectedSubIds === 'function'
    ? window.zyPayModalGetSelectedSubIds('cpt-pay-sub-box')
    : [];
  const payload = {
    client_id: Number(clientId),
    week_start: weekStart,
    scope: payScope || 'old_combined',
    settle_all_pending: (payScope || 'old_combined') === 'old_combined',
    range_start: rangeStart,
    range_end: rangeEnd,
    amount_pkr: amt,
    method: String(document.getElementById('cpt-pay-method')?.value || 'Bank Transfer (IBAN)').trim(),
    wallet: String(document.getElementById('cpt-pay-wallet')?.value || '').trim(),
    txid,
    notes,
    ...(subIds.length > 0 ? { subscription_card_ids: subIds } : {})
  };

  const btn = document.getElementById('btn-cpt-confirm-pay');
  if (btn) { btn.disabled = true; btn.textContent = 'Processing…'; }
  try {
    const res = await apiFetch('/api/agent/client-payment-tracker/pay', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.success) {
      closeModal();
      const paidAmt = Number(res.payout?.paid_amount_pkr ?? res.payout?.amount_pkr ?? res.payout?.amount ?? payload.amount_pkr ?? 0);
      const ded = Number(res.payout?.subscription_deduction_total_pkr || 0);
      const clearedIds = Array.isArray(res.cleared_request_ids) ? res.cleared_request_ids : [];
      const clearedTxt = clearedIds.length > 0 ? ` · Cleared Req #${clearedIds.join(', #')}` : '';
      toast(ded > 0 ? `Net paid ${zyCptFmtPkr(paidAmt)} (Sub -${zyCptFmtPkr(ded)})${clearedTxt}` : `Client paid ${zyCptFmtPkr(paidAmt)}${clearedTxt}`, 'success');
      await zyCptFetchAndRender(window._zyCptState.mode, false);
    } else {
      toast(res?.error || 'Failed to settle client payout', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Confirm &amp; Mark Paid'; }
    }
  } catch (err) {
    toast(err.message || 'Failed to settle client payout', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Confirm &amp; Mark Paid'; }
  }
};

window.zyCptPrintReceipt = function(clientId, weekStart = null) {
  const r = window._zyCptFindClient(clientId, weekStart);
  if (!r || !r.latest_paid_receipt) return;
  const rec = r.latest_paid_receipt;
  const siteName = (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.site_name) || 'HUMAX SMS';
  const grossAmt = Number(rec.gross_amount_pkr ?? rec.amount_pkr ?? 0);
  const dedTotal = Number(rec.subscription_deduction_total_pkr || 0);
  const netAmt = Number(rec.paid_amount_pkr ?? (grossAmt - dedTotal));
  const deds = Array.isArray(rec.subscription_deductions) ? rec.subscription_deductions : [];
  const dedHtml = dedTotal > 0 ? `<div style="margin-top:14px;padding:10px 12px;border:1px solid #fde68a;background:#fffbeb;border-radius:8px;font-size:12.5px;"><div style="font-weight:700;color:#92400e;margin-bottom:6px;">One-Time Subscription Deduction(s)</div>${deds.map(d => `<div style="display:flex;justify-content:space-between;margin-bottom:3px;"><span>${zyEsc(d.title || 'Subscription')} (${zyEsc(d.duration_label || '')}${d.expires_at ? ` · Valid till ${zyEsc(String(d.expires_at).slice(0, 10))}` : ''})</span><strong>- Rs. ${zyFmtMoney(Number(d.amount_pkr || 0), 2)}</strong></div>`).join('')}<div style="border-top:1px solid #fcd34d;margin-top:6px;padding-top:5px;display:flex;justify-content:space-between;font-weight:700;"><span>Gross Payout: Rs. ${zyFmtMoney(grossAmt, 2)} PKR</span><span>Total Deducted: - Rs. ${zyFmtMoney(dedTotal, 2)} PKR</span></div></div>` : '';
  const html = `<html><head><title>Weekly API Payout Receipt #${Number(rec.id)}</title><style>body{font-family:Arial,sans-serif;padding:28px;max-width:640px;margin:0 auto;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:13px}th{background:#f8fafc;color:#475569}</style></head><body><h2>${zyEsc(siteName)} — Client Weekly (API) Payout Receipt</h2><p>Receipt #PKR-${Number(rec.id)} · Week: <strong>${zyEsc(r.week_start || '')} to ${zyEsc(r.week_end || '')}</strong> · Status: <strong>PAID</strong></p><table><tr><th>Client</th><th>Method</th><th>Account / Wallet</th><th>Tx Reference</th></tr><tr><td>${zyEsc(r.username)}</td><td>${zyEsc(rec.method || '—')}</td><td>${zyEsc(rec.wallet || '—')}</td><td>${zyEsc(rec.txid || 'Paid')}</td></tr></table>${dedHtml}<h3 style="text-align:right;color:#059669;margin-top:18px;">Net Paid: Rs. ${zyFmtMoney(netAmt, 2)} PKR</h3></body></html>`;
  if (typeof zyPrintHtml === 'function') zyPrintHtml(html);
};

/* ═══ BANK ACCOUNTS ═════════════════════════════════════════ */
async function pgBankAccounts() {
  const c = document.getElementById('page-content');
  zyCrumb(['Bank Accounts']);
  c.innerHTML = `<div class="zy-intro">Here you can add your bank accounts and use them while requesting payments.</div>
    <div class="zy-panel"><div class="zy-panel-head">Manage Bank Accounts
      <div class="zy-head-acts">
        <button class="zy-act zy-act-blue" onclick="zyAddBankModal()" title="Add Bank Account">${zyImg('btn_add')}</button>
      </div></div>
      <div class="zy-panel-body" id="bk-body"><div class="zy-loading">Loading…</div></div></div>`;
  let list = [];
  try { list = zyList(await apiFetch(`/api/bank-accounts?agent_id=${AGENT_ID}`)); } catch (e) { list = []; }
  const rows = list.map(b => [b.currency || '', b.country || '', b.bank_name || '', b.bank_branch || '',
                              b.bank_address || '', b.account_no || '', b.beneficiary || '']);
  document.getElementById('bk-body').innerHTML = zyDT2('dt-bank', {
    cols: ['Currency', 'Country', 'Bank Name', 'Bank Branch', 'Bank Address', 'Account No.', 'Beneficiary'], rows });
  zy2Render('dt-bank');
}
const ZY_COUNTRIES = ['Afghanistan', 'Aland Islands', 'Albania', 'Algeria', 'American Samoa', 'Andorra', 'Angola',
  'Argentina', 'Armenia', 'Australia', 'Austria', 'Bahrain', 'Bangladesh', 'Belgium', 'Brazil', 'Canada', 'China',
  'Egypt', 'France', 'Germany', 'India', 'Indonesia', 'Iraq', 'Italy', 'Japan', 'Kenya', 'Malaysia', 'Nigeria',
  'Pakistan', 'Philippines', 'Saudi Arabia', 'Singapore', 'Spain', 'Turkey', 'Ukraine', 'United Arab Emirates',
  'United Kingdom', 'United States', 'Vietnam'];
function zyAddBankModal() {
  zyModal('Add New Bank Account', `
    <label class="zy-lbl">Currency</label>
    <select class="zy-input" id="bk-cur"><option value="">Select Currency</option>
      <option>USD</option><option>EUR</option><option>GBP</option></select>
    <label class="zy-lbl">Country</label>
    ${zyS2('bk-country', 'Select Country', ZY_COUNTRIES)}
    <label class="zy-lbl">Bank Name</label><input class="zy-input" id="bk-name" placeholder="Bank Name">
    <label class="zy-lbl">Bank Branch</label><input class="zy-input" id="bk-branch" placeholder="Bank Branch">
    <label class="zy-lbl">Bank Address</label><input class="zy-input" id="bk-addr" placeholder="Bank Address">
    <label class="zy-lbl">Account No./IBAN</label><input class="zy-input" id="bk-acc" placeholder="Account Number/IBAN">
    <label class="zy-lbl">Beneficiary Name</label><input class="zy-input" id="bk-ben" placeholder="Beneficiary Name">`,
    `<button class="zy-btn-grey" onclick="closeModal()">Close</button>
     <button class="zy-btn-blue" onclick="zySaveBank()">Add</button>`);
}
async function zySaveBank() {
  const p = { agent_id: AGENT_ID,
    currency: document.getElementById('bk-cur').value,
    country: zyS2Value('bk-country'),
    bank_name: document.getElementById('bk-name').value.trim(),
    bank_branch: document.getElementById('bk-branch').value.trim(),
    bank_address: document.getElementById('bk-addr').value.trim(),
    account_no: document.getElementById('bk-acc').value.trim(),
    beneficiary: document.getElementById('bk-ben').value.trim() };
  if (!p.currency || !p.bank_name) { toast('Currency and bank name required', 'error'); return; }
  try {
    const res = await apiFetch('/api/bank-accounts', { method: 'POST', body: JSON.stringify(p) });
    if (!res || res.error) { toast(res?.error || 'Failed to add bank account', 'error'); return; }
    closeModal(); zyFlash('Bank Account Added.'); loadPage('bank-accounts');
  } catch (e) { console.error('Save bank error:', e); toast('Failed to save bank account', 'error'); }
}

/* ═══ STATEMENTS ════════════════════════════════════════════ */
async function pgStatements(cur, opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  window._zyAgtStmtWorkspace = ws;
  const c = document.getElementById('page-content');
  zyCrumb([cur + ' Statements']);
  c.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title"><i class="fas fa-file-invoice-dollar" style="color:#2563eb;"></i> ${cur} Statements</div>
        <div class="page-subtitle">Track your ${ws === 'whitenoise' ? 'Whitenoise Monthly {W}' : 'Weekly API'} credit notes, debits, and running balance ledger in ${cur}.</div>
      </div>
    </div>
    <div class="zy-filterbox">
      <input class="zy-fb-input" id="sm-from" value="${zyMonthStart()} 00:00:00">
      <input class="zy-fb-input" id="sm-to" value="${zyToday()} 23:59:59">
      <div class="zy-fb-btns"><button class="zy-btn-blue" onclick="pgStatementsLoad('${cur}')">Show Report</button></div>
    </div>
    <div class="card zy-panel">
      <div class="card-header zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;">
        <span class="card-title">${cur} Statements</span>
      </div>
      <div class="card-body zy-panel-body" id="sm-body"><div class="zy-loading">Loading…</div></div>
    </div>`;
  pgStatementsLoad(cur);
}
async function pgStatementsLoad(cur) {
  const ws = window._zyAgtStmtWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const body = document.getElementById('sm-body');
  body.innerHTML = `<div class="zy-loading">Loading…</div>`;
  let balance = 0;
  const rows = zyList(await apiFetch(`/api/credit-notes?workspace=${encodeURIComponent(ws)}&limit=500`))
    .filter(n => String(n.agent_id) === String(AGENT_ID))
    .filter(n => (n.currency || 'USD') === cur)
    .filter(n => zyInRange('sm', n.created || n.date))
    .sort((a, b) => String(a.created || '').localeCompare(String(b.created || '')))
    .map(n => {
      const credit = Number(n.amount || 0);
      balance = Math.round((balance + credit) * 1000) / 1000;
      return [zyDateOnly(n.created || n.date), zyFmtMoney(credit, 2), '0', 'Credit Note', zyFmtMoney(balance, 2), n.reason || ''];
    }).reverse();
  body.innerHTML = zyDT2('dt-stmt', {
    cols: ['Date', 'Credit', 'Debit', 'Transaction For', 'Balance', 'Remarks'], rows, sort: 0, dir: -1 });
  zy2Render('dt-stmt');
}

/* ═══ BULK ADD ══════════════════════════════════════════════ */
/* ═══ BULK ADD NUMBERS QUEUE (V6) ═══════════════════════════ */
window._zyBulkJobsQueue = window._zyBulkJobsQueue || [];

async function pgBulkAdd(opts = {}) {
  const ws = opts?.workspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyBulkWorkspace = ws;
  window._zyAgtBulkWorkspace = ws;
  const c = document.getElementById('page-content');
  zyCrumb([isWnWs ? 'RANGES' : 'SMS Module', isWnWs ? 'Bulk Allocation' : 'Bulk Add']);

  c.innerHTML = `
    <div class="page-header" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title" style="font-size:18px;font-weight:800;color:#0f172a;">
          <i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-layer-group'}" style="color:${isWnWs ? '#0d9488' : '#00a86b'};margin-right:6px;"></i> ${isWnWs ? 'Whitenoise Bulk Add & Take' : 'Bulk Allocation & Direct Add'}
        </div>
        <div class="page-subtitle" style="font-size:12.5px;color:#64748b;">${isWnWs ? 'Allocate Monthly {W} numbers to clients, take bulk numbers from Owner pool, or paste/upload numbers directly into a Whitenoise range.' : 'Allocate API numbers to clients, take bulk numbers directly from Owner pool, or paste/upload single or bulk numbers.'}</div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;" id="zy-ba-tabs">
        <button type="button" class="apx-btn apx-btn-small" id="zy-ba-tab-alloc" onclick="zySwitchAgtBulkTab('alloc')" style="background:#00a86b;color:#fff;border-color:#00a86b;">
          <i class="fas fa-users"></i> Allocate to Client
        </button>
        <button type="button" class="apx-btn apx-btn-small" id="zy-ba-tab-pool" onclick="zySwitchAgtBulkTab('pool')">
          <i class="fas fa-bolt"></i> Take Bulk from Pool
        </button>
        <button type="button" class="apx-btn apx-btn-small" id="zy-ba-tab-import" onclick="zySwitchAgtBulkTab('import')">
          <i class="fas fa-plus-circle"></i> Add / Paste Numbers
        </button>
      </div>
    </div>
    <div class="apx-card" style="border:1.5px solid #cbd5e1;border-radius:10px;background:#ffffff;box-shadow:0 1px 3px rgba(0,0,0,0.04);overflow:hidden;">
      <div class="apx-card-header" style="height:40px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;background:#f8fafc;border-bottom:1px solid #cbd5e1;">
        <span id="zy-ba-card-title" style="font-weight:700;font-size:13px;color:#1e293b;">
          <i class="fas fa-layer-group" style="color:#00a86b;margin-right:6px;"></i> Bulk Add Numbers to Client
        </span>
        <div id="ba-pool-stat-wrap"></div>
      </div>
      <div class="apx-card-body" style="padding:16px;">
        <div id="zy-ba-pane-alloc" class="zy-bulk-card" style="max-width:680px;margin:10px auto 20px;">
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Target Client *</label>
                <select id="ba-client" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;"></select>
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">SMS Range</label>
                <select id="ba-range" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;" onchange="zyUpdateBulkPoolStat()"></select>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Quantity *</label>
                <input type="number" id="ba-count" class="zy-input" value="10" min="1" max="5000" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;">
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Client Payterm *</label>
                <select id="ba-payterm" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;" ${isWnWs ? 'disabled' : ''}>
                  ${isWnWs
                    ? '<option value="Monthly" selected>Monthly (30/5) {W} — 5 Day Hold</option>'
                    : '<option value="Weekly" selected>Weekly (7/3) — 3 Day Hold</option>'}
                </select>
              </div>
            </div>

            <div style="background:var(--sp-bg-subtle,#f8fafc);border:1px solid var(--sp-border,#e2e8f0);border-radius:8px;padding:10px 12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div>
                  <div style="font-size:11.5px;font-weight:700;color:var(--sp-text-secondary);">Client Rate Mode</div>
                  <div id="ba-rate-auto-info" style="font-size:12.5px;font-weight:700;color:${isWnWs ? '#4338ca' : '#059669'};margin-top:2px;">
                    ${isWnWs ? '<i class="fas fa-lock"></i> Fixed Whitenoise Client Rate: Rs. 2.0000 PKR / SMS' : 'Auto-Inherited from Client Rate Set (PKR)'}
                  </div>
                </div>
                ${isWnWs ? '' : `<label id="ba-override-wrap" style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;cursor:pointer;color:var(--sp-text-secondary);">
                  <input type="checkbox" id="ba-override-rate" onchange="zyToggleBulkOverride(this.checked)"> Custom Rate Override ($)
                </label>`}
              </div>
              <div id="ba-rate-wrap" style="display:none;margin-top:10px;">
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;color:var(--sp-text-secondary);">Custom Client Rate (client_rate USD) *</label>
                <input type="number" id="ba-rate" step="0.0001" class="zy-input zy-crs-num" value="0.0080" style="width:100%;height:36px;border-radius:6px;border:1px solid #cbd5e1;">
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-top:4px;">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px;font-weight:600;color:var(--sp-text-secondary);">
                <input type="checkbox" id="ba-random" checked style="accent-color:var(--sp-primary);"> Sort / allocate numbers randomly
              </label>
              <div id="ba-pool-notice" style="font-size:12px;color:var(--sp-text-muted);"></div>
            </div>

            <div style="margin-top:6px;">
              <button class="btn btn-primary" onclick="zySubmitBulkAdd()" style="width:100%;height:42px;font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:6px;">
                <i class="fas fa-play"></i> Execute Bulk Add Job
              </button>
            </div>
          </div>
        </div>

        <div id="zy-ba-pane-pool" class="zy-bulk-card" style="display:none;max-width:680px;margin:10px auto 20px;">
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Range (Owner Pool) *</label>
                <select id="ba-pull-range" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;" onchange="zySyncBulkPullRange()"></select>
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Destination</label>
                <select id="ba-pull-client" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;">
                  <option value="">My Agent Pool (hold in my account)</option>
                </select>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Quantity *</label>
                <input type="number" id="ba-pull-count" class="zy-input" value="10" min="1" max="5000" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;">
                <div style="display:flex;gap:6px;margin-top:6px;">
                  <button type="button" class="apx-btn apx-btn-small" onclick="document.getElementById('ba-pull-count').value='1'">1</button>
                  <button type="button" class="apx-btn apx-btn-small" onclick="document.getElementById('ba-pull-count').value='10'">10</button>
                  <button type="button" class="apx-btn apx-btn-small" onclick="document.getElementById('ba-pull-count').value='50'">50</button>
                  <button type="button" class="apx-btn apx-btn-small" onclick="document.getElementById('ba-pull-count').value='100'">100</button>
                </div>
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Payment Term</label>
                <select id="ba-pull-payterm" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;" ${isWnWs ? 'disabled' : ''}>
                  <option value="${isWnWs ? 'Monthly' : 'Weekly'}">${isWnWs ? 'Monthly (30/5) {W}' : 'Weekly (7/3)'}</option>
                </select>
                <div id="ba-pull-stock-note" style="font-size:11.5px;color:#64748b;margin-top:6px;"></div>
              </div>
            </div>
            <button type="button" class="btn btn-primary" onclick="zySubmitBulkPull()" style="width:100%;height:42px;font-size:14px;font-weight:700;border-radius:6px;">
              <i class="fas fa-bolt"></i> Take Numbers from Owner Pool Now
            </button>
          </div>
        </div>

        <div id="zy-ba-pane-import" class="zy-bulk-card" style="display:none;max-width:680px;margin:10px auto 20px;">
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Existing Range *</label>
                <select id="ba-imp-range" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;"></select>
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:700;margin-bottom:6px;color:var(--sp-text-secondary);">Assign Directly To</label>
                <select id="ba-imp-client" class="zy-input" style="width:100%;height:38px;border-radius:6px;border:1px solid #cbd5e1;">
                  <option value="">My Agent Pool</option>
                </select>
              </div>
            </div>
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <label style="font-size:12px;font-weight:700;color:var(--sp-text-secondary);">Single or Bulk Numbers *</label>
                <label class="apx-btn apx-btn-small" style="cursor:pointer;margin:0;">
                  <i class="fas fa-file-arrow-up"></i> Upload .txt/.csv
                  <input type="file" id="ba-imp-file" accept=".txt,.csv,text/plain,text/csv" style="display:none;" onchange="zyLoadBulkImpFile(this)">
                </label>
              </div>
              <textarea id="ba-imp-numbers" class="zy-input" rows="6" style="width:100%;min-height:130px;padding:10px;border-radius:6px;border:1px solid #cbd5e1;font-family:monospace;font-size:12.5px;" placeholder="233500000101&#10;233500000102&#10;233500000103" oninput="zyCountBulkImpLines()"></textarea>
              <div id="ba-imp-count" style="font-size:11.5px;color:#64748b;margin-top:5px;">0 number(s) ready</div>
            </div>
            <button type="button" class="btn btn-primary" onclick="zySubmitBulkImportNumbers()" style="width:100%;height:42px;font-size:14px;font-weight:700;border-radius:6px;">
              <i class="fas fa-plus-circle"></i> Add Numbers to Range
            </button>
          </div>
        </div>

        <div id="ba-history"></div>
      </div>
    </div>
  `;

  window.zySwitchAgtBulkTab = function(tab) {
    ['alloc', 'pool', 'import'].forEach(t => {
      const pane = document.getElementById(`zy-ba-pane-${t}`);
      const btn = document.getElementById(`zy-ba-tab-${t}`);
      if (pane) pane.style.display = t === tab ? 'block' : 'none';
      if (btn) {
        btn.style.background = t === tab ? '#00a86b' : '';
        btn.style.color = t === tab ? '#fff' : '';
        btn.style.borderColor = t === tab ? '#00a86b' : '';
      }
    });
    const titleEl = document.getElementById('zy-ba-card-title');
    if (titleEl) {
      titleEl.innerHTML = tab === 'pool'
        ? '<i class="fas fa-bolt" style="color:#00a86b;margin-right:6px;"></i> Take Bulk Numbers from Owner Pool'
        : (tab === 'import'
          ? '<i class="fas fa-plus-circle" style="color:#0ea5e9;margin-right:6px;"></i> Direct Add / Paste Single or Bulk Numbers'
          : '<i class="fas fa-layer-group" style="color:#00a86b;margin-right:6px;"></i> Bulk Add Numbers to Client');
    }
  };
  window.zyCountBulkImpLines = function() {
    const raw = String(document.getElementById('ba-imp-numbers')?.value || '');
    const count = raw.split(/[\r\n,;]+/).map(s => s.trim()).filter(Boolean).length;
    const el = document.getElementById('ba-imp-count');
    if (el) el.textContent = `${count} number(s) ready`;
  };
  window.zyLoadBulkImpFile = function(input) {
    const file = input?.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function() {
      const ta = document.getElementById('ba-imp-numbers');
      if (ta) {
        const cur = ta.value.trim();
        ta.value = cur ? `${cur}\n${String(reader.result || '').trim()}` : String(reader.result || '').trim();
        window.zyCountBulkImpLines();
      }
    };
    reader.readAsText(file);
  };
  window.zySyncBulkPullRange = function() {
    const rid = document.getElementById('ba-pull-range')?.value;
    const r = (window._zyBulkRangesList || []).find(x => String(x.id) === String(rid));
    const stock = Math.max(0, Number(r?.owner_free_count ?? r?.free_count ?? r?.available ?? 0));
    const note = document.getElementById('ba-pull-stock-note');
    if (note) note.innerHTML = r ? `Free Owner Pool: <b>${stock.toLocaleString()}</b>` : '';
  };
  window.zySubmitBulkPull = async function() {
    const rangeId = document.getElementById('ba-pull-range')?.value;
    const clientId = document.getElementById('ba-pull-client')?.value || '';
    const count = parseInt(document.getElementById('ba-pull-count')?.value || '0', 10);
    const payterm = document.getElementById('ba-pull-payterm')?.value || '';
    if (!rangeId) { toast('Please select a range', 'error'); return; }
    if (!count || count < 1) { toast('Quantity must be at least 1', 'error'); return; }
    let selfAgentId = Number(window.AGENT_ID || 0);
    if (!selfAgentId) {
      const me = await apiFetch('/api/auth/me', { silent: true }).catch(() => null);
      if (me && me.id) selfAgentId = Number(me.id);
    }
    try {
      const res = await apiFetch('/api/numbers/bulk-allocate', {
        method: 'POST',
        body: JSON.stringify({
          target_type: 'self',
          target_id: selfAgentId,
          range_id: Number(rangeId),
          count,
          payterm: payterm || undefined,
          assign_to_client_id: clientId ? Number(clientId) : undefined,
          client_payterm: clientId ? (payterm || undefined) : undefined
        })
      });
      toast(res.message || `Allocated ${res.allocated || count} number(s) from pool`, 'success');
      const [numsRes, rRes] = await Promise.all([
        apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&workspace=${encodeURIComponent(ws)}&limit=100000` : `/api/numbers?workspace=${encodeURIComponent(ws)}&limit=100000`).catch(() => ({ data: [] })),
        apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`).catch(() => [])
      ]);
      window._zyAgentPoolNumbers = zyList(numsRes);
      window._zyBulkRangesList = zyList(rRes);
      zyUpdateBulkPoolStat();
      zySyncBulkPullRange();
      zyRenderBulkQueueUi();
    } catch (err) {
      toast(err.message || 'Bulk pool pull failed', 'error');
    }
  };
  window.zySubmitBulkImportNumbers = async function() {
    const rangeId = document.getElementById('ba-imp-range')?.value;
    const clientId = document.getElementById('ba-imp-client')?.value || '';
    const numbersRaw = String(document.getElementById('ba-imp-numbers')?.value || '').trim();
    if (!rangeId) { toast('Please select an existing active range', 'error'); return; }
    if (!numbersRaw) { toast('Please enter or upload numbers', 'error'); return; }
    try {
      const res = await apiFetch('/api/numbers/import-to-range', {
        method: 'POST',
        body: JSON.stringify({
          range_id: Number(rangeId),
          numbers: numbersRaw,
          target_client_id: clientId ? Number(clientId) : undefined
        })
      });
      toast(`Added ${Number(res.imported || 0)} number(s)${Number(res.skipped_duplicates || 0) ? ` · ${res.skipped_duplicates} duplicate(s) skipped` : ''}`, 'success');
      const ta = document.getElementById('ba-imp-numbers');
      if (ta) ta.value = '';
      zyCountBulkImpLines();
      const numsRes = await apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&workspace=${encodeURIComponent(ws)}&limit=100000` : `/api/numbers?workspace=${encodeURIComponent(ws)}&limit=100000`).catch(() => ({ data: [] }));
      window._zyAgentPoolNumbers = zyList(numsRes);
      zyUpdateBulkPoolStat();
      zyRenderBulkQueueUi();
    } catch (err) {
      toast(err.message || 'Number import failed', 'error');
    }
  };

  const [clientsRes, rangesRes, numsRes, crData] = await Promise.all([
    zyFillClients('ba-client', 'Select Client'),
    apiFetch(`/api/numbers/sms-ranges?workspace=${encodeURIComponent(ws)}`).catch(() => []),
    apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&workspace=${encodeURIComponent(ws)}&limit=100000` : `/api/numbers?workspace=${encodeURIComponent(ws)}&limit=100000`).catch(() => ({ data: [] })),
    zyFetchAgentClientRates(true, ws).catch(() => null)
  ]);

  window._zyBulkClientRatesData = crData;
  const ranges = zyList(rangesRes);
  window._zyBulkRangesList = ranges;
  const el = document.getElementById('ba-range');
  if (el) {
    el.innerHTML = `<option value="">All Available Ranges</option>` +
      ranges.map(r => `<option value="${r.id}">${zyEsc(r.name || r.range_name || r.country || '')}</option>`).join('');
  }
  const activeRanges = ranges.filter(r => r.active !== false && String(r.range_status || r.status || '').toLowerCase() !== 'blocked');
  const pullSel = document.getElementById('ba-pull-range');
  if (pullSel) {
    pullSel.innerHTML = activeRanges.length
      ? activeRanges.map(r => `<option value="${r.id}">${zyEsc(r.name || r.range_name || r.country || '')} (${Math.max(0, Number(r.owner_free_count ?? r.free_count ?? r.available ?? 0))} free)</option>`).join('')
      : '<option value="">No active ranges</option>';
  }
  const impSel = document.getElementById('ba-imp-range');
  if (impSel) {
    impSel.innerHTML = activeRanges.length
      ? activeRanges.map(r => `<option value="${r.id}">${zyEsc(r.name || r.range_name || r.country || '')}</option>`).join('')
      : '<option value="">No active ranges</option>';
  }
  await Promise.all([
    zyFillClients('ba-pull-client', 'My Agent Pool (hold in my account)'),
    zyFillClients('ba-imp-client', 'My Agent Pool')
  ]).catch(() => {});

  window._zyAgentPoolNumbers = zyList(numsRes);
  zyUpdateBulkPoolStat();
  zySyncBulkPullRange();
  zyRenderBulkQueueUi();
}

window.zyToggleBulkOverride = function(checked) {
  const wrap = document.getElementById('ba-rate-wrap');
  if (wrap) wrap.style.display = checked ? 'block' : 'none';
};

window.zyUpdateBulkPoolStat = function() {
  const rangeSel = document.getElementById('ba-range');
  const rangeId = rangeSel?.value;
  const rangeName = rangeSel?.options[rangeSel.selectedIndex]?.text || '';
  const all = window._zyAgentPoolNumbers || [];
  const unassigned = all.filter(n => !n.client_id && (!rangeId || String(n.range_id) === String(rangeId)));
  const rangeObj = (window._zyBulkRangesList || []).find(r => String(r.id) === String(rangeId));
  const isWnRange = Boolean(
    (rangeObj && zyIsWhitenoiseObj(rangeObj)) ||
    (rangeId && unassigned.length > 0 && unassigned.every(n => zyIsWhitenoiseObj(n)))
  );
  const paySel = document.getElementById('ba-payterm');
  if (paySel) {
    if (isWnRange) {
      paySel.value = 'Monthly';
      paySel.disabled = true;
    } else {
      if (paySel.disabled) paySel.value = 'Weekly';
      paySel.disabled = false;
    }
  }

  const wrap = document.getElementById('ba-pool-stat-wrap');
  const notice = document.getElementById('ba-pool-notice');
  const rateInfo = document.getElementById('ba-rate-auto-info');
  const cls = unassigned.length > 20 ? 'high' : unassigned.length > 0 ? 'low' : 'none';

  if (wrap) {
    wrap.innerHTML = `
      <span class="zy-pool-avail-badge ${cls}">
        <i class="fas fa-cubes"></i> Unassigned Pool: <b>${unassigned.length}</b>
      </span>
    `;
  }
  if (notice) {
    notice.innerHTML = `<i class="fas fa-info-circle"></i> <b>${unassigned.length}</b> unassigned numbers ready in selected pool${isWnRange ? ' · <span style="color:#4338ca;font-weight:700;">Monthly (30/5) {W} Locked</span>' : ''}`;
  }
  if (rateInfo) {
    const crData = window._zyBulkClientRatesData;
    const fx = Number(crData?.usd_to_pkr_rate || 280);
    if (isWnRange || window._zyAgtBulkWorkspace === 'whitenoise') {
      rateInfo.innerHTML = `<span class="zy-crs-num" style="color:#4338ca;"><i class="fas fa-lock"></i> Fixed Whitenoise Rate: Rs. 2.0000 PKR (≈ $${zyFmtMoney((2 / fx), 4)})</span>`;
    } else if (!rangeId) {
      rateInfo.innerHTML = `Auto-Inherited per number from <a href="javascript:void(0)" onclick="loadPage('client-rate-set')" style="text-decoration:underline;color:var(--sp-primary);">Client Rate Set (PKR)</a>`;
    } else {
      const acr = zyFindClientRateForRange(crData, rangeId, rangeName);
      if (acr && acr.configured) {
        rateInfo.innerHTML = `<span class="zy-crs-num" style="color:#059669;">Auto-Inherited: Rs. ${zyFmtMoney(Number(acr.client_rate_pkr), 4)} PKR (≈ $${zyFmtMoney(Number(acr.client_rate_usd_eq || (acr.client_rate_pkr / fx)), 4)})</span>`;
      } else {
        rateInfo.innerHTML = `<span style="color:#d97706;">No Client Rate Set for this range — <a href="javascript:void(0)" onclick="loadPage('client-rate-set')" style="text-decoration:underline;">Set PKR rate</a> or check Custom Override.</span>`;
      }
    }
  }
};

window.zyRenderBulkQueueUi = function() {
  const host = document.getElementById('ba-history');
  if (!host) return;
  const all = window._zyAgentPoolNumbers || [];
  const unassigned = all.filter(n => !n.client_id);
  host.innerHTML = zyRenderBulkQueueCard(window._zyBulkJobsQueue, { available: unassigned.length });
};

window.zySubmitBulkAdd = async function() {
  const clientSel = document.getElementById('ba-client');
  const client = clientSel?.value;
  const clientName = clientSel?.options[clientSel.selectedIndex]?.text || `Client #${client}`;
  const rangeSel = document.getElementById('ba-range');
  const range = rangeSel?.value;
  const rangeName = rangeSel?.options[rangeSel.selectedIndex]?.text || 'All Ranges';
  const count = Number(document.getElementById('ba-count')?.value) || 0;
  const payterm = document.getElementById('ba-payterm')?.value || 'Weekly';
  const isWnBulk = window._zyAgtBulkWorkspace === 'whitenoise' || payterm === 'Monthly';
  const useOverride = isWnBulk ? false : Boolean(document.getElementById('ba-override-rate')?.checked);
  const rate = parseFloat(document.getElementById('ba-rate')?.value);
  const isRandom = document.getElementById('ba-random')?.checked;

  if (!client) { toast('Please select a target client', 'error'); return; }
  if (count <= 0) { toast('Quantity must be greater than 0', 'error'); return; }
  if (useOverride && (isNaN(rate) || rate < 0)) { toast('Enter a valid custom rate', 'error'); return; }

  const all = window._zyAgentPoolNumbers || [];
  let pool = all.filter(n => !n.client_id && (!range || String(n.range_id) === String(range)));
  if (isRandom) {
    pool = pool.slice().sort(() => Math.random() - 0.5);
  }

  if (pool.length === 0) {
    toast('No unassigned numbers available in your pool for the selected range', 'error');
    return;
  }

  const toAllocate = pool.slice(0, count);
  const numberIds = toAllocate.map(n => n.id);

  const jobId = 'JOB-' + Math.random().toString(36).slice(2, 7).toUpperCase();
  const newJob = {
    id: jobId,
    client: client,
    client_name: clientName,
    range: range,
    range_name: rangeName,
    requested: count,
    allocated: 0,
    status: 'PROCESSING',
    created_at: new Date().toLocaleTimeString()
  };
  window._zyBulkJobsQueue.unshift(newJob);
  zyRenderBulkQueueUi();

  const payload = {
    number_ids: numberIds,
    target_type: 'client',
    target_id: Number(client),
    client_payterm: payterm,
    notes: `Bulk add job ${jobId}`
  };
  if (useOverride) {
    payload.client_rate = rate;
  }

  try {
    const res = await apiFetch('/api/numbers/bulk-assign-many', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    const allocatedCount = (res && res.updated_count) || numberIds.length;
    newJob.allocated = allocatedCount;
    newJob.status = 'COMPLETED';

    // Update in-memory pool
    const assignedSet = new Set(numberIds);
    (window._zyAgentPoolNumbers || []).forEach(n => {
      if (assignedSet.has(n.id)) {
        n.client_id = Number(client);
        if (useOverride) n.client_rate = rate;
        n.client_payterm = payterm;
      }
    });

    toast(`Successfully allocated ${allocatedCount} number(s) to ${clientName}!`, 'success');
  } catch (err) {
    newJob.status = 'FAILED';
    console.error('Bulk allocate error:', err);
    toast(err.message || 'Bulk allocate failed', 'error');
  }

  zyUpdateBulkPoolStat();
  zyRenderBulkQueueUi();
};

/* ═══ DOWNLINE CLIENT NUMBER REQUESTS & WHITENOISE RETURN REQUESTS ═══════ */
let _zyAgtReqActiveTab = 'alloc';

async function pgClientRequests(tabOverride, opts = {}) {
  const ws = opts?.workspace || window._zyAgtReqWorkspace || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyAgtReqWorkspace = ws;
  if (tabOverride) _zyAgtReqActiveTab = tabOverride;
  if (!isWnWs && _zyAgtReqActiveTab === 'returns') _zyAgtReqActiveTab = 'alloc';
  const c = document.getElementById('page-content');
  if (typeof zyCrumb === 'function') zyCrumb([isWnWs ? 'CLIENT USERS' : 'SMS Module', isWnWs ? 'Return & Number Requests' : 'Number Requests']);
  c.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">${isWnWs ? 'Return &amp; Number Requests' : 'Client Number Requests'}</div>
        <div class="page-subtitle">${isWnWs ? 'Approve Monthly Route {W} return requests and review Whitenoise client allocation requests.' : 'Review Weekly (API) client number allocation requests.'}</div>
      </div>
    </div>
    <div class="apx-card zy-theme-card" style="border-radius:10px;overflow:hidden;">
      <div class="apx-card-header" style="min-height:46px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:6px 14px;border-bottom:1px solid var(--sp-border,#cbd5e1);">
        <div class="zy-applinks-tabbar" style="margin:0;padding:0;border:none;">
          ${isWnWs ? `<button type="button" id="agt-req-tab-returns" class="zy-applinks-tab ${_zyAgtReqActiveTab === 'returns' ? 'active' : ''}" onclick="pgClientRequests('returns', { workspace: 'whitenoise' })">
            <i class="fas fa-rotate-left"></i> Return Requests ({W}) <span id="agt-req-ret-badge"></span>
          </button>` : ''}
          <button type="button" id="agt-req-tab-alloc" class="zy-applinks-tab ${_zyAgtReqActiveTab === 'alloc' ? 'active' : ''}" onclick="pgClientRequests('alloc', { workspace: '${ws}' })">
            <i class="fas fa-inbox"></i> Allocation Requests <span id="agt-req-alloc-badge"></span>
          </button>
        </div>
      </div>
      <div class="apx-card-body" id="agt-numreq-host" style="padding:14px;"><div class="zy-loading">Loading requests…</div></div>
    </div>`;
  try {
    const [rawAlloc, rawRet] = await Promise.all([
      apiFetch(`/api/agent-requests?scope=downline&workspace=${encodeURIComponent(ws)}`).catch(() => []),
      isWnWs ? apiFetch('/api/return-requests').catch(() => ({ data: [] })) : Promise.resolve({ data: [] })
    ]);
    const allocData = Array.isArray(rawAlloc) ? rawAlloc : (rawAlloc?.data || []);
    const retData = Array.isArray(rawRet) ? rawRet : (rawRet?.data || []);
    window._zyAgtNumRequestsCache = allocData;
    window._zyAgtReturnRequestsCache = retData;

    const pendAlloc = allocData.filter(r => String(r.status || 'pending').toLowerCase() === 'pending').length;
    const pendRet = retData.filter(r => String(r.status || 'pending').toLowerCase() === 'pending').length;
    const aBadge = document.getElementById('agt-req-alloc-badge');
    const rBadge = document.getElementById('agt-req-ret-badge');
    if (aBadge) aBadge.innerHTML = pendAlloc > 0 ? `<span class="badge badge-yellow" style="margin-left:4px;font-size:10px;">${pendAlloc}</span>` : '';
    if (rBadge) rBadge.innerHTML = pendRet > 0 ? `<span class="badge badge-red" style="margin-left:4px;font-size:10px;">${pendRet}</span>` : '';

    const host = document.getElementById('agt-numreq-host');
    if (!host) return;

    if (_zyAgtReqActiveTab === 'returns') {
      if (!retData.length) {
        host.innerHTML = '<div style="padding:28px;text-align:center;color:var(--sp-text-muted,#64748b);">No Monthly Route {W} return requests from your clients yet.</div>';
        return;
      }
      const retRows = retData.map(r => {
        const stLow = String(r.status || 'pending').toLowerCase();
        const badgeCls = stLow === 'approved' ? 'badge-green' : (stLow === 'rejected' ? 'badge-red' : 'badge-yellow');
        const previewNums = Array.isArray(r.numbers_preview) && r.numbers_preview.length
          ? r.numbers_preview.slice(0, 3).join(', ') + (Number(r.quantity || 0) > 3 ? ` +${Number(r.quantity) - 3} more` : '')
          : '—';
        const datesLbl = Array.isArray(r.dates) && r.dates.length ? r.dates.join(', ') : '—';
        const destInfo = stLow === 'approved'
          ? (r.routed_to_vault && r.vault_client_username ? `Moved to Vault: ${r.vault_client_username}` : 'Returned to Agent Pool')
          : (r.rejected_reason || '—');
        return [
          `<span class="zy-col-username"><strong>${zyEsc(r.client_username || 'Client')}</strong></span>`,
          `<span class="zy-wn-range-name">${zyEsc(r.range_name || 'Monthly Route')}</span>`,
          { v: Number(r.quantity || 0), h: `<span class="badge badge-blue">${Number(r.quantity || 0)}</span>` },
          `<span class="monospace" style="font-size:11.5px;">${zyEsc(previewNums)}</span>`,
          `<span style="font-size:11.5px;">${zyEsc(datesLbl)}</span>`,
          `<span class="badge ${badgeCls}">${zyEsc(r.status || 'pending')}</span>`,
          String(r.created_at || '').replace('T', ' ').slice(0, 16) || '—',
          {
            v: '',
            h: stLow === 'pending'
              ? `<div style="display:inline-flex;gap:5px;justify-content:center;">
                   <button type="button" class="btn btn-success btn-xs" onclick="zyAgtApproveReturnReq(${Number(r.id)})"><i class="fas fa-check"></i> Accept Return</button>
                   <button type="button" class="btn btn-danger btn-xs" onclick="zyAgtRejectReturnReq(${Number(r.id)})"><i class="fas fa-times"></i> Decline</button>
                 </div>`
              : `<span style="font-size:11.5px;color:var(--sp-text-secondary);">${zyEsc(destInfo)}</span>`
          }
        ];
      });
      host.innerHTML = zyDT2('dt-agt-ret-reqs', {
        cols: ['Client', 'Range ({W})', 'Qty', 'Numbers', 'Assigned Dates', 'Status', 'Requested At', 'Actions'],
        rows: retRows
      });
      zy2Render('dt-agt-ret-reqs');
      return;
    }

    if (!allocData.length) {
      host.innerHTML = '<div style="padding:28px;text-align:center;color:var(--sp-text-muted,#64748b);">No allocation requests from your clients yet.</div>';
      return;
    }
    const rows = allocData.map(r => {
      const reqQty = Number(r.quantity || 1);
      const freeCnt = Number(r.free_count != null ? r.free_count : 0);
      const freeBadgeCls = freeCnt === 0 ? 'badge-red' : (freeCnt < reqQty ? 'badge-yellow' : 'badge-green');
      const pkrRateCell = (r.client_rate_pkr != null && Number(r.client_rate_pkr) > 0)
        ? `<span class="zy-crs-num" style="font-weight:700;color:#059669;">Rs. ${zyFmtMoney(Number(r.client_rate_pkr), 4)} PKR</span>`
        : '<span style="color:#64748b;font-size:11.5px;">Client Rate Set (Auto)</span>';
      const stLow = String(r.status || 'pending').toLowerCase();
      const qtyHtml = (r.fulfilled_count != null && Number(r.fulfilled_count) !== reqQty && (stLow === 'approved' || stLow === 'fulfilled'))
        ? `<span class="badge badge-blue" title="Allocated ${r.fulfilled_count} of ${reqQty} requested">${r.fulfilled_count} / ${reqQty}</span>`
        : `<span class="badge badge-blue">${reqQty}</span>`;
      return [
        `<span class="zy-col-username"><strong>${zyEsc(r.requester_username || r.client_username || r.agent_username || 'Client')}</strong> <span class="badge badge-blue" style="font-size:10px;">${zyEsc(r.requester_role || 'Client')}</span></span>`,
        zyEsc(r.range_name || 'Range'),
        zyEsc(r.app_name || r.service_name || 'General'),
        { v: freeCnt, h: `<span class="badge ${freeBadgeCls}" title="Available unassigned numbers in your Agent pool for this range">${freeCnt.toLocaleString()}</span>` },
        { v: reqQty, h: qtyHtml },
        pkrRateCell,
        zyEsc(r.notes || '—'),
        `<span class="badge badge-${(stLow === 'fulfilled' || stLow === 'approved') ? 'green' : (stLow === 'rejected' ? 'red' : 'yellow')}">${zyEsc(r.status || 'pending')}</span>`,
        String(r.created_at || r.created || '').replace('T', ' ').slice(0, 16) || '—',
        {
          v: '',
          h: stLow === 'pending'
            ? `<div style="display:inline-flex;gap:4px;justify-content:center;">
                 <button type="button" class="btn btn-success btn-xs" onclick="zyAgtFulfillReq(${Number(r.id)})"><i class="fas fa-check"></i> Fulfill</button>
                 <button type="button" class="btn btn-danger btn-xs" onclick="zyAgtRejectReq(${Number(r.id)})"><i class="fas fa-times"></i> Reject</button>
               </div>`
            : zyEsc(r.rejected_reason || r.reason || '—')
        }
      ];
    });
    host.innerHTML = zyDT2('dt-agt-reqs', {
      cols: ['Requester', 'Range', 'App', 'Free', 'Qty', 'Client Rate', 'Notes', 'Status', 'Date', 'Actions'],
      rows
    });
    zy2Render('dt-agt-reqs');
  } catch (err) {
    const host = document.getElementById('agt-numreq-host');
    if (host) host.innerHTML = `<div class="text-danger" style="padding:20px;">Failed to load requests: ${zyEsc(err.message)}</div>`;
  }
}

window.zyAgtApproveReturnReq = async function(id) {
  const req = (window._zyAgtReturnRequestsCache || []).find(x => Number(x.id) === Number(id));
  const label = req ? `${req.quantity} number(s) from ${req.client_username} (${req.range_name})` : `return request #${id}`;
  const ok = await zyConfirm(`Accept return of ${label}?\n\nIf you configured a Vault Client in Client Rate Set, these numbers will move directly to your Vault Client; otherwise they return to your Agent Pool.`, {
    title: 'Accept Monthly Route {W} Return',
    confirmLabel: 'Accept Return'
  });
  if (!ok) return;
  try {
    const res = await apiFetch(`/api/return-requests/${id}/approve`, { method: 'POST', body: JSON.stringify({}) });
    if (res && res.success) {
      if (typeof toast === 'function') toast(res.message || 'Return accepted!', 'success');
      pgClientRequests('returns');
    } else {
      if (typeof toast === 'function') toast(res?.error || 'Failed to approve return', 'error');
    }
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Failed to approve return', 'error');
  }
};

window.zyAgtRejectReturnReq = async function(id) {
  const input = await zyPrompt('Optional reason for declining this return:', '', { title: 'Decline Return Request', placeholder: 'Reason (optional)', confirmLabel: 'Decline' });
  if (input === null) return;
  try {
    const res = await apiFetch(`/api/return-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason: input.trim() || 'Declined by Agent' })
    });
    if (res && res.success) {
      if (typeof toast === 'function') toast('Return request declined.', 'info');
      pgClientRequests('returns');
    } else {
      if (typeof toast === 'function') toast(res?.error || 'Failed to decline return', 'error');
    }
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Failed to decline return', 'error');
  }
};

window.zyAgtFulfillReq = function(id) {
  const req = (window._zyAgtNumRequestsCache || []).find(x => Number(x.id) === Number(id)) || {};
  const reqQty = Number(req.quantity || 1);
  const freeCnt = Number(req.free_count != null ? req.free_count : 0);
  const rangeName = zyEsc(req.range_name || ('Range #' + (req.range_id || '—')));
  const clientName = zyEsc(req.requester_username || req.client_username || 'Client');
  const suggested = freeCnt > 0 ? Math.min(reqQty, freeCnt) : 0;

  let stockNotice = '';
  if (freeCnt === 0) {
    stockNotice = `<div style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;border-radius:8px;padding:10px 12px;font-size:12.5px;font-weight:600;margin-bottom:12px;">
      <i class="fas fa-circle-exclamation"></i> 0 free numbers available in Owner Pool for "${rangeName}".
    </div>`;
  } else if (freeCnt < reqQty) {
    stockNotice = `<div style="background:#fffbeb;border:1px solid #fde68a;color:#b45309;border-radius:8px;padding:10px 12px;font-size:12.5px;font-weight:600;margin-bottom:12px;">
      <i class="fas fa-triangle-exclamation"></i> Client requested <b>${reqQty}</b>, but only <b>${freeCnt}</b> free number(s) are available in "${rangeName}". You can allocate up to <b>${freeCnt}</b> now.
    </div>`;
  }

  zyModal('Fulfill Client Number Request', `
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;text-align:center;">
      <div><div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Range</div><div style="font-size:12.5px;font-weight:700;margin-top:2px;">${rangeName}</div></div>
      <div><div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Requested</div><div style="font-size:15px;font-weight:800;color:#2563eb;margin-top:2px;">${reqQty}</div></div>
      <div><div style="font-size:10.5px;color:#64748b;text-transform:uppercase;font-weight:700;">Free Pool</div><div style="font-size:15px;font-weight:800;color:${freeCnt === 0 ? '#dc2626' : (freeCnt < reqQty ? '#d97706' : '#059669')};margin-top:2px;">${freeCnt}</div></div>
    </div>
    ${stockNotice}
    <div class="form-group">
      <label class="zy-lbl" style="font-weight:700;">Allocate Qty to ${clientName} (Max available: ${freeCnt}) *</label>
      <input type="number" id="agt-fulfill-qty" class="zy-input" style="width:100%;height:36px;" value="${suggested}" min="${freeCnt > 0 ? 1 : 0}" max="${freeCnt}" ${freeCnt === 0 ? 'disabled' : ''}>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn btn-success btn-sm" id="btn-agt-fulfill-confirm" ${freeCnt === 0 ? 'disabled' : ''} onclick="zyAgtSubmitFulfillReq(${Number(id)}, ${freeCnt})">
      <i class="fas fa-check"></i> Fulfill Allocation
    </button>
  `);
};

window.zyAgtSubmitFulfillReq = async function(id, maxFree) {
  const qty = parseInt(document.getElementById('agt-fulfill-qty')?.value, 10) || 0;
  if (qty <= 0) {
    if (typeof toast === 'function') toast('Enter a valid quantity (at least 1).', 'error');
    return;
  }
  if (typeof maxFree === 'number' && qty > maxFree) {
    if (typeof toast === 'function') toast(`Only ${maxFree} free number(s) available in pool. Enter ${maxFree} or fewer.`, 'error');
    return;
  }
  const btn = document.getElementById('btn-agt-fulfill-confirm');
  if (btn) { btn.disabled = true; btn.textContent = 'Allocating…'; }
  try {
    const res = await apiFetch(`/api/agent-requests/${id}/fulfill`, {
      method: 'POST',
      body: JSON.stringify({ count: qty })
    });
    if (res && (res.success || !res.error)) {
      closeModal();
      if (typeof toast === 'function') toast(`Allocated ${res.allocated || qty} number(s) and fulfilled request!`, 'success');
      pgClientRequests();
    } else {
      if (typeof toast === 'function') toast(res?.error || 'Failed to fulfill request', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Fulfill Allocation'; }
    }
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Failed to fulfill request', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check"></i> Fulfill Allocation'; }
  }
};

window.zyAgtRejectReq = async function(id) {
  const input = await zyPrompt('Optional rejection reason:', '', { title: 'Reject Request', placeholder: 'Reason (optional)', confirmLabel: 'Reject' });
  if (input === null) return;
  const reason = input.trim() || 'Rejected by Agent';
  try {
    const res = await apiFetch(`/api/agent-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
    if (res && (res.success || !res.error)) {
      if (typeof toast === 'function') toast('Request rejected', 'info');
      pgClientRequests();
    } else {
      if (typeof toast === 'function') toast(res?.error || 'Failed to reject request', 'error');
    }
  } catch (err) {
    if (typeof toast === 'function') toast(err.message || 'Failed to reject request', 'error');
  }
};

/* ── router ─────────────────────────────────────────────────── */
(function zyHookAgentPages() {
/* ── Apps Links Directory (Agent Catalog + Apps/Websites + Checked + Adult Safety) ── */
let _agentAppLinksTab = 'all';
let _agentAppLinksData = [];
let _agentAppLinksClients = [];
let _agentAppLinksQuery = '';
let _agentAppLinksPage = 1;
let _agentAppLinksLimit = (() => {
  try {
    const v = parseInt(localStorage.getItem('agent_applinks_limit') || '20', 10);
    return [20, 50, 100, 250, 500, 1000, 1500].includes(v) ? v : 20;
  } catch (_) { return 20; }
})();
let _agentAppLinksMeta = { total: 0, filtered_total: 0, page: 1, limit: 20, total_pages: 1, all_count: 0, apps_count: 0, websites_count: 0, checked_count: 0, blocked_adult_count: 0, allowed_count: 0, latest_count: 0 };
let _agentAppLinksSearchTimer = null;

function _agentSafeUrl(raw) {
  const s = String(raw || '').trim();
  return /^https?:\/\//i.test(s) ? s : '#';
}

async function pgAppLinks(tabOverride, pageOverride) {
  if (tabOverride) {
    const nextTab = tabOverride === 'links' ? 'all' : tabOverride;
    if (nextTab !== _agentAppLinksTab) {
      _agentAppLinksTab = nextTab;
      _agentAppLinksPage = 1;
    }
  }
  if (pageOverride != null) {
    _agentAppLinksPage = Math.max(1, Number(pageOverride) || 1);
  }
  const c = document.getElementById('page-content');
  if (!c) return;

  if (!document.getElementById('agent-applinks-body')) {
    const me = await apiFetch('/api/auth/me', { silent: true }).catch(() => null);
    if (me && typeof window.zyRefreshWhitenoiseNav === 'function') window.zyRefreshWhitenoiseNav(me);
    if (!me || !me.app_links_access) {
      try { sessionStorage.setItem('agent_current_page', 'dashboard'); } catch (_) {}
      c.innerHTML = '';
      if (typeof window.loadPage === 'function') window.loadPage('dashboard');
      return;
    }
    c.innerHTML = `
      <div class="zy-card" style="padding:16px 18px;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;">
          <div>
            <div style="font-weight:800;font-size:15.5px;"><i class="fas fa-link" style="color:#0284c7;margin-right:7px;"></i>Apps &amp; Websites Catalog</div>
            <div style="font-size:12px;color:var(--text-muted,#64748b);margin-top:2px;">Apps and Websites are listed separately. Mark rows Checked to turn them red and move them to your <strong>Checked</strong> tab. Adult/NSFW links are auto-blocked and hidden from Clients.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="zy-btn-grey" id="ag-al-scan-btn" style="height:34px;min-height:34px;padding:0 12px;font-size:12px;" onclick="zyAgentRunAppLinksSafetyScan()">
              <i class="fas fa-shield-halved" style="color:#dc2626;"></i> Safety Scan
            </button>
            <button type="button" class="zy-btn-blue-solid" style="height:34px;min-height:34px;padding:0 12px;font-size:12px;" onclick="zyAgentOpenAppLinkModal()">
              <i class="fas fa-plus"></i> Add Custom Link
            </button>
          </div>
        </div>
        <div class="zy-applinks-tabbar" style="flex-wrap:wrap;gap:8px;">
          <button type="button" id="ag-al-tab-all" class="zy-applinks-tab" onclick="pgAppLinks('all', 1)">
            <i class="fas fa-table"></i> All (<span id="ag-al-cnt-all">0</span>)
          </button>
          <button type="button" id="ag-al-tab-apps" class="zy-applinks-tab" onclick="pgAppLinks('apps', 1)">
            <i class="fas fa-mobile-screen-button"></i> Apps (<span id="ag-al-cnt-apps">0</span>)
          </button>
          <button type="button" id="ag-al-tab-websites" class="zy-applinks-tab" onclick="pgAppLinks('websites', 1)">
            <i class="fas fa-globe"></i> Websites (<span id="ag-al-cnt-websites">0</span>)
          </button>
          <button type="button" id="ag-al-tab-allowed" class="zy-applinks-tab" onclick="pgAppLinks('allowed', 1)">
            <i class="fas fa-check-circle"></i> Allowed (<span id="ag-al-cnt-allowed">0</span>)
          </button>
          <button type="button" id="ag-al-tab-latest" class="zy-applinks-tab" onclick="pgAppLinks('latest', 1)">
            <i class="fas fa-star"></i> Latest (<span id="ag-al-cnt-latest">0</span>)
          </button>
          <button type="button" id="ag-al-tab-checked" class="zy-applinks-tab is-checked-tab" onclick="pgAppLinks('checked', 1)">
            <i class="fas fa-check-double"></i> Checked (<span id="ag-al-cnt-checked">0</span>)
          </button>
          <button type="button" id="ag-al-tab-blocked_adult" class="zy-applinks-tab is-danger" onclick="pgAppLinks('blocked_adult', 1)">
            <i class="fas fa-ban"></i> Blocked Adult (<span id="ag-al-cnt-blocked">0</span>)
          </button>
          <button type="button" id="ag-al-tab-clients" class="zy-applinks-tab" onclick="pgAppLinks('clients', 1)">
            <i class="fas fa-users"></i> Client Access (<span id="ag-al-cnt-clients">0/0</span>)
          </button>
          <div style="margin-left:auto;min-width:210px;">
            <input type="search" id="agent-applinks-search" class="zy-input" placeholder="Search apps, links, clients…" value="${zyEsc(_agentAppLinksQuery)}" oninput="zyAgentFilterAppLinks(this.value)" style="margin:0;padding:7px 10px;">
          </div>
        </div>
        <div id="agent-applinks-body"></div>
      </div>
    `;
  }

  await zyLoadAgentAppLinksPage(true);
}
window.pgAppLinks = pgAppLinks;

async function zyLoadAgentAppLinksPage(refreshClients) {
  const host = document.getElementById('agent-applinks-body');
  if (!host) return;
  const ui = window.ZyInstantUi;

  const setActiveTab = () => {
    ['all', 'apps', 'websites', 'allowed', 'latest', 'checked', 'blocked_adult', 'clients'].forEach(t => {
      const btn = document.getElementById(`ag-al-tab-${t}`);
      if (btn) btn.classList.toggle('active', _agentAppLinksTab === t);
    });
  };
  setActiveTab();

  const hasExisting = Boolean(host.querySelector('.zy-applinks-tbl') || host.querySelector('.zy-access-list'));
  if (!hasExisting) {
    host.innerHTML = `<div style="padding:30px;text-align:center;color:var(--text-muted,#64748b);font-size:13px;"><i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i>Loading…</div>`;
  }

  const doLoad = async () => {
    const reqs = [];
    const apiTab = _agentAppLinksTab === 'clients' ? 'all' : _agentAppLinksTab;
    const qs = new URLSearchParams({
      tab: apiTab,
      page: String(_agentAppLinksPage || 1),
      limit: String(_agentAppLinksLimit || 20)
    });
    if (_agentAppLinksTab !== 'clients' && _agentAppLinksQuery.trim()) {
      qs.set('search', _agentAppLinksQuery.trim());
    }
    reqs.push(apiFetch('/api/app-links?' + qs.toString(), { silent: true }).catch(() => null));
    if (refreshClients || !_agentAppLinksClients.length || _agentAppLinksTab === 'clients') {
      reqs.push(apiFetch(`/api/clients?agent_id=${AGENT_ID}&limit=500`, { silent: true }).catch(() => null));
    }

    const [linksRes, clientsRes] = await Promise.all(reqs);
    _agentAppLinksData = Array.isArray(linksRes?.data) ? linksRes.data : [];
    _agentAppLinksMeta = {
      total: Number(linksRes?.total || 0),
      filtered_total: Number(linksRes?.filtered_total ?? linksRes?.total ?? _agentAppLinksData.length),
      page: Number(linksRes?.page || _agentAppLinksPage || 1),
      limit: Number(linksRes?.limit || _agentAppLinksLimit || 20),
      total_pages: Number(linksRes?.total_pages || 1),
      all_count: Number(linksRes?.all_count ?? linksRes?.total ?? 0),
      apps_count: Number(linksRes?.apps_count || 0),
      websites_count: Number(linksRes?.websites_count || 0),
      checked_count: Number(linksRes?.checked_count || 0),
      blocked_adult_count: Number(linksRes?.blocked_adult_count || 0),
      allowed_count: Number(linksRes?.allowed_count || 0),
      latest_count: Number(linksRes?.latest_count || 0)
    };
    _agentAppLinksPage = _agentAppLinksMeta.page;

    if (clientsRes != null) {
      _agentAppLinksClients = Array.isArray(clientsRes) ? clientsRes : (Array.isArray(clientsRes?.data) ? clientsRes.data : []);
    }
    const enabledClients = _agentAppLinksClients.filter(x => x.app_links_access).length;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('ag-al-cnt-all', _agentAppLinksMeta.all_count.toLocaleString());
    setTxt('ag-al-cnt-apps', _agentAppLinksMeta.apps_count.toLocaleString());
    setTxt('ag-al-cnt-websites', _agentAppLinksMeta.websites_count.toLocaleString());
    setTxt('ag-al-cnt-allowed', _agentAppLinksMeta.allowed_count.toLocaleString());
    setTxt('ag-al-cnt-latest', _agentAppLinksMeta.latest_count.toLocaleString());
    setTxt('ag-al-cnt-checked', _agentAppLinksMeta.checked_count.toLocaleString());
    setTxt('ag-al-cnt-blocked', _agentAppLinksMeta.blocked_adult_count.toLocaleString());
    setTxt('ag-al-cnt-clients', `${enabledClients}/${_agentAppLinksClients.length}`);

    zyRenderAgentAppLinksBody();
  };

  if (hasExisting && ui) {
    await ui.refreshKeepContent(host, doLoad);
  } else {
    await doLoad();
  }
}

window.zyAgentAppLinksGoPage = function(p) {
  _agentAppLinksPage = Math.max(1, Number(p) || 1);
  zyLoadAgentAppLinksPage(false);
};

window.zyAgentAppLinksSetLimit = function(val) {
  const n = Math.max(1, Math.min(2000, parseInt(val, 10) || 20));
  _agentAppLinksLimit = n;
  _agentAppLinksPage = 1;
  try { localStorage.setItem('agent_applinks_limit', String(n)); } catch (_) {}
  zyLoadAgentAppLinksPage(false);
};

window.zyAgentFilterAppLinks = function(q) {
  _agentAppLinksQuery = String(q || '');
  if (_agentAppLinksTab === 'clients') {
    zyRenderAgentAppLinksBody();
    return;
  }
  clearTimeout(_agentAppLinksSearchTimer);
  _agentAppLinksSearchTimer = setTimeout(() => {
    _agentAppLinksPage = 1;
    zyLoadAgentAppLinksPage(false);
  }, 240);
};

window.zyAgentToggleAppLinkCheck = async function(id, nextChecked, btnEl) {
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
      setTimeout(() => zyLoadAgentAppLinksPage(false), nextChecked ? 180 : 0);
    } else if (tr && nextChecked) {
      tr.classList.remove('is-checked-row');
    }
    return;
  }
  const { result: res } = await ui.withRowAction(btnEl, doReq, {
    lockKey: `ag-al-chk-${id}`,
    optimisticPatch: () => { if (tr) tr.classList.toggle('is-checked-row', Boolean(nextChecked)); },
    rollbackPatch: () => { if (tr) tr.classList.toggle('is-checked-row', !nextChecked); }
  });
  if (res && res.success) {
    toast(nextChecked ? 'Marked Checked — moved to Checked tab.' : 'Moved back to active list.', nextChecked ? 'warning' : 'success');
    if (tr) await ui.patchRowOut(tr, 180);
    await zyLoadAgentAppLinksPage(false);
  }
};

window.zyAgentBulkCheckPageAppLinks = async function(nextChecked) {
  const ids = _agentAppLinksData.map(x => Number(x.id)).filter(n => Number.isFinite(n) && n > 0);
  if (!ids.length) return;
  const ui = window.ZyInstantUi;
  const run = async () => apiFetch('/api/app-links/check-toggle', {
    method: 'POST',
    body: JSON.stringify({ ids, checked: Boolean(nextChecked) })
  });
  const res = ui ? (await ui.withRowAction(null, run, { lockKey: 'ag-al-bulk-chk' })).result : await run();
  if (res && res.success) {
    toast(nextChecked ? `Marked ${ids.length} item(s) Checked.` : `Unchecked ${ids.length} item(s).`, 'success');
    await zyLoadAgentAppLinksPage(false);
  }
};

window.zyAgentRunAppLinksSafetyScan = async function() {
  const btn = document.getElementById('ag-al-scan-btn');
  if (btn) btn.disabled = true;
  toast('Scanning your custom links for adult / NSFW content…', 'info');
  try {
    const res = await apiFetch('/api/app-links/safety-scan', {
      method: 'POST',
      body: JSON.stringify({ deep_check: true })
    });
    if (res && res.success) {
      toast(res.message || 'Safety scan finished.', res.newly_blocked ? 'warning' : 'success');
      if (res.newly_blocked > 0) _agentAppLinksTab = 'blocked_adult';
      _agentAppLinksPage = 1;
      await zyLoadAgentAppLinksPage(false);
    }
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.zyAgentSafetyAction = async function(id, action, btnEl) {
  const tr = btnEl && btnEl.closest ? btnEl.closest('tr') : null;
  const ui = window.ZyInstantUi;
  const doReq = async () => apiFetch(`/api/app-links/${id}/safety-action`, {
    method: 'POST',
    body: JSON.stringify({ action })
  });
  const res = ui ? (await ui.withRowAction(btnEl, doReq, { lockKey: `ag-al-safety-${id}`, showSpinner: true })).result : await doReq();
  if (res && res.success) {
    toast(action === 'approve' ? 'Approved and restored.' : 'Moved to Blocked Adult.', action === 'approve' ? 'success' : 'warning');
    if (ui && tr) await ui.patchRowOut(tr, 180);
    await zyLoadAgentAppLinksPage(false);
  }
};

window.zyAgentToggleAppLinkAllow = async function(id, nextAllow, btnEl) {
  const ui = window.ZyInstantUi;
  const doReq = async () => apiFetch('/api/app-links/agent-toggle', {
    method: 'POST',
    body: JSON.stringify({ id: Number(id), allow: Boolean(nextAllow) })
  });
  if (!ui) {
    const res = await doReq();
    if (res && res.success) {
      toast(nextAllow ? 'App allowed for your Clients.' : 'App removed from your Clients.', 'success');
      zyLoadAgentAppLinksPage(false);
    }
    return;
  }
  const prevHtml = btnEl ? btnEl.innerHTML : null;
  const { result: res } = await ui.withRowAction(btnEl, doReq, {
    lockKey: `ag-al-allow-${id}`,
    optimisticPatch: () => {
      if (btnEl) {
        btnEl.classList.toggle('is-allowed', Boolean(nextAllow));
        btnEl.innerHTML = `<i class="fas fa-${nextAllow ? 'check-circle' : 'plus-circle'}"></i> ${nextAllow ? 'Allowed' : 'Allow'}`;
      }
    },
    rollbackPatch: () => {
      if (btnEl && prevHtml !== null) {
        btnEl.classList.toggle('is-allowed', !nextAllow);
        btnEl.innerHTML = prevHtml;
      }
    }
  });
  if (res && res.success) {
    toast(nextAllow ? 'App allowed for your Clients.' : 'App removed from your Clients.', 'success');
    await zyLoadAgentAppLinksPage(false);
  }
};

window.zyAgentToggleAppLinkLatest = async function(id, nextLatest, btnEl) {
  const ui = window.ZyInstantUi;
  const doReq = async () => apiFetch('/api/app-links/agent-toggle', {
    method: 'POST',
    body: JSON.stringify({ id: Number(id), latest: Boolean(nextLatest) })
  });
  if (!ui) {
    const res = await doReq();
    if (res && res.success) {
      toast(nextLatest ? 'Pinned to Latest (and allowed for Clients).' : 'Removed from Latest.', 'success');
      zyLoadAgentAppLinksPage(false);
    }
    return;
  }
  const prevHtml = btnEl ? btnEl.innerHTML : null;
  const { result: res } = await ui.withRowAction(btnEl, doReq, {
    lockKey: `ag-al-latest-${id}`,
    optimisticPatch: () => {
      if (btnEl) {
        btnEl.classList.toggle('is-latest', Boolean(nextLatest));
        btnEl.innerHTML = `<i class="fas fa-star"></i> ${nextLatest ? 'In Latest' : 'Latest'}`;
      }
    },
    rollbackPatch: () => {
      if (btnEl && prevHtml !== null) {
        btnEl.classList.toggle('is-latest', !nextLatest);
        btnEl.innerHTML = prevHtml;
      }
    }
  });
  if (res && res.success) {
    toast(nextLatest ? 'Pinned to Latest (and allowed for Clients).' : 'Removed from Latest.', 'success');
    await zyLoadAgentAppLinksPage(false);
  }
};

window.zyAgentBulkPageAppLinks = async function(allowFlag) {
  const ids = _agentAppLinksData.map(x => Number(x.id)).filter(n => Number.isFinite(n) && n > 0);
  if (!ids.length) return;
  const res = await apiFetch('/api/app-links/agent-toggle', {
    method: 'POST',
    body: JSON.stringify({ ids, allow: Boolean(allowFlag) })
  });
  if (res && res.success) {
    toast(
      allowFlag
        ? `Allowed ${ids.length} app(s) on this page for your Clients.`
        : `Removed ${ids.length} app(s) on this page from your Clients.`,
      'success'
    );
    zyLoadAgentAppLinksPage(false);
  }
};

window.zyAgentOpenAppLinkModal = function(existingId) {
  const item = existingId ? _agentAppLinksData.find(x => Number(x.id) === Number(existingId)) : null;
  const curType = item?.explicit_item_type || '';
  zyModal(item ? 'Edit Link' : 'Add Custom App / Website Link', `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div>
        <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Name *</label>
        <input type="text" id="ag-al-name" class="zy-input" placeholder="e.g. WhatsApp Business" value="${zyEsc(item ? item.name : '')}" maxlength="120">
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">URL *</label>
        <input type="url" id="ag-al-url" class="zy-input" placeholder="https://..." value="${zyEsc(item ? item.url : '')}" maxlength="500">
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Type</label>
        <select id="ag-al-type" class="zy-input">
          <option value="" ${curType === '' ? 'selected' : ''}>Auto Detect (App / Website)</option>
          <option value="app" ${curType === 'app' ? 'selected' : ''}>App</option>
          <option value="website" ${curType === 'website' ? 'selected' : ''}>Website</option>
        </select>
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Category (Optional)</label>
        <input type="text" id="ag-al-cat" class="zy-input" placeholder="e.g. Messaging, Finance, Social" value="${zyEsc(item ? (item.category || '') : '')}" maxlength="60">
      </div>
      <div>
        <label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Notes (Optional)</label>
        <input type="text" id="ag-al-notes" class="zy-input" placeholder="Short instructions for clients" value="${zyEsc(item ? (item.notes || '') : '')}" maxlength="240">
      </div>
      <label style="display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;">
        <input type="checkbox" id="ag-al-pin" ${item && item.pinned_top ? 'checked' : ''}> Feature in Latest (also appears in Dashboard Latest Apps)
      </label>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="zy-btn-blue" onclick="zyAgentSaveAppLink(${item ? Number(item.id) : 'null'})"><i class="fas fa-save"></i> ${item ? 'Save Changes' : 'Add Link'}</button>
  `);
};

window.zyAgentSaveAppLink = async function(editId) {
  const name = (document.getElementById('ag-al-name')?.value || '').trim();
  const url = (document.getElementById('ag-al-url')?.value || '').trim();
  const item_type = document.getElementById('ag-al-type')?.value || '';
  const category = (document.getElementById('ag-al-cat')?.value || '').trim();
  const notes = (document.getElementById('ag-al-notes')?.value || '').trim();
  const pinned_top = Boolean(document.getElementById('ag-al-pin')?.checked);
  if (!name || !url) {
    toast('Name and URL are required.', 'error');
    return;
  }
  const endpoint = editId ? `/api/app-links/${editId}` : '/api/app-links';
  const method = editId ? 'PATCH' : 'POST';
  const res = await apiFetch(endpoint, {
    method,
    body: JSON.stringify({ name, url, item_type, category, notes, pinned_top })
  });
  if (res && (res.success || res.data || res.id)) {
    closeModal();
    if (res.safety_blocked) {
      toast(res.message || 'Adult/NSFW link auto-blocked and hidden from Clients.', 'warning');
    } else {
      toast(editId ? 'Link updated!' : 'Link added for your clients!', 'success');
    }
    zyLoadAgentAppLinksPage(false);
  }
};

window.zyAgentDeleteAppLink = async function(id) {
  const res = await apiFetch(`/api/app-links/${id}`, { method: 'DELETE' });
  if (res && res.success) {
    toast('Link deleted.', 'success');
    zyLoadAgentAppLinksPage(false);
  }
};

function zyRenderAgentAppLinksBody() {
  const host = document.getElementById('agent-applinks-body');
  if (!host) return;
  const q = _agentAppLinksQuery.trim().toLowerCase();

  if (_agentAppLinksTab === 'clients') {
    const list = _agentAppLinksClients
      .filter(cl => !q || String(cl.username || '').toLowerCase().includes(q) || String(cl.full_name || '').toLowerCase().includes(q))
      .sort((a, b) => String(a.username || '').localeCompare(String(b.username || ''), undefined, { sensitivity: 'base' }));
    if (!list.length) {
      host.innerHTML = `<div class="zy-empty" style="padding:30px;">No clients found.</div>`;
      return;
    }
    host.innerHTML = `
      <div style="font-size:12px;color:var(--text-muted,#64748b);margin-bottom:12px;padding:9px 12px;background:var(--bg-hover,#f8fafc);border-radius:8px;">
        <i class="fas fa-circle-info" style="color:#0284c7;margin-right:6px;"></i>
        Choose which Clients can access the <strong>Apps Links</strong> page. Enabled Clients will see only the apps you marked <strong>Allowed</strong>.
      </div>
      <div class="zy-access-list">
        ${list.map(cl => {
          const on = Boolean(cl.app_links_access);
          return `
            <div class="zy-access-row">
              <div>
                <div style="font-weight:700;font-size:13px;">${zyEsc(cl.username || '—')} <span style="font-weight:400;color:var(--text-muted,#64748b);font-size:12px;">${cl.full_name ? `· ${zyEsc(cl.full_name)}` : ''}</span></div>
                <div style="font-size:11.5px;color:var(--text-muted,#64748b);">Status: ${zyEsc(cl.status || 'active')}</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span class="badge ${on ? 'badge-green' : ''}" style="${on ? '' : 'background:var(--bg-hover,#f1f5f9);color:#64748b;'}">${on ? 'Visible' : 'Hidden'}</span>
                <button type="button" class="${on ? 'zy-btn-grey' : 'zy-btn-blue'}" onclick="zyAgentToggleClientAppLinks(${Number(cl.id)}, ${on ? 'false' : 'true'}, this)">
                  <i class="fas fa-${on ? 'eye-slash' : 'check'}" style="margin-right:4px;"></i>${on ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    return;
  }

  const isCheckedTab = _agentAppLinksTab === 'checked';
  const isBlockedTab = _agentAppLinksTab === 'blocked_adult';
  const limitSelectTop = typeof window.zyRenderAppLinksLimitSelect === 'function'
    ? window.zyRenderAppLinksLimitSelect({ limit: _agentAppLinksLimit, onLimitFn: 'zyAgentAppLinksSetLimit', id: 'ag-al-top-limit' })
    : '';

  const items = _agentAppLinksData;
  if (!items.length) {
    const emptyMsg = isBlockedTab
      ? 'No adult / NSFW links detected or blocked. Clients are protected automatically.'
      : isCheckedTab
        ? 'No Checked items yet. Click <strong>Unchecked</strong> on any App or Website row to mark it red and move it here.'
        : _agentAppLinksTab === 'allowed'
          ? 'No apps allowed for your Clients yet. Open <strong>All</strong>, <strong>Apps</strong>, or <strong>Websites</strong> and click <strong>Allow</strong>.'
          : _agentAppLinksTab === 'latest'
            ? 'No apps pinned to Latest yet. Click <strong>Latest</strong> on any app to feature it in your Clients’ Latest list.'
            : 'No matching links found.';
    host.innerHTML = `
      <div class="zy-al-toolbar"><div class="zy-al-toolbar-left">${limitSelectTop}</div></div>
      <div class="zy-empty" style="padding:36px;">${emptyMsg}</div>
    `;
    return;
  }

  const offset = (_agentAppLinksMeta.page - 1) * _agentAppLinksMeta.limit;
  const pagerHtml = typeof window.zyRenderAppLinksPager === 'function'
    ? window.zyRenderAppLinksPager({
        page: _agentAppLinksMeta.page,
        totalPages: _agentAppLinksMeta.total_pages,
        total: _agentAppLinksMeta.filtered_total,
        limit: _agentAppLinksMeta.limit,
        onPageFn: 'zyAgentAppLinksGoPage',
        onLimitFn: 'zyAgentAppLinksSetLimit',
        idPrefix: 'ag-al'
      })
    : '';

  host.innerHTML = `
    <div class="zy-al-toolbar">
      <div class="zy-al-toolbar-left">
        ${limitSelectTop}
        <span style="font-size:12px;color:var(--text-muted,#64748b);">
          Page <strong>${_agentAppLinksMeta.page.toLocaleString()}</strong> of <strong>${_agentAppLinksMeta.total_pages.toLocaleString()}</strong> · Showing <strong>${items.length.toLocaleString()}</strong> of <strong>${_agentAppLinksMeta.filtered_total.toLocaleString()}</strong>
        </span>
      </div>
      <div class="zy-al-toolbar-right">
        ${!isBlockedTab ? (isCheckedTab
          ? `<button type="button" class="zy-al-check-btn is-checked" onclick="zyAgentBulkCheckPageAppLinks(false)"><i class="fas fa-rotate-left"></i> Uncheck Page (${items.length})</button>`
          : `
            <button type="button" class="zy-al-check-btn" onclick="zyAgentBulkCheckPageAppLinks(true)"><i class="fas fa-check-double"></i> Check Page (${items.length})</button>
            <button type="button" class="zy-al-toggle-btn is-allowed" onclick="zyAgentBulkPageAppLinks(true)"><i class="fas fa-check-circle"></i> Allow Page (${items.length})</button>
            <button type="button" class="zy-al-toggle-btn" onclick="zyAgentBulkPageAppLinks(false)"><i class="fas fa-ban"></i> Remove Page</button>
          `) : ''}
      </div>
    </div>
    <div class="zy-applinks-tbl-wrap zy-applinks-excel-wrap">
      <table class="zy-dt zy-applinks-tbl zy-applinks-excel">
        <thead>
          <tr>
            <th style="width:58px;text-align:center;">#</th>
            <th style="width:22%;">Name</th>
            <th style="width:102px;text-align:center;">Type</th>
            <th style="width:24%;">Link</th>
            ${isBlockedTab
              ? `<th style="width:170px;">Detection Reason</th>`
              : `<th style="width:128px;text-align:center;">Checked / Unchecked</th>`}
            <th style="text-align:right;">Client Visibility &amp; Actions</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((it, idx) => {
            const href = _agentSafeUrl(it.url);
            const rawUrl = String(it.url || '').trim();
            const isMine = Boolean(it.is_mine || (it.agent_id != null && Number(it.agent_id) === Number(AGENT_ID)));
            const isAllowed = Boolean(it.agent_allowed);
            const isLatest = Boolean(it.agent_latest);
            const isApp = it.item_type === 'app';
            const isChecked = Boolean(it.is_checked || isCheckedTab);
            const rowCls = isBlockedTab ? 'is-adult-row' : (isChecked ? 'is-checked-row' : '');
            return `
              <tr class="${rowCls}">
                <td class="zy-applink-num-td"><span class="zy-applink-num">${(offset + idx + 1).toLocaleString()}</span></td>
                <td class="zy-applink-name-td">
                  <div class="zy-applink-name-line">
                    <span class="zy-applink-name-txt">${zyEsc(it.name || 'App Link')}</span>
                    ${isMine ? `<span class="badge badge-blue" style="font-size:9.5px;padding:1px 6px;">Mine</span>` : `<span class="zy-applink-cat-tag">Global</span>`}
                    ${it.category ? `<span class="zy-applink-cat-tag">${zyEsc(it.category)}</span>` : ''}
                  </div>
                  ${it.notes ? `<div class="zy-applink-card-note">${zyEsc(it.notes)}</div>` : ''}
                </td>
                <td style="text-align:center;">
                  <span class="zy-al-type-badge ${isApp ? 'is-app' : 'is-website'}">
                    <i class="fas fa-${isApp ? 'mobile-screen-button' : 'globe'}"></i> ${isApp ? 'App' : 'Website'}
                  </span>
                </td>
                <td class="zy-applink-url-td">
                  <a class="zy-applink-url-anchor" href="${zyEsc(href)}" target="_blank" rel="noopener noreferrer" title="${zyEsc(rawUrl)}">${zyEsc(rawUrl || href)}</a>
                </td>
                ${isBlockedTab ? `
                  <td>
                    <span class="zy-al-adult-reason"><i class="fas fa-triangle-exclamation"></i> ${zyEsc(it.safety_reason || 'Adult / NSFW content')}</span>
                  </td>
                ` : `
                  <td style="text-align:center;">
                    <button type="button" class="zy-al-check-btn ${isChecked ? 'is-checked' : ''}" onclick="zyAgentToggleAppLinkCheck(${Number(it.id)}, ${isChecked ? 'false' : 'true'}, this)" title="${isChecked ? 'Click to Uncheck and restore' : 'Click to mark Checked (turns red & moves to Checked tab)'}">
                      <i class="fas fa-${isChecked ? 'check-square' : 'square'}"></i> ${isChecked ? 'Checked' : 'Unchecked'}
                    </button>
                  </td>
                `}
                <td style="text-align:right;white-space:nowrap;">
                  <div class="zy-applink-row-actions" style="justify-content:flex-end;">
                    ${isBlockedTab ? (isMine ? `
                      <button type="button" class="zy-al-toggle-btn is-allowed" onclick="zyAgentSafetyAction(${Number(it.id)}, 'approve', this)"><i class="fas fa-check"></i> Approve</button>
                      <button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#ef4444;" onclick="zyAgentDeleteAppLink(${Number(it.id)})" title="Delete"><i class="fas fa-trash"></i></button>
                    ` : `<span style="font-size:11px;color:var(--text-muted,#64748b);font-weight:700;">Blocked by Owner</span>`) : `
                      <button type="button" class="zy-al-toggle-btn ${isAllowed ? 'is-allowed' : ''}" onclick="zyAgentToggleAppLinkAllow(${Number(it.id)}, ${isAllowed ? 'false' : 'true'}, this)" title="${isAllowed ? 'Allowed for Clients — click to remove' : 'Click to allow for your Clients'}">
                        <i class="fas fa-${isAllowed ? 'check-circle' : 'plus-circle'}"></i> ${isAllowed ? 'Allowed' : 'Allow'}
                      </button>
                      <button type="button" class="zy-al-toggle-btn ${isLatest ? 'is-latest' : ''}" onclick="zyAgentToggleAppLinkLatest(${Number(it.id)}, ${isLatest ? 'false' : 'true'}, this)" title="${isLatest ? 'Pinned to Latest — click to unpin' : 'Click to feature in Latest'}">
                        <i class="fas fa-star"></i> ${isLatest ? 'In Latest' : 'Latest'}
                      </button>
                      <button type="button" class="zy-applink-copy-btn" data-url="${zyEsc(rawUrl || href)}" onclick="zyCopyAppLinkUrl(this)" title="Copy Link"><i class="far fa-copy"></i></button>
                      <a class="zy-applink-open-btn" href="${zyEsc(href)}" target="_blank" rel="noopener noreferrer" title="Open Link"><i class="fas fa-arrow-up-right-from-square"></i></a>
                      ${isMine ? `
                        <button type="button" class="apx-btn apx-btn-icon apx-btn-small" onclick="zyAgentOpenAppLinkModal(${Number(it.id)})" title="Edit"><i class="fas fa-pen"></i></button>
                        <button type="button" class="apx-btn apx-btn-icon apx-btn-small" style="color:#ef4444;" onclick="zyAgentDeleteAppLink(${Number(it.id)})" title="Delete"><i class="fas fa-trash"></i></button>
                      ` : ''}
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

window.zyAgentToggleClientAppLinks = async function(clientId, enable, btnEl) {
  const ui = window.ZyInstantUi;
  const doReq = async () => apiFetch(`/api/clients/${clientId}`, {
    method: 'PATCH',
    body: JSON.stringify({ app_links_access: Boolean(enable) })
  });
  const res = ui ? (await ui.withRowAction(btnEl, doReq, { lockKey: `ag-al-cl-${clientId}`, showSpinner: true })).result : await doReq();
  if (res && (res.id || res.success)) {
    toast(enable ? 'Apps Links enabled for this client.' : 'Apps Links hidden for this client.', 'success');
    await zyLoadAgentAppLinksPage(true);
  }
};

/* ═══ BLOCKED / INACTIVE NUMBERS (AGENT) ═══════════════════════ */
/* Agent Blocked Numbers view removed: all blocked & Lamix-reclaimed numbers are managed strictly by Owner. */

/* ═══ AGENT ALLOCATION HISTORY (PRIVATE AGENT-POOL LOGS) ═══════ */
const zyAgtAllocHistState = { type: 'all', client_id: '', search: '', page: 1, limit: 20 };
let zyAgtAllocHistSearchTimer = null;

function zyAgtAllocHistBadge(cat, label) {
  const map = {
    allocation: { bg: '#ecfdf5', fg: '#047857', bd: '#a7f3d0', icon: 'fa-plus-circle' },
    request:    { bg: '#eff6ff', fg: '#1d4ed8', bd: '#bfdbfe', icon: 'fa-paper-plane' },
    return:     { bg: '#fff7ed', fg: '#c2410c', bd: '#fed7aa', icon: 'fa-rotate-left' },
    transfer:   { bg: '#f5f3ff', fg: '#6d28d9', bd: '#ddd6fe', icon: 'fa-right-left' }
  };
  const st = map[cat] || { bg: '#f1f5f9', fg: '#334155', bd: '#cbd5e1', icon: 'fa-circle-info' };
  return `<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:6px;font-size:11.5px;font-weight:700;background:${st.bg};color:${st.fg};border:1px solid ${st.bd};white-space:nowrap;"><i class="fas ${st.icon}" style="font-size:10px;"></i>${zyEsc(label || cat || 'Event')}</span>`;
}

function zyAgtAllocHistPaytermBadge(pt) {
  const v = String(pt || '').trim();
  if (!v) return '<span style="color:#94a3b8;">—</span>';
  const low = v.toLowerCase();
  const isMonthly = low.includes('month');
  const isWeekly = low.includes('week');
  const bg = isMonthly ? '#f0f9ff' : isWeekly ? '#fefce8' : '#f1f5f9';
  const fg = isMonthly ? '#0369a1' : isWeekly ? '#a16207' : '#475569';
  const bd = isMonthly ? '#bae6fd' : isWeekly ? '#fde68a' : '#cbd5e1';
  return `<span style="display:inline-block;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;background:${bg};color:${fg};border:1px solid ${bd};white-space:nowrap;">${zyEsc(v)}</span>`;
}

async function zyAgtAllocHistLoad() {
  const wrap = document.getElementById('agt-alloc-hist-body');
  if (!wrap) return;
  const ws = (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise()) ? 'whitenoise' : 'main';
  wrap.innerHTML = `<div class="zy-loading" style="padding:32px;text-align:center;color:#64748b;"><i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i>Loading allocation history…</div>`;
  try {
    const qs = new URLSearchParams({
      workspace: ws,
      type: zyAgtAllocHistState.type || 'all',
      page: String(zyAgtAllocHistState.page || 1),
      limit: String(zyAgtAllocHistState.limit || 20)
    });
    if (zyAgtAllocHistState.client_id) qs.set('client_id', String(zyAgtAllocHistState.client_id));
    if (zyAgtAllocHistState.search) qs.set('search', zyAgtAllocHistState.search);

    const res = await apiFetch('/api/agent/allocation-history?' + qs.toString());
    const rows = Array.isArray(res?.data) ? res.data : [];
    const total = Number(res?.total || 0);
    const page = Number(res?.page || zyAgtAllocHistState.page || 1);
    const limit = Number(res?.limit || zyAgtAllocHistState.limit || 20);
    const sum = res?.summary || {};
    const clients = Array.isArray(res?.clients) ? res.clients : [];

    // Update KPI cards
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setTxt('agt-ah-kpi-total', Number(sum.total || 0).toLocaleString());
    setTxt('agt-ah-kpi-alloc', `${Number(sum.allocations || 0).toLocaleString()} (${Number(sum.total_nums_allocated || 0).toLocaleString()} nums)`);
    setTxt('agt-ah-kpi-req', Number(sum.requests || 0).toLocaleString());
    setTxt('agt-ah-kpi-ret', `${Number(sum.returns || 0).toLocaleString()} (${Number(sum.total_nums_returned || 0).toLocaleString()} nums)`);

    // Update tab counts
    setTxt('agt-ah-cnt-all', Number(sum.total || 0));
    setTxt('agt-ah-cnt-allocation', Number(sum.allocations || 0));
    setTxt('agt-ah-cnt-request', Number(sum.requests || 0));
    setTxt('agt-ah-cnt-return', Number(sum.returns || 0));
    setTxt('agt-ah-cnt-transfer', Number(sum.transfers || 0));

    // Populate client filter dropdown preserving current selection
    const sel = document.getElementById('agt-ah-client-sel');
    if (sel) {
      const curVal = String(zyAgtAllocHistState.client_id || '');
      const opts = [`<option value="">All My Clients (${clients.length})</option>`]
        .concat(clients.map(c => `<option value="${Number(c.id)}"${String(c.id) === curVal ? ' selected' : ''}>${zyEsc(c.username)}</option>`));
      sel.innerHTML = opts.join('');
    }

    // Highlight active tab
    document.querySelectorAll('#agt-ah-tabs .agt-ah-tab').forEach(btn => {
      const active = btn.getAttribute('data-type') === zyAgtAllocHistState.type;
      btn.style.background = active ? '#0284c7' : '#f8fafc';
      btn.style.color = active ? '#ffffff' : '#334155';
      btn.style.borderColor = active ? '#0284c7' : '#e2e8f0';
    });

    if (!rows.length) {
      wrap.innerHTML = `
        <div style="padding:44px 20px;text-align:center;color:#64748b;">
          <i class="fas fa-clock-rotate-left" style="font-size:30px;color:#cbd5e1;margin-bottom:10px;display:block;"></i>
          <div style="font-weight:700;color:#334155;font-size:14px;">No allocation history records found</div>
          <div style="font-size:12.5px;margin-top:4px;">Client allocations, number requests, returns, and transfers will appear here automatically.</div>
        </div>`;
      return;
    }

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const startIdx = (page - 1) * limit + 1;
    const endIdx = Math.min(total, page * limit);

    const tableRows = rows.map(e => {
      const isAgentActor = String(e.actor_role || '').toLowerCase() === 'agent';
      const roleChip = isAgentActor
        ? `<span style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;background:#e0f2fe;color:#0369a1;margin-left:5px;">You</span>`
        : `<span style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;background:#dcfce7;color:#15803d;margin-left:5px;">Client</span>`;
      const qtyColor = e.category === 'return' ? '#c2410c' : e.category === 'allocation' ? '#047857' : '#1d4ed8';
      const qtyBg = e.category === 'return' ? '#fff7ed' : e.category === 'allocation' ? '#ecfdf5' : '#eff6ff';
      return [
        `<span style="white-space:nowrap;font-size:12px;color:#475569;font-weight:600;">${zyEsc(fmtShort(e.timestamp))}</span>`,
        zyAgtAllocHistBadge(e.category, e.action_label),
        `<div style="white-space:nowrap;"><strong style="color:#0f172a;">${zyEsc(e.actor_name || '—')}</strong>${roleChip}</div>`,
        `<strong style="color:#1e293b;">${zyEsc(e.range_name || '—')}</strong>`,
        zyAgtAllocHistPaytermBadge(e.payterm),
        `<span style="display:inline-block;padding:2px 9px;border-radius:6px;font-weight:800;font-size:12px;background:${qtyBg};color:${qtyColor};">${Number(e.count || 0).toLocaleString()}</span>`,
        `<span style="font-size:12px;color:#475569;word-break:break-word;">${zyEsc(e.detail || '—')}</span>`,
        statusBadge(e.status || 'completed')
      ];
    });

    const pagerHtml = totalPages > 1 ? `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-top:1px solid #e2e8f0;background:#f8fafc;">
        <div style="font-size:12.5px;color:#64748b;font-weight:600;">Showing ${startIdx}–${endIdx} of ${total.toLocaleString()} events</div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button class="btn btn-outline btn-sm" ${page <= 1 ? 'disabled' : ''} onclick="window.zyAgtAllocHistPage(${page - 1})"><i class="fas fa-chevron-left"></i> Prev</button>
          <span style="font-size:12.5px;font-weight:700;color:#334155;padding:0 8px;">Page ${page} / ${totalPages}</span>
          <button class="btn btn-outline btn-sm" ${page >= totalPages ? 'disabled' : ''} onclick="window.zyAgtAllocHistPage(${page + 1})">Next <i class="fas fa-chevron-right"></i></button>
        </div>
      </div>` : `
      <div style="padding:10px 16px;border-top:1px solid #e2e8f0;background:#f8fafc;font-size:12px;color:#64748b;font-weight:600;">
        Showing ${startIdx}–${endIdx} of ${total.toLocaleString()} events
      </div>`;

    wrap.innerHTML = `
      <div style="overflow-x:auto;">
        ${buildTable(['Date / Time', 'Action', 'Client / Account', 'Range', 'Payterm', 'Qty', 'Details', 'Status'], tableRows)}
      </div>
      ${pagerHtml}`;
  } catch (err) {
    console.error('Agent allocation history load error:', err);
    wrap.innerHTML = `<div style="padding:28px;text-align:center;color:#dc2626;font-weight:600;">Failed to load allocation history. Please try refreshing.</div>`;
    toast('Failed to load allocation history', 'error');
  }
}

window.zyAgtAllocHistSetType = function (type) {
  zyAgtAllocHistState.type = type || 'all';
  zyAgtAllocHistState.page = 1;
  zyAgtAllocHistLoad();
};

window.zyAgtAllocHistSetClient = function (clientId) {
  zyAgtAllocHistState.client_id = clientId || '';
  zyAgtAllocHistState.page = 1;
  zyAgtAllocHistLoad();
};

window.zyAgtAllocHistSetSearch = function (val) {
  clearTimeout(zyAgtAllocHistSearchTimer);
  zyAgtAllocHistSearchTimer = setTimeout(() => {
    zyAgtAllocHistState.search = String(val || '').trim();
    zyAgtAllocHistState.page = 1;
    zyAgtAllocHistLoad();
  }, 260);
};

window.zyAgtAllocHistPage = function (p) {
  zyAgtAllocHistState.page = Math.max(1, Number(p) || 1);
  zyAgtAllocHistLoad();
};

window.zyAgtAllocHistRefresh = function () {
  zyAgtAllocHistLoad();
};

async function pgAgentAllocationHistory(resetState = true) {
  if (resetState) {
    zyAgtAllocHistState.type = 'all';
    zyAgtAllocHistState.client_id = '';
    zyAgtAllocHistState.search = '';
    zyAgtAllocHistState.page = 1;
  }
  const c = document.getElementById('page-content');
  zyCrumb(['Allocation History']);
  c.innerHTML = `
    <div class="page-header" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
      <div>
        <div class="page-title" style="display:flex;align-items:center;gap:8px;">
          <i class="fas fa-clock-rotate-left" style="color:#0284c7;"></i> Allocation History
        </div>
        <div class="page-subtitle">Private log of your clients' number allocations, requests, returns, and transfers</div>
      </div>
      <div class="page-actions">
        <button class="btn btn-outline btn-sm" onclick="window.zyAgtAllocHistRefresh()">
          <i class="fas fa-rotate"></i> Refresh
        </button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:16px;">
      <div class="card" style="padding:14px 16px;border-left:4px solid #0284c7;">
        <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;">Total Events</div>
        <div id="agt-ah-kpi-total" style="font-size:22px;font-weight:800;color:#0f172a;margin-top:4px;">—</div>
      </div>
      <div class="card" style="padding:14px 16px;border-left:4px solid #10b981;">
        <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;">Allocations</div>
        <div id="agt-ah-kpi-alloc" style="font-size:18px;font-weight:800;color:#047857;margin-top:6px;">—</div>
      </div>
      <div class="card" style="padding:14px 16px;border-left:4px solid #2563eb;">
        <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;">Client Requests</div>
        <div id="agt-ah-kpi-req" style="font-size:22px;font-weight:800;color:#1d4ed8;margin-top:4px;">—</div>
      </div>
      <div class="card" style="padding:14px 16px;border-left:4px solid #ea580c;">
        <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;">Returns</div>
        <div id="agt-ah-kpi-ret" style="font-size:18px;font-weight:800;color:#c2410c;margin-top:6px;">—</div>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px;padding:12px 14px;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
        <div id="agt-ah-tabs" style="display:flex;flex-wrap:wrap;gap:6px;">
          <button class="agt-ah-tab" data-type="all" onclick="window.zyAgtAllocHistSetType('all')" style="padding:6px 12px;border-radius:7px;border:1px solid #0284c7;background:#0284c7;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer;">
            All <span id="agt-ah-cnt-all" style="opacity:.85;margin-left:3px;">0</span>
          </button>
          <button class="agt-ah-tab" data-type="allocation" onclick="window.zyAgtAllocHistSetType('allocation')" style="padding:6px 12px;border-radius:7px;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer;">
            Allocations <span id="agt-ah-cnt-allocation" style="opacity:.8;margin-left:3px;">0</span>
          </button>
          <button class="agt-ah-tab" data-type="request" onclick="window.zyAgtAllocHistSetType('request')" style="padding:6px 12px;border-radius:7px;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer;">
            Requests <span id="agt-ah-cnt-request" style="opacity:.8;margin-left:3px;">0</span>
          </button>
          <button class="agt-ah-tab" data-type="return" onclick="window.zyAgtAllocHistSetType('return')" style="padding:6px 12px;border-radius:7px;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer;">
            Returns <span id="agt-ah-cnt-return" style="opacity:.8;margin-left:3px;">0</span>
          </button>
          <button class="agt-ah-tab" data-type="transfer" onclick="window.zyAgtAllocHistSetType('transfer')" style="padding:6px 12px;border-radius:7px;border:1px solid #e2e8f0;background:#f8fafc;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer;">
            Transfers <span id="agt-ah-cnt-transfer" style="opacity:.8;margin-left:3px;">0</span>
          </button>
        </div>

        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <select id="agt-ah-client-sel" onchange="window.zyAgtAllocHistSetClient(this.value)" style="padding:7px 10px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;font-weight:600;color:#1e293b;background:#fff;min-width:170px;">
            <option value="">All My Clients</option>
          </select>
          <input type="text" id="agt-ah-search" placeholder="Search client, range, notes…" oninput="window.zyAgtAllocHistSetSearch(this.value)" style="padding:7px 11px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;color:#1e293b;background:#fff;min-width:200px;">
        </div>
      </div>
    </div>

    <div class="card" id="agt-alloc-hist-body" style="padding:0;overflow:hidden;"></div>
  `;
  zyAgtAllocHistLoad();
}

/* ═══ APPS METHOD VIDEO VAULT (AGENT) ════════════════════════ */
window._zyMvState = {
  tab: 'vault',
  search: '',
  data: null,
  linkDrafts: []
};

async function pgMethodVault(tabOverride) {
  if (tabOverride) window._zyMvState.tab = tabOverride;
  const c = document.getElementById('page-content');
  zyCrumb(['Apps Method']);
  c.innerHTML = `
    <div class="page-header" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title" style="display:flex;align-items:center;gap:8px;">
          <i class="fas fa-film" style="color:#7c3aed;"></i> Apps Method Video Vault
        </div>
        <div class="page-subtitle">Store protected app method videos &amp; links (25 GB shared cap), approve client Need requests, or send directly to any Client, Group, or Channel with auto-expiring timers.</div>
      </div>
      <div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" onclick="zyMvLoadOverview()"><i class="fas fa-rotate"></i> Refresh</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="zyMvOpenUploadModal()"><i class="fas fa-cloud-arrow-up"></i> Upload App Method</button>
      </div>
    </div>

    <div id="zy-mv-agent-root">
      <div class="card" style="padding:28px;text-align:center;color:var(--sp-text-muted,#64748b);">
        <i class="fas fa-spinner fa-spin" style="font-size:20px;color:#7c3aed;margin-bottom:8px;"></i>
        <div>Loading Method Vault…</div>
      </div>
    </div>
  `;
  await zyMvLoadOverview();
}

window.zyMvLoadOverview = async function() {
  const root = document.getElementById('zy-mv-agent-root');
  if (!root) return;
  try {
    const res = await apiFetch('/api/method-vault/agent/overview');
    if (!res || res.error) {
      root.innerHTML = `<div class="card" style="padding:24px;text-align:center;color:#b91c1c;"><i class="fas fa-lock" style="font-size:22px;margin-bottom:8px;"></i><div>${zyEsc(res?.error || 'Apps Method Vault access is not enabled for your account. Ask Owner to enable it in General Settings.')}</div></div>`;
      return;
    }
    window._zyMvState.data = res;
    zyMvRenderAgentView();
  } catch (err) {
    root.innerHTML = `<div class="card" style="padding:24px;text-align:center;color:#b91c1c;">${zyEsc(err.message || 'Failed to load Method Vault')}</div>`;
  }
};

window.zyMvSwitchTab = function(tab) {
  window._zyMvState.tab = tab;
  zyMvRenderAgentView();
};

window.zyMvSetSearch = function(val) {
  window._zyMvState.search = String(val || '');
  zyMvRenderAgentView();
};

function zyMvRenderAgentView() {
  const root = document.getElementById('zy-mv-agent-root');
  const d = window._zyMvState.data;
  if (!root || !d) return;

  const st = d.storage || {};
  const methods = Array.isArray(d.methods) ? d.methods : [];
  const requests = Array.isArray(d.requests) ? d.requests : [];
  const pendingReqs = requests.filter(r => String(r.status || '').toLowerCase() === 'pending');

  const usedGb = Number(st.used_gb || 0).toFixed(2);
  const maxGb = Number(st.max_gb || 25).toFixed(0);
  const pct = Math.min(100, Math.max(0, Number(st.used_percent || 0)));
  const barColor = pct >= 90 ? '#dc2626' : (pct >= 75 ? '#d97706' : '#7c3aed');
  const freeDisk = st.disk_free_gb != null ? `${Number(st.disk_free_gb).toFixed(1)} GB VPS free` : 'VPS Protected';

  const q = String(window._zyMvState.search || '').trim().toLowerCase();
  const filteredMethods = q
    ? methods.filter(m =>
        String(m.app_name || '').toLowerCase().includes(q) ||
        String(m.description || '').toLowerCase().includes(q)
      )
    : methods;

  const activeTab = window._zyMvState.tab || 'vault';

  root.innerHTML = `
    <!-- Storage & KPI Overview -->
    <div class="zy-mv-stats-grid">
      <div class="card zy-mv-meter-card">
        <div class="zy-mv-owner-meter-top">
          <div>
            <div style="font-size:13px;font-weight:800;color:var(--sp-text-primary,#0f172a);"><i class="fas fa-hard-drive" style="color:#7c3aed;margin-right:5px;"></i> Shared Vault Storage Cap (${maxGb} GB Max)</div>
            <div style="font-size:11.5px;color:var(--sp-text-muted,#64748b);margin-top:2px;">Your Videos: <strong>${Number(st.agent_used_mb || 0).toFixed(1)} MB</strong> · Delete any old method to immediately free VPS space (${zyEsc(freeDisk)}).</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:15px;font-weight:800;color:${barColor};font-variant-numeric:tabular-nums;">${usedGb} GB / ${maxGb} GB</div>
            <div style="font-size:11px;color:var(--sp-text-muted,#64748b);">${pct}% used</div>
          </div>
        </div>
        <div class="zy-mv-progress-track">
          <div class="zy-mv-progress-fill" style="width:${pct}%;background:${barColor};"></div>
        </div>
      </div>

      <div class="card zy-mv-kpi-mini">
        <div class="zy-mv-kpi-lbl">Saved Methods</div>
        <div class="zy-mv-kpi-val" style="color:#7c3aed;">${methods.length}</div>
        <div class="zy-mv-kpi-sub">${methods.filter(m => m.active !== false).length} Active for Clients</div>
      </div>

      <div class="card zy-mv-kpi-mini" style="cursor:pointer;" onclick="zyMvSwitchTab('requests')">
        <div class="zy-mv-kpi-lbl">Pending Requests</div>
        <div class="zy-mv-kpi-val" style="color:${pendingReqs.length ? '#d97706' : '#059669'};">${pendingReqs.length}</div>
        <div class="zy-mv-kpi-sub">${Number(d.active_grants_count || 0)} Active Unlocks</div>
      </div>
    </div>

    <!-- Tabs + Toolbar -->
    <div class="card" style="padding:12px 14px;margin-bottom:14px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="zy-mv-tab-btn ${activeTab === 'vault' ? 'is-active' : ''}" onclick="zyMvSwitchTab('vault')">
            <i class="fas fa-film"></i> Method Storage <span class="zy-mv-tab-cnt">${methods.length}</span>
          </button>
          <button type="button" class="zy-mv-tab-btn ${activeTab === 'requests' ? 'is-active' : ''}" onclick="zyMvSwitchTab('requests')">
            <i class="fas fa-inbox"></i> Client Requests ${pendingReqs.length ? `<span class="zy-mv-tab-cnt is-alert">${pendingReqs.length}</span>` : `<span class="zy-mv-tab-cnt">${requests.length}</span>`}
          </button>
        </div>
        ${activeTab === 'vault' ? `
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <input type="text" class="zy-input" style="min-width:210px;height:34px;font-size:12.5px;" placeholder="Search app name or caption…" value="${zyEsc(window._zyMvState.search)}" oninput="zyMvSetSearch(this.value)">
          </div>
        ` : ''}
      </div>
    </div>

    ${activeTab === 'vault' ? zyMvRenderMethodsGrid(filteredMethods) : zyMvRenderRequestsPanel(requests)}
  `;
}

function zyMvRenderMethodsGrid(list) {
  if (!list.length) {
    return `
      <div class="card" style="padding:36px 20px;text-align:center;">
        <i class="fas fa-film" style="font-size:34px;color:#a78bfa;margin-bottom:10px;"></i>
        <div style="font-size:15px;font-weight:800;color:var(--sp-text-primary,#0f172a);margin-bottom:4px;">No App Methods Saved Yet</div>
        <div style="font-size:12.5px;color:var(--sp-text-muted,#64748b);margin-bottom:14px;">Upload your first App Method video + caption + links to share securely with clients.</div>
        <button type="button" class="btn btn-primary btn-sm" onclick="zyMvOpenUploadModal()"><i class="fas fa-cloud-arrow-up"></i> Upload App Method</button>
      </div>
    `;
  }

  return `
    <div class="zy-mv-cards-grid">
      ${list.map(m => {
        const id = Number(m.id);
        const isActive = m.active !== false;
        const sizeMb = (Number(m.video_size || 0) / (1024 * 1024)).toFixed(1);
        const links = Array.isArray(m.links) ? m.links : [];
        return `
          <div class="card zy-mv-method-card ${isActive ? '' : 'is-inactive'}">
            <div class="zy-mv-card-top">
              <div style="min-width:0;flex:1;">
                <div class="zy-mv-card-title">${zyEsc(m.app_name)}</div>
                <div class="zy-mv-card-meta">
                  ${m.has_video ? `<span><i class="fas fa-video" style="color:#7c3aed;"></i> ${sizeMb} MB</span>` : '<span><i class="fas fa-file-lines"></i> Text &amp; Links Only</span>'}
                  <span><i class="fas fa-clock" style="color:#0284c7;"></i> Default ${Number(m.default_hours || 24)}h</span>
                  ${links.length ? `<span><i class="fas fa-link" style="color:#059669;"></i> ${links.length} link${links.length === 1 ? '' : 's'}</span>` : ''}
                </div>
              </div>
              <label class="zy-mv-switch-wrap is-compact" title="${isActive ? 'Visible to Clients in Apps Method' : 'Hidden from Clients'}">
                <input type="checkbox" ${isActive ? 'checked' : ''} onchange="zyMvToggleMethodActive(${id}, this.checked, this)">
                <span class="zy-mv-switch-slider"></span>
                <span class="zy-mv-switch-lbl">${isActive ? 'Active' : 'Hidden'}</span>
              </label>
            </div>

            ${m.description ? `<div class="zy-mv-card-desc">${zyEsc(m.description).replace(/\n/g, '<br>')}</div>` : ''}

            ${links.length ? `
              <div class="zy-mv-links-list" style="margin-top:8px;">
                ${links.map(l => {
                  const href = typeof window.zyMvSafeHref === 'function' ? window.zyMvSafeHref(l.url) : '';
                  if (!href) return '';
                  return `<a class="zy-mv-link-chip" href="${zyEsc(href)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-arrow-up-right-from-square"></i> <span>${zyEsc(l.label || l.url)}</span></a>`;
                }).join('')}
              </div>
            ` : ''}

            <div class="zy-mv-card-actions">
              ${m.has_video ? `
                <button type="button" class="btn btn-outline btn-xs" onclick="zyMvPreviewMethod(${id})" title="Preview Video">
                  <i class="fas fa-play"></i> Preview
                </button>
              ` : ''}
              <button type="button" class="btn btn-primary btn-xs" onclick="zyMvOpenDirectSendModal(${id})" title="Send directly to a Client, Group, or Channel">
                <i class="fas fa-paper-plane"></i> Send to Client / Group
              </button>
              <button type="button" class="btn btn-outline btn-xs" onclick="zyMvOpenEditModal(${id})" title="Edit Method Details">
                <i class="fas fa-pen"></i>
              </button>
              <button type="button" class="btn btn-danger btn-xs" onclick="zyMvDeleteMethod(${id})" title="Delete Method & Free Disk Space">
                <i class="fas fa-trash-can"></i>
              </button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function zyMvRenderRequestsPanel(requests) {
  if (!requests.length) {
    return `
      <div class="card" style="padding:34px 20px;text-align:center;color:var(--sp-text-muted,#64748b);">
        <i class="fas fa-inbox" style="font-size:30px;opacity:0.5;margin-bottom:8px;"></i>
        <div>No client App Method requests yet. When clients tap <strong>Need</strong> in their Apps Method menu, requests appear here instantly.</div>
      </div>
    `;
  }
  const pending = requests.filter(r => String(r.status || '').toLowerCase() === 'pending');
  const history = requests.filter(r => String(r.status || '').toLowerCase() !== 'pending');

  const renderRow = (r) => {
    const st = String(r.status || 'pending').toLowerCase();
    const cls = st === 'approved' ? 'is-approved' : (st === 'declined' ? 'is-declined' : 'is-pending');
    const when = String(r.created_at || '').replace('T', ' ').slice(0, 16);
    return `
      <div class="zy-mv-req-row ${st === 'pending' ? 'is-pending-row' : ''}">
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:13.5px;color:var(--sp-text-primary,#0f172a);">${zyEsc(r.client_username || 'Client')}</strong>
            <span style="font-size:12px;color:var(--sp-text-muted,#64748b);">requested</span>
            <span class="badge" style="background:#f5f3ff;color:#6d28d9;border:1px solid #ddd6fe;font-weight:700;">${zyEsc(r.app_name || 'App Method')}</span>
            <span class="zy-mv-st-tag ${cls}">${zyEsc(st.toUpperCase())}</span>
          </div>
          <div style="font-size:11.5px;color:var(--sp-text-muted,#64748b);margin-top:4px;display:flex;gap:12px;flex-wrap:wrap;">
            <span><i class="fas fa-clock"></i> ${zyEsc(when)}</span>
            ${st === 'approved' && r.expires_at ? `<span style="color:#059669;font-weight:600;"><i class="fas fa-hourglass-half"></i> Expires: ${zyEsc(String(r.expires_at).replace('T', ' ').slice(0, 16))} UTC</span>` : ''}
            ${st === 'declined' && r.decline_reason ? `<span style="color:#b91c1c;"><i class="fas fa-circle-info"></i> Reason: ${zyEsc(r.decline_reason)}</span>` : ''}
          </div>
        </div>
        ${st === 'pending' ? `
          <div style="display:flex;gap:6px;flex-wrap:wrap;flex-shrink:0;">
            <button type="button" class="btn btn-success btn-sm" onclick="zyMvOpenApproveModal(${Number(r.id)})">
              <i class="fas fa-check"></i> Accept &amp; Send
            </button>
            <button type="button" class="btn btn-danger btn-sm" onclick="zyMvOpenDeclineModal(${Number(r.id)})">
              <i class="fas fa-times"></i> Decline
            </button>
          </div>
        ` : ''}
      </div>
    `;
  };

  return `
    ${pending.length ? `
      <div class="card" style="margin-bottom:14px;padding:14px;">
        <div style="font-size:13px;font-weight:800;color:#b45309;margin-bottom:10px;"><i class="fas fa-bell" style="margin-right:5px;"></i> Pending Client Requests (${pending.length})</div>
        <div class="zy-mv-req-list">${pending.map(renderRow).join('')}</div>
      </div>
    ` : ''}
    ${history.length ? `
      <div class="card" style="padding:14px;">
        <div style="font-size:13px;font-weight:800;color:var(--sp-text-secondary,#475569);margin-bottom:10px;"><i class="fas fa-clock-rotate-left" style="margin-right:5px;"></i> Request History (${history.length})</div>
        <div class="zy-mv-req-list">${history.map(renderRow).join('')}</div>
      </div>
    ` : ''}
  `;
}

function zyMvFindMethod(id) {
  return ((window._zyMvState.data && window._zyMvState.data.methods) || []).find(m => Number(m.id) === Number(id)) || null;
}

window.zyMvPreviewMethod = function(id) {
  const m = zyMvFindMethod(id);
  if (!m) return;
  if (typeof window.zyOpenSecureMethodPlayer === 'function') {
    window.zyOpenSecureMethodPlayer({
      methodId: m.id,
      appName: m.app_name,
      description: m.description,
      links: m.links,
      isAgentPreview: true
    });
  }
};

window.zyMvToggleMethodActive = async function(id, active, cb) {
  if (cb) cb.disabled = true;
  try {
    const res = await apiFetch(`/api/method-vault/agent/items/${Number(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: Boolean(active) })
    });
    if (res && res.success) {
      toast(`Method ${active ? 'activated for Clients' : 'hidden from Clients'}`, 'success');
      await zyMvLoadOverview();
    } else {
      if (cb) cb.checked = !active;
      toast(res?.error || 'Update failed', 'error');
    }
  } catch (err) {
    if (cb) cb.checked = !active;
    toast(err.message || 'Update failed', 'error');
  } finally {
    if (cb) cb.disabled = false;
  }
};

window.zyMvDeleteMethod = async function(id) {
  const m = zyMvFindMethod(id);
  const ok = await zyConfirm(
    `Delete "${m ? m.app_name : 'this method'}" permanently? Its video file will be deleted from VPS storage immediately to free disk space.`,
    { title: 'Delete App Method', confirmLabel: 'Delete & Free Space', danger: true }
  );
  if (!ok) return;
  try {
    const res = await apiFetch(`/api/method-vault/agent/items/${Number(id)}`, { method: 'DELETE' });
    if (res && res.success) {
      toast('Method deleted and storage freed.', 'success');
      await zyMvLoadOverview();
    } else {
      toast(res?.error || 'Delete failed', 'error');
    }
  } catch (err) {
    toast(err.message || 'Delete failed', 'error');
  }
};

/* Dynamic Links Builder helper for Upload/Edit modals */
window.zyMvRenderLinkRows = function(containerId, links) {
  const host = document.getElementById(containerId);
  if (!host) return;
  const arr = Array.isArray(links) ? links : [];
  if (!arr.length) {
    host.innerHTML = `<div style="font-size:11.5px;color:#64748b;padding:4px 0;">No links attached yet. Click "+ Add Link" to attach app/download links.</div>`;
    return;
  }
  host.innerHTML = arr.map((l, idx) => `
    <div class="zy-mv-link-edit-row" data-mv-link-row="${idx}">
      <input type="text" class="zy-input zy-mv-link-lbl-in" placeholder="Button / Label (e.g. Play Store)" value="${zyEsc(l.label || '')}">
      <input type="url" class="zy-input zy-mv-link-url-in" placeholder="https://..." value="${zyEsc(l.url || '')}">
      <button type="button" class="btn btn-outline btn-xs" style="color:#dc2626;" onclick="this.closest('.zy-mv-link-edit-row').remove()" title="Remove Link"><i class="fas fa-times"></i></button>
    </div>
  `).join('');
};

window.zyMvAddLinkRow = function(containerId) {
  const host = document.getElementById(containerId);
  if (!host) return;
  if (!host.querySelector('.zy-mv-link-edit-row')) host.innerHTML = '';
  const row = document.createElement('div');
  row.className = 'zy-mv-link-edit-row';
  row.innerHTML = `
    <input type="text" class="zy-input zy-mv-link-lbl-in" placeholder="Label (e.g. Download App)">
    <input type="url" class="zy-input zy-mv-link-url-in" placeholder="https://...">
    <button type="button" class="btn btn-outline btn-xs" style="color:#dc2626;" onclick="this.closest('.zy-mv-link-edit-row').remove()" title="Remove Link"><i class="fas fa-times"></i></button>
  `;
  host.appendChild(row);
};

function zyMvCollectLinks(containerId) {
  const host = document.getElementById(containerId);
  if (!host) return [];
  const rows = Array.from(host.querySelectorAll('.zy-mv-link-edit-row'));
  const out = [];
  for (const r of rows) {
    const label = (r.querySelector('.zy-mv-link-lbl-in')?.value || '').trim();
    const url = (r.querySelector('.zy-mv-link-url-in')?.value || '').trim();
    if (url) out.push({ label: label || url, url });
  }
  return out;
}

window.zyMvOpenUploadModal = function() {
  zyModal('Upload App Method (Video + Caption + Links)', `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div>
        <label class="zy-lbl">App Name *</label>
        <input type="text" id="mv-up-name" class="zy-input" placeholder="e.g. WhatsApp Business Method, Telegram OTP Setup" maxlength="120">
      </div>
      <div>
        <label class="zy-lbl">Method Video (.mp4, .webm, .mov — max 500 MB per video)</label>
        <input type="file" id="mv-up-file" class="zy-input" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" style="padding:7px;">
        <div id="mv-up-file-info" style="font-size:11.5px;color:#64748b;margin-top:4px;">Videos stream directly to isolated 25 GB Vault storage (never slows SMS or backups).</div>
      </div>
      <div>
        <label class="zy-lbl">Caption / Step-by-Step Instructions (WhatsApp-style)</label>
        <textarea id="mv-up-desc" class="zy-input" rows="3" placeholder="Write method notes, instructions, or tips sent along with the video…" maxlength="3000"></textarea>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
          <label class="zy-lbl" style="margin:0;">Attached Links (Optional)</label>
          <button type="button" class="btn btn-outline btn-xs" onclick="zyMvAddLinkRow('mv-up-links-host')"><i class="fas fa-plus"></i> Add Link</button>
        </div>
        <div id="mv-up-links-host" style="display:flex;flex-direction:column;gap:6px;"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;">
        <div>
          <label class="zy-lbl">Default Unlock Timer (Hours)</label>
          <input type="number" id="mv-up-hours" class="zy-input" value="24" min="1" max="720">
        </div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;padding-top:18px;">
          <input type="checkbox" id="mv-up-active" checked> Active in Client "Apps Method"
        </label>
      </div>
      <div style="font-size:11.5px;color:#5b21b6;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:8px;padding:8px 10px;display:flex;align-items:center;gap:8px;">
        <i class="fas fa-bolt"></i>
        <span>Uploads run at max speed in the <b>background</b> — once started, you can freely switch to any other tab.</span>
      </div>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" id="mv-up-cancel" onclick="closeModal()">Cancel</button>
    <button type="button" class="zy-btn-blue" id="mv-up-submit" onclick="zyMvSubmitUpload()"><i class="fas fa-cloud-arrow-up"></i> Upload in Background</button>
  `);
  zyMvRenderLinkRows('mv-up-links-host', []);
};

/* ── Persistent Background Upload Manager (survives tab/page switches across entire panel) ─ */
(function initZyMvBackgroundUploadManager() {
  if (window._zyMvBgMgr) return;

  const jobs = new Map();
  let nextJobId = 1;
  let minimized = false;
  let beforeUnloadBound = false;

  const beforeUnloadHandler = (e) => {
    let hasActive = false;
    for (const j of jobs.values()) {
      if (j.state === 'uploading') { hasActive = true; break; }
    }
    if (!hasActive) return;
    e.preventDefault();
    e.returnValue = 'A video is still uploading in the background. Leaving now will cancel the upload.';
    return e.returnValue;
  };

  function syncUnloadGuard() {
    let hasActive = false;
    for (const j of jobs.values()) {
      if (j.state === 'uploading') { hasActive = true; break; }
    }
    if (hasActive && !beforeUnloadBound) {
      window.addEventListener('beforeunload', beforeUnloadHandler);
      beforeUnloadBound = true;
    } else if (!hasActive && beforeUnloadBound) {
      window.removeEventListener('beforeunload', beforeUnloadHandler);
      beforeUnloadBound = false;
    }
  }

  function escHtml(s) {
    return typeof zyEsc === 'function' ? zyEsc(s) : String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function ensureDock() {
    let dock = document.getElementById('zy-mv-bg-dock');
    if (!dock) {
      dock = document.createElement('div');
      dock.id = 'zy-mv-bg-dock';
      dock.className = 'zy-mv-bg-dock';
      document.body.appendChild(dock);
    }
    return dock;
  }

  function renderDock() {
    syncUnloadGuard();
    const existing = document.getElementById('zy-mv-bg-dock');
    if (jobs.size === 0) {
      if (existing) existing.remove();
      return;
    }
    const dock = ensureDock();
    dock.classList.toggle('is-minimized', minimized);

    const list = Array.from(jobs.values());
    const activeJobs = list.filter(j => j.state === 'uploading');
    const avgPct = activeJobs.length
      ? Math.round(activeJobs.reduce((acc, j) => acc + (j.pct || 0), 0) / activeJobs.length)
      : 100;

    const headTitle = activeJobs.length
      ? `Uploading ${activeJobs.length} video${activeJobs.length > 1 ? 's' : ''} (${avgPct}%)`
      : (list.some(j => j.state === 'error') ? 'Upload Status' : 'Upload Complete');
    const headIcon = activeJobs.length
      ? '<i class="fas fa-circle-notch fa-spin"></i>'
      : (list.some(j => j.state === 'error') ? '<i class="fas fa-triangle-exclamation"></i>' : '<i class="fas fa-check-circle"></i>');

    dock.innerHTML = `
      <div class="zy-mv-bg-head" onclick="window._zyMvBgMgr.toggleMin()">
        <div class="zy-mv-bg-head-left">
          <span class="zy-mv-bg-head-ic">${headIcon}</span>
          <span class="zy-mv-bg-head-title">${escHtml(headTitle)}</span>
        </div>
        <div class="zy-mv-bg-head-btns" onclick="event.stopPropagation()">
          <button type="button" class="zy-mv-bg-icon-btn" title="${minimized ? 'Expand' : 'Minimize'}" onclick="window._zyMvBgMgr.toggleMin()">
            <i class="fas fa-${minimized ? 'chevron-up' : 'chevron-down'}"></i>
          </button>
          ${activeJobs.length === 0 ? `<button type="button" class="zy-mv-bg-icon-btn" title="Close" onclick="window._zyMvBgMgr.clearFinished()"><i class="fas fa-times"></i></button>` : ''}
        </div>
      </div>
      <div class="zy-mv-bg-body">
        ${list.map(j => {
          const barClass = j.state === 'done' ? 'is-done' : (j.state === 'error' ? 'is-err' : '');
          const onVaultPage = Boolean(document.getElementById('mv-grid'));
          return `
            <div class="zy-mv-bg-job" data-job-id="${j.id}">
              <div class="zy-mv-bg-job-top">
                <div class="zy-mv-bg-job-name" title="${escHtml(j.appName)}">${escHtml(j.appName)}</div>
                <div class="zy-mv-bg-job-right">
                  <span class="zy-mv-bg-job-pct">${j.state === 'done' ? '100%' : (j.state === 'error' ? 'Failed' : `${j.pct}%`)}</span>
                  ${j.state === 'uploading'
                    ? `<button type="button" class="zy-mv-bg-act-btn is-cancel" title="Cancel upload" onclick="window._zyMvBgMgr.cancel(${j.id})"><i class="fas fa-times"></i></button>`
                    : `<button type="button" class="zy-mv-bg-act-btn" title="Dismiss" onclick="window._zyMvBgMgr.dismiss(${j.id})"><i class="fas fa-times"></i></button>`}
                </div>
              </div>
              <div class="zy-mv-progress-track zy-mv-bg-track">
                <div class="zy-mv-progress-fill zy-mv-bg-fill ${barClass}" style="width:${j.state === 'done' ? 100 : j.pct}%;"></div>
              </div>
              <div class="zy-mv-bg-job-sub">
                <span class="zy-mv-bg-job-meta">${escHtml(j.statusText)}</span>
                ${j.state === 'done' && !onVaultPage
                  ? `<button type="button" class="zy-mv-bg-open-btn" onclick="window._zyMvBgMgr.openVault(${j.id})">Open Vault</button>`
                  : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  let renderRaf = 0;
  function updateProgressDomInPlace() {
    const dock = document.getElementById('zy-mv-bg-dock');
    if (!dock) { renderDock(); return; }
    const list = Array.from(jobs.values());
    const activeJobs = list.filter(j => j.state === 'uploading');
    const titleEl = dock.querySelector('.zy-mv-bg-head-title');
    if (titleEl && activeJobs.length) {
      const avgPct = Math.round(activeJobs.reduce((acc, j) => acc + (j.pct || 0), 0) / activeJobs.length);
      titleEl.textContent = `Uploading ${activeJobs.length} video${activeJobs.length > 1 ? 's' : ''} (${avgPct}%)`;
    }
    for (const j of list) {
      const row = dock.querySelector(`.zy-mv-bg-job[data-job-id="${j.id}"]`);
      if (!row) { renderDock(); return; }
      const fill = row.querySelector('.zy-mv-bg-fill');
      const pctEl = row.querySelector('.zy-mv-bg-job-pct');
      const metaEl = row.querySelector('.zy-mv-bg-job-meta');
      if (fill) fill.style.width = `${j.state === 'done' ? 100 : j.pct}%`;
      if (pctEl && j.state === 'uploading') pctEl.textContent = `${j.pct}%`;
      if (metaEl) metaEl.textContent = j.statusText;
    }
  }
  function scheduleProgressPatch() {
    if (renderRaf) return;
    renderRaf = requestAnimationFrame(() => {
      renderRaf = 0;
      updateProgressDomInPlace();
    });
  }

  function createJob(appName, file) {
    const id = nextJobId++;
    const job = {
      id,
      appName,
      fileName: file ? (file.name || 'video.mp4') : '',
      totalBytes: file ? file.size : 0,
      loadedBytes: 0,
      pct: 0,
      statusText: file ? 'Starting high-speed upload…' : 'Saving method…',
      state: 'uploading',
      abortFn: null,
      autoDismissTimer: null
    };
    jobs.set(id, job);
    minimized = false;
    renderDock();
    return job;
  }

  function updateJob(id, patch) {
    const j = jobs.get(id);
    if (!j) return;
    Object.assign(j, patch);
    scheduleProgressPatch();
  }

  function completeJob(id, success, message) {
    const j = jobs.get(id);
    if (!j) return;
    j.abortFn = null;
    j.state = success ? 'done' : 'error';
    j.pct = success ? 100 : j.pct;
    j.statusText = message || (success ? 'Saved to Method Vault' : 'Upload failed');
    renderDock();
    if (success) {
      if (j.autoDismissTimer) clearTimeout(j.autoDismissTimer);
      j.autoDismissTimer = setTimeout(() => {
        jobs.delete(id);
        renderDock();
      }, 7500);
    }
  }

  window._zyMvBgMgr = {
    createJob,
    updateJob,
    completeJob,
    toggleMin() {
      minimized = !minimized;
      renderDock();
    },
    cancel(id) {
      const j = jobs.get(id);
      if (!j) return;
      if (typeof j.abortFn === 'function') {
        const fn = j.abortFn;
        j.abortFn = null;
        try { fn(); } catch (_) {}
      }
      if (j.autoDismissTimer) clearTimeout(j.autoDismissTimer);
      jobs.delete(id);
      renderDock();
      toast(`Cancelled upload for "${j.appName}"`, 'info');
    },
    dismiss(id) {
      const j = jobs.get(id);
      if (j && j.autoDismissTimer) clearTimeout(j.autoDismissTimer);
      jobs.delete(id);
      renderDock();
    },
    clearFinished() {
      for (const [id, j] of jobs.entries()) {
        if (j.state !== 'uploading') {
          if (j.autoDismissTimer) clearTimeout(j.autoDismissTimer);
          jobs.delete(id);
        }
      }
      renderDock();
    },
    openVault(id) {
      this.dismiss(id);
      if (typeof loadPage === 'function') loadPage('method-vault');
    }
  };
})();

window.zyMvSubmitUpload = function() {
  const appName = (document.getElementById('mv-up-name')?.value || '').trim();
  const desc = (document.getElementById('mv-up-desc')?.value || '').trim();
  const fileEl = document.getElementById('mv-up-file');
  const file = fileEl && fileEl.files ? fileEl.files[0] : null;
  const links = zyMvCollectLinks('mv-up-links-host');
  const defaultHours = Math.max(1, Math.min(720, parseInt(document.getElementById('mv-up-hours')?.value || '24', 10) || 24));
  const active = Boolean(document.getElementById('mv-up-active')?.checked);

  if (!appName) { toast('App Name is required', 'error'); return; }
  if (!file && !desc && !links.length) {
    toast('Attach a video, caption, or at least one link', 'error');
    return;
  }

  // Close the modal IMMEDIATELY so admin can freely switch to any other tab while uploading!
  closeModal();
  if (file) {
    toast(`"${appName}" uploading in background — you can use any tab freely.`, 'info');
  }

  const mgr = window._zyMvBgMgr;
  const job = mgr.createJob(appName, file);

  const uploadStartTs = performance.now();
  let lastSpeedSampleTs = uploadStartTs;
  let lastSpeedSampleBytes = 0;
  let smoothedBps = 0;

  const formatSpeedEta = (loaded, total) => {
    const now = performance.now();
    const dt = (now - lastSpeedSampleTs) / 1000;
    if (dt >= 0.35) {
      const instBps = Math.max(0, (loaded - lastSpeedSampleBytes) / dt);
      smoothedBps = smoothedBps > 0 ? (smoothedBps * 0.65 + instBps * 0.35) : instBps;
      lastSpeedSampleTs = now;
      lastSpeedSampleBytes = loaded;
    } else if (smoothedBps === 0 && loaded > 0) {
      const totalDt = Math.max(0.15, (now - uploadStartTs) / 1000);
      smoothedBps = loaded / totalDt;
    }
    const loadedMb = (loaded / (1024 * 1024)).toFixed(1);
    const totalMb = (total / (1024 * 1024)).toFixed(1);
    if (smoothedBps > 1024) {
      const speedTxt = smoothedBps >= 1024 * 1024
        ? `${(smoothedBps / (1024 * 1024)).toFixed(1)} MB/s`
        : `${Math.round(smoothedBps / 1024)} KB/s`;
      const remainSec = Math.max(1, Math.ceil(Math.max(0, total - loaded) / smoothedBps));
      const etaTxt = remainSec >= 60
        ? `~${Math.floor(remainSec / 60)}m ${remainSec % 60}s`
        : `~${remainSec}s`;
      return `${loadedMb}/${totalMb} MB • ${speedTxt} • ${etaTxt}`;
    }
    return `${loadedMb}/${totalMb} MB…`;
  };

  let maxReportedBytes = 0;
  const setProgress = (loaded, total, labelOverride, allowReset = false) => {
    const safeLoaded = allowReset ? loaded : Math.max(maxReportedBytes, loaded);
    maxReportedBytes = safeLoaded;
    const pct = total > 0 ? Math.min(99, Math.round((safeLoaded / total) * 100)) : 0;
    mgr.updateJob(job.id, {
      loadedBytes: safeLoaded,
      pct,
      statusText: labelOverride || formatSpeedEta(safeLoaded, total)
    });
  };

  const onUploadSuccess = async () => {
    mgr.completeJob(job.id, true, 'Saved to Method Vault ✓');
    toast(`"${appName}" saved to Method Vault!`, 'success');
    // Only auto-refresh Vault page if admin is currently viewing it (don't disturb other tabs!)
    if (document.getElementById('mv-grid') && typeof zyMvLoadOverview === 'function') {
      try { await zyMvLoadOverview(); } catch (_) {}
    }
  };

  const onUploadError = (msg) => {
    const errTxt = msg || 'Video upload failed';
    mgr.completeJob(job.id, false, errTxt);
    toast(`Upload failed (${appName}): ${errTxt}`, 'error');
  };

  const tok = sessionStorage.getItem('admin_token') || localStorage.getItem('admin_token') || '';
  const authHeaders = tok ? { Authorization: 'Bearer ' + tok } : {};

  // Maximum-speed adaptive parallel raw-binary uploader running detached in the background
  const runParallelUpload = async () => {
    let aborted = false;
    let uploadId = '';
    const activeXhrs = new Set();

    job.abortFn = () => {
      aborted = true;
      for (const x of activeXhrs) {
        try { x.abort(); } catch (_) {}
      }
      activeXhrs.clear();
      if (uploadId) {
        fetch('/api/method-vault/agent/upload-abort', {
          method: 'POST',
          credentials: 'same-origin',
          headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
          body: JSON.stringify({ upload_id: uploadId })
        }).catch(() => {});
      }
    };

    try {
      setProgress(0, file.size, 'Starting high-speed parallel upload…');
      const initRes = await apiFetch('/api/method-vault/agent/upload-init', {
        method: 'POST',
        body: JSON.stringify({
          file_name: file.name || 'video.mp4',
          file_size: file.size,
          file_mime: file.type || 'video/mp4'
        })
      });
      if (aborted) return;
      if (!initRes || !initRes.success || !initRes.upload_id) {
        onUploadError((initRes && initRes.error) || 'Could not start video upload');
        return;
      }

      uploadId = initRes.upload_id;
      // Uniform 896 KB chunks x 4 parallel keep-alive streams (~3.5 MB continuously in-flight):
      // - Strictly under Nginx default 1 MB limit (ZERO 413 errors & ZERO TCP RST resets on any VPS!)
      // - 55% higher WAN throughput over high-RTT links while leaving browser sockets free for Live Chat!
      let currentChunkSize = 896 * 1024;
      const targetConcurrency = 4;

      let nextCursor = 0;
      const retryQueue = [];
      let completedBytes = 0;
      const inFlightBytes = new Map();
      let fatalError = null;
      let nextWorkerToken = 1;

      const refreshProgress = (override) => {
        let inflight = 0;
        for (const v of inFlightBytes.values()) inflight += v;
        const rawLoaded = completedBytes >= file.size
          ? file.size
          : Math.min(Math.round(file.size * 0.98), completedBytes + inflight);
        setProgress(rawLoaded, file.size, override);
      };

      const sendRawChunk = (start, end, wid) => new Promise((resolve, reject) => {
        if (aborted) {
          const e = new Error('Upload cancelled');
          e.aborted = true;
          return reject(e);
        }
        const slice = file.slice(start, end);
        const len = end - start;
        const xhr = new XMLHttpRequest();
        const url = `/api/method-vault/agent/upload-chunk?upload_id=${encodeURIComponent(uploadId)}&offset=${start}&len=${len}`;
        xhr.open('POST', url, true);
        xhr.withCredentials = true;
        xhr.timeout = 30000;
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.setRequestHeader('X-Upload-Id', uploadId);
        xhr.setRequestHeader('X-Chunk-Offset', String(start));
        xhr.setRequestHeader('X-Chunk-Length', String(len));
        if (tok) xhr.setRequestHeader('Authorization', 'Bearer ' + tok);

        activeXhrs.add(xhr);
        const t0 = performance.now();
        let lastActivityTs = Date.now();
        let settled = false;

        // Per-chunk stall watchdog: if a socket freezes for 12s with 0 progress, abort & retry immediately!
        const stallTimer = setInterval(() => {
          if (settled || aborted) { clearInterval(stallTimer); return; }
          if (Date.now() - lastActivityTs > 12000) {
            clearInterval(stallTimer);
            settled = true;
            activeXhrs.delete(xhr);
            inFlightBytes.delete(wid);
            try { xhr.abort(); } catch (_) {}
            const stallErr = new Error('Upload connection stalled — retrying');
            stallErr.isStall = true;
            reject(stallErr);
          }
        }, 2500);

        const cleanup = () => {
          clearInterval(stallTimer);
          activeXhrs.delete(xhr);
          inFlightBytes.delete(wid);
        };

        xhr.upload.onprogress = (ev) => {
          if (aborted || settled) return;
          lastActivityTs = Date.now();
          const loadedNow = ev.lengthComputable ? Math.min(Math.round(len * 0.85), ev.loaded) : 0;
          inFlightBytes.set(wid, loadedNow);
          refreshProgress();
        };
        xhr.onload = () => {
          if (settled) return;
          settled = true;
          cleanup();
          let data = null;
          try { data = JSON.parse(xhr.responseText || '{}'); } catch (_) {}
          if (xhr.status >= 200 && xhr.status < 300 && data && data.success) {
            const elapsedSec = Math.max(0.02, (performance.now() - t0) / 1000);
            resolve({ data, bps: len / elapsedSec });
          } else {
            const err = new Error((data && data.error) || `Chunk upload failed (HTTP ${xhr.status})`);
            err.httpStatus = xhr.status;
            reject(err);
          }
        };
        xhr.onerror = () => {
          if (settled) return;
          settled = true;
          cleanup();
          const err = new Error('Network error during upload');
          err.isNetworkReset = true;
          reject(err);
        };
        xhr.ontimeout = () => {
          if (settled) return;
          settled = true;
          cleanup();
          reject(new Error('Chunk upload timed out'));
        };
        xhr.onabort = () => {
          if (settled) return;
          settled = true;
          cleanup();
          const e = new Error('Upload cancelled');
          e.aborted = true;
          reject(e);
        };
        xhr.send(slice);
      });

      const takeNextTask = () => {
        if (retryQueue.length > 0) return retryQueue.shift();
        if (nextCursor >= file.size) return null;
        const start = nextCursor;
        const end = Math.min(file.size, start + currentChunkSize);
        nextCursor = end;
        return { start, end, attempts: 0 };
      };

      const runWorker = async () => {
        while (!aborted && !fatalError) {
          const task = takeNextTask();
          if (!task) break;
          const wid = nextWorkerToken++;
          try {
            await sendRawChunk(task.start, task.end, wid);
            completedBytes += (task.end - task.start);
            refreshProgress();
          } catch (chunkErr) {
            if (aborted || chunkErr.aborted) return;

            const segLen = task.end - task.start;
            // If proxy returns 413 OR resets/stalls connection on a chunk > 256KB, automatically halve chunk size!
            if ((chunkErr.httpStatus === 413 || chunkErr.isNetworkReset || (chunkErr.isStall && task.attempts >= 1)) && segLen > 256 * 1024) {
              const half = Math.max(256 * 1024, Math.floor(segLen / 2));
              currentChunkSize = Math.min(currentChunkSize, half);
              const pieces = [];
              for (let p = task.start; p < task.end; p += half) {
                pieces.push({ start: p, end: Math.min(task.end, p + half), attempts: 0 });
              }
              for (let idx = pieces.length - 1; idx >= 0; idx--) retryQueue.unshift(pieces[idx]);
              continue;
            }

            if (chunkErr.httpStatus && chunkErr.httpStatus >= 400 && chunkErr.httpStatus < 500 && chunkErr.httpStatus !== 408 && chunkErr.httpStatus !== 429) {
              fatalError = chunkErr;
              return;
            }

            task.attempts += 1;
            if (task.attempts > 5) {
              fatalError = chunkErr;
              return;
            }
            refreshProgress(`Connection dip — retrying (${task.attempts}/5)…`);
            await new Promise(r => setTimeout(r, 700 * task.attempts));
            if (!aborted && !fatalError) retryQueue.push(task);
          }
        }
      };

      const workers = [];
      for (let w = 0; w < targetConcurrency; w++) workers.push(runWorker());
      await Promise.all(workers);

      if (aborted) return;
      if (fatalError) throw fatalError;

      // Finalize with explicit 30s timeout + up to 3 automatic retries (never hangs at 99%!)
      setProgress(file.size, file.size, 'Finalizing & saving to Vault…');
      let compRes = null;
      let lastCompErr = '';
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (aborted) return;
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const tmr = ctrl ? setTimeout(() => ctrl.abort(), 30000) : null;
        try {
          const resp = await fetch('/api/method-vault/agent/upload-complete', {
            method: 'POST',
            credentials: 'include',
            signal: ctrl ? ctrl.signal : undefined,
            headers: Object.assign({ 'Content-Type': 'application/json', 'X-Agent-ID': String(window.AGENT_ID || '') }, authHeaders),
            body: JSON.stringify({
              upload_id: uploadId,
              app_name: appName,
              description: desc,
              links,
              default_hours: defaultHours,
              active
            })
          });
          if (tmr) clearTimeout(tmr);
          let data = null;
          try { data = await resp.json(); } catch (_) {}
          if (resp.ok && data && data.success) {
            compRes = data;
            break;
          }
          lastCompErr = (data && data.error) || `Finalize failed (HTTP ${resp.status})`;
          if (resp.status >= 400 && resp.status < 500 && resp.status !== 408 && resp.status !== 429) break;
        } catch (finErr) {
          if (tmr) clearTimeout(tmr);
          lastCompErr = (finErr && finErr.name === 'AbortError') ? 'Finalize timed out — retrying…' : (finErr.message || 'Network error finalizing video');
        }
        if (attempt < 3) {
          setProgress(file.size, file.size, `Finalizing video (retry ${attempt + 1}/3)…`);
          await new Promise(r => setTimeout(r, 900 * attempt));
        }
      }
      if (aborted) return;
      if (compRes && compRes.success) {
        await onUploadSuccess();
      } else {
        onUploadError(lastCompErr || 'Could not finalize video');
      }
    } catch (err) {
      if (aborted) return;
      onUploadError(err.message || 'Video upload failed');
    }
  };

  // Use parallel raw-binary streaming for any video > 512 KB (fast 4-stream upload, zero 413 proxy issues)
  if (file && file.size > 512 * 1024) {
    runParallelUpload();
    return;
  }

  // Instant 1-request background path ONLY for text/links-only or tiny videos (<= 768 KB)
  let singleAborted = false;
  const fd = new FormData();
  fd.append('app_name', appName);
  fd.append('description', desc);
  fd.append('links', JSON.stringify(links));
  fd.append('default_hours', String(defaultHours));
  fd.append('active', active ? 'true' : 'false');
  if (file) fd.append('video', file);

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/method-vault/agent/items', true);
  xhr.withCredentials = true;
  xhr.timeout = 60000;
  if (tok) xhr.setRequestHeader('Authorization', 'Bearer ' + tok);

  job.abortFn = () => {
    singleAborted = true;
    try { xhr.abort(); } catch (_) {}
  };

  xhr.upload.onprogress = (ev) => {
    if (singleAborted || !ev.lengthComputable) return;
    setProgress(Math.min(Math.round(ev.total * 0.9), ev.loaded), ev.total);
  };

  xhr.onload = async () => {
    if (singleAborted) return;
    if (xhr.status === 413 && file) {
      try { sessionStorage.setItem('zy_mv_proxy_cap', String(512 * 1024)); } catch (_) {}
      runParallelUpload();
      return;
    }
    let data = null;
    try { data = JSON.parse(xhr.responseText || '{}'); } catch (_) {}
    if (xhr.status >= 200 && xhr.status < 300 && data && data.success) {
      await onUploadSuccess();
    } else {
      onUploadError((data && data.error) || `Upload failed (HTTP ${xhr.status})`);
    }
  };
  xhr.onerror = () => {
    if (singleAborted) return;
    onUploadError('Network error while uploading video');
  };
  xhr.ontimeout = () => {
    if (singleAborted) return;
    onUploadError('Upload timed out — please retry');
  };
  xhr.send(fd);
};

window.zyMvOpenEditModal = function(id) {
  const m = zyMvFindMethod(id);
  if (!m) return;
  zyModal(`Edit Method — ${zyEsc(m.app_name)}`, `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div>
        <label class="zy-lbl">App Name *</label>
        <input type="text" id="mv-ed-name" class="zy-input" value="${zyEsc(m.app_name || '')}" maxlength="120">
      </div>
      <div>
        <label class="zy-lbl">Caption / Instructions</label>
        <textarea id="mv-ed-desc" class="zy-input" rows="3" maxlength="3000">${zyEsc(m.description || '')}</textarea>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
          <label class="zy-lbl" style="margin:0;">Attached Links</label>
          <button type="button" class="btn btn-outline btn-xs" onclick="zyMvAddLinkRow('mv-ed-links-host')"><i class="fas fa-plus"></i> Add Link</button>
        </div>
        <div id="mv-ed-links-host" style="display:flex;flex-direction:column;gap:6px;"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;">
        <div>
          <label class="zy-lbl">Default Unlock Timer (Hours)</label>
          <input type="number" id="mv-ed-hours" class="zy-input" value="${Number(m.default_hours || 24)}" min="1" max="720">
        </div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12.5px;font-weight:700;padding-top:18px;">
          <input type="checkbox" id="mv-ed-active" ${m.active !== false ? 'checked' : ''}> Active for Clients
        </label>
      </div>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="zy-btn-blue" id="mv-ed-save" onclick="zyMvSubmitEdit(${Number(m.id)})"><i class="fas fa-save"></i> Save Changes</button>
  `);
  zyMvRenderLinkRows('mv-ed-links-host', Array.isArray(m.links) ? m.links : []);
};

window.zyMvSubmitEdit = async function(id) {
  const app_name = (document.getElementById('mv-ed-name')?.value || '').trim();
  if (!app_name) { toast('App Name is required', 'error'); return; }
  const payload = {
    app_name,
    description: (document.getElementById('mv-ed-desc')?.value || '').trim(),
    links: zyMvCollectLinks('mv-ed-links-host'),
    default_hours: Math.max(1, Math.min(720, parseInt(document.getElementById('mv-ed-hours')?.value || '24', 10) || 24)),
    active: Boolean(document.getElementById('mv-ed-active')?.checked)
  };
  const btn = document.getElementById('mv-ed-save');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  try {
    const res = await apiFetch(`/api/method-vault/agent/items/${Number(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    if (res && res.success) {
      closeModal();
      toast('Method updated.', 'success');
      await zyMvLoadOverview();
    } else {
      toast(res?.error || 'Update failed', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Save Changes'; }
    }
  } catch (err) {
    toast(err.message || 'Update failed', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Save Changes'; }
  }
};

window.zyMvSetTimerPreset = function(hrsId, minsId, totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const hEl = document.getElementById(hrsId);
  const mEl = document.getElementById(minsId);
  if (hEl) hEl.value = String(h);
  if (mEl) mEl.value = String(m);
};

window.zyMvOpenApproveModal = function(reqId) {
  const r = ((window._zyMvState.data && window._zyMvState.data.requests) || []).find(x => Number(x.id) === Number(reqId));
  if (!r) return;
  const m = zyMvFindMethod(r.method_id);
  const defHours = Number(m?.default_hours || 24);
  zyModal(`Approve & Send Method to ${zyEsc(r.client_username || 'Client')}`, `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:9px;padding:10px 12px;font-size:12.5px;">
        <strong>App Method:</strong> ${zyEsc(r.app_name || 'App Method')}<br>
        <span style="color:#64748b;">Sent directly from your Vault into <strong>${zyEsc(r.client_username || 'Client')}</strong>'s Live Chat. Auto-hides when the timer hits 00:00:00.</span>
      </div>
      <div>
        <label class="zy-lbl">Quick Timer Presets</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${[
            ['30 min', 30], ['1 hr', 60], ['2 hrs', 120], ['4 hrs', 240], ['12 hrs', 720], ['24 hrs', 1440], ['48 hrs', 2880]
          ].map(([lbl, mins]) => `<button type="button" class="btn btn-outline btn-xs" onclick="zyMvSetTimerPreset('mv-ap-hrs','mv-ap-mins',${mins})">${lbl}</button>`).join('')}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label class="zy-lbl">Access Hours</label>
          <input type="number" id="mv-ap-hrs" class="zy-input" value="${defHours}" min="0" max="720">
        </div>
        <div>
          <label class="zy-lbl">Extra Minutes</label>
          <input type="number" id="mv-ap-mins" class="zy-input" value="0" min="0" max="59">
        </div>
      </div>
      <div>
        <label class="zy-lbl">Custom Caption / Note (Optional)</label>
        <textarea id="mv-ap-note" class="zy-input" rows="2" placeholder="Leave blank to use saved method caption…"></textarea>
      </div>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="zy-btn-blue" id="mv-ap-btn" onclick="zyMvConfirmApprove(${Number(r.id)})"><i class="fas fa-paper-plane"></i> Approve &amp; Send to Chat</button>
  `);
};

window.zyMvConfirmApprove = async function(reqId) {
  const hrs = Math.max(0, parseInt(document.getElementById('mv-ap-hrs')?.value || '0', 10) || 0);
  const mins = Math.max(0, parseInt(document.getElementById('mv-ap-mins')?.value || '0', 10) || 0);
  const totalMinutes = hrs * 60 + mins;
  if (totalMinutes < 1) { toast('Set at least 1 minute timer', 'error'); return; }
  const custom_note = (document.getElementById('mv-ap-note')?.value || '').trim();
  const btn = document.getElementById('mv-ap-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  try {
    const res = await apiFetch(`/api/method-vault/agent/requests/${Number(reqId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action: 'approve', duration_minutes: totalMinutes, custom_note })
    });
    if (res && res.success) {
      closeModal();
      toast('Approved! Timed Method Video sent to Client Live Chat.', 'success');
      await zyMvLoadOverview();
    } else {
      toast(res?.error || 'Could not approve request', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Approve &amp; Send to Chat'; }
    }
  } catch (err) {
    toast(err.message || 'Could not approve request', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Approve &amp; Send to Chat'; }
  }
};

window.zyMvOpenDeclineModal = function(reqId) {
  const r = ((window._zyMvState.data && window._zyMvState.data.requests) || []).find(x => Number(x.id) === Number(reqId));
  if (!r) return;
  zyModal(`Decline Request — ${zyEsc(r.client_username || 'Client')}`, `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div style="font-size:12.5px;color:#475569;">Declining <strong>${zyEsc(r.app_name || 'App Method')}</strong> request for <strong>${zyEsc(r.client_username || 'Client')}</strong>.</div>
      <div>
        <label class="zy-lbl">Reason (Optional — shown to Client)</label>
        <input type="text" id="mv-dec-reason" class="zy-input" placeholder="e.g. Complete current range first / Not active today" maxlength="300">
      </div>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn btn-danger btn-sm" id="mv-dec-btn" onclick="zyMvConfirmDecline(${Number(r.id)})"><i class="fas fa-times"></i> Confirm Decline</button>
  `);
};

window.zyMvConfirmDecline = async function(reqId) {
  const reason = (document.getElementById('mv-dec-reason')?.value || '').trim();
  const btn = document.getElementById('mv-dec-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Declining…'; }
  try {
    const res = await apiFetch(`/api/method-vault/agent/requests/${Number(reqId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action: 'decline', reason })
    });
    if (res && res.success) {
      closeModal();
      toast('Request declined.', 'info');
      await zyMvLoadOverview();
    } else {
      toast(res?.error || 'Could not decline request', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-times"></i> Confirm Decline'; }
    }
  } catch (err) {
    toast(err.message || 'Could not decline request', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-times"></i> Confirm Decline'; }
  }
};

window.zyMvOpenDirectSendModal = function(methodId) {
  const m = zyMvFindMethod(methodId);
  const d = window._zyMvState.data || {};
  if (!m) return;
  const clients = Array.isArray(d.clients) ? d.clients : [];
  const groups = Array.isArray(d.groups) ? d.groups : [];
  const defHours = Number(m.default_hours || 24);

  zyModal(`Send Method — ${zyEsc(m.app_name)}`, `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div>
        <label class="zy-lbl">Send Destination *</label>
        <div style="display:flex;gap:10px;">
          <label style="flex:1;display:flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;cursor:pointer;font-size:12.5px;font-weight:700;">
            <input type="radio" name="mv-send-kind" value="client" checked onchange="zyMvToggleSendDest('client')">
            <i class="fas fa-user" style="color:#0284c7;"></i> Direct Client (${clients.length})
          </label>
          <label style="flex:1;display:flex;align-items:center;gap:6px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;cursor:pointer;font-size:12.5px;font-weight:700;">
            <input type="radio" name="mv-send-kind" value="group" onchange="zyMvToggleSendDest('group')">
            <i class="fas fa-users" style="color:#7c3aed;"></i> Group / Channel (${groups.length})
          </label>
        </div>
      </div>

      <div id="mv-send-client-wrap">
        <label class="zy-lbl">Select Client *</label>
        <select id="mv-send-client" class="zy-input">
          <option value="">— Choose Client —</option>
          ${clients.map(cl => `<option value="${Number(cl.id)}">${zyEsc(cl.username)}${cl.full_name ? ` (${zyEsc(cl.full_name)})` : ''}</option>`).join('')}
        </select>
      </div>

      <div id="mv-send-group-wrap" style="display:none;">
        <label class="zy-lbl">Select Client Group / Channel *</label>
        <select id="mv-send-conv" class="zy-input">
          <option value="">— Choose Group or Channel —</option>
          ${groups.map(g => `<option value="${Number(g.id)}">${g.type === 'agent_channel' ? '📢 Channel: ' : '👥 Group: '}${zyEsc(g.title)} (${Number(g.member_count || 0)} members)</option>`).join('')}
        </select>
      </div>

      <div>
        <label class="zy-lbl">Quick Timer Presets</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${[
            ['30 min', 30], ['1 hr', 60], ['2 hrs', 120], ['4 hrs', 240], ['12 hrs', 720], ['24 hrs', 1440], ['48 hrs', 2880]
          ].map(([lbl, mins]) => `<button type="button" class="btn btn-outline btn-xs" onclick="zyMvSetTimerPreset('mv-ds-hrs','mv-ds-mins',${mins})">${lbl}</button>`).join('')}
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div>
          <label class="zy-lbl">Auto-Hide Hours</label>
          <input type="number" id="mv-ds-hrs" class="zy-input" value="${defHours}" min="0" max="720">
        </div>
        <div>
          <label class="zy-lbl">Extra Minutes</label>
          <input type="number" id="mv-ds-mins" class="zy-input" value="0" min="0" max="59">
        </div>
      </div>

      <div>
        <label class="zy-lbl">Custom Caption / Note (Optional)</label>
        <textarea id="mv-ds-note" class="zy-input" rows="2" placeholder="Leave blank to use saved method caption…"></textarea>
      </div>
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="zy-btn-blue" id="mv-ds-btn" onclick="zyMvSubmitDirectSend(${Number(m.id)})"><i class="fas fa-paper-plane"></i> Send Method Now</button>
  `);
};

window.zyMvToggleSendDest = function(kind) {
  const cWrap = document.getElementById('mv-send-client-wrap');
  const gWrap = document.getElementById('mv-send-group-wrap');
  if (cWrap) cWrap.style.display = kind === 'client' ? '' : 'none';
  if (gWrap) gWrap.style.display = kind === 'group' ? '' : 'none';
};

window.zyMvSubmitDirectSend = async function(methodId) {
  const kind = document.querySelector('input[name="mv-send-kind"]:checked')?.value || 'client';
  const clientId = Number(document.getElementById('mv-send-client')?.value || 0);
  const convId = Number(document.getElementById('mv-send-conv')?.value || 0);
  if (kind === 'client' && !clientId) { toast('Please select a Client', 'error'); return; }
  if (kind === 'group' && !convId) { toast('Please select a Group or Channel', 'error'); return; }

  const hrs = Math.max(0, parseInt(document.getElementById('mv-ds-hrs')?.value || '0', 10) || 0);
  const mins = Math.max(0, parseInt(document.getElementById('mv-ds-mins')?.value || '0', 10) || 0);
  const totalMinutes = hrs * 60 + mins;
  if (totalMinutes < 1) { toast('Set at least 1 minute timer', 'error'); return; }

  const payload = {
    method_id: Number(methodId),
    duration_minutes: totalMinutes,
    custom_note: (document.getElementById('mv-ds-note')?.value || '').trim()
  };
  if (kind === 'client') payload.client_id = clientId;
  else payload.conversation_id = convId;

  const btn = document.getElementById('mv-ds-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  try {
    const res = await apiFetch('/api/method-vault/agent/send', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.success) {
      closeModal();
      toast('Timed Method Video sent straight to Live Chat!', 'success');
      await zyMvLoadOverview();
    } else {
      toast(res?.error || 'Could not send method', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Send Method Now'; }
    }
  } catch (err) {
    toast(err.message || 'Could not send method', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Send Method Now'; }
  }
};

/* ═══ TOP 5 WEEKLY LEADERBOARD (AGENT + BOOSTS + 1-CLICK CLIENT SIDEBAR TOGGLE) ═══ */
const _zyAgentLbState = {
  week_start: '',
  week_end: '',
  visible: true,
  clients: [],
  pinnedIds: [],
  savedPinnedIds: [],
  draftBoosts: {},
  filter: '',
  savingBoosts: false,
  togglingVis: false
};

function _zyLbComputeTier(rank, totalSms) {
  if (totalSms <= 0) return { tier: 'low', label: 'Low Activity' };
  if (rank === 1) return { tier: 'top', label: 'Top #1' };
  if (rank <= 3) return { tier: 'high', label: 'High' };
  if (rank <= 5) return { tier: 'rising', label: 'Top 5' };
  return { tier: 'low', label: 'Low' };
}

function _zyLbCalcLeadStep(refFloor, weekStartYmd, clientId, slotIdx) {
  const scale = refFloor > 0 ? Math.max(5, Math.min(80, Math.round(refFloor * 0.06))) : 8;
  const wkTail = String(weekStartYmd || '').slice(-1).charCodeAt(0) || 0;
  const h = ((Number(clientId) * 31 + (slotIdx + 1) * 17 + wkTail) % 9) + 1;
  return scale + h;
}

function _zyLbBuildPreviewRows() {
  const pinnedList = (_zyAgentLbState.pinnedIds || []).slice(0, 5);
  const slotByCid = new Map();
  pinnedList.forEach((cid, i) => slotByCid.set(Number(cid), i + 1));

  let challengerMax = 0;
  const rowByCid = new Map();
  const rows = (_zyAgentLbState.clients || []).map(c => {
    const cid = Number(c.client_id);
    const cidKey = String(cid);
    const boostVal = Math.max(0, Math.min(1000000, Math.round(Number(
      cidKey in _zyAgentLbState.draftBoosts ? _zyAgentLbState.draftBoosts[cidKey] : c.boost_sms
    ) || 0)));
    const realSms = Number(c.real_sms || 0);
    const baseSms = realSms + boostVal;
    const pinnedSlot = slotByCid.get(cid) || null;
    if (!pinnedSlot && baseSms > challengerMax) {
      challengerMax = baseSms;
    }
    const rec = {
      ...c,
      boost_sms: boostVal,
      auto_shift_sms: 0,
      pinned_slot: pinnedSlot,
      total_sms: baseSms
    };
    rowByCid.set(cid, rec);
    return rec;
  });

  if (pinnedList.length > 0) {
    let floorBelow = challengerMax;
    const wk = _zyAgentLbState.week_start || new Date().toISOString().slice(0, 10);
    for (let i = pinnedList.length - 1; i >= 0; i--) {
      const cid = Number(pinnedList[i]);
      const rec = rowByCid.get(cid);
      if (!rec) continue;
      const baseSms = rec.real_sms + rec.boost_sms;
      let targetTotal = baseSms;
      if (baseSms <= floorBelow) {
        targetTotal = floorBelow + _zyLbCalcLeadStep(floorBelow, wk, cid, i);
      }
      rec.total_sms = targetTotal;
      rec.auto_shift_sms = Math.max(0, targetTotal - baseSms);
      floorBelow = targetTotal;
    }
  }

  rows.sort((a, b) => {
    if (b.total_sms !== a.total_sms) return b.total_sms - a.total_sms;
    if ((a.pinned_slot || 999) !== (b.pinned_slot || 999)) return (a.pinned_slot || 999) - (b.pinned_slot || 999);
    if (b.real_sms !== a.real_sms) return b.real_sms - a.real_sms;
    return a.client_id - b.client_id;
  });
  rows.forEach((r, idx) => {
    const t = _zyLbComputeTier(idx + 1, r.total_sms);
    r.live_rank = idx + 1;
    r.live_tier = t.tier;
    r.live_tier_label = t.label;
  });
  return rows;
}

function _zyLbHasUnsavedDraft() {
  const boostsDirty = (_zyAgentLbState.clients || []).some(c => {
    const cid = String(c.client_id);
    const draft = Math.max(0, Math.round(Number(_zyAgentLbState.draftBoosts[cid] ?? c.boost_sms) || 0));
    return draft !== Math.round(Number(c.boost_sms || 0));
  });
  if (boostsDirty) return true;
  const curPins = (_zyAgentLbState.pinnedIds || []).map(Number);
  const savedPins = (_zyAgentLbState.savedPinnedIds || []).map(Number);
  if (curPins.length !== savedPins.length) return true;
  return curPins.some((id, idx) => id !== savedPins[idx]);
}

function _zyLbRenderAgentDynamicParts() {
  const ranked = _zyLbBuildPreviewRows();
  const top5 = ranked.slice(0, 5);
  const maxSms = Math.max(1, top5[0] ? top5[0].total_sms : 0);
  const totalReal = ranked.reduce((s, r) => s + r.real_sms, 0);
  const totalShown = ranked.reduce((s, r) => s + r.total_sms, 0);
  const vis = _zyAgentLbState.visible !== false;
  const dirty = _zyLbHasUnsavedDraft();
  const pinCount = (_zyAgentLbState.pinnedIds || []).length;

  const visBtn = document.getElementById('zy-lb-vis-toggle-btn');
  if (visBtn) {
    visBtn.disabled = _zyAgentLbState.togglingVis;
    visBtn.className = `zy-lb-vis-btn ${vis ? 'is-shown' : 'is-hidden'}`;
    visBtn.innerHTML = vis
      ? `<i class="fas fa-eye-slash"></i> Hide from All Clients`
      : `<i class="fas fa-eye"></i> Show in Client Sidebar`;
    visBtn.title = vis
      ? 'Click to hide Top 5 Leaderboard from every Client sidebar immediately'
      : 'Click to show Top 5 Leaderboard in every Client sidebar immediately';
  }

  const visStatEl = document.getElementById('zy-lb-stat-vis');
  if (visStatEl) {
    visStatEl.innerHTML = vis
      ? `<span class="zy-lb-state-on">Visible in Client Sidebar</span>`
      : `<span class="zy-lb-state-off">Hidden from All Clients</span>`;
  }
  const shownStatEl = document.getElementById('zy-lb-stat-shown');
  if (shownStatEl) shownStatEl.textContent = totalShown.toLocaleString();
  const realStatEl = document.getElementById('zy-lb-stat-real');
  if (realStatEl) realStatEl.textContent = totalReal.toLocaleString();
  const pinStatEl = document.getElementById('zy-lb-stat-pins');
  if (pinStatEl) pinStatEl.textContent = `${pinCount} / 5 Locked`;

  const saveBtn = document.getElementById('zy-lb-save-boosts-btn');
  if (saveBtn) {
    saveBtn.disabled = _zyAgentLbState.savingBoosts;
    saveBtn.innerHTML = _zyAgentLbState.savingBoosts
      ? `<i class="fas fa-spinner fa-spin"></i> Saving…`
      : `<i class="fas fa-floppy-disk"></i> ${dirty ? 'Save Top 5 Config *' : 'Save Top 5 Config'}`;
  }

  const previewHost = document.getElementById('zy-lb-agent-top5-preview');
  if (previewHost) {
    if (!top5.length) {
      previewHost.innerHTML = `<div class="zy-lb-empty">No active clients under your account yet.</div>`;
    } else {
      previewHost.innerHTML = top5.map(r => {
        const pct = r.total_sms > 0 ? Math.max(4, Math.round((r.total_sms / maxSms) * 100)) : 0;
        const parts = [`${r.real_sms.toLocaleString()} real`];
        if (r.boost_sms > 0) parts.push(`+${r.boost_sms.toLocaleString()} boost`);
        if (r.auto_shift_sms > 0) parts.push(`+${r.auto_shift_sms.toLocaleString()} auto-shift`);
        const pinTag = r.pinned_slot ? `<span class="zy-lb-pin-tag"><i class="fas fa-thumbtack"></i> Locked #${r.pinned_slot}</span>` : '';
        return `
          <div class="zy-lb-podium-row zy-lb-rank-${r.live_rank}">
            <div class="zy-lb-rank-num">#${r.live_rank}</div>
            <div class="zy-lb-id-col">
              <div class="zy-lb-id-main">
                <span class="zy-lb-chat-id">${zyEsc(r.display_id)}</span>
                <span class="zy-lb-agent-only-user">@${zyEsc(r.username)}</span>
                ${pinTag}
              </div>
              <div class="zy-lb-bar-track">
                <div class="zy-lb-bar-fill zy-lb-tier-${zyEsc(r.live_tier)}" style="width:${pct}%"></div>
              </div>
            </div>
            <div class="zy-lb-score-col">
              <div class="zy-lb-score-val">${Number(r.total_sms).toLocaleString()} <span class="zy-lb-score-unit">SMS</span></div>
              <div class="zy-lb-score-sub">${parts.join(' ')}</div>
            </div>
            <div class="zy-lb-tier-col">
              <span class="zy-lb-tier-label zy-lb-tier-${zyEsc(r.live_tier)}">${zyEsc(r.live_tier_label)}</span>
            </div>
          </div>`;
      }).join('');
    }
  }

  // Update table calculated cells without rebuilding inputs (preserves focus while typing)
  ranked.forEach(r => {
    const cid = r.client_id;
    const rankCell = document.getElementById(`zy-lb-row-rank-${cid}`);
    const totalCell = document.getElementById(`zy-lb-row-total-${cid}`);
    const tierCell = document.getElementById(`zy-lb-row-tier-${cid}`);
    if (rankCell) rankCell.textContent = `#${r.live_rank}`;
    if (totalCell) {
      totalCell.innerHTML = r.auto_shift_sms > 0
        ? `${Number(r.total_sms).toLocaleString()} <div style="font-size:10.5px;font-weight:700;color:#2563eb;">+${Number(r.auto_shift_sms).toLocaleString()} auto-shift</div>`
        : Number(r.total_sms).toLocaleString();
    }
    if (tierCell) {
      tierCell.innerHTML = `<span class="zy-lb-tier-label zy-lb-tier-${zyEsc(r.live_tier)}">${zyEsc(r.live_tier_label)}</span>`;
    }
  });
}

function _zyLbRenderAgentTable() {
  const tbody = document.getElementById('zy-lb-agent-tbody');
  if (!tbody) return;
  const q = String(_zyAgentLbState.filter || '').trim().toLowerCase();
  const ranked = _zyLbBuildPreviewRows().filter(r => {
    if (!q) return true;
    return String(r.username || '').toLowerCase().includes(q)
      || String(r.leaderboard_id || '').toLowerCase().includes(q)
      || String(r.chat_id || '').toLowerCase().includes(q)
      || String(r.display_id || '').toLowerCase().includes(q);
  });

  if (!ranked.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="zy-lb-empty">No matching clients found.</td></tr>`;
    return;
  }

  const pinCount = (_zyAgentLbState.pinnedIds || []).length;
  tbody.innerHTML = ranked.map(r => {
    const cid = r.client_id;
    const boostVal = Math.max(0, Math.round(Number(
      String(cid) in _zyAgentLbState.draftBoosts ? _zyAgentLbState.draftBoosts[String(cid)] : r.boost_sms
    ) || 0));
    const slot = r.pinned_slot;
    const pinCtrl = slot
      ? `<div class="zy-lb-pin-ctrl">
           <span class="zy-lb-pin-slot">Top #${slot}</span>
           <button type="button" class="zy-lb-qbtn" ${slot <= 1 ? 'disabled' : ''} onclick="window.zyLbMovePinned(${cid}, -1)" title="Move up in Top 5">&uarr;</button>
           <button type="button" class="zy-lb-qbtn" ${slot >= pinCount ? 'disabled' : ''} onclick="window.zyLbMovePinned(${cid}, 1)" title="Move down in Top 5">&darr;</button>
           <button type="button" class="zy-lb-qbtn is-clear" onclick="window.zyLbTogglePin(${cid})" title="Remove Top 5 Lock">&times;</button>
         </div>`
      : `<button type="button" class="zy-lb-qbtn" ${pinCount >= 5 ? 'disabled title="All 5 Top slots locked"' : ''} onclick="window.zyLbTogglePin(${cid})">
           <i class="fas fa-thumbtack"></i> Pin Top 5
         </button>`;

    const totalHtml = r.auto_shift_sms > 0
      ? `${Number(r.total_sms).toLocaleString()} <div style="font-size:10.5px;font-weight:700;color:#2563eb;">+${Number(r.auto_shift_sms).toLocaleString()} auto-shift</div>`
      : Number(r.total_sms).toLocaleString();

    return `
      <tr class="zy-lb-tr ${r.live_rank <= 5 ? 'is-top5' : ''}">
        <td class="zy-lb-td-num" id="zy-lb-row-rank-${cid}">#${r.live_rank}</td>
        <td>
          <div class="zy-lb-tbl-user">${zyEsc(r.username)}</div>
          <div class="zy-lb-tbl-chatid">LB ${zyEsc(r.display_id)}</div>
        </td>
        <td class="zy-lb-td-num">${Number(r.real_sms).toLocaleString()}</td>
        <td>${pinCtrl}</td>
        <td>
          <div class="zy-lb-boost-ctrl">
            <input type="number" min="0" max="1000000" step="1"
              id="zy-lb-boost-inp-${cid}"
              class="zy-lb-boost-input"
              value="${boostVal}"
              oninput="window.zyLbSetDraftBoost(${cid}, this.value)">
            <button type="button" class="zy-lb-qbtn" onclick="window.zyLbStepDraftBoost(${cid}, 50)" title="Add +50 extra SMS">+50</button>
            <button type="button" class="zy-lb-qbtn" onclick="window.zyLbStepDraftBoost(${cid}, 100)" title="Add +100 extra SMS">+100</button>
            <button type="button" class="zy-lb-qbtn is-clear" onclick="window.zyLbSetDraftBoost(${cid}, 0, true)" title="Clear boost">0</button>
          </div>
        </td>
        <td class="zy-lb-td-num zy-lb-td-strong" id="zy-lb-row-total-${cid}">${totalHtml}</td>
        <td id="zy-lb-row-tier-${cid}">
          <span class="zy-lb-tier-label zy-lb-tier-${zyEsc(r.live_tier)}">${zyEsc(r.live_tier_label)}</span>
        </td>
      </tr>`;
  }).join('');
}

window.zyLbTogglePin = function (clientId) {
  const cid = Number(clientId);
  const pins = (_zyAgentLbState.pinnedIds || []).slice();
  const idx = pins.indexOf(cid);
  if (idx !== -1) {
    pins.splice(idx, 1);
  } else {
    if (pins.length >= 5) {
      toast('Maximum 5 Top members can be locked.', 'warning');
      return;
    }
    pins.push(cid);
  }
  _zyAgentLbState.pinnedIds = pins;
  _zyLbRenderAgentTable();
  _zyLbRenderAgentDynamicParts();
};

window.zyLbMovePinned = function (clientId, delta) {
  const cid = Number(clientId);
  const pins = (_zyAgentLbState.pinnedIds || []).slice();
  const idx = pins.indexOf(cid);
  const next = idx + Number(delta || 0);
  if (idx === -1 || next < 0 || next >= pins.length) return;
  const tmp = pins[next];
  pins[next] = pins[idx];
  pins[idx] = tmp;
  _zyAgentLbState.pinnedIds = pins;
  _zyLbRenderAgentTable();
  _zyLbRenderAgentDynamicParts();
};

window.zyLbAutoPinCurrentTop5 = function () {
  const ranked = _zyLbBuildPreviewRows();
  _zyAgentLbState.pinnedIds = ranked.slice(0, 5).map(r => Number(r.client_id));
  _zyLbRenderAgentTable();
  _zyLbRenderAgentDynamicParts();
};

window.zyLbSetDraftBoost = function (clientId, rawVal, syncInput) {
  const num = Math.max(0, Math.min(1000000, Math.round(Number(rawVal) || 0)));
  _zyAgentLbState.draftBoosts[String(clientId)] = num;
  if (syncInput) {
    const inp = document.getElementById(`zy-lb-boost-inp-${clientId}`);
    if (inp) inp.value = String(num);
  }
  _zyLbRenderAgentDynamicParts();
};

window.zyLbStepDraftBoost = function (clientId, delta) {
  const cur = Math.max(0, Math.round(Number(_zyAgentLbState.draftBoosts[String(clientId)] ?? 0) || 0));
  window.zyLbSetDraftBoost(clientId, cur + Number(delta || 0), true);
};

window.zyLbFilterRows = function (val) {
  _zyAgentLbState.filter = String(val || '');
  _zyLbRenderAgentTable();
};

window.zyLbToggleClientVisibility = async function () {
  if (_zyAgentLbState.togglingVis) return;
  const nextVis = !(_zyAgentLbState.visible !== false);
  _zyAgentLbState.togglingVis = true;
  _zyLbRenderAgentDynamicParts();
  try {
    const res = await apiFetch('/api/agent/leaderboard/visibility', {
      method: 'PUT',
      body: JSON.stringify({ visible: nextVis })
    });
    _zyAgentLbState.visible = res && typeof res.visible === 'boolean' ? res.visible : nextVis;
    toast(
      _zyAgentLbState.visible
        ? 'Top 5 Leaderboard is now live in all Clients\' sidebars.'
        : 'Top 5 Leaderboard hidden immediately from all Clients.',
      'success'
    );
  } catch (err) {
    toast(err?.message || 'Could not update Client visibility', 'error');
  } finally {
    _zyAgentLbState.togglingVis = false;
    _zyLbRenderAgentDynamicParts();
  }
};

window.zyLbSaveBoosts = async function (resetAll) {
  if (_zyAgentLbState.savingBoosts) return;
  if (resetAll) {
    (_zyAgentLbState.clients || []).forEach(c => {
      _zyAgentLbState.draftBoosts[String(c.client_id)] = 0;
    });
    _zyAgentLbState.pinnedIds = [];
  }
  const boosts = {};
  (_zyAgentLbState.clients || []).forEach(c => {
    const cid = String(c.client_id);
    const v = Math.max(0, Math.min(1000000, Math.round(Number(_zyAgentLbState.draftBoosts[cid] ?? 0) || 0)));
    if (v > 0) boosts[cid] = v;
  });
  const pinned_client_ids = (_zyAgentLbState.pinnedIds || []).slice(0, 5).map(Number);
  _zyAgentLbState.savingBoosts = true;
  _zyLbRenderAgentDynamicParts();
  try {
    const res = await apiFetch('/api/agent/leaderboard/boosts', {
      method: 'PUT',
      body: JSON.stringify({ boosts, pinned_client_ids })
    });
    if (res && Array.isArray(res.clients)) {
      _zyAgentLbState.clients = res.clients;
      _zyAgentLbState.pinnedIds = Array.isArray(res.pinned_client_ids) ? res.pinned_client_ids.map(Number) : pinned_client_ids;
      _zyAgentLbState.savedPinnedIds = _zyAgentLbState.pinnedIds.slice();
      _zyAgentLbState.draftBoosts = {};
      res.clients.forEach(c => { _zyAgentLbState.draftBoosts[String(c.client_id)] = Number(c.boost_sms || 0); });
    }
    _zyLbRenderAgentTable();
    _zyLbRenderAgentDynamicParts();
    toast(resetAll ? 'Working-week Top 5 locks & boosts cleared.' : 'Working-week Top 5 configuration saved!', 'success');
  } catch (err) {
    toast(err?.message || 'Could not save Top 5 configuration', 'error');
  } finally {
    _zyAgentLbState.savingBoosts = false;
    _zyLbRenderAgentDynamicParts();
  }
};

window.zyHandleLeaderboardLiveUpdate = function (payload) {
  const root = document.getElementById('zy-agent-leaderboard-root');
  if (!root) return;
  if (payload && payload.type === 'client_leaderboard_visibility_updated' && typeof payload.visible === 'boolean') {
    _zyAgentLbState.visible = payload.visible;
    _zyLbRenderAgentDynamicParts();
    return;
  }
  if (payload && payload.type === 'client_leaderboard_updated' && !_zyLbHasUnsavedDraft()) {
    pgTopLeaderboard({ silentReload: true });
  }
};

async function pgTopLeaderboard(opts = {}) {
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['Client Users', 'Top 5 Leaderboard']);
  if (!opts.silentReload) {
    c.innerHTML = `<div class="zy-loading">Loading working-week leaderboard…</div>`;
  }
  try {
    const data = await apiFetch('/api/agent/leaderboard');
    if (!data) return;
    _zyAgentLbState.week_start = data.week_start || '';
    _zyAgentLbState.week_end = data.week_end || '';
    _zyAgentLbState.visible = data.visible !== false;
    _zyAgentLbState.clients = Array.isArray(data.clients) ? data.clients : [];
    _zyAgentLbState.pinnedIds = Array.isArray(data.pinned_client_ids) ? data.pinned_client_ids.map(Number) : [];
    _zyAgentLbState.savedPinnedIds = _zyAgentLbState.pinnedIds.slice();
    _zyAgentLbState.draftBoosts = {};
    _zyAgentLbState.clients.forEach(cl => {
      _zyAgentLbState.draftBoosts[String(cl.client_id)] = Number(cl.boost_sms || 0);
    });

    const vis = _zyAgentLbState.visible !== false;
    c.innerHTML = `
      <div id="zy-agent-leaderboard-root" class="zy-lb-page">
        <div class="zy-lb-header">
          <div>
            <h1 class="zy-lb-title"><i class="fas fa-trophy zy-lb-trophy-ico"></i> This Week Top 5 Leaderboard</h1>
            <p class="zy-lb-subtitle">This week: <strong>${zyEsc(_zyAgentLbState.week_start)}</strong> to <strong>${zyEsc(_zyAgentLbState.week_end)}</strong> (Mon–Sun UTC). Lock your Top 5 members below so their SMS auto-shifts above any challenger automatically as real traffic rises. Resets every Monday.</p>
          </div>
          <div class="zy-lb-header-actions">
            <button type="button" id="zy-lb-vis-toggle-btn" class="zy-lb-vis-btn ${vis ? 'is-shown' : 'is-hidden'}" onclick="window.zyLbToggleClientVisibility()">
              <i class="fas ${vis ? 'fa-eye-slash' : 'fa-eye'}"></i> ${vis ? 'Hide from All Clients' : 'Show in Client Sidebar'}
            </button>
          </div>
        </div>

        <div class="zy-lb-kpi-strip">
          <div class="zy-lb-kpi">
            <div class="zy-lb-kpi-label">This Week (Mon–Sun)</div>
            <div class="zy-lb-kpi-val zy-lb-kpi-sm">${zyEsc(_zyAgentLbState.week_start)} &rarr; ${zyEsc(_zyAgentLbState.week_end)}</div>
          </div>
          <div class="zy-lb-kpi">
            <div class="zy-lb-kpi-label">Real Week SMS</div>
            <div class="zy-lb-kpi-val" id="zy-lb-stat-real">${Number(data.total_week_real_sms || 0).toLocaleString()}</div>
          </div>
          <div class="zy-lb-kpi">
            <div class="zy-lb-kpi-label">Locked Top 5 Slots</div>
            <div class="zy-lb-kpi-val zy-lb-kpi-sm" id="zy-lb-stat-pins">${_zyAgentLbState.pinnedIds.length} / 5 Locked</div>
          </div>
          <div class="zy-lb-kpi">
            <div class="zy-lb-kpi-label">Client Sidebar</div>
            <div class="zy-lb-kpi-val zy-lb-kpi-sm" id="zy-lb-stat-vis">${vis ? '<span class="zy-lb-state-on">Visible in Client Sidebar</span>' : '<span class="zy-lb-state-off">Hidden from All Clients</span>'}</div>
          </div>
        </div>

        <div class="zy-lb-card">
          <div class="zy-lb-card-head">
            <div>
              <h2 class="zy-lb-card-title">Top 5 Ranking Preview</h2>
              <div class="zy-lb-card-sub">Live order shown to clients (clients see only random 7–9 char Leaderboard ID + total SMS; real vs auto-shift &amp; usernames stay hidden).</div>
            </div>
          </div>
          <div id="zy-lb-agent-top5-preview" class="zy-lb-podium-list"></div>
        </div>

        <div class="zy-lb-card">
          <div class="zy-lb-card-head zy-lb-card-head-wrap">
            <div>
              <h2 class="zy-lb-card-title">Configure Top 5 &amp; Adaptive Shift (${_zyAgentLbState.clients.length})</h2>
              <div class="zy-lb-card-sub">Pin up to 5 members — whenever another client climbs in real SMS, locked Top 5 members automatically shift higher proportionally.</div>
            </div>
            <div class="zy-lb-toolbar">
              <input type="text" class="zy-lb-search" placeholder="Search @user or LB ID…" value="${zyEsc(_zyAgentLbState.filter)}" oninput="window.zyLbFilterRows(this.value)">
              <button type="button" class="zy-lb-btn-secondary" onclick="window.zyLbAutoPinCurrentTop5()" title="Lock current Top 5 ranking">
                <i class="fas fa-thumbtack"></i> Lock Current Top 5
              </button>
              <button type="button" class="zy-lb-btn-secondary" onclick="window.zyLbSaveBoosts(true)" title="Reset all Top 5 locks & boosts for this week">
                <i class="fas fa-rotate-left"></i> Reset Week
              </button>
              <button type="button" id="zy-lb-save-boosts-btn" class="zy-lb-btn-primary" onclick="window.zyLbSaveBoosts(false)">
                <i class="fas fa-floppy-disk"></i> Save Top 5 Config
              </button>
            </div>
          </div>
          <div class="zy-lb-table-wrap">
            <table class="zy-lb-table">
              <thead>
                <tr>
                  <th style="width:64px;">Rank</th>
                  <th>Client &amp; Leaderboard ID</th>
                  <th style="width:110px;text-align:right;">Week Real</th>
                  <th style="width:185px;">Top 5 Lock Slot</th>
                  <th style="width:225px;">Extra Offset (Opt.)</th>
                  <th style="width:130px;text-align:right;">Total Shown</th>
                  <th style="width:105px;">Level</th>
                </tr>
              </thead>
              <tbody id="zy-lb-agent-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>`;

    _zyLbRenderAgentTable();
    _zyLbRenderAgentDynamicParts();
  } catch (err) {
    c.innerHTML = `<div class="zy-lb-card"><div class="zy-lb-empty">Failed to load leaderboard: ${zyEsc(err?.message || 'Error')}</div></div>`;
  }
}

/* ═══ DEDICATED AGENT WHITENOISE WORKSPACE PAGES ════════════════ */
async function pgAgentWnDashboard() {
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  const c = document.getElementById('page-content');
  if (typeof zyUpdateBreadcrumb === 'function') zyUpdateBreadcrumb('wn-dashboard', 'Dashboard');
  if (c) c.innerHTML = `<div class="zy-loading" style="padding:36px;text-align:center;">Loading Whitenoise workspace…</div>`;
  try {
    const [sumRes, rangesRes, numsRes] = await Promise.all([
      apiFetch('/api/whitenoise/dashboard-summary', { silent: true }),
      apiFetch('/api/numbers/sms-ranges?workspace=whitenoise', { silent: true }).catch(() => []),
      apiFetch(AGENT_ID ? `/api/numbers?agent_id=${encodeURIComponent(AGENT_ID)}&workspace=whitenoise&limit=1` : '/api/numbers?workspace=whitenoise&limit=1', { silent: true }).catch(() => ({ total: 0 }))
    ]);
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    if (!sumRes || sumRes.error) {
      throw new Error(sumRes?.error || 'Whitenoise access required');
    }
    const rawRanges = zyList(rangesRes);
    const latestRanges = rawRanges.slice().sort((a, b) => Number(b.id || 0) - Number(a.id || 0)).slice(0, 5).map(r => {
      const pts = r.payterms || {};
      const mRate = pts['Monthly'] !== undefined ? pts['Monthly'] : (pts['30/5'] !== undefined ? pts['30/5'] : (r.agent_rate ?? r.rate ?? r.payout ?? 0));
      const curr = r.currency === 'EUR' ? '€' : (r.currency === 'GBP' ? '£' : '$');
      return {
        name: r.range_name || r.name || r.country || '—',
        prefix: r.prefix || '—',
        rateFormatted: `${curr}${typeof zyFmtMoney === 'function' ? zyFmtMoney(mRate, 4) : Number(mRate).toFixed(4)}`,
        dateAdded: (r.created_at || r.created || '').slice(0, 10) || 'Active'
      };
    });
    const numCount = typeof numsRes?.total === 'number' ? numsRes.total : zyList(numsRes).length;
    const mw = sumRes.monthly_wallet || {};
    const mc = sumRes.monthly_cycle || {};
    const availUsd = Number(mw.available_usd || 0);
    const curMonthEarnedUsd = Number(sumRes.current_month_earned_usd ?? mw.current_month_earned_usd ?? 0);
    const prevMonthPendingUsd = Number(sumRes.prev_month_pending_usd ?? mw.prev_month_pending_usd ?? availUsd);
    if (typeof window.zyRenderWhitenoiseDashboard === 'function') {
      window.zyRenderWhitenoiseDashboard({
        containerId: 'page-content',
        roleLabel: 'Agent',
        summary: Object.assign({}, sumRes, { latest_ranges: latestRanges }),
        rangesRoute: 'wn-ranges',
        cdrRoute: 'wn-cdr',
        numbersRoute: 'wn-numbers',
        paymentsRoute: 'wn-payments',
        paymentsPage: 'wn-payments',
        paymentsBtnLabel: 'My Payments',
        onWithdraw: () => window.zyAgentRequestPayoutModal(availUsd, 0.0001, 'monthly'),
        snapshotRows: [
          { label: 'My Numbers', value: Number(numCount).toLocaleString(), icon: 'fa-mobile-screen', page: 'wn-numbers' },
          { label: `${sumRes.current_month_label || 'Current Month'} Earned`, value: `$${zyFmtMoney(curMonthEarnedUsd, 4)}`, icon: 'fa-calendar-days', page: 'wn-payments' },
          { label: `${sumRes.prev_month_label || 'Previous Month'} Pending`, value: `$${zyFmtMoney(prevMonthPendingUsd, 4)}`, icon: 'fa-wallet', page: 'wn-payments' },
          { label: 'Active Ranges', value: Number(rawRanges.length || sumRes.wn_ranges_count || 0).toLocaleString(), icon: 'fa-layer-group', page: 'wn-ranges' }
        ]
      });
    }
  } catch (err) {
    if (c) {
      c.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="padding:30px;text-align:center;">
        <div style="color:#dc2626;font-weight:700;margin-bottom:10px;">${zyEsc(err.message || 'Could not load Whitenoise Dashboard')}</div>
        <button type="button" class="btn btn-primary btn-sm" onclick="window.ZyWorkspace && window.ZyWorkspace.set('main', 'dashboard')">Return to Main Panel</button>
      </div></div>`;
    }
  }
}

async function pgAgentWnRanges() { return pgSmsRanges({ workspace: 'whitenoise' }); }
async function pgAgentWnNumbers() { return pgMySmsNumbers({ workspace: 'whitenoise' }); }
async function pgAgentWnBulkAdd() { return pgBulkAdd({ workspace: 'whitenoise' }); }
async function pgAgentWnCdr() { return pgCdr2(); }
async function pgAgentWnClientRateSet() { return pgClientRateSet({ workspace: 'whitenoise' }); }
async function pgAgentWnClientRequests() {
  _zyAgtReqActiveTab = 'returns';
  return pgClientRequests('returns', { workspace: 'whitenoise' });
}
async function pgAgentWnClientPayments() { return pgClientPaymentRequests('pending', { workspace: 'whitenoise' }); }
async function pgAgentWnCreditNotes() { return pgCreditNotes({ workspace: 'whitenoise' }); }
async function pgAgentWnPortal() {
  if (typeof window.zyRenderWhitenoisePortalPage === 'function') {
    return window.zyRenderWhitenoisePortalPage({ containerId: 'page-content', roleLabel: 'Agent' });
  }
}

async function pgAgentWnPayments() {
  window._zyAgtPrWorkspace = 'whitenoise';
  const c = document.getElementById('page-content');
  zyCrumb(['PAYMENTS', 'My Payments']);
  let payInfo = null;
  try {
    const pRes = await apiFetch('/api/payments?workspace=whitenoise', { silent: true }).catch(() => null);
    payInfo = pRes;
    if (!payInfo || !payInfo.whitenoise_access) {
      if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') window.ZyWorkspace.set('main', 'dashboard');
      return;
    }
  } catch (e) { console.warn('WN payment fetch error:', e); }

  const mw = payInfo?.monthly_wallet || {};
  const wn = payInfo?.monthly30_5 || {};
  const mc = payInfo?.monthly_cycle || {};
  const cycleDays = Number.isFinite(Number(mw.cycle_days ?? wn.cycle_days ?? mc.cycle_days)) ? Number(mw.cycle_days ?? wn.cycle_days ?? mc.cycle_days) : 30;
  const daysLeft = Number.isFinite(Number(wn.days_remaining ?? mc.days_remaining)) ? Number(wn.days_remaining ?? mc.days_remaining) : cycleDays;
  const dayInCycle = Number(wn.day_in_cycle ?? mc.day_in_cycle ?? 1);
  const cycleStart = wn.cycle_start || mc.start_date || '—';
  const cycleEnd = wn.cycle_end || mc.end_date || '—';
  const curMonthLabel = String(mw.current_month_label || mc.month_label || 'Current Month');
  const prevMonthLabel = String(mw.prev_month_label || 'Previous Month');
  const payoutDate = String(mw.payout_date || mc.payout_date || '8th of next month');
  const winOpen = Boolean(mw.withdraw_window_open ?? mc.withdraw_window_open);
  const curEarnedUsd = Number(mw.current_month_earned_usd || 0);
  const availUsd = Number(mw.available_usd || 0);
  const heldUsd = Number(mw.held_usd || wn.held_usd || 0);
  const pendUsd = Number(mw.pending_usd || 0);
  const canWithdraw = availUsd > 0 && winOpen;

  let actionBtnHtml = '';
  if (canWithdraw) {
    actionBtnHtml = `<button type="button" class="sp-btn-primary" style="height:32px;padding:0 14px;font-size:12px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;background:#0d9488;border:none;color:#fff;cursor:pointer;" onclick="zyAgentRequestPayoutModal(${availUsd}, 0.0001, 'monthly')"><i class="fas fa-calendar-check"></i> Withdraw · $${zyFmtMoney(availUsd, 4)}</button>`;
  } else if (pendUsd > 0) {
    actionBtnHtml = `<button type="button" disabled style="height:32px;padding:0 14px;font-size:12px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;background:#e2e8f0;border:none;color:#64748b;cursor:not-allowed;"><i class="fas fa-clock"></i> Withdraw Requested · Paid on 8th</button>`;
  } else {
    actionBtnHtml = `<button type="button" disabled style="height:32px;padding:0 14px;font-size:12px;font-weight:700;border-radius:6px;display:inline-flex;align-items:center;gap:6px;background:#e2e8f0;border:none;color:#64748b;cursor:not-allowed;"><i class="fas fa-lock"></i> Withdraw Opens 5th–8th · Paid on 8th</button>`;
  }

  c.innerHTML = `
    <div class="page-header" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title"><i class="fas fa-tower-cell" style="color:#0d9488;"></i> My Payments (Monthly {W})</div>
        <div class="page-subtitle">1st–End Calendar Month USD payouts · Withdraw window opens 5th–8th · Paid on 8th (No Minimum Target).</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(290px, 1fr));gap:12px;margin-bottom:16px;">
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1.5px solid #99f6e4;background:#ffffff;box-shadow:0 1px 3px rgba(13,148,136,0.08);display:flex;flex-direction:column;justify-content:space-between;min-height:132px;">
        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="font-size:11.5px;font-weight:700;color:#0f766e;text-transform:uppercase;">${zyEsc(prevMonthLabel)} Ready ($)</div>
            <span class="badge" style="background:#ccfbf1;color:#0f766e;font-size:10px;font-weight:700;">5TH–8TH WINDOW · PAID 8TH</span>
          </div>
          <div class="zy-crs-num" style="font-size:24px;font-weight:800;color:${availUsd > 0 ? '#059669' : '#0f172a'};margin:4px 0 6px;">$<span id="bal-monthly-usd">${zyFmtMoney(availUsd, 4)}</span> <span style="font-size:11.5px;font-weight:600;color:#64748b;">ready</span></div>
          <div style="font-size:11.5px;color:#64748b;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span><i class="fas fa-calendar-days" style="color:#0d9488;"></i> ${zyEsc(curMonthLabel)} Earned: <strong>$${zyFmtMoney(curEarnedUsd, 4)}</strong></span>
            <span>· <i class="fas fa-lock" style="color:#d97706;"></i> Held: <strong>$${zyFmtMoney(heldUsd, 4)}</strong></span>
            ${pendUsd > 0 ? `<span style="color:#0f766e;">· Pending: <b>$${zyFmtMoney(pendUsd, 4)}</b></span>` : ''}
          </div>
        </div>
        <div style="margin-top:12px;">
          ${actionBtnHtml}
        </div>
      </div>

      <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;display:flex;flex-direction:column;justify-content:space-between;min-height:132px;">
        <div>
          <div style="font-size:11.5px;font-weight:700;color:#64748b;text-transform:uppercase;">Working Calendar Month</div>
          <div style="font-size:18px;font-weight:800;color:#0f766e;margin:6px 0;">${zyEsc(curMonthLabel)} · Day ${dayInCycle} / ${cycleDays} (${daysLeft}d left)</div>
          <div style="font-size:12px;color:#475569;">${zyEsc(cycleStart)} → ${zyEsc(cycleEnd)} · Next Payout: <strong>${zyEsc(payoutDate)}</strong></div>
        </div>
        <div style="margin-top:10px;font-size:11.5px;color:#475569;">Monthly Route SMS: <strong>${Number(wn.sms_count || 0).toLocaleString()}</strong></div>
      </div>
    </div>

    <div class="zy-filterbox" style="margin-bottom:14px;">
      <input class="zy-fb-input" id="pr-from" value="${zyMonthStart()} 00:00:00" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
      <input class="zy-fb-input" id="pr-to" value="${zyToday()} 23:59:59" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
      <div class="zy-fb-btns"><button class="zy-btn-blue" onclick="pgPaymentRequestsLoad({ workspace: 'whitenoise' })">Show Report</button></div>
    </div>

    <div class="zy-panel">
      <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;">
        <span>My Monthly {W} Payout Requests (To Owner)</span>
      </div>
      <div class="zy-panel-body" id="pr-body"><div class="zy-loading">Loading…</div></div>
    </div>`;

  pgPaymentRequestsLoad({ workspace: 'whitenoise' });
}

window._zyAgtWnTrackerCache = null;

async function pgAgentWnClientTracker() {
  const c = document.getElementById('page-content');
  zyCrumb(['CLIENT USERS', 'Client Tracking']);
  c.innerHTML = `<div id="zy-wn-cpt-root" class="zy-cpt-root"><div class="zy-loading" style="padding:32px;text-align:center;">Loading Monthly {W} client tracking…</div></div>`;
  await zyAgtWnTrackerLoad();
}

window.zyAgtWnTrackerLoad = async function() {
  const root = document.getElementById('zy-wn-cpt-root');
  if (!root) return;
  try {
    const data = await apiFetch('/api/agent/client-payment-tracker?workspace=whitenoise');
    if (!data || data.error) throw new Error(data?.error || 'Failed to load Client Tracking');
    window._zyAgtWnTrackerCache = data;
    const sum = data.summary || {};
    const mc = data.monthly_cycle || {};
    const clients = Array.isArray(data.clients) ? data.clients : [];

    const rowsHtml = clients.map(cl => {
      const hasPendingReq = Array.isArray(cl.pending_requests) && cl.pending_requests.length > 0;
      const canSettle = Number(cl.available_pkr || 0) > 0.01 || hasPendingReq;
      const stHtml = hasPendingReq
        ? `<span class="zy-cpt-badge is-pending"><i class="fas fa-clock"></i> Pending Req #${Number(cl.pending_requests[0].id)}</span>`
        : (Number(cl.available_pkr || 0) > 0.01
          ? `<span class="zy-cpt-badge is-ready"><i class="fas fa-check-circle"></i> Matured Ready</span>`
          : (Number(cl.held_pkr || 0) > 0.01
            ? `<span class="zy-cpt-badge" style="background:#fef3c7;color:#b45309;border:1px solid #fcd34d;"><i class="fas fa-lock"></i> Working Month (${Number(cl.days_remaining || 0)}d)</span>`
            : `<span class="zy-cpt-badge" style="background:#f1f5f9;color:#64748b;">No Balance</span>`));
      const actHtml = canSettle
        ? `<button type="button" class="btn btn-success btn-xs" onclick="zyAgtWnOpenPayModal(${Number(cl.client_id)})"><i class="fas fa-money-bill-wave"></i> ${hasPendingReq ? 'Settle Req' : 'Pay Now'}</button>`
        : `<span style="font-size:11.5px;color:#64748b;">${Number(cl.paid_pkr || 0) > 0 ? 'Paid' : 'Withdraw 5th–8th · Paid 8th'}</span>`;
      return `
        <tr>
          <td><strong>${zyEsc(cl.username)}</strong>${cl.full_name ? `<div style="font-size:11px;color:#64748b;">${zyEsc(cl.full_name)}</div>` : ''}</td>
          <td class="monospace">${Number(cl.sms_count || 0).toLocaleString()}</td>
          <td class="monospace">Rs. ${zyFmtMoney(Number(cl.earned_pkr || 0), 2)}</td>
          <td class="monospace" style="color:#d97706;">Rs. ${zyFmtMoney(Number(cl.held_pkr || 0), 2)}</td>
          <td class="monospace" style="color:#059669;font-weight:800;">Rs. ${zyFmtMoney(Number(cl.available_pkr || 0), 2)}</td>
          <td class="monospace">Rs. ${zyFmtMoney(Number(cl.paid_pkr || 0), 2)}</td>
          <td>${stHtml}</td>
          <td>${actHtml}</td>
        </tr>`;
    }).join('');

    root.innerHTML = `
      <div class="zy-cpt-header">
        <div class="zy-cpt-header-left">
          <div class="page-title"><i class="fas fa-tower-cell" style="color:#0d9488;"></i> Client Tracking (Monthly {W})</div>
          <div class="page-subtitle">Cycle: <strong>${zyEsc(mc.start_date || '—')}</strong> → <strong>${zyEsc(mc.end_date || '—')}</strong> (1st–End) · Withdraw 5th–8th · Paid on 8th · FX: 1 USD = Rs. ${zyFmtMoney(Number(data.usd_to_pkr_rate || 280), 2)}</div>
        </div>
        <div class="zy-cpt-header-controls">
          <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('wn-client-payments')"><i class="fas fa-money-bill-transfer"></i> Client Payments</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="zyAgtWnTrackerLoad()"><i class="fas fa-rotate"></i> Refresh</button>
        </div>
      </div>

      <div class="zy-cpt-kpi-grid" style="margin-bottom:14px;">
        <div class="zy-cpt-kpi is-blue"><div class="zy-cpt-kpi-lbl">Total Monthly SMS</div><div class="zy-cpt-kpi-val">${Number(sum.total_sms || 0).toLocaleString()}</div><div class="zy-cpt-kpi-sub">${Number(sum.total_clients || 0)} Clients</div></div>
        <div class="zy-cpt-kpi is-amber"><div class="zy-cpt-kpi-lbl">Working Month Holding</div><div class="zy-cpt-kpi-val">Rs. ${zyFmtMoney(Number(sum.total_held_pkr || 0), 2)}</div><div class="zy-cpt-kpi-sub">Withdraw 5th–8th</div></div>
        <div class="zy-cpt-kpi is-green"><div class="zy-cpt-kpi-lbl">Matured Payable</div><div class="zy-cpt-kpi-val">Rs. ${zyFmtMoney(Number(sum.total_available_pkr || 0), 2)}</div><div class="zy-cpt-kpi-sub">Pending Req: Rs. ${zyFmtMoney(Number(sum.total_pending_pkr || 0), 2)}</div></div>
        <div class="zy-cpt-kpi is-teal"><div class="zy-cpt-kpi-lbl">Total Paid</div><div class="zy-cpt-kpi-val">Rs. ${zyFmtMoney(Number(sum.total_paid_pkr || 0), 2)}</div><div class="zy-cpt-kpi-sub">Monthly {W}</div></div>
      </div>

      <div class="zy-panel">
        <div class="zy-panel-head"><span>Downline Client Monthly {W} Balances</span></div>
        <div class="zy-panel-body" style="padding:0;overflow-x:auto;">
          <table class="zy-pro-table">
            <thead>
              <tr>
                <th>Client</th><th>SMS</th><th>Earned (PKR)</th><th>Working Month (PKR)</th><th>Matured Available</th><th>Paid (PKR)</th><th>Status</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">No Whitenoise client activity found.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  } catch (err) {
    root.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;color:#dc2626;">${zyEsc(err.message || 'Failed to load Client Tracking')}</div></div>`;
  }
};

window.zyAgtWnOpenPayModal = function(clientId) {
  const data = window._zyAgtWnTrackerCache;
  const r = (data?.clients || []).find(x => Number(x.client_id) === Number(clientId));
  if (!r) return;
  const firstPending = (Array.isArray(r.pending_requests) && r.pending_requests[0]) || null;
  const maxAvail = Number(r.available_pkr || 0);
  const methods = ['Bank Transfer (IBAN)', 'JazzCash', 'Easypaisa', 'SadaPay / NayaPay', 'Cash / Direct'];
  const savedMethod = methods.includes(r.saved_method) ? r.saved_method : 'Bank Transfer (IBAN)';

  zyModal(`Settle Monthly {W} Payout — ${zyEsc(r.username)}`, `
    <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:12.5px;">
      <div><strong>Schedule:</strong> Monthly (30/5) {W}</div>
      <div><strong>Matured Available:</strong> <strong style="color:#059669;">Rs. ${zyFmtMoney(maxAvail, 2)} PKR</strong></div>
      ${firstPending ? `<div style="margin-top:4px;color:#b45309;"><strong>Pending Client Request #${Number(firstPending.id)}:</strong> Rs. ${zyFmtMoney(Number(firstPending.amount_pkr || 0), 2)} PKR (${zyEsc(firstPending.method)})</div>` : ''}
    </div>
    ${firstPending ? `
      <input type="hidden" id="wn-cpt-settle-req-id" value="${Number(firstPending.id)}">
      <div style="margin-bottom:10px;">
        <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;margin-bottom:6px;">
          <input type="radio" name="wn-cpt-mode" value="settle_request" checked onchange="document.getElementById('wn-cpt-direct-wrap').style.display='none';window.zyPayModalRecalcSubs && window.zyPayModalRecalcSubs('wn-cpt-sub-box')"> Settle Pending Request #${Number(firstPending.id)} (Rs. ${zyFmtMoney(Number(firstPending.amount_pkr || 0), 2)})
        </label>
        ${maxAvail > 0.01 ? `<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;">
          <input type="radio" name="wn-cpt-mode" value="direct" onchange="document.getElementById('wn-cpt-direct-wrap').style.display='';window.zyPayModalRecalcSubs && window.zyPayModalRecalcSubs('wn-cpt-sub-box')"> Direct Matured Payout (Max Rs. ${zyFmtMoney(maxAvail, 2)})
        </label>` : ''}
      </div>` : ''}
    <div id="wn-cpt-direct-wrap" style="${firstPending ? 'display:none;' : ''}">
      <div class="form-group" style="margin-bottom:10px;">
        <label class="zy-lbl">Payout Amount (PKR) *</label>
        <input type="number" id="wn-cpt-amt" class="zy-input" min="1" max="${maxAvail}" step="0.01" value="${maxAvail > 0 ? maxAvail : ''}" oninput="window.zyPayModalRecalcSubs && window.zyPayModalRecalcSubs('wn-cpt-sub-box')">
      </div>
      <div class="form-group" style="margin-bottom:10px;">
        <label class="zy-lbl">Method</label>
        <select id="wn-cpt-method" class="zy-input">${methods.map(m => `<option value="${zyEsc(m)}" ${m === savedMethod ? 'selected' : ''}>${zyEsc(m)}</option>`).join('')}</select>
      </div>
      <div class="form-group" style="margin-bottom:10px;">
        <label class="zy-lbl">Account / IBAN / Number</label>
        <input type="text" id="wn-cpt-wallet" class="zy-input" value="${zyEsc(r.saved_wallet || '')}" placeholder="Account / IBAN / Wallet">
      </div>
    </div>
    <div id="wn-cpt-sub-box"></div>
    <div class="form-group" style="margin-bottom:10px;">
      <label class="zy-lbl">Transaction ID (Optional)</label>
      <input type="text" id="wn-cpt-txid" class="zy-input" placeholder="TRX ID / Bank Reference">
    </div>
    <div class="form-group">
      <label class="zy-lbl">Notes (Optional)</label>
      <input type="text" id="wn-cpt-notes" class="zy-input" placeholder="Monthly (30/5) {W} Settlement">
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn btn-success btn-sm" id="btn-wn-cpt-pay" onclick="zyAgtWnSubmitPay(${Number(r.client_id)})"><i class="fas fa-check"></i> Confirm &amp; Mark Paid</button>
  `);
  const wnFirstPendingAmt = firstPending ? Number(firstPending.amount_pkr || 0) : 0;
  if (typeof window.zyPayModalMountSubscriptions === 'function') {
    window.zyPayModalMountSubscriptions({
      clientId: Number(r.client_id),
      containerId: 'wn-cpt-sub-box',
      confirmBtnId: 'btn-wn-cpt-pay',
      getGrossAmount: () => {
        const mode = document.querySelector('input[name="wn-cpt-mode"]:checked')?.value || 'direct';
        if (mode === 'settle_request' && firstPending) return wnFirstPendingAmt;
        return Math.max(0, parseFloat(document.getElementById('wn-cpt-amt')?.value || '0') || 0);
      }
    });
  }
};

window.zyAgtWnSubmitPay = async function(clientId) {
  const mode = document.querySelector('input[name="wn-cpt-mode"]:checked')?.value || 'direct';
  const subIds = typeof window.zyPayModalGetSelectedSubIds === 'function'
    ? window.zyPayModalGetSelectedSubIds('wn-cpt-sub-box')
    : [];
  const payload = {
    client_id: Number(clientId),
    payout_type: 'monthly',
    workspace: 'whitenoise',
    txid: String(document.getElementById('wn-cpt-txid')?.value || '').trim(),
    notes: String(document.getElementById('wn-cpt-notes')?.value || '').trim(),
    ...(subIds.length > 0 ? { subscription_card_ids: subIds } : {})
  };
  if (mode === 'settle_request') {
    payload.settle_request_id = Number(document.getElementById('wn-cpt-settle-req-id')?.value || 0);
  } else {
    const amt = parseFloat(document.getElementById('wn-cpt-amt')?.value || '0');
    if (!Number.isFinite(amt) || amt <= 0) { toast('Enter a valid positive PKR payout amount', 'error'); return; }
    payload.amount_pkr = amt;
    payload.method = String(document.getElementById('wn-cpt-method')?.value || 'Bank Transfer (IBAN)').trim();
    payload.wallet = String(document.getElementById('wn-cpt-wallet')?.value || '').trim();
  }
  const btn = document.getElementById('btn-wn-cpt-pay');
  if (btn) { btn.disabled = true; btn.textContent = 'Processing…'; }
  try {
    const res = await apiFetch('/api/agent/client-payment-tracker/pay', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (res && res.success) {
      closeModal();
      const ded = Number(res.payout?.subscription_deduction_total_pkr || 0);
      toast(ded > 0 ? `Settled & subscription deducted (-Rs. ${zyFmtMoney(ded, 2)} PKR)!` : 'Client Monthly {W} payout settled successfully!', 'success');
      await zyAgtWnTrackerLoad();
    } else {
      toast(res?.error || 'Failed to settle Monthly payout', 'error');
      if (btn) { btn.disabled = false; btn.textContent = 'Confirm & Mark Paid'; }
    }
  } catch (err) {
    toast(err.message || 'Failed to settle Monthly payout', 'error');
    if (btn) { btn.disabled = false; btn.textContent = 'Confirm & Mark Paid'; }
  }
};

/* ═══ AGENT SUBSCRIPTION CARDS & AUTO-DEDUCTION WIDGET ═══ */
window._zyPayModalSubCtx = {};

window.zyPayModalMountSubscriptions = async function(opts = {}) {
  const { clientId, containerId, confirmBtnId, getGrossAmount } = opts;
  const el = document.getElementById(containerId);
  if (!el || !clientId) return;
  const ctx = {
    clientId: Number(clientId),
    containerId,
    confirmBtnId,
    getGrossAmount: typeof getGrossAmount === 'function' ? getGrossAmount : () => 0,
    available: [],
    alreadyActiveCount: 0,
    totalActiveCards: 0
  };
  window._zyPayModalSubCtx[containerId] = ctx;
  el.innerHTML = '';
  try {
    const res = await apiFetch(`/api/agent/subscriptions/available?client_id=${encodeURIComponent(clientId)}`, { silent: true });
    if (!res || !res.success) return;
    // Modal may have closed or changed client while loading
    if (!document.getElementById(containerId)) return;
    ctx.available = Array.isArray(res.available) ? res.available : [];
    ctx.alreadyActiveCount = Number(res.already_active_count || 0);
    ctx.totalActiveCards = Number(res.total_active_cards || 0);

    if (ctx.totalActiveCards === 0) {
      el.innerHTML = '';
      return;
    }
    if (ctx.available.length === 0) {
      el.innerHTML = `<div class="zy-sub-note-empty"><i class="fas fa-circle-check"></i> All your subscription cards are already active &amp; paid for this client — nothing pending to charge.</div>`;
      return;
    }

    el.innerHTML = `
      <div class="zy-sub-pay-box">
        <div class="zy-sub-pay-head">
          <span><i class="fas fa-id-card"></i> Deduct One-Time Subscription (Optional)</span>
          <span style="font-size:10.5px;font-weight:700;opacity:0.8;">Auto-hides after payment</span>
        </div>
        <div class="zy-sub-pay-list">
          ${ctx.available.map(card => `
            <label class="zy-sub-pay-opt" data-sub-card-label="${Number(card.id)}">
              <input type="checkbox" class="zy-sub-pay-chk" value="${Number(card.id)}" data-amt="${Number(card.amount_pkr || 0)}" onchange="window.zyPayModalRecalcSubs('${zyEsc(containerId)}')">
              <div class="zy-sub-pay-meta">
                <div class="zy-sub-pay-title">${zyEsc(card.title)}</div>
                <div class="zy-sub-pay-sub">Valid for ${zyEsc(card.duration_label || '')} · One-time payment${card.description ? ` · ${zyEsc(card.description)}` : ''}</div>
              </div>
              <div class="zy-sub-pay-amt">- Rs. ${zyFmtMoney(Number(card.amount_pkr || 0), 2)}</div>
            </label>
          `).join('')}
        </div>
        <div id="${zyEsc(containerId)}-summary"></div>
      </div>`;
    window.zyPayModalRecalcSubs(containerId);
  } catch (_) {}
};

window.zyPayModalGetSelectedSubIds = function(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return [];
  return Array.from(el.querySelectorAll('.zy-sub-pay-chk:checked'))
    .map(chk => Number(chk.value))
    .filter(n => Number.isInteger(n) && n > 0);
};

window.zyPayModalRecalcSubs = function(containerId) {
  const ctx = window._zyPayModalSubCtx && window._zyPayModalSubCtx[containerId];
  const el = document.getElementById(containerId);
  const sumEl = document.getElementById(`${containerId}-summary`);
  if (!ctx || !el || !sumEl) return;

  const chks = Array.from(el.querySelectorAll('.zy-sub-pay-chk'));
  let ded = 0;
  chks.forEach(chk => {
    const lbl = chk.closest('.zy-sub-pay-opt');
    if (lbl) lbl.classList.toggle('is-checked', chk.checked);
    if (chk.checked) ded += Number(chk.getAttribute('data-amt') || 0);
  });
  ded = Math.round(ded * 100) / 100;

  const btn = ctx.confirmBtnId ? document.getElementById(ctx.confirmBtnId) : null;
  if (ded <= 0) {
    sumEl.innerHTML = '';
    if (btn && btn.dataset.subBlocked === '1') {
      btn.disabled = false;
      delete btn.dataset.subBlocked;
    }
    return;
  }

  const gross = Math.max(0, Math.round((Number(ctx.getGrossAmount()) || 0) * 100) / 100);
  const net = Math.round((gross - ded) * 100) / 100;
  const exceeds = ded > gross + 0.001;

  sumEl.innerHTML = `
    <div class="zy-sub-pay-summary">
      <div class="zy-sub-pay-sum-row"><span>Gross Payout</span><strong>Rs. ${zyFmtMoney(gross, 2)} PKR</strong></div>
      <div class="zy-sub-pay-sum-row" style="color:#dc2626;"><span>Subscription Deduction</span><strong>- Rs. ${zyFmtMoney(ded, 2)} PKR</strong></div>
      <div class="zy-sub-pay-sum-row is-net" style="color:${exceeds ? '#dc2626' : '#059669'};"><span>Net Cash to Send</span><span>Rs. ${zyFmtMoney(Math.max(0, net), 2)} PKR</span></div>
      ${exceeds ? `<div class="zy-sub-pay-err"><i class="fas fa-triangle-exclamation"></i> Deduction exceeds payout amount. Uncheck a card or increase payout amount.</div>` : ''}
    </div>`;

  if (btn) {
    if (exceeds) {
      btn.disabled = true;
      btn.dataset.subBlocked = '1';
    } else if (btn.dataset.subBlocked === '1') {
      btn.disabled = false;
      delete btn.dataset.subBlocked;
    }
  }
};

window._zySubState = {
  tab: 'cards',
  cards: [],
  summary: {},
  purchases: [],
  purchaseStatus: 'all',
  purchaseSearch: ''
};

async function pgSubscriptions(tabOverride) {
  if (tabOverride === 'cards' || tabOverride === 'purchases') {
    window._zySubState.tab = tabOverride;
  }
  const c = document.getElementById('page-content');
  if (typeof zyCrumb === 'function') zyCrumb(['CLIENT USERS', 'Subscriptions']);
  c.innerHTML = `<div class="zy-loading">Loading Subscriptions…</div>`;
  try {
    const [cardsRes, purchasesRes] = await Promise.all([
      apiFetch('/api/agent/subscriptions/cards'),
      apiFetch('/api/agent/subscriptions/purchases')
    ]);
    const st = window._zySubState;
    st.cards = Array.isArray(cardsRes?.cards) ? cardsRes.cards : [];
    st.summary = cardsRes?.summary || {};
    st.purchases = Array.isArray(purchasesRes?.data) ? purchasesRes.data : [];

    const activeTab = st.tab === 'purchases' ? 'purchases' : 'cards';
    const activeSubsCount = Number(st.summary.active_subscribers || 0);
    const totalRev = Number(st.summary.total_revenue_pkr || 0);

    c.innerHTML = `
      <div class="zy-page-head">
        <div>
          <h1 class="zy-page-h1">Subscriptions</h1>
          <div style="font-size:12.5px;color:var(--sp-text-muted,#64748b);margin-top:2px;">
            Create one-time subscription cards to sell to your clients. Deduct automatically during client payout — paid cards stay hidden until their timer expires.
          </div>
        </div>
        <div class="zy-page-actions">
          <button type="button" class="btn btn-primary btn-sm" onclick="zySubOpenCardModal(null)">
            <i class="fas fa-plus"></i> Create Card
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="pgSubscriptions(window._zySubState.tab)">
            <i class="fas fa-rotate"></i> Refresh
          </button>
        </div>
      </div>

      <div class="zy-sub-kpi-grid">
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">Active Cards</div>
          <div class="zy-sub-kpi-value" style="color:#2563eb;">${Number(st.summary.active_cards || 0)} <span style="font-size:13px;font-weight:600;color:#64748b;">/ ${Number(st.summary.total_cards || 0)}</span></div>
        </div>
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">Active Subscribers</div>
          <div class="zy-sub-kpi-value" style="color:#059669;">${activeSubsCount}</div>
        </div>
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">Total Sold</div>
          <div class="zy-sub-kpi-value" style="color:#7c3aed;">${Number(st.summary.total_sales || 0)}</div>
        </div>
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">Total Revenue (PKR)</div>
          <div class="zy-sub-kpi-value" style="color:#0f172a;">Rs. ${zyFmtMoney(totalRev, 2)}</div>
        </div>
      </div>

      <div class="zy-panel">
        <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="display:inline-flex;background:var(--sp-bg-surface,#f1f5f9);border:1px solid var(--sp-border,#cbd5e1);border-radius:8px;padding:2px;">
            <button type="button" class="zy-crs-tab ${activeTab === 'cards' ? 'active' : ''}" onclick="zySubSwitchTab('cards')">Subscription Cards (${st.cards.length})</button>
            <button type="button" class="zy-crs-tab ${activeTab === 'purchases' ? 'active' : ''}" onclick="zySubSwitchTab('purchases')">Sold History (${st.purchases.length})</button>
          </div>
          <div id="zy-sub-toolbar"></div>
        </div>
        <div class="zy-panel-body" id="zy-sub-body"></div>
      </div>`;

    if (activeTab === 'purchases') zySubRenderPurchases();
    else zySubRenderCards();
  } catch (err) {
    c.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;color:#dc2626;">Failed to load Subscriptions: ${zyEsc(err.message || '')}</div></div>`;
  }
}

window.zySubSwitchTab = function(tab) {
  window._zySubState.tab = tab === 'purchases' ? 'purchases' : 'cards';
  pgSubscriptions(window._zySubState.tab);
};

window.zySubRenderCards = function() {
  const body = document.getElementById('zy-sub-body');
  const tb = document.getElementById('zy-sub-toolbar');
  if (tb) tb.innerHTML = '';
  if (!body) return;
  const cards = window._zySubState.cards || [];
  if (cards.length === 0) {
    body.innerHTML = `
      <div style="text-align:center;padding:38px 18px;color:var(--sp-text-muted,#64748b);">
        <i class="fas fa-id-card" style="font-size:34px;opacity:0.35;margin-bottom:10px;display:block;"></i>
        <div style="font-size:15px;font-weight:700;color:var(--sp-text,#0f172a);margin-bottom:4px;">No subscription cards yet</div>
        <div style="font-size:12.5px;margin-bottom:14px;">Create a one-time card (e.g., 10 Days, 1 Month, 6 Months, 1 Year) and deduct it during client payouts.</div>
        <button type="button" class="btn btn-primary btn-sm" onclick="zySubOpenCardModal(null)"><i class="fas fa-plus"></i> Create First Card</button>
      </div>`;
    return;
  }
  body.innerHTML = `
    <div class="zy-sub-cards-grid">
      ${cards.map(card => {
        const isActive = card.active !== false;
        return `
          <div class="zy-sub-card ${isActive ? '' : 'is-disabled'}">
            <div class="zy-sub-card-top">
              <div class="zy-sub-card-title">${zyEsc(card.title)}</div>
              <span class="badge ${isActive ? 'status-active' : 'status-inactive'}">${isActive ? 'Active' : 'Disabled'}</span>
            </div>
            <div class="zy-sub-card-desc">${card.description ? zyEsc(card.description) : '<span style="opacity:0.65;">One-time client subscription</span>'}</div>
            <div class="zy-sub-price-row">
              <div class="zy-sub-price">Rs. ${zyFmtMoney(Number(card.amount_pkr || 0), 2)}</div>
              <div class="zy-sub-duration"><i class="far fa-clock"></i> ${zyEsc(card.duration_label || '')}</div>
            </div>
            <div class="zy-sub-stats-row">
              <div class="zy-sub-stat-box"><span>Active</span><strong>${Number(card.active_subscribers || 0)}</strong></div>
              <div class="zy-sub-stat-box"><span>Sold</span><strong>${Number(card.total_sales || 0)}</strong></div>
              <div class="zy-sub-stat-box"><span>Earned</span><strong>${zyFmtMoney(Number(card.total_revenue_pkr || 0), 0)}</strong></div>
            </div>
            <div class="zy-sub-card-actions">
              <button type="button" class="btn btn-outline btn-xs" style="flex:1;" onclick="zySubOpenCardModal(${Number(card.id)})"><i class="fas fa-pen"></i> Edit</button>
              <button type="button" class="btn btn-outline btn-xs" onclick="zySubToggleCardActive(${Number(card.id)}, ${isActive ? 'false' : 'true'})" title="${isActive ? 'Disable Card' : 'Enable Card'}"><i class="fas fa-${isActive ? 'pause' : 'play'}"></i> ${isActive ? 'Pause' : 'Enable'}</button>
              <button type="button" class="btn btn-danger btn-xs" onclick="zySubDeleteCard(${Number(card.id)})" title="Delete Card"><i class="fas fa-trash"></i></button>
            </div>
          </div>`;
      }).join('')}
    </div>`;
};

window.zySubRenderPurchases = function() {
  const body = document.getElementById('zy-sub-body');
  const tb = document.getElementById('zy-sub-toolbar');
  if (!body) return;
  const st = window._zySubState;
  if (tb && !document.getElementById('zy-sub-pur-status')) {
    tb.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <select id="zy-sub-pur-status" class="zy-input" style="height:32px;width:130px;" onchange="window._zySubState.purchaseStatus=this.value;zySubRenderPurchases()">
          <option value="all" ${st.purchaseStatus === 'all' ? 'selected' : ''}>All Status</option>
          <option value="active" ${st.purchaseStatus === 'active' ? 'selected' : ''}>Active</option>
          <option value="expired" ${st.purchaseStatus === 'expired' ? 'selected' : ''}>Expired</option>
          <option value="revoked" ${st.purchaseStatus === 'revoked' ? 'selected' : ''}>Revoked</option>
        </select>
        <input id="zy-sub-pur-search" class="zy-input" style="height:32px;width:170px;" value="${zyEsc(st.purchaseSearch || '')}" placeholder="Search client or card…" oninput="window._zySubState.purchaseSearch=this.value;zySubRenderPurchases()">
      </div>`;
  }
  const q = String(st.purchaseSearch || '').trim().toLowerCase();
  const list = (st.purchases || []).filter(p => {
    if (st.purchaseStatus !== 'all' && p.effective_status !== st.purchaseStatus) return false;
    if (q) {
      const hay = `${p.client_username || ''} ${p.card_title || ''} #${p.payout_request_id || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (list.length === 0) {
    body.innerHTML = `<div style="text-align:center;padding:34px;color:var(--sp-text-muted,#64748b);font-size:13px;">No subscription sales match the current filter.</div>`;
    return;
  }

  const rows = list.map(p => {
    const eff = String(p.effective_status || 'expired');
    const badgeCls = eff === 'active' ? 'status-active' : (eff === 'revoked' ? 'status-inactive' : 'status-pending');
    const remTxt = eff === 'active'
      ? (Number(p.remaining_days || 0) > 0 ? `${Number(p.remaining_days)}d ${Number(p.remaining_hours || 0)}h left` : `${Number(p.remaining_hours || 0)}h left`)
      : '—';
    return [
      `<strong>${zyEsc(p.client_username || 'Client')}</strong>`,
      `<div><strong>${zyEsc(p.card_title || 'Subscription')}</strong><div style="font-size:11px;color:#64748b;">${zyEsc(p.duration_label || '')}</div></div>`,
      `<span class="zy-crs-num" style="font-weight:700;color:#059669;">Rs. ${zyFmtMoney(Number(p.amount_pkr || 0), 2)}</span>`,
      zyEsc(String(p.started_at || '').replace('T', ' ').slice(0, 16) || '—'),
      zyEsc(String(p.expires_at || '').replace('T', ' ').slice(0, 16) || '—'),
      eff === 'active' ? `<span style="color:#0284c7;font-weight:700;font-size:12px;">${zyEsc(remTxt)}</span>` : '—',
      p.payout_request_id ? `<span class="monospace">#${Number(p.payout_request_id)}</span>` : '—',
      `<span class="badge ${badgeCls}">${eff.toUpperCase()}</span>`,
      eff === 'active'
        ? `<button type="button" class="btn btn-danger btn-xs" onclick="zySubRevokePurchase(${Number(p.id)})">End Plan</button>`
        : '—'
    ];
  });

  body.innerHTML = zyDT2('dt-agent-subs-history', {
    cols: ['Client', 'Subscription Card', 'Amount (PKR)', 'Started', 'Expires', 'Remaining', 'Payout Ref', 'Status', 'Action'],
    rows,
    sort: 3,
    dir: -1
  });
  zy2Render('dt-agent-subs-history');
};

window.zySubApplyPreset = function(val, unit) {
  const vEl = document.getElementById('sub-card-dur-val');
  const uEl = document.getElementById('sub-card-dur-unit');
  if (vEl) vEl.value = String(val);
  if (uEl) uEl.value = String(unit);
};

window.zySubOpenCardModal = function(cardId) {
  const isEdit = cardId != null;
  const card = isEdit ? (window._zySubState.cards || []).find(x => Number(x.id) === Number(cardId)) : null;
  if (isEdit && !card) return;
  const durUnit = card ? String(card.duration_unit || 'months') : 'months';
  zyModal(isEdit ? `Edit Subscription Card` : 'Create Subscription Card', `
    <div class="form-group" style="margin-bottom:10px;">
      <label class="zy-lbl" style="font-weight:700;">Card Name / Title *</label>
      <input type="text" id="sub-card-title" class="zy-input" maxlength="100" value="${zyEsc(card?.title || '')}" placeholder="e.g., VIP Live Access / Setup Fee / Premium Plan" style="width:100%;height:38px;">
    </div>
    <div class="form-group" style="margin-bottom:10px;">
      <label class="zy-lbl" style="font-weight:700;">One-Time Price (PKR) *</label>
      <input type="number" id="sub-card-price" class="zy-input zy-crs-num" min="1" step="0.01" value="${card ? Number(card.amount_pkr || 0) : ''}" placeholder="e.g., 1500" style="width:100%;height:38px;">
    </div>
    <div class="form-group" style="margin-bottom:10px;">
      <label class="zy-lbl" style="font-weight:700;">Validity Duration *</label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <input type="number" id="sub-card-dur-val" class="zy-input zy-crs-num" min="1" max="3650" step="1" value="${card ? Number(card.duration_value || 1) : 1}" style="width:100%;height:38px;">
        <select id="sub-card-dur-unit" class="zy-input" style="width:100%;height:38px;">
          <option value="days" ${durUnit === 'days' ? 'selected' : ''}>Days</option>
          <option value="months" ${durUnit === 'months' ? 'selected' : ''}>Months</option>
          <option value="years" ${durUnit === 'years' ? 'selected' : ''}>Years</option>
        </select>
      </div>
      <div class="zy-sub-presets">
        <button type="button" class="zy-sub-preset-btn" onclick="zySubApplyPreset(10, 'days')">10 Days</button>
        <button type="button" class="zy-sub-preset-btn" onclick="zySubApplyPreset(1, 'months')">1 Month</button>
        <button type="button" class="zy-sub-preset-btn" onclick="zySubApplyPreset(3, 'months')">3 Months</button>
        <button type="button" class="zy-sub-preset-btn" onclick="zySubApplyPreset(5, 'months')">5 Months</button>
        <button type="button" class="zy-sub-preset-btn" onclick="zySubApplyPreset(6, 'months')">6 Months</button>
        <button type="button" class="zy-sub-preset-btn" onclick="zySubApplyPreset(1, 'years')">1 Year</button>
      </div>
    </div>
    <div class="form-group" style="margin-bottom:10px;">
      <label class="zy-lbl" style="font-weight:700;">Description (Optional)</label>
      <input type="text" id="sub-card-desc" class="zy-input" maxlength="260" value="${zyEsc(card?.description || '')}" placeholder="Short note about what is included" style="width:100%;height:36px;">
    </div>
    <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;cursor:pointer;">
      <input type="checkbox" id="sub-card-active" ${!card || card.active !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:#2563eb;">
      Active (available to select during client payouts)
    </label>
    <div style="font-size:11.5px;color:#64748b;margin-top:8px;">
      <i class="fas fa-shield-halved" style="color:#059669;"></i> Once a client pays for this card, it automatically hides from their payment popup until the validity period expires.
    </div>
  `, `
    <button type="button" class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button type="button" class="btn btn-primary btn-sm" id="btn-save-sub-card" onclick="zySubSaveCard(${isEdit ? Number(card.id) : 'null'})">
      <i class="fas fa-check"></i> ${isEdit ? 'Save Changes' : 'Create Card'}
    </button>
  `);
};

window.zySubSaveCard = async function(cardId) {
  const title = String(document.getElementById('sub-card-title')?.value || '').trim();
  const amount_pkr = parseFloat(document.getElementById('sub-card-price')?.value || '0');
  const duration_value = Math.floor(Number(document.getElementById('sub-card-dur-val')?.value || 0));
  const duration_unit = String(document.getElementById('sub-card-dur-unit')?.value || 'months');
  const description = String(document.getElementById('sub-card-desc')?.value || '').trim();
  const active = Boolean(document.getElementById('sub-card-active')?.checked);

  if (!title || title.length < 2) { toast('Enter a card name (at least 2 characters)', 'error'); return; }
  if (!Number.isFinite(amount_pkr) || amount_pkr <= 0) { toast('Enter a valid positive PKR price', 'error'); return; }
  if (!Number.isInteger(duration_value) || duration_value < 1) { toast('Enter a valid duration (minimum 1)', 'error'); return; }

  const btn = document.getElementById('btn-save-sub-card');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
  try {
    const isEdit = cardId != null;
    const res = await apiFetch(isEdit ? `/api/agent/subscriptions/cards/${Number(cardId)}` : '/api/agent/subscriptions/cards', {
      method: isEdit ? 'PUT' : 'POST',
      body: JSON.stringify({ title, amount_pkr, duration_value, duration_unit, description, active })
    });
    if (res && res.success) {
      closeModal();
      toast(isEdit ? 'Subscription card updated' : 'Subscription card created', 'success');
      pgSubscriptions('cards');
    } else {
      toast(res?.error || 'Failed to save card', 'error');
      if (btn) { btn.disabled = false; btn.textContent = isEdit ? 'Save Changes' : 'Create Card'; }
    }
  } catch (err) {
    toast(err.message || 'Failed to save card', 'error');
    if (btn) { btn.disabled = false; btn.textContent = cardId != null ? 'Save Changes' : 'Create Card'; }
  }
};

window.zySubToggleCardActive = async function(cardId, nextActive) {
  try {
    const res = await apiFetch(`/api/agent/subscriptions/cards/${Number(cardId)}`, {
      method: 'PUT',
      body: JSON.stringify({ active: Boolean(nextActive) })
    });
    if (res && res.success) {
      toast(nextActive ? 'Subscription card enabled' : 'Subscription card paused', 'info');
      pgSubscriptions('cards');
    } else {
      toast(res?.error || 'Failed to update card', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to update card', 'error');
  }
};

window.zySubDeleteCard = async function(cardId) {
  const card = (window._zySubState.cards || []).find(x => Number(x.id) === Number(cardId));
  const ok = typeof zyConfirm === 'function'
    ? await zyConfirm(`Delete subscription card "${card?.title || '#' + cardId}"? Already purchased client subscriptions will remain active until they expire.`)
    : true;
  if (!ok) return;
  try {
    const res = await apiFetch(`/api/agent/subscriptions/cards/${Number(cardId)}`, { method: 'DELETE' });
    if (res && res.success) {
      toast('Subscription card deleted', 'success');
      pgSubscriptions('cards');
    } else {
      toast(res?.error || 'Failed to delete card', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to delete card', 'error');
  }
};

window.zySubRevokePurchase = async function(subId) {
  const ok = typeof zyConfirm === 'function'
    ? await zyConfirm('End this client subscription early? Once ended, the card can be sold to this client again on future payouts.')
    : true;
  if (!ok) return;
  try {
    const res = await apiFetch(`/api/agent/subscriptions/purchases/${Number(subId)}/revoke`, { method: 'POST' });
    if (res && res.success) {
      toast('Client subscription ended', 'info');
      pgSubscriptions('purchases');
    } else {
      toast(res?.error || 'Failed to end subscription', 'error');
    }
  } catch (err) {
    toast(err.message || 'Failed to end subscription', 'error');
  }
};

// ── Per-Agent Independent Mode (Own API & Private Numbers) ───────────────────
window._zyOwnApiState = {
  tab: 'numbers',
  ranges: [],
  numbers: [],
  numbersTotal: 0,
  numbersPage: 1,
  numbersSearch: '',
  numbersRangeId: '',
  selectedIds: new Set(),
  crConns: [],
  lmxConns: []
};

async function pgOwnApi(tabOverride) {
  if (tabOverride === 'numbers' || tabOverride === 'cr' || tabOverride === 'lamix') {
    window._zyOwnApiState.tab = tabOverride;
  }
  const c = document.getElementById('page-content');
  if (typeof zyCrumb === 'function') zyCrumb(['Own API & Numbers']);
  if (!window.ZY_OWN_API_ACCESS) {
    c.innerHTML = `<div class="zy-panel" style="padding:28px;text-align:center;">
      <i class="fas fa-lock" style="font-size:26px;color:#94a3b8;margin-bottom:8px;"></i>
      <h3 style="margin:0 0 6px;">Own API &amp; Private Numbers Not Enabled</h3>
      <div style="font-size:12.5px;color:#64748b;">Ask the Owner to enable <b>Own API &amp; Private Numbers Mode</b> for your account.</div>
    </div>`;
    return;
  }
  c.innerHTML = `<div class="zy-loading">Loading Own API &amp; Private Numbers…</div>`;
  try {
    const st = window._zyOwnApiState;
    const params = new URLSearchParams({ page: String(st.numbersPage || 1), limit: '100' });
    if (st.numbersSearch) params.set('search', st.numbersSearch);
    if (st.numbersRangeId) params.set('range_id', st.numbersRangeId);

    const [rangesRes, numsRes, crRes, lmxRes] = await Promise.all([
      apiFetch('/api/agent/own-api/ranges'),
      apiFetch(`/api/agent/own-api/numbers?${params.toString()}`),
      apiFetch('/api/agent/own-api/cr-connections'),
      apiFetch('/api/agent/own-api/lamix-connections')
    ]);
    st.ranges = Array.isArray(rangesRes?.ranges) ? rangesRes.ranges : [];
    st.numbers = Array.isArray(numsRes?.data) ? numsRes.data : [];
    st.numbersTotal = Number(numsRes?.total || 0);
    st.crConns = Array.isArray(crRes?.data) ? crRes.data : [];
    st.lmxConns = Array.isArray(lmxRes?.data) ? lmxRes.data : [];
    st.selectedIds = new Set([...st.selectedIds].filter(id => st.numbers.some(n => Number(n.id) === id)));

    const totalPrivate = st.ranges.reduce((s, r) => s + Number(r.own_total || 0), 0);
    const totalFree = st.ranges.reduce((s, r) => s + Number(r.own_free || 0), 0);
    const totalAssigned = st.ranges.reduce((s, r) => s + Number(r.own_assigned || 0), 0);
    const activeApis = st.crConns.filter(x => x.active !== false).length + st.lmxConns.filter(x => x.active !== false).length;
    const activeTab = st.tab || 'numbers';

    c.innerHTML = `
      <div class="zy-page-head">
        <div>
          <h1 class="zy-page-h1">Own API &amp; Numbers <span class="zy-own-api-badge">Private Mode</span></h1>
          <div style="font-size:12.5px;color:var(--sp-text-muted,#64748b);margin-top:2px;">
            Manage your private CR API / Lamix connections and attach private numbers to Owner main ranges. Your numbers stay hidden from the Owner panel and other agents.
          </div>
        </div>
        <div class="zy-page-actions">
          <button type="button" class="btn btn-outline btn-sm" onclick="pgOwnApi(window._zyOwnApiState.tab)">
            <i class="fas fa-rotate"></i> Refresh
          </button>
        </div>
      </div>

      <div class="zy-own-api-note">
        <i class="fas fa-shield-halved" style="margin-right:6px;"></i>
        <b>Isolation Active:</b> Ranges are created in the Owner panel only. Numbers you import or sync here are strictly private to you and your clients (Owner sees CDR &amp; Live Access with an <b>Own API</b> tag only, with $0 Owner/Agent USD payout).
      </div>

      <div class="zy-sub-kpi-grid">
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">My Private Numbers</div>
          <div class="zy-sub-kpi-value" style="color:#0891b2;">${totalPrivate.toLocaleString()}</div>
        </div>
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">Private Free Pool</div>
          <div class="zy-sub-kpi-value" style="color:#059669;">${totalFree.toLocaleString()}</div>
        </div>
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">Assigned to My Clients</div>
          <div class="zy-sub-kpi-value" style="color:#2563eb;">${totalAssigned.toLocaleString()}</div>
        </div>
        <div class="zy-sub-kpi-card">
          <div class="zy-sub-kpi-label">Active API Connections</div>
          <div class="zy-sub-kpi-value" style="color:#7c3aed;">${activeApis} <span style="font-size:12px;color:#64748b;font-weight:600;">/ ${st.crConns.length + st.lmxConns.length}</span></div>
        </div>
      </div>

      <div class="zy-panel">
        <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
          <div style="display:inline-flex;background:var(--sp-bg-surface,#f1f5f9);border:1px solid var(--sp-border,#cbd5e1);border-radius:8px;padding:2px;flex-wrap:wrap;gap:2px;">
            <button type="button" class="zy-crs-tab ${activeTab === 'numbers' ? 'active' : ''}" onclick="pgOwnApi('numbers')">Private Numbers (${st.numbersTotal})</button>
            <button type="button" class="zy-crs-tab ${activeTab === 'cr' ? 'active' : ''}" onclick="pgOwnApi('cr')">CR API Connections (${st.crConns.length})</button>
            <button type="button" class="zy-crs-tab ${activeTab === 'lamix' ? 'active' : ''}" onclick="pgOwnApi('lamix')">Lamix Connections (${st.lmxConns.length})</button>
          </div>
          ${activeTab === 'cr' ? `<button type="button" class="btn btn-primary btn-sm" onclick="zyOwnApiOpenCrModal(null)"><i class="fas fa-plus"></i> Add CR API</button>` : ''}
          ${activeTab === 'lamix' ? `<button type="button" class="btn btn-primary btn-sm" onclick="zyOwnApiOpenLamixModal(null)"><i class="fas fa-plus"></i> Add Lamix Panel</button>` : ''}
        </div>
        <div style="padding:14px;">
          ${activeTab === 'numbers' ? zyOwnApiRenderNumbersTab() : (activeTab === 'cr' ? zyOwnApiRenderCrTab() : zyOwnApiRenderLamixTab())}
        </div>
      </div>
    `;
  } catch (err) {
    c.innerHTML = `<div class="zy-panel" style="padding:24px;color:#b91c1c;">Failed to load Own API panel: ${escapeHtml(err.message || 'Unknown error')}</div>`;
  }
}

function zyOwnApiRangeOptions(selectedId = '') {
  const ranges = window._zyOwnApiState.ranges || [];
  return ranges.map(r => `<option value="${Number(r.id)}" ${String(selectedId) === String(r.id) ? 'selected' : ''}>${escapeHtml(r.range_name)}${r.own_total ? ` (${Number(r.own_total)} own)` : ''}</option>`).join('');
}

function zyOwnApiRenderNumbersTab() {
  const st = window._zyOwnApiState;
  const rows = st.numbers || [];
  const totalPages = Math.max(1, Math.ceil(Number(st.numbersTotal || 0) / 100));
  const curPage = Math.max(1, Number(st.numbersPage || 1));
  const allChecked = rows.length > 0 && rows.every(n => st.selectedIds.has(Number(n.id)));

  return `
    <div class="zy-panel" style="border:1px solid var(--sp-border,#e2e8f0);box-shadow:none;margin-bottom:14px;padding:12px;">
      <div style="font-weight:700;font-size:13px;margin-bottom:8px;"><i class="fas fa-file-import" style="color:#0891b2;margin-right:6px;"></i>Import Private Numbers into Owner Range</div>
      <div class="zy-own-api-grid" style="margin-bottom:8px;">
        <div>
          <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:4px;">Owner Main Range *</label>
          <select id="zy-own-imp-range" class="form-control">
            <option value="">-- Select Owner Range --</option>
            ${zyOwnApiRangeOptions(st.numbersRangeId)}
          </select>
        </div>
        <div>
          <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:4px;">Provider Label (Optional)</label>
          <input id="zy-own-imp-provider" type="text" class="form-control" maxlength="60" placeholder="Manual (Own)" value="Manual (Own)">
        </div>
      </div>
      <div style="margin-bottom:8px;">
        <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:4px;">Paste Numbers (one per line, comma, or semicolon — max 5,000 per batch)</label>
        <textarea id="zy-own-imp-text" class="form-control monospace" rows="4" placeholder="1234567890&#10;+447700900123"></textarea>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <span style="font-size:11.5px;color:var(--sp-text-muted,#64748b);">Duplicate numbers already registered anywhere in the system are skipped automatically.</span>
        <button type="button" class="btn btn-primary btn-sm" id="zy-own-imp-btn" onclick="zyOwnApiImportNumbers()">
          <i class="fas fa-upload"></i> Import Private Numbers
        </button>
      </div>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <input id="zy-own-num-search" type="text" class="form-control" style="max-width:220px;" placeholder="Search number / client…" value="${escapeHtml(st.numbersSearch)}" onkeydown="if(event.key==='Enter')zyOwnApiFilterNumbers()">
        <select id="zy-own-num-range" class="form-control" style="max-width:220px;" onchange="zyOwnApiFilterNumbers()">
          <option value="">All Owner Ranges</option>
          ${zyOwnApiRangeOptions(st.numbersRangeId)}
        </select>
        <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiFilterNumbers()"><i class="fas fa-search"></i> Filter</button>
      </div>
      <button type="button" class="btn btn-danger btn-sm" id="zy-own-bulk-del-btn" ${st.selectedIds.size ? '' : 'disabled'} onclick="zyOwnApiBulkDeleteNumbers()">
        <i class="fas fa-trash"></i> Delete Selected (${st.selectedIds.size})
      </button>
    </div>

    <div class="table-responsive">
      <table class="table zy-table">
        <thead>
          <tr>
            <th style="width:32px;"><input type="checkbox" ${allChecked ? 'checked' : ''} onchange="zyOwnApiToggleSelectAll(this.checked)"></th>
            <th>Number</th>
            <th>Range</th>
            <th>Provider</th>
            <th>Client</th>
            <th>SMS</th>
            <th>Status</th>
            <th style="width:70px;">Action</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(n => `
            <tr>
              <td><input type="checkbox" ${st.selectedIds.has(Number(n.id)) ? 'checked' : ''} onchange="zyOwnApiToggleSelect(${Number(n.id)}, this.checked)"></td>
              <td class="monospace fw-600">${escapeHtml(n.number || '—')}</td>
              <td>${escapeHtml(n.range_name || '—')}</td>
              <td>${escapeHtml(n.provider || 'Manual (Own)')}</td>
              <td>${n.client_username ? escapeHtml(n.client_username) : '<span style="color:#059669;font-size:11.5px;font-weight:600;">Free Pool</span>'}</td>
              <td>${Number(n.sms_count || 0)}</td>
              <td>${statusBadge(n.status || 'assigned')}</td>
              <td><button type="button" class="btn btn-danger btn-sm" onclick="zyOwnApiDeleteNumber(${Number(n.id)}, '${escapeHtml(String(n.number || ''))}')" title="Delete private number"><i class="fas fa-trash"></i></button></td>
            </tr>`).join('') : `<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">No private numbers yet. Import numbers above or sync from your Lamix panel.</td></tr>`}
        </tbody>
      </table>
    </div>
    ${totalPages > 1 ? `
      <div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:10px;">
        <button type="button" class="btn btn-outline btn-sm" ${curPage <= 1 ? 'disabled' : ''} onclick="zyOwnApiSetPage(${curPage - 1})">Prev</button>
        <span style="font-size:12px;">Page ${curPage} / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-sm" ${curPage >= totalPages ? 'disabled' : ''} onclick="zyOwnApiSetPage(${curPage + 1})">Next</button>
      </div>` : ''}
  `;
}

function zyOwnApiRenderCrTab() {
  const rows = window._zyOwnApiState.crConns || [];
  return `
    <div style="font-size:12px;color:var(--sp-text-muted,#64748b);margin-bottom:10px;">
      Connect your own CR API SMS feed. Pulled messages are matched strictly against your private numbers only (never mixed with Owner or other Agents).
    </div>
    <div class="table-responsive">
      <table class="table zy-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Panel URL</th>
            <th>Token</th>
            <th>Style / Interval</th>
            <th>Status</th>
            <th>Pulled</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(c => `
            <tr>
              <td><strong>${escapeHtml(c.panel_name || 'My CR API')}</strong></td>
              <td class="monospace" style="font-size:11.5px;max-width:220px;word-break:break-all;">${escapeHtml(c.panel_url || '—')}</td>
              <td class="monospace" style="font-size:11.5px;">${escapeHtml(c.token_masked || '—')}</td>
              <td>${escapeHtml(String(c.api_style || 'auto').toUpperCase())} · ${Number(c.interval || 15)}s</td>
              <td>
                ${c.active !== false ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-gray">Paused</span>'}
                <div style="font-size:10.5px;color:#64748b;margin-top:2px;">${escapeHtml(c.last_status || '—')}</div>
              </td>
              <td>${Number(c.total_pulled || 0).toLocaleString()}</td>
              <td>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiPullCr(${Number(c.id)})" title="Pull SMS now"><i class="fas fa-download"></i></button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiOpenCrModal(${Number(c.id)})" title="Edit"><i class="fas fa-pen"></i></button>
                  <button type="button" class="btn btn-${c.active !== false ? 'warning' : 'success'} btn-sm" onclick="zyOwnApiToggleCr(${Number(c.id)}, ${c.active === false})" title="${c.active !== false ? 'Pause' : 'Resume'}"><i class="fas fa-${c.active !== false ? 'pause' : 'play'}"></i></button>
                  <button type="button" class="btn btn-danger btn-sm" onclick="zyOwnApiDeleteCr(${Number(c.id)}, ${c.active !== false})" title="Delete (pause first)"><i class="fas fa-trash"></i></button>
                </div>
              </td>
            </tr>`).join('') : `<tr><td colspan="7" style="text-align:center;padding:24px;color:#64748b;">No private CR API connections added yet.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

function zyOwnApiRenderLamixTab() {
  const rows = window._zyOwnApiState.lmxConns || [];
  return `
    <div style="font-size:12px;color:var(--sp-text-muted,#64748b);margin-bottom:10px;">
      Connect your own Lamix panel. Map Lamix ranges onto existing Owner Main Ranges so synced numbers enter your private vault only.
    </div>
    <div class="table-responsive">
      <table class="table zy-table">
        <thead>
          <tr>
            <th>Panel</th>
            <th>URL / Token</th>
            <th>SMS Status</th>
            <th>Inventory Sync</th>
            <th>Totals</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${rows.length ? rows.map(c => `
            <tr>
              <td>
                <strong>${escapeHtml(c.panel_name || 'My Lamix Panel')}</strong>
                <div>${c.active !== false ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-gray">Paused</span>'}</div>
              </td>
              <td class="monospace" style="font-size:11px;max-width:210px;word-break:break-all;">
                <div>${escapeHtml(c.panel_url || '—')}</div>
                <div style="color:#64748b;">${escapeHtml(c.token_masked || '—')}</div>
              </td>
              <td style="font-size:11.5px;">${escapeHtml(c.last_sms_status || '—')}</td>
              <td style="font-size:11.5px;">${escapeHtml(c.last_inventory_status || '—')}</td>
              <td style="font-size:11.5px;">
                <div>SMS: <b>${Number(c.total_sms_pulled || 0)}</b></div>
                <div>Nums: <b>${Number(c.total_numbers_imported || 0)}</b></div>
              </td>
              <td>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiTestLamix(${Number(c.id)})" title="Test API"><i class="fas fa-plug"></i></button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiOpenLamixMapModal(${Number(c.id)})" title="Fetch & Map Ranges"><i class="fas fa-diagram-project"></i> Map</button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiPullLamixSms(${Number(c.id)})" title="Pull SMS"><i class="fas fa-comment-sms"></i></button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiSyncLamix(${Number(c.id)})" title="Sync Numbers"><i class="fas fa-rotate"></i></button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="zyOwnApiOpenLamixModal(${Number(c.id)})" title="Edit"><i class="fas fa-pen"></i></button>
                  <button type="button" class="btn btn-${c.active !== false ? 'warning' : 'success'} btn-sm" onclick="zyOwnApiToggleLamix(${Number(c.id)}, ${c.active === false})" title="${c.active !== false ? 'Pause' : 'Resume'}"><i class="fas fa-${c.active !== false ? 'pause' : 'play'}"></i></button>
                  <button type="button" class="btn btn-danger btn-sm" onclick="zyOwnApiDeleteLamix(${Number(c.id)}, ${c.active !== false})" title="Delete (pause first)"><i class="fas fa-trash"></i></button>
                </div>
              </td>
            </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;padding:24px;color:#64748b;">No private Lamix connections added yet.</td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

window.zyOwnApiFilterNumbers = function () {
  window._zyOwnApiState.numbersSearch = String(document.getElementById('zy-own-num-search')?.value || '').trim();
  window._zyOwnApiState.numbersRangeId = String(document.getElementById('zy-own-num-range')?.value || '');
  window._zyOwnApiState.numbersPage = 1;
  pgOwnApi('numbers');
};

window.zyOwnApiSetPage = function (p) {
  window._zyOwnApiState.numbersPage = Math.max(1, Number(p) || 1);
  pgOwnApi('numbers');
};

window.zyOwnApiToggleSelect = function (id, checked) {
  const st = window._zyOwnApiState;
  if (checked) st.selectedIds.add(Number(id));
  else st.selectedIds.delete(Number(id));
  const btn = document.getElementById('zy-own-bulk-del-btn');
  if (btn) {
    btn.disabled = st.selectedIds.size === 0;
    btn.innerHTML = `<i class="fas fa-trash"></i> Delete Selected (${st.selectedIds.size})`;
  }
};

window.zyOwnApiToggleSelectAll = function (checked) {
  const st = window._zyOwnApiState;
  st.selectedIds = new Set(checked ? (st.numbers || []).map(n => Number(n.id)) : []);
  pgOwnApi('numbers');
};

window.zyOwnApiImportNumbers = async function () {
  const rangeId = Number(document.getElementById('zy-own-imp-range')?.value || 0);
  const provider = String(document.getElementById('zy-own-imp-provider')?.value || 'Manual (Own)').trim();
  const text = String(document.getElementById('zy-own-imp-text')?.value || '').trim();
  if (!rangeId) { toast('Please select an Owner Main Range first.', 'error'); return; }
  if (!text) { toast('Please paste at least one phone number.', 'error'); return; }
  const btn = document.getElementById('zy-own-imp-btn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spinner"></div> Importing…'; }
  try {
    const res = await apiFetch('/api/agent/own-api/numbers/import', {
      method: 'POST',
      body: JSON.stringify({ range_id: rangeId, provider, numbers_text: text })
    });
    toast(res?.message || 'Import complete.', res?.added > 0 ? 'success' : 'info');
    await pgOwnApi('numbers');
  } catch (err) {
    toast(err.message || 'Import failed', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-upload"></i> Import Private Numbers'; }
  }
};

window.zyOwnApiDeleteNumber = async function (id, numLabel) {
  const ok = await zyConfirm(`Delete your private number "${numLabel}"?`, { title: 'Delete Private Number', confirmLabel: 'Delete' });
  if (!ok) return;
  try {
    await apiFetch(`/api/agent/own-api/numbers/${Number(id)}`, { method: 'DELETE' });
    toast('Private number deleted.', 'success');
    await pgOwnApi('numbers');
  } catch (err) {
    toast(err.message || 'Delete failed', 'error');
  }
};

window.zyOwnApiBulkDeleteNumbers = async function () {
  const ids = [...(window._zyOwnApiState.selectedIds || [])];
  if (!ids.length) return;
  const ok = await zyConfirm(`Delete ${ids.length} selected private number(s)?`, { title: 'Bulk Delete', confirmLabel: 'Delete' });
  if (!ok) return;
  try {
    const res = await apiFetch('/api/agent/own-api/numbers/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ number_ids: ids })
    });
    toast(`Deleted ${Number(res?.deleted || 0)} private number(s).`, 'success');
    window._zyOwnApiState.selectedIds.clear();
    await pgOwnApi('numbers');
  } catch (err) {
    toast(err.message || 'Bulk delete failed', 'error');
  }
};

window.zyOwnApiOpenCrModal = function (id) {
  const existing = id ? (window._zyOwnApiState.crConns || []).find(c => Number(c.id) === Number(id)) : null;
  openModal(existing ? 'Edit Private CR API' : 'Add Private CR API', `
    <form onsubmit="zyOwnApiSaveCr(event, ${existing ? Number(existing.id) : 'null'})">
      <div class="form-group">
        <label>Panel Name *</label>
        <input id="zy-own-cr-name" class="form-control" required maxlength="80" value="${escapeHtml(existing?.panel_name || '')}" placeholder="e.g. My CR Panel">
      </div>
      <div class="form-group">
        <label>Panel URL *</label>
        <input id="zy-own-cr-url" class="form-control" required value="${escapeHtml(existing?.panel_url || '')}" placeholder="https://example.com/crapi/v1/viewstats">
      </div>
      <div class="form-group">
        <label>API Token ${existing ? '(leave blank to keep current)' : '*'}</label>
        <input id="zy-own-cr-token" type="password" class="form-control" ${existing ? '' : 'required'} autocomplete="off" placeholder="${existing ? escapeHtml(existing.token_masked || '••••••••') : 'Paste API token'}">
      </div>
      <div class="zy-own-api-grid">
        <div class="form-group">
          <label>API Style</label>
          <select id="zy-own-cr-style" class="form-control">
            <option value="auto" ${(!existing || existing.api_style === 'auto') ? 'selected' : ''}>Auto</option>
            <option value="standard" ${existing?.api_style === 'standard' ? 'selected' : ''}>Standard</option>
            <option value="mdr" ${existing?.api_style === 'mdr' ? 'selected' : ''}>MDR</option>
          </select>
        </div>
        <div class="form-group">
          <label>Poll Interval (sec)</label>
          <input id="zy-own-cr-int" type="number" min="10" class="form-control" value="${Number(existing?.interval || 15)}">
        </div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save CR API</button>
      </div>
    </form>
  `);
};

window.zyOwnApiSaveCr = async function (ev, id) {
  ev.preventDefault();
  const body = {
    panel_name: document.getElementById('zy-own-cr-name').value.trim(),
    panel_url: document.getElementById('zy-own-cr-url').value.trim(),
    api_style: document.getElementById('zy-own-cr-style').value,
    interval: parseInt(document.getElementById('zy-own-cr-int').value, 10) || 15
  };
  const tok = document.getElementById('zy-own-cr-token').value.trim();
  if (tok || !id) body.token = tok;
  try {
    await apiFetch(id ? `/api/agent/own-api/cr-connections/${Number(id)}` : '/api/agent/own-api/cr-connections', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(body)
    });
    closeModal();
    toast(id ? 'CR API updated.' : 'CR API connected.', 'success');
    await pgOwnApi('cr');
  } catch (err) {
    toast(err.message || 'Failed to save CR API', 'error');
  }
};

window.zyOwnApiToggleCr = async function (id, makeActive) {
  try {
    await apiFetch(`/api/agent/own-api/cr-connections/${Number(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: Boolean(makeActive) })
    });
    toast(makeActive ? 'CR API resumed.' : 'CR API paused.', 'success');
    await pgOwnApi('cr');
  } catch (err) {
    toast(err.message || 'Failed to update status', 'error');
  }
};

window.zyOwnApiPullCr = async function (id) {
  try {
    const res = await apiFetch(`/api/agent/own-api/cr-connections/${Number(id)}/pull`, { method: 'POST', body: JSON.stringify({}) });
    toast(res?.success ? `Pulled ${Number(res.pulled || 0)} SMS (${res.status || 'OK'}).` : (res?.error || res?.status || 'Pull failed'), res?.success ? 'success' : 'error');
    await pgOwnApi('cr');
  } catch (err) {
    toast(err.message || 'Pull failed', 'error');
  }
};

window.zyOwnApiDeleteCr = async function (id, isActive) {
  if (isActive) { toast('Pause this CR API connection before deleting.', 'warning'); return; }
  const ok = await zyConfirm('Delete this private CR API connection?', { title: 'Delete CR API', confirmLabel: 'Delete' });
  if (!ok) return;
  try {
    await apiFetch(`/api/agent/own-api/cr-connections/${Number(id)}`, { method: 'DELETE' });
    toast('CR API deleted.', 'success');
    await pgOwnApi('cr');
  } catch (err) {
    toast(err.message || 'Delete failed', 'error');
  }
};

window.zyOwnApiOpenLamixModal = function (id) {
  const existing = id ? (window._zyOwnApiState.lmxConns || []).find(c => Number(c.id) === Number(id)) : null;
  openModal(existing ? 'Edit Private Lamix Panel' : 'Add Private Lamix Panel', `
    <form onsubmit="zyOwnApiSaveLamix(event, ${existing ? Number(existing.id) : 'null'})">
      <div class="form-group">
        <label>Panel Name *</label>
        <input id="zy-own-lmx-name" class="form-control" required maxlength="80" value="${escapeHtml(existing?.panel_name || '')}" placeholder="e.g. My Lamix">
      </div>
      <div class="form-group">
        <label>Panel URL *</label>
        <input id="zy-own-lmx-url" class="form-control" required value="${escapeHtml(existing?.panel_url || 'https://panel.lamix.org')}" placeholder="https://panel.lamix.org">
      </div>
      <div class="form-group">
        <label>Bearer API Token ${existing ? '(leave blank to keep current)' : '*'}</label>
        <input id="zy-own-lmx-token" type="password" class="form-control" ${existing ? '' : 'required'} autocomplete="off" placeholder="${existing ? escapeHtml(existing.token_masked || '••••••••') : 'Paste Bearer token'}">
      </div>
      <div class="zy-own-api-grid">
        <div class="form-group">
          <label>SMS Poll Interval (sec)</label>
          <input id="zy-own-lmx-poll" type="number" min="10" max="300" class="form-control" value="${Number(existing?.poll_interval_sec || 15)}">
        </div>
        <div class="form-group">
          <label>Inventory Sync (min, 0 = manual)</label>
          <input id="zy-own-lmx-sync" type="number" min="0" max="1440" class="form-control" value="${Number(existing?.sync_interval_min ?? 20)}">
        </div>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Lamix Panel</button>
      </div>
    </form>
  `);
};

window.zyOwnApiSaveLamix = async function (ev, id) {
  ev.preventDefault();
  const body = {
    panel_name: document.getElementById('zy-own-lmx-name').value.trim(),
    panel_url: document.getElementById('zy-own-lmx-url').value.trim(),
    poll_interval_sec: parseInt(document.getElementById('zy-own-lmx-poll').value, 10) || 15,
    sync_interval_min: parseInt(document.getElementById('zy-own-lmx-sync').value, 10)
  };
  if (Number.isNaN(body.sync_interval_min)) body.sync_interval_min = 20;
  const tok = document.getElementById('zy-own-lmx-token').value.trim();
  if (tok || !id) body.token = tok;
  try {
    await apiFetch(id ? `/api/agent/own-api/lamix-connections/${Number(id)}` : '/api/agent/own-api/lamix-connections', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(body)
    });
    closeModal();
    toast(id ? 'Lamix panel updated.' : 'Lamix panel connected.', 'success');
    await pgOwnApi('lamix');
  } catch (err) {
    toast(err.message || 'Failed to save Lamix panel', 'error');
  }
};

window.zyOwnApiToggleLamix = async function (id, makeActive) {
  try {
    await apiFetch(`/api/agent/own-api/lamix-connections/${Number(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: Boolean(makeActive) })
    });
    toast(makeActive ? 'Lamix resumed.' : 'Lamix paused.', 'success');
    await pgOwnApi('lamix');
  } catch (err) {
    toast(err.message || 'Failed to update status', 'error');
  }
};

window.zyOwnApiTestLamix = async function (id) {
  try {
    const res = await apiFetch(`/api/agent/own-api/lamix-connections/${Number(id)}/test`, { method: 'POST', body: JSON.stringify({}) });
    toast(res?.success ? 'Lamix API connection OK!' : (res?.error || 'Test failed'), res?.success ? 'success' : 'error');
  } catch (err) {
    toast(err.message || 'Test failed', 'error');
  }
};

window.zyOwnApiPullLamixSms = async function (id) {
  try {
    const res = await apiFetch(`/api/agent/own-api/lamix-connections/${Number(id)}/pull-sms`, { method: 'POST', body: JSON.stringify({}) });
    toast(res?.success ? `Pulled ${Number(res.pulled || res.new_sms || 0)} SMS.` : (res?.error || 'Pull failed'), res?.success ? 'success' : 'error');
    await pgOwnApi('lamix');
  } catch (err) {
    toast(err.message || 'Pull failed', 'error');
  }
};

window.zyOwnApiSyncLamix = async function (id) {
  try {
    const res = await apiFetch(`/api/agent/own-api/lamix-connections/${Number(id)}/sync-inventory`, { method: 'POST', body: JSON.stringify({}) });
    toast(res?.success ? `Sync complete. Imported: ${Number(res.imported || res.added || 0)}.` : (res?.error || 'Sync failed'), res?.success ? 'success' : 'error');
    await pgOwnApi('lamix');
  } catch (err) {
    toast(err.message || 'Sync failed', 'error');
  }
};

window.zyOwnApiDeleteLamix = async function (id, isActive) {
  if (isActive) { toast('Pause this Lamix connection before deleting.', 'warning'); return; }
  const ok = await zyConfirm('Delete this private Lamix connection?', { title: 'Delete Lamix Panel', confirmLabel: 'Delete' });
  if (!ok) return;
  try {
    await apiFetch(`/api/agent/own-api/lamix-connections/${Number(id)}`, { method: 'DELETE' });
    toast('Lamix connection deleted.', 'success');
    await pgOwnApi('lamix');
  } catch (err) {
    toast(err.message || 'Delete failed', 'error');
  }
};

window.zyOwnApiOpenLamixMapModal = async function (id) {
  const conn = (window._zyOwnApiState.lmxConns || []).find(c => Number(c.id) === Number(id));
  if (!conn) return;
  openModal(`Map Lamix Ranges — ${escapeHtml(conn.panel_name || '')}`, `<div class="zy-loading">Fetching ranges from Lamix…</div>`);
  try {
    const res = await apiFetch(`/api/agent/own-api/lamix-connections/${Number(id)}/fetch-ranges`, { method: 'POST', body: JSON.stringify({}) });
    const lmxRanges = Array.isArray(res?.ranges) ? res.ranges : (conn.cached_lamix_ranges || []);
    const mappings = conn.range_mappings || {};
    if (!lmxRanges.length) {
      openModal(`Map Lamix Ranges — ${escapeHtml(conn.panel_name || '')}`, `
        <div style="padding:16px;color:#64748b;">No Lamix ranges returned yet. ${escapeHtml(res?.error || '')}</div>
        <div class="form-actions"><button type="button" class="btn btn-outline" onclick="closeModal()">Close</button></div>
      `);
      return;
    }
    const bodyHtml = lmxRanges.map((lr, idx) => {
      const mapKey = lr.id ? String(lr.id) : `name:${String(lr.name || '')}`;
      const mappedId = mappings[mapKey] || mappings[String(lr.id || '')] || mappings[`name:${String(lr.name || '')}`] || '';
      const cnt = Number(lr.count ?? lr.numbers_count ?? lr.total_numbers ?? 0);
      return `<div class="zy-own-api-map-row">
        <div>
          <strong>${escapeHtml(lr.name || lr.id || 'Range')}</strong>
          ${lr.upstream_missing ? ' <span class="badge badge-gray" style="font-size:9.5px;">Kept (0 upstream)</span>' : ''}
        </div>
        <div style="font-size:11.5px;color:#64748b;">${cnt} nums</div>
        <select class="form-control zy-own-lmx-map-sel" data-map-key="${escapeHtml(mapKey)}" id="zy-lmx-map-${idx}">
          <option value="">-- New / Unmapped (no numbers imported) --</option>
          ${zyOwnApiRangeOptions(mappedId)}
        </select>
      </div>`;
    }).join('');
    openModal(`Map Lamix Ranges — ${escapeHtml(conn.panel_name || '')}`, `
      <div style="font-size:12px;color:var(--sp-text-muted,#64748b);margin-bottom:8px;">
        Attach each Lamix range to an existing <b>Owner Main Range</b>. Synced numbers enter your private vault only. Ranges left <b>New / Unmapped</b> will not import numbers.
      </div>
      <div style="max-height:380px;overflow:auto;border:1px solid var(--sp-border,#e2e8f0);border-radius:8px;margin-bottom:12px;">
        ${bodyHtml}
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
        <button type="button" class="btn btn-primary" onclick="zyOwnApiSaveLamixMap(${Number(id)})"><i class="fas fa-save"></i> Save Mappings</button>
      </div>
    `);
  } catch (err) {
    openModal(`Map Lamix Ranges`, `<div style="padding:16px;color:#b91c1c;">${escapeHtml(err.message || 'Failed to fetch ranges')}</div>`);
  }
};

window.zyOwnApiSaveLamixMap = async function (id) {
  const sels = Array.from(document.querySelectorAll('.zy-own-lmx-map-sel'));
  const mappings = {};
  for (const sel of sels) {
    const k = sel.dataset.mapKey;
    if (!k) continue;
    mappings[k] = sel.value ? Number(sel.value) : null;
  }
  try {
    await apiFetch(`/api/agent/own-api/lamix-connections/${Number(id)}/map-ranges`, {
      method: 'POST',
      body: JSON.stringify({ mappings })
    });
    closeModal();
    toast('Lamix range mappings saved.', 'success');
    await pgOwnApi('lamix');
  } catch (err) {
    toast(err.message || 'Failed to save mappings', 'error');
  }
};

  const map = {
    'dashboard': () => pgDashboard(),
    'sms-ranges': () => pgSmsRanges({ workspace: 'main' }),
    'sms-overview': () => pgSmsRanges({ workspace: 'main' }),
    'sms-ratecard': () => pgSmsRanges({ workspace: 'main' }),
    'client-rate-set': () => pgClientRateSet({ workspace: 'main' }),
    'my-sms-numbers': () => pgMySmsNumbers({ workspace: 'main' }),
    'blocked-numbers': () => pgMySmsNumbers({ workspace: 'main' }),
    'assign-to-client': () => pgMySmsNumbers({ workspace: 'main' }),
    'transfer-history': pgAgentTransferHistory,
    'allocation-history': () => pgAgentAllocationHistory(true),
    'client-requests': () => pgClientRequests('alloc', { workspace: 'main' }),
    'news-clients': pgNewsClients, 'notifications': pgNewsClients,
    'live-chat': () => { if (window.HumexLiveChat) window.HumexLiveChat.renderPage('page-content'); },
    'live-access': () => { if (window.zyRenderLiveAccessPage) window.zyRenderLiveAccessPage({ role: 'agent' }); },
    'app-links': () => pgAppLinks(),
    'method-vault': () => pgMethodVault(),
    'own-api': () => pgOwnApi('numbers'),
    'my-clients': pgMyClients,
    'top-leaderboard': () => pgTopLeaderboard(),
    'bulk-add': () => pgBulkAdd({ workspace: 'main' }),
    'audit-logs': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'audit'); },
    'profile': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'details'); },
    'my-profile': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'details'); },
    'profile-security': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'security'); },
    '2fa': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', '2fa'); },
    'detailed-sms': () => pgDetailedSms(null),
    'cdr2': pgAgentWnCdr,
    'summary-sms': () => pgDetailedSms('date'),
    'client-sms-stats': () => pgDetailedSms('client'),
    'sms-range-stats': () => pgDetailedSms('range'),
    'sms-number-stats': () => pgDetailedSms('number'),
    'credit-notes': () => pgCreditNotes({ workspace: 'main' }),
    'payment-requests': pgPaymentRequests, 'my-earnings': pgPaymentRequests, 'bank-accounts': pgBankAccounts,
    'client-payment-requests': () => pgClientPaymentRequests('pending', { workspace: 'main' }),
    'client-payment-tracker': () => pgClientPaymentTracker(),
    'subscriptions': () => pgSubscriptions('cards'),
    'usd-statements': () => pgCreditNotes({ workspace: 'main' }),
    'eur-statements': () => pgCreditNotes({ workspace: 'main' }),
    'gbp-statements': () => pgCreditNotes({ workspace: 'main' }),
    'wn-workspace-enter': () => { if (window.ZyWorkspace) window.ZyWorkspace.set('whitenoise', 'wn-dashboard'); },
    'ws-switch-main': () => { if (window.ZyWorkspace) window.ZyWorkspace.set('main', 'dashboard'); },
    'wn-dashboard': pgAgentWnDashboard,
    'wn-cdr': pgAgentWnCdr,
    'wn-ranges': pgAgentWnRanges,
    'wn-numbers': pgAgentWnNumbers,
    'wn-bulk-add': pgAgentWnBulkAdd,
    'wn-client-rate-set': pgAgentWnClientRateSet,
    'wn-client-requests': pgAgentWnClientRequests,
    'wn-payments': pgAgentWnPayments,
    'wn-client-payments': pgAgentWnClientPayments,
    'wn-client-tracker': pgAgentWnClientTracker,
    'wn-credit-notes': pgAgentWnCreditNotes,
    'wn-portal': pgAgentWnPortal
  };
  const prev = loadPage;
  loadPage = function (page) {
    if (page === 'wn-workspace-enter') {
      if (window.ZyWorkspace) window.ZyWorkspace.set('whitenoise', 'wn-dashboard');
      return;
    }
    if (page === 'ws-switch-main') {
      if (window.ZyWorkspace) window.ZyWorkspace.set('main', 'dashboard');
      return;
    }
    if (window._zyAuthMeLoaded && (
      ((page === 'cdr2' || page.startsWith('wn-')) && !window.ZY_WHITENOISE_ACCESS) ||
      (page === 'app-links' && !window.ZY_APP_LINKS_ACCESS) ||
      (page === 'method-vault' && !window.ZY_METHOD_VAULT_ACCESS) ||
      (page === 'own-api' && !window.ZY_OWN_API_ACCESS) ||
      (page === 'live-access' && !window.ZY_LIVE_ACCESS_ENABLED)
    )) {
      if (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise()) {
        window.ZyWorkspace.set('main', 'dashboard');
        return;
      }
      page = 'dashboard';
    }
    if (page !== 'live-chat' && window.HumexLiveChat) window.HumexLiveChat.unmount();
    if (page !== 'client-payment-tracker' && window.zyCptStopLiveTimer) window.zyCptStopLiveTimer();
    if (map[page]) {
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      document.getElementById('nav-' + page)?.classList.add('active');
      const bc = document.getElementById('breadcrumb');
      if (bc && typeof ZY_LABELS !== 'undefined') bc.textContent = ZY_LABELS[page] || bc.textContent || page;
      if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive((typeof AGENT_ROUTE_PARENT !== 'undefined' && AGENT_ROUTE_PARENT[page]) || page);
      if (window.zyCloseSidebar) window.zyCloseSidebar();
      window.scrollTo({ top: 0 });
      try { sessionStorage.setItem('agent_current_page', page); } catch (e) {}
      map[page]();
      return;
    }
    prev(page);
    if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive((typeof AGENT_ROUTE_PARENT !== 'undefined' && AGENT_ROUTE_PARENT[page]) || page);
    if (window.zyCloseSidebar) window.zyCloseSidebar();
  };
})();

