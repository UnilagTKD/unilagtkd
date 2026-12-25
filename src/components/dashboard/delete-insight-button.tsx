"use client";

import { useRouter } from "next/navigation";
import { HoldButton } from "@/components/portal/button";
import { deleteInsight } from "@/app/dashboard/actions";

export function DeleteInsightButton({ id }: { id: string }) {
  const router = useRouter();

  return (
    <HoldButton
      onConfirm={async () => {
        await deleteInsight(id);
        router.refresh();
      }}
      className="ui-btn-outline px-3 py-1.5 text-xs"
      busyLabel="Deleting..."
    >
      Hold to delete
    </HoldButton>
  );
}
