"use server";

import { revalidatePath } from "next/cache";
import { ACTION_FAULT, answering, DONE, type Done } from "@/lib/actionFault";
import type { ActionEntry } from "@/lib/engine/actionList";
import {
  deferralOf,
  dismissalOf,
  markedHandledOf,
  warningKinds,
  type WarningKind,
} from "@/lib/engine/alerts";
import { getRepository } from "@/lib/store";
import { readToday } from "@/lib/requestToday";

/**
 * "Not now" on a warning, or "mark as handled" on a month not yet exported
 * (specs.md item 27) — whichever the entry offers. The entry comes back as the
 * fingerprint the page was drawn from.
 *
 * **One entry, even where the card standing over it names several months**
 * (item 27's grouping): each month is put off by its own press and keeps its own
 * record, because "mark as handled" cannot be undone from the screen (the user,
 * 2026-09-25).
 *
 * **A fault and not a refusal on all three of the ways it can fail** — a
 * fingerprint that will not parse, an entry that cannot be put off, a worker the
 * household does not hold. None of the three is reachable from the screen as
 * drawn: the button exists only where the page already found a dismissal, the
 * fingerprint is the page's own, and the worker was in the household when it
 * rendered. They are reachable only against a page that has gone stale, and a
 * user looking at a stale page has nothing to act on — so there is no reason to
 * name, which is what makes it a fault (`actionFault.ts`). Each one returned
 * `void` until this arm existed, and the card reported success for a press that
 * had recorded nothing.
 */
export async function dismiss(
  workerId: string,
  fingerprint: string,
): Promise<Done> {
  return answering(async () => {
    // A fingerprint that will not parse throws here and `answering` turns it
    // into the same fault as everything else below.
    const entry = JSON.parse(fingerprint) as ActionEntry;
    const today = await readToday();
    const how =
      entry === null || typeof entry !== "object"
        ? null
        : dismissalOf(entry, today);
    if (how === null) return ACTION_FAULT;
    const repository = await getRepository();
    if ((await repository.getWorker(workerId)) === null) return ACTION_FAULT;
    await repository.deferWarning(
      how === "markHandled"
        ? markedHandledOf(workerId, entry)
        : deferralOf(workerId, entry, today),
    );
    // **The whole tree and not this page**, because a deferral is read by more
    // than the page it was pressed on: `householdAlerts` feeds the bell in the
    // root layout and the blockages strip on `/`, so revalidating `/alerts`
    // alone left a count standing that the user had just put off.
    revalidatePath("/", "layout");
    return DONE;
  });
}

/**
 * The warning kinds switched off from the page's pop-up (specs.md item 27).
 * Anything that is not a warning kind is dropped: a blockage has no switch.
 *
 * **It answers, because the switch moves before it is asked.** The dialog sets
 * its own state and then sends, so a failure that said nothing left the switch
 * showing a kind as off while the store still had it on — a state the user acts
 * on, and the one thing worse than a press that does nothing. There is no reason
 * to give either way, so `Done` is the whole answer.
 */
export async function saveReminders(kinds: WarningKind[]): Promise<Done> {
  return answering(async () => {
    const known = warningKinds.filter((kind) => kinds.includes(kind));
    await (await getRepository()).saveSwitchedOffWarnings(known);
    // The bell and `/` read the switched-off kinds too (`dismiss` above).
    revalidatePath("/", "layout");
    return DONE;
  });
}
