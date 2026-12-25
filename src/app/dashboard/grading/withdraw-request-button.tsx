"use client";

import { ReasonButton } from "@/components/dashboard/reason-button";
import { withdrawGradingRequest } from "./actions";

export function WithdrawRequestButton({ requestId }: { requestId: string }) {
  return (
    <ReasonButton
      label="Withdraw"
      prompt="Withdraw this request? The grading fee is removed if you have not paid it."
      confirmLabel="Withdraw request"
      needsText={false}
      action={() => withdrawGradingRequest(requestId)}
    />
  );
}
