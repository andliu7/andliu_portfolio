// Atmosphere: the day cycle, seasons, glow, and life in the water. Owned by the atmosphere builder.
//
//  - the day: one clock (the hour, 0 to 24) drives everything. The sun and the moon travel real
//    arcs, and the sky colours, the sunlight, the fill light, the fog, the exposure and the grade
//    are all read from one table of keyframes (KEYS, in the 'sky' part) and blended between rows.
//    A full day takes 20 real minutes, like Minecraft. L skips to night or back to morning.
//    Paper lanterns strung across the roads, round the plaza and along the pier light up after
//    dark with warm pools faked by additive ground decals; every lit window and lamp gets brighter
//    and blooms; fireflies drift over the grass; mushrooms in the woods glow
//  - seasons: setSeason tints the ground and grass, adds falling petals, leaves or snow, frosts the
//    lake edges in winter, tints the daylight a little (it never replaces the day cycle), and emits
//    bus 'atmosphere' so trees.js recolours its crowns
//  - water life: fish schools that dart (and scatter from the player), leaping fish with splash
//    rings, a mother duck with ducklings in two lakes, and a turtle in the south-east lake
// Everything is instanced or merged: about a dozen extra draws by day. The season persists in
// localStorage; the time of day does not (a visitor always arrives mid-morning). No calls to the
// shared rng(): this file has its own seeded stream.
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const STORE = 'island.atmosphere';
const WATER_Y = -0.28;

/* ---------------- the length of a day: change these to retime it ---------------- */
// Real minutes each part of the day lasts. They add up to 20, the length of a Minecraft day.
const DAY_MINUTES = 10;        // full daylight
const SUNSET_MINUTES = 1.5;    // golden hour, sunset and dusk
const NIGHT_MINUTES = 7;       // night (kept shorter than the day, and never pitch black)
const SUNRISE_MINUTES = 1.5;   // first light, sunrise and the golden morning
// The clock hour at which each part begins. The sun crosses the horizon at 6 and at 18, in the
// middle of sunrise and of sunset. The clock simply runs faster through a part that is given
// fewer real minutes above.
const SUNRISE_AT = 5, DAY_AT = 7, SUNSET_AT = 17, NIGHT_AT = 19;
const START_HOUR = 9;          // a visitor arrives mid-morning
const SKIP_NIGHT_TO = 22;      // the hour the L key (setNight) fast-forwards to at night...
const SKIP_DAY_TO = START_HOUR; // ...and back to by day
const SKIP_SECONDS = 2;        // how long that fast-forward takes
const SUN_TILT = 30*Math.PI/180;   // the sun's arc leans this far off vertical, so the noon sun is 60 degrees up
const MIN_LIGHT_HEIGHT = 0.34;     // the light never comes from lower than about 20 degrees: lower and the ground goes dark and shadows run forever
// Fog (aerial perspective). It starts FOG_NEAR metres from the camera in normal play and is
// complete FOG_DEPTH metres later. When the camera pulls far back (the drone, the filmed reel)
// the start slides out with it, so the fog always sits behind what you are looking at.
const FOG_NEAR = 150, FOG_DEPTH = 210, FOG_FAR_MAX = 880;   // the camera stops drawing at 900 m

