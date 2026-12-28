"use server";
import { afterAccountAction } from "@/lib/action-notifications";

import { revalidatePath } from "next/cache";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  memberProfiles,
  gradingWindows,
  gradingEvents,
  gradingCandidates,
  gradingExaminerInvites,
  gradingExaminerMarks,
  gradingBehaviourMarks,
  gradingHistory,
  gradingRequests,
  dues,
  users,
} from "@/db/schema";
import type { UserRole } from "@/types/next-auth";
import {
  addDays,
  awardChoices,
  checkEligibility,
  computeResult,
  criteriaFor,
  defaultNotExamined,
  gradingWindowState,
  beltById,
  isPromoting,
  decideOutcome,
  decisionDiffers,
  rankById,
  rankLabel,
  rankLabelWithStripe,
  resolveRank,
  targetLabel,
  toDateInput,
  BEHAVIOURAL_CRITERIA,
  DEFAULT_WINDOW_DAYS,
  GRADING_CRITERIA,
  MAX_CRITERION_SCORE,
  OPTIONAL_CRITERIA,
  type BehaviouralScores,
  type CriterionScores,
  type GradingCriterionId,
  type Promotion,
  type Rank,
  OUTCOME_LABELS,
  type Decision,
} from "@/lib/grading";
import {
  behaviouralColumns,
  behaviouralScores,
  resolveBehaviour,
  technicalColumns,
  technicalScores,
} from "@/lib/report-card";
import {
  getGradingWindow,
  loadEligibilityContext,
  loadGradingPanel,
  sheetForCandidate,
} from "@/lib/grading-data";
import { ActionError, check, toResult } from "@/lib/action-result";
import { chargeGradingFee, gradingFeeParts, voidGradingFee, type Tx } from "@/lib/grading-fee-charges";
import { lagosToday } from "@/lib/members";
import { MEMBER_ROLES } from "@/lib/roles";
import { sendExternalExaminerInviteEmail } from "@/lib/email";
import { getBaseUrl } from "@/lib/site-url";
import { recordSlug } from "@/lib/record-slug";
import { rateLimit, requestRateLimit } from "@/lib/shared-rate-limit";
import { recordId, reviewNote } from "@/lib/validation/actions";
import { z } from "zod";
import { examinerTokenExpiry, generateExaminerToken, hashToken } from "@/lib/tokens";

// Server actions are reachable by direct POST, not only through the dashboard,
// so every one of them re-checks the caller's role. `@/lib/session` exports a
// `requireRole` that redirects, which is right for pages and wrong here.
//
// Refusals are returned as `{ ok: false, error }` rather than thrown, because
// Next.js replaces thrown messages with a generic one in production.
async function requireGradingManager() {
  const session = await auth();
  const allowed: UserRole[] = ["coach", "admin"];
  if (!session?.user || !allowed.includes(session.user.role)) {
    throw new ActionError("Not authorized");
  }
  if (!(await rateLimit(`grading-write:${session.user.id}`, 120, 60_000)).allowed) {
    throw new ActionError("Too many requests. Please try again later.");
  }
  return session.user;
}

const requiredReason = z
  .string({ error: "Give a reason." })
  .trim()
  .min(5, "Give a reason of at least 5 characters.")
  .max(2000);

type Actor = { id: string | null; name: string };

async function actorFor(user: { id: string }): Promise<Actor> {
  const [row] = await db
    .select({ name: memberProfiles.fullName, email: users.email })
    .from(users)
    .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
    .where(eq(users.id, user.id))
    .limit(1);
  return { id: user.id, name: row?.name ?? row?.email ?? "Unknown" };
}

async function record(
  tx: Tx,
  entry: {
    gradingId: string;
    candidateId?: string;
    actor: Actor;
    action: string;
    summary: string;
    details?: Record<string, unknown>;
  }
) {
  await tx.insert(gradingHistory).values({
    gradingId: entry.gradingId,
    candidateId: entry.candidateId,
    actorId: entry.actor.id,
    actorName: entry.actor.name,
    action: entry.action,
    summary: entry.summary,
    details: entry.details,
  });
}

/**
 * Loads a grading and holds it until the transaction ends. Every change goes
 * through this, so marks cannot move while results are being approved.
 */
async function lockGrading(tx: Tx, gradingId: string) {
  const [grading] = await tx
    .select()
    .from(gradingEvents)
    .where(eq(gradingEvents.id, gradingId))
    .for("update");
  if (!grading) throw new ActionError("Grading not found");
  return grading;
}

/** Locks a grading that must still be open for changes. */
async function lockEditable(tx: Tx, gradingId: string) {
  const grading = await lockGrading(tx, gradingId);
  if (grading.status === "published") {
    throw new ActionError("This grading is published. Reopen it to correct it.");
  }
  if (grading.status === "cancelled") throw new ActionError("This grading was cancelled.");
  if (grading.submittedAt) {
    throw new ActionError("This grading is awaiting approval. Send it back for marking to change it.");
  }
  return grading;
}

async function findCandidate(client: Tx | typeof db, candidateId: string) {
  const [row] = await client
    .select({
      candidate: gradingCandidates,
      name: memberProfiles.fullName,
      email: users.email,
    })
    .from(gradingCandidates)
    .innerJoin(users, eq(users.id, gradingCandidates.userId))
    .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
    .where(eq(gradingCandidates.id, candidateId))
    .limit(1);
  if (!row) throw new ActionError("Candidate not found");
  return { ...row.candidate, name: row.name ?? row.email };
}

/** Locks the grading a candidate belongs to, then reads the candidate fresh. */
async function lockCandidate(tx: Tx, candidateId: string, user: { id: string }) {
  check(recordId, candidateId);
  const { gradingId } = await findCandidate(tx, candidateId);
  const grading = await lockEditable(tx, gradingId);
  const candidate = await findCandidate(tx, candidateId);
  if (candidate.userId === user.id) {
    throw new ActionError("You cannot change your own grading record. Ask another coach or admin.");
  }
  return { grading, candidate };
}

/** Works the result out again after any change to a candidate's marks. */
async function refreshResult(tx: Tx, candidateId: string) {
  const [candidate] = await tx
    .select()
    .from(gradingCandidates)
    .where(eq(gradingCandidates.id, candidateId));
  if (!candidate || candidate.outcome === "absent" || candidate.outcome === "withdrawn") return null;
  const examiner = await tx
    .select({ mark: gradingExaminerMarks })
    .from(gradingExaminerMarks)
    .innerJoin(gradingExaminerInvites, eq(gradingExaminerInvites.id, gradingExaminerMarks.inviteId))
    .where(
      and(
        eq(gradingExaminerMarks.candidateId, candidateId),
        isNull(gradingExaminerInvites.removedAt)
      )
    );
  // Behaviour is the head coach's marks averaged with the other coaches'.
  const [event] = await tx
    .select({ headCoachId: gradingEvents.headCoachId })
    .from(gradingEvents)
    .where(eq(gradingEvents.id, candidate.gradingId));
  const coachMarks = await tx
    .select()
    .from(gradingBehaviourMarks)
    .where(eq(gradingBehaviourMarks.candidateId, candidateId));
  const { head, others } = resolveBehaviour({
    headCoachId: event?.headCoachId ?? null,
    own: candidate,
    marks: coachMarks,
  });
  const result = computeResult({
    scores: technicalScores(candidate),
    behaviouralScores: head,
    coachBehaviour: others,
    notExamined: candidate.notExamined,
    examinerScores: examiner.map(({ mark }) => technicalScores(mark)),
  });
  const outcome = result.band ? decideOutcome(result.band, candidate.decision) : ("pending" as const);
  await tx
    .update(gradingCandidates)
    .set({ outcome, totalScore: result.percentage?.toFixed(2) ?? null })
    .where(eq(gradingCandidates.id, candidateId));
  return { outcome, percentage: result.percentage, band: result.band };
}

