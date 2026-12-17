import assert from 'assert';
import fs from 'fs';
import vm from 'vm';
import { makeFixture, startServer, check, summary, ROOT, path } from './lib.js';

const PORT = 3494;

// Load pure helper functions from server.js without starting HTTP server
function loadServerHelpers() {
  const src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  const extract = (fnName) => {
    const start = src.indexOf(`function ${fnName}(`);
    assert(start !== -1, `Could not find ${fnName}`);
    const nl = src.indexOf('\n}', start);
    assert(nl !== -1, `Could not find closing brace for ${fnName}`);
    return src.slice(start, nl + 2);
  };
  const snippet = [
    extract('looksLikeCrApiPhone'),
    extract('decodeHtmlEntities'),
    'function extractCrApiRate() { return undefined; }',
    extract('parseCrApiRow'),
    extract('isResellerMdrCrApi'),
    extract('fmtCrSqlDateTime'),
    extract('buildCrApiPollUrl')
  ].join('\n\n');
  const sandbox = { URL, Date, Math, Number, String, Array, Map, Set, RegExp, encodeURIComponent };
  vm.createContext(sandbox);
  vm.runInContext(snippet, sandbox);
  return sandbox;
}

async function run() {
  const h = loadServerHelpers();

  // 1. Auto-detection checks (existing vs MDR)
  check('Standard CR API URL stays standard (isResellerMdrCrApi=false)',
    h.isResellerMdrCrApi('https://humaxsms.com/api/viewstats') === false &&
    h.isResellerMdrCrApi({ panel_url: 'https://panel.example.com/crapi/v1', api_style: 'auto' }) === false);

  check('MOAPI-Purple mdr.php URL auto-detects as MDR (isResellerMdrCrApi=true)',
    h.isResellerMdrCrApi('http://137.74.1.203/crapi/reseller/mdr.php') === true &&
    h.isResellerMdrCrApi({ panel_url: 'http://137.74.1.203/crapi/reseller/mdr.php', api_style: 'auto' }) === true);

  check('Explicit api_style override works in both directions',
    h.isResellerMdrCrApi({ panel_url: 'https://custom.example.com/sms.php', api_style: 'mdr' }) === true &&
    h.isResellerMdrCrApi({ panel_url: 'http://137.74.1.203/crapi/reseller/mdr.php', api_style: 'standard' }) === false);

  // 2. URL builder checks (existing standard CR API unchanged vs MDR parameters)
  const stdNormal = h.buildCrApiPollUrl('https://humaxsms.com/api/viewstats', 'tok123', {
    recordsLimit: 2000,
    backfill: false,
    tzOffsetMinutes: 0,
    mdrMode: false
  });
  check('Standard CR API normal URL unchanged (token + records=2000, no dt1/fromdate)',
    stdNormal === 'https://humaxsms.com/api/viewstats?token=tok123&records=2000',
    stdNormal);

  const stdBackfill = h.buildCrApiPollUrl('https://humaxsms.com/api/viewstats', 'tok123', {
    recordsLimit: 5000,
    backfill: true,
    tzOffsetMinutes: 300,
    mdrMode: false
  });
  check('Standard CR API backfill URL still uses dt1/dt2 & records=5000',
    stdBackfill.includes('records=5000') && stdBackfill.includes('dt1=') && stdBackfill.includes('dt2=') && !stdBackfill.includes('fromdate='),
    stdBackfill);

  const mdrPoll = h.buildCrApiPollUrl('http://137.74.1.203/crapi/reseller/mdr.php', 'QlBUQUNSfkJYUUYQS', {
    recordsLimit: 2000,
    backfill: false,
    tzOffsetMinutes: 0,
    mdrMode: true
  });
  const mdrUrl = new URL(mdrPoll);
  check('MDR URL includes token, URL-encoded fromdate/todate (YYYY-MM-DD HH:MM:SS), searchnumber, searchcli, and caps records at 200',
    mdrUrl.searchParams.get('token') === 'QlBUQUNSfkJYUUYQS' &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(mdrUrl.searchParams.get('fromdate') || '') &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(mdrUrl.searchParams.get('todate') || '') &&
    mdrUrl.searchParams.get('searchnumber') === '' &&
    mdrUrl.searchParams.get('searchcli') === '' &&
    mdrUrl.searchParams.get('records') === '200',
    mdrPoll);

  // 3. Row parsing checks (MOAPI-Purple PDF page 2 exact sample payload)
  const pdfRows = [
    {
      datetime: '2025-11-16 12:44:58',
      number: '38651423840',
      cli: 'NOTICE',
      message: 'Your One Time Password (OTP) is 443703'
    },
    {
      datetime: '2025-11-16 12:44:13',
      number: '96170251270',
      cli: 'Careem',
      message: '&lt;#&gt; Your code is 3278. NEVER share this with anyone. Careem will never call and ask for this code, don\'t give it to anyone. O4vqIudmVBv'
    }
  ];
  const parsedStd = h.parseCrApiRow(pdfRows[1]);
  const parsedMdr = h.parseCrApiRow(pdfRows[1], { decodeHtml: true });
  check('parseCrApiRow preserves exact legacy output without decodeHtml and decodes &lt;#&gt; -> <#> with decodeHtml',
    parsedStd.msg.startsWith('&lt;#&gt;') &&
    parsedMdr.dt === '2025-11-16 12:44:13' &&
    parsedMdr.num === '96170251270' &&
    parsedMdr.cli === 'Careem' &&
    parsedMdr.msg.startsWith('<#> Your code is 3278.'),
    JSON.stringify(parsedMdr));

  // 4. Live Server HTTP API checks (Standard vs MDR CR API connection persistence)
  const dir = makeFixture({ cr_api_connections: [] });
  const srv = await startServer(dir, PORT);
  try {
    const owLogin = await srv.login('HUMAX#SMS', 'ownerpass1');
    check('Owner login succeeded', owLogin.ok);
    const ow = (m, u, b) => srv.api(m, u, { cookie: owLogin.cookie, body: b });

    const addStd = await ow('POST', '/api/cr-api-connections', {
      panel_name: 'Existing Style CR API',
      panel_url: 'https://panel.example.invalid/api/viewstats',
      token: 'std_tok_123456',
      active: false
    });
    check('Standard CR API connection created with is_mdr_api=false & limit 2000',
      addStd.status === 200 && addStd.data?.is_mdr_api === false && addStd.data?.last_fetch_limit === 2000 && addStd.data?.api_style === 'auto',
      JSON.stringify(addStd.data));

    const addMdr = await ow('POST', '/api/cr-api-connections', {
      panel_name: 'MOAPI Purple',
      panel_url: 'http://137.74.1.203/crapi/reseller/mdr.php',
      token: 'QlBUQUNSfkJYUUYQS',
      active: false
    });
    check('MOAPI-Purple mdr.php connection created with is_mdr_api=true & limit 200',
      addMdr.status === 200 && addMdr.data?.is_mdr_api === true && addMdr.data?.last_fetch_limit === 200 && addMdr.data?.api_style === 'auto',
      JSON.stringify(addMdr.data));

    const patchMdr = await ow('PATCH', `/api/cr-api-connections/${addStd.data.id}`, { api_style: 'mdr' });
    check('PATCH api_style switches connection mode cleanly',
      patchMdr.status === 200 && patchMdr.data?.api_style === 'mdr' && patchMdr.data?.is_mdr_api === true,
      JSON.stringify(patchMdr.data));
  } finally {
    await srv.stop();
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
  }

  if (!summary('CR API & Reseller MDR Tests')) process.exit(1);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
