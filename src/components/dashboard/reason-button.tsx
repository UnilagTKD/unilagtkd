"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { expectOk } from "@/lib/expect-ok";

type Outcome = { ok: true } | { ok: false; error: string };

/**
 * A button for something that needs a second thought. It opens a short form
 * asking for a reason (or just a confirmation) before it acts.
 */
export function ReasonButton({
  label,
  prompt,
  confirmLabel,
  placeholder = "Reason",
  needsText = true,
  className = "ui-btn ui-btn-quiet px-3 py-1.5 text-xs",
  action,
}: {
  label: string;
  prompt: string;
  confirmLabel: string;
  placeholder?: string;
  needsText?: boolean;
  className?: string;
  action: (text: string) => Promise<Outcome>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
    );
  }

  return (
    <form
      className="w-full rounded-lg border border-(--ui-line) bg-white p-3"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
          expectOk(await action(text.trim()));
          setOpen(false);
          setText("");
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Something went wrong.");
        } finally {
          setBusy(false);
        }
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
        <button type="submit" disabled={busy} className="ui-btn ui-btn-primary px-3 py-1.5 text-xs">
          {busy ? "Working..." : confirmLabel}
        </button>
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
