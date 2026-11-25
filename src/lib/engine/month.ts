import { rateInForce } from "@/lib/datedRates";
import type { DatedRate } from "@/lib/datedRates";
import type { RestDay } from "@/lib/dates";
import { advanceKey } from "@/lib/engine/advances";
import { buildBalances } from "@/lib/engine/balances";
import { buildWarnings } from "@/lib/engine/warnings";
import { countMonth, type MonthCounts } from "@/lib/engine/counts";
import { taxForSetting } from "@/lib/engine/incomeTax";
import {
  holidayDaysWorked,
  restDayUnitsOf,
} from "@/lib/engine/leave";
import {
  type ClosingDraft,
  lineKeys,
  type LineDraft,
  toClosingLine,
  toLine,
} from "@/lib/engine/lines";
import { deriveRates } from "@/lib/engine/rates";
import { recuperationDaysInMonth } from "@/lib/engine/recuperation";
import { sickDeductionDays } from "@/lib/engine/sick";
import {
  nationalInsuranceEstimateOf,
  thirdPartyLines,
} from "@/lib/engine/thirdParty";
import { AS_SHIPPED, closeMonth, placementOf } from "@/lib/engine/types";
import type { UserLinePlacement } from "@/lib/engine/types";
import type {
  ClosedMonthFacts,
  MonthContext,
  MonthFacts,
  Employment,
} from "@/lib/engine/types";
import { InvalidMonthError, validateMonth } from "@/lib/engine/validate";
import { he } from "@/lib/i18n/he";
import type {
  ClosingBlock,
  ClosingLine,
  ColumnSubtotal,
  LineSource,
  MonthLine,
  MonthResult,
  SheetColumn,
} from "@/lib/types";

/**
 * One month, calculated. Pure: no clock, no I/O, no framework. One calculation
 * path serves both the on-screen preview and the export, so this is the shape
 * the .xlsx filler reads as well (specs.md Part 3).
 *
 * **The precision rule lives in `lines.ts`**, which is where a rate becomes an
 * amount and the only place the calculation rounds (specs.md item 3). The
 * totals below are therefore sums of already-rounded line amounts, which is
 * what makes the sheet add up by eye — a total rounded independently of its
 * lines can differ from them by an agora and look like a mistake.
 *
 * **There is no vacation line, and that is the point.** The base is computed
 * from the standard count and never shrinks, so a vacation line beside it would
 * pay the day a second time. Vacation reaches the sheet only as two figures in
 * the reporting block — days used, balance left — which are `BalanceLine`'s job
 * (specs.md item 7). A `vacationDays` key appearing here later is that double
 * payment coming back.
 */


/**
 * How a line the user added is addressed: `standing.<id>` for one set on the
 * profile and `extra.<id>` for one belonging to this month alone.
 *
 * **The two prefixes are stored values**, because `MonthFacts.overrides` is
 * keyed by them (specs.md item 17), and they are what keeps a standing line and
 * a one-off line from colliding on an override when they share an id. They are
 * written here once and only ever built through `userLineKey`: a reader asks
 * the row's `source` (`isUserLine`) and never parses the key.
 */
export const userLinePrefix = { standing: "standing", oneOff: "extra" } as const;

type UserLinePrefix = (typeof userLinePrefix)[keyof typeof userLinePrefix];

/** Whether a row is one the user added (item 20), asked of the row. */
export function isUserLine(row: { source: LineSource }): boolean {
  return row.source === "standingLine" || row.source === "oneOffLine";
}

/**
 * Which of the month's three levels are real, and the rows that make them so.
 *
 * **In Hebrew there are three figures and not two** (specs.md Part 5): `ברוטו`
 * is the month's total, `נטו` is what is left after anything **withheld from
 * it** — the income tax — and `סך הכל תשלום לעובד/ת` is what is actually
 * transferred, after the advances and after a line the user placed below the
 * total. Which half a row belongs to is a fact about the row and the engine's
 * answer, never a screen sorting rows by name.
 *
 * **A level is only real when something below it changes the figure.** With
 * nothing withheld the `נטו` *is* the `ברוטו`, and with nothing transferred the
 * total *is* the `נטו` — and two identical figures under two headings read as an
 * error the family then goes looking for. It holds on the month screen, the
 * payslip and `/reports` alike.
 *
 * **It lives here because three screens ask it and one of them is a list.** The
 * month screen, the payslip and the row per month on `/reports` each decide what
 * to draw from this, and three copies of the rule are three chances for one of
 * them to answer differently about the same month.
 */
