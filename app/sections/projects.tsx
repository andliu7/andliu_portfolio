import type { JSX } from 'react';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { CommitSkyline } from '@/components/site/work/commit-skyline';
import { FlipHeading } from '@/components/site/flip-heading';
import { APPROVALS, IMAGES, MICROCOPY, PHONES, PROJECTS, WORK_CARD, WORK_HEAD, WORK_SKIM, WORK_STATS, sectionAttrs, type ImageKey } from '@/lib/site';
import impact from '@/lib/impact.json';
import { ProjectFan, type FanItem } from '@/components/ui/project-fan';
import { CheckSticker, PROJECT_ART } from '@/components/site/work/art';
import { BlueberrySticker, FlashcardSticker } from '@/components/site/stickers/stickers';
import { Shot } from '@/components/site/work/shot';
import { Pipeline } from '@/components/site/work/pipeline';
import { Letters, Words } from '@/components/site/work/rise';
import { ImpactCount } from '@/components/site/work/impact-count';
import { StackChip } from '@/components/site/stack-logos';
import './projects.css';

// Projects (SITE-PLAN.md 4.5), rebuilt 2026-10-07 at Andrew's request ("maybe 2 through 6 can be
// a carousel too. apparently it's a lot to scroll through"), cut down 2026-11-03 for "one day,
// scrolled" (the section sits at golden hour on the light apricot sky, so --on is ink):
//   - projects 01 to 06 as one fan of cards (components/ui/project-fan.tsx): each card keeps its
//     fill, number and picture; the pipeline, which has no picture, is a text-and-diagram card.
//     Blueberry joined as card 01 on 2026-10-20 (Andrew: "include 01 the blueberry as a card in
//     the carousel fan"): its picture is three of the phone captures.
//     Hovering a card (or tapping the centre one) shows its words in the caption under the fan.
//   - each caption now also carries what used to be two other things on the page: the project's
//     own measured numbers (the Impact section, WORK_STATS over lib/impact.json) and its stack as
//     small logo chips (the stack band, PROJECTS[].tags). The one number that belongs to no single
//     project, commits across every repo, sits beside the eyebrow.
//   - 2026-11-11 (Andrew: "I thought the old impact stuff would be on the cards. Write in the
//     impact onto the cards and add graph animations"): a card whose project has measured series
//     carries them on its face, a small running-total line and two numbers (WORK_CARD, the .wk-imp
//     block). The line draws itself and the numbers count up each time the card comes to the
//     centre. The caption keeps only the numbers its card does not show.
//   - cut: the text index of project names (it repeated the cards' titles) and the Carousel | Desk
//     switch (the desk showed the same six projects a second way).
// Pictures sit in a fixed 16:10 window and are cropped by object-fit, never stretched.
//
// A server component: the cards and captions are plain markup handed to the client parts.
//
// Used by: app/page.tsx. Uses: ProjectFan (components/ui/project-fan.tsx, the client carousel
// that receives FAN_ITEMS), CommitSkyline, the pieces in components/site/work/, StackChip, and
// the data in lib/site.ts and lib/impact.json.
// Everything outside the components (FAN, SERIES, ALL_TOTAL, FAN_ITEMS, ...) is module-level
// code: it runs once when the file is loaded, like top-level statements in a Python module.

// TypeScript: `(typeof PROJECTS)[number]` is "the type of one item of the PROJECTS array", read
// off the data in lib/site.ts, so there is no separate Project interface to keep in step.

type Project = (typeof PROJECTS)[number];

const FAN = PROJECTS.filter(p => p.id !== 'island');

// One sticker fill per project, so neighbours never share one (ink text is AA on all of them).
// Blueberry takes its own berry-soft (ink 12:1), between the guide's teal and the flashcards' gold.
const FILL: Record<string, string> = { blueberry: 'berry-soft', flashcards: 'tile-gold', brain: 'tile-pink', trainer: 'tile-leaf', studio: 'tile-apricot', guide: 'tile-teal' };
// The corner sticker on a card's picture. The mechanism trainer and the animation pipeline have
// none: theirs was the molecule, removed 2026-10-06 (Andrew: no chemistry art).
// TypeScript: Partial<...> makes every key optional, so STICKER[id] may be undefined and the code
// has to check before using it.
const STICKER: Partial<Record<string, (props: { className?: string }) => JSX.Element>> = { blueberry: BlueberrySticker, flashcards: FlashcardSticker, brain: CheckSticker, guide: FlashcardSticker };

