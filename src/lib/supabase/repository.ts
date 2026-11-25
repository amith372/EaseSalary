import type { SupabaseClient } from "@supabase/supabase-js";
import { eachMonth, isoOf, monthOf, type RestDay } from "@/lib/dates";
import { SEEDED_RATES, withFetchedRate } from "@/lib/datedRates";
import type { DatedRate, RateKey } from "@/lib/datedRates";
import type { SealedNumber } from "@/lib/encryption";
import type { Deferral, WarningKind } from "@/lib/engine/alerts";
import { UnknownWorkerError } from "@/lib/engine/repository";
import type {
  MonthRecord,
  SalaryRepository,
  WorkerProfile,
} from "@/lib/engine/repository";
import type {
  Advance,
  Gender,
  IncomeTaxMode,
  IncomeTaxSetting,
  LineOverride,
  MonthFacts,
  MonthSpan,
  OpeningAdvance,
  ThirdPartyPayment,
  UserLine,
} from "@/lib/engine/types";
import type { SalaryChange } from "@/lib/engine/salary";
import {
  SEEDED_HOLIDAY_LISTS,
  withFetchedList,
  type Holiday,
  type HolidayList,
  type HolidaySource,
  type Religion,
} from "@/lib/holidayLists";
import type { CachedPage, PageSection } from "@/lib/scrape/pageSections";
import { overlapsMonth } from "@/lib/spans";
import { SEEDED_TAX_BRACKETS, withFetchedBrackets } from "@/lib/taxBrackets";
import type { TaxBracket, TaxYearBrackets } from "@/lib/taxBrackets";
import type { IsoDate, SpanKind, YearMonth } from "@/lib/types";

/**
 * The store the application actually keeps a household's facts in.
 *
 * **It is a substitution and not a rewrite**, which is what
 * `src/lib/engine/repository.ts` was shaped for: every caller in the
 * application already awaits a `SalaryRepository`, so the only line that
 * changes when this lands is the one in `src/lib/store.ts` that decides
 * which implementation a request gets. Nothing here is imported by the engine,
 * and the engine still names no vendor.
 *
 * **Row-level security is the isolation and this file adds none of its own.**
 * Every statement below goes through the signed-in person's own client, so the
 * policies of migrations 1 and 5 decide which rows it can see — a repository
 * that filtered by household in its own `where` clause would be a second
 * statement of the same rule, and the second copy is the one that comes to
 * disagree. The household id is passed in because a row being *written* has to
 * name one, never to decide what may be read.
 *
 * **It stores facts and never results** (`specs.md` Part 3), which the schema
 * already holds to: there is no column for a balance, and balances are replayed
 * from the opening position on every read.
 */

/**
 * The rates and the holiday lists a household holds, over what the application
 * ships knowing.
 *
 * **A fresh household has no rows and must still value a month.** The interface
 * promises `listRates` is seeded and never empty, and writing the seed into
 * every household at creation would put a copy of `SEEDED_RATES` in the
 * database — where a corrected seed would then reach no household that already
 * existed. Merging on the way out instead means the shipped figures are always
 * the current ones, and a fetched row replaces the shipped row for the same key
 * and date exactly as `withFetchedRate` already says it does.
 */
function ratesOver(stored: DatedRate[]): DatedRate[] {
  return stored.reduce(withFetchedRate, SEEDED_RATES);
}

function listsOver(stored: HolidayList[]): HolidayList[] {
  return stored.reduce(withFetchedList, SEEDED_HOLIDAY_LISTS);
}

function bracketsOver(stored: TaxYearBrackets[]): TaxYearBrackets[] {
  return stored.reduce(withFetchedBrackets, SEEDED_TAX_BRACKETS);
}

/** Just the two dates of a span, which is all that says which months it
 * reaches. */
interface SpanRange {
  from: IsoDate;
  to: IsoDate | null;
}

/**
 * The months a span falls in — one for a day, more for a spell that crosses a
 * boundary. An open spell has no end and reaches only the month it began in
 * here: the months after it hold no fact of their own until it is closed, and
 * the replay is what carries it forward (Part 3).
 */
function monthsOfSpan(span: SpanRange): YearMonth[] {
  return eachMonth(monthOf(span.from), monthOf(span.to ?? span.from));
}

interface WorkerRow {
  id: string;
  household_id: string;
  name: string;
  first_name: string;
  gender: Gender;
  employed_since: IsoDate;
  first_month: IsoDate;
  base_monthly_salary_agorot: number;
  rest_eve_supplement_agorot: number;
  rest_day: RestDay;
  recuperation_month: number;
  country: string;
  insurer: string;
  opening_vacation_days: number | string;
  opening_sick_days: number | string;
  opening_vacation_used_this_year: number | string;
  opening_holiday_used_this_year: number | string;
  opening_recuperation_paid_in: IsoDate | null;
  opening_advances: OpeningAdvance[];
  standing_lines: UserLine[];
  salary_changes: SalaryChange[];
  holiday_source_kind: "country" | "religion" | null;
  holiday_source_religion: Religion | null;
  income_tax_mode: IncomeTaxMode;
  income_tax_percentage: number | string | null;
  work_visa_expiry: IsoDate | null;
  passport_expiry: IsoDate | null;
}

