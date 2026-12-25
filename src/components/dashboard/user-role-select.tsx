"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateUserRole } from "@/app/dashboard/actions";
import { Button } from "@/components/portal/button";
import { Select } from "@/components/portal/select";
import type { UserRole } from "@/types/next-auth";

export function UserRoleSelect({
  userId,
  currentRole,
}: {
  userId: string;
  currentRole: UserRole;
}) {
  const router = useRouter();
  const [role, setRole] = useState(currentRole);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seenRole, setSeenRole] = useState(currentRole);
  if (seenRole !== currentRole) {
    setSeenRole(currentRole);
    setRole(currentRole);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await updateUserRole(userId, role);
      router.refresh();
    } catch (err) {
      setRole(currentRole);
      setError(err instanceof Error ? err.message : "Could not update this role.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Select
        aria-label="Account role"
        value={role}
        disabled={busy}
        onChange={(event) => setRole(event.target.value as UserRole)}
        className="ui-field px-2.5 py-1.5 text-xs"
      >
        <option value="student">Student</option>
        <option value="alumni">Alumni</option>
        <option value="coach">Coach</option>
        <option value="exco">Exco</option>
        {currentRole === "admin" && (
          <option value="admin" disabled>
            Admin
          </option>
        )}
      </Select>
      {role !== currentRole && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" busy={busy} onClick={save} className="ui-btn-primary px-3 py-1 text-xs">
            Make {role}
          </Button>
          <button type="button" disabled={busy} onClick={() => setRole(currentRole)} className="ui-btn ui-btn-quiet px-3 py-1 text-xs">
            Cancel
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
