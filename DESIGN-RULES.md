# Design rules

The usability rules this site is held to. They come from UMD CMSC434 (Human-Computer
Interaction, Fall 2026, Golub), Notes 04 to 11, rewritten in my own words for a portfolio
site. Notes 01 to 03 are not covered. Source tags like `06 p18` are deck number and PDF page;
`[beyond deck]` marks context the slides do not teach.

**How this sits with `SITE-PLAN.md`:** the plan decides the look (palette, fonts, Slush
style, motion choices). This file decides whether a visitor can use it. When the two
conflict, do not pick silently: write the conflict down and ask Andrew.

**How to use it:** before shipping a visible change, do the two-pass review at the bottom,
logging each problem against one of the 10 heuristics with a severity.

## The 10 heuristics (the course's list)

The course's version of Nielsen's list (10a p13), in its wording. Log each problem under
the one heuristic it most violates.

| # | Heuristic | Check on this site |
|---|---|---|
| 1 | **Simple (aesthetic and minimalist design) dialogue** | On first load a stranger can tell who Andrew is, what he builds, and where the work is, without scrolling past decoration |
| 2 | **Natural (match to the real world) dialogue** | Section order follows how a recruiter reads; drag, swipe and arrow directions move things the way they point |
| 3 | **Speak the users' language / avoid jargon** | Every project card says in plain words what the thing does; no codenames or course numbers in headlines |
| 4 | **Minimize user's memory load** | Nav reachable from anywhere; links show a thumbnail and title; the email is visible, not one step away |
| 5 | **Be consistent, internally and with standards** | One link style, one button style; the logo goes home; external links behave the same every time |
| 6 | **Provide feedback** | Hover, focus and pressed states exist; "copy email" confirms in place; anything over about 1 s shows progress (0.1 s feels instant, 1 s keeps flow, 10 s loses people, 10b p20) |
| 7 | **Provide clearly marked exits** | Every overlay closes with a visible X and Esc; intros can be skipped; scroll effects never trap the page |
| 8 | **Provide shortcuts** | One-click résumé from every page; deep links to each project; a skip-to-content link; everything works by keyboard |
| 9 | **Deal with / prevent errors in a positive and helpful manner** | Friendly 404 with a way home; outbound links checked (a dead link rates 3, 10a p19); form errors name the field and the fix |
| 10 | **Provide (or remove need for) help/documentation** | Try every other fix first. If an interaction needs a hint (driving the island), show it once, in place, and never only on hover |

**Severity** (10a p15-16), rated by frequency, impact and persistence, never by how cheap
the fix is. A "cosmetic" green check that means danger is a 4.

| 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Not a problem | Cosmetic: fix if time allows | Minor: low priority | Major: high priority | Catastrophe: fix before release |

## Affordances, feedback and mental models

- **Make every interactive thing look interactive at rest, without hover.** Perceived affordance; touch screens have no hover. (06 p2-4, p13-16; 07 p45)
- **Say what a control does, not just that it can be pressed.** Signifiers: "Résumé (PDF)", not a bare icon. Icon-only buttons get an accessible name. (06 p16; 07 p31)
- **Do not style non-clickable things like buttons.** People guess use from looks: stack chips and tags must not look pressable. (06 p15)
- **If a simple thing needs instructions, redesign it.** Labels taped onto switches mean the design failed. (06 p5, p14)
- **Put controls beside what they affect, in the same layout.** Mapping: filter tabs above the grid they filter, arrows on the carousel. (06 p18-20)
- **Respond to every action at once and visibly.** Causality: with no feedback people repeat the action or doubt it worked. (06 p22-23)
- **On submit, disable the button and show "Sending...", then success or failure.** An invisible effect makes people resubmit. (06 p23)
- **Never fire unrelated changes right after a click.** False causality: a popup or layout jump gets blamed on the click. (06 p23)
- **While something heavy loads, say so and drop clicks made before it is ready.** Queued events firing later look like bugs. (06 p23)
- **Show one clear model of the site: home, project, back.** Norman's system image; URLs and an active nav state say where you are. (06 p41, p48-49)
- **Never let facts disagree between pages.** Misleading cues build wrong models. (06 p41-42)

## Conventions and consistency

- **Reuse web conventions: logo top-left goes home, nav at top, links look like links.** Positive transfer. (06 p24-25; 07 p18)
- **Never make a familiar thing behave differently.** Negative transfer: no hijacked back button, scroll speed or link behaviour. (06 p30, p44-45)
- **Copy a convention's function, not just its look.** Decorative window dots must not pass for real controls. (06 p26, p52)
- **One word and one icon per idea, everywhere.** "Work" and "Projects" are not both nav labels. (06 p13, p29; 07 p17-18)
- **Use standard icons only for their standard meaning, in one family.** Same stroke, corners and metaphor level. (07 p19, p31)
- **Keep the same order in nav and footer on every page.** (07 p12)
- **Build every case study from one template.** Ad-hoc layouts of the same parts look like a different app. (07 p11)
- **Pick one style for a recurring choice and never mix.** Labels all above fields or all beside them. (07 p13)
- **Set destructive buttons apart and never make them the default.** (07 p14)

