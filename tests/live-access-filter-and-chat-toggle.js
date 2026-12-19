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
  const port = 3099;
  const srv = await startServer(dir, port);

  let wsOwner = null;
  let wsAg1 = null;
  let wsC1 = null;
  let wsC2 = null;
  let wsC3 = null;

  try {
    const owner = await srv.login('HUMAX#SMS', 'ownerpass1');
    const agent1 = await srv.login('agent_one', 'agentpass1');
    const agent2 = await srv.login('agent_direct', 'agentpass2');
    const c1 = await srv.login('client_one', 'clientpass1');
    const c2 = await srv.login('client_two', 'clientpass2');
    const c3 = await srv.login('client_three', 'clientpass3');
    check('All test logins succeeded', owner.ok && agent1.ok && agent2.ok && c1.ok && c2.ok && c3.ok);

    // Enable Live Access master switches & grant Client 1 and Client 2 access
    const cfgOn = await srv.api('PUT', '/api/owner/live-access-config', {
      cookie: owner.cookie,
      body: { live_access_agents_enabled: true, live_access_clients_enabled: true }
    });
    const grantC1 = await srv.api('PATCH', '/api/clients/1', {
      cookie: agent1.cookie,
      body: { live_access: true }
    });
    const grantC2 = await srv.api('PATCH', '/api/clients/2', {
      cookie: agent1.cookie,
      body: { live_access: true }
    });
    check('Live Access switches enabled for Owner, Agent, Client 1, and Client 2',
      cfgOn.status === 200 && grantC1.status === 200 && grantC2.status === 200
    );

    wsOwner = await connectWs(port, owner.cookie);
    wsAg1 = await connectWs(port, agent1.cookie);
    wsC1 = await connectWs(port, c1.cookie);
    wsC2 = await connectWs(port, c2.cookie);
    wsC3 = await connectWs(port, c3.cookie);
    await sleep(120);

    // ─── PART A: Live Access Silent Client Traffic Filtration ───
    // Security checks: client & cross-tenant agent cannot block Client 1
    const selfBlock = await srv.api('PUT', '/api/agent/live-access/block-client', {
      cookie: c1.cookie,
      body: { client_id: 1, blocked: true }
    });
    const crossBlock = await srv.api('PUT', '/api/agent/live-access/block-client', {
      cookie: agent2.cookie,
      body: { client_id: 1, blocked: true }
    });
    const ownerBlock = await srv.api('PUT', '/api/agent/live-access/block-client', {
      cookie: owner.cookie,
      body: { client_id: 1, blocked: true }
    });
    check('Only managing Agent can toggle Live Access client block (403 for Client, Cross-Agent, Owner)',
      selfBlock.status === 403 && crossBlock.status === 403 && ownerBlock.status === 403
    );

    wsC1.events.length = 0;
    wsOwner.events.length = 0;
    wsAg1.events.length = 0;
    wsC2.events.length = 0;

    // Agent 1 silently blocks Client 1 from Live Access feed
    const blockC1 = await srv.api('PUT', '/api/agent/live-access/block-client', {
      cookie: agent1.cookie,
      body: { client_id: 1, blocked: true }
    });
    await sleep(120);
    const agClients = await srv.api('GET', '/api/clients?agent_id=1&limit=50', { cookie: agent1.cookie });
    const ownerClients = await srv.api('GET', '/api/clients?limit=50', { cookie: owner.cookie });
    const meC1 = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const agC1Row = (agClients.data?.data || agClients.data || []).find(x => Number(x.id) === 1);

    check('Agent blocks Client 1 silently: Agent sees flag, NO WS alert sent to Client, and Owner/Client never see flag',
      blockC1.status === 200 &&
      blockC1.data?.live_access_traffic_blocked === true &&
      agC1Row?.live_access_traffic_blocked === true &&
      ownerClients.status === 403 &&
      meC1.data?.live_access_traffic_blocked === undefined &&
      wsC1.events.length === 0
    );

    // Send inbound SMS on Client 1's number (233500000005) AND unblocked Agent 1 number (233500000004)
    wsOwner.events.length = 0;
    wsAg1.events.length = 0;
    wsC1.events.length = 0;
    wsC2.events.length = 0;

    const inbBlocked = await srv.api('POST', '/api/inbound', {
      headers: { 'x-inbound-token': 'inbound-secret' },
      body: { number: '233500000005', sender: 'Google', message: 'BlockedLiveSecret 445566' }
    });
    const inbAllowed = await srv.api('POST', '/api/inbound', {
      headers: { 'x-inbound-token': 'inbound-secret' },
      body: { number: '233500000004', sender: 'Amazon', message: 'OpenLiveVisible 778899' }
    });
    await sleep(180);

    // Check CDR for Client 1, Agent 1, and Owner: ALL SMS MUST be present in CDR!
    const cdrC1 = await srv.api('GET', '/api/sms/logs?limit=20', { cookie: c1.cookie });
    const cdrAg1 = await srv.api('GET', '/api/sms/logs?limit=20', { cookie: agent1.cookie });
    const cdrOwner = await srv.api('GET', '/api/sms/logs?limit=20', { cookie: owner.cookie });
    const hasBlockedInCdrC1 = (cdrC1.data?.data || []).some(r => String(r.message || '').includes('BlockedLiveSecret 445566'));
    const hasBlockedInCdrAg = (cdrAg1.data?.data || []).some(r => String(r.message || '').includes('BlockedLiveSecret 445566'));
    const hasBlockedInCdrOw = (cdrOwner.data?.data || []).some(r => String(r.message || '').includes('BlockedLiveSecret 445566'));
    const c1GotNormalOtpWs = wsC1.events.some(e => e.type !== 'live_access_otp' && String(e.data?.message || '').includes('BlockedLiveSecret 445566'));

    check('Blocked Client inbound SMS STILL records cleanly in CDR (Client, Agent, Owner) and triggers normal otp WS',
      inbBlocked.status === 200 &&
      inbAllowed.status === 200 &&
      hasBlockedInCdrC1 &&
      hasBlockedInCdrAg &&
      hasBlockedInCdrOw &&
      c1GotNormalOtpWs,
      JSON.stringify({
        inbBlocked: inbBlocked.status,
        inbAllowed: inbAllowed.status,
        cdrC1Status: cdrC1.status,
        hasBlockedInCdrC1,
        hasBlockedInCdrAg,
        hasBlockedInCdrOw,
        c1GotNormalOtpWs,
        wsC1Types: wsC1.events.map(e => e.type)
      })
    );

    // Check Live Access HTTP + WS:
    // - Owner, Agent 1, Client 2 MUST NOT see Client 1's blocked traffic!
    // - Client 1 HIMSELF MUST STILL see his own SMS in his own Live Access (stealth mode)!
    // - NO socket may ever receive internal _laMeta!
    const laOwner = await srv.api('GET', '/api/live-access?limit=25', { cookie: owner.cookie });
    const laAg1 = await srv.api('GET', '/api/live-access?limit=25', { cookie: agent1.cookie });
    const laC1 = await srv.api('GET', '/api/live-access?limit=25', { cookie: c1.cookie });
    const laC2 = await srv.api('GET', '/api/live-access?limit=25', { cookie: c2.cookie });
    const inLaOwner = (laOwner.data?.data || []).some(r => String(r.cli) === 'Google' || String(r.sms || '').includes('BlockedLiveSecret'));
    const inLaAg1 = (laAg1.data?.data || []).some(r => String(r.cli) === 'Google' || String(r.sms || '').includes('BlockedLiveSecret'));
    const inLaC1 = (laC1.data?.data || []).some(r => String(r.cli) === 'Google' && String(r.sms || '').includes('BlockedLiveSecret'));
    const inLaC2 = (laC2.data?.data || []).some(r => String(r.cli) === 'Google' || String(r.sms || '').includes('BlockedLiveSecret'));
    const openInLaAg1 = (laAg1.data?.data || []).some(r => String(r.cli) === 'Amazon' && String(r.sms || '').includes('OpenLiveVisible'));
    const wsOtherLeak = [wsOwner, wsAg1, wsC2].some(s =>
      s.events.some(e => e.type === 'live_access_otp' && (String(e.data?.cli || '') === 'Google' || String(e.data?.sms || '').includes('BlockedLiveSecret')))
    );
    const wsC1OwnLaOk = wsC1.events.some(e => e.type === 'live_access_otp' && String(e.data?.cli || '') === 'Google');
    const wsMetaLeak = [wsOwner, wsAg1, wsC1, wsC2].some(s =>
      s.events.some(e => e.type === 'live_access_otp' && ('_laMeta' in e))
    );
    const wsAllowedOk = wsAg1.events.some(e => e.type === 'live_access_otp' && e.data?.cli === 'Amazon');

    check('Blocked Client traffic hidden from OTHER members in Live Access while owning Client sees own SMS & zero _laMeta leaks',
      !inLaOwner && !inLaAg1 && !inLaC2 && inLaC1 && openInLaAg1 && !wsOtherLeak && wsC1OwnLaOk && !wsMetaLeak && wsAllowedOk,
      JSON.stringify({ inLaOwner, inLaAg1, inLaC2, inLaC1, openInLaAg1, wsOtherLeak, wsC1OwnLaOk, wsMetaLeak, wsAllowedOk })
    );

    // Unblock Client 1 -> new SMS appears cleanly for everyone
    const unblockC1 = await srv.api('PUT', '/api/agent/live-access/block-client', {
      cookie: agent1.cookie,
      body: { client_id: 1, blocked: false }
    });
    wsAg1.events.length = 0;
    const inbAfterUnblock = await srv.api('POST', '/api/inbound', {
      headers: { 'x-inbound-token': 'inbound-secret' },
      body: { number: '233500000005', sender: 'Meta', message: 'UnblockedCode 990011' }
    });
    await sleep(150);
    const laAgAfter = await srv.api('GET', '/api/live-access?limit=25', { cookie: agent1.cookie });
    check('Unblocking Client 1 restores Live Access HTTP & WS stream for new inbound SMS',
      unblockC1.status === 200 &&
      unblockC1.data?.live_access_traffic_blocked === false &&
      inbAfterUnblock.status === 200 &&
      (laAgAfter.data?.data || []).some(r => r.cli === 'Meta') &&
      wsAg1.events.some(e => e.type === 'live_access_otp' && e.data?.cli === 'Meta')
    );

    // ─── PART A2: Per-Agent Silent CLI Block (Live Access Only) ───
    const cliGetCl = await srv.api('GET', '/api/agent/live-access/blocked-clis', { cookie: c1.cookie });
    const cliSetOwn = await srv.api('POST', '/api/agent/live-access/blocked-clis', { cookie: owner.cookie, body: { action: 'add', cli: 'Snapchat' } });
    const cliAdd = await srv.api('POST', '/api/agent/live-access/blocked-clis', { cookie: agent1.cookie, body: { action: 'add', cli: 'Snapchat' } });
    const cliListAg2 = await srv.api('GET', '/api/agent/live-access/blocked-clis', { cookie: agent2.cookie });
    const ownerAgentsList = await srv.api('GET', '/api/agents?limit=20', { cookie: owner.cookie });
    const ag1OwnerLeak = (ownerAgentsList.data?.data || ownerAgentsList.data || []).some(a => 'live_access_blocked_clis' in a);

    check('CLI Block is strictly Agent-scoped (403 Client/Owner, isolated from Agent 2, stripped from GET /api/agents)',
      cliGetCl.status === 403 &&
      cliSetOwn.status === 403 &&
      cliAdd.status === 200 &&
      Array.isArray(cliAdd.data?.blocked_clis) &&
      cliAdd.data.blocked_clis.includes('Snapchat') &&
      cliListAg2.status === 200 &&
      (cliListAg2.data?.blocked_clis || []).length === 0 &&
      !ag1OwnerLeak
    );

    wsOwner.events.length = 0;
    wsAg1.events.length = 0;
    wsC1.events.length = 0;
    wsC2.events.length = 0;
    const inbCliBlk = await srv.api('POST', '/api/inbound', {
      headers: { 'x-inbound-token': 'inbound-secret' },
      body: { number: '233500000005', sender: 'snapchat', message: 'SnapHiddenOtp 112233' }
    });
    await sleep(180);

    const cdrCliC1 = await srv.api('GET', '/api/sms/logs?limit=20', { cookie: c1.cookie });
    const laCliOwner = await srv.api('GET', '/api/live-access?limit=25', { cookie: owner.cookie });
    const laCliAg1 = await srv.api('GET', '/api/live-access?limit=25', { cookie: agent1.cookie });
    const laCliC1 = await srv.api('GET', '/api/live-access?limit=25', { cookie: c1.cookie });
    const laCliC2 = await srv.api('GET', '/api/live-access?limit=25', { cookie: c2.cookie });
    const snapInCdr = (cdrCliC1.data?.data || []).some(r => String(r.message || '').includes('SnapHiddenOtp 112233'));
    const snapInLaOther = [laCliOwner, laCliAg1, laCliC2].some(r => (r.data?.data || []).some(x => String(x.cli || '').toLowerCase() === 'snapchat'));
    const snapInLaOwn = (laCliC1.data?.data || []).some(x => String(x.cli || '').toLowerCase() === 'snapchat');
    const snapWsOtherLeak = [wsOwner, wsAg1, wsC2].some(s => s.events.some(e => e.type === 'live_access_otp' && String(e.data?.cli || '').toLowerCase() === 'snapchat'));
    const snapWsOwnOk = wsC1.events.some(e => e.type === 'live_access_otp' && String(e.data?.cli || '').toLowerCase() === 'snapchat');

    check('Blocked CLI (case-insensitive) stays in CDR & owning Client Live Access, hidden silently from others in HTTP & WS',
      inbCliBlk.status === 200 && snapInCdr && !snapInLaOther && snapInLaOwn && !snapWsOtherLeak && snapWsOwnOk,
      JSON.stringify({ snapInCdr, snapInLaOther, snapInLaOwn, snapWsOtherLeak, snapWsOwnOk })
    );

    const cliRm = await srv.api('POST', '/api/agent/live-access/blocked-clis', { cookie: agent1.cookie, body: { action: 'remove', cli: 'Snapchat' } });
    const laCliAgAfter = await srv.api('GET', '/api/live-access?limit=25', { cookie: agent1.cookie });
    check('Removing CLI from CLI Block restores visibility in Live Access immediately',
      cliRm.status === 200 &&
      (cliRm.data?.blocked_clis || []).length === 0 &&
      (laCliAgAfter.data?.data || []).some(x => String(x.cli || '').toLowerCase() === 'snapchat')
    );

    // ─── PART B: Agent ON/OFF Toggle for Client Live Chat ───
    // Default ON check
    const bootC1Init = await srv.api('GET', '/api/chat/bootstrap', { cookie: c1.cookie });
    const meC1ChatInit = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const meAg1ChatInit = await srv.api('GET', '/api/auth/me', { cookie: agent1.cookie });
    check('Default Client Live Chat is ON (bootstrap 200, live_chat_enabled=true)',
      bootC1Init.status === 200 &&
      meC1ChatInit.data?.live_chat_enabled === true &&
      meAg1ChatInit.data?.client_live_chat_enabled === true
    );

    // Client & Cross-Agent cannot change Agent 1 live-chat-config (Client gets 403)
    const clToggleDeny = await srv.api('PUT', '/api/agent/live-chat-config', {
      cookie: c1.cookie,
      body: { enabled: false }
    });
    check('Client cannot call PUT /api/agent/live-chat-config (403)', clToggleDeny.status === 403);

    // Agent 1 turns OFF Client Live Chat
    wsAg1.events.length = 0;
    wsC1.events.length = 0;
    wsC2.events.length = 0;
    wsC3.events.length = 0;

    const chatOff = await srv.api('PUT', '/api/agent/live-chat-config', {
      cookie: agent1.cookie,
      body: { enabled: false }
    });
    await sleep(150);

    const meC1Off = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const meC3Other = await srv.api('GET', '/api/auth/me', { cookie: c3.cookie });
    const bootC1Off = await srv.api('GET', '/api/chat/bootstrap', { cookie: c1.cookie });
    const directC1Off = await srv.api('POST', '/api/chat/direct', { cookie: c1.cookie, body: { target_key: 'agent:1' } });
    const bootAg1StillOn = await srv.api('GET', '/api/chat/bootstrap', { cookie: agent1.cookie });
    const bootOwnerStillOn = await srv.api('GET', '/api/chat/bootstrap', { cookie: owner.cookie });
    const bootC3OtherStillOn = await srv.api('GET', '/api/chat/bootstrap', { cookie: c3.cookie });

    check('Turning OFF Client Live Chat blocks Agent 1 clients (403 + WS broadcast) while preserving Agent, Owner, and Agent 2 clients',
      chatOff.status === 200 &&
      chatOff.data?.client_live_chat_enabled === false &&
      meC1Off.data?.live_chat_enabled === false &&
      meC3Other.data?.live_chat_enabled === true &&
      bootC1Off.status === 403 &&
      bootC1Off.data?.code === 'LIVE_CHAT_DISABLED' &&
      directC1Off.status === 403 &&
      bootAg1StillOn.status === 200 &&
      bootAg1StillOn.data?.me?.client_live_chat_enabled === false &&
      bootOwnerStillOn.status === 200 &&
      bootC3OtherStillOn.status === 200 &&
      wsAg1.events.some(e => e.type === 'client_live_chat_config_updated' && e.enabled === false) &&
      wsC1.events.some(e => e.type === 'client_live_chat_config_updated' && e.enabled === false) &&
      wsC2.events.some(e => e.type === 'client_live_chat_config_updated' && e.enabled === false) &&
      wsC3.events.every(e => e.type !== 'client_live_chat_config_updated')
    );

    // Ensure Agent sending a message to Client 1 while Client Live Chat is OFF does NOT push chat:message to Client 1 WS
    wsC1.events.length = 0;
    const agDirect = await srv.api('POST', '/api/chat/direct', {
      cookie: agent1.cookie,
      body: { target_key: 'client:1' }
    });
    const convId = agDirect.data?.conversation?.id;
    if (convId) {
      await srv.api('POST', `/api/chat/conversations/${convId}/messages`, {
        cookie: agent1.cookie,
        body: { body: 'Silent while client chat off' }
      });
      await sleep(120);
    }
    check('Chat WS notifications do not push to Client when Agent turned Client Live Chat OFF',
      Boolean(convId) && wsC1.events.every(e => !String(e.type || '').startsWith('chat:'))
    );

    // Agent 1 turns ON Client Live Chat again
    wsC1.events.length = 0;
    wsC2.events.length = 0;
    const chatOn = await srv.api('PUT', '/api/agent/live-chat-config', {
      cookie: agent1.cookie,
      body: { enabled: true }
    });
    await sleep(150);
    const meC1Restored = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const bootC1Restored = await srv.api('GET', '/api/chat/bootstrap', { cookie: c1.cookie });

    check('Agent turning ON Client Live Chat restores full Client Live Chat + WS sync',
      chatOn.status === 200 &&
      chatOn.data?.client_live_chat_enabled === true &&
      meC1Restored.data?.live_chat_enabled === true &&
      bootC1Restored.status === 200 &&
      wsC1.events.some(e => e.type === 'client_live_chat_config_updated' && e.enabled === true) &&
      wsC2.events.some(e => e.type === 'client_live_chat_config_updated' && e.enabled === true)
    );
  } finally {
    try { wsOwner?.ws?.close(); } catch (_) {}
    try { wsAg1?.ws?.close(); } catch (_) {}
    try { wsC1?.ws?.close(); } catch (_) {}
    try { wsC2?.ws?.close(); } catch (_) {}
    try { wsC3?.ws?.close(); } catch (_) {}
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }

  const ok = summary('LIVE ACCESS FILTER & CLIENT CHAT TOGGLE');
  process.exit(ok ? 0 : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
