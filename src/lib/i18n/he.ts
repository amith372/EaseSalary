import { restEveOf, SATURDAY, SUNDAY, THURSDAY, FRIDAY } from "@/lib/dates";
import type { RestDay } from "@/lib/dates";
import type { ExpiringDocument } from "@/lib/engine/actionList";
import type { WarningKind } from "@/lib/engine/alerts";
import type { AdvanceKind, Gender } from "@/lib/engine/types";
import { formatAgorot, formatDays, formatRate } from "@/lib/money";
import type { NationalInsuranceBase } from "@/lib/types";

/**
 * **The weekly rest day is a term of the employment, so the words for it are
 * not fixed either** (specs.md item 5). A Saturday-resting worker reads
 * "שבת חופשית"; a Friday-resting worker must not. The sentences below
 * are therefore written once and inflected, rather than kept three times over —
 * the same argument Part 3 makes for having one export template and not one per
 * rest day: three copies of a wording that must not diverge is three places to
 * change it.
 *
 * Only four weekdays can ever appear. The three the law allows as the rest day
 * are Friday, Saturday and Sunday, and each of those has one rest-eve — the
 * working day before it — so Thursday joins them and nothing else can.
 *
 * **Gender is the trap, and it is why this is a table and not a concatenation.**
 * שבת is feminine and יום שישי and יום ראשון are masculine, so a sentence
 * that reads correctly for Hanna reads as broken Hebrew for exactly the workers
 * this generalisation exists to serve. The inflected words are written out per
 * gender rather than derived, because Hebrew agreement is not a rule a format
 * string can carry.
 *
 * The one-letter prefixes do compose, so they are not stored: ב + שבת is בשבת
 * and ב + יום שישי is ביום שישי.
 */
interface DayWords {
  /** "שבת", "יום שישי" — the day as a bare noun phrase. */
  bare: string;
  /** "שבת", "שישי" — the day before חופשי/ת, where the יום is dropped
   * ("שישי חופשי"). Everywhere else the full form reads
   * better: "עבודה ביום שישי", not "עבודה בשישי". */
  short: string;
  /** "שבתות", "ימי שישי" — what follows a number. */
  plural: string;
  /** "השבתות", "ימי השישי" — the definite plural. */
  pluralDefinite: string;
  /** שבת alone is feminine; the two יום forms are masculine. */
  feminine: boolean;
}

const DAY_WORDS: Record<number, DayWords> = {
  [SUNDAY]: {
    bare: "יום ראשון",
    short: "ראשון",
    plural: "ימי ראשון",
    pluralDefinite: "ימי הראשון",
    feminine: false,
  },
  [THURSDAY]: {
    bare: "יום חמישי",
    short: "חמישי",
    plural: "ימי חמישי",
    pluralDefinite: "ימי החמישי",
    feminine: false,
  },
  [FRIDAY]: {
    bare: "יום שישי",
    short: "שישי",
    plural: "ימי שישי",
    pluralDefinite: "ימי השישי",
    feminine: false,
  },
  [SATURDAY]: {
    bare: "שבת",
    short: "שבת",
    plural: "שבתות",
    pluralDefinite: "השבתות",
    feminine: true,
  },
};

/**
 * A sentence with values in it, as segments: a plain string is Hebrew, and a
 * `{ value }` is a date, an amount or a name the screen isolates in its own
 * `<bdi>` (`CLAUDE.md`). The values arrive already formatted, because the
 * formatters import this file.
 */
export type Said = (string | { value: string })[];

const DOCUMENT_NAMES: Record<ExpiringDocument, string> = {
  employmentPermit: "היתר ההעסקה",
  workVisa: "אשרת העבודה",
  passport: "הדרכון",
  medicalInsurance: "הביטוח הרפואי",
};

/**
 * What a lapse costs, on the three documents where it costs something.
 *
 * **Each sentence states the rule and not this document's moment**, so it reads
 * the same whether the date is still ahead or already past. It is drawn on the
 * warning only: that is where something can still be done about it.
 *
 * **Every one of them is a legal claim read off a source, never drafted from
 * what sounds right.** The permit and the visa are the Population and
 * Immigration Authority's procedure 5.3.0002, clause ד.15 — a worker may work
 * only while their own licence is valid and only with a patient whose permit
 * is, and work against that breaches the licence they were given. The
 * insurance is the caregiver-terms page `links.ts` already opens for it: the
 * cover is owed for the whole period of employment, and an employer who does
 * not provide it faces an administrative fine.
 *
 * **The passport carries none, and that is the point of the distinction** — its
 * warning fires with eighteen months still on it, where nothing has gone wrong
 * yet. A sentence there would say that a document in order is a problem.
 *
 * None of these is addressed to the user by gender: the application has never
 * asked who is using it, and none of them needs to name the worker.
 */
const DOCUMENT_LAPSE_COST: Partial<Record<ExpiringDocument, string>> = {
  employmentPermit:
    "עבודה אצל מטופל שאין לו היתר בתוקף היא הפרה של תנאי הרישיון שניתן לעבודה בישראל.",
  workVisa:
    "העבודה בסיעוד מותרת רק כל זמן שהרישיון בתוקף, ועבודה לאחר שפג תוקפו אינה עבודה כדין.",
  medicalInsurance:
    "הביטוח הרפואי הוא חובת המעסיק לכל תקופת ההעסקה, ומעסיק שאינו מקיים אותה צפוי לקנס מינהלי.",
};

/**
 * Every screen's name, in one place, because four things name a screen and a
 * name written twice is a name that stops agreeing with itself: the tab in the
 * bar, the holiday picker's way back, the heading on the screen itself, and —
 * since stage 9 — the help panel saying which screen settles a question.
 *
 * **A name here is year-free and worker-free**, which is what lets help use it:
 * the help screen is account-blind, so a name with a year or a worker in it
 * could not be said there. `he.holidays.title` is the picker's own heading and
 * takes the year after it; this is the screen's name.
 */
const SCREEN_NAMES = {
  home: "דף הבית",
  workers: "עובדים/ות",
  payments: "תשלומים",
  settings: "הגדרות",
  reports: "דוחות",
  alerts: "התראות",
  payslip: "דף המשכורת",
  beforeExport: "לפני הייצוא",
  holidays: "בחירת חגים",
  addWorker: "הוספת עובד/ת",
  /**
   * Not in the registry: help never answers a question by sending the user back
   * to help. It is here because the launcher and the screen's own heading must
   * say the same word — press `עוזר דיגיטלי` and land on a screen headed
   * `עזרה` and they read as two different things.
   *
   * **The user's name for it, 2026-10-01**, over the artboard's `עזרה`. It is
   * what the thing will be once stage 11 lands: the screen says where to press,
   * and the assistant that stages the press sits on this same screen. Naming it
   * for what it is becoming costs nothing now — the opening line already says
   * it answers where to press and does not press for you.
   */
  help: "עוזר דיגיטלי",
} as const;

/**
 * The controls a help step quotes, written once and read both by the control
 * itself and by the step that names it (specs.md item 24).
 *
 * **A step may never retype a label.** Help telling a family to press one word
 * while the button says another is worse than no help at all, and a button
 * renamed leaves nothing behind in a step that spelled the old name out — so
 * both read this one string and a rename moves the two together. It is the
 * `SCREEN_NAMES` pattern above, for the same reason.
 *
 * **Only the labels a step quotes are here.** A control no step names stays
 * where it is written; hoisting it would be a second place to look for it.
 */
const CONTROLS = {
  /** The month's calendar: the panel a drawn selection opens, and the presses a
   * half day of vacation takes inside it. */
  howToMark: "איך לסמן?",
  moreWithPart: "להוספת הערה / שינוי לחצי יום",
  partTaken: "כמה מהיום נלקח",
  halfDay: "חצי יום",
  markVacation: "חופשה",
  /**
   * Two controls, one wording: the alert's ready-made button and the
   * third-party section's own. They open the same panel on the same screen, so
   * a family that met one has to recognise the other, and the two are renamed
   * together.
   */
  recordThirdPartyPayment: "לרשום תשלום",
  paidFor: "על מה שולם",
  paidAmount: "כמה שולם",
  paidPeriod: "בגין אילו חודשים",
  paidOn: "מתי שולם",
  recordPayment: "לרשום",
  /** The advances section: giving one, and recording an instalment against one
   * that already exists. The two amounts are two fields in two panels, so they
   * are two keys that happen to share a word. */
  grantAdvance: "לתת מקדמה",
  advanceAmount: "סכום",
  advanceGivenOn: "מתי ניתנה",
  giveAdvance: "לתת",
  repayAdvance: "לפרוע",
  /** The one-off line: the button that opens the panel, and the fields in it. */
  addOneOffLine: "להוסיף שורה חד־פעמית",
  lineLabel: "על מה",
  lineAmount: "סכום",
  lineAddition: "תוספת",
  lineDeduction: "הורדה",
  addLine: "להוסיף",
  /** The kind chosen in `על מה שולם`, which is also the sheet's own name
   * for that row. */
  nationalInsuranceKind: "ביטוח לאומי",
} as const;

/** The words that agree with the day rather than describing it. */
const AGREEMENT = {
  feminine: {
    free: "חופשית",
    freePlural: "חופשיות",
    /** "שבת אחת", "יום שישי אחד" — Hebrew writes one as a word and puts it
     * after the noun, where every other count is a numeral before a plural. */
    one: "אחת",
    /** "סומנה" against the plural "סומנו", which is the same for both
     * genders and therefore is not in this table. */
    wasMarkedOne: "סומנה",
    pronoun: "היא",
    can: "יכולה",
    marked: "מסומנת",
    wasRecorded: "נרשמה",
    paid: "משולמת",
    isntSubtracted: "אינה נגרעת",
    counted: "נספרות",
    andSubtracted: "ונגרעות",
    arentPaid: "אינן משולמות",
    andArentDeducted: "ואינן מנוכות",
    them: "אותן",
  },
  masculine: {
    free: "חופשי",
    freePlural: "חופשיים",
    one: "אחד",
    wasMarkedOne: "סומן",
    pronoun: "הוא",
    can: "יכול",
    marked: "מסומן",
    wasRecorded: "נרשם",
    paid: "משולם",
    isntSubtracted: "אינו נגרע",
    counted: "נספרים",
    andSubtracted: "ונגרעים",
    arentPaid: "אינם משולמים",
    andArentDeducted: "ואינם מנוכים",
    them: "אותם",
  },
} as const;

/**
 * The worker themselves, as words — every form a screen needs in order to name
 * them without deciding for them which they are (specs.md Part 3).
 *
 * **The same argument as `DAY_WORDS` directly above, applied to the person
 * rather than to their day.** A sentence written once as "בדף שלה" reads as
 * broken Hebrew for half the workers the application serves, and the family
 * cannot correct it; the profile already knows which, so the sentence asks.
 *
 * **Whole words and never a suffix**, for the reason `sheet.genderTokens`
 * gives: Hebrew inflects a verb in more than its ending, so each form is
 * written out. The two tables are one — `genderTokens` draws its four
 * placeholders from here, because a sheet and the screen that previews it
 * saying different words about the same person is the one failure neither
 * would show on its own.
 *
 * **The inclusive `עובד/ת` is not in this table and is not a form of it.** It
 * belongs where no worker is chosen yet — the empty household, the wizard
 * before its first question — and where a sentence states the law rather than
 * describing this employment ("עובד/ת זר/ה בסיעוד מקבל/ת 2.25 נקודות"). Where
 * a worker is on screen, the application knows and says.
 */
interface WorkerWords {
  /** "שלה" / "שלו" — the possessive four of the wizard's own sentences end on. */
  hers: string;
  /** "לה" / "לו" — the dative: an advance given to them. */
  toHer: string;
  /** "עובדת" / "עובד" — the bare noun. */
  role: string;
  /** "העובדת" / "העובד" — the definite noun. */
  roleDefinite: string;
  /** "עבדה" / "עבד" — did they work that day. */
  worked: string;
  /** "שעבדה" / "שעבד" — the same verb as a relative clause. */
  thatWorked: string;
  /** "זכאית" / "זכאי" — what they are owed. */
  entitled: string;
  /** "חזרה" / "חזר" — back from a spell of sickness. */
  returned: string;
}

const WORKER_WORDS: Record<Gender, WorkerWords> = {
  female: {
    hers: "שלה",
    toHer: "לה",
    role: "עובדת",
    roleDefinite: "העובדת",
    worked: "עבדה",
    thatWorked: "שעבדה",
    entitled: "זכאית",
    returned: "חזרה",
  },
  male: {
    hers: "שלו",
    toHer: "לו",
    role: "עובד",
    roleDefinite: "העובד",
    worked: "עבד",
    thatWorked: "שעבד",
    entitled: "זכאי",
    returned: "חזר",
  },
};

/** The worker, as words. */
export function workerWords(gender: Gender): WorkerWords {
  return WORKER_WORDS[gender];
}

/** Their rest day, as words. */
function day(restDay: RestDay): DayWords {
  return DAY_WORDS[restDay];
}

/** Their rest-eve, as words: the working day before their rest day (item 14). */
function eve(restDay: RestDay): DayWords {
  return DAY_WORDS[restEveOf(restDay)];
}

/**
 * **A rest day the worker had off, as one term** — "שבת חופשית" for a
 * Saturday and "שישי חופשי" for a Friday.
 *
 * It is a word with its own gender and not a noun a sentence can be built
 * around, which is why the calendar's mark and the exported sheet's `F3` both
 * take it from here rather than each joining a day to an adjective
 * (specs.md Part 3).
 */
function freeRestDay(restDay: RestDay): string {
  return `${day(restDay).short} ${agrees(day(restDay)).free}`;
}

function agrees(words: DayWords) {
  return words.feminine ? AGREEMENT.feminine : AGREEMENT.masculine;
}

/**
 * Every user-facing string in the application, in one file (CLAUDE.md). Code,
 * comments and identifiers stay English; nothing here is a rule, only wording.
 *
 * A placeholder in square brackets — "[סכום]", "[מספר]" — is a value the
 * calculation engine has not supplied yet. It is written as a Hebrew string
 * rather than left blank so a screen built against fixtures reads as the canvas
 * draws it.
 */
