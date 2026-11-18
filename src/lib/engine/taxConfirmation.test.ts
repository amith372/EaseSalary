import { describe, expect, it } from "vitest";
import { SATURDAY, eachMonth, sameMonth, yearMonthText } from "@/lib/dates";
import { SEEDED_RATES } from "@/lib/datedRates";
import { lineKeys } from "@/lib/engine/lines";
import { calculateSeries } from "@/lib/engine/series";
import { taxToConfirm, taxesToConfirm } from "@/lib/engine/taxConfirmation";
import type { TaxToConfirm } from "@/lib/engine/taxConfirmation";
import { DEFAULT_INCOME_TAX } from "@/lib/engine/types";
import type {
  IncomeTaxSetting,
  MonthFacts,
  WorkerTerms,
  Employment,
} from "@/lib/engine/types";
import { SEEDED_TAX_BRACKETS } from "@/lib/taxBrackets";
import type { YearMonth } from "@/lib/types";

/**
 * The income tax a month is about to be confirmed with (specs.md item 17: the
 * tax is confirmed before an export and stored with the month like the minimum
 * wage is).
 *
 * **The month underneath is Part 4's own August 2025**, so the gross every
 * expectation below is taken of is Part 4's ₪9,307 and not a figure this module
 * produced: ₪6,247.65 of base paid as ₪6,248, ₪500 of rest-eve supplement, and
 * two worked holidays and four rest days at ₪426.35 as ₪853 and ₪1,706 in
 * column F — each line up to the whole shekel (item 3). A flat 2.5% of ₪9,307
 * is ₪232.675, and the tax is an amount, so it is withheld as ₪233 — the
 * arithmetic is written out here so a reader can check it without running
 * anything.
 *
 * The flat rate is used rather than the automatic mode on purpose: at the
 * minimum wage the automatic answer is zero (item 17), and a test whose every
 * expectation is zero cannot tell a working calculation from a silent one.
 */

const AUGUST: YearMonth = { year: 2025, month: 8 };
const SALARY = 624765;
const FLAT = { mode: "percentage", percentage: 0.025 } as const;
const FLAT_TAX = 23300; // 2.5% of ₪9,307 = ₪232.675 -> ₪233

const worker = (incomeTax: IncomeTaxSetting): WorkerTerms & Employment => ({
  // Part 4's worker, but starting the application in the month itself, so the
  // replay is one month long and what is asserted is that month's own answer.
  employedSince: "2024-04-01",
  firstMonth: AUGUST,
  gender: "female",
  baseMonthlySalaryAgorot: SALARY,
  restDay: SATURDAY,
  restEveSupplementAgorot: 10000,
  recuperationMonth: 7,
  incomeTax,
  standingLines: [],
  country: "PH",
  openingPosition: {
    vacationDays: 0,
    sickDays: 0,
    vacationUsedThisYear: 0,
    holidayUsedThisYear: 0,
    // Paid in July 2025, as Part 4's own worker has it: without this the replay
    // catches the payment up in its first month and the gross is no longer the
    // workbook's (item 15).
    recuperationPaidIn: { year: 2025, month: 7 },
    advances: [],
  },
});

const august = (over: Partial<MonthFacts> = {}): MonthFacts => ({
  month: AUGUST,
  terms: {
    restDay: SATURDAY,
    restEveSupplementAgorot: 10000,
    recuperationMonth: 7,
    // **The terms are read off the month and never off the profile** (Part 3),
    // so this is the setting every expectation below is of. The repository is
    // what keeps a draft month's terms in step with the profile; by the time
    // the engine sees a month, the question is already settled.
    incomeTax: FLAT,
    standingLines: [],
  },
  confirmedWage: {
    baseAgorot: SALARY,
    minimumAgorot: SALARY,
    effectiveFrom: "2025-04-01",
  },
  // Part 4: one free Saturday on the 16th, two worked holidays on the 19th and
  // the 21st. They are what makes column F ₪2,559.
  spans: [
    { id: "free-16", kind: "freeRestDay", from: "2025-08-16", to: "2025-08-16" },
    { id: "hol-19", kind: "holiday", from: "2025-08-19", to: "2025-08-19", worked: true },
    { id: "hol-21", kind: "holiday", from: "2025-08-21", to: "2025-08-21", worked: true },
  ],
  advances: [],
  thirdPartyPayments: [],
  userLines: [],
  overrides: {},
  ...over,
});

const confirm = (
  facts: MonthFacts,
  profile: WorkerTerms & Employment,
  month: YearMonth = AUGUST,
) =>
  taxToConfirm(
    [facts],
    profile,
    "2025-08-31",
    SEEDED_RATES,
    SEEDED_TAX_BRACKETS,
    month,
  );

