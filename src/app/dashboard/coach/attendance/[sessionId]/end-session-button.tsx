"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { endTrainingSession } from "../../../actions";

export function EndSessionButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [ending, setEnding] = useState(false);

  return (
    <button
      type="button"
      disabled={ending}
      onClick={async () => {
        if (!confirm("Close member check-in for this session? Coaches can still record or correct attendance afterward."))
          return;
        setEnding(true);
        await endTrainingSession(sessionId);
        setEnding(false);
        router.refresh();
      }}
      className="ui-btn ui-btn-outline px-5 py-2 text-sm"
    >
      {ending ? "Ending..." : "End Session"}
    </button>
  );
}
