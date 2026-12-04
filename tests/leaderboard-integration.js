import WebSocket from 'ws';
import { check, makeFixture, startServer, summary, fs, path, sleep } from './lib.js';

function getWeekBoundsYmd() {
  const now = new Date();
  const utcDay = now.getUTCDay();
  const offset = (utcDay + 6) % 7;
  const mon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
  const sun = new Date(mon.getTime() + 6 * 86400000);
  const prevMon = new Date(mon.getTime() - 7 * 86400000);
  return {
    curMon: mon.toISOString().slice(0, 10),
    curSun: sun.toISOString().slice(0, 10),
    prevMon: prevMon.toISOString().slice(0, 10)
  };
}

function mkSms(id, ymd, clientId, clientUsername, agentId, agentUsername, extra = {}) {
  return {
    id,
    timestamp: `${ymd}T12:00:00.000Z`,
    date: ymd,
    number: '233500000005',
    cli: 'LeaderboardApp',
    client_id: clientId,
    client_username: clientUsername,
    agent_id: agentId,
    agent_username: agentUsername,
    payterm: 'Weekly',
    client_amount: 0.05,
    client_amount_pkr: 14,
    agent_amount: 0.01,
    owner_amount: 0.005,
    company_rate: 0.065,
    ...extra
  };
}

async function connectWs(baseUrl, cookie) {
  const wsUrl = baseUrl.replace(/^http/, 'ws') + '/ws/live-traffic';
  const events = [];
  const ws = new WebSocket(wsUrl, { headers: { Cookie: cookie } });
  ws.on('message', (raw) => {
    try { events.push(JSON.parse(String(raw))); } catch (_) {}
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('WS connect timeout')), 5000);
    ws.once('open', () => { clearTimeout(t); resolve(); });
    ws.once('error', (err) => { clearTimeout(t); reject(err); });
  });
  return { ws, events };
}

