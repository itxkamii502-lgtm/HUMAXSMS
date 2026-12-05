import fs from 'fs';
import path from 'path';
import { makeFixture, startServer, check, summary, readJson } from './lib.js';

const PORT = 3499;

async function run() {
  const dir = makeFixture({
    sms_ranges: [
      { id: 1, range_name: 'Ghana Self Range', name: 'Ghana Self Range', country: 'Ghana', provider: 'Orange', prefix: '233', cost: 0.03, company_cost: 0.03, payout: 0.02, payterms: { Weekly: 0.02 }, currency: 'USD' },
      { id: 2, range_name: 'Kenya Request Range', name: 'Kenya Request Range', country: 'Kenya', provider: 'Safaricom', prefix: '254', cost: 0.025, company_cost: 0.025, payout: 0.015, payterms: { Weekly: 0.015 }, currency: 'USD' }
    ],
    clients: [
      {
        id: 1, username: 'client_one', password: 'clientpass1', role: 'Client', agent_id: 1, agent_username: 'agent_one',
        status: 'active', balance: 0, balance_pkr: 0, created: new Date().toISOString()
      }
    ],
    numbers: [
      { id: 1, number: '233500000001', country: 'Ghana', provider: 'Orange', range_id: 1, range_name: 'Ghana Self Range', status: 'assigned', agent_id: 1, client_id: null, user: '', created: new Date().toISOString() },
      { id: 2, number: '233500000002', country: 'Ghana', provider: 'Orange', range_id: 1, range_name: 'Ghana Self Range', status: 'assigned', agent_id: 1, client_id: null, user: '', created: new Date().toISOString() },
      { id: 3, number: '254700000003', country: 'Kenya', provider: 'Safaricom', range_id: 2, range_name: 'Kenya Request Range', status: 'assigned', agent_id: 1, client_id: null, user: '', created: new Date().toISOString() },
      { id: 4, number: '254700000004', country: 'Kenya', provider: 'Safaricom', range_id: 2, range_name: 'Kenya Request Range', status: 'assigned', agent_id: 1, client_id: null, user: '', created: new Date().toISOString() },
      { id: 5, number: '233500000005', country: 'Ghana', provider: 'Orange', range_id: 1, range_name: 'Ghana Self Range', status: 'available', agent_id: null, client_id: null, user: '', created: new Date().toISOString() }
    ]
  });

  const srv = await startServer(dir, PORT);
  try {
    const owLogin = await srv.login('Kamran_Bhatti', 'ownerpass1');
    const ag1Login = await srv.login('agent_one', 'agentpass1');
    const cl1Login = await srv.login('client_one', 'clientpass1');
    check('1. Actors logged in cleanly', owLogin.ok && ag1Login.ok && cl1Login.ok);

    const ow = (m, u, b) => srv.api(m, u, { cookie: owLogin.cookie, body: b });
    const ag1 = (m, u, b) => srv.api(m, u, { cookie: ag1Login.cookie, body: b });
    const cl1 = (m, u, b) => srv.api(m, u, { cookie: cl1Login.cookie, body: b });

    // Confirm global client_alloc_mode defaults to 'request'
    const clPolicy = await cl1('GET', '/api/numbers/allocation-policy');
    check('2. Global client policy starts as request', clPolicy.status === 200 && clPolicy.data?.mode === 'request');

    // Invalid allocation_mode is rejected (400)
    const badModeRes = await ag1('PUT', '/api/agent/client-rates', {
      range_id: 1,
      client_rate_pkr: 3.5,
      batch_size: 25,
      daily_request_limit: 2,
      max_hold_limit: 50,
      allocation_mode: 'invalid_mode'
    });
    check('3. Invalid allocation_mode rejected with 400', badModeRes.status === 400);

    // Agent configures Range 1 -> self_allocate and Range 2 -> request
    const saveR1 = await ag1('PUT', '/api/agent/client-rates', {
      range_id: 1,
      client_rate_pkr: 3.5,
      batch_size: 25,
      daily_request_limit: 2,
      max_hold_limit: 50,
      allocation_mode: 'self_allocate',
      published: true
    });
    const saveR2 = await ag1('PUT', '/api/agent/client-rates', {
      range_id: 2,
      client_rate_pkr: 2.8,
      batch_size: 25,
      daily_request_limit: 2,
      max_hold_limit: 50,
      allocation_mode: 'request',
      published: true
    });
    check('4. Agent saves Range 1 (self_allocate) & Range 2 (request)',
      saveR1.status === 200 && saveR1.data?.item?.allocation_mode === 'self_allocate' &&
      saveR2.status === 200 && saveR2.data?.item?.allocation_mode === 'request');

    // GET /api/agent/client-rates returns per-range allocation_mode
    const agRates = await ag1('GET', '/api/agent/client-rates');
    const agR1 = (agRates.data?.ranges || []).find(r => r.range_id === 1);
    const agR2 = (agRates.data?.ranges || []).find(r => r.range_id === 2);
    check('5. GET /api/agent/client-rates exposes per-range allocation_mode',
      agR1?.allocation_mode === 'self_allocate' && agR2?.allocation_mode === 'request');

    // GET /api/client/rate-card exposes per-range allocation_mode
    const clCard = await cl1('GET', '/api/client/rate-card');
    const clR1 = (clCard.data?.ranges || []).find(r => r.range_id === 1);
    const clR2 = (clCard.data?.ranges || []).find(r => r.range_id === 2);
    check('6. GET /api/client/rate-card exposes per-range allocation_mode',
      clR1?.allocation_mode === 'self_allocate' && clR2?.allocation_mode === 'request');

    // Range 1 (self_allocate): Request blocked (403), Self-Allocate succeeds (200)
    const reqOnSelfRange = await cl1('POST', '/api/numbers/request', {
      range_id: 1,
      range_name: 'Ghana Self Range',
      quantity: 1
    });
    check('7a. Client Request on self_allocate Range 1 is blocked (403)', reqOnSelfRange.status === 403);

    const selfAllocOnR1 = await cl1('POST', '/api/numbers/agent-allocate', {
      range_id: 1,
      range_name: 'Ghana Self Range',
      count: 1
    });
    check('7b. Client Self-Allocate on self_allocate Range 1 succeeds (200)',
      selfAllocOnR1.status === 200 && selfAllocOnR1.data?.allocated === 1);

    const numsAfterR1 = readJson(dir, 'numbers');
    const allocatedR1Num = numsAfterR1.find(n => Number(n.id) === 1);
    check('7c. Allocated Range 1 number stamped with client_id=1, self source & PKR rate',
      allocatedR1Num && Number(allocatedR1Num.client_id) === 1 && allocatedR1Num.client_assign_source === 'self' && allocatedR1Num.client_rate_pkr === 3.5);

    // Range 2 (request): Self-Allocate blocked (403), Request succeeds (200)
    const selfOnReqRange = await cl1('POST', '/api/numbers/agent-allocate', {
      range_id: 2,
      range_name: 'Kenya Request Range',
      count: 1
    });
    check('8a. Client Self-Allocate on request Range 2 is blocked (403)', selfOnReqRange.status === 403);

    const reqOnR2 = await cl1('POST', '/api/numbers/request', {
      range_id: 2,
      range_name: 'Kenya Request Range',
      quantity: 25
    });
    check('8b. Client Request on request Range 2 succeeds (200)',
      reqOnR2.status === 200 && reqOnR2.data?.request?.range_id === 2);

    // Flip global client_alloc_mode to self_allocate -> per-range config MUST still take priority!
    await ow('POST', '/api/settings', { client_alloc_mode: 'self_allocate' });
    const selfOnR2AfterGlobalFlip = await cl1('POST', '/api/numbers/agent-allocate', {
      range_id: 2,
      range_name: 'Kenya Request Range',
      count: 1
    });
    check('9. Per-range "request" overrides global client_alloc_mode="self_allocate" (403)',
      selfOnR2AfterGlobalFlip.status === 403);

    // Agent creates Security PIN and switches Range 2 -> self_allocate and Range 1 -> request
    const pinRes = await ag1('POST', '/api/user/rate-pin/create', { pin: '5544', confirm_pin: '5544' });
    check('10a. Agent creates Security PIN', pinRes.status === 200);

    const flipModes = await ag1('PUT', '/api/agent/client-rates', {
      rate_pin: '5544',
      items: [
        { range_id: 1, client_rate_pkr: 3.5, batch_size: 25, daily_request_limit: 2, max_hold_limit: 50, allocation_mode: 'request', published: true },
        { range_id: 2, client_rate_pkr: 2.8, batch_size: 25, daily_request_limit: 2, max_hold_limit: 50, allocation_mode: 'self_allocate', published: true }
      ]
    });
    check('10b. Agent flips Range 1 -> request and Range 2 -> self_allocate with PIN',
      flipModes.status === 200 && flipModes.data?.saved_count === 2);

    const selfOnR1NowBlocked = await cl1('POST', '/api/numbers/agent-allocate', {
      range_id: 1,
      range_name: 'Ghana Self Range',
      count: 1
    });
    const reqOnR1NowOk = await cl1('POST', '/api/numbers/request', {
      range_id: 1,
      range_name: 'Ghana Self Range',
      quantity: 25
    });
    const reqOnR2NowBlocked = await cl1('POST', '/api/numbers/request', {
      range_id: 2,
      range_name: 'Kenya Request Range',
      quantity: 25
    });
    const selfOnR2NowOk = await cl1('POST', '/api/numbers/agent-allocate', {
      range_id: 2,
      range_name: 'Kenya Request Range',
      count: 1
    });
    check('11. Client behavior flips dynamically per range after Agent update',
      selfOnR1NowBlocked.status === 403 &&
      reqOnR1NowOk.status === 200 &&
      reqOnR2NowBlocked.status === 403 &&
      selfOnR2NowOk.status === 200,
      JSON.stringify({
        selfR1: selfOnR1NowBlocked.status,
        reqR1: reqOnR1NowOk.status,
        reqR2: reqOnR2NowBlocked.status,
        selfR2: selfOnR2NowOk.status
      }));

    // Agent's own policy stays governed by Owner's agent_alloc_mode (not client rate allocation_mode)
    const agSelfAllocBlocked = await ag1('POST', '/api/numbers/agent-allocate', {
      range_id: 1,
      range_name: 'Ghana Self Range',
      count: 1
    });
    check('12. Agent own allocation policy remains unaffected (403 when agent mode is request)',
      agSelfAllocBlocked.status === 403);

    // Frontend UI wiring checks
    const agentPagesJs = fs.readFileSync(path.resolve('humex-sms/static/js/agent-pages.js'), 'utf8');
    const clientPagesJs = fs.readFileSync(path.resolve('humex-sms/static/js/client-pages.js'), 'utf8');
    const sharedUiJs = fs.readFileSync(path.resolve('humex-sms/static/js/shared-ui-kit.js'), 'utf8');
    const css = fs.readFileSync(path.resolve('humex-sms/static/css/humex-panel.css'), 'utf8');
    check('13. Frontend files wire Client Mode column, handlers & per-range modals cleanly',
      agentPagesJs.includes('<th>Client Mode</th>') &&
      agentPagesJs.includes('zyCrsOnAllocModeChange') &&
      agentPagesJs.includes('crs-mode-') &&
      clientPagesJs.includes('rowSelfAlloc') &&
      clientPagesJs.includes('r.allocation_mode') &&
      sharedUiJs.includes('rangeObj.allocation_mode') &&
      css.includes('.zy-crs-mode-select'));

    const ok = summary('PER-RANGE ALLOCATION MODE (CLIENT RATE SET)');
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
