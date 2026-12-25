'use client';
import { Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EVENTS } from './handoffs';

// Mounts heavy things (WebGL, big gsap timelines, the island preview) only when they come near
// the viewport, and, with `unmountMargin`, unmounts them again when they are far away, which
// frees their WebGL context. SITE-PLAN.md 2.2.
//
// Use it with a lazy component, so the heavy code is not even downloaded until it is needed:
//
//   const Gallery = lazy(() => import('@/components/ui/some-heavy-thing'));
//   <NearViewport placeholder={<StaticGallery />} margin="100%" unmountMargin="150%">
//     <Gallery ... />
//   </NearViewport>
//
// React.lazy is code splitting: the import() becomes its own chunk, fetched on first render.
// Suspense shows `fallback` (here the same placeholder) while that chunk downloads, so the
// layout never jumps (CLS stays 0 as long as the placeholder is the same height).
//
// `margin` and `unmountMargin` are CSS lengths applied above and below the viewport ("100%" is
// one viewport height). The mount observer mounts when the element comes within `margin`; the
// unmount observer unmounts when it leaves `unmountMargin`, and remounts if it comes back
// within it while still inside `margin`. Every callback is ignored while html[data-jumping] is
// set (a long jump is passing through), and both observers re-check once the jump lands.
//
// Used by: umd/lava-card.tsx (the lava background) and work/commit-skyline.tsx (the commit strip).
// Uses: EVENTS.jumpEnd from handoffs.ts (fired by jump.ts), and gsap's ScrollTrigger to re-measure.
//
// Pattern: IntersectionObserver. The browser calls the function you give it whenever a watched
// element starts or stops overlapping a box, here the viewport grown by `rootMargin`. It is the
// cheap way to ask "is this near the screen?" without listening to every scroll event.
// Pattern: dynamic import(). `import('./x')` is a call that returns a promise for the module, so
// the bundler puts that module in its own file and the browser fetches it only when the call runs.

// TypeScript: a `?` after a name makes the prop optional (it may be left out, and is then undefined).
type Props = {
  children: ReactNode;
  placeholder: ReactNode;
  margin?: string;
  unmountMargin?: string;
  className?: string;
  style?: CSSProperties;
};

// True while jump.ts is carrying the page a long way (it sets and removes the attribute).
const jumping = () => document.documentElement.hasAttribute('data-jumping');

// `shown` is state because flipping it must re-render (placeholder or real content). inMount and
// inOut are plain variables inside the effect: the observers only need to remember them.
export function NearViewport({ children, placeholder, margin = '100%', unmountMargin, className, style }: Props) {
  // A ref holds the wrapper element; reading it does not cause a re-render.
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let inMount = false;
    let inOut = false;

    // The callback gets a list of entries, one per watched element. Only one element is watched,
    // so `([entry])` unpacks the first (like `entry, = entries` in Python).
    const mountObserver = new IntersectionObserver(([entry]) => {
      if (jumping()) return;
      inMount = entry.isIntersecting;
      if (inMount) setShown(true);
    }, { rootMargin: `${margin} 0px ${margin} 0px` });

    // Without an unmount margin this stays null and the content, once mounted, stays mounted.
    const unmountObserver = unmountMargin
      ? new IntersectionObserver(([entry]) => {
        if (jumping()) return;
        const was = inOut;
        inOut = entry.isIntersecting;
        if (was && !inOut) setShown(false);
        else if (!was && inOut && inMount) setShown(true);
      }, { rootMargin: `${unmountMargin} 0px ${unmountMargin} 0px` })
      : null;

    mountObserver.observe(el);
    unmountObserver?.observe(el);

    // After a long jump: observing again makes each observer report the element's state right
    // now, which is the "re-check only what intersects now" step of jump.ts.
    const recheck = () => {
      mountObserver.unobserve(el); mountObserver.observe(el);
      if (unmountObserver) { unmountObserver.unobserve(el); unmountObserver.observe(el); }
    };
    window.addEventListener(EVENTS.jumpEnd, recheck);

    // The cleanup function runs when the component leaves the page or the margins change.
    return () => {
      window.removeEventListener(EVENTS.jumpEnd, recheck);
      mountObserver.disconnect();
      unmountObserver?.disconnect();
    };
  }, [margin, unmountMargin]);

  return (
    <div ref={ref} className={className} style={style}>
      {shown ? (
        <Suspense fallback={placeholder}>
          <RefreshTriggers />
          {children}
        </Suspense>
      ) : placeholder}
    </div>
  );
}

// Rendered inside the Suspense boundary next to the lazy content. Everything inside one
// boundary appears together, so this effect runs once the real content is on the page. Then the
// pins and triggers below it are re-measured top to bottom, because the content may have a
// different height than the placeholder.
function RefreshTriggers() {
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return null;
}

// Unused as of 2026-12-04: nothing imports the default export (both callers import by name).
export default NearViewport;
