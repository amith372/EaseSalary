import type { ReactNode } from "react";

import type { PartOfDay } from "@/lib/partOfDay";

/**
 * Icons are inline SVG and never text.
 *
 * The canvas draws its chevrons as the characters `›` and `‹` and the Excel
 * button's badge as the letter `X`. Both are text nodes: Chrome tries to
 * translate them, and a chevron character reads backwards once the page is
 * right-to-left. Drawn instead, they are `aria-hidden` decoration beside a
 * label that carries the meaning.
 */

/**
 * `towards` is a direction in *time*, not on screen. Previous points at the
 * inline start, next at the inline end, so the arrow follows the document's
 * direction instead of being mirrored by hand at every call site.
 */
export function Chevron({
  towards,
  className,
}: {
  towards: "previous" | "next";
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-icon
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={[
        "size-[15px]",
        towards === "previous" ? "rtl:rotate-180" : "rotate-180 rtl:rotate-0",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <path d="M15 5 8 12l7 7" />
    </svg>
  );
}

/**
 * The way out of the account: a doorway with an arrow leaving it, taken from the
 * glyph the `הגדרות` artboard already draws beside `להתנתק` rather than drawn
 * again.
 *
 * **It is not mirrored.** The artboard drew it inside a `dir="rtl"` page, where
 * the arrow leaving leftwards is the arrow leaving *forwards*; `Chevron`'s
 * `towards` exists for a direction in time, which a doorway has none of.
 */
export function SignOutIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-icon
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={["size-[17px] flex-none", className ?? ""].filter(Boolean).join(" ")}
    >
      <path d="M11 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3" />
      <path d="M7 5 3 9l4 4M3 9h8" />
    </svg>
  );
}

/** The badge on a "לייצא לאקסל" action: a white tile on the filled button, a
 * sage one on a bare link, where white would vanish into the card. It holds a
 * spreadsheet's ruled cells, not the canvas's crossed mark, which on the most
 * consequential button in the app read as "close". */
