import { describe, expect, it } from "vitest";
import { READ_AGAIN_AFTER_MS, isDueToRead, pageIsDueToRead } from "@/lib/fetchedFigures";
import { createInMemoryRepository } from "@/lib/engine/repository";
import type { CachedPage } from "@/lib/scrape/pageSections";

/**
 * The one refresh rule the three fetched figures share (specs.md Part 3).
 *
 * **Where the figures come from:** the interval is a day, so the boundary cases
 * are a day written out in clock time rather than in the constant the code uses
 * — 12:00 on the 17th against 12:00:00 and 12:00:01 on the 16th, worked out on
 * paper. Asserting against `READ_AGAIN_AFTER_MS` arithmetic would be the
 * predicate agreeing with itself (`CLAUDE.md` rule 11).
 *
 * What these would catch: an interval of some other length, a boundary that
 * excludes the day itself and so reads a page one render late for ever, and a
 * never-read figure taken for a fresh one — which would leave a household that
 * has fetched nothing never fetching anything.
 */

const A_PAGE = "https://example.test/a-figure";

describe("whether a figure is due to be read", () => {
  const now = new Date("2026-09-17T12:00:00Z");

  it("is due when it was never read", () => {
    expect(isDueToRead(null, now)).toBe(true);
  });

  it("is not due within a day", () => {
    expect(isDueToRead("2026-09-16T12:00:01Z", now)).toBe(false);
  });

  it("is due at a day", () => {
    expect(isDueToRead("2026-09-16T12:00:00Z", now)).toBe(true);
  });

  it("is a day, said in clock time rather than in the constant", () => {
    expect(READ_AGAIN_AFTER_MS).toBe(
      Date.parse("2026-09-17T12:00:00Z") - Date.parse("2026-09-16T12:00:00Z"),
    );
  });
});

describe("whether a page is due to be read", () => {
  function pageOf(url: string): CachedPage {
    return {
      url,
      title: "a figure",
      sections: [{ anchor: "", heading: "a figure", level: 1, text: "some text" }],
    };
  }

  it("is due when nothing was ever read from that address", async () => {
    const repository = createInMemoryRepository();
    expect(await pageIsDueToRead(repository, A_PAGE, new Date())).toBe(true);
  });

  it("is not due once the address has been read", async () => {
    const repository = createInMemoryRepository();
    await repository.saveCachedPage(pageOf(A_PAGE));
    expect(await pageIsDueToRead(repository, A_PAGE, new Date())).toBe(false);
  });

  it("is due again a day after it was read", async () => {
    const repository = createInMemoryRepository();
    await repository.saveCachedPage(pageOf(A_PAGE));
    expect(
      await pageIsDueToRead(repository, A_PAGE, new Date(Date.now() + READ_AGAIN_AFTER_MS)),
    ).toBe(true);
  });

  it("asks about its own address and not about any page having been read", async () => {
    // Two figures, two pages, two stamps. One source read does not excuse the
    // other from being read, which is the independence `incomeTaxRefresh`
    // keeps between the brackets and the credit point.
    const repository = createInMemoryRepository();
    await repository.saveCachedPage(pageOf(A_PAGE));
    expect(
      await pageIsDueToRead(repository, "https://example.test/another", new Date()),
    ).toBe(true);
  });
});
