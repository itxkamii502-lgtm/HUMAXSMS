import fs from 'fs';
import path from 'path';
import vm from 'vm';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;

function check(name, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`PASS: ${name}`);
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. Shell scroll preservation checks
for (const shell of [
  'humex-sms/static/js/owner-shell.js',
  'humex-sms/static/js/agent-shell.js',
  'humex-sms/static/js/client-shell.js',
]) {
  const src = read(shell);
  check(
    `${path.basename(shell)} guards scrollTo(0) on same-page / preserve-scroll`,
    src.includes('__ZY_PRESERVE_SCROLL__') && src.includes('_zyLastRenderedPage')
  );
}

// 2. CSS styles check
const css = read('humex-sms/static/css/humex-panel.css');
check('CSS contains #zy-top-sync-bar', css.includes('#zy-top-sync-bar'));
check('CSS contains .is-zy-syncing & .zy-row-removing', css.includes('.is-zy-syncing') && css.includes('.zy-row-removing'));
check('CSS contains .zy-btn-mini-spin', css.includes('.zy-btn-mini-spin'));

// 3. ZyInstantUi export & runtime unit test in isolated VM
const uiKit = read('humex-sms/static/js/shared-ui-kit.js');
const startIdx = uiKit.indexOf('(function initZyInstantUi()');
check('shared-ui-kit.js defines initZyInstantUi', startIdx !== -1);

