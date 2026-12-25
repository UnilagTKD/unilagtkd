"use client";

import { useState } from "react";
import { selfCheckIn } from "@/app/dashboard/actions";
import { Button } from "@/components/portal/button";

export function CheckInButton({ sessionId }: { sessionId: string }) {
  const [state, setState] = useState<
    { status: "idle" } | { status: "busy" } | { status: "done"; title: string } | { status: "error"; error: string }
  >({ status: "idle" });

  if (state.status === "done") {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
        <p className="text-lg font-semibold text-green-800">You&apos;re checked in.</p>
        <p className="mt-1 text-sm text-green-700">{state.title}</p>
      </div>
    );
  }

  return (
    <div className="text-center">
      <Button
        type="button"
        busy={state.status === "busy"}
        onClick={async () => {
          setState({ status: "busy" });
          const result = await selfCheckIn(sessionId);
          if (result.ok) {
            setState({ status: "done", title: result.title });
          } else {
            setState({ status: "error", error: result.error });
          }
        }}
        className="ui-btn-primary px-8 py-3 text-base"
      >
        {state.status === "busy" ? "Checking in..." : "Check in"}
      </Button>
      {state.status === "error" && (
        <p className="mt-3 text-sm text-brand-red">{state.error}</p>
      )}
    </div>
  );
}
