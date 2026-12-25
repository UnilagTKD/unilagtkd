"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/fields";
import { expectOk } from "@/lib/expect-ok";
import { registerGradingCandidate } from "../actions";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

type Option = {
  targetBeltId: string;
  targetLabel: string;
  isDouble: boolean;
  eligible: boolean;
  blockers: string[];
};

type Member = {
  id: string;
  name: string;
  currentRank: string;
  rankInferred: boolean;
  options: Option[];
};

export function AddCandidateForm({
  gradingId,
  members,
}: {
  gradingId: string;
  members: Member[];
}) {
  const router = useRouter();
  const [memberId, setMemberId] = useState("");
  const [targetBeltId, setTargetBeltId] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const member = members.find((m) => m.id === memberId);
  const option = member?.options.find((o) => o.targetBeltId === targetBeltId);

  function pickMember(id: string) {
    setMemberId(id);
    setError(null);
    setOverrideReason("");
    // Default to the single step, which is the first option offered.
    const next = members.find((m) => m.id === id);
    setTargetBeltId(next?.options[0]?.targetBeltId ?? "");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!memberId || !targetBeltId) return;
    setSubmitting(true);
    setError(null);
    try {
      expectOk(
        await registerGradingCandidate({
          gradingId,
          userId: memberId,
          targetBeltId,
          overrideReason: overrideReason.trim() || undefined,
        })
      );
      setMemberId("");
      setTargetBeltId("");
      setOverrideReason("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enter this candidate");
    } finally {
      setSubmitting(false);
    }
  }

  if (members.length === 0) {
    return (
      <p className="mt-3 text-sm text-zinc-500">
        Everyone on the roster is either already entered or at the top of the ladder.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Member">
          <Select
            value={memberId}
            onChange={(e) => pickMember(e.target.value)}
            className={inputClass}
          >
            <option value="">Select a member...</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.currentRank})
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Grading to">
          <Select
            value={targetBeltId}
            onChange={(e) => {
              setTargetBeltId(e.target.value);
              setError(null);
            }}
            disabled={!member}
            className={inputClass}
          >
            {member ? (
              member.options.map((o) => (
                <option key={o.targetBeltId} value={o.targetBeltId}>
                  {o.targetLabel}
                  {o.isDouble ? " · double" : ""}
                  {o.eligible ? "" : " · requirements not met"}
                </option>
              ))
            ) : (
              <option value="">Select a member first</option>
            )}
          </Select>
        </Field>
      </div>

      {member?.rankInferred && (
        <p className="rounded-lg bg-yellow-50 p-3 text-xs text-yellow-800">
          {member.name} has no exact grade on file. {member.currentRank} was assumed from their
          profile - confirm it before examining, since it sets what they are graded to.
        </p>
      )}

      {option && !option.eligible && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-xs text-yellow-900">
          <div className="font-semibold">{member?.name} does not meet every requirement:</div>
          <ul className="mt-1 list-inside list-disc">
            {option.blockers.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </div>
      )}

      {option?.isDouble && (
        <p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800">
          A double grading to {option.targetLabel}: it skips a belt outright, so the candidate
          performs the forms across both belts. The panel chooses junior or senior within the new
          belt when marking.
        </p>
      )}

      {option && !option.eligible && (
        <Field label="Reason for entering them anyway (required)">
          <textarea
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            rows={2}
            required
            minLength={5}
            placeholder="This is kept on the grading record."
            className={inputClass}
          />
        </Field>
      )}

      {error && <p className="text-sm text-brand-red">{error}</p>}

      <Button busy={submitting}
        type="submit"
        disabled={submitting || !memberId || !targetBeltId}
        className="ui-btn-primary px-4 py-2 text-sm"
      >
        {submitting ? "Entering..." : "Enter Candidate"}
      </Button>
    </form>
  );
}
