import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  openPaymentSections,
  switchToTestWorker,
  useHousehold,
  useToday,
  TEST_WORKER_NAME,
  TODAY,
} from "./household";
import type { ExpiringDocument } from "../src/lib/engine/actionList";
import { he, type Said } from "../src/lib/i18n/he";

/**
 * `/alerts` through the browser (specs.md item 27).
 *
 * **What every assertion rests on.** The `filed` seed is the demo with the
 * test worker's January to April 2026 confirmed and never exported
 * (`seed.ts`), so "January 2026 not yet exported" and the three months after it
 * are warnings on their list, while every later finished month is still a draft
 * and so a blockage (item 27). Nothing below depends on which other entries the
 * day raises: the blockages are counted before and after and compared with
 * themselves.
 */

const SPEC = "filed";
const AUGUST = `${he.calendar.monthNames[7]} 2026`;
const JANUARY = `${he.calendar.monthNames[0]} 2026`;
const FEBRUARY = `${he.calendar.monthNames[1]} 2026`;
const MARCH = `${he.calendar.monthNames[2]} 2026`;
const APRIL = `${he.calendar.monthNames[3]} 2026`;

/** A sentence from `he.ts` as the screen renders it, each part in its own
 * element. */
function text(said: Said): string {
  return said.map((part) => (typeof part === "string" ? part : part.value)).join("");
}

/**
 * The test worker's card for months confirmed and never exported — one card
 * whether it stands for one month or several, since entries of a kind that
 * differ only in the month they are about are drawn as one (item 27). The
 * singular "טרם יוצא" opens the plural "טרם יוצאו" as well, so it finds both.
 */
function notExported(page: Page) {
  return page
    .locator('[data-role="alert"][data-list="warning"]')
    .filter({ hasText: "טרם יוצא" })
    .filter({ hasText: he.placeholder.name });
}