// Measured numbers (lib/impact.json, written by scripts/impact-data.mjs from disk and git). A stat
// series is its value; a running total (line) is its last point; `point` picks one bar.
type Series = { id: string; kind: string; value?: number; points?: { x: string | number; y: number }[] };
// SERIES: every series of every panel in the JSON, as a Map from series id to series. The `as`
// cast tells TypeScript the JSON's shape; nothing checks it at run time.
const SERIES = new Map((impact as { panels: { series: Series[] }[] }).panels.flatMap(p => p.series).map(s => [s.id, s]));
const fmt = (n: number) => n.toLocaleString('en-US');

// The one number for a series id, or null when the JSON does not have it. Called by resolve()
// and for ALL_STREAK. `a?.b ?? c` reads: a.b if a exists, and c when the result is null or undefined.
function valueOf(id: string, point?: string): number | null {
  const s = SERIES.get(id);
  if (!s) return null;
  if (point) return s.points?.find(p => p.x === point)?.y ?? null;
  if (typeof s.value === 'number') return s.value;
  const pts = s.points ?? [];
  return s.kind === 'line' && pts.length ? pts[pts.length - 1].y : null;
}

type StatRef = { series: string; point?: string; label: string };
// Turns stat references (from lib/site.ts) into { n, label, key } with the measured number filled
// in, dropping any whose series is missing. Called by cardStatsOf, statsOf and Skim.
const resolve = (refs: readonly StatRef[]) =>
  refs.flatMap(st => {
    const n = valueOf(st.series, st.point);
    return n === null ? [] : [{ n, label: st.label, key: `${st.series}:${st.point ?? ''}` }];
  });

