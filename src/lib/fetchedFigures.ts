import type { SalaryRepository } from "@/lib/engine/repository";

/**
 * When a figure read from a public page is due to be read again (specs.md
 * Part 3).
 *
 * The minimum wage, the income-tax brackets and the value of a credit point are
 * three figures with one refresh rule between them, and this is where that rule
 * is stated. A module that stated it for itself would be a second rule the day
 * either was changed.
 */

/**
 * How long a fetched figure is trusted before its page is read again. A day,
 * because every figure read this way is restated by statute about once a year
 * and the sources publish the change within days of it.
 */
export const READ_AGAIN_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * Whether a figure last read at `lastRead` is due again: never read, or read a
 * day or more before `now`.
 */
export function isDueToRead(lastRead: string | null, now: Date): boolean {
  if (lastRead === null) return true;
  return now.getTime() - Date.parse(lastRead) >= READ_AGAIN_AFTER_MS;
}

/**
 * Whether the page at `url` is due to be read again.
 *
 * **Dueness is asked of the corpus and never of the figure's own row.** A read
 * that agrees with a figure already recorded deliberately writes no row
 * (`refreshMinimumWage`), and a parsed page whose figure this application could
 * not find writes none either — so a check keyed to the row answers "never
 * read" for as long as either holds, and the screen that asked reads someone
 * else's page on every render. The corpus is written by every read that
 * arrived, parsed or not, so it is the one record of a read having happened.
 *
 * **A page that did not arrive at all records nothing and is therefore tried
 * again on the next render**, which is deliberate: there is no figure behind it
 * yet and nothing to wait a day for.
 */
export async function pageIsDueToRead(
  repository: SalaryRepository,
  url: string,
  now: Date,
): Promise<boolean> {
  return isDueToRead(await repository.lastReadPage(url), now);
}
