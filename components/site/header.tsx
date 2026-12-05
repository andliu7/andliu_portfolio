'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { usePathname } from 'next/navigation';
import { getLenis } from '@/app/smooth';
import { ArrowUpRight } from 'lucide-react';
import { A11Y, HERO, MICROCOPY, RESUME, SECTIONS } from '@/lib/site';
import { ChipMarquee } from './chip-marquee';
import { OPEN_LETTER } from './open-letter';
import { Mark } from './mark';
import { Menu } from './menu';
import { PillFaces } from './pill-faces';
import { getSection, subscribeSection } from './section-state';

// The fixed header (SITE-PLAN.md 6.1). Every control sits on an opaque surface with the ledge,
// so it is never text on text.
//   left    the AND/LIU mark (components/site/mark.tsx, his handle andliu), which flips and
//           dances on hover, focus and once on load, and goes home; beside it the degree chip, one line, which
//           turns into a slow marquee when the room before the centre is too short (720px and
//           up; a phone shows it in the hero instead)
//   centre  the current section's label in a pill (1200px and up), rolling when it changes; where
//           a section has no label, the centre berry instead, a link back to the top that grows
//           to "ANDLIU.DEV" on hover and keyboard focus
//   right   Résumé (the PDF, a new tab; 720px and up, the menu has it on phones), Contact me (every
//           width, and it stays when the rest slide away; it pops the letter up as a dialog and
//           glides the page to #contact behind it, see useContactLink below), Ask (an
//           empty slot that the chat dock fills with its launcher through a portal) and the menu
//           button (no "Visit Blueberry" pill, Andrew 2026-10-28: it did not need to be there)
// Scrolling down sends the pills up out of the way (so they never sit on the heading you are
// reading); scrolling up, or reaching the top, brings them back. See useHideOnScroll. While they
// are away the section label stays, compact, at the top centre. While a pinned horizontal strip
// runs (html[data-hscroll="on"], set by use-horizontal-scroll.ts) only Ask and the menu button
// stay. Both are CSS only (the header rules in app/globals.css).
// It only renders hrefs: far in-page targets are routed by the director's link delegate
// (app/motion.tsx), #island included (it once had its own delegate; no longer true as of
// 2026-12-04, the director routes every in-page link). On About the in-page targets do not
// exist, so the hrefs point at the home page instead.
//
// Used by: app/layout.tsx, once, so it is on every page.
// Uses: Mark, ChipMarquee, PillFaces and Menu (this folder), section-state.ts for the current
// section, getLenis (app/smooth.ts) and OPEN_LETTER (open-letter.tsx). Its CSS is in
// app/globals.css. In this file: Header, then its four custom hooks (useContactLink, useHello,
// useDocked, useHideOnScroll; custom hooks are explained in use-reduced-motion.ts), then
// SectionLabel, the centre pill.

// Section id to header label, built once from lib/site.ts (null where a section has no label).
const LABELS = new Map<string, string | null>(SECTIONS.map(s => [s.id, s.label]));

