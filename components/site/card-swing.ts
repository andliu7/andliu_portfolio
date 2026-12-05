// Cards that swing from their pegs on the Experience clothesline (Andrew 2026-12-02: "The
// clothesline would come back with a caveat: now it's a solid horizontal line, still the same
// style. The scrolling still works, but I can also click and drag each card").
//
// Each card hangs from a peg on the line and turns about it like a pendulum. Two things move it:
//   tug    a mouse or pen grabs a card (use-horizontal-scroll.ts decides when a press is a tug
//          and when it is a strip drag). The card turns about its peg so the point you grabbed
//          stays under the pointer, and stretches a little along the pull, both with a rubber
//          band past their limits. Let go and it swings back and settles.
//   sway   the strip's own speed (scroll, swipe, drag, the bar) pushes every card the other way,
//          as air does a shirt on a moving line, so a fast strip leaves them trailing a little.
// The motion is a damped spring per card (angle in degrees, pull in px), the same physics as the
// retired polaroid line's swingStep: pulled back to rest, damped, forced by the strip's speed.
//
// Pattern: like the polaroid line, a requestAnimationFrame loop writes `transform` straight to the
// cards, so nothing re-renders React. The loop runs only while some card is moving or held and
// stops once every card is back at rest, so nothing animates while the page is idle. The card's
// own tilt and hover lift are the CSS `rotate` and `translate` properties, which compose with this
// `transform` about the same origin (the peg, experience.css), so neither fights the other.
// Reduced motion never creates one (the hook makes it only while the strip pins).
//
// Used by: use-horizontal-scroll.ts only. It calls createSwing() with the cards and their pegs and
// then drives the returned object. No React in this file: it is plain DOM and a little physics.

// a, w: the angle (deg) and its speed; p, v: the stretch (px) and its speed; ux, uy: the stretch's
// direction; give: how much the strip sways this card (a little different per card, so they never
// rock in lockstep like one stiff board).
type Card = { el: HTMLElement; pivot: HTMLElement; a: number; w: number; p: number; v: number; ux: number; uy: number; give: number; on: boolean };

// Toned down on 2026-12-02, the same day (Andrew: "a little too much motion with pulling it down.
// Make it a little more subtle"); the first values are in brackets.
const MAX_DEG = 10; // the tug's angle, before the rubber band (never past twice this) [16]
const MAX_PULL = 5; // the tug's stretch along the pull, px, before the rubber band (never past twice this) [8]
const HELD_K = 420; // a held card follows the pointer on a stiff spring, so it lags a hair and keeps the velocity
const REST_K = 70; // let go, a looser spring: a few visible swings
const REST_C = 4.5; // its damping, under critical (2 * sqrt(70) = 16.7), so it overshoots and rocks a couple of times [2.2]
const SWAY = 0.09; // the strip's push, deg/s^2 per px/s: at a steady 1000px/s a card trails by 0.09 * 1000 / REST_K, about 1.3deg [0.18]
const SWAY_MAX = 4; // the sway alone never turns a card past this [9]

// Past `max`, each further unit counts for less and less: a soft wall, never a hard stop.
const band = (x: number, max: number) => (Math.abs(x) <= max ? x : Math.sign(x) * (max + (Math.abs(x) - max) / (1 + (Math.abs(x) - max) / max)));
// Angle of a screen vector, degrees; with y down, a bigger angle is clockwise, as CSS rotate is.
const deg = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI;

// What createSwing hands back: the five things the strip can do to the cards (each is described
// at its body below). TypeScript: a type whose members are function signatures, like a Java
// interface.
export type Swing = {
  grab: (el: HTMLElement, x: number, y: number) => boolean;
  pull: (x: number, y: number) => void;
  release: () => void;
  kick: (vx: number, dt: number) => void;
  destroy: () => void;
};