describe("the income tax a month is confirmed with", () => {
  /** The figure the screen shows and the action stores is worked out now, from
   * the month as it now stands. */
  it("takes the share the worker's terms withhold, of the month's own gross", () => {
    expect(confirm(august(), worker(FLAT))?.agorot).toBe(FLAT_TAX);
  });

  /**
   * **The question is asked again and not answered from the last time it was
   * asked** (item 17: a past month reproduces rather than recalculates, and
   * confirming is the moment that figure is set). A month exported once and
   * corrected since carries a figure that is no longer right, and it is exactly
   * that month the user is being asked about.
   *
   * **What it would catch**: the figure being read off the month, which passes
   * every first export and is wrong on every re-export after a correction —
   * the family would confirm the old number and file it again.
   */
  it("ignores the figure the month already carries", () => {
    const stored = august({ incomeTaxAgorot: 99900 });
    expect(confirm(stored, worker(FLAT))?.agorot).toBe(FLAT_TAX);
  });

  /** An override still wins on the sheet — it is left on the month and only the
   * figure under it is refreshed — so it must not stand in as the answer to
   * what the application makes of the month now. */
  it("ignores an amount typed over the tax row", () => {
    const overridden = august({
      overrides: { [lineKeys.incomeTax]: { agorot: 50000 } },
    });
    expect(confirm(overridden, worker(FLAT))?.agorot).toBe(FLAT_TAX);
  });

  /**
   * The setting reported is the month's own and never the profile's (Part 3).
   * A family that switched to a flat rate in September must not thereby restate
   * August, which was filed under `none` — so a month whose terms say one thing
   * is confirmed under that thing however the profile now reads.
   */
  it("reads the month's own terms and not the profile's", () => {
    const filed = august({
      confirmedAt: "2025-09-02T09:00:00.000Z",
      terms: { ...august().terms, incomeTax: { mode: "none" } },
    });
    const answer = confirm(filed, worker(FLAT));
    expect(answer?.setting).toEqual({ mode: "none" });
    // Nothing is withheld, said as a term of the employment rather than as a
    // zero nobody typed (item 17).
    expect(answer?.agorot).toBe(0);
  });

  /**
   * **What the sheet will print travels beside what is stored** (item 17). An
   * override replaces the calculated amount and leaves it standing underneath,
   * so both are needed: the screen shows the user the figure their file will
   * carry, and the action stores the one beneath it.
   *
   * **What it would catch**: the card showing ₪0.00 in front of a file that
   * prints ₪450, which is the one thing a confirmation may not do.
   */
  it("reports the amount typed over the row beside the one under it", () => {
    const overridden = august({
      overrides: { [lineKeys.incomeTax]: { agorot: 45000 } },
    });
    const answer = confirm(overridden, worker(FLAT));
    expect(answer?.manualAgorot).toBe(45000);
    expect(answer?.agorot).toBe(FLAT_TAX);
  });

  it("says there is no manual amount where nobody typed one", () => {
    expect(confirm(august(), worker(FLAT))?.manualAgorot).toBeNull();
  });

  it("reports the setting the figure was arrived at under", () => {
    expect(confirm(august(), worker(FLAT))?.setting).toEqual(FLAT);
  });

  it("says nothing about a month the worker does not have", () => {
    expect(confirm(august(), worker(FLAT), { year: 2025, month: 7 })).toBeNull();
  });
});

/**
 * The year with no bracket table (item 17: the line stays at zero and says so).
 *
 * 2030 is outside every seeded table, and the automatic mode is the only one
 * that needs a table at all — a flat rate and `none` are answers the statute's
 * brackets have nothing to do with.
 */
