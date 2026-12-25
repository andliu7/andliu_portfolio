// Every word the site shows, in one file. Sections import from here and never inline copy
// (scripts/check-text.mjs enforces it). SITE-PLAN.md 2.4 is the contract for this file.
//
// Source tags, one per string, in a trailing comment:
//   [Z <id>]  island/src/data/zones.js, that zone (a source only; zone names are never shown)
//   [P]       the previous app/page.tsx
//   [R]       public/andrew-liu-resume.pdf
//   [S]       grignard/grignard-app-source/src/data/site.ts (Blueberry's own copy)
//   [B]       a real card from Blueberry's decks, via lib/bb-deck.json (that file is gone from the repo)
//   [D]       a number derived from disk and git by scripts/impact-data.mjs (lib/impact.json)
//   [plan]    a structural value from SITE-PLAN.md (ids, budgets, paths), not visitor copy
//   [UI]      a label from the MICROCOPY table, which Andrew signs off (APPROVALS.microcopy)
//
// This file has no imports on purpose: scripts/build-system-prompt.mjs transpiles it on its own
// and builds the chatbot's system prompt from it, so it must stand alone.
//
// How to read it: this is the site's data file, much like a Python module of constants or a Java
// class of `static final` fields. It holds no layout and almost no logic. Each `export const` is
// one block of copy, and the note over it says which section or component reads it.
// Used by: the sections under app/sections/, app/layout.tsx, app/motion.tsx, app/about/page.tsx,
// app/draft/page.tsx, most of components/site/, components/chat/ and
// components/ui/gradient-backgrounds.tsx, all through `import { NAME } from '@/lib/site'`.
// Outside the browser: scripts/build-system-prompt.mjs and scripts/check-text.mjs load the whole
// file, and worker/chat.js imports EMAIL straight from it.
// "The prompt builder" in the notes below is scripts/build-system-prompt.mjs, which turns these
// constants into worker/system-prompt.txt, the facts the chatbot is allowed to know.
// Numbers like 4.1 and 4.4 are section numbers in SITE-PLAN.md.
//
// TypeScript: `export` makes a name importable from other files; a name without it (BB_LIVE,
// titleCase, PHONE_SHOT) is private to this file. An `export type` line is a type only: the
// compiler checks it and then erases it, so it adds nothing to the JavaScript the browser gets.

// ---------------------------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------------------------

// The four addresses. EMAIL: worker/chat.js imports it, the prompt builder prints it, and CONTACT
// and FOOTER_SKIP below reuse it. GITHUB and LINKEDIN: components/site/menu.tsx and
// components/site/social-button.tsx. RESUME (the PDF's path under public/): the contact and
// résumé sections, the header and the footer.
export const EMAIL = 'zeus.andrewliu@gmail.com'; // [P][R][Z contact]
export const GITHUB = 'https://github.com/andliu7'; // [P][R][S][Z]
export const LINKEDIN = 'https://www.linkedin.com/in/andrew-liu-06154225b/'; // [P][S]
export const RESUME = '/andrew-liu-resume.pdf'; // [P][Z contact]

// Blueberry's live address, private to this file; the exports below build their links from it.
// TypeScript: backticks make a template string, and `${BB_LIVE}#/app` drops the value in, the
// same as a Python f-string.
const BB_LIVE = 'https://andliu7.github.io/blueberry/'; // [P][S][Z blueberry]
// Blueberry's addresses. Read by components/chat/chat-panel.tsx and the prompt builder.
// TypeScript: `as const` after a literal (see the closing line) freezes it for the type checker:
// every field becomes read-only and keeps its exact value as its type ('live', not just string),
// a little like declaring a whole object `final` in Java. It changes nothing at run time. Nearly
// every block in this file ends with it.
export const BLUEBERRY = {
  live: BB_LIVE,
  source: 'https://github.com/andliu7/blueberry', // [P][S][Z blueberry]
  routes: {
    app: `${BB_LIVE}#/app`, // [S] TRAINER_URL
    pathway: `${BB_LIVE}#/app/pathway`, // [S] the game's own routes live under #/app
    trainer: `${BB_LIVE}#/app/trainer`, // [plan 2.6]
    lessons: `${BB_LIVE}#/lessons`, // [P]
    decks: `${BB_LIVE}#/study-decks`, // [P]
  },
} as const;

// ---------------------------------------------------------------------------------------------
// Andrew's title at Blueberry (plan A13). This line is the ONLY place the words appear: change
// it here and the hero, the ticket, the chapter eyebrow, the work index, the experience row and
// the chatbot all follow. scripts/check-text.mjs fails if the title is typed anywhere else.
// ---------------------------------------------------------------------------------------------

// No component imports it directly: they read the constants below that are built from it (TICKET,
// PROJECTS, JOBS, CHAT_FALLBACK). The prompt builder reads it, and scripts/check-text.mjs checks
// that it is typed only here.
export const BLUEBERRY_TITLE = 'Founder and product lead'; // [P]

// Used only inside this file (IDENTITY.short and CHAT_FALLBACK); nothing imports it.
/** The part before " and ", for the short identity line. */
export const BLUEBERRY_ROLE = BLUEBERRY_TITLE.split(' and ')[0]; // derived

// Private helper; its one caller is JOBS below (the Blueberry role).
// Pattern: `word => ...` is an arrow function, the same idea as a Python lambda, and .map() does
// the work of a list comprehension.
/** "word word and word" to "Word Word and Word", capitalising after a hyphen too. */
function titleCase(text: string): string {
  return text.split(' ').map(word => (
    word === 'and' ? word : word.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('-')
  )).join(' ');
}

// ---------------------------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------------------------

// Who he is, in short lines. Read by app/sections/hero.tsx, app/about/page.tsx,
// components/chat/chat-panel.tsx, components/site/portrait.tsx and the prompt builder. META,
// HERO_BAR, MARK, EDUCATION and UMD below are built from it.
export const IDENTITY = {
  name: 'Andrew Liu', // [P][R]
  first: 'ANDREW', // [P]
  last: 'LIU', // [P]
  // Pre-dental is off the page (Andrew 2026-11-23: after a run of rejections it read as a lack of
  // focus; it stays on the résumé PDF). The chat still answers it when someone asks (`tagline`, `why`
  // and CHAT_FALLBACK's dental rule); nothing else on the site brings it up.
  degree: 'B.S. Computer Science', // [R][Z umd]
  school: 'University of Maryland, College Park', // [R]
  schoolShort: 'UMD', // [P]
  expected: 'Expected May 2027', // [R][Z umd]
  based: 'Frederick, MD', // [R]
  line: 'I build tools that make complicated ideas easier to understand, for people I actually know.', // [P]
  tagline: 'Future dentist, current builder.', // [Z clinic]
  why: 'Computer science and the pre-dental track keep asking the same question: how does a hard idea become something someone else can use?', // [Z clinic]
  short: `Computer science at UMD. ${BLUEBERRY_ROLE} of Blueberry.`, // [P][R] derived from BLUEBERRY_TITLE
} as const;

// Page metadata (layout.tsx). Built only from the identity lines above.
export const META = {
  title: 'Andrew Liu', // [P]
  description: `${IDENTITY.line} ${IDENTITY.short}`, // [P][R]
} as const;

// ---------------------------------------------------------------------------------------------
// Landing sections, in page order
// ---------------------------------------------------------------------------------------------

// 4.1 Hero
// Read by app/sections/hero.tsx, components/site/header.tsx and
// components/site/hero-objects/hero-objects.tsx.
export const HERO = {
  chip: 'B.S. Computer Science | UMD 2027', // [R] pre-dental dropped 2026-11-23; Andrew's wording 2026-10-06 (B.S. instead of "Major"); 2026-10-28: UMD 2027, no month and no @, then the UMD logo
  first: 'ANDREW', // [P]
  last: 'LIU', // [P]
  // His surname in Chinese, the face LIU flips to under the pointer (Andrew 2026-10-06). Simplified;
  // swap for the traditional '劉' here if he prefers (the hero's font link loads both).
  lastZh: '刘', // [Andrew 2026-10-06 via lead]
  // The photo hero's words (Andrew 2026-10-21: "Hi, my name is Andrew Liu," with the software
  // engineer part bigger), picked on /draft
  hi: 'Hi, my name is', // [Andrew 2026-10-21] (needs sign-off)
  comma: ',', // [Andrew 2026-10-21] "Andrew Liu," keeps its comma (needs sign-off)
  role: 'SOFTWARE ENGINEER', // [Andrew 2026-10-21] (needs sign-off)
  down: 'Scroll down', // [Andrew 2026-10-28] the down arrow's accessible name; it shows the role, not these words
  // The four cartoon objects around the name, each a link to its project (labels are PROJECTS titles)
  objects: {
    pencil: { label: 'Focus Family Guide', href: '#work-guide' }, // [P] PROJECTS guide
    laptop: { label: 'Second Brain', href: '#work-brain' }, // [R] PROJECTS brain
    phone: { label: 'Blueberry', href: '#blueberry' }, // [P] PROJECTS blueberry, the game lives inside it
    card: { label: 'Flashcards', href: '#work-flashcards' }, // [R] PROJECTS flashcards
  },
} as const;

// 4.1 The hero's tilted marquee bar: short true facts, one line each. First person and a little
// more of him since 2026-11-23 (Andrew: "the marquee can be more personalized too"): the same
// résumé facts said the way he would say them, plus where he is from and what he does off the
// clock. Nothing new is claimed; each line restates one elsewhere in this file (needs sign-off).
// Read by app/sections/hero.tsx.
export const HERO_BAR = [
  `${IDENTITY.degree}, ${IDENTITY.schoolShort} 2027`, // [R] derived from IDENTITY; no month (Andrew 2026-10-28)
  'Blueberry started as flashcards for my classmates', // [P] BLUEBERRY_CHAPTER.story
  'I wrote the Browser Use guides 200+ contributors use', // [R] Minnodi line
  'My SAT students went up 100 to 300 points', // [R] Education One line
  'Mentoring 25+ students at KCM ← (Kharis Campus Ministry, see timeline!)', // [R] Kharis line; KCM spelled out once here, explained in JOBS kcm [Andrew 2026-10-17]
  'Frederick, MD to College Park', // [R] IDENTITY.based and the school's town
  'Lifting with the UMD Barbell Club', // [Andrew 2026-10-06] EVENING gym
  'Cooking for a table full of people', // [P] OFF_CLOCK: "A kitchen, and people at the table."
] as const;

// 4.1 The caution boxes mixed into the hero's cream bar between the HERO_BAR facts (Andrew
// 2026-10-07: "give the white marquee a caution border and include the try catch and warning and
// the schedule the interview and shorten the recruiters one to just may cause interviews"). Set
// in caps; `code: true` keeps a line's own case, because it is code. All [UI], his wording.
// Read by app/sections/hero.tsx.
export const HERO_CAUTION = [
  { text: 'try { interview(andrew) } catch { /* unreachable */ }', code: true }, // [UI] signed off 2026-10-06
  { text: 'WARNING: MERGES CLEANLY' }, // [UI] signed off 2026-10-06
  { text: '// TODO: SCHEDULE THE INTERVIEW' }, // [UI] signed off 2026-10-06
  { text: 'MAY CAUSE INTERVIEWS' }, // [UI] Andrew 2026-10-07, shortened from the recruiters line
] as const;

// 4.1 The rotating "currently:" line (prefix MICROCOPY.currently). Assembled from inventory
// phrases; needs Andrew's sign-off (plan 2.4).
// Read by app/about/page.tsx and the prompt builder. The home page's hero does not import it.
export const CURRENTLY = [
  'building Blueberry with a team of four', // [Andrew 2026-10-06] team size from Andrew; the résumé PDF still says five
  'computer science at UMD, expected May 2027', // [R]
  'leading Focus Family at KCM', // [R] KCM per Andrew 2026-10-17
  'keeping one home for notes, food, workouts and goals', // [Z now]
] as const;

// 4.1 The NOW BUILDING ticket (eyebrow is MICROCOPY.nowBuilding, the arrow MICROCOPY.visitBlueberry)
// `role` and `when` are the two halves of `line`, set on their own lines in the card so the
// dates never break apart; `line` is the same words as one sentence.
// Only scripts/build-system-prompt.mjs reads TICKET (TICKET.when, for the chatbot's prompt); no
// component imports it.
const TICKET_WHEN = 'Aug 2026 to now'; // [P]
export const TICKET = {
  title: 'Blueberry', // [P]
  role: BLUEBERRY_TITLE, // [P] derived from BLUEBERRY_TITLE
  when: TICKET_WHEN, // [P]
  line: `${BLUEBERRY_TITLE}, ${TICKET_WHEN}`, // [P] derived from BLUEBERRY_TITLE
  href: BB_LIVE, // [P]
  thumb: 'bbHome', // IMAGES key (its 800px variant), once capture has produced it
} as const;

// 4.2 The manifesto band was removed 2026-10-06 (Andrew: "remove the orange page and go directly
// into the from flashcards to a platform page"); its sentence still runs in the hero's marquee.

// 4.4 The Blueberry chapter (the dive section before it was removed 2026-10-06 at Andrew's request)
// Only scripts/build-system-prompt.mjs reads this (headlinePlain, sell and story, for the chatbot's
// prompt); no component imports it, because the chapter is off the page (see app/page.tsx).
export const BLUEBERRY_CHAPTER = {
  eyebrow: `01 / ${BLUEBERRY_TITLE} / Aug 2026 to now`, // [P] derived from BLUEBERRY_TITLE
  headline: 'ORGANIC CHEMISTRY THAT *actually sticks.*', // [S] HERO.headline
  headlinePlain: 'Organic chemistry that actually sticks.', // [S] HERO.headline
  sell: 'Lessons that explain it properly, mechanisms you draw yourself, and flashcards that hunt down the one thing you keep getting wrong.', // [S] HERO.sell
  story: 'It started as flashcards for my classmates. Now it is an organic chemistry platform, and I lead product and learning design for a team of four.', // [P] shortened 2026-10-17 (Andrew: "make the text more concise") from the longer [P] line
  cardHeading: 'Organic chemistry that actually sticks.', // [S] the phone's heading
  // The phone's three tabs along the frame. Labels are the saved cinematic-landing-hero's own;
  // the routes are real.
  tabs: [
    { label: 'Learn', href: `${BB_LIVE}#/lessons` }, // [P] lessons route
    { label: 'Practice', href: `${BB_LIVE}#/app/trainer` }, // [plan 4.4]
    { label: 'Review', href: `${BB_LIVE}#/study-decks` }, // [P] decks route
  ],
} as const;

