import { describe, expect, it } from "vitest";
import {
  advanceKey,
  advanceLedger,
  advancesOwedAfter,
  blockingConfirmedMonth,
  duplicateAdvanceMovements,
  nextAdvanceNumber,
  reviewAdvance,
  reviewAdvanceEdit,
  reviewAdvanceSplit,
  splitInstalments,
  splitSpan,
  SPLIT_MONTHS_LIMIT,
  whyRemovalIsRefused,
  withUpdatedAdvance,
  withoutAdvance,
} from "@/lib/engine/advances";
import type {
  AdvanceDraft,
  AdvanceRefusal,
  AdvanceStanding,
} from "@/lib/engine/advances";
import { he } from "@/lib/i18n/he";
import type { Advance, MonthFacts, OpeningPosition } from "@/lib/engine/types";
import type { YearMonth } from "@/lib/types";

/**
 * Advances, given and repaid (specs.md item 20).
 *
 * **Every figure below is stated by hand and none is read back from the
 * module.** They are round sums of the kind item 6 says a family states once,
 * and each expectation is what the criterion says should follow from them: a
 * debt is the principal less every repayment recorded against it in any month,
 * a number is minted one past the highest the worker carries, and the three
 * refusals are the three the criterion names.
 */

/** ₪2,000 given before the application existed, ₪500 of it already repaid — so
 * ₪1,500 is still owed on it (specs.md item 6: the family states this once). */
const OPENING_PRINCIPAL = 200000;
const OPENING_REPAID = 50000;
const OPENING_OUTSTANDING = 150000;

const february: YearMonth = { year: 2026, month: 2 };
const march: YearMonth = { year: 2026, month: 3 };
const april: YearMonth = { year: 2026, month: 4 };

const opening = (advances: OpeningPosition["advances"] = []): OpeningPosition => ({
  vacationDays: 0,
  sickDays: 0,
  vacationUsedThisYear: 0,
  holidayUsedThisYear: 0,
  recuperationPaidIn: null,
  advances,
});

const monthOf = (month: YearMonth, advances: Advance[]) => ({ month, advances });

const granted = (number: number, agorot: number, note?: string): Advance => ({
  number,
  kind: "granted",
  agorot,
  ...(note === undefined ? {} : { note }),
});

const repaid = (number: number, agorot: number): Advance => ({
  number,
  kind: "repaid",
  agorot,
});

/** A grant carries the day the money was handed over, inside the month it is
 * recorded in (item 20) — March here, which is the month the shared context
 * below is for. */
const GIVEN_ON_IN_MARCH = "2026-03-10";

const draft = (over: Partial<AdvanceDraft> = {}): AdvanceDraft =>
  ({
    kind: "granted",
    amount: "3000",
    note: "",
    givenOn: GIVEN_ON_IN_MARCH,
    ...over,
  }) as AdvanceDraft;

describe("what is still owed on an advance", () => {
  /**
   * The opening position is where an employment already running joins the
   * application (item 6), and an advance in it was given before there was a
   * month to record it in — so nothing granted it and no month is too early to
   * repay it in.
   */
  it("starts from the opening position, which no month granted", () => {
    const ledger = advanceLedger(
      opening([
        {
          number: 1,
          principalAgorot: OPENING_PRINCIPAL,
          repaidAgorot: OPENING_REPAID,
        },
      ]),
      [],
    );

    expect(ledger).toEqual([
      {
        number: 1,
        principalAgorot: OPENING_PRINCIPAL,
        repaidAgorot: OPENING_REPAID,
        outstandingAgorot: OPENING_OUTSTANDING,
        grantedIn: null,
        // Repaid before the application existed, so the one instalment has no
        // month to name it by (item 6).
        instalments: [{ month: null, agorot: OPENING_REPAID }],
      },
    ]);
  });

  /**
   * ₪3,000 given in February and ₪1,000 repaid in each of March and April
   * leaves ₪1,000 owed. The figure cannot be read off any one of those three
   * months, which is the whole reason the walk exists.
   */
  it("is the principal less every repayment, whichever month recorded it", () => {
    const ledger = advanceLedger(opening(), [
      monthOf(february, [granted(1, 300000)]),
      monthOf(march, [repaid(1, 100000)]),
      monthOf(april, [repaid(1, 100000)]),
    ]);

    expect(ledger).toEqual([
      {
        number: 1,
        principalAgorot: 300000,
        repaidAgorot: 200000,
        outstandingAgorot: 100000,
        grantedIn: february,
        instalments: [
          { month: march, agorot: 100000 },
          { month: april, agorot: 100000 },
        ],
      },
    ]);
  });

  /**
   * The months are sorted here rather than trusted from the caller: an unsorted
   * array does not fail, it merely names the wrong month as the one the advance
   * was granted in — and a repayment before the grant would then be accepted.
   *
   * **It takes two grants on one number to test that at all**, which is why
   * this reads as an odd month pair. With a single grant the answer is the same
   * whatever order the months arrive in, so the first version of this test
   * passed with the sort deleted: it asserted the property without exercising
   * it. Two grants cannot arise from this application — a number is minted past
   * the highest the worker carries — and that is exactly why the sort is here,
   * as the same defence against an assembled array that `calculateSeries` keeps
   * for the balances.
   */
  it("names the earliest month that granted an advance, in any order", () => {
    const [standing] = advanceLedger(opening(), [
      monthOf(april, [granted(1, 100000)]),
      monthOf(february, [granted(1, 300000)]),
    ]);

    expect(standing.grantedIn).toEqual(february);
    expect(standing.principalAgorot).toBe(400000);
  });

  it("keeps each numbered advance apart and reports them in order", () => {
    const ledger = advanceLedger(
      opening([{ number: 1, principalAgorot: 200000, repaidAgorot: 0 }]),
      [
        monthOf(march, [granted(2, 500000)]),
        monthOf(april, [repaid(2, 120000), repaid(1, 50000)]),
      ],
    );

    expect(ledger.map((standing) => standing.number)).toEqual([1, 2]);
    expect(ledger[0].outstandingAgorot).toBe(150000);
    expect(ledger[1].outstandingAgorot).toBe(380000);
  });
});

