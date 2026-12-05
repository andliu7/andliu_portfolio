import type { CSSProperties } from 'react';
import { parseTwoVoice } from './type';
import { FlipReveal } from '@/components/ui/text-block-animation';

// FlipHeading (SITE-PLAN.md 2.2, A3): every section's display header, and its two voices trade places when you touch it. Built from the mechanics of
// components/ui/flip-links.tsx (a second row rolls in per letter, staggered) and
// components/ui/rolling-list.tsx (each cell holds two copies and translates -50% to the second,
// with rolling-list's cubic-bezier(.76,0,.24,1) over 500ms).
//
// Each letter is its own cell, so the heading wraps like normal text and the rows can never
// drift apart: Fira Code is monospaced, so a letter's two faces are the same width.
//   Fira letters:     row 1 as set, row 2 the same glyph in --kw
//   Antic keyword:    one cell for the whole keyword; row 2 is the keyword in Fira 700 caps in --on
// Triggers (CSS in app/globals.css, .flip-head): :hover with a fine pointer, :focus-visible, and
// a tap or Enter, which the director (app/motion.tsx) turns into data-flipped for 900ms.
// Reduced motion: no roll; the colours swap instantly instead.
// Since 2026-10-25 only the AND/LIU mark rolls (it uses FlipStage). Section headings built here
// keep the second row in the markup but no longer roll: the reveal below is their one motion
// (Andrew: "either text reveal or flip on hover, not both ... remove the flip").
//
// A server component: plain markup, the motion is CSS. Screen readers read the sr-only text once;
// the letter stage is aria-hidden.
//
// Entrance (2026-10-12): FlipReveal (components/ui/text-block-animation.tsx), the client piece
// after the link, wipes a colour block across each visual line and fades the letter cells in
// under it. It adds no wrapper: one aria-hidden layer as the heading's last child. `reveal={false}`
// leaves it out; `revealColor` overrides the block's var(--reveal).
//
// Used by: FlipHeading in app/about/page.tsx and the contact, contents, experience, phones and
// projects sections (app/sections/); FlipStage also in mark.tsx (the AND/LIU mark).
// Uses: parseTwoVoice (type.tsx) to split "SELECTED *work.*" into its two voices.

type Level = 'h1' | 'h2' | 'h3';

/**
 * The aria-hidden two-row letter stage for a two-voice string ("SELECTED *work.*"). A "\n" in
 * the text starts a new line. Exported for the header wordmark, which flips the same way.
 * `i` counts the cells across the whole heading; each cell gets it as the CSS variable --i, which
 * the CSS uses to stagger the letters. (React's style type does not know custom properties, hence
 * the `as CSSProperties` cast.) Pattern: `.map()` turns an array into a list of elements, and each
 * needs a `key` so React can tell them apart.
 */
export function FlipStage({ text }: { text: string }) {
  let i = 0;
  return (
    <span className="fh-stage" aria-hidden="true">
      {text.split('\n').map((line, l) => (
        <span className="fh-line" key={l}>
          {parseTwoVoice(line).map((part, p) => {
            if (part.kw) {
              const cell = (
                <span className="fh-cell fh-kw" key={p} style={{ '--i': i } as CSSProperties}>
                  <span className="fh-roll">
                    <span className="fh-face fh-a"><span className="fh-kw-text">{part.text}</span></span>
                    <span className="fh-face fh-b">{part.text}</span>
                  </span>
                </span>
              );
              i += 1;
              return cell;
            }
            // Words stay unbroken (.fh-word is nowrap); the spaces between them are where lines wrap.
            return part.text.split(/(\s+)/).map((word, w) => {
              if (word === '') return null;
              if (/^\s+$/.test(word)) return ' ';
              return (
                <span className="fh-word" key={`${p}-${w}`}>
                  {Array.from(word).map((char, c) => {
                    const cell = (
                      <span className="fh-cell" key={c} style={{ '--i': i } as CSSProperties}>
                        <span className="fh-roll">
                          <span className="fh-face fh-a">{char}</span>
                          <span className="fh-face fh-b">{char}</span>
                        </span>
                      </span>
                    );
                    i += 1;
                    return cell;
                  })}
                </span>
              );
            });
          })}
        </span>
      ))}
    </span>
  );
}

/** The heading's plain sentence: keywords unstarred, line breaks as spaces.
 * Exported, but as of 2026-12-04 nothing outside this file imports it. */
export function plainText(text: string) {
  return text.split('\n').map(line => parseTwoVoice(line).map(part => part.text).join('')).join(' ').replace(/\s+/g, ' ').trim();
}

// The heading itself: an h1, h2 or h3 holding the plain text for screen readers, the letter stage
// and (unless reveal is false) the entrance layer. `longest` is the character count of its
// longest line, passed to CSS as --chars so .fit can size the type to the column.
// TypeScript: `as: Tag = 'h2'` takes the prop named `as`, calls it Tag inside the function and
// defaults it to 'h2'. A capitalised variable can be used as a JSX tag, so <Tag> is <h2> here.
export function FlipHeading({ id, text, as: Tag = 'h2', max, fit = true, className = '', reveal = true, revealColor }: {
  /** The heading's id (the section's aria-labelledby points at it). */
  id: string;
  /** Two-voice text from lib/site.ts, keywords in *asterisks*, "\n" for a line break. */
  text: string;
  as?: Level;
  /** Caps the .fit size in px. */
  max?: number;
  /** Size the longest line to the column (.fit). Off for small headings such as card titles. */
  fit?: boolean;
  className?: string;
  /** The block-wipe entrance. On for every section heading. */
  reveal?: boolean;
  /** The entrance block's colour, a site token. Defaults to the ground's --kw. */
  revealColor?: string;
}) {
  const plain = plainText(text);
  const longest = Math.max(1, ...text.split('\n').map(line => plainText(line).length));
  const style = fit ? { '--chars': longest, ...(max ? { '--max': `${max}px` } : null) } as CSSProperties : undefined;
  return (
    <Tag id={id} className={`flip-heading ${fit ? 'fit' : ''} ${className}`} style={style}>
      {/* Plain text, not a link (Andrew 2026-11-13: a heading that scrolls to its own section when
          clicked was a surprise; until then each was a link to #id). */}
      <span className="flip-head">
        <span className="sr-only">{plain}</span>
        <FlipStage text={text} />
      </span>
      {reveal && <FlipReveal blockColor={revealColor} />}
    </Tag>
  );
}

// Unused as of 2026-12-04: nothing imports the default export (every caller imports FlipHeading by name).
export default FlipHeading;
