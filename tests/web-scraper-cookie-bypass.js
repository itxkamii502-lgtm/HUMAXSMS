import vm from 'vm';
import { check, summary, makeFixture, startServer, readJson, fs, path, ROOT } from './lib.js';

function extractServerHelpers() {
  const src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf-8');
  const extractFn = (name) => {
    const start = src.indexOf(`function ${name}(`);
    if (start === -1) throw new Error(`Missing helper: ${name}`);
    let braceDepth = 0;
    let inBody = false;
    for (let i = start; i < src.length; i++) {
      const ch = src[i];
      if (ch === '{') {
        braceDepth++;
        inBody = true;
      } else if (ch === '}') {
        braceDepth--;
        if (inBody && braceDepth === 0) return src.slice(start, i + 1);
      }
    }
    throw new Error(`Unterminated helper: ${name}`);
  };
  const context = {
    URL,
    decodeHtmlEntities: s => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'),
    assertSafeExternalUrl: u => String(u),
    console
  };
  const code = [
    extractFn('parseHtmlTagAttrs'),
    extractFn('sanitizeCookieHeaderInput'),
    extractFn('solveMathExprText'),
    extractFn('detectAntiBotChallenge'),
    extractFn('extractHtmlClientRedirect'),
    extractFn('extractLoginFormDetails'),
    extractFn('discoverSameOriginAjaxConfig')
  ].join('\n');
  vm.runInNewContext(code, context);
  return context;
}

