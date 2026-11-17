import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { instantFor, todayFor, todayInIsrael } from "./today";

// 18 September 2026 at 22:30 UTC is already the 19th in Israel (UTC+3 in
// summer), so the clock's answer is told apart from a fixed "2026-09-18".
const NOW = new Date("2026-09-18T22:30:00Z");

// What an Israeli wall clock reads at an instant, built here rather than taken
// from the module under test: the expectations below are about the digits a
// person in Israel would see, and a helper borrowed from the code would make
// them about nothing but that code agreeing with itself.
const israeliTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jerusalem",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

describe("todayFor", () => {
  it("reads the clock in Israel when no day is fixed", () => {
    expect(todayFor(undefined, false, NOW)).toBe("2026-09-19");
  });

  it("returns the fixed day outside production", () => {
    expect(todayFor("2026-12-03", false, NOW)).toBe("2026-12-03");
  });

  it("ignores the fixed day in production", () => {
    expect(todayFor("2026-12-03", true, NOW)).toBe("2026-09-19");
  });

  it.each(["2026-9-18", "2026-02-30", "tomorrow", ""])(
    "raises on %j rather than falling back to the clock",
    (fixed) => {
      expect(() => todayFor(fixed, false, NOW)).toThrow();
    },
  );
});

describe("instantFor", () => {
  it("is the clock itself when no day is fixed", () => {
    expect(instantFor(undefined, false, NOW)).toBe("2026-09-18T22:30:00.000Z");
  });

  // Israel reads the 19th, so a fixed 17th is two days back at the same time:
  // 22:30 UTC on the 16th, which Israel reads as 01:30 on the 17th.
  it("moves the clock onto the fixed day", () => {
    const instant = instantFor("2026-09-17", false, NOW);
    expect(instant).toBe("2026-09-16T22:30:00.000Z");
    expect(todayInIsrael(new Date(instant))).toBe("2026-09-17");
  });

  // Israel is UTC+2 in November and UTC+3 in September. A clock reading 23:52
  // on 15 November is 21:52 UTC; the suite's own fixed day is 18 September, so
  // the stamp wanted is 23:52 on the 18th, which at UTC+3 is 20:52 UTC. Adding
  // whole days to the instant instead gives 21:52 UTC, an hour later in
  // Israeli terms — 00:52 on the 19th, a day past the day that was fixed.
  it("keeps the clock's Israeli time of day across a daylight-saving change", () => {
    const lateInNovember = new Date("2026-11-15T21:52:00Z");
    const instant = instantFor("2026-09-18", false, lateInNovember);
    expect(instant).toBe("2026-09-18T20:52:00.000Z");
    expect(todayInIsrael(new Date(instant))).toBe("2026-09-18");
  });

  // The same the other way, where the fixed day is the one on standard time:
  // 01:30 on 19 September moved onto 15 November is 01:30 there, 23:30 UTC on
  // the 14th at UTC+2.
  it("keeps it in the other direction too", () => {
    const instant = instantFor("2026-11-15", false, NOW);
    expect(instant).toBe("2026-11-14T23:30:00.000Z");
    expect(todayInIsrael(new Date(instant))).toBe("2026-11-15");
  });

  // The two figures above are one year's two cases; this is the rule they are
  // cases of, over every day a fixed cookie could name. A stamp whose Israeli
  // day is not the fixed day is the defect: `handledList` keeps what falls on
  // or before today, so a month exported "tomorrow" is dropped from the list
  // that proves it was handled.
  it.each([
    ["2026-11-15T21:52:00Z", "23:52"],
    ["2026-06-02T09:00:00Z", "12:00"],
    ["2026-01-09T22:10:00Z", "00:10"],
  ])("stamps the fixed day itself, at %j, from any day of the year", (clock, time) => {
    const now = new Date(clock);
    expect(israeliTime.format(now)).toBe(time);
    for (let fixed = "2026-01-01"; fixed < "2027-01-01"; fixed = addDays(fixed, 1)) {
      const instant = new Date(instantFor(fixed, false, now));
      expect(todayInIsrael(instant)).toBe(fixed);
      expect(israeliTime.format(instant)).toBe(time);
    }
  });

  it("ignores the fixed day in production", () => {
    expect(instantFor("2026-09-17", true, NOW)).toBe("2026-09-18T22:30:00.000Z");
  });

  it("raises on a fixed value that is not a date", () => {
    expect(() => instantFor("tomorrow", false, NOW)).toThrow();
  });
});
