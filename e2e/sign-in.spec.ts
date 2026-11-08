import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { he } from "../src/lib/i18n/he";

/**
 * The sign-in step's own "done when" (build_plan.md stage 3), asked through the
 * browser:
 *
 *   an unauthenticated request to any screen lands on `/sign-in`, a confirmed
 *   address reaches the home screen with a household of its own, and a second
 *   sign-up at the same address wearing a `+` suffix is refused by the database.
 *
 * The middle one is `auth.setup.ts`: it signs in through these two fields and
 * every other spec in this directory runs on what it leaves behind, so a broken
 * sign-in screen fails the whole suite rather than one assertion. The first is
 * here.
 *
 * **The last is not, and cannot be.** Signing up sends a confirmation mail, and
 * Supabase's own mail service delivers only to the project's team and only
 * twice an hour — so a browser spec that signed up would fail on the mail
 * rather than on the rule it means to check, and would leave an unusable
 * account behind on every run. The sub-address refusal is asked of the live
 * database instead, by `scripts/check-one-address-one-account.mjs`, which is
 * where this repo already puts a check that needs the network (specs.md
 * Part 4).
 *
 * **Signed out on purpose.** These run with an empty storage state, which is
 * the state the setup project's session would otherwise hide.
 */
test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  /** The address is the run's own, so a re-run never meets the account the
   * last one made. */
  const address = (tag: string) => `e2e-${tag}-${Date.now()}@easesalary.test`;

  /** Generated per run. The account it belongs to is made and deleted inside one
   * test, so the value means nothing — and a literal beside the word "password"
   * is the shape `hooks/pre-commit` refuses, which it is right to do: the rule
   * cannot tell a throwaway from a real one. */
  const password = randomUUID();

  test("every screen redirects to the sign-in screen", async ({ page }) => {
    // Four addresses from four different stages, so this catches a route added
    // later that answered before the proxy rather than behind it.
    for (const address of ["/", "/payments", "/workers", "/reports"]) {
      await page.goto(address);
      await expect(page).toHaveURL(/\/sign-in$/);
      await expect(page.getByRole("heading", { name: he.signIn.signInTitle })).toBeVisible();
    }

    // And the shell is not around it: a person who can see the nav is already
    // signed in, so five tabs here would be five links back to this screen.
    await expect(page.getByRole("navigation", { name: he.nav.landmark })).toHaveCount(0);
  });

  test("a wrong password is refused in Hebrew, and says nothing about who has an account", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await page.locator('[data-field="email"]').fill(address("wrong-password"));
    await page.locator('[data-field="password"]').fill("not-the-password");
    await page.getByRole("button", { name: he.signIn.submitSignIn }).click();

    const failure = page.locator('[data-role="sign-in-error"]');
    await expect(failure).toHaveText(he.signIn.errors.badCredentials);

    // Still here. A refusal that navigated would be a refusal nobody read.
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  /**
   * **A fault is not a refusal, on the one screen where getting that wrong
   * costs the most** (`specs.md` item 30).
   *
   * Scenario: the authentication endpoint is made unreachable — the request is
   * aborted the way a dropped connection aborts it — and a correct-looking
   * sign-in is submitted.
   *
   * Expected: the fault sentence, which invites a second try, and **not**
   * `badCredentials`.
   *
   * **What it would catch**: exactly the state this repository was in until
   * now. `messageFor` answered every sign-in failure but an unconfirmed
   * address with "the email or password is wrong", so Supabase being
   * unreachable told the user their password was wrong — and the thing a user
   * does about that is change a password that was correct all along. Signed
   * out there is no bar, no other screen and nothing else to try, so the
   * sentence is the whole of what the application has to say.
   *
   * The network is aborted rather than the client stubbed: a fault here *is* a
   * network failure, and nothing short of one exercises the branch that reads
   * it (`isAuthRetryableFetchError`).
   */
  test("a sign-in that never reached the server is a fault and not a wrong password", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await page.route("**/auth/v1/token**", (route) => route.abort("failed"));

    await page.locator('[data-field="email"]').fill(address("unreachable"));
    await page.locator('[data-field="password"]').fill("whatever-it-is");
    await page.getByRole("button", { name: he.signIn.submitSignIn }).click();

    const failure = page.locator('[data-role="sign-in-error"]');
    await expect(failure).toHaveText(he.fault);
    await expect(failure).not.toHaveText(he.signIn.errors.badCredentials);

    // Hebrew to the last character: no fetch error, no status code, no host.
    expect(await failure.innerText()).not.toMatch(/[A-Za-z]/);

    // The form is still usable, so the second try the sentence invites is one
    // the user can actually make.
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(
      page.getByRole("button", { name: he.signIn.submitSignIn }),
    ).toBeEnabled();
  });

  /**
   * **An empty form is refused here and never sent** (the sign-in screen's own
   * check, ahead of Supabase's).
   *
   * Scenario: the sign-in screen is submitted with both fields blank, and then
   * with an address and no password.
   *
   * Expected: the same sentence both times, the screen unmoved, and — the half
   * that matters — no network request to the authentication endpoint, because
   * the point of checking here is that an empty submission is not a question
   * worth asking a server.
   *
   * **What it would catch**: the guard dropped, which sends a blank credential
   * to Supabase and shows whatever it answers — a sentence written for a wrong
   * password, on a form the user simply has not finished; and a guard that
   * refuses but lets the submission through behind the message, which is the
   * same request with a refusal drawn over it.
   */
  test("an unfinished form is refused without asking the server", async ({
    page,
  }) => {
    await page.goto("/sign-in");

    // Every call to the authentication endpoint during this test, counted.
    const attempts: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/auth/v1/token")) attempts.push(request.url());
    });

    const failure = page.locator('[data-role="sign-in-error"]');

    // Both fields empty.
    await page.getByRole("button", { name: he.signIn.submitSignIn }).click();
    await expect(failure).toHaveText(he.signIn.errors.missingFields);

    // An address and no password: still unfinished, and the same sentence.
    await page.locator('[data-field="email"]').fill(address("unfinished"));
    await page.getByRole("button", { name: he.signIn.submitSignIn }).click();
    await expect(failure).toHaveText(he.signIn.errors.missingFields);

    await expect(page).toHaveURL(/\/sign-in$/);
    expect(attempts).toHaveLength(0);
  });

  test("a second sign-up at an address that already has an account is not told mail is coming", async ({
    page,
  }) => {
    // **Supabase answers an existing address with a success**, deliberately: an
    // obfuscated user with no identities, so that the form cannot be used to
    // ask who has an account here. Taken at face value the screen said the mail
    // was on its way when nothing had been created, which is what the user met
    // on 2026-09-12. This is the assertion that would catch it coming back.
    //
    // The account is made through the admin API and **already confirmed**, so
    // no mail is sent and nothing here waits on one.
    const taken = address("already-taken");
    const id = await createConfirmedAccount(taken, password);

    await page.goto("/sign-in");
    await page.getByRole("button", { name: he.signIn.toSignUp }).click();
    await page.locator('[data-field="email"]').fill(taken);
    await page.locator('[data-field="password"]').fill(password);
    await page.getByRole("button", { name: he.signIn.submitSignUp }).click();

    await expect(page.locator('[data-role="sign-in-error"]')).toHaveText(
      he.signIn.errors.addressTaken,
    );
    // The half that actually broke: the reassuring sentence must not be there.
    await expect(page.locator('[data-role="sign-in-notice"]')).toHaveCount(0);

    // Deleted rather than left behind: this address is the whole subject of the
    // test, and a run that kept it would leave one dead account per run in a
    // real project.
    await deleteAccount(id);
  });

  /**
   * **The three boxes of one width read as one shape** (stage 20.3;
   * `prd/design-review.md` P4-03).
   *
   * Scenario: `/sign-in` signed out, at 1440x900 and at 390x844. The email
   * field, the password field and the submit button are the only place in this
   * application where boxes of a single width stand one above the other.
   *
   * Expected: all three the same height and the same corner. The figures are
   * the review's, not this code's: at 39px, 39px and 46px against one 16px
   * token they read as 82%, 82% and 70% of a pill, which is one token drawing
   * two shapes. A corner is read against the box that carries it, so the
   * answer is the shared height and the assertion is of their agreement rather
   * than of any one number.
   *
   * What it would catch: a padding change to either control that puts the
   * heights apart again -- the defect itself, which no screenshot asserts and
   * which looks like nothing in a diff.
   */
  test("sets the stacked fields and the button to one height and one corner", async ({
    page,
  }) => {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/sign-in");

      const boxes = await page.evaluate(() =>
        [
          '[data-field="email"]',
          '[data-field="password"]',
          'button[type="submit"]',
        ].map((selector) => {
          const el = document.querySelector(selector)!;
          const rect = el.getBoundingClientRect();
          return {
            height: Math.round(rect.height),
            width: Math.round(rect.width),
            radius: getComputedStyle(el).borderTopLeftRadius,
          };
        }),
      );

      const [email, password, button] = boxes;
      expect(password, `${width}px`).toEqual(email);
      expect(button, `${width}px`).toEqual(email);
      // 44px is what WCAG 2.5.8 counts a pointer target in, and the height the
      // three agree on is that one rather than whichever the padding fell to.
      expect(email.height, `${width}px`).toBe(44);
    }

    // **And the shared height is a floor, not a ceiling.** The spacing scale
    // is absolute pixels, so a box pinned at 44 cannot grow with the words in
    // it: at a 32px root the button's own label was clipped inside it, which
    // is a vertical failure and so invisible to the sideways measurement in
    // `root-font-size.spec.ts`. Each box is asked to hold its words, not to
    // keep its size.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    await page.waitForTimeout(200);
    const clipped = await page.evaluate(() =>
      [
        '[data-field="email"]',
        '[data-field="password"]',
        'button[type="submit"]',
      ].filter((selector) => {
        const el = document.querySelector(selector)!;
        return el.scrollHeight > Math.ceil(el.getBoundingClientRect().height) + 1;
      }),
    );
    expect(clipped).toEqual([]);
  });

});

