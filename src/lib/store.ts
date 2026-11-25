import { cookies } from "next/headers";
import { cache } from "react";
import {
  UnknownWorkerError,
  createInMemoryRepository,
} from "@/lib/engine/repository";
import type { SalaryRepository } from "@/lib/engine/repository";
import {
  HOUSEHOLD_COOKIE,
  seededHouseholdFor,
} from "@/lib/dev/seededHousehold";
import { INVITATION_COOKIE, invitationToken } from "@/lib/invitationCookie";
import { createPostgresRepository } from "@/lib/supabase/repository";
import { supabaseOnServer } from "@/lib/supabase/server";

/**
 * The store a request talks to: the signed-in household's in Postgres, or a
 * seeded one in memory.
 *
 * **They are held on the server and nowhere else.** `specs.md` Part 3 is plain
 * about the boundary — all salary logic runs on the server and the browser only
 * collects facts and displays results — so a repository is reached from server
 * components and server actions, and the browser receives the calculated month
 * rather than the facts and an engine to run over them. Nothing here is
 * imported from a `"use client"` module, which is what keeps that true; there
 * is no `server-only` package in this repository to enforce it, and adding a
 * dependency to say what one import line already says is not worth the entry.
 *
 * **A store is a module singleton, so a mark survives a click and not a
 * restart.** `next dev` runs one process, so the marks made in a session are
 * still there when the page re-renders; they are gone when the server restarts,
 * which is the honest shape of an in-memory store and not a defect to work
 * around. The thing that outlives a restart is Postgres, and it substitutes
 * exactly here — `getRepository` is the only line in the
 * application that names an implementation.
 *
 * The singletons are hung off `globalThis` because `next dev` re-evaluates a
 * module on every edit: without it, saving a file would silently reset the
 * store mid-check and look like a mark that failed to save.
 */

const STORES = Symbol.for("easesalary.dev.repositories");

type Global = typeof globalThis & { [STORES]?: Map<string, SalaryRepository> };

/**
 * The store this request's household is kept in.
 *
 * **This is the substitution point**, and it is the only line in the
 * application that names an implementation. Every caller awaits a
 * `SalaryRepository` and none of them knows or can know which one it got.
 *
 * **The signed-in person's household is the answer, and a seeded store is the
 * exception.** A request with no `household` cookie reads and writes Postgres
 * under that person's own session, so row-level security is what decides which
 * rows exist. A request that carries the cookie gets an in-memory household
 * built from a seed — which is how the browser suite works, since every spec in
 * `e2e/` opens a store of its own by naming one (`e2e/household.ts`), and how
 * the known case of `specs.md` Part 4 is reached. Which seed that is, and
 * whether the cookie is honoured at all, is `seededHouseholdFor`'s to say.
 *
 * **Memoised for the request**, because proving the session is a round trip and
 * finding the household is another. Sixty-odd places ask for the store, and a
 * page that asked twice -- the screen and the bell above it, say -- paid both
 * trips twice for an answer that cannot differ inside one request. It memoises
 * the *store*, not what is read through it, so a write followed by a read in
 * one action still reaches Postgres.
 */
export const getRepository = cache(async (): Promise<SalaryRepository> => {
  const asked = seededHouseholdFor(
    (await cookies()).get(HOUSEHOLD_COOKIE)?.value,
    process.env.NODE_ENV === "production",
  );
  if (asked === null) return householdRepository();

  const holder = globalThis as Global;
  holder[STORES] ??= new Map();
  const existing = holder[STORES].get(asked.key);
  if (existing !== undefined) return existing;

  const created = createInMemoryRepository(asked.seed);
  holder[STORES].set(asked.key, created);
  return created;
});

/** The worker an action names, or a throw. Actions are reachable by a crafted
 * request, so the id is checked against the household's own store rather than
 * assumed. */
export async function requireWorker(
  workerId: string,
  repository?: SalaryRepository,
) {
  const profile = await (repository ?? (await getRepository())).getWorker(workerId);
  if (profile === null) throw new UnknownWorkerError(workerId);
  return profile;
}

