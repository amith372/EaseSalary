import { expect, test } from "@playwright/test";
import { useHousehold, switchToTestWorker } from "./household";

/**
 * The three rules a screen's own canvas obeys (stage 20.4;
 * `prd/design-review.md` P3-02, P3-04 and P1-05's neighbour on the home
 * screen). Each is a property of the layout rather than of any one screen, so
 * each would otherwise be asserted nowhere: a screen that invents its own
 * width, a column of figures that does not stack, and a column that stops
 * short all render perfectly and look like nothing in a diff.
 *
 * **Measured off the boxes the browser laid out**, never off the classes:
 * a token can be written correctly and still be beaten by a utility beside it.
 */

/** The width the review measured on, and the only one at which the home
 * screen draws its three columns side by side (`xl`). */
const DESK = { width: 1440, height: 900 };

/**
 * Every screen of one column is laid out at one width.
 *
 * Scenario: six routes of the demo household at 1440, each measured at the
 * element that carries the page's width.
 *
 * Expected: one figure for all six. There were seven across the application —
 * 1320, 880, 860, 820, 780, 760 and 620 — five of them within 120px of one
 * another, which is a difference no reader can see and so is not a decision
 * anyone took. They are now three tokens with three jobs, and these six
 * screens all take `page`.
 *
 * What it would catch: the sixth width, written as a literal on the next
 * screen somebody builds — which is exactly how the seven arrived.
 */
test("draws every one-column screen at one width", async ({ page }) => {
  await useHousehold(page, "one-canvas", "widths");
  await page.setViewportSize(DESK);

  const widths: Record<string, number> = {};
  for (const route of [
    "/settings",
    "/settings/holidays",
    "/payments",
    "/alerts",
    "/workers",
    "/month/payslip",
  ]) {
    await page.goto(route);
    // The page's own column: the widest box inside `main` that is not the
    // shell's. Asked of the layout and not of a class name, so a screen that
    // reaches its width another way is measured the same.
    widths[route] = await page.evaluate(() => {
      // Inside the shell's own wrapper, which carries the frame's width and is
      // not a screen's: `main`'s single child (`AppShell`).
      const shell = document.querySelector("main")!.firstElementChild!;
      // The screen's own column: the outermost box inside the shell that holds
      // itself to a width at all. Found by that rather than by a class, so a
      // screen reaching its width another way is measured the same — and the
      // figure compared is the one the browser laid out.
      const column = [...shell.querySelectorAll<HTMLElement>("*")].find((el) => {
        const width = el.getBoundingClientRect().width;
        return getComputedStyle(el).maxWidth !== "none" && width > 400;
      })!;
      return Math.round(column.getBoundingClientRect().width);
    });
  }

  console.log(JSON.stringify(widths, null, 2));
  expect(new Set(Object.values(widths)).size, JSON.stringify(widths)).toBe(1);
});

/**
 * The amounts of one column stack on their shekel sign.
 *
 * Scenario: `/month/payslip` for the demo's own August, at 1440 and at 390.
 *
 * Expected: every amount of the composition card ends on one vertical, to
 * within a pixel. Before the reserve they ended wherever the number's length
 * put them: four shared their *first* digit and `400 ₪` ended 14.7px inside
 * the rest, measured at 1440. The figures are tabular (`globals.css`), so a
 * shared ₪ end puts the units digit of every amount on one line too, which is
 * the criterion `prd/design-review.md` P3-04 states.
 *
 * It asserts the agreement and not a coordinate: the vertical itself moves
 * with the column's width and means nothing on its own.
 *
 * What it would catch: the reserve removed or outgrown — a column of figures
 * that reads as a ragged edge, which is the state the review found and which
 * no screenshot test would fail on.
 */
test("stacks a column of amounts on the shekel sign", async ({ page }) => {
  await useHousehold(page, "one-canvas", "amounts");

  for (const size of [DESK, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await page.goto("/month/payslip");
    await expect(page.locator('[data-row="base"]')).toBeVisible();

    const ends = await page.evaluate(() =>
      [...document.querySelectorAll("[data-row] [data-money]")].map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return {
          row: el.closest("[data-row]")!.getAttribute("data-row"),
          text: el.textContent!.trim(),
          // The painted end of the text, not the box around it: a box can end
          // on one line while the glyphs inside it do not.
          end: Math.round(range.getBoundingClientRect().right * 10) / 10,
        };
      }),
    );

    console.log(size.width, JSON.stringify(ends));
    expect(ends.length).toBeGreaterThan(3);
    const [first] = ends;
    for (const amount of ends) {
      expect(
        Math.abs(amount.end - first.end),
        `${size.width}px — ${amount.row} (${amount.text}) against ${first.row}`,
      ).toBeLessThanOrEqual(1);
    }
  }
});

/**
 * The home screen's three columns end on one line.
 *
 * Scenario: `/` at 1440, where the artboard's three columns stand side by
 * side.
 *
 * Expected: all three end within two pixels of each other. The rail used to
 * end 302px above the two beside it, which reads as a column that stopped
 * rather than one that is done; the way to the export now sits at its foot.
 * The balances card above it is deliberately *not* stretched — a card holding
 * space it has nothing to put in is the defect the payslip's tint card had —
 * so this asserts the column and never the card.
 *
 * What it would catch: a card added to or removed from the rail with nothing
 * holding its foot, which puts the ragged edge straight back.
 */
test("ends the home screen's three columns on one line", async ({ page }) => {
  await useHousehold(page, "one-canvas", "columns");
  await page.setViewportSize(DESK);
  await page.goto("/");
  await switchToTestWorker(page);

  const bottoms = await page.evaluate(() => {
    const grid = document.querySelector("main aside")!.parentElement!;
    return [...grid.children].map((el) => ({
      tag: el.tagName,
      bottom: Math.round(el.getBoundingClientRect().bottom * 10) / 10,
    }));
  });

  console.log(JSON.stringify(bottoms));
  expect(bottoms).toHaveLength(3);
  const deepest = Math.max(...bottoms.map((column) => column.bottom));
  for (const column of bottoms) {
    expect(deepest - column.bottom, JSON.stringify(bottoms)).toBeLessThanOrEqual(2);
  }
});
