# EaseSalary — Specification

> **This file = *what* to build**, written as prose in five parts. It is the source of
> truth and wins if it and `CLAUDE.md` ever disagree on behavior.
> **Rewrite this file before you rewrite code**, and where a rule exists for a reason
> that is not obvious, say so in the same sentence, so the reasoning survives here.
> The application interface is Hebrew and right-to-left; this file and `CLAUDE.md` are
> English.
> **Nothing is written to this file — added, reworded, or deleted — without putting the
> exact wording to the user first and getting a direct yes to it.** Silence is not a yes,
> approving the code or the behavior is not a yes, and a yes to the last addition is not a
> yes to this one. An agent that may write here can settle any disagreement by rewriting
> the thing it was going to be judged against, and in a file this long nobody would see it
> happen — so the asking comes before the writing and never after, and an edit already in
> the file is one approved by default. Correcting a typo or a stale cross-reference does
> not need asking; anything that changes what the application does or must prove does.
> **Keep it general.** A rule is written as a rule. The family's own workbooks are an
> example the specification was drawn from, not content it carries: no private file name,
> tab, or cell reference belongs here. The one deliberate exception is Part 4's August 2025
> case, whose four totals are the only figures a test may measure the engine against.

## Part 1 — Goal and reason

EaseSalary is a Hebrew web application in which a family employing a live-in foreign
caregiver keeps a profile per worker (up to two workers per account), records the
handful of things that change in a given month — rest-eves worked, rest days worked,
holiday days used, sick days, vacation days taken, advances given and deducted, and
one-off fees — and at the end of the month exports a single monthly salary sheet with
the same structure as the family's existing Excel workbook, with vacation and sick-day
balances carried forward automatically.

The reason this exists: the calculation itself is already solved in Excel, but it
demands spreadsheet skill and legal upkeep that the employing family does not have, so
the application must move every rule, rate, and formula out of the spreadsheet and into
guided screens where the user supplies only facts about the month and never a formula
or a rate. When a decision is not covered by this specification, choose the option that
requires the user to know less.

The application works the income tax out and does not leave the family to, for the
reason everything else here is calculated — the arithmetic is a rate table and a count of credit
points, and a family that has to look both up is a family that gets it wrong in the
direction that underpays the state or the worker. The figure is derived from the month's
wage, from the tax brackets in force during that month, and from the credit points the
worker is entitled to. It is offered rather than imposed: the user confirms it before
every export, exactly as they already confirm the minimum wage and the recuperation day
rate, and the confirmed figure is stored with the month so a past month reproduces at its
own rates. It can be overridden like any other computed amount, and a month that withholds
nothing holds zero. Nothing about it
is hardcoded: the brackets and the value of a credit point are fetched per year and cached
like the minimum wage. **The credit points are derived and never asked for** — a legally
employed foreign worker in home care is entitled to 2.25, and a woman to half a point
more, so the count turns on the worker's own gender and on nothing the family has to know.
The pension and severance provision stays out of scope: its row survives in the export
template, empty and untouched, so the exported sheet keeps the layout and the row
numbering of the family's workbook. **It lands with the storage of Part 3** and not
before, because the gender it turns on is a profile field and the profile is built there.

## Part 2 — Testable success criteria

Each of these is true or false at a glance.

**Reading this part.** It is 72% of this file and is read **one item at a time, never whole**:
find the item in the table below, then `grep -n '^[0-9]\+\. ' specs.md` and read from its line
to the next item's. Six items carry more than half of this part, so reading it whole to answer
a question about one of them is the expensive mistake.

| Item | What it settles |
|---|---|
| 1 | the August 2025 known case and its four totals |
| 2 | what the exported .xlsx is — the rows, columns and layout of the 2026 workbook |
| 3 | the derived rates, the twenty-five divisor, and a base-salary change dated from a month |
| 4 | the minimum wage confirmed before every export; the dated-rates table, its sources, and a month earlier than every row |
| 5 | the month calendar and what the month came to; the month screen against the payments screen; the preview read by kind; the weekly rest day as a term of the employment |
| 6 | a worker's first month, the date the employment began, and the opening position |
| 7 | balances carried forward; the worker's page total; the vacation rate and the base that never shrinks |
| 8 | sick days — accrual, the ninety-day ceiling, the tiers, what makes one spell, and a spell left open |
| 9 | a holiday worked and not worked; a holiday on the rest day; the three answers a holiday has |
| 10 | the year's candidate list, country or religion; the country correctable; entitlement by months employed; a holiday inside a spell of sickness |
| 11 | household, members, invitations, and what a member may remove |
| 12 | a year with no holiday list fetches one |
| 13 | a month corrected after export, and every later month's balances with it |
| 14 | the rest-eve supplement — per worker, and paid whether they worked the day or not |
| 15 | the yearly recurring items; recuperation from seniority, its month, and its own anniversary clock |
| 16 | third-party payments — the seven kinds, the four things each records, editing and removing one |
| 17 | overrides; the income tax, how it is arrived at, snapshotted and corrected for one month; the three figures and which names survive a collapse; what is overridden against what is edited |
| 18 | the pre-export confirmation questions, and what blocks an export |
| 19 | the national-insurance estimate at 3.6%, and the columns its base is |
| 20 | the user's own lines — direction, lifetime, placement before or after the total, and where each lands on the sheet and on the screen |
| 21 | a future month filled ahead, and the current month exported before it ends |
| 22 | the four encrypted identifying numbers |
| 23 | the balances exported on their own as a yearly table |
| 24 | a figure opened to show how it was reached, and the help screen that points rather than restates |
| 25 | a refusal carries the rule's link, is shown where they can act on it, and belongs to one worker |
| 26 | every action resting on a legal rule links the page that states it |
| 27 | the opening screen's warning list, the bell, and switching a kind off |
| 28 | the three documents, their three expiry dates, and the warning windows |
| 29 | the yearly salary summary for one worker |
| 30 | every failure in Hebrew — the fault at a control, the failure that takes the screen, an address that does not exist, and a download with no file |
| 31 | the worker's gender inflects every sentence naming them; the user's is never asked for, so nothing addressed to them is in one gender |
| 32 | the first sign-in's one card — what it leads to, what it may not say, and the once it is shown |

1. Entering the facts of August 2025 into a worker profile and exporting produces a
   sheet whose four total lines read 6,748 / 2,559 / 9,307 / 7,307.
2. The exported file is an .xlsx sheet for one month, with the same rows, the same
   Hebrew labels, and the same column layout as a month tab in the family's workbook. It
   also carries what the Wage Protection Act requires of the payslip made from it: both
   day counts, the vacation and sick days used in the month and the balances left after
   them, and every payment shown as its type, its number of units, and its amount.
   It is offered in two versions which differ in one thing only: whether the workbook's
   helper column of notes is shown. The notes the user wrote on the month's actions
   (item 5) are written into that column in both, and the plain version leaves it hidden,
   which is what the workbook itself instructs — cell I2 of a month tab says the column
   is for the person preparing the salary alone and is to be hidden before printing. It
   carries those notes and not the application's own explanations: an explanation stays
   beside the figure it explains and is never restated elsewhere (item 24). The two
   versions are one file with one flag changed and never two files, so the figures in
   them cannot disagree. Hidden is not removed, and the plain version is not a
   redaction: anyone who opens it can unhide the column and read every note, so a note
   that must not travel is a note that is not written.
   One month exported from two places is one file. The month flow offers the version with
   the helper column beside the plain one and the family chooses; the reports screen offers
   a single link per month and hands over the version with the helper column.
3. Every derived rate — the daily rate, which is the monthly salary over twenty-five, and
   the rest-day and holiday rate — is computed from the worker's base monthly salary
   rather than stored as a constant, so changing that salary changes both. **The
   twenty-five is not only the workbook's.** Kol Zchut's *חישוב דמי מחלה לעובד במשכורת
   חודשית* records two readings of what a monthly salary is divided by to value one day —
   thirty, or the working days of the week, "21.67" for a five-day week and "25" for a
   six-day week — and this worker's week is six days, one weekly rest day. So the divisor
   the family's own sheet uses is the second reading applied to their week, which is worth
   writing down: it was chosen because the workbook uses it, and it turns out also to be
   defensible from the source rather than only from precedent. There is no
   vacation-day rate, because there is no vacation payment at all; see item 7. A rate is never rounded: it keeps
   its agorot in the calculation and wherever it is shown, or `5 × 440` stops matching the
   line beside it. **Every amount is a whole number of shekels**, taken away from zero to the
   next shekel once, at the moment a line's units and its rate become money — so a total is
   the sum of its already-rounded lines and the sheet adds up by eye. The rounded figure is
   what is paid; there is no display over a different number. **A deduction rounds away from
   zero too** — a repayment of ₪1,700.03 withholds ₪1,701 — which is a deliberate decision
   about deducting from a wage and not a property of the arithmetic: the other direction would
   favour the worker by part of a shekel, and one rule for every line is what lets the sheet
   be checked.
   The base monthly salary defaults to the confirmed minimum wage. It does not follow a
   rise on its own: when a fetch finds the minimum wage has changed, or when the salary
   on the profile sits below it, the application says so and leaves the decision to the
   user.
   **A change of the base salary holds from a month the user names, and the months before it keep the salary they were calculated with**: a raise is agreed from some month on and is never a restatement of months already paid. It may not be set below the minimum wage in force during the month it starts; a month the application has not opened yet reads the salary in force during it when it is opened.
4. Before every export the application shows the minimum wage it fetched from its
   source and requires the user to confirm it; if the fetch fails, the application says
   so plainly and lets the user enter the figure by hand.
   **Every rate the application does not derive is held with the date it took effect, in
   one table, and a month reads the one in force during it.** The minimum wage is the
   first and most visible of them, but it is not the only one: the national-insurance
   percentage is set by the state and changes on a date, and so does anything else the
   application ever takes from outside itself. A rate written into the code as a bare
   number has no date, so a month calculated after it changes is valued at today's figure
   and a month calculated before it is valued at yesterday's — with nothing in either
   month to say which happened. That is not a hypothetical failure mode: it is exactly
   how the family's own workbook went wrong, and Part 5 records two instances of it, the
   vacation-day rate frozen at its 2024 figure and the national-insurance line left at 2%
   after the rate rose to 3.6%. Reproducing history as history (Part 5) is impossible
   without the dates, because a past month cannot be recalculated correctly from a figure
   that only knows what it is now.
   **The table is the same mechanism the minimum wage already needs**, extended to cover
   the rest rather than invented for them: a rate, the date it took effect, and where it
   came from. Deriving one is always preferred to storing one — item 3 requires every rate
   that *can* be derived from the base monthly salary to be — so what the table holds is
   the small set that cannot be: figures the state or a source publishes. It is seeded with
   what is known, and fetching is what keeps it current (Part 3); a rate the application
   has never fetched is still dated, because a seeded figure has an effective date as
   surely as a fetched one.
   **Where a figure came from is shown on the settings screen and not only before an
   export.** The table stores the source of every row, and the export confirmation puts it
   in front of the user for the month being exported — but a user who wants to know which
   figure the application is holding, from when, and out of where has no month in hand and
   no export in progress. So each rate the settings screen draws carries its source beside
   its date: an address as a link back to it, and a figure the user confirmed by hand as
   the sentence it was stored with. **A confirmation that agrees with the figure already
   held writes nothing**, because the table's row is identified by its rate and its
   effective date alone, so a rewrite would replace the address the fetch recorded with the
   confirmation's own source and the first export would take the provenance of every later
   month with it.
   **גם שליפה שמסכימה עם הסכום שכבר מוחזק אינה כותבת כלום**, מאותה סיבה
   בכיוון ההפוך: השורה הייתה נכתבת מחדש עם הכתובת שממנה נקראה, והמקור של סכום
   מזרע — הגיליון של המשפחה עצמה — היה מוחלף בעמוד שאיש לא קרא אותו משם.
   כתובת נרשמת רק כשהמקור מביא סכום או תאריך תחולה שהטבלה אינה מחזיקה,
   והעובדה שהמקור נקרא בכלל נשמרת עם טקסט העמוד ולא על השורה.
   **The date stored is the official תאריך תחולה, which is always the first of a
   month.** A rise ordinarily applies from the first of the month after it was published,
   so that employers have time to prepare, and where it applies retroactively the notice
   says so by naming an earlier first-of-month — in rare cases several months back. So a
   rate never takes effect in the middle of a month, the date is the whole of the rule,
   and a month reads the row in force on its own first day.
   **A month earlier than every row the table holds has no figure, and the application
   says nothing rather than guessing one.** Reaching for the earliest row would apply a
   rate to a month it was not in force during, which is the undated guess this table
   exists to remove. What follows from that is the caller's: the national-insurance
   estimate is a reporting figure that enters no subtotal (item 19), so its line simply
   shows nothing and the month still calculates, while a rate a payment depended on would
   refuse the month with its reason.
   **A month opened after the fact is valued from the table and not from the month beside
   it.** A month the store has no record of has to get its wage from somewhere, and the
   nearest confirmed position is the undated guess this item exists to remove: a July 2026
   opened by a mark would be valued at the wage of April 2025, below the minimum in force
   during it. The table answers first; the nearest confirmed position is the fallback for
   a month earlier than every row, which is the one case it is right for. The base is
   floored at that minimum and the profile is not rewritten above it (item 3).
   **A month already paying under the minimum in force during it says so on the month
   screen.** The floor is applied when the wage is confirmed before an export, so a month
   reaches the family's hands correct — but a month sitting on screen beforehand was
   simply wrong with nothing to say so, and the family reads the screen. The warning names
   what the month pays and what was in force, and says the confirmation will raise it. It
   compares against the month's own rate and never today's, or a rise would retroactively
   accuse every month correctly filed before it; and it is silent for a month the table
   has no row for, as everything here is.
   **A month is valued at the rate in force during it and never at the current one**,
   which is the same sentence criterion 13 rests on from the other side: a month corrected
   years later moves every later month's balances precisely because nothing about it was
   frozen except the terms it snapshotted (Part 3). A rate looked up by today's date would
   put a second kind of freezing into the replay, invisible and in one direction only.
