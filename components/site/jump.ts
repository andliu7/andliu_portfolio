import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getLenis } from '@/app/smooth';
import { EVENTS, emit } from './handoffs';
import { resyncSection } from './section-state';

// Long jumps (SITE-PLAN.md 1.6). A smooth scroll across ten viewports would mount every heavy
// component on the way (WebGL contexts included) and flash every ground colour. Instead:
//   1. set html[data-jumping], which holds section-state's writes and NearViewport's mounts
//   2. scroll there in one frame, then tell ScrollTrigger
//   3. two frames later drop data-jumping, resync the section and ground, and let NearViewport
//      re-check what is on screen now
// What the visitor sees around step 2 is one of three things:
//   slide   where the browser has same-document view transitions (document.startViewTransition):
//           the old view slides out and the new one slides in, the way the page travelled, in
//           about 300ms, with the header holding still (Andrew 2026-12-05: the sheet's wait was
//           too long). CSS: "The long jump" in app/globals.css. Firefox has view transitions but
//           not their "types", so the direction is a class on <html> (jump-vt-down or jump-vt-up)
//           for the length of the transition, the way the chat dock marks its own (chat.css).
//   sheet   without that API: an ink sheet wipes up over the page from below (WIPE_MS), the page
//           moves under it, and it carries on up and out the top (Andrew 2026-11-19).
//   none    reduced motion, or `instant` (the keyboard map): the page simply changes.
// Every in-page link to a target more than two viewports away comes through here.
//
// Used by: jumpTo by app/motion.tsx (the link delegate and the key map) and
// components/chat/chat-panel.tsx (links in chat answers); preserveAnchor by
// components/chat/chat-dock.tsx.
// Uses: getLenis (app/smooth.ts), emit (handoffs.ts), resyncSection (section-state.ts). The
// slide is the jump-vt rules and the sheet is .jump-veil, both in app/globals.css. No React:
// plain functions and module state.

const WIPE_MS = 360; // how long the sheet takes to cover the page
const WIPE_EASE = 'cubic-bezier(.76,0,.24,1)';
let veil: HTMLDivElement | null = null; // the sheet, made on the first jump and kept
let busy = false; // a jump is in flight; a second jumpTo is ignored until it lands

// The ink sheet element, created and added to <body> the first time (or again if it was removed).
function getVeil() {
  if (veil && veil.isConnected) return veil;
  veil = document.createElement('div');
  veil.className = 'jump-veil';
  veil.setAttribute('aria-hidden', 'true');
  document.body.appendChild(veil);
  return veil;
}

