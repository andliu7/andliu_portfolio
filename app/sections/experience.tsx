'use client';
import { useCallback, useEffect, useRef, type CSSProperties } from 'react';
import { ArrowDown } from 'lucide-react';
import { EXPERIENCE_HEAD, JOBS, JOB_LOGOS, MICROCOPY, STRIP, sectionAttrs } from '@/lib/site';
import { FlipHeading } from '@/components/site/flip-heading';
import { TextBlockAnimation } from '@/components/ui/text-block-animation';
import { PillFaces } from '@/components/site/pill-faces';
import { useHorizontalScroll } from '@/components/site/use-horizontal-scroll';
import { EscHint, autoplayOn, setAutoplay } from '@/components/site/strip-autoplay';
import { StripScrub } from '@/components/site/strip-scrub';
import './experience.css';
import { BlobPerson, type PersonTone } from '@/components/site/closing/stickers';
import { UmdStop } from './experience.umd';

// Experience, the timeline. Rebuilt 2026-11-03 for "one day, scrolled": this section sits at dusk
// and reads as a timeline, not a deck (Andrew: "I want it to seem more of a timeline, whereas the
// projects are still ongoing and don't necessarily have a timeline").
//
// One ink line runs through the whole strip. Each stop on it has a pin and its dates above the
// line, and the role hangs from the pin on a short string as an .ink-card (globals.css, the same
// object as the project fan cards): a flat fill from JOBS[].dot, a slight tilt that alternates, the
// ink lip. A year chip sits on the line where the year turns, derived from JOBS[].sort (yyyymm), so
// no year is typed twice. The island's people stand on the line over their stop. The line ends at
// a last pin, Today, with the résumé pill hanging from it.
//
// The section pins and vertical scroll slides the strip left (components/site/use-horizontal-scroll.ts
// explains the sticky runway); it holds on the first stop for a stretch before sliding. The foot
// of the pinned frame is the progress bar and Skip section; any key skips too (the hook). Under
// reduced motion nothing pins and the same markup is a vertical timeline, the line down the left.
//
// Sideways works too (Andrew 2026-12-02, after a friend swiped right on a laptop and nothing
// moved): a two-finger sideways trackpad scroll, dragging the cards with a mouse or a finger, and
// the arrow keys all move the strip (the hook), and the progress bar is a scrubber you can grab
// (components/site/strip-scrub.tsx).
//
// The clothesline (Andrew 2026-12-02: "The clothesline would come back with a caveat: now it's a
// solid horizontal line, still the same style. The scrolling still works, but I can also click
// and drag each card"). While pinned the line is a straight ink-outlined cord and each stop's pin
// is drawn as a clothes peg (the retired polaroid line's peg) with the card clipped right under
// it, no string. Each card swings from its peg: tug it with a mouse and it turns with the pointer
// and springs back, and the strip's own speed sways them all a little (use-horizontal-scroll.ts
// says how a tug and a strip drag share the pointer; card-swing.ts has the physics).
//
// Cut on 2026-11-03: the red auto-play button, and auto-play itself (it glided the strip on after
// 3/4 of a second of stillness, which is exactly what reading a card looks like, and Skip plus
// any key already get you past); the corner clock and briefcase stickers (hidden while pinned
// anyway); the scroll hint (the moving line says it); the date chip inside each card (the dates
// now live on the line, once).
//
// Used by: app/page.tsx. Uses: useHorizontalScroll (the pin, the slide, the swing), StripScrub and
// EscHint (the foot), UmdStop (experience.umd.tsx, the first stop), BlobPerson, and JOBS,
// JOB_LOGOS and STRIP from lib/site.ts.

// The island's round people standing on the line over each stop (Andrew 2026-10-17: "little
// characters from the island game"), the same BlobPerson the evening reel uses.
// TypeScript: `(typeof JOBS)[number]['id']` reads a type off the data: "the id of any one item of
// JOBS", so the union of the four job ids. A Record keyed by it must have exactly those keys,
// which means adding a job without a crowd is a compile error.
const CROWD: Record<(typeof JOBS)[number]['id'], { tone: PersonTone; tall?: boolean; extra?: 'book' }[]> = {
  blueberry: [{ tone: 'violet', tall: true }, { tone: 'sky' }, { tone: 'pink' }, { tone: 'teal', tall: true }],
  minnodi: [{ tone: 'teal', tall: true }],
  educationone: [{ tone: 'apricot', tall: true, extra: 'book' }, { tone: 'pink' }, { tone: 'leaf' }],
  kcm: [{ tone: 'gold', tall: true }, { tone: 'pink', extra: 'book' }, { tone: 'sky', extra: 'book' }, { tone: 'leaf', extra: 'book' }],
};

// Oldest first: the strip reads left to right through time.
const ROLES = [...JOBS].sort((a, b) => a.sort - b.sort);
const year = (sort: number) => Math.floor(sort / 100); // JOBS[].sort is yyyymm, so 202608 gives 2026
// The cards hang a little crooked, as stickers do. Since the clothesline (2026-12-02) every tilt
// leans the same way, right side down (UMD, the first stop, is 0.8deg): each card hangs from one
// peg near its left end with its top just under the line, and a card leaning the other way would
// push its right corner up through the line.
const TILTS = ['1.2deg', '0.5deg', '1.4deg', '0.8deg'];
// The swinging cards (use-horizontal-scroll.ts, card-swing.ts): the card, and the peg it turns about.
const SWING = { card: '.xp-card', pivot: '.xp-pin' };