export function init(ctx){
  const { THREE, scene, bus, state } = ctx;
  const sky = scene.userData.sky, post = scene.userData.post;
  const before = new Set(scene.children);   // so a critic can hide everything this file added
  const Lay = ctx.modules.map?.layout || null;
  let seed = 5150917;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296; };
  const pick = list => list[Math.floor(rnd()*list.length)];
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ease = x => x*x*(3 - 2*x);

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch(e){ saved = {}; }
  let season = SEASONS.includes(saved.season) ? saved.season : 'summer';
  let hour = START_HOUR;                  // THE time of day, 0..24. Everything about the sky follows from it
  let frozen = false;                     // freezeTime(true) stops the clock (the filmed reel holds each shot's hour)
  let skip = null;                        // { to, rate } while L fast-forwards the clock
  let night = false;                      // true after dark. Lanterns, headlights and the menu read it
  let nk = 0;                             // how much night there is, 0..1; every part below reads it
  const persist = () => { try { localStorage.setItem(STORE, JSON.stringify({ season })); } catch(e){ /* private mode */ } };
  // How fast the clock runs right now, in clock hours per real second.
  function hoursPerSecond(h){
    if(h >= NIGHT_AT || h < SUNRISE_AT) return (24 - NIGHT_AT + SUNRISE_AT)/(NIGHT_MINUTES*60);
    if(h < DAY_AT) return (DAY_AT - SUNRISE_AT)/(SUNRISE_MINUTES*60);
    if(h < SUNSET_AT) return (SUNSET_AT - DAY_AT)/(DAY_MINUTES*60);
    return (NIGHT_AT - SUNSET_AT)/(SUNSET_MINUTES*60);
  }
  const wrap24 = h => ((h % 24) + 24) % 24;

  // Each part builds inside its own try, and its per-frame hook is switched off if it ever throws,
  // so one broken part never takes the rest of the atmosphere (or the page) with it.
  const parts = [];
  function part(name, build){
    try { const p = build(); if(p) parts.push(Object.assign({ name }, p)); }
    catch(e){ console.error(`[atmosphere] ${name} failed to build; skipping it`, e); }
  }
  const run = (method, ...a) => {
    for(const p of parts){ if(!p[method] || p.dead) continue; try { p[method](...a); } catch(e){ p.dead = true; console.error(`[atmosphere] ${p.name}.${method} threw; disabled`, e); } }
  };

  // Shared bits: a soft radial texture (pools, halos) and a ring texture (splashes).
  const radial = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, '#ffffff99'); gr.addColorStop(1, '#ffffff00');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.stroke(); return new THREE.CanvasTexture(c); })();
  const time = { value:0 };
  const nightU = { value:nk };
  const col = new THREE.Color(), o3 = new THREE.Object3D();

  // Is (x, z) clear of every static collider by margin m? Box colliders are tested in both
  // rotation senses, so the check is conservative whichever way core measures `ang`.
  function clearOf(x, z, m){
    for(const c of ctx.colliders){
      if(c.kind === 'circle'){ if(Math.hypot(x - c.x, z - c.z) < c.r + m) return false; continue; }
      const dx = x - c.x, dz = z - c.z, cs = Math.cos(c.ang || 0), sn = Math.sin(c.ang || 0);
      for(const s of [1, -1]){ const lx = dx*cs - s*dz*sn, lz = s*dx*sn + dz*cs; if(Math.abs(lx) < c.hw + m && Math.abs(lz) < c.hd + m) return false; }
    }
    return true;
  }
  const nearZone = (x, z, r) => ctx.zones.some(zn => Math.hypot(x - zn.x, z - zn.z) < r);
  const dry = (x, z, m = 1.5) => !Lay || (Lay.landAt(x, z) && Lay.dLandAt(x, z) > m);
  // A material that glows: opaque, but written with a replace blend so its alpha reaches the scene
  // target, where renderer.js blooms 1 - alpha. Opacity 1 means "no glow".
  const glowTag = m => Object.assign(m, { blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.ZeroFactor });

  /* ================================================================== */
  /* Lights, sky, fog, water, grade                                      */
  /* ================================================================== */
  let skyPart = null;
  part('sky', () => {
    const hemi = sky?.hemi, sun = ctx.sun, SU = sky?.uniforms, PU = post?.uniforms;
    // The keyframes: one row per moment of the day, in clock order. Between two rows every value
    // is blended in a straight line. THREE.Color keeps its numbers in linear light (not the
    // gamma-encoded numbers of a hex code), so a blend between two colours passes through clean
    // in-between colours instead of muddy ones.
    //   top, hor      sky colour overhead and at the horizon (the fog takes the horizon colour)
    //   glow, glowK   the warm band on the sun's side of the horizon, and its strength
    //   light, lightI colour and strength of the sun (or, after dark, the moon)
    //   disc          colour of the sun's disc in the sky
    //   fill, bounce, fillI   the sky fill from above, the ground bounce from below, their strength
    //   cloudA, cloudB        the clouds' lit tops and shaded bellies
    //   exp, warm     exposure, and how much golden-hour grade (0 neutral, 1 full)
    //   night         0 day, 1 night: stars, the moon, lanterns and glows follow it
    const KEYS = [
      { h:0,    top:'#060b2a', hor:'#1b2757', glow:'#243470', glowK:0,    light:'#9db4ff', lightI:1.0,  disc:'#ffd0a0', fill:'#5a70dc', bounce:'#33397a', fillI:1.05, cloudA:'#3a4272', cloudB:'#232a55', exp:1,    warm:0,    night:1 },
      { h:4.6,  top:'#060b2a', hor:'#1b2757', glow:'#243470', glowK:0,    light:'#9db4ff', lightI:1.0,  disc:'#ffd0a0', fill:'#5a70dc', bounce:'#33397a', fillI:1.05, cloudA:'#3a4272', cloudB:'#232a55', exp:1,    warm:0,    night:1 },   // night ends
      { h:5.3,  top:'#101c4c', hor:'#4a4f86', glow:'#c96a6a', glowK:0.55, light:'#9db4ff', lightI:0.5,  disc:'#ffb070', fill:'#6076d4', bounce:'#3a3a72', fillI:1.0,  cloudA:'#6a6490', cloudB:'#3a3c68', exp:1.08,    warm:0.3,  night:0.8 },  // first light
      { h:6.0,  top:'#2b4f9c', hor:'#a9b9d8', glow:'#ffa864', glowK:1.0,  light:'#ffb680', lightI:2.3,  disc:'#ffcf9a', fill:'#8ea6e6', bounce:'#77697a', fillI:0.95, cloudA:'#ffd2b0', cloudB:'#8a7c9c', exp:1.12, warm:0.9,  night:0.25 }, // sunrise
      { h:6.8,  top:'#2f68c4', hor:'#c3d6ee', glow:'#ffd49a', glowK:0.65, light:'#ffdcae', lightI:2.9,  disc:'#fff0d0', fill:'#a6c0f6', bounce:'#958d80', fillI:1.0,  cloudA:'#fff0e0', cloudB:'#b8bcd4', exp:1.02, warm:0.45, night:0 },    // golden morning
      { h:8.5,  top:'#2a6ad0', hor:'#cfe2f3', glow:'#fff1dc', glowK:0.2,  light:'#fff0dc', lightI:2.5,  disc:'#fff6e6', fill:'#b7cdfb', bounce:'#a59f8c', fillI:1.0,  cloudA:'#ffffff', cloudB:'#c9d3e6', exp:1,    warm:0.05, night:0 },    // mid-morning
      { h:12,   top:'#2363cc', hor:'#cbe1f6', glow:'#ffffff', glowK:0.1,  light:'#fff8ee', lightI:2.6,  disc:'#fffaf0', fill:'#bdd2ff', bounce:'#a8a490', fillI:1.0,  cloudA:'#ffffff', cloudB:'#c9d3e6', exp:1,    warm:0,    night:0 },    // noon
      { h:15.5, top:'#2a6ad0', hor:'#cfe2f3', glow:'#fff1dc', glowK:0.2,  light:'#fff2de', lightI:2.5,  disc:'#fff6e6', fill:'#b7cdfb', bounce:'#a59f8c', fillI:1.0,  cloudA:'#ffffff', cloudB:'#c9d3e6', exp:1,    warm:0.08, night:0 },    // afternoon
      { h:17.2, top:'#2f62b8', hor:'#d6d2d8', glow:'#ffc878', glowK:0.6,  light:'#ffcd92', lightI:3.1,  disc:'#ffe2b0', fill:'#a9b8ea', bounce:'#978674', fillI:1.0,  cloudA:'#ffe6c8', cloudB:'#b0a4bc', exp:1.08, warm:0.8,  night:0 },    // golden hour
      { h:18.0, top:'#27448a', hor:'#b9a3b8', glow:'#ff8648', glowK:1.0,  light:'#ff9e62', lightI:2.4,  disc:'#ffb070', fill:'#8e96d6', bounce:'#755d70', fillI:0.95, cloudA:'#ffb890', cloudB:'#7c6a94', exp:1.12, warm:1,    night:0.25 }, // sunset
      { h:18.7, top:'#13224f', hor:'#555089', glow:'#c8587a', glowK:0.55, light:'#9db4ff', lightI:0.5,  disc:'#ff9060', fill:'#6272cc', bounce:'#3c3a70', fillI:1.0,  cloudA:'#7a6090', cloudB:'#3c3a66', exp:1.08,    warm:0.35, night:0.8 },  // dusk
      { h:19.5, top:'#060b2a', hor:'#1b2757', glow:'#243470', glowK:0,    light:'#9db4ff', lightI:1.0,  disc:'#ffd0a0', fill:'#5a70dc', bounce:'#33397a', fillI:1.05, cloudA:'#3a4272', cloudB:'#232a55', exp:1,    warm:0,    night:1 },   // night begins
      { h:24,   top:'#060b2a', hor:'#1b2757', glow:'#243470', glowK:0,    light:'#9db4ff', lightI:1.0,  disc:'#ffd0a0', fill:'#5a70dc', bounce:'#33397a', fillI:1.05, cloudA:'#3a4272', cloudB:'#232a55', exp:1,    warm:0,    night:1 },
    ];
    const COLS = ['top', 'hor', 'glow', 'light', 'disc', 'fill', 'bounce', 'cloudA', 'cloudB'], NUMS = ['glowK', 'lightI', 'fillI', 'exp', 'warm', 'night'];
    for(const k of KEYS) for(const c of COLS) k[c] = new THREE.Color(k[c]);   // hex text to Color objects, once
    // P is "the palette right now". Its Color objects are made once and overwritten every frame,
    // so the day cycle never creates garbage for the browser to clean up.
    const P = {}; for(const c of COLS) P[c] = new THREE.Color(); for(const n of NUMS) P[n] = 0;
    function palette(h){
      let i = 0; while(i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
      const a = KEYS[i], b = KEYS[i + 1], f = clamp01((h - a.h)/(b.h - a.h));
      for(const c of COLS) P[c].copy(a[c]).lerp(b[c], f);
      for(const n of NUMS) P[n] = a[n] + (b[n] - a[n])*f;
    }
    // Seasons tint the day, they do not replace it: each multiplies the sunlight, the sky and the
    // ground bounce by a colour close to white, and scales the sun's strength.
    const SEASON_LIGHT = {   // [sunlight, sky, ground bounce, sun strength]
      spring:['#fffdf6', '#f7fcff', '#f2ffee', 1.0],
      summer:['#ffffff', '#ffffff', '#ffffff', 1.0],
      autumn:['#fff1dc', '#f5f2f6', '#fff0dc', 0.96],
      winter:['#eef4ff', '#e9f0f8', '#e2ebff', 0.9],     // paler and cooler; the snow already brightens the ground
    };
    const tint = [new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1)], tintTo = tint.map(c => c.clone());
    let sunK = 1, sunKTo = 1;
    const setTint = name => { const T = SEASON_LIGHT[name]; for(let i = 0; i < 3; i++) tintTo[i].set(T[i]); sunKTo = T[3]; };
    setTint(season); tint.forEach((c, i) => c.copy(tintTo[i])); sunK = sunKTo;

    // Where the sun is at a given hour: a circle through east (hour 6), high in the south (noon)
    // and west (18), leaning SUN_TILT off vertical. East is +x here and south is +z, toward the
    // usual camera, so buildings show their lit side all day. The moon is always opposite the sun.
    const sunV = new THREE.Vector3(), moonV = new THREE.Vector3(), lightV = new THREE.Vector3(), look = new THREE.Vector3(), fogC = new THREE.Color();
    const cosT = Math.cos(SUN_TILT), sinT = Math.sin(SUN_TILT);
    const HANDOVER = -0.07;   // sun height (sine of its angle) at which the one shadow light changes from sun to moon
    let lightI = 1;
    // Water by night: a dark moonlit blue with pale foam (it was a glowing neon cyan, which the
    // owner disliked). Icy edges in winter.
    let water = null; scene.traverse(o => { if(!water && o.material?.uniforms?.uSdf) water = o.material; });
    const W = water && ['uShallow', 'uMid', 'uDeep', 'uAbyss', 'uFoam'].map(k => ({ u:water.uniforms[k].value, day:water.uniforms[k].value.clone() }));
    const WN = ['#2f7396', '#1f5a8c', '#14386e', '#0b1c48', '#a9c6dc'].map(c => new THREE.Color(c));
    const WW = ['#d8f4f6', '#6fc3d2', '#2a78a4', '#1c3f72', '#ffffff'].map(c => new THREE.Color(c));   // winter
    let wk = season === 'winter' ? 1 : 0;
    const BLOOM_DAY = post?.strength ?? 0.9, BLOOM_NIGHT = 1.55;

    // Read the table for the current hour and work out where the sun is. Called first thing each
    // frame (and at once by setTimeOfDay), because the other parts read nk.
    function evaluate(){
      palette(hour);
      nk = nightU.value = P.night;
      const a = (hour - 6)/12*Math.PI, sn = Math.sin(a);
      sunV.set(Math.cos(a), sn*cosT, sn*sinT); moonV.copy(sunV).negate();
    }
    evaluate();
    return {
      evaluate, season: setTint,
      update(dt, t){
        const k = Math.min(1, dt*2); for(let i = 0; i < 3; i++) tint[i].lerp(tintTo[i], k); sunK += (sunKTo - sunK)*k;
        if(SU){
          SU.uTime.value = t; SU.uNight.value = nk;
          SU.uTop.value.copy(P.top).multiply(tint[1]); SU.uHorizon.value.copy(P.hor).multiply(tint[1]);
          SU.uGlow.value.copy(P.glow); SU.uGlowK.value = P.glowK;
          SU.uSun.value.copy(sunV); SU.uMoon.value.copy(moonV);
          SU.uSunC.value.copy(P.disc); SU.uSunK.value = clamp01((sunV.y + 0.06)/0.08);
          SU.uCloudA.value.copy(P.cloudA); SU.uCloudB.value.copy(P.cloudB);
        }
        // One light casts the shadows: the sun while it is up, the moon after. It dims to nothing
        // at the changeover (the sky fill carries those few seconds), so the swap is never seen.
        const fade = clamp01(Math.abs(sunV.y - HANDOVER)/0.09);
        lightI = P.lightI*(sunV.y > HANDOVER ? sunK : 1)*fade*fade*(3 - 2*fade);
        if(sun){ sun.color.copy(P.light).multiply(tint[0]); sun.intensity = lightI; }
        if(hemi){ hemi.color.copy(P.fill).multiply(tint[1]); hemi.groundColor.copy(P.bounce).multiply(tint[2]); hemi.intensity = P.fillI; }
        if(post){ post.strength = BLOOM_DAY + (BLOOM_NIGHT - BLOOM_DAY)*nk; }
        if(PU){ PU.uNight.value = nk; PU.uWarm.value = P.warm; PU.uExposure.value = P.exp; }
        if(W){
          wk += ((season === 'winter' ? 1 : 0) - wk)*Math.min(1, dt*1.5);
          for(let i = 0; i < W.length; i++) W[i].u.copy(W[i].day).lerp(WW[i], wk*(i < 2 || i === 4 ? 0.85 : 0.35)).lerp(WN[i], nk*0.9);
        }
      },
      // Runs late in the frame (order 96.5), after the camera has moved and after core and art.js
      // have each placed the sun at their fixed offsets: this is the placement that counts.
      late(){
        const f = state.focus, cam = ctx.camera;
        if(sun){
          const src = sunV.y > HANDOVER ? sunV : moonV;
          const y = Math.max(src.y, MIN_LIGHT_HEIGHT), flat = Math.sqrt(1 - y*y)/(Math.hypot(src.x, src.z) || 1);
          lightV.set(src.x*flat, y, src.z*flat);
          // far enough back that everything inside the shadow box is in front of the light
          const D = Math.max(60, sun.shadow.camera.top*1.15);
          sun.position.copy(f).addScaledVector(lightV, D); sun.target.position.copy(f);
        }
        // Fog is the horizon's colour, warmed toward the sunrise or sunset glow only when the camera
        // faces the sun's side: distant things fade into the sky that is actually behind them.
        cam.getWorldDirection(look);
        const hl = Math.hypot(look.x, look.z) || 1, sl = Math.hypot(sunV.x, sunV.z) || 1;
        const az = Math.max(0, (look.x*sunV.x + look.z*sunV.z)/(hl*sl));
        fogC.copy(P.hor).multiply(tint[1]).lerp(P.glow, P.glowK*(0.14 + 0.86*az*az*az)*0.5);
        if(scene.fog && scene.fog.near < 1000){   // map.js's overview pushes the fog out; leave that alone
          scene.fog.color.copy(fogC);
          const near = Math.max(FOG_NEAR, cam.position.distanceTo(f)*1.1 + 70);
          // the further back the camera, the deeper the band the fog builds up over, so it stays a soft haze
          scene.fog.near = near; scene.fog.far = Math.min(FOG_FAR_MAX, near + FOG_DEPTH + (near - FOG_NEAR)*1.6);
        }
        if(scene.background?.isColor) scene.background.copy(fogC);
      },
      stats: () => ({ sunHeight:+sunV.y.toFixed(3), light:+lightI.toFixed(2), fog:scene.fog ? [Math.round(scene.fog.near), Math.round(scene.fog.far)] : null }),
    };
  });
  skyPart = parts.find(p => p.name === 'sky') || null;

  /* Contact shadows: a soft dark patch on the ground under every solid thing (tree trunks,
     buildings, fences, rocks). Real light is dimmer where two surfaces meet, and without that
     hint objects look as if they float. This is the cheap stand-in for ambient occlusion: no
     extra render pass, just one instanced draw of flat see-through quads, built once from the
     same collider list the car bumps into. */
  part('contact', () => {
    const mat = new THREE.MeshBasicMaterial({ map:radial, color:'#0b1220', transparent:true, opacity:0.46, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, fog:false });
    mat.userData.atmo = true;
    let mesh = null;
    function buildNow(){
      const list = ctx.colliders.filter(c => dry(c.x, c.z, 0.4) && (c.kind === 'circle' ? c.r < 6 : Math.max(c.hw, c.hd) < 16));
      if(!list.length) return;
      // InstancedMesh: one geometry drawn many times in a single call, each copy with its own matrix
      mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI/2), mat, list.length);
      list.forEach((c, i) => {
        o3.position.set(c.x, 0.11, c.z);
        // the texture is darkest in the middle and fades out; sized so the solid's edge sits partway down the fade
        if(c.kind === 'circle'){ const d = c.r*2.6 + 1.5; o3.rotation.set(0, 0, 0); o3.scale.set(d, 1, d); }
        else { o3.rotation.set(0, c.ang || 0, 0); o3.scale.set(c.hw*2.9 + 1.4, 1, c.hd*2.9 + 1.4); }
        o3.updateMatrix(); mesh.setMatrixAt(i, o3.matrix);
      });
      mesh.computeBoundingSphere(); mesh.renderOrder = 1; mesh.castShadow = mesh.receiveShadow = false; scene.add(mesh);
    }
    bus.once('ready', () => { try { buildNow(); } catch(e){ console.error('[atmosphere] contact shadows failed', e); } });
    return {
      update(){ mat.opacity = 0.46 - 0.18*nk; },   // fainter at night, when there is little light to block
      stats: () => ({ contacts:mesh ? mesh.count : 0 }),
    };
  });

  /* Emissive things already in the world (windows, lamp bulbs, signs lit by emissive): collected
     once every module has built, then brightened and bloomed by night. */
  part('glow', () => {
    let list = null;
    function collect(){
      list = [];
      const seen = new Set();
      scene.traverse(o => {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for(const m of ms){
          if(!m || seen.has(m) || m.userData.atmo) continue; seen.add(m);
          if(m.emissive && m.emissiveIntensity > 0 && m.emissive.getHSL({}).l > 0.2 && !m.transparent){
            // Replace blend so the glow can reach the bloom. Identical by day (opacity stays 1).
            if(m.blending === THREE.NormalBlending){ glowTag(m); m.needsUpdate = true; }
            if(m.blending === THREE.CustomBlending && m.blendDst === THREE.ZeroFactor) list.push({ m, kind:'emit', i:m.emissiveIntensity, a:m.opacity });
          } else if(m.blending === THREE.AdditiveBlending && m.map && m.transparent){
            list.push({ m, kind:'pool', a:m.opacity });   // art.js's light pools under the lamps
          }
        }
      });
    }
    bus.once('ready', () => { try { collect(); } catch(e){ console.error('[atmosphere] glow collect failed', e); list = []; } });
    let last = -1;
    return {
      update(){
        if(!list || Math.abs(nk - last) < 1e-3) return; last = nk;
        for(const g of list){
          if(g.kind === 'emit'){ g.m.emissiveIntensity = g.i*(1 + 1.4*nk); g.m.opacity = g.a*(1 - 0.45*nk); }
          else g.m.opacity = Math.min(1, g.a*(1 + 1.1*nk));
        }
      },
      count: () => list ? list.length : 0,
    };
  });

  /* ================================================================== */
  /* Lanterns: strung across the spoke roads, round the plaza, on the pier */
  /* ================================================================== */
  part('lanterns', () => {
    const poles = [], spans = [];
    const POLE_H = 4.3;
    const okPole = (x, z) => dry(x, z, 1.4) && clearOf(x, z, 0.9) && poles.every(p => Math.hypot(p.x - x, p.z - z) > 4);
    const addPole = (x, z, y0 = 0, h = POLE_H) => { const p = { x, z, y0, top:y0 + h }; poles.push(p); return p; };
    const span = (a, b, sag, n) => spans.push({ a, b, sag, n });
    if(Lay){
      // Festival streets: every ~22 m along the inner spokes and the lake loop, a pole each side and
      // a string of lanterns across the road, plus a string along the verge to the previous pole.
      Lay.roads.forEach((road, ri) => {
        if(road.name === 'outer') return;   // the race owns the ring road
        const pts = road.pts; let prev = null;
        for(let k = 16; k < pts.length - 16; k += 44){
          const p = pts[k];
          if(Lay.onBridge(ri, k) || Math.hypot(p.x, p.z) < 17 || nearZone(p.x, p.z, 15)) { prev = null; continue; }
          // widen until both sides clear this road and any road crossing here
          const side = s => { for(const d of [5.5, 6.1, 6.8]){ const x = p.x - p.tz*s*d, z = p.z + p.tx*s*d; if(Lay.roadDistAt(x, z) > 4.9 && okPole(x, z)) return [x, z]; } return null; };
          const L = side(1), R = side(-1);
          if(!L || !R){ prev = null; continue; }
          const a = addPole(L[0], L[1]), b = addPole(R[0], R[1]);
          span(a, b, 0.85, 5);
          if(prev && Math.hypot(prev[0].x - a.x, prev[0].z - a.z) < 30) span(prev[0], a, 1.1, 5);
          prev = [a, b];
        }
      });
    }
    // The plaza: a ring of poles, strung pole to pole.
    const ring = [];
    for(let i = 0; i < 16 && ring.length < 7; i++){
      const a = i/16*Math.PI*2 + 0.2, x = Math.cos(a)*14.2, z = Math.sin(a)*14.2;
      if((!Lay || Lay.roadDistAt(x, z) > 4.8) && okPole(x, z) && ring.every(p => Math.hypot(p.x - x, p.z - z) > 8)) ring.push(addPole(x, z, 0, 4.6));
    }
    ring.sort((p, q) => Math.atan2(p.z, p.x) - Math.atan2(q.z, q.x));
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if(ring.length > 2 && Math.hypot(p.x - q.x, p.z - q.z) < 22) span(p, q, 1.3, 6); });
    // The pier at the dock: posts down both edges, strung along each side and across the end.
    const dock = ctx.zones.find(z => z.id === 'dock');
    if(dock){
      const f = ctx.helpers.frameOf(dock), deck = 0.23, side = [[], []];
      for(const lz of [-6.6, -11.8, -17]) [-6.35, -3.65].forEach((lx, s) => { const [x, z] = f.w(lx, lz); side[s].push(addPole(x, z, deck, 2.5)); });
      for(const s of side) for(let i = 1; i < s.length; i++) span(s[i - 1], s[i], 0.45, 3);
      span(side[0][2], side[1][2], 0.35, 2);
    }

    // Poles: one instanced mesh, no shadows (they are thin; shadows would cost a second pass).
    const poleMat = new THREE.MeshStandardMaterial({ color:'#5b4032', roughness:.8 });
    const poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.1, 1, 6).translate(0, 0.5, 0), poleMat, poles.length);
    poles.forEach((p, i) => { o3.position.set(p.x, p.y0, p.z); o3.rotation.set(0, 0, 0); o3.scale.set(1, p.top - p.y0 + 0.15, 1); o3.updateMatrix(); poleMesh.setMatrixAt(i, o3.matrix); });
    poleMesh.computeBoundingSphere(); scene.add(poleMesh);

    // Strings: sagging curves, all in one LineSegments. Lanterns hang at evenly spaced points.
    const seg = [], hangs = [];
    for(const s of spans){
      const at = u => [s.a.x + (s.b.x - s.a.x)*u, s.a.top + (s.b.top - s.a.top)*u - s.sag*4*u*(1 - u), s.a.z + (s.b.z - s.a.z)*u];
      for(let i = 0; i < 10; i++) seg.push(...at(i/10), ...at((i + 1)/10));
      for(let i = 1; i <= s.n; i++) hangs.push(at(i/(s.n + 1)));
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color:'#3b2c3a' })); scene.add(lines);

    // Lantern: paper body, dark caps, a short cord. Origin at the hang point so it swings from there.
    const body = new THREE.SphereGeometry(0.27, 12, 9); body.scale(1, 1.15, 1); body.translate(0, -0.5, 0);
    const capT = new THREE.CylinderGeometry(0.13, 0.16, 0.07, 10).translate(0, -0.18, 0), capB = new THREE.CylinderGeometry(0.16, 0.12, 0.07, 10).translate(0, -0.82, 0);
    const cord = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4).translate(0, -0.08, 0);
    const paint = (g, c) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n*3); for(let i = 0; i < n; i++) a.set(c, i*3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const geo = mergeLocal([paint(body, [1, 1, 1]), paint(capT, [0.16, 0.12, 0.14]), paint(capB, [0.16, 0.12, 0.14]), paint(cord, [0.1, 0.08, 0.1])]);
    const lmat = glowTag(new THREE.MeshStandardMaterial({ color:'#ffffff', vertexColors:true, roughness:.7 }));
    lmat.userData.atmo = true;
    lmat.onBeforeCompile = sh => {
      sh.uniforms.uTime = time; sh.uniforms.uNight = nightU;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 ip = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
          float ph = ip.x*0.37 + ip.y*0.21;
          float sw = sin(uTime*1.3 + ph)*0.13 + sin(uTime*2.3 + ph*1.7)*0.05;
          float sw2 = sin(uTime*1.1 + ph*0.6)*0.08;
          // swing like a pendulum about the hang point (the local origin)
          transformed.xy = vec2(cos(sw)*transformed.x - sin(sw)*transformed.y, sin(sw)*transformed.x + cos(sw)*transformed.y);
          transformed.zy = vec2(cos(sw2)*transformed.z - sin(sw2)*transformed.y, sin(sw2)*transformed.z + cos(sw2)*transformed.y);`);
      // the paper glows in its own colour: emissive from the (instance x vertex) colour, so caps stay dark
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float paper = smoothstep(0.3, 0.6, max(vColor.r, max(vColor.g, vColor.b)));
          totalEmissiveRadiance += diffuseColor.rgb*paper*(0.12 + 1.6*uNight);`);
    };
    lmat.customProgramCacheKey = () => 'atmo-lantern';
    const PAPER = ['#ff5a4e', '#ff8a3d', '#ffc857', '#ff7eb6', '#ff6f5e', '#ffb04a'];
    const lan = new THREE.InstancedMesh(geo, lmat, hangs.length);
    hangs.forEach((h, i) => { o3.position.set(h[0], h[1], h[2]); o3.rotation.set(0, rnd()*6, 0); const s = 0.85 + rnd()*0.3; o3.scale.set(s, s, s); o3.updateMatrix(); lan.setMatrixAt(i, o3.matrix); lan.setColorAt(i, col.set(pick(PAPER))); });
    lan.computeBoundingSphere(); scene.add(lan);

    // Warm pools on the ground under every string, only drawn by night.
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({ map:radial, color:'#ff9c45', transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, polygonOffset:true, polygonOffsetFactor:-3, fog:false }), spans.length);
    spans.forEach((s, i) => {
      const L = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z);
      o3.position.set((s.a.x + s.b.x)/2, Math.max(s.a.y0, s.b.y0) + 0.24, (s.a.z + s.b.z)/2); o3.rotation.set(0, -Math.atan2(s.b.z - s.a.z, s.b.x - s.a.x), 0);
      o3.scale.set(L + 3, 1, 6.5); o3.updateMatrix(); pools.setMatrixAt(i, o3.matrix);
    });
    pools.computeBoundingSphere(); pools.renderOrder = 2; pools.visible = false; scene.add(pools);
    return {
      update(){ lmat.opacity = 1 - 0.7*nk; pools.visible = nk > 0.01; pools.material.opacity = 0.62*nk; },
      stats: () => ({ poles:poles.length, spans:spans.length, lanterns:hangs.length }),
    };
  });

  /* Glowing mushrooms in the woods, a few clusters in sight of the roads. */
  part('mushrooms', () => {
    if(!Lay) return null;
    const items = [];
    for(let i = 0; i < 9000 && items.length < 150; i++){
      const x = (rnd()*2 - 1)*150, z = (rnd()*2 - 1)*150, rd = Lay.roadDistAt(x, z);
      if(rd < 7 || rd > 16 || !dry(x, z, 3) || nearZone(x, z, 16) || x*x + z*z < 400 || !clearOf(x, z, 0.8)) continue;
      const hue = pick(['#5ef2ff', '#7df9c8', '#b78cff', '#ff8fd8']), n = 3 + Math.floor(rnd()*4);
      for(let k = 0; k < n; k++){
        const px = x + (rnd() - 0.5)*1.6, pz = z + (rnd() - 0.5)*1.6; if(!clearOf(px, pz, 0.4)) continue;
        items.push({ x:px, z:pz, s:0.55 + rnd()*0.7, c:hue });
      }
    }
    const stemG = new THREE.CylinderGeometry(0.05, 0.07, 0.34, 6).translate(0, 0.17, 0);
    const capG = new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI*2, 0, Math.PI/2).scale(1, 0.8, 1).translate(0, 0.3, 0);
    const stem = new THREE.InstancedMesh(stemG, new THREE.MeshStandardMaterial({ color:'#f3ead8', roughness:.8 }), items.length);
    const cmat = glowTag(new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.5, emissive:'#ffffff', emissiveIntensity:0 }));
    cmat.userData.atmo = true;
    // emissive in the cap's own colour: the instance colour feeds diffuse, so tint the emissive with it
    cmat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb;'); };
    cmat.customProgramCacheKey = () => 'atmo-cap';
    const cap = new THREE.InstancedMesh(capG, cmat, items.length);
    items.forEach((m, i) => { o3.position.set(m.x, 0, m.z); o3.rotation.set((rnd() - 0.5)*0.3, rnd()*6, (rnd() - 0.5)*0.3); o3.scale.setScalar(m.s); o3.updateMatrix(); stem.setMatrixAt(i, o3.matrix); cap.setMatrixAt(i, o3.matrix); cap.setColorAt(i, col.set(m.c)); });
    stem.computeBoundingSphere(); cap.computeBoundingSphere(); scene.add(stem, cap);
    return { update(){ cmat.emissiveIntensity = 0.15 + 2.2*nk; cmat.opacity = 1 - 0.65*nk; }, stats: () => ({ mushrooms:items.length }) };
  });

  /* ================================================================== */
  /* Particles: fireflies by night, petals / leaves / snow by season    */
  /* ================================================================== */
  // One Points draw each. Every point lives in a box that wraps round the camera focus, so there
  // are always some near the player and none are simulated on the CPU.
  function pointCloud(n, vertex, fragment, uniforms, blending){
    const g = new THREE.BufferGeometry(), sd = new Float32Array(n*3);
    for(let i = 0; i < n*3; i++) sd[i] = rnd();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n*3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 3));
    const u = Object.assign({ uTime:time, uCenter:{ value:new THREE.Vector3() }, uScale:{ value:900 } }, uniforms);
    const m = new THREE.ShaderMaterial({ uniforms:u, transparent:true, depthWrite:false, blending, vertexShader:vertex,
      fragmentShader:fragment.replace('#END', '#include <colorspace_fragment>') });
    m.userData.atmo = true;
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; p.visible = false; scene.add(p);
    return { p, u };
  }
  const pointScale = () => innerHeight*ctx.renderer.getPixelRatio()/(2*Math.tan(ctx.camera.fov*Math.PI/360));

  part('fireflies', () => {
    const { p, u } = pointCloud(180, `
      uniform float uTime, uScale; uniform vec3 uCenter; attribute vec3 aSeed; varying float vA;
      void main(){
        vec3 box = vec3(60.0, 1.0, 60.0);
        vec2 drift = vec2(sin(uTime*0.4 + aSeed.x*30.0), cos(uTime*0.33 + aSeed.z*25.0))*2.2 + vec2(sin(uTime*1.7 + aSeed.y*9.0), cos(uTime*1.3 + aSeed.x*7.0))*0.35;
        vec2 q = mod(aSeed.xz*box.xz + drift - uCenter.xz + box.xz*0.5, box.xz) - box.xz*0.5;
        vec3 w = vec3(uCenter.x + q.x, 0.5 + aSeed.y*2.0 + 0.3*sin(uTime*0.9 + aSeed.z*12.0), uCenter.z + q.y);
        float blink = smoothstep(0.35, 1.0, sin(uTime*(1.1 + aSeed.y) + aSeed.x*40.0));
        vA = blink*(1.0 - smoothstep(20.0, 29.0, max(abs(q.x), abs(q.y))));
        vec4 mv = viewMatrix*vec4(w, 1.0); gl_Position = projectionMatrix*mv;
        gl_PointSize = uScale*0.26/max(1.0, -mv.z);
      }`, `
      uniform float uNight; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = (1.0 - smoothstep(0.0, 0.5, d))*vA*uNight;
        float core = 1.0 - smoothstep(0.0, 0.14, d);
        gl_FragColor = vec4(mix(vec3(0.75, 1.0, 0.3), vec3(1.0, 1.0, 0.85), core), a);
        #END
      }`, { uNight:nightU }, THREE.AdditiveBlending);
    return { update(){ p.visible = nk > 0.02 && !state.reduced; u.uCenter.value.copy(state.focus); u.uScale.value = pointScale(); } };
  });

  // Falling season: petals (spring), tumbling leaves (autumn), snow (winter). Nothing in summer.
  const FALL = {
    spring:{ n:0.45, fall:0.5, size:0.22, kind:0, c:['#ffb3c7', '#ff8fb1', '#ffe0ea'] },
    autumn:{ n:0.6, fall:0.8, size:0.34, kind:1, c:['#e8662e', '#f2a13a', '#c2412d'] },
    winter:{ n:1.0, fall:1.4, size:0.2, kind:2, c:['#ffffff', '#f2f6ff', '#e6eeff'] },
  };
  let fallPart = null;
  part('fall', () => {
    const { p, u } = pointCloud(900, `
      uniform float uTime, uScale, uFall, uSize, uN; uniform vec3 uCenter; attribute vec3 aSeed; varying float vA; varying float vR; varying float vK;
      void main(){
        vec3 box = vec3(70.0, 16.0, 70.0);
        float t = uTime;
        vec3 p = aSeed*box + vec3(t*0.6, -t*uFall*(0.7 + aSeed.x*0.6), t*0.3);
        p += vec3(sin(t*0.8 + aSeed.y*20.0), 0.0, cos(t*0.7 + aSeed.x*13.0))*1.2;
        vec3 q = mod(p - uCenter + box*0.5, box) - box*0.5;
        vec3 w = vec3(uCenter.x + q.x, mod(p.y, 16.0) + 0.1, uCenter.z + q.z);
        vA = step(aSeed.z, uN)*(1.0 - smoothstep(26.0, 35.0, max(abs(q.x), abs(q.z))))*smoothstep(0.1, 0.8, w.y);
        vR = t*(1.5 + aSeed.y*2.5) + aSeed.x*6.28; vK = aSeed.y;
        vec4 mv = viewMatrix*vec4(w, 1.0); gl_Position = projectionMatrix*mv;
        gl_PointSize = uScale*uSize*(0.7 + aSeed.y*0.6)/max(1.0, -mv.z);
      }`, `
      uniform float uKind, uNight; uniform vec3 uC0, uC1, uC2; varying float vA; varying float vR; varying float vK;
      void main(){
        vec2 d = gl_PointCoord - 0.5;
        float a;
        if(uKind > 1.5){ a = 1.0 - smoothstep(0.25, 0.5, length(d)); }
        else {
          // a petal or leaf: a rotated almond that tumbles (squashes) as it falls
          float c = cos(vR), s = sin(vR); d = vec2(c*d.x - s*d.y, s*d.x + c*d.y);
          d.x /= 0.35 + 0.65*abs(sin(vR*0.7));
          a = 1.0 - smoothstep(0.28, 0.42, abs(d.x)*1.6 + abs(d.y)*(uKind > 0.5 ? 1.1 : 1.4));
        }
        if(a*vA < 0.02) discard;
        vec3 c = vK < 0.33 ? uC0 : vK < 0.66 ? uC1 : uC2;
        c *= mix(1.0, 0.55, uNight);
        gl_FragColor = vec4(c, a*vA*0.95);
        #END
      }`, { uFall:{ value:1 }, uSize:{ value:0.2 }, uN:{ value:0 }, uKind:{ value:0 }, uNight:nightU,
      uC0:{ value:new THREE.Color() }, uC1:{ value:new THREE.Color() }, uC2:{ value:new THREE.Color() } }, THREE.NormalBlending);
    fallPart = { apply(name){
      const f = FALL[name]; p.visible = !!f && !state.reduced; if(!f) return;
      u.uFall.value = f.fall; u.uSize.value = f.size; u.uN.value = f.n; u.uKind.value = f.kind;
      u.uC0.value.set(f.c[0]); u.uC1.value.set(f.c[1]); u.uC2.value.set(f.c[2]);
    } };
    fallPart.apply(season);
    return { update(){ u.uCenter.value.copy(state.focus); u.uScale.value = pointScale(); if(state.reduced) p.visible = false; } };
  });

  /* Season tints on the ground and the grass: colour multiplies, emissive adds (for snow cover,
     since a multiply can only darken). Lerped so a season change washes over in about a second. */
  part('seasonTint', () => {
    let ground = null; const grass = [];
    scene.traverse(o => {
      const m = o.material; if(!m || Array.isArray(m) || !m.isMeshStandardMaterial) return;
      if(!ground && o.geometry?.type === 'PlaneGeometry' && m.vertexColors && (o.geometry.parameters?.width || 0) > 300) ground = m;
      else if(String(m.customProgramCacheKey?.() || '').startsWith('sway') && !grass.includes(m)) grass.push(m);
    });
    const T = {   // [ground colour, ground emissive, grass colour, grass emissive]
      spring:['#f4fff0', '#000000', '#f0fff0', '#0a0a00'],
      summer:['#ffffff', '#000000', '#ffffff', '#000000'],
      autumn:['#f1e4b4', '#080300', '#f4d79c', '#0c0500'],   // a dry gold, not orange: the trees carry the reds
      winter:['#7c8494', '#b4bfd2', '#8a93a3', '#b8c4d8'],
    };
    const cur = [new THREE.Color(1, 1, 1), new THREE.Color(0, 0, 0), new THREE.Color(1, 1, 1), new THREE.Color(0, 0, 0)];
    const tgt = cur.map(c => c.clone()), tmp = new THREE.Color();
    const setTarget = name => T[name].forEach((c, i) => tgt[i].set(c));
    setTarget(season); cur.forEach((c, i) => c.copy(tgt[i]));
    const baseG = ground && ground.color.clone(), baseT = grass.map(m => m.color.clone());
    return {
      season: setTarget,
      update(dt){
        const k = Math.min(1, dt*2.5); cur.forEach((c, i) => c.lerp(tgt[i], k));
        const lit = 1 - 0.72*nk;   // snow cover is lit by the sky, so it dims at night
        if(ground){ ground.color.copy(baseG).multiply(cur[0]); ground.emissive.copy(cur[1]).multiplyScalar(lit); }
        grass.forEach((m, i) => { m.color.copy(baseT[i]).multiply(cur[2]); if(m.emissive) m.emissive.copy(tmp.copy(cur[3]).multiplyScalar(lit)); });
      },
      stats: () => ({ ground:!!ground, grass:grass.length }),
    };
  });

  /* ================================================================== */
  /* Water life                                                          */
  /* ================================================================== */
  const wet = (x, z, m = 1) => Lay ? !Lay.landAt(x, z) && Lay.dWaterAt(x, z) > m : false;
  const splashes = [];   // queued by fish and ducks, drawn by 'splash'
  const splash = (x, z, s = 1) => { if(splashes.length < 24) splashes.push({ x, z, s, t:0 }); };

  // Fish schools: dark shapes just under the surface. Each school swims a loop in a lake or runs up
  // and down a river, darts every few seconds, and bolts away when the player comes near.
  const schools = [];
  part('fish', () => {
    if(!Lay) return null;
    for(const L of Lay.lakes){
      for(let n = 0; n < (L.name === 'central' ? 2 : 1); n++){
        const R = L.parts[0][2]*(0.35 + n*0.2);
        schools.push({ lake:L, cx:L.c[0], cz:L.c[1], R, a:rnd()*6.28, dir:n ? -1 : 1, speed:1.3 });
      }
    }
    for(const rv of Lay.rivers){
      if(!rv.pts?.length) continue;
      const pts = rv.pts.filter(p => wet(p.x, p.z, 3) && Math.hypot(p.x, p.z) < Lay.coast(Math.atan2(p.z, p.x)) - 10);
      if(pts.length > 40) schools.push({ river:pts, u:rnd()*pts.length, dir:1, speed:1.5 });
    }
    const PER = 8, fish = [];
    for(const s of schools){
      s.x = 0; s.z = 0; s.h = 0; s.dart = 0; s.next = 1 + rnd()*3;
      for(let i = 0; i < PER; i++) fish.push({ s, ox:(rnd() - 0.5)*2.6, oz:(rnd() - 0.5)*1.8, ph:rnd()*6.28, sz:0.7 + rnd()*0.5, x:0, z:0, h:0 });
    }
    const shape = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(58, 24, 44, 15, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(100, 24); g.lineTo(126, 8); g.lineTo(122, 24); g.lineTo(126, 40); g.closePath(); g.fill();
      const t = new THREE.CanvasTexture(c); return t; })();
    const mat = new THREE.MeshBasicMaterial({ map:shape, color:'#0c3550', transparent:true, opacity:0.5, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, fog:false });
    mat.userData.atmo = true;
    // plane: nose toward -x in the texture, so rotate so the nose points along +z (heading 0)
    const g = new THREE.PlaneGeometry(0.95, 0.36).rotateX(-Math.PI/2).rotateY(Math.PI/2);
    const mesh = new THREE.InstancedMesh(g, mat, fish.length); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh);
    const place = s => {
      if(s.lake){ let R = s.R; for(let k = 0; k < 4; k++){ const x = s.cx + Math.cos(s.a)*R, z = s.cz + Math.sin(s.a)*R; if(wet(x, z, 2) || k === 3){ s.x = x; s.z = z; break; } R *= 0.7; }
        s.h = Math.atan2(-Math.sin(s.a)*s.dir, Math.cos(s.a)*s.dir); }
      else { const pts = s.river, i = Math.max(0, Math.min(pts.length - 1, Math.floor(s.u))), p = pts[i]; s.x = p.x; s.z = p.z; s.h = Math.atan2(p.tx*s.dir, p.tz*s.dir); }
    };
    return {
      update(dt, t){
        const P = state.player;
        for(const s of schools){
          s.next -= dt;
          if(s.next < 0){ s.dart = 0.45; s.next = 2 + rnd()*4; if(rnd() < 0.3) s.dir = -s.dir; }
          const near = Math.hypot(P.x - s.x, P.z - s.z) < 7;
          if(near && s.dart <= 0){ s.dart = 0.8; s.next = 3; s.dir = -s.dir; }
          const sp = s.speed*(s.dart > 0 ? 4.5 : 1); s.dart -= dt;
          if(s.lake) s.a += s.dir*sp*dt/s.R;
          else { s.u += s.dir*sp*dt/0.5; if(s.u < 0 || s.u > s.river.length - 1){ s.dir = -s.dir; s.u = Math.max(0, Math.min(s.river.length - 1, s.u)); } }
          place(s);
        }
        fish.forEach((f, i) => {
          const s = f.s, cs = Math.cos(s.h), sn = Math.sin(s.h), tight = s.dart > 0 ? 0.6 : 1;
          const lx = (f.ox + Math.sin(t*1.3 + f.ph)*0.3)*tight, lz = f.oz*tight;
          const x = s.x + lx*cs + lz*sn, z = s.z - lx*sn + lz*cs;
          const ok = wet(x, z, 0.6);
          f.x = x; f.z = z; f.h = s.h + Math.sin(t*(s.dart > 0 ? 18 : 7) + f.ph)*0.18;
          o3.position.set(x, WATER_Y + 0.025, z); o3.rotation.set(0, f.h, 0); o3.scale.setScalar(ok ? f.sz : 0); o3.updateMatrix(); mesh.setMatrixAt(i, o3.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mat.opacity = 0.5 - 0.15*nk;
      },
      stats: () => ({ schools:schools.length, fish:fish.length }),
    };
  });

  // Leaping fish: every few seconds one jumps out of a school near the player, arcs and splashes.
  part('jumpers', () => {
    if(!Lay || !schools.length) return null;
    const bodyG = new THREE.SphereGeometry(0.2, 10, 7).scale(0.7, 0.8, 1.6);
    const tailG = new THREE.ConeGeometry(0.17, 0.3, 4).rotateX(-Math.PI/2).scale(0.3, 1, 1).translate(0, 0, -0.42);
    const eyeL = new THREE.SphereGeometry(0.035, 6, 4).translate(0.1, 0.05, 0.2), eyeR = eyeL.clone().translate(-0.2, 0, 0);
    const vc = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n*3); for(let i = 0; i < n; i++) a.set(c, i*3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const geo = mergeLocal([vc(bodyG, [1, 1, 1]), vc(tailG, [0.85, 0.85, 0.85]), vc(eyeL, [0.05, 0.05, 0.08]), vc(eyeR, [0.05, 0.05, 0.08])]);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color:'#ffffff', vertexColors:true, roughness:.4 }), 3);
    mesh.frustumCulled = false; scene.add(mesh);
    const J = [0, 1, 2].map(i => ({ t:-1, wait:1 + i*1.7, c:['#ff8a3d', '#ffcf5a', '#e9eef5'][i] }));
    J.forEach((j, i) => mesh.setColorAt(i, col.set(j.c)));
    return {
      update(dt){
        const F = state.focus;
        J.forEach((j, i) => {
          if(j.t < 0){
            j.wait -= dt;
            o3.scale.setScalar(0); o3.updateMatrix(); mesh.setMatrixAt(i, o3.matrix);
            if(j.wait > 0) return;
            // prefer a school within sight of the camera focus
            const near = schools.filter(s => Math.hypot(s.x - F.x, s.z - F.z) < 45), s = near.length ? pick(near) : pick(schools);
            j.x = s.x + (rnd() - 0.5)*2; j.z = s.z + (rnd() - 0.5)*2; j.h = s.h + (rnd() - 0.5)*1.2; j.len = 1.8 + rnd()*1.6; j.hi = 0.9 + rnd()*0.9; j.dur = 0.75 + rnd()*0.35;
            if(!wet(j.x, j.z, 1.5) || !wet(j.x + Math.sin(j.h)*j.len, j.z + Math.cos(j.h)*j.len, 1)){ j.wait = 0.5; return; }
            j.t = 0; splash(j.x, j.z, 0.8); plop(j.x, j.z, 700);
          }
          j.t += dt/j.dur;
          const u = Math.min(1, j.t), y = WATER_Y + 4*j.hi*u*(1 - u), d = j.len*u;
          const x = j.x + Math.sin(j.h)*d, z = j.z + Math.cos(j.h)*d;
          o3.position.set(x, y, z); o3.rotation.set(0, 0, 0); o3.rotateY(j.h); o3.rotateX(-Math.atan2(4*j.hi*(1 - 2*u), j.len)); o3.scale.setScalar(1); o3.updateMatrix(); mesh.setMatrixAt(i, o3.matrix);
          if(u >= 1){ j.t = -1; j.wait = 1.5 + rnd()*3.5; splash(x, z, 1.1); plop(x, z, 420); }
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  });
  function plop(x, z, f){
    const F = state.focus; if(Math.hypot(x - F.x, z - F.z) > 28) return;
    try { ctx.sound?.tone?.(f, 0.12, 'sine', 0.035, f*0.45); } catch(e){ /* sound is optional */ }
  }

  // Ducks: a mother and her ducklings in a line in the central lake, a pair in the south-east lake.
  // They paddle between random points, bob, leave little rings, and quack and scatter at a honk.
  part('ducks', () => {
    if(!Lay) return null;
    const vc = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n*3); for(let i = 0; i < n; i++) a.set(c, i*3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const W = [1, 1, 1], O = [1, 0.55, 0.15], K = [0.06, 0.05, 0.08];
    const geo = mergeLocal([
      vc(new THREE.SphereGeometry(0.34, 12, 9).scale(0.95, 0.72, 1.3).translate(0, 0.16, 0), W),
      vc(new THREE.ConeGeometry(0.16, 0.32, 6).rotateX(-1.0).translate(0, 0.32, -0.42), W),       // tail flick
      vc(new THREE.SphereGeometry(0.2, 10, 8).translate(0, 0.55, 0.32), W),
      vc(new THREE.BoxGeometry(0.16, 0.06, 0.2).translate(0, 0.52, 0.56), O),
      vc(new THREE.SphereGeometry(0.035, 6, 4).translate(0.14, 0.6, 0.44), K), vc(new THREE.SphereGeometry(0.035, 6, 4).translate(-0.14, 0.6, 0.44), K),
    ]);
    const ducks = [];
    const flock = (L, colours) => {
      const [dx, dz, r] = L.parts[0]; const home = { x:L.c[0] + dx, z:L.c[1] + dz, r:r*0.75 };
      colours.forEach((c, i) => ducks.push({ lead:i ? ducks[ducks.length - 1] : null, home, c, s:i ? 0.5 : 1, x:home.x + i*0.1, z:home.z + i*0.7, h:0, vy:0, y:0, ph:rnd()*6, tx:home.x, tz:home.z, wait:0, fast:0, ring:rnd() }));
    };
    const central = Lay.lakes.find(L => L.name === 'central'), se = Lay.lakes.find(L => L.name === 'southeast');
    if(central) flock(central, ['#ffffff', '#ffe066', '#ffe066', '#ffd84a']);
    if(se) flock(se, ['#fff6e0', '#fff6e0']);
    if(!ducks.length) return null;
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color:'#ffffff', vertexColors:true, roughness:.6 }), ducks.length);
    mesh.frustumCulled = false; scene.add(mesh);
    ducks.forEach((d, i) => mesh.setColorAt(i, col.set(d.c)));
    const target = d => { for(let k = 0; k < 12; k++){ const a = rnd()*6.28, r = Math.sqrt(rnd())*d.home.r, x = d.home.x + Math.cos(a)*r, z = d.home.z + Math.sin(a)*r; if(wet(x, z, 1.8)){ d.tx = x; d.tz = z; return; } } };
    const offHonk = bus.on('action:honk', () => {
      const P = state.player; let q = false;
      for(const d of ducks){ if(Math.hypot(P.x - d.x, P.z - d.z) < 18){ d.vy = 2.2 + rnd(); d.fast = 1.6; if(!d.lead){ const a = Math.atan2(d.z - P.z, d.x - P.x); d.tx = d.x + Math.cos(a)*6; d.tz = d.z + Math.sin(a)*6; if(!wet(d.tx, d.tz, 1.5)) target(d); } q = true; } }
      if(q){ try { ctx.sound?.tone?.(640, 0.09, 'square', 0.04, 420); setTimeout(() => ctx.sound?.tone?.(600, 0.1, 'square', 0.035, 380), 140); } catch(e){ /* optional */ } }
    });
    void offHonk;
    ducks.forEach(d => { if(!d.lead) target(d); });
    return {
      update(dt, t){
        const P = state.player;
        ducks.forEach((d, i) => {
          let tx, tz, sp;
          if(d.lead){ tx = d.lead.x - Math.sin(d.lead.h)*0.75*d.lead.s - Math.sin(d.lead.h)*0.2; tz = d.lead.z - Math.cos(d.lead.h)*0.75*d.lead.s - Math.cos(d.lead.h)*0.2; sp = 2.2; }
          else {
            tx = d.tx; tz = d.tz; sp = 0.75;
            if(Math.hypot(P.x - d.x, P.z - d.z) < 5 && d.fast <= 0){ d.fast = 1.2; const a = Math.atan2(d.z - P.z, d.x - P.x); d.tx = d.x + Math.cos(a)*5; d.tz = d.z + Math.sin(a)*5; if(!wet(d.tx, d.tz, 1.5)) target(d); }
            if(Math.hypot(tx - d.x, tz - d.z) < 0.6){ d.wait -= dt; if(d.wait <= 0){ target(d); d.wait = 1 + rnd()*3; } }
          }
          if(d.fast > 0){ d.fast -= dt; sp *= 3; }
          const dx = tx - d.x, dz = tz - d.z, L = Math.hypot(dx, dz);
          if(L > 0.05){
            d.h += Math.atan2(Math.sin(Math.atan2(dx, dz) - d.h), Math.cos(Math.atan2(dx, dz) - d.h))*Math.min(1, dt*4);
            const step = Math.min(L, sp*dt), nx = d.x + Math.sin(d.h)*step, nz = d.z + Math.cos(d.h)*step;
            if(wet(nx, nz, 0.9) || !d.lead){ if(wet(nx, nz, 0.9)){ d.x = nx; d.z = nz; } else target(d); }
          }
          d.vy -= 9*dt; d.y = Math.max(0, d.y + d.vy*dt); if(d.y === 0) d.vy = 0;
          d.ring -= dt; if(d.ring < 0 && !d.lead){ splash(d.x, d.z, 0.45); d.ring = 1.4 + rnd(); }
          const bob = Math.sin(t*2.2 + d.ph)*0.03;
          o3.position.set(d.x, WATER_Y - 0.06*d.s + bob + d.y, d.z); o3.rotation.set(Math.sin(t*1.7 + d.ph)*0.06, d.h, Math.sin(t*2.1 + d.ph)*0.05); o3.scale.setScalar(d.s);
          o3.updateMatrix(); mesh.setMatrixAt(i, o3.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
      stats: () => ({ ducks:ducks.length }),
    };
  });

  // A turtle paddling slow laps round the islet in the south-east lake, surfacing and sinking.
  part('turtle', () => {
    const L = Lay?.lakes.find(q => q.name === 'southeast'); if(!L) return null;
    const vc = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n*3); for(let i = 0; i < n; i++) a.set(c, i*3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const SH = [0.36, 0.56, 0.24], SK = [0.55, 0.74, 0.38], K = [0.05, 0.05, 0.06];
    const flip = (x, z, ry) => vc(new THREE.BoxGeometry(0.34, 0.06, 0.16).rotateY(ry).translate(x, 0.02, z), SK);
    const geo = mergeLocal([
      vc(new THREE.SphereGeometry(0.55, 12, 7, 0, Math.PI*2, 0, Math.PI/2).scale(1, 0.55, 1.2), SH),
      vc(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 14).scale(1, 1, 1.2), [0.78, 0.7, 0.42]),
      vc(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 0.85, 1.2).translate(0, 0.06, 0.78), SK),
      vc(new THREE.SphereGeometry(0.03, 6, 4).translate(0.09, 0.12, 0.9), K), vc(new THREE.SphereGeometry(0.03, 6, 4).translate(-0.09, 0.12, 0.9), K),
      flip(0.55, 0.4, -0.5), flip(-0.55, 0.4, 0.5), flip(0.45, -0.5, 0.4), flip(-0.45, -0.5, -0.4),
    ]);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.7 })); scene.add(mesh);
    const cx = L.c[0] + (L.islet ? L.islet[0] : 0), cz = L.c[1] + (L.islet ? L.islet[1] : 0), R = (L.islet ? L.islet[2] : 0) + 3.2;
    let a = 1;
    return {
      update(dt, t){
        a += dt*0.12;
        const x = cx + Math.cos(a)*R, z = cz + Math.sin(a)*R*0.9;
        const dive = 0.5 + 0.5*Math.sin(t*0.23);   // 1 surfaced, 0 just under
        mesh.position.set(x, WATER_Y - 0.1 - (1 - dive)*0.35 + Math.sin(t*1.3)*0.02, z);
        mesh.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)*0.9), Math.sin(t*0.9)*0.05);
      },
    };
  });

  // Splash rings: expanding, fading circles on the water, one instanced draw for all of them.
  part('splash', () => {
    const N = 24;
    const mat = new THREE.MeshBasicMaterial({ map:ringTex, color:'#ffffff', transparent:true, opacity:0.8, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, fog:false });
    mat.userData.atmo = true;
    // per-ring fade rides in the instance colour (white -> black), so one material serves them all
    mat.blending = THREE.AdditiveBlending;
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI/2), mat, N); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
    for(let i = 0; i < N; i++){ mesh.setColorAt(i, col.setRGB(0, 0, 0)); }
    return {
      update(dt){
        let i = 0;
        for(let k = splashes.length - 1; k >= 0; k--){ const s = splashes[k]; s.t += dt/1.1; if(s.t >= 1) splashes.splice(k, 1); }
        for(const s of splashes){
          for(const lag of [0, 0.25]){
            if(i >= N) break;
            const u = Math.max(0, s.t - lag)/(1 - lag), r = s.s*(0.4 + 2.6*u), f = (1 - u)*(s.t > lag ? 1 : 0);
            o3.position.set(s.x, WATER_Y + 0.03, s.z); o3.rotation.set(0, 0, 0); o3.scale.set(r, 1, r); o3.updateMatrix();
            mesh.setMatrixAt(i, o3.matrix); mesh.setColorAt(i, col.setRGB(f*0.8, f*0.85, f*0.9)); i++;
          }
        }
        for(let k = i; k < N; k++){ o3.scale.setScalar(0); o3.position.set(0, -50, 0); o3.updateMatrix(); mesh.setMatrixAt(k, o3.matrix); }
        mesh.count = Math.max(1, i);
        mesh.instanceMatrix.needsUpdate = true; if(mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.visible = i > 0;
      },
    };
  });

  /* ================================================================== */
  /* Driving it                                                          */
  /* ================================================================== */
  // The clock. It runs in every mode (time passes while you are indoors), then the palette is read
  // for the new hour before any part draws with it.
  function evaluate(){
    if(skyPart && !skyPart.dead){ try { skyPart.evaluate(); } catch(e){ skyPart.dead = true; console.error('[atmosphere] sky.evaluate threw; disabled', e); } }
  }
  ctx.onUpdate((dt, t, mode) => {
    if(skip){
      // L was pressed: run the clock fast (forward only, so a sunset or a sunrise sweeps past)
      const left = wrap24(skip.to - hour), step = state.reduced ? 24 : skip.rate*dt;
      if(step >= left){ hour = skip.to; skip = null; } else hour = wrap24(hour + step);
    } else if(!frozen) hour = wrap24(hour + hoursPerSecond(hour)*dt);
    if(mode === 'interior') return;
    evaluate();
    // crossing into night or out of it on the clock's own time: tell the lanterns and headlights
    if(!skip && (nk > 0.5) !== night){ night = nk > 0.5; emit(); }
    time.value = state.reduced ? 0 : t;
    run('update', dt, t);
  }, 71);
  // After the camera (90) and after core (95) and art.js (96) have placed the sun their old way.
  ctx.onUpdate((dt, t, mode) => { if(mode !== 'interior') run('late'); }, 96.5);

  function emit(){ try { bus.emit('atmosphere', { night, season, hour }); } catch(e){ console.error('[atmosphere] emit failed', e); } }
  // Night on or off, as the L key and the menu ask for it: fast-forward the clock to late evening
  // or to mid-morning. The flag flips at once so callers that read isNight() straight after agree.
  function setNight(on){
    on = !!on; if(on === night) return night;
    night = on;
    const to = on ? SKIP_NIGHT_TO : SKIP_DAY_TO;
    skip = { to, rate:Math.max(0.01, wrap24(to - hour))/SKIP_SECONDS };
    emit(); return night;
  }
  // Set the clock by hand: 0..24, for example 6 sunrise, 12 noon, 17.4 golden hour, 18 sunset.
  function setTimeOfDay(h){
    h = Number(h); if(!Number.isFinite(h)) return hour;
    hour = wrap24(h); skip = null; evaluate();
    if((nk > 0.5) !== night){ night = nk > 0.5; emit(); }
    return hour;
  }
  function freezeTime(on = true){ frozen = !!on; return frozen; }
  function setSeason(name){
    if(!SEASONS.includes(name)) return season;
    season = name; persist();
    try { fallPart?.apply(name); } catch(e){ console.error('[atmosphere] fall apply failed', e); }
    run('season', name);
    try { ctx.modules.trees?.setSeason?.(name); } catch(e){ console.error('[atmosphere] trees.setSeason threw', e); }
    emit(); return season;
  }
  bus.on('key', ({ code, down, repeat }) => { if(code === 'KeyL' && down && !repeat) setNight(!night); });
  // Late listeners (trees.js, lanterns elsewhere) get the restored state once everything is up.
  bus.once('ready', () => { if(season !== 'summer') try { ctx.modules.trees?.setSeason?.(season); } catch(e){ /* optional */ } emit(); });

  const api = {
    setNight, isNight: () => night, setSeason, season: () => season,
    toggleNight: () => setNight(!night), seasons: SEASONS.slice(),
    setTimeOfDay, timeOfDay: () => hour, freezeTime, timeFrozen: () => frozen,
    dayMinutes: DAY_MINUTES + SUNSET_MINUTES + NIGHT_MINUTES + SUNRISE_MINUTES,
  };
  try {
    // window.__island.atmosphere: everything above plus a few extras for critics and the filmed reel
    // (scripts/capture-island.mjs calls setTimeOfDay and freezeTime before each shot).
    ctx.expose('atmosphere', Object.assign({}, api, {
      blend: () => nightU.value,
      stats: () => Object.assign({ parts:parts.map(p => p.name + (p.dead ? ' (dead)' : '')), hour:+hour.toFixed(2), frozen }, ...parts.map(p => p.stats ? p.stats() : {}), { glowing:parts.find(p => p.name === 'glow')?.count?.() ?? 0 }),
      now: () => { if(skip){ hour = skip.to; skip = null; evaluate(); } },   // finish a fast-forward at once (for screenshots)
      mine: () => scene.children.filter(o => !before.has(o)),
    }));
  } catch(e){ console.warn('[atmosphere] expose failed', e); }
  return api;

  // Merge non-indexed geometries that all carry position, normal and color (no uv).
  function mergeLocal(geos){
    let n = 0; for(const g of geos) n += g.attributes.position.count;
    const pos = new Float32Array(n*3), nor = new Float32Array(n*3), cl = new Float32Array(n*3); let o = 0;
    for(const g of geos){ pos.set(g.attributes.position.array, o*3); nor.set(g.attributes.normal.array, o*3); cl.set(g.attributes.color.array, o*3); o += g.attributes.position.count; }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    return out;
  }
}
