import { createRequire } from 'node:module';
import { makeFixture, startServer, check, summary } from './lib.js';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

const PORT = 3521;

async function uploadMultipart(port, pathUrl, cookie, fieldName, filename, buffer) {
  const form = new FormData();
  form.append(fieldName, new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename);
  const res = await fetch(`http://127.0.0.1:${port}${pathUrl}`, {
    method: 'POST',
    headers: { Cookie: cookie },
    body: form
  });
  let body = null;
  try { body = await res.json(); } catch (_) {}
  return { status: res.status, body };
}

async function run() {
  // Seed 140 safe links to prove limit=1000 / 1500 works beyond old 100 cap
  const seededLinks = [];
  for (let i = 1; i <= 140; i++) {
    const isApp = i % 2 === 0;
    seededLinks.push({
      id: i,
      name: isApp ? `Test App ${i}` : `Test Site ${i}`,
      url: isApp
        ? `https://play.google.com/store/apps/details?id=com.test.app${i}`
        : `https://example-${i}.org/home`,
      category: isApp ? 'Messaging' : 'Portal',
      notes: '',
      visible: true,
      pinned_top: i <= 2,
      sort_order: i * 10,
      agent_id: null,
      created_by_role: 'owner',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
  }
  // Seed one legacy adult link so safety-scan can catch it
  seededLinks.push({
    id: 200,
    name: 'Legacy Adult Cam Site',
    url: 'https://live-adult-cams.example.com/chat',
    category: 'Social',
    notes: 'live sex chat 18+ only',
    visible: true,
    pinned_top: false,
    sort_order: 2000,
    agent_id: null,
    created_by_role: 'owner',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  });

  const dir = makeFixture({
    agents: [
      { id: 1, username: 'agent_one', name: 'Agent One', password: 'agentpass1', role: 'Agent', status: 'active', app_links_access: true }
    ],
    clients: [
      { id: 1, username: 'client_one', name: 'Client One', password: 'clientpass1', role: 'Client', agent_id: 1, status: 'active', app_links_access: true },
      { id: 2, username: 'client_two', name: 'Client Two', password: 'clientpass2', role: 'Client', agent_id: 1, status: 'active', app_links_access: true }
    ],
    app_links: seededLinks,
    agent_app_links: [
      { agent_id: 1, allowed_ids: [1, 2, 3, 4, 200], latest_ids: [1, 2], updated_at: new Date().toISOString() }
    ]
  });

  const srv = await startServer(dir, PORT);
  try {
    const owL = await srv.login('HUMAX#SMS', 'ownerpass1');
    const agL = await srv.login('agent_one', 'agentpass1');
    const cl1L = await srv.login('client_one', 'clientpass1');
    const cl2L = await srv.login('client_two', 'clientpass2');
    check('All roles log in cleanly', Boolean(owL.ok && agL.ok && cl1L.ok && cl2L.ok));

    const asUser = (cookie) => async (method, url, body) => {
      const r = await srv.api(method, url, { cookie, body });
      return { status: r.status, body: r.data };
    };
    const ow = asUser(owL.cookie);
    const ag = asUser(agL.cookie);
    const cl1 = asUser(cl1L.cookie);
    const cl2 = asUser(cl2L.cookie);

    // 1. Pagination limit=1000 & 1500
    const p1000 = await ow('GET', '/api/app-links?tab=all&limit=1000');
    check('Owner limit=1000 returns all 141 links without 100 cap',
      p1000.status === 200 && p1000.body?.limit === 1000 && p1000.body?.data?.length === 141 && p1000.body?.total_pages === 1,
      JSON.stringify({ limit: p1000.body?.limit, len: p1000.body?.data?.length, tp: p1000.body?.total_pages }));

    const p1500 = await ow('GET', '/api/app-links?tab=all&limit=1500');
    check('Owner limit=1500 accepted cleanly',
      p1500.status === 200 && p1500.body?.limit === 1500 && p1500.body?.data?.length === 141);

    // 2. Apps vs Websites separation & manual override
    const appsOnly = await ow('GET', '/api/app-links?tab=apps&limit=1000');
    const sitesOnly = await ow('GET', '/api/app-links?tab=websites&limit=1000');
    check('Auto-classifies 70 Apps and 71 Websites separately',
      appsOnly.status === 200 && appsOnly.body?.apps_count === 70 && appsOnly.body?.websites_count === 71 &&
      appsOnly.body?.data?.every(x => x.item_type === 'app') &&
      sitesOnly.body?.data?.every(x => x.item_type === 'website'),
      JSON.stringify({ apps: appsOnly.body?.apps_count, sites: sitesOnly.body?.websites_count }));

    const overrideAdd = await ow('POST', '/api/app-links', {
      name: 'Custom Web App',
      url: 'https://myportal.example.net/login',
      item_type: 'app',
      category: 'Tools'
    });
    check('Manual item_type="app" override respected on website URL',
      overrideAdd.status === 200 && overrideAdd.body?.data?.item_type === 'app' && !overrideAdd.body?.safety_blocked);

    // 3. Per-user Checked / Unchecked isolation
    const chk1 = await cl1('POST', '/api/app-links/check-toggle', { id: 2, checked: true });
    check('Client 1 marks App #2 Checked', chk1.status === 200 && chk1.body?.checked === true && chk1.body?.checked_count === 1);

    const cl1Apps = await cl1('GET', '/api/app-links?tab=apps&limit=100');
    const cl1Checked = await cl1('GET', '/api/app-links?tab=checked&limit=100');
    const cl2Apps = await cl2('GET', '/api/app-links?tab=apps&limit=100');
    check('Checked item leaves Client 1 active Apps tab and appears in Client 1 Checked tab',
      cl1Apps.body?.data?.every(x => x.id !== 2) &&
      cl1Checked.body?.checked_count === 1 &&
      cl1Checked.body?.data?.length === 1 &&
      cl1Checked.body.data[0].id === 2 &&
      cl1Checked.body.data[0].is_checked === true,
      JSON.stringify({ apps: cl1Apps.body?.data?.map(x => x.id), checked: cl1Checked.body?.data?.map(x => x.id) }));

    check('Client 2 Checked isolation: Client 2 still sees App #2 unchecked in Apps tab',
      cl2Apps.body?.data?.some(x => x.id === 2 && !x.is_checked) && cl2Apps.body?.checked_count === 0);

    const unchk1 = await cl1('POST', '/api/app-links/check-toggle', { id: 2, checked: false });
    const cl1AppsAfter = await cl1('GET', '/api/app-links?tab=apps&limit=100');
    check('Unchecking restores App #2 back to Client 1 active Apps tab',
      unchk1.status === 200 && cl1AppsAfter.body?.data?.some(x => x.id === 2) && cl1AppsAfter.body?.checked_count === 0);

    // 4. False-positive safety check (Essex, Classic, Analysis, Asset)
    const fpNames = [
      { name: 'Essex Bank', url: 'https://essexbank.co.uk', category: 'Banking' },
      { name: 'Classic Analysis Tool', url: 'https://analysis.example.org/assets', category: 'Analytics' },
      { name: 'Sussex Password Manager', url: 'https://sussex-pass.example.org', category: 'Security' }
    ];
    let fpOk = true;
    for (const item of fpNames) {
      const r = await ow('POST', '/api/app-links', item);
      if (r.status !== 200 || r.body?.safety_blocked) fpOk = false;
    }
    check('False positives (Essex, Analysis, Asset, Classic, Sussex, Password) are NOT flagged', fpOk);

    // 5. Auto adult/NSFW blocking on POST, Excel import, and safety-scan
    const adultTld = await ow('POST', '/api/app-links', {
      name: 'Bad TLD Site',
      url: 'https://example-videos.xxx/watch'
    });
    const adultDom = await ag('POST', '/api/app-links', {
      name: 'Some Tube',
      url: 'https://www.pornhub.com/video/123'
    });
    check('Adult TLD (.xxx) and known adult domain (pornhub.com) auto-blocked & hidden',
      adultTld.status === 200 && adultTld.body?.safety_blocked === true && adultTld.body?.data?.visible === false &&
      adultDom.status === 200 && adultDom.body?.safety_blocked === true && adultDom.body?.data?.visible === false,
      JSON.stringify({ tld: adultTld.body, dom: adultDom.body }));

    // Excel import with 1 safe + 1 adult
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Name', 'Link', 'Type', 'Category'],
      ['Safe App Excel', 'https://apps.apple.com/us/app/id123456', 'App', 'Utility'],
      ['Adult Excel Entry', 'https://free-sex-chat.example.net/live', 'Website', 'Adult']
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const imp = await uploadMultipart(PORT, '/api/app-links/import-excel', owL.cookie, 'file', 'links.xlsx', buf);
    check('Excel import classifies App and auto-blocks adult link',
      imp.status === 200 && imp.body?.added === 2 && imp.body?.blocked_adult === 1,
      JSON.stringify(imp.body));

    // Manual safety-scan catches legacy seeded adult item #200
    const scan = await ow('POST', '/api/app-links/safety-scan', { deep_check: false });
    check('Safety scan catches & auto-blocks legacy adult link #200',
      scan.status === 200 && scan.body?.newly_blocked === 1 && scan.body?.blocked_items?.[0]?.id === 200,
      JSON.stringify(scan.body));

    // Client must NEVER see blocked adult items OR blocked_adult_count
    const clAll = await cl1('GET', '/api/app-links?tab=all&limit=1000');
    const clBlockedTab = await cl1('GET', '/api/app-links?tab=blocked_adult&limit=1000');
    check('Client never sees blocked adult items or blocked_adult_count',
      clAll.body?.blocked_adult_count === undefined &&
      clBlockedTab.body?.blocked_adult_count === undefined &&
      clAll.body?.data?.every(x => x.id !== 200 && x.safety_status !== 'blocked_adult') &&
      clBlockedTab.body?.data?.every(x => x.id !== 200 && x.safety_status !== 'blocked_adult'));

    // Owner & Agent see Blocked Adult tab & notifications
    const owBlocked = await ow('GET', '/api/app-links?tab=blocked_adult&limit=100');
    const owNotifs = await ow('GET', '/api/notifications');
    const agNotifs = await ag('GET', '/api/notifications');
    const hasAdultNotif = (r) => {
      const arr = Array.isArray(r.body) ? r.body : (Array.isArray(r.body?.data) ? r.body.data : []);
      return arr.some(n => /adult|nsfw/i.test(String(n.title || '') + ' ' + String(n.message || '')));
    };
    check('Owner sees Blocked Adult items and both Owner & Agent receive instant alerts',
      owBlocked.body?.blocked_adult_count >= 3 && hasAdultNotif(owNotifs) && hasAdultNotif(agNotifs),
      JSON.stringify({ cnt: owBlocked.body?.blocked_adult_count, owN: hasAdultNotif(owNotifs), agN: hasAdultNotif(agNotifs) }));

    // Approve & Restore overrides adult block cleanly
    const approve = await ow('POST', `/api/app-links/${adultTld.body.data.id}/safety-action`, { action: 'approve' });
    const owAfterApprove = await ow('GET', '/api/app-links?tab=all&limit=1000');
    check('Owner Approve & Restore clears block and restores link to active list',
      approve.status === 200 && approve.body?.data?.safety_status === 'safe' &&
      approve.body?.data?.safety_override === true &&
      owAfterApprove.body?.data?.some(x => x.id === adultTld.body.data.id));

    // Delete prunes ID from checks
    await cl1('POST', '/api/app-links/check-toggle', { id: overrideAdd.body.data.id, checked: true });
    await ow('DELETE', `/api/app-links/${overrideAdd.body.data.id}`);
    const cl1ChkAfterDel = await cl1('GET', '/api/app-links?tab=checked&limit=100');
    check('Deleting a link removes it from per-user Checked tab cleanly',
      cl1ChkAfterDel.body?.data?.every(x => x.id !== overrideAdd.body.data.id));

    return summary('app-links-upgrade');
  } finally {
    await srv.stop();
  }
}

run().catch(err => { console.error(err); process.exit(1); });