// The header. Its own state is only `open` (is the menu up); everything else comes from the hooks.
// The data-* attributes on <header> are how that state reaches the CSS: `x ? '' : undefined`
// writes the bare attribute when x is true and leaves it off when false.
export function Header() {
  const home = usePathname() === '/';
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // useCallback keeps one stable function across renders, so the menu's key listener effect
  // (which lists onClose as a dependency) does not re-subscribe every time the header renders.
  // Passed to <Menu onClose>. It uses resumeFrom and resumeRef, which are declared further down:
  // fine, because this body only runs later, on a close, when they exist.
  const close = useCallback((returnFocus: boolean) => {
    resumeFrom.current = resumeRef.current?.getBoundingClientRect() ?? null;
    setOpen(false);
    if (returnFocus) requestAnimationFrame(() => buttonRef.current?.focus());
  }, []);

  const { hidden, band } = useHideOnScroll();
  const { contactRef, toContact, here } = useContactLink(home);
  const docked = useDocked(home);
  const markRef = useRef<HTMLAnchorElement>(null);
  useHello(markRef);

  // While the menu is open the header keeps only Résumé, which slides over to sit beside the
  // close button (globals.css puts it there) and slides back on close. This is the FLIP trick:
  // measure where it was before the change (First), let React move it (Last), then animate the
  // difference back to zero (Invert, Play). useLayoutEffect runs after React has moved it but
  // before the browser paints, so the jump is never seen. A phone hides Résumé while the menu is
  // closed, so there it has no start point and just fades in. Reduced motion: placed, no slide.
  const resumeRef = useRef<HTMLAnchorElement>(null);
  const resumeFrom = useRef<DOMRect | null>(null);
  const openMenu = () => {
    resumeFrom.current = resumeRef.current?.getBoundingClientRect() ?? null;
    setOpen(true);
  };
  useLayoutEffect(() => {
    const el = resumeRef.current;
    const from = resumeFrom.current;
    resumeFrom.current = null;
    if (!el || !from || !el.animate || document.documentElement.getAttribute('data-motion') === 'reduced') return;
    const to = el.getBoundingClientRect();
    if (!to.width) return;
    const spring = getComputedStyle(el).getPropertyValue('--ease-elastic').trim() || 'ease-out';
    // el.animate is the browser's Web Animations API: keyframes in, an animation out, no CSS class.
    const frames = from.width
      ? [{ transform: `translateX(${from.left - to.left}px)` }, { transform: 'none' }]
      : [{ transform: 'translateX(-24px)', opacity: 0 }, { transform: 'none', opacity: 1 }];
    el.animate(frames, { duration: 750, easing: spring });
  }, [open]);

  return (
    // data-menu-open keeps Résumé above the open menu and hides the rest (plan 6.1).
    <header className="site-header" data-menu-open={open ? '' : undefined} data-hidden={hidden ? '' : undefined} data-band={band ? '' : undefined} data-dock={home ? '' : undefined} data-docked={docked ? '' : undefined}>
      {/* The left group is the header's first grid item: the host span (.wordmark-host in
          globals.css, which dances) around the mark, then the degree chip */}
      <div className="hdr-left">
        <span className="wordmark-host">
          <a ref={markRef} className="wordmark flip-head" href={home ? '#top' : '/'} aria-label={A11Y.home}>
            <Mark />
          </a>
        </span>
        {home && <span className="hdr-chip"><ChipMarquee text={HERO.chip} /></span>}
      </div>
      <SectionLabel home={home} />
      <div className="header-right">
        {/* Opens the résumé PDF in a new tab (2026-12-02, Andrew: "The header résumé can open the
            PDF"; it used to glide to the #resume preview, which is still there for anyone scrolling
            and still reached by the Contents and timeline buttons). The label says PDF and the arrow
            says it leaves the page, as the menu's own "Résumé (PDF)" does (DESIGN-RULES: say what a
            control does). With the menu open, the menu closes too, so the page is tidy on return. */}
        <a ref={resumeRef} className="pill pill-berry header-resume" href={RESUME} target="_blank" rel="noreferrer"
          onClick={() => { if (open) close(false); }}>
          <PillFaces>{MICROCOPY.resume} <ArrowUpRight size={16} aria-hidden="true" /></PillFaces>
        </a>
        {/* Contact me, top right (Andrew 2026-12-02: "we never added the contact me button top right
            of the sticky header"). It pops the letter up and glides the page to it behind the popup
            (useContactLink, below). While Contact is on screen it steps aside (data-here,
            globals.css), since the form is right there. */}
        <a ref={contactRef} className="pill pill-light header-contact" href={home ? '#contact' : '/#contact'} onClick={toContact}
          data-here={here ? '' : undefined} aria-hidden={here ? true : undefined} tabIndex={here ? -1 : undefined}>
          <PillFaces>{MICROCOPY.contactMe}</PillFaces>
        </a>
        {/* The chat launcher lands here (chat-dock.tsx, createPortal). display: contents, so the
            launcher is laid out as if it were a direct child of this row. */}
        <span id="hdr-ask" className="hdr-ask" />
        <button
          ref={buttonRef}
          type="button"
          className="menu-btn"
          aria-label={MICROCOPY.menu}
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={openMenu}
        >
          <span aria-hidden="true" /><span aria-hidden="true" />
        </button>
      </div>
      {open && <Menu onClose={close} home={home} />}
    </header>
  );
}

