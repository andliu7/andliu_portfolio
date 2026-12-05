# Andrew Liu: Personal Portfolio

A responsive, single-page portfolio that scrolls smoothly (Lenis) with scroll-driven reveals and motion (GSAP). Built with React, TypeScript, Vinext, and Tailwind CSS. The production build exports static HTML, CSS, and JavaScript to `dist/client`.

## Development

Requires Node.js 22.13 or later.

```sh
npm ci
npm run dev
```

```sh
npm run build
```

Both commands first run `scripts/copy-island.mjs`, which copies the island game into `public/island`.

Checks, all run by hand (none of them runs in the deploy):

```sh
npx tsc --noEmit -p .
node --experimental-strip-types --test worker/*.test.mjs lib/dictation.test.mjs
node --experimental-strip-types --test components/chat/sse.test.ts components/chat/fallback.test.ts
node scripts/check-text.mjs
```

Performance, also by hand, after `npm run build` (both need a local Chrome):

```sh
node scripts/perf-measure.mjs
node scripts/perf-profile.mjs
```

## How it fits together

There is no hand-written `index.html` at the top. The page is written as React components in TypeScript (`.tsx`), and `npm run build` turns them into `dist/client/index.html` plus its CSS and JavaScript. That folder is what visitors download.

```
app/layout.tsx         the frame on every page: <html>, <head>, loader, header, chat dock
  └─ app/page.tsx      the home page: lists the sections in order
       └─ app/sections/*.tsx   one file per section (hero, projects, contact…)
            └─ components/     reusable parts the sections share
app/motion.tsx         starts the smooth scroll and the reveals once the page is in the browser
lib/site.ts            the words and data (projects, jobs, links), kept out of the layout code
public/                copied into the build unchanged: images, video, favicon.svg, the résumé, CNAME
worker/                the backend: a Cloudflare Worker that answers the chat and contact form
scripts/               build and capture scripts, run with node
island/                a separate game with its own index.html, copied to public/island on build
```

- **Frontend** is everything the browser runs: `app/`, `components/`, `lib/`, `public/`.
- **Backend** is `worker/`. The site itself is static files on GitHub Pages, so anything in it is public. The chat needs a secret API key, so the browser asks the Worker, and the Worker, which holds the key, asks the model.
- `.tsx` files with `'use client'` at the top run in the browser (buttons, animation). Files without it run once at build time and become plain HTML.
- A section is often two files: `name.tsx` (the HTML, built once) and `name.client.tsx` (the part that needs the browser), plus `name.css`.
- Imports that start with `@/` count from the repository root (`tsconfig.json`, `paths`), so `@/lib/site` is `lib/site.ts` from anywhere.
- `.md` files are Markdown, notes for people. `SITE-PLAN.md` is the design plan the code comments refer to. `DESIGN-RULES.md` is the usability rulebook (from UMD CMSC434) every visible change is checked against.
- `package.json` lists the libraries (`dependencies`) and the commands (`scripts`). `npm ci` installs exactly the versions in `package-lock.json`.

## How a request flows

What happens between typing `andliu.dev` and seeing the page:

