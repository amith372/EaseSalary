import type { ReactNode } from "react";
import { WhyButton, WhyPanel } from "@/components/WhyDisclosure";
import type { Explanation } from "@/lib/types";

/**
 * A label, a figure and the "?" that explains it — the only place the three are
 * put together, and the row both the month screen and the payslip are built of.
 *
 * **Extracted when the payslip arrived, and shared rather than copied.** The two
 * screens group the month differently — the preview by kind and the payslip by
 * the sheet's own columns (specs.md item 5) — but a row is a row, and two
 * implementations of it would drift in the details that matter: which figure
 * carries the `ידני` badge, where the explanation opens, and what the browser
 * suite can take hold of.
 */
export function SummaryRow({
  label,
  value,
  whyKey,
  explanation,
  openWhy,
  onToggleWhy,
  hint,
  strong,
  within,
  size = "compact",
}: {
  label: string;
  value: ReactNode;
  whyKey: string;
  explanation: Explanation;
  openWhy: string | null;
  onToggleWhy: (key: string) => void;
  hint?: ReactNode;
  strong?: boolean;
  within?: "surface" | "tint";
  /** `sheet` is the payslip's, whose artboard draws every row a step larger
   * than the home screen's compact summary. */
  size?: "compact" | "sheet";
}) {
  const sheet = size === "sheet";
  const open = openWhy === whyKey;
  return (
    // `data-row` is the browser suite's handle on one row (`CLAUDE.md` rule 9):
    // the preview's figures have to be *asserted* and not looked at, and a
    // selector built out of the Hebrew label beside a figure breaks on a
    // wording change that broke nothing.
    <div data-row={whyKey} className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-px">
          <span
            dir="auto"
            className={
              strong
                ? `${sheet ? "text-section" : "text-lead"} font-semibold`
                : "text-lead font-light text-ink-warm"
            }
          >
            {label}
          </span>
          {hint ? (
            <span className={`${sheet ? "text-body" : "text-meta"} font-light text-ink-quiet`}>
              {hint}
            </span>
          ) : null}
        </span>
        <span className="flex flex-none items-center gap-2.25">
          {/* **The reserve that puts the column's figures on one vertical.**
              The amount sits at this box's inline start, so its ₪ end — and
              with tabular figures its units digit — lands on the same line in
              every row instead of floating by the length of the number:
              measured on the payslip at 1440, four amounts shared their first
              digit and `400 ₪` ended 14.7px inside the rest.

              **Absolute pixels and not `ch`**, for the reason `--spacing` is
              absolute: a reserve in `ch` would grow with a raised root font
              size and take the row's words with it. Past the ordinary size the
              figures outgrow the reserve and the column gives the edge up,
              which is the right way round — the words are what the reader
              raised the size for. The two figures hold a six-digit amount at
              each row size. */}
          <span className={`flex ${sheet ? "min-w-22" : "min-w-19"}`}>{value}</span>
          <WhyButton
            controls={`why-${whyKey}`}
            open={open}
            onToggle={() => onToggleWhy(whyKey)}
            subject={label}
          />
        </span>
      </div>
      <WhyPanel
        id={`why-${whyKey}`}
        open={open}
        explanation={explanation}
        within={within}
      />
    </div>
  );
}