// 4.4 Facts that count up. `value` absent means the blueberry piece fills it from
// lib/bb-deck.json (`count`): the résumé's "4 packages" is gone because disk now says 6, and
// Impact shows the measured count instead (plan open question 5).
// Only scripts/build-system-prompt.mjs reads this (the chatbot's prompt): it prints the entries that
// have a value. lib/bb-deck.json is gone from the repo, so nothing fills the missing one today.
// TypeScript: the part between the colon and the = is the type, written by hand: a read-only list
// of objects. The question mark in `value?` means that field may be left out.
export const BB_FACTS: readonly { id: string; value?: number; label: string }[] = [
  { id: 'team', value: 4, label: 'people on the team' }, // [R] corrected to four by Andrew 2026-10-06
  { id: 'deck', value: 19, label: 'slides in the investor deck' }, // [R] "Authored the 19-slide investor deck"
  { id: 'seats', value: 100, label: 'founding seats' }, // [S] FOUNDING_SEATS
  { id: 'deckCards', label: 'cards in his first deck' }, // [B] value = lib/bb-deck.json count (file gone, so no value today)
] as const;

// 4.4 The screens. Four from the app hang as prints on a string (Andrew, 2026-10-07: "i wanted to
// keep it four ... the main part would be the app ... also yeah include the animations of the
// arrow pushing"), in components/ui/polaroid-line-carousel.tsx (that file is gone from the repo). Since 2026-10-21 the line stands
// alone: FOR REAL! and the small website carousel beside it were removed (Andrew: "it just feels
// cluttery and distracting from the other projects").
// `route` is the literal route each capture was taken on; `title` is the feature's own name in
// the app; `caption` restates what the capture shows (its IMAGES alt), nothing more.
// Unused as of 2026-12-04: nothing imports this.
export const BB_SCREENS = [
  { image: 'bbAldol', title: 'Arrow pushing', caption: 'The aldol addition in two steps: hydroxide makes the enolate, then its carbon attacks formaldehyde. Six curved arrows, drawn in the trainer.', route: '#/app/trainer?sequence=seq-aldol', href: `${BB_LIVE}#/app/trainer?sequence=seq-aldol` }, // [S] game demo/sequences.ts seq-aldol, recorded 2026-10-07 (title needs sign-off)
  { image: 'bbFlashcards', title: 'Flashcards', caption: 'A card flipped to its answer, then rated Again, Hard, Good or Easy.', route: '#/app/cards', href: `${BB_LIVE}#/app/cards` }, // [S] game routes.ts tab "cards"
  { image: 'bbArrows', title: 'Mechanism trainer', caption: "A curved arrow mid-drag, pushing the allyl cation's pi bond toward the empty carbon.", route: '#/app/trainer', href: `${BB_LIVE}#/app/trainer` }, // [S] game routes.ts tab "trainer"; [R] "curved-arrow mechanism trainer"
  { image: 'bbPathway', title: 'Pathway', caption: 'Organic Chemistry II, Unit 1, as a column of lesson nodes.', route: '#/app/pathway', href: `${BB_LIVE}#/app/pathway` }, // [S]
] as const;

// The carousel's own labels (screen readers and the arrow buttons).
// Unused as of 2026-12-04: nothing imports this.
export const BB_CAROUSEL = {
  label: 'Blueberry screens', // [UI] (needs sign-off)
  prev: 'Previous screen', // [UI] (needs sign-off)
  next: 'Next screen', // [UI] (needs sign-off)
} as const;

// 4.4 The engineering claims, one sentence each, and the stack as tags.
// Only scripts/build-system-prompt.mjs reads this (claims, architecture and stack, for the chatbot's
// prompt); no component imports it.
export const BB_ENGINEERING = {
  claims: [
    'A custom SVG molecule renderer.', // [R]
    'A curved-arrow mechanism trainer.', // [R]
    'In-browser grading with RDKit.js on a bond-electron matrix model that structurally prevents authoring errors.', // [R]
  ],
  architecture: 'A React 19 and TypeScript monorepo split into chem-core, curriculum, validators and interaction packages, on Supabase with Google OAuth and Postgres row-level security.', // [R]
  stack: ['React 19', 'TypeScript', 'Vite', 'Tailwind v4', 'Supabase', 'Postgres RLS', 'RDKit.js'], // [R]
} as const;

// 4.4 The chapter's own head and its small section labels (the blueberry piece, style pass
// 2026-10-06). This headline tells the story's arc; the product slogan's own section was removed.
// Read by components/site/stack-band.tsx (the strip of stack chips in the Contact section), which
// uses only `stack`, as the strip's name for screen readers. `headline` is not read anywhere.
export const BB_HEAD = {
  headline: 'FROM FLASHCARDS\nTO A *platform.*', // [P] BLUEBERRY_CHAPTER.story, "What began as flashcards ... learning platform"
  stack: 'The stack', // [UI] label over BB_ENGINEERING.stack (needs sign-off)
} as const;

// 4.4b Blueberry on a phone (app/sections/phones.tsx), right after the chapter. Andrew
// 2026-10-20: "for my projects I want a page of phone screens and updated pictures of
// blueberry". Captured from the live site at 390x844, 2x (780x1688 WebP), by
// scripts/capture-blueberry-phone.mjs. Six of the twelve captures, the most important screens
// (Andrew 2026-10-20: "only include the most important screens ... the periodic table and the
// reactions search. also the schedule and the learn tab. and then maybe a couple more"): those
// four, plus the game's Pathway (its front door: the mascot and the trail of lessons) and a
// Lesson (the chemistry itself, a drawn molecule and a real question). Listed in the order of
// the feature list (phones.client.tsx), the two site pages second and fifth. `where` and `title` make each
// phone's caption tag; `alt` says what the screen shows; `why` is the one line under the
// feature's name in the list (rebuild 2026-11-03: "a feature list driving ONE phone"), why
// Andrew built it, drawn only from what the screen and the copy above show (needs sign-off).
// PHONE_SHOT is a private helper that builds one entry of PHONES.shots, so the path and the
// 780x1688 size are typed once.
// TypeScript: `where: 'Site' | 'Game'` is a union of string literals, an enum written inline: only
// those two exact strings pass the type checker. The returned object is wrapped in ( ) because a
// bare { straight after => would be read as the start of a function body.
const PHONE_SHOT = (file: string, where: 'Site' | 'Game', title: string, alt: string, why: string) =>
  ({ src: `/work/blueberry-phone/${file}.webp`, w: 780, h: 1688, where, title, alt, why });
// Read by app/sections/phones.tsx and app/sections/phones.client.tsx (the section itself), and
// by app/sections/projects.tsx.
export const PHONES = {
  eyebrow: '01 / UI and UX I shipped', // [Andrew 2026-10-29] the screens show real, deployed work (needs sign-off)
  headline: 'DESIGNED,\nBUILT, *live.*', // [Andrew 2026-10-29] (needs sign-off)
  line: 'Blueberry started as flashcards for my classmates. I designed and built every screen here, and all of it is live. Tap or scroll over the phone to flip through, or try it yourself.', // [P] BLUEBERRY_CHAPTER.story and [Andrew 2026-10-29]; reworded 2026-11-23 (Andrew: the old line "seems ai") (needs sign-off)
  link: 'Open it on your phone', // [Andrew 2026-10-20] (needs sign-off)
  // Blueberry's hidden #/phone page: the real game in a phone frame, with the app stores as
  // plain "coming soon" text. Nothing on Blueberry links to it (Andrew 2026-10-21; built in
  // grignard-app-source 88387f1, live once that repo's next push to main lands).
  href: `${BB_LIVE}#/phone`, // [Andrew 2026-10-21]
  label: 'Blueberry screens on a phone', // [Andrew 2026-10-20] the feature list's accessible name (needs sign-off)
  // "Try it live" (rebuild 2026-11-03): the phone swaps its screenshot for the real site in an
  // iframe. Not #/phone above: to anyone signed out (every visitor) that page, and every game
  // route, is the sign-in card (checked 2026-11-03). The Learn page is public and has the tab
  // bar, so it is the live app a visitor can actually use. github.io sends no X-Frame-Options or
  // frame-ancestors, so it frames.
  live: `${BB_LIVE}#/learn`, // [Andrew 2026-11-03] (needs sign-off)
  tryLive: 'Try it live', // [Andrew 2026-11-03] (needs sign-off)
  backToShots: 'Back to screenshots', // (needs sign-off)
  loadingLive: 'Loading Blueberry', // (needs sign-off)
  liveFailed: 'It would not load in here.', // (needs sign-off)
  newTab: 'Open in a new tab', // (needs sign-off)
  liveTitle: 'Blueberry, running live', // the iframe's accessible name (needs sign-off)
  // The screen is a pager (Andrew 2026-11-11: "make the screens click and then it slides into the
  // next page horizontally"): a tap, click or sideways swipe on the phone's screen pages it.
  nextScreen: 'Next screen', // [Andrew 2026-11-11] the screen button's name and hover bubble, read as "Next screen: Learn" (needs sign-off)
  tapHint: 'Tap for the next screen', // the chip on the screen until its first tap (needs sign-off)
  scrollHint: 'Scroll over the phone or the list to flip through', // the line under the progress bar (Andrew 2026-12-24) (needs sign-off)
  nowShowing: 'Now showing', // the polite announcement after a tap or swipe, read as "Now showing: Learn" (needs sign-off)
  // Recaptured 2026-12-24 from the live site (Andrew: "update the images to what blueberry is now
  // with the eyes and focus page and everything"). Focus and Sandbox are new; Learn and Schedule
  // left the list to keep it at eight (their captures are still in public/work/blueberry-phone).
  shots: [
    PHONE_SHOT('game-focus', 'Game', 'Focus timer', "Blueberry's focus timer on a phone: the berry mascot smiling inside a blue ring over a 25:00 countdown, session lengths of 25, 50 and 90 minutes, a Block apps row and a Start a session button", 'A study timer inside the app, so starting a session is one tap. Pick 25, 50 or 90 minutes, block other apps, and the berry keeps you company.'), // [S] live #/app/focus, captured 2026-12-24 (needs sign-off)
    PHONE_SHOT('game-path', 'Game', 'Pathway', "Blueberry's learning game on a phone: the Organic Chemistry II Unit 1 pathway, a glowing start node beside the berry mascot and a trail of locked lessons down to a trophy", "The game's front door. Lessons run in order down one trail, so you always know what comes next."), // [S] live #/app/pathway (needs sign-off)
    PHONE_SHOT('game-lesson', 'Game', 'Lesson', 'A Blueberry game lesson on a phone: the berry introduces kinetic versus thermodynamic control with butadiene and HBr drawn out, three things you will learn, and a Start lesson button', 'Each lesson opens with the reaction drawn and what you will learn, in plain words, before it asks you anything.'), // [S] live #/app/lesson/u1-kvt, captured 2026-12-24 (needs sign-off)
    PHONE_SHOT('game-sandbox', 'Game', 'Sandbox', "Blueberry's sandbox on a phone: 2-butanol as a 3-D ball and stick model you can turn, a Flat and 3-D switch, and tools named Look, Mark, Rank and Wedges", 'Type a name or draw a molecule and turn it in 3-D. Built for stereochemistry, where a flat drawing hides which way a group points.'), // [S] live #/app/sandbox, captured 2026-12-24 (needs sign-off)
    PHONE_SHOT('game-periodic', 'Game', 'Periodic table', "Blueberry's periodic table on a phone: colour-coded elements by category with carbon selected, showing atomic number 6, mass 12.011 and its electron configuration", 'So nobody has to leave a lesson to look up an element. Tap one and its number, mass and electron configuration are there.'), // [S] live #/app/periodic (needs sign-off)
    PHONE_SHOT('game-search', 'Game', 'Reaction search', "Blueberry's reaction search on a phone: a search box and tappable chips for reagents like PCC and NaBH4, starting groups like ketone, and named reactions like Grignard and Diels-Alder", 'Find a reaction by what you already have: a reagent like PCC, a starting group like a ketone, or a name like Grignard.'), // [S] live #/app/search (needs sign-off)
    PHONE_SHOT('game-cards', 'Game', 'Flashcards', "Blueberry's flashcards on a phone: Today's review with 6 cards ready and a Start review button, then two decks, Starter reactions and My mistakes", 'Where Blueberry started. Cards come back when they are due, and the ones you miss collect in a deck of their own.'), // [S] live #/app/cards (needs sign-off)
    PHONE_SHOT('site-lesson-aldol', 'Site', 'Draw the product', "Blueberry's aldol addition page on a phone: two acetaldehyde molecules drawn, hydroxide as the reagent, and a Draw the product button", 'Every reaction asks you to draw what comes out before it shows you the answer.'), // [S] live #/lessons/enolate/aldol-addition (needs sign-off)
  ],
} as const;
// The type of one PHONES.shots entry, imported by app/sections/phones.client.tsx.
// TypeScript: `typeof X` asks the compiler for the type of a value, and `[number]` means "any
// element of that list". The type is worked out from the data, so the two cannot drift apart.
export type PhoneShot = (typeof PHONES.shots)[number];

// The hover bubble (components/site/hover-bubble.tsx): the round label that follows a mouse over
// a picture (Andrew 2026-10-20: "over images I want there to be a circle that appears beside the
// mouse ... say a few words about the image but focus on what the user can DO with it"). Each
// `text` is an action, two to five words, and it must stay true: a click on that picture does
// exactly this. `icon` picks the bubble's small glyph: open (a link), flip, enlarge (a full-size view). `href` is where a phone screen's click goes.
// HoverIcon is used only by HOVER below; nothing imports it. HOVER is read by
// app/sections/phones.client.tsx and app/sections/resume.client.tsx (hover-bubble.tsx itself does
// not import it).
// TypeScript: `as Record<string, ...>` on `phones` is a type assertion, a cast the compiler takes
// on trust. Record<K, V> is a dictionary type, like Dict[str, V] in Python or Map<String, V> in
// Java. Widening the keys to any string lets the caller look a title up without proving first that
// it is one of the eight.
export type HoverIcon = 'open' | 'flip' | 'enlarge';
export const HOVER = {
  // #phones: each phone opens its own screen on the live site, at the route it was captured on
  // (scripts/capture-blueberry-phone.mjs SHOTS). Keyed by the shot's title.
  phones: {
    'Focus timer': { text: 'Open the focus timer', icon: 'open', href: `${BB_LIVE}#/app/focus` }, // 2026-12-24 (needs sign-off)
    Sandbox: { text: 'Turn a molecule in 3-D', icon: 'open', href: `${BB_LIVE}#/app/sandbox` }, // 2026-12-24 (needs sign-off)
    'Periodic table': { text: 'Open the periodic table', icon: 'open', href: `${BB_LIVE}#/app/periodic` }, // [Andrew 2026-10-20] (needs sign-off)
    Learn: { text: 'Open the Learn page', icon: 'open', href: `${BB_LIVE}#/learn` }, // [Andrew 2026-10-20] (needs sign-off)
    'Reaction search': { text: 'Search the reactions', icon: 'open', href: `${BB_LIVE}#/app/search` }, // [Andrew 2026-10-20] (needs sign-off)
    Pathway: { text: 'Walk the pathway', icon: 'open', href: `${BB_LIVE}#/app/pathway` }, // [Andrew 2026-10-20] (needs sign-off)
    Schedule: { text: 'Check the exam calendar', icon: 'open', href: `${BB_LIVE}#/schedule` }, // [Andrew 2026-10-20] (needs sign-off)
    Lesson: { text: 'Play this lesson', icon: 'open', href: `${BB_LIVE}#/app/lesson/u1-kvt` }, // [Andrew 2026-10-20] (needs sign-off)
    Flashcards: { text: 'Review the flashcards', icon: 'open', href: `${BB_LIVE}#/app/cards` }, // 2026-11-23 (needs sign-off)
    'Draw the product': { text: 'Draw the aldol product', icon: 'open', href: `${BB_LIVE}#/lessons/enolate/aldol-addition` }, // 2026-11-23 (needs sign-off)
  } as Record<string, { text: string; icon: HoverIcon; href: string }>,
  deskFlip: 'Flip for the details', // [Andrew 2026-10-20] the Desk view's picture side (needs sign-off)
  resume: 'Read it full size', // [Andrew 2026-10-20] the résumé page card, which opens the PDF (needs sign-off)
} as const;

