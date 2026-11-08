import { describe, expect, it } from "vitest";
import { SATURDAY, isRestDay } from "@/lib/dates";

import {
  holidayYear,
  partThatFits,
  reviewHolidayDate,
  reviewHolidayMove,
  reviewHolidayPart,
} from "@/lib/engine/holidayYear";
import { holidayAllowanceFor } from "@/lib/engine/leave";
import type { MonthSpan } from "@/lib/engine/types";
import { SEEDED_HOLIDAY_LISTS, holidayListFor } from "@/lib/holidayLists";
import type { Holiday } from "@/lib/holidayLists";

/**
 * The year's holidays as the picker offers them (specs.md item 10).
 *
 * **Every expected figure here comes from outside the code under test**: the
 * nine days and the 6.75 of a year begun in April are item 10's and the
 * family's own workbook's (`שכר_חודשי_להאנה2024.xlsx` → `חודש  12.24` → C9,
 * with the reasoning in I9), and every candidate date and name is read off the
 * shipped `data/holidays/PH-2026.json`. Nothing is read off what the picker
 * returned.
 */

const PH = { kind: "country", code: "PH" } as const;

/** The shipped list: the Philippines' twenty-four holidays for 2026. */
const SHIPPED = holidayListFor(SEEDED_HOLIDAY_LISTS, PH, 2026)!;

/**
 * The shipped dates that are not Saturdays, which is their rest day in every case
 * below.
 *
 * **The quota cases fill the year from these and not from the whole list**,
 * because the shipped list carries Black Saturday, 4 April 2026, and a holiday
 * on their rest day spends nothing from the nine (item 9).
 * Filling the nine from the full list would leave the quota a day short of full
 * and every one of these cases would test the rest-day rule by accident rather
 * than the arithmetic it names. The rest-day rule has its own case at the end.
 */
const WEEKDAYS: Holiday[] = SHIPPED.holidays.filter(
  (holiday) => !isRestDay(holiday.date, SATURDAY),
);

/** Its first three dates, which is all most of these cases need. */
const CANDIDATES: Holiday[] = SHIPPED.holidays.slice(0, 3);

/** Nine days: a full calendar year of employment (item 10). */
const FULL_YEAR = holidayAllowanceFor("2024-04-01", 2026);

/** 6.75: employed from 1.4.2024, so nine of that year's twelve months. The
 * figure is the workbook's, cell C9. */
const PART_YEAR = holidayAllowanceFor("2024-04-01", 2024);

function holiday(
  id: string,
  date: string,
  fraction?: number,
): MonthSpan {
  return {
    id,
    kind: "holiday",
    from: date,
    to: date,
    worked: false,
    ...(fraction === undefined ? {} : { fraction }),
  };
}

describe("the entitlement the picker counts against", () => {
  it("is nine days for a full year and 6.75 for one begun in April", () => {
    expect(FULL_YEAR).toBe(9);
    expect(PART_YEAR).toBe(6.75);
  });
});

