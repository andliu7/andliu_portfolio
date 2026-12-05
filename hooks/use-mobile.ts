import * as React from 'react';

// A React hook that answers "is the window narrower than 768px?" and updates when that changes.
// Not imported anywhere at the moment. components.json (the shadcn config) names hooks/ as the
// folder for hooks like this one; it has been here since the first commit.
//
// Pattern: a hook is a function whose name starts with `use` and that calls other hooks. A
// component calls it during render and gets a plain value back. useState holds a value that,
// when set, makes the component render again. useEffect runs its function in the browser after
// the first render (the [] means "once"), and the function it returns is the cleanup, run when
// the component goes away: here it removes the listener the effect added.
const MOBILE_BREAKPOINT = 768; // px: below this width counts as mobile

export function useIsMobile() {
  // Starts undefined because the build has no window to measure; the effect below fills it in.
  // TypeScript: <boolean | undefined> says which types this state may hold.
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(
    undefined,
  );

  React.useEffect(() => {
    // matchMedia watches a CSS media query; its 'change' event fires only when the window
    // crosses the 768px line, not on every resize.
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener('change', onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  // `!!` turns any value into a real boolean, so undefined (not measured yet) reads as false.
  return !!isMobile;
}
