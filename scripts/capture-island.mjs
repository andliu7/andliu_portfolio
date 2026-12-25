// Capture: the island reel for the island finale (app/sections/island.tsx).
//
//   node scripts/capture-island.mjs                  every shot, then encode
//   node scripts/capture-island.mjs --probe          one still per shot into --out, no video (a quick look)
//   node scripts/capture-island.mjs --only=race,fall render only these shots (frames kept per shot)
//   node scripts/capture-island.mjs --encode         skip rendering, re-encode the frames already on disk
//   node scripts/capture-island.mjs --out=<dir>      where frames and probe stills go (default: os tmp)
//
// Writes: public/media/island/island-reel.{webm,mp4,jpg} (1280x720) and island-reel-sm.{webm,mp4}
// (854x480, for phones). Andrew 2026-12-02: "the resume island still doesn't look right ... perhaps it
// can be a pre-generated video of a few aerial wide arc shots of the actual game". So this films the
// real game (island/, served from disk), never a remake: same trees, same water, same post chain.
//
// How: one headless Chrome (puppeteer-core, the installed Chrome, as scripts/capture.mjs does) loads
// island/index.html with a virtual clock put in before any game code runs. performance.now and
// requestAnimationFrame are ours, so each video frame is exactly 1/30 s of game time however slow the
// GPU is: no dropped frames, no stutter, and the same reel on every run. A frame hook at order 92 (after
// the game's own camera at 90, before the sun follows the focus at 95) flies the camera along each
// shot's path; nothing in island/src is edited. The HUD is hidden, so only the world is filmed.
// ffmpeg comes from ffmpeg-static (a devDependency): VP9 for the webm, H.264 for the mp4.
// Machine safety: Chrome and the static server are closed in a finally block.
//
// Run by: hand only (no npm script). The files it writes are listed in lib/site.ts (the
// island-reel paths) and played by components/site/closing/island-door.tsx.
// The three stages, bottom of the file: render() films each shot to numbered JPEG frames,
// sequence() crossfades the shots into one run of frames, encode() turns that run into the videos.
// ES module basics are explained in scripts/build-system-prompt.mjs.

import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import ffmpeg from 'ffmpeg-static';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = join(root, 'island');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = join(root, 'public', 'media', 'island');
const W = 1280, H = 720, FPS = 30, XFADE = 18; // 0.6 s crossfades between shots, and from the last back to the first
const SS = 1.5; // render at 1.5x (1920x1080) and scale down: cleaner edges on the thin trunks and fences

