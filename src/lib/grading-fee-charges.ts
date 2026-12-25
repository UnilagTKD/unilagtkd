import "server-only";
import { and, eq, or } from "drizzle-orm";
import type { db } from "@/db";
import { dues, gradingRequests } from "@/db/schema";
import { beltById, beltOf, rankById, type Belt, type Rank } from "@/lib/grading";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * How many fees a promotion owes: one for each belt it covers. A double grading
 * is two belts' worth of testing, so it is billed as two separate charges
 * rather than one larger one.
 */
export function gradingFeeParts(
  from: Rank | string | null | undefined,
  to: Belt | string | null | undefined
): number {
  const fromRank = typeof from === "string" ? rankById(from) : from;
  const target = typeof to === "string" ? beltById(to) : to;
  if (!fromRank || !target) return 1;
  return Math.max(1, target.order - beltOf(fromRank).order);
}

/**
 * Makes sure a member has the right charges for a grading: one per belt the
 * promotion covers (see `gradingFeeParts`), each for the full fee. A charge
 * raised with their request is reused rather than added to. Money already paid
 * or claimed is never altered or removed.
 */
export async function chargeGradingFee(
  tx: Tx,
  charge: {
    gradingId: string;
    title: string;
    userId: string;
    requestId?: string;
    /** Fee for each belt. Null leaves existing charges as they are and raises none. */
    amount: string | null;
    /** Number of separate charges: 1 for a single grading, 2 for a double. */
    parts?: number;
  }
) {
  const parts = Math.max(1, Math.floor(charge.parts ?? 1));
  const sameGrading = eq(dues.gradingId, charge.gradingId);
  const rows = await tx
    .select()
    .from(dues)
    .where(
      and(
        eq(dues.userId, charge.userId),
        charge.requestId ? or(eq(dues.gradingRequestId, charge.requestId), sameGrading) : sameGrading
      )
    )
    .orderBy(dues.createdAt, dues.id)
    .for("update");
  const isSettled = (row: (typeof rows)[number]) => row.paid || row.paymentClaimed;

  if (charge.amount === null) {
    for (const row of rows) {
      await tx.update(dues).set({ gradingId: charge.gradingId }).where(eq(dues.id, row.id));
    }
    return;
  }

  if (Number(charge.amount) <= 0) {
    for (const row of rows) {
      if (isSettled(row)) await tx.update(dues).set({ gradingId: charge.gradingId }).where(eq(dues.id, row.id));
      else await tx.delete(dues).where(eq(dues.id, row.id));
    }
    return;
  }

  // Keep settled charges first, then reuse the oldest others, and trim any
  // unpaid extras beyond the number now owed.
  const ordered = [...rows].sort((a, b) => Number(isSettled(b)) - Number(isSettled(a)));
  const keep = ordered.slice(0, parts);
  for (const row of ordered.slice(parts)) {
    if (!isSettled(row)) await tx.delete(dues).where(eq(dues.id, row.id));
  }
  for (const [index, row] of keep.entries()) {
    await tx
      .update(dues)
      .set({
        gradingId: charge.gradingId,
        ...(isSettled(row)
          ? {}
          : { periodLabel: feeLabel(charge.title, index, parts), amount: charge.amount }),
      })
      .where(eq(dues.id, row.id));
  }
  for (let index = keep.length; index < parts; index++) {
    await tx.insert(dues).values({
      userId: charge.userId,
      gradingId: charge.gradingId,
      // Only the first charge can carry the request: that column is unique.
      gradingRequestId: index === 0 ? charge.requestId : undefined,
      periodLabel: feeLabel(charge.title, index, parts),
      amount: charge.amount,
    });
  }
}

/**
 * Removes grading fees nobody has paid. Returns how many were left alone
 * because they are paid or claimed and need the Treasurer to settle.
 */
export async function voidGradingFee(
  tx: Tx,
  match: { gradingId: string; userId?: string } | { requestId: string }
): Promise<number> {
  let target;
  if ("requestId" in match) {
    // A double grading's second charge is not linked to the request itself, so
    // find the member and grading through the request.
    const [request] = await tx
      .select({ userId: gradingRequests.userId, gradingId: gradingRequests.gradingId })
      .from(gradingRequests)
      .where(eq(gradingRequests.id, match.requestId));
    target = request?.gradingId
      ? or(
          eq(dues.gradingRequestId, match.requestId),
          and(eq(dues.gradingId, request.gradingId), eq(dues.userId, request.userId))
        )
      : eq(dues.gradingRequestId, match.requestId);
  } else {
    target = and(
      eq(dues.gradingId, match.gradingId),
      match.userId ? eq(dues.userId, match.userId) : undefined
    );
  }
  await tx.delete(dues).where(and(target, eq(dues.paid, false), eq(dues.paymentClaimed, false)));
  return (await tx.select({ id: dues.id }).from(dues).where(target)).length;
}

function feeLabel(title: string, index = 0, parts = 1): string {
  const suffix = parts > 1 ? ` (belt ${index + 1} of ${parts})` : "";
  return `Grading: ${title.slice(0, 100 - 9 - suffix.length)}${suffix}`;
}
