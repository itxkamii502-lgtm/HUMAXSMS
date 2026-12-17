// Comprehensive End-to-End Test Suite for Dual Owner Portal Separation:
// - HUMAX#SMS (owner_scope: 'main') strictly Main HUMAX API only
// - Humax#WHT (owner_scope: 'whitenoise') strictly Whitenoise only
// - Initial live password inheritance + independent password changes + independent 2FA
// - Strict API 403 cross-scope enforcement & zero Whitenoise leaks in Main UI
// - Humax#WHT Agent whitenoise_access gating + unchanged Agent/Client behavior
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { makeFixture, startServer, check, summary, readJson } from './lib.js';

const PORT = 4589;
const MAIN_OWNER_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DP';

function base32Decode(str) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0, index = 0;
  const output = new Uint8Array(((clean.length * 5) / 8) | 0);
  for (let i = 0; i < clean.length; i++) {
    const val = alphabet.indexOf(clean[i]);
    if (val === -1) continue;
    value = (value << 5) | val;
    bits += 5;
    if (bits >= 8) {
      output[index++] = (value >>> (bits - 8)) & 255;
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

function generateCurrentTotp(secret) {
  const key = base32Decode(secret);
  const counter = Math.floor(Math.floor(Date.now() / 1000) / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  return ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000).toString().padStart(6, '0');
}

(async () => {
  console.log('\n=== Dual Owner Portal Separation Tests (HUMAX#SMS vs Humax#WHT) ===');
  const now = new Date().toISOString();
  const yestYmd = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const todayYmd = new Date().toISOString().slice(0, 10);
  const liveOwnerHash = bcrypt.hashSync('ownerpass1', 10);

  const dir = makeFixture({
    users: [
      {
        id: 1,
        username: 'HUMAX#SMS',
        password: liveOwnerHash,
        role: 'Owner',
        status: 'active',
        two_fa: true,
        two_fa_secret: MAIN_OWNER_SECRET,
        created: now
      }
    ],
    settings: {
      company_name: 'HUMAX SMS',
      timezone: 'UTC',
      usd_to_pkr_rate: 280,
      min_payout_pkr: 500,
      whitenoise_cycle_start_day: 1,
      whitenoise_cycle_end_day: 30,
      whitenoise_settlement_day: 5
    },
    agents: [
      { id: 1, username: 'ag_alpha', password: 'agentpass1', role: 'Agent', status: 'active', balance: 10, whitenoise_access: false, app_links_access: true, method_vault_access: false, created: now },
      { id: 2, username: 'ag_beta', password: 'agentpass2', role: 'Agent', status: 'active', balance: 15, whitenoise_access: true, app_links_access: false, method_vault_access: true, created: now }
    ],
    clients: [
      { id: 1, username: 'cl_alpha', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 0, balance_pkr: 0, whitenoise_access: true, created: now },
      { id: 2, username: 'cl_beta', password: 'clientpass2', role: 'Client', agent_id: 2, status: 'active', balance: 0, balance_pkr: 0, whitenoise_access: true, created: now }
    ],
    sms_ranges: [
      { id: 10, range_name: 'Main UK Direct', name: 'Main UK Direct', country: 'UK', provider: 'Direct', prefix: '4477', cost: 0.03, payout: 0.02, payterm: 'Weekly', payout_schedule: 'weekly', currency: 'USD' },
      { id: 20, range_name: 'WN USA Route', name: 'WN USA Route', country: 'USA', provider: 'Whitenoise', prefix: '1555', cost: 0.01, payout: 0.008, payterm: 'Monthly', payout_schedule: 'monthly30_5', is_whitenoise: true, currency: 'USD' }
    ],
    numbers: [
      { id: 101, number: '447700110001', country: 'UK', provider: 'Direct', range_id: 10, range_name: 'Main UK Direct', status: 'active', agent_id: null, client_id: null, payout_schedule: 'weekly', created: now },
      { id: 102, number: '447700110002', country: 'UK', provider: 'Direct', range_id: 10, range_name: 'Main UK Direct', status: 'active', agent_id: null, client_id: null, payout_schedule: 'weekly', created: now },
      { id: 201, number: '155500110001', country: 'USA', provider: 'Whitenoise', range_id: 20, range_name: 'WN USA Route', status: 'active', agent_id: null, client_id: null, payout_schedule: 'monthly30_5', is_whitenoise: true, created: now },
      { id: 202, number: '155500110002', country: 'USA', provider: 'Whitenoise', range_id: 20, range_name: 'WN USA Route', status: 'active', agent_id: null, client_id: null, payout_schedule: 'monthly30_5', is_whitenoise: true, created: now }
    ],
    sms_log: [
      { id: 1, number: '447700110001', cli: 'Google', message: 'OTP 555', country: 'UK', range_id: 10, range_name: 'Main UK Direct', provider: 'Direct', agent_id: 1, client_id: 1, payout: 0.02, status: 'DELIVRD', timestamp: `${todayYmd}T09:00:00.000Z` }
    ],
    whitenoise_daily_stats: [
      { id: 1, date_ymd: yestYmd, number_id: 201, number_digits: '155500110001', range_id: 20, range_name: 'WN USA Route', country: 'USA', cli: 'WhatsApp', sms_count: 15, agent_id: 2, client_id: 2, owner_cost_usd: 0.01, agent_rate_usd: 0.008, client_rate_pkr: 2, fx_usd_to_pkr: 280, owner_revenue_usd: 0.15, agent_payout_usd: 0.12, client_payout_pkr: 30, created_at: now }
    ],
    payout_requests: [
      { id: 1, user: 'ag_alpha', agent_id: 1, role: 'Agent', payout_type: 'weekly', amount: 5, status: 'pending', timestamp: now },
      { id: 2, user: 'ag_beta', agent_id: 2, role: 'Agent', payout_type: 'monthly', is_whitenoise: true, schedule: 'monthly30_5', amount: 1.5, status: 'pending', timestamp: now }
    ],
    notifications: [
      { id: 1, recipient_role: 'Owner', title: 'Main Alert', message: 'API maintenance done', type: 'announcement', timestamp: now },
      { id: 2, recipient_role: 'Owner', title: 'Whitenoise Cycle Ready', message: 'Whitenoise batch committed', type: 'whitenoise', is_whitenoise: true, timestamp: now }
    ],
    announcements: [
      { id: 1, title: 'Main Broadcast', message: 'API maintenance done', target_role: 'All', sender_role: 'Owner', is_broadcast: true, is_popup: true, timestamp: now }
    ]
  });

  const srv = await startServer(dir, PORT);
  let ipCounter = 1;

  async function loginAs(username, password, secret) {
    const fakeIp = `10.99.0.${ipCounter++}`;
    const capRes = await srv.api('GET', '/api/auth/captcha', { headers: { 'X-Forwarded-For': fakeIp } });
    const cap = capRes.data || {};
    const m = String(cap.question || '').match(/(\d+)\s*([+\-*])\s*(\d+)/);
    const ans = m ? (m[2] === '+' ? Number(m[1]) + Number(m[3]) : m[2] === '-' ? Number(m[1]) - Number(m[3]) : Number(m[1]) * Number(m[3])) : 0;
    const r = await srv.api('POST', '/api/auth/login', {
      headers: { 'X-Forwarded-For': fakeIp },
      body: {
        username,
        password,
        captcha_id: cap.id,
        captcha_answer: String(ans),
        two_fa_code: secret ? generateCurrentTotp(secret) : undefined
      }
    });
    const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
    const tok = sc.map(c => c.split(';')[0]).find(c => c.startsWith('humex_session_token=') || c.startsWith('alpha_session_token='));
    return { ok: r.status === 200 && !!tok, cookie: tok || '', res: r };
  }

  try {
    // 1. Auto-seed Humax#WHT with HUMAX#SMS password hash & independent two_fa: false
    const usersOnBoot = readJson(dir, 'users');
    const mainUserBoot = usersOnBoot.find(u => String(u.username).toLowerCase() === 'humax#sms');
    const wnUserBoot = usersOnBoot.find(u => String(u.username).toLowerCase() === 'humax#wht');
    check('1a Boot auto-creates Humax#WHT copying HUMAX#SMS password hash with two_fa=false & owner_scope=whitenoise',
      !!mainUserBoot && !!wnUserBoot &&
      wnUserBoot.username === 'Humax#WHT' &&
      wnUserBoot.owner_scope === 'whitenoise' &&
      wnUserBoot.two_fa === false &&
      wnUserBoot.two_fa_secret === null &&
      wnUserBoot.password === liveOwnerHash &&
      wnUserBoot.password === mainUserBoot.password
    );

    // 1b. HUMAX#SMS requires 2FA; Humax#WHT logs in with live password WITHOUT 2FA code
    const mainNoCode = await loginAs('HUMAX#SMS', 'ownerpass1');
    const mainWithCode = await loginAs('HUMAX#SMS', 'ownerpass1', MAIN_OWNER_SECRET);
    const wnInitialLogin = await loginAs('Humax#WHT', 'ownerpass1');
    const [mainHome, wnHome] = await Promise.all([
      srv.api('GET', '/ints/owner', { cookie: mainWithCode.cookie, headers: { Accept: 'text/html' } }),
      srv.api('GET', '/ints/owner', { cookie: wnInitialLogin.cookie, headers: { Accept: 'text/html' } })
    ]);
    check('1b HUMAX#SMS enforces 2FA while Humax#WHT logs in immediately with same password & NO 2FA code, landing on WhitenoiseDashboard',
      !mainNoCode.ok &&
      mainNoCode.res.data?.require_2fa === true &&
      mainWithCode.ok &&
      mainWithCode.res.data?.user?.owner_scope === 'main' &&
      wnInitialLogin.ok &&
      wnInitialLogin.res.data?.user?.owner_scope === 'whitenoise' &&
      mainHome.status === 302 && mainHome.headers.get('location') === '/ints/owner/SMSDashboard' &&
      wnHome.status === 302 && wnHome.headers.get('location') === '/ints/owner/WhitenoiseDashboard',
      `mainHome=${mainHome.headers.get('location')} wnHome=${wnHome.headers.get('location')}`
    );

    // 1c. /api/auth/me & SSR HTML route locking
    const [mainMe, wnMe, mainHitWnHtml, wnHitMainHtml] = await Promise.all([
      srv.api('GET', '/api/auth/me', { cookie: mainWithCode.cookie }),
      srv.api('GET', '/api/auth/me', { cookie: wnInitialLogin.cookie }),
      srv.api('GET', '/ints/owner/WhitenoiseDashboard', { cookie: mainWithCode.cookie, headers: { Accept: 'text/html' } }),
      srv.api('GET', '/ints/owner/SMSDashboard', { cookie: wnInitialLogin.cookie, headers: { Accept: 'text/html' } })
    ]);
    check('1c /api/auth/me returns distinct owner_scope and cross-portal HTML routes redirect back to own home',
      mainMe.status === 200 && mainMe.data?.owner_scope === 'main' &&
      wnMe.status === 200 && wnMe.data?.owner_scope === 'whitenoise' &&
      mainHitWnHtml.status === 302 && mainHitWnHtml.headers.get('location') === '/ints/owner/SMSDashboard' &&
      wnHitMainHtml.status === 302 && wnHitMainHtml.headers.get('location') === '/ints/owner/WhitenoiseDashboard'
    );

    // 2. Independent Password Changes
    const wnPwdRes = await srv.api('POST', '/api/user/password/change', {
      cookie: wnInitialLogin.cookie,
      body: { current_password: 'ownerpass1', new_password: 'wnNewPass!99' }
    });
    const wnOldPwdFail = await loginAs('Humax#WHT', 'ownerpass1');
    const wnNewPwdOk = await loginAs('Humax#WHT', 'wnNewPass!99');
    const mainOldPwdStillWorks = await loginAs('HUMAX#SMS', 'ownerpass1', MAIN_OWNER_SECRET);
    check('2a Changing Humax#WHT password affects ONLY Humax#WHT (HUMAX#SMS keeps old password)',
      wnPwdRes.status === 200 && wnPwdRes.data?.success === true &&
      !wnOldPwdFail.ok && wnNewPwdOk.ok && mainOldPwdStillWorks.ok
    );

    const mainPwdRes = await srv.api('POST', '/api/user/password/change', {
      cookie: mainWithCode.cookie,
      body: { current_password: 'ownerpass1', new_password: 'mainNewPass!88' }
    });
    const wnStillUsesOwnPwd = await loginAs('Humax#WHT', 'wnNewPass!99');
    const mainUsesNewPwd = await loginAs('HUMAX#SMS', 'mainNewPass!88', MAIN_OWNER_SECRET);
    check('2b Changing HUMAX#SMS password affects ONLY HUMAX#SMS (Humax#WHT keeps wnNewPass!99)',
      mainPwdRes.status === 200 && wnStillUsesOwnPwd.ok && mainUsesNewPwd.ok
    );

    // 3. Independent 2FA Lifecycle on Humax#WHT
    const wnSetup2fa = await srv.api('POST', '/api/user/2fa/setup', {
      cookie: wnNewPwdOk.cookie,
      body: { password: 'wnNewPass!99' }
    });
    const wnSecret = wnSetup2fa.data?.secret;
    const wnEnable2fa = await srv.api('POST', '/api/user/2fa/enable', {
      cookie: wnNewPwdOk.cookie,
      body: { code: generateCurrentTotp(wnSecret) }
    });
    const wnLoginNo2fa = await loginAs('Humax#WHT', 'wnNewPass!99');
    const wnLoginWith2fa = await loginAs('Humax#WHT', 'wnNewPass!99', wnSecret);
    const wnDisable2fa = await srv.api('POST', '/api/user/2fa/disable', {
      cookie: wnLoginWith2fa.cookie,
      body: { password: 'wnNewPass!99', code: generateCurrentTotp(wnSecret) }
    });
    const wnAfterDisable = await loginAs('Humax#WHT', 'wnNewPass!99');
    const main2faStillRequired = await loginAs('HUMAX#SMS', 'mainNewPass!88');
    check('3 Independent 2FA setup/enable/verify/disable on Humax#WHT leaves HUMAX#SMS 2FA untouched',
      wnSetup2fa.status === 200 && !!wnSecret && wnSecret !== MAIN_OWNER_SECRET &&
      wnEnable2fa.status === 200 && wnEnable2fa.data?.success === true &&
      !wnLoginNo2fa.ok && wnLoginNo2fa.res.data?.require_2fa === true &&
      wnLoginWith2fa.ok &&
      wnDisable2fa.status === 200 &&
      wnAfterDisable.ok &&
      !main2faStillRequired.ok && main2faStillRequired.res.data?.require_2fa === true
    );

    const mainC = mainUsesNewPwd.cookie;
    const wnC = wnAfterDisable.cookie;

    // 4. Cross-Scope 403 Enforcement & Endpoint Separation
    const [
      mainHitWnDash, mainHitWnConn, mainHitWnCyclePost, mainHitWnRanges, mainHitSmartPrev,
      wnHitVps, wnHitLoginPanels, wnHitCrApi, wnHitLamix, wnHitSettingsPut, wnHitMainRanges, wnHitAppLinks
    ] = await Promise.all([
      srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: mainC }),
      srv.api('GET', '/api/whitenoise-connections', { cookie: mainC }),
      srv.api('POST', '/api/monthly-cycle', { cookie: mainC, body: { start_day: 1 } }),
      srv.api('GET', '/api/numbers/sms-ranges?workspace=whitenoise', { cookie: mainC }),
      srv.api('GET', '/api/cdr2/logs', { cookie: mainC }),
      srv.api('GET', '/api/owner/vps-health', { cookie: wnC }),
      srv.api('GET', '/api/login-panels', { cookie: wnC }),
      srv.api('GET', '/api/cr-api-connections', { cookie: wnC }),
      srv.api('GET', '/api/lamix-connections', { cookie: wnC }),
      srv.api('PUT', '/api/settings', { cookie: wnC, body: { usd_to_pkr_rate: 290 } }),
      srv.api('GET', '/api/numbers/sms-ranges?workspace=main', { cookie: wnC }),
      srv.api('GET', '/api/app-links', { cookie: wnC })
    ]);
    check('4a Cross-scope 403 isolation: HUMAX#SMS blocked from WN/monthly-cycle; Humax#WHT blocked from Main-only endpoints',
      mainHitWnDash.status === 403 && mainHitWnConn.status === 403 && mainHitWnCyclePost.status === 403 &&
      mainHitWnRanges.status === 403 && mainHitSmartPrev.status === 403 &&
      wnHitVps.status === 403 && wnHitLoginPanels.status === 403 && wnHitCrApi.status === 403 &&
      wnHitLamix.status === 403 && wnHitSettingsPut.status === 403 && wnHitMainRanges.status === 403 && wnHitAppLinks.status === 403,
      `main=[${mainHitWnDash.status},${mainHitWnCyclePost.status},${mainHitWnRanges.status}] wn=[${wnHitVps.status},${wnHitLoginPanels.status},${wnHitSettingsPut.status},${wnHitMainRanges.status}]`
    );

    const wnSaveCycle = await srv.api('POST', '/api/monthly-cycle', { cookie: wnC, body: { start_date: '2026-10-01', hold_days: 5 } });
    check('4b Humax#WHT can save /api/monthly-cycle while HUMAX#SMS is blocked',
      wnSaveCycle.status === 200 && wnSaveCycle.data?.success === true
    );

    // 5. Data Isolation Across Ranges, Numbers (move-range, bulk-allocate, DELETE), Payouts, Notifications, Header-Feed
    const [mainNums, wnNums, mainMoveCross, wnMoveCross, mainDelCross, wnDelCross, mainPay, wnPay, mainFeed, wnFeed] = await Promise.all([
      srv.api('GET', '/api/numbers', { cookie: mainC }),
      srv.api('GET', '/api/numbers', { cookie: wnC }),
      srv.api('POST', '/api/numbers/move-range', { cookie: mainC, body: { number_ids: [201], target_range_id: 10 } }),
      srv.api('POST', '/api/numbers/move-range', { cookie: wnC, body: { number_ids: [101], target_range_id: 20 } }),
      srv.api('DELETE', '/api/numbers/201', { cookie: mainC }),
      srv.api('DELETE', '/api/numbers/101', { cookie: wnC }),
      srv.api('GET', '/api/payout-requests', { cookie: mainC }),
      srv.api('GET', '/api/payout-requests', { cookie: wnC }),
      srv.api('GET', '/api/notifications/header-feed', { cookie: mainC }),
      srv.api('GET', '/api/notifications/header-feed', { cookie: wnC })
    ]);
    const mainNumIds = (Array.isArray(mainNums.data?.data) ? mainNums.data.data : (Array.isArray(mainNums.data) ? mainNums.data : [])).map(x => Number(x.id));
    const wnNumIds = (Array.isArray(wnNums.data?.data) ? wnNums.data.data : (Array.isArray(wnNums.data) ? wnNums.data : [])).map(x => Number(x.id));
    const mainPayRows = Array.isArray(mainPay.data) ? mainPay.data : (Array.isArray(mainPay.data?.data) ? mainPay.data.data : []);
    const wnPayRows = Array.isArray(wnPay.data) ? wnPay.data : (Array.isArray(wnPay.data?.data) ? wnPay.data.data : []);
    check('5 Data strictly partitioned: Numbers, cross-scope move-range/DELETE 403, Payouts & Header-feed (latest_broadcast=null for WN)',
      mainNumIds.includes(101) && !mainNumIds.includes(201) &&
      wnNumIds.includes(201) && !wnNumIds.includes(101) &&
      mainMoveCross.status === 403 && wnMoveCross.status === 403 &&
      mainDelCross.status === 403 && wnDelCross.status === 403 &&
      mainPayRows.some(p => p.id === 1) && !mainPayRows.some(p => p.id === 2) &&
      wnPayRows.some(p => p.id === 2) && !wnPayRows.some(p => p.id === 1) &&
      mainFeed.data?.latest_broadcast?.title === 'Main Broadcast' &&
      wnFeed.data?.latest_broadcast === null &&
      !(wnFeed.data?.notifications || []).some(n => n.id === 1) &&
      (wnFeed.data?.notifications || []).some(n => n.id === 2) &&
      !(mainFeed.data?.notifications || []).some(n => n.id === 2),
      JSON.stringify({
        mainNumIds, wnNumIds,
        move: [mainMoveCross.status, wnMoveCross.status],
        del: [mainDelCross.status, wnDelCross.status],
        payM: mainPayRows.map(p => p.id), payW: wnPayRows.map(p => p.id),
        bcM: mainFeed.data?.latest_broadcast?.title, bcW: wnFeed.data?.latest_broadcast,
        notM: (mainFeed.data?.notifications || []).map(n => n.id),
        notW: (wnFeed.data?.notifications || []).map(n => n.id)
      })
    );

    // 6. Agent Field Isolation & Humax#WHT Whitenoise Toggle -> Agent & Client Access Unchanged
    const [mainAgents, wnAgents] = await Promise.all([
      srv.api('GET', '/api/agents', { cookie: mainC }),
      srv.api('GET', '/api/agents', { cookie: wnC })
    ]);
    const mainAg2 = (mainAgents.data?.data || mainAgents.data || []).find(a => a.id === 2);
    const wnAg1 = (wnAgents.data?.data || wnAgents.data || []).find(a => a.id === 1);
    check('6a GET /api/agents strips whitenoise_access from HUMAX#SMS and strips app_links_access/method_vault_access from Humax#WHT',
      mainAg2 && mainAg2.whitenoise_access === undefined && mainAg2.method_vault_access === true &&
      wnAg1 && wnAg1.whitenoise_access === false && wnAg1.app_links_access === undefined && wnAg1.method_vault_access === undefined
    );

    // HUMAX#SMS trying to overwrite whitenoise_access via PATCH /api/agents/2 must NOT alter it
    await srv.api('PATCH', '/api/agents/2', { cookie: mainC, body: { whitenoise_access: false, app_links_access: true } });
    // Humax#WHT granting whitenoise_access to ag_alpha (#1) via PATCH /api/agents/1
    const wnGrantAg1 = await srv.api('PATCH', '/api/agents/1', { cookie: wnC, body: { whitenoise_access: true } });
    const ag1Login = await loginAs('ag_alpha', 'agentpass1');
    const cl1Login = await loginAs('cl_alpha', 'clientpass1');
    const ag1WnSumAllowed = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: ag1Login.cookie });
    const cl1WnSumAllowed = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: cl1Login.cookie });

    // Humax#WHT revoking whitenoise_access from ag_alpha (#1) -> blocks Agent 1 & Client 1 immediately
    await srv.api('PATCH', '/api/agents/1', { cookie: wnC, body: { whitenoise_access: false } });
    const ag1WnSumRevoked = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: ag1Login.cookie });
    const cl1WnSumRevoked = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: cl1Login.cookie });
    const ag2Login = await loginAs('ag_beta', 'agentpass2');
    const ag2WnSumStillOk = await srv.api('GET', '/api/whitenoise/dashboard-summary', { cookie: ag2Login.cookie });

    check('6b Humax#WHT controls Agent whitenoise_access (propagates to Agent & Client); HUMAX#SMS PATCH preserves ag_beta whitenoise_access',
      wnGrantAg1.status === 200 &&
      ag1WnSumAllowed.status === 200 && cl1WnSumAllowed.status === 200 &&
      ag1WnSumRevoked.status === 403 && cl1WnSumRevoked.status === 403 &&
      ag2WnSumStillOk.status === 200
    );

    // 7. Static Frontend Verification: Zero Whitenoise strings in HUMAX#SMS sidebar, FX settings & VPS Health
    const ownerShellSrc = fs.readFileSync(path.resolve('humex-sms/static/js/owner-shell.js'), 'utf8');
    const ownerEngineSrc = fs.readFileSync(path.resolve('humex-sms/static/js/owner-engine.js'), 'utf8');
    const profileSecSrc = fs.readFileSync(path.resolve('humex-sms/static/js/shared-profile-security.js'), 'utf8');
    const mainMenu = ownerShellSrc.slice(ownerShellSrc.indexOf('const ZY_ADMIN_MENU = ['), ownerShellSrc.indexOf('const ZY_ADMIN_WN_MENU = ['));
    const wnMenu = ownerShellSrc.slice(ownerShellSrc.indexOf('const ZY_ADMIN_WN_MENU = ['), ownerShellSrc.indexOf('window.zyGetOwnerScope'));
    const vpsFnSlice = ownerShellSrc.slice(ownerShellSrc.indexOf('window.zyVpsRefreshNow'), ownerShellSrc.indexOf('window.zyVpsTriggerBackup'));
    const fxSlice = ownerEngineSrc.slice(ownerEngineSrc.indexOf('async function renderFxLimitsSettings'), ownerEngineSrc.indexOf('async function renderThemeSettings'));
    check('7 Frontend static audit: Main Owner UI contains ZERO Whitenoise text/links & Humax#WHT hides Rate PIN + HUMAX Panel link',
      !/whitenoise|wn-/i.test(mainMenu) &&
      !wnMenu.includes('ws-switch-main') &&
      wnMenu.includes("'my-profile'") &&
      wnMenu.includes("'notifications'") &&
      !/whitenoise/i.test(vpsFnSlice) &&
      !/whitenoise/i.test(fxSlice) &&
      profileSecSrc.includes("owner_scope") &&
      ownerEngineSrc.includes('toggleAgentWhitenoiseAccess')
    );

    const ok = summary('Dual Owner Portal');
    await srv.stop();
    fs.rmSync(dir, { recursive: true, force: true });
    process.exit(ok ? 0 : 1);
  } catch (err) {
    console.error('TEST CRASH:', err);
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    process.exit(1);
  }
})();
