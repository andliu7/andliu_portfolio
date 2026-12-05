import './stickers.css';

// The closing sections' extra stickers, drawn to match the shared set in
// components/site/stickers/stickers.tsx (same .st base: flat token fills, 2px ink outline that
// never scales). The pan and barbell come from that shared set so the page has one of each;
// these add what it lacks. They were drawn for the evening reel in the island finale (its file,
// closing/evening-reel.tsx, is gone as of 2026-12-04, and the reel with it): a plant in a pot
// (landscape design and the garden
// line), a backpack (after work or classes), a table with two of the island's round people (eat),
// an open book (Bible study), and the round people themselves. Fills live in ./stickers.css: an SVG fill attribute
// cannot read a CSS variable everywhere.
// All decoration: aria-hidden, no text.
//
// Used by: app/sections/experience.tsx, which imports only BlobPerson (the small crowds on the
// job cards).
// Unused as of 2026-12-04: nothing imports PotSticker, BackpackSticker, TableSticker or
// BookSticker.
// CSS: ./stickers.css (prefix cl-), on top of the shared .st base.

type Props = { className?: string };

const NS = 'non-scaling-stroke' as const;

// A sprig growing out of a pot.
export function PotSticker({ className = '' }: Props) {
  return (
    <svg className={`st cl-sprig ${className}`} viewBox="0 0 120 140" aria-hidden="true" focusable="false">
      <path className="cl-stem" vectorEffect={NS} d="M60 96C60 70 56 46 64 18" />
      <path className="cl-leaf" vectorEffect={NS} d="M61 70c-18 2-30-8-32-22 16-2 30 6 32 22z" />
      <path className="cl-leaf" vectorEffect={NS} d="M62 52c16-2 28-14 28-28-16 0-28 10-28 28z" />
      <path className="cl-leaf cl-leaf-2" vectorEffect={NS} d="M63 30c-12-2-20-12-18-24 12 2 20 10 18 24z" />
      <path className="cl-pot" vectorEffect={NS} d="M30 94h60l-8 40H38z" />
      <rect className="cl-pot-rim" vectorEffect={NS} x="26" y="88" width="68" height="14" rx="6" />
    </svg>
  );
}

// A backpack, flap closed: work or classes, done for the day.
export function BackpackSticker({ className = '' }: Props) {
  return (
    <svg className={`st cl-pack ${className}`} viewBox="0 0 120 140" aria-hidden="true" focusable="false">
      <path className="cl-pack-strap" vectorEffect={NS} d="M44 30c0-22 32-22 32 0" />
      <rect className="cl-pack-body" vectorEffect={NS} x="18" y="26" width="84" height="108" rx="26" />
      <path className="cl-pack-flap" vectorEffect={NS} d="M18 58c0-20 12-32 42-32s42 12 42 32v6H18z" />
      <rect className="cl-pack-pocket" vectorEffect={NS} x="34" y="86" width="52" height="34" rx="12" />
      <rect className="cl-pack-tab" vectorEffect={NS} x="53" y="58" width="14" height="14" rx="4" />
    </svg>
  );
}

// A table with two of the island's round people at it (capsule bodies, two dot eyes), a plate
// between them. "People at the table", drawn the way the island draws its crowd.
export function TableSticker({ className = '' }: Props) {
  return (
    <svg className={`st cl-table ${className}`} viewBox="0 0 180 130" aria-hidden="true" focusable="false">
      <g className="cl-blob cl-blob-a">
        <rect className="cl-blob-body" vectorEffect={NS} x="14" y="20" width="44" height="70" rx="22" />
        <circle className="cl-eye" cx="30" cy="42" r="3.2" /><circle className="cl-eye" cx="44" cy="42" r="3.2" />
      </g>
      <g className="cl-blob cl-blob-b">
        <rect className="cl-blob-body" vectorEffect={NS} x="122" y="14" width="44" height="76" rx="22" />
        <circle className="cl-eye" cx="136" cy="38" r="3.2" /><circle className="cl-eye" cx="150" cy="38" r="3.2" />
      </g>
      <rect className="cl-table-top" vectorEffect={NS} x="4" y="78" width="172" height="16" rx="6" />
      <path className="cl-table-leg" vectorEffect={NS} d="M24 94v32M156 94v32" />
      <ellipse className="cl-plate" vectorEffect={NS} cx="90" cy="76" rx="30" ry="8" />
      <ellipse className="cl-plate-food" vectorEffect={NS} cx="90" cy="72" rx="16" ry="6" />
    </svg>
  );
}

// An open book, a ribbon down the middle: the Bible study.
export function BookSticker({ className = '' }: Props) {
  return (
    <svg className={`st cl-book ${className}`} viewBox="0 0 160 110" aria-hidden="true" focusable="false">
      <path className="cl-book-cover" vectorEffect={NS} d="M6 24l74 10 74-10v76l-74 8-74-8z" />
      <path className="cl-book-page" vectorEffect={NS} d="M14 16c26-4 48 0 66 14v70c-18-12-40-16-66-12z" />
      <path className="cl-book-page" vectorEffect={NS} d="M146 16c-26-4-48 0-66 14v70c18-12 40-16 66-12z" />
      <path className="cl-book-lines" vectorEffect={NS} d="M28 36c14-2 28 0 40 6M28 52c14-2 28 0 40 6M92 42c12-6 26-8 40-6M92 58c12-6 26-8 40-6" />
      <path className="cl-book-ribbon" vectorEffect={NS} d="M80 30v84l-6-8-6 8V36" />
    </svg>
  );
}

// One of the island's round people standing on their own (the same capsule body and two dot eyes
// as the pair at TableSticker), for the evening reel's small crowds. `tall` stretches the body;
// `extra` adds one prop: a gym headband, a chef's hat, or a small book held in front. The body and
// the eyes are separate groups so island.css can bob one and blink the other.
// TypeScript: `Props & { ... }` is an intersection: everything in Props plus the fields listed.
// `tone` picks the body colour through the class cl-tone-<tone> (the fills are in stickers.css).
export type PersonTone = 'pink' | 'sky' | 'leaf' | 'gold' | 'apricot' | 'teal' | 'violet';
type PersonProps = Props & { tone: PersonTone; tall?: boolean; extra?: 'band' | 'chef' | 'book' };

export function BlobPerson({ tone, tall = false, extra, className = '' }: PersonProps) {
  const top = tall ? 22 : 38; // the body's top edge; every body ends at y 104 so they share a floor
  return (
    <svg className={`st cl-person cl-tone-${tone} ${className}`} viewBox="0 0 56 108" aria-hidden="true" focusable="false">
      <g className="cl-person-body">
        {extra === 'chef' && <path className="cl-chef" vectorEffect={NS} d={`M16 ${top + 4}c-8 0-10-12-2-14 0-8 12-10 14-4 2-6 14-4 14 4 8 2 6 14-2 14z`} />}
        <rect className="cl-blob-body" vectorEffect={NS} x="6" y={top} width="44" height={104 - top} rx="22" />
        {extra === 'band' && <rect className="cl-band" vectorEffect={NS} x="10" y={top + 7} width="36" height="7" rx="3" />}
        <g className="cl-eyes">
          <circle className="cl-eye" cx="21" cy={top + 24} r="3.2" /><circle className="cl-eye" cx="35" cy={top + 24} r="3.2" />
        </g>
        {extra === 'book' && <rect className="cl-held-book" vectorEffect={NS} x="14" y={top + 38} width="28" height="18" rx="3" />}
      </g>
    </svg>
  );
}
