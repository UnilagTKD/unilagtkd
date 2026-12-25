"use client";

import { useRouter } from "next/navigation";
import { HoldButton } from "@/components/portal/button";
import { deleteAnnouncement } from "../actions";

export function DeleteAnnouncementButton({ id }: { id: string }) {
  const router = useRouter();

  return (
    <HoldButton
      onConfirm={async () => {
        await deleteAnnouncement(id);
        router.refresh();
      }}
      className="ui-btn-outline px-3 py-1.5 text-xs"
      busyLabel="Deleting..."
    >
      Hold to delete
    </HoldButton>
  );
}
