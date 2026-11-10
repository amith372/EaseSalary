import { expect, test, type Page } from "@playwright/test";
import { useHousehold, switchToTestWorker, TODAY } from "./household";
import { SATURDAY, addMonths, monthOf } from "../src/lib/dates";
import { monthLabel } from "../src/lib/dateLabels";
import { he } from "../src/lib/i18n/he";

/**
 * Part 5's four states of a month, driven through the interface end to end —
 * `דף העובד`'s badges, and the chip on `העובדות`.
 *
 * **The states are not assertable from the engine alone**, which is why this is
 * a browser spec and not a unit test: `monthState` is checked against Part 5's
 * sentences in `src/lib/engine/monthState.test.ts`, and the store's stamping
 * rule in `repository.test.ts`, but neither can show that *confirming* a month
 * through the pre-export screen and *pressing the download button* move it
 * through those states while editing it afterwards sends it back. That wiring —
 * three screens and a store — is where it breaks.
 *
 * **What this would catch**, and each has a way of looking entirely plausible:
 * a month that reads as corrected the moment it is filed, because the
 * confirmation and the store's own stamp come off two clocks a millisecond
 * apart; a download counted as an edit, which would report every exported month
 * as corrected; and a correction to an exported month that goes on reporting
 * itself as exported, which is criterion 13's chain left standing on a file
 * nobody would know to produce again.
 *
 * The worker is named and never taken as whichever comes first
 * (`build_plan.md`): `worker-2` carries the ordinary terms.
 */

const WORKER = "worker-2";

/** The last month that has ended, which is the only one that can be confirmed
 * (criterion 21). Read off the clock, so the spec is not pinned to a month. */
function endedMonth() {
  return addMonths(monthOf(TODAY), -1);
}

function param(month: { year: number; month: number }): string {
  return `${month.year}-${String(month.month).padStart(2, "0")}`;
}

/** The badge on that month's row of their page, by the month it belongs to. */
function badge(page: Page, month: { year: number; month: number }) {
  return page.locator(`[data-month="${param(month)}"] [data-state]`);
}

/** Answer every pre-export question with "no", which is what the demo's ended
 * month is true of except the holiday it records as worked. */
async function answerEverything(page: Page): Promise<void> {
  const questions = page.locator("[data-question]");
  const count = await questions.count();
  for (let index = 0; index < count; index += 1) {
    const row = questions.nth(index);
    const key = await row.getAttribute("data-question");
    await row
      .getByRole("button", {
        name:
          key === "holidaysWorked"
            ? he.beforeExport.questions.yes
            : he.beforeExport.questions.no,
        exact: true,
      })
      .click();
  }
}

test.describe("a month moves through its four states (specs.md Part 5)", () => {
  test("is a draft, becomes exported, and says so again after a correction", async ({
    page,
  }) => {
    await useHousehold(page, "states", "lifecycle");
    const month = endedMonth();

    // **Draft.** The seed records facts and confirms nothing, which is what a
    // month the user has not yet taken through the export conversation is.
    await page.goto(`/workers/${WORKER}`);
    await expect(badge(page, month)).toHaveAttribute("data-state", "draft");
    await expect(badge(page, month)).toHaveText(
      he.workers.profile.months.state.draft,
    );

    // **The gesture: the month is confirmed and a file is produced from it.**
    // The whole conversation as the user meets it — no store call, no direct
    // hit on the export address.
    await page.goto("/month/export");
    await switchToTestWorker(page);
    await answerEverything(page);
    const finish = page.locator("[data-finish]");
    await expect(finish).toBeEnabled();
    const download = page.waitForEvent("download");
    await finish.click();
    await download;

    // **Exported**, and *not* corrected: producing a file is not an edit to the
    // month, and confirming it is not a correction of itself.
    await page.goto(`/workers/${WORKER}`);
    await expect(badge(page, month)).toHaveAttribute("data-state", "exported");
    await expect(badge(page, month)).toHaveText(
      he.workers.profile.months.state.exported,
    );
    await page.screenshot({
      path: "test-results/month-states-exported.png",
      fullPage: true,
    });

    // **The gesture: a day of that month is marked afterwards.** The opening
    // screen opens on the current month, so the stepper goes back one — the
    // same click a user makes to correct a month they have already filed.
    await page.goto("/");
    await switchToTestWorker(page);
    await page
      .getByRole("button", { name: he.calendar.previousMonth })
      .click();
    const day = `${param(month)}-14`;
    await page.locator(`[data-date="${day}"]`).click();
    await page.locator(`[data-date="${day}"]`).click();
    await page
      .getByRole("button", {
        name: he.calendar.marks(SATURDAY).vacation,
        exact: true,
      })
      .click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

    // **Corrected**, and not still exported. The file already produced no
    // longer matches the month, which is the whole reason the state exists.
    await page.goto(`/workers/${WORKER}`);
    await expect(badge(page, month)).toHaveAttribute("data-state", "corrected");
    await expect(badge(page, month)).toHaveText(
      he.workers.profile.months.state.corrected,
    );
    await page.screenshot({
      path: "test-results/month-states-corrected.png",
      fullPage: true,
    });

    // And the row now says the day that was marked, beside the figure: the
    // count on the row is the month's own and moves with it.
    await expect(page.locator(`[data-month="${param(month)}"]`)).toContainText(
      he.workers.profile.months.days.vacation("1"),
    );
  });
});

