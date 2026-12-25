// Bowling physics for Skills Alley: a small hand-written rigid-body approximation, no library.
// Pure maths: nothing here touches three.js, the page or the sound, so node can run it in a test
// (see _test/bowling.test.mjs) and bowling.js only has to copy the poses onto the models.
//
// The ideas, in the order the code uses them:
//  - Lane coordinates. x runs across the lane, z along it; the ball starts at +z and rolls toward
//    -z, where the pins stand. y is up. bowling.js converts to and from world coordinates.
//  - Fixed timestep. The world always advances in steps of exactly 1/120 s, however long a browser
//    frame took. advance(dt) banks the frame time and spends it one step at a time, so the same
//    throw gives the same result at any frame rate. What is left over (a fraction of a step) is
//    used to blend between the last two states when drawing ("interpolation"), which keeps the
//    fast ball smooth.
//  - The ball is a sphere that rolls: it keeps its momentum, slows a little from rolling
//    friction, and a hook pushes it sideways harder the further it has rolled (a real ball skids
//    first and bites late). Its picture is spun by exactly distance / radius, so it rolls rather
//    than slides.
//  - A pin is two things at once. In the lane plane it is a puck with mass that slides and is
//    knocked about. Upright, it is also a tippable post: a hit above the floor tilts it, gravity
//    pulls a small tilt back upright (a wobble) and a tilt past the balance angle the rest of the
//    way down. So a hard hit throws a pin over, a graze leaves it rocking on its base.
//  - Collisions treat a pin as a capsule (a line from its foot to its head, with a radius), tilted
//    however the pin is tilted, so a pin lying down is long and sweeps others over. Every contact
//    is settled with an impulse (a sudden change of momentum) that makes the two bodies part at
//    'restitution' times the speed they met at, plus a little sideways friction.
//  - Nothing here uses Math.random, so the same throw always gives the same pins.

export const SPEC = {
  ballR: 0.55, ballM: 5,                 // the ball map.js builds: radius (m) and mass (kg)
  pinH: 1.1, pinR: 0.24, pinFoot: 0.28,  // pin height, collision radius, radius of its base
  pinM: 1.4,
  laneHalf: 1.6,                         // half the width of the wood
  gutterX: 2.05,                         // where a ball in the gutter runs (centre of the channel)
  railX: 2.65,                           // the low wall outside each gutter
  endZ: -11,                             // the far end of the wood
  backZ: -12.4,                          // the padded back wall behind the pins
  throwSpeed: 13,                        // m/s off the hand
};
export const STEP = 1/120;

const BALL_FRICTION = 0.45;   // rolling drag on the wood (m/s^2)
const GUTTER_FRICTION = 2.2;  // the gutter is rougher
const HOOK = 3.4;             // sideways push of a full hook once it bites (m/s^2)
const PIN_SLIDE = 9;          // friction on a pin sliding on its base (m/s^2)
const PIN_ROLL = 3.2;         // friction on a pin lying down (m/s^2)
const BALANCE = 0.36;         // tilt (radians) past which a pin falls instead of rocking back
const TIP_PULL = 18;          // how hard gravity pulls a tilted pin (1/s^2)
const ROCK_LOSS = 3.2;        // a rocking pin loses energy each time its base slaps the lane
const TIP_INERTIA = SPEC.pinM*SPEC.pinH*SPEC.pinH/3;   // a rod turning about its end: m h^2 / 3
const E_BALL_PIN = 0.55, E_PIN_PIN = 0.42;             // restitution: 1 = perfect bounce, 0 = thud
const FRICTION = 0.18;        // sideways grip in a contact, as a fraction of the push
const FLAT = Math.PI/2;

// The triangle map.js stands on the lane: four rows, 0.75 m apart across and 0.65 m back.
export function rack(){
  const out = [];
  for(let row = 0; row < 4; row++) for(let i = 0; i <= row; i++) out.push({ x:(i - row/2)*0.75, z:-8 - row*0.65 });
  return out;
}