test.describe("the alerts page (specs.md item 27)", () => {
  test("four months not yet exported are one card, and each is marked handled on its own", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "not-now");
    await page.goto("/alerts");
    await expect(page.locator("h1")).toHaveText(he.alerts.title);

    const blockages = page.locator('[data-role="alert"][data-list="blockage"]');
    const blockagesBefore = await blockages.count();
    // A blockage carries no 'not now' (item 27): it cannot be put off.
    for (let i = 0; i < blockagesBefore; i += 1) {
      await expect(
        blockages.nth(i).getByRole("button", { name: he.alerts.notNow }),
      ).toHaveCount(0);
    }

    // The seed's January to April are four months saying one sentence about a
    // different month, so they are one card naming them with one action on it
    // (item 27). Four cards here is the failure this catches.
    const months = notExported(page);
    await expect(months).toHaveCount(1);
    await expect(months.locator('[data-role="alert-title"]')).toContainText(
      text(he.alerts.entry.monthsNotExported(4).title),
    );
    // **One press per month and never one that answers all four**: the gesture
    // removes a month's warning for good (the user, 2026-09-25). Each button is
    // named for its own month, which is what a screen reader and this locator
    // both read.
    for (const month of [JANUARY, FEBRUARY, MARCH, APRIL]) {
      await expect(
        months.getByRole("button", { name: he.alerts.markHandledMonth(month) }),
      ).toHaveCount(1);
    }
    await expect(months.getByRole("button", { name: he.alerts.markHandled, exact: true })).toHaveCount(
      0,
    );
    await expect(months.getByRole("button", { name: he.alerts.notNow })).toHaveCount(0);
    await page.screenshot({ path: "test-results/alerts-before-not-now.png" });

    // January alone leaves, and the card stays over the three still owed.
    await months.getByRole("button", { name: he.alerts.markHandledMonth(JANUARY) }).click();
    await expect(months).toHaveCount(1);
    await expect(months.locator('[data-role="alert-title"]')).toContainText(
      text(he.alerts.entry.monthsNotExported(3).title),
    );
    await expect(
      months.getByRole("button", { name: he.alerts.markHandledMonth(JANUARY) }),
    ).toHaveCount(0);
    await expect(blockages).toHaveCount(blockagesBefore);

    // The last of them takes the card with it, and the one left before it is
    // the plain button a single month has always drawn.
    for (const month of [FEBRUARY, MARCH]) {
      await months.getByRole("button", { name: he.alerts.markHandledMonth(month) }).click();
      await expect(
        months.getByRole("button", { name: he.alerts.markHandledMonth(month) }),
      ).toHaveCount(0);
    }
    await expect(months.locator('[data-role="alert-title"]')).toContainText(
      `${APRIL} טרם יוצא`,
    );
    await months.getByRole("button", { name: he.alerts.markHandled, exact: true }).click();
    await expect(months).toHaveCount(0);
    await expect(blockages).toHaveCount(blockagesBefore);

    // It is remembered, not a state of the page, and records no export.
    await page.reload();
    await expect(notExported(page)).toHaveCount(0);
    for (const month of [JANUARY, FEBRUARY, MARCH, APRIL]) {
      await expect(page.locator('[data-role="handled"]').filter({ hasText: month })).toHaveCount(0);
    }
  });

  /**
   * An entry of more than four months is named by its two ends (item 27).
   *
   * Scenario: the demo household on `/alerts`, whose two workers each have a
   * long run of finished months never confirmed — the state a family that
   * came to the application after a year of employment arrives in.
   *
   * Expected: the note names exactly two months and not every one, they are
   * the ends of a span at least as long as the count the title gives, and the
   * note is a fraction of the length the list was. The count is the title's,
   * so nothing says the same number twice.
   *
   * It reads the two ends off the page and checks them against the count
   * rather than against a figure of its own: the seed's months may move, and
   * an entry naming the wrong two ends is the failure worth catching, not a
   * seed that grew a month.
   *
   * What it would catch: the cap removed, which puts a sixteen-month sentence
   * back on a card four lines tall; and a span built from the array's first
   * and last entries rather than its earliest and latest, which names two
   * months from the middle of the run and reads perfectly.
   */
  /**
   * The bell and the page it opens are not called the same thing (stage 20.6).
   *
   * Scenario: the demo household at 1440, the bell's pill read for its own
   * word and its count, then `/alerts` read for its heading and for what it
   * lists.
   *
   * Expected: the pill says `תזכורות` and the page `התראות`, and the pill's
   * count is the page's warnings — not its warnings plus its blockages. Both
   * counts were already right; under one word the smaller of them read as the
   * page miscounting, which is the only thing this step changed.
   *
   * What it would catch: the word going back to the page's, and — because the
   * count is checked against the page in the same breath — a rename that
   * quietly moved what the bell counts to make the two numbers agree.
   */
  test("gives the bell its own noun, and leaves both counts where they were", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "bell-noun");
    await page.goto("/");

    const pill = page.locator('[data-role="bell"]');
    await expect(pill).toContainText(he.header.bell.name);
    // The page's name is not on the pill — and asserted on the pill rather
    // than on the bar, where the tab strip links to `/alerts` and says it.
    await expect(pill).not.toContainText(he.alerts.title);
    const counted = Number(await pill.locator('[data-row="warnings"]').innerText());

    await page.goto("/alerts");
    await expect(page.locator("h1")).toHaveText(he.alerts.title);
    const warnings = await page
      .locator('[data-role="alert"][data-list="warning"]')
      .count();
    const blockages = await page
      .locator('[data-role="alert"][data-list="blockage"]')
      .count();

    // The bell counts the warnings and nothing else (item 27), so the two
    // numbers differ by exactly what the opening screen is carrying.
    console.log({ counted, warnings, blockages });
    expect(counted).toBe(warnings);
    expect(blockages).toBeGreaterThan(0);
  });

  test("names a long run of months by its two ends and not one by one", async ({ page }) => {
    await useHousehold(page, SPEC, "month-span");
    await page.goto("/alerts");

    const unconfirmed = page
      .locator('[data-role="alert"][data-list="blockage"]')
      .filter({ hasText: "חודשים טרם אושרו" });
    await expect(unconfirmed.first()).toBeVisible();

    /** Every month name a note holds, in the order it holds them. Built from
     *  the twelve names rather than from "a word before a year": the first end
     *  carries the preposition glued to it — "מ־מאי 2025" — so a
     *  whitespace-delimited token there is not a month name. */
    const monthsNamed = (note: string) =>
      [
        ...note.matchAll(new RegExp(`(${he.calendar.monthNames.join("|")}) ([0-9]{4})`, "g")),
      ].map(([, name, year]) => ({
        year: Number(year),
        month: (he.calendar.monthNames as readonly string[]).indexOf(name) + 1,
      }));

    const entries = [];
    for (let at = 0; at < (await unconfirmed.count()); at += 1) {
      const card = unconfirmed.nth(at);
      const title = await card.locator('[data-role="alert-title"]').innerText();
      const note = await card.locator('[data-role="alert-note"]').innerText();
      // The count the entry already gives, which is what says how many months
      // fall between the two ends; the note never repeats it.
      entries.push({ count: Number(/([0-9]+)/.exec(title)?.[1]), title, note });
    }
    console.log(JSON.stringify(entries, null, 1));

    // **Both sides of the threshold, in one household.** Its two workers have
    // runs of different lengths, which is what makes four-against-five
    // assertable here rather than in two tests of one card each.
    const long = entries.filter((entry) => entry.count > 4);
    const short = entries.filter((entry) => entry.count > 1 && entry.count <= 4);
    expect(long.length, JSON.stringify(entries)).toBeGreaterThan(0);

    for (const { count, title, note } of long) {
      const named = monthsNamed(note);
      expect(named, note).toHaveLength(2);
      const [first, last] = named;
      // Inclusive, so a span of one month is 1: the two ends have to be able
      // to hold every month the title counted.
      const span = (last.year - first.year) * 12 + (last.month - first.month) + 1;
      expect(span, `${title} — ${note}`).toBeGreaterThanOrEqual(count);
      // And not a span the count could not have come from: two months picked
      // out of the middle of the run would leave the count stranded outside
      // them, and would otherwise read perfectly.
      expect(span, `${title} — ${note}`).toBeLessThan(count * 2);
      // The length is the whole point of the cap. Sixteen month names run past
      // 190 characters; the sentence around the two ends is under 90.
      expect(note.length, note).toBeLessThan(120);
    }

    // Four or fewer is still named one by one, which is the other half of the
    // rule: the cap is a threshold and not a replacement.
    for (const { count, note } of short) {
      expect(monthsNamed(note), note).toHaveLength(count);
    }

    await unconfirmed.first().screenshot({ path: "test-results/alerts-month-span.png" });
  });

  test("one such month is drawn as one month, in the singular", async ({ page }) => {
    // Ten days into February 2026: of the four the seed confirmed, January
    // alone has ended, so the card stands for one month and says what it always
    // said. It catches the grouping reaching a card that gathers nothing.
    await useHousehold(page, SPEC, "one-month");
    await useToday(page, "2026-02-10");
    await page.goto("/alerts");

    const month = notExported(page);
    await expect(month).toHaveCount(1);
    await expect(month.locator('[data-role="alert-title"]')).toContainText(
      `${JANUARY} טרם יוצא`,
    );
    await expect(month).not.toContainText(FEBRUARY);
    await expect(month).toContainText(text(he.alerts.entry.monthNotExported("").note));
  });

  test("a warning kind switched off in the pop-up is not listed", async ({ page }) => {
    await useHousehold(page, SPEC, "switch");
    await page.goto("/alerts");
    const blockages = page.locator('[data-role="alert"][data-list="blockage"]');
    const anyNotExported = page.locator('[data-role="alert"]').filter({ hasText: "טרם יוצא" });
    await expect(notExported(page)).toHaveCount(1);
    const blockagesBefore = await blockages.count();

    await page.getByRole("button", { name: he.alerts.settingsLink }).click();
    const dialog = page.getByRole("dialog", { name: he.alerts.reminders.title });
    await expect(dialog).toBeVisible();
    // The six kinds item 27 names, plus item 20's standing line about to end,
    // and nothing else — every one on by default.
    const boxes = dialog.getByRole("checkbox");
    await expect(boxes).toHaveCount(7);
    for (let i = 0; i < 7; i += 1) await expect(boxes.nth(i)).toBeChecked();
    // The blockages are named, so one looked for here is explained.
    await expect(dialog.locator('[data-role="always-shown"]')).toHaveText(
      he.alerts.reminders.alwaysShown,
    );

    const box = dialog.getByRole("checkbox", { name: he.alerts.reminders.kinds.monthNotExported });
    await box.uncheck();
    await expect(box).not.toBeChecked();
    await page.screenshot({ path: "test-results/alerts-reminders-dialog.png" });
    await dialog.getByRole("button", { name: he.alerts.reminders.close }).click();
    await expect(dialog).toBeHidden();

    await expect(anyNotExported).toHaveCount(0);
    await expect(blockages).toHaveCount(blockagesBefore);

    // Saved, and not only drawn.
    await page.reload();
    await expect(anyNotExported).toHaveCount(0);
    await page.getByRole("button", { name: he.alerts.settingsLink }).click();
    await expect(
      page
        .getByRole("dialog", { name: he.alerts.reminders.title })
        .getByRole("checkbox", { name: he.alerts.reminders.kinds.monthNotExported }),
    ).not.toBeChecked();
  });

  /**
   * **The boundary item 27 is built on, drawn.** `דורש טיפול` is one list with
   * the blockages sorted above the warnings, and until now nothing marked where
   * one ended and the other began: "this stops the calculation" and "a fee
   * falls due in eighty days" were told apart by the shade of a dot.
   *
   * Scenario: the `filed` household, which raises both kinds at once — its
   * January to April 2026 are confirmed and never exported, so they are
   * warnings, while every later finished month is still a draft and so a
   * blockage. Then every one of the seven warning kinds is switched off through
   * the pop-up, which is the only gesture that empties one group and leaves the
   * other.
   *
   * Expected: two seams in item 27's own order, each over its own group alone;
   * no blockage carrying a tag, which is what the heading now says once for all
   * of them; and, with the warnings gone, no seam at all.
   *
   * **What it would catch.** The two groups drawn under one heading or in the
   * wrong order. A card of one kind listed under the other's seam, which would
   * make the boundary a lie — the one failure that is worse than no boundary. A
   * lone heading left standing over the only group there is, which divides
   * nothing. And the retired tag still drawn on a blockage, saying card by card
   * what the seam above it already said.
   *
   * The counts are the fixture's own, measured before the switch and compared
   * with themselves, as every count in this file is.
   */
  test("marks the boundary between what blocks and what reminds, and retires the tag", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "seam");
    await page.goto("/alerts");

    const blockages = page.locator('[data-role="alert"][data-list="blockage"]');
    const warnings = page.locator('[data-role="alert"][data-list="warning"]');
    const blockagesBefore = await blockages.count();
    expect(blockagesBefore).toBeGreaterThan(0);
    expect(await warnings.count()).toBeGreaterThan(0);

    // Two seams, in the order the list is already sorted in.
    const seams = await page
      .locator("[data-seam]")
      .evaluateAll((nodes) =>
        nodes.map((node) => [node.getAttribute("data-seam"), node.textContent]),
      );
    expect(seams).toEqual([
      ["blockage", he.alerts.seam.blockage],
      ["warning", he.alerts.seam.warning],
    ]);

    // Each seam stands over its own group and no card of the other kind.
    await expect(
      page.locator('[data-group="blockage"] [data-role="alert"]'),
    ).toHaveCount(blockagesBefore);
    await expect(
      page.locator('[data-group="blockage"] [data-role="alert"][data-list="warning"]'),
    ).toHaveCount(0);
    await expect(
      page.locator('[data-group="warning"] [data-role="alert"][data-list="blockage"]'),
    ).toHaveCount(0);

    // The tag no longer repeats the group: a blockage carries none at all.
    await expect(blockages.locator('[data-role="alert-tag"]')).toHaveCount(0);
    for (const tag of await page
      .locator('[data-role="alert-tag"]')
      .allTextContents()) {
      expect(tag).not.toBe(he.alerts.seam.blockage);
      expect(tag).not.toBe(he.alerts.seam.warning);
    }
    await page.screenshot({ path: "test-results/alerts-seam.png", fullPage: true });

    // **With one group empty there is no boundary to draw.** Switching off all
    // seven warning kinds is the only gesture that reaches that state.
    await page.getByRole("button", { name: he.alerts.settingsLink }).click();
    const dialog = page.getByRole("dialog", { name: he.alerts.reminders.title });
    const boxes = dialog.getByRole("checkbox");
    const kinds = await boxes.count();
    for (let i = 0; i < kinds; i += 1) await boxes.nth(i).uncheck();
    await dialog.getByRole("button", { name: he.alerts.reminders.close }).click();
    await expect(dialog).toBeHidden();

    await expect(warnings).toHaveCount(0);
    await expect(blockages).toHaveCount(blockagesBefore);
    await expect(page.locator("[data-seam]")).toHaveCount(0);
  });

  test("a month exported from the reports is listed as handled, and leaves the list", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "handled");
    await page.goto("/alerts");
    const handled = page.locator('[data-role="handled"]').filter({ hasText: "יוצא" });
    const exportedBefore = await handled.count();
    const months = notExported(page);
    await expect(months).toContainText(JANUARY);

    await page.goto("/reports");
    await switchToTestWorker(page);
    const link = page
      .locator('[data-report-month="2026-1"]')
      .getByRole("link", { name: he.reports.previousMonths.excel });
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    await download.path();

    await page.goto("/alerts");
    await expect(handled).toHaveCount(exportedBefore + 1);
    await expect(handled.first()).toContainText(he.placeholder.name);
    // The card is one month shorter: January leaves it and the three behind it
    // stay, which is what a card standing for several months has to do.
    await expect(months).toHaveCount(1);
    await expect(months.locator('[data-role="alert-title"]')).toContainText(
      text(he.alerts.entry.monthsNotExported(3).title),
    );
    await expect(months).not.toContainText(JANUARY);
    await expect(months).toContainText(FEBRUARY);
    // Tall enough for the whole list: the page scrolls inside `<main>`, which a
    // full-page screenshot does not reach.
    await page.setViewportSize({ width: 1280, height: 2600 });
    await page.screenshot({ path: "test-results/alerts-after-export.png" });
  });

  test("with more than four warnings the bell lists four and counts the rest, and follows a dismissal", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "bell");
    await page.goto("/alerts");
    const bell = page.locator('[data-role="bell"]');
    const count = bell.locator('[data-row="warnings"]');
    const warnings = page.locator('[data-role="alert"][data-list="warning"]');
    await expect(notExported(page)).toHaveCount(1);

    // Warnings only: a blockage is the opening screen's, not the bell's.
    const before = await warnings.count();
    expect(before).toBeGreaterThan(5);
    await expect(count).toHaveText(String(before));

    // The bar is the layout's, which a server action refreshes with the page.
    // 'Not now' on the first warning that offers it — an advance — because the
    // gathered card puts its months off one at a time and a month leaving it
    // takes no card off the list.
    const putOff = warnings
      .filter({ has: page.getByRole("button", { name: he.alerts.notNow }) })
      .first();
    const putOffTitle = await putOff.locator('[data-role="alert-title"]').innerText();
    await putOff.getByRole("button", { name: he.alerts.notNow }).click();
    await expect(warnings.filter({ hasText: putOffTitle })).toHaveCount(0);
    await expect(count).toHaveText(String(before - 1));

    // The same figure on another screen. The panel lists the page's first
    // four warnings and counts the rest (item 27).
    const titles = await page
      .locator('[data-role="alert"][data-list="warning"] [data-role="alert-title"]')
      .allInnerTexts();
    await page.goto("/");
    await expect(count).toHaveText(String(before - 1));
    await bell.click();
    const panel = page.locator('[data-role="bell-panel"]');
    await expect(panel).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    expect(await panel.locator('[data-role="bell-entry"]').allInnerTexts()).toEqual(
      titles.slice(0, 4).map((title) => expect.stringContaining(title)),
    );
    await expect(panel.locator('[data-role="bell-more"]')).toHaveText(
      he.alerts.more(before - 1 - 4).map((part) => (typeof part === "string" ? part : part.value)).join(""),
    );
    await page.screenshot({ path: "test-results/alerts-bell-panel-more.png" });
    await panel.getByRole("link", { name: he.header.bell.showAll }).click();
    await expect(page).toHaveURL(/\/alerts$/);
  });

  test("with four warnings or fewer the bell opens a panel listing them", async ({ page }) => {
    await useHousehold(page, SPEC, "panel");
    await page.goto("/alerts");
    const bell = page.locator('[data-role="bell"]');
    const panel = page.locator('[data-role="bell-panel"]');
    const reminders = page.getByRole("dialog", { name: he.alerts.reminders.title });

    // Every unexported month and the seed's advances are what put the demo over
    // four; without them what is left is the few the seed's dates raise.
    await page.getByRole("button", { name: he.alerts.settingsLink }).click();
    for (const kind of ["monthNotExported", "advanceOutstanding"] as const) {
      await reminders
        .getByRole("checkbox", { name: he.alerts.reminders.kinds[kind] })
        .uncheck();
    }
    await reminders.getByRole("button", { name: he.alerts.reminders.close }).click();
    await expect(page.locator('[data-role="alert"]').filter({ hasText: "טרם יוצא" })).toHaveCount(0);
    const titles = await page
      .locator('[data-role="alert"][data-list="warning"] [data-role="alert-title"]')
      .allInnerTexts();
    expect(titles.length).toBeLessThanOrEqual(4);
    await expect(bell.locator('[data-row="warnings"]')).toHaveText(String(titles.length));

    // Opened from another screen, it lists what the page lists, and stays there.
    await page.goto("/");
    await bell.click();
    await expect(panel).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    const entries = panel.locator('[data-role="bell-entry"]');
    await expect(entries).toHaveCount(titles.length);
    // Four or fewer: nothing is left to count.
    await expect(panel.locator('[data-role="bell-more"]')).toHaveCount(0);
    for (const title of titles) await expect(entries.filter({ hasText: title })).toHaveCount(1);
    await page.screenshot({ path: "test-results/alerts-bell-panel.png" });

    // Esc and a press outside close it.
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await bell.click();
    await page.locator("main").click({ position: { x: 5, y: 5 } });
    await expect(panel).toHaveCount(0);

    // Its reminders link opens the same pop-up over the screen. Switching every
    // kind off empties the bell, and the panel says so.
    await bell.click();
    await panel.getByRole("button", { name: he.alerts.settingsLink }).click();
    await expect(reminders).toBeVisible();
    const boxes = reminders.getByRole("checkbox");
    for (let i = 0; i < 7; i += 1) await boxes.nth(i).uncheck();
    await expect(bell.locator('[data-row="warnings"]')).toHaveText("0");
    await reminders.getByRole("button", { name: he.alerts.reminders.close }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(panel).toContainText(he.header.bell.nothing);
    await expect(entries).toHaveCount(0);

    // 'Show all' leads to the page.
    await panel.getByRole("link", { name: he.header.bell.showAll }).click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(panel).toHaveCount(0);
  });
});

