import {
  bothRefusedSeed,
  confirmedSeed,
  devSeed,
  filedSeed,
  refusedAloneSeed,
  openSpellSeed,
  refusedNoDateSeed,
  refusedSeed,
} from "@/lib/dev/seed";
import { knownCaseSeed } from "@/lib/dev/known";

/**
 * The seeded households a browser test or a walkthrough can ask for by cookie,
 * and the one check that makes asking safe.
 *
 * **It is a module of its own so the refusal can be tested.** `getRepository`
 * is where the store is chosen, and it cannot be reached by a unit test: it
 * calls `cookies()` and builds a Supabase client, so importing it drags a
 * request and an environment into the suite. The decision itself needs
 * neither — a cookie's value and whether this is production — which is the
 * shape `todayFor` and `forcedScrapeFailure` already use, and for the same
 * stated reason: the gate is testable without a build.
 *
 * **The households there are, by name** — eleven, of which nine hold data and
 * two hold nobody. The demo household is nine months of 2026 chosen to be
 * clicked at; the known case is August 2025, whose four totals come from the
 * family's own sheet (`specs.md` Part 4). They are kept apart because mixing
 * them would put the one month that means something into a store whose whole
 * point is that it means nothing — and an account holds no more than two
 * workers anyway (item 11), so a third worker was never the shape. `filed` is
 * the demo with two months confirmed and not exported, and the two that hold
 * nobody are last; why each is here is said where it stands.
 */
const seeds = {
  demo: devSeed,
  known: knownCaseSeed,
  filed: filedSeed,
  /** The demo as a family that has been filing as it goes — every ended month
   * confirmed, which is what a month with a file looks like now that the file
   * address refuses a month nobody confirmed (items 4, 17). */
  confirmed: confirmedSeed,
  /** The demo with one day of August 2026 marked twice, which the engine
   * refuses — the state the refusal card is drawn in (`seed.ts`). */
  refused: refusedSeed,
  /** The same with the first worker refused too — the household with nothing
   * left to state, which the list still has to render (`seed.ts`). */
  refusedBoth: bothRefusedSeed,
  /** One worker, refused, in a household that still has room: the refusal and
   * the add-worker card side by side. */
  refusedAlone: refusedAloneSeed,
  /** A refusal carrying no date, where the month is the whole locator. */
  refusedNoDate: refusedNoDateSeed,
  /** The demo with an open spell of sickness, which blocks the export until it
   * is closed — the one state the close-spell panel exists for (`seed.ts`). */
  openSpell: openSpellSeed,
  /**
   * A household with nothing in it, which is what every new account is.
   *
   * **It is here so the browser suite can reach the state a real account starts
   * in.** The flow that adds a worker begins on a screen that exists only while
   * there is no worker, and the other two seeds both have one — so without this
   * the only household that could be added to is the live Postgres one, and a
   * spec that created a worker there would leave it behind on every run.
   */
  empty: {},
  /**
   * An account registered a moment ago: nothing in it, and the one card of
   * item 32 still to be shown.
   *
   * **It is a second empty household and not a flag on the first**, because
   * `empty` is the store every add-worker spec drives — the wizard, the first
   * month, the gender inflections — and a card that opened itself over all of
   * them would be a card in the way of the specs that prove the flow it leads
   * to. Every other seed is a household that has been running, which is why
   * the flag defaults to shown-already (`createInMemoryRepository`).
   */
  fresh: { tutorialPending: true },
} as const;

type SeedName = keyof typeof seeds;

const DEFAULT_SEED: SeedName = "demo";

/** The cookie that names a seeded in-memory household in development. Without
 * it the request is in the signed-in person's household (`getRepository`). */
export const HOUSEHOLD_COOKIE = "household";

/**
 * Which seed a household name is built from — everything before the first
 * hyphen — and the demo seed for a name that matches none.
 *
 * **A seed name is one word**, `refusedBoth` and not `refused-both`, because
 * the hyphen is what separates the seed from the suffix. Spelled with one, a
 * seed name would be a prefix of the suffix grammar itself and the lookup
 * would need a longest-match rule to tell `refused` from `refused-both`.
 *
 * **The suffix is what gives a run its own store.** `known-e2e-7` is the known
 * case seeded fresh, separate from the `known` the user is clicking at, which
 * is what lets a browser spec sweep a range and open a month without leaving
 * that month behind in the store somebody else is looking at (`CLAUDE.md`
 * rule 9). A name nobody recognises is the demo household rather than an error:
 * this is a development store reached by a cookie anyone can set, and the
 * conservative answer to a name it does not know is the ordinary household.
 */
function seedOf(name: string): { seed: (typeof seeds)[SeedName]; key: string } {
  const head = name.split("-")[0];
  const known = head in seeds ? (head as SeedName) : DEFAULT_SEED;
  // Keyed by the whole name and not by the seed, so two names that share a seed
  // are two stores. Keyed by the *given* name, so an unrecognised one gets its
  // own demo household rather than sharing the default's.
  return { seed: seeds[known], key: name };
}

/**
 * The seeded household a request asked for, or `null` for "use the signed-in
 * person's".
 *
 * **Refused in production, and that check is the whole reason the cookie is
 * safe.** It is set by the browser and anyone can set one, so in production a
 * person who did would otherwise be handed a store that belongs to nobody and
 * outlives no restart. There the cookie is ignored and the household is the one
 * the session says it is.
 *
 * **Production wins over a name this module recognises**, which is the half
 * worth stating: a gate that only turned away what it did not understand would
 * hand `known` to anybody who typed it.
 */
export function seededHouseholdFor(
  value: string | undefined,
  production: boolean,
): { seed: (typeof seeds)[SeedName]; key: string } | null {
  if (value === undefined || production) return null;
  return seedOf(value);
}