export const he = {
  app: {
    /** The wordmark is Latin and stays Latin: it is a name, not a word. */
    name: "EaseSalary",
    description: "ניהול המשכורת החודשית של עובד/ת סיעוד — בלי אקסל ובלי נוסחאות.",
  },

  /**
   * What a fault says, and it is one sentence for every fault there is.
   *
   * **A fault is not a refusal.** A refusal names a reason the user can act on
   * and is worded per rule; a fault is the action never answering — the network,
   * the database, a throw on the server — so it has nothing to name. The
   * wording is the user's own (2026-09-27), and it invites a second try because
   * trying again is what actually helps here, which is exactly what a refusal's
   * wording must never say. **The way out is a refresh and not the home
   * page**, because this sentence is read signed out as well, and signed out
   * `/` bounces to `/sign-in` — an exit that loops is an exit that was never
   * offered.
   *
   * **It carries no detail of what went wrong**, and nothing may be added to it
   * from an error: a message can hold a worker id, a Postgres message or
   * ciphertext.
   */
  fault: "משהו השתבש, כדאי לנסות שוב או לרענן את הדף",

  /**
   * The way back out of a question asked before a press that destroys
   * something (`Confirm.tsx`).
   *
   * **The word is here and not beside each question**, so every confirmation in
   * the application is cancelled in the same word; the affirmative is each
   * question's own, because only the question knows what it is agreeing to.
   */
  confirm: { cancel: "ביטול" },

  /**
   * The screen behind an address the application does not have (`not-found.tsx`).
   *
   * **It is deliberately generic, and never worded about a worker.** A worker id
   * reaches this screen both when it is nonsense and when it is another
   * household's real id — `workerInSeries` answers null for both — so a sentence
   * naming a worker would tell the reader that someone else's id exists (the
   * user, 2026-09-27).
   *
   * **It is not a fault either**, so it does not invite a second try: the same
   * address will go on not existing. What it offers is the way to a screen that
   * does.
   */
  notFound: {
    title: "הכתובת הזו לא נמצאה",
    body: "אולי הקישור השתנה, ואולי הכתובת הוקלדה אחרת. אין כאן תקלה — פשוט אין מסך בכתובת הזו.",
  },

  /**
   * The way out of a screen that cannot be acted on — the 404 and the two error
   * boundaries. One string for all three, because they differ in what stopped
   * and not in where the reader is sent.
   *
   * **`he.month.refused.wayHome` is a different sentence on purpose.** A refusal
   * sends them to the calendar to correct a mark, so it names the errand; these
   * three have no errand to name.
   *
   * **`global-error.tsx` cannot import it** and spells it out instead, with its
   * reason beside it there.
   */
  wayHome: "לדף הבית",

  /**
   * The sign-in screen — the one screen in the application with no artboard.
   * One wordmark, two fields and a button, built out of the design system the
   *shell carries.
   *
   * **The word "household" appears nowhere here**, and that is item 11 as
   * written: the first sign-in creates one silently, and a family employing one
   * caregiver never meets the word at all.
   */
  signIn: {
    /** Signing in and signing up are one screen with two modes, because a
     * person arriving does not yet know which they are. */
    signInTitle: "כניסה לחשבון",
    signUpTitle: "פתיחת חשבון",
    lead: "המשכורת החודשית, החישוב והייצוא — במקום אחד.",
    email: "כתובת אימייל",
    password: "סיסמה",
    /** Supabase's own default, said here so that a refusal after the fact is
     * not the first time the rule is seen. */
    passwordHint: "לפחות שישה תווים.",
    submitSignIn: "כניסה",
    submitSignUp: "פתיחת חשבון",
    working: "רגע…",
    toSignUp: "אין לכם עדיין חשבון? לפתיחת חשבון",
    toSignIn: "יש לכם כבר חשבון? לכניסה",
    /** The confirmation the address has to pass before the account works. */
    /** Shown above the form to someone who opened an invitation link (item
     * 11): the form is already on sign-up with their address in it. */
    invited:
      "הוזמנתם להצטרף לחשבון משפחתי. פותחים חשבון עם הכתובת שהוזמנה — או נכנסים, אם כבר יש לכם חשבון עם הכתובת הזו.",
    checkYourMail:
      "שלחנו אליכם אימייל לאישור הכתובת. לוחצים על הקישור שבו, וחוזרים לכאן להיכנס.",
    errors: {
      /** Supabase answers a wrong pair and an unknown address with the same
       * message on purpose, and so does this. */
      badCredentials: "האימייל או הסיסמה אינם נכונים.",
      unconfirmed: "הכתובת עדיין לא אושרה. הקישור שנשלח אליכם ממתין בתיבת הדואר.",
      /** What the unique index refuses: a `+` suffix or, at Gmail, a dot. The
       * sentence says what happened rather than naming a normalisation, because
       * the person who typed it does not think of it as the same address. */
      addressTaken: "כבר קיים חשבון עם הכתובת הזו. אפשר להיכנס אליו כאן.",
      missingFields: "צריך למלא כתובת אימייל וסיסמה.",
      /** Anything the two above do not name. */
      unknown: "משהו השתבש. כדאי לנסות שוב.",
    },
  },

  /**
   * What a household that holds no worker yet is told.
   *
   * **A new account reaches this and not a calendar**, because every screen in
   * the application is a screen about one worker: their month, their balances, them
   * sheet. Until there is one, there is nothing for any of them to be about,
   * and a blank calendar would be a screen quietly pretending otherwise.
   */
  emptyHousehold: {
    title: "עוד אין כאן עובד/ת",
    /** **The one screen that stays inclusive on purpose.** Everywhere else the
     * profile settles the agreement (`workerWords`); here there is no profile
     * yet, so the sentence is written without a pronoun rather than picking a
     * gender for a worker nobody has described. */
    lead: "כל המסכים כאן מדברים על עובד/ת אחד — החודש, היתרות והגיליון. אחרי ההוספה, הכול נפתח.",
    /** The one thing there is to do on this screen, and now it leads somewhere.
     * Same words as the `העובדות` list's own control, so a family meets one
     * name for one flow. */
    add: "הוספת עובד/ת",
  },

  /**
   * The one card a family's first sign-in opens (specs.md item 32).
   *
   * **Nothing here states a rule, a rate or an entitlement.** An explanation
   * lives in exactly one place — the `?` beside the figure, and the reference
   * link beside the action (item 24) — so a sentence here that taught the
   * vacation ladder would be a second statement of it, drifting from the first
   * without anything looking wrong. What these say is what the application is
   * for and what a month looks like from the family's side.
   *
   * **Written to fit either reader** (item 31): the user's gender is never
   * asked for, so these are infinitives and nouns and never an imperative, and
   * the worker is `עובד/ת` because nobody has been described yet.
   */
  tutorial: {
    title: "נעים להכיר",
    lead: "כל המסכים כאן מדברים על עובד/ת אחד שגר/ה בבית. מה שצריך לעשות בכל חודש הוא שלושה דברים:",
    /** The rhythm of a month, in the order a month goes. Each is one line, and
     * each is a thing the family does rather than a thing the application
     * knows: the first is the only one that takes them time. */
    steps: [
      "לסמן בלוח מה שיצא דופן — חופשה, מחלה, חג או יום שנעבד בו.",
      "לאשר את החודש — הפרטים המסכמים שלו.",
      "לייצא גיליון אחד. היתרות נספרות לבד ועוברות לחודש הבא.",
    ],
    /** What the card is for: it ends at the step that adds a worker, because
     * until there is one there is nothing for any screen to be about. */
    lead2: "נתחיל מהוספת העובד/ת — אחרי זה הכול נפתח.",
    /** Same words as the empty household's own control and the list's, so one
     * flow carries one name wherever a family meets it. */
    add: "הוספת עובד/ת",
    /** The way out, which records the same thing the way in does: the card was
     * shown. A noun and not an imperative, like every control here. */
    skip: "דילוג",
    /** The row that re-opens it, on the panel's questions side. It names what
     * it opens rather than asking a question, because it is the one row there
     * that is not one. */
    again: "להציג שוב את ההסבר הקצר",
  },

  /**
   * The wizard that adds a worker — `EaseSalary - הוספת עובד`.
   *
   * **Four steps, and the fourth reports rather than asks.** Three collect and
   * one confirms what was saved, which is why "לצאת בלי לשמור" is honest right
   * up to the last button: nothing is written until it is pressed.
   */
  addWorker: {
    title: SCREEN_NAMES.addWorker,
    /** "שלב 2 מתוך 4". The numbers are substituted, so each is its own element
     * and neither is translated. */
    stepOf: { before: "שלב ", between: " מתוך ", total: "4" },
    leave: "לצאת בלי לשמור",
    back: "לשלב הקודם",
    cancel: "לבטל",
    next: "להמשיך",
    optional: "לא חובה",

    who: {
      title: "מי העובד/ת?",
      lead: "רק הפרטים ההכרחיים. אפשר להשלים את השאר אחר כך.",
      name: "שם מלא",
      nameHint: "כפי שמופיע בדרכון",
      namePlaceholder: "שם פרטי ושם משפחה",
      gender: "מין",
      /** Asked because the income-tax credit points turn on it and on nothing
       * else (item 17), so the reason is said rather than left to be guessed at.
       */
      /** The reason is said rather than left to be guessed at, in the short
       * form; the profile's own row carries the full sentence and is the same
       * choice, so the two labels come from there rather than being written
       * twice. */
      genderHint: "קובע את נקודות הזיכוי במס הכנסה, ואת לשון הפנייה בכל המסכים ובגיליון.",
      passport: "מספר דרכון",
      passportHint: "נשמר מוצפן, ונפתח רק כדי להציג אותו לך או להכניס אותו לגיליון.",
      passportPlaceholder: "מספר",
      country: "מדינת מקור",
      countryHint: "ממנה נלקחת רשימת החגים שלה.",
      /** The option the select opens on, which is a prompt and not an answer:
       * the country decides the worker's holiday list, so it is chosen and
       * never inherited from whichever country happens to be first. */
      countryPlaceholder: "לבחור מדינה",
    },

    when: {
      title: "מתי מתחילים?",
      lead: "התאריך קובע ותק, ולפיו מחושבים ימי חופשה, הבראה והזכאויות.",
      employedSince: "תחילת העסקה",
      employedSinceHint: "היום הראשון של העבודה",
      restDay: "יום המנוחה השבועי",
      restDayHint: "היום שבו אין עבודה. שישי, שבת או ראשון.",
      recuperationMonth: "חודש תשלום ההבראה",
      /**
       * **The twelve-month condition is said here, where the month is chosen.**
       * Recuperation is owed only after a full working year has been completed
       * (`specs.md` item 15; Kol Zchut, `דמי הבראה`, read 2026-09-12: "עובדים
       * שהשלימו שנת עבודה אחת (12 חודשים) לפחות במקום עבודתם זכאים לדמי
       * הבראה"). A family choosing a month without knowing that would read the
       * first empty year as a payment the application forgot.
       */
      recuperationMonthHint:
        "דמי הבראה משולמים פעם בשנה, ורק אחרי שהעובד/ת השלים/ה 12 חודשי עבודה. השנה נמדדת מיום תחילת ההעסקה ולא לפי השנה הקלנדרית.",
      /** Said under the control, because it is the consequence of the choice and
       * not a detail behind a "?": the month the employment began is the month
       * the first year closes in, so choosing it pays at the anniversary instead
       * of up to eleven months later. */
      recuperationMonthAdvice:
        "מומלץ לבחור את החודש שבו התחילה ההעסקה — כך התשלום הראשון מגיע מיד כשמלאו 12 חודשים.",
      /** Item 6's choice, offered only when the start date leaves two. */
      firstMonth: "מאיזה חודש מתחילים לחשב",
      firstMonthHint:
        "אפשר להתחיל מהחודש הקודם, כדי לחשב גם את המשכורת של החודש שהסתיים, או מתחילת השנה אם ההעסקה נמשכת מאז. חודשים מוקדמים יותר לא יופיעו באפליקציה.",
      /** The chip for the earliest choice, which is a run of months and not one
       * month: "מאז ינואר 2026" rather than "ינואר 2026", or three chips
       * read as three months to start in and the family cannot tell which one
       * catches the year up. */
      firstMonthSince: "מאז ",
      /**
       * What choosing it does, said at the control and not after the press
       * (item 6).
       *
       * **The empty months are the part to say out loud.** Balances are
       * replayed and never stored (items 7 and 13), so months with nothing
       * marked in them replay as months in which nothing was taken — which
       * inflates a balance the family eventually pays out. The sentence names
       * that and names the way out of it in the same breath, because the
       * months are ordinary months and marking one corrects every later one.
       */
      firstMonthCreates: (count: number): Said => [
        { value: String(count) },
        " החודשים שחלפו ייווצרו ויאושרו, לפי שכר המינימום שהיה בתוקף בכל אחד מהם. הם ריקים — בלי חופשה, מחלה או חגים — אז המאזנים ייספרו כאילו לא נוצלו ימים. אפשר לפתוח כל חודש ולתקן.",
      ],

      /**
       * The opening position (item 6), asked only when the employment began
       * before the first month. Each question carries the link to its rule.
       */
      opening: {
        title: "המצב שממנו מתחילים",
        lead: (gender: Gender) =>
          `ההעסקה התחילה לפני החודש הראשון באפליקציה, ולכן צריך לדעת מה כבר נצבר ומה כבר נוצל. אפשר לתקן הכול אחר כך בדף ${workerWords(gender).hers}.`,
        vacationDays: "ימי חופשה שכבר נצברו",
        sickDays: "ימי מחלה שכבר נצברו",
        balanceHint: "ימים שנצברו ועוד לא נוצלו, נכון לתחילת החודש הראשון.",
        vacationUsed: "ימי חופשה שכבר נוצלו השנה",
        holidayUsed: "ימי חג שכבר נוצלו השנה",
        usedHint: "מתחילת השנה ועד החודש הראשון באפליקציה.",
        recuperationPaid: "שולמו דמי הבראה לשנה הזו?",
        recuperationPaidHint:
          "לשנת העבודה הנוכחית. אם לא, התשלום יתווסף למשכורת של החודש הראשון.",
        yes: "כן",
        no: "לא",
        recuperationPaidIn: "באיזה חודש שולמו",
        advances: "מקדמה שעדיין נפרעת",
        advancesHint: (gender: Gender) =>
          `אם ניתנה ${workerWords(gender).toHer} מקדמה שעוד לא הוחזרה במלואה.`,
        advanceName: (number: number) => `מקדמה ${number}`,
      },
    },

    pay: {
      title: "כמה משלמים?",
      lead: "אפשר לשנות את הסכומים בכל שלב, גם אחרי שמתחילים.",
      salary: "שכר בסיס לחודש",
      /** The floor is shown rather than merely enforced: a refusal after the
       * fact is a rule the family met by breaking it (item 3). */
      salaryHint: { before: "לא פחות משכר המינימום, ", after: "." },
      restEveSupplement: "תוספת לערב יום המנוחה",
      restEveSupplementHint: "סכום לשבוע, אם סוכם כזה. אין חובה בחוק.",
      insurer: "הביטוח הרפואי משולם דרך",
      insurerHint: "הסוכנות, חברת הביטוח או קופת החולים — כפי שתרצו שיופיע בגיליון.",
      insurerPlaceholder: "שם",
      incomeTax: "מס הכנסה",
      incomeTaxHint: "החוק מחייב לנכות מס הכנסה. אפשר לשנות את הבחירה בכל שלב.",
      /** Three short notes under the three cards. The **names** of the modes
       * are the profile's own, so a family meets one name for one choice; only
       * the note is shortened here, because a wizard card cannot carry the
       * profile's full paragraph. */
      automaticNote: (gender: Gender) =>
        `לפי מדרגות המס שבתוקף ונקודות הזיכוי ${workerWords(gender).hers}.`,
      noneNote: "אם המס מוסדר במקום אחר.",
      percentageNote: "אם רואה חשבון נקב באחוז אחד.",
    },

    done: {
      title: "זהו, אפשר להתחיל",
      lead: (gender: Gender) =>
        `שמרנו את הפרטים. אפשר לשנות כל דבר בדף ${workerWords(gender).hers}.`,
      whatNow: "מה יקרה עכשיו",
      /** Three sentences, each about something the application actually does.
       * Nothing here promises a screen that does not exist.
       *
       * The step before this one asked which they are, so by the time these are
       * drawn the answer is in the draft and the sentences agree with it. */
      steps: (gender: Gender) => [
        `החודש הראשון ${workerWords(gender).hers} כבר מחכה בדף הבית — אפשר להתחיל לסמן בלוח.`,
        `יתרות החופשה והמחלה מתעדכנות מכאן בכל חודש, לפי הוותק ${workerWords(gender).hers}.`,
        `מספרי הדרכון והאשרה, התאריכים שלהם והמצב שממנו התחלנו — אפשר להוסיף ולתקן בדף ${workerWords(gender).hers}.`,
      ],
      toWorker: (gender: Gender) => `לדף ${workerWords(gender).hers}`,
    },

    /** Why a step cannot be left, in the words shown under the field itself.
     * One sentence each, because the wizard marks the field rather than
     * printing a list at the foot of a four-step form. */
    errors: {
      name: "צריך למלא שם.",
      gender: "צריך לבחור.",
      country: "צריך לבחור מדינה.",
      employedSince: "צריך תאריך תקין, למשל 01/04/2026.",
      employedSinceRange: "התאריך צריך להיות מ-01/01/2020 ועד שנה מהתאריך הנוכחי",
      restDay: "צריך לבחור יום.",
      recuperationMonth: "צריך לבחור חודש.",
      salary: "צריך לכתוב סכום.",
      belowMinimum: "השכר לא יכול להיות נמוך משכר המינימום.",
      supplement: "הסכום לא תקין.",
      incomeTaxMode: "צריך לבחור.",
      incomeTaxRate: "צריך אחוז בין 0 ל-100, למשל 2.5.",
      firstMonth: "צריך לבחור חודש.",
      openingDays: "צריך מספר ימים, למשל 12 או 2.5.",
      openingUsed: "צריך מספר ימים, למשל 3 או 0.",
      recuperationPaid: "צריך לבחור.",
      recuperationPaidIn: "צריך לבחור חודש.",
      openingAdvance: "צריך סכום, וההחזר לא יכול להיות גדול ממנו.",
      /** The save itself failed, which is not a field the user can correct. */
      save: "לא הצלחנו לשמור. אפשר לנסות שוב.",
      /** The household already holds two workers (item 11). Not a field either,
       * and unlike `save` trying again will not help. */
      householdFull: "בחשבון הזה כבר יש שתי עובדות, וזה המספר המרבי.",
    },
  },

  /**
   * Every screen the application has an address for, with what it settles.
   *
   * **The name is the screen's name everywhere** — the tab in the bar, the
   * holiday picker's way back, the help panel's answer — and the registry in
   * `src/lib/help/screens.ts` is what joins it to a route.
   *
   * **`settles` is what the screen decides, not what it looks like.** It is
   * the only sentence help has to match a question against before anything has
   * been scraped, so it names the things a user would ask about by name:
   * `settings` says the words שכר מינימום and מס הכנסה because a question
   * about either of them has nowhere else to land.
   *
   * It is worker-blind and year-free, because help never names a worker
   * (specs.md item 24), and it uses the inclusive עובד/ת for the same reason:
   * no worker is chosen on that screen.
   */
  screens: {
    home: {
      name: SCREEN_NAMES.home,
      settles: "מה החודש הסתכם בו, וסימון ימים בלוח",
    },
    workers: {
      name: SCREEN_NAMES.workers,
      settles: "מי העובדים/ות בחשבון, ומעבר לתיק של אחד/ת",
    },
    payments: {
      name: SCREEN_NAMES.payments,
      settles: "כל מה שמזינים לחודש ולא נובע מהלוח",
    },
    settings: {
      name: SCREEN_NAMES.settings,
      settles: "תנאי ההעסקה, הביטוחים והמסמכים",
    },
    reports: {
      name: SCREEN_NAMES.reports,
      settles: "איזה קובץ להוריד",
    },
    alerts: {
      name: SCREEN_NAMES.alerts,
      settles: "מה דורש טיפול ומה כבר טופל",
    },
    payslip: {
      name: SCREEN_NAMES.payslip,
      settles: "החודש שורה אחר שורה, כמו בגיליון",
    },
    beforeExport: {
      name: SCREEN_NAMES.beforeExport,
      settles: "אישור הנתונים שהחודש נסגר איתם",
    },
    /** The two the artboard's grid does not draw, and which the screen draws
     * anyway: its heading says `כל המסכים`, and both are addresses a question
     * is answered by sending someone to. */
    holidays: {
      name: SCREEN_NAMES.holidays,
      settles: "אילו תשעה ימי חג משולמים השנה",
    },
    addWorker: {
      name: SCREEN_NAMES.addWorker,
      settles: "פתיחת תיק לעובד/ת חדש/ה בחשבון",
    },
  },

  nav: {
    /** Read by a screen reader in place of the nav itself. */
    landmark: "ניווט ראשי",
    /** The first thing the keyboard reaches, and visible only while focused:
     * without it every screen begins with five tabs to walk past. */
    skip: "דילוג לתוכן",
  },

  /**
   * The `עזרה` screen (specs.md item 24).
   *
   * **Every sentence here points and none explains.** A topic says which screen
   * settles the question and where to press on it; the rule itself is a link
   * from `legalLinks` and the arithmetic behind a figure stays in the `?` beside
   * that figure. A second wording of either here is the manual item 24 refuses,
   * and it is the wording nobody would think to correct.
   *
   * **It is worker-blind and figure-blind**, which is what keeps the screen
   * clear of inflection, of the replay and of a refused month: `עובד/ת` is the
   * inclusive form on purpose, because no worker is chosen here.
   */
  help: {
    title: SCREEN_NAMES.help,
    /**
     * **The user's own wording, used verbatim.**
     *
     * It is impersonal — `ניתן`, never `אני` — so the screen is never given a
     * gender in any sentence it says, and it names all three kinds of answer
     * the panel gives: where to go, which presses a gesture takes, and what the
     * account itself knows. The marking is named last because it is the one
     * thing here that writes: a sentence is read as a proposal and waits for a
     * press (item 24).
     */
    lead: "כאן ניתן לשאול שאלות על הניווט באתר, על מה ללחוץ כדי לבצע פעולה, ועל מה שהחשבון עצמו יודע — יתרות, תשלומים ומועדים. אפשר גם לתאר סימון במילים ולאשר אותו בלחיצה.",
    /** What the launcher and the search field say. */
    ask: {
      /** The control at the foot of the frame that opens the card, and its
       * only visible text: a glyph alone cannot be translated (`CLAUDE.md`). */
      launcher: SCREEN_NAMES.help,
      label: "מה רוצים לעשות?",
      placeholder: "לכתוב כאן שאלה על החשבון או על האתר",
      submit: "לחפש",
      /** Under the field, as the artboard draws it. The two examples are
       * topics' own questions, shortened, and each is **a press and not a
       * quotation**: a question the reader has to copy out by hand is a
       * question most of them will not ask. The lead keeps its dash, which is
       * what introduces them. */
      examplesLead: "אפשר לכתוב בשפה חופשית —",
      examples: ["כמה ימי חופשה נשארו", "איך מזינים מקדמה"],
      /** Empties the field and puts the whole list back. */
      clear: "לנקות",
      /**
       * The way out of the panel, under the card and where the launcher stood
       * (`HelpPanel`).
       *
       * It is `he.alerts.reminders.close`'s word and not a second one: two
       * overlays closed by two different words in one application read as two
       * different gestures.
       */
      close: "סגירה",
    },
    /**
     * The answer card: where to go, what to press, and the rule beside it.
     *
     * **It carries no heading of its own.** In the thread each answer is headed
     * by the question it answers (`HelpConversation`), which names it where a
     * worded heading repeated above every turn would name none of them.
     */
    answer: {
      /** Above the screen's name, saying what the name is. */
      eyebrow: "המסך שמטפל בזה",
      /**
       * "לדף הבית" — the button that goes there.
       *
       * It is built here and handed over as one string, so the element holds a
       * single text node. Two JSX expressions side by side would be two sibling
       * text nodes, which is what Chrome swaps in place when it translates and
       * what then throws `NotFoundError` on `removeChild` (`CLAUDE.md`). The
       * same reason `he.holidays.backTo` is a function.
       */
      goTo: (screen: string) => `ל${screen}`,
      rule: "הכלל עצמו:",
    },
    /**
     * The questions the panel answers out of the household's own months, and
     * the frame around each answer (item 24, `help/answers.ts`).
     *
     * **`ask` is what the question is recognised by and never a heading.** It
     * is this entry's corpus in the matcher, exactly as a topic's own question
     * is its, so it is written the way a family would type it rather than the
     * way a screen would title it.
     *
     * **Nothing here states a figure or a rule.** The amounts, the months and
     * the dates come from the replay, each line's reasoning is the line's own
     * `explanation`, and the law is on the page the link opens — these words are
     * the sentence around them (item 24).
     */
    answers: {
      owedThisMonth: {
        ask: "מה צריך לשלם לעובד/ת החודש?",
        about: "המשכורת של החודש הנוכחי, והסכום שמגיע לעובד/ת",
        title: "התשלום לעובד/ת",
        forMonth: (month: string): Said => ["לחודש ", { value: month }],
        /** A worker whose first month has not begun: there is no month in the
         * replay, so there is nothing to quote and nothing to work out. */
        noMonth: "אין עדיין חודש מחושב לעובד/ת הזה/זו.",
        /**
         * What this list is and what it is not (item 24).
         *
         * **An answer that lists payments has to say which list it is giving.**
         * What goes to a third party is not part of what reaches the worker
         * (item 16) and is recorded on its own screen, and pension and
         * severance are outside what this application works out at all
         * (Part 1) — a family reading a salary list as the whole of what they
         * owe would be reading an answer this one never gave.
         */
        excludes:
          "זה מה שמגיע לעובד/ת. תשלומים לגורמים שלישיים — ביטוח לאומי, ביטוח רפואי ואגרות — נרשמים בנפרד ואינם חלק מהסכום הזה, ופנסיה ופיצויים אינם מחושבים באפליקציה.",
        /** The month has not ended, so what is drawn is a preview and says so
         * (item 21): a figure read as final in the middle of the month is a
         * figure that will change without anyone having been told it could. */
        running: "החודש עדיין נמשך, והסכום ישתנה ככל שיסומנו בו ימים.",
      },
      nationalInsuranceDue: {
        ask: "מתי וכמה משלמים ביטוח לאומי?",
        about: "התשלום הרבעוני לביטוח לאומי, והרבעונים שהסתיימו וטרם נרשמו",
        title: "ביטוח לאומי",
        /** Above the months of a quarter, each with what it put aside. */
        accrued: "מה נצבר בחודשי הרבעון",
        /**
         * The three months added up, which is what a family asking "כמה" is
         * asking for (the user, 2026-10-10).
         *
         * It is drawn under the months it is made of and named as an estimate
         * beside them, so the figure is never read as the bill itself.
         */
        accruedTotal: "סך הכל ברבעון",
        /**
         * **The estimate is named as an estimate every time it is shown.** The
         * sum actually billed has differed from it (item 19), and a figure a
         * family takes for the bill is a figure they will pay without checking.
         */
        estimateNote: "הערכה לפי האחוז שבתוקף — הסכום שייגבה בפועל עשוי להיות שונה.",
        /** The quarter running now, which is paid once it has closed. */
        next: (quarter: string, from: string): Said => [
          "הרבעון שרץ עכשיו, ",
          { value: quarter },
          ", משולם בדיעבד — ניתן לרשום אותו מ",
          { value: from },
          ".",
        ],
        /** Nothing is owed: every quarter that has ended was recorded. */
        allPaid: "כל הרבעונים שהסתיימו כבר נרשמו.",
      },
      visaFeeDue: {
        ask: "מתי משלמים אגרה להארכת ויזה?",
        about: "האגרה להארכת אשרת העבודה, לפי התאריך שבו האשרה פגה",
        title: "אגרה להארכת ויזה",
        due: (month: string, expires: string): Said => [
          "האגרה צפויה ב",
          { value: month },
          ", כי אשרת העבודה בתוקף עד ",
          { value: expires },
          ".",
        ],
        lastPaid: (amount: string): Said => [
          "בפעם הקודמת נרשמו ",
          { value: amount },
          ".",
        ],
        /**
         * The date the fee is worked out from is not stored, so there is no
         * month to name. **It points at the field instead of answering** — an
         * answer here would be a date the application invented (item 28).
         */
        noDate: "לא נשמר תאריך תפוגה לאשרת העבודה, ואין ממה לגזור את מועד האגרה.",
        noDateWhere: "בדף האישי של העובד/ת, בקטע המסמכים",
      },
      /**
       * What is owed to somebody other than the worker — the user's own
       * question of 2026-10-07, "what payments to 3rd things do i need to pay?"
       *
       * **The sentences for *why* a payment is owed are not here**, and
       * deliberately: a quarter that has ended is said in `alerts.entry`'s
       * words and a fee still ahead in `payments.upcoming`'s, so one payment
       * cannot read one way on the panel and another on the screen it is acted
       * on (`CLAUDE.md` rule 12). What is here is the frame and the one reason
       * no other screen has ever had to say.
       */
      thirdPartyDue: {
        ask: "מה צריך לשלם לגורמים שלישיים?",
        about: "ביטוח לאומי, ביטוח רפואי והאגרות — ומה מהם נותר לשלם",
        title: "תשלומים לגורמים שלישיים",
        /** Above the list, naming what the list is: what is left, and not the
         * catalogue of everything that exists (the user, 2026-10-11). */
        lead: "מה שנותר לשלם, או שחל עכשיו:",
        /**
         * Nothing is owed today. **It says what was checked and not only
         * "nothing"**, because a family reading a bare "אין" cannot tell a
         * household in order from a question the application failed to
         * understand.
         */
        nothing: "כל התשלומים לגורמים שלישיים שהגיע מועדם כבר נרשמו.",
        /**
         * A payment made once for this worker and never recorded.
         *
         * **Once per worker, not once per household** — the bureau charges it
         * for placing this worker and not again while that employment lasts, so
         * a second worker carries one of their own (`answers.ts`).
         */
        neverRecorded: "לא נרשם תשלום עדיין, והוא משולם פעם אחת לכל עובד/ת.",
        /**
         * Which list this is (item 24). **An answer that lists payments has to
         * say what it left out**, or the omission is read as an exemption:
         * pension and severance are outside what this application works out at
         * all (Part 1) and their row on the sheet stays empty on purpose.
         */
        excludes:
          "זו הרשימה שהאפליקציה עוקבת אחריה. פנסיה ופיצויים אינם מחושבים בה, והשורה שלהם בגיליון נשארת ריקה בכוונה.",
        /**
         * The kinds the application holds no date for, named so that an answer
         * is not read as the whole of what exists. It points at where they are
         * recorded instead of naming a month it was never given.
         */
        undated: (kinds: string): Said => [
          "ל",
          { value: kinds },
          " אין באפליקציה מועד, ולכן התשלום נרשם במסך תשלומים כשהוא נעשה.",
        ],
      },
      /**
       * A worker whose replay the engine refused (items 13 and 25): the answer
       * names the month that stopped it and does not draw a figure it does not
       * have. One refused month stops every month after it, so the month named
       * is the one at fault and not the one that was asked about.
       */
      refused: (month: string): Said => [
        "החישוב נעצר בחודש ",
        { value: month },
        ", ולכן אין מה להציג כאן עד שהחודש הזה יתוקן.",
      ],
      refusedWhere: "בדף הבית, בכרטיס שמעל הלוח",
      /** No worker in the account at all, which is every account until the
       * first profile is made. */
      noWorker: "אין עדיין עובד/ת בחשבון, ולכן אין על מי לענות.",
      /** While the server is reading the account. It is impersonal, like every
       * other sentence this screen says. */
      asking: "רגע, אוספים את הנתונים מהחשבון.",
      /** The read did not come back. It says what is missing and leaves the
       * screens below, as a question that reached nothing does. */
      failed: "לא ניתן לקרוא את נתוני החשבון כרגע.",
    },
    /**
     * A sentence read as an instruction: what would be marked, and the press
     * that marks it (item 24, `help/gesture.ts`).
     *
     * **Every sentence here is about a proposal and not about a marking.** The
     * card is drawn before anything is written and the words have to say so,
     * or a family reads the days as already marked and does not press.
     *
     * **It states no entitlement rule.** Why a day was refused is
     * `he.calendar.skipped`'s own sentence, said in the calendar's words
     * because it is the calendar's rule — one wording, wherever a sweep is
     * refused.
     */
    stage: {
      /** Above the card, saying what the list under it is. */
      eyebrow: "מה יסומן",
      /** "חופשה להאנה" — the mark and whose calendar it goes on. The kind is
       * `he.calendar.marks`' own word, so the card and the calendar cannot come
       * to call one mark two things. */
      forWorker: (mark: string, name: string): Said => [`${mark} ל`, { value: name }],
      /** The days themselves, headed by the range as the calendar words it. */
      range: (range: string): Said => [{ value: range }],
      /** How many days the press would change, under the list. */
      dayCount: (days: number) => (days === 1 ? "יום אחד" : `${days} ימים`),
      /** A holiday changes an answer and not a day, so what the press does is
       * said in those words (item 9). */
      holidayNote: "הסימון אומר שהעובד/ת עבד/ה בחג.",
      /** The press. It is the proposal's own verb, so the button says what the
       * card above it offered. */
      mark: "לסמן",
      /** The way out: the proposal goes and the thread stands. */
      dismiss: "לא לסמן",
      /** While the account is being read, and after the press while it is
       * being written. Impersonal, like every other sentence here. */
      working: "רגע, בודקים מול היומן.",
      /** The read or the write did not come back. */
      failed: "לא ניתן לעדכן את היומן כרגע.",
      /** The press landed. It names the days rather than repeating the range,
       * because a day inside it may have been refused. */
      done: (days: number) =>
        days === 1 ? "סומן יום אחד ביומן." : `סומנו ${days} ימים ביומן.`,
      /** Nothing in the range could take the mark, which is not a fault: the
       * reasons are listed under it. */
      none: "אין בטווח הזה יום שאפשר לסמן.",
      /** A holiday instruction over a range the year holds no holiday in. */
      noHoliday: "אין חג בטווח הזה.",
      /** The days the mark cannot take, above `he.calendar.skipped`'s reasons. */
      refused: "ימים שלא יסומנו",
      /** The way to the calendar itself, for everything the sentence cannot
       * say: a part of a day, a note, a correction. */
      toCalendar: "ליומן",
      /**
       * Whose calendar it is, asked where the household holds two and the
       * sentence named neither (item 24).
       *
       * **It is asked and never guessed**, which is where a marking parts
       * company with an answer: an answer about the wrong worker is read and
       * dismissed, a marking on the wrong worker's calendar is a day the family
       * has to find again.
       */
      whose: "ליומן של מי?",
      /** The range begins before the worker's first month, which the calendar
       * refuses too (item 6). */
      tooEarly: (month: string): Said => [
        "החודש הראשון של העובד/ת הוא ",
        { value: month },
        ", ואי אפשר לסמן לפניו.",
      ],
    },
    /**
     * Nothing matched.
     *
     * **It is not a fault and it does not invite a second try at the same
     * words.** What it offers is the list of screens below it, which is the
     * whole application — a help screen that says only "not found" has returned
     * the user to where they started.
     */
    noMatch: {
      title: "לא נמצאה שאלה מתאימה",
      body: "אפשר לנסח אחרת, או לעבור לשאלות הנפוצות ולבחור מתוך רשימת המסכים.",
      /** The press that takes them there, because the list is on the panel's
       * other side: a question that reached nothing still has to leave them the
       * whole application to choose from (item 24). */
      toScreens: "לשאלות הנפוצות",
    },
    /**
     * The two sides of the panel, named on the toggle at its head (the user,
     * 2026-10-10).
     *
     * `שאלות נפוצות` is the user's own wording for the pair of lists — the
     * questions families ask and what each screen settles — and `לשאול` is the
     * conversation itself.
     */
    sides: {
      /** What the toggle is, for a reader who meets the two buttons without
       * seeing which is pressed. */
      label: "מה מוצג בעוזר",
      ask: "לשאול",
      faq: "שאלות נפוצות",
    },
    topicsTitle: "מה שואלים הכי הרבה",
    screensTitle: "כל המסכים",
    screensNote: "מה שכל מסך מסדר",
    /**
     * The questions of the closed list, keyed as `HELP_TOPICS` keys them. The
     * count is not stated here, because the list grows when the user asks it to
     * (`topics.ts`) and a number in a comment is a number that goes stale.
     *
     * **`where` is the gesture and not a tour**: the fold to open, the control
     * to press. It is read after the screen's name, so it never repeats it, and
     * it is written once — the list row truncates it and the answer card gives
     * it whole, rather than the two carrying wordings that could drift.
     */
    topics: {
      /**
       * **The mark is named first, and that is not a stylistic preference.**
       * These two differ only in the mark chosen, and the list row truncates
       * `where` — so with the gesture first they drew as two identical rows
       * with the one word that tells them apart cut off the end.
       */
      markSick: {
        ask: "איפה מסמנים יום מחלה?",
        where: "בלוח של החודש בוחרים מחלה — לוחצים על היום, או גוררים על כמה ימים",
      },
      /** Asked for by the user on 2026-10-01, beside `markSick`: the same
       * gesture and the other mark, and the one a family makes most often. */
      markVacation: {
        ask: "איך מסמנים יום חופשה?",
        where: "בלוח של החודש בוחרים חופשה — לוחצים על היום, או גוררים על כמה ימים",
      },
      /**
       * The half day, which `markVacation` cannot carry: it is three presses
       * behind a fold, the part is chosen *before* the kind chip commits the
       * mark, and it is refused on a range — none of which a one-line `where`
       * can say (specs.md item 24).
       *
       * **It sits after the whole-day question and not before it.** The two
       * score the same on every word they share, so the registry's order is
       * what decides a tie, and the question a family asks most often is the
       * whole day.
       */
      markHalfVacation: {
        ask: "איך מסמנים חצי יום חופשה?",
        where: "בלוח של החודש, על יום אחד — בוחרים חצי יום לפני שלוחצים על חופשה",
        steps: [
          ["בלוח של החודש לוחצים על יום אחד. לא גוררים על טווח — חצי יום נרשם על יום בודד בלבד"],
          ["בחלון ", { value: CONTROLS.howToMark }, " לוחצים ", { value: CONTROLS.moreWithPart }],
          ["תחת ", { value: CONTROLS.partTaken }, " בוחרים ", { value: CONTROLS.halfDay }],
          ["לוחצים ", { value: CONTROLS.markVacation }, " — זו הלחיצה ששומרת את הסימון"],
        ] as Said[],
      },
      vacationLeft: {
        ask: "כמה ימי חופשה נשארו?",
        // Not "the rail on the right": a position that moves with the layout
        // is a sentence that goes stale without anything looking wrong.
        where: "בקטע היתרות שליד הלוח, בשורת החופשה",
      },
      /**
       * Asked for by the user on 2026-10-01.
       *
       * **It names the one-off line and says where the recurring one is set**,
       * because the two are made in different places and a family that could
       * not find the recurring one asked for it to be built when it already
       * existed (`he.payments.actions.lines.oneOffOnly`).
       */
      addPayment: {
        // Not "תשלום לחודש": that wording put the word for *month* in the
        // question, and every question a family asks about a month then reached
        // it as readily as the one about adding a line.
        ask: "איך מוסיפים תוספת או הורדה לשכר?",
        where:
          "בקטע תוספות והורדות שהוספת, בכפתור להוסיף שורה חד־פעמית. שורה שחוזרת בכל חודש נקבעת בדף האישי",
        /** The one-off line, press by press. The recurring one stays in `where`
         * and gets no steps: it is set on another screen, and a step list that
         * crossed screens would be two gestures in one list. */
        steps: [
          ["במסך התשלומים, בקטע תוספות והורדות שהוספת, לוחצים ", { value: CONTROLS.addOneOffLine }],
          ["ממלאים ", { value: CONTROLS.lineLabel }, " וכן ", { value: CONTROLS.lineAmount }],
          ["בוחרים ", { value: CONTROLS.lineAddition }, " או ", { value: CONTROLS.lineDeduction }],
          ["לוחצים ", { value: CONTROLS.addLine }],
        ] as Said[],
      },
      addAdvance: {
        /**
         * **`קיזוז` is in the question because it is the family's own word for
         * an instalment** — their sheet writes `קיזוז 1/4` and `קיזוז מקדמה 1`
         * where the application says `פירעון` — and the matcher scores the
         * question most heavily, so a word put here is a word that reaches this
         * topic from anywhere in a sentence. The two words are given as
         * alternatives rather than one being replaced: the application's own
         * screens say `מקדמה`, and a question naming only the sheet's word
         * would teach a name no button carries (item 16's rule, read the other
         * way round).
         */
        ask: "איך מזינים מקדמה או קיזוז?",
        /** Both gestures, because they are two: the advance is granted on one
         * button and an instalment recorded on another, and a family typing
         * `קיזוז` wants the second. */
        where:
          "בקטע מקדמות — בכפתור שמוסיף מקדמה חדשה, או בכפתור לפרוע שרושם קיזוז על מקדמה קיימת",
        /** Two gestures and so two halves: the first three steps give an
         * advance, the last two record an instalment against one that already
         * exists — which is what a family typing `קיזוז` came for. */
        steps: [
          ["במסך התשלומים, בקטע מקדמות, לוחצים ", { value: CONTROLS.grantAdvance }],
          ["ממלאים ", { value: CONTROLS.advanceAmount }, " וכן ", { value: CONTROLS.advanceGivenOn }],
          ["לוחצים ", { value: CONTROLS.giveAdvance }],
          ["לרשום קיזוז על מקדמה שכבר קיימת: באותה מקדמה לוחצים ", { value: CONTROLS.repayAdvance }],
          ["ממלאים ", { value: CONTROLS.advanceAmount }, " שנפרע ולוחצים ", { value: CONTROLS.repayAdvance }],
        ] as Said[],
      },
      /**
       * Recording a payment already made to the national insurance, which the
       * user asked for by name (2026-10-14).
       *
       * **Two ways in and one list**, because they open the same panel: the
       * alert's own ready-made button, which arrives with the kind and the
       * quarter already chosen, and the section's own. A list per third-party
       * kind would be six lists of the same five presses.
       */
      recordNationalInsurance: {
        ask: "איך מוסיפים תשלום לביטוח לאומי?",
        where: "בקטע תשלומים לגורמים שלישיים, או מההתראה על הרבעון שטרם נרשם",
        steps: [
          ["מההתראה על הרבעון לוחצים ", { value: CONTROLS.recordThirdPartyPayment }, " — ההתראה מגיעה עם הסוג והרבעון כבר מסומנים"],
          ["או במסך התשלומים, בקטע תשלומים לגורמים שלישיים, לוחצים ", { value: CONTROLS.recordThirdPartyPayment }],
          ["בשדה ", { value: CONTROLS.paidFor }, " בוחרים ", { value: CONTROLS.nationalInsuranceKind }],
          ["ממלאים את השדות ", { value: CONTROLS.paidAmount }, ", ", { value: CONTROLS.paidPeriod }, " וכן ", { value: CONTROLS.paidOn }],
          ["לוחצים ", { value: CONTROLS.recordPayment }],
        ] as Said[],
      },
      recuperationWhen: {
        ask: "מתי משלמים דמי הבראה?",
        where: "בקטע לקראת החודשים הבאים, שאומר באיזה חודש הם משולמים",
      },
      chooseHolidays: {
        ask: "איך בוחרים את תשעת החגים?",
        // The artboard writes this with an arrow glyph. An arrow inside a
        // Hebrew string is both untranslatable and a bidi hazard, so the path
        // is named in words (`CLAUDE.md`).
        where: "מגיעים לשם מהגדרות, בקטע חופשה, מחלה וחגים",
      },
      deductMedicalInsurance: {
        ask: "מותר לנכות ביטוח רפואי מהשכר?",
        where: "בקטע ביטוחים, ליד שם חברת הביטוח",
      },
      changeRestDay: {
        ask: "איפה משנים את יום המנוחה?",
        where: "בקטע תנאי ההעסקה, בשורת יום המנוחה",
      },
      monthNotConfirmed: {
        ask: "למה החודש עדיין לא מאושר?",
        where: "בשאלות שלפני הייצוא, שאחריהן החודש מאושר",
      },
    },
  },

  /**
   * The `דוחות` screen and the four files it offers.
   *
   * **Four cards, as the artboard draws them.** The national-insurance report
   * rests on the user's decision and on the card's own words rather than on a
   * numbered criterion.
   */
  reports: {
    title: SCREEN_NAMES.reports,
    lead: "כל קובץ כאן מוכן להורדה — לשמירה אצלך, לרואה חשבון או לביטוח הלאומי.",

    /**
     * **The closing line says what is true, which is not what the artboard
     * drew.** It drew "כל קובץ נשמר גם אצלנו", and no file is stored anywhere:
     * item 23 says the file is produced on request. What survives is the data,
     * and every file can be produced again from it — which is the reassurance
     * the drawn sentence was reaching for, and it is one the application can
     * actually keep.
     */
    closing:
      "הנתונים נשמרים, וכל קובץ אפשר להפיק מחדש בכל עת — גם אחרי שנים.",

    /** The month's own file, which `/month/export` produces. This screen links
     * to it rather than producing it a second way. */
    thisMonth: {
      /** The heading reads "המשכורת של אוגוסט 2026 לאקסל", and the month sits
       * inside it — so the sentence is kept as its two halves rather than as a
       * template, and each half is its own element beside the `<bdi>` that
       * isolates the month (`CLAUDE.md`, on Chrome's translation). */
      before: "המשכורת של",
      after: "לאקסל",
      action: "לייצא לאקסל",
      /** A worker with no months yet: the hero says so instead of offering a
       * file that cannot be produced. */
      none: "אין עדיין חודש לייצא.",
    },

    previousMonths: {
      title: "חודשים קודמים",
      all: "לכל החודשים",
      /**
       * The three figures a month can show, and **`נטו` is the one that is
       * always drawn** (specs.md Part 5).
       *
       * `ברוטו` appears only where income tax was withheld, because with
       * nothing withheld it equals the `נטו`; `שולם לעובד/ת` appears only where
       * an advance or a line below the total moved the figure, because
       * otherwise it equals the `נטו` too. A row that printed all three on an
       * ordinary month would print one number three times under three headings,
       * which reads as an error the family then goes looking for.
       */
      gross: "ברוטו",
      afterWithholding: "נטו",
      net: "שולם לעובד/ת",
      excel: "אקסל",
      payslip: "לדף המשכורת",
      /** A worker with no confirmed month yet, which is every worker on them
       * first day: an empty list with no sentence reads as a screen that
       * failed to load. */
      none: "עוד לא נשמר כאן אף חודש.",
      /**
       * Beside a year, how many of its months have been filed.
       *
       * **A year has a denominator where a month does not.** An untouched day
       * on the calendar is a correct day, so a fraction there would invent work
       * that does not exist; a year that has ended owes a sheet for each of its
       * months, and the list is one row longer every month with nothing saying
       * whether the year is finished.
       *
       * **`of` is the months the worker was employed in that year and is not
       * always twelve**, and neither figure counts a month that has not ended:
       * the question is whether what finished has been filed.
       *
       * Each figure is its own isolate (`docs/agents/rtl.md`).
       */
      madeOf: (made: number, of: number): Said => [
        "הופקו ",
        { value: String(made) },
        " מתוך ",
        { value: String(of) },
      ],
      /**
       * Why a month offers no file — the same two blocks `/month/export`
       * refuses on, worded in the same words.
       *
       * **The row says the reason instead of offering a link that fails.** The
       * route answers 409 for either of these (item 18, item 21), and a green
       * button that returns an error page is a defect. These reuse
       * `beforeExport`'s own sentences rather than adding a third wording for
       * one fact.
       */
      blocked: {
        monthNotBegun: "החודש עדיין לא התחיל",
        openSickSpell: "יש מחלה שעדיין פתוחה",
        /** Item 9: the preview pays for an unanswered holiday, and this is what
         * stops that reaching a filed sheet. */
        unansweredHoliday: "יש חג שעדיין לא נענה אם נעבד",
      },
    },

    more: {
      title: "דוחות נוספים",
      /** Every one of the four is an `.xlsx` and none is a PDF — the spec
       * exports `.xlsx` only, and the artboard offered PDF in three places
       * until job 3 removed them. */
      action: "לייצא לאקסל",
    },

    yearlySalary: {
      title: "סיכום שנתי",
      note: "כל מה ששולם לעובד/ת אחת בשנה, חודש אחרי חודש",
      month: "חודש",
      gross: "ברוטו",
      net: "שולם לעובד/ת",
      /** The last row, in the month column, over the year's own totals
       * (specs.md item 29). It names no year: the sheet's own title carries
       * it, and a row that repeated it would be the only place in the file
       * where the year is said twice. */
      total: 'סה"כ',
    },

    balances: {
      title: "חופשה ומחלה",
      note: "מה נוצל ומה נשאר, לפי תאריכים",
    },

    nationalInsurance: {
      title: "ביטוח לאומי לרבעונים",
      note: "מה שולם ומתי, לצורך הדיווח",
      paidIn: "שולם בחודש",
      covers: "בגין החודשים",
      amount: "סכום",
    },

    recuperation: {
      title: "דמי הבראה",
      note: "מה שולם ומתי, לפי שנות הותק",
      month: "חודש",
      yearsCompleted: "שנות ותק שהושלמו",
      days: "ימים",
      amount: "סכום",
    },
  },

  /**
   * `דף המשכורת` — the payslip as the family reads it.
   *
   * **It is the exported sheet's own layout seen on screen**, which is why its
   * lines are grouped by the sheet's columns and carry the sheet's own subtotal
   * names, where the month screen groups them by kind (specs.md item 5).
   *
   * The month's own note is shown here and written on the opening screen
   * (specs.md item 5); the link beside the others leads there.
   */
  payslip: {
    eyebrow: SCREEN_NAMES.payslip,
    /** "עבור חנה" — the name is its own element beside this one, never inside
     * a template, for the reason `CLAUDE.md` gives about Chrome's translation. */
    forWorker: "עבור",
    /** "אושר ב־…", the artboard's own words; the date is its own element. */
    confirmedOn: "אושר ב־",
    /**
     * The wage the month was **stored** as confirmed at, beside the day it was
     * confirmed on.
     *
     * **It is the figure written onto the month and never the one the rates
     * table offers for it today.** Those two part the moment a rate is
     * corrected after a month was filed, and until this line existed the
     * difference was readable on no screen — so a month confirmed at the wrong
     * wage looked exactly like one confirmed at the right one.
     */
    confirmedWage: "לפי שכר מינימום של",
    /** The tint block, and the bottom row of the composition card. It is the
     * money that actually reaches them — the code's `net` (Part 5). */
    total: "סך הכל תשלום לעובד/ת",
    composition: "מה מרכיב את הסכום",
    /** Column H, and the sentence that says why it sits outside their total
     * (item 16): the law permits deducting some of these and this application
     * deducts none. */
    thirdParty: "תשלומים לגורמים שלישיים",
    thirdPartyNote:
      "כסף ששולם החודש לגורם אחר. הוא אינו מתווסף למשכורת העובד/ת וגם אינו מנוכה ממנה, ולכן הוא יושב מחוץ לסכום שלה.",
    days: {
      title: "הימים בחודש",
      vacation: "ימי חופשה",
      sick: "ימי מחלה",
      holidaysWorked: "ימי חג שנעבדו",
      /** Drawn as an outline rather than a fill on the calendar, and named in
       * words here for the eye that has not learned the weights and for the
       * reader who cannot see them at all (item 9). */
      holidaysUnworked: "ימי חג שלא נעבדו",
      /** Their own rest day, so a Friday-resting worker reads about Fridays
       * (item 5). */
      freeRestDays: (restDay: RestDay) =>
        `${day(restDay).plural} ${agrees(day(restDay)).freePlural}`,
    },
    after: {
      title: "אחרי החודש הזה",
    },
    /** The three links the artboard ends with. */
    correct: "לתקן את החישוב",
    addNote: "להוסיף הערה לחודש",
    editNote: "לערוך את ההערה",
    allReports: "לכל הדוחות",
    /** The month's own note, above the links, where there is one. */
    note: "הערה לחודש",
    /** A month with nothing recorded, or one the worker does not have. */
    none: "אין עדיין חודש להראות כאן.",
  },

  header: {
    /** The bar carries the greeting, so the home screen needs no heading row of
     * its own — the row it saves is the one that made the page scroll. */
    /** By the hour on the user's own clock, keyed by `PartOfDay`. */
    greeting: {
      morning: "בוקר טוב",
      noon: "צהריים טובים",
      evening: "ערב טוב",
      night: "לילה טוב",
    },
    /** The panel the bell opens while it counts four warnings or fewer. */
    bell: {
      /** **Its own noun, and not the name of the page it opens.** The bell
       * counts what is *about to* lapse and `/alerts` lists that and every
       * blockage besides (item 27), so two correct counts sat under one word
       * and the smaller of them read as the page miscounting. `תזכורות` is
       * what the application already calls them three sentences down and in
       * the pop-up that switches them off; the pill was the one place that
       * said `התראות`, which is the page. Neither count moves. */
      name: "תזכורות",
      nothing: "אין תזכורות כרגע.",
      showAll: "הצג הכל",
    },
    /** Which worker every screen is about. The caption labels the group rather
     * than sitting above the name: a 62px bar has room for one line. */
    workerSwitcher: {
      showing: "מוצג/ת כרגע",
      previous: "לעובד/ת הקודם/ת",
      next: "לעובד/ת הבא/ה",
    },
  },

  placeholder: {
    amount: "[סכום]",
    /** Where a figure is not known yet rather than not supplied yet — the fee
     * nobody has paid before, which has no previous amount to show. A cell left
     * blank reads as one that failed to draw. It is `aria-hidden` at its one
     * call site: the row already says the month, the fee and why it falls due,
     * and a dash read aloud is noise. */
    notKnownYet: "—",
    /** What an empty amount field shows. Not a translatable sentence — it is
     * the shape of the figure being asked for — but it is text the user reads,
     * and every such string lives in this file (`CLAUDE.md`). */
    amountInput: "0.00",
    /** The same idea for a rate: decimals are allowed, so the shape shows one
     * rather than a whole number the user would read as the only kind. */
    percentInput: "0.0",
    count: "[מספר]",
    date: "[תאריך]",
    year: "[שנה]",
    name: "[שם]",
    /** Who the medical insurance is paid through, where the family has not
     * said. The seeds carry it rather than a real agency, because no family's
     * insurer belongs in the repository (Part 3). */
    insurer: "[חברת הביטוח]",
    workerName: "[שם העובד/ת]",
    description: "[תיאור]",
  },

  units: {
    days: "ימים",
    day: "יום",
  },

  money: {
    manual: "עודכן ידנית",
  },

  why: {
    /** The "?" button carries no visible text, so its label is its whole
     * meaning to a screen reader. */
    amountLabel: "איך חושב הסכום",
    balanceLabel: "איך חושבה היתרה",
    /** Follows the rule's own name: "ימי חופשה — באתר כל זכות". */
    linkSuffix: "באתר כל זכות",
  },

  calendar: {
    /** Said once a first day is pressed, because nothing else on the screen
     * says the second press is what finishes it. */
    secondClick: "לחצו על היום האחרון, או שוב על אותו יום",
    /** The three states a day of a range is in, said in the day's own label.
     * The anchor's marker is drawn, and a reader who cannot see it is told the
     * same thing in words (docs/agents/rtl.md). The open range and the closed
     * one read differently because while it is open a press is still owed. */
    rangeState: {
      anchor: "תחילת הטווח, לחצו על היום האחרון",
      range: "בתוך הטווח, לפני הלחיצה האחרונה",
      committed: "בטווח שנבחר",
    },
    /** The third of the navigation trio, and it moves the calendar by a month
     * like the other two: it jumps to the month containing today, never to a
     * day. It read "היום" until someone pressed it. */
    thisMonth: "החודש",
    previousMonth: "לחודש הקודם",
    nextMonth: "לחודש הבא",
    /** Sunday first — the week begins on Sunday and Sunday sits on the right. */
    dayNames: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"],
    monthNames: [
      "ינואר",
      "פברואר",
      "מרץ",
      "אפריל",
      "מאי",
      "יוני",
      "יולי",
      "אוגוסט",
      "ספטמבר",
      "אוקטובר",
      "נובמבר",
      "דצמבר",
    ],
    /** A function of their rest day, because one of the four names it: a
     * Saturday-resting worker reads "שבת חופשית" and a Friday-resting one
     * "שישי חופשי" (specs.md item 5). */
    marks: (restDay: RestDay) => ({
      vacation: CONTROLS.markVacation,
      sick: "מחלה",
      /** What a holiday's own cell says, in either weight. The **weight** is
       * what tells the two apart on the calendar — an outline for one they did
       * not work and a fill for one they did (specs.md item 9) — so the cell
       * says only that the day is a holiday, and the legend below names the two
       * states in words for the eye that has not learned the weights yet and
       * for the reader who cannot see them at all. */
      holiday: "חג",
      /** The weekly rest day the worker had off — an exception the user
       * recorded, not an entitlement. */
      freeRestDay: freeRestDay(restDay),
    }),
    /**
     * The one fact a month records about a holiday: whether they worked it
     * (specs.md item 9). The user never marks the day — the year's dates arrive
     * drawn — so this is a question and not a kind, and the two answers are the
     * whole of it.
     */
    holiday: {
      worked: "חג שנעבד",
      notWorked: "חג שלא נעבד",
      /** Item 9's third state. Named for the question nobody answered rather
       * than for a guess about the day, because that is what it is. */
      unanswered: "חג שטרם נענה",
      question: (gender: Gender) => `${workerWords(gender).worked} בחג?`,
      yes: (gender: Gender) => `כן, ${workerWords(gender).worked}`,
      no: (gender: Gender) => `לא ${workerWords(gender).worked}`,
    },
    selection: {
      /** "‎16–20 באוגוסט": the day numbers, then the month with its prefix. */
      separator: "–",
      inMonth: "ב",
      /** "יום" before the weekday name, which `dayNames` holds bare because the
       * calendar's column headings show it bare. שבת takes no prefix: it is a
       * name and not a numbered day. */
      weekdayPrefix: "יום ",
      dayCount: "ימים",
      oneDay: "יום אחד",
      /** A span running past the month's end is stored whole and shown clipped;
       * the overflow is said in words rather than silently truncated. */
      continuesInto: "נמשך אל תוך החודש הבא",
      /** An open spell of sickness, which is how one is normally recorded: on
       * the day they fall ill nobody knows the day they will return, so the
       * application does not ask for one (specs.md item 8). */
      stillOpen: "טרם הסתיימה",
      continuesFrom: "נמשך מהחודש הקודם",
    },
    /** The panel that opens once a range has been drawn and asks what the range
     * means. The kind is chosen after the days rather than before them. */
    picker: {
      title: CONTROLS.howToMark,
      /**
       * **The one control here that reaches the store**, beside three chips
       * that mark and a `ביטול` that closes. So it names its object: what it
       * deletes is the mark already on those days, never the range just drawn.
       * `למחוק` and not `לנקות`, the verb an override's own reset already
       * turned down for reading as either.
       */
      clear: "למחוק סימון קיים",
      cancel: "ביטול",
      cancelLabel: "לבטל בחירה",
      /**
       * How much of the day was taken, asked before the kind is chosen because
       * the kind chip is what commits the mark (specs.md item 7).
       *
       * The rule is said in words beneath both rows rather than left to be
       * discovered: only vacation among the three may be taken in part, so the
       * two kinds that may not are not offered while חצי יום stands.
       */
      part: {
        label: CONTROLS.partTaken,
        whole: "יום מלא",
        half: CONTROLS.halfDay,
        rule: (restDay: RestDay) =>
          `חופשה אפשר לקחת גם כחצי יום, והיא נגרעת מהמכסה באותו יחס. מחלה ו${day(restDay).short} ${agrees(day(restDay)).free} הם ימים שלמים.`,
      },
      /** Every action can carry a free-text note (specs.md item 5). It is
       * optional, and the placeholder says so rather than a label doing it. */
      /** The button the second row folds behind. It names both halves as
       * actions, because "+ חצי יום · הערה" read as a half day that already
       * carried a note; a range, which cannot be taken in
       * part, is offered only the note. */
      more: {
        withPart: CONTROLS.moreWithPart,
        noteOnly: "להוספת הערה",
      },
      note: {
        label: "הערה",
        placeholder: "במילים שלך — לא חובה",
      },
    },
    /**
     * A range applies to the days it legally can and says which it skipped and
     * why, rather than being refused whole over one day the user would then
     * have to go and find themselves.
     */
    skipped: (restDay: RestDay) => ({
      title: "ימים שלא סומנו",
      weeklyRest: `${day(restDay).bare} ${agrees(day(restDay)).pronoun} כבר יום המנוחה השבועי, ולכן ${agrees(day(restDay)).isntSubtracted} ממכסת החופשה`,
      notRestDay: `רק ${day(restDay).bare} ${agrees(day(restDay)).can} להיות ${agrees(day(restDay)).marked} כ${day(restDay).short} ${agrees(day(restDay)).free}`,
      /** A holiday is one of the marks a day can already carry: the year's
       * dates arrive drawn and are not the user's to sweep over (item 9). */
      alreadyMarked: "היום כבר מסומן",
      dismiss: "להסתיר",
    }),
  },

  /**
   * `/alerts` (specs.md item 27). Each entry of `actionList` is phrased here
   * from its key and fields; the engine returns none of these words.
   */
  alerts: {
    title: SCREEN_NAMES.alerts,
    lead: "כל מה שדורש טיפול, ומה שכבר טופל.",
    settingsLink: "להגדיר אילו תזכורות לקבל",
    /** Beside "הצג הכל", where a short list leaves the rest to the page. */
    more: (count: number): Said => ["ועוד ", { value: String(count) }],
    /** The two ends an entry of more than four months is named by
     * (`monthListLabel`, item 27). It says how far the months reach and not
     * how many there are, because the entry's own title already counts them
     * and a span said twice in two adjacent lines reads as two facts. */
    monthSpan: (first: string, last: string) => `מ־${first} עד ${last}`,
    /** The pop-up the link opens: the warning kinds and nothing else. */
    reminders: {
      title: "אילו תזכורות לקבל",
      /** The blockages, named so a user looking here for one learns why it
       * has no switch (specs.md item 27). */
      alwaysShown:
        "מוצגים תמיד, בלי אפשרות לכבות: ביטוח לאומי לרבעון, מסמך שפג תוקפו, חגים שטרם נבחרו, דמי הבראה החודש, שינוי בשכר המינימום, חודש שהסתיים ולא אושר.",
      close: "סגירה",
      kinds: {
        documentExpiring: "מסמך או ביטוח שעומד לפוג",
        standingLineEnding: "שורה קבועה שעומדת להיגמר",
        recuperationApproaching: "חודש הבראה שמתקרב",
        monthNotExported: "חודש שהסתיים ולא יוצא",
        seniorityYearTurning: "שנת ותק חדשה",
        advanceOutstanding: "מקדמה שעדיין בהחזר",
        vacationUnderSeven: "פחות משבעה ימי חופשה בשנה",
      } satisfies Record<WarningKind, string>,
    },
    open: "דורש טיפול",
    nothingOpen: "אין כרגע שום דבר שדורש טיפול.",
    done: "כבר טופל",
    nothingDone: "בתשעים הימים האחרונים לא נרשם דבר.",
    notNow: "לא עכשיו",
    /**
     * In place of "not now" on a month not yet exported.
     *
     * **The infinitive, as every other action in this file is**, and not the
     * imperative `סמן`. These three were the only strings that told the user
     * what to do in one gender: the application records the *worker's* gender
     * and inflects every sentence about them by it (`workerWords`), but it has
     * never asked who is using it, so a sentence addressed to the user is
     * written so that it fits either.
     */
    markHandled: "לסמן כטופל",
    /** The same, over the months of a card that stands for several: each is put
     * off by its own press (item 27's grouping), so the word leads a row of
     * months rather than sitting on one button. */
    markHandledEach: "לסמן כטופל:",
    /** One such press, named for the month it answers — four buttons drawn
     * alike are four buttons a screen reader cannot tell apart. */
    markHandledMonth: (month: string) => `לסמן את ${month} כטופל`,
    /** **It follows the law's own topic rather than leading it** — the topic
     * is what tells two of these links apart, and in a right-to-left line the
     * first characters are the ones the eye reaches. `RuleLink` carries the
     * order and the measurement. */
    whatTheLawSays: "מה אומר החוק",
    /** The chip beside a title. A blockage stops a correct salary; a warning
     * still has time in it. */
    /**
     * The boundary inside `דורש טיפול`: which of item 27's two lists the
     * cards under it belong to.
     *
     * **These were the per-card tags and are now said once each.** A tag on
     * every card repeats over eight cards exactly what two headings say twice,
     * and the difference between "this stops the calculation" and "a fee falls
     * due in eighty days" was carried by a dot shade.
     *
     * Drawn only where both groups have a card: a heading over an empty group,
     * or one heading alone, is a boundary that divides nothing.
     */
    seam: {
      blockage: "לטיפול עכשיו",
      warning: "תזכורת",
    },
    tag: {
      /** The one thing left on a card that its heading cannot say: how long a
       * document still has. Every other card carries no tag at all. */
      inDays: (days: number): Said => ["בעוד ", { value: String(days) }, " ימים"],
    },
    entry: {
      nationalInsurance: (quarter: string) => ({
        title: ["ביטוח לאומי לרבעון"] as Said,
        note: ["התשלום על ", { value: quarter }, " טרם נרשם."] as Said,
        action: CONTROLS.recordThirdPartyPayment,
      }),
      documentExpired: (document: ExpiringDocument, on: string) => ({
        title: ["פג התוקף של ", DOCUMENT_NAMES[document]] as Said,
        note: ["התוקף הסתיים ב־", { value: on }, "."] as Said,
        action: document === "medicalInsurance" ? "לרשום חידוש" : "לעדכן תאריך",
      }),
      documentExpiring: (document: ExpiringDocument, on: string) => ({
        title: [`תוקף ${DOCUMENT_NAMES[document]} עומד להסתיים`] as Said,
        note: (document === "passport"
          ? ["בתוקף עד ", { value: on }, ", ונשארו פחות משמונה־עשר חודשים."]
          : ["בתוקף עד ", { value: on }, ". כדאי לחדש לפני כן."]) as Said,
        // What it costs if nobody acts, on the three documents where it costs
        // something; `DOCUMENT_LAPSE_COST` says why the passport has none.
        consequence: DOCUMENT_LAPSE_COST[document],
        action: document === "medicalInsurance" ? "לרשום חידוש" : "לעדכן תאריך",
      }),
      /** The line's own words are the user's and are isolated rather than
       * translated (item 20). */
      standingLineEnding: (label: string, month: string) => ({
        title: ["שורה קבועה שעומדת להיגמר"] as Said,
        note: [
          "«",
          { value: label },
          "» נגמרת ב",
          { value: month },
          ", ואחרי החודש הזה היא לא תופיע יותר.",
        ] as Said,
        action: "להגדרות",
      }),
      advanceOutstanding: (number: number, outstanding: string) => ({
        title: ["מקדמה ", { value: String(number) }, " עדיין בהחזר"] as Said,
        note: ["נותרו להחזיר ", { value: outstanding }, "."] as Said,
        action: "לתשלומים",
      }),
      holidaysUnchosen: (year: number, chosen: string, allowance: string) => ({
        title: ["חגים לשנת ", { value: String(year) }, " טרם נבחרו"] as Said,
        note: [
          "נבחרו ",
          { value: chosen },
          " מתוך ",
          { value: allowance },
          " ימי חג. בלי זה החישוב של חודשי החג לא מדויק.",
        ] as Said,
        action: "לבחור חגים",
      }),
      recuperationDue: (month: string) => ({
        title: ["דמי הבראה ב", { value: month }] as Said,
        note: ["תעריף יום ההבראה טרם אושר לחודש הזה."] as Said,
        action: "לאשר לפני הייצוא",
      }),
      recuperationApproaching: (month: string) => ({
        title: ["חודש ההבראה מתקרב"] as Said,
        note: ["דמי ההבראה ישולמו ב", { value: month }, "."] as Said,
        action: "להגדרות",
      }),
      /** `required` is "7", or what a partial year accrued where that is less. */
      vacationUnderSeven: (year: number, days: string, required: string) => ({
        title: ["פחות מ־", { value: required }, " ימי חופשה ב־", { value: String(year) }] as Said,
        note: (required === "7"
          ? ["נוצלו ", { value: days }, " ימים השנה, והחוק מחייב לפחות שבעה."]
          : [
              "נוצלו ",
              { value: days },
              " ימים השנה. החוק מחייב לפחות שבעה, ומי שצברה פחות בשנה חלקית — את כל ",
              { value: required },
              " הימים שצברה.",
            ]) as Said,
        action: "לסמן חופשה",
      }),
      monthNotExported: (month: string) => ({
        title: [{ value: month }, " טרם יוצא"] as Said,
        note: ["החודש הסתיים וגיליון השכר שלו לא הופק."] as Said,
        action: "לייצא",
      }),
      monthUnconfirmed: (month: string) => ({
        title: [{ value: month }, " טרם אושר"] as Said,
        note: ["החודש הסתיים ושאלות האישור שלפני הייצוא לא נענו."] as Said,
        action: "לאשר את החודש",
      }),
      /**
       * The same two, where several months of one worker say the same thing:
       * one entry naming the months, with one action on it (item 27). The
       * action is a way in and not a promise to do them all at once — the
       * confirmation is answered a month at a time.
       */
      /** Its months are named on the buttons that put each of them off, so the
       * note says what is true of all of them and lists none. */
      monthsNotExported: (count: number) => ({
        title: [{ value: String(count) }, " חודשים טרם יוצאו"] as Said,
        note: ["החודשים הסתיימו וגיליונות השכר שלהם לא הופקו."] as Said,
        action: "לייצא",
      }),
      monthsUnconfirmed: (count: number, months: string) => ({
        title: [{ value: String(count) }, " חודשים טרם אושרו"] as Said,
        note: [
          "החודשים הסתיימו ושאלות האישור שלפני הייצוא לא נענו: ",
          { value: months },
          ".",
        ] as Said,
        action: "לאישור החודשים",
      }),
      minimumWageChanged: (was: string, now: string, from: string) => ({
        title: ["שכר המינימום השתנה"] as Said,
        note: [
          "מ־",
          { value: was },
          " ל־",
          { value: now },
          ", בתוקף מ־",
          { value: from },
          ". הוא יאושר לפני הייצוא הבא.",
        ] as Said,
        action: "להגדרות",
      }),
      seniorityYearTurning: (years: number, on: string) => ({
        title: ["שנת ותק חדשה מתחילה"] as Said,
        note: [
          "שנת העבודה ה־",
          { value: String(years + 1) },
          " מתחילה ב־",
          { value: on },
          ".",
        ] as Said,
        action: "לדף העובד/ת",
      }),
    },
    handled: {
      monthExported: (month: string): Said => ["גיליון השכר של ", { value: month }, " יוצא"],
      paymentRecorded: (payment: string, month: string): Said => [
        `תשלום ${payment} נרשם ב`,
        { value: month },
      ],
      recuperationConfirmed: (month: string): Said => [
        "דמי ההבראה של ",
        { value: month },
        " אושרו",
      ],
    },
  },

  status: {
    needsAttention: "צריך לטפל",
    settled: "הכול מעודכן",
  },

  home: {
    band: {
      slogan: "כל יום נחשב",
    },
    /** The side rail of דף הבית v4: what is left of each worker's balances,
     * and the way out to the export. */
    rail: {
      balances: "יתרות חופשה ומחלה",
      balancesNote: "נכון לסוף החודש הזה",
      exportNote: "גיליון השכר של החודש",
      /** Vacation marked in a month after the current one, said apart from the
       * balance (specs.md item 21): a month that is not valued has taken
       * nothing from a balance, and a day recorded with nothing on screen to
       * acknowledge it reads as a day that was not saved. The user's own
       * wording (2026-10-02). */
      markedAhead: "מסומן בחודשים הבאים",
    },
    /** The panel beside the calendar, which reads back the day last pressed. */
    day: {
      part: "חלק מהיום",
      note: "הערה",
      edit: "עריכת היום",
      previous: "ליום הקודם",
      next: "ליום הבא",
      /** One line under the kind, saying what the day does to the month. An
       * ordinary work day is not described at all. */
      notes: {
        vacation: "נגרע מיתרת החופשה",
        sick: "לא עובד/ת",
        freeRestDay: "יום המנוחה השבועי",
        holidayWorked: "חג שנעבד — משולמת תוספת",
        holidayNotWorked: "חג שלא נעבד",
        holidayUnanswered: "חג שטרם נענה",
      },
    },
    /** The month's own note (specs.md item 5): shown on the payslip and
     * written nowhere on the sheet. */
    note: {
      title: "הערה לחודש",
      hint: "מופיעה בדף המשכורת, ולא בגיליון שמיוצא.",
      save: "לשמור",
      saved: "נשמר",
      /**
       * The one refusal a note can meet (`changeMonth`'s `noMonth`).
       *
       * **It says the condition and not the missing row.** A month at or before
       * today is opened by the action before it writes, so the only month with
       * no record to carry a note is one that has not started — and "there is
       * no record for this month" would describe to the family an internal
       * thing they cannot see or act on, where the date they are looking at
       * says the whole of it.
       */
      noMonth: "אפשר לכתוב הערה רק לחודש שכבר התחיל.",
    },
    paid: {
      title: "מה שולם החודש",
      exportToExcel: "לייצא לאקסל",
      /**
       * Where the money card leads. **This card carries one link**, though v4
       * draws a second `לחישוב` in the header: the calculation is the opening
       * screen itself, so there is one screen further in, and it is the
       * payslip.
       *
       * The bottom figure of the card above is not named here — three screens
       * draw it and `bottomFigure` names it once, because a month with nothing
       * transferred calls it `נטו` and not `סך הכל תשלום לעובד/ת`.
       */
      fullSheet: "לצפייה בדף המשכורת המלא",
    },
    balances: {
      title: "יתרות",
      vacation: "ימי חופשה שנשארו",
      sick: "ימי מחלה שנשארו",
    },
  },

  /**
   * The payments screen (specs.md item 5). It is where everything that *records*
   * a payment lives — the additional payments and, in its own step, the payments
   * to third parties — while the opening screen answers what the month came to.
   *
   * The lead says what the screen is for rather than what is on it, because a
   * user arrives here from a summarised row beside the calendar and the first
   * thing they need to know is that this is where that row is made.
   */
  payments: {
    title: SCREEN_NAMES.payments,
    lead: "כאן נרשם כל מה שאינו נגזר מהלוח — מקדמות, מס הכנסה, ותוספות והורדות משלך. השורות האלה נכנסות לחישוב החודש, ומופיעות בפירוט בדף המשכורת.",
    /** The screen records one month at a time, so it says which (item 5). */
    forMonth: "החודש שנרשם",
    /** What falls due in the next twelve months (specs.md item 15). */
    upcoming: {
      title: "לקראת החודשים הבאים",
      lead: "תזכורות — אין מה לרשום כאן עדיין",
      empty: "אין תשלומים צפויים בשנה הקרובה.",
      recuperation: "דמי הבראה",
      recuperationNote: "לפי הותק. התעריף ליום מאושר בחודש עצמו, לפני הייצוא.",
      notes: {
        visaExtensionFee: "בחודש שבו אשרת העבודה פגה",
        /** The permit's two fees fall on one date, so this note names the other
         * one: two rows reading the same sentence would look like a duplicate
         * of one row rather than the two fees item 15 says they are. */
        workerVisa: "בחודש שבו היתר ההעסקה פג, יחד עם אגרת ההארכה",
        licenceFee: "בחודש שבו היתר ההעסקה פג",
        agencyFee: "שנה אחרי התשלום הקודם",
      },
      lastPaid: "שולם בפעם הקודמת",
    },
  },

  /**
   * What a month comes to, wherever it is drawn. The calendar and these figures
   * live on the opening screen; the keys keep their `month` name because what they describe is a month and not a screen, and the payslip
   * and `/reports` read several of them too.
   */
  month: {
    /** A month with nothing calculated for it that is neither before the first
     * month nor after the current one — which the replay does not produce, so
     * this is the fallback a screen draws rather than an empty card. */
    empty: {
      title: "החודש הזה עדיין ריק",
      body: "לא נרשם בו דבר, ולכן אין עדיין מה לחשב.",
    },
    /** A month after the current one (specs.md item 21): its calendar can be
     * marked, and it is not valued until it begins. */
    future: "החודש הזה עוד לא התחיל — המשכורת תחושב כשיגיע.",
    /**
     * A month the engine refused (specs.md item 25, Part 4), as the card above
     * the figures says it.
     *
     * **It says why the application stopped rather than only that it did.** A
     * refusal is the one moment the family is shown nothing at all, so the card
     * has to answer "what now" without them knowing anything about the
     * calculation: the reason itself is the engine's own sentence, and these
     * words are the frame around it.
     */
    refused: {
      /** Before the month's own name, which the card isolates (`CLAUDE.md`). */
      title: "אי אפשר לחשב את חודש",
      body: "היישום עצר ולא חישב את החודש הזה, כדי לא להציג סכום שנראה רגיל לגמרי אבל אינו נכון. אחרי תיקון הרישום החישוב ממשיך מעצמו.",
      /** Before the dates one refusal names, each of them isolated. */
      dates: "התאריכים שבהם מדובר:",
      /**
       * Why a screen showing a later month is showing this card. The balances
       * are replayed from the opening position (item 13), so the first month
       * that cannot be valued stops every month after it.
       */
      stopsLater:
        "כל החודשים שאחריו ממתינים לתיקון הזה, כי היתרות נגררות מחודש לחודש.",
      /**
       * The way out of a screen that states the refusal but cannot correct it.
       * It names the calendar rather than the screen, because what they have come
       * to do is fix a mark and "למסך הפתיחה" would tell them where to go
       * without telling them why.
       */
      wayHome: "ללוח החודשי לתיקון הרישום",
    },
    preview: {
      /**
       * The lines the user added, summed. One heading covers both directions,
       * so the sum may come out either way and the wording may not name only
       * one of them (item 20).
       */
      userLines: "תוספות והורדות שהוספת",
      userLinesWhy:
        "סיכום השורות שהוספת. הפירוט המלא — שורה־שורה, עם הסיבה שרשמת לכל אחת — נמצא במסך התשלומים ובקובץ האקסל, כי בתלוש כל תשלום חייב להופיע בנפרד.",
      /**
       * The two figures a month can show above its bottom one, and **the
       * user's own words for the first** (specs.md Part 5).
       *
       * `gross` is the month's own total before anything is withheld —
       * ₪9,307 in the August 2025 case, the third of criterion 1's four
       * figures, labelled at `A26` of the month template with the figure beside
       * it in `E26`. What is actually transferred is ₪7,307 there, the
       * fourth figure, labelled at `B29` with the figure in `E29` — and that
       * row moves down as the closing block grows, so the export derives it
       * (`layoutOf`) and nothing looks it up by number. It is named by
       * `bottomFigure` rather than here, because what it is called depends on
       * whether the month transferred anything at all.
       *
       * **`afterWithholding` is the one the sheet has no cell for**, and it is
       * the Hebrew נטו — which the code's own `net` is *not*. A month with no
       * income tax draws it alone, because it equals the ברוטו and two
       * identical figures under two headings is worse than one.
       */
      gross: "ברוטו",
      afterWithholding: "נטו",
      /** What is worth knowing about this month, drawn under the money card on
       * the opening screen and nowhere else: the payslip lays the figures out
       * and says nothing about what they imply. */
      warnings: "כדאי לדעת",
    },

    /**
     * The additional-payments group on the payments screen — the first of item
     * 5's three groups, and not beside the calendar: the month screen answers
     * what the month came to and everything that *records* something lives on
     * `/payments`. All four of item 5's contents are now in it — the income-tax
     * line, the lines the user adds, the advances and the manual overrides —
     * and the payments to third parties beside them (item 16). The card has no
     * heading of its own: the screen's is `payments.title`, and each section
     * heads itself.
     */
    actions: {
      /** Hospital overtime (specs.md item 20): typed, never calculated. */
      hospitalOvertime: {
        title: "שעות נוספות באשפוז",
        none: "לא נרשם",
        amount: "סכום לתשלום",
        amountHint: "ריק — אין תשלום החודש",
        note: "הערה (לא חובה)",
        save: "לשמור",
        rule: "עובד/ת סיעוד שגר/ה בבית המטופל אינו/ה זכאי/ת לפי החוק לתשלום על שעות נוספות, גם כשהמטופל מאושפז. אם המשפחה בוחרת לשלם על השעות בבית החולים, הסכום נרשם כאן, מופיע בגיליון החודש ונכלל בברוטו.",
      },
      incomeTax: {
        title: "מס הכנסה",
        /** The field is a *correction*, not an entry: the
         * figure beside the heading is the one the application worked out,
         * and this is how the user puts another one over it. */
        field: "סכום אחר, אם חושב אחרת",
        /**
         * **The correction can be typed as a share of the ‏ברוטו‎ and not only
         * as a sum**. A family told "2.5
         * percent" by an accountant had to work the sum out for itself, against
         * a ‏ברוטו‎ that moves every month — which is exactly the arithmetic
         * this application exists to take off them.
         *
         * What is *stored* is the amount either way: an override is an amount
         * put over a calculated figure, and a percentage left as a percentage
         * would re-derive itself the next time anything about the month moved.
         */
        unit: {
          amount: "סכום",
          percentage: "אחוז",
        },
        fieldPercentage: "אחוז מהברוטו, אם חושב אחרת",
        /** The arithmetic shown before it is saved, so a share is never a
         * number the user has to take on trust. */
        worksOutTo: (percent: string, gross: string, amount: string) =>
          `${percent}% מ־${gross} = ${amount}`,
        /** Said where the percentage cannot be turned into anything, so the
         * empty preview is explained rather than simply absent. */
        noGross: "אין לחודש הזה ברוטו שאפשר לחשב ממנו אחוז.",
        /**
         * **Shown in words beside the control and not behind the "?"**
         * (specs.md item 17). It is what the user has to know before they type,
         * and someone who does not know it deducts too much — a rule that is
         * merely reachable is reachable by the user who already suspects there
         * is something to find.
         */
        rule: "הסכום מחושב מהברוטו של החודש לפי מדרגות המס של אותה שנה, פחות נקודות הזיכוי. עובד/ת זר/ה בסיעוד בבית המטופל/ת מקבל/ת 2.25 נקודות זיכוי ואישה מקבלת חצי נקודה נוספת — הן נגזרות מהפרופיל ואין צורך להזין אותן. בשכר המינימום הזיכוי גדול מהמס, ולכן לא מנוכה מס בכלל.",
        /**
         * **The rule said above is the *automatic* mode's rule, so it is not
         * said under the other two**.
         * A worker set to a flat 2.5% is not taxed by the brackets at all, and
         * a paragraph explaining credit points beside their figure would be a
         * sentence that is simply untrue of the amount above it — which is the
         * worst kind of help, because it is the kind a family would act on.
         */
        ruleNone: (gender: Gender) =>
            `לפי ההגדרה בפרופיל של ${workerWords(gender).roleDefinite} לא מנוכה מס הכנסה בשום חודש. אפשר לשנות את זה בדף ${workerWords(gender).roleDefinite}, ואפשר גם להזין כאן סכום לחודש הזה בלבד.`,
        rulePercentage: (percent: string, gender: Gender) =>
            `לפי ההגדרה בפרופיל של ${workerWords(gender).roleDefinite} מנוכה ${percent}% מהברוטו בכל חודש, בלי קשר למדרגות המס ולנקודות הזיכוי. אפשר לשנות את זה בדף ${workerWords(gender).roleDefinite}, ואפשר גם להזין כאן סכום לחודש הזה בלבד.`,
        /** A calculated zero, which at the minimum wage is the ordinary
         * answer and not a line nobody filled in (item 17). */
        none: "לא מנוכה מס החודש",
        /**
         * What share of this month's ברוטו was actually withheld.
         *
         * **It is shown here and not on the profile**, because the automatic
         * mode arrives at a different percentage every month — the brackets are
         * progressive and the credit is a fixed sum — so this is the only place
         * in the application where the figure is about a month that exists. A
         * percentage beside the toggle would be a share of a month nobody
         * worked.
         */
        share: (percent: string) => `${percent}% מהברוטו החודש`,
        /** The same reminder the profile's control carries, so a family that
         * only ever opens this screen still meets it (item 17). */
        reminder: 'תזכורת: עפ"י החוק צריך לשלם מס הכנסה.',
        /** Where the figure came from, so the card says which of the profile's
         * three choices produced the amount above it. */
        from: {
          automatic: "חושב אוטומטית",
          none: "לפי ההגדרה בפרופיל: לא מנוכה מס",
          percentage: (percent: string) => `לפי ההגדרה בפרופיל: ${percent}% מהברוטו`,
          manual: "סכום שהוזן ידנית לחודש הזה",
        },
        save: "לשמור",
        /**
         * **This field's own version of the amount refusal, and it may not say
         * "greater than zero".** Zero is an ordinary entry here (item 17) while
         * a line the user adds refuses it (item 20), so one sentence serving
         * both would state the wrong rule beside one of them — and beside this
         * one it would tell them that the figure they are allowed to type is not
         * allowed.
         */
        notANumber: "צריך להקליד סכום — מספר, בלי מינוס. שדה ריק מחזיר לסכום שהיישום חישב, ו־0 פירושו שהחלטת שלא לנכות מס החודש.",
      },
      lines: {
        /** The list carries the preview's own heading. One thing, one name:
         * a summarised row above and the lines it summarises below must not
         * read as two different things (specs.md Part 5). */
        empty: "לא הוספת שורות לחודש הזה.",
        add: CONTROLS.addOneOffLine,
        /**
         * **Both kinds of line exist and only one of them is made here**, said
         * where the user is standing rather than left to be discovered: a
         * recurring addition or deduction is a term of the employment and is
         * set once on the worker's page, and a family that could not find it
         * asked for it to be built. It was already built. The
         * sentence and the link are the fix, because a feature nobody can find
         * is not a feature the user has.
         */
        oneOffOnly: "שורה שמופיעה בחודש הזה בלבד — תוספת או הורדה.",
        standing: (gender: Gender) =>
          `שורה שחוזרת בכל חודש נקבעת פעם אחת בדף ${workerWords(gender).roleDefinite}`,
        label: CONTROLS.lineLabel,
        labelHint: "במילים שלך — כך זה יופיע בדף המשכורת",
        amount: CONTROLS.lineAmount,
        note: "למה",
        noteHint: "לא חובה, אבל זה מה שיסביר את השורה בעוד שנה",
        submit: CONTROLS.addLine,
        /** The same panel, reopened over a line that already exists (item 20).
         * The verb changes because the gesture does: adding makes a line and
         * this one corrects the line they are looking at. */
        edit: "לתקן",
        editLabel: (label: string) => `לתקן את השורה "${label}"`,
        save: "לשמור",
        cancel: "ביטול",
        remove: "להסיר",
        /** The button shows the word above, which is the same word on every
         * line; this names *which* line it removes, for a reader who reaches
         * the button without the row around it. */
        removeLabel: (label: string) => `להסיר את השורה "${label}"`,
        direction: {
          addition: CONTROLS.lineAddition,
          deduction: CONTROLS.lineDeduction,
        },
        /**
         * **Named for what the choice does and not for the row it lands under**
         * (specs.md Part 1: the option that requires the user to know less).
         * A chip reading "בתוך הברוטו" names a row the preview does not always
         * draw — a month withholding nothing shows no ברוטו at all (item 17) —
         * so the chip says the consequence and the sentence under it names the
         * figure for the user who thinks in those terms.
         */
        placement: {
          beforeGross: "חלק מהשכר של החודש",
          afterGross: "רק מהתשלום בסוף",
          beforeGrossWhy: "נכנס לברוטו, ולכן גם להערכת הביטוח הלאומי.",
          afterGrossWhy:
            "משנה רק את הסכום שמועבר בסוף החודש, ולא את הברוטו ולא את הערכת הביטוח הלאומי.",
        },
      },
      /**
       * The advances, given and repaid (specs.md item 20).
       *
       * **The number is the application's and the user never types one**, so
       * every sentence here names an advance by a number they read rather than
       * one they have to remember — and a repayment is chosen from the advances
       * they have rather than typed against a number.
       */
      advances: {
        title: "מקדמות",
        empty: "לא נרשמו מקדמות.",
        /** The number is written into the sentence because it is what the
         * workbook calls the advance and what the salary sheet's own row says
         * (item 20). */
        name: (advanceNumber: number) => `מקדמה ${advanceNumber}`,
        given: "ניתנה",
        /** The day the money was handed over, read from any month of the
         * employment (item 20). The preposition is on the label and the date is
         * isolated beside it, because a date is a mixed run and a sentence
         * holding one cannot give it its own isolate (`CLAUDE.md`). */
        givenOnShown: "ניתנה ב-",
        repaid: "נפרעו",
        outstanding: "נותרו",
        settled: "נפרעה במלואה",
        /** Given before the application existed, so no month granted it
         * (item 6) — and so no month is too early to repay it in. */
        fromOpening: "מלפני תחילת השימוש ביישום",
        grant: CONTROLS.grantAdvance,
        repay: CONTROLS.repayAdvance,
        repayLabel: (advanceNumber: number) =>
          `לרשום פירעון של מקדמה ${advanceNumber}`,
        /** This month's own movements, listed under the advances they belong to
         * — the group itemises what the preview summarises (item 20). */
        thisMonth: "נרשם החודש",
        movement: {
          granted: "מקדמה שניתנה",
          repaid: "מקדמה שנפרעה",
        },
        amount: CONTROLS.advanceAmount,
        note: "למה",
        noteHint: "לא חובה, אבל זה מה שיסביר את השורה בעוד שנה",
        /** The day the money was handed over, which the family's own workbook
         * records by naming the advance after it (item 20). The hint says the
         * month it has to fall in, because that is the only thing refused about
         * it — so the refusal is read before the press and not after it. */
        givenOn: CONTROLS.advanceGivenOn,
        givenOnHint: (month: string) => `יום מתוך ${month} — החודש שהמקדמה נרשמת בו.`,
        /**
         * Splitting a grant into repayments as it is given (specs.md item 20).
         *
         * **It is offered and never demanded.** An empty count is a grant on its
         * own, exactly as before; a family that agreed the repayment at the
         * moment they handed the money over types how many months, and the
         * application proposes the amounts rather than asking them to divide
         * ₪5,000 by three.
         *
         * **What it writes is ordinary repayments and the wording says so**, in
         * the closing sentence: nothing here is a schedule the application will
         * remember, so each month's figure can be corrected on its own month
         * afterwards and none of the others move with it.
         */
        split: {
          title: "פריסה לפירעונות",
          months: "על פני כמה חודשים",
          monthsHint:
            "לא חובה. מהחודש שבו ניתנה המקדמה והלאה. אפשר לשנות אחר כך כל סכום בחודש שלו.",
          /** A count that is not a span the application writes. It is said in
           * the form rather than left to the press, because a number outside the
           * range would otherwise save a grant with no split at all — which is
           * not what the user asked for and not what they would see. */
          monthsRefused: (limit: number) =>
            `אפשר לפרוס על פני חודש אחד עד ${limit} חודשים.`,
          /** Beside each month's own field. The month is a mixed run and is
           * isolated where it is drawn, so it is passed in rather than written
           * into a sentence here. */
          perMonth: (month: string) => `פירעון ב${month}`,
          /** Under the fields: what the instalments come to against what was
           * given. Both figures are drawn isolated beside this sentence. */
          sum: "סך הפירעונות",
          of: "מתוך",
          /** The whole split is refused while a month inside the span is
           * confirmed, and the month is named here rather than in a refusal the
           * press would answer with (item 20). */
          confirmedMonth: (month: string) =>
            `${month} כבר אושר, וחודש שאושר אינו משתנה בדיעבד. אפשר לקצר את הפריסה או לרשום את הפירעונות ידנית בחודשים הפתוחים.`,
          submit: "לתת ולפרוס",
          /** Said once under the button: the split leaves no plan behind it. */
          note: "הפריסה נרשמת כפירעונות רגילים, אחד בכל חודש. אין לוח תשלומים שנשמר מעליהם.",
        },
        submitGrant: CONTROLS.giveAdvance,
        submitRepay: CONTROLS.repayAdvance,
        /** The same panel, reopened over a movement the month already records
         * (item 20). The amount of a movement is what they typed, so it is
         * corrected rather than overridden — and the verb changes because the
         * gesture does. */
        edit: "לתקן",
        editLabel: (advanceNumber: number, kind: AdvanceKind) =>
          kind === "granted"
            ? `לתקן את מקדמה ${advanceNumber} שניתנה החודש`
            : `לתקן את הפירעון של מקדמה ${advanceNumber} החודש`,
        save: "לשמור",
        cancel: "ביטול",
        remove: "להסיר",
        removeLabel: (advanceNumber: number, kind: AdvanceKind) =>
          kind === "granted"
            ? `להסיר את מקדמה ${advanceNumber} שניתנה החודש`
            : `להסיר את הפירעון של מקדמה ${advanceNumber} החודש`,
        /**
         * What is asked before a movement is removed (the user, 2026-10-01).
         *
         * **A grant and a repayment are two questions and not one**, because
         * they do not cost the same thing: a repayment retyped is the same
         * repayment, while a grant carries the debt every later repayment was
         * measured against. Both say what goes with it — item 20 takes any
         * amount the user typed over the row away with the row.
         *
         * A grant that still has repayments against it is refused and is never
         * asked about, so the grant's sentence is written for the only grant
         * that reaches it: one nothing has been repaid against.
         */
        confirmRemove: {
          granted:
            "להסיר את המקדמה? היא תיעלם מכל החודשים, ואם הוקלד סכום ידני על השורה שלה — הוא יימחק איתה.",
          repaid:
            "להסיר את הפירעון? הסכום יחזור להיות חוב, ואם הוקלד סכום ידני על השורה שלו — הוא יימחק איתו.",
          yes: "כן, להסיר",
        },
      },
      /**
       * The payments that go to a third party rather than to the worker
       * (specs.md item 16).
       *
       * **Every kind is named by `sheet.thirdParty` and never again here.** The
       * names are the template's own (item 2), and a second copy beside the
       * control would be a second place for one of them to be corrected alone
       * — which is the failure these labels were just fixed for.
       *
       * **The heading says where the money goes and not what it is called.** It
       * is the one group on this screen whose money never reaches the worker,
       * and a user who has just typed an income tax and an advance needs that
       * difference said rather than inferred from the fee names.
       */
      thirdParty: {
        title: "תשלומים לגורמים שלישיים",
        /** Said once, above the list: this money is not theirs, and it is neither
         * added to their salary nor taken out of it (item 16). */
        lead: "כסף ששולם החודש לגורם אחר — מבטח רפואי, ביטוח לאומי, אגרות ודמי חברה. הוא אינו מתווסף למשכורת העובד/ת וגם אינו מנוכה ממנה.",
        empty: "לא נרשם החודש תשלום לגורם שלישי.",
        add: CONTROLS.recordThirdPartyPayment,
        /** The kinds still open this month. One already recorded is not
         * offered, because the sheet holds one row per kind and the refusal is
         * what would answer the click (item 16). */
        kind: CONTROLS.paidFor,
        /** Every kind taken. Not a refusal — nothing was refused, there is
         * simply nothing left to add — so it stands where the button was. */
        allRecorded:
          "כל סוגי התשלום כבר נרשמו החודש. דף המשכורת מחזיק שורה אחת מכל סוג.",
        /** An alert sent them here for a quarter that does not adjoin the
         * period this month's row already covers (item 27). Widening across the
         * gap would claim months another payment's own row claims, so the
         * screen says where the payment belongs instead of opening a panel that
         * could only record it wrongly. */
        elsewhere:
          "החודש שעל המסך כבר רושם תשלום מהסוג הזה, לתקופה שאינה צמודה לרבעון שנבחר. תשלום נרשם בחודש שבו הוא שולם — אפשר לבחור אותו בראש המסך.",
        amount: CONTROLS.paidAmount,
        /** The label asks for the note rather than for a reason: "למה" alone
         * read as a question the user could not place. The field is the same
         * one, among the four item 16 records, and the hint still says what it
         * is worth writing. */
        note: "הוסף הערה",
        noteHint: "לא חובה, אבל זה מה שיסביר את התשלום בעוד שנה",
        /**
         * The months the payment covers (specs.md items 16, 19).
         *
         * **Optional, and the hint says what leaving it empty means** — most
         * payments cover the month they were made in and need nothing said. The
         * national insurance is the one kind the application can offer a period
         * for, because it is paid once a quarter and in arrears (item 19); the
         * yearly fees run forward from an anniversary (item 15) and are left
         * empty rather than guessed.
         */
        period: CONTROLS.paidPeriod,
        periodHint:
          "לא חובה. אם התשלום מכסה רק את החודש שבו שולם, אפשר להשאיר ריק.",
        periodFrom: "מחודש",
        periodTo: "עד חודש",
        /** The empty option of each select, which is what "no period" reads as
         * in a control that otherwise lists months. */
        periodNone: "—",
        /**
         * The day the money left the account.
         *
         * Required, and asked of every kind: the sheet's own
         * national-insurance label ends "התשלום בוצע ב ______", a blank the
         * family used to fill by hand.
         */
        paidOn: CONTROLS.paidOn,
        paidOnHint:
          "היום שבו הכסף יצא מהחשבון. הוא לא בהכרח החודש שבו התשלום נרשם — ביטוח לאומי משולם בדיעבד.",
        /** When the cover runs out (item 27's "עומד לפוג"). Shown only for the
         * medical insurance, the one kind that buys a period. */
        expiresOn: "עד מתי הביטוח בתוקף",
        expiresOnHint:
          "לא חובה. בלי למלא, נחשב שנה מיום התשלום — וכך קובעות רוב הפוליסות. אם הפוליסה שלכם לתקופה אחרת, כדאי לכתוב את התאריך שלה.",
        submit: CONTROLS.recordPayment,
        /** Reopened with what it holds already in the fields, because
         * correcting a payment by removing it and recording it again is the
         * same two refusals read twice and loses the note in between
         * (item 16). */
        edit: "לתקן",
        editLabel: (paymentType: string) => `לתקן את התשלום על ${paymentType}`,
        save: "לשמור",
        cancel: "ביטול",
        remove: "להסיר",
        /** The button shows the word above, which is the same word on every
         * row; this names *which* payment it removes, for a reader who reaches
         * the button without the row around it. */
        removeLabel: (paymentType: string) =>
          `להסיר את התשלום על ${paymentType}`,
      },
      /**
       * The amounts the application worked out, and the user's own figure over
       * one of them (specs.md item 17).
       *
       * **The heading names what the section holds rather than the gesture.**
       * "החלפה ידנית" would be the word for what they do to one row; the list
       * is every derived figure the month has, most of which they will never
       * touch, and a section named for a correction reads as a list of things
       * already gone wrong.
       *
       * **The lead says which amounts are *not* here and where they are
       * instead**, because that division is the whole of the criterion and it
       * is not guessable: a line they typed themselves and a payment they recorded
       * are corrected where they entered them, and only an amount that reached
       * this month from somewhere else is replaced here.
       */
      overrides: {
        title: "סכומים שהיישום חישב",
        lead: "אפשר לשנות כל אחד מהם לסכום אחר, והוא יישאר כך גם אחרי כל חישוב מחדש של החודש. סכום שהקלדת בעצמך — שורה משלך, מקדמה או תשלום לגורם שלישי — אינו כאן, ואותו מתקנים במקום שבו הוקלד.",
        empty: "אין החודש סכומים מחושבים.",
        /** The folded line where the month *has* calculated rows and none of
         * them was replaced (F56): `empty` says there is nothing to change,
         * which would be false here. */
        noneChanged: "לא שונה החודש אף סכום.",
        /** Said beside the manual figure, so the row still says what it would
         * otherwise have been (items 17, 24) — which is what makes the
         * replacement checkable without recalculating it by hand. */
        calculated: "היישום חישב",
        change: "לשנות סכום",
        changeLabel: (label: string) => `לשנות את הסכום של ${label}`,
        panelTitle: "סכום במקום החישוב",
        amount: "סכום",
        /** An override is a magnitude and the row gives it its sign (item 17),
         * so the field says so rather than refusing a minus after the fact. */
        amountHint:
          "בלי מינוס. אם השורה מורידה מהשכר, היישום ישאיר אותה שורה שמורידה.",
        note: "למה",
        noteHint: "לא חובה, אבל זה מה שיסביר את הסכום בעוד שנה",
        save: "לשנות",
        cancel: "ביטול",
        /**
         * **Clearing is its own gesture and never the typing back of the
         * calculated figure** (item 17). The two produce the same number and
         * mean opposite things, so the button says what it restores rather than
         * saying "לנקות" — a user who read "clear" would have no reason to
         * prefer it over typing the figure they can see beside it.
         */
        clear: "לחזור לחישוב של היישום",
        clearLabel: (label: string) =>
          `לחזור לסכום שהיישום חישב עבור ${label}`,
        /**
         * The overrides the month is holding for rows it is not drawing
         * (item 17).
         *
         * An amount that is stored, will reappear, and cannot be seen is the
         * one failure in the criterion that looks like nothing went wrong — so
         * they are listed rather than kept out of the way, with the name the
         * row had when the figure was typed.
         */
        orphaned: "סכומים ששמורים לשורות שאינן בחודש הזה",
        orphanedHint:
          "השורות האלה אינן בחודש הזה כרגע — למשל אם לא סומנה עבודה בחג. הסכומים נשמרו ויחזרו יחד עם השורות.",
        /** No name was stored with it, which is a month saved before the name
         * was kept. The amount and the reason are what is left to know it by. */
        unnamed: "שורה ללא שם שמור",
      },

      /** A refusal carries the reason it was refused (specs.md item 25). Each
       * is the sentence shown to the user, not a code written to a log.
       *
       * **None of the refusals here carries a link, and that is item 25's own
       * rule and not an omission**: each is about the *form* of an entry — an
       * amount that is not one, a second row where the sheet holds one, more
       * than the debt — and nothing in law says any of them, so they owe the
       * user the reason and not a reference to a page that would not mention
       * what stopped them. The engine's own `sheet.refusals` are the other case
       * and do carry one.
       */
      refused: {
        label: "צריך לכתוב על מה השורה.",
        amount: "צריך סכום — מספר גדול מאפס, בלי מינוס.",
        shape: "משהו בבחירה לא נקלט. כדאי לבחור שוב ולנסות.",
        noMonth: "אין עדיין רישום לחודש הזה, ולכן אי אפשר להוסיף לו שורות.",
        /** Refused rather than stored as zero: the user typed a percentage,
         * and a month with no ‏ברוטו‎ has nothing to take a percentage of. */
        noGross: "אין לחודש הזה ברוטו שאפשר לחשב ממנו אחוז. אפשר להזין סכום בשקלים.",
        /**
         * **One sentence for both halves of one question** (specs.md item 17):
         * a row this month does not draw, and a row carrying an amount the
         * month itself recorded. They have one answer — this is not a figure
         * the application worked out — and telling the user which of the two
         * their stale page had got wrong is nothing they can act on.
         */
        notOverridable:
          "אי אפשר לשנות את הסכום הזה — הוא לא סכום שהיישום חישב. סכום שהוקלד ידנית מתקנים במקום שבו הוקלד.",
        /** A page held open over an entry another tab has since removed. */
        entryUnknown:
          "הרישום הזה כבר לא קיים בחודש הזה. כדאי לרענן את הדף ולבדוק מה נשמר.",
        advanceUnknown:
          "המקדמה הזו כבר לא קיימת. כדאי לרענן את הדף ולבחור מחדש.",
        /** The month was written while the entry was being made, so the number
         * this grant would have taken is no longer free. Refused rather than
         * renumbered: the number is what the sheet addresses the advance by. */
        recordedMeanwhile:
          "בחודש הזה נרשמה בינתיים מקדמה אחרת, ולכן שום דבר לא נשמר. כדאי לרענן את הדף ולרשום את המקדמה שוב.",
        advanceNotYetGiven:
          "המקדמה הזו ניתנה אחרי החודש הזה, ולכן אי אפשר לפרוע אותה בו.",
        advanceRecordedTwice:
          "כבר נרשם החודש פירעון של המקדמה הזו. אפשר להסיר אותו ולרשום סכום אחד מסוכם במקומו.",
        advanceOverRepaid:
          "הסכום גדול ממה שנותר לפרוע מהמקדמה. פירעון מעבר לחוב אינו מקדמה — אם נוכה סכום נוסף, אפשר לרשום אותו כהורדה בשורה משלך.",
        advanceRepaidAlready:
          "כבר נרשמו פירעונות של המקדמה הזו, ולכן אי אפשר להסיר אותה עכשיו — היו נשארים החזרים של חוב שאינו קיים. צריך להסיר קודם את הפירעונות, ואז את המקדמה עצמה.",
        /** The same state, reached by correcting the grant instead of removing
         * it: what they need to know here is which figure them amount is too
         * small for, and not that an advance cannot be removed. */
        advanceBelowRepaid:
          "הסכום קטן ממה שכבר נפרע מהמקדמה, ולכן היו נשארים החזרים של חוב שאינו קיים. צריך לתקן או להסיר קודם את הפירעונות, ואז את סכום המקדמה.",
        /** The date is refused for being missing, for not being a date and for
         * falling outside the month — one sentence, because what the user does
         * about all three is the same (`advances.ts`). The month is not named:
         * the field's own hint says it. */
        advanceDate:
          "צריך לציין באיזה יום ניתנה המקדמה, מתוך החודש שהיא נרשמת בו.",
        /** Unreachable from the form, which offers a count inside the limit. */
        splitMonths:
          "מספר החודשים לפריסה לא נקלט. אפשר לבחור מספר חודשים קטן יותר ולנסות שוב.",
        splitExceedsPrincipal:
          "סך הפירעונות גדול מהמקדמה עצמה. פירעון מעבר לחוב אינו מקדמה — אפשר לפרוס סכום קטן יותר, ואת היתר לרשום כהורדה בשורה משלך.",
        /** Reached only from a stale page or a crafted request: the form asks
         * the same rule before it offers the button and names the month there
         * (item 20). */
        confirmedMonthInSpan:
          "אחד החודשים בפריסה אושר בינתיים, ולכן שום דבר לא נשמר. כדאי לרענן את הדף ולקצר את הפריסה.",
        /**
         * **It says "the kind you chose" rather than naming it, and that is a
         * decision.** Every other sentence in this record is a plain string, and
         * `Refusal` reads them by key; one function member would make the whole
         * record `string | ((s: string) => string)` and the component would have
         * to branch on which sort each reason is. The kind is also the thing the
         * user has this second chosen, so naming it back to them adds nothing.
         * `sheet.refusals.thirdPartyPaidTwice` does name it, because that one is
         * read off a stored month nobody is looking at (specs.md item 16).
         *
         * The two exist together on purpose: the engine refuses a stored month
         * and this refuses an entry, and a user who reaches the second has not
         * seen the first. It is reachable only from a stale page or a crafted
         * request, because the chips do not offer a kind already recorded.
         */
        thirdPartyPaidTwice:
          "כבר נרשם החודש תשלום מהסוג שבחרת. דף המשכורת מחזיק שורה אחת מכל סוג, ולכן צריך להסיר את מה שנרשם ולרשום סכום אחד מסוכם במקומו.",
        /** Only one of the two month fields filled. A period is a run of months
         * and half of one names nothing. */
        periodIncomplete:
          "צריך לבחור את שני החודשים — מאיזה ועד איזה — או להשאיר את שניהם ריקים.",
        /** The last month before the first. Refused rather than quietly
         * reordered: which way round they meant it is not the application's to
         * decide, and a period silently flipped is one they will not check. */
        periodBackwards:
          "החודש האחרון מוקדם מהחודש הראשון. כדאי לבדוק את סדר החודשים.",
        /** No day of payment. Every payment has one and the sheet asks for it,
         * so an empty field is not an answer here. */
        paidOnMissing: "צריך לכתוב מתי התשלום בוצע — תאריך אמיתי, ביום-חודש-שנה.",
        /** Cover that ran out before it was bought. */
        expiryBeforePayment:
          "תאריך התפוגה מוקדם מיום התשלום. כדאי לבדוק את שני התאריכים.",
      },
    },
  },

  /**
   * `/settings` — `EaseSalary - הגדרות`. The rows that change a term keep their
   * words under `workers.profile.terms`, where they were written while the
   * worker's page held them; this block is the screen's own frame and its
   * read-only rows.
   */
  settings: {
    title: SCREEN_NAMES.settings,
    lead: "הדברים שנקבעים פעם אחת ומשפיעים על כל החישובים. אין צורך לגעת בהם כל חודש.",
    /** The badge on a row the user never sets (items 3, 7, 8, 19). */
    derived: "מחושב לפי החוק",
    /** A dated rate the table has no row in force for (`rateInForce`'s `null`). */
    noRate: "אין נתון",
    since: "מ־",
    /**
     * Where a dated rate was read from -- item 4's fourth thing, which every
     * row in that table carries and which no screen showed until the failed
     * fetch on `/month/export` began sending the user here to see it. A row
     * whose source is an address is a link; one confirmed by hand says so in
     * words, and that sentence is the stored source itself.
     */
    readFrom: "נקרא מ־",
    sourceLink: "המקור",
    /**
     * A source that is not an address, said as a whole sentence rather than as
     * a noun after `readFrom` — "נקרא מ־" before "אושר על ידי המשתמש/ת" is not
     * Hebrew anyone writes. The names are `rateSources`, and the citation of
     * the workbook a seeded figure was read out of stays in the test and the
     * commit message (`CLAUDE.md` rule 6): a path into a file the application
     * does not hold is nothing a family can go and look at.
     */
    sourceSaid: {
      familyWorkbook: "נקרא מהגיליון של המשפחה",
      userConfirmed: "הוזן ואושר על ידך",
    },
    employment: {
      title: "תנאי ההעסקה",
      note: "לכל עובד/ת בנפרד — כרגע מוצג/ת",
    },
    leave: {
      title: "חופשה, מחלה וחגים",
      note: "מתוכם מחושבות היתרות שמוצגות בדף הבית",
      vacation: {
        label: "ימי חופשה בשנה",
        hint: "נגזר מותק העובד/ת לפי חוק חופשה שנתית",
      },
      sick: {
        label: "ימי מחלה בשנה",
        hint: "נצברים 1.5 בחודש עד תקרה של תשעים ימים",
      },
    },
    /**
     * The insurances group — and the minimum-wage row, which is **not** drawn in
     * it. The key names the dated-rate mechanism these words belong to
     * (`datedRates.ts`) rather than the group they appear in: the wage is drawn
     * in `employment`, directly under the salary it is the floor of, because the
     * figure and the floor it is measured against are read together. What is
     * left in the group is the two insurances, and the title says so instead of
     * promising a cadence that only one of them has.
     */
    rates: {
      title: "ביטוחים",
      note: "ביטוח לאומי לפי אחוז שבחוק, וביטוח רפואי דרך מי שבחרתם",
      minimumWage: {
        label: "שכר מינימום",
        hint: "נקרא מכל זכות ונשמר עם התאריך שבו נכנס לתוקף — חודש מוערך לפי השער שהיה בתוקף בו",
      },
      nationalInsurance: {
        label: "ביטוח לאומי",
        hint: "אחוז שנקבע בחוק ומשתנה בתאריך. משולם פעם ברבעון, בדיעבד",
      },
      /**
       * Which of item 19's two wages the estimate is reckoned on — one tick for
       * the whole household, because one family files one return.
       *
       * **`hint` is the user's own wording and makes no legal claim about the
       * advances.** No source was found for the law requiring them to be
       * counted, and the Kol Zchut page the 3.6% itself comes from is titled
       * `3.6% משכרו` — of his wage. So the sentence says what the default
       * is and what the alternative does, and the source for the rate stands in
       * the row directly above this one, where the figure it belongs to is.
       */
      base: {
        label: "לחשב את האומדן לפי מה ששולם בפועל לעובדת",
        hint: "כברירת מחדל האומדן מחושב מהשכר עצמו, כפי שהחוק קובע. אפשר לחשב אותו לפי מה ששולם בפועל לעובדת — כולל מקדמות שניתנו וקיזוזים שנפרעו — וזה משנה את האומדן בכל החודשים.",
      },
    },
    documents: {
      title: "המסמכים של העובד/ת",
      note: "שלושה מסמכים נפרדים, כל אחד עם תאריך תפוגה משלו. המספרים נשמרים מוצפנים ומוצגים רק כאן ובקובץ הייצוא",
      /** Beside the folded heading when none of the four numbers is recorded.
       * The group's own line says which are, by name and never by number. */
      empty: "לא הוזן אף מספר",
    },
    account: {
      title: "החשבון",
      yearlySummary: "להוריד סיכום שנתי לעובד/ת",
      /** Read from two places — this screen's account section and the top bar's
       * own control (`AppShell`) — and kept as one string on purpose: two copies
       * of the word are how the two controls would come to disagree. */
      signOut: "להתנתק",
      /** Item 11: a second person joins by an invitation they accept, and
       * becomes a member who sees the same workers, months and balances. */
      share: {
        title: "לשתף עם בן/בת משפחה",
        lead: "מי שיוזמן/תוזמן יראה את אותם עובדים/ות, חודשים ויתרות, ויוכל/תוכל לעדכן אותם. יוצרים הזמנה ושולחים את הקישור בוואטסאפ או בכל דרך אחרת. מי שמקבל/ת אותו פותח/ת חשבון עם אותה כתובת — או נכנס/ת, אם כבר יש לו/ה חשבון — ומצטרף/ת.",
        email: "כתובת האימייל של מי שמזמינים",
        send: "ליצור הזמנה ולהעתיק קישור",
        /** Copied to the clipboard and sent by the member; the address is the
         * one the account has to be opened with. */
        message: (email: string, link: string) =>
          `הוזמנת להצטרף לחשבון המשפחתי ב־EaseSalary. פותחים את הקישור ונרשמים עם הכתובת ${email} (או נכנסים, אם כבר יש חשבון): ${link}`,
        created: "ההזמנה נוצרה, אבל לא הצלחנו להעתיק את הקישור. אפשר ללחוץ על ״להעתיק״ ברשימה.",
        copied: "ההזמנה נוצרה וההודעה עם הקישור הועתקה. שולחים אותה למי שהזמנתם.",
        badEmail: "זו לא נראית כתובת אימייל.",
        failed: "לא הצלחנו לשמור את ההזמנה. כדאי לנסות שוב.",
        invitations: "הזמנות",
        pending: "ממתינה",
        accepted: "התקבלה",
        copy: "להעתיק",
        copiedShort: "הועתק",
        withdraw: "לבטל",
        /** Beside an accepted invitation, for the member who sent it. */
        remove: "להסיר את השיתוף",
      },
    },
  },

  /**
   * The workers' list and the worker's own page — `EaseSalary - העובדות` and
   * `EaseSalary - דף העובד` (specs.md items 5, 6, 11, 14, 20, 28).
   *
   * `profile.terms` holds the words of the rows `/settings` draws.
   */
  workers: {
    title: SCREEN_NAMES.workers,
    lead: "כל מה ששייך לעובד/ת נמצא בדף האישי — החודשים, היתרות והפרטים.",
    /** Item 11's limit, said as a fact about the account rather than as a
     * refusal: a household holds no more than two workers, and a worker shared
     * from another household is that household's and is not counted here. */
    limit:
      "בחשבון אפשר לנהל עד שני עובדים/ות. מי שהתקבל/ה בשיתוף מחשבון אחר לא נספר/ת במסגרת הזו.",
    employedSince: "מועסק/ת מאז",
    /**
     * The chip on their card: the earliest finished month still a draft, or that
     * everything is up to date.
     *
     * **It names a month rather than counting them**, because the user's next
     * act is to open that one; a count would say how much is outstanding and
     * still leave them looking for where to start. A month that has not ended
     * cannot be confirmed (item 21) and is never what it names.
     */
    status: {
      waiting: (month: string) => `${month} ממתין לחישוב`,
      upToDate: "הכול מעודכן",
    },
    /**
     * Who else sees this worker — an address and never a name, because an
     * invitation is sent to an address and the account holds nothing else
     * about the person (item 11).
     *
     * More than one is joined with a comma rather than counted: a household
     * holds a member or two, and "משותף/ת עם 2" would send the reader to
     * `הגדרות` to find out who.
     */
    sharedWith: (emails: string[]) => `משותף/ת עם ${emails.join(", ")}`,
    /** The country of origin (item 10), named from the holiday lists
     * (`countryNameHe`) and shown as its code where no list names it. */
    country: "ארץ מוצא",
    facts: {
      salary: "שכר בסיס לחודש",
      vacation: "יתרת חופשה",
      sick: "יתרת מחלה",
      advance: "מקדמה שנשארה לפירעון",
    },
    toProfile: (firstName: string) => `לדף של ${firstName}`,
    /** Where their terms and identifying numbers are edited — `/settings`, with
     * them selected. The artboard's words, on the list card and their own page. */
    toSettings: "פרטים והגדרות",
    /** Under the add card: the wizard is short, said before it is opened. */
    addLead: "נשאל רק את הפרטים ההכרחיים, ואת המצב שממנו מתחילים",
    profile: {
      /**
       * How long they have been employed, in the subtitle beside the date they
       * started — the artboard's `ותק`.
       *
       * It is **elapsed time and not the seniority year**: the year decides them
       * vacation entitlement and is stated where that is explained, while this
       * says how long they have been here, which is what a reader of a subtitle
       * is asking. Whole years, because the two are otherwise easy to read as
       * one figure.
       */
      seniority: (years: number) =>
        years === 0
          ? "ותק פחות משנה"
          : years === 1
            ? "ותק שנה"
            : years === 2
              ? "ותק שנתיים"
              : `ותק ${years} שנים`,
      /**
       * The hero card: the first thing about this worker that needs the user to
       * do something, in the words `/alerts` already phrases it with (item 27).
       * The card is absent when they have no blockage, rather than saying that
       * there is nothing to do — the artboard draws no empty state for it, and
       * a card that reports calm is a card the eye learns to skip.
       */
      needsYou: "צריך לטפל",
      /**
       * The three documents the employment rests on, with their expiry dates
       * (item 28).
       *
       * **Two of the three reached the user only as a fee** — the visa
       * extension and the licence — so the date behind each was readable as a
       * month and an amount and nowhere as a date; the passport triggers no fee
       * and reached no list at all until its warning fired. The three sat
       * together in a fold that is shut by default.
       *
       * The names are `DOCUMENT_NAMES`, which the alert sentences already use:
       * one list, so a document cannot be called two things on two screens.
       */
      documents: {
        title: "המסמכים",
        /** The dates are deliberately *not* the sealed numbers beside them
         * (item 28: the numbers are encrypted, "their expiry dates are not"),
         * and the row says where the numbers are corrected. */
        note: "המספרים עצמם שמורים מוצפנים בהגדרות, ושם גם מתקנים את התאריכים.",
        columns: {
          document: "המסמך",
          until: "תוקף עד",
          near: "מה קרוב",
        },
        names: DOCUMENT_NAMES,
        /** Nobody entered a date — the same words `/settings` uses for a number
         * nobody entered, because it is the same absence. */
        none: "לא הוזן",
        /** The date has passed. Said rather than counted, so no row ever draws
         * a day count running backwards. */
        expired: "פג",
        /**
         * A passport with more than its eighteen months still ahead.
         *
         * **It says months because its rule is in months**, and because the
         * count would otherwise be the better part of a thousand days — a
         * number that answers nothing. The figure is passed in rather than
         * written here, so the threshold is stated once
         * (`PASSPORT_MONTHS_REQUIRED`).
         */
        above: (months: number): Said => [
          "מעל ",
          { value: String(months) },
          " חודשים",
        ],
        /** The same threshold crossed — the state its warning fires in. */
        below: (months: number): Said => [
          "פחות מ-",
          { value: String(months) },
          " חודשים",
        ],
      },
      /** The months they have, listed, each with the state it is in. */
      months: {
        title: "החודשים",
        empty: "עוד לא נרשם אף חודש.",
        /**
         * Part 5's four states, as the row's badge says them.
         *
         * `יוצא` and not `יוצא לאקסל`: the badge is beside a figure and says
         * what happened to the month, not through which file. **A corrected
         * month says so rather than reverting to `אושר`**, because the whole
         * point of the state is that a file already produced no longer matches
         * the month and would be produced again.
         */
        state: {
          draft: "טיוטה",
          confirmed: "אושר",
          exported: "יוצא",
          corrected: "תוקן",
        },
        /** What the month held, beside its figure: the days actually worked,
         * and each kind of day that was drawn from a balance. A kind with no
         * days in the month is left out rather than shown as a zero. */
        days: {
          worked: (days: string) => `${days} ימי עבודה`,
          vacation: (days: string) => `${days} ימי חופשה`,
          sick: (days: string) => `${days} ימי מחלה`,
          holidays: (days: string) => `${days} ימי חג`,
        },
        /** A month with nothing in it yet — a row that has facts but no
         * figures. */
        awaiting: "ממתין לחישוב",
        /** What the figures in the list are, said **once above them** in the
         * same words the month screen closes with — one figure, one name
         * (Part 5). It is a column heading and not a caption on every row: the
         * same nine words beside nine amounts is noise the eye has to step
         * over to reach the figure it came for. */
        total: "סך הכל תשלום לעובד/ת",
        /** The column added up. It says
         * "so far" rather than "in total" because a month still open is
         * counted the moment it closes, and a figure that reads as final
         * while it is still moving is the one a family would quote. */
        soFar: "שולם עד כה",
        /** Said only where a month in the list has no figure yet, so the sum
         * never silently stands for months it did not count. */
        soFarPartial: (counted: number, listed: number) =>
          `מתוך ${counted} מ־${listed} חודשים שנסגרו`,
        /**
         * Confirming months from the list, without an export (specs.md item
         * 18's last paragraph).
         *
         * **It says what it confirms and what it does not.** A tick that read
         * only "לאשר" would claim the agreement the export questions ask for,
         * which is the one thing this gesture does not collect — so the lead
         * names the figures and the file in the same breath.
         */
        confirm: {
          title: "לאשר חודשים שכבר הוגשו",
          lead: (gender: Gender) =>
            `חודשים שהוגשו וסודרו כבר אפשר לאשר כאן בלי להפיק גיליון — האישור קובע את השכר ${workerWords(gender).hers} לפי השכר שהיה בתוקף בכל חודש, ואינו מחליף את השאלות שלפני הייצוא.`,
          /** On the tick itself. Said once above the rows and not on each of
           * them: nine identical labels beside nine months is noise. */
          pick: "לאישור",
          /**
           * The button. The count is drawn into it, so the user never presses a
           * number they did not see.
           *
           * **With nothing ticked it names what it acts on, not a count**:
           * a disabled button claiming one month is wrong, and a bare
           * "לאשר חודשים" is a hair from the opening screen's own
           * "לאישור החודשים" (`alertsView`), which sends the user somewhere
           * else entirely. Naming the ticking is what tells the two apart.
           */
          action: (count: number) =>
            count === 0
              ? "לאשר את החודשים המסומנים"
              : count === 1
                ? "לאשר חודש אחד"
                : `לאשר ${count} חודשים`,
          /** Before anything is ticked. */
          none: "אין חודש מסומן.",
          /** Nothing in the list can be confirmed this way at all, so the
           * block says so rather than drawing a button nothing can press. */
          nothing: "אין כאן חודש שאפשר לאשר כך.",
          /** Which figures the run will confirm against, listed above the
           * button so the wage is seen before it is agreed to (item 4). */
          rates: {
            title: "השכר שהחודשים יאושרו לפיו",
            /** "₪6,247.65 — מאפריל 2025". The months each rate covers. */
            from: "מ־",
          },
          /** After the press. */
          done: (count: number) =>
            count === 1 ? "חודש אחד אושר." : `${count} חודשים אושרו.`,
          /**
           * Why a month has no tick, for the reasons a *finished draft* can
           * carry. A month that is simply already confirmed has no sentence:
           * its badge two columns over says so, and repeating it under every
           * exported row is a line to read past.
           */
          cannot: {
            notEnded: "החודש עוד לא נגמר.",
            openSickSpell: (gender: Gender) =>
              `יש מחלה שלא נרשם לה סיום — צריך לדעת מתי ${workerWords(gender).returned}.`,
            unansweredHoliday: "יש חג שלא נענה אם הוא נעבד.",
            noWageForMonth:
              "אין שכר מינימום בתוקף לחודש הזה בטבלה, ולכן צריך להקליד אותו בדף הייצוא.",
            noRecuperationRate:
              "אין דמי הבראה בתוקף לחודש הזה בטבלה, ולכן צריך להקליד אותם בדף הייצוא.",
          },
        },
      },
      /** Holiday moves agreed once the year's list was in force (specs.md
       * item 10), so the list as first agreed can be read back. */
      amendments: {
        title: "שינויים מוסכמים ברשימת החגים",
        from: "הועבר מ־",
        to: "ל־",
        agreed: "סוכם ב־",
      },
      advances: {
        title: "מקדמות פתוחות",
        empty: "אין מקדמה פתוחה.",
        of: "מתוך",
        repaid: "נפרע",
        /** Joined to the month with no space: "ניתנה באוגוסט 2025". */
        granted: "ניתנה ב",
        /** An advance repaid in full leaves the list above, and the months that
         * closed it would leave with it — which is the one thing asked about an
         * advance once it is over. The heading is quieter because what is still
         * owed is what the screen is for. */
        settledTitle: "מקדמות שנפרעו",
        /** The lump an employment already running brings with it (item 6),
         * leading the instalments. It says **נפרע** where the card's own line
         * says ניתנה: an advance given before the application existed is
         * usually one repaid before it too, and the two read as the same
         * sentence twice unless one of them names what it is. */
        repaidBeforeStart: "נפרע לפני תחילת השימוש ביישום",
        /** The artboard's own link out of this section: an advance is *given*
         * and *repaid* on the payments screen, because that is where everything
         * that records a payment lives (item 5). */
        record: "לרשום מקדמה או פירעון",
      },
      /**
       * What the advance balance's "?" says.
       *
       * The vacation and the sick balance carry the engine's own explanation —
       * the one the opening screen shows, so the two screens explain one figure
       * one way. The advance has none, because it is walked from the ledger
       * rather than calculated by a month, and this is its sentence.
       */
      advanceWhy:
        "סך המקדמות שניתנו פחות מה שנפרע עד היום, על פני כל חודשי ההעסקה.",
      /** The row that closes the page: the two things about them that live on
       * another screen. */
      links: {
        payments: "התשלומים שקשורים אליו/ה",
        share: "לשתף עם בן/בת משפחה",
      },
      terms: {
        note: "מה שנכון לכל חודש, עד שמשנים אותו. חודש שכבר אושר שומר על התנאים שאיתם חושב.",
        /** The base salary and its changes (specs.md item 3): a change holds
         * from a month they name. */
        salary: {
          label: "שכר בסיס לחודש",
          hint: "הסכום שהוסכם עליו, לפני תוספות. לא ניתן לרדת מתחת לשכר המינימום. העלאה חלה מהחודש שבוחרים והלאה, והחודשים שלפניו נשארים כפי שחושבו.",
          now: "בתוקף החודש",
          change: "לשנות את השכר",
          amount: "השכר החדש",
          from: "חל מחודש",
          fromHint: "בצורה שנה-חודש",
          save: "לשמור",
          cancel: "ביטול",
          /** A change already recorded, listed under the figure. */
          changedFrom: "מ־",
          /**
           * Said when the salary in force sits below the minimum wage in force
           * (specs.md item 3), with the figure between the two halves so it can
           * be isolated where it is drawn.
           *
           * **It says so and decides nothing.** Item 3 leaves the decision to
           * the user, so the sentence names the minimum — the salary it is
           * measured against is the figure drawn above it — and the control
           * beside it fills the field with that minimum. The month the change
           * holds from, and the saving, stay theirs.
           */
          below: {
            before: "השכר שבתוקף נמוך משכר המינימום, שהוא ",
            after: " לחודש.",
          },
          takeMinimum: "למלא את שכר המינימום",
        },
        restDay: {
          label: "יום המנוחה השבועי",
          hint: "שישי, שבת או ראשון — לפי מה שמקובל על העובד/ת. הלוח סופר לפיו את ימי המנוחה ואת ערבי המנוחה.",
          /** The day as a bare noun phrase, which is what a chip shows. The
           * gender goes with it (`DAY_WORDS`), so nothing here concatenates. */
          day: (restDay: RestDay) => day(restDay).bare,
          eve: (restDay: RestDay) => eve(restDay).bare,
          /** Said under the chips, because it is the consequence the user is
           * choosing and not a detail behind a "?": the supplement follows the
           * rest day rather than being set beside it (item 14). */
          eveNote: (restDay: RestDay) =>
            `ערב המנוחה הוא ${eve(restDay).bare}, והתוספת השבועית משולמת עליו.`,
          /**
           * What is asked before a change of rest day is saved, when a free
           * rest day is already marked on the old day (specs.md item 5).
           *
           * The question is asked per mark, so every sentence here is about one
           * day and never about "the marks". A date is a mixed run and is
           * isolated where it is drawn, so no sentence here contains one.
           */
          stranded: {
            title: "יש ימי מנוחה מנוצלים על היום הקודם",
            intro: (from: RestDay, to: RestDay) =>
              `יום המנוחה עובר מ${day(from).bare} ל${day(to).bare}. הימים האלה סומנו כיום מנוחה מנוצל על היום הקודם, וצריך להחליט מה לעשות עם כל אחד מהם לפני השמירה.`,
            delete: "למחוק את הסימון",
            convert: "יום חופשה באותו תאריך",
            moveEarlier: "להעביר ליום המנוחה שלפניו",
            moveLater: "להעביר ליום המנוחה שאחריו",
            /** Beside a choice that is not offered, so the screen says why
             * rather than showing a control that does nothing (item 25). */
            reasons: {
              targetMarked: "כבר מסומן משהו ביום הזה.",
              otherMonth: "היום הזה כבר בחודש אחר.",
              vacationBalance: "אין מספיק ימי חופשה במאזן של החודש הזה.",
            },
            save: "לשמור את השינוי",
            cancel: "ביטול",
          },
        },
        /**
         * The worker's gender (specs.md item 17).
         *
         * **The hint says what it is for, and that is the whole of why it is
         * asked.** A field on a profile that does not say what it changes reads
         * as a form collecting what it feels like collecting; this one settles
         * the income-tax credit points and the endings their role is written
         * with, and saying so is what makes it an answerable question rather
         * than a personal one.
         */
        /**
         * Their country of origin (specs.md item 10), correctable here.
         *
         * The hint says what the answer decides rather than what it is: the
         * country is the default their holiday list is drawn from, and a worker
         * already moved to another list stays where they were put.
         */
        country: {
          label: "ארץ מוצא",
          hint: "ממנה נלקחת ברירת המחדל של רשימת החגים שלה. אם כבר נבחרה עבורה רשימה אחרת, היא נשארת.",
        },
        gender: {
          label: "מין",
          hint: "קובע את נקודות הזיכוי במס הכנסה — עובד/ת זר/ה בסיעוד מקבל/ת 2.25 נקודות, ואישה מקבלת חצי נקודה נוספת — ואת לשון הפנייה בכל המסכים ובדף המשכורת.",
          female: "אישה",
          male: "גבר",
        },
        /**
         * How this worker's income tax is arrived at (specs.md item 17).
         *
         * **Three named choices rather than a field whose emptiness means
         * something.** One box in which a typed zero meant "withhold nothing"
         * and an empty box meant "work it out" is a distinction nothing on the
         * screen states — a family that cleared the box to switch the tax off
         * would get the calculated figure back instead.
         *
         * **`reminder` says what the law asks**, and it is said under all three
         * choices rather than only under `ללא ניכוי`: a rule that appears the
         * moment you do the thing it warns against reads as an accusation,
         * while a rule that always stands is a rule.
         */
        incomeTax: {
          label: "מס הכנסה",
          hint: "איך נקבע הניכוי בכל חודש. אפשר תמיד לתקן חודש בודד בדף התשלומים.",
          automatic: "חישוב אוטומטי",
          none: "לא מנוכה מס",
          percentage: "אחוז קבוע",
          /** Said under the chips, because it is the consequence the user is
           * choosing — the same place item 14's rest-eve note stands. */
          automaticNote:
            "הסכום מחושב מהברוטו של כל חודש לפי מדרגות המס של אותה שנה, פחות נקודות הזיכוי שנגזרות מהמין שבפרופיל. האחוז שיוצא משתנה מחודש לחודש, והוא מוצג ליד הסכום בדף התשלומים.",
          noneNote:
            "לא ינוכה מס בשום חודש, עד שהבחירה כאן תשתנה. חודשים שכבר אושרו אינם משתנים.",
          percentageNote:
            "אותו אחוז מהברוטו בכל חודש, בלי קשר למדרגות המס ולנקודות הזיכוי. זה מה שרואה חשבון נותן לפעמים כמספר אחד.",
          rate: "אחוז מהברוטו",
          rateHint: "אפשר גם עם נקודה עשרונית, למשל 2.5",
          save: "לשמור",
          reminder: 'תזכורת: עפ"י החוק צריך לשלם מס הכנסה.',
        },
        /**
         * Their passport number, beside the date it expires (items 22, 28).
         *
         * **The hint says where it is kept**, because a family typing an
         * identifier into a web page is entitled to know: it is sealed with a
         * key that is not in the database, and it is opened only to show it
         * here and to write it into the sheet.
         */
        /** The four sealed numbers (items 22, 28). Each row says whose number
         * it is where that is not obvious, because the permit is the employer's
         * and is one number for the household. */
        passportNumber: {
          label: "מספר דרכון",
          hint: "נשמר מוצפן במפתח שאינו בבסיס הנתונים, ונפתח רק כדי להציג אותו כאן ולהכניס אותו לגיליון.",
          none: "לא הוזן",
          save: "לשמור",
        },
        workVisaNumber: {
          label: "מספר אשרת עבודה",
          hint: "של העובד/ת. נשמר מוצפן, ומוצג רק כאן ובקובץ הייצוא.",
          none: "לא הוזן",
          save: "לשמור",
        },
        employmentPermitNumber: {
          label: "מספר היתר העסקה",
          hint: "של המעסיק/ה, ולכן אחד לכל החשבון — בחשבון עם שני עובדים/ות זה אותו מספר. נשמר מוצפן.",
          none: "לא הוזן",
          save: "לשמור",
        },
        bankAccountNumber: {
          label: "מספר חשבון בנק",
          hint: "החשבון שאליו מועברת המשכורת. נשמר מוצפן, ומוצג רק כאן ובקובץ הייצוא.",
          none: "לא הוזן",
          save: "לשמור",
        },
        /** When the employment began: what seniority is counted from. */
        employedSince: {
          label: "תחילת העסקה",
          hint: (gender: Gender) =>
            `משפיע על ותק, על הבראה ועל מכסת החופשה. תיקון התאריך מעדכן את כל החודשים, כי היתרות מחושבות מחדש מהחודש הראשון של ${workerWords(gender).roleDefinite} באפליקציה.`,
          save: "לשמור",
          /** Item 6: a correction past the first month is refused. The month is
           * its own element between the two halves (`CLAUDE.md`). */
          afterFirstMonth: {
            before: "התאריך צריך להיות עד סוף ",
            after: (gender: Gender) =>
              `, החודש הראשון של ${workerWords(gender).roleDefinite} באפליקציה`,
          },
        },
        /** Item 14: an agreed term, changed or stopped when the agreement is. */
        restEveSupplement: {
          label: "תוספת לערב המנוחה",
          hint: (gender: Gender) =>
            `הסכום שמשולם על כל ערב יום מנוחה בחודש, בלי קשר לשאלה אם ${workerWords(gender).worked} בו. אם הוסכם להפסיק, משאירים ריק.`,
          save: "לשמור",
        },
        /** The way in to `בחירת חגים` from `הגדרות`, as the artboard draws
         * it. */
        holidays: {
          label: "חגי השנה",
          hint: "התאריכים נבחרים מראש לשנה שלמה, ומגיעים ללוח החודשי מצוירים. מכאן גם בוחרים מאיזו רשימה — ארץ המוצא, מדינה אחרת או דת.",
          chosen: "נבחרו",
          of: "מתוך",
          open: "לבחור חגים",
        },
        /**
         * The recuperation month, and the days it will pay (specs.md item 15).
         *
         * **The row reports the entitlement rather than offering it**, because
         * the days follow from seniority and the user never chooses them — what
         * they choose is the month. Showing the figure beside the choice is
         * what makes the choice mean something: a month named with nothing
         * beside it says only that a payment happens sometime.
         */
        recuperation: {
          label: "חודש דמי ההבראה",
          hint: "פעם בשנה, בחודש שאת/ה בוחר/ת. מספר הימים נקבע לפי הוותק ואינו נבחר — השנה נמדדת מיום תחילת ההעסקה ולא לפי השנה הקלנדרית.",
          /** Named for what it is, so the row reads as one sentence: "השנה
           * ישולמו 6 ימים". */
          thisYear: "השנה ישולמו",
          days: "ימים",
          /** Before the first employment year is out there is nothing to pay,
           * and saying so is better than a zero the user has to interpret. */
          notYet:
            "אין עדיין זכאות: דמי הבראה משולמים רק אחרי שהושלמה שנת עבודה מלאה.",
        },
        standing: {
          title: "שורות קבועות",
          hint: "שורה של קיזוז/תוספת קבועה או לטווח חודשים מסוים. ניתן גם אף לחלק למספר חודשים את התשלומים הללו (את הסכום ניתן להחליף במסך התשלומים על מנת לשנות)",
          empty: "לא נקבעה שורה קבועה.",
          add: "להוסיף שורה קבועה",
          edit: "לתקן",
          editLabel: (label: string) => `לתקן את השורה הקבועה "${label}"`,
          /** The word on the gesture that **deletes** the line (the user,
           * 2026-09-26). It is `להסיר` and not `להפסיק` for one reason: since a
           * line can be *ended* by its last month, two different endings would
           * otherwise wear one word, and a family meaning "stop paying this from
           * now on" would press it and lose the record. It is also the word
           * every other removable row on this screen and on `/payments`
           * already wears. */
          remove: "להסיר",
          removeLabel: (label: string) => `להסיר את השורה הקבועה "${label}"`,
          /** How long a line lasts (specs.md item 20). Genderless, like every
           * other control here: the infinitive and the impersonal, and only the
           * worker takes dual forms. */
          lifetime: {
            title: "מאיזה חודש ועד איזה חודש",
            from: "מחודש",
            until: "עד חודש",
            /** The empty option at each end. It is an answer and not a blank:
             * "no end on this side", which together mean a line that applies to
             * every month — what every standing line meant before a lifetime
             * could be set. */
            fromNone: "מתחילת ההעסקה",
            untilNone: "בלי חודש סיום",
            hint: "אם משאירים את שני השדות ריקים, השורה חלה על כל החודשים. שינוי כאן מזיז רק חודשים שעדיין לא אושרו — חודש שאושר שומר על מה שאושר בו.",
            /**
             * The two ends as the row shows them. They are words and not a
             * sentence for `CoveredMonths`' reason: each month is a mixed run of
             * digits and Hebrew needing its own isolate (`CLAUDE.md`), so the row
             * assembles them in markup. A line with no lifetime shows neither —
             * the plain case is the quiet one.
             */
            shownFrom: "מ־",
            shownUntil: "עד",
            /** Beside the range of a line that has not begun: it is live, and it
             * is not this month's. */
            notYet: "עוד לא התחילה",
          },
          /** The quieter heading a line whose last month has passed sits under
           * (item 20): the edit that would start it again is on that row, so a
           * row they cannot see is a line they cannot bring back. */
          ended: "שורות שנגמרו",
          endedHint: "החודש האחרון שלהן עבר, ולכן הן לא מופיעות יותר בחודש חדש. תיקון של חודש הסיום מחזיר אותן.",
        },
        opening: {
          title: "המצב שממנו מתחילים",
          /** Item 6 in the family's own terms, and item 13's consequence said
           * plainly: the balances are replayed from here, so correcting this
           * moves every month at once. That is the correct behaviour and it is
           * said before the fact rather than discovered after it. */
          hint: "מה שכבר נצבר לפני שהתחלנו — ימי חופשה, ימי מחלה, ומקדמה שעדיין נפרעת. היתרות בכל החודשים נספרות מכאן, ולכן תיקון כאן מזיז את כולם.",
          vacation: "ימי חופשה שכבר נצברו",
          sick: "ימי מחלה שכבר נצברו",
          save: "לשמור",
          addAdvance: "להוסיף מקדמה שנשארה מלפני כן",
          principal: "הסכום שניתן",
          repaid: "כמה כבר נפרע",
          repaidHint: "אפשר להשאיר ריק אם עוד לא נפרע דבר",
          note: "למה",
          submit: "להוסיף",
          remove: "להסיר",
          removeLabel: (number: number) => `להסיר את מקדמה ${number}`,
        },
        /**
         * Who the medical-insurance premium is paid through (specs.md item 16).
         *
         * **The hint says what it changes**, as the gender hint does: this is a
         * label printed on the salary sheet and nothing else, and a field that
         * does not say where it goes reads as a form collecting what it feels
         * like collecting.
         */
        insurer: {
          label: "דרך מי משולם הביטוח הרפואי",
          hint: "הסוכנות, חברת הביטוח וקופת החולים — במילים שלכם. מה שנכתב כאן מופיע בשורת הביטוח הרפואי בדף המשכורת.",
          placeholder: "סוכנות, חברת ביטוח, קופת חולים",
          save: "לשמור",
          /**
           * **The one help topic with no screen of its own, and it is settled
           * here rather than there** (specs.md items 16 and 24): the help screen
           * points at an answer and never writes one, so the sentence that says
           * the application deducts nothing sits beside the field it is about.
           *
           * It states the law and then what this application does with it, in
           * that order, because the user who asks has usually been told by an
           * agency that the deduction is permitted — and it is. What they need
           * to know is that nothing here is taken off the wage, so a payslip
           * showing the full salary is not a mistake.
           */
          deduction:
            "החוק מתיר לנכות מהשכר חלק מעלות הביטוח הרפואי, והיישום הזה אינו מנכה דבר — לא ממנו ולא מתשלום אחר לגורם שלישי. הסכום ששולם נרשם בשורה שלו בדף המשכורת, והמשכורת נשארת מלאה.",
        },
        documents: {
          title: "המסמכים",
          /** Item 28's own division, said once: three documents, three dates,
           * and which of them belongs to whom. The numbers are named as absent
           * on purpose — a user who has typed three dates and no numbers should
           * be told why rather than left looking for the fields. */
          note: "שלושה מסמכים נפרדים, כל אחד עם תאריך תפוגה משלו. המספרים נשמרים מוצפנים בשורות שלהם, ותאריכי התפוגה כאן.",
          employmentPermit: "היתר העסקה",
          employmentPermitHint:
            "שייך למעסיק/ה ולא לעובד/ת, ומחודש בבקשה מקוונת לרשות האוכלוסין. בחשבון עם שני עובדים/ות זה אותו היתר.",
          workVisa: "אשרת עבודה",
          workVisaHint: "שייכת לעובד/ת, ומחודשת דרך החברה בתשלום אגרה.",
          passport: "דרכון",
          /** The threshold is not expiry (item 28), and the field holds the
           * expiry — so the sentence says both, or a user reads the date as the
           * moment to act on. */
          passportHint:
            "כאן נשמר תאריך התפוגה. ההתראה תופיע כשנשארו פחות משמונה עשר חודשים, ולא כשהוא פג.",
          none: "לא הוזן",
          save: "לשמור",
          /** The shape the fields ask for. Not a sentence to translate — it is
           * the form of the value — but it is text the user reads. */
          format: "שנה-חודש-יום",
        },
        cancel: "ביטול",
        change: "לשנות",
        /** Why a change was refused, in words (item 25). Each names the field
         * it is about, because the panel that shows it holds several. */
        refused: {
          restDay: "אפשר לבחור רק שישי, שבת או ראשון.",
          salary: "צריך להקליד סכום — מספר גדול מאפס, בלי מינוס.",
          supplement: "התוספת צריכה להיות סכום בלי מינוס. אם אין תוספת, אפשר להשאיר ריק.",
          numberName: "המספר הזה אינו אחד מהמספרים שנשמרים כאן. כדאי לרענן את הדף ולנסות שוב.",
          belowMinimum: "השכר לא יכול להיות נמוך משכר המינימום שהיה בתוקף בחודש שממנו הוא חל.",
          salaryFrom: "צריך חודש בצורה שנה-חודש, ולא לפני תחילת ההעסקה.",
          gender: "אפשר לבחור אישה או גבר.",
          /** The offer is the countries a holiday list is stored for, so a code
           * outside it is a stale screen rather than a mistake they made. */
          country: "אפשר לבחור רק מדינה שיש לה רשימת חגים שמורה. כדאי לרענן את הדף ולנסות שוב.",
          incomeTaxMode: "אפשר לבחור חישוב אוטומטי, ללא ניכוי, או אחוז קבוע.",
          incomeTaxRate: "האחוז צריך להיות מספר גדול מאפס ולא יותר מ־100. אם לא מנוכה מס בכלל, אפשר לבחור \"לא מנוכה מס\".",
          recuperationMonth: "צריך לבחור אחד מחודשי השנה.",
          date: "אחד התאריכים אינו תאריך. הצורה היא שנה-חודש-יום, למשל 2027-03-31.",
          employedSinceRange: "התאריך צריך להיות מ-01/01/2020 ועד שנה מהתאריך הנוכחי",
          days: "מספר הימים צריך להיות מספר שאינו שלילי.",
          principal: "צריך להקליד את הסכום שניתן — מספר גדול מאפס, בלי מינוס.",
          repaid: "מה שנפרע צריך להיות מספר, בלי מינוס.",
          overRepaid:
            "מה שנפרע גדול מהסכום שניתן. אפשר להקטין אותו, או להגדיל את הסכום שניתן.",
          label: "צריך לכתוב על מה השורה.",
          amount: "צריך להקליד סכום — מספר גדול מאפס, בלי מינוס.",
          shape: "אחת מהבחירות אינה מוכרת. כדאי לרענן את הדף ולנסות שוב.",
          entryUnknown:
            "השורה הזאת כבר לא קיימת. כדאי לרענן את הדף ולראות מה נשמר.",
          lifetime: "חודש הסיום לא יכול להיות לפני חודש ההתחלה.",
        },
      },
    },
  },

  /**
   * The year's holidays, chosen in advance — `EaseSalary - בחירת חגים`
   * (specs.md item 10).
   *
   * The screen is the only place a holiday's **date** is decided: on the month's
   * calendar the user never marks a day as a holiday (item 9), so the dates
   * arrive from here already drawn and the month records only whether they
   * worked one.
   */
  holidays: {
    title: "חגים לשנת",
    forWorker: "עבור",
    lead: "בוחרים מראש אילו ימים יהיו חגים בתשלום, והלוח החודשי מצייר אותם מוכנים.",
    previousYear: "לשנה הקודמת",
    nextYear: "לשנה הבאה",
    /** The picker's closing button, named for the screen that opened it. */
    backTo: (screen: string) => `חזרה ל${screen}`,
    /** How many days are chosen against how many they have, and where the quota
     * comes from — the reasoning behind the figure and not only the figure
     * (item 10). */
    quota: {
      chosen: "נבחרו",
      of: "מתוך",
      days: "ימי חג",
      why: "מאין המכסה?",
      rule: "תשעה ימי חג לשנה מלאה. לשנה שנעבדה בחלקה המכסה קטנה באותו יחס — תשעה כפול מספר חודשי ההעסקה בשנה הזו, לחלק לשנים עשר, כאשר החודש שבו ההעסקה התחילה נספר כחודש מלא.",
      /** The example is the workbook's own — `שכר_חודשי_להאנה2024.xlsx` →
       * `חודש  12.24` → C9 and the note in I9. The arithmetic is a separate
       * string because it is not Hebrew and must not be translated or
       * reordered. */
      exampleBefore: "למשל: העסקה שהתחילה באפריל נותנת תשעה חודשים, ולכן",
      exampleFigure: "(9×9)÷12 = 6.75",
      exampleAfter:
        "ימי חג לאותה שנה, ותשעה מלאים מהשנה שאחריה. היתרה מוצגת גם כשהיא אינה מספר שלם.",
      /** Item 10's "an incomplete selection is visible at a glance", said as
       * what it costs rather than as a scolding. */
      incomplete: "עדיין לא נבחרו כל הימים. חודש שבו נופל חג שלא נבחר יחושב בלעדיו.",
      complete: "כל ימי החג של השנה הזו נבחרו.",
    },
    /** The candidate list is a country's **or** a faith's, and the two are one
     * choice with two kinds of answer (item 10). */
    sources: {
      label: "רשימת החגים של",
      religions: "או של דת",
      manual: "להוסיף תאריך בעצמי",
      /** Each faith's list by its own name, which is also what a stored list
       * is called. */
      religion: {
        jewish: "חגים יהודיים",
        muslim: "חגים מוסלמיים",
        christian: "חגים נוצריים",
        druze: "חגים דרוזיים",
      },
    },
    /** A fetch that came back with nothing, in the three kinds a scrape can
     * fail in — the user is told which happened, because only one of the three
     * is worth retrying (`src/lib/scrape/failure.ts`). Each ends the same way:
     * item 12 requires that they can type the dates themselves and carry on. */
    failure: {
      title: "לא הצלחנו להביא את רשימת החגים לשנה הזו",
      unreachable:
        "לא הצלחנו להגיע לאתר שממנו הרשימה נקראת. אפשר להקליד את התאריכים כאן, וכל השאר עובד אותו דבר. ננסה שוב בפעם הבאה שהמסך ייפתח.",
      notFound:
        "האתר נפתח, אבל רשימת החגים לא נמצאה בו — כנראה מבנה העמוד השתנה. אפשר להקליד את התאריכים כאן, וכל השאר עובד אותו דבר.",
      implausible:
        "הרשימה שחזרה נראית שונה מדי מהשנים האחרות של אותו מקור, ולכן לא נשמרה. אפשר להקליד את התאריכים כאן, וכל השאר עובד אותו דבר.",
    },
    row: {
      /** The tick shows no text, so this is its whole meaning to a screen
       * reader. It names the date, because a screen of ticks is otherwise a
       * screen of identical controls. */
      choose: (date: string) => `לסמן את ${date} כחג בתשלום`,
      unchoose: (date: string) => `לבטל את ${date} כחג בתשלום`,
      /** The refusal said where it happened, rather than in a message
       * elsewhere (item 25). */
      blocked: "המכסה נוצלה במלואה",
      /**
       * A holiday that falls on their weekly rest day (item 9). Said
       * on the row itself, because a family choosing it and watching the quota
       * not move would otherwise read that as a mistake. The rest day is named
       * rather than assumed, since it is a term of the employment (item 5).
       */
      onRestDay: (restDay: RestDay) =>
        `החג נופל ב${day(restDay).bare}, יום המנוחה השבועי שלה. הוא יופיע בלוח כחג, אבל ישולם כיום מנוחה רגיל ולא ינוצל מתשעת ימי החג — אפשר לבחור תאריך אחר במקומו.`,
      move: "להעביר תאריך",
      moveLabel: (date: string) => `להעביר את החג מ-${date} לתאריך אחר`,
      /** A date nobody published: they typed it themselves, or moved a holiday onto
       * it. There is no name to show, so the row says what it is. */
      own: "תאריך שהוספת",
      empty: "אין רשימת חגים לשנה הזו.",
      part: {
        label: "כמה מהיום נלקח",
        whole: "יום מלא",
        half: "חצי יום",
        rule: "חג אפשר לקחת גם כחצי יום. הוא משולם באותו יחס ונגרע מהמכסה באותו יחס.",
      },
      /** What choosing this date would take, on a row nobody has chosen yet.
       * With half a day left in the entitlement every unchosen row is a half
       * day and nothing on the screen said so, so a family pressing one
       * expecting a whole day met the only part that fits (item 10). */
      proposed: (part: string) => `הבחירה תיקח ${part}`,
    },
    add: {
      title: "להוסיף תאריך בעצמי",
      hint: "תאריך שאינו ברשימה — חג שסוכם עם העובד/ת, או שנה שלא הצלחנו להביא.",
      date: "תאריך",
      submit: "להוסיף",
      cancel: "ביטול",
      move: "לאיזה תאריך להעביר",
      /** The button that commits a move. It is not "להעביר תאריך" a second
       * time: the link that opened the form already says that, and two controls
       * reading the same on one row is a row nobody can act on with confidence. */
      moveSubmit: "להעביר",
      /** A move once the year's list is in force (specs.md item 10). */
      amendment: {
        hint: (gender: Gender) =>
          `חודש מהשנה הזו כבר אושר, ולכן רשימת החגים בתוקף. העברה היא עכשיו שינוי מוסכם בין שני הצדדים, והיא נשמרת ברשימה בדף ${workerWords(gender).roleDefinite}.`,
        agreedOn: "מתי סוכם",
        note: "הערה — מה סוכם ומדוע",
      },
    },
    /** Why a choice was refused, in words (item 25). */
    refused: {
      holidayLimit:
        "המכסה השנתית נוצלה במלואה. אפשר לבטל יום אחר, או לקחת יום קיים כחצי יום.",
      alreadyMarked: "התאריך הזה כבר מסומן בלוח החודשי. אפשר לבחור תאריך אחר.",
      date: "התאריך אינו תאריך של השנה שמוצגת. הצורה היא שנה-חודש-יום, למשל 2026-05-01.",
      part: "החלק שנבחר אינו מוכר. כדאי לרענן את הדף ולנסות שוב.",
      entryUnknown: "החג הזה כבר לא קיים. כדאי לרענן את הדף ולראות מה נשמר.",
      amendmentNeeded:
        "חודש מהשנה הזו כבר אושר, ולכן העברת חג היא שינוי מוסכם. צריך לציין מתי סוכם ולכתוב הערה.",
      agreedOn: "שני התאריכים — הישן והחדש — צריכים לבוא אחרי יום ההסכמה.",
      confirmedMonth:
        "אחד התאריכים נופל בחודש שכבר אושר. חודש שאושר לא משתנה בדיעבד, ולכן החג לא יכול לצאת ממנו או להיכנס אליו.",
      note: "שינוי מוסכם נשמר עם הערה — מה סוכם ומדוע.",
    },
    /** The artboard's own closing sentence, which is also what saving on each
     * gesture means: nothing here is held as a draft. */
    note: "אפשר לחזור ולשנות כל עוד החודש לא יוצא.",
  },

  /**
   * The questions that open an export, and the confirmations that go with them
   * — `EaseSalary - לפני הייצוא` (specs.md items 18, 4 and 15).
   *
   * **Every question is asked beside what the month already knows**, which is
   * the whole of item 18: the user confirms or corrects rather than answering
   * from memory, and a family that reads "no advance was recorded" and
   * disagrees has found exactly the thing that would otherwise have been left
   * out by silence.
   *
   * **A question is a question and not an accusation.** The wording asks what
   * happened; it never says the user forgot something, because most of the time
   * they did not and the screen is asked for on every export.
   */
  beforeExport: {
    eyebrow: SCREEN_NAMES.beforeExport,
    /**
     * What the payslip and `/דוחות` offer instead of the file, for a month
     * nobody has confirmed yet (specs.md items 4, 17).
     *
     * **It says both halves, because the family did not ask to confirm
     * anything** — they came for a file, and the sentence has to tell them the
     * file is one press further on rather than that something is missing. The
     * words live here, beside the screen the link goes to, and both screens
     * read them: two wordings for one link is two places for it to drift.
     */
    confirmAndExport: "לאשר ולייצא",
    /** `[חודש] [שנה] של [שם העובד/ת]`, as the artboard draws it. The three
     * parts are separate elements, so nothing here is a sentence with a name
     * inside it (`CLAUDE.md`). */
    of: "של",
    /** **It says what the questions are for and what closes them**, because the
     * two export buttons below are the gesture that writes the month as
     * confirmed (item 18) — answering only releases them. A lead promising the
     * month is approved on the last answer would tell a family a month is filed
     * while nothing has been written. */
    lead: "כמה שאלות קצרות כדי לוודא שמה שסימנת באפליקציה נכון. אחרי המענה אפשר לאשר את החודש ולייצא את הגיליון.",
    /**
     * A month approved earlier, said at the top before the questions
     * (specs.md item 18). The day is joined to it, as `אושר ב־` on the
     * payslip is.
     *
     * **The questions are still asked below it**, and that is item 18's own
     * rule rather than a shortcoming of this line: exporting *begins* with
     * them, so they are asked again before every export. What this says is
     * that the family has been here before and approved this month — not that
     * there is nothing to answer.
     */
    alreadyApproved: "החודש הזה כבר אושר ב־",

    /**
     * The minimum-wage confirmation (specs.md item 4). It carries all four
     * things the item asks for: the figure, the date it took effect, where it
     * was read from, and a way to correct it.
     */
    wage: {
      title: "שכר המינימום שלפיו החודש הזה מחושב",
      /** Where the figure came from and from when it holds. The two are
       * different things and the wording keeps them apart: the row's own
       * effective date, and the address it was read at. */
      inForceFrom: "בתוקף מ־",
      readFrom: "נקרא מ־",
      /** The source page as the user knows it, which is also what item 26's
       * links call it. */
      sourceName: "כל זכות",
      note: "חודש מוערך לפי השער שהיה בתוקף בו, ולא לפי השער של היום. אם הסכום אינו נכון — אפשר להקליד אותו ידנית, והוא יישמר עם התאריך שממנו הוא בתוקף.",
      confirm: "הסכום נכון",
      confirmed: "אושר",
      correct: "לתקן",
      amountLabel: "שכר מינימום חודשי",
      save: "לשמור את הסכום",
      cancel: "לבטל",
      /** No row in the table covers this month, which is an honest answer and
       * not a failure (item 4): the table says nothing rather than reaching for
       * a figure that was not in force. */
      unknown: "היישום אינו יודע מה היה שכר המינימום בחודש הזה, ולכן צריך להקליד אותו.",
      /**
       * The three ways a fetch ends without an answer, told apart because the
       * user does different things about them (Part 4). A source that is down
       * may work in a minute; markup that moved is a defect in this
       * application; a figure outside the plausible range means the page was
       * read and disbelieved.
       */
      failed: {
        unreachable:
          "לא הצלחנו להגיע לאתר כל זכות כרגע. הסכום למטה הוא האחרון שהיישום מכיר, ואפשר גם להקליד סכום אחר.",
        notFound:
          "הגענו לאתר כל זכות, אבל לא מצאנו בו את המשפט שמפרסם את שכר המינימום. הסכום למטה הוא האחרון שהיישום מכיר, ואפשר גם להקליד סכום אחר.",
        implausible:
          "הסכום שקראנו מהאתר רחוק מדי מהשכר שהיה בתוקף עד כה, ולכן לא סמכנו עליו. הסכום למטה הוא האחרון שהיישום מכיר, ואפשר גם להקליד סכום אחר.",
      },
      /**
       * Beside any of the three, pointing at the employment group on
       * `/settings`, which is where the wage row is drawn.
       * The sentences above say the figure below is the cached one; this is
       * where the user sees *which* figure that is, from when it took effect
       * and where it was read from, which is the question the failure raises
       * and which this screen answers only for the month being exported.
       */
      failedWhere: "לראות מהו הסכום השמור ומאיפה נקרא",
      /**
       * Item 3: a salary may sit above the minimum wage and may never sit below
       * it. So a profile still holding last year's figure does not stop the
       * export — the month is confirmed at the wage in force — and the screen
       * says it is happening before the user presses, because a salary that
       * changed without being announced is exactly the silent figure Part 5 is
       * about.
       */
      raised: (salary: number, minimum: number, gender: Gender) =>
        `המשכורת הרשומה ל${workerWords(gender).role} היא ${formatRate(salary)}, ושכר המינימום שבתוקף בחודש הזה גבוה ממנה. החודש יאושר לפי ${formatRate(minimum)}, כי משכורת אינה יכולה להיות נמוכה משכר המינימום. אפשר לקבוע משכורת גבוהה יותר בדף ${workerWords(gender).roleDefinite}.`,
      refused: {
        amount: "צריך להקליד סכום גדול מאפס.",
      },
    },

    /**
     * The income tax the month is about to be confirmed with (specs.md item
     * 17: the tax is confirmed before an export and stored with the month like
     * the minimum wage is).
     *
     * **It is shown and explained here and corrected elsewhere**, which is the
     * division item 17 already draws: a month departs from the worker's setting
     * through the field on the payments screen, and a second field here would be
     * a second way to write the same override — two screens to look at when a
     * figure is wrong, and one of them beside a button that files the month.
     * How the figure was arrived at is said in `month.actions.incomeTax.from`,
     * the same words the payments card uses, so the two cannot drift apart.
     */
    incomeTax: {
      title: "מס ההכנסה שיישמר עם החודש הזה",
      /** What confirming does with it, said plainly: the figure stops moving,
       * which is what lets a past month reproduce rather than recalculate. */
      note: "הסכום מחושב עכשיו לפי תנאי ההעסקה של החודש, ונשמר יחד עם שכר המינימום ברגע שמאשרים. מכאן והלאה החודש הזה יופק תמיד עם הסכום הזה, גם אם משהו ישתנה בהמשך.",
      /** Where they have typed an amount over the row: what the sheet prints is
       * theirs, and it stands until they remove it (item 17). */
      manualNote: "הסכום הזה הוזן ידנית לחודש הזה, והוא מה שיופיע בדף המשכורת גם אחרי האישור. הסכום שהיישום חישב נשמר תחתיו, כך שהסרת התיקון מחזירה אותו.",
      /** A month that departs from the setting is corrected where item 17 puts
       * that gesture, and the card says where rather than offering it twice. */
      correct: "לתקן את המס לחודש הזה",
    },

    /**
     * The recuperation day rate (specs.md item 15), confirmed the way the
     * minimum wage is and asked only in the month the payment falls in.
     *
     * **The days are reported and only the rate is asked**, which is item 15
     * read as it is written: the entitlement is worked out from their seniority,
     * and the day rate is the one figure in it the application cannot derive.
     */
    recuperation: {
      title: "ערך יום הבראה לחודש הזה",
      days: "החודש משולמים",
      note: "ערך יום ההבראה אינו נגזר מהמשכורת — הוא נקבע מחוץ ליישום ומתעדכן כל יולי — ולכן מאשרים אותו כאן ושומרים אותו עם החודש שחושב לפיו.",
      unknown: "היישום אינו יודע מה היה ערך יום ההבראה בחודש הזה, ולכן צריך להקליד אותו.",
      amountLabel: "ערך יום הבראה",
      refused: {
        amount: "צריך להקליד סכום גדול מאפס.",
      },
    },

    /**
     * The open spell of sickness (specs.md items 8 and 18). **A block and not a
     * warning**, which item 18 says outright: the one thing an open spell can
     * get wrong is counting days for a worker who was already back.
     */
    openSpell: {
      title: "יש מחלה שעדיין פתוחה",
      /** Named by the day it began, because that is the fact the family has and
       * the one that says which spell is meant. */
      since: "המחלה נרשמה מ־",
      ask: (gender: Gender) =>
        `האם ${workerWords(gender).roleDefinite} ${workerWords(gender).returned} לעבודה, ובאיזה יום?`,
      returnLabel: "תאריך החזרה",
      save: "לסגור את המחלה",
      note: (gender: Gender) =>
        `בלי תשובה אי אפשר לייצא את החודש: מחלה שנשארה פתוחה בטעות סופרת ימים למי שכבר ${workerWords(gender).returned}.`,
      refused: {
        beforeTheSpell: "תאריך החזרה צריך להיות אחרי היום שבו התחילה המחלה.",
      },
    },

    /** The current month, exported before its last day (specs.md item 21): a
     * warning and not a block, which names how the days still ahead are counted
     * and what to do when one of them turns out otherwise. */
    notEnded: {
      title: "החודש עדיין לא הסתיים",
      note: "הימים שנותרו בו מחושבים כימי עבודה רגילים — אם יקרה בהם משהו, אפשר לסמן אותו בלוח ולייצא את החודש שוב.",
    },
    /**
     * Item 9. The figure on this screen
     * already pays an unanswered holiday as worked, so the note says so: a
     * family reading a total that includes holiday pay should know it is a
     * lean and not an answer they gave.
     */
    unansweredHoliday: {
      title: "יש חג שעדיין לא נענה",
      note: "בחודש הזה יש חג שעוד לא סומן אם העובד/ת עבד/ה בו. בינתיים הוא מחושב כאילו עבד/ה, כדי שהסכום לא יהיה נמוך מדי — אבל אי אפשר לייצא את החודש עד שמסמנים בלוח אם עבד/ה בו או לא.",
    },

    /**
     * The seven questions. Each `ask` is what the user answers, each `from` is
     * what the month already holds — never a sentence about what they should
     * have done — and `detail` words the items themselves.
     *
     * **Every one of them is a question the chips can answer.** The artboard
     * words the holidays as `אילו חגים נעבדו?` and draws כן/לא beneath it,
     * which is a question its own control cannot answer. Which holiday was
     * worked is recorded on the holiday itself in the month's calendar — this
     * screen confirms and never records, so the question it may ask is whether
     * there were any.
     *
     * **A count agrees with what it counts.** Hebrew writes one as a word after
     * the noun — `חג אחד`, `יום מחלה אחד` — where every other number is a
     * numeral before a plural, so a format string produces `1 חגים` and the
     * user reads it as a defect in the application. Zero never reaches the
     * counting branch: a month that recorded nothing has a wording of its own,
     * because "no advance was recorded" is what they are being asked to confirm.
     */
    questions: {
      yes: "כן",
      no: "לא",
      /**
       * The recorded items themselves, under the question that asks about them
       * — the dates off the calendar and the amounts off the payments screen
       * (specs.md item 18).
       *
       * **A date arrives already worded.** `dateLabels.ts` imports this file,
       * so it cannot be called from inside it; the screen words the day or the
       * range there — where "16–20 באוגוסט" and a range crossing a month are
       * already solved and tested — and hands the string in. What is added here
       * is only what the date alone does not say.
       */
      detail: {
        /** A day taken in part (specs.md item 10). Half is the only part the
         * calendar offers, and any other fraction is still written honestly
         * rather than silently rounded to a whole day. */
        half: "חצי יום",
        partOfDay: (fraction: number) => `${formatDays(fraction)} יום`,
        /** The one fact the month records about a holiday (item 9), beside the
         * date it fell on. Both answers are listed, so the list can be read
         * against the calendar. */
        worked: "נעבד",
        notWorked: "לא נעבד",
        /** Item 9's third state, said beside the date on the pre-export list.
         * It is the reason the month cannot be exported, so it is named rather
         * than shown as one of the two answers. */
        unanswered: "עדיין לא נענה",
        /** Between a date and what is said about it. A middot and not a comma:
         * the two halves are separate facts and neither is a clause. */
        separator: " · ",
      },
      /** **The count is part of the sentence and not only the sum.** A month
       * may record two advances, and `נרשמה מקדמה של 1,000 ₪` then describes
       * one advance of a figure that was never given — the amounts are listed
       * beneath it, and a sum presented as a single payment contradicts them.
       * */
      advanceGranted: {
        ask: "ניתנה מקדמה החודש?",
        from: (agorot: number | null, items: number) => {
          if (agorot === null) return "לא נרשמה מקדמה בחודש הזה";
          if (items <= 1) return `נרשמה מקדמה של ${formatAgorot(agorot)}`;
          return `נרשמו ${formatDays(items)} מקדמות בסך ${formatAgorot(agorot)}`;
        },
        mismatch: "מקדמה שניתנה נרשמת במסך התשלומים, ומשם היא נכנסת לחישוב.",
      },
      advanceRepaid: {
        ask: "נפרע החודש חלק ממקדמה קודמת?",
        from: (agorot: number | null, items: number) => {
          if (agorot === null) return "לא נרשם פירעון בחודש הזה";
          if (items <= 1) return `נרשם פירעון של ${formatAgorot(agorot)}`;
          return `נרשמו ${formatDays(items)} פירעונות בסך ${formatAgorot(agorot)}`;
        },
        mismatch: "פירעון של מקדמה נרשם במסך התשלומים, ומשם הוא נכנס לחישוב.",
      },
      freeRestDays: {
        /** It names their own rest day, so a worker who rests on Friday is asked
         * about Fridays (specs.md item 5) — and the adjective agrees with it,
         * since שבת is feminine and יום שישי is not. */
        ask: (restDay: RestDay) =>
          `היו ${day(restDay).plural} ${agrees(day(restDay)).freePlural}?`,
        from: (restDay: RestDay, days: number) => {
          const words = day(restDay);
          const agreement = agrees(words);
          if (days === 0) {
            return `לא סומנו ${words.plural} ${agreement.freePlural} בלוח`;
          }
          if (days === 1) {
            return `${agreement.wasMarkedOne} בלוח ${words.short} ${agreement.free} ${agreement.one}`;
          }
          return `סומנו בלוח ${formatDays(days)} ${words.plural} ${agreement.freePlural}`;
        },
        mismatch: "יום מנוחה חופשי מסומן בלוח של החודש.",
      },
      holidaysWorked: {
        /** A question the chips can answer. *Which* holiday they worked are
         * marked on the holiday itself, on the month's calendar, which is where
         * the `mismatch` sentence sends them.
         *
         * **Asked about the worker and not about the holidays** (item 31): the
         * passive שנעבדו names nobody, and the question is whether *she*
         * worked them. So the verb is hers and is inflected. */
        ask: (gender: Gender) =>
          `היו חגים ${workerWords(gender).thatWorked} בהם?`,
        from: (falling: number, worked: number) => {
          if (falling === 0) return "לא נופלים חגים בחודש הזה";
          if (falling === 1) {
            return worked === 1
              ? "בחודש הזה נופל חג אחד, והוא סומן כנעבד"
              : "בחודש הזה נופל חג אחד, והוא לא סומן כנעבד";
          }
          const fell = `בחודש הזה נופלים ${formatDays(falling)} חגים`;
          if (worked === 0) return `${fell}, ואף אחד מהם לא סומן כנעבד`;
          if (worked === 1) return `${fell}, ואחד מהם סומן כנעבד`;
          return `${fell}, ו־${formatDays(worked)} מהם סומנו כנעבדו`;
        },
        mismatch: "מה שנעבד בחג מסומן על החג עצמו בלוח של החודש.",
      },
      /** Asked for item 18's own reason: the vacation balance is replayed and
       * never stored (item 13), so a day marked on the wrong month moves every
       * later month. Half days are counted, which is why the
       * count can read `1.5`. */
      vacationDays: {
        ask: "היו ימי חופשה?",
        from: (days: number) => {
          if (days === 0) return "לא סומנו ימי חופשה בחודש הזה";
          if (days === 1) return "סומן יום חופשה אחד";
          return `סומנו ${formatDays(days)} ימי חופשה`;
        },
        mismatch: "ימי חופשה מסומנים בלוח של החודש.",
      },
      sickDays: {
        ask: "היו ימי מחלה?",
        from: (days: number) => {
          if (days === 0) return "לא סומנו ימי מחלה בחודש הזה";
          if (days === 1) return "סומן יום מחלה אחד";
          return `סומנו ${formatDays(days)} ימי מחלה`;
        },
        mismatch: "ימי מחלה מסומנים בלוח של החודש.",
      },
      thirdParty: {
        ask: "שולם משהו לגורם אחר?",
        from: (count: number) => {
          if (count === 0) return "לא נרשמו תשלומים לגורם אחר בחודש הזה";
          if (count === 1) return "נרשם תשלום אחד לגורם אחר";
          return `נרשמו ${formatDays(count)} תשלומים לגורם אחר`;
        },
        mismatch: "תשלום לגורם אחר נרשם במסך התשלומים.",
      },
    },

    /** What a contradicting answer produces — a warning and never a refusal.
     * They are the one who knows what happened, and what item 18 buys is that they
     * was asked. */
    mismatch: {
      title: "שווה לבדוק לפני הייצוא",
    },

    /**
     * The month is confirmed here (specs.md Part 5, the four states): the
     * moment the minimum wage is confirmed against it is the moment the base
     * monthly salary is copied off the profile onto the month, and the moment
     * its figures stop moving with the profile.
     */
    finish: {
      /** The artboard's own words, and the version the workbook itself asks
       * for: cell I1 says the helper column is hidden before printing. */
      action: "לייצא לאקסל",
      /**
       * The second of item 2's two versions, as a button of equal weight beside
       * the first.
       *
       * **Neither artboard draws a chooser**, so this is a control the design
       * pass did not draw. The two differ in one thing
       * only, and the name says which: a file that quietly carried the
       * household's notes under the same name as one that did not is how this
       * pair goes wrong after it leaves the application.
       */
      actionWithNotes: "לייצא עם ההערות",
      /** Under both buttons, because a user reading the two needs to know what
       * the difference actually is before they pick one. */
      versions:
        "שתי הגרסאות זהות בסכומים. הן נבדלות רק בכך שעמודת ההערות מוצגת או מוסתרת, וההערות נכתבות בשתיהן.",
      back: "לחזור לחודש",
      /** Why the buttons are not pressable, in the order the screen resolves
       * them: the blocks first, because no answer makes them go away. */
      blocked: "כדי לייצא צריך קודם לטפל במה שמסומן למעלה.",
      /**
       * How far through item 18's seven questions the user is, said instead of
       * a sentence with no number in it.
       *
       * **It names a figure because the rows do not.** Seven questions are
       * near-identical to look at, so six answered and one not leaves no way to
       * find the seventh except to read all seven again.
       *
       * The two figures are each their own isolate, so a digit never reorders
       * inside the Hebrew around it (`docs/agents/rtl.md`).
       */
      counted: (answered: number, of: number): Said => [
        "נענו ",
        { value: String(answered) },
        " מתוך ",
        { value: String(of) },
      ],
      /**
       * The control beside the count. It carries no figure of its own — the
       * count beside it already says the number — but it agrees with how many
       * questions are left, because Hebrew inflects the noun and its verb
       * together: `לשאלה שנותרה` beside `נענו 1 מתוך 7` says one question
       * remains where six do.
       */
      toFirstUnanswered: (remaining: number) =>
        remaining === 1 ? "לשאלה שנותרה" : "לשאלות שנותרו",
      /** Said after the month was confirmed and the file was asked for, which
       * are one gesture: confirming is what stops the month moving with the
       * profile, and the file is what the user came for. */
      done: "החודש אושר, והקובץ ירד למחשב.",
    },
  },

  /**
   * The month sheet's own rows: the label the export writes on each, and the
   * sentence behind its "?" (specs.md item 24). The sentences say how a figure
   * was reached in words rather than as a formula — a sentence that reads as
   * arithmetic has failed at the one job it has.
   *
   * Wording that carries a number is a function, so the number is placed inside
   * a Hebrew sentence here rather than assembled by the engine out of fragments:
   * a sentence built by concatenation is a sentence no one can correct without
   * reading code.
   */
  sheet: {
    /**
     * The sheet's own sentences worded for the worker's gender — the four
     * placeholders its labels carry (specs.md Part 3: wording that names the
     * worker by gender is filled from the profile rather than fixed in the
     * template, so a sheet never calls a man a woman).
     *
     * **Whole words and never a suffix.** Hebrew inflects a verb in more than
     * its ending — `שעבדה` and `שעבד` differ at the end, `אליה` and
     * `אליו` do not — so each form is written out, as `restDayTokens`
     * writes each day out. The inclusive `עובד/ת` is not among them: a sheet
     * that knows which it is has no reason to offer both.
     */
    genderTokens: (gender: Gender) => ({
      /** The noun a label needs — `ביטוח רפואי ל{{worker_role}}`. */
      worker_role: workerWords(gender).role,
      /** The definite noun, in `I1`'s instruction to the person preparing the
       * sheet: have the worker sign it. */
      worker_definite: workerWords(gender).roleDefinite,
      /** And send *them* a copy — the same sentence's pronoun. This one is the
       * sheet's alone, because no screen sends anything anywhere. */
      to_worker: gender === "female" ? "אליה" : "אליו",
      /** The verb four of the day-count labels end on: the Saturdays they
       * worked that month. */
      worked: workerWords(gender).thatWorked,
    }),

    /** The sheet's identity line, `{{passport_line}}` in `A4` — the passport
     * number item 22 says is written into it. The account number beside it
     * needs no words: `C3` already says "מס' חשבון:". */
    passportLine: (number: string) => `מספר דרכון: ${number}`,

    /**
     * The day an advance was handed over, in `הערות` beside the reason the
     * family gave for it (specs.md item 20).
     *
     * **It goes in the note column and never in a column of its own**, so the
     * 2026 workbook's month tab keeps its structure (`CLAUDE.md`). The date is
     * written with the month's name rather than as digits, because the cell is
     * read by a person and `21.4` is read differently in two countries.
     */
    advanceGivenOn: (date: string) => `ניתנה ב-${date}`,

    /**
     * The rest day as the month template's own labels name it — the six
     * placeholders thirteen of its cells carry (specs.md Part 3).
     *
     * **The template says Saturday and Friday literally, and the rest day is a
     * term of the employment (item 5), so those words are the month's and not
     * the template's.** A worker who rests on Friday receives a sheet that says
     * Friday throughout and counts their Fridays, and Hanna's sheet is unchanged
     * word for word — which is what keeps one template rather than three.
     *
     * The one-letter prefixes compose, so `עבודה ב{{rest_day}}` is `עבודה בשבת`
     * for Hanna and `עבודה ביום שישי` for a Friday-resting worker, and no
     * prefixed form is stored.
     */
    restDayTokens: (restDay: RestDay) => ({
      rest_day: day(restDay).bare,
      rest_days: day(restDay).plural,
      rest_days_definite: day(restDay).pluralDefinite,
      /** The rest-eve is the working day before the rest day (item 14), which
       * is Friday only for the Saturday-resting common case. */
      rest_eve_days: eve(restDay).plural,
      rest_eve_days_definite: eve(restDay).pluralDefinite,
      /** `F3` labels the dates in `G3`, and this one is a whole term rather
       * than a noun in a sentence: the adjective agrees with the day, so
       * "שבת חופשית" against "שישי חופשי". The calendar's own mark reads the
       * same words (`freeRestDay`). */
      free_rest_day: freeRestDay(restDay),
    }),

    /** What the exported file is called. */
    file: {
      month: "משכורת",
      /** Item 23's file: the year's accrual, use and closing balance, kept
       * separate for vacation and for sick days. */
      balances: "חופשה ומחלה",
      /** The version that shows the workbook's helper column, said in the name:
       * two files with one name, one of which quietly carries the household's
       * notes, is how this pair goes wrong after it leaves the application. */
      withNotes: "עם הערות",
    },

    lines: {
      base: "שכר החודש",
      /**
       * **The label is a function of their rest day; the key never is.** The key
       * is `lineKeys.restEveSupplement`, which addresses a stored override
       * (item 17) and must not move, while the label names the day the money is
       * actually for: "תוספת ימי שישי" for Hanna and "תוספת ימי חמישי"
       * for a Friday-resting worker, whose rest-eve is Thursday (item 14).
       */
      restEveSupplement: (restDay: RestDay) =>
        `תוספת ${eve(restDay).plural}`,
      restDays: (restDay: RestDay) => `עבודה ב${day(restDay).bare}`,
      holidaysWorked: "עבודה בחג",
      sickDeduction: "ניכוי ימי מחלה",
      recuperation: "דמי הבראה",
      /** The template's own words for row 22 (specs.md item 20). */
      hospitalOvertime: "שעות עבודה נוספות במהלך אישפוז",
      incomeTax: "מס הכנסה",
      advanceGranted: "מקדמה שניתנה",
      advanceRepaid: "מקדמה שנפרעת",
    },

    /**
     * The seven column H rows, **named in the template's own words** (specs.md
     * items 2, 16), never a paraphrase, which item 2 does not allow: the
     * exported file has to carry
     * the labels a month tab carries, and a screen teaching the user a name the
     * sheet does not use sends them looking for a row that is not there.
     * `דמי השמה` and `דמי תאגיד` are two different fees in this
     * industry and neither of them is `דמי תיווך`.
     *
     * Each is `template_month_standard.xlsx` -> `sheet1` cell by cell: B12,
     * B13, B14, B15 and B16 carry these words outright. B10 and B21 are blank
     * in the template because their labels are written at export with the
     * period each covers — the medical insurance's year and the national
     * insurance's quarter (item 19) — so those two are the application's, and
     * are the plain name of the payment without the period.
     */
    thirdParty: {
      medicalInsurance: "ביטוח רפואי",
      placementFee: "דמי השמה",
      agencyFee: "דמי תאגיד",
      visaExtensionFee: "אגרה להארכת ויזה",
      workerVisa: "ויזת עובד זר",
      licenceFee: "אגרה להארכת רשיון העסקה",
      nationalInsurance: CONTROLS.nationalInsuranceKind,
    },

    /** The sheet prints a total per column before the month's own two totals:
     * criterion 1 checks four figures, not two. */
    subtotals: (restDay: RestDay) => ({
      E: "סך שכר החודש",
      F: `סך ${day(restDay).plural} וחגים`,
      G: "סך תשלומים חד־פעמיים",
      H: "סך תשלומים לגורמים שלישיים",
    }),

    reporting: {
      standardDays: "ימי תקן",
      actualDays: "ימים בפועל",
      /** The two counts as one row, which is how the sheet asks for them: the
       * Wage Protection Act wants both on the payslip, and a screen showing one
       * of them has answered half the requirement (specs.md items 2, 5). */
      workDays: "ימי עבודה (בפועל / תקני)",
      daysUsed: "ימים שנוצלו החודש",
      balanceLeft: "יתרה שנשארה",
      nationalInsuranceEstimate: "אומדן ביטוח לאומי לחודש",
      /** Precedes the months a quarterly or yearly payment covers, which travel
       * beside the line rather than inside its label (specs.md item 19). */
      coversMonths: "בגין החודשים",
    },

    why: {
      /** Item 5's own asymmetry, said in the order a reader meets it: what the
       * standard count is and what it pays, then what leaves the actual count
       * and what does not. The worked holiday is named on both sides, because
       * a holiday behaving oppositely in money and in the counts is the check
       * item 5 says to hold on to. */
      workDays: (restDay: RestDay) =>
        `ימי התקן הם כל ימי החודש חוץ מ${day(restDay).pluralDefinite}, והמשכורת מחושבת מהם — חופשה או מחלה אינן מקטינות אותם. הימים בפועל הם אותם ימים פחות הימים שלא נעבדו: יום חופשה ויום מחלה. חג אינו יורד מהם, בין שנעבד ובין שלא: חג שנעבד הוא יום עבודה ככל יום אחר, וחג שלא נעבד הוא יום חופש בתשלום. חוק הגנת השכר מחייב לציין בתלוש את שני המספרים.`,
      base: (standardDays: number, restDay: RestDay) =>
        `משכורת חודשית מלאה. היא נשענת על ${standardDays} ימי התקן של החודש — כל ימי החודש חוץ מ${day(restDay).pluralDefinite} — ולכן חופשה או מחלה אינן מקטינות אותה.`,
      restEveSupplement: (restEves: number, restDay: RestDay) =>
        `תוספת קבועה שנקבעה בפרופיל עבור כל ${eve(restDay).bare}, והחודש היא משולמת עבור ${restEves} ${eve(restDay).plural}.`,
      restDays: (worked: number, restDay: RestDay) =>
        `עבודה ב${day(restDay).bare} משולמת בתעריף המנוחה השבועית: יום עבודה ועוד שעה, בתוספת של חצי. המנוחה השבועית של עובד/ת סיעוד היא 25 שעות ולא 24, ולכן התעריף גבוה מיום וחצי רגיל. החודש נעבדו ${worked} ${day(restDay).plural}.`,
      holidaysWorked: (holidays: number, restDay: RestDay) =>
        `חג שנעבד משולם באותו תעריף כמו ${day(restDay).bare}. חג שלא נעבד אינו מזכה בתוספת, כי המשכורת החודשית משולמת עליו במלואה. החודש נעבדו ${holidays} ימי חג.`,
      sickDeduction: (days: number, restDay: RestDay) =>
        `המשכורת החודשית משולמת במלואה גם בחודש שהיו בו ימי מחלה, ולכן השורה הזו מחזירה את החלק שדמי המחלה אינם מכסים: על היום הראשון של כל מחלה לא משולמים דמי מחלה, על השני והשלישי משולם חצי יום, ומהיום הרביעי ואילך המחלה משולמת במלואה. כך נשאר בדיוק מה שהחוק מזכה בו. החודש הניכוי הוא על ${formatDays(days)} ימים, בערך של יום מחלה. ${day(restDay).plural} שבתוך תקופת המחלה ${agrees(day(restDay)).counted} לתקופה ${agrees(day(restDay)).andSubtracted} מהמאזן, אך ${agrees(day(restDay)).arentPaid} ${agrees(day(restDay)).andArentDeducted} — המשכורת ממילא אינה כוללת ${agrees(day(restDay)).them}.`,
      /**
       * Recuperation (specs.md item 15). The sentence says the three things the
       * user cannot see from the figure: that the days come from their seniority
       * and not from a choice, that the year is measured from the employment
       * anniversary and not from January, and that the day rate is not derived
       * from the salary — which is why it is confirmed rather than calculated.
       */
      /** Hospital overtime (specs.md item 20): typed, and owed by no law. */
      hospitalOvertime: (note?: string) =>
        `הסכום הוקלד בעמוד התשלומים ולא חושב. עובד/ת סיעוד המועסק/ת בבית המטופל אינו/ה זכאי/ת לפי החוק לתשלום על שעות נוספות, ולכן תשלום על השעות בבית החולים הוא החלטה של המשפחה.${note ? ` הערה: ${note}` : ""}`,
      recuperation: (days: number) =>
        `דמי הבראה משולמים פעם בשנה, בחודש שנקבע בפרופיל של העובד/ת. מספר הימים נקבע לפי הוותק: חמישה ימים על השנה הראשונה, שישה על השנייה והשלישית, שבעה מהרביעית עד העשירית, ואילך לפי הסולם שבחוק. השנה נמדדת מיום תחילת ההעסקה ועד יום השנה שאחריו — ולא לפי השנה הקלנדרית, שלפיה נמדדת החופשה — ואין זכאות עד שהושלמה שנת עבודה מלאה. החודש משולמים ${formatDays(days)} ימים. ערך יום ההבראה אינו נגזר מהשכר: הוא נקבע בחוק ומתעדכן בכל יולי, ולכן הוא מאושר ונשמר עם החודש שחושב לפיו.`,
      /**
       * Income tax (specs.md item 17). It says the three things they cannot see
       * from the amount — that the brackets are annual and the month
       * is a twelfth, that the credit points come from the gender on the
       * profile and are never asked for, and that at the minimum wage the
       * credit is larger than the tax, which is why an ordinary month shows
       * zero and that zero is an answer rather than a line nobody filled in.
       */
      incomeTax:
        "מס ההכנסה מחושב מהברוטו של החודש לפי מדרגות המס של אותה שנה. המדרגות נקבעות בחוק על בסיס הכנסה שנתית, ולכן החישוב נעשה על השכר כפול שתים עשרה והתוצאה מחולקת בחזרה לחודש. מהסכום מופחתות נקודות הזיכוי: עובד/ת זר/ה בסיעוד בבית המטופל/ת מקבל/ת 2.25 נקודות, ואישה מקבלת חצי נקודה נוספת — הן נגזרות מהפרופיל ואין צורך להזין אותן. נקודות הזיכוי אינן מחזירות כסף, ולכן כשהן גדולות מהמס השורה היא אפס. בשכר המינימום זה המצב הרגיל: המס עומד על כ־644 ₪ והזיכוי של אישה שווה 665.50 ₪ בחודש, ולכן לא מנוכה מס עד שכר של כ־6,655 ₪ בחודש.",
      advanceGranted: (advanceNumber: number) =>
        `מקדמה מספר ${advanceNumber} שניתנה החודש ומתווספת לסכום המועבר. היא תיפרע בחודשים הבאים, לפי הסכום שיוזן בכל חודש.`,
      advanceRepaid: (advanceNumber: number) =>
        `החזר של מקדמה מספר ${advanceNumber} שניתנה קודם לכן. הסכום נקבע לחודש הזה בלבד ואינו נגזר מלוח תשלומים קבוע.`,
      /**
       * A line the user added, explained in two halves: how long it lasts, and
       * where the user put it (specs.md item 20). The label is the user's own
       * words and is never written here — only the reasoning beside it is.
       *
       * **Two whole sentences joined, and not a sentence assembled from
       * fragments.** The lifetime and the placement are independent choices and
       * writing all four combinations out would be four sentences to keep in
       * step; each half here is a complete sentence that reads correctly on its
       * own, which is what keeps the join from being the thing `CLAUDE.md`
       * warns about. The **direction** is deliberately not a third half: the
       * amount already carries its sign, and a sentence restating it would say
       * what the figure beside it says.
       */
      userLine: {
        standing:
          "שורה קבועה שהגדרת בפרופיל, והיא חוזרת בכל חודש באותו סכום עד שתשנה או תפסיק אותה. היא נשמרת עם החודש שחושב, ולכן הפסקה שלה עכשיו אינה משנה חודשים קודמים.",
        oneOff: "שורה שהוספת לחודש הזה בלבד, עם הסיבה שרשמת לה.",
        beforeGross:
          "בחרת שהיא תיכנס לסך הכול של החודש, ולכן היא גם נכללת באומדן הביטוח הלאומי, שמחושב מעלות החודש המלאה.",
        afterGross:
          "בחרת שהיא תבוא אחרי סך הכול של החודש, ולכן היא משנה רק את הסכום שמועבר בפועל ואינה נכללת באומדן הביטוח הלאומי.",
      },
      thirdParty:
        "תשלום שיוצא לגורם שלישי ולא לעובד/ת, ולכן אינו נכלל בסכום שמשולם לה.",
      nationalInsurancePaid:
        "הכסף שיצא בפועל לביטוח לאומי. התשלום נעשה אחת לרבעון ובדיעבד, ולכן הוא מופיע רק בחודש שבו שולם, יחד עם החודשים שהוא מכסה. זה אינו אומדן החודש: האומדן הוא מה שהחודש צבר, וזה מה שיצא מהחשבון.",
      gross: "השכר, התוספות והתשלומים החד־פעמיים של החודש, לפני כל ניכוי. זה מה שהחודש עלה, וממנו נגזר גם אומדן הביטוח הלאומי.",
      afterWithholding:
        "הברוטו פחות מה שמנוכה ממנו — כרגע מס הכנסה בלבד. מקדמה, וכן שורה שהוספה ומקומה נקבע אחרי הסכום, אינן משנות את הנטו אלא רק את מה שמועבר בסוף.",
      net: "מה שמועבר בפועל: הנטו, אחרי המקדמות ואחרי השורות שהוספת וביקשת שישבו אחרי הסכום.",
      subtotal: (restDay: RestDay) => ({
        E: `סכום שורות השכר של החודש — המשכורת החודשית, תוספת ${eve(restDay).pluralDefinite}, וכל תשלום קבוע שהגדרת.`,
        F: `סכום התשלומים עבור עבודה ב${day(restDay).bare} ובחג, שניהם בתעריף המנוחה השבועית.`,
        G: "סכום התשלומים החד־פעמיים של החודש.",
        H: "סכום מה ששולם לגורמים שלישיים. אינו נכנס לסכום שמשולם לעובד/ת.",
      }),
      /**
       * **It says the number, which is what the family came to find out.** The
       * sentence it replaced described the arithmetic instead — "the monthly
       * part of the yearly quota" — and named no figure at all, so the one
       * question the panel is opened to answer was the one it did not answer.
       *
       * The closing line is here because the quota is stated in **working**
       * days (item 7): a family reading 14 against the Annual Leave Act's 16
       * has no way to tell that the difference is the weekly rest, and the
       * link beside this sentence leads to the Act.
       */
      vacationBalance: (seniorityYear: number, daysPerYear: number) =>
        `בשנה ה־${seniorityYear} להעסקה מגיעים ${daysPerYear} ימי חופשה — חלק מהם נצבר בכל חודש. מה שלא נוצל נשמר לחודשים ולשנים הבאות ואינו נמחק. יום המנוחה השבועי אינו נספר כיום חופשה.`,
      sickBalance:
        "ימי המחלה נצברים יום וחצי בכל חודש עבודה עד תקרה של תשעים ימים, ומה שלא נוצל נשמר לחודשים הבאים ואינו מתאפס בסוף השנה.",
      /**
       * One sentence per base, because item 19 has two and requires the screen
       * to say which produced the figure beside it. The base travels on the
       * month's own result (`MonthResult.nationalInsuranceBase`), so no screen
       * is handed the household's setting to decide this for itself.
       *
       * Neither sentence states a rate the user could be asked to enter: the
       * 3.6% is the application's own figure, read from the dated table and
       * shown beside the link to the page it came from.
       */
      nationalInsuranceEstimate: (base: NationalInsuranceBase) =>
        base === "paid"
          ? "אומדן בלבד, לאישור ולא כעובדה: 3.6% ממה ששולם בפועל בחודש הזה — עלות החודש המלאה, בתוספת מקדמה שניתנה במהלכו ובהפחתת קיזוז שנפרע ממנו — לפי מה שנבחר בהגדרות. מס הכנסה אינו מופחת מהבסיס. הסכום שנדרש בפועל שונה לעיתים מהאומדן, והתשלום עצמו מופיע רק בחודש שבו שולם."
          : "אומדן בלבד, לאישור ולא כעובדה: 3.6% מעלות החודש המלאה — השכר, התוספות, השבתות והחגים והתשלומים החד־פעמיים — שהיא השכר שעליו משולמים דמי הביטוח, ולכן מקדמות וקיזוזים אינם משנים אותה. הסכום שנדרש בפועל שונה לעיתים מהאומדן, והתשלום עצמו מופיע רק בחודש שבו שולם.",
    },

    /** A refusal says why, not only what. The dates it concerns travel beside
     * it on the refusal itself, so the interface names them isolated rather
     * than inside a Hebrew sentence (specs.md Part 5). */
    refusals: {
      holidayLimit: (allowed: number) =>
        `המכסה היא ${allowed} ימי חג בשנה, והרישום הזה חורג ממנה. אפשר להסיר חג אחר שנבחר לשנה הזו במקומו.`,
      /** Their own day, not everyone's: item 5 says the rest day is a term of
       * the employment, so the sentence names the day this employment holds
       * rather than telling a Friday-resting worker that Saturday is theirs. */
      freeRestDayNotRestDay: (restDay: RestDay) =>
        `${day(restDay).short} ${agrees(day(restDay)).free} ${agrees(day(restDay)).wasRecorded} על יום שאינו ${day(restDay).bare}. יום המנוחה השבועית של העובד/ת הוא ${day(restDay).bare}, ולכן הרישום הזה לא יכול להיות נכון.`,
      dayRecordedTwice:
        "בתאריך הזה נרשמו שני סימונים. יום אחד לא יכול להיות גם יום שנעבד וגם יום שלא נעבד, ואי אפשר לספור אותו פעמיים. היישום אינו יודע מה מבין השניים קרה, ולכן הוא עוצר ומבקש שתחליט/י — במקום לבחור לבד ולהראות סכום שנראה רגיל לגמרי.",
      thirdPartyPaidTwice: (paymentType: string) =>
        `נרשמו שני תשלומים מסוג ${paymentType} באותו חודש. דף המשכורת מחזיק שורה אחת לכל סוג תשלום, ושתי שורות באותו שם אי אפשר לעדכן או להסביר בנפרד. אפשר לרשום אותם כתשלום אחד מסוכם, או לבחור סוג אחר לאחד מהם.`,
      /**
       * Two movements of one kind on one advance in a month (specs.md item 20).
       * It says the same thing `thirdPartyPaidTwice` says, because it is the
       * same rule: two rows under one key can be neither overridden nor
       * explained apart, and the answer is one summed figure.
       */
      advanceRecordedTwice: (advanceNumber: number, kind: AdvanceKind) =>
        kind === "granted"
          ? `מקדמה מספר ${advanceNumber} נרשמה פעמיים כמקדמה שניתנה באותו חודש. אפשר לרשום אותה כסכום אחד מסוכם.`
          : `נרשמו שני החזרים של מקדמה מספר ${advanceNumber} באותו חודש. דף המשכורת מחזיק שורה אחת לכל החזר בחודש, ושתי שורות באותו שם אי אפשר לעדכן או להסביר בנפרד. אפשר לרשום אותן כהחזר אחד מסוכם.`,
      sickBalanceExhausted: (available: number, requested: number) =>
        `נרשמו ${formatDays(requested)} ימי מחלה, ובמאזן יש ${formatDays(available)} בלבד. יתרת המחלה אינה יורדת מתחת לאפס, ולכן אי אפשר לרשום מעבר לה. ימים מעבר ליתרה הם היעדרות ללא זכאות, וזה מצב שהיישום עדיין אינו יודע לחשב — עדיף לומר זאת מאשר לשלם או לנכות עליהם בשקט.`,
    },

    /** A warning changes no figure and stops nothing. It is worded as what the
     * law asks rather than as what the user did wrong (specs.md item 7). */
    warnings: {
      vacationUnderSeven: (year: number, days: number, required: number) =>
        required === 7
          ? `בשנת ${year} נוצלו ${formatDays(days)} ימי חופשה. החוק מבקש לפחות שבעה ימי חופשה בשנה. היתרה עצמה נשמרת ואינה נמחקת.`
          : `בשנת ${year} נוצלו ${formatDays(days)} ימי חופשה, מתוך ${formatDays(required)} שנצברו בה. החוק מבקש לפחות שבעה ימים בשנה, ובשנה חלקית את מה שנצבר. היתרה עצמה נשמרת ואינה נמחקת.`,
      /** The recuperation month with nothing to price its days at (item 15).
       * It names the days, because that is the part the application does know
       * and the part the user would otherwise have to work out for themselves. */
      /** A month whose tax year the application holds no bracket table for
       * (item 17). It names the year, because that is the part that says which
       * table is missing and the part a fetch would fix. */
        /**
         * **The month is paying under the minimum wage that was in force during
         * it** — the one figure in this application that is not the family's to
         * choose.
         *
         * It names both figures rather than only the shortfall, because the
         * family has to recognise the one they are looking at before the
         * sentence means anything. It says where the correction happens, since
         * the wage is not edited on this screen: the confirmation before the
         * export raises the month by itself.
         */
        belowMinimumWage: (paid: string, minimum: string) =>
          `החודש הזה מחושב לפי ${paid} לחודש, ושכר המינימום שהיה בתוקף בו הוא ${minimum}. באישור שכר המינימום לפני הייצוא החודש יעלה מעצמו לסכום הנכון.`,
      taxBracketsMissing: (year: number) =>
        `מדרגות מס ההכנסה לשנת ${year} אינן ידועות ליישום, ולכן שורת מס ההכנסה נשארת על אפס. אפשר לאשר סכום אחר לפני הייצוא.`,
      /** The medical-insurance row names who the premium was paid through, and
       * the profile has nobody in it (specs.md item 16). */
      insurerMissing:
        "החודש שולם ביטוח רפואי, ואין בפרופיל דרך מי הוא משולם. בלי זה שורת הביטוח הרפואי בדף המשכורת תיגמר באמצע המשפט.",
      recuperationRateMissing: (days: number, gender: Gender) =>
        `החודש הזה הוא חודש ההבראה, ו${workerWords(gender).roleDefinite} ${workerWords(gender).entitled} ל־${formatDays(days)} ימי הבראה — אבל ערך יום ההבראה שהיה בתוקף בחודש הזה אינו ידוע ליישום, ולכן השורה אינה מופיעה. אפשר להוסיף אותה כשורה משלך עם הסכום הנכון.`,
    },
  },
} as const;

/**
 * What the bottom figure of a month is **called**, which is not always the same
 * name.
 *
 * The Hebrew `נטו` is the ברוטו less what was withheld from it, and
 * `סך הכל תשלום לעובד/ת` is what is transferred after the advances and after a
 * line the user placed below the total. **When nothing was transferred they are
 * one figure, and it is called `נטו`** — the second name is the name of a
 * difference, so a month that has no such difference should not be made to
 * carry it. A month that does transfer keeps both names, each over its own
 * figure, because there the two really are two.
 *
 * It is a function and not two constants because three screens draw that bottom
 * figure — the month screen's preview, the payslip, and the row per month on
 * `/reports` — and three ternaries are three chances for one of them to name the
 * same month differently, which is the disagreement this replaces.
 *
 * The explanation moves with the name for the same reason: `why.net` describes
 * a transfer, and on a month with none it would explain a step that did not
 * happen.
 */
export function bottomFigure(transfers: boolean): {
  label: string;
  explanation: { text: string };
} {
  return transfers
    ? { label: he.payslip.total, explanation: { text: he.sheet.why.net } }
    : {
        label: he.month.preview.afterWithholding,
        explanation: { text: he.sheet.why.afterWithholding },
      };
}
