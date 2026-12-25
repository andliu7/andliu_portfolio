// Skills Alley bowling: five rolls at the ten skill pins map.js stands at the end of the lane.
// setup() finds those pins (knockable props), adds a pin-count scoreboard and a start mat.
// Scoring is simple on purpose: every pin down is a point, a strike is all ten in one roll.
//
// A roll (Andrew, 2026-10-12, replacing "drive into the ball"): first a spin bar you toggle
// between Hook left, Straight and Hook right (A / D, or tap), then a direction bar whose needle
// sweeps like the fishing tension bar. F (or Throw) stops it: the green middle sends the ball at
// the head pin, the edges angle it off by up to AIM radians. The ball is launched down the lane
// and the spin pushes it sideways while it rolls, so a hook from the edge can curve back in.
//
// Who moves what: while a game is on, the ball and pins are moved by bowling-physics.js (a small
// hand-written model: the ball rolls and hooks, pins have mass, tip over about their base and
// knock each other). This file throws the ball into it, copies its poses onto the models every
// frame, turns its hit list into sounds, and reads the score from which pins it says fell.
// Outside a game the pins are ordinary knockable props again, moved by the island's cannon
// physics, so the car can still plough through them.
import { kit, best } from './ui.js';
import { createSim, SPEC } from './bowling-physics.js';

export const meta = { title: 'Skills Alley Bowling', zoneId: 'skills', kind: 'world' };

const ROLLS = 5;
const AIM = 0.1;          // the bar's edge turns the throw this far off the head pin (radians)
const GREEN = 0.16;       // width of the green on the direction bar (0..1 of the bar)
const SWEEP = 2.6;        // needle speed (rad/s of its sine sweep; one pass is about 1.2 s)
const THROW = SPEC.throwSpeed;   // ball speed off the hand (m/s); the hook strength lives in bowling-physics.js
const SPINS = [['Hook left', -1], ['Straight', 0], ['Hook right', 1]];
let B = null;

const CSS = `
.bw-ui{position:absolute;left:50%;bottom:calc(64px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(400px,calc(100% - 40px));display:grid;gap:10px;justify-items:center;
  font:700 13px/1 Fredoka,system-ui,sans-serif;color:#1f2a44}
@media (pointer:coarse){.bw-ui{bottom:calc(150px + env(safe-area-inset-bottom,0px))}}
.bw-ui > span{display:inline-block;background:#fffaf0;border:3px solid #1f2a44;border-radius:999px;padding:5px 12px;box-shadow:0 3px 0 #0000002a}
.bw-spin{display:flex;width:100%;border:3px solid #1f2a44;border-radius:999px;background:#fffaf0;box-shadow:0 5px 0 #0000002a;overflow:hidden}
.bw-spin button{appearance:none;flex:1;border:0;background:none;padding:11px 6px;font:700 14px/1 Fredoka,system-ui,sans-serif;color:#1f2a44;cursor:pointer;touch-action:manipulation}
.bw-spin button + button{border-left:3px solid #1f2a44}
.bw-spin button.on{background:#e98a5a;color:#fffaf0}
.bw-track{position:relative;width:100%;height:30px;border:3px solid #1f2a44;border-radius:999px;background:repeating-linear-gradient(90deg,#fffaf0 0 18px,#f4ecdc 18px 36px);box-shadow:0 5px 0 #0000002a;overflow:hidden}
.bw-zone{position:absolute;top:0;bottom:0;background:#06d6a0;border-left:3px solid #1f2a44;border-right:3px solid #1f2a44}
.bw-needle{position:absolute;top:-3px;bottom:-3px;width:8px;margin-left:-4px;background:#1f2a44;border-radius:4px}
.bw-ui .gm-btn{font-size:17px;padding:14px 26px}
/* the phone's sticks would drive the car off the lane while you aim */
body.bw-aim :is(#stickL,#stickR){visibility:hidden}
`;

const ICON = `<svg viewBox="0 0 40 40" width="40" height="40"><path d="M20 4c3 0 4 3 3.4 6-.4 2 .6 3.4 2 6 2.6 5 2.6 12-1 18H15.6c-3.6-6-3.6-13-1-18 1.4-2.6 2.4-4 2-6C16 7 17 4 20 4z" fill="#fff" stroke="#1f2a44" stroke-width="2"/><path d="M16.8 12.5h6.4M16.3 15h7.4" stroke="#e5484d" stroke-width="2"/></svg>`;