/**
 * The months an advance was repaid in (specs.md item 20).
 *
 * Every figure here is stated by hand, as above: ₪3,000 given in February and
 * ₪1,000 taken in each of three months is the arrangement item 20 describes,
 * and the instalments are those three months with those amounts. Nothing is
 * read back from the module.
 */
/**
 * What a month's own sheet reports as still owed (item 13), which is not the
 * ledger's employment-wide figure.
 *
 * **The figures are stated here and none is read back from the module.** ₪3,000
 * is granted in February and repaid ₪1,000 in March and ₪1,000 in April, so the
 * debt reads ₪3,000 at the end of February, ₪2,000 at the end of March and
 * ₪1,000 at the end of April — and the opening position's own ₪1,500 stands
 * beside it in every one of them, since it was owed before any of these months.
 *
 * **What it would catch** is the behaviour this replaced: one figure for the
 * whole employment, drawn on every month, so April's repayment changed what
 * February's filed sheet said was owed at the time.
 */
describe("what was still owed at the end of one month", () => {
  const months = [
    monthOf(february, [granted(1, 300000)]),
    monthOf(march, [repaid(1, 100000)]),
    monthOf(april, [repaid(1, 100000)]),
  ];

  it("counts only the months up to and including the one asked about", () => {
    const owed = (month: YearMonth) =>
      advancesOwedAfter(opening([
        { number: 9, principalAgorot: OPENING_PRINCIPAL, repaidAgorot: OPENING_REPAID },
      ]), months, month);

    // ₪1,500 of the opening advance throughout, and the grant on top of it.
    expect(owed(february)).toBe(OPENING_OUTSTANDING + 300000);
    expect(owed(march)).toBe(OPENING_OUTSTANDING + 200000);
    expect(owed(april)).toBe(OPENING_OUTSTANDING + 100000);
  });

  /** A month before the grant owes the opening position and nothing else —
   * the cut is "up to this month", not "every month this worker has". */
  it("knows nothing of a grant made after the month asked about", () => {
    expect(
      advancesOwedAfter(
        opening([
          { number: 9, principalAgorot: OPENING_PRINCIPAL, repaidAgorot: OPENING_REPAID },
        ]),
        months,
        { year: 2026, month: 1 },
      ),
    ).toBe(OPENING_OUTSTANDING);
  });

  /** The regression itself: a repayment recorded a year later leaves an
   * earlier month's figure exactly where it was. */
  it("does not let a later repayment change an earlier month's figure", () => {
    const withALateOne = [...months, monthOf({ year: 2027, month: 4 }, [repaid(1, 100000)])];
    expect(advancesOwedAfter(opening(), withALateOne, march)).toBe(200000);
    expect(advancesOwedAfter(opening(), withALateOne, { year: 2027, month: 4 })).toBe(0);
  });
});

describe("the months an advance was repaid in", () => {
  it("names each month and what it took, oldest first", () => {
    const [standing] = advanceLedger(opening(), [
      monthOf(february, [granted(1, 300000)]),
      monthOf(march, [repaid(1, 100000)]),
      monthOf(april, [repaid(1, 100000)]),
    ]);

    expect(standing.instalments).toEqual([
      { month: march, agorot: 100000 },
      { month: april, agorot: 100000 },
    ]);
  });

  /**
   * Oldest first is the sort's doing and not a second ordering beside it, so
   * the months arrive out of order here — the same defence the grant month
   * gets above.
   */
  it("reads oldest first however the months arrive", () => {
    const [standing] = advanceLedger(opening(), [
      monthOf(april, [repaid(1, 20000)]),
      monthOf(february, [granted(1, 300000)]),
      monthOf(march, [repaid(1, 100000)]),
    ]);

    expect(standing.instalments).toEqual([
      { month: march, agorot: 100000 },
      { month: april, agorot: 20000 },
    ]);
  });

  /**
   * **The invariant a reader checks by eye**: the list adds up to the figure
   * printed beside it. The opening position's lump is in the list for exactly
   * this reason — left out, ₪500 of what was repaid would have nothing on
   * screen to account for it.
   */
  it("adds up to what was repaid, the opening position's own lump included", () => {
    const [standing] = advanceLedger(
      opening([
        {
          number: 1,
          principalAgorot: OPENING_PRINCIPAL,
          repaidAgorot: OPENING_REPAID,
        },
      ]),
      [monthOf(march, [repaid(1, 100000)])],
    );

    expect(standing.instalments).toEqual([
      { month: null, agorot: OPENING_REPAID },
      { month: march, agorot: 100000 },
    ]);
    expect(
      standing.instalments.reduce((sum, one) => sum + one.agorot, 0),
    ).toBe(OPENING_REPAID + 100000);
    expect(standing.repaidAgorot).toBe(OPENING_REPAID + 100000);
  });

  it("is empty for an advance nothing has repaid", () => {
    const [standing] = advanceLedger(opening(), [
      monthOf(february, [granted(1, 300000)]),
    ]);

    expect(standing.instalments).toEqual([]);
  });

  /**
   * A split writes its repayments into the months to come as it is entered, and
   * `calculateSeries` values no month after today's (item 21) — so this list is
   * the only place those instalments can be seen before those months arrive.
   */
  it("holds a month ahead of the one the grant was made in", () => {
    const may: YearMonth = { year: 2026, month: 5 };
    const [standing] = advanceLedger(opening(), [
      monthOf(february, [granted(1, 300000)]),
      monthOf(march, [repaid(1, 100000)]),
      monthOf(april, [repaid(1, 100000)]),
      monthOf(may, [repaid(1, 100000)]),
    ]);

    expect(standing.instalments).toEqual([
      { month: march, agorot: 100000 },
      { month: april, agorot: 100000 },
      { month: may, agorot: 100000 },
    ]);
    expect(standing.outstandingAgorot).toBe(0);
  });
});