5. The month is presented as a calendar. Its rest days and rest-eves are counted from the
    calendar rather than typed, and the user marks a span of days for what departed from
    an ordinary month — a free rest day, a vacation day, sick days — of which a single day
    is the common case and is simply a span of one. **A holiday is not among them**: the
    year's dates are chosen in advance and arrive on the month already drawn, and the only
    thing the month records about one is whether they worked it, which is item 9's own
    question and not a fourth mark. A vacation span
    skips the rest days inside it, because the rest day already stands outside the
    standard count, so drawing a vacation day for one would charge the worker twice; a
    sick span keeps its rest days, for the reason given in criterion 8.
    The sheet reports two counts. The standard count is the month's days less its
    rest days, and nothing the worker takes reduces it — neither vacation nor sickness. The actual
    count is that same figure less the days they did not in fact work, and it exists to
    answer the Wage Protection Act's requirement to list the days the worker actually
    worked. What leaves it: a vacation day, a sick day, and — once it is built — an absence
    with no entitlement. What does not leave it: a holiday, worked or not — one they worked
    are a working day like any other, and one they did not is a paid day the law lets them
    take without a deduction, which the user counts as a day of their month rather than an
    absence. A day taken in part leaves the
    actual count in that same proportion, so half a vacation day leaves half a day.
    Rest days stand outside both counts from the start, so a free rest day touches
    neither. A holiday never moves either count, and that is the check to hold on to: one
    they worked change the money, one they did not work changes nothing at all (item 9),
    and a holiday that moves a count is a mistake. The salary is
    calculated from the standard count, so vacation and sickness never shrink the base;
    the actual count is there to be read. An absence with no entitlement behind it — a day
    that is neither vacation nor sickness — is out of scope for the first version along
    with the rest of the partial-month cases in the appendix, and there is no mark for it.
    Both counts are nonetheless computed so that adding a single mark kind is enough to
    support it later: such a day would leave both counts and with them the base salary,
    and if it fell on a rest-eve the supplement, and if on a rest day the rest-day
    pay. A free rest day is not an entitlement and a month without
    one is unremarkable.
    A mark kind that no day of the selection can take is not offered, and the reason is
    shown in its place; where some days can take it and others cannot, it is offered and
    the skipped days are reported as above.
    A change of the weekly rest day reaches the current month and the months after it,
    and never a month before. A free rest day already marked in those months on the old
    rest day is put to the user before the change is saved, each mark on its own, with
    three choices: delete it; turn it into an ordinary vacation day on the same date,
    offered only where the vacation balance covers it and otherwise shown as unavailable
    with the reason; or move it to the new rest day, the user choosing between the nearest
    one before it and the nearest one after it. A move onto a day already marked, or into
    another month, is not offered for that mark, and the screen says why.
    **The month screen is the calendar and what the month came to, and nothing that
    records a payment.** Three groups carry the rest, and each is a screen of its own
    rather than a card beside the calendar: **additional payments** — the advances
    given and repaid, the income-tax line, the lines the user adds of their own (item
    20) and the manual overrides — and **payments to third parties** — national
    insurance, medical insurance, fees — are both the payments screen's, and **yearly
    settings** — the nine holidays, the recuperation month — are the settings
    screen's. Every action can carry a free-text note. A month as a whole can also carry
    one free-text note of its own, written on the month screen and shown on `דף המשכורת`.
    This was once written as three groups beside the calendar and is corrected here
    rather than argued with, because the reason is what the screens are *for*: the
    month screen answers "what did this month come to", and every one of those groups
    is a place where something is *recorded*. A calendar with four control surfaces
    around it asks the user to find the right one before they can answer a question they
    came with. What stays beside the calendar is the preview, which summarises (item
    20) — and the summary is the thing that sends them to the screen that itemises.
    **The payments screen is scoped to one worker and to one month**, and carries the
    same month control the calendar does. Two of the things it records are facts about
    a month and not dated payments — what income tax was withheld, and a line the user
    added — so a screen that could not say *which* month could not record them at all;
    and a screen holding two ways of choosing a month, one for the dated payments and
    one for the rest, would be two answers to a question the user asks once.
    **The month's preview reads by kind, not by the sheet's columns.** The rest-eve
    supplement, the work on a rest day and the worked holiday are shown together, because
    to the family they are one thing — what the days of the week added to an ordinary
    month — while on the sheet the supplement belongs to the salary column and the other
    two to the rest-day column (item 2, Part 5). Neither the calculation nor the exported
    file moves an agora for it: the columns are the sheet's structure and the sheet is
    where they are totalled. **The preview therefore prints no subtotal for any column
    that reaches the worker** — E, F and G. A group whose lines do not add up to the total
    printed under it is worse than no grouping at all, which is what putting the supplement
    beside the rest days under a salary subtotal would produce; and printing those three
    apart from the lines instead, as this criterion once asked for, answers that by saying
    the same month twice, since the figures above already are the month grouped the way the
    family reads it. They are the sheet's own totals and are read on the sheet, where
    criterion 1 checks them.
    **Column H keeps its subtotal, and that is not an exception to the rule but the reason
    for it.** The third-party group is money that never reaches the worker (item 16), so it
    is drawn outside their total in a card of its own, and its lines *do* add up to the figure
    printed under them. What the rule forbids is a column total sitting under a group that
    is not that column; H is the one group on the screen that is a column.
    **The weekly rest day is a term of the employment, not a constant.** The law allows
    only Friday, Saturday or Sunday, whichever the worker holds as their own — a Catholic
    Filipina worker may ask for Sunday and a Muslim worker for Friday, and it is their right
    — while for a Jewish worker it is always Saturday. The profile therefore holds one of
    those three and refuses any other day; it defaults to Saturday, which is the common
    choice rather than the legal one. Everything that counted Saturdays counts rest days
    instead — the standard count, a rest day taken free, a rest day inside a spell of
    sickness, a holiday falling on a rest day, and column F — and the exported sheet names
    the worker's own day in its labels rather than saying Saturday to everyone. In the
    Hebrew interface a Saturday-resting worker still reads "שבת חופשית"; the term is
    derived from their rest day rather than fixed in the wording. No action asks the
    user for a rate or a formula.
6. **Each worker has a first month: the month the application starts calculating them from.**
   It is chosen once when the worker is added — the month they are added in; the month
   before it, so a family registering early in a month can still pay the month that just
   ended; or the first month of the calendar year they are added in, where the employment
   reaches back that far — and no month before it can be opened or viewed.

   **Choosing that third creates the months from it up to the month before the one they are
   added in, each already confirmed at the minimum wage in force during it**, because a
   family taking the application on mid-year must not have to mark every month back to the
   day the employment began. The year and not the employment's own start, so a worker
   employed for seven years and one employed since the autumn reach back to the same month.
   They are ordinary months once made: each can be opened and corrected, and a correction
   moves every later month's balances. They are created **empty** — no vacation, no sickness
   and no holiday — so the balances replay as though none was taken, and the step says so
   before the choice is made rather than after it. A month the rates table cannot value is
   not created at all, since a finished month left as a draft is a blockage (item 27). The
   two nearer choices create nothing: a family choosing the month they are adding in, or the
   one before it, is choosing the month they mean to work on.

   The first month is never earlier than the month the employment began: when the
   employment begins after the month they are added in, their first month is the month it
   begins, and the choice is not offered. A later correction that would put the date the employment began after the
   first month is refused, because the months from the first month on would then fall
   before the employment. The date the employment began
   is on or after 1 January 2020 and no later than one year after the current
   date; any other date is refused, when the worker is added and when the date is
   corrected later. When the employment began
   before the first month, the same step asks for the opening position, which the
   application cannot know: the vacation and sick balances already accrued; the vacation
   days and holiday days already used in the first month's calendar year before it;
   whether the recuperation payment for the employment year running at the first month
   has already been paid, and in which month; and any advance still being repaid together
   with what has been repaid of it so far. Each of these questions links to the rule it
   asks about. From then on the application keeps them.
7. Balances carry forward: month N+1 opens with the previous balance plus the monthly
   accrual minus what was used in month N.
   **The worker's own page adds up what they have actually been paid across every month it
   lists**, under the same name the months are
   listed by, so the total and the column are one figure reached one way. Only months
   that have a figure are counted: a month still open has no total, and counting it as
   zero would report a sum that grew the day it closed without anything about the worker
   having changed. Where some month was skipped, the row says how many it stands for
   rather than letting the sum stand for a count nobody stated. A vacation day never changes the month's
   total: a monthly salary is paid in full for a month in which vacation was taken, and
   the day is drawn from the balance alone. The sheet carries no vacation payment line at
   all: the base is computed from the standard count and never shrinks, so a vacation line
   beside it would pay the day a second time. Vacation reaches the sheet as a **count and
   never as money**: the days used in the month and the balance left after them, in the
   reporting block, and the days used again on the workbook's own vacation row, whose
   units are filled and whose price and amount cells are left empty.
   **That row is where the double payment gets in, and the family's own sheet shows both
   ways of filling it.** The workbook has a row reading `ימי חופש עד 14 יום בשנה למשך 5
   שנים ראשונות. - ניצול בחודש זה`, and three months of one file fill it three ways: a
   month with one day recorded its unit and left the money empty against a **full** base; a
   month with one day wrote ₪235.20 against a base reduced by 0.96 of a day; and a month
   with 8.5 days wrote ₪1,999.20 against a base reduced by 8.5/25 of the salary. The last
   two reconcile exactly — 5,644.82 + 235.20 = 5,880.02, and 8.5/25 of the salary is
   1,999.20 — so all three reach the same money, and the second and third do it by
   *reducing the base and paying the day back*. **This application never reduces the base**
   (the standard count, above), so only the first is consistent with it: taking the second
   style without the reduction that makes it work pays the day twice, once inside the
   salary and once beside it. It would also enlarge the national-insurance base, which is
   columns E, F and G and nothing else (item 19).
   **The unit-price cell on that row stays empty and is not recalculated.** The row pays
   nothing, so there is no amount for a price to multiply into, and item 2's rule that a
   payment carries its type, its units and its amount does not govern a row that is not a
   payment — what it reports is a count. A price standing beside that count is an
   invitation to multiply it, which is how the second style got into the family's sheet in
   the first place: the figure sitting there, ₪235.20, is a day valued at a minimum wage
   that has since moved twice, and writing a *current* rate there would replace a stale
   invitation with a live one. Item 19's national-insurance estimate is not the precedent
   it looks like — there the figure in the unit-price column **is** the thing being
   reported, and here the thing being reported is the number of days. A vacation day, like a holiday, may be
   taken as part of a day and is drawn from the balance in that proportion. Vacation
   accrues by seniority — fourteen days a year through year five, sixteen in year six,
   eighteen in year seven, and one more each year to a ceiling of twenty-four. **Those are
   working days, and that is why they are not the numbers the Annual Leave Act prints.** The
   Act's section 3(a) counts in calendar days — sixteen for each of the first five years,
   eighteen in the sixth, twenty-one in the seventh, one more each year to twenty-eight — and
   lets no more than one weekly rest fall inside every seven of them, so a worker resting one
   day a week gives up one day fewer per seven than the Act names. The ladder is stated net
   because a day drawn from this balance is always a day the worker would otherwise have
   attended and never a rest day. The year that counts here is the **calendar** year, because that is how
   the Annual Leave Act measures one: it turns over on the 1st of January, and a worker
   who started in the middle of a year completes their first working year on the 31st of
   December of that same year even though they did not work twelve months of it. So a
   worker employed from 1.4.2024 is in their first year through 2024, their second through
   2025, their fifth through 2028, and steps to sixteen days on 1.1.2029, when their sixth
   year begins. A partial
   calendar year counts as a whole year on that ladder; what it reduces is the
   entitlement earned inside it, and that reduction happens on its own, because a year
   they were employed for nine months of accrues nine monthly twelfths — 10.5 days at the
   first-year rate — without anything prorating it by hand. An unused balance carries
   into the following years rather than being paid out at the end of December, and the
   application warns when a calendar year passed with fewer than seven vacation days
   taken in it — or, where the vacation they accrued in that year came to fewer than seven,
   fewer than they accrued; a worker not employed in that year is not warned about it — said in the December that closes that year, noting plainly that the law
   asks for at least seven days a year and without pressing the point further. The
   application never deletes accrued days on its own. The sick balance accrues at 1.5 days a month, stops at ninety
   days, and never resets at a year boundary.
   Neither yearly entitlement is ever entered by the user. The vacation days the ladder
   above gives and the eighteen sick days a year the 1.5 monthly accrual comes to are
   **derived and not editable** — the canvas draws them as fields and they are not built
   as fields. An editable entitlement would be a figure the user has to know, which is
   what item 3 forbids, and because balances carry forward it would also raise the
   question of which past months an edit reaches back into: a question with no answer the
   user could be expected to hold. A family paying more than the statute obliges records
   the difference where every other agreed extra is recorded, as an additional payment
   with a note (item 20), where it does not silently rewrite an accrual.
