"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { expectOk } from "@/lib/expect-ok";
import { GRADING_APPLICATION_FEE, gradingFeeLabel, type GradingFeeEvent } from "@/lib/grading-fees";
import { requestGrading } from "./actions";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

export function RequestGradingButton({ targetBeltId, events }: { targetBeltId: string; events: GradingFeeEvent[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [gradingId, setGradingId] = useState(events[0]?.id ?? "");
  const [note, setNote] = useState("");
  const chosen = events.find((event) => event.id === gradingId);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      expectOk(await requestGrading(gradingId, targetBeltId, note));
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit the request.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ui-btn ui-btn-primary mt-3 w-full sm:w-auto px-4 py-2.5 text-sm"
      >
        Request to Grade
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="ui-open mt-3 space-y-2">
      <label htmlFor={`grading-event-${targetBeltId}`} className="block text-sm font-medium">Which grading</label>
      <Select
        id={`grading-event-${targetBeltId}`}
        value={gradingId}
        onChange={(e) => setGradingId(e.target.value)}
        className="ui-field w-full px-3 py-2 text-sm"
      >
        {events.map((event) => (
          <option key={event.id} value={event.id}>{event.title} ({event.date})</option>
        ))}
      </Select>
      {chosen && (
        <p className="text-xs text-zinc-600">
          Fee: {gradingFeeLabel(chosen.fee ?? GRADING_APPLICATION_FEE)}. It is added to your payments
          once, and removed if you withdraw or are declined before paying.
        </p>
      )}
      <label htmlFor={`grading-note-${targetBeltId}`} className="block text-sm font-medium">Note for the coaches (optional)</label>
      <textarea
        id={`grading-note-${targetBeltId}`}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Optional note for the coaches"
        rows={2}
        className="ui-field w-full px-3 py-2 text-xs"
      />
      {error && <p role="alert" className="text-xs text-brand-red">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          busy={submitting}
          className="ui-btn-primary px-4 py-2.5 text-sm"
        >
          {submitting ? "Sending..." : "Send Request"}
        </Button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ui-btn ui-btn-quiet px-4 py-2.5 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
