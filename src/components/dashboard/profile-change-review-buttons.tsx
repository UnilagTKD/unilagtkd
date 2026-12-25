"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { reviewProfileChange } from "@/app/dashboard/settings/actions";
import type { ProfileReviewStage } from "@/lib/verification-permissions";
import { Button } from "@/components/portal/button";
export function ProfileChangeReviewButtons({ id, isSelf, stage }: { id: string; isSelf: boolean; stage?: ProfileReviewStage }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function review(decision: "approved" | "rejected") {
    if (!stage) return;
    setBusy(true); setError(null);
    try {
      const result = await reviewProfileChange(id, stage, decision, note);
      if (result.ok) { setNote(""); router.refresh(); } else setError(result.error);
    } catch { setError("Could not review this request. Please try again."); }
    finally { setBusy(false); }
  }
  if (isSelf) return <p className="mt-3 text-sm text-zinc-500">Another reviewer must review your own request.</p>;
  if (!stage) return null;
  return <div className="mt-3 space-y-2">
    <label className="block text-sm">Review note (optional)<textarea aria-label="Review note (optional)" maxLength={2000} rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="ui-field mt-1 w-full px-3 py-2" /></label>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" busy={busy} onClick={() => review("approved")} className="ui-btn-primary px-4 py-2 text-sm">Approve</Button>
      <button disabled={busy} onClick={() => review("rejected")} className="ui-btn ui-btn-quiet px-4 py-2 text-sm">Reject changes</button>
    </div>
  </div>;
}
