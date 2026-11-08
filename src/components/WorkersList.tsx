import Link from "next/link";
import type { ReactNode } from "react";
import { Bidi } from "@/components/Bidi";
import { ADD_WORKER } from "@/components/AppShell";
import { Card } from "@/components/Card";
import { RailIcon, TwoToneIcon } from "@/components/icons";
import { MoneyValue } from "@/components/MoneyValue";
import { RefusalCard } from "@/components/RefusalCard";
import { WorkerAvatar } from "@/components/WorkerAvatar";
import { WorkerSettingsLink } from "@/components/WorkerSettingsLink";
import { fullDayLabel } from "@/lib/dateLabels";
import { he } from "@/lib/i18n/he";
import { formatDays } from "@/lib/money";
import type { RefusedMonth } from "@/lib/refusalView";
import type { IsoDate, Worker } from "@/lib/types";

/**
 * The household's workers — `EaseSalary - העובדות` (specs.md item 11).
 *
 * **One thing the artboard draws is not here**: the header's "להוסיף עובד/ת"
 * button. The dashed card at the foot of
 * the list is the one way in (`DESIGN.md`). That card shows only while the
 * household has room: two workers is item 11's limit and a trigger in the
 * database refuses a third, so a card offering a wizard whose save would be
 * refused is a promise the application cannot keep. The limit itself is stated
 * either way, in the sentence the artboard closes with.
 *
 * It holds no state and no arithmetic: the four facts under each worker are
 * read from the same replay the home screen reads (item 13), on the server.
 */
/** What is true of an employment whatever the replay came to: its terms, which
 * are stored and not calculated. */
interface WorkerTerms {
  worker: Worker;
  employedSince: IsoDate;
  /** Their country of origin in Hebrew, resolved on the server by
   * `countryNameHe` from the shipped holiday lists. A country nothing is stored
   * for falls back to its two-letter code. */
  country: string;
  baseMonthlySalaryAgorot: number;
  /**
   * The addresses this worker is shared with, the viewer's own excluded
   * (`shares.ts`) — empty where they are shared with nobody, and the chip is then
   * not drawn at all rather than drawn saying so.
   */
  sharedWith: string[];
}

/**
 * A worker whose months the engine valued: their terms and the four figures the
 * replay came to.
 */
interface WorkerReplayed extends WorkerTerms {
  refused: null;
  /** Their last month's closing balances, or the opening position for a worker
   * who has no months yet (items 6, 7). */
  vacationDays: number;
  sickDays: number;
  /** What is still owed across every advance they carry (item 20). */
  outstandingAgorot: number;
  /**
   * The earliest month of theirs that has ended and is still a draft, as the chip
   * says it — or `null` where every finished month has been confirmed.
   *
   * Phrased on the server, because the month's own label is, and a chip that
   * built its own sentence would be a second place the wording lives.
   */
  waitingMonth: string | null;
}

/**
 * A worker the engine refused a month of (`specs.md` item 25).
 *
 * **The four figures are absent from this arm rather than nulled in it.** A
 * refused replay has no balance, no outstanding advance and no month waiting to
 * be confirmed — so the card cannot draw a blank or a placeholder where one
 * belongs, because there is no field to read. Their terms stay: they are stored,
 * not calculated, and a refusal says nothing about them.
 */
interface WorkerRefused extends WorkerTerms {
  refused: RefusedMonth;
}

/**
 * One worker as their card draws them — either replayed or refused, never both and
 * never neither.
 */
export type WorkerSummary = WorkerReplayed | WorkerRefused;

