"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/fields";
import { submitLeaveRequest } from "../actions";
import { LEAVE_REASONS, LEAVE_REASON_LABELS, type LeaveReason } from "@/lib/exco";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

export function LeaveRequestForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const form = new FormData(e.currentTarget);

    try {
      await submitLeaveRequest({
        reasonCategory: String(form.get("reasonCategory")) as LeaveReason,
        startDate: String(form.get("startDate")),
        endDate: String(form.get("endDate")),
        details: String(form.get("details")),
      });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send that request");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ui-btn ui-btn-primary px-4 py-2 text-sm"
      >
        <span aria-hidden className="ui-plus">+</span> Request Leave
      </button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="ui-open grid gap-4 rounded-xl border border-(--ui-line) p-4 sm:grid-cols-2"
    >
      <Field label="Reason">
        <Select name="reasonCategory" required defaultValue="" className={inputClass}>
          <option value="" disabled>
            Select
          </option>
          {LEAVE_REASONS.map((reason) => (
            <option key={reason} value={reason}>
              {LEAVE_REASON_LABELS[reason]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Details">
        <input
          name="details"
          required
          minLength={5}
          placeholder="e.g. Ankle sprain, cleared to return after physio"
          className={inputClass}
        />
      </Field>
      <Field label="From">
        <input name="startDate" type="date" required className={inputClass} />
      </Field>
      <Field label="Until">
        <input name="endDate" type="date" required className={inputClass} />
      </Field>

      {error && <p className="text-xs text-brand-red sm:col-span-2">{error}</p>}

      <div className="flex gap-3 sm:col-span-2">
        <Button
          type="submit"
          busy={submitting}
          className="ui-btn-primary px-4 py-2 text-sm"
        >
          {submitting ? "Sending..." : "Send Request"}
        </Button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ui-btn ui-btn-quiet px-4 py-2 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
