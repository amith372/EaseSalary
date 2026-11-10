# Design — EaseSalary

Read when working on a screen. `CLAUDE.md` holds the conventions that apply to
every file; this holds the look, and the places the code departs from the canvas.

- Source of truth for the look: the Claude Design canvas, home screen `דף הבית v5`:
  https://claude.ai/design/p/b11cf323-ac11-490d-994d-3145e8e07a6b
- **The canvas is a historical reference and not a live specification, and this
  file is the record** — the user, 2026-10-15. The artboards were drawn before
  much of the application existed and were not corrected as it grew: twelve of
  them still put a circular `?` in the header where the help control is now a
  floating `עוזר דיגיטלי` pill in the bottom corner, the `הגדרות` artboard
  draws rows the screen does not have (`דמי טיפול לחברה`, a `ויזת עובד זר`
  document row) and lacks most of the rows it does have, and neither the
  assistant's panel nor the first sign-in's one card is drawn at all. **So a
  disagreement between an artboard and a built screen is settled by the
  departures below and never by the artboard**, and correcting the canvas is the
  user's to ask for rather than work that is owed. A screen being built for the
  first time still reads its artboard — that is what they are for.
- Tokens (colour, radius, type, shadow, fonts): `src/app/globals.css`. Add or change tokens there, never inline.
- **A radius is read off the token named for the thing** — `mark`, `chip`, `tab`, `panel`, `day`, `tint`, `card-sm`, `card`, `calendar` — and a button takes the radius its weight's constant carries rather than one of its own. **A radius inside another is computed from its container and its padding**, not picked: concentric corners need the inner radius to be the outer one less the space between them, and two radii chosen independently read as a sticker on a card.
- **Elevation is three steps and never a pure black:** `rest` for something lifted a hair off what is behind it, `raised` for something floating over the page, `panel` for an open panel over it. They are written in the application's own ink, because black in a warm palette reads as a hole rather than as a shadow. `shadow-day-ring` is not a step of the scale — it marks the day the sheet below is about, and it lives in `globals.css` because that is where a shadow of the system is written.
- Type: Assistant for UI; Gveret Levin only for the band's hand-written slogan.
- **The type scale is seven steps and a size is never stated outside it:** `meta` 12px, `body` 14px, `lead` 16px, `section` 19px, `title` 24px, `display` 32px, `figure` 42px — in `rem` in `globals.css`, where each carries the role it fills. **A title may drop one step at one column** (`display` to `title`, `title` to `section`), which the `h1` of `/help`, `/reports`, `/workers`, a worker's own page and the before-export question all do. **It is available to a title and not required of one:** `/alerts`, `/settings`, `/settings/holidays`, `/payments` and `/sign-in` hold `title` at every width and `/month/payslip` holds `display`, left so by the user on 2026-10-22, when the scale reached the code. What a screen never decides is the size itself. The steps come from the canonical artboard's own census and are drawn there; Tailwind's `xs`/`sm`/`base`/… are cleared, so a size the scale does not hold cannot be named at all. Nothing is set below `meta`.
- **A screen is one of three widths, and never a figure of its own:** `shell` 1320px is the frame every screen is laid inside, `page` 880px is a screen of one column, `focus` 620px is a screen asking one thing at a time. They are `--container-*` tokens in `globals.css`, so a screen names the job and not the number. There were seven widths — 1320, 880, 860, 820, 780, 760, 620 — five of them within 120px of each other, which is a difference no reader can see and so was never a decision. A screen that needs a fourth carries its reason beside it, and `/month/payslip`'s tint card is the one that does.
- **A column of amounts ends on one vertical.** `SummaryRow` reserves the figure's cell (`min-w-22` at the payslip's size, `min-w-19` at the summary's), so an amount sits against the ₪ end of the column rather than against the start of its own digits: before it, four amounts on the payslip shared their first digit and `400 ₪` ended 14.7px inside them. With tabular figures a shared ₪ end puts every units digit on one line too. The reserve is absolute pixels for the same reason `--spacing` is: in `ch` it would grow with a raised root font size and take the row's words with it, and past the ordinary size the words are what the reader asked for.
- **The words scale and the gaps hold.** `--spacing` is `4px` in `globals.css` and never `rem`, which is the other half of the type scale above being `rem`: a reader who raised their browser's default font size is asking for larger words, and a gap that grew with them would widen the layout instead — measured at 390px with the root at 32px, 104px of sideways scroll on eight screens and up to 163 on the rest. `4px` is what Tailwind's `0.25rem` already resolved to at the default root, so **nothing moves at 100%**, and `min-w-11` stays the 44 CSS pixels WCAG 2.5.8 counts a pointer target in. A width, a gutter or a fixed column is therefore never stated in `rem`; a **text measure** still is, in `ch`, because that is a count of characters and not a length. Three screens' own unshrinkable boxes are what remains, and the phone pass pays them — `e2e/root-font-size.spec.ts` holds each one's figure as a ceiling.
- **Everything that presses shows the same cursor.** A browser hands `<a href>` a hand and `<button>` an arrow, and this application puts the two in one row all over — a card whose title links and whose action is a button, a strip of tabs beside a bell that is a button — so a row read as one live control beside one inert one. The hand is said once in `globals.css` for `a[href]`, `button:not(:disabled)` and `summary`, with no specificity, so a control that cannot be pressed keeps `cursor-not-allowed` and a busy one keeps `cursor-wait`.
- RTL, bidi isolation, `dir="auto"`, `translate="no"`: CLAUDE.md "Code conventions".
- **The artboards are lettered in the feminine throughout; the screens are not.** Copy read off the canvas is inflected through `workerWords(gender)` before it is written down (CLAUDE.md "Code conventions"), so an artboard's `בדף שלה` is not a licence to ship it.
- No meaningful text inside an image or CSS `content:`; icons are inline `<svg aria-hidden>`.
- **The interface icon set is one weight and one home.** Every icon lives in `src/components/icons.tsx`, carries `data-icon`, and states no stroke width of its own: `globals.css` draws them all at `--icon-stroke` with `vector-effect: non-scaling-stroke`, so one number holds in a 9 box and a 32 box and at every size a call site renders. **An icon drawn next uses an `0 0 18 18` box** — a box is geometry and no token can enforce one, so it is written here. An **illustration** is excluded and keeps its own line weights, because a drawing is allowed a thick stroke and a thin one in the same figure: the calendar band's wave, its slogan underline and its heart, and `BandScene`'s scene. The ten numbers this replaced drew between 1.24px and 2.18px on screen, and 1.5px is their median, so the set closed on its own centre.
- **A figure is seen rather than read.** `font-variant-numeric: tabular-nums` on `body`, so every amount, date and count has its units digits on one vertical; and **a figure not known yet draws a dash**, never an empty cell, which reads as a cell that failed to draw.
- **An icon that names a destination sits in a tinted square**, 34×34 at `radius-panel` in `--color-tile-sage`, `-amber` or `-purple`. This is the canvas being obeyed and not an accretion: `דף הבית v4` draws three of them at those measurements, and `--color-tile-sage` is that artboard's `#E6EFE2` to the digit.
- A visual change is made on the canvas first, or written down as a departure below.
- Out of scope: redesigns, "bolder", "overdrive", "delight".

## Motion

One duration and one curve, in `globals.css`: **150ms on `cubic-bezier(0.4, 0, 0.2, 1)`**,
read by every `transition-*` utility, so a screen never states a speed of its own. It is
the speed the application already moved at — written down it is a decision, where before
it was the framework's default applied alike to a nav tab and to the export button.

- **A colour change is said once** for every link, button and `summary`, so no control
  snaps while the one beside it fades. A control that wants other properties or another
  speed still says so and wins; the shared rule carries no specificity.
- **Every control acknowledges a press** — `scale: 0.98` while held, instant in both
  directions, because a press that eases in reads as a control answering late. Hover was
  the only feedback the application gave, and the device a family marks the calendar on
  has no hover. Being a transform is what scopes it: it reaches a button and a link drawn
  as a box, and measurably does not move a link inside a sentence, which is an inline box
  and has no press shape of its own. A disabled control does not answer a press.
- **A folded body arrives rather than appearing**, over the same 150ms, and it stays
  `hidden` throughout — which is what keeps a folded field out of the tab order and out of
  the page's own text. `transition-behavior: allow-discrete` lets `display` wait for the
  rest of the transition, and `@starting-style` gives the opening its first frame.
- **Nothing moves under `prefers-reduced-motion: reduce`.** The press, the fold's
  interpolation and `MonthConfirmation`'s one smooth scroll are each inside that query, so
  a reader who asked for no motion gets the same screens without any.

## Departures from the canvas

**The canvas is obeyed for a screen being built; it does not license undoing a
decision already taken against the built screen.** Every departure below is the
user's, and each carries the reason it was made — a departure with no reason
beside it is indistinguishable from a screen nobody finished. `דף הבית v5` is
canonical for the home screen — drawn to match what is built, so that the canvas
stops showing controls the product does not have — and the departures that were
weighed against the superseded `v4` and `v3 לוח במרכז` are not departures any
more.

