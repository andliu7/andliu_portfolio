'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AfterLoad } from './after-load';
import { ContourCanvas } from './contour-bg';
import './ground.css';

// The one ground (gauntlet "ground", bar: landonorris.com). Every section is transparent; this
// single backdrop runs from the top of the page to the top of the footer and carries the colour
// for all of them, so no section edge can paint a seam. The page is one day, scrolled (Andrew,
// 2026-11-03): the hero's own morning sky, late morning under Where to?, noon under the phones,
// golden hour under the work, dusk going rose under the timeline, twilight under contact, night
// under the résumé and deep night under the island, with stars there and nowhere else, then down
// to the footer's black. Section colour survives only as these long blends, never as an edge.
//
// Four layers:
//   1. the colour ramp, one linear gradient, moves with the page (1x);
//   2. soft glows (the sun by day, lamps by night), radial gradients on a CSS scroll timeline at 0.7 to 0.8x;
//   3. the contour lines, drawn once, in two sticky panes: ink at low alpha over the day, paper at
//      low alpha over the night, cross-fading where dusk turns to twilight (masks in ground.css);
//   4. the stars, CSS radial gradients behind the island only, fading in below the résumé.
// The glows and lines move on the compositor (scroll-driven animations, ground.css), so scrolling
// costs no script and no repaint. JavaScript only measures where the sections are, on load and on
// resize, to place the colour stops, glows, line panes and stars; with no script the CSS fallback shows.
// Reduced motion: no scroll timelines and no twinkle; everything sits where it is meant to.
//
// Used by: app/page.tsx (the home page only), as <main>'s last child, after the footer.
// Uses: ground.css (the layers' CSS), ContourCanvas (contour-bg.tsx) inside AfterLoad
// (after-load.tsx). The file reads top to bottom as data (STOPS, GLOWS), then colour maths
// (toLab, toRgb, resolve, easedRamp), then the component, whose one effect measures the page.

// A colour stop, pinned to an element's edge (at: a selector for its top, 'selector/' for its
// bottom, 'a|b' for the first that exists) plus dy px plus vh screens; dy 'title' is 60px above
// Where to?'s title.
// TypeScript: `number | 'title' | (() => number)` is a union type: dy is a number, or the exact
// string 'title', or a function that returns a number. place() below checks which one it has.
// `vh?: number` is an optional field.
type Stop = { at: string; dy: number | 'title' | (() => number); vh?: number; colour: string };

// True when the element exists and is laid out (not display:none). `!!` turns any value into a
// plain true or false.
const shown = (sel: string) => !!document.querySelector<HTMLElement>(sel)?.getClientRects().length;

