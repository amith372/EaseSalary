import ExcelJS from "exceljs";
import { expect, test, type Page } from "@playwright/test";
import {
  openSettingsForTestWorker,
  openSettingsGroups,
  switchToTestWorker,
  TODAY,
} from "./household";
import { he, type Said } from "../src/lib/i18n/he";
import { SCRAPE_FAILURE_COOKIE } from "../src/lib/forcedScrapeFailure";
import { formatAgorot, formatRate } from "../src/lib/money";
import { monthOf, SATURDAY } from "../src/lib/dates";
import { dayLabel, fullDayLabel, rangeLabel } from "../src/lib/dateLabels";

/**
 * The questions that open an export, through the browser — `specs.md` items 18,
 * 4 and 15.
 *
 * **What this file checks that no unit test can.** The screen is a
 * conversation: seven questions have to be answered before the export is offered
 * at all, a month still running is offered with a warning, and
 * confirming writes a wage onto the month that the month screen then draws
 * from. Every assertion below is about a *result* — a button's state, a
 * sentence that appeared, a figure on another screen (`CLAUDE.md` rules 9
 * and 11).
 *
 * **Every expected figure comes from outside the code under test.**
 *
 * - ₪6,443.85 from 1.4.2026 is the minimum wage in force during a month of
 *   2026, read out of `שכר_חודשי_להאנה2026.xlsx` → `חודש  4.26` → D6.
 *   The seed pays them ₪6,247.65, the 1.4.2025 figure, so the demo household is
 *   exactly the case item 3 describes: a salary that has fallen below the
 *   minimum and is raised to it when the month is confirmed.
 * - August 2026 records one holiday worked, on the 20th, and nothing else
 *   (`seed.ts`). That is what the seven questions are answered against.
 * - September 2026 is the month the demo runs to and `today` sits inside it, so
 *   it is the month item 21 exports with a warning; August 2026 is the last one
 *   that ended.
 * - July 2026 is the first worker's recuperation month (`seed.ts`), and six
 *   days at ₪451.50 is ₪2,709.00 — the figure `recuperation.spec.ts` carries
 *   from the statute.
 *
 * **Each test gets its own store**, for the reason the other specs give: the
 * dev repository is a module singleton keyed by the `household` cookie, so a
 * suffix after the seed name opens a fresh one. It matters more here than
 * anywhere else, because confirming a month writes to it.
 */

const RUN = Date.now().toString(36);

/** The wage in force during a month of 2026, and the salary the seed pays. */
const WAGE_IN_FORCE = 644385;
const SEEDED_SALARY = 624765;
/** The last month of the demo that has ended, given a `today` in September. */
const ENDED_MONTH = 8;
/** The month the demo runs to, which `today` sits inside. */
const CURRENT_MONTH = 9;
/** The first worker's recuperation month, and what six days come to. */
const RECUPERATION_MONTH = 7;
const RECUPERATION_PAYMENT = 270900;

async function useHousehold(page: Page, label: string): Promise<void> {
  await page.context().addCookies([
    {
      name: "household",
      value: `demo-e2e-${RUN}-${label}`,
      url: "http://localhost:3000",
    },
  ]);
}

/**
 * Makes the wage source fail in a named way for this browser context, which is
 * the one state on this screen that no gesture reaches: nothing a user presses
 * makes kolzchut.org.il stop answering.
 *
 * The cookie is refused outside development by `forcedScrapeFailure`, and that
 * gate plus the proof that each forced page really produces its named kind are
 * in `src/lib/forcedScrapeFailure.test.ts` — so what is left for the browser is
 * the half only the browser can see: which sentence the screen draws, and that
 * the cached figure is still offered under it.
 */
async function failTheWageSource(
  page: Page,
  kind: "unreachable" | "notFound" | "implausible",
): Promise<void> {
  await page.context().addCookies([
    { name: SCRAPE_FAILURE_COOKIE, value: kind, url: "http://localhost:3000" },
  ]);
}

async function settled(page: Page): Promise<void> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

/** The `openSpell` seed, which is the one household here that arrives with the
 * export blocked (`src/lib/dev/seed.ts`, and `close-spell.spec.ts` says why a
 * seed is the only way into that state). */
async function useBlockedHousehold(page: Page, label: string): Promise<void> {
  await page.context().addCookies([
    {
      name: "household",
      value: `openSpell-e2e-${RUN}-${label}`,
      url: "http://localhost:3000",
    },
  ]);
}

/** The `filed` seed: the demo with two months confirmed and not exported
 * (`src/lib/dev/seed.ts`), which is the one household here that arrives having
 * already approved a month. */
