"use client";

import { ReasonButton } from "@/components/dashboard/reason-button";
import { reviewAdmissionPayment } from "./actions";

export function AdmissionReviewButtons({ id }: { id: string }) {
  return (
    <div className="mt-3 flex flex-wrap gap-3">
      <ReasonButton
        label="Confirm payment"
        className="ui-btn bg-brand-blue px-4 py-2 text-sm text-white"
        needsText={false}
        prompt="Confirm that the actual ₦5,000 transfer was received for this applicant?"
        hold
        confirmLabel="Hold to confirm"
        action={async () => {
          await reviewAdmissionPayment(id, "confirmed", "");
        }}
      />
      <ReasonButton
        label="Decline"
        className="ui-btn ui-btn-quiet px-4 py-2 text-sm"
        prompt="Why could this payment not be confirmed?"
        confirmLabel="Decline payment"
        action={async (reason) => {
          await reviewAdmissionPayment(id, "declined", reason);
        }}
      />
    </div>
  );
}
