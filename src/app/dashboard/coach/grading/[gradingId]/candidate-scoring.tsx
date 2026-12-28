"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  bandLabel,
  decideOutcome,
  computeResult,
  BEHAVIOURAL_CRITERIA,
  GRADING_CRITERIA,
  MAX_CRITERION_SCORE,
  OPTIONAL_CRITERIA,
  OUTCOME_LABELS,
  OUTCOME_STYLES,
  PASS_PERCENTAGE,
  type BehaviouralScores,
  type Decision,
  type CriterionScores,
  type GradingCriterionId,
} from "@/lib/grading";
import { formatMark } from "@/lib/report-card";
import { expectOk } from "@/lib/expect-ok";
import { ApproverDecision, DecisionFields } from "./decision";
import { ReasonButton } from "@/components/dashboard/reason-button";
import {
  allowUnpaidFee,
  recordDanCertificate,
  removeGradingCandidate,
  reopenExaminerMarks,
  saveBehaviourMarks,
  saveCandidateScores,
  setCandidateAttendance,
} from "../actions";
import { Button } from "@/components/portal/button";

export type PanelCandidate = {
  id: string;
  name: string;
  fromLabel: string;
  toLabel: string;
  poomsae: string[];
  /** Ranks a pass may award, lowest first. */
  awardChoices: string[];
  /** Filled in to start with when the entry can only lead to one rank. */
  onlyAward: string | null;
  externallyCertified: boolean;
  valid: boolean;
  isDouble: boolean;
  outcome: string;
  awardedRankId: string | null;
  awardedLabel: string | null;
  notes: string;
  decision: Decision | null;
  overrideReason: string | null;
  feeOwing: boolean;
  feeNote: string | null;
  certificateNo: string | null;
  attendance: { label: string; suggested: number | null };
  notExamined: string[];
  scores: CriterionScores;
  behaviouralScores: BehaviouralScores;
  /** The coach whose behavioural marks must be in, when one is appointed. */
  headCoach: { id: string; name: string } | null;
  viewerId: string;
  viewerIsCoach: boolean;
  /** Every coach's saved behavioural marks. */
  behaviourMarks: { coachId: string; coachName: string; isHead: boolean; scores: BehaviouralScores }[];
  examinerMarks: {
    id: string;
    examinerName: string;
    submittedAt: string;
    notes: string | null;
    locked: boolean;
    scores: CriterionScores;
  }[];
  hasMarks: boolean;
  isSelf: boolean;
};

const markInput = "ui-field w-16 px-2 py-1 text-sm text-zinc-900";