8. Sick days accrue at 1.5 a month to a ceiling of ninety, and the payment follows the
   statutory tiers from what was reported: nothing for the first day, half for the
   second and third, and the full day from the fourth onward. A sick day is worth the
   monthly salary over twenty-five.
   **The base it is priced from is the salary alone, and the rest-eve supplement is not
   in it.** The statute does not ask what a wage generally consists of; it names a closed
   list of the components that enter the regular wage — שכר יסוד without overtime,
   תוספת ותק, תוספת יוקר or פיצוי בעד התייקרות, תוספת משפחה, and
   תוספת מחלקתית או מקצועית — and a weekly supplement agreed between one family and one
   worker (item 14) is none of the five. The same rule is visible from the other side in
   what sickness does *not* pay: travel expenses are not paid for a day of absence, so
   payments standing alongside the wage are left out deliberately rather than by
   omission. The family's workbook prices a sick day the same way, so the statute and the
   anchor the engine is checked against agree, and there is one numerator and not two. Because the salary is calculated from the standard
   count, sickness never reduces the base; it appears instead as a deduction covering the
   unpaid part of the sick days — a whole day for the first, half a day for the second
   and third, nothing from the fourth onward — so the worker is left with exactly what
   the tiers give them. That deduction is written as a negative amount on the
   sickness-absence row of the salary column, inside the same subtotal as the base and the
   rest-eve supplement, and never among the one-off payments: a deduction is not a payment.
   Sick days leave the actual count and not the standard one. The sick balance is a floor
   and never falls below zero: sick days cannot be recorded beyond what is left in it, and
   the application says so and refuses the entry rather than paying the extra days or
   deducting for them in silence. Days past an exhausted balance would be an absence with
   no entitlement behind it, which item 5 puts out of scope for the first version, so the
   refusal is what keeps this version from depending on a calculation it deliberately does
   not have. A spell of sickness is counted from
   its first day through to its last, across a month boundary, rather than restarting
   each month. A rest day inside a spell does four separate things and they must not be
   collapsed into one: it is not paid; nothing is deducted from the money for it, because
   the standard count leaves rest days out, so the salary never paid for that day, there
   is nothing to take back, and a deduction would charge them for a day they were not paid;
   it is nonetheless drawn from the sick balance, which is a count of days and not a sum
   of money; and it advances the position in the spell, so the day after it stands one
   tier further on. A span marked over a day that cannot take the mark is
   applied to the days that can and the rest is reported, which leaves two spells where
   one was intended — and because the tiers count from each spell's own first day, that
   break changes what the sickness pays. So the skipped days and the reason for each are
   shown to the user rather than absorbed silently, and a spell entered as one range is
   stored as one span wherever it legally can be. **A spell ends on the first *working*
   day no sickness was reported.** Days that touch are one spell however many spans they
   were entered as, and so are days separated only by a day they owed no attendance: for a
   worker paid a monthly salary the period of illness is counted in calendar days, so the
   weekly rest day between two reported days sits inside the period rather than breaking
   it. Kol Zchut's *חישוב דמי מחלה לעובד במשכורת חודשית* states it plainly — "עובד
   במשכורת חודשית תקופת מחלתו הינה כל ימי מחלתו, לרבות ימי מנוחה שבועית" — citing
   ד"מ 48713-10-17, where counting "ימי המחלה הקלנדריים" rather than only the days
   actually worked was held to be no defect. **Those days are drawn from the sick balance
   like every other day of the spell**, because the same source says they are deducted
   from the accrued quota: the balance follows the spell and not the marks. This is not a
   corner case but the ordinary one, because the natural way to record an illness is to
   mark the days they were absent from work — a family that marks Friday and Sunday and
   leaves Saturday alone means one illness, and reading it as two restarts the tiers and
   pays the Sunday nothing. A day they *were* expected at work and no sickness was reported
   for does break the spell, which is what keeps the rule from swallowing an interval of
   any length.

   **A day they owed no attendance is the weekly rest day and a holiday they did not
   work.** The rest day is what the source says in so many words; the holiday is carried
   by the same holding rather than by a second authority, because what was held is that
   the count runs over calendar days and not over "ימי עבודה בפועל", and a holiday they did
   not work is precisely a day not worked in fact. That the extension is an extension is
   written here rather than left to be discovered: the page speaks of the weekly rest day
   alone, and the weekly rest day is simply the day that happened to be before the court.
   A holiday they **did** work breaks the spell like any other day of attendance, because
   they were at work. A **vacation** day breaks it too, and for a reason that is stronger
   than the balance of arguments it first looks like: the law does not let one day be
   both. Where a worker falls ill *during* a vacation, the days they are entitled to sick
   pay for are counted as sick days and only the days beyond them are drawn from the
   vacation quota — the day is converted rather than held in two places at once. So a day
   still recorded as vacation is by definition a day they were not ill on, and a vacation
   day sitting *inside* a period of illness is not a state that can arise. That is what
   separates it from the weekly rest day and the unworked holiday, which sit inside a
   period without contradicting it. That is how the law measures a period of
   illness: an unbroken
   run from its first day, the rest days inside it counted, regardless of how many
   medical certificates were written over it. Where two genuinely separate illnesses do
   run into each other the effect is to read them as one, so the fourth day is paid in
   full rather than starting again at nothing — which leans in the worker's favour, and
   is settled by the manual override of item 17 rather than by a mechanism built for it. **Sickness does not
   reach the rest-eve supplement at all**, and there is no rule here about weeks. The
   supplement is paid for every rest-eve of the month whichever days the illness covered
   (item 14), so nothing in this criterion has to define what losing a week would mean.
   **A spell may be left open, and the application never asks for an end date.** On the day
   a worker falls ill nobody knows the day they will return, so it is not asked for: the
   spell runs from its first day and is closed when they come back.

   **There is no gesture for opening one, and there is deliberately none.** A spell is
   entered the way an illness is actually recorded — the days they were absent are marked,
   as they happen or afterwards, in one range or several — and the days that touch are one
   spell however many spans they were entered as, with the weekly rest day and an unworked
   holiday between two of them sitting inside the period rather than breaking it (above).
   So continuity is *inferred* and never declared, and a second gesture meaning "they are
   still ill" would be a second way to say what marking the days already says, with two
   states to keep in step. The open shape stays in storage and in the
   engine — `to` may be null and a month clips such a spell at its own last day — because
   a spell genuinely has no end until they return; no screen asks the user to say so. This
   is why a spell crossing the end of a month needs no gesture of its own — an open spell
   is never *crossed*, it simply has not ended, and it stays one spell with one first day,
   which is what the tiers are counted from. An open spell is counted in a month by
   clipping it at **that month's own last day**, which is a fact about the month and not
   about the present, so a finished month's figure is settled once the month has ended and
   never moves because of when it is looked at; only the current month's live preview
   clips at today. The hazard of an open spell is the opposite one — a worker who returned
   and whose spell nobody closed — so the export asks before it runs (item 18), and the
   opening screen carries an open spell as a warning rather than a blockage, by the test in
   item 27: the figure computes, it may simply be stale. Closing a spell later than the
   return corrects the months it touched and carries their balances forward, which is
   criterion 13 and needs nothing built for it here.
9. A holiday the worker does not work changes nothing: a monthly salary is paid in full
   and no vacation day is drawn. A holiday they work is paid at the rest-day rate.
   **A holiday that falls on their weekly rest day is drawn on the calendar as a holiday and
   is treated as one for nothing else**: the day is their weekly rest day, it is paid as one
   whether they work it or not, and it draws nothing from the yearly entitlement, so
   nothing is spent on it and another date may be chosen in its place. Choosing it is not
   refused,
   because a calendar is not a mistake — the clash is explained where it falls, with the
   link to the rule beside it (item 25).
   The user never marks a day as a holiday on the month's calendar. The year's holidays
   are chosen in advance from the country's candidate list (item 10), so the dates arrive
   on the calendar already drawn, and the only thing the month records about one is
   whether they worked it. That has three answers and not two: *nobody has said yet* is a
   state of its own, and not a quiet no. The state is shown as one colour in three
   weights — a holiday nobody has answered for is dashed, one they did not work is an
   outline, and one they worked are filled — and all three appear in the calendar's legend,
   because a month read back later has to be tellable apart at a glance. An unanswered
   holiday is previewed as one they worked, and paid for, so the figure on the screen is
   never the cheaper of two readings taken on their behalf; and a month is not exported
   while any holiday in it is unanswered (item 18), which is what makes the question an
   answer rather than a notice. Neither reading is a default: the preview leans towards
   paying them because a figure has to say something, and the export refuses to proceed on
   a lean.
10. The worker's holidays for the year are shown in advance as their country of origin's
   full candidate list, with another country's list selectable instead, of which the
   user marks the paid ones. **The country is named wherever it is shown and never
   printed as its two-letter code**: the code is
   how a list is filed and is nothing a family has any reason to read. The name comes
   from the stored list itself, which publishes it, so no second table of country names
   is kept; a country nothing is stored for falls back to its code, because inventing a
   name for it would be a guess.

   **The country of origin is correctable after the worker is added.** It is a term of the
   employment like any other and is changed where
   the rest are changed, offering exactly the countries a holiday list is stored for.
   Correcting it moves the *default* the holiday list is drawn from and nothing else: a
   worker deliberately moved to another country's list or to a faith's stays where they were
   put, and no month carries the country, so nothing already filed is restated.

   **A religion's list may be chosen in place of a
   country's**: the candidate list is either the
   holidays of a country or the holidays of a faith — Jewish, Muslim, Christian or
   Druze — and the two are one choice with two kinds of answer rather than two separate
   settings. A worker's own holidays need not be their country's, and the four faiths are
   published in Israel as lists of their own, so the picker offers both and the user
   picks one. A religion's list is published as one page covering every year it knows
   rather than one page per year, and where such a page prints a date without a year at
   all that date does not move from year to year; where it prints a year, or says which
   year a date holds for, it holds for that year alone. The Christian list is published
   twice over, once for each of two rites, and both are offered with the rite named
   beside the holiday rather than merged into one. The yearly entitlement is nine days for a full year and is
   reduced in proportion for a year only partly worked, and the remainder is displayed
   even when it is not a whole number. The year here is the calendar year, as the
   vacation year is (item 7), and as the holiday lists themselves assume — they are
   published and stored per country and per calendar year. The reduction is measured in
   **months employed in that calendar year**: nine days times those months over twelve,
   with the month employment began counted as a whole month. So a worker employed from
   1.4.2024 has 6.75 days for 2024 and nine from 2025 onward. That is the calculation the
   family's workbook both states and pays, in the days it holds and the amount it pays for
   them. Criterion 1 is agreement with the workbook: a
   day-by-day proration is arithmetically finer and gives 6.76, but it is not the figure
   the family uses. It is also the measure
   item 7 applies to vacation, so the two entitlements are reduced the same way rather
   than by two rules that disagree for no reason. A holiday can be taken as part of a day, paid in
   the same proportion and drawn from the entitlement in the same proportion. A chosen date
   can be moved freely until any month of that year has been confirmed. After that, moving
   it is an amendment to the terms of the employment, agreed between the two sides: it
   records the date it was agreed on and a note, the old and the new date must both fall
   after that date and outside every confirmed month, and it is kept, with the old date,
   the new date and the note, in a list under their holidays on the worker's page, so the
   list as first agreed can always be read back. A day beyond the entitlement is refused,
   and an incomplete selection is visible at a glance.

   **A holiday that falls inside a spell of sickness is a holiday and not a sick day.**
   The day pays the ordinary monthly salary like any holiday they did not work, it is drawn
   from the yearly entitlement, and it draws **nothing** from the sick balance: a day
   cannot be both, and charging it to the sick quota would spend a day of illness on a day
   they were not going to be working anyway. It does not break the spell around it, for the
   same reason the weekly rest day does not — a day they owed no attendance on says nothing
   about whether they were still ill (Part 5).
11. A worker belongs to a household, never to a person. An account is a person who signs
    in; a household is the group of people who look after the same workers, and it holds
    no more than two workers. A signed-in person can leave their account from any screen,
    including a household with no worker in it. Every member of a household sees the same
    workers, the same months and the same balances, and reaches nothing outside the
    households it belongs to. A second person joins by an invitation they accept, which makes them a member
    rather than handing them a copy of a worker. The member who sent an invitation may later remove the person who accepted it, and nobody else may remove a member; what that person recorded stays with the household, and a person left with no household is given an empty one of their own. The invitation is a link the member passes
    on; nothing creates the invited person's account, which they open themselves with the
    invited address, or sign in with if they already have one. Membership rather than a copy
    means there is no owner whose leaving strands a worker, and no second limit to count a
    shared worker against. One person
    may belong to more than one household, which is what lets someone keep their own
    caregiver and help with a parent's without either household's limit of two counting
    the other's workers.
12. When a worker's year has no holiday list yet, the application fetches that country's
    list for that year on its own; if the page cannot be reached or publishes nothing,
    it says so and lets the user enter the dates by hand. Nothing about this is tied to
    2026.
13. A month can be corrected after it was exported, and every later month's balances
    follow the correction rather than keeping the old figures.
14. The weekly **rest-eve supplement** is set per worker and can be changed at any time.
    It falls on the working day immediately before the weekly rest day — Friday for the
    Saturday rest day of the common case, and Saturday or Thursday for the other two — and
    it is called the rest-eve supplement rather than the Friday supplement because Friday
    is only where it lands for most workers and not what it is. **Nothing in law requires
    it.** Kol Zchut's caregiver-terms page describes no supplement for the day or the
    evening before the weekly rest, and says of the nearest thing to it that pocket money
    is owed only where the employment contract agreed it. The supplement is therefore paid
    because the family agreed to pay it, and that is recorded here as an agreed term rather
    than a statutory one so a later reader does not go looking for the law behind it.

    **It is paid for every rest-eve of the month, whether they worked that day or not**,
    and it is not conditional on anything: not on attendance, not on sickness, and not on
    a setting. A family that agreed to pay a weekly supplement pays it, and the profile
    changes the amount or stops it altogether when the agreement changes. Nothing in the
    sick-pay tiers of item 8 reaches it, and reading a rest-eve inside a spell of sickness
    at that spell's half rate is the mistake this sentence exists to stop: the tiers price
    the sickness, and the supplement is an agreed term of the employment rather than a
    statutory one.

    **There is deliberately no "is it pocket money?" setting.** There was one, and it
    branched the behaviour: under it a rest-eve they did not work was paid all the same,
    and it dragged criterion 8 into defining a working week so that a week wholly lost to
    sickness could be excepted. It was never a definition — whether a family calls the
    money pocket money is a remark about the money and not a fact that changes what is
    owed. A family that wants a second standing payment adds one of its own under
    item 20, with its own name and its own note, instead of bending this line into
    something it is not. The line may carry a note, which is where a family that thinks of
    it as pocket money writes that down — as the remark it is.
15. Recurring items — the visa fee, the two employment-permit fees, the agency fee, and
    the recuperation payment — are shown as due in the month they fall, without the user
    tracking the dates. Not all of them fall yearly: the permit is granted for up to four
    years at a time and its two fees fall with it, while the visa and the agency fee fall
    every year. The recuperation entitlement is worked out from the worker's
    seniority and offered as a suggestion the user can change before approving, and the
    month it is paid in is set on the worker's profile when the worker is created.
    Nothing is due until a full working year has been completed, and each payment covers
    the year running from one employment anniversary to the next. Recuperation keeps its
    own clock, and deliberately: it is measured from the employment anniversary while
    vacation is measured by the calendar year (item 7), because the two entitlements are
    governed by different rules and each follows its own. The disagreement is the correct
    behaviour, not an oversight in one of them, and it is written down here so that a
    later reader does not "fix" either one into agreement with the other. The recuperation day
    rate is not derived from the monthly salary — nothing in that salary implies it — so
    it is confirmed by the user the way the minimum wage is and stored with the month it
    was used for, which is also what lets a past month be reproduced at its own rate.
    When the payment for the employment year running at the worker's first month falls
    in a month before the first month, the opening position says whether it was paid: if
    it was not, it is due in the first month; if it was, it is not paid again for that
    employment year.
    The payments screen lists what falls due in the next twelve months, this month included
    and the soonest first, under 'לקראת החודשים הבאים': the visa extension fee in the month
    the work visa expires, then both permit fees — the request fee and the licence fee — in
    the month the employment permit expires (item 28), the agency fee a year after the last
    one recorded, and the recuperation payment in the worker's recuperation month once it is
    owed. The two permit fees are two rows in one month and not one summed row, because each
    was last paid at its own time and for its own amount, and a total neither of them ever
    carried would be a figure the family could not find on their sheet. Each fee shows the amount
    paid for its kind the last time, said to be that, and no amount where none was paid
    before; the recuperation payment shows the days it is owed instead, because its day rate
    is confirmed only in its own month. The list is a reminder and records nothing.
