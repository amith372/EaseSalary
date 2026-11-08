import { describe, expect, it } from "vitest";
import {
  coveredMonthsLabel,
  dayLabel,
  fullDayLabel,
  monthListLabel,
  monthLabel,
  rangeLabel,
} from "@/lib/dateLabels";

/**
 * Every expected string is written out here in Hebrew rather than assembled from
 * `he.ts` the way the code assembles it. A test that built the answer the same
 * way the function does would agree with it whatever it did — including the
 * month-boundary case below, which is the one that was wrong.
 *
 * August 2026 begins on a Saturday; 30 September 2026 is a Wednesday and 4
 * October a Sunday, which is the shape a sick spell takes when it runs over a
 * month end (specs.md item 8).
 */

describe("a range inside one month", () => {
  it("writes one day as the day and the month", () => {
    expect(rangeLabel("2026-08-20", "2026-08-20")).toBe("20 באוגוסט");
  });

  it("writes a run as two day numbers against one month", () => {
    expect(rangeLabel("2026-08-16", "2026-08-20")).toBe("16–20 באוגוסט");
  });
});

describe("a range that crosses a month (specs.md item 8)", () => {
  it("names both months, because one of them cannot stand for the pair", () => {
    // **This is the case that was wrong.** The label took its month from the
    // last day alone, so 30 September to 4 October read "30–4 באוקטובר" — a
    // sentence that is not merely unclear but false about the first date.
    expect(rangeLabel("2026-09-30", "2026-10-04")).toBe(
      "30 בספטמבר – 4 באוקטובר",
    );
  });

  it("carries the years when the range crosses one", () => {
    // December and January say nothing about which of the two years is meant,
    // and a spell running over the new year is ordinary rather than an edge.
    expect(rangeLabel("2026-12-30", "2027-01-02")).toBe(
      "30 בדצמבר 2026 – 2 בינואר 2027",
    );
  });

  it("leaves the years off when the range stays inside one", () => {
    // The year is carried only where it settles something, so the common case
    // is not made longer by the rare one.
    expect(rangeLabel("2026-09-30", "2026-10-04")).not.toContain("2026");
  });
});

describe("the labels the rest of the screen uses", () => {
  it("writes the calendar's heading", () => {
    expect(monthLabel({ year: 2026, month: 8 })).toBe("אוגוסט 2026");
  });

  it("writes a single day for the overflow list", () => {
    // With the preposition, which is the correct Hebrew and the wording
    // `rangeLabel` already used. The bare "26 אוגוסט" stood here until the user
    // settled it.
    expect(dayLabel("2026-08-26")).toBe("26 באוגוסט");
  });

  it("words one day exactly as a range of that one day", () => {
    // The two functions are why this was worth changing: the overflow list and
    // the selection summary sit on the same screen, and a day worded one way in
    // one and another way in the other is a difference with no reason behind it.
    expect(dayLabel("2026-08-26")).toBe(rangeLabel("2026-08-26", "2026-08-26"));
  });
});