// Contact me. The letter pops up at once and the page glides down to Let's compare notes behind
// it (2026-12-02, Andrew: "Maybe the Contact me comes up as a popup and then in the background the
// page scrolls down to Let's compare notes"), so closing it leaves them at the same letter on the
// page, filled in (contact-form.tsx, useLetterPopup: it is one card, lifted into a modal). The
// pill and the chat both fire OPEN_LETTER; the form opens the popup and marks the event handled,
// and this glides, like Résumé's (app/motion.tsx): slow, then quick, so the sections on the way
// flash past. Under reduced motion, or before Lenis starts, it jumps instead. On About the popup
// opens and nothing scrolls (there is no #contact there); on a page with no letter at all it goes
// home to the form. Ctrl or Cmd-click still opens /#contact as a link. `here` is true while Contact
// is the current section (section-state.ts), so the pill can step aside.
function useContactLink(home: boolean) {
  const contactRef = useRef<HTMLAnchorElement>(null);
  const [here, setHere] = useState(false);
  useEffect(() => {
    if (!home) { setHere(false); return; }
    setHere(getSection() === 'contact');
    return subscribeSection(id => setHere(id === 'contact'));
  }, [home]);

  // Scrolls the page to #contact: eased by Lenis, or in one step under reduced motion or with no
  // Lenis. Called by the OPEN_LETTER listener in the effect below.
  const glide = useCallback(() => {
    const target = document.getElementById('contact');
    if (!target) return;
    const lenis = getLenis();
    // Land below the header (html's scroll-padding-top is its height), as every other jump does:
    // the section has almost no top padding of its own (contact.css), so its top at 0 hid the
    // eyebrow under the header.
    const room = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const y = window.scrollY + target.getBoundingClientRect().top - room;
    const distance = Math.abs(y - window.scrollY);
    if (document.documentElement.getAttribute('data-motion') === 'reduced') {
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else window.scrollTo({ top: y, behavior: 'instant' });
    } else if (lenis) lenis.scrollTo(y, { duration: Math.min(3.2, 1.2 + distance / 4000), easing: t => t * t * t });
    else window.scrollTo({ top: y, behavior: 'instant' });
    history.pushState(null, '', '#contact');
  }, []);

  // The pill's click handler: a plain left click fires OPEN_LETTER instead of following the link.
  const toContact = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.dispatchEvent(new Event(OPEN_LETTER));
  };

  useEffect(() => {
    const ask = (event: Event) => {
      // After every listener has run, so the form has had its chance to open the popup.
      queueMicrotask(() => {
        const opened = (event as Event & { handled?: boolean }).handled;
        if (home) glide();
        else if (!opened) window.location.assign('/#contact'); // no letter on this page
      });
    };
    window.addEventListener(OPEN_LETTER, ask);
    return () => window.removeEventListener(OPEN_LETTER, ask);
  }, [home, glide]);

  return { contactRef, toContact, here };
}

// The mark says hello once: when the loader lifts (html.is-loaded), it borrows the director's tap
// state, data-flipped, for 900ms, so the letters roll over and back and the card dances (CSS in
// globals.css). Skipped under reduced motion.
function useHello(ref: RefObject<HTMLAnchorElement | null>) {
  useEffect(() => {
    const d = document.documentElement;
    let timer = 0;
    const play = () => {
      const el = ref.current;
      if (!el || d.getAttribute('data-motion') === 'reduced') return;
      el.setAttribute('data-flipped', '');
      timer = window.setTimeout(() => el.removeAttribute('data-flipped'), 900);
    };
    const start = () => { timer = window.setTimeout(play, 350); };
    if (d.classList.contains('is-loaded')) { start(); return () => window.clearTimeout(timer); }
    // Not loaded yet: watch <html>'s class list until is-loaded lands, then play once.
    const mo = new MutationObserver(() => {
      if (!d.classList.contains('is-loaded')) return;
      mo.disconnect();
      start();
    });
    mo.observe(d, { attributes: true, attributeFilter: ['class'] });
    return () => { mo.disconnect(); window.clearTimeout(timer); };
  }, [ref]);
}

// docked: the hero's degree line (.hp-degree, app/sections/hero.tsx) has scrolled up under the
// header, so the header shows its own copy (Andrew 2026-10-21: it "goes to the top sticky header
// when I scroll past it"). An IntersectionObserver (the browser reports when the chip crosses the
// header's bottom edge) instead of a scroll listener, so nothing is measured while scrolling.
// Below the header's edge, or not reached yet, it is not docked.
function useDocked(home: boolean) {
  const [docked, setDocked] = useState(false);
  useEffect(() => {
    const chip = home ? document.querySelector('.hp-degree') : null;
    if (!chip) { setDocked(false); return; }
    // The header's height in px, read from the CSS variable --header-h (76 if it cannot be read).
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76;
    const io = new IntersectionObserver(([entry]) => {
      setDocked(!entry.isIntersecting && entry.boundingClientRect.top < top);
    }, { rootMargin: `-${top}px 0px 0px 0px` });
    io.observe(chip);
    return () => io.disconnect();
  }, [home]);
  return docked;
}