### The opening screen

| Departure | Why |
|---|---|
| `עריכת היום` opens the calendar's own picker on that day | It is no editor of its own |
| Under the money card, after the payslip link, a `כדאי לדעת` card the canvas draws on no screen | The warnings appear nowhere else. A running month raises none — it is this screen's ordinary state, and the ordinary state is what an artboard draws |
| The payslip's `להוסיף הערה לחודש` opens the `הערה לחודש` card here, on its own month | `specs.md` item 5 writes the month's note on the month screen, and the payslip only shows it |
| The third-party and national-insurance rows sit **below** the total | Money paid to a third party never reaches the worker's total (item 16) and the national-insurance figure is an estimate still owed (item 19). Either drawn above `סך הכל תשלום לעובד/ת` reads as part of it — a sum the family would act on |

Measured after the cuts: nothing scrolls sideways at any width, and 1440×700
fits without scrolling.

### A refused month (every screen that replays their months)

**The canvas draws no such card, because it draws no refused month.** The engine
declines to value a month it cannot value correctly (`specs.md` item 25, Part 4)
and carries a Hebrew sentence per refusal, the dates each names and the rule
behind it; until stage 8¾ nothing drew any of them, so what reached the user was
a stack trace.

| Departure | Why |
|---|---|
| One card, carrying the month at fault, one sentence per refusal with its dates and its rule, and a line saying the months after it are waiting on the same correction | Two refusals in one month are one month's state; stacked cards would read as two separate failures. The month is named because one refused month stops the replay of every later one (item 13), so the screen catching it is usually asking about a different month |
| On the opening screen the card sits **above** the columns and the calendar still draws beneath it, with its marks | That calendar is where the mark that caused the refusal is corrected, and it reads their spans rather than the engine, so it survives. A screen that drew only the card would state a problem and withhold the one control that fixes it |
| The money column draws nothing at all while the card stands — not the `החודש הזה עדיין ריק` card it would otherwise fall back to | A refused month is not an empty one, and the fallback would contradict the card above it |
| The refused worker's two rows leave the balances card, and the card itself goes only where nobody is left — a one-worker household, or both refused — leaving the rail holding `לייצא לאקסל` alone, drawn full width | A balance is derived by replaying the months (item 13), so a month the engine declined to value leaves nothing to derive one from, and their rows drew `[מספר] ימים` instead — a bracketed placeholder on screen, which is what `[השם שלך]` was cut for. An empty figure beside a real one is worse than no figure. The other worker's rows stay, because the rail answers where the *household* stands and their balances were never in question |
| On the payslip, the payments screen and `דוחות` the card **is** the screen — for the worker the switcher is showing, and not for the other | None of the three has a calendar, every figure on them comes off the replay, and `דוחות` would otherwise offer a file for a month the engine declined to value. One step of the switcher and the other worker's screen is whole (`specs.md` item 25) |
| The blocker strip is drawn as it always is, and the card sits below it as an `h2` | The strip is the household's and a refused worker is simply left out of its count (`alertsView.ts`), so the other worker's list stands. The card led the outline only while a refusal emptied the strip for everybody |
| On `/workers` and `/workers/[id]` the card is drawn **compact**: the reason, its dates, the month and the rule stay; the body paragraph and the “every month after it is waiting” line go (the user, 2026-09-27) | Those two are lists of an employment and not screens that explain a month. The two lines that go are prose; the four that stay are what item 25 requires. One component with a `tone`, so the wording cannot fork between the screens that explain and the screens that list |
| On `/workers` their card keeps the terms of their employment — name, avatar, country, employed-since — and loses the whole four-figure grid, their base salary with it (the user, 2026-09-27) | The terms are stored and not replayed, so a refusal says nothing about them. The salary would still be true, and it goes anyway: a grid of one cell is not the grid, and the card is what their row is now about. An empty figure beside a real one is worse than no figure |
| Their status chip is not drawn at all while they are refused | The chip states `waitingMonth`, which is derived from the replay: a chip reporting `הכל מעודכן` beside a card saying the month could not be valued is the plainest kind of wrong answer |
| The other worker's card on `/workers` is untouched, and the add-worker card behaves exactly as it does otherwise | A refusal belongs to the employment whose month it is (item 25). An account holds two, and whether there is room for another is not a question the replay answers |
| On `/workers/[id]` the card **is** the screen and carries the `h1`, with their name stated above it | Their months and their balances are the whole of that screen and both come off the replay. On the list their own card's heading names them; here nothing else would, so an address reached from a bookmark still says whose month it is |
| A way back to the calendar sits **inside** the card, under the reason, on `/workers/[id]` — and **nowhere on `/workers`** (the user, 2026-09-27) | The refusal and its exit read as one thing. It is on their own page and not on the list because the opening screen shows one worker at a time and only an address naming a worker chooses them (`WorkerScope`): from `/workers/[id]` the link lands on their calendar, and from a list of two it would as often land on the other worker's, with no refusal on it to correct |
| Neither screen gets an `error.tsx` of its own, then or now — the root one added later catches neither, because neither throws | A refused month is a known state with a sentence written for it, not an error. A segment boundary would paper over the state the card exists to say, and would swallow genuine faults with it |
| The two download addresses draw no refusal of their own: they send them to the opening screen, showing the worker the download named | A file is not a place to word a refusal, and the card is already written. The opening screen is the only one that draws the card *and* carries the calendar the mark is corrected on |

### When something fails (no artboard draws any of it)

**The canvas draws thirteen screens and not one of them is a failure**, so
until this stage every failure the application could meet was drawn by Next:
English, and inside an RTL container the full stop displaced to the front of
the sentence. The four surfaces below are the code's own, sharing one shape —
a white card on the page ground, a sentence, and a way on — so that a family
meeting one of them twice does not meet two different applications.

They are four and not one because what the reader can do about each differs,
and that is the only thing the wording has to get right.

| Surface | What it draws | Why |
|---|---|---|
| **A fault at a control** (`FaultLine`) — an action that could not answer at all | One line under the control that was pressed, in the refusal's own type, and the rest of the screen untouched | The press failed and nothing else did. A page strip would take away the screen the user was working on to report that one button did not work (the user, 2026-09-27) |
| **A fault that took the page** (`error.tsx`) — a render that threw, or one of the actions with no slot to answer with | The same sentence as the line above, as a card, inside the shell | A fault is a fault wherever it lands, and two wordings for one thing would be two things to learn. The shell stays because the layout did, so every other screen is still one click away |
| **The root layout itself threw** (`global-error.tsx`) | The same sentence again, but drawn without the design system: its own `<html lang="he" dir="rtl">`, inline styles, and no import of the translations file | It replaces the root layout while it is showing, so there is nothing to inherit the direction, the fonts or the stylesheet from. A fallback for a layout that could not render must not depend on what that layout depends on — which is why its Hebrew is written out, the one deliberate exception to the one-translations-file rule |
| **An address that does not exist** (`not-found.tsx`) | Its own sentence, and it does not invite a second try | The same address will go on not existing, so "try again" would be false here while being true of a fault. It is deliberately generic and never worded about a worker: an id that is nonsense and another household's real id reach it alike, and a specific sentence would say which of the two had been typed (the user, 2026-09-27) |

| Departure | Why |
|---|---|
| No retry button on any of the four (the user, 2026-09-27) | Reloading is the same act and the browser already offers it. Next 16 names the boundary's prop `retry` and not `reset`, and a button wired to the older name is accepted and silently never fires — so it is left out rather than got wrong |
| Every one of them carries a link home, and the pop-up closes instead | A failure with no way on is the one screen in the application that is a dead end |
| Not one of them prints what went wrong | An error's message can carry a worker id, a Postgres message or ciphertext, and the screen it would be printed on is the one the family is looking at |
| The two download addresses draw no failure screen of their own: every way they can fail is a 303 to a screen that can say it — an unconfirmed month to `/month/export` carrying its month, everything else to the opening screen | Both hand back a workbook, so anything they wrote instead is a bare page with no bar and no way on. This generalises the refusal row above, which was the first case of it |

### Asking before a press (no artboard draws it)

**The canvas draws no question and the application asked none until
2026-10-01**, so `Confirm.tsx` is the one idiom and every confirmation after it
takes the same shape: an inset `bg-ground` card under the control that was
pressed, the question in one sentence, the affirmative naming what it does, and
`ביטול` beside it. It is never a dialog, for the reason the rest-day question
already gave below — the question belongs where the change is being made, and a
user sent elsewhere to answer it has lost the thing they were doing.

| Departure | Why |
|---|---|
| Only a press whose cost is **not on the screen** is asked about — today, removing an advance (the user, 2026-10-01) | A line the user can see and retype needs no question. A grant carries the debt every later repayment was measured against, and item 20 takes any amount typed over the row away with it, so what is lost is not what the row is showing. A question in front of every remove is a question nobody reads |
| The affirmative is the ordinary filled forest button, not a destructive red | There is no filled destructive token, and inventing a colour here would be a second visual change riding along with a behavioural one. The question above it is what says the press destroys something |
| A press the server would **refuse** is answered with the refusal and never with a question | Confirming something that is not going to happen teaches the user that the question means nothing. The caller asks the engine first (`whyRemovalIsRefused`), which is the rule every other control here follows |