16. Payments that go to third parties rather than to the worker — the medical insurance
    premium, the national-insurance contribution, the agency and placement fees, the
    visa and licence fees — are recorded in their own column and are never added into
    the worker's monthly salary total. Neither are any of them taken *out* of it. The
    law permits an employer to deduct part of some of these from the wage — up to half
    the cost of the medical insurance and no more than ₪154.29 a month, and sums for
    lodging and food — and this application deducts none of them, which is what the
    family's own workbook does: the base line of every month tab is labelled
    "משכורת בסיסית ללא הורדות (לינה ,מזון, שתיה,ביטוח רפואי )". A deduction the user
    did not ask for would quietly reduce the wage, and there is no way for them to
    notice a figure that was never shown.
    The sheet holds one row per kind of payment, and a month recording two of the same
    kind is refused rather than merged: two rows under one name can be neither
    overridden nor explained apart (items 17, 24), and merging them would lose the
    months each covers. Two payments of one kind are entered as one summed payment,
    which is what the workbook itself writes.
    **The kinds are the sheet's own rows, and there are seven of them because the sheet
    keeps the worker's visa and the employer's permit apart.** `template_month_standard.xlsx` cell **B14** is the fee for
    extending the work visa and **B15** is `ויזת עובד זר`, which is the fee for the
    *employer's permit* and not for a visa at all: the family's own note beside that row
    calls it `אגרה בעבור חידוש היתר העסקה` and records it as paid to the Interior Ministry,
    and its rate is the Authority's permit-request fee rather than the agency's visa fee.
    The row's name is kept because the rule below keeps the template's own words, but what
    the money is, is read off the note and not off the name. They are two
    payments and a month may make both. One name covering both would not merely be a
    missing kind: the rule immediately above refuses two payments of one kind, so a month
    that paid both would be refused outright, with a message telling the family to sum two
    figures their own sheet keeps apart. The extension fee is therefore named for what it
    is — the visa **extension** fee, which is the wording item 28 already uses for B14 —
    and the permit's request fee is a seventh kind beside it.
    **`דמי השמה` (B12) is paid once for each worker and not again while that employment
    lasts**, so it is owed until a payment of it is recorded against that worker and never
    afterwards. A household employing two carries one for each of them, because the fee is
    for placing a worker and not for being a household that employs one.
    **Each kind is named on screen in the template's own words and never in a paraphrase.**
    Item 2 requires the exported file to carry the same Hebrew labels a month tab carries,
    and a screen that taught the user a different name would send them looking for it on the
    sheet. `דמי השמה` (B12) and `דמי תאגיד` (B13) are two different fees in this
    industry and neither is `דמי תיווך`; B16 is `אגרה להארכת רשיון העסקה` and not a
    licence "renewal" in general. Where the two disagree the template is the authority and
    the interface is what moves, because the family reads the two side by side.
    **A payment records four things and the user has to know none of them by heart:** which
    kind it is, chosen from the kinds this month has not already recorded; how much left the
    account; the months it covers, where those are not simply the month it was paid in; and
    a note, like every other action. **The covered period is a first month and a last month,
    and it is optional** — most payments cover the month they were made in and say nothing.
    Where a kind has a period the application can work out, it is *offered* and not imposed:
    the national insurance is paid once a quarter and in arrears (item 19), so a payment of
    it is offered the quarter that ended before the month it is being recorded in, and the
    user changes it if the family paid late. The offer stops following the kind the moment
    they touch it, exactly as item 20's placement chips stop following the direction. No
    period is derived for the yearly fees, and deriving one would be wrong rather than
    merely unhelpful: item 15's year runs from one employment anniversary to the next, so a
    fee paid in March covers the year *forward* from March while a quarter covers the months
    *behind* it, and one rule cannot serve both.
    **A kind this month has already recorded is not offered a second time.** The refusal
    above is what would answer the click, and a control that answers a click with a refusal
    is a control that should not have been drawn. The refusal stands underneath it all the
    same, in the engine and where the payment is entered, because what the screen offers is
    never the rule (Part 3).
    **A recorded payment is edited in place, and every one of its four things
    may change.** Correcting it by removing it and recording it again is the
    same two refusals read twice and loses the note in between, so the entry is
    reopened with what it holds already in the fields. Changing the *kind* is
    part of that and is checked like any other: the kind it is changed to must be
    one this month has not otherwise recorded, since the sheet still holds one
    row per kind, and the row it leaves behind takes any override addressed to
    the old kind with it, for the reason the removal rule below gives. An amount
    here is edited and never overridden, because the figure is what left the
    account and there is nothing under it for an override to replace (item 17).
    **Removing a payment takes any override on it away with it**, for the reason items 17
    and 20 already give for a line the user added and for an advance movement: an override
    is addressed by the row's own key, and one left behind is an amount waiting to reattach
    itself to a row that never asked for it.
    Who the premium is paid through — the agency, the insurer and the health fund — is a
    detail of the household and not of a month: it is entered once on the worker's profile,
    printed on the medical-insurance row of the sheet, and values nothing. A month that
    records a premium while the profile names nobody raises a warning rather than exporting
    a sentence that stops in the middle. Every third-party payment records the day it was
    made, and is refused without one: the month a payment is filed under is not the month it
    was paid, still less the months it covers, and the sheet asks for all three. A payment
    that buys a period of cover records when that period ends; for the medical insurance
    this is a year after the day it was paid unless the family says otherwise, and it is the
    date the expiry reminder of item 27 reads.
17. Any amount the application worked out for a month can be overridden by the user from
    that month's actions. An overridden amount is visibly marked as manual and survives
    every later recalculation of that month.
    **The income tax is one of those amounts and is calculated rather than typed.**
    **How it is arrived at is a term of the employment, chosen once on the profile**, and
    there are three choices. *Automatic* works the
    figure out from the month's ברוטו, the bracket table in force during that tax year and
    the worker's credit points, which follow from the gender on their profile — 2.25 for a
    foreign caregiver in home care and half a point more for a woman — and are never asked
    for as a number; credit points reduce tax and never pay a refund, so the figure is
    floored at zero, and at the minimum wage that is the ordinary answer rather than an
    edge case. *Nothing withheld* is a decision the family states once rather than a zero
    typed into every month, because a zero entered twelve times cannot be told apart from
    twelve months nobody looked at. *A flat percentage of the ברוטו* is not how the tax
    works and is offered because it is what an accountant hands a family as one number;
    a reminder that the law requires income tax stands under the control in every state.
    **The choice is snapshotted onto a month when the month is confirmed**, so a family
    that stops withholding in June leaves January through May exactly as they were filed.
    **Any single month still departs from it** by the field on the payments screen, which
    stores an override like every other correction and is how a past month is fixed.
    **That correction may be typed either as a sum or as a share of the ברוטו**, because a
    family told "two and a half percent" by an
    accountant would otherwise have to do the arithmetic against a ברוטו that moves every
    month — which is the arithmetic this application exists to take off them. The unit is
    the field's own and never the worker's setting: a month on the automatic mode may be
    corrected by a share, and a month on a flat rate by a sum. **What is stored is the
    amount either way**, and the conversion is made on the server against the month's own
    ברוטו read there: a percentage that stayed a percentage would re-derive itself the
    next time anything about the month moved, which is the one thing an override must
    never do. The arithmetic is shown before it is saved, so what they agree to is the
    sum. A month with no ברוטו has no share to take and the correction is refused rather
    than stored as a zero nobody typed.
    The tax is also confirmed before an export and stored with the month like the minimum
    wage is, so a past month reproduces rather than recalculates, and a year the
    application holds no table for leaves the line at zero and says so.
    **The percentage a month actually came to is reported beside its figure** on the
    payments screen and nowhere else. The automatic mode reaches a different percentage
    every month, because the brackets are progressive and the credit is a fixed sum, so
    the profile — which has no month in front of it — would be stating a share of a month
    nobody worked.
    **The income tax is withheld from the ברוטו and an advance is not**, and the month
    screen draws that difference rather than describing it: the tax comes off the month's
    total and what is left is the נטו, while an advance — and a line the user placed after
    the total (item 20) — comes off the נטו and changes only what is transferred. The
    three figures and the order they are drawn in are given in Part 5.
    **A level is drawn only when something below it changes the figure.** With nothing
    withheld the נטו is the ברוטו, and with nothing transferred the figure paid is the נטו;
    the same number printed twice under two headings reads as an error and sends the user
    looking for a difference that is not there. So a month with neither closes on one
    figure, a month with an advance shows the נטו above it, and only a month that actually
    withholds something shows all three. The figure actually paid is always drawn, because
    it is the screen's answer. This is a rule about the screen and not about the sheet:
    the export prints the sheet's own rows whatever they come to.
    **When two levels collapse, the surviving name is the one that describes what
    actually happened**, which is what keeps the rule from needing a table of cases. The
    two lower names are not interchangeable: נטו is the ברוטו less what was withheld, and
    סך הכל תשלום לעובד/ת is the name of a *difference* — what is left after the advances
    and after a line placed below the total. **A month that transferred nothing has no
    such difference, so its bottom figure is called נטו**, and the second name is not
    borrowed to describe a step that did not happen. So a month with no tax shows נטו and
    not ברוטו; a month that withholds a tax but transfers nothing shows ברוטו, the tax,
    and then נטו; and only a month that actually transfers something carries סך הכל תשלום
    לעובד/ת, where the two figures genuinely are two.
    **Hiding the zero row moves the tax's explanation and does not delete it.** The rule a
    user needs before typing a figure — the 2.25 credit points below, with its link — is
    attached to the place the figure is *entered*, which this criterion already says is the
    month's actions, and not to a row printed at zero in the preview. A preview that draws
    no row for a tax nobody owes must therefore not be the only place that rule appears, or
    the collapse takes item 26's link with it.
    **Beside the control the rule stands in words, and not behind the "?".** Everywhere
    else an explanation is reached through the button beside a figure (item 24), and this
    one is not: it is what the user has to know *before* they type, and someone who does
    not know it deducts too much. A rule that is merely reachable is reachable by the user
    who already suspects there is something to find, which is the user who did not need it.
    **The figure is typed as what is withheld, and the application gives it its sign** —
    the same rule item 20 states for a line the user adds, for the same reason: a sign the
    user types can disagree with the label beside it, and a tax entered negative would pay
    them instead. A figure of zero is not an entry but the absence of one, and it is what
    every month holds until the user says otherwise.
    A female caregiver therefore has 2.75 points and a male one 2.25; a foreign
    worker in another sector has one, and an asylum seeker holding a 2א5 permit
    none, neither of whom this application employs. The line's explanation still says
    the rule and still links it (items 25, 26), because a figure the application
    worked out is one it has to be able to justify.
    **What may be overridden is what the application worked out, and what the
    month itself recorded is edited instead.** The two are different gestures and
    naming them apart is what keeps either usable. An override replaces a figure
    the application derived — the salary, the rest-eve supplement, the rest-day
    and holiday pay, the sickness deduction — and leaves the fact behind it
    standing, which is why the row still says what it would otherwise have been.
    A line the user added, an advance movement and a payment to a third party
    carry no derived figure at all: the amount **is** what they typed, so an
    override on one would be a second amount standing in front of the first with
    nothing on screen to say which is which, and the row would be marked manual
    against a figure that was manual already. Those are corrected by **editing
    the entry** — its amount, and everything else it records — which is the
    surface items 16 and 20 each defer to this one.
    **A standing line is on the overridable side, and it is the case that shows
    why the division is not "typed or derived".** Its amount was typed, but it
    was typed on the profile: item 20 says it appears in every month afterwards
    at the same amount, so a month in which the family paid something else has no
    other way to say so — editing it would restate every month, which is the one
    thing a term of the employment must not do. The test is not who typed the
    figure but **where**: an amount this month recorded is edited in this month,
    and an amount that reached this month from somewhere else is overridden in it.
    **The income-tax line is not offered twice.** It is editable in the same way
    — that is this criterion's own first sentence — and the control that edits it
    is the one described above, where its rule stands. Offering it again among
    the overrides would be two controls writing one figure, and a user who set it
    in one place and saw the other still reading zero would have no way to tell
    which the month held.
    **An override is a magnitude and the application gives it its sign**, taken
    from the figure it replaces, which is the rule this criterion already states
    for the income tax and item 20 states for a line the user adds. The sickness
    deduction is the row that proves it is needed: it is a negative amount, and
    an override typed over it without a sign of its own would turn a deduction
    into a payment while looking like an ordinary correction.
    **Zero is an ordinary override**, and here it differs from a line the user
    adds (item 20), which refuses zero because a line that moves no money is not
    a line. A derived figure of zero is a real answer — a month in which the
    family did not pay the rest-eve supplement — and it is the only way to say so
    without pretending the row is absent.
    **Clearing an override is its own gesture and never the typing back of the
    calculated figure.** The two produce the same number and mean opposite
    things: one says "the application is right after all" and leaves the row
    derived, the other stores that number by hand and leaves the row marked
    manual for ever, so a later correction to the wage would move every figure on
    the sheet except that one.
    **An override outlives the row it addresses, which is what "survives every
    later recalculation" means — and it is therefore never stored out of
    sight.** A month whose rest-day work is all unmarked stops drawing a
    rest-day row, and the amount typed over it is still held and comes back with
    the row. So the control lists any override whose row the month no longer
    draws, together with the rows it does, and offers it to be cleared: an
    amount that is stored, will reappear, and cannot be seen is the one failure
    in this criterion that looks like nothing went wrong.
    **Such an override is named by the row's own name as it stood when the
    figure was typed**, kept with the amount rather than looked up. There is no
    row left to read a name off — that is what makes it an orphan — and the
    names of several of these rows are derived from the worker's rest day
    (item 5), so a name worked out afresh would rename an override they set
    years ago the day their rest day changed. The name that is true of the moment
    they chose the figure is the one that lets them recognise it. An override
    stored before the name was kept has none, and is known by its amount and by
    the reason they gave it.
    **The control lives in the additional-payments group** — item 5 puts it
    there with the advances, the income tax and the user's own lines, and item 5
    puts that group on the payments screen. So that screen sees the month's
    derived figures, which is what an override addresses; it is the one thing on
    it that is not simply an amount somebody typed.
18. Exporting begins with a short set of confirmation questions covering everything that
    changes the month — whether an advance was given, whether an instalment is being
    repaid, whether a rest day was free, which holidays were worked, whether there were
    vacation days, whether there were sick days, and whether anything was paid to
    somebody other than the worker — so nothing is left out by silence.
    **Each question shows the month's own dates and amounts, not only a count**: the
    days the calendar holds for it, and the sums the payments screen holds. It is what
    makes the set a confirmation of the month rather than of
    its totals — a count is a figure a family agrees with while the days sit on the wrong
    dates, and it is the dates they actually remember. The screen is therefore also the
    summary of the month it is about, which is the second thing it is for: what was
    forgotten is visible as an absence.
    Where the month holds a spell of sickness still open (item 8), the question is the
    specific one: have they returned, and on what day. A month is not exported over an unanswered open spell, because the one
    thing an open spell can get wrong is counting days for a worker who was already back.
    A month is likewise not exported while any holiday in it is unanswered (item 9): those
    dates arrive on the calendar from the year's chosen list rather than from anything the
    family did in that month, so an unanswered holiday is the one thing on the month
    nobody has necessarily looked at.
    **A month can also be confirmed without being exported, and several at once.** A
    family adopting the application for a worker already employed has months behind them
    that are filed and settled, and walking the questions above for a sheet they already
    hold asks them to agree a dozen times to something nobody disputes. So the worker's
    own list of months offers a tick to each month not yet confirmed, and one gesture
    confirms every month ticked. **It claims less than an export does.** It confirms the
    figures the month is valued at and nothing more, which is exactly what Part 5's
    *confirmed* is — the moment the base salary is copied onto the month and its figures
    stop moving with the profile — while the questions above are a confirmation of what
    happened inside the month and are answered only by somebody walking it. **So no figure
    is typed here**: each ticked month is confirmed at the figures the dated rates table
    already holds for it, the minimum wage in force during that month and the recuperation
    day rate where the month owes recuperation, shown with the months each covers, so a
    run crossing a rate change is valued correctly month by month. A month needing a
    figure the table does not hold is not confirmed this way and is left to the export
    screen, which is where a figure is entered by hand. **It refuses what an export
    refuses, and for the same reason**: a month carrying an unanswered holiday or a spell
    of sickness still open is a month whose total the application knows is wrong, and a
    wrong balance is the thing confirming in bulk exists to avoid. A month that has not
    ended is likewise not confirmed this way. A month confirmed this way is *confirmed*
    and not *exported*: no file was produced from it, so it stays among the months
    awaiting one until a sheet is made or the reminder is marked as handled.
