"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { expectOk } from "@/lib/expect-ok";
import { setGradingFee } from "../actions";
import { Button } from "@/components/portal/button";

export function GradingFeeControl({
  gradingId,
  fee,
  readOnly,
}: {
  gradingId: string;
  fee: string | null;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(fee ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      expectOk(await setGradingFee(gradingId, value));
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the fee");
    } finally {
      setSaving(false);
    }
  }

  if (readOnly) {
    return (
      <span className="text-sm text-zinc-600">
        {fee ? `NGN ${Number(fee).toLocaleString()}` : "No fee set"}
      </span>
    );
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-lg font-bold text-brand-black">
          {fee ? `NGN ${Number(fee).toLocaleString()}` : "No fee set"}
        </span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="text-xs font-medium text-brand-red hover:underline"
        >
          {fee ? "Change" : "Set fee"}
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-zinc-500">NGN</span>
        <input
          type="number"
          min="0"
          step="50"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Blank clears the fee"
          className="ui-field w-40 px-3 py-1.5 text-sm"
        />
        <Button
          type="button"
          busy={saving}
          onClick={save}
          className="ui-btn-primary px-4 py-1.5 text-xs"
        >
          {saving ? "Saving..." : "Save"}
        </Button>
        <button
          type="button"
          onClick={() => {
            setValue(fee ?? "");
            setEditing(false);
            setError(null);
          }}
          className="ui-btn ui-btn-quiet px-4 py-1.5 text-xs"
        >
          Cancel
        </button>
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        Candidates who have not been charged yet are billed as soon as a fee is set. Charges
        already raised stay as they are, whether you change the fee or clear it.
      </p>
      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}
    </div>
  );
}
