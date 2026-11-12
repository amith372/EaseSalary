import ExcelJS from "exceljs";
import { beforeAll, describe, expect, it } from "vitest";
import { calculateMonth } from "@/lib/engine/month";
import type {
  ClosedMonthFacts,
  ClosedSpan,
  MonthFacts,
  UserLine,
  WorkerTerms,
} from "@/lib/engine/types";
import {
  AUGUST_2025,
  SALARY,
  plainAugustFacts,
  plainWorker,
} from "@/lib/engine/august-2025.fixture";
import { fillMonthSheet } from "@/lib/export/monthSheet";
import type { MonthSheetInput } from "@/lib/export/monthSheet";
import { MONTH_TEMPLATE, readTemplate } from "@/lib/export/template";
import type { MonthResult } from "@/lib/types";

/**
 * The filled month tab, read back cell by cell.
 *
 * **Every expected figure below comes from Part 4, from the template, or from
 * arithmetic worked in the open here — never from what the filler produced.**
 * Part 4 gives August 2025 as ₪6,247.65 base, ₪500 across five rest-eves,
 * ₪426.35 a rest day, and totals of 6,748 / 2,559 / 9,307 / 7,307 — the rates
 * carrying their agorot and each line of the sheet being a whole shekel
 * (item 3).
 * The cell each of those belongs in comes from the template, read cell by cell
 * on 2026-09-10 and recorded in `layout.ts`.
 *
 * **What these tests would catch.** A row map pointing one row off — the base
 * salary written into the rest-eve row — which produces a sheet whose four
 * totals are all still right, because the ranges cover both rows. A `SUM` range
 * that failed to grow over an inserted line, which prints a total wrong by
 * exactly one line and looks entirely ordinary. A total written as a figure
 * instead of a formula, which makes the sheet dead the moment the family edits
 * a cell. The `ד` label's merge left on the row it was on before the sheet grew.
 * And the two versions of the file drifting apart in a figure.
 */

const INSTALMENT = 200000;
const REST_DAY_RATE_SHEKELS = 426.35062;

/** Part 4's own case: employed since 1.4.2024, one free rest day on the 16th,
 * two worked holidays, a ₪10,000 advance repaid at ₪2,000 a month. */
function knownWorker(): WorkerTerms {
  return {
    ...plainWorker(),
    openingPosition: {
      vacationDays: 0,
      sickDays: 0,
      vacationUsedThisYear: 0,
      holidayUsedThisYear: 0,
      // July 2025's payment was made before August, their first month here, so
      // nothing is carried into Part 4's month (item 15).
      recuperationPaidIn: { year: 2025, month: 7 },
      advances: [{ number: 1, principalAgorot: 1000000, repaidAgorot: 0 }],
    },
  };
}

const knownSpans: ClosedSpan[] = [
  { id: "free-16", kind: "freeRestDay", from: "2025-08-16", to: "2025-08-16" },
  { id: "hol-19", kind: "holiday", from: "2025-08-19", to: "2025-08-19", worked: true },
  { id: "hol-21", kind: "holiday", from: "2025-08-21", to: "2025-08-21", worked: true },
];

function knownFacts(worker: WorkerTerms): ClosedMonthFacts {
  return {
    ...plainAugustFacts(worker),
    spans: knownSpans,
    advances: [{ number: 1, kind: "repaid", agorot: INSTALMENT }],
  } as ClosedMonthFacts;
}

function inputFor(
  result: MonthResult,
  over: Partial<MonthSheetInput> = {},
): MonthSheetInput {
  return {
    result,
    identity: {
      monthYear: "אוגוסט 2025",
      workerName: "חנה",
      employmentStart: "1 באפריל 2024",
      insurer: "סוכנות ביטוח לדוגמה",
    },
    // Part 4's two holidays, which is what the year's entitlement is drawn
    // against whether or not they worked them (item 10).
    holidayDaysUsed: 2,
    freeRestDays: ["16 באוגוסט"],
    // Hanna rests on Saturday, so these are the words the template already
    // carried literally before its thirteen rest-day labels became
    // placeholders.
    restDayWords: {
      rest_day: "שבת",
      rest_days: "שבתות",
      rest_days_definite: "השבתות",
      rest_eve_days: "ימי שישי",
      rest_eve_days_definite: "ימי השישי",
      free_rest_day: "שבת חופשית",
    },
    // Hanna is a woman, so these are the words the template carried literally
    // before they became placeholders.
    genderWords: {
      worker_role: "עובדת",
      worker_definite: "העובדת",
      to_worker: "אליה",
      worked: "שעבדה",
    },
    // August settled no quarter, which is the ordinary month (specs.md item
    // 19): the row's blank stays blank and the sentence reads as the family's
    // own workbook prints it.
    niMonths: "",
    niPaidOn: "",
    notes: {},
    showNotes: false,
    ...over,
  };
}