describe("the number an advance gets", () => {
  it("is 1 for a worker who has none", () => {
    expect(nextAdvanceNumber([])).toBe(1);
  });

  /**
   * One past the highest and never into a gap. The number addresses the closing
   * block's rows and any override typed over one (item 17), so reusing the
   * number of an advance that was removed would point a stored figure at a debt
   * it was never typed against.
   */
  it("counts past the highest the worker carries and never fills a gap", () => {
    const ledger: AdvanceStanding[] = [1, 4].map((number) => ({
      number,
      principalAgorot: 100000,
      repaidAgorot: 0,
      outstandingAgorot: 100000,
      grantedIn: null,
      instalments: [],
    }));

    expect(nextAdvanceNumber(ledger)).toBe(5);
  });
});

describe("giving an advance", () => {
  const context = {
    ledger: advanceLedger(opening(), [monthOf(february, [granted(1, 300000)])]),
    monthAdvances: [],
    month: march,
  };

  it("mints the number and holds the amount positive", () => {
    // ₪2,500.50 is handed over as ₪2,501: an advance is an amount and is a
    // whole shekel from the moment it is recorded (specs.md item 3).
    const reviewed = reviewAdvance(draft({ amount: "2,500.50" }), context);
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    expect(reviewed.advance).toEqual({
      number: 2,
      kind: "granted",
      agorot: 250100,
      givenOn: GIVEN_ON_IN_MARCH,
    });
  });

  it("carries the reason where she gave one, and no key where she did not", () => {
    const withNote = reviewAdvance(draft({ note: " סוכם בעל פה " }), context);
    expect(withNote.ok && withNote.advance.note).toBe("סוכם בעל פה");

    const without = reviewAdvance(draft({ note: "   " }), context);
    expect(without.ok && "note" in without.advance).toBe(false);
  });

  /**
   * A grant's number is minted past everything the ledger carries, and the
   * ledger counts this month — so a grant cannot collide with a movement the
   * month already records, whatever else is in it. This is the assertion that
   * says why `reviewAdvance` has no duplicate check on the granting side.
   */
  it("gives a grant a number no movement of this month already holds", () => {
    const alreadyHere = [granted(2, 100000), repaid(1, 50000)];
    const reviewed = reviewAdvance(draft({ amount: "800", givenOn: "2026-04-10" }), {
      ledger: advanceLedger(opening(), [
        monthOf(february, [granted(1, 300000)]),
        monthOf(april, alreadyHere),
      ]),
      monthAdvances: alreadyHere,
      month: april,
    });
    expect(reviewed.ok && reviewed.advance.number).toBe(3);
  });

  /** The user never types a minus: the direction of a movement is its `kind`,
   * so a typed sign could only disagree with the label beside it (item 20). */
  it("refuses an amount that is not one, a minus, and zero", () => {
    for (const amount of ["", "  ", "לא סכום", "-500", "0", "0.00"]) {
      expect(reviewAdvance(draft({ amount }), context)).toEqual({
        ok: false,
        reason: "amount",
      });
    }
  });
});

describe("repaying an advance", () => {
  /** ₪3,000 given in February, ₪1,000 of it repaid in March: ₪2,000 is owed. */
  const ledger = advanceLedger(opening(), [
    monthOf(february, [granted(1, 300000)]),
    monthOf(march, [repaid(1, 100000)]),
  ]);

  const repay = (over: Partial<Extract<AdvanceDraft, { kind: "repaid" }>> = {}) =>
    reviewAdvance(
      { kind: "repaid", number: 1, amount: "1000", note: "", ...over },
      { ledger, monthAdvances: [], month: april },
    );

  it("takes an instalment the user chose for this month alone", () => {
    const reviewed = repay({ amount: "750" });
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    expect(reviewed.advance).toEqual({ number: 1, kind: "repaid", agorot: 75000 });
  });

  /** ₪2,000 is what is left, so ₪2,000 settles it and ₪2,000.01 is more than
   * the debt. Money withheld beyond the debt is not an advance at all — it is a
   * deduction, which item 20's own lines already express. */
  it("takes exactly what is left and refuses one agora more", () => {
    expect(repay({ amount: "2000" }).ok).toBe(true);
    expect(repay({ amount: "2000.01" })).toEqual({
      ok: false,
      reason: "advanceOverRepaid",
    });
  });

  it("refuses an advance the worker does not have", () => {
    expect(repay({ number: 7 })).toEqual({
      ok: false,
      reason: "advanceUnknown",
    });
  });

  /** The month it was granted in is the first month it can be repaid in — and
   * that month itself is allowed, because a family may hand over an advance and
   * take the first instalment back in the same month. */
  it("refuses a month before the advance was given, and takes the month itself", () => {
    const inMonth = (month: YearMonth) =>
      reviewAdvance(
        { kind: "repaid", number: 1, amount: "500", note: "" },
        { ledger, monthAdvances: [], month },
      );

    expect(inMonth({ year: 2026, month: 1 })).toEqual({
      ok: false,
      reason: "advanceNotYetGiven",
    });
    expect(inMonth(february).ok).toBe(true);
  });

  /** An advance carried in from the opening position was given before the
   * application existed, so there is no month it is too early to repay it in
   * (item 6). */
  it("takes a repayment of an opening-position advance in any month", () => {
    const fromOpening = advanceLedger(
      opening([
        {
          number: 1,
          principalAgorot: OPENING_PRINCIPAL,
          repaidAgorot: OPENING_REPAID,
        },
      ]),
      [],
    );

    const reviewed = reviewAdvance(
      { kind: "repaid", number: 1, amount: "1500", note: "" },
      { ledger: fromOpening, monthAdvances: [], month: { year: 2026, month: 1 } },
    );
    expect(reviewed.ok).toBe(true);
  });

  /**
   * Two repayments of one advance in one month share a key, so neither could be
   * overridden or explained apart from the other (items 17, 24). The refusal
   * comes before the amount is read, because the sentence the user needs is
   * that the month already records one — not that their figure is wrong.
   */
  it("refuses a second repayment in the same month, before reading the amount", () => {
    const second = reviewAdvance(
      { kind: "repaid", number: 1, amount: "לא סכום", note: "" },
      { ledger, monthAdvances: [repaid(1, 50000)], month: april },
    );
    expect(second).toEqual({ ok: false, reason: "advanceRecordedTwice" });
  });

  /** A month may grant one advance and repay another, and may even repay the
   * one it granted: what the key forbids is two movements of the *same* kind. */
  it("takes a repayment in a month that already records a grant", () => {
    const alsoGranted = reviewAdvance(
      { kind: "repaid", number: 1, amount: "500", note: "" },
      { ledger, monthAdvances: [granted(2, 100000)], month: april },
    );
    expect(alsoGranted.ok).toBe(true);
  });
});

