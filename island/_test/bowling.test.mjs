// The bowling physics on its own, no browser: src/games/bowling-physics.js. Run: node bowling.test.mjs
// simulate() plays one whole throw and reports which pins fell. aim is the angle off straight in
// radians (the game's direction bar reaches 0.1 either way), spin is -1, 0 or 1.
import assert from 'node:assert/strict';
const { simulate, createSim, SPEC, STEP } = await import(new URL('../src/games/bowling-physics.js', import.meta.url).href);
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

ok('the same throw gives exactly the same result', () => {
  for(const t of [{ aim: 0 }, { aim: 0.033, spin: 1 }, { aim: -0.071 }]) assert.deepEqual(simulate(t), simulate(t));
});
ok('the frame rate does not change which pins fall or where they end up', () => {
  for(const t of [{ aim: 0 }, { aim: 0.047, spin: -1 }]){
    const base = simulate({ ...t, frame: 1/60 });
    for(const frame of [1/30, 1/144, 0.0237, 1/17]){
      const r = simulate({ ...t, frame });
      assert.deepEqual(r.down, base.down);
      // the run stops a frame or so apart, so compare resting places to the centimetre
      r.pins.forEach((p, i) => { assert.ok(Math.abs(p[0] - base.pins[i][0]) < 0.01 && Math.abs(p[1] - base.pins[i][1]) < 0.01, `pin ${i} at frame ${frame}`); });
    }
  }
});
ok('a hard throw down the middle fells most of the pins', () => {
  const r = simulate({ aim: 0 }); assert.ok(r.count >= 8, `only ${r.count} fell`); assert.equal(r.gutter, false);
});
ok('a gutter ball fells none', () => {
  for(const t of [{ aim: 0.2 }, { aim: -0.2 }, { aim: -0.1, spin: -1 }]){ const r = simulate(t); assert.equal(r.gutter, true); assert.equal(r.count, 0, JSON.stringify(t)); }
});
ok('a throw wide of the middle leaves pins standing', () => {
  for(const aim of [0.07, -0.07, 0.1]){ const r = simulate({ aim }); assert.ok(r.count >= 1 && r.count <= 8, `aim ${aim}: ${r.count}`); }
});
ok('a slow ball knocks fewer than a hard one', () => {
  assert.ok(simulate({ speed: 4 }).count < simulate({ speed: SPEC.throwSpeed }).count);
});
ok('results differ across the bar: not every throw is the same', () => {
  const counts = new Set(); for(let a = -0.1; a <= 0.1001; a += 0.01) counts.add(simulate({ aim: a }).count);
  assert.ok(counts.size >= 4, [...counts].join(','));
});
ok('a hook curves the ball: it ends up to the side a straight ball does not', () => {
  const sim = createSim({ pins: [] });          // empty lane, just the ball
  const endX = spin => { sim.reset(); sim.launch({ spin }); for(let i = 0; i < 100; i++) sim.step(STEP); return sim.ball.x; };
  assert.ok(Math.abs(endX(0)) < 1e-9); assert.ok(endX(1) > 0.3); assert.ok(endX(-1) < -0.3);
});
ok('the ball rolls: its picture turns by distance / radius', () => {
  const sim = createSim({ pins: [] }); sim.launch({});
  for(let i = 0; i < 60; i++) sim.step(STEP);
  // a quaternion's w is cos(angle / 2); the angle turned should be the distance rolled over the radius
  const want = sim.ball.rolled/SPEC.ballR, got = 2*Math.acos(Math.max(-1, Math.min(1, sim.ball.q[3])));
  const wrap = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  assert.ok(wrap(want - got) < 0.02 || wrap(want + got) < 0.02, `${want} vs ${got}`);
});
ok('pins tip over rather than vanish: a felled pin passes through every angle on the way down', () => {
  const sim = createSim(); sim.launch({});
  const seen = new Set(); let moved = false;
  for(let i = 0; i < 600; i++){ sim.step(STEP); const p = sim.pins[0], th = Math.hypot(p.tx, p.tz); seen.add(Math.floor(th*4)); if(Math.hypot(p.x - p.hx, p.z - p.hz) > 0.3) moved = true; }
  assert.ok(sim.pins[0].down && moved); assert.ok(seen.size >= 6, 'tilt buckets seen: ' + [...seen]);
});
ok('a light tap rocks a pin and it settles upright again', () => {
  const sim = createSim({ pins: [{ x: 0, z: -8 }] }); sim.pins[0].wz = -1.0;
  let peak = 0; for(let i = 0; i < 600; i++){ sim.step(STEP); peak = Math.max(peak, Math.hypot(sim.pins[0].tx, sim.pins[0].tz)); }
  assert.ok(peak > 0.03 && peak < 0.36, 'peak tilt ' + peak); assert.equal(sim.count(), 0); assert.equal(Math.hypot(sim.pins[0].tx, sim.pins[0].tz), 0);
});
ok('a pin sent sliding into another knocks it over, and a gentle nudge does not', () => {
  const run = v => { const sim = createSim({ pins: [{ x: 0, z: -8 }, { x: 0.1, z: -8.7 }] }); sim.pins[0].vz = -v; for(let i = 0; i < 600; i++) sim.step(STEP); return sim.down(); };
  assert.equal(run(7)[1], true); assert.deepEqual(run(3), [false, false]);
});
console.log(`${n} passed`);
