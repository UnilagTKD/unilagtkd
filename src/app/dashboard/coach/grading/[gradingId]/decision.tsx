"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { bandLabel, decideOutcome, decisionDiffers, isPromoting, type Decision, type PerformanceBand } from "@/lib/grading";
import { expectOk } from "@/lib/expect-ok";
import { decideCandidateResult } from "../actions";
import type { PanelCandidate } from "./candidate-scoring";

const field = "ui-field mt-1 w-full px-3 py-2 text-sm text-zinc-900";

/** The final say on pass or fail, and which grade to award with a pass. */
export function DecisionFields({
  band,
  decision,
  onDecision,
  award,
  onAward,
  awardable,
}: {
  band: PerformanceBand;
  decision: Decision | null;
  onDecision: (decision: Decision | null) => void;
  award: string;
  onAward: (rankId: string) => void;
  /** Empty when the candidate is not being promoted. */
  awardable: PanelCandidate["awardable"];
}) {
  const failed = band === "fail";
  return (
    <>
      <label className="mt-3 block">
        <span className="text-xs font-medium text-zinc-700">Final decision</span>
        <select
          value={decision ?? ""}
          onChange={(event) => onDecision((event.target.value || null) as Decision | null)}
          className={field}
        >
          <option value="">
            Go by the marks ({failed ? "fail" : `pass, ${bandLabel(band).toLowerCase()}`})
          </option>
          <option value="pass">{failed ? "Pass on trial" : "Pass"}</option>
          <option value="fail">Fail</option>
        </select>
        {decisionDiffers(band, decision) && (
          <span className="mt-1 block text-xs text-amber-800">
            This goes against the marks. Say why in the remarks, which the member will see.
          </span>
        )}
      </label>
      {awardable.length > 1 && (
        <label className="mt-3 block">
          <span className="text-xs font-medium text-zinc-700">Grade to award</span>
          <select value={award} onChange={(event) => onAward(event.target.value)} className={field}>
            <option value="">Choose junior or senior...</option>
            {awardable.map((rank) => (
              <option key={rank.id} value={rank.id}>
                {rank.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

/** Lets the approver change one result while the marks stay locked. */
export function ApproverDecision({ candidate, band }: { candidate: PanelCandidate; band: PerformanceBand }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState(candidate.decision);
  const [award, setAward] = useState(candidate.awardedRankId ?? "");
  const [notes, setNotes] = useState(candidate.notes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="ui-btn ui-btn-quiet mt-3 px-3 py-1.5 text-xs">
        Change pass or fail
      </button>
    );
  }

  return (
    <form
      className="mt-3 rounded-lg border border-(--ui-line) p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
          expectOk(
            await decideCandidateResult({
              candidateId: candidate.id,
              decision,
              awardedRankId: award || null,
              examinerNotes: notes,
            })
          );
          setOpen(false);
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "The decision could not be saved.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <DecisionFields
        band={band}
        decision={decision}
        onDecision={setDecision}
        award={award}
        onAward={setAward}
        awardable={isPromoting(decideOutcome(band, decision)) ? candidate.awardable : []}
      />
      <label className="mt-3 block">
        <span className="text-xs font-medium text-zinc-700">Remarks (printed on the report card)</span>
        <textarea
          rows={3}
          maxLength={5000}
          required={decisionDiffers(band, decision)}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={field}
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-sm text-brand-red">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="ui-btn ui-btn-primary px-3 py-1.5 text-xs">
          {busy ? "Saving..." : "Save decision"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="ui-btn ui-btn-quiet px-3 py-1.5 text-xs">
          Cancel
        </button>
      </div>
    </form>
  );
}