19. The national-insurance contribution is 3.6% of the month's full cost, which is the
    wage the contribution is taken on. **A household may instead have it follow what the
    month actually paid the worker** — the same cost, plus an advance handed over during
    it, less an instalment repaid out of it — because the rule speaks of the wage while a
    family files on what they handed over. That is one setting for the whole household and
    not a term of one employment; it is off unless the household turns it on, and because
    no month stores the figure it moves every month at once, exported or not. Income tax
    is taken off neither base, because a deduction to the state does not reduce the wage
    the contribution is taken on. Kol Zchut settles what that cost is, so it is no longer
    inferred from the workbook: the base is the gross wage including sick pay, vacation
    pay, holiday pay, recuperation, travel reimbursement and the premium for work in the
    weekly rest. In this application that is columns E, F and G together and nothing else.
    Three of those six are already inside the monthly salary rather than beside it — the
    base is computed from the standard count and never shrinks, so a day of vacation, of
    sickness or of holiday not worked is paid within it (items 5, 7, 8) — which is why the
    sheet carries no vacation *payment* line and still bases the contribution correctly.
    Its vacation row reports a count and no money (item 7), so it reaches neither column E
    nor this base; a figure written there would enlarge the contribution by a day the
    salary has already paid for. What is missing from the base is what the worker was not
    paid: the third-party column, which is money to somebody else (item 16), and — unless
    the household has said otherwise — the advances, which are the same money moved in
    time. The screen says which of the two bases produced the figure beside it, so a
    household that changed it is never left reading a figure whose rule it cannot see. It
    is shown as an estimate to be confirmed rather than as a fact, because the sum
    actually billed has differed from it. Every month carries its own estimate, and the
    money actually paid appears only in the month it was paid, together with the months it
    covers. These are two different figures in two different columns and not one figure
    written twice: the first is what the month accrued, the second is what left the
    account. The family's workbook keeps them in two cells and the export follows it: the
    national-insurance row carries the monthly estimate in the unit-price column in every
    month, and the amount actually paid in the third-party column only in the month a
    quarter was settled, with the months it covers named beside it. So the estimate is a
    reported figure and never a payment line — nothing in the sheet sums column D — and
    only what left the account is added into the third-party total. It is paid once a
    quarter and in arrears: the reminder appears on the opening screen in the month after
    the last covered month has ended, and stays there until the user ticks the payment as
    made. The export carries the amount that was due, that tick, and the months the
    payment covers. The licence renewal that falls once every four years is recorded the
    same way, and the application warns before either runs out.
20. The user can add lines of their own to a month, with a reason of their own, and each
    appears as its own line in the export — which is how a shortfall from an earlier
    month is settled later. A line the user adds has **three independent choices** and
    every combination of them is meant:

    - **Which way it moves.** An *addition* is money that reaches the worker; a
      *deduction* is money withheld from what is transferred to them. The sign follows
      from what the line is, so it can never disagree with the label beside it, and the
      user picks the kind rather than typing a minus.
    - **How long it lasts.** A *one-off* line belongs to one month. A *standing* line is
      set once on the profile and appears in every month afterwards, at the same amount,
      until the user changes it or stops it. A standing line is a term of the employment
      and is snapshotted onto the month like every other term (Part 3), so stopping it in
      June leaves the earlier months exactly as they were.
      **The screen where a one-off line is made says that the standing kind exists and
      where it is set**, and links there. The two are made in two places for
      a reason this criterion already gives — one belongs to a month and the other to the
      employment — but the user who wants a monthly deduction goes to the month, finds
      only the one-off kind, and concludes the application cannot do it. It could, and
      did. A capability nobody can find is not a capability the user has.

      A standing line carries a lifetime: a first month, and optionally a last
      month. A month outside that range does not carry the line. A line with no
      lifetime recorded applies to every month. A line is removed outright when the user
      asks for it, which is what a line added by mistake needs, and a month
      already confirmed keeps the line in the snapshot it was confirmed with. A
      line that is meant to end rather than to disappear is ended by setting its
      last month; it stays listed under its own quieter heading and is started
      again by clearing that month. Extending a line's range
      restores it to every month inside the new range that has not been
      confirmed, and a confirmed month keeps the snapshot it was confirmed with.
      A line whose last month is the month after the current one is raised as a
      warning, beside the documents that are about to expire.
    - **Where it sits: before the month's total, or after it.** This is the user's own
      choice on every line, and it is not implied by the direction. A line placed
      *before* is part of what the month came to — it enters the month's total and with it
      the national-insurance estimate, which is 3.6% of the month's full cost (item 19). A
      line placed *after* changes only what is transferred at the end, and reaches neither.
      **The two are different money and the difference is real**, which is why the
      application asks rather than deciding: a standing payment the family agreed as part
      of the wage belongs inside the month's cost, while a sum handed over on the side does
      not, and no rule the application could apply would tell them apart.

    **Where each lands on the sheet.** A line placed *before* the month's total needs a
    column, and which one follows from how long it lasts: a standing line sits in column E
    beside the salary and the rest-eve supplement, because that is where what they earn
    every month lives, and a one-off line sits in column G, which is what that column is
    for. A line placed *after* goes to the block below the columns, beside the income tax
    and the advance instalment — that block is where everything on the way from the
    month's total to the figure actually transferred already lives, and it already grows
    with however many rows the month has.

    **On the month screen that block has two halves and the line sits in the lower one**,
    with the advances and not with the income tax. A line placed after the total changes
    only what is transferred and reaches neither the month's cost nor item 19's estimate,
    which is an advance's sentence and not a withholding's, so it comes off the נטו and
    never moves it (Part 5, item 17). The sheet
    is unaffected: it has one block below the columns and the line is in it.

    **The application defaults the placement and lets the user move it.** An addition
    defaults to *before* and a deduction to *after*, which is where each usually belongs
    and which is what the user would have chosen without being asked; the choice is
    offered beside the line and never demanded of someone who does not want it. The
    default is not a rule, and the two combinations it does not produce are ordinary: an
    addition after the total is a payment that is not part of the month's cost, and a
    deduction before it is one the wage itself is meant to be net of.

    **The month's preview summarises them and the payments screen itemises them, and so
    does the export.** The two answer different questions and sit on different screens
    (item 5). The preview answers "what did this month come to", which nine rows answer
    worse than one. The payments screen is where the lines are *made*, and a control
    surface that hides what it has already recorded cannot be used — a user who cannot see
    the line they just added adds it a second time. So it lists that month's own lines, each
    with its reason, its direction and the side of the total it sits on, and each can be
    removed from there. **Removing a line takes any
    manual override on it away with it** (item 17): an override is addressed by the line's
    own key, and a key with nothing behind it is an amount waiting to reattach itself to a
    line that never asked for it.
    **A line is edited in place and not removed and re-added**, and all four of
    the things it records may change — the words, the amount, the direction and
    the placement. Removing and adding again would lose the note and mint a new
    id, and the id is what the line's own key is built from (item 17), so a
    reader looking for the line they corrected would find one that had never
    existed before. Its amount is edited and never overridden, for the reason
    item 17 gives: what is written on a one-off line is the figure itself, and
    nothing under it was derived.
    However many lines a month carries, the preview shows one row for the ones
    placed before the total and one for the ones placed after it, each holding the sum of
    its own and carrying a single heading that covers both directions — a group's sum may
    therefore come out either way, and the heading says "added and withheld" rather than
    naming one of them. The full list, line by line with the reason on each, is on the
    payments screen and in the exported file. The two rows are not a saving of space but a
    division of labour: the preview answers "what did this month come to", and a
    month with nine added lines answers it worse by printing nine of them, while the
    document that must account for each one is the sheet. That the export itemises is
    therefore not a preference here but the requirement of item 2 — the payslip shows every
    payment as its type, its number of units and its amount — and a summarised row in the
    file would breach it.

    **This is what a family uses instead of bending another line into a shape it is not**,
    and the direction follows from the agreement rather than from what the money is
    called. Money handed over during the month that the salary already contains is a
    deduction — the gross holds it and the transfer at month end is what shrinks — while a
    payment the family agreed *on top of* the salary is an addition. Reading the first as
    the second pays it twice, once inside the salary and once beside it.

    Every one of these carries a free-text note, because the reason is the part the
    application cannot derive and the part a later reader needs.

    Advances are numbered and tracked one by one, and stay their own mechanism rather than
    becoming standing deductions: a month may both grant one advance and repay another,
    each on its own line, the amount repaid is entered for the month, and what is still
    owed is carried from the opening position (item 6). A repayment that varies month by
    month is exactly what a standing line cannot express.

    **A grant may be split across several months as it is entered**, evenly or in amounts
    the user sets per month, because the repayment is the part the family agreed at the
    moment they handed the money over and the application should not make them remember
    it. **The split writes ordinary repayments and stores no schedule**: what it produces
    is N movements the user could have typed one at a time, so each is thereafter
    editable, removable and overridable like any other, and editing one rebalances none of
    the rest. The instalments sum to the principal exactly, the last absorbing any
    remainder, since money is integer agorot and a split that lost one would leave a debt
    nothing could close. **A confirmed month anywhere in the span refuses the whole split**
    and names the month that blocked it, for the reason a holiday move is refused the same
    way: a filed month is never rewritten by an action taken elsewhere.

    **An advance carries the date it was given**, which the family's own workbook already
    records by naming one "מקדמה מס' 7.26". It must fall inside the month the grant is
    recorded in; an advance carried in from the opening position has none. It reaches the
    sheet through `הערות` beside the reason and never as a column of its own, so the
    month tab's structure is untouched.

    **The number is the application's and is never typed.** It is minted in order — one
    past the highest the worker already carries, the opening position's included — so the
    user chooses which advance they are repaying from the advances they have, and never has to
    know or remember a number (Part 1: the option that requires the user to know less). It
    is the workbook's own number and it is what the closing block's rows are addressed by,
    so it belongs to the worker for the life of the employment and is never reused.

    **What may still be repaid is a fact about the whole employment and not about a
    month.** It is the advance's principal less every repayment recorded against it in any
    month, which is why it cannot be read off the month being edited: a repayment entered
    in June is still a repayment of an advance granted in February. From it follow three
    refusals, and each says which. **A month's own sheet reports a different figure** —
    what was still owed at the end of that month, replayed up to it like the balances
    beside it (item 13) — so a repayment recorded later never changes what a filed sheet
    already said:

    - **A repayment may not exceed what is still owed.** Over-repaying is not an advance
      at all — money withheld beyond the debt is a deduction, which item 20's own lines
      already express — and an advance that has been repaid twice over leaves a negative
      balance no screen has a way to name.
    - **A repayment may not name an advance that had not been given yet.** The month it
      was granted in is the first month it can be repaid in; an advance carried in from the
      opening position was given before the application existed and may be repaid in any
      month.
    - **One movement of a kind per advance per month.** Two repayments of one advance in a
      single month are entered as one summed repayment, which is what item 16 already says
      for two payments of one kind to a third party, and for the same reason: the two rows
      would share a key, so neither could be overridden or explained apart from the other
      (items 17, 24).

    **The first two are refused where the figure is entered and not inside the month's
    calculation**, which is the one place this differs from item 16's pair. What is owed
    can only be counted by walking the worker's months, and a month refused by the engine
    stops the replay that produces every later month's balances (item 13) — so an
    over-repayment that reached storage would close the screen it would have to be
    corrected on. The third is refused in both places, because it is a fact about one month
    and the engine can see it.

    **Removing a movement takes any override on it away with it**, for the reason already
    given above for a line the user added: an override is addressed by the row's own key
    (item 17), and one left behind is an amount waiting to reattach itself to a row that
    never asked for it.

    **Removing an advance or a repayment is confirmed before it happens**, with a question
    that names which of the two is going and what goes with it; a removal the application
    would refuse is refused rather than asked about.

    **Hospital overtime is an amount the user types, never a figure the application works
    out.** A live-in caregiver is not entitled by law to pay for overtime, so no rule prices
    the hours they spent with the patient in hospital; what the family pays for them is its
    own choice. The payments screen records it for one month as a single amount with an
    optional note, and it appears in the preview and on the sheet's own row for it,
    `שעות עבודה נוספות במהלך אישפוז`, in the one-off column, where it reaches the worker and
    enters the month's total. Its explanation says that the law requires no such payment
    and links to the rule (item 26). It is not overridable, because there is no calculated
    figure under it to replace: it is corrected by editing the amount.

    **A movement that was recorded while this one was being entered is refused rather than
    merged.** The application says so and asks for the entry again; it never renumbers, and
    it never adds a second grant to a number already given out, because an advance's number
    is what the sheet addresses it by and what the family calls it.
21. A future month can be filled in ahead of time through the calendar. The current month
    can be exported before its last day, with a warning that it has not ended and that the
    days still ahead of it are counted as ordinary working days; a later event in those
    days is recorded as a correction and the month is exported again. A month after the
    current one cannot be exported, because it is not valued until it begins.

    **Vacation marked in a month after the current one is counted and shown apart from the
    balance**, under its own name on the opening screen, because a month that is not valued
    cannot have taken anything from a balance — and a day recorded with nothing on screen to
    acknowledge it is indistinguishable from a day that was not saved. It is counted by the rule
    a valued month counts by, so the two figures can never disagree; it is derived and never
    stored; and it reaches no export, since a month that is not valued has nothing to file.
22. Reading the identifying columns straight out of the database shows unreadable values;
    the real numbers appear only on the worker's own screen and in the export. The
    columns are the passport number, the bank account number, the employment permit
    number and the work visa number — **four in all**. The passport is not counted twice:
    it is one of the three documents of criterion 28
    *and* the number written into the sheet's identity line, and a passport carries one
    number for both. The expiry dates beside those document numbers are deliberately
    **not** among them, for the reason criterion 28 gives.
23. The balances can be exported on their own as a yearly table — a row per month with
    the accrual, what was used, and the closing balance, kept separate for vacation and
    for sick days — so whoever turns the sheet into a payslip can check the figures. It
    is a separate file, produced on request, and leaves the monthly export untouched.
