import { compareMonth, fromIsoDate, SATURDAY } from "@/lib/dates";
import { he } from "@/lib/i18n/he";
import type { IsoDate, YearMonth } from "@/lib/types";

/**
 * Dates as the interface writes them, in one place.
 *
 * These were three functions in two components until a range swept across a
 * month boundary came back reading "30–4 באוקטובר": the label took its month
 * from the range's last day and said nothing about the first. The answer was
 * wrong and entirely plausible, which is the class of mistake `specs.md` Part 5
 * keeps warning about, so the assembly moved here where it can be tested —
 * beside `money.ts`, for the same reason formatting money is tested there.
 *
 * Every string produced here is a mixed run of digits and Hebrew, so each is
 * rendered inside a `<Bidi>` isolate by its caller (`CLAUDE.md`). Nothing here
 * reads a clock.
 *
 * **One day and a range of days are worded the same way**, "26 באוגוסט" and
 * "16–20 באוגוסט", from one string in the translations file. The preposition is
 * correct Hebrew and the bare "26 אוגוסט" is not, and a single day carrying
 * different wording from a range of one day is the kind of difference nobody
 * can explain later.
 */

/** "אוגוסט 2026" — the calendar's own heading. */
export function monthLabel(ym: YearMonth): string {
  return `${he.calendar.monthNames[ym.month - 1]} ${ym.year}`;
}

/**
 * "אוגוסט 2026 – אוקטובר 2026" — a run of covered months as its two ends.
 *
 * The period a payment is *for*, where that is not the month it appears in: a
 * quarterly national-insurance payment is made in arrears (specs.md item 19).
 * The run is contiguous by construction, so the two ends carry exactly what the
 * list carries and stay readable at twelve months; a single month is drawn
 * alone, because a range from a month to itself reads as an error.
 *
 * **The screen draws the same fact and must word it the same way.**
 * `CoveredMonths` builds it in markup rather than as a string, because each end
 * is a mixed run needing its own isolate (`CLAUDE.md`) and a joined string
 * cannot give it one. The wording lives here so that the sheet and the screen
 * cannot describe one period differently.
 */
export function coveredMonthsLabel(months: readonly YearMonth[]): string {
  const first = months[0];
  const last = months[months.length - 1];
  if (first === undefined || last === undefined) return "";
  if (months.length === 1) return monthLabel(first);
  return `${monthLabel(first)} – ${monthLabel(last)}`;
}

/** How many months an entry names one by one before it is named by its two
 * ends instead (item 27). */
const NAMED_IN_FULL = 4;

/**
 * "מאי 2025, יוני 2025, יולי 2025" — the months one alert is about (item 27),
 * or "מ־מאי 2025 עד יוני 2026" where there are more than four of them.
 *
 * Up to four, every month is named rather than the run's two ends, which is
 * what `coveredMonthsLabel` above gives a quarter: the months an alert gathers
 * need not be contiguous — a month confirmed between two that were not leaves
 * a gap — and a range would claim a month that is not on the card.
 *
 * **Past four it is the two ends**, because a household returning to the
 * application after a year puts fourteen month names in one sentence, which is
 * a note nobody reads to its end and which no screen has room for. The entry's
 * own title counts the months, so a reader comparing thirteen against a
 * fourteen-month span can still see that one of them is missing — which is the
 * whole of what the list was protecting and the only part a cap can keep.
 */
export function monthListLabel(months: readonly YearMonth[]): string {
  // **The earliest and the latest, and not the first and the last.** The order
  // the months arrive in is the order the list above reads them out in, which
  // is item 27's and not a sort; the two ends of a span have to be its ends
  // whatever that order turns out to be.
  const sorted = [...months].sort(compareMonth);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first === undefined || last === undefined) return "";
  if (sorted.length > NAMED_IN_FULL) {
    return he.alerts.monthSpan(monthLabel(first), monthLabel(last));
  }
  return months.map(monthLabel).join(", ");
}

/** "26 באוגוסט" — the same wording `rangeLabel` gives a range of one day. */
export function dayLabel(iso: IsoDate): string {
  const date = fromIsoDate(iso);
  return `${date.getUTCDate()} ${he.calendar.selection.inMonth}${
    he.calendar.monthNames[date.getUTCMonth()]
  }`;
}

/**
 * "יום שני, 26 בינואר" — the weekday before the date.
 *
 * The holiday picker is the one screen that needs it: a year's candidate dates
 * are read as a list rather than on a calendar, and which day of the week a
 * holiday falls on is what decides whether the family needs them that day at
 * all. The weekday is the calendar's own name for it, so the picker and the
 * calendar cannot come to call the same day two different things.
 */
export function weekdayDayLabel(iso: IsoDate): string {
  const weekday = fromIsoDate(iso).getUTCDay();
  const named = weekday === SATURDAY ? "" : he.calendar.selection.weekdayPrefix;
  return `${named}${he.calendar.dayNames[weekday]}, ${dayLabel(iso)}`;
}

/**
 * "1 באפריל 2024" — a date with its year, which is what a date outside the
 * month on screen needs.
 *
 * `dayLabel` above deliberately carries no year, because every date it names
 * sits in a month the calendar is already headed by. The dates the worker's
 * profile shows — when the employment began, when a document expires — are
 * years away from anything on the page, and a year is the whole of what makes
 * them readable (specs.md item 28).
 */
export function fullDayLabel(iso: IsoDate): string {
  const date = fromIsoDate(iso);
  return `${dayLabel(iso)} ${date.getUTCFullYear()}`;
}

/** "20 באוגוסט" for one day, "16–20 באוגוסט" inside a month. */
function withinMonth(from: Date, to: Date): string {
  const days =
    from.getTime() === to.getTime()
      ? String(from.getUTCDate())
      : `${from.getUTCDate()}${he.calendar.selection.separator}${to.getUTCDate()}`;
  const month = he.calendar.monthNames[to.getUTCMonth()];
  return `${days} ${he.calendar.selection.inMonth}${month}`;
}

/**
 * A swept range in words.
 *
 * Three shapes, because a range that crosses a month cannot be written as days
 * against one month name: "30 בספטמבר – 4 באוקטובר" names both. A range that
 * also crosses a year carries the years, since December and January say nothing
 * about which of the two is meant — and a spell of sickness running over the new
 * year is an ordinary thing to record, not an edge case (specs.md item 8).
 *
 * The range is expected already ordered by date. In a right-to-left calendar a
 * leftward drag moves forward in time, so the ordering is the caller's job and
 * `orderDates` does it before the range ever reaches here (Part 5).
 */
export function rangeLabel(from: IsoDate, to: IsoDate): string {
  const first = fromIsoDate(from);
  const last = fromIsoDate(to);

  const sameMonth =
    first.getUTCFullYear() === last.getUTCFullYear() &&
    first.getUTCMonth() === last.getUTCMonth();
  if (sameMonth) return withinMonth(first, last);

  const year = (date: Date) =>
    first.getUTCFullYear() === last.getUTCFullYear()
      ? ""
      : ` ${date.getUTCFullYear()}`;
  const side = (date: Date) =>
    `${date.getUTCDate()} ${he.calendar.selection.inMonth}${
      he.calendar.monthNames[date.getUTCMonth()]
    }${year(date)}`;

  return `${side(first)} ${he.calendar.selection.separator} ${side(last)}`;
}
