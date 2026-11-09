import ExcelJS from "exceljs";
import { expect, test, type Download, type Page } from "@playwright/test";
import { switchToTestWorker, useToday, TODAY } from "./household";
import { he, type Said } from "../src/lib/i18n/he";
import { formatAgorot } from "../src/lib/money";

/**
 * The `דוחות` screen and the four files it offers — stage 2's step 3, and
 * `CLAUDE.md` rules 9 to 12.
 *
 * **What this checks that no unit test can.** The report builders' own suite
 * hands them a series and reads the rows back; nothing there proves that the
 * screen offers a link, that the link produces a file, or that the file says
 * what the screen said. Those are three pieces of wiring and each is where this
 * breaks — and one of them did: on 2026-09-10 the hero's green button pointed
 * at September 2026, a month that has not ended, and the route answered 409.
 * The screen and the route disagreed about which months have a file, and no
 * type, lint or unit test could reach it.
 *
 * **Every expected figure comes from outside the code under test.** ₪2,709.00
 * for six days of recuperation in July 2026 is item 15's ladder — a second
 * completed employment year pays six days — at the ₪451.50 the user confirms,
 * and it is the figure `build_plan.md` already records from the family's own
 * confirmation screen. The salary totals are read off the screen as text and
 * compared with the workbook's own cells, which is rule 11's agreement asserted
 * at the figure the user actually reads.
 */

const RUN = Date.now().toString(36);

/** July 2026 is the demo's recuperation month, and the second completed
 * employment year pays six days at ₪451.50 (specs.md item 15). */
const RECUPERATION_MONTH = "יולי 2026";
const RECUPERATION_DAYS = 6;
const RECUPERATION_AGOROT = 270900;

/** The last month of the demo that has ended, given a `today` in September —
 * the same figure `month-export.spec.ts` names, and the month the hero must
 * therefore offer rather than September. */
const ENDED_MONTH = "אוגוסט 2026";

/**
 * `confirmed` is the demo with its months filed (`store.ts`). **A file requires
 * a confirmation** — `/month/export/file` refuses a month nobody confirmed
 * (specs.md items 4, 17) — so every test here that downloads a month takes that
 * household, and the one below that asks what an unconfirmed month offers takes
 * the plain demo.
 */
async function useHousehold(
  page: Page,
  label: string,
  seed: "demo" | "confirmed" = "confirmed",
): Promise<void> {
  await page.context().addCookies([
    {
      name: "household",
      value: `${seed}-e2e-${RUN}-${label}`,
      url: "http://localhost:3000",
    },
  ]);
}

/** A sentence from `he.ts` as the screen reads it, each figure in its own
 * isolate on the page and all of it one run of text here. */
function text(said: Said): string {
  return said.map((part) => (typeof part === "string" ? part : part.value)).join("");
}

async function openDownload(download: Download): Promise<ExcelJS.Worksheet> {
  const path = await download.path();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);
  const sheet = workbook.worksheets[0];
  if (sheet === undefined) throw new Error("the downloaded file has no sheet");
  return sheet;
}

/** A cell read the way the screen says it, so the two are compared at the
 * figure the user reads and never at a float. */
function said(sheet: ExcelJS.Worksheet, address: string): string | null {
  const value = sheet.getCell(address).value;
  return typeof value === "number" ? formatAgorot(Math.round(value * 100)) : null;
}