export function WorkersList({
  household,
  hasRoom,
}: {
  household: WorkerSummary[];
  /** Whether the person's own household holds fewer than two workers. Not
   * `household.length < 2`: a worker shared from another household is shown
   * here and not counted (item 11). */
  hasRoom: boolean;
}) {
  const words = he.workers;

  return (
    /* The artboard's narrower measure, which `/payments` already takes: a page
       of facts read across the shell's full 1320px is a line the eye loses on
       the way back. */
    <div className="mx-auto flex w-full max-w-[860px] min-w-0 flex-col gap-6 sm:gap-7.5">
      <div className="flex min-w-0 flex-col gap-1.5">
        {/* The tab's own icon, beside the heading rather than inside it — see
            `PaymentsScreen` for why the distinction matters under `dir="auto"`. */}
        <div className="flex items-center gap-2.5">
          <TwoToneIcon name="people" className="size-7" />
          <h1
            dir="auto"
            className="text-title leading-[1.15] font-semibold tracking-[-0.02em] sm:text-display"
          >
            {words.title}
          </h1>
        </div>
        <p
          dir="auto"
          className="max-w-[62ch] text-lead leading-[1.55] font-light text-ink-soft text-pretty sm:text-section"
        >
          {words.lead}
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        {household.map((summary) => {
          const {
            worker,
            employedSince,
            country,
            baseMonthlySalaryAgorot,
            sharedWith,
          } = summary;
          return (
            <Card
              key={worker.id}
              id={`worker-${worker.id}`}
              radius="lg"
              className="flex min-w-0 flex-col gap-5 px-4.5 py-5 sm:gap-5.5 sm:px-7.5 sm:py-6.5"
            >
              {/* **The pill drops below the identity block on a phone and
                  stands beside it from `sm`.** Three columns at 390 left the
                  name about 110px and broke `האנה מונטנה Hanna Montana` over
                  four lines, which a two-script name makes the ordinary case
                  here and not the awkward one (`specs.md` item 31,
                  `docs/agents/rtl.md`); the pill keeps its own width and the
                  name cannot, so the pill is what moves. It spans both columns
                  rather than sitting under the name alone, because at a doubled
                  root font size it is wider than that column and the card is
                  the only box that holds it. A grid and not a wrapping flex
                  row: with the name column free to shrink, a flex row never
                  reaches the width at which it would wrap. */}
              <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5 sm:gap-y-0">
                <WorkerAvatar />
                <div className="flex min-w-0 flex-col gap-1">
                  <h2
                    className="text-title leading-[1.2] font-bold tracking-[-0.02em] break-words"
                  >
                    <Bidi>{worker.name}</Bidi>
                  </h2>
                  <p className="text-body font-light text-ink-mute sm:text-lead">
                    <span dir="auto">{words.employedSince} </span>
                    <Bidi>{fullDayLabel(employedSince)}</Bidi>
                    <span aria-hidden="true"> · </span>
                    <span dir="auto">{words.country} </span>
                    {/* Isolated: a Hebrew name beside Latin fallbacks such as a
                        two-letter code. A country is a word, not an
                        identifier, so translation may have it. */}
                    <Bidi>{country}</Bidi>
                  </p>
                  {/* Below the line it belongs to rather than beside the status
                      chip: the two say different kinds of thing, and an address
                      is long enough to push a chip off a phone. Never
                      translated — an address is an identifier. */}
                  {sharedWith.length > 0 ? (
                    <p
                      data-row="worker-shared"
                      translate="no"
                      className="text-body font-light text-ink-mute"
                    >
                      <Bidi>{words.sharedWith(sharedWith)}</Bidi>
                    </p>
                  ) : null}
                </div>
                {/* The attention colour only while something is waiting: a chip
                    that reports calm in the same colour as one asking for work
                    teaches the eye to read neither.

                    **A refused worker has no chip at all.** The chip draws
                    `waitingMonth`, which is one of the four facts a refused
                    replay does not have — and "הכל מעודכן" beside a card
                    saying the month could not be valued would be the plainest
                    kind of wrong answer. */}
                {summary.refused === null ? (
                  <span
                    data-row="worker-status"
                    data-waiting={summary.waitingMonth === null ? "no" : "yes"}
                    className={[
                      "col-span-2 justify-self-start rounded-full px-3.5 py-2 text-body font-semibold whitespace-nowrap sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:justify-self-end",
                      summary.waitingMonth === null
                        ? "bg-chip text-ink-warm"
                        : "bg-band-sun text-clay-ink",
                    ].join(" ")}
                  >
                    <Bidi>
                      {summary.waitingMonth === null
                        ? words.status.upToDate
                        : words.status.waiting(summary.waitingMonth)}
                    </Bidi>
                  </span>
                ) : null}
              </div>

              {/* **Their refusal stands where their four figures were**, and the
                  grid is not drawn at all — an empty figure beside a real one is
                  worse than no figure (`DESIGN.md`). Their salary is a term of the
                  employment and not a replayed figure, so it would still be
                  true; it goes with the grid because a grid of one cell is not
                  the grid, and the card says what this worker's row is about.
                  An `h2`: the list's own `h1` stands above it. */}
              {summary.refused === null ? (
                /* A ruled grid: each cell draws its own top and start rules and
                   is pulled back over the frame by a pixel, so the frame and the
                   rules between cells are one hairline. Two columns even on a phone:
                   the longest figure fits in half of 390px. */
                <Card
                  tone="inset"
                  radius="sm"
                  className="grid grid-cols-2 overflow-hidden"
                >
                  <Fact label={words.facts.salary}>
                    <MoneyValue agorot={baseMonthlySalaryAgorot} size="fact" />
                  </Fact>
                  <Fact label={words.facts.vacation}>
                    <Days value={summary.vacationDays} />
                  </Fact>
                  <Fact label={words.facts.sick}>
                    <Days value={summary.sickDays} />
                  </Fact>
                  <Fact label={words.facts.advance}>
                    <MoneyValue agorot={summary.outstandingAgorot} size="fact" />
                  </Fact>
                </Card>
              ) : (
                /* **No way-home link here, unlike their own page** (the user,
                   2026-09-27). The opening screen shows one worker at a time
                   and a plain link to it would arrive on whichever worker the
                   switcher's cookie last named — which on a list of two is as
                   often the wrong one, landing them on a calendar with no
                   refusal on it. Their own page is one link below this card and
                   the way home works correctly from there, because that address
                   makes them the chosen worker (`WorkerScope`). */
                <RefusalCard refused={summary.refused} tone="compact" />
              )}

              <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4.5 sm:pt-5">
                <Link
                  href={`/workers/${worker.id}`}
                  className="text-lead font-semibold text-forest transition-colors hover:text-forest-deep sm:text-section"
                >
                  <span dir="auto">{words.toProfile(worker.firstName)}</span>
                </Link>
                <Link href={`/workers/${worker.id}#months`} className={quietLink}>
                  <span dir="auto">{words.profile.months.title}</span>
                </Link>
                <WorkerSettingsLink workerId={worker.id} className={quietLink}>
                  <span dir="auto">{words.toSettings}</span>
                </WorkerSettingsLink>
              </div>
            </Card>
          );
        })}

        {hasRoom ? (
          <Link
            href={ADD_WORKER}
            data-role="add-worker-link"
            className="flex min-w-0 items-center gap-4 rounded-calendar border border-dashed border-line-strong px-4.5 py-5 transition-colors hover:border-line-hover hover:bg-row-hover sm:gap-4.5 sm:px-8 sm:py-7.5"
          >
            <span className="flex size-11 flex-none items-center justify-center rounded-tint bg-tile-amber text-clay-deep">
              <RailIcon name="plus" className="size-5" />
            </span>
            <span className="flex min-w-0 flex-col gap-0.75">
              <span dir="auto" className="text-section font-semibold">
                {he.emptyHousehold.add}
              </span>
              <span
                dir="auto"
                className="text-body font-light text-ink-mute text-pretty sm:text-lead"
              >
                {words.addLead}
              </span>
            </span>
          </Link>
        ) : null}
      </div>

      <p
        dir="auto"
        className="max-w-[70ch] text-body leading-[1.55] font-light text-ink-soft text-pretty sm:text-lead"
      >
        {words.limit}
      </p>
    </div>
  );
}

const quietLink =
  "text-lead text-ink-soft transition-colors hover:text-forest";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="-ms-px -mt-px flex min-w-0 flex-col gap-1 border-s border-t border-line px-3.5 py-3 sm:px-5 sm:py-4">
      <span dir="auto" className="text-body font-light text-ink-mute">
        {label}
      </span>
      {children}
    </div>
  );
}

function Days({ value }: { value: number }) {
  return (
    <span className="text-section font-semibold whitespace-nowrap">
      <Bidi noTranslate>{formatDays(value)}</Bidi>
      <span> </span>
      <span dir="auto" className="font-light text-ink-quiet">
        {he.units.days}
      </span>
    </span>
  );
}