24. Any figure the application worked out can be opened to show how it was reached, in
    words rather than as a formula, so a user who wants to follow the reasoning can,
    while a user who does not never has to read arithmetic to use the application. These
    explanations, with the reference links beside them, stay beside the figure they
    explain and are never restated in a manual. A single help screen sits alongside
    them, and it holds no explanation of its own: it points at the explanation, the
    reference link, or the screen that settles the question, so a given answer is
    written in exactly one place and a page that moves is fixed there.
    **That screen is `עוזר דיגיטלי`, and it both navigates and answers.** For a question
    the user types in their own words it names the screen that settles it and says where
    to press once there, which is the whole answer where the question is where to go;
    where the question asks what the family owes or when it falls due, it answers that —
    from the figures the replay has already produced and the explanations and reference
    links the lines already carry.
    **Where the question is how something is done, the answer is the presses in order.** A
    gesture that takes more than one press is answered as the steps it takes, each naming
    its control in that control's own words rather than in a second wording of them, so a
    control that is renamed cannot leave a stale instruction behind; a gesture of one press
    is still answered in one line. The steps name no worker, no figure and no month, as the
    rest of the list does not.
    It writes no explanation of its own, so an answer still
    lives in exactly one place, and an answer listing what must be paid says which list it
    is giving, pension and severance being out of scope with their row deliberately empty.
    **An answer about what is owed lists what is left to pay, not what exists:** a payment
    already recorded whose next date has not come is not on it, and a household with
    nothing outstanding is told so rather than shown a list. A kind the application holds
    no date for is named at the foot of the answer rather than left out, because an
    omission in a list of what is owed reads as an exemption.
    **It asks back only for what the application does not hold:** a question this
    household's own months, workers or stored terms answer is answered from them and never
    put to the user.
    **It answers for the account, and it answers without one.** An answer about what falls
    due names the worker it belongs to and draws the figure it was asked for; where the
    account holds two it answers for both, unless the user named one of them, and where
    that is unclear it answers for both rather than choosing. The closed list, the opening
    line and the screen list carry no worker and no figure, so an account with no worker in
    it yet, or one whose months are refused, still reaches every screen the application
    has — and a question whose figure the replay cannot produce says so and names the month
    that stopped it rather than drawing a figure it does not have.
    **What the user types is matched by hand and never by a model** — over the screen
    list, the reference links of criterion 26, the cached page sections of Part 3, and the
    names of the household's own workers — so it answers in full in an installation that
    has never fetched anything. A closed list of the questions families ask sits above the
    box and narrows as they type; a
    question that reaches nothing still leaves them the list of screens, because a help
    screen that says only "not found" has returned them to where they started.
    **It can also propose a marking, and it performs none.** Where what the
    user types is not a question but an instruction to mark days — a kind a
    calendar day can carry, over a range of dates — the screen works out which
    of those days would take the mark and which would not and why, by the same
    entitlement rule the calendar itself applies, and shows that as a proposal
    for the user to accept. Nothing is written until they accept it: a sentence
    that was misread changes nothing, and what the acceptance then does is what
    the calendar's own gesture does and nothing more. Where the account holds
    two workers and the sentence names neither, it asks which, because a
    marking is a fact about one calendar and cannot be made for both.
    **The exchange lasts the session and is stored nowhere:** it is a way of reaching an
    answer, not a record of one. **It opens by saying what it is for** — where to press,
    and what this household owes and when — rather than by saying how to operate it. The
    one topic with no screen of its own, whether the medical insurance may be deducted, is
    answered beside the insurer field rather than here, for the same reason.
25. A refusal carries the same link as the action it refused. A user who has been
    stopped is exactly the user who wants to know why, and a refusal is the moment the
    application can least afford to be taken on its word: it has just told them they may
    not do something. The reference therefore belongs to the refusal itself rather than
    to a screen that assembles one beside it, for item 24's reason — a thing is
    explained where it happens — and every refusal the engine can produce resolves to
    one of the pages of item 26: a holiday refused points at the holiday rule, a free
    rest day refused at the weekly rest, sick days beyond the balance at the sick-pay
    rule. A refusal with no link is a refusal the user can only argue with.
    **This is a rule about refusals that rest on a legal rule, which is what gives them a
    page to point at.** A refusal about the *form* of an entry carries none, because there
    is none: an empty field, an amount that is not a number, a choice outside the two the
    application offers. Nothing in law says a line must be given a name before it can be
    added — the application says it, because it cannot show the user a line with nothing
    written on it. Such a refusal owes them the reason and not a reference, and inventing a
    link for it would send them to a page that does not mention what stopped them, which is
    worse than the sentence alone. The test is item 26's own: a refusal carries a link
    exactly where the action it refused would have carried one.
    **A refused month is shown to the user, and is shown where they can act on it.** The
    engine declines to value a month it cannot value correctly rather than valuing it
    wrongly in silence, and a refusal nobody draws is the same as no refusal at all:
    every screen that replays their months says which month was refused, one sentence per
    refusal with the dates it names and the rule behind it. One refused month stops the
    replay of every month after it, so the sentence names the month at fault and not the
    month the screen was asked for. Where the screen draws their calendar it keeps drawing
    it, because the mark to correct is on it.
    **A refusal belongs to the worker whose month it is.** Each worker is replayed on their
    own, so a refusal in one worker's months takes their figures off the screen and leaves
    the other worker's standing — an account holds two, and a refusal in one employment
    says nothing about the other. **And a refused month has no file.** The two addresses
    that hand back a workbook cannot draw a card, so they send them to the screen that
    does, where the mark to correct is; a download is not a second place to word a
    refusal.
26. Every action that rests on a legal rule carries a link to the page that states it —
    the minimum wage, the rest-day and holiday premium, annual leave, sick pay,
    recuperation, national insurance — so a user who wants to check a figure can read
    the rule rather than take the application's word for it.
27. The opening screen leads with the things that need the user to do something — a
    quarterly national-insurance payment due, one of the three documents of item 28 or
    the medical insurance about to expire, an advance still being repaid, holidays not yet all chosen, recuperation due
    this month, a year passing with no vacation taken, a finished month not yet
    exported, a minimum wage that changed since the last export, and a worker crossing
    into a new year of seniority. Beside that list it may also carry the current month's
    calendar, the month's totals, and the vacation and sick balances, so the month can be
    marked and read where the application opens rather than one screen further in. What
    needs doing comes first, and nothing else joins them: a running figure earns its
    place on this screen only by being one the user came to see.
    Two lists, not one, and the split is by urgency rather than by kind. The **bell**
    carries what is *about to* lapse and still has time in it — a document nearing its
    expiry, a recuperation month approaching, a seniority year about to turn. The list on
    the opening screen itself carries what has **already** lapsed or what the application
    needs from the user before it can calculate a full salary at all — an expired
    document, holidays not yet chosen, a minimum wage awaiting confirmation, a month whose
    facts are incomplete — a month whose calendar month has ended and that is still a
    draft, because the confirmation questions of item 18 were never answered for it. It is
    listed as a blockage and never also as a month not yet exported, whether or not a file
    was already produced from it. The test that decides which list an item belongs to is whether
    the salary can be produced correctly today without it: if it can, the item is a
    warning and belongs in the bell; if it cannot, it is a blockage and belongs on the
    screen. Where that test leaves an item open, its list is fixed here: a national-insurance
    quarter due (item 19) and recuperation due this month go on the opening screen; an
    advance still being repaid, a finished month not yet exported and a year that passed
    with fewer than seven vacation days go to the bell. An advance goes to the bell because
    the salary can be produced without it and the confirmation questions of item 18 already
    ask about it before every export. The opening screen shows the first four
    blockages; when there are more it says how many more and links to the page that lists
    them all. On one column it shows the first blockage alone and counts the rest among the
    more, because four cards and the month below them do not both fit on a phone.
    Entries of one kind that concern the same worker and differ only in the month
    they are about are drawn as **one entry naming those months**, with one action on it, on
    the opening screen and on the page alike; it counts as one, so the number the bell and the
    opening screen give is the number of entries drawn and never the number of months behind
    them. An entry standing for more than four months names the earliest and the latest
    instead of every one; the count the entry already gives is what says how many fall
    between them. The bell warns sixty days before the employment
    permit, the work visa or the medical insurance expires, and in the month before a
    recuperation month or an employment anniversary; the passport's threshold is item 28's.
    Neither list is a notification that leaves the application: nothing is sent by mail or
    by push in this version.
    Both lists are read in full on a page of their own: one list, the
    blockages above the warnings, each entry naming its worker and carrying item 26's link
    where it rests on a legal rule.
    **An entry's action lands on the control that settles it and not merely on the screen that
    holds it**: it carries the worker it is about and what the entry names, so the user arrives
    with that worker shown, the group unfolded and what the application already knows filled in
    — a national-insurance quarter arrives at the third-party payment with its kind chosen and
    its covered months set to the quarter the entry named, leaving the amount and the date it
    was paid to type. What is carried is an offer like any other (item 16) and all of it may be
    changed; where the address names a worker the household does not hold, or months that are
    not a period, the screen opens as it would have without it. **Where the month has already
    recorded a payment of that kind, the entry reaches the payment itself**: the panel opens on
    that row with its covered period widened to take in the quarter the entry named, so a
    family several quarters behind clears them one press at a time against the single row the
    sheet holds (item 16). Where the quarter does not adjoin what that row already covers, the
    screen says the payment belongs to the month it was paid in rather than widening a period
    across months another payment covers.
    **The bell opens a small panel**, whatever it counts: the
    panel lists the first four warnings in the page's order, each with its title and note and
    linking where its entry on the page does; when there are more it says how many more, and
    below them come a link to the page and the link that opens the reminder switches. With no warning it says
    so and keeps both links. It offers no 'not now'; putting a warning off is done on the
    page. **A warning can be put off** — 'not now' hides it for
    seven days, or until a date or figure it carries changes, whichever comes first. A
    blockage cannot be put off, because the salary cannot be produced correctly while it
    stands.
    **One blockage may be marked as handled, and that is not the same as putting it off**: a
    national-insurance quarter older than the one that ended last offers 'mark as handled',
    which closes it for good and records no payment. A family that took the worker on years
    before they took the application on cannot produce a figure for quarters they paid at the
    time, and the only other thing the screen offers them is to type an amount that was never
    paid — a made-up figure on the sheet is worse than a quarter the application stops asking
    about. The quarter that ended last is not offered it, because that is the one whose receipt
    the family still has. Nothing is recorded, so the quarter appears among neither what was
    paid nor what was handled below, and item 19's estimate for each of its months stands as it
    did. A finished month not yet exported offers 'mark as handled' in place of 'not now':
    it removes that month's warning for good, for a family that produced the sheet some other
    way, and records no export — so the month does not appear among what was already handled,
    and the minimum wage is still measured against the last month actually exported.
    **Warnings can be switched off by kind** from the alerts page or the bell's panel, in a pop-up that lists the
    kinds, one checkbox each for a document
    running out, a recuperation month approaching, a finished month not yet exported, a
    seniority year about to turn, an advance still being repaid and a year that passed with fewer than seven vacation days, kept for the household and on by default. Below the checkboxes the pop-up
    names the blockages, which are always shown and have no switch, so a user looking there
    for one learns why it is missing. A switched-off
    kind is neither listed nor counted by the bell. Blockages have no switch, for the reason
    they cannot be put off.
    Below the lists the same page shows **what was already handled** in the last ninety
    days, newest first, each with its date: a month exported, a payment to a third party
    recorded (item 16), and a recuperation month confirmed. It is read off the facts that
    record those events and never stored of its own, for the reason balances are not
    (item 13).
28. A worker's employment rests on **three separate documents with three separate
    expiry dates**, and the application holds each with its own number and its own date.
    They are not one thing under different names, and the law makes both of the first two
    conditions at once: employing a foreign worker without an **employment permit**
    (היתר העסקה), which belongs to the *employer* — the person being cared for — and is
    renewed by the employer's own online application to the Population and Immigration
    Authority, is forbidden; and so is employing one without a **work visa** (אשרת עבודה,
    B/1), which belongs to the *worker* and is issued and renewed through the private
    agency against a fee. The third is the **passport**, which the employer is obliged to
    check stays valid, and for which the threshold is not expiry but **eighteen months
    remaining** — so the application warns when fewer than eighteen months are left on it,
    not when it lapses. Each renewal fee is recorded as an ordinary payment to a third
    party (item 16), and there are three of them and not two: the family's workbook has
    carried them as separate lines all along — `template_month` cell **B14** is the visa
    extension fee, belonging to the worker's visa, while cells **B15** and **B16** both
    belong to the employer's permit, the first its request fee and the second its licence
    fee. The sheet always knew the distinction; it simply
    never wrote it down. Because the permit belongs to the employer and the visa to the
    worker, a household with two workers holds one permit position and two visas. Of
    the three **numbers**, the permit's and the visa's are encrypted at rest beside the
    passport and bank account numbers of item 22, and the passport's *is* that item's
    passport number rather than a fourth one — so the encrypted columns are four and not
    five. The three **expiry dates are not** encrypted. A date identifies nobody, and the
    warnings of item 27 have to find what is coming due — an encrypted date cannot be
    queried or indexed, so the bell would have to decrypt every worker's three dates on
    every load to discover it has nothing to say.

29. The user can download a salary summary for one worker and one year — that year's
    months with their totals — so a family keeps a copy of what the application holds
    without depending on it staying available. **It ends with the year's own totals**, one
    last row summing each money column of the months above it, because what a year came to
    is the question the file is opened to answer and adding the months up by hand is the
    work the application exists to remove. It totals the months the file lists and no
    others, so a year still running totals the months it holds rather than standing empty
    until December. It is downloaded a year at a time and never
    every year at once, so the file stays one a person can read. It carries no passport
    number and no bank account number: those are shown on the screen that needs them and
    are not written into a file that leaves the application (item 22).
30. **Nothing the application shows a user is in English, including its failures.** A
    family employing a caregiver reads Hebrew, and a screen that gives up in another
    language is a screen with no way out of it: the moment the user most needs to be told
    what to do is the moment they are told nothing they can read. Nothing said to the user
    is said in one gender either (item 31). Four things can fail, and each says so in
    Hebrew, in the place the user is looking.
    **An action that could not answer says so at the control that was pressed**, in one
    sentence, and the rest of the screen keeps working. This is a *fault* and not a
    refusal: a refusal names a reason the user can act on and is worded per rule
    (item 25), while a fault is the action never answering at all — the network, the
    database, a failure on the server — so it has nothing to name and one sentence covers
    every one of them. Because trying again is what actually helps, the sentence says so,
    which is exactly what a refusal's wording may never do.
    **A failure that takes the whole screen says the same sentence**, and offers the way
    to a screen that works. A fault is a fault wherever it lands, and two wordings for one
    thing would be two things to learn.
    **An address the application does not have says so without saying what is missing.** A
    worker id reaches it both when it is nonsense and when it belongs to another
    household, so a sentence naming a worker would tell the reader that someone else's id
    is real. It does not invite a second try, because the same address will go on not
    existing.
    **No failure shows what went wrong.** An error's own message can carry a worker id, a
    database message or ciphertext (item 22), so none of it is passed on: what the user is
    shown is written in advance and never assembled from the failure.
    **An address that hands back a file has no screen of its own, so it borrows one.**
    Every way the two download addresses can fail sends the browser to a screen that can
    say what is wrong — a month nobody confirmed to the confirmation, carrying its month;
    anything else to the opening screen, showing the worker the download named. None of
    them answers with text: a body from an address the browser expected a file from is a
    bare page with no bar and no way on.