/** The key is a **stored** value: `MonthFacts.overrides` is keyed by it
 * (item 17), so it is pinned here rather than left to be discovered when an
 * override silently stops reaching its row. */
describe("how a movement is addressed", () => {
  it("names the advance and the movement", () => {
    expect(advanceKey(3, "repaid")).toBe("advance.3.repaid");
    expect(advanceKey(3, "granted")).toBe("advance.3.granted");
  });
});

describe("removing a movement", () => {
  const month = {
    advances: [granted(1, 300000), repaid(1, 100000), repaid(2, 50000)],
    overrides: {
      [advanceKey(1, "repaid")]: { agorot: 90000 },
      [advanceKey(1, "granted")]: { agorot: 300000 },
      base: { agorot: 624765 },
    },
  } satisfies Pick<MonthFacts, "advances" | "overrides">;

  it("takes that movement and no other", () => {
    const after = withoutAdvance(month, 1, "repaid");
    expect(after.advances).toEqual([granted(1, 300000), repaid(2, 50000)]);
  });

  /** An override is addressed by the row's own key, so one left behind is an
   * amount waiting to reattach itself to a row that never asked for it
   * (items 17, 20). */
  it("takes the amount the user typed over it, and leaves every other one", () => {
    const after = withoutAdvance(month, 1, "repaid");
    expect(after.overrides).toEqual({
      [advanceKey(1, "granted")]: { agorot: 300000 },
      base: { agorot: 624765 },
    });
  });

  it("leaves the month it was given the same object never mutated", () => {
    withoutAdvance(month, 1, "repaid");
    expect(month.advances).toHaveLength(3);
    expect(Object.keys(month.overrides)).toHaveLength(3);
  });
});

describe("two movements of one kind on one advance", () => {
  it("are reported once each, and a grant beside a repayment is not one", () => {
    expect(
      duplicateAdvanceMovements([granted(1, 300000), repaid(1, 100000)]),
    ).toEqual([]);

    expect(
      duplicateAdvanceMovements([
        repaid(1, 100000),
        repaid(1, 50000),
        repaid(1, 25000),
        repaid(2, 10000),
      ]),
    ).toEqual([[1, "repaid"]]);
  });
});

/**
 * **A grant is what makes the debt, so it cannot be taken away from under a
 * repayment** (specs.md item 20). It is the way into a negative balance that is
 * easy to miss, because it makes the debt smaller rather than the repayment
 * bigger — and the criterion refuses the state and not only the one direction
 * that reaches it.
 */
describe("removing a grant", () => {
  /** ₪3,000 given in February, ₪1,000 repaid in each of March and April: the
   * grant cannot go while ₪2,000 of repayments stand against it. */
  const ledger = advanceLedger(opening(), [
    monthOf(february, [granted(1, 300000)]),
    monthOf(march, [repaid(1, 100000)]),
    monthOf(april, [repaid(1, 100000)]),
  ]);

  const standing = ledger[0];

  it("is refused while a later month still repays it", () => {
    expect(whyRemovalIsRefused(standing, granted(1, 300000))).toBe(
      "advanceRepaidAlready",
    );
  });

  /** ₪3,000 given twice over — ₪2,000 in February and ₪1,000 in March, say —
   * still covers ₪2,000 of repayments once the smaller grant goes. What is
   * refused is the state, not the gesture. */
  it("is allowed while what is left still covers what was repaid", () => {
    const twoGrants = advanceLedger(opening(), [
      monthOf(february, [granted(1, 200000)]),
      monthOf(march, [granted(1, 100000), repaid(1, 100000)]),
      monthOf(april, [repaid(1, 100000)]),
    ]);

    expect(whyRemovalIsRefused(twoGrants[0], granted(1, 100000))).toBeNull();
  });

  /** Taking a repayment off only ever makes the debt larger, which is a
   * position the application can name. */
  it("never refuses a repayment", () => {
    expect(whyRemovalIsRefused(standing, repaid(1, 100000))).toBeNull();
  });

  /** A stale page can ask to remove a movement another gesture has already
   * taken off, and the answer to that is nothing rather than an error. */
  it("says nothing about a movement that is not there", () => {
    expect(whyRemovalIsRefused(standing, undefined)).toBeNull();
    expect(whyRemovalIsRefused(undefined, granted(1, 300000))).toBeNull();
  });

  it("is allowed once the repayments have gone", () => {
    const unrepaid = advanceLedger(opening(), [
      monthOf(february, [granted(1, 300000)]),
    ]);
    expect(whyRemovalIsRefused(unrepaid[0], granted(1, 300000))).toBeNull();
  });
});

/**
 * A movement is corrected **by editing the entry** (specs.md item 20): the
 * amount of an advance is what the user typed, so there is no derived figure
 * for an override to stand in front of.
 *
 * The figures are ₪3,000 given in February and ₪1,000 repaid in each of March
 * and April — the same debt the removal group above is built on, so what each
 * correction is allowed to reach is read off one ledger worked out by hand:
 * principal ₪3,000, repaid ₪2,000, ₪1,000 still owed.
 */
