"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getReceiptDraft, issueReceipt, declinePaymentClaim } from "../actions";
import { Button, HoldButton } from "@/components/portal/button";

type Draft = Awaited<ReturnType<typeof getReceiptDraft>>;

/**
 * Treasurer flow: open the claim, check the evidence, then issue the receipt.
 * Deliberately two steps - confirming a payment is an assertion that money
 * actually arrived, so it should not be a single stray click.
 */
export function IssueReceiptButton({ duesId }: { duesId: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [receiptNo, setReceiptNo] = useState("");
  const [signedName, setSignedName] = useState("");
  const [declineReason, setDeclineReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const d = await getReceiptDraft(duesId);
      setDraft(d);
      setReceiptNo(d.suggestedReceiptNo);
      setSignedName(d.signerNameSuggestion);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this charge");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const result = await issueReceipt(duesId, receiptNo, draft?.paymentClaimedAt ? new Date(draft.paymentClaimedAt).toISOString() : null, draft?.signsByName ? signedName : undefined);
      if (result.ok) { setIssued(result.receiptNo); setDraft(null); router.refresh(); }
      else setError(result.error);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not issue receipt."); }
    finally { setBusy(false); }
  }
  async function decline() {
    setBusy(true); setError(null);
    try { await declinePaymentClaim(duesId, declineReason); setDraft(null); setDeclineReason(""); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not decline claim."); }
    finally { setBusy(false); }
  }

  if (issued) {
    return (
      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
        Receipt {issued}
      </span>
    );
  }

  if (!draft) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          busy={busy}
          onClick={open}
          className="ui-btn-primary px-3 py-0.5 text-xs"
        >
          {busy ? "Opening..." : "Review payment"}
        </Button>
        {error && <span className="text-xs text-brand-red">{error}</span>}
      </span>
    );
  }

  return (
    <div className="w-full rounded-xl border border-(--ui-line) bg-zinc-50 p-3 text-left">
      <div className="text-xs font-semibold text-brand-black">
        Confirm payment received
      </div>
      <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        <div>
          <dt className="text-zinc-500">Member</dt>
          <dd>{draft.memberName ?? draft.memberEmail}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Charge</dt>
          <dd>
            {draft.periodLabel} &mdash; &#8358;{Number(draft.amount).toLocaleString()}
          </dd>
        </div>
        <div>
          <dt className="text-zinc-500">Member reference</dt>
          <dd className={draft.paymentReference ? "" : "text-zinc-500"}>
            {draft.paymentReference || "None supplied"}
          </dd>
        </div>
        <div>
          <dt className="text-zinc-500">Claimed</dt>
          <dd className={draft.paymentClaimedAt ? "" : "text-zinc-500"}>
            {draft.paymentClaimedAt
              ? new Date(draft.paymentClaimedAt).toLocaleString()
              : "Not claimed by the member"}
          </dd>
        </div>
      </dl>

      {!draft.paymentClaimed && (
        <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
          This member has not claimed payment. Only issue a receipt if you have confirmed
          the money another way.
        </p>
      )}

      <label className="mt-3 block text-[11px] font-medium text-zinc-600">
        Receipt number
        <input
          value={receiptNo}
          onChange={(e) => setReceiptNo(e.target.value)}
          className="ui-field mt-1 w-full px-2 py-1 text-xs"
        />
      </label>
      <p className="mt-1 text-[10px] text-zinc-500">
        Next in the UTC-R series. Change it only to match a receipt already written by
        hand &mdash; it cannot be edited once issued.
      </p>

      {draft.signsByName && (
        <label className="mt-3 block text-[11px] font-medium text-zinc-600">
          Sign as (type your name)
          <input
            value={signedName}
            onChange={(e) => setSignedName(e.target.value)}
            maxLength={120}
            autoComplete="name"
            className="ui-field mt-1 w-full px-2 py-1 text-xs"
          />
          <span className="mt-1 block text-[10px] font-normal text-zinc-500">
            Your name prints on the receipt as the signature, marked as signed by an admin.
          </span>
        </label>
      )}

      {!draft.hasSignature && !draft.signsByName && (
        <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
          You have no signature on file, so a receipt cannot be issued yet.{" "}
          <Link href="/dashboard/settings" className="font-semibold underline">
            Add one in Settings
          </Link>
          , then reopen this claim &mdash; it prints on every receipt you confirm.
        </p>
      )}

      {error && <p className="mt-2 text-xs text-brand-red">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <HoldButton
          busy={busy}
          busyLabel="Issuing..."
          disabled={!receiptNo.trim() || (!draft.hasSignature && !draft.signsByName) || (draft.signsByName && signedName.trim().length < 2)}
          onConfirm={confirm}
          className="ui-btn-primary px-3 py-1 text-xs"
        >
          {draft.paid ? "Hold to issue receipt" : "Hold to confirm and issue"}
        </HoldButton>
        <button
          type="button"
          onClick={() => {
            setDraft(null);
            setError(null);
          }}
          className="ui-btn ui-btn-quiet px-3 py-1 text-xs"
        >
          Cancel
        </button>
      </div>
      {draft.paymentClaimed && !draft.paid && <div className="mt-4 space-y-2 border-t border-zinc-200 pt-3">
        <label className="block text-sm font-medium">Reason for declining
          <textarea aria-label="Reason for declining" value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} maxLength={1000} rows={2} className="ui-field mt-1 w-full px-3 py-2" />
        </label>
        <p className="text-xs text-zinc-500">The charge will remain unpaid. The member can correct and resubmit their claim.</p>
        <button type="button" disabled={busy || declineReason.trim().length < 3} onClick={decline} className="ui-btn border-red-300 bg-white text-red-700 px-4 py-2 text-sm">Decline claim</button>
      </div>}
    </div>
  );
}
