import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { check, makeFixture, startServer, readJson, summary } from './lib.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  const nowIso = new Date().toISOString();
  const dir = makeFixture({
    sms_ranges: [
      {
        id: 1,
        range_name: 'UK Standard Weekly',
        name: 'UK Standard Weekly',
        country: 'United Kingdom',
        provider: 'DirectRoute',
        prefix: '447',
        company_cost: 0.015,
        cost: 0.015,
        payout: 0.025,
        currency: 'USD',
        payterm: 'Weekly',
        payterms: { Weekly: 0.025 },
        active_payterms: ['Weekly'],
        otp_limit: 5,
        inactivity_days: 7,
        active: true
      },
      {
        id: 2,
        range_name: 'USA Whitenoise Monthly',
        name: 'USA Whitenoise Monthly',
        country: 'USA',
        provider: 'Whitenoise',
        is_whitenoise: true,
        prefix: '1212',
        company_cost: 0.03,
        cost: 0.03,
        payout: 0.055,
        currency: 'USD',
        payterm: 'Monthly',
        payterms: { Monthly: 0.055 },
        active_payterms: ['Monthly'],
        otp_limit: 12,
        inactivity_days: 14,
        active: true
      }
    ],
    numbers: [
      {
        id: 101,
        number: '447000000101',
        range_id: 1,
        range_name: 'UK Standard Weekly',
        country: 'United Kingdom',
        provider: 'DirectRoute',
        prefix: '447',
        cost: 0.015,
        company_cost: 0.015,
        company_rate: 0.015,
        agent_rate: 0.025,
        payout: 0.025,
        custom_rate: 0.99,
        payterm: 'Weekly',
        payout_schedule: 'weekly7_3',
        agent_id: null,
        client_id: null,
        user: 'unallocated',
        status: 'active',
        created: nowIso
      },
      {
        id: 102,
        number: '447000000102',
        range_id: 1,
        range_name: 'UK Standard Weekly',
        country: 'United Kingdom',
        provider: 'DirectRoute',
        prefix: '447',
        cost: 0.015,
        agent_rate: 0.025,
        payout: 0.025,
        payterm: 'Weekly',
        agent_id: null,
        client_id: null,
        user: 'unallocated',
        status: 'active',
        created: nowIso
      },
      {
        id: 103,
        number: '447000000103',
        range_id: 1,
        range_name: 'UK Standard Weekly',
        country: 'United Kingdom',
        provider: 'DirectRoute',
        prefix: '447',
        agent_id: 1,
        agent_username: 'agent_one',
        client_id: null,
        user: '',
        status: 'assigned',
        created: nowIso
      },
      {
        id: 104,
        number: '447000000104',
        range_id: 1,
        range_name: 'UK Standard Weekly',
        country: 'United Kingdom',
        provider: 'DirectRoute',
        prefix: '447',
        agent_id: null,
        client_id: null,
        user: 'unallocated',
        status: 'blocked',
        created: nowIso
      }
    ]
  });

  const srv = await startServer(dir, 3529);
  try {
    const owner = await srv.login('Kamran_Bhatti', 'ownerpass1');
    const agent = await srv.login('agent_one', 'agentpass1');
    const client = await srv.login('client_one', 'clientpass1');
    check('Logins succeeded', owner.ok && agent.ok && client.ok);

    // 1. RBAC: Agent and Client blocked
    const agMove = await srv.api('POST', '/api/numbers/move-range', {
      cookie: agent.cookie,
      body: { number_ids: [101], target_range_id: 2, rate_pin: '1234' }
    });
    const clMove = await srv.api('POST', '/api/numbers/move-range', {
      cookie: client.cookie,
      body: { number_ids: [101], target_range_id: 2, rate_pin: '1234' }
    });
    check('Agent and Client receive 403 on POST /api/numbers/move-range', agMove.status === 403 && clMove.status === 403);

    // 2. Owner without PIN gets require_rate_pin_setup
    const noSetup = await srv.api('POST', '/api/numbers/move-range', {
      cookie: owner.cookie,
      body: { number_ids: [101], target_range_id: 2 }
    });
    check('Owner without Security PIN gets 403 require_rate_pin_setup', noSetup.status === 403 && noSetup.data?.require_rate_pin_setup === true);

    // 3. Owner creates PIN
    const pinCreate = await srv.api('POST', '/api/user/rate-pin/create', {
      cookie: owner.cookie,
      body: { pin: '5544', confirm_pin: '5544' }
    });
    check('Owner creates Security PIN cleanly', pinCreate.status === 200 && pinCreate.data?.has_rate_pin === true);

    // 4. Empty or wrong PIN rejected
    const missingPin = await srv.api('POST', '/api/numbers/move-range', {
      cookie: owner.cookie,
      body: { number_ids: [101], target_range_id: 2 }
    });
    const wrongPin = await srv.api('POST', '/api/numbers/move-range', {
      cookie: owner.cookie,
      body: { number_ids: [101], target_range_id: 2, rate_pin: '9999' }
    });
    check('Missing & wrong Security PIN return 403 require_rate_pin',
      missingPin.status === 403 && missingPin.data?.require_rate_pin === true &&
      wrongPin.status === 403 && wrongPin.data?.require_rate_pin === true
    );

    // 5. Attempting to move only assigned/blocked numbers fails cleanly
    const assignedOnly = await srv.api('POST', '/api/numbers/move-range', {
      cookie: owner.cookie,
      body: { number_ids: [103, 104], target_range_id: 2, rate_pin: '5544' }
    });
    check('Moving assigned or blocked numbers is rejected (400)', assignedOnly.status === 400);

    // 6. Move mixed selection (Free Pool 101, 102 + assigned 103 + blocked 104) to Whitenoise Monthly Range #2
    const moveToWn = await srv.api('POST', '/api/numbers/move-range', {
      cookie: owner.cookie,
      body: { number_ids: [101, 102, 103, 104], target_range_id: 2, rate_pin: '5544' }
    });
    check('Moving Free Pool numbers to Whitenoise Monthly range succeeds and skips non-free',
      moveToWn.status === 200 &&
      moveToWn.data?.success === true &&
      moveToWn.data?.moved === 2 &&
      moveToWn.data?.skipped_assigned === 1 &&
      moveToWn.data?.skipped_blocked === 1
    );

    const numsAfterWn = readJson(dir, 'numbers');
    const n101 = numsAfterWn.find(n => n.id === 101);
    const n103 = numsAfterWn.find(n => n.id === 103);
    const n104 = numsAfterWn.find(n => n.id === 104);
    check('Moved Free Pool number inherits target range rate, cost, schedule, provider, prefix & clears stale override',
      n101 &&
      Number(n101.range_id) === 2 &&
      n101.range_name === 'USA Whitenoise Monthly' &&
      n101.provider === 'Whitenoise' &&
      n101.country === 'USA' &&
      n101.prefix === '1212' &&
      n101.cost === 0.03 &&
      n101.company_cost === 0.03 &&
      n101.company_rate === 0.03 &&
      n101.agent_rate === 0.055 &&
      n101.payout === 0.055 &&
      n101.payterm === 'Monthly' &&
      n101.payout_schedule === 'monthly30_5' &&
      n101.cycle_days === 30 &&
      n101.hold_days === 5 &&
      n101.is_whitenoise === true &&
      n101.otp_limit === 12 &&
      n101.custom_rate === undefined
    );
    check('Assigned & Blocked numbers remain completely unchanged',
      Number(n103?.range_id) === 1 && n103?.agent_id === 1 &&
      Number(n104?.range_id) === 1 && n104?.status === 'blocked'
    );

    // 7. Same-range move returns 400
    const sameRangeMove = await srv.api('POST', '/api/numbers/move-range', {
      cookie: owner.cookie,
      body: { number_ids: [101], target_range_id: 2, rate_pin: '5544' }
    });
    check('Moving Free Pool number already in target range returns 400', sameRangeMove.status === 400);

    // 8. Move #101 back from Whitenoise Monthly to Weekly Range #1 -> clears is_whitenoise & restores Weekly rates
    const moveBackWeekly = await srv.api('POST', '/api/numbers/move-range', {
      cookie: owner.cookie,
      body: { number_ids: [101], target_range_id: 1, rate_pin: '5544' }
    });
    const numsAfterWk = readJson(dir, 'numbers');
    const n101Wk = numsAfterWk.find(n => n.id === 101);
    check('Moving back from Whitenoise to Standard Weekly removes is_whitenoise and restores Weekly rates',
      moveBackWeekly.status === 200 &&
      n101Wk &&
      Number(n101Wk.range_id) === 1 &&
      n101Wk.range_name === 'UK Standard Weekly' &&
      n101Wk.provider === 'DirectRoute' &&
      n101Wk.prefix === '447' &&
      n101Wk.cost === 0.015 &&
      n101Wk.agent_rate === 0.025 &&
      n101Wk.payout === 0.025 &&
      n101Wk.payterm === 'Weekly' &&
      n101Wk.payout_schedule === 'weekly7_3' &&
      n101Wk.is_whitenoise === undefined
    );

    // 9. Brute-force PIN lockout check (5 wrong attempts triggers 429)
    let locked429 = false;
    for (let i = 0; i < 6; i++) {
      const r = await srv.api('POST', '/api/numbers/move-range', {
        cookie: owner.cookie,
        body: { number_ids: [102], target_range_id: 1, rate_pin: '0000' }
      });
      if (r.status === 429) {
        locked429 = true;
        break;
      }
    }
    check('Brute-force invalid Security PIN triggers 429 lockout', locked429);

    // 10. UI wiring check in owner-engine.js
    const ownerJs = fs.readFileSync(path.join(ROOT, 'humex-sms/static/js/owner-engine.js'), 'utf8');
    check('owner-engine.js wires Move button, Enter handler, range preview, and /api/numbers/move-range',
      ownerJs.includes('onclick="zyOwnerMoveRangeSelected()"') &&
      ownerJs.includes('zyOwnerMoveRangeOne(') &&
      ownerJs.includes('zyHandleMoveRangeEnter()') &&
      ownerJs.includes('zyUpdateMoveRangePreview()') &&
      ownerJs.includes('/api/numbers/move-range')
    );
  } finally {
    await srv.stop();
  }

  summary('owner-move-range');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