export function monthLevels(result: MonthResult): {
  withholdingRows: ClosingLine[];
  transferRows: ClosingLine[];
  userAfter: ClosingLine[];
  withholds: boolean;
  transfers: boolean;
} {
  // A row of zero changes nothing, so it makes no level real: a month whose
  // income tax is the zero it defaults to has no `נטו` to show.
  const changes = (rows: ClosingLine[]) =>
    rows.some((row) => (row.amount ?? 0) !== 0);

  const own = result.closing.filter((row) => !isUserLine(row));
  const withholdingRows = own.filter((row) => row.block === "withholding");
  const transferRows = own.filter((row) => row.block === "transfer");
  const userAfter = result.closing.filter(isUserLine);

  return {
    withholdingRows,
    transferRows,
    userAfter,
    withholds: changes(withholdingRows),
    transfers: changes(transferRows) || changes(userAfter),
  };
}

/**
 * How a line the user added is addressed, built in one place.
 *
 * The key is a stored value — `MonthFacts.overrides` is keyed by it (item 17) —
 * so the code that *removes* a line has to build the same string the engine
 * built when it drew one, or the override outlives the line it belonged to.
 * Two call sites assembling it from the same two pieces is one call site too
 * many for a value that cannot be allowed to differ.
 */
export function userLineKey(prefix: UserLinePrefix, id: string): string {
  return `${prefix}.${id}`;
}

/**
 * The user's two sets of lines, with the column each takes **when it is placed
 * before the month's total** (specs.md item 20) — the block below the columns
 * has no columns, so `buildClosing` reads the first two and not the third.
 *
 * Written once because both halves of the month walk the same two sets and now
 * differ only in which placement they take: two loops deciding separately which
 * lines are standing and which are one-off is two places for a line to fall
 * through.
 */
function userLineGroups(facts: ClosedMonthFacts | MonthFacts) {
  return [
    [userLinePrefix.standing, facts.terms.standingLines, "E", "standingLine"],
    [userLinePrefix.oneOff, facts.userLines, "G", "oneOffLine"],
  ] as const;
}

/** The sentence beside a line the user added: how long it lasts, then where the
 * user put it. Both halves are whole sentences in `he.ts` (item 20). */
function userLineWhy(
  prefix: UserLinePrefix,
  placement: UserLinePlacement,
): string {
  const why = he.sheet.why.userLine;
  return `${prefix === "standing" ? why.standing : why.oneOff} ${why[placement]}`;
}

/**
 * What one day of recuperation is worth in this month, or `null` where nothing
 * can say (specs.md item 15).
 *
 * **The month's own figure first, and the table only where the month has
 * none.** A month that has been through the pre-export confirmation carries the
 * rate it was valued at, and re-exporting it years later must reproduce that
 * figure and not today's — which is exactly the argument `ConfirmedWage` makes
 * for the minimum wage, applied to the one other rate the application does not
 * derive.
 *
 * `null` is an answer and not a failure, for `rateInForce`'s own reason: a
 * month earlier than anything the table knows has no figure the application can
 * honestly offer, and the month says so with a warning rather than pricing the
 * days at nothing.
 */
function recuperationRateOf(
  facts: ClosedMonthFacts,
  rates: DatedRate[],
): number | null {
  if (facts.recuperationDayRateAgorot !== undefined) {
    return facts.recuperationDayRateAgorot;
  }
  return rateInForce(rates, "recuperationDayRate", facts.month)?.value ?? null;
}