// The card's own impact block (WORK_CARD): two numbers and one small graph. The graph is the
// project's running-total series drawn as an inline SVG path, computed here on the server: x is
// the date (so a quiet week reads as a flat stretch), y runs from 0 to the last total. Null when
// the JSON lacks the series or it has fewer than two points; nothing is ever estimated.
// Returns two SVG path strings (`line`, and `area`, which is the line closed down to the bottom
// edge) and the last point, for the end dot. Called by Impact.
const GRAPH = { w: 96, h: 36, pad: 3 }; // the graph's viewBox in SVG units, and its inner margin
function graphOf(id: string): { line: string; area: string; end: [number, number] } | null {
  const pts = SERIES.get(id)?.points ?? [];
  if (pts.length < 2) return null;
  const t = pts.map(p => Date.parse(`${p.x}T00:00:00Z`));
  const max = Math.max(...pts.map(p => p.y));
  const span = t[t.length - 1] - t[0];
  if (t.some(Number.isNaN) || span <= 0 || max <= 0) return null;
  const { w, h, pad } = GRAPH;
  const r = (n: number) => Math.round(n * 10) / 10;
  const xy = pts.map((p, i) => [r(pad + ((t[i] - t[0]) / span) * (w - 2 * pad)), r(h - pad - (p.y / max) * (h - 2 * pad))] as [number, number]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  return { line, area: `${line}L${xy[xy.length - 1][0]} ${h}L${xy[0][0]} ${h}Z`, end: xy[xy.length - 1] };
}

// The numbers shown on a card's face. Called by Impact and statsOf.
const cardStatsOf = (id: string) => resolve(WORK_CARD[id]?.stats ?? []);
// The caption's numbers: the project's measured numbers less the ones its card already shows.
const statsOf = (id: string) => {
  const onCard = new Set(cardStatsOf(id).map(st => st.key));
  return resolve(WORK_STATS[id] ?? []).filter(st => !onCard.has(st.key));
};

/** The impact block on a card's face: the graph (decoration, the numbers beside it are the text)
 * and the two numbers. Null for a project with no measured series. The draw-in and the count-up
 * play while the card is the fan's centre card (projects.css, impact-count.tsx). */
function Impact({ project }: { project: Project }) {
  const stats = cardStatsOf(project.id);
  const graph = graphOf(WORK_CARD[project.id]?.chart ?? '');
  if (!stats.length || !graph) return null;
  return (
    <div className="wk-imp" role="group" aria-label={WORK_HEAD.stats(project.title)}>
      <svg className="wk-imp-g" viewBox={`0 0 ${GRAPH.w} ${GRAPH.h}`} aria-hidden="true" focusable="false">
        <path className="wk-imp-area" d={graph.area} />
        <path className="wk-imp-line" d={graph.line} pathLength={1} />
        <circle className="wk-imp-dot" cx={graph.end[0]} cy={graph.end[1]} r={2.6} />
      </svg>
      <ul className="wk-imp-nums">
        {stats.map(st => (
          <li key={st.key}>
            <b style={{ minWidth: `${fmt(st.n).length}ch` }}><ImpactCount value={st.n} /></b>
            <span>{st.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Commits across every repo: all.days is one point per day, so the total is their sum.
const ALL_DAYS = SERIES.get('all.days')?.points ?? [];
const ALL_TOTAL = ALL_DAYS.reduce((n, p) => n + p.y, 0);
const ALL_SINCE = ALL_DAYS.length
  ? new Date(`${ALL_DAYS[0].x}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  : '';
const ALL_STREAK = valueOf('all.streak');

/** The screenshot to show: the project's own, or Second Brain's once Andrew approves it. */
function imageOf(p: Project): ImageKey | null {
  if (p.image) return p.image;
  return APPROVALS.secondBrainShot && p.imageApproved ? p.imageApproved : null;
}

/** The picture: the capture, else the drawing. Null only for the island row, which has neither. */
function Media({ project, sizes }: { project: Project; sizes: string }) {
  const image = imageOf(project);
  if (image) return <Shot image={image} sizes={sizes} />;
  const Art = PROJECT_ART[project.id];
  return Art ? <Art /> : null;
}

// Blueberry's card picture: three phone captures standing in a sky window, cut off at the bottom
// like phones in a pocket. Decoration (alt=""): Pathway and Lesson are in the #phones section with
// their descriptions, and the caption carries the words. Home left PHONES when the gallery went
// down to six screens (Andrew 2026-10-20), so it comes from IMAGES, the same capture.
// Eager, with the default decoding: card 01 is the first card the fan shows, and lazy loading
// inside the transformed card left the centre phone a blank card for seconds after the fan came
// into view (verified 2026-10-20). The three files are about 40KB each and #phones above loads
// two of them anyway, so eager costs little extra.
const CARD_PHONES = [IMAGES.bbSiteHome, ...['Pathway', 'Lesson'].map(title => PHONES.shots.find(s => s.title === title)!)];

// The `!` after find(...) above is TypeScript's non-null assertion: "this is never undefined,
// trust me". It is not checked at run time.
function PhoneTrio() {
  return (
    <div className="wk-phones">
      {CARD_PHONES.map(shot => (
        <img key={shot.src} src={shot.src} width={shot.w} height={shot.h} alt="" draggable={false} />
      ))}
    </div>
  );
}

/** A card's face. Picture-led: number, kind, the picture in a small browser window with the
 * project's sticker on its corner, its measured impact where it has any, then the title. Text-led (the pipeline): number, kind, a big
 * title, and the pipeline's steps with their tool logos where the picture would be. */
function Card({ project }: { project: Project }) {
  const textLed = !imageOf(project) && project.id === 'studio';
  const Sticker = STICKER[project.id];
  // Impact is called as a plain function here, not rendered as <Impact />, so its result can be
  // tested: data-impact is set only when there is a block to show.
  const impactBlock = textLed ? null : Impact({ project });
  return (
    <div className="wk-fc ink-card" data-ground="paper" data-fill={FILL[project.id]} data-led={textLed ? 'text' : 'picture'} data-impact={impactBlock ? '' : undefined}>
      <div className="wk-fc-top">
        <span className="wk-num" aria-hidden="true">{project.num}</span>
        <span className="wk-fc-kind">{project.kind}{project.year ? ` / ${project.year}` : ''}</span>
      </div>
      {textLed ? (
        <div className="wk-fc-flow"><Pipeline /></div>
      ) : (
        <div className="wk-fc-pic">
          <div className="wk-window">
            <div className="wk-chrome" aria-hidden="true">
              <i /><i /><i />
              {project.url && <span className="wk-url">{project.url}</span>}
            </div>
            <div className="wk-media">
              {project.id === 'blueberry' ? <PhoneTrio /> : <Media project={project} sizes="(min-width: 700px) 340px, 70vw" />}
            </div>
          </div>
          {Sticker && <span className="wk-sticker"><Sticker /></span>}
        </div>
      )}
      {impactBlock}
      <h3 className="wk-fc-title">
        <a href={`#work-${project.id}`} draggable={false}><Letters text={project.title} /></a>
      </h3>
    </div>
  );
}

// The project's outbound links as pills: "see it live" in berry, source in light. Used by Caption.
function Links({ project }: { project: Project }) {
  if (!project.links.length) return null;
  return (
    <div className="row-actions wk-actions">
      {project.links.map(link => (
        <a
          key={link.href}
          className={link.kind === 'live' ? 'pill pill-berry press' : 'pill pill-light'}
          href={link.href}
          target="_blank"
          rel="noreferrer"
        >
          {link.kind === 'live' ? MICROCOPY.seeLive : MICROCOPY.source} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

/** The caption under the fan: the project's number, title, first line, its measured numbers and
 * its stack, then its links. Short enough that the fan and its words fit about one screen. Its
 * words rise in each time it is shown. The pipeline shows no chips: its card face is already its
 * stack (Python, SVG, ffmpeg with their logos), so the caption would say it twice. */
function Caption({ project }: { project: Project }) {
  const stats = statsOf(project.id);
  const chips = project.id === 'studio' ? [] : project.tags;
  const more: readonly string[] = project.lines.slice(1);
  return (
    <div className="wk-cap-in ink-card" data-ground="paper" data-stats={stats.length ? '' : undefined}>
      <span className="wk-cap-num" data-fill={FILL[project.id]} aria-hidden="true">{project.num}</span>
      <div className="wk-cap-text">
        <p className="wk-cap-title">{project.title}</p>
        <div className="wk-cap-body">
          <p className="wk-cap-line"><Words text={project.lines[0]} start={0} /></p>
          {/* The project's other lines, shown once the visitor asks (the More button below, or a
              click on the centre card; components/ui/project-fan.tsx holds the switch). */}
          {more.length > 0 && (
            <div className="wk-more" id={`work-more-${project.id}`}>
              {more.map(line => <p key={line} className="wk-cap-line">{line}</p>)}
            </div>
          )}
        </div>
        {stats.length > 0 && (
          <ul className="wk-stats" aria-label={WORK_HEAD.stats(project.title)}>
            {stats.map(st => (
              <li key={st.key}><b>{fmt(st.n)}</b> <span>{st.label}</span></li>
            ))}
          </ul>
        )}
        {chips.length > 0 && (
          <ul className="wk-chips" aria-label={WORK_HEAD.stack(project.title)}>
            {chips.map(tag => <li key={tag}><StackChip name={tag} item={false} className="wk-chip" /></li>)}
          </ul>
        )}
        <div className="wk-cap-foot">
          {more.length > 0 && (
            <button type="button" className="pill pill-light wk-more-btn" data-more aria-expanded="false" aria-controls={`work-more-${project.id}`}>
              <span className="wk-more-open">{WORK_HEAD.more}</span>
              <span className="wk-more-close">{WORK_HEAD.less}</span>
            </button>
          )}
          <Links project={project} />
          {project.id === 'blueberry' && (
            <div className="row-actions wk-actions">
              <a className="pill pill-light" href="#phones">{WORK_HEAD.bbPhones} <ArrowUp size={16} aria-hidden="true" /></a>
            </div>
          )}
          {project.note && <p className="wk-note">{project.note}</p>}
        </div>
      </div>
    </div>
  );
}

/** The skim list (2026-12-02, Andrew: "Add a one-line skim list of my projects"): every fan
 * project on one line, readable without touching the fan. The name links to the project's card
 * (#work-<id>, which project-fan.tsx turns into "bring that card round", as the cut text index
 * did); the arrow at the end is its live page, or its source where there is none, as the
 * caption's pills are. The number is read from lib/impact.json like the captions' numbers; a
 * project with no measured series simply has none. This brings back a text index of the
 * projects, which 2026-11-03 cut for repeating the cards' titles: Andrew asked for it by name,
 * and unlike that index each line now says what the project does and one number. */
function Skim() {
  return (
    <ol className="wk-skim" aria-label={WORK_SKIM.label}>
      {FAN.map(project => {
        const row = WORK_SKIM.rows[project.id];
        if (!row) return null;
        const stat = row.stat ? resolve([row.stat])[0] : undefined;
        const link = project.links.find(l => l.kind === 'live') ?? project.links[0];
        return (
          <li key={project.id} className="wk-skim-row">
            <span className="wk-skim-num" data-fill={FILL[project.id]} aria-hidden="true">{project.num}</span>
            <a className="wk-skim-name" href={`#work-${project.id}`}>{project.title}</a>
            <span className="wk-skim-what">{row.what}</span>
            <span className="wk-skim-stat">{stat && <><b>{fmt(stat.n)}</b> {stat.label}</>}</span>
            {link
              ? <a className="wk-skim-link" href={link.href} target="_blank" rel="noreferrer">{link.kind === 'live' ? MICROCOPY.seeLive : MICROCOPY.source}<ArrowUpRight size={15} aria-hidden="true" /></a>
              : <span className="wk-skim-link" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

// The carousel has no hover bubble and its centre card does not open a link (Andrew 2026-10-21:
// "Get rid of the hover icon thing during the carousel ... keep it the way it was"); the caption
// under the fan carries the project's links.
// One FanItem per project: an id, a label, and the card and caption as already-built JSX.
// Pattern: JSX is a value. `<Card project={project} />` can be stored in an object and passed as a
// prop; ProjectFan (a client component) places it without knowing what is inside.
const FAN_ITEMS: FanItem[] = FAN.map((project, i) => ({
  id: `work-${project.id}`,
  label: `${project.title}, ${WORK_HEAD.slideOf(i + 1, FAN.length)}`,
  card: <Card project={project} />,
  caption: <Caption project={project} />,
}));

// The section: the head (eyebrow, title, the commits strip), the skim list, then the fan.
export default function Projects() {
  return (
    <section {...sectionAttrs('work')} className="work" aria-labelledby="work-title">
      <div className="wk-head">
        <span className="eyebrow split" data-reveal><Letters text={WORK_HEAD.eyebrow} /></span>
        {/* A visible title again (Andrew 2026-11-19: "selected work should have a title"; it was
            removed 2026-10-06 and kept only for screen readers). */}
        <FlipHeading id="work-title" text={WORK_HEAD.label} fit={false} className="display wk-title" />
        {/* The commits-per-day strip, a wide card centred under the title (Andrew 2026-11-23), with
            the two numbers that belong to no single project inside it, one each side of the strip,
            and a button that opens it larger. */}
        {ALL_DAYS.length > 0 && (
          <CommitSkyline
            points={ALL_DAYS.map(d => ({ x: String(d.x), y: d.y }))}
            unit={WORK_HEAD.skyline.unit}
            title={WORK_HEAD.skyline.title}
            caption={WORK_HEAD.skyline.caption}
            lead={ALL_TOTAL > 0 && <p className="wk-all"><b>{fmt(ALL_TOTAL)}</b> <span>{WORK_HEAD.allRepos.commits(ALL_SINCE)}</span></p>}
            tail={ALL_STREAK !== null && <p className="wk-all"><b>{ALL_STREAK}</b> <span>{WORK_HEAD.allRepos.streak}</span></p>}
          />
        )}
      </div>

      {/* The skim list, under the head and over the fan */}
      <Skim />

      <ProjectFan items={FAN_ITEMS} name={WORK_HEAD.fan} prevLabel={WORK_HEAD.prev} nextLabel={WORK_HEAD.next} />
    </section>
  );
}