1. **DNS.** `andliu.dev` points at GitHub Pages (through Cloudflare DNS). `public/CNAME` tells Pages which domain the site answers to.
2. **HTML.** Pages serves `dist/client/index.html`. It already holds every section's real text, because `app/layout.tsx`, `app/page.tsx` and the server parts of each section were rendered at build time. The page reads with JavaScript off.
3. **Before first paint.** A small inline script in `<head>` (BOOT, in `app/layout.tsx`) sets attributes on `<html>`, including `data-motion="reduced"` when the visitor's system or stored choice asks for less motion. CSS (`app/globals.css` plus each section's own file) styles the page.
4. **Hydration.** The JavaScript bundles load and React attaches to the HTML that is already there, so the `'use client'` components start working: the loader counts up and lifts (`components/site/loader.tsx`), the header and menu respond, and each section's client file starts its own motion.
5. **Motion.** `app/motion.tsx` runs in the browser only. It starts Lenis (smooth scrolling), ties it to GSAP's ScrollTrigger, reveals blocks the first time they scroll into view, and tracks which section is current so the header can follow. Under reduced motion it starts no Lenis and no reveals; the page scrolls natively and every block is simply there.
6. **Heavy pieces arrive late.** The chat panel, the cursor mascot and the two commit charts are separate downloads, fetched only when needed (`dynamic` / `lazy` imports). The lava gradient and the commit strip mount only when they come near the viewport (`components/site/near-viewport.tsx`).
7. **Chat.** `components/chat/chat-panel.tsx` POSTs the conversation to the Worker (`NEXT_PUBLIC_CHAT_URL`, baked in at build time). `worker/chat.js` hands it to `worker/handler.js`, which checks the origin and rate limit, calls the model with the secret key, and streams the answer back as Server-Sent Events. `components/chat/sse.ts` parses the stream. With no Worker address, or when the request fails, `components/chat/fallback.ts` answers from `lib/site.ts`.
8. **Contact form.** `components/site/contact-form.tsx` POSTs to the same Worker's `/contact` route. `worker/contact.js` validates it, applies the rate limits and sends one email through Resend. With no Worker address the form opens the visitor's mail app with the letter filled in.
9. **The island.** The last section plays a filmed reel (`public/media/island/island-reel.*`). Its link opens `/island/index.html`, the standalone game, which is plain JavaScript modules and no part of the React app.

## Content

- `app/page.tsx`: the page, one day scrolled, in this order: the hero, Where to?, Blueberry on a phone, projects, the experience timeline, contact, the résumé and the island, then the footer.
- `app/sections/`: one file per section, each with its own CSS. `island/` is the standalone island game, copied to `public/island` at build time.
- The island finale is a filmed reel, not live 3D: `components/site/closing/island-door.tsx` plays `public/media/island/island-reel.*`, which `scripts/capture-island.mjs` records from the real game. `components/site/island3d/` is the earlier live 3D island; nothing imports it now.
- `lib/site.ts`: every word, link and image path the site shows. Sections import from it and do not type copy inline.
- `app/globals.css`: typography, colors, layouts, and responsive styles.
- `app/motion.tsx`: the motion director. Lenis smooth scroll, GSAP reveals and section tracking, all skipped under reduced motion.
- `public/andrew-liu-resume.pdf`: Andrew's supplied résumé.
- `.openai/hosting.json`: Sites project identity. No credentials are stored here.

## File map

One line per file or folder, in reading order. "Unused" means nothing imports it at the moment; the file is kept, not deleted.

### The frame

- `app/layout.tsx`: the `<html>` and `<body>` shell around every route. Loads fonts, sets metadata, runs the BOOT script, mounts the loader, header, chat dock, mascot, hover bubble and Review.
- `app/globals.css`: the site-wide stylesheet: color and type tokens, buttons (`.pill`), cards (`.ink-card`), shared rules.
- `app/page.tsx`: the home page. Lists the sections in order; start here to find any section.
- `app/motion.tsx`: the motion director (Lenis, reveals, section state, in-page link handling). Renders nothing.
- `app/smooth.ts`: holds the one Lenis instance so other files can scroll or freeze the page.
- `app/about/page.tsx`: the `/about` route. A stub that prints the About copy as plain HTML.
- `app/draft/page.tsx`: the `/draft` route. A second version of the hero kept for comparison; not linked from anywhere.

### Mounted by the layout (on every page)

