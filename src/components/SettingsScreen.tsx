"use client";

import Link from "next/link";
import { Fragment, useState, useTransition, type ReactNode } from "react";
import {
  inviteToHousehold,
  removeShare,
  setNationalInsuranceBase,
  signOut,
  withdrawInvitation,
  type InvitationResult,
} from "@/app/settings/actions";
import type { ProfileActionRefusal } from "@/app/workers/actions";
import type { Done } from "@/lib/actionFault";
import { Bidi } from "@/components/Bidi";
import { Card } from "@/components/Card";
import { FoldSection } from "@/components/FoldSection";
import { TwoToneIcon } from "@/components/icons";
import { useWorkerScope } from "@/components/WorkerScope";
import { INVITATION_TOKEN_PARAM } from "@/lib/invitationCookie";
import {
  CountryControl,
  DocumentsControl,
  EmployedSinceControl,
  GenderControl,
  HolidaysRow,
  IncomeTaxControl,
  InsurerControl,
  IdentifyingNumberControl,
  numberWords,
  RecuperationControl,
  RestDayControl,
  RestEveSupplementControl,
  Refusal,
  SalaryControl,
  TermRow,
  type Submit,
} from "@/components/WorkerTerms";
import { useAction, useOneAtATime } from "@/components/useAction";
import {
  OpeningPositionControl,
  StandingLinesControl,
} from "@/components/WorkerOpening";
import { FaultLine, touchTargetClass } from "@/components/Field";
import { fullDayLabel } from "@/lib/dateLabels";
import { drawnRateSource } from "@/lib/datedRates";
import type { DatedRate } from "@/lib/datedRates";
import type { WorkerProfile } from "@/lib/engine/repository";
import type { Country } from "@/lib/holidaySources";
import { he } from "@/lib/i18n/he";
import type { IdentifyingNumbers } from "@/lib/identifyingNumbers";
import { formatAgorot, formatDays, formatRate } from "@/lib/money";
import type { YearMonth } from "@/lib/types";

/**
 * `EaseSalary - הגדרות`, for whichever worker the switcher holds.
 *
 * The artboard's four groups in its order. Each group holds the artboard's rows
 * and, beside them, the terms the worker's page had changed that the artboard
 * does not draw — gender, income tax, standing lines and the opening position
 * among the employment's terms, the recuperation month beside the holidays —
 * because every term has one place to be changed and this is it.
 *
 * **The minimum wage is drawn among the employment's rows and not with the
 * insurances**, under the salary it is the floor of; the group left holding the
 * two insurances is titled for them. The words stay under `he.settings.rates`,
 * which names the mechanism the figure comes from and not the group.
 */

/** The order the four numbers are drawn in, and the order the folded group
 * names them in — said once, so the summary cannot come to disagree with the
 * controls below it. */
const DOCUMENT_ORDER = [
  "passport",
  "workVisa",
  "employmentPermit",
  "bankAccount",
] as const;

/** One worker's settings as the server prepared them. */
export interface WorkerSettings {
  profile: WorkerProfile;
  holidayDaysChosen: number;
  holidayAllowance: number;
  recuperationDays: number;
  vacationDaysPerYear: number;
  /** The four numbers, opened on the server for this screen alone (items 22,
   * 28). A number never entered is absent. */
  numbers: IdentifyingNumbers;
}

interface SettingsScreenProps {
  household: WorkerSettings[];
  /** The calendar year the holiday and vacation rows report on, passed in
   * because nothing reads a clock during a render (`CLAUDE.md`). */
  year: number;
  /** This month, for the salary in force during it. */
  month: YearMonth;
  sickDaysPerYear: number;
  /** The countries a holiday list is stored for, read on the server as
   * `/workers/new` reads them: the correction offers what the wizard offered
   * (item 10). */
  countries: Country[];
  minimumWage: DatedRate | null;
  nationalInsurance: DatedRate | null;
  /** Which of item 19's two wages the household reckons the contribution on.
   * One value for the household, so it is the same on whichever worker the
   * switcher is showing. */
  nationalInsuranceOnWhatWasPaid: boolean;
  /** The household's invitations, pending and accepted (item 11). */
  invitations: Invitation[];
}