let template: ArrayBuffer;

beforeAll(async () => {
  // Resolved from `process.cwd()`, which is what a fixture reading a saved file
  // in this repository does.
  template = await readTemplate(MONTH_TEMPLATE);
});

async function sheetOf(input: MonthSheetInput): Promise<ExcelJS.Worksheet> {
  const bytes = await fillMonthSheet(template, input);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer,
  );
  const sheet = workbook.worksheets[0];
  if (sheet === undefined) throw new Error("no sheet");
  return sheet;
}

function numberAt(sheet: ExcelJS.Worksheet, address: string): number | null {
  const value = sheet.getCell(address).value;
  return typeof value === "number" ? value : null;
}

function formulaAt(sheet: ExcelJS.Worksheet, address: string): string | null {
  const value = sheet.getCell(address).value;
  return value !== null &&
    typeof value === "object" &&
    "formula" in value &&
    typeof value.formula === "string"
    ? value.formula
    : null;
}

/**
 * The sheet's own formula, evaluated over the sheet's own cells.
 *
 * **This is the check Part 3 asks for, and it is the range that is being
 * checked and not the arithmetic.** `exceljs` writes a formula without
 * evaluating it, so a `result` read back out of a file this application wrote
 * would be a figure this application put there. Summing the cells the formula's
 * ranges actually name is what catches a range one row short — the whole
 * failure mode, since such a range still prints a plausible total.
 *
 * It understands only the two shapes `layout.ts` generates: `SUM(C1:C2)` terms
 * and bare cell references, added together. Anything else throws rather than
 * being silently read as zero.
 */
function evaluate(sheet: ExcelJS.Worksheet, formula: string): number {
  return formula.split("+").reduce((total, term) => {
    const range = /^SUM\(([A-Z])(\d+):([A-Z])(\d+)\)$/.exec(term);
    if (range !== null) {
      const [, column, first, , last] = range;
      let sum = 0;
      for (let row = Number(first); row <= Number(last); row += 1) {
        sum += valueOf(sheet, `${column}${row}`);
      }
      return total + sum;
    }
    if (/^[A-Z]\d+$/.exec(term) === null) {
      throw new Error(`Cannot evaluate the term "${term}"`);
    }
    return total + valueOf(sheet, term);
  }, 0);
}

/** One cell's value, which for `ד` and the נטו is another formula: those two
 * are sums of the sheet's own subtotal cells, exactly as the labels beside them
 * say, so evaluating them means evaluating what they point at. An empty cell is
 * zero, which is what the spreadsheet does with one. */
function valueOf(sheet: ExcelJS.Worksheet, address: string): number {
  const number = numberAt(sheet, address);
  if (number !== null) return number;
  const formula = formulaAt(sheet, address);
  return formula === null ? 0 : evaluate(sheet, formula);
}

