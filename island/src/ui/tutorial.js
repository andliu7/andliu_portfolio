// The tutorial: a skippable first walk round the island. Added 2026-12-25 (Andrew: "maybe a tutorial
// that you can skip where you are shown how to move around and sends you to certain buildings for
// demos and shows you to look for little items").
//
// Seven short steps, one card at a time: drive, hop out, pick up an item, go to Blueberry Lab, look
// round inside, bowl at Skills Alley, done. Each step ends by itself when you do the thing. "Take me
// there" jumps you to the building; "Skip tutorial" ends it for good. It runs once per browser and can
// be replayed from the Menu's Island tab. The Island Tour (games/tour.js) is the longer guide to all 12
// buildings; the last card here offers it.
//
// Used by: main.js (loaded last), ui/menu.js (replay). Uses: the card look and buttons of the tour and
// the games kit (.tr-card, .gm-btn), menu.go for the jump, inventory.spawn for the item.
import { kit } from '../games/ui.js';

const KEY = 'island.tutorial';   // 'done' once finished or skipped

export function init(ctx){
  const { THREE, scene, state, bus } = ctx;
  const touch = matchMedia('(pointer:coarse)').matches;
  const key = (k, phone) => touch ? phone : `<kbd>${k}</kbd>`;
  const inside = () => state.mode === 'interior' ? state.interior?.zoneId : null;
  const doorOf = id => ctx.island.doorOf(id);
  const alley = () => ctx.modules.games?.stations?.find(s => s.id === 'bowling');

  /* ---------- the steps ---------- */
  // title, text: what the card says. at(): where the marker stands, or null. go: a zone id for "Take me
  // there". enter(): runs once when the step starts. done(): checked every frame; true moves on.
  let item = null, driven = 0, last = null, got = false, bowled = false;
  const STEPS = [
    { title: 'Drive', text: () => `${key('WASD', 'The left stick')} drives. ${touch ? '' : `${key('Shift')} is faster. `}Bump into anything you like, nothing breaks.`,
      enter(){ driven = 0; last = null; }, done: () => driven > 14 },
    { title: 'Hop out', text: () => `Press ${key('F', 'the button over the car')} to get out. The same one opens doors, talks to people and gets you back in.`,
      done: () => state.mode === 'walk' },
    { title: 'Find little things', text: () => 'Small glowing items are hidden all over the island. Walk into one and it goes in your bag. Here is your first.',
      enter(){ got = false; item?.off(); const p = spotNear(); item = ctx.modules.inventory?.spawn?.({ id: 'welcome', name: 'Welcome gift', icon: 'gift', onPick(){ got = true; } }, p.x, p.z) || null; if(!item) got = true; },
      at: () => got ? null : item, done: () => got },
    { title: 'Visit Blueberry Lab', text: () => 'Every building is one line of my résumé. This one is Blueberry, the chemistry app I co-founded. Follow the marker and go in.',
      go: 'blueberry', at: () => doorOf('blueberry'), done: () => inside() === 'blueberry' },
    { title: 'Look around inside', text: () => `Stand on a glowing pad and press ${key('F', 'the button')} to try a demo. There is a souvenir in here too. ${key('Esc', 'Walk out of the door')}${touch ? '' : ' or the door'} takes you out.`,
      done: () => !inside() },
    { title: 'Bowl at Skills Alley', text: () => 'Every pin is one of my skills. Go to the marker and throw one.',
      go: 'skills', at: alley, enter(){ bowled = false; }, done: () => bowled },
    { title: 'That is all of it', text: () => `${key('M', 'Map')} jumps to any building. The box on the plaza is a drone you can fly. Have fun.`, end: true },
  ];
  bus.on('game:stop', ({ id }) => { if(id === 'bowling') bowled = true; });

  // An open bit of ground a few metres from the player, straight ahead of him if there is room.
  function spotNear(){
    const P = state.player, L = ctx.modules.map?.layout;
    const clear = (x, z) => (!L?.landAt || L.landAt(x, z)) && !ctx.colliders.some(c => Math.hypot(c.x - x, c.z - z) < 1.2 + (c.r ?? Math.hypot(c.hw, c.hd)));
    for(const r of [6, 5, 7.5, 9]) for(let i=0; i<12; i++){
      const a = P.heading + Math.ceil(i/2)*(i % 2 ? 1 : -1)*Math.PI/6, x = P.x + Math.sin(a)*r, z = P.z + Math.cos(a)*r;
      if(clear(x, z)) return { x, z };
    }
    return { x: P.x + 4, z: P.z };
  }

  /* ---------- the marker: a beam and ring at the goal, an arrow on the ground ahead of the player ---------- */
  const mat = (opacity, extra) => new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...extra });
  const mark = new THREE.Group(); mark.visible = false; scene.add(mark);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 30, 12, 1, true), mat(0.3, { blending: THREE.AdditiveBlending })); beam.position.y = 15; mark.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.55, 40).rotateX(-Math.PI/2), mat(0.9)); ring.position.y = 0.14; mark.add(ring);
  const sh = new THREE.Shape(); [[0, 1.3], [0.9, 0.1], [0.35, 0.1], [0.35, -0.9], [-0.35, -0.9], [-0.35, 0.1], [-0.9, 0.1]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI/2), mat(0.95, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); arrow.visible = false; arrow.renderOrder = 4; scene.add(arrow);

  /* ---------- the card ---------- */
  let K = null, card = null, k = -1;
  const finished = () => { try { return localStorage.getItem(KEY) === 'done'; } catch { return true; } };
  const button = (label, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'gm-btn ' + cls; b.textContent = label; b.onclick = () => { fn(); ctx.renderer.domElement.focus?.({ preventScroll: true }); }; return b; };
  function show(i){
    k = i; const s = STEPS[k]; s.enter?.();
    card.innerHTML = `<div class="tr-top"><div class="tr-eye">Tutorial · ${k + 1} of ${STEPS.length}</div></div>
      <div class="tr-dots" aria-hidden="true">${STEPS.map((_, j) => `<i class="${j < k ? 'done' : j === k ? 'cur' : ''}"></i>`).join('')}</div>
      <h3 class="tr-title">${s.title}</h3><p class="tr-text">${s.text()}</p><div class="tr-row"></div>${touch ? '' : '<p class="tr-text" style="margin:8px 0 0;font-size:12px"><kbd>Esc</kbd> frees the mouse for these buttons.</p>'}`;
    const row = card.querySelector('.tr-row');
    if(s.end) row.append(button('Explore', 'primary', stop), button('Tour all 12 buildings', '', () => { stop(); ctx.modules.games?.start('tour', { direct: true }); }));
    else { if(s.go) row.append(button('Take me there', 'primary', () => ctx.modules.menu?.go?.(s.go))); row.append(button('Skip tutorial', s.go ? '' : 'skip', stop)); }
  }
  function start(){
    if(K || !state.started) return false;
    window.__island?.tourGuide?.close?.();
    if(state.mode === 'interior') ctx.modes.exitInterior();
    ctx.modes.teleport('spawn'); ctx.modes.setMode('drive');
    K = kit(ctx, { id: 'tutorial', root: ctx.hud.gameRoot });
    card = document.createElement('div'); card.className = 'tr-card on'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Tutorial'); card.setAttribute('aria-live', 'polite');
    document.body.classList.add('tutoring'); K.el.append(card); show(0); requestAnimationFrame(() => card?.classList.add('show'));
    return true;
  }
  function stop(){
    if(!K) return;
    try { localStorage.setItem(KEY, 'done'); } catch {}
    if(!got) item?.off(); item = null;
    document.body.classList.remove('tutoring'); K.destroy(); K = card = null; k = -1; mark.visible = arrow.visible = false;
  }
  // First visit only, and not for a link straight to one building (index.html#blueberry) or a running game.
  bus.on('started', () => { if(!finished() && !location.hash) start(); });
  // The full tour has its own card in the same corner, so opening it ends the tutorial.
  bus.on('game:start', ({ id }) => { if(id === 'tour') stop(); });

  ctx.onUpdate((dt, t, mode) => {
    if(!K) return;
    const s = STEPS[k], P = state.player, other = !!ctx.modules.games?.active?.();
    card.classList.toggle('show', !other);
    // Distance actually covered; a jump of more than 3 m in one frame is a teleport, not driving.
    if(last){ const d = Math.hypot(P.x - last.x, P.z - last.z); if(d < 3) driven += d; }
    last = { x: P.x, z: P.z };
    const at = mode === 'interior' || other ? null : s.at?.();
    mark.visible = arrow.visible = !!at;
    if(at){
      const dx = at.x - P.x, dz = at.z - P.z, d = Math.hypot(dx, dz) || 1, lead = 3.4 + Math.sin(t*4)*0.25, pulse = 1 + 0.12*Math.sin(t*4);
      mark.position.set(at.x, 0, at.z); ring.scale.set(pulse, 1, pulse);
      arrow.visible = d > 5; arrow.position.set(P.x + dx/d*lead, 0.24, P.z + dz/d*lead); arrow.rotation.y = Math.atan2(dx, dz) + Math.PI;
    }
    if(!other && s.done?.()){ K.sfx.good(k); show(k + 1); if(STEPS[k].end) K.confetti(40); }
  }, 86);

  ctx.expose('tutorial', { start, stop, step: () => k < 0 ? null : { i: k, title: STEPS[k].title } });
  return { start, stop, running: () => !!K };
}