function revalidateGrading() {
  revalidatePath("/dashboard/coach");
  revalidatePath("/dashboard/coach/grading");
  revalidatePath("/dashboard/coach/grading/[gradingId]", "page");
  revalidatePath("/dashboard/coach/members/[userId]", "page");
  revalidatePath("/dashboard/grading");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/student");
  revalidatePath("/dashboard/alumni");
}

// ---------------------------------------------------------------------------
// The grading window
// ---------------------------------------------------------------------------

/** Throws unless grading activity may start today. */
async function requireOpenWindow() {
  const { state } = await getGradingWindow();
  if (!state.open) {
    throw new ActionError(
      `${state.label} Open a grading period before entering candidates or scheduling a grading.`
    );
  }
  return state;
}

/**
 * Opens a grading period. Defaults to starting today and running for
 * DEFAULT_WINDOW_DAYS, which is the usual "we grade in about three weeks" case.
 *
 * Opening supersedes whatever came before - `getGradingWindow` always reads the
 * most recent row - so a coach who mistypes a date can simply open again.
 */
export async function openGradingWindow(data: {
  opensAt?: string;
  closesAt?: string;
  note?: string;
}) {
  return toResult(async () => {
    const user = await requireGradingManager();
    data = check(z.object({ opensAt: z.string().date().optional(), closesAt: z.string().date().optional(), note: reviewNote }).strict(), data);
    const today = new Date();
    const opensAt = data.opensAt || toDateInput(today);
    const closesAt = data.closesAt || addDays(new Date(opensAt), DEFAULT_WINDOW_DAYS);

    if (closesAt < opensAt) {
      throw new ActionError("A grading period cannot close before it opens");
    }

    await db.insert(gradingWindows).values({
      opensAt,
      closesAt,
      note: data.note?.trim() || null,
      openedBy: user.id,
  });

  revalidateGrading();
  return { opensAt, closesAt };
  });
}

/**
 * Closes the current period early. The window would lapse at `closesAt` on its
 * own; this is for finishing ahead of time.
 *
 * Gradings already scheduled stay markable and publishable - see the note on
 * the window in `@/lib/grading`.
 */
export async function closeGradingWindow() {
  return toResult(async () => {
    const user = await requireGradingManager();

    const [window] = await db
      .select()
      .from(gradingWindows)
      .orderBy(desc(gradingWindows.openedAt))
      .limit(1);

    if (!window) throw new ActionError("No grading period has been opened");

    const state = gradingWindowState(window);
    if (!state.open && state.phase !== "upcoming") {
      throw new ActionError("There is no open grading period to close");
    }

    await db
      .update(gradingWindows)
      .set({ closedAt: new Date(), closedBy: user.id })
      .where(eq(gradingWindows.id, window.id));

    revalidateGrading();
    return {};
  });
}

// ---------------------------------------------------------------------------
// Grading events
// ---------------------------------------------------------------------------

/**
 * Parses a coach-entered fee. Returns null for blank (meaning "no fee set"),
 * and refuses anything that is not a sane non-negative amount.
 */
function parseFee(raw?: string | null): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(trimmed)) {
    throw new ActionError("The grading fee must be a non-negative amount");
  }
  return Number(trimmed).toFixed(2);
}

export async function createGrading(data: {
  title: string;
  date: string;
  location?: string;
  notes?: string;
  fee?: string;
}) {
  return toResult(async () => {
    const user = await requireGradingManager();
    const period = await requireOpenWindow();
    data = check(
      z
        .object({
          title: z.string().trim().min(1, "A grading needs a title").max(255),
          date: z.string().date("A grading needs a date"),
          location: z.string().trim().max(255).optional(),
          notes: z.string().trim().max(10000).optional(),
          fee: z.string().max(20).optional(),
        })
        .strict(),
      data
    );
    if (data.date < lagosToday()) throw new ActionError("The grading date cannot be in the past.");
    if (period.closesAt && data.date > period.closesAt) {
      throw new ActionError(
        `The grading date must fall within the open grading period, which ends on ${period.closesAt}.`
      );
    }
    const fee = parseFee(data.fee);
    const actor = await actorFor(user);
    const id = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(gradingEvents)
        .values({
          title: data.title,
          date: data.date,
          location: data.location || null,
          notes: data.notes || null,
          fee,
          createdBy: user.id,
        })
        .returning({ id: gradingEvents.id });
      await record(tx, {
        gradingId: created.id,
        actor,
        action: "created",
        summary: `Created for ${data.date}`,
      });
      return created.id;
    });
    revalidateGrading();
    return { id };
  });
}

export async function cancelGrading(gradingId: string, reason: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, gradingId);
    reason = check(requiredReason, reason);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const grading = await lockGrading(tx, gradingId);
      if (grading.status === "published") {
        throw new ActionError("A published grading cannot be cancelled");
      }
      if (grading.status === "cancelled") throw new ActionError("This grading is already cancelled");
      const now = new Date();
      await tx
        .update(gradingEvents)
        .set({ status: "cancelled", submittedAt: null, submittedBy: null })
        .where(eq(gradingEvents.id, gradingId));
      await tx
        .update(gradingExaminerInvites)
        .set({ revokedAt: now })
        .where(
          and(eq(gradingExaminerInvites.gradingId, gradingId), isNull(gradingExaminerInvites.revokedAt))
        );
      const waiting = await tx
        .update(gradingRequests)
        .set({
          status: "declined",
          reviewedBy: user.id,
          reviewedAt: now,
          reviewNote: `${grading.title} was cancelled: ${reason}`,
        })
        .where(and(eq(gradingRequests.gradingId, gradingId), eq(gradingRequests.status, "pending")))
        .returning({ id: gradingRequests.id });
      const kept = await voidGradingFee(tx, { gradingId });
      for (const request of waiting) await voidGradingFee(tx, { requestId: request.id });
      await record(tx, {
        gradingId,
        actor,
        action: "cancelled",
        summary: `Cancelled: ${reason}. Unpaid fees were removed${kept ? `; ${kept} paid or claimed fee(s) need the Treasurer` : ""}.`,
      });
    });
    revalidateGrading();
    return {};
  });
}

/**
 * Sets or clears the fee for a grading. Charging is retroactive: candidates
 * already entered without a charge are billed when a fee is set.
 */