- `components/site/loader.tsx`: the 0 to 100 loading sheet.
- `components/site/header.tsx`: the fixed header. Uses `mark.tsx` (the AND/LIU mark), `chip-marquee.tsx` (+ `.css`, the degree chip) and `menu.tsx` (the full-screen menu, with `switch.tsx` for the Motion switch and `portrait.tsx` for the photo).
- `components/chat/`: the chat. `chat-dock.tsx` (launcher and open/close state), `chat-panel.tsx` (the conversation, loaded on demand), `chat-berry.tsx` (the berry icon), `sse.ts` (stream parser), `fallback.ts` (offline answers), `copy.ts` (two labels), `chat.css`, `*.test.ts` and `fixtures/` (tests and recorded streams).
- `components/mascot/`: the berry cursor. `mascot-slot.tsx` decides whether to load it, `mascot.tsx` draws it, `mascot.css`.
- `components/site/hover-bubble.tsx` (+ `.css`): the round label that follows the mouse over pictures.
- `components/review/`: what is left of a design review layer. `review.tsx`, `flags.ts` (classes the layout puts on `<html>`), `review.css`.

### The sections, in page order

1. **Hero**: `app/sections/hero.tsx`, `hero.client.tsx`, `hero.css`, `hero-photo.css`.
   - `components/ui/cloudscape.tsx`: the WebGL cloud sky behind it.
   - `components/site/hero-objects/`: the four cartoon objects around the name.
   - `components/site/marquee.tsx`, `components/site/umd/umd-badge.tsx`, `components/site/chip-marquee.tsx`.
2. **Where to? (contents)**: `app/sections/contents.tsx`, `contents.client.tsx`, `contents-icons.tsx`, `contents.css`.
   - `components/ui/flow-button.tsx` (+ `.css`): the big call-to-action button.
   - `components/site/tilt-frame.tsx`, `components/site/umd/maryland-icon.tsx`.
3. **Blueberry on a phone**: `app/sections/phones.tsx`, `phones.client.tsx`, `phones.css`. Screens come from `public/work/blueberry-phone/`.
4. **Projects**: `app/sections/projects.tsx`, `projects.css`.
   - `components/ui/project-fan.tsx`: the fan of project cards.
   - `components/site/work/`: `commit-skyline.tsx` (+ `.css`, the commits card and its popup), `impact-count.tsx` (count-up numbers), `shot.tsx` and `loop-video.tsx` (screenshots and looping video), `art.tsx` and `pipeline.tsx` (+ `.css`, drawn illustrations), `logos.tsx` (tool logos), `rise.tsx` (letter-by-letter entrances).
   - `components/ui/contribution-skyline.tsx` (+ `.css`): the flat commit strip. `components/ui/contribution-skycity.tsx` (+ `.css`): the 3D version in the popup.
   - `components/site/stack-logos.tsx` (+ `.css`), `components/site/stickers/` (flat sticker art).
   - `lib/impact.json`: the measured numbers, written by `scripts/impact-data.mjs`.
5. **Experience**: `app/sections/experience.tsx`, `experience.umd.tsx` (the UMD stop), `experience.css`.
   - `components/site/use-horizontal-scroll.ts`: vertical scroll drives the horizontal strip. `card-swing.ts`: the cards swing from their pegs. `strip-autoplay.tsx` (+ `.css`) and `strip-scrub.tsx`: the auto-play button and the draggable progress bar.
   - `components/site/umd/`: `flag.tsx`, `lava-card.tsx` (uses `components/ui/animated-gradient.tsx`, a WebGL gradient), `sweaty-terrapin.tsx` and `terrapin.tsx` (+ `.css`).
   - `components/site/closing/stickers.tsx` (+ `.css`): extra stickers.
6. **Contact**: `app/sections/contact.tsx`, `contact.css`, `app/copy-email.tsx` (the copy button).
   - `components/site/contact-form.tsx` (+ `.css`): the letter form. Uses `signature-pad.tsx` (+ `.css`), `use-dictation.ts` with `lib/dictation.ts` (speech to tidy text), `components/ui/thinking-indicator.tsx` (the sending state) and `open-letter.tsx` (the "open the letter" event).
   - `components/ui/flip-links.tsx`, `components/site/social-button.tsx` (+ `.css`), `components/site/stack-band.tsx` (+ `.css`, the sliding stack logos, built on `components/ui/infinite-slider.tsx` + `.css`).