### The calendar (on every screen that draws it)

- A line under the grid after the first press says to press the last day; the
  grid says the same thing in the anchor's marker below.
- **A range is drawn in three states, where the canvas draws one.** `חישוב
  החודש` gives every day of a selection the same `2px solid #3F6047`, so the day
  just pressed, the days the pointer is previewing and a range already closed
  were one picture, and only the line under the grid said a press was still
  owed. The day pressed first carries a 3px bar on its start edge while the
  range is open, the rest of the range keeps the outline alone, and the bar goes
  the moment the second press closes the range — what it marks is the press
  still owed. No colour enters the palette that was not in it: the bar is the
  outline's own forest. Each day's own label names which of the three it is,
  since a marker a reader cannot see tells them nothing.
- The picker folds its part-of-day and note row behind one button, so its first
  question is only the kind.
- A kind no day of the selection can take is drawn greyed rather than removed,
  with one quiet line under the row saying why — a Friday-resting worker's
  Saturday offers no free rest day. The canvas draws one worker, who rests on
  Saturday, so it never meets the case. Greyed and not hidden, because a control
  that vanishes leaves the user looking for it, and the row already greys a kind
  that cannot be taken in part.

### The calendar band (the home screen alone)

**The canvas draws one band and the code draws four**, one per season of the
month the calendar is showing: the drawing, the wave behind the controls, the
slogan, its underline and the month's name all follow it. `v4`'s branch, its
cream sun and its sage wave are summer, unchanged, and are what a band with no
season on it falls back to. The user drew the other three on 2026-09-27 and
their colours are sampled from those drawings.

| Departure | Why |
|---|---|
| The season is Israel's and not the astronomical one: **summer is June to September** and autumn only October and November | The user, 2026-09-27. September here is summer by any thermometer, and a band that turned brown on the first of the month would be describing somewhere else |
| It is read off the **month being shown** and never off today | A family correcting March in July is looking at March (`CLAUDE.md`: nothing reads the clock during a render) |
| The month's name takes the band's ink rather than the page's `ink` | It is inside the band, and the page ink is the one warm-brown thing in a winter scene. Summer's band ink is a hair warmer than the page's, which is the only visible change the seasons made to the built screen |
| The **arrows and `החודש` keep their neutral border and ink** in all four scenes, where the drawings tint them | `MonthStepper` is shared with the payments screen, which draws no band; tinting it there would need band-scoped overrides of global tokens, and the buttons are the one part of the band nobody looks at |
| All four scenes share one frame, one sun position and one wave path; only the colours and the shapes inside change | The band's clipping rules are measured against that frame — the branch is clipped before the slogan and the sun is never cut — so a scene drawn to its own dimensions would be a second layout to keep true. The drawings' waves differ by a few pixels of curve, which at 104px tall is nothing the fill does not already say |
| Spring's underline is `#8ca57e`, one step deeper than the `#98b08b` of the drawing | At 2.4px the sampled green read as a smudge under the slogan rather than as a stroke |
| The ground `--color-band` is the same cream in all four | It is what keeps the band one object across a year instead of four cards |

The scene is set by `data-season` on the band and nothing else: the colours are
inherited by every `band-*` utility inside it, so a scene is a list of tokens in
`globals.css` and never a second set of class names in the markup.

### The top bar (owed to the canvas, which draws none of it)

- Each nav tab carries its screen's two-tone icon, and each of those four
  screens repeats it beside its own heading.
- The bar wraps to two rows below `xl`, the tabs taking the lower one and
  scrolling sideways: five Hebrew tabs with the switcher and the greeting need
  about 1200px in one line, and no artboard draws a narrow bar at all. A
  scrolling strip owes two things a static row does not — the current tab is
  scrolled into view on every route change, and a fade marks whichever edge
  still has tabs behind it.
- Below `sm` the wordmark is read but not drawn beside the mark, which is what
  keeps the switcher off a third row of chrome at 400px.
- A skip link stands above the bar, seen only while focused.
- The greeting follows the user's clock — בוקר טוב, צהריים טובים, ערב טוב, לילה טוב
  from 05, 12, 17 and 21 — and names nobody, since no name is stored; the
  artboard's `[השם שלך]` read as a broken screen.
- The disc beside the greeting carries that same hour as a small scene: the sun
  rising behind hills, the sun overhead, the sun resting on a horizon, a crescent
  and two stars (the user's drawings, 2026-10-02). It is drawn from the one value
  the words are drawn from, so the picture and the greeting cannot come to
  disagree. It is **bare until the browser's hour is known**, which is the state
  the server and the first paint render: the disc is its own placeholder, so
  nothing in the cluster moves when the scene arrives. The scenes run to the edge
  of their box and the disc's own round side is what cuts them.
- **Neither the greeting nor the badge leads anywhere** (the user, 2026-10-03):
  `הגדרות` is a tab in the strip, and a second way into it dressed as a greeting is
  a press the bar does not owe. So the pair takes neither the 44px floor nor a
  hover, both of which belong to the controls. The scene is **decoration, and is
  not held to the 3:1 the nav icons carry**: a nav icon names the screen it sits
  beside, while this one tells the user the hour, which their own device already
  tells them. Nobody has to make it out to use the application, which is why it
  is `aria-hidden` as well.
- The bell's pill counts warnings only, and its dot shows only while the count
  is above zero: item 27 puts blockages on the opening screen, not in the bell.
- **Its word is `תזכורות`, which the artboard draws as `התראות`** — the name of
  the page it opens. The page lists the warnings *and* the blockages, so the
  two counts are both right and both there, and one word over them made the
  bell's, the smaller, read as the page miscounting. `תזכורות` is what the
  application already calls them in the panel's own empty line and in the
  pop-up that switches them off; the pill was the one place out of step. The
  panel's heading takes the same word, because it heads this list and not that
  page. Neither count moves.
- With four warnings or fewer the pill opens a panel under it — a heading, the
  warnings as links, and `הצג הכל` · `להגדיר אילו תזכורות לקבל` — which no
  artboard draws; the user asked for it on 2026-09-17 (item 27). Below `sm` the
  panel spans the screen under the top row, because hung from the pill it ran
  past the edge.
- The bar carries the way out of the account, last in its cluster and so at the
  row's logical end, past the greeting and its badge (the user, 2026-10-01). No
  artboard draws one there; `הגדרות` draws it in its own account section, and that
  control stays. It is in the bar because until the household has a worker the
  shell draws `EmptyHousehold` in place of every screen, `/settings` among them, so
  the one state every account begins in was the one state with no way out of it.
  It takes `הגדרות`'s own glyph and its `#A15738`, and below `lg` the word is read
  but not drawn as the greeting is — a fourth label at 390px bought a third row.
- Every control in the bar is at least 44px in each direction. The greeting and
  its badge are not controls and are the one thing in the bar this does not
  reach.

### The alerts page

| Departure | Why |
|---|---|
| The heading is 24px, as on every other screen, not the artboard's 34px | One heading size across the application |
| Each card names its worker after the title when the household has two | `specs.md` item 27: the page lists the whole household |
| `דורש טיפול` carries a sub-heading per group — `לטיפול עכשיו` over the blockages, `תזכורת` over the warnings — drawn only where both groups have a card | Item 27's two lists were one stack told apart by the shade of a dot. Same argument as the per-year heading on `דוחות`: a scan needs a boundary it can aim at. A heading over an empty group, or one standing alone, divides nothing |
| The two headings keep the words that were the per-card tags, not the artboard's `עוצר את החישוב` / `אפשר לטפל בהמשך` | The user, 2026-10-09, choosing the vocabulary the page already had |
| A seam is 13px/700 with a hairline rule running off its end, where the section's own `h2` is 14px/600 | At the `h2`'s size and weight it would read as a second section rather than as a division inside one; the rule is what makes it a seam rather than a title. The artboard's shape |
| The blocking seam is `clay-deep`, which is the artboard's `#A15738` exactly; the reminding seam is `ink-soft` where the artboard draws `#8C7A67` | No token carries `#8C7A67`, and `ink-faint` is decoration-only — it holds 3.23:1 and this is text a reader has to read |
| **The per-card tag is gone from every card but one kind.** A document running out still says `בעוד N ימים` | With a heading per group the tag repeated over eight cards what two headings say twice. The days a document still has is the one thing no heading can say, and it is said nowhere else on the card — the note gives the date, not the count |
| **A document running out carries one sentence saying what the lapse costs**, under the note and above `מה אומר החוק` — on the employment permit, the work visa and the medical insurance, and on nothing else. The passport carries none, and nor does a document whose date has already passed | The note said what expires and when, so a lapsed visa and a passport with eighteen months on it read alike. The three sentences are legal claims read off the Authority's procedure 5.3.0002 ד.15 and the caregiver-terms page, approved by the user as wording on 2026-10-09 — who also chose the warning alone: on a passport inside its eighteen-month threshold nothing has gone wrong yet, and a lapsed document is already `לטיפול עכשיו`. It is drawn on `/alerts` and not in the bell, which lists four lines to look at and is no place for a legal sentence |
| `לא עכשיו` appears on warnings only, and a month not yet exported offers `סמן כטופל` in its place | A blockage cannot be put off; the user, 2026-09-17, for a month whose sheet was produced some other way (item 27) |
| `להגדיר אילו תזכורות לקבל` opens a pop-up of the four warning kinds, one checkbox each, rather than leading to `הגדרות` | The user, 2026-09-17: the settings rows did not say clearly what is on and what is off (item 27) |
| The artboard's `[חודש] מוכן לחישוב` card is not drawn | No entry of item 27 says a month is ready; a finished month not yet exported is the one that exists |
| `כבר טופל` lists exports, third-party payments and confirmed recuperation months of the last ninety days | Those are the handled events the months record (item 27) |
| A national-insurance quarter older than the one that ended last carries `לסמן כטופל` beside its action, which no other blockage does | The family paid it before they had the application and has no figure left; the same words as a month never exported, because the same thing is true — it was dealt with and the application recorded nothing (item 27) |
| Entries of one kind that differ only in the month they are about are one card, its title counting them, and it carries one action. The artboard draws a card per entry | The user, 2026-09-24 (F58): a dozen cards saying one sentence about a different month read as a screen of separate problems — `/alerts` was 7,135px tall at 390 wide. `specs.md` item 27 carries the rule, and the count the bell and the strip give is the number of cards drawn |
| A card for months not yet confirmed leads to that worker's list of months, not to one month's export screen | Its title names every unconfirmed month at once, and the list is where several are confirmed in one gesture (`specs.md` item 18). The export screen is still where a single month is confirmed *and* filed, which is what `/reports` links to month by month |
| Where such a card offers `סמן כטופל`, it draws one button per month — a row of month chips under the note, each named `סמן את <חודש> כטופל` — and the note then lists no months. A card standing for one month keeps the single plain button | The user, 2026-09-25: the gesture removes a month's warning for good and cannot be undone from the screen, so no press may answer four months at once. Item 27's "one action on it" is the way in (`לייצא`), not the putting-off |

### The export badge (every screen that draws it)

The tile holds a spreadsheet's ruled cells where the canvas draws a crossed
mark, which on the export button read as "close".

### The link

The money card carries one link and v4 draws two, which cost a route before it
settled. The header's `לחישוב` was cut as a duplicate of
`לצפייה בדף המשכורת המלא` below it, on the strength of two names that read
alike; they never led to the same place, and the cut left `חישוב החודש`
reachable from home only through the payslip and back out of it. The link was
then pointed at `חישוב החודש` instead — and that screen turned out to be the one
that worked while the home screen was a fixture of it. So the calculation moved
onto the opening screen and `חישוב החודש` went. The cut was right after all:
there is one screen further in, and it is the payslip.

It is drawn in the export card's shape — a bordered card with a sage icon tile,
a bold title and a chevron — and not as v4's muted line under the cards, which
was easy to miss. Its icon is a ruled page, so it does not share the export's
folded sheet.

### The payslip

- **The headline tint card is as wide as the figures in it, not as wide as the
  column.** A ברוטו is drawn only where something was withheld and a נטו only
  where both happened, so the ordinary month puts one label and one figure in
  that card: stretched to the column it left about 690px of empty tint beside
  them, which reads as columns that failed to load rather than as columns the
  month does not have. It is `self-start` and not a width, so the month that
  has all three still fills the column, and the rule that decides which levels
  are drawn is untouched.

- Its rows are drawn a step larger than the home screen's (`SummaryRow`
  `size="sheet"`), but a line keeps the light weight and only a subtotal or a
  level is bold. The artboard draws a line bold and its subtotal smaller than
  it, which makes the total read as the lesser figure.