test.describe("what a lapsing document costs (specs.md items 26, 28)", () => {
  /** The expiring card's own heading, which is how a card is told from its
   * siblings here; the date it takes does not reach the title. */
  function expiringTitle(document: ExpiringDocument): string {
    return text(he.alerts.entry.documentExpiring(document, "").title);
  }

  /**
   * **One sentence saying what the lapse costs, on the documents where it costs
   * something** (stage 17 step 5). The note has always said what expires and
   * when; a lapsed work visa and a passport with a year and a half on it read
   * the same.
   *
   * Scenario: the demo household on the suite's pinned day of 18.9.2026, whose
   * second worker `seed.ts` gives a visa expiring 15.10.2026, a passport
   * 31.1.2027 and a permit 30.11.2026, and whose insurance was paid 8.1.2026
   * for a year.
   *
   * Expected, derived on paper from those dates and the thresholds
   * `actionList.ts` holds — sixty days for the permit, the visa and the
   * insurance, eighteen months remaining for the passport:
   *
   * - the **visa** warns, 27 days out, and carries the sentence;
   * - the **passport** warns, already inside its eighteen months, and carries
   *   none — nothing has gone wrong yet;
   * - the **permit** is 73 days out and the **insurance** 111, so neither
   *   raises a card at all.
   *
   * So two document cards, one of which says what it costs.
   *
   * **What it would catch.** The sentence drawn on every document, which puts a
   * legal consequence on a passport in order and is the one wording mistake
   * this step could make; the sentence drawn on no card, which is the state
   * before the step; and it reaching cards that are not about a document.
   *
   * **No assertion reads the sentence itself.** Its content is a legal claim
   * sourced from the Authority's procedure and the caregiver-terms page, and a
   * test that pinned the words would make a later correction to them look like
   * a regression.
   */
  test("says it on the visa and not on the passport, and on nothing else", async ({
    page,
  }) => {
    await useHousehold(page, "demo", "lapse-cost");
    await page.goto("/alerts");
    await expect(page.locator("h1")).toHaveText(he.alerts.title);

    // Every card on the page, and whether it carries the line — read in one
    // pass so the question is asked of the whole list and not only of the two
    // cards the test expects to find.
    const cards = await page
      .locator('[data-role="alert"]')
      .evaluateAll((nodes) =>
        nodes.map((node) => ({
          title: node.querySelector('[data-role="alert-title"]')?.textContent ?? "",
          says: node.querySelector('[data-role="alert-consequence"]') !== null,
        })),
      );

    const visa = cards.filter((card) => card.title.includes(expiringTitle("workVisa")));
    const passport = cards.filter((card) =>
      card.title.includes(expiringTitle("passport")),
    );
    expect(visa).toHaveLength(1);
    expect(passport).toHaveLength(1);
    expect(visa[0]!.says).toBe(true);
    expect(passport[0]!.says).toBe(false);

    // And no third card anywhere on the page says it.
    expect(cards.filter((card) => card.says)).toHaveLength(1);

    // The permit and the insurance are 73 and 111 days out, so they are not
    // here to be asked about — which is also what makes the count above exact.
    for (const document of ["employmentPermit", "medicalInsurance"] as const) {
      expect(
        cards.filter((card) => card.title.includes(expiringTitle(document))),
      ).toHaveLength(0);
    }

    // The card itself and not the page: the one thing this step changed is
    // four lines tall, and a full page of a list it sits low in shows none of
    // it.
    await page
      .locator('[data-role="alert"]')
      .filter({ hasText: expiringTitle("workVisa") })
      .screenshot({ path: "test-results/alerts-lapse-cost.png" });
  });
});

