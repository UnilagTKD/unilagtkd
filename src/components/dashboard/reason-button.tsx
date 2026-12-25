"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { expectOk } from "@/lib/expect-ok";
import { Button, HoldButton } from "@/components/portal/button";

type Outcome = void | { ok: true } | { ok: false; error: string };

/**
 * A button for something that needs a second thought. It opens a short form
 * asking for a reason (or just a confirmation) before it acts. Set `hold` when
 * the action cannot be undone.
 */
export function ReasonButton({
  label,
  prompt,
  confirmLabel,
  placeholder = "Reason",
  needsText = true,
  hold = false,
  className = "ui-btn ui-btn-quiet px-3 py-1.5 text-xs",
  action,
}: {
  label: string;
  prompt: string;
  confirmLabel: string;
  placeholder?: string;
  needsText?: boolean;
  hold?: boolean;
  className?: string;
  action: (text: string) => Promise<Outcome>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const result = await action(text.trim());
      if (result) expectOk(result);
      setOpen(false);
      setText("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
    );
  }

  return (
    <form
      className="ui-open w-full rounded-lg border border-(--ui-line) bg-white p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!hold) void confirm();
      }}
    >
      <p className="text-sm text-zinc-700">{prompt}</p>
      {needsText && (
        <input
          autoFocus
          required
          maxLength={2000}
          aria-label={placeholder}
          placeholder={placeholder}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="ui-field mt-2 w-full px-3 py-2 text-sm"
        />
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-brand-red">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {hold ? (
          <HoldButton busy={busy} onConfirm={confirm} className="ui-btn-primary px-3 py-1.5 text-xs">
            {confirmLabel}
          </HoldButton>
        ) : (
          <Button type="submit" busy={busy} className="ui-btn-primary px-3 py-1.5 text-xs">
            {confirmLabel}
          </Button>
        )}
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="ui-btn ui-btn-quiet px-3 py-1.5 text-xs"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