async function main() {
  const { curMon, curSun, prevMon } = getWeekBoundsYmd();

  // 6 clients under Agent 1 + 1 client under Agent 2
  const clients = [
    { id: 1, username: 'alpha_top_secret_name', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 10, balance_pkr: 2800 },
    { id: 2, username: 'bravo_peer_secret', password: 'clientpass2', role: 'Client', agent_id: 1, status: 'active', balance: 5, balance_pkr: 1400 },
    { id: 3, username: 'charlie_peer_secret', password: 'clientpass3', role: 'Client', agent_id: 1, status: 'active', balance: 4, balance_pkr: 1120 },
    { id: 4, username: 'delta_peer_secret', password: 'clientpass4', role: 'Client', agent_id: 1, status: 'active', balance: 3, balance_pkr: 840 },
    { id: 5, username: 'echo_peer_secret', password: 'clientpass5', role: 'Client', agent_id: 1, status: 'active', balance: 2, balance_pkr: 560 },
    { id: 6, username: 'foxtrot_sixth_user', password: 'clientpass6', role: 'Client', agent_id: 1, status: 'active', balance: 0, balance_pkr: 0 },
    { id: 7, username: 'other_agent_client', password: 'clientpass7', role: 'Client', agent_id: 2, status: 'active', balance: 20, balance_pkr: 5600 }
  ];

  // Current week SMS counts: c1=5, c2=4, c3=3, c4=2, c5=1, c6=0, c7(Agent 2)=9
  // Plus prior-week SMS on c6 (3 msgs — must NOT count) and client_deleted SMS on c5 (10 msgs — must NOT count)
  const sms_log = [];
  let sid = 1;
  const counts = [
    [1, 'alpha_top_secret_name', 1, 'agent_one', 5],
    [2, 'bravo_peer_secret', 1, 'agent_one', 4],
    [3, 'charlie_peer_secret', 1, 'agent_one', 3],
    [4, 'delta_peer_secret', 1, 'agent_one', 2],
    [5, 'echo_peer_secret', 1, 'agent_one', 1],
    [7, 'other_agent_client', 2, 'agent_direct', 9]
  ];
  for (const [cid, cname, aid, aname, n] of counts) {
    for (let i = 0; i < n; i++) {
      sms_log.push(mkSms(sid++, i % 2 === 0 ? curMon : curSun, cid, cname, aid, aname));
    }
  }
  // Previous week messages (must be ignored by current working week)
  for (let i = 0; i < 10; i++) {
    sms_log.push(mkSms(sid++, prevMon, 6, 'foxtrot_sixth_user', 1, 'agent_one'));
  }
  // Deleted messages on c5 (must be ignored)
  for (let i = 0; i < 8; i++) {
    sms_log.push(mkSms(sid++, curMon, 5, 'echo_peer_secret', 1, 'agent_one', { client_deleted: true }));
  }

  const dir = makeFixture({ clients, sms_log });
  const srv = await startServer(dir, 3098);
  let ws1 = null;
  let ws7 = null;

  try {
    const owner = await srv.login('Kamran_Bhatti', 'ownerpass1');
    const agent1 = await srv.login('agent_one', 'agentpass1');
    const c1 = await srv.login('alpha_top_secret_name', 'clientpass1');
    const c6 = await srv.login('foxtrot_sixth_user', 'clientpass6');
    const c7 = await srv.login('other_agent_client', 'clientpass7');
    check('All test logins succeeded', owner.ok && agent1.ok && c1.ok && c6.ok && c7.ok);

    // 1. Agent leaderboard loads working-week counts & rankings
    const agLb1 = await srv.api('GET', '/api/agent/leaderboard', { cookie: agent1.cookie });
    check('Agent GET /api/agent/leaderboard returns 200', agLb1.status === 200 && agLb1.data?.success === true);
    check('Agent board counts working-week SMS accurately (c1=5, c5=1, c6=0; excludes prev week & deleted)',
      agLb1.data?.top5?.[0]?.client_id === 1 &&
      agLb1.data?.top5?.[0]?.real_sms === 5 &&
      agLb1.data?.top5?.[4]?.client_id === 5 &&
      agLb1.data?.top5?.[4]?.real_sms === 1 &&
      agLb1.data?.clients?.find(x => x.client_id === 6)?.real_sms === 0
    );
    check('Agent leaderboard auto-assigns 6-8 digit Chat IDs and distinct 7-9 char Leaderboard IDs to every client',
      agLb1.data?.clients?.every(x =>
        /^\d{6,8}$/.test(String(x.chat_id || '')) &&
        /^[A-Z0-9]{7,9}$/.test(String(x.leaderboard_id || '')) &&
        String(x.leaderboard_id) !== String(x.chat_id)
      )
    );
    const lbIds = (agLb1.data?.clients || []).map(x => x.leaderboard_id);
    check('Every client receives a unique Leaderboard ID', new Set(lbIds).size === lbIds.length);

    // 2. RBAC: Client cannot access Agent leaderboard or mutations
    const clForbid1 = await srv.api('GET', '/api/agent/leaderboard', { cookie: c1.cookie });
    const clForbid2 = await srv.api('PUT', '/api/agent/leaderboard/boosts', { cookie: c1.cookie, body: { boosts: { '6': 500 } } });
    const clForbid3 = await srv.api('PUT', '/api/agent/leaderboard/visibility', { cookie: c1.cookie, body: { visible: false } });
    check('Clients receive 403 on all /api/agent/leaderboard* endpoints',
      clForbid1.status === 403 && clForbid2.status === 403 && clForbid3.status === 403
    );

    // 3. Agent sets Fake Boost (+100 SMS) on 6th-place client (c6) + tries cross-tenant injection on c7
    const saveBoostRes = await srv.api('PUT', '/api/agent/leaderboard/boosts', {
      cookie: agent1.cookie,
      body: { boosts: { '6': 100, '3': 50, '7': 9999 } }
    });
    check('Agent boost save succeeds', saveBoostRes.status === 200 && saveBoostRes.data?.success === true);
    const topAfterBoost = saveBoostRes.data?.top5 || [];
    const c6TopEntry = topAfterBoost.find(r => r.client_id === 6);
    const c3TopEntry = topAfterBoost.find(r => r.client_id === 3);
    check('Boost pushes #6 foxtrot to #1 (0 real + 100 boost = 100 total) and c3 to #2 (3 + 50 = 53)',
      topAfterBoost[0]?.client_id === 6 &&
      c6TopEntry?.real_sms === 0 &&
      c6TopEntry?.boost_sms === 100 &&
      c6TopEntry?.total_sms === 100 &&
      topAfterBoost[1]?.client_id === 3 &&
      c3TopEntry?.total_sms === 53
    );
    check('Cross-tenant client ID 7 boost was ignored from Agent 1',
      !saveBoostRes.data?.clients?.some(c => c.client_id === 7)
    );

    // 4. Verify balances & period-stats were NOT altered by boosts
    const c6MeBeforeStats = await srv.api('GET', '/api/auth/me', { cookie: c6.cookie });
    const c6Stats = await srv.api('GET', '/api/sms/period-stats', { cookie: c6.cookie });
    check('Client 6 balance_pkr remains 0 and real period-stats unaffected by fake boost',
      Number(c6MeBeforeStats.data?.balance_pkr || 0) === 0 &&
      Number(c6Stats.data?.week_count || 0) === 0
    );

    // 5. Strict Client privacy: NO total_clients, my_stats, is_me, chat_id, username, real_sms, boost_sms
    const c6Board = await srv.api('GET', '/api/client/leaderboard', { cookie: c6.cookie });
    check('Client 6 receives Top 5 leaderboard', c6Board.status === 200 && c6Board.data?.visible === true);
    const c6Top5 = c6Board.data?.top5 || [];
    const serialized = JSON.stringify(c6Board.data);
    check('Client 6 appears #1 via dedicated 7-9 char Leaderboard ID (distinct from Chat ID) with total_sms=100',
      c6Top5.length === 5 &&
      c6Top5[0]?.rank === 1 &&
      c6Top5[0]?.total_sms === 100 &&
      c6Top5[0]?.leaderboard_id === c6TopEntry?.leaderboard_id &&
      c6Top5[0]?.leaderboard_id !== c6TopEntry?.chat_id &&
      /^ID:\s[A-Z0-9]{7,9}$/.test(String(c6Top5[0]?.display_id || ''))
    );
    check('Client leaderboard omits total_clients and my_stats completely',
      !('total_clients' in (c6Board.data || {})) &&
      !('my_stats' in (c6Board.data || {}))
    );
    check('Client leaderboard rows strip is_me, chat_id, username, client_id, real_sms, and boost_sms completely',
      c6Top5.every(row =>
        !('is_me' in row) &&
        !('chat_id' in row) &&
        !('username' in row) &&
        !('name' in row) &&
        !('email' in row) &&
        !('client_id' in row) &&
        !('real_sms' in row) &&
        !('boost_sms' in row)
      )
    );
    const leakedNames = [
      'alpha_top_secret_name',
      'bravo_peer_secret',
      'charlie_peer_secret',
      'delta_peer_secret',
      'echo_peer_secret',
      'foxtrot_sixth_user',
      'other_agent_client'
    ].filter(n => serialized.includes(n));
    check('Zero peer usernames appear anywhere in GET /api/client/leaderboard JSON', leakedNames.length === 0, leakedNames.join(','));
    const allChatIds = (agLb1.data?.clients || []).map(x => String(x.chat_id));
    const leakedChatIds = allChatIds.filter(cid => serialized.includes(`"${cid}"`) || serialized.includes(`ID: ${cid}`));
    check('Zero client Chat IDs appear in GET /api/client/leaderboard JSON', leakedChatIds.length === 0, leakedChatIds.join(','));

    // 6. Connect WebSockets for Agent 1's Client (c1) & Agent 2's Client (c7) to test 1-click live Hide/Unhide
    ws1 = await connectWs(srv.base, c1.cookie);
    ws7 = await connectWs(srv.base, c7.cookie);
    await sleep(100);

    // 1-click Hide by Agent 1
    const hideRes = await srv.api('PUT', '/api/agent/leaderboard/visibility', {
      cookie: agent1.cookie,
      body: { visible: false }
    });
    check('Agent 1-click Hide returns visible=false', hideRes.status === 200 && hideRes.data?.visible === false);
    await sleep(200);

    const c1HideEvt = ws1.events.find(e => e.type === 'client_leaderboard_visibility_updated' && e.visible === false);
    const c7GotAgent1Evt = ws7.events.some(e => e.type === 'client_leaderboard_visibility_updated');
    check('Target Agent Client receives WS hide event immediately', Boolean(c1HideEvt));
    check('Other Agent Client does NOT receive Agent 1 WS visibility event', !c7GotAgent1Evt);

    const c1MeHidden = await srv.api('GET', '/api/auth/me', { cookie: c1.cookie });
    const c7MeStillVisible = await srv.api('GET', '/api/auth/me', { cookie: c7.cookie });
    const c1HiddenBoard = await srv.api('GET', '/api/client/leaderboard', { cookie: c1.cookie });
    check('/api/auth/me leaderboard_visible=false for Agent 1 clients and true for Agent 2 clients',
      c1MeHidden.data?.leaderboard_visible === false &&
      c7MeStillVisible.data?.leaderboard_visible === true
    );
    check('GET /api/client/leaderboard returns visible=false & empty top5 when hidden',
      c1HiddenBoard.data?.visible === false &&
      Array.isArray(c1HiddenBoard.data?.top5) &&
      c1HiddenBoard.data.top5.length === 0
    );

    // 7. 1-click Unhide by Agent 1
    const showRes = await srv.api('PUT', '/api/agent/leaderboard/visibility', {
      cookie: agent1.cookie,
      body: { visible: true }
    });
    check('Agent 1-click Unhide returns visible=true', showRes.status === 200 && showRes.data?.visible === true);
    await sleep(200);
    const c1ShowEvt = ws1.events.find(e => e.type === 'client_leaderboard_visibility_updated' && e.visible === true);
    check('Client 1 receives WS unhide event immediately', Boolean(c1ShowEvt));

    // 8. Monday week rollover auto-reset: stale previous-week boosts in agents.json are wiped automatically
    const agentsPath = path.join(dir, 'agents.json');
    const agentsRaw = JSON.parse(fs.readFileSync(agentsPath, 'utf-8'));
    const ag1Idx = agentsRaw.findIndex(a => Number(a.id) === 1);
    agentsRaw[ag1Idx].leaderboard_boosts = { [prevMon]: { '6': 500, '5': 250 } };
    fs.writeFileSync(agentsPath, JSON.stringify(agentsRaw));
    const c1AfterRollover = await srv.api('GET', '/api/client/leaderboard', { cookie: c1.cookie });
    const ag1AfterRollover = await srv.api('GET', '/api/agent/leaderboard', { cookie: agent1.cookie });
    const agentsAfterWipe = JSON.parse(fs.readFileSync(agentsPath, 'utf-8'));
    check('Previous-week boosts auto-reset on week rollover: clients see pure real_sms (c1 #1 with 5 SMS)',
      c1AfterRollover.data?.top5?.[0]?.total_sms === 5 &&
      c1AfterRollover.data?.top5?.[0]?.leaderboard_id === ag1AfterRollover.data?.top5?.[0]?.leaderboard_id &&
      ag1AfterRollover.data?.top5?.[0]?.client_id === 1 &&
      ag1AfterRollover.data?.top5?.[0]?.boost_sms === 0 &&
      Object.keys(agentsAfterWipe[ag1Idx].leaderboard_boosts || {}).length === 0
    );

    // 9. Owner is strictly blocked (403) from viewing Agents' private client leaderboard
    const ownerLbGet = await srv.api('GET', '/api/agent/leaderboard?agent_id=2', { cookie: owner.cookie });
    const ownerLbBoost = await srv.api('PUT', '/api/agent/leaderboard/boosts', { cookie: owner.cookie, body: { agent_id: 2, boosts: { '7': 10 } } });
    const ownerLbVis = await srv.api('PUT', '/api/agent/leaderboard/visibility', { cookie: owner.cookie, body: { agent_id: 2, visible: false } });
    check('Owner receives 403 on all /api/agent/leaderboard* endpoints (strict privacy)',
      ownerLbGet.status === 403 && ownerLbBoost.status === 403 && ownerLbVis.status === 403 &&
      !JSON.stringify(ownerLbGet.data || {}).includes('top5')
    );

    // 10. Top 5 Pinning & Adaptive Auto-Shift: Agent pins [6, 5, 4, 3, 2], unpinned c1 surges to 500 SMS
    const pinSave = await srv.api('PUT', '/api/agent/leaderboard/boosts', {
      cookie: agent1.cookie,
      body: { boosts: {}, pinned_client_ids: [6, 5, 4, 3, 2, 7] }
    });
    check('Agent can pin 5 owned members (ignoring cross-tenant client 7)',
      pinSave.status === 200 &&
      Array.isArray(pinSave.data?.pinned_client_ids) &&
      pinSave.data.pinned_client_ids.length === 5 &&
      !pinSave.data.pinned_client_ids.includes(7)
    );

    // Stop server briefly to inject real sms_log surge for unpinned challenger c1 (200 real SMS) and test live auto-shift
    const curSmsPath = path.join(dir, 'sms_log.json');
    const smsCur = JSON.parse(fs.readFileSync(curSmsPath, 'utf-8'));
    let surgeId = 9000;
    for (let i = 0; i < 200; i++) {
      smsCur.unshift(mkSms(surgeId++, curMon, 1, 'alpha_top_secret_name', 1, 'agent_one'));
    }
    fs.writeFileSync(curSmsPath, JSON.stringify(smsCur));
    // Re-read via restart or direct DB reload — wait: DB_CACHE in server.js caches sms_log unless invalidated via API.
    // Instead, send 3 real inbound SMS via /api/inbound OR let's restart server cleanly on same dir!
    // Even simpler: stop and restart server isn't needed if we set c1's number and call /api/inbound, OR restart srv2.
    await srv.stop();
    const srv2 = await startServer(dir, 3098);
    try {
      const ag1B = await srv2.login('agent_one', 'agentpass1');
      const c1B = await srv2.login('alpha_top_secret_name', 'clientpass1');
      const agSurgeBoard = await srv2.api('GET', '/api/agent/leaderboard', { cookie: ag1B.cookie });
      const clSurgeBoard = await srv2.api('GET', '/api/client/leaderboard', { cookie: c1B.cookie });
      const agTop5Ids = (agSurgeBoard.data?.top5 || []).map(r => r.client_id);
      const clTop5 = clSurgeBoard.data?.top5 || [];
      check('Pinned Top 5 [6,5,4,3,2] dynamically auto-shifts above unpinned challenger c1 (205 real SMS) in strict slot order',
        agSurgeBoard.data?.challenger_max_sms === 205 &&
        JSON.stringify(agTop5Ids) === JSON.stringify([6, 5, 4, 3, 2]) &&
        agSurgeBoard.data?.top5?.[4]?.total_sms > 205 &&
        agSurgeBoard.data?.top5?.[4]?.auto_shift_sms > 0 &&
        agSurgeBoard.data?.top5?.[0]?.total_sms > agSurgeBoard.data?.top5?.[1]?.total_sms &&
        agSurgeBoard.data?.top5?.[0]?.real_sms === 0
      );
      check('Client leaderboard sees auto-shifted totals without auto_shift_sms or pinned_slot fields leaked',
        clTop5.length === 5 &&
        clTop5[4]?.total_sms === agSurgeBoard.data?.top5?.[4]?.total_sms &&
        clTop5.every(row => !('auto_shift_sms' in row) && !('pinned_slot' in row) && !('real_sms' in row))
      );

      // 11. Monday rollover auto-resets leaderboard_pinned too
      const agentsRaw2 = JSON.parse(fs.readFileSync(agentsPath, 'utf-8'));
      const ag1Idx2 = agentsRaw2.findIndex(a => Number(a.id) === 1);
      agentsRaw2[ag1Idx2].leaderboard_pinned = { [prevMon]: [6, 5, 4, 3, 2] };
      fs.writeFileSync(agentsPath, JSON.stringify(agentsRaw2));
    } finally {
      await srv2.stop();
    }
    const srv3 = await startServer(dir, 3098);
    try {
      const ag1C = await srv3.login('agent_one', 'agentpass1');
      const agAfterPinRoll = await srv3.api('GET', '/api/agent/leaderboard', { cookie: ag1C.cookie });
      const agentsAfterPinWipe = JSON.parse(fs.readFileSync(agentsPath, 'utf-8'));
      const ag1Idx3 = agentsAfterPinWipe.findIndex(a => Number(a.id) === 1);
      check('Previous-week leaderboard_pinned auto-resets on Monday rollover and c1 returns to #1 naturally',
        (agAfterPinRoll.data?.pinned_client_ids || []).length === 0 &&
        agAfterPinRoll.data?.top5?.[0]?.client_id === 1 &&
        Object.keys(agentsAfterPinWipe[ag1Idx3].leaderboard_pinned || {}).length === 0
      );
    } finally {
      await srv3.stop();
    }
  } finally {
    try { ws1?.ws?.close(); } catch (_) {}
    try { ws7?.ws?.close(); } catch (_) {}
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }

  const ok = summary('Leaderboard Integration:');
  process.exit(ok ? 0 : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