// The command line. flag('probe') is true for --probe; opt('out') is the text after --out=.
// JavaScript: `?.` is optional chaining: if nothing matched, the result is undefined, not an error.
const args = process.argv.slice(2);
const flag = name => args.includes('--' + name);
const opt = name => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const FRAMES = opt('out') || join(tmpdir(), 'island-reel-frames');
const only = opt('only')?.split(',');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------
// Shots. Each: season / night / time, `prep(cap)` in the page once before it rolls, `secs`, and `cam(u)`
// for u in 0..1 returning { pos:[x,y,z], look:[x,y,z] } (strings of page code, run in the page).
// `time` is the game's clock hour for the shot (0 to 24: 6 sunrise, 12 noon, 18 sunset). The game's day
// runs on its own (a full day takes 20 minutes), so each shot sets its hour and freezes the clock:
// the light is chosen, and it does not drift while the shot is filmed. Daylight for most, one golden hour.
// The island is about 100 m across; the race loop (the outer ring road) runs near its rim.
// ---------------------------------------------------------------------------------------------
const SHOTS = [
  { // 1. Coming in from the sea: a long wide arc that descends toward the start arch.
    name: 'arrive', season: 'summer', night: false, time: 9.5, secs: 7, // clear mid-morning
    cam: `u => { const e = ease(u), a = -2.3 + e*1.25, r = 210 - e*120, y = 120 - e*72;
      const g = cap.gate0; return { pos:[g.x*.35 + Math.cos(a)*r, y, g.z*.35 + Math.sin(a)*r], look:[g.x*(.2 + .5*e), 0, g.z*(.2 + .5*e)] }; }`,
  },
  { // 2. The race: chase a car round the loop, through the numbered gates, camera low and behind.
    name: 'race', season: 'summer', night: false, time: 17.4, secs: 7, // golden hour: the low camera shows the sunset sky
    prep: `cap.drive((cap.gateIdx - 40 + cap.loop.length) % cap.loop.length, 17)`,
    cam: `u => { const c = cap.car, b = 13, s = Math.sin(c.heading), k = Math.cos(c.heading), side = Math.sin(u*Math.PI)*5;
      return { pos:[c.x - s*b + k*side, 7.5, c.z - k*b - s*side], look:[c.x + s*9, 1.2, c.z + k*9] }; }`,
  },
  { // 3. Spring in town: a slow low orbit over the plaza and the island's people (ctx.chars).
    name: 'town', season: 'spring', night: false, time: 10.5, secs: 5,
    cam: `u => { const c = cap.crowd, a = 0.6 + u*0.85, r = 34, y = 21; return { pos:[c.x + Math.cos(a)*r, y, c.z + Math.sin(a)*r], look:[c.x, 1.5, c.z] }; }`,
  },
  { // 4. Inside one building (Andrew 2026-12-03, "add one view shot of the interior of one of the
    // buildings"): Blueberry Lab's Molecule Atrium (interiors/blueberry.js), a domed double-height
    // room with a benzene turning in a shaft of light. A slow drift round the molecule from the
    // front left, easing in and down; it stays inside the room, clear of the exit portal. The room's
    // labels and the player are hidden (enterRoom below). The room sits at x = spawn.x, the molecule
    // at z = -2.4, 3.4 m up.
    name: 'atrium', interior: 'blueberry', season: 'spring', night: false, time: 10.5, secs: 4.5, // indoors: the hour only sets up the next shot
    cam: `u => { const e = ease(u), cx = cap.room.x, a = -0.6 + e*0.55, r = 9.8 - e*1.2;
      return { pos:[cx + Math.sin(a)*r, 4.9 - e*0.5, -2.4 + Math.cos(a)*r], look:[cx + 0.3, 3.0, -2.4], fov:44 }; }`,
  },
  { // 5. One of the games: a roll down Skills Alley (bowling.js), the camera riding behind the ball.
    name: 'bowling', season: 'spring', night: false, time: 14, secs: 5,
    prep: `window.__island.launchGame('bowling'); setTimeout(() => window.__island.gameDebug('start'), 0); cap.thrown = false;`,
    cam: `u => { const L = cap.lane; if (!L) return { pos:[0, 60, 60], look:[0, 0, 0] };
      if (u > 0.12 && !cap.thrown) { cap.thrown = true; window.__island.gameDebug('throw:0.5:0'); }
      // High behind the bowler's left shoulder, easing down the lane after the ball. Wide of the
      // lane on the left (dz,-dx is screen left), so the diner on its right stays at the frame's
      // edge: the first cut, at 3.2 m and 8 m up, let it fill a third of the picture.
      const e = ease(u), dx = L.dx, dz = L.dz, back = 11 - e*5, side = 6, h = 11 - e*3, f = 0.45 + e*0.5;
      return { pos:[L.ox - dx*back + dz*side, h, L.oz - dz*back - dx*side], look:[L.ox + (L.cx - L.ox)*f, 0.4, L.oz + (L.cz - L.oz)*f] }; }`,
  },
  { // 6. Autumn: a wide high arc over the whole island, leaves falling.
    name: 'autumn', season: 'autumn', night: false, time: 15.5, secs: 5.5, // afternoon: a little warmth in the light, no haze
    cam: `u => { const a = 1.9 + u*1.0, r = 128, y = 100; return { pos:[Math.cos(a)*r, y, Math.sin(a)*r], look:[Math.cos(a)*22, -6, Math.sin(a)*22] }; }`,
  },
  { // 7. Winter, last: snow on the ground, a lower arc across the coast, fading back to the summer arrival.
    name: 'winter', season: 'winter', night: false, time: 11, secs: 5.5, // crisp, cool late-morning daylight
    cam: `u => { const a = 3.4 + u*0.82, r = 112, y = 58; return { pos:[Math.cos(a)*r, y, Math.sin(a)*r], look:[Math.cos(a)*18, 0, Math.sin(a)*18] }; }`,
  },
];
// ALL keeps the full list (sequence() and the poster need every shot); SHOTS is then emptied and
// refilled in place with only the shots --only asked for, or all of them.
const ALL = SHOTS.slice();
SHOTS.splice(0, SHOTS.length, ...ALL.filter(s => !only || only.includes(s.name)));