test.describe("the opening screen's blocker strip (specs.md item 27)", () => {
  test("leads with the first four blockages /alerts lists, counts the rest, and no warning", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "strip");

    await page.goto("/alerts");
    const listed = await page
      .locator('[data-role="alert"][data-list="blockage"] [data-role="alert-title"]')
      .allInnerTexts();
    // The seed records national insurance for January–March 2026 only
    // (`seed.ts`, month 4), so from July 2026 the test worker's second quarter
    // is owed — and it is listed after the first worker's four or more.
    const quarter = `${he.calendar.monthNames[3]} 2026 – ${he.calendar.monthNames[5]} 2026`;
    const words = he.alerts.entry.nationalInsurance(quarter);
    const owed = page
      .locator('[data-role="alert"][data-list="blockage"]')
      .filter({ hasText: words.title.join("") })
      .filter({ hasText: he.placeholder.name })
      .filter({ hasText: quarter });
    await expect(owed).toHaveCount(1);
    expect(listed.length).toBeGreaterThan(4);

    await page.goto("/");
    const strip = page.locator('[data-role="blocker"]');
    await expect(strip.first()).toBeVisible();
    expect(await strip.locator('[data-role="blocker-title"]').allInnerTexts()).toEqual(
      listed.slice(0, 4),
    );
    // A month not yet exported is the bell's, not the strip's.
    await expect(strip.filter({ hasText: "טרם יוצא" })).toHaveCount(0);
    await expect(page.locator('[data-role="blockers-more"]')).toContainText(
      String(listed.length - 4),
    );
    await page.screenshot({ path: "test-results/home-blocker-strip.png" });

    // A card leads where its entry on the page does — address and query alike,
    // since an action now carries what the entry is about (item 27). Compared as
    // text and not as a pattern: `?` and `&` are regex characters, and a href
    // read off the page and fed to `RegExp` matches a URL it does not equal.
    const first = strip.first().getByRole("link").first();
    const href = await first.getAttribute("href");
    await first.click();
    await expect(page).toHaveURL(
      (url) => `${url.pathname}${url.search}` === href,
    );

    // "Show all" leads to the page, where the rest are.
    await page.goto("/");
    await page
      .locator('[data-role="blockers-more"]')
      .getByRole("link", { name: he.header.bell.showAll })
      .click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(owed).toHaveCount(1);
  });

  /**
   * At one column the strip is the first blockage and a count (item 27).
   *
   * Scenario: the same household, whose `/alerts` lists more than four
   * blockages, read at 390×844 and then at 1280 without reloading.
   *
   * Expected: one card drawn at 390 and four at 1280, and the count beside it
   * is every blockage past the one drawn — so the two widths name the same
   * total between them. Four cards are about 280px of a phone's 844, and the
   * calendar the screen exists to show starts below them.
   *
   * What it would catch: the fold decided in JavaScript off a measured width,
   * which draws four and collapses to one on hydration; and either count left
   * behind when the other changes, which is how a strip comes to say "ועוד 3"
   * above three cards it is already showing.
   */
  test("folds to the first blockage at one column, and counts the rest", async ({ page }) => {
    await useHousehold(page, SPEC, "strip-folded");

    await page.goto("/alerts");
    const blockages = await page
      .locator('[data-role="alert"][data-list="blockage"] [data-role="alert-title"]')
      .allInnerTexts();
    expect(blockages.length).toBeGreaterThan(4);

    await page.goto("/");
    const cards = page.locator('[data-role="blocker"]');
    const folded = page.locator('[data-role="blockers-more-folded"]');
    const wide = page.locator('[data-role="blockers-more"]');

    // Visible and not present: both counts are in the markup at both widths,
    // which is the whole point — the fold is CSS and nothing re-renders.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(cards.first()).toBeVisible();
    expect(await cards.evaluateAll((all) => all.filter((el) => el.checkVisibility()).length)).toBe(1);
    await expect(folded).toBeVisible();
    await expect(wide).toBeHidden();
    // The one card drawn is the first of the four, and the count is everything
    // behind it: 1 + the count = every blockage the page lists.
    expect(await cards.first().locator('[data-role="blocker-title"]').innerText()).toBe(
      blockages[0],
    );
    await expect(folded).toContainText(String(blockages.length - 1));
    await page.screenshot({ path: "test-results/home-blocker-strip-folded.png" });

    // **The month the screen exists to show begins inside the first screen.**
    // `[data-season]` is the band the calendar is drawn under
    // (`home-screen.spec.ts`). Measured and not merely "visible": four cards
    // stack to about 280px on a 390px column, which is a third of the phone's
    // height spent before the calendar starts.
    const calendarTop = await page
      .locator("[data-season]")
      .first()
      .evaluate((el) => el.getBoundingClientRect().top);
    console.log("calendar top at 390px:", calendarTop);
    expect(calendarTop).toBeLessThan(844);

    await page.setViewportSize({ width: 1280, height: 900 });
    expect(await cards.evaluateAll((all) => all.filter((el) => el.checkVisibility()).length)).toBe(4);
    await expect(wide).toBeVisible();
    await expect(folded).toBeHidden();
    await expect(wide).toContainText(String(blockages.length - 4));
  });
});

