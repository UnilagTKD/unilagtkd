"use client";

import { ReasonButton } from "@/components/dashboard/reason-button";
import { appointAdmin } from "@/app/dashboard/actions";

export function AppointAdminButton({ userId, name }: { userId: string; name: string }) {
  return (
    <ReasonButton
      label="Make admin"
      className="ui-btn ui-btn-primary px-4 py-2 text-sm"
      needsText={false}
      prompt={`Give ${name} administrator access? This replaces their current role and lets them approve accounts, verify profile changes, manage roles, and edit website content.`}
      confirmLabel="Yes, make admin"
      action={async () => {
        await appointAdmin(userId);
      }}
    />
  );
}
