"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setUserStatus } from "@/app/dashboard/actions";

export function ToggleStatusButton({
  userId,
  currentStatus,
}: {
  userId: string;
  currentStatus: "active" | "inactive";
}) {
  const router = useRouter();
  const [saving, startTransition] = useTransition();
  const [active, setActive] = useOptimistic(currentStatus === "active");
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex items-center gap-2">
      <input
        type="checkbox"
        role="switch"
        className="ui-switch"
        aria-label="Account active"
        checked={active}
        disabled={saving}
        onChange={(event) => {
          const next = event.target.checked;
          setError(null);
          startTransition(async () => {
            setActive(next);
            try {
              await setUserStatus(userId, next ? "active" : "inactive");
              router.refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not change the account status.");
            }
          });
        }}
      />
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