async function run() {
  const h = extractServerHelpers();

  // 1. Unit checks for scraper helpers
  check(
    'sanitizeCookieHeaderInput strips Cookie: prefix, quotes, CR/LF and cookie attributes',
    h.sanitizeCookieHeaderInput('"Cookie: PHPSESSID=sess123; Path=/; HttpOnly\r\n_cfuvid=cf999; SameSite=Lax; Secure"') === 'PHPSESSID=sess123; _cfuvid=cf999'
  );
  check(
    'solveMathExprText ignores script/comment math & dates and solves form math captcha',
    h.solveMathExprText('<!-- 1 + 1 --><script>var x = 9 + 9;</script><span>12/06/2026</span><label>Solve: seven plus 8 = ?</label>') === '15'
  );
  check(
    'detectAntiBotChallenge ignores commented-out g-recaptcha snippet',
    h.detectAntiBotChallenge('<!-- <div class="g-recaptcha" data-sitekey="abc"></div> --><form><input name="user"><input type="password" name="pass"></form>') === ''
  );
  check(
    'detectAntiBotChallenge catches active Google reCAPTCHA widget',
    /reCAPTCHA/i.test(h.detectAntiBotChallenge('<form><div class="g-recaptcha" data-sitekey="6LcFakeSiteKey"></div></form>'))
  );
  check(
    'detectAntiBotChallenge catches Cloudflare Turnstile challenge',
    /Cloudflare/i.test(h.detectAntiBotChallenge('<div class="cf-turnstile" data-sitekey="0x4AAA"></div>'))
  );
  check(
    'extractHtmlClientRedirect resolves same-origin meta/JS redirect cleanly',
    h.extractHtmlClientRedirect('<script>window.location.href="/ints/agent/SMSCDRStats";</script>', 'https://example-panel.test/ints/login') === 'https://example-panel.test/ints/agent/SMSCDRStats'
  );
  const parsedForm = h.extractLoginFormDetails(
    '<form method="POST" action="do_login.php"><p>Date 2026-12-06</p><input name="username"><input type="password" name="password"><label>Verify 4 + 9 = ?</label><input name="capt"><button type="submit" name="login_btn" value="SignIn">Login</button></form>',
    'https://example-panel.test/ints/login',
    'https://example-panel.test/ints/login'
  );
  check(
    'extractLoginFormDetails captures submit button and exact context math captcha despite dates',
    parsedForm.submitField === 'login_btn' && parsedForm.submitValue === 'SignIn' && parsedForm.captchaField === 'capt' && parsedForm.captchaAnswer === '13',
    JSON.stringify(parsedForm)
  );
  const intsAjax = h.discoverSameOriginAjaxConfig(
    '<script>$("#dt").dataTable({ "bProcessing": true, "sAjaxSource": "res/data_smscdr.php" });</script>',
    'https://example-panel.test/ints/agent/SMSCDRStats'
  );
  check(
    'discoverSameOriginAjaxConfig resolves Ints sAjaxSource DataTables feed',
    Boolean(intsAjax && intsAjax.url === 'https://example-panel.test/ints/agent/res/data_smscdr.php' && intsAjax.isDataTable === true && intsAjax.method === 'GET'),
    JSON.stringify(intsAjax)
  );
  const postAjax = h.discoverSameOriginAjaxConfig(
    '<script>$("#dt").DataTable({ ajax: { url: "/api/smscdr", type: "POST" } });</script>',
    'https://example-panel.test/cdr'
  );
  check(
    'discoverSameOriginAjaxConfig detects POST method on DataTables ajax object',
    Boolean(postAjax && postAjax.url === 'https://example-panel.test/api/smscdr' && postAjax.method === 'POST'),
    JSON.stringify(postAjax)
  );

  // 2. API tests against live isolated server
  const dir = makeFixture();
  const srv = await startServer(dir, 3917);
  try {
    const owner = await srv.login('Kamran_Bhatti', 'ownerpass1');
    check('Owner login succeeds', owner.ok);

    // Reject panel without password or cookie
    const badAdd = await srv.api('POST', '/api/login-panels', {
      cookie: owner.cookie,
      body: {
        name: 'NoAuth Panel',
        username: 'tester',
        panel_url: 'https://panel.example.com/login',
        data_url: 'https://panel.example.com/cdr'
      }
    });
    check('POST /api/login-panels requires password or session_cookie', badAdd.status === 400);

    // Add panel using session_cookie (even without password)
    const addRes = await srv.api('POST', '/api/login-panels', {
      cookie: owner.cookie,
      body: {
        name: 'CORE SMS Cookie Test',
        username: 'Kamran_bhatti',
        session_cookie: 'Cookie: PHPSESSID=abc123; Path=/; HttpOnly\ncf_clearance=xyz789; Secure',
        panel_url: 'https://core-sms.example.com/ints/login',
        data_url: 'https://core-sms.example.com/ints/agent/SMSCDRStats',
        interval: 15
      }
    });
    check('POST /api/login-panels accepts session_cookie without password', addRes.status === 200 && Boolean(addRes.data?.id));
    check(
      'POST /api/login-panels redacts session_cookie & password and sets has_session_cookie=true',
      addRes.data?.session_cookie === undefined && addRes.data?.password === undefined && addRes.data?.has_session_cookie === true && addRes.data?.has_password === false
    );

    const listRes = await srv.api('GET', '/api/login-panels', { cookie: owner.cookie });
    const created = (listRes.data?.data || []).find(p => p.id === addRes.data?.id);
    check(
      'GET /api/login-panels exposes has_session_cookie without leaking cookie string',
      Boolean(created && created.has_session_cookie === true && created.session_cookie === undefined && created.password === undefined)
    );

    const dbPanels = readJson(dir, 'login_panels');
    const dbRow = dbPanels.find(p => p.id === addRes.data?.id);
    check(
      'Persisted login_panels.json stores sanitized cookie header',
      dbRow?.session_cookie === 'PHPSESSID=abc123; cf_clearance=xyz789',
      dbRow?.session_cookie
    );

    // Seed last_error and update cookie via PATCH -> clears last_error
    dbPanels[0].last_error = 'Google reCAPTCHA / hCaptcha is enabled on this login page';
    fs.writeFileSync(path.join(dir, 'login_panels.json'), JSON.stringify(dbPanels));
    const patchRes = await srv.api('PATCH', `/api/login-panels/${addRes.data.id}`, {
      cookie: owner.cookie,
      body: { session_cookie: 'PHPSESSID=refreshed999' }
    });
    check(
      'PATCH /api/login-panels/:id updates cookie, clears last_error, and redacts cookie',
      patchRes.status === 200 && patchRes.data?.last_error === '' && patchRes.data?.has_session_cookie === true && patchRes.data?.session_cookie === undefined
    );

    const clearRes = await srv.api('PATCH', `/api/login-panels/${addRes.data.id}`, {
      cookie: owner.cookie,
      body: { clear_session_cookie: true }
    });
    check(
      'PATCH /api/login-panels/:id supports clear_session_cookie=true',
      clearRes.status === 200 && clearRes.data?.has_session_cookie === false && readJson(dir, 'login_panels')[0]?.session_cookie === ''
    );

    // 3. Frontend UI wiring check
    const modalJs = fs.readFileSync(path.join(ROOT, 'humex-sms', 'static', 'js', 'shared-login-modal.js'), 'utf-8');
    check(
      'shared-login-modal.js keeps primary Username/Password UI clean and tucks optional cookie into Advanced Bypass',
      modalJs.includes('isLpCaptchaOrCookieError') &&
      modalJs.includes('buildLoginPanelTableHtml') &&
      modalJs.includes('id="lp-adv-details"') &&
      modalJs.includes('id="lp-cookie"') &&
      modalJs.includes('id="lp-clear-cookie"') &&
      modalJs.includes('Advanced Bypass') &&
      modalJs.includes('Cookie Auth')
    );
  } finally {
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }

  const ok = summary('Web Scraper Anti-Bot & Cookie Bypass');
  process.exit(ok ? 0 : 1);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
