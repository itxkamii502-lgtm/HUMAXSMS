import WebSocket from 'ws';
import { check, makeFixture, startServer, summary, fs, sleep } from './lib.js';

function connectWs(port, cookie) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/`, { headers: { Cookie: cookie } });
    const events = [];
    ws.on('message', raw => {
      try { events.push(JSON.parse(raw.toString())); } catch (_) {}
    });
    ws.on('open', () => resolve({ ws, events }));
    ws.on('error', reject);
  });
}

async function main() {
  const dir = makeFixture();
  const port = 3098;
  const srv = await startServer(dir, port);

  let wsC1 = null;
  let wsC2 = null;
  try {
    const owner = await srv.login('Kamran_Bhatti', 'ownerpass1');
    const agent1 = await srv.login('agent_one', 'agentpass1');
    const agent2 = await srv.login('agent_direct', 'agentpass2');
    const c1 = await srv.login('client_one', 'clientpass1');
    const c2 = await srv.login('client_two', 'clientpass2');
    check('All logins succeeded', owner.ok && agent1.ok && agent2.ok && c1.ok && c2.ok);

    // Enable Client Live Access master switch by Owner
    const cfgOn = await srv.api('PUT', '/api/owner/live-access-config', {
      cookie: owner.cookie,
      body: { live_access_agents_enabled: true, live_access_clients_enabled: true }
    });
    check('Owner enables Live Access config', cfgOn.status === 200 && cfgOn.data?.live_access_clients_enabled === true);

    // 1. By default, clients do NOT have live_access permission even when Owner switch is ON
    const meC1Init = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const meC2Init = await srv.api('GET', '/api/auth/me', { cookie: c2.cookie });
    const meAg1 = await srv.api('GET', '/api/auth/me', { cookie: agent1.cookie });
    check('Default clients have live_access_enabled=false and no live_access_clients_enabled leak',
      meC1Init.status === 200 &&
      meC1Init.data?.live_access_enabled === false &&
      meC1Init.data?.live_access_clients_enabled === undefined &&
      meC2Init.data?.live_access_enabled === false &&
      meAg1.data?.live_access_clients_enabled === true
    );

    const apiC1Deny = await srv.api('GET', '/api/live-access?limit=10', { cookie: c1.cookie });
    const apiC2Deny = await srv.api('GET', '/api/live-access?limit=10', { cookie: c2.cookie });
    check('Unpermitted clients get 403 on GET /api/live-access',
      apiC1Deny.status === 403 && apiC2Deny.status === 403
    );

    // Connect WebSockets for Client 1 & Client 2
    wsC1 = await connectWs(port, c1.cookie);
    wsC2 = await connectWs(port, c2.cookie);
    await sleep(100);

    // Trigger inbound SMS while neither client has access
    const inb1 = await srv.api('POST', '/api/inbound', {
      headers: { 'x-inbound-token': 'inbound-secret' },
      body: { number: '233500000005', sender: 'WhatsApp', message: 'Your code is 778899' }
    });
    await sleep(150);
    check('Inbound SMS 1 accepted and NOT delivered via live_access_otp to unpermitted clients',
      inb1.status === 200 &&
      wsC1.events.filter(e => e.type === 'live_access_otp').length === 0 &&
      wsC2.events.filter(e => e.type === 'live_access_otp').length === 0
    );

    // 2. Client cannot escalate self & cross-tenant Agent cannot toggle other Agent's client
    const selfEsc = await srv.api('PATCH', '/api/clients/2', {
      cookie: c2.cookie,
      body: { live_access: true }
    });
    const crossAgent = await srv.api('PATCH', '/api/clients/1', {
      cookie: agent2.cookie,
      body: { live_access: true }
    });
    check('Self-escalation by client and cross-tenant Agent toggle return 403',
      selfEsc.status === 403 && crossAgent.status === 403
    );

    // 3. Agent 1 grants Live Access ONLY to Client 1
    wsC1.events.length = 0;
    wsC2.events.length = 0;
    const grantC1 = await srv.api('PATCH', '/api/clients/1', {
      cookie: agent1.cookie,
      body: { live_access: true }
    });
    await sleep(150);
    check('Agent grants live_access=true to Client 1 and Client 1 receives WS live_access_access_updated=true',
      grantC1.status === 200 &&
      grantC1.data?.live_access === true &&
      wsC1.events.some(e => e.type === 'live_access_access_updated' && e.live_access_enabled === true) &&
      !wsC2.events.some(e => e.type === 'live_access_access_updated' || e.type === 'live_access_otp')
    );

    const meC1Granted = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const meC2StillOff = await srv.api('GET', '/api/auth/me', { cookie: c2.cookie });
    const apiC1Ok = await srv.api('GET', '/api/live-access?limit=10', { cookie: c1.cookie });
    const apiC2StillDeny = await srv.api('GET', '/api/live-access?limit=10', { cookie: c2.cookie });
    check('Client 1 gets 200 on /api/live-access while Client 2 remains 403',
      meC1Granted.data?.live_access_enabled === true &&
      meC1Granted.data?.live_access_dedupe_mode === 'deactive_duplicate' &&
      meC2StillOff.data?.live_access_enabled === false &&
      apiC1Ok.status === 200 &&
      apiC2StillDeny.status === 403
    );

    // Inbound SMS 2 should stream live_access_otp ONLY to Client 1, never Client 2
    wsC1.events.length = 0;
    wsC2.events.length = 0;
    const inb2 = await srv.api('POST', '/api/inbound', {
      headers: { 'x-inbound-token': 'inbound-secret' },
      body: { number: '233500000005', sender: 'Telegram', message: 'Login code 112233' }
    });
    await sleep(150);
    check('WS live_access_otp reaches granted Client 1 (masked) and NEVER Client 2',
      inb2.status === 200 &&
      wsC1.events.some(e => e.type === 'live_access_otp' && String(e.data?.sms || '').includes('XXXXXX')) &&
      wsC2.events.filter(e => e.type === 'live_access_otp').length === 0
    );

    // 4. Consecutive Range+CLI deduplication for Clients vs Raw Unfiltered Feed for Agent
    // Add a second range + number so we can test both same Range+CLI and different Range / CLI
    const addRange2 = await srv.api('POST', '/api/numbers/sms-ranges', {
      cookie: owner.cookie,
      body: { range_name: 'Ghana MTN NS5', name: 'Ghana MTN NS5', country: 'Ghana', provider: 'MTN', prefix: '23354', cost: 0.02, payout: 0.01, currency: 'USD' }
    });
    const addNum2 = await srv.api('POST', '/api/numbers', {
      cookie: owner.cookie,
      body: { number: '233540000099', country: 'Ghana', provider: 'MTN', range_id: addRange2.data?.id || 2, range_name: 'Ghana MTN NS5', status: 'active' }
    });
    check('Secondary range & number created for dedupe boundary test', addRange2.status === 200 && addNum2.status === 200);

    // Connect Agent WS to confirm Agent always sees raw unfiltered duplicates
    const wsAg1 = await connectWs(port, agent1.cookie);
    await sleep(80);
    wsC1.events.length = 0;
    wsAg1.events.length = 0;

    // Seed chronological sequence via inbound:
    // 1) Range1 + Binance (OTP 1001)
    // 2) Range1 + Binance (OTP 1002 - consecutive duplicate Range+CLI -> suppressed for Client, kept for Agent)
    // 3) Range1 + Binance (OTP 1003 - consecutive duplicate Range+CLI -> suppressed for Client, kept for Agent)
    // 4) Range2 + Binance (OTP 1004 - SAME CLI, DIFFERENT Range -> SHOWN to Client)
    // 5) Range1 + Binance (OTP 1005 - Interrupted earlier, now SHOWN again to Client)
    const seq = [
      { number: '233500000005', sender: 'Binance', message: 'Binance code 110001' },
      { number: '233500000004', sender: 'Binance', message: 'Binance code 110002' },
      { number: '233500000005', sender: 'Binance', message: 'Binance code 110003' },
      { number: '233540000099', sender: 'Binance', message: 'Binance code 110004' },
      { number: '233500000005', sender: 'Binance', message: 'Binance code 110005' }
    ];
    for (const s of seq) {
      await srv.api('POST', '/api/inbound', { headers: { 'x-inbound-token': 'inbound-secret' }, body: s });
      await sleep(30);
    }
    await sleep(150);

    const agWsLaCount = wsAg1.events.filter(e => e.type === 'live_access_otp' && e.data?.cli === 'Binance').length;
    const c1WsLaCount = wsC1.events.filter(e => e.type === 'live_access_otp' && e.data?.cli === 'Binance').length;
    const agFeedRes = await srv.api('GET', '/api/live-access?limit=25', { cookie: agent1.cookie });
    const c1FeedRes = await srv.api('GET', '/api/live-access?limit=25', { cookie: c1.cookie });
    const agBinanceRows = (agFeedRes.data?.data || []).filter(r => r.cli === 'Binance');
    const c1BinanceRows = (c1FeedRes.data?.data || []).filter(r => r.cli === 'Binance');
    check('Agent receives ALL 5 raw Binance rows (WS + API) while Client (deactive_duplicate) collapses consecutive Range+CLI to 3 rows',
      agWsLaCount === 5 &&
      c1WsLaCount === 3 &&
      agBinanceRows.length === 5 &&
      c1BinanceRows.length === 3 &&
      c1BinanceRows[0]?.range === 'Ghana Orange NS2' &&
      c1BinanceRows[1]?.range === 'Ghana MTN NS5' &&
      c1BinanceRows[2]?.range === 'Ghana Orange NS2'
    );

    // CDR remains completely untouched (all 5 Binance messages + earlier ones preserved)
    const cdrOwnerRes = await srv.api('GET', '/api/sms/logs?limit=50', { cookie: owner.cookie });
    const cdrBinanceCount = (cdrOwnerRes.data?.data || []).filter(r => r.cli === 'Binance').length;
    check('CDR (sms_log) preserves all 5 raw Binance SMS untouched by Live Access dedupe', cdrBinanceCount === 5);

    // Agent toggles Client Live Access to Duplicate mode -> Client immediately sees all 5 Binance rows
    wsC1.events.length = 0;
    const setDupRes = await srv.api('PUT', '/api/agent/live-access/dedupe', {
      cookie: agent1.cookie,
      body: { mode: 'duplicate' }
    });
    await sleep(120);
    const c1FeedDup = await srv.api('GET', '/api/live-access?limit=25', { cookie: c1.cookie });
    const c1BinanceDup = (c1FeedDup.data?.data || []).filter(r => r.cli === 'Binance');
    check('Agent Duplicate toggle switches Client to see all 5 consecutive rows + emits live_access_dedupe_updated',
      setDupRes.status === 200 &&
      setDupRes.data?.mode === 'duplicate' &&
      c1FeedDup.data?.live_access_dedupe_mode === 'duplicate' &&
      c1BinanceDup.length === 5 &&
      wsC1.events.some(e => e.type === 'live_access_dedupe_updated' && e.mode === 'duplicate')
    );

    // Agent switches specific client (Client 1) back to Deactive Duplicate
    const setDeactRes = await srv.api('PUT', '/api/agent/live-access/dedupe', {
      cookie: agent1.cookie,
      body: { mode: 'deactive_duplicate', client_id: 1 }
    });
    const c1FeedDeact = await srv.api('GET', '/api/live-access?limit=25', { cookie: c1.cookie });
    check('Agent per-client Deactive Duplicate restores consecutive Range+CLI filtering for Client 1',
      setDeactRes.status === 200 &&
      setDeactRes.data?.mode === 'deactive_duplicate' &&
      (c1FeedDeact.data?.data || []).filter(r => r.cli === 'Binance').length === 3
    );
    try { wsAg1?.ws?.close(); } catch (_) {}

    // 5. Owner master toggle OFF overrides saved client grant until turned back ON
    wsC1.events.length = 0;
    await srv.api('PUT', '/api/owner/live-access-config', {
      cookie: owner.cookie,
      body: { live_access_clients_enabled: false }
    });
    await sleep(150);
    const apiC1OwnerOff = await srv.api('GET', '/api/live-access?limit=10', { cookie: c1.cookie });
    check('Owner disabling Client Live Access blocks Client 1 immediately via WS and API',
      apiC1OwnerOff.status === 403 &&
      wsC1.events.some(e => e.type === 'live_access_access_updated' && e.live_access_enabled === false)
    );

    // Owner restores Client Live Access ON -> Client 1 regains access, Client 2 stays blocked
    wsC1.events.length = 0;
    wsC2.events.length = 0;
    await srv.api('PUT', '/api/owner/live-access-config', {
      cookie: owner.cookie,
      body: { live_access_clients_enabled: true }
    });
    await sleep(150);
    const apiC1Restored = await srv.api('GET', '/api/live-access?limit=10', { cookie: c1.cookie });
    const apiC2Unchanged = await srv.api('GET', '/api/live-access?limit=10', { cookie: c2.cookie });
    check('Owner re-enabling restores Client 1 only and keeps Client 2 hidden',
      apiC1Restored.status === 200 &&
      apiC2Unchanged.status === 403 &&
      wsC1.events.some(e => e.type === 'live_access_access_updated' && e.live_access_enabled === true) &&
      wsC2.events.every(e => !(e.type === 'live_access_access_updated' && e.live_access_enabled === true))
    );

    // 6. Agent revokes Client 1
    wsC1.events.length = 0;
    const revokeC1 = await srv.api('PATCH', '/api/clients/1', {
      cookie: agent1.cookie,
      body: { live_access: false }
    });
    await sleep(150);
    const apiC1Revoked = await srv.api('GET', '/api/live-access?limit=10', { cookie: c1.cookie });
    check('Agent revoking Client 1 blocks API and emits WS live_access_access_updated=false',
      revokeC1.status === 200 &&
      revokeC1.data?.live_access === false &&
      apiC1Revoked.status === 403 &&
      wsC1.events.some(e => e.type === 'live_access_access_updated' && e.live_access_enabled === false)
    );

    // 7. Newly created client defaults to live_access: false
    const newClRes = await srv.api('POST', '/api/clients', {
      cookie: agent1.cookie,
      body: { username: 'client_fresh9', password: 'freshpass9', agent_id: 1 }
    });
    const newClLogin = await srv.login('client_fresh9', 'freshpass9');
    const newClMe = await srv.api('GET', '/api/auth/me', { cookie: newClLogin.cookie });
    check('Newly created client defaults to live_access=false',
      newClRes.status === 200 &&
      newClRes.data?.live_access === false &&
      newClMe.data?.live_access_enabled === false
    );
  } finally {
    try { wsC1?.ws?.close(); } catch (_) {}
    try { wsC2?.ws?.close(); } catch (_) {}
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }

  if (!summary('LIVE ACCESS CLIENT PRIVACY')) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