- `הימים בחודש` is one column below `sm`: two columns at phone width broke
  `27 / 27` over two lines.
- **`אושר ב־` carries the wage the month was confirmed at**, after a `·` on
  the same line, which no artboard draws. The figure is the one **stored on the
  month**, not the one the rates table offers for it today; the two part as soon
  as a rate is corrected after a month was filed, and until this line existed
  that difference appeared on no screen — so a month confirmed at a wage nobody
  intended was indistinguishable from one confirmed correctly. It is drawn only
  for a month that was confirmed, beside the date that was already there.

### The workers list and the worker's page

- The list has no header `להוסיף עובד/ת` button; the dashed card at its foot
  is the one way in, and it shows only while the household has room. Two
  buttons for one action, one of them offering a save the database refuses.
- The avatar tile holds a person glyph; the artboard draws it empty. Nothing
  stores a photo, and an empty tile reads as a picture that failed to load.
- **The status pill drops below the identity block on a phone and stands beside
  it from `sm`**, which the artboard draws only one way. Three columns at 390 —
  avatar, name, pill — left the name a column of about 110px and broke
  `האנה מונטנה Hanna Montana` over four lines; a name written in two scripts is
  the ordinary case here (`specs.md` item 31), so the pill is what moves. It
  spans both columns rather than sitting under the name alone, because at a
  doubled root font size it is wider than that column and the card is the only
  box that holds it. The header is a grid and not a wrapping flex row: with the
  name free to shrink, a flex row never reaches the width at which it would
  wrap.
- Each list card closes with `החודשים` and `פרטים והגדרות` beside the profile
  link; the second selects that worker in the switcher, since `/settings`
  shows whoever the switcher holds.
- The add-worker fields show focus as the forest outline `Chip` uses, as well
  as the border and fill change. The artboard draws only a 1px border
  colour, which is too faint to find the caret by keyboard.
- The `משותף/ת עם` chip on a list card names an **email address**, where the
  artboard draws a name: a share is an invitation sent to an address, and the
  account holds nothing else about the person (the user, 2026-09-18). It is
  drawn only for an invitation that was accepted, and only for the side that
  sent it — a joined member is shown the invitations addressed to them and
  never the address of the family that invited them, so a worker shared into
  their view carries no chip.
- **A month row on `החודשים` splits in two**, where the artboard draws the whole
  row as one link to the payslip: a month that may be confirmed without an
  export (`specs.md` item 18) carries a tick at the row's start, and a checkbox
  nested inside an anchor is not a control the browser lets anyone press. The
  link keeps everything else, so the row still opens the payslip wherever it is
  pressed. A row with no tick draws a spacer of the same width, so the month
  names stay in one column.
- **The reason a month has no tick is drawn under that row**, indented to the
  month it is about, and only for a finished draft. A month that is simply
  already confirmed says nothing: its state badge two columns over says it, and
  the same sentence under every exported row is a line to read past.
- **The block that confirms them is absent while nothing can be confirmed**,
  which is the ordinary state of a family exporting as it goes. No artboard
  draws it; a panel whose button can never be pressed is a panel in the way of
  the list.
- **An advance card carries the months that repaid it**, under a hairline inside
  the card, each month with the amount it took; the artboard draws the card
  closing on the outstanding figure. They add up to the נפרע figure above them,
  and the lump carried in from the opening position leads the list under
  נפרע לפני תחילת השימוש ביישום, because a list that did not add up to the figure
  beside it would read as a mistake in the figure. It says נפרע where the line
  above says ניתנה, or the same sentence stands twice on one card — an advance
  given before the application existed is usually one repaid before it too.
- **The card says which handover the advance was**: the day the money was given
  where one was recorded, the month it was granted in where none was, and
  מלפני תחילת השימוש ביישום for an advance from the opening position, which
  has neither. The artboard draws the month alone, and the ordinary case on a
  seeded or a pre-2026-10 household is the one it cannot draw.
- **מקדמות שנפרעו is a second, quieter list below the open ones** (the user,
  2026-10-11), where the artboard draws מקדמות פתוחות and nothing else: an
  advance leaves the list above the moment the debt closes, and the months that
  closed it are exactly what is asked about an advance once it is over. The rows
  are the same rows — two copies would come to say two things.
- What the artboards draw and nothing yet supplies is listed in
  `build_plan.md` (local and untracked — `CLAUDE.md` rule 9), not drawn as placeholders.

### The worker's own page — the three documents

- **`המסמכים` lists the permit, the visa and the passport with their expiry dates**, between
  the balances and the months. The canvas draws no such section: the three dates lived in a
  fold on `/settings` that is shut by default, which is the complaint this answers. The user
  chose this page over the fold, 2026-10-09. The artboard
  `דף העובד v2 שלושת תאריכי התפוגה` was drawn afterwards to match what was built, not the
  other way round, because where it lives was the question the step opened with.
- **The order is how soon each needs attention, not when each expires**, and the two differ.
  The permit and the visa are warned about sixty days out and the passport while fewer than
  eighteen months remain (`actionList.ts`, whose threshold this reads rather than restates),
  so a passport can be long past its own threshold while expiring a year after the other two.
  Sorted by raw date it would sit last — ordered by something nobody can act on. Every row
  still prints its own expiry date, so the ordering ranks and never hides.