test.describe("the national-insurance quarter, paid through the payments screen (specs.md items 19, 27)", () => {
  // The seed covers January–March 2026 and nothing after (`seed.ts`, month 4),
  // so April–June is owed from July 2026, the month after that quarter ended —
  // which the suite's September day is past.
  test("recording April–June takes that quarter off /alerts and the opening screen", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "quarter");
    const quarter = `${he.calendar.monthNames[3]} 2026 – ${he.calendar.monthNames[5]} 2026`;
    const blockages = page.locator('[data-role="alert"][data-list="blockage"]');
    const owed = blockages
      .filter({ hasText: he.alerts.entry.nationalInsurance(quarter).title.join("") })
      .filter({ hasText: he.placeholder.name })
      .filter({ hasText: quarter });

    await page.goto("/alerts");
    await expect(owed).toHaveCount(1);
    const before = await blockages.count();

    // Recorded in today's month with the quarter chosen by hand, so the test
    // does not rest on which quarter the form offers in that month.
    await page.goto("/payments");
    await switchToTestWorker(page);
    await openPaymentSections(page);
    const words = he.month.actions.thirdParty;
    const group = page.locator('[data-group="thirdParty"]');
    const kind = he.sheet.thirdParty.nationalInsurance;
    await group.getByRole("button", { name: words.add, exact: true }).click();
    await group.getByRole("button", { name: kind, exact: true }).click();
    await group.getByLabel(words.amount).fill("1200");
    await group.getByLabel(words.periodFrom).selectOption("2026-04");
    await group.getByLabel(words.periodTo).selectOption("2026-06");
    await group.getByLabel(words.paidOn).fill(TODAY);
    await group.getByRole("button", { name: words.submit, exact: true }).click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(group.getByText(kind, { exact: true }).first()).toBeVisible();

    // Off the page, and only that one entry.
    await page.goto("/alerts");
    await expect(owed).toHaveCount(0);
    await expect(blockages).toHaveCount(before - 1);
    const listed = await page
      .locator('[data-role="alert"][data-list="blockage"] [data-role="alert-title"]')
      .allInnerTexts();

    // The opening screen reads the same shorter list.
    await page.goto("/");
    const strip = page.locator('[data-role="blocker"]');
    await expect(strip.first()).toBeVisible();
    // The first worker owes the same quarter, so the card is found by both.
    await expect(
      strip.filter({ hasText: quarter }).filter({ hasText: he.placeholder.name }),
    ).toHaveCount(0);
    expect(await strip.locator('[data-role="blocker-title"]').allInnerTexts()).toEqual(
      listed.slice(0, 4),
    );
    if (listed.length > 4) {
      await expect(page.locator('[data-role="blockers-more"]')).toContainText(
        String(listed.length - 4),
      );
    } else {
      await expect(page.locator('[data-role="blockers-more"]')).toHaveCount(0);
    }
    await page.screenshot({ path: "test-results/home-after-quarter-paid.png" });
  });
});