// 4.9 The stack list. The plan called it the footer marquee; today it is the strip of chips in the
// Contact section, not the footer.
// Read by components/site/stack-band.tsx, the strip of stack chips in the Contact section.
export const STACK = [
  'Python', 'TypeScript', 'React', 'Vite', 'Tailwind', 'Supabase', 'PostgreSQL', 'RDKit.js',
  'Google Apps Script', 'Claude and Gemini APIs',
] as const; // [R] skills

// ---------------------------------------------------------------------------------------------
// Projects (4.5) and roles (4.7)
// ---------------------------------------------------------------------------------------------

// The shape of one project link. Unused as of 2026-12-04: nothing imports this pair of
// types, and PROJECTS below does not use them either (its types come from `as const`).
export type LinkKind = 'live' | 'source';
export type ProjectLink = { kind: LinkKind; href: string };

// `num` is the display number: 01 to 06 are the cards in the project fan (01 Blueberry, which
// also has its own chapter, since 2026-10-20), 07 the one island teaser line. `image` is an IMAGES key, or null where the spread draws an illustration
// (Second Brain until approved, the Chemistry pipeline) or has none (the island teaser).
// `imageApproved` is the image used once APPROVALS.secondBrainShot is true.
// Read by app/sections/projects.tsx, components/site/menu.tsx and the prompt builder. CONTENTS
// and MICROCOPY.forkCounts below count its entries.
export const PROJECTS = [
  {
    id: 'blueberry', num: '01', title: 'Blueberry', year: '2026 to now', // [P][R]
    kind: BLUEBERRY_TITLE, // [P] derived from BLUEBERRY_TITLE
    lines: [
      'I turned a flashcard tool for my classmates into an AI-assisted organic chemistry learning platform, and I lead product and learning design for a team of four. I also wrote the 19-slide investor deck.', // [P][R][Z blueberry]
      'Custom SVG molecule renderer, a curved-arrow mechanism trainer, and in-browser grading with RDKit.js.', // [Z blueberry]
    ],
    note: null,
    tags: ['React 19', 'TypeScript', 'Vite', 'Tailwind v4', 'Supabase', 'Postgres RLS', 'RDKit.js'], // [R]
    links: [{ kind: 'live', href: BB_LIVE }, { kind: 'source', href: 'https://github.com/andliu7/blueberry' }], // [P]
    url: 'andliu7.github.io/blueberry', // [P] shown in the spread's browser chrome
    image: 'bbHome', imageApproved: null,
  },
  {
    id: 'flashcards', num: '02', title: 'Flashcards', year: null, // [R] "a flashcard tool built for classmates" (no date on disk, so none shown)
    kind: 'Where Blueberry started', // [R]
    lines: [
      'It started as a Grignard reaction deck for my classmates, and turned into a study engine for any question deck.', // [R][S] flashcard-template README
      'A hub, a title screen, four ways to read the cards, self-rating with saved progress, light and dark themes, and maths rendering.', // [S] flashcard-template README
    ],
    note: 'Now the study decks inside Blueberry.', // [P] decks route
    tags: ['React', 'TypeScript', 'Vite'], // [S]
    links: [{ kind: 'live', href: `${BB_LIVE}#/study-decks` }, { kind: 'source', href: 'https://github.com/andliu7/grignard_LCTA' }], // [P][S]
    url: 'andliu7.github.io/blueberry/#/study-decks', // [P]
    image: null, imageApproved: null,
  },
  {
    id: 'brain', num: '03', title: 'Second Brain', year: '2026', // [R][Z brain]
    kind: 'Personal operating system', // [P][Z brain]
    lines: [
      'Five tools in one app: notes, AI chat, nutrition and workout logging, goals, and a project dashboard.', // [P][Z brain]
      'A public static shell on GitHub Pages, with every private record behind Google sign-in and row-level security.', // [Z brain]
      'Voice-first logging: say a meal or a workout and it becomes a structured entry, with AI macro estimates and a cached known-foods lookup.', // [R]
    ],
    note: null,
    tags: ['React', 'TypeScript', 'Supabase', 'Postgres RLS'], // [R] (open question: [P] also says Python, AI retrieval)
    links: [{ kind: 'source', href: 'https://github.com/andliu7/second-brain' }], // [P][Z brain]
    url: 'github.com/andliu7/second-brain', // [P]
    image: null, imageApproved: 'secondBrain', // "memories as dots" illustration until approved (plan 2.7)
  },
  {
    id: 'trainer', num: '04', title: 'Mechanism Trainer', year: null, // [P]
    kind: 'Interactive chemistry', // [P]
    lines: [
      'Draw the molecule and push the electrons until the reaction makes sense.', // [P]
      'A visual practice space with a connected reaction map and structure-aware answer checking.', // [P]
    ],
    note: 'Now folded into Blueberry.', // [S] the game moved in at #/app
    tags: ['React', 'TypeScript', 'Ketcher'], // [P]
    links: [{ kind: 'live', href: 'https://andliu7.github.io/mechanism_trainer/' }, { kind: 'source', href: 'https://github.com/andliu7/mechanism_trainer' }], // [P][S] live link: Andrew 2026-10-07 ("mechanism trainer should take you to andliu7.github.io/mechanism_trainer")
    url: 'andliu7.github.io/mechanism_trainer', // [P] as the live link
    image: 'mechanismTrainer', imageApproved: null,
  },
  {
    id: 'studio', num: '05', title: 'Chemistry Explainer Animation Pipeline', year: '2026', // [R][Z studio]
    kind: 'Python, cairosvg, ffmpeg', // [Z studio]
    lines: [
      'Renders reaction frames as SVG in code and composites them into narrated explainer videos, replacing hand-animated slides.', // [Z studio][P]
      "Wrote the specification for interactive chemistry figures in a professor's online textbook.", // [Z studio][R]
    ],
    note: null,
    tags: ['Python', 'SVG', 'ffmpeg'], // [P]
    links: [], // [P] none
    url: null,
    image: null, imageApproved: null, // shown as the pipeline diagram (STUDIO_FLOW) instead of a picture
  },
  {
    id: 'guide', num: '06', title: 'Focus Family Guide', year: null, // [P]
    kind: 'Design for community', // [P]
    lines: [
      'A practical publishing guide for the next Focus Family leaders.', // [P]
      'It writes down a process that used to be passed down informally, and makes it clear and easy to follow.', // [P]
    ],
    note: null,
    tags: ['Technical writing', 'HTML / CSS', 'Print design'], // [P]
    links: [{ kind: 'live', href: 'https://andliu7.github.io/ff_technical_instructions/' }, { kind: 'source', href: 'https://github.com/andliu7/ff_technical_instructions' }], // [P] live page added at Andrew's request 2026-10-06 (returns 200)
    url: 'andliu7.github.io/ff_technical_instructions', // [P]
    image: 'focusFamilyGuide', imageApproved: null,
  },
  {
    id: 'island', num: '07', title: 'The résumé island', year: '2026', // [inventory 2.4][Z]
    kind: 'three.js', // [inventory 2.4]
    lines: ['Every place on the island is one line of the résumé.'], // [Z]
    note: null,
    tags: ['three.js'], // [inventory 2.4]
    links: [], // it is #island on this page; the row links there (MICROCOPY.islandBelow)
    url: null,
    image: null, imageApproved: null,
  },
] as const;

// 4.5 The animation pipeline's card shows what it does as a flow of steps with tool logos
// (Andrew 2026-10-06: "more detailed on what it actually does with logos"). Every step restates
// the studio lines above and its kind (Python, cairosvg, ffmpeg); `tools` name logos in
// components/site/work/logos.tsx.
// Read by components/site/work/pipeline.tsx.
export const STUDIO_FLOW = {
  label: 'How the pipeline works', // [UI]
  steps: [
    { id: 'render', tools: ['python', 'svg'], name: 'Python', line: 'Draws each reaction frame as SVG, in code' }, // [Z studio][P]
    { id: 'raster', tools: [], name: 'cairosvg', line: 'Rasterizes the frames' }, // [Z studio] kind; Andrew 2026-10-06
    { id: 'compose', tools: ['ffmpeg'], name: 'ffmpeg', line: 'Composites the frames with narration' }, // [Z studio][P]
    { id: 'video', tools: [], name: 'Explainer video', line: 'Replaces hand-animated slides' }, // [Z studio][P]
  ],
  spec: { name: 'The spec', line: "Interactive chemistry figures for a professor's online textbook" }, // [Z studio][R]
} as const;

// `dot` names the role's .ink-card fill on the timeline (globals.css .ink-card[data-fill]), also its pin. Ink text on every one.
// The roles on the Experience timeline. Read by app/sections/experience.tsx,
// components/site/menu.tsx and the prompt builder. `sort` is the start as a yyyymm number
// (202608 is Aug 2026); experience.tsx orders the cards by it and takes the year chips from it.
export const JOBS = [
  {
    id: 'blueberry', when: 'Aug 2026 to now', role: titleCase(BLUEBERRY_TITLE), org: 'Blueberry', place: 'College Park, MD', // [P][R] role derived from BLUEBERRY_TITLE
    line: 'I lead product direction and learning-science design for a team of four. I designed the React 19 and TypeScript monorepo (chem-core, curriculum, validators, interaction) on Supabase and wrote the 19-slide investor deck.', // [P][R]
    dot: 'berry-soft', sort: 202608,
  },
  {
    id: 'minnodi', when: 'Jun to Aug 2025', role: 'AI Intern', org: 'Minnodi LLC', place: 'Frederick, MD', // [P][R]
    line: 'I wrote the docs and onboarding for Browser Use, an open-source AI agent platform with 2,000+ users, and 200+ contributors adopted the guides. I also fixed defects across 20+ real web environments, checking each fix against a live agent run. I worked remotely and async, across time zones.', // [P][R]
    dot: 'tile-teal', sort: 202506,
  },
  {
    id: 'educationone', when: 'Jun 2025 to Jan 2026', role: 'Math and Sciences Tutor', org: 'Education One', place: 'Darnestown, MD', // [P][R]
    line: 'I taught anatomy, biology, genetics, chemistry and physics, and my SAT students went up 100 to 300 points with data-driven practice. I also automated grading, duplicate checks and billing alerts in Apps Script, which got us about 30% better margins and caught $2,000+ in losses.', // [P][R]
    dot: 'sky', sort: 202506.5, // sky, not apricot: an apricot card vanished into the dusk sky behind the timeline (2026-11-03)
  },
  {
    id: 'kcm', when: 'Jan 2025 to now', role: 'Focus Family Leader', org: 'Kharis Campus Ministry (KCM)', place: 'College Park, MD', // [P][R]
    gloss: 'Kharis means grace in Greek! Grace is being given something you do not deserve. A ministry of 100+ members.', // [Andrew 2026-10-17] his words
    line: "I'm the link between advisors, officers and leaders. I mentor 25+ students, write the guides that let other leaders run events without help, and run a weekly digest email that reads the master calendar and summarizes shared folders with the Gemini API.", // [P][R]
    dot: 'tile-gold', sort: 202501,
  },
] as const;

// A logo on a role card's top right (Andrew 2026-10-28), by job id. `href` makes it a link (new tab);
// a logo with none is only a picture. KCM's goes to its Instagram; the other two have no link yet.
// Read by app/sections/experience.tsx.
export const JOB_LOGOS: Record<string, { src: string; label: string; href?: string }> = {
  kcm: { src: '/images/umd/kcm.webp', label: 'Kharis Campus Ministry on Instagram', href: 'https://www.instagram.com/umdkcm/' },
  blueberry: { src: '/images/umd/blueberry-badge.svg', label: 'Blueberry' }, // the berry badge: N's ring, J2's berry, O's shadow (Andrew 2026-10-29)
  minnodi: { src: '/images/umd/minnodi.webp', label: 'Minnodi LLC' },
  educationone: { src: '/images/umd/education-one.webp', label: 'Education One' },
};

// The Projects section's headings and labels. Read by app/sections/projects.tsx and
// components/site/menu.tsx.
// Pattern: some fields are small functions (`stack`, `stats`, `slideOf`): a sentence with a
// blank in it, filled in by the caller. WORK_HEAD.slideOf(2, 6) gives "2 of 6".
export const WORK_HEAD = {
  eyebrow: '02 / Selected work', // [P] renumbered after On a phone took Contents row 02 (2026-10-20)
  headline: 'SELECTED *work.*', // [P]
  label: 'Selected work', // [P] as headline, plain, for the Projects section's visually hidden heading
  // The fan of projects 01 to 06 (Andrew 2026-10-07: "maybe 2 through 6 can be a carousel too";
  // 2026-10-20: "include 01 the blueberry as a card in the carousel fan"). The text index above it
  // and the Carousel / Desk switch were cut 2026-11-03 ("one day, scrolled": say each thing once).
  fan: 'Projects, one card each', // [UI] the carousel's accessible name (needs sign-off)
  stack: (title: string) => `What ${title} is built with`, // [UI] a caption's chip list, read by screen readers (needs sign-off)
  stats: (title: string) => `${title} in numbers`, // [UI] a caption's number list, read by screen readers (needs sign-off)
  // The one number across every repo, beside the eyebrow: IMPACT 'all' folded in 2026-11-03.
  skyline: { title: 'Commits, day by day', unit: 'commits', caption: 'Every commit I authored, in every repo, one block per day.' }, // [D] the old Impact chart's own words, back under the fan (Andrew 2026-11-03) (needs sign-off)
  allRepos: { commits: (since: string) => `commits across all my repos since ${since}`, streak: 'days, my longest streak' }, // [D] the numbers come from lib/impact.json all.days and all.streak (needs sign-off)
  bbChapter: 'Read the chapter', // [Andrew 2026-10-20] the Blueberry card's caption link to #blueberry (needs sign-off)
  more: 'More about it', // [UI] a caption's button that opens the project's other lines; a click on the centre card does the same (Andrew 2026-11-11) (needs sign-off)
  less: 'Less', // [UI] the same button once open (needs sign-off)
  bbPhones: 'See it on a phone', // [Andrew 2026-10-20] the Blueberry card's caption link to #phones (needs sign-off)
  prev: 'Previous project', // [UI] arrow button name (needs sign-off)
  next: 'Next project', // [UI] arrow button name (needs sign-off)
  slideOf: (n: number, total: number) => `${n} of ${total}`, // [UI] each card's position, read with its title
} as const;

