import { Play } from 'lucide-react';
import { ISLAND, MICROCOPY, sectionAttrs } from '@/lib/site';
import { IslandDoor, IslandReel } from '@/components/site/closing/island-door';
import './island.css';

// The island finale, the page's last section, at deep night (rebuilt 2026-11-03, "one day,
// scrolled"). No window, no panel: the title, the tagline and "Go to the game?" (a plain link to
// the game's own page, ISLAND.src) stand straight on the night sky, beside the island itself, a
// looping reel filmed from the game. The reel is a link too, but it asks "Head to the island?" first (IslandDoor). The stars behind
// this section belong to the shared sky, not to this file. After this comes only the site footer,
// which the page slides up off. Off the clock (the evening reel) left the page on 2026-11-03.
// 2026-12-02: the 3D diorama is gone. Andrew: "the resume island still doesn't look right ... the
// glow of the water, the glow of the trees, the clunkiness of the trees ... the rendering takes too
// long". In its place a reel filmed from the game itself (IslandReel, scripts/capture-island.mjs),
// so three.js no longer loads on this page. The landmark name buttons went with the scene; a
// caption naming each shot stands in for them.
// A server component: the door and the reel are the client pieces inside it.
// Used by: app/page.tsx. Uses: IslandDoor and IslandReel (components/site/closing/island-door.tsx),
// ISLAND in lib/site.ts, island.css (il- classes).

export default function Island() {
  return (
    <section {...sectionAttrs('island')} className="island" aria-labelledby="island-title">
      <div className="il-wrap">
        <div className="il-text">
          <span className="eyebrow">{ISLAND.eyebrow}</span>
          <h2 id="island-title" className="display il-title">
            <span className="fit-line">{ISLAND.titleTop}</span>
            <span className="fit-line il-kw">{ISLAND.titleBottom}</span>
          </h2>
          <p className="il-tagline">{ISLAND.tagline}</p>
        </div>
        <div className="il-island">
          <IslandDoor label={ISLAND.door}>
            <IslandReel />
          </IslandDoor>
        </div>
        <div className="il-go-row">
          <a className="pill pill-light pill-big il-go" href={ISLAND.src}>
            <Play size={18} aria-hidden="true" /> {MICROCOPY.prompt}
          </a>
        </div>
      </div>
    </section>
  );
}
