"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { expectOk } from "@/lib/expect-ok";
import { acceptGradingRequest, declineGradingRequest } from "./actions";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

type OpenGrading = { id: string; title: string; fee: string | null };

export function GradingRequestRow({
  requestId,
  studentName,
  targetLabel,
  note,
  eligible,
  blockers,
  requestedGradingId,
  openGradings,
}: {
  requestId: string;
  studentName: string;
  targetLabel: string;
  note: string | null;
  eligible: boolean;
  blockers: string[];
  requestedGradingId: string | null;
  openGradings: OpenGrading[];
}) {
  const first = openGradings.find((g) => g.id === requestedGradingId) ?? openGradings[0];
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "accept" | "decline">("idle");
  const [gradingId, setGradingId] = useState(first?.id ?? "");
  const [amount, setAmount] = useState(first?.fee ?? "");
  const [overrideReason, setOverrideReason] = useState("");
  const [declineNote, setDeclineNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onSelectGrading(id: string) {
    setGradingId(id);
    // Pre-fill with the grading's standard fee - the coach can still change it
    // for this candidate specifically.
    setAmount(openGradings.find((g) => g.id === id)?.fee ?? "");
  }

  async function onAccept(e: React.FormEvent) {
    e.preventDefault();
    if (!gradingId) {
      setError("Select a grading to enter them into.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      expectOk(
        await acceptGradingRequest({
          requestId,
          gradingId,
          overrideReason: overrideReason.trim() || undefined,
          amount: amount.trim() || undefined,
        })
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept the request.");
      setSubmitting(false);
    }
  }

  async function onDecline(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      expectOk(await declineGradingRequest(requestId, declineNote.trim() || undefined));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not decline the request.");
      setSubmitting(false);
    }
  }

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="font-medium text-brand-black">{studentName}</span>
          <span className="ml-2 text-sm text-zinc-500">
            requesting {targetLabel}
            {requestedGradingId && first?.id === requestedGradingId ? ` at ${first.title}` : ""}
          </span>
        </div>
        {eligible ? (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
            Meets requirements
          </span>
        ) : (
          <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">
            Does not meet requirements
          </span>
        )}
      </div>

      {note && <p className="mt-1 text-xs italic text-zinc-500">&ldquo;{note}&rdquo;</p>}

      {!eligible && blockers.length > 0 && (
        <ul className="mt-1 list-inside list-disc text-xs text-zinc-600">
          {blockers.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}

      {mode === "idle" && (
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => setMode("accept")}
            className="ui-btn ui-btn-primary px-3 py-1 text-xs"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => setMode("decline")}
            className="ui-btn ui-btn-quiet px-3 py-1 text-xs"
          >
            Decline
          </button>
        </div>
      )}

      {mode === "accept" && (
        <form onSubmit={onAccept} className="ui-open mt-3 space-y-2 rounded-lg bg-zinc-50 p-3">
          {openGradings.length === 0 ? (
            <p className="text-xs text-brand-red">
              No open grading to enter them into &mdash; create one above first.
            </p>
          ) : (
            <Select
              aria-label="Grading to enter them into"
              value={gradingId}
              onChange={(e) => onSelectGrading(e.target.value)}
              className="ui-field w-full px-3 py-1.5 text-xs"
            >
              {openGradings.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </Select>
          )}
          {openGradings.length > 0 && (
            <label className="block text-xs font-medium text-zinc-600">
              Amount (&#8358;)
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Leave blank to keep the fee already charged"
                className="ui-field mt-1 w-full px-3 py-1.5 text-xs"
              />
            </label>
          )}
          {!eligible && (
            <input
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              required
              minLength={5}
              placeholder="Reason for entering despite unmet requirements (required)"
              className="ui-field w-full px-3 py-1.5 text-xs"
            />
          )}
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <div className="flex gap-2">
            <Button busy={submitting}
              type="submit"
              disabled={submitting || openGradings.length === 0}
              className="ui-btn-primary px-3 py-1 text-xs"
            >
              {submitting ? "..." : "Confirm Accept"}
            </Button>
            <button
              type="button"
              onClick={() => setMode("idle")}
              className="ui-btn ui-btn-quiet px-3 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {mode === "decline" && (
        <form onSubmit={onDecline} className="ui-open mt-3 space-y-2 rounded-lg bg-zinc-50 p-3">
          <input
            value={declineNote}
            onChange={(e) => setDeclineNote(e.target.value)}
            placeholder="Reason (optional, shown to the member)"
            className="ui-field w-full px-3 py-1.5 text-xs"
          />
          {error && <p className="text-xs text-brand-red">{error}</p>}
          <div className="flex gap-2">
            <Button
              type="submit"
              busy={submitting}
              className="ui-btn-outline px-3 py-1 text-xs"
            >
              {submitting ? "..." : "Confirm Decline"}
            </Button>
            <button
              type="button"
              onClick={() => setMode("idle")}
              className="ui-btn ui-btn-quiet px-3 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
