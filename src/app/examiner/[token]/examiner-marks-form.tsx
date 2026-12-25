"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { expectOk } from "@/lib/expect-ok";
import { MAX_CRITERION_SCORE, type CriterionScores, type GradingCriterionId } from "@/lib/grading";
import { saveExternalExaminerMarks } from "@/app/dashboard/coach/grading/actions";
import { HoldButton } from "@/components/portal/button";

type Criterion = {
  id: GradingCriterionId;
  label: string;
  ko: string;
  description: string;
};

export function ExaminerMarksForm({
  token,
  candidateId,
  candidateName,
  fromLabel,
  toLabel,
  requiredPoomsae,
  criteria,
  initialScores,
  initialNotes,
  submittedAt,
  locked,
  closed,
  disabled,
}: {
  token: string;
  candidateId: string;
  candidateName: string;
  fromLabel: string;
  toLabel: string;
  requiredPoomsae: string[];
  criteria: readonly Criterion[];
  initialScores: CriterionScores;
  initialNotes: string | null;
  submittedAt: string | null;
  locked: boolean;
  closed: boolean;
  disabled: boolean;
}) {
  const router = useRouter();
  const [scores, setScores] = useState<CriterionScores>(initialScores);
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const final = locked || closed;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      expectOk(await saveExternalExaminerMarks({ token, candidateId, scores, notes }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit marks.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setConfirming(true);
      }}
      className="ui-card p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-red">Taekwondo examination report card · Technical</p>
        <h2 className="mt-1 font-semibold text-brand-black">{candidateName}</h2>
        <p className="mt-1 text-xs text-zinc-500">
          {fromLabel} &rarr; {toLabel}
        </p>
        {requiredPoomsae.length > 0 && (
          <p className="mt-1 text-xs text-zinc-600">
            Forms for reference: {requiredPoomsae.join(", ")}
          </p>
        )}
      </div>

      {disabled ? (
        <p className="mt-4 rounded-lg bg-zinc-100 p-3 text-sm text-zinc-600">
          This candidate is absent or withdrawn and cannot receive examiner marks.
        </p>
      ) : (
        <>
          <div className="mt-4 space-y-3">
            {criteria.map((criterion) => (
              <label
                key={criterion.id}
                className="grid gap-2 rounded-lg border border-black/5 p-3 sm:grid-cols-[1fr_auto]"
              >
                <span>
                  <span className="block text-sm font-medium text-brand-black">
                    {criterion.label} <span className="text-xs text-zinc-500">({criterion.ko})</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-zinc-500">
                    {criterion.description}
                  </span>
                </span>
                <span className="flex items-center gap-2 text-xs text-zinc-500">
                  Mark /{MAX_CRITERION_SCORE}
                  <input
                    type="number"
                    min={0}
                    max={MAX_CRITERION_SCORE}
                    step={1}
                    required
                    disabled={final}
                    value={scores[criterion.id] ?? ""}
                    onChange={(event) => {
                      const raw = event.target.value;
                      setScores((current) => ({
                        ...current,
                        [criterion.id]: raw === "" ? null : Number(raw),
                      }));
                    }}
                    className="ui-field w-20 px-2 py-1 text-sm text-zinc-900"
                  />
                </span>
              </label>
            ))}
          </div>

          <label className="mt-4 block text-sm font-medium text-zinc-700">
            Examiner notes (optional)
            <textarea
              rows={3}
              maxLength={5000}
              value={notes}
              disabled={final}
              onChange={(event) => setNotes(event.target.value)}
              className="ui-field mt-1 w-full px-3 py-2 text-sm font-normal text-zinc-900"
            />
          </label>
          {final ? (
            <p className="mt-3 text-sm text-green-700">
              {submittedAt
                ? `Submitted ${new Date(submittedAt).toLocaleString()}. Ask the coach if something needs correcting.`
                : "Marking has closed for this grading."}
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {confirming || busy ? (
                <HoldButton busy={busy} busyLabel="Submitting..." onConfirm={send} className="ui-btn-primary px-4 py-2 text-sm">
                  Hold to submit as final
                </HoldButton>
              ) : (
                <button type="submit" className="ui-btn ui-btn-primary px-4 py-2 text-sm">Submit marks</button>
              )}
              {confirming && !busy && (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="ui-btn ui-btn-quiet px-4 py-2 text-sm"
                  >
                    Keep editing
                  </button>
                  <span className="text-xs text-zinc-600">You cannot change these marks afterwards.</span>
                </>
              )}
            </div>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-brand-red">{error}</p>}
        </>
      )}
    </form>
  );
}
