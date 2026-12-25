"use client";

import { useState } from "react";
import { ReasonButton } from "@/components/dashboard/reason-button";
import { sendMonthlySummary } from "./actions";

export function SendMonthlySummaryButton({ month }: { month: string }) {
  const [message, setMessage] = useState("");
  return (
    <div>
      <ReasonButton
        label="Send / retry monthly summary"
        className="ui-btn bg-brand-blue px-5 py-2 text-sm text-white"
        needsText={false}
        prompt={`Send the ${month} summary to the president, coaches, and configured extra email addresses?`}
        confirmLabel="Send now"
        action={async () => {
          const result = await sendMonthlySummary(month);
          setMessage(
            `${result.submitted} email(s) submitted this time to ${result.recipients} recipient(s). ${result.accepted} total accepted by the email provider; ${result.failed} failed; ${result.awaiting} pending or processing. Provider acceptance does not confirm inbox delivery. Already accepted recipients are not emailed again.`
          );
        }}
      />
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </div>
  );
}
