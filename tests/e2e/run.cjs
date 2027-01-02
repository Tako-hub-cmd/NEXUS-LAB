/**
 * End-to-end checks in a real browser. Starts its own dev server, or uses NEXUS_URL. Needs Playwright.
 *   node tests/e2e/run.cjs            all groups, three at a time
 *   node tests/e2e/run.cjs play data  selected groups
 * The app runs at low quality here, so a software renderer is fast enough.
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const URL = process.env.NEXUS_URL ?? 'http://localhost:5210', OUT = path.join(__dirname, 'output');
const FAST = { simulation: { quality: 'custom', resolution: 50, shadows: 'off', drawDistance: 80, volume: 0 } };

const groups = {
  async play(t) {
    const { p, ok, st, wait } = t;
    await t.open('live'); await t.set('simulation.playerDamage', false); // bots must not end the control checks early
    const a = await st();
    ok('8 to 12 bots are present', a.bots >= 8 && a.bots <= 12, a.bots);
    ok('all four behaviors are present', new Set(a.behaviors).size === 4, a.behaviors.join());
    await p.keyboard.press('Insert'); await wait(300);
    if (!(await st()).controlled) await p.click('button:has-text("Play simulation")');
    await wait(400); ok('pointer is locked while playing', (await st()).locked);
    // Waits in simulation time, because a software renderer can be much slower than real time.
    const sim = async (sec) => { const end = (await st()).time + sec; for (let i = 0; i < 200 && (await st()).time < end; i++) await wait(40); };
    const move = async (keys, ms) => { const s = await st(); for (const k of keys) await p.keyboard.down(k); await sim(ms / 1000); for (const k of keys) await p.keyboard.up(k); const e = await st(); return { d: Math.hypot(e.x - s.x, e.z - s.z), t: e.time - s.time, e }; };
    // Both runs start at the same place, well before the road barrier.
    const start = () => p.evaluate(async () => { const w = (await import('/src/engine/Engine.ts')).engine.compound; Object.assign(w.player.pos, { x: -3, z: 31 }); w.player.vel.x = w.player.vel.z = 0; w.server.sync(w.player.pos); });
    await start(); const walk = await move(['KeyW'], 700); await start(); const run = await move(['ShiftLeft', 'KeyW'], 700);
    ok('W moves the player', walk.d > 1, walk.d); ok('Shift is faster', run.d / run.t > (walk.d / walk.t) * 1.2, [walk.d / walk.t, run.d / run.t]);
    const back = await move(['KeyS'], 700); ok('S moves back', back.d > 0.5, back.d);
    await p.keyboard.down('Space'); let top = 0; for (let i = 0; i < 12; i++) { top = Math.max(top, (await st()).y); await wait(40); } await p.keyboard.up('Space'); ok('Space jumps', top > 0.3, top);
    await wait(900); const eye = (await st()).eye; await p.keyboard.down('KeyC'); await wait(600); const low = (await st()).eye; await p.keyboard.up('KeyC'); ok('C crouches', low < eye - 0.3, [eye, low]);
    await wait(500); const y0 = (await st()).yaw; await p.mouse.move(700, 400); await p.mouse.move(900, 400, { steps: 6 }); await wait(200); ok('mouse turns the view', Math.abs((await st()).yaw - y0) > 0.02, (await st()).yaw - y0);
    const am = (await st()).ammo; await p.mouse.down(); await wait(700); await t.shot('fire'); await p.mouse.up(); await wait(150); const af = (await st()).ammo; ok('firing uses ammunition', af < am, [am, af]);
    await p.keyboard.press('KeyR'); await p.waitForFunction(async () => (await import('/src/engine/store.ts')).useSim.getState().player.ammo === 30, null, { timeout: 9000 }).then(() => ok('R reloads the magazine', true), () => ok('R reloads the magazine', false));
    const f0 = (await st()).fov; await p.mouse.down({ button: 'right' }); await sim(0.5); const f1 = (await st()).fov; await p.mouse.up({ button: 'right' }); ok('right mouse aims', f1 < f0 - 5, [f0, f1]);
    await p.keyboard.press('KeyV'); await wait(300); await t.shot('third'); ok('V switches to third person', await t.setting('simulation.thirdPerson')); await p.keyboard.press('KeyV');
    await p.keyboard.press('F3'); await wait(150); ok('F3 toggles ESP', !(await t.setting('visuals.enabled'))); await p.keyboard.press('F3');
    await p.keyboard.press('F2'); await wait(150); ok('F2 toggles the radar', !(await t.setting('radar.enabled'))); await p.keyboard.press('F2');
    await p.keyboard.press('Escape'); await wait(500); let s = await st(); ok('Esc opens the pause menu', s.pause && !s.controlled, s); await t.shot('pause');
    await wait(300); const t1 = (await st()).time; await wait(400); ok('the world stands still while paused', Math.abs((await st()).time - t1) < 1e-6);
    await p.click('button:has-text("Resume")'); await wait(700); s = await st(); ok('Resume continues', s.controlled && s.running && !s.pause, s);
    // Collision: push against the map edge, the player must stay inside.
    await p.evaluate(async () => { const { engine } = await import('/src/engine/Engine.ts'); engine.compound.viewer.pos.z = 30; engine.compound.viewer.yaw = Math.PI; });
    await move(['ShiftLeft', 'KeyW'], 1500); s = await st(); ok('walls stop the player', s.inside, [s.x, s.z]);
  },

  async menu(t) {
    const { p, ok, st, wait } = t;
    await t.open('live');
    const W = '[data-window=menu]', box = async (w = W) => p.locator(w).boundingBox();
    ok('the internal menu is open at first', await p.isVisible(W));
    const a = await box(); await p.mouse.move(a.x + 260, a.y + 20); await p.mouse.down(); await p.mouse.move(a.x + 200, a.y + 50, { steps: 4 }); await p.mouse.up();
    const b = await box(); ok('the menu can be dragged', Math.abs(b.x - a.x + 60) < 3 && Math.abs(b.y - a.y - 30) < 3, [b.x - a.x, b.y - a.y]);
    await p.mouse.move(b.x + b.width - 6, b.y + b.height - 6); await p.mouse.down(); await p.mouse.move(b.x + b.width - 126, b.y + b.height - 86, { steps: 4 }); await p.mouse.up();
    const c = await box(); ok('the menu can be resized', c.width < b.width - 90 && c.height < b.height - 60, [c.width - b.width, c.height - b.height]);
    for (const n of ['Combat', 'Movement', 'Items', 'World', 'Engine', 'System', 'Visuals']) { await p.click(`${W} nav button:has-text("${n}")`); await wait(120); await t.shot(`menu-${n.toLowerCase()}`); }
    ok('all menu tabs open', await p.isVisible(`${W} nav [aria-current=page]:has-text("Visuals")`));
    await p.fill(`${W} input[type=search]`, 'radar'); await wait(200); ok('search finds settings', (await p.locator(`${W} [role=switch], ${W} input[type=range]`).count()) > 2); await p.fill(`${W} input[type=search]`, '');
    const before = await t.setting('visuals.skeleton.enabled'); await p.click(`${W} [role=switch][aria-label="Skeleton"]`); ok('a switch changes the setting', (await t.setting('visuals.skeleton.enabled')) !== before);
    await p.keyboard.press('Insert'); await wait(300); ok('INSERT closes the menu', !(await p.isVisible(W))); if ((await st()).controlled) { await p.keyboard.press('Insert'); await wait(300); } else { await p.keyboard.press('Insert'); await wait(300); }
    ok('INSERT opens it again', await p.isVisible(W)); const d = await box(); ok('place and size are remembered', Math.abs(d.x - c.x) < 2 && Math.abs(d.width - c.width) < 2, [d, c]);
    // Mode switch keeps the running simulation and all settings.
    await p.keyboard.press('Insert'); await wait(200); if ((await st()).controlled) { await p.keyboard.press('Escape'); await wait(300); await p.click('button:has-text("Resume")').catch(() => {}); await wait(300); await p.keyboard.press('Insert'); await wait(300); }
    const s0 = await st(); await p.click('[role=radio]:has-text("External")'); await wait(700); const s1 = await st();
    ok('switching mode does not reset the simulation', s1.time >= s0.time && s1.time < s0.time + 15 && s1.boot === s0.boot && s1.names.join() === s0.names.join(), [s0.time, s1.time]);
    ok('settings are shared between modes', (await t.setting('visuals.skeleton.enabled')) !== before); await t.shot('external');
    ok('the external workspace has separate windows', (await p.locator('[data-window^=ext-]').count()) >= 4); ok('the game stays visible', await p.isVisible('[data-window=ext-game] canvas'));
    await p.click('[data-window=ext-players] [aria-label^=Minimize]'); ok('windows minimize', !(await p.isVisible('[data-window=ext-players]')));
    await p.click('button[aria-pressed]:has-text("Players")'); await wait(150); ok('windows are restored', await p.isVisible('[data-window=ext-players]'));
    await p.locator('[data-window=ext-players] [role=row][aria-selected]').first().click({ force: true }); await wait(300); ok('selecting a player opens the info window', await p.isVisible('[data-window=ext-info]'));
    await p.click('[data-window=ext-radar] [aria-label="Toggle radar size"]'); await wait(300); ok('the radar can be enlarged', (await box('[data-window=ext-radar-big]')).width > 300); await t.shot('radar-big'); await p.click('[data-window=ext-radar-big] [aria-label="Toggle radar size"]');
    await p.reload(); await t.ready(); ok('the mode survives a reload', await p.isVisible('[data-window=ext-panel]'));
  },

  async sync(t) {
    const { p, ok, wait } = t;
    await t.open('visuals'); await t.set('visuals.skeleton.enabled', true); await wait(1200);
    const r = await p.evaluate(async () => {
      const { engine } = await import('/src/engine/Engine.ts'), { Projector } = await import('/src/overlay/project.ts'), { useSim } = await import('/src/engine/store.ts');
      engine.setRunning(false); await new Promise((q) => setTimeout(q, 700));
      const w = engine.compound, view = engine.current.view, cam = view.camera, host = engine.host, W = host.clientWidth, H = host.clientHeight;
      cam.updateMatrixWorld(); const V = cam.position.constructor, pr = new Projector().set({ x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: cam.rotation.y, pitch: cam.rotation.x, fov: cam.fov }, W, H);
      let err = 0, mesh = 0, n = 0, hits = 0, boxes = 0, states = 0; const ov = engine.overlay, px = ov.getContext('2d').getImageData(0, 0, ov.width, ov.height), k = ov.width / W;
      for (const b of w.bots) {
        const j = b.rig.joints.head, v = new V(j.x, j.y, j.z).project(cam), s = pr.point(j);
        if (s.depth > 1) { n++; err = Math.max(err, Math.hypot((v.x + 1) / 2 * W - s.x, (1 - v.y) / 2 * H - s.y)); }
        const row = useSim.getState().players.find((q) => q.id === b.id); if (row && Math.hypot(row.x - b.pos.x, row.z - b.pos.z) < 0.01 && row.health === Math.ceil(b.health)) states++;
        let best = 9; view.scene.traverse((o) => { if (o.isInstancedMesh || o.isSkinnedMesh || o.isGroup) { const e = o.matrixWorld.elements; best = Math.min(best, Math.hypot(e[12] - b.pos.x, e[14] - b.pos.z)); } if (o.isSkinnedMesh) for (const q of o.skeleton.bones) { const e = q.matrixWorld.elements; best = Math.min(best, Math.hypot(e[12] - j.x, e[13] - j.y, e[14] - j.z)); } }); mesh = Math.max(mesh, best);
        const x = b.alive && pr.box(b); if (x && x.x > 2 && x.y > 2 && x.x + x.w < W - 2 && x.y + x.h < H - 2) { boxes++; let c = 0; for (let yy = Math.floor((x.y - 2) * k); yy < (x.y + x.h + 2) * k; yy++) for (let xx = Math.floor((x.x - 2) * k); xx < (x.x + x.w + 2) * k; xx++) if (px.data[(yy * ov.width + xx) * 4 + 3] > 60) c++; if (c > 8) hits++; }
      }
      return { err, mesh, n, hits, boxes, states, bots: w.bots.length };
    });
    ok('ESP projection equals the 3D camera (under 0.5 px)', r.n > 0 && r.err < 0.5, r); ok('3D figures stand where the simulation says', r.mesh < 0.35, r.mesh); ok('every on-screen bot has its overlay', r.boxes > 0 && r.hits === r.boxes, [r.hits, r.boxes]); ok('player list equals the simulation', r.states === r.bots, [r.states, r.bots]);
    await t.shot('visuals');
    // Radar: the clicked point selects the bot that stands at the matching world position.
    await t.nav('radar'); await t.set('radar.range', 90); await wait(900);
    const q = await p.evaluate(async () => { const { engine } = await import('/src/engine/Engine.ts'), { getSettings } = await import('/src/store/settings.ts'); const w = engine.compound, s = getSettings().radar, v = w.viewer, el = document.querySelector('.cursor-crosshair').getBoundingClientRect(), k = (Math.min(el.width, el.height) / 2 - 1) / (s.range / s.zoom), a = s.rotate ? -v.yaw : 0; return w.bots.filter((b) => b.alive).map((b) => { const dx = b.pos.x - v.pos.x, dz = b.pos.z - v.pos.z; return { id: b.id, x: el.x + el.width / 2 + (dx * Math.cos(a) + dz * Math.sin(a)) * k, y: el.y + el.height / 2 + (-dx * Math.sin(a) + dz * Math.cos(a)) * k }; }).filter((b, i, l) => l.every((o) => o === b || Math.hypot(o.x - b.x, o.y - b.y) > 20) && Math.abs(b.x - el.x - el.width / 2) < el.width / 2 - 20 && Math.abs(b.y - el.y - el.height / 2) < el.height / 2 - 20); });
    let good = 0; for (const b of q.slice(0, 4)) { await p.mouse.click(b.x, b.y); await wait(60); if ((await t.selected()) === b.id) good++; } ok('radar positions equal world positions', good > 0 && good === Math.min(4, q.length), [good, q.length]);
    const dot = await p.evaluate(async (b) => { const c = document.querySelector('.cursor-crosshair canvas'), r = c.getBoundingClientRect(), k = c.width / r.width, d = c.getContext('2d').getImageData((b.x - r.x) * k - 3, (b.y - r.y) * k - 3, 6, 6).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60) n++; return n; }, q[0]); ok('the radar draws the player there', dot > 0, dot);
    const z = await t.setting('radar.zoom'); await p.mouse.wheel(0, -100); await wait(150); ok('the wheel zooms', (await t.setting('radar.zoom')) > z); await t.shot('radar');
  },

  async players(t) {
    const { p, ok, st, wait } = t;
    await t.open('players'); const rows = () => p.locator('[role=row][aria-selected]').count(), n = await rows();
    ok('the table lists every bot', n === (await st()).bots, n);
    await p.click('button:has-text("Spawn bot")'); await wait(500); ok('a bot can be spawned', (await rows()) === n + 1, await rows());
    await p.fill('input[placeholder^="Search name"]', 'N-01'); await wait(200); ok('search filters', (await rows()) === 1, await rows()); await p.fill('input[placeholder^="Search name"]', '');
    await p.click('[role=radio]:has-text("Alpha")'); await wait(250); const f = await rows(), al = (await st()).teams.filter((x) => x === 'ALPHA').length; ok('the team filter works', f === al && f > 0, [f, al]); await p.click('[role=radiogroup][aria-label="Team filter"] [role=radio]:has-text("All")');
    await p.click('[role=columnheader]:has-text("Distance")'); await wait(300); const ds = await p.locator('[role=row][aria-selected] [role=cell]:nth-child(5)').allInnerTexts(); ok('sorting by distance works', ds.every((d, i) => !i || parseFloat(d) >= parseFloat(ds[i - 1]) - 0.6), ds.join()); await p.click('[role=columnheader]:has-text("ID")');
    const id = (await p.locator('[role=row][aria-selected]').first().innerText()).split(/\s/)[0]; await p.locator('[role=row][aria-selected]').first().click(); await wait(300); ok('selecting highlights in the simulation', (await t.selected()) === id, id);
    const bot = () => p.evaluate(async (i) => { const b = (await import('/src/engine/Engine.ts')).engine.compound.bots.find((x) => x.id === i); return b && { team: b.team, behavior: b.behavior }; }, id), b0 = await bot();
    await p.click('[role=combobox][aria-label="Behavior"], button[aria-label="Behavior"]'); await p.click('[role=option]:has-text("Passive")'); await wait(200); ok('behavior can be changed', (await bot()).behavior === 'passive', await bot());
    await p.click(`[role=radiogroup][aria-label="Team"] [role=radio]:has-text("${b0.team === 'ALPHA' ? 'Bravo' : 'Alpha'}")`); await wait(200); ok('team can be changed', (await bot()).team !== b0.team); await t.shot('players');
    await p.click('[aria-label="Remove bot"]'); await wait(400); ok('a bot can be removed', !(await bot()) && (await rows()) === n, await rows());
    await p.click('button:has-text("Reset positions")'); await wait(300); const off = await p.evaluate(async () => Math.max(...(await import('/src/engine/Engine.ts')).engine.compound.bots.map((b) => b.health))); ok('positions can be reset', off === 100);
  },

  async configs(t) {
    const { p, ok, wait } = t;
    await t.open('configs'); const names = () => p.locator('ul li b').allInnerTexts(), act = async (name, a) => { await p.hover(`li:has(b:text-is("${name}"))`); await p.click(`[aria-label="${a} ${name}"]`); };
    ok('the six presets exist', (await names()).join() === 'Default,Internal,External,Visual Only,Radar Focus,Training', await names());
    await t.set('radar.range', 77); await p.click('button:has-text("New")'); await p.fill('[aria-label="New configuration name"]', 'QA One'); await p.keyboard.press('Enter'); await wait(200); ok('create', (await names()).includes('QA One'));
    await act('QA One', 'Rename'); await p.fill('[aria-label="Configuration name"]', 'QA Two'); await p.keyboard.press('Enter'); await wait(200); ok('rename', (await names()).includes('QA Two') && !(await names()).includes('QA One'), await names());
    await act('QA Two', 'Duplicate'); await wait(200); const dup = (await names()).find((n) => n.startsWith('QA Two') && n !== 'QA Two'); ok('duplicate', !!dup, await names());
    await p.hover('li:has(b:text-is("QA Two"))'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[aria-label="Export QA Two"]')]), file = path.join(OUT, 'export.json'); await dl.saveAs(file); const json = JSON.parse(fs.readFileSync(file, 'utf8')); ok('export writes the profile', JSON.stringify(json).includes('"range":77'));
    const n = (await names()).length; await p.setInputFiles('[data-testid=import]', file); await wait(300); ok('import adds it', (await names()).length === n + 1, await names());
    await p.setInputFiles('[data-testid=import]', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"foo":1}') }); await wait(200); ok('invalid files are refused with a reason', await p.isVisible('[role=alert]')); await p.setInputFiles('[data-testid=import]', { name: 'bad2.json', mimeType: 'application/json', buffer: Buffer.from('not json') }); await wait(200); ok('broken files are refused', await p.isVisible('[role=alert]') && (await names()).length === n + 1);
    await p.click('li:has(b:text-is("Radar Focus")) button:has-text("Load")'); await wait(250); ok('loading applies settings', (await t.setting('radar.range')) !== 77, await t.setting('radar.range')); await p.click('li:has(b:text-is("QA Two")) button:has-text("Load")'); await wait(250); ok('loading back restores them', (await t.setting('radar.range')) === 77);
    await t.set('radar.range', 50); await p.click('button:has-text("Save to")'); await wait(200); await p.click('button:has-text("Reset to defaults")'); await wait(200); ok('reset to defaults', (await t.setting('radar.range')) !== 50); await t.shot('configs');
    await p.click('li:has(b:text-is("QA Two")) button:has-text("Load")'); await wait(300); ok('save keeps changes', (await t.setting('radar.range')) === 50);
    await act(dup, 'Delete'); await p.click('button:has-text("Delete?")'); await wait(200); ok('delete', !(await names()).includes(dup));
    await p.reload(); await t.ready(); ok('configurations survive a reload', (await names()).includes('QA Two') && (await t.setting('radar.range')) === 50, await names());
  },

  async settings(t) {
    const { p, ok, wait } = t, tab = (n) => p.click(`main button:has-text("${n}")`);
    await t.open('settings'); await p.click('[aria-label="Theme"]'); await p.locator('[role=option]').nth(1).click(); await wait(200); ok('the theme changes', (await p.evaluate(() => document.documentElement.dataset.theme)) !== 'obsidian', await p.evaluate(() => document.documentElement.dataset.theme));
    await t.set('interface.accent', '#5299D8'); await wait(150); ok('the accent changes', (await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toUpperCase())) === '#5299D8'); await t.shot('accent'); await t.set('interface.accent', '#E5484D');
    const fs0 = await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)); await t.set('interface.scale', 115); await wait(150); ok('UI scale works', (await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))) > fs0 * 1.1); await t.set('interface.scale', 100);
    await tab('Controls'); await wait(200); await p.click('button[data-capture][aria-label^="Open menu"]'); await p.keyboard.press('KeyK'); await wait(200); ok('the menu key can be changed', (await t.setting('controls.keys.menu')) === 'KeyK'); await t.shot('controls');
    await p.click('button[data-capture][aria-label^="Toggle radar"]'); await p.keyboard.press('KeyK'); await wait(200); ok('double assignments are swapped', (await t.setting('controls.keys.radar')) === 'KeyK' && (await t.setting('controls.keys.menu')) === 'F2');
    await tab('Performance'); await wait(200); for (const q of ['Low', 'Medium', 'Ultra', 'High']) { await p.click(`[role=radio]:has-text("${q}")`); await wait(80); ok(`preset ${q}`, (await t.setting('simulation.quality')) === q.toLowerCase()); } await t.shot('performance');
    await tab('Simulation'); await t.set('simulation.botCount', 5); await wait(600); ok('bot count applies', (await t.st()).bots === 5, (await t.st()).bots); await t.set('simulation.speed', 0.5); ok('speed is stored', (await t.setting('simulation.speed')) === 0.5); await t.shot('simulation');
    await p.reload(); await t.ready(); ok('settings survive a reload', (await t.setting('simulation.botCount')) === 5);
    await tab('Application'); await wait(200); await t.shot('application'); await p.click('button:has-text("Reset settings")'); await p.click('button:has-text("Confirm")'); await wait(200); ok('settings can be reset', (await t.setting('simulation.botCount')) === 10 && (await t.setting('controls.keys.menu')) === 'Insert');
    await p.click('button:has-text("Clear configurations")'); await p.click('button:has-text("Confirm")'); await wait(200); ok('configurations can be cleared', (await p.evaluate(async () => (await import('/src/store/configs.ts')).useConfigs.getState().configs.length)) === 6);
  },

  async aim(t) {
    const { p, ok, wait } = t;
    await t.open('aim'); await wait(500); await p.click('button:has-text("Run comparison")', { timeout: 20000 }); await p.waitForSelector('button:has-text("Run again")', { timeout: 45000 }); await wait(300);
    const r = await p.evaluate(async () => { const q = (await import('/src/engine/store.ts')).useSim.getState().pilot; return { m: q.manual.mean, a: q.assisted.mean, mo: q.manual.onTarget, ao: q.assisted.onTarget }; }); ok('assistance measurably reduces the error', r.a < r.m * 0.8 && r.ao > r.mo, r); await t.shot('aim');
    await p.click('[role=radio]:has-text("Recoil")'); await wait(200); ok('recoil graph is drawn', (await p.locator('main svg polyline').count()) === 2); await t.shot('recoil');
    await p.click('[role=radio]:has-text("Triggerbot")'); await t.set('aim.trigger.enabled', true); await t.set('aim.assist.enabled', true); await t.set('aim.assist.fov', 30);
    await p.evaluate(async () => { const { engine } = await import('/src/engine/Engine.ts'); const w = engine.range; window.__t = setInterval(() => { const b = w.bots.find((x) => x.alive); if (!b) return; const v = engine.current.view.camera.position, c = b.rig.joints.chest, dx = c.x - v.x, dy = c.y - v.y, dz = c.z - v.z; w.viewer.yaw = Math.atan2(-dx, -dz); w.viewer.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }, 16); });
    await p.click('button:has-text("Play simulation")').catch(() => {}); await p.waitForFunction(async () => ((await import('/src/engine/store.ts')).useSim.getState().aim?.trigger?.log ?? []).some((e) => e.fired !== null), null, { timeout: 12000 }).then(() => ok('the trigger detects and fires', true), () => ok('the trigger detects and fires', false)); await wait(200); await t.shot('trigger'); await p.evaluate(() => clearInterval(window.__t));
  },

  async detection(t) {
    const { p, ok, wait } = t, ink = () => p.evaluate(async () => { const o = (await import('/src/engine/Engine.ts')).engine.overlay, d = o.getContext('2d').getImageData(0, 0, o.width, o.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; });
    await t.open('detection'); await wait(2500); ok('five scenarios', (await p.locator('main button:has(.num) b').count()) >= 5);
    for (let i = 0; i < 5; i++) {
      await p.locator('main button:has(b)').nth(i).click(); await wait(250); await p.click('[aria-label="Pause clip"]').catch(() => {}); await p.locator('input[aria-label="Playback position"]').fill('3.6'); await wait(450);
      await p.click('[role=radio]:has-text("Normal View")'); await wait(350); const a = await ink(); await p.click('[role=radio]:has-text("ESP View")'); await wait(350); const b = await ink(); ok(`scenario ${i + 1}: ESP view adds hidden information`, b > a + 15, [a, b]); await t.shot(`scenario-${i + 1}`);
      ok(`scenario ${i + 1}: texts are complete`, await p.evaluate(() => ['What an observer may see', 'What may be suspicious', 'Other explanations', 'Limits'].every((x) => document.body.innerText.includes(x))));
    }
    await p.click('[role=radio]:has-text("Spectator")'); await wait(300); await t.shot('spectator'); await p.click('[role=radio]:has-text("Ordinary play")'); await wait(300);
    await p.click('[role=radio]:has-text("Quiz")'); await wait(500); ok('ESP is locked before the answer', !(await p.isVisible('[role=radio]:has-text("ESP View")')));
    const key = await p.evaluate(async () => (await import('/src/features/detection/scenarios.ts')).QUIZ.map((q) => q.answer)); const wrong = 2; let right = 0;
    for (let i = 0; i < key.length; i++) { const k = i === wrong ? { normal: 'suspicious', suspicious: 'normal', inconclusive: 'normal' }[key[i]] : key[i]; if (k === key[i]) right++; await p.click(`main button.btn:has-text("${{ normal: 'Normal', suspicious: 'Suspicious', inconclusive: 'Inconclusive' }[k]}")`); await wait(120); if (i === wrong) { ok('a wrong answer is explained', await p.isVisible('text=Not quite')); await t.shot('quiz'); } await p.click('button:has-text("Next situation"), button:has-text("Show result")'); await wait(150); }
    ok('the score is correct', await p.isVisible(`text=${right} of ${key.length} correct`), right); ok('accuracy is correct', await p.isVisible(`text=${Math.round((right / key.length) * 100)}%`)); await t.shot('quiz-end');
  },

  async layout(t) {
    const { p, ok, wait } = t; await t.open('dashboard');
    for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1440], [390, 844]]) {
      await p.setViewportSize({ width: w, height: h });
      for (const s of ['dashboard', 'live', 'visuals', 'radar', 'aim', 'players', 'configs', 'detection', 'settings']) {
        await t.nav(s); await wait(w === 1366 || w === 390 ? 450 : 200);
        const r = await p.evaluate(() => { const bad = [...document.querySelectorAll('main button, header button, nav button')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.right > innerWidth + 1 || q.left < -1) && !e.closest('.overflow-auto,.overflow-x-auto'); }).map((e) => e.textContent || e.ariaLabel); return { over: document.documentElement.scrollWidth - innerWidth, bad: bad.slice(0, 4) }; });
        if (r.over > 0 || r.bad.length) ok(`${s} fits ${w}x${h}`, false, r); else t.pass++;
        if (w === 1366 || w === 390) await t.shot(`${w}-${s}`);
      }
      if (w === 390) ok('a notice explains the simplified mobile view', await p.isVisible('text=Simplified view'));
    }
  },
};

async function runGroup(name) {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })).newPage(); p.setDefaultTimeout(9000);
  const errors = []; let fails = 0;
  p.on('pageerror', (e) => errors.push(e.stack.slice(0, 400))); p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 400)));
  await p.addInitScript((f) => { if (!localStorage.getItem('nexuslab.settings.v1')) localStorage.setItem('nexuslab.settings.v1', JSON.stringify(f)); }, FAST);
  const t = {
    p, pass: 0, wait: (ms) => p.waitForTimeout(ms),
    ok: (n, c, d) => { if (c) t.pass++; else { fails++; console.log(`  FAIL ${name}: ${n}`, d === undefined ? '' : JSON.stringify(d)?.slice(0, 300)); } },
    shot: (n) => p.screenshot({ path: path.join(OUT, `${name}-${n}.png`), timeout: 20000 }).catch(() => {}),
    ready: async () => { await p.waitForSelector('main', { timeout: 40000 }); await p.waitForTimeout(700); },
    open: async (s) => { await p.goto(`${URL}/#/${s}`); await t.ready(); }, nav: (s) => p.evaluate((x) => { location.hash = `/${x}`; }, s),
    set: (k, v) => p.evaluate(async ([a, c]) => (await import('/src/store/settings.ts')).setSetting(a, c), [k, v]),
    setting: (k) => p.evaluate(async (a) => a.split('.').reduce((o, q) => o[q], (await import('/src/store/settings.ts')).getSettings()), k),
    selected: () => p.evaluate(async () => (await import('/src/store/app.ts')).useApp.getState().selectedId),
    st: () => p.evaluate(async () => { const { engine } = await import('/src/engine/Engine.ts'), { useSim } = await import('/src/engine/store.ts'); const w = engine.compound, v = w.viewer, s = useSim.getState(); window.__boot ??= Math.random(); return { boot: window.__boot, x: v.pos.x, y: v.pos.y, z: v.pos.z, yaw: v.yaw, eye: engine.current.view.camera.position.y - v.pos.y, fov: engine.current.view.camera.fov, time: w.time, ammo: s.player.ammo, controlled: s.controlled, locked: s.locked, pause: s.pauseMenu, running: s.running, bots: w.bots.length, names: w.bots.map((q) => q.id), teams: w.bots.map((q) => q.team), behaviors: w.bots.map((q) => q.behavior), inside: !w.grid.overlaps(v.pos.x - 0.2, v.pos.y + 0.5, v.pos.z - 0.2, v.pos.x + 0.2, v.pos.y + 1.2, v.pos.z + 0.2) && Math.abs(v.pos.x) < 60 && Math.abs(v.pos.z) < 60 }; }),
  };
  try { await groups[name](t); } catch (e) { fails++; console.log(`  FAIL ${name}: aborted: ${String(e).slice(0, 500)}`); await t.shot('abort'); }
  t.ok('no errors in the console', !errors.length, errors[0]);
  await b.close(); console.log(`${fails ? 'FAIL' : 'ok  '} ${name}: ${t.pass} passed, ${fails} failed`); return fails;
}

(async () => {
  const args = process.argv.slice(2);
  if (args[0] === '--child') process.exit((await runGroup(args[1])) ? 1 : 0);
  let server;
  if (!process.env.NEXUS_URL) { const { createServer } = await import('vite'); server = await createServer({ root: path.join(__dirname, '../..'), logLevel: 'error', cacheDir: 'node_modules/.vite-e2e', server: { port: 5210, strictPort: true, hmr: false, watch: null } }); await server.listen(); }
  const queue = args.length ? args : Object.keys(groups); let bad = 0;
  const worker = async () => { for (let n; (n = queue.shift());) bad += await new Promise((r) => { const c = spawn(process.execPath, [__filename, '--child', n], { stdio: 'inherit' }); c.on('exit', (code) => r(code ? 1 : 0)); }); };
  await Promise.all([worker(), worker(), worker()]); await server?.close(); process.exit(bad ? 1 : 0);
})();