describe("the months one alert is about (specs.md item 27)", () => {
  it("names every one of them", () => {
    expect(
      monthListLabel([
        { year: 2025, month: 5 },
        { year: 2025, month: 6 },
        { year: 2026, month: 1 },
      ]),
    ).toBe("מאי 2025, יוני 2025, ינואר 2026");
  });

  it("names a single month as the calendar's heading names it", () => {
    expect(monthListLabel([{ year: 2026, month: 8 }])).toBe("אוגוסט 2026");
  });

  it("names a gapped run month by month rather than as two ends", () => {
    // June, July confirmed, August: "יוני 2026 – אוגוסט 2026" would claim July,
    // which is why the list is not `coveredMonthsLabel`.
    expect(
      monthListLabel([
        { year: 2026, month: 6 },
        { year: 2026, month: 8 },
      ]),
    ).toBe("יוני 2026, אוגוסט 2026");
  });

  it("names four months one by one and five by their two ends", () => {
    // The threshold item 27 states, asserted on both sides of it: four is a
    // list and five is a span. The expected strings are the two shapes the
    // item describes, written out here rather than read back off the
    // function — May, June, July, August is what "names every one" means, and
    // "מ־… עד …" is what "names the earliest and the latest" means.
    const from = (count: number) =>
      Array.from({ length: count }, (_, at) => ({ year: 2025, month: 5 + at }));

    expect(monthListLabel(from(4))).toBe("מאי 2025, יוני 2025, יולי 2025, אוגוסט 2025");
    expect(monthListLabel(from(5))).toBe("מ־מאי 2025 עד ספטמבר 2025");
  });

  it("names the earliest and the latest, whatever order they arrive in", () => {
    // The list reads the months out in item 27's order and not in a sort, so a
    // span built from the array's first and last entries would name whichever
    // two happened to sit at its ends. Fourteen months of a household coming
    // back after a year, with the earliest and the latest buried inside.
    const months = [
      { year: 2026, month: 3 },
      { year: 2026, month: 6 },
      { year: 2025, month: 5 },
      { year: 2025, month: 12 },
      { year: 2026, month: 1 },
    ];

    expect(monthListLabel(months)).toBe("מ־מאי 2025 עד יוני 2026");
  });

  it("says nothing about a span it was given no months for", () => {
    expect(monthListLabel([])).toBe("");
  });
});

describe("a date outside the month on screen", () => {
  it("carries its year, which is the whole of what makes it readable", () => {
    // When the employment began and when a document expires are years away from
    // anything on the page (specs.md items 6, 28), so the year is not optional
    // decoration — "31 במרץ" says nothing about which March is meant.
    expect(fullDayLabel("2024-04-01")).toBe("1 באפריל 2024");
    expect(fullDayLabel("2027-03-31")).toBe("31 במרץ 2027");
  });

  it("says the same day the year-less form says", () => {
    // One date worded two ways on one screen is a difference with no reason
    // behind it, which is the argument `dayLabel` and `rangeLabel` already
    // settled above.
    expect(fullDayLabel("2026-08-26").startsWith(dayLabel("2026-08-26"))).toBe(
      true,
    );
  });
});

/**
 * The months a payment is for, which is the one label on the sheet that names a
 * period rather than a day (specs.md item 19).
 *
 * Written out in Hebrew here for the reason at the top of this file: a test
 * that joined `monthLabel` twice the way the function does would agree with it
 * whatever separator it chose, including none.
 */
describe("a run of covered months", () => {
  it("is drawn as its two ends", () => {
    // The quarter a national-insurance payment settles, made in arrears.
    expect(
      coveredMonthsLabel([
        { year: 2025, month: 4 },
        { year: 2025, month: 5 },
        { year: 2025, month: 6 },
      ]),
    ).toBe("אפריל 2025 – יוני 2025");
  });

  it("draws a single month alone", () => {
    // A range from a month to itself reads as an error, which is the rule
    // `CoveredMonths` already draws the same fact by on screen.
    expect(coveredMonthsLabel([{ year: 2026, month: 8 }])).toBe("אוגוסט 2026");
  });

  it("says nothing at all when nothing is covered", () => {
    // Most months settle no quarter, and their sheet must print the row's
    // sentence exactly as the family's own workbook does — blank, not "–".
    expect(coveredMonthsLabel([])).toBe("");
  });

  it("crosses a year end without losing either year", () => {
    // The quarter that runs December to February is the one where a label
    // taking its year from either end alone says the wrong thing — the same
    // mistake the month-boundary range at the top of this file was written for.
    expect(
      coveredMonthsLabel([
        { year: 2025, month: 12 },
        { year: 2026, month: 1 },
        { year: 2026, month: 2 },
      ]),
    ).toBe("דצמבר 2025 – פברואר 2026");
  });
});
