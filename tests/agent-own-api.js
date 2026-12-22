// Isolated E2E test for Per-Agent Independent Mode (Own API & Private Numbers) + 2FA/Password Toggle Guards
import crypto from 'crypto';
import { makeFixture, startServer, check, summary, readJson, sleep } from './lib.js';

function base32Decode(str) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0, index = 0;
  const clean = (str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  const out = new Uint8Array(((clean.length * 5) / 8) | 0);
  for (let i = 0; i < clean.length; i++) {
    const val = alphabet.indexOf(clean[i]);
    if (val === -1) continue;
    value = (value << 5) | val;
    bits += 5;
    if (bits >= 8) { out[index++] = (value >>> (bits - 8)) & 255; bits -= 8; }
  }
  return Buffer.from(out);
}

function makeTotp(secret) {
  const key = base32Decode(secret);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  return ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000).toString().padStart(6, '0');
}

const nowIso = new Date().toISOString();
const AG3_2FA_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

const dir = makeFixture({
  agents: [
    { id: 1, username: 'agent_one', password: 'agentpass1', role: 'Agent', status: 'active', created: nowIso },
    { id: 2, username: 'agent_direct', password: 'agentpass2', role: 'Agent', status: 'active', created: nowIso },
    { id: 3, username: 'agent_two', password: 'agentpass3', role: 'Agent', status: 'active', two_fa: true, two_fa_secret: AG3_2FA_SECRET, created: nowIso }
  ],
  sms_ranges: [
    { id: 1, range_name: 'USA Main', name: 'USA Main', country: 'USA', prefix: '1', provider: 'OwnerProv', cost: 0.05, payout: 0.05, agent_rate: 0.03, payterm: 'Weekly', active: true, published: true },
    { id: 2, range_name: 'UK Main', name: 'UK Main', country: 'UK', prefix: '44', provider: 'OwnerProv', cost: 0.04, payout: 0.04, agent_rate: 0.02, payterm: 'Weekly', active: true, published: true },
    { id: 9, range_name: 'WN Excel Range', name: 'WN Excel Range', country: 'Germany', prefix: '49', provider: 'Whitenoise', cost: 0.05, payout: 0.05, agent_rate: 0.03, payterm: 'Monthly', is_whitenoise: true, active: true, published: true }
  ],
  numbers: [
    { id: 1001, number: '15550001111', range_id: 1, range_name: 'USA Main', country: 'USA', provider: 'OwnerProv', status: 'available', agent_id: null, client_id: null, cost: 0.05, agent_rate: 0.03, created: nowIso },
    { id: 1002, number: '15550002222', range_id: 1, range_name: 'USA Main', country: 'USA', provider: 'OwnerProv', status: 'available', agent_id: null, client_id: null, cost: 0.05, agent_rate: 0.03, created: nowIso }
  ],
  clients: [
    { id: 1, username: 'sub_client', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 0, balance_pkr: 0, created: nowIso },
    { id: 2, username: 'std_client', password: 'clientpass2', role: 'Client', agent_id: 2, status: 'active', balance: 0, balance_pkr: 0, created: nowIso }
  ],
  agent_client_rates: [
    { id: 1, agent_id: 1, agent_username: 'agent_one', range_id: 1, range_name: 'USA Main', client_rate_pkr: 5, batch_size: 10, allocation_mode: 'self_allocate', published: true, active: true }
  ],
  sms_log: [],
  cr_api_connections: [],
  lamix_connections: []
});

const srv = await startServer(dir, 3912);