export async function setGradingFee(gradingId: string, fee: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, gradingId);
    const parsed = parseFee(fee);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const grading = await lockEditable(tx, gradingId);
      await tx.update(gradingEvents).set({ fee: parsed }).where(eq(gradingEvents.id, gradingId));
      if (parsed) {
        const entered = await tx
          .select({ userId: gradingCandidates.userId, outcome: gradingCandidates.outcome, fromRank: gradingCandidates.fromRank, toBelt: gradingCandidates.toBelt })
          .from(gradingCandidates)
          .where(eq(gradingCandidates.gradingId, gradingId));
        const charged = await tx
          .select({ userId: dues.userId })
          .from(dues)
          .where(eq(dues.gradingId, gradingId));
        for (const { userId, outcome, fromRank, toBelt } of entered) {
          if (outcome === "withdrawn" || charged.some((c) => c.userId === userId)) continue;
          await chargeGradingFee(tx, { gradingId, title: grading.title, userId, amount: parsed, parts: gradingFeeParts(fromRank, toBelt) });
        }
      }
      await record(tx, {
        gradingId,
        actor,
        action: "fee",
        summary: parsed ? `Fee set to NGN ${parsed}` : "Fee cleared",
      });
    });
    revalidateGrading();
    return { fee: parsed };
  });
}

// ---------------------------------------------------------------------------
// External examiners
// ---------------------------------------------------------------------------

export async function createExternalExaminerInvite(data: {
  gradingId: string;
  examinerName: string;
  examinerEmail: string;
}) {
  return toResult(async () => {
    const user = await requireGradingManager();
    if (!(await rateLimit(`examiner-invite:${user.id}`, 20, 60_000)).allowed) {
      throw new ActionError("Too many invitations.");
    }
    data = check(
      z
        .object({
          gradingId: recordId,
          examinerName: z.string().trim().min(1, "Enter the examiner's name.").max(255),
          examinerEmail: z
            .string()
            .trim()
            .toLowerCase()
            .max(255)
            .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid examiner email address."),
        })
        .strict(),
      data
    );
    const actor = await actorFor(user);
    const token = generateExaminerToken();

    const { grading, expiresAt } = await db.transaction(async (tx) => {
      const grading = await lockEditable(tx, data.gradingId);
      // The link must outlive the grading day, however early it is sent.
      const dayAfterGrading = new Date(`${addDays(new Date(`${grading.date}T12:00:00`), 2)}T23:59:59Z`);
      const week = examinerTokenExpiry(7);
      const expiresAt = dayAfterGrading > week ? dayAfterGrading : week;
      await tx.insert(gradingExaminerInvites).values({
        gradingId: grading.id,
        examinerName: data.examinerName,
        examinerEmail: data.examinerEmail,
        tokenHash: hashToken(token),
        expiresAt,
        createdBy: user.id,
      });
      await record(tx, {
        gradingId: grading.id,
        actor,
        action: "examiner_invited",
        summary: `Invited ${data.examinerName} as an examiner`,
      });
      return { grading, expiresAt };
    });

    const baseUrl = await getBaseUrl();
    const inviteUrl = new URL(`/examiner/${recordSlug(grading.title, token)}`, baseUrl).toString();
    const emailResult = await sendExternalExaminerInviteEmail(
      data.examinerEmail,
      data.examinerName,
      grading.title,
      inviteUrl,
      expiresAt
    );

    revalidateGrading();
    return {
      inviteUrl,
      expiresAt: expiresAt.toISOString(),
      emailSent: emailResult.ok,
      emailError: emailResult.ok ? null : emailResult.error,
    };
  });
}

/**
 * Names the head coach for a grading, whose behavioural marks must be in before
 * results can go out. Only an existing coach or admin can do this, and only a
 * coach can be the head coach. Pass null to remove the tag.
 */
export async function appointHeadCoach(gradingId: string, coachId: string | null) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, gradingId);
    if (coachId !== null) check(recordId, coachId);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      await lockEditable(tx, gradingId);
      let name: string | null = null;
      if (coachId) {
        const [coach] = await tx
          .select({ role: users.role, status: users.status, name: memberProfiles.fullName, email: users.email })
          .from(users)
          .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
          .where(eq(users.id, coachId));
        if (!coach || coach.role !== "coach" || coach.status !== "active") {
          throw new ActionError("The head coach must be an active coach.");
        }
        name = coach.name ?? coach.email;
      }
      await tx.update(gradingEvents).set({ headCoachId: coachId }).where(eq(gradingEvents.id, gradingId));
      // Which marks count has changed, so every result is worked out again.
      const entered = await tx
        .select({ id: gradingCandidates.id })
        .from(gradingCandidates)
        .where(eq(gradingCandidates.gradingId, gradingId));
      for (const { id } of entered) await refreshResult(tx, id);
      await record(tx, {
        gradingId,
        actor,
        action: "head_coach",
        summary: name ? `${name} is head coach` : "Head coach removed",
      });
    });
    revalidateGrading();
    return {};
  });
}

/**
 * Saves the signed-in coach's own behavioural marks for a candidate. Only coaches
 * mark behaviour. Every coach's marks are averaged, and the head coach's must be in.
 */
export async function saveBehaviourMarks(data: {
  candidateId: string;
  behaviouralScores: BehaviouralScores;
}) {
  return toResult(async () => {
    const user = await requireGradingManager();
    if (user.role !== "coach") throw new ActionError("Only coaches mark behaviour.");
    if (!data || typeof data !== "object" || !data.behaviouralScores || typeof data.behaviouralScores !== "object") {
      throw new ActionError("Provide valid behavioural marks.");
    }
    check(recordId, data.candidateId);
    const behaviour: BehaviouralScores = {};
    for (const criterion of BEHAVIOURAL_CRITERIA) {
      behaviour[criterion.id] = readMark(data.behaviouralScores[criterion.id], criterion.label);
    }
    const actor = await actorFor(user);
    const saved = await db.transaction(async (tx) => {
      const { grading, candidate } = await lockCandidate(tx, data.candidateId, user);
      if (candidate.outcome === "absent" || candidate.outcome === "withdrawn") {
        throw new ActionError("This candidate is marked absent or withdrawn. Reinstate them before entering marks.");
      }
      if (!grading.headCoachId) {
        throw new ActionError("Appoint a head coach before coaches mark behaviour separately.");
      }
      const columns = behaviouralColumns(behaviour);
      await tx
        .insert(gradingBehaviourMarks)
        .values({ candidateId: candidate.id, coachId: user.id, ...columns })
        .onConflictDoUpdate({
          target: [gradingBehaviourMarks.candidateId, gradingBehaviourMarks.coachId],
          set: { ...columns, submittedAt: new Date() },
        });
      const result = await refreshResult(tx, candidate.id);
      await markStarted(tx, grading);
      await record(tx, {
        gradingId: grading.id,
        candidateId: candidate.id,
        actor,
        action: "behaviour",
        summary: `Saved behavioural marks for ${candidate.name}`,
        details: { after: columns },
      });
      return { outcome: result?.outcome ?? "pending", percentage: result?.percentage ?? null };
    });
    revalidateGrading();
    return saved;
  });
}

