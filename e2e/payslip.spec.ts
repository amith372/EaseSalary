import ExcelJS from "exceljs";
import { expect, test, type Download, type Page } from "@playwright/test";
import { openSettingsGroups, switchToTestWorker } from "./household";
import { FRIDAY } from "../src/lib/dates";
import { he } from "../src/lib/i18n/he";
import { formatAgorot } from "../src/lib/money";

/**
 * `דף המשכורת` — stage 2's step 4, and `CLAUDE.md` rules 9 to 12.
 *
 * **The property this file exists for is rule 11: the payslip and the file are
 * one engine result shown twice.** The payslip is the exported sheet's own
 * layout seen on screen, so the check is not that it renders — it is that the
 * four totals it shows are the four totals the workbook holds, read out of the
 * template's own cells. A screen that agreed with the engine while the filler
 * wrote a different cell would pass every unit test in the repository.
 *
 * **The cells come from the template, not from the code under test.**
 * `E23` is `א`, `F24` is `ב`, `G25` is `ג` and `E26` is `ד`, read cell by cell
 * on 2026-09-10 and named in `src/lib/export/layout.ts`. They are written out
 * here rather than imported, so a change to the map has to be made in front of
 * this file too. The transferred total is **found by its label** instead: the
 * block below `ד` grows with the month's own advances and added lines, so its
 * row moves, and a hardcoded row would read a neighbouring figure on a month
 * with one more line — quietly, and plausibly.
 *
 * **`/sheet` was the address the home screen linked and nobody had chosen.** It
 * 404'd from stage 0 until this step, and the first test below is what stops it
 * coming back.
 */

const RUN = Date.now().toString(36);

/** The last month of the demo that has ended, given a `today` in September —
 * the same figure `month-export.spec.ts` names. */
const ENDED = "אוגוסט 2026";
/** ₪6,443.85 — the minimum wage in force from 1.4.2026, which is the rate every
 * month from April on is valued at and confirmed at (specs.md item 4). The
 * figure is `חודש  4.26` of the family's 2026 workbook and is not read back
 * from the application. */
const MINIMUM_WAGE_FROM_APRIL_2026 = 644385;
const ENDED_QUERY = "2026-08";
/** September is the month still running: it has a file, with a warning (item 21). */
const RUNNING_QUERY = "2026-09";

async function useHousehold(
  page: Page,
  label: string,
  seed: "demo" | "known" | "confirmed" = "demo",
): Promise<void> {
  await page.context().addCookies([
    {
      name: "household",
      value: `${seed}-e2e-${RUN}-${label}`,
      url: "http://localhost:3000",
    },
  ]);
}

async function openDownload(download: Download): Promise<ExcelJS.Worksheet> {
  const path = await download.path();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);
  const sheet = workbook.worksheets[0];
  if (sheet === undefined) throw new Error("the downloaded file has no sheet");
  return sheet;
}

/** The sheet's own formula, evaluated over the sheet's own cells — `exceljs`
 * writes a formula without a value, so a total is only checkable by summing
 * what its range names, which is also the one way a range one row short is
 * caught. The same reader `month-export.spec.ts` uses. */
function evaluate(sheet: ExcelJS.Worksheet, address: string): number {
  const value = sheet.getCell(address).value;
  if (typeof value === "number") return value;
  if (value === null || typeof value !== "object" || !("formula" in value)) {
    return 0;
  }
  return String(value.formula)
    .split("+")
    .reduce((total, term) => {
      const range = /^SUM\(([A-Z])(\d+):([A-Z])(\d+)\)$/.exec(term);
      if (range === null) return total + evaluate(sheet, term);
      let sum = 0;
      for (let row = Number(range[2]); row <= Number(range[4]); row += 1) {
        sum += evaluate(sheet, `${range[1]}${row}`);
      }
      return total + sum;
    }, 0);
}

/** A cell said the way the screen says it, so the two are compared at the
 * figure the user reads and never at a float. */
function said(sheet: ExcelJS.Worksheet, address: string): string {
  return formatAgorot(Math.round(evaluate(sheet, address) * 100));
}

/** The transferred total, found by the sheet's own label rather than by a row
 * number that the block's growth moves. */