test.describe("the reports screen (item 23, item 29)", () => {
  test("reaches /reports from the nav rather than 404ing", async ({ page }) => {
    await useHousehold(page, "nav");
    await page.goto("/");
    await page.getByRole("link", { name: he.screens.reports.name, exact: true }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(
      page.getByRole("heading", { name: he.reports.title, level: 1 }),
    ).toBeVisible();
  });

  test("leads with the latest month that has ended, and still offers the running one", async ({
    page,
  }) => {
    await useHousehold(page, "hero");
    await page.goto("/reports");
    await switchToTestWorker(page);

    // The defect this exists for: the hero pointed at September 2026 and its
    // button returned 409, because the month had not ended (item 21).
    await expect(
      page.getByRole("heading", { level: 2 }).first(),
    ).toContainText(ENDED_MONTH);

    // And the month still running has its file too, with the warning beside it
    // that it has not ended (item 21).
    const september = page.locator('[data-report-month="2026-9"]');
    await expect(september.locator('[data-warning="monthNotEnded"]')).toHaveText(
      he.beforeExport.notEnded.title,
    );
    await expect(
      september.getByRole("link", { name: he.reports.previousMonths.excel }),
    ).toHaveCount(1);
  });

  /**
   * **The list is one row longer every month**, so it carries a heading at each
   * year boundary — and the month still running says one thing rather than two:
   * item 21 lets a family file before the month is out *with a warning that it
   * has not ended*, so the warning is the condition on `לאשר ולייצא` and is
   * drawn as that link's own note rather than beside it as a second statement.
   *
   * **Where the expected rows come from**: the demo seeds the first worker from
   * May 2025 (`seed.ts`) and the day is pinned to September 2026, so the list is
   * those seventeen months newest first under two headings. Nothing here is read
   * back off the screen.
   *
   * **What it would catch**: a heading drawn per row or lost at the boundary,
   * the order reversing, and the warning drifting back out beside the link.
   */
  test("heads each year, and says the running month's warning as the link's own note", async ({
    page,
  }) => {
    await useHousehold(page, "years", "demo");
    await useToday(page, TODAY);
    await page.goto("/reports");

    const drawn = await page
      .locator("[data-report-year], [data-report-month]")
      .evaluateAll((nodes) =>
        nodes.map(
          (node) =>
            node.getAttribute("data-report-year") ?? node.getAttribute("data-report-month"),
        ),
      );
    expect(drawn).toEqual([
      "2026",
      ...[9, 8, 7, 6, 5, 4, 3, 2, 1].map((month) => `2026-${month}`),
      "2025",
      ...[12, 11, 10, 9, 8, 7, 6, 5].map((month) => `2025-${month}`),
    ]);

    // September has not ended, and the demo confirms nothing, so its row offers
    // the confirmation with the warning under it.
    const september = page.locator('[data-report-month="2026-9"]');
    await expect(september.locator('[data-warning="monthNotEnded"]')).toHaveText(
      he.beforeExport.notEnded.title,
    );
    // Measured rather than read off the markup: the note sits below the link it
    // belongs to and starts at the same edge, which is what makes the two read
    // as one statement in a right-to-left row.
    const placed = await september.evaluate((row) => {
      const note = row.querySelector('[data-warning="monthNotEnded"]');
      const link = note?.parentElement?.querySelector("a");
      if (note == null || link == null) return null;
      const under = note.getBoundingClientRect();
      const over = link.getBoundingClientRect();
      return {
        below: under.top >= over.bottom - 1,
        sameEdge: Math.abs(under.right - over.right) < 2,
      };
    });
    expect(placed).toEqual({ below: true, sameEdge: true });
    await page.screenshot({ path: "test-results/reports-years.png" });
  });

  /**
   * **A year has a denominator where a month does not**, and the heading says
   * it: how many of that year's months have been filed, out of the months the
   * worker was employed in it and which have ended. Seventeen rows and one more
   * every month, with nothing saying whether a year is finished, is the gap.
   *
   * Scenario: the `confirmed` household's first worker, read on the pinned
   * today of 18.9.2026. Three facts of that fixture decide every figure below,
   * and all three are `seed.ts`'s rather than the screen's:
   *
   * - They are employed from **May 2025**, so 2025 lists eight months and not
   *   twelve.
   * - The workbooks run to **July 2026** and have **no tab for March**
   *   (`WORKBOOK_SEED_MONTHS`, and both gaps are deliberate), so March, August
   *   and September are listed with no record behind them.
   * - `confirmedSeed` writes a `confirmedAt` onto the **2026 records only**,
   *   which is the six that exist.
   *
   * Expected, counted off those three and never read back from the screen
   * (`CLAUDE.md` rule 11):
   *
   * - **2025 reads `0 מתוך 8`.** Eight because they began in May, which is the
   *   case that proves the denominator is not twelve; zero because 2025 carries
   *   no confirmation.
   * - **2026 reads `6 מתוך 8`.** Nine months are listed; September has not
   *   ended, so it is in neither figure and the denominator is eight; March and
   *   August have no record to confirm, so the numerator is six.
   *
   * **What it would catch.** A denominator of twelve on a year the worker was
   * not employed through, which tells a family they are four sheets short. The
   * running month counted — this step's one open question, settled the other
   * way on the artboard — which would make 2026 read `6 מתוך 9`. A numerator
   * counting rows rather than confirmations, which would make both years read
   * `8 מתוך 8` having filed nothing in one of them. And the heading disagreeing
   * with the rows beneath it, which is asserted directly rather than inferred.
   *
   * **A complete year is the same code path**, not a second one: the count is
   * drawn whenever the year has a month that ended, and nothing branches on the
   * two figures being equal — so there is no "goes silent when complete" for a
   * fixture to catch.
   */
  test("says how many of a year's months have been filed, out of the months employed", async ({
    page,
  }) => {
    await useHousehold(page, "yearcount");
    await useToday(page, TODAY);
    await page.goto("/reports");

    await expect(
      page.locator('[data-report-year="2025"] [data-year-count]'),
    ).toHaveText(text(he.reports.previousMonths.madeOf(0, 8)));
    await expect(
      page.locator('[data-report-year="2026"] [data-year-count]'),
    ).toHaveText(text(he.reports.previousMonths.madeOf(6, 8)));

    // The heading and the rows under it say the same thing: a month with no
    // confirmation is the one offering the confirmation screen. Newest first,
    // as the list is drawn, those are September — which no count includes
    // because it has not ended — then the two of 2026 the count leaves unfiled,
    // then the whole of 2025, which is why that year reads zero.
    const awaiting = await page
      .locator("[data-report-month]:has([data-confirm-month])")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-report-month")),
      );
    expect(awaiting).toEqual([
      "2026-9",
      "2026-8",
      "2026-3",
      ...[12, 11, 10, 9, 8, 7, 6, 5].map((month) => `2025-${month}`),
    ]);

    await page.screenshot({ path: "test-results/reports-year-count.png" });
  });

  /**
   * **A month nobody confirmed offers the confirmation and not a file**
   * (specs.md items 4, 17): the wage and the tax are confirmed before every
   * export and stored by that confirmation, so the file address refuses such a
   * month and this screen may not link to it.
   *
   * **What it would catch**: the excel link drawn anyway, so `/דוחות` hands over
   * a file for a month that has answered none of item 18's questions — a link
   * that works and should not exist.
   */
  test("offers the confirmation for a month nobody confirmed, and no file", async ({
    page,
  }) => {
    await useHousehold(page, "unconfirmed", "demo");
    await page.goto("/reports");
    await switchToTestWorker(page);

    const august = page.locator('[data-report-month="2026-8"]');
    await expect(
      august.getByRole("link", { name: he.reports.previousMonths.excel }),
    ).toHaveCount(0);
    const confirm = august.locator("[data-confirm-month]");
    await expect(confirm).toHaveText(he.beforeExport.confirmAndExport);
    await expect(confirm).toHaveAttribute("href", "/month/export?month=2026-08");
  });

  /**
   * **The month a family downloads from the list is the fuller file** (the user
   * on 2026-09-12).
   *
   * The month flow draws the two versions side by side and the family picks;
   * this screen has one link per month and no chooser, so the link hands over
   * the version with the helper column. That is what keeps the two surfaces
   * from producing different files for one month.
   *
   * **What it would catch**: the link falling back to the plain sheet, which is
   * the state before this change and is invisible on screen — both versions
   * carry identical figures and differ only in a column the plain file hides,
   * so nothing short of opening the workbook can tell them apart.
   */
  test("hands over the version with the helper column, as the month flow's fuller file does", async ({
    page,
  }) => {
    await useHousehold(page, "notes-default");
    await page.goto("/reports");
    await switchToTestWorker(page);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page
        .getByRole("link", { name: he.reports.previousMonths.excel })
        .first()
        .click(),
    ]);
    const sheet = await openDownload(download);

    // Column I, the ninth: the workbook's own note to whoever prepares the
    // salary, hidden before printing and hidden outright in the plain file.
    expect(sheet.getColumn(9).hidden).toBe(false);
  });

  test("shows a figure only where it says something the others do not", async ({
    page,
  }) => {
    await useHousehold(page, "figures");
    await page.goto("/reports");
    await switchToTestWorker(page);

    const figures = async (month: string) =>
      page
        .locator(`[data-report-month="${month}"] [data-figure]`)
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("data-figure")),
        );

    // **`נטו` is always drawn and the other two only when they differ.** August
    // withholds income tax and also carries a line below the total, so all
    // three figures say something different and all three appear.
    expect(await figures("2026-8")).toEqual([
      "gross",
      "afterWithholding",
      "net",
    ]);

    // April withholds tax like every unconfirmed month and also repays an
    // advance, so all three are real here too. **The tax is calculated and never
    // a figure the user types** (item 17), which is what makes them three: were
    // nothing withheld, April's ברוטו and נטו would be one number and the row
    // would read `["afterWithholding", "net"]`.
    expect(await figures("2026-4")).toEqual([
      "gross",
      "afterWithholding",
      "net",
    ]);

    // January's tax was confirmed at nothing and it transfers nothing, so one
    // figure. It is the demo's only month that withholds nothing, which is what
    // keeps this case reachable at all. A row that printed all three here
    // would print one number three times under three headings — the defect
    // this test exists for, and one that reads as an error the family then
    // goes looking for.
    expect(await figures("2026-1")).toEqual(["afterWithholding"]);
  });

  test("says the same yearly figures in the file as the screen shows", async ({
    page,
  }) => {
    await useHousehold(page, "yearly");
    await page.goto("/reports");
    await switchToTestWorker(page);

    // Read off the rendered page first, so the comparison is against what the
    // user sees and not against another call into the engine (rule 11).
    const august = page.locator('[data-report-month="2026-8"]');
    const onScreen = (await august.innerText()).replace(/\s+/g, " ");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator('[data-report="yearlySalary"]').click(),
    ]);
    const sheet = await openDownload(download);

    // Row 3 heads the columns, so August 2026 is the eighth month's row.
    expect(sheet.getCell("A11").text).toBe(ENDED_MONTH);
    const gross = said(sheet, "B11");
    const net = said(sheet, "C11");
    expect(gross).not.toBeNull();
    expect(onScreen).toContain(gross ?? "");
    expect(onScreen).toContain(net ?? "");

    /**
     * **And the file ends with the year's own totals** (item 29, on the user's
     * yes of 2026-11-09).
     *
     * Expected: a last row labelled `סה"כ` whose two figures are the sum of
     * the month rows printed above it. The sums are taken from the file itself
     * and never from the engine — the assertion is that the file adds up, which
     * is what a family checks it against.
     *
     * What it would catch: a total that drifted from the rows it stands under,
     * a month left out of it, and the row going missing from the real download
     * while the unit test on the builder still passed.
     */
    const column = (letter: string) => {
      const figures: number[] = [];
      let total: number | null = null;
      for (let row = 4; row <= sheet.rowCount; row += 1) {
        const label = sheet.getCell(`A${row}`).text;
        const value = sheet.getCell(`${letter}${row}`).value;
        if (typeof value !== "number") continue;
        if (label === he.reports.yearlySalary.total) total = value;
        else figures.push(value);
      }
      return { total, sum: figures.reduce((a, b) => a + b, 0), count: figures.length };
    };
    for (const letter of ["B", "C"]) {
      const { total, sum, count } = column(letter);
      expect(count, `months in column ${letter}`).toBeGreaterThan(1);
      expect(total, `the total of column ${letter}`).toBeCloseTo(sum, 2);
    }
    expect(
      sheet.getCell(`A${sheet.rowCount}`).text,
      "the totals row is the last one",
    ).toBe(he.reports.yearlySalary.total);
  });

  test("writes the recuperation the family's own screen confirmed", async ({
    page,
  }) => {
    await useHousehold(page, "recuperation");
    await page.goto("/reports");
    await switchToTestWorker(page);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator('[data-report="recuperation"]').click(),
    ]);
    const sheet = await openDownload(download);

    expect(sheet.getCell("A4").text).toBe(RECUPERATION_MONTH);
    // Two completed employment years, six days, ₪2,709.00 — item 15's ladder
    // and the confirmed day rate, neither read back from the engine.
    expect(sheet.getCell("B4").value).toBe(2);
    expect(sheet.getCell("C4").value).toBe(RECUPERATION_DAYS);
    expect(said(sheet, "D4")).toBe(formatAgorot(RECUPERATION_AGOROT));
  });

  test("keeps the balances template's two blocks and its own words", async ({
    page,
  }) => {
    await useHousehold(page, "balances");
    await page.goto("/reports");
    await switchToTestWorker(page);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator('[data-report="balances"]').click(),
    ]);
    const sheet = await openDownload(download);

    // Item 23: vacation and sickness kept separate, a row per month. The two
    // headings are the template's own, so a file that lost them is a file the
    // payslip preparer cannot read.
    expect(sheet.getCell("B1").text).toBe("חופשת מחלה- צבירה וניצול");
    expect(sheet.getCell("B18").text).toBe("חופשה שנתית - צבירה וניצול");
    expect(sheet.getCell("A4").text).toBe("ינואר 2026");
    expect(sheet.getCell("A21").text).toBe("ינואר 2026");
    // The two blocks must not hold the same figures: sick accrues 1.5 a month
    // and vacation fourteen twelfths, so a file that filled one block twice
    // would print 1.5 in both (items 7, 8).
    expect(sheet.getCell("C4").value).toBeCloseTo(1.5, 10);
    expect(sheet.getCell("C21").value).toBeCloseTo(14 / 12, 10);
    // Part 5: the fraction is carried and never pre-rounded to the workbook's
    // own 1.17, which is what makes a balance drift a hundredth of a day a year.
    expect(sheet.getCell("C21").value).not.toBe(1.17);
    expect(sheet.views[0]?.rightToLeft).toBe(true);
  });

  test("produces a national-insurance file with the quarter it covered", async ({
    page,
  }) => {
    await useHousehold(page, "insurance");
    await page.goto("/reports");
    await switchToTestWorker(page);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator('[data-report="nationalInsurance"]').click(),
    ]);
    const sheet = await openDownload(download);

    // It is paid in arrears, so the months it covers are behind the month it
    // left the account (item 19) — never the same month, and never ahead of it.
    expect(sheet.getCell("A3").text).toBe(he.reports.nationalInsurance.paidIn);
    const paidIn = sheet.getCell("A4").text;
    const covers = sheet.getCell("B4").text;
    expect(paidIn).not.toBe("");
    expect(covers).not.toContain(paidIn);
  });
});