// Contrast (WCAG 2.x, computed): the text on each light ground is ink (#12142b) with --on-2 ink-2
// (#3b3a4f, paper sections) or berry-deep (#1d2654, apricot sections). Lowest point of each band:
//   late morning #cfe2f5 to #bfe3f0   ink 13.3, ink-2 8.1
//   noon #b4d1f0                       ink 11.5, ink-2 7.0, berry 4.76
//   golden hour #ffd9a0 to #ffc98a     ink 12.0, berry-deep 9.6
//   dusk #f6b892 to #e8a08c            ink 8.5, berry-deep 6.75 (the timeline's heading rides the pin,
//                                      so dusk holds until one screen above the section's foot,
//                                      below the last place the heading can sit)
//   twilight #4d4a94 to berry          paper 6.6, berry-soft 4.97, apricot 5.23
//   night, berry-deep and darker       paper 12.6 or more
// Between dusk and twilight (L .28 to .10) neither the timeline's small berry-deep type nor
// contact's small berry-soft type holds 4.5:1, so the last of that blend is pinned between the
// timeline's last line on the sky (its skip hint, 30px above the section's foot when the pin ends;
// the frame is sticky, so it is not measured live) and contact's eyebrow (measured).
// Over the timeline's last screen the rose only deepens to mauve, so the drop at the seam is short.
// The sunset's start, from the timeline's foot: the top of its skip hint (the hint sits on the bar,
// 14px up, and is about 44px tall; the frame is sticky, so this is fixed, not measured), or 200px
// higher where there is no hint (phones).
const duskTop = () => (shown('#experience .xp-esc') ? -44 : -200);
/** A point t of the way (0 to 1) from the sunset's start down to 6px above contact's eyebrow, in px from the eyebrow. */
function dusk(t: number) {
  const foot = document.querySelector<HTMLElement>('#experience');
  const eyebrow = document.querySelector<HTMLElement>('#contact .eyebrow');
  if (!foot || !eyebrow) return -120 * (1 - t);
  const from = foot.getBoundingClientRect().bottom + duskTop() - eyebrow.getBoundingClientRect().top;
  return from + (-6 - from) * t;
}
const SKY = '#87ceeb'; // Cloudscape's own sky (components/ui/cloudscape.tsx), under the hero's fade
const STOPS: Stop[] = [
  { at: '#top', dy: 0, colour: SKY },
  { at: '#top/', dy: -150, colour: SKY },
  { at: '#top/', dy: 60, colour: '#b9dcf0' }, // the morning sky lifting
  { at: '#contents', dy: 'title', colour: '#cfe2f5' }, // late morning, palest
  { at: '#contents/', dy: -260, colour: '#c3dcf2' },
  { at: '#phones', dy: 420, colour: '#b4d1f0' }, // noon, the bluest
  { at: '#phones/', dy: -420, colour: '#b4d1f0' },
  { at: '#work', dy: 160, colour: '#ffe2ae' }, // golden hour comes in pale
  { at: '#work/', dy: -200, colour: '#ffc98a' }, // and warms
  { at: '#experience', dy: 0, colour: '#f6b892' }, // dusk, rose
  { at: '#experience/', dy: 240, vh: -1, colour: '#e8a08c' }, // below the pinned heading's lowest seat
  // mauve, level with the top of the timeline's skip hint at the end of its pin (berry-deep 5.18);
  // with no hint (phones), the blend starts 200px higher and runs longer
  { at: '#experience/', dy: () => duskTop(), colour: '#c98a95' },
  // Dusk into twilight, the sunset in small steps again (2026-12-02, Andrew: "the gradient is lost
  // again. I want to keep the same gradient spread"). Earlier that day the stops hung from contact's
  // eyebrow and the rose-to-violet turn was squeezed into the last 46px above it. Now, as on
  // 2026-11-11 and 11-19, rose goes to violet through three in-between colours spaced evenly over
  // the whole sky between the timeline's hint and contact's eyebrow (one seam, globals.css --seam,
  // plus the hint), each about the same small step darker and bluer than the last. The hint still
  // has berry-deep 4.7:1 or better (#ba849a at the bar), the eyebrow is already on violet (paper on
  // #6f5c9b 5.0:1), and the blend runs on to twilight behind the big headline.
  { at: '#contact .eyebrow|#contact', dy: () => dusk(0.25), colour: '#ba849a' },
  { at: '#contact .eyebrow|#contact', dy: () => dusk(0.5), colour: '#a37a9d' },
  { at: '#contact .eyebrow|#contact', dy: () => dusk(0.75), colour: '#8a6c9e' },
  { at: '#contact .eyebrow|#contact', dy: -6, colour: '#6f5c9b' }, // violet by the eyebrow's top
  { at: '#contact .eyebrow|#contact', dy: 110, colour: '#5d5199' },
  { at: '#contact .eyebrow|#contact', dy: 240, colour: '#4d4a94' }, // twilight (paper 7.4:1)
  { at: '#contact/', dy: -500, colour: 'var(--berry)' },
  { at: '#resume', dy: 360, colour: 'var(--berry-deep)' }, // night
  { at: '#resume/', dy: -100, colour: 'color-mix(in srgb, var(--berry-deep) 45%, var(--ink))' },
  { at: '#island', dy: 200, colour: '#0f1230' }, // deep night
  { at: '#island/', dy: -200, colour: '#0b0d1f' },
  { at: '#island/', dy: 0, colour: 'color-mix(in srgb, #0b0d1f 60%, #0c0a09)' }, // toward the footer's black
];

