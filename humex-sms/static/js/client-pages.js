/* ═══════════════════════════════════════════════════════════════
   HUMEX SMS — CLIENT pages. Requires shared-ui-kit.js
   ═══════════════════════════════════════════════════════════════ */

let ZY_RANGES = [], ZY_NUMROWS = [];

/* ═══ 1. SMS RANGES & RATECARD MASTER CATALOG ═════════════════════════ */
let ZY_CLIENT_RANGE_LIST = [];

async function pgSmsRanges(opts) {
  const isSubAgent = Boolean(window.ZY_IS_SUB_AGENT || (window.CLIENT_USER && window.CLIENT_USER.is_sub_agent));
  const ws = isSubAgent ? 'main' : ((opts && opts.workspace === 'whitenoise') ? 'whitenoise' : 'main');
  const isWnWs = ws === 'whitenoise';
  window._zyClRangesWorkspace = ws;
  window._zyClRangesReloadFn = () => pgSmsRanges({ workspace: ws });
  const c = document.getElementById('page-content');
  zyCrumb(isSubAgent ? ['Rates', 'Ranges Rate Card'] : (isWnWs ? ['Whitenoise', 'Ranges Add'] : ['SMS Module', 'Ranges Add']));
  c.innerHTML = `
    <div class="page-header zy-cl-ranges-zoom-head" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>
        <div class="page-title" style="font-size:19px;font-weight:800;">
          <i class="fas ${isSubAgent ? 'fa-tags' : (isWnWs ? 'fa-tower-cell' : 'fa-table-list')}" style="color:${isSubAgent ? '#0284c7' : (isWnWs ? '#0d9488' : '#0ea5e9')};margin-right:6px;"></i> ${isSubAgent ? 'Ranges Rate Card (Read-Only)' : (isWnWs ? 'Ranges Add (PKR · Fixed Rs. 2)' : 'Ranges Add (PKR)')}
        </div>
        <div id="cl-ranges-sub" class="page-subtitle" style="font-size:12.5px;font-weight:600;">
          ${isSubAgent
            ? 'Click any range to inspect its assigned PKR rate and your share %. View-only — no adding, editing, or holds.'
            : (isWnWs
              ? 'Monthly {W} Whitenoise ranges in PKR — fixed client payout &amp; allocation limits.'
              : 'Agent-approved Weekly (API) PKR ranges — transparent per-range allocation mode &amp; limits.')}
        </div>
      </div>
    </div>
    <div class="apx-card zy-theme-card zy-cl-ranges-zoom zy-cl-ranges-compact" style="border-radius:10px;overflow:hidden;">
      <div class="apx-card-body" id="cl-ranges-table-host" style="padding:0;"><div class="zy-loading" style="padding:20px;">Loading termination ranges…</div></div>
    </div>`;

  try {
    const [rateCardRes, myNumsRes, policy] = await Promise.all([
      apiFetch(`/api/client/rate-card?workspace=${ws}`).catch(() => ({ ranges: [] })),
      apiFetch(CLIENT_ID ? `/api/numbers?client_id=${encodeURIComponent(CLIENT_ID)}&workspace=${ws}&limit=1` : `/api/numbers?workspace=${ws}&limit=1`).catch(() => ({ total: 0, data: [] })),
      typeof zyFetchAllocPolicy === 'function' ? zyFetchAllocPolicy() : Promise.resolve({ mode: 'request' })
    ]);

    const list = (Array.isArray(rateCardRes?.ranges) ? rateCardRes.ranges : [])
      .slice().sort((a, b) => String(a.range_name || a.name || a.country || '').localeCompare(String(b.range_name || b.name || b.country || ''), undefined, { sensitivity: 'base' }));
    const fx = Number(rateCardRes?.usd_to_pkr_rate || window._zyClientFx || 280);
    window._zyClientFx = fx;

    ZY_CLIENT_RANGE_LIST = list;
    window._zyClPolicy = policy || { mode: 'request' };
    const isSelfAlloc = window._zyClPolicy.mode === 'self_allocate';
    const subEl = document.getElementById('cl-ranges-sub');
    if (subEl && rateCardRes?.auto_first25_request_mode) {
      subEl.textContent = isWnWs
        ? 'Monthly {W} Whitenoise ranges in PKR. First 20 numbers per range auto Self-Allocate; beyond 20 uses Request.'
        : 'Agent-approved Weekly (API) PKR ranges. First 20 numbers per range auto Self-Allocate; beyond 20 uses Request.';
    }

    const host = document.getElementById('cl-ranges-table-host');
    if (!host) return;
    if (!list.length) {
      host.innerHTML = typeof zyEmptyState === 'function'
        ? (isWnWs
          ? zyEmptyState('fa-tower-cell', 'No Whitenoise Ranges Available Yet', 'No Monthly (30/5) {W} Whitenoise ranges are published right now. All Whitenoise ranges carry a fixed 2.00 PKR / SMS client rate.')
          : zyEmptyState('fa-layer-group', 'No Published PKR Ranges Yet', 'Your Agent has not set PKR client rates for any range yet. Once your Agent publishes a range rate, it will appear here.'))
        : `<div style="padding:36px 20px;text-align:center;color:#64748b;">No ranges published right now.</div>`;
      return;
    }

    const naHtml = `<span class="zy-na">N/A</span>`;
    let hasAnyWeekly = false;
    let hasAnyMonthly = false;

    const fmtPkrRate = (val) => {
      if (typeof zyFmtMoney === 'function') return zyFmtMoney(val, 6);
      const n = Number(val);
      if (!Number.isFinite(n) || n === 0) return '0';
      return n.toFixed(6).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
    };

    // Strict Read-Only Ranges Rate Card for Sub-Clients (zero Add/Return/Edit/Hold, real PKR profit per SMS, zero Agent cost/keep %)
    if (isSubAgent) {
      if (subEl) subEl.textContent = 'View-only assigned PKR rates showing Client Rate and your real Profit per SMS (PKR).';
      const saList = list.filter(r => !r.is_whitenoise);
      ZY_CLIENT_RANGE_LIST = saList;
      if (!saList.length) {
        host.innerHTML = `<div style="padding:36px 20px;text-align:center;color:#64748b;">No published ranges right now.</div>`;
        return;
      }
      window.zyOpenSubAgentRateModal = function(idx) {
        const r = ZY_CLIENT_RANGE_LIST[idx];
        if (!r) return;
        const rn = r.range_name || r.name || r.country || 'Range';
        const cRate = Number(r.client_rate_pkr ?? r.rate ?? r.payout ?? 0);
        const myRate = Number(r.my_rate_pkr ?? r.sub_agent_profit_pkr ?? 0);
        zyModal(`Rate Card — ${zyEsc(rn)}`, `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
            <div style="padding:14px;border-radius:10px;background:#f8fafc;border:1.5px solid #cbd5e1;">
              <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;">Client Rate (PKR / SMS)</div>
              <div style="font-size:21px;font-weight:800;color:#0f172a;margin-top:4px;">Rs. ${fmtPkrRate(cRate)}</div>
            </div>
            <div style="padding:14px;border-radius:10px;background:#ecfdf5;border:1.5px solid #6ee7b7;">
              <div style="font-size:11px;font-weight:700;color:#047857;text-transform:uppercase;letter-spacing:.4px;">My Profit Rate (PKR / SMS)</div>
              <div style="font-size:21px;font-weight:800;color:#059669;margin-top:4px;">Rs. ${fmtPkrRate(myRate)}</div>
            </div>
          </div>
          <div style="font-size:12.5px;color:#334155;line-height:1.75;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;">
            <div><strong>Range:</strong> ${zyEsc(rn)}</div>
            <div><strong>Country:</strong> ${zyEsc(r.country || '—')}</div>
            <div><strong>Prefix:</strong> <span class="monospace">${zyEsc(r.prefix || '—')}</span></div>
            <div><strong>Payterm:</strong> Weekly (7/3)</div>
            <div><strong>CLI List:</strong> ${zyEsc(r.cli_list || 'All CLIs')}</div>
            ${r.max_sms_day ? `<div><strong>Max SMS / Day:</strong> ${Number(r.max_sms_day).toLocaleString()}</div>` : ''}
            ${r.memo ? `<div><strong>Note:</strong> ${zyEsc(r.memo)}</div>` : ''}
          </div>
          <div style="font-size:11.5px;color:#64748b;margin-top:10px;">
            <i class="fas fa-lock"></i> Read-only rate card. Contact your Agent for any rate or range updates.
          </div>
        `, `<button type="button" class="zy-btn-blue" onclick="closeModal()">Close</button>`);
      };

      const saRows = saList.map((r, i) => {
        const rn = r.range_name || r.name || r.country || '—';
        const cRate = Number(r.client_rate_pkr ?? r.rate ?? r.payout ?? 0);
        const myRate = Number(r.my_rate_pkr ?? r.sub_agent_profit_pkr ?? 0);
        const countryTxt = r.country || '—';
        const prefixTxt = r.prefix || '—';
        return [
          { v: rn, h: `<span class="zy-cl-rc-rname" style="color:#0284c7;cursor:pointer;font-weight:700;" onclick="zyOpenSubAgentRateModal(${i})">${zyEsc(rn)}</span>` },
          { v: countryTxt, h: `<span>${zyEsc(countryTxt)}</span>` },
          { v: prefixTxt, h: `<span class="monospace">${zyEsc(prefixTxt)}</span>` },
          { v: cRate, h: `<span class="zy-cl-rate-plain" style="font-weight:700;color:#0f172a;">Rs. ${fmtPkrRate(cRate)}</span>` },
          { v: myRate, h: `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:6px;background:${myRate > 0 ? '#ecfdf5' : '#f1f5f9'};border:1px solid ${myRate > 0 ? '#6ee7b7' : '#cbd5e1'};font-weight:800;color:${myRate > 0 ? '#059669' : '#64748b'};">Rs. ${fmtPkrRate(myRate)}</span>` },
          { v: 'View', h: `<button type="button" class="btn btn-outline btn-xs" style="border-color:#0284c7;color:#0284c7;font-weight:700;" onclick="zyOpenSubAgentRateModal(${i})"><i class="fas fa-eye"></i> Details</button>` }
        ];
      });
      host.innerHTML = zyDT2('dt-cl-ranges-ro', {
        cols: ['Range', 'Country', 'Prefix', 'Client Rate (PKR)', 'My Profit (PKR / SMS)', 'Rate Card'],
        sortKeys: ['range', 'country', 'prefix', 'rate', 'my_rate', null],
        perPage: 50,
        showSearch: true,
        searchPlaceholder: 'Search range name...',
        rows: saRows
      });
      zy2Render('dt-cl-ranges-ro');
      return;
    }

    const rows = list.map((r, i) => {
      const rName = r.range_name || r.name || r.country || '—';
      const rId = r.range_id || r.id || null;
      const ptsPkr = r.payterms_pkr || {};
      const ptInfo = typeof zyResolveRangeActivePayterms === 'function'
        ? zyResolveRangeActivePayterms(r)
        : { active: [r.payterm || 'Weekly'], primary: r.payterm || 'Weekly', isWn: Boolean(r.is_whitenoise) };
      const clientRatePkr = Number(r.client_rate_pkr ?? r.rate ?? r.payout ?? 0);
      const hasWeekly = ptInfo.active.includes('Weekly') && (ptsPkr['Weekly'] != null || ptsPkr['7/3'] != null || clientRatePkr > 0);
      const hasMonthly = ptInfo.active.includes('Monthly') && (ptsPkr['Monthly'] != null || ptsPkr['30/5'] != null || clientRatePkr > 0);
      if (hasWeekly) hasAnyWeekly = true;
      if (hasMonthly) hasAnyMonthly = true;
      const weeklyRatePkr = hasWeekly ? Number(ptsPkr['Weekly'] ?? ptsPkr['7/3'] ?? clientRatePkr) : null;
      const monthlyRatePkr = hasMonthly ? Number(ptsPkr['Monthly'] ?? ptsPkr['30/5'] ?? clientRatePkr) : null;

      const heldCount = Number(r.held_count || 0);
      const adminAssignedCount = Number(r.admin_assigned_count || 0);
      const totalHeldCount = Number(r.total_held_count != null ? r.total_held_count : (heldCount + adminAssignedCount));
      const isAdminReturnOnly = Boolean(r.admin_return_only || r.block_reason === 'admin_assigned_only');
      const roomCount = Math.max(0, Number(r.available || 0));
      const batchSize = Math.max(1, Number(r.batch_size || (Array.isArray(r.allowed_quantities) ? r.allowed_quantities[0] : 20) || 20));
      const dailyAddsLimit = Math.max(1, Number(r.daily_adds_limit || r.daily_request_limit || 1));
      const todayAddsUsed = Number(r.today_adds_used || 0);
      const dailyLimitNums = Math.max(batchSize, Number(r.daily_numbers_limit || (batchSize * dailyAddsLimit)));
      const maxHoldNums = Math.max(batchSize, Number(r.max_hold_limit || 20));
      const todayNums = Number(r.today_numbers || 0);
      const maxReqNow = isAdminReturnOnly ? 0 : (r.max_requestable_now != null ? Number(r.max_requestable_now) : Math.max(0, Math.min(batchSize, dailyLimitNums - todayNums, maxHoldNums - heldCount)));
      const hasPendingReq = Boolean(r.has_pending_request || Number(r.pending_request_count || 0) > 0 || r.block_reason === 'pending_request');
      const reqBlocked = isAdminReturnOnly || r.can_request_now === false || r.requested_today === true || r.can_request_today === false || maxReqNow <= 0 || hasPendingReq;
      const blockReason = r.block_reason || (isAdminReturnOnly ? 'admin_assigned_only' : (hasPendingReq ? 'pending_request' : (r.requested_today ? 'daily_limit' : '')));

      let lockShort = 'Limit';
      let lockTip = `Daily limit reached (${todayAddsUsed}/${dailyAddsLimit} additions today). Resets at 00:00 UTC (05:00 AM PKT).`;
      if (isAdminReturnOnly) {
        lockShort = 'Return Only';
        lockTip = `These ${totalHeldCount} number(s) were assigned directly by Admin/Agent. Only date-wise Return is available.`;
      } else if (blockReason === 'hold_limit') {
        lockShort = 'Hold Full';
        lockTip = `Maximum ${maxHoldNums} active numbers held in this range (${heldCount}/${maxHoldNums}). Return numbers to add more.`;
      } else if (blockReason === 'daily_limit') {
        lockShort = 'Daily Full';
        lockTip = `Daily limit reached (${todayAddsUsed}/${dailyAddsLimit} adds · ${todayNums}/${dailyLimitNums} nums today). Resets at 00:00 UTC.`;
      } else if (blockReason === 'pending_request') {
        lockShort = 'Pending';
        lockTip = 'You already have a pending request on this range. Please wait for your Agent to review it.';
      }

      const isWn = ptInfo.isWn;
      const rowSelfAlloc = (r.allocation_mode === 'self_allocate' || r.allocation_mode === 'request')
        ? (r.allocation_mode === 'self_allocate')
        : isSelfAlloc;

      let actionBtnHtml = '';
      if (isAdminReturnOnly) {
        actionBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" disabled title="${zyEsc(lockTip)}">Admin</button>`;
      } else if (rowSelfAlloc) {
        if (reqBlocked && (blockReason === 'hold_limit' || blockReason === 'daily_limit' || blockReason === 'pending_request')) {
          actionBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" disabled title="${zyEsc(lockTip)}"><i class="fas fa-lock"></i> ${zyEsc(lockShort)}</button>`;
        } else if (roomCount <= 0) {
          actionBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" onclick="toast('Not available this range.', 'warning')" title="Not available this range — no free numbers in pool right now.">Not available this range</button>`;
        } else {
          actionBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn zy-btn-alloc-solid" onclick="zyOpenSelfAllocateModal('${zyEsc(rName)}', ${rId || 'null'}, window._zyClPolicy, window._zyClRangesReloadFn || pgSmsRanges, ZY_CLIENT_RANGE_LIST[${i}])" title="Self-Allocate Numbers (${roomCount.toLocaleString()} free)"><i class="fas fa-bolt"></i> Self-Alloc</button>`;
        }
      } else if (reqBlocked) {
        const isPend = blockReason === 'pending_request';
        actionBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn ${isPend ? 'is-pend' : 'is-muted'}" disabled title="${zyEsc(lockTip)}"><i class="fas ${isPend ? 'fa-clock' : 'fa-lock'}"></i> ${zyEsc(lockShort)}</button>`;
      } else if (roomCount <= 0) {
        actionBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-muted" onclick="toast('Not available this range.', 'warning')" title="Not available this range — no free numbers in pool right now.">Not available this range</button>`;
      } else {
        actionBtnHtml = `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn is-req" onclick="zyOpenClientRateCardRequestModal(${i})" title="Request Numbers (up to ${maxReqNow} now)">Request</button>`;
      }

      const hideWnReturnBtn = isWnWs || isWn;
      const returnTip = adminAssignedCount > 0
        ? `Return numbers from ${rName} by date (${heldCount} self-allocated, ${adminAssignedCount} admin-added)`
        : `Return numbers from ${rName} by date (${totalHeldCount} held)`;
      const returnBtnHtml = hideWnReturnBtn
        ? ''
        : (totalHeldCount > 0
            ? `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn zy-btn-return-solid" onclick="zyOpenRangeReturnModal(${rId || 'null'}, '${zyEsc(rName)}', window._zyClRangesReloadFn || pgSmsRanges)" title="${zyEsc(returnTip)}"><i class="fas fa-rotate-left"></i> Return</button>`
            : `<button type="button" class="apx-btn apx-btn-small zy-cl-act-btn zy-btn-return-solid is-disabled" disabled title="No numbers held in this range to return"><i class="fas fa-rotate-left"></i> Return</button>`);

      // Plain bold black rate cell (no box, no "Weekly (7/3)", no "/ SMS")
      const rateLines = [];
      if (weeklyRatePkr !== null) {
        rateLines.push(`<span class="zy-cl-rate-plain">${fmtPkrRate(weeklyRatePkr)} PKR</span>`);
      }
      if (monthlyRatePkr !== null) {
        rateLines.push(`<span class="zy-cl-rate-plain">${fmtPkrRate(monthlyRatePkr)} PKR</span>${weeklyRatePkr !== null ? '<span class="zy-cl-rate-sub">30/5</span>' : ''}`);
      }
      const paytermCellHtml = rateLines.length
        ? `<div class="zy-cl-rate-stack">${rateLines.join('')}</div>`
        : naHtml;
      const rateSortVal = Number(weeklyRatePkr ?? monthlyRatePkr ?? 0);

      // 2 Clean Separate Columns: Qty · Free (Hold hidden for Clients)
      const qtyVal = isAdminReturnOnly ? totalHeldCount : heldCount;
      const freeVal = isAdminReturnOnly ? 0 : roomCount;
      const qtyTip = isAdminReturnOnly
        ? `Qty: ${totalHeldCount} Admin-assigned number(s) held (Return Only)`
        : `Qty: ${heldCount} active number(s)${adminAssignedCount > 0 ? ` (+${adminAssignedCount} Admin-assigned)` : ''}`;
      const freeTip = `Free Pool Stock: ${freeVal.toLocaleString()} numbers available`;
      const qtyCellHtml = `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-qty" title="${zyEsc(qtyTip)}">${qtyVal}</span></div>`;
      const freeCellHtml = `<div class="zy-cl-stat-cell"><span class="zy-cl-stat-pill is-free-col ${freeVal > 0 ? 'is-free' : 'is-empty'}" title="${zyEsc(freeTip)}">${freeVal.toLocaleString()}</span></div>`;

      return [
        { v: rName, h: `<span class="zy-cl-rc-rname">${zyEsc(rName)}</span>` },
        { v: rateSortVal, h: paytermCellHtml },
        { v: qtyVal, h: qtyCellHtml },
        { v: freeVal, h: freeCellHtml },
        { v: '', h: `<div class="zy-cl-act-row">
          ${actionBtnHtml}
          ${returnBtnHtml}
        </div>` }
      ];
    });

    const payColHeader = (hasAnyMonthly && !hasAnyWeekly) ? '30/5' : '7/3';
    host.innerHTML = zyDT2('dt-cl-ranges', {
      cols: ['Range', payColHeader, 'Qty', 'Free', 'Action'],
      sortKeys: ['range', 'rate', 'qty', 'free', null],
      perPage: 50,
      showSearch: true,
      searchPlaceholder: 'Search range name...',
      rows
    });
    zy2Render('dt-cl-ranges');
  } catch (err) {
    console.error('Failed to load client ranges:', err);
    const host = document.getElementById('cl-ranges-table-host');
    if (host) host.innerHTML = `<div class="text-danger" style="padding:20px;text-align:center;">Failed to load Ranges Rate Card: ${zyEsc(err.message || 'Network error')}</div>`;
  }
}

window.zyOpenClientRateCardRequestModal = function(i) {
  const r = ZY_CLIENT_RANGE_LIST[i];
  if (!r) return;
  const rName = r.range_name || r.name || r.country || 'Range';
  const rId = r.range_id || r.id;
  if (r.allocation_mode === 'self_allocate' && typeof window.zyOpenSelfAllocateModal === 'function') {
    return window.zyOpenSelfAllocateModal(rName, rId, window._zyClPolicy, window._zyClRangesReloadFn || pgSmsRanges, r);
  }
  const poolFree = r.available != null || r.owner_free_count != null || r.free_count != null
    ? Math.max(0, Number(r.available ?? r.owner_free_count ?? r.free_count ?? 0))
    : null;
  if (poolFree !== null && poolFree <= 0) {
    toast('Not available this range.', 'warning');
    return;
  }
  const clientRatePkr = Number(r.client_rate_pkr ?? r.rate ?? r.payout ?? 0);
  const batchSize = Math.max(1, Number(r.batch_size || (Array.isArray(r.allowed_quantities) ? r.allowed_quantities[0] : 20) || 20));
  const dailyAddsLimit = Math.max(1, Number(r.daily_adds_limit || r.daily_request_limit || 1));
  const todayAddsUsed = Number(r.today_adds_used || 0);
  const dailyLimitNums = Math.max(batchSize, Number(r.daily_numbers_limit || (batchSize * dailyAddsLimit)));
  const maxHoldNums = Math.max(batchSize, Number(r.max_hold_limit || 20));
  const heldCount = Number(r.held_count || 0);
  const todayNums = Number(r.today_numbers || 0);
  const maxReqNow = r.max_requestable_now != null ? Number(r.max_requestable_now) : Math.max(0, Math.min(batchSize, dailyLimitNums - todayNums, maxHoldNums - heldCount));

  if (r.has_pending_request || r.block_reason === 'pending_request') {
    toast(`You already have a pending request for "${rName}". Please wait for your Agent to review it first.`, 'warning');
    return;
  }
  if (r.can_request_now === false || maxReqNow <= 0) {
    if (r.block_reason === 'hold_limit') {
      toast(`Holding limit reached for "${rName}" (${heldCount}/${maxHoldNums}). Return previous-day numbers first to request more.`, 'error');
    } else {
      toast(`Daily limit reached for "${rName}" (${todayAddsUsed}/${dailyAddsLimit} additions · ${todayNums}/${dailyLimitNums} numbers today). Resets at 00:00 UTC (05:00 AM PKT).`, 'error');
    }
    return;
  }

  const selectableQtys = [Math.min(batchSize, maxReqNow)];
  const defaultQty = selectableQtys[0];

  const ptInfo = typeof zyResolveRangeActivePayterms === 'function'
    ? zyResolveRangeActivePayterms(r)
    : { active: [r.is_whitenoise ? 'Monthly' : 'Weekly'], primary: r.is_whitenoise ? 'Monthly' : 'Weekly', isWn: Boolean(r.is_whitenoise), labels: { Weekly: 'Weekly (7/3) — 3 Day Hold', Monthly: 'Monthly (30/5) {W} — 5 Day Hold' } };
  const isLockedPt = ptInfo.active.length === 1;
  const ptOptionsHtml = ptInfo.active.map(pt =>
    `<option value="${zyEsc(pt)}" ${pt === ptInfo.primary ? 'selected' : ''}>${zyEsc((ptInfo.labels && ptInfo.labels[pt]) || pt)}${isLockedPt ? ' (Locked)' : ''}</option>`
  ).join('');

  const qtyButtonsHtml = selectableQtys.map((q, idx) => `
    <button type="button" class="zy-qty-card ${idx === 0 ? 'active' : ''}" data-qty="${Number(q)}" onclick="zySelectReqQty(this, ${Number(q)})">
      <span class="zy-qty-num">${Number(q)}</span>
      <span class="zy-qty-lbl">Numbers Batch</span>
    </button>`).join('');

  zyModal(`Request Numbers: ${zyEsc(rName)}`, `
    <div id="cl-rc-err" class="zy-modal-alert is-error" style="display:none;"></div>
    <div class="zy-modal-summary-card" style="background:var(--sp-bg-subtle);border:1px solid var(--sp-border);border-radius:10px;padding:12px 14px;margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div>
          <div style="font-weight:800;color:var(--sp-text-primary);font-size:14.5px;">${zyEsc(rName)}</div>
          <div style="font-size:11.5px;color:var(--sp-text-muted);margin-top:2px;">Batch Size: <b>${batchSize}</b> · Max Hold: <b>${maxHoldNums}</b></div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:11px;color:var(--sp-text-muted);font-weight:700;text-transform:uppercase;">Client Rate</div>
          <div class="zy-cl-rc-rate" style="font-size:15px;">Rs. ${zyFmtMoney(clientRatePkr, 4)} / SMS</div>
        </div>
      </div>
      <div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--sp-border-subtle);font-size:11.5px;color:var(--sp-text-secondary);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
        <span>Available Pool: <b style="color:${Number(r.available || 0) > 0 ? '#10b981' : '#ef4444'};">${Number(r.available || 0).toLocaleString()}</b></span>
        <span>Held: <b>${heldCount}/${maxHoldNums}</b></span>
        <span>Daily Adds: <b>${todayAddsUsed}/${dailyAddsLimit}</b></span>
        <span>Today Nums: <b>${todayNums}/${dailyLimitNums}</b></span>
      </div>
    </div>

    <div style="margin-bottom:14px;">
      <label style="display:block;font-size:12px;font-weight:700;color:var(--sp-text-secondary);margin-bottom:8px;">Allowed Number Batch (Max ${maxReqNow} now) *</label>
      <input type="hidden" id="cl-rc-qty" value="${Number(defaultQty)}">
      <div class="zy-qty-grid">${qtyButtonsHtml}</div>
    </div>

    <div style="margin-bottom:12px;">
      <label style="display:block;font-size:12px;font-weight:700;color:var(--sp-text-secondary);margin-bottom:6px;">Payment Term</label>
      <select id="cl-rc-payterm" class="zy-select-pill" ${isLockedPt ? 'disabled' : ''}>${ptOptionsHtml}</select>
      ${isLockedPt ? `<div style="font-size:11px;color:var(--sp-primary);font-weight:600;margin-top:4px;">Only <b>${zyEsc(ptInfo.primary)}</b> is active on this range.</div>` : ''}
    </div>

    <div style="margin-bottom:6px;">
      <label style="display:block;font-size:12px;font-weight:700;color:var(--sp-text-secondary);margin-bottom:6px;">Notes for Agent (Optional)</label>
      <input type="text" id="cl-rc-notes" class="zy-select-pill" placeholder="e.g. WhatsApp / OTP traffic batch">
    </div>
  `, `
    <div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;width:100%;">
      <button type="button" class="zy-btn-pill-cancel" onclick="closeModal()">Cancel</button>
      <button type="button" class="zy-btn-pill-submit" id="zy-cl-rc-submit" onclick="zySubmitClientRateCardRequest(${Number(rId)}, '${zyEsc(rName)}')">
        <i class="fas fa-paper-plane"></i> Submit Request
      </button>
    </div>
  `);
};

window.zySelectReqQty = function(btn, qty) {
  const inp = document.getElementById('cl-rc-qty');
  if (inp) inp.value = String(qty);
  document.querySelectorAll('.zy-qty-card').forEach(el => el.classList.remove('active'));
  if (btn) btn.classList.add('active');
};

