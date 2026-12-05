import { BB_HEAD, STACK } from '@/lib/site';
import { InfiniteSlider } from '@/components/ui/infinite-slider';
import { StackChip } from '@/components/site/stack-logos';
import './stack-band.css';

// The stack band: STACK as logo chips sliding across one straight, full-bleed sky band with an
// ink rule top and bottom. On the home page it sat on the seam between Projects and Impact
// (app/page.tsx), straight through the screen (Andrew 2026-10-20: "the marquee should be straight
// through the screen between the projects and along the way"); before that it was a strip of
// tilted tape over the contact card's lower right corner. No longer true as of 2026-12-04: the
// home page does not render it (each project caption shows its own stack), and only About keeps
// it, under its contact card.
// A plain div, not a section: it is not one of SECTIONS, so the director's section triggers skip
// it. app/motion.tsx looks for it by class as a direct child of <main> to pause the slide off
// screen, but on About it sits inside the contact section, so that lookup finds nothing there.
// The slider slows on hover (durationOnHover) and stands still in wrapped rows under reduced
// motion (components/ui/infinite-slider.tsx); its list is named by BB_HEAD.stack for screen readers.
//
// Used by: app/sections/contact.tsx, which renders it only for its 'about' variant.
// Uses: STACK and BB_HEAD (lib/site.ts), InfiniteSlider, StackChip (stack-logos.tsx).

export function StackBand({ className = '' }: { className?: string }) {
  return (
    <div className={`stack-band ${className}`}>
      <InfiniteSlider label={BB_HEAD.stack} gap={16} duration={55} durationOnHover={140}>
        {STACK.map(item => <StackChip key={item} name={item} className="stack-band-item" />)}
      </InfiniteSlider>
    </div>
  );
}

export default StackBand;