interface SpanRow {
  id: string;
  kind: SpanKind;
  from: IsoDate;
  to: IsoDate | null;
  note: string | null;
  fraction: number | string | null;
  worked: boolean | null;
}

interface MonthRow {
  year: number;
  month: number;
  confirmed_base_agorot: number;
  confirmed_minimum_agorot: number;
  confirmed_effective_from: IsoDate;
  terms_rest_day: RestDay;
  terms_rest_eve_supplement_agorot: number;
  terms_recuperation_month: number;
  terms_standing_lines: UserLine[];
  terms_income_tax_mode: IncomeTaxMode;
  terms_income_tax_percentage: number | string | null;
  advances: Advance[];
  third_party_payments: ThirdPartyPayment[];
  user_lines: UserLine[];
  overrides: Record<string, LineOverride>;
  /** Null until the month is confirmed (specs.md item 17). */
  income_tax_agorot: number | null;
  recuperation_day_rate_agorot: number | null;
  hospital_overtime_agorot: number | null;
  hospital_overtime_note: string | null;
  note: string | null;
  confirmed_at: string | null;
  exported_at: string | null;
  /** Maintained by the trigger and never sent — it is what tells a corrected
   * month from a confirmed one (Part 5). */
  updated_at: string;
}

interface HolidayListRow {
  source_kind: "country" | "religion";
  source_key: string;
  year: number;
  source_url: string;
  name_he: string;
  holidays: Holiday[];
}

interface TaxBracketsRow {
  tax_year: number;
  brackets: TaxBracket[];
  source: string;
}

interface CachedPageRow {
  url: string;
  title: string;
  sections: PageSection[];
}

interface RateRow {
  key: RateKey;
  value: number | string;
  effective_from: IsoDate;
  source: string;
}

/**
 * A `numeric` arrives as a string from PostgREST, because a JSON number cannot
 * hold every `numeric` exactly and the wire format refuses to be the place that
 * loses the difference. Every `numeric` column in this schema holds a quantity
 * the application works in as a number — days accrued, a fraction of a day, a
 * tax rate, a rate in the dated table — so it is converted once, here, and
 * nowhere else.
 */
function numberOf(value: number | string): number {
  return typeof value === "string" ? Number(value) : value;
}

function holidaySourceOf(row: WorkerRow): HolidaySource | undefined {
  if (row.holiday_source_kind === null) return undefined;
  if (row.holiday_source_kind === "religion") {
    return {
      kind: "religion",
      religion: row.holiday_source_religion as Religion,
    };
  }
  return { kind: "country", code: row.country };
}

function incomeTaxOf(
  mode: IncomeTaxMode,
  percentage: number | string | null,
): IncomeTaxSetting {
  return percentage === null
    ? { mode }
    : { mode, percentage: numberOf(percentage) };
}

function profileOf(row: WorkerRow, permitExpiry: IsoDate | null): WorkerProfile {
  return {
    id: row.id,
    name: row.name,
    firstName: row.first_name,
    gender: row.gender,
    employedSince: row.employed_since,
    firstMonth: monthOf(row.first_month),
    baseMonthlySalaryAgorot: row.base_monthly_salary_agorot,
    restEveSupplementAgorot: row.rest_eve_supplement_agorot,
    restDay: row.rest_day,
    recuperationMonth: row.recuperation_month,
    country: row.country,
    insurer: row.insurer,
    incomeTax: incomeTaxOf(row.income_tax_mode, row.income_tax_percentage),
    standingLines: row.standing_lines,
    salaryChanges: row.salary_changes,
    holidaySource: holidaySourceOf(row),
    openingPosition: {
      vacationDays: numberOf(row.opening_vacation_days),
      sickDays: numberOf(row.opening_sick_days),
      vacationUsedThisYear: numberOf(row.opening_vacation_used_this_year),
      holidayUsedThisYear: numberOf(row.opening_holiday_used_this_year),
      recuperationPaidIn:
        row.opening_recuperation_paid_in === null
          ? null
          : monthOf(row.opening_recuperation_paid_in),
      advances: row.opening_advances,
    },
    documents: {
      // **The permit is the employer's and the other two are the worker's**
      // (`specs.md` item 28): a household with two workers holds one permit
      // position and two visas, which is why this one is read off the household
      // row and written back to it.
      employmentPermitExpiry: permitExpiry,
      workVisaExpiry: row.work_visa_expiry,
      passportExpiry: row.passport_expiry,
    },
  };
}

