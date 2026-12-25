import { KEYS } from '@/lib/site';
import { KEY_SHEET } from './handoffs';

// The keyboard cheat sheet (Andrew 2026-12-05): a small sticker card that lists the site's keys.
// The ? key shows and hides it (keyMap in app/motion.tsx) and so does the menu's "Keyboard: press ?"
// line (menu.tsx). Its look is .key-sheet in app/globals.css.
//
// Pattern: the native Popover API. An element with the `popover` attribute stays hidden until
// something shows it, and then the browser lifts it above everything else (the "top layer"), closes
// it on Esc or a click outside, and puts focus back where it was. A button with `popoverTarget`
// (the element's id) shows or hides it with no script at all, which is how the close button here
// and the menu's line work. `autoFocus` on the close button is where focus lands on opening.
//
// Used by: app/layout.tsx, once, so it exists on every page the menu is on.
// Uses: KEYS from lib/site.ts and KEY_SHEET, the element's id, from handoffs.ts.
// Pattern: a server component (no 'use client'), so it is plain HTML in the built page.

export function KeySheet() {
  return (
    <div id={KEY_SHEET} className="key-sheet" popover="auto" role="dialog" aria-labelledby="key-sheet-title">
      <div className="ks-head">
        <h2 id="key-sheet-title" className="ks-title">{KEYS.title}</h2>
        <button type="button" className="press ks-close" popoverTarget={KEY_SHEET} popoverTargetAction="hide" aria-label={KEYS.close} autoFocus>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <dl className="ks-rows">
        {KEYS.rows.map(row => (
          <div key={row.does} className="ks-row">
            <dt>
              {row.keys.map((key, i) => (
                <span key={key}>{i > 0 && row.to && <span className="ks-to">{KEYS.to}</span>}<kbd>{key}</kbd></span>
              ))}
            </dt>
            <dd>{row.does}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default KeySheet;
