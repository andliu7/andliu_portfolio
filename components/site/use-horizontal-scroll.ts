'use client';
import { useCallback, useEffect, useRef } from 'react';
import { getLenis, scrollToY } from '@/app/smooth';
import { useReducedMotion } from './use-reduced-motion';
import { autoplayOn, subscribeAutoplay } from './strip-autoplay';
import { createSwing, type Swing } from './card-swing';

// Vertical scroll drives a horizontal strip. It was written for two (Experience's timeline and
// Off the clock's evening); as of 2026-12-04 Off the clock is off the page and Experience is the
// only strip, so where the notes below say "both strips" or "two strips", read one.
//
// The sticky-runway pattern, in three elements:
//   runway  the <section>. Made taller than the screen by exactly how far the strip must travel
//           (height: 100svh + --run). That extra height is the "runway" the visitor scrolls down.
//   frame   its first child, position:sticky; top:0; height:100svh. While the runway scrolls
//           past, the frame stays glued to the screen (the section "pins").
//   track   the wide strip inside the frame. Each frame we read how far the runway has scrolled
//           (0 at its top, --run at its end) and slide the track left by the same amount.
// So one pixel down is one pixel left (or `speed` pixels, see below), and once the runway ends the page scrolls on normally.
//
// Hold (Andrew 2026-10-20: "it should hold at the first card for a moment. I was trying to scroll
// down to see the full card and it scrolled right"): the runway can start with `hold` screens of
// plain scroll during which the strip stays at its start, so the first card can be read before
// anything slides. The runway is then hold + travel / speed tall.
// Only `transform` changes per frame (no layout), batched in requestAnimationFrame.
//
// Keyboard and screen readers: the cards stay in normal DOM order, so Tab and a reader walk them
// in sequence. When focus lands inside the track, we scroll the page to the point where that card
// sits in view. The frame uses overflow:clip, not hidden, so the browser never scrolls the frame
// sideways on its own (a clip box is not a scroll container).
//
// Fallback: under reduced motion nothing pins. data-pin stays off, the CSS lays the cards out as a
// plain vertical stack, and the page scrolls like any other section. Phones pin too (Andrew,
// 2026-10-11: "keep the horizontal scroll on phone screens"); before that, under 700px stacked.
//
// Items: children of the track marked data-hs-item get the class hs-in as they come on screen
// (from the right while pinned, once the section is most of the way up the screen; from below in
// the stack), which the section CSS uses to pop them.
// The track must be position:relative so each item's offsetLeft is measured from the track.
//
// html[data-hscroll="on"]: set while any pinned strip holds the screen (the header styles itself
// from it). Each strip adds itself to one shared Set and the attribute follows the Set's size, so
// two strips handing over in the same frame can never clear each other's flag.
//
// Auto-play (Andrew 2026-10-07: "make it animate through on default"): once a pinned strip holds
// the screen and the page has been still for about 3/4 of a second, the strip glides itself from
// card to card (a calm ease, about 240px a second, then a 1.8s rest on each card) up to its end.
// Any wheel, touch, pointer press or key while it plays hands control back at once, and it stays
// stopped until the strip is left and entered again. The glide checks each frame that the page
// is where it last put it, so a scrollbar drag stops it too. The on/off setting is shared by
// both strips (components/site/strip-autoplay.tsx).
//
// Any key: while a strip holds the screen, a key glides to just past its end (Andrew 2026-10-28:
// "press any key to skip ... a really harsh stop"), unless a dialog, the menu or the chat is
// open, or the key is a modifier or Tab (Tab walks the cards, below), or focus is in a field.
//
// Swipe: on a touch screen a sideways swipe on the strip moves it too, as a down-scroll does
// (Andrew 2026-10-28: "on phones people should be able to scroll down or scroll right"). The
// frame sets touch-action pan-y (experience.css), so the browser keeps the vertical drag and
// hands the sideways one to the swipe, which turns it into page scroll.
//
// Sideways input everywhere (Andrew 2026-12-02: "my friend got there and tried swiping to the
// right on their laptop and it didn't work ... any motion down or right makes it continue. Or if
// you grab the bar or drag the cards"). Three ways in, all of them only while the strip holds the
// screen, and all of them just move the page, so the pin, the bar and hs-in follow as for a wheel:
//   trackpad  a two-finger sideways wheel (deltaX) scrolls the page by the same amount, right is
//             on and left is back. Lenis only reads deltaY by default (gestureOrientation
//             'vertical'), so we take the event first and tell Lenis to skip it; preventDefault
//             also stops a Mac's two-finger swipe from reading as Back.
//   drag      a mouse, pen or finger grabs the strip and it follows 1:1; let go and it carries on
//             with the throw and settles on the nearest card, like the clipped hangers used to.
//             A drag that moved never clicks the link it started on.
//   keys      ArrowLeft/ArrowRight step card to card instead of skipping (the bar's slider too).
// Forward input that starts inside the hold skips the rest of it, so a sideways swipe on the
// first card moves something at once rather than spending most of a screen of still scroll.
//
// Swinging cards (2026-12-02, Andrew: "The scrolling still works, but I can also click and drag
// each card"). With the `swing` option each item's card hangs from its peg (components/site/
// card-swing.ts has the physics). A mouse or pen press on a card is one of two gestures, decided
// once the pointer has moved 8px, the way a phone's scroll view locks to the first direction:
//   strip  mostly sideways (more than 1.5 times as far across as down): the drag above, as
//          before, so grabbing a card and throwing it still moves the strip
//   tug    anything else (down, up, a diagonal): the card swings from its peg with the pointer
//          and springs back when let go; the strip stays put
// A tug that is then pulled far sideways (past SWING_HANDOFF) hands over to the strip drag from
// where the pointer is, and lets the card go with its speed, so a big sideways pull still moves
// the strip. Why this split: the strip is how you get through the section, so the gesture people
// already used (drag sideways) keeps doing that, and the swing, which only delights, gets the
// gestures that did nothing before. Touch never tugs: a finger's vertical drag is the page's own
// scroll (touch-action pan-y) and its sideways one is the swipe. Instead, on every device, the
// strip's speed sways all the cards a little (update() below feeds it to the swing), so a
// swipe, a wheel, the bar or a throw all set them rocking. Under reduced motion nothing pins, so
// no swing is made at all.
//
// Used by: app/sections/experience.tsx only, as of 2026-12-04.
// Uses: app/smooth.ts (getLenis, scrollToY), strip-autoplay.tsx (the shared on/off setting),
// card-swing.ts (createSwing), use-reduced-motion.ts. The CSS side is app/sections/experience.css.
// Reading order inside the big effect: update (the per-frame work) and measure (the layout
// reads), then auto-play (step, settle, setActive, takeOver, onKey), then sideways input
// (onWheel, the three onDrag handlers), then the listeners and one cleanup that undoes them all.
//
// Pattern: a custom hook. It returns refs for the caller to attach (ref={runwayRef}); a ref is a
// box React fills with the real DOM element after render, which the effect then reads.

