import { Children, type CSSProperties, type HTMLAttributes } from 'react';

// Ported from Blueberry: grignard-app-source/src/components/ui/marquee.tsx plus its CSS
// (index.css 1584 to 1610), now the .mq-* rules in app/globals.css.
//
// The children render twice back to back and each copy translates a full 100% of itself, so
// at the end of a pass the second copy sits where the first began and the seam never shows.
// The keyframes live in globals.css, not an injected <style>, so two marquees with different
// speeds never retime each other; speed and direction arrive as --mq-duration and
// [data-direction]. Pause on hover is CSS (no React state, no re-render per hover).
//
// The whole strip is decoration: the caller passes `label`, the list as plain text, which is
// what assistive tech reads. Under reduced motion the duplicate hides and the strip becomes an
// ordinary scroller.
//
// Used by: app/sections/hero.tsx. No 'use client': it has no state or effects, so it renders on
// the server (see app/page.tsx). Not to be confused with chip-marquee.tsx, the one-line pill.

type Direction = 'left' | 'right';

// TypeScript: `A & { ... }` is an intersection type: every prop a <div> accepts
// (HTMLAttributes<HTMLDivElement>) plus the ones listed here.
type Props = HTMLAttributes<HTMLDivElement> & {
  /** Seconds for one full pass. Lower is faster. */
  duration?: number;
  pauseOnHover?: boolean;
  direction?: Direction;
  /** Fades both ends so items enter and leave instead of popping. */
  fade?: boolean;
  /** The strip's content as one sentence, for screen readers. */
  label: string;
};

// Pattern: rest and spread props. The named props are pulled out with their defaults; `...props`
// collects whatever else the caller passed (id, data-*, aria-*) and `{...props}` hands it all to
// the outer div. Children.toArray flattens `children` into a plain array so it can be mapped
// twice: once for the original track and once for the clone.
export function Marquee({ children, className = '', duration = 30, pauseOnHover = true, direction = 'left', fade = true, label, style, ...props }: Props) {
  const items = Children.toArray(children);
  return (
    <div className={`mq-wrap ${className}`} {...props}>
      <p className="sr-only">{label}</p>
      <div
        className={fade ? 'mq mq-fade' : 'mq'}
        aria-hidden="true"
        data-direction={direction}
        data-pause-on-hover={pauseOnHover ? '' : undefined}
        style={{ ...style, '--mq-duration': `${duration}s` } as CSSProperties}
      >
        {[false, true].map(isClone => (
          <div key={isClone ? 'clone' : 'original'} className="mq-track" data-clone={isClone ? '' : undefined}>
            {items.map((item, i) => <div className="mq-item" key={i}>{item}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

export default Marquee;