async function useApprovedHousehold(page: Page, label: string): Promise<void> {
  await page.context().addCookies([
    {
      name: "household",
      value: `filed-e2e-${RUN}-${label}`,
      url: "http://localhost:3000",
    },
  ]);
}

/** A sentence from `he.ts` as the screen reads it, each figure in its own
 * isolate on the page and all of it one run of text here. */
function text(said: Said): string {
  return said.map((part) => (typeof part === "string" ? part : part.value)).join("");
}

/** Step the screen back from the month it opens on, which is August. */
async function backTo(page: Page, month: number): Promise<void> {
  for (let step = 0; step < ENDED_MONTH - month; step += 1) {
    await page.getByRole("button", { name: he.calendar.previousMonth }).click();
  }
}

/** Answer every one of item 18's questions, so the export is reachable.
 * `except` leaves one of them alone, which is how the gate is brought to one
 * answer short of opening. */
async function answerEverything(
  page: Page,
  yes: string[] = [],
  except?: string,
): Promise<void> {
  const questions = page.locator("[data-question]");
  const count = await questions.count();
  for (let index = 0; index < count; index += 1) {
    const row = questions.nth(index);
    const key = await row.getAttribute("data-question");
    if (key === except) continue;
    const answer =
      key !== null && yes.includes(key)
        ? he.beforeExport.questions.yes
        : he.beforeExport.questions.no;
    await row.getByRole("button", { name: answer, exact: true }).click();
  }
}

/** August 2026 as `seed.ts` writes it: one holiday worked on the 20th, no
 * advance, no sickness, no free rest day and no payment to anybody else. These
 * are the answers that agree with the month. */
const AUGUST_AGREES = ["holidaysWorked"];

