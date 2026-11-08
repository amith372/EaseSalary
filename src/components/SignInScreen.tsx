"use client";

import { startTransition, useEffect, useMemo, useState } from "react";
import { acceptInvitation } from "@/app/sign-in/actions";
import { Card } from "@/components/Card";
import { busyAttrs, inputClass } from "@/components/Field";
import { LogoMark } from "@/components/icons";
import { he } from "@/lib/i18n/he";
import { supabaseInBrowser } from "@/lib/supabase/client";
import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";

/**
 * **The height the three stacked boxes share**, so that one radius token draws
 * one shape.
 *
 * This is the only screen where boxes of a single width stand one above the
 * other, and a corner is read against the box that carries it: at 39px the
 * fields' `radius-card-sm` read as 82% of a pill and the 46px button as 70%, so
 * two controls at one token read as two shapes. Equal heights make them one.
 *
 * 44px is the figure WCAG 2.5.8 counts a pointer target in, which `--spacing`
 * already pins `min-w-11` at for the same reason.
 *
 * **A floor and not a height.** The spacing scale is absolute pixels on
 * purpose, so a box fixed at 44 cannot grow with the words in it: with the
 * reader's own font size at 32px the button's label was clipped inside it,
 * measured. As a minimum each box still agrees at the ordinary size and each
 * grows past it when the words do.
 */
const stackedBoxClass = "min-h-11";

/**
 * The first screen the application has.
 *
 * **It draws no nav and sits outside the shell**: a person who can see the bar
 * is already signed in, so there is nothing above this screen to navigate with.
 *
 * **It has no artboard, and that is a decision rather than an omission**. One
 * wordmark, two fields and a button, built from the tokens in `globals.css` —
 * the same palette, type scale and controls every other screen uses.
 *
 * **The duplicate address is refused by the database and not here.** Signing up
 * with a `+` suffix beside an address that already has an account fails on the
 * unique index over the normalised form, and this screen only turns that
 * failure into a sentence. The same division `reviewWageConfirmation` draws: a
 * request crafted past this form meets the identical refusal, because nothing
 * about the rule lives in the form.
 */
