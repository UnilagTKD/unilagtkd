"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { expectOk } from "@/lib/expect-ok";
import { appointHeadCoach } from "../actions";
import { Button } from "@/components/portal/button";
import { Select } from "@/components/portal/select";

/** Names the head coach, whose behavioural marks must be in before results go out. */
export function HeadCoachPicker({
  gradingId,
  current,
  coaches,
  readOnly,
}: {
  gradingId: string;
  current: { id: string; name: string } | null;
  coaches: { id: string; name: string }[];
  readOnly: boolean;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState(current?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      expectOk(await appointHeadCoach(gradingId, choice || null));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the head coach.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ui-card p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold tracking-tight text-brand-black">Head coach</h2>
        {current && (
          <span className="rounded-full bg-brand-red/10 px-2 py-0.5 text-xs font-semibold text-brand-red">
            Head coach: {current.name}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-zinc-500">
        Behaviour is marked by coaches and counts for 40% of the result, averaged the same way as the
        technical marks. The head coach&apos;s behavioural marks have to be in before results can go
        out. Only a coach can be head coach.
      </p>
      {!readOnly && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="block text-sm font-medium text-zinc-700">
            Head coach
            <Select
              value={choice}
              onChange={(event) => setChoice(event.target.value)}
              className="ui-field mt-1 block min-w-56 bg-white px-3 py-2 font-normal text-zinc-900"
            >
              <option value="">None (club marks behaviour together)</option>
              {coaches.map((coach) => (
                <option key={coach.id} value={coach.id}>
                  {coach.name}
                </option>
              ))}
            </Select>
          </label>
          <Button
            type="button"
            busy={busy}
            disabled={busy || choice === (current?.id ?? "")}
            onClick={save}
            className="ui-btn-primary px-4 py-2 text-sm"
          >
            {busy ? "Saving..." : "Save head coach"}
          </Button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-brand-red">{error}</p>}
    </section>
  );
}