/** The chief examiner's name is printed on every report card from this grading. */
export async function appointChiefExaminer(gradingId: string, inviteId: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, gradingId);
    check(recordId, inviteId);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      await lockEditable(tx, gradingId);
      await tx
        .update(gradingExaminerInvites)
        .set({ isChiefExaminer: false })
        .where(eq(gradingExaminerInvites.gradingId, gradingId));
      const [chief] = await tx
        .update(gradingExaminerInvites)
        .set({ isChiefExaminer: true })
        .where(
          and(
            eq(gradingExaminerInvites.id, inviteId),
            eq(gradingExaminerInvites.gradingId, gradingId),
            isNull(gradingExaminerInvites.removedAt)
          )
        )
        .returning({ name: gradingExaminerInvites.examinerName });
      if (!chief) throw new ActionError("Choose an active examiner for this grading.");

      await record(tx, {
        gradingId,
        actor,
        action: "chief_examiner",
        summary: `${chief.name} appointed chief examiner`,
      });
    });
    revalidateGrading();
    return {};
  });
}

/** Takes an examiner off the panel. Their marks stay on file but stop counting. */
export async function removeExternalExaminer(inviteId: string, reason: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, inviteId);
    reason = check(requiredReason, reason);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const [invite] = await tx
        .select()
        .from(gradingExaminerInvites)
        .where(eq(gradingExaminerInvites.id, inviteId));
      if (!invite) throw new ActionError("Examiner not found.");
      await lockEditable(tx, invite.gradingId);
      const now = new Date();
      const [removed] = await tx
        .update(gradingExaminerInvites)
        .set({ removedAt: now, removedReason: reason, revokedAt: now, isChiefExaminer: false })
        .where(and(eq(gradingExaminerInvites.id, inviteId), isNull(gradingExaminerInvites.removedAt)))
        .returning({ id: gradingExaminerInvites.id });
      if (!removed) throw new ActionError("This examiner has already been removed.");
      const marked = await tx
        .select({ candidateId: gradingExaminerMarks.candidateId })
        .from(gradingExaminerMarks)
        .where(eq(gradingExaminerMarks.inviteId, inviteId));
      for (const { candidateId } of marked) await refreshResult(tx, candidateId);
      await record(tx, {
        gradingId: invite.gradingId,
        actor,
        action: "examiner_removed",
        summary: `Removed examiner ${invite.examinerName}: ${reason}. Their marks for ${marked.length} candidate(s) no longer count.`,
      });
    });
    revalidateGrading();
    return {};
  });
}

/** Lets an examiner correct marks they have already submitted for one candidate. */
export async function reopenExaminerMarks(markId: string, reason: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, markId);
    reason = check(requiredReason, reason);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const [mark] = await tx
        .select()
        .from(gradingExaminerMarks)
        .where(eq(gradingExaminerMarks.id, markId));
      if (!mark) throw new ActionError("Marks not found.");
      const { grading, candidate } = await lockCandidate(tx, mark.candidateId, user);
      const [invite] = await tx
        .select()
        .from(gradingExaminerInvites)
        .where(eq(gradingExaminerInvites.id, mark.inviteId));
      if (!invite || invite.removedAt) throw new ActionError("This examiner has been removed.");
      if (invite.expiresAt <= new Date()) {
        throw new ActionError(
          "This examiner's link has expired. Remove them and send a new invitation instead."
        );
      }
      await tx
        .update(gradingExaminerMarks)
        .set({ locked: false })
        .where(eq(gradingExaminerMarks.id, markId));
      await record(tx, {
        gradingId: grading.id,
        candidateId: candidate.id,
        actor,
        action: "examiner_marks_reopened",
        summary: `Reopened ${invite.examinerName}'s marks for ${candidate.name}: ${reason}`,
      });
    });
    revalidateGrading();
    return {};
  });
}

function readMark(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > MAX_CRITERION_SCORE
  ) {
    throw new ActionError(`${label} must be a whole number from 0 to ${MAX_CRITERION_SCORE}.`);
  }
  return value;
}

export async function saveExternalExaminerMarks(data: {
  token: string;
  candidateId: string;
  scores: CriterionScores;
  notes?: string;
}) {
  return toResult(async () => {
    if (!(await requestRateLimit("examiner-marks", 120, 5 * 60_000)).allowed) {
      throw new ActionError("Too many submissions. Please try again later.");
    }
    if (!data || typeof data !== "object" || !/^[a-f0-9]{64}$/i.test(String(data.token))) {
      throw new ActionError("This examiner link is invalid or expired.");
    }
    check(recordId, data.candidateId);
    if (!data.scores || typeof data.scores !== "object" || Array.isArray(data.scores)) {
      throw new ActionError("Enter marks before submitting.");
    }
    const notes =
      check(z.string().trim().max(5000, "Notes must be 5,000 characters or fewer.").optional(), data.notes) || null;

    const submittedAt = await db.transaction(async (tx) => {
      const [found] = await tx
        .select({ gradingId: gradingExaminerInvites.gradingId })
        .from(gradingExaminerInvites)
        .where(eq(gradingExaminerInvites.tokenHash, hashToken(data.token)));
      if (!found) throw new ActionError("This examiner link is invalid, expired, or closed.");
      const grading = await lockEditable(tx, found.gradingId);
      // Read after the lock, so a link removed a moment ago is not honoured.
      const [invite] = await tx
        .select()
        .from(gradingExaminerInvites)
        .where(
          and(
            eq(gradingExaminerInvites.tokenHash, hashToken(data.token)),
            isNull(gradingExaminerInvites.revokedAt),
            gt(gradingExaminerInvites.expiresAt, new Date())
          )
        );
      if (!invite) throw new ActionError("This examiner link is invalid, expired, or closed.");

      const candidate = await findCandidate(tx, data.candidateId);
      if (candidate.gradingId !== grading.id) {
        throw new ActionError("This candidate is not part of the invited grading.");
      }
      if (candidate.outcome === "absent" || candidate.outcome === "withdrawn") {
        throw new ActionError("Marks cannot be submitted for an absent or withdrawn candidate.");
      }

      const scores: CriterionScores = {};
      for (const criterion of criteriaFor(candidate.notExamined)) {
        const mark = readMark(data.scores[criterion.id], criterion.label);
        if (mark === null) throw new ActionError(`Enter a mark for ${criterion.label}.`);
        scores[criterion.id] = mark;
      }

      const [existing] = await tx
        .select()
        .from(gradingExaminerMarks)
        .where(
          and(
            eq(gradingExaminerMarks.inviteId, invite.id),
            eq(gradingExaminerMarks.candidateId, candidate.id)
          )
        );
      if (existing?.locked) {
        throw new ActionError(
          "These marks are already submitted. Ask the coach to reopen them if they need correcting."
        );
      }
      const now = new Date();
      const values = { ...technicalColumns(scores), notes, submittedAt: now, locked: true };
      if (existing) {
        await tx.update(gradingExaminerMarks).set(values).where(eq(gradingExaminerMarks.id, existing.id));
      } else {
        await tx
          .insert(gradingExaminerMarks)
          .values({ inviteId: invite.id, candidateId: candidate.id, ...values });
      }
      await refreshResult(tx, candidate.id);
      await markStarted(tx, grading);
      await record(tx, {
        gradingId: grading.id,
        candidateId: candidate.id,
        actor: { id: null, name: `${invite.examinerName} (examiner)` },
        action: "examiner_marks",
        summary: `${existing ? "Corrected" : "Submitted"} marks for ${candidate.name}`,
        details: { before: existing ? technicalScores(existing) : null, after: scores },
      });
      return now;
    });
    revalidateGrading();
    return { submittedAt: submittedAt.toISOString() };
  });
}

