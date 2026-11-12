'use client';
import { useEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RESUME_PREVIEW } from '@/lib/site';

// The résumé is built in front of the visitor (Andrew 2026-11-12, after the Overprint template he
// pasted: a crew of named cursors that assembles the page). Here the crew is his own résumé: one
// cursor per line of it. "Andrew" types the title and draws the sheet with a marquee, then each
// cursor carries its own slice of the page into place (Blueberry brings the Blueberry entry, UMD
// brings Education, and so on), two of them drop the buttons, and everyone leaves.
//
// It plays once, on time, when the section arrives (not scrubbed by the scroll: a Résumé link
// jumps straight here, and a scrubbed build would leave that visitor looking at a half-made page).
// Scrolling past it early finishes it; scrolling back above it resets it for the next visit.
//
// The finished page is what the server renders. This component only hides what it is about to
// build, so with no script, on a phone, or with reduced motion, the résumé is simply there
// (resume.css shows this layer only at 761px and up with motion on).
//
// The slices are the page image cut into bands by background-position, laid over the real image;
// the real image is swapped back in when the last band lands, so hover and click act on the card.

// Each band: top and bottom as a fraction of the page image (measured on the 800 by 1035 render),
// and which crew member (index into RESUME_PREVIEW.crew) carries it.
const BANDS = [
  [0, 92, 0], // the name and contact line
  [92, 240, 1], // Experience: Blueberry
  [240, 362, 2], // Minnodi LLC
  [362, 462, 3], // Education One
  [462, 632, 4], // Projects: Second Brain, the animation pipeline
  [632, 757, 0], // Skills
  [757, 850, 5], // Education: UMD
  [850, 1035, 6], // Leadership: KCM
].map(([a, b, who]) => [a / 1035, b / 1035, who] as [number, number, number]);

const COLOURS = ['#3b4f9e', '#5b6fd6', '#00968c', '#f2611a', '#7650f5', '#dc2e25', '#1f9a45'];
const SPEED = 1.6; // the timeline is written in "seconds" and played this much faster

type Hand = { el: HTMLElement; x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };

