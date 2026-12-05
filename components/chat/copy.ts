import { MICROCOPY } from '@/lib/site';

// Two chat labels that need their own MICROCOPY entries (plan 6.2 says the launcher reads "Ask";
// the send button's name should be "Send"). This file was written before lib/site.ts had them,
// with a fallback to MICROCOPY.ask until they landed. As of 2026-12-04 MICROCOPY has both `send`
// and `askShort`, so COPY simply passes them through and the fallbacks never run.
//
// The widened type is what let this compile before the keys existed: an object without an
// optional key is still assignable to a type that has it. It is no longer needed.
//
// Used by: chat-dock.tsx (COPY.askShort, the launcher's label) and chat-panel.tsx (COPY.send, the
// send button's name).
//
// TypeScript: `typeof MICROCOPY` is the type of that object, worked out from its value, and `&`
// glues two types together (the result has every key of both). A `?` after a key marks it as
// optional, so reading it gives string or undefined.
const pending: typeof MICROCOPY & { send?: string; askShort?: string } = MICROCOPY;

// `a ?? b` means "a, unless a is null or undefined, then b".
// TypeScript: `as const` freezes the object for the type checker. Each value keeps its exact
// type and is read-only, a bit like a Java `static final` constant.
export const COPY = {
  send: pending.send ?? MICROCOPY.ask,
  askShort: pending.askShort ?? MICROCOPY.ask,
} as const;