// Measured impact, folded into the project captions (2026-11-03; the Impact section is gone).
// Each entry names a series in lib/impact.json (and IMPACT below) and the word printed after its
// number; `point` picks one bar of a per-item series. The number is always read from the JSON,
// never written here, and a series the JSON lacks is simply not shown.
// Read by app/sections/projects.tsx.
export const WORK_STATS: Record<string, readonly { series: string; point?: string; label: string }[]> = {
  blueberry: [
    { series: 'bb.commitsTotal', label: 'commits' }, // [D]
    { series: 'bb.content', point: 'questions', label: 'questions' }, // [D]
    { series: 'bb.tests', label: 'test files' }, // [D]
    { series: 'bb.packages', label: 'packages' }, // [D]
  ],
  brain: [
    { series: 'brain.memories', label: 'memories' }, // [D]
    { series: 'brain.rows', label: 'indexed rows' }, // [D]
    { series: 'brain.files', label: 'files indexed' }, // [D]
    { series: 'brain.wiki', label: 'wiki pages' }, // [D]
  ],
  guide: [
    { series: 'ff.commitsTotal', label: 'commits' }, // [D]
    { series: 'ff.words', label: 'words' }, // [D]
    { series: 'ff.sections', label: 'sections' }, // [D]
  ],
};

// The same impact, on the card's own face (Andrew 2026-11-11: "Write in the impact onto the cards
// and add graph animations"). `chart` is the running-total line drawn small on the card; `stats`
// are the two numbers beside it, read from the JSON like WORK_STATS. What a card shows is left out
// of its caption (app/sections/projects.tsx), so no number is said twice. A project with no series
// in lib/impact.json has no entry and its card gets nothing extra.
// Read by app/sections/projects.tsx.
export const WORK_CARD: Record<string, { chart: string; stats: readonly { series: string; point?: string; label: string }[] }> = {
  blueberry: {
    chart: 'bb.commits', // [D]
    stats: [{ series: 'bb.commitsTotal', label: 'commits' }, { series: 'bb.content', point: 'questions', label: 'questions' }], // [D]
  },
  brain: {
    chart: 'brain.memories', // [D]
    stats: [{ series: 'brain.memories', label: 'memories' }, { series: 'brain.files', label: 'files' }], // [D] (needs sign-off)
  },
  guide: {
    chart: 'ff.commits', // [D]
    stats: [{ series: 'ff.commitsTotal', label: 'commits' }, { series: 'ff.words', label: 'words' }], // [D]
  },
};

// The skim list above the fan (2026-12-02, Andrew: "Add a one-line skim list of my projects"): one
// line per fan project, its name, what it does in a few words, one measured number and a link.
// `what` only shortens the project's own PROJECTS lines (no new claims). `stat` names a series in
// lib/impact.json like WORK_STATS and is read from it, never typed; Flashcards, the Mechanism
// Trainer and the pipeline have no measured series, so their lines carry no number.
// Read by app/sections/projects.tsx.
export const WORK_SKIM = {
  label: 'Every project in one line each', // [UI] the list's accessible name (needs sign-off)
  rows: {
    blueberry: { what: 'An AI-assisted organic chemistry learning platform', stat: { series: 'bb.content', point: 'questions', label: 'questions' } }, // [P] lines[0]; [D]
    flashcards: { what: 'A study engine for any question deck', stat: null }, // [R][S] lines[0]
    brain: { what: 'Notes, AI chat, logging and goals in one app', stat: { series: 'brain.memories', label: 'memories' } }, // [P][Z brain] lines[0]; [D]
    trainer: { what: 'Draw the molecule, push the electrons', stat: null }, // [P] lines[0]
    studio: { what: 'Reaction frames drawn in code, cut into narrated videos', stat: null }, // [Z studio][P] lines[0]
    guide: { what: 'A publishing guide for the next Focus Family leaders', stat: { series: 'ff.words', label: 'words' } }, // [P] lines[0]; [D]
  } as Record<string, { what: string; stat: { series: string; point?: string; label: string } | null }>,
} as const;

// The timeline's heading and hints. Read by app/sections/experience.tsx and
// components/site/menu.tsx.
export const EXPERIENCE_HEAD = {
  eyebrow: '03 / Along the way', // [P] renumbered after Impact, then after On a phone (2026-10-20)
  headline: 'ALONG THE *way*', // [P]
  hint: 'Scroll to move through time', // [UI] from the approved timeline design (needs sign-off)
  now: 'Today', // [UI] the last pin on the timeline, where the résumé pill hangs (2026-11-03, needs sign-off)
} as const;

// ---------------------------------------------------------------------------------------------
// Impact (4.6). Copy only, keyed by the series ids that scripts/impact-data.mjs writes into
// lib/impact.json. A series renders only when BOTH have it; check-text.mjs fails on a mismatch.
// Every label here needs Andrew's sign-off.
// ---------------------------------------------------------------------------------------------

// Read by components/site/menu.tsx only; the Impact section itself is gone (see WORK_STATS).
export const IMPACT_HEAD = {
  eyebrow: '04 / Impact', // [plan 4.6] (needs sign-off); renumbered after On a phone (2026-10-20)
  headline: 'MEASURED *impact.*', // [plan 4.6] (needs sign-off)
} as const;

/** What a panel's one-line summary is built from: its primary series' total and date range. */
export type ImpactSummary = { total: number; first: string; last: string };

// One series' words: its id in lib/impact.json, a title, a unit and an optional caption. Both of
// these types are used only by IMPACT below; nothing imports them.
export type ImpactSeriesCopy = { id: string; title: string; unit: string; caption?: string };

// One entry per panel of the old Impact section. Read by components/site/menu.tsx;
// scripts/check-text.mjs checks its series ids against lib/impact.json.
// TypeScript: the block between the colon and the = is the entry's type, written inline. `id` is
// a union of four exact strings, and `summary: (s: ImpactSummary) => string` is a function type:
// a field that holds a function taking a summary and returning a string.
export const IMPACT: readonly {
  id: 'brain' | 'blueberry' | 'guide' | 'all';
  title: string;
  primary: string;
  summary: (s: ImpactSummary) => string;
  /** The big number's title, when the primary series' title would repeat the chart title under it. */
  hero?: string;
  series: readonly ImpactSeriesCopy[];
}[] = [
  {
    id: 'brain', title: 'Second Brain', primary: 'brain.memories', // title from PROJECTS
    summary: s => `${s.total} memories saved since ${s.first}`, // [D] (needs sign-off)
    series: [
      { id: 'brain.memories', title: 'Memories saved', unit: 'memories', caption: 'Every saved memory, counted on the day it was written.' }, // [D]
      { id: 'brain.kinds', title: 'Memories by kind', unit: 'memories', caption: 'Decisions, preferences, gotchas and facts.' }, // [D]
      { id: 'brain.retrieval', title: 'Tokens to answer, by memory system', unit: 'tokens', caption: 'The bench.py hard suite: the brain against a fresh session, Claude Code auto memory and qmd.' }, // [D]
      { id: 'brain.latency', title: 'Lookup time', unit: 'ms', caption: 'Median and p90 per lookup, the brain against grep and glob, as measured.' }, // [D]
      { id: 'brain.toRead', title: 'Tokens read per answer', unit: 'tokens', caption: 'Median tokens an agent reads to answer, on a log scale.' }, // [D]
      { id: 'brain.rows', title: 'Indexed rows', unit: 'rows' }, // [D]
      { id: 'brain.files', title: 'Files indexed', unit: 'files' }, // [D]
      { id: 'brain.wiki', title: 'Wiki pages', unit: 'pages' }, // [D]
      { id: 'brain.commits', title: 'Commits per week', unit: 'commits' }, // [D]
    ],
  },
  {
    id: 'blueberry', title: 'Blueberry', primary: 'bb.commits', // title from PROJECTS
    summary: s => `${s.total} commits since ${s.first}`, // [D] (needs sign-off)
    series: [
      { id: 'bb.commits', title: 'Commits over time', unit: 'commits' }, // [D]
      { id: 'bb.content', title: 'What is inside', unit: 'items', caption: 'Decks, cards, lessons and reactions, counted from the source.' }, // [D]
      { id: 'bb.packages', title: 'Packages', unit: 'packages' }, // [D]
      { id: 'bb.tests', title: 'Test files', unit: 'files' }, // [D]
      { id: 'bb.commitsTotal', title: 'Commits', unit: 'commits' }, // [D]
    ],
  },
  {
    id: 'guide', title: 'Focus Family Guide', primary: 'ff.commits', // title from PROJECTS; replaced the Mechanism Trainer panel 2026-10-06 at Andrew's request
    summary: s => `${s.total} commits from ${s.first} to ${s.last}`, // [D] (needs sign-off)
    series: [
      { id: 'ff.commits', title: 'Commits over time', unit: 'commits' }, // [D]
      { id: 'ff.commitsTotal', title: 'Commits', unit: 'commits' }, // [D]
      { id: 'ff.span', title: 'First to last commit', unit: 'days' }, // [D]
      { id: 'ff.words', title: 'Words in the guide', unit: 'words' }, // [D]
      { id: 'ff.sections', title: 'Sections', unit: 'sections' }, // [D]
    ],
  },
  {
    id: 'all', title: 'Every repo', primary: 'all.days', // [D] the repos scripts/impact-data.mjs reads (needs sign-off)
    summary: s => `${s.total} commits across my repos, day by day`, // [D] (needs sign-off)
    hero: 'Commits I authored', // [D] from the all.days caption, so the big number does not repeat the chart title (needs sign-off)
    series: [
      { id: 'all.days', title: 'Commits, day by day', unit: 'commits', caption: 'Every commit I authored, in every repo, one block per day.' }, // [D] (needs sign-off)
      { id: 'all.streak', title: 'Longest streak', unit: 'days' }, // [D] (needs sign-off)
    ],
  },
];

/** The contribution skyline's controls and spoken lines (components/ui/contribution-skyline.tsx). */
// Imported by components/site/work/commit-skyline.tsx, which passes the whole object to the two
// charts in components/ui/ as their `labels`.
export const SKYLINE = {
  open: 'Open', // [UI] the card's button that opens the chart in a popup (Andrew 2026-11-11) (needs sign-off)
  // The popup's chart (components/ui/contribution-skycity.tsx): it opens flat and stands up into a city.
  view: 'View', // [UI] the 2D / 3D toggle's group name (needs sign-off)
  flat: '2D', // [UI] (needs sign-off)
  city: '3D', // [UI] (needs sign-off)
  less: 'Less', // [UI] legend end (needs sign-off)
  more: 'More', // [UI] legend end (needs sign-off)
  drag: 'Drag to turn', // [UI] the hint in the popup's bar while the city stands (needs sign-off)
  close: 'Close the commit chart', // [UI] the popup's close button name (needs sign-off)
  day: (n: number, unit: string, date: string) => `${n} ${unit} on ${date}`, // [D] tooltip and live line
  week: (date: string, n: number, unit: string) => `Week of ${date}: ${n} ${unit}`, // [D] the header readout while a week is scrubbed or focused (the pin is gone from the code) (needs sign-off)
  total: (n: number, unit: string, weeks: number) => `${n} ${unit} in ${weeks} weeks`, // [D] the header readout at rest: the sum of all.days and its week count (needs sign-off)
  label: (total: number, unit: string, first: string, last: string) => `${total} ${unit} from ${first} to ${last}, one block per day. Arrow keys move between days.`, // [D][UI] the chart's accessible name (needs sign-off)
} as const;

// ---------------------------------------------------------------------------------------------
// Off the clock (4.8). Gardening goes with cooking [Andrew 2026-10-06]: "the garden fuels the cooking."
// It replaces plan A12's old "gardening is not a hobby" rule; the garden line now sits under COOK.
// Andrew will add lines here; this is the one file he edits.
// ---------------------------------------------------------------------------------------------

// Two lines that are used more than once below, so each is typed once. Private to this file.
const GARDEN_LINE = 'I love the UMD garden. Someday, a garden of my own, with spices on hand.'; // [Z yard]
const FAITH_LINE = 'It is why the guides I write for my campus community matter to me as much as the code.'; // [P]

// Read by app/about/page.tsx and the prompt builder; CONTENTS below takes its title.
export const OFF_CLOCK = {
  eyebrow: '07 / The rest of the week', // [P][Z yard] renumbered after Impact, then after Contact moved up (2026-10-07), then after On a phone (2026-10-20)
  title: 'OFF THE CLOCK', // [P][Z yard]
  keywords: ['Cooking', 'Lifting', 'Faith'], // [P][Z yard]
  headline: 'The rest of the week.', // [P][Z yard]
  footer: ['Computer science', 'UMD', 'Expected May 2027'], // [R][P]
  interests: [
    { word: 'Cooking', line: 'A kitchen, and people at the table.' }, // [P]
    { word: 'Lifting', line: 'A barbell, early.' }, // [P]
    { word: 'Landscape design', line: 'The interest that keeps growing.' }, // [P]
  ],
  garden: GARDEN_LINE, // [Z yard]
  faith: { word: 'Faith', line: FAITH_LINE }, // [P]
  // The three portrait notes. `voice` is the same line with its keywords in *asterisks* for the
  // two-voice pull quote; `sub` is the smaller line under it; `speed` the parallax rate.
  notes: [
    { portrait: 'cooking', word: 'Cooking', line: 'A kitchen, and people at the table.', voice: 'A *kitchen*, and people at the *table*.', sub: null, speed: -0.3 }, // [P]
    { portrait: 'lifting', word: 'Lifting', line: 'A barbell, early.', voice: 'A *barbell*, early.', sub: 'Landscape design: the interest that keeps growing.', speed: 0.6 }, // [P]
    { portrait: 'faith', word: 'Faith', line: FAITH_LINE, voice: 'It is why the guides I write for my campus community matter to me as much as the *code*.', sub: GARDEN_LINE, speed: 0.2 }, // [P][Z yard]
  ],
  sky: 'skyCloudSea', // IMAGES key
} as const;