describe("the year's rows", () => {
  it("are the source's own dates and names, ordered by date", () => {
    const year = holidayYear(CANDIDATES, [], FULL_YEAR, 2026, SATURDAY);

    expect(year.rows.map((row) => row.date)).toEqual([
      "2026-01-01",
      "2026-02-17",
      "2026-02-25",
    ]);
    expect(year.rows.map((row) => row.name)).toEqual([
      "New Year's Day",
      "Chinese Lunar New Year's Day",
      "People Power Anniversary",
    ]);
    expect(year.rows.every((row) => row.chosen === null)).toBe(true);
  });

  it("carries the span and the part of a day on a chosen date", () => {
    const year = holidayYear(
      CANDIDATES,
      [holiday("a", "2026-02-17", 0.5)],
      FULL_YEAR,
      2026,
      SATURDAY,
    );

    expect(year.rows[1].chosen).toEqual({ spanId: "a", fraction: 0.5 });
    expect(year.rows[0].chosen).toBeNull();
  });

  /**
   * A date can be edited and a fetch can fail, so a chosen date need not be one
   * the source published (items 10 and 12). Catches a picker that drew the
   * candidate list alone: the day they moved a holiday to would vanish from the
   * screen while still drawing on their quota.
   */
  it("include a chosen date the source never published, with no name", () => {
    const year = holidayYear(
      CANDIDATES,
      [holiday("a", "2026-06-12")],
      FULL_YEAR,
      2026,
      SATURDAY,
    );

    const added = year.rows.find((row) => row.date === "2026-06-12");
    expect(added?.name).toBeNull();
    expect(added?.chosen?.spanId).toBe("a");
    expect(year.rows.map((row) => row.date)).toEqual([
      "2026-01-01",
      "2026-02-17",
      "2026-02-25",
      "2026-06-12",
    ]);
  });

  /** The year is the calendar year (item 10), so a candidate or a choice from
   * another one is not this year's business. Catches a filter left off the
   * chosen spans, which would draw last year's holidays against this year's
   * nine days. */
  it("leave out a candidate and a choice from another year", () => {
    const year = holidayYear(
      [...CANDIDATES, { date: "2027-01-01", name: "New Year's Day" }],
      [holiday("a", "2025-12-25"), holiday("b", "2026-01-01")],
      FULL_YEAR,
      2026,
      SATURDAY,
    );

    expect(year.rows.map((row) => row.date)).toEqual([
      "2026-01-01",
      "2026-02-17",
      "2026-02-25",
    ]);
    expect(year.chosenDays).toBe(1);
  });
});

describe("what the year has left", () => {
  /** Catches a count of spans rather than of days — the two differ the moment a
   * day is taken in part, and the difference is what they are paid. */
  it("counts a part day as its fraction", () => {
    const year = holidayYear(
      CANDIDATES,
      [
        holiday("a", "2026-01-01"),
        holiday("b", "2026-02-17", 0.5),
        holiday("c", "2026-03-20", 0.5),
      ],
      FULL_YEAR,
      2026,
      SATURDAY,
    );

    expect(year.chosenDays).toBe(2);
    expect(year.remaining).toBe(7);
  });

  /** A span of more than one day is more than one day of the entitlement
   * (item 10). Catches a row-per-span reading, which would let a five-day
   * holiday span draw a single day. */
  it("counts every day of a span that covers several", () => {
    const year = holidayYear(
      [],
      // Monday to Wednesday, so none of the three is their rest day.
      [{ id: "a", kind: "holiday", from: "2026-05-04", to: "2026-05-06", worked: false }],
      FULL_YEAR,
      2026,
      SATURDAY,
    );

    expect(year.chosenDays).toBe(3);
    expect(year.rows.map((row) => row.date)).toEqual([
      "2026-05-04",
      "2026-05-05",
      "2026-05-06",
    ]);
  });

  it("never falls below zero, because the month is what refuses a tenth day", () => {
    // Ten weekdays of January 2026, skipping the Saturdays of the 3rd and 10th.
    const spans = ["01", "02", "05", "06", "07", "08", "09", "12", "13", "14"].map(
      (day, index) => holiday(`h${index}`, `2026-01-${day}`),
    );
    const year = holidayYear([], spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.chosenDays).toBe(10);
    expect(year.remaining).toBe(0);
  });
});

describe("whether another day can be chosen", () => {
  /** Catches a picker that blocked a row already chosen: unchoosing is what
   * makes room, so a full year would become a year nothing could be undone in. */
  it("blocks every unchosen row once the entitlement is spent, and no chosen one", () => {
    const spans = WEEKDAYS
      .slice(0, 9)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(0);
    expect(year.rows.filter((row) => row.chosen !== null)).toHaveLength(9);
    // A row on their rest day is never blocked: choosing it spends nothing.
    expect(
      year.rows
        .filter((row) => !row.onRestDay)
        .every((row) => row.blocked === (row.chosen === null)),
    ).toBe(true);
  });

  /** Half a day still fits in half a day left, and the tick is what takes it —
   * so the row is not blocked. Catches "blocked when less than a whole day
   * remains", which would leave the last half of an entitlement unspendable. */
  it("leaves a row open while half a day is left", () => {
    const spans = WEEKDAYS
      .slice(0, 8)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    spans.push(holiday("half", "2026-06-12", 0.5));
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(0.5);
    expect(year.rows.find((row) => row.chosen === null)?.blocked).toBe(false);
  });
});