function buildLines(
  facts: ClosedMonthFacts,
  counts: MonthCounts,
  employment: Employment,
  // Named apart from the derived `rates` below, which are a different thing
  // entirely: those are computed from the salary and these are the figures the
  // application cannot derive (specs.md items 3, 4).
  datedRates: DatedRate[],
): MonthLine[] {
  const rates = deriveRates(facts.confirmedWage.baseAgorot);
  // Every label and every explanation that names a day names *their* day
  // (specs.md item 5), and it is read off the month like every other term.
  const { restDay } = facts.terms;
  const drafts: LineDraft[] = [];

  // Column E — the monthly salary items. The rest-eve supplement sits here and
  // not in F: Part 4 groups it with the base, and Part 5 gives F as "the pay
  // for rest days and holidays".
  drafts.push({
    key: lineKeys.base,
    label: he.sheet.lines.base,
    // One month at the monthly rate. The standard count is what the salary is
    // *derived* from and is reported separately; using it as the units would
    // break `units * rate = amount` and read as 26 days at a monthly price.
    units: 1,
    rate: facts.confirmedWage.baseAgorot,
    column: "E",
    overridable: true,
    explanation: {
      text: he.sheet.why.base(counts.standardDays, restDay),
      link: "caregiverWage",
    },
  });

  // Priced from every rest-eve the month holds, because the supplement is not
  // conditional on attendance, on sickness, or on a setting (item 14).
  if (counts.restEves > 0 && facts.terms.restEveSupplementAgorot > 0) {
    drafts.push({
      key: lineKeys.restEveSupplement,
      label: he.sheet.lines.restEveSupplement(restDay),
      units: counts.restEves,
      rate: facts.terms.restEveSupplementAgorot,
      column: "E",
      overridable: true,
      explanation: {
        text: he.sheet.why.restEveSupplement(counts.restEves, restDay),
        link: "caregiverWage",
      },
    });
  }

  // The sickness deduction. It sits in column E and inside the same subtotal as
  // the base and the rest-eve supplement, and never among the one-off payments: a
  // deduction is not a payment (specs.md item 8). It is written here rather than
  // as a reduced base, because the base is computed from the standard count and
  // never shrinks — the deduction is what carries the statutory tiers onto a
  // sheet that has already paid the day in full.
  //
  // The days are negative and the rate is not. The rate is what a sick day is
  // worth — the same monthly salary over twenty-five the tiers themselves are
  // measured in (item 8) — and the sign belongs to the quantity, because what
  // this row records is days taken back off the month. A negative unit price in
  // column D is the reading Part 5 warns about in the other direction.
  const sickDays = sickDeductionDays(
    facts.spans,
    facts.month,
    facts.terms.restDay,
  );
  if (sickDays > 0) {
    drafts.push({
      key: lineKeys.sickDeduction,
      label: he.sheet.lines.sickDeduction,
      units: -sickDays,
      rate: rates.daily,
      column: "E",
      overridable: true,
      explanation: {
        text: he.sheet.why.sickDeduction(sickDays, restDay),
        link: "sickPay",
      },
    });
  }

  // Column F — the pay for rest days and holidays, both at the rest-day rate,
  // and each day paid once between the two lines. `leave.ts` owns that
  // division, and it makes it before this line is drawn: a holiday falling on
  // the weekly rest day is not a holiday at all (item 9), so it never reaches
  // the holiday line and there is nothing to take out of the rest days here.
  // That is why `restDayUnitsOf` is the count itself — `counts.restDaysWorked`
  // is already the days this line is meant to pay.
  const restDayUnits = restDayUnitsOf(counts.restDaysWorked);
  if (restDayUnits > 0) {
    drafts.push({
      key: lineKeys.restDays,
      label: he.sheet.lines.restDays(restDay),
      units: restDayUnits,
      rate: rates.restDay,
      column: "F",
      overridable: true,
      explanation: {
        text: he.sheet.why.restDays(restDayUnits, restDay),
        link: "restDayWork",
      },
    });
  }

  // A holiday they work is paid at the rest-day rate; one they do not work
  // earns nothing extra, because the monthly salary is paid on it in full
  // (item 9). Counted in days and not in spans, and a part day is paid in its
  // own proportion (item 10).
  const holidaysWorked = holidayDaysWorked(facts.spans, facts.terms.restDay);
  if (holidaysWorked > 0) {
    drafts.push({
      key: lineKeys.holidaysWorked,
      label: he.sheet.lines.holidaysWorked,
      units: holidaysWorked,
      rate: rates.restDay,
      column: "F",
      overridable: true,
      explanation: {
        text: he.sheet.why.holidaysWorked(holidaysWorked, restDay),
        link: "holidayWork",
      },
    });
  }

  // Column G — the one-off payments, of which recuperation is the one the
  // application works out for itself (specs.md item 15, Part 5's column
  // paragraph). It is zero in every month but the one the family named, and
  // `recuperation.ts` owns both the ladder and the clock it is read against;
  // this file prices what that module counted and restates neither.
  //
  // **The days are the statute's and the rate is not derived**, which is why
  // one comes from a function and the other from a stored figure. Overridable,
  // because item 15 offers the entitlement as a suggestion the user may change
  // before approving, and item 17's override is how a suggestion is changed.
  const recuperationDays = recuperationDaysInMonth(
    employment,
    facts.terms.recuperationMonth,
    facts.month,
  );
  const recuperationRate = recuperationRateOf(facts, datedRates);
  if (recuperationDays > 0 && recuperationRate !== null) {
    drafts.push({
      key: lineKeys.recuperation,
      label: he.sheet.lines.recuperation,
      units: recuperationDays,
      rate: recuperationRate,
      column: "G",
      overridable: true,
      explanation: {
        text: he.sheet.why.recuperation(recuperationDays),
        link: "recuperation",
      },
    });
  }

  // Hospital overtime, in column G beside recuperation (specs.md item 20).
  // An amount the family typed and not a figure worked out, so it is one unit
  // at that price and is not overridable: it is corrected where it was typed.
  if (facts.hospitalOvertime !== undefined) {
    drafts.push({
      key: lineKeys.hospitalOvertime,
      label: he.sheet.lines.hospitalOvertime,
      units: 1,
      rate: facts.hospitalOvertime.agorot,
      column: "G",
      explanation: {
        text: he.sheet.why.hospitalOvertime(facts.hospitalOvertime.note),
        link: "hospitalOvertime",
      },
    });
  }

  // The lines the user added (specs.md item 20). **What decides whether a line
  // is here is where the user put it and not which way it moves**: a line placed
  // before the month's total is part of what the month came to and enters the
  // national-insurance estimate with it, and one placed after only changes what
  // is transferred — `buildClosing` emits those. The direction decides the sign
  // alone, so a deduction placed before the total is a negative line in a column
  // rather than a row below them.
  //
  // Which column follows from how long the line lasts: a standing line sits in
  // column E, because that is where what they earn every month lives, and a
  // one-off in G, which is what that column is for.
  const userDrafts: LineDraft[] = [];
  for (const [prefix, lines, column, source] of userLineGroups(facts)) {
    for (const line of lines) {
      if (placementOf(line) !== "beforeGross") continue;
      userDrafts.push({
        key: userLineKey(prefix, line.id),
        label: line.label,
        source,
        // **The units carry the sign and the rate does not**, exactly as the
        // sickness deduction above does it. The rate is column D of the sheet,
        // which is a unit price: a negative price is the reading Part 5 warns
        // about, and one withheld unit at a positive price is what this row
        // actually records. It is also what `toLine` signs an override from.
        units: line.direction === "addition" ? 1 : -1,
        rate: Math.abs(line.agorot),
        column,
        // A **standing** line reached this month from the profile, so an
        // override is the only way to say that one month paid something else;
        // a one-off line was typed into this month and is edited instead
        // (specs.md item 17).
        overridable: source === "standingLine",
        explanation: { text: userLineWhy(prefix, "beforeGross") },
      });
    }
  }

  // Column H — money paid to third parties, and excluded from the total:
  // reading H as salary would overpay the worker (item 16, Part 5).
  // `thirdParty.ts` owns those lines and the national-insurance estimate
  // beside them, and this file restates neither.
  //
  // **An override on one of these is a magnitude and `toLine` signs it from the
  // draft's own `units`**, which is where a draft carries its sign, so a line
  // moved across the month's total never inverts an amount the user typed
  // (item 17). Signing inside `toLine` says it once, for the sickness deduction
  // as well as for these.
  return [
    ...drafts.map((draft) => toLine(draft, facts.overrides)),
    ...userDrafts.map((draft) => toLine(draft, facts.overrides)),
    ...thirdPartyLines(facts.thirdPartyPayments, facts.overrides),
  ];
}

