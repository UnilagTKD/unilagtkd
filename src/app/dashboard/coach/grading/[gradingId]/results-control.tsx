"use client";

import { ReasonButton } from "@/components/dashboard/reason-button";
import {
  cancelGrading,
  publishGrading,
  reopenPublishedGrading,
  returnGradingForMarking,
  submitGradingForApproval,
} from "../actions";

/** Moves a grading along: marking, approval by a second person, published. */
export function ResultsControl({
  gradingId,
  stage,
  problems,
  passing,
  submittedByName,
  canApprove,
  canReopen,
}: {
  gradingId: string;
  stage: string;
  problems: string[];
  passing: number;
  submittedByName: string | null;
  /** False for the person who sent the results, and for candidates. */
  canApprove: boolean;
  canReopen: boolean;
}) {
  const primary = "ui-btn ui-btn-primary px-4 py-2 text-sm";
  const cancel = (
    <ReasonButton
      label="Cancel grading"
      prompt="Cancel this grading? Unpaid fees are removed and waiting requests are declined. This cannot be undone."
      hold
        confirmLabel="Hold to cancel grading"
      action={(reason) => cancelGrading(gradingId, reason)}
    />
  );

  if (stage === "cancelled") return null;

  return (
    <section className="ui-card p-6">
      <h2 className="text-lg font-semibold tracking-tight text-brand-black">Results</h2>

      {stage === "published" && (
        <>
          <p className="mt-1 text-sm text-zinc-600">
            Published. Members can see and download their report cards.
          </p>
          {canReopen && (
            <div className="mt-4">
              <ReasonButton
                label="Reopen to correct"
                prompt="This hides the results from members and puts their belts back until it is approved again."
                confirmLabel="Reopen grading"
                action={(reason) => reopenPublishedGrading(gradingId, reason)}
              />
            </div>
          )}
        </>
      )}

      {stage === "submitted" && (
        <>
          <p className="mt-1 text-sm text-zinc-600">
            {submittedByName ?? "A coach"} finished marking. Marks are locked while someone else checks them. The approver can still change a pass or fail below.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {canApprove ? (
              <ReasonButton
                label="Approve and publish"
                className={primary}
                needsText={false}
                prompt={`${passing} candidate${passing === 1 ? "" : "s"} passed. Publishing updates belts and shows everyone their result.`}
                hold
        confirmLabel="Hold to publish"
                action={() => publishGrading(gradingId)}
              />
            ) : (
              <p className="w-full text-sm text-amber-800">
                Another coach or admin has to approve these results.
              </p>
            )}
            <ReasonButton
              label="Send back for marking"
              prompt="What needs changing?"
              confirmLabel="Send back"
              action={(reason) => returnGradingForMarking(gradingId, reason)}
            />
          </div>
        </>
      )}

      {(stage === "scheduled" || stage === "in_progress") && (
        <>
          {problems.length > 0 ? (
            <>
              <p className="mt-1 text-sm text-zinc-600">Before results can go for approval:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
              <div className="mt-4">{cancel}</div>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-zinc-600">
                Everything is marked. {passing} candidate{passing === 1 ? "" : "s"} passed.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ReasonButton
                  label="Send for approval"
                  className={primary}
                  needsText={false}
                  prompt="This locks the marks. Another coach or admin then checks and publishes them."
                  confirmLabel="Send for approval"
                  action={() => submitGradingForApproval(gradingId)}
                />
                {cancel}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
