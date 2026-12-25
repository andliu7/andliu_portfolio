'use client';
import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { PAGE_SECTIONS, RESUME, SECTIONS, type Ground, type SectionId } from '@/lib/site';
import { setLenis, getLenis } from './smooth';
import { getSection, registerResync, setSection } from '@/components/site/section-state';
import { jumpTo } from '@/components/site/jump';
import { EVENTS, KEY_SHEET, emit } from '@/components/site/handoffs';
import { OPEN_LETTER } from '@/components/site/open-letter';
import { useReducedMotion } from '@/components/site/use-reduced-motion';

// The page's motion director. It renders nothing; it only owns what every section shares:
//   1. Lenis smooth scroll, driven by GSAP's ticker so ScrollTrigger and Lenis stay in step
//   2. reveals, once, the first time a block scrolls into view (SITE-PLAN.md 2.2):
//        data-reveal="lines"  gsap SplitText splits it into lines that rise out of a mask
//        data-reveal="words"  the same, word by word
//        data-reveal          the block fades up 24px
//   3. section state: one trigger per `main section[id][data-ground]`, the only caller of
//      setSection() in components/site/section-state.ts (1.4)
//   4. in-page links: a target more than two viewports away goes through jumpTo, so a long trip
//      never mounts every heavy component on the way (1.6).
//   5. FlipHeading taps and Enter: data-flipped for 900ms, so touch and keyboard see the flip
//   6. data-away on off-screen sections, which pauses their CSS animations (pauseAway below)
//   7. the keyboard map: number keys, j and k, r, c, / and ? (keyMap below)
// Section motion lives in each section's own client enhancer, not here.
//
// Pattern: an "effect-only" component. useEffect runs in the browser after the page mounts, and
// the function it returns runs on unmount to undo everything. It lists `reduced` as a
// dependency, so flipping the menu's Motion switch tears everything down and builds it again
// the other way (no Lenis and no reveals under reduced motion: the page scrolls natively and
// every block is simply there).
//
// Used by: app/page.tsx, app/about/page.tsx and app/draft/page.tsx, each as <Motion /> at the top.
// Uses: gsap (ScrollTrigger, SplitText), Lenis, app/smooth.ts (where the Lenis instance is kept),
// components/site/section-state.ts, components/site/jump.ts, handoffs.ts and open-letter.tsx (the
// events the keys and the letter link fire) and useReducedMotion.
//
// Pattern: 'use client' on line 1 marks this file, and everything it imports, as code that also
// runs in the browser. Without it a component runs only on the server and cannot use useEffect,
// state or event listeners (the server side of this is explained in app/page.tsx).
// Pattern: every helper below (remeasure, syncLenis, reveals, ...) sets something up and returns
// a function that undoes it. Motion collects those in `cleanups` and its effect's own cleanup
// calls them all, so each helper keeps its setup and its teardown side by side.
// TypeScript, three things used all through this file:
//   querySelectorAll<HTMLElement>(...) and new Set<string>(...) are generics, as in Java: the
//     part in angle brackets says what type comes back or goes in.
//   `a?.b` is optional chaining (undefined, not an error, when a is null or undefined) and
//     `a ?? b` means "a, unless it is null or undefined, then b".
//   `x as Type` is a cast for the compiler only; nothing is converted or checked at run time.

const SECTION_LINE = 0.55; // a section is "current" while it crosses 55% of the viewport height
const KNOWN = new Set<string>(SECTIONS.map(s => s.id)); // the landing sections' ids (lib/site.ts)

// The component itself: one effect that starts everything and returns the teardown. A helper that
// does not apply (no Lenis or reveals under reduced motion) is swapped for `() => {}`, a function
// that does nothing, so the list keeps one shape.
export default function Motion() {
  const reduced = useReducedMotion();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const lenis = reduced ? null : new Lenis({ lerp: 0.1, anchors: false });
    const cleanups = [
      lenis ? syncLenis(lenis) : () => {},
      reduced ? () => {} : reveals(),
      sectionTriggers(),
      pauseAway(),
      linkDelegate(),
      flipTaps(),
      keyMap(),
      remeasure(),
    ];
    // Tells the BOOT failsafe (app/layout.tsx) that the director is running.
    document.documentElement.classList.add('motion-ready');
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    return () => cleanups.forEach(fn => fn());
  }, [reduced]);

  return null;
}

