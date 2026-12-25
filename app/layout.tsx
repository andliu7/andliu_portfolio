import type { Metadata } from 'next';
import { Antic, Fira_Code, Karla } from 'next/font/google';
import { META, MICROCOPY } from '@/lib/site';
import { PREFS } from '@/components/site/handoffs';
import { Header } from '@/components/site/header';
import { Loader } from '@/components/site/loader';
import ChatDock from '@/components/chat/chat-dock';
import MascotSlot from '@/components/mascot/mascot-slot';
import HoverBubble from '@/components/site/hover-bubble';
import Review from '@/components/review/review';
import { KeySheet } from '@/components/site/key-sheet';
import { RV_FLAGS } from '@/components/review/flags';
import './globals.css';

// The root layout: the <html> and <body> shell around every route (/, /about, /draft). The
// framework renders it and passes the current route's page.tsx in as `children`. It loads the
// fonts, sets the <head> metadata, runs the BOOT script before first paint, and mounts what every
// page shares: the loader, the header, the chat dock, the mascot, the hover bubble and Review.
// A server component (explained in app/page.tsx); the pieces it mounts are client components.
// Importing a .css file, as above, is how a stylesheet gets onto the page: globals.css here for
// the whole site, and each section's own file from that section.

// Three voices (plan 3.1's two, plus Karla for reading, 2026-10-06):
//   Fira Code  display and labels: the big bold titles (700), eyebrows, captions, buttons
//   Karla      reading: body copy at 500 (Antic 400 was too thin to read in long runs)
//   Antic      the one keyword accent inside two-voice headings
// display: 'swap' shows the fallback at once, so the loader never waits on fonts; next/font adds a
// metric-matched fallback, so the swap barely moves anything.
// Each call returns an object whose `.variable` is a class name; put on <html> below, that class
// defines the CSS variable named here (--font-karla and so on), which app/globals.css reads.
const karla = Karla({ weight: ['400', '500', '700'], variable: '--font-karla', subsets: ['latin'], display: 'swap' });
const fira = Fira_Code({ weight: ['500', '600', '700'], variable: '--font-fira', subsets: ['latin'], display: 'swap' });
const antic = Antic({ weight: '400', variable: '--font-antic', subsets: ['latin'], display: 'swap' });

// Pattern: a server page or layout may export a constant named `metadata`; the framework turns it
// into the <title>, <meta> and <link> tags. A page's own metadata (app/about/page.tsx) is merged
// over this one. TypeScript: `name: Type = value` declares the type, like `Metadata metadata` in
// Java; `import type` at the top brings in a type only and adds no code to the bundle.
export const metadata: Metadata = {
  metadataBase: new URL('https://andliu.dev'),
  alternates: { canonical: '/' },
  title: META.title,
  description: META.description,
  // The tab icon is the AND/LIU mark (public/favicon.svg, letters drawn as Fredoka 700 paths, since
  // an SVG favicon cannot load a web font). The 32px PNG is for browsers without SVG favicons.
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/icon-32.png', type: 'image/png', sizes: '32x32' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  openGraph: { title: META.title, description: META.description, type: 'website', locale: 'en_US' },
};

// BOOT: runs in <head>, before first paint.
//  - html.js: JavaScript is on, so the hidden start states of reveals may apply.
//  - html[data-motion="reduced"]: from the stored Motion switch, else from the OS setting. Every
//    reduced-motion rule on the site reads this attribute, so the switch and the OS are one thing.
//  - html[data-mascot="off"]: the berry cursor is off. Off by default (Andrew 2026-11-12); it comes
//    on only for a visitor who switched it on in the menu (stored 'on').
//  - html[data-loader="skip"]: the URL has a hash, or the loader already played in this tab.
//    Storage reads are in try/catch; a throw means "not seen", so the loader shows.
//  - is-loaded after 9s regardless, in case nothing else ever sets it. It must come after the
//    loader's own latest lift (its 7s cap plus a 1.5s timer for a tab that gets no animation
//    frames, 8.5s): at 5s, as it was, a slow load started the hero's entrance and the deferred
//    canvases behind a sheet that was still up (2026-10-17).
//  - reveal-off after 6s if the director never started (its bundle failed): every hidden
//    [data-reveal] start state is gated on its absence, so the text can never stay invisible.
// It is a string of plain JavaScript, not code this file runs: RootLayout prints it into a
// <script> tag, so the browser runs it while parsing <head>, long before React loads. The ${...}
// parts are filled in on the server with the storage key names from components/site/handoffs.ts.
const BOOT = `(function(){var d=document.documentElement;d.classList.add('js');
var m=null;try{m=localStorage.getItem('${PREFS.motion}')}catch(e){}
var r=m==='reduced'||(m!=='full'&&window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
if(r)d.setAttribute('data-motion','reduced');
var k=null;try{k=localStorage.getItem('${PREFS.mascot}')}catch(e){}
if(k!=='on')d.setAttribute('data-mascot','off');
var s=false;try{s=!!sessionStorage.getItem('${PREFS.seen}')}catch(e){}
if(location.hash||s)d.setAttribute('data-loader','skip');
setTimeout(function(){d.classList.add('is-loaded')},9000);
setTimeout(function(){if(!d.classList.contains('motion-ready'))d.classList.add('reveal-off')},6000);})();`;

// TypeScript: `{ children }: Readonly<{ children: React.ReactNode }>` unpacks the one argument
// (the props object) and types it. ReactNode is "anything React can render"; Readonly only says
// the props are not to be reassigned.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: BOOT changes <html>'s classes and attributes before React
    // hydrates, and components/site/section-state.ts keeps changing data-section and data-ground
    // after.
    // The font variables live on <html> because globals.css reads them on :root.
    <html lang="en" className={`${karla.variable} ${fira.variable} ${antic.variable} ${RV_FLAGS}`} data-ground="paper" data-section="top" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: BOOT }} /></head>
      <body>
        <a className="skip-link" href="#main">{MICROCOPY.skip}</a>
        <Loader />
        <Header />
        <main id="main" tabIndex={-1}>{children}</main>
        <ChatDock />
        <MascotSlot />
        {/* The one hover bubble, for every picture marked data-bubble (components/site/hover-bubble.tsx) */}
        <HoverBubble />
        {/* The approved review proposals (components/review/), on for everyone since 2026-11-11:
            the day rail, the thumb bar and two small scroll effects. Their layouts are the rvf-
            classes on <html> above. */}
        <Review />
        {/* The keyboard cheat sheet, a hidden popover until ? or the menu's line shows it
            (components/site/key-sheet.tsx) */}
        <KeySheet />
      </body>
    </html>
  );
}
