"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { reportPayment } from "@/app/dashboard/actions";
import { PaymentReceiptUpload } from "./payment-receipt-upload";
import { Button } from "@/components/portal/button";

export function ReportPaymentButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [periodLabel, setPeriodLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ui-btn ui-btn-primary px-5 py-2 text-sm"
      >
        Verify Payment
      </button>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await reportPayment({ periodLabel, amount, reference, receipt });
      setOpen(false);
      setPeriodLabel("");
      setAmount("");
      setReference("");
      setReceipt("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="ui-open rounded-xl border border-(--ui-line) bg-zinc-50 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-medium text-zinc-600 sm:col-span-2">
          What was this for?
          <input
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            placeholder="e.g. 2026 Reactivation"
            required
            className="ui-field mt-1 w-full px-3 py-1.5 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-zinc-600">
          Amount (&#8358;)
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            className="ui-field mt-1 w-full px-3 py-1.5 text-sm"
          />
        </label>
      </div>
      <label className="mt-3 block text-xs font-medium text-zinc-600">
        Transfer reference (optional)
        <input
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          className="ui-field mt-1 w-full px-3 py-1.5 text-sm"
        />
      </label>

      <PaymentReceiptUpload value={receipt} onChange={setReceipt} />
      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}

      <div className="mt-3 flex gap-3">
        <Button
          type="submit"
          busy={saving}
          className="ui-btn-primary px-4 py-1.5 text-xs"
        >
          {saving ? "Submitting..." : "Submit for confirmation"}
        </Button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ui-btn ui-btn-quiet px-4 py-1.5 text-xs"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