/**
 * The household the signed-in person belongs to, and the store that keeps it.
 *
 * **A person in two households sees both households' workers side by side**
 * (criterion 11: someone may keep their own caregiver and help with a parent's),
 * because row-level security returns every worker they can reach and the
 * switcher lists them all. The oldest household is only where something new is
 * put — a worker they create, a fetched rate — and each existing worker is
 * written back to their own household (`createPostgresRepository`).
 *
 * **Proving the session and finding the household are one round trip, not two.**
 * `auth.getUser()` is a call to the Auth server and `householdIdOf` a call to
 * Postgres, and neither reads the other's answer — row-level security is what
 * decides which memberships exist, from the same token. Run one after the other
 * they cost two round trips, and against a database in another region that is a
 * quarter-second of a page's life spent waiting for a question that was already
 * being asked.
 */
async function householdRepository(): Promise<SalaryRepository> {
  const client = await supabaseOnServer();

  // **An invitation link opened while signed in is accepted here** (specs.md
  // item 11). The proxy sends a signed-in person past the sign-in screen, so the
  // first page after the link is where they join. Only the link's own token
  // accepts — signing in alone joins nothing, or any member could pull a
  // stranger's address into their household.
  //
  // **It is the one case that stays sequential**, and that is the whole reason
  // the token is read here rather than left to `acceptInvitationFromCookie`:
  // accepting changes which households the person is in, so asking which one
  // they are in first would answer from before the link was opened. A request
  // carrying no token — every request but the first after a link — skips it.
  const token = invitationToken((await cookies()).get(INVITATION_COOKIE)?.value);
  if (token !== null) {
    const {
      data: { user },
    } = await client.auth.getUser();
    if (user === null) throw new NotSignedInError();

    await acceptInvitationFromCookie(client);
    return createPostgresRepository(client, await householdIdOf(client));
  }

  const [session, household] = await Promise.allSettled([
    client.auth.getUser(),
    householdIdOf(client),
  ]);

  // **The session is judged before the household, whatever order they answered
  // in.** Asked without a session, `householdIdOf` reads no memberships and
  // raises `NoHouseholdError` — a sentence about this family's data, told to
  // someone whose session merely expired. Settling both and reading the session
  // first keeps the refusal the sequential version gave.
  if (session.status === "rejected") throw session.reason;
  if (session.value.data.user === null) throw new NotSignedInError();
  if (household.status === "rejected") throw household.reason;

  return createPostgresRepository(client, household.value);
}

/**
 * Accept the invitation whose link this browser opened, if any
 * (`invitationCookie.ts`). The database matches the token against the caller's
 * own confirmed address, so a token that is not theirs accepts nothing. The
 * cookie is left for `acceptInvitation` to clear, since a server component
 * cannot write one; accepting it twice joins nothing more.
 */
export async function acceptInvitationFromCookie(
  client: Awaited<ReturnType<typeof supabaseOnServer>>,
): Promise<void> {
  const token = invitationToken((await cookies()).get(INVITATION_COOKIE)?.value);
  if (token === null) return;
  await client.rpc("accept_household_invitation", { invitation_token: token });
}

/**
 * The household a signed-in person is working in: the first they joined.
 *
 * Exported so the invitation actions invite into the same household every
 * screen shows, rather than deciding "your household" a second way.
 */
export async function householdIdOf(
  client: Awaited<ReturnType<typeof supabaseOnServer>>,
): Promise<string> {
  const { data, error } = await client
    .from("household_members")
    .select("household_id")
    .order("joined_at")
    .limit(1)
    .maybeSingle();
  if (error !== null) {
    throw new Error(`could not read the household: ${error.message}`);
  }
  if (data === null) throw new NoHouseholdError();
  return data.household_id as string;
}

/**
 * Reached by a request the proxy should already have sent to `/sign-in`.
 *
 * It is thrown rather than answered with an empty household, because an empty
 * household is a screen saying this family has no workers — which is a sentence
 * about their data and not about their session, and is the wrong thing to tell
 * someone whose session merely expired.
 */
export class NotSignedInError extends Error {
  constructor() {
    super("No session behind this request");
    this.name = "NotSignedInError";
  }
}

/**
 * Signed in, and a member of no household.
 *
 * The sign-in screen creates one on the first sign-in and the database makes the
 * creator its first member in the same transaction (migration 1), so this is a
 * state the application does not produce. It is thrown rather than papered over
 * for that reason: if it is ever seen, something upstream failed and the
 * household the person then filled in would be one nobody could reach.
 */
class NoHouseholdError extends Error {
  constructor() {
    super("Signed in, but a member of no household");
    this.name = "NoHouseholdError";
  }
}