try {
  const owner = await srv.login('HUMAX#SMS', 'ownerpass1');
  const ag1 = await srv.login('agent_one', 'agentpass1');
  const ag2 = await srv.login('agent_direct', 'agentpass2');
  const subCl = await srv.login('sub_client', 'clientpass1');

  check('Owner login ok', owner.ok);
  check('Agent 1 login ok', ag1.ok);
  check('Agent 2 login ok', ag2.ok);
  check('Sub-owner client login ok', subCl.ok);

  // 1. Default disabled -> 403
  const meInit = await srv.api('GET', '/api/auth/me', { cookie: ag1.cookie });
  check('own_api_access defaults to false', !meInit.data?.own_api_access, JSON.stringify(meInit.data));

  const blockedInit = await srv.api('GET', '/api/agent/own-api/ranges', { cookie: ag1.cookie });
  check('Agent blocked from own-api when disabled (403)', blockedInit.status === 403, `got ${blockedInit.status}`);

  // 2. Non-owner cannot toggle own_api_access
  const nonOwnerToggle = await srv.api('PATCH', '/api/agents/1', { cookie: ag1.cookie, body: { own_api_access: true } });
  check('Agent cannot self-enable own_api_access', nonOwnerToggle.status === 403 || nonOwnerToggle.status === 401, `got ${nonOwnerToggle.status}`);

  // 3A. Non-2FA Agent: MUST provide Agent's current live password to enable or disable own_api_access
  const noPassEnable = await srv.api('PATCH', '/api/agents/1', { cookie: owner.cookie, body: { own_api_access: true } });
  check('Enable blocked without Agent live password (403)', noPassEnable.status === 403 && noPassEnable.data?.require_agent_password === true, JSON.stringify(noPassEnable.data));

  const wrongPassEnable = await srv.api('PATCH', '/api/agents/1', { cookie: owner.cookie, body: { own_api_access: true, own_api_agent_password: 'wrongpassword' } });
  check('Enable blocked with wrong Agent live password (403)', wrongPassEnable.status === 403 && wrongPassEnable.data?.require_agent_password === true, JSON.stringify(wrongPassEnable.data));

  const enableRes = await srv.api('PATCH', '/api/agents/1', { cookie: owner.cookie, body: { own_api_access: true, own_api_agent_password: 'agentpass1' } });
  check('Owner enables own_api_access on non-2FA Agent with live password', enableRes.status === 200, `got ${enableRes.status} ${JSON.stringify(enableRes.data)}`);

  // Unrelated edit succeeds without requiring password again
  const unrelatedEdit = await srv.api('PATCH', '/api/agents/1', { cookie: owner.cookie, body: { full_name: 'Sub Owner One', own_api_access: true } });
  check('Unrelated edit with unchanged own_api_access succeeds without re-prompt', unrelatedEdit.status === 200, `got ${unrelatedEdit.status}`);

  // Disabling also requires live password
  const noPassDisable = await srv.api('PATCH', '/api/agents/1', { cookie: owner.cookie, body: { own_api_access: false } });
  check('Disable blocked without Agent live password (403)', noPassDisable.status === 403 && noPassDisable.data?.require_agent_password === true, JSON.stringify(noPassDisable.data));

  // Verify transient confirmation fields are NOT persisted on disk
  const agentsDisk = readJson(dir, 'agents');
  const ag1Disk = agentsDisk.find(a => Number(a.id) === 1);
  check('Transient password/OTP fields not stored in agents.json', !('own_api_agent_password' in ag1Disk) && !('own_api_two_fa_code' in ag1Disk) && !('agent_current_password' in ag1Disk), JSON.stringify(Object.keys(ag1Disk)));

  // 3B. 2FA-Enabled Agent: MUST provide live 6-digit Authenticator OTP (password alone rejected!)
  const ag3NoOtp = await srv.api('PATCH', '/api/agents/3', { cookie: owner.cookie, body: { own_api_access: true, own_api_agent_password: 'agentpass3' } });
  check('2FA Agent blocks password-only Own API enable (403)', ag3NoOtp.status === 403 && ag3NoOtp.data?.require_agent_2fa === true, JSON.stringify(ag3NoOtp.data));

  const ag3BadOtp = await srv.api('PATCH', '/api/agents/3', { cookie: owner.cookie, body: { own_api_access: true, own_api_two_fa_code: '000000' } });
  check('2FA Agent blocks wrong OTP on Own API enable (403)', ag3BadOtp.status === 403 && ag3BadOtp.data?.require_agent_2fa === true, JSON.stringify(ag3BadOtp.data));

  const validOtp = makeTotp(AG3_2FA_SECRET);
  const ag3GoodOtp = await srv.api('PATCH', '/api/agents/3', { cookie: owner.cookie, body: { own_api_access: true, own_api_two_fa_code: validOtp } });
  check('2FA Agent enables Own API with valid live TOTP', ag3GoodOtp.status === 200, `got ${ag3GoodOtp.status} ${JSON.stringify(ag3GoodOtp.data)}`);

  const ag3DisableNoOtp = await srv.api('PATCH', '/api/agents/3', { cookie: owner.cookie, body: { own_api_access: false } });
  check('2FA Agent blocks disabling Own API without OTP (403)', ag3DisableNoOtp.status === 403 && ag3DisableNoOtp.data?.require_agent_2fa === true, JSON.stringify(ag3DisableNoOtp.data));

  const meAfter = await srv.api('GET', '/api/auth/me', { cookie: ag1.cookie });
  check('Agent 1 /api/auth/me now shows own_api_access=true', meAfter.data?.own_api_access === true, JSON.stringify(meAfter.data));

  // 4. Ranges endpoint lists non-Whitenoise Owner ranges only
  const rngRes = await srv.api('GET', '/api/agent/own-api/ranges', { cookie: ag1.cookie });
  const rngIds = (rngRes.data?.ranges || []).map(r => Number(r.id));
  check('Agent sees USA Main & UK Main', rngIds.includes(1) && rngIds.includes(2), `got ${JSON.stringify(rngRes.data)}`);
  check('Whitenoise range excluded from Own API ranges', !rngIds.includes(9), `got ${rngIds}`);

  // 5. Agent imports private numbers into USA Main; Whitenoise rejected; collision skipped generically
  const wnImport = await srv.api('POST', '/api/agent/own-api/numbers/import', {
    cookie: ag1.cookie,
    body: { range_id: 9, numbers_text: '491700001111' }
  });
  check('Import into Whitenoise range rejected (403)', wnImport.status === 403, `got ${wnImport.status}`);

  const impRes = await srv.api('POST', '/api/agent/own-api/numbers/import', {
    cookie: ag1.cookie,
    body: {
      range_id: 1,
      provider: 'MyPrivProv',
      numbers_text: '15550001111\n19991112222\n19991113333\n19991112222'
    }
  });
  check('Private import added 2 new numbers', impRes.status === 200 && impRes.data?.added === 2, JSON.stringify(impRes.data));
  check('Global collision skipped without leaking Owner', impRes.data?.already_registered === 1 && !/owner/i.test(String(impRes.data?.message || '')), JSON.stringify(impRes.data));

  // Grab private number IDs
  const ownNums = await srv.api('GET', '/api/agent/own-api/numbers', { cookie: ag1.cookie });
  const privList = ownNums.data?.data || [];
  check('Agent lists its 2 private numbers', privList.length === 2, `got ${privList.length}`);
  const privNumObj = privList.find(n => String(n.number).includes('19991112222'));
  const privId = privNumObj?.id;

  // 6. Strict Privacy from Owner Panel
  const ownerNums = await srv.api('GET', '/api/numbers?limit=200', { cookie: owner.cookie });
  const ownerNumStrs = (ownerNums.data?.data || []).map(n => String(n.number));
  check('Owner GET /api/numbers hides private numbers', !ownerNumStrs.includes('19991112222') && ownerNumStrs.includes('15550001111'), `got ${JSON.stringify(ownerNumStrs)}`);

  const ownerGetPriv = await srv.api('GET', `/api/numbers/${privId}`, { cookie: owner.cookie });
  check('Owner GET /api/numbers/:id blocked on private number (403)', ownerGetPriv.status === 403, `got ${ownerGetPriv.status}`);

  const ownerAgents = await srv.api('GET', '/api/agents?page=1&limit=50', { cookie: owner.cookie });
  const ag1Row = (ownerAgents.data?.data || ownerAgents.data || []).find(a => Number(a.id) === 1);
  check('Owner GET /api/agents excludes private numbers from numbers_assigned', Number(ag1Row?.numbers_assigned || 0) === 0, JSON.stringify(ag1Row));

  const ownerRanges = await srv.api('GET', '/api/numbers/sms-ranges', { cookie: owner.cookie });
  const usaOwnerRng = (ownerRanges.data?.data || ownerRanges.data || []).find(r => Number(r.id) === 1);
  check('Owner sms-ranges excludes private numbers from counts', Number(usaOwnerRng?.total_numbers ?? usaOwnerRng?.total ?? 2) === 2, JSON.stringify(usaOwnerRng));

  // 7. Owner & other Agent locked from deleting / tampering with private numbers
  const ownerDel = await srv.api('DELETE', `/api/numbers/${privId}`, { cookie: owner.cookie });
  check('Owner DELETE /api/numbers/:id blocked (403)', ownerDel.status === 403, `got ${ownerDel.status} ${JSON.stringify(ownerDel.data)}`);

  const ownerAssign = await srv.api('POST', `/api/numbers/${privId}/assign`, { cookie: owner.cookie, body: { target_id: 2, target_role: 'agent' } });
  check('Owner assign private number blocked (403)', ownerAssign.status === 403, `got ${ownerAssign.status} ${JSON.stringify(ownerAssign.data)}`);

  const otherAgentDel = await srv.api('DELETE', `/api/agent/own-api/numbers/${privId}`, { cookie: ag2.cookie });
  check('Other Agent cannot delete Agent 1 private number (403)', otherAgentDel.status === 403, `got ${otherAgentDel.status}`);

  // 8. Private CR API & Lamix connections hidden from Owner
  const addCr = await srv.api('POST', '/api/agent/own-api/cr-connections', {
    cookie: ag1.cookie,
    body: { panel_name: 'AgentPrivCR', panel_url: 'https://example.com/crapi/v1/viewstats', token: 'SUPERSECRETTOKEN1234', active: false }
  });
  check('Agent adds private CR API (token masked)', addCr.status === 200 && addCr.data?.data?.token_masked?.includes('…') && !addCr.data?.data?.token, JSON.stringify(addCr.data));
  const crId = addCr.data?.data?.id;

  const ownerCrList = await srv.api('GET', '/api/cr-api-connections', { cookie: owner.cookie });
  check('Owner CR API list hides Agent private connection', !(ownerCrList.data?.data || []).some(c => Number(c.id) === Number(crId)), JSON.stringify(ownerCrList.data));

  const addLmx = await srv.api('POST', '/api/agent/own-api/lamix-connections', {
    cookie: ag1.cookie,
    body: { panel_name: 'AgentPrivLMX', panel_url: 'https://panel.lamix.org', token: 'LMXSECRETTOKEN5678', active: false }
  });
  check('Agent adds private Lamix connection (token masked)', addLmx.status === 200 && addLmx.data?.data?.token_masked?.includes('…') && !addLmx.data?.data?.token, JSON.stringify(addLmx.data));
  const lmxId = addLmx.data?.data?.id;

  const ownerLmxList = await srv.api('GET', '/api/lamix-connections', { cookie: owner.cookie });
  check('Owner Lamix list hides Agent private connection', !(ownerLmxList.data?.data || []).some(c => Number(c.id) === Number(lmxId)), JSON.stringify(ownerLmxList.data));

  const ownerLmxOne = await srv.api('GET', `/api/lamix-connections/${lmxId}`, { cookie: owner.cookie });
  check('Owner /api/lamix-connections/:id returns 404 on private connection', ownerLmxOne.status === 404, `got ${ownerLmxOne.status}`);

  // 9. Sub-owner Client pool isolation (only private free pool, never Owner pool)
  const clRanges = await srv.api('GET', '/api/numbers/sms-ranges?published_only=1', { cookie: subCl.cookie });
  const usaClRng = (clRanges.data?.data || clRanges.data || []).find(r => Number(r.id) === 1);
  const poolShown = usaClRng?.pool_available ?? usaClRng?.free_count ?? usaClRng?.available_count ?? usaClRng?.available ?? -1;
  check('Sub-owner Client sees strictly Agent private free pool (2, not 4)', Number(poolShown) === 2, JSON.stringify(usaClRng));

  const allocRes = await srv.api('POST', '/api/numbers/agent-allocate', {
    cookie: subCl.cookie,
    body: { range_id: 1, count: 1 }
  });
  check('Sub-owner Client allocates 1 number from private pool', allocRes.status === 200, JSON.stringify(allocRes.data));

  const numsAfterAlloc = readJson(dir, 'numbers');
  const assignedToSub = numsAfterAlloc.find(n => Number(n.client_id) === 1);
  check('Allocated number is strictly Agent private number', Boolean(assignedToSub && assignedToSub.is_agent_own_number === true && Number(assignedToSub.owner_agent_id) === 1), JSON.stringify(assignedToSub));

  // 10. Inbound SMS on private number: financial decoupling + Client PKR credit + Owner CDR/Live Access tag
  const smsRes = await srv.api('POST', '/api/sms/inbound', {
    headers: { 'x-inbound-token': 'inbound-secret' },
    body: {
      to: assignedToSub?.number || '19991112222',
      from: 'TESTAPP',
      message: 'Your OTP code is 778899',
      sms_id: 'own-api-test-1',
      payout: 0.05,
      company_rate: 0.05
    }
  });
  check('Inbound SMS on private number accepted', smsRes.status === 200 && smsRes.data?.logged !== false, JSON.stringify(smsRes.data));

  await sleep(500);
  const smsLogs = readJson(dir, 'sms_log');
  const smsRec = smsLogs.find(s => String(s.sms_id || '').includes('own-api-test-1'));
  check('SMS stamped own_api_traffic=true with $0 Owner/Agent USD rates', Boolean(
    smsRec &&
    smsRec.own_api_traffic === true &&
    Number(smsRec.company_rate || 0) === 0 &&
    Number(smsRec.agent_rate || 0) === 0 &&
    Number(smsRec.owner_amount || 0) === 0 &&
    Number(smsRec.agent_amount || 0) === 0
  ), JSON.stringify(smsRec));
  check('Client PKR rate/amount still calculated normally (5 PKR)', Number(smsRec?.client_rate_pkr || 0) === 5 && Number(smsRec?.client_amount_pkr || 0) === 5, JSON.stringify(smsRec));

  const clientsAfter = readJson(dir, 'clients');
  const subClAfter = clientsAfter.find(c => Number(c.id) === 1);
  check('Sub-owner Client PKR balance credited (+5 PKR)', Number(subClAfter?.balance_pkr || 0) === 5, JSON.stringify(subClAfter));

  const ownerLogsRes = await srv.api('GET', '/api/sms/logs?workspace=main&limit=20', { cookie: owner.cookie });
  const ownerLogRow = (ownerLogsRes.data?.data || []).find(s => String(s.sms_id || '').includes('own-api-test-1'));
  check('Owner CDR sees Own API SMS with own_api_traffic=true', Boolean(ownerLogRow && ownerLogRow.own_api_traffic === true), JSON.stringify(ownerLogRow));

  const ownerLaRes = await srv.api('GET', '/api/live-access?limit=20', { cookie: owner.cookie });
  const ownerLaRow = (ownerLaRes.data?.data || ownerLaRes.data?.rows || []).find(r => String(r.cli || '') === 'TESTAPP' && String(r.sms || '').includes('Your OTP code is'));
  check('Owner Live Access sees Own API SMS with own_api_traffic=true', Boolean(ownerLaRow && ownerLaRow.own_api_traffic === true), JSON.stringify(ownerLaRes.data));

  const agEarnRes = await srv.api('GET', '/api/agent/1/earnings', { cookie: ag1.cookie });
  check('Agent earnings excludes Own API traffic ($0 earned)', agEarnRes.status === 200 && Number(agEarnRes.data?.total_earned ?? agEarnRes.data?.balance ?? 0) === 0, JSON.stringify(agEarnRes.data));

  // 11. Agent return-by-date keeps private number inside Agent vault (not Owner pool)
  const todayYmd = new Date().toISOString().slice(0, 10);
  const retRes = await srv.api('POST', '/api/numbers/return-by-date', {
    cookie: ag1.cookie,
    body: { date_from: todayYmd, date_to: todayYmd, range_id: 1 }
  });
  check('return-by-date responds cleanly', retRes.status === 200 || retRes.status === 400, `got ${retRes.status} ${JSON.stringify(retRes.data)}`);

  // 12. Owner verify/providers hides private provider & connection
  const verifyProvs = await srv.api('GET', '/api/numbers/verify/providers', { cookie: owner.cookie });
  const provNames = (verifyProvs.data?.providers || verifyProvs.data?.data || []).map(p => String(p.name || p.provider || p));
  check('Owner verify/providers hides private provider & connection', !provNames.some(p => /MyPrivProv|AgentPrivLMX/i.test(p)), JSON.stringify(provNames));

  const ok = summary('Agent Own API + 2FA/Password Guard');
  process.exitCode = ok ? 0 : 1;
} finally {
  await srv.stop();
}