- **The passport says months and the other two say days.** `פחות מ-18 חודשים` or
  `מעל 18 חודשים`, never a count: beside the others a passport reading `בעוד 135 ימים` above a
  visa reading `בעוד 27 ימים` is correct by the rule and reads as a list that failed to sort.
- **Rows and not a `<table>`.** Three facts per document wrap under one another at phone
  width, which columns cannot do; the column names are drawn once above and hidden below `sm`.
- A date nobody entered says `לא הוזן` — `/settings`'s own words for the same absence — and a
  date that has passed says `פג` rather than counting days backwards.
- **The sealed numbers are not drawn beside the dates** (`specs.md` item 28: the numbers are
  encrypted, their expiry dates are not), and a note sends corrections to `/settings` rather
  than growing a second way to write the same field here.

### The payments screen

- All five sections of the card start folded, and a section's heading is the
  button that opens it, with a chevron beside it that points towards the end
  of the line when folded and down when open. The artboard draws them open:
  five forms at once were too much to take in on arrival. What is open stays
  open while the month is stepped.
- **A folded section says what is inside it**, which the artboard does not draw
  because it draws them open. What sits beside the heading depends on which
  state it is in: a *control* — `לתת מקדמה` — appears only once the section is
  open, since a button acting on what the user cannot see is a trap, while a
  *figure or a name* is drawn folded as well. Each of the six says the thing it
  is for: the tax its amount, `מקדמות` how many are still being repaid, and the
  three that hold what they entered themselves — their own lines, the payments to
  third parties, and the figures they typed over the calculated ones — the names
  of what is in them, or a sentence saying there is nothing. Names and not
  counts: these hold things they named or chose, so a name answers "what is in
  there" where a number only says how much opening it would cost.
- **A movement of an advance carries a לתקן beside its להסיר**, which the
  canvas draws on a line the user added and not here. The amount of an advance is
  what they typed, so it is corrected rather than overridden (`specs.md` item 20),
  and without the action the only correction was to remove the movement and record
  it again — which mints a grant a new number. The panel is the group's own, opened
  under the movement it corrects and prefilled with what it holds, in the idiom the
  line they add already uses. **What it holds includes a grant's own day**, so the
  date field stands in the correction panel exactly as it does in the grant's, and
  a repayment's panel draws none: the month it is entered for is what dates it.

- **The grant panel asks two things the canvas does not draw**: the day the money
  was handed over, and how many months to split the repayment across (`specs.md`
  item 20). The `תשלומים` artboard draws an advance as an amount and a reason,
  which is what an advance was when it was drawn. The date sits under the amount
  as an ordinary date field; the split sits below the reason behind a hairline,
  because it is the one part of the panel a family may leave empty — a count, and
  then one amount per month of the span, each proposed by the application and
  overtypable. The month is drawn beside its field rather than inside its label: a
  month name carries a year, so it is a mixed run needing its own isolate, which a
  label passed as a string cannot give it.
- **The split names the month that stops it and withholds the button**, rather
  than letting the press come back with a refusal: a confirmed month anywhere in
  the span refuses the whole split, and the span reaches months this screen is not
  showing. The sentence stands where a refusal would, under the instalments.
- **An alert that sends the user here arrives with its own group unfolded and its
  panel filled in**, which no artboard draws: the screen is drawn as it opens by
  itself, with every section folded. A national-insurance entry carries the worker
  and the quarter it names (`specs.md` item 27), so `ביטוח לאומי` is chosen and
  both month selects already read that quarter, leaving the amount and the day it
  was paid. **Only that one group opens** — unfolding the card entire is the
  screen the arrival was meant to spare them — and **the cursor is not moved into
  the amount**: the user chose a page that does not take their cursor without
  being asked. **The month on screen does not change**, because a payment is filed
  under the month it was paid in and the quarter carried is only what it covers.
  Where that month has already recorded a payment of that kind, the panel opens
  **over that row** with its period widened to take in the quarter pressed, and
  its stored amount in the field to be summed — the sheet holds one row per kind
  per month, so a family several quarters behind clears them one press at a time
  against that row rather than against rows the sheet has no lines for. The
  button reads `לשמור`, because it is a correction. Where the quarter does not
  adjoin what the row covers, nothing opens and a sentence stands where a refusal
  would, saying the payment belongs to the month it was paid in: a widened period
  that jumped a gap would claim months another payment's own row claims.

### The forms on payments, settings, the holiday picker, before the export and sign-in

- A text field's border is `line-field`, far firmer than the artboards'
  hairline: the border is the field's only outline, and the hairline held
  1.24:1 against the white card, under WCAG's 3:1 for a control's boundary.
- The bare text actions are padded out to a finger's height and give the
  space back with a negative margin, so the rows are drawn as the artboards
  have them. **The idiom is `touchTargetClass` in `Field.tsx` and it is not the
  forms' alone**: every bare action on `/`, `/alerts`, `/settings` and the
  holiday picker takes it, since a link drawn as a line of text is about 20px
  tall and WCAG 2.2 AA asks 24 (2.5.8). A link *inside a sentence* does not
  take it — WCAG's own inline exception — because an enlarged area there would
  overlap the lines above and below it. A control drawn at a fixed size takes a
  pseudo-element hit area instead (`after:-inset-*`), as the `?` disclosure,
  the month stepper and the holiday tick do, since padding a fixed box shrinks
  what it draws rather than growing what it answers.
- **An unchosen row of the holiday picker says what pressing it would take**,
  which the artboard leaves as blank column: a chosen row carries
  `יום מלא` or `חצי יום` and an unchosen one carried nothing, so with half
  a day left in the entitlement every row looked like a whole day and the press
  took the only part that fits. The line stands only where there is an offer to
  make — not on a row already chosen, not on one the spent quota blocks, and not
  on a date another mark already covers, each of which says its own thing
  instead.
- **A disabled filled button goes to the chip grey**, not to a lighter forest.
  `opacity-50` turned it into a sage indistinguishable from a deliberate quiet
  action, so a screen with three saves dark and three sage read as two button
  styles rather than as three dead controls.
- **Each term's heading is its control's accessible name.** The row draws its
  name once, as the `<h3>`, and the control under it is a bare field; a `Field`
  label would draw that name a second time and change the screen, so the
  heading's id goes to the control instead.
- **A change on its way to the store is said by the control that was pressed,
  never by the region around it.** The control dims and takes `cursor-wait`
  (`busyAttrs` in `Field.tsx`); the region keeps `aria-busy` alone, which says
  the same thing without repainting anything. `/payments` used to put
  `opacity-60` and `pointer-events-none` on the card holding all six sections
  and `/settings` on the card holding all four groups, so saving one note
  greyed every other row and, on a slow answer, read as the page failing rather
  than as one field being written. **The busy control is not drawn as a
  disabled one** — disabled is the chip grey above and means it cannot be
  pressed — and the repeat press it therefore admits is dropped by `useAction`,
  where one change at a time is enforced. **Where the gesture closes the control
  that made it**, as the calendar's mark panel on `/` does, nothing is left to
  wear it and the column keeps `aria-busy` alone.

### The home screen

- **The three columns end on one line at `xl`.** The rail's content is shorter
  than the calendar's, and left to its own height it ended 302px above the
  other two, which reads as a column that stopped rather than one that is
  done. The rail takes the row's height and the way to the export sits at its
  foot. **The balances card above it is not stretched**: a card holding space
  it has nothing to put in is the defect the payslip's tint card had, so what
  ends on the line is the column and not the card.

- **The screen's `h1` goes to whatever leads it**, rather than a heading being
  added: the blocker strip where it is drawn (`specs.md` item 27 puts what
  blocks a correct salary first), then a refused month's card, then the
  calendar's month. The screen opens straight onto the calendar with no heading
  of its own, which is a departure this one keeps — so the level moves instead
  of a title appearing above the calendar.

### The payslip and `דוחות`

- **A month nobody has confirmed offers `לאשר ולייצא` where a confirmed one
  offers its file** (the user, 2026-09-24). `/month/export/file` refuses such a
  month, since the wage and the tax are confirmed before every export and stored
  by that confirmation, and neither screen may offer a link the route answers
  with a refusal. It is a link and not a withheld control, which is what tells it
  apart from a blocked month: nothing is wrong with the month, and the file is one
  press further on. The link names the month, and `/month/export` opens on the
  month the URL names rather than on the one it would choose for itself.

### The settings screen

- The four groups start folded, each opened from its heading as the payments
  screen's sections are; the group's note is inside the fold. The account
  section below them does not fold. A worker switch folds them again.
- **A folded group says what is inside it**, as the payments screen's sections
  do and for the same reason: four headings over nothing say nothing about the
  worker, and the terms a family opens this screen to check are exactly the ones
  behind them. The employment group names the salary and the rest day,
  `חופשה, מחלה וחגים` the two yearly entitlements, `ביטוחים` the
  national-insurance rate, and `המסמכים` **the names of the numbers that are
  recorded and never the numbers themselves** — a passport number is shown
  on this screen alone (`specs.md` items 22 and 28), and a folded heading is not
  that screen. A group with nothing in it says so rather than standing beside an
  empty line.