test.describe("the questions that open an export (specs.md item 18)", () => {
  /**
   * **The three sentences a family reads when the wage source cannot be used**,
   * each drawn for its own kind (`specs.md` Part 4: a source that is down may
   * work in a minute, markup that moved is a defect here, and a figure outside
   * the plausible range means the page was read and disbelieved).
   *
   * **What this would catch that the unit tests cannot**: a screen that drew one
   * sentence for every kind, or the `implausible` kind reaching the screen as
   * `notFound`; the provenance link missing beside the sentence, which is what
   * answers the question the sentence raises; and a failure that took the stored
   * figure away with it, leaving the family unable to confirm the month at all —
   * all three sentences promise the figure below is the last one the application
   * knows.
   */
  for (const kind of ["unreachable", "notFound", "implausible"] as const) {
    test(`says which way the wage source failed: ${kind}`, async ({ page }) => {
      await useHousehold(page, `wage-${kind}`);
      await failTheWageSource(page, kind);
      await page.goto("/month/export");
      await switchToTestWorker(page);

      const said = page.locator(`[data-wage-failure="${kind}"]`);
      await expect(said).toBeVisible();
      await expect(said).toContainText(he.beforeExport.wage.failed[kind]);
      // The other two sentences must not be on the screen with it.
      await expect(page.locator("[data-wage-failure]")).toHaveCount(1);

      // The provenance link, which is the whole errand the sentence sends them
      // on: it promises the figure below is the stored one and this is where
      // they see which figure that is and out of where.
      await expect(
        said.getByRole("link", { name: he.beforeExport.wage.failedWhere }),
      ).toBeVisible();

      // And the cached figure is still on the screen under the sentence, which
      // is what all three of them promise — a failure that took the wage away
      // with it would leave the family unable to confirm the month at all.
      // **Not the confirm button**: this worker's salary sits below the minimum,
      // so the screen offers `לתקן` and the raised-wage sentence instead, which
      // is a different rule (item 3) and is asserted on its own below.
      await expect(page.locator("main")).toContainText(
        formatRate(WAGE_IN_FORCE),
      );
    });
  }

  /**
   * **A month the family already approved says so, above the questions**
   * (specs.md item 18).
   *
   * The questions are still asked below it, and that is item 18's own rule
   * rather than a shortcoming of the line: exporting *begins* with them, so they
   * are asked again before every export. What the line says is that the family
   * has been here before and approved this month.
   *
   * **The mark is derived and never stored.** The route reads `monthState`, so a
   * month corrected after being approved loses the mark for free — that
   * derivation is `monthState.test.ts`'s and is not re-proved here; what this
   * asserts is the half only a browser can see, that the screen draws it for an
   * approved month and draws nothing for one nobody has approved.
   *
   * **What it would catch**: the line drawn from `confirmedAt` alone, which would
   * leave it standing on a month that had since been corrected, and the line
   * drawn on every month whether approved or not — which would tell a family
   * they had approved a month they had never seen.
   */
  test("says so when the month was already approved, and only then", async ({
    page,
  }) => {
    // March 2026, because the `filed` seed confirms months 1 to 4 and this
    // screen opens by itself on the last month that *ended* — August, which that
    // household has not approved. Addressed rather than stepped to, so the test
    // does not depend on how many presses away it is.
    await useApprovedHousehold(page, "approved");
    await page.goto("/month/export?month=2026-03");
    await switchToTestWorker(page);
    await settled(page);
    await expect(page.locator("[data-approved-on]")).toBeVisible();
    // And the questions are still there: the mark does not replace them.
    await expect(page.locator("[data-question]").first()).toBeVisible();

    // The demo household has approved nothing, so the same screen says nothing.
    await useHousehold(page, "unapproved");
    await page.goto("/month/export?month=2026-03");
    await switchToTestWorker(page);
    await settled(page);
    await expect(page.locator("[data-approved-on]")).toHaveCount(0);
  });

  /**
   * The gate itself. A month is not exported by silence: the button is offered
   * only once every question has an answer, which is the whole of item 18.
   */
  test("offers the export only after every question is answered", async ({
    page,
  }) => {
    await useHousehold(page, "gate");
    await page.goto("/month/export");
    await switchToTestWorker(page);

    // It opens on the last month that ended, and not on the current one — the
    // month a family comes here for is the one that is over (item 21).
    await expect(page.locator("h1")).toContainText(
      he.calendar.monthNames[ENDED_MONTH - 1],
    );

    const exportButton = page.locator("[data-finish]");
    await expect(exportButton).toBeDisabled();
    await expect(page.locator("[data-answered-count]")).toContainText(
      text(he.beforeExport.finish.counted(0, 7)),
    );

    // Seven questions, each arriving with what the month already knows.
    await expect(page.locator("[data-question]")).toHaveCount(7);
    await expect(page.locator('[data-question="advanceGranted"]')).toContainText(
      he.beforeExport.questions.advanceGranted.from(null, 0),
    );

    await answerEverything(page, AUGUST_AGREES);
    await expect(exportButton).toBeEnabled();

    await page.screenshot({
      path: "test-results/before-export-answered.png",
      fullPage: true,
    });
  });

  /**
   * The gate states its own precondition: how many of the seven are answered,
   * and where the one that is not is (`specs.md` item 18).
   *
   * Scenario: August 2026 is opened, six of its seven questions are answered,
   * the control beside the count is pressed, the seventh is answered.
   *
   * **Seven near-identical rows are what makes this worth a test.** With six
   * answered the screen used to say only that every question had to be
   * answered, so the only way to find the seventh was to read all seven again.
   *
   * Expected: `נענו 0 מתוך 7` on arrival, `נענו 6 מתוך 7` after six, the
   * remaining row marked with its first chip holding the cursor, and then no
   * count at all and both buttons pressable.
   *
   * **What it would catch.** A count that agrees with itself rather than with
   * the answers — six answers reading five or seven. A control that scrolls
   * nowhere, or lands on the row instead of on the answer, which leaves the
   * user where they already were. A count surviving the last answer, which says
   * the export is still waiting on something when it is not. And the mark
   * outliving the question it was pointing at.
   *
   * Seven is item 18's own list of questions and six is what this test answers;
   * neither figure is read back from the screen (`CLAUDE.md` rule 11).
   */
  test("counts the questions answered and takes the user to the one that is not", async ({
    page,
  }) => {
    await useHousehold(page, "count");
    await page.goto("/month/export");
    await switchToTestWorker(page);

    const count = page.locator("[data-answered-count]");
    await expect(count).toContainText(text(he.beforeExport.finish.counted(0, 7)));

    // **The control agrees with how many are left, and the two shapes are
    // asserted against each other rather than against the string that built
    // them** — a control frozen at one wording satisfies `toFirstUnanswered(n)`
    // at every n, because both branches would return the same thing. With seven
    // outstanding the singular is the defect, and it is the shape the screen
    // shipped with until the user met it on 2026-10-10.
    const toUnanswered = page.locator("[data-to-unanswered]");
    const whenOneLeft = he.beforeExport.finish.toFirstUnanswered(1);
    await expect(toUnanswered).not.toHaveText(whenOneLeft);

    // Six of the seven. `thirdParty` is the one left, and August records
    // nothing for it, so the answer it is finally given agrees with the month.
    await answerEverything(page, AUGUST_AGREES, "thirdParty");
    await expect(count).toContainText(text(he.beforeExport.finish.counted(6, 7)));
    await expect(page.locator("[data-finish]")).toBeDisabled();

    // One left, so now it does read the singular.
    await expect(toUnanswered).toHaveText(whenOneLeft);

    // The control takes the user to the row, and the cursor to the answer.
    const remaining = page.locator('[data-question="thirdParty"]');
    await expect(remaining).not.toHaveAttribute("data-marked", "");
    await page.locator("[data-to-unanswered]").click();
    await expect(remaining).toHaveAttribute("data-marked", "");
    await expect(
      remaining.getByRole("button", {
        name: he.beforeExport.questions.yes,
        exact: true,
      }),
    ).toBeFocused();
    await page.screenshot({
      path: "test-results/before-export-count-and-mark.png",
      fullPage: true,
    });

    // Answered, the count has nothing left to say and the mark goes with it.
    await remaining
      .getByRole("button", { name: he.beforeExport.questions.no, exact: true })
      .click();
    await expect(count).toHaveCount(0);
    await expect(remaining).not.toHaveAttribute("data-marked", "");
    await expect(page.locator("[data-finish]")).toBeEnabled();
  });

  /**
   * A count agrees with what it counts. Hebrew writes one as a word after the
   * noun and every other number as a numeral before a plural, so a sentence
   * built by a format string reads `1 חגים` — which the user meets as a defect
   * in the application rather than as a wording choice. Found on the built
   * screen on 2026-09-09.
   *
   * April 2026 carries both shapes at once (`seed.ts`): the spell running
   * 30.3–2.4 leaves **two** of its days in April, and the holiday on the 3rd is
   * **one**.
   */
  test("writes a count the way Hebrew writes it, singular and plural", async ({
    page,
  }) => {
    await useHousehold(page, "agreement");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    await backTo(page, 4);

    await expect(page.locator('[data-question="sickDays"]')).toContainText(
      he.beforeExport.questions.sickDays.from(2),
    );
    await expect(page.locator('[data-question="holidaysWorked"]')).toContainText(
      he.beforeExport.questions.holidaysWorked.from(1, 1),
    );
    // The shape the bug had: a numeral pinned to a plural noun.
    await expect(page.locator("[data-question]").first()).not.toContainText("1 ימים");
    await expect(page.locator('[data-question="holidaysWorked"]')).not.toContainText(
      "1 חגים",
    );
  });

  /**
   * The item behind each question, which is what makes it a confirmation of the
   * *month* rather than of a total (settled with the user on 2026-09-10, and
   * written into item 18). A count agreed to is not a month checked: two sick
   * days sitting on the wrong dates is a figure a family confirms, and the
   * sheet it exports cannot afterwards be reconciled against the calendar.
   *
   * April 2026 is the month that carries both shapes (`seed.ts`): the spell
   * running 30.3–2.4 leaves the 1st and the 2nd in April, and the holiday on
   * the 3rd was worked. Both dates are written into the seed by hand and read
   * back off the screen here.
   */
  test("lists the dates the month actually holds under each question", async ({
    page,
  }) => {
    await useHousehold(page, "dates");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    await backTo(page, 4);

    const sick = page.locator('[data-question="sickDays"] [data-detail]');
    await expect(sick).toHaveCount(1);
    // The month's own two days and not the spell's four: the days that fell in
    // March belong to March's own sheet.
    await expect(sick).toHaveText(rangeLabel("2026-04-01", "2026-04-02"));

    const holiday = page.locator('[data-question="holidaysWorked"] [data-detail]');
    await expect(holiday).toHaveText(
      `${dayLabel("2026-04-03")}${he.beforeExport.questions.detail.separator}${
        he.beforeExport.questions.detail.worked
      }`,
    );

    // A month that recorded nothing lists nothing, so the row does not draw an
    // empty list under a sentence that already says "none".
    await expect(
      page.locator('[data-question="advanceGranted"] [data-detail]'),
    ).toHaveCount(0);

    await page.screenshot({
      path: "test-results/before-export-dates.png",
      fullPage: true,
    });
  });

  /**
   * The path the user walked on 2026-09-10, when this screen said no free rest
   * day was recorded in a month whose calendar showed one.
   *
   * **The navigation is the test, and a `goto` is not it.** Every other spec
   * here opens the screen fresh, which is the one way a user never reaches it:
   * they arrive from the month they have just been marking, through the
   * application's own links, and what they see then is whatever the client
   * already holds for this route. So this walks that path — the export screen,
   * back to the month, the mark, and the export screen again through the home
   * screen's link — and asserts the mark is there with its date.
   *
   * It passes today, and the disagreement the user met could not be reproduced
   * on this path or with the browser's back button: the marks were not in the
   * dev store by the time it was looked at, and that store lives only as long
   * as the `next dev` process (`src/lib/store.ts`). What this test would catch is
   * the version of it that is the application's fault — a screen answering out
   * of anything but the month as the store holds it now.
   *
   * 8.8.2026 is a Saturday, which is the first worker's rest day and the only
   * day this mark may fall on (item 5).
   */
  test("shows a mark made on the calendar, on the way back from it", async ({
    page,
  }) => {
    await useHousehold(page, "stale");
    const words = he.beforeExport.questions.freeRestDays;
    const question = page.locator('[data-question="freeRestDays"]');

    await page.goto("/month/export");
    await switchToTestWorker(page);
    await expect(question).toContainText(words.from(SATURDAY, 0));

    await page.getByRole("link", { name: he.beforeExport.finish.back }).click();
    // Waited for, and not assumed: both screens carry a month stepper with the
    // same two buttons, so a click sent before the navigation lands steps the
    // screen being left instead of the one arriving.
    // A predicate and not a glob: the calendar is at `/`, and
    // `"**/"` matches every address there is — it would pass without leaving
    // the export screen at all.
    await page.waitForURL((url) => url.pathname === "/");
    // The calendar opens on the current month, which is September.
    await page.getByRole("button", { name: he.calendar.previousMonth }).click();
    await page.locator('[data-date="2026-08-08"]').click();
    await page.locator('[data-date="2026-08-08"]').click();
    await page
      .getByRole("button", {
        name: he.calendar.marks(SATURDAY).freeRestDay,
        exact: true,
      })
      .click();
    await settled(page);

    // And half a day of vacation, which is the seventh question and the one
    // shape a date alone does not say: the quota is drawn on in the same
    // proportion (item 10), so a half day listed as a whole one is the balance
    // confirmed wrong by half a day.
    await page.locator('[data-date="2026-08-19"]').click();
    await page.locator('[data-date="2026-08-19"]').click();
    // The part of a day sits on the picker's second row, folded until asked for.
    await page
      .getByRole("button", { name: new RegExp(`^${he.calendar.picker.more.noteOnly}`) })
      .click();
    await page
      .getByRole("button", { name: he.calendar.picker.part.half, exact: true })
      .click();
    await page
      .getByRole("button", {
        name: he.calendar.marks(SATURDAY).vacation,
        exact: true,
      })
      .click();
    await settled(page);

    // Scoped to the bar's own nav, and exact: the month screen carries its own
    // way back (`לדף הבית`), whose name contains this
    // one, so an unscoped substring match resolves to two links.
    await page
      .getByRole("navigation", { name: he.nav.landmark })
      .getByRole("link", { name: he.screens.home.name, exact: true })
      .click();
    await page
      .getByRole("link", { name: he.home.paid.exportToExcel })
      .click();
    await page.waitForURL("**/month/export");

    await expect(question).toContainText(words.from(SATURDAY, 1));
    await expect(question.locator("[data-detail]")).toHaveText(
      dayLabel("2026-08-08"),
    );

    const detail = he.beforeExport.questions.detail;
    await expect(
      page.locator('[data-question="vacationDays"] [data-detail]'),
    ).toHaveText(
      `${dayLabel("2026-08-19")}${detail.separator}${detail.half}`,
    );

    // And the truthful answer now agrees with the month, which is the half the
    // user met: "yes" against a screen that had not noticed the mark warned
    // about the very day they had marked.
    await answerEverything(page, [
      ...AUGUST_AGREES,
      "freeRestDays",
      "vacationDays",
    ]);
    await expect(page.locator("[data-mismatch]")).toHaveCount(0);
  });

  /**
   * Item 21: the current month is exported before its last day, with a warning
   * and not a refusal. Catches the old block coming back — a disabled button
   * once every question is answered — and the warning going missing.
   */
  test("warns about a month that has not ended, and still allows the export", async ({
    page,
  }) => {
    await useHousehold(page, "notended");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    await page.getByRole("button", { name: he.calendar.nextMonth }).click();

    await expect(page.locator("h1")).toContainText(
      he.calendar.monthNames[CURRENT_MONTH - 1],
    );
    await expect(page.locator('[data-warning="monthNotEnded"]')).toContainText(
      he.beforeExport.notEnded.note,
    );

    await answerEverything(page);
    await expect(page.locator("[data-finish]")).toBeEnabled();
  });

  /**
   * **The two gates stay two.** A blockage is not an unanswered question and no
   * answer makes it go away, so a blocked month says what is in the way and
   * says nothing about a count.
   *
   * Scenario: the `openSpell` household's September 2026, where a spell of
   * sickness begun on the 14th was never closed — the state
   * `close-spell.spec.ts` covers, read here only for what the gate says.
   *
   * Expected: the blockage's own sentence, no count anywhere, and the export
   * refused.
   *
   * **What it would catch:** a count drawn beside a button that still refuses.
   * Answer all seven over a blockage and it would read seven of seven while the
   * export stayed disabled, which teaches the user that the count lies — and
   * `0 מתוך 7` beside a block the user cannot answer their way out of is the
   * same error at the other end.
   */
  test("says what blocks a month, and draws no count beside it", async ({
    page,
  }) => {
    await useBlockedHousehold(page, "blocked");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    // Forward to the month the spell is open in: the screen opens on the last
    // month that ended, and an open spell overlaps the month it began in onward.
    await page.getByRole("button", { name: he.calendar.nextMonth }).click();
    await expect(page.locator('[data-block="openSickSpell"]')).toBeVisible();

    await expect(page.getByText(he.beforeExport.finish.blocked)).toBeVisible();
    await expect(page.locator("[data-answered-count]")).toHaveCount(0);
    await expect(page.locator("[data-finish]")).toBeDisabled();

    // And answering every question does not conjure one.
    await answerEverything(page);
    await expect(page.locator("[data-answered-count]")).toHaveCount(0);
    await expect(page.locator("[data-finish]")).toBeDisabled();
  });

  /**
   * An answer that disagrees with what the month recorded is a warning and
   * never a refusal (settled with the user on 2026-09-09). What it must not do
   * is pass in silence: the sentence says where the missing fact is recorded.
   */
  test("warns about an answer that disagrees, and still allows the export", async ({
    page,
  }) => {
    await useHousehold(page, "mismatch");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    await answerEverything(page, AUGUST_AGREES);
    await expect(page.locator("[data-mismatch]")).toHaveCount(0);

    // August records no advance, so "yes" is the disagreement.
    await page
      .locator('[data-question="advanceGranted"]')
      .getByRole("button", { name: he.beforeExport.questions.yes, exact: true })
      .click();

    await expect(page.locator("[data-mismatch]")).toContainText(
      he.beforeExport.questions.advanceGranted.mismatch,
    );
    await expect(page.locator("[data-finish]")).toBeEnabled();
  });
});