// Re-measures every trigger when the page's height changes after the first measure (Experience's
// runway is set after mount, lazy images and fonts land late). Without it the section lines stay
// where the shorter page put them, and the header label ran one section ahead from Contact down
// (found 2026-10-12). Debounced, and only on a real height change, so a refresh that moves
// nothing never triggers another.
function remeasure() {
  let last = document.body.scrollHeight;
  let timer = 0;
  const ro = new ResizeObserver(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const h = document.body.scrollHeight;
      if (Math.abs(h - last) < 2) return;
      last = h;
      ScrollTrigger.refresh();
    }, 200);
  });
  ro.observe(document.body);
  return () => { ro.disconnect(); window.clearTimeout(timer); };
}

// Lenis eases the real document scroll, so ScrollTrigger and native anchors keep working.
// ScrollTrigger is told about every Lenis frame, and both run off GSAP's one ticker.
function syncLenis(lenis: Lenis) {
  const off = lenis.on('scroll', ScrollTrigger.update);
  const raf = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  setLenis(lenis);
  return () => { off(); gsap.ticker.remove(raf); setLenis(null); lenis.destroy(); };
}

// Reveals. Plain [data-reveal] blocks (and SplitHeading's letters) get .is-in the first time
// they come into view; the CSS transition does the rest. data-reveal="lines" and "words" go
// through gsap SplitText: each line (or word) is wrapped in a mask and the inner part rises 100%
// out of it, staggered 80ms (lines) or 35ms (words), once, at "top 85%". autoSplit re-splits
// when the fonts finish loading or the width changes; onSplit returns the animation so SplitText
// can kill and rebuild it, and once an element has played a re-split just leaves it in place.
// The hidden start states are CSS that applies only under html.js with full motion, so with JS
// off or reduced motion nothing is ever hidden.
// Sections that mount later (NearViewport, lazy chunks) are picked up by a MutationObserver, so
// a reveal inside them can never stay hidden.
// Pattern: IntersectionObserver. You hand it elements with observe(el), and the browser calls the
// callback when one enters or leaves the viewport: no scroll listener and no per-frame work. The
// rootMargin here pulls the viewport's bottom edge up by 15%, so a block counts as "in" a little
// after it appears. A WeakSet is a set that does not keep its members alive, used here to
// remember which elements were already handled.
function reveals() {
  const seen = new WeakSet<HTMLElement>();
  const played = new WeakSet<HTMLElement>();
  const splits: SplitText[] = [];
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -15% 0px' });

  // Splits one element into lines or words and builds its rise animation (called by scan).
  const split = (el: HTMLElement) => {
    const byWords = el.dataset.reveal === 'words';
    splits.push(SplitText.create(el, {
      type: byWords ? 'words' : 'lines',
      mask: byWords ? 'words' : 'lines',
      aria: 'hidden', // not 'auto': aria-label on a <p> is an axe violation (calibrate F4)
      autoSplit: true,
      onSplit(self) {
        el.classList.add('is-split');
        if (played.has(el)) return;
        return gsap.from(byWords ? self.words : self.lines, {
          yPercent: 100,
          duration: 0.9,
          ease: 'expo.out',
          stagger: byWords ? 0.035 : 0.08,
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
          onComplete: () => { played.add(el); el.classList.add('is-in'); },
        });
      },
    }));
  };

  // Finds every [data-reveal] not handled yet and sends it to split() or to the observer. Runs
  // once now and again whenever the MutationObserver below sees new nodes.
  const scan = () => {
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach(el => {
      if (seen.has(el)) return;
      seen.add(el);
      if (el.dataset.reveal === 'lines' || el.dataset.reveal === 'words') split(el);
      else observer.observe(el);
    });
  };
  scan();

  // Batched to one scan per frame, however many nodes React adds at once.
  // Pattern: requestAnimationFrame(fn) runs fn once, just before the next repaint. `frame` holds
  // the pending request's id (0 when none), so a burst of mutations asks for only one.
  let frame = 0;
  const mutations = new MutationObserver(() => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; scan(); });
  });
  mutations.observe(document.body, { childList: true, subtree: true });

  return () => {
    cancelAnimationFrame(frame);
    mutations.disconnect();
    observer.disconnect();
    splits.forEach(s => s.revert());
    document.querySelectorAll('.is-split').forEach(el => el.classList.remove('is-split'));
  };
}