/** The first marks entered move a grading off "scheduled". */
async function markStarted(tx: Tx, grading: { id: string; status: string }) {
  if (grading.status !== "scheduled") return;
  await tx.update(gradingEvents).set({ status: "in_progress" }).where(eq(gradingEvents.id, grading.id));
}

// ---------------------------------------------------------------------------
// Candidates
// ---------------------------------------------------------------------------

type Entry = {
  gradingId: string;
  userId: string;
  targetBeltId: string;
  overrideReason?: string;
};

/**
 * Checks a member against the entry requirements as at the grading date. One
 * who falls short can only go in with a written reason.
 */
async function prepareEntry(data: Entry, user: { id: string }) {
  if (data.userId === user.id) {
    throw new ActionError("You cannot enter yourself. Ask another coach or admin.");
  }
  const target = beltById(data.targetBeltId);
  if (!target) throw new ActionError("Unknown target belt");

  const [[account], [grading], context] = await Promise.all([
    db.select({ role: users.role }).from(users).where(eq(users.id, data.userId)),
    db.select().from(gradingEvents).where(eq(gradingEvents.id, data.gradingId)),
    loadEligibilityContext(data.userId),
  ]);
  if (!account || !context) throw new ActionError("Member not found");
  if (!(MEMBER_ROLES as readonly string[]).includes(account.role)) {
    throw new ActionError("Only club members can be entered for a grading.");
  }
  if (!grading) throw new ActionError("Grading not found");
  if (grading.date !== lagosToday()) await requireOpenWindow();

  const verdict = checkEligibility({ ...context, target, asOf: new Date(grading.date) });
  if (!verdict.promotion) {
    // Not a permitted promotion at all, so there is no rank to award.
    throw new ActionError(verdict.blockers.map((b) => b.message).join(" "));
  }
  let reason: string | null = null;
  if (!verdict.eligible) {
    const given = requiredReason.safeParse(data.overrideReason ?? "");
    if (!given.success) {
      throw new ActionError(
        `${context.fullName} does not meet the requirements: ${verdict.blockers
          .map((b) => b.message)
          .join(" ")} Give a reason to enter them anyway.`
      );
    }
    reason = given.data;
  }
  return { context, target, reason };
}

async function insertCandidate(
  tx: Tx,
  data: Entry,
  { context, target, reason }: Awaited<ReturnType<typeof prepareEntry>>,
  actor: Actor
) {
  const [created] = await tx
    .insert(gradingCandidates)
    .values({
      gradingId: data.gradingId,
      userId: data.userId,
      fromRank: context.currentRank.id,
      toBelt: target.id,
      eligibilityOverrideReason: reason,
      notExamined: defaultNotExamined(context.currentRank),
    })
    .onConflictDoNothing()
    .returning({ id: gradingCandidates.id });
  if (!created) throw new ActionError(`${context.fullName} is already entered for this grading`);
  await record(tx, {
    gradingId: data.gradingId,
    candidateId: created.id,
    actor,
    action: "entered",
    summary: `Entered ${context.fullName} for ${targetLabel(context.currentRank, target)}${reason ? `. Requirements not met; reason: ${reason}` : ""}`,
  });
  return created.id;
}

/** Enters a member for a grading at one of their `promotionTargets`. */
export async function registerGradingCandidate(data: Entry) {
  return toResult(async () => {
    const user = await requireGradingManager();
    data = check(
      z
        .object({
          gradingId: recordId,
          userId: recordId,
          targetBeltId: z.string().min(1).max(50),
          overrideReason: reviewNote,
        })
        .strict(),
      data
    );
    const entry = await prepareEntry(data, user);
    const actor = await actorFor(user);
    const id = await db.transaction(async (tx) => {
      const grading = await lockEditable(tx, data.gradingId);
      const candidateId = await insertCandidate(tx, data, entry, actor);
      await chargeGradingFee(tx, {
        gradingId: grading.id,
        title: grading.title,
        userId: data.userId,
        amount: grading.fee,
        parts: gradingFeeParts(entry.context.currentRank, entry.target),
      });
      return candidateId;
    });
    revalidateGrading();
    return { id };
  });
}

/** Undoes an entry made by mistake. Once marks exist, use "withdrawn" instead. */
export async function removeGradingCandidate(candidateId: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const { grading, candidate } = await lockCandidate(tx, candidateId, user);
      const [examinerMark] = await tx
        .select({ id: gradingExaminerMarks.id })
        .from(gradingExaminerMarks)
        .where(eq(gradingExaminerMarks.candidateId, candidateId))
        .limit(1);
      const ownMarks = [
        ...Object.values(technicalScores(candidate)),
        ...Object.values(behaviouralScores(candidate)),
      ];
      if (examinerMark || ownMarks.some((mark) => mark !== null)) {
        throw new ActionError(
          "This candidate already has marks. Set them as withdrawn so the record is kept."
        );
      }
      const kept = await voidGradingFee(tx, { gradingId: grading.id, userId: candidate.userId });
      await tx.delete(gradingCandidates).where(eq(gradingCandidates.id, candidateId));
      await record(tx, {
        gradingId: grading.id,
        candidateId,
        actor,
        action: "removed",
        summary: `Removed ${candidate.name}${kept ? ". Their paid or claimed fee needs the Treasurer" : ""}`,
      });
    });
    revalidateGrading();
    return {};
  });
}

/** Records why results can go out while one candidate still owes the fee. */
export async function allowUnpaidFee(candidateId: string, reason: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    reason = check(requiredReason, reason);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const { grading, candidate } = await lockCandidate(tx, candidateId, user);
      await tx
        .update(gradingCandidates)
        .set({ feeNote: reason })
        .where(eq(gradingCandidates.id, candidateId));
      await record(tx, {
        gradingId: grading.id,
        candidateId,
        actor,
        action: "fee_allowed",
        summary: `Allowed ${candidate.name}'s result to go out with the fee still owing: ${reason}`,
      });
    });
    revalidateGrading();
    return {};
  });
}

// ---------------------------------------------------------------------------
// Self-nominations (member requests to be graded)
// ---------------------------------------------------------------------------

async function lockPendingRequest(tx: Tx, requestId: string) {
  const [request] = await tx
    .select()
    .from(gradingRequests)
    .where(eq(gradingRequests.id, requestId))
    .for("update");
  if (!request) throw new ActionError("Request not found");
  if (request.status !== "pending") {
    throw new ActionError("This request has already been reviewed");
  }
  return request;
}

/**
 * Accepts a member's request by entering them into a grading, under the same
 * checks as entering them directly.
 *
 * The fee raised with the request is carried over, so there is only ever one
 * charge. `amount`, if given, replaces it while it is still unpaid.
 */
