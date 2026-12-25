"use client";

import { useState } from "react";
import { correctAccountEmail } from "@/app/dashboard/actions";
import { Button } from "@/components/portal/button";

export function AccountEmailCorrection() {
  const [currentEmail, setCurrentEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await correctAccountEmail(currentEmail, newEmail);
      setMessage(result.message);
      if (result.ok) {
        setCurrentEmail("");
        setNewEmail("");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not correct the email address.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ui-card p-4 sm:p-6">
      <h2 className="text-lg font-semibold tracking-tight text-brand-black">Correct applicant or member email</h2>
      <p className="mt-1 text-sm text-zinc-600">Use this for a typo. Active accounts receive fresh login instructions at the corrected address.</p>
      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-zinc-700">Current email<input required type="email" value={currentEmail} onChange={(event) => setCurrentEmail(event.target.value)} className="ui-field mt-1 block w-full px-3 py-2 font-normal" /></label>
        <label className="text-sm font-medium text-zinc-700">Correct email<input required type="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} className="ui-field mt-1 block w-full px-3 py-2 font-normal" /></label>
        <div className="sm:col-span-2"><Button busy={busy} className="bg-brand-blue text-white px-4 py-2 text-sm">{busy ? "Saving…" : "Correct email and resend login"}</Button>{message && <p role="status" className="mt-3 text-sm text-zinc-700">{message}</p>}</div>
      </form>
    </section>
  );
}