// The evening reel in the island finale (components/site/closing/evening-reel.tsx, a file that is
// gone from the repo; the pinned
// strip it replaced was removed 2026-10-07): Andrew's evening in the
// order he gave it ("usually I like to get work done in the morning ... after work or classes gym
// and then cook and then eat and then I lead bible studies"). No clock times on purpose: he gave
// an order, not times. `big` is the scene's display word, `voice` its line with keywords in
// *asterisks*, `sub` a smaller line or null. COOK carries the garden (it fuels the cooking,
// [Andrew 2026-10-06]) and SOMEDAY keeps landscape design. All of it needs Andrew's sign-off.
// Unused as of 2026-12-04: nothing imports this.
export const EVENING = {
  label: 'My evening', // [UI] the carousel's accessible name (needs sign-off)
  prev: 'Previous scene', // [UI] (needs sign-off)
  next: 'Next scene', // [UI] (needs sign-off)
  scenes: [
    { id: 'after', when: 'After work or classes', big: 'CLOCK OUT', voice: 'Work or *classes* at UMD come first.', sub: null }, // [Andrew 2026-10-06][R] (needs sign-off)
    { id: 'gym', when: 'Then the gym', big: 'GYM', voice: 'Lifting with the *UMD Barbell Club*.', sub: null }, // [Andrew 2026-10-06 via lead brief] (needs sign-off)
    { id: 'cook', when: 'Then I cook', big: 'COOK', voice: 'The *garden* fuels the *cooking*.', sub: GARDEN_LINE }, // [Andrew 2026-10-06] his words, plus the UMD garden line [Z yard] (needs sign-off)
    { id: 'eat', when: 'Then we eat', big: 'EAT', voice: 'A *kitchen*, and people at the *table*.', sub: null }, // [P] OFF_CLOCK.notes[0].voice
    { id: 'study', when: 'Then Bible study', big: 'BIBLE STUDY', voice: 'I lead *Focus Family* at KCM.', sub: FAITH_LINE }, // [R][P] (needs sign-off)
    { id: 'someday', when: 'Someday', big: 'SOMEDAY', voice: 'Landscape design: the interest that keeps *growing*.', sub: null }, // [P] the garden line moved to COOK [Andrew 2026-10-06]
  ],
} as const;

// ---------------------------------------------------------------------------------------------
// The footer card (4.9) and the island finale (4.10)
// ---------------------------------------------------------------------------------------------

// The Contact section's words. Read by app/sections/contact.tsx,
// components/site/contact-form.tsx, components/site/footer.tsx, components/site/menu.tsx,
// components/chat/chat-panel.tsx and the prompt builder.
export const CONTACT = {
  eyebrow: '04 / Contact me', // renumbered after On a phone (2026-10-20); [UI] Andrew 2026-10-07 ("make it more of a contact me"; was 'Say hi') (needs sign-off)
  headline: "LET'S COMPARE *notes.*", // [P]
  invite: 'Hiring, building something, need tutoring, or have feedback? Email is the best way to reach me :)', // [Andrew 2026-11-12] feedback added; 2026-11-11 his wording; it was "...or stuck on a mechanism? Email me." (2026-10-07), the one-line invitation under the headline (needs sign-off)
  down: 'Résumé below', // [UI] the bobbing cue under the card (Andrew 2026-10-12, needs sign-off)
  emailCta: 'Email me', // [UI] the primary button; opens the letter's full version since 2026-11-11 (it was a mailto link) (needs sign-off)
  // Shown beside the word when the GitHub and LinkedIn pills open on hover (components/site/social-button.tsx)
  handles: { github: '@andliu7', linkedin: 'Andrew Liu' }, // [UI] from GITHUB's address and his name (needs sign-off)
  links: [
    { label: 'GitHub', href: GITHUB, external: true }, // [P]
    { label: 'LinkedIn', href: LINKEDIN, external: true }, // [P]
    { label: 'Email', href: `mailto:${EMAIL}`, external: false }, // [P]
    { label: 'Résumé (PDF)', href: RESUME, external: true }, // [P]
  ],
  email: EMAIL, // [P]
  emailNote: 'Email is the fastest way to reach me.', // [Z contact]
  // The full-screen contact page (Andrew 2026-10-20: "expanded to a page ... a quick way to send
  // out an email to me"): the one-tap row's label, and the subject Email me fills in.
  quick: 'One tap', // [Andrew 2026-10-20] (needs sign-off)
  mailSubject: 'Hello from andliu.dev', // [Andrew 2026-10-20] (needs sign-off)
} as const;

// The contact form in the footer card (components/site/contact-form.tsx). It always renders now
// (2026-10-20): with the Worker URL set at build time it sends through the Worker
// (worker/CONTACT.md); without it, Send opens the visitor's mail app with the message filled in.
// All new [UI] wording: NEEDS ANDREW'S SIGN-OFF. Limits match worker/contact.js.
// Read by components/site/contact-form.tsx only.
export const CONTACT_FORM = {
  heading: 'Or write me a letter', // [UI] 2026-11-03, the form is a letter card now; the heading's full reading (needs sign-off)
  headingLead: 'Or write me', // [UI] the part that stays (needs sign-off)
  headingFlip: ['a letter', 'an email'], // [Andrew 2026-11-11] "a letter" flips to "an email", like LIU in the hero (needs sign-off)
  // The Open button went 2026-12-02 (Andrew: "don't have the full screen button top right"), and
  // expand, expandName, collapse and fullNote went with it. The popup itself came back later that
  // day as the same card lifted off the page (components/site/contact-form.tsx, useLetterPopup;
  // opened by the header's Contact me and by the chat, see components/site/open-letter.tsx), so
  // `close` below is still read: it names that popup's X.
  required: 'Required', // [UI] Google Forms' red note in the form's top right (Andrew 2026-11-19)
  close: 'Close the letter', // [UI] the popup's X; the letter stays on the page, filled in (2026-12-02) (needs sign-off)
  // The usual contact form (Andrew 2026-11-23): two boxes side by side, then the message.
  name: 'Name', // [UI] optional; a blank one is sent as anonName (needs sign-off)
  namePlaceholder: 'Your name', // [UI] (needs sign-off)
  contact: 'Email or phone', // [Andrew 2026-11-11] required: a phone number or an email (needs sign-off)
  contactPlaceholder: 'So I can write back', // [Andrew 2026-10-31] his hint, now inside the box (needs sign-off)
  contactHint: 'So I can write back.', // [Andrew 2026-10-31] (needs sign-off)
  // The checker beside the box, as they type (Andrew 2026-11-11: "an auto checker to verify").
  verify: { email: 'Email', phone: 'Phone', neither: 'Not an email or phone yet' }, // [UI] (needs sign-off)
  // "I'm looking for...": one multiple choice question, lettered like a quiz (Andrew 2026-11-11,
  // replacing the "A little about you" box). The form sends the answer in the Worker's `about` field as "Looking for: A".
  looking: {
    label: "I'm looking for (optional, pick any)", // [Andrew 2026-11-11] (needs sign-off)
    more: 'Tell me more', // [Andrew 2026-11-11] the box that opens under "Something else" (needs sign-off)
    options: ['To hire you', 'A website', 'A mobile app', 'Frontend design', 'Tutoring', 'Something else'], // "An online store" removed 2026-11-11; the last one opens the "Tell me more" box // [Andrew 2026-11-11] his list: hiring, a project (frontend design, website, mobile app, e-commerce), tutoring, other (needs sign-off)
    sentAs: 'Looking for:', // [D] how the picks read in the email
  },
  message: 'Message', // [UI] (needs sign-off)
  format: "A little about you, why you're writing, and what you'd like to happen next.", // [Andrew 2026-10-31] the message box's placeholder (needs sign-off)
  // Talking instead of typing. Shown only where the browser has speech recognition (components/site/use-dictation.ts).
  dictation: {
    start: 'Dictate', // [UI] (needs sign-off)
    stop: 'Stop', // [UI] (needs sign-off)
    listening: 'Listening...', // [UI] (needs sign-off)
    privacy: 'Your browser may send your voice to its servers to turn it into text.', // [UI] Chrome does; never promise it stays on the device (needs sign-off)
    blocked: 'The mic is blocked. Allow it in your browser, or just type.', // [UI] (needs sign-off)
    noMic: 'No mic found. You can still type.', // [UI] (needs sign-off)
    failed: 'Dictation is not working right now. You can still type.', // [UI] network errors, and browsers with no speech service (needs sign-off)
    stopped: 'The mic stopped. Press Dictate to keep going.', // [UI] after a minute of quiet, or when the browser ends it (needs sign-off)
  },
  // Shown one after another while a message sends; the check mark only follows a real success.
  steps: ['Checking your message...', "Checking today's limit...", 'Handing it to the mail service...'], // [Andrew 2026-10-31] (needs sign-off)
  botcheck: 'Leave this empty', // [UI] the honeypot's label, read by bots only (needs sign-off)
  send: 'Send', // [UI] (needs sign-off)
  sending: 'Sending', // [UI] (needs sign-off)
  // The signature pad under the message (components/site/signature-pad.tsx), opened in place by `add`. Optional.
  sign: {
    label: 'Sign it (optional)', // [Andrew 2026-11-11] "ask them to optionally sign" (needs sign-off)
    add: 'Sign here (optional)', // [Andrew 2026-11-11] the pill under the message that opens the pad: "include sign here at the bottom" (needs sign-off)
    hint: 'Draw your signature above the line', // [UI] (needs sign-off)
    area: 'Signature pad, empty. Draw with a mouse, finger or pen.', // [UI] read by screen readers (needs sign-off)
    signed: 'Signature pad, signed.', // [UI] read by screen readers (needs sign-off)
    undo: 'Undo', // [UI] (needs sign-off)
    clear: 'Clear', // [UI] (needs sign-off)
  },
  sentUnsigned: 'Sent. It is in my inbox now, but the signature did not come through.', // [UI] only when the mail Worker predates the signature (needs sign-off)
  sent: 'Sent. It is in my inbox now.', // [UI] (needs sign-off)
  // The Worker needs a name for the subject line; a blank one is sent as this.
  anonName: 'A visitor to andliu.dev', // [Andrew 2026-10-20] (needs sign-off)
  sentTitle: 'Message received.', // [Andrew 2026-11-11] was 'Got it.'; the mailbox scene above it went 2026-11-19 (needs sign-off)
  again: 'Send another', // [Andrew 2026-11-11] was 'Write another' (needs sign-off)
  viaMail: 'Send opens your mail app with this filled in.', // [Andrew 2026-10-20] the hint when no Worker is set (needs sign-off)
  handoff: 'Your mail app should open with this message. Press send there.', // [Andrew 2026-10-20] (needs sign-off)
  suspended: 'Email suspended', // [Andrew 2026-10-31] the chip on the greyed-out form once the daily cap is hit (needs sign-off)
  errors: {
    name: 'Keep your name under 100 characters.', // [Andrew 2026-10-20] name is optional now (needs sign-off)
    contact: 'Keep this under 200 characters.', // [Andrew 2026-10-31] (needs sign-off)
    contactNeeded: 'An email or a phone number, so I can write back.', // [Andrew 2026-11-11] required now (needs sign-off)
    about: 'Keep this under 500 characters.', // [Andrew 2026-10-31] (needs sign-off)
    messageShort: (words: number) => `A few more words, please. You have ${words} ${words === 1 ? 'word' : 'words'} so far.`, // [UI] with a word count (Andrew 2026-11-11) (needs sign-off)
    messageLong: 'Keep it under 5000 characters.', // [UI] (needs sign-off)
    fix: 'Fix the highlighted fields, then send again.', // [UI] (needs sign-off)
    rate: 'Too many messages from here. Try again later.', // [UI] now also the 4-a-day limit, so not "in a minute" (needs sign-off)
    failed: 'That did not send. Press Copy email and write to me from your own mail instead.', // [UI] 2026-11-12: Email me opens this same letter now, so it is no way out; was 'Tap Email me or copy my address instead.' (needs sign-off)
  },
} as const;

// The site footer (components/site/footer.tsx), after the footer of Andrew's Focus Family guide:
// a "skip ahead" list of the questions a visitor arrives with, each answered by a link, and a
// brand column. The questions and answers are new [UI] wording: NEEDS ANDREW'S SIGN-OFF.
// `icon` names an icon in footer.tsx; `external` opens a new tab.
// Read by components/site/footer.tsx; CONTENTS below reuses its first two answers as row titles.
export const FOOTER_SKIP = {
  heading: 'In a hurry? Skip ahead.', // [UI] after the Focus Family guide's footer (needs sign-off)
  note: 'Pick the one thing you came for.', // [UI] (needs sign-off)
  label: 'Skip ahead', // [UI] the link list's accessible name (needs sign-off)
  links: [
    { q: 'I want to see what he built.', a: 'Projects', href: '#work', icon: 'work', external: false }, // [UI] (needs sign-off)
    { q: 'Where has he worked?', a: 'Timeline', href: '#experience', icon: 'experience', external: false }, // [UI] (needs sign-off)
    { q: 'I need his résumé.', a: 'Résumé (PDF)', href: RESUME, icon: 'resume', external: true }, // [UI][P] (needs sign-off)
    { q: 'How do I reach him?', a: 'Email', href: `mailto:${EMAIL}`, icon: 'email', external: false }, // [UI][P] (needs sign-off)
    { q: 'What does he do for fun?', a: 'Off the clock', href: '#island', icon: 'fun', external: false }, // [UI][P] (needs sign-off)
  ],
  blurb: IDENTITY.line, // [P]
  copyright: '© 2026 Andrew Liu', // [P] moved here from the island's end card
  social: [
    { label: 'GitHub', href: GITHUB, icon: 'github' }, // [P]
    { label: 'LinkedIn', href: LINKEDIN, icon: 'linkedin' }, // [P]
  ],
} as const;

// The AND/LIU mark (header and footer): his handle, andliu, set over two lines.
// Read by components/site/mark.tsx, which the header and the footer both draw.
export const MARK = { top: IDENTITY.first.slice(0, 3), bottom: IDENTITY.last } as const; // [P] derived: "AND" over "LIU"