test.describe("a finished month never confirmed (specs.md item 27)", () => {
  /**
   * **And `/דוחות` has no file to hand over for it** (specs.md items 4, 17).
   * The route refuses such a month, so the list offers the confirmation instead.
   * A list linking straight to the file address would ask none of item 18's
   * questions and stand the blockage beside a month the family had already
   * filed.
   *
   * **What it would catch**: the file link coming back for an unconfirmed month;
   * and a download of it clearing the alert.
   */
  test("is a blockage, and the reports offer the confirmation rather than a file", async ({ page }) => {
    // The demo confirms none of its months (`seed.ts`), so August 2026 — ended
    // by the suite's day — is a draft.
    await useHousehold(page, "demo", "unconfirmed");
    // Every month of theirs is a draft, so the blockage is one card naming them
    // all, August among them (item 27's grouping).
    const unconfirmed = page
      .locator('[data-role="alert"][data-list="blockage"]')
      .filter({ hasText: "טרם אושר" })
      .filter({ hasText: he.placeholder.name });

    await page.goto("/alerts");
    await expect(unconfirmed).toHaveCount(1);
    await expect(unconfirmed).toContainText(AUGUST);
    await expect(notExported(page)).toHaveCount(0);
    await expect(
      unconfirmed.getByRole("link", { name: he.alerts.entry.monthsUnconfirmed(0, "").action }),
      // Their list of months, where several are confirmed at once (item 18),
      // and not one month's export screen: the entry names them all.
    ).toHaveAttribute("href", /^\/workers\/.+#months$/);

    await page.goto("/reports");
    await switchToTestWorker(page);
    const august = page.locator('[data-report-month="2026-8"]');
    await expect(
      august.getByRole("link", { name: he.reports.previousMonths.excel }),
    ).toHaveCount(0);
    await expect(august.locator("[data-confirm-month]")).toHaveAttribute(
      "href",
      "/month/export?month=2026-08",
    );

    await page.goto("/alerts");
    await expect(unconfirmed).toHaveCount(1);
    await expect(unconfirmed).toContainText(AUGUST);
    await expect(notExported(page)).toHaveCount(0);
    await page.screenshot({ path: "test-results/alerts-unconfirmed-no-file.png" });
  });
});

test.describe("an account with nothing outstanding (build_plan.md stage 6, done when)", () => {
  test("a worker added this month with her holidays chosen leaves the opening screen with no blockage", async ({
    page,
  }) => {
    // `empty` is the seed of a new account (`src/lib/store.ts`).
    await useHousehold(page, "empty", "nothing-owed");

    // Employed from the first of this month: no quarter has ended since, no
    // recuperation is owed in the first year, and nothing is exported yet. The
    // salary is April 2026's minimum wage, as in `add-worker.spec.ts`.
    await page.goto("/workers/new");
    await page.locator('[data-field="name"]').fill("מריה דה לה קרוס");
    // The step will not be left without a country: it decides their holiday list
    // and the select opens on nothing (`add-worker.spec.ts`).
    await page.locator('[data-field="country"]').selectOption("PH");
    await page.locator('[data-role="add-worker-next"]').click();
    await expect(page.getByRole("heading", { name: he.addWorker.when.title })).toBeVisible();
    await page.locator('[data-field="employedSince"]').fill(`${TODAY.slice(0, 7)}-01`);
    await page.locator('[data-role="add-worker-next"]').click();
    await expect(page.getByRole("heading", { name: he.addWorker.pay.title })).toBeVisible();
    await page.locator('[data-field="baseMonthlySalary"]').fill("6443.85");
    await page.locator('[data-role="add-worker-next"]').click();
    await page.locator('[data-role="add-worker-finish"]').click();
    await expect(page).toHaveURL(/\/workers\/[0-9a-f-]+$/);

    // The one blockage a new worker does carry: this year's holidays.
    await page.goto("/");
    await expect(
      page.locator('[data-role="blocker"]').filter({
        hasText: he.alerts.entry
          .holidaysUnchosen(Number(TODAY.slice(0, 4)), "", "")
          .title.map((part) => (typeof part === "string" ? part : part.value))
          .join(""),
      }),
    ).toHaveCount(1);

    // Chosen through the picker, one candidate at a time until the year is whole.
    await page.goto("/settings/holidays");
    const state = page.locator("[data-quota-state]");
    const unchosen = page.locator('[data-holiday][data-chosen="false"]');
    const candidates = await unchosen.evaluateAll((rows) =>
      rows.map((row) => row.getAttribute("data-holiday")!),
    );
    for (const date of candidates) {
      if ((await state.getAttribute("data-quota-state")) === "complete") break;
      await page.locator(`[data-holiday="${date}"]`).getByRole("checkbox").click();
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    }
    await expect(state).toHaveAttribute("data-quota-state", "complete");

    await page.goto("/");
    await expect(page.locator('[data-role="empty-household"]')).toHaveCount(0);
    await expect(page.locator('[data-role="blocker"]')).toHaveCount(0);
    await expect(page.getByRole("heading", { name: he.status.needsAttention })).toHaveCount(0);

    // **The third household of F52's outline rule, asserted where it exists**
    // (run 8's R8.5). `home-screen.spec.ts` covers the two the seeds can draw
    // — a strip leading and a refusal leading — and this is the third: with
    // neither of those on screen the month itself is what a reader meets, so it
    // carries the `h1`. Rebuilding this household in that file to say so would
    // be this whole wizard again for two assertions.
    const headings = page.locator("h1, h2, h3");
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await headings.first().evaluate((el) => el.tagName)).toBe("H1");
    await page.screenshot({ path: "test-results/home-nothing-outstanding.png" });

    await page.goto("/alerts");
    await expect(page.locator("h1")).toHaveText(he.alerts.title);
    await expect(page.locator('[data-role="alert"][data-list="blockage"]')).toHaveCount(0);
  });
});

test.describe("the December that closes a year (specs.md item 7)", () => {
  // Expected by hand from item 7, not read off the screen: a worker employed
  // from 1 December 2026 is in their first calendar year, which accrues fourteen
  // days a year, so December alone accrues 14 ÷ 12 = 1.1667 days — fewer than
  // seven, so that is what the law asks them to have taken, and they took none.
  // It is a warning and never a blockage: item 7 says it without pressing the
  // point, and item 27 puts it in the bell.
  test("warns of the vacation a worker added that month has not taken", async ({ page }) => {
    await useHousehold(page, "empty", "december-vacation");
    await useToday(page, "2026-12-10");

    await page.goto("/workers/new");
    await page.locator('[data-field="name"]').fill("מריה דה לה קרוס");
    // The step will not be left without a country: it decides their holiday list
    // and the select opens on nothing (`add-worker.spec.ts`).
    await page.locator('[data-field="country"]').selectOption("PH");
    await page.locator('[data-role="add-worker-next"]').click();
    await expect(page.getByRole("heading", { name: he.addWorker.when.title })).toBeVisible();
    await page.locator('[data-field="employedSince"]').fill("2026-12-01");
    await page.locator('[data-role="add-worker-next"]').click();
    await expect(page.getByRole("heading", { name: he.addWorker.pay.title })).toBeVisible();
    await page.locator('[data-field="baseMonthlySalary"]').fill("6443.85");
    await page.locator('[data-role="add-worker-next"]').click();
    await page.locator('[data-role="add-worker-finish"]').click();
    await expect(page).toHaveURL(/\/workers\/[0-9a-f-]+$/);

    const title = he.alerts.entry
      .vacationUnderSeven(2026, "0", "1.17")
      .title.map((part) => (typeof part === "string" ? part : part.value))
      .join("");
    await page.goto("/alerts");
    await expect(
      page.locator('[data-role="alert"][data-list="warning"]').filter({ hasText: title }),
    ).toHaveCount(1);
    await expect(
      page.locator('[data-role="alert"][data-list="blockage"]').filter({ hasText: title }),
    ).toHaveCount(0);
  });
});