test.describe("the confirmations that go with them (items 4 and 15)", () => {
  /**
   * Item 4: the figure, the date it took effect, where it was read from, and a
   * way to correct it — all four in front of the user before every export.
   */
  test("shows the minimum wage with its date and lets it be corrected", async ({
    page,
  }) => {
    await useHousehold(page, "wage");
    await page.goto("/month/export");
    await switchToTestWorker(page);

    const wage = page.locator("[data-wage]");
    // The minimum wage is a rate and keeps its agorot (specs.md item 3).
    await expect(wage).toContainText(formatRate(WAGE_IN_FORCE));
    await expect(wage).toContainText(he.beforeExport.wage.inForceFrom);

    await wage.getByRole("button", { name: he.beforeExport.wage.correct }).click();
    await expect(page.locator("[data-wage-input]")).toBeVisible();
    await page.locator("[data-wage-input]").fill("6300.00");
    await expect(page.locator("[data-wage-input]")).toHaveValue("6300.00");

    await page.screenshot({
      path: "test-results/before-export-wage.png",
      fullPage: true,
    });
  });

  /**
   * Item 3: a salary may never sit below the minimum wage. The demo pays them
   * the 1.4.2025 figure and August 2026 is valued at the 1.4.2026 one, so the
   * screen says the month will be confirmed at the higher figure — before they
   * presses, and not after. What this catches is a month written that pays
   * under its own confirmed minimum, which would look ordinary on the sheet.
   */
  test("says the salary is raised to the minimum wage in force", async ({
    page,
  }) => {
    await useHousehold(page, "raised");
    await page.goto("/month/export");
    await switchToTestWorker(page);

    await expect(page.locator("[data-raised]")).toContainText(
      he.beforeExport.wage.raised(SEEDED_SALARY, WAGE_IN_FORCE, "female"),
    );
    await answerEverything(page, AUGUST_AGREES);
    await page.locator("[data-finish]").click();
    await settled(page);
    await expect(page.locator("[data-confirmed]")).toBeVisible();

    // **`דף המשכורת` says when** — the day of the confirmation just made, in
    // Israel, and nothing on a month nobody confirmed. What this catches is a
    // confirmation that stored no date, or a date printed on every month
    // whether it was confirmed or not.
    await page.goto("/month/payslip?month=2026-08");
    await switchToTestWorker(page);
    await expect(page.locator("[data-confirmed-on]")).toContainText(
      fullDayLabel(TODAY),
    );
    await page.goto("/month/payslip?month=2026-07");
    await switchToTestWorker(page);
    await expect(page.locator("[data-confirmed-on]")).toHaveCount(0);
  });

  /**
   * Item 15: the recuperation day rate is confirmed the way the minimum wage
   * is, in the month the payment falls in and in no other. The days are
   * reported and only the rate is asked.
   */
  test("asks for the recuperation rate in the recuperation month alone", async ({
    page,
  }) => {
    await useHousehold(page, "recuperation");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    // August is not the recuperation month.
    await expect(page.locator("[data-recuperation-rate]")).toHaveCount(0);

    await backTo(page, RECUPERATION_MONTH);
    const panel = page.locator("[data-recuperation-rate]");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(he.beforeExport.recuperation.days);
    // Six days at ₪451.50, offered from the dated-rates table.
    await expect(page.locator("[data-recuperation-input]")).toHaveValue("451.50");
  });

  /**
   * The whole flow, ending where it has to end: the month is confirmed, and the
   * money it was confirmed at is what the month screen draws. This is the wire
   * no unit test can see — a confirmation that wrote nothing would leave every
   * screen looking exactly as it does now.
   */
  /**
   * **The income tax is put to the user before the export, like the minimum
   * wage** (specs.md item 17: it is confirmed before an export and stored with
   * the month). Worked out and written when the export button is pressed, no
   * screen would ever say what it was going to be.
   *
   * August 2026 carries an override of ₪450 on the tax row (`seed.ts`), which
   * is the case that decides what the card must show: an override is what the
   * sheet prints, so a card showing the figure underneath it would put ₪0.00 in
   * front of a file that says ₪450. The ₪450 is the seed's own figure and the
   * -45000 below is that amount in agorot, signed as the closing block signs a
   * withholding.
   *
   * **What it would catch**: the card missing altogether; the card showing the
   * derived figure where an override stands; and the sheet disagreeing with the
   * card it was confirmed from, which is the one failure the family would carry
   * to the tax authority.
   */
  test("shows the income tax it will file, and the sheet says the same", async ({
    page,
  }) => {
    await useHousehold(page, "tax-card");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    // August, the month that has ended, is what the screen opens on.
    await answerEverything(page);

    const card = page.locator("[data-income-tax]");
    await expect(card).toContainText(he.beforeExport.incomeTax.title);
    await expect(card.locator("[data-income-tax-amount]")).toContainText(
      formatAgorot(45000),
    );
    // Named as theirs, because it is: the amount was typed over the row for this
    // month alone.
    await expect(card).toContainText(he.month.actions.incomeTax.from.manual);
    await page.screenshot({
      path: "test-results/before-export-income-tax.png",
      fullPage: true,
    });

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("[data-finish]").click(),
    ]);
    const path = await download.path();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(path);
    const sheet = workbook.worksheets[0]!;
    const amounts: number[] = [];
    sheet.eachRow((row) =>
      row.eachCell((cell) => {
        if (typeof cell.value === "number") amounts.push(cell.value);
      }),
    );
    // The sheet writes shekels, and withholding subtracts (specs.md Part 5).
    expect(amounts).toContain(-450);
  });

  test("confirms the month, and the month screen agrees with what was confirmed", async ({
    page,
  }) => {
    await useHousehold(page, "confirm");
    await page.goto("/month/export");
    await switchToTestWorker(page);
    // July, and every question answered as July records it: nothing at all.
    await backTo(page, RECUPERATION_MONTH);
    await answerEverything(page);

    await page.locator("[data-finish]").click();
    await settled(page);
    await expect(page.locator("[data-confirmed]")).toContainText(
      he.beforeExport.finish.done,
    );
    await page.screenshot({
      path: "test-results/before-export-confirmed.png",
      fullPage: true,
    });

    // And July still pays the recuperation it was confirmed at, from the rate
    // the confirmation stored on the month rather than from the table. Read off
    // the payslip, which is where a month is laid out line by line (specs.md
    // item 5) — the opening screen summarises and draws no recuperation row.
    const { year } = monthOf(TODAY);
    await page.goto(
      `/month/payslip?month=${year}-${String(RECUPERATION_MONTH).padStart(2, "0")}`,
    );
    await switchToTestWorker(page);
    await expect(page.locator('[data-row="recuperation"]')).toContainText(
      formatAgorot(RECUPERATION_PAYMENT),
    );
  });
});