// The eased ramp (Andrew 2026-11-11: "smoother gradients?"). A CSS gradient runs in straight lines
// between its stops, in sRGB, so every stop is a corner where the rate of change jumps, and the
// eye reads each corner as a faint band. Here the stops become a curve instead: each colour is
// resolved to numbers, moved into Oklab (a space where equal steps look equal), and joined by a
// monotone cubic (the Fritsch-Carlson rule), which passes through every stop with no corner and
// never overshoots. So a held colour stays held, each stop keeps its exact colour and place, and
// every colour in between stays between its two neighbours, which keeps the contrast figures above
// true. The curve is then sampled into many plain rgb() stops. Null (an unreadable colour) falls
// back to the straight ramp.
// TypeScript: a tuple type, an array of exactly three numbers (Oklab's L, a and b).
type Lab = [number, number, number];
// sRGB's transfer curve and its inverse, one channel at a time, 0..1 (`**` is "to the power of").
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
// sRGB (0..1 per channel) to Oklab. The long decimals are Oklab's published matrix constants.
function toLab([r, g, b]: number[]): Lab {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
// Oklab back to a CSS `rgb(r g b)` string, each channel clamped to 0..255.
function toRgb([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const out = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `rgb(${out.map(v => (Math.min(1, Math.max(0, toGamma(v))) * 255).toFixed(1)).join(' ')})`;
}
/** A CSS colour (hex, var(), color-mix) as sRGB 0..1, read back from the browser. */
function resolve(probe: HTMLElement, colour: string): number[] | null {
  probe.style.color = colour;
  const text = getComputedStyle(probe).color;
  const nums = (text.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).slice(0, 3).map(Number);
  if (nums.length < 3 || nums.some(Number.isNaN)) return null;
  if (text.startsWith('rgb')) return nums.map(v => v / 255);
  return text.startsWith('color(srgb') ? nums : null;
}
// The eased ramp described above. In: the placed stops (y in px, a CSS colour). Out: many
// "rgb(...) Ypx" gradient stops sampled along the curve, or null if a colour could not be read
// or there are fewer than three stops. Called by measure() in the component. `host` is only
// somewhere to put the throwaway probe element that resolve() reads colours through.
function easedRamp(host: HTMLElement, placed: { y: number; colour: string }[]): string[] | null {
  const probe = document.createElement('i');
  host.appendChild(probe);
  const pts: { y: number; lab: Lab }[] = [];
  try {
    for (const p of placed) {
      const rgb = resolve(probe, p.colour);
      if (!rgb) return null;
      const lab = toLab(rgb);
      if (pts.length && pts[pts.length - 1].y === p.y) pts[pts.length - 1].lab = lab; // two stops on one line: the later wins
      else pts.push({ y: p.y, lab });
    }
  } finally { probe.remove(); }
  const n = pts.length;
  if (n < 3) return null;
  // h[i]: the distance in px from stop i down to stop i + 1.
  const h = pts.slice(1).map((p, i) => p.y - pts[i].y);
  // The slope at each stop, per channel: flat at both ends and wherever the channel turns round,
  // else the weighted harmonic mean of the slopes either side.
  const slope = [0, 1, 2].map(c => {
    const d = h.map((hi, i) => (pts[i + 1].lab[c] - pts[i].lab[c]) / hi);
    return pts.map((_, i) => {
      if (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0) return 0;
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    });
  });
  // Sample each span between two stops with the cubic Hermite formula: the two end colours and
  // the two end slopes, weighted by the four polynomials in t (0 at stop i, 1 at stop i + 1).
  const parts: string[] = [];
  for (let i = 0; i < n - 1; i++) {
    const steps = Math.min(12, Math.max(1, Math.round(h[i] / 70))); // a sample about every 70px
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const lab = [0, 1, 2].map(c =>
        (2 * t3 - 3 * t2 + 1) * pts[i].lab[c] + (t3 - 2 * t2 + t) * h[i] * slope[c][i] +
        (-2 * t3 + 3 * t2) * pts[i + 1].lab[c] + (t3 - t2) * h[i] * slope[c][i + 1]) as Lab;
      parts.push(`${toRgb(lab)} ${Math.round(pts[i].y + t * h[i])}px`);
    }
  }
  parts.push(`${toRgb(pts[n - 1].lab)} ${pts[n - 1].y}px`);
  return parts;
}

// Where the day's ink lines hand over to the night's paper lines (the dusk into violet blend).
const SWITCH: Stop = { at: '#experience/', dy: -200, colour: '' };

// The glows: where each sits when its section is in view (at, f = fraction down the section, x),
// its colour and size, and k, the share of scroll it lags by (0.3 = moves at 0.7x the page).
// By day they only lighten the sky, which only raises ink's contrast; by night the lightest
// (berry-soft at .10 over berry) still gives paper 6:1.
type Glow = { at: string; f: number; x: string; colour: string; size: string; k: number };
const GLOWS: Glow[] = [
  // One sun (Andrew 2026-11-04: "maybe just one sun"): the low golden-hour sun over the work. The
  // white morning and noon glows and the rose one under the timeline read as extra suns, so they went.
  { at: '#work', f: 0.5, x: '80%', colour: 'rgb(255 244 214 / .6)', size: 'min(80vw, 1000px)', k: 0.2 }, // the low sun
  { at: '#contact', f: 0.55, x: '28%', colour: 'rgb(255 207 152 / .10)', size: 'min(80vw, 1000px)', k: 0.22 }, // a warm lamp by the letter
  { at: '#resume', f: 0.55, x: '76%', colour: 'rgb(91 111 214 / .18)', size: 'min(80vw, 1000px)', k: 0.26 },
];

// Everything measure() works out, held in React state so the JSX at the bottom can place the
// layers: the backdrop's height, the gradient string, each glow's top, how far the page scrolls
// (travel), the two line panes' edges and where the stars start. All in px.
type Layout = {
  height: number; ramp: string; glows: { top: number }[]; travel: number; reduced: boolean;
  day: { top: number; bottom: number }; night: { top: number }; stars: number;
};

// The line panes overlap by this much and cross-fade over it (ground.css masks).
const FADE = 480;

// The backdrop component. Before the first measure `layout` is null and only the bare div renders
// (ground.css gives it a rough fallback gradient); after it, the glows, stars and line panes.
export default function Ground() {
  const ref = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  // One effect, on mount: measure, and measure again whenever something that moves the sections
  // changes. The returned function is the cleanup (effects and cleanup: see app/motion.tsx).
  useEffect(() => {
    const el = ref.current;
    const main = el?.parentElement;
    if (!el || !main) return;
    const root = document.documentElement;
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    // Reads where the sections are and stores a new Layout. Every y here is in px from the top of
    // <main> (`base` is main's top on screen, subtracted from each element's screen position).
    const measure = () => {
      frame = 0;
      const base = main.getBoundingClientRect().top;
      const vh = window.innerHeight;
      // The y of an element's top edge, or its bottom when the selector ends in '/'; with 'a|b',
      // the first that exists (it calls itself for each alternative). Null if nothing matches.
      // `y != null` is true for anything but null and undefined, so a y of 0 still counts.
      const edge = (at: string): number | null => {
        if (at.includes('|')) {
          for (const alt of at.split('|')) { const y = edge(alt); if (y != null) return y; }
          return null;
        }
        const bottom = at.endsWith('/');
        const node = document.querySelector<HTMLElement>(bottom ? at.slice(0, -1) : at);
        if (!node) return null;
        const box = node.getBoundingClientRect();
        return (bottom ? box.bottom : box.top) - base;
      };
      const title = document.querySelector<HTMLElement>('#contents .toc-title');
      const titleTop = title ? title.getBoundingClientRect().top - base : null;
      // A stop's final y: its anchor edge, plus dy (a number, a function's result, or the
      // 'title' rule), plus vh screens.
      const place = (s: Stop) => {
        const y = edge(s.at);
        if (y == null) return null;
        if (s.dy === 'title') return titleTop != null ? titleTop - 60 : y + 200;
        return y + (typeof s.dy === 'function' ? s.dy() : s.dy) + (s.vh ?? 0) * vh;
      };
      const footer = main.querySelector<HTMLElement>(':scope > .ft');
      // The footer is sticky, so its own box reports where it is stuck, not where it sits: measure
      // main's height less the footer's instead (the backdrop is absolute, so it adds nothing).
      const full = main.getBoundingClientRect().height;
      const height = footer ? full - footer.offsetHeight : full;

      let last = 0;
      const placed: { y: number; colour: string }[] = [];
      for (const s of STOPS) {
        let y = place(s);
        if (y == null) continue;
        y = Math.max(last, Math.min(height, y)); // stops never run backwards
        last = y;
        placed.push({ y: Math.round(y), colour: s.colour });
      }
      const parts = easedRamp(el, placed) ?? placed.map(p => `${p.colour} ${p.y}px`);

      const max = Math.max(0, root.scrollHeight - vh);
      const reduced = reducedQuery.matches || root.dataset.motion === 'reduced';
      // A glow meant to sit at page y while that part is mid-screen (scrollY = y - vh/2) is placed at
      // y - k * scrollY, since the scroll timeline will have pushed it down by k * scrollY by then.
      const glows = GLOWS.map(g => {
        const t = edge(g.at), b = edge(`${g.at}/`);
        if (t == null || b == null) return { top: -9999 };
        const y = t + (b - t) * g.f;
        const at = Math.min(max, Math.max(0, y - vh / 2));
        return { top: Math.round(reduced ? y : y - g.k * at) };
      });
      const dayTop = Math.max(0, Math.round(edge('#top/') ?? 0));
      const swap = Math.round(place(SWITCH) ?? height * 0.7);
      const stars = Math.round(edge('#island') ?? height - vh);
      setLayout({
        height: Math.round(height), ramp: `linear-gradient(to bottom, ${parts.join(', ')})`, glows, travel: max, reduced,
        day: { top: dayTop, bottom: Math.max(0, Math.round(height) - swap - FADE / 2) },
        night: { top: Math.max(dayTop, swap - FADE / 2) },
        stars,
      });
    };
    // At most one measure per frame, however many of the events below fire together.
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };

    // Sections change height as pieces load (pins, images, the phones' stage): watch main itself.
    const ro = new ResizeObserver(schedule);
    ro.observe(main);
    window.addEventListener('resize', schedule);
    reducedQuery.addEventListener('change', schedule);
    const motionWatch = new MutationObserver(schedule);
    motionWatch.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    schedule();
    return () => {
      ro.disconnect(); motionWatch.disconnect();
      window.removeEventListener('resize', schedule);
      reducedQuery.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  // --travel, --fade, --c and --k are CSS variables that ground.css reads (CSS variables set from
  // JS and the `as CSSProperties` cast they need: see tilt-frame.tsx).
  const style = layout ? ({ height: layout.height, backgroundImage: layout.ramp, '--travel': `${layout.travel}px`, '--fade': `${FADE}px` } as CSSProperties) : undefined;

  return (
    <div ref={ref} className="ground" aria-hidden="true" style={style} data-ready={layout ? '' : undefined}>
      {layout && GLOWS.map((g, i) => (
        <span key={i} className="ground-glow" style={{ top: layout.glows[i].top, left: g.x, width: g.size, '--c': g.colour, '--k': layout.reduced ? 0 : g.k } as CSSProperties} />
      ))}
      {layout && <div className="ground-stars" style={{ top: layout.stars }} />}
      {layout && (
        <>
          <div className="ground-lines" data-tone="day" style={{ top: layout.day.top, bottom: layout.day.bottom }}>
            <div className="ground-lines-pane"><AfterLoad><ContourCanvas /></AfterLoad></div>
          </div>
          <div className="ground-lines" data-tone="night" style={{ top: layout.night.top }}>
            <div className="ground-lines-pane"><AfterLoad><ContourCanvas /></AfterLoad></div>
          </div>
        </>
      )}
    </div>
  );
}