export function SettingsScreen({
  household,
  year,
  month,
  sickDaysPerYear,
  countries,
  minimumWage,
  nationalInsurance,
  nationalInsuranceOnWhatWasPaid,
  invitations,
}: SettingsScreenProps) {
  const words = he.settings;
  const { worker } = useWorkerScope();
  const entry =
    household.find((candidate) => candidate.profile.id === worker.id) ??
    household[0];

  // A change reaches the store and the page re-renders from it, so nothing here
  // predicts what was saved; the card says the round trip is in flight with
  // `aria-busy`, and the control that was pressed is the one that wears it
  // (`busyAttrs` in `Field.tsx`).
  //
  // **One change at a time for the whole screen**, which is `useOneAtATime`'s
  // own rule for a screen whose controls read-modify-write one record: every
  // control here saves the worker profile whole (`saveProfile` reads it, spreads
  // one field over it and upserts the row), so two of them saving at once would
  // keep the second and lose the first. The guard belongs to the screen and not
  // to each control, because the controls are what would collide.
  const { saving, send: handleAction } = useOneAtATime<ProfileActionRefusal>();

  if (entry === undefined) return null;
  const { profile } = entry;

  // Which of the four numbers are recorded, named for the folded group's
  // summary. The order is the one the controls are drawn in, so the line
  // reads down the group it stands for; a group with nothing in it says so
  // rather than showing an empty line.
  const recordedDocuments = DOCUMENT_ORDER.filter(
    (name) => entry.numbers[name] !== undefined,
  ).map((name) => he.workers.profile.terms[numberWords[name]].label);

  return (
    <div className="mx-auto flex w-full max-w-page min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        {/* The tab's own icon, beside the heading rather than inside it — see
            `PaymentsScreen` for why the distinction matters under `dir="auto"`. */}
        <div className="flex items-center gap-2">
          <TwoToneIcon name="gear" className="size-5.5" />
          <h1
            dir="auto"
            className="text-title leading-[1.2] font-bold tracking-[-0.02em]"
          >
            {words.title}
          </h1>
        </div>
        <p
          dir="auto"
          className="max-w-[60ch] text-body font-light text-ink-mute text-pretty"
        >
          {words.lead}
        </p>
      </div>

      {/* Keyed by worker: every control seeds its draft from the profile, and a
          switch must not leave the other worker's draft in the fields. */}
      {/* One card holding the four folds, each divided from the one above by a
          hairline — the arrangement `/payments` has. With the headings on the
          page ground above four separate cards, a heading was not visibly
          attached to what it opened and its chevron sat at the far end of an
          800px row. */}
      <div
        key={profile.id}
        aria-busy={saving}
        className="flex min-w-0 flex-col"
      >
        <Card radius="lg" className="flex min-w-0 flex-col px-4 sm:px-6.5">
        <Group
          id="employment"
          title={words.employment.title}
          note={
            <>
              <span dir="auto">{words.employment.note} </span>
              <Bidi>{profile.name}</Bidi>
            </>
          }
          summary={
            <GroupSummary
              facts={[
                `${he.workers.profile.terms.salary.label}: ${formatAgorot(
                  profile.baseMonthlySalaryAgorot,
                )}`,
                `${he.workers.profile.terms.restDay.label}: ${he.workers.profile.terms.restDay.day(
                  profile.restDay,
                )}`,
              ]}
            />
          }
        >
          <SalaryControl
            workerId={profile.id}
            profile={profile}
            month={month}
            // The floor the row measures itself against, and the figure it
            // offers to take: the same rate the row below draws, so the screen
            // cannot say one wage is in force and compare against another.
            minimumWageAgorot={minimumWage?.value ?? null}
            onSubmit={handleAction}
          />
          {/* Under the salary and not with the insurances: it is the floor that
              salary may not go below (item 3), and the two are read together.
              The household's figure inside a per-worker group is no departure —
              the card is drawn per worker and the wage is the same on both. */}
          <ValueRow
            label={words.rates.minimumWage.label}
            hint={words.rates.minimumWage.hint}
            value={minimumWage === null ? null : formatRate(minimumWage.value)}
            since={minimumWage?.effectiveFrom}
            source={minimumWage?.source}
            rowKey="minimum-wage"
            derived
          />
          <RestEveSupplementControl
            workerId={profile.id}
            gender={profile.gender}
            agorot={profile.restEveSupplementAgorot}
            onSubmit={handleAction}
          />
          <RestDayControl
            workerId={profile.id}
            restDay={profile.restDay}
            onSubmit={handleAction}
          />
          <EmployedSinceControl
            workerId={profile.id}
            gender={profile.gender}
            employedSince={profile.employedSince}
            firstMonth={profile.firstMonth}
            onSubmit={handleAction}
          />
          <GenderControl
            workerId={profile.id}
            gender={profile.gender}
            onSubmit={handleAction}
          />
          <CountryControl
            workerId={profile.id}
            country={profile.country}
            countries={countries}
            onSubmit={handleAction}
          />
          <IncomeTaxControl
            workerId={profile.id}
            setting={profile.incomeTax}
            onSubmit={handleAction}
          />
          <StandingLinesControl
            workerId={profile.id}
            standingLines={profile.standingLines}
            month={month}
            onSubmit={handleAction}
          />
          <OpeningPositionControl
            workerId={profile.id}
            profile={profile}
            onSubmit={handleAction}
          />
        </Group>

        <Group
          id="leave"
          title={words.leave.title}
          note={words.leave.note}
          summary={
            <GroupSummary
              facts={[
                `${words.leave.vacation.label}: ${formatDays(entry.vacationDaysPerYear)}`,
                `${words.leave.sick.label}: ${formatDays(sickDaysPerYear)}`,
              ]}
            />
          }
        >
          <ValueRow
            label={words.leave.vacation.label}
            hint={words.leave.vacation.hint}
            value={formatDays(entry.vacationDaysPerYear)}
            rowKey="vacation-per-year"
            derived
          />
          <ValueRow
            label={words.leave.sick.label}
            hint={words.leave.sick.hint}
            value={formatDays(sickDaysPerYear)}
            rowKey="sick-per-year"
            derived
          />
          <HolidaysRow
            year={year}
            chosen={entry.holidayDaysChosen}
            allowance={entry.holidayAllowance}
          />
          <RecuperationControl
            workerId={profile.id}
            recuperationMonth={profile.recuperationMonth}
            days={entry.recuperationDays}
            onSubmit={handleAction}
          />
        </Group>

        <Group
          id="rates"
          title={words.rates.title}
          note={words.rates.note}
          summary={
            <GroupSummary
              facts={[
                `${words.rates.nationalInsurance.label}: ${
                  nationalInsurance === null
                    ? words.noRate
                    : percentOf(nationalInsurance.value)
                }`,
              ]}
            />
          }
        >
          <ValueRow
            label={words.rates.nationalInsurance.label}
            hint={words.rates.nationalInsurance.hint}
            value={
              nationalInsurance === null
                ? null
                : percentOf(nationalInsurance.value)
            }
            since={nationalInsurance?.effectiveFrom}
            source={nationalInsurance?.source}
            rowKey="national-insurance"
            derived
          />
          <NationalInsuranceBaseControl
            onWhatWasPaid={nationalInsuranceOnWhatWasPaid}
            onSubmit={handleAction}
          />
          <InsurerControl
            workerId={profile.id}
            insurer={profile.insurer}
            onSubmit={handleAction}
          />
        </Group>

        <Group
          id="documents"
          title={words.documents.title}
          note={words.documents.note}
          summary={
            /* **The names and never the numbers.** A passport number is
               encrypted at rest and shown on this screen alone (items 22, 28);
               a folded heading is not that screen, and a summary that drew one
               would put it where nobody opened anything to see it. */
            <GroupSummary
              facts={recordedDocuments}
              empty={words.documents.empty}
            />
          }
        >
          {DOCUMENT_ORDER.map(
            (name) => (
              <IdentifyingNumberControl
                key={name}
                workerId={profile.id}
                name={name}
                number={entry.numbers[name] ?? null}
                onSubmit={handleAction}
              />
            ),
          )}
          <DocumentsControl
            workerId={profile.id}
            documents={profile.documents}
            onSubmit={handleAction}
          />
        </Group>
        </Card>
      </div>

      <section className="flex flex-col gap-2 border-t border-line pt-5">
        <h2 dir="auto" className="text-lead font-semibold">
          {words.account.title}
        </h2>
        <ShareSection invitations={invitations} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link
            href="/reports"
            className={`${touchTargetClass} text-body font-medium text-forest hover:underline hover:underline-offset-4`}
          >
            <span dir="auto">{words.account.yearlySummary}</span>
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className={`${touchTargetClass} text-body font-medium text-clay-deep hover:underline hover:underline-offset-4`}
            >
              <span dir="auto">{words.account.signOut}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

/** One of the household's invitations, as `/settings` lists it. */
export interface Invitation {
  id: string;
  email: string;
  /** What the link carries and acceptance requires. */
  token: string;
  accepted: boolean;
  /** Only the member who sent an invitation may remove the person who accepted it. */
  sentByMe: boolean;
}

/**
 * The address an invited person opens: the sign-up form with their address
 * already in it, and the invitation's token, which is the only thing that
 * accepts it (migration `an_invitation_is_accepted_through_its_link`). Built in
 * a click handler and never during a render, because the origin is the
 * browser's and the server does not know it.
 */
function invitationLink(email: string, token: string): string {
  const query = new URLSearchParams({ invite: email, [INVITATION_TOKEN_PARAM]: token });
  return `${window.location.origin}/sign-in?${query}`;
}

/**
 * `לשתף עובד/ת עם בן/בת משפחה` — an invitation passed on by the member (specs.md
 * item 11).
 *
 * **Nothing is sent from here**. The member copies a
 * message with the link and sends it however the family talks; the person
 * invited opens their own account with that address, and the row reads
 * "accepted" from then on.
 *
 * It holds no rule. Whether this person may invite, and into which household,
 * is the server's and the database's.
 */
function ShareSection({ invitations }: { invitations: Invitation[] }) {
  const words = he.settings.account.share;
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<InvitationResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  // Whether a press on a listed invitation failed to answer at all (specs.md
  // item 30). The database answers nothing either way, so there is no reason to
  // keep beside it. A flag and not `useAction`, whose guard drops a second press
  // while the first is in flight: two invitations withdrawn in quick succession
  // are two different rows, and the dropped one would read as withdrawn.
  const [listFault, setListFault] = useState(false);

  /** Withdrawing an invitation, or taking a share back. */
  function sendListed(gesture: () => Promise<Done>) {
    setListFault(false);
    startSending(async () => {
      try {
        if (!(await gesture()).ok) setListFault(true);
      } catch {
        setListFault(true);
      }
    });
  }

  async function copyInvitation(address: string, token: string) {
    try {
      await navigator.clipboard.writeText(
        words.message(address, invitationLink(address, token)),
      );
      setCopied(address);
    } catch {
      setCopied(null);
    }
  }

  const message =
    result === null
      ? null
      : result.ok
        ? copied === result.email
          ? words.copied
          : words.created
        : // A fault carries no reason, and the invitation card has one line to
          // say so in rather than a slot of its own.
          "fault" in result
          ? he.fault
          : result.reason === "email"
            ? words.badEmail
            : words.failed;

  return (
    <div data-share className="flex flex-col gap-2.5" aria-busy={sending}>
      <div className="flex flex-col gap-0.5">
        <h3 dir="auto" className="text-body font-semibold">
          {words.title}
        </h3>
        <p dir="auto" className="max-w-[62ch] text-meta leading-[1.5] font-light text-ink-quiet text-pretty">
          {words.lead}
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2.5">
        <label className="flex min-w-0 flex-col gap-1">
          <span dir="auto" className="text-meta font-medium text-ink-warm">
            {words.email}
          </span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            dir="ltr"
            translate="no"
            autoComplete="off"
            className="w-72 max-w-full rounded-card-sm border border-line-field bg-surface px-3 py-2 text-start text-body text-ink transition-colors hover:border-ink-quiet focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-forest"
          />
        </label>
        <button
          type="button"
          disabled={sending || email.trim() === ""}
          onClick={() =>
            startSending(async () => {
              const outcome = await inviteToHousehold(email);
              setResult(outcome);
              if (outcome.ok) {
                setEmail("");
                await copyInvitation(outcome.email, outcome.token);
              }
            })
          }
          className="rounded-card-sm bg-forest px-3.5 py-2 text-body font-semibold text-surface transition-colors hover:bg-forest-deep disabled:opacity-50"
        >
          <span dir="auto">{words.send}</span>
        </button>
      </div>
      {message === null ? null : (
        <p aria-live="polite" dir="auto" className="text-meta leading-[1.5] font-light text-ink-mute text-pretty">
          {message}
        </p>
      )}
      {invitations.length === 0 ? null : (
        <div className="flex flex-col gap-1">
          <span dir="auto" className="text-meta font-medium text-ink-warm">
            {words.invitations}
          </span>
          <ul className="flex flex-col gap-1">
            {invitations.map((invitation) => (
              <li
                key={invitation.id}
                data-invitation={invitation.accepted ? "accepted" : "pending"}
                className="flex flex-wrap items-center gap-3 text-body"
              >
                <Bidi noTranslate>{invitation.email}</Bidi>
                <span
                  dir="auto"
                  className={`rounded-full px-2 py-0.5 text-meta font-medium ${
                    invitation.accepted
                      ? "bg-sage-soft text-sage-ink"
                      : "bg-chip text-ink-mute"
                  }`}
                >
                  {invitation.accepted ? words.accepted : words.pending}
                </span>
                {invitation.accepted ? (
                  invitation.sentByMe ? (
                    <button
                      type="button"
                      onClick={() => sendListed(() => removeShare(invitation.id))}
                      className="text-meta font-medium text-ink-mute transition-colors hover:text-ink"
                    >
                      <span dir="auto">{words.remove}</span>
                    </button>
                  ) : null
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void copyInvitation(invitation.email, invitation.token)}
                      className="text-meta font-medium text-forest transition-colors hover:text-forest-deep"
                    >
                      <span dir="auto">
                        {copied === invitation.email ? words.copiedShort : words.copy}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendListed(() => withdrawInvitation(invitation.id))}
                      className="text-meta font-medium text-ink-mute transition-colors hover:text-ink"
                    >
                      <span dir="auto">{words.withdraw}</span>
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          {/* Under the list, where the press was: the rows stay drawn so the
              press can be made again (specs.md item 30). */}
          {listFault ? <FaultLine /> : null}
        </div>
      )}
    </div>
  );
}

/**
 * A fraction as a percentage, worked out by hand rather than through `Intl`,
 * for the reason `money.ts` gives: the server and the browser must print the
 * same string or the page throws a hydration mismatch.
 */
function percentOf(fraction: number): string {
  return `${Math.round(fraction * 10000) / 100}%`;
}

/**
 * The facts a folded group shows about itself, in the shape `FoldSection`
 * documents and `MonthActions` already passes: four headings with no figures
 * say nothing about the screen, and the terms a family opens this screen to
 * check are exactly the ones behind them.
 *
 * **It costs no fetch and no render pass** — `FoldSection` hides its body with
 * `hidden` rather than unmounting it, so every figure here is already in the
 * DOM and already drawn.
 *
 * Each fact is isolated: a salary, a day name and a percentage are LTR and RTL
 * runs on one line, and the separator between them is not part of either
 * (`docs/agents/rtl.md`).
 *
 * `data-role="group-summary"` is the browser suite's handle on the line, since
 * what it says is the group's own figures and so cannot be looked up by them.
 */
function GroupSummary({ facts, empty }: { facts: string[]; empty?: string }) {
  if (facts.length === 0) {
    return (
      <span
        dir="auto"
        data-role="group-summary"
        className="min-w-0 truncate text-meta font-light text-ink-quiet"
      >
        {empty}
      </span>
    );
  }
  return (
    <span
      data-role="group-summary"
      className="min-w-0 truncate text-meta font-light text-ink-quiet"
    >
      {facts.map((fact, at) => (
        <Fragment key={`${at}-${fact}`}>
          {at > 0 ? <span aria-hidden="true"> · </span> : null}
          <Bidi>{fact}</Bidi>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * One of the four groups, folded until its heading is pressed, as the payments
 * screen's sections are. Its own state, inside the list keyed by worker, so a
 * worker switch folds every group again.
 */
function Group({
  id,
  title,
  note,
  summary,
  children,
}: {
  id: string;
  title: string;
  note: ReactNode;
  /** What the group says about itself while it is folded (`FoldSection`). */
  summary: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <FoldSection
      group={id}
      title={title}
      summary={summary}
      fold={{ open, onToggle: () => setOpen((current) => !current) }}
      className="flex min-w-0 flex-col gap-2.5 border-t border-line-soft py-4 first:border-t-0"
    >
      <p className="text-body font-light text-ink-quiet text-pretty">
        {typeof note === "string" ? <span dir="auto">{note}</span> : note}
      </p>
      <div className="flex min-w-0 flex-col">{children}</div>
    </FoldSection>
  );
}

/** A row the user reads and does not change here: a term with no control yet,
 * or a figure the law settles, which carries the artboard's badge. */
/**
 * Which wage the national-insurance estimate is reckoned on (specs.md item 19).
 *
 * **Drawn in the rates fold, under the percentage whose use it changes.** The
 * source for the 3.6% stands in that row, so this one does not repeat it: a
 * second copy of the link is a second thing to keep in step.
 *
 * **It saves on the tick, with no button to press after.** There is nothing
 * typed here to get wrong, and the figure it moves is drawn on the screens the
 * action's revalidation refreshes — a tick waiting for a press would leave the
 * screen saying one base while the months were still valued on the other.
 *
 * **One value for the household, on whichever worker the switcher shows**, like
 * the percentage above it: a tick that read differently per worker would be
 * saying the household files two returns.
 */
function NationalInsuranceBaseControl({
  onWhatWasPaid,
  onSubmit,
}: {
  onWhatWasPaid: boolean;
  onSubmit: Submit;
}) {
  const words = he.settings.rates.base;
  // The tick as it stands, so the box moves under the finger rather than at the
  // end of the round trip; the store is what the next render reads, and a
  // refusal or a fault puts it back.
  const [ticked, setTicked] = useState(onWhatWasPaid);
  const { refusal, fault, run, saving } = useAction(onSubmit);

  return (
    <TermRow label={words.label} hint={words.hint}>
      {(labelId) => (
        <div
          data-setting="national-insurance-base"
          className="flex flex-col gap-2"
        >
          {/* No text beside the box: the heading above is this row's label, as
              it is for every other row in the fold, and a second copy of the
              sentence would be a second thing to keep in step. The label widens
              the target to a finger's worth without adding words. */}
          <label className="flex min-h-11 w-fit cursor-pointer items-center">
            <input
              type="checkbox"
              checked={ticked}
              disabled={saving}
              aria-labelledby={labelId}
              onChange={(event) => {
                const next = event.target.checked;
                setTicked(next);
                run(() => setNationalInsuranceBase(next));
              }}
              className="size-4.5 flex-none accent-forest"
            />
          </label>
          {refusal ? (
            <Refusal reason={refusal} />
          ) : fault ? (
            <FaultLine />
          ) : null}
        </div>
      )}
    </TermRow>
  );
}

function ValueRow({
  label,
  hint,
  value,
  since,
  source,
  rowKey,
  derived = false,
}: {
  label: string;
  hint: string;
  value: string | null;
  since?: string;
  /** The stored source of a dated rate (item 4). An address becomes a link;
   * every other source is one of `rateSources` and is said in words from
   * `he.ts` — the row never prints the stored string, which is how a workbook
   * path reached the screen. */
  source?: string;
  rowKey: string;
  derived?: boolean;
}) {
  const words = he.settings;
  const drawn = source === undefined ? null : drawnRateSource(source);
  return (
    <TermRow label={label} hint={hint}>
      <div
        data-setting={rowKey}
        className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body"
      >
        {value === null ? (
          <span dir="auto" className="font-light text-ink-mute">
            {words.noRate}
          </span>
        ) : (
          <Bidi noTranslate className="font-semibold">
            {value}
          </Bidi>
        )}
        {since === undefined ? null : (
          <span className="font-light text-ink-mute">
            <span dir="auto">{words.since}</span>
            <Bidi>{fullDayLabel(since)}</Bidi>
          </span>
        )}
        {derived ? (
          <span
            dir="auto"
            className="rounded-full bg-hover px-2.75 py-1 text-meta text-ink-quiet"
          >
            {words.derived}
          </span>
        ) : null}
        {drawn === null ? null : (
          <span data-source="" className="font-light text-ink-mute">
            {drawn.kind === "address" ? (
              <>
                <span dir="auto">{words.readFrom} </span>
                <a
                  href={drawn.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 hover:text-forest"
                >
                  <span dir="auto">{words.sourceLink}</span>
                </a>
              </>
            ) : (
              <span dir="auto">{words.sourceSaid[drawn.name]}</span>
            )}
          </span>
        )}
      </div>
    </TermRow>
  );
}