export function SheetBadge({
  className,
  tile = "fill-surface",
}: {
  className?: string;
  tile?: "fill-surface" | "fill-sage-soft";
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-icon
      viewBox="0 0 16 16"
      fill="none"
      className={["size-4.25", className ?? ""].filter(Boolean).join(" ")}
    >
      <rect x="1" y="1.5" width="14" height="13" rx="3" className={tile} />
      <path
        d="M4.2 6.4h7.6M4.2 9.6h7.6M7 4.4v7.2"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * The two-tone icons of דף הבית v4: a filled shape in one colour and its detail
 * in a second. Each day kind has one, so a marked day is told apart by its
 * shape as well as its fill — colour alone says nothing to a reader who cannot
 * see it.
 */
const TWO_TONE = {
  sun: {
    shape: "M8 4.2a3.8 3.8 0 100 7.6 3.8 3.8 0 000-7.6z",
    shapeClass: "fill-icon-sun",
    detail:
      "M7.2 0.4h1.6v2.4H7.2zM7.2 13.2h1.6v2.4H7.2zM13.2 7.2h2.4v1.6h-2.4zM0.4 7.2h2.4v1.6H0.4zM11.9 2.9l1.2 1.2-1.7 1.7-1.2-1.2zM4.1 10.7l1.2 1.2-1.7 1.7-1.2-1.2zM13.1 11.9l-1.2 1.2-1.7-1.7 1.2-1.2zM2.9 4.1l1.2-1.2 1.7 1.7-1.2 1.2z",
    detailClass: "fill-icon-sun-2",
  },
  cross: {
    shape:
      "M3.6 2.4h8.8a1.2 1.2 0 011.2 1.2v8.8a1.2 1.2 0 01-1.2 1.2H3.6a1.2 1.2 0 01-1.2-1.2V3.6a1.2 1.2 0 011.2-1.2z",
    shapeClass: "fill-icon-cross",
    detail: "M6.9 4.6h2.2v2.3h2.3v2.2H9.1v2.3H6.9V9.1H4.6V6.9h2.3z",
    detailClass: "fill-surface",
  },
  star: {
    shape: "M8 1.6l2 4 4.4.6-3.2 3.1.8 4.4L8 11.6l-4 2.1.8-4.4L1.6 6.2 6 5.6z",
    shapeClass: "fill-icon-star",
    detail: "M8 4.2l1 2 2.2.3-1.6 1.6.4 2.2L8 9.2z",
    detailClass: "fill-icon-star-2",
  },
  home: {
    shape: "M8 1.8l6.4 5.2v6.6a1 1 0 01-1 1H2.6a1 1 0 01-1-1V7z",
    shapeClass: "fill-icon-home",
    detail: "M6.4 9.3h3.2v5.3H6.4z",
    detailClass: "fill-surface",
  },
  // The four below belong to the top bar's tabs, which is why `home` above is
  // not enough: a tab is named by its screen, and the shape beside the name is
  // what is recognised before the name is read. Each is aria-hidden — the
  // label is the tab.
  people: {
    shape:
      "M5.9 1.9a2.6 2.6 0 110 5.2 2.6 2.6 0 010-5.2zM1.3 14.4c0-2.6 2.1-4.5 4.6-4.5s4.6 1.9 4.6 4.5z",
    shapeClass: "fill-icon-person",
    detail:
      "M11.4 3.4a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4zM10.6 9.6c2.3-.4 4.1 1.5 4.1 3.7v1.1h-2.6v-1.1c0-1.4-.5-2.7-1.5-3.7z",
    detailClass: "fill-icon-person-2",
  },
  coin: {
    shape:
      "M1.8 3.9h12.4a1.1 1.1 0 011.1 1.1v6a1.1 1.1 0 01-1.1 1.1H1.8A1.1 1.1 0 01.7 11V5a1.1 1.1 0 011.1-1.1z",
    shapeClass: "fill-icon-coin",
    detail:
      "M8 5.7a2.3 2.3 0 110 4.6 2.3 2.3 0 010-4.6zM2.3 5.4h1.5v1.4H2.3zM12.2 9.2h1.5v1.4h-1.5z",
    detailClass: "fill-icon-coin-2",
  },
  // Generated rather than drawn by hand: eight teeth on a circle is arithmetic,
  // and an eyeballed one is visibly uneven at any size.
  gear: {
    shape:
      "M7.05 2.58L6.74 0.81L9.26 0.81L8.95 2.58A5.5 5.5 0 0 1 11.16 3.50L12.20 2.03L13.97 3.80L12.50 4.84A5.5 5.5 0 0 1 13.42 7.05L15.19 6.74L15.19 9.26L13.42 8.95A5.5 5.5 0 0 1 12.50 11.16L13.97 12.20L12.20 13.97L11.16 12.50A5.5 5.5 0 0 1 8.95 13.42L9.26 15.19L6.74 15.19L7.05 13.42A5.5 5.5 0 0 1 4.84 12.50L3.80 13.97L2.03 12.20L3.50 11.16A5.5 5.5 0 0 1 2.58 8.95L0.81 9.26L0.81 6.74L2.58 7.05A5.5 5.5 0 0 1 3.50 4.84L2.03 3.80L3.80 2.03L4.84 3.50A5.5 5.5 0 0 1 7.05 2.58Z",
    shapeClass: "fill-icon-gear",
    detail: "M8 5.2a2.8 2.8 0 110 5.6 2.8 2.8 0 010-5.6z",
    detailClass: "fill-icon-gear-2",
  },
  doc: {
    shape: "M3.4 1.2h6.2l3.8 3.8v9.2a.9.9 0 01-.9.9H3.4a.9.9 0 01-.9-.9V2.1a.9.9 0 01.9-.9z",
    shapeClass: "fill-icon-doc",
    detail:
      "M9.6 1.4v3.4h3.4zM4.5 10.4h1.5v2.7H4.5zM7.3 8.2h1.5v4.9H7.3zM10.1 9.4h1.5v3.7h-1.5z",
    detailClass: "fill-icon-doc-2",
  },
} as const;

export type TwoToneName = keyof typeof TWO_TONE;

export function TwoToneIcon({
  name,
  className,
}: {
  name: TwoToneName;
  className?: string;
}) {
  const icon = TWO_TONE[name];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      className={["flex-none", className ?? "size-3.25"].join(" ")}
    >
      <path d={icon.shape} className={icon.shapeClass} />
      <path d={icon.detail} className={icon.detailClass} />
    </svg>
  );
}

/**
 * The hour's scene in the top bar's badge: hills at dawn, the sun overhead, the
 * sun resting on a horizon, a crescent and two stars. It says in a picture what
 * the greeting beside it says in words, so it is `aria-hidden` and none of its
 * colours is held to the 3:1 the nav icons carry — nothing here is the only way
 * to learn anything, and the badge presses nowhere.
 *
 * It is drawn *to* the badge and not inset in it: morning's hills and evening's
 * horizon run to the edge of the box, and the badge's own round side is what
 * cuts them off. So the box is the circle, and the scenes are placed in it
 * exactly where the drawings place them.
 *
 * The rays and rules are strokes rather than filled wedges, and their weight,
 * cap and `fill="none"` sit on the root rather than on each path — one weight
 * for the family, as `RailIcon` keeps one for its six. A `fill-*` class still
 * beats the inherited `none`, so the filled shapes need say nothing.
 */
const PART_OF_DAY: Record<PartOfDay, ReactNode> = {
  morning: (
    <>
      <path
        d="M11.4 7.6L13 7.6M10.4 5.2L11.54 4.06M8 4.2L8 2.6M5.6 5.2L4.46 4.06M4.6 7.6L3 7.6"
        className="stroke-icon-sun-2"
      />
      <circle cx="8" cy="7.6" r="2.8" className="fill-icon-sun-2" />
      {/* The far hill first and the near one over it, so the sun rises from
          behind the ridge rather than sitting on top of both. */}
      <ellipse cx="11" cy="14" rx="5.41" ry="4.5" className="fill-icon-hill" />
      <ellipse cx="4.3" cy="14.2" rx="6.3" ry="5.3" className="fill-icon-hill-deep" />
    </>
  ),
  noon: (
    <>
      <path
        d="M11.5 8L13.3 8M10.47 5.53L11.75 4.25M8 4.5L8 2.7M5.53 5.53L4.25 4.25M4.5 8L2.7 8M5.53 10.47L4.25 11.75M8 11.5L8 13.3M10.47 10.47L11.75 11.75"
        className="stroke-icon-sun-2"
      />
      <circle cx="8" cy="8" r="2.85" className="fill-icon-sun-2" />
    </>
  ),
  evening: (
    <>
      {/* Five rays over a half turn rather than eight over a whole one: below
          the horizon there is nothing for a ray to come out of. */}
      <path
        d="M11.94 7.24L13.42 6.62M10.34 5.28L11.23 3.95M7.92 4.55L7.92 2.95M5.5 5.28L4.61 3.95M3.9 7.24L2.42 6.62"
        className="stroke-icon-sun-2"
      />
      <path d="M4.47 8.9A3.45 3.45 0 0 1 11.37 8.9Z" className="fill-icon-sun-2" />
      {/* The rule the sun rests on, then the same rule twice more and fainter,
          which is the drawing's way of putting water under it. Opacity rather
          than two more tokens: a paler horizon is the horizon further off. */}
      <path d="M1.35 8.9H13.75" className="stroke-icon-horizon" />
      <path d="M2.69 10.29H12.41" className="stroke-icon-horizon" strokeOpacity={0.6} />
      <path d="M4.93 11.82H10.01" className="stroke-icon-horizon" strokeOpacity={0.35} />
    </>
  ),
  night: (
    <>
      {/* One circle with a second taken out of it, which is what makes the
          inner curve a true arc: a crescent drawn as one freehand path has a
          belly that reads as a banana at this size. */}
      <path
        d="M8 3.35A4.8 4.8 0 1 0 12.02 10.28A4 4 0 1 1 8 3.35Z"
        className="fill-icon-moon"
      />
      <path
        d="M9.78 4.46Q10.1 5.14 10.78 5.46Q10.1 5.78 9.78 6.46Q9.46 5.78 8.78 5.46Q9.46 5.14 9.78 4.46Z"
        className="fill-icon-sun-2"
      />
      <path
        d="M11.35 7.35Q11.72 8.14 12.51 8.51Q11.72 8.88 11.35 9.67Q10.98 8.88 10.19 8.51Q10.98 8.14 11.35 7.35Z"
        className="fill-icon-moon-deep"
      />
    </>
  ),
};

/**
 * The scene for one part of day. `Record<PartOfDay, …>` above is what makes a
 * part added to `partOfDay` a typecheck failure rather than an empty badge.
 *
 * **It takes no `className`**, unlike the icons above it. The scenes are drawn
 * past the edges of the box on purpose, so the only size that is ever right is
 * the badge's own; a caller free to shrink it would get a square scene with its
 * hills cut off straight, and nothing would fail.
 */
export function PartOfDayIcon({ part }: { part: PartOfDay }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-icon
      viewBox="0 0 16 16"
      fill="none"
      strokeLinecap="round"
      className="size-full"
    >
      {PART_OF_DAY[part]}
    </svg>
  );
}