// How far sideways (px) a tug may pull before it becomes a strip drag instead.
const SWING_HANDOFF = 140;

// Every strip that is pinned right now. Module level, so all users of the hook share the one Set.
// markActive adds or removes a strip and keeps html[data-hscroll] in step. Called from update().
const activeStrips = new Set<HTMLElement>();
function markActive(runway: HTMLElement, active: boolean) {
  if (active) activeStrips.add(runway); else activeStrips.delete(runway);
  if (activeStrips.size) document.documentElement.dataset.hscroll = 'on';
  else delete document.documentElement.dataset.hscroll;
}

// `speed` is how many px the strip slides per px scrolled (1 by default). Above 1 the runway is
// shorter than the strip's travel, so the strip moves faster (Off the clock used 1.4; Experience
// leaves it at 1).
// `hold` is the still stretch at the runway's start, in screen heights (0 by default).
// `swing` names each item's card and the peg it hangs from (selectors inside a data-hs-item);
// items without both just do not swing.
//
// TypeScript: `<T extends HTMLElement = HTMLDivElement>` is a generic, like Java's <T extends X>
// with a default. The caller picks the track's element type, as in useHorizontalScroll<HTMLOListElement>,
// and trackRef comes back typed for it. The `= {}` at the end makes the whole options object optional.
export function useHorizontalScroll<T extends HTMLElement = HTMLDivElement>(onProgress?: (p: number) => void, { speed = 1, hold = 0, swing }: { speed?: number; hold?: number; swing?: { card: string; pivot: string } } = {}) {
  const runwayRef = useRef<HTMLElement>(null);
  const trackRef = useRef<T>(null);
  const reduced = useReducedMotion();
  const pinned = !reduced;

  // Keep the latest callback without restarting the scroll effect on every render.
  const progressRef = useRef(onProgress);
  useEffect(() => { progressRef.current = onProgress; });
  // The effect's card stepper, for the bar's slider keys (stepCard below).
  const stepRef = useRef<(dir: 1 | -1) => boolean>(undefined);

  useEffect(() => {
    const runway = runwayRef.current;
    const track = trackRef.current;
    const frame = track?.parentElement;
    if (!runway || !track || !frame) return;
    const items = [...track.querySelectorAll<HTMLElement>('[data-hs-item]')];

    if (!pinned) {
      // The stack: reveal each item once as it scrolls up into view.
      const io = new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('hs-in'); io.unobserve(entry.target); }
      }, { rootMargin: '0px 0px -15% 0px' });
      items.forEach(item => io.observe(item));
      return () => io.disconnect();
    }

    // The swinging cards, if asked for: each item's card with its peg.
    const swingCard = swing?.card, swingPivot = swing?.pivot;
    const sway: Swing | null = swingCard && swingPivot
      ? createSwing(items.flatMap(item => {
        const card = item.querySelector<HTMLElement>(swingCard), pivot = item.querySelector<HTMLElement>(swingPivot);
        return card && pivot ? [{ card, pivot }] : [];
      }))
      : null;
    let lastX = 0, lastT = 0; // the strip's last offset and when, for its speed

    let travel = 0; // how far the track slides, px
    let held = 0; // the still stretch at the runway's start, px of scroll: hold screens
    let run = 0; // the runway, px of scroll: held + travel / speed
    let raf = 0;
    // Geometry cached by measure(), so the per-frame update reads nothing but scrollY. Reading
    // layout (getBoundingClientRect, clientWidth, offsetLeft) after another script's style write
    // in the same frame forces a synchronous layout of the whole page, once per read.
    let runwayTop = 0, runwayH = 0, viewH = 0, frameW = 0;
    let lefts: number[] = [], widths: number[] = [], frameX = 0, viewW = 0;
    const shown = items.map(() => false); // last hs-in state per item, so unchanged ones are not touched
    const lit = items.map(() => false); // last hs-lit state per item, the same way
    let lastP = '';
    let near = false; // the runway is within about one screen of the viewport (IntersectionObserver)
    // The per-frame work, booked by schedule(): from scrollY alone, work out progress p (0 to 1),
    // slide the track, write --p, and toggle hs-in and hs-lit on the items.
    const update = () => {
      raf = 0;
      const top = runwayTop - window.scrollY;
      const p = run > held ? Math.min(1, Math.max(0, (-top - held) / (run - held))) : 0;
      // Pinned means the frame is stuck to the screen: the runway's top is above it, its foot below.
      const holding = top <= 0.5 && top + runwayH >= viewH - 0.5;
      markActive(runway, holding);
      setActive(holding);
      // The section has come most of the way up the screen (its top above 35% of it).
      const arrived = top < viewH * 0.35;
      const fixed = p.toFixed(4) + (arrived ? '' : '-');
      if (fixed === lastP) return; // nothing moved: skip the writes and the callback
      lastP = fixed;
      const x = p * travel;
      track.style.transform = `translate3d(${-x}px,0,0)`;
      // The strip's speed on screen (px/s, rightward positive) sways the cards. A first frame or a
      // long gap (a jump from far away) has no honest speed, so it only resets the sample.
      const now = performance.now(), dt = (now - lastT) / 1000;
      if (sway && lastT && dt > 0 && dt < 0.1) sway.kick(-(x - lastX) / dt, dt);
      lastX = x; lastT = now;
      runway.style.setProperty('--p', p.toFixed(4));
      // In once the section has arrived and its left edge passes 85% of the frame; out again if it
      // slides back off the right or the section drops back down the screen.
      items.forEach((item, k) => {
        const on = arrived && lefts[k] - x < frameW * 0.85;
        if (on !== shown[k]) { shown[k] = on; item.classList.toggle('hs-in', on); }
        // hs-lit: the item crossing the middle eighth of the screen, the one "in the light"
        // (Experience's spotlight, review.css 04). It was an IntersectionObserver in
        // components/review/review.tsx that looked the items up once when the page mounted; when
        // the section re-rendered under it (2026-12-02, Andrew: "Along the way is now stuck greyed
        // out rather than coming in, zooming in, brightening up") it kept watching the old nodes and
        // no card ever lit again. Here it is worked out from the same geometry as hs-in, by the
        // effect that owns the items, so it can never watch the wrong ones.
        const left = frameX + lefts[k] - x;
        const inLight = arrived && left < viewW * 0.56 && left + widths[k] > viewW * 0.44;
        if (inLight !== lit[k]) { lit[k] = inLight; item.classList.toggle('hs-lit', inLight); }
      });
      progressRef.current?.(p);
    };
    // Scroll events far from the strip do nothing; the observer below runs one last update as the
    // runway leaves, so it always rests at its true end state.
    const schedule = () => { if (!raf && near) raf = requestAnimationFrame(update); };
    // All layout reads live here, run on mount and whenever a size changes (the ResizeObserver
    // below watches the track, the frame and body, whose height changes when anything above moves).
    const measure = () => {
      frameW = frame.clientWidth;
      travel = Math.max(0, track.scrollWidth - frameW);
      viewH = window.innerHeight;
      held = travel ? hold * viewH : 0;
      run = held + travel / speed;
      runway.style.setProperty('--run', `${run}px`);
      // The frame's own height, for a frame shorter than the screen (experience.css centres it).
      runway.style.setProperty('--frame-h', `${frame.offsetHeight}px`);
      const box = runway.getBoundingClientRect();
      runwayTop = box.top + window.scrollY; runwayH = box.height;
      lefts = items.map(item => item.offsetLeft);
      widths = items.map(item => item.offsetWidth);
      frameX = frame.getBoundingClientRect().left;
      viewW = window.innerWidth;
      lastP = ''; // geometry changed: the next update must write even if p did not
      schedule();
    };
    const nearIO = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (!raf) raf = requestAnimationFrame(update);
    }, { rootMargin: '100% 0px' });

    // Tab moved focus onto something in a card: scroll the page so that card sits centred.
    const onFocus = (event: FocusEvent) => {
      const item = (event.target as HTMLElement).closest<HTMLElement>('[data-hs-item]');
      if (!item || !run) return;
      const want = item.offsetLeft - (frame.clientWidth - item.offsetWidth) / 2;
      const p = Math.min(1, Math.max(0, want / travel));
      const y = runway.getBoundingClientRect().top + window.scrollY + held + p * (run - held);
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else window.scrollTo({ top: y });
    };

    // ---- Auto-play and Esc (see the top of the file) ----
    let active = false;
    let phase: 'idle' | 'settle' | 'glide' | 'rest' = 'idle';
    let glide = 0; // the glide's requestAnimationFrame id
    let timer = 0; // the settle check or the rest on a card
    let stopped = false; // the visitor took over on this pass through the strip
    // Stops auto-play wherever it is (mid glide, resting or waiting) and returns it to idle.
    const halt = () => { cancelAnimationFrame(glide); clearTimeout(timer); glide = 0; timer = 0; phase = 'idle'; };
    // Puts the page at scroll position y with no easing (through Lenis when it is running).
    const setY = (y: number) => {
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else window.scrollTo(0, y);
    };
    // The next card to rest on: each item centred in the frame (as onFocus does), then the end.
    const nextStop = (from: number) => {
      const w = frame.clientWidth;
      const stops = items.map(item => held + Math.min(travel, Math.max(0, item.offsetLeft - (w - item.offsetWidth) / 2)) / speed);
      return [...stops, run].sort((a, b) => a - b).find(x => x > from + 4);
    };
    // One auto-play move: glide from where the page is to the next card's rest, wait there, then
    // call itself again. It stops by simply returning (at the end, or once the visitor took over).
    const step = () => {
      halt();
      if (!active || stopped || !run || !autoplayOn()) return;
      const top = runway.getBoundingClientRect().top + window.scrollY;
      const from = Math.min(run, Math.max(0, window.scrollY - top));
      // Still inside the hold, where nothing moves: skip to its end at once (the screen does not
      // change) and rest there, so the first card gets the same rest as the others.
      if (from < held - 4) {
        setY(top + held);
        phase = 'rest';
        timer = window.setTimeout(step, 1800 / speed);
        return;
      }
      const to = nextStop(from);
      if (to === undefined) return; // at the end: the page scrolls on normally from here
      const dist = to - from;
      const ms = Math.min(3200, Math.max(700, (dist / 240) * 1000)); // dist is runway px, so a faster strip glides quicker
      const t0 = performance.now();
      let last = window.scrollY;
      phase = 'glide';
      // The glide's frame loop (requestAnimationFrame pattern explained in card-swing.ts).
      // 0.5 - cos(pi * k) / 2 is an ease in and out: 0 at k = 0, 1 at k = 1, slow at both ends.
      const tick = (now: number) => {
        // Something else moved the page (a scrollbar drag, a jump): stop and leave it be.
        if (Math.abs(window.scrollY - last) > 3) { stopped = true; halt(); return; }
        const k = Math.min(1, (now - t0) / ms);
        setY(top + from + dist * (0.5 - Math.cos(Math.PI * k) / 2));
        last = window.scrollY;
        if (k < 1) glide = requestAnimationFrame(tick);
        else { glide = 0; phase = 'rest'; timer = window.setTimeout(step, 1800 / speed); }
      };
      glide = requestAnimationFrame(tick);
    };
    // Wait for the page to sit still (three checks 250ms apart) before the first glide, so a
    // visitor still scrolling in, or a jump passing through, is never grabbed.
    const settle = (y: number, still: number) => {
      phase = 'settle';
      timer = window.setTimeout(() => {
        const now = window.scrollY;
        if (Math.abs(now - y) >= 1) settle(now, 0);
        else if (still >= 2) step();
        else settle(now, still + 1);
      }, 250);
    };
    // Called by update() each frame with "is the strip pinned?". Acts only when that flips:
    // entering starts the wait for stillness, leaving clears `stopped` for the next visit.
    const setActive = (now: boolean) => {
      if (now === active) return;
      active = now;
      halt();
      if (!now) stopped = false;
      else if (autoplayOn()) settle(window.scrollY, 0);
    };
    // Input hands control back. While waiting to start, only a press or a key counts, since the
    // wheel that scrolled the strip in is still turning.
    const takeOver = (event: Event) => {
      if (phase === 'idle' || (phase === 'settle' && (event.type === 'wheel' || event.type === 'touchstart'))) return;
      stopped = true;
      halt();
    };
    // "Any key skips" and the arrow keys (see the top of the file). globalThis.KeyboardEvent is
    // the browser's own event type, as opposed to React's wrapper of the same name.
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || !active) return;
      // A held arrow keeps stepping; any other held key skips once.
      if (event.repeat && event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      if (event.key === 'Tab' || event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.documentElement.dataset.chat || document.querySelector('[aria-modal="true"], dialog[open], .site-header[data-menu-open]')) return;
      event.preventDefault();
      stopped = true;
      halt();
      // The sideways arrows walk the cards the way they point (DESIGN-RULES 2). Right on the last
      // card has nowhere left to walk, so it skips like any other key (the hint says so); left on
      // the first is simply nothing.
      if (event.key === 'ArrowLeft') { stepCard(-1); return; }
      if (event.key === 'ArrowRight' && stepCard(1)) return;
      scrollToY(runway.getBoundingClientRect().bottom + window.scrollY);
    };
    // ---- Sideways input: trackpad, drag, arrow keys (see the top of the file) ----
    // Where the page is headed: Lenis's target while it glides, else where it is.
    const pageY = () => getLenis()?.targetScroll ?? window.scrollY;
    // Moving on from inside the hold starts at its end, so the first sideways move shows.
    const pastHold = (y: number, forward: boolean) => (forward && y < runwayTop + held ? runwayTop + held : y);
    // A smooth move the way Lenis moves for a wheel tick (its own lerp), so a trackpad swipe feels
    // like a trackpad scroll; without Lenis the page just steps.
    const nudge = (y: number) => {
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { programmatic: false, lerp: lenis.options.lerp });
      else window.scrollTo(0, y);
    };
    // An eased scroll to y over `duration` seconds (quartic ease out), for card steps and throws.
    const glideTo = (y: number, duration = 0.7) => {
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(y, { duration, easing: (t: number) => 1 - (1 - t) ** 4 });
      else window.scrollTo(0, y);
    };
    // The card rests, in page px: each item centred in the frame (as onFocus does), then the end.
    const restYs = () => {
      const w = frame.clientWidth;
      const ys = items.map(item => runwayTop + held + Math.min(travel, Math.max(0, item.offsetLeft - (w - item.offsetWidth) / 2)) / speed);
      return [...new Set([...ys, runwayTop + run].map(Math.round))].sort((a, b) => a - b);
    };
    // Says whether it moved, so the arrow key can skip on from the last card. Onward from inside
    // the hold counts from its end (as the wheel does), or the first press would only scroll still
    // runway up to the first card's rest and nothing on screen would change.
    const stepCard = (dir: 1 | -1) => {
      if (!run) return false;
      const y = dir > 0 ? pastHold(pageY(), true) : pageY();
      const rests = restYs();
      const to = dir > 0 ? rests.find(r => r > y + 4) : [...rests].reverse().find(r => r < y - 4);
      if (to === undefined) return false;
      glideTo(to);
      return true;
    };
    stepRef.current = stepCard;

    // The trackpad's sideways swipe. Ignored unless it is more sideways than vertical.
    // deltaMode says what unit the wheel reports: 0 is pixels, 1 is lines (taken as 16px each),
    // 2 is pages (taken as one viewport height).
    const onWheel = (event: WheelEvent) => {
      if (!active || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewH : 1;
      const dx = event.deltaX * scale;
      event.preventDefault();
      // Lenis listens on window and reads this flag first: the sideways tick is ours alone.
      (event as WheelEvent & { lenisStopPropagation?: boolean }).lenisStopPropagation = true;
      stopped = true;
      halt();
      nudge(pastHold(pageY(), dx > 0) + dx / speed);
    };

    // The drag. Mouse and pen arm on press and take over past a few px sideways; touch only once
    // the finger has gone more sideways than down, so a vertical swipe stays the browser's.
    // card: the swinging card under a mouse or pen press, if any; tug: that press became a tug.
    let drag: { id: number; x0: number; y0: number; base: number; lo: number; on: boolean; touch: boolean; trail: { t: number; x: number }[]; card: HTMLElement | null; tug: boolean } | null = null;
    let justDragged = false;
    const NO_DRAG = 'button, input, textarea, select, label, [role="slider"], [data-hs-nodrag]';
    // Press: only remember where it started. Nothing moves until onDragMove decides what it is.
    const onDragDown = (event: PointerEvent) => {
      if (!active || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      if ((event.target as HTMLElement).closest(NO_DRAG)) return;
      const touch = event.pointerType === 'touch';
      const card = sway && !touch && swingCard ? (event.target as HTMLElement).closest<HTMLElement>(swingCard) : null;
      drag = { id: event.pointerId, x0: event.clientX, y0: event.clientY, base: window.scrollY, lo: 0, on: false, touch, trail: [], card, tug: false };
    };
    // Move: decide once whether this press is a tug on a card or a strip drag, then follow it.
    const onDragMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x0, dy = event.clientY - drag.y0;
      // A tug in progress: the card follows, until a big sideways pull hands it to the strip.
      if (drag.tug) {
        if (Math.abs(dx) < SWING_HANDOFF || Math.abs(dx) < Math.abs(dy) * 1.5) { sway?.pull(event.clientX, event.clientY); return; }
        drag.tug = false;
        sway?.release();
      }
      if (!drag.on && drag.card && sway && Math.hypot(dx, dy) >= 8 && Math.abs(dx) <= Math.abs(dy) * 1.5) {
        // Not mostly sideways: a tug. The strip stays where it is.
        if (!sway.grab(drag.card, drag.x0, drag.y0)) { drag.card = null; return; }
        drag.tug = true;
        stopped = true;
        halt();
        frame.dataset.dragging = '';
        window.getSelection()?.removeAllRanges();
        try { frame.setPointerCapture(drag.id); } catch { /* the pointer is already gone */ }
        sway.pull(event.clientX, event.clientY);
        return;
      }
      if (!drag.on) {
        if (Math.abs(dx) < 8 || (drag.touch && Math.abs(dx) < Math.abs(dy))) return;
        drag.on = true;
        stopped = true;
        halt();
        drag.base = pastHold(pageY(), dx < 0) + dx / speed; // so the strip does not jump by the 8px
        // The back end of the strip: the first card's rest, or where the page already was if that
        // is earlier in the hold (pulling back from there should not scroll on through still runway).
        drag.lo = Math.min(runwayTop + held, pageY());
        frame.dataset.dragging = '';
        window.getSelection()?.removeAllRanges();
        if (!drag.touch) try { frame.setPointerCapture(drag.id); } catch { /* the pointer is already gone */ }
      }
      const now = performance.now();
      drag.trail.push({ t: now, x: event.clientX });
      while (drag.trail.length > 2 && now - drag.trail[0].t > 100) drag.trail.shift();
      // Pull left and the strip goes left, which is onward: one px of finger is one px of strip.
      // Held to the strip's own ends: a sideways drag past them used to scroll the page up or down
      // out of the section, since the runway is page scroll.
      setY(Math.min(runwayTop + run, Math.max(drag.lo, drag.base - dx / speed)));
    };
    // Release (or cancel): let a tugged card go, or throw the strip and settle on a card.
    const onDragEnd = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const was = drag;
      drag = null;
      if (was.tug) {
        // A tug ends where it is: the card swings home, the strip never moved, and the link the
        // press started on does not open.
        sway?.release();
        delete frame.dataset.dragging;
        justDragged = true;
        setTimeout(() => { justDragged = false; }, 0);
        return;
      }
      if (!was.on) return;
      delete frame.dataset.dragging;
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0); // the click, if any, fires before this
      // The throw: the last 100ms of movement carried on for about a third of a second, then the
      // nearest card rest to where it would land, held inside the strip so a throw always settles
      // on a card and never carries the page out of the section.
      const [a, b] = [was.trail[0], was.trail[was.trail.length - 1]];
      const v = a && b && b.t > a.t && event.type === 'pointerup' ? (b.x - a.x) / (b.t - a.t) : 0; // px per ms
      // Gentler since 2026-12-02 (Andrew: "a little too much motion ... make it a little more subtle"):
      // the throw carries 220ms of speed, at most 600px (it was 320ms and 900px).
      const land = window.scrollY - Math.max(-600, Math.min(600, v * 220)) / speed;
      const rests = restYs();
      const to = land < rests[0]
        ? Math.max(was.lo, Math.min(rests[0], window.scrollY)) // thrown back off the first card: stay put
        : rests.reduce((best, r) => (Math.abs(r - land) < Math.abs(best - land) ? r : best), rests[0]);
      // A finger's touchend reaches Lenis after this pointerup and stops any glide it is running
      // (it hands touch to native scroll), so a touch release glides a moment later.
      // The settle glides a little longer (1.1s, was 0.9s), so it eases in rather than snaps.
      if (was.touch) setTimeout(() => glideTo(to, 1.1), 40);
      else glideTo(to, 1.1);
    };
    // A drag that moved never follows the link (or presses the logo) it started on.
    const onClickCapture = (event: MouseEvent) => {
      if (!justDragged) return;
      event.preventDefault();
      event.stopPropagation();
      justDragged = false;
    };
    // Images and links would otherwise start the browser's own drag-and-drop ghost.
    const onDragStart = (event: DragEvent) => { if (active) event.preventDefault(); };
    // The button flipped the shared setting: on starts from here at once, off stops.
    const onSetting = () => {
      if (!autoplayOn()) { halt(); return; }
      stopped = false;
      if (active) step();
    };
    // `as const` keeps these as the four exact strings, not just string[], so addEventListener
    // knows which events they are (as const is explained in stickers/stickers.tsx).
    const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

    runway.setAttribute('data-pin', '');
    measure();
    // measure() writes --run, which changes the runway's height and so body's, which this observer
    // watches. Run inside the observer's callback, that is a resize the browser cannot deliver in the
    // same pass ("ResizeObserver loop completed with undelivered notifications"), which showed once
    // the UMD stop's width began to follow its card (2026-12-02: its logos load late). So it
    // measures on the next frame instead, once per frame however many sizes changed.
    let remeasure = 0;
    const ro = new ResizeObserver(() => { if (!remeasure) remeasure = requestAnimationFrame(() => { remeasure = 0; measure(); }); });
    ro.observe(track);
    ro.observe(frame);
    ro.observe(document.body);
    nearIO.observe(runway);
    window.addEventListener('scroll', schedule, { passive: true });
    track.addEventListener('focusin', onFocus);
    // Capture phase: these run before Lenis sees the same wheel, so the glide stops first.
    inputs.forEach(type => window.addEventListener(type, takeOver, { capture: true, passive: true }));
    window.addEventListener('keydown', onKey);
    // Not passive: a sideways tick is cancelled so it never reads as the browser's Back swipe.
    frame.addEventListener('wheel', onWheel, { passive: false });
    frame.addEventListener('pointerdown', onDragDown, { passive: true });
    frame.addEventListener('pointermove', onDragMove, { passive: true });
    frame.addEventListener('pointerup', onDragEnd, { passive: true });
    frame.addEventListener('pointercancel', onDragEnd, { passive: true });
    frame.addEventListener('click', onClickCapture, { capture: true });
    frame.addEventListener('dragstart', onDragStart);
    const unsubscribe = subscribeAutoplay(onSetting);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(remeasure);
      halt();
      inputs.forEach(type => window.removeEventListener(type, takeOver, { capture: true }));
      window.removeEventListener('keydown', onKey);
      frame.removeEventListener('wheel', onWheel);
      frame.removeEventListener('pointerdown', onDragDown);
      frame.removeEventListener('pointermove', onDragMove);
      frame.removeEventListener('pointerup', onDragEnd);
      frame.removeEventListener('pointercancel', onDragEnd);
      frame.removeEventListener('click', onClickCapture, { capture: true });
      frame.removeEventListener('dragstart', onDragStart);
      delete frame.dataset.dragging;
      sway?.destroy();
      stepRef.current = undefined;
      unsubscribe();
      ro.disconnect();
      nearIO.disconnect();
      window.removeEventListener('scroll', schedule);
      track.removeEventListener('focusin', onFocus);
      markActive(runway, false);
      runway.removeAttribute('data-pin');
      runway.style.removeProperty('--run');
      runway.style.removeProperty('--frame-h');
      runway.style.removeProperty('--p');
      track.style.transform = '';
      items.forEach(item => item.classList.remove('hs-in', 'hs-lit'));
    };
  }, [pinned, speed, hold, swing?.card, swing?.pivot]);

  // Where item `index` sits centred, as strip progress 0..1 (Off the clock's slider stepped by these).
  // Unused as of 2026-12-04: Experience, the one caller, does not take progressOf from the result.
  const progressOf = useCallback((index: number) => {
    const track = trackRef.current;
    const item = track?.querySelectorAll<HTMLElement>('[data-hs-item]')[index];
    const frame = track?.parentElement;
    if (!track || !item || !frame) return 0;
    const run = track.scrollWidth - frame.clientWidth;
    return run > 0 ? Math.min(1, Math.max(0, (item.offsetLeft - (frame.clientWidth - item.offsetWidth) / 2) / run)) : 0;
  }, []);

  // Scroll the page to strip progress p (0..1). `immediate` skips the smooth glide, for a drag
  // that must follow the pointer exactly; otherwise it glides for `duration` seconds.
  const scrollToProgress = useCallback((p: number, immediate = false, duration = 1.6) => {
    const runway = runwayRef.current;
    const track = trackRef.current;
    const frame = track?.parentElement;
    if (!runway || !track || !frame) return;
    const travel = Math.max(0, track.scrollWidth - frame.clientWidth);
    const held = travel ? hold * window.innerHeight : 0;
    const y = runway.getBoundingClientRect().top + window.scrollY + held + Math.min(1, Math.max(0, p)) * (travel / speed);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, immediate ? { immediate: true } : { duration });
    else window.scrollTo({ top: y });
  }, [speed, hold]);

  // Scroll to just past the section: the way out of a pinned strip.
  const scrollPast = useCallback(() => {
    const runway = runwayRef.current;
    if (runway) scrollToY(runway.getBoundingClientRect().bottom + window.scrollY);
  }, []);

  // One card on or back, gliding (the bar's slider keys use it; the arrows already do).
  const stepCard = useCallback((dir: 1 | -1) => stepRef.current?.(dir), []);

  // What the caller gets: two refs to attach, whether the strip pins, and four helpers. The
  // helpers are wrapped in useCallback so they stay the same functions from render to render.
  return { runwayRef, trackRef, pinned, progressOf, scrollToProgress, scrollPast, stepCard };
}