export function setup(ctx, reg){
  const { THREE, CANNON, helpers: H } = ctx;
  const zone = ctx.zones.find(z => z.id === 'skills'); if(!zone) return;
  const f = H.frameOf(zone), c = Math.cos(f.ang), s = Math.sin(f.ang);
  const local = (x, z) => { const dx = x - zone.x, dz = z - zone.z; return [dx*c - dz*s, dx*s + dz*c]; };
  const near = ctx.props.filter(p => Math.hypot(p.home[0] - zone.x, p.home[2] - zone.z) < 16);
  const pins = near.filter(p => p.body.mass === 0.5 && p.body.shapes[0] instanceof CANNON.Cylinder && p.obj.children.some(ch => ch.isSprite))
    .map(p => { const [lx, lz] = local(p.home[0], p.home[2]); return { p, lx, lz }; })
    .sort((a, b) => b.lz - a.lz || a.lx - b.lx);   // head pin first, then row by row
  const ball = near.find(p => p.body.shapes[0] instanceof CANNON.Sphere) || null;
  // Triangle slots for the board: row from distance behind the head pin, column from lx order.
  const rows = []; for(const q of pins){ const row = rows.find(r => Math.abs(r.lz - q.lz) < 0.3); row ? row.list.push(q) : rows.push({ lz: q.lz, list: [q] }); }
  rows.forEach((r, ri) => r.list.sort((a, b) => a.lx - b.lx).forEach((q, ci) => { q.row = ri; q.col = ci; q.n = r.list.length; }));

  const g = new THREE.Group(); g.position.set(zone.x, 0, zone.z); g.rotation.y = f.ang; ctx.scene.add(g);
  // The physics works in lane coordinates (x across, z along, the zone's own frame), so hand it
  // the pins and ball where map.js actually stood them.
  const sim = createSim({ pins: pins.map(q => ({ x: q.lx, z: q.lz })), ball: ball ? (([x, z]) => ({ x, z }))(local(ball.home[0], ball.home[2])) : undefined });
  B = { zone, f, pins, ball, sim, local, down: new Set(), rolls: [], redraw: () => {} };

  // Scoreboard on the lane's left, a pin triangle that lights up, like a real alley's pinsetter panel.
  const draw = (gc, w, h) => {
    gc.fillStyle = '#2a2140'; gc.fillRect(0, 0, w, h);
    gc.fillStyle = '#ffd166'; H.F(gc, 700, 30); gc.fillText('SKILLS ALLEY', 18, 40);
    gc.fillStyle = '#c9b5ff'; H.F(gc, 600, 15); gc.fillText(B.rolls.length || B.live ? `ROLL ${Math.min(B.rolls.length + 1, ROLLS)} OF ${ROLLS}` : 'DRIVE ONTO THE MAT TO BOWL', 18, 64);
    const cx = w*0.72, top = 34, sp = 30;
    for(const q of pins){
      const x = cx + (q.col - (q.n - 1)/2)*sp, y = top + (rows.length - 1 - q.row)*sp*0.9 + 10;
      const up = !B.down.has(q);
      gc.beginPath(); gc.arc(x, y, 11, 0, 7); gc.fillStyle = up ? '#fffaf0' : '#4a3d66'; gc.fill();
      if(up){ gc.strokeStyle = '#e5484d'; gc.lineWidth = 3; gc.beginPath(); gc.arc(x, y, 6, 0, 7); gc.stroke(); }
    }
    const bw = 42, y0 = h - 70;
    for(let i=0;i<ROLLS;i++){
      const x = 18 + i*(bw + 6), v = B.rolls[i];
      gc.fillStyle = v === 10 ? '#ffd166' : '#fffaf0'; gc.fillRect(x, y0, bw, 40);
      gc.fillStyle = '#2a2140'; H.F(gc, 700, 22); gc.textAlign = 'center'; gc.fillText(v == null ? '' : v === 10 ? 'X' : String(v), x + bw/2, y0 + 29); gc.textAlign = 'left';
    }
    const total = B.rolls.reduce((a, b) => a + b, 0), bst = best.get('bowling')?.total;
    gc.fillStyle = '#fffaf0'; H.F(gc, 700, 26); gc.fillText(String(total), 18 + ROLLS*(bw + 6) + 6, y0 + 30);
    gc.fillStyle = '#c9b5ff'; H.F(gc, 600, 14); gc.fillText(bst != null ? `BEST ${bst}` : 'NO BEST YET', 18 + ROLLS*(bw + 6) + 6, y0 - 8);
  };
  H.board(g, -5.4, -3, 3.8, 2.3, draw, { rot: 0.3, frame: '#2a2140' });
  { const [bx, bz] = f.w(-5.4, -3); ctx.helpers.solidBox(bx, bz, f.ang + 0.3, 4.1, 0.5, 3); }
  const screen = g.children[g.children.length - 1].children.find(ch => ch.material?.map?.isCanvasTexture);
  B.redraw = () => { if(!screen) return; const t = screen.material.map, cv = t.image, gc = cv.getContext('2d'); gc.clearRect(0, 0, cv.width, cv.height); draw(gc, cv.width, cv.height); t.needsUpdate = true; };

  // Start mat beside the lane head.
  if(!pins.length) return;
  const mat = H.canvasTex(256, 256, (gc) => {
    gc.fillStyle = '#e98a5a'; gc.beginPath(); gc.arc(128, 128, 124, 0, 7); gc.fill();
    gc.strokeStyle = '#fffaf0'; gc.lineWidth = 8; gc.setLineDash([18, 12]); gc.beginPath(); gc.arc(128, 128, 108, 0, 7); gc.stroke();
    gc.fillStyle = '#fffaf0'; H.F(gc, 700, 56); gc.textAlign = 'center'; gc.fillText('BOWL', 128, 150);
  });
  const [mx, mz] = f.w(-4.2, 9);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), new THREE.MeshStandardMaterial({ map: mat.tex, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  pad.rotation.set(-Math.PI/2, 0, f.ang); pad.position.set(mx, 0.09, mz); pad.receiveShadow = true; ctx.scene.add(pad);
  reg.station({ id: 'bowling', x: mx, z: mz, r: 2.1, when: m => m === 'drive' || m === 'walk' });
  B.redraw();
}

function resetProp(p){
  const b = p.body, h = p.home;
  b.type = 1;   // CANNON.Body.DYNAMIC: an ordinary knockable prop again (see takeOver below)
  b.position.set(h[0], h[1], h[2]); b.quaternion.setFromEuler(0, h[3], 0); b.velocity.setZero(); b.angularVelocity.setZero(); b.wakeUp();
  p.obj.position.set(h[0], h[1], h[2]); p.obj.quaternion.copy(b.quaternion);
}

export function start(ctx, api){
  const K = kit(ctx, api);
  if(!B?.pins.length){
    K.card({ icon: ICON, color: '#e98a5a', eyebrow: 'Skills Alley', title: 'The pins wandered off', body: 'This alley has no pins right now. Try again after a reload.', secondary: ['Close', () => api.stop()] });
    return { stop(){ K.destroy(); }, state: () => ({ phase: 'unavailable' }) };
  }
  const S = { phase: 'intro', roll: 0, settle: 0, cap: 0, wait: 0, total: 0, strikes: 0, spin: 0, t: 0, needle: 0.5, aim: 0 };
  const { zone, f, pins, ball, sim } = B;
  const offs = [];
  const snd = ctx.sound?.sfx || {};

  /* ---------- handing the pins and ball to the bowling physics ---------- */
  // A cannon body of type KINEMATIC (4) is one that code moves by hand: cannon no longer pushes it
  // about, so the two physics never fight. resetProp() turns each back into a normal prop.
  function takeOver(){ for(const p of [...pins.map(q => q.p), ball].filter(Boolean)){ p.body.type = 4; p.body.velocity.setZero(); p.body.angularVelocity.setZero(); } }
  // Copy one pose from lane coordinates onto a prop. The lane is turned by f.ang about the
  // upright axis, so positions go through f.w() and rotations get that turn put in front.
  const hs = Math.sin(f.ang/2), hc = Math.cos(f.ang/2);
  function place(p, pose){
    const [x, z] = f.w(pose.x, pose.z), q = pose.q;
    // quaternion product (turn about y by f.ang) * q, written out
    const qx = hc*q[0] + hs*q[2], qy = hc*q[1] + hs*q[3], qz = hc*q[2] - hs*q[0], qw = hc*q[3] - hs*q[1];
    p.body.position.set(x, pose.y, z); p.body.quaternion.set(qx, qy, qz, qw);
    p.obj.position.set(x, pose.y, z); p.obj.quaternion.set(qx, qy, qz, qw);
  }
  function drawSim(){ pins.forEach((q, i) => place(q.p, sim.pinPose(i))); if(ball) place(ball, sim.ballPose()); }
  // The car is the one outside thing that can wander onto the lane: tell the physics where it is.
  function carBlocker(){
    const P = ctx.state.player, car = ctx.modules.car;
    if(ctx.state.mode !== 'drive' || !car){ sim.setBlocker(null); return; }
    const [x, z] = B.local(P.x, P.z), sp = P.speed || 0, [vx, vz] = B.local(zone.x + Math.sin(P.heading)*sp, zone.z + Math.cos(P.heading)*sp);
    sim.setBlocker({ x, z, r: car.radius || 1.5, vx, vz });
  }
  // Turn what the physics says happened this frame into sounds. Loudest first, at most four new
  // ones a frame; sound.js keeps the total under its ceiling however many pins go at once.
  function hear(events){
    events.sort((a, b) => b.strength - a.strength);
    for(const e of events.slice(0, 4)){
      if(e.type === 'ball-pin') snd.pinCrack?.(e.strength);
      else if(e.type === 'pin-pin') snd.pinClatter?.(e.strength);
      else if(e.type === 'gutter') snd.gutter?.(e.strength);
      else if(e.type === 'backstop') snd.gutter?.(e.strength*0.7);
      else snd.pinDrop?.(e.strength);              // 'floor' and 'wall'
    }
  }
  const quiet = () => ctx.sound?.rumble?.(null);

  /* ---------- the aim panel: spin toggle, direction bar, Throw ---------- */
  if(!document.getElementById('bw-css')){ const st = document.createElement('style'); st.id = 'bw-css'; st.textContent = CSS; document.head.append(st); }
  const ui = document.createElement('div'); ui.className = 'bw-ui'; ui.hidden = true;
  ui.innerHTML = `<span>Pick a spin, then stop the needle in the green <kbd>F</kbd></span>
    <div class="bw-spin" role="radiogroup" aria-label="Spin">${SPINS.map(([l, v]) => `<button type="button" role="radio" data-s="${v}">${l}</button>`).join('')}</div>
    <div class="bw-track"><div class="bw-zone"></div><div class="bw-needle"></div></div>
    <button type="button" class="gm-btn primary on">Throw <kbd>F</kbd></button>`;
  K.el.append(ui);
  const zoneEl = ui.querySelector('.bw-zone'), needleEl = ui.querySelector('.bw-needle');
  zoneEl.style.left = ((0.5 - GREEN/2)*100) + '%'; zoneEl.style.width = (GREEN*100) + '%';
  const spinBtns = [...ui.querySelectorAll('.bw-spin button')];
  function setSpin(v){
    S.spin = Math.max(-1, Math.min(1, v));
    spinBtns.forEach(b => { const on = +b.dataset.s === S.spin; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  }
  spinBtns.forEach(b => b.addEventListener('click', () => { setSpin(+b.dataset.s); K.sfx.tick(); }));
  ui.querySelector('.gm-btn').addEventListener('click', () => { throwBall(); ctx.renderer.domElement.focus?.({ preventScroll: true }); });
  setSpin(0);
  const aimKeys = (code, down) => {
    if(!down) return;
    if(code === 'KeyF' || code === 'Enter' || code === 'Space') throwBall();
    else if(code === 'KeyA' || code === 'ArrowLeft') { setSpin(S.spin - 1); K.sfx.tick(); }
    else if(code === 'KeyD' || code === 'ArrowRight') { setSpin(S.spin + 1); K.sfx.tick(); }
    else if(code === 'Escape') api.stop();
  };
  function aiming(on){
    ui.hidden = !on;
    document.body.classList.toggle('bw-aim', on);
    // the Skills zone card would sit under the panel: close it, as its x would (it returns on the next visit)
    if(on){ ctx.modules.touch?.release?.(); ctx.hud?.card?.classList.remove('on'); K.capture(aimKeys); } else K.capture(null);
  }
  // The lane's direction, from the ball toward the middle of the pins.
  function laneDir(){
    const cx = pins.reduce((a, q) => a + q.p.home[0], 0)/pins.length, cz = pins.reduce((a, q) => a + q.p.home[2], 0)/pins.length;
    const [ox, oz] = ball ? [ball.home[0], ball.home[2]] : f.w(0, 3.5);
    let dx = cx - ox, dz = cz - oz; const l = Math.hypot(dx, dz) || 1;
    return { x: dx/l, z: dz/l };
  }
  function throwBall(){
    if(S.phase !== 'aim' || !ball) return;
    S.aim = (S.needle - 0.5)*2*AIM;
    const d = laneDir(), c = Math.cos(S.aim), sn = Math.sin(S.aim);
    const vx = d.x*c - d.z*sn, vz = d.x*sn + d.z*c;
    // (vx, vz) is the throw in world coordinates; the physics wants it in the lane's own frame.
    // local() also subtracts the zone centre, so feed it a point that far from the centre.
    const [lx, lz] = B.local(zone.x + vx, zone.z + vz);
    sim.launch({ dirX: lx, dirZ: lz, spin: S.spin, speed: THROW });
    const inGreen = Math.abs(S.needle - 0.5) <= GREEN/2;
    K.toast(inGreen ? 'Right down the middle!' : S.needle < 0.5 ? 'A little left' : 'A little right', inGreen ? 'good' : undefined);
    snd.release ? snd.release() : K.sfx.pop?.();
    aiming(false); B.down.clear(); hud();
    S.phase = 'rolling'; S.settle = 0; S.cap = 0;
  }

  function resetLane(placeCar){
    pins.forEach(q => resetProp(q.p)); if(ball) resetProp(ball);
    sim.reset(); quiet();
    B.down.clear();
    if(placeCar && ctx.state.mode === 'drive'){
      // Line the car up behind the ball, aimed at the middle of the pins, whatever way the lane runs.
      const cx = pins.reduce((a, q) => a + q.p.home[0], 0)/pins.length, cz = pins.reduce((a, q) => a + q.p.home[2], 0)/pins.length;
      const [ox, oz] = ball ? [ball.home[0], ball.home[2]] : f.w(0, 3.5); let dx = ox - cx, dz = oz - cz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      ctx.modes.placePlayer(ox + dx*6.5, oz + dz*6.5, Math.atan2(-dx, -dz));
    }
    B.redraw();
  }
  function hud(){ K.hud.set('roll', `${Math.min(S.roll + 1, ROLLS)}/${ROLLS}`); K.hud.set('down', String(B.down.size)); K.hud.set('total', String(S.total)); }
  function intro(){
    S.phase = 'intro'; K.hud.show(false); B.live = false;
    const b = best.get('bowling');
    K.card({ icon: ICON, color: '#e98a5a', eyebrow: 'Skills Alley', title: 'Knock down the skills',
      body: `Five rolls at ten skill pins. Pick a spin, then stop the needle in the green to send the ball straight at the head pin. A hook can curve a wide throw back in. Every pin down is a point.`,
      stats: [['Best', b?.total != null ? `${b.total}/50` : 'none yet'], ['Rolls', String(ROLLS)]],
      keys: '<kbd>A</kbd><kbd>D</kbd> spin · <kbd>F</kbd> throw · <kbd>Esc</kbd> quit',
      primary: ['Bowl', go], secondary: ['Not now', () => api.stop()] });
  }
  function go(){
    if(ctx.state.mode === 'interior') ctx.modes.exitInterior();
    if(ctx.state.mode !== 'drive') ctx.modes.setMode('drive');
    B.rolls = []; S.roll = 0; S.total = 0; S.strikes = 0; B.live = true; S.test = false;
    K.hud.chips([['roll', 'Roll', true], ['down', 'Pins down'], ['total', 'Score']]); K.hud.show(true);
    ready();
  }
  function ready(){
    resetLane(true); takeOver(); drawSim(); S.phase = 'aim'; S.settle = 0; S.cap = 0; S.t = 0; hud();
    K.big(`Roll ${S.roll + 1}`, true); K.hint('<kbd>A</kbd><kbd>D</kbd> spin · <kbd>F</kbd> throw · <kbd>Esc</kbd> quit');
    aiming(true);
  }
  function result(){
    const n = B.down.size; B.rolls.push(n); S.total += n; if(n === pins.length) S.strikes++;
    S.phase = 'result'; S.wait = 2.2; hud(); B.redraw();
    quiet();
    if(n === pins.length){ K.big('STRIKE!'); snd.strike ? snd.strike() : K.sfx.win(); K.confetti(50); } else if(n === 0){ K.big('Gutter ball', true); K.sfx.bad(); } else { K.big(`${n} pin${n > 1 ? 's' : ''}`, true); K.sfx.good(n); }
  }
  function end(){
    S.phase = 'done'; K.hint(null); B.live = false; K.hud.show(false); aiming(false);
    const old = best.get('bowling'); const isBest = !S.test && S.total > 0 && (old?.total == null || S.total > old.total);
    if(isBest) best.set('bowling', { total: S.total, strikes: S.strikes });
    B.redraw(); if(isBest) K.confetti(70);
    api.end({ total: S.total, strikes: S.strikes, newBest: isBest });
    K.card({ icon: ICON, color: isBest ? '#06d6a0' : '#e98a5a', eyebrow: S.test ? 'Test round, not saved' : isBest ? 'New high score' : 'Game over', title: `${S.total} of ${pins.length*ROLLS}`,
      body: S.strikes ? `${S.strikes} strike${S.strikes > 1 ? 's' : ''}. The skills are back on their feet for the next bowler.` : 'No strikes this time. Line the ball up with the head pin.',
      stats: [['Score', String(S.total), isBest], ['Strikes', String(S.strikes)], ['Best', isBest ? String(S.total) : old?.total != null ? String(old.total) : '-']],
      primary: ['Bowl again', go], secondary: ['Done', () => api.stop()] });
  }
  const quit = () => { if(S.phase !== 'intro' && S.phase !== 'done') api.stop(); };
  offs.push(ctx.bus.on('action:exit', quit), ctx.bus.on('teleport', quit), ctx.bus.on('interior:enter', quit));

  intro();
  return {
    update(dt){
      if(S.phase === 'aim'){
        // The needle sweeps the direction bar.
        S.t += dt; S.needle = 0.5 + 0.5*Math.sin(S.t*SWEEP - Math.PI/2);
        needleEl.style.left = (S.needle*100) + '%';
        return;
      }
      if(S.phase === 'rolling'){
        const P = ctx.state.player;
        if(Math.hypot(P.x - zone.x, P.z - zone.z) > 45){ api.stop(); return; }
        // Move the ball and pins on by this frame's time, then show and hear what happened.
        carBlocker();
        hear(sim.advance(dt));
        drawSim();
        const bl = sim.ball, sp = Math.hypot(bl.vx, bl.vz);
        ctx.sound?.rumble?.(sp > 0.3 ? sp/THROW : null, !!bl.gutter);
        // The score is read from the physics: which pins it says are down.
        const fell = sim.down(); let changed = false;
        pins.forEach((q, i) => { if(fell[i] && !B.down.has(q)){ B.down.add(q); changed = true; } });
        if(changed){ hud(); B.redraw(); }
        S.cap += dt;
        S.settle = sim.moving() ? 0 : S.settle + dt;
        if(S.settle > 1.2 || S.cap > 8 || (B.down.size === pins.length && S.cap > 1.6)) result();
      } else if(S.phase === 'result'){
        hear(sim.advance(dt)); drawSim();          // pins still rolling finish their roll
        S.wait -= dt;
        if(S.wait <= 0){ S.roll++; if(S.roll >= ROLLS) end(); else ready(); }
      }
    },
    stop(){ offs.forEach(o => o?.()); aiming(false); quiet(); sim.setBlocker(null); B.live = false; if(S.phase !== 'intro') resetLane(false); B.rolls = []; B.redraw(); K.destroy(); },
    state: () => ({ phase: S.phase, roll: S.roll + 1, rolls: B.rolls.slice(), down: B.down.size, total: S.total, pins: pins.length, spin: S.spin, needle: +S.needle.toFixed(3), aim: +S.aim.toFixed(3) }),
    debug(cmd){
      if(cmd !== 'start') S.test = true;
      if(cmd === 'start' && (S.phase === 'intro' || S.phase === 'done')){ K.closeCard(); go(); return S.phase; }
      // throw:<needle 0..1>:<spin -1|0|1>, a test hook that sets the bar and throws
      if(typeof cmd === 'string' && cmd.startsWith('throw') && S.phase === 'aim'){
        const [, n, sp] = cmd.split(':'); setSpin(+(sp || 0)); S.needle = n === undefined ? 0.5 : +n; throwBall(); return 'thrown';
      }
      if(cmd === 'knock' && (S.phase === 'aim' || S.phase === 'rolling')){
        // A test hook: shove three pins in four down the lane, as if something swept through them.
        sim.pins.forEach((p, i) => { if(i % 4 === 3) return; p.vz = -6; p.wz = -8; });
        if(S.phase === 'aim'){ aiming(false); S.phase = 'rolling'; S.settle = 0; S.cap = 0; }
        return 'knocked';
      }
      return S.phase;
    },
  };
}