31. **Nothing the application says is said in one gender.** Two people are spoken about and
    only one of them is known. **The worker's gender is recorded, and every sentence naming
    them is inflected by it** — whole words and never a suffix, since Hebrew inflects a verb
    in more than its ending, and one table holds the forms so a screen and the exported sheet
    cannot call the same person by two genders (Part 3). **The user's gender is never asked
    for**, so every sentence addressed to the user is written to fit either — which in
    practice means the infinitive and not the imperative. The inclusive `עובד/ת` survives only
    where no worker has been chosen yet, or where the sentence states the law rather than this
    employment.
    **This is the failure that passes every test not looking for it.** A screen written once
    in the feminine renders, flows and exports, while calling half the workers by the wrong
    gender in the middle of an otherwise correct paragraph — and the family cannot correct it.
    So a sentence is held against the words a man and a woman should each read, whole and
    never by a substring: a check for one feminine form passes a paragraph that says it once
    and its opposite twice.

32. **A family's first sign-in opens one card, and what it leads to is their first worker.**
    A household registered a moment ago holds no worker, so the opening screen is a
    calendar about nobody and five tabs with nothing under them. The card says what the
    application is for and what the rhythm of a month is — mark what departed from an
    ordinary month, confirm the month's summary, export one sheet — and then hands them
    to the step that adds a worker. **The middle beat is named for the whole
    confirmation and not for the minimum wage alone**, because the screen before the
    export asks about the recuperation rate, the income tax and an open sick spell as
    well, and a card that named one of them would describe a smaller screen than the one
    the family meets. **It teaches no rule, no rate and no entitlement**, because an
    explanation lives in exactly one place (item 24) and a tutorial that taught them would
    be the second place, drifting from the first without anything looking wrong. **It tours
    no screen either**: four of the five hold nothing until a worker exists, and the step
    that adds one already asks for everything it needs.
    **It is shown to the person whose sign-in created the household, and to nobody else.**
    Somebody who joined an existing household through an invitation (item 11) signs in for
    the first time to workers and months already recorded, so a card about adding a first
    worker would describe a screen they are not looking at.
    **It is drawn in the same panel that holds the assistant** (item 24) rather than on a
    surface of its own, because two cards over one screen are two things to dismiss, and
    the way back to one of them would have to be a second way back. **It is shown once and
    can be left at any point:** leaving it is remembered for that person and not for the
    browser they left it in, or a family that signs in on a phone as well is taught twice —
    and it is reachable on purpose afterwards from the panel's own list of questions, since
    a tutorial that cannot be re-opened is one a family loses by pressing the wrong thing on
    their first day.

## Part 3 — Architectural guidance

The application separates browser, server, and database. All salary logic runs on the
server; the browser only collects facts and displays results. Isolation is enforced in the
database rather than only in the interface, so a user reaches their own workers and nothing
else even when a request is crafted by hand. The unit of isolation is the **household** and
not the account (criterion 11): a worker belongs to a household, a person may belong to
more than one, and every rule in the database is written against the households a person
belongs to rather than against the person. Writing it against the account instead is the
mistake that makes a shared worker either invisible to the second member or visible to
everyone.

One calculation path serves both the on-screen preview and the export, so the numbers a
user sees before exporting are the numbers in the file. Each month record stores two wage
figures: the minimum wage confirmed for it, and the base monthly salary the rates are
derived from, copied off the profile at the moment the month was confirmed. They are
usually the same number and are not the same field — the salary may sit above the minimum
wage and never below it (criterion 3), so rates that followed the minimum wage would be
wrong for every family paying more than it. Storing the salary with the month is what lets
re-exporting a past month years later reproduce that month rather than recalculate it at
today's rates; the rates themselves are re-derived from that stored salary rather than
stored beside it, since a stored result is a second calculation path and would drift from
the first the day the engine is corrected.

**Balances are derived the same way and for the same reason: by replaying the worker's
months from the opening position, never by storing a running total.** The database holds a
worker's facts and no balance of any kind. This is what makes criterion 13 hold without a
mechanism of its own — a month corrected years later moves every later month's balances
because those balances were never anything but a replay, so there is no stored figure to
find and invalidate. The cost is honest and small: replaying twenty years of a worker's
months takes tens of milliseconds, less than the single round trip that fetches them, and a
live-in employment rarely reaches half that. Should a cache ever be wanted it belongs in
front of the replay and not instead of it, because a cache that can be deleted without
consequence is safe and a stored balance that is the only copy is not.

**The replay belongs to the calculation and not to the store.** The store hands over the
worker's months in date order and knows nothing of what they add up to; one pure function
walks them, opening each month with the closing figures of the month before it and carrying
into it what the calendar year has already spent — the vacation days the seven-day question
is asked of, and the holiday days the yearly entitlement is drawn against. Both of those
reset at January and neither is visible to a month looking only at itself, which is the
whole reason the walk exists. It walks every month from the worker's first month (item 6)
to the month asked for: a month nobody has opened is an ordinary month — no marks, no
advances, the terms on the profile and the wage in force during it — and accrues like any
other. Opening it, by a mark, an advance or its export, records it without changing what it
was. A month after the current one is not valued. A month asked for on its own is still calculable
and is read as the worker's and the year's first, which is what keeps a single month's
preview honest before any history exists.

**The same reasoning governs every other term of the employment, so the month stores all
of them and not the wage alone.** The weekly rest day, the rest-eve supplement, the
recuperation month, and any entitlement the user edited are copied onto the month when it
is confirmed, exactly as the salary is. Terms are read off the month and never off the
profile, so re-exporting August two years later reproduces August: a family that moves the
rest day from Saturday to Sunday in June does not thereby turn every earlier month's
Saturdays into Sundays. This is what makes criterion 13 safe rather than dangerous — a
corrected month is replayed against **its own** stored terms, so the correction moves the
figures the correction touched and nothing else. Terms are not stored per month as an
alternative to freezing the month: the month is never frozen, because criterion 13 requires
it to stay correctable.

The export is produced by filling a stored .xlsx template modelled on the 2026 workbook,
which is the canonical reference for layout and wording; earlier years are historical
only. No worker's name or details survive anywhere in a template, including inside a
sentence: every such place is a placeholder the export fills, so a template can never
carry one family's data into another's sheet. **The weekly rest day is one of those
details, and the month template names it in thirteen of its own labels** — `E1` and the two
day counts `B33` and `B34` all say "not including Saturdays"; `G1`, `B9`, `B24`, the column
header `C5` and the total sentence in `A26` all say "Saturdays"; `F5` says "a holiday or a
Saturday"; `B7`, the column header `F1` and the `א` subtotal `B23` all name Fridays, which
is the rest-**eve** and moves with the rest day rather than being it; and `F3` labels the
date of a free rest day, where the term carries its own gender — `שבת חופשית` for a Saturday
and `שישי חופשי` for a Friday — so that one is filled as a whole term rather than as a noun
inside a sentence. Every one of those becomes a placeholder filled
from the month's stored rest day, so a worker whose rest day is Friday receives a sheet
that says Friday throughout and counts their Fridays, while a Saturday worker's sheet is
unchanged word for word. There is **one** template and not one per rest day: three templates would be
three copies of a layout that must not diverge, and the rule below that a layout change is
a template change would then mean making it three times. The closing block is built from however many advance lines the month has — one for
each advance granted and each instalment repaid, numbered as in the workbook — rather
than from a fixed set of variants.

**The sheet grows with the month, and its own sums grow with it.** The closing block is
not the only region that varies: a month may carry any number of lines the user added
(item 20), and each one is a row the template does not hold in advance. The export
therefore inserts the rows it needs, in the column or the block the line belongs to, and
**the totals stay live formulas whose ranges expand to cover what was inserted**. A sheet
whose figures are right only because the engine wrote them is a sheet that becomes wrong
the moment somebody edits a cell — and the family's own workbook is a live spreadsheet
today, so handing them a dead one would be a step back from what they already have. Both
column subtotals, the month's total and the figure actually paid are formulas over ranges,
not written numbers.

That makes the engine and the sheet two ways of reaching the same figure, so **the test is
that they agree**: the amount the engine computed and the amount the spreadsheet's own
formula produces must be equal, for a month with lines added and for one without. It is
the same argument that already binds the preview to the export, applied one layer further
down, and it is the only check that catches a range that failed to grow — a `SUM` one row
short prints a total that is wrong by exactly one line and looks entirely ordinary.

A layout change is a template change and not a code change, and inserting a row is not a
layout change: the template still owns what a row **looks like**, and the code decides
only **how many** there are. A row the code inserts is a copy of a row the template
already designed. If a row has to look like nothing already in the workbook, that is a
template change and belongs in the .xlsx. The employer
of record is the person being cared for; whoever actually transfers the money is not a
field of its own and can be written in the note attached to the relevant action. The
template and the per-country
holiday lists are data-only files: the code reads them, and they carry no rules, prose, or
instructions.

Passport numbers and bank account numbers are stored encrypted, never in readable form.
They are decrypted on the server only at the moment they are shown to their own account
or written into an export, and the key lives outside the database, so a copy of the
database on its own reveals nothing. These values never appear in a log, in a URL, or in
anything sent to the browser beyond the screen that needs them. Holiday lists are fetched per country and per year from
the published caregiver holiday pages and are cached once fetched. **A new year's address
is the address already stored with that country's list with the year changed in it, and is
never rebuilt from the country code** — a stored address carries more than the code, and
one country's list sits under a different path from the rest, so an assembled address
returns nothing and reads exactly like a country that publishes no holidays at all. The
files that ship with the application are
seed data for years already gathered, not the only years it can ever know. A worker's
own chosen dates are stored against the worker and are never overwritten by a later
fetch.

The worker's name is written into the export in Hebrew only, never with a Latin
transliteration beside it, so a line of Hebrew is never broken up by a run in another
script. Wording that names the worker by gender is filled from the profile rather than
fixed in the template, so a sheet never calls a man a woman. **The screens do the
same.** Every sentence in the application that names the worker — their page, their month,
their seniority, whether they worked a holiday — is inflected from the gender on their
profile, and the inclusive form survives only where no worker has been chosen yet or
where the sentence states the law rather than this employment. A screen written in one
gender is not a smaller version of the same fault than a sheet written in one: it
renders, it flows, and the family has no way to correct it.

A spell of sickness is stored as the dates it ran between, not as marks belonging to a
month, because its tiers are counted from its own first day and a spell that begins in
one month and ends in the next must be read as one thing.

**Every span belongs to the worker rather than to a month, and a month's facts are
assembled from the spans that overlap it.** A spell crossing a boundary reaches both
months whole — which is what lets each of them place a day at its right tier — and each
month draws from the balance only the days that fell inside it. Storing a copy of the
spell against each month would say the same thing twice, and closing it would then have to
find every copy. An open spell overlaps every month from the one it began in onward, so a
spell nobody closed goes on drawing sick days month after month: that is what an unclosed
spell means and the application says so rather than quietly deciding they recovered, since
the only thing that ends a spell is the worker coming back. It does not run away
unnoticed, because it runs into the floor — once the days it draws pass the sick balance
the month is refused with its reason rather than over-drawn (item 8), so a spell left open
by mistake announces itself as a month that will not calculate instead of as a salary
quietly short.