async function acceptGradingRequestCore(data: {
  requestId: string;
  gradingId: string;
  overrideReason?: string;
  amount?: string;
}) {
  const user = await requireGradingManager();
  data = check(
    z
      .object({
        requestId: recordId,
        gradingId: recordId,
        overrideReason: reviewNote,
        amount: z.string().max(20).optional(),
      })
      .strict(),
    data
  );
  const amount = parseFee(data.amount);
  const [request] = await db
    .select()
    .from(gradingRequests)
    .where(eq(gradingRequests.id, data.requestId));
  if (!request) throw new ActionError("Request not found");
  const entry = {
    gradingId: data.gradingId,
    userId: request.userId,
    targetBeltId: request.targetBeltId,
    overrideReason: data.overrideReason,
  };
  const prepared = await prepareEntry(entry, user);
  const actor = await actorFor(user);

  await db.transaction(async (tx) => {
    const grading = await lockEditable(tx, data.gradingId);
    await lockPendingRequest(tx, data.requestId);
    const candidateId = await insertCandidate(tx, entry, prepared, actor);
    await chargeGradingFee(tx, {
      gradingId: grading.id,
      title: grading.title,
      userId: request.userId,
      requestId: request.id,
      amount: amount ?? grading.fee,
      parts: gradingFeeParts(prepared.context.currentRank, prepared.target),
    });
    await tx
      .update(gradingRequests)
      .set({
        status: "accepted",
        reviewedBy: user.id,
        reviewedAt: new Date(),
        gradingId: grading.id,
        gradingCandidateId: candidateId,
      })
      .where(eq(gradingRequests.id, data.requestId));
  });
  revalidateGrading();
  return {};
}

async function declineGradingRequestCore(requestId: string, note?: string) {
  const user = await requireGradingManager();
  check(recordId, requestId);
  const reason = check(reviewNote, note) || null;
  await db.transaction(async (tx) => {
    const request = await lockPendingRequest(tx, requestId);
    if (request.userId === user.id) {
      throw new ActionError("You cannot review your own request. Ask another coach or admin.");
    }
    await voidGradingFee(tx, { requestId });
    await tx
      .update(gradingRequests)
      .set({
        status: "declined",
        reviewedBy: user.id,
        reviewedAt: new Date(),
        reviewNote: reason,
      })
      .where(eq(gradingRequests.id, requestId));
  });
  revalidateGrading();
  return {};
}

// ---------------------------------------------------------------------------
// Marking
// ---------------------------------------------------------------------------

const decisionInput = z.enum(["pass", "fail"]).nullish();
const DECISION_NEEDS_REMARK = "The decision goes against the marks, so say why in the remarks.";
const AWARD_NOT_HIGHER = "Choose a geup above the one this member already holds.";

/** The award when nobody picked one and the entry leaves a single possibility. */
const onlyAward = (promotion: Promotion) =>
  promotion.awardable.length === 1 ? promotion.awardable[0].id : null;

/**
 * Lets whoever is approving the results change a candidate's pass or fail
 * without sending the whole grading back. The marks stay as they are.
 */
export async function decideCandidateResult(data: {
  candidateId: string;
  decision: Decision | null;
  awardedRankId?: string | null;
  examinerNotes?: string;
}) {
  return toResult(async () => {
    const user = await requireGradingManager();
    data = check(
      z
        .object({
          candidateId: recordId,
          decision: decisionInput.transform((value) => value ?? null),
          awardedRankId: z.string().max(30).nullish(),
          examinerNotes: z.string().trim().max(5000, "Remarks must be 5,000 characters or fewer.").optional(),
        })
        .strict(),
      data
    );
    const actor = await actorFor(user);
    const outcome = await db.transaction(async (tx) => {
      const { gradingId } = await findCandidate(tx, data.candidateId);
      const grading = await lockGrading(tx, gradingId);
      const before = await findCandidate(tx, data.candidateId);
      if (grading.status !== "in_progress" || !grading.submittedAt) {
        throw new ActionError("This grading is not awaiting approval.");
      }
      if (grading.submittedBy === user.id) {
        throw new ActionError("You sent these results, so another coach or admin decides from here.");
      }
      if (before.userId === user.id) {
        throw new ActionError("You cannot decide your own result. Ask another coach or admin.");
      }
      if (before.outcome === "absent" || before.outcome === "withdrawn") {
        throw new ActionError("This candidate did not sit the grading.");
      }
      const panel = await loadGradingPanel(gradingId, tx);
      const promotion = panel?.candidates.find((c) => c.id === before.id)?.promotion;
      if (!promotion) throw new ActionError("This entry refers to a rank no longer on the ladder.");
      const award = data.awardedRankId || before.awardedRank || onlyAward(promotion);
      const notes = data.examinerNotes || null;
      await tx
        .update(gradingCandidates)
        .set({ decision: data.decision, awardedRank: award, examinerNotes: notes })
        .where(eq(gradingCandidates.id, before.id));
      const result = await refreshResult(tx, before.id);
      if (!result?.band) throw new ActionError("This candidate's marks are not finished.");
      if (decisionDiffers(result.band, data.decision) && !notes) {
        throw new ActionError(DECISION_NEEDS_REMARK);
      }
      if (award && !awardChoices(promotion.from).some((rank) => rank.id === award)) {
        throw new ActionError(AWARD_NOT_HIGHER);
      }
      const promoting = isPromoting(result.outcome);
      if (promoting && !award) throw new ActionError("Choose the geup to award.");
      const awarded = promoting ? rankById(award) : null;
      await record(tx, {
        gradingId,
        candidateId: before.id,
        actor,
        action: "decision",
        summary: `Changed ${before.name} from "${OUTCOME_LABELS[before.outcome]}" to "${OUTCOME_LABELS[result.outcome]}" (${result.percentage}%)${awarded ? `, awarding ${rankLabelWithStripe(awarded)}` : ""}`,
        details: {
          before: { decision: before.decision, awardedRank: before.awardedRank, examinerNotes: before.examinerNotes },
          after: { decision: data.decision, awardedRank: award, examinerNotes: notes },
        },
      });
      return result.outcome;
    });
    revalidateGrading();
    return { outcome };
  });
}

/**
 * Saves the club panel's marks. The result is worked out from them, but the
 * coach or admin has the final say: a `decision` of pass or fail stands whatever
 * the marks come to. Part-filled marks can be saved and finished later.
 */
