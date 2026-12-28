import "server-only";

import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  users,
  memberProfiles,
  dues,
  gradingCandidates,
  gradingEvents,
  gradingExaminerInvites,
  gradingExaminerMarks,
  gradingBehaviourMarks,
  gradingWindows,
} from "@/db/schema";
import {
  awardChoices,
  buildPromotion,
  beltById,
  canPromoteTo,
  computeResult,
  criteriaFor,
  decisionDiffers,
  gradingWindowState,
  isPromoting,
  rankById,
  resolveRank,
  type EligibilityInput,
  type GradingWindowState,
} from "@/lib/grading";
import { attendanceStatsFor } from "@/lib/attendance-data";
import type { AttendanceStats } from "@/lib/attendance";
import { memberAge } from "@/lib/members";


import {
  behaviouralScores,
  resolveBehaviour,
  buildReportSheet,
  technicalScores,
  type ReportSheet,
} from "@/lib/report-card";

export type GradingClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Ordinary dues only. A grading's own fee is checked before results go out. */
export const NOT_A_GRADING_FEE = and(isNull(dues.gradingId), isNull(dues.gradingRequestId));

// Read helpers shared by the grading pages and the grading server actions.
//
// These deliberately live outside the `"use server"` action file: every export
// of such a file becomes a POST-callable endpoint, and a reader that takes an
// arbitrary user id has no business being one. Callers here are already inside
// a page or an action that has checked the caller's role.

export type EligibilityContext = Omit<EligibilityInput, "target"> & {
  fullName: string;
  rankInferred: boolean;
  /** Full attendance breakdown, including what was excluded and why. */
  attendance?: AttendanceStats;
};

/** The most recent grading window and where it stands today. */
export async function getGradingWindow(): Promise<{
  state: GradingWindowState;
  note: string | null;
}> {
  const [window] = await db
    .select()
    .from(gradingWindows)
    .orderBy(desc(gradingWindows.openedAt))
    .limit(1);

  return {
    state: gradingWindowState(window ?? null),
    note: window?.note ?? null,
  };
}

/**
 * Gathers everything `checkEligibility` needs for one member: their rank as
 * recorded, their attendance, and unpaid dues.
 *
 * Attendance comes from `@/lib/attendance-data`, which excludes sessions held
 * before the member joined and sessions inside approved leave - see the rules
 * in `@/lib/attendance`.
 *
 * Always read fresh rather than trusted from a form, so a candidate cannot be
 * entered on stale numbers.
 */
export async function loadEligibilityContext(
  userId: string
): Promise<EligibilityContext | null> {
  const [member] = await db
    .select({
      status: users.status,
      joinedAt: users.createdAt,
      fullName: memberProfiles.fullName,
      email: users.email,
      beltGrade: memberProfiles.beltGrade,
      rankAttainedAt: memberProfiles.rankAttainedAt,
    })
    .from(users)
    .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);

  if (!member) return null;

  const [stats, [duesRow]] = await Promise.all([
    attendanceStatsFor(userId),
    db
      .select({ outstanding: sql<number>`count(${dues.id})`.mapWith(Number) })
      .from(dues)
      .where(and(eq(dues.userId, userId), eq(dues.paid, false), NOT_A_GRADING_FEE)),
  ]);

  const resolved = resolveRank(member.beltGrade);

  return {
    fullName: member.fullName ?? member.email,
    currentRank: resolved.rank,
    rankInferred: resolved.inferred,
    status: member.status,
    sessionsRecorded: stats?.total ?? 0,
    attendancePct: stats?.pct ?? null,
    attendanceCountsFrom: stats?.countsFrom,
    attendance: stats ?? undefined,
    outstandingDues: duesRow?.outstanding ?? 0,
    rankAttainedAt: member.rankAttainedAt,
    joinedAt: member.joinedAt,
  };
}

/**
 * Everything on one grading: candidates with their worked-out results, the
 * examiners still on the panel, fees, and what stops it going out. The panel
 * page and the approval and publishing actions all read this, so what a coach
 * is told matches what is enforced.
 */