// One trigger per section: while a section crosses the 55% line its id and ground apply. Only
// the ten sections in SECTIONS count (About's blocks are not landing sections). The same check
// is registered as the resync jump.ts calls after a long jump lands.
function sectionTriggers() {
  const sections = Array.from(document.querySelectorAll<HTMLElement>('main section[id][data-ground]'))
    .filter(el => KNOWN.has(el.id));
  if (!sections.length) return () => {};
  const apply = (el: HTMLElement) => setSection(el.id as SectionId, el.dataset.ground as Ground);
  const triggers = sections.map(el => ScrollTrigger.create({
    trigger: el,
    start: `top ${SECTION_LINE * 100}%`,
    end: `bottom ${SECTION_LINE * 100}%`,
    onToggle: self => { if (self.isActive) apply(el); },
  }));
  // Works out the current section by measuring, without waiting for a trigger to toggle: the one
  // crossing the line, else the first section at the very top of the page, else the last.
  const resync = () => {
    const line = window.innerHeight * SECTION_LINE;
    const current = sections.find(el => {
      const box = el.getBoundingClientRect();
      return box.top <= line && box.bottom > line;
    }) ?? (window.scrollY <= 0 ? sections[0] : sections[sections.length - 1]);
    if (current) apply(current);
  };
  registerResync(resync);
  resync();
  return () => { triggers.forEach(t => t.kill()); registerResync(null); };
}

// Off-screen sections get data-away, and app/globals.css pauses the looping CSS animations inside
// them (animation-play-state), so stickers, eyes and marquees stop restyling every frame while
// nobody can see them. One shared IntersectionObserver watches all sections; a paused loop
// resumes from the same frame when its section scrolls back in, so nothing visibly changes.
// Only infinite loops are paused (marked data-loop as their section leaves): a one-shot entrance
// that would have finished unseen must not wait and then play in front of the visitor.
function pauseAway() {
  const markLoops = (section: Element) => {
    for (const anim of section.getAnimations({ subtree: true })) {
      if (anim instanceof CSSAnimation && anim.effect?.getTiming().iterations === Infinity) {
        (anim.effect as KeyframeEffect).target?.setAttribute('data-loop', '');
      }
    }
  };
  const onEntries = (entries: IntersectionObserverEntry[]) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) markLoops(entry.target);
      entry.target.toggleAttribute('data-away', !entry.isIntersecting);
    }
  };
  const io = new IntersectionObserver(onEntries);
  const sections = document.querySelectorAll<HTMLElement>('main section[id]');
  sections.forEach(el => io.observe(el));
  // The stack band (components/site/stack-band.tsx) sat between two sections on the home page,
  // not inside one, so it is watched on its own; its slide pauses like a section's loops.
  // Unused as of 2026-12-04: nothing renders a .stack-band as a direct child of <main> (the only
  // band left is inside About's contact section), so `band` is always null.
  const band = document.querySelector<HTMLElement>('main > .stack-band');
  if (band) io.observe(band);
  // The footer's laser seam (components/site/footer.tsx) is not a section but loops all the same
  // (a blurred glow that drifts and flickers), and it is on screen only at the very end of the
  // page. It is a 0px-tall line whose glow reaches about 20px either side, hence the margin.
  const seamIo = new IntersectionObserver(onEntries, { rootMargin: '24px 0px' });
  const seam = document.querySelector<HTMLElement>('main > .ft-seam');
  if (seam) seamIo.observe(seam);
  return () => {
    io.disconnect();
    seamIo.disconnect();
    sections.forEach(el => el.removeAttribute('data-away'));
    band?.removeAttribute('data-away');
    seam?.removeAttribute('data-away');
  };
}

// In-page anchors. Near targets scroll smoothly (Lenis, or native under reduced motion); a
// target more than two viewports away goes through jumpTo. #main (the skip link)
// is left to the browser, which also moves keyboard focus there. A link marked data-letter (the
// closing "Say hi", components/site/next-up.tsx) opens the letter instead, by the same event the
// header's Contact me pill fires; the header then glides the page to it (header.tsx).
// Pattern: event delegation. One click listener on the document handles every link, present or
// added later; closest('a[href]') walks up from whatever was clicked to the link around it. A
// click with a modifier key or a non-left button is left to the browser (new tab and so on).
function linkDelegate() {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target === '_blank') return;
    if (link.hasAttribute('data-letter')) { event.preventDefault(); window.dispatchEvent(new Event(OPEN_LETTER)); return; }
    const href = link.getAttribute('href') ?? '';
    const hash = href.startsWith('#') ? href : href.startsWith('/#') && location.pathname === '/' ? href.slice(1) : null;
    if (!hash || hash === '#' || hash === '#main') return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    event.preventDefault();
    const distance = Math.abs(target.getBoundingClientRect().top);
    // Every résumé button glides down to the résumé preview, slow then quick, so the sections on
    // the way flash past (Andrew 2026-10-07). An absolute target from the real scroll position.
    const lenis = getLenis();
    if (hash === '#resume' && lenis) {
      const y = window.scrollY + target.getBoundingClientRect().top;
      // 1.2s plus a second per 4000px of distance, capped at 3.2s; t cubed starts slow and ends fast.
      lenis.scrollTo(y, { duration: Math.min(3.2, 1.2 + distance / 4000), easing: t => t * t * t });
      history.pushState(null, '', hash);
      return;
    }
    if (distance > window.innerHeight * 2) jumpTo(target);
    else {
      const lenis = getLenis();
      if (lenis) lenis.scrollTo(target, { duration: 1.1 });
      else target.scrollIntoView({ behavior: 'auto' });
    }
    history.pushState(null, '', hash);
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}