describe("correcting a movement", () => {
  const ledger = advanceLedger(opening(), [
    monthOf(february, [granted(1, 300000)]),
    monthOf(march, [repaid(1, 100000)]),
    monthOf(april, [repaid(1, 100000)]),
  ]);
  const standing = ledger[0];
  /** The grant is February's, so its day is judged against February (item 20).
   * The ninth is the day each correction below keeps unless it is the subject. */
  const GIVEN_ON_IN_FEBRUARY = "2026-02-09";
  const edit = (amount: string, note = "", givenOn = GIVEN_ON_IN_FEBRUARY) => ({
    amount,
    note,
    givenOn,
  });

  /** The number is the application's and the kind is the gesture: neither is in
   * the draft, so a correction cannot turn a grant into a repayment or mint a
   * second debt. */
  it("keeps the number and the kind, and takes the new amount and reason", () => {
    const reviewed = reviewAdvanceEdit(
      edit("2500", "  תוקן: ₪2,500 ולא ₪3,000  "),
      granted(1, 300000),
      standing,
      february,
    );
    expect(reviewed).toEqual({
      ok: true,
      advance: {
        number: 1,
        kind: "granted",
        agorot: 250000,
        note: "תוקן: ₪2,500 ולא ₪3,000",
        givenOn: GIVEN_ON_IN_FEBRUARY,
      },
    });
  });

  it("drops a reason emptied out, rather than storing an empty one", () => {
    const reviewed = reviewAdvanceEdit(edit("2500"), granted(1, 300000, "ישן"), standing, february);
    expect(reviewed).toEqual({
      ok: true,
      advance: {
        number: 1,
        kind: "granted",
        agorot: 250000,
        givenOn: GIVEN_ON_IN_FEBRUARY,
      },
    });
  });

  it("refuses an amount that is not one, a minus, and zero", () => {
    for (const amount of ["", "כן", "-100", "0"]) {
      expect(reviewAdvanceEdit(edit(amount), granted(1, 300000), standing, february)).toEqual({
        ok: false,
        reason: "amount",
      });
    }
  });

  /** ₪2,000 has been repaid, so the grant may come down to ₪2,000 and no
   * further — below it the advance owes a negative balance, which is the state
   * item 20 refuses whichever gesture reaches it. The figure below is ₪1,999 and
   * not ₪1,999.99, which is the same shekel: a correction is an amount and is
   * rounded away from zero, so ₪1,999.99 *is* ₪2,000 and would be accepted
   * (item 3). */
  it("refuses a grant corrected below what has already been repaid", () => {
    expect(reviewAdvanceEdit(edit("1999"), granted(1, 300000), standing, february)).toEqual({
      ok: false,
      reason: "advanceBelowRepaid",
    });
    expect(reviewAdvanceEdit(edit("2000"), granted(1, 300000), standing, february)).toEqual({
      ok: true,
      advance: {
        number: 1,
        kind: "granted",
        agorot: 200000,
        givenOn: GIVEN_ON_IN_FEBRUARY,
      },
    });
  });

  /** ₪1,000 is still owed **beside** the ₪1,000 this movement itself repaid, so
   * April's instalment may grow to ₪2,000 and no further. The comparison is
   * against what the standing would become, because the movement being
   * corrected is already inside the figures the ledger counted — an edit judged
   * against the ₪1,000 outstanding alone would refuse raising it by an agora. */
  it("refuses a repayment corrected past the debt, and takes what exactly clears it", () => {
    expect(reviewAdvanceEdit(edit("2000.01"), repaid(1, 100000), standing, february)).toEqual({
      ok: false,
      reason: "advanceOverRepaid",
    });
    expect(reviewAdvanceEdit(edit("2000"), repaid(1, 100000), standing, february)).toEqual({
      ok: true,
      advance: { number: 1, kind: "repaid", agorot: 200000 },
    });
  });

  /**
   * **The day a grant was given is corrected like its amount** (item 17: the
   * entry is corrected in everything it records; item 20: a grant records the
   * day). It is the one field a wrong value could otherwise never be put right
   * in: a grant with repayments standing against it cannot be removed and
   * entered again (`whyRemovalIsRefused`), so a date typed wrong would stay
   * wrong for the life of the employment.
   *
   * The amount is unchanged here on purpose — ₪3,000 corrected to ₪3,000 — so
   * what the assertion measures is the date alone.
   */
  it("moves a grant's day to another day of the same month", () => {
    const movement: Advance = { ...granted(1, 300000), givenOn: "2026-02-09" };
    expect(
      reviewAdvanceEdit(edit("3000", "", "2026-02-20"), movement, standing, february),
    ).toEqual({
      ok: true,
      advance: {
        number: 1,
        kind: "granted",
        agorot: 300000,
        givenOn: "2026-02-20",
      },
    });
  });

  /**
   * **The month it is recorded in and not the day it used to hold.** A grant
   * recorded as February's and dated March is the contradiction item 20 refuses
   * where the date is entered, and a correction is the other way to reach it;
   * nothing typed and something that is not a date are the same refusal, for
   * the reason `AdvanceRefusal` gives.
   *
   * **The old date is not kept as a fallback**, which is what the last case
   * says: a correction that silently restored February's ninth would store a
   * date the user had just cleared, and the screen would show a day they had
   * not typed.
   */
  it("refuses a grant's day outside the month it is recorded in, and refuses none", () => {
    const movement: Advance = { ...granted(1, 300000), givenOn: "2026-02-09" };
    for (const typed of ["2026-03-01", "2026-01-31", "", "ה-9 בפברואר", "2026-02-30"]) {
      expect(
        reviewAdvanceEdit(edit("3000", "", typed), movement, standing, february),
      ).toEqual({ ok: false, reason: "advanceDate" });
    }
  });

  /**
   * **A grant stored with no day is completed by the correction**, not kept
   * dateless: item 20 says a grant recorded in a month carries the day it was
   * given, and `seed.ts` writes one without — the ordinary case for every
   * advance granted before the field was asked for. So the same refusal stands
   * here as on a grant being given, and the field asks for the day rather than
   * accepting the amount alone.
   */
  it("gives a dateless grant the day typed, and refuses the correction with none", () => {
    expect(
      reviewAdvanceEdit(edit("3000", "", "2026-02-18"), granted(1, 300000), standing, february),
    ).toEqual({
      ok: true,
      advance: {
        number: 1,
        kind: "granted",
        agorot: 300000,
        givenOn: "2026-02-18",
      },
    });
    expect(
      reviewAdvanceEdit(edit("3000", "", ""), granted(1, 300000), standing, february),
    ).toEqual({ ok: false, reason: "advanceDate" });
  });

  /**
   * **A repayment is dated by the month it is entered for** (item 20), so the
   * panel does not ask and a date that arrives all the same is ignored rather
   * than refused — a refusal would be about a field the screen never showed.
   */
  it("ignores a date sent with a repayment's correction", () => {
    expect(
      reviewAdvanceEdit(edit("500", "", "2026-02-20"), repaid(1, 100000), standing, february),
    ).toEqual({
      ok: true,
      advance: { number: 1, kind: "repaid", agorot: 50000 },
    });
  });

  /** A grant raised is never refused: it only ever makes the debt larger. */
  it("takes a grant corrected upwards", () => {
    expect(reviewAdvanceEdit(edit("4000"), granted(1, 300000), standing, february)).toEqual({
      ok: true,
      advance: {
        number: 1,
        kind: "granted",
        agorot: 400000,
        givenOn: GIVEN_ON_IN_FEBRUARY,
      },
    });
  });
});

