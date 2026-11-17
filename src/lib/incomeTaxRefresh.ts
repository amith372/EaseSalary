import type { DatedRate } from "@/lib/datedRates";
import type { SalaryRepository } from "@/lib/engine/repository";
import { keepPageText } from "@/lib/pageCorpus";
import {
  CREDIT_POINT_SOURCE_URL,
  TAX_BRACKETS_SOURCE_URL,
  fetchCreditPointValue,
  fetchTaxBrackets,
} from "@/lib/scrape/incomeTax";
import { pageIsDueToRead } from "@/lib/fetchedFigures";
import type { TaxYearBrackets } from "@/lib/taxBrackets";

/**
 * The two figures the income tax is worked out from, read from their sources
 * and saved (specs.md Part 1 item 17: "the brackets and the value of a credit
 * point are fetched per year and cached like the minimum wage").
 *
 * **Both are yearly figures, so both are read on the interval every fetched
 * figure shares** — `fetchedFigures.ts`, which also says which stamp dueness is
 * measured against and why it is the page's and not the figure's row.
 *
 * **Nothing here is load-bearing.** A fetched figure is written and a failed
 * one is not, so a broken source leaves the seeded tables standing and the
 * month is taxed by what the application already knew. Where a year has no
 * table at all the month's line stays at zero and `taxBracketsMissing` says so
 * (item 17), which is why no failure is returned for a screen to draw — unlike
 * the minimum wage, there is nothing here for the user to type instead.
 */

/**
 * The income tax's tables as they now stand, after reading whichever of the
 * two pages is due.
 *
 * **The two are due independently**, because they are two pages: a credit-point
 * page that has been rewritten must not stop the brackets being read, and the
 * stamp each carries is its own. The rates come back as well as the brackets,
 * so a caller that is about to value a month does it against the credit point
 * this call may just have learned rather than against the row it read first.
 */
export async function refreshIncomeTaxIfStale(
  repository: SalaryRepository,
  now: Date,
  fetchImpl: typeof fetch = fetch,
): Promise<{ rates: DatedRate[]; taxBrackets: TaxYearBrackets[] }> {
  const [bracketsDue, pointDue] = await Promise.all([
    pageIsDueToRead(repository, TAX_BRACKETS_SOURCE_URL, now),
    pageIsDueToRead(repository, CREDIT_POINT_SOURCE_URL, now),
  ]);

  if (bracketsDue) {
    const fetched = await fetchTaxBrackets(fetchImpl);
    if (fetched.brackets.ok) {
      await repository.saveTaxBrackets(fetched.brackets.value);
    }
    await keepPageText(repository, fetched.text);
  }

  if (pointDue) {
    // The stored rows are read again rather than reused from above: the
    // plausibility check is "a point's value has never fallen", and it is the
    // table as it stands that the new figure has to clear.
    const fetched = await fetchCreditPointValue(
      await repository.listRates(),
      fetchImpl,
    );
    if (fetched.rate.ok) await repository.saveRate(fetched.rate.value);
    await keepPageText(repository, fetched.text);
  }

  const [rates, taxBrackets] = await Promise.all([
    repository.listRates(),
    repository.listTaxBrackets(),
  ]);
  return { rates, taxBrackets };
}
