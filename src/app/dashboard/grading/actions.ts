"use server";
import { afterAccountAction } from "@/lib/action-notifications";

import { revalidatePath } from "next/cache";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { gradingCandidates, gradingEvents, gradingRequests, users } from "@/db/schema";
import type { UserRole } from "@/types/next-auth";
import { MEMBER_PAGE_ROLES } from "@/lib/roles";
import { checkEligibility, beltById } from "@/lib/grading";
import { getGradingWindow, loadEligibilityContext } from "@/lib/grading-data";
import { recordId, reviewNote } from "@/lib/validation/actions";
import { ActionError, check, toResult } from "@/lib/action-result";
import { chargeGradingFee, gradingFeeParts, voidGradingFee } from "@/lib/grading-fee-charges";
import { lagosToday } from "@/lib/members";
import { rateLimit } from "@/lib/shared-rate-limit";
import { GRADING_APPLICATION_FEE } from "@/lib/grading-fees";

async function requireMember() {
  const session = await auth();
  const allowed: UserRole[] = [...MEMBER_PAGE_ROLES];
  if (!session?.user || !allowed.includes(session.user.role)) {
    throw new ActionError("Not authorized");
  }
  return session.user;
}

function revalidateGradingRequests() {
  revalidatePath("/dashboard/grading");
  revalidatePath("/dashboard/coach/grading");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/student");
  revalidatePath("/dashboard/alumni");
}

/**
 * A member's self-nomination for grading. Only permitted while a window is
 * open, for a scheduled grading, and only for a belt their own rank permits. A
 * coach checks the entry requirements again before accepting.
 *
 * The one grading fee is charged here. Accepting the request reuses it, and
 * withdrawing or declining removes it while it is unpaid.
 */
async function requestGradingCore(gradingId: string, targetBeltId: string, note?: string) {
  const user = await requireMember();
  check(recordId, gradingId);
  note = check(reviewNote, note);
  if (typeof targetBeltId !== "string" || targetBeltId.length > 50) throw new ActionError("Unknown target belt.");
  if (!(await rateLimit(`grading-request:${user.id}`, 10, 60 * 60_000)).allowed) throw new ActionError("Too many requests. Please try again later.");

  const { state } = await getGradingWindow();
  if (!state.open) {
    throw new ActionError("Grading is not currently open, so a request cannot be made.");
  }

  const [grading] = await db.select().from(gradingEvents).where(eq(gradingEvents.id, gradingId));
  if (!grading || !["scheduled", "in_progress"].includes(grading.status) || grading.submittedAt || grading.date < lagosToday()) {
    throw new ActionError("That grading is no longer taking requests. Choose another one.");
  }

  const context = await loadEligibilityContext(user.id);
  if (!context) throw new ActionError("Your member profile is not set up yet.");

  const target = beltById(targetBeltId);
  if (!target) throw new ActionError("Unknown target belt");

  const verdict = checkEligibility({ ...context, target, asOf: new Date(grading.date) });
  if (!verdict.promotion) {
    throw new ActionError(verdict.blockers.map((b) => b.message).join(" "));
  }

  await db.transaction(async (tx) => {
    const [account] = await tx.select({ id: users.id }).from(users)
      .where(eq(users.id, user.id)).for("update");
    if (!account) throw new ActionError("Member account not found.");

    const [existing] = await tx
      .select({ id: gradingRequests.id })
      .from(gradingRequests)
      .where(and(eq(gradingRequests.userId, user.id), eq(gradingRequests.status, "pending")))
      .limit(1);

    if (existing) {
      throw new ActionError(
        "You already have a grading request awaiting review. Withdraw it before making another."
      );
    }

    const [entered] = await tx
      .select({ id: gradingCandidates.id })
      .from(gradingCandidates)
      .where(and(eq(gradingCandidates.gradingId, gradingId), eq(gradingCandidates.userId, user.id)))
      .limit(1);
    if (entered) throw new ActionError("You are already entered for this grading.");

    const [request] = await tx.insert(gradingRequests).values({
      userId: user.id,
      gradingId,
      targetBeltId,
      note: note?.trim() || null,
    }).returning({ id: gradingRequests.id });
    await chargeGradingFee(tx, {
      gradingId,
      title: grading.title,
      userId: user.id,
      requestId: request.id,
      amount: grading.fee ?? GRADING_APPLICATION_FEE,
      parts: gradingFeeParts(context.currentRank, target),
    });
  });

  revalidateGradingRequests();
  return {};
}

/** Cancels a request the member made themselves, while it is still pending. */
export async function withdrawGradingRequest(requestId: string) {
  return toResult(async () => {
    const user = await requireMember();
    check(recordId, requestId);
    await db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(gradingRequests)
        .where(and(eq(gradingRequests.id, requestId), eq(gradingRequests.userId, user.id)))
        .for("update");
      if (!request) throw new ActionError("Request not found");
      if (request.status !== "pending") {
        throw new ActionError("Only a pending request can be withdrawn.");
      }
      await voidGradingFee(tx, { requestId });
      await tx.delete(gradingRequests).where(eq(gradingRequests.id, requestId));
    });
    revalidateGradingRequests();
    return {};
  });
}

export async function requestGrading(...args: Parameters<typeof requestGradingCore>) {
  const result = await toResult(() => requestGradingCore(...args));
  await afterAccountAction("requestGrading", args, result);
  return result;
}

/** Records that the member has seen this promotion's animation. */
export async function celebrationShown(candidateId: string) {
  return toResult(async () => {
    const user = await requireMember();
    check(recordId, candidateId);
    await db
      .update(gradingCandidates)
      .set({ celebratedRank: sql`${gradingCandidates.awardedRank}` })
      .where(
        and(
          eq(gradingCandidates.id, candidateId),
          eq(gradingCandidates.userId, user.id),
          isNotNull(gradingCandidates.promotionAppliedAt),
          isNotNull(gradingCandidates.awardedRank)
        )
      );
    return {};
  });
}
