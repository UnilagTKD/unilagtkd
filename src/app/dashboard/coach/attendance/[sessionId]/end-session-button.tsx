"use client";

import { ReasonButton } from "@/components/dashboard/reason-button";
import { endTrainingSession } from "../../../actions";

export function EndSessionButton({ sessionId }: { sessionId: string }) {
  return (
    <ReasonButton
      label="End Session"
      className="ui-btn ui-btn-outline px-5 py-2 text-sm"
      needsText={false}
      prompt="Close member check-in for this session? Coaches can still record or correct attendance afterward."
      confirmLabel="End session"
      action={() => endTrainingSession(sessionId)}
    />
  );
}