/**
 * Item 4's third thing — **where the figure was read from** — and the one way it
 * can be lost.
 *
 * `confirmMonth` writes the confirmed wage into the dated-rates table, and that
 * table is keyed by `(key, effective_from)`: a write at a date the table already
 * holds *replaces* the row, source and all. So confirming a month at the very
 * figure the fetch put there can overwrite the address it came from with the
 * user's own name for it, and the first export of any month would take the
 * provenance of every later one with it.
 *
 * **Both branches are driven, because "never write" would pass one of them.**
 * Confirming the offered figure must leave the source alone; typing a different
 * one must claim it, since that figure really did come from the user.
 *
 * The expected strings come from `he.ts`, which is not the code under test. The
 * seeded 1.4.2026 row is cited to `שכר_חודשי_להאנה2026.xlsx` → `חודש  4.26`
 * → D6 — the row in force during September 2026 and therefore the one `/settings`
 * draws. **That citation is here and never on the screen**: the row says the
 * fact in words, and a printed path would be a path into a file the application
 * does not hold, reordered by the right-to-left run it sat in.
 */
test.describe("a confirmation keeps where the wage came from (item 4)", () => {
  const SEEDED_SOURCE = he.settings.sourceSaid.familyWorkbook;
  const CONFIRMED_BY_HAND = he.settings.sourceSaid.userConfirmed;

  async function wageSource(page: Page): Promise<string> {
    // The groups all start folded, so the row is in the document and not on the
    // screen until they are opened.
    await openSettingsForTestWorker(page);
    const row = page.locator('[data-setting="minimum-wage"] [data-source]');
    await expect(row).toBeVisible();
    return (await row.textContent()) ?? "";
  }

  test("leaves the source alone when the offered figure is confirmed", async ({
    page,
  }) => {
    await useHousehold(page, "source-kept");

    expect(await wageSource(page)).toContain(SEEDED_SOURCE);

    await page.goto("/month/export");
    await switchToTestWorker(page);
    await answerEverything(page, AUGUST_AGREES);
    await page.locator("[data-finish]").click();
    await settled(page);
    await expect(page.locator("[data-confirmed]")).toBeVisible();

    const after = await wageSource(page);
    expect(after).toContain(SEEDED_SOURCE);
    expect(after).not.toContain(CONFIRMED_BY_HAND);
    // And never the workbook it was read out of: a path into a file the
    // application does not hold is nothing a family can go and look at.
    expect(after).not.toContain(".xlsx");

    await page.screenshot({
      path: "test-results/settings-wage-source.png",
      fullPage: true,
    });
  });

  test("claims the source when a different figure is typed", async ({ page }) => {
    await useHousehold(page, "source-typed");

    await page.goto("/month/export");
    await switchToTestWorker(page);
    const wage = page.locator("[data-wage]");
    await wage.getByRole("button", { name: he.beforeExport.wage.correct }).click();
    await page.locator("[data-wage-input]").fill("6500.00");
    await answerEverything(page, AUGUST_AGREES);
    await page.locator("[data-finish]").click();
    await settled(page);
    await expect(page.locator("[data-confirmed]")).toBeVisible();

    const after = await wageSource(page);
    expect(after).toContain(CONFIRMED_BY_HAND);
    expect(after).not.toContain(SEEDED_SOURCE);
  });
});