function workerRowOf(profile: WorkerProfile, householdId: string) {
  const source = profile.holidaySource;
  return {
    id: profile.id,
    household_id: householdId,
    name: profile.name,
    first_name: profile.firstName,
    gender: profile.gender,
    employed_since: profile.employedSince,
    first_month: isoOf(profile.firstMonth, 1),
    base_monthly_salary_agorot: profile.baseMonthlySalaryAgorot,
    rest_eve_supplement_agorot: profile.restEveSupplementAgorot,
    rest_day: profile.restDay,
    recuperation_month: profile.recuperationMonth,
    country: profile.country,
    insurer: profile.insurer,
    opening_vacation_days: profile.openingPosition.vacationDays,
    opening_sick_days: profile.openingPosition.sickDays,
    opening_vacation_used_this_year:
      profile.openingPosition.vacationUsedThisYear,
    opening_holiday_used_this_year: profile.openingPosition.holidayUsedThisYear,
    opening_recuperation_paid_in:
      profile.openingPosition.recuperationPaidIn === null
        ? null
        : isoOf(profile.openingPosition.recuperationPaidIn, 1),
    opening_advances: profile.openingPosition.advances,
    standing_lines: profile.standingLines,
    salary_changes: profile.salaryChanges ?? [],
    // **Their own country's list is stored as null and never as a copy of
    // `country`**, which is the interface's own rule: storing the exception is
    // what keeps one worker from having two fields that can disagree about
    // where their holidays come from.
    holiday_source_kind:
      source === undefined || source.kind === "country" ? null : "religion",
    holiday_source_religion:
      source !== undefined && source.kind === "religion"
        ? source.religion
        : null,
    income_tax_mode: profile.incomeTax.mode,
    income_tax_percentage: profile.incomeTax.percentage ?? null,
    work_visa_expiry: profile.documents.workVisaExpiry,
    passport_expiry: profile.documents.passportExpiry,
  };
}

/** @internal Exported for the round-trip test. */
export function spanOf(row: SpanRow): MonthSpan {
  const span = {
    id: row.id,
    kind: row.kind,
    from: row.from,
    to: row.to,
    ...(row.note === null ? {} : { note: row.note }),
    ...(row.fraction === null ? {} : { fraction: numberOf(row.fraction) }),
    // A holiday carries `worked` even when it is null: null is *nobody has
    // said yet*, which stops the export (item 18), and a missing key would
    // read as neither answered nor unanswered.
    ...(row.kind === "holiday" ? { worked: row.worked } : {}),
  };
  // The spans table's check constraints are what make this cast a true
  // statement rather than a hope: only sickness may be open, and only a
  // holiday carries `worked`.
  return span as MonthSpan;
}

/** @internal Exported for the round-trip test. */
export function spanRowOf(workerId: string, span: MonthSpan) {
  return {
    worker_id: workerId,
    id: span.id,
    kind: span.kind,
    from: span.from,
    to: span.to ?? null,
    note: span.note ?? null,
    fraction: span.fraction ?? null,
    worked: "worked" in span ? span.worked : null,
  };
}

function recordOfRow(row: MonthRow): Omit<MonthFacts, "spans"> {
  return {
    month: { year: row.year, month: row.month },
    confirmedWage: {
      baseAgorot: row.confirmed_base_agorot,
      minimumAgorot: row.confirmed_minimum_agorot,
      effectiveFrom: row.confirmed_effective_from,
    },
    terms: {
      restDay: row.terms_rest_day,
      restEveSupplementAgorot: row.terms_rest_eve_supplement_agorot,
      recuperationMonth: row.terms_recuperation_month,
      incomeTax: incomeTaxOf(
        row.terms_income_tax_mode,
        row.terms_income_tax_percentage,
      ),
      standingLines: row.terms_standing_lines,
    },
    advances: row.advances,
    thirdPartyPayments: row.third_party_payments,
    userLines: row.user_lines,
    overrides: row.overrides,
    ...(row.income_tax_agorot === null
      ? {}
      : { incomeTaxAgorot: row.income_tax_agorot }),
    // Null is "not confirmed for this month" and never "worth nothing", so it
    // comes back absent and the engine falls back to the dated-rates table —
    // the same figure from the same source (`specs.md` item 15).
    ...(row.recuperation_day_rate_agorot === null
      ? {}
      : { recuperationDayRateAgorot: row.recuperation_day_rate_agorot }),
    ...(row.hospital_overtime_agorot === null
      ? {}
      : {
          hospitalOvertime: {
            agorot: row.hospital_overtime_agorot,
            ...(row.hospital_overtime_note === null
              ? {}
              : { note: row.hospital_overtime_note }),
          },
        }),
    ...(row.note === null ? {} : { note: row.note }),
    ...(row.confirmed_at === null ? {} : { confirmedAt: row.confirmed_at }),
    ...(row.exported_at === null ? {} : { exportedAt: row.exported_at }),
    // Never written back — the trigger maintains it, and `MonthRecord` has no
    // such field for a caller to carry the old instant in on.
    updatedAt: row.updated_at,
  };
}

