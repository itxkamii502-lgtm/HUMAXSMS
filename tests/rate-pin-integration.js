import { check, makeFixture, startServer, summary, fs } from './lib.js';

async function main() {
  const dir = makeFixture({ agent_client_rates: [] });
  const srv = await startServer(dir, 3099);

  try {
    const owner = await srv.login('Kamran_Bhatti', 'ownerpass1');
    const agent1 = await srv.login('agent_one', 'agentpass1');
    const c1 = await srv.login('client_one', 'clientpass1');
    check('All logins succeeded', owner.ok && agent1.ok && c1.ok);

    // 1. Client RBAC: blocked from all /api/user/rate-pin/* endpoints
    const clCreate = await srv.api('POST', '/api/user/rate-pin/create', {
      cookie: c1.cookie,
      body: { pin: '1234', confirm_pin: '1234' }
    });
    const clChange = await srv.api('POST', '/api/user/rate-pin/change', {
      cookie: c1.cookie,
      body: { current_pin: '1234', new_pin: '5678', confirm_pin: '5678' }
    });
    const clForgot = await srv.api('POST', '/api/user/rate-pin/forgot', {
      cookie: c1.cookie,
      body: { password: 'clientpass1', new_pin: '5678', confirm_pin: '5678' }
    });
    check('Client receives 403 on /api/user/rate-pin/* endpoints',
      clCreate.status === 403 && clChange.status === 403 && clForgot.status === 403
    );

    // 2. First-time Agent rate setup works without PIN
    const firstSet = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: agent1.cookie,
      body: {
        range_id: 1,
        client_rate_pkr: 1.5,
        batch_size: 10,
        daily_request_limit: 5,
        max_hold_limit: 50,
        published: true
      }
    });
    check('First-time range rate set allowed without PIN', firstSet.status === 200 && firstSet.data?.success === true);

    // 3. Modifying already-set rate when Agent has NO PIN returns 403 require_rate_pin_setup
    const editWithoutSetup = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: agent1.cookie,
      body: {
        range_id: 1,
        client_rate_pkr: 1.8,
        batch_size: 10,
        daily_request_limit: 5,
        max_hold_limit: 50,
        published: true
      }
    });
    check('Editing already-set rate before creating PIN returns 403 require_rate_pin_setup',
      editWithoutSetup.status === 403 && editWithoutSetup.data?.require_rate_pin_setup === true
    );

    // 4. Create personal Rate PIN validation & success
    const shortPin = await srv.api('POST', '/api/user/rate-pin/create', {
      cookie: agent1.cookie,
      body: { pin: '12', confirm_pin: '12' }
    });
    check('Short PIN (<4 chars) rejected with 400', shortPin.status === 400);

    const createPin = await srv.api('POST', '/api/user/rate-pin/create', {
      cookie: agent1.cookie,
      body: { pin: '4321', confirm_pin: '4321' }
    });
    check('Agent creates personal Security PIN (200)', createPin.status === 200 && createPin.data?.has_rate_pin === true);

    const dupCreate = await srv.api('POST', '/api/user/rate-pin/create', {
      cookie: agent1.cookie,
      body: { pin: '9999', confirm_pin: '9999' }
    });
    check('Duplicate create rejected with 409', dupCreate.status === 409);

    const agProfile = await srv.api('GET', '/api/user/profile', { cookie: agent1.cookie });
    check('/api/user/profile exposes has_rate_pin=true without leaking rate_pin_hash',
      agProfile.status === 200 &&
      agProfile.data?.user?.has_rate_pin === true &&
      !JSON.stringify(agProfile.data).includes('rate_pin_hash')
    );

    // 5. Modifying already-set rate requires valid PIN
    const editNoPin = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: agent1.cookie,
      body: { range_id: 1, client_rate_pkr: 1.8, batch_size: 10, daily_request_limit: 5, max_hold_limit: 50 }
    });
    check('Editing existing rate without PIN returns 403 require_rate_pin',
      editNoPin.status === 403 && editNoPin.data?.require_rate_pin === true
    );

    const editWrongPin = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: agent1.cookie,
      body: { range_id: 1, client_rate_pkr: 1.8, batch_size: 10, daily_request_limit: 5, max_hold_limit: 50, rate_pin: '0000' }
    });
    check('Editing existing rate with wrong PIN returns 403 require_rate_pin',
      editWrongPin.status === 403 && editWrongPin.data?.require_rate_pin === true
    );

    const editGoodPin = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: agent1.cookie,
      body: { range_id: 1, client_rate_pkr: 1.8, batch_size: 10, daily_request_limit: 5, max_hold_limit: 50, rate_pin: '4321' }
    });
    check('Editing existing rate with valid PIN succeeds (200)',
      editGoodPin.status === 200 && Number(editGoodPin.data?.item?.client_rate_pkr) === 1.8
    );

    // 6. Change PIN flow (current_pin -> new_pin)
    const chgWrong = await srv.api('POST', '/api/user/rate-pin/change', {
      cookie: agent1.cookie,
      body: { current_pin: '9999', new_pin: '8765', confirm_pin: '8765' }
    });
    check('Change PIN rejects wrong current_pin (403)', chgWrong.status === 403);

    const chgOk = await srv.api('POST', '/api/user/rate-pin/change', {
      cookie: agent1.cookie,
      body: { current_pin: '4321', new_pin: '8765', confirm_pin: '8765' }
    });
    check('Change PIN succeeds with valid current_pin', chgOk.status === 200 && chgOk.data?.has_rate_pin === true);

    const editOldPin = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: agent1.cookie,
      body: { range_id: 1, client_rate_pkr: 1.9, batch_size: 10, daily_request_limit: 5, max_hold_limit: 50, rate_pin: '4321' }
    });
    const editNewPin = await srv.api('PUT', '/api/agent/client-rates', {
      cookie: agent1.cookie,
      body: { range_id: 1, client_rate_pkr: 1.9, batch_size: 10, daily_request_limit: 5, max_hold_limit: 50, rate_pin: '8765' }
    });
    check('Old PIN rejected and changed PIN works on rate update',
      editOldPin.status === 403 && editNewPin.status === 200
    );

    // 7. Forgot PIN flow (verify account login password -> set new PIN)
    const forgotWrongPwd = await srv.api('POST', '/api/user/rate-pin/forgot', {
      cookie: agent1.cookie,
      body: { password: 'wrongpassword', new_pin: '2468', confirm_pin: '2468' }
    });
    check('Forgot PIN rejects wrong login password (403)', forgotWrongPwd.status === 403);

    const forgotOk = await srv.api('POST', '/api/user/rate-pin/forgot', {
      cookie: agent1.cookie,
      body: { password: 'agentpass1', new_pin: '2468', confirm_pin: '2468' }
    });
    check('Forgot PIN resets PIN when valid login password is provided (200)',
      forgotOk.status === 200 && forgotOk.data?.has_rate_pin === true
    );

    // 8. Delete (Unpublish) existing rate also requires the new PIN
    const delNoPin = await srv.api('DELETE', '/api/agent/client-rates/1', { cookie: agent1.cookie });
    const delWithResetPin = await srv.api('DELETE', '/api/agent/client-rates/1', {
      cookie: agent1.cookie,
      headers: { 'X-Rate-Pin': '2468' }
    });
    check('DELETE /api/agent/client-rates/:rangeId requires PIN and accepts reset PIN via header',
      delNoPin.status === 403 && delNoPin.data?.require_rate_pin === true && delWithResetPin.status === 200
    );

    // 9. Owner personal Rate PIN protects PATCH /api/numbers/sms-ranges/:id
    const ownerCreatePin = await srv.api('POST', '/api/user/rate-pin/create', {
      cookie: owner.cookie,
      body: { pin: '7788', confirm_pin: '7788' }
    });
    check('Owner creates personal Security PIN (200)', ownerCreatePin.status === 200);

    const ownerPatchNoPin = await srv.api('PATCH', '/api/numbers/sms-ranges/1', {
      cookie: owner.cookie,
      body: { cost: 0.03, payout: 0.015 }
    });
    const ownerPatchWrongPin = await srv.api('PATCH', '/api/numbers/sms-ranges/1', {
      cookie: owner.cookie,
      body: { cost: 0.03, payout: 0.015, rate_pin: '1111' }
    });
    const ownerPatchOk = await srv.api('PATCH', '/api/numbers/sms-ranges/1', {
      cookie: owner.cookie,
      body: { cost: 0.03, payout: 0.015, rate_pin: '7788' }
    });
    check('Owner PATCH /api/numbers/sms-ranges/:id requires Owner PIN once created',
      ownerPatchNoPin.status === 403 &&
      ownerPatchNoPin.data?.require_rate_pin === true &&
      ownerPatchWrongPin.status === 403 &&
      ownerPatchOk.status === 200
    );
  } finally {
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }

  const ok = summary('Rate Security PIN Integration:');
  process.exit(ok ? 0 : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