export async function saveCandidateScores(data: {
  candidateId: string;
  scores: CriterionScores;
  behaviouralScores: BehaviouralScores;
  notExamined?: string[];
  decision?: Decision | null;
  examinerNotes?: string;
  awardedRankId?: string | null;
}) {
  return toResult(async () => {
    const user = await requireGradingManager();
    if (
      !data ||
      typeof data !== "object" ||
      !data.scores ||
      typeof data.scores !== "object" ||
      !data.behaviouralScores ||
      typeof data.behaviouralScores !== "object"
    ) {
      throw new ActionError("Provide valid candidate marks.");
    }
    const notes =
      check(z.string().trim().max(5000, "Remarks must be 5,000 characters or fewer.").optional(), data.examinerNotes) || null;
    const notExamined = [...new Set(check(z.array(z.string().max(30)).max(9).optional(), data.notExamined) ?? [])];
    if (notExamined.some((id) => !OPTIONAL_CRITERIA.includes(id as GradingCriterionId))) {
      throw new ActionError("Only self-defence, sparring and breaking can be left out.");
    }
    const decision = check(decisionInput, data.decision) ?? null;

    const scores: CriterionScores = {};
    for (const criterion of GRADING_CRITERIA) {
      scores[criterion.id] = notExamined.includes(criterion.id)
        ? null
        : readMark(data.scores[criterion.id], criterion.label);
    }
    const behaviour: BehaviouralScores = {};
    for (const criterion of BEHAVIOURAL_CRITERIA) {
      behaviour[criterion.id] = readMark(data.behaviouralScores[criterion.id], criterion.label);
    }

    const actor = await actorFor(user);
    const saved = await db.transaction(async (tx) => {
      const { grading, candidate } = await lockCandidate(tx, data.candidateId, user);
      if (candidate.outcome === "absent" || candidate.outcome === "withdrawn") {
        throw new ActionError(
          "This candidate is marked absent or withdrawn. Reinstate them before entering marks."
        );
      }
      const panel = await loadGradingPanel(grading.id, tx);
      const promotion = panel?.candidates.find((c) => c.id === candidate.id)?.promotion;
      if (!promotion) throw new ActionError("This entry refers to a rank no longer on the ladder.");
      const award = data.awardedRankId || onlyAward(promotion);
      if (award && !awardChoices(promotion.from).some((rank) => rank.id === award)) {
        throw new ActionError(AWARD_NOT_HIGHER);
      }

      // With a head coach, each coach's behaviour marks are kept separately.
      const change = {
        ...technicalColumns(scores),
        ...(panel?.headCoach || user.role !== "coach" ? {} : behaviouralColumns(behaviour)),
        notExamined,
        decision,
        examinerNotes: notes,
        awardedRank: award,
      };
      const before = Object.fromEntries(
        Object.keys(change).map((key) => [key, candidate[key as keyof typeof change]])
      );
      await tx
        .update(gradingCandidates)
        .set({ ...change, examinedBy: user.id, examinedAt: new Date() })
        .where(eq(gradingCandidates.id, candidate.id));
      const result = await refreshResult(tx, candidate.id);
      if (decisionDiffers(result?.band ?? null, decision) && !notes) {
        throw new ActionError(DECISION_NEEDS_REMARK);
      }
      await markStarted(tx, grading);
      await record(tx, {
        gradingId: grading.id,
        candidateId: candidate.id,
        actor,
        action: "marks",
        summary: `Saved marks for ${candidate.name}${result?.percentage != null ? ` (${result.percentage}%${decision ? `, decided: ${OUTCOME_LABELS[result.outcome]}` : ""})` : " (not finished)"}`,
        details: { before, after: change },
      });
      return { outcome: result?.outcome ?? "pending", percentage: result?.percentage ?? null };
    });
    revalidateGrading();
    return saved;
  });
}

/**
 * Marks a candidate absent or withdrawn, or puts them back in. Any marks stay
 * on file, so a mis-click can be undone, but they do not count meanwhile.
 */
export async function setCandidateAttendance(
  candidateId: string,
  state: "absent" | "withdrawn" | "reinstate"
) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(z.enum(["absent", "withdrawn", "reinstate"]), state);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const { grading, candidate } = await lockCandidate(tx, candidateId, user);
      await tx
        .update(gradingCandidates)
        .set({ outcome: state === "reinstate" ? "pending" : state, totalScore: null })
        .where(eq(gradingCandidates.id, candidateId));
      if (state === "reinstate") {
        await refreshResult(tx, candidateId);
        if (candidate.outcome === "withdrawn") {
          await chargeGradingFee(tx, {
            gradingId: grading.id,
            title: grading.title,
            userId: candidate.userId,
            amount: grading.fee,
            parts: gradingFeeParts(candidate.fromRank, candidate.toBelt),
          });
        }
      }
      if (state === "withdrawn") {
        await voidGradingFee(tx, { gradingId: grading.id, userId: candidate.userId });
      }
      await record(tx, {
        gradingId: grading.id,
        candidateId,
        actor,
        action: state,
        summary: state === "reinstate" ? `Reinstated ${candidate.name}` : `${candidate.name} set as ${state}`,
      });
    });
    revalidateGrading();
    return {};
  });
}

// ---------------------------------------------------------------------------
// Approval and publishing
// ---------------------------------------------------------------------------

/** Finishes marking and locks it until a second person approves the results. */
async function submitGradingForApprovalCore(gradingId: string) {
  const user = await requireGradingManager();
  check(recordId, gradingId);
  const actor = await actorFor(user);
  await db.transaction(async (tx) => {
    await lockEditable(tx, gradingId);
    const panel = await loadGradingPanel(gradingId, tx);
    if (panel!.problems.length > 0) throw new ActionError(panel!.problems.join(" "));
    await tx
      .update(gradingEvents)
      .set({ submittedBy: user.id, submittedAt: new Date(), status: "in_progress" })
      .where(eq(gradingEvents.id, gradingId));
    await record(tx, {
      gradingId,
      actor,
      action: "submitted",
      summary: "Finished marking and sent the results for approval",
    });
  });
  revalidateGrading();
  return {};
}

export async function returnGradingForMarking(gradingId: string, reason: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, gradingId);
    reason = check(requiredReason, reason);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const grading = await lockGrading(tx, gradingId);
      if (grading.status !== "in_progress" || !grading.submittedAt) {
        throw new ActionError("This grading is not awaiting approval.");
      }
      await tx
        .update(gradingEvents)
        .set({ submittedBy: null, submittedAt: null })
        .where(eq(gradingEvents.id, gradingId));
      await record(tx, {
        gradingId,
        actor,
        action: "returned",
        summary: `Sent back for marking: ${reason}`,
      });
    });
    revalidateGrading();
    return {};
  });
}

/** Moves a member's profile to `rank`, remembering what it said before. */
async function applyPromotion(
  tx: Tx,
  candidate: { id: string; userId: string },
  rank: Rank,
  gradingDate: string
): Promise<boolean> {
  const [profile] = await tx
    .select({ beltGrade: memberProfiles.beltGrade, rankAttainedAt: memberProfiles.rankAttainedAt })
    .from(memberProfiles)
    .where(eq(memberProfiles.userId, candidate.userId))
    .for("update");
  // Never demote: the belt may have moved on through a later grading or a
  // manual correction. The result still stands on the grading record.
  if (!profile || resolveRank(profile.beltGrade).rank.order >= rank.order) return false;
  await tx
    .update(memberProfiles)
    .set({ beltGrade: beltGradeText(rank), rankAttainedAt: gradingDate })
    .where(eq(memberProfiles.userId, candidate.userId));
  await tx
    .update(gradingCandidates)
    .set({
      previousBeltGrade: profile.beltGrade,
      previousRankAttainedAt: profile.rankAttainedAt,
      promotionAppliedAt: new Date(),
    })
    .where(eq(gradingCandidates.id, candidate.id));
  return true;
}

/**
 * Approves a grading: freezes every report card, applies the promotions and
 * lets members see their results. It all happens or none of it does. The
 * approver must not be the person who sent it, nor one of the candidates.
 */
