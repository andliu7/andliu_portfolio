// Every approved review proposal's flag class, for <html> in app/layout.tsx (2026-11-11). A plain
// module, apart from review.tsx: that file is a client component, and a server component such as
// the layout cannot read a value exported from one. (It said to keep the ids the same as
// PROPOSALS in review.tsx; as of 2026-12-04 that list is gone and this is the only list of ids.)
// The result is one string, "rvf-rail rvf-hours ...", and review.css gates each layout on its class.
// Used by: app/layout.tsx only.
export const RV_FLAGS = ['rail', 'hours', 'hero', 'spot', 'land', 'thumb', 'page', 'letter', 'island', 'bubble', 'quiet', 'left']
  .map(id => `rvf-${id}`)
  .join(' ');