// Builds the swing for one strip's cards. Pattern: a closure used as an object. The variables
// below (cards, raf, last, held) are private state, and the returned methods are the only code
// that can reach them, much as private fields and public methods would be in a Java class.
export function createSwing(pairs: { card: HTMLElement; pivot: HTMLElement }[]): Swing {
  // `give` cycles through four values by index, so neighbours sway by different amounts.
  const cards: Card[] = pairs.map(({ card, pivot }, i) => ({ el: card, pivot, a: 0, w: 0, p: 0, v: 0, ux: 0, uy: 1, give: [1, 0.8, 1.15, 0.9][i % 4], on: false }));
  let raf = 0;
  let last = 0;
  // The tug in hand: its card, the peg's centre on screen, the grab point's angle and distance from it.
  let held: { c: Card; px: number; py: number; a0: number; r0: number; ta: number; tp: number } | null = null;

  // Puts one card's angle and stretch on the element as an inline transform, or clears it at rest.
  const write = (c: Card) => {
    if (!c.on) { c.el.style.transform = ''; return; }
    c.el.style.transform = `translate(${(c.ux * c.p).toFixed(2)}px,${(c.uy * c.p).toFixed(2)}px) rotate(${c.a.toFixed(3)}deg)`;
  };

  // One frame of physics for every moving card. requestAnimationFrame calls it with the time in
  // ms; it asks for another frame only while a card is still moving or held (see run, below).
  // TypeScript: `held?.c` is optional chaining: it reads .c only when held is not null, and gives
  // undefined otherwise. `x ?? 0` means "x, or 0 when x is null or undefined".
  const tick = (now: number) => {
    raf = 0;
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); // a dropped frame never flings a card
    last = now;
    let moving = false;
    for (const c of cards) {
      if (!c.on) continue;
      const hold = held?.c === c ? held : null;
      const k = hold ? HELD_K : REST_K;
      const damp = hold ? 2 * Math.sqrt(HELD_K) * 0.8 : REST_C;
      // Half-implicit Euler: the speed first, then the position from the new speed (stable at these springs).
      c.w += (k * ((hold?.ta ?? 0) - c.a) - damp * c.w) * dt;
      c.a += c.w * dt;
      c.v += (k * ((hold?.tp ?? 0) - c.p) - (hold ? 2 * Math.sqrt(HELD_K) : 2 * Math.sqrt(REST_K)) * c.v) * dt;
      c.p += c.v * dt;
      if (!hold && Math.abs(c.a) < 0.03 && Math.abs(c.w) < 0.3 && Math.abs(c.p) < 0.1 && Math.abs(c.v) < 1) {
        c.a = c.w = c.p = c.v = 0;
        c.on = false;
      } else moving = true;
      write(c);
    }
    if (moving || held) { raf = requestAnimationFrame(tick); }
  };
  // Starts the loop if it is not already running (raf holds the pending frame's id, 0 for none).
  const run = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  return {
    // Take hold of a card at the screen point (x, y). False if it is not one of ours.
    grab(el, x, y) {
      const c = cards.find(k => k.el === el || k.el.contains(el));
      if (!c) return false;
      const box = c.pivot.getBoundingClientRect();
      const px = box.left + box.width / 2, py = box.top + box.height / 2;
      // Where the grab point would be with the card at rest, so a card caught mid-swing does not jump.
      held = { c, px, py, a0: deg(x - px, y - py) - c.a, r0: Math.hypot(x - px, y - py) - c.p, ta: c.a, tp: c.p };
      c.on = true;
      run();
      return true;
    },
    // The pointer moved: turn so the grab point points at it, and stretch by what is left over.
    pull(x, y) {
      if (!held) return;
      const dx = x - held.px, dy = y - held.py;
      let turn = deg(dx, dy) - held.a0;
      turn = ((turn + 540) % 360) - 180; // the short way round
      held.ta = band(turn, MAX_DEG);
      const r = Math.hypot(dx, dy) || 1;
      held.tp = band(Math.max(-4, r - held.r0), MAX_PULL);
      held.c.ux = dx / r; held.c.uy = dy / r;
      run();
    },
    // Let go: the card keeps the speed it had and swings back to rest.
    release() {
      if (!held) return;
      // The stretch springs back along the line it was pulled (the card keeps ux, uy).
      held = null;
      run();
    },
    // The strip moved at vx px/s (positive is rightward on screen) for dt seconds: every card
    // trails it, the bottom swinging the other way (clockwise when the strip goes right).
    kick(vx, dt) {
      if (!vx || !dt) return;
      const dw = vx * SWAY * Math.min(dt, 0.05);
      for (const c of cards) {
        if (held?.c === c) continue;
        if (Math.abs(c.a) > SWAY_MAX && Math.sign(c.a) === Math.sign(dw)) continue;
        c.w += dw * c.give;
        c.on = true;
      }
      run();
    },
    // Stops the loop and puts every card back at rest (the hook's effect cleanup calls it).
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      held = null;
      for (const c of cards) { c.on = false; write(c); }
    },
  };
}
