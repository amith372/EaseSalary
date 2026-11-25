import type { MonthResult, SheetColumn } from "@/lib/types";

/**
 * One column's subtotal, as the engine itself computed it.
 *
 * **It reads `result.subtotals` and never re-sums the lines**, and that is the
 * whole reason it exists. Six test files each carried a copy of
 * `lines.filter(l => l.column === c).reduce(...)` — which is `buildSubtotals`'
 * own expression in `month.ts`, character for character. So a workbook's
 * *subtotal* cell was being held against a sum the test had computed for
 * itself, and the field the payslip screen and the exported sheet actually read
 * was never the field compared to an outside figure: `buildSubtotals` could
 * select the wrong columns, or drop a column that has lines, and every one of
 * those assertions would still pass. An expected figure has to come from
 * outside the code under test (`CLAUDE.md` rule 11), and a helper that
 * re-implements that code is inside it.
 *
 * **Zero for a column the month has no lines in.** A subtotal is emitted only
 * for a column that has lines, so an absent column is absent from the list
 * rather than present at zero (`ColumnSubtotal`). Callers add columns together
 * and read columns a given month may not have, so the absence is reported as
 * the zero it is worth.
 */
export function columnTotal(result: MonthResult, column: SheetColumn): number {
  return result.subtotals.find((one) => one.column === column)?.amount ?? 0;
}
