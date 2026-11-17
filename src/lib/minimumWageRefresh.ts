import type { DatedRate } from "@/lib/datedRates";
import type { SalaryRepository } from "@/lib/engine/repository";
import { keepPageText } from "@/lib/pageCorpus";
import type { ScrapeFailureKind } from "@/lib/scrape/failure";
import { MINIMUM_WAGE_SOURCE_URL, fetchMinimumWage } from "@/lib/scrape/minimumWage";
import { pageIsDueToRead } from "@/lib/fetchedFigures";

/**
 * Reads the minimum wage from its source and saves it, and keeps the page's own
 * text beside it (specs.md item 4, Part 3).
 *
 * **A fetched figure is written into the table and a failed fetch is not.** The
 * table is seeded and a fetch updates it, so the next reader starts from what
 * this one learned; a failure leaves the table standing, and the pre-export
 * screen then has the user type the figure (item 4's own degradation).
 *
 * **A read that agrees with a figure already recorded writes nothing, and the
 * recorded source stands** (the user, 2026-11-07). One primary key — the
 * household, the key and the effective date — so a write is a replacement, and
 * rewriting a row the page agrees with would replace where the figure *was*
 * read from with this address. The family's own workbook is where the seeded
 * wage came from, and item 4 asks every row to say where it came from, so an
 * address is recorded only when the page brings a figure or a date the table
 * does not hold. `confirmMonth` refuses the same write for the same reason.
 *
 * The rates come back as they now stand, so the caller values the month with
 * the figure it just read.
 */
export async function refreshMinimumWage(
  repository: SalaryRepository,
  fetchImpl: typeof fetch = fetch,
): Promise<{ rates: DatedRate[]; failure: ScrapeFailureKind | null }> {
  const stored = await repository.listRates();
  const fetched = await fetchMinimumWage(stored, fetchImpl);
  // The text is kept whether or not the statement was readable: a page whose
  // figure this parser could not find is still a page the help screen answers
  // out of, so a failed *reading* does not discard the corpus.
  await keepPageText(repository, fetched.text);
  if (!fetched.rate.ok) {
    return { rates: stored, failure: fetched.rate.failure.kind };
  }
  const read = fetched.rate.value;
  const held = stored.find(
    (rate) => rate.key === read.key && rate.effectiveFrom === read.effectiveFrom,
  );
  // Nothing new, so nothing is written and the row keeps the source it has.
  // That the page *was* read is recorded by the corpus above, which is what
  // `lastReadPage` answers and why the staleness check asks it rather than
  // asking which row was last written.
  if (held?.value === read.value) {
    return { rates: stored, failure: null };
  }
  await repository.saveRate(read);
  return { rates: await repository.listRates(), failure: null };
}

/**
 * The home screen's daily check: the refresh, only when the page is due to be
 * read again — the interval and the stamp it is measured against are
 * `fetchedFigures.ts`, which every fetched figure shares.
 */
export async function refreshMinimumWageIfStale(
  repository: SalaryRepository,
  now: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (!(await pageIsDueToRead(repository, MINIMUM_WAGE_SOURCE_URL, now))) return;
  await refreshMinimumWage(repository, fetchImpl);
}