## Layout, grouping and hierarchy

- **Group by spacing before boxes or borders.** Proximity beats common region; gaps between groups clearly larger than gaps inside. (07 p20)
- **Avoid boxes inside boxes.** Nested lines clutter and create illusions. (07 p21)
- **Align to one grid and one spacing scale; no one-off values.** (07 p9-10)
- **Give the most important element on each view the strongest contrast.** (07 p9, p36)
- **Design the reading path.** Left to right, then down; multi-column heroes and bento grids must read in the intended order. Keyboard tab order matches visual order. (07 p34-36)
- **Cut visible choices to what matters.** Hick-Hyman law: a short nav and one main call to action per section. (06 p12; 07 p23)
- **Split heavy content into sections with next and previous, not one crammed screen.** (07 p23)
- **Navigation at most one level deep; a parent item either links or expands, never both.** (07 p25)
- **Spend the screen on content, not chrome.** Projects are not pushed below the fold on a laptop. (06 p53)

## Type

- **One or two typefaces, regular, italic and bold only.** (07 p27) This matches the site's two-family rule.
- **A few clearly different sizes per view, distinct on a phone.** (07 p27)
- **No all-caps, script or monospace body text.** Legibility beats flair. (07 p26)
- **Never stack emphasis (bold italic underlined).** (07 p27-28)
- **Body around 16 px, line height about 1.5, 45 to 75 characters a line.** [beyond deck numbers] (07 p28)
- **Display faces in headings only, matched to the tone.** (07 p30)
- **Size for physical legibility: check at 200% zoom and on a small phone.** (05 p20, p27)

## Colour and contrast

- **Check every text and background pair in a contrast checker (WCAG AA 4.5:1 for body text), then look at it.** Passing pairs can still be harsh. (05 p20; 07 p42)
- **Judge colours on their real backgrounds and in dark mode, not as swatches.** Adelson's checker-shadow illusion. (06 p10-11)
- **Never use colour as the only signal; check pages in a colour-blindness simulator.** (05 p20; 06 p50; 07 p44)
- **Pair every status dot or badge with a word.** Green can mean "safe" or "running". (06 p52; 07 p45)
- **Use red only for errors or deliberate emphasis.** Colour meanings vary by culture. (06 p31; 07 p42-43)
- **Use colour gradation for relative values and print exact ones elsewhere.** The commit skyline labels its numbers. (07 p46)

## Motion

- **Every animation explains a transition, an affordance or a place.** If it explains nothing, cut it. (07 p41)
- **Keep motion brief and honour reduced-motion.** Motion slows people and grows irritating. (07 p41) [reduced-motion beyond deck]
- **Check smoothness on an older phone.** Jittery animation gets switched off. (07 p40)
- **No autoplaying media without controls.** Automate only for people who want it. (06 p61)

## Playful navigation and metaphors

The site leans on play (the island, the berry cursor, the fan), so these rules matter most here.

- **A metaphor must never be the only, slower or limiting path.** The island always has a plain list or link next to it. (06 p36-38)
- **Choose metaphors close to how the thing really works, and matched to the visitor's goal.** A recruiter wants projects fast. (06 p36-37)
- **Make direct manipulation visible, incremental, reversible and instant, with a reset.** (06 p65, p67)
- **Mix direct manipulation with a plain menu or search.** It is poor for abstract tasks. (06 p71)
- **No hidden modes; if one exists, show it and make it easy to leave.** (06 p68-69)
- **Make it attractive, never at the cost of finding the work.** Aesthetic-usability effect: pretty-and-hard still fails. (06 p2-4, p9)
- **Design all three levels:** a first impression that lands, projects that read fast, one takeaway on leaving. Norman's visceral, behavioral and reflective levels. (06 p58-59)
- **Serve skimmers and readers:** one-line summary plus a deeper write-up per project. Kahneman's fast and slow thinking. (06 p57)

## Inclusive by default

- **Build accessibility into the main site; never a separate "accessible version".** Segregated modes get left behind. Settings everyone can use are fine. (05 p1, p28)
- **Design for the full range, not the average visitor.** 320 px wide, a large monitor, a slow network, keyboard only. (05 p11; 06 p50)
- **Anything that needs drag, precise pointing or fast reactions has a keyboard alternative.** (05 p19, p25)
- **Touch targets at least 24 px, ideally 44 to 48, padding included.** (05 p21)
- **Focus rings clearly visible; the skip link appears on focus.** Accessibility features have to be noticeable. (05 p9)
- **Alt text on project images; captions or transcripts on videos.** Captions help everyone too: the curb-cut effect. (05 p10)
- **Fix the root problem instead of posting a warning.** No "best viewed on desktop". (05 p13)
- **Test on a real phone and in Safari and Firefox, not just DevTools emulation.** (05 p19, p22)
- **Run an accessibility checker before deploying, then do a manual keyboard pass.** Compliant is not the same as usable. (05 p1, p22)
- **Keep a short list of who the site still serves poorly.** (05 p27)

