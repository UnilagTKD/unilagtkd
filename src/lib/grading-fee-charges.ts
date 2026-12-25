import "server-only";
import { and, eq, or } from "drizzle-orm";
import type { db } from "@/db";
import { dues } from "@/db/schema";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Makes sure a member has exactly one charge for a grading. A charge raised
 * with their request is reused rather than added to. Money already paid or
 * claimed is never altered.
 */
export async function chargeGradingFee(
  tx: Tx,
  charge: {
    gradingId: string;
    title: string;
    userId: string;
    requestId?: string;
    /** Null leaves an existing charge as it is and raises no new one. */
    amount: string | null;
  }
) {
  const sameGrading = eq(dues.gradingId, charge.gradingId);
  const [existing] = await tx
    .select()
    .from(dues)
    .where(
      and(
        eq(dues.userId, charge.userId),
        charge.requestId ? or(eq(dues.gradingRequestId, charge.requestId), sameGrading) : sameGrading
      )
    )
    .limit(1)
    .for("update");
  const free = charge.amount !== null && Number(charge.amount) <= 0;

  if (!existing) {
    if (charge.amount === null || free) return;
    await tx.insert(dues).values({
      userId: charge.userId,
      gradingId: charge.gradingId,
      gradingRequestId: charge.requestId,
      periodLabel: feeLabel(charge.title),
      amount: charge.amount,
    });
    return;
  }

  const settled = existing.paid || existing.paymentClaimed;
  if (free && !settled) {
    await tx.delete(dues).where(eq(dues.id, existing.id));
    return;
  }
  await tx
    .update(dues)
    .set({
      gradingId: charge.gradingId,
      ...(settled
        ? {}
        : { periodLabel: feeLabel(charge.title), amount: charge.amount ?? existing.amount }),
    })
    .where(eq(dues.id, existing.id));
}

/**
 * Removes grading fees nobody has paid. Returns how many were left alone
 * because they are paid or claimed and need the Treasurer to settle.
 */
export async function voidGradingFee(
  tx: Tx,
  match: { gradingId: string; userId?: string } | { requestId: string }
): Promise<number> {
  const target =
    "requestId" in match
      ? eq(dues.gradingRequestId, match.requestId)
      : and(
          eq(dues.gradingId, match.gradingId),
          match.userId ? eq(dues.userId, match.userId) : undefined
        );
  await tx.delete(dues).where(and(target, eq(dues.paid, false), eq(dues.paymentClaimed, false)));
  return (await tx.select({ id: dues.id }).from(dues).where(target)).length;
}

function feeLabel(title: string): string {
  return `Grading: ${title}`.slice(0, 100);
}
