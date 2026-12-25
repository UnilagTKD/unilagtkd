"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  RANKS,
  beltOf,
  rankById,
  rankLabelWithStripe,
  seniorityOf,
  type Rank,
} from "@/lib/grading";
import { useTakenOver } from "./sign-in-arrival";
import { celebrationShown } from "@/app/dashboard/grading/actions";

export type PromotionCelebration = {
  id: string;
  fromRankId: string;
  toRankId: string;
  trial: boolean;
  gradingTitle: string;
};

/** Build the ordered sequence of ranks from previous to newly awarded so a
 * jump across colours or into a senior stripe steps through visibly in order. */
function rankSequence(from: Rank, to: Rank): Rank[] {
  if (to.order <= from.order) return [to];
  return RANKS.slice(from.order, to.order + 1);
}

/** One-time pop-out modal celebrating a newly published belt promotion.
 * Displays the previous belt, advances sequentially to the awarded belt
 * (including junior/senior white stripe or Dan bars), and marks the promotion
 * seen when the member closes it, so it never replays on later visits. */
export function BeltCelebration({ promotion }: { promotion: PromotionCelebration | null }) {
  const pathname = usePathname();
  const takenOver = useTakenOver();
  // Marking it seen refreshes the layout, which then has nothing to celebrate.
  // Keep the promotion so the dialog stays until the member closes it.
  const [held, setHeld] = useState(promotion);
  if (promotion && promotion.id !== held?.id) setHeld(promotion);
  // "/dashboard" only forwards to the member's own page, so wait for that one,
  // and let the sign-in animation finish first.
  if (pathname === "/dashboard" || takenOver) return null;
  return held && <CelebrationDialog key={held.id} promotion={held} />;
}

function CelebrationDialog({ promotion }: { promotion: PromotionCelebration }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  const steps = useMemo(() => {
    const from = rankById(promotion.fromRankId);
    const to = rankById(promotion.toRankId);
    if (!to) return [];
    return from ? rankSequence(from, to) : [to];
  }, [promotion]);

  const [stepIndex, setStepIndex] = useState(0);
  const [popKey, setPopKey] = useState(0);
  const settled = stepIndex >= steps.length - 1;

  useEffect(() => {
    if (dismissedId === promotion.id || steps.length === 0) return;

    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    if (steps.length <= 1) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const timer = window.setTimeout(() => setStepIndex(steps.length - 1), 0);
      return () => window.clearTimeout(timer);
    }

    const timers: number[] = [];
    let delay = 650;
    for (let i = 1; i < steps.length; i++) {
      const idx = i;
      const timer = window.setTimeout(() => {
        setStepIndex(idx);
        setPopKey((k) => k + 1);
      }, delay);
      timers.push(timer);
      delay += i === steps.length - 1 ? 0 : 420;
    }

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [promotion, dismissedId, steps]);

  if (dismissedId === promotion.id || steps.length === 0) return null;

  const from = rankById(promotion.fromRankId);
  const to = steps[steps.length - 1];
  const current = steps[Math.min(stepIndex, steps.length - 1)];
  const currentBelt = beltOf(current);
  const isSenior = seniorityOf(current) === "senior";
  const danBars = currentBelt.id === "black" ? Math.min(Math.max(current.order - 8, 1), 9) : 0;

  function dismiss() {
    dialogRef.current?.close();
    void celebrationShown(promotion.id);
    setDismissedId(promotion.id);
  }

  function viewReportCard() {
    dismiss();
    router.push("/dashboard/grading");
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="belt-celebration-title"
      className="ui-celebration print:hidden"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) dismiss();
      }}
    >
      <div className="p-6 pb-5 sm:p-7 sm:pb-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand-red">
            {promotion.trial ? "Promoted on trial" : "Belt promotion"}
          </span>
          {promotion.trial && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              Trial pass
            </span>
          )}
        </div>

        <h2
          id="belt-celebration-title"
          className="mt-2 text-3xl font-bold tracking-tight text-brand-black"
        >
          {currentBelt.name}
        </h2>
        <p className="mt-1 text-sm text-zinc-700" aria-live="polite">
          {settled ? rankLabelWithStripe(to) : rankLabelWithStripe(current)}
        </p>
      </div>

      {/* Physical stitched belt band that advances sequentially in order */}
      <div
        key={popKey}
        data-belt={currentBelt.id}
        className={`ui-belt-showcase ${popKey > 0 ? "ui-belt-pop" : ""}`}
        aria-hidden
      >
        {isSenior && (
          <span
            className="ui-stripe-in absolute inset-y-0 right-10 w-5 border-x border-black/15 bg-white shadow-xs"
          />
        )}
        {danBars > 0 && (
          <span className="absolute inset-y-0 right-8 flex items-center gap-1.5">
            {Array.from({ length: danBars }, (_, i) => (
              <span key={i} className="ui-stripe-in h-full w-1.5 bg-[#e2b13c]" />
            ))}
          </span>
        )}
      </div>

      <div className="p-6 pt-5 sm:p-7 sm:pt-5">
        {from && (
          <p className="text-xs font-medium text-zinc-500 tabular-nums">
            {rankLabelWithStripe(from)} &rarr; {rankLabelWithStripe(to)}
          </p>
        )}
        <p className="mt-2 text-sm leading-relaxed text-zinc-700">
          {promotion.trial ? (
            <>
              Results for <span className="font-medium text-brand-black">{promotion.gradingTitle}</span>{" "}
              are published. Your marks were below the pass mark, but the panel promoted you on
              trial. Open your report card to read the examiner&apos;s remarks.
            </>
          ) : (
            <>
              Congratulations — your result for{" "}
              <span className="font-medium text-brand-black">{promotion.gradingTitle}</span> is
              published and your profile now shows your new belt.
            </>
          )}
        </p>

        {steps.length > 1 && (
          <ol className="mt-4 flex items-center gap-1.5" aria-label="Belt progression steps">
            {steps.map((step, i) => (
              <li
                key={step.id}
                data-belt={beltOf(step).id}
                className={`h-2 flex-1 rounded-full border transition-opacity duration-300 ${
                  i <= stepIndex ? "opacity-100" : "opacity-25"
                }`}
                style={{ backgroundColor: "var(--belt)", borderColor: "var(--belt-edge)" }}
                title={rankLabelWithStripe(step)}
              />
            ))}
          </ol>
        )}

        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={viewReportCard}
            className="ui-btn ui-btn-primary px-5 py-2.5 text-sm"
          >
            View report card
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="ui-btn ui-btn-quiet px-5 py-2.5 text-sm"
          >
            Continue
          </button>
        </div>
      </div>
    </dialog>
  );
}
