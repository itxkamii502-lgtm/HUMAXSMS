import http from 'http';
import { check, makeFixture, startServer, summary, readJson, sleep } from './lib.js';

async function main() {
  // Mock Lamix REST API v1 Server (runs on localhost; test child process rewrites https://panel.lamix.org -> mock)
  const expectedToken = 'LAMIX_TEST_TOKEN_99999';
  let lamixNumbersPhase = 'initial'; // 'initial' -> 'reclaimed' -> 'restored'
  let authHeaderSeen = false;
  let lastAfterSeen = null;

  const mockLamix = http.createServer((req, res) => {
    const auth = req.headers['authorization'] || '';
    if (auth === `Bearer ${expectedToken}`) authHeaderSeen = true;
    else {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'invalid_token' }));
    }

    const u = new URL(req.url, 'http://127.0.0.1');
    const pathName = u.pathname;
    res.writeHead(200, { 'Content-Type': 'application/json' });

    if (pathName === '/api/v1/ranges') {
      return res.end(JSON.stringify({
        ranges: [
          {
            id: 'lx-rng-1',
            name: 'PK_Jazz_A',
            prefix: '9230',
            currency: 'USD',
            active: true,
            numbers: 10,
            rates: [{ currency: 'USD', payoutRate: 0.045, invoiceCycleDays: 7 }]
          },
          {
            id: 'lx-rng-2',
            name: 'PK_Jazz_B',
            prefix: '92301',
            currency: 'USD',
            active: true,
            numbers: 12,
            rates: [{ currency: 'USD', payoutRate: 0.048, invoiceCycleDays: 7 }]
          },
          {
            id: 'lx-rng-3',
            name: 'PK_Telenor_A',
            prefix: '9234',
            currency: 'USD',
            active: true,
            numbers: 8,
            rates: [{ currency: 'USD', payoutRate: 0.046, invoiceCycleDays: 7 }]
          },
          {
            id: 'lx-rng-4',
            name: 'PK_Zong_A',
            prefix: '9231',
            currency: 'USD',
            active: true,
            numbers: 6,
            rates: [{ currency: 'USD', payoutRate: 0.050, invoiceCycleDays: 7 }]
          },
          {
            id: 'lx-rng-5',
            name: 'PK_Ufone_A',
            prefix: '9233',
            currency: 'USD',
            active: true,
            numbers: 5,
            rates: [{ currency: 'USD', payoutRate: 0.045, invoiceCycleDays: 7 }]
          }
        ]
      }));
    }

    if (pathName === '/api/v1/numbers') {
      const after = u.searchParams.get('after');
      if (after) lastAfterSeen = after;

      if (lamixNumbersPhase === 'initial' || lamixNumbersPhase === 'restored') {
        if (!after) {
          // Page 1 returns 2 numbers + nextCursor to test real keyset pagination!
          return res.end(JSON.stringify({
            count: 2,
            nextCursor: 'cursor-page-2',
            records: [
              { number: '+923001112201', range: 'PK_Jazz_A', rangeId: 'lx-rng-1', status: 'assigned', payoutRate: 0.045 },
              { number: '+923451112202', range: 'PK_Telenor_A', rangeId: 'lx-rng-3', status: 'assigned', payoutRate: 0.046 }
            ]
          }));
        }
        // Page 2 returns 3rd number + nextCursor null
        return res.end(JSON.stringify({
          count: 1,
          nextCursor: null,
          records: [
            { number: '+923331112203', range: 'PK_Ufone_A', rangeId: 'lx-rng-5', status: 'assigned', payoutRate: 0.045 }
          ]
        }));
      }

      if (lamixNumbersPhase === 'lamix_blocked') {
        return res.end(JSON.stringify({
          count: 3,
          nextCursor: null,
          records: [
            { number: '+923001112201', range: 'PK_Jazz_A', rangeId: 'lx-rng-1', status: 'blocked', payoutRate: 0.045 },
            { number: '+923451112202', range: 'PK_Telenor_A', rangeId: 'lx-rng-3', status: 'assigned', payoutRate: 0.046 },
            { number: '+923331112203', range: 'PK_Ufone_A', rangeId: 'lx-rng-5', status: 'assigned', payoutRate: 0.045 }
          ]
        }));
      }

      // 'reclaimed' phase: +923001112201 was taken back by Lamix!
      return res.end(JSON.stringify({
        count: 2,
        nextCursor: null,
        records: [
          { number: '+923451112202', range: 'PK_Telenor_A', rangeId: 'lx-rng-3', status: 'assigned', payoutRate: 0.046 },
          { number: '+923331112203', range: 'PK_Ufone_A', rangeId: 'lx-rng-5', status: 'assigned', payoutRate: 0.045 }
        ]
      }));
    }

    if (pathName === '/api/v1/messages') {
      const lim = Number(u.searchParams.get('limit') || 0);
      if (lim > 500) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'limit_exceeds_500' }));
      }
      const nowIso = new Date().toISOString();
      return res.end(JSON.stringify({
        count: 2,
        nextCursor: null,
        records: [
          {
            time: nowIso,
            number: '+923001112201',
            cli: 'WhatsApp',
            content: 'Your WhatsApp code is 482-910',
            range: 'PK_Jazz_A',
            payout: 0.045,
            currency: 'USD',
            status: 'cleared'
          },
          {
            time: nowIso,
            number: '+923001112201',
            cli: 'BlockedCLI',
            content: 'OTP blocked 991122',
            range: 'PK_Jazz_A',
            payout: 0.045,
            currency: 'USD',
            status: 'cli_blocked'
          }
        ]
      }));
    }

    if (pathName === '/api/v1/clients' && req.method === 'GET') {
      return res.end(JSON.stringify({
        clients: [
          { id: 'cl-lx-1', name: 'AlphaClient', username: 'alpha_lx', numbers: 2, status: 'active' }
        ]
      }));
    }

    if (pathName === '/api/v1/clients' && req.method === 'POST') {
      let body = '';
      req.on('data', d => { body += d; });
      req.on('end', () => {
        const parsed = JSON.parse(body || '{}');
        res.end(JSON.stringify({ id: 'cl-lx-2', name: parsed.name, username: parsed.username || parsed.name, status: 'active' }));
      });
      return;
    }

    if (pathName === '/api/v1/numbers/assign' && req.method === 'POST') {
      let body = '';
      req.on('data', d => { body += d; });
      req.on('end', () => {
        const parsed = JSON.parse(body || '{}');
        if (parsed.clientPayoutRate === undefined) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'missing_clientPayoutRate' }));
        }
        res.end(JSON.stringify({ assigned: (parsed.numbers || []).length, reassigned: 1 }));
      });
      return;
    }

    if (pathName === '/api/v1/numbers/unassign' && req.method === 'POST') {
      let body = '';
      req.on('data', d => { body += d; });
      req.on('end', () => {
        const parsed = JSON.parse(body || '{}');
        res.end(JSON.stringify({ unassigned: (parsed.numbers || []).length }));
      });
      return;
    }

    return res.end(JSON.stringify({}));
  });

  await new Promise(resolve => mockLamix.listen(0, '127.0.0.1', resolve));
  const mockPort = mockLamix.address().port;

  // Redirect https://panel.lamix.org inside child server process ONLY during this isolated test
  const preloadScript = `
    const origFetch = globalThis.fetch;
    globalThis.fetch = function(input, init) {
      const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      if (urlStr.startsWith('https://panel.lamix.org')) {
        const mapped = 'http://127.0.0.1:${mockPort}' + urlStr.slice('https://panel.lamix.org'.length);
        return origFetch(mapped, init);
      }
      return origFetch(input, init);
    };
  `;
  const importArg = `--import=data:text/javascript,${encodeURIComponent(preloadScript)}`;

  const dir = makeFixture({
    lamix_connections: [],
    settings: { site_name: 'HUMAX SMS', usd_to_pkr_rate: 280 }
  });
  const srv = await startServer(dir, 3499, { NODE_OPTIONS: importArg });

  try {
    const owner = await srv.login('HUMAX#SMS', 'ownerpass1');
    const agent = await srv.login('agent_one', 'agentpass1');
    const client = await srv.login('client_one', 'clientpass1');
    check('All roles logged in cleanly', owner.ok && agent.ok && client.ok);

    // 1. Role access isolation: Agent/Client forbidden on /api/lamix-connections
    const agTry = await srv.api('GET', '/api/lamix-connections', { cookie: agent.cookie });
    const clTry = await srv.api('GET', '/api/lamix-connections', { cookie: client.cookie });
    check('Agent blocked from /api/lamix-connections (403)', agTry.status === 403);
    check('Client blocked from /api/lamix-connections (403)', clTry.status === 403);

    // 2. SSRF URL validation: reject localhost / private IP
    const ssrfTry = await srv.api('POST', '/api/lamix-connections', {
      cookie: owner.cookie,
      body: { panel_name: 'Bad', panel_url: 'http://127.0.0.1:9999', token: 'abc' }
    });
    check('Rejects private/localhost URL (400)', ssrfTry.status === 400);

    // 3. Add Lamix Connection with Bearer token & active=false first (test idle/manual control)
    const addRes = await srv.api('POST', '/api/lamix-connections', {
      cookie: owner.cookie,
      body: {
        panel_name: 'Lamix Main',
        panel_url: 'https://panel.lamix.org',
        token: expectedToken,
        poll_interval_sec: 15,
        sync_interval_min: 15,
        auto_sync_numbers: true,
        auto_reclaim_numbers: true,
        active: false
      }
    });
    const connId = addRes.data?.id;
    check('Owner creates Lamix connection cleanly & masks token', addRes.status === 200 && !!connId && !addRes.data.token && !!addRes.data.token_masked);

    // 4. Test connection -> checks Bearer auth + /messages + Extended /ranges (5 ranges)
    const testRes = await srv.api('POST', `/api/lamix-connections/${connId}/test`, { cookie: owner.cookie, body: {} });
    check('Bearer token verified against mock Lamix', authHeaderSeen === true);
    check('Test loads 5 Lamix sub-ranges via Extended API', testRes.status === 200 && testRes.data?.success && testRes.data?.extended_api_enabled === true && testRes.data?.ranges_count === 5);

    // 5. Combine ALL 5 Lamix ranges into 1 single unified HUMAX range with custom Agent rate ($0.012)
    const combRes = await srv.api('POST', `/api/lamix-connections/${connId}/combine-ranges`, {
      cookie: owner.cookie,
      body: {
        lamix_range_keys: ['lx-rng-1', 'lx-rng-2', 'lx-rng-3', 'lx-rng-4', 'lx-rng-5'],
        mode: 'create',
        new_range: {
          range_name: 'Pakistan_Unified_VIP',
          country: 'Pakistan',
          provider: 'Lamix Main',
          prefix: '923',
          payout: 0.012,
          payterm: 'Weekly',
          payterms: { Weekly: 0.012 },
          otp_limit: 5,
          inactivity_days: 3
        }
      }
    });
    const unifiedRangeId = combRes.data?.target_range?.id;
    check('Combined 5 Lamix ranges into 1 HUMAX range cleanly',
      combRes.status === 200 &&
      combRes.data?.success === true &&
      combRes.data?.mapped_count === 5 &&
      combRes.data?.target_range?.range_name === 'Pakistan_Unified_VIP' &&
      Number(combRes.data?.target_range?.payout) === 0.012 &&
      Number(combRes.data?.target_range?.cost) === 0.045
    );

    // 6. Sync /api/v1/numbers -> imports 3 numbers from 3 different Lamix ranges into the 1 unified HUMAX range!
    const sync1 = await srv.api('POST', `/api/lamix-connections/${connId}/sync-inventory`, {
      cookie: owner.cookie,
      body: { immediate_reclaim: false }
    });
    check('Keyset pagination used nextCursor cleanly', lastAfterSeen === 'cursor-page-2');
    check('Extended /numbers sync imports all 3 numbers into 1 combined range',
      sync1.status === 200 && sync1.data?.success === true && sync1.data?.imported === 3 && sync1.data?.unmapped_skipped === 0
    );

    const numsOwner = await srv.api('GET', '/api/numbers?limit=100', { cookie: owner.cookie });
    const importedNums = (numsOwner.data?.data || []).filter(n => Number(n.lamix_conn_id) === Number(connId));
    check('All 3 numbers live in Pakistan_Unified_VIP with Owner API rate 0.045 & Agent rate 0.012',
      importedNums.length === 3 &&
      importedNums.every(n => Number(n.range_id) === Number(unifiedRangeId) && Number(n.payout) === 0.012 && Number(n.lamix_cost) >= 0.045)
    );

    // Assign +923001112201 to Agent agent_one (id 1) & Client client_one (id 1) via bulk-allocate
    const targetNumObj = importedNums.find(n => String(n.number).includes('923001112201'));
    const allocAgRes = await srv.api('POST', '/api/numbers/bulk-allocate', {
      cookie: owner.cookie,
      body: {
        target_type: 'agent',
        target_id: 1,
        range_id: unifiedRangeId,
        count: 1
      }
    });
    const allocClRes = await srv.api('POST', '/api/numbers/bulk-allocate', {
      cookie: agent.cookie,
      body: {
        target_type: 'client',
        target_id: 1,
        range_id: unifiedRangeId,
        count: 1,
        client_rate: 0.008 // $0.008 = Rs. 2.24 (strictly < $0.012 Agent rate)
      }
    });
    check('Allocated +923001112201 to Agent & Client cleanly', allocAgRes.status === 200 && allocClRes.status === 200);

    // 7. Strict Rate Isolation Check on Agent & Client APIs
    const agNumsRes = await srv.api('GET', '/api/numbers?limit=100', { cookie: agent.cookie });
    const agTargetNum = (agNumsRes.data?.data || []).find(n => Number(n.id) === Number(targetNumObj.id));
    const agRangesRes = await srv.api('GET', '/api/numbers/sms-ranges', { cookie: agent.cookie });
    const agUnifiedRng = (Array.isArray(agRangesRes.data) ? agRangesRes.data : (agRangesRes.data?.data || [])).find(r => Number(r.id) === Number(unifiedRangeId));
    check('Agent NEVER sees Lamix API buy cost / lamix_cost on number or range',
      !!agTargetNum &&
      agTargetNum.lamix_cost === undefined &&
      agTargetNum.cost === undefined &&
      agTargetNum.company_cost === undefined &&
      Number(agTargetNum.payout) === 0.012 &&
      !!agUnifiedRng &&
      agUnifiedRng.cost === undefined &&
      agUnifiedRng.company_cost === undefined &&
      agUnifiedRng.lamix_conn_id === undefined &&
      Number(agUnifiedRng.payout) === 0.012
    );

    // 8. Pull Lamix /api/v1/messages -> earns Owner $0.045 ($0.033 net profit), Agent $0.012 ($0.004 net spread), Client Rs 2.24 ($0.008) on cleared; $0 on cli_blocked
    const pullRes = await srv.api('POST', `/api/lamix-connections/${connId}/pull-sms`, { cookie: owner.cookie, body: {} });
    check('Pulled 2 Lamix SMS messages (1 cleared + 1 cli_blocked)', pullRes.status === 200 && pullRes.data?.pulled === 2);

    const smsRes = await srv.api('GET', '/api/sms/logs?limit=100', { cookie: owner.cookie });
    const smsLog = smsRes.data?.data || [];
    const clearedMsg = smsLog.find(s => String(s.cli) === 'WhatsApp' && String(s.number).includes('923001112201'));
    const blockedMsg = smsLog.find(s => String(s.cli) === 'BlockedCLI' && String(s.number).includes('923001112201'));
    const clSmsRes = await srv.api('GET', '/api/sms/logs?limit=100', { cookie: client.cookie });
    const clClearedMsg = (clSmsRes.data?.data || []).find(s => String(s.cli) === 'WhatsApp' && String(s.number).includes('923001112201'));
    const clBlockedMsg = (clSmsRes.data?.data || []).find(s => String(s.cli) === 'BlockedCLI' && String(s.number).includes('923001112201'));
    check('Cleared SMS credits Owner buy rate (0.045), Agent rate (0.012), Client PKR (2.24), Owner profit (0.033)',
      !!clearedMsg &&
      Math.abs(Number(clearedMsg.company_rate) - 0.045) < 0.0001 &&
      Math.abs(Number(clearedMsg.agent_rate) - 0.012) < 0.0001 &&
      Math.abs(Number(clearedMsg.agent_amount) - 0.004) < 0.0001 &&
      Math.abs(Number(clearedMsg.owner_amount) - 0.033) < 0.0001 &&
      !!clClearedMsg &&
      Math.abs(Number(clClearedMsg.client_amount_pkr) - 2.24) < 0.01
    );
    check('Upstream cli_blocked SMS logs with $0 earning on all tiers',
      !!blockedMsg &&
      Number(blockedMsg.company_rate) === 0 &&
      Number(blockedMsg.agent_amount) === 0 &&
      !!clBlockedMsg &&
      Number(clBlockedMsg.client_amount_pkr) === 0,
      JSON.stringify({ blockedMsg: blockedMsg ? { cr: blockedMsg.company_rate, aa: blockedMsg.agent_amount, st: blockedMsg.status } : null, clBlockedMsg: clBlockedMsg ? { pkr: clBlockedMsg.client_amount_pkr, st: clBlockedMsg.status } : null })
    );

    // 9. Safe 2-Pass Reclaim Check: Lamix drops +923001112201
    lamixNumbersPhase = 'reclaimed';
    await sleep(1150); // respect endpoint 1.1s rate gap
    const recPass1 = await srv.api('POST', `/api/lamix-connections/${connId}/sync-inventory`, {
      cookie: owner.cookie,
      body: { immediate_reclaim: false }
    });
    const numsAfterPass1 = readJson(dir, 'numbers');
    const nPass1 = numsAfterPass1.find(n => Number(n.id) === Number(targetNumObj.id));
    check('Pass 1 of missing number marks miss watch without premature reclaim',
      recPass1.data?.reclaimed === 0 && nPass1.status === 'assigned' && Number(nPass1.agent_id) === 1 && Number(nPass1.client_id) === 1
    );

    await sleep(1150);
    const recPass2 = await srv.api('POST', `/api/lamix-connections/${connId}/sync-inventory`, {
      cookie: owner.cookie,
      body: { immediate_reclaim: false }
    });
    const numsAfterPass2 = readJson(dir, 'numbers');
    const nPass2 = numsAfterPass2.find(n => Number(n.id) === Number(targetNumObj.id));
    check('Pass 2 reclaims number ONLY from Agent & Client pools (blocked + reclaimed_by_lamix)',
      recPass2.data?.reclaimed === 1 &&
      nPass2.status === 'blocked' &&
      nPass2.reclaimed_by_lamix === true &&
      nPass2.agent_id === null &&
      nPass2.client_id === null &&
      nPass2.user === ''
    );

    // Confirm Agent & Client no longer see +923001112201 in their pools or blocked lists, while Owner sees it in Blocked Numbers
    const agNumsAfter = await srv.api('GET', '/api/numbers?limit=100', { cookie: agent.cookie });
    const clNumsAfter = await srv.api('GET', '/api/numbers?limit=100', { cookie: client.cookie });
    const ownerBlocked = await srv.api('GET', '/api/numbers/blocked', { cookie: owner.cookie });
    check('Reclaimed number withdrawn from Agent & Client pools cleanly',
      !(agNumsAfter.data?.data || []).some(n => Number(n.id) === Number(targetNumObj.id)) &&
      !(clNumsAfter.data?.data || []).some(n => Number(n.id) === Number(targetNumObj.id)) &&
      (ownerBlocked.data?.data || []).some(n => Number(n.id) === Number(targetNumObj.id) && n.reclaimed_by_lamix === true)
    );

    // Confirm 100% of SMS history & Agent/Client balances are STILL SAVED!
    const smsAfterReclaimRes = await srv.api('GET', '/api/sms/logs?limit=100', { cookie: owner.cookie });
    const smsAfterReclaim = smsAfterReclaimRes.data?.data || [];
    const agPayAfter = await srv.api('GET', '/api/payments', { cookie: agent.cookie });
    const clPayAfter = await srv.api('GET', '/api/payments', { cookie: client.cookie });
    const agEarned = Number(agPayAfter.data?.weekly_wallet?.earned_usd ?? agPayAfter.data?.earned ?? 0);
    const clEarnedPkr = Number(clPayAfter.data?.weekly_wallet?.earned_pkr ?? clPayAfter.data?.earned_pkr ?? 0);
    check('100% SMS history & Agent/Client earned balances preserved after Lamix reclaim',
      !!clearedMsg &&
      smsAfterReclaim.some(s => Number(s.id) === Number(clearedMsg.id)) &&
      Math.abs(agEarned - 0.004) < 0.0001 &&
      Math.abs(clEarnedPkr - 2.24) < 0.01,
      JSON.stringify({ agEarned, clEarnedPkr })
    );

    // 10. Number restored if it reappears in Lamix /api/v1/numbers on next sync
    lamixNumbersPhase = 'restored';
    await sleep(1150);
    const restRes = await srv.api('POST', `/api/lamix-connections/${connId}/sync-inventory`, {
      cookie: owner.cookie,
      body: {}
    });
    const numsRestored = readJson(dir, 'numbers');
    const nRestored = numsRestored.find(n => Number(n.id) === Number(targetNumObj.id));
    check('Reappearing number restores cleanly to Owner active Free Pool without duplicating record',
      restRes.data?.restored === 1 &&
      nRestored.reclaimed_by_lamix === false &&
      nRestored.status === 'active' &&
      numsRestored.filter(n => String(n.number).includes('923001112201')).length === 1
    );

    // 10a. Upstream Lamix blocked status withdraws assigned number from Agent & Client and displays strictly in Owner Blocked Numbers
    await srv.api('POST', '/api/numbers/bulk-allocate', {
      cookie: owner.cookie,
      body: { target_type: 'agent', target_id: 1, range_id: unifiedRangeId, count: 1 }
    });
    await srv.api('POST', '/api/numbers/bulk-allocate', {
      cookie: agent.cookie,
      body: { target_type: 'client', target_id: 1, range_id: unifiedRangeId, count: 1, client_rate: 0.008 }
    });
    lamixNumbersPhase = 'lamix_blocked';
    await sleep(1150);
    await srv.api('POST', `/api/lamix-connections/${connId}/sync-inventory`, {
      cookie: owner.cookie,
      body: { immediate_reclaim: false }
    });
    const numsAfterLamixBlock = readJson(dir, 'numbers');
    const nLamixBlocked = numsAfterLamixBlock.find(n => Number(n.id) === Number(targetNumObj.id));
    const agNumsLamixBlocked = await srv.api('GET', '/api/numbers?limit=100', { cookie: agent.cookie });
    const clNumsLamixBlocked = await srv.api('GET', '/api/numbers?limit=100', { cookie: client.cookie });
    const ownerBlockedLamix = await srv.api('GET', '/api/numbers/blocked', { cookie: owner.cookie });
    const ownerEntryLamixBlocked = (ownerBlockedLamix.data?.data || []).find(n => Number(n.id) === Number(targetNumObj.id));
    check('Lamix blocked status withdraws number from Agent/Client pools and shows strictly to Owner',
      nLamixBlocked.status === 'blocked' &&
      nLamixBlocked.lamix_blocked === true &&
      nLamixBlocked.agent_id === null &&
      nLamixBlocked.client_id === null &&
      !(agNumsLamixBlocked.data?.data || []).some(n => Number(n.id) === Number(targetNumObj.id)) &&
      !(clNumsLamixBlocked.data?.data || []).some(n => Number(n.id) === Number(targetNumObj.id)) &&
      !!ownerEntryLamixBlocked &&
      ownerEntryLamixBlocked.lamix_blocked === true &&
      ownerEntryLamixBlocked.agent_username === 'agent_one'
    );
    lamixNumbersPhase = 'restored';
    await sleep(1150);
    await srv.api('POST', `/api/lamix-connections/${connId}/sync-inventory`, {
      cookie: owner.cookie,
      body: {}
    });

    // 10b. Test Lamix /clients (GET & POST) + /numbers/assign + /numbers/unassign
    await sleep(1150);
    const getClRes = await srv.api('GET', `/api/lamix-connections/${connId}/clients`, { cookie: owner.cookie });
    check('GET /api/v1/clients loads Lamix sub-clients cleanly', getClRes.status === 200 && getClRes.data?.success && (getClRes.data?.clients || []).length === 1);

    const createClRes = await srv.api('POST', `/api/lamix-connections/${connId}/clients`, {
      cookie: owner.cookie,
      body: { name: 'BetaClient', username: 'beta_lx' }
    });
    check('POST /api/v1/clients creates Lamix sub-client cleanly', createClRes.status === 200 && createClRes.data?.success && createClRes.data?.result?.id === 'cl-lx-2');

    const assignLxRes = await srv.api('POST', `/api/lamix-connections/${connId}/numbers/assign`, {
      cookie: owner.cookie,
      body: { clientId: 'cl-lx-1', numbers: ['+923001112201', '+923451112202'] }
    });
    check('POST /api/v1/numbers/assign sends clientPayoutRate (default 0) & returns reassigned count',
      assignLxRes.status === 200 && assignLxRes.data?.success && assignLxRes.data?.assigned === 2 && assignLxRes.data?.reassigned === 1
    );

    const unassignLxRes = await srv.api('POST', `/api/lamix-connections/${connId}/numbers/unassign`, {
      cookie: owner.cookie,
      body: { numbers: ['+923001112201'] }
    });
    check('POST /api/v1/numbers/unassign takes back numbers cleanly',
      unassignLxRes.status === 200 && unassignLxRes.data?.success && unassignLxRes.data?.unassigned === 1
    );

    // 11. Protected Delete requires Stopped + Owner password
    const delFail = await srv.api('DELETE', `/api/lamix-connections/${connId}`, {
      cookie: owner.cookie,
      body: { password: 'wrongpassword' }
    });
    check('Protected delete rejects wrong Owner password (403)', delFail.status === 403);
    const delOk = await srv.api('DELETE', `/api/lamix-connections/${connId}`, {
      cookie: owner.cookie,
      body: { password: 'ownerpass1' }
    });
    check('Protected delete removes stopped Lamix connection with correct Owner password', delOk.status === 200 && delOk.data?.success === true);
  } finally {
    await srv.stop();
    mockLamix.close();
  }

  const ok = summary('Lamix REST API v1 Integration Tests');
  process.exit(ok ? 0 : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
