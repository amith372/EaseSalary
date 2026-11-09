// The half no fixture can prove: that the source pages still say what the
// parsers were written against, today, at the live addresses.
//
// The suite reads saved copies and never the network (specs.md Part 4), which
// is what keeps it fast and honest — and it is also why it goes on passing
// after a page has moved. This is the check that catches that, and it is
// meant to be run by hand rather than by anything automatic: a scrape whose
// verification is itself a network call would put the site's uptime back in
// front of a commit, which is the thing Part 4 removed.
//
// **Both sources are checked, and a failure of either is reported without
// stopping the other.** The second exists precisely because the first can
// stop answering (Part 3), so a run that gave up at the first would go silent
// exactly when the second is the thing worth knowing about.
//
// Run it from the repository root: node scripts/check-minimum-wage-page.mjs

import { parse } from "node-html-parser";

// Kept in step with src/lib/scrape/minimumWage.ts by hand. These are second
// copies on purpose: this file must be runnable with plain node, without a
// TypeScript step, or it stops being a check somebody actually runs.
const FIRST = {
  name: "kolzchut.org.il",
  url: "https://www.kolzchut.org.il/he/" + encodeURIComponent("שכר_מינימום"),
  read: (html) =>
    parse(html)
      .querySelectorAll(".emphasis-item-text")
      .map((node) => node.textContent)
      .find(
        (text) =>
          /החל מיום (\d{2})\.(\d{2})\.(\d{4})/.test(text) &&
          /([\d,]+(?:\.\d+)?)\s*₪\s*לחודש/.test(text),
      ),
};

const SECOND = {
  name: "btl.gov.il",
  url: "https://www.btl.gov.il/Mediniyut/GeneralData/Pages/שכר מינימום.aspx",
  read: (html) =>
    parse(html)
      .querySelectorAll("li")
      .map((node) => node.textContent.replace(/\s+/g, " ").trim())
      .filter((text) => /^שכר חודשי\s*:/.test(text))
      .find(
        (text) =>
          /החל ב-\s*(\d{2})\.(\d{2})\.(\d{4})/.test(text) &&
          /([\d,]+(?:\.\d+)?)\s*ש"ח/.test(text),
      ),
};

async function check(source) {
  let response;
  try {
    response = await fetch(source.url);
  } catch (error) {
    console.log(`${source.name}: UNREACHABLE — ${error.message}`);
    return false;
  }
  if (!response.ok) {
    console.log(`${source.name}: UNREACHABLE — status ${response.status}`);
    return false;
  }
  const statement = source.read(await response.text());
  if (statement === undefined) {
    console.log(`${source.name}: NOT FOUND — the page arrived without the statement in it.`);
    console.log("     The markup has moved; the saved fixture and the parser are stale.");
    return false;
  }
  console.log(`${source.name}: ${statement}`);
  return true;
}

const first = await check(FIRST);
const second = await check(SECOND);

// **Either one answering is enough for the application**, which is the whole
// point of there being two — so this exits non-zero only when neither does,
// and prints what it found either way.
if (!first && !second) {
  console.log("\nNeither source answered. The wage can only be typed by hand.");
  process.exit(1);
}
if (!first || !second) {
  console.log("\nOne source answered; the other is listed above with its reason.");
}