## Writing

- **Plain words; define any acronym the first time.** Reading level matters for second-language readers. (05 p18)
- **Short sentences up front, depth in the case studies.** (05 p18)
- **No in-jokes or local idioms in key copy.** (06 p33, p37)
- **Unambiguous dates ("Nov 2026", not 11/03).** (06 p33, p39)
- **The contact form asks only for name, email and message.** (05 p17)

## The chat assistant

Deck 11 covers human-AI interaction; its core is the 18 Guidelines for Human-AI Interaction
(Amershi et al., CHI 2019, 11 p24-25).

| When | Rule | Check |
|---|---|---|
| Up front | **Say what it can do and how reliable it is** (G1, G2) | The opening line states its scope (Andrew's work, from this site) and that it can be wrong |
| Up front | **Label replies as AI-generated** (11 p3) | Fixed buttons, like the résumé link, always do the same thing; chat output is marked as generated |
| In use | **Open on request, never on a timer** (G3, G7) | No popup on load; one visible button opens it |
| In use | **Easy to dismiss** (G8) | Esc closes it and it never covers the content |
| In use | **Match the audience's norms; no flattery or posing as a friend** (G5; 11 p10) | Professional tone; personal or crisis topics are redirected |
| In use | **Answer what was asked, nothing invented** (11 p8, p16) | Asked for an email, it gives only the email |
| When wrong | **Admit not knowing; narrow or ask when unsure** (G10; 11 p19) | A question the site does not cover gets a decline, not a guess |
| When wrong | **Show why: cite the page each answer came from** (G11; 11 p5) | Every factual answer links its source page |
| When wrong | **Easy to correct: rephrase, regenerate or stop** (G9; 11 p6-8) | One click |
| Always | **Keep a human route and a normal-navigation route** (11 p11, p13) | Everything in chat is also reachable without it, plus a "contact Andrew" link |
| Always | **Never speak as Andrew or make promises for him** (11 p21) | No commitments on availability or rates |
| Always | **No generated quotes or images presented as real** (11 p18) | |
| Over time | **Learn from use, change cautiously, announce changes** (G13, G14, G18) | Unanswered questions guide content updates; model changes are noted |
| Over time | **Say up front whether chats are logged** (11 p7, p22) | |
| Over time | **Do not waste model calls** (11 p26) | No call on page load |

## Changing the site, user-centered

- **Sketch 2 or 3 options on paper before code, and be ready to throw ideas away.** Low fidelity keeps the talk on concepts and invites bigger changes. (04 p5-14, p33)
- **Make every page real first (horizontal), then one complete path (vertical).** Home, then project, then code, then contact. (04 p41-45)
- **Name the metric a change should move:** time to find the résumé, errors, satisfaction. (08a p7)
- **Test with people like the audience, never just yourself:** a recruiter, a non-CS friend, an engineer. (08a p8-9; 08b p4)
- **Give goals, not click paths:** "find what Andrew built for chemistry", not "click Projects". (08a p13)
- **Think-aloud, with a gentle prompt when they go quiet; ask what each element means before explaining.** (08b p5, p9-10)
- **Script questions and avoid leading ones:** "How did that go?", never "That was easy, right?" (08b p19-20)
- **Stay neutral and name variants A and B, never "old" and "new".** Clever Hans, Pygmalion and expectancy effects. (09a p3-5)
- **Assume friends soften criticism; ask for design ideas, not verdicts, and end with "what worked?"** Social desirability; Zeigarnik. (09a p7, p9)
- **Something being memorable does not make it better.** The Von Restorff effect. (09a p6)
- **Log every test result, including redesigns that changed nothing.** (09a p10-11)
- **Ask before recording anyone, and never publish the footage.** (08b p13)
- **LLM review counts as heuristic help at most, never as user testing.** (08a p10-12)
- **AI-made images and alt text get checked by a person, for accuracy and bias.** (05 p4-6, p24; 07 p47-49)

## The review pass

Adapted from the course's heuristic evaluation (10a p8-22) for a one-person site. One
evaluator finds about a third of the problems; five find about three quarters (10a p22).

1. **Pass 1, flow:** walk the three tasks (a recruiter finds the résumé; a peer finds a
   project's code; anyone finds how to contact Andrew) on desktop and a real phone.
2. **Pass 2, detail:** every section against the 10 heuristics and the sections above.
3. **Log each problem separately:** Issue, Violates (one heuristic), Severity 0 to 4, Fix.
   Broken things (bugs) go on their own list.
4. **Get one or two other people to do a pass on their own,** then merge the lists.
5. **Fix 4s and 3s before shipping.** Follow up with real visitors, since expert review
   misses what only real users hit (10a p4).