/**
 * The block below the columns. It grows with the month's advances rather than
 * being chosen from a fixed set of shapes (Part 5), and it carries the
 * income-tax line, which the engine works out from the month's gross (item 17).
 *
 * The income-tax row belongs here and not in column E because the gross is what
 * they earned: tax is withheld from it on the way to what is actually
 * transferred, exactly as the advance instalment is.
 */
function buildClosing(
  facts: MonthFacts,
  calculatedTax: number | null,
): ClosingLine[] {
  const drafts: ClosingDraft[] = [];

  // **Three sources, in the order a month settles them.** An override is the
  // user's own correction and wins outright (item 17). Below it sits the figure
  // confirmed before the export and stored with the month, which is what lets a
  // past month reproduce rather than recalculate. Below *that* is what the
  // engine works out now, and `null` there is a year the application holds no
  // bracket table for — the line stays at zero rather than withholding a number
  // nobody can cite, and `taxBracketsMissingWarning` says so beside the figures
  // rather than leaving the zero to be read as an answer (spec 733).
  // The override is applied by `toClosingLine`, so the draft carries the
  // other two.
  drafts.push({
    key: lineKeys.incomeTax,
    label: he.sheet.lines.incomeTax,
    source: "engine",
    agorot: facts.incomeTaxAgorot ?? calculatedTax ?? 0,
    // Withheld, so it subtracts. Held as a positive figure on the facts and
    // signed here, so a caller cannot enter a tax that pays the worker.
    //
    // The badge (`manual`) means what it means everywhere else now that the
    // tax is calculated: an amount the user put over a figure the application
    // worked out (item 17). A *confirmed* tax is not one of those — confirming
    // the engine's own figure, or correcting it in the pre-export
    // conversation, is how the month is settled rather than an override of it,
    // exactly as the confirmed minimum wage is not a manual line.
    sign: -1,
    // The one row taken out of the ברוטו rather than out of the transfer, and
    // so the only thing standing between the two figures (specs.md Part 5).
    block: "withholding",
    // **False, and not because the figure cannot be corrected.** It is
    // corrected — the tax is a computed amount like any other and item 17 says
    // every one of them can be overridden. What this flag settles is which rows
    // the *generic* override control offers, and the tax already has a control
    // of its own on the payments screen: the card that carries the credit-point
    // rule in words beside it, which is the thing the user has to read before
    // they change the figure. Listing it in both places would put two controls
    // on one screen writing one amount, which is the collision item 17's
    // control was built to avoid. `setIncomeTax` stores the same override the
    // generic control would, so the badge and the stored shape are identical.
    overridable: false,
    explanation: { text: he.sheet.why.incomeTax, link: "incomeTax" },
  });

  // The user's own lines placed *after* the month's total, standing first and
  // then this month's, before the advances. **Placement is what puts a line
  // here, not direction** (item 20): an addition placed after the total is a
  // payment that is not part of the month's cost, and it adds to what is
  // transferred without reaching the national-insurance estimate. The sign
  // still comes from `direction` rather than from a figure the user could type
  // negative.
  for (const [prefix, lines, , source] of userLineGroups(facts)) {
    for (const line of lines) {
      if (placementOf(line) !== "afterGross") continue;
      drafts.push({
        key: userLineKey(prefix, line.id),
        label: line.label,
        source,
        agorot: line.agorot,
        sign: line.direction === "addition" ? 1 : -1,
        // **The one overridable row of this block** (item 17). A *standing*
        // line reached this month from the profile, so a month that paid
        // something else has no entry here to correct and says so with an
        // override; a one-off line was typed into this month and is edited
        // where it was typed. It is the same division `lines.ts` draws for a
        // line placed before the total, read from the same source.
        overridable: source === "standingLine",
        // Item 20 says such a line "changes only what is transferred at the
        // end" and reaches neither the month's cost nor item 19's estimate,
        // which is the same sentence as an advance — so it sits with them,
        // below the נטו and not beside the tax.
        block: "transfer",
        explanation: { text: userLineWhy(prefix, "afterGross") },
      });
    }
  }

  for (const advance of facts.advances) {
    const granted = advance.kind === "granted";
    drafts.push({
      key: advanceKey(advance.number, advance.kind),
      label: granted
        ? he.sheet.lines.advanceGranted
        : he.sheet.lines.advanceRepaid,
      source: granted ? "advanceGranted" : "advanceRepaid",
      agorot: advance.agorot,
      sign: granted ? 1 : -1,
      block: "transfer",
      // An amount the month itself recorded, so it is corrected on the advance
      // it belongs to rather than replaced (item 17).
      overridable: false,
      explanation: {
        text: granted
          ? he.sheet.why.advanceGranted(advance.number)
          : he.sheet.why.advanceRepaid(advance.number),
      },
    });
  }

  return drafts.map((draft) => toClosingLine(draft, facts.overrides));
}