// ---------------------------------------------------------------------------------------------
// Static server for island/ (index.html + src/). three and cannon come from jsDelivr (its import map).
// ---------------------------------------------------------------------------------------------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
// Port 0 asks the OS for any free port; render() reads which one it got. The path check refuses
// anything outside island/.
function serve() {
  const server = createServer((req, res) => {
    const path = normalize(join(GAME, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!path.startsWith(GAME) || !existsSync(path) || statSync(path).isDirectory()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
    createReadStream(path).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

// The virtual clock, installed before the game's first line. Off until cap.freeze(): the game
// loads on real time, then every frame after is stepped by hand.
// CLOCK and SETUP below are never called in this script. puppeteer sends each function's source
// to Chrome and runs it inside the page, so `window` and `performance` in them are the page's,
// and they cannot see this script's variables.
const CLOCK = () => {
  const realNow = performance.now.bind(performance), realRaf = window.requestAnimationFrame.bind(window);
  let frozen = false, vt = 0, queue = [];
  performance.now = () => frozen ? vt : realNow();
  window.requestAnimationFrame = fn => { if (!frozen) return realRaf(t => (frozen ? queue.push(fn) : fn(t))); queue.push(fn); return queue.length; };
  window.__clock = {
    freeze() { if (!frozen) { vt = realNow(); frozen = true; } },
    step(ms) { vt += ms; const q = queue; queue = []; for (const fn of q) { try { fn(vt); } catch (e) { console.error(e); } } return q.length; },
  };
};

// Page-side setup once the game is ready: hide the HUD, widen the sun's shadow for aerial shots,
// switch off game pads, and install the camera and car hooks.
const SETUP = () => {
  const I = window.__island, ctx = I.ctx, { THREE, camera, state, sun } = ctx;
  const css = document.createElement('style');
  css.textContent = 'body > *:not(#stage){display:none!important} #stage{inset:0!important}';
  document.head.append(css);
  // Shadows across the whole island (the game keeps a 84 m box round the player).
  const sc = sun.shadow.camera; sc.left = sc.bottom = -125; sc.right = sc.top = 125; sc.far = 320; sc.updateProjectionMatrix();
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.map?.dispose(); sun.shadow.map = null;
  for (const s of ctx.modules.games?.stations || []) s.when = () => false; // never open a game's card mid-shot
  const ease = u => u < .5 ? 2*u*u : 1 - (-2*u + 2)**2/2;
  const cap = window.__cap = { ease, cam: null, u: 0, car: ctx.modules.car?.car, route: null, drive: null, gate0: { x: 0, z: 0 }, crowd: { x: 0, z: 6 } };
  // The car on rails: before the car's own step (order 10) put it on the loop, pointed along it,
  // at speed, so its wheels turn and it leans as it does when Andrew drives it.
  cap.drive = (startIdx, speed) => { cap.route = { i: startIdx, f: 0, speed }; ctx.modes.setMode('drive'); };
  ctx.onUpdate((dt) => {
    const R = cap.route, P = cap.loop; if (!R || !P || !cap.car) return;
    let d = R.speed*dt; while (d > 0) { const a = P[R.i % P.length], b = P[(R.i + 1) % P.length], L = Math.hypot(b.x - a.x, b.z - a.z); if (R.f + d < L) { R.f += d; d = 0; } else { d -= L - R.f; R.f = 0; R.i++; } }
    const a = P[R.i % P.length], b = P[(R.i + 1) % P.length], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, t = R.f/L;
    const c = P[(R.i + 6) % P.length];
    const car = cap.car; car.x = a.x + (b.x - a.x)*t; car.z = a.z + (b.z - a.z)*t; car.heading = Math.atan2(c.x - car.x, c.z - car.z); car.steer = 0;
    // stepCar moves it speed*dt along its heading next: start it that far back, so it lands on the loop.
    car.speed = R.speed; car.x -= Math.sin(car.heading)*R.speed*dt; car.z -= Math.cos(car.heading)*R.speed*dt;
  }, 9);
  // An interior is its own scene with its own camera. Go in through the game's own door
  // (enterInterior), then hide what is not the room: the player (attached to the room scene on
  // entry, so it is whatever the scene gained) and the room's text labels ("Exit (Esc)", "Next: ..."),
  // which are sprites; the additive glow sprites are light, so they stay.
  cap.room = null;
  cap.enterRoom = async id => {
    const room = await ctx.modules.interiors.get(id), before = new Set(room.scene.children);
    if (!await window.__island.enterInterior(id)) return false;
    const hide = room.scene.children.filter(c => !before.has(c));
    room.scene.traverse(o => { if (o.isSprite && o.material.blending !== THREE.AdditiveBlending) hide.push(o); });
    cap.room = { x: room.spawn?.x ?? 0, hide };
    return true;
  };
  cap.leaveRoom = () => {
    if (!cap.room) return; for (const o of cap.room.hide) o.visible = true; cap.room = null;
    window.__island.exitInterior();
  };
  // The camera: after the game's camera (90) or the room's (80, 88), before the sun (95) and the render.
  const v = new THREE.Vector3();
  ctx.onUpdate(() => {
    if (!cap.cam) return; const s = cap.cam(cap.u);
    const inside = state.mode === 'interior', cam = inside ? (state.interior.camera || ctx.interiorCamera) : camera;
    if (inside && cap.room) for (const o of cap.room.hide) o.visible = false; // a prompt may switch itself back on
    cam.position.set(...s.pos); v.set(...s.look); cam.lookAt(v); if (!inside) state.focus.copy(v);
    cam.fov = s.fov || 38; cam.updateProjectionMatrix();
  }, 92);
  return true;
};

// Stage 1. Starts the server and Chrome, loads the game, installs the hooks, then for each shot:
// set the season, build its camera function, let the scene settle, and save one JPEG per frame
// into <FRAMES>/<shot name>/.
async function render() {
  mkdirSync(FRAMES, { recursive: true });
  for (const s of SHOTS) rmSync(join(FRAMES, s.name), { recursive: true, force: true }); // --only keeps the other shots' frames
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
    protocolTimeout: 120000, // no single page call may hang the run
  });
  // Watchdog: a stalled GPU or page never leaves a Chrome behind. 40 min covers a full render.
  const watchdog = setTimeout(() => { console.error('capture-island: watchdog, killing Chrome'); browser.process()?.kill('SIGKILL'); server.close(); process.exit(2); }, 40*60*1000);
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => console.warn('[page]', e.message));
    await page.setViewport({ width: W, height: H, deviceScaleFactor: SS });
    await page.evaluateOnNewDocument(CLOCK);
    await page.evaluateOnNewDocument(() => localStorage.setItem('island.tutorial', 'done')); // or its marker stands in the shots
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__island?.ready, { timeout: 180000, polling: 500 });
    const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g?.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
    console.log('capture-island: renderer', gpu);
    await page.evaluate(() => window.__island.start(false));
    await sleep(1500);
    await page.evaluate(SETUP);
    // The race loop and the start gate (race.js track()), and where the island's people stand.
    // Unused as of 2026-12-04: `cap.startIdx`, set in the line below and never read.
    await page.evaluate(async () => {
      const cap = window.__cap, ctx = window.__island.ctx;
      try { const m = await import('./src/games/race.js'); const T = m.track(); if (T) { cap.loop = T.points; cap.gate0 = T.gates[0]; cap.startIdx = 0; } } catch (e) { console.warn(e); }
      const ch = (ctx.chars || []).map(c => c.g?.position).filter(Boolean);
      if (ch.length) { // the densest spot: the character with the most others within 25 m
        let best = ch[0], bn = -1; for (const p of ch) { const n = ch.filter(q => Math.hypot(q.x - p.x, q.z - p.z) < 25).length; if (n > bn) { bn = n; best = p; } }
        cap.crowd = { x: best.x, z: best.z };
      }
      // The start arch's place on the loop, so the race shot drives under it.
      if (cap.loop) { let bi = 0, bd = 1e9; cap.loop.forEach((p, i) => { const d = (p.x - cap.gate0.x)**2 + (p.z - cap.gate0.z)**2; if (d < bd) { bd = d; bi = i; } }); cap.gateIdx = bi; }
      // Skills Alley: the ball's home and the middle of the pins (as bowling.js finds them).
      const zone = ctx.zones.find(z => z.id === 'skills');
      if (zone) {
        const near = ctx.props.filter(p => Math.hypot(p.home[0] - zone.x, p.home[2] - zone.z) < 16);
        const pins = near.filter(p => p.body.mass === 0.5 && p.obj.children.some(ch => ch.isSprite)), ball = near.find(p => p.body.shapes[0]?.radius && !p.body.shapes[0].height);
        if (pins.length && ball) {
          const cx = pins.reduce((a, q) => a + q.home[0], 0)/pins.length, cz = pins.reduce((a, q) => a + q.home[2], 0)/pins.length, ox = ball.home[0], oz = ball.home[2];
          const l = Math.hypot(cx - ox, cz - oz) || 1; cap.lane = { ox, oz, cx, cz, dx: (cx - ox)/l, dz: (cz - oz)/l };
        }
      }
      // The clouds are left out: from above they read as floating grey balls (Andrew 2026-12-02,
      // "glowing blobs" is what he asked to lose), and the arrival flies right through them.
      for (const c of ctx.modules.map?.clouds || []) c.visible = false;
      window.__clock.freeze();
    });
    console.log('capture-island:', await page.evaluate(() => JSON.stringify({ loop: window.__cap.loop?.length, gateIdx: window.__cap.gateIdx, crowd: window.__cap.crowd, lane: window.__cap.lane })));

    // Moves the virtual clock on by n video frames; each step runs the game's queued frame once.
    const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__clock.step(1000/30 - 0.01); }, n);
    for (const shot of SHOTS) {
      const t0 = Date.now();
      const ok = await page.evaluate(async (s) => {
        const atm = window.__island.atmosphere; atm?.setSeason(s.season); atm?.setNight(s.night);
        // The hour last (it overrides setNight's fast-forward), then stop the clock for the shot.
        // `?.()` calls the function only if it exists, so this script still runs against an older game.
        atm?.setTimeOfDay?.(s.time); atm?.freezeTime?.(true);
        if (window.__island.gameDebug && window.__island.gameState?.()) window.__island.stopGame?.();
        const cap = window.__cap; cap.route = null; cap.u = 0;
        cap.leaveRoom();
        // A room builds on its first entry; give it 20 s (real time, the clock only freezes rAF).
        if (s.interior && !await Promise.race([cap.enterRoom(s.interior), new Promise(r => setTimeout(() => r(false), 20000))])) return false;
        // A shot's `cam` and `prep` are strings of code (functions cannot be sent to the page with
        // their surrounding variables). eval turns the text back into a function here, inside the
        // page; the odd `(0, eval)` spelling makes it run in the page's global scope.
        cap.cam = (0, eval)(`(cap, ease) => (${s.cam})`)(cap, cap.ease);
        if (s.prep) (0, eval)(`(cap) => { ${s.prep} }`)(cap);
        return true;
      }, { season: shot.season, night: shot.night, time: shot.time, cam: shot.cam, prep: shot.prep || '', interior: shot.interior || '' });
      if (!ok) throw new Error(`capture-island: could not enter the ${shot.interior} interior for the ${shot.name} shot`);
      await step(75); // 2.5 s for the season and the night to wash over, leaves to start falling
      await page.screenshot({ type: 'png' }); // thrown away: the first capture after a long run of steps can be a stale frame
      const n = flag('probe') ? 1 : Math.round(shot.secs*FPS);
      const dir = join(FRAMES, shot.name); mkdirSync(dir, { recursive: true });
      for (let i = 0; i < n; i++) {
        await page.evaluate(u => { window.__cap.u = u; }, flag('probe') ? 0.5 : i/(n - 1));
        await step(1);
        const buf = await page.screenshot({ type: 'png', optimizeForSpeed: true });
        await sharp(buf).resize(W, H, { kernel: 'lanczos3' }).jpeg({ quality: 94 }).toFile(join(dir, `${String(i).padStart(4, '0')}.jpg`));
        if (i % 30 === 0) process.stdout.write(`\r  ${shot.name} ${i}/${n}`);
      }
      console.log(`\r  ${shot.name}: ${n} frames in ${Math.round((Date.now() - t0)/1000)} s`);
    }
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => browser.process()?.kill());
    server.close();
  }
}