describe("the August 2025 month tab, filled (specs.md Part 4, criterion 1)", () => {
  const worker = knownWorker();
  const result = calculateMonth(knownFacts(worker), worker);

  it("writes each of Part 4's figures into the row the template keeps for it", async () => {
    const sheet = await sheetOf(inputFor(result));
    // B6 `משכורת בסיסית`, B7 the rest-eve supplement, B8 the holidays, B9 the
    // rest days — the template's own numbered rows 1 to 4.
    // Whole shekels and asserted exactly, because an amount on the sheet is a
    // whole number of shekels (specs.md item 3) — a cell carrying agorot is a
    // figure that escaped the rule, which `toBeCloseTo` would let through.
    expect(numberAt(sheet, "E6")).toBe(6248); // Part 4: ₪6,247.65 paid as ₪6,248
    expect(numberAt(sheet, "E7")).toBe(500); // Part 4
    expect(numberAt(sheet, "F8")).toBe(853); // 2 × ₪426.35 = ₪852.70
    expect(numberAt(sheet, "F9")).toBe(1706); // 4 × ₪426.35 = ₪1,705.40
  });

  /**
   * **A figure that is a whole number is also drawn as one** (specs.md item 3).
   *
   * The value in `E6` has been an integer since whole shekels landed, but the
   * template kept that one cell on two decimals, so Excel drew `6,248.00` under
   * a sheet whose every other amount read `500` and `1,706`. The expected
   * format is read out of the **template's own `E7`** and never written here,
   * so this asserts that the salary row is drawn like the rows beside it rather
   * than that it matches a string this file invented.
   *
   * What it would catch: the regression itself — a decimal format reaching any
   * amount cell, on the rows the template holds or on a row added below them.
   */
  it("draws every amount in the same whole-shekel format as the rows beside it", async () => {
    const unfilled = new ExcelJS.Workbook();
    await unfilled.xlsx.load(template.slice(0));
    const beside = unfilled.worksheets[0]?.getCell("E7").numFmt;
    expect(beside).not.toContain("0.00");

    const sheet = await sheetOf(inputFor(result));
    for (const amount of ["E6", "E7", "F8", "F9"]) {
      expect(sheet.getCell(amount).numFmt, amount).toBe(beside);
    }
    // And the rate beside it is untouched, because a rate keeps its agorot.
    expect(sheet.getCell("D6").numFmt).toContain("0.00");
  });

  it("writes the units and the unit price beside each amount (item 2)", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(numberAt(sheet, "C6")).toBe(1); // one month at the monthly rate
    expect(numberAt(sheet, "D6")).toBeCloseTo(6247.65, 2);
    expect(numberAt(sheet, "C9")).toBe(4); // Part 4: four rest days
    // Carried at full precision and never rounded, because it is a rate
    // (item 3): the salary over 25 plus the salary over 182, times 1.5.
    expect(numberAt(sheet, "D9")).toBeCloseTo(REST_DAY_RATE_SHEKELS, 5);
  });

  it("draws the entitlement against the holidays taken off, not the ones worked", async () => {
    // The distinction the template's own two headings make: G1 counts what they
    // worked and H1 counts what the entitlement was drawn against, and the two
    // are different counts — a part day draws its own proportion, and a holiday
    // inside a spell of sickness draws nothing at all.
    const sheet = await sheetOf(inputFor(result, { holidayDaysUsed: 1.5 }));
    expect(numberAt(sheet, "H2")).toBe(1.5);
  });

  it("writes the counts across the top under the template's own headings", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(numberAt(sheet, "D2")).toBe(31); // August has 31 days
    expect(numberAt(sheet, "E2")).toBe(26); // Part 4: 26 standard days
    expect(numberAt(sheet, "F2")).toBe(5); // five rest-eves worked
    expect(numberAt(sheet, "G2")).toBe(4); // Part 4: four rest days worked
    // `ניצול יום חג` is what the yearly entitlement was drawn against, which is
    // every holiday the month records (item 10) — Part 4's two, both of them
    // worked. Their *payment* is a separate figure, ₪852.70 in F8 above.
    expect(numberAt(sheet, "H2")).toBe(2);
    expect(sheet.getCell("G3").value).toBe("16 באוגוסט");
  });

  it("gives all four total lines as live formulas and none as a figure", async () => {
    const sheet = await sheetOf(inputFor(result));
    for (const address of ["E23", "F24", "G25", "E26", "E29"]) {
      expect(formulaAt(sheet, address), address).not.toBeNull();
    }
  });

  it("evaluates its own formulas to Part 4's four totals", async () => {
    const sheet = await sheetOf(inputFor(result));
    // 6,748 / 2,559 / 9,307 / 7,307 — Part 4, and criterion 1. The sheet's own
    // formulas add the rounded lines, so the totals are whole too.
    expect(evaluate(sheet, formulaAt(sheet, "E23") ?? "")).toBe(6748);
    expect(evaluate(sheet, formulaAt(sheet, "F24") ?? "")).toBe(2559);
    expect(evaluate(sheet, formulaAt(sheet, "E26") ?? "")).toBe(9307);
    expect(evaluate(sheet, formulaAt(sheet, "E29") ?? "")).toBe(7307);
  });

  it("keeps the tax row out of א, so a withheld figure never reduces the ברוטו", async () => {
    // Part 5: the tax reduces the נטו and never the ברוטו. What keeps it out is
    // the range, so the range is what is asserted.
    const sheet = await sheetOf(inputFor(result));
    expect(formulaAt(sheet, "E23")).toBe("SUM(E6:E19)+SUM(E21:E22)");
  });

  it("leaves the tax row labelled and empty in a month that withheld nothing", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(sheet.getCell("B20").value).toContain("מס הכנסה"); // the template's
    expect(sheet.getCell("E20").value).toBeNull();
  });

  it("writes the repaid advance on the template's own ה row and keeps its words", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(sheet.getCell("B28").value).toContain("הפחתה מקדמה"); // the template's
    expect(numberAt(sheet, "E28")).toBeCloseTo(-2000, 2); // Part 4's instalment
  });

  it("writes the vacation row's units and leaves its money empty (item 7)", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(numberAt(sheet, "C17")).toBe(0); // no vacation taken in August 2025
    expect(sheet.getCell("D17").value).toBeNull();
    expect(sheet.getCell("G17").value).toBeNull();
  });

  it("writes the six reporting figures the payslip needs (item 2)", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(numberAt(sheet, "C33")).toBe(26); // standard days, Part 4
    expect(numberAt(sheet, "C34")).toBe(26); // actual days, Part 4
    expect(numberAt(sheet, "C35")).toBe(0); // vacation used
    // Item 7: the monthly accrual is the yearly quota over twelve, and them
    // second year's quota is fourteen days. Never 1.17 — Part 5 says the
    // workbook's rounding here is not to be copied.
    expect(numberAt(sheet, "C36")).toBeCloseTo(14 / 12, 10);
    expect(numberAt(sheet, "C37")).toBe(0); // sick used
    expect(numberAt(sheet, "C38")).toBeCloseTo(1.5, 10); // item 8: 1.5 a month
  });

  it("keeps the sheet right-to-left, which filling a template preserves", async () => {
    // Part 5: a sheet built from scratch opens left-to-right and reads as a
    // foreign document to the family.
    const sheet = await sheetOf(inputFor(result));
    expect(sheet.views[0]?.rightToLeft).toBe(true);
  });

  it("leaves no placeholder token anywhere in the sheet (Part 3)", async () => {
    const sheet = await sheetOf(inputFor(result));
    const found: string[] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (typeof cell.value === "string" && cell.value.includes("{{")) {
          found.push(cell.address);
        }
      });
    });
    expect(found).toEqual([]);
  });

  it("fills the worker's name where it sits inside a sentence", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(String(sheet.getCell("C1").value)).toBe("אוגוסט 2025");
    expect(String(sheet.getCell("A3").value)).toBe("חנה");
    expect(String(sheet.getCell("F28").value)).toContain("שולם לחנה");
    expect(String(sheet.getCell("B10").value)).toContain("ביטוח רפואי לעובדת");
  });

  /**
   * The sheet's own sentences, worded for the worker (specs.md Part 3:
   * "Wording that names the worker by gender is filled from the profile rather
   * than fixed in the template, so a sheet never calls a man a woman").
   *
   * **What this would catch**: a template cell that kept its feminine wording
   * instead of becoming a placeholder, which prints a man a sheet calling him
   * a woman in four of its labels and in the instruction to have him sign it —
   * and which nothing else here looks at, because every figure on such a sheet
   * is right.
   */
  it("words its own sentences for the worker's gender", async () => {
    const male = await sheetOf(
      inputFor(result, {
        genderWords: {
          worker_role: "עובד",
          worker_definite: "העובד",
          to_worker: "אליו",
          worked: "שעבד",
        },
      }),
    );

    expect(String(male.getCell("B10").value)).toContain("ביטוח רפואי לעובד");
    expect(String(male.getCell("F29").value)).toBe("חתימת עובד");
    expect(String(male.getCell("G1").value)).toContain("שעבד בחודש זה");
    expect(String(male.getCell("B9").value)).toContain("שעבד באותו חודש");
    expect(String(male.getCell("I1").value)).toContain("להחתים  את  העובד");
    expect(String(male.getCell("I1").value)).toContain("ולשלוח  אליו");
  });
});

