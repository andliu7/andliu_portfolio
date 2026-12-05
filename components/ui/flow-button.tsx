import { ArrowRight } from 'lucide-react';
import './flow-button.css';

// Andrew's FlowButton (pasted 2026-10-06), as a link and in the site's 3D look. On hover the right
// arrow slides out, a left arrow slides in, the label shifts right and an ink circle grows from the
// centre to fill the face, so the label turns light. It keeps the .pill-berry face, ink outline
// and solid ink lip that sinks on press (globals.css), at about twice the usual size.
//
// A server component: plain markup, the motion is CSS (flow-button.css), so no hover state or
// re-render. The arrows and the circle are decoration (aria-hidden); the link reads its label.

// Used by: app/sections/contents.tsx (the big call-to-action under "Where to?").
// Leans on: lucide-react for the arrow icon, the .pill rules in app/globals.css, flow-button.css.
// Pattern: importing a .css file from a component (line 2) tells the bundler "this component needs
// these styles"; the import has no value, it only makes sure the CSS ships with the page.
//
// A link starting with # is in-page; anything else opens in a new tab (the spread adds the two
// attributes only then). The props type is written inline after the colon instead of as a named
// `type Props`.
export function FlowButton({ href, text, className = '' }: { href: string; text: string; className?: string }) {
  return (
    <a className={`pill pill-berry flow-btn ${className}`} href={href} {...(href.startsWith('#') ? {} : { target: '_blank', rel: 'noreferrer' })}>
      <ArrowRight className="flow-arr flow-arr-in" aria-hidden="true" />
      <span className="flow-text">{text}</span>
      <span className="flow-circle" aria-hidden="true" />
      <ArrowRight className="flow-arr flow-arr-out" aria-hidden="true" />
    </a>
  );
}

export default FlowButton;