/* ---------- small vector helpers ---------- */
// Closest point to (px, py, pz) on the segment a -> b, as a fraction 0..1 along it.
function closestOnSeg(a, b, px, py, pz){
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx*dx + dy*dy + dz*dz;
  if(l2 < 1e-9) return 0;
  return Math.max(0, Math.min(1, ((px - a[0])*dx + (py - a[1])*dy + (pz - a[2])*dz)/l2));
}
// Closest points between segments p1 -> q1 and p2 -> q2 (fractions s and t along each). Two
// upright pins are parallel lines, where every height is equally close; then the middle is used.
function closestSegSeg(p1, q1, p2, q2){
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]];
  const r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = d1[0]*d1[0] + d1[1]*d1[1] + d1[2]*d1[2], e = d2[0]*d2[0] + d2[1]*d2[1] + d2[2]*d2[2];
  const f = d2[0]*r[0] + d2[1]*r[1] + d2[2]*r[2], c = d1[0]*r[0] + d1[1]*r[1] + d1[2]*r[2];
  const b = d1[0]*d2[0] + d1[1]*d2[1] + d1[2]*d2[2], den = a*e - b*b;
  let s = den > 1e-6*a*e ? Math.max(0, Math.min(1, (b*f - c*e)/den)) : 0.5;
  let t = (b*s + f)/e;
  if(t < 0){ t = 0; s = Math.max(0, Math.min(1, -c/a)); }
  else if(t > 1){ t = 1; s = Math.max(0, Math.min(1, (b - c)/a)); }
  return [s, t];
}
// Quaternions as [x, y, z, w]. A quaternion stores a rotation; multiplying two chains them.
function qmul(a, b){
  return [a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1], a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0],
          a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3], a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2]];
}
function qaxis(x, y, z, ang){ const s = Math.sin(ang/2); return [x*s, y*s, z*s, Math.cos(ang/2)]; }