function transferred(sheet: ExcelJS.Worksheet): string {
  for (let row = 26; row <= 45; row += 1) {
    if (sheet.getCell(`B${row}`).text.includes("בניכוי מקדמה")) {
      return said(sheet, `E${row}`);
    }
  }
  throw new Error("the sheet has no transferred total");
}

/**
 * One row of the payslip, by the engine key it carries.
 *
 * **Only the row the user can see.** `[data-row="net"]` is written once per
 * mounted screen and by one line of `PayslipScreen` — so when this file failed
 * once on 2026-09-12 with two elements matching it, the second was a second
 * payslip in the document and not a second row on one. The worker switcher
 * moves React state under the `Suspense` boundary that `useSearchParams`
 * forces (`src/app/month/payslip/page.tsx`), and while the new worker's screen
 * resolves React keeps the previous one mounted and hidden rather than
 * unmounting it. The hidden tree still answers a selector, and strict mode
 * then fails on a race that reruns do not reproduce.
 */
function row(page: Page, key: string) {
  return page.locator(`[data-row="${key}"]`).filter({ visible: true });
}

test.describe("the payslip (specs.md item 2, criterion 1)", () => {
  test("is one link from the home screen, and it does not 404", async ({
    page,
  }) => {
    await useHousehold(page, "home");
    await page.goto("/");
    // **Walked rather than addressed.** This link has been wrong twice: it
    // pointed at `/sheet`, an address nobody had chosen, and it 404'd; and
    // between 2026-09-15 and 2026-09-16 it led to `חישוב החודש` instead, which
    // left the payslip one hop further out. The calculation is on the home
    // screen since then, so the chain is one hop again — and a broken link on
    // a route is a fault no unit test can see.
    await page.getByRole("link", { name: he.home.paid.fullSheet }).click();
    await expect(page).toHaveURL(/\/month\/payslip/);
    // On the worker the suite works on, whose months run past the workbooks the
    // first worker is seeded from: theirs end in July 2026, so a heading read off
    // them would say July and prove nothing about the address.
    await switchToTestWorker(page);
    await expect(
      page.getByRole("heading", { level: 1 }),
    ).toContainText(ENDED);
  });

  /**
   * **The export link is drawn for a month that has been confirmed**, which is
   * why this household is the filed one (`store.ts`): the file address refuses
   * a month nobody confirmed (items 4, 17), and the screen may not offer a link
   * the route would answer with a refusal.
   */
  test("opens on the latest month that has ended, not the one still running", async ({
    page,
  }) => {
    await useHousehold(page, "default", "confirmed");
    await page.goto("/month/payslip");
    await switchToTestWorker(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(ENDED);
    await expect(page.locator("[data-payslip-export]")).toHaveCount(1);
  });

  /**
   * **Which minimum wage the month was confirmed at, read off the stored
   * figure.**
   *
   * `build_plan.md` carried this as a gap: the payslip prints the figure, but
   * nothing in the browser read it — so a defect in what is *written* at
   * confirmation would have been invisible from the interface. It matters
   * because the pre-export screen prefers what the rates table offers for a
   * month and falls back to the stored figure only where the table is silent,
   * so the two can differ with no screen saying which is which.
   *
   * Read off `data-confirmed-wage`, which carries the agorot, so the assertion
   * is on the figure rather than on the Hebrew beside it (rule 10).
   *
   * **What it would catch**: a confirmation that stored the rate in force today
   * instead of the one in force during the month, and a payslip printing the
   * table's current figure in place of the one the month was actually confirmed
   * at.
   */
  test("says which minimum wage the month was confirmed at", async ({ page }) => {
    await useHousehold(page, "confirmed-wage", "confirmed");
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);
    await expect(page.locator("[data-confirmed-on]")).toBeVisible();
    await expect(page.locator("[data-confirmed-wage]")).toHaveAttribute(
      "data-confirmed-wage",
      String(MINIMUM_WAGE_FROM_APRIL_2026),
    );
  });

  /**
   * Item 21: the current month is exported before its last day, with a warning.
   * The file is the same engine result as the screen (rule 12), so its four
   * totals are the four the screen shows for the same unfinished month.
   *
   * **What it would catch**: the old refusal coming back (no button, or a 409
   * behind it), the warning missing beside a file of a month that is not over,
   * and a file that valued the running month differently from its preview —
   * clipping it at today, say, while the screen counts the rest as ordinary.
   */
  test("offers the running month's file with a warning, and it says what the screen says", async ({
    page,
  }) => {
    await useHousehold(page, "running", "confirmed");
    await page.goto(`/month/payslip?month=${RUNNING_QUERY}`);
    await switchToTestWorker(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "ספטמבר 2026",
    );
    await expect(
      page.locator('[data-warning="monthNotEnded"]').filter({ visible: true }),
    ).toContainText(he.beforeExport.notEnded.title);

    const onScreen = {
      subtotalE: await row(page, "subtotal-E").innerText(),
      subtotalF: await row(page, "subtotal-F").innerText(),
      gross: await row(page, "gross").innerText(),
      net: await row(page, "net").innerText(),
    };
    await page.screenshot({ path: "test-results/payslip-running-month.png", fullPage: true });

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("[data-payslip-export]").click(),
    ]);
    const sheet = await openDownload(download);

    expect(onScreen.subtotalE).toContain(said(sheet, "E23"));
    expect(onScreen.subtotalF).toContain(said(sheet, "F24"));
    expect(onScreen.gross).toContain(said(sheet, "E26"));
    expect(onScreen.net).toContain(transferred(sheet));
  });

  test("says the same four totals as the workbook it mirrors (rule 11)", async ({
    page,
  }) => {
    await useHousehold(page, "totals", "confirmed");
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);

    // Read the screen first, so the comparison is against what the user sees.
    const onScreen = {
      subtotalE: await row(page, "subtotal-E").innerText(),
      subtotalF: await row(page, "subtotal-F").innerText(),
      gross: await row(page, "gross").innerText(),
      net: await row(page, "net").innerText(),
    };

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("[data-payslip-export]").click(),
    ]);
    const sheet = await openDownload(download);

    // Criterion 1's four figures, in the template's own cells.
    expect(onScreen.subtotalE).toContain(said(sheet, "E23"));
    expect(onScreen.subtotalF).toContain(said(sheet, "F24"));
    expect(onScreen.gross).toContain(said(sheet, "E26"));
    expect(onScreen.net).toContain(transferred(sheet));
  });

  /**
   * **A month nobody confirmed offers the confirmation and not the file**
   * (specs.md items 4, 17). The demo household confirms nothing, so August 2026
   * — ended by the suite's day — is a draft with every question answerable and
   * nothing blocking it.
   *
   * **What it would catch**: the file link drawn for such a month, which is a
   * button that answers a click with a 409; and the link losing its month, which
   * would open the confirmation screen on whichever month it chooses for itself
   * and file the wrong one.
   */
  test("offers the confirmation, not the file, for a month nobody confirmed", async ({
    page,
  }) => {
    await useHousehold(page, "unconfirmed");
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);

    await expect(page.locator("[data-payslip-export]")).toHaveCount(0);
    const confirm = page.locator("[data-payslip-confirm]");
    await expect(confirm).toHaveText(he.beforeExport.confirmAndExport);
    await confirm.click();
    // The payslip addresses a month by worker and month together, and the
    // confirmation screen reads the month off it.
    await expect(page).toHaveURL(
      new RegExp(`/month/export\\?.*month=${ENDED_QUERY}$`),
    );
    // And the screen opened on that month rather than on the one it picks for
    // itself.
    await expect(page.getByRole("heading", { level: 1 })).toContainText(ENDED);
  });

  test("carries the sheet's own subtotal names, grouped by its columns", async ({
    page,
  }) => {
    await useHousehold(page, "groups");
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);

    // The month screen groups by kind and the payslip by column (item 5), so
    // the subtotal names here are `he.sheet.subtotals` and not the preview's.
    // A Saturday-resting worker's `F` reads "סך שבתות וחגים".
    await expect(page.locator('[data-column="E"]')).toContainText(
      "סך שכר החודש",
    );
    await expect(page.locator('[data-column="F"]')).toContainText(
      "סך שבתות וחגים",
    );
    // The salary line belongs to E and the rest-day work to F. A screen that
    // grouped them by kind would put the rest-eve supplement beside the rest
    // days, which is what the month screen does and this must not.
    await expect(page.locator('[data-column="E"]')).toContainText(
      "תוספת ימי שישי",
    );
    await expect(page.locator('[data-column="F"]')).toContainText(
      "עבודה בשבת",
    );
  });

  /**
   * **The rest day is changed and the row follows it**, which proves the term is
   * what the row is drawn from — comparing two seeded rest days would prove only
   * that a value is displayed.
   *
   * **On the known household, not the demo one.** Both demo workers rest on
   * Saturday — the first is seeded from the family's workbooks and the second
   * takes their ordinary terms (`seed.ts`) — and the second also carries a free
   * rest day marked on a Saturday, which raises a question of its own before the
   * change can be saved
   * (`rest-day-change.spec.ts`). Part 4's household holds one worker and no such
   * mark, so here the change is a change and nothing else.
   */
  test("names her own rest day in the day counts (item 5)", async ({ page }) => {
    await useHousehold(page, "restday", "known");
    const freeRestDays = page.locator('[data-day-stat="freeRestDays"]');

    await page.goto("/month/payslip?month=2025-08");
    await expect(freeRestDays).toContainText("שבתות חופשיות");

    // Changed where a user changes it — `/settings` — and never by reaching
    // into the store (rule 9).
    await page.goto("/settings");
    await openSettingsGroups(page);
    await page
      .locator('[data-terms="restDay"]')
      .getByRole("button", {
        name: he.workers.profile.terms.restDay.day(FRIDAY),
        exact: true,
      })
      .click();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

    // **The current month and the ones after it** (item 5). September 2026 is
    // the month the run stands in, so it is the first the change reaches.
    await page.goto("/month/payslip?month=2026-09");
    await expect(freeRestDays).toContainText("ימי שישי");
    await expect(freeRestDays).not.toContainText("שבתות");

    // **And never a month before it.** August 2025 was lived through as a
    // Saturday-resting month and stays one: a change of rest day "reaches the
    // current month and the months after it, and never a month before". Before
    // stage 8.5 this said "ימי שישי" too, which is the failure it catches.
    await page.goto("/month/payslip?month=2025-08");
    await expect(freeRestDays).toContainText("שבתות חופשיות");
  });

  test("draws a level only where something below it changes the figure", async ({
    page,
  }) => {
    await useHousehold(page, "levels");

    // August withholds income tax and also carries a line placed after the
    // total, so all three levels are real and all three are drawn.
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);
    await expect(row(page, "gross")).toHaveCount(1);
    await expect(row(page, "afterWithholding")).toHaveCount(1);
    await expect(row(page, "net")).toHaveCount(1);

    // April withholds tax like every unconfirmed month and also repays an
    // advance, so all three levels are real. **It expected no ברוטו until
    // 2026-09-10**, when the tax stopped being typed and started being
    // calculated: no seeded month withheld anything then, so April's ברוטו and
    // נטו were one number under two headings.
    await page.goto("/month/payslip?month=2026-04");
    await switchToTestWorker(page);
    await expect(row(page, "gross")).toHaveCount(1);
    await expect(row(page, "afterWithholding")).toHaveCount(1);
    await expect(row(page, "net")).toHaveCount(1);

    // January's tax was confirmed at nothing and it transfers nothing, so the
    // month closes on one figure. It is the demo's only month that withholds
    // nothing, which is what keeps the collapsed shape reachable.
    await page.goto("/month/payslip?month=2026-01");
    await switchToTestWorker(page);
    await expect(row(page, "gross")).toHaveCount(0);
    await expect(row(page, "afterWithholding")).toHaveCount(0);
    await expect(row(page, "net")).toHaveCount(1);
  });

  /**
   * **The bottom figure's own name, which is not always the same name** (the
   * user on 2026-09-10). `סך הכל תשלום לעובד/ת` is the name of a *difference* —
   * what is left after the advances and after a line placed below the total —
   * so a month with no such difference is not made to carry it and is called
   * `נטו`, which is what `/reports` has always called it.
   *
   * **What it catches:** the disagreement it replaces. The payslip labelled
   * every month's bottom figure `סך הכל תשלום לעובד/ת` unconditionally, so
   * January appeared under one name here and under `נטו` on `/reports` while
   * being one figure. A regression to the unconditional label fails on January;
   * naming every month `נטו` instead fails on August, where the two figures are
   * genuinely two.
   */
  test("names the bottom figure by whether anything was transferred", async ({
    page,
  }) => {
    await useHousehold(page, "bottom");

    // August transfers — it carries a line placed after the total — so both
    // names are real, each over its own figure.
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);
    await expect(row(page, "net")).toContainText(he.payslip.total);
    await expect(row(page, "afterWithholding")).toContainText(
      he.month.preview.afterWithholding,
    );

    // The tint block at the head of the screen answers the same way, and it
    // was the one place the levels rule had been missed: it drew a ברוטו on
    // every month, so January printed one number twice under two headings.
    const headline = page.locator('[data-role="payslip-headline"]');
    await expect(headline).toContainText(he.payslip.total);
    const block = page.locator('[data-role="payslip-tint"]');
    await expect(block).toContainText(he.month.preview.gross);

    // April repays an advance, so it transfers too and keeps both names.
    await page.goto("/month/payslip?month=2026-04");
    await switchToTestWorker(page);
    await expect(row(page, "net")).toContainText(he.payslip.total);

    // January transfers nothing. One figure, and its name is `נטו`.
    await page.goto("/month/payslip?month=2026-01");
    await switchToTestWorker(page);
    await expect(row(page, "net")).toContainText(
      he.month.preview.afterWithholding,
    );
    await expect(row(page, "net")).not.toContainText(he.payslip.total);

    const january = page.locator('[data-role="payslip-headline"]');
    await expect(january).toContainText(he.month.preview.afterWithholding);
    await expect(
      page.locator('[data-role="payslip-tint"]'),
    ).not.toContainText(he.month.preview.gross);
  });

  test("shows the balance and the days that produced it (criterion 2)", async ({
    page,
  }) => {
    await useHousehold(page, "balances");
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);
    // A balance with no days behind it cannot be checked, which is why the
    // criterion asks for both.
    const vacation = page.locator('[data-after="vacation"]');
    await expect(vacation).toContainText(he.home.balances.vacation);
    await expect(vacation).toContainText(he.sheet.reporting.daysUsed);
    await expect(page.locator('[data-after="sick"]')).toContainText(
      he.home.balances.sick,
    );
  });
});