export function CandidateScoring({
  candidate,
  readOnly,
  published,
  approving,
}: {
  candidate: PanelCandidate;
  readOnly: boolean;
  published: boolean;
  /** Results are waiting for this viewer, who may still change pass or fail. */
  approving: boolean;
}) {
  const router = useRouter();
  const [scores, setScores] = useState(candidate.scores);
  const [behaviour, setBehaviour] = useState(candidate.behaviouralScores);
  const [notExamined, setNotExamined] = useState(candidate.notExamined);
  const [notes, setNotes] = useState(candidate.notes);
  const [award, setAward] = useState(candidate.awardedRankId ?? candidate.onlyAward ?? "");
  const [decision, setDecision] = useState(candidate.decision);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const sitting = candidate.outcome !== "absent" && candidate.outcome !== "withdrawn";
  const locked = readOnly || candidate.isSelf;
  // Only coaches mark behaviour. With a head coach, each coach's marks are their own
  // and the result averages them; the head coach's must be in.
  const headMode = candidate.headCoach !== null;
  const behaviourLocked = locked || !candidate.viewerIsCoach;
  const shownBehaviour = behaviour;
  const liveMarks = headMode
    ? [
        ...candidate.behaviourMarks.filter((mark) => mark.coachId !== candidate.viewerId),
        ...(candidate.viewerIsCoach
          ? [{ coachId: candidate.viewerId, isHead: candidate.viewerId === candidate.headCoach?.id, scores: behaviour }]
          : []),
      ]
    : [];
  const result = computeResult({
    scores,
    behaviouralScores: headMode ? (liveMarks.find((mark) => mark.isHead)?.scores ?? {}) : behaviour,
    coachBehaviour: liveMarks.filter((mark) => !mark.isHead).map((mark) => mark.scores),
    notExamined,
    examinerScores: candidate.examinerMarks.map((mark) => mark.scores),
  });
  const outcome = result.band && decideOutcome(result.band, decision);
  const meetsPassMark = result.band !== null && result.band !== "fail";

  function edited() {
    setSaved(false);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      expectOk(
        await saveCandidateScores({
          candidateId: candidate.id,
          scores,
          behaviouralScores: behaviour,
          notExamined,
          decision,
          examinerNotes: notes,
          awardedRankId: award || null,
        })
      );
      if (headMode && candidate.viewerIsCoach) {
        expectOk(await saveBehaviourMarks({ candidateId: candidate.id, behaviouralScores: behaviour }));
      }
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The marks could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const readMark = (raw: string) => (raw === "" ? null : Number(raw));

  return (
    <div className="rounded-xl border border-(--ui-line) p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-brand-black">{candidate.name}</span>
            {candidate.isDouble && (
              <span className="rounded-full bg-brand-red/10 px-2 py-0.5 text-xs font-medium text-brand-red">
                Double
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${OUTCOME_STYLES[candidate.outcome]}`}
            >
              {OUTCOME_LABELS[candidate.outcome]}
            </span>
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            {candidate.fromLabel} &rarr; {candidate.awardedLabel ?? candidate.toLabel}
          </div>
          {candidate.poomsae.length > 0 && (
            <div className="mt-0.5 text-xs text-zinc-500">Poomsae: {candidate.poomsae.join(" + ")}</div>
          )}
        </div>

        {published && sitting && (
          <a
            href={`/dashboard/grading/report-card/${candidate.id}`}
            className="ui-btn ui-btn-quiet px-3 py-1.5 text-xs"
          >
            Report card (PDF)
          </a>
        )}
        {!locked && (
          <div className="flex flex-wrap gap-2">
            {sitting ? (
              <>
                <ReasonButton
                  label="Absent"
                  prompt={`Set ${candidate.name} as absent? Their marks are kept but will not count.`}
                  confirmLabel="Set as absent"
                  needsText={false}
                  action={() => setCandidateAttendance(candidate.id, "absent")}
                />
                <ReasonButton
                  label="Withdraw"
                  prompt={`Set ${candidate.name} as withdrawn? Their marks are kept, and an unpaid fee is cancelled.`}
                  confirmLabel="Set as withdrawn"
                  needsText={false}
                  action={() => setCandidateAttendance(candidate.id, "withdrawn")}
                />
              </>
            ) : (
              <ReasonButton
                label="Reinstate"
                prompt={`Put ${candidate.name} back in with the marks already on file?`}
                confirmLabel="Reinstate"
                needsText={false}
                action={() => setCandidateAttendance(candidate.id, "reinstate")}
              />
            )}
            {!candidate.hasMarks && (
              <ReasonButton
                label="Remove"
                prompt={`Remove ${candidate.name} from this grading? Use this only if they were entered by mistake.`}
                confirmLabel="Remove"
                needsText={false}
                action={() => removeGradingCandidate(candidate.id)}
              />
            )}
          </div>
        )}
      </div>

      {!candidate.valid && (
        <p className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-800">
          This entry refers to a promotion the belt ladder does not allow, so it cannot be marked.
        </p>
      )}
      {candidate.isSelf && (
        <p className="mt-3 rounded-md bg-blue-50 p-2 text-xs text-blue-900">
          This is you. Another coach or admin has to enter your marks.
        </p>
      )}
      {candidate.overrideReason && (
        <p className="mt-3 rounded-md bg-yellow-50 p-2 text-xs text-yellow-900">
          <span className="font-semibold">Entered without meeting every requirement:</span>{" "}
          {candidate.overrideReason}
        </p>
      )}
      {candidate.feeOwing && sitting && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-yellow-50 p-2 text-xs text-yellow-900">
          {candidate.feeNote ? (
            <span>Grading fee still owing, allowed: {candidate.feeNote}</span>
          ) : (
            <>
              <span>The grading fee is not paid, so results cannot go out yet.</span>
              {!locked && (
                <ReasonButton
                  label="Allow anyway"
                  prompt="The fee stays on their account. Why can the result go out first?"
                  confirmLabel="Allow"
                  action={(reason) => allowUnpaidFee(candidate.id, reason)}
                />
              )}
            </>
          )}
        </div>
      )}
      {published && candidate.externallyCertified && candidate.awardedRankId && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-blue-50 p-2 text-xs text-blue-900">
          {candidate.certificateNo ? (
            <span>Kukkiwon/NTF certificate: {candidate.certificateNo}</span>
          ) : (
            <>
              <span>The black belt takes effect once the Kukkiwon/NTF certificate is recorded.</span>
              {!candidate.isSelf && (
                <ReasonButton
                  label="Record certificate"
                  prompt={`Certificate number for ${candidate.name}`}
                  placeholder="Certificate number"
                  confirmLabel="Record and promote"
                  action={(number) => recordDanCertificate(candidate.id, number)}
                />
              )}
            </>
          )}
        </div>
      )}

      {!sitting ? (
        <p className="mt-3 text-xs text-zinc-500">
          Set as {OUTCOME_LABELS[candidate.outcome].toLowerCase()}. No result is given.
        </p>
      ) : (
        candidate.valid && (
          <>
            <div className="mt-4 grid gap-5 lg:grid-cols-2">
              <section>
                <h3 className="text-sm font-semibold text-brand-black">Technical</h3>
                <ul className="mt-2 divide-y divide-(--ui-line)">
                  {GRADING_CRITERIA.map((criterion, i) => {
                    const skipped = notExamined.includes(criterion.id);
                    const line = result.technical[i];
                    return (
                      <li key={criterion.id} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-sm">
                          <span className="block font-medium text-brand-black">{criterion.label}</span>
                          <span className="block text-xs text-zinc-500">{criterion.ko}</span>
                          {OPTIONAL_CRITERIA.includes(criterion.id) && !locked && (
                            <label className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600">
                              <input
                                type="checkbox"
                                checked={skipped}
                                onChange={(event) => {
                                  edited();
                                  setNotExamined((current) =>
                                    event.target.checked
                                      ? [...current, criterion.id]
                                      : current.filter((id) => id !== criterion.id)
                                  );
                                }}
                              />
                              Not examined
                            </label>
                          )}
                        </span>
                        <span className="flex flex-none items-center gap-2">
                          {candidate.examinerMarks.length > 0 && line.aggregate !== null && (
                            <span className="text-xs text-zinc-500">
                              average {formatMark(line.aggregate)}
                            </span>
                          )}
                          {skipped ? (
                            <span className="text-xs text-zinc-500">Not examined</span>
                          ) : locked ? (
                            <span className="text-sm font-semibold">
                              {scores[criterion.id] ?? "–"}/{MAX_CRITERION_SCORE}
                            </span>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              max={MAX_CRITERION_SCORE}
                              step={1}
                              aria-label={`${criterion.label} mark for ${candidate.name}`}
                              value={scores[criterion.id] ?? ""}
                              onChange={(event) => {
                                edited();
                                const mark = readMark(event.target.value);
                                setScores((current) => ({ ...current, [criterion.id]: mark }));
                              }}
                              className={markInput}
                            />
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-brand-black">Behavioural</h3>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Marked by coaches and counts for 40% of the result.
                  {candidate.headCoach ? " Head coach: " + candidate.headCoach.name + ". Every coach's marks are averaged." : ""}
                  {!candidate.viewerIsCoach ? " Only coaches can enter these." : ""}
                </p>
                {headMode && candidate.behaviourMarks.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-zinc-600">
                    {candidate.behaviourMarks.map((mark) => (
                      <li key={mark.coachId}>
                        {mark.coachName}
                        {mark.isHead ? " (head coach)" : ""}:{" "}
                        {BEHAVIOURAL_CRITERIA.map((criterion) => mark.scores[criterion.id] ?? "–").join(", ")}
                      </li>
                    ))}
                  </ul>
                )}
                <ul className="mt-2 divide-y divide-(--ui-line)">
                  {BEHAVIOURAL_CRITERIA.map((criterion) => (
                    <li key={criterion.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="text-sm">
                        <span className="block font-medium text-brand-black">{criterion.label}</span>
                        <span className="block text-xs text-zinc-500">{criterion.description}</span>
                        {criterion.id === "attendance" && (
                          <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                            Register: {candidate.attendance.label}
                            {!behaviourLocked && candidate.attendance.suggested !== null && (
                              <button
                                type="button"
                                className="font-medium text-brand-red hover:underline"
                                onClick={() => {
                                  edited();
                                  setBehaviour((current) => ({
                                    ...current,
                                    attendance: candidate.attendance.suggested,
                                  }));
                                }}
                              >
                                Use {candidate.attendance.suggested}
                              </button>
                            )}
                          </span>
                        )}
                      </span>
                      {behaviourLocked ? (
                        <span className="text-sm font-semibold">
                          {shownBehaviour[criterion.id] ?? "–"}/{MAX_CRITERION_SCORE}
                        </span>
                      ) : (
                        <input
                          type="number"
                          min={0}
                          max={MAX_CRITERION_SCORE}
                          step={1}
                          aria-label={`${criterion.label} mark for ${candidate.name}`}
                          value={behaviour[criterion.id] ?? ""}
                          onChange={(event) => {
                            edited();
                            const mark = readMark(event.target.value);
                            setBehaviour((current) => ({ ...current, [criterion.id]: mark }));
                          }}
                          className={markInput}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {candidate.examinerMarks.length > 0 && (
              <section className="mt-4 rounded-lg bg-zinc-50 p-3">
                <h3 className="text-sm font-semibold text-brand-black">External examiners</h3>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Each examiner&apos;s mark counts equally with the club&apos;s own.
                </p>
                {candidate.examinerMarks.map((mark) => (
                  <div key={mark.id} className="mt-3 text-xs text-zinc-700">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        {mark.examinerName}
                        {mark.locked ? "" : " (reopened, waiting for new marks)"}
                      </span>
                      {!locked && mark.locked && (
                        <ReasonButton
                          label="Let them correct it"
                          prompt={`Why should ${mark.examinerName} be able to change these marks?`}
                          confirmLabel="Reopen marks"
                          action={(reason) => reopenExaminerMarks(mark.id, reason)}
                        />
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {GRADING_CRITERIA.filter((c) => mark.scores[c.id as GradingCriterionId] != null).map(
                        (c) => (
                          <span key={c.id} className="rounded bg-white px-2 py-0.5">
                            {c.label}: {mark.scores[c.id]}
                          </span>
                        )
                      )}
                    </div>
                    {mark.notes && <p className="mt-1">{mark.notes}</p>}
                  </div>
                ))}
              </section>
            )}

            <div className="mt-4 rounded-lg bg-(--ui-tint) p-3" aria-live="polite">
              {result.percentage === null ? (
                <p className="text-sm text-zinc-600">
                  {result.missing.length} mark{result.missing.length === 1 ? "" : "s"} still to enter.
                </p>
              ) : (
                <p className="text-sm text-brand-black">
                  <span className="text-lg font-semibold">{result.percentage}%</span>{" "}
                  {bandLabel(result.band!)} · technical {formatMark(result.technicalTotal.aggregate)}/
                  {result.technicalTotal.max}, behavioural{" "}
                  {formatMark(result.behaviouralTotal.aggregate)}/{result.behaviouralTotal.max}
                  {!meetsPassMark && ` · ${PASS_PERCENTAGE}% is needed to pass`}
                  {outcome && (
                    <span className="mt-1 block font-semibold">Result: {OUTCOME_LABELS[outcome]}</span>
                  )}
                </p>
              )}
            </div>

            {!locked && (
              <>
                {result.band && (
                  <DecisionFields
                    band={result.band}
                    decision={decision}
                    onDecision={(next) => {
                      edited();
                      setDecision(next);
                    }}
                    award={award}
                    onAward={(next) => {
                      edited();
                      setAward(next);
                    }}
                    candidate={candidate}
                  />
                )}
                <label className="mt-3 block">
                  <span className="text-xs font-medium text-zinc-700">
                    Examiner&apos;s remarks (printed on the report card, about three lines)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={5000}
                    value={notes}
                    onChange={(event) => {
                      edited();
                      setNotes(event.target.value);
                    }}
                    placeholder="What went well and what to work on next."
                    className="ui-field mt-1 w-full px-3 py-2 text-sm text-zinc-900"
                  />
                </label>
                <div className="mt-3 flex items-center gap-3">
                  <Button
                    type="button"
                    busy={busy} saved={saved}
                    onClick={save}
                    className="ui-btn-primary px-4 py-2 text-sm"
                  >
                    {busy ? "Saving..." : "Save marks"}
                  </Button>
                  
                </div>
              </>
            )}
            {approving && !candidate.isSelf && result.band && (
              <ApproverDecision
                key={`${candidate.decision}-${candidate.awardedRankId}-${candidate.notes}`}
                candidate={candidate}
                band={result.band}
              />
            )}
            {locked && candidate.notes && (
              <p className="mt-3 text-xs text-zinc-600">
                <span className="font-semibold">Remarks:</span> {candidate.notes}
              </p>
            )}
          </>
        )
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-brand-red">
          {error}
        </p>
      )}
    </div>
  );
}