- **The rest-day row can raise a panel the canvas does not draw**: a change that
  would strand a free rest day already marked on the old day asks about each
  mark before it saves (`specs.md` item 5). It is drawn inside the row, in an
  inset `bg-ground` card in the idiom of the rows around it, rather than as a
  screen or a dialog of its own — the question belongs where the change is being
  made, and a user sent elsewhere to answer it would have lost the change.
- **The employment group carries an `ארץ מוצא` row the canvas does not draw**, beside
  `מין` and in the same chips: the country was written once by the wizard and by
  nothing since, so a family that chose wrong held a profile permanently wrong
  about where they are from, and printed it on `/workers` and on their own page. The
  chips offer exactly the countries a holiday list is stored for — the same offer
  the wizard makes — and the hint says what the answer decides, since the country
  is only the *default* their holiday list is drawn from: a worker already moved to
  another list keeps it.
- **The minimum wage is drawn among the employment's rows, directly under
  `שכר בסיס לחודש`**, and not in the group the canvas puts it in. The salary's own
  hint already says it may not fall below the minimum, so the figure and the
  floor it is measured against are read as one thing; what is left in the other
  group is `ביטוח לאומי` and the medical insurer, which is why that group is
  titled `ביטוחים` rather than for a cadence only one of the two has. **The
  failed-fetch sentence before an export links to `#employment` for this
  reason** — it promises to show which wage figure is held and out of where, so
  it has to land on the group that draws it. The household's figure sitting
  inside a per-worker group is no departure of its own: the card is drawn per
  worker and the wage is the same on both.
- **The `ביטוחים` group carries a tick the canvas does not draw**, directly under
  `ביטוח לאומי`: which of `specs.md` item 19's two wages the contribution is
  reckoned on. It sits under the percentage whose use it changes rather than in a
  group of its own, and it does **not** repeat that row's `נקרא מ־` link — the
  source for the 3.6% is one row above, and a second copy of it is a second thing
  to keep in step. **The box carries no words beside it**, because the row's
  heading is its label, which is the shape every other row in the fold already
  has: a heading naming the row and the control below being it. **It saves on the
  tick with no button after**, since nothing is typed here to get wrong and the
  figure it moves is redrawn by the same press. Like the minimum wage above it,
  it is the household's figure inside a per-worker card and that is no departure
  of its own — it reads the same on both workers because one family files one
  return.
- **A rate row carries where its figure was read from**, which the canvas does
  not draw: `נקרא מ־` and the link `המקור` where the source is an address, and
  otherwise **a sentence of the screen's own** — `נקרא מהגיליון של המשפחה`, or
  `הוזן ואושר על ידך`. It is `specs.md` item 4's fourth thing, and until now the
  only screen that showed it was the one confirming an export — so the answer to
  "which figure is the application holding, and out of where" existed nowhere the
  user could go and look. The failed-fetch sentence before an export sends them
  here for it.
- **A standing line carries a lifetime the canvas does not draw**, and it is two
  selects over months and not a typed date (`specs.md` item 20). The wording the
  third-party period already gives is the reason: a browser's own `type="month"`
  picker is laid out and worded by the browser's locale rather than the page's, so
  on a Hebrew right-to-left page it can arrive left-to-right and in another
  language — which is why `MonthSelect` moved out of `MonthActions.tsx` and both
  controls now share it. The empty option at each end is an answer and not a
  blank: "no end on this side", and both empty is a line that applies to every
  month, which is what every standing line meant before the lifetime existed. The
  row above says the range beside the line's own words, each month isolated, and a
  line with no lifetime says nothing — the plain case is the quiet one. The salary
  row's `YYYY-MM` text field in the same group is not the model here and is the
  thing that should move: a family should not have to know the idiom.
- **The salary row's open form is one line that shrinks and never wraps**, and
  the month's `בצורה שנה-חודש` hint is floated under its own field rather than
  drawn in the flow. The canvas draws the four controls on one line and the code
  drew them at four heights: a hint inside a `Field` makes that box taller at the
  bottom, and the row's `items-end` lifted the month's input by exactly the
  hint's height while the amount beside it stayed put, with the two buttons
  4px apart on top of that. `Field`'s `hintFloats` is the idiom, the row reserves
  the room under it, and the two buttons sit in a box of their own centred on the
  line the inputs make — the quiet one's touch padding hangs below its own words,
  so aligned on the row itself it reads 8px low. One line is held down to 390px
  by shrinking the fields, which is what `basis` and `min-w-0` are doing there.
- **The salary row says when the salary in force sits below the minimum wage in
  force, and offers that figure in one press** (`specs.md` item 3, the user,
  2026-10-01). The canvas draws the row with no such sentence, and the state is
  the ordinary one: the seeded salary is 2025's and the minimum rose in April
  2026. The sentence is in the clay of a deduction rather than a refusal's slot,
  because nothing was refused — the salary is theirs to leave where it is — and
  the control **fills the field and does not save**: item 3 leaves the decision
  to the user, so the month the raise holds from is still typed and the server
  still reviews it.
- **A line whose last month has passed keeps a row, under a quieter heading**
  (`שורות שנגמרו`) rather than leaving the screen. Item 20 asks for it, and the
  reason is the gesture beside it: the edit that clears or extends the last month
  is on that row, so a line dropped from the screen is a line that cannot be
  started again. The two endings are two gestures and wear two words — `להסיר`
  deletes the line outright, which a line added by mistake needs, and a last month
  merely ends it (the user, 2026-09-26).
- **The row never prints the stored source string.** It used to, and for the
  seeded wage that was `שכר_חודשי_להאנה2026.xlsx → חודש  4.26 → D6`: a path into
  a file the application does not hold, and one the right-to-left run reordered
  so the extension was drawn in front of the name. What a family can use is the
  *fact* — whose sheet, or whose confirmation — and the citation belongs in the
  test and the commit message (`CLAUDE.md` rule 6). A source the screen has no
  sentence for draws no line at all, rather than the string or a guess at whose
  it was.

### Before the export

- **A month already approved says so above the lead, which no artboard draws.**
  `החודש הזה כבר אושר ב־` and the day, in the user's own shape of
  2026-10-15. **Above the lead and not below it**, because it is about the month
  where the lead is about the screen: a family that has been here before reads
  first that they already approved this month, and then why the questions are
  being asked again. **The questions are not replaced or pre-filled** — that is
  `specs.md` item 18's own rule, which says exporting *begins* with them, and the
  user settled on 2026-10-15 that the rule stands rather than keeping the answers
  (so this line says the family has been here, never that there is nothing to
  answer). The mark is derived from `monthState` and never stored, so a month
  corrected after being approved loses it without anything having to clear it.
- **The income tax has a card of its own, which the canvas does not draw.** The
  tax is confirmed before every export and stored with the month exactly as the
  minimum wage is (`specs.md` item 17), and it had no surface at all: the figure
  was worked out and written when the export button was pressed. The card shows
  the amount, names which of the three settings produced it in the payments
  card's own words, and says where the year has no bracket table. **It carries no
  field**, unlike the wage's and the recuperation's: a month departs from the
  worker's setting through the field on the payments screen (item 17), and a
  second one beside the button that files the month would be a second way to
  write the same override. The card links there instead (the user, 2026-09-24).

- The yes/no answers are the shared `Chip`, filled sage when chosen. The
  artboard draws a chosen answer in the warm tint, a step from an unchosen one
  that a glance does not catch.
- The artboard's `הסכום נכון` button and `עדיין לא חזרה` link are not drawn:
  the export buttons already confirm the wage, and an open spell is answered
  only by a return date, so each would add a step that decides nothing.
- Two export buttons of equal weight, where the artboard draws one: the plain
  file and the one with notes, which the family chooses between.
- Every card that blocks or warns wears the open spell's look — the warmer
  fill and the clay dot — so a block is told from a confirmation at a glance.
  The artboard draws only the spell, since it draws no other block.
- **A failed fetch's sentence ends in a link to `/settings#rates`**, which the
  artboard does not draw. The sentence already said the figure shown is the last
  one the application knows and that another may be typed; what it could not say
  is *which* figure that is and where it came from, because this screen shows
  only the month being exported. The link is the way to that, and the rates group
  is where it lands.