// Crossfade the shots into one numbered sequence, ending with a fade back into the first shot's
// opening frames (which are then dropped from the front), so the reel loops without a cut.
async function sequence() {
  const shots = ALL.map(s => s.name).filter(n => existsSync(join(FRAMES, n)));
  const lists = shots.map(n => readdirSync(join(FRAMES, n)).sort().map(f => join(FRAMES, n, f)));
  const seq = join(FRAMES, '_seq'); rmSync(seq, { recursive: true, force: true }); mkdirSync(seq);
  let k = 0;
  // Writes the next numbered frame: frame `a` alone, or `b` laid over `a` at opacity `w` (0..1),
  // which is one step of a crossfade.
  const put = async (a, b, w) => {
    const out = join(seq, `${String(k++).padStart(5, '0')}.jpg`);
    if (!b || w <= 0) return sharp(a).jpeg({ quality: 94 }).toFile(out);
    const top = await sharp(b).ensureAlpha(w).png().toBuffer();
    return sharp(a).composite([{ input: top }]).jpeg({ quality: 94 }).toFile(out);
  };
  for (let s = 0; s < lists.length; s++) {
    const cur = lists[s], next = lists[(s + 1) % lists.length];
    // Every shot's first XFADE frames live in the fade into it (shot 1's in the last fade).
    for (let i = XFADE; i < cur.length - XFADE; i++) await put(cur[i]);
    for (let i = 0; i < XFADE; i++) await put(cur[cur.length - XFADE + i], next[i], (i + 1)/(XFADE + 1));
  }
  return seq;
}

