"use client";

import { useRouter } from "next/navigation";
import { HoldButton } from "@/components/portal/button";
import { markDuesPaid } from "../actions";

export function MarkPaidButton({ duesId }: { duesId: string }) {
  const router = useRouter();

  return (
    <HoldButton
      onConfirm={async () => {
        await markDuesPaid(duesId);
        router.refresh();
      }}
      busyLabel="Saving..."
      className="bg-yellow-100 px-3 py-1 text-xs text-yellow-800"
    >
      Hold to mark paid
    </HoldButton>
  );
}
