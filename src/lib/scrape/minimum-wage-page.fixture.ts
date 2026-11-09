import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The site's own bot challenge, which every scrape that reads it meets — so
 * it is kept where all of them can take it from (`challenge-page.fixture.ts`)
 * and re-exported here, where this page's own tests already look for it. */
export { challengePage } from "@/lib/scrape/challenge-page.fixture";

/**
 * The source page, saved, and the three spoiled versions of it Part 4 requires:
 * markup that moved, an empty or failing response, and a figure outside the
 * plausible range. The suite reads these and never the network, so it neither
 * depends on the site being up nor waits for one.
 *
 * **The saved page is the real one, fetched on 2026-09-09 and committed
 * whole.** It is not trimmed to the part the parser reads: a fixture cut down
 * to the interesting div is a page that has already been parsed once, and it
 * would stop catching the failure that matters most — a selector that matches
 * something else on a page full of other things.
 *
 * **The three spoiled versions are transforms of that page rather than three
 * more saved copies**, and the reason is that a transform says what was
 * spoiled. Four near-identical hundred-kilobyte files would differ from each
 * other in one line nobody could find in a diff, and each would rot on its own
 * the next time the real page was re-saved.
 *
 * **Every transform asserts that it changed something**, which is the risk this
 * shape carries and the answer to it. A transform that quietly matched nothing
 * would hand the parser an unspoiled page, and the test would pass for the
 * opposite of its reason — the same silent no-op a stale saved copy would
 * produce, except that here it can be caught.
 */

/**
 * Resolved from the working directory: Vitest runs from the repository root, and
 * so does every other tool here.
 */
const SAVED_PAGE = join(
  process.cwd(),
  "src/lib/scrape/fixtures/kolzchut-minimum-wage.html",
);

/** The page exactly as the source served it on 2026-09-09. */
export function sourcePage(): string {
  return readFileSync(SAVED_PAGE, "utf8");
}

function spoil(html: string, from: string, to: string): string {
  if (!html.includes(from)) {
    throw new Error(
      `the saved page no longer contains "${from}", so this spoiled version spoils nothing`,
    );
  }
  return html.replaceAll(from, to);
}

/**
 * The markup moved: the class the statement sits in has been renamed, as a
 * site's theme rename would do. The sentence is still in the page, in the same
 * words — which is what makes this the hard case, since a parser that searched
 * the whole document for the words would still find it and would be finding it
 * by luck.
 */
export function markupMoved(): string {
  return spoil(sourcePage(), "emphasis-item-text", "summary-item-body");
}

/** An empty body: a 200 that carried nothing, which is what a site behind a
 * broken cache or a stripping proxy returns. */
export function emptyBody(): string {
  return "";
}


/**
 * A figure outside the plausible range, and a realistic one: the **hourly**
 * rate published in the same sentence has taken the monthly rate's place, which
 * is what a column swapped at the source looks like. ₪35.40 is a real figure
 * off the same page, so nothing about it reads as corrupt — only the
 * plausibility check can tell, which is the point of having one.
 */
export function implausibleFigure(): string {
  return spoil(sourcePage(), "6,443.85 ₪ לחודש", "35.40 ₪ לחודש");
}

/**
 * **The second source's own page, saved whole on 2026-11-09** (specs.md
 * Part 3). It is a different site with different markup, so it is a saved copy
 * and not a transform of the first: there is nothing of the first page in it.
 *
 * It is here because the National Insurance Institute is the only official
 * publisher of any of this application's rates that answers an automated
 * request — every gov.il address refuses one with a 403 — so it is the one
 * page a second source could be built on at all.
 */
export function nationalInsurancePage(): string {
  return readFileSync(
    join(process.cwd(), "src/lib/scrape/fixtures/btl-minimum-wage.html"),
    "utf8",
  );
}

/**
 * The second source's markup moved: its monthly item has lost the label the
 * parser finds it by, while the figure and the date stay exactly where they
 * were. A parser that took the largest figure on the page, or the first dated
 * one, would still answer — and would be answering by luck.
 */
export function nationalInsuranceLabelMoved(): string {
  return spoil(nationalInsurancePage(), "שכר חודשי&#58;", "שכר לחודש עבודה&#58;");
}

/**
 * The second source with the hourly rate in the monthly item, which is the same
 * realistic corruption the first source's own implausible fixture carries: both
 * figures are published side by side on both pages, and only the plausibility
 * check can tell them apart.
 */
export function nationalInsuranceImplausible(): string {
  return spoil(nationalInsurancePage(), "6,443.85 ש\"ח", "35.4 ש\"ח");
}