test.describe("the month's own note (specs.md item 5)", () => {
  test("is written on the opening screen, shown on the payslip, and kept off the sheet", async ({
    page,
  }) => {
    await useHousehold(page, "note", "confirmed");
    const note = "שולם במזומן ביד, לבקשתה";
    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await switchToTestWorker(page);
    await expect(page.locator('[data-role="month-note"]')).toHaveCount(0);

    // The payslip's link opens the opening screen on *its* month, not the
    // running one — the failure this catches is a note written on September
    // by someone reading August.
    await page.getByRole("link", { name: he.payslip.addNote }).click();
    await expect(page).toHaveURL(/\?month=2026-08#month-note$/);
    const back = page.getByRole("button", { name: he.calendar.previousMonth });
    await expect(page.locator("div", { has: back }).last()).toContainText(ENDED);

    const field = page.locator('[data-field="month-note"]');
    await field.fill(note);
    const save = page.locator("#month-note").getByRole("button", { name: he.home.note.save });
    await save.click();
    // Saved and read back: the field is redrawn from the stored note, so the
    // button has nothing left to save.
    await expect(save).toBeDisabled();
    await expect(field).toHaveValue(note);
    await page.locator("#month-note").screenshot({ path: "test-results/home-month-note.png" });

    await page.goto(`/month/payslip?month=${ENDED_QUERY}`);
    await expect(page.locator('[data-role="month-note"]')).toContainText(note);
    await expect(page.getByRole("link", { name: he.payslip.editNote })).toHaveCount(1);
    await page.locator('[data-role="month-note"]').screenshot({
      path: "test-results/payslip-month-note.png",
    });

    // Not on the sheet, in either version: no cell carries it.
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("[data-payslip-export]").click(),
    ]);
    const sheet = await openDownload(download);
    const cells: string[] = [];
    sheet.eachRow((one) => one.eachCell((cell) => cells.push(String(cell.value ?? ""))));
    expect(cells.some((text) => text.includes(note))).toBe(false);
  });
});
