'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Play } from 'lucide-react';
import { ISLAND } from '@/lib/site';
import { getLenis } from '@/app/smooth';
import { AlertDialog, AlertDialogContent, AlertDialogTitle } from '@/components/ui/alert-dialog';

// The island (the 3D stage, or the poster) as a door (Andrew 2026-10-06), in the island finale (app/sections/island.tsx):
// clicking it asks before leaving the page. It is a real link to the game (ISLAND.src), so without
// JavaScript it simply goes there; with JavaScript the click opens a confirm popup instead. The popup
// is components/ui/alert-dialog.tsx (Base UI): it traps focus inside, closes on Esc, and hands focus
// back to the poster on close. Styles are in app/sections/island.css.
// Pattern: a controlled dialog. `open` lives here in state; the dialog reports Esc through
// onOpenChange and the "stay" button sets it false, so this component stays the one source of truth.
// Pattern: children as a slot. The caller passes the stage in as children, so this stays a door;
// `label` names the link when the children are pictures with no text (the 3D island).

export function IslandDoor({ children, label }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);

  // Hold the smooth scroller still while the popup is up, so the wheel cannot move the page under it.
  useEffect(() => {
    const lenis = getLenis();
    if (!open || !lenis) return;
    lenis.stop();
    return () => lenis.start();
  }, [open]);

  return (
    <>
      <a className="il-door" href={ISLAND.src} aria-label={label} onClick={event => { event.preventDefault(); if (!event.currentTarget.closest('section')?.hasAttribute('data-dragged')) setOpen(true); }} draggable={false}>
        {children}
      </a>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="il-dialog" data-ground="ink">
          {/* Short (Andrew 2026-11-19): the question, then Stay in quiet grey on the left and Play on
              the right. The phone note under the question is gone. */}
          <AlertDialogTitle className="il-dialog-q">{ISLAND.confirm.question}</AlertDialogTitle>
          <div className="il-dialog-actions">
            <button type="button" className="pill il-stay" onClick={() => setOpen(false)}>{ISLAND.confirm.stay}</button>
            <a className="pill pill-berry il-go" href={ISLAND.src}><Play size={16} fill="currentColor" aria-hidden="true" />{ISLAND.confirm.enter}</a>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
