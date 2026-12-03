# Andrew Liu — Personal Portfolio

A responsive portfolio with native scrolling and restrained, layered parallax. Built with React, TypeScript, Vinext, and Tailwind CSS. The production build exports static HTML, CSS, and JavaScript to `dist/client`.

## Development

Requires Node.js 22.13 or later.

```sh
npm ci
npm run dev
```

```sh
npm run build
```

## How it fits together

There is no hand-written `index.html` at the top. The page is written as React components in TypeScript (`.tsx`), and `npm run build` turns them into `dist/client/index.html` plus its CSS and JavaScript. That folder is what visitors download.

```
app/layout.tsx         the frame on every page: <html>, <head>, header, chat dock
  └─ app/page.tsx      the home page: lists the sections in order
       └─ app/sections/*.tsx   one file per section (hero, projects, contact…)
            └─ components/     reusable parts the sections share
lib/site.ts            the words and data (projects, jobs, links), kept out of the layout code
public/                copied into the build unchanged: images, favicon.svg, the résumé, CNAME
worker/                the backend: a Cloudflare Worker that answers the chat and contact form
island/                a separate game with its own index.html, copied to public/island on build
```

- **Frontend** is everything the browser runs: `app/`, `components/`, `lib/`, `public/`.
- **Backend** is `worker/`. The site itself is static files on GitHub Pages, so anything in it is public. The chat needs a secret API key, so the browser asks the Worker, and the Worker, which holds the key, asks the model.
- `.tsx` files with `'use client'` at the top run in the browser (buttons, animation). Files without it run once at build time and become plain HTML.
- `.md` files are Markdown, notes for people. `SITE-PLAN.md` is the design plan the code comments refer to. `DESIGN-RULES.md` is the usability rulebook (from UMD CMSC434) every visible change is checked against.
- `package.json` lists the libraries (`dependencies`) and the commands (`scripts`). `npm ci` installs exactly the versions in `package-lock.json`.

## Content

- `app/page.tsx`: the page, one day scrolled: the hero, Where to?, Blueberry on a phone, projects, the timeline, contact, the résumé and the island.
- `app/sections/`: one file per section. `components/site/island3d/` is the 3D island in the finale; `island/` is the standalone island game, copied to `public/island` at build time.
- `app/globals.css`: typography, colors, layouts, and responsive styles.
- `app/motion.tsx`: scroll-linked transforms with reduced-motion support.
- `public/andrew-liu-resume.pdf`: Andrew's supplied résumé.
- `.openai/hosting.json`: Sites project identity. No credentials are stored here.

## Publishing

Pushes to `main` run `.github/workflows/deploy.yml`, build the static site, and deploy it to GitHub Pages. The Pages source must be **GitHub Actions** in repository settings. `public/CNAME` preserves the custom domain `andliu.dev` in the generated output. The domain must point to GitHub Pages through its Cloudflare DNS settings.

The `CNAME` at the repository root is left over from when GitHub Pages served the branch directly (GitHub writes it when you set a custom domain in settings). The Actions deploy only publishes `dist/client`, so the root copy is not used; `public/CNAME` is the one that counts.

The chat and contact form run on the Worker in `worker/`, deployed separately with Wrangler (steps in `worker/wrangler.toml` and `worker/CONTACT.md`). The site build reads the Worker's address from `NEXT_PUBLIC_CHAT_URL`; without it, both stay off.

The `.openai/hosting.json` manifest also supports a separately published Sites preview using the same static build output.

## References and assets

Content was informed by Andrew's résumé and the six repositories linked from the site. The Blueberry game repository is described as its original home, following its status document; current development moved into Blueberry.

The mountain photograph and Blueberry interface capture were reused from Andrew's supplied local Blueberry project. The Second Brain network is an original explanatory SVG diagram, not an application screenshot. The site contains no third-party tracking. The contact form and chat send messages only to the site's own Worker.