// Stage 3. Runs ffmpeg four times per size (two passes each for webm and mp4), then cuts the
// poster JPEG. Each row of the table in the loop is [file suffix, width, height, VP9 kbit/s,
// H.264 kbit/s].
function encode(seq) {
  // `ffmpeg` (imported above) is the path to the ffmpeg program; execFileSync runs it and waits.
  const ff = (...a) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
  const input = ['-framerate', String(FPS), '-i', join(seq, '%05d.jpg')];
  mkdirSync(OUT, { recursive: true });
  // Two-pass at a fixed bitrate, not a CRF: the island is all foliage and the camera never stops, so
  // a quality target ran the first VP9 cut to 11 MB. These land each file under ~4 MB for ~35 s
  // (the H.264 rates came down a little when the atrium shot made the reel 2 s longer).
  const pass = join(FRAMES, 'ffpass'), NULL = process.platform === 'win32' ? 'NUL' : '/dev/null';
  for (const [suffix, w, h, k9, k4] of [['', W, H, 820, 860], ['-sm', 854, 480, 420, 460]]) {
    const vf = ['-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`];
    const vp9 = ['-c:v', 'libvpx-vp9', '-b:v', `${k9}k`, '-maxrate', `${Math.round(k9*1.45)}k`, '-bufsize', `${k9*2}k`, '-row-mt', '1', '-tile-columns', '2', '-g', '120', '-deadline', 'good', '-an', '-passlogfile', pass];
    ff(...input, ...vf, ...vp9, '-cpu-used', '4', '-pass', '1', '-f', 'webm', NULL);
    ff(...input, ...vf, ...vp9, '-cpu-used', '1', '-pass', '2', join(OUT, `island-reel${suffix}.webm`));
    const x264 = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', `${k4}k`, '-maxrate', `${Math.round(k4*1.5)}k`, '-bufsize', `${k4*2}k`, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '120', '-an', '-passlogfile', pass];
    ff(...input, ...vf, ...x264, '-pass', '1', '-f', 'mp4', NULL);
    ff(...input, ...vf, ...x264, '-pass', '2', '-movflags', '+faststart', join(OUT, `island-reel${suffix}.mp4`));
  }
  // The poster: late in the arrival, once the camera has come down and the whole loop is in view
  // (the reel's first frame is mostly open sea). Still the first chapter, so its caption holds; it
  // is also what reduced motion shows.
  const poster = readdirSync(seq).sort()[Math.round(ALL[0].secs*FPS*0.7) - XFADE] || '00000.jpg';
  ff('-i', join(seq, poster), '-q:v', '5', join(OUT, 'island-reel.jpg'));
  for (const f of readdirSync(OUT).filter(f => f.startsWith('island-reel'))) console.log(`  ${f}: ${Math.round(statSync(join(OUT, f)).size/1024)} KB`);
}

// The script body: which stages run depends on the flags (see the usage lines at the top).
if (!flag('encode')) await render();
if (!flag('probe')) encode(await sequence());
else console.log('capture-island: probe stills in', FRAMES);
writeFileSync(join(FRAMES, 'done.txt'), new Date().toISOString());