if (startIdx !== -1) {
  const endMarker = '})();';
  const endIdx = uiKit.indexOf(endMarker, startIdx);
  const snippet = uiKit.slice(startIdx, endIdx + endMarker.length);

  let sessData = { role: 'agent', id: 10, owner_scope: 'main' };
  let wsMode = 'main';
  const attrs = new Map();
  const mockBtn = {
    getAttribute: (k) => attrs.get(k) ?? null,
    setAttribute: (k, v) => attrs.set(k, v),
    matches: () => false,
    classList: { add() {}, remove() {}, toggle() {} },
    isConnected: true,
    innerHTML: 'Save',
    disabled: false,
  };
  const mockDoc = {
    readyState: 'complete',
    body: { appendChild() {}, tagName: 'BODY' },
    activeElement: null,
    documentElement: null,
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: (sel) => (sel === 'button[onclick]:not([type])' ? [mockBtn] : []),
    addEventListener: () => {},
    createElement: () => ({ id: '', setAttribute() {}, classList: { add() {}, remove() {} } }),
  };
  const mockWindow = {
    scrollX: 0,
    scrollY: 120,
    pageXOffset: 0,
    pageYOffset: 120,
    scrollTo(x, y) { this.scrollX = x; this.scrollY = y; },
    getComputedStyle: () => ({ display: 'none' }),
    ZyWorkspace: { isWhitenoise: () => wsMode === 'whitenoise' },
    zyGetOwnerScope: () => sessData.owner_scope,
    toast: () => {},
  };

  const sandbox = {
    window: mockWindow,
    document: mockDoc,
    sessionStorage: { getItem: (k) => (k === 'admin_user' ? JSON.stringify(sessData) : null) },
    requestAnimationFrame: (fn) => fn(),
    setTimeout,
    clearTimeout,
    console,
    MutationObserver: undefined,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(snippet, sandbox);

  const ui = mockWindow.ZyInstantUi;
  check('ZyInstantUi exports required API', [
    'startSyncBar', 'stopSyncBar', 'captureScroll', 'restoreScroll',
    'preserveScroll', 'refreshKeepContent', 'patchRowOut', 'withRowAction',
    'isUserEditingOrModalOpen', 'enforceButtonTypes', 'swrGet', 'clearCache',
  ].every((k) => typeof ui?.[k] === 'function'));

  check('enforceButtonTypes adds type="button"', attrs.get('type') === 'button');

  // Test SWR scope isolation & LRU cap (max 12)
  (async () => {
    let calls = 0;
    const r1 = await ui.swrGet('links:1', async () => ({ v: ++calls }));
    const r2 = await ui.swrGet('links:1', async () => ({ v: ++calls }));
    check('SWR returns cached value on repeat within same scope', r1.data.v === 1 && r2.data.v === 1 && r2.fromCache === true);

    sessData = { role: 'agent', id: 11, owner_scope: 'main' };
    const r3 = await ui.swrGet('links:1', async () => ({ v: ++calls }));
    check('SWR isolates cache across user IDs', r3.data.v === 2 && r3.fromCache === false);

    wsMode = 'whitenoise';
    const r4 = await ui.swrGet('links:1', async () => ({ v: ++calls }));
    check('SWR isolates cache across workspaces', r4.data.v === 3 && r4.fromCache === false);

    sessData = { role: 'owner', id: 1, owner_scope: 'whitenoise' };
    const r5 = await ui.swrGet('links:1', async () => ({ v: ++calls }));
    check('SWR isolates cache across roles/owner_scope', r5.data.v === 4 && r5.fromCache === false);

    // Fill past LRU cap of 12
    for (let i = 0; i < 15; i++) {
      await ui.swrGet(`lru:${i}`, async () => ({ i }));
    }
    const afterEvict = await ui.swrGet('links:1', async () => ({ v: ++calls }));
    check('SWR enforces LRU max 12 eviction', afterEvict.fromCache === false && afterEvict.data.v === 5);

    ui.clearCache();
    const afterClear = await ui.swrGet('lru:14', async () => ({ v: ++calls }));
    check('SWR clearCache wipes all entries', afterClear.fromCache === false);

    // Test double-click lock & rollback in withRowAction
    let rollbackCalled = false;
    let resolveSlow;
    const slowP = ui.withRowAction(mockBtn, () => new Promise((r) => { resolveSlow = r; }), {
      lockKey: 'test-lock',
      rollbackPatch: () => { rollbackCalled = true; },
    });
    const dupRes = await ui.withRowAction(mockBtn, async () => ({ success: true }), { lockKey: 'test-lock' });
    check('withRowAction blocks concurrent double-click', dupRes.skipped === true);
    resolveSlow({ error: 'Boom' });
    await slowP;
    check('withRowAction triggers rollback on server error', rollbackCalled === true);

    runStaticChecks();
  })().catch((err) => {
    failed++;
    console.error('FAIL: Async VM test error —', err.message);
    runStaticChecks();
  });
} else {
  runStaticChecks();
}

function runStaticChecks() {
  // 4. WebSocket & modal protection checks
  const sbt = read('humex-sms/static/js/shared-brand-theme.js');
  check('shared-brand-theme.js clears SWR cache on maintenance reload', (sbt.match(/clearCache/g) || []).length >= 2);
  check('shared-brand-theme.js guards WS redraws with isUserEditingOrModalOpen', (sbt.match(/isUserEditingOrModalOpen/g) || []).length >= 5);
  check('shared-brand-theme.js wraps WS redraws with preserveScroll', (sbt.match(/preserveScroll/g) || []).length >= 5);

  // 5. Apps Links keep-content & zero-wipe checks
  for (const [file, fn] of [
    ['humex-sms/static/js/owner-engine.js', 'zyLoadOwnerAppLinksPage'],
    ['humex-sms/static/js/agent-pages.js', 'zyLoadAgentAppLinksPage'],
    ['humex-sms/static/js/client-pages.js', 'zyLoadClientAppLinksPage'],
  ]) {
    const src = read(file);
    const idx = src.indexOf(`async function ${fn}`);
    const slice = idx !== -1 ? src.slice(idx, idx + 4500) : '';
    check(`${fn} uses refreshKeepContent`, slice.includes('refreshKeepContent') && slice.includes('hasExisting'));
  }

  // 6. Owner money/payout safety: submitApprovePayout has NO optimistic success before server confirmation
  const ownerSrc = read('humex-sms/static/js/owner-engine.js');
  const payIdx = ownerSrc.indexOf('async function submitApprovePayout');
  const paySlice = ownerSrc.slice(payIdx, payIdx + 1600);
  check(
    'submitApprovePayout stays server-confirmed with disabled button lock',
    paySlice.includes('btn.disabled = true') && paySlice.includes('await apiFetch') && !paySlice.includes('optimisticPatch')
  );

  // 7. No unexpected window.location.reload() calls
  const reloadCheckFiles = [
    'humex-sms/static/js/owner-shell.js',
    'humex-sms/static/js/agent-shell.js',
    'humex-sms/static/js/client-shell.js',
    'humex-sms/static/js/shared-ui-kit.js',
    'humex-sms/static/js/agent-pages.js',
    'humex-sms/static/js/client-pages.js',
  ];
  const badReloads = reloadCheckFiles.filter((f) => read(f).includes('window.location.reload('));
  check('Zero window.location.reload() in shell/UI/agent/client JS', badReloads.length === 0, badReloads.join(', '));

  const ownerReloadCount = (ownerSrc.match(/window\.location\.reload\(/g) || []).length;
  check('owner-engine.js only keeps 1 legitimate reload (backup restore)', ownerReloadCount === 1, `found ${ownerReloadCount}`);

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}
