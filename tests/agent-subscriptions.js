// Isolated E2E test for Agent One-Time Subscription Cards & Payout Auto-Deduction
import { makeFixture, startServer, check, summary, readJson, fs, path } from './lib.js';

const nowIso = new Date().toISOString();
const lastWeekStart = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);
const lastWeekEnd = new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10);

const dir = makeFixture({
  clients: [
    { id: 1, username: 'client_one', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 50, balance_pkr: 14000, created: nowIso },
    { id: 2, username: 'client_two', password: 'clientpass2', role: 'Client', agent_id: 1, status: 'active', balance: 20, balance_pkr: 5600, created: nowIso },
    { id: 3, username: 'client_three', password: 'clientpass3', role: 'Client', agent_id: 2, status: 'active', balance: 20, balance_pkr: 5600, created: nowIso }
  ],
  payout_requests: [
    {
      id: 101,
      user_id: 1,
      client_id: 1,
      agent_id: 1,
      username: 'client_one',
      user: 'client_one',
      role: 'Client',
      recipient_role: 'client',
      payout_type: 'weekly',
      payterm: 'Weekly',
      currency: 'PKR',
      amount: 4000,
      amount_pkr: 4000,
      amount_usd: 14.285714,
      fx_usd_to_pkr: 280,
      method: 'JazzCash',
      wallet: '03001234567',
      status: 'pending',
      timestamp: nowIso,
      created: nowIso
    },
    {
      id: 102,
      user_id: 1,
      client_id: 1,
      agent_id: 1,
      username: 'client_one',
      user: 'client_one',
      role: 'Client',
      recipient_role: 'client',
      payout_type: 'weekly',
      payterm: 'Weekly',
      currency: 'PKR',
      amount: 3000,
      amount_pkr: 3000,
      amount_usd: 10.714286,
      fx_usd_to_pkr: 280,
      method: 'JazzCash',
      wallet: '03001234567',
      status: 'pending',
      timestamp: nowIso,
      created: nowIso
    },
    {
      id: 103,
      user_id: 1,
      client_id: 1,
      agent_id: 1,
      username: 'client_one',
      user: 'client_one',
      role: 'Client',
      recipient_role: 'client',
      payout_type: 'weekly',
      payterm: 'Weekly',
      currency: 'PKR',
      amount: 2000,
      amount_pkr: 2000,
      amount_usd: 7.142857,
      fx_usd_to_pkr: 280,
      method: 'Easypaisa',
      wallet: '03001234567',
      tracked_week_start: lastWeekStart,
      tracked_week_end: lastWeekEnd,
      status: 'pending',
      timestamp: nowIso,
      created: nowIso
    }
  ],
  agent_subscription_cards: [],
  client_subscriptions: []
});

const srv = await startServer(dir, 3911);