function monthRowOf(workerId: string, record: MonthRecord) {
  return {
    worker_id: workerId,
    year: record.month.year,
    month: record.month.month,
    confirmed_base_agorot: record.confirmedWage.baseAgorot,
    confirmed_minimum_agorot: record.confirmedWage.minimumAgorot,
    confirmed_effective_from: record.confirmedWage.effectiveFrom,
    terms_rest_day: record.terms.restDay,
    terms_rest_eve_supplement_agorot: record.terms.restEveSupplementAgorot,
    terms_recuperation_month: record.terms.recuperationMonth,
    terms_standing_lines: record.terms.standingLines,
    terms_income_tax_mode: record.terms.incomeTax.mode,
    terms_income_tax_percentage: record.terms.incomeTax.percentage ?? null,
    advances: record.advances,
    third_party_payments: record.thirdPartyPayments,
    user_lines: record.userLines,
    overrides: record.overrides,
    income_tax_agorot: record.incomeTaxAgorot ?? null,
    recuperation_day_rate_agorot: record.recuperationDayRateAgorot ?? null,
    hospital_overtime_agorot: record.hospitalOvertime?.agorot ?? null,
    hospital_overtime_note: record.hospitalOvertime?.note ?? null,
    note: record.note ?? null,
    confirmed_at: record.confirmedAt ?? null,
    exported_at: record.exportedAt ?? null,
  };
}

function listOf(row: HolidayListRow): HolidayList {
  return {
    source:
      row.source_kind === "country"
        ? { kind: "country", code: row.source_key }
        : { kind: "religion", religion: row.source_key as Religion },
    year: row.year,
    sourceUrl: row.source_url,
    nameHe: row.name_he,
    holidays: row.holidays,
  };
}

function taxBracketsOf(row: TaxBracketsRow): TaxYearBrackets {
  return {
    year: row.tax_year,
    // `rate` is `numeric` inside the jsonb, and jsonb — unlike a `numeric`
    // column — comes back as a JSON number already, so `numberOf` has nothing
    // to do here. The bound is agorot and integral by the same route.
    brackets: row.brackets,
    source: row.source,
  };
}

function cachedPageOf(row: CachedPageRow): CachedPage {
  // The sections are jsonb, which PostgREST returns as parsed JSON, so the
  // stored array is already the shape `segmentArticle` produced.
  return { url: row.url, title: row.title, sections: row.sections };
}

function rateOf(row: RateRow): DatedRate {
  return {
    key: row.key,
    value: numberOf(row.value),
    effectiveFrom: row.effective_from,
    // **The one place a stored source is taken on trust**, as `row.key` is:
    // what the application writes is a `RateSource`, but a row written before
    // those names existed holds the sentence they replaced. `drawnRateSource`
    // is what judges it, and answers nothing for a value it does not know.
    source: row.source as DatedRate["source"],
  };
}

/** Postgres's hex-literal prefix, written with `String.raw` so the one
 * backslash in it cannot be read as an escape by anybody editing this line. */
const BYTEA = String.raw`\x`;

/**
 * A `bytea` on its way to PostgREST, which carries one as Postgres's own hex
 * literal -- a backslash, an x, and then two characters a byte. There is no
 * binary JSON, so this is the format and not a choice.
 */
function hexOf(sealed: SealedNumber | null | undefined): string | null {
  return sealed === null || sealed === undefined
    ? null
    : `${BYTEA}${Buffer.from(sealed).toString("hex")}`;
}

/**
 * The same on the way back. A column that is null is a number the family has
 * not entered, which is the ordinary state of every worker whose papers nobody
 * has typed in.
 */
function bytesOf(value: string | null | undefined): SealedNumber | null {
  if (value === null || value === undefined) return null;
  const hex = value.startsWith(BYTEA) ? value.slice(BYTEA.length) : value;
  return Buffer.from(hex, "hex");
}

/**
 * Every statement's failure is raised rather than swallowed.
 *
 * **A write that quietly did nothing is the worst failure this application can
 * have**: a mark that did not save looks exactly like a mark the user never
 * made, and the month it belongs to is exported wrong months later. PostgREST
 * reports a refusal — a policy that denied the row, a constraint that refused
 * the value — in the response rather than by throwing, so a caller that ignored
 * the error would carry on as though the row were there.
 */
function raise(error: { message: string } | null, what: string): void {
  if (error !== null) throw new Error(`${what}: ${error.message}`);
}

