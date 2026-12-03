import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getLenis } from '@/app/smooth';
import { EVENTS, emit } from './handoffs';
import { resyncSection } from './section-state';

// Long jumps (SITE-PLAN.md 1.6). A smooth scroll across ten viewports would mount every heavy
// component on the way (WebGL contexts included) and flash every ground colour. Instead:
//   1. set html[data-jumping] and wipe an ink sheet up over the page from below (WIPE_MS)
//   2. scroll there in one frame, then tell ScrollTrigger
//   3. two frames later drop data-jumping, resync the section and ground, let NearViewport re-check
//      what is on screen now, and carry the sheet on up and out the top: in one way, out the
//      opposite (Andrew 2026-11-19; it used to fade in and out). Reduced motion: no sheet at all.
// Every in-page link to a target more than two viewports away comes through here.

const WIPE_MS = 360;
const WIPE_EASE = 'cubic-bezier(.76,0,.24,1)';
let veil: HTMLDivElement | null = null;
let busy = false;

function getVeil() {
  if (veil && veil.isConnected) return veil;
  veil = document.createElement('div');
  veil.className = 'jump-veil';
  veil.setAttribute('aria-hidden', 'true');
  document.body.appendChild(veil);
  return veil;
}

function resolve(target: string | HTMLElement | number): HTMLElement | number | null {
  if (typeof target === 'number' || target instanceof HTMLElement) return target;
  const id = target.replace(/^\/?#/, '');
  return document.getElementById(id);
}

/**
 * Jump to an element, a selector like "#work", or a document y in px (the island piece uses a y
 * to land part-way through its sticky track). `offset` is added to the element's top.
 */
export function jumpTo(target: string | HTMLElement | number, opts: { offset?: number } = {}) {
  const dest = resolve(target);
  if (dest === null || busy) return;
  busy = true;
  const root = document.documentElement;
  const reduced = root.getAttribute('data-motion') === 'reduced';
  const cover = getVeil();
  root.setAttribute('data-jumping', '');
  if (!reduced) {
    // Start below the screen with no transition, then slide up to cover it.
    cover.style.transition = 'none';
    cover.style.translate = '0 100%';
    void cover.offsetHeight; // apply the start before the transition is set
    cover.style.transition = `translate ${WIPE_MS}ms ${WIPE_EASE}`;
    cover.style.translate = '0 0';
  }

  const land = () => {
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
      window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    }
    ScrollTrigger.update();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.removeAttribute('data-jumping');
      resyncSection();
      emit(EVENTS.jumpEnd);
      if (!reduced) cover.style.translate = '0 -100%'; // on out the top
      busy = false;
    }));
  };

  if (reduced) land();
  else window.setTimeout(land, WIPE_MS);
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