describe("a month with a movement corrected", () => {
  const month = {
    advances: [granted(1, 300000), repaid(1, 100000), repaid(2, 50000)],
    overrides: {
      [advanceKey(1, "repaid")]: { agorot: 90000 },
      base: { agorot: 624765 },
    },
  } satisfies Pick<MonthFacts, "advances" | "overrides">;

  it("replaces that movement in place and leaves every other one", () => {
    const after = withUpdatedAdvance(month, repaid(1, 120000));
    expect(after.advances).toEqual([
      granted(1, 300000),
      repaid(1, 120000),
      repaid(2, 50000),
    ]);
  });

  /** The row keeps its key, so an override left on it would print the old
   * figure over the corrected one, marked manual (items 17, 20). */
  it("takes the amount the user typed over that row, and leaves every other one", () => {
    const after = withUpdatedAdvance(month, repaid(1, 120000));
    expect(after.overrides).toEqual({ base: { agorot: 624765 } });
  });

  it("leaves the month it was given the same object never mutated", () => {
    withUpdatedAdvance(month, repaid(1, 120000));
    expect(month.advances).toEqual([
      granted(1, 300000),
      repaid(1, 100000),
      repaid(2, 50000),
    ]);
    expect(Object.keys(month.overrides)).toHaveLength(2);
  });
});

/** The reason travels with the standing and not only with the movement,
 * because a later month is exactly the reader item 20 says it is for. */
describe("the reason an advance was given", () => {
  it("is carried forward from the month that gave it", () => {
    const [standing] = advanceLedger(opening(), [
      monthOf(february, [granted(1, 300000, "לטיסה הביתה")]),
      monthOf(april, [repaid(1, 100000)]),
    ]);
    expect(standing.note).toBe("לטיסה הביתה");
  });

  it("comes from the opening position where that is where the advance came from", () => {
    const [standing] = advanceLedger(
      opening([
        {
          number: 1,
          principalAgorot: OPENING_PRINCIPAL,
          repaidAgorot: OPENING_REPAID,
          note: "מלפני המעבר ליישום",
        },
      ]),
      [],
    );
    expect(standing.note).toBe("מלפני המעבר ליישום");
  });
});

/**
 * The day the money was handed over (specs.md item 20).
 *
 * **Every date here is stated and none is read from a clock**: the engine reads
 * none, and the month a grant is recorded in is what the date is held against.
 */
describe("the day an advance was given", () => {
  const context = {
    ledger: advanceLedger(opening(), []),
    monthAdvances: [],
    month: march,
  };

  it("is stored as the grant's own, inside the month it is recorded in", () => {
    const reviewed = reviewAdvance(draft({ givenOn: "2026-03-31" }), context);
    expect(reviewed.ok && reviewed.advance.givenOn).toBe("2026-03-31");
  });

  /**
   * Missing, not a date, and outside the month are one refusal: a grant dated in
   * April and recorded as March's is a contradiction rather than a choice, and
   * what the user does about all three is put a day of this month in the field.
   */
  it("refuses nothing, a non-date, and a day of another month", () => {
    for (const givenOn of ["", "   ", "10.3.2026", "2026-02-28", "2026-04-01"]) {
      expect(reviewAdvance(draft({ givenOn }), context)).toEqual({
        ok: false,
        reason: "advanceDate",
      });
    }
  });

  /** A repayment is dated by the month it is entered for, so there is no field
   * on it and nothing to refuse. */
  it("is not asked of a repayment", () => {
    const reviewed = reviewAdvance(
      { kind: "repaid", number: 1, amount: "500", note: "" },
      {
        ledger: advanceLedger(opening(), [monthOf(february, [granted(1, 300000)])]),
        monthAdvances: [],
        month: march,
      },
    );
    expect(reviewed.ok && "givenOn" in reviewed.advance).toBe(false);
  });

  /**
   * A correction of the amount leaves the day alone — the panel opens holding
   * it, so what comes back is what was there. Without the field the first
   * correction of a figure would drop the date in silence, with nothing on the
   * screen to say there had been one.
   */
  it("survives a correction of the amount", () => {
    const movement: Advance = {
      number: 1,
      kind: "granted",
      agorot: 300000,
      givenOn: "2026-02-14",
    };
    const reviewed = reviewAdvanceEdit(
      { amount: "2500", note: "", givenOn: "2026-02-14" },
      movement,
      {
        number: 1,
        principalAgorot: 300000,
        repaidAgorot: 0,
        outstandingAgorot: 300000,
        grantedIn: february,
        instalments: [],
      },
      february,
    );
    expect(reviewed.ok && reviewed.advance).toEqual({
      number: 1,
      kind: "granted",
      agorot: 250000,
      givenOn: "2026-02-14",
    });
  });
});