test.describe("the chip on a worker's card names where to start", () => {
  test("names the earliest month still waiting, not the latest", async ({
    page,
  }) => {
    // **The earliest, because that is where the user has to start**: balances
    // replay forward (item 13), so confirming August over an unfiled January
    // would be confirming a month whose opening position is still moving.
    //
    // January 2026 is the demo worker's first month (`seed.ts`), and the seed
    // confirms none of them — so the chip's month is a fact about the fixture
    // and not a figure read off the screen. What this would catch is a chip
    // that names the last month instead, which looks entirely right on a
    // household whose months are all filed but one.
    await useHousehold(page, "states", "chip");
    await page.goto("/workers");

    const chip = page.locator(`#worker-${WORKER} [data-row="worker-status"]`);
    await expect(chip).toHaveAttribute("data-waiting", "yes");
    await expect(chip).toHaveText(
      he.workers.status.waiting(monthLabel({ year: 2026, month: 1 })),
    );
  });
});

test.describe("a month row leads to that month's payslip", () => {
  test("opens the month it names and not whichever the screen opened on", async ({
    page,
  }) => {
    await useHousehold(page, "states", "row-link");
    const month = endedMonth();

    await page.goto(`/workers/${WORKER}`);
    await page.locator(`[data-month="${param(month)}"] a`).click();

    // The payslip takes the month off the address, so the heading is the month
    // that was clicked — the failure this catches is a row that links to the
    // payslip and lands on the current month, which looks like a working link.
    await expect(page).toHaveURL(new RegExp(`month=${param(month)}$`));
    await expect(page.locator("h1")).toContainText(
      he.calendar.monthNames[month.month - 1],
    );
  });
});

test.describe("an open range on the calendar says a press is still owed", () => {
  test("marks the anchor, previews the range, and closes it without the marker", async ({
    page,
  }) => {
    // **Three states, drawn where one was.** A first press anchors a range and
    // a second closes it, but both ends and the days between them carried one
    // treatment, so a single pressed day and a range following the pointer were
    // the same picture and only the line under the grid said a press was
    // still owed.
    //
    // **Where the expected states come from:** this stage's own decision — the
    // anchor carries a marker while the range is open, the range keeps the
    // outline it already had, and the marker goes once the second press closes
    // it. They are not read off the component: each of the three is named here,
    // and the day the component collapses two of them back into one this fails.
    //
    // **What it would catch:** an anchor drawn like the days it previews, which
    // is exactly the state this stage found and looks like a working calendar;
    // a marker left standing after the closing press, which would say a press
    // is owed when the picker is already asking what the range is; and a state
    // put in the class alone, where a reader who cannot see the marker is told
    // nothing (`docs/agents/rtl.md`).
    //
    // September 2026 is the month the suite's `today` falls in and the month
    // the screen opens on, and the test worker's seed marks no day of it, so
    // the 9th to the 11th are three ordinary days (`seed.ts`).
    await useHousehold(page, "states", "range-states");
    await page.goto("/");
    await switchToTestWorker(page);

    const month = monthOf(TODAY);
    const day = (of: number) =>
      page.locator(`[data-date="${param(month)}-${String(of).padStart(2, "0")}"]`);
    const marker = (of: number) => day(of).locator("[data-anchor-mark]");
    const labelOf = (of: number, state: string) =>
      `${of} ${monthLabel(month)}, ${state}`;

    // Nothing is in a range before the first press.
    for (const which of [9, 10, 11]) {
      await expect(day(which)).not.toHaveAttribute("data-range-state", /.*/);
      await expect(marker(which)).toHaveCount(0);
    }

    // **The first press anchors**: the pressed day alone, and it is the only
    // day of the three that carries the marker.
    await day(9).click();
    await expect(day(9)).toHaveAttribute("data-range-state", "anchor");
    await expect(marker(9)).toHaveCount(1);
    await expect(day(9)).toHaveAttribute(
      "aria-label",
      labelOf(9, he.calendar.rangeState.anchor),
    );
    await expect(day(10)).not.toHaveAttribute("data-range-state", /.*/);
    await expect(day(11)).not.toHaveAttribute("data-range-state", /.*/);

    // **The range follows the pointer** and the marker stays on the anchor, so
    // the open edge is the one the second press is still owed on.
    await day(11).hover();
    await expect(day(9)).toHaveAttribute("data-range-state", "anchor");
    await expect(day(10)).toHaveAttribute("data-range-state", "range");
    await expect(day(11)).toHaveAttribute("data-range-state", "range");
    await expect(day(10)).toHaveAttribute(
      "aria-label",
      labelOf(10, he.calendar.rangeState.range),
    );
    await expect(page.locator("[data-anchor-mark]")).toHaveCount(1);
    await page.screenshot({
      path: "test-results/month-states-open-range.png",
      fullPage: true,
    });

    // **The second press closes it**: three days in one state, the marker gone
    // from the grid, and the picker asking what the range is.
    await day(11).click();
    for (const which of [9, 10, 11]) {
      await expect(day(which)).toHaveAttribute(
        "data-range-state",
        "committed",
      );
      await expect(day(which)).toHaveAttribute(
        "aria-label",
        labelOf(which, he.calendar.rangeState.committed),
      );
    }
    await expect(page.locator("[data-anchor-mark]")).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: he.calendar.marks(SATURDAY).vacation,
        exact: true,
      }),
    ).toBeVisible();
  });
});