// Turns jumpTo's target into something to scroll to: numbers and elements pass through, and a
// string such as "#work" or "/#work" is looked up by id (null if no such element).
// TypeScript: `typeof` and `instanceof` checks narrow a union type, so after the first line the
// compiler knows `target` can only be a string.
function resolve(target: string | HTMLElement | number): HTMLElement | number | null {
  if (typeof target === 'number' || target instanceof HTMLElement) return target;
  const id = target.replace(/^\/?#/, '');
  return document.getElementById(id);
}

/**
 * Jump to an element, a selector like "#work", or a document y in px (the island piece used a y
 * to land part-way through its sticky track). `offset` is added to the element's top. `instant`
 * skips the show (no slide, no sheet) and only moves the page: the keyboard map uses it.
 * Unused as of 2026-12-04: no caller passes a number or an offset; the callers (app/motion.tsx
 * and components/chat/chat-panel.tsx) pass an element or an href string.
 */
export function jumpTo(target: string | HTMLElement | number, opts: { offset?: number; instant?: boolean } = {}) {
  const dest = resolve(target);
  if (dest === null || busy) return;
  busy = true;
  const root = document.documentElement;
  const plain = opts.instant || root.getAttribute('data-motion') === 'reduced';
  root.setAttribute('data-jumping', '');

  // Step 2: the instant scroll, then tell ScrollTrigger.
  const scroll = () => {
    const offset = opts.offset ?? 0;
    const lenis = getLenis();
    if (lenis) {
      lenis.scrollTo(dest, { immediate: true, force: true, offset });
    } else {
      // Lenis lands an element below html's scroll-padding-top (the header) and its own
      // scroll-margin-top; without Lenis (reduced motion) land in the same place (2026-12-02: it
      // put Contact's eyebrow under the header).
      const room = typeof dest === 'number' ? 0
        : (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(dest).scrollMarginTop) || 0);
      const y = typeof dest === 'number' ? dest : dest.getBoundingClientRect().top + window.scrollY + offset - room;
      // TypeScript: `as ScrollBehavior` is a cast. It tells the compiler to accept 'instant' as
      // that type; nothing changes at run time.
      window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    }
    ScrollTrigger.update();
  };
  // Step 3: the tidy-up, two painted frames after the scroll (a requestAnimationFrame inside
  // another), then `after` if one was given.
  const settle = (after?: () => void) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.removeAttribute('data-jumping');
      resyncSection();
      emit(EVENTS.jumpEnd);
      after?.();
    }));
  };

  // Reduced motion, or a keyboard jump: no show at all.
  if (plain) {
    scroll();
    settle(() => { busy = false; });
    return;
  }

  // The slide. The browser photographs the page, runs `scroll`, and then animates from the
  // photograph to the live page with the ::view-transition rules in app/globals.css. The class
  // says which way to slide, and comes off again whether the transition ran, was skipped (the tab
  // was hidden, or the chat started a transition of its own) or `scroll` threw: `finished` settles
  // in every one of those cases, and `ready`, which rejects on a skip, is caught so it is never
  // an unhandled error. The tidy-up waits for `updateCallbackDone`, which is "scroll has run".
  if (typeof document.startViewTransition === 'function') {
    const down = typeof dest === 'number' ? dest > window.scrollY : dest.getBoundingClientRect().top > 0;
    const way = down ? 'jump-vt-down' : 'jump-vt-up';
    root.classList.add('jump-vt', way);
    const transition = document.startViewTransition(scroll);
    const done = () => { root.classList.remove('jump-vt', way); busy = false; };
    transition.ready.catch(() => { /* skipped: the page has still moved */ });
    transition.updateCallbackDone.then(() => settle(), () => settle());
    transition.finished.then(done, done);
    return;
  }

  // No view transitions in this browser: the ink sheet. Start it below the screen with no
  // transition, slide it up to cover the page, scroll under it, then carry it on out the top.
  const cover = getVeil();
  cover.style.transition = 'none';
  cover.style.translate = '0 100%';
  void cover.offsetHeight; // apply the start before the transition is set
  cover.style.transition = `translate ${WIPE_MS}ms ${WIPE_EASE}`;
  cover.style.translate = '0 0';
  window.setTimeout(() => {
    scroll();
    settle(() => { cover.style.translate = '0 -100%'; busy = false; });
  }, WIPE_MS);
}

/**
 * Runs `change` (for example docking the chat panel, which narrows <main>) and then scrolls so
 * the block that was at the viewport centre is back at the same height on screen.
 */
export function preserveAnchor(change: () => void) {
  const probe = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
  const sectionEl = probe?.closest<HTMLElement>('section[id]') ?? null;
  // The nearest child of the section that contains the probe: a block, not a span of text.
  let anchor: HTMLElement | null = probe instanceof HTMLElement ? probe : null;
  while (anchor && sectionEl && anchor.parentElement && anchor.parentElement !== sectionEl) anchor = anchor.parentElement;
  const el = anchor ?? sectionEl;
  const before = el?.getBoundingClientRect().top ?? 0;
  change();
  ScrollTrigger.refresh();
  if (!el) return;
  const delta = el.getBoundingClientRect().top - before;
  if (Math.abs(delta) < 1) return;
  const y = window.scrollY + delta;
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
}
