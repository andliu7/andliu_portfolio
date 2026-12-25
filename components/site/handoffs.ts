// Every cross-section contract on the page, by name, so no two files can spell one differently.
// SITE-PLAN.md 1.5. Integration verifies these; it does not wire anything new.
//
// What is here: the window events (EventMap, EVENTS, emit, on), a table of the <html> attributes
// (ATTRS, documentation in code form), and the stored preferences (PREFS, readPref, writePref).
// Used by: app/layout.tsx and loader.tsx (PREFS), menu.tsx (PREFS, readPref, writePref, on),
// jump.ts (emit), near-viewport.tsx (EVENTS), strip-autoplay.tsx (readPref, writePref),
// components/chat/chat-dock.tsx (emit, on), components/mascot/mascot.tsx (on), and key-sheet.tsx
// and app/motion.tsx (KEY_SHEET; motion.tsx also emits chat:request for the / key).
// No React here: plain TypeScript, so any file may import it.

// ---------------------------------------------------------------------------------------------
// Window events (plan 1.5). Fire with emit(); listen with on(). Sections only emit; none imports
// mascot or chat code, so if a listener is not loaded the event simply falls on the floor.
// ---------------------------------------------------------------------------------------------

// TypeScript: a union of string literals. A Mood can only be one of these four exact strings,
// which does the job of a Java enum with no runtime object behind it.
export type Mood = 'cheer' | 'shy' | 'curious' | 'happy';

// Each event name with the type of its `detail`. `undefined` means no payload.
// The trailing notes are the plan's intent. As of 2026-12-04 only three were emitted: chat:open
// and chat:close (chat-dock.tsx) and jump:end (jump.ts). Since 2026-12-05 chat:request is too, by
// the / key (keyMap in app/motion.tsx).
// Unused as of 2026-12-04: nothing emits island:active, mascot:peek, mascot:mood or chat:request
// (chat-dock.tsx and mascot.tsx still listen for island:active, chat-dock.tsx for chat:request,
// and nothing listens for the two mascot events or for chat:close).
export type EventMap = {
  'chat:open': undefined; // chat, when its panel opens; the mascot flies over to read
  'chat:close': undefined; // chat, when it closes
  'island:active': { active: boolean }; // island; chat undocks and closes, the mascot hides
  'mascot:peek': { x: number; y: number } | null; // projects, blueberry; a viewport point to look at, null ends it
  'mascot:mood': { mood: Mood; ms?: number }; // impact (cheer), contact (shy), blueberry (curious)
  // Foundation-internal, not in the plan's table:
  'chat:request': undefined; // the menu's "Ask about Andrew"; chat opens its panel
  'jump:end': undefined; // jump.ts after a long jump lands; NearViewport re-checks
};

// TypeScript: `keyof EventMap` is the union of EventMap's keys: 'chat:open' | 'chat:close' | ...
export type EventName = keyof EventMap;

// The event names as constants, so callers write EVENTS.chatOpen and a typo fails to compile.
// TypeScript: `as const` freezes the object's types to these exact strings (without it each
// value would just be `string`). `satisfies Record<string, EventName>` then checks that every
// value is a real event name, while keeping those exact types. Record<K, V> is the type of an
// object used as a map from K to V.
export const EVENTS = {
  chatOpen: 'chat:open',
  chatClose: 'chat:close',
  islandActive: 'island:active',
  mascotPeek: 'mascot:peek',
  mascotMood: 'mascot:mood',
  chatRequest: 'chat:request',
  jumpEnd: 'jump:end',
} as const satisfies Record<string, EventName>;

// TypeScript: generics. `<K extends EventName>` makes K whichever event name the caller passed,
// and `EventMap[K]` looks up that event's payload type. The `...detail` line is a conditional
// type: no second argument when the payload is undefined, exactly one of the right type
// otherwise. Under the types it is one line: a CustomEvent dispatched on window.
/** emit('mascot:mood', { mood: 'cheer' }). TypeScript checks the payload against EventMap. */
export function emit<K extends EventName>(name: K, ...detail: EventMap[K] extends undefined ? [] : [EventMap[K]]) {
  window.dispatchEvent(new CustomEvent(name, { detail: detail[0] }));
}