describe("the part the next choice takes", () => {
  /**
   * The tick takes the largest part that fits, so a year of 6.75 can be spent
   * down to a quarter rather than stopping at six. Catches a tick that always
   * took a whole day: the seventh tick would then be refused with 0.75 of an
   * entitlement still showing.
   */
  it("is a whole day where one fits and a half where only a half does", () => {
    expect(partThatFits(9)).toBe(1);
    expect(partThatFits(1)).toBe(1);
    expect(partThatFits(0.75)).toBe(0.5);
    expect(partThatFits(0.5)).toBe(0.5);
  });
});

describe("what an unchosen row offers", () => {
  const rowFor = (year: ReturnType<typeof holidayYear>, date: string) =>
    year.rows.find((row) => row.date === date)!;

  /**
   * Nine whole days are left, so the offer is a whole day. The figure is item
   * 10's — a holiday is a day, and a part of one is the exception.
   */
  it("is a whole day while whole days are left", () => {
    const year = holidayYear(SHIPPED.holidays, [], FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(9);
    expect(rowFor(year, "2026-02-17").proposed).toBe(1);
    expect(
      year.rows.filter((row) => row.proposed === 1),
    ).toHaveLength(year.rows.length);
  });

  /**
   * Eight whole days and a half leave 9 − 8.5 = 0.5, and half a day is all the
   * next press can take (item 10).
   *
   * **This is the case the row exists for.** Catches a screen that goes on
   * saying "a whole day" over a half-day remainder: the family pressed one
   * expecting a whole day and the press took the only part that fits, with
   * nothing having said so.
   */
  it("is half a day where only half a day is left", () => {
    const spans = WEEKDAYS
      .slice(0, 8)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    spans.push(holiday("half", "2026-06-12", 0.5));
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(0.5);
    expect(rowFor(year, "2026-05-01").proposed).toBe(0.5);
    expect(rowFor(year, "2026-12-25").proposed).toBe(0.5);
  });

  /** A chosen row is not a date with an offer standing on it: the gesture on it
   * is unchoosing, and the press that would take a day is refused as
   * `alreadyMarked`. */
  it("is nothing on a row already chosen", () => {
    const year = holidayYear(
      SHIPPED.holidays,
      [holiday("a", "2026-02-17")],
      FULL_YEAR,
      2026,
      SATURDAY,
    );

    expect(rowFor(year, "2026-02-17").proposed).toBeNull();
    expect(rowFor(year, "2026-02-25").proposed).toBe(1);
  });

  /** The nine are spent, so no weekday row has anything to offer — the same
   * state `blocked` reports, said as an absence rather than as a figure. */
  it("is nothing once the entitlement is spent", () => {
    const spans = WEEKDAYS
      .slice(0, 9)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(0);
    expect(
      year.rows.filter((row) => !row.onRestDay).every((row) => row.proposed === null),
    ).toBe(true);
  });

  /**
   * Their rest day is offered whole however little is left, because a holiday
   * there spends nothing from the nine (item 9). 2026-04-04 is Black Saturday
   * in the shipped list and Saturday is the rest day in every case here.
   *
   * Catches a row that offered the remainder on a date the remainder does not
   * pay for — which, with the nine spent, would be no offer at all on a date
   * that can always be chosen.
   */
  it("is a whole day on their weekly rest day even with the nine spent", () => {
    const spans = WEEKDAYS
      .slice(0, 9)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(0);
    expect(rowFor(year, "2026-04-04").onRestDay).toBe(true);
    expect(rowFor(year, "2026-04-04").proposed).toBe(1);
  });

  /**
   * A candidate date already carrying another mark is refused as
   * `alreadyMarked` whatever the entitlement holds, so there is no offer on it.
   *
   * Catches the row promising a whole day on a date the press then refuses: the
   * entitlement is untouched, so nothing else on the screen would have said no.
   */
  it("is nothing on a date some other mark already covers", () => {
    const sick: MonthSpan = {
      id: "s",
      kind: "sick",
      from: "2026-02-24",
      to: "2026-02-26",
    };
    const year = holidayYear(SHIPPED.holidays, [sick], FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(9);
    expect(rowFor(year, "2026-02-25").proposed).toBeNull();
    expect(rowFor(year, "2026-02-17").proposed).toBe(1);
  });

  /**
   * **The row and the press are one rule.** Every row's offer is exactly what
   * the server would accept for that date, asked of `reviewHolidayDate` with
   * the same spans — so a screen cannot come to propose what the gesture
   * refuses, nor withhold what it would allow.
   */
  it("is in every case exactly what the press would take", () => {
    const sick: MonthSpan = {
      id: "s",
      kind: "sick",
      from: "2026-08-21",
      to: "2026-08-21",
    };
    const spans: MonthSpan[] = [
      ...WEEKDAYS.slice(0, 8).map((candidate, index) =>
        holiday(`h${index}`, candidate.date),
      ),
      holiday("half", "2026-06-12", 0.5),
      holiday("rest", "2026-04-04"),
      sick,
    ];
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.rows.length).toBeGreaterThan(20);
    for (const row of year.rows) {
      const review = reviewHolidayDate(row.date, 2026, spans, year, SATURDAY);
      expect({ date: row.date, proposed: row.proposed }).toEqual({
        date: row.date,
        proposed: review.ok ? review.fraction : null,
      });
    }
  });
});

describe("choosing a date", () => {
  const state = (spans: MonthSpan[], allowance = FULL_YEAR) =>
    holidayYear(CANDIDATES, spans, allowance, 2026, SATURDAY);

  it("takes a whole day where the year has room", () => {
    const reviewed = reviewHolidayDate("2026-01-01", 2026, [], state([]), SATURDAY);
    expect(reviewed).toEqual({ ok: true, fraction: 1 });
  });

  /** A year begun in April with six whole days chosen has 0.75 left, and the
   * choice is the half that fits it. */
  it("takes a half day where only a part of one is left", () => {
    const spans = WEEKDAYS
      .slice(0, 6)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    const reviewed = reviewHolidayDate(
      "2026-06-12",
      2026,
      spans,
      holidayYear(SHIPPED.holidays, spans, PART_YEAR, 2026, SATURDAY),
      SATURDAY,
    );

    expect(reviewed).toEqual({ ok: true, fraction: 0.5 });
  });

  it("refuses a date outside the year on screen", () => {
    expect(reviewHolidayDate("2027-01-01", 2026, [], state([]), SATURDAY)).toEqual({
      ok: false,
      reason: "date",
    });
    expect(reviewHolidayDate("not a date", 2026, [], state([]), SATURDAY)).toEqual({
      ok: false,
      reason: "date",
    });
  });

  /**
   * A day carrying two entries is what `validateMonth` refuses as
   * `dayRecordedTwice`, and refusing it here is the same rule said at the
   * gesture. Catches a picker that only looked at the holidays: a holiday
   * ticked onto a day already recorded as sickness would be accepted and the
   * month would then refuse to calculate, with nothing on this screen to say
   * why.
   */
  it("refuses a date some other span already covers", () => {
    const sick: MonthSpan = {
      id: "s",
      kind: "sick",
      from: "2026-02-16",
      to: "2026-02-18",
    };
    expect(reviewHolidayDate("2026-02-17", 2026, [sick], state([sick]), SATURDAY)).toEqual(
      { ok: false, reason: "alreadyMarked" },
    );
  });

  /** An open spell has no end, and a date inside it is still inside it. */
  it("refuses a date inside a spell that has not ended", () => {
    const open: MonthSpan = { id: "s", kind: "sick", from: "2026-02-16", to: null };
    expect(reviewHolidayDate("2026-02-17", 2026, [open], state([open]), SATURDAY)).toEqual(
      { ok: false, reason: "alreadyMarked" },
    );
  });

  it("refuses a tenth day when the nine are spent", () => {
    const spans = WEEKDAYS
      .slice(0, 9)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    const reviewed = reviewHolidayDate(
      "2026-06-12",
      2026,
      spans,
      holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY),
      SATURDAY,
    );

    expect(reviewed).toEqual({ ok: false, reason: "holidayLimit" });
  });
});