- **The gate's reason sits above the two buttons and carries a count** —
  `נענו n מתוך 7` with a control beside it that takes the user to the first
  question with no answer and marks the row it lands on. Drawn on
  `לפני הייצוא v2 מונה השאלות`. Four things about it depart from that artboard:

  - **The count and the blockage never show together.** The artboard offers them
    as two independent states; the screen resolves the blockage first, because a
    count is about questions and no answer makes a blockage go away — a fraction
    reading `7 מתוך 7` beside a button that still refuses teaches the user the
    fraction lies.
  - **The control is a button, not the artboard's `#first-unanswered` anchor.**
    The question rows carry `data-question` and no `id`, so the address would
    resolve and scroll nowhere — the same dead anchor the help screen's own row
    above records. It scrolls and puts the cursor on the row's first chip
    instead, and honours `prefers-reduced-motion`.
  - **The marked row takes `--color-hover` as its ground**, a token, where the
    artboard draws `#FDF6EE`. Its inset rule is `--color-clay-soft`, as drawn.
    Nothing on this screen states a hex of its own.
  - **The control agrees with how many questions are left** —
    `לשאלות שנותרו` above one remaining and `לשאלה שנותרה` on the last. The
    artboard draws the singular at every count, which beside `נענו 1 מתוך 7`
    reads as one question outstanding where six are.

  **The sentence about the two versions still follows the reason, not the
  buttons.** Reading in order, two disabled buttons before the reason for them
  is the screen withholding what would release it; an explanation of a choice
  the user cannot yet make is in the way of the answer. Moving the reason up
  keeps both: reason, then buttons, then versions.

### The reports screen

- The four report cards are one column below `sm`; two columns at phone width
  left each card too narrow for its note.
- The artboard's `לכל החודשים` link is not drawn: the list already holds every
  month, and there is no screen of months to go to.
- The hero carries no `הדוח שמבוקש הכי הרבה` label above its heading: nothing
  measures what is requested, so the label claimed what the application cannot
  know.
- The hero carries no lead sentence under its heading, where the artboard
  draws one: the heading and the list below it already say what the screen
  holds.
- `חודשים קודמים` carries a heading per year, newest first, where the artboard draws one
  unbroken list. The user, 2026-09-24 (F59): the list is seventeen rows and one longer every
  month, and the year is the only boundary in it a reader can aim at.
- **The year heading carries `הופקו N מתוך M` beside the year**, drawn on
  `דוחות v2 ספירת השנה`. `M` is the months of that year the worker was employed
  and which have ended — never twelve by default, and never the month still running,
  because the question the heading answers is whether what *finished* has been filed.
  Three things about it depart from that artboard:

  - **The heading stays the band inside the card**, where the artboard moves it above
    the card and pairs it with a lighter panel. The band is the shape the row above
    records (F59) and this step adds a count to it rather than redrawing the list.
  - **The two greys are tokens** — `text-ink-soft` for the words, `text-ink-warm` for
    the figures — where the artboard draws `#8C7A67` and `#6E5D4D`. Nothing on this
    screen states a hex of its own.
  - **A year with no month that has ended carries no count.** The artboard draws no
    such year; `0 מתוך 0` states nothing, so it is left off rather than drawn empty.

- On a month that has not ended, `החודש עדיין לא הסתיים` is drawn under `לאשר ולייצא`
  as that link's own note and not beside it. `specs.md` item 21 makes it the condition the
  month is filed under, so the row says one thing rather than two.
- The closing line says that the data is kept, not the file (see `he.ts`).

### The add-worker wizard

| Departure | Why |
|---|---|
| `מדינת מקור` is required where the artboard marks it optional, and its select **opens on `לבחור מדינה` rather than on the first country** | It is what their holiday list is drawn from (item 12), so the first of six offered as an answer is a country nobody chose — and a step whose fields all look answered is one a family presses past without reading. `reviewNewWorker` refuses an empty one, in the browser and again in the action |
| **Step 2's first-month choice carries a third chip, `מאז <month>`**, where the artboard draws two and both name a month plainly. It is the one choice that is a *run* of months rather than one, and three bare month names would have read as three months to start in with nothing to say which of them catches the year up | The user's decision of 2026-10-11 (item 6): a worker employed since earlier in the year arrives with that year's months already created and confirmed |
| **A sentence under that group**, drawn only while the third chip is chosen, saying how many months will be created, that they are confirmed at the minimum wage in force in each, that they are empty, and that each can be opened and corrected | It is the consequence of the choice and belongs at the control rather than behind a "?" or on the step after it — the same argument `recuperationMonthAdvice` already makes two fields above. Empty months replay as months in which nothing was taken (items 7 and 13), which inflates a balance the family eventually pays out, so the one thing it must not do is go unsaid |

Its other two departures are about what a step *asks* rather than how it looks —
step 2's first month and step 3's insurer — and are in `AddWorkerScreen.tsx`'s
own header, beside the spec items that decide them.

### The sign-in screen

It has no artboard. It is built from the tokens, and its wordmark is the top
bar's: the v4 mark beside the name.

- **The two fields and the submit button stand at one height, 44px — a floor
  and not a fixed height.** It is the one screen where boxes of a single width
  stack, and a corner is read against the box that carries it: at 39px, 39px
  and 46px, one 16px token read as 82%, 82% and 70% of a pill — two shapes from
  a 5px difference in height. Equal heights make the token draw one shape, and
  44px is the figure WCAG 2.5.8 counts a pointer target in. It is a minimum
  because the spacing scale is absolute pixels: pinned at 44 the button clipped
  its own label at a 32px root font size, so each box agrees at the ordinary
  size and grows past it when the words do. The card keeps a container's
  corner, 20px over 344px, and is not asked to match a control's.
- **The column is 480px and the card is centred in it.** At 368px the card read
  as a small object in a large empty field: the largest empty rectangle of a
  1440×900 first screen measured 530×900, 36.8% of it. Widening the column and
  taking the heading to `title` brings that to 480×900, **33.3%, which is what
  a centred card can pay** — the band either side is the shape itself, and only
  content spanning the width would close it. The user chose this on 2026-11-08
  over standing the wordmark and the lead beside the card from `lg` up, which
  measured 19%. A phone is unchanged: the column has never been its limit
  there, where the figure is 22.5% below the card.

### The help screen (`עזרה`)