// createSim({ pins:[{x, z}], ball:{x, z} }) in lane coordinates. Leave them out for the standard rack.
export function createSim(opts = {}){
  const homes = (opts.pins || rack()).map(p => ({ x:p.x, z:p.z }));
  const ballHome = { x:opts.ball?.x ?? 0, z:opts.ball?.z ?? 3.5 };
  const S = SPEC;
  const ball = { x:0, z:0, vx:0, vz:0, px:0, pz:0, spin:0, rolled:0, gutter:0, drop:0, pdrop:0, live:false, q:[0, 0, 0, 1] };
  // Per pin: x, z base position; vx, vz slide velocity; tx, tz the tilt as a vector (its length is
  // the angle from upright, its direction the way the head leans); wx, wz how fast that changes;
  // yaw spin about its own axis; down once it lies flat. p* fields hold the previous step for drawing.
  const pins = homes.map(h => ({ hx:h.x, hz:h.z, x:h.x, z:h.z, vx:0, vz:0, tx:0, tz:0, wx:0, wz:0, yaw:0, yawRate:0, down:false, px:h.x, pz:h.z, ptx:0, ptz:0, pyaw:0 }));
  let events = [], bank = 0, clock = 0, blocker = null;

  function reset(){
    Object.assign(ball, { x:ballHome.x, z:ballHome.z, vx:0, vz:0, px:ballHome.x, pz:ballHome.z, spin:0, rolled:0, gutter:0, drop:0, pdrop:0, live:false, q:[0, 0, 0, 1] });
    for(const p of pins) Object.assign(p, { x:p.hx, z:p.hz, vx:0, vz:0, tx:0, tz:0, wx:0, wz:0, yaw:0, yawRate:0, down:false, px:p.hx, pz:p.hz, ptx:0, ptz:0, pyaw:0 });
    events = []; bank = 0; clock = 0;
  }
  // Throw the ball. dir is the unit direction of travel in lane coordinates (default straight down
  // the lane), spin is -1 (hook left) .. 1 (hook right), speed in m/s.
  function launch({ dirX = 0, dirZ = -1, spin = 0, speed = S.throwSpeed } = {}){
    const l = Math.hypot(dirX, dirZ) || 1;
    Object.assign(ball, { x:ballHome.x, z:ballHome.z, px:ballHome.x, pz:ballHome.z, vx:dirX/l*speed, vz:dirZ/l*speed, spin:Math.max(-1, Math.min(1, spin)), rolled:0, gutter:0, drop:0, pdrop:0, live:true });
    clock = 0;
  }
  // A solid disc that is not part of the game (the parked or moving car): pins and ball bounce off it.
  function setBlocker(b){ blocker = b; }
  const say = (type, strength, x, z) => { if(strength > 0.12) events.push({ type, strength, x, z, t:clock }); };

  /* ---------- geometry of one pin ---------- */
  // The capsule's core line, foot to head, for the pin's current tilt. Tilting pivots on the rim of
  // the base, which lifts the middle of the base by pinFoot * sin(tilt).
  function core(p){
    const th = Math.hypot(p.tx, p.tz), sn = Math.sin(th), cs = Math.cos(th);
    const dx = th > 1e-6 ? p.tx/th : 0, dz = th > 1e-6 ? p.tz/th : 0;
    const ax = sn*dx, ay = cs, az = sn*dz, by = S.pinFoot*sn;
    return { th, by, a:[p.x + ax*S.pinR, by + ay*S.pinR, p.z + az*S.pinR], b:[p.x + ax*(S.pinH - S.pinR), by + ay*(S.pinH - S.pinR), p.z + az*(S.pinH - S.pinR)], ax, az };
  }
  // How easily a push at height h moves the pin: sliding (1/m) plus, while it stands, tipping (h^2 / I).
  const give = (p, h) => 1/S.pinM + (p.down ? 0 : h*h/TIP_INERTIA);
  // Apply impulse j along (nx, nz) at height h, and jt along the tangent (-nz, nx).
  function push(p, nx, nz, j, h, jt, lever){
    p.vx += (nx*j - nz*jt)/S.pinM; p.vz += (nz*j + nx*jt)/S.pinM;
    if(!p.down){ p.wx += nx*j*h/TIP_INERTIA; p.wz += nz*j*h/TIP_INERTIA; }
    // off-centre pushes and scrapes spin the pin about its own upright axis (mostly for looks)
    p.yawRate += (jt*S.pinR + j*lever)/(S.pinM*0.12);
  }
  // Velocity of the pin's surface at height h: its slide plus the tilt's swing.
  const velAt = (p, h) => [p.vx + (p.down ? 0 : p.wx*h), p.vz + (p.down ? 0 : p.wz*h)];

  /* ---------- one fixed step ---------- */
  function step(dt){
    clock += dt;
    ball.px = ball.x; ball.pz = ball.z; ball.pdrop = ball.drop;
    for(const p of pins){ p.px = p.x; p.pz = p.z; p.ptx = p.tx; p.ptz = p.tz; p.pyaw = p.yaw; }

    // --- ball ---
    if(ball.live){
      let sp = Math.hypot(ball.vx, ball.vz);
      if(sp > 1e-4){
        const ux = ball.vx/sp, uz = ball.vz/sp;
        if(!ball.gutter && ball.spin && sp > 2){
          // Hook: nothing for the first 2 m, full by 8 m. The push is to the right of travel,
          // (-uz, ux), for a right hook. It turns the ball without speeding it up.
          const u = Math.max(0, Math.min(1, (ball.rolled - 2)/6)), bite = u*u*(3 - 2*u);
          ball.vx += -uz*ball.spin*HOOK*bite*dt; ball.vz += ux*ball.spin*HOOK*bite*dt;
          const s2 = Math.hypot(ball.vx, ball.vz); ball.vx *= sp/s2; ball.vz *= sp/s2;
        }
        const slow = Math.min(sp, (ball.gutter ? GUTTER_FRICTION : BALL_FRICTION)*dt);
        ball.vx -= ball.vx/sp*slow; ball.vz -= ball.vz/sp*slow; sp -= slow;
        // spin the picture: rolling without slipping turns it by distance / radius about the
        // axis across the direction of travel; a hook adds a slow turn about the travel axis.
        const ang = sp*dt/S.ballR;
        ball.q = qmul(qaxis(uz, 0, -ux, ang), ball.q);
        if(ball.spin && !ball.gutter) ball.q = qmul(qaxis(ux, 0, uz, -ball.spin*4*dt), ball.q);
        const n = Math.hypot(ball.q[0], ball.q[1], ball.q[2], ball.q[3]); ball.q = ball.q.map(v => v/n);
      }
      ball.x += ball.vx*dt; ball.z += ball.vz*dt; ball.rolled += sp*dt;
      // Off the edge of the wood: it drops into the gutter and stays there to the end.
      if(!ball.gutter && Math.abs(ball.x) > S.laneHalf && ball.z > S.backZ + S.ballR){
        ball.gutter = Math.sign(ball.x); say('gutter', 0.4 + sp/S.throwSpeed, ball.x, ball.z);
      }
      if(ball.gutter){
        // A spring with damping pulls it to the middle of the channel (critically damped: no bounce).
        const k = 60, c = 2*Math.sqrt(k);
        ball.vx += ((ball.gutter*S.gutterX - ball.x)*k - ball.vx*c)*dt;
        ball.drop += (1 - ball.drop)*Math.min(1, dt*14);
      }
      if(ball.z - S.ballR < S.backZ){                    // the padded back wall swallows the ball
        const hit = -ball.vz; ball.z = S.backZ + S.ballR;
        if(hit > 0.3){ say('backstop', hit/S.throwSpeed + 0.2, ball.x, ball.z); ball.vz = hit*0.06; ball.vx *= 0.3; } else { ball.vz = 0; ball.vx *= 0.9; }
      }
      if(Math.abs(ball.x) + S.ballR > S.railX + 0.05){ ball.x = Math.sign(ball.x)*(S.railX + 0.05 - S.ballR); ball.vx *= -0.2; }
    }

    // --- pins: tilt, slide, walls ---
    for(const p of pins){
      const th = Math.hypot(p.tx, p.tz);
      if(p.down){
        // Lying flat: it can still slide, and spin on the floor like a dropped bottle.
        const turn = p.yawRate*dt, cs = Math.cos(turn), sn = Math.sin(turn), tx = p.tx*cs + p.tz*sn, tz = -p.tx*sn + p.tz*cs;
        p.tx = tx; p.tz = tz; p.yawRate *= Math.exp(-3*dt);
      } else if(th > 1e-5 || p.wx || p.wz){
        // Gravity along the tilt: back toward upright inside the balance angle, onward past it.
        if(th > 1e-5){ const a = TIP_PULL*Math.sin(th - BALANCE); p.wx += p.tx/th*a*dt; p.wz += p.tz/th*a*dt; }
        if(th < BALANCE){ const k = Math.exp(-ROCK_LOSS*dt); p.wx *= k; p.wz *= k; }
        p.tx += p.wx*dt; p.tz += p.wz*dt;
        const t2 = Math.hypot(p.tx, p.tz), w = Math.hypot(p.wx, p.wz);
        if(t2 >= FLAT){
          // It has hit the lane: flat from now on. How hard it landed is the sound's strength.
          const land = (p.wx*p.tx + p.wz*p.tz)/t2;
          p.tx *= FLAT/t2; p.tz *= FLAT/t2; p.wx = p.wz = 0; p.down = true;
          say('floor', Math.abs(land)*0.35, p.x, p.z);
        } else if(t2 < 0.02 && w < 0.25){ p.tx = p.tz = p.wx = p.wz = 0; }   // rocked itself still
        p.yaw += p.yawRate*dt; p.yawRate *= Math.exp(-2.5*dt);
      }
      // A standing pin whose base has left the wood has nothing under it: it topples outward.
      if(!p.down && (Math.abs(p.x) > S.laneHalf || p.z < S.endZ)){
        if(Math.abs(p.x) > S.laneHalf) p.wx += Math.sign(p.x)*7*dt; else p.wz -= 7*dt;
      }
      const sp = Math.hypot(p.vx, p.vz);
      if(sp > 1e-4){ const slow = Math.min(sp, (p.down ? PIN_ROLL : PIN_SLIDE)*dt); p.vx -= p.vx/sp*slow; p.vz -= p.vz/sp*slow; }
      p.x += p.vx*dt; p.z += p.vz*dt;
      const reach = p.down ? S.pinH*0.5 : S.pinR;        // a lying pin is long, keep its middle off the walls
      if(Math.abs(p.x) > S.railX - reach){ p.x = Math.sign(p.x)*(S.railX - reach); if(p.vx*p.x > 0){ say('wall', Math.abs(p.vx)*0.25, p.x, p.z); p.vx *= -0.3; } }
      if(p.z < S.backZ + reach){ p.z = S.backZ + reach; if(p.vz < 0){ say('wall', -p.vz*0.25, p.x, p.z); p.vz *= -0.25; } }
    }

    // --- contacts, settled twice so a chain of touching pins passes the push along ---
    for(let pass = 0; pass < 2; pass++){
      const cores = pins.map(core);
      if(ball.live){
        const by = S.ballR - 0.07*ball.drop;
        for(let i = 0; i < pins.length; i++){
          const p = pins[i], c = cores[i];
          if(Math.abs(p.x - ball.x) > 2.2 || Math.abs(p.z - ball.z) > 2.2) continue;
          const s = closestOnSeg(c.a, c.b, ball.x, by, ball.z);
          const qx = c.a[0] + (c.b[0] - c.a[0])*s, qy = c.a[1] + (c.b[1] - c.a[1])*s, qz = c.a[2] + (c.b[2] - c.a[2])*s;
          const dx = ball.x - qx, dy = by - qy, dz = ball.z - qz, d = Math.hypot(dx, dy, dz), min = S.ballR + S.pinR;
          if(d >= min) continue;
          // Only the level part of the contact matters here: nothing in this model leaves the floor.
          let nx = dx, nz = dz, nl = Math.hypot(nx, nz);
          if(nl < 1e-4){ nx = -ball.vx; nz = -ball.vz; nl = Math.hypot(nx, nz) || 1; }
          nx /= nl; nz /= nl;
          const h = Math.max(0, qy - c.by), wb = 1/S.ballM, wp = give(p, h);
          // push them apart, the light pin moving most
          const pen = Math.min(0.25, (min - d)*Math.min(2, d/Math.max(nl, 0.05)));
          ball.x += nx*pen*wb/(wb + wp); ball.z += nz*pen*wb/(wb + wp); p.x -= nx*pen*wp/(wb + wp); p.z -= nz*pen*wp/(wb + wp);
          const [pvx, pvz] = velAt(p, h), rvx = ball.vx - pvx, rvz = ball.vz - pvz, vn = rvx*nx + rvz*nz;
          if(vn >= 0) continue;                           // already parting
          const j = -(1 + (vn < -0.6 ? E_BALL_PIN : 0))*vn/(wb + wp);
          const vt = -rvx*nz + rvz*nx, jt = Math.max(-FRICTION*j, Math.min(FRICTION*j, -vt/(wb + 1/S.pinM)));
          ball.vx += (nx*j - nz*jt)*wb; ball.vz += (nz*j + nx*jt)*wb;
          push(p, -nx, -nz, j, h, jt, p.down ? (s - 0.5)*S.pinH*(c.ax*nz - c.az*nx) : 0);
          say('ball-pin', j*0.12, qx, qz);
        }
      }
      for(let i = 0; i < pins.length; i++) for(let k = i + 1; k < pins.length; k++){
        const a = pins[i], b = pins[k];
        if(Math.abs(a.x - b.x) > 2.7 || Math.abs(a.z - b.z) > 2.7) continue;
        const ca = cores[i], cb = cores[k], [s, t] = closestSegSeg(ca.a, ca.b, cb.a, cb.b);
        const ax = ca.a[0] + (ca.b[0] - ca.a[0])*s, ay = ca.a[1] + (ca.b[1] - ca.a[1])*s, az = ca.a[2] + (ca.b[2] - ca.a[2])*s;
        const bx = cb.a[0] + (cb.b[0] - cb.a[0])*t, by = cb.a[1] + (cb.b[1] - cb.a[1])*t, bz = cb.a[2] + (cb.b[2] - cb.a[2])*t;
        const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz), min = 2*S.pinR;
        if(d >= min) continue;
        let nx = dx, nz = dz, nl = Math.hypot(nx, nz);
        if(nl < 1e-4){ nx = b.x - a.x; nz = b.z - a.z; nl = Math.hypot(nx, nz); if(nl < 1e-4){ nx = 1; nz = 0; nl = 1; } }
        nx /= nl; nz /= nl;                               // from pin a toward pin b
        const ha = Math.max(0, ay - ca.by), hb = Math.max(0, by - cb.by), wa = give(a, ha), wbb = give(b, hb);
        const pen = Math.min(0.2, (min - d)*Math.min(2, d/Math.max(nl, 0.05)))*0.5;
        a.x -= nx*pen; a.z -= nz*pen; b.x += nx*pen; b.z += nz*pen;
        const [avx, avz] = velAt(a, ha), [bvx, bvz] = velAt(b, hb), rvx = bvx - avx, rvz = bvz - avz, vn = rvx*nx + rvz*nz;
        if(vn >= 0) continue;
        const j = -(1 + (vn < -0.6 ? E_PIN_PIN : 0))*vn/(wa + wbb);
        const vt = -rvx*nz + rvz*nx, jt = Math.max(-FRICTION*j, Math.min(FRICTION*j, -vt/(2/S.pinM)));
        push(b, nx, nz, j, hb, jt, b.down ? (t - 0.5)*S.pinH*(cb.ax*nz - cb.az*nx) : 0);
        push(a, -nx, -nz, j, ha, jt, a.down ? (s - 0.5)*S.pinH*(ca.ax*nz - ca.az*nx) : 0);
        say('pin-pin', j*0.2, (ax + bx)/2, (az + bz)/2);
      }
      // the car, if it is in the way: an unmovable disc
      if(blocker){
        const hitDisc = (o, r, isBall) => {
          const dx = o.x - blocker.x, dz = o.z - blocker.z, d = Math.hypot(dx, dz), min = r + blocker.r;
          if(d >= min || d < 1e-5) return;
          const nx = dx/d, nz = dz/d; o.x = blocker.x + nx*min; o.z = blocker.z + nz*min;
          const vn = (o.vx - (blocker.vx || 0))*nx + (o.vz - (blocker.vz || 0))*nz;
          if(vn < 0){ o.vx -= 1.4*vn*nx; o.vz -= 1.4*vn*nz; if(!isBall && !o.down){ o.wx -= 1.4*vn*nx*1.2; o.wz -= 1.4*vn*nz*1.2; } say('wall', -vn*0.3, o.x, o.z); }
        };
        if(ball.live) hitDisc(ball, S.ballR, true);
        for(const p of pins) hitDisc(p, S.pinR, false);
      }
    }
  }

  // advance(dt): spend dt of real time in fixed steps. Returns what happened, for the sounds:
  // [{ type:'ball-pin'|'pin-pin'|'floor'|'wall'|'gutter'|'backstop', strength, x, z }].
  function advance(dt){
    bank = Math.min(bank + dt, 0.25);
    while(bank >= STEP){ step(STEP); bank -= STEP; }
    const out = events; events = []; return out;
  }
  const alpha = () => bank/STEP;                           // how far between the last two steps "now" is

  /* ---------- reading the result ---------- */
  // A pin counts once it lies flat, or has tipped so far it cannot come back, or has left the deck.
  const isDown = p => p.down || Math.hypot(p.tx, p.tz) > 1.0;
  const down = () => pins.map(isDown);
  const count = () => pins.reduce((n, p) => n + (isDown(p) ? 1 : 0), 0);
  function moving(){
    if(ball.live && Math.hypot(ball.vx, ball.vz) > 0.25) return true;
    return pins.some(p => Math.hypot(p.vx, p.vz) > 0.08 || Math.hypot(p.wx, p.wz) > 0.12 || (!p.down && Math.hypot(p.tx, p.tz) > BALANCE));
  }

  /* ---------- poses for drawing, blended between the last two steps ---------- */
  // Each is { x, y, z, q } in lane coordinates, where (x, y, z) is the middle of the model.
  function pinPose(i){
    const p = pins[i], k = alpha(), mix = (a, b) => a + (b - a)*k;
    const x = mix(p.px, p.x), z = mix(p.pz, p.z), tx = mix(p.ptx, p.tx), tz = mix(p.ptz, p.tz), yaw = mix(p.pyaw, p.yaw);
    const th = Math.hypot(tx, tz), dx = th > 1e-6 ? tx/th : 0, dz = th > 1e-6 ? tz/th : 0, sn = Math.sin(th), cs = Math.cos(th);
    // lean by th toward (dx, dz): a turn about the level axis (dz, 0, -dx); then its own yaw
    const q = qmul(qaxis(dz, 0, -dx, th), qaxis(0, 1, 0, yaw));
    return { x:x + sn*dx*S.pinH/2, y:0.01 + S.pinFoot*sn + cs*S.pinH/2, z:z + sn*dz*S.pinH/2, q };
  }
  function ballPose(){
    const k = alpha();
    return { x:ball.px + (ball.x - ball.px)*k, y:S.ballR + 0.01 - 0.07*(ball.pdrop + (ball.drop - ball.pdrop)*k), z:ball.pz + (ball.z - ball.pz)*k, q:ball.q };
  }

  reset();
  return { ball, pins, reset, launch, setBlocker, advance, step, down, count, moving, pinPose, ballPose,
    get gutter(){ return ball.gutter; }, get time(){ return clock; } };
}

