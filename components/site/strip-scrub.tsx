'use client';
import { useRef, type KeyboardEvent, type PointerEvent, type Ref } from 'react';

// The pinned strip's progress bar as a scrubber (Andrew 2026-12-02: "or if you grab the bar").
// Press anywhere on it and the strip glides there; hold and drag and it follows the pointer 1:1.
// The fill is the runway's --p (use-horizontal-scroll.ts writes it each frame), so the bar draws
// itself and this component only turns presses into page scroll through scrollToProgress.
//
// It is a real slider for keyboards and readers: role="slider", 0 to 100, ArrowLeft/ArrowRight a
// card at a time (the hook's stepCard), Home/End the ends. aria-valuenow is written straight to
// the element by the caller's onProgress (no React state, so no re-render per scrolled frame);
// pass that element in as `barRef`.
//
// The visible bar stays 10px inside a taller slider box that is the hit target (the 44px rule):
// the bar clips its fill (overflow hidden), and clipped content takes no presses, so the hit
// area cannot be a pseudo-element on the bar itself.
//
// Used by: app/sections/experience.tsx, which passes in scrollToProgress and stepCard from
// useHorizontalScroll and its own class names (this file has no CSS of its own).

type Props = {
  label: string;
  barRef?: Ref<HTMLSpanElement>;
  className?: string;
  barClassName?: string;
  fillClassName?: string;
  scrollToProgress: (p: number, immediate?: boolean, duration?: number) => void;
  stepCard: (dir: 1 | -1) => void;
};

export function StripScrub({ label, barRef, className = '', barClassName = '', fillClassName = '', scrollToProgress, stepCard }: Props) {
  const drag = useRef<number | null>(null); // the pointer holding the bar

  // Where along the bar the pointer is, as a fraction (0 at the left edge, 1 at the right).
  const at = (event: PointerEvent<HTMLSpanElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return box.width ? (event.clientX - box.left) / box.width : 0;
  };
  // setPointerCapture: the bar keeps getting this pointer's events even once it slides off the bar.
  const onDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault(); // no text selection while dragging
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = event.pointerId;
    scrollToProgress(at(event), false, 0.6); // a press glides there
  };
  const onMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (drag.current !== event.pointerId) return;
    scrollToProgress(at(event), true); // a drag follows exactly
  };
  const onUp = (event: PointerEvent<HTMLSpanElement>) => {
    if (drag.current === event.pointerId) drag.current = null;
  };
  const onKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    const k = event.key;
    if (k === 'ArrowRight' || k === 'ArrowUp') stepCard(1);
    else if (k === 'ArrowLeft' || k === 'ArrowDown') stepCard(-1);
    else if (k === 'Home') scrollToProgress(0);
    else if (k === 'End') scrollToProgress(1);
    else return;
    // Handled here, so the strip's "any key skips" (it checks defaultPrevented) leaves it alone.
    event.preventDefault();
  };

  return (
    <span
      ref={barRef}
      className={className}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onKeyDown={onKey}
    >
      <span className={barClassName} aria-hidden="true"><span className={fillClassName} /></span>
    </span>
  );
}
