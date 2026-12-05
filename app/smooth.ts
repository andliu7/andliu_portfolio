import type Lenis from 'lenis';

// One Lenis instance for the whole page. motion.tsx creates it; jump.ts, the menu and the island
// need it to scroll and to freeze the page while an overlay is open.
// Pattern: a plain module-level variable. Every client component imports this same module, so
// they share the value without React context or props.
// Used by: app/motion.tsx (the only caller of setLenis) and, for getLenis, scrollToY or
// freezeScroll: the header, menu, footer, jump.ts, use-horizontal-scroll.ts, island-door.tsx,
// work/commit-skyline.tsx, the chat dock, Review, resume.client.tsx and ui/project-fan.tsx.
// TypeScript: `Lenis | null` is a union type, "a Lenis or null"; callers must handle the null.

let lenis: Lenis | null = null;

// Called by syncLenis in app/motion.tsx: with the instance on start, with null on teardown.
export function setLenis(next: Lenis | null) { lenis = next; }

/** Null under reduced motion (there is no Lenis then) and before the director has mounted. */
export function getLenis(): Lenis | null { return lenis; }

// Scrolls the page to y px from the top: eased over 1.6s by Lenis, or at once without it.
// Called by components/site/use-horizontal-scroll.ts.
export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1.6 });
  else window.scrollTo({ top: y });
}

// Locks or unlocks page scroll while an overlay is open. Called by the menu
// (components/site/menu.tsx) and the chat dock (components/chat/chat-dock.tsx).
// Pattern: `lenis?.stop()` is optional chaining: call stop() only if lenis is not null, else do
// nothing. Same as `if (lenis) lenis.stop()`.
export function freezeScroll(frozen: boolean) {
  if (frozen) lenis?.stop(); else lenis?.start();
  const root = document.documentElement.style;
  root.overflow = frozen ? 'hidden' : '';
  // Keep the scrollbar's strip while frozen, so hiding the scrollbar does not widen the page and
  // shift everything right (Andrew 2026-11-03: "keep the page the same size when opened").
  root.scrollbarGutter = frozen ? 'stable' : '';
}
