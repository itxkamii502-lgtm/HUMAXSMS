import { check, makeFixture, startServer, summary, fs } from './lib.js';
import path from 'path';

async function main() {
  const dir = makeFixture();
  const port = 3099;
  const srv = await startServer(dir, port);

  try {
    const owner = await srv.login('Kamran_Bhatti', 'ownerpass1');
    const agent1 = await srv.login('agent_one', 'agentpass1');
    const c1 = await srv.login('client_one', 'clientpass1');
    check('All logins succeeded', owner.ok && agent1.ok && c1.ok);

    // 1. RBAC: Agent & Client cannot access /api/numbers/verify*
    const agAudit = await srv.api('GET', '/api/numbers/verify/audit', { cookie: agent1.cookie });
    const clAudit = await srv.api('GET', '/api/numbers/verify/audit', { cookie: c1.cookie });
    const agPost = await srv.api('POST', '/api/numbers/verify', {
      cookie: agent1.cookie,
      body: { scope: 'all', numbers_text: '233551234567' }
    });
    check('Agent & Client receive 403 on verify endpoints',
      agAudit.status === 403 && clAudit.status === 403 && agPost.status === 403
    );

    // 2. Duplicate Range Name Prevention (POST, PATCH, import-to-range)
    const rA = await srv.api('POST', '/api/numbers/sms-ranges', {
      cookie: owner.cookie,
      body: {
        range_name: 'Ghana Test Verify',
        country: 'Ghana',
        provider: 'Direct',
        prefix: '23355',
        cost: 0.02,
        payout: 0.012,
        payterms: { Weekly: 0.012 }
      }
    });
    check('Owner creates Range A successfully', rA.status === 200 && Boolean(rA.data?.id));

    const rDupPost = await srv.api('POST', '/api/numbers/sms-ranges', {
      cookie: owner.cookie,
      body: {
        range_name: '  ghana   test  verify ',
        country: 'Ghana',
        provider: 'Direct',
        prefix: '23355',
        cost: 0.02,
        payout: 0.012,
        payterms: { Weekly: 0.012 }
      }
    });
    check('Duplicate range name (case/whitespace normalized) blocked with 409 on POST',
      rDupPost.status === 409 && Number(rDupPost.data?.duplicate_range_id) === Number(rA.data.id)
    );

    const rB = await srv.api('POST', '/api/numbers/sms-ranges', {
      cookie: owner.cookie,
      body: {
        range_name: 'Kenya Test Route',
        country: 'Kenya',
        provider: 'Direct',
        prefix: '25470',
        cost: 0.02,
        payout: 0.012,
        payterms: { Weekly: 0.012 }
      }
    });
    check('Owner creates Range B successfully', rB.status === 200 && Boolean(rB.data?.id));

    const rDupPatch = await srv.api('PATCH', `/api/numbers/sms-ranges/${rB.data.id}`, {
      cookie: owner.cookie,
      body: { range_name: 'GHANA TEST VERIFY' }
    });
    check('Renaming Range B to Range A name blocked with 409 on PATCH', rDupPatch.status === 409);

    const rImpDupName = await srv.api('POST', '/api/numbers/import-to-range', {
      cookie: owner.cookie,
      body: {
        new_range: { name: 'Ghana Test Verify', country: 'Ghana', payout: 0.012 },
        numbers: '233559990001'
      }
    });
    check('import-to-range with duplicate new_range name returns 409', rImpDupName.status === 409);

    // 3. Import 10,000 numbers into Range A + 100 into Range B
    const rangeANums = [];
    for (let i = 0; i < 10000; i++) {
      rangeANums.push(`2335500${String(10000 + i)}`);
    }
    const rangeBNums = [];
    for (let i = 0; i < 100; i++) {
      rangeBNums.push(`2547000${String(10000 + i)}`);
    }

    const impA = await srv.api('POST', '/api/numbers/import-to-range', {
      cookie: owner.cookie,
      body: { range_id: rA.data.id, numbers: rangeANums.join('\n') }
    });
    const impB = await srv.api('POST', '/api/numbers/import-to-range', {
      cookie: owner.cookie,
      body: { range_id: rB.data.id, numbers: rangeBNums.join('\n') }
    });
    check('Imported 10,000 numbers to Range A and 100 to Range B',
      impA.status === 200 && impA.data?.imported === 10000 &&
      impB.status === 200 && impB.data?.imported === 100
    );

    // Cross-range duplicate check: try adding 5 numbers from Range A into Range B
    const crossDupImp = await srv.api('POST', '/api/numbers/import-to-range', {
      cookie: owner.cookie,
      body: { range_id: rB.data.id, numbers: rangeANums.slice(0, 5).join('\n') }
    });
    const crossDupSingle = await srv.api('POST', '/api/numbers', {
      cookie: owner.cookie,
      body: { number: `+${rangeANums[0]}`, range_id: rB.data.id, range_name: rB.data.range_name }
    });
    check('Cross-range duplicate number import blocked cleanly across endpoints',
      crossDupImp.status === 200 && crossDupImp.data?.imported === 0 && crossDupImp.data?.skipped_duplicates === 5 &&
      crossDupSingle.status === 409
    );

    // Allocate some Range A numbers to Agent and Client (including some that will be "removed by provider")
    const numbersRaw = JSON.parse(fs.readFileSync(path.join(dir, 'numbers.json'), 'utf8'));
    // Mark first 200 of Range A as Agent pool (indices 0..199) and next 200 as Client assigned (indices 200..399)
    // Provider keeps indices 4500..9999 (5,500 active) and removes 0..4499 (4,500 missing)!
    let markedAg = 0;
    let markedCl = 0;
    for (const n of numbersRaw) {
      if (Number(n.range_id) !== Number(rA.data.id)) continue;
      if (n.number === rangeANums[markedAg] && markedAg < 200) {
        n.agent_id = 1;
        n.agent_username = 'agent_one';
        n.status = 'assigned';
        markedAg++;
      } else if (markedAg >= 200 && markedCl < 200) {
        n.agent_id = 1;
        n.agent_username = 'agent_one';
        n.client_id = 1;
        n.client_username = 'client_one';
        n.status = 'assigned';
        markedCl++;
      }
    }
    fs.writeFileSync(path.join(dir, 'numbers.json'), JSON.stringify(numbersRaw, null, 2));

    // 4. Verify 5,500 active + 50 from Range B + 25 brand-new against Range A
    const providerActivePayload = [
      ...rangeANums.slice(4500),       // 5,500 matched in Range A
      ...rangeBNums.slice(0, 50),      // 50 already in Range B (other_range_dup)
      ...Array.from({ length: 25 }, (_, i) => `2335599${String(10000 + i)}`), // 25 new_unadded
      rangeANums[4500] // 1 duplicate in pasted batch
    ].join('\n');

    const verifyRes = await srv.api('POST', '/api/numbers/verify', {
      cookie: owner.cookie,
      body: { scope: 'range', range_id: rA.data.id, numbers_text: providerActivePayload }
    });
    const sum = verifyRes.data?.summary || {};
    const vId = verifyRes.data?.verify_id;
    check('10,000-number Verification computes exact Matched (5500), Missing (4500), Other Range Dup (50), and New (25)',
      verifyRes.status === 200 &&
      Boolean(vId) &&
      sum.scope_total === 10000 &&
      sum.matched_count === 5500 &&
      sum.missing_active_count === 4500 &&
      sum.missing_agent_count === 200 &&
      sum.missing_client_count === 200 &&
      sum.missing_master_count === 4100 &&
      sum.other_range_dup_count === 50 &&
      sum.new_unadded_count === 25 &&
      sum.input_batch_duplicates === 1
    );

    // Verify Owner privacy in verify items & pagination
    const page2Missing = await srv.api('GET', `/api/numbers/verify/${vId}/items?category=missing_active&page=2&limit=50`, {
      cookie: owner.cookie
    });
    const leakedClient = JSON.stringify(page2Missing.data || {}).includes('client_one');
    check('Verify pagination returns page 2 cleanly with zero private client identity leak to Owner',
      page2Missing.status === 200 &&
      page2Missing.data?.items?.length === 50 &&
      page2Missing.data?.total === 4500 &&
      page2Missing.data?.total_pages === 90 &&
      !leakedClient
    );

    // 5. Bulk Block ALL 4,500 missing numbers
    const blockAllRes = await srv.api('POST', `/api/numbers/verify/${vId}/block-missing`, {
      cookie: owner.cookie,
      body: { block_all: true, reason: 'Removed by Provider (Verify Sync)' }
    });
    check('Bulk Block All blocks all 4,500 missing numbers and updates verification summary',
      blockAllRes.status === 200 &&
      blockAllRes.data?.blocked === 4500 &&
      blockAllRes.data?.summary?.missing_active_count === 0 &&
      blockAllRes.data?.summary?.missing_blocked_count === 4500
    );

    // Confirm Range counts reflect 5,500 active / 4,500 blocked
    const rangesAfterBlock = await srv.api('GET', '/api/numbers/sms-ranges', { cookie: owner.cookie });
    const rAAfter = (rangesAfterBlock.data || []).find(r => Number(r.id) === Number(rA.data.id));
    check('SMS Ranges reports exact 5,500 active_count and 4,500 blocked_count after bulk block',
      rAAfter &&
      Number(rAAfter.active_count) === 5500 &&
      Number(rAAfter.blocked_count) === 4500 &&
      Number(rAAfter.total_count) === 10000
    );

    // 6. Add 25 truly new numbers from Verify run directly into Range A
    const addNewRes = await srv.api('POST', `/api/numbers/verify/${vId}/add-new`, {
      cookie: owner.cookie,
      body: { range_id: rA.data.id }
    });
    check('Verify Add New inserts all 25 brand-new numbers into Range A cleanly',
      addNewRes.status === 200 &&
      addNewRes.data?.inserted === 25 &&
      addNewRes.data?.summary?.new_unadded_count === 0 &&
      addNewRes.data?.summary?.matched_count === 5525
    );

    // 7. System Audit detects any legacy duplicate range names if forced in DB & supports All-Ranges verify
    const allVerify = await srv.api('POST', '/api/numbers/verify', {
      cookie: owner.cookie,
      body: { scope: 'all', numbers_text: rangeBNums.join('\n') }
    });
    check('All-Ranges System-Wide verification matches Range B active numbers cleanly',
      allVerify.status === 200 && allVerify.data?.summary?.matched_count === 100
    );

    const rangesDb = JSON.parse(fs.readFileSync(path.join(dir, 'sms_ranges.json'), 'utf8'));
    rangesDb.push({
      id: 999,
      range_name: 'Legacy Dup Route',
      name: 'Legacy Dup Route',
      country: 'UK',
      prefix: '4477',
      provider: 'Direct',
      active: true
    }, {
      id: 1000,
      range_name: 'legacy dup route',
      name: 'legacy dup route',
      country: 'UK',
      prefix: '4478',
      provider: 'Direct',
      active: true
    });
    fs.writeFileSync(path.join(dir, 'sms_ranges.json'), JSON.stringify(rangesDb, null, 2));
    const auditLegacy = await srv.api('GET', '/api/numbers/verify/audit', { cookie: owner.cookie });
    check('Audit detects legacy duplicate range names cleanly',
      auditLegacy.status === 200 &&
      auditLegacy.data?.duplicate_ranges_count === 1 &&
      auditLegacy.data?.duplicate_ranges?.[0]?.count === 2
    );
  } finally {
    await srv.stop();
  }
}

main()
  .then(() => {
    summary();
    process.exit(0);
  })
  .catch(err => {
    console.error('Fatal test error:', err);
    process.exit(1);
  });
