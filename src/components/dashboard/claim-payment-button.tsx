"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { claimDuesPayment } from "@/app/dashboard/actions";
import { PaymentReceiptUpload } from "./payment-receipt-upload";
import { Button } from "@/components/portal/button";

export function ClaimPaymentButton({ duesId }: { duesId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ui-btn ui-btn-outline px-3 py-1 text-xs"
      >
        Verify Payment
      </button>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try { await claimDuesPayment(duesId, receipt, reference); setOpen(false); router.refresh(); }
        catch (err) { setError(err instanceof Error ? err.message : "Could not submit your claim."); }
        finally { setSaving(false); }
      }}
      className="ui-open flex flex-wrap items-center gap-2"
    >
      <input
        aria-label="Transfer reference"
        maxLength={150}
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        placeholder="Transfer reference (optional)"
        className="w-40 ui-field px-3 py-1 text-xs"
      />
      <PaymentReceiptUpload value={receipt} onChange={setReceipt} />
      {error && <p role="alert" className="w-full text-xs text-red-600">{error}</p>}
      <Button
        type="submit"
        busy={saving}
        className="ui-btn-primary px-3 py-1 text-xs"
      >
        {saving ? "..." : "Verify"}
      </Button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="text-xs text-zinc-500 hover:underline"
      >
        Cancel
      </button>
    </form>
  );
}