7. **Résumé**: `app/sections/resume.tsx`, `resume.client.tsx` (opens the PDF in `components/ui/dialog.tsx`), `resume.css`.
8. **Island**: `app/sections/island.tsx`, `island.css`.
   - `components/site/closing/island-door.tsx`: plays the reel and asks before leaving for the game (`components/ui/alert-dialog.tsx`).
9. **Footer and ground**: `components/site/footer.tsx` (+ `.css`) with `components/site/flame/` (a WebGL flame: `flame.tsx`, `flame-shader.ts`, `flame.css`); `components/site/ground.tsx` (+ `.css`), the one backdrop behind every section, with `contour-bg.tsx` (+ `.css`) and `after-load.tsx`.

### Shared pieces

- `components/site/flip-heading.tsx`: every section's display heading. `type.tsx`: display type helpers. `pill-faces.tsx`: the two faces of a pill button.
- `components/ui/text-block-animation.tsx`: the block-wipe text reveal used by headings and eyebrows.
- `components/site/section-state.ts`: the one writer of `html[data-section]` and `html[data-ground]`. `jump.ts`: long in-page jumps. `handoffs.ts`: names of the events and attributes files share.
- `components/site/near-viewport.tsx`: mounts heavy things only near the screen.
- `components/site/use-reduced-motion.ts`, `use-fine-pointer.ts`: hooks for the Motion setting and for "has a mouse".
- `components/ui/button.tsx`, `dialog.tsx`, `alert-dialog.tsx`: shadcn/ui parts on Base UI (`components.json` is the shadcn config).
- `components/ui/gradient-backgrounds.tsx`: a gradient layer, used by `/about` only.
- `lib/utils.ts`: `cn()`, the class-name joiner the `components/ui` files use.

### Unused at the moment (kept, not deleted)

- `components/site/island3d/` (`island-stage.tsx`, `island-scene.tsx`, `island-shading.ts`, `landmarks.ts`, `town-layout.ts`): the earlier live 3D island, replaced by the reel.
- `components/site/corner-stickers/` (`corner-stickers.tsx`, `.css`): corner stickers, imported by nothing.
- `components/ui/morph-gallery.tsx`: a WebGL photo gallery, imported by nothing.
- `hooks/use-mobile.ts`: a `useIsMobile` hook, imported by nothing.
- `CINEMATIC-PHONE.md`: notes for an earlier phone section.

### Data

- `lib/site.ts`: all copy, links, the section table (`SECTIONS`) and the image registry (`IMAGES`). Also read by `scripts/build-system-prompt.mjs` to write the chatbot's facts.
- `lib/impact.json`: generated numbers. Do not edit by hand.
- `lib/dictation.ts`, `lib/dictation.test.mjs`: cleanup of dictated speech, and its tests.

### Worker (`worker/`)

- `chat.js`: the entry file (`wrangler.toml`, `main`). Sends `POST /contact` to `contact.js` and everything else to `handler.js`.
- `handler.js`: the chat route. Checks origin, rate limit and message shape, calls the model, streams the answer back.
- `contact.js`: the contact form's mailer, with its rate limits and daily cap.
- `prompt-header.txt`: the hand-written rules for the chatbot. `system-prompt.txt`: generated from it and `lib/site.ts` by `scripts/build-system-prompt.mjs`.
- `chat.test.mjs`, `contact.test.mjs`: tests. `wrangler.toml`: Worker config. `CONTACT.md`: contact form setup.

### Scripts (`scripts/`)