/**
 * A grant split into repayments as it is entered (specs.md item 20).
 *
 * **Every figure below is the user's own decision written out by hand.** ₪5,000
 * over three months is 1,666.66 / 1,666.66 / 1,666.68 — the even floor for as
 * long as possible and the odd figure once, at the end — and the three sum to
 * 500,000 agorot exactly, which is the whole point of the rule: money is integer
 * agorot, and a split that lost one would leave a debt no repayment could close,
 * since zero is refused as an amount.
 */
describe("splitting a grant across months", () => {
  const PRINCIPAL = 500000;
  const EVEN_THIRD = 166600;
  const LAST_THIRD = 166800;

  const context = {
    ledger: advanceLedger(opening(), [monthOf(february, [granted(1, 100000)])]),
    monthAdvances: [],
    month: march,
  };

  const splitDraft = (instalments: string[]) => ({
    amount: "5000",
    note: "",
    givenOn: GIVEN_ON_IN_MARCH,
    instalments,
  });

  it("divides evenly and gives the remainder to the last month", () => {
    expect(splitInstalments(PRINCIPAL, 3)).toEqual([
      EVEN_THIRD,
      EVEN_THIRD,
      LAST_THIRD,
    ]);
    expect(splitInstalments(PRINCIPAL, 1)).toEqual([PRINCIPAL]);
    // ₪1,001 over three: ₪333 twice and ₪335 once, which sums to the principal
    // where three equal thirds would lose two shekels.
    expect(splitInstalments(100100, 3)).toEqual([33300, 33300, 33500]);
    for (const [principal, count] of [
      [PRINCIPAL, 3],
      [PRINCIPAL, 7],
      [100100, 3],
      [100, 1],
    ] as const) {
      expect(
        splitInstalments(principal, count).reduce((sum, part) => sum + part, 0),
      ).toBe(principal);
    }
  });

  /** The month the advance was given in is the first month it may be repaid in
   * (item 20), so the span starts there and not in the month after it. */
  it("spans from the month the grant is recorded in", () => {
    expect(splitSpan(february, 3)).toEqual([february, march, april]);
    expect(splitSpan(february, 1)).toEqual([february]);
  });

  it("writes one ordinary repayment per month, summing to the grant exactly", () => {
    const reviewed = reviewAdvanceSplit(
      splitDraft(["1666", "1666", "1668"]),
      context,
      [],
    );
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    // The number is minted past the highest the worker carries, as any grant's
    // is: they already have advance 1.
    expect(reviewed.advance).toEqual({
      number: 2,
      kind: "granted",
      agorot: PRINCIPAL,
      givenOn: GIVEN_ON_IN_MARCH,
    });
    expect(reviewed.repayments).toEqual([
      { month: march, agorot: EVEN_THIRD },
      { month: april, agorot: EVEN_THIRD },
      { month: { year: 2026, month: 5 }, agorot: LAST_THIRD },
    ]);

    // **What the exact-sum rule is for**: replayed, the three close the debt and
    // leave nothing owed. 500,000 − 166,600 − 166,600 − 166,800 = 0.
    const ledger = advanceLedger(opening(), [
      monthOf(march, [
        reviewed.advance,
        repaid(2, reviewed.repayments[0].agorot),
      ]),
      monthOf(april, [repaid(2, reviewed.repayments[1].agorot)]),
      monthOf({ year: 2026, month: 5 }, [
        repaid(2, reviewed.repayments[2].agorot),
      ]),
    ]);
    expect(
      ledger.find((standing) => standing.number === 2)?.outstandingAgorot,
    ).toBe(0);
  });

  /** The amounts are the user's to set, and ₪2,000 / ₪1,000 / ₪2,000 is the
   * family's own agreement rather than an even division. */
  it("takes the amounts the user set", () => {
    const reviewed = reviewAdvanceSplit(
      splitDraft(["2000", "1000", "2000"]),
      context,
      [],
    );
    expect(reviewed.ok && reviewed.repayments.map((one) => one.agorot)).toEqual([
      200000, 100000, 200000,
    ]);
  });

  /** Summing to less than the grant is allowed and leaves the rest owed: only
   * repaying *more* than was given is refused (item 20). */
  it("allows a plan for less than the whole debt", () => {
    const reviewed = reviewAdvanceSplit(splitDraft(["1000", "1000"]), context, []);
    expect(reviewed.ok).toBe(true);
    if (!reviewed.ok) return;
    expect(reviewed.repayments.map((one) => one.agorot)).toEqual([
      100000, 100000,
    ]);
  });

  it("refuses instalments summing past the grant itself", () => {
    expect(
      reviewAdvanceSplit(splitDraft(["3000", "3000"]), context, []),
    ).toEqual({ ok: false, reason: "splitExceedsPrincipal" });
  });

  it("refuses an instalment that is not an amount, and zero", () => {
    for (const instalment of ["", "0", "-100", "לא סכום"]) {
      expect(
        reviewAdvanceSplit(splitDraft(["1000", instalment]), context, []),
      ).toEqual({ ok: false, reason: "amount" });
    }
  });

  it("refuses a span of no months and one past the limit", () => {
    expect(reviewAdvanceSplit(splitDraft([]), context, [])).toEqual({
      ok: false,
      reason: "splitMonths",
    });
    expect(
      reviewAdvanceSplit(
        splitDraft(Array.from({ length: SPLIT_MONTHS_LIMIT + 1 }, () => "1")),
        context,
        [],
      ),
    ).toEqual({ ok: false, reason: "splitMonths" });
  });

  /**
   * A filed month is never rewritten by an action taken elsewhere, so a confirmed
   * month anywhere in the span refuses the whole split — and the month is named,
   * because what the user does about it is shorten the span to before it.
   */
  it("refuses the whole split when a month in the span is confirmed", () => {
    expect(
      reviewAdvanceSplit(splitDraft(["1666.66", "1666.66", "1666.68"]), context, [
        april,
      ]),
    ).toEqual({ ok: false, reason: "confirmedMonthInSpan" });

    expect(blockingConfirmedMonth(splitSpan(march, 3), [april])).toEqual(april);
    // The earliest confirmed month in the span and not the last of them: it is
    // the one the span has to stop before.
    expect(
      blockingConfirmedMonth(splitSpan(march, 3), [
        { year: 2026, month: 5 },
        april,
      ]),
    ).toEqual(april);
    expect(blockingConfirmedMonth(splitSpan(march, 3), [february])).toBe(null);
    // A month nobody has opened cannot have been confirmed, which is what makes
    // a grant given this month splittable over the months after it.
    expect(blockingConfirmedMonth(splitSpan(march, 3), [])).toBe(null);
  });

  /** The grant is reviewed by the one function that reviews a grant, so a split
   * cannot accept a grant the ordinary gesture would refuse. */
  it("refuses the grant's own faults before the instalments", () => {
    expect(
      reviewAdvanceSplit(
        { ...splitDraft(["1000"]), givenOn: "2026-04-02" },
        context,
        [],
      ),
    ).toEqual({ ok: false, reason: "advanceDate" });
    expect(
      reviewAdvanceSplit({ ...splitDraft(["1000"]), amount: "0" }, context, []),
    ).toEqual({ ok: false, reason: "amount" });
  });
});