External data is never load-bearing. The minimum wage is read from the Kol Zchut
minimum-wage page (https://www.kolzchut.org.il/he/שכר_מינימום), which publishes both the
figure and the date it takes effect, so a month is always valued at the rate in force
during it.

**Both halves of that sentence are stored, and they are stored for every undeliverable
rate rather than for the wage alone** (criterion 4). The store holds one dated-rates
table — which rate, the figure, the date it took effect, and the source it came from —
and the engine asks it for the figure in force during the month it is calculating, never
for the latest one. The national-insurance percentage belongs in it beside the minimum
wage: it is set by the state and changes on a date, and it is today a constant in the code
with no date at all. The table is **seeded** with what is known and a fetch updates it, so
the application works before any fetch has ever succeeded and a failed one leaves a dated
figure standing rather than nothing (the degradation this Part already requires). Nothing
that can be derived from the base monthly salary goes in it — item 3 requires those to be
derived — so it stays the short list of figures the application takes from outside itself.
 The same source supplies the reference links shown beside the actions, kept
in one list rather than scattered through the interface, so a page that moves is fixed
in a single place. The cached figure is shown first and a fetch runs behind it, so a slow
or broken source never delays a screen. **The text of a fetched page is kept beside the
figure taken from it rather than thrown away**, and it is kept **segmented by the page's own
headings** rather than as one block. The help screen answers out of that text, and a corpus
discarded here would have to be scraped a second time to get it back; segmenting it at the
moment of the fetch is what lets a question, a reference link and a stored section resolve
to the same unit, since the reference links already point at sections of a page rather than
at whole pages. Anything scraped is checked for plausibility
before it is offered to the
user — a wage far outside the range of recent years, or a holiday list of implausible
length, is treated as a failed fetch rather than a new fact. A failed fetch degrades to
the last confirmed figure plus manual entry, and never blocks an export.

**A rate may be taken from more than one source, tried in order.** The second is asked
only when the first gives no usable figure — unreachable, not found in the page, or
outside the plausible range — and what it answers is judged by the same range rule the
first was. The minimum wage has two, because it is the floor every other figure is derived
from: the Kol Zchut page the help screen already quotes, and the National Insurance
Institute's own published figure. **Only the figure travels.** The page text kept beside it
and the reference link shown to the user stay with the first source, because the
explanation a family reads beside a figure must be the page the application sends them to.
The dated-rates table records the source that actually supplied the figure, so one taken
from the second is never read back as the first's. Where no source answers, nothing
changes: the last dated figure stands, the screen says so in Hebrew, and the export is not
blocked.

**The range a fetched wage is judged against is the dated-rates table's own history and
never a figure written into the code**. The comparison is with the row
already in force on the *fetched figure's own* effective date, not with the latest row the
table holds: those are two different rows whenever a figure arrives dated to a month that
has already passed, and judging against the latest would refuse it for having fallen. A
fetched wage below the one standing on its own date, or more than double it, is a failed
fetch — the first is what reading the hourly rate in place of the monthly one produces, the
second what a lost decimal point does, and no real rise has ever come near either bound. A
ratio is not a rate: it values no month and enters no calculation, which is why it may sit
in the code where criterion 4's figures may not.

**A fetched holiday list is judged the same way, against the same source's own nearest
stored year**. A list of no holidays at all is a
failed fetch and never a year without any: the source answers an address it does not know
with a page whose heading names no country and which carries no rows, which is exactly what
a mistyped country code produces, and believing it would record "this country publishes no
holidays" — a mistake that surfaces half a year later, the first time someone adds a worker
from that country. Beyond that, a list is disbelieved when it is under half or over twice
the count of the nearest year already stored for the same source. **A source with no other
stored year is believed if it is not empty**, and that is the one place this rule and the
wage's differ: the dated-rates table always ships seeded, so a wage with no row to judge
against means a page that has moved backwards, while a country nobody has fetched before
and every one of the religious lists genuinely has no history — and item 12 requires a year
with no list to fill itself, which refusing the first fetch would make impossible.

**A page with no rows is not one failure but two, and the user is told which.** A heading
that names no country is an address the source does not know, and the list exists elsewhere;
a heading that names the country over a page with no rows is markup that has moved, and the
defect is in this application. Only one of the two is anyone's to fix here, and collapsing
them sends whoever reads the log to the wrong place.

**A failed fetch says which of the three failures happened and not merely that it failed**
— the source could not be reached, the page arrived and the statement was not in it, or the
figure was read and disbelieved. The user is told which, because they mean different things
to them: the first may work in a minute, the second is a defect in this application, and the
third means the page and this application disagree about a number.

## Part 4 — Validation approach

The known case is August 2025: a worker paid the minimum wage, employed since 1.4.2024,
in a 31-day month with 26 working days, five Fridays worked, four Saturdays worked, one
free Saturday on the 16th, and two paid holidays on the 19th and the 21st, while a
₪10,000 advance from an earlier month is repaid at ₪2,000 a month. The advance and the
balances it starts from are entered once as the worker's opening position, since neither
originates inside the application. Entering only those
facts must produce a base of ₪6,247.65 paid as ₪6,248 plus a Friday supplement of ₪500,
giving ₪6,748; four Saturdays and two holidays at ₪426.35 paid as ₪1,706 and ₪853, giving
₪2,559; a gross of ₪9,307; and ₪7,307 after the advance instalment. The rates keep their
agorot and every amount is a whole shekel (item 3), so each line gains on the way up and the
gains land in the total: the family's own tab prints 6,747.65 / 2,558.10 / 9,305.75 /
7,305.75, which is 1.25 below the gross here. Every figure must match exactly, with no
tolerance.

The deliberately invalid case is a date carrying more than one entry: the user records a
day as one the worker was absent ill, and the same day as a holiday they worked. The
application must refuse it and explain why, because they cannot have been absent ill and
at work on the same day. The same refusal covers a tenth paid holiday within a year, and
a day recorded twice over. A holiday landing on a Saturday they had off is **not** among
them: such a day is not a holiday at all but the rest day it
is, paid once and spending nothing from the nine (item 9), so there is no second rate
for it to be paid at. The sick-and-worked day is a contradiction the application cannot resolve: they
cannot have been absent ill and at work on the same day, and choosing one reading
silently would produce a figure that looks entirely ordinary. Left unrefused it costs a
rest day — a spell of sickness covering a Saturday that is also marked as a holiday
worked makes the sheet report three Saturdays where they worked four, because the
holiday is subtracted from a count sickness had already reduced.

A count of worked Saturdays higher than the number of Saturdays in the month is **not**
among the refusals, and its absence is a decision rather than an omission. That count is
filtered from the calendar's own Saturdays rather than read from a number, so no stored
data can produce one: the guarantee holds by construction and a check for it would be
unreachable code pretending to be a safeguard. The failure mode is real in the family's
workbook, where the figure is typed by hand,
and deriving it moved the danger rather than removing it, because the holiday count is
the one the calendar does not bound. That is where the refusal above now sits.

Every refusal is made in the calculation engine and not only on the screen that draws
the calendar, and `calculateMonth` throws rather than returning them, so a caller that
ignores the refusals cannot receive a number instead. The calendar is one caller; the
repository and the export are others, and a rule enforced only where the user happens to
be looking is a rule the stored data can walk around.

The two cases above check the calculation, which is deterministic and fails loudly. The
fetched pages are neither, so they are checked a third way: by being handed a broken
answer on purpose. A saved copy of each source page is kept beside the parser as a
fixture, together with three spoiled versions of it — one whose markup has moved so that
nothing is found, one that returns an error or an empty body, and one that yields a
figure outside the plausible range. Each must end with the application saying which of
the three happened and leaving the user able to continue by hand, and none may end with a
number that merely looks right. This is what separates a failure from a wrong answer
presented as a result, and a scraper is only ever checked against a page that has already
changed once.

### What a test has to prove

Tests verify actual behavior and results, never merely that code runs. For every
meaningful feature or change:

- Assert the **correct result**, against a value derived independently of the code under
  test — from this specification, a verified workbook cell, a fixed fixture, or an
  arithmetic worked by hand. **Never from what the implementation returned**, or the suite
  proves only that the engine agrees with itself and fails the day the bug is corrected.
- Include realistic cases and at least one case a likely implementation mistake would
  fail. A test every plausible wrong version also passes is a test that measures nothing.
- A bug fix carries a regression test.
- Salary calculations and exports verify actual values, rows and balances — never merely
  that an `.xlsx` file was produced.

### Verifying through the browser

The important user-facing flows are exercised through the running application as a user
meets them, and not by calling the functions underneath. A flow assembled from unit tests
that each pass is a flow nobody has ever performed: the wiring between them is exactly
where it breaks, and it is invisible to both halves.

- Open the real site and use its real navigation, inputs, calendar, buttons,
  confirmations and export flow, with realistic data, through the whole workflow.
- Verify both what the screen displays and what the calculation came to. A browser test is
  not successful because the page loaded, a button clicked, or a file appeared.
- Where a month is exported, open the file and check its values against the screen and
  against the expected figures. The preview and the export are one calculation shown
  twice (Part 3), so a test that reads both must find them equal.
- Capture screenshots at meaningful checkpoints — an important state change, and before
  and after an export — and not after every click. A screenshot supplements an assertion
  and never replaces one.
- Cover the edge cases where they are relevant: partial days, sickness across a month
  boundary, sickness on a holiday, a holiday on a rest day, advances, manual overrides, a
  minimum wage that changed, a failed fetch, an unanswered pre-export question, a
  correction to a past month, and a future month.

For an important test, record the scenario, the data used, the expected result, the actual
result, and what incorrect behavior the test would catch — the last of these is what
separates a test from a demonstration.

## Part 5 — Known pitfalls

**An `.xlsx` file is checked against its own bytes, never against the library that wrote
it.** A formula cell holds the formula *and* the figure it last evaluated to, so every
total the export writes carries the engine's figure as its cached result and the workbook
asks to recalculate on load; without the cached figure the sheet opens blank in every
reader that computes nothing. And a file that parses is not a file Excel will open: the
element order a schema declares is part of the format, and getting it wrong makes Excel
discard the whole worksheet silently. A test that reads the output back with the same
library watches it agree with itself about a file no spreadsheet would accept.

**Where a note and an amount disagree, the amount is what happened.** The source
workbooks' helper column was written by hand and never checked against the formulas beside
it, so it is a good source for intent — why a figure was chosen, which rule it rests on —
and a poor one for the figure itself. Read the notes for the reasoning and take the
numbers from the cells. For the same reason the balances tab's rounding is not copied:
accrual is carried as an unrounded fraction, or a balance drifts by a hundredth of a day a
year and stops tying out for reasons no one can find later.

Right-to-left is not only a matter of alignment, and its failures are quiet. A browser
reorders mixed runs of Hebrew and Latin text, so a month range, a passport number, or a
worker's name written partly in each script can appear with its pieces in the wrong
order — exactly where it matters most, in the national-insurance reminder and in the
identity block of the export. Isolate every number, date, range, and identifier rather
than trusting the surrounding paragraph. The calendar is reversed twice over: the week
begins on Sunday and Sunday sits on the right, so a component built for a
left-to-right week shifts every day by one, which looks plausible on screen and is
wrong. Use logical direction properties throughout so nothing has to be mirrored by
hand, and mirror the icons that carry direction. The exported workbook has its own
direction flag: filling the stored template preserves it, while building a sheet from
scratch produces a file that opens left-to-right and reads as a foreign document to the
family.

Counting the days of a month is where a quiet, systematic error is easiest to make.
Build dates without a local time zone, because a date constructed in local time can
shift by a whole day across a daylight-saving boundary and silently change how many
Saturdays a month has. Check the day of the week deliberately as well: in JavaScript
Saturday is six, not five, and being one off there corrupts every month of the year
rather than announcing itself. A thirty-one-day month beginning on a Saturday holds five
Saturdays and twenty-six working days, while the same length beginning on a Sunday holds
four and twenty-seven; both still pay a whole salary, so the mistake stays invisible
until a month with an absence in it.

The month sheet's columns are not interchangeable, and only three of them reach the
worker. Column E carries the monthly salary items, F the pay for rest days and holidays,
and G the one-off payments such as recuperation and hospital overtime — not vacation,
which is never paid as a line at all (item 7); the month's total is the sum of those three
alone. **That total is named the `gross`, and what is left after the closing block is the
`net`** — the two figures Part 4 gives for August 2025 as ₪9,307 and ₪7,307 without
naming either. They are written down here because the export and the on-screen preview are
two views of one calculation and must call the same figure by the same word; two names for
one number is how the sheet and the screen begin to disagree while both are right. The
income-tax line sits in the closing block and not in column E, so it reduces the net and
never the gross: the gross is what they earned, the net is what they are handed.

**In Hebrew there are three figures and not two, and `net` is not נטו.** The user's own
words are ברוטו for the month's total and סך הכל תשלום לעובד/ת for the figure actually
transferred, which are the code's `gross` and `net`. On the sheet those two are **labels
in one cell and money in another**: `A26` (ד) and `B29` carry the Hebrew, and the figures
they name are one column over in `E26` and `E29`. **Neither row number is fixed and the
second one moves the most** — the block at the foot of the sheet grows by a row for every
advance granted, every instalment repaid and every line the user added, so the transferred
total sits at row 29 only in the simplest month and at row 31 in a month with two advances.
It is therefore found **by its own label** and never by a row number, which is what
`layoutOf` in `src/lib/export/layout.ts` derives and what the export's tests read.
Between them stands the נטו — the ברוטו less what was **withheld from it**, today the
income-tax line and nothing else — which the sheet has no cell for and the code therefore
names `afterWithholding` rather than `net`. That the English `net` and the Hebrew נטו name
different figures is a trap and is written here so that nobody resolves it by renaming one
of them: `net` is criterion 1's fourth total and Part 4's ₪7,307, and it keeps that
meaning everywhere.

**The block below the columns therefore has two halves.** A row is *withheld* if it comes
out of the ברוטו — the income tax — and a *transfer* row if it only changes the sum handed
over: the advances, and a line the user placed after the total (item 20). Which half a row
is in is a fact about the row and belongs to the calculation, not to a screen sorting rows
by name; a screen that sorted them would put the next row the block grows into whichever
half it happened to fall through to. Item 17 gives the rule for when each of the three
figures is drawn. Column H holds money paid
to third parties — the medical insurance premium, the national-insurance contribution
paid quarterly, the agency and placement fees, the visa and licence fees — and is
deliberately excluded from that total. Reading H as salary would overpay the worker, and
reading a fee's unit price in column D as a charge would invent payments in months where
nothing was paid.

The rest day of a live-in caregiver is twenty-five hours, not twenty-four, so the
rest-day and holiday rate is one day plus one hour at 150%, which is the base monthly
salary divided by 25 plus the same salary divided by 182, multiplied by 1.5. A plain
150% of the daily rate is short by roughly fifty shekels a day and will quietly
underpay every rest day of the year.

The premium is owed for a holiday the worker works. A holiday they take off is covered
by their ordinary salary and earns nothing extra, so the interface must never let
"holiday" be recorded without saying whether they worked it.

Do not copy numbers out of the source workbooks. Several are stale: the vacation-day
rate stayed at the 2024 figure through 2025 and 2026 — and is not carried forward at all,
since the sheet has no vacation line (item 7) — and the national-insurance line stayed at
2% of the 2024 wage after the rate rose to 3.6%. Derive every rate instead.
For the same reason, an exported figure may differ from the historical sheet — by up to a
shekel on each line, since every amount is taken up to the whole shekel (item 3) while the
family's own tabs carry agorot; reproduce history as history and never silently rewrite a
past month.

The bottom of the month sheet is not a fixed layout. A month in which an advance is
given carries a row that adds it to the total, a month in which one is repaid carries a
row that subtracts the instalment, and a month may carry several of both at once — the
block grows with the advances, so it has to be generated rather than chosen from a
fixed set of shapes.

The helper column of notes exists for the person preparing the sheet and is hidden
before printing — which is where the user's own notes on the month's actions are written
(item 2) — and some of its cells reference other months. Anything carried into the
template must be treated as text, not as live formulas, or the export will arrive with
broken references.

Finally, the sheet is Hebrew and right-to-left, and its dates are written as loose text
rather than as date values. Preserve the sheet's direction, column order, and the way
each field is written, because the family compares the export against last month's page
by eye.

**A month has four states, and they are the vocabulary four other things share.** A month
is *draft* while it only holds facts; *confirmed* when the user has confirmed the minimum
wage against it, which is the moment the base monthly salary is copied off the profile
onto the month (Part 3) and the moment its figures stop moving with the profile;
*exported* once a file has been produced from it; and a confirmed or exported month whose
facts are then edited is *corrected*, which sends it back through confirmed and moves
every later month's balances with it (criterion 13). Exported is therefore not the end of
the line, and any code that treats it as final breaks criterion 13. A month whose calendar
month has not finished yet may sit in draft and refuse to leave it (criterion 21); that is
a separate axis from the four states and not a fifth state — a future month is a draft that
cannot be confirmed, not a state of its own.

## Appendix — future features

Deliberately out of scope for the first version, recorded so they are not rediscovered
as bugs:

- Partial months: a worker starting or leaving mid-month, and unpaid leave. The first
  version assumes whole months only.
- End of employment: settling the vacation balance, prorating recuperation, and closing
  an advance that has not finished being repaid. A settled balance day is valued at the
  same monthly salary over twenty-five that values a sick day, recorded here so the
  divisor is not decided a second time when it is built. **The divisor carries over and
  the numerator is not decided with it**: item 8's closed list of wage components is the
  sick-pay statute's, and what a settled vacation day is priced from rests on the annual
  leave law instead. Reading the one answer onto the other is the mistake this sentence
  exists to stop.
- Accrued severance shown on the worker's screen. The canvas draws such a card and the
  first version does not build it: severance accrual turns on continuity rules, partial
  years and end-of-employment prorating, all of which are deferred with the item above,
  and a figure about a real liability is read as authoritative whether or not it is right.
  It arrives with end of employment or not at all.
- History: keeping past exported files and a log of edits, so a corrected month can be
  compared against what was originally produced.
