import { NEXT_UP, PAGE_SECTIONS, RESUME, type SectionId } from '@/lib/site';

// The "next up" pill (Andrew 2026-12-05): one small pill after a section, such as
// "3 of 8 · Next: Projects ↓", that links to the section below. After the last section it is three
// links instead: back to the top, the résumé PDF, and the letter.
//
// It takes no room. The wrapper is zero pixels tall and sits between two sections in app/page.tsx,
// and the pill hangs from it into the seam the next section already opens with (--seam in
// app/globals.css), so no section moves and the sky behind is untouched. After the last section
// it hangs upward instead, into the island's own foot. Its look is .next-up in app/globals.css.
//
// The count and the names come from PAGE_SECTIONS (lib/site.ts), the sections the page really
// renders, so the hidden Blueberry row is never counted. The hero has no pill: its own scroll
// arrow already does this job.
//
// No script here. In-page links are scrolled by the director's link delegate (app/motion.tsx),
// which also opens the letter for the link marked data-letter, the same way the header's Contact
// me pill does. With JavaScript off they are plain anchors and still work.
//
// Used by: app/page.tsx, once after each section except the hero.
// Uses: NEXT_UP, PAGE_SECTIONS and RESUME from lib/site.ts.
// Pattern: a server component (no 'use client'), so it is plain HTML in the built page.

export function NextUp({ after }: { after: SectionId }) {
  const at = PAGE_SECTIONS.findIndex(s => s.id === after);
  if (at < 0) return null;
  const next = PAGE_SECTIONS[at + 1];
  // data-ground gives the focus ring the right colour for the sky the pill sits on: the next
  // section's, or the last section's own for the closing links.
  if (!next) {
    return (
      <p className="next-up" data-end="" data-ground={PAGE_SECTIONS[at].ground}>
        <a href="#top">{NEXT_UP.top} <span aria-hidden="true">↑</span></a>
        <a href={RESUME} target="_blank" rel="noreferrer">{NEXT_UP.resume} <span aria-hidden="true">↗</span></a>
        <a href="#contact" data-letter="">{NEXT_UP.hi}</a>
      </p>
    );
  }
  return (
    <p className="next-up" data-after={after} data-ground={next.ground}>
      <a href={`#${next.id}`}>
        {NEXT_UP.line(at + 1, PAGE_SECTIONS.length, next.label ?? next.id)} <span aria-hidden="true">↓</span>
      </a>
    </p>
  );
}

export default NextUp;