/**
 * **What two grants sharing a number produce**, which is why the store refuses
 * the second rather than the ledger sorting it out (specs.md item 20's last
 * paragraph; `saveMonthIfUnchanged`).
 *
 * The figures are stated here and not read back: ₪1,000 handed over twice, each
 * recorded as advance 4 because each was numbered from the same read of the
 * worker's months. A number is what a standing *is* in this ledger, so the two
 * become one — and the family is shown a single advance of ₪2,000 they never
 * gave, with the closing block's row for number 4 addressing the pair of them.
 *
 * **It is not a defect in this function.** Grouping by number is exactly right,
 * and this is what makes the duplicate impossible to recover from once written:
 * nothing in the stored months says which of the two ₪1,000 grants was the
 * second, so neither the ledger nor the family can take it back apart. That is
 * the whole argument for refusing the write.
 */
describe("two grants that were numbered from the same read", () => {
  const ONE_THOUSAND = 100000;

  it("become one advance of twice the money", () => {
    const ledger = advanceLedger(opening(), [
      monthOf(march, [granted(4, ONE_THOUSAND), granted(4, ONE_THOUSAND)]),
    ] as MonthFacts[]);

    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      number: 4,
      principalAgorot: 2 * ONE_THOUSAND,
      outstandingAgorot: 2 * ONE_THOUSAND,
    });
  });

  it("do so across months too, so one month's own list cannot catch it", () => {
    // The pair the month-level `duplicateAdvanceMovements` check does not see: one
    // grant in each of two months, which is the race between two different
    // months of one worker.
    const ledger = advanceLedger(opening(), [
      monthOf(march, [granted(4, ONE_THOUSAND)]),
      monthOf(april, [granted(4, ONE_THOUSAND)]),
    ] as MonthFacts[]);

    expect(ledger).toHaveLength(1);
    expect(ledger[0]?.principalAgorot).toBe(2 * ONE_THOUSAND);
    // And it is reported as granted in the earlier of the two, so the later
    // grant leaves no trace at all.
    expect(ledger[0]?.grantedIn).toEqual(march);
  });

  it("is what the next number would then skip over", () => {
    // The second consequence: the ledger holds one standing, so the number after
    // the duplicate is 5 and not 6 — the count of advances and the highest
    // number have silently stopped agreeing.
    const ledger = advanceLedger(opening(), [
      monthOf(march, [granted(4, ONE_THOUSAND), granted(4, ONE_THOUSAND)]),
    ] as MonthFacts[]);
    expect(nextAdvanceNumber(ledger)).toBe(5);
  });
});

/**
 * **Every refusal reaches the user as a sentence** (`CLAUDE.md` rule 13's
 * agreement case: a test that two things agree belongs beside neither of them,
 * and would otherwise never be written).
 *
 * `reviewAdvance` and its siblings answer with a reason; `MonthActions` indexes
 * `he.month.actions.refused` with that reason and draws what comes back. Neither
 * side's own tests would catch an arm added on one side only, and what the user
 * would meet is an empty space where the explanation belongs.
 *
 * The list is exhaustive **by the compiler and not by hand**: the `satisfies`
 * below fails to build the day an arm is added to `AdvanceRefusal` without being
 * named here.
 */
describe("every reason an advance is refused for", () => {
  const ARMS = {
    amount: true,
    shape: true,
    recordedMeanwhile: true,
    advanceUnknown: true,
    advanceNotYetGiven: true,
    advanceRecordedTwice: true,
    advanceOverRepaid: true,
    advanceDate: true,
    splitMonths: true,
    splitExceedsPrincipal: true,
    confirmedMonthInSpan: true,
    advanceRepaidAlready: true,
    advanceBelowRepaid: true,
  } satisfies Record<AdvanceRefusal, true>;

  it.each(Object.keys(ARMS) as AdvanceRefusal[])(
    "%s has a Hebrew sentence the screen can draw",
    (arm) => {
      const sentence = he.month.actions.refused[arm];
      expect(typeof sentence).toBe("string");
      expect(sentence.trim()).not.toBe("");
    },
  );
});