- `copy-island.mjs`: copies `island/index.html` and `island/src` into `public/island`. The only script npm runs (first step of `dev` and `build`).
- `build-system-prompt.mjs`: writes `worker/system-prompt.txt` from `lib/site.ts`. Run by hand before a Worker deploy.
- `check-text.mjs`: the copy and content guard. Run by hand.
- `impact-data.mjs`: derives the measured numbers and writes `lib/impact.json`. Run by hand.
- `capture.mjs`: takes the project screenshots in `public/images/work`. Run by hand.
- `capture-blueberry-phone.mjs`: takes the phone screens in `public/work/blueberry-phone`. Run by hand.
- `capture-island.mjs`: films the island game and encodes `public/media/island/island-reel.*`. Run by hand.
- `perf-measure.mjs`: serves `dist/client` on a local port and reports load timings, long tasks and scroll frame times in headless Chrome under three device profiles. Run by hand after `npm run build`.
- `perf-profile.mjs`: takes a CPU profile of the first five seconds of the built page and lists which built chunks the main thread spent time in. Run by hand after `npm run build`.

### Public (`public/`)

- `CNAME`, `.nojekyll`, `favicon.svg`, `icon-32.png`, `apple-touch-icon.png`, `andrew-liu-resume.pdf`.
- `images/me` (portraits), `images/photo`, `images/resume` (page one as an image), `images/umd` (logos), `images/work` (project screenshots).
- `media/island` (the reel and stills), `media/work` (looping project videos), `work/blueberry-phone` (phone screens).
- `public/island/` is not in git: `scripts/copy-island.mjs` creates it.

### Island (`island/`)

- `index.html` and `src/`: the standalone game, plain JavaScript modules. `src/main.js` starts it; folders are `core` (loop, physics, input, sound), `world` (map, houses, trees), `player`, `interiors`, `games`, `space`, `ui`, `data`.
- `CONTRACT.md`, `SPACE.md`: the game's own notes. `_ref/` and `_test/`: working files, never shipped.

### Root

- `package.json`, `package-lock.json`: libraries and commands.
- `vite.config.ts`: the build tool's config. `next.config.ts`: `output: 'export'`, the static export switch. `tsconfig.json`: TypeScript settings and the `@/` path.
- `.oxlintrc.json`, `.oxfmtrc.json`: linter and formatter settings. `components.json`: shadcn config.
- `.github/workflows/deploy.yml`: the build and deploy to GitHub Pages.
- `SITE-PLAN.md`, `DESIGN-RULES.md`: the plan and the usability rules. `CNAME`: unused leftover (see Publishing).
- `.openai/hosting.json`: Sites project identity.

## Publishing

Pushes to `main` run `.github/workflows/deploy.yml`, build the static site, and deploy it to GitHub Pages. The Pages source must be **GitHub Actions** in repository settings. `public/CNAME` preserves the custom domain `andliu.dev` in the generated output. The domain must point to GitHub Pages through its Cloudflare DNS settings.

The `CNAME` at the repository root is left over from when GitHub Pages served the branch directly (GitHub writes it when you set a custom domain in settings). The Actions deploy only publishes `dist/client`, so the root copy is not used; `public/CNAME` is the one that counts.

The chat and contact form run on the Worker in `worker/`, deployed separately with Wrangler (steps in `worker/wrangler.toml` and `worker/CONTACT.md`). The site build reads the Worker's address from `NEXT_PUBLIC_CHAT_URL`. Without it the live versions stay off: the chat answers from its built-in fallback (`components/chat/fallback.ts`) and the contact form hands the letter to the visitor's own mail app.

The `.openai/hosting.json` manifest also supports a separately published Sites preview using the same static build output.

## References and assets

Content was informed by Andrew's résumé and the six repositories linked from the site. The Blueberry game repository is described as its original home, following its status document; current development moved into Blueberry.

The mountain photograph and Blueberry interface capture were reused from Andrew's supplied local Blueberry project. The Second Brain network is an original explanatory SVG diagram, not an application screenshot. The site contains no third-party tracking. The contact form and chat send messages only to the site's own Worker.
