"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveMonthlyReportEmails } from "./actions";
import { Button } from "@/components/portal/button";
export function ReportRecipientForm({ automatic, extra }: { automatic: string[]; extra: string[] }) {
  const router=useRouter(); const [emails,setEmails]=useState(extra.join("\n")); const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
  return <form className="ui-card space-y-3 p-5" onSubmit={async event=>{event.preventDefault();setBusy(true);try{await saveMonthlyReportEmails(emails);setMessage("Recipients saved.");router.refresh();}catch{setMessage("Could not save. Enter up to 10 valid email addresses and try again.");}finally{setBusy(false);}}}>
    <h2 className="font-semibold">Recipients</h2><p className="break-all text-sm">President and coaches: {automatic.join(", ")||"No active president or coach accounts"}</p>
    <label className="block text-sm">Additional email addresses<textarea value={emails} onChange={event=>{setEmails(event.target.value);setMessage("");}} rows={3} maxLength={3000} placeholder="One email per line; up to 10" className="mt-2 block w-full rounded border p-2" /></label>
    <p className="text-xs text-zinc-500">These addresses receive the aggregate summary by email, without portal access. Remove an address to exclude it from future sends.</p><Button busy={busy} saved={message==="Recipients saved."} className="border border-zinc-300 bg-white px-4 py-2 text-sm">{busy?"Saving…":"Save extra emails"}</Button>{message&&message!=="Recipients saved."&&<p role="alert" className="text-sm">{message}</p>}
  </form>;
}