export function createPostgresRepository(
  client: SupabaseClient,
  householdId: string,
): SalaryRepository {
  /** Every span the worker has, which is how a month's are assembled: a spell
   * crossing a boundary is one spell and belongs to the worker (Part 3). */
  async function spansOf(workerId: string): Promise<MonthSpan[]> {
    const { data, error } = await client
      .from("spans")
      // `*` rather than the seven columns by name: two of them are `from` and
      // `to`, which a select list has to quote, and a quoting rule got wrong
      // here would read as a worker with no spans rather than as an error.
      .select("*")
      .eq("worker_id", workerId);
    raise(error, "could not read the spans");
    return ((data ?? []) as SpanRow[]).map(spanOf);
  }

  /**
   * Refuses a worker the household cannot reach, before anything is written
   * against them.
   *
   * **A worker who is not there and a worker in somebody else's household are
   * one answer here**, and that is row-level security working rather than a
   * distinction being lost: the policies make another household's worker
   * invisible, so the honest thing this can say is that there is no such
   * worker — which is what `UnknownWorkerError` already means.
   */
  async function requireWorker(workerId: string): Promise<void> {
    const { data, error } = await client
      .from("workers")
      .select("id")
      .eq("id", workerId)
      .maybeSingle();
    raise(error, "could not read the worker");
    if (data === null) throw new UnknownWorkerError(workerId);
  }

  /**
   * Tells the months that a span of theirs changed.
   *
   * **A mark is an edit to its month**, and the month cannot see it: spans
   * belong to the worker (Part 3), so nothing on the month row moves when a day
   * is marked, cleared or moved. Without this, a day marked on a month already
   * exported left the month reporting itself as exported — criterion 13's chain
   * standing on a file nobody would know to produce again.
   *
   * It touches only the months that exist: a span in a month the store holds no
   * row for changes no recorded month, and the replay values it from the facts
   * either way.
   */
  async function touchMonths(
    workerId: string,
    months: YearMonth[],
  ): Promise<void> {
    if (months.length === 0) return;
    // One statement over every month named: a year and a month are matched as
    // a pair, since two `in` lists would also match their cross product.
    const pairs = [
      ...new Set(months.map((m) => `and(year.eq.${m.year},month.eq.${m.month})`)),
    ];
    const { error } = await client
      .from("months")
      // The one statement in the application that sends this column. The
      // trigger honours it for that reason, and discards it from nothing
      // else.
      .update({ updated_at: new Date().toISOString() })
      .eq("worker_id", workerId)
      .or(pairs.join(","));
    raise(error, "could not record the change to the month");
  }

  /**
   * The household a worker belongs to, or `null` for a worker not yet created.
   *
   * **A worker's household is their own and not the viewer's.** A person who
   * accepted an invitation reaches the other household's workers beside their
   * own (item 11), so the household `householdId` names — the one the person
   * joined first — is where a *new* worker goes and nothing more. Writing a
   * shared worker back under it would move them out of the family that employs
   * them, and put the household-level permit on the wrong household.
   */
  async function householdOf(workerId: string): Promise<string | null> {
    const { data, error } = await client
      .from("workers")
      .select("household_id")
      .eq("id", workerId)
      .maybeSingle();
    raise(error, "could not read the worker");
    return (data?.household_id as string | undefined) ?? null;
  }

  /** Every reachable household's permit expiry, by household id. */
  async function permitExpiries(): Promise<Map<string, IsoDate | null>> {
    const { data, error } = await client
      .from("households")
      .select("id, employment_permit_expiry");
    raise(error, "could not read the household");
    return new Map(
      (data ?? []).map((row) => [
        row.id as string,
        (row.employment_permit_expiry as IsoDate | null) ?? null,
      ]),
    );
  }

  /** Every month in one upsert, which is one statement and so one
   * transaction: a change reaching them all lands on all of them or on none. */
  async function saveMonths(
    workerId: string,
    records: MonthRecord[],
  ): Promise<void> {
    if (records.length === 0) return;
    await requireWorker(workerId);
    const { error } = await client
      .from("months")
      .upsert(
        records.map((record) => monthRowOf(workerId, record)),
        { onConflict: "worker_id,year,month" },
      );
    raise(error, "could not save the months");
  }

  return {
    async listWorkers() {
      const [{ data, error }, permits] = await Promise.all([
        client.from("workers").select("*").order("created_at"),
        permitExpiries(),
      ]);
      raise(error, "could not read the workers");
      return ((data ?? []) as WorkerRow[]).map((row) =>
        profileOf(row, permits.get(row.household_id) ?? null),
      );
    },

    async getWorker(workerId) {
      const [{ data, error }, permits] = await Promise.all([
        client.from("workers").select("*").eq("id", workerId).maybeSingle(),
        permitExpiries(),
      ]);
      raise(error, "could not read the worker");
      if (data === null) return null;
      const row = data as WorkerRow;
      return profileOf(row, permits.get(row.household_id) ?? null);
    },

    async saveWorker(profile) {
      const household = (await householdOf(profile.id)) ?? householdId;
      const { error } = await client
        .from("workers")
        .upsert(workerRowOf(profile, household));
      raise(error, "could not save the worker");

      // The permit is the employer's, so saving their profile saves it on the
      // household. Written every time rather than only when it changed: the
      // profile is saved whole, and a conditional write here would be a second
      // rule about when a field is current.
      const { error: onHousehold } = await client
        .from("households")
        .update({
          employment_permit_expiry: profile.documents.employmentPermitExpiry,
        })
        .eq("id", household);
      raise(onHousehold, "could not save the employment permit");
    },

    async hasRoomForWorker() {
      // Counted in the person's own household only: a worker shared from
      // another household is that household's and not counted here (item 11).
      const { count, error } = await client
        .from("workers")
        .select("id", { count: "exact", head: true })
        .eq("household_id", householdId);
      raise(error, "could not count the workers");
      return (count ?? 0) < 2;
    },

    async listSpans(workerId) {
      await requireWorker(workerId);
      return spansOf(workerId);
    },

    async saveSpan(workerId, span) {
      await requireWorker(workerId);
      // The span it replaces, if any: moving a mark off a month is an edit to
      // that month as much as to the one it landed on, and after the write
      // there is nothing left to say where it was.
      const { data: before, error: reading } = await client
        .from("spans")
        .select("from, to")
        .eq("worker_id", workerId)
        .eq("id", span.id)
        .maybeSingle();
      raise(reading, "could not read the span it replaces");
      const { error } = await client
        .from("spans")
        .upsert(spanRowOf(workerId, span), { onConflict: "worker_id,id" });
      raise(error, "could not save the span");
      await touchMonths(workerId, [
        ...monthsOfSpan(span),
        ...(before === null ? [] : monthsOfSpan(before as SpanRange)),
      ]);
    },

    async deleteSpan(workerId, spanId) {
      await requireWorker(workerId);
      // Returning the row that went, because the months it touched are the
      // months the deletion changed and the row is the only record of which
      // they were.
      const { data, error } = await client
        .from("spans")
        .delete()
        .eq("worker_id", workerId)
        .eq("id", spanId)
        .select("from, to");
      raise(error, "could not delete the span");
      await touchMonths(
        workerId,
        ((data ?? []) as SpanRange[]).flatMap(monthsOfSpan),
      );
    },

    async getMonth(workerId, month) {
      await requireWorker(workerId);
      const { data, error } = await client
        .from("months")
        .select("*")
        .eq("worker_id", workerId)
        .eq("year", month.year)
        .eq("month", month.month)
        .maybeSingle();
      raise(error, "could not read the month");
      if (data === null) return null;

      const spans = await spansOf(workerId);
      return {
        ...recordOfRow(data as MonthRow),
        spans: spans.filter((span) => overlapsMonth(span, month)),
      };
    },

    async listMonths(workerId) {
      await requireWorker(workerId);
      // Oldest first, which is the order `calculateSeries` replays them in. The
      // primary key is `worker_id, year, month`, so this reads the index in
      // order and sorts nothing.
      const [{ data, error }, spans] = await Promise.all([
        client
          .from("months")
          .select("*")
          .eq("worker_id", workerId)
          .order("year")
          .order("month"),
        spansOf(workerId),
      ]);
      raise(error, "could not read the months");

      return ((data ?? []) as MonthRow[]).map((row): MonthFacts => {
        const record = recordOfRow(row);
        return {
          ...record,
          spans: spans.filter((span) => overlapsMonth(span, record.month)),
        };
      });
    },

    async saveMonth(workerId, record) {
      await saveMonths(workerId, [record]);
    },

    saveMonths,

    async saveMonthIfUnchanged(workerId, record, seenAt) {
      await requireWorker(workerId);
      const row = monthRowOf(workerId, record);
      // **An insert and an update, because the two say different things.** A
      // caller that read no month must not overwrite one that appeared since,
      // and a caller that read one must not write over a row that moved — so
      // the first is an insert whose own unique key refuses the collision, and
      // the second an update narrowed to the stamp that was read.
      if (seenAt === undefined) {
        const { error } = await client.from("months").insert(row);
        // 23505 is a unique violation: a month appeared at that position while
        // this caller was deciding, which is the refusal and not a fault.
        if (error?.code === "23505") return false;
        raise(error, "could not save the month");
        return true;
      }
      const { data, error } = await client
        .from("months")
        .update(row)
        .eq("worker_id", workerId)
        .eq("year", record.month.year)
        .eq("month", record.month.month)
        .eq("updated_at", seenAt)
        .select("year");
      raise(error, "could not save the month");
      // No row matched, so the stamp had moved. The trigger rewrites
      // `updated_at` on every write, so this is the whole test.
      return (data ?? []).length > 0;
    },

    async listHolidayLists() {
      const { data, error } = await client.from("holiday_lists").select("*");
      raise(error, "could not read the holiday lists");
      return listsOver(((data ?? []) as HolidayListRow[]).map(listOf));
    },

    async saveHolidayList(list) {
      const { error } = await client.from("holiday_lists").upsert(
        {
          household_id: householdId,
          source_kind: list.source.kind,
          source_key:
            list.source.kind === "country"
              ? list.source.code
              : list.source.religion,
          year: list.year,
          source_url: list.sourceUrl,
          name_he: list.nameHe,
          holidays: list.holidays,
          fetched_at: new Date().toISOString(),
        },
        { onConflict: "household_id,source_kind,source_key,year" },
      );
      raise(error, "could not save the holiday list");
    },

    async listRates() {
      const { data, error } = await client.from("dated_rates").select("*");
      raise(error, "could not read the rates");
      return ratesOver(((data ?? []) as RateRow[]).map(rateOf));
    },

    /**
     * The four sealed numbers: three off the worker's row and one off the
     * household's (item 28).
     *
     * Read through the caller's own client like everything else here, so a
     * worker in another household comes back as no worker rather than as bytes
     * somebody else's key opens.
     *
     * **It refuses an unreachable worker without calling `requireWorker`**, and
     * that is not an oversight to tidy: the row it reads carries the household
     * the permit hangs off, so the proof is already in hand and the shared
     * helper would be a second round trip for an answer this select gives.
     */
    async sealedNumbers(workerId) {
      const worker = await client
        .from("workers")
        .select(
          "household_id,passport_number_encrypted,bank_account_number_encrypted,work_visa_number_encrypted",
        )
        .eq("id", workerId)
        .maybeSingle();
      raise(worker.error, "could not read the identifying numbers");
      if (worker.data === null) throw new UnknownWorkerError(workerId);

      const row = worker.data as Record<string, string | null>;
      const household = await client
        .from("households")
        .select("employment_permit_number_encrypted")
        .eq("id", row.household_id as string)
        .maybeSingle();
      raise(household.error, "could not read the employment permit number");
      return {
        passport: bytesOf(row.passport_number_encrypted),
        bankAccount: bytesOf(row.bank_account_number_encrypted),
        workVisa: bytesOf(row.work_visa_number_encrypted),
        employmentPermit: bytesOf(
          (household.data as Record<string, string | null> | null)
            ?.employment_permit_number_encrypted ?? null,
        ),
      };
    },

    /**
     * **Also refuses without `requireWorker`**, for the reason `sealedNumbers`
     * gives: `householdOf` has to be asked before anything can be written, and
     * a worker it cannot find is a worker this household cannot reach.
     */
    async saveSealedNumbers(workerId, numbers) {
      const household = await householdOf(workerId);
      if (household === null) throw new UnknownWorkerError(workerId);

      // Built by `in` rather than by truthiness, because an explicit `null`
      // clears a number and an absent key leaves it: an object assembled from
      // "whatever is not undefined" would silently make those two the same
      // instruction, and the household's permit number is shared, so the
      // difference is somebody else's number being erased.
      const onWorker: Record<string, string | null> = {};
      if ("passport" in numbers) {
        onWorker.passport_number_encrypted = hexOf(numbers.passport);
      }
      if ("bankAccount" in numbers) {
        onWorker.bank_account_number_encrypted = hexOf(numbers.bankAccount);
      }
      if ("workVisa" in numbers) {
        onWorker.work_visa_number_encrypted = hexOf(numbers.workVisa);
      }
      if (Object.keys(onWorker).length > 0) {
        const { error } = await client
          .from("workers")
          .update(onWorker)
          .eq("id", workerId);
        raise(error, "could not save the identifying numbers");
      }

      if ("employmentPermit" in numbers) {
        const { error } = await client
          .from("households")
          .update({
            employment_permit_number_encrypted: hexOf(numbers.employmentPermit),
          })
          .eq("id", household);
        raise(error, "could not save the employment permit number");
      }
    },

    async saveRate(rate) {
      const { error } = await client.from("dated_rates").upsert(
        {
          household_id: householdId,
          key: rate.key,
          value: rate.value,
          effective_from: rate.effectiveFrom,
          source: rate.source,
          fetched_at: new Date().toISOString(),
        },
        { onConflict: "household_id,key,effective_from" },
      );
      raise(error, "could not save the rate");
    },

    async lastFetched(key, source) {
      const { data, error } = await client
        .from("dated_rates")
        .select("fetched_at")
        .eq("key", key)
        .eq("source", source)
        .order("fetched_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      raise(error, "could not read when the rate was fetched");
      return (data?.fetched_at as string | undefined) ?? null;
    },

    async listTaxBrackets() {
      const { data, error } = await client.from("tax_brackets").select("*");
      raise(error, "could not read the tax brackets");
      return bracketsOver(((data ?? []) as TaxBracketsRow[]).map(taxBracketsOf));
    },

    async saveTaxBrackets(table) {
      const { error } = await client.from("tax_brackets").upsert(
        {
          household_id: householdId,
          tax_year: table.year,
          brackets: table.brackets,
          source: table.source,
          fetched_at: new Date().toISOString(),
        },
        { onConflict: "household_id,tax_year" },
      );
      raise(error, "could not save the tax brackets");
    },

    async listCachedPages() {
      const { data, error } = await client.from("cached_pages").select("*");
      raise(error, "could not read the cached pages");
      return ((data ?? []) as CachedPageRow[]).map(cachedPageOf);
    },

    async saveCachedPage(page) {
      const { error } = await client.from("cached_pages").upsert(
        {
          household_id: householdId,
          url: page.url,
          title: page.title,
          sections: page.sections,
          fetched_at: new Date().toISOString(),
        },
        { onConflict: "household_id,url" },
      );
      raise(error, "could not save the cached page");
    },

    async lastReadPage(url) {
      const { data, error } = await client
        .from("cached_pages")
        .select("fetched_at")
        .eq("url", url)
        .maybeSingle();
      raise(error, "could not read when the page was last read");
      return (data?.fetched_at as string | undefined) ?? null;
    },

    async lastFetchedBrackets() {
      const { data, error } = await client
        .from("tax_brackets")
        .select("fetched_at")
        .order("fetched_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      raise(error, "could not read when the tax brackets were fetched");
      return (data?.fetched_at as string | undefined) ?? null;
    },

    async listSwitchedOffWarnings() {
      const { data, error } = await client
        .from("households")
        .select("warnings_off")
        .eq("id", householdId)
        .maybeSingle();
      raise(error, "could not read the switched-off warnings");
      return (data?.warnings_off as WarningKind[] | undefined) ?? [];
    },

    async saveSwitchedOffWarnings(kinds) {
      const { error } = await client
        .from("households")
        .update({ warnings_off: kinds })
        .eq("id", householdId);
      raise(error, "could not save the switched-off warnings");
    },

    async nationalInsuranceOnWhatWasPaid() {
      const { data, error } = await client
        .from("households")
        .select("national_insurance_on_what_was_paid")
        .eq("id", householdId)
        .maybeSingle();
      raise(error, "could not read which wage the contribution is reckoned on");
      // The law's base where the row says nothing, which is the column's own
      // default: a household the read could not find is valued the way the
      // application ships rather than on a figure nobody chose (item 19).
      return (
        (data?.national_insurance_on_what_was_paid as boolean | undefined) ??
        false
      );
    },

    async saveNationalInsuranceOnWhatWasPaid(onWhatWasPaid) {
      const { error } = await client
        .from("households")
        .update({ national_insurance_on_what_was_paid: onWhatWasPaid })
        .eq("id", householdId);
      raise(error, "could not save which wage the contribution is reckoned on");
    },

    async listDeferrals() {
      const { data, error } = await client
        .from("warning_deferrals")
        .select("worker_id, fingerprint, until");
      raise(error, "could not read the deferred warnings");
      return (data ?? []).map((row) => ({
        workerId: row.worker_id as string,
        fingerprint: row.fingerprint as string,
        until: row.until as IsoDate,
      }));
    },

    async deferWarning(deferral: Deferral) {
      const { error } = await client.from("warning_deferrals").upsert(
        {
          worker_id: deferral.workerId,
          fingerprint: deferral.fingerprint,
          until: deferral.until,
        },
        { onConflict: "worker_id,fingerprint" },
      );
      raise(error, "could not put the warning off");
    },

    /**
     * **Both go through a function and not through the table** (specs.md item
     * 32). `household_members` holds the membership itself, so a member who
     * could update their own row could rewrite which household it names — the
     * migration says why at length. The function reads the caller from
     * `auth.uid()`, so neither call can act for anybody else.
     */
    async tutorialPending() {
      const { data, error } = await client.rpc("tutorial_pending", {
        household: householdId,
      });
      raise(error, "could not read whether the introduction is still to be shown");
      // A `false` from a household the caller is not in and a `false` from one
      // whose card has been left are one answer, which is the function's own
      // design: the card is not shown either way.
      return data === true;
    },

    async dismissTutorial() {
      const { error } = await client.rpc("dismiss_tutorial");
      raise(error, "could not record that the introduction was left");
    },

    async listHolidayAmendments(workerId) {
      await requireWorker(workerId);
      const { data, error } = await client
        .from("holiday_amendments")
        .select("id, agreed_on, from_date, to_date, note")
        .eq("worker_id", workerId)
        .order("agreed_on")
        .order("created_at");
      raise(error, "could not read the holiday amendments");
      return (data ?? []).map((row) => ({
        id: row.id as string,
        agreedOn: row.agreed_on as IsoDate,
        from: row.from_date as IsoDate,
        to: row.to_date as IsoDate,
        note: row.note as string,
      }));
    },

    async saveHolidayAmendment(workerId, amendment) {
      await requireWorker(workerId);
      const { error } = await client.from("holiday_amendments").insert({
        id: amendment.id,
        worker_id: workerId,
        agreed_on: amendment.agreedOn,
        from_date: amendment.from,
        to_date: amendment.to,
        note: amendment.note,
      });
      raise(error, "could not record the holiday amendment");
    },
  };
}