window.zySubmitClientRateCardRequest = async function(rangeId, rangeName) {
  const qty = parseInt(document.getElementById('cl-rc-qty')?.value || '0', 10);
  const payterm = document.getElementById('cl-rc-payterm')?.value || 'Weekly';
  const notes = (document.getElementById('cl-rc-notes')?.value || '').trim();
  const btn = document.getElementById('zy-cl-rc-submit');
  if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('cl-rc-err', '');
  if (!qty || qty <= 0) {
    if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('cl-rc-err', 'Please select an allowed number batch before submitting.');
    else toast('Please select an allowed number quantity (up to 20/day)', 'error');
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
  try {
    const token = typeof getAuthToken === 'function' ? getAuthToken() : '';
    const response = await fetch('/api/numbers/request', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}`, 'X-Session-Token': token } : {})
      },
      body: JSON.stringify({
        range_id: Number(rangeId) || rangeId,
        range_name: rangeName,
        quantity: qty,
        payterm,
        notes,
        urgency: 'normal'
      })
    });
    const rawText = await response.text();
    let res = null;
    try { res = JSON.parse(rawText); } catch (_) {}
    if (!response.ok || !res || res.error) {
      const cleanMsg = typeof window.zyHumanizeError === 'function'
        ? window.zyHumanizeError((res && (res.error || res.message)) || rawText, response.status)
        : ((res && res.error) || 'Unable to submit your request right now.');
      throw new Error(cleanMsg);
    }
    closeModal();
    toast(`Requested ${qty} numbers in "${rangeName}" (${payterm}) at Rs. ${zyFmtMoney(Number(res.request?.client_rate_pkr || 0), 4)} PKR`, 'success');
    if (typeof window._zyClRangesReloadFn === 'function') window._zyClRangesReloadFn();
    else pgSmsRanges();
  } catch (err) {
    const cleanMsg = typeof window.zyHumanizeError === 'function'
      ? window.zyHumanizeError(err.message || err)
      : (err.message || 'Unable to submit your request.');
    if (typeof window.zySetModalAlert === 'function') window.zySetModalAlert('cl-rc-err', cleanMsg);
    else toast(cleanMsg, 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Submit Request'; }
  }
};

/* 3-Column Range Specification Modal matching Owner & Agent (100% PKR) */
function zyViewClientRange(i) {
  const r = ZY_CLIENT_RANGE_LIST[i] || {};
  const rName = r.name || r.range_name || r.country || 'Details';
  const rId = r.range_id || r.id || null;
  const clientRatePkr = Number(r.client_rate_pkr ?? r.rate ?? r.payout ?? 0);
  const ptsPkr = r.payterms_pkr || {};
  const ptInfo = typeof zyResolveRangeActivePayterms === 'function'
    ? zyResolveRangeActivePayterms(r)
    : { active: [r.payterm || 'Weekly'], primary: r.payterm || 'Weekly', isWn: Boolean(r.is_whitenoise) };
  const hasWeekly = ptInfo.active.includes('Weekly') && (ptsPkr['Weekly'] != null || ptsPkr['7/3'] != null || clientRatePkr > 0);
  const hasMonthly = ptInfo.active.includes('Monthly') && (ptsPkr['Monthly'] != null || ptsPkr['30/5'] != null || clientRatePkr > 0);
  const weeklyVal = hasWeekly ? Number(ptsPkr['Weekly'] ?? ptsPkr['7/3'] ?? clientRatePkr) : null;
  const monthlyVal = hasMonthly ? Number(ptsPkr['Monthly'] ?? ptsPkr['30/5'] ?? clientRatePkr) : null;

  const heldCount = Number(r.held_count || 0);
  const adminAssignedCount = Number(r.admin_assigned_count || 0);
  const totalHeldCount = Number(r.total_held_count != null ? r.total_held_count : (heldCount + adminAssignedCount));
  const isAdminReturnOnly = Boolean(r.admin_return_only || r.block_reason === 'admin_assigned_only');
  const batchSize = Math.max(1, Number(r.batch_size || 20));
  const dailyAddsLimit = Math.max(1, Number(r.daily_adds_limit || r.daily_request_limit || 1));
  const todayAddsUsed = Number(r.today_adds_used || 0);
  const dailyLimitNums = Math.max(batchSize, Number(r.daily_numbers_limit || (batchSize * dailyAddsLimit)));
  const maxHoldNums = Math.max(batchSize, Number(r.max_hold_limit || 20));
  const todayNums = Number(r.today_numbers || 0);
  const reqBlocked = isAdminReturnOnly || r.can_request_now === false || r.requested_today === true || r.can_request_today === false;
  const roomCount = Math.max(0, Number(r.available || 0));
  const rowSelfAlloc = (r.allocation_mode === 'self_allocate' || r.allocation_mode === 'request')
    ? (r.allocation_mode === 'self_allocate')
    : Boolean(window._zyClPolicy && window._zyClPolicy.mode === 'self_allocate');
  const naCell = `<span class="zy-na">N/A</span>`;

  zyModal(`Range Specification: ${zyEsc(rName)}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:12px;margin-bottom:12px;">
      <!-- Col 1: General Info -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-tower-broadcast" style="color:#0284c7;margin-right:4px;"></i> General Info
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span style="color:#64748b;">Range Name:</span> <b class="${ptInfo.isWn ? 'zy-wn-range-name' : ''}">${zyEsc(rName)}</b> ${ptInfo.isWn ? '<span class="zy-wn-route-tag">{W} Monthly Route</span>' : ''}</div>
          <div><span style="color:#64748b;">Currency:</span> <b style="color:#059669;">PKR</b></div>
          <div><span style="color:#64748b;">Active Payterm:</span> <b class="badge badge-purple" style="font-size:10.5px;">${ptInfo.isWn ? 'Monthly (30/5) {W}' : 'Weekly (7/3)'}</b></div>
        </div>
      </div>

      <!-- Col 2: Limits & Routing -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-sliders" style="color:#10b981;margin-right:4px;"></i> Limits &amp; Routing
        </h5>
        <div style="font-size:12px;line-height:22px;">
          <div><span style="color:#64748b;">Status:</span> ${r.active !== false ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-red">Inactive</span>'}</div>
          ${isAdminReturnOnly
            ? `<div><span style="color:#64748b;">Mode:</span> <b style="color:#b45309;">Admin Assigned (Return Only)</b></div>`
            : `<div><span style="color:#64748b;">Add Mode:</span> <b>${r.auto_first25_request_mode ? (rowSelfAlloc ? `Auto Self-Allocate (First ${Number(r.self_alloc_cap || 20)})` : `Request (${Number(r.self_alloc_cap || 20)}+ Agent Approval)`) : (rowSelfAlloc ? 'Self-Allocate (Instant)' : 'Request (Agent Approval)')}</b></div>
               <div><span style="color:#64748b;">Batch Size:</span> <b>${batchSize} numbers</b></div>
               <div><span style="color:#64748b;">Daily Limit:</span> <b>${todayAddsUsed}/${dailyAddsLimit} adds (${todayNums}/${dailyLimitNums} nums)</b></div>
               <div><span style="color:#64748b;">Max Hold:</span> <b>${heldCount} / ${maxHoldNums} active</b></div>`}
          ${adminAssignedCount > 0 ? `<div><span style="color:#64748b;">Admin Assigned:</span> <b style="color:#b45309;">${adminAssignedCount} numbers</b> <small style="color:#64748b;">(not counted in limit)</small></div>` : ''}
          <div><span style="color:#64748b;">Room in Agent Pool:</span> <b style="color:#10b981;">${roomCount.toLocaleString()} numbers</b></div>
          <div><span style="color:#64748b;">Allowed CLIs:</span> <small style="display:block;color:#64748b;line-height:1.3;margin-top:2px;">${zyEsc(r.cli_list || 'All CLIs')}</small></div>
        </div>
      </div>

      <!-- Col 3: PKR Payterms Rate Card -->
      <div style="background:#f8fafc;padding:12px;border:1px solid #cbd5e1;border-radius:6px;">
        <h5 style="margin:0 0 10px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#1e293b;border-bottom:1px solid #e2e8f0;padding-bottom:6px;">
          <i class="fas fa-coins" style="color:#d97706;margin-right:4px;"></i> Payterms Rate Card (PKR)
        </h5>
        <table style="width:100%;font-size:11.5px;border-collapse:collapse;">
          <thead>
            <tr style="border-bottom:1px solid #cbd5e1;text-align:left;color:#64748b;">
              <th style="padding:3px 0;">Schedule</th>
              <th style="padding:3px 0;text-align:right;">Payout (PKR)</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px dashed #e2e8f0;"><td style="padding:6px 0;">Weekly (7/3) · 3d Hold</td><td style="text-align:right;font-weight:700;color:#059669;font-family:monospace;">${weeklyVal !== null ? 'Rs. ' + zyFmtMoney(weeklyVal, 4) : naCell}</td></tr>
            <tr style="${monthlyVal !== null ? 'background:#eef2ff;' : ''}"><td style="padding:6px 4px;color:${monthlyVal !== null ? '#4338ca' : '#64748b'};">Monthly (30/5) {W} · 5d Hold</td><td style="text-align:right;padding-right:4px;font-weight:700;color:#4338ca;font-family:monospace;">${monthlyVal !== null ? 'Rs. ' + zyFmtMoney(monthlyVal, 4) : naCell}</td></tr>
          </tbody>
        </table>
      </div>
    </div>`,
    `<button class="zy-btn-grey" onclick="closeModal()">Close</button>
     ${(!ptInfo.isWn && window._zyClRangesWorkspace !== 'whitenoise' && totalHeldCount > 0) ? `<button class="zy-btn-grey" style="color:#dc2626;border-color:#fecaca;" onclick="closeModal();zyOpenRangeReturnModal(${rId || 'null'}, '${zyEsc(rName)}', window._zyClRangesReloadFn || pgSmsRanges)"><i class="fas fa-rotate-left"></i> Return (${totalHeldCount})</button>` : ''}
     ${isAdminReturnOnly
       ? ''
       : (rowSelfAlloc
         ? (reqBlocked
           ? `<button class="zy-btn-grey" disabled><i class="fas fa-lock"></i> Limit Reached</button>`
           : `<button class="zy-btn-blue" onclick="closeModal();zyOpenSelfAllocateModal('${zyEsc(rName)}', ${rId || 'null'}, window._zyClPolicy, window._zyClRangesReloadFn || pgSmsRanges, ZY_CLIENT_RANGE_LIST[${i}])"><i class="fas fa-bolt"></i> Self-Allocate Numbers</button>`)
         : (reqBlocked
           ? `<button class="zy-btn-grey" disabled><i class="fas fa-lock"></i> Limit Reached</button>`
           : `<button class="zy-btn-blue" onclick="closeModal();zyOpenClientRateCardRequestModal(${i})"><i class="fas fa-phone-volume"></i> Request Numbers</button>`))}`);
}

/* ═══ MY SMS NUMBERS ════════════════════════════════════════ */
async function pgMyNumbers(opts) {
  if (window.ZY_IS_SUB_AGENT || (window.CLIENT_USER && window.CLIENT_USER.is_sub_agent)) {
    if (typeof window.loadPage === 'function') return window.loadPage('dashboard');
    return;
  }
  const ws = (opts && opts.workspace === 'whitenoise') ? 'whitenoise' : 'main';
  const isWnWs = ws === 'whitenoise';
  window._zyClNumbersWorkspace = ws;
  const c = document.getElementById('page-content');
  zyCrumb(isWnWs ? ['Whitenoise', 'My Numbers'] : ['My SMS Numbers']);
  if (typeof window.zyResetMyNumDisplayMode === 'function') window.zyResetMyNumDisplayMode();
  c.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title"><i class="fas ${isWnWs ? 'fa-tower-cell' : 'fa-mobile-screen'}" style="color:${isWnWs ? '#0d9488' : '#2563eb'};"></i> ${isWnWs ? 'My Numbers' : 'My SMS Numbers Pool'}</div>
        <div class="page-subtitle">${isWnWs ? 'Active Monthly {W} Whitenoise numbers allocated to your client account.' : 'Active Weekly (API) numbers allocated to your client account. (SD: Daily, SW: Weekly)'}</div>
      </div>
    </div>
    <div class="card apx-card" style="margin-top:10px;">
      <div class="card-header apx-card-header">
        <span class="card-title"><i class="fas fa-mobile-screen" style="color:#10b981;margin-right:6px;"></i> ${isWnWs ? 'My Numbers' : 'My SMS Numbers Pool'}</span>
      </div>
      <div class="zy-filter-grid zy-cl-num-toolbar">
        <div class="zy-cl-num-top-row">
          <div class="zy-cl-num-field zy-cl-num-range-field">
            <select id="num-range" class="zy-filter-input zy-cl-num-input" aria-label="Range" onchange="zyClientNumFilter()">
              <option value="">All Ranges</option>
            </select>
          </div>
          <button type="button" class="zy-btn-blue-solid zy-cl-num-filter-btn" onclick="zyClientNumFilter()">
            <i class="fas fa-filter"></i> Filter
          </button>
        </div>
        <div class="zy-cl-num-search-row">
          <input type="text" id="num-starts-with" class="zy-filter-input zy-cl-num-input zy-cl-num-search-input"
            placeholder="Search number or range..."
            aria-label="Search number or range"
            autocomplete="off"
            oninput="zyClientNumFilter()"
            onkeydown="if(event.key==='Enter'){event.preventDefault();zyClientNumFilter();}">
        </div>
        <div class="zy-cl-num-meta-bar">
          <span class="zy-cl-num-count"><i class="fas fa-sim-card" style="color:#2563eb;"></i> <b id="cl-num-count">0</b> numbers</span>
          <div class="zy-cl-num-tools">
            ${typeof window.zyRenderMyNumDisplayControl === 'function' ? window.zyRenderMyNumDisplayControl('zyClientOnNumDisplayChange', 'dt-numbers') : ''}
            <button type="button" class="zy-btn-pill zy-cols-btn zy-cl-num-cols-btn" onclick="zy2Cols('dt-numbers', this)">
              <i class="fas fa-columns"></i> Columns
            </button>
            <div class="zy-cl-num-show">
              <span class="zy-cl-num-show-lbl">Show</span>
              <select id="cl-num-per-page" aria-label="Show records" onchange="zy2Size('dt-numbers', this.value)">
                <option value="20" selected>20</option>
                <option value="50">50</option>
                <option value="100">100</option>
                <option value="500">500</option>
                <option value="1000">1000</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div class="apx-card-body zy-panel-body" id="cl-numbers-table-host" style="padding:0 12px 12px 12px;"><div class="zy-loading">Loading numbers…</div></div>
    </div>`;

  const [nums, rateCardRes] = await Promise.all([
    apiFetch(CLIENT_ID ? `/api/numbers?client_id=${encodeURIComponent(CLIENT_ID)}&workspace=${ws}&limit=100000` : `/api/numbers?workspace=${ws}&limit=100000`),
    apiFetch(`/api/client/rate-card?workspace=${ws}`).catch(() => ({ ranges: [] }))
  ]);
  ZY_RANGES = Array.isArray(rateCardRes?.ranges) ? rateCardRes.ranges : [];
  if (rateCardRes?.usd_to_pkr_rate) window._zyClientFx = Number(rateCardRes.usd_to_pkr_rate);
  window._zyClientRawNums = zyList(nums);

  const rangeSel = document.getElementById('num-range');
  if (rangeSel) {
    const uniqueRanges = Array.from(new Set(window._zyClientRawNums.map(n => n.range_name || n.range || n.country || '').filter(Boolean)))
      .sort((a, b) => String(a).localeCompare(String(b), undefined, { sensitivity: 'base' }));
    rangeSel.innerHTML = '<option value="">All Ranges</option>' +
      uniqueRanges.map(r => `<option value="${zyEsc(r)}">${zyEsc(r)}</option>`).join('');
  }

  zyRenderClientNumbers(window._zyClientRawNums);
}

function zyClientIsWhitenoiseObj(obj) {
  if (!obj || typeof obj !== 'object') return false;
  const pt = String(obj.payterm || obj.client_payterm || '').toLowerCase();
  return Boolean(
    obj.is_whitenoise ||
    String(obj.provider || '').toLowerCase().includes('whitenoise') ||
    String(obj.payout_schedule || '').toLowerCase() === 'monthly30_5' ||
    pt === 'monthly' || pt === '30/5' || pt === 'monthly30_5'
  );
}

window.zyClientFetchWhitenoiseOtp = async function(id, btn) {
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
      toast(nNew > 0 ? `Fetched ${nNew} new OTP SMS (matched: ${nTotal})` : `Checked live feed (${nTotal} matched, 0 new)`, nNew > 0 ? 'success' : 'info');
      if (nNew > 0) {
        if (window._zyClNumbersWorkspace === 'whitenoise') pgClientWnNumbers();
        else if (typeof pgMyNumbers === 'function') pgMyNumbers();
      }
    } else {
      toast(res?.error || 'Live OTP fetch failed', 'error');
    }
  } catch (err) {
    toast(err.message || 'Live OTP fetch failed', 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = prevHtml || '<i class="fas fa-bolt"></i> Fetch OTP'; }
  }
};

function zyRenderClientNumbers(list) {
  const fx = Number(window._zyClientFx || 280);
  const rcById = new Map();
  const rcByName = new Map();
  (Array.isArray(ZY_RANGES) ? ZY_RANGES : []).forEach(rc => {
    if (!rc) return;
    const rid = rc.range_id != null ? Number(rc.range_id) : (rc.id != null ? Number(rc.id) : null);
    if (rid) rcById.set(rid, rc);
    const rname = String(rc.range_name || rc.name || rc.country || '').trim().toLowerCase();
    if (rname) rcByName.set(rname, rc);
  });

  ZY_NUMROWS = (list || []).map(n => {
    const dateCell = typeof zyFormatNumberDateCell === 'function'
      ? zyFormatNumberDateCell(n, 'client')
      : { v: String(n.assigned_at || n.created || '').slice(0, 10), h: String(n.assigned_at || n.created || '—').slice(0, 10) };
    const rangeName = n.range_name || n.range || `${n.country || ''} ${n.provider || ''}`.trim() || '—';
    const cleanPrefix = String(n.prefix || '').trim().replace(/^\++/, '');
    const cleanNumber = String(n.number || '').trim().replace(/^\++/, '');
    const displayNumber = typeof window.zyFormatMyNumberDisplay === 'function'
      ? window.zyFormatMyNumberDisplay(cleanNumber, cleanPrefix)
      : cleanNumber;
    const isBlockedNum = String(n.status || '').toLowerCase() === 'blocked' || Boolean(n.owner_reclaimed) || Boolean(n.reclaimed_by_lamix) || Boolean(n.lamix_blocked) || Boolean(n.manual_blocked);
    const isWn = zyClientIsWhitenoiseObj(n);
    const rawNumHtml = typeof zyRenderNumberCopyBox === 'function'
      ? zyRenderNumberCopyBox(displayNumber, { isWn })
      : (displayNumber ? `<span class="${isWn ? 'zy-wn-number' : ''}" style="font-family:monospace;font-weight:700;${isWn ? '' : 'color:var(--sp-primary,#166534);'}">${zyEsc(displayNumber)}</span>` : '—');
    const numHtml = isBlockedNum
      ? `<span style="font-family:monospace;font-weight:800;color:#dc2626;background:#fef2f2;padding:3px 7px;border-radius:6px;border:1px solid #fecaca;display:inline-flex;align-items:center;gap:5px;"><i class="fas fa-ban" style="font-size:11px;"></i>${zyEsc(displayNumber)}</span>`
      : rawNumHtml;

    let ratePkr = null;
    if (n.client_rate_pkr != null && Number(n.client_rate_pkr) > 0) {
      ratePkr = Number(n.client_rate_pkr);
    } else if (n.client_rate != null && Number(n.client_rate) > 0) {
      ratePkr = Number(n.client_rate) * (Number(n.fx_usd_to_pkr) || fx);
    } else if (n.client_payout != null && Number(n.client_payout) > 0) {
      ratePkr = Number(n.client_payout) * (Number(n.fx_usd_to_pkr) || fx);
    } else if (n.payout != null && Number(n.payout) > 0) {
      ratePkr = Number(n.payout) * (Number(n.fx_usd_to_pkr) || fx);
    } else {
      const matchedRc = (n.range_id != null && rcById.get(Number(n.range_id)))
        || rcByName.get(String(rangeName || '').trim().toLowerCase())
        || null;
      if (matchedRc) {
        const rcPkr = Number(matchedRc.client_rate_pkr ?? matchedRc.rate ?? matchedRc.payout ?? 0);
        if (rcPkr > 0) ratePkr = rcPkr;
      }
    }

    const rawTerm = isWn ? 'Monthly' : (n.client_payterm || n.payterm || 'Weekly');
    const termBadge = isWn
      ? `<span class="zy-payterm-badge zy-pt-monthly"><i class="fas fa-calendar-check"></i> Monthly (30/5) {W}</span>`
      : (typeof zyPaytermBadge === 'function'
        ? zyPaytermBadge(rawTerm)
        : `<span class="badge" style="background:var(--sp-bg-subtle);">${zyEsc(rawTerm)}</span>`);
    const isReturnPending = Boolean(n.return_pending);
    const pendingTagHtml = isReturnPending
      ? `<span class="badge badge-yellow" style="font-size:10px;margin-left:4px;"><i class="fas fa-clock"></i> Return Pending</span>`
      : '';
    const actionHtml = isBlockedNum
      ? `<span style="color:#dc2626;font-weight:700;font-size:11.5px;background:#fef2f2;border:1px solid #fecaca;padding:2px 8px;border-radius:6px;"><i class="fas fa-ban"></i> Blocked</span>`
      : (isWn
          ? `<div style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;"><span class="badge" style="color:#4338ca;background:#eef2ff;border:1px solid #c7d2fe;font-weight:600;font-size:10.5px;"><i class="fas fa-file-excel"></i> Excel Report</span>${pendingTagHtml}</div>`
          : (pendingTagHtml || `<span style="color:#94a3b8;font-size:11px;">—</span>`));

    const rangeCellHtml = isWn
      ? `<div class="zy-wn-cell-accent"><span class="${isBlockedNum ? '' : 'zy-wn-range-name'}" style="font-weight:600;${isBlockedNum ? 'color:#dc2626;' : ''}">${zyEsc(rangeName)}</span> <span class="zy-wn-route-tag"><i class="fas fa-calendar-check"></i> {W} Monthly</span></div>`
      : `<span style="font-weight:600;${isBlockedNum ? 'color:#dc2626;' : ''}">${zyEsc(rangeName)}</span>`;

    const r = [
      dateCell,
      { v: rangeName, h: rangeCellHtml },
      { v: cleanPrefix, h: cleanPrefix || '—' },
      { v: displayNumber, h: numHtml },
      { v: isWn ? 'Monthly (30/5) {W}' : 'Weekly (7/3)', h: termBadge },
      { v: ratePkr != null ? ratePkr : '', h: (ratePkr != null && ratePkr > 0) ? `<span class="zy-cl-rc-rate">Rs. ${zyFmtMoney(Number(ratePkr), 4)}</span>` : '—' },
      { v: (n.sms_daily || 0) + (n.sms_weekly || 0), h: `SD: <b>${n.sms_daily || 0}</b> | SW: <b>${n.sms_weekly || 0}</b>` },
      { v: isBlockedNum ? 'blocked' : (isWn ? 'fetch' : ''), h: actionHtml }
    ];
    r.__id = n.id;
    r.__raw = n;
    return r;
  });

  const cntEl = document.getElementById('cl-num-count');
  if (cntEl) cntEl.textContent = ZY_NUMROWS.length.toLocaleString();

  const perPage = Number(document.getElementById('cl-num-per-page')?.value || 20) || 20;
  const body = document.querySelector('#page-content .zy-panel-body');
  if (body) {
    body.innerHTML = zyDT2('dt-numbers', {
      cols: ['Date', 'Range', 'Prefix', 'Number', 'My Payterm', 'My Rate (PKR)', 'Limits', 'Actions'],
      rows: ZY_NUMROWS,
      check: true,
      perPage,
      hideToolbar: true
    });
    zy2Render('dt-numbers');
  }
}

window.zyClientOnNumDisplayChange = function(mode) {
  if (typeof window.zySetMyNumDisplayMode === 'function') {
    window.zySetMyNumDisplayMode(mode, () => zyClientNumFilter());
  }
};

function zyClientNumFilter() {
  const rVal = (document.getElementById('num-range')?.value || '').toLowerCase();
  const routeType = (document.getElementById('num-route-type')?.value || '').toLowerCase();
  const q = (document.getElementById('num-starts-with')?.value || '').trim().toLowerCase();
  const qDigits = q.replace(/[^\d]/g, '');

  const filtered = (window._zyClientRawNums || []).filter(n => {
    const r = (n.range_name || n.range || n.country || '').toLowerCase();
    if (rVal && !r.includes(rVal)) return false;
    if (routeType) {
      const isWn = zyClientIsWhitenoiseObj(n);
      if (routeType === 'monthly' && !isWn) return false;
      if (routeType === 'weekly' && isWn) return false;
    }
    if (q) {
      const num = String(n.number || '').toLowerCase();
      const numDigits = num.replace(/[^\d]/g, '');
      const prefix = String(n.prefix || '').toLowerCase();
      const matchText = num.includes(q) || r.includes(q) || prefix.includes(q);
      const matchDigits = qDigits.length >= 2 && numDigits.includes(qDigits);
      if (!matchText && !matchDigits) return false;
    }
    return true;
  });

  zyRenderClientNumbers(filtered);
}

function zyResetClientNumFilter() {
  const r = document.getElementById('num-range');
  const sw = document.getElementById('num-starts-with');
  if (r) r.value = '';
  if (sw) sw.value = '';
  zyRenderClientNumbers(window._zyClientRawNums || []);
}

window.zyShowWhitenoiseContactAgentNotice = function() {
  zyModal('Contact Your Agent', `
    <div style="padding:18px 14px;text-align:center;">
      <i class="fas fa-user-tie" style="font-size:28px;color:#2563eb;margin-bottom:10px;display:block;"></i>
      <div style="font-weight:800;font-size:15px;color:#0f172a;margin-bottom:6px;">Monthly Route Return Restricted</div>
      <div style="font-size:13px;color:#475569;line-height:1.5;">Monthly Route numbers cannot be returned directly. Please contact your Agent to return these numbers.</div>
    </div>
  `, `<button type="button" class="zy-btn-blue" onclick="closeModal()">OK</button>`);
};

window.zyClientReturnSelected = async function() {
  const ids = zy2Checked('dt-numbers');
  if (!ids.length) { toast('Please select at least one number to return', 'error'); return; }
  const idSet = new Set(ids.map(String));
  const rawNums = window._zyClientRawNums || [];
  const hasWn = rawNums.some(n => idSet.has(String(n.id)) && zyClientIsWhitenoiseObj(n));
  if (window._zyClNumbersWorkspace === 'whitenoise' || hasWn) {
    toast('Whitenoise numbers cannot be returned from the Client portal.', 'error');
    return;
  }
  const confirmMsg = `Return ${ids.length} selected number(s)?`;
  if (!(await zyConfirm(confirmMsg, { title: 'Return Numbers', confirmLabel: 'Return' }))) return;

  try {
    const res = await apiFetch('/api/numbers/bulk-return', {
      method: 'POST',
      body: JSON.stringify({ number_ids: ids })
    });
    if (!res || res.error) throw new Error((res && res.error) || 'Failed to return numbers');
    toast(res.message || `Processed ${ids.length} number(s)`, res.return_request_submitted ? 'info' : 'success');
    if (window._zyClNumbersWorkspace === 'whitenoise') pgClientWnNumbers();
    else pgMyNumbers();
  } catch (err) {
    toast(err.message || 'Failed to return numbers', 'error');
  }
};

/* ═══ SMS CDR STATS (CDR & STATISTICS V5) ══════════════════════ */
async function pgMySms() {
  if (window.ZY_IS_SUB_AGENT || (window.CLIENT_USER && window.CLIENT_USER.is_sub_agent)) {
    if (typeof window.loadPage === 'function') return window.loadPage('dashboard');
    return;
  }
  const c = document.getElementById('page-content');
  zyCrumb(['Show Report']);

  const defaultFrom = typeof zyDefaultFromDateTime === 'function' ? zyDefaultFromDateTime() : `${(typeof zyToday === 'function' ? zyToday() : new Date().toISOString().slice(0, 10))} 00:00:00`;
  const defaultTo = typeof zyDefaultToDateTime === 'function' ? zyDefaultToDateTime() : `${(typeof zyToday === 'function' ? zyToday() : new Date().toISOString().slice(0, 10))} 23:59:59`;

  const groupChips = [
    { id: 'hour', label: 'Hour', val: 'hour' },
    { id: 'date', label: 'Date', val: 'date' },
    { id: 'month', label: 'Month', val: 'month' },
    { id: 'range', label: 'Range', val: 'range' },
    { id: 'client', label: 'Client', val: 'client' },
    { id: 'number', label: 'Number', val: 'number' },
    { id: 'cli', label: 'CLI', val: 'cli' }
  ];

  const chipsHtml = groupChips.map(g => `
    <label class="zy-chip-pill" for="grp-cli-${g.id}">
      <input type="checkbox" id="grp-cli-${g.id}" class="grp-chk" value="${g.val}" onchange="this.closest('.zy-chip-pill').classList.toggle('active', this.checked)">
      ${g.label}
    </label>
  `).join('');

  c.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title"><i class="fas fa-chart-column" style="color:#2563eb;"></i> Show Report</div>
        <div class="page-subtitle">Here You can view all the call detail records, traffic stats, and export reports.</div>
      </div>
    </div>

    <div class="zy-filter-grid" data-cdr-compact="1">
      <div class="zy-filter-grid-fields">
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="rp-from">From</label>
          <input type="text" id="rp-from" class="zy-filter-input" value="${defaultFrom}" placeholder="YYYY-MM-DD HH:mm:ss" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="rp-to">To</label>
          <input type="text" id="rp-to" class="zy-filter-input" value="${defaultTo}" placeholder="YYYY-MM-DD HH:mm:ss" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)">
        </div>
        <div class="zy-filter-field">
          <label class="zy-filter-label" for="rp-range">Range</label>
          <select id="rp-range" class="zy-filter-input">
            <option value="">Filter Range</option>
          </select>
        </div>
      </div>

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
            placeholder="Search Date, Range, Number, CLI, SMS, PKR, Cause..."
            autocomplete="off"
            oninput="zyHandleCdrSearchInput(this, 'rp-search-clear', () => pgMySmsLoad(1))"
            onkeydown="if(event.key==='Enter'){event.preventDefault();if(window._zyCdrSearchTimer){clearTimeout(window._zyCdrSearchTimer);}pgMySmsLoad(1);}">
          <button type="button" id="rp-search-clear" class="zy-groupby-search-clear" title="Clear search" aria-label="Clear search" style="display:none;" onclick="zyClearCdrSearch('rp-search', 'rp-search-clear', () => pgMySmsLoad(1))">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>

      <div class="zy-table-toolbar zy-cdr-control-bar">
        <div class="zy-cdr-actions-left">
          <button type="button" class="zy-btn-blue-solid" id="btn-show-report" onclick="pgMySmsLoad(1)">
            <i class="fas fa-chart-column"></i> Show Report
          </button>
        </div>
        <div class="zy-toolbar-right">
          <button type="button" class="zy-btn-pill zy-cols-btn" onclick="zyToggleColumnsModal('dt-cdr', this)"><i class="fas fa-columns"></i> Columns</button>
          <div class="zy-toolbar-select-wrap">
            <label class="zy-toolbar-label" for="rp-limit">Show Records</label>
            <select id="rp-limit" class="zy-toolbar-select" onchange="pgMySmsLoad(1)">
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
        <div class="zy-loading" style="padding:40px;text-align:center;color:#64748b;">Loading CDR records…</div>
      </div>
    </div>`;

  const rateCardRes = await apiFetch('/api/client/rate-card?workspace=main').catch(() => ({ ranges: [] }));
  const ranges = Array.isArray(rateCardRes?.ranges) ? rateCardRes.ranges : [];
  if (rateCardRes?.usd_to_pkr_rate) window._zyClientFx = Number(rateCardRes.usd_to_pkr_rate);
  ZY_RANGES = ranges;
  const rEl = document.getElementById('rp-range');
  if (rEl) {
    rEl.innerHTML = `<option value="">Filter Range</option>` +
      ranges.map(r => `<option value="${r.range_id || r.id}">${zyEsc(r.range_name || r.name || r.country || '')}${r.prefix ? ` (${zyEsc(r.prefix)})` : ''}</option>`).join('');
  }
  // Auto-run first load
  pgMySmsLoad(1);
}

window.zyClientExportReport = function() {
  const val = id => (document.getElementById(id) || {}).value || '';
  const checkedBoxes = Array.from(document.querySelectorAll('.grp-chk:checked')).map(cb => cb.value);
  const st = window._clientCdrSort;
  zyExportCdrStream({
    client_id: typeof CLIENT_ID !== 'undefined' ? CLIENT_ID : '',
    workspace: 'main',
    date_from: val('rp-from'),
    date_to: val('rp-to'),
    range: val('rp-range'),
    search: val('rp-search').trim(),
    status: val('rp-status') !== 'All' ? val('rp-status') : '',
    group_by: checkedBoxes.join(','),
    sort_by: st && st.sortKey ? st.sortKey : '',
    sort_dir: st ? (st.dir === 1 ? 'asc' : 'desc') : ''
  });
};

async function pgMySmsLoad(page = 1) {
  const targetPage = typeof page === 'number' ? page : 1;

  const body = document.getElementById('rp-body');
  if (!body) return;

  if (window._clientCdrAbortController) {
    try { window._clientCdrAbortController.abort(); } catch (_) {}
  }
  window._clientCdrAbortController = new AbortController();
  const reqSignal = window._clientCdrAbortController.signal;

  if (typeof zySkeleton === 'function') {
    body.innerHTML = zySkeleton('report');
  } else {
    body.innerHTML = `<div class="zy-loading" style="padding:40px;text-align:center;color:#64748b;">
      <div style="display:inline-block;margin-bottom:8px;"><i class="fas fa-spinner fa-spin fa-2x" style="color:#0ea5e9;"></i></div>
      <div>Loading report…</div>
    </div>`;
  }

  const val = id => (document.getElementById(id) || {}).value || '';
  const from = val('rp-from'), to = val('rp-to');
  const rangeId = val('rp-range');
  const search = val('rp-search').trim();

  const checkedBoxes = Array.from(document.querySelectorAll('.grp-chk:checked')).map(cb => cb.value);
  const groupSig = checkedBoxes.join(',');
  const defaultCol = checkedBoxes.length ? checkedBoxes.length : 0;
  const defaultSortKey = checkedBoxes.length ? 'sms_count' : 'date';
  if (!window._clientCdrSort || window._clientCdrSort.groupSig !== groupSig) {
    window._clientCdrSort = { groupSig, col: defaultCol, dir: -1, sortKey: defaultSortKey };
  }
  const activeSort = window._clientCdrSort;

  const params = new URLSearchParams();
  params.append('workspace', 'main');
  if (typeof CLIENT_ID !== 'undefined' && CLIENT_ID) params.append('client_id', CLIENT_ID);
  if (from) params.append('date_from', from);
  if (to) params.append('date_to', to);
  if (rangeId) params.append('range', rangeId);
  if (search) params.append('search', search);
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

    const sum = logs && logs.summary ? logs.summary : {};
    const fx = Number(sum.usd_to_pkr_rate || window._zyClientFx || 280);

    if (logs && logs.grouped && checkedBoxes.length) {
      const keyLabels = {
        hour: 'Hour',
        day: 'Day',
        date: 'Date',
        month: 'Month',
        range: 'Range',
        number: 'Number',
        cli: 'CLI',
        status: 'Status'
      };
      const cols = [
        ...checkedBoxes.map(k => keyLabels[k] || k),
        'SMS Count',
        'Currency',
        'My Payout (PKR)'
      ];
      const rows = data.map(g => {
        const gPkr = g.client_payout_pkr != null
          ? Number(g.client_payout_pkr)
          : (g.payout_pkr != null ? Number(g.payout_pkr) : (Number(g.client_payout || g.payout || 0) * fx));
        return [
          ...checkedBoxes.map(k => g[k] || '—'),
          g.sms_count || 0,
          'PKR',
          `Rs. ${zyFmtMoney(gPkr, 4)}`
        ];
      });

      const totalSms = (sum && sum.total_sms != null) ? sum.total_sms : data.reduce((s, g) => s + (g.sms_count || 0), 0);
      const totalPayoutPkr = (sum && sum.client_payout_pkr != null)
        ? Number(sum.client_payout_pkr)
        : (sum && sum.payout_pkr != null ? Number(sum.payout_pkr) : data.reduce((s, g) => s + (Number(g.client_payout_pkr != null ? g.client_payout_pkr : ((g.client_payout || g.payout || 0) * fx)) || 0), 0));
      const totalGroups = logs.total != null ? logs.total : ((sum && sum.total_groups != null) ? sum.total_groups : data.length);

      const footTds = [
        `<td><b>Total Groups: ${Number(totalGroups).toLocaleString()}</b></td>`,
        ...Array(Math.max(0, checkedBoxes.length - 1)).fill('<td></td>'),
        `<td><span class="zy-total-badge"><i class="fas fa-comment-sms"></i> Total SMS: <b>${totalSms.toLocaleString()}</b></span></td>`,
        `<td><span class="badge" style="background:var(--sp-bg-subtle);">PKR</span></td>`,
        `<td><b>Rs. ${zyFmtMoney(totalPayoutPkr, 4)}</b></td>`
      ];

      const normGrpKey = (k) => (k === 'daily' || k === 'day') ? 'date' : (k === 'service' ? 'cli' : k);
      const sortKeys = [...checkedBoxes.map(normGrpKey), 'sms_count', 'currency', 'my_payout'];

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
        onPageChange: (p) => pgMySmsLoad(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._clientCdrSort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'sms_count' };
          pgMySmsLoad(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('rp-limit');
          if (sel) sel.value = String(s);
          pgMySmsLoad(1);
        },
        footRow: footTds.join('')
      });
      zy2Render('dt-cdr');
    } else {
      const cols = ['Date', 'Range', 'Number', 'CLI', 'SMS', 'Currency', 'My Payout (PKR)', 'Cause'];
      const rows = data.map(s => {
        const dtCell = typeof zyFormatDateTimeStacked === 'function'
          ? zyFormatDateTimeStacked(s.timestamp || s.date)
          : { v: (s.timestamp || s.date || '').replace('T', ' ').slice(0, 19), h: (s.timestamp || s.date || '').replace('T', ' ').slice(0, 19) };
        const myPkr = s.client_amount_pkr != null
          ? Number(s.client_amount_pkr)
          : (s.my_payout_pkr != null
            ? Number(s.my_payout_pkr)
            : ((parseFloat(s.client_payout != null ? s.client_payout : (s.client_amount != null ? s.client_amount : (s.client_rate != null ? s.client_rate : (s.my_payout || 0)))) || 0) * (Number(s.fx_usd_to_pkr) || fx)));
        const causeVal = (s.cause || (s.status === 'delivered' || s.status === 'success' ? 'Success' : (s.status || '—')));

        const fullCli = String(s.cli || s.app || s.sender || '—').trim() || '—';
        const smsCellHtml = typeof zyRenderSmsCell === 'function' ? zyRenderSmsCell(s.message || '') : `<div class="zy-sms-cell">${typeof zyEsc === 'function' ? zyEsc(s.message || '') : (s.message || '')}</div>`;
        const numStr = String(s.number || '').trim();

        return [
          dtCell,
          zyEsc(s.range_name || s.range_label || s.range || (s.country || '—')),
          { v: numStr, h: numStr ? `<span class="monospace" style="font-weight:600;">${zyEsc(numStr)}</span>` : '—' },
          { v: fullCli, h: `<span class="monospace">${zyEsc(fullCli)}</span>` },
          { v: s.message || '', h: smsCellHtml },
          'PKR',
          { v: myPkr, h: `<span class="zy-cl-rc-rate">Rs. ${zyFmtMoney(myPkr, 4)}</span>` },
          zyEsc(causeVal)
        ];
      });

      const totalSms = (sum.total_sms != null) ? sum.total_sms : (logs.total != null ? logs.total : rows.length);
      const totalPayoutPkr = (sum.client_payout_pkr != null)
        ? Number(sum.client_payout_pkr)
        : data.reduce((acc, s) => acc + (s.client_amount_pkr != null ? Number(s.client_amount_pkr) : ((parseFloat(s.client_payout != null ? s.client_payout : (s.client_rate || 0)) || 0) * (Number(s.fx_usd_to_pkr) || fx))), 0);

      const footRow = `<td><b>Total SMS<br>${totalSms.toLocaleString()}</b></td>` +
        '<td></td>'.repeat(4) +
        `<td><span class="badge" style="background:var(--sp-bg-subtle);">PKR</span></td>` +
        `<td><b>My Payout (PKR)<br>Rs. ${zyFmtMoney(totalPayoutPkr, 4)}</b></td>` +
        '<td></td>';

      const sortKeys = ['date', 'range', 'number', 'cli', 'message', 'currency', 'my_payout', 'cause'];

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
        onPageChange: (p) => pgMySmsLoad(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._clientCdrSort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'date' };
          pgMySmsLoad(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('rp-limit');
          if (sel) sel.value = String(s);
          pgMySmsLoad(1);
        },
        footRow
      });
      zy2Render('dt-cdr');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.error('Client CDR load error:', err);
    body.innerHTML = '<div class="zy-empty" style="padding:40px;text-align:center;color:#ef4444;">Failed to load CDR records. Please try again.</div>';
  }
}

/* ═══ CDR 2 (MONTHLY ROUTE — EXCEL DAILY STATS · PKR · MONTHLY 30/5 {W}) ═══ */
function _zyClYesterdayYmd() {
  return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
}

window.zyApplyClientCdr2Preset = function(preset) {
  const now = Date.now();
  const yest = new Date(now - 86400000).toISOString().slice(0, 10);
  const f = document.getElementById('cdr2-from');
  const t = document.getElementById('cdr2-to');
  if (preset === 'yesterday') {
    if (f) f.value = `${yest} 00:00:00`;
    if (t) t.value = `${yest} 23:59:59`;
  } else if (preset === '7d') {
    const start7 = new Date(now - 7 * 86400000).toISOString().slice(0, 10);
    if (f) f.value = `${start7} 00:00:00`;
    if (t) t.value = `${yest} 23:59:59`;
  } else if (preset === 'month') {
    const today = (typeof zyToday === 'function' ? zyToday() : new Date(now).toISOString().slice(0, 10));
    if (f) f.value = `${yest.slice(0, 7)}-01 00:00:00`;
    if (t) t.value = `${today} 23:59:59`;
  }
  pgClientCdr2Load(1);
};

async function pgCdr2(opts) {
  const c = document.getElementById('page-content');
  if (!c) return;

  try {
    const me = await apiFetch('/api/auth/me', { silent: true });
    if (typeof window.zyRefreshWhitenoiseNav === 'function') window.zyRefreshWhitenoiseNav(me);
    if (!me || !me.whitenoise_access) {
      if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
        window.ZyWorkspace.set('main', 'dashboard');
      } else {
        try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
        c.innerHTML = '';
        if (typeof window.loadPage === 'function') window.loadPage('dashboard');
      }
      return;
    }
  } catch (_) {
    if (!window.ZY_WHITENOISE_ACCESS) {
      if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
        window.ZyWorkspace.set('main', 'dashboard');
      } else {
        try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
        c.innerHTML = '';
        if (typeof window.loadPage === 'function') window.loadPage('dashboard');
      }
      return;
    }
  }

  zyCrumb(['Whitenoise', 'Whitenoise Reports (CDR 2)']);

  const yest = _zyClYesterdayYmd();
  const useYest = !opts || opts.defaultYesterday !== false;
  const defaultFrom = useYest ? `${yest} 00:00:00` : `${yest.slice(0, 7)}-01 00:00:00`;
  const defaultTo = `${yest} 23:59:59`;

  const groupChips = [
    { id: 'date', label: 'Date', val: 'date' },
    { id: 'month', label: 'Month', val: 'month' },
    { id: 'range', label: 'Range', val: 'range' },
    { id: 'number', label: 'Number', val: 'number' },
    { id: 'cli', label: 'Service / CLI', val: 'cli' }
  ];

  const chipsHtml = groupChips.map(g => `
    <label class="zy-chip-pill" for="grp-cl-cdr2-${g.id}">
      <input type="checkbox" id="grp-cl-cdr2-${g.id}" class="cdr2-grp-chk" value="${g.val}" onchange="this.closest('.zy-chip-pill').classList.toggle('active', this.checked)">
      ${g.label}
    </label>`).join('');

  c.innerHTML = `
    <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px;">
      <div>
        <div class="page-title"><i class="fas fa-chart-column" style="color:#0d9488;"></i> Whitenoise Reports (CDR 2)</div>
        <div class="page-subtitle">Monthly (30/5) {W} · PKR Earnings · Daily report arrives next day (defaults to Yesterday: ${yest})</div>
      </div>
      <div>
        <button type="button" class="btn btn-outline btn-sm" onclick="zyClientExportCdr2Report()"><i class="fas fa-download"></i> Export CSV</button>
      </div>
    </div>

    <div id="cdr2-client-panel-access" style="margin-bottom:12px;"></div>
    <div id="cdr2-daily-banner" style="margin-bottom:10px;"></div>

    <div class="zy-filter-grid" data-cdr-compact="1">
      <div class="zy-cdr-head-row">
        <span><i class="fas fa-sliders" style="color:#0d9488;margin-right:6px;"></i> Daily Stats Filters</span>
        <span id="cdr2-sync-status" style="font-size:12px;color:#64748b;">Daily Excel Report · Monthly (30/5) {W}</span>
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
      </div>

      <div class="zy-groupby-card">
        <div class="zy-groupby-title"><i class="fas fa-layer-group" style="font-size:11px;color:var(--sp-text-muted,#64748b);"></i> Group By :</div>
        <div class="zy-groupby-chips">${chipsHtml}</div>
        <div class="zy-groupby-search-wrap">
          <input type="text" id="cdr2-search" class="zy-groupby-search-input"
            placeholder="Search Date, Range, Number, Service, PKR..."
            autocomplete="off"
            oninput="zyHandleCdrSearchInput(this, 'cdr2-search-clear', () => pgClientCdr2Load(1))"
            onkeydown="if(event.key==='Enter'){event.preventDefault();if(window._zyCdrSearchTimer){clearTimeout(window._zyCdrSearchTimer);}pgClientCdr2Load(1);}">
          <button type="button" id="cdr2-search-clear" class="zy-groupby-search-clear" title="Clear search" aria-label="Clear search" style="display:none;" onclick="zyClearCdrSearch('cdr2-search', 'cdr2-search-clear', () => pgClientCdr2Load(1))">
            <i class="fas fa-times"></i>
          </button>
        </div>
      </div>

      <div class="zy-table-toolbar zy-cdr-control-bar">
        <div class="zy-cdr-actions-left" style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="zy-btn-blue-solid" id="btn-show-cdr2" onclick="pgClientCdr2Load(1)"><i class="fas fa-chart-column"></i> Show Report</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="zyApplyClientCdr2Preset('yesterday')">Yesterday</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="zyApplyClientCdr2Preset('7d')">Last 7 Days</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="zyApplyClientCdr2Preset('month')">This Month</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="zyResetClientCdr2Filters()"><i class="fas fa-rotate-left"></i> Reset</button>
        </div>
        <div class="zy-toolbar-right">
          <button type="button" class="zy-btn-pill zy-cols-btn" onclick="zyToggleColumnsModal('dt-cdr2', this)"><i class="fas fa-columns"></i> Columns</button>
          <div class="zy-toolbar-select-wrap">
            <label class="zy-toolbar-label" for="cdr2-limit">Show Records</label>
            <select id="cdr2-limit" class="zy-toolbar-select" onchange="pgClientCdr2Load(1)">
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

  const [rateCardRes, cdr2Status, panelAccessRes] = await Promise.all([
    apiFetch('/api/client/rate-card?workspace=whitenoise').catch(() => ({ ranges: [] })),
    apiFetch('/api/cdr2/status', { silent: true }).catch(() => null),
    apiFetch('/api/cdr2/panel-access', { silent: true }).catch(() => null)
  ]);
  window._zyClientCdr2PanelCache = (panelAccessRes && panelAccessRes.panel) || { url: '', username: '', password: '' };
  window.zyRenderClientCdr2PanelAccess(window._zyClientCdr2PanelCache);

  if (rateCardRes?.usd_to_pkr_rate) window._zyClientFx = Number(rateCardRes.usd_to_pkr_rate);
  const ranges = (Array.isArray(rateCardRes?.ranges) ? rateCardRes.ranges : []).filter(r => zyClientIsWhitenoiseObj(r));
  const rEl = document.getElementById('cdr2-range');
  if (rEl) {
    rEl.innerHTML = `<option value="">All Monthly Ranges</option>` +
      ranges.map(r => `<option value="${r.range_id || r.id}">${zyEsc(r.range_name || r.name || r.country || '')}${r.prefix ? ` (${zyEsc(r.prefix)})` : ''}</option>`).join('');
  }
  if (cdr2Status && typeof window.zyRenderCdr2DailyBanner === 'function') {
    window.zyRenderCdr2DailyBanner('cdr2-daily-banner', cdr2Status);
  }
  if (cdr2Status && !cdr2Status.terms_accepted && typeof window.zyOpenCdr2TermsModal === 'function') {
    window.zyOpenCdr2TermsModal({
      viewOnly: false,
      onAccepted: () => pgClientCdr2Load(1)
    });
  } else {
    pgClientCdr2Load(1);
  }
}