// FlipHeading (components/site/flip-heading.tsx) flips on :hover and :focus-visible in CSS. A tap
// has no hover and a mouse click leaves no focus ring, so a touch tap or Enter on a heading sets
// data-flipped for 900ms. The link still does its job (it goes to its own section).
function flipTaps() {
  const timers = new Map<Element, number>();
  const flip = (el: Element) => {
    window.clearTimeout(timers.get(el));
    el.setAttribute('data-flipped', '');
    timers.set(el, window.setTimeout(() => { el.removeAttribute('data-flipped'); timers.delete(el); }, 900));
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') return;
    const head = (event.target as Element | null)?.closest('.flip-head');
    if (head) flip(head);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    const head = (event.target as Element | null)?.closest('.flip-head');
    if (head) flip(head);
  };
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('pointerdown', onPointer);
    document.removeEventListener('keydown', onKey);
    timers.forEach((timer, el) => { window.clearTimeout(timer); el.removeAttribute('data-flipped'); });
  };
}

// The keyboard map (Andrew 2026-12-05). One keydown listener on the document:
//   1 to 8   jump to that section of the home page (PAGE_SECTIONS, lib/site.ts)
//   j, k     the next and the previous section
//   r        the résumé PDF in a new tab, as the header's Résumé pill
//   c        the letter, by the event the header's Contact me pill fires
//   /        the chat, by the event the chat dock listens for
//   ?        show or hide the cheat sheet (components/site/key-sheet.tsx); Esc closes it, which
//            the browser does itself for a popover
// A key is left alone when Ctrl, Cmd or Alt is down, when it is held and repeating, when focus is
// in a field, an editable block or the signature pad, and while any dialog is open (the letter's
// popup, the résumé viewer, the island's question, the chat sheet on a phone, the menu). One
// exception: ? still works over the menu, because the menu's own line says to press it. The arrow
// keys are never taken; the timeline and the project fan use them.
// Keyboard jumps are instant (jumpTo's `instant`): someone stepping with j and k wants the next
// section now, not a show each time. Any key that does something also puts the sheet away.
// preventDefault marks the key as used, which is how the timeline's "any key skips" listener
// (use-horizontal-scroll.ts, on window, so it runs after this one) knows to leave it alone, and
// it stops Firefox opening its quick find on /.
function keyMap() {
  const ids: string[] = PAGE_SECTIONS.map(s => s.id);
  const onKey = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    const from = event.target instanceof Element ? event.target : null;
    if (from?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), .sig-board')) return;
    // The cheat sheet is a dialog too, but a popover, and its keys must keep working.
    const dialog = document.querySelector('dialog:modal, [role="dialog"]:not([popover]), [role="alertdialog"], [aria-modal="true"]');
    if (dialog && !(key === '?' && dialog.id === 'site-menu')) return;
    const sheet = document.getElementById(KEY_SHEET);

    let to = -1; // the section to jump to, as an index into ids
    if (key === '?') { event.preventDefault(); sheet?.togglePopover(); return; }
    else if (key.length === 1 && key >= '1' && key <= '9') to = Number(key) - 1;
    else if (key === 'j' || key === 'k') to = Math.max(0, ids.indexOf(getSection() ?? ids[0])) + (key === 'j' ? 1 : -1);
    else if (key === 'r') window.open(RESUME, '_blank', 'noopener');
    else if (key === 'c') window.dispatchEvent(new Event(OPEN_LETTER));
    else if (key === '/') emit(EVENTS.chatRequest);
    else return;

    const target = to < 0 ? null : document.getElementById(ids[to] ?? '');
    if (to >= 0 && !target) return; // 9, k on the first section, j on the last, or not the home page
    event.preventDefault();
    if (sheet?.matches(':popover-open')) sheet.hidePopover();
    if (target) jumpTo(target, { instant: true });
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