export function SignInScreen({
  invitedEmail,
}: {
  /** The address an invitation link names (item 11). The person opens their
   * own account with it — nothing was created for them — so the form starts on
   * sign-up with the address filled in. */
  invitedEmail?: string;
}) {
  const supabase = useMemo(() => supabaseInBrowser(), []);

  const [mode, setMode] = useState<"signIn" | "signUp">(
    invitedEmail ? "signUp" : "signIn",
  );
  const [email, setEmail] = useState(invitedEmail ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    invitedEmail ? he.signIn.invited : null,
  );
  const [working, setWorking] = useState(false);

  /**
   * **One place decides what happens once somebody is signed in**, and it is
   * this, not the submit handler. A session arrives two ways — the form below,
   * and the confirmation link, which lands back here carrying a code the client
   * exchanges on load — and a screen that acted only on the form would leave
   * whoever followed the link sitting on the sign-in page already signed in.
   */
  useEffect(() => {
    /**
     * The household is created on the first sign-in and never mentioned. It
     * goes through `public.create_household()`, which migration 4 made the only
     * way in: a household and its first member are one call, so one can never
     * exist that nobody is able to read.
     */
    async function ensureHousehold() {
      // **Invitations first** (specs.md item 11). A person who opened an
      // invitation link joins that household here, before the check below —
      // otherwise their first sign-in would create an empty household of their
      // own and every screen would show that one instead. Only the link's token
      // accepts, and only for the address it was sent to; signing in without
      // the link joins nothing.
      await acceptInvitation();

      const { data: memberships } = await supabase
        .from("household_members")
        .select("household_id")
        .limit(1);

      if (memberships && memberships.length > 0) return;
      await supabase.rpc("create_household");
    }

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "INITIAL_SESSION") return;
      if (!session) return;

      // **The whole of it runs inside one transition**, not just the redirect.
      // Two things here update the router, and React refuses a *synchronous*
      // update that suspends -- error #441, which the boundary above catches
      // and draws as "something went wrong". `acceptInvitation` is a server
      // action, so returning from it refreshes this route, and by then the
      // session exists and the proxy sends that refresh to `/`; the redirect
      // below goes to the same place. Either one suspends, because `/` renders
      // against the database and has never been prefetched on a first sign-in.
      // Marking both as a transition is what lets them suspend: the account was
      // made and the household was made, and the screen reported a fault
      // anyway, which a reload then cleared.
      startTransition(async () => {
        await ensureHousehold();
        // **A document request, not a client-side navigation.** The session
        // cookie was written a moment ago and `/` renders entirely from it, so
        // the server has to be asked again in any case. Routing there in the
        // client asks React to replace the tree with one that suspends on the
        // database -- error #441 on a first sign-in, where `/` has never been
        // prefetched -- and the boundary above drew that as "something went
        // wrong" over an account that had in fact been created. A transition
        // does not cover this, because the router schedules its own update.
        // The rule below advises `useRouter().push()`, which is what this
        // replaced: a client-side route change here is the bug, not the fix.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
      });
    });

    return () => data.subscription.unsubscribe();
  }, [supabase]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    // **One attempt at a time, enforced here rather than by disabling the
    // button** — the busy control stays pressable by `DESIGN.md`'s rule, and
    // Enter in either field submits the form without touching it at all. A
    // second attempt sent while the first is in flight would race two sessions
    // onto the same screen.
    if (working) return;

    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError(he.signIn.errors.missingFields);
      return;
    }

    setWorking(true);
    try {
      if (mode === "signIn") {
        const { error: failure } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        // The redirect on success is the listener's, not this branch's.
        if (failure) setError(messageFor(failure, "signIn"));
        return;
      }

      const { data, error: failure } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        // **The bare origin and not `/sign-in`**, which is the address that
        // actually handles the code. GoTrue refuses to redirect anywhere but
        // its configured site URL and the allow-list beside it, and the site
        // URL is an origin with no path — so a link to `/sign-in` would be
        // answered with `redirect_to` refused rather than with a session. The
        // proxy carries the code across: an unauthenticated request to `/`
        // lands on `/sign-in` with the query intact, the client there exchanges
        // it, and the listener above creates the household and moves on.
        options: { emailRedirectTo: window.location.origin },
      });

      if (failure) {
        setError(messageFor(failure, "signUp"));
        return;
      }

      /**
       * **A second sign-up at an address that already has an account comes back
       * as a success, and this is the one signal that it was not one.** With
       * confirmation turned on, Supabase answers an existing address with an
       * obfuscated user carrying **no identities** rather than with an error —
       * deliberately, so that the form cannot be used to ask who has an account
       * here. Taken at face value it tells the person their mail is on the way
       * when nothing was created.
       *
       * It is read as "already taken" rather than left obfuscated because this
       * is a household's own application and not a public directory, and
       * because the alternative is a screen that lies. The sub-address form of
       * the same mistake is refused by the database instead, where it belongs:
       * that one creates a row and meets the unique index.
       */
      if (data.user && data.user.identities?.length === 0) {
        setError(he.signIn.errors.addressTaken);
        return;
      }

      // An address nobody can read does not become an account: Supabase is
      // configured to confirm, so there is no session yet and the person goes
      // to their mail.
      if (!data.session) setNotice(he.signIn.checkYourMail);
    } finally {
      setWorking(false);
    }
  }

  const title =
    mode === "signIn" ? he.signIn.signInTitle : he.signIn.signUpTitle;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ground px-4 py-10">
      {/* **The column the whole screen is**, 480px rather than 368.
          A 368px card centred in 1440 read as a small object in a large empty
          field: the biggest empty rectangle of the first screen measured
          530x900, 36.8% of it (`prd/design-review.md` P6-06). Widening the
          column is the half of that a centred card can pay — the user chose it
          on 2026-11-08 over standing the mark beside the card at a desktop
          width — and `DESIGN.md` carries what is left. A phone is unchanged,
          where the column has never been the limit. */}
      <div className="w-full max-w-120">
        {/* The wordmark as the top bar draws it, which is the mark this
            screen is the first to show. */}
        <div className="flex items-center justify-center gap-2.25 text-ink">
          <LogoMark className="size-8" />
          <span
            translate="no"
            className="text-title font-bold tracking-[-0.02em]"
          >
            {he.app.name}
          </span>
        </div>

        <p dir="auto" className="mt-2.5 text-center text-body text-ink-mute">
          {he.signIn.lead}
        </p>

        <Card radius="md" className="mt-6 px-6 py-7 sm:px-8 sm:py-8">
          {/* `title`, which is the step `DESIGN.md` records this screen at and
              the one the wider card has the room for. */}
          <h1 dir="auto" className="text-title font-semibold text-ink">
            {title}
          </h1>

          <form
            className="mt-5 flex flex-col gap-4"
            onSubmit={submit}
          >
            <label className="flex flex-col gap-1.5">
              <span dir="auto" className="text-body text-ink-warm">
                {he.signIn.email}
              </span>
              <input
                type="email"
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={`${inputClass} ${stackedBoxClass} text-start`}
                data-field="email"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span dir="auto" className="text-body text-ink-warm">
                {he.signIn.password}
              </span>
              <input
                type="password"
                autoComplete={
                  mode === "signIn" ? "current-password" : "new-password"
                }
                dir="ltr"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${inputClass} ${stackedBoxClass} text-start`}
                data-field="password"
              />
              {mode === "signUp" ? (
                <span dir="auto" className="text-meta text-ink-quiet">
                  {he.signIn.passwordHint}
                </span>
              ) : null}
            </label>

            {error ? (
              <p
                dir="auto"
                role="alert"
                data-role="sign-in-error"
                className="rounded-card-sm bg-chip px-3 py-2 text-body text-clay-deep"
              >
                {error}
              </p>
            ) : null}

            {notice ? (
              <p
                dir="auto"
                role="status"
                data-role="sign-in-notice"
                className="rounded-card-sm bg-sage-soft px-3 py-2 text-body text-sage-ink"
              >
                {notice}
              </p>
            ) : null}

            {/* **Busy, never disabled** (`DESIGN.md`, the forms section, which
                names this screen). The dim and `cursor-wait` are `busyAttrs`'s,
                the same ones every other pressed control in the application
                wears, and `aria-busy` is what says "working" to a reader that
                cannot see the colour change — on the one screen where the wait
                is a whole round trip to the Auth server and there is nothing
                else on the page to look at. The repeat press it admits is
                dropped by `submit`. */}
            <button
              type="submit"
              {...busyAttrs(
                working,
                `mt-1 rounded-card-sm bg-forest px-6 py-2 text-lead font-semibold text-surface transition-colors hover:bg-forest-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest ${stackedBoxClass}`,
              )}
            >
              <span dir="auto">
                {working
                  ? he.signIn.working
                  : mode === "signIn"
                    ? he.signIn.submitSignIn
                    : he.signIn.submitSignUp}
              </span>
            </button>
          </form>
        </Card>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signIn" ? "signUp" : "signIn");
            setError(null);
            setNotice(null);
          }}
          className="mt-4 w-full rounded-card-sm py-2 text-center text-body text-forest transition-colors hover:text-forest-deep hover:underline hover:underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-forest"
        >
          <span dir="auto">
            {mode === "signIn" ? he.signIn.toSignUp : he.signIn.toSignIn}
          </span>
        </button>
      </div>
    </main>
  );
}

/**
 * Supabase answers in English, and the screen speaks Hebrew. The three cases
 * worth telling apart are told apart; everything else is one sentence, because
 * a person cannot act on the difference between the rest.
 *
 * A wrong password and an unknown address give the same answer on purpose —
 * telling them apart turns the form into a way of asking who has an account
 * here.
 */
function messageFor(failure: AuthError, mode: "signIn" | "signUp"): string {
  // **A fault and not a refusal** (`specs.md` item 30), and it is checked
  // before anything else because the branches below read a *message* — a
  // request that never reached the Auth server carries none worth reading.
  //
  // Without this the `badCredentials` line below answered every sign-in
  // failure that was not an unconfirmed address, so Supabase being unreachable
  // told the user their password was wrong and they went and changed a
  // correct one. It is the worst screen in the application to say that on:
  // signed out there is nothing else to try and no other screen to go to.
  if (isAuthRetryableFetchError(failure)) return he.fault;

  const lower = failure.message.toLowerCase();

  if (lower.includes("not confirmed")) return he.signIn.errors.unconfirmed;
  if (mode === "signIn") return he.signIn.errors.badCredentials;

  // What the unique index over the normalised address raises comes back from
  // GoTrue as a database error rather than as a named one, so both shapes are
  // read as the same refusal: Supabase's own duplicate check, and ours.
  if (
    lower.includes("already registered") ||
    lower.includes("already been registered") ||
    lower.includes("database error")
  ) {
    return he.signIn.errors.addressTaken;
  }

  return he.signIn.errors.unknown;
}
