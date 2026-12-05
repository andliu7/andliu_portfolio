import type { ReactNode } from 'react';

// The two faces of a pill button, for Slush's 3D roll (app/globals.css, "Pressables"). Put it
// inside any .pill, as its only child:
//
//   <a className="pill pill-berry" href={...}><PillFaces>{MICROCOPY.visitBlueberry} <Arrow /></PillFaces></a>
//
// The front face carries the label; the back face is an identical copy that rolls up in its
// place on hover. The copy is aria-hidden, so a screen reader reads the label once.
// A .pill without PillFaces still works: its colour face rolls in behind a label that stays put.
//
// Used by: header.tsx, contact-form.tsx, components/chat/chat-dock.tsx and the sections
// app/sections/contact.tsx, experience.tsx and phones.tsx.
// Pattern: `<>...</>` is a fragment. A component must return one thing; a fragment groups the two
// spans without adding an element around them. (`children` is explained in switch.tsx.)
export function PillFaces({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="pill-face">{children}</span>
      <span className="pill-back" aria-hidden="true">{children}</span>
    </>
  );
}

// Unused as of 2026-12-04: nothing imports the default export (every caller imports PillFaces by name).
export default PillFaces;
