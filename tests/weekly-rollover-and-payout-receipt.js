import WebSocket from 'ws';
import { check, makeFixture, startServer, summary, fs, path, sleep } from './lib.js';

function getCurrentAndPrevMondayYmd() {
  const now = new Date();
  const utcDay = now.getUTCDay();
  const offset = (utcDay + 6) % 7;
  const mon = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset));
  const prevMon = new Date(mon.getTime() - 7 * 86400000);
  return {
    curMon: mon.toISOString().slice(0, 10),
    prevMon: prevMon.toISOString().slice(0, 10)
  };
}

// 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

async function main() {
  const { curMon, prevMon } = getCurrentAndPrevMondayYmd();
  const dir = makeFixture({
    settings: {
      site_name: 'HUMAX SMS',
      usd_to_pkr_rate: 280,
      min_payout: 5,
      min_payout_pkr: 1500,
      monthly_cycle: {
        start_date: new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10),
        end_date: new Date(Date.now() - 31 * 86400000).toISOString().slice(0, 10),
        clear_date: new Date(Date.now() - 26 * 86400000).toISOString().slice(0, 10),
        cycle_days: 30,
        hold_days: 5,
        auto_advance: false
      }
    },
    agents: [
      { id: 1, username: 'agent_one', password: 'agentpass1', role: 'Agent', status: 'active', balance: 50, client_weekly_pkr_target: 1500 },
      { id: 2, username: 'agent_direct', password: 'agentpass2', role: 'Agent', status: 'active', balance: 25, whitenoise_access: true }
    ],
    clients: [
      { id: 1, username: 'client_one', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 10, balance_pkr: 2800 },
      { id: 2, username: 'client_two', password: 'clientpass2', role: 'Client', agent_id: 1, status: 'active', balance: 3.2143, balance_pkr: 900 },
      { id: 3, username: 'client_three', password: 'clientpass3', role: 'Client', agent_id: 2, status: 'active', balance: 12.5, balance_pkr: 3500, whitenoise_access: true },
      { id: 4, username: 'client_legacy', password: 'clientpass4', role: 'Client', agent_id: 1, status: 'active', balance: 0, balance_pkr: 0 }
    ],
    sms_log: [
      // client_one earned Rs. 2,800 (>= 1,500) in previous week
      {
        id: 1,
        timestamp: `${prevMon}T10:00:00.000Z`,
        date: prevMon,
        number: '233500000005',
        cli: 'TestApp',
        client_id: 1,
        client_username: 'client_one',
        agent_id: 1,
        agent_username: 'agent_one',
        payterm: 'Weekly',
        client_amount: 10,
        client_amount_pkr: 2800,
        agent_amount: 2,
        owner_amount: 1,
        company_rate: 13
      },
      // client_two earned Rs. 900 (< 1,500) in previous week
      {
        id: 2,
        timestamp: `${prevMon}T11:00:00.000Z`,
        date: prevMon,
        number: '233500000005',
        cli: 'TestApp',
        client_id: 2,
        client_username: 'client_two',
        agent_id: 1,
        agent_username: 'agent_one',
        payterm: 'Weekly',
        client_amount: 3.2143,
        client_amount_pkr: 900,
        agent_amount: 1,
        owner_amount: 0.5,
        company_rate: 4.7143
      },
      // agent_direct earned $20 in previous week (Weekly)
      {
        id: 3,
        timestamp: `${prevMon}T12:00:00.000Z`,
        date: prevMon,
        number: '233500000006',
        cli: 'TestApp',
        client_id: 3,
        client_username: 'client_three',
        agent_id: 2,
        agent_username: 'agent_direct',
        payterm: 'Weekly',
        client_amount: 0,
        client_amount_pkr: 0,
        agent_amount: 20,
        owner_amount: 1,
        company_rate: 21
      },
      // client_three earned Rs. 3,500 in a matured Monthly {W} cycle (> 45 days ago)
      {
        id: 4,
        timestamp: new Date(Date.now() - 45 * 86400000).toISOString(),
        date: new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10),
        number: '233500000007',
        cli: 'TestAppW',
        client_id: 3,
        client_username: 'client_three',
        agent_id: 2,
        agent_username: 'agent_direct',
        payterm: 'Monthly',
        is_whitenoise: true,
        client_amount: 12.5,
        client_amount_pkr: 3500,
        agent_amount: 2,
        owner_amount: 1,
        company_rate: 15.5
      },
      // client_legacy earned Rs. 1,750 in previous week (already paid via legacy #109)
      {
        id: 5,
        timestamp: `${prevMon}T14:00:00.000Z`,
        date: prevMon,
        number: '233500000008',
        cli: 'TestApp',
        client_id: 4,
        client_username: 'client_legacy',
        agent_id: 1,
        agent_username: 'agent_one',
        payterm: 'Weekly',
        client_amount: 6.25,
        client_amount_pkr: 1750,
        agent_amount: 1,
        owner_amount: 0.5,
        company_rate: 7.75
      }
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
        payout_type: 'weekly',
        currency: 'PKR',
        amount: 1400,
        amount_pkr: 1400,
        method: 'JazzCash',
        wallet: '03001234567',
        status: 'pending',
        timestamp: `${curMon}T08:00:00.000Z`
      },
      {
        id: 102,
        user_id: 1,
        agent_id: 1,
        username: 'agent_one',
        user: 'agent_one',
        role: 'Agent',
        payout_type: 'weekly',
        currency: 'USD',
        amount: 25,
        method: 'USDT TRC20',
        wallet: 'TTestWalletXYZ1234567890',
        status: 'pending',
        timestamp: `${prevMon}T12:05:00.000Z`
      },
      {
        id: 109,
        user_id: 4,
        client_id: 4,
        agent_id: 1,
        username: 'client_legacy',
        user: 'client_legacy',
        role: 'Client',
        payout_type: 'weekly',
        currency: 'PKR',
        amount: 1750,
        amount_pkr: 1750,
        method: 'JazzCash',
        wallet: '03009998877',
        status: 'paid',
        timestamp: `${curMon}T07:00:00.000Z`,
        paid_at: `${curMon}T07:30:00.000Z`
      }
    ]
  });

  // Reset balances so split wallet reflects Rs. 2,800 free on client_one and Rs. 900 free on client_two
  // Wait: pending request #101 is 1400 so prevWeeksFreePkr would be 2800 - 1400 = 1400. Let's inspect with a separate zero-pending client or test both!
  // Let's keep #101 as 1000 so client_one has prevWeeksFreePkr = 1800 >= 1500!
  const prPath = path.join(dir, 'payout_requests.json');
  const prArr = JSON.parse(fs.readFileSync(prPath, 'utf-8'));
  prArr[0].amount = 1000;
  prArr[0].amount_pkr = 1000;
  fs.writeFileSync(prPath, JSON.stringify(prArr));

  const srv = await startServer(dir, 3917);
  try {
    const ownerAuth = await srv.login('HUMAX#SMS', 'ownerpass1');
    const agentAuth = await srv.login('agent_one', 'agentpass1');
    const c1Auth = await srv.login('client_one', 'clientpass1');
    const c2Auth = await srv.login('client_two', 'clientpass2');
    const c3Auth = await srv.login('client_three', 'clientpass3');

    check('Owner, Agent, Clients logged in', ownerAuth.ok && agentAuth.ok && c1Auth.ok && c2Auth.ok && c3Auth.ok);

    // 1. Check period-stats for completed prior week client (client_one: 1800 >= 1500)
    const ps1 = await srv.api('GET', '/api/sms/period-stats', { cookie: c1Auth.cookie });
    const wt1 = ps1.data?.weekly_target || {};
    check('Completed prior week stays OUT of current week earned_pkr (fresh start at 0)', ps1.status === 200 && Number(wt1.earned_pkr) === 0, JSON.stringify(wt1));
    check('Completed prior week has carried_over_pkr === 0', Number(wt1.carried_over_pkr) === 0, JSON.stringify(wt1));
    check('Completed prior week shows in completed_pending_pkr (1800)', Number(wt1.completed_pending_pkr) === 1800, JSON.stringify(wt1));

    // 2. Check period-stats for incomplete prior week client (client_two: 900 < 1500)
    const ps2 = await srv.api('GET', '/api/sms/period-stats', { cookie: c2Auth.cookie });
    const wt2 = ps2.data?.weekly_target || {};
    check('Incomplete prior week carries forward into earned_pkr (900)', ps2.status === 200 && Number(wt2.carried_over_pkr) === 900 && Number(wt2.earned_pkr) === 900, JSON.stringify(wt2));
    check('Incomplete prior week has completed_pending_pkr === 0', Number(wt2.completed_pending_pkr) === 0, JSON.stringify(wt2));

    // 3. Proof upload security checks
    const fakeForm = new FormData();
    fakeForm.append('proof', new Blob(['not-an-image'], { type: 'text/plain' }), 'evil.txt');
    const badFileRes = await fetch(`${srv.base}/api/payout-requests/101/proof`, {
      method: 'POST',
      headers: { Cookie: agentAuth.cookie },
      body: fakeForm
    });
    check('Rejects non-image upload with 400', badFileRes.status === 400, `status=${badFileRes.status}`);

    const c1UploadForm = new FormData();
    c1UploadForm.append('proof', new Blob([TINY_PNG], { type: 'image/png' }), 'proof.png');
    const c1UploadRes = await fetch(`${srv.base}/api/payout-requests/101/proof`, {
      method: 'POST',
      headers: { Cookie: c1Auth.cookie },
      body: c1UploadForm
    });
    check('Client cannot upload payout proof (403)', c1UploadRes.status === 403, `status=${c1UploadRes.status}`);

    // 4. Valid Agent upload + WS payout_cleared listener on client_one & client_three
    const wsC1Events = [];
    const wsC3Events = [];
    const wsC1 = new WebSocket(`ws://127.0.0.1:3917/ws`, { headers: { Cookie: c1Auth.cookie } });
    const wsC3 = new WebSocket(`ws://127.0.0.1:3917/ws`, { headers: { Cookie: c3Auth.cookie } });
    await Promise.all([
      new Promise(r => wsC1.on('open', r)),
      new Promise(r => wsC3.on('open', r))
    ]);
    wsC1.on('message', m => { try { wsC1Events.push(JSON.parse(String(m))); } catch (_) {} });
    wsC3.on('message', m => { try { wsC3Events.push(JSON.parse(String(m))); } catch (_) {} });

    const goodForm = new FormData();
    goodForm.append('proof', new Blob([TINY_PNG], { type: 'image/png' }), 'slip.png');
    const upRes = await fetch(`${srv.base}/api/payout-requests/101/proof`, {
      method: 'POST',
      headers: { Cookie: agentAuth.cookie },
      body: goodForm
    });
    const upJson = await upRes.json();
    check('Agent uploads PNG proof for client payout #101', upRes.status === 200 && upJson.success && String(upJson.proof_url || '').includes('/api/payout-requests/101/proof-image'), JSON.stringify(upJson));

    // Agent marks #101 paid with txid & proof_url
    const payRes = await srv.api('PATCH', '/api/payout-requests/101', {
      cookie: agentAuth.cookie,
      body: { status: 'paid', txid: 'JC-998877', proof_url: upJson.proof_url }
    });
    const prevSun = new Date(Date.parse(`${prevMon}T00:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10);
    check(
      'Agent marks client payout #101 as paid & locks tracked_week 1 week back (prevMon..prevSun)',
      payRes.status === 200 && payRes.data?.status === 'paid' && payRes.data?.txid === 'JC-998877' &&
      payRes.data?.tracked_week_start === prevMon && payRes.data?.tracked_week_end === prevSun,
      JSON.stringify(payRes.data)
    );

    await sleep(300);
    const c1Cleared = wsC1Events.find(e => e.type === 'payout_cleared');
    const c3Cleared = wsC3Events.find(e => e.type === 'payout_cleared');
    const c1PaidNotif = wsC1Events.find(e => e.type === 'notification' && e.notification?.type === 'payout' && e.notification?.status === 'paid' && Number(e.notification?.metadata?.payout_id) === 101);
    const c3PaidNotif = wsC3Events.find(e => e.type === 'notification' && Number(e.notification?.metadata?.payout_id) === 101);
    check(
      'client_one receives live WS payout_cleared with proof_url, txid, and previous-week date range',
      Boolean(
        c1Cleared &&
        c1Cleared.receipt?.txid === 'JC-998877' &&
        c1Cleared.receipt?.proof_url === upJson.proof_url &&
        c1Cleared.receipt?.date_from === prevMon &&
        c1Cleared.receipt?.date_to === prevSun
      ),
      JSON.stringify(c1Cleared)
    );
    check('client_one ALSO receives live WS payout notification on Paid', Boolean(c1PaidNotif && String(c1PaidNotif.notification?.message || '').includes('client_one') && String(c1PaidNotif.notification?.message || '').includes('HUMAXSMS')), JSON.stringify(c1PaidNotif));
    check('Unrelated client_three does NOT receive client_one payout_cleared or payout notification WS event', !c3Cleared && !c3PaidNotif);

    const c1FeedAfterPay = await srv.api('GET', '/api/notifications/header-feed', { cookie: c1Auth.cookie });
    check('client_one header-feed includes persistent paid payout #101 notification', Boolean(c1FeedAfterPay.status === 200 && (c1FeedAfterPay.data?.notifications || []).some(n => n.type === 'payout' && n.status === 'paid' && Number(n.metadata?.payout_id) === 101)), JSON.stringify(c1FeedAfterPay.data?.notifications));

    const c1CreditNotes = await srv.api('GET', '/api/credit-notes', { cookie: c1Auth.cookie });
    const c1CnArr = c1CreditNotes.data?.data || [];
    check(
      'client_one Credit Notes strip payout request #ID (#101) and payout_request_id',
      c1CreditNotes.status === 200 && c1CnArr.length > 0 && c1CnArr.every(n => !/#\d+/.test(String(n.reason || '')) && n.payout_request_id === undefined),
      JSON.stringify(c1CnArr)
    );

    // Proof image access control
    const imgC1 = await fetch(`${srv.base}${upJson.proof_url}`, { headers: { Cookie: c1Auth.cookie } });
    const imgC3 = await fetch(`${srv.base}${upJson.proof_url}`, { headers: { Cookie: c3Auth.cookie } });
    check('Recipient client_one can view proof image (200)', imgC1.status === 200 && (imgC1.headers.get('content-type') || '').includes('image/png'));
    check('Unrelated client_three blocked from proof image (403)', imgC3.status === 403);

    // Unseen receipt queue & receipt-seen acknowledgement
    const unseen1 = await srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: c1Auth.cookie });
    check('client_one sees unseen cleared receipt #101', unseen1.status === 200 && unseen1.data?.receipts?.some(r => Number(r.payout_id) === 101));

    const seenRes = await srv.api('POST', '/api/payout-requests/101/receipt-seen', { cookie: c1Auth.cookie, body: {} });
    check('client_one marks receipt #101 seen', seenRes.status === 200 && seenRes.data?.success);

    const unseenAfter = await srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: c1Auth.cookie });
    check('Unseen receipts list no longer contains #101 after closing', unseenAfter.status === 200 && !unseenAfter.data?.receipts?.some(r => Number(r.payout_id) === 101));

    const reopenRes = await srv.api('GET', '/api/payout-requests/101/receipt', { cookie: c1Auth.cookie });
    check(
      'client_one can reopen paid receipt #101 from Payment Records even after closing (receipt_seen=true)',
      reopenRes.status === 200 && reopenRes.data?.receipt_seen === true &&
      Number(reopenRes.data?.receipt?.payout_id) === 101 &&
      reopenRes.data?.receipt?.txid === 'JC-998877' &&
      reopenRes.data?.receipt?.date_from === prevMon && reopenRes.data?.receipt?.date_to === prevSun,
      JSON.stringify(reopenRes.data)
    );
    const reopenC3 = await srv.api('GET', '/api/payout-requests/101/receipt', { cookie: c3Auth.cookie });
    check('Unrelated client_three blocked from reopening client_one receipt #101 (403)', reopenC3.status === 403);

    // 5. Owner marks Agent payout #102 paid with proof image
    const ownerForm = new FormData();
    ownerForm.append('proof', new Blob([TINY_PNG], { type: 'image/png' }), 'usdt-proof.png');
    const ownerUpRes = await fetch(`${srv.base}/api/payout-requests/102/proof`, {
      method: 'POST',
      headers: { Cookie: ownerAuth.cookie },
      body: ownerForm
    });
    const ownerUpJson = await ownerUpRes.json();
    const ownerPayRes = await srv.api('PATCH', '/api/payout-requests/102', {
      cookie: ownerAuth.cookie,
      body: { status: 'paid', txid: 'TRON-HASH-5511', proof_url: ownerUpJson.proof_url }
    });
    check('Owner approves Agent payout #102 with TxID and proof', ownerPayRes.status === 200 && ownerPayRes.data?.status === 'paid');

    const agentUnseen = await srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: agentAuth.cookie });
    check('agent_one receives unseen cleared receipt #102 with brand HUMAX SMS', agentUnseen.status === 200 && agentUnseen.data?.receipts?.some(r => Number(r.payout_id) === 102 && r.txid === 'TRON-HASH-5511' && r.brand_name === 'HUMAX SMS'), JSON.stringify(agentUnseen.data));

    // 6. Strict Account Owner Name + Account Number validation & auto-save/edit for Client and Agent
    const c3PreMe = await srv.api('GET', '/api/auth/me', { cookie: c3Auth.cookie });
    check('client_three initially has empty saved_wallet & saved_account_owner', c3PreMe.status === 200 && !c3PreMe.data?.saved_wallet && !c3PreMe.data?.saved_account_owner);

    // Negative check 1: Missing account_owner must be rejected with 400
    const c3BadMissingOwner = await srv.api('POST', '/api/payout-requests', {
      cookie: c3Auth.cookie,
      body: { amount: 1600, currency: 'PKR', payout_type: 'monthly', method: 'JazzCash', wallet: '03009876543', role: 'Client', client_id: 3 }
    });
    check('Rejects payout request missing Account Owner Name (400)', c3BadMissingOwner.status === 400, JSON.stringify(c3BadMissingOwner.data));

    // Negative check 2: Name-only string in Account Number / Wallet field must be rejected with 400
    const c3BadNameOnlyWallet = await srv.api('POST', '/api/payout-requests', {
      cookie: c3Auth.cookie,
      body: { amount: 1600, currency: 'PKR', payout_type: 'monthly', method: 'JazzCash', account_owner: 'Kamran Ali', wallet: 'Kamran Ali Only', role: 'Client', client_id: 3 }
    });
    check('Rejects payout request with name-only string instead of Account Number (400)', c3BadNameOnlyWallet.status === 400, JSON.stringify(c3BadNameOnlyWallet.data));

    // Negative check 3: Wallet identical to account_owner must be rejected with 400
    const c3BadSameAsOwner = await srv.api('POST', '/api/payout-requests', {
      cookie: c3Auth.cookie,
      body: { amount: 1600, currency: 'PKR', payout_type: 'monthly', method: 'Bank Transfer (IBAN)', account_owner: 'Kamran Ali', wallet: 'Kamran Ali', role: 'Client', client_id: 3 }
    });
    check('Rejects payout request when Account Number equals Account Owner Name (400)', c3BadSameAsOwner.status === 400, JSON.stringify(c3BadSameAsOwner.data));

    const c3Req1 = await srv.api('POST', '/api/payout-requests', {
      cookie: c3Auth.cookie,
      body: { amount: 1600, currency: 'PKR', payout_type: 'monthly', method: 'JazzCash', account_owner: 'Kamran Ali', wallet: '03009876543', role: 'Client', client_id: 3 }
    });
    check('client_three 1st payout saves JazzCash account_owner + wallet & returns saved fields', (c3Req1.status === 200 || c3Req1.status === 201) && c3Req1.data?.saved_payment_method === 'JazzCash' && c3Req1.data?.saved_account_owner === 'Kamran Ali' && c3Req1.data?.saved_wallet === '03009876543', JSON.stringify(c3Req1.data));

    const c3Me1 = await srv.api('GET', '/api/auth/me', { cookie: c3Auth.cookie });
    const c3Pay1 = await srv.api('GET', '/api/payments', { cookie: c3Auth.cookie });
    check('client_three /api/auth/me returns auto-saved JazzCash account & owner', c3Me1.status === 200 && c3Me1.data?.saved_payment_method === 'JazzCash' && c3Me1.data?.saved_account_owner === 'Kamran Ali' && c3Me1.data?.saved_wallet === '03009876543', JSON.stringify(c3Me1.data));
    check('client_three /api/payments returns auto-saved JazzCash account & owner', c3Pay1.status === 200 && c3Pay1.data?.saved_payment_method === 'JazzCash' && c3Pay1.data?.saved_account_owner === 'Kamran Ali' && c3Pay1.data?.saved_wallet === '03009876543', JSON.stringify(c3Pay1.data));

    const c3Req2 = await srv.api('POST', '/api/payout-requests', {
      cookie: c3Auth.cookie,
      body: { amount: 1600, currency: 'PKR', payout_type: 'monthly', method: 'Bank Transfer (IBAN)', account_owner: 'Kamran Ali Khan', wallet: 'PK36SCBL0000001123456702', role: 'Client', client_id: 3 }
    });
    check('client_three 2nd payout overwrites saved account & owner with Bank IBAN', (c3Req2.status === 200 || c3Req2.status === 201) && c3Req2.data?.saved_payment_method === 'Bank Transfer (IBAN)' && c3Req2.data?.saved_account_owner === 'Kamran Ali Khan' && c3Req2.data?.saved_wallet === 'PK36SCBL0000001123456702', JSON.stringify(c3Req2.data));

    const c3Me2 = await srv.api('GET', '/api/auth/me', { cookie: c3Auth.cookie });
    check('client_three /api/auth/me reflects edited IBAN & account_owner', c3Me2.status === 200 && c3Me2.data?.saved_account_owner === 'Kamran Ali Khan' && c3Me2.data?.saved_wallet === 'PK36SCBL0000001123456702' && c3Me2.data?.saved_payment_method === 'Bank Transfer (IBAN)', JSON.stringify(c3Me2.data));

    // Agent auto-save & edit check (+ strict account_owner negative check)
    const ag2Auth = await srv.login('agent_direct', 'agentpass2');
    check('agent_direct logged in', ag2Auth.ok);
    const ag2Bad = await srv.api('POST', '/api/payout-requests', {
      cookie: ag2Auth.cookie,
      body: { amount: 8, currency: 'USD', payout_type: 'weekly', method: 'USDT TRC20', wallet: 'TAgentSavedWallet999', role: 'Agent', agent_id: 2 }
    });
    check('Agent payout request without account_owner rejected (400)', ag2Bad.status === 400);

    const ag2Req1 = await srv.api('POST', '/api/payout-requests', {
      cookie: ag2Auth.cookie,
      body: { amount: 8, currency: 'USD', payout_type: 'weekly', method: 'USDT TRC20', account_owner: 'Agent Direct', wallet: 'TAgentSavedWallet999', role: 'Agent', agent_id: 2 }
    });
    check('agent_direct 1st payout saves USDT TRC20 wallet & owner', (ag2Req1.status === 200 || ag2Req1.status === 201) && ag2Req1.data?.saved_payment_method === 'USDT TRC20' && ag2Req1.data?.saved_account_owner === 'Agent Direct' && ag2Req1.data?.saved_wallet === 'TAgentSavedWallet999', JSON.stringify(ag2Req1.data));

    const ag2Me1 = await srv.api('GET', '/api/auth/me', { cookie: ag2Auth.cookie });
    check('agent_direct /api/auth/me returns auto-saved USDT TRC20 wallet & owner', ag2Me1.status === 200 && ag2Me1.data?.saved_account_owner === 'Agent Direct' && ag2Me1.data?.saved_wallet === 'TAgentSavedWallet999' && ag2Me1.data?.saved_payment_method === 'USDT TRC20');

    const ag2Req2 = await srv.api('POST', '/api/payout-requests', {
      cookie: ag2Auth.cookie,
      body: { amount: 8, currency: 'USD', payout_type: 'weekly', method: 'Payoneer', account_owner: 'Agent Direct Updated', wallet: 'agent-payoneer@example.com', role: 'Agent', agent_id: 2 }
    });
    check('agent_direct 2nd payout overwrites saved account & owner with Payoneer', (ag2Req2.status === 200 || ag2Req2.status === 201) && ag2Req2.data?.saved_payment_method === 'Payoneer' && ag2Req2.data?.saved_account_owner === 'Agent Direct Updated' && ag2Req2.data?.saved_wallet === 'agent-payoneer@example.com');

    // 7. Archive Week vs Current Live Week Payment Tracker Settlement (prevMon settled must NOT leak curMon unpaid balance or show Pay again)
    const smsLogPath = path.join(dir, 'sms_log.json');
    const smsArr = JSON.parse(fs.readFileSync(smsLogPath, 'utf-8'));
    smsArr.push({
      id: 99,
      timestamp: `${curMon}T10:00:00.000Z`,
      date: curMon,
      number: '233500000005',
      cli: 'TestApp',
      client_id: 1,
      client_username: 'client_one',
      agent_id: 1,
      agent_username: 'agent_one',
      payterm: 'Weekly',
      client_amount: 6.4286,
      client_amount_pkr: 1800,
      agent_amount: 2,
      owner_amount: 1,
      company_rate: 9.4286
    });
    fs.writeFileSync(smsLogPath, JSON.stringify(smsArr));
    const clientsPath = path.join(dir, 'clients.json');
    const clsArr = JSON.parse(fs.readFileSync(clientsPath, 'utf-8'));
    const c1Idx = clsArr.findIndex(c => Number(c.id) === 1);
    if (c1Idx !== -1) {
      clsArr[c1Idx].balance_pkr = Number(clsArr[c1Idx].balance_pkr || 0) + 1800;
      clsArr[c1Idx].balance = Number(clsArr[c1Idx].balance || 0) + 6.4286;
      fs.writeFileSync(clientsPath, JSON.stringify(clsArr));
    }

    // Check archive week prevMon BEFORE settling remaining Rs. 1,800 from prevMon (request #101 already paid 1,000 for prevMon, curMon has 1,800 live!)
    const trPrevBefore = await srv.api('GET', `/api/agent/client-payment-tracker?week_start=${prevMon}`, { cookie: agentAuth.cookie });
    const c1PrevBefore = (trPrevBefore.data?.reached_clients || []).find(r => Number(r.client_id) === 1);
    check(
      'Archive week prevMon unpaid payable excludes current live week earnings (1800, not 3600)',
      trPrevBefore.status === 200 && c1PrevBefore &&
      Number(c1PrevBefore.week_paid_pkr) === 1000 &&
      Number(c1PrevBefore.week_remaining_unpaid_pkr) === 1800 &&
      Number(c1PrevBefore.weekly_unpaid_payable_pkr) === 1800,
      JSON.stringify(c1PrevBefore)
    );

    // Attempt overpaying prevMon using curMon earnings -> must be capped/rejected (409)
    const overPayPrev = await srv.api('POST', '/api/agent/client-payment-tracker/pay', {
      cookie: agentAuth.cookie,
      body: { client_id: 1, week_start: prevMon, amount_pkr: 2500, method: 'JazzCash', wallet: '03001234567' }
    });
    check('Archive week tracker rejects overpayment exceeding that week unpaid balance (409)', overPayPrev.status === 409, JSON.stringify(overPayPrev.data));

    // Pay exact remaining Rs. 1,800 for prevMon
    const payPrevOk = await srv.api('POST', '/api/agent/client-payment-tracker/pay', {
      cookie: agentAuth.cookie,
      body: { client_id: 1, week_start: prevMon, amount_pkr: 1800, method: 'JazzCash', wallet: '03001234567', txid: 'JC-ARCHIVE-2' }
    });
    check('Agent settles remaining archive week prevMon balance (1800)', payPrevOk.status === 200 && payPrevOk.data?.success === true, JSON.stringify(payPrevOk.data));

    // Check tracker direct pay emitted live WS payout_cleared & populated unseen-receipts for client_one ONLY
    await sleep(300);
    const trackerPayId = Number(payPrevOk.data?.payout?.id || 0);
    const c1TrackerCleared = wsC1Events.find(e => e.type === 'payout_cleared' && Number(e.receipt?.payout_id) === trackerPayId);
    const c3TrackerCleared = wsC3Events.find(e => e.type === 'payout_cleared' && Number(e.receipt?.payout_id) === trackerPayId);
    const c1TrackerNotif = wsC1Events.find(e => e.type === 'notification' && e.notification?.type === 'payout' && e.notification?.status === 'paid' && Number(e.notification?.metadata?.payout_id) === trackerPayId);
    const c3TrackerNotif = wsC3Events.find(e => e.type === 'notification' && Number(e.notification?.metadata?.payout_id) === trackerPayId);
    check(
      'Direct Tracker Pay emits live WS payout_cleared with PKR amount, wallet, method, and username',
      Boolean(
        c1TrackerCleared &&
        c1TrackerCleared.receipt?.recipient_username === 'client_one' &&
        c1TrackerCleared.receipt?.amount_display === 'PKR 1800' &&
        c1TrackerCleared.receipt?.wallet === '03001234567' &&
        c1TrackerCleared.receipt?.method === 'JazzCash' &&
        c1TrackerCleared.receipt?.txid === 'JC-ARCHIVE-2'
      ),
      JSON.stringify(c1TrackerCleared)
    );
    check('Direct Tracker Pay ALSO sends live WS paid notification to client_one', Boolean(c1TrackerNotif && String(c1TrackerNotif.notification?.message || '').includes('1800') && String(c1TrackerNotif.notification?.message || '').includes('03001234567')), JSON.stringify(c1TrackerNotif));
    check('Direct Tracker Pay WS payout_cleared & notification do NOT leak to client_three', !c3TrackerCleared && !c3TrackerNotif);

    const c1TrackerUnseen = await srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: c1Auth.cookie });
    check(
      'Direct Tracker Pay adds receipt to client_one unseen-receipts until Mark as Read / Close',
      c1TrackerUnseen.status === 200 && c1TrackerUnseen.data?.receipts?.some(r => Number(r.payout_id) === trackerPayId && r.amount_display === 'PKR 1800'),
      JSON.stringify(c1TrackerUnseen.data)
    );
    const seenTrackerRes = await srv.api('POST', `/api/payout-requests/${trackerPayId}/receipt-seen`, { cookie: c1Auth.cookie, body: {} });
    check('client_one marks Tracker receipt seen', seenTrackerRes.status === 200 && seenTrackerRes.data?.success);

    // Cross-tenant safety: client_three (id=3, agent_id=2) payout must NOT appear for client_two (id=2 == agent_id) or agent_direct (id=2)
    const c3PayRes = await srv.api('PATCH', `/api/payout-requests/${c3Req1.data?.id}`, {
      cookie: ag2Auth.cookie,
      body: { status: 'paid', txid: 'JC-CROSS-3' }
    });
    check('agent_direct marks client_three payout paid', c3PayRes.status === 200 && c3PayRes.data?.status === 'paid', JSON.stringify(c3PayRes.data));
    const [c2CrossUnseen, ag2CrossUnseen, c3CrossUnseen] = await Promise.all([
      srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: c2Auth.cookie }),
      srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: ag2Auth.cookie }),
      srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: c3Auth.cookie })
    ]);
    check(
      'Cross-tenant isolation: client_two (id===agent_id) & agent_direct do NOT see client_three receipt, while client_three sees it',
      !c2CrossUnseen.data?.receipts?.some(r => Number(r.payout_id) === Number(c3Req1.data?.id)) &&
      !ag2CrossUnseen.data?.receipts?.some(r => Number(r.payout_id) === Number(c3Req1.data?.id)) &&
      c3CrossUnseen.data?.receipts?.some(r => Number(r.payout_id) === Number(c3Req1.data?.id)),
      JSON.stringify({ c2: c2CrossUnseen.data, ag2: ag2CrossUnseen.data, c3: c3CrossUnseen.data })
    );

    const [trPrevAfter, trCurAfter] = await Promise.all([
      srv.api('GET', `/api/agent/client-payment-tracker?week_start=${prevMon}`, { cookie: agentAuth.cookie }),
      srv.api('GET', `/api/agent/client-payment-tracker?week_start=${curMon}`, { cookie: agentAuth.cookie })
    ]);
    const c1PrevAfter = (trPrevAfter.data?.reached_clients || []).find(r => Number(r.client_id) === 1);
    const c1CurAfter = (trCurAfter.data?.reached_clients || []).find(r => Number(r.client_id) === 1);
    check(
      'Once archive prevMon is Paid, its status becomes "paid" with 0 unpaid & zero leak from live week',
      c1PrevAfter && c1PrevAfter.status === 'paid' && Number(c1PrevAfter.week_remaining_unpaid_pkr) === 0 && Number(c1PrevAfter.weekly_unpaid_payable_pkr) === 0,
      JSON.stringify(c1PrevAfter)
    );
    check(
      'Current live week curMon continues tracking client_one live earnings (1800 unpaid) cleanly',
      c1CurAfter && c1CurAfter.status !== 'paid' && Number(c1CurAfter.this_week_only_pkr) === 1800 && Number(c1CurAfter.week_remaining_unpaid_pkr) === 1800,
      JSON.stringify(c1CurAfter)
    );

    // Strictly reject direct tracker payment for the current live Mon-Sun week (400)
    const payLiveCurRejected = await srv.api('POST', '/api/agent/client-payment-tracker/pay', {
      cookie: agentAuth.cookie,
      body: { client_id: 1, week_start: curMon, amount_pkr: 1500, method: 'JazzCash', wallet: '03001234567' }
    });
    check('Payment Tracker rejects paying current live week early (400)', payLiveCurRejected.status === 400, JSON.stringify(payLiveCurRejected.data));

    // Add a 2-weeks-old completed week (prevMon2) earning for client_one to prove paying prevMon NEVER hides or settles prevMon2 or client_two
    const prevMon2 = new Date(Date.parse(`${prevMon}T00:00:00Z`) - 7 * 86400000).toISOString().slice(0, 10);
    const smsArr2 = JSON.parse(fs.readFileSync(smsLogPath, 'utf-8'));
    smsArr2.push({
      id: 100,
      timestamp: `${prevMon2}T10:00:00.000Z`,
      date: prevMon2,
      number: '233500000005',
      cli: 'TestApp',
      client_id: 1,
      client_username: 'client_one',
      agent_id: 1,
      agent_username: 'agent_one',
      payterm: 'Weekly',
      client_amount: 5.7143,
      client_amount_pkr: 1600,
      agent_amount: 2,
      owner_amount: 1,
      company_rate: 8.7143
    });
    fs.writeFileSync(smsLogPath, JSON.stringify(smsArr2));
    const clsArr2 = JSON.parse(fs.readFileSync(clientsPath, 'utf-8'));
    const c1Idx2 = clsArr2.findIndex(c => Number(c.id) === 1);
    if (c1Idx2 !== -1) {
      clsArr2[c1Idx2].balance_pkr = Number(clsArr2[c1Idx2].balance_pkr || 0) + 1600;
      clsArr2[c1Idx2].balance = Number(clsArr2[c1Idx2].balance || 0) + 5.7143;
      fs.writeFileSync(clientsPath, JSON.stringify(clsArr2));
    }

    const trOldMode = await srv.api('GET', '/api/agent/client-payment-tracker?mode=old', { cookie: agentAuth.cookie });
    const oldItems = trOldMode.data?.old_pending_items || [];
    const c1OldRows = oldItems.filter(r => Number(r.client_id) === 1);
    const oldC1Combined = c1OldRows[0];
    const oldC1PrevMonBk = oldC1Combined?.weeks_breakdown?.find(w => w.week_start === prevMon);
    const oldC1PrevMon2Bk = oldC1Combined?.weeks_breakdown?.find(w => w.week_start === prevMon2);
    const oldC2Combined = oldItems.find(r => Number(r.client_id) === 2);
    check(
      'Old Pending (Last 1 Month) combines each client into ONE unified row with per-week breakdown without hiding unpaid weeks or other members',
      trOldMode.status === 200 &&
      trOldMode.data?.mode === 'old' &&
      trOldMode.data?.combined_per_client === true &&
      c1OldRows.length === 1 &&
      oldC1Combined && Number(oldC1Combined.weeks_count) === 2 &&
      Number(oldC1Combined.week_total_pkr) === 4400 &&
      Number(oldC1Combined.week_paid_pkr) === 2800 &&
      Number(oldC1Combined.week_remaining_unpaid_pkr) === 1600 &&
      oldC1Combined.status === 'partial' && oldC1Combined.target_reached === true &&
      oldC1PrevMonBk && oldC1PrevMonBk.status === 'paid' &&
      oldC1PrevMon2Bk && oldC1PrevMon2Bk.status === 'ready' && Number(oldC1PrevMon2Bk.remaining_unpaid_pkr) === 1600 &&
      oldC2Combined && oldC2Combined.status !== 'paid' && Number(oldC2Combined.week_remaining_unpaid_pkr) === 900,
      JSON.stringify({ c1Len: c1OldRows.length, oldC1Combined, oldC2Combined })
    );

    const prevSun2 = new Date(Date.parse(`${prevMon2}T00:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10);
    const payPrevMon2 = await srv.api('POST', '/api/agent/client-payment-tracker/pay', {
      cookie: agentAuth.cookie,
      body: { client_id: 1, week_start: oldC1Combined.pay_week_start || prevMon2, scope: 'old_combined', range_start: prevMon2, range_end: prevSun2, amount_pkr: 1600, method: 'JazzCash', wallet: '03001234567', txid: 'JC-OLD-2' }
    });
    check('Agent settles client_one combined unpaid balance cleanly (200)', payPrevMon2.status === 200 && payPrevMon2.data?.success === true, JSON.stringify(payPrevMon2.data));

    const trOldAfter = await srv.api('GET', '/api/agent/client-payment-tracker?mode=old', { cookie: agentAuth.cookie });
    const oldC1After = (trOldAfter.data?.old_pending_items || []).find(r => Number(r.client_id) === 1);
    const oldC2After = (trOldAfter.data?.old_pending_items || []).find(r => Number(r.client_id) === 2);
    check(
      'Settling client_one marks combined 1-month row paid while keeping client_two unpaid untouched',
      oldC1After && oldC1After.status === 'paid' && Number(oldC1After.week_remaining_unpaid_pkr) === 0 &&
      Number(oldC1After.week_paid_pkr) === 4400 &&
      oldC2After && oldC2After.status !== 'paid' && Number(oldC2After.week_remaining_unpaid_pkr) === 900
    );

    // Add a 2-weeks-old Rs. 800 earning for client_two (prevMon has Rs. 900 -> combined 1700 >= target 1500)
    const smsArr3 = JSON.parse(fs.readFileSync(smsLogPath, 'utf-8'));
    smsArr3.push({
      id: 105,
      timestamp: `${prevMon2}T11:00:00.000Z`,
      date: prevMon2,
      number: '233500000006',
      cli: 'TestApp',
      client_id: 2,
      client_username: 'client_two',
      agent_id: 1,
      agent_username: 'agent_one',
      payterm: 'Weekly',
      client_amount: 2.8571,
      client_amount_pkr: 800,
      agent_amount: 1,
      owner_amount: 0.5,
      company_rate: 4.3571
    });
    fs.writeFileSync(smsLogPath, JSON.stringify(smsArr3));
    const clsArr3 = JSON.parse(fs.readFileSync(clientsPath, 'utf-8'));
    const c2Idx3 = clsArr3.findIndex(c => Number(c.id) === 2);
    if (c2Idx3 !== -1) {
      clsArr3[c2Idx3].balance_pkr = Number(clsArr3[c2Idx3].balance_pkr || 0) + 800;
      clsArr3[c2Idx3].balance = Number(clsArr3[c2Idx3].balance || 0) + 2.8571;
      fs.writeFileSync(clientsPath, JSON.stringify(clsArr3));
    }
    const trOldC2Comb = await srv.api('GET', '/api/agent/client-payment-tracker?mode=old', { cookie: agentAuth.cookie });
    const c2CombRows = (trOldC2Comb.data?.old_pending_items || []).filter(r => Number(r.client_id) === 2);
    const c2Comb = c2CombRows[0];
    check(
      'Sub-target weeks for client_two (800 + 900 = 1700) combine into ONE Target Reached row (>= 1500)',
      c2CombRows.length === 1 && c2Comb &&
      Number(c2Comb.weeks_count) === 2 &&
      Number(c2Comb.week_remaining_unpaid_pkr) === 1700 &&
      c2Comb.target_reached === true && c2Comb.status === 'ready',
      JSON.stringify(c2Comb)
    );

    // Legacy already-cleared member check (client_legacy #109 cleared before notification/week-shift fix)
    const c4Auth = await srv.login('client_legacy', 'clientpass4');
    check('client_legacy logged in', c4Auth.ok);
    const [c4Unseen, c4Feed, c4Payouts] = await Promise.all([
      srv.api('GET', '/api/payout-requests/unseen-receipts', { cookie: c4Auth.cookie }),
      srv.api('GET', '/api/notifications/header-feed', { cookie: c4Auth.cookie }),
      srv.api('GET', '/api/payout-requests?client_id=4&limit=20', { cookie: c4Auth.cookie })
    ]);
    const p109 = (c4Payouts.data?.data || []).find(x => Number(x.id) === 109);
    const oldC4PrevMon = (trOldAfter.data?.old_pending_items || []).find(r => Number(r.client_id) === 4 && r.weeks_breakdown?.some(w => w.week_start === prevMon));
    check(
      'Already-cleared legacy payout #109 auto-backfills 1-week-back dates, unseen popup receipt, notification, and Paid tracker status',
      Boolean(
        p109 && p109.tracked_week_start === prevMon &&
        c4Unseen.status === 200 && c4Unseen.data?.receipts?.some(r => Number(r.payout_id) === 109 && r.date_from === prevMon) &&
        c4Feed.status === 200 && (c4Feed.data?.notifications || []).some(n => n.type === 'payout' && n.status === 'paid' && Number(n.metadata?.payout_id) === 109) &&
        oldC4PrevMon && oldC4PrevMon.status === 'paid' && Number(oldC4PrevMon.week_remaining_unpaid_pkr) === 0
      ),
      JSON.stringify({ p109, unseen: c4Unseen.data, feed: c4Feed.data, oldC4PrevMon })
    );

    // Static UI assertions for 1-click Copy buttons, Account Owner field, strict validator, archive hide-settled behavior & Payout Sent popup
    const ownerJs = fs.readFileSync(path.resolve('humex-sms/static/js/owner-engine.js'), 'utf8');
    const agentJs = fs.readFileSync(path.resolve('humex-sms/static/js/agent-pages.js'), 'utf8');
    const clientJs = fs.readFileSync(path.resolve('humex-sms/static/js/client-pages.js'), 'utf8');
    const clientEngineJs = fs.readFileSync(path.resolve('humex-sms/static/js/client-engine.js'), 'utf8');
    const clientShellJs = fs.readFileSync(path.resolve('humex-sms/static/js/client-shell.js'), 'utf8');
    const notifJs = fs.readFileSync(path.resolve('humex-sms/static/js/shared-notifications.js'), 'utf8');
    const brandJs = fs.readFileSync(path.resolve('humex-sms/static/js/shared-brand-theme.js'), 'utf8');
    check('shared-brand-theme.js defines zyCopyAccountBtn', brandJs.includes('window.zyCopyAccountBtn'));
    check(
      'shared-brand-theme.js renders exact Payout Sent Successfully modal with Mark as Read + Close & WS/focus triggers',
      brandJs.includes('💸 Payout Sent Successfully') &&
      brandJs.includes('your payout is on its way') &&
      brandJs.includes('💵 Amount') &&
      brandJs.includes('👛 Wallet') &&
      brandJs.includes('🔗 Transaction') &&
      brandJs.includes('Thank you for working with') &&
      brandJs.includes('zy-pr-mark-read-btn') &&
      brandJs.includes('Mark as Read') &&
      brandJs.includes('detectReceiptPanelRole') &&
      brandJs.includes('ZySharedWs.onStatus')
    );
    check('client-engine.js & client-shell.js expose window.CLIENT_ID and boot checkUnseenOnBoot', clientEngineJs.includes('window.CLIENT_ID') && clientShellJs.includes('window.CLIENT_ID') && clientShellJs.includes('ZyPayoutReceiptModal'));
    check('shared-notifications.js triggers checkUnseenOnBoot on live paid payout notification', notifJs.includes('ZyPayoutReceiptModal'));
    check('owner-engine.js renders 1-click copy buttons & Account Owner column', ownerJs.includes('zyCopyAccountBtn(this)') && ownerJs.includes('data-copy=') && ownerJs.includes('account_owner'));
    check('agent-pages.js hides paid archive rows by default, prevents re-pay on paid rows, & enforces Account Owner', agentJs.includes('isArchiveVisible') && agentJs.includes("r.status === 'paid'") && agentJs.includes('apr-owner-name') && agentJs.includes('zyCopyAccountBtn(this)'));
    check('client-pages.js enforces Account Owner Name (#cpr-owner-name) + strict validator & auto-fills savedAccountOwner', clientJs.includes('cpr-owner-name') && clientJs.includes('zyValidateClientPayoutAccount') && clientJs.includes('savedAccountOwner'));

    try { wsC1.close(); wsC3.close(); } catch (_) {}
  } finally {
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }

  if (!summary('Weekly Rollover & Live Payout Receipt Tests')) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
