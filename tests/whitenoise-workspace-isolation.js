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
    const wnAgent = await srv.login('wn_agent', 'agentpass1');
    const apiAgent = await srv.login('api_agent', 'agentpass2');
    const wnClient = await srv.login('wn_client', 'clientpass1');
    const apiClient = await srv.login('api_client', 'clientpass2');
    check('All 5 accounts login cleanly', owner.ok && wnAgent.ok && apiAgent.ok && wnClient.ok && apiClient.ok);

    // 1. /api/whitenoise/dashboard-summary permissions & NO today_sms
    const noAccessAg = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: apiAgent.cookie });
    const noAccessCl = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: apiClient.cookie });
    check('RBAC: Agent & Client without whitenoise_access receive 403 on /api/whitenoise/dashboard-summary',
      noAccessAg.status === 403 && noAccessCl.status === 403,
      `ag=${noAccessAg.status} cl=${noAccessCl.status}`
    );

    const owSum = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: owner.cookie });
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

    // 2. Ranges isolation
    const mainRanges = await srv.api('GET', '/api/numbers/sms-ranges?workspace=main', { cookie: owner.cookie });
    const wnRanges = await srv.api('GET', '/api/numbers/sms-ranges?workspace=whitenoise', { cookie: owner.cookie });
    check('Owner Ranges workspace=main hides WN ranges, workspace=whitenoise returns ONLY WN ranges',
      mainRanges.status === 200 && wnRanges.status === 200 &&
      mainRanges.data.some(r => r.id === 10) && !mainRanges.data.some(r => r.id === 20) &&
      wnRanges.data.some(r => r.id === 20) && !wnRanges.data.some(r => r.id === 10),
      `main=${JSON.stringify(mainRanges.data.map(r => r.id))} wn=${JSON.stringify(wnRanges.data.map(r => r.id))}`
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
    check('zyRenderWhitenoiseDashboard renders Yesterday, Last 7 Days, 30 Days & Yearly SMS with ZERO "Today SMS"',
      hostEl.innerHTML.includes('Yesterday SMS') &&
      hostEl.innerHTML.includes('Last 7 Days SMS') &&
      hostEl.innerHTML.includes('30 Days SMS') &&
      hostEl.innerHTML.includes('Yearly SMS') &&
      !hostEl.innerHTML.includes('Today SMS')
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