function build(page: HTMLElement) {
  const section = page.closest<HTMLElement>('.resume');
  const crew = page.querySelector<HTMLElement>('.rs-crew');
  const title = page.querySelector<HTMLElement>('.rs-title');
  const line = page.querySelector<HTMLElement>('.rs-line');
  const card = page.querySelector<HTMLElement>('.rs-card');
  const img = card?.querySelector<HTMLElement>('img');
  if (!section || !crew || !title || !line || !card || !img) return;
  const sheet = crew.querySelector<HTMLElement>('.rs-bands')!;
  const bands = [...sheet.children] as HTMLElement[];
  const frame = crew.querySelector<HTMLElement>('.rs-frm')!;
  const badge = frame.querySelector<HTMLElement>('b')!;
  const pills = [...page.querySelectorAll<HTMLElement>('.rs-actions > *')];

  const P = page.getBoundingClientRect();
  const box = (el: Element): Box => { const r = el.getBoundingClientRect(); return { x: r.left - P.left, y: r.top - P.top, w: r.width, h: r.height }; };
  const W = P.width, H = P.height;
  const T = box(title), C = box(card), I = box(img);

  const hands: Hand[] = ([...crew.querySelectorAll('.rs-hand')] as HTMLElement[]).map((el, i, all) => {
    const h = { el, x: i % 2 ? W + 70 : -70, y: H * (0.16 + (0.68 * i) / Math.max(1, all.length - 1)) };
    gsap.set(el, { x: h.x, y: h.y });
    return h;
  });
  const last = hands.map(() => 0); // when each hand's last job ends

  const tl = gsap.timeline({ paused: true, defaults: { overwrite: false } });
  const go = (i: number, p: { x: number; y: number }, at: number, d = 0.45, ease = 'power2.inOut') => {
    const h = hands[i];
    tl.to(h.el, { x: p.x, y: p.y, duration: d, ease }, at);
    h.x = p.x; h.y = p.y;
    last[i] = Math.max(last[i], at + d);
  };
  const tool = (i: number, t: string, at: number) => tl.set(hands[i].el, { attr: { 'data-tool': t } }, at);
  const click = (i: number, at: number) => tl.to(hands[i].el.firstElementChild, { scale: 0.8, duration: 0.07, yoyo: true, repeat: 1, ease: 'power1.out' }, at);

  gsap.set(crew, { opacity: 1 });

  // 1. Andrew types the title: it is uncovered in steps, the I-beam riding its leading edge.
  gsap.set(title, { clipPath: 'inset(-15% 100% -15% -5%)' });
  tool(0, 'text', 0.05);
  go(0, { x: T.x, y: T.y + T.h * 0.55 }, 0.05);
  click(0, 0.5);
  tl.to(title, { clipPath: 'inset(-15% -5% -15% -5%)', duration: 0.8, ease: 'steps(6)' }, 0.55);
  go(0, { x: T.x + T.w, y: T.y + T.h * 0.55 }, 0.55, 0.8, 'steps(6)');
  tl.set(title, { clipPath: 'none' }, 1.4);
  gsap.set(line, { opacity: 0, y: 14 });
  tl.to(line, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 1.35);

  // 2. Andrew draws the sheet with a marquee; the frame carries its size as it grows.
  gsap.set(img, { opacity: 0 });
  gsap.set(card, { clipPath: 'inset(0% 100% 100% 0%)' });
  tool(0, 'cross', 1.45);
  go(0, { x: C.x, y: C.y }, 1.45);
  click(0, 1.9);
  tl.set(frame, { x: C.x, y: C.y, opacity: 1 }, 1.92);
  const size = { w: 0, h: 0 };
  const paint = () => { frame.style.width = `${size.w}px`; frame.style.height = `${size.h}px`; badge.textContent = `${Math.round(size.w)} × ${Math.round(size.h)}`; };
  tl.to(size, { w: C.w, h: C.h, duration: 0.8, ease: 'power2.inOut', onUpdate: paint, onStart: paint }, 1.95);
  tl.to(card, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.8, ease: 'power2.inOut' }, 1.95);
  go(0, { x: C.x + C.w, y: C.y + C.h }, 1.95, 0.8);
  tl.set(card, { clipPath: 'none' }, 2.78); // the ledge shadow is outside the clip
  tl.set(frame, { opacity: 0 }, 2.95);

  // 3. Each cursor carries its own slice of the page in, alternating sides.
  Object.assign(sheet.style, { left: `${I.x}px`, top: `${I.y}px`, width: `${I.w}px`, height: `${I.h}px` });
  gsap.set(sheet, { visibility: 'visible' });
  let end = 3.1;
  bands.forEach((band, n) => {
    const [from, to, who] = BANDS[n];
    const b = { x: I.x, y: I.y + I.h * from, w: I.w, h: I.h * (to - from) };
    const dx = n % 2 ? Math.min(W * 0.42, 620) : -(I.x + I.w * 0.7);
    const dy = (n - 3.5) * 26;
    const at = 3.1 + n * 0.42;
    gsap.set(band, { x: dx, y: dy, rotation: n % 2 ? 5 : -6, opacity: 0 });
    const mid = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    tool(who, 'grab', Math.max(last[who], at - 0.4));
    go(who, { x: mid.x + dx, y: mid.y + dy }, Math.max(last[who], at - 0.4), 0.38);
    tl.to(band, { opacity: 1, duration: 0.12 }, at - 0.1);
    click(who, at);
    tl.to(band, { x: 0, y: 0, rotation: 0, duration: 0.7, ease: 'power3.inOut' }, at + 0.05);
    go(who, mid, at + 0.05, 0.7, 'power3.inOut');
    click(who, at + 0.75);
    end = at + 0.85;
  });
  // The real image takes over from the bands, so the card is one object again.
  tl.set(img, { opacity: 1 }, end);
  tl.set(sheet, { opacity: 0 }, end + 0.02);

  // 4. Two of the crew drop the buttons in from below.
  pills.forEach((pill, n) => {
    const who = 1 + n;
    const b = box(pill);
    const at = Math.max(last[who] + 0.5, 5.2 + n * 0.4);
    const dx = (n ? 1 : -1) * 50, dy = 170;
    gsap.set(pill, { x: dx, y: dy, rotation: n ? 6 : -5, opacity: 0 });
    const mid = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    tool(who, 'grab', at - 0.4);
    go(who, { x: mid.x + dx, y: mid.y + dy }, at - 0.4, 0.38);
    tl.to(pill, { opacity: 1, duration: 0.12 }, at - 0.1);
    tl.to(pill, { x: 0, y: 0, rotation: 0, duration: 0.6, ease: 'back.out(1.6)' }, at + 0.05);
    go(who, mid, at + 0.05, 0.6, 'power3.out');
    click(who, at + 0.65);
    end = Math.max(end, at + 0.75);
  });

  // 5. Everyone walks off the nearest side once their last job is done.
  hands.forEach((h, i) => {
    tool(i, 'arrow', last[i] + 0.05);
    go(i, { x: h.x < W / 2 ? -80 : W + 80, y: h.y }, last[i] + 0.15, 0.5, 'power2.in');
  });
  tl.set(crew, { opacity: 0 }, tl.duration());
  tl.timeScale(SPEED);

  ScrollTrigger.create({
    trigger: section,
    start: 'top 45%',
    end: 'bottom 60%',
    onEnter: () => tl.play(),
    onLeave: () => tl.progress(1), // scrolled on before it finished: finish it
    onEnterBack: () => tl.progress(1),
    onLeaveBack: () => tl.pause(0), // back above it: ready to build again
  });
}

