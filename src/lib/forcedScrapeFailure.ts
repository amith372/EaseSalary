import { scrapeFailureKinds } from "@/lib/scrape/failure";
import type { ScrapeFailureKind } from "@/lib/scrape/failure";

/**
 * A fetch made to fail on purpose, so the sentences a family reads when a source
 * is unreadable can be driven through the browser (`specs.md` Part 4).
 *
 * **Why this exists at all.** `refreshMinimumWage` already takes its `fetch` as
 * an argument, so the seam is there; what was missing was a way for a *gesture*
 * to use it. The three sentences of `he.beforeExport.wage.failed` are told apart
 * because the user does different things about each — a source that is down may
 * work in a minute, markup that moved is a defect here, and a figure outside the
 * plausible range means the page was read and disbelieved — and a unit test of
 * the refresh proves only that it answers in a kind each sentence exists for,
 * never that the screen draws the right one.
 *
 * **It is a cookie for the reason the other two are.** `TODAY_COOKIE` fixes the
 * day and the `household` cookie picks a seeded store, each refused outside
 * development by the same check; a browser test sets what it needs and the
 * server honours it. Nothing else in this repository can put a state in front of
 * a page from outside it.
 *
 * **Refused in production, and that check is the whole of what makes it safe.**
 * The cookie is set by the browser and anyone can set one, so in production a
 * person who did would otherwise be shown a failure the application never had.
 */

/** As the browser sets it. One word, matching `ScrapeFailureKind`. */
export const SCRAPE_FAILURE_COOKIE = "scrape-failure";

/**
 * The failure to force, or `null` for "fetch the source as usual".
 *
 * **An unrecognised value means `null`** rather than a failure of some default
 * kind: a typo in a cookie must leave the screen exactly as it was, or a spec
 * that misspells a kind would pass against whichever sentence the default drew.
 *
 * Pure, and `production` is a parameter rather than a read of `process.env`, so
 * the gate is testable without a build — the shape `todayFor` already uses.
 */
export function forcedScrapeFailure(
  value: string | undefined,
  production: boolean,
): ScrapeFailureKind | null {
  if (value === undefined || production) return null;
  return scrapeFailureKinds.find((kind) => kind === value) ?? null;
}

/**
 * A page that the real parser reads and then disbelieves — a figure far above
 * any minimum wage the table holds, on the one date shape `parseMinimumWagePage`
 * accepts.
 *
 * **Written out here rather than taken from the scrape fixtures**, which are
 * read off disk by the test suite and have no business being imported into a
 * route. The cost is that this page has to keep matching what the parser looks
 * for: if it stops, the forced `implausible` becomes a `notFound` and the
 * browser test asserting the implausible sentence fails. That is the right
 * failure — loud, and pointing at the parser — rather than a silent one.
 */
const DISBELIEVED_PAGE =
  '<div class="emphasis-item-text">החל מיום 01.04.2026 שכר המינימום הוא 99,999 ₪ לחודש</div>';

/** A page with no statement in it at all, which is what markup that moved looks
 * like from here: the selector matches nothing and the parser says `notFound`. */
const STATEMENT_GONE_PAGE = "<html><body><p>אין כאן משפט</p></body></html>";

/**
 * A `fetch` that produces the named failure, for the route to pass in place of
 * the real one.
 *
 * Each kind is produced the way the source itself would produce it, so the
 * failure travels the whole path the real one does — `fetchPage` and then
 * `parseMinimumWagePage` — rather than being handed to the screen as an answer:
 * `unreachable` is a request that does not arrive, and the other two are pages
 * that arrive and cannot be used.
 */
export function fetchThatFails(kind: ScrapeFailureKind): typeof fetch {
  return async () => {
    if (kind === "unreachable") {
      // What `fetchPage` turns into `unreachable`, by the same catch a real
      // network error reaches it through.
      throw new Error("forced: the source did not answer");
    }
    return new Response(
      kind === "implausible" ? DISBELIEVED_PAGE : STATEMENT_GONE_PAGE,
      { status: 200, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  };
}