async function publishGradingCore(gradingId: string) {
  const user = await requireGradingManager();
  check(recordId, gradingId);
  const actor = await actorFor(user);

  const result = await db.transaction(async (tx) => {
    const grading = await lockGrading(tx, gradingId);
    if (grading.status === "published") throw new ActionError("This grading is already published");
    if (grading.status === "cancelled") throw new ActionError("This grading was cancelled");
    if (!grading.submittedAt) {
      throw new ActionError("Send the results for approval before publishing them.");
    }
    if (grading.submittedBy === user.id) {
      throw new ActionError("You sent these results, so another coach or admin has to approve them.");
    }
    const panel = (await loadGradingPanel(gradingId, tx))!;
    if (panel.candidates.some((c) => c.userId === user.id)) {
      throw new ActionError("You are a candidate in this grading, so someone else has to approve it.");
    }
    if (panel.problems.length > 0) throw new ActionError(panel.problems.join(" "));

    let promoted = 0;
    let awaitingCertificate = 0;
    for (const candidate of panel.candidates) {
      if (!candidate.sitting) continue;
      const passed = isPromoting(candidate.outcome);
      const rank = passed ? rankById(candidate.awardedRank) : null;
      await tx
        .update(gradingCandidates)
        .set({
          awardedRank: rank?.id ?? null,
          resultSheet: sheetForCandidate(panel, candidate, actor.name),
        })
        .where(eq(gradingCandidates.id, candidate.id));
      if (!rank) continue;
      // Kukkiwon/NTF certify Dan ranks, so the belt waits for their certificate.
      if (rank.externallyCertified && !candidate.externalCertificateNo) awaitingCertificate++;
      else if (await applyPromotion(tx, candidate, rank, grading.date)) promoted++;
    }

    const now = new Date();
    await tx
      .update(gradingEvents)
      .set({ status: "published", publishedBy: user.id, publishedAt: now })
      .where(eq(gradingEvents.id, gradingId));
    await tx
      .update(gradingExaminerInvites)
      .set({ revokedAt: now })
      .where(
        and(eq(gradingExaminerInvites.gradingId, gradingId), isNull(gradingExaminerInvites.revokedAt))
      );
    await record(tx, {
      gradingId,
      actor,
      action: "published",
      summary: `Approved and published. ${promoted} promoted${awaitingCertificate ? `, ${awaitingCertificate} awaiting a Dan certificate` : ""}.`,
    });
    return { promoted, awaitingCertificate, total: panel.candidates.length };
  });
  revalidateGrading();
  revalidatePath("/dashboard/coach/attendance");
  return result;
}

/**
 * Takes a published grading back for correction: hides the results, puts belts
 * back and reopens marking. It then goes through approval again.
 */
export async function reopenPublishedGrading(gradingId: string, reason: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, gradingId);
    reason = check(requiredReason, reason);
    const actor = await actorFor(user);
    const moved = await db.transaction(async (tx) => {
      const grading = await lockGrading(tx, gradingId);
      if (grading.status !== "published") throw new ActionError("This grading is not published.");
      const rows = await tx
        .select()
        .from(gradingCandidates)
        .where(eq(gradingCandidates.gradingId, gradingId));
      if (rows.some((row) => row.userId === user.id)) {
        throw new ActionError("You were graded here, so another coach or admin has to reopen it.");
      }
      const movedOn: string[] = [];
      for (const row of rows) {
        const rank = rankById(row.awardedRank);
        if (row.promotionAppliedAt && rank) {
          const restored = await tx
            .update(memberProfiles)
            .set({ beltGrade: row.previousBeltGrade, rankAttainedAt: row.previousRankAttainedAt })
            .where(
              and(
                eq(memberProfiles.userId, row.userId),
                eq(memberProfiles.beltGrade, beltGradeText(rank))
              )
            )
            .returning({ id: memberProfiles.id });
          // Their belt has changed since, so it is left for a person to sort out.
          if (restored.length === 0) movedOn.push((await findCandidate(tx, row.id)).name);
        }
        await tx
          .update(gradingCandidates)
          .set({
            resultSheet: null,
            promotionAppliedAt: null,
            previousBeltGrade: null,
            previousRankAttainedAt: null,
          })
          .where(eq(gradingCandidates.id, row.id));
      }
      await tx
        .update(gradingEvents)
        .set({
          status: "in_progress",
          publishedBy: null,
          publishedAt: null,
          submittedBy: null,
          submittedAt: null,
        })
        .where(eq(gradingEvents.id, gradingId));
      await tx
        .update(gradingExaminerInvites)
        .set({ revokedAt: null })
        .where(
          and(eq(gradingExaminerInvites.gradingId, gradingId), isNull(gradingExaminerInvites.removedAt))
        );
      await record(tx, {
        gradingId,
        actor,
        action: "reopened",
        summary: `Reopened for correction: ${reason}${movedOn.length ? `. Belts not put back because they changed since: ${movedOn.join(", ")}` : ""}`,
      });
      return movedOn;
    });
    revalidateGrading();
    return { beltsNotRestored: moved };
  });
}

/** Records the Kukkiwon/NTF certificate for a Dan rank, which makes it official. */
export async function recordDanCertificate(candidateId: string, certificateNo: string) {
  return toResult(async () => {
    const user = await requireGradingManager();
    check(recordId, candidateId);
    certificateNo = check(z.string().trim().min(3, "Enter the certificate number.").max(100), certificateNo);
    const actor = await actorFor(user);
    await db.transaction(async (tx) => {
      const { gradingId } = await findCandidate(tx, candidateId);
      const grading = await lockGrading(tx, gradingId);
      const candidate = await findCandidate(tx, candidateId);
      const rank = rankById(candidate.awardedRank);
      if (candidate.userId === user.id) {
        throw new ActionError("You cannot certify your own rank. Ask another coach or admin.");
      }
      if (grading.status !== "published" || !isPromoting(candidate.outcome) || !rank?.externallyCertified) {
        throw new ActionError("Only a published Dan result can be certified.");
      }
      if (candidate.externalCertificateNo) {
        throw new ActionError("A certificate is already recorded for this result.");
      }
      await tx
        .update(gradingCandidates)
        .set({ externalCertificateNo: certificateNo })
        .where(eq(gradingCandidates.id, candidateId));
      await applyPromotion(tx, candidate, rank, grading.date);
      await record(tx, {
        gradingId,
        candidateId,
        actor,
        action: "certified",
        summary: `Recorded certificate ${certificateNo} for ${candidate.name}: ${rankLabel(rank)}`,
      });
    });
    revalidateGrading();
    return {};
  });
}

/**
 * How a rank is written into `memberProfiles.beltGrade`, which is free text
 * shared with registration and settings. `resolveRank` reads this back, so the
 * format has to stay something it can parse.
 */
function beltGradeText(rank: Rank): string {
  return `${rank.belt} ${rank.grade}`;
}

export async function acceptGradingRequest(...args: Parameters<typeof acceptGradingRequestCore>) {
  const result = await toResult(() => acceptGradingRequestCore(...args));
  await afterAccountAction("acceptGradingRequest", args, result);
  return result;
}

export async function declineGradingRequest(...args: Parameters<typeof declineGradingRequestCore>) {
  const result = await toResult(() => declineGradingRequestCore(...args));
  await afterAccountAction("declineGradingRequest", args, result);
  return result;
}

export async function submitGradingForApproval(gradingId: string) {
  const result = await toResult(() => submitGradingForApprovalCore(gradingId));
  await afterAccountAction("submitGradingForApproval", [gradingId], result);
  return result;
}

export async function publishGrading(gradingId: string) {
  const result = await toResult(() => publishGradingCore(gradingId));
  await afterAccountAction("publishGrading", [gradingId], result);
  return result;
}