describe("the two versions, which differ in one thing only (item 2)", () => {
  const worker = knownWorker();
  const result = calculateMonth(knownFacts(worker), worker);
  const notes = { restDays: "עבדה בשבת לבקשתנו" };

  it("hides the helper column in the plain version and shows it in the other", async () => {
    const plain = await sheetOf(inputFor(result, { notes, showNotes: false }));
    const withNotes = await sheetOf(inputFor(result, { notes, showNotes: true }));
    expect(plain.getColumn(9).hidden).toBe(true);
    expect(withNotes.getColumn(9).hidden).toBe(false);
  });

  it("writes the notes into both, because hidden is not removed", async () => {
    const plain = await sheetOf(inputFor(result, { notes, showNotes: false }));
    const withNotes = await sheetOf(inputFor(result, { notes, showNotes: true }));
    // The rest-day line is row 9, so its note is I9.
    expect(plain.getCell("I9").value).toBe("עבדה בשבת לבקשתנו");
    expect(withNotes.getCell("I9").value).toBe("עבדה בשבת לבקשתנו");
  });

  it("carries identical figures, which is the whole reason for one file", async () => {
    const plain = await sheetOf(inputFor(result, { notes, showNotes: false }));
    const withNotes = await sheetOf(inputFor(result, { notes, showNotes: true }));
    const figures = (sheet: ExcelJS.Worksheet) => {
      const out: string[] = [];
      sheet.eachRow({ includeEmpty: false }, (row, number) => {
        row.eachCell({ includeEmpty: false }, (cell, column) => {
          if (typeof cell.value === "number") {
            out.push(`${number}:${column}=${cell.value}`);
          }
        });
      });
      return out;
    };
    expect(figures(plain)).toEqual(figures(withNotes));
  });
});