/** Listen for one event; returns the unsubscribe function (use it as an effect cleanup). */
export function on<K extends EventName>(name: K, handler: (detail: EventMap[K]) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<EventMap[K]>).detail);
  window.addEventListener(name, listener);
  return () => window.removeEventListener(name, listener);
}

// The keyboard cheat sheet's element id (components/site/key-sheet.tsx renders it). The director's
// key map (app/motion.tsx) and the menu's "Keyboard" line (menu.tsx) find the popover by it.
export const KEY_SHEET = 'key-sheet';

// ---------------------------------------------------------------------------------------------
// Attributes on <html>, each with exactly one writer.
// ---------------------------------------------------------------------------------------------

// A reference table: nothing imports ATTRS, the writers set these attributes by name themselves.
// Unused as of 2026-12-04: the `island` row has no writer left (nothing sets data-island), so
// the one rule that reads it, in app/globals.css, never applies.
export const ATTRS = {
  section: { name: 'data-section', writer: 'components/site/section-state.ts', readBy: 'header label, CSS' },
  ground: { name: 'data-ground', writer: 'components/site/section-state.ts', readBy: 'header label, CSS' },
  jumping: { name: 'data-jumping', writer: 'components/site/jump.ts', readBy: 'NearViewport, director' },
  motion: { name: 'data-motion', value: 'reduced', writer: 'BOOT script (app/layout.tsx) and the menu Motion switch', readBy: 'section CSS, useReducedMotion()' },
  mascot: { name: 'data-mascot', value: 'off', writer: 'BOOT script (app/layout.tsx) and the menu mascot switch', readBy: 'mascot slot, CSS' },
  chat: { name: 'data-chat', values: ['open', 'docked'], writer: 'components/chat', readBy: 'app/globals.css' },
  island: { name: 'data-island', value: 'active', writer: 'app/sections/island', readBy: 'app/globals.css (hides the chat launcher), mascot' },
  loader: { name: 'data-loader', value: 'skip', writer: 'BOOT script (app/layout.tsx)', readBy: 'app/globals.css' },
} as const;

// ---------------------------------------------------------------------------------------------
// Stored preferences. All are read and written inside try/catch: storage can throw (private
// windows, blocked site data) and a throw must never break the page.
// ---------------------------------------------------------------------------------------------

export const PREFS = {
  motion: 'andliu:motion', // 'reduced' or 'full'; absent means "follow the OS setting"
  // '1' or '0'; absent means off. The island piece read it.
  // Unused as of 2026-12-04: the menu's Sound switch still writes it, but nothing reads it.
  sound: 'andliu:sound',
  seen: 'andliu:seen', // sessionStorage: the loader has played in this tab
  // 'off' or 'on'; absent means on (where there is a fine pointer). Renamed from 'andliu:mascot'
  // when the berry became the cursor (2026-10-06), so an 'off' left by an old test run or the old
  // follower is not carried over: every fine-pointer visitor starts with the berry cursor on.
  mascot: 'andliu:cursor',
} as const;

// Reads one stored preference from localStorage; null when it is absent or storage is blocked.
// Called by the menu's switches and strip-autoplay.tsx (the BOOT script in app/layout.tsx reads
// storage itself, as it runs before any bundle).
export function readPref(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

// Stores one preference. Called by the same two files as readPref.
export function writePref(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* storage blocked: the switch still works for this visit */ }
}

// The island piece called this inside the "Yes, drive" click.
// Unused as of 2026-12-04: nothing imports or calls soundOn.
export function soundOn(): boolean {
  return readPref(PREFS.sound) === '1';
}
