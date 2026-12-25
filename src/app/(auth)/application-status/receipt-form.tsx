"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhotoUpload } from "@/components/form/photo-upload";
import { replaceAdmissionReceipt } from "./actions";
import { Button } from "@/components/portal/button";
export function ReplacementReceiptForm({ token }: { token: string }) {
  const router=useRouter(); const [receipt,setReceipt]=useState(""); const [reference,setReference]=useState(""); const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
  const [isReadingReceipt, setIsReadingReceipt] = useState(false);
  return <form className="mt-5 space-y-4" onSubmit={async event=>{event.preventDefault();if(busy||isReadingReceipt||!receipt)return;setBusy(true);try{const result=await replaceAdmissionReceipt(token,receipt,reference);setMessage(result.ok?"Receipt submitted for treasurer verification.":result.error||"Could not submit receipt.");if(result.ok)router.refresh();}catch{setMessage("Could not submit. Please try again.");}finally{setBusy(false);}}}>
    <PhotoUpload privateUpload onUploadingChange={setIsReadingReceipt} value={receipt} onChange={setReceipt} itemLabel="Replacement receipt" helpText="Receipt image under 1MB, stored privately." previewAlt="Receipt preview" previewClassName="object-contain" />
    <label className="block text-sm">Payment reference<input required minLength={3} maxLength={200} value={reference} onChange={e=>setReference(e.target.value)} className="mt-2 block w-full rounded border p-2" /></label>
    <Button busy={busy} disabled={busy||isReadingReceipt||!receipt} className="bg-brand-blue px-5 py-2 text-white">{busy?"Submitting…":"Replace receipt"}</Button>{message&&<p role="status" className="text-sm">{message}</p>}
  </form>;
}
