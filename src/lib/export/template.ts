import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * The stored templates, read off disk. **The one place in the export that
 * touches the filesystem**, so the filler stays a pure function over bytes and
 * the suite fills real templates without knowing where they live (specs.md
 * Part 4, the idiom the scrapers use for HTML).
 *
 * **These files are committed on purpose, the only spreadsheets that may be**
 * (`CLAUDE.md`): `.gitignore` ignores every `*.xlsx` except
 * `data/templates/template_*.xlsx`, and that exception is never widened. Without them the application still runs and only
 * the export breaks, so the mistake surfaces on someone else's clone rather
 * than here — which is exactly why the failure below names the file it could
 * not find.
 *
 * Resolved from `process.cwd()` and not from `import.meta.url`: the server
 * bundle does not sit beside `data/`, and a fixture that reads a saved file in
 * this repository resolves it the same way.
 *
 * **The directory holds three files and this module names two.**
 * `template_month_advance_given.xlsx` is loaded by nothing: it is the month tab
 * as the family built it for a month an advance was *given* in, kept as the
 * specimen `monthSheet.ts` read the one-lettered-row rule off — the same layout
 * with one extra row carrying no letter, no label and no styling. It is
 * committed under the same `.gitignore` exception as the two below, and it is
 * read by a person rather than by the export.
 */
export const MONTH_TEMPLATE = "template_month_standard.xlsx";
export const BALANCES_TEMPLATE = "template_balances_yearly.xlsx";

export async function readTemplate(name: string): Promise<ArrayBuffer> {
  const file = path.join(process.cwd(), "data", "templates", name);
  const bytes = await readFile(file);
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}