/**
 * Signed in, which is how the rest of the directory runs.
 */
test("a signed-in person is not shown the sign-in screen again", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("navigation", { name: he.nav.landmark })).toBeVisible();
});

/**
 * **The one spec that reads the real household**, because it is the only one
 * that sets no `household` cookie: every other file opens a seeded store of its
 * own, and this account's Postgres household is empty until something creates a
 * worker in it (`src/lib/store.ts`).
 *
 * What it would catch is the failure that landing the Postgres repository first
 * produced: `workers[0]` of an empty list is `undefined`, so a screen about one
 * worker crashed on the first render a new account ever saw.
 */
test("a household with no worker in it says so, rather than drawing a screen about nobody", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator('[data-role="empty-household"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: he.emptyHousehold.title })).toBeVisible();

  // The bar stays: it is the frame and not a promise about data.
  await expect(page.getByRole("navigation", { name: he.nav.landmark })).toBeVisible();
});

/**
 * An account that exists and is confirmed, made the one way a browser cannot:
 * the admin API, which skips the mail. The service-role key is read in
 * Playwright's own Node process and never reaches the page.
 */
async function createConfirmedAccount(email: string, password: string): Promise<string> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRole) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");

  const response = await fetch(`${url}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: serviceRole,
      Authorization: `Bearer ${serviceRole}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });

  if (!response.ok) throw new Error(`could not create ${email}: ${response.status}`);
  return (await response.json()).id as string;
}

/** Takes the account and, by cascade, everything the sign-up left behind. */
async function deleteAccount(id: string): Promise<void> {
  await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/users/${id}`, {
    method: "DELETE",
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`,
    },
  });
}
