"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BELTS,
  bandLabel,
  beltOf,
  decideOutcome,
  decisionDiffers,
  isPromoting,
  rankById,
  rankLabelWithStripe,
  seniorityOf,
  type Decision,
  type PerformanceBand,
  type Rank,
} from "@/lib/grading";
import { expectOk } from "@/lib/expect-ok";
import { decideCandidateResult } from "../actions";
import type { PanelCandidate } from "./candidate-scoring";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

const field = "ui-field mt-1 w-full px-3 py-2 text-sm text-zinc-900";

/**
 * Two selectors for one answer. A geup belongs to one belt, so picking it sets
 * the belt; picking a belt starts on its junior geup, or the lowest one left.
 */
function AwardFields({
  candidate,
  award,
  onAward,
}: {
  candidate: PanelCandidate;
  award: string;
  onAward: (rankId: string) => void;
}) {
  const choices = candidate.awardChoices.map(rankById).filter((rank): rank is Rank => rank !== null);
  const chosen = choices.find((rank) => rank.id === award) ?? null;
  const belt = chosen && beltOf(chosen);
  const belts = BELTS.filter((item) => choices.some((rank) => beltOf(rank).id === item.id));
  const geupLabel = (rank: Rank) => {
    const seniority = seniorityOf(rank);
    return seniority ? `${rank.grade} (${seniority})` : rank.grade;
  };

  return (
    <div className="ui-open mt-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-zinc-700">
            {choices.every((rank) => rank.externallyCertified) ? "Dan" : "Geup"} they now hold
          </span>
          <Select required value={chosen?.id ?? ""} onChange={(event) => onAward(event.target.value)} className={field}>
            <option value="" disabled>Choose the geup...</option>
            {choices.map((rank) => (
              <option key={rank.id} value={rank.id}>{geupLabel(rank)}</option>
            ))}
          </Select>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-zinc-700">Belt</span>
          <Select
            required
            value={belt?.id ?? ""}
            onChange={(event) => {
              const lowest = choices.find((rank) => beltOf(rank).id === event.target.value);
              if (lowest && event.target.value !== belt?.id) onAward(lowest.id);
            }}
            className={field}
          >
            <option value="" disabled>Choose the belt...</option>
            {belts.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </Select>
        </label>
      </div>
      <p className="mt-2 flex items-start gap-2 text-xs text-zinc-600" aria-live="polite">
        {chosen && belt ? (
          <>
            <span
              key={chosen.id}
              data-belt={belt.id}
              aria-hidden
              className="ui-swap-in relative mt-0.5 h-3 w-12 flex-none overflow-hidden rounded-sm border border-(--belt-edge) bg-(--belt)"
            >
              {seniorityOf(chosen) === "senior" && <span className="absolute inset-y-0 right-2 w-1.5 bg-white" />}
            </span>
            <span>
              {candidate.fromLabel} to{" "}
              <strong className="font-semibold text-brand-black">{rankLabelWithStripe(chosen)}</strong>.{" "}
              {chosen.externallyCertified
                ? "Their belt changes once the Dan certificate is recorded."
                : "Their belt changes when the results are published."}
            </span>
          </>
        ) : (
          "Pick either one and the other fills in."
        )}
      </p>
    </div>
  );
}

/** The final say on pass or fail, and which geup and belt come with a pass. */
export function DecisionFields({
  band,
  decision,
  onDecision,
  award,
  onAward,
  candidate,
}: {
  band: PerformanceBand;
  decision: Decision | null;
  onDecision: (decision: Decision | null) => void;
  award: string;
  onAward: (rankId: string) => void;
  candidate: PanelCandidate;
}) {
  const failed = band === "fail";
  const passing = isPromoting(decideOutcome(band, decision));
  return (
    <>
      <label className="mt-3 block">
        <span className="text-xs font-medium text-zinc-700">Final decision</span>
        <Select
          value={decision ?? ""}
          onChange={(event) => onDecision((event.target.value || null) as Decision | null)}
          className={field}
        >
          <option value="">
            Go by the marks ({failed ? "fail" : `pass, ${bandLabel(band).toLowerCase()}`})
          </option>
          <option value="pass">{failed ? "Pass on trial" : "Pass"}</option>
          <option value="fail">Fail</option>
        </Select>
        {decisionDiffers(band, decision) && (
          <span className="mt-1 block text-xs text-amber-800">
            This goes against the marks. Say why in the remarks, which the member will see.
          </span>
        )}
      </label>
      {passing && <AwardFields candidate={candidate} award={award} onAward={onAward} />}
    </>
  );
}

/** Lets the approver change one result while the marks stay locked. */
export function ApproverDecision({ candidate, band }: { candidate: PanelCandidate; band: PerformanceBand }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState(candidate.decision);
  const [award, setAward] = useState(candidate.awardedRankId ?? candidate.onlyAward ?? "");
  const [notes, setNotes] = useState(candidate.notes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="ui-btn ui-btn-quiet mt-3 px-3 py-1.5 text-xs">
        Change result or geup
      </button>
    );
  }

  return (
    <form
      className="ui-open mt-3 rounded-lg border border-(--ui-line) p-3"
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
        candidate={candidate}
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
        <Button type="submit" busy={busy} className="ui-btn-primary px-3 py-1.5 text-xs">
          {busy ? "Saving..." : "Save decision"}
        </Button>
        <button type="button" onClick={() => setOpen(false)} className="ui-btn ui-btn-quiet px-3 py-1.5 text-xs">
          Cancel
        </button>
      </div>
    </form>
  );
}