describe("moving a chosen date", () => {
  const spans = [holiday("a", "2026-01-01"), holiday("b", "2026-02-17")];

  it("is allowed onto a free date, and draws nothing more from the year", () => {
    expect(reviewHolidayMove("2026-06-12", 2026, spans, "a", SATURDAY)).toEqual({ ok: true });
  });

  /** Catches a collision check that did not exclude the span being moved: a
   * holiday could then never be moved onto its own date, and a date form opened
   * with the date already in it would refuse the first press. */
  it("is allowed onto the date it already holds", () => {
    expect(reviewHolidayMove("2026-01-01", 2026, spans, "a", SATURDAY)).toEqual({ ok: true });
  });

  it("is refused onto a date another entry already covers", () => {
    expect(reviewHolidayMove("2026-02-17", 2026, spans, "a", SATURDAY)).toEqual({
      ok: false,
      reason: "alreadyMarked",
    });
  });

  it("is refused onto another year", () => {
    expect(reviewHolidayMove("2025-12-25", 2026, spans, "a", SATURDAY)).toEqual({
      ok: false,
      reason: "date",
    });
  });
});

describe("taking a chosen day in part", () => {
  /** Nine whole days chosen leaves nothing, and halving one of them still
   * fits: only the increase is judged. Catches a check against the whole
   * fraction, which would refuse the very gesture that makes room. */
  it("allows halving a day even with nothing left", () => {
    const spans = WEEKDAYS
      .slice(0, 9)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(
      reviewHolidayPart(0.5, { spanId: "h0", fraction: 1 }, year),
    ).toEqual({ ok: true });
  });

  /** Six whole days and a half of a 6.75 entitlement leave a quarter, and
   * restoring the half to a whole day would take another half. */
  it("refuses restoring a half day to a whole one when only a quarter is left", () => {
    const spans = WEEKDAYS
      .slice(0, 6)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    spans.push(holiday("half", "2026-06-12", 0.5));
    const year = holidayYear(SHIPPED.holidays, spans, PART_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(0.25);
    expect(
      reviewHolidayPart(1, { spanId: "half", fraction: 0.5 }, year),
    ).toEqual({ ok: false, reason: "holidayLimit" });
  });

  it("refuses a part the application does not offer", () => {
    const year = holidayYear(CANDIDATES, [], FULL_YEAR, 2026, SATURDAY);
    expect(
      reviewHolidayPart(0.37, { spanId: "a", fraction: 1 }, year),
    ).toEqual({ ok: false, reason: "part" });
  });
});

describe("whether the selection is incomplete", () => {
  /** Item 10 asks that an incomplete selection be visible at a glance. */
  it("is true while a day can still be chosen", () => {
    expect(holidayYear([], [], FULL_YEAR, 2026, SATURDAY).incomplete).toBe(true);
  });

  it("is false once the entitlement is spent", () => {
    const spans = WEEKDAYS
      .slice(0, 9)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    expect(holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY).incomplete).toBe(
      false,
    );
  });

  /**
   * A year of 6.75 spent down to a quarter has a remainder nothing can take,
   * and going on saying "not all the days are chosen" would be asking for a day
   * the application would refuse. Catches "incomplete while anything at all
   * remains".
   */
  it("is false once what is left is smaller than half a day", () => {
    const spans = WEEKDAYS
      .slice(0, 6)
      .map((candidate, index) => holiday(`h${index}`, candidate.date));
    spans.push(holiday("half", "2026-06-12", 0.5));
    const year = holidayYear(SHIPPED.holidays, spans, PART_YEAR, 2026, SATURDAY);

    expect(year.chosenDays).toBe(6.5);
    expect(year.remaining).toBe(0.25);
    expect(year.incomplete).toBe(false);
  });
});

