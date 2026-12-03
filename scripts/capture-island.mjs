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

const args = process.argv.slice(2);
const flag = name => args.includes('--' + name);
const opt = name => args.find(a => a.startsWith(`--${name}=`))?.split('=')[1];
const FRAMES = opt('out') || join(tmpdir(), 'island-reel-frames');
const only = opt('only')?.split(',');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------
// Shots. Each: season / night, `prep(cap)` in the page once before it rolls, `secs`, and `cam(u)`
// for u in 0..1 returning { pos:[x,y,z], look:[x,y,z] } (strings of page code, run in the page).
// The island is about 100 m across; the race loop (the outer ring road) runs near its rim.
// ---------------------------------------------------------------------------------------------
const SHOTS = [
  { // 1. Coming in from the sea: a long wide arc that descends toward the start arch.
    name: 'arrive', season: 'summer', night: false, secs: 7,
    cam: `u => { const e = ease(u), a = -2.3 + e*1.25, r = 210 - e*120, y = 120 - e*72;
      const g = cap.gate0; return { pos:[g.x*.35 + Math.cos(a)*r, y, g.z*.35 + Math.sin(a)*r], look:[g.x*(.2 + .5*e), 0, g.z*(.2 + .5*e)] }; }`,
  },
  { // 2. The race: chase a car round the loop, through the numbered gates, camera low and behind.
    name: 'race', season: 'summer', night: false, secs: 7,
    prep: `cap.drive((cap.gateIdx - 40 + cap.loop.length) % cap.loop.length, 17)`,
    cam: `u => { const c = cap.car, b = 13, s = Math.sin(c.heading), k = Math.cos(c.heading), side = Math.sin(u*Math.PI)*5;
      return { pos:[c.x - s*b + k*side, 7.5, c.z - k*b - s*side], look:[c.x + s*9, 1.2, c.z + k*9] }; }`,
  },
  { // 3. Spring in town: a slow low orbit over the plaza and the island's people (ctx.chars).
    name: 'town', season: 'spring', night: false, secs: 6,
    cam: `u => { const c = cap.crowd, a = 0.6 + u*1.0, r = 34, y = 21; return { pos:[c.x + Math.cos(a)*r, y, c.z + Math.sin(a)*r], look:[c.x, 1.5, c.z] }; }`,
  },
  { // 4. One of the games: a roll down Skills Alley (bowling.js), the camera riding behind the ball.
    name: 'bowling', season: 'spring', night: false, secs: 5,
    prep: `window.__island.launchGame('bowling'); setTimeout(() => window.__island.gameDebug('start'), 0); cap.thrown = false;`,
    cam: `u => { const L = cap.lane; if (!L) return { pos:[0, 60, 60], look:[0, 0, 0] };
      if (u > 0.12 && !cap.thrown) { cap.thrown = true; window.__island.gameDebug('throw:0.5:0'); }
      // High behind the bowler's left shoulder, easing down the lane after the ball. Wide of the
      // lane on the left (dz,-dx is screen left), so the diner on its right stays at the frame's
      // edge: the first cut, at 3.2 m and 8 m up, let it fill a third of the picture.
      const e = ease(u), dx = L.dx, dz = L.dz, back = 11 - e*5, side = 6, h = 11 - e*3, f = 0.45 + e*0.5;
      return { pos:[L.ox - dx*back + dz*side, h, L.oz - dz*back - dx*side], look:[L.ox + (L.cx - L.ox)*f, 0.4, L.oz + (L.cz - L.oz)*f] }; }`,
  },
  { // 5. Autumn: a wide high arc over the whole island, leaves falling.
    name: 'autumn', season: 'autumn', night: false, secs: 6,
    cam: `u => { const a = 1.9 + u*1.1, r = 128, y = 100; return { pos:[Math.cos(a)*r, y, Math.sin(a)*r], look:[Math.cos(a)*22, -6, Math.sin(a)*22] }; }`,
  },
  { // 6. Winter, last: snow on the ground, a lower arc across the coast, fading back to the summer arrival.
    name: 'winter', season: 'winter', night: false, secs: 6,
    cam: `u => { const a = 3.4 + u*0.9, r = 112, y = 58; return { pos:[Math.cos(a)*r, y, Math.sin(a)*r], look:[Math.cos(a)*18, 0, Math.sin(a)*18] }; }`,
  },
];
const ALL = SHOTS.slice();
SHOTS.splice(0, SHOTS.length, ...ALL.filter(s => !only || only.includes(s.name)));

