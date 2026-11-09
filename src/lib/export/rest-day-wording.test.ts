import ExcelJS from "exceljs";
import { beforeAll, describe, expect, it } from "vitest";
import { FRIDAY, SATURDAY, SUNDAY } from "@/lib/dates";
import type { RestDay } from "@/lib/dates";
import { calculateSeries } from "@/lib/engine/series";
import {
  AUGUST_2025,
  plainAugustFacts,
  plainWorker,
} from "@/lib/engine/august-2025.fixture";
import { snapshotTerms } from "@/lib/engine/types";
import { monthSheetInputOf } from "@/lib/export/monthExport";
import { fillMonthSheet } from "@/lib/export/monthSheet";
import { he } from "@/lib/i18n/he";
import { MONTH_TEMPLATE, readTemplate } from "@/lib/export/template";

/**
 * The thirteen labels that name the weekly rest day, filled from the month's
 * own stored day — stage 2's step 2, and stage 21.2 for the last four.
 *
 * **The rest day is a term of the employment and not a constant** (specs.md
 * item 5), and Part 3 requires every label that names it to become a
 * placeholder, "so a worker whose rest day is Friday receives a sheet that says
 * Friday throughout and counts their Fridays, and Hanna's sheet is unchanged word
 * for word".
 *
 * **Both expectations below come from outside the code under test.** The
 * Saturday column is `data/templates/template_month_standard.xlsx` -> `sheet1`
 * read cell by cell *before* the labels were made placeholders — nine of them
 * on 2026-09-10 and `C5`, `F1`, `F3` and `B23` on 2026-11-09 — so this half is
 * the regression test for the second promise, and it fails the moment a token
 * is filled with a word the family's own template did not use. The Friday
 * column is that same wording with the Hebrew names of the days substituted by
 * hand: their rest day is Friday and their rest-eve is therefore Thursday, the
 * working day immediately before it (item 14).
 *
 * The whole path is driven, from the replay through `monthSheetInputOf` to the
 * filled bytes, because the defect this guards against is a wiring one: the
 * words read off the profile rather than off the month would relabel every
 * earlier sheet the day a family moved the rest day (Part 3).
 */

/** Cell -> [the label for a Saturday-resting worker, and for a Friday-resting
 * one]. Thirteen cells, which is the count Part 3 names. */
const LABELS: Record<string, [string, string]> = {
  /** The column that counts them: `F` heads the rest-**eves** worked and `G`
   * the rest days, so these two labels take different days. */
  F1: ["ימי שישי שעבדה בחודש זה", "ימי חמישי שעבדה בחודש זה"],
  /** The label over the dates in `G3`, and the one term here that carries its
   * own gender rather than being a noun inside a sentence. */
  F3: ["תאריך שבת חופשית", "תאריך שישי חופשי"],
  /** Column C's own header, where the rest day is one item in a list of what
   * the column may hold. */
  C5: ["כמות יחידות/ימים/ שבתות/חגים", "כמות יחידות/ימים/ ימי שישי/חגים"],
  /** The `א` subtotal, which prices the rest-eve supplement — the same day
   * `B7` and the `א` half of `A26` name. */
  B23: [
    'א. סה"כ  משכורת בסיסית + תוספת ימי שישי +דמי מחלה',
    'א. סה"כ  משכורת בסיסית + תוספת ימי חמישי +דמי מחלה',
  ],
  E1: [
    "ימי עבודה בחודש זה (לא כולל שבתות )",
    "ימי עבודה בחודש זה (לא כולל ימי שישי )",
  ],
  G1: ["שבתות שעבדה בחודש זה", "ימי שישי שעבדה בחודש זה"],
  F5: [
    'תשלום בגין עבודה ביום חג או שבת בש"ח',
    'תשלום בגין עבודה ביום חג או יום שישי בש"ח',
  ],
  B7: [
    "תוספת שבועית בגין ימי שישי - בהתאם לכמות ימי השישי שעבדה באותו חודש",
    "תוספת שבועית בגין ימי חמישי - בהתאם לכמות ימי החמישי שעבדה באותו חודש",
  ],
  B9: [
    "עבודה בשבת (בהתאם לכמות השבתות שעבדה באותו חודש)",
    "עבודה ביום שישי (בהתאם לכמות ימי השישי שעבדה באותו חודש)",
  ],
  B24: [
    'ב. סה"כ  תשלום  עבור  שבתות וחגים',
    'ב. סה"כ  תשלום  עבור  ימי שישי וחגים',
  ],
  A26: [
    'ד=א+ב+ג - סה"כ  משכורת בסיסית + תוספת ימי שישי + דמי מחלה+ תשלום עבור שבתות וחגים + ימי חופשה שנוצלו + דמי הבראה +שעות עבודה נוספות בגין אישפוז',
    'ד=א+ב+ג - סה"כ  משכורת בסיסית + תוספת ימי חמישי + דמי מחלה+ תשלום עבור ימי שישי וחגים + ימי חופשה שנוצלו + דמי הבראה +שעות עבודה נוספות בגין אישפוז',
  ],
  B33: ["ימי עבודה - תקן (ללא שבתות)", "ימי עבודה - תקן (ללא ימי שישי)"],
  B34: ["ימי עבודה בפועל (ללא שבתות)", "ימי עבודה בפועל (ללא ימי שישי)"],
};

let template: ArrayBuffer;

beforeAll(async () => {
  template = await readTemplate(MONTH_TEMPLATE);
});

