import Motion from './motion';
import Hero from './sections/hero';
import Contents from './sections/contents';
import Phones from './sections/phones';
import Projects from './sections/projects';
import Experience from './sections/experience';
import Island from './sections/island';
import Contact from './sections/contact';
import Resume from './sections/resume';
import { SiteFooter } from '@/components/site/footer';
import Ground from '@/components/site/ground';
import { NextUp } from '@/components/site/next-up';

// The landing page (SITE-PLAN.md 1.1): the director, then the sections in SECTIONS order
// (lib/site.ts), then the one site footer, which the page slides up off (components/site/footer.tsx). Each section is its own file under app/sections/ with its own CSS, so pieces
// can be built and debugged one at a time. This file is a server component: plain HTML with the
// real copy, readable with JavaScript off; motion layers on after hydration.
// Rendered inside app/layout.tsx, which passes this page in as its `children`.
//
// Pattern: server and client components. A file with no 'use client' on its first line is a server
// component: its function runs on the server (or at build time) and only its HTML is sent, so it
// cannot use state, effects or event handlers. A file that starts with 'use client' also runs in
// the browser, where React "hydrates" it: attaches its handlers and effects to that HTML. A server
// component may render client ones (Motion below is one), which is how the two halves meet.
// Pattern: the file's place is its URL. app/page.tsx is "/", app/about/page.tsx is "/about", and
// the framework renders whatever function the file marks `export default`.

export default function Home() {
  return (
    // Pattern: <> ... </> is a fragment. A component returns one element, and a fragment groups
    // several without adding a wrapper <div> to the page.
    <>
      <Motion />
      <Hero />
      {/* After every section but the hero (its scroll arrow does the job), a zero-height "next up"
          pill: where you are in the page and a link to the section below; three closing links after
          the island (components/site/next-up.tsx). Its `after` is the id of the section above it. */}
      {/* "From flashcards to a platform" (the Blueberry chapter) is cut and "Where to?" is back (Andrew 2026-10-29); Blueberry lives on in the phones and the work list */}
      <Contents />
      <NextUp after="contents" />
      <Phones />
      <NextUp after="phones" />
      <Projects />
      <NextUp after="work" />
      {/* Measured impact and the stack strip live in the project captions now (2026-11-03, "one
          day, scrolled"): each project shows its own numbers and its own stack, said once. */}
      <Experience />
      <NextUp after="experience" />
      <Contact />
      <Resume />
      <NextUp after="resume" />
      <Island />
      <NextUp after="island" />
      <SiteFooter />
      {/* The one ground under every section, hero to footer (components/site/ground.tsx). After the
          footer in the page so it paints over the footer's sticky layer and under everything else. */}
      <Ground />
    </>
  );
}