// Play one whole throw with nobody watching: for tests and tuning. frame is the pretend frame
// time fed to advance(), to show the result does not depend on it.
export function simulate({ aim = 0, spin = 0, speed = SPEC.throwSpeed, frame = 1/60, seconds = 9 } = {}){
  const sim = createSim();
  // aim is the angle off straight (radians); positive leans the throw toward +x
  sim.launch({ dirX:Math.sin(aim), dirZ:-Math.cos(aim), spin, speed });
  const kinds = {}; let quiet = 0, t = 0, firstHitGutter = null;
  while(t < seconds && quiet < 1.2){
    for(const e of sim.advance(frame)){ kinds[e.type] = (kinds[e.type] || 0) + 1; if(e.type === 'ball-pin' && firstHitGutter === null) firstHitGutter = !!sim.gutter; }
    t += frame; quiet = sim.moving() ? 0 : quiet + frame;
  }
  const down = sim.down();
  return { down, count:down.filter(Boolean).length, strike:down.every(Boolean), gutter:sim.gutter !== 0, time:+t.toFixed(3), events:kinds,
    ball:{ x:+sim.ball.x.toFixed(4), z:+sim.ball.z.toFixed(4) }, pins:sim.pins.map(p => [+p.x.toFixed(4), +p.z.toFixed(4), +Math.hypot(p.tx, p.tz).toFixed(4)]) };
}
