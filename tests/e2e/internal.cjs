/**
 * Opens the packed internal menu from disk, without a server, and uses every page.
 *   node tests/e2e/internal.cjs [part ...]   pages1 pages2 tools play; two at a time
 */
const path = require('node:path'), fs = require('node:fs'), { chromium } = require('playwright');
const FILE = path.resolve(process.env.NEXUS_FILE ?? 'dist-internal/NEXUS-Internal.html'), OUT = path.join(__dirname, 'output'), W = '[data-window=menu]';
const FAST = { simulation: { quality: 'custom', resolution: 50, shadows: 'off', drawDistance: 80, volume: 0 } };
async function part(b, id) {
  fs.mkdirSync(OUT, { recursive: true });
  const p = await (await b.newContext({ viewport: { width: 1180, height: 720 } })).newPage(), errors = [], requests = []; let fails = 0, passed = 0;
  const ok = (n, c, d) => { if (c) passed++; else { fails++; console.log('FAIL', n, d === undefined ? '' : JSON.stringify(d)); } }, wait = (ms) => p.waitForTimeout(ms), shot = (n) => p.screenshot({ path: path.join(OUT, `internal-${n}.png`) });
  p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('request', (r) => /^https?:/.test(r.url()) && requests.push(r.url()));
  p.setDefaultTimeout(15000);
  await p.addInitScript((f) => { if (!localStorage.getItem('nexuslab.settings.v1')) localStorage.setItem('nexuslab.settings.v1', JSON.stringify(f)); }, FAST);
  await p.goto(`file://${FILE}`); await p.waitForSelector(W, { timeout: 60000 });
  const nav = (n) => p.click(`${W} nav button:has-text("${n}")`), tab = (n) => p.click(`${W} [role=tab]:text-is("${n}")`), sw = (n) => p.locator(`${W} [role=switch][aria-label="${n}"]`).first(), text = (s) => p.locator(s).innerText();
  if (id.startsWith('pages')) {
  const pages = { Visuals: ['Players', 'Entities', 'Radar', 'View'], Combat: ['Aimbot', 'Silent and Trigger', 'Weapon'], Movement: [], Items: ['Loot List', 'Interaction'], World: ['Player List', 'Environment'], Engine: ['Hooks', 'Console', 'Network', 'Server'], System: ['Configs', 'Keybinds', 'Capture'] };
  for (const [n, subs] of Object.entries(pages).slice(...(id === 'pages1' ? [0, 3] : [3]))) { await nav(n); for (const s of subs.length ? subs : ['']) { if (s) await tab(s); await wait(450); const o = await p.evaluate((w) => { const e = document.querySelector(`${w} [role=tabpanel]`); return [e.scrollWidth - e.clientWidth, e.innerText.length]; }, W); ok(`${n} ${s} has content and fits`, o[0] <= 1 && o[1] > 20, o); await shot(`${n}-${s}`.toLowerCase().replace(/\W+/g, '-')); } }
  } else if (id === 'tools') {
  await nav('Visuals'); await tab('Entities'); if ((await sw('Entity ESP').getAttribute('aria-checked')) !== 'true') await sw('Entity ESP').click(); await wait(500); await shot('entities-on');
  ok('entity counts react', /[1-9]\d* \/ \d/.test((await text(`${W} [role=tabpanel]`)).replace(/\s+/g, ' ')));
  await nav('Engine'); await tab('Console');
  const run = async (c) => { await p.fill('[aria-label="Console command"]', c); await p.keyboard.press('Enter'); await wait(150); return text('[aria-label="Console output"]'); };
  ok('console lists players', /N-0\d/.test(await run('players'))); ok('console reads settings', (await run('get movement.speedFactor')).includes('movement.speedFactor = ')); ok('console rejects code', (await run('alert(1)')).includes('Unknown command')); ok('console moves the operator', (await run('tp -22 16')).match(/Operator at -2\d/) !== null); await run('set server.mode enforce'); await shot('console-used');
  ok('the server undoes the teleport', (await run('tp 6 20'), await wait(500), await run('flags')).includes('Teleport')); await run('set server.mode log');
  await tab('Hooks'); await sw('Hook World.step').click(); await wait(1400); ok('a hook counts calls', /\n[1-9]\d*\n/.test(await text(`${W} [role=tabpanel]`))); await shot('hooks-on');
  await tab('Network'); await wait(900); ok('packets are captured', (await p.locator('[aria-label=Packets] [role=option]').count()) > 3); await shot('network-on');
  } else {
  await nav('Items'); await tab('Interaction'); await p.locator(`${W} input[type=range][aria-label="Radius"]`).fill('20'); await wait(400); const pull = p.locator('button:has-text("Pull ")'); if (await pull.isEnabled()) { await pull.click(); await wait(300); ok('pulling is recorded', (await text(`${W} [aria-label=Violations]`)).includes('Item move')); } else ok('something can be pulled', false);
  await nav('Movement'); await wait(900); const m = await p.locator('[data-testid=teleport-map]').boundingBox(); await p.mouse.click(m.x + m.width * 0.5, m.y + m.height * 0.8); await wait(300); ok('the map teleports', (await text(`${W} [aria-label=Violations]`)).includes('Teleport'));
  await sw('Speed').click(); await sw('Noclip').click(); await nav('World'); await tab('Environment'); await shot('env');
  await p.click(`${W} [aria-label="Time"]`); await p.click('[role=option]:has-text("Night")'); await wait(700); await shot('env-night'); ok('night is active', (await text('[aria-label="Active features"]')).includes('Custom Environment'));
  await p.keyboard.press('End'); await wait(400); ok('the panic key hides the menu', !(await p.isVisible(W))); await shot('panic');
  if (!(await p.isVisible(W))) { await p.keyboard.press('Escape'); await wait(300); await p.keyboard.press('Insert'); await wait(500); }
  ok('INSERT reopens the menu', await p.isVisible(W)); await p.click('button:has-text("Restore features")'); await nav('Movement'); await wait(200); ok('features are restored', (await sw('Speed').getAttribute('aria-checked')) === 'true');
  await p.reload(); await p.waitForSelector(W, { timeout: 60000 }); await nav('Movement'); ok('settings survive a restart', (await sw('Speed').getAttribute('aria-checked')) === 'true');
  await p.click('button:has-text("Play")'); await wait(1500); await shot('play'); ok('the game runs', !(await p.isVisible(W)));
  }
  ok('no errors', !errors.length, errors.slice(0, 4)); ok('nothing is loaded from the internet', !requests.length, requests.slice(0, 3));
  console.log(`${id}: ${passed} passed, ${fails} failed`); return fails;
}
(async () => {
  const b = await chromium.launch(), todo = process.argv.length > 2 ? process.argv.slice(2) : ['pages1', 'pages2', 'tools', 'play'], r = [];
  const work = async () => { while (todo.length) r.push(...(await Promise.allSettled([part(b, todo.shift())]))); };
  await Promise.all([work(), work()]);
  await b.close(); for (const x of r) if (x.status === 'rejected') console.error(x.reason.message);
  process.exit(r.some((x) => x.status === 'rejected' || x.value) ? 1 : 0);
})();