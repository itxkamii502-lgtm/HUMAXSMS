// End-to-end integration test for Dedicated Same-Tab Whitenoise Workspace Isolation
import { check, summary, makeFixture, startServer, fs } from './lib.js';
import path from 'path';
import vm from 'vm';

function ymdOffset(daysOffset) {
  const now = new Date();
  const ms = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset, 0, 0, 0, 0);
  return new Date(ms).toISOString().slice(0, 10);
}

(async () => {
  const nowIso = new Date().toISOString();
  const todayYmd = ymdOffset(0);
  const yestYmd = ymdOffset(-1);
  const day3Ago = ymdOffset(-3);
  const day12Ago = ymdOffset(-12);

  const dir = makeFixture({
    settings: {
      company_name: 'HUMAX SMS',
      timezone: 'UTC',
      usd_to_pkr_rate: 280,
      min_payout_pkr: 500,
      whitenoise_cycle_start_day: 1,
      whitenoise_cycle_end_day: 30,
      whitenoise_settlement_day: 5
    },
    agents: [
      { id: 1, username: 'wn_agent', password: 'agentpass1', role: 'Agent', status: 'active', balance: 0, whitenoise_access: true, created: nowIso },
      { id: 2, username: 'api_agent', password: 'agentpass2', role: 'Agent', status: 'active', balance: 0, whitenoise_access: false, created: nowIso }
    ],
    clients: [
      { id: 1, username: 'wn_client', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 0, balance_pkr: 0, whitenoise_access: true, created: nowIso },
      { id: 2, username: 'api_client', password: 'clientpass2', role: 'Client', agent_id: 1, status: 'active', balance: 0, balance_pkr: 0, whitenoise_access: false, created: nowIso }
    ],
    sms_ranges: [
      {
        id: 10,
        range_name: 'UK Standard API',
        name: 'UK Standard API',
        country: 'UK',
        provider: 'Direct',
        prefix: '4477',
        cost: 0.03,
        payout: 0.02,
        payterm: 'Weekly',
        payout_schedule: 'weekly',
        currency: 'USD'
      },
      {
        id: 20,
        range_name: 'USA Whitenoise Route',
        name: 'USA Whitenoise Route',
        country: 'USA',
        provider: 'Whitenoise',
        prefix: '1555',
        cost: 0.05,
        payout: 0.03,
        payterm: 'monthly30_5',
        payout_schedule: 'monthly30_5',
        is_whitenoise: true,
        currency: 'USD'
      }
    ],
    agent_client_rates: [
      { id: 1, agent_id: 1, range_id: 10, range_name: 'UK Standard API', client_rate_pkr: 3.5 },
      { id: 2, agent_id: 1, range_id: 20, range_name: 'USA Whitenoise Route', client_rate_pkr: 5.6 }
    ],
    numbers: [
      {
        id: 101,
        number: '447700900111',
        country: 'UK',
        provider: 'Direct',
        range_id: 10,
        range_name: 'UK Standard API',
        status: 'assigned',
        agent_id: 1,
        client_id: 1,
        user: 'wn_client',
        payout_schedule: 'weekly',
        created: nowIso
      },
      {
        id: 201,
        number: '15559990001',
        country: 'USA',
        provider: 'Whitenoise',
        range_id: 20,
        range_name: 'USA Whitenoise Route',
        status: 'assigned',
        agent_id: 1,
        client_id: 1,
        user: 'wn_client',
        payout_schedule: 'monthly30_5',
        is_whitenoise: true,
        created: nowIso
      }
    ],
    sms_log: [
      {
        id: 1,
        number: '447700900111',
        cli: 'Google',
        message: 'OTP 1234',
        country: 'UK',
        range_id: 10,
        range_name: 'UK Standard API',
        provider: 'Direct',
        agent_id: 1,
        client_id: 1,
        client_user: 'wn_client',
        payout: 0.02,
        client_payout_pkr: 3.5,
        status: 'DELIVRD',
        timestamp: `${todayYmd}T10:00:00.000Z`
      }
    ],
    whitenoise_daily_stats: [
      {
        id: 1,
        date_ymd: yestYmd,
        number_id: 201,
        number_digits: '15559990001',
        range_id: 20,
        range_name: 'USA Whitenoise Route',
        country: 'USA',
        cli: 'WhatsApp',
        sms_count: 10,
        agent_id: 1,
        agent_name: 'wn_agent',
        client_id: 1,
        client_name: 'wn_client',
        owner_cost_usd: 0.05,
        agent_rate_usd: 0.03,
        client_rate_pkr: 5.6,
        fx_usd_to_pkr: 280,
        owner_revenue_usd: 0.50,
        agent_payout_usd: 0.30,
        client_payout_pkr: 56.0,
        created_at: nowIso
      },
      {
        id: 2,
        date_ymd: day3Ago,
        number_id: 201,
        number_digits: '15559990001',
        range_id: 20,
        range_name: 'USA Whitenoise Route',
        country: 'USA',
        cli: 'Telegram',
        sms_count: 20,
        agent_id: 1,
        agent_name: 'wn_agent',
        client_id: 1,
        client_name: 'wn_client',
        owner_cost_usd: 0.05,
        agent_rate_usd: 0.03,
        client_rate_pkr: 5.6,
        fx_usd_to_pkr: 280,
        owner_revenue_usd: 1.00,
        agent_payout_usd: 0.60,
        client_payout_pkr: 112.0,
        created_at: nowIso
      },
      {
        id: 3,
        date_ymd: day12Ago,
        number_id: 201,
        number_digits: '15559990001',
        range_id: 20,
        range_name: 'USA Whitenoise Route',
        country: 'USA',
        cli: 'Signal',
        sms_count: 30,
        agent_id: 1,
        agent_name: 'wn_agent',
        client_id: 1,
        client_name: 'wn_client',
        owner_cost_usd: 0.05,
        agent_rate_usd: 0.03,
        client_rate_pkr: 5.6,
        fx_usd_to_pkr: 280,
        owner_revenue_usd: 1.50,
        agent_payout_usd: 0.90,
        client_payout_pkr: 168.0,
        created_at: nowIso
      }
    ],
    payout_requests: [
      {
        id: 1,
        user: 'wn_client',
        client_id: 1,
        agent_id: 1,
        role: 'Client',
        payout_type: 'weekly',
        amount: 2.0,
        amount_pkr: 560,
        currency: 'PKR',
        status: 'pending',
        timestamp: nowIso
      },
      {
        id: 2,
        user: 'wn_client',
        client_id: 1,
        agent_id: 1,
        role: 'Client',
        payout_type: 'monthly',
        is_whitenoise: true,
        schedule: 'monthly30_5',
        amount: 1.2,
        amount_pkr: 336,
        currency: 'PKR',
        status: 'pending',
        timestamp: nowIso
      }
    ]
  });

  const port = 3469;
  const srv = await startServer(dir, port);
  try {
    const owner = await srv.login('HUMAX#SMS', 'ownerpass1');
    const wnOwner = await srv.login('Humax#WHT', 'ownerpass1');
    const wnAgent = await srv.login('wn_agent', 'agentpass1');
    const apiAgent = await srv.login('api_agent', 'agentpass2');
    const wnClient = await srv.login('wn_client', 'clientpass1');
    const apiClient = await srv.login('api_client', 'clientpass2');
    check('All 6 accounts (HUMAX#SMS, Humax#WHT, Agents & Clients) login cleanly', owner.ok && wnOwner.ok && wnAgent.ok && apiAgent.ok && wnClient.ok && apiClient.ok);

    // 1. /api/whitenoise/dashboard-summary permissions & NO today_sms
    const noAccessOwner = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: owner.cookie });
    const noAccessAg = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: apiAgent.cookie });
    const noAccessCl = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: apiClient.cookie });
    check('RBAC: HUMAX#SMS (main owner) plus Agent & Client without whitenoise_access receive 403 on /api/whitenoise/dashboard-summary',
      noAccessOwner.status === 403 && noAccessAg.status === 403 && noAccessCl.status === 403,
      `ow=${noAccessOwner.status} ag=${noAccessAg.status} cl=${noAccessCl.status}`
    );

    const owSum = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: wnOwner.cookie });
    const agSum = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: wnAgent.cookie });
    const clSum = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: wnClient.cookie });
    check('Whitenoise Dashboard Summary returns strictly Yesterday/7d/30d/Yearly SMS and NEVER today_sms',
      owSum.status === 200 && agSum.status === 200 && clSum.status === 200 &&
      owSum.data.today_sms === undefined &&
      agSum.data.today_sms === undefined &&
      clSum.data.today_sms === undefined &&
      owSum.data.yesterday_sms === 10 &&
      owSum.data.last_7_days_sms === 30 &&
      owSum.data.last_30_days_sms === 60 &&
      owSum.data.yearly_sms >= 60 &&
      agSum.data.yesterday_sms === 10 &&
      clSum.data.yesterday_sms === 10,
      JSON.stringify({ ow: owSum.data, ag: agSum.data, cl: clSum.data })
    );

    // 2. Ranges isolation (HUMAX#SMS = main only, Humax#WHT = whitenoise only, cross-scope = 403)
    const mainRanges = await srv.api('GET', '/api/numbers/sms-ranges?workspace=main', { cookie: owner.cookie });
    const mainDeniedWn = await srv.api('GET', '/api/numbers/sms-ranges?workspace=whitenoise', { cookie: owner.cookie });
    const wnRanges = await srv.api('GET', '/api/numbers/sms-ranges?workspace=whitenoise', { cookie: wnOwner.cookie });
    const wnDeniedMain = await srv.api('GET', '/api/numbers/sms-ranges?workspace=main', { cookie: wnOwner.cookie });
    check('Owner Ranges strictly isolate HUMAX#SMS (Main only) vs Humax#WHT (Whitenoise only) and return 403 on cross-scope',
      mainRanges.status === 200 && wnRanges.status === 200 &&
      mainDeniedWn.status === 403 && wnDeniedMain.status === 403 &&
      mainRanges.data.some(r => r.id === 10) && !mainRanges.data.some(r => r.id === 20) &&
      wnRanges.data.some(r => r.id === 20) && !wnRanges.data.some(r => r.id === 10),
      `main=${JSON.stringify(mainRanges.data.map(r => r.id))} wn=${JSON.stringify(wnRanges.data.map(r => r.id))} deny=${mainDeniedWn.status}/${wnDeniedMain.status}`
    );

    // 3. Numbers pool isolation
    const mainNums = await srv.api('GET', '/api/numbers?workspace=main', { cookie: wnClient.cookie });
    const wnNums = await srv.api('GET', '/api/numbers?workspace=whitenoise', { cookie: wnClient.cookie });
    const mainNumRows = mainNums.data?.data || [];
    const wnNumRows = wnNums.data?.data || [];
    check('Numbers workspace=main hides WN numbers, workspace=whitenoise returns ONLY WN numbers',
      mainNums.status === 200 && wnNums.status === 200 &&
      mainNumRows.some(n => n.number === '447700900111') && !mainNumRows.some(n => n.number === '15559990001') &&
      wnNumRows.some(n => n.number === '15559990001') && !wnNumRows.some(n => n.number === '447700900111'),
      `main=${JSON.stringify(mainNumRows.map(n => n.number))} wn=${JSON.stringify(wnNumRows.map(n => n.number))}`
    );

    // 4. Client Rate Card & Agent Client Rates isolation
    const clRcMain = await srv.api('GET', '/api/client/rate-card?workspace=main', { cookie: wnClient.cookie });
    const clRcWn = await srv.api('GET', '/api/client/rate-card?workspace=whitenoise', { cookie: wnClient.cookie });
    check('Client rate-card strictly isolates Main vs Whitenoise ranges',
      clRcMain.status === 200 && clRcWn.status === 200 &&
      (clRcMain.data?.ranges || []).some(r => Number(r.range_id || r.id) === 10) &&
      !(clRcMain.data?.ranges || []).some(r => Number(r.range_id || r.id) === 20) &&
      (clRcWn.data?.ranges || []).some(r => Number(r.range_id || r.id) === 20) &&
      !(clRcWn.data?.ranges || []).some(r => Number(r.range_id || r.id) === 10)
    );

    const agCrsMain = await srv.api('GET', '/api/agent/client-rates?workspace=main', { cookie: wnAgent.cookie });
    const agCrsWn = await srv.api('GET', '/api/agent/client-rates?workspace=whitenoise', { cookie: wnAgent.cookie });
    check('Agent client-rates strictly isolates Main vs Whitenoise ranges',
      agCrsMain.status === 200 && agCrsWn.status === 200 &&
      (agCrsMain.data?.ranges || []).some(r => Number(r.range_id || r.id) === 10) &&
      !(agCrsMain.data?.ranges || []).some(r => Number(r.range_id || r.id) === 20) &&
      (agCrsWn.data?.ranges || []).some(r => Number(r.range_id || r.id) === 20) &&
      !(agCrsWn.data?.ranges || []).some(r => Number(r.range_id || r.id) === 10)
    );

    // 5. Payout Requests isolation (Weekly in Main vs Monthly 30/5 {W} in Whitenoise)
    const payMain = await srv.api('GET', '/api/payout-requests?workspace=main', { cookie: wnClient.cookie });
    const payWn = await srv.api('GET', '/api/payout-requests?workspace=whitenoise', { cookie: wnClient.cookie });
    const payMainRows = Array.isArray(payMain.data) ? payMain.data : (payMain.data?.data || []);
    const payWnRows = Array.isArray(payWn.data) ? payWn.data : (payWn.data?.data || []);
    check('Payout requests workspace=main shows Weekly only, workspace=whitenoise shows Monthly 30/5 {W} only',
      payMain.status === 200 && payWn.status === 200 &&
      payMainRows.some(p => p.id === 1) && !payMainRows.some(p => p.id === 2) &&
      payWnRows.some(p => p.id === 2) && !payWnRows.some(p => p.id === 1),
      `main=${JSON.stringify(payMainRows.map(p => p.id))} wn=${JSON.stringify(payWnRows.map(p => p.id))}`
    );

    // 6. Main Period Stats excludes Whitenoise SMS when workspace=main
    const mainPStats = await srv.api('GET', '/api/sms/period-stats?workspace=main', { cookie: owner.cookie });
    check('Main period-stats?workspace=main excludes Whitenoise yesterday/7d counts (only API today=1)',
      mainPStats.status === 200 &&
      mainPStats.data.today_sms === 1 &&
      mainPStats.data.yesterday_sms === 0 &&
      mainPStats.data.last_7_days === 1,
      JSON.stringify(mainPStats.data)
    );

    // 7. Render simulation of shared-ui-kit zyRenderWhitenoiseDashboard (zero "Today SMS" anywhere)
    const kitCode = fs.readFileSync(path.resolve('humex-sms/static/js/shared-ui-kit.js'), 'utf8');
    const hostEl = { innerHTML: '', querySelectorAll: () => [] };
    const sandbox = {
      window: {},
      setInterval: () => 0,
      clearInterval: () => {},
      setTimeout: () => 0,
      clearTimeout: () => {},
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      document: {
        head: { appendChild: () => {} },
        body: { dataset: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} } },
        getElementById: id => (id === 'page-content' ? hostEl : null),
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {},
        createElement: () => ({ style: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} }, setAttribute: () => {}, appendChild: () => {} })
      },
      Chart: undefined
    };
    sandbox.window = sandbox;
    vm.runInNewContext(kitCode, sandbox);
    sandbox.zyRenderWhitenoiseDashboard({
      containerId: 'page-content',
      role: 'client',
      summary: clSum.data,
      cdrRoute: 'wn-cdr',
      rangesRoute: 'wn-ranges',
      numbersRoute: 'wn-numbers',
      paymentsRoute: 'wn-payments'
    });
    check('zyRenderWhitenoiseDashboard renders Yesterday, Last 7 Days, 30 Days & Yearly SMS with ZERO "Today SMS", big Monthly card, rollover Pending, and no Quick Operations or hero-earn',
      hostEl.innerHTML.includes('Yesterday SMS') &&
      hostEl.innerHTML.includes('Last 7 Days SMS') &&
      hostEl.innerHTML.includes('30 Days SMS') &&
      hostEl.innerHTML.includes('Yearly SMS') &&
      hostEl.innerHTML.includes('zy-wn-cycle-month') &&
      hostEl.innerHTML.includes('zy-wn-cycle-rollover') &&
      hostEl.innerHTML.includes('Pending') &&
      !hostEl.innerHTML.includes('Quick Operations') &&
      !hostEl.innerHTML.includes('zy-wn-hero-earn') &&
      !hostEl.innerHTML.includes('Today SMS')
    );

    // 8. Smart Excel Import belongs exclusively to Humax#WHT (403 for HUMAX#SMS) & rejects cross-workspace commits
    const csvBuf = Buffer.from('Range,Number\nUK Test New,447711223344\nUSA WN Test,+15557778899\n', 'utf8');
    const previewMainForm = new FormData();
    previewMainForm.append('file', new Blob([csvBuf], { type: 'text/csv' }), 'numbers.csv');
    const prevMainDeniedRes = await fetch(`${srv.base}/api/numbers/smart-sheet-preview?workspace=main`, {
      method: 'POST',
      headers: { Cookie: owner.cookie },
      body: previewMainForm
    });

    const previewWnForm = new FormData();
    previewWnForm.append('file', new Blob([csvBuf], { type: 'text/csv' }), 'numbers.csv');
    const prevWnRes = await fetch(`${srv.base}/api/numbers/smart-sheet-preview?workspace=whitenoise`, {
      method: 'POST',
      headers: { Cookie: wnOwner.cookie },
      body: previewWnForm
    });
    const prevWn = await prevWnRes.json();

    check('Smart Excel Import rejects HUMAX#SMS (403) and returns ONLY WN Monthly ranges for Humax#WHT',
      prevMainDeniedRes.status === 403 &&
      prevWnRes.status === 200 &&
      (prevWn.owner_ranges || []).some(r => r.id === 20) &&
      !(prevWn.owner_ranges || []).some(r => r.id === 10)
    );

    // Try committing Whitenoise preview into Main range #10 -> must block mismatch!
    const crossCommit = await srv.api('POST', '/api/numbers/smart-sheet-commit', {
      cookie: wnOwner.cookie,
      body: {
        preview_token: prevWn.preview_token,
        workspace: 'whitenoise',
        group_key: prevWn.groups?.[0]?.group_key,
        target_range_id: 10
      }
    });
    check('Smart Excel Commit blocks cross-workspace import (WN preview -> Main range rejected)',
      crossCommit.status === 200 &&
      Number(crossCommit.data?.inserted || 0) === 0 &&
      String(crossCommit.data?.results?.[0]?.error || '').toLowerCase().includes('workspace mismatch')
    );

    // 9. Zero Biweekly / 15/3 UI options anywhere in Owner, Agent, Client panels & wn-smart-import wired without Owner cross-panel toggles
    const ownerEngineSrc = fs.readFileSync(path.resolve('humex-sms/static/js/owner-engine.js'), 'utf8');
    const agentPagesSrc = fs.readFileSync(path.resolve('humex-sms/static/js/agent-pages.js'), 'utf8');
    const clientPagesSrc = fs.readFileSync(path.resolve('humex-sms/static/js/client-pages.js'), 'utf8');
    const ownerShellSrc = fs.readFileSync(path.resolve('humex-sms/static/js/owner-shell.js'), 'utf8');
    const routerSrc = fs.readFileSync(path.resolve('humex-sms/static/js/shared-url-router.js'), 'utf8');
    const hasBiweeklyUi = /Biweekly\s*\(15\/3\)|value=["']Biweekly["']|15\/3/i.test(ownerEngineSrc + '\n' + agentPagesSrc + '\n' + clientPagesSrc);
    const ownerMainMenuSlice = ownerShellSrc.slice(ownerShellSrc.indexOf('const ZY_ADMIN_MENU = ['), ownerShellSrc.indexOf('const ZY_ADMIN_WN_MENU = ['));
    const ownerWnMenuSlice = ownerShellSrc.slice(ownerShellSrc.indexOf('const ZY_ADMIN_WN_MENU = ['), ownerShellSrc.indexOf('window.zyGetOwnerScope'));
    check('Frontend UI contains ZERO Biweekly / 15/3 options, wires wn-smart-import for Humax#WHT, and removes cross-portal Owner toggles',
      !hasBiweeklyUi &&
      ownerWnMenuSlice.includes("'wn-smart-import'") &&
      !ownerMainMenuSlice.includes("'wn-workspace-enter'") &&
      !ownerWnMenuSlice.includes("'ws-switch-main'") &&
      ownerEngineSrc.includes("'wn-smart-import'") &&
      routerSrc.includes("'wn-smart-import'")
    );

    // 10. Fixed Whitenoise Rates: Old migrated + New created (Owner $0.01, Agent $0.008, Client 2 PKR), Main API unchanged
    const wnRangeOld = wnRanges.data.find(r => Number(r.id) === 20);
    const mainRangeOld = mainRanges.data.find(r => Number(r.id) === 10);
    const wnNumOld = wnNumRows.find(n => Number(n.id) === 201);
    const clRcWnOld = (clRcWn.data?.ranges || []).find(r => Number(r.range_id || r.id) === 20);
    const clRcMainOld = (clRcMain.data?.ranges || []).find(r => Number(r.range_id || r.id) === 10);
    check('Boot migration forces old WN range/number/rate-card to 0.01 / 0.008 / 2 PKR while Main API stays custom (0.03 / 0.02 / 3.5)',
      Number(wnRangeOld?.company_cost ?? wnRangeOld?.cost) === 0.01 &&
      Number(wnRangeOld?.payout) === 0.008 &&
      Number(wnNumOld?.agent_rate) === 0.008 &&
      Number(wnNumOld?.client_rate_pkr) === 2 &&
      Number(clRcWnOld?.client_rate_pkr) === 2 &&
      Number(mainRangeOld?.company_cost ?? mainRangeOld?.cost) === 0.03 &&
      Number(mainRangeOld?.payout) === 0.02 &&
      Number(clRcMainOld?.client_rate_pkr) === 3.5
    );

    const newWnRange = await srv.api('POST', '/api/numbers/sms-ranges', {
      cookie: wnOwner.cookie,
      body: {
        range_name: 'Germany Whitenoise New',
        country: 'Germany',
        provider: 'Whitenoise',
        prefix: '4915',
        company_cost: 0.09,
        payterm: 'Monthly',
        payterms: { Monthly: 0.05 }
      }
    });
    const newWnId = newWnRange.data?.id;
    const clRcWnAfterNew = await srv.api('GET', '/api/client/rate-card?workspace=whitenoise', { cookie: wnClient.cookie });
    const autoPublishedNewWn = (clRcWnAfterNew.data?.ranges || []).find(r => Number(r.range_id || r.id) === Number(newWnId));
    const saveWnLimitsNoPin = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: wnAgent.cookie,
      body: {
        range_id: newWnId,
        client_rate_pkr: 9.9,
        batch_size: 40,
        daily_request_limit: 2,
        max_hold_limit: 80,
        allocation_mode: 'self_allocate',
        published: true
      }
    });
    check('New WN range overrides custom rates to 0.01/0.008, auto-publishes at 2 PKR to Client, locks request-only mode, and saves Agent limits without PIN',
      newWnRange.status === 200 &&
      Number(newWnRange.data?.company_cost ?? newWnRange.data?.cost) === 0.01 &&
      Number(newWnRange.data?.payout) === 0.008 &&
      Number(autoPublishedNewWn?.client_rate_pkr) === 2 &&
      autoPublishedNewWn?.allocation_mode === 'request' &&
      saveWnLimitsNoPin.status === 200 &&
      Number(saveWnLimitsNoPin.data?.item?.client_rate_pkr ?? 2) === 2 &&
      saveWnLimitsNoPin.data?.item?.allocation_mode === 'request' &&
      Number(saveWnLimitsNoPin.data?.item?.batch_size) === 40
    );

    // 11. Calendar Month (1st-End) + Withdraw 5th-8th + Paid on 8th + No Minimum Payout Limit
    const wnSummary = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: wnClient.cookie });
    const wnPayments = await srv.api('GET', '/api/payments?workspace=whitenoise', { cookie: wnClient.cookie });
    const mcWn = wnPayments.data?.monthly_cycle || {};
    const dayOfMonth = new Date().getUTCDate();
    const isWindowOpen = dayOfMonth >= 5 && dayOfMonth <= 8;
    const payoutAttempt = await srv.api('POST', '/api/payout-requests', {
      cookie: wnClient.cookie,
      body: {
        amount: 2,
        currency: 'PKR',
        payout_type: 'monthly',
        method: 'JazzCash',
        account_owner: 'WN Client',
        wallet: '03001112233',
        role: 'Client'
      }
    });
    check('Calendar month uses 1st-End bounds, 5th-8th withdraw window metadata, Paid 8th, and enforces 5th-8th gating on monthly payout',
      wnSummary.status === 200 &&
      String(mcWn.start_date || '').endsWith('-01') &&
      Number(mcWn.withdraw_window_start_day) === 5 &&
      Number(mcWn.withdraw_window_end_day) === 8 &&
      Number(mcWn.payout_day) === 8 &&
      Boolean(wnSummary.data?.withdraw_window_open) === isWindowOpen &&
      (isWindowOpen
        ? (payoutAttempt.status !== 400 || !String(payoutAttempt.data?.error || '').includes('5th to 8th'))
        : (payoutAttempt.status === 400 && String(payoutAttempt.data?.error || '').includes('5th to 8th')))
    );

    // 12. Owner SMS Stats, Business Reports, Blocked Numbers & No-Rate Ranges strict scope isolation (HUMAX#SMS vs Humax#WHT)
    const [statsMain, statsWn, repMain, repWn, blkMain, blkWn, noRateMain, noRateWn] = await Promise.all([
      srv.api('GET', '/api/sms/stats?workspace=main', { cookie: owner.cookie }),
      srv.api('GET', '/api/sms/stats?workspace=whitenoise', { cookie: wnOwner.cookie }),
      srv.api('GET', '/api/reports/business?workspace=main', { cookie: owner.cookie }),
      srv.api('GET', '/api/reports/business?workspace=whitenoise', { cookie: wnOwner.cookie }),
      srv.api('GET', '/api/numbers/blocked?workspace=main', { cookie: owner.cookie }),
      srv.api('GET', '/api/numbers/blocked?workspace=whitenoise', { cookie: wnOwner.cookie }),
      srv.api('GET', '/api/numbers/no-rate-ranges?workspace=main', { cookie: owner.cookie }),
      srv.api('GET', '/api/numbers/no-rate-ranges?workspace=whitenoise', { cookie: wnOwner.cookie })
    ]);
    const mainStatsDeny = await srv.api('GET', '/api/sms/stats?workspace=whitenoise', { cookie: owner.cookie });
    const wnStatsDeny = await srv.api('GET', '/api/sms/stats?workspace=main', { cookie: wnOwner.cookie });
    check('Owner stats, business reports, blocked numbers & no-rate ranges stay strictly isolated per Owner scope',
      statsMain.status === 200 && statsWn.status === 200 &&
      mainStatsDeny.status === 403 && wnStatsDeny.status === 403 &&
      repMain.status === 200 && repWn.status === 200 &&
      blkMain.status === 200 && blkWn.status === 200 &&
      noRateMain.status === 200 && noRateWn.status === 200 &&
      Number(statsMain.data?.total_sms) === 1 &&
      Number(statsWn.data?.total_sms) === 60 &&
      Number(repMain.data?.total_sms) === 1 &&
      Number(repWn.data?.total_sms) === 60 &&
      (noRateMain.data?.ranges || []).every(r => Number(r.id) !== 20) &&
      (noRateWn.data?.ranges || []).every(r => Number(r.id) !== 10)
    );

    // 13. Per-Agent Whitenoise Embedded Portal URL & Client read-only isolation
    const badJsPortal = await srv.api('PUT', '/api/whitenoise/portal', {
      cookie: wnAgent.cookie,
      body: { url: 'javascript:alert(1)' }
    });
    const badLocalPortal = await srv.api('PUT', '/api/whitenoise/portal', {
      cookie: wnAgent.cookie,
      body: { url: 'http://127.0.0.1:3000/ints/login' }
    });
    const saveAgentPortal = await srv.api('PUT', '/api/whitenoise/portal', {
      cookie: wnAgent.cookie,
      body: { url: 'https://portal.example.com/login' }
    });
    const clientEditBlock = await srv.api('PUT', '/api/whitenoise/portal', {
      cookie: wnClient.cookie,
      body: { url: 'https://evil.example.com' }
    });
    const clientReadPortal = await srv.api('GET', '/api/whitenoise/portal', { cookie: wnClient.cookie });
    const noAccessReadPortal = await srv.api('GET', '/api/whitenoise/portal', { cookie: apiClient.cookie });
    check('Whitenoise portal validates safe http/https URLs, lets each Agent save their URL, restricts Client to read-only Agent URL, and blocks disabled accounts',
      badJsPortal.status === 400 &&
      badLocalPortal.status === 400 &&
      saveAgentPortal.status === 200 &&
      saveAgentPortal.data?.url === 'https://portal.example.com/login' &&
      clientEditBlock.status === 403 &&
      clientReadPortal.status === 200 &&
      clientReadPortal.data?.url === 'https://portal.example.com/login' &&
      clientReadPortal.data?.can_edit === false &&
      noAccessReadPortal.status === 403
    );

    // 14. Client Whitenoise Return Disabled (UI hides Return next to WN ranges; Backend rejects 403 while keeping Main API Client return & Agent return active)
    const [clRetBulkWn, clRetBatchesWn, clRetByDateWn, clRetBatchesMain, agRetBatchesWn] = await Promise.all([
      srv.api('POST', '/api/numbers/bulk-return', { cookie: wnClient.cookie, body: { number_ids: [201] } }),
      srv.api('GET', '/api/numbers/range-return-batches?range_id=20', { cookie: wnClient.cookie }),
      srv.api('POST', '/api/numbers/return-by-date', { cookie: wnClient.cookie, body: { range_id: 20, dates: [todayYmd] } }),
      srv.api('GET', '/api/numbers/range-return-batches?range_id=10', { cookie: wnClient.cookie }),
      srv.api('GET', '/api/numbers/range-return-batches?range_id=20', { cookie: wnAgent.cookie })
    ]);
    check('Client Whitenoise return is hidden in client-pages.js and blocked (403) on backend, while Main Weekly Client return & Agent WN return stay active',
      clRetBulkWn.status === 403 &&
      clRetBatchesWn.status === 403 &&
      clRetByDateWn.status === 403 &&
      clRetBatchesMain.status === 200 &&
      agRetBatchesWn.status === 200 &&
      clientPagesSrc.includes('const hideWnReturnBtn = isWnWs || isWn;') &&
      clientPagesSrc.includes("window._zyClRangesWorkspace !== 'whitenoise'"),
      JSON.stringify({
        bulkWn: clRetBulkWn.status,
        batchWn: clRetBatchesWn.status,
        dateWn: clRetByDateWn.status,
        batchMain: clRetBatchesMain.status,
        agBatchWn: agRetBatchesWn.status,
        ui1: clientPagesSrc.includes('const hideWnReturnBtn = isWnWs || isWn;'),
        ui2: clientPagesSrc.includes("window._zyClRangesWorkspace !== 'whitenoise'")
      })
    );

    const ok = summary('Whitenoise Workspace Isolation');
    await srv.stop();
    fs.rmSync(dir, { recursive: true, force: true });
    process.exit(ok ? 0 : 1);
  } catch (err) {
    console.error('TEST CRASH:', err);
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
    process.exit(1);
  }
})();