describe("a year the application holds no bracket table for", () => {
  const january2030: YearMonth = { year: 2030, month: 1 };
  const inThirty = (over: Partial<MonthFacts> = {}): MonthFacts => ({
    ...august(over),
    month: january2030,
    spans: [],
    terms: { ...august().terms, incomeTax: DEFAULT_INCOME_TAX },
  });
  const profile = {
    ...worker(DEFAULT_INCOME_TAX),
    firstMonth: january2030,
  };
  const ask = (facts: MonthFacts) =>
    taxToConfirm(
      [facts],
      profile,
      "2030-01-31",
      SEEDED_RATES,
      SEEDED_TAX_BRACKETS,
      january2030,
    );

  it("names the year, and leaves the figure at zero", () => {
    const answer = ask(inThirty());
    expect(answer?.missingTableYear).toBe(2030);
    expect(answer?.agorot).toBe(0);
  });

  /**
   * **It says so on a re-export too**, which the month's own warning does not:
   * a month already carrying a confirmed figure raises no missing-table warning,
   * because that figure is exactly what the table is not needed for. Confirming
   * again works the tax out afresh, so the table is needed again.
   *
   * **What it would catch**: the screen reading the month's warnings instead of
   * this calculation's — it would fall silent on the one export that is about
   * to replace a real figure with a zero.
   */
  it("still names it for a month that was confirmed once with a figure", () => {
    const answer = ask(
      inThirty({
        incomeTaxAgorot: 40000,
        confirmedAt: "2030-02-02T09:00:00.000Z",
      }),
    );
    expect(answer?.missingTableYear).toBe(2030);
    expect(answer?.agorot).toBe(0);
  });

  /** A flat rate is the figure an accountant handed the family, so a missing
   * bracket table has nothing to stop. */
  it("says nothing where the terms do not use the brackets", () => {
    const flat = { ...profile, incomeTax: FLAT };
    const answer = taxToConfirm(
      [{ ...inThirty(), terms: { ...august().terms, incomeTax: FLAT } }],
      flat,
      "2030-01-31",
      SEEDED_RATES,
      SEEDED_TAX_BRACKETS,
      january2030,
    );
    expect(answer?.missingTableYear).toBeNull();
    // 2.5% of a month with no holidays and no free rest day: the base and the
    // rest-eve supplement alone. Asserted as "something was withheld" rather
    // than as a figure, since January 2030's own gross is not a workbook one.
    expect(answer?.agorot).toBeGreaterThan(0);
  });
});

/**
 * **The whole series, every month at once, against the same question asked one
 * month at a time.**
 *
 * This is the only thing that makes the walk safe to share. The question
 * `taxToConfirm` answers is "what would confirming *this* month store", which
 * means setting that month's own stored figure aside — so the figure was
 * reached by its own walk of the employment, once per month. One walk can only
 * answer for all of them if a month's stored tax reaches nothing but its own
 * lines: `month.ts` reads it for the month's own tax row and `warnings.ts` for
 * the month's own missing-table warning, and what `calculateSeries` carries
 * between months is the vacation and sick balances and the two within-year day
 * counters, none of which it touches.
 *
 * **The oracle is the per-month walk, written here out of `calculateSeries`
 * itself** — the engine, not the module under test (`CLAUDE.md` rule 11). It is
 * the shape the screen used before it had an answer for the whole series, so a
 * month whose answer differs is a month this change would have silently moved.
 * Asserted for **every** month of the series rather than for a sampled one,
 * because the figure is not only drawn: `confirmMonthRecord` stores it.
 *
 * The series is forty months of the things that could break the argument — a
 * stored figure, an amount typed over the row, a spell crossing a month
 * boundary, a vacation run that empties the balance, three year boundaries,
 * two years the application holds no bracket table for, a July that owes
 * recuperation, and two months later than today.
 */