// hidden: the header should be out of the way, after scrolling down past the first 120px and
// until the reader scrolls up again. Small moves (under 8px) are ignored, so a trackpad's jitter
// does not flicker it. band: the page has scrolled at all, so the header needs its paper band.
// Read at most once a frame (the requestAnimationFrame guard), and setState is called only when
// a value actually flips, so scrolling does not ask React to re-render the header every frame.
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const [band, setBand] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    let isHidden = false, isBand = false;
    // isHidden and isBand mirror the two states as plain variables, so the scroll handler can
    // compare against them without waiting for a render.
    const hide = (next: boolean) => { if (next !== isHidden) { isHidden = next; setHidden(next); } };
    const check = () => {
      frame = 0;
      const y = window.scrollY;
      if ((y > 8) !== isBand) { isBand = y > 8; setBand(isBand); }
      if (y < 120) hide(false);
      else if (y - last > 8) hide(true);
      else if (last - y > 8) hide(false);
      else return; // too small to count; keep `last` where it was
      last = y;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll(); // a reload part-way down the page starts with the band
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);
  return { hidden, band };
}

// The centre pill. Not a link, not focusable, aria-hidden: the page's landmarks already say
// where you are. Where there is no label, the berry instead, which is a real link to the top. When the section changes, the old label rolls up and out while the new one
// rolls in (rolling-list's mechanic): both sit in one track that moves -50%.
// Pattern: `key` on the track. Changing a key makes React drop the old element and mount a new
// one, which restarts the CSS animation without any timer.
function SectionLabel({ home }: { home: boolean }) {
  const [labels, setLabels] = useState<{ now: string | null; was: string | null }>({ now: null, was: null });

  // Subscribe once on mount; the returned unsubscribe is the effect's cleanup.
  useEffect(() => {
    const read = (id: string | null) => (id ? LABELS.get(id) ?? null : null);
    setLabels({ now: read(getSection()), was: null });
    return subscribeSection(id => {
      const next = read(id);
      // Under reduced motion there is no roll (and so no animationend), so keep no old label.
      const still = document.documentElement.getAttribute('data-motion') === 'reduced';
      // The updater form reads the latest state, so a quick run of changes never uses a stale one.
      setLabels(prev => (prev.now === next ? prev : { now: next, was: still ? null : prev.now }));
    });
  }, []);

  const shown = labels.now ?? labels.was;
  const rolling = Boolean(labels.now && labels.was);
  // Once the roll has played, drop the old label, so the pill shrinks to the new label's width
  // and holds one word again.
  const settle = () => setLabels(prev => (prev.was === null ? prev : { now: prev.now, was: null }));
  // Where a section has no label (the hero, the manifesto) the centre holds Lando's centre mark
  // instead: Blueberry's berry, flat, the same one the loader drops, as a pill-shaped link to the
  // top whose "ANDLIU.DEV" slides out on hover and focus (the SocialButton pattern, globals.css
  // .hdr-berry). Berry and pill share one grid cell and cross-fade, so the header never jumps.
  // While a label shows, the berry is faded out, so it also leaves the tab order and the
  // accessibility tree (tabIndex -1, aria-hidden).
  const away = Boolean(labels.now);
  return (
    <span className="hdr-centre" data-empty={away ? undefined : ''}>
      <a className="hdr-berry" href={home ? '#top' : '/'} aria-label={A11Y.berryHome} tabIndex={away ? -1 : undefined} aria-hidden={away ? true : undefined}>
        <svg className="hdr-mark" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <circle cx="50" cy="54" r="40" fill="var(--berry)" />
          <circle cx="36" cy="40" r="9" fill="var(--berry-soft)" opacity=".55" />
          <path d="M50 20l6 -9 3 10 10 -2 -6 8 -13 1 -13 -1 -6 -8 10 2 3 -10z" fill="var(--ink)" />
        </svg>
        <span className="hdr-berry-text" aria-hidden="true">{MICROCOPY.domain}</span>
      </a>
      <span className="hdr-label" aria-hidden="true">
        {shown && (
          <span key={shown} className="hdr-label-track" data-roll={rolling ? '' : undefined} onAnimationEnd={settle}>
            {rolling && <span className="hdr-label-text">{labels.was}</span>}
            <span className="hdr-label-text">{shown}</span>
          </span>
        )}
      </span>
    </span>
  );
}

export default Header;
