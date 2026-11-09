import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * **The bot challenge the source site serves instead of a page**, saved from
 * the live site on 2026-10-01, when kolzchut.org.il began answering every
 * request from this application with Cloudflare's "Just a moment…" page.
 *
 * **It lives in a file of its own rather than inside the first fixture that
 * needed it**, for the reason `failure.ts` gives about the failure kinds: the
 * challenge is the *site's* and not any one page's, and every scrape that
 * reads that site meets the same document. Importing it from the minimum
 * wage's own fixture would read as the holiday lists depending on the minimum
 * wage, and they do not.
 *
 * **It is paired with a 403 and never with a 200**, which is the status the
 * challenge really carries. A challenge served as a 200 would be a different
 * test, and inventing one would be inventing a behaviour nobody has seen.
 *
 * What it is here to catch, on every source that reads that site: a scrape
 * that reads the body before it judges the status. This page is well-formed
 * HTML of the right size with nothing of the source in it, so such a scrape
 * would call it `notFound` — markup that moved, a defect in this application —
 * instead of `unreachable`, which is a source to retry. Worse, the caller
 * caches the text of a page that arrived, so Cloudflare's English would land in
 * Postgres and reach the help screen as the statute.
 */
export function challengePage(): string {
  return readFileSync(
    join(process.cwd(), "src/lib/scrape/fixtures/kolzchut-cloudflare-challenge.html"),
    "utf8",
  );
}
