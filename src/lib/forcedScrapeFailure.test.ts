import { describe, expect, it } from "vitest";
import {
  SCRAPE_FAILURE_COOKIE,
  fetchThatFails,
  forcedScrapeFailure,
} from "@/lib/forcedScrapeFailure";
import { fetchMinimumWage } from "@/lib/scrape/minimumWage";
import { scrapeFailureKinds } from "@/lib/scrape/failure";
import { SEEDED_RATES } from "@/lib/datedRates";

/**
 * **The gate, and whether each forced failure really is the kind it claims.**
 *
 * The browser tests on the pre-export screen rest on both: the gate is what
 * keeps a cookie anybody can set from showing a stranger a failure the
 * application never had, and the second half is what makes a spec that asks for
 * `implausible` get the implausible sentence rather than whichever one the
 * parser happened to produce.
 *
 * **The second half cannot be a browser test.** A spec reading the Hebrew on the
 * screen proves the screen drew *a* failure sentence; what proves the pages
 * below produce the three *different* kinds is running them through the real
 * parser, which is what this does. The two halves together are what the
 * `data-wage-failure` assertions mean.
 */

describe("the gate", () => {
  it("is shut in production, whatever the cookie says", () => {
    // The whole reason the cookie is safe. Asserted for every kind rather than
    // one, because the check is a single branch and a kind added later must not
    // find its way through a gate written for three.
    for (const kind of scrapeFailureKinds) {
      expect(forcedScrapeFailure(kind, true)).toBe(null);
    }
  });

  it("forces each kind outside production", () => {
    for (const kind of scrapeFailureKinds) {
      expect(forcedScrapeFailure(kind, false)).toBe(kind);
    }
  });

  it("ignores an unset cookie and an unrecognised one", () => {
    // A typo must leave the screen exactly as it was. Were an unknown value to
    // fall through to some default kind, a spec that misspelled one would pass
    // against the wrong sentence and nobody would know which.
    expect(forcedScrapeFailure(undefined, false)).toBe(null);
    expect(forcedScrapeFailure("", false)).toBe(null);
    expect(forcedScrapeFailure("notfound", false)).toBe(null);
    expect(forcedScrapeFailure("whatever", false)).toBe(null);
  });

  it("names the cookie the browser sets", () => {
    // Read by the route and written by the suite, so the two cannot drift.
    expect(SCRAPE_FAILURE_COOKIE).toBe("scrape-failure");
  });
});

describe("each forced fetch produces the kind it is named for", () => {
  it("fails to arrive, for unreachable", async () => {
    const { rate } = await fetchMinimumWage(
      SEEDED_RATES,
      fetchThatFails("unreachable"),
    );
    expect(rate.ok).toBe(false);
    if (!rate.ok) expect(rate.failure.kind).toBe("unreachable");
  });

  it("arrives without the statement in it, for notFound", async () => {
    const { rate } = await fetchMinimumWage(
      SEEDED_RATES,
      fetchThatFails("notFound"),
    );
    expect(rate.ok).toBe(false);
    if (!rate.ok) expect(rate.failure.kind).toBe("notFound");
  });

  it("arrives and is disbelieved, for implausible", async () => {
    // The one of the three that has to get *past* the parser to fail, which is
    // why the page carries a real statement with an absurd figure in it. If the
    // parser's selector or its date pattern moves, this comes back `notFound`
    // and says so here rather than on the screen.
    const { rate } = await fetchMinimumWage(
      SEEDED_RATES,
      fetchThatFails("implausible"),
    );
    expect(rate.ok).toBe(false);
    if (!rate.ok) expect(rate.failure.kind).toBe("implausible");
  });
});