test.describe("an alert's action lands on the control that settles it (specs.md item 27)", () => {
  /**
   * The quarter an alert's own note names, as the two month selects spell it.
   *
   * **Read off the card and never worked out here** (`CLAUDE.md` rule 11): the
   * expectation for the form is the sentence the user just read, so a hand-off
   * that carries some other quarter fails rather than agreeing with itself. The
   * note is the only line on a card that names two months with a dash between
   * them (`coveredMonthsLabel`).
   */
  async function quarterOnCard(card: Locator): Promise<{ from: string; to: string }> {
    const names = he.calendar.monthNames.join("|");
    const said = new RegExp(`(${names}) ([0-9]{4}) – (${names}) ([0-9]{4})`).exec(
      await card.innerText(),
    );
    expect(said, "the card names a quarter").not.toBeNull();
    const [, fromMonth, fromYear, toMonth, toYear] = said as RegExpExecArray;
    const option = (month: string, year: string) =>
      `${year}-${String(
        he.calendar.monthNames.findIndex((name) => name === month) + 1,
      ).padStart(2, "0")}`;
    return {
      from: option(fromMonth, fromYear),
      to: option(toMonth, toYear),
    };
  }

  /**
   * **The user's own complaint, written as a test.** Pressing `לרשום תשלום` on a
   * quarter in arrears used to reach a bare `/payments`: every group folded,
   * whichever worker the switcher was on, and the form offering the quarter that
   * had just ended rather than the unpaid one — so marking a quarter paid was
   * eight steps, and the alert read as one that could not be cleared.
   *
   * It fails the day the hand-off carries the wrong worker, the wrong kind or
   * the wrong quarter, and the payment lands against months nobody owed.
   */
  test("a national-insurance quarter arrives at its worker, its group and its own months", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "hand-off");
    await page.goto("/alerts");

    // The test worker's, named, and not whichever card is first: both workers
    // owe the same quarter in this seed.
    const owed = page
      .locator('[data-role="alert"][data-list="blockage"]')
      .filter({ hasText: he.alerts.entry.nationalInsurance("").title.join("") })
      .filter({ hasText: he.placeholder.name });
    await expect(owed).toHaveCount(1);
    const quarter = await quarterOnCard(owed);

    // The screen opens on the first worker, and nothing below steps the
    // switcher: that the bar comes to say the test worker's name is the first
    // half of what is being proved.
    const action = owed.getByRole("link", {
      name: he.alerts.entry.nationalInsurance("").action,
    });
    const carried = await action.getAttribute("href");
    await action.click();
    await expect(page).toHaveURL(/\/payments\?/);
    await expect(
      page.getByRole("group", { name: he.header.workerSwitcher.showing }),
    ).toContainText(TEST_WORKER_NAME);

    // The one group they pressed for, and the five others left as they were —
    // an arrival that unfolds the card entire is the screen it replaced.
    const open = page.locator('[data-group] h2 button[aria-expanded="true"]');
    await expect(open).toHaveCount(1);
    const group = page.locator('[data-group="thirdParty"]');
    await expect(group.locator("h2 button[aria-expanded]")).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    const words = he.month.actions.thirdParty;
    const kind = he.sheet.thirdParty.nationalInsurance;
    await expect(
      group.getByRole("button", { name: kind, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    // The quarter the card named, and not the one this month would be offered:
    // the family is more than a quarter behind, which is why the entry exists.
    await expect(group.getByLabel(words.periodFrom)).toHaveValue(quarter.from);
    await expect(group.getByLabel(words.periodTo)).toHaveValue(quarter.to);
    await page.screenshot({ path: "test-results/payments-quarter-carried.png" });

    // Which leaves the amount and the day it was paid to type.
    await group.getByLabel(words.amount).fill("1200");
    await group.getByLabel(words.paidOn).fill(TODAY);
    await group.getByRole("button", { name: words.submit, exact: true }).click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(group.getByText(kind, { exact: true }).first()).toBeVisible();

    // And the entry is gone from the list the user came from — the assertion
    // that says the payment landed against the months the alert was about.
    await page.goto("/alerts");
    await expect(owed).toHaveCount(0);

    // **The same link again reaches the payment itself** (specs.md items 16, 27):
    // the month records that kind now, so the panel opens over that row rather
    // than offering a second one the sheet has no line for — and since the
    // quarter is already inside the period it covers, the period is unchanged.
    // One row, still.
    await page.goto(carried as string);
    await expect(group.locator("h2 button[aria-expanded]")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(group.getByLabel(words.periodFrom)).toHaveValue(quarter.from);
    await expect(group.getByLabel(words.periodTo)).toHaveValue(quarter.to);
    await expect(
      group.getByRole("button", { name: kind, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    // לשמור and not לרשום: a correction to the row that is there, which is
    // what says the press reached the payment and not a second one.
    await expect(
      group.getByRole("button", { name: words.save, exact: true }),
    ).toBeVisible();
  });

  /** Stepping the month must let go of the arrival, or the panel reopens over a
   * quarter the user has already left and the screen cannot be got out of. */
  test("the carried request is spent on arrival and does not follow a month step", async ({
    page,
  }) => {
    await useHousehold(page, SPEC, "hand-off-spent");
    await page.goto("/alerts");
    await page
      .locator('[data-role="alert"][data-list="blockage"]')
      .filter({ hasText: he.alerts.entry.nationalInsurance("").title.join("") })
      .filter({ hasText: he.placeholder.name })
      .getByRole("link", { name: he.alerts.entry.nationalInsurance("").action })
      .click();

    const words = he.month.actions.thirdParty;
    const group = page.locator('[data-group="thirdParty"]');
    await expect(group.getByLabel(words.periodFrom)).toBeVisible();

    // Back a month and the panel is shut: the group stays unfolded, as every
    // unfolded group does across a month step, and offers to record rather than
    // pre-filling anything.
    await page.getByRole("button", { name: he.calendar.previousMonth }).click();
    await expect(group.getByLabel(words.periodFrom)).toHaveCount(0);
    await expect(
      group.getByRole("button", { name: words.add, exact: true }),
    ).toBeVisible();
  });
});

/**
 * **A family several quarters behind, which is the only reason the entry
 * exists** (specs.md items 16, 27).
 *
 * The known case is a household of **one** worker whose months begin in May
 * 2025 and which has settled no quarter since — so on the suite's September 2026
 * day the list carries several, which is the shape the demo household never
 * reaches. The sheet holds one row per kind per month, so every press after the
 * first widens the row the first one made rather than asking for a row the sheet
 * has no line for.
 */
test.describe("several national-insurance quarters, caught up in one month (specs.md items 16, 27)", () => {
  const SPEC_KNOWN = "known";
  const action = he.alerts.entry.nationalInsurance("").action;

  /** Every unpaid quarter on the page, oldest first — the order item 27 draws
   * them in. */
  function quarters(page: Page) {
    return page
      .locator('[data-role="alert"]')
      .filter({ hasText: he.alerts.entry.nationalInsurance("").title.join("") });
  }

  /** The quarter one card names, as the month selects spell it. Read off the
   * card and never worked out here (`CLAUDE.md` rule 11). */
  async function namedOn(card: Locator): Promise<{ from: string; to: string }> {
    const names = he.calendar.monthNames.join("|");
    const said = new RegExp(`(${names}) ([0-9]{4}) – (${names}) ([0-9]{4})`).exec(
      await card.innerText(),
    );
    expect(said, "the card names a quarter").not.toBeNull();
    const [, fromMonth, fromYear, toMonth, toYear] = said as RegExpExecArray;
    const option = (month: string, year: string) =>
      `${year}-${String(
        he.calendar.monthNames.findIndex((name) => name === month) + 1,
      ).padStart(2, "0")}`;
    return { from: option(fromMonth, fromYear), to: option(toMonth, toYear) };
  }

  const words = he.month.actions.thirdParty;

  test("the second press widens the one row the sheet holds, and both cards leave", async ({
    page,
  }) => {
    await useHousehold(page, SPEC_KNOWN, "catch-up");
    await page.goto("/alerts");

    const owed = quarters(page);
    const count = await owed.count();
    // The fixture is only interesting while it is behind; a seed that has caught
    // up would pass this test having tested nothing.
    expect(count).toBeGreaterThan(1);
    const oldest = await namedOn(owed.nth(0));
    const next = await namedOn(owed.nth(1));

    // The first press is the one that already worked.
    await owed.nth(0).getByRole("link", { name: action }).click();
    const group = page.locator('[data-group="thirdParty"]');
    await expect(group.getByLabel(words.periodFrom)).toHaveValue(oldest.from);
    await expect(group.getByLabel(words.periodTo)).toHaveValue(oldest.to);
    await group.getByLabel(words.amount).fill("900");
    await group.getByLabel(words.paidOn).fill(TODAY);
    await group.getByRole("button", { name: words.submit, exact: true }).click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

    // **And the second press is the whole of this test.** It used to reach a
    // screen with no panel and no ביטוח לאומי chip anywhere — four cards, four
    // dead ends, which read as an alert that cannot be cleared. It now opens
    // over the row just recorded, with that row's period widened to take in the
    // quarter pressed and its amount in the field to be summed.
    await page.goto("/alerts");
    await expect(quarters(page)).toHaveCount(count - 1);
    await quarters(page).nth(0).getByRole("link", { name: action }).click();
    await expect(group.getByLabel(words.periodFrom)).toHaveValue(oldest.from);
    await expect(group.getByLabel(words.periodTo)).toHaveValue(next.to);
    // The 900 typed a moment ago, as `לתקן` has always shown a stored amount —
    // formatted, so this asks that the figure is there and not how it is
    // written.
    expect(await group.getByLabel(words.amount).inputValue()).toContain("900");
    await expect(group.getByLabel(words.paidOn)).toHaveValue(TODAY);
    await page.screenshot({ path: "test-results/payments-quarter-widened.png" });

    // Saved as a correction to that row, and the sheet still holds one of them.
    await group.getByLabel(words.amount).fill("1800");
    await group.getByRole("button", { name: words.save, exact: true }).click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    // One row and not two: the second quarter widened this one (item 16).
    // `exact` keeps the group's own lead sentence, which names the kind among
    // others, out of the count.
    await expect(
      group.getByText(he.sheet.thirdParty.nationalInsurance, { exact: true }),
    ).toHaveCount(1);

    // Both quarters gone, and only those two.
    await page.goto("/alerts");
    await expect(quarters(page)).toHaveCount(count - 2);
  });

  test("a quarter that does not adjoin the row says where the payment belongs", async ({
    page,
  }) => {
    await useHousehold(page, SPEC_KNOWN, "catch-up-gap");
    await page.goto("/alerts");
    const owed = quarters(page);
    // Three or the gap cannot be left: the press skips the quarter between.
    expect(await owed.count()).toBeGreaterThan(2);

    await owed.nth(0).getByRole("link", { name: action }).click();
    const group = page.locator('[data-group="thirdParty"]');
    await group.getByLabel(words.amount).fill("900");
    await group.getByLabel(words.paidOn).fill(TODAY);
    await group.getByRole("button", { name: words.submit, exact: true }).click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

    // Skipping one leaves a gap, and a widened period would claim the quarter in
    // it — which another month's row claims. So no panel, and a sentence saying
    // the payment is filed under the month it was paid in.
    await page.goto("/alerts");
    await quarters(page).nth(1).getByRole("link", { name: action }).click();
    await expect(group.getByText(words.elsewhere)).toBeVisible();
    await expect(group.getByLabel(words.periodFrom)).toHaveCount(0);
    await page.screenshot({ path: "test-results/payments-quarter-elsewhere.png" });
  });
});

/**
 * **A quarter the family paid before they had the application** (specs.md item
 * 27). The known case is one worker whose months begin in May 2025 and which has
 * settled no quarter since, so the list carries several — every one but the one
 * that ended last offering to be marked as handled.
 */
test.describe("an old national-insurance quarter is closed without a payment (specs.md item 27)", () => {
  test("every quarter but the one that ended last offers it, and pressing it closes that one for good", async ({
    page,
  }) => {
    await useHousehold(page, "known", "closed");
    await page.goto("/alerts");

    const owed = page
      .locator('[data-role="alert"]')
      .filter({ hasText: he.alerts.entry.nationalInsurance("").title.join("") });
    const count = await owed.count();
    expect(count).toBeGreaterThan(1);

    // **The last of them is the one that ended last**, since the page draws them
    // oldest first (item 27's order) — so it is the one with no such button, and
    // every one above it has one. Read off the page rather than worked out here.
    const marks = owed.getByRole("button", { name: he.alerts.markHandled, exact: true });
    await expect(marks).toHaveCount(count - 1);
    await expect(
      owed.nth(count - 1).getByRole("button", { name: he.alerts.markHandled, exact: true }),
    ).toHaveCount(0);
    await page.screenshot({ path: "test-results/alerts-quarter-mark-handled.png" });

    // The oldest card's own address names the quarter it is about, so this says
    // the quarter pressed is the one that left — not merely that the list is a
    // card shorter.
    const addressOfOldest = () =>
      owed
        .nth(0)
        .getByRole("link", { name: he.alerts.entry.nationalInsurance("").action })
        .getAttribute("href");
    const closing = await addressOfOldest();
    await marks.first().click();
    await expect(owed).toHaveCount(count - 1);
    expect(await addressOfOldest()).not.toBe(closing);

    // **Remembered and not a state of the page**, and it records no payment: the
    // whole point is that the family has no figure for it.
    await page.reload();
    await expect(owed).toHaveCount(count - 1);
    await expect(page.locator('[data-role="handled"]')).toHaveCount(0);

    await page.goto("/payments");
    const group = page.locator('[data-group="thirdParty"]');
    await group.locator("h2 button[aria-expanded]").click();
    await expect(group.getByText(he.month.actions.thirdParty.empty)).toBeVisible();
  });
});
