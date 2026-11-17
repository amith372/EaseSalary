import { daysBetween, isIsoDate } from "@/lib/dates";
import type { IsoDate } from "@/lib/types";

/**
 * Today, read once on the server and handed down as a value.
 *
 * **Nothing else in the application reads a clock** (`CLAUDE.md`): the engine
 * takes `today` from its caller, and a component that read one during a render
 * would make the server and the browser disagree on a date and throw a
 * hydration mismatch. This is the single place the clock is read, and it is
 * read where there is only one of it — on the server, before anything is sent.
 *
 * **The zone is named rather than left to the machine.** "Today" is a local
 * fact, not a UTC one: a container running in UTC reads the 1st of September
 * for three hours after Israel has reached the 2nd, which would move an open
 * spell's last counted day and the month the calendar opens on. These format
 * one instant in one zone and hand back a plain calendar date, which the rest
 * of the application then works with in UTC as it always does.
 *
 * **No date is ever built inside the zone** — the mistake `CLAUDE.md` warns
 * against, because a day there is not always 24 hours long. The one piece of
 * arithmetic in this file, `instantFor`'s shift, is done on digits held as UTC
 * milliseconds, and the zone is consulted only to read an offset.
 */

/** The employment is Israeli and so is every rule the application applies. */
const ZONE = "Asia/Jerusalem";

// "en-CA" is the locale whose short date format is already YYYY-MM-DD, so the
// date comes out in the application's own shape without being reassembled from
// parts.
const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// The same instant down to the second, which is what turns an Israeli wall
// clock back into an instant below. `hourCycle: "h23"` rather than
// `hour12: false`, which renders midnight as hour 24.
const clockFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partOf(parts: Intl.DateTimeFormatPart[], type: string): number {
  const part = parts.find((candidate) => candidate.type === type);
  if (part === undefined) throw new Error(`No ${type} in a ${ZONE} date`);
  return Number(part.value);
}

/**
 * The digits an Israeli wall clock shows at an instant, as the instant a UTC
 * clock would read for those same digits.
 *
 * Milliseconds come off the instant itself, because they are the one field no
 * zone changes. Subtracting the instant from the result gives the zone's offset
 * there, which is the one thing a wall clock cannot be converted without.
 */
function israeliClock(at: Date): number {
  const parts = clockFormatter.formatToParts(at);
  return Date.UTC(
    partOf(parts, "year"),
    partOf(parts, "month") - 1,
    partOf(parts, "day"),
    partOf(parts, "hour"),
    partOf(parts, "minute"),
    partOf(parts, "second"),
    at.getUTCMilliseconds(),
  );
}

function israeliOffset(at: Date): number {
  return israeliClock(at) - at.getTime();
}

export function todayInIsrael(now: Date = new Date()): IsoDate {
  return formatter.format(now);
}

/**
 * The cookie that fixes today for a request, so the browser suite reads the
 * same day whatever the machine's clock says. Its specs and its seed are
 * written against one day, and on any other the calendar opens on a different
 * month and a test either fails for no defect or passes having tested nothing.
 */
export const TODAY_COOKIE = "today";

/**
 * Today for a request: the fixed day its cookie names, or the clock.
 *
 * **Refused in production**, for the reason the `household` cookie is
 * (`store.ts`): anyone can set a cookie, and a user who set this one would move
 * which months are running and which exports are allowed.
 *
 * **A value that is not a real date raises** rather than falling back to the
 * clock. The cookie is only ever set by the browser suite, and falling back
 * would quietly put a spec back on the real date, which is the failure the
 * cookie exists to prevent.
 */
export function todayFor(
  fixed: string | undefined,
  production: boolean,
  now: Date = new Date(),
): IsoDate {
  if (fixed === undefined || production) return todayInIsrael(now);
  if (!isIsoDate(fixed)) {
    throw new Error(`The ${TODAY_COOKIE} cookie is not a date: ${fixed}`);
  }
  return fixed;
}

/**
 * The instant a month is stamped with — confirmed, exported — on the same day
 * `todayFor` reads: the clock, moved onto the fixed day when the day is fixed.
 *
 * **A stamp follows the fixed day**, or the browser suite, whose day is fixed,
 * files an export "in the future" the moment the real clock passes it, and a
 * list bounded by today loses it. **The time of day stays the clock's**, because
 * Postgres stamps an edit with its own `now()` and *corrected* is
 * `updated_at > confirmed_at`: keeping the clock's own time of day keeps every
 * stamp this request writes in the order it was written.
 *
 * **It is the clock's Israeli time of day on the fixed day, not the clock plus
 * a whole number of days.** Those are the same thing only while both dates are
 * on one side of a daylight-saving change: Israel is UTC+3 in September and
 * UTC+2 in November, so a late November evening shifted back by whole days
 * lands an hour later in Israeli terms, and past 23:00 it tips onto the next
 * Israeli day — which is a day past the one the suite fixed, where a list
 * bounded by today drops it again.
 *
 * The offset is read twice because a wall clock cannot be converted without it
 * and it is itself a function of the answer: the first read is taken at the
 * digits read as UTC, which can sit on the other side of a change from the
 * instant wanted, and the second at the instant that produced. A wall clock in
 * the hour a spring-forward skips exists on no instant and resolves an hour on;
 * its date, which is all this has to preserve, is unaffected.
 */
export function instantFor(
  fixed: string | undefined,
  production: boolean,
  now: Date = new Date(),
): string {
  const shift = daysBetween(todayInIsrael(now), todayFor(fixed, production, now));
  if (shift === 0) return now.toISOString();
  // Whole days are added to the digits rather than to the instant, where every
  // day is the same length whatever offset either date is in.
  const wanted = israeliClock(now) + shift * 86_400_000;
  const guess = wanted - israeliOffset(new Date(wanted));
  return new Date(wanted - israeliOffset(new Date(guess))).toISOString();
}
