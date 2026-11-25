"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { dismiss, saveReminders } from "@/app/alerts/actions";
import { Bidi } from "@/components/Bidi";
import { Card } from "@/components/Card";
import { CloseGlyph, Tick } from "@/components/icons";
import {
  busyAttrs,
  FaultLine,
  outlineButtonClass,
  primaryButtonClass,
  touchTargetClass,
} from "@/components/Field";
import type { AlertCard, AlertsView } from "@/lib/alertsView";
import { warningKinds, type WarningKind } from "@/lib/engine/alerts";
import { he, type Said } from "@/lib/i18n/he";
import { returningTo } from "@/lib/pickerReturn";
import { useAction } from "@/components/useAction";

/**
 * `EaseSalary - התראות`, for the whole household (specs.md item 27). Everything
 * on it was worked out on the server (`alertsView`); this draws it.
 */
export function AlertsScreen({ view }: { view: AlertsView }) {
  const words = he.alerts;

  // Item 27's two lists, which `alertsView` already sorts one above the other
  // and marks on every card. Partitioned here rather than there: the order is
  // the view's and the boundary is the screen's.
  const blocking = view.open.filter((card) => card.blockage);
  const reminding = view.open.filter((card) => !card.blockage);
  // **Only where both groups have a card.** A heading over an empty group, or
  // one heading standing alone, is a boundary that divides nothing — so a page
  // of blockages alone is the one plain list it has always been.
  const seamed = blocking.length > 0 && reminding.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-page min-w-0 flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="flex flex-col gap-1.5">
          <h1 dir="auto" className="text-title leading-[1.2] font-bold tracking-[-0.02em]">
            {words.title}
          </h1>
          <p dir="auto" className="text-body font-light text-ink-mute text-pretty">
            {words.lead}
          </p>
        </div>
        <RemindersDialog switchedOff={view.switchedOff} />
      </div>

      <section aria-labelledby="alerts-open" className="flex flex-col gap-3">
        <h2 id="alerts-open" dir="auto" className="text-body font-semibold text-ink-quiet">
          {words.open}
        </h2>
        {view.open.length === 0 ? (
          <p dir="auto" data-role="nothing-open" className="text-body text-ink-mute">
            {words.nothingOpen}
          </p>
        ) : seamed ? (
          <>
            <OpenGroup
              seam="blockage"
              heading={words.seam.blockage}
              cards={blocking}
            />
            <OpenGroup
              seam="warning"
              heading={words.seam.warning}
              cards={reminding}
            />
          </>
        ) : (
          <ul className="flex flex-col gap-3">
            {view.open.map((card) => (
              <li key={card.id}>
                <OpenCard card={card} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="alerts-done" className="flex flex-col">
        <h2 id="alerts-done" dir="auto" className="mb-2 text-body font-semibold text-ink-quiet">
          {words.done}
        </h2>
        {view.done.length === 0 ? (
          <p dir="auto" className="text-body text-ink-mute">
            {words.nothingDone}
          </p>
        ) : (
          <ul className="flex flex-col">
            {view.done.map((row) => (
              <li
                key={row.id}
                data-role="handled"
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3.5"
              >
                <span
                  aria-hidden="true"
                  className="flex size-4.5 flex-none items-center justify-center rounded-full bg-sage text-sage-ink"
                >
                  <Tick className="h-2 w-2.5" />
                </span>
                <span className="min-w-0 flex-[1_1_14rem] text-lead text-ink-warm">
                  <AlertTitle card={row} />
                </span>
                <Bidi className="text-body font-light whitespace-nowrap text-ink-quiet">
                  {row.when}
                </Bidi>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function OpenCard({ card }: { card: AlertCard }) {
  // The busy state goes on the control that was pressed and not on the card
  // (`DESIGN.md`): a card standing for four months has four buttons, and one
  // press must not say that the other three cannot be pressed.
  // `never` as the refusal: `dismiss` has no reason to give, so a fault is
  // the only way one of these buttons can fail, and the card says so itself
  // rather than dropping the press in silence.
  const { run, saving, busyAt, fault } = useAction<never>();
  const dismissal = card.dismiss;
  const put = (fingerprint: string) =>
    run(() => dismiss(card.workerId, fingerprint), undefined, fingerprint);
  return (
    <Card
      radius="md"
      data-role="alert"
      data-list={card.blockage ? "blockage" : "warning"}
      aria-busy={saving}
      className="flex flex-wrap items-start gap-x-4 gap-y-3 px-5 py-4.5"
    >
      <span
        aria-hidden="true"
        className={[
          "mt-2 size-2.5 flex-none rounded-full",
          card.blockage ? "bg-clay" : "bg-clay-soft",
        ].join(" ")}
      />
      <div className="flex min-w-0 flex-[1_1_16rem] flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span data-role="alert-title" className="text-section font-semibold tracking-[-0.01em]">
            <AlertTitle card={card} />
          </span>
          {/* **Only where the tag says something the heading does not.** Which
              list a card is in is said once by the seam above it; how long a
              document still has is said nowhere else. */}
          {card.tag === null ? null : (
            <span
              data-role="alert-tag"
              className="rounded-full bg-chip px-3 py-1 text-meta font-semibold text-ink-warm"
            >
              <Sentence said={card.tag} />
            </span>
          )}
        </div>
        <span data-role="alert-note" className="text-body font-light text-ink-mute text-pretty">
          <Sentence said={card.note} />
        </span>
        {/* **What it costs if nobody acts, under the note and above the law**
            (`DESIGN.md`): the note says what expires and when, and this says
            why that matters. Only the three documents whose lapse costs
            something carry one, which is what keeps a passport with eighteen
            months left from reading like a problem.

            **Drawn here and not in the bell**, which lists what to look at in
            four lines and is not where a legal sentence belongs. */}
        {card.consequence === null ? null : (
          <span
            dir="auto"
            data-role="alert-consequence"
            className="text-body font-light text-ink-warm text-pretty"
          >
            {card.consequence}
          </span>
        )}
        {card.law ? (
          <LawLink law={card.law} className="pt-0.5 text-body" />
        ) : null}
        {/* **A card standing for several months puts each of them off on its
            own** (item 27's grouping, the user on 2026-09-25): the gesture
            cannot be undone from the screen, so there is no press that answers
            four months at once. Each button is named for its month, because
            four drawn alike are four a screen reader cannot tell apart. */}
        {dismissal !== null && "each" in dismissal ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-1.5">
            <span dir="auto" className="text-body text-ink-quiet">
              {he.alerts.markHandledEach}
            </span>
            {dismissal.each.map((one) => (
              <button
                key={one.fingerprint}
                type="button"
                aria-label={he.alerts.markHandledMonth(one.month)}
                onClick={() => put(one.fingerprint)}
                {...busyAttrs(
                  busyAt(one.fingerprint),
                  "flex min-h-9 items-center gap-1.5 rounded-full bg-chip px-3 py-1.5 text-body text-ink-warm transition-colors hover:bg-hover",
                )}
              >
                <Bidi>{one.month}</Bidi>
                <CloseGlyph className="size-2.25" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-4">
        {/* **The fill follows item 27's own division** (the user, 2026-11-07):
            a blockage stops a correct salary and a warning still has time in
            it, so the weight says which of the two a card is. Every card drawn
            filled left the screen with no first move, and the two lists are the
            distinction the spec already makes — so this introduces no idea of
            its own. */}
        <Link
          href={returningTo(card.action.href, "/alerts")}
          className={
            card.blockage
              ? `px-5 py-2.5 text-body whitespace-nowrap ${primaryButtonClass}`
              : `whitespace-nowrap ${outlineButtonClass}`
          }
        >
          <span dir="auto">{card.action.label}</span>
        </Link>
        {dismissal !== null && "one" in dismissal ? (
          <button
            type="button"
            onClick={() => put(dismissal.one)}
            {...busyAttrs(
              busyAt(dismissal.one),
              "min-h-11 text-body whitespace-nowrap text-ink-quiet transition-colors hover:text-ink-warm",
            )}
          >
            <span dir="auto">{dismissal.label}</span>
          </button>
        ) : null}
      </div>
      {fault ? <FaultLine /> : null}
    </Card>
  );
}

/**
 * "להגדיר אילו תזכורות לקבל" and the pop-up it opens: the warning kinds and
 * nothing else, one checkbox each (specs.md item 27). A tick saves at once; the
 * page re-renders from the store when it has.
 */
export function RemindersDialog({
  switchedOff,
  className = "flex min-h-11 items-center text-body font-medium text-forest hover:underline hover:underline-offset-4",
}: {
  switchedOff: WarningKind[];
  /** The link's look, which the bell's panel draws smaller. */
  className?: string;
}) {
  const words = he.alerts.reminders;
  const dialog = useRef<HTMLDialogElement>(null);
  const [off, setOff] = useState(switchedOff);
  const [, startSaving] = useTransition();
  const [fault, setFault] = useState(false);

  /**
   * **The tick moves at once and is put back if the store would not take it.**
   *
   * A native checkbox that does not move until a round trip has finished reads
   * as broken, so the optimistic move stays — what was missing was the other
   * half. The tick moved and `saveReminders` answered nothing, so a failure left
   * a kind showing as off while the store still had it on, and the next thing
   * the user does is trust it. Now it springs back with the fault's sentence
   * beneath it.
   *
   * **No one-at-a-time rule here, unlike every other control** (`useAction`):
   * each tick is a different kind, so seven switched off in a row are seven
   * presses the user meant and not one press arriving seven times.
   *
   * The `catch` is the transport half, as `useOneAtATime` has one and for its
   * reason: `answering` means the server no longer throws, so what is left is
   * the request never arriving.
   */
  function toggle(kind: WarningKind) {
    const before = off;
    const next = off.includes(kind) ? off.filter((one) => one !== kind) : [...off, kind];
    setFault(false);
    setOff(next);
    startSaving(async () => {
      try {
        if (!(await saveReminders(next)).ok) {
          setOff(before);
          setFault(true);
        }
      } catch {
        setOff(before);
        setFault(true);
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={className}
      >
        <span dir="auto">{he.alerts.settingsLink}</span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="reminders-title"
        data-role="reminders"
        // Pressing the backdrop closes it, as Esc already does.
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-card border border-line bg-surface p-0 text-ink backdrop:bg-ink/30"
      >
        <div className="flex flex-col gap-3 px-5 py-4.5">
          <h2 id="reminders-title" dir="auto" className="text-section font-semibold">
            {words.title}
          </h2>
          <ul className="flex flex-col">
            {warningKinds.map((kind) => (
              <li key={kind}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-lead">
                  <input
                    type="checkbox"
                    checked={!off.includes(kind)}
                    onChange={() => toggle(kind)}
                    className="size-4.5 flex-none accent-forest"
                  />
                  <span dir="auto">{words.kinds[kind]}</span>
                </label>
              </li>
            ))}
          </ul>
          <p
            dir="auto"
            data-role="always-shown"
            className="border-t border-line pt-3 text-body leading-[1.5] font-light text-ink-mute text-pretty"
          >
            {words.alwaysShown}
          </p>
          {fault ? <FaultLine /> : null}
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="self-end rounded-card-sm bg-forest px-5 py-2.5 text-body font-semibold text-white transition-colors hover:bg-forest-deep"
          >
            <span dir="auto">{words.close}</span>
          </button>
        </div>
      </dialog>
    </>
  );
}

/**
 * One of item 27's two lists, under a heading that names it.
 *
 * **The heading is drawn a step smaller and heavier than the `h2` above it**,
 * with a rule running off its end: at the `h2`'s own 14px/600 it would read as
 * a second section rather than as a division inside one, and the rule is what
 * makes it a seam rather than a title.
 */
function OpenGroup({
  seam,
  heading,
  cards,
}: {
  seam: "blockage" | "warning";
  heading: string;
  cards: AlertCard[];
}) {
  return (
    <div data-group={seam} className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <h3
          data-seam={seam}
          dir="auto"
          className={[
            "text-meta font-bold whitespace-nowrap",
            seam === "blockage" ? "text-clay-deep" : "text-ink-soft",
          ].join(" ")}
        >
          {heading}
        </h3>
        <span aria-hidden="true" className="h-px flex-1 bg-line" />
      </div>
      <ul className="flex flex-col gap-3">
        {cards.map((card) => (
          <li key={card.id}>
            <OpenCard card={card} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A sentence from `he.ts`, each value in its own isolate (`CLAUDE.md`). */
export function Sentence({
  said,
  valueClass,
}: {
  said: Said;
  /** For a sentence whose artboard draws its figures heavier than the words
   * around them, as the export gate's count does. Every other caller leaves it
   * off and the figures read at the weight of the sentence. */
  valueClass?: string;
}) {
  return (
    <span dir="auto">
      {said.map((part, index) =>
        typeof part === "string" ? (
          <span key={index}>{part}</span>
        ) : (
          <bdi key={index} translate="no" className={valueClass}>
            {part.value}
          </bdi>
        ),
      )}
    </span>
  );
}

/** An alert's title and, in a household of two, whose it is. */
export function AlertTitle({
  card,
}: {
  card: { title: Said; workerName: string | null };
}) {
  return (
    <>
      <Sentence said={card.title} />
      <WorkerName name={card.workerName} />
    </>
  );
}

/** "מה אומר החוק — <the page>": the rule an alert rests on. `className`
 * carries the size and the offset, which differ between the strip and the
 * list. */
export function LawLink({
  law,
  className,
}: {
  law: { label: string; url: string };
  className: string;
}) {
  return (
    <a
      href={law.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${touchTargetClass} self-start text-ink-quiet hover:text-forest hover:underline hover:underline-offset-[3px] ${className}`}
    >
      {/* **The law's own topic leads and the label follows** (the user,
          2026-11-07). Eleven of these stand in one column on `/alerts`, four
          on `/` and four on `/settings/holidays`, and with the label first
          every one of them was identical for its first thirteen characters —
          which in a right-to-left line are the characters the eye reaches
          first, leaving what distinguishes the links at the far end. */}
      <span dir="auto">{law.label}</span>
      <span> — </span>
      <span dir="auto">{he.alerts.whatTheLawSays}</span>
    </a>
  );
}

function WorkerName({ name }: { name: string | null }) {
  if (name === null) return null;
  return (
    <>
      <span> · </span>
      <Bidi className="font-normal text-ink-mute">{name}</Bidi>
    </>
  );
}