describe("hospital overtime on the template's own row 22 (item 20)", () => {
  // Part 4's August plus ₪350 typed for hours in hospital. By hand: G holds
  // only that amount, so G25 is 350; ד is 9,307 + 350 = 9,657; the נטו is
  // 7,307 + 350 = 7,657.
  const worker = knownWorker();
  const facts: MonthFacts = {
    ...knownFacts(worker),
    hospitalOvertime: { agorot: 35000 },
  };
  const result = calculateMonth(facts, worker);
  const oneOff: UserLine = {
    id: "market",
    label: "בונוס חג",
    direction: "addition",
    placement: "beforeGross",
    agorot: 20000,
  };

  it("writes the amount in G22 and keeps the template's label", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(sheet.getCell("B22").value).toBe('שעות עבודה נוספות במהלך אישפוז בבי"ח');
    expect(numberAt(sheet, "C22")).toBe(1);
    expect(numberAt(sheet, "G22")).toBeCloseTo(350, 2);
  });

  it("adds it to the one-off total, the ד and the נטו", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(evaluate(sheet, formulaAt(sheet, "G25") ?? "")).toBeCloseTo(350, 2);
    expect(evaluate(sheet, formulaAt(sheet, "E26") ?? "")).toBe(9657);
    expect(evaluate(sheet, formulaAt(sheet, "E29") ?? "")).toBe(7657);
  });

  it("stays on row 22 when a line the user added is inserted below it", async () => {
    const withLine = calculateMonth({ ...facts, userLines: [oneOff] }, worker);
    const sheet = await sheetOf(inputFor(withLine));
    expect(numberAt(sheet, "G22")).toBeCloseTo(350, 2);
    expect(sheet.getCell("B23").value).toBe("בונוס חג");
    expect(numberAt(sheet, "G23")).toBeCloseTo(200, 2);
    // 350 + 200 in G, so ד is 9,307 + 550.
    expect(evaluate(sheet, formulaAt(sheet, "E27") ?? "")).toBe(9857);
  });

  it("leaves row 22 empty in a month without it", async () => {
    const sheet = await sheetOf(
      inputFor(calculateMonth(knownFacts(worker), worker)),
    );
    expect(sheet.getCell("G22").value).toBeNull();
  });
});

