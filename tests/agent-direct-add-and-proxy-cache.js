import fs from 'fs';
import http from 'http';
import path from 'path';
import { makeFixture, startServer, check, summary, readJson } from './lib.js';

const PORT = 3498;

function startStaticMockPortal() {
  let jsFetchCount = 0;
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    if (u.pathname === '/login') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html><head><script src="/assets/app.js"></script></head><body>Portal Login</body></html>');
      return;
    }
    if (u.pathname === '/assets/app.js') {
      jsFetchCount++;
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(`console.log("portal asset ok v${jsFetchCount}");`);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });
  return {
    srv,
    getJsFetchCount: () => jsFetchCount,
    start: () => new Promise(resolve => srv.listen(0, '127.0.0.1', () => resolve(srv.address().port))),
    stop: () => new Promise(resolve => srv.close(resolve))
  };
}

async function rawFetch(base, reqPath, cookie) {
  const res = await fetch(`${base}${reqPath}`, {
    method: 'GET',
    headers: cookie ? { Cookie: cookie } : {},
    redirect: 'manual'
  });
  return {
    status: res.status,
    headers: Object.fromEntries(res.headers.entries()),
    body: await res.text()
  };
}

async function run() {
  const mockPortal = startStaticMockPortal();
  const extPort = await mockPortal.start();
  const extLoginUrl = `http://127.0.0.1:${extPort}/login`;

  const dir = makeFixture({
    agents: [
      { id: 1, username: 'agent_one', password: 'agentpass1', role: 'Agent', whitenoise_access: true, status: 'active', balance: 0, created: new Date().toISOString() },
      { id: 2, username: 'agent_two', password: 'agentpass2', role: 'Agent', whitenoise_access: false, status: 'active', balance: 0, created: new Date().toISOString() }
    ],
    clients: [
      { id: 1, username: 'client_one', password: 'clientpass1', role: 'Client', agent_id: 1, agent_username: 'agent_one', whitenoise_access: true, status: 'active', balance: 0, created: new Date().toISOString() },
      { id: 2, username: 'client_two', password: 'clientpass2', role: 'Client', agent_id: 2, agent_username: 'agent_two', whitenoise_access: false, status: 'active', balance: 0, created: new Date().toISOString() }
    ],
    sms_ranges: [
      { id: 1, range_name: 'UK API Range', name: 'UK API Range', country: 'UK', provider: 'Vodafone', prefix: '44', cost: 0.03, company_cost: 0.03, payout: 0.02, payterms: { Weekly: 0.02 }, currency: 'USD', active: true },
      { id: 2, range_name: 'US WN Range {W}', name: 'US WN Range {W}', country: 'USA', provider: 'Whitenoise', prefix: '1', cost: 0.02, company_cost: 0.02, payout: 0.015, payterms: { Monthly: 0.015 }, currency: 'USD', is_whitenoise: true, active: true },
      { id: 3, range_name: 'Blocked Range', name: 'Blocked Range', country: 'Spain', provider: 'Orange', prefix: '34', cost: 0.02, payout: 0.01, payterms: { Weekly: 0.01 }, active: false, range_status: 'blocked' }
    ],
    numbers: [
      { id: 1, number: '447700000001', country: 'UK', provider: 'Vodafone', range_id: 1, range_name: 'UK API Range', status: 'available', agent_id: null, client_id: null, created: new Date().toISOString() },
      { id: 2, number: '447700000002', country: 'UK', provider: 'Vodafone', range_id: 1, range_name: 'UK API Range', status: 'available', agent_id: null, client_id: null, created: new Date().toISOString() },
      { id: 3, number: '447700000003', country: 'UK', provider: 'Vodafone', range_id: 1, range_name: 'UK API Range', status: 'available', agent_id: null, client_id: null, created: new Date().toISOString() },
      { id: 4, number: '12025550001', country: 'USA', provider: 'Whitenoise', range_id: 2, range_name: 'US WN Range {W}', status: 'available', agent_id: null, client_id: null, is_whitenoise: true, created: new Date().toISOString() },
      { id: 5, number: '12025550002', country: 'USA', provider: 'Whitenoise', range_id: 2, range_name: 'US WN Range {W}', status: 'available', agent_id: null, client_id: null, is_whitenoise: true, created: new Date().toISOString() }
    ],
    agent_client_rates: [
      { id: 1, agent_id: 1, range_id: 1, range_name: 'UK API Range', payterm: 'Weekly', client_rate_pkr: 4.0, published: true }
    ],
    number_requests: [
      { id: 1, agent_id: 1, agent_username: 'agent_one', requester_role: 'agent', range_id: 1, range_name: 'UK API Range', status: 'pending', quantity: 5, created: new Date().toISOString() }
    ],
    settings: {
      site_name: 'HUMAX SMS',
      agent_alloc_mode: 'self_allocate'
    }
  });

  const srv = await startServer(dir, PORT, { ALLOW_LOCAL_WN_PROXY_TEST: '1', HUMEX_SKIP_ASSET_WARM: '1' });
  const base = `http://127.0.0.1:${PORT}`;
  try {
    const owLogin = await srv.login('HUMAX#SMS', 'ownerpass1');
    const ag1Login = await srv.login('agent_one', 'agentpass1');
    const ag2Login = await srv.login('agent_two', 'agentpass2');
    check('1. Actors logged in cleanly', owLogin.ok && ag1Login.ok && ag2Login.ok);

    const ow = (m, u, b) => srv.api(m, u, { cookie: owLogin.cookie, body: b });
    const ag1 = (m, u, b) => srv.api(m, u, { cookie: ag1Login.cookie, body: b });
    const ag2 = (m, u, b) => srv.api(m, u, { cookie: ag2Login.cookie, body: b });

    await ag1('PUT', '/api/whitenoise/portal', { url: extLoginUrl });

    // 2. Proxy asset cache HIT & HTML no-store check
    const htmlRes = await rawFetch(base, '/wn-portal-proxy/login', ag1Login.cookie);
    const jsMiss = await rawFetch(base, '/wn-portal-proxy/assets/app.js', ag1Login.cookie);
    const jsHit = await rawFetch(base, '/wn-portal-proxy/assets/app.js', ag1Login.cookie);
    check('2. Proxy caches static JS/CSS assets (MISS then HIT) while HTML remains no-store',
      htmlRes.status === 200 &&
      String(htmlRes.headers['cache-control'] || '').includes('no-store') &&
      jsMiss.status === 200 &&
      jsHit.status === 200 &&
      jsHit.headers['x-wn-portal-cache'] === 'HIT' &&
      String(jsHit.headers['cache-control'] || '').includes('max-age=1800') &&
      mockPortal.getJsFetchCount() === 1,
      JSON.stringify({ htmlStatus: htmlRes.status, jsMissHdr: jsMiss.headers['x-wn-portal-cache'], jsHitHdr: jsHit.headers['x-wn-portal-cache'], fetches: mockPortal.getJsFetchCount() })
    );

    // 3. Backend request records routes remain intact (Owner hide is frontend-only)
    const reqListRes = await ow('GET', '/api/agent-requests');
    const reqItems = Array.isArray(reqListRes.data) ? reqListRes.data : (reqListRes.data?.data || reqListRes.data?.requests || []);
    check('3. Backend request records endpoint stays functional while Owner UI hides them',
      reqListRes.status === 200 && Array.isArray(reqItems) && reqItems.length === 1);

    // 4. Agent direct bulk take from Owner Master Pool (main API + direct-to-Client)
    const bulkSelfMain = await ag1('POST', '/api/numbers/bulk-allocate', {
      target_type: 'self',
      range_id: 1,
      count: 2
    });
    const bulkSelfDirectClient = await ag1('POST', '/api/numbers/bulk-allocate', {
      target_type: 'self',
      range_id: 1,
      count: 1,
      assign_to_client_id: 1
    });
    check('4. Agent bulk-takes numbers directly from Owner pool (both to Agent pool & straight to Client)',
      bulkSelfMain.status === 200 && bulkSelfMain.data?.allocated === 2 &&
      bulkSelfDirectClient.status === 200 && bulkSelfDirectClient.data?.allocated === 1 &&
      bulkSelfDirectClient.data?.to_user === 'client_one');

    // 5. Agent direct bulk take in Whitenoise workspace
    const bulkSelfWn = await ag1('POST', '/api/numbers/bulk-allocate', {
      target_type: 'self',
      range_id: 2,
      count: 2,
      assign_to_client_id: 1
    });
    check('5. Agent with Whitenoise access bulk-takes Whitenoise numbers directly from Owner pool',
      bulkSelfWn.status === 200 && bulkSelfWn.data?.allocated === 2 && bulkSelfWn.data?.payterm === 'Monthly');

    // 6. Agent cross-tenant / disabled Whitenoise negative checks
    const ag2WnBlocked = await ag2('POST', '/api/numbers/bulk-allocate', { target_type: 'self', range_id: 2, count: 1 });
    const ag1CrossAgentBlocked = await ag1('POST', '/api/numbers/bulk-allocate', { target_type: 'agent', target_id: 2, range_id: 1, count: 1 });
    const ag1WrongClientBlocked = await ag1('POST', '/api/numbers/bulk-allocate', { target_type: 'self', range_id: 1, count: 1, assign_to_client_id: 2 });
    check('6. Negative guards reject unauthorized Whitenoise pull, cross-agent allocate, and foreign client assignment',
      ag2WnBlocked.status === 403 && ag1CrossAgentBlocked.status === 403 && ag1WrongClientBlocked.status === 403);

    // 7. Agent direct single & bulk number import into existing active ranges (main + whitenoise)
    const impMain = await ag1('POST', '/api/numbers/import-to-range', {
      range_id: 1,
      numbers: '447700990001\n447700990002, 447700990001\nbad'
    });
    const impWn = await ag1('POST', '/api/numbers/import-to-range', {
      range_id: 2,
      numbers: '12025559001\n12025559002',
      target_client_id: 1
    });
    const impBodyStr = JSON.stringify(impMain.data) + JSON.stringify(impWn.data);
    check('7. Agent imports single/bulk numbers directly into active API & Whitenoise ranges without leaking cost',
      impMain.status === 200 && impMain.data?.imported === 2 && impMain.data?.skipped_duplicates === 1 &&
      impWn.status === 200 && impWn.data?.imported === 2 && impWn.data?.assigned_to_client === 'client_one' &&
      !impBodyStr.includes('company_cost'));

    // 8. Negative import guards: Agent cannot create new ranges, import to blocked range, import into disabled WN, or assign foreign client
    const impNewRangeBlocked = await ag1('POST', '/api/numbers/import-to-range', { new_range: { name: 'Hack Range' }, numbers: '447700990099' });
    const impBlockedRng = await ag1('POST', '/api/numbers/import-to-range', { range_id: 3, numbers: '34600000001' });
    const impAg2WnBlocked = await ag2('POST', '/api/numbers/import-to-range', { range_id: 2, numbers: '12025559099' });
    const impForeignClient = await ag1('POST', '/api/numbers/import-to-range', { range_id: 1, numbers: '447700990088', target_client_id: 2 });
    check('8. Agent import enforces active range, no new_range creation, WN access, and client ownership',
      impNewRangeBlocked.status === 403 &&
      impBlockedRng.status === 403 &&
      impAg2WnBlocked.status === 403 &&
      impForeignClient.status === 403);

    // Confirm persisted DB records for imported WN numbers have server-enforced rate & agent_id
    const dbNums = readJson(dir, 'numbers');
    const wnImpRec = dbNums.find(n => n.number === '12025559001');
    check('9. Server enforces Agent ID, Whitenoise Monthly 30/5 terms & Client assignment on imported records',
      Boolean(wnImpRec) &&
      Number(wnImpRec.agent_id) === 1 &&
      Number(wnImpRec.client_id) === 1 &&
      wnImpRec.payterm === 'Monthly' &&
      wnImpRec.is_whitenoise === true);

    // 10. Frontend wiring assertions across modified JS/CSS files
    const ownerShell = fs.readFileSync(path.resolve('humex-sms/static/js/owner-shell.js'), 'utf8');
    const sharedUi = fs.readFileSync(path.resolve('humex-sms/static/js/shared-ui-kit.js'), 'utf8');
    const agentPages = fs.readFileSync(path.resolve('humex-sms/static/js/agent-pages.js'), 'utf8');
    const css = fs.readFileSync(path.resolve('humex-sms/static/css/humex-panel.css'), 'utf8');
    check('10. Frontend wires quiet navigation bar, Owner request hide, and Agent direct number modals',
      ownerShell.includes('ZY_OWNER_HIDE_REQUEST_RECORDS') &&
      ownerShell.includes('ZY_OWNER_HIDDEN_PAGES') &&
      sharedUi.includes('zyScheduleQuietLoader') &&
      sharedUi.includes('zyOpenAgentDirectAddModal') &&
      agentPages.includes('Take Bulk from Pool') &&
      agentPages.includes('Add / Paste Numbers') &&
      css.includes('.zy-top-nav-progress'));

    const ok = summary('AGENT DIRECT ADD & PROXY CACHE');
    process.exitCode = ok ? 0 : 1;
  } finally {
    await srv.stop();
    await mockPortal.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
