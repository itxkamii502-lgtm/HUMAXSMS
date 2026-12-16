import fs from 'fs';
import path from 'path';
import { makeFixture, startServer, check, summary } from './lib.js';

const PORT = 3511;

function getCurrentAndPrevMondayYmd() {
  const now = new Date();
  const utcDay = now.getUTCDay();
  const offset = (utcDay + 6) % 7;
  const mon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
  const prevMon = new Date(mon.getTime() - 7 * 86400000);
  const prevMon2 = new Date(mon.getTime() - 14 * 86400000);
  return {
    curMon: mon.toISOString().slice(0, 10),
    prevMon: prevMon.toISOString().slice(0, 10),
    prevMon2: prevMon2.toISOString().slice(0, 10)
  };
}

async function run() {
  const { curMon, prevMon, prevMon2 } = getCurrentAndPrevMondayYmd();
  const nowIso = new Date().toISOString();
  const twoDaysAgoIso = new Date(Date.now() - 2 * 86400000).toISOString();
  const numbers = [];
  let nextNumId = 1;

  // Range 1 (Ghana API): 160 numbers total
  // - 10 pre-assigned 2 days ago to client_live10 (client_id=2)
  // - 30 pre-assigned to client_live30 (client_id=3, manual/bulk)
  // - 120 free in Agent pool
  for (let i = 1; i <= 160; i++) {
    let clientId = null;
    let clientUser = '';
    let assignSource = undefined;
    let assignedAt = undefined;
    if (i <= 10) {
      clientId = 2;
      clientUser = 'client_live10';
      assignedAt = twoDaysAgoIso;
    } else if (i <= 40) {
      clientId = 3;
      clientUser = 'client_live30';
      assignSource = 'admin';
      assignedAt = twoDaysAgoIso;
    }
    numbers.push({
      id: nextNumId++,
      number: `2335000${String(i).padStart(4, '0')}`,
      country: 'Ghana',
      provider: 'Orange',
      range_id: 1,
      range_name: 'Ghana API Range',
      status: 'assigned',
      agent_id: 1,
      client_id: clientId,
      user: clientUser,
      ...(assignSource ? { assign_source: assignSource, client_assign_source: assignSource } : {}),
      ...(assignedAt ? { client_assigned_at: assignedAt, assigned_at: assignedAt } : {}),
      created: twoDaysAgoIso
    });
  }

  // Range 2 (UK Whitenoise): 80 free in Agent pool
  for (let i = 1; i <= 80; i++) {
    numbers.push({
      id: nextNumId++,
      number: `4477000${String(i).padStart(4, '0')}`,
      country: 'UK',
      provider: 'Whitenoise',
      range_id: 2,
      range_name: 'UK Whitenoise Range',
      is_whitenoise: true,
      status: 'assigned',
      agent_id: 1,
      client_id: null,
      user: '',
      created: nowIso
    });
  }

  // Range 3 (Kenya High Hold API): 120 free in Agent pool
  for (let i = 1; i <= 120; i++) {
    numbers.push({
      id: nextNumId++,
      number: `2547000${String(i).padStart(4, '0')}`,
      country: 'Kenya',
      provider: 'Safaricom',
      range_id: 3,
      range_name: 'Kenya High Hold API',
      status: 'assigned',
      agent_id: 1,
      client_id: null,
      user: '',
      created: nowIso
    });
  }

  const dir = makeFixture({
    settings: {
      site_name: 'HUMAX SMS',
      usd_to_pkr_rate: 280,
      min_payout_pkr: 1500
    },
    sms_ranges: [
      { id: 1, range_name: 'Ghana API Range', name: 'Ghana API Range', country: 'Ghana', provider: 'Orange', prefix: '233', cost: 0.03, company_cost: 0.03, payout: 0.02, payterms: { Weekly: 0.02 }, currency: 'USD' },
      { id: 2, range_name: 'UK Whitenoise Range', name: 'UK Whitenoise Range', country: 'UK', provider: 'Whitenoise', prefix: '447', cost: 0.01, company_cost: 0.01, payout: 0.008, payterm: 'Monthly', payterms: { Monthly: 0.008 }, is_whitenoise: true, currency: 'USD' },
      { id: 3, range_name: 'Kenya High Hold API', name: 'Kenya High Hold API', country: 'Kenya', provider: 'Safaricom', prefix: '254', cost: 0.03, company_cost: 0.03, payout: 0.02, payterms: { Weekly: 0.02 }, currency: 'USD' }
    ],
    agents: [
      { id: 1, username: 'agent_one', password: 'agentpass1', role: 'Agent', status: 'active', whitenoise_access: true, client_weekly_pkr_target: 1500, balance: 0, created: nowIso }
    ],
    clients: [
      { id: 1, username: 'client_fresh', password: 'clientpass1', role: 'Client', agent_id: 1, agent_username: 'agent_one', whitenoise_access: true, status: 'active', balance: 0, balance_pkr: 0, created: nowIso },
      { id: 2, username: 'client_live10', password: 'clientpass2', role: 'Client', agent_id: 1, agent_username: 'agent_one', whitenoise_access: true, status: 'active', balance: 0, balance_pkr: 0, created: nowIso },
      { id: 3, username: 'client_live30', password: 'clientpass3', role: 'Client', agent_id: 1, agent_username: 'agent_one', whitenoise_access: true, status: 'active', balance: 0, balance_pkr: 0, created: nowIso },
      { id: 4, username: 'client_paid_old', password: 'clientpass4', role: 'Client', agent_id: 1, agent_username: 'agent_one', whitenoise_access: false, status: 'active', balance: 0, balance_pkr: 0, created: nowIso }
    ],
    sms_log: [
      // client_fresh: prevMon earned Rs. 2000 (withdrawable in Old Pending) + curMon earned Rs. 600 (ONLY 600 in Live Tracker!)
      {
        id: 1, timestamp: `${prevMon}T10:00:00.000Z`, date: prevMon,
        number: '23350000001', cli: 'OTP', client_id: 1, client_username: 'client_fresh',
        agent_id: 1, agent_username: 'agent_one', payterm: 'Weekly',
        client_amount: 7.1429, client_amount_pkr: 2000, agent_amount: 2, owner_amount: 1, company_rate: 10.1429
      },
      // client_fresh ALSO had an older already-paid week (prevMon2: Rs. 1600) so unpaid_days_pkr must exclude prevMon2!
      {
        id: 2, timestamp: `${prevMon2}T10:00:00.000Z`, date: prevMon2,
        number: '23350000001', cli: 'OTP', client_id: 1, client_username: 'client_fresh',
        agent_id: 1, agent_username: 'agent_one', payterm: 'Weekly',
        client_amount: 5.7143, client_amount_pkr: 1600, agent_amount: 1.5, owner_amount: 0.8, company_rate: 8.0143
      },
      {
        id: 3, timestamp: `${curMon}T10:00:00.000Z`, date: curMon,
        number: '23350000001', cli: 'OTP', client_id: 1, client_username: 'client_fresh',
        agent_id: 1, agent_username: 'agent_one', payterm: 'Weekly',
        client_amount: 2.1429, client_amount_pkr: 600, agent_amount: 1, owner_amount: 0.5, company_rate: 3.6429
      },
      // client_live10: prevMon earned Rs. 900 (< target 1500 -> Non-Withdrawable Old Pending) + curMon Rs. 400 (ONLY 400 in Live Tracker!)
      {
        id: 4, timestamp: `${prevMon}T12:00:00.000Z`, date: prevMon,
        number: '23350000002', cli: 'OTP', client_id: 2, client_username: 'client_live10',
        agent_id: 1, agent_username: 'agent_one', payterm: 'Weekly',
        client_amount: 3.2143, client_amount_pkr: 900, agent_amount: 1, owner_amount: 0.5, company_rate: 4.7143
      },
      {
        id: 5, timestamp: `${curMon}T12:00:00.000Z`, date: curMon,
        number: '23350000002', cli: 'OTP', client_id: 2, client_username: 'client_live10',
        agent_id: 1, agent_username: 'agent_one', payterm: 'Weekly',
        client_amount: 1.4286, client_amount_pkr: 400, agent_amount: 0.5, owner_amount: 0.3, company_rate: 2.2286
      },
      // client_paid_old: prevMon earned Rs. 1750, already Paid -> must NOT appear in Withdrawable or Non-Withdrawable!
      {
        id: 6, timestamp: `${prevMon}T14:00:00.000Z`, date: prevMon,
        number: '23350000003', cli: 'OTP', client_id: 4, client_username: 'client_paid_old',
        agent_id: 1, agent_username: 'agent_one', payterm: 'Weekly',
        client_amount: 6.25, client_amount_pkr: 1750, agent_amount: 1, owner_amount: 0.5, company_rate: 7.75
      }
    ],
    payout_requests: [
      {
        id: 10, user_id: 1, client_id: 1, agent_id: 1, username: 'client_fresh', user: 'client_fresh',
        role: 'Client', payout_type: 'weekly', currency: 'PKR', amount: 1600, amount_pkr: 1600,
        method: 'JazzCash', wallet: '03001112233', status: 'paid',
        tracked_week_start: prevMon2, timestamp: `${prevMon}T08:00:00.000Z`, paid_at: `${prevMon}T09:00:00.000Z`
      },
      {
        id: 11, user_id: 4, client_id: 4, agent_id: 1, username: 'client_paid_old', user: 'client_paid_old',
        role: 'Client', payout_type: 'weekly', currency: 'PKR', amount: 1750, amount_pkr: 1750,
        method: 'JazzCash', wallet: '03004445566', status: 'paid',
        tracked_week_start: prevMon, timestamp: `${curMon}T08:00:00.000Z`, paid_at: `${curMon}T09:00:00.000Z`
      }
    ],
    numbers
  });

  const srv = await startServer(dir, PORT);
  try {
    const [owL, ag1L, clFreshL, clLive10L, clLive30L] = await Promise.all([
      srv.login('HUMAX#SMS', 'ownerpass1'),
      srv.login('agent_one', 'agentpass1'),
      srv.login('client_fresh', 'clientpass1'),
      srv.login('client_live10', 'clientpass2'),
      srv.login('client_live30', 'clientpass3')
    ]);
    check('1. Owner, Agent & all Clients logged in cleanly', owL.ok && ag1L.ok && clFreshL.ok && clLive10L.ok && clLive30L.ok);

    const ow = (m, u, b) => srv.api(m, u, { cookie: owL.cookie, body: b });
    const ag1 = (m, u, b) => srv.api(m, u, { cookie: ag1L.cookie, body: b });
    const clFresh = (m, u, b) => srv.api(m, u, { cookie: clFreshL.cookie, body: b });
    const clLive10 = (m, u, b) => srv.api(m, u, { cookie: clLive10L.cookie, body: b });
    const clLive30 = (m, u, b) => srv.api(m, u, { cookie: clLive30L.cookie, body: b });

    // 2. Flexible max_hold_limit default === 25 + customizable (50, 100), toggle starts OFF
    const saveDef = await ag1('PUT', '/api/agent/client-rates', {
      range_id: 1, client_rate_pkr: 3.5, allocation_mode: 'request', batch_size: 25, daily_request_limit: 1, published: true
    });
    const pinRes = await ag1('POST', '/api/user/rate-pin/create', { pin: '1234', confirm_pin: '1234' });
    const saveCustom50 = await ag1('PUT', '/api/agent/client-rates', {
      range_id: 1, client_rate_pkr: 3.5, allocation_mode: 'request', batch_size: 25, daily_request_limit: 1, max_hold_limit: 50, published: true, rate_pin: '1234'
    });
    const saveWn50 = await ag1('PUT', '/api/agent/client-rates', {
      range_id: 2, client_rate_pkr: 2.0, allocation_mode: 'request', batch_size: 25, daily_request_limit: 1, max_hold_limit: 50, published: true
    });
    const saveHigh100 = await ag1('PUT', '/api/agent/client-rates', {
      range_id: 3, client_rate_pkr: 4.0, allocation_mode: 'self_allocate', batch_size: 25, daily_request_limit: 2, max_hold_limit: 100, published: true
    });
    const agRatesOff = await ag1('GET', '/api/agent/client-rates');
    check('2. Default max_hold_limit is 25, Agent sets flexible 50 & 100, and auto_first25_request_mode starts false',
      saveDef.status === 200 && saveDef.data?.item?.max_hold_limit === 25 &&
      saveCustom50.status === 200 && saveCustom50.data?.item?.max_hold_limit === 50 &&
      saveWn50.status === 200 && saveWn50.data?.item?.max_hold_limit === 50 &&
      saveHigh100.status === 200 && saveHigh100.data?.item?.max_hold_limit === 100 &&
      agRatesOff.data?.auto_first25_request_mode === false,
      JSON.stringify({ def: saveDef.data?.item?.max_hold_limit, custom50: saveCustom50.status, toggle: agRatesOff.data?.auto_first25_request_mode }));

    // 3. When toggle is OFF, classic per-range rules govern (Range 1 & WN stay request; Range 3 stays self_allocate)
    const [rcOffMain, rcOffWn, selfBlockedOffR1, selfBlockedOffWn] = await Promise.all([
      clFresh('GET', '/api/client/rate-card?workspace=main'),
      clFresh('GET', '/api/client/rate-card?workspace=whitenoise'),
      clFresh('POST', '/api/numbers/agent-allocate', { range_id: 1, range_name: 'Ghana API Range', count: 5 }),
      clFresh('POST', '/api/numbers/agent-allocate', { range_id: 2, range_name: 'UK Whitenoise Range', count: 5 })
    ]);
    const r1Off = (rcOffMain.data?.ranges || []).find(r => r.range_id === 1);
    const r3Off = (rcOffMain.data?.ranges || []).find(r => r.range_id === 3);
    const r2Off = (rcOffWn.data?.ranges || []).find(r => r.range_id === 2);
    check('3. When Auto Rule is UNTICKED, classic per-range modes apply (R1=request, WN=request, R3=self_allocate max 100)',
      rcOffMain.data?.auto_first25_request_mode === false &&
      r1Off?.allocation_mode === 'request' && r2Off?.allocation_mode === 'request' &&
      r3Off?.allocation_mode === 'self_allocate' && r3Off?.max_hold_limit === 100 &&
      selfBlockedOffR1.status === 403 && selfBlockedOffWn.status === 403);

    // 4. Only Agent can toggle Auto First-25 Rule
    const [nonAgentToggle1, nonAgentToggle2, agentToggleOn] = await Promise.all([
      clFresh('PUT', '/api/agent/auto-first25-mode', { enabled: true }),
      ow('PUT', '/api/agent/auto-first25-mode', { enabled: true }),
      ag1('PUT', '/api/agent/auto-first25-mode', { enabled: true })
    ]);
    check('4. PUT /api/agent/auto-first25-mode restricts to Agent (403 for Client/Owner) & enables cleanly (200)',
      nonAgentToggle1.status === 403 && nonAgentToggle2.status === 403 &&
      agentToggleOn.status === 200 && agentToggleOn.data?.auto_first25_request_mode === true);

    // 5. Immediate Live Evaluation when ticked:
    // - client_live10 (10 pre-held) -> self_allocate with self_alloc_remaining === 15
    // - client_live30 (30 pre-held) -> IMMEDIATELY request with hold_remaining === 20 (50 - 30) & Self-Alloc 403
    const [rc10, rc30, selfTooMany10, selfOk15, selfBlocked30, reqOk30] = await Promise.all([
      clLive10('GET', '/api/client/rate-card?workspace=main'),
      clLive30('GET', '/api/client/rate-card?workspace=main'),
      clLive10('POST', '/api/numbers/agent-allocate', { range_id: 1, range_name: 'Ghana API Range', count: 20 }),
      clLive10('POST', '/api/numbers/agent-allocate', { range_id: 1, range_name: 'Ghana API Range', count: 15 }),
      clLive30('POST', '/api/numbers/agent-allocate', { range_id: 1, range_name: 'Ghana API Range', count: 1 }),
      clLive30('POST', '/api/numbers/request', { range_id: 1, range_name: 'Ghana API Range', quantity: 20 })
    ]);
    const r1_10 = (rc10.data?.ranges || []).find(r => r.range_id === 1);
    const r1_30 = (rc30.data?.ranges || []).find(r => r.range_id === 1);
    const rc10After = await clLive10('GET', '/api/client/rate-card?workspace=main');
    const r1_10After = (rc10After.data?.ranges || []).find(r => r.range_id === 1);
    check('5. Ticking Auto Rule checks live numbers immediately: 10 held gets 15 more then switches to Request; 30 held immediately uses Request (up to 50 hold)',
      r1_10?.allocation_mode === 'self_allocate' && r1_10?.self_alloc_remaining === 15 &&
      selfTooMany10.status === 400 && selfOk15.status === 200 && selfOk15.data?.allocated === 15 &&
      r1_10After?.allocation_mode === 'request' && r1_10After?.held_count === 25 &&
      r1_30?.allocation_mode === 'request' && r1_30?.total_held_count === 30 && r1_30?.hold_remaining === 20 && r1_30?.max_requestable_now === 20 &&
      selfBlocked30.status === 403 && reqOk30.status === 200,
      JSON.stringify({ r1_10, r1_10After, r1_30, req30Status: reqOk30.status, req30Data: reqOk30.data }));

    // 6. Fresh client on both API (Range 1) & Whitenoise (Range 2) -> first 25 Self-Allocate, Request blocked < 25
    const [rcFreshMain0, rcFreshWn0, preReqApi, preReqWn] = await Promise.all([
      clFresh('GET', '/api/client/rate-card?workspace=main'),
      clFresh('GET', '/api/client/rate-card?workspace=whitenoise'),
      clFresh('POST', '/api/numbers/request', { range_id: 1, range_name: 'Ghana API Range', quantity: 25 }),
      clFresh('POST', '/api/numbers/request', { range_id: 2, range_name: 'UK Whitenoise Range', quantity: 25 })
    ]);
    const frApi0 = (rcFreshMain0.data?.ranges || []).find(r => r.range_id === 1);
    const frWn0 = (rcFreshWn0.data?.ranges || []).find(r => r.range_id === 2);
    check('6. Fresh Client starts in self_allocate (0/25) on both API and Whitenoise; Request <25 blocked (403)',
      frApi0?.allocation_mode === 'self_allocate' && frApi0?.self_alloc_remaining === 25 &&
      frWn0?.allocation_mode === 'self_allocate' && frWn0?.self_alloc_remaining === 25 &&
      preReqApi.status === 403 && preReqWn.status === 403);

    // 7. Fresh client self-allocates 25 on both API & Whitenoise, #26 Self-Allocate rejected, THEN SAME-DAY Request succeeds!
    const wnSelf10 = await clFresh('POST', '/api/numbers/agent-allocate', { range_id: 2, range_name: 'UK Whitenoise Range', count: 10 });
    const wnSelf20 = await clFresh('POST', '/api/numbers/agent-allocate', { range_id: 2, range_name: 'UK Whitenoise Range', count: 20 });
    const wnSelf15 = await clFresh('POST', '/api/numbers/agent-allocate', { range_id: 2, range_name: 'UK Whitenoise Range', count: 15 });
    const apiSelf25 = await clFresh('POST', '/api/numbers/agent-allocate', { range_id: 1, range_name: 'Ghana API Range', count: 25 });
    const extraSelfApi = await clFresh('POST', '/api/numbers/agent-allocate', { range_id: 1, range_name: 'Ghana API Range', count: 1 });
    const extraSelfWn = await clFresh('POST', '/api/numbers/agent-allocate', { range_id: 2, range_name: 'UK Whitenoise Range', count: 1 });
    const sameDayReqApi = await clFresh('POST', '/api/numbers/request', { range_id: 1, range_name: 'Ghana API Range', quantity: 25 });
    const sameDayReqWn = await clFresh('POST', '/api/numbers/request', { range_id: 2, range_name: 'UK Whitenoise Range', quantity: 25 });
    check('7. Self-allocate caps at 25 (partial 10+15 works, >25 rejected 403), then SAME-DAY post-25 Request succeeds (200) on both API & Whitenoise',
      wnSelf10.status === 200 && wnSelf20.status === 400 && wnSelf15.status === 200 &&
      apiSelf25.status === 200 && extraSelfApi.status === 403 && extraSelfWn.status === 403 &&
      sameDayReqApi.status === 200 && sameDayReqWn.status === 200,
      JSON.stringify({ sameDayReqApi: sameDayReqApi.status, sameDayReqWn: sameDayReqWn.status }));

    // 8. Fulfilling Whitenoise request hits Agent max_hold_limit 50; High Hold Range 3 keeps 100 hold limit
    const fulfillWn = await ag1('POST', `/api/agent-requests/${sameDayReqWn.data.request.id}/fulfill`, { count: 25 });
    const [rcFreshWn50, rcFreshMainAfter] = await Promise.all([
      clFresh('GET', '/api/client/rate-card?workspace=whitenoise'),
      clFresh('GET', '/api/client/rate-card?workspace=main')
    ]);
    const frWn50 = (rcFreshWn50.data?.ranges || []).find(r => r.range_id === 2);
    const frR3 = (rcFreshMainAfter.data?.ranges || []).find(r => r.range_id === 3);
    check('8. Flexible per-range hold limits enforced: WN hits 50 hold_limit while Range 3 preserves 100 max_hold_limit',
      fulfillWn.status === 200 && frWn50?.held_count === 50 && frWn50?.hold_remaining === 0 && frWn50?.block_reason === 'hold_limit' &&
      frR3?.max_hold_limit === 100 && frR3?.self_alloc_remaining === 25);

    // 9. Returning numbers below 25 on Range 1 drops client_live10 back to self_allocate automatically
    const retRes = await clLive10('POST', '/api/numbers/return', {
      number_ids: [1, 2, 3, 4, 5]
    });
    const rcAfterRet = await clLive10('GET', '/api/client/rate-card?workspace=main');
    const r1AfterRet = (rcAfterRet.data?.ranges || []).find(r => r.range_id === 1);
    const returnDropOk = retRes.status === 200 && r1AfterRet?.held_count === 20 && r1AfterRet?.allocation_mode === 'self_allocate' && r1AfterRet?.self_alloc_remaining === 5;
    check('9. Returning numbers below 25 drops range back into self_allocate (5 remaining to reach 25)', returnDropOk, JSON.stringify({ retStatus: retRes.status, retData: retRes.data, r1AfterRet }));

    // 10. Agent unticking checkbox immediately restores classic per-range rules (Whitenoise -> request, Range 1 -> request)
    const toggleOff = await ag1('PUT', '/api/agent/auto-first25-mode', { enabled: false });
    const [rcOffAgainMain, rcOffAgainWn] = await Promise.all([
      clFresh('GET', '/api/client/rate-card?workspace=main'),
      clFresh('GET', '/api/client/rate-card?workspace=whitenoise')
    ]);
    const r1OffAgain = (rcOffAgainMain.data?.ranges || []).find(r => r.range_id === 1);
    const r2OffAgain = (rcOffAgainWn.data?.ranges || []).find(r => r.range_id === 2);
    check('10. Unticking Auto Rule restores classic per-range Client Mode immediately',
      toggleOff.status === 200 && toggleOff.data?.auto_first25_request_mode === false &&
      r1OffAgain?.allocation_mode === 'request' && r2OffAgain?.allocation_mode === 'request');

    // 11. Agent Payment Tracker: Live Week strictly current Mon-Sun only (ZERO carryover) + Old Pending split Top Withdrawable / Bottom Non-Withdrawable (Paid hidden)
    const [liveTr, oldTr] = await Promise.all([
      ag1('GET', '/api/agent/client-payment-tracker'),
      ag1('GET', '/api/agent/client-payment-tracker?mode=old')
    ]);
    const liveAll = [...(liveTr.data?.reached_clients || []), ...(liveTr.data?.tracking_clients || [])];
    const liveFresh = liveAll.find(r => Number(r.client_id) === 1);
    const live10 = liveAll.find(r => Number(r.client_id) === 2);
    check('11. Live Tracker shows strictly Current Week only (client_fresh=600, client_live10=400, zero carryover)',
      liveTr.status === 200 &&
      liveFresh && Number(liveFresh.week_total_pkr) === 600 && Number(liveFresh.this_week_only_pkr) === 600 && Number(liveFresh.carried_over_pkr) === 0 &&
      live10 && Number(live10.week_total_pkr) === 400 && Number(live10.this_week_only_pkr) === 400 && Number(live10.carried_over_pkr) === 0,
      JSON.stringify({ liveFresh, live10 }));

    const wItems = oldTr.data?.old_withdrawable_items || [];
    const nwItems = oldTr.data?.old_non_withdrawable_items || [];
    const oldFreshW = wItems.find(r => Number(r.client_id) === 1);
    const oldLive10NW = nwItems.find(r => Number(r.client_id) === 2);
    const paidInOldSplit = [...wItems, ...nwItems].some(r => Number(r.client_id) === 4 || r.status === 'paid');
    const freshUnpaidDaysSum = (oldFreshW?.unpaid_days_pkr || []).reduce((s, v) => s + Number(v || 0), 0);
    check('12. Old Pending splits Top Withdrawable (>=1500 unpaid, excluding paid prevMon2 from unpaid_days_pkr) & Bottom Non-Withdrawable (<1500) and hides Paid members',
      oldTr.status === 200 &&
      Boolean(oldFreshW) && Number(oldFreshW.week_remaining_unpaid_pkr) === 2000 && Math.abs(freshUnpaidDaysSum - 2000) < 0.01 &&
      Boolean(oldLive10NW) && Number(oldLive10NW.week_remaining_unpaid_pkr) === 900 &&
      !wItems.some(r => Number(r.client_id) === 2) &&
      !paidInOldSplit,
      JSON.stringify({ wCount: wItems.length, nwCount: nwItems.length, oldFreshW, oldLive10NW, paidInOldSplit }));

    // 13. Independent Whitenoise vs Main API toggle via PUT /api/agent/auto-first25-mode { workspace }
    const wnOnlyOn = await ag1('PUT', '/api/agent/auto-first25-mode', { enabled: true, workspace: 'whitenoise' });
    const [rcMainSplit, rcWnSplit] = await Promise.all([
      clLive10('GET', '/api/client/rate-card?workspace=main'),
      clLive10('GET', '/api/client/rate-card?workspace=whitenoise')
    ]);
    const r1Split = (rcMainSplit.data?.ranges || []).find(r => r.range_id === 1);
    const r2Split = (rcWnSplit.data?.ranges || []).find(r => r.range_id === 2);
    check('13. Enabling Auto Rule on Whitenoise workspace leaves Main API in classic mode independently',
      wnOnlyOn.status === 200 &&
      wnOnlyOn.data?.wn_auto_first25_request_mode === true &&
      wnOnlyOn.data?.auto_first25_request_mode === false &&
      r1Split?.allocation_mode === 'request' &&
      r2Split?.allocation_mode === 'self_allocate',
      JSON.stringify({ wnOnlyOn: wnOnlyOn.data, r1Mode: r1Split?.allocation_mode, r2Mode: r2Split?.allocation_mode }));

    // 14. Frontend wiring checks for CRS & WN Ranges Add Auto-First-25 checkbox, clean pgSmsRanges, and Old Pending 2-box split
    const agentPagesJs = fs.readFileSync(path.resolve('humex-sms/static/js/agent-pages.js'), 'utf8');
    const clientPagesJs = fs.readFileSync(path.resolve('humex-sms/static/js/client-pages.js'), 'utf8');
    const agRangesSlice = agentPagesJs.slice(
      agentPagesJs.indexOf('async function pgSmsRanges'),
      agentPagesJs.indexOf('function zyViewAgentRange')
    );
    check('14. Frontend wires CRS + WN Ranges Add Auto-First-25 cards, restores clean pgSmsRanges without Bulk/Paste header buttons, and wires Old Pending 2-box split',
      agentPagesJs.includes('crs-auto25-card') &&
      agentPagesJs.includes('wn-auto25-card') &&
      agentPagesJs.includes('zyCrsToggleAutoFirst25Mode') &&
      agentPagesJs.includes('zyWnToggleAutoFirst25Mode') &&
      !agRangesSlice.includes('Take Bulk from Pool') &&
      !agRangesSlice.includes('Add / Paste Numbers') &&
      !agRangesSlice.includes('addToRangeBtnHtml') &&
      agentPagesJs.includes('1. Withdrawable Old Pending') &&
      agentPagesJs.includes('2. Non-Withdrawable Old Pending') &&
      !agentPagesJs.includes('Old Weeks Unpaid') &&
      !agentPagesJs.includes('zyCptToggleArchivePaid') &&
      clientPagesJs.includes('auto_first25_request_mode'));

    const ok = summary('AUTO FIRST-25 TOGGLE, FLEXIBLE HOLD & PAYMENT TRACKER');
    process.exitCode = ok ? 0 : 1;
  } finally {
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