| Departure | Why |
|---|---|
| **The way in stands in a strip at the foot of the frame instead of in the top bar.** The artboard draws it as an amber pill beside the bell; the code puts the same pill, same colours and same mark, docked at the bottom right in a band of its own below `main` (`HelpPanel`) | The user's own decision, 2026-10-01, that it leaves the bar, and theirs of 2026-11-09 that it is docked rather than floating. Only where it sits changed, so the artboard's colouring and its mark are kept exactly — including its own reason for not being a `?`, which holds wherever the control stands |
| **Pressing it opens a card over the screen and does not navigate.** No artboard draws this: the shape is the user's, shown as a commercial support widget (2026-10-07, and the reference on 2026-10-10) and drawn both ways in `prd/8-panel-shapes.html` | The assistant is asked in the middle of something, and a screen of its own takes the user away from the thing they were asking about. `/help` survives as the address an answer can be linked to and draws the same conversation, so there is one exchange and not two |
| The way out is a **labelled round control below the card**, standing in the strip where the launcher does, and the launcher itself goes transparent while the card is up | The widget the user showed puts it there, and the press that opens and the press that closes are then the same reach — which is why the card's offsets are the strip's own padding and not a figure of their own. It is hidden rather than unmounted because closing a `<dialog>` gives focus back to whatever held it, and a control removed from the page cannot take it; the strip keeps its height either way, so nothing on the screen moves |
| It is a native `<dialog>` opened with `showModal`, with the backdrop the reminders pop-up already uses | The one existing way this application puts something over a screen (`RemindersDialog`); Esc, the backdrop press and the focus ring come with it rather than being rebuilt, and a card over a page that still took presses behind it is a card the user can lose behind what they were doing |
| Inside the card the conversation is drawn one step smaller — the same rows, handles and answer at the type scale a 380px card holds | One component with a `compact` flag rather than a second screen: two copies of the exchange are two places a question is matched and an answer worded |
| **The first screen of the conversation stands where the answers will be drawn, and its two examples are presses.** No artboard draws the panel at all; the opener was centred in the scroller and its examples quoted inside a sentence | An empty state belongs at the top of the area it explains, where the turn that replaces it will start — centred, it floated with the tabs far above it and the field far below. And a question a reader has to copy out by hand is a question most of them will not ask, so each example is the same chip every picker here is built from, pressed to ask it. They carry no `aria-pressed`: they are actions and not a choice |
| **The strip takes its room out of the frame, and nothing scrolls behind it.** The frame is locked to the viewport at every width and `main` is the only scroller, ending at the strip's top edge (`AppShell`) | A control that floats over a page covers whatever the page has scrolled under it, and no amount of padding reaches that: measured at 390 on the five screens it was worst on, it lay across 100% of `נובמבר 2026` on `/payments` and of `לדף של` on `/workers`, 95% of `לאישור החודשים` on `/alerts`, 85% of `אומדן ביטוח לאומי לחודש` on `/` and 83% of `להוריד סיכום שנתי לעובד/ת` on `/settings`. Docked, the same sweep returns nothing at 390, 768 and 1440, and `e2e/help.spec.ts` holds that. **The lock is what the strip costs**: a phone browser's own toolbars no longer collapse on a scroll, because the document itself never scrolls — against which the strip gives back the 80px of bottom padding and 88px of scroll padding the floating control needed on every screen |
| It is a **labelled** pill and never a bare glyph, floating or not | A `?` already means "explain this figure" (item 24), and Chrome can translate neither an image nor a CSS `content:` — an icon alone says nothing to someone reading the page in English |
| **It is called `עוזר דיגיטלי`, not the artboard's `עזרה`** — the launcher and the screen's own heading both | The user's name for it, 2026-10-01. It is what the screen becomes once stage 11 lands, and the two must match: press `עוזר דיגיטלי` and land on a screen headed `עזרה` and they read as two different things |
| The closed list holds twelve questions; the artboard draws eight | `markVacation` and `addPayment` are the user's own, 2026-10-01; `איך מסמנים חצי יום חופשה?` and `איך מוסיפים תשלום לביטוח לאומי?` are theirs too, 2026-10-14, the half day getting a row of its own rather than extra steps under the whole-day one |
| **Where a gesture takes more than one press, the presses are numbered rows inside the answer card, under the line that summarises it** — not a card of their own | The user's choice of 2026-10-14 between the two drawn in `prd/15-step-shapes.html`. One card per answer: the `where` line stays as the summary and the steps are its detail, so there is no second frame to read before reaching them. It costs the way-to-the-screen button its place above the fold on a phone, which is the trade that was shown and taken |
| **A control a step names is drawn as a chip in its own isolate, and is translated like any other word** | It is a mixed run and wants the `<bdi>` (`docs/agents/rtl.md`); it is not an identifier, so under Chrome's translator the button on the screen is translated too and a step pinned to the Hebrew would send the family looking for a word no longer drawn anywhere. The chip is what tells a label the user must find from the words around it |
| **The number beside a step is drawn and not read**: the list element carries the order | `ol` already says "first, then" to anyone listening to the page, and a badge read aloud would say it twice |
| **A gesture of one press keeps its one line and gets no steps at all** — four of the twelve rows carry them | A numbered list of one is a sentence with a circle beside it (item 24) |
| The lead is the user's own sentence, not the artboard's | Settled verbatim on 2026-10-01: it is impersonal (`ניתן`, never `אני`), so the screen is never given a gender, and it states the boundary as well as the purpose — navigation and where to press, not the law |
| `כל המסכים` lists ten screens; the artboard's grid draws eight | Its own heading says *all* of them. `בחירת חגים` and `הוספת עובד/ת` are both addresses an answer sends someone to, and the artboard links to the first from a topic while leaving it out of the grid below |
| An answer links to a screen and never to a fold inside it; which fold to open is said in words | Tried as `/settings#rates` and removed: the settings folds carry `data-group` and no `id`, so the address resolved, scrolled nowhere and left every fold shut — a dead anchor that looks right in the code and in the markup |
| `איך בוחרים את תשעת החגים?` names its path in words where the artboard writes `מהגדרות ← חגים` | An arrow inside a Hebrew string is untranslatable and a bidi hazard |
| The balances row is `בקטע היתרות שליד הלוח`, not the artboard's `בסרגל שמימין` | A position that moves with the layout is a sentence that goes stale without anything looking wrong |
| The card has **two sides and a toggle at its head** — `לשאול`, the conversation, and `שאלות נפוצות`, the closed list of questions with the list of every screen | The user's own division, 2026-10-10. The two answer different needs: one is this household's figures, the other is what the application offers, and a card holding both at once made the questions a list to scroll past on the way to the answer. Asking from the list switches to the thread, because the answer is what was wanted |
| **The box is pinned at the foot of the card, the question goes up into the thread, and the answer comes under it** — the shape of a messaging app (the user, 2026-10-10) | It is the shape a family already knows: you type at the bottom, what you said goes up, and the reply arrives under it. The thread therefore reads downwards, oldest first, with the newest turn directly above the box |
| **Sending empties the box** | A messaging app's does, and the question is in the thread by then: a field still holding what was just asked has to be cleared by hand before the next question |
| **The question sits in a pill at the inline end, the answer card at full width under it** | It is what makes the two read as one exchange rather than two cards that happen to be adjacent, and the inline end is where a right-to-left reader meets their own words, as every Hebrew messaging app puts the side you typed on. The question is also the answer's heading (`aria-labelledby`), which is why no turn carries a worded one |
| **An answer about the account is a card of the same cream as the navigation answer**, with the worker's name on it where the household holds two, and the figures in their own isolates | One kind of card for one kind of thing: the panel gives an answer, and whether that answer is a screen to press or a figure from the replay is the content and not a second visual language. The name is drawn only on a household of two, because a name beside the only worker there is names nothing |
| Each line of a salary answer carries **its own amount, its own explanation and its own link**, and a quarter of national insurance carries **its months and their total** | They are the engine's own rows, quoted (item 24). The total is the sum of the three months the user asked for on 2026-10-10, named as an estimate beside them because that is what its parts are (item 19) |
| **An answer about what is owed to a third party draws only what is left** — a row per payment still outstanding, never the seven kinds the sheet has | The user's decision, 2026-10-11: a family asking what they owe is asking what is left, and a list that always had the same seven rows would say nothing about their household. A household in order therefore sees one sentence and no rows, which is the answer |
| Each such row carries **the payment's own name from the template, its reason in the words of the screen that already says it, its own rule link, and an amount only where one means something** — the quarter's accrual, or what the kind cost the last time | The name is the sheet's so the family can find the row (item 2); the reason is `/alerts`' or `לקראת החודשים הבאים`' own, so one payment does not read two ways in two places (`CLAUDE.md` rule 12); and a payment never recorded carries no amount at all, because an invented one would be the application quoting a price |
| **The kinds the application holds no date for are named at the foot of the answer**, not left out | An omission in a list of what you owe reads as an exemption. `ויזת עובד זר` recurs but has no clock in the application yet, so the answer names it and says where it is recorded rather than asserting a month it was never given |
| **A sentence read as an instruction is answered with a proposal card, not a marking** — the same cream as every other answer, listing each day the press would change, and under them the days it would not with the calendar's own reason | The user's choice of 2026-10-11 between three shapes drawn in `prd/9-staging-shapes.html`. A proposal costs a dismissed card where it was misread; a marking made on the sentence alone costs a calendar the family has to put right, and they would have to notice it first |
| The press is labelled with **what it would do and how many days** — `לסמן · 2 ימים` — and the way out beside it is `לא לסמן` | The count is the one thing the button can say that the list above it cannot: it is what a user checks before pressing, and a bare `לסמן` beside a list of three days with one refused reads as three |
| **A refused day is drawn under the proposal in `he.calendar.skipped`'s own words**, not in words of the panel's own | One rule, one wording: the day is refused by the module the calendar's own sweep passes through, so a second sentence here would be the same rule said twice and drifting |
| **Whose calendar it is, is asked as two named presses** where the household holds two and the sentence named neither | A marking is a fact about one calendar, so unlike an answer it cannot be given for both (item 24). Two presses rather than a select, because a household holds at most two workers and a select for two hides one of them |
| After the press the card keeps standing and says what it marked, with the way to the calendar under it | The thread is the record of what was asked, and a card that vanished would leave the question with no answer under it. The calendar is where everything the sentence cannot say is said — a part of a day, a note, a correction |
| **`/help` draws the same card in a column of a definite height** | The box is pinned at the foot of the conversation, so a column that grew with its content would push the box down the page with every question — and the two places would stop being one shape |
| The radii come from the token scale — 20px for the lists, 24px for the answer card — where the artboard draws 18 and 22 | The scale exists so a screen does not invent one; neither difference is visible beside the other cards on the page |
| **The card a first sign-in opens is drawn in this same panel** (specs.md item 32), in place of the conversation, and no artboard draws it — as none draws the panel it sits in | Two cards over one screen would be two things to dismiss and two ways back; the panel already has both. It is the same cream as every answer the panel gives, because one kind of card for one kind of thing is the rule the account answers already follow |
| It carries **a numbered list of three** — the marking, the wage, the file — and no screen names | A sequence and not a set: `ol` says so without a word being spent, and the order is the order a month goes. Naming the five screens would be the tour item 32 refuses, four of them being empty until a worker exists |
| The way into the wizard is the **same words** as the empty household's own control and the workers' list's | One flow carries one name wherever a family meets it, which `he.emptyHousehold.add` already says of itself |
| **The row that re-opens it sits at the head of `שאלות נפוצות`, and `/help` does not draw it** | The card belongs to the panel, so on the screen there is nowhere to put it and the row would be a control with nothing behind it. It is the one row on that side that is not a question, which is why it is above the questions and not among them |
| Closing the re-opened card closes the panel with it; the launcher brings the conversation back | The card replaces the conversation rather than standing beside it, so the way out of the card is the way out of the panel. One press back, and no second close control invented for a card that has two of its own |

The bar keeps its five tabs and carries no help entry at all, which is recorded
in `AppShell.tsx` beside the v3 `?` it replaces.

### Still owed to the canvas

The thirteen artboards do not yet draw the tab icons, the heading icons, the
two-row phone bar or the skip link. Canvas leftovers: a `3.200` typo in the
month artboard, and a stale comment saying sick is blue.
