'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Play } from 'lucide-react';
import { ISLAND } from '@/lib/site';
import { getLenis } from '@/app/smooth';
import { AlertDialog, AlertDialogContent, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useReducedMotion } from '../use-reduced-motion';

// The island (the reel, IslandReel below) as a door (Andrew 2026-10-06), in the island finale (app/sections/island.tsx):
// clicking it asks before leaving the page. It is a real link to the game (ISLAND.src), so without
// JavaScript it simply goes there; with JavaScript the click opens a confirm popup instead. The popup
// is components/ui/alert-dialog.tsx (Base UI): it traps focus inside, closes on Esc, and hands focus
// back to the poster on close. Styles are in app/sections/island.css.
// Pattern: a controlled dialog. `open` lives here in state; the dialog reports Esc through
// onOpenChange and the "stay" button sets it false, so this component stays the one source of truth.
// Pattern: children as a slot. The caller passes the stage in as children, so this stays a door;
// `label` names the link when the children are pictures with no text (the island reel).
//
// Used by: app/sections/island.tsx, which renders <IslandDoor><IslandReel /></IslandDoor>.
// Uses: ISLAND (lib/site.ts), getLenis (app/smooth.ts), the AlertDialog parts, useReducedMotion.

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
      <a className="il-door" href={ISLAND.src} aria-label={label} onClick={event => { event.preventDefault(); setOpen(true); }} draggable={false}>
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

// The island reel (Andrew 2026-12-02): a short loop filmed from the real game by
// scripts/capture-island.mjs, in place of the live 3D island, which looked unlike the game (glowing
// water and trees, clunky trees) and took seconds to build. A video costs a download and nothing else.
// preload="none" and no src until the section is within a screen of view, so the page never pays for
// it up front; it plays only while on screen. With motion reduced it never plays and never downloads:
// no <source> is written, so the poster (a still from the arrival shot) stands alone. The phone cut is
// picked by the <source> media queries.
// The caption under it names the shot playing (ISLAND.chapters), read off currentTime.
export function IslandReel() {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const [near, setNear] = useState(false);
  const [chapter, setChapter] = useState(0);
  const { reel, chapters } = ISLAND;

  // Effect 1: wait until the video is within one screen of view, then set `near` once and stop
  // watching. `near` is what lets the <source> tags below render, so the download starts then.
  // (IntersectionObserver is explained in components/site/near-viewport.tsx.)
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const loader = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); loader.disconnect(); } }, { rootMargin: '100% 0px' });
    loader.observe(video);
    return () => loader.disconnect();
  }, []);

  // Effect 2: once near (and motion is on), play while on screen and pause while off it.
  useEffect(() => {
    const video = ref.current;
    if (!video || !near || reduced) return; // reduced: the poster is all they see, so fetch nothing
    video.load(); // the <source> children only now exist
    const player = new IntersectionObserver(([e]) => { if (e.isIntersecting) video.play().catch(() => {}); else video.pause(); }); // a refused autoplay leaves the poster
    player.observe(video);
    return () => { player.disconnect(); video.pause(); };
  }, [near, reduced]);

  // Fires as the video plays. Finds the last chapter whose start time (`at`, seconds) has passed
  // and stores its index, only when it changed, so the caption re-renders once per shot.
  const onTime = () => {
    const t = ref.current?.currentTime ?? 0;
    let i = 0; chapters.forEach((c, k) => { if (t >= c.at) i = k; });
    if (i !== chapter) setChapter(i);
  };

  return (
    <figure className="il-reel">
      <video ref={ref} className="il-video" poster={reel.poster} muted loop playsInline preload="none" aria-hidden="true" onTimeUpdate={onTime} disablePictureInPicture>
        {near && !reduced && <>
          <source src={reel.webmSm} type="video/webm" media="(max-width: 860px)" />
          <source src={reel.mp4Sm} type="video/mp4" media="(max-width: 860px)" />
          <source src={reel.webm} type="video/webm" />
          <source src={reel.mp4} type="video/mp4" />
        </>}
      </video>
      <figcaption className="il-chapter" aria-hidden="true">{chapters[reduced ? 0 : chapter].label}</figcaption>
    </figure>
  );
}