/**
 * A failed fetch says so **and says where to look** (the user, 2026-09-23). The
 * sentence already named the cached figure and offered the field; what it did
 * not do was point at the one screen that says which figure that is, from when
 * and out of where.
 *
 * The fetch cannot be made to fail from the browser, so this drives the link's
 * destination rather than the failure: the employment group on `/settings`
 * answers to the `#employment` the sentence links to, and it carries the source
 * the sentence promises. A link into a group that had no source line is exactly
 * the broken promise this asserts against.
 *
 * **The wage row is asserted as a descendant of the linked group and not on its
 * own**, which is what catches the row and the link drifting apart again: the
 * row moved out of the rates group and the link moved with it, and a row found
 * anywhere on the screen would have let either one move alone.
 */
test("the employment group answers the failed-fetch link", async ({ page }) => {
  await useHousehold(page, "rates-anchor");
  await page.goto("/settings#employment");
  await switchToTestWorker(page);
  await openSettingsGroups(page);

  await expect(page.locator('[data-group="employment"]')).toBeVisible();
  // The seeded wage says its source in words; only an address takes `readFrom`
  // and the link beside it, which the national-insurance row below is.
  await expect(
    page.locator(
      '[data-group="employment"] [data-setting="minimum-wage"] [data-source]',
    ),
  ).toContainText(he.settings.sourceSaid.familyWorkbook);
  await expect(
    page.locator('[data-setting="national-insurance"] [data-source]'),
  ).toContainText(he.settings.sourceLink);
});