/** Columns E, F and G alone — H is deliberately excluded (item 16, Part 5). */
const COLUMNS_THAT_REACH_THE_WORKER: SheetColumn[] = ["E", "F", "G"];

const ALL_COLUMNS: SheetColumn[] = ["E", "F", "G", "H"];

/**
 * One subtotal per column the month has lines in, so a column with nothing in
 * it prints nothing rather than a zero. Two of the sheet's four total lines are
 * here; `gross` and `net` are the other two (criterion 1).
 */
function buildSubtotals(
  lines: MonthLine[],
  restDay: RestDay,
): ColumnSubtotal[] {
  const labels = he.sheet.subtotals(restDay);
  const why = he.sheet.why.subtotal(restDay);
  return ALL_COLUMNS.filter((column) =>
    lines.some((line) => line.column === column),
  ).map((column) => ({
    column,
    label: labels[column],
    amount: lines
      .filter((line) => line.column === column)
      .reduce((total, line) => total + (line.amount ?? 0), 0),
    explanation: { text: why[column] },
  }));
}

export function calculateMonth(
  facts: MonthFacts,
  employment: Employment,
  context: MonthContext = AS_SHIPPED,
): MonthResult {
  const refusals = validateMonth(facts, employment, context);
  if (refusals.length > 0) throw new InvalidMonthError(refusals, facts.month);

  // An open spell is resolved once, here, and every rule below works on a span
  // that has an end (specs.md item 8). Left out, `today` clips at the month's
  // own last day, which is what a finished month wants: the figure is settled
  // when the month ends and never moves because of when it is looked at.
  const month = closeMonth(facts, context.today);

  const { rates } = context;
  const counts = countMonth(month);
  const lines = buildLines(month, counts, employment, rates);

  // **The gross is settled before the closing block is built**, because the tax
  // is withheld from it; the order is part of the calculation.
  const gross = lines
    .filter((line) => COLUMNS_THAT_REACH_THE_WORKER.includes(line.column))
    .reduce((total, line) => total + (line.amount ?? 0), 0);

  // **The setting is the month's own** (Part 3): it was snapshotted onto
  // `terms` when the month was confirmed, so a family that stops withholding in
  // June leaves January through May exactly as they were filed.
  const closing = buildClosing(
    month,
    taxForSetting(
      facts.terms.incomeTax,
      gross,
      facts.month,
      employment.gender,
      rates,
      context.taxBrackets,
    ),
  );

  // Two sums over one list rather than two lists, so a row cannot be counted
  // in the transfer and forgotten in the נטו or the other way round: every
  // row carries its own half and `net` is still the sum of all of them.
  const sumOfBlock = (block: ClosingBlock) =>
    closing
      .filter((row) => row.block === block)
      .reduce((total, row) => total + (row.amount ?? 0), 0);

  const afterWithholding = gross + sumOfBlock("withholding");
  const net = afterWithholding + sumOfBlock("transfer");

  // **Item 19's base.** The wage the contribution is taken on, which is the
  // gross — or, where the household has said the estimate follows what the
  // month actually paid, that wage with this month's advance movements on it. A
  // grant handed over raises it and an instalment repaid lowers it, and the
  // rows already carry their own sign, so a month with both nets them.
  //
  // **The two advance sources are read by name rather than by summing the
  // transfer block**, which would be the shorter line and the wrong one: that
  // block also holds a line the user placed after the month's total, and item
  // 20 says such a line reaches neither the month's cost nor this estimate. The
  // income tax is out for its own reason — it is withheld *from* this wage and
  // does not reduce it (item 19) — and it sits in the other block anyway.
  const nationalInsuranceBase = context.nationalInsuranceOnWhatWasPaid
    ? gross +
      closing
        .filter(
          (row) =>
            row.source === "advanceGranted" || row.source === "advanceRepaid",
        )
        .reduce((total, row) => total + (row.amount ?? 0), 0)
    : gross;

  return {
    month: facts.month,
    standardDays: counts.standardDays,
    actualDays: counts.actualDays,
    lines,
    subtotals: buildSubtotals(lines, facts.terms.restDay),
    closing,
    gross,
    afterWithholding,
    net,
    balances: buildBalances(month, employment, context.openingBalances),
    warnings: buildWarnings(month, employment, rates, context),
    // An estimate to be confirmed, never a fact (item 19), and never the money
    // that actually left the account — that appears once, in the month it was
    // paid, as a column H line of its own. `thirdParty.ts` holds both.
    nationalInsuranceEstimate: nationalInsuranceEstimateOf(
      nationalInsuranceBase,
      rates,
      facts.month,
    ),
    // Said rather than inferred: the figure above is 3.6% of one of two wages,
    // and item 19 requires whatever shows it to say which.
    nationalInsuranceBase: context.nationalInsuranceOnWhatWasPaid
      ? "paid"
      : "wage",
  };
}