window._zyClientCdr2PwdVisible = true;
window.zyRenderClientCdr2PanelAccess = function(panel) {
  const host = document.getElementById('cdr2-client-panel-access');
  if (!host) return;
  const p = panel || window._zyClientCdr2PanelCache || {};
  const hasUrl = Boolean(p.url && /^https?:\/\//i.test(p.url));
  const hasUser = Boolean(p.username);
  const hasPwd = Boolean(p.password);
  const pwdText = hasPwd
    ? (window._zyClientCdr2PwdVisible ? zyEsc(p.password) : '••••••••••')
    : '<span style="opacity:.6;">Not set</span>';

  host.innerHTML = `
    <div class="zy-wn-portal-bar">
      <div class="zy-wn-portal-head">
        <div class="zy-wn-portal-title">
          <i class="fas fa-key" style="color:#2563eb;"></i>
          <span>Panel Access</span>
          <span class="zy-wn-portal-badge">1-Click Copy</span>
        </div>
      </div>
      <div class="zy-wn-portal-grid">
        <div class="zy-wn-portal-field">
          <span class="zy-wn-portal-lbl">Panel Link</span>
          <div class="zy-wn-portal-val-row">
            ${hasUrl
              ? `<a href="${zyEsc(p.url)}" target="_blank" rel="noopener noreferrer" class="zy-wn-portal-link" title="${zyEsc(p.url)}"><i class="fas fa-arrow-up-right-from-square"></i> ${zyEsc(p.url)}</a>`
              : `<span class="zy-wn-portal-mono" style="opacity:.6;">Not set</span>`}
            ${hasUrl
              ? `<button type="button" class="zy-wn-copy-btn" onclick="window.zyCopyTextSafe((window._zyClientCdr2PanelCache||{}).url, 'Panel link')" title="1-Click Copy Panel Link"><i class="far fa-copy"></i> Copy</button>`
              : ''}
          </div>
        </div>
        <div class="zy-wn-portal-field">
          <span class="zy-wn-portal-lbl">Username</span>
          <div class="zy-wn-portal-val-row">
            <span class="zy-wn-portal-mono">${hasUser ? zyEsc(p.username) : '<span style="opacity:.6;">Not set</span>'}</span>
            ${hasUser
              ? `<button type="button" class="zy-wn-copy-btn" onclick="window.zyCopyTextSafe((window._zyClientCdr2PanelCache||{}).username, 'Username')" title="1-Click Copy Username"><i class="far fa-copy"></i> Copy</button>`
              : ''}
          </div>
        </div>
        <div class="zy-wn-portal-field">
          <span class="zy-wn-portal-lbl">Password</span>
          <div class="zy-wn-portal-val-row">
            <span class="zy-wn-portal-mono">${pwdText}</span>
            ${hasPwd ? `
              <button type="button" class="zy-wn-copy-btn" onclick="window._zyClientCdr2PwdVisible=!window._zyClientCdr2PwdVisible;window.zyRenderClientCdr2PanelAccess();" title="${window._zyClientCdr2PwdVisible ? 'Hide password' : 'Show password'}">
                <i class="far ${window._zyClientCdr2PwdVisible ? 'fa-eye-slash' : 'fa-eye'}"></i>
              </button>
              <button type="button" class="zy-wn-copy-btn is-accent" onclick="window.zyCopyTextSafe((window._zyClientCdr2PanelCache||{}).password, 'Password')" title="1-Click Copy Password">
                <i class="far fa-copy"></i> Copy
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    </div>`;
};

window.zyResetClientCdr2Filters = function() {
  const yest = _zyClYesterdayYmd();
  const f = document.getElementById('cdr2-from'); if (f) f.value = `${yest} 00:00:00`;
  const t = document.getElementById('cdr2-to'); if (t) t.value = `${yest} 23:59:59`;
  ['cdr2-range', 'cdr2-search'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const clr = document.getElementById('cdr2-search-clear');
  if (clr) clr.style.display = 'none';
  document.querySelectorAll('.cdr2-grp-chk').forEach(cb => {
    cb.checked = false;
    cb.closest('.zy-chip-pill')?.classList.remove('active');
  });
  pgClientCdr2Load(1);
};

window.zyClientExportCdr2Report = function() {
  const val = id => (document.getElementById(id) || {}).value || '';
  const checkedBoxes = Array.from(document.querySelectorAll('.cdr2-grp-chk:checked')).map(cb => cb.value);
  const st = window._clientCdr2Sort;
  const p = new URLSearchParams({ export: 'csv' });
  if (typeof CLIENT_ID !== 'undefined' && CLIENT_ID) p.set('client_id', CLIENT_ID);
  if (val('cdr2-from')) p.set('date_from', val('cdr2-from'));
  if (val('cdr2-to')) p.set('date_to', val('cdr2-to'));
  if (val('cdr2-range')) p.set('range', val('cdr2-range'));
  if (val('cdr2-search').trim()) p.set('search', val('cdr2-search').trim());
  if (checkedBoxes.length) p.set('group_by', checkedBoxes.join(','));
  if (st && st.sortKey) {
    p.set('sort_by', st.sortKey);
    p.set('sort_dir', st.dir === 1 ? 'asc' : 'desc');
  }
  if (typeof zyDownloadFile === 'function') zyDownloadFile(`/api/cdr2/export?${p.toString()}`, 'cdr2_monthly.csv');
};

async function pgClientCdr2Load(page = 1) {
  const targetPage = typeof page === 'number' ? page : 1;
  const body = document.getElementById('cdr2-body');
  if (!body) return;

  if (window._clientCdr2AbortController) {
    try { window._clientCdr2AbortController.abort(); } catch (_) {}
  }
  window._clientCdr2AbortController = new AbortController();
  const reqSignal = window._clientCdr2AbortController.signal;

  const val = id => (document.getElementById(id) || {}).value || '';
  const from = val('cdr2-from'), to = val('cdr2-to');
  const rangeId = val('cdr2-range');
  const search = val('cdr2-search').trim();

  body.innerHTML = `<div class="zy-loading" style="padding:36px;text-align:center;color:#64748b;"><i class="fas fa-spinner fa-spin fa-lg" style="color:#2563eb;"></i><div style="margin-top:8px;">Loading CDR 2 daily stats…</div></div>`;

  const checkedBoxes = Array.from(document.querySelectorAll('.cdr2-grp-chk:checked')).map(cb => cb.value);
  const groupSig = checkedBoxes.join(',');
  const defaultCol = checkedBoxes.length ? checkedBoxes.length : 0;
  const defaultSortKey = checkedBoxes.length ? 'sms_count' : 'date';
  if (!window._clientCdr2Sort || window._clientCdr2Sort.groupSig !== groupSig) {
    window._clientCdr2Sort = { groupSig, col: defaultCol, dir: -1, sortKey: defaultSortKey };
  }
  const activeSort = window._clientCdr2Sort;

  const params = new URLSearchParams();
  if (typeof CLIENT_ID !== 'undefined' && CLIENT_ID) params.append('client_id', CLIENT_ID);
  if (from) params.append('date_from', from);
  if (to) params.append('date_to', to);
  if (rangeId) params.append('range', rangeId);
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
    const sum = logs.summary || {};
    const fx = Number(sum.usd_to_pkr_rate || window._zyClientFx || 280);

    if (!data.length) {
      body.innerHTML = `
        <div style="padding:40px 24px;text-align:center;border:1px solid #e2e8f0;border-radius:8px;background:#fff;">
          <i class="fas fa-chart-column" style="font-size:26px;color:#94a3b8;margin-bottom:8px;"></i>
          <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:4px;">No Daily Stats Yet for Selected Dates</div>
          <div style="font-size:13px;color:#64748b;">Your Monthly Route (CDR 2) SMS counts &amp; PKR earnings update daily after the company report is uploaded.</div>
        </div>`;
      return;
    }

    if (logs && logs.grouped && checkedBoxes.length) {
      const keyLabels = { date: 'Date', month: 'Month', range: 'Range', number: 'Number', cli: 'Service / CLI' };
      const cols = [...checkedBoxes.map(k => keyLabels[k] || k), 'SMS Count', 'Cycle', 'My Earnings (PKR)'];
      const rows = data.map(g => {
        const gPkr = g.client_payout_pkr != null ? Number(g.client_payout_pkr) : (Number(g.client_payout || g.payout || 0) * fx);
        return [
          ...checkedBoxes.map(k => {
            if (k === 'range') return { v: g[k] || '—', h: `<span class="zy-wn-range-name">${zyEsc(g[k] || '—')}</span>` };
            if (k === 'number') return { v: g[k] || '—', h: g[k] ? `<span class="monospace zy-wn-number">${zyEsc(g[k])}</span>` : '—' };
            return g[k] || '—';
          }),
          { v: g.sms_count || 0, h: `<span class="monospace" style="font-weight:700;">${Number(g.sms_count || 0).toLocaleString()}</span>` },
          'Monthly (30/5) {W}',
          { v: gPkr, h: `<span class="monospace" style="color:#059669;font-weight:700;">Rs. ${zyFmtMoney(gPkr, 2)}</span>` }
        ];
      });
      const totalGroups = logs.total != null ? logs.total : (sum.total_groups != null ? sum.total_groups : data.length);
      const totalSms = sum.total_sms != null ? sum.total_sms : data.reduce((s, g) => s + (g.sms_count || 0), 0);
      const totalPkr = sum.client_payout_pkr != null ? Number(sum.client_payout_pkr) : data.reduce((s, g) => s + (Number(g.client_payout_pkr ?? ((g.client_payout || g.payout || 0) * fx)) || 0), 0);

      const normGrpKey = (k) => (k === 'daily' || k === 'day') ? 'date' : (k === 'service' ? 'cli' : k);
      const sortKeys = [...checkedBoxes.map(normGrpKey), 'sms_count', 'cycle', 'my_payout'];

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
        onPageChange: (p) => pgClientCdr2Load(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._clientCdr2Sort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'sms_count' };
          pgClientCdr2Load(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('cdr2-limit');
          if (sel) sel.value = String(s);
          pgClientCdr2Load(1);
        },
        footRow: `<td><b>Total Groups: ${Number(totalGroups).toLocaleString()}</b></td>` + '<td></td>'.repeat(Math.max(0, checkedBoxes.length - 1)) +
          `<td class="monospace"><b>${totalSms.toLocaleString()}</b></td><td><b>Monthly (30/5) {W}</b></td><td class="monospace" style="color:#059669;"><b>Rs. ${zyFmtMoney(totalPkr, 2)}</b></td>`
      });
      zy2Render('dt-cdr2');
    } else {
      const cols = ['Date', 'Range', 'Number', 'Service / CLI', 'SMS Count', 'Rate (PKR)', 'My Earnings (PKR)', 'Cycle'];
      const rows = data.map(s => {
        const dStr = s.date_ymd || String(s.date || s.timestamp || '').replace('T', ' ').slice(0, 10);
        const smsCnt = Number(s.sms_count) > 0 ? Math.round(Number(s.sms_count)) : 1;
        const myPkr = s.client_amount_pkr != null
          ? Number(s.client_amount_pkr)
          : (s.my_payout_pkr != null ? Number(s.my_payout_pkr) : ((parseFloat(s.client_payout ?? s.client_rate ?? 0) || 0) * (Number(s.fx_usd_to_pkr) || fx)));
        const unitPkr = Number(s.unit_client_rate_pkr != null ? s.unit_client_rate_pkr : (smsCnt > 0 ? myPkr / smsCnt : 0));
        const fullCli = String(s.cli || s.service || s.app || 'General').trim() || 'General';
        const numStr = String(s.number || '').trim();
        const clearLabel = s.clears_at ? `Clears ${String(s.clears_at).slice(0, 10)}` : 'Monthly (30/5) {W}';

        const rngLbl = s.range_name || s.range_label || s.range || s.country || '—';
        return [
          { v: dStr, h: `<span class="monospace" style="font-weight:600;">${zyEsc(dStr)}</span>` },
          { v: rngLbl, h: `<span class="zy-wn-range-name">${zyEsc(rngLbl)}</span>` },
          { v: numStr, h: numStr ? `<span class="monospace zy-wn-number">${zyEsc(numStr)}</span>` : '—' },
          { v: fullCli, h: `<span class="monospace">${zyEsc(fullCli)}</span>` },
          { v: smsCnt, h: `<span class="monospace" style="font-weight:700;">${smsCnt.toLocaleString()}</span>` },
          { v: unitPkr, h: `<span class="monospace" style="color:#64748b;">Rs. ${zyFmtMoney(unitPkr, 2)}</span>` },
          { v: myPkr, h: `<span class="monospace" style="color:#059669;font-weight:700;">Rs. ${zyFmtMoney(myPkr, 2)}</span>` },
          `<span style="font-size:11.5px;color:#4338ca;font-weight:600;">${zyEsc(clearLabel)}</span>`
        ];
      });

      const totalSms = sum.total_sms != null ? sum.total_sms : data.reduce((a, s) => a + (Number(s.sms_count) || 1), 0);
      const totalPkr = sum.client_payout_pkr != null ? Number(sum.client_payout_pkr) : data.reduce((a, s) => a + (Number(s.client_amount_pkr ?? ((parseFloat(s.client_payout ?? s.client_rate ?? 0) || 0) * (Number(s.fx_usd_to_pkr) || fx))) || 0), 0);

      const sortKeys = ['date', 'range', 'number', 'cli', 'sms_count', 'unit_rate', 'my_payout', 'cycle'];

      body.innerHTML = zyDT2('dt-cdr2', {
        cols, rows, hideToolbar: true, sortKeys, sort: activeSort.col, dir: activeSort.dir, perPage: effectiveLimit, serverMode: true,
        totalRecords: logs.total != null ? logs.total : data.length,
        totalPages: logs.total_pages || 1,
        page: logs.page || targetPage,
        onPageChange: (p) => pgClientCdr2Load(p),
        onSortChange: (colIdx, dirVal, sortKey) => {
          window._clientCdr2Sort = { groupSig, col: colIdx, dir: dirVal, sortKey: sortKey || sortKeys[colIdx] || 'date' };
          pgClientCdr2Load(1);
        },
        onSizeChange: (s) => {
          const sel = document.getElementById('cdr2-limit');
          if (sel) sel.value = String(s);
          pgClientCdr2Load(1);
        },
        footRow: `<td><b>Rows: ${Number(logs.total || data.length).toLocaleString()}</b></td>` + '<td></td>'.repeat(3) +
          `<td class="monospace"><b>${totalSms.toLocaleString()}</b></td><td></td>` +
          `<td class="monospace" style="color:#059669;"><b>Rs. ${zyFmtMoney(totalPkr, 2)}</b></td>` +
          `<td><b>Monthly (30/5) {W}</b></td>`
      });
      zy2Render('dt-cdr2');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.error('Client CDR 2 load error:', err);
    body.innerHTML = `<div class="zy-empty" style="padding:40px;text-align:center;color:#ef4444;">${zyEsc(err.message || 'Failed to load CDR 2 records.')}</div>`;
  }
}

/* ═══ CREDIT NOTES ═══════════════════════════════════════════ */
async function pgClientCreditNotes(opts) {
  const ws = (opts && opts.workspace === 'whitenoise') ? 'whitenoise' : 'main';
  const isWnWs = ws === 'whitenoise';
  window._zyClCreditWorkspace = ws;
  const c = document.getElementById('page-content');
  zyCrumb(isWnWs ? ['Whitenoise', 'Credit Notes'] : ['Credit Notes']);
  c.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title"><i class="fas fa-file-invoice" style="color:${isWnWs ? '#0d9488' : '#2563eb'};"></i> ${isWnWs ? 'Credit Notes' : 'My Credit Notes'}</div>
        <div class="page-subtitle">${isWnWs ? 'Review your Monthly {W} credit notes and download settlement vouchers.' : 'Review your earned credit notes and download official settlement vouchers.'}</div>
      </div>
    </div>
    <div class="card zy-panel">
      <div class="card-header zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;">
        <span class="card-title">${isWnWs ? 'Credit Notes' : 'My Credit Notes'}</span>
      </div>
      <div class="card-body zy-panel-body" id="ccn-body"><div class="zy-loading">Loading…</div></div>
    </div>`;
  pgClientCreditNotesLoad(ws);
}

async function pgClientCreditNotesLoad(ws) {
  const effWs = ws || window._zyClCreditWorkspace || 'main';
  const body = document.getElementById('ccn-body');
  if (!body) return;
  body.innerHTML = `<div class="zy-loading">Loading…</div>`;
  const [cnRes, settings] = await Promise.all([
    apiFetch(`/api/credit-notes?workspace=${effWs}&limit=500`),
    apiFetch('/api/settings').catch(() => ({}))
  ]);
  const fx = Number(settings?.usd_to_pkr_rate || window._zyClientFx || 280);
  const list = zyList(cnRes);
  const rows = list.map(n => {
    const due = new Date(String(n.date || n.created || '').slice(0, 10));
    due.setDate(due.getDate() + 1);
    const isPkr = String(n.currency || '').toUpperCase() === 'PKR';
    const amtPkr = isPkr ? Number(n.amount || 0) : (Number(n.amount || 0) * (Number(n.fx_usd_to_pkr) || fx));
    const cleanDesc = String(n.reason || 'SMS Settlement Credit Note')
      .replace(/\b(Weekly Tracker Payout|Direct Weekly \(API\) Payout|Payout Request|Payout)\s*#\d+\b/gi, '$1')
      .replace(/\s+#\d+\b/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return [
      (n.date || n.created || '').slice(0, 10),
      zyEsc(cleanDesc || 'SMS Settlement Credit Note'),
      zyEsc(n.term || (effWs === 'whitenoise' ? 'Monthly {W}' : 'Weekly')),
      'PKR',
      `<span class="zy-cl-rc-rate">Rs. ${zyFmtMoney(amtPkr, 2)}</span>`,
      isNaN(due) ? '' : due.toISOString().slice(0, 10),
      { v: '', h: `<button class="zy-rowbtn" onclick="zyClientCreditPdf(${Number(n.id)})" title="Download Voucher"><i class="fas fa-file-invoice" style="color:var(--sp-primary);"></i></button>` }
    ];
  });
  body.innerHTML = zyDT2('dt-ccn', {
    cols: ['Date', 'Description', 'Term', 'Currency', 'Amount (PKR)', 'Due Date', 'Voucher'], rows, sort: 0, dir: -1 });
  zy2Render('dt-ccn');
}

async function zyClientCreditPdf(id) {
  try {
    const res = await fetch(`/api/credit-notes/${Number(id)}/pdf`, { credentials: 'include' });
    if (!res.ok) { if (typeof toast === 'function') toast('Unable to open voucher', 'error'); return; }
    const html = await res.text();
    if (typeof window.zyPrintHtml === 'function') window.zyPrintHtml(html);
  } catch (_) {
    if (typeof toast === 'function') toast('Unable to open voucher', 'error');
  }
}

/* ═══ MY PAYMENTS & WITHDRAW (MAIN API = WEEKLY ONLY) ═════════ */
async function pgClientPaymentRequests() {
  if (window.ZY_IS_SUB_AGENT || (window.CLIENT_USER && window.CLIENT_USER.is_sub_agent)) {
    if (typeof window.pgSubAgentPayments === 'function') return window.pgSubAgentPayments();
  }
  const c = document.getElementById('page-content');
  zyCrumb(['My Payments']);

  let availBalPkr = 0;
  let mainBalPkr = 0;
  let pendingHoldPkr = 0;
  let thisWeekPkr = 0;
  let weekRangeStr = 'Mon–Sun';
  let minPayoutPkr = 100;
  let fxRate = Number(window._zyClientFx || 280);

  let payInfo = null;
  try {
    const [balRes, earn, settings, pRes] = await Promise.all([
      apiFetch('/api/payments/balance?workspace=main').catch(() => null),
      apiFetch(`/api/client/${CLIENT_ID}/earnings?workspace=main`).catch(() => null),
      apiFetch('/api/settings').catch(() => ({})),
      apiFetch('/api/payments?workspace=main', { silent: true }).catch(() => null)
    ]);
    payInfo = pRes || balRes;
    fxRate = Number(settings?.usd_to_pkr_rate || balRes?.usd_to_pkr_rate || earn?.usd_to_pkr_rate || 280);
    window._zyClientFx = fxRate;
    mainBalPkr = Number(
      balRes?.main_balance_pkr ?? balRes?.balance_pkr ?? earn?.main_balance_pkr ?? (Number(earn?.main_balance ?? 0) * fxRate)
    );
    pendingHoldPkr = Number(balRes?.pending_hold_pkr || 0);
    availBalPkr = Number(
      balRes?.available_balance_pkr != null
        ? balRes.available_balance_pkr
        : (earn?.available_balance_pkr != null ? earn.available_balance_pkr : Math.max(0, mainBalPkr - pendingHoldPkr))
    );
    thisWeekPkr = Number(earn?.this_week_pkr != null ? earn.this_week_pkr : (Number(earn?.this_week ?? 0) * fxRate));
    if (earn?.week_range) weekRangeStr = earn.week_range;
    if (settings?.min_payout_pkr != null) minPayoutPkr = Number(settings.min_payout_pkr);
    else if (settings?.min_payout != null) minPayoutPkr = Number(settings.min_payout);
  } catch (e) {
    availBalPkr = Number(CLIENT_USER?.balance_pkr ?? (Number(CLIENT_USER?.balance || 0) * fxRate));
    mainBalPkr = availBalPkr;
  }

  if (payInfo && typeof payInfo.whitenoise_access === 'boolean') {
    window.ZY_WHITENOISE_ACCESS = payInfo.whitenoise_access;
  }
  const hasWnAccess = false; // Main API mode isolates Weekly payouts only; Monthly {W} lives in Whitenoise Payments

  const ww = payInfo?.weekly_wallet || null;
  const weeklyAvailPkr = ww ? Number(ww.available_pkr || 0) : availBalPkr;
  const weeklyPendingPkr = ww ? Number(ww.pending_pkr || 0) : pendingHoldPkr;
  const weeklyThisWeekLockedPkr = ww && ww.this_week_pkr != null ? Number(ww.this_week_pkr || 0) : thisWeekPkr;
  const weeklyThisWeekSms = Number(ww?.this_week_sms || 0);
  const weeklyNextMonday = ww?.next_monday_date || 'Next Monday';
  const weeklyTargetPkr = Number(ww?.target_pkr || minPayoutPkr || 1500);
  const weeklyReqWindowOpen = ww ? Boolean(ww.request_window_open) : true;
  const weeklyNextWinStart = ww?.next_window_start || weeklyNextMonday;
  const weeklyNextWinEnd = ww?.next_window_end || weeklyNextMonday;
  const weeklyPrevUnpaidPkr = Number(ww?.prev_weeks_unpaid_pkr || 0);
  const weeklyCanRequestNow = weeklyReqWindowOpen && weeklyAvailPkr > 0 && (weeklyTargetPkr <= 0 || weeklyPrevUnpaidPkr + 1e-6 >= weeklyTargetPkr);

  const monthlyAvailPkr = 0;
  const monthlyHeldPkr = 0;
  const monthlyPendingPkr = 0;
  const monthlyCanRequestNow = false;
  const holdDays = 5;
  const mcLabel = 'Monthly (30/5) {W}';
  const m305Clear = '';

  const totalPendingReqPkr = Math.round(weeklyPendingPkr * 100) / 100;
  const monthlyDisplayPkr = 0;
  const totalWithdrawablePkr = Math.round((weeklyCanRequestNow ? weeklyAvailPkr : 0) * 100) / 100;

  window._zyClientWithdrawState = {
    hasWnAccess,
    weeklyCanRequestNow,
    weeklyAvailPkr,
    weeklyTargetPkr,
    weeklyPrevUnpaidPkr,
    weeklyReqWindowOpen,
    weeklyNextWinStart,
    weeklyNextWinEnd,
    monthlyCanRequestNow,
    monthlyAvailPkr,
    monthlyHeldPkr,
    minPayoutPkr,
    m305Clear,
    mcLabel,
    savedMethod: String(payInfo?.saved_payment_method || payInfo?.payment_method || CLIENT_USER?.saved_payment_method || CLIENT_USER?.payment_method || '').trim(),
    savedAccountOwner: String(payInfo?.saved_account_owner || payInfo?.account_owner || CLIENT_USER?.saved_account_owner || CLIENT_USER?.account_owner || '').trim(),
    savedWallet: String(payInfo?.saved_wallet || payInfo?.wallet || CLIENT_USER?.saved_wallet || CLIENT_USER?.wallet || CLIENT_USER?.iban || CLIENT_USER?.account_number || '').trim()
  };

  const weeklyTargetSub = weeklyReqWindowOpen
    ? 'Window open (Mon–Tue)'
    : `Opens ${zyEsc(weeklyNextWinStart)}`;

  const newTrackingSub = `${weeklyThisWeekSms.toLocaleString()} SMS · ${zyEsc(weekRangeStr)}`;

  const oldPendingSub = weeklyCanRequestNow
    ? 'Ready to withdraw'
    : (weeklyPrevUnpaidPkr > 0
        ? (weeklyReqWindowOpen ? `Need Rs. ${zyFmtMoney(weeklyTargetPkr, 0)}` : `Opens ${zyEsc(weeklyNextWinStart)}`)
        : 'None');

  const pendingSub = totalPendingReqPkr > 0 ? 'Pending Payment' : 'No pending request';

  const monthlySub = monthlyCanRequestNow
    ? 'Ready to withdraw'
    : (monthlyHeldPkr > 0 ? `Held (${holdDays}d) · ${zyEsc(m305Clear)}` : mcLabel);

  const monthlyTargetCardHtml = hasWnAccess ? `
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">Monthly Target</div>
        <div class="stat-value" style="color:${monthlyCanRequestNow ? '#059669' : '#4f46e5'};">Rs. <span id="cpr-monthly-bal-val">${monthlyDisplayPkr.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span></div>
        <div class="stat-change">${monthlySub}</div>
      </div>` : '';

  const withdrawBtnLabel = totalWithdrawablePkr > 0
    ? `Withdraw · Rs. ${zyFmtMoney(totalWithdrawablePkr, 2)}`
    : 'Withdraw';

  c.innerHTML = `
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <div>
        <div class="page-title"><i class="fas fa-wallet" style="color:#2563eb;"></i> My Payments</div>
        <div class="page-subtitle">Balances and withdraw requests (PKR).</div>
      </div>
      <button type="button" id="btn-client-withdraw" class="sp-btn-primary" style="height:36px;padding:0 16px;font-size:13px;font-weight:700;border-radius:8px;display:inline-flex;align-items:center;gap:7px;background:${totalWithdrawablePkr > 0 ? '#059669' : '#2563eb'};border:none;color:#fff;cursor:pointer;white-space:nowrap;" onclick="zyClientOpenWithdrawPicker()">
        <i class="fas fa-money-bill-transfer"></i> ${withdrawBtnLabel}
      </button>
    </div>

    <div class="zy-cl-pay-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:12px;margin-bottom:16px;">
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">Weekly Target</div>
        <div class="stat-value" style="color:var(--sp-text-primary,#0f172a);">Rs. ${zyFmtMoney(weeklyTargetPkr, 0)}</div>
        <div class="stat-change">${weeklyTargetSub}</div>
      </div>

      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">New Tracking</div>
        <div class="stat-value" style="color:#2563eb;">Rs. <span id="cpr-week-val">${weeklyThisWeekLockedPkr.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span></div>
        <div class="stat-change">${newTrackingSub}</div>
      </div>

      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">Old Pending</div>
        <div class="stat-value" style="color:${weeklyCanRequestNow ? '#059669' : 'var(--sp-text-primary,#0f172a)'};">Rs. <span id="cpr-bal-val">${weeklyPrevUnpaidPkr.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span></div>
        <div class="stat-change">${oldPendingSub}</div>
      </div>

      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">Pending</div>
        <div class="stat-value" style="color:${totalPendingReqPkr > 0 ? '#d97706' : 'var(--sp-text-primary,#0f172a)'};">Rs. ${zyFmtMoney(totalPendingReqPkr, 2)}</div>
        <div class="stat-change">${pendingSub}</div>
      </div>

      ${(() => {
        const ah = ww?.agent_hold;
        const heldAmt = Number(ah?.total_pkr || 0);
        const periods = Array.isArray(ah?.periods) ? ah.periods.filter(p => p && (Number(p.amount_pkr || 0) > 0.009 || Number(p.sms_count || 0) > 0)) : [];
        if (heldAmt <= 0.01 || !periods.length) return '';
        const rangeTxt = periods.map(p => `${zyEsc(p.date_from)} → ${zyEsc(p.date_to)}`).join(', ');
        return `
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;border:1px solid rgba(220,38,38,0.35);background:rgba(220,38,38,0.06);">
        <div class="stat-label" style="color:#b91c1c;"><i class="fas fa-pause-circle"></i> On Hold</div>
        <div class="stat-value" style="color:#dc2626;">Rs. ${zyFmtMoney(heldAmt, 2)}</div>
        <div class="stat-change" style="color:#991b1b;">${rangeTxt}</div>
      </div>`;
      })()}

      ${monthlyTargetCardHtml}
    </div>

    <div class="zy-panel">
      <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;">
        <span>Payout History</span>
      </div>
      <div class="zy-panel-body" id="cpr-body"><div class="zy-loading">Loading…</div></div>
    </div>`;

  pgClientPaymentRequestsLoad('main');
}

window.zyClientOpenWithdrawPicker = function() {
  const st = window._zyClientWithdrawState || {};
  const canWn = Boolean(st.hasWnAccess);
  if (st.weeklyCanRequestNow && (!canWn || !st.monthlyCanRequestNow)) {
    zyClientRequestPayoutModal(st.weeklyAvailPkr, st.weeklyTargetPkr, 'weekly');
    return;
  }
  if (canWn && st.monthlyCanRequestNow && !st.weeklyCanRequestNow) {
    zyClientRequestPayoutModal(st.monthlyAvailPkr, st.minPayoutPkr, 'monthly');
    return;
  }

  const wStatusTxt = st.weeklyCanRequestNow
    ? `Ready · Rs. ${zyFmtMoney(st.weeklyAvailPkr, 2)} PKR`
    : (st.weeklyPrevUnpaidPkr > 0
        ? (st.weeklyReqWindowOpen
            ? `Below target (Rs. ${zyFmtMoney(st.weeklyPrevUnpaidPkr, 0)} / Rs. ${zyFmtMoney(st.weeklyTargetPkr, 0)})`
            : `Opens ${zyEsc(st.weeklyNextWinStart || 'Monday')} (Mon–Tue)`)
        : 'No completed-week balance');

  const mStatusTxt = st.monthlyCanRequestNow
    ? `Ready · Rs. ${zyFmtMoney(st.monthlyAvailPkr, 2)} PKR`
    : (st.monthlyHeldPkr > 0
        ? `Held Rs. ${zyFmtMoney(st.monthlyHeldPkr, 2)} · Unlocks ${zyEsc(st.m305Clear || '')}`
        : 'No matured balance');

  const monthlyWithdrawCard = canWn ? `
      <div class="sp-card" style="padding:12px 14px;border-radius:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:13px;font-weight:700;color:var(--sp-text-primary,#0f172a);">${zyEsc(st.mcLabel || 'Monthly (30/5) {W}')}</div>
          <div style="font-size:12px;color:var(--sp-text-muted,#64748b);margin-top:2px;">${mStatusTxt}</div>
        </div>
        ${st.monthlyCanRequestNow
          ? `<button type="button" class="sp-btn-primary" style="height:32px;padding:0 14px;font-size:12px;font-weight:700;border-radius:6px;background:#4f46e5;border:none;color:#fff;cursor:pointer;" onclick="closeModal();zyClientRequestPayoutModal(${st.monthlyAvailPkr}, ${st.minPayoutPkr}, 'monthly')">Withdraw</button>`
          : `<button type="button" disabled style="height:32px;padding:0 14px;font-size:12px;font-weight:600;border-radius:6px;background:#e2e8f0;border:none;color:#64748b;cursor:not-allowed;">Locked</button>`}
      </div>` : '';

  zyModal('Withdraw (PKR)', `
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div class="sp-card" style="padding:12px 14px;border-radius:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:13px;font-weight:700;color:var(--sp-text-primary,#0f172a);">Weekly Balance (API)</div>
          <div style="font-size:12px;color:var(--sp-text-muted,#64748b);margin-top:2px;">${wStatusTxt}</div>
        </div>
        ${st.weeklyCanRequestNow
          ? `<button type="button" class="sp-btn-primary" style="height:32px;padding:0 14px;font-size:12px;font-weight:700;border-radius:6px;background:#059669;border:none;color:#fff;cursor:pointer;" onclick="closeModal();zyClientRequestPayoutModal(${st.weeklyAvailPkr}, ${st.weeklyTargetPkr}, 'weekly')">Withdraw</button>`
          : `<button type="button" disabled style="height:32px;padding:0 14px;font-size:12px;font-weight:600;border-radius:6px;background:#e2e8f0;border:none;color:#64748b;cursor:not-allowed;">Locked</button>`}
      </div>
      ${monthlyWithdrawCard}
    </div>
  `, `<button class="zy-btn-grey" onclick="closeModal()">Close</button>`);
};

window.zyValidateClientPayoutAccount = function(method, ownerName, wallet) {
  const m = String(method || '').trim();
  const mLow = m.toLowerCase();
  const owner = String(ownerName || '').trim();
  const w = String(wallet || '').trim();
  if (!owner || owner.length < 2 || !/[A-Za-z\u0600-\u06FF]{2,}/.test(owner) || /^(n\/?a|na|none|null|test|owner|user|---|\.+)$/i.test(owner)) {
    return 'Account Owner Name is required (enter the full account holder name above).';
  }
  if (!w || w.length < 5) {
    return 'Account Number / IBAN is required.';
  }
  if (w.toLowerCase() === owner.toLowerCase()) {
    return 'Account Number cannot be the same as Account Owner Name. Enter the actual number or IBAN.';
  }
  const digits = w.replace(/\D/g, '');
  const compact = w.replace(/[\s-]+/g, '');
  if (/\s/.test(w) && digits.length === 0) {
    return 'Please enter a valid Account Number or IBAN — do not enter only a name.';
  }
  if (mLow.includes('jazzcash') || mLow.includes('easypaisa') || mLow.includes('sadapay') || mLow.includes('nayapay')) {
    if (digits.length < 10 || digits.length > 15 || /[A-Za-z]{3,}/.test(w)) {
      return `Enter a valid ${m} mobile account number (11 digits, e.g. 03001234567 — digits only, no name).`;
    }
  } else if (mLow.includes('bank') || mLow.includes('iban')) {
    const isIban = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/i.test(compact);
    if (!isIban && digits.length < 8) {
      return 'Enter a valid Bank Account Number or 24-character IBAN (PK... — at least 8 digits required).';
    }
  } else if (digits.length < 6) {
    return 'Enter a valid Account Number / IBAN (name-only entries cannot be submitted).';
  }
  return '';
};

window.zyUpdateClientMethodHint = function() {
  const m = document.getElementById('cpr-method')?.value || '';
  const wInp = document.getElementById('cpr-wallet');
  const wLbl = document.getElementById('cpr-wallet-lbl');
  if (!wInp) return;
  if (m.includes('Bank')) {
    if (wLbl) wLbl.textContent = 'Bank Account Number / 24-digit IBAN *';
    wInp.placeholder = 'PK36SCBL0000001123456702 or Bank Account Number';
  } else {
    if (wLbl) wLbl.textContent = `${m} Account / Mobile Number *`;
    wInp.placeholder = '03001234567 (11-digit account number required)';
  }
};

window.zyToggleClientAccountEdit = function(forceShow) {
  const wrap = document.getElementById('cpr-account-fields-wrap');
  const btn = document.getElementById('cpr-change-acc-btn');
  if (!wrap) return;
  const show = typeof forceShow === 'boolean' ? forceShow : (wrap.style.display === 'none');
  wrap.style.display = show ? '' : 'none';
  if (btn) btn.innerHTML = show ? '<i class="fas fa-eye-slash"></i> Hide Edit' : '<i class="fas fa-pen"></i> Change Account';
  if (show) {
    const o = document.getElementById('cpr-owner-name');
    if (o) o.focus();
  }
};

window.zyClientRequestPayoutModal = async function(currentBalPkr = 0, passedMinPkr = null, payoutType = 'weekly') {
  const isMonthly = String(payoutType || 'weekly').toLowerCase() === 'monthly';
  if (isMonthly && !window.ZY_WHITENOISE_ACCESS) {
    toast('Monthly (30/5) {W} route access is currently disabled.', 'error');
    return;
  }
  const typeKey = isMonthly ? 'monthly' : 'weekly';
  const modalTitle = isMonthly ? 'Withdraw Monthly {W} (PKR)' : 'Withdraw Weekly (PKR)';

  let minPayoutPkr = isMonthly ? 1 : (passedMinPkr != null ? Number(passedMinPkr) : 100);
  if (!isMonthly && passedMinPkr == null) {
    try {
      const settings = await apiFetch('/api/settings');
      if (settings?.min_payout_pkr != null) minPayoutPkr = Number(settings.min_payout_pkr);
      else if (settings?.min_payout != null) minPayoutPkr = Number(settings.min_payout);
    } catch (e) { console.warn('Client settings fetch error:', e); }
  }

  const stSaved = window._zyClientWithdrawState || {};
  let sessionSaved = {};
  try { sessionSaved = JSON.parse(sessionStorage.getItem('admin_user') || '{}'); } catch (_) {}
  let savedMethodRaw = String(
    stSaved.savedMethod ||
    (window.CLIENT_USER && (CLIENT_USER.saved_payment_method || CLIENT_USER.payment_method)) ||
    sessionSaved.saved_payment_method || sessionSaved.payment_method || ''
  ).trim();
  let savedOwnerRaw = String(
    stSaved.savedAccountOwner ||
    (window.CLIENT_USER && (CLIENT_USER.saved_account_owner || CLIENT_USER.account_owner || CLIENT_USER.account_title)) ||
    sessionSaved.saved_account_owner || sessionSaved.account_owner || ''
  ).trim();
  let savedDetails = String(
    stSaved.savedWallet ||
    (window.CLIENT_USER && (CLIENT_USER.saved_wallet || CLIENT_USER.wallet || CLIENT_USER.iban || CLIENT_USER.account_number)) ||
    sessionSaved.saved_wallet || sessionSaved.wallet || sessionSaved.iban || sessionSaved.account_number || ''
  ).trim();

  if (!savedOwnerRaw || !savedDetails) {
    try {
      const me = await apiFetch('/api/auth/me', { silent: true }).catch(() => null);
      if (me) {
        if (!savedMethodRaw) savedMethodRaw = String(me.saved_payment_method || me.payment_method || '').trim();
        if (!savedOwnerRaw) savedOwnerRaw = String(me.saved_account_owner || me.account_owner || me.account_title || '').trim();
        if (!savedDetails) savedDetails = String(me.saved_wallet || me.wallet || me.iban || me.account_number || '').trim();
        if (window.CLIENT_USER && (savedOwnerRaw || savedDetails)) {
          CLIENT_USER.saved_payment_method = savedMethodRaw || CLIENT_USER.saved_payment_method;
          CLIENT_USER.saved_account_owner = savedOwnerRaw || CLIENT_USER.saved_account_owner;
          CLIENT_USER.saved_wallet = savedDetails || CLIENT_USER.saved_wallet;
        }
      }
    } catch (_) {}
  }

  const baseMethods = ['Bank Transfer (IBAN)', 'JazzCash', 'Easypaisa', 'SadaPay / NayaPay'];
  const matchedMethod = baseMethods.find(m => m.toLowerCase() === savedMethodRaw.toLowerCase())
    || (savedMethodRaw ? savedMethodRaw : 'Bank Transfer (IBAN)');
  const methodOptions = baseMethods.includes(matchedMethod) ? baseMethods : [matchedMethod, ...baseMethods];
  const defaultAmt = Number(currentBalPkr || 0).toFixed(2);
  const lockWeeklyCombined = !isMonthly;
  const hasBoundAccount = Boolean(savedOwnerRaw && savedDetails);

  zyModal(modalTitle, `
    <div style="background:var(--sp-bg-subtle,#f8fafc);border:1px solid var(--sp-border,#e2e8f0);border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <span style="color:var(--sp-text-muted,#64748b);">Available (PKR):</span>
        <strong style="color:#059669;font-size:15px;font-variant-numeric:tabular-nums;">Rs. ${Number(currentBalPkr).toLocaleString('en-US', { maximumFractionDigits: 2 })} PKR</strong>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="color:var(--sp-text-muted,#64748b);">${isMonthly ? 'Withdraw Schedule:' : 'Weekly Target:'}</span>
        <strong style="font-variant-numeric:tabular-nums;">${isMonthly ? '5th–8th Window · Paid on 8th (No Minimum)' : 'Rs. ' + zyFmtMoney(Number(minPayoutPkr), 2) + ' PKR'}</strong>
      </div>
    </div>
    <div class="form-group" style="margin-bottom:12px;">
      <label class="zy-lbl" style="font-weight:600;">Amount (PKR) *</label>
      <input type="number" id="cpr-amount" class="zy-input" style="width:100%;height:38px;${lockWeeklyCombined ? 'opacity:0.85;font-weight:700;cursor:not-allowed;' : ''}" step="0.01" min="${minPayoutPkr}" max="${Math.max(minPayoutPkr, currentBalPkr)}" value="${defaultAmt}" ${lockWeeklyCombined ? 'readonly' : ''}>
    </div>
    ${hasBoundAccount ? `
      <div id="cpr-bound-summary" style="background:#ecfdf5;border:1px solid #86efac;border-radius:8px;padding:11px 13px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:800;color:#065f46;"><i class="fas fa-shield-check"></i> Bound Payout Account</span>
          <button type="button" id="cpr-change-acc-btn" onclick="zyToggleClientAccountEdit()" style="background:#fff;border:1px solid #86efac;color:#047857;border-radius:6px;padding:3px 9px;font-size:11.5px;font-weight:700;cursor:pointer;">
            <i class="fas fa-pen"></i> Change Account
          </button>
        </div>
        <div style="display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:12.5px;color:#0f172a;">
          <span style="color:#475569;">Method:</span><strong>${zyEsc(matchedMethod)}</strong>
          <span style="color:#475569;">Owner Name:</span><strong>${zyEsc(savedOwnerRaw)}</strong>
          <span style="color:#475569;">Account / IBAN:</span><strong style="font-family:monospace;word-break:break-all;">${zyEsc(savedDetails)}</strong>
        </div>
      </div>
    ` : ''}
    <div id="cpr-account-fields-wrap" style="${hasBoundAccount ? 'display:none;border:1px dashed #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:10px;background:#f8fafc;' : ''}">
      <div class="form-group" style="margin-bottom:12px;">
        <label class="zy-lbl" style="font-weight:600;">Payment Method *</label>
        <select id="cpr-method" class="zy-input" style="width:100%;height:38px;" onchange="zyUpdateClientMethodHint()">
          ${methodOptions.map(m => `<option value="${zyEsc(m)}" ${m === matchedMethod ? 'selected' : ''}>${zyEsc(m)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group" style="margin-bottom:12px;">
        <label class="zy-lbl" style="font-weight:600;">Account Owner Name * <span style="font-size:11px;font-weight:500;color:#64748b;">(Account Holder / Title)</span></label>
        <input type="text" id="cpr-owner-name" class="zy-input" style="width:100%;height:38px;" value="${zyEsc(savedOwnerRaw)}" placeholder="Exact Account Owner / Holder Full Name" required>
      </div>
      <div class="form-group" style="margin-bottom:${hasBoundAccount ? '4px' : '12px'};">
        <label class="zy-lbl" id="cpr-wallet-lbl" style="font-weight:600;">Account Number / IBAN *</label>
        <input type="text" id="cpr-wallet" class="zy-input" style="width:100%;height:38px;" value="${zyEsc(savedDetails)}" placeholder="03001234567 or Bank IBAN (PK...)" required>
      </div>
    </div>
    <div class="form-group" style="margin-bottom:8px;">
      <label class="zy-lbl" style="font-weight:600;">Notes (Optional)</label>
      <input type="text" id="cpr-notes" class="zy-input" style="width:100%;height:38px;" placeholder="${isMonthly ? 'Monthly withdraw' : 'Weekly withdraw'}">
    </div>
  `, `
    <button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
    <button class="sp-btn-primary" id="btn-submit-cpr" onclick="zySubmitClientPayout(${minPayoutPkr}, ${currentBalPkr}, '${typeKey}')"><i class="fas fa-paper-plane"></i> Withdraw</button>
  `);
  if (typeof window.zyUpdateClientMethodHint === 'function') window.zyUpdateClientMethodHint();
};

window.zySubmitClientPayout = async function(minPayoutPkr, currentBalPkr, payoutType = 'weekly') {
  const isMonthly = String(payoutType || 'weekly').toLowerCase() === 'monthly';
  const typeKey = isMonthly ? 'monthly' : 'weekly';
  const amt = parseFloat(document.getElementById('cpr-amount')?.value);
  const method = document.getElementById('cpr-method')?.value;
  const account_owner = document.getElementById('cpr-owner-name')?.value.trim() || '';
  const wallet = document.getElementById('cpr-wallet')?.value.trim() || '';
  const notes = document.getElementById('cpr-notes')?.value.trim();

  if (isNaN(amt) || amt <= 0) { toast('Please enter a valid PKR payout amount', 'error'); return; }
  if (!isMonthly && amt < minPayoutPkr) { toast(`Payment low. Minimum payout is Rs. ${zyFmtMoney(minPayoutPkr, 2)} PKR`, 'error'); return; }
  if (amt > currentBalPkr + 0.01) { toast(`Amount cannot exceed available ${isMonthly ? 'Monthly {W}' : 'Weekly (API)'} balance of Rs. ${zyFmtMoney(currentBalPkr, 2)} PKR`, 'error'); return; }
  const accErr = window.zyValidateClientPayoutAccount(method, account_owner, wallet);
  if (accErr) { toast(accErr, 'error'); return; }

  const btn = document.getElementById('btn-submit-cpr');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }

  try {
    const res = await apiFetch('/api/payout-requests', {
      method: 'POST',
      body: JSON.stringify({
        amount: amt,
        currency: 'PKR',
        payout_type: typeKey,
        method,
        account_owner,
        wallet,
        notes,
        role: 'Client',
        client_id: CLIENT_ID
      })
    });
    if (res && (res.id || res.success)) {
      try {
        const nextMethod = res.saved_payment_method || method;
        const nextOwner = res.saved_account_owner || account_owner;
        const nextWallet = res.saved_wallet || wallet;
        if (window._zyClientWithdrawState) {
          window._zyClientWithdrawState.savedMethod = nextMethod;
          window._zyClientWithdrawState.savedAccountOwner = nextOwner;
          window._zyClientWithdrawState.savedWallet = nextWallet;
        }
        if (typeof CLIENT_USER !== 'undefined' && CLIENT_USER) {
          CLIENT_USER.payment_method = nextMethod;
          CLIENT_USER.saved_payment_method = nextMethod;
          CLIENT_USER.account_owner = nextOwner;
          CLIENT_USER.saved_account_owner = nextOwner;
          CLIENT_USER.wallet = nextWallet;
          CLIENT_USER.saved_wallet = nextWallet;
          if (String(nextMethod).toLowerCase().includes('bank') || String(nextMethod).toLowerCase().includes('iban')) {
            CLIENT_USER.iban = nextWallet;
          }
          window.CLIENT_USER = CLIENT_USER;
          sessionStorage.setItem('admin_user', JSON.stringify(CLIENT_USER));
        }
      } catch (_) {}
      closeModal();
      toast(`${isMonthly ? 'Monthly {W}' : 'Weekly (API)'} PKR payout request submitted & account saved`, 'success');
      const curPg = String(document.body?.dataset?.zyPage || '').toLowerCase();
      if (curPg === 'wn-dashboard' && typeof window.pgClientWnDashboard === 'function') {
        window.pgClientWnDashboard();
      } else if (curPg === 'wn-payments' && typeof window.pgClientWnPayments === 'function') {
        window.pgClientWnPayments();
      } else if (curPg === 'dashboard' && typeof window.pgDashboard === 'function') {
        window.pgDashboard();
      } else {
        pgClientPaymentRequests();
      }
    } else {
      toast(res?.error || 'Failed to submit payout request', 'error');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Withdraw'; }
    }
  } catch (err) {
    toast(err.message || 'Error submitting payout request', 'error');
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-paper-plane"></i> Withdraw'; }
  }
};

window._zyClCprTab = 'pending';
window._zyClCprCustomDate = false;
window._zyClCprListCache = [];

function zyClCprCurWeekBounds() {
  const now = new Date();
  const off = (now.getUTCDay() + 6) % 7;
  const curMon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - off));
  const prevMon = new Date(curMon.getTime() - 7 * 86400000);
  const prevSun = new Date(prevMon.getTime() + 6 * 86400000);
  return { from: prevMon.toISOString().slice(0, 10), to: prevSun.toISOString().slice(0, 10) };
}

function zyClPayoutWeekBoundsForRow(r) {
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

async function pgClientPaymentRequestsLoad(ws) {
  const effWs = ws || (window.ZyWorkspace && window.ZyWorkspace.isWhitenoise() ? 'whitenoise' : 'main');
  const body = document.getElementById('cpr-body');
  if (!body) return;
  body.innerHTML = `<div class="zy-loading">Loading…</div>`;
  const list = zyList(await apiFetch(`/api/payout-requests?client_id=${CLIENT_ID}&workspace=${effWs}&limit=200`));
  window._zyClCprListCache = list;
  window._zyClCprTab = (window._zyClCprTab === 'paid' || window._zyClCprTab === 'vouchers') ? window._zyClCprTab : 'pending';
  window._zyClCprCustomDate = false;
  zyClRenderPayoutHistory();
  if (window.ZyPayoutReceiptModal && typeof window.ZyPayoutReceiptModal.checkUnseenOnBoot === 'function') {
    setTimeout(() => window.ZyPayoutReceiptModal.checkUnseenOnBoot(), 120);
  }
  if (window.HumexNotifications && typeof window.HumexNotifications.refresh === 'function') {
    window.HumexNotifications.refresh(true);
  }
}

window.zyClFilterPayoutTab = function(tab) {
  window._zyClCprTab = (tab === 'paid' || tab === 'vouchers') ? tab : 'pending';
  zyClRenderPayoutHistory();
};

window.zyClResetPayoutDates = function() {
  const wk = zyClCprCurWeekBounds();
  const f = document.getElementById('cpr-cl-from');
  const t = document.getElementById('cpr-cl-to');
  if (f) f.value = `${wk.from} 00:00:00`;
  if (t) t.value = `${wk.to} 23:59:59`;
  window._zyClCprCustomDate = false;
  zyClRenderPayoutHistory();
};

window.zyClRenderPayoutHistory = function() {
  const body = document.getElementById('cpr-body');
  if (!body) return;
  const fx = Number(window._zyClientFx || 280);
  const allList = window._zyClCprListCache || [];
  const tab = (window._zyClCprTab === 'paid' || window._zyClCprTab === 'vouchers') ? window._zyClCprTab : 'pending';
  const wk = zyClCprCurWeekBounds();
  const customDate = Boolean(window._zyClCprCustomDate);
  const curFromVal = document.getElementById('cpr-cl-from')?.value || `${wk.from} 00:00:00`;
  const curToVal = document.getElementById('cpr-cl-to')?.value || `${wk.to} 23:59:59`;

  const matchesDefaultPaidWeek = (r) => {
    const paidYmd = String(r.paid_at || r.updated_at || '').replace('T', ' ').slice(0, 10);
    if (paidYmd && paidYmd >= wk.from && paidYmd <= wk.to) return true;
    const rowWk = zyClPayoutWeekBoundsForRow(r);
    if (rowWk) return rowWk.from >= wk.from && rowWk.from <= wk.to;
    const eff = String(r.timestamp || r.created || '').replace('T', ' ').slice(0, 10);
    return eff >= wk.from;
  };

  const isHeldReq = (r) => {
    const stLow = String(r?.status || '').trim().toLowerCase();
    return stLow === 'hold_pending' || Boolean(r?.is_hold_pending);
  };
  const visibleAll = allList.filter(r => !r.merged_into_payout_id && String(r.status || '').toLowerCase() !== 'reverted');
  const pendingList = visibleAll.filter(r => !['paid', 'completed'].includes(String(r.status || '').toLowerCase()) && !isHeldReq(r));
  const paidAllList = visibleAll.filter(r => ['paid', 'completed'].includes(String(r.status || '').toLowerCase()));
  const curWeekPaidList = paidAllList.filter(matchesDefaultPaidWeek);

  const filtered = visibleAll.filter(r => {
    const st = String(r.status || 'pending').toLowerCase();
    const isPaid = st === 'paid' || st === 'completed';
    if (tab === 'pending' && (isPaid || isHeldReq(r))) return false;
    if (tab === 'paid' && !isPaid) return false;
    const effTs = (isPaid && r.paid_at) ? r.paid_at : (r.timestamp || r.created || r.created_at || r.date);
    if (customDate) {
      const rowWk = zyClPayoutWeekBoundsForRow(r);
      const fromYmd = String(curFromVal || '').slice(0, 10);
      const toYmd = String(curToVal || '').slice(0, 10);
      if (rowWk) {
        if (fromYmd && rowWk.to < fromYmd) return false;
        if (toYmd && rowWk.from > toYmd) return false;
        return true;
      }
      const v = String(effTs || '').replace('T', ' ').slice(0, 19);
      if (curFromVal && v && v < curFromVal) return false;
      if (curToVal && v && v > curToVal) return false;
      return true;
    }
    if (tab === 'paid') {
      return matchesDefaultPaidWeek(r);
    }
    return true;
  });

  const rows = filtered.map(r => {
    const ts = r.timestamp || r.created || r.created_at || r.date;
    const reqTsStr = (ts || '').replace('T', ' ').slice(0, 19);
    const stLow = String(r.status || '').toLowerCase();
    const isPaid = stLow === 'paid' || stLow === 'completed';
    const isRejected = stLow === 'rejected';
    const statusClass = isPaid ? 'status-active' : (isRejected ? 'status-inactive' : 'status-pending');
    const statusLabel = isPaid ? 'PAID' : (r.status || 'Pending').toUpperCase();
    const isMonthlyReq = String(r.payout_type || '').toLowerCase() === 'monthly' || String(r.schedule || r.payterm || '').toLowerCase().includes('monthly');
    const rowWk = zyClPayoutWeekBoundsForRow(r);
    const covLabel = String(r.covered_weeks_label || '').trim();
    const skippedHolds = Array.isArray(r.held_weeks_skipped) ? r.held_weeks_skipped : [];
    const wkNote = covLabel
      ? `<div style="font-size:10px;color:#0f766e;margin-top:2px;font-weight:600;">${zyEsc(covLabel)}</div>`
      : (rowWk ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">Wk: ${zyEsc(rowWk.from)}→${zyEsc(rowWk.to)}</div>` : '');
    const holdSkipNote = skippedHolds.length > 0
      ? `<div style="font-size:10px;color:#b45309;margin-top:2px;"><i class="fas fa-pause-circle"></i> On Hold (skipped): ${skippedHolds.map(h => `${zyEsc(h.date_from)}→${zyEsc(h.date_to)}`).join(', ')}</div>`
      : '';
    const dateCellHtml = covLabel
      ? `<div><strong>${zyEsc(covLabel)}</strong></div>${holdSkipNote}${reqTsStr ? `<div style="font-size:10.5px;color:#64748b;">Req: ${zyEsc(reqTsStr)}</div>` : ''}`
      : (rowWk ? `<div><strong>${zyEsc(rowWk.from)} → ${zyEsc(rowWk.to)}</strong></div>${reqTsStr ? `<div style="font-size:10.5px;color:#64748b;">Req: ${zyEsc(reqTsStr)}</div>` : ''}` : zyEsc(reqTsStr || '—'));
    const cycleHtml = (isMonthlyReq
      ? `<span class="badge" style="background:#ede9fe;color:#5b21b6;font-weight:700;">Monthly {W}</span>`
      : `<span class="badge badge-blue" style="font-weight:700;">Weekly (API)</span>`) + wkNote;
    const isPkr = String(r.currency || '').toUpperCase() === 'PKR';
    const amtPkr = isPkr ? Number(r.amount || 0) : (Number(r.amount || 0) * (Number(r.fx_usd_to_pkr) || fx));
    const paidPkr = isPkr ? Number(r.paid_amount || r.amount || 0) : (Number(r.paid_amount || r.amount || 0) * (Number(r.fx_usd_to_pkr) || fx));
    const txText = isPaid ? '<span style="color:#059669;font-weight:700;">Cleared</span>' : '—';
    const proofBtn = r.proof_url
      ? ` <button type="button" class="btn btn-outline btn-xs" style="margin-left:6px;padding:2px 7px;font-size:11px;" onclick="window.zyPreviewPayoutProof && window.zyPreviewPayoutProof('${zyEsc(r.proof_url)}', 'Payment Proof')"><i class="fas fa-image"></i> Proof</button>`
      : '';
    const accOwner = String(r.account_owner || r.account_title || '').trim();
    const accWallet = String(r.wallet || r.address || '').trim();
    const accHtml = (accOwner || (accWallet && accWallet !== '—'))
      ? `<div style="display:flex;flex-direction:column;gap:3px;">
           ${accOwner ? `<div class="zy-wallet-copy-cell"><strong>${zyEsc(accOwner)}</strong><button type="button" class="zy-copy-mini-btn" data-copy="${zyEsc(accOwner)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)"><i class="far fa-copy"></i> Copy</button></div>` : ''}
           ${accWallet && accWallet !== '—' ? `<div class="zy-wallet-copy-cell"><span class="monospace" style="font-size:11.5px;color:#475569;">${zyEsc(accWallet)}</span><button type="button" class="zy-copy-mini-btn" data-copy="${zyEsc(accWallet)}" onclick="event.stopPropagation();window.zyCopyAccountBtn && window.zyCopyAccountBtn(this)"><i class="far fa-copy"></i> Copy</button></div>` : ''}
         </div>`
      : `<span class="monospace">—</span>`;

    return [
      { v: rowWk ? `${rowWk.from} ${reqTsStr}` : reqTsStr, h: dateCellHtml },
      { v: isMonthlyReq ? 'Monthly {W}' : 'Weekly (API)', h: cycleHtml },
      zyEsc(r.method || r.mode || 'Bank Transfer (IBAN)'),
      `<span class="zy-cl-rc-rate">Rs. ${zyFmtMoney(amtPkr, 2)}</span>`,
      { v: r.status || 'Pending', h: `<span class="badge ${statusClass}">${statusLabel}</span>` },
      { v: `${accOwner} ${accWallet}`.trim(), h: accHtml },
      isPaid ? `Rs. ${zyFmtMoney(paidPkr, 2)}` : '—',
      { v: isPaid ? 'Cleared' : 'Pending', h: `${txText}${proofBtn}` },
      zyEsc(r.notes || r.remarks || '—'),
      r.updated_at ? zyDateOnly(r.updated_at) : (r.paid_at ? zyDateOnly(r.paid_at) : (isPaid ? 'Paid' : '—')),
      {
        v: isPaid ? 'Receipt' : '',
        h: isPaid
          ? `<button type="button" class="btn btn-outline btn-xs" style="padding:3px 9px;font-size:11.5px;display:inline-flex;align-items:center;gap:4px;" onclick="window.zyClViewPayoutReceipt && window.zyClViewPayoutReceipt(${Number(r.id)})" title="Open Payout Receipt Popup"><i class="fas fa-receipt"></i> Receipt</button>`
          : '—'
      }
    ];
  });

  body.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-bottom:12px;margin-bottom:12px;border-bottom:1px solid var(--sp-border,#e2e8f0);">
      <div style="display:inline-flex;background:var(--sp-bg-surface,#f8fafc);border:1px solid var(--sp-border,#cbd5e1);border-radius:8px;padding:2px;flex-wrap:wrap;" id="cpr-cl-tabs">
        <button type="button" class="zy-crs-tab ${tab==='pending'?'active':''}" onclick="zyClFilterPayoutTab('pending')">Pending (${pendingList.length})</button>
        <button type="button" class="zy-crs-tab ${tab==='paid'?'active':''}" onclick="zyClFilterPayoutTab('paid')">Paid (${curWeekPaidList.length}${paidAllList.length > curWeekPaidList.length ? ' / ' + paidAllList.length : ''})</button>
        <button type="button" class="zy-crs-tab ${tab==='vouchers'?'active':''}" onclick="zyClFilterPayoutTab('vouchers')"><i class="fas fa-file-invoice"></i> Credit Notes / Vouchers</button>
      </div>
      ${tab === 'vouchers' ? '' : `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <input class="zy-input" id="cpr-cl-from" style="height:32px;width:140px;" value="${zyEsc(curFromVal)}" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)" title="Manual From Date (Previous Week default)">
        <input class="zy-input" id="cpr-cl-to" style="height:32px;width:140px;" value="${zyEsc(curToVal)}" onclick="if(window.zyOpenDatePicker)window.zyOpenDatePicker(this)" title="Manual To Date (Previous Week default)">
        <button type="button" class="btn btn-primary btn-xs" style="height:32px;padding:0 12px;" onclick="window._zyClCprCustomDate=true;zyClRenderPayoutHistory()">Filter</button>
        <button type="button" class="btn btn-outline btn-xs" style="height:32px;padding:0 10px;" onclick="zyClResetPayoutDates()" title="Reset to Previous Week">Reset</button>
      </div>`}
    </div>
    ${tab === 'vouchers' ? `<div id="ccn-body"><div class="zy-loading">Loading credit notes…</div></div>` : `<div id="cpr-cl-table-wrap"></div>`}`;

  if (tab === 'vouchers') {
    if (typeof pgClientCreditNotesLoad === 'function') pgClientCreditNotesLoad('main');
    return;
  }

  const wrap = document.getElementById('cpr-cl-table-wrap');
  if (wrap) {
    wrap.innerHTML = zyDT2('dt-cpr', {
      cols: ['Date', 'Cycle', 'Method', 'Amount (PKR)', 'Status', 'Account Owner & Number', 'Paid (PKR)', 'Clearance', 'Remarks', 'Updated On', 'Receipt'],
      rows,
      sort: 0,
      dir: -1
    });
    zy2Render('dt-cpr');
  }
};

window.zyClViewPayoutReceipt = async function(id) {
  const pid = Number(id || 0);
  if (!pid) return;
  const r = (window._zyClCprListCache || []).find(x => Number(x.id) === pid);
  const fx = Number(window._zyClientFx || 280);
  const buildLocal = (row) => {
    if (!row) return null;
    const isPkr = String(row.currency || 'PKR').toUpperCase() === 'PKR';
    const amtPkr = isPkr ? Number(row.paid_amount_pkr ?? row.amount_pkr ?? row.paid_amount ?? row.amount ?? 0) : (Number(row.amount || 0) * (Number(row.fx_usd_to_pkr) || fx));
    const rowWk = zyClPayoutWeekBoundsForRow(row);
    const dFrom = rowWk ? rowWk.from : String(row.tracked_week_start || row.paid_at || row.timestamp || '').slice(0, 10);
    const dTo = rowWk ? rowWk.to : String(row.tracked_week_end || row.paid_at || row.timestamp || '').slice(0, 10);
    return {
      id: Number(row.id),
      payout_id: Number(row.id),
      recipient_role: 'client',
      recipient_username: String(row.username || row.user || window.CLIENT_NAME || window.CURRENT_USERNAME || 'Client').trim(),
      currency: String(row.currency || 'PKR').toUpperCase(),
      amount: Number(row.amount || 0),
      amount_pkr: amtPkr,
      gross_amount_pkr: Number(row.gross_amount_pkr ?? row.amount_pkr ?? row.amount ?? 0),
      net_amount_pkr: amtPkr,
      subscription_deduction_total_pkr: Number(row.subscription_deduction_total_pkr || 0),
      subscription_deductions: Array.isArray(row.subscription_deductions) ? row.subscription_deductions : [],
      date_from: dFrom,
      date_to: dTo,
      date_range: (dFrom && dTo) ? `${dFrom} to ${dTo}` : (dFrom || dTo || '—'),
      method: String(row.method || row.mode || 'Direct Transfer').trim(),
      account_owner: String(row.account_owner || row.account_title || '').trim(),
      wallet: String(row.wallet || row.address || '').trim(),
      txid: String(row.txid || row.transaction_id || 'Settled').trim(),
      proof_url: String(row.proof_url || ''),
      paid_at: String(row.paid_at || row.timestamp || ''),
      brand_name: (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.site_name) || 'HUMAX SMS',
      receipt_seen: row.receipt_seen !== false
    };
  };

  let receiptObj = buildLocal(r);
  let alreadySeen = r ? (r.receipt_seen !== false) : true;
  try {
    const res = await apiFetch(`/api/payout-requests/${pid}/receipt`);
    if (res && res.receipt) {
      receiptObj = res.receipt;
      alreadySeen = res.receipt_seen !== false;
    }
  } catch (_) {}

  if (!receiptObj) {
    toast('Payout receipt details not available', 'error');
    return;
  }
  if (window.ZyPayoutReceiptModal && typeof window.ZyPayoutReceiptModal.open === 'function') {
    window.ZyPayoutReceiptModal.open(receiptObj, { isReopen: true, alreadySeen, skipMarkSeen: alreadySeen });
  } else if (window.ZyPayoutReceiptModal && typeof window.ZyPayoutReceiptModal.enqueue === 'function') {
    window.ZyPayoutReceiptModal.enqueue(receiptObj);
  }
};

/* ═══ CLIENT NOTIFICATIONS CENTER (Live Role-Aware Engine) ═══ */
async function pgClientNotifications() {
  if (window.HumexNotifications && typeof window.HumexNotifications.renderPage === 'function') {
    window.HumexNotifications.renderPage('page-content');
    return;
  }
  const c = document.getElementById('page-content');
  zyCrumb(['Notifications']);
  c.innerHTML = `<div class="card zy-panel"><div class="card-body zy-panel-body" style="text-align:center;padding:48px 20px;">Loading Notifications...</div></div>`;
}

async function pgClientNotificationsLoad() {
  if (window.HumexNotifications) return window.HumexNotifications.refresh();
}
window.zyClientMarkSingleRead = async function(id) {
  if (window.HumexNotifications) return window.HumexNotifications.markSingleRead(id);
};
window.zyClientMarkAllRead = async function() {
  if (window.HumexNotifications) return window.HumexNotifications.markAllRead();
};
window.zyClientWipeNotifications = async function() {
  if (window.HumexNotifications) return window.HumexNotifications.clearAll();
};

/* ── Apps Links Directory (Client View — 25–1500/Page · Apps/Websites · Checked) ─ */
let _clientAppLinksTab = 'latest';
let _clientAppLinksData = [];
let _clientAppLinksQuery = '';
let _clientAppLinksPage = 1;
let _clientAppLinksLimit = (() => {
  try {
    const v = parseInt(localStorage.getItem('client_applinks_limit') || '20', 10);
    return [20, 50, 100, 250, 500, 1000, 1500].includes(v) ? v : 20;
  } catch (_) { return 20; }
})();
let _clientAppLinksMeta = { total: 0, filtered_total: 0, page: 1, limit: 20, total_pages: 1, all_count: 0, apps_count: 0, websites_count: 0, checked_count: 0, latest_count: 0 };
let _clientAppLinksSearchTimer = null;

function _clientSafeUrl(raw) {
  const s = String(raw || '').trim();
  return /^https?:\/\//i.test(s) ? s : '#';
}

async function pgAppLinks(tabOverride, pageOverride) {
  if (tabOverride) {
    const nextTab = tabOverride === 'links' ? 'all' : tabOverride;
    if (nextTab !== _clientAppLinksTab) {
      _clientAppLinksTab = nextTab;
      _clientAppLinksPage = 1;
    }
  }
  if (pageOverride != null) {
    _clientAppLinksPage = Math.max(1, Number(pageOverride) || 1);
  }
  const c = document.getElementById('page-content');
  if (!c) return;

  if (!document.getElementById('client-applinks-body')) {
    const me = await apiFetch('/api/auth/me', { silent: true }).catch(() => null);
    if (me && typeof window.zyRefreshWhitenoiseNav === 'function') window.zyRefreshWhitenoiseNav(me);
    if (!me || !me.app_links_access) {
      try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
      c.innerHTML = '';
      if (typeof window.loadPage === 'function') window.loadPage('dashboard');
      return;
    }

    c.innerHTML = `
      <div class="zy-card" style="padding:16px 18px;">
        <div class="zy-applinks-tabbar" style="flex-wrap:wrap;gap:8px;">
          <button type="button" id="cl-al-tab-latest" class="zy-applinks-tab" onclick="pgAppLinks('latest', 1)">
            <i class="fas fa-bolt"></i> Latest (<span id="cl-al-cnt-latest">0</span>)
          </button>
          <button type="button" id="cl-al-tab-apps" class="zy-applinks-tab" onclick="pgAppLinks('apps', 1)">
            <i class="fas fa-mobile-screen-button"></i> Apps (<span id="cl-al-cnt-apps">0</span>)
          </button>
          <button type="button" id="cl-al-tab-websites" class="zy-applinks-tab" onclick="pgAppLinks('websites', 1)">
            <i class="fas fa-globe"></i> Websites (<span id="cl-al-cnt-websites">0</span>)
          </button>
          <button type="button" id="cl-al-tab-all" class="zy-applinks-tab" onclick="pgAppLinks('all', 1)">
            <i class="fas fa-table-cells"></i> All (<span id="cl-al-cnt-all">0</span>)
          </button>
          <button type="button" id="cl-al-tab-checked" class="zy-applinks-tab is-checked-tab" onclick="pgAppLinks('checked', 1)">
            <i class="fas fa-check-double"></i> Checked (<span id="cl-al-cnt-checked">0</span>)
          </button>
          <div style="margin-left:auto;min-width:210px;">
            <input type="search" id="client-applinks-search" class="zy-input" placeholder="Search apps or websites…" value="${zyEsc(_clientAppLinksQuery)}" oninput="zyClientFilterAppLinks(this.value)" style="margin:0;padding:7px 10px;">
          </div>
        </div>
        <div id="client-applinks-body"></div>
      </div>
    `;
  }

  await zyLoadClientAppLinksPage();
}
window.pgAppLinks = pgAppLinks;

async function zyLoadClientAppLinksPage() {
  const host = document.getElementById('client-applinks-body');
  if (!host) return;
  const ui = window.ZyInstantUi;

  ['latest', 'apps', 'websites', 'all', 'checked'].forEach(t => {
    const el = document.getElementById(`cl-al-tab-${t}`);
    if (el) el.classList.toggle('active', _clientAppLinksTab === t);
  });

  const hasExisting = Boolean(host.querySelector('.zy-applinks-tbl'));
  if (!hasExisting) {
    host.innerHTML = `<div style="padding:30px;text-align:center;color:var(--text-muted,#64748b);font-size:13px;"><i class="fas fa-spinner fa-spin" style="margin-right:6px;"></i>Loading…</div>`;
  }

  const doLoad = async () => {
    const qs = new URLSearchParams({
      tab: _clientAppLinksTab || 'latest',
      page: String(_clientAppLinksPage || 1),
      limit: String(_clientAppLinksLimit || 20)
    });
    if (_clientAppLinksQuery.trim()) qs.set('search', _clientAppLinksQuery.trim());

    const res = await apiFetch('/api/app-links?' + qs.toString(), { silent: true }).catch(() => null);
    _clientAppLinksData = Array.isArray(res?.data) ? res.data : [];
    _clientAppLinksMeta = {
      total: Number(res?.total || 0),
      filtered_total: Number(res?.filtered_total ?? res?.total ?? _clientAppLinksData.length),
      page: Number(res?.page || _clientAppLinksPage || 1),
      limit: Number(res?.limit || _clientAppLinksLimit || 20),
      total_pages: Number(res?.total_pages || 1),
      all_count: Number(res?.all_count ?? res?.total ?? 0),
      apps_count: Number(res?.apps_count || 0),
      websites_count: Number(res?.websites_count || 0),
      checked_count: Number(res?.checked_count || 0),
      latest_count: Number(res?.latest_count || 0)
    };
    _clientAppLinksPage = _clientAppLinksMeta.page;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('cl-al-cnt-latest', _clientAppLinksMeta.latest_count.toLocaleString());
    setTxt('cl-al-cnt-apps', _clientAppLinksMeta.apps_count.toLocaleString());
    setTxt('cl-al-cnt-websites', _clientAppLinksMeta.websites_count.toLocaleString());
    setTxt('cl-al-cnt-all', _clientAppLinksMeta.all_count.toLocaleString());
    setTxt('cl-al-cnt-checked', _clientAppLinksMeta.checked_count.toLocaleString());

    zyRenderClientAppLinksBody();
  };

  if (hasExisting && ui) {
    await ui.refreshKeepContent(host, doLoad);
  } else {
    await doLoad();
  }
}

window.zyClientAppLinksGoPage = function(p) {
  _clientAppLinksPage = Math.max(1, Number(p) || 1);
  zyLoadClientAppLinksPage();
};

window.zyClientAppLinksSetLimit = function(val) {
  const n = Math.max(1, Math.min(2000, parseInt(val, 10) || 20));
  _clientAppLinksLimit = n;
  _clientAppLinksPage = 1;
  try { localStorage.setItem('client_applinks_limit', String(n)); } catch (_) {}
  zyLoadClientAppLinksPage();
};

window.zyClientFilterAppLinks = function(q) {
  _clientAppLinksQuery = String(q || '');
  clearTimeout(_clientAppLinksSearchTimer);
  _clientAppLinksSearchTimer = setTimeout(() => {
    _clientAppLinksPage = 1;
    zyLoadClientAppLinksPage();
  }, 240);
};

window.zyClientToggleAppLinkCheck = async function(id, nextChecked, btnEl) {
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
      setTimeout(() => zyLoadClientAppLinksPage(), nextChecked ? 180 : 0);
    } else if (tr && nextChecked) {
      tr.classList.remove('is-checked-row');
    }
    return;
  }
  const { result: res } = await ui.withRowAction(btnEl, doReq, {
    lockKey: `cl-al-chk-${id}`,
    optimisticPatch: () => { if (tr) tr.classList.toggle('is-checked-row', Boolean(nextChecked)); },
    rollbackPatch: () => { if (tr) tr.classList.toggle('is-checked-row', !nextChecked); }
  });
  if (res && res.success) {
    toast(nextChecked ? 'Marked Checked — moved to Checked tab.' : 'Moved back to active list.', nextChecked ? 'warning' : 'success');
    if (tr) await ui.patchRowOut(tr, 180);
    await zyLoadClientAppLinksPage();
  }
};

window.zyClientBulkCheckPageAppLinks = async function(nextChecked) {
  const ids = _clientAppLinksData.map(x => Number(x.id)).filter(n => Number.isFinite(n) && n > 0);
  if (!ids.length) return;
  const ui = window.ZyInstantUi;
  const run = async () => apiFetch('/api/app-links/check-toggle', {
    method: 'POST',
    body: JSON.stringify({ ids, checked: Boolean(nextChecked) })
  });
  const res = ui ? (await ui.withRowAction(null, run, { lockKey: 'cl-al-bulk-chk' })).result : await run();
  if (res && res.success) {
    toast(nextChecked ? `Marked ${ids.length} item(s) Checked.` : `Unchecked ${ids.length} item(s).`, 'success');
    await zyLoadClientAppLinksPage();
  }
};

function zyRenderClientAppLinksBody() {
  const host = document.getElementById('client-applinks-body');
  if (!host) return;
  const isCheckedTab = _clientAppLinksTab === 'checked';
  const items = _clientAppLinksData;
  const limitSelectTop = typeof window.zyRenderAppLinksLimitSelect === 'function'
    ? window.zyRenderAppLinksLimitSelect({ limit: _clientAppLinksLimit, onLimitFn: 'zyClientAppLinksSetLimit', id: 'cl-al-top-limit' })
    : '';

  if (!items.length) {
    const emptyMsg = isCheckedTab
      ? 'No Checked items yet. Click <strong>Unchecked</strong> on any App or Website to mark it red and move it here.'
      : (_clientAppLinksMeta.all_count || _clientAppLinksMeta.checked_count ? 'No matching links found.' : 'No apps allowed by your Agent yet.');
    host.innerHTML = `
      <div class="zy-al-toolbar"><div class="zy-al-toolbar-left">${limitSelectTop}</div></div>
      <div class="zy-empty" style="padding:36px;">${emptyMsg}</div>
    `;
    return;
  }

  const offset = (_clientAppLinksMeta.page - 1) * _clientAppLinksMeta.limit;
  const pagerHtml = typeof window.zyRenderAppLinksPager === 'function'
    ? window.zyRenderAppLinksPager({
        page: _clientAppLinksMeta.page,
        totalPages: _clientAppLinksMeta.total_pages,
        total: _clientAppLinksMeta.filtered_total,
        limit: _clientAppLinksMeta.limit,
        onPageFn: 'zyClientAppLinksGoPage',
        onLimitFn: 'zyClientAppLinksSetLimit',
        idPrefix: 'cl-al'
      })
    : '';

  host.innerHTML = `
    <div class="zy-al-toolbar">
      <div class="zy-al-toolbar-left">
        ${limitSelectTop}
        <span style="font-size:12px;color:var(--text-muted,#64748b);">
          Showing <strong>${items.length.toLocaleString()}</strong> of <strong>${_clientAppLinksMeta.filtered_total.toLocaleString()}</strong>
        </span>
      </div>
      <div class="zy-al-toolbar-right">
        ${isCheckedTab
          ? `<button type="button" class="zy-al-check-btn is-checked" onclick="zyClientBulkCheckPageAppLinks(false)"><i class="fas fa-rotate-left"></i> Uncheck Page (${items.length})</button>`
          : `<button type="button" class="zy-al-check-btn" onclick="zyClientBulkCheckPageAppLinks(true)"><i class="fas fa-check-double"></i> Check Page (${items.length})</button>`}
      </div>
    </div>
    <div class="zy-applinks-tbl-wrap">
      <table class="zy-dt zy-applinks-tbl zy-applinks-excel">
        <thead>
          <tr>
            <th style="width:58px;text-align:center;">#</th>
            <th style="width:26%;">Name</th>
            <th style="width:102px;text-align:center;">Type</th>
            <th>Link</th>
            <th style="width:132px;text-align:center;">Checked / Unchecked</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((it, idx) => {
            const href = _clientSafeUrl(it.url);
            const rawUrl = String(it.url || '').trim();
            const isApp = it.item_type === 'app';
            const isChecked = Boolean(it.is_checked || isCheckedTab);
            return `
              <tr class="${isChecked ? 'is-checked-row' : ''}">
                <td class="zy-applink-num-td"><span class="zy-applink-num">${(offset + idx + 1).toLocaleString()}</span></td>
                <td class="zy-applink-name-td">
                  <div class="zy-applink-name-line">
                    <span class="zy-applink-name-txt">${zyEsc(it.name || 'App Link')}</span>
                    ${(it.agent_latest || it.pinned_top) ? `<span class="zy-applink-top-tag">LATEST</span>` : ''}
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
                  <div class="zy-applink-url-wrap">
                    <a class="zy-applink-url-anchor" href="${zyEsc(href)}" target="_blank" rel="noopener noreferrer" title="${zyEsc(rawUrl)}">${zyEsc(rawUrl || href)}</a>
                    <div class="zy-applink-row-actions">
                      <button type="button" class="zy-applink-copy-btn" data-url="${zyEsc(rawUrl || href)}" onclick="zyCopyAppLinkUrl(this)" title="Copy Link"><i class="far fa-copy"></i> Copy</button>
                      <a class="zy-applink-open-btn" href="${zyEsc(href)}" target="_blank" rel="noopener noreferrer" title="Open Link"><i class="fas fa-arrow-up-right-from-square"></i> Open</a>
                    </div>
                  </div>
                </td>
                <td style="text-align:center;">
                  <button type="button" class="zy-al-check-btn ${isChecked ? 'is-checked' : ''}" onclick="zyClientToggleAppLinkCheck(${Number(it.id)}, ${isChecked ? 'false' : 'true'}, this)" title="${isChecked ? 'Click to Uncheck and restore' : 'Click to mark Checked (turns red & moves to Checked tab)'}">
                    <i class="fas fa-${isChecked ? 'check-square' : 'square'}"></i> ${isChecked ? 'Checked' : 'Unchecked'}
                  </button>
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

/* ═══ TOP 5 WEEKLY LEADERBOARD (CLIENT — STRICT CHAT-ID ANONYMOUS) ═══ */
window.zyHandleLeaderboardLiveUpdate = function (payload) {
  const root = document.getElementById('zy-client-leaderboard-root');
  if (!root || !payload) return;
  if (payload.type === 'client_leaderboard_updated') {
    pgTopLeaderboard({ silentReload: true });
  }
};

async function pgTopLeaderboard(opts = {}) {
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['Dashboard', 'Top 5 Leaderboard']);
  if (!opts.silentReload) {
    c.innerHTML = `<div class="zy-loading">Loading weekly leaderboard…</div>`;
  }
  try {
    const data = await apiFetch('/api/client/leaderboard');
    if (!data) return;

    if (data.visible === false) {
      if (typeof window.zySyncLeaderboardNav === 'function') window.zySyncLeaderboardNav(false);
      c.innerHTML = `
        <div class="zy-lb-card">
          <div class="zy-lb-empty">
            <i class="fas fa-eye-slash" style="font-size:22px;margin-bottom:8px;display:block;"></i>
            Top 5 Leaderboard is currently hidden by your Agent.
          </div>
        </div>`;
      if (typeof window.loadPage === 'function') {
        try { sessionStorage.setItem('client_current_page', 'dashboard'); } catch (_) {}
        setTimeout(() => { if (!window.ZY_LEADERBOARD_VISIBLE) window.loadPage('dashboard'); }, 50);
      }
      return;
    }

    const weekStart = zyEsc(data.week_start || '');
    const weekEnd = zyEsc(data.week_end || '');
    const top5 = Array.isArray(data.top5) ? data.top5.slice(0, 5) : [];
    const maxSms = Math.max(1, top5[0] ? Number(top5[0].total_sms || 0) : 0);

    const rowsHtml = !top5.length
      ? `<div class="zy-lb-empty">No working-week SMS leaderboard entries yet.</div>`
      : top5.map(r => {
          const pct = Number(r.total_sms || 0) > 0 ? Math.max(4, Math.round((Number(r.total_sms) / maxSms) * 100)) : 0;
          return `
            <div class="zy-lb-podium-row zy-lb-rank-${Number(r.rank)}">
              <div class="zy-lb-rank-num">#${Number(r.rank)}</div>
              <div class="zy-lb-id-col">
                <div class="zy-lb-id-main">
                  <span class="zy-lb-chat-id">${zyEsc(r.display_id)}</span>
                </div>
                <div class="zy-lb-bar-track">
                  <div class="zy-lb-bar-fill zy-lb-tier-${zyEsc(r.tier)}" style="width:${pct}%"></div>
                </div>
              </div>
              <div class="zy-lb-score-col">
                <div class="zy-lb-score-val">${Number(r.total_sms || 0).toLocaleString()} <span class="zy-lb-score-unit">SMS</span></div>
                <div class="zy-lb-score-sub">This week total</div>
              </div>
              <div class="zy-lb-tier-col">
                <span class="zy-lb-tier-label zy-lb-tier-${zyEsc(r.tier)}">${zyEsc(r.tier_label)}</span>
              </div>
            </div>`;
        }).join('');

    c.innerHTML = `
      <div id="zy-client-leaderboard-root" class="zy-lb-page">
        <div class="zy-lb-header">
          <div>
            <h1 class="zy-lb-title"><i class="fas fa-trophy zy-lb-trophy-ico"></i> This Week Top 5 Leaderboard</h1>
            <p class="zy-lb-subtitle">This week: <strong>${weekStart}</strong> to <strong>${weekEnd}</strong> (Mon–Sun UTC · Resets every Monday).</p>
          </div>
        </div>
        <div class="zy-lb-card">
          <div class="zy-lb-card-head">
            <div>
              <h2 class="zy-lb-card-title">Top 5 Members — This Week</h2>
              <div class="zy-lb-card-sub">Ranked automatically from high to low based on weekly SMS volume.</div>
            </div>
          </div>
          <div class="zy-lb-podium-list">${rowsHtml}</div>
        </div>
      </div>`;
  } catch (err) {
    c.innerHTML = `<div class="zy-lb-card"><div class="zy-lb-empty">Failed to load leaderboard: ${zyEsc(err?.message || 'Error')}</div></div>`;
  }
}

/* ═══ CLIENT WHITENOISE WORKSPACE PAGES ════════════════════ */
async function _zyClientGuardWnAccess() {
  if (window._zyAuthMeLoaded) {
    if (!window.ZY_WHITENOISE_ACCESS) {
      if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') window.ZyWorkspace.set('main', 'dashboard');
      return false;
    }
    return true;
  }
  try {
    const me = await apiFetch('/api/auth/me', { silent: true });
    if (typeof window.zyRefreshWhitenoiseNav === 'function') window.zyRefreshWhitenoiseNav(me);
    if (!me || !me.whitenoise_access) {
      if (window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') window.ZyWorkspace.set('main', 'dashboard');
      return false;
    }
    return true;
  } catch (_) {
    return Boolean(window.ZY_WHITENOISE_ACCESS);
  }
}

async function pgClientWnDashboard() {
  if (!(await _zyClientGuardWnAccess())) return;
  const _navSeq = window.zyGetNavSeq ? window.zyGetNavSeq() : 0;
  const c = document.getElementById('page-content');
  if (typeof zyUpdateBreadcrumb === 'function') zyUpdateBreadcrumb('wn-dashboard', 'Dashboard');
  zyCrumb(['Whitenoise', 'Dashboard']);
  try {
    const summary = await apiFetch('/api/whitenoise/dashboard-summary', { silent: true });
    if (window.zyIsNavStale && window.zyIsNavStale(_navSeq)) return;
    if (summary && Array.isArray(summary.latest_ranges)) {
      summary.latest_ranges = summary.latest_ranges.map(r => ({
        name: r.range_name || r.name || '—',
        prefix: r.prefix || '—',
        rateFormatted: r.rateFormatted || `Rs. ${zyFmtMoney(Number(r.client_rate_pkr ?? r.rate_pkr ?? r.rate ?? 2), 2)} PKR`
      }));
    }
    const mw = summary?.monthly_wallet || {};
    const availPkr = Number(mw.available_pkr || 0);
    if (typeof window.zyRenderWhitenoiseDashboard === 'function') {
      window.zyRenderWhitenoiseDashboard({
        containerId: 'page-content',
        roleLabel: 'Client',
        summary,
        paymentsPage: 'wn-payments',
        paymentsBtnLabel: 'Payments',
        onWithdraw: () => window.zyClientRequestPayoutModal(availPkr, 1, 'monthly'),
        chartId: 'zy-client-wn-7d-chart'
      });
    }
  } catch (err) {
    if (c) c.innerHTML = `<div class="zy-panel"><div class="zy-panel-body" style="padding:28px;text-align:center;">Whitenoise dashboard could not load. <button class="zy-gear" onclick="pgClientWnDashboard()">Retry</button></div></div>`;
  }
}

async function pgClientWnRanges() {
  if (!(await _zyClientGuardWnAccess())) return;
  return pgSmsRanges({ workspace: 'whitenoise' });
}

async function pgClientWnNumbers() {
  if (!(await _zyClientGuardWnAccess())) return;
  return pgMyNumbers({ workspace: 'whitenoise' });
}

async function pgClientWnCdr() {
  if (!(await _zyClientGuardWnAccess())) return;
  return pgCdr2({ workspace: 'whitenoise', defaultYesterday: true });
}

async function pgClientWnCreditNotes() {
  if (!(await _zyClientGuardWnAccess())) return;
  return pgClientCreditNotes({ workspace: 'whitenoise' });
}

async function pgClientWnPortal() {
  if (!(await _zyClientGuardWnAccess())) return;
  if (typeof window.zyRenderWhitenoisePortalPage === 'function') {
    return window.zyRenderWhitenoisePortalPage({ containerId: 'page-content', roleLabel: 'Client' });
  }
}

async function pgClientWnPayments() {
  if (!(await _zyClientGuardWnAccess())) return;
  const c = document.getElementById('page-content');
  zyCrumb(['Whitenoise', 'Payments']);

  let payInfo = null;
  let settings = {};
  try {
    const [balRes, pRes, stRes] = await Promise.all([
      apiFetch('/api/payments/balance?workspace=whitenoise').catch(() => null),
      apiFetch('/api/payments?workspace=whitenoise', { silent: true }).catch(() => null),
      apiFetch('/api/settings').catch(() => ({}))
    ]);
    payInfo = pRes || balRes || {};
    settings = stRes || {};
  } catch (_) {
    payInfo = {};
  }

  const fxRate = Number(settings?.usd_to_pkr_rate || payInfo?.usd_to_pkr_rate || window._zyClientFx || 280);
  window._zyClientFx = fxRate;
  const minPayoutPkr = 1;
  const mw = payInfo?.monthly_wallet || {};
  const m305 = payInfo?.monthly30_5 || {};
  const mc = payInfo?.monthly_cycle || mw?.monthly_cycle || {};

  const availPkr = Number(mw.available_pkr || 0);
  const heldPkr = Number(mw.held_pkr || 0);
  const pendingPkr = Number(mw.pending_pkr || 0);
  const paidPkr = Number(mw.paid_pkr || 0);
  const curMonthLabel = String(mw.current_month_label || mc.month_label || 'Current Month');
  const prevMonthLabel = String(mw.prev_month_label || 'Previous Month');
  const curEarnedPkr = Number(mw.current_month_earned_pkr || 0);
  const payoutDate = String(mw.payout_date || mc.payout_date || '8th of next month');
  const winOpen = Boolean(mw.withdraw_window_open ?? mc.withdraw_window_open);
  const canWithdraw = availPkr > 0 && winOpen;

  window._zyClientWithdrawState = {
    hasWnAccess: true,
    weeklyCanRequestNow: false,
    weeklyAvailPkr: 0,
    weeklyTargetPkr: 0,
    weeklyPrevUnpaidPkr: 0,
    weeklyReqWindowOpen: false,
    weeklyNextWinStart: '',
    weeklyNextWinEnd: '',
    monthlyCanRequestNow: canWithdraw,
    monthlyAvailPkr: availPkr,
    monthlyHeldPkr: heldPkr,
    minPayoutPkr,
    m305Clear: payoutDate,
    mcLabel: 'Monthly {W}',
    savedMethod: String(payInfo?.saved_payment_method || payInfo?.payment_method || CLIENT_USER?.saved_payment_method || CLIENT_USER?.payment_method || '').trim(),
    savedAccountOwner: String(payInfo?.saved_account_owner || payInfo?.account_owner || CLIENT_USER?.saved_account_owner || CLIENT_USER?.account_owner || '').trim(),
    savedWallet: String(payInfo?.saved_wallet || payInfo?.wallet || CLIENT_USER?.saved_wallet || CLIENT_USER?.wallet || CLIENT_USER?.iban || CLIENT_USER?.account_number || '').trim()
  };

  const wLabel = canWithdraw
    ? `Withdraw · Rs. ${zyFmtMoney(availPkr, 2)}`
    : (pendingPkr > 0 ? 'Withdraw Requested · Paid on 8th' : 'Withdraw Opens 5th–8th · Paid on 8th');

  c.innerHTML = `
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
      <div>
        <div class="page-title"><i class="fas fa-wallet" style="color:#0d9488;"></i> Payments</div>
        <div class="page-subtitle">1st–End Calendar Month PKR payouts · Withdraw 5th–8th · Paid on 8th (No Minimum Target).</div>
      </div>
      <button type="button" id="btn-client-wn-withdraw" class="sp-btn-primary" style="height:36px;padding:0 16px;font-size:13px;font-weight:700;border-radius:8px;display:inline-flex;align-items:center;gap:7px;background:${canWithdraw ? '#059669' : '#64748b'};border:none;color:#fff;cursor:${canWithdraw ? 'pointer' : 'not-allowed'};white-space:nowrap;" ${canWithdraw ? `onclick="zyClientRequestPayoutModal(${availPkr}, ${minPayoutPkr}, 'monthly')"` : 'disabled'}>
        <i class="fas fa-money-bill-transfer"></i> ${wLabel}
      </button>
    </div>

    <div class="zy-cl-pay-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:12px;margin-bottom:16px;">
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">${zyEsc(prevMonthLabel)} Ready</div>
        <div class="stat-value" style="color:${availPkr > 0 ? '#059669' : 'var(--sp-text-primary,#0f172a)'};">Rs. ${zyFmtMoney(availPkr, 2)}</div>
        <div class="stat-change">${canWithdraw ? 'Withdraw 5th–8th Open' : (availPkr > 0 ? 'Opens 5th–8th · Paid on 8th' : 'No completed balance yet')}</div>
      </div>
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">${zyEsc(curMonthLabel)} Earned (1st–End)</div>
        <div class="stat-value" style="color:#4f46e5;">Rs. ${zyFmtMoney(curEarnedPkr, 2)}</div>
        <div class="stat-change">Held: Rs. ${zyFmtMoney(heldPkr, 2)} · Paid ${zyEsc(payoutDate)}</div>
      </div>
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">Pending Withdraw</div>
        <div class="stat-value" style="color:${pendingPkr > 0 ? '#d97706' : 'var(--sp-text-primary,#0f172a)'};">Rs. ${zyFmtMoney(pendingPkr, 2)}</div>
        <div class="stat-change">${pendingPkr > 0 ? 'Paid on 8th' : 'No pending request'}</div>
      </div>
      <div class="sp-card" style="padding:14px 16px;border-radius:10px;">
        <div class="stat-label">Total Paid</div>
        <div class="stat-value" style="color:var(--sp-text-primary,#0f172a);">Rs. ${zyFmtMoney(paidPkr, 2)}</div>
        <div class="stat-change">Monthly {W}</div>
      </div>
    </div>

    <div class="zy-panel">
      <div class="zy-panel-head" style="display:flex;align-items:center;justify-content:space-between;">
        <span>Monthly {W} Payout History</span>
      </div>
      <div class="zy-panel-body" id="cpr-body"><div class="zy-loading">Loading…</div></div>
    </div>`;

  pgClientPaymentRequestsLoad('whitenoise');
}

/* ── router ─────────────────────────────────────────────────── */
(function zyHookClientPages() {
  const map = {
    'dashboard': () => pgDashboard(),
    'my-numbers': () => pgMyNumbers({ workspace: 'main' }),
    'sms-overview': () => pgSmsRanges({ workspace: 'main' }),
    'sms-ranges': () => pgSmsRanges({ workspace: 'main' }),
    'sms-ratecard': () => pgSmsRanges({ workspace: 'main' }),
    'my-sms': pgMySms,
    'cdr2': pgClientWnCdr,
    'my-earnings': () => { window._zyClCprTab = 'vouchers'; return pgClientPaymentRequests(); },
    'payout-requests': pgClientPaymentRequests,
    'my-balance': pgClientPaymentRequests,
    'news': pgClientNotifications,
    'notifications': pgClientNotifications,
    'live-chat': () => { if (window.HumexLiveChat) window.HumexLiveChat.renderPage('page-content'); },
    'live-access': () => { if (window.zyRenderLiveAccessPage) window.zyRenderLiveAccessPage({ role: 'client' }); },
    'app-links': pgAppLinks,
    'my-team': pgClientMyTeam,
    'sa-paid-history': () => { if (typeof window.pgSubAgentPaidHistory === 'function') window.pgSubAgentPaidHistory(); },
    'sa-my-payouts': () => { if (typeof window.pgSubAgentMyPayouts === 'function') window.pgSubAgentMyPayouts(); },
    'top-leaderboard': pgTopLeaderboard,
    'my-profile': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'details'); },
    'profile': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'details'); },
    'profile-security': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'security'); },
    '2fa': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', '2fa'); },
    'audit-logs': () => { if (window.HumexProfile) window.HumexProfile.render('page-content', 'audit'); },
    'wn-dashboard': pgClientWnDashboard,
    'wn-ranges': pgClientWnRanges,
    'wn-numbers': pgClientWnNumbers,
    'wn-cdr': pgClientWnCdr,
    'wn-payments': pgClientWnPayments,
    'wn-credit-notes': pgClientWnCreditNotes,
    'wn-portal': pgClientWnPortal
  };
  const prev = loadPage;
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
    if (window._zyAuthMeLoaded && (
      ((page === 'cdr2' || String(page || '').startsWith('wn-')) && !window.ZY_WHITENOISE_ACCESS) ||
      (page === 'app-links' && !window.ZY_APP_LINKS_ACCESS) ||
      (page === 'live-access' && !window.ZY_LIVE_ACCESS_ENABLED) ||
      (page === 'top-leaderboard' && !window.ZY_LEADERBOARD_VISIBLE) ||
      (page === 'my-team' && !window.ZY_IS_SUB_AGENT) ||
      (page === 'live-chat' && window.ZY_LIVE_CHAT_ENABLED === false)
    )) {
      if (String(page || '').startsWith('wn-') && window.ZyWorkspace && typeof window.ZyWorkspace.set === 'function') {
        window.ZyWorkspace.set('main', 'dashboard');
        return;
      }
      page = 'dashboard';
    }
    if (page !== 'my-team' && window._zyMyTeamTimer) {
      clearInterval(window._zyMyTeamTimer);
      window._zyMyTeamTimer = null;
    }
    if (page !== 'live-chat' && window.HumexLiveChat) window.HumexLiveChat.unmount();
    if (map[page]) {
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      document.getElementById('nav-' + page)?.classList.add('active');
      const bc = document.getElementById('breadcrumb');
      if (bc && typeof ZY_LABELS !== 'undefined') bc.textContent = ZY_LABELS[page] || bc.textContent || page;
      if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(page);
      if (window.zyCloseSidebar) window.zyCloseSidebar();
      window.scrollTo({ top: 0 });
      try { sessionStorage.setItem('client_current_page', page); } catch (e) {}
      map[page]();
      return;
    }
    prev(page);
    if (typeof zySyncAccordionActive === 'function') zySyncAccordionActive(page);
    if (window.zyCloseSidebar) window.zyCloseSidebar();
  };
})();

window._zyMyTeamPeriod = window._zyMyTeamPeriod || 'week';
window._zyMyTeamTab = window._zyMyTeamTab || 'payments';
window._zyMyTeamWeekStart = window._zyMyTeamWeekStart || '';

/* ═══ SUB-CLIENT PANEL: DASHBOARD, AGENT-STYLE PAYMENT TRACKER & PAYMENT REQUESTS ═══ */
function zySaFmtPkr(val) {
  const n = Number(val || 0);
  if (!Number.isFinite(n)) return 'Rs. 0';
  return 'Rs. ' + n.toLocaleString(undefined, { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
}

function zySaFmtDayCell(val, sms) {
  const n = Number(val || 0);
  const cnt = Number(sms || 0);
  if (n <= 0 && cnt <= 0) {
    return `<span style="color:#94a3b8;">—</span>`;
  }
  return `<div style="font-weight:700;font-size:11.5px;color:#0f172a;">${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div><div style="font-size:10px;color:#64748b;">${cnt} SMS</div>`;
}

function zySaEnsureTrackerStyles() {
  if (document.getElementById('zy-sa-cpt-styles')) return;
  const st = document.createElement('style');
  st.id = 'zy-sa-cpt-styles';
  st.textContent = `
    .zy-cpt-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;}
    .zy-cpt-header-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
    .zy-cpt-live-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;}
    .zy-cpt-pulse{width:7px;height:7px;border-radius:50%;background:#10b981;display:inline-block;}
    .zy-cpt-mode-tabs{display:inline-flex;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:9px;padding:3px;gap:2px;}
    .zy-cpt-mode-btn{border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;padding:6px 12px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;}
    .zy-cpt-mode-btn.active{background:#0f172a;color:#fff;}
    .zy-cpt-kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px;}
    .zy-cpt-kpi{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;border-left:4px solid #64748b;box-shadow:0 1px 2px rgba(15,23,42,.04);}
    .zy-cpt-kpi.is-green{border-left-color:#10b981;}
    .zy-cpt-kpi.is-blue{border-left-color:#3b82f6;}
    .zy-cpt-kpi.is-teal{border-left-color:#0ea5e9;}
    .zy-cpt-kpi.is-amber{border-left-color:#f59e0b;}
    .zy-cpt-kpi-lbl{font-size:11px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:.03em;}
    .zy-cpt-kpi-val{font-size:21px;font-weight:800;color:#0f172a;margin-top:4px;}
    .zy-cpt-kpi-sub{font-size:11.5px;color:#64748b;margin-top:3px;}
    .zy-cpt-box{background:#fff;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;margin-bottom:14px;box-shadow:0 1px 3px rgba(15,23,42,.04);}
    .zy-cpt-box.is-reached{border-color:#86efac;}
    .zy-cpt-box.is-tracking{border-color:#bfdbfe;}
    .zy-cpt-box-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 16px;background:#f8fafc;border-bottom:1px solid #e2e8f0;}
    .zy-cpt-box.is-reached .zy-cpt-box-head{background:#ecfdf5;border-bottom-color:#a7f3d0;}
    .zy-cpt-box.is-tracking .zy-cpt-box-head{background:#eff6ff;border-bottom-color:#bfdbfe;}
    .zy-cpt-box-title-wrap{display:flex;align-items:center;gap:10px;}
    .zy-cpt-box-icon{width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:15px;}
    .zy-cpt-box-icon.is-green{background:#d1fae5;color:#059669;}
    .zy-cpt-box-icon.is-blue{background:#dbeafe;color:#2563eb;}
    .zy-cpt-box-title{font-size:13.5px;font-weight:800;color:#0f172a;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
    .zy-cpt-box-sub{font-size:11.5px;color:#475569;margin-top:2px;}
    .zy-cpt-count-badge{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:20px;padding:0 7px;border-radius:999px;font-size:11px;font-weight:800;}
    .zy-cpt-count-badge.is-green{background:#059669;color:#fff;}
    .zy-cpt-count-badge.is-blue{background:#2563eb;color:#fff;}
    .zy-cpt-box-stat{text-align:right;}
    .zy-cpt-box-stat span{display:block;font-size:10.5px;font-weight:700;color:#64748b;text-transform:uppercase;}
    .zy-cpt-box-stat strong{font-size:16px;font-weight:800;}
    .zy-cpt-table-scroll{overflow-x:auto;}
    .zy-cpt-table{width:100%;border-collapse:collapse;font-size:12.5px;}
    .zy-cpt-table th{padding:9px 10px;background:#f8fafc;color:#475569;font-size:11px;font-weight:800;text-align:left;border-bottom:1px solid #e2e8f0;white-space:nowrap;}
    .zy-cpt-table td{padding:9px 10px;border-bottom:1px solid #f1f5f9;vertical-align:middle;}
    .zy-cpt-th-day,.zy-cpt-td-day{text-align:center;min-width:58px;}
    .zy-cpt-th-total,.zy-cpt-td-total{text-align:right;white-space:nowrap;}
    .zy-cpt-client-cell{display:flex;align-items:center;gap:9px;}
    .zy-cpt-avatar{width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;color:#fff;flex-shrink:0;}
    .zy-cpt-avatar.is-green{background:#059669;}
    .zy-cpt-avatar.is-blue{background:#2563eb;}
    .zy-cpt-client-name{font-weight:800;color:#0f172a;}
    .zy-cpt-client-sub{font-size:11px;color:#64748b;}
    .zy-cpt-badge{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700;white-space:nowrap;}
    .zy-cpt-badge.is-ready{background:#d1fae5;color:#065f46;border:1px solid #6ee7b7;}
    .zy-cpt-badge.is-pending{background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;}
    .zy-cpt-empty{display:flex;align-items:center;gap:12px;padding:24px 18px;color:#64748b;}
    .zy-cpt-empty i{font-size:22px;color:#94a3b8;}
    .zy-cpt-empty strong{display:block;color:#334155;font-size:13px;}
    .zy-cpt-empty span{font-size:12px;}
  `;
  document.head.appendChild(st);
}

window.pgSubAgentDashboard = async function() {
  zySaEnsureTrackerStyles();
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['Dashboard']);
  c.innerHTML = `<div class="zy-loading" style="padding:28px;">Loading Sub-Client Dashboard…</div>`;
  const [data, rateCardRes, appLinksRes] = await Promise.all([
    apiFetch('/api/client/sub-agent/overview?period=all', { silent: true }).catch(() => null),
    apiFetch('/api/client/rate-card?workspace=main', { silent: true }).catch(() => ({ ranges: [] })),
    apiFetch('/api/app-links?dashboard=1&limit=10', { silent: true }).catch(() => ({ data: [] }))
  ]);
  if (!data || !data.success) {
    c.innerHTML = `<div class="apx-card" style="padding:24px;color:#dc2626;font-weight:700;">${zyEsc(data?.error || 'Could not load Sub-Client dashboard.')}</div>`;
    return;
  }
  window._zyMyTeamData = data;
  const s = data.summary || {};
  const cw = data.current_week || {};
  const k = data.kpis || {};
  const kToday = k.today || { sms_count: 0, client_profit_pkr: 0, sub_agent_profit_pkr: 0, active_members: 0 };
  const kYest = k.yesterday || { sms_count: 0, client_profit_pkr: 0, sub_agent_profit_pkr: 0 };
  const k7 = k.last_7_days || { sms_count: 0, client_profit_pkr: 0, sub_agent_profit_pkr: 0 };
  const kMonth = k.this_month || { sms_count: 0, client_profit_pkr: 0, sub_agent_profit_pkr: 0 };
  const kYear = k.this_year || { sms_count: 0, client_profit_pkr: 0, sub_agent_profit_pkr: 0 };
  const startYmd = data.sub_agent_started_ymd || '';
  const targetPkr = Number(data.target_pkr || 0);
  const teamPays = Array.isArray(data.team_payments) ? data.team_payments : [];
  const holdPendingReqs = Array.isArray(data.hold_pending_requests) ? data.hold_pending_requests : [];
  const incomingPend = teamPays.filter(p => p.status === 'pending' || p.status === 'approved');
  const incomingPendSum = incomingPend.reduce((a, x) => a + Number(x.amount_pkr || 0), 0);
  const reqCombined = Number(s.requestable_combined_pkr || 0);
  const activeHoldPkr = Number(s.total_active_hold_pkr || 0);

  const fmtPkrRate = (val) => {
    if (typeof zyFmtMoney === 'function') return zyFmtMoney(val, 6);
    const n = Number(val);
    if (!Number.isFinite(n) || n === 0) return '0';
    return n.toFixed(6).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
  };

  const weeklyLabels = Array.isArray(k.weekly_labels) && k.weekly_labels.length === 7
    ? k.weekly_labels
    : Array.from({ length: 7 }, (_, i) => {
        const dt = new Date(Date.now() - (6 - i) * 86400000);
        return `${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][dt.getUTCDay()]} ${dt.getUTCDate()}`;
      });
  const weeklyTraffic = Array.isArray(k.weekly_traffic) && k.weekly_traffic.length === 7
    ? k.weekly_traffic
    : [0, 0, 0, 0, 0, 0, 0];

  const wtEarned = Number(cw.total_client_profit_pkr || 0);
  const wtRawPct = targetPkr > 0 ? Math.round((wtEarned / targetPkr) * 1000) / 10 : (wtEarned > 0 ? 100 : 0);
  const wtPct = Math.min(100, wtRawPct);
  const wtReached = targetPkr > 0 ? (wtEarned + 1e-6 >= targetPkr) : (wtEarned > 0);
  const wtMeta = [
    `${Number(cw.total_sms || 0).toLocaleString()} OTP`,
    `My Profit: ${zySaFmtPkr(cw.total_sub_agent_profit_pkr || 0)}`
  ];
  if (targetPkr > 0 && !wtReached) {
    wtMeta.push(`Left: ${zySaFmtPkr(Math.max(0, targetPkr - wtEarned))}`);
  }

  const holdPeriods = [];
  if (activeHoldPkr > 0.01) {
    holdPendingReqs.forEach(hp => {
      holdPeriods.push({
        rangeLabel: `${hp.client_username || 'Member'} · ${hp.hold_from || hp.week_start || ''} → ${hp.hold_to || hp.week_end || ''}`,
        amountText: zySaFmtPkr(hp.amount_pkr || 0),
        reason: hp.hold_reason || 'Active Payment Hold'
      });
    });
    if (!holdPeriods.length) {
      holdPeriods.push({ rangeLabel: 'Held Team Balance', amountText: zySaFmtPkr(activeHoldPkr), reason: 'Active Payment Hold' });
    }
  }

  const weeklyTarget = {
    title: 'Team Working Week (Mon–Sun)',
    rangeLabel: `${cw.week_start || ''} → ${cw.week_end || ''}${startYmd ? ` · Active Since ${startYmd}` : ''}`,
    primaryValue: zySaFmtPkr(wtEarned),
    targetLabel: targetPkr > 0 ? `/ ${zySaFmtPkr(targetPkr)}` : 'Mon–Sun',
    statusNote: `${Number(s.total_members || 0)} Team Member${Number(s.total_members || 0) === 1 ? '' : 's'}`,
    badgeText: wtReached ? 'Target Hit' : `${wtRawPct.toFixed(1)}%`,
    percent: wtPct,
    displayPercent: wtRawPct,
    reached: wtReached,
    metaItems: wtMeta,
    pendingStrip: reqCombined > 0.01 ? {
      label: 'Withdrawable Old Pending',
      amountText: zySaFmtPkr(reqCombined),
      tone: 'ready',
      tagText: 'Eligible',
      action: { label: 'Open Tracker', onclick: "loadPage('my-team')" }
    } : (incomingPend.length > 0 ? {
      label: 'Incoming Client Requests',
      amountText: zySaFmtPkr(incomingPendSum),
      tone: 'amber',
      tagText: `${incomingPend.length} Pending`,
      action: { label: 'Review', onclick: "loadPage('payout-requests')" }
    } : null),
    holdStrip: holdPeriods.length ? { totalText: zySaFmtPkr(activeHoldPkr), periods: holdPeriods } : null
  };

  const rawRanges = Array.isArray(rateCardRes?.ranges) ? rateCardRes.ranges : [];
  const latestRanges = rawRanges
    .filter(r => !r.is_whitenoise)
    .slice()
    .sort((a, b) => Number(b.my_rate_pkr ?? b.sub_agent_profit_pkr ?? 0) - Number(a.my_rate_pkr ?? a.sub_agent_profit_pkr ?? 0))
    .slice(0, 5)
    .map(r => {
      const cRate = Number(r.client_rate_pkr ?? r.rate ?? r.payout ?? 0);
      const myRate = Number(r.my_rate_pkr ?? r.sub_agent_profit_pkr ?? 0);
      return {
        name: r.range_name || r.name || r.country || '—',
        rateFormatted: `Client: Rs. ${fmtPkrRate(cRate)}`,
        dateAdded: `My Profit: Rs. ${fmtPkrRate(myRate)}`,
        isWn: false
      };
    });

  const appLinks = Array.isArray(appLinksRes?.data) ? appLinksRes.data.slice(0, 10) : [];
  const shortcuts = [
    { label: 'Payment Tracker', page: 'my-team', icon: 'fa-tower-broadcast', tone: 'blue' },
    { label: 'Client Requests', page: 'payout-requests', icon: 'fa-clock', tone: 'green' },
    { label: 'Paid History', page: 'sa-paid-history', icon: 'fa-circle-check', tone: 'blue' },
    { label: 'My Payouts', page: 'sa-my-payouts', icon: 'fa-wallet', tone: 'green' },
    { label: 'Ranges Rate Card', page: 'sms-overview', icon: 'fa-tags', tone: 'blue' },
    ...(window.ZY_APP_LINKS_ACCESS ? [{ label: 'Apps Links', page: 'app-links', icon: 'fa-link', tone: 'green' }] : [])
  ];

  if (typeof window.zyRenderUnifiedDashboard === 'function') {
    window.zyRenderUnifiedDashboard({
      containerId: 'page-content',
      roleLabel: 'Sub-Client',
      showQuickAccess: true,
      showLiveAccess: false,
      weeklyTarget,
      rangesRoute: 'sms-overview',
      reportsRoute: 'my-team',
      notificationsRoute: 'news',
      chartId: 'zy-subagent-week-chart',
      chartTodayTotal: Number(kToday.sms_count || 0),
      weeklyLabels,
      weeklyTraffic,
      hero: {
        label: 'Today Team OTP',
        value: Number(kToday.sms_count || 0),
        yesterday: Number(kYest.sms_count || 0),
        subtitle: `Team Earned: ${zySaFmtPkr(kToday.client_profit_pkr)} · Yesterday: ${Number(kYest.sms_count || 0).toLocaleString()} OTP`,
        icon: 'fa-bolt',
        page: 'my-team'
      },
      moneyCards: [
        {
          label: 'Today My Profit',
          value: zySaFmtPkr(kToday.sub_agent_profit_pkr || 0),
          sub: `Yesterday: ${zySaFmtPkr(kYest.sub_agent_profit_pkr || 0)} · Month: ${zySaFmtPkr(kMonth.sub_agent_profit_pkr || 0)}`,
          icon: 'fa-chart-line'
        },
        {
          label: 'Withdrawable (Eligible)',
          value: zySaFmtPkr(reqCombined),
          sub: `Pending Profit: ${zySaFmtPkr(s.commission_pending_pkr || 0)} · Hold: ${zySaFmtPkr(activeHoldPkr)}`,
          icon: 'fa-wallet'
        }
      ],
      shortcuts,
      volumes: [
        { label: 'Yesterday OTP', value: Number(kYest.sms_count || 0), page: 'my-team' },
        { label: 'Last 7 Days OTP', value: Number(k7.sms_count || 0), page: 'my-team' },
        { label: 'Monthly OTP', value: Number(kMonth.sms_count || 0), page: 'my-team' },
        { label: 'Yearly OTP', value: Number(kYear.sms_count || 0), page: 'my-team' }
      ],
      summaryTitle: 'Sub-Client Snapshot (PKR)',
      summaryRows: [
        { label: 'Today My Profit', value: zySaFmtPkr(kToday.sub_agent_profit_pkr || 0), icon: 'fa-bolt', page: 'my-team' },
        { label: 'Yesterday My Profit', value: zySaFmtPkr(kYest.sub_agent_profit_pkr || 0), icon: 'fa-calendar-day', page: 'my-team' },
        { label: 'Monthly My Profit', value: zySaFmtPkr(kMonth.sub_agent_profit_pkr || 0), icon: 'fa-calendar-days', page: 'sa-my-payouts' },
        { label: 'Team Pending Requests', value: `${incomingPend.length} (${zySaFmtPkr(incomingPendSum)})`, icon: 'fa-money-bill-transfer', page: 'payout-requests' }
      ],
      latestRanges,
      appLinks
    });
  }
};

window.zySaMarkReqPaid = function(memberId, reqId, username, amtPkr) {
  zyModal(`Mark Request #${Number(reqId)} Paid — ${zyEsc(username)}`, `
    <div style="font-size:12.5px;color:#334155;margin-bottom:10px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:10px 12px;">
      Marking this request <strong>Paid</strong> automatically updates it to <strong>Paid</strong> in your Agent's panel too (two-way sync).<br>
      Amount: <strong style="color:#047857;">${zySaFmtPkr(amtPkr)}</strong>
    </div>
    <label class="zy-lbl">Method</label>
    <input class="zy-input" id="zy-sa-mp-method" value="Direct Transfer">
    <label class="zy-lbl" style="margin-top:8px;">Transaction Reference / TXID (optional)</label>
    <input class="zy-input" id="zy-sa-mp-txid" placeholder="Reference / TXID">
    <label class="zy-lbl" style="margin-top:8px;">Note (optional)</label>
    <input class="zy-input" id="zy-sa-mp-note" placeholder="Settled via Sub-Client">
  `, `<button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
      <button class="zy-btn-blue" onclick="zySaConfirmMarkReqPaid(${Number(memberId)}, ${Number(reqId)}, ${Number(amtPkr)})"><i class="fas fa-check"></i> Confirm Paid</button>`);
};

window.zySaConfirmMarkReqPaid = async function(memberId, reqId, amtPkr) {
  const method = (document.getElementById('zy-sa-mp-method')?.value || '').trim();
  const txid = (document.getElementById('zy-sa-mp-txid')?.value || '').trim();
  const note = (document.getElementById('zy-sa-mp-note')?.value || '').trim();
  const res = await apiFetch(`/api/client/sub-agent/team-member/${memberId}/mark-paid`, {
    method: 'POST',
    body: JSON.stringify({ payout_request_id: reqId, amount_pkr: amtPkr, method, txid, note })
  });
  if (res && res.success) {
    closeModal();
    toast(`Request #${reqId} marked Paid (synced with Agent)!`, 'success');
    const cur = String(document.body?.dataset?.zyPage || sessionStorage.getItem('client_current_page') || '');
    if (cur === 'sa-paid-history' && typeof window.pgSubAgentPaidHistory === 'function') window.pgSubAgentPaidHistory();
    else if (typeof window.pgSubAgentPayments === 'function') window.pgSubAgentPayments();
  } else {
    toast(res?.error || 'Could not mark request paid.', 'error');
  }
};

window.zySaPrintTeamReceipt = function(id) {
  const list = Array.isArray(window._zyMyTeamData?.team_payments) ? window._zyMyTeamData.team_payments : [];
  const r = list.find(x => Number(x.id) === Number(id));
  if (!r) return;
  const siteName = (window.__BRAND_SETTINGS__ && window.__BRAND_SETTINGS__.site_name) || 'HUMAX SMS';
  const html = `<html><head><title>Receipt #${Number(r.id)}</title><style>body{font-family:Arial,sans-serif;padding:28px;max-width:620px;margin:0 auto;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:10px;border-bottom:1px solid #e2e8f0;text-align:left;font-size:13px}th{background:#f8fafc;color:#475569}</style></head><body><h2>${zyEsc(siteName)} — Client Payout Receipt</h2><p>Receipt #${Number(r.id)} · Status: <strong>PAID</strong> · Paid By: <strong>${zyEsc(r.paid_by_role || 'Agent')}</strong></p><table><tr><th>Client</th><th>Week</th><th>Method</th><th>Account / Wallet</th><th>TXID</th></tr><tr><td>${zyEsc(r.client_username || '—')}</td><td>${zyEsc(r.week_start || '—')}${r.week_end ? ` → ${zyEsc(r.week_end)}` : ''}</td><td>${zyEsc(r.method || '—')}</td><td>${zyEsc(r.wallet || '—')}</td><td>${zyEsc(r.txid || 'Paid')}</td></tr></table><h3 style="text-align:right;color:#059669;margin-top:18px;">Paid: ${zySaFmtPkr(r.amount_pkr)}</h3></body></html>`;
  if (typeof zyPrintHtml === 'function') zyPrintHtml(html);
};

// Dedicated Sidebar Page: Client Payment Requests (Pending & Hold Pending ONLY)
window.pgSubAgentPayments = async function() {
  zySaEnsureTrackerStyles();
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['PAYMENTS', 'Client Requests']);
  c.innerHTML = `<div class="zy-loading" style="padding:28px;">Loading Client Requests…</div>`;
  const data = await apiFetch('/api/client/sub-agent/overview?period=all', { silent: true });
  if (!data || !data.success) {
    c.innerHTML = `<div class="apx-card" style="padding:24px;color:#dc2626;font-weight:700;">${zyEsc(data?.error || 'Could not load Client Requests.')}</div>`;
    return;
  }
  window._zyMyTeamData = data;
  const s = data.summary || {};
  const teamPays = Array.isArray(data.team_payments) ? data.team_payments : [];
  const holdPendingReqs = Array.isArray(data.hold_pending_requests) ? data.hold_pending_requests : [];
  const activePendTeam = teamPays.filter(p => p.status === 'pending' || p.status === 'approved');
  const paidTeamCount = teamPays.filter(p => p.status === 'paid' || p.status === 'completed').length;
  const tab = window._zySaPayTab === 'hold_pending' ? 'hold_pending' : 'team_pending';

  window.zySaSetPayTab = function(t) {
    window._zySaPayTab = t === 'hold_pending' ? 'hold_pending' : 'team_pending';
    window.pgSubAgentPayments();
  };

  const renderReqTable = (list, isHold) => {
    if (!list.length) {
      return `<div class="zy-cpt-empty"><i class="fas fa-circle-check"></i><div><strong>${isHold ? 'No Hold Pending requests' : 'No pending client requests'}</strong><span>${isHold ? 'Held weeks stay locked here until released by your Agent.' : 'Incoming client payout requests will appear here automatically.'}</span></div></div>`;
    }
    return `<div class="zy-cpt-table-scroll"><table class="zy-cpt-table"><thead><tr>
      <th>ID</th><th>Client</th><th>Week</th><th>Method &amp; Account</th><th style="text-align:right;">Amount</th><th>Status</th><th style="text-align:right;">Action</th>
    </tr></thead><tbody>${list.map(p => `
      <tr>
        <td>#${Number(p.id)}</td>
        <td style="font-weight:800;color:#0f172a;">${zyEsc(p.client_username || '')}</td>
        <td style="white-space:nowrap;font-size:11.5px;">${zyEsc(p.week_start || '—')}${p.week_end ? ` → ${zyEsc(p.week_end)}` : ''}</td>
        <td style="font-size:11.5px;"><strong>${zyEsc(p.method || '—')}</strong>${p.account_owner ? `<div>${zyEsc(p.account_owner)}</div>` : ''}${p.wallet ? `<div class="monospace" style="color:#64748b;">${zyEsc(p.wallet)}</div>` : ''}</td>
        <td style="text-align:right;font-weight:800;color:#0f172a;">${zySaFmtPkr(p.amount_pkr)}</td>
        <td>${isHold
          ? `<span class="zy-cpt-badge" style="background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;"><i class="fas fa-lock"></i> Hold Pending</span>${(p.hold_from || p.hold_to) ? `<div style="font-size:10px;color:#b91c1c;margin-top:2px;">${zyEsc(p.hold_from || '')}→${zyEsc(p.hold_to || '')}</div>` : ''}${p.hold_reason ? `<div style="font-size:10px;color:#92400e;">${zyEsc(p.hold_reason)}</div>` : ''}`
          : `<span class="zy-cpt-badge is-pending"><i class="fas fa-clock"></i> Pending</span>`}</td>
        <td style="text-align:right;white-space:nowrap;">${!isHold
          ? `<button type="button" class="btn btn-success btn-xs" onclick="zySaMarkReqPaid(${Number(p.client_id)}, ${Number(p.id)}, '${zyEsc(p.client_username || '')}', ${Number(p.amount_pkr || 0)})"><i class="fas fa-check"></i> Mark Paid</button>`
          : `<span style="font-size:11px;color:#92400e;font-weight:700;">Locked</span>`}</td>
      </tr>`).join('')}</tbody></table></div>`;
  };

  c.innerHTML = `
    <div class="zy-cpt-header">
      <div>
        <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:19px;font-weight:800;color:#0f172a;">
          <span><i class="fas fa-clock" style="color:#d97706;"></i> Client Payment Requests</span>
        </div>
        <div class="page-subtitle" style="font-size:12.5px;color:#64748b;">
          Two-way synced with your Agent — marking any request Paid updates both panels instantly. Held weeks stay locked in Hold Pending.
        </div>
      </div>
      <div class="zy-cpt-header-controls">
        <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('sa-paid-history')"><i class="fas fa-circle-check"></i> Paid History (${paidTeamCount})</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('sa-my-payouts')"><i class="fas fa-wallet"></i> My Payouts</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="pgSubAgentPayments()"><i class="fas fa-rotate"></i> Refresh</button>
      </div>
    </div>

    <div class="zy-cpt-kpi-grid">
      <div class="zy-cpt-kpi is-blue">
        <div class="zy-cpt-kpi-lbl">Payable Pending Requests</div>
        <div class="zy-cpt-kpi-val">${activePendTeam.length}</div>
        <div class="zy-cpt-kpi-sub">Total: ${zySaFmtPkr(activePendTeam.reduce((a, x) => a + Number(x.amount_pkr || 0), 0))}</div>
      </div>
      <div class="zy-cpt-kpi is-amber">
        <div class="zy-cpt-kpi-lbl">Hold Pending (Locked)</div>
        <div class="zy-cpt-kpi-val" style="color:#b91c1c;">${holdPendingReqs.length}</div>
        <div class="zy-cpt-kpi-sub">Total: ${zySaFmtPkr(holdPendingReqs.reduce((a, x) => a + Number(x.amount_pkr || 0), 0))}</div>
      </div>
      <div class="zy-cpt-kpi is-green">
        <div class="zy-cpt-kpi-lbl">Withdrawable (Old Pending)</div>
        <div class="zy-cpt-kpi-val" style="color:#059669;">${zySaFmtPkr(s.total_targetable_team_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">Free non-held balance</div>
      </div>
      <div class="zy-cpt-kpi is-teal">
        <div class="zy-cpt-kpi-lbl">Cleared (Paid History)</div>
        <div class="zy-cpt-kpi-val" style="color:#0284c7;">${paidTeamCount}</div>
        <div class="zy-cpt-kpi-sub"><a href="javascript:void(0)" onclick="loadPage('sa-paid-history')" style="color:#0284c7;font-weight:700;">Open Paid History &rarr;</a></div>
      </div>
    </div>

    <div class="zy-cpt-box">
      <div class="zy-cpt-box-head" style="justify-content:flex-start;gap:8px;">
        <button type="button" class="btn btn-sm" style="${tab === 'team_pending' ? 'background:#0f172a;color:#fff;' : 'background:#fff;color:#334155;border:1px solid #cbd5e1;'}font-weight:700;" onclick="zySaSetPayTab('team_pending')">Pending (${activePendTeam.length})</button>
        <button type="button" class="btn btn-sm" style="${tab === 'hold_pending' ? 'background:#b91c1c;color:#fff;' : 'background:#fff;color:#b91c1c;border:1px solid #fca5a5;'}font-weight:700;" onclick="zySaSetPayTab('hold_pending')">Hold Pending (${holdPendingReqs.length})</button>
      </div>
      ${tab === 'team_pending' ? renderReqTable(activePendTeam, false) : renderReqTable(holdPendingReqs, true)}
    </div>
  `;
};

// Dedicated Sidebar Page: Paid History (mirrors Agent Panel Paid records!)
window.pgSubAgentPaidHistory = async function() {
  zySaEnsureTrackerStyles();
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['PAYMENTS', 'Paid History']);
  c.innerHTML = `<div class="zy-loading" style="padding:28px;">Loading Paid History…</div>`;
  const data = await apiFetch('/api/client/sub-agent/overview?period=all', { silent: true });
  if (!data || !data.success) {
    c.innerHTML = `<div class="apx-card" style="padding:24px;color:#dc2626;font-weight:700;">${zyEsc(data?.error || 'Could not load Paid History.')}</div>`;
    return;
  }
  window._zyMyTeamData = data;
  const teamPays = (Array.isArray(data.team_payments) ? data.team_payments : []).filter(p => p && !p.merged_into_payout_id && (p.status === 'paid' || p.status === 'completed'));
  const members = Array.isArray(data.members) ? data.members : [];
  const cw = data.current_week || {};
  const wkFrom = cw.week_start || '';
  const wkTo = cw.week_end || '';
  const paidThisWk = teamPays.filter(p => {
    const py = String(p.paid_at || p.created_at || '').slice(0, 10);
    return wkFrom && wkTo && py >= wkFrom && py <= wkTo;
  });
  const paidThisWkSum = paidThisWk.reduce((a, x) => a + Number(x.amount_pkr || 0), 0);
  const paidAllSum = teamPays.reduce((a, x) => a + Number(x.amount_pkr || 0), 0);
  const byMeCount = teamPays.filter(p => String(p.paid_by_role || '').toLowerCase() === 'sub-agent').length;
  const byAgentCount = teamPays.length - byMeCount;

  const clientOpts = Array.from(new Set([...members.map(m => m.username), ...teamPays.map(p => p.client_username)].filter(Boolean))).sort();

  window.zySaRenderPaidHistoryRows = function() {
    const host = document.getElementById('zy-sa-paid-tbody');
    if (!host) return;
    const cf = String(document.getElementById('zy-sa-paid-client')?.value || '').toLowerCase();
    const q = String(document.getElementById('zy-sa-paid-search')?.value || '').trim().toLowerCase();
    const filtered = teamPays.filter(p => {
      if (cf && String(p.client_username || '').toLowerCase() !== cf) return false;
      if (q) {
        const hay = `${p.id} ${p.client_username} ${p.method} ${p.wallet} ${p.txid} ${p.paid_by_role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (!filtered.length) {
      host.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:24px;color:#64748b;">No paid client records match this filter.</td></tr>`;
      return;
    }
    host.innerHTML = filtered.map(p => {
      const paidDate = String(p.paid_at || p.created_at || '').replace('T', ' ').slice(0, 16);
      const isByMe = String(p.paid_by_role || '').toLowerCase() === 'sub-agent';
      return `
        <tr>
          <td>#${Number(p.id)}</td>
          <td style="font-weight:800;color:#0f172a;">${zyEsc(p.client_username || '—')}</td>
          <td style="white-space:nowrap;font-size:11.5px;">${zyEsc(p.week_start || '—')}${p.week_end ? ` → ${zyEsc(p.week_end)}` : ''}</td>
          <td style="font-size:11.5px;"><strong>${zyEsc(p.method || '—')}</strong>${p.account_owner ? `<div>${zyEsc(p.account_owner)}</div>` : ''}${p.wallet ? `<div class="monospace" style="color:#64748b;">${zyEsc(p.wallet)}</div>` : ''}</td>
          <td style="text-align:right;font-weight:800;color:#059669;">${zySaFmtPkr(p.amount_pkr)}</td>
          <td class="monospace" style="font-size:11.5px;">${zyEsc(p.txid || '—')}</td>
          <td><span class="zy-cpt-badge ${isByMe ? 'is-pending' : 'is-ready'}">${zyEsc(p.paid_by_role || 'Agent')}</span></td>
          <td style="white-space:nowrap;font-size:11.5px;color:#475569;">${zyEsc(paidDate || '—')}</td>
          <td style="text-align:right;"><button type="button" class="btn btn-outline btn-xs" onclick="zySaPrintTeamReceipt(${Number(p.id)})"><i class="fas fa-file-invoice"></i> Receipt</button></td>
        </tr>`;
    }).join('');
  };

  c.innerHTML = `
    <div class="zy-cpt-header">
      <div>
        <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:19px;font-weight:800;color:#0f172a;">
          <span><i class="fas fa-circle-check" style="color:#059669;"></i> Paid History (Client Payouts)</span>
        </div>
        <div class="page-subtitle" style="font-size:12.5px;color:#64748b;">
          Complete record of all cleared payouts for your team — synced two-way with your Agent.
        </div>
      </div>
      <div class="zy-cpt-header-controls">
        <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('payout-requests')"><i class="fas fa-clock"></i> Pending Requests</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="pgSubAgentPaidHistory()"><i class="fas fa-rotate"></i> Refresh</button>
      </div>
    </div>

    <div class="zy-cpt-kpi-grid">
      <div class="zy-cpt-kpi is-green">
        <div class="zy-cpt-kpi-lbl">Paid This Week</div>
        <div class="zy-cpt-kpi-val" style="color:#059669;">${zySaFmtPkr(paidThisWkSum)}</div>
        <div class="zy-cpt-kpi-sub">${paidThisWk.length} payout(s) (${zyEsc(wkFrom)}→${zyEsc(wkTo)})</div>
      </div>
      <div class="zy-cpt-kpi is-teal">
        <div class="zy-cpt-kpi-lbl">Total Paid (Since Start)</div>
        <div class="zy-cpt-kpi-val" style="color:#0284c7;">${zySaFmtPkr(paidAllSum)}</div>
        <div class="zy-cpt-kpi-sub">${teamPays.length} total cleared payout(s)</div>
      </div>
      <div class="zy-cpt-kpi is-blue">
        <div class="zy-cpt-kpi-lbl">Paid By Me (Sub-Client)</div>
        <div class="zy-cpt-kpi-val">${byMeCount}</div>
        <div class="zy-cpt-kpi-sub">Synced instantly to Agent</div>
      </div>
      <div class="zy-cpt-kpi is-amber">
        <div class="zy-cpt-kpi-lbl">Paid By Agent</div>
        <div class="zy-cpt-kpi-val">${byAgentCount}</div>
        <div class="zy-cpt-kpi-sub">Synced instantly here</div>
      </div>
    </div>

    <div class="zy-cpt-box is-reached">
      <div class="zy-cpt-box-head">
        <div class="zy-cpt-box-title-wrap">
          <div class="zy-cpt-box-icon is-green"><i class="fas fa-receipt"></i></div>
          <div>
            <div class="zy-cpt-box-title">Cleared Client Payouts <span class="zy-cpt-count-badge is-green">${teamPays.length}</span></div>
            <div class="zy-cpt-box-sub">Filter by client or search TXID / account number</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <select id="zy-sa-paid-client" class="zy-input" style="height:32px;width:155px;" onchange="zySaRenderPaidHistoryRows()">
            <option value="">All Clients</option>
            ${clientOpts.map(u => `<option value="${zyEsc(u)}">${zyEsc(u)}</option>`).join('')}
          </select>
          <input id="zy-sa-paid-search" class="zy-input" style="height:32px;width:185px;" placeholder="Search TXID, client..." oninput="zySaRenderPaidHistoryRows()">
        </div>
      </div>
      <div class="zy-cpt-table-scroll">
        <table class="zy-cpt-table">
          <thead><tr>
            <th>ID</th><th>Client</th><th>Week</th><th>Method &amp; Account</th><th style="text-align:right;">Paid (PKR)</th><th>TXID</th><th>Paid By</th><th>Paid Date</th><th style="text-align:right;">Receipt</th>
          </tr></thead>
          <tbody id="zy-sa-paid-tbody"></tbody>
        </table>
      </div>
    </div>
  `;
  window.zySaRenderPaidHistoryRows();
};

// Dedicated Sidebar Page: My Payouts (Sub-Agent's own payouts with Agent)
window.pgSubAgentMyPayouts = async function() {
  zySaEnsureTrackerStyles();
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['PAYMENTS', 'My Payouts']);
  c.innerHTML = `<div class="zy-loading" style="padding:28px;">Loading My Payouts…</div>`;
  const data = await apiFetch('/api/client/sub-agent/overview?period=all', { silent: true });
  if (!data || !data.success) {
    c.innerHTML = `<div class="apx-card" style="padding:24px;color:#dc2626;font-weight:700;">${zyEsc(data?.error || 'Could not load My Payouts.')}</div>`;
    return;
  }
  window._zyMyTeamData = data;
  const s = data.summary || {};
  const myPays = Array.isArray(data.my_payouts) ? data.my_payouts : [];
  const reqCombined = Number(s.requestable_combined_pkr || 0);

  c.innerHTML = `
    <div class="zy-cpt-header">
      <div>
        <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:19px;font-weight:800;color:#0f172a;">
          <span><i class="fas fa-wallet" style="color:#4f46e5;"></i> My Payouts (Sub-Client Settlement)</span>
        </div>
        <div class="page-subtitle" style="font-size:12.5px;color:#64748b;">
          Track your own profit settlements and submit eligible payout requests directly to your Agent.
        </div>
      </div>
      <div class="zy-cpt-header-controls">
        <button type="button" class="btn btn-sm" style="background:#059669;color:#fff;border:1px solid #047857;font-weight:700;${reqCombined <= 0 ? 'opacity:.5;cursor:not-allowed;' : ''}" ${reqCombined <= 0 ? 'disabled' : ''} onclick="zyMyTeamOpenRequestModal()"><i class="fas fa-paper-plane"></i> Request Eligible (${zySaFmtPkr(reqCombined)})</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="pgSubAgentMyPayouts()"><i class="fas fa-rotate"></i> Refresh</button>
      </div>
    </div>

    <div class="zy-cpt-kpi-grid">
      <div class="zy-cpt-kpi is-green">
        <div class="zy-cpt-kpi-lbl">Withdrawable (Eligible)</div>
        <div class="zy-cpt-kpi-val" style="color:#059669;">${zySaFmtPkr(reqCombined)}</div>
        <div class="zy-cpt-kpi-sub">Team ${zySaFmtPkr(s.requestable_team_pkr || 0)} + Profit ${zySaFmtPkr(s.requestable_commission_pkr || 0)}</div>
      </div>
      <div class="zy-cpt-kpi is-teal">
        <div class="zy-cpt-kpi-lbl">All-Time My Profit</div>
        <div class="zy-cpt-kpi-val" style="color:#0284c7;">${zySaFmtPkr(s.commission_all_time_earned_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">Since ${zyEsc(data.sub_agent_started_ymd || 'start date')}</div>
      </div>
      <div class="zy-cpt-kpi is-blue">
        <div class="zy-cpt-kpi-lbl">Paid to Me</div>
        <div class="zy-cpt-kpi-val">${zySaFmtPkr(s.commission_paid_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">${myPays.filter(p => ['paid', 'completed', 'approved'].includes(p.status)).length} settled record(s)</div>
      </div>
      <div class="zy-cpt-kpi is-amber">
        <div class="zy-cpt-kpi-lbl">Pending My Profit</div>
        <div class="zy-cpt-kpi-val" style="color:#b45309;">${zySaFmtPkr(s.commission_pending_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">${myPays.filter(p => p.status === 'pending').length} pending request(s)</div>
      </div>
    </div>

    <div class="zy-cpt-box">
      <div class="zy-cpt-box-head">
        <div class="zy-cpt-box-title-wrap">
          <div class="zy-cpt-box-icon is-blue"><i class="fas fa-file-invoice-dollar"></i></div>
          <div>
            <div class="zy-cpt-box-title">My Payout Records <span class="zy-cpt-count-badge is-blue">${myPays.length}</span></div>
            <div class="zy-cpt-box-sub">Includes team settlements and your own profit payouts</div>
          </div>
        </div>
      </div>
      ${myPays.length
        ? `<div class="zy-cpt-table-scroll"><table class="zy-cpt-table"><thead><tr><th>Date</th><th>Week</th><th>Status</th><th>Method</th><th>Note</th><th style="text-align:right;">Team Total</th><th style="text-align:right;">My Profit</th><th style="text-align:right;">Total</th></tr></thead><tbody>
            ${myPays.map(p => {
              const st = String(p.status || 'paid').toLowerCase();
              const cls = ['paid', 'completed', 'approved'].includes(st) ? 'is-ready' : 'is-pending';
              return `<tr>
                <td style="white-space:nowrap;">${zyEsc(String(p.created_at || '').slice(0, 16).replace('T', ' '))}</td>
                <td style="white-space:nowrap;">${zyEsc(p.week_start || '—')}</td>
                <td><span class="zy-cpt-badge ${cls}">${zyEsc(st.toUpperCase())}</span></td>
                <td>${zyEsc(p.method || '—')}</td>
                <td>${zyEsc(p.note || '—')}</td>
                <td style="text-align:right;">${zySaFmtPkr(p.team_total_pkr)}</td>
                <td style="text-align:right;color:#0284c7;font-weight:700;">${zySaFmtPkr(p.sub_agent_commission_pkr)}</td>
                <td style="text-align:right;font-weight:800;color:#059669;">${zySaFmtPkr(p.amount_pkr)}</td>
              </tr>`;
            }).join('')}</tbody></table></div>`
        : `<div class="zy-cpt-empty"><i class="fas fa-wallet"></i><div><strong>No Sub-Client payouts yet</strong><span>Submit a request from Eligible Withdrawable balances anytime.</span></div></div>`}
    </div>
  `;
};

async function pgClientMyTeam() {
  zySaEnsureTrackerStyles();
  if (window._zyMyTeamTimer) {
    clearInterval(window._zyMyTeamTimer);
    window._zyMyTeamTimer = null;
  }
  const c = document.getElementById('page-content');
  if (!c) return;
  zyCrumb(['PAYMENTS', 'Payment Tracker']);
  window._zyMyTeamMode = window._zyMyTeamMode === 'live' ? 'live' : 'old';
  c.innerHTML = `<div id="zy-my-team-body"><div class="zy-loading" style="padding:28px;">Loading Payment Tracker…</div></div>`;

  await zyMyTeamLoad(false);
  window._zyMyTeamTimer = setInterval(() => {
    const cur = String(document.body?.dataset?.zyPage || sessionStorage.getItem('client_current_page') || '');
    if (cur === 'my-team' && document.getElementById('zy-my-team-body')) {
      zyMyTeamLoad(true);
    } else if (window._zyMyTeamTimer) {
      clearInterval(window._zyMyTeamTimer);
      window._zyMyTeamTimer = null;
    }
  }, 15000);
}

window.zyMyTeamSwitchMode = function(mode) {
  window._zyMyTeamMode = mode === 'live' ? 'live' : 'old';
  if (window._zyMyTeamData) zyMyTeamRender(window._zyMyTeamData);
};

window.zyMyTeamSetWeek = function(ws) {
  window._zyMyTeamWeekStart = ws || '';
  zyMyTeamLoad(false);
};

window.zyMyTeamSetTab = function(t) {
  window._zyMyTeamTab = t;
  if (window._zyMyTeamData) zyMyTeamRender(window._zyMyTeamData);
};

window.zyMyTeamOpenRequestModal = function() {
  const data = window._zyMyTeamData;
  if (!data) return;
  const s = data.summary || {};
  const sw = data.selected_week || {};
  const reqTeam = Number(s.requestable_team_pkr || 0);
  const reqComm = Number(s.requestable_commission_pkr || 0);
  const reqTotal = Number(s.requestable_combined_pkr || 0);
  if (reqTotal <= 0) {
    toast('No targetable completed-week payment is available to request yet.', 'info');
    return;
  }
  zyModal('Request Targetable Payment', `
    <div style="font-size:12.5px;color:#334155;margin-bottom:10px;line-height:1.5;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:10px 12px;">
      Only <strong>Withdrawable (&ge; ${zySaFmtPkr(data.target_pkr)})</strong> non-held completed weeks are included. Held weeks stay safely isolated.<br>
      Team Payout: <strong>${zySaFmtPkr(reqTeam)}</strong><br>
      My Profit: <strong>${zySaFmtPkr(reqComm)}</strong><br>
      Total Request: <strong style="color:#047857;font-size:14px;">${zySaFmtPkr(reqTotal)}</strong>
    </div>
    <label class="zy-lbl">Method</label>
    <input class="zy-input" id="zy-mt-req-method" value="Bank / JazzCash / Easypaisa" placeholder="Transfer method">
    <label class="zy-lbl" style="margin-top:8px;">Note (optional)</label>
    <input class="zy-input" id="zy-mt-req-note" value="Targetable payout request (${zyEsc(sw.week_start || '')})" placeholder="Optional note">
  `, `<button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
      <button class="zy-btn-blue" onclick="zyMyTeamSubmitRequest()"><i class="fas fa-paper-plane"></i> Submit Request</button>`);
};

window.zyMyTeamSubmitRequest = async function() {
  const data = window._zyMyTeamData || {};
  const sw = data.selected_week || {};
  const method = (document.getElementById('zy-mt-req-method')?.value || '').trim();
  const note = (document.getElementById('zy-mt-req-note')?.value || '').trim();
  const res = await apiFetch('/api/client/sub-agent/request-payout', {
    method: 'POST',
    body: JSON.stringify({ week_start: sw.week_start || '', method, note, idempotency_key: `sar-${Date.now()}` })
  });
  if (res && res.success) {
    closeModal();
    toast('Targetable payout request sent to your Agent!', 'success');
    await zyMyTeamLoad(false);
  } else {
    toast(res?.error || 'Could not submit payout request.', 'error');
  }
};

window.zyMyTeamOpenMarkPaidModal = function(memberId, username, unpaidAmt) {
  const data = window._zyMyTeamData || {};
  const sw = data.selected_week || {};
  zyModal(`Mark Paid — ${zyEsc(username)}`, `
    <div style="font-size:12.5px;color:#475569;margin-bottom:10px;">
      Mark non-held withdrawable balance for <strong>${zyEsc(username)}</strong> as Paid. Syncs immediately with your Agent.
    </div>
    <label class="zy-lbl">Amount (PKR)</label>
    <input class="zy-input" type="number" step="0.01" min="0.01" id="zy-mt-mp-amt" value="${Number(unpaidAmt || 0).toFixed(2)}">
    <label class="zy-lbl" style="margin-top:8px;">Method</label>
    <input class="zy-input" id="zy-mt-mp-method" value="Direct Transfer" placeholder="Method">
    <label class="zy-lbl" style="margin-top:8px;">Note (optional)</label>
    <input class="zy-input" id="zy-mt-mp-note" value="Weekly payout (${zyEsc(sw.week_start || '')})" placeholder="Note">
  `, `<button class="zy-btn-grey" onclick="closeModal()">Cancel</button>
      <button class="zy-btn-blue" onclick="zyMyTeamSubmitMarkPaid(${Number(memberId)})">Confirm Paid</button>`);
};

window.zyMyTeamSubmitMarkPaid = async function(memberId) {
  const data = window._zyMyTeamData || {};
  const sw = data.selected_week || {};
  const amt = parseFloat(document.getElementById('zy-mt-mp-amt')?.value || '0');
  if (!amt || amt <= 0) { toast('Enter a valid PKR amount.', 'error'); return; }
  const method = (document.getElementById('zy-mt-mp-method')?.value || '').trim();
  const note = (document.getElementById('zy-mt-mp-note')?.value || '').trim();
  const res = await apiFetch(`/api/client/sub-agent/team-member/${memberId}/mark-paid`, {
    method: 'POST',
    body: JSON.stringify({ week_start: sw.week_start || '', amount_pkr: amt, method, note })
  });
  if (res && res.success) {
    closeModal();
    toast('Team member marked Paid (synced with Agent)!', 'success');
    await zyMyTeamLoad(false);
  } else {
    toast(res?.error || 'Could not mark member paid.', 'error');
  }
};

async function zyMyTeamLoad(silent = false) {
  const wsParam = window._zyMyTeamWeekStart ? `&week_start=${encodeURIComponent(window._zyMyTeamWeekStart)}` : '';
  const data = await apiFetch(`/api/client/sub-agent/overview?period=all${wsParam}`, { silent: true });
  const body = document.getElementById('zy-my-team-body');
  if (!body) return;
  if (!data || !data.success) {
    if (!silent) {
      body.innerHTML = `<div class="apx-card" style="padding:22px;color:#dc2626;font-weight:700;">${zyEsc(data?.error || 'Payment Tracker is not available for this account.')}</div>`;
    }
    return;
  }
  window._zyMyTeamData = data;
  zyMyTeamRender(data);
}

function zyMyTeamRender(data) {
  const body = document.getElementById('zy-my-team-body');
  if (!body) return;
  const mode = window._zyMyTeamMode === 'live' ? 'live' : 'old';
  const s = data.summary || {};
  const cw = data.current_week || {};
  const sw = data.selected_week || {};
  const cwDays = Array.isArray(cw.days) ? cw.days : [];
  const cwMembers = Array.isArray(cw.members) ? cw.members : [];
  const targMembers = Array.isArray(data.targetable_members) ? data.targetable_members : [];
  const holdMembers = Array.isArray(data.non_targetable_members) ? data.non_targetable_members : [];
  const holdPendingReqs = Array.isArray(data.hold_pending_requests) ? data.hold_pending_requests : [];
  const pendComm = Array.isArray(data.pending_commission_changes) ? data.pending_commission_changes : [];
  const targetPkr = Number(data.target_pkr || 0);
  const reqCombined = Number(s.requestable_combined_pkr || 0);
  const startYmd = data.sub_agent_started_ymd || '';

  const modeTabsHtml = `
    <div class="zy-cpt-mode-tabs" role="tablist" aria-label="Payment Tracker Mode">
      <button type="button" class="zy-cpt-mode-btn ${mode === 'live' ? 'active' : ''}" onclick="zyMyTeamSwitchMode('live')">
        <i class="fas fa-tower-broadcast"></i> Live Tracker (Current Week)
      </button>
      <button type="button" class="zy-cpt-mode-btn ${mode === 'old' ? 'active' : ''}" onclick="zyMyTeamSwitchMode('old')">
        <i class="fas fa-clock-rotate-left"></i> Old Pending (Withdrawable)
      </button>
    </div>`;

  const commNoticeHtml = pendComm.length
    ? `<div style="margin-bottom:14px;padding:10px 14px;border-radius:10px;border:1px solid #fcd34d;background:#fffbeb;color:#92400e;font-size:12.5px;">
        <div style="font-weight:800;margin-bottom:4px;"><i class="fas fa-calendar-check" style="margin-right:5px;"></i> Scheduled Share Changes (Next Working Week)</div>
        ${pendComm.map(pc => `<div style="font-size:12px;"><strong>${zyEsc(pc.range_name || 'Range #' + pc.range_id)}</strong>: Current ${Number(pc.current_share_pct ?? 0)}% &rarr; Next Week <strong>${Number(pc.next_week_share_pct ?? 0)}%</strong> (effective Mon ${zyEsc(pc.effective_from)})</div>`).join('')}
      </div>`
    : '';

  const holdBannerHtml = (holdPendingReqs.length || Number(s.total_active_hold_pkr || 0) > 0.01)
    ? `<div style="margin-bottom:14px;padding:12px 14px;border-radius:10px;background:#fffbeb;border:1.5px solid #f59e0b;">
        <div style="font-weight:800;font-size:13px;color:#92400e;margin-bottom:4px;">
          <i class="fas fa-pause-circle"></i> Active Hold: ${zySaFmtPkr(s.total_active_hold_pkr || 0)}
          ${holdPendingReqs.length ? ` · ${holdPendingReqs.length} Hold Pending Request${holdPendingReqs.length > 1 ? 's' : ''}` : ''}
        </div>
        <div style="font-size:11.5px;color:#78350f;">Held weeks stay locked here and NEVER block your other completed weeks (Week 1 + Week 3 combine cleanly as Withdrawable).</div>
        ${holdPendingReqs.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
          ${holdPendingReqs.map(hp => `<span class="zy-cpt-badge" style="background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;">Req #${Number(hp.id)} · ${zyEsc(hp.client_username || '')} · ${zySaFmtPkr(hp.amount_pkr)} (${zyEsc(hp.hold_from || hp.week_start || '')}→${zyEsc(hp.hold_to || hp.week_end || '')})</span>`).join('')}
        </div>` : ''}
      </div>`
    : '';

  if (mode === 'live') {
    const dayHeaders = cwDays.map(d => `<th class="zy-cpt-th-day">${zyEsc(d.label)}${d.is_today ? ' ★' : ''}<div style="font-weight:600;color:#94a3b8;font-size:9.5px;">${zyEsc(d.short_date || '')}</div></th>`).join('');
    body.innerHTML = `
      <div class="zy-cpt-header">
        <div>
          <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:19px;font-weight:800;color:#0f172a;">
            <span><i class="fas fa-tower-broadcast" style="color:#0284c7;"></i> Live Payment Tracker (Current Week)</span>
            <span class="zy-cpt-live-chip"><span class="zy-cpt-pulse"></span> Mon&ndash;Sun UTC Live</span>
          </div>
          <div class="page-subtitle" style="font-size:12.5px;color:#64748b;">
            Current week <strong>${zyEsc(cw.week_start || '')}</strong> to <strong>${zyEsc(cw.week_end || '')}</strong>${startYmd ? ` · Active since ${zyEsc(startYmd)}` : ''}
          </div>
        </div>
        <div class="zy-cpt-header-controls">
          ${modeTabsHtml}
          <button type="button" class="btn btn-primary btn-sm" onclick="zyMyTeamLoad(false)"><i class="fas fa-rotate"></i> Refresh</button>
        </div>
      </div>
      ${commNoticeHtml}
      ${holdBannerHtml}
      <div class="zy-cpt-kpi-grid">
        <div class="zy-cpt-kpi is-teal">
          <div class="zy-cpt-kpi-lbl">This Week My Profit</div>
          <div class="zy-cpt-kpi-val" style="color:#0284c7;">${zySaFmtPkr(cw.total_sub_agent_profit_pkr || 0)}</div>
          <div class="zy-cpt-kpi-sub">All-Time Pending: <strong>${zySaFmtPkr(s.commission_pending_pkr || 0)}</strong></div>
        </div>
        <div class="zy-cpt-kpi is-blue">
          <div class="zy-cpt-kpi-lbl">This Week Client Earned</div>
          <div class="zy-cpt-kpi-val">${zySaFmtPkr(cw.total_client_profit_pkr || 0)}</div>
          <div class="zy-cpt-kpi-sub">${Number(cw.total_sms || 0).toLocaleString()} SMS</div>
        </div>
        <div class="zy-cpt-kpi is-green">
          <div class="zy-cpt-kpi-lbl">Withdrawable (Old Pending)</div>
          <div class="zy-cpt-kpi-val" style="color:#059669;">${zySaFmtPkr(reqCombined)}</div>
          <div class="zy-cpt-kpi-sub">${targMembers.length} member(s) ready</div>
        </div>
      </div>
      <div class="zy-cpt-box is-tracking">
        <div class="zy-cpt-box-head">
          <div class="zy-cpt-box-title-wrap">
            <div class="zy-cpt-box-icon is-blue"><i class="fas fa-users"></i></div>
            <div>
              <div class="zy-cpt-box-title">Live Team Working Week <span class="zy-cpt-count-badge is-blue">${cwMembers.length}</span></div>
              <div class="zy-cpt-box-sub">Daily client earnings &amp; your profit update automatically every 15s</div>
            </div>
          </div>
          <div class="zy-cpt-box-stat"><span>Target</span><strong>${zySaFmtPkr(targetPkr)}</strong></div>
        </div>
        <div class="zy-cpt-table-scroll">
          <table class="zy-cpt-table">
            <thead><tr><th>Member</th>${dayHeaders}<th class="zy-cpt-th-total">Client Total</th><th class="zy-cpt-th-total">My Profit</th><th>Status</th></tr></thead>
            <tbody>
              ${cwMembers.length ? cwMembers.map(m => `
                <tr>
                  <td><div class="zy-cpt-client-cell"><div class="zy-cpt-avatar ${m.target_reached ? 'is-green' : 'is-blue'}">${zyEsc(String(m.username || 'M').slice(0, 2).toUpperCase())}</div><div><div class="zy-cpt-client-name">${zyEsc(m.username)}</div><div class="zy-cpt-client-sub">${Number(m.week_sms || 0).toLocaleString()} SMS</div></div></div></td>
                  ${(m.days_pkr || []).map((v, i) => `<td class="zy-cpt-td-day">${zySaFmtDayCell(v, m.days_sms?.[i])}</td>`).join('')}
                  <td class="zy-cpt-td-total"><strong>${zySaFmtPkr(m.client_profit_pkr)}</strong></td>
                  <td class="zy-cpt-td-total" style="color:#0284c7;font-weight:800;">${zySaFmtPkr(m.sub_agent_profit_pkr)}</td>
                  <td>${m.target_reached
                    ? `<span class="zy-cpt-badge is-ready"><i class="fas fa-bolt"></i> Target Hit</span>`
                    : `<span class="zy-cpt-badge is-pending">${zySaFmtPkr(Math.max(0, targetPkr - Number(m.client_profit_pkr || 0)))} left</span>`}</td>
                </tr>`).join('')
                : `<tr><td colspan="11" style="text-align:center;padding:24px;color:#64748b;">No team members assigned yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
    return;
  }

  // OLD PENDING MODE — Exact Agent-style separate boxes!
  const buildWkBadges = (m) => {
    const wks = Array.isArray(m.weeks_breakdown) ? m.weeks_breakdown : [];
    if (!wks.length) return '';
    return `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px;max-width:230px;">
      ${wks.filter(w => w.remaining_unpaid_pkr > 0.01 || w.held_pkr > 0.01).map(w => {
        const sm = String(w.week_start || '').slice(5);
        if (w.is_held && w.held_pkr > 0.01 && w.remaining_unpaid_pkr <= 0.01) {
          return `<span style="padding:1px 5px;border-radius:4px;font-size:10px;font-weight:700;background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;"><i class="fas fa-pause-circle"></i> ${zyEsc(sm)}: ${zySaFmtPkr(w.held_pkr)}</span>`;
        }
        return `<span style="padding:1px 5px;border-radius:4px;font-size:10px;font-weight:700;background:#fef3c7;color:#b45309;border:1px solid #fcd34d;">${zyEsc(sm)}: ${zySaFmtPkr(w.remaining_unpaid_pkr)}</span>`;
      }).join('')}
    </div>`;
  };

  body.innerHTML = `
    <div class="zy-cpt-header">
      <div>
        <div class="page-title" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:19px;font-weight:800;color:#0f172a;">
          <span><i class="fas fa-clock-rotate-left" style="color:#d97706;"></i> Old Pending Tracker</span>
          <span class="zy-cpt-live-chip"><span class="zy-cpt-pulse"></span> Withdrawable &amp; Holds Isolated</span>
        </div>
        <div class="page-subtitle" style="font-size:12.5px;color:#64748b;">
          ${startYmd ? `Scoped from <strong>${zyEsc(startYmd)}</strong> onwards (older pending belongs to Agent). ` : ''}Held weeks NEVER block other unpaid weeks.
        </div>
      </div>
      <div class="zy-cpt-header-controls">
        ${modeTabsHtml}
        <button type="button" class="btn btn-outline btn-sm" onclick="loadPage('payout-requests')"><i class="fas fa-money-bill-transfer"></i> Requests Queue</button>
        <button type="button" class="btn btn-primary btn-sm" onclick="zyMyTeamLoad(false)"><i class="fas fa-rotate"></i> Refresh</button>
      </div>
    </div>
    ${commNoticeHtml}
    ${holdBannerHtml}
    <div class="zy-cpt-kpi-grid">
      <div class="zy-cpt-kpi is-green">
        <div class="zy-cpt-kpi-lbl">Withdrawable (Ready to Pay)</div>
        <div class="zy-cpt-kpi-val" style="color:#059669;">${zySaFmtPkr(s.total_targetable_team_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">${targMembers.length} Member(s) eligible (&ge; ${zySaFmtPkr(targetPkr)})</div>
      </div>
      <div class="zy-cpt-kpi is-teal">
        <div class="zy-cpt-kpi-lbl">My Eligible Profit</div>
        <div class="zy-cpt-kpi-val" style="color:#0284c7;">${zySaFmtPkr(s.total_targetable_commission_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">Requestable Combined: <strong>${zySaFmtPkr(reqCombined)}</strong></div>
      </div>
      <div class="zy-cpt-kpi is-blue">
        <div class="zy-cpt-kpi-lbl">Non-Withdrawable (Below Rule)</div>
        <div class="zy-cpt-kpi-val" style="color:#4338ca;">${zySaFmtPkr(s.total_below_target_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">Carries forward automatically</div>
      </div>
      <div class="zy-cpt-kpi is-amber">
        <div class="zy-cpt-kpi-lbl">Active Hold</div>
        <div class="zy-cpt-kpi-val" style="color:#b91c1c;">${zySaFmtPkr(s.total_active_hold_pkr || 0)}</div>
        <div class="zy-cpt-kpi-sub">${holdPendingReqs.length} Hold Pending req</div>
      </div>
    </div>

    <div class="zy-cpt-box is-reached">
      <div class="zy-cpt-box-head">
        <div class="zy-cpt-box-title-wrap">
          <div class="zy-cpt-box-icon is-green"><i class="fas fa-money-bill-wave"></i></div>
          <div>
            <div class="zy-cpt-box-title">1. Withdrawable Old Pending (&ge; ${zySaFmtPkr(targetPkr)}) <span class="zy-cpt-count-badge is-green">${targMembers.length}</span></div>
            <div class="zy-cpt-box-sub">Non-held unpaid completed weeks combined per member (e.g. Week 1 + Week 3) — ready to pay or request</div>
          </div>
        </div>
        <div class="zy-cpt-header-controls">
          ${sw.prev_week_start ? `<button type="button" class="btn btn-outline btn-xs" onclick="zyMyTeamSetWeek('${zyEsc(sw.prev_week_start)}')">&larr; Prev</button>` : ''}
          ${sw.next_week_start ? `<button type="button" class="btn btn-outline btn-xs" onclick="zyMyTeamSetWeek('${zyEsc(sw.next_week_start)}')">Next &rarr;</button>` : ''}
          <button type="button" class="btn btn-sm" style="background:#059669;color:#fff;border:1px solid #047857;font-weight:700;${reqCombined <= 0 ? 'opacity:.5;cursor:not-allowed;' : ''}" ${reqCombined <= 0 ? 'disabled' : ''} onclick="zyMyTeamOpenRequestModal()"><i class="fas fa-paper-plane"></i> Request Eligible (${zySaFmtPkr(reqCombined)})</button>
        </div>
      </div>
      <div>
        ${targMembers.length ? `
          <div class="zy-cpt-table-scroll"><table class="zy-cpt-table"><thead><tr>
            <th>Member</th><th>Unpaid Weeks</th><th class="zy-cpt-th-total">Paid</th><th class="zy-cpt-th-total">Withdrawable</th><th class="zy-cpt-th-total">My Profit</th><th>Status</th><th style="text-align:right;">Action</th>
          </tr></thead><tbody>${targMembers.map(m => `
            <tr>
              <td><div class="zy-cpt-client-cell"><div class="zy-cpt-avatar is-green">${zyEsc(String(m.username || 'M').slice(0, 2).toUpperCase())}</div><div><div class="zy-cpt-client-name">${zyEsc(m.username)}</div><div class="zy-cpt-client-sub">${Number(m.week_sms_count || 0).toLocaleString()} SMS${Number(m.active_hold_pkr || 0) > 0.01 ? ` · <span style="color:#b91c1c;font-weight:700;">Hold: ${zySaFmtPkr(m.active_hold_pkr)}</span>` : ''}</div></div></div></td>
              <td><div style="font-size:11.5px;font-weight:700;">${zyEsc(m.week_start)} &rarr; ${zyEsc(m.week_end)}</div>${buildWkBadges(m)}</td>
              <td class="zy-cpt-td-total" style="color:#059669;">${zySaFmtPkr(m.week_paid_pkr)}</td>
              <td class="zy-cpt-td-total"><strong style="color:#059669;">${zySaFmtPkr(m.all_time_unpaid_pkr)}</strong></td>
              <td class="zy-cpt-td-total" style="color:#0284c7;font-weight:800;">${zySaFmtPkr(m.all_time_sub_comm_unpaid_pkr)}</td>
              <td><span class="zy-cpt-badge is-ready"><i class="fas fa-bolt"></i> Withdrawable Ready</span></td>
              <td style="text-align:right;white-space:nowrap;">
                <button type="button" class="btn btn-success btn-xs" onclick="zyMyTeamOpenMarkPaidModal(${Number(m.client_id)}, '${zyEsc(m.username)}', ${Number(m.all_time_unpaid_pkr || 0)})"><i class="fas fa-check"></i> Mark Paid</button>
              </td>
            </tr>`).join('')}</tbody></table></div>`
          : `<div class="zy-cpt-empty"><i class="fas fa-circle-check"></i><div><strong>No withdrawable old balances right now</strong><span>Members reaching ${zySaFmtPkr(targetPkr)} in non-held completed weeks will appear here.</span></div></div>`}
      </div>
    </div>

    <div class="zy-cpt-box is-tracking">
      <div class="zy-cpt-box-head">
        <div class="zy-cpt-box-title-wrap">
          <div class="zy-cpt-box-icon is-blue"><i class="fas fa-hourglass-half"></i></div>
          <div>
            <div class="zy-cpt-box-title">2. Non-Withdrawable (Below Target / Active Hold / Pending Request) <span class="zy-cpt-count-badge is-blue">${holdMembers.length}</span></div>
            <div class="zy-cpt-box-sub">Unpaid balances below ${zySaFmtPkr(targetPkr)}, active held weeks, or submitted requests awaiting settlement</div>
          </div>
        </div>
      </div>
      <div>
        ${holdMembers.length ? `
          <div class="zy-cpt-table-scroll"><table class="zy-cpt-table"><thead><tr>
            <th>Member</th><th>Weeks Breakdown</th><th class="zy-cpt-th-total">Unpaid</th><th class="zy-cpt-th-total">Active Hold</th><th>Status</th>
          </tr></thead><tbody>${holdMembers.map(m => {
            const st = String(m.settlement_status || 'hold');
            const badge = st === 'active_hold'
              ? `<span class="zy-cpt-badge" style="background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;"><i class="fas fa-pause-circle"></i> Active Hold${m.held_reason ? ' · ' + zyEsc(m.held_reason) : ''}</span>`
              : (st === 'pending_request'
                  ? `<span class="zy-cpt-badge is-pending"><i class="fas fa-clock"></i> Pending Req (${zySaFmtPkr(m.pending_request_pkr)})</span>`
                  : `<span class="zy-cpt-badge" style="background:#eef2ff;color:#4338ca;border:1px solid #c7d2fe;"><i class="fas fa-hourglass-half"></i> Below Target</span>`);
            return `<tr>
              <td><div class="zy-cpt-client-cell"><div class="zy-cpt-avatar is-blue">${zyEsc(String(m.username || 'M').slice(0, 2).toUpperCase())}</div><div><div class="zy-cpt-client-name">${zyEsc(m.username)}</div><div class="zy-cpt-client-sub">${Number(m.week_sms_count || 0).toLocaleString()} SMS</div></div></div></td>
              <td>${buildWkBadges(m) || `<span style="font-size:11.5px;color:#64748b;">${zyEsc(m.week_start)} → ${zyEsc(m.week_end)}</span>`}</td>
              <td class="zy-cpt-td-total">${zySaFmtPkr(m.all_time_unpaid_pkr)}</td>
              <td class="zy-cpt-td-total" style="color:${Number(m.active_hold_pkr || 0) > 0.01 ? '#b91c1c' : '#64748b'};font-weight:700;">${zySaFmtPkr(m.active_hold_pkr)}</td>
              <td>${badge}</td>
            </tr>`;
          }).join('')}</tbody></table></div>`
          : `<div class="zy-cpt-empty"><i class="fas fa-circle-check"></i><div><strong>No members locked or on hold</strong><span>Below-target or held balances appear cleanly here.</span></div></div>`}
      </div>
    </div>
  `;
}