// ---------------------------------------------------------------------------------------------
// Static server for island/ (index.html + src/). three and cannon come from jsDelivr (its import map).
// ---------------------------------------------------------------------------------------------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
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
  // The camera: after the game's camera (90), before the sun (95) and the render.
  const v = new THREE.Vector3();
  ctx.onUpdate(() => {
    if (!cap.cam) return; const s = cap.cam(cap.u);
    camera.position.set(...s.pos); v.set(...s.look); camera.lookAt(v); state.focus.copy(v);
    camera.fov = 38; camera.updateProjectionMatrix();
  }, 92);
  return true;
};

async function render() {
  mkdirSync(FRAMES, { recursive: true });
  for (const s of SHOTS) rmSync(join(FRAMES, s.name), { recursive: true, force: true }); // --only keeps the other shots' frames
  const server = await serve();
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => console.warn('[page]', e.message));
    await page.setViewport({ width: W, height: H, deviceScaleFactor: SS });
    await page.evaluateOnNewDocument(CLOCK);
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__island?.ready, { timeout: 180000, polling: 500 });
    const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g?.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
    console.log('capture-island: renderer', gpu);
    await page.evaluate(() => window.__island.start(false));
    await sleep(1500);
    await page.evaluate(SETUP);
    // The race loop and the start gate (race.js track()), and where the island's people stand.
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

    const step = (n = 1) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__clock.step(1000/30 - 0.01); }, n);
    for (const shot of SHOTS) {
      const t0 = Date.now();
      await page.evaluate((s) => {
        const atm = window.__island.atmosphere; atm?.setSeason(s.season); atm?.setNight(s.night);
        if (window.__island.gameDebug && window.__island.gameState?.()) window.__island.stopGame?.();
        const cap = window.__cap; cap.route = null; cap.u = 0;
        cap.cam = (0, eval)(`(cap, ease) => (${s.cam})`)(cap, cap.ease);
        if (s.prep) (0, eval)(`(cap) => { ${s.prep} }`)(cap);
      }, { season: shot.season, night: shot.night, cam: shot.cam, prep: shot.prep || '' });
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

function encode(seq) {
  const ff = (...a) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...a], { stdio: 'inherit' });
  const input = ['-framerate', String(FPS), '-i', join(seq, '%05d.jpg')];
  mkdirSync(OUT, { recursive: true });
  // Two-pass at a fixed bitrate, not a CRF: the island is all foliage and the camera never stops, so
  // a quality target ran the first VP9 cut to 11 MB. These land each file under ~4 MB for ~33 s.
  const pass = join(FRAMES, 'ffpass'), NULL = process.platform === 'win32' ? 'NUL' : '/dev/null';
  for (const [suffix, w, h, k9, k4] of [['', W, H, 820, 900], ['-sm', 854, 480, 420, 480]]) {
    const vf = ['-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`];
    const vp9 = ['-c:v', 'libvpx-vp9', '-b:v', `${k9}k`, '-maxrate', `${Math.round(k9*1.45)}k`, '-bufsize', `${k9*2}k`, '-row-mt', '1', '-tile-columns', '2', '-g', '120', '-deadline', 'good', '-an', '-passlogfile', pass];
    ff(...input, ...vf, ...vp9, '-cpu-used', '4', '-pass', '1', '-f', 'webm', NULL);
    ff(...input, ...vf, ...vp9, '-cpu-used', '1', '-pass', '2', join(OUT, `island-reel${suffix}.webm`));
    const x264 = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', `${k4}k`, '-maxrate', `${Math.round(k4*1.5)}k`, '-bufsize', `${k4*2}k`, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '120', '-an', '-passlogfile', pass];
    ff(...input, ...vf, ...x264, '-pass', '1', '-f', 'mp4', NULL);
    ff(...input, ...vf, ...x264, '-pass', '2', '-movflags', '+faststart', join(OUT, `island-reel${suffix}.mp4`));
  }
  // The poster: late in the arrival, once the haze has cleared and the whole loop is in view (the
  // reel's first frame is mostly morning haze). Still the first chapter, so its caption holds; it
  // is also what reduced motion shows.
  const poster = readdirSync(seq).sort()[Math.round(ALL[0].secs*FPS*0.7) - XFADE] || '00000.jpg';
  ff('-i', join(seq, poster), '-q:v', '5', join(OUT, 'island-reel.jpg'));
  for (const f of readdirSync(OUT).filter(f => f.startsWith('island-reel'))) console.log(`  ${f}: ${Math.round(statSync(join(OUT, f)).size/1024)} KB`);
}

if (!flag('encode')) await render();
if (!flag('probe')) encode(await sequence());
else console.log('capture-island: probe stills in', FRAMES);
writeFileSync(join(FRAMES, 'done.txt'), new Date().toISOString());