/** The outlined icons of the home screen's tiles: a person for the workers, a
 * calendar for the balances, a sheet for the export, a ruled page for the
 * payslip — lined rather than folded, so the two ways further in do not wear
 * one icon — the pencil on "עריכת היום", and the plus on "הוספת עובד/ת". One
 * stroke weight for all six. */
export function RailIcon({
  name,
  className,
}: {
  name: "person" | "calendar" | "sheet" | "payslip" | "pencil" | "plus";
  className?: string;
}) {
  const common = {
    "aria-hidden": true,
    focusable: false,
    "data-icon": true,
    viewBox: name === "pencil" ? "0 0 16 16" : "0 0 18 18",
    fill: "none",
    stroke: "currentColor",
    className: ["flex-none", className ?? "size-4.25"].join(" "),
  } as const;
  switch (name) {
    case "person":
      return (
        <svg {...common}>
          <circle cx="9" cy="6" r="3.1" />
          <path d="M3.4 15.2c.6-2.8 2.9-4.3 5.6-4.3s5 1.5 5.6 4.3" strokeLinecap="round" />
        </svg>
      );
    case "calendar":
      return (
        <svg {...common}>
          <rect x="2.3" y="3.4" width="13.4" height="12" rx="2.8" />
          <path d="M2.3 7.2h13.4M6 2.2v2.6M12 2.2v2.6" strokeLinecap="round" />
        </svg>
      );
    case "sheet":
      return (
        <svg {...common}>
          <path d="M4.2 2.4h6l3.9 3.9v9.3H4.2z" strokeLinejoin="round" />
          <path d="M10 2.6v3.9h3.9" strokeLinejoin="round" />
        </svg>
      );
    case "payslip":
      return (
        <svg {...common}>
          <rect x="3.6" y="2.4" width="10.8" height="13.2" rx="1.8" />
          <path d="M6.2 6h5.6M6.2 9h5.6M6.2 12h3.2" strokeLinecap="round" />
        </svg>
      );
    case "pencil":
      return (
        <svg {...common}>
          <path d="M10.6 2.6l2.8 2.8-7.6 7.6-3.4.6.6-3.4z" strokeLinejoin="round" />
        </svg>
      );
    case "plus":
      return (
        <svg {...common}>
          <path d="M9 3.5v11M3.5 9h11" strokeLinecap="round" />
        </svg>
      );
  }
}

