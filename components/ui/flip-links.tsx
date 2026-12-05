// FlipLink, adapted from the saved flip-links component: the letters roll up and a second row
// rolls in from below, staggered 25ms per letter, on hover and on keyboard focus.
// Changes from the saved version (SITE-PLAN.md 2.2):
//   - the <a> carries aria-label, and both letter rows are aria-hidden, so a screen reader says
//     "GitHub" once instead of spelling it twice
//   - it also rolls on :focus-visible, not only :hover
//   - under html[data-motion="reduced"] nothing rolls
//   - external links open in a new tab with rel="noreferrer"
//   - styling is the .flip rules in app/globals.css (Stage tokens), not Tailwind demo classes
// A server component: pure markup, the motion is CSS transitions.

// Used by: app/sections/contact.tsx (the contact links) and components/site/menu.tsx (the menu's
// links). components/site/flip-heading.tsx borrows the same .flip CSS but does not import this.
// Not vendored from a package: "the saved flip-links component" is a snippet Andrew kept.
import type { CSSProperties } from 'react';

// TypeScript: `import type` (above) brings in a type only; it vanishes from the built JavaScript.
// A `type Props = {...}` is the shape of the component's arguments, like a Java record with named
// fields; `external?: boolean` is optional (may be left out).
type Props = {
  href: string;
  children: string;
  external?: boolean;
  className?: string;
  /** Overrides the accessible name; defaults to the visible text. */
  label?: string;
};
// Far in-page targets need no onClick: the director's link delegate (app/motion.tsx) routes them.

export function FlipLink({ href, children, external = false, className = '', label }: Props) {
  // `children` is the link's text. Array.from splits it into characters (and keeps an emoji whole,
  // which "".split('') would not).
  const letters = Array.from(children);
  // row(false) is the row you see at rest, row(true) the one that rolls in. A small helper defined
  // inside the component so it can read `letters` (a closure, like a nested def in Python).
  // Pattern: `style={{ '--i': i } as CSSProperties}` sets a CSS variable on each letter; the .flip
  // rules in app/globals.css multiply it by 25ms for the stagger. `as CSSProperties` tells
  // TypeScript to accept the unknown property name `--i`; it changes nothing at run time.
  // Pattern: React needs a `key` on each item made by .map() so it can tell them apart.
  const row = (hiddenRow: boolean) => (
    <span className={hiddenRow ? 'flip-row flip-row-b' : 'flip-row flip-row-a'} aria-hidden="true">
      {letters.map((letter, i) => (
        <span key={i} className="flip-ch" style={{ '--i': i } as CSSProperties}>{letter === ' ' ? ' ' : letter}</span>
      ))}
    </span>
  );
  return (
    <a
      href={href}
      className={`flip ${className}`}
      // `a ?? b` is "a, unless a is null or undefined, then b". The next line spreads either two
      // attributes or nothing onto the <a>: `{...obj}` in JSX means "each field of obj as an attribute".
      aria-label={label ?? children}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : null)}
    >
      {row(false)}
      {row(true)}
    </a>
  );
}

export default FlipLink;