// Pattern: the hook gives back two refs, and this component attaches them (ref={runwayRef} on the
// section, ref={trackRef} on the list). That is how the hook gets hold of the real DOM nodes it
// measures and moves. `pinned` comes from the hook: true with full motion (the strip pins and
// slides sideways) and false under reduced motion, when the foot (scrubber, Esc hint, Skip) is
// not rendered at all.
export default function Experience() {
  // hold: 0.8 of a screen of scroll on the first stop before the strip moves.
  // The bar's aria-valuenow follows the strip straight on the element, never through state.
  const barRef = useRef<HTMLSpanElement>(null);
  const onProgress = useCallback((p: number) => barRef.current?.setAttribute('aria-valuenow', String(Math.round(p * 100))), []);
  // swing: each card swings from its peg (the .xp-pin, drawn as a clothes peg while pinned).
  const { runwayRef, trackRef, pinned, scrollPast, scrollToProgress, stepCard } = useHorizontalScroll<HTMLOListElement>(onProgress, { hold: 0.8, swing: SWING });
  // Auto-play off (see the cut list above). The setting is shared and this is the only strip left.
  useEffect(() => { if (autoplayOn()) setAutoplay(false); }, []);

  return (
    <section {...sectionAttrs('experience')} ref={runwayRef} className="experience" aria-labelledby="experience-title">
      <div className="xp-frame">
        <div className="xp-head">
          <TextBlockAnimation as="span" className="eyebrow">{EXPERIENCE_HEAD.eyebrow}</TextBlockAnimation>
          <FlipHeading id="experience-title" text={EXPERIENCE_HEAD.headline} fit={false} className="display xp-title" />
        </div>
        <ol className="xp-track" ref={trackRef}>
          <UmdStop />
          {ROLES.map((job, i) => {
            // turn: this stop starts a new year (or is the first), so it carries the year chip.
            const turn = i === 0 || year(ROLES[i - 1].sort) !== year(job.sort);
            const logo = JOB_LOGOS[job.id];
            return (
              <li key={job.id} className="xp-item" data-hs-item="" style={{ '--hang': TILTS[i % TILTS.length] } as CSSProperties}>
                <div className="xp-stop" aria-hidden="true">
                  {turn && <span className="xp-year">{year(job.sort)}</span>}
                  <span className="xp-pin" data-fill={job.dot} />
                  <span className="xp-date">{job.when}</span>
                  <span className="xp-crowd">{CROWD[job.id].map((p, k) => <BlobPerson key={k} {...p} />)}</span>
                </div>
                <article className="xp-card ink-card" data-fill={job.dot} aria-labelledby={`xp-${job.id}`}>
                  {/* The employer's logo as a sticker on the card's top right (Andrew 2026-10-28), a link where JOB_LOGOS has one */}
                  {logo && (logo.href
                    ? <a className="xp-card-logo" href={logo.href} target="_blank" rel="noreferrer" aria-label={logo.label}><img src={logo.src} alt="" loading="lazy" decoding="async" /></a>
                    : <span className="xp-card-logo"><img src={logo.src} alt={logo.label} loading="lazy" decoding="async" /></span>)}
                  {/* The dates are on the line above (aria-hidden there); readers get them here */}
                  <span className="sr-only">{job.when}. </span>
                  <h3 className="xp-role" id={`xp-${job.id}`}>{job.role}</h3>
                  <p className="xp-org">{job.org}</p>
                  {/* only KCM has a gloss: what the name means, since the hero bar points here */}
                  {'gloss' in job && <p className="xp-gloss">{job.gloss}</p>}
                  <p className="xp-line">{job.line}</p>
                </article>
              </li>
            );
          })}
          {/* The line ends here, at today, and the next step hangs from it */}
          <li className="xp-item xp-end" data-hs-item="">
            <div className="xp-stop" aria-hidden="true">
              <span className="xp-pin xp-pin-now" />
              <span className="xp-date">{EXPERIENCE_HEAD.now}</span>
            </div>
            <a className="pill pill-berry xp-resume" href="#resume">
              <PillFaces>{MICROCOPY.resumeShort} <ArrowDown size={18} aria-hidden="true" /></PillFaces>
            </a>
          </li>
        </ol>
        {/* The foot of the pinned frame: how far you are, and the way out */}
        {pinned && (
          <div className="xp-progress">
            <StripScrub label={STRIP.scrub} barRef={barRef} className="xp-scrub" barClassName="xp-bar" fillClassName="xp-bar-fill" scrollToProgress={scrollToProgress} stepCard={stepCard} />
            <EscHint className="xp-esc" />
            <button type="button" className="pill pill-light xp-skip" onClick={scrollPast}>
              <PillFaces>{STRIP.skip} <ArrowDown size={16} aria-hidden="true" /></PillFaces>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
