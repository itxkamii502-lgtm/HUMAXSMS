import bcrypt from 'bcryptjs';
import { check, makeFixture, startServer, summary, readJson, fs } from './lib.js';

async function main() {
  const preHashedLegacy = bcrypt.hashSync('LegacyPass!99', 10);
  const dir = makeFixture({
    clients: [
      { id: 1, username: 'client_one', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', created: new Date().toISOString() },
      { id: 2, username: 'legacy_client', password: preHashedLegacy, role: 'Client', agent_id: 1, status: 'active', created: new Date().toISOString() },
      { id: 3, username: 'client_three', password: 'clientpass3', role: 'Client', agent_id: 2, status: 'active', created: new Date().toISOString() }
    ]
  });

  const srv = await startServer(dir, 3299);
  try {
    const owner = await srv.login('Kamran_Bhatti', 'ownerpass1');
    const ag1 = await srv.login('agent_one', 'agentpass1');
    const ag2 = await srv.login('agent_direct', 'agentpass2');
    check('Owner & Agents logged in', owner.ok && ag1.ok && ag2.ok);

    // 1. Existing startup-migrated plaintext client already has recoverable password
    const ag1Init = await srv.api('GET', '/api/clients?agent_id=1&limit=100', { cookie: ag1.cookie });
    const c1Row = (ag1Init.data?.data || []).find(x => x.username === 'client_one');
    const legacyBefore = (ag1Init.data?.data || []).find(x => x.username === 'legacy_client');
    check('Migrated plaintext client has decrypted client_password', c1Row && c1Row.client_password === 'clientpass1');
    check('Migrated client hides raw client_pass_enc and password hash', c1Row && !('client_pass_enc' in c1Row) && !('password' in c1Row));
    check('Pre-hashed legacy client initially has empty client_password until login/reset', legacyBefore && legacyBefore.client_password === '');

    // 2. Agent creates a brand new client
    const initialPass = 'StartPass#123';
    const created = await srv.api('POST', '/api/clients', {
      cookie: ag1.cookie,
      body: {
        username: 'fresh_client_99',
        password: initialPass,
        full_name: 'Fresh Client',
        email: 'fresh99@example.com',
        status: 'active',
        agent_id: 1
      }
    });
    check('Agent created client returns HTTP 200 and client_password', created.status === 200 && created.data?.client_password === initialPass);
    const newId = created.data?.id;

    // Verify on-disk persistence: password is bcrypt, client_pass_enc is AES-256-GCM (not plaintext)
    const diskClients = readJson(dir, 'clients');
    const diskNew = diskClients.find(x => x.id === newId);
    check('Disk password is bcrypt hash', diskNew && typeof diskNew.password === 'string' && diskNew.password.startsWith('$2'));
    check('Disk client_pass_enc is encrypted v1 envelope and not plaintext', diskNew && typeof diskNew.client_pass_enc === 'string' && diskNew.client_pass_enc.startsWith('v1:') && !diskNew.client_pass_enc.includes(initialPass));

    // 3. Client logs in and changes password via /api/user/password/change
    const freshLogin = await srv.login('fresh_client_99', initialPass);
    check('New client logs in with initial password', freshLogin.ok);

    const selfPass1 = 'ClientChanged#456';
    const ch1 = await srv.api('POST', '/api/user/password/change', {
      cookie: freshLogin.cookie,
      body: { current_password: initialPass, new_password: selfPass1 }
    });
    check('Client self-change password via /api/user/password/change succeeds', ch1.status === 200 && ch1.data?.success);

    const ag1AfterCh1 = await srv.api('GET', `/api/clients/${newId}`, { cookie: ag1.cookie });
    check('Agent immediately sees updated client_password after /api/user/password/change', ag1AfterCh1.status === 200 && ag1AfterCh1.data?.client_password === selfPass1);

    const oldFail = await srv.login('fresh_client_99', initialPass);
    const newOk1 = await srv.login('fresh_client_99', selfPass1);
    check('Old password rejected and new password accepted on login', !oldFail.ok && newOk1.ok);

    // 4. Client changes password via /api/account/change-password
    const selfPass2 = 'AccountPass!789';
    const ch2 = await srv.api('POST', '/api/account/change-password', {
      cookie: newOk1.cookie,
      body: { current_password: selfPass1, new_password: selfPass2 }
    });
    check('Client self-change password via /api/account/change-password succeeds', ch2.status === 200 && ch2.data?.success);

    const ag1ListAfterCh2 = await srv.api('GET', '/api/clients?agent_id=1&limit=100', { cookie: ag1.cookie });
    const listRowAfterCh2 = (ag1ListAfterCh2.data?.data || []).find(x => x.id === newId);
    check('Agent list shows updated client_password after /api/account/change-password', listRowAfterCh2 && listRowAfterCh2.client_password === selfPass2);

    // 5. Agent resets Client password via PATCH /api/clients/:id
    const agentResetPass = 'AgentReset$321';
    const patched = await srv.api('PATCH', `/api/clients/${newId}`, {
      cookie: ag1.cookie,
      body: { password: agentResetPass }
    });
    check('Agent PATCH password returns updated client_password', patched.status === 200 && patched.data?.client_password === agentResetPass);
    const loginAfterReset = await srv.login('fresh_client_99', agentResetPass);
    check('Client logs in with Agent-reset password', loginAfterReset.ok);

    // 6. Legacy pre-hashed client auto-syncs upon login
    const legLogin = await srv.login('legacy_client', 'LegacyPass!99');
    check('Legacy pre-hashed client logs in', legLogin.ok);
    const ag1AfterLeg = await srv.api('GET', '/api/clients/2', { cookie: ag1.cookie });
    check('Legacy client password synced for owning Agent after login', ag1AfterLeg.status === 200 && ag1AfterLeg.data?.client_password === 'LegacyPass!99');

    // 7. Strict access control & privacy checks
    const ownerClients = await srv.api('GET', '/api/clients', { cookie: owner.cookie });
    const ownerSingle = await srv.api('GET', `/api/clients/${newId}`, { cookie: owner.cookie });
    check('Owner cannot list or view /api/clients (403)', ownerClients.status === 403 && ownerSingle.status === 403);

    const ag2Single = await srv.api('GET', `/api/clients/${newId}`, { cookie: ag2.cookie });
    const ag2Spoof = await srv.api('GET', '/api/clients?agent_id=1', { cookie: ag2.cookie });
    const ag2Ids = new Set((ag2Spoof.data?.data || []).map(x => x.id));
    check('Other Agent cannot view or spoof agent_id for agent_one client', ag2Single.status === 403 && !ag2Ids.has(newId));

    const clientMe = await srv.api('GET', '/api/auth/me', { cookie: loginAfterReset.cookie });
    const clientSelf = await srv.api('GET', `/api/clients/${newId}`, { cookie: loginAfterReset.cookie });
    check('Client self endpoints never leak client_pass_enc or client_password',
      clientMe.status === 200 && !('client_pass_enc' in clientMe.data) && !('client_password' in clientMe.data) &&
      clientSelf.status === 200 && !('client_pass_enc' in clientSelf.data) && !('client_password' in clientSelf.data)
    );

    const forbidPatch = await srv.api('PATCH', `/api/clients/${newId}`, {
      cookie: ag1.cookie,
      body: { client_pass_enc: 'tampered' }
    });
    check('Direct PATCH of client_pass_enc is forbidden (403)', forbidPatch.status === 403);
  } finally {
    await srv.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }

  if (!summary('agent-client-password')) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