/**
 * **A holiday on their weekly rest day can be chosen, spends nothing, and says
 * so** (specs.md item 9, settled with the user on 2026-09-12).
 *
 * Black Saturday, 4 April 2026, is on the shipped Philippine list and falls on
 * a Saturday, which is their rest day here. It is drawn on the calendar as a
 * holiday and treated as one for nothing else: the day is paid as the rest day
 * it is, and the nine are untouched.
 *
 * **What this would catch is the family being refused a ninth date they are
 * owed.** Counted against the quota, a Saturday holiday would fill a slot that
 * can never be paid as a holiday, and a full quota would then block a weekday
 * the worker is still entitled to.
 */
describe("a holiday on her weekly rest day", () => {
  const BLACK_SATURDAY = "2026-04-04";

  it("is marked as her rest day, and spends nothing from the nine", () => {
    const year = holidayYear(
      SHIPPED.holidays,
      [holiday("sat", BLACK_SATURDAY)],
      FULL_YEAR,
      2026,
      SATURDAY,
    );

    const row = year.rows.find((each) => each.date === BLACK_SATURDAY);
    expect(row?.onRestDay).toBe(true);
    expect(row?.chosen).not.toBeNull();
    expect(year.chosenDays).toBe(0);
    expect(year.remaining).toBe(9);
  });

  it("leaves room for all nine weekdays beside it", () => {
    const spans = [
      holiday("sat", BLACK_SATURDAY),
      ...WEEKDAYS.slice(0, 9).map((candidate, index) =>
        holiday(`h${index}`, candidate.date),
      ),
    ];
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    // Nine weekdays spent, the Saturday free, and the quota exactly full.
    expect(year.chosenDays).toBe(9);
    expect(year.remaining).toBe(0);
  });

  it("is never blocked by a full quota, because choosing it costs nothing", () => {
    const spans = WEEKDAYS.slice(0, 9).map((candidate, index) =>
      holiday(`h${index}`, candidate.date),
    );
    const year = holidayYear(SHIPPED.holidays, spans, FULL_YEAR, 2026, SATURDAY);

    expect(year.remaining).toBe(0);
    expect(year.rows.find((each) => each.date === BLACK_SATURDAY)?.blocked).toBe(
      false,
    );
  });

  /**
   * **The server agrees with the picker**, which is the half a crafted request
   * would otherwise reach. A full quota refuses a weekday and not their rest day,
   * and a Saturday already recorded as one they had off is not a second entry
   * beside the holiday — the day is their rest day either way (item 9).
   */
  it("is accepted by the server even with the nine spent, and beside a free rest day", () => {
    const full = WEEKDAYS.slice(0, 9).map((candidate, index) =>
      holiday(`h${index}`, candidate.date),
    );
    const state = holidayYear(SHIPPED.holidays, full, FULL_YEAR, 2026, SATURDAY);

    expect(reviewHolidayDate(BLACK_SATURDAY, 2026, full, state, SATURDAY)).toEqual({
      ok: true,
      fraction: 1,
    });
    // A weekday is still refused by the same full quota.
    expect(reviewHolidayDate("2026-06-12", 2026, full, state, SATURDAY)).toEqual({
      ok: false,
      reason: "holidayLimit",
    });

    const freeSaturday: MonthSpan = {
      id: "free",
      kind: "freeRestDay",
      from: BLACK_SATURDAY,
      to: BLACK_SATURDAY,
    };
    expect(
      reviewHolidayDate(
        BLACK_SATURDAY,
        2026,
        [freeSaturday],
        holidayYear(SHIPPED.holidays, [freeSaturday], FULL_YEAR, 2026, SATURDAY),
        SATURDAY,
      ),
    ).toEqual({ ok: true, fraction: 1 });
  });
});