export function ResumeBuild() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const crew = ref.current;
    const page = crew?.parentElement;
    if (!crew || !page) return;
    gsap.registerPlugin(ScrollTrigger);
    let ctx: gsap.Context | null = null;
    let timer = 0;
    const wide = window.matchMedia('(min-width:761px)');
    const make = () => {
      ctx?.revert();
      ctx = null;
      if (!wide.matches || document.documentElement.dataset.motion === 'reduced') return;
      ctx = gsap.context(() => build(page), page);
    };
    // Every target is measured, so build after the fonts land and again when the page's box changes.
    let w = page.offsetWidth, h = page.offsetHeight;
    const ro = new ResizeObserver(() => {
      if (Math.abs(page.offsetWidth - w) < 24 && Math.abs(page.offsetHeight - h) < 24) return;
      w = page.offsetWidth; h = page.offsetHeight;
      window.clearTimeout(timer);
      timer = window.setTimeout(make, 220);
    });
    let live = true;
    void document.fonts.ready.then(() => { if (live) { make(); ro.observe(page); } });
    return () => { live = false; ro.disconnect(); window.clearTimeout(timer); ctx?.revert(); };
  }, []);

  const src = RESUME_PREVIEW.image.small;
  return (
    <div className="rs-crew" ref={ref} aria-hidden="true">
      <div className="rs-bands">
        {BANDS.map(([from, to], i) => (
          <i key={i} style={{ top: `${from * 100}%`, height: `${(to - from) * 100}%`, backgroundImage: `url(${src})`, backgroundSize: `100% ${100 / (to - from)}%`, backgroundPosition: `0 ${(from / (1 - (to - from))) * 100}%` }} />
        ))}
      </div>
      <div className="rs-frm"><b /></div>
      {RESUME_PREVIEW.crew.map((name, i) => (
        <div key={name} className="rs-hand" data-tool="arrow" style={{ '--c': COLOURS[i % COLOURS.length] } as CSSProperties}>
          <div className="rs-hg">
            <svg className="rs-gl rs-gl-arrow" width="22" height="22" viewBox="0 0 22 22"><path d="M1.6 1.6v15.6l4.3-4.1 3.1 6.6 2.9-1.3-3-6.5h6.1z" fill="var(--c)" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg>
            <svg className="rs-gl rs-gl-text" width="14" height="24" viewBox="0 0 14 24"><path d="M2.5 2h3.5M8 2h3.5M7 2.5v19M2.5 22h3.5M8 22h3.5" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" /><path d="M2.5 2h3.5M8 2h3.5M7 2.5v19M2.5 22h3.5M8 22h3.5" fill="none" stroke="var(--c)" strokeWidth="1.8" strokeLinecap="round" /></svg>
            <svg className="rs-gl rs-gl-cross" width="24" height="24" viewBox="0 0 24 24"><path d="M12 1v22M1 12h22" stroke="#fff" strokeWidth="4" /><path d="M12 1v22M1 12h22" stroke="var(--c)" strokeWidth="1.6" /></svg>
            <svg className="rs-gl rs-gl-grab" width="24" height="24" viewBox="0 0 24 24"><path d="M12 1.5l3.2 3.6h-2.1v5.8h5.8V8.8l3.6 3.2-3.6 3.2v-2.1h-5.8v5.8h2.1L12 22.5l-3.2-3.6h2.1v-5.8H5.1v2.1L1.5 12l3.6-3.2v2.1h5.8V5.1H8.8z" fill="var(--c)" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" /></svg>
            <span className="rs-tag">{name}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
