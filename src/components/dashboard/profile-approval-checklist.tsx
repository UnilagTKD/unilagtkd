import { PROFILE_REVIEW_LABELS, PROFILE_REVIEW_STAGES, type ProfileApprovals } from "@/lib/verification-permissions";

export function ProfileApprovalChecklist({ approvals }: { approvals: ProfileApprovals }) {
  const completed = PROFILE_REVIEW_STAGES.filter(stage => approvals[stage]);
  return (
    <div aria-label="Profile approvals" className="mt-3 space-y-1 text-sm text-zinc-600">
      <p>
        One approval is required from any authorized reviewer:{" "}
        {PROFILE_REVIEW_STAGES.map(stage => PROFILE_REVIEW_LABELS[stage]).join(", ")}.
      </p>
      {completed.length > 0 && (
        <p className="text-green-700">
          Previously reviewed by: {completed.map(stage => PROFILE_REVIEW_LABELS[stage]).join(", ")}.
        </p>
      )}
    </div>
  );
}