/**
 * The wordmark's mark: two people whose bodies meet as one heart — the family
 * and the one who looks after them — in the band's amber and the wordmark's
 * clay. Decorative, since the name beside it says what it is.
 */
export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={`flex-none ${className}`}>
      <circle cx="10.5" cy="5.5" r="3.4" className="fill-icon-sun" />
      <circle cx="21.5" cy="5.5" r="3.4" className="fill-clay" />
      <path
        d="M15.1 29.5C9 25 3 20.4 3 14.6 3 11.5 5.5 9.4 8.6 9.4c2.8 0 5 1.5 6.5 3.9Z"
        className="fill-icon-sun"
      />
      <path
        d="M16.9 29.5C23 25 29 20.4 29 14.6c0-3.1-2.5-5.2-5.6-5.2-2.8 0-5 1.5-6.5 3.9Z"
        className="fill-clay"
      />
    </svg>
  );
}
/** The artboard's own help mark: a ring, a centre, and four ticks pointing out
 * of it. Decorative — the label beside it is what names the control. It is
 * radially symmetric, so unlike a chevron it needs no mirroring under RTL. */
export function HelpGlyph() {
  return (
    <svg
      data-icon
      width="17"
      height="17"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="flex-none"
    >
      <circle cx="9" cy="9" r="7.2" stroke="currentColor" />
      <circle cx="9" cy="9" r="2.8" stroke="currentColor" />
      <path
        d="M4.1 4.1L7 7M11 11l2.9 2.9M13.9 4.1L11 7M7 11l-2.9 2.9"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The cross on the way out, and the one that clears a chosen month. Decorative,
 * beside the word that names it, and symmetric, so it needs no mirroring under
 * RTL. The caller sizes it: it closes a panel at 15px and clears a chip at 9. */
export function CloseGlyph({ className = "size-[15px]" }: { className?: string }) {
  return (
    <svg
      data-icon
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={`flex-none ${className}`}
    >
      <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

/** The magnifier in the help field. Decorative: the field carries its own label. */
export function SearchGlyph() {
  return (
    <svg
      data-icon
      width="20"
      height="20"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className="flex-none text-ink-faint"
    >
      <circle cx="8" cy="8" r="5.6" stroke="currentColor" />
      <path d="M12.2 12.2L16 16" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The tick, for a day that is chosen and for an alert that is handled.
 *
 * **One mark and not two.** The two were drawn separately in two boxes, 12×9
 * and 10×8, which is a second copy of the same checkmark and the accretion the
 * icon row exists to stop. The caller sizes it, because the day it ticks is
 * 12px and the disc it sits in is 10.
 */
export function Tick({ className = "size-3" }: { className?: string }) {
  return (
    <svg
      data-icon
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 12 9"
      fill="none"
      className={`flex-none ${className}`}
    >
      <path
        d="M1 4.6 4.3 7.9 11 1.2"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