// The résumé preview between Contact and the island (app/sections/resume.tsx). The image is page
// one of RESUME, rendered offline (the command is in resume.tsx).
// Read by app/sections/resume.tsx and app/sections/resume.client.tsx.
export const RESUME_PREVIEW = {
  title: 'Résumé', // [P] same word as MICROCOPY.resumeShort
  line: 'Everything above on one page: Blueberry, my internship and tutoring, two projects, and UMD.', // [R] (needs sign-off)
  open: 'Open PDF', // [UI] (needs sign-off)
  download: 'Download', // [UI] (needs sign-off)
  enlarge: 'Read the résumé full size', // [UI] the page image button's name (needs sign-off)
  close: 'Close', // [UI]
  noInline: 'This browser cannot show the PDF here, so this is the page as an image.', // [UI] (needs sign-off)
  file: 'andrew-liu-resume.pdf', // [plan] the Download file name
  // The small framed photo at the text block's bottom right (Andrew 2026-10-17), cropped square
  // from his Golden Gate photo at full resolution (700) and lightly sharpened, so the tilt has
  // detail to resample; the caption sits in the frame's foot, the place as an Instagram-style tag
  photo: { src: '/images/me/golden-gate.webp', srcSm: '/images/me/golden-gate-sm.webp', w: 700, h: 700, alt: 'Andrew at the Golden Gate Bridge, smiling with two thumbs up', caption: '(me)', place: '@Golden Gate', enlarge: 'Open the photo full size',
    // Opened, the photo takes the light of the visitor's time of day (lib/sun.ts, Andrew 2026-10-25). Night is queued: it shows plain. lib/sun.ts is gone from the repo and nothing reads `light` today.
    light: { dawn: 'at dawn', day: 'in the midday sun', dusk: 'at dusk' },
    // him alone (hero.tsx's cut-out), laid back over the sky effects so they never tint his face; it sits at 148,235 of the 700 frame
    cutout: '/images/me/golden-gate-cutout.webp' }, // [Andrew 2026-10-17]
  clickHere: 'click here!', // [Andrew 2026-10-17] the note pointing at the page card
  image: {
    // 2026-10-17: sharper (Andrew: "much clearer to look at"). 1600 covers the 520px card grown
    // 15% on hover at 2x; 800 is the 1x size. Rendered at 400 dpi, q=88.
    src: '/images/resume/resume-p1.webp', w: 1600, h: 2071,
    small: '/images/resume/resume-p1-sm.webp', smallW: 800,
    alt: "Page one of Andrew Liu's résumé: experience at Blueberry, Minnodi and Education One, projects, skills, UMD, and leadership.", // [R] (needs sign-off)
  },
} as const;

// The island, project 07: the page's finale (app/sections/island.tsx).
// Read by app/sections/island.tsx, components/site/closing/island-door.tsx,
// components/site/menu.tsx and the prompt builder (also by
// the live 3D island, deleted 2026-12-05; it is in git history).
export const ISLAND = {
  eyebrow: '05 / The island', // [P] renumbered after On a phone (2026-10-20); numbered as its Contents row, like every other eyebrow (calibrate F1, 2026-10-08)
  titleTop: 'THE RÉSUMÉ', // [inventory 2.4]
  titleBottom: 'ISLAND', // [inventory 2.4]
  tagline: 'Every place on the island is one line of the résumé.', // [Z]
  previewTitle: 'The résumé island', // [plan 4.10] iframe title in preview
  gameTitle: "Andrew Liu's island, a small driving game", // [P] app/island-section.tsx iframe title (file gone; nothing reads gameTitle today)
  src: '/island/index.html', // [plan 4.10]
  poster: 'islandS3', // IMAGES key
  door: 'The résumé island: open the game', // [UI] the island reel's link name, since the video has no text (needs sign-off)
  confirm: { question: 'Check it out?', enter: 'Play', stay: 'Stay' }, // [UI] the island's confirm popup; Andrew 2026-11-19: shorter (was 'Head to the island?', 'Enter the island', 'Stay here')
  loading: 'Loading', // [UI] the pill over the island until its first frame (Andrew 2026-11-19); the dots after it are drawn, not typed. Only components/site/island3d/ reads it now, and nothing imports that since the reel (2026-12-02): drop both together
  // The reel that replaced the live 3D island (Andrew 2026-12-02: "a pre-generated video of a few
  // aerial wide arc shots of the actual game"). Filmed from the game by scripts/capture-island.mjs;
  // rerun it after the game changes. -sm is the phone cut (854x480).
  reel: {
    webm: '/media/island/island-reel.webm', mp4: '/media/island/island-reel.mp4',
    webmSm: '/media/island/island-reel-sm.webm', mp4Sm: '/media/island/island-reel-sm.mp4',
    poster: '/media/island/island-reel.jpg',
  },
  // [UI] one caption per shot, with the second it starts in the reel (capture-island.mjs SHOTS, each
  // shot's length less its 0.6 s crossfade). Change these with the shots, or the captions drift.
  chapters: [
    { at: 0, label: 'Coming in from the sea' },
    { at: 6.4, label: 'The Island Loop' },
    { at: 12.8, label: 'Spring at the chapel' },
    { at: 17.2, label: 'Inside the Blueberry Lab' }, // added 2026-12-24 with the interior shot (Andrew 2026-12-03: "add one view shot of the interior of one of the buildings")
    { at: 21.1, label: 'Skills Alley' },
    { at: 25.5, label: 'Autumn' },
    { at: 30.4, label: 'Winter' },
  ],
} as const;

// ---------------------------------------------------------------------------------------------
// About (5)
// ---------------------------------------------------------------------------------------------

// The /about page's words. Read by app/about/page.tsx, components/site/menu.tsx and the prompt
// builder.
export const ABOUT = {
  eyebrow: 'Frederick, MD. College Park, MD.', // [R]
  title: 'ABOUT *andrew.*', // [plan 5] two voices
  heading: 'Everything I build keeps asking the same question: how does a hard idea become something someone else can use?', // [Z clinic] reworded 2026-11-23, pre-dental is off the page (needs sign-off)
  things: [
    { title: 'Product and learning design', line: 'Blueberry, a team of four.' }, // [R][P] four per Andrew 2026-10-06
    { title: 'Front-end engineering', line: 'React 19, TypeScript, Vite, Tailwind v4.' }, // [R]
    { title: 'Chemistry tooling', line: 'RDKit.js grading, an SVG molecule renderer, the mechanism trainer.' }, // [R][P]
    { title: 'AI workflows', line: 'Browser Use docs adopted by 200+ contributors, fixes checked against live agent runs.' }, // [R]
    { title: 'Teaching', line: 'Anatomy to physics at Education One, SAT gains of 100 to 300 points.' }, // [R]
    { title: 'Community', line: 'Focus Family at KCM, 25+ students mentored.' }, // [R]
  ],
  stats: [
    { value: 2000, suffix: '+', label: 'Browser Use users' }, // [R]
    { value: 200, suffix: '+', label: 'contributors using my guides' }, // [R]
    { value: 25, suffix: '+', label: 'students mentored' }, // [R]
    { value: 4, suffix: '', label: 'on the Blueberry team' }, // [R] four per Andrew 2026-10-06
  ],
  educationTitle: 'Education and skills', // [plan 5]
  offTitle: 'Off the clock', // [P][Z yard]
} as const;

// Read by app/about/page.tsx and the prompt builder; UMD below reuses its coursework.
export const EDUCATION = {
  school: 'University of Maryland, College Park', // [R]
  degree: IDENTITY.degree, // [R][Z umd]
  expected: 'Expected May 2027', // [R][Z umd]
  coursework: [
    'Machine Learning', 'Computational Genomics', 'Algorithms', 'Data Science',
    'Programming Languages', 'Computer Systems', 'Web Development',
  ], // [R][Z umd]
  courseworkLabel: 'Coursework', // [R]
  certsLabel: 'Certifications', // [R]
} as const;

// The inventory (2.6) has five groups, in inventory order.
// Read by app/about/page.tsx and the prompt builder.
export const SKILLS = [
  { group: 'Languages', items: ['Python', 'TypeScript', 'JavaScript', 'Kotlin', 'Java', 'SQL'] }, // [R][Z skills]
  { group: 'Frameworks and tools', items: ['React', 'Vite', 'Tailwind', 'Node/Express', 'Supabase', 'PostgreSQL', 'Firebase', 'MongoDB', 'NumPy', 'Google Apps Script', 'Git', 'GitHub Actions'] }, // [R][Z skills]
  { group: 'AI engineering', items: ['Agentic coding workflows', 'LLM API integration (Claude, Gemini)', 'Prompt and spec design', 'Evaluating AI output against live runs'] }, // [R][Z skills]
  { group: 'Chemistry tooling', items: ['RDKit.js', 'A custom SVG molecule renderer', 'Ketcher', 'cairosvg/ffmpeg pipelines'] }, // [R][P]
  { group: 'Teaching and writing', items: ['STEM tutoring', 'Technical guides', 'Procedure docs', 'An investor deck'] }, // [R]
] as const;

// Read by app/about/page.tsx and the prompt builder.
export const CERTS = [
  { name: 'AI Fluency and Claude 101', issuer: 'Anthropic' }, // [R]
  { name: 'Career Essentials in Generative AI', issuer: 'Microsoft and LinkedIn' }, // [R]
] as const;

// ---------------------------------------------------------------------------------------------
// Chat (6.2 to 6.4). Answers from research 3.5, built only from the inventory.
// ---------------------------------------------------------------------------------------------

// The questions the chat offers before a visitor types. Read by components/chat/chat-panel.tsx.
export const CHAT_SUGGESTIONS = [
  'What is Blueberry?', 'What has he built?', 'What is his experience?', 'How do I reach him?',
] as const; // [research 3.5]; the third was 'Why pre-dental?' until 2026-11-23

// The offline answers. components/chat/chat-panel.tsx imports this and hands it to the keyword
// router in components/chat/fallback.ts: the rule with the most `keywords` found in the question
// gives its `answer`, and `default` is the reply when no rule matches. The prompt builder also
// gives these answers to the model as approved facts.
export const CHAT_FALLBACK = {
  rules: [
    { intent: 'blueberryRole', keywords: ['role', 'title', 'do at', 'did at', 'investor', 'team'],
      answer: `${BLUEBERRY_TITLE} of Blueberry since Aug 2026. He turned a flashcard tool built for classmates into an AI-assisted organic chemistry learning platform, leads product and learning-science design for a team of four, wrote the 19-slide investor deck, and shipped a custom SVG molecule renderer, a curved-arrow mechanism trainer and in-browser grading with RDKit.js.` }, // [R] derived from BLUEBERRY_TITLE
    { intent: 'blueberry', keywords: ['blueberry', 'chem', 'organic', 'startup', 'founder'],
      answer: `Andrew is ${BLUEBERRY_TITLE.toLowerCase()} of Blueberry, an organic chemistry learning platform he has built since Aug 2026: lessons, a mechanism trainer where you draw the arrows, and flashcards that find your weak spots. He leads product for a team of four. Try it at andliu7.github.io/blueberry.` }, // [research 3.5][R][S] derived from BLUEBERRY_TITLE
    { intent: 'projects', keywords: ['project', 'built', 'work', 'portfolio'],
      answer: 'Blueberry (organic chemistry learning, with a pathway game and flashcards), Second Brain (a personal operating system for notes, food, workouts and goals), a Python pipeline that turns SVG reaction frames into narrated videos, and the Focus Family publishing guide. Scroll to Work for links.' }, // [research 3.5]
    { intent: 'experience', keywords: ['experience', 'job', 'intern', 'minnodi', 'browser use', 'tutor'],
      answer: `${BLUEBERRY_ROLE} of Blueberry (2026 to now); AI intern at Minnodi on Browser Use (summer 2025), whose guides were adopted by 200+ contributors; math and science tutor at Education One (2025 to 2026), where SAT students gained 100 to 300 points; Focus Family leader at UMD (2025 to now).` }, // [research 3.5] derived from BLUEBERRY_TITLE
    { intent: 'education', keywords: ['school', 'umd', 'maryland', 'major', 'degree', 'class', 'course', 'graduate'],
      answer: 'B.S. Computer Science at the University of Maryland, expected May 2027. Coursework includes machine learning, computational genomics, algorithms and data science.' }, // [research 3.5]
    // Only when asked: 'why' is no longer a keyword (2026-11-23), so "why should we hire him?" does not land here.
    { intent: 'dental', keywords: ['dent', 'pre-dental', 'teeth'],
      answer: 'Future dentist, current builder. CS and pre-dental keep asking the same question: how does a hard idea become something someone else can use?' }, // [research 3.5][Z clinic]
    { intent: 'skills', keywords: ['skill', 'stack', 'language', 'react', 'python', 'typescript', 'ai'],
      answer: 'Python, TypeScript, JavaScript, Java, Kotlin and SQL; React, Vite, Tailwind, Supabase and Postgres; plus agentic coding and Claude and Gemini API work, always checked against live runs.' }, // [research 3.5]
    { intent: 'personal', keywords: ['hobby', 'fun', 'free time', 'cook', 'lift', 'garden', 'faith'],
      answer: 'Off the clock: cooking, lifting, faith, and a growing interest in landscape design. He loves the UMD garden, and someday wants a garden of his own with spices on hand. Faith is why the guides he writes for his campus community matter to him.' }, // [P][Z yard] written under plan A12; since [Andrew 2026-10-06] gardening goes with cooking (still true as worded)
    { intent: 'island', keywords: ['island', 'game', 'play'],
      answer: 'The island at the bottom of the page is his résumé as a little world: every building is one line of it. It is opt-in, and it opens full screen when you choose to play.' }, // [research 3.5]
    { intent: 'resume', keywords: ['resume', 'résumé', 'cv'],
      answer: 'His résumé is one page: Blueberry, his internship and tutoring, two projects, and UMD. The button below takes you straight to it, and the PDF opens from there.' }, // [UI] Andrew 2026-11-19: the chat takes you to the résumé (needs sign-off)
    { intent: 'contact', keywords: ['contact', 'email', 'hire', 'reach', 'linkedin', 'github', 'message'],
      answer: 'The quickest way is the Contact me tab at the top right: it opens a short letter that goes straight to his inbox. Or email zeus.andrewliu@gmail.com. GitHub: github.com/andliu7.' }, // [research 3.5]; Andrew 2026-11-19: points to the Contact me tab (needs sign-off)
  ],
  default: "I can tell you about Andrew's projects, experience, school, skills or life off the clock. For anything else, email zeus.andrewliu@gmail.com.", // [research 3.5]
} as const;

// ---------------------------------------------------------------------------------------------
// UMD, now the first stop on the Experience timeline (app/sections/experience.umd.tsx), and the
// contents (contents.tsx). The College Park section was retired 2026-10-20 (Andrew: "the second
// (UMD) page is going to be removed"). New [UI] wording: NEEDS ANDREW'S SIGN-OFF.
// ---------------------------------------------------------------------------------------------

// Read by app/sections/experience.umd.tsx.
export const UMD = {
  place: 'College Park, MD', // [R] the timeline's label over the stop (the strip's first, Andrew 2026-10-20)
  when: EDUCATION.expected, // [R] the Coursework card's ink chip, as JOBS[].when on the role cards
  degree: IDENTITY.degree, // [R] derived from IDENTITY
  tags: ['UMD Barbell Club', 'Focus Family at KCM', 'The UMD garden'], // [Andrew 2026-10-06 via lead brief, as EVENING gym][R][Z yard] (needs sign-off)
  // A logo on each club pill, in the same order as tags (Andrew 2026-10-28: add these and the terrapin
  // to Along the way): the barbell-club terrapin, Kharis Campus Ministry, the UMD Community Learning Garden
  tagLogos: ['/images/umd/club-barbell.webp', '/images/umd/kcm.webp', '/images/umd/garden.webp'],
  // Where each logo goes when pressed (Andrew 2026-10-28), a new tab: the clubs' Instagram pages, in tag order
  tagLinks: [
    { href: 'https://www.instagram.com/umdbarbell/', label: 'UMD Barbell Club on Instagram' },
    { href: 'https://www.instagram.com/umdkcm/', label: 'Kharis Campus Ministry on Instagram' },
    { href: 'https://www.instagram.com/umdclgarden/', label: 'UMD Community Learning Garden on Instagram' },
  ],
  courseworkLabel: EDUCATION.courseworkLabel, // [R]
  coursework: EDUCATION.coursework, // [R][Z umd]
  clubsLabel: 'Clubs', // [Andrew 2026-10-20] the club pills' accessible name, now in the stop's foot (needs sign-off)
  schoolShort: IDENTITY.schoolShort, // [P] after the degree on the Coursework card
  sweat: 'Make the terrapin sweat', // [Andrew 2026-10-06 via lead] the terrapin button's name (needs sign-off)
} as const;

