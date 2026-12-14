// End-to-end integration test for Whitenoise Portal Same-Origin Reverse Proxy & Cookie Jar
import http from 'http';
import { check, summary, makeFixture, startServer, fs } from './lib.js';

function startMockExternalPanel() {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    const cookieHdr = String(req.headers.cookie || '');
    const authed = cookieHdr.includes('ext_sid=ok123');

    if (req.method === 'GET' && u.pathname === '/login') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Frame-Options': 'SAMEORIGIN',
        'Content-Security-Policy': "frame-ancestors 'self'"
      });
      res.end('<html><head><title>Ext Login</title></head><body><form action="/login" method="POST"><input name="u"><button>Go</button></form></body></html>');
      return;
    }

    if (req.method === 'POST' && u.pathname === '/login') {
      let body = '';
      req.on('data', c => { body += c; });
      req.on('end', () => {
        if (body.includes('user=demo') && body.includes('pass=secret')) {
          res.writeHead(302, {
            'Set-Cookie': 'ext_sid=ok123; Path=/; HttpOnly; SameSite=Lax',
            'Location': '/dashboard'
          });
          res.end();
        } else {
          res.writeHead(302, { 'Location': '/login?err=1' });
          res.end();
        }
      });
      return;
    }

    if (req.method === 'GET' && u.pathname === '/dashboard') {
      if (!authed) {
        res.writeHead(302, { 'Location': '/login' });
        res.end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Frame-Options': 'DENY'
      });
      res.end('<html><head><title>Ext Dashboard</title></head><body><h1>Welcome Portal Dashboard</h1><a href="/numbers">Numbers</a><a href="https://evil.com/search">Ext</a><a href="/logout">Out</a></body></html>');
      return;
    }

    if (req.method === 'GET' && u.pathname === '/numbers') {
      if (!authed) {
        res.writeHead(302, { 'Location': '/login' });
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html><head><title>Ext Numbers</title></head><body><h2>Portal Numbers Subpage</h2></body></html>');
      return;
    }

    if (req.method === 'GET' && u.pathname === '/api/data') {
      if (!authed) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unauthorized' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, user: 'portal_member' }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  });

  return new Promise((resolve) => {
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        stop: () => new Promise(r => srv.close(r))
      });
    });
  });
}