export async function loadGradingPanel(gradingId: string, client: GradingClient = db) {
  const [grading] = await client
    .select()
    .from(gradingEvents)
    .where(eq(gradingEvents.id, gradingId))
    .limit(1);
  if (!grading) return null;

  const rows = await client
    .select({
      candidate: gradingCandidates,
      fullName: memberProfiles.fullName,
      dob: memberProfiles.dob,
      email: users.email,
    })
    .from(gradingCandidates)
    .innerJoin(users, eq(users.id, gradingCandidates.userId))
    .leftJoin(memberProfiles, eq(memberProfiles.userId, gradingCandidates.userId))
    .where(eq(gradingCandidates.gradingId, gradingId));
  const examiners = await client
    .select()
    .from(gradingExaminerInvites)
    .where(
      and(eq(gradingExaminerInvites.gradingId, gradingId), isNull(gradingExaminerInvites.removedAt))
    )
    .orderBy(asc(gradingExaminerInvites.createdAt));
  const marks = await client
    .select({ mark: gradingExaminerMarks, invite: gradingExaminerInvites })
    .from(gradingExaminerMarks)
    .innerJoin(gradingExaminerInvites, eq(gradingExaminerInvites.id, gradingExaminerMarks.inviteId))
    .where(
      and(eq(gradingExaminerInvites.gradingId, gradingId), isNull(gradingExaminerInvites.removedAt))
    )
    .orderBy(asc(gradingExaminerMarks.submittedAt));
  const charges = await client
    .select({
      id: dues.id,
      userId: dues.userId,
      amount: dues.amount,
      paid: dues.paid,
      paymentClaimed: dues.paymentClaimed,
      receiptNo: dues.receiptNo,
    })
    .from(dues)
    .where(eq(dues.gradingId, gradingId));

  const chief = examiners.find((examiner) => examiner.isChiefExaminer);
  const coachMarks = await client
    .select({
      mark: gradingBehaviourMarks,
      coachName: memberProfiles.fullName,
      coachEmail: users.email,
    })
    .from(gradingBehaviourMarks)
    .innerJoin(gradingCandidates, eq(gradingCandidates.id, gradingBehaviourMarks.candidateId))
    .innerJoin(users, eq(users.id, gradingBehaviourMarks.coachId))
    .leftJoin(memberProfiles, eq(memberProfiles.userId, gradingBehaviourMarks.coachId))
    .where(eq(gradingCandidates.gradingId, gradingId));
  const headCoach = grading.headCoachId
    ? await client
        .select({ id: users.id, name: memberProfiles.fullName, email: users.email })
        .from(users)
        .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
        .where(eq(users.id, grading.headCoachId))
        .then(([row]) => (row ? { id: row.id, name: row.name ?? row.email } : null))
    : null;

  const candidates = rows
    .map(({ candidate, fullName, dob, email }) => {
      const from = rankById(candidate.fromRank);
      const to = beltById(candidate.toBelt);
      const promotion = from && to && canPromoteTo(from, to) ? buildPromotion(from, to) : null;
      const examinerMarks = marks
        .filter(({ mark }) => mark.candidateId === candidate.id)
        .map(({ mark, invite }) => ({
          id: mark.id,
          inviteId: invite.id,
          examinerName: invite.examinerName,
          submittedAt: mark.submittedAt,
          notes: mark.notes,
          locked: mark.locked,
          scores: technicalScores(mark),
        }));
      // Behaviour is marked by coaches: the head coach's marks averaged with the rest.
      const behaviourMarks = coachMarks
        .filter(({ mark }) => mark.candidateId === candidate.id)
        .map(({ mark, coachName, coachEmail }) => ({
          ...mark,
          coachName: coachName ?? coachEmail,
          isHead: mark.coachId === grading.headCoachId,
          scores: behaviouralScores(mark),
        }));
      const { head: behaviour, others: otherCoaches } = resolveBehaviour({
        headCoachId: grading.headCoachId,
        own: candidate,
        marks: behaviourMarks,
      });
      const result = computeResult({
        scores: technicalScores(candidate),
        behaviouralScores: behaviour,
        coachBehaviour: otherCoaches,
        notExamined: candidate.notExamined,
        examinerScores: examinerMarks.map((mark) => mark.scores),
      });
      return {
        ...candidate,
        name: fullName ?? email,
        age: memberAge(dob, grading.date),
        from,
        to,
        promotion,
        examinerMarks,
        behaviour,
        behaviourMarks,
        otherCoaches,
        result,
        charge: charges.find((charge) => charge.userId === candidate.userId) ?? null,
        sitting: candidate.outcome !== "absent" && candidate.outcome !== "withdrawn",
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return { grading, candidates, examiners, chief, headCoach, charges, problems: findProblems() };

  function findProblems(): string[] {
    const problems: string[] = [];
    const sitting = candidates.filter((c) => c.sitting);
    if (sitting.length === 0) {
      problems.push("Nobody is sitting this grading.");
      return problems;
    }
    if (examiners.length > 0 && !chief) problems.push("Choose the chief examiner.");
    for (const c of sitting) {
      if (!c.promotion) {
        problems.push(`${c.name}: the rank entered for is no longer valid. Remove and re-enter them.`);
        continue;
      }
      if (c.result.missing.length > 0) {
        problems.push(`${c.name}: marks missing for ${c.result.missing.join(", ")}.`);
      } else if (
        isPromoting(c.outcome) &&
        !awardChoices(c.promotion.from).some((rank) => rank.id === c.awardedRank)
      ) {
        problems.push(`${c.name}: choose the geup to award.`);
      }
      if (decisionDiffers(c.result.band, c.decision) && !c.examinerNotes) {
        problems.push(`${c.name}: the decision goes against the marks, so say why in the remarks.`);
      }
      for (const examiner of examiners) {
        const mark = c.examinerMarks.find((m) => m.inviteId === examiner.id);
        const complete =
          mark?.locked &&
          criteriaFor(c.notExamined).every((criterion) => mark.scores[criterion.id] !== null);
        if (!complete) problems.push(`${c.name}: waiting for ${examiner.examinerName}'s marks.`);
      }
      if (headCoach && !c.behaviourMarks.some((mark) => mark.isHead)) {
        problems.push(`${c.name}: waiting for ${headCoach.name}'s behavioural marks.`);
      }
      if (c.charge && !c.charge.paid && !c.feeNote) {
        problems.push(
          c.charge.paymentClaimed
            ? `${c.name}: the Treasurer has not confirmed the grading fee.`
            : `${c.name}: the grading fee is unpaid.`
        );
      }
    }
    return problems;
  }
}

export type GradingPanel = NonNullable<Awaited<ReturnType<typeof loadGradingPanel>>>;

export function sheetForCandidate(
  panel: GradingPanel,
  candidate: GradingPanel["candidates"][number],
  approver: string | null
): ReportSheet {
  return buildReportSheet({
    ...candidate,
    examinerScores: candidate.examinerMarks.map((mark) => mark.scores),
    behaviour: candidate.behaviour,
    coachBehaviour: candidate.otherCoaches,
    // With no outside panel, the coach or admin who approves signs as chief.
    chiefExaminer: panel.chief?.examinerName ?? approver,
    gradingTitle: panel.grading.title,
    gradingDate: panel.grading.date,
  });
}

/**
 * One published report card. Gradings published before cards were kept are
 * rebuilt from the marks on file.
 */
export async function loadReportCard(candidateId: string) {
  const [row] = await db
    .select({
      gradingId: gradingCandidates.gradingId,
      userId: gradingCandidates.userId,
      outcome: gradingCandidates.outcome,
      sheet: gradingCandidates.resultSheet,
      status: gradingEvents.status,
    })
    .from(gradingCandidates)
    .innerJoin(gradingEvents, eq(gradingEvents.id, gradingCandidates.gradingId))
    .where(eq(gradingCandidates.id, candidateId))
    .limit(1);
  if (!row || row.status !== "published") return null;
  if (row.outcome === "absent" || row.outcome === "withdrawn" || row.outcome === "pending") return null;
  if (row.sheet) return { userId: row.userId, sheet: row.sheet };

  const panel = await loadGradingPanel(row.gradingId);
  const candidate = panel?.candidates.find((c) => c.id === candidateId);
  return panel && candidate
    ? { userId: row.userId, sheet: sheetForCandidate(panel, candidate, null) }
    : null;
}

/** The earliest promotion this member has not been congratulated on yet. */
export async function pendingCelebration(userId: string) {
  const [row] = await db
    .select({
      id: gradingCandidates.id,
      previousBeltGrade: gradingCandidates.previousBeltGrade,
      awardedRank: gradingCandidates.awardedRank,
      outcome: gradingCandidates.outcome,
      gradingTitle: gradingEvents.title,
    })
    .from(gradingCandidates)
    .innerJoin(gradingEvents, eq(gradingEvents.id, gradingCandidates.gradingId))
    .where(
      and(
        eq(gradingCandidates.userId, userId),
        eq(gradingEvents.status, "published"),
        isNotNull(gradingCandidates.promotionAppliedAt),
        isNotNull(gradingCandidates.awardedRank),
        sql`${gradingCandidates.celebratedRank} is distinct from ${gradingCandidates.awardedRank}`
      )
    )
    .orderBy(asc(gradingCandidates.promotionAppliedAt))
    .limit(1);
  const to = rankById(row?.awardedRank);
  if (!row || !to) return null;
  return {
    id: row.id,
    fromRankId: resolveRank(row.previousBeltGrade).rank.id,
    toRankId: to.id,
    trial: row.outcome === "trial_pass",
    gradingTitle: row.gradingTitle,
  };
}
