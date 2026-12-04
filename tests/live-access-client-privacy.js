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
      wsC2.events.length === 0
    );

    const meC1Granted = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const meC2StillOff = await srv.api('GET', '/api/auth/me', { cookie: c2.cookie });
    const apiC1Ok = await srv.api('GET', '/api/live-access?limit=10', { cookie: c1.cookie });
    const apiC2StillDeny = await srv.api('GET', '/api/live-access?limit=10', { cookie: c2.cookie });
    check('Client 1 gets 200 on /api/live-access while Client 2 remains 403',
      meC1Granted.data?.live_access_enabled === true &&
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

    // 4. Owner master toggle OFF overrides saved client grant until turned back ON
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

    // 5. Agent revokes Client 1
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

    // 6. Newly created client defaults to live_access: false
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
