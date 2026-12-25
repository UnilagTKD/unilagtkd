"use client";

import { useRouter } from "next/navigation";
import { HoldButton } from "@/components/portal/button";
import { deleteAchievement } from "@/app/dashboard/actions";

export function DeleteAchievementButton({ id }: { id: string }) {
  const router = useRouter();

  return (
    <HoldButton
      onConfirm={async () => {
        await deleteAchievement(id);
        router.refresh();
      }}
      className="ui-btn-outline px-3 py-1.5 text-xs"
      busyLabel="Deleting..."
    >
      Hold to delete
    </HoldButton>
  );
}
