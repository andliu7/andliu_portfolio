// The "open the letter" event. The header's Contact me and the chat (chat-panel.tsx, when a visitor
// asks to get in touch) fire it. The letter on the page (contact-form.tsx, useLetterPopup) lifts
// itself into a popup and marks the event handled; the header (header.tsx, useContactLink) glides
// the page down to #contact behind it, or, on a page with no letter, goes home to one.
// History: it opened the letter's full-screen popup (Andrew 2026-11-11); on 2026-12-02 that popup
// went and it only scrolled to the form; later that day it pops up again, as the same card
// (Andrew: "Maybe the Contact me comes up as a popup and then in the background the page scrolls
// down to Let's compare notes").

export const OPEN_LETTER = 'cf:open';