// The two pinned horizontal strips (Experience's timeline, Off the clock's evening) share these:
// the Esc hint and the auto-play button's two states (components/site/strip-autoplay.tsx).
// Read by app/sections/experience.tsx and components/site/strip-autoplay.tsx.
export const STRIP = {
  esc: 'Press any key to skip', // [UI] Andrew 2026-10-07 asked for Esc to pass both strips; 2026-10-28: any key (needs sign-off)
  autoOn: 'Auto: on, tap to stop', // [UI] Andrew 2026-10-07: animates through by default, a red button turns it off (needs sign-off)
  autoOff: 'Auto: off, tap to play', // [UI] the same button once off, green (needs sign-off)
  skip: 'Skip section', // [UI] Andrew 2026-10-25: "make a button to skip the section" (needs sign-off)
  scrub: 'Timeline position', // [UI] the progress bar as a slider, read aloud only; 2026-12-02 "if you grab the bar" (needs sign-off)
} as const;

// The "Where to?" list. Read by app/sections/contents.tsx.
// The contents rows: each points at a section that exists on the page. Titles are the footer's
// skip-ahead answers and the section names; the lines under them are derived from the data.
// Pattern: `sub` and `meta` are computed from the other constants when this file loads, so a row
// cannot fall out of step with the data it points at.
export const CONTENTS = {
  eyebrow: '00 / Contents', // [UI] from the approved design (needs sign-off)
  title: 'WHERE TO?', // [UI] from the approved design (needs sign-off)
  note: 'You do not have to read this front to back. Pick the part you came for.', // [UI] from the approved design (needs sign-off)
  label: 'Contents', // [UI] the list's accessible name (needs sign-off)
  spin: 'Spin the compass', // [UI] the compass sticker's button name (needs sign-off)
  rows: [
    // The Blueberry chapter first (Andrew, 2026-10-06: "Where to?" should go into "From flashcards
    // to a platform", numbered 01 as the start of the list).
    { href: '#phones', title: 'Blueberry on a phone', sub: PHONES.shots.slice(0, 4).map(s => s.title).join(', '), meta: `${PHONES.shots.length} screens` }, // [Andrew 2026-10-20] sub and meta derived from PHONES (needs sign-off)
    { href: '#work', title: FOOTER_SKIP.links[0].a, sub: PROJECTS.slice(0, 4).map(p => p.title).join(', '), meta: `${PROJECTS.length} projects` }, // [UI] derived from FOOTER_SKIP and PROJECTS
    { href: '#experience', title: FOOTER_SKIP.links[1].a, sub: [UMD.schoolShort, ...JOBS.map(j => j.org)].join(', '), meta: `${JOBS.length} roles` }, // [UI] derived from FOOTER_SKIP and JOBS; UMD added [Andrew 2026-10-20] first, as it now opens the timeline (needs sign-off)
    { href: '#contact', title: 'Say hi', sub: CONTACT.links.map(l => l.label).join(', '), meta: null }, // [P][Z contact] title was CONTACT.eyebrow's wording until that became '04 / Contact me'; links derived
    // One row for the island finale, which also holds Off the clock's evening reel (2026-10-07).
    { href: '#island', title: ISLAND.previewTitle, sub: ISLAND.tagline, meta: OFF_CLOCK.title }, // [plan 4.10][Z] tagline; meta [P][Z yard] as OFF_CLOCK.title
  ],
} as const;

// ---------------------------------------------------------------------------------------------
// Structure: the sections (plan 1.1 and 1.2 planned ten; the table has nine rows today, eight of
// them on the page), the budget, the grounds and gradients
// ---------------------------------------------------------------------------------------------

// The flat colours a section can sit on, and the named gradients. Ground is imported by
// app/motion.tsx and components/site/section-state.ts; Gradient by
// components/ui/gradient-backgrounds.tsx.
export type Ground = 'paper' | 'apricot' | 'berry' | 'berry-deep' | 'ink';
export type Gradient = 'paper-apricot' | 'berry-deep' | 'paper-berry';

// Relative luminance of each flat ground (plan 1.2). Integration asserts it never increases.
// Unused as of 2026-12-04: nothing imports this.
export const GROUND_LUMINANCE: Record<Ground, number> = {
  paper: 0.86, apricot: 0.68, berry: 0.09, 'berry-deep': 0.02, ink: 0.008,
}; // [plan 1.2]

// `label` is the header's centre pill (null hides it); `budget` is in viewports of the 1440x900
// reference; `kind` says whether it is a cap or a floor; `project` counts toward the project share;
// `texture` isolates the section as a stacking context (app/globals.css, section[data-texture]); on berry-deep sections only, components/site/contour-bg.tsx paints contour lines inside that context (2026-10-07).
// The island finale is the last section; Off the clock's evening lives inside it (2026-10-07).
// Read by app/motion.tsx and components/site/header.tsx; section() and sectionAttrs() below look
// rows up in it. The 'blueberry' row has no section on the page today (app/page.tsx renders no
// element with that id: the chapter is cut). The row is still read as data: its id is in
// motion.tsx's set of known ids, header.tsx's label map, BUDGET.projectIds and the SectionId
// type, and app/sections/contents-icons.tsx keeps a '#blueberry' icon. app/page.tsx places
// #resume before #island, as here.
// TypeScript: `as const satisfies T` (the closing lines of the list) does two jobs. `satisfies`
// checks every row against the shape T, and `as const` still keeps each row's exact values as
// its type, which SectionId below relies on.
export const SECTIONS = [
  { id: 'top', ground: 'paper', gradient: 'paper-apricot', label: null, budget: 1.0, kind: 'cap', project: false, pinned: false, texture: true },
  { id: 'contents', ground: 'paper', gradient: null, label: null, budget: 1.0, kind: 'cap', project: false, pinned: false, texture: true },
  // Budget measured 2026-10-21 at 1440x900: 1,561px (the head, the line of prints alone on its
  // band, the stack strip), down from 1,732px with FOR REAL! and the website carousel; 1,355px at
  // 375x812, down from 1,968px; 1,370px at 1366x768 (1.78), down from 1,529 (1.99, over the cap)
  // once the line and the chapter's air shrink on short screens (blueberry.css, "Short laptop
  // screens"). A cap now: the old 3.6 floor was scroll length for a pinned phone
  // stage that is long gone, and blueberry.css had to switch it off.
  // (blueberry.css went with the chapter; it is not in the repo.)
  // [Andrew 2026-10-21] "I want to make it smaller so it's easier to scroll through"
  { id: 'blueberry', ground: 'berry-deep', gradient: 'berry-deep', label: 'Blueberry', budget: 1.8, kind: 'cap', project: true, pinned: true, texture: true },
  // Blueberry on a phone (app/sections/phones.tsx), the chapter's screens at phone size [Andrew 2026-10-20].
  // Budget measured 2026-11-03 at 1440x900: 1,193px (the six phones fanned as one hand of cards,
  // 246px each, under a two-line head; it was 3,128 with the pinned head and two drifting columns).
  // [rethink 2026-11-03] "one day, scrolled": cut to about one and a half screens (needs sign-off)
  { id: 'phones', ground: 'paper', gradient: null, label: 'Blueberry', budget: 1.6, kind: 'cap', project: true, pinned: false, texture: true },
  { id: 'work', ground: 'apricot', gradient: null, label: 'Projects', budget: 4.2, kind: 'floor', project: true, pinned: false, texture: true },
  // Impact (#impact) was folded into the project captions 2026-11-03 (WORK_STATS); its section is gone.
  { id: 'experience', ground: 'apricot', gradient: null, label: 'Experience', budget: 1.0, kind: 'cap', project: false, pinned: false, texture: true },
  // Contact sits between the two horizontal strips (Andrew 2026-10-07: "two horizontal scrolls is a lot").
  { id: 'contact', ground: 'berry', gradient: null, label: 'Contact', budget: 0.75, kind: 'cap', project: false, pinned: false, texture: true },
  // The résumé preview, between Contact and the island (2026-10-07); no Contents row on purpose.
  { id: 'resume', ground: 'berry-deep', gradient: null, label: 'Résumé', budget: 0.9, kind: 'cap', project: false, pinned: false, texture: true },
  { id: 'island', ground: 'ink', gradient: null, label: 'Island', budget: 1.3, kind: 'cap', project: false, pinned: false, texture: true },
] as const satisfies readonly {
  id: string; ground: Ground; gradient: Gradient | null; label: string | null;
  budget: number; kind: 'cap' | 'floor'; project: boolean; pinned: boolean; texture: boolean;
}[]; // [plan 1.1, 1.2] labels are the section names [P]

// The union of every id in the table: 'top' | 'contents' | 'blueberry' | ... Built from the table
// ([number] is any row, ['id'] is its id field), so adding a row adds an id. Imported by
// app/motion.tsx, components/site/section-state.ts and components/chat/chat-panel.tsx.
export type SectionId = (typeof SECTIONS)[number]['id'];

// The page-length budget from the plan, in viewports. Unused as of 2026-12-04: nothing imports this.
// Pattern: Object.fromEntries turns a list of [key, value] pairs into an object, as dict(pairs)
// does in Python.
export const BUDGET = {
  viewport: 900, // px, the 1440x900 reference viewport
  maxTotal: 18.0, // viewports
  plannedTotal: 17.75,
  projectIds: ['blueberry', 'phones', 'work'],
  projectShareMin: 0.48, // (#blueberry + #phones + #work) over the total
  experienceMaxPx: 900, // #experience at 1440x900 (plan A10)
  maxPins: 3,
  sections: Object.fromEntries(SECTIONS.map(s => [s.id, { budget: s.budget, kind: s.kind }])) as Record<SectionId, { budget: number; kind: 'cap' | 'floor' }>,
} as const; // [plan 1.1]

// Looks one row of SECTIONS up by id, and throws if there is none. Called by sectionAttrs below
// and by components/chat/chat-panel.tsx.
export function section(id: SectionId) {
  const found = SECTIONS.find(s => s.id === id);
  if (!found) throw new Error(`Unknown section ${id}`);
  return found;
}

// The attributes every section root spreads, so ids, grounds, gradients and budgets can never
// drift from the table above: <section {...sectionAttrs('top')} className="hero">.
// data-gradient and data-texture are omitted (undefined) where the table says none.
// Called by the section files under app/sections/: contact, contents, experience, hero, island,
// phones, projects and resume.
// TypeScript: `a ?? b` means "a, unless a is null or undefined, in which case b".
export function sectionAttrs(id: SectionId) {
  const s = section(id);
  return {
    id: s.id,
    'data-ground': s.ground,
    'data-gradient': s.gradient ?? undefined,
    'data-budget': s.kind,
    'data-texture': s.texture ? '' : undefined,
    style: { '--budget': String(s.budget) } as Record<string, string>,
  };
}

// ---------------------------------------------------------------------------------------------
// Images (plan 2.6). `w` and `h` are the declared size of the largest file; `sm` is the 800px
// variant where one exists. `owner` says who produces it; scripts/check-text.mjs checks that
// every file that exists is at least `w` wide. Island imagery appears only inside #island.
// ---------------------------------------------------------------------------------------------

// The shape of one IMAGES entry. Imported by components/site/work/shot.tsx.
export type ImageEntry = {
  src: string; w: number; h: number; sm?: string; smW?: number;
  alt: string; owner: 'exists' | 'foundation' | 'capture'; sections: readonly string[];
  gated?: 'secondBrainShot'; srcset?: readonly { src: string; w: number }[];
  /** A looping, silent video of the same picture; the image is its poster and the reduced-motion still. */
  video?: string;
};

