import type { ReactNode } from 'react';
import './terrapin.css';

// An original cartoon terrapin deadlifting a barbell, from the approved Umd design
// (fp/project/Umd.dc.html). It is not Testudo and carries no UMD registered mark. Its shirt has
// a cartoon slab-serif M in UMD red with a white then black outline (Andrew 2026-10-06: "make the
// umd on testudo the actual logo. maybe cartoonized"). The M is an original shape drawn here, not
// a trace of the university's block M: UMD's official marks are not used because the university
// does not permit altered versions of them. Changes from the canvas: the bar, plates and hands sit 24px lower so
// the bar reads at mid thigh, and the arms reach down to it.
//
// The idle animation is CSS only (terrapin.css): everything above the legs (.tp-lift) rises a
// few px and settles on the site's spring, once every 3.6s, like a slow rep. Reduced motion
// stops it. A plain server component: no state, no effects.
//
// Used by: sweaty-terrapin.tsx, which wraps it in a button. CSS: terrapin.css (prefix tp-).

// A chunky collegiate M, 60 wide and 44 tall: slab serifs at the top and foot of each leg, and a
// short V, so the open space between the legs survives the outlines.
export const SLAB_M = 'M0 0 H18 L30 15 L42 0 H60 V8 H55 V36 H60 V44 H40 V36 H44 V22 L30 32 L16 22 V36 H20 V44 H0 V36 H5 V8 H0 Z';

// `children` is drawn on top of the terrapin in its own coordinates (the sweat drops,
// sweaty-terrapin.tsx). Inside a button the button carries the name, so `label` may be omitted
// and the drawing is then hidden from screen readers.
// Pattern: `{...(cond ? a : b)}` on an element spreads one of two sets of attributes onto it:
// a role and a name when there is a label, aria-hidden when there is not.
export function Terrapin({ label, className, children }: { label?: string; className?: string; children?: ReactNode }) {
  return (
    <svg className={`tp ${className ?? ''}`} viewBox="0 0 440 440" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <ellipse cx="220" cy="410" rx="170" ry="14" fill="#000000" opacity=".2" />
      {/* legs and feet stay planted */}
      <path d="M160 300 q-6 60 -20 86 h40 q8 -40 16 -78 z" fill="#B8844A" stroke="#000000" strokeWidth="5" strokeLinejoin="round" />
      <path d="M280 300 q6 60 20 86 h-40 q-8 -40 -16 -78 z" fill="#B8844A" stroke="#000000" strokeWidth="5" strokeLinejoin="round" />
      <ellipse cx="160" cy="390" rx="28" ry="12" fill="#FFD200" stroke="#000000" strokeWidth="5" />
      <ellipse cx="282" cy="390" rx="28" ry="12" fill="#FFD200" stroke="#000000" strokeWidth="5" />
      <g className="tp-lift">
        {/* shell, belly and the red shirt */}
        <ellipse cx="220" cy="200" rx="118" ry="120" fill="#B31B2E" stroke="#000000" strokeWidth="6" />
        <path d="M220 104 l34 30 -14 42 h-40 l-14 -42 z M150 150 l36 -6 14 40 -26 32 -34 -14 z M290 150 l-36 -6 -14 40 26 32 34 -14 z M168 250 l32 -20 20 26 -14 38 -38 -4 z M272 250 l-32 -20 -20 26 14 38 38 -4 z" fill="#E21833" stroke="#000000" strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="220" cy="245" rx="76" ry="70" fill="#F4E3B5" stroke="#000000" strokeWidth="5" />
        <rect x="168" y="220" width="104" height="70" rx="16" fill="#E21833" stroke="#000000" strokeWidth="5" />
        {/* The slab M, painted three times on one path: a wide black stroke, a white stroke inside
            it, then the red fill, so it reads as red with a white rim and a black outer line. */}
        <g transform="translate(190 233)">
          <path d={SLAB_M} fill="none" stroke="#000000" strokeWidth="11" strokeLinejoin="round" />
          <path d={SLAB_M} fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinejoin="round" />
          <path d={SLAB_M} fill="#E21833" />
        </g>
        {/* head */}
        <circle cx="220" cy="92" r="58" fill="#B8844A" stroke="#000000" strokeWidth="6" />
        <circle cx="198" cy="84" r="9" fill="#000000" />
        <circle cx="242" cy="84" r="9" fill="#000000" />
        <circle cx="201" cy="81" r="3" fill="#FFFFFF" />
        {/* a stern brow over each eye, as Testudo has (Andrew 2026-10-28: base it on him a bit) */}
        <path d="M184 68 l24 7 M256 68 l-24 7" fill="none" stroke="#000000" strokeWidth="5" strokeLinecap="round" />
        <circle cx="245" cy="81" r="3" fill="#FFFFFF" />
        <path d="M200 110 q20 16 40 0" fill="none" stroke="#000000" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="184" cy="104" rx="8" ry="5" fill="#F4A7B9" />
        <ellipse cx="256" cy="104" rx="8" ry="5" fill="#F4A7B9" />
        {/* arms: a black stroke under a narrower tan one (#B8844A, the head's colour), shoulder to hand */}
        <path d="M128 176 q-22 50 -18 120" fill="none" stroke="#000000" strokeWidth="30" strokeLinecap="round" />
        <path d="M128 176 q-22 50 -18 120" fill="none" stroke="#B8844A" strokeWidth="20" strokeLinecap="round" />
        <path d="M312 176 q22 50 18 120" fill="none" stroke="#000000" strokeWidth="30" strokeLinecap="round" />
        <path d="M312 176 q22 50 18 120" fill="none" stroke="#B8844A" strokeWidth="20" strokeLinecap="round" />
        {/* the bar at mid thigh, four plates a side, then the hands over it */}
        <g transform="translate(0 24)">
          <rect x="8" y="272" width="424" height="12" rx="6" fill="#B8B8C0" stroke="#000000" strokeWidth="4" />
          {/* four plates a side, all the big size: 4 plates, so four 45s (Andrew 2026-12-03: "make the plates all that large size"; they used to step down going in) */}
          <rect x="14" y="226" width="19" height="104" rx="7" fill="#9A9AA4" stroke="#000000" strokeWidth="5" />
          <rect x="35" y="226" width="19" height="104" rx="7" fill="#B8B8C0" stroke="#000000" strokeWidth="5" />
          <rect x="56" y="226" width="19" height="104" rx="7" fill="#9A9AA4" stroke="#000000" strokeWidth="5" />
          <rect x="77" y="226" width="19" height="104" rx="7" fill="#B8B8C0" stroke="#000000" strokeWidth="5" />
          <rect x="407" y="226" width="19" height="104" rx="7" fill="#9A9AA4" stroke="#000000" strokeWidth="5" />
          <rect x="386" y="226" width="19" height="104" rx="7" fill="#B8B8C0" stroke="#000000" strokeWidth="5" />
          <rect x="365" y="226" width="19" height="104" rx="7" fill="#9A9AA4" stroke="#000000" strokeWidth="5" />
          <rect x="344" y="226" width="19" height="104" rx="7" fill="#B8B8C0" stroke="#000000" strokeWidth="5" />
          <circle cx="110" cy="278" r="16" fill="#B8844A" stroke="#000000" strokeWidth="5" />
          <circle cx="330" cy="278" r="16" fill="#B8844A" stroke="#000000" strokeWidth="5" />
        </g>
      </g>
      {children}
    </svg>
  );
}

export default Terrapin;
