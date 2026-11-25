import { describe, expect, it } from "vitest";
import { knownCaseSeed } from "@/lib/dev/known";
import { devSeed } from "@/lib/dev/seed";
import { HOUSEHOLD_COOKIE, seededHouseholdFor } from "@/lib/dev/seededHousehold";

/**
 * The cookie that hands a request a seeded store, and the check that makes it
 * safe to honour one.
 *
 * **Nothing asserted this before.** The decision used to sit inside
 * `getRepository`, which reads `process.env` between a `cookies()` call and a
 * Supabase client, so no unit test could reach it — and `store.ts` calls this
 * very refusal "the whole reason the cookie is safe". Its two siblings,
 * `todayFor` and `forcedScrapeFailure`, take `production` as a parameter and
 * are each tested for it; this is the third.
 *
 * **The names are the browser suite's, not this module's.** `e2e/household.ts`
 * builds every value as `${spec}-${Date.now()}-${label}`, so the cases below
 * are that grammar, and the seeds they are expected to produce are read off the
 * table's own keys.
 */
describe("the household cookie, and what it is allowed to do", () => {
  // Written out rather than imported from `e2e/household.ts`, which would pull
  // Playwright into the unit suite. That file sets this literal (`addCookies`),
  // and a test that imported the constant it checks would pass whatever the
  // constant later silently became.
  it("is the name the browser suite sets", () => {
    expect(HOUSEHOLD_COOKIE).toBe("household");
  });

  it("hands over the seed its first segment names, keyed by the whole name", () => {
    expect(seededHouseholdFor("known-1763-e2e", false)).toEqual({
      seed: knownCaseSeed,
      key: "known-1763-e2e",
    });
  });

  /**
   * **This is the case the move was made for.** A gate that only turned away
   * what it did not recognise would hand the known case — a real family's
   * August 2025 — to anybody in production who typed its name into a cookie.
   */
  it("refuses a name it does know, in production", () => {
    expect(seededHouseholdFor("known-1763-e2e", true)).toBeNull();
  });

  it("has nothing to say when no cookie was sent", () => {
    expect(seededHouseholdFor(undefined, false)).toBeNull();
    expect(seededHouseholdFor(undefined, true)).toBeNull();
  });

  /**
   * `fault` is a spec's name and not a seed's, and `e2e/fault.spec.ts` passes
   * it as one. The conservative answer to a name this module does not know is
   * the ordinary demo household, not an error: the cookie is development's and
   * anyone can set one.
   */
  it("gives the demo household to a name no seed has", () => {
    expect(seededHouseholdFor("fault-1763-rest-day", false)).toEqual({
      seed: devSeed,
      key: "fault-1763-rest-day",
    });
  });

  /**
   * **Two runs of one spec are two stores**, which is what lets a spec sweep a
   * range and open a month without leaving that month behind in the store
   * somebody else is looking at. Same seed, different keys — the whole reason
   * the key is the given name and not the seed's.
   */
  it("gives two names sharing a seed their own stores", () => {
    const first = seededHouseholdFor("known-1763-a", false);
    const second = seededHouseholdFor("known-1764-b", false);
    expect(first?.seed).toBe(second?.seed);
    expect(first?.key).not.toBe(second?.key);
  });
});