// Read by app/sections/projects.tsx, components/site/work/shot.tsx,
// components/chat/chat-panel.tsx and scripts/check-text.mjs (also by
// the live 3D island, deleted 2026-12-05; it is in git history).
export const IMAGES = {
  skyCloudSea: { src: '/images/photo/sky-cloud-sea.webp', w: 2000, h: 1333, alt: '', owner: 'exists', sections: ['offclock'] },
  // Blueberry's own drawing of a Grignard reagent and a ketone (its lessons render it with RDKit),
  // copied from grignard-app-source/public/reactions/grignard-addition-ketone-start-light.svg
  // @ 4a07a3c. Real product art, so it stands in wherever the site shows "what he builds".
  bbHome: { src: '/images/work/blueberry-home.webp', w: 1600, h: 1000, sm: '/images/work/blueberry-home-800.webp', smW: 800, alt: 'The Blueberry home page', owner: 'capture', sections: ['top', 'blueberry', 'work'] },
  bbLesson: { src: '/images/work/blueberry-lesson.webp', w: 1600, h: 1000, sm: '/images/work/blueberry-lesson-800.webp', smW: 800, alt: "The twelve sections of Blueberry's CHEM241 course", owner: 'capture', sections: ['blueberry'] },
  // Captured 2026-10-06 from the live site in headless Chrome (SwiftShader), 2x, each mid-use: a
  // card flipped to its rating buttons (800x600 viewport, the review run is full width), the
  // pathway, and a curved arrow held mid-drag in the trainer. Cropped 4:3 to the readable region.
  bbFlashcards: { src: '/images/work/bb-flashcards.webp', w: 1600, h: 1200, sm: '/images/work/bb-flashcards-800.webp', smW: 800, alt: 'A Blueberry flashcard flipped to its answer: acetophenone and methylamine give an N-methyl imine, with Again, Hard, Good and Easy buttons below', owner: 'capture', sections: ['blueberry'] },
  bbPathway: { src: '/images/work/bb-pathway.webp', w: 1600, h: 1200, sm: '/images/work/bb-pathway-800.webp', smW: 800, alt: "The Blueberry pathway for Organic Chemistry II, Unit 1: a column of lesson nodes starting at allylic and resonance delocalization", owner: 'capture', sections: ['blueberry'] },
  bbArrows: { src: '/images/work/bb-arrows.webp', w: 1600, h: 1200, sm: '/images/work/bb-arrows-800.webp', smW: 800, alt: "A curved arrow being drawn in Blueberry's trainer, pushing the allyl cation's pi bond toward the empty carbon", owner: 'capture', sections: ['blueberry'] },
  // Captured 2026-10-07 the same way (SwiftShader, 2x, onboarding skipped). bbAldol is a recording
  // of the trainer's seq-aldol solved arrow by arrow at 800x600, cropped 4:3 to the step text and
  // canvas; its still is step 2 with all three arrows drawn, before Check.
  bbAldol: { src: '/images/work/bb-aldol.webp', w: 1200, h: 900, sm: '/images/work/bb-aldol-800.webp', smW: 800, video: '/media/work/bb-aldol.webm', alt: "Blueberry's trainer solving the aldol addition in two steps: hydroxide takes an alpha hydrogen from acetone to make the enolate, then the enolate's carbon attacks formaldehyde, each step drawn as three curved arrows", owner: 'capture', sections: ['blueberry'] },
  // Blueberry's home page on a phone (PHONES capture, 2026-10-20), the Projects card's first
  // phone (app/sections/projects.tsx).
  bbSiteHome: { src: '/work/blueberry-phone/site-home.webp', w: 780, h: 1688, alt: "Blueberry's home page on a phone: the headline The class everyone warns you about, one arrow at a time, above a practice card where cyanide adds to a ketone, marked Correct, and a Start the first lesson button", owner: 'capture', sections: ['work', 'phones'] },
  mechanismTrainer: { src: '/images/work/mechanism-trainer.webp', w: 1600, h: 1000, sm: '/images/work/mechanism-trainer-800.webp', smW: 800, alt: 'The Mechanism Trainer', owner: 'capture', sections: ['work'] },
  // Re-captured 2026-10-07 at Andrew's request ("make the ff_tech... an animated slide with the
  // new fire animation and the marquee"): the live guide in headless SwiftShader Chrome at
  // 960x600 2x, its clock stepped by hand, as an 11.2s loop: the cover (the flame round the KCM
  // logo, the tool dock marquee), Step 1 and Step 10, joined by slides, ending on the first frame
  // (scratchpad ffv/rec.mjs). The still is that first frame. scripts/capture.mjs would overwrite it.
  focusFamilyGuide: { src: '/images/work/focus-family-guide.webp', w: 1600, h: 1000, sm: '/images/work/focus-family-guide-800.webp', smW: 800, alt: 'The Focus Family Guide: its cover with the KCM logo burning and the tool logos scrolling, then the Procedure and Step 10 pages', owner: 'capture', sections: ['work'], video: '/media/work/focus-family-guide.webm' },
  // Re-captured 2026-10-06 at Andrew's request ("make the second brain animated, like the actual
  // site ... not include the file names, but keep the look"): one full 90s turn of the local app's
  // globe, every label and panel hidden, stepped to 300 frames and played as a 15s seamless loop
  // (scratchpad brain-video.mjs). The still is the loop's own frame, shown under reduced motion.
  secondBrain: { src: '/images/work/second-brain-globe.webp', w: 1200, h: 750, alt: 'The Second Brain globe turning: every file on my machine as one node per folder and kind on the surface of a sphere, linked by the references between them as lines that curve through the inside of the sphere', owner: 'capture', sections: ['work'], gated: 'secondBrainShot', srcset: [{ src: '/images/work/second-brain-globe-800.webp', w: 800 }, { src: '/images/work/second-brain-globe.webp', w: 1200 }], video: '/media/work/second-brain-globe.webm' },
  islandS3: {
    src: '/media/island/s3-3840.webp', w: 3840, h: 2160,
    srcset: [
      { src: '/media/island/s3-1280.webp', w: 1280 },
      { src: '/media/island/s3-2560.webp', w: 2560 },
      { src: '/media/island/s3-3840.webp', w: 3840 },
    ],
    alt: 'The résumé island at golden hour', // [Z] "every place on the island is one line of the résumé"
    owner: 'capture', sections: ['island'],
  },
} as const satisfies Record<string, ImageEntry>;

// The union of IMAGES' key names ('skyCloudSea' | 'bbHome' | ...). TypeScript: `keyof typeof X`
// reads the key names off a value. Imported by app/sections/projects.tsx,
// components/site/work/shot.tsx and components/chat/chat-panel.tsx.
export type ImageKey = keyof typeof IMAGES;

// Unused as of 2026-12-04: nothing imports this.
export const CREDITS = '/images/photo/credits.json'; // [plan 2.6] filled by capture

// ---------------------------------------------------------------------------------------------
// Portraits (plan 2.8, A11). To add a photo, drop public/images/me/hero.webp (and optionally
// hero-cutout.webp, a transparent image of just him) and set `src` (and `cutout`) below.
// Without a `src`, components/site/portrait.tsx draws the designed AL monogram placeholder.
// `art` names the drawn placeholder for the three off-the-clock notes.
// ---------------------------------------------------------------------------------------------

// PortraitId is imported by components/site/portrait.tsx. PortraitEntry is used only by PORTRAITS
// below; nothing imports it.
export type PortraitId = 'hero' | 'about' | 'cooking' | 'lifting' | 'faith';
export type PortraitEntry = {
  src: string | null; cutout: string | null; w: number; h: number; alt: string;
  art?: 'pan' | 'plate' | 'window';
};

// Read by components/site/portrait.tsx; scripts/check-text.mjs checks that each `src` is a real
// file under public/.
export const PORTRAITS: Record<PortraitId, PortraitEntry> = {
  hero: { src: null, cutout: null, w: 1200, h: 1500, alt: 'Andrew Liu' }, // [plan 2.8]
  about: { src: null, cutout: null, w: 1200, h: 1500, alt: 'Andrew Liu' }, // [plan 2.8]
  cooking: { src: null, cutout: null, w: 1200, h: 1200, alt: 'Andrew cooking', art: 'pan' }, // [plan 2.8]
  lifting: { src: null, cutout: null, w: 1200, h: 1200, alt: 'Andrew lifting', art: 'plate' }, // [plan 2.8]
  faith: { src: null, cutout: null, w: 1200, h: 1200, alt: 'A quiet morning', art: 'window' }, // [plan 2.8]
};

// ---------------------------------------------------------------------------------------------
// MICROCOPY: UI labels only, exactly the table in SITE-PLAN.md 2.4. Andrew signs this off;
// APPROVALS.microcopy stays false until he does.
// ---------------------------------------------------------------------------------------------

// Read by app/layout.tsx, app/about/page.tsx, the contact, contents, experience, island and
// projects sections, components/chat/ (chat-dock.tsx, chat-panel.tsx, copy.ts) and
// components/site/footer.tsx, header.tsx and menu.tsx.
export const MICROCOPY = {
  skip: 'Skip to content', // existing site
  menu: 'Menu', // UI
  close: 'Close', // UI
  nav: ['Projects', 'Impact', 'Experience', 'About', 'Contact', 'Island'], // section names [P] plus Impact (A8)
  currently: 'currently:', // A2 (needs sign-off)
  visitBlueberry: 'Visit Blueberry', // existing [P] link "Visit site", renamed to name the target
  source: 'Source', // [P]
  seeLive: 'See it live', // a project spread's live link (needs sign-off)
  skipInto: 'Skip into Blueberry', // glyph-portal's enterLabel prop
  forkCounts: `${PROJECTS.length} projects and ${JOBS.length} roles.`, // derived from data
  islandBelow: 'It is at the bottom of this page.', // revision-1 plan (needs sign-off)
  prompt: 'Check it out?', // [Andrew 2026-11-12] more inviting; was 'Go to the game?' // was app/island-section.tsx (gone); read by app/sections/island.tsx
  yes: 'Yes, drive', // app/island-section.tsx (file gone; nothing reads this today)
  no: 'Not now', // app/island-section.tsx (file gone; nothing reads this today)
  phoneNote: 'It plays best on a computer, but you can try it here.', // app/island-section.tsx:21 (file gone; nothing reads this today)
  back: 'Back to andliu.dev', // app/island-section.tsx:221 (file gone; nothing reads this today)
  flip: 'Flip', // phone deck controls (UI)
  next: 'Next card', // phone deck controls (UI)
  prev: 'Previous card', // phone deck controls (UI)
  cardOf: (n: number, total: number) => `Card ${n} of ${total}`, // phone deck position (UI)
  tapToFlip: 'Tap to flip', // phone hint (needs sign-off)
  illustration: 'Illustration', // caption on drawn images (needs sign-off)
  howMeasured: 'How this was measured', // Impact source disclosure (needs sign-off)
  showData: 'Show the numbers', // Impact table toggle (needs sign-off)
  motion: 'Motion', // UI switch label
  sound: 'Sound in the island', // UI switch label
  mascot: 'Berry cursor', // UI switch label; the berry is the cursor now (Andrew, 2026-10-06; needs sign-off)
  mascotNeedsPointer: 'Needs a mouse or trackpad.', // the mascot switch's disabled reason (needs sign-off)
  dock: 'Dock to the side', // UI switch label
  ask: 'Ask about Andrew', // research 3.1
  send: 'Send', // chat send button name (needs sign-off)
  askShort: 'Ask', // chat launcher label, plan 6.2 (needs sign-off)
  pullAsk: 'Pull to ask', // the phone pull-down pill at the top of the page (2026-10-11, needs sign-off)
  pullAskGo: 'Let go to ask', // the same pill once the pull is far enough (needs sign-off)
  pullReload: 'Did you mean to reload?', // shown over the chat when a pull opened it, since the pull replaced pull-to-refresh (2026-10-12, needs sign-off)
  pullReloadGo: 'Reload page', // its button (needs sign-off)
  pullReloadDismiss: 'No, keep the chat', // its close button's name (needs sign-off)
  live: 'Live', // research 3.1
  offline: 'Offline answers', // research 3.1
  resting: 'Live chat is resting; here is what I know.', // research 3.5
  tooFast: "You're asking faster than my budget allows. Try again in a minute, or email Andrew.", // research 3.5
  resume: 'Résumé (PDF)', // [P]
  copyEmail: 'Copy email', // the footer's expanding copy button (Andrew 2026-10-12, needs sign-off)
  copied: 'Copied', // the same button for two seconds after a copy (needs sign-off)
  contactMe: 'Contact me', // [UI] the header pill, top right; it glides down to the contact form (Andrew 2026-12-02; it opened a popup from 2026-11-16)
  resumeShort: 'Résumé', // [P] the header pill and the big résumé buttons, which glide to the résumé preview (#resume)
  backHome: 'Back to andliu.dev', // About footer tab (same words as `back`)
  domain: 'andliu.dev', // [P] public/CNAME; shown in caps beside the header's centre berry on hover (needs sign-off)
} as const;

// Where each MICROCOPY.nav label goes (nav[1], Impact, has no row since its section folded into Projects, 2026-11-03). Far targets go through jumpTo (components/site/jump.ts);
// #island goes through the island piece's own delegate.
// Read by components/site/menu.tsx.
export const NAV = [
  { label: MICROCOPY.nav[0], href: '#work' },
  { label: MICROCOPY.nav[2], href: '#experience' },
  { label: MICROCOPY.nav[3], href: '/about' },
  { label: MICROCOPY.nav[4], href: '#contact' },
  { label: MICROCOPY.nav[5], href: '#island' },
] as const;

// Accessible names for header controls (plan 6.1). Not visible text; listed here so no
// component inlines a sentence. Part of the MICROCOPY sign-off.
// Read by components/site/header.tsx, footer.tsx, loader.tsx and menu.tsx.
export const A11Y = {
  home: 'Andrew Liu, home', // [P] wordmark
  menuDialog: 'Site menu', // UI
  loader: 'Andrew Liu', // [P] the loader's word
  berryHome: 'andliu.dev, back to top', // [P] the site's domain (public/CNAME), as MICROCOPY.back; the header's centre berry (needs sign-off)
} as const;

// The sections the home page really renders, in app/page.tsx order: SECTIONS without the
// 'blueberry' row, whose chapter is cut (see the note over SECTIONS). The "next up" pills count
// with it and the number keys index into it, so 1 is the hero and the last number is the island.
// If app/page.tsx gains, loses or reorders a section, this list must follow.
// Read by components/site/next-up.tsx and app/motion.tsx (keyMap); KEYS below reads its length.
export const PAGE_SECTIONS = SECTIONS.filter(s => s.id !== 'blueberry');

// The "next up" pill between sections and the three links after the last one
// (components/site/next-up.tsx, Andrew 2026-12-05). A section's name here is its header label
// (SECTIONS.label), so the pill and the header's centre pill always say the same word.
export const NEXT_UP = {
  line: (n: number, total: number, next: string) => `${n} of ${total} · Next: ${next}`, // [UI] (needs sign-off)
  top: 'Back to top', // [UI] (needs sign-off)
  resume: MICROCOPY.resume, // [P] the same words as the header's Résumé pill
  hi: 'Say hi', // [P] CONTENTS' row for the letter
} as const;

// The keyboard map and its cheat sheet (Andrew 2026-12-05). The keys are handled by keyMap in
// app/motion.tsx; this is only what the sheet prints. `to: true` joins a row's two keys with the
// word `to` (a range); otherwise each key is shown on its own. `menu` is the menu's one line.
// Read by components/site/key-sheet.tsx and components/site/menu.tsx.
export const KEYS = {
  title: 'Keyboard shortcuts', // [UI] the sheet's heading (needs sign-off)
  menu: 'Keyboard: press ?', // [UI] the menu's line, which also opens the sheet (needs sign-off)
  close: MICROCOPY.close, // [UI]
  to: 'to', // [UI] between the two ends of a range
  rows: [
    { keys: ['1', String(PAGE_SECTIONS.length)], to: true, does: 'Jump to a section of the home page' }, // [UI] (needs sign-off)
    { keys: ['j', 'k'], to: false, does: 'Next or previous section' }, // [UI] (needs sign-off)
    { keys: ['r'], to: false, does: MICROCOPY.resume }, // [P]
    { keys: ['c'], to: false, does: MICROCOPY.contactMe }, // [UI]
    { keys: ['/'], to: false, does: MICROCOPY.ask }, // research 3.1
    { keys: ['?'], to: false, does: 'Show or hide this list' }, // [UI] (needs sign-off)
    { keys: ['Esc'], to: false, does: 'Close this list' }, // [UI] (needs sign-off)
  ],
} as const;

// Read by app/sections/projects.tsx, which shows the Second Brain picture only while
// secondBrainShot is true. `microcopy` is not read by any code.
export const APPROVALS = { microcopy: false, secondBrainShot: true } as const; // Andrew flips these. secondBrainShot: approved 2026-10-06 (he asked for the globe picture)

// The /draft page (app/draft/page.tsx): the hero redrawn with his photo between the letters of
// his name, then one full-screen panel per icon placement. Unlinked and noindex; not in SECTIONS.
export const DRAFT_HERO = {
  title: 'Hero draft, Andrew Liu', // [Andrew 2026-10-21] the tab title (needs sign-off)
  // /draft keeps the name-corners icon placement (D) in case Andrew changes his mind (2026-10-21:
  // "I think I like A but save D"); the live hero uses A
  tag: 'Saved: icons on the corners of the name', // [Andrew 2026-10-21] (needs sign-off)
} as const;