describe("the rows the user added, and the sums that grow over them (item 20)", () => {
  const standing: UserLine = {
    id: "phone",
    label: "השתתפות בטלפון",
    direction: "deduction",
    placement: "beforeGross",
    agorot: 5000,
  };
  const oneOff: UserLine = {
    id: "market",
    label: "בונוס חג",
    direction: "addition",
    placement: "beforeGross",
    agorot: 20000,
  };

  const worker = { ...knownWorker(), standingLines: [standing] };
  const facts: MonthFacts = {
    ...knownFacts(worker),
    terms: { ...knownFacts(worker).terms, standingLines: [standing] },
    userLines: [oneOff],
  };
  const result = calculateMonth(facts, worker);

  it("puts each added line at the foot of the numbered block, in its own column", async () => {
    const sheet = await sheetOf(inputFor(result));
    // Two lines added, so rows 23 and 24, continuing the template's 1–17 in
    // column A. A standing line placed before the total takes column E and a
    // one-off takes G (item 20).
    expect(sheet.getCell("A23").value).toBe(18);
    expect(sheet.getCell("B23").value).toBe("השתתפות בטלפון");
    expect(numberAt(sheet, "E23")).toBeCloseTo(-50, 2);
    expect(sheet.getCell("A24").value).toBe(19);
    expect(sheet.getCell("B24").value).toBe("בונוס חג");
    expect(numberAt(sheet, "G24")).toBeCloseTo(200, 2);
  });

  it("grows every range to cover exactly the rows written", async () => {
    const sheet = await sheetOf(inputFor(result));
    // The totals moved down by two, and each range now reaches row 24.
    expect(formulaAt(sheet, "E25")).toBe("SUM(E6:E19)+SUM(E21:E24)");
    expect(formulaAt(sheet, "F26")).toBe("SUM(F6:F24)");
    expect(formulaAt(sheet, "G27")).toBe("SUM(G6:G24)");
    expect(formulaAt(sheet, "E28")).toBe("E25+F26+G27");
  });

  it("agrees with the engine on all four totals after the sheet grew", async () => {
    const sheet = await sheetOf(inputFor(result));
    // The engine's own figures, so this is the agreement Part 3 asks for driven
    // one layer further down: the amount the engine computed and the amount the
    // spreadsheet's own formula produces, on a month with lines added.
    const subtotal = (column: string) =>
      (result.subtotals.find((one) => one.column === column)?.amount ?? 0) / 100;
    expect(evaluate(sheet, formulaAt(sheet, "E25") ?? "")).toBeCloseTo(subtotal("E"), 2);
    expect(evaluate(sheet, formulaAt(sheet, "F26") ?? "")).toBeCloseTo(subtotal("F"), 2);
    expect(evaluate(sheet, formulaAt(sheet, "G27") ?? "")).toBeCloseTo(subtotal("G"), 2);
    expect(evaluate(sheet, formulaAt(sheet, "E28") ?? "")).toBeCloseTo(
      (result.gross ?? 0) / 100,
      2,
    );
    expect(evaluate(sheet, formulaAt(sheet, "E31") ?? "")).toBeCloseTo(
      (result.net ?? 0) / 100,
      2,
    );
  });

  it("moves the ד label's merge onto the row the label ended up on", async () => {
    // `duplicateRow` does not move a merge with the rows it shifts, so a sheet
    // that grew would otherwise carry the merge four cells wide on the wrong
    // row and read as damaged.
    const sheet = await sheetOf(inputFor(result));
    expect(sheet.model.merges).toEqual(["A28:D28"]);
  });
});

describe("a month whose block below ד is empty", () => {
  const worker = plainWorker();
  const result = calculateMonth(plainAugustFacts(worker), worker);

  it("leaves the ה row labelled and empty, as rows 11 and 20 are left", async () => {
    const sheet = await sheetOf(inputFor(result));
    expect(sheet.getCell("B28").value).toContain("הפחתה מקדמה");
    expect(sheet.getCell("E28").value).toBeNull();
  });

  it("still reaches the month's own ברוטו as its נטו", async () => {
    const sheet = await sheetOf(inputFor(result));
    // ₪8,880 — the fixture's own docblock derives it, and nothing was withheld
    // or transferred, so the two figures are the same.
    expect(evaluate(sheet, formulaAt(sheet, "E29") ?? "")).toBe(8880);
    expect(numberAt(sheet, "C36")).not.toBeNull();
    expect(AUGUST_2025.month).toBe(8);
    expect(SALARY).toBe(624765);
  });
});