(async () => {
  const nowIso = new Date().toISOString();
  const dir = makeFixture({
    agents: [
      { id: 1, username: 'wn_agent', password: 'agentpass1', role: 'Agent', status: 'active', balance: 0, whitenoise_access: true, created: nowIso }
    ],
    clients: [
      { id: 1, username: 'wn_client', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', balance: 0, balance_pkr: 0, whitenoise_access: true, created: nowIso }
    ]
  });

  const ext = await startMockExternalPanel();
  const srv = await startServer(dir, 3451, { ALLOW_LOCAL_WN_PROXY_TEST: '1', HUMEX_SKIP_ASSET_WARM: '1' });

  try {
    const wnAgent = await srv.login('wn_agent', 'agentpass1');
    const wnClient = await srv.login('wn_client', 'clientpass1');
    check('Agent & Client logged in', wnAgent.ok && wnClient.ok);

    const saveUrl = await srv.api('PUT', '/api/whitenoise/portal', {
      cookie: wnAgent.cookie,
      body: { url: `${ext.url}/login` }
    });
    check('Agent saved mock portal URL', saveUrl.status === 200);

    // 1. Entry URL redirects cleanly to /wn-portal-proxy/login
    const entryHit = await fetch(`${srv.base}/wn-portal-proxy/`, {
      redirect: 'manual',
      headers: { Cookie: wnClient.cookie }
    });
    check('Entry /wn-portal-proxy/ redirects to /wn-portal-proxy/login',
      entryHit.status === 302 && entryHit.headers.get('location') === '/wn-portal-proxy/login'
    );

    // 2. Proxied login page strips X-Frame-Options/CSP, injects storage shim, rewrites form action
    const loginHtmlRes = await fetch(`${srv.base}/wn-portal-proxy/login`, {
      headers: { Cookie: wnClient.cookie }
    });
    const loginHtml = await loginHtmlRes.text();
    check('Proxied login HTML strips X-Frame-Options/CSP and injects isolation shim + proxied action',
      loginHtmlRes.status === 200 &&
      !loginHtmlRes.headers.get('x-frame-options') &&
      !loginHtmlRes.headers.get('content-security-policy') &&
      loginHtml.includes('data-wn-portal-shim="1"') &&
      loginHtml.includes('action="/wn-portal-proxy/login"')
    );

    // 3. Submitting login POST stores upstream HttpOnly/SameSite=Lax cookie in jar & redirects 302 to /wn-portal-proxy/dashboard
    const postLoginRes = await fetch(`${srv.base}/wn-portal-proxy/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        Cookie: wnClient.cookie,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'user=demo&pass=secret'
    });
    check('POST /wn-portal-proxy/login redirects after login to /wn-portal-proxy/dashboard without leaking upstream cookies',
      postLoginRes.status === 302 &&
      postLoginRes.headers.get('location') === '/wn-portal-proxy/dashboard' &&
      !(postLoginRes.headers.getSetCookie ? postLoginRes.headers.getSetCookie().join('') : '').includes('ext_sid=')
    );

    // 4. Following redirect loads authenticated Dashboard using server cookie jar
    const dashRes = await fetch(`${srv.base}/wn-portal-proxy/dashboard`, {
      redirect: 'manual',
      headers: { Cookie: wnClient.cookie }
    });
    const dashHtml = await dashRes.text();
    check('Proxied /wn-portal-proxy/dashboard renders authenticated content (no stuck login)',
      dashRes.status === 200 &&
      !dashRes.headers.get('x-frame-options') &&
      dashHtml.includes('Welcome Portal Dashboard')
    );

    // 5. Re-opening /wn-portal-proxy/ automatically resumes at /wn-portal-proxy/dashboard
    const resumeHit = await fetch(`${srv.base}/wn-portal-proxy/`, {
      redirect: 'manual',
      headers: { Cookie: wnClient.cookie }
    });
    check('Re-opening /wn-portal-proxy/ automatically redirects logged-in user straight to /wn-portal-proxy/dashboard',
      resumeHit.status === 302 && resumeHit.headers.get('location') === '/wn-portal-proxy/dashboard'
    );

    // 6. Agent remains unauthenticated (strict per-user cookie jar isolation)
    const agentEntry = await fetch(`${srv.base}/wn-portal-proxy/`, {
      redirect: 'manual',
      headers: { Cookie: wnAgent.cookie }
    });
    check('Per-user cookie jar isolation: Agent is NOT logged into Client session',
      agentEntry.status === 302 && agentEntry.headers.get('location') === '/wn-portal-proxy/login'
    );

    // 7. Referer fallback routes non-prefixed AJAX calls from inside iframe cleanly
    const ajaxFallback = await fetch(`${srv.base}/api/data`, {
      headers: {
        Cookie: wnClient.cookie,
        Referer: `${srv.base}/wn-portal-proxy/dashboard`
      }
    });
    const ajaxJson = await ajaxFallback.json();
    check('Referer fallback routes /api/data with jar cookie and returns upstream JSON',
      ajaxFallback.status === 200 && ajaxJson.ok === true && ajaxJson.user === 'portal_member'
    );

    // 8. Reset-session clears cookie jar back to /login
    const resetRes = await srv.api('POST', '/api/whitenoise/portal/reset-session', { cookie: wnClient.cookie });
    const afterReset = await fetch(`${srv.base}/wn-portal-proxy/`, {
      redirect: 'manual',
      headers: { Cookie: wnClient.cookie }
    });
    check('Reset-session clears portal cookie jar back to /wn-portal-proxy/login',
      resetRes.status === 200 &&
      afterReset.status === 302 &&
      afterReset.headers.get('location') === '/wn-portal-proxy/login',
      `reset=${resetRes.status} after=${afterReset.status} loc=${afterReset.headers.get('location')}`
    );

    // 9. Off-site client_url is strictly rejected; same-site client_url + shared_agent mode logs Client in automatically when Agent logs in
    const badClientUrl = await srv.api('PUT', '/api/whitenoise/portal', {
      cookie: wnAgent.cookie,
      body: { url: `${ext.url}/login`, client_url: 'https://evil.com/steal', auth_mode: 'shared_agent' }
    });
    check('Off-site client_url is rejected (400)', badClientUrl.status === 400);

    const goodSharedCfg = await srv.api('PUT', '/api/whitenoise/portal', {
      cookie: wnAgent.cookie,
      body: { url: `${ext.url}/login`, client_url: `${ext.url}/numbers`, auth_mode: 'shared_agent' }
    });
    check('Same-site client_url & shared_agent mode save cleanly', goodSharedCfg.status === 200 && goodSharedCfg.data?.client_url === `${ext.url}/numbers`);

    // Agent logs into the website once
    const agentLoginRes = await fetch(`${srv.base}/wn-portal-proxy/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: { Cookie: wnAgent.cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'user=demo&pass=secret'
    });
    check('Agent login succeeds and redirects to dashboard', agentLoginRes.status === 302 && agentLoginRes.headers.get('location') === '/wn-portal-proxy/dashboard');

    // Client opens /wn-portal-proxy/ -> jumps straight to Client redirect page (/numbers) already logged in via Agent session!
    const clientAutoEntry = await fetch(`${srv.base}/wn-portal-proxy/`, {
      redirect: 'manual',
      headers: { Cookie: wnClient.cookie }
    });
    const clientAutoPage = await fetch(`${srv.base}/wn-portal-proxy/numbers`, {
      redirect: 'manual',
      headers: { Cookie: wnClient.cookie }
    });
    const clientAutoHtml = await clientAutoPage.text();
    check('Client auto-opens on same-site redirect page already logged in via Agent session',
      clientAutoEntry.status === 302 &&
      clientAutoEntry.headers.get('location') === '/wn-portal-proxy/numbers' &&
      clientAutoPage.status === 200 &&
      clientAutoHtml.includes('Portal Numbers Subpage')
    );

    // External navigation link inside proxied HTML is locked out; Client cannot reset Agent shared session
    const clientDashCheck = await fetch(`${srv.base}/wn-portal-proxy/dashboard`, { headers: { Cookie: wnClient.cookie } });
    const clientDashHtml = await clientDashCheck.text();
    const clientResetBlocked = await srv.api('POST', '/api/whitenoise/portal/reset-session', { cookie: wnClient.cookie });
    check('External links locked out in proxied HTML & Client blocked from wiping Agent shared session',
      clientDashHtml.includes('href="#wn-blocked-external"') &&
      clientDashHtml.includes('href="/wn-portal-proxy/numbers"') &&
      clientResetBlocked.status === 403
    );

    const ok = summary('Whitenoise Portal Reverse Proxy');
    await srv.stop();
    await ext.stop();
    fs.rmSync(dir, { recursive: true, force: true });
    process.exit(ok ? 0 : 1);
  } catch (err) {
    console.error('TEST CRASH:', err);
    await srv.stop();
    await ext.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
    process.exit(1);
  }
})();