async function sheetFor(restDay: RestDay): Promise<ExcelJS.Worksheet> {
  const worker = { ...plainWorker(), restDay };
  const facts = { ...plainAugustFacts(worker), terms: snapshotTerms(worker, AUGUST_2025) };
  const month = calculateSeries([facts], worker)[0];
  if (month === undefined) throw new Error("no month");

  const bytes = await fillMonthSheet(
    template,
    monthSheetInputOf({
      worker: { id: "w", name: "חנה", firstName: "חנה", gender: "female" },
      insurer: "סוכנות ביטוח לדוגמה",
      employment: { employedSince: worker.employedSince },
      gender: worker.gender,
      month,
      showNotes: false,
    }),
  );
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

describe("the nine labels that name the rest day (Part 3)", () => {
  it("leaves Hanna's sheet unchanged word for word", async () => {
    const sheet = await sheetFor(plainWorker().restDay);
    for (const [ref, [saturday]] of Object.entries(LABELS)) {
      expect(sheet.getCell(ref).text, ref).toBe(saturday);
    }
  });

  it("says Friday throughout for a worker who rests on Friday", async () => {
    const sheet = await sheetFor(FRIDAY);
    for (const [ref, [, friday]] of Object.entries(LABELS)) {
      expect(sheet.getCell(ref).text, ref).toBe(friday);
    }
  });

  it("names her rest-eve and not Friday in the supplement's own labels", async () => {
    // The one distinction a sheet that merely swapped "Saturday" for "Friday"
    // everywhere would get wrong: `B7` and the `א` half of `A26` price the
    // rest-eve, which for a Friday-resting worker is Thursday (item 14). This
    // is what makes the two words two placeholders rather than one.
    const sheet = await sheetFor(FRIDAY);
    for (const ref of ["B7", "F1", "B23", "A26"]) {
      expect(sheet.getCell(ref).text, ref).toContain("ימי חמישי");
    }
    expect(sheet.getCell("B7").text).not.toContain("ימי שישי");
    expect(sheet.getCell("B23").text).not.toContain("ימי שישי");
    expect(sheet.getCell("A26").text).toContain("תוספת ימי חמישי");
    // And `F1` heads the column that counts them, so the label and the figure
    // under it are the same day: `F2` is the rest-eves worked.
    expect(sheet.getCell("F1").text).not.toContain("ימי שישי");
  });

  it("names Saturdays as the rest-eve of a worker who rests on Sunday", async () => {
    // The case that tells the two tokens apart hardest, because the words cross
    // over: their rest day is Sunday and their rest-eve is therefore Saturday
    // (item 14), so `C5` must say ימי ראשון while `B23` and `F1` say שבתות.
    // One token for both days would read "ימי ראשון" in all three and price
    // the supplement on the day it is not paid for.
    const sheet = await sheetFor(SUNDAY);
    expect(sheet.getCell("C5").text).toBe("כמות יחידות/ימים/ ימי ראשון/חגים");
    expect(sheet.getCell("F1").text).toBe("שבתות שעבדה בחודש זה");
    expect(sheet.getCell("B23").text).toBe(
      'א. סה"כ  משכורת בסיסית + תוספת שבתות +דמי מחלה',
    );
    expect(sheet.getCell("F3").text).toBe("תאריך ראשון חופשי");
  });

  it("names the supplement's day as the row the screen draws does", async () => {
    // **The subtotal and the row it sums must say the same day** (`CLAUDE.md`
    // rule 12). `B23` and the `א` half of `A26` sum the supplement, whose own
    // row is labelled by `he.sheet.lines.restEveSupplement` — the label the
    // month screen and the payslip draw. Until the two became one, a
    // Friday-resting worker's sheet said `תוספת ימי שישי` in `B23` over a row
    // the screen called `תוספת ימי חמישי`, which is the same money named two
    // ways in one document.
    for (const restDay of [SATURDAY, FRIDAY, SUNDAY] as const) {
      const drawn = he.sheet.lines.restEveSupplement(restDay);
      const sheet = await sheetFor(restDay);
      expect(sheet.getCell("B23").text, `B23 on ${restDay}`).toContain(drawn);
      expect(sheet.getCell("A26").text, `A26 on ${restDay}`).toContain(drawn);
    }
  });

  it("agrees the free rest day's own adjective with the day", async () => {
    // `F3` is the one label here that is a term and not a noun in a sentence:
    // שבת is feminine and יום שישי masculine, so a fill that merely swapped the
    // day would write "שישי חופשית" and call a man a woman's day.
    expect((await sheetFor(plainWorker().restDay)).getCell("F3").text).toBe(
      "תאריך שבת חופשית",
    );
    expect((await sheetFor(FRIDAY)).getCell("F3").text).toBe("תאריך שישי חופשי");
  });

  it("still counts her Fridays in the cells those labels head", async () => {
    // Part 3 asks for a sheet that "says Friday throughout and counts them
    // Fridays" — a label alone proves half of it. August 2025 holds five
    // Fridays and four Thursdays, counted off a calendar and not off the
    // engine: 1, 8, 15, 22 and 29 August are Fridays; 7, 14, 21 and 28 are
    // Thursdays. `G2` is the rest days they worked and `F2` the rest-eves.
    const sheet = await sheetFor(FRIDAY);
    expect(sheet.getCell("G2").value).toBe(5);
    expect(sheet.getCell("F2").value).toBe(4);
  });
});