try {
  // 1. Auth & role guards
  const unauth = await srv.api('GET', '/api/agent/subscriptions/cards');
  check('Unauth blocked from subscription cards', unauth.status === 401, `got ${unauth.status}`);

  const ownerAuth = await srv.login('HUMAX#SMS', 'ownerpass1');
  const clientAuth = await srv.login('client_one', 'clientpass1');
  const ag1 = await srv.login('agent_one', 'agentpass1');
  const ag2 = await srv.login('agent_direct', 'agentpass2');

  check('Owner login ok', ownerAuth.ok);
  check('Client login ok', clientAuth.ok);
  check('Agent 1 login ok', ag1.ok);
  check('Agent 2 login ok', ag2.ok);

  const ownerDenied = await srv.api('GET', '/api/agent/subscriptions/cards', { cookie: ownerAuth.cookie });
  check('Owner denied from agent-only subscription cards', ownerDenied.status === 403, `got ${ownerDenied.status}`);
  const clientDenied = await srv.api('GET', '/api/agent/subscriptions/cards', { cookie: clientAuth.cookie });
  check('Client denied from agent-only subscription cards', clientDenied.status === 403, `got ${clientDenied.status}`);

  // 2. Create cards with different durations (10 days, 1 month, 6 months, 1 year)
  const c10d = await srv.api('POST', '/api/agent/subscriptions/cards', {
    cookie: ag1.cookie,
    body: { title: '10 Days Access', amount_pkr: 500, duration_value: 10, duration_unit: 'days', description: 'Short pass' }
  });
  const c1m = await srv.api('POST', '/api/agent/subscriptions/cards', {
    cookie: ag1.cookie,
    body: { title: 'Monthly VIP', amount_pkr: 1500, duration_value: 1, duration_unit: 'months' }
  });
  const c6m = await srv.api('POST', '/api/agent/subscriptions/cards', {
    cookie: ag1.cookie,
    body: { title: 'Half Year Plan', amount_pkr: 3000, duration_value: 6, duration_unit: 'months' }
  });
  const c1y = await srv.api('POST', '/api/agent/subscriptions/cards', {
    cookie: ag1.cookie,
    body: { title: 'Yearly VIP', amount_pkr: 5000, duration_value: 1, duration_unit: 'years' }
  });
  check('Created 10-day card', c10d.status === 201 && c10d.data?.card?.duration_label === '10 Days', JSON.stringify(c10d.data));
  check('Created 1-month card', c1m.status === 201 && c1m.data?.card?.duration_label === '1 Month');
  check('Created 6-month card', c6m.status === 201 && c6m.data?.card?.duration_label === '6 Months');
  check('Created 1-year card', c1y.status === 201 && c1y.data?.card?.duration_label === '1 Year');

  const id10d = c10d.data.card.id;
  const id1m = c1m.data.card.id;
  const id6m = c6m.data.card.id;
  const id1y = c1y.data.card.id;

  // Cross-agent isolation
  const crossAvail = await srv.api('GET', '/api/agent/subscriptions/available?client_id=1', { cookie: ag2.cookie });
  check('Agent 2 blocked from checking Agent 1 client available cards', crossAvail.status === 403, `got ${crossAvail.status}`);
  const crossEdit = await srv.api('PUT', `/api/agent/subscriptions/cards/${id10d}`, {
    cookie: ag2.cookie,
    body: { title: 'Hacked' }
  });
  check('Agent 2 blocked from editing Agent 1 card', crossEdit.status === 404, `got ${crossEdit.status}`);

  // Validation: available shows all 4 cards for unpaid client_one
  const availBefore = await srv.api('GET', '/api/agent/subscriptions/available?client_id=1', { cookie: ag1.cookie });
  check('All 4 cards available before payment', availBefore.status === 200 && availBefore.data?.available?.length === 4, JSON.stringify(availBefore.data));

  // Exceeds payout validation (5000 > 4000)
  const tooMuch = await srv.api('PATCH', '/api/payout-requests/101', {
    cookie: ag1.cookie,
    body: { status: 'paid', subscription_card_ids: [id1y] }
  });
  check('Rejects deduction exceeding payout amount', tooMuch.status === 400, `got ${tooMuch.status} ${JSON.stringify(tooMuch.data)}`);

  // Spoof attempt without selecting card should NOT change paid_amount_pkr
  // Instead test deducting 10d (500) + 1m (1500) = 2000 from 4000 while spoofing paid_amount_pkr=1
  const pay1 = await srv.api('PATCH', '/api/payout-requests/101', {
    cookie: ag1.cookie,
    body: {
      status: 'paid',
      txid: 'TRX-SUB-01',
      subscription_card_ids: [id10d, id1m],
      paid_amount_pkr: 1,
      subscription_deduction_total_pkr: 3999
    }
  });
  check('Payout #101 paid with server-computed deductions', pay1.status === 200 && pay1.data?.gross_amount_pkr === 4000 && pay1.data?.subscription_deduction_total_pkr === 2000 && pay1.data?.paid_amount_pkr === 2000, JSON.stringify(pay1.data));

  const clientsAfter1 = readJson(dir, 'clients');
  const cl1After = clientsAfter1.find(c => c.id === 1);
  check('Client balance deducted by full gross Rs. 4000 (14000 -> 10000)', cl1After.balance_pkr === 10000, `got ${cl1After.balance_pkr}`);

  // Receipt contains deduction breakdown
  const rcpt1 = await srv.api('GET', '/api/payout-requests/101/receipt', { cookie: clientAuth.cookie });
  check('Client receipt includes gross, deduction, and net', rcpt1.status === 200 && rcpt1.data?.receipt?.gross_amount_pkr === 4000 && rcpt1.data?.receipt?.subscription_deduction_total_pkr === 2000 && rcpt1.data?.receipt?.net_amount_pkr === 2000, JSON.stringify(rcpt1.data));

  // Verify AUTO-HIDE: paid active cards MUST NOT appear again for client_one
  const availAfter = await srv.api('GET', '/api/agent/subscriptions/available?client_id=1', { cookie: ag1.cookie });
  const availIds = (availAfter.data?.available || []).map(x => x.id);
  check('Active paid cards hidden from client_one', availIds.length === 2 && !availIds.includes(id10d) && !availIds.includes(id1m) && availIds.includes(id6m) && availIds.includes(id1y), JSON.stringify(availIds));

  // Meanwhile client_two (different client who has NOT paid) STILL sees all 4 cards
  const availCl2 = await srv.api('GET', '/api/agent/subscriptions/available?client_id=2', { cookie: ag1.cookie });
  check('client_two still sees all 4 cards', availCl2.data?.available?.length === 4, JSON.stringify(availCl2.data?.available?.map(x => x.id)));

  // Double-charge attempt on Payout #102 must return 409 Conflict
  const doubleCharge = await srv.api('PATCH', '/api/payout-requests/102', {
    cookie: ag1.cookie,
    body: { status: 'paid', subscription_card_ids: [id10d] }
  });
  check('Double-charge blocked on active subscription (409)', doubleCharge.status === 409, `got ${doubleCharge.status} ${JSON.stringify(doubleCharge.data)}`);

  // Tracker settle_request path: deducting 6m (3000) from payout #102 (3000) => net 0 exact match!
  const trackerPay = await srv.api('POST', '/api/agent/client-payment-tracker/pay', {
    cookie: ag1.cookie,
    body: {
      client_id: 1,
      settle_request_id: 102,
      week_start: lastWeekStart,
      subscription_card_ids: [id6m]
    }
  });
  check('Tracker settle_request exact-match deduction (3000-3000=0)', trackerPay.status === 200 && trackerPay.data?.payout?.paid_amount_pkr === 0 && trackerPay.data?.payout?.subscription_deduction_total_pkr === 3000, JSON.stringify(trackerPay.data));

  // Tracker double-charge blocked on payout #103
  const trackerDup = await srv.api('POST', '/api/agent/client-payment-tracker/pay', {
    cookie: ag1.cookie,
    body: {
      client_id: 1,
      settle_request_id: 103,
      week_start: lastWeekStart,
      subscription_card_ids: [id6m]
    }
  });
  check('Tracker blocks charging already active card (409)', trackerDup.status === 409, `got ${trackerDup.status}`);

  // Purchases history shows 3 active subscriptions with remaining time
  const purchases = await srv.api('GET', '/api/agent/subscriptions/purchases', { cookie: ag1.cookie });
  check('Purchases list has 3 active records', purchases.status === 200 && purchases.data?.data?.length === 3 && purchases.data.data.every(p => p.effective_status === 'active'), JSON.stringify(purchases.data));

  // Verify exact expiry math for 10 days vs 1 month
  const sub10d = purchases.data.data.find(p => p.card_id === id10d);
  const diffDays10 = (Date.parse(sub10d.expires_at) - Date.parse(sub10d.started_at)) / 86400000;
  check('10-day card expires in exactly 10 days', Math.abs(diffDays10 - 10) < 0.01, `diff=${diffDays10}`);

  // Revoke 10d subscription => card immediately becomes available again
  const rev = await srv.api('POST', `/api/agent/subscriptions/purchases/${sub10d.id}/revoke`, { cookie: ag1.cookie });
  check('Revoke active subscription succeeds', rev.status === 200 && rev.data?.subscription?.status === 'revoked');

  const availAfterRevoke = await srv.api('GET', '/api/agent/subscriptions/available?client_id=1', { cookie: ag1.cookie });
  const idsAfterRevoke = (availAfterRevoke.data?.available || []).map(x => x.id);
  check('Revoked card reappears in available list', idsAfterRevoke.includes(id10d) && !idsAfterRevoke.includes(id1m) && !idsAfterRevoke.includes(id6m), JSON.stringify(idsAfterRevoke));

  // Delete card keeps historical client_subscriptions record intact
  const del = await srv.api('DELETE', `/api/agent/subscriptions/cards/${id1m}`, { cookie: ag1.cookie });
  check('Delete card succeeds', del.status === 200);
  const purchasesAfterDel = await srv.api('GET', '/api/agent/subscriptions/purchases', { cookie: ag1.cookie });
  check('Deleted card history preserved in purchases', purchasesAfterDel.data?.data?.some(p => p.card_id === id1m && p.effective_status === 'active'));
} finally {
  await srv.stop();
  fs.rmSync(dir, { recursive: true, force: true });
}

if (!summary('AGENT_SUBSCRIPTIONS_E2E')) {
  process.exit(1);
}