describe("every month's answer, against the same question asked one month at a time", () => {
  const FIRST: YearMonth = { year: 2025, month: 8 };
  const TODAY = "2028-11-18";

  /**
   * The month's third Saturday, which is where a free rest day may be marked —
   * the engine refuses one on any other day, and the 16th is a Saturday in two
   * of these forty-two months. Built in UTC and from whole days, as every date
   * in this application is (`CLAUDE.md`).
   */
  function thirdRestDay(month: YearMonth): string {
    const first = Date.UTC(month.year, month.month - 1, 1);
    const toSaturday = (6 - new Date(first).getUTCDay() + 7) % 7;
    return new Date(first + (toSaturday + 14) * 86_400_000).toISOString().slice(0, 10);
  }

  /** A month of the long series. Which of them carry what is decided by their
   * distance from the first, so the cases are spread over the years rather than
   * bunched in one of them. */
  function monthOf(month: YearMonth, index: number): MonthFacts {
    const spans: MonthFacts["spans"] = [];
    // A spell entered as one span across the turn of March 2026 into April.
    if (month.year === 2026 && month.month === 3) {
      spans.push({
        id: "sick-crossing-2026-03",
        kind: "sick",
        from: "2026-03-28",
        to: "2026-04-05",
      });
    }
    // Twenty days off in one run, which is more than a year's accrual: the
    // balance it leaves is what the months after it open on.
    if (month.year === 2027 && month.month === 5) {
      spans.push({
        id: "vacation-2027-05",
        kind: "vacation",
        from: "2027-05-07",
        to: "2027-05-26",
      });
    }
    // Only where nothing is marked yet: the vacation run above covers the third
    // Saturday of its own month, and one day cannot be two things (the engine
    // refuses it, and rightly).
    if (index % 7 === 0 && spans.length === 0) {
      const saturday = thirdRestDay(month);
      spans.push({
        id: `free-${yearMonthText(month)}`,
        kind: "freeRestDay",
        from: saturday,
        to: saturday,
      });
    }
    return {
      ...august(),
      month,
      spans,
      // The automatic mode on most months, so the bracket tables and their
      // absence are both exercised; a flat rate on every fourth, so a month
      // whose terms need no table sits beside them.
      terms: {
        ...august().terms,
        incomeTax: index % 4 === 0 ? FLAT : DEFAULT_INCOME_TAX,
      },
      // A figure already stored, as a month confirmed once and corrected since
      // carries. It must not be the answer, and it must not reach any other
      // month either.
      ...(index % 3 === 0 ? { incomeTaxAgorot: 99900 } : {}),
      // An amount typed over the tax row, which still wins on the sheet.
      ...(index % 5 === 0
        ? { overrides: { [lineKeys.incomeTax]: { agorot: 45000 } } }
        : {}),
    };
  }

  const months = eachMonth(FIRST, { year: 2029, month: 1 }).map(monthOf);
  const profile = { ...worker(DEFAULT_INCOME_TAX), firstMonth: FIRST };

  /** The module's own answer for one month, from the one walk of the series. */
  const answerFor = (month: YearMonth) =>
    taxesToConfirm(months, profile, TODAY, SEEDED_RATES, SEEDED_TAX_BRACKETS).get(
      yearMonthText(month),
    ) ?? null;

  /**
   * What the screen used to ask, month by month: the series walked with this
   * one month's stored figure and typed-over amount set aside, and the month's
   * own tax row read off it.
   */
  function perMonthWalk(month: YearMonth): TaxToConfirm | null {
    const entry = calculateSeries(
      months.map((facts) => {
        if (!sameMonth(facts.month, month)) return facts;
        const { incomeTaxAgorot, ...rest } = facts;
        void incomeTaxAgorot;
        const overrides = { ...facts.overrides };
        delete overrides[lineKeys.incomeTax];
        return { ...rest, overrides };
      }),
      profile,
      TODAY,
      SEEDED_RATES,
      SEEDED_TAX_BRACKETS,
    ).find((one) => sameMonth(one.facts.month, month));
    if (entry === undefined) return null;
    const typed = months.find((facts) => sameMonth(facts.month, month))
      ?.overrides[lineKeys.incomeTax];
    return {
      agorot: Math.abs(
        entry.result.closing.find((row) => row.key === lineKeys.incomeTax)?.amount ?? 0,
      ),
      setting: entry.facts.terms.incomeTax,
      missingTableYear: entry.result.warnings.some(
        (warning) => warning.key === "taxBracketsMissing",
      )
        ? month.year
        : null,
      manualAgorot: typed === undefined ? null : Math.abs(typed.agorot),
    };
  }

  it("is forty-two months long, two of them later than today", () => {
    // The fixture said out loud, so a change that shortened it cannot quietly
    // reduce what the agreement below covers.
    expect(months).toHaveLength(42);
    expect(months.filter((facts) => facts.month.year === 2028)).toHaveLength(12);
  });

  it("answers every month exactly as its own walk does", () => {
    for (const { month } of months) {
      expect({ month, answer: answerFor(month) }).toEqual({
        month,
        answer: perMonthWalk(month),
      });
    }
  });

  /**
   * The single-month call is the same answer and not a second implementation of
   * it — the two readers of this figure are the screen and `confirmMonthRecord`,
   * and a path of its own for either is a figure that can drift from the one the
   * user was shown (`CLAUDE.md` rule 12).
   */
  it("answers one month the same way it answers all of them", () => {
    for (const { month } of months) {
      expect(
        taxToConfirm(months, profile, TODAY, SEEDED_RATES, SEEDED_TAX_BRACKETS, month),
      ).toEqual(answerFor(month));
    }
  });

  it("says nothing for the two months later than today, from either", () => {
    for (const month of [
      { year: 2028, month: 12 },
      { year: 2029, month: 1 },
    ]) {
      expect(answerFor(month)).toBeNull();
      expect(perMonthWalk(month)).toBeNull();
    }
  });

  /**
   * The series is not answering zero everywhere, which a test comparing two
   * calculations could otherwise do while proving nothing.
   *
   * The figures are the oracle's, so this is a floor and not a figure: what it
   * holds is that real amounts, real settings, a real missing table and a real
   * typed amount all appear among the forty — otherwise the agreement above is
   * an agreement about nulls.
   */
  it("has something to disagree about", () => {
    const answers = months
      .map(({ month }) => answerFor(month))
      .filter((answer): answer is TaxToConfirm => answer !== null);
    expect(answers.filter((answer) => answer.agorot > 0).length).toBeGreaterThan(5);
    expect(answers.filter((answer) => answer.manualAgorot !== null).length).toBeGreaterThan(
      3,
    );
    expect(
      answers.filter((answer) => answer.missingTableYear !== null).length,
    ).toBeGreaterThan(5);
    expect(new Set(answers.map((answer) => answer.setting.mode)).size).toBe(2);
  });
});
