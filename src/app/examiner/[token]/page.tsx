import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  gradingCandidates,
  gradingEvents,
  gradingExaminerInvites,
  gradingExaminerMarks,
  memberProfiles,
  users,
} from "@/db/schema";
import {
  beltById,
  buildPromotion,
  criteriaFor,
  rankById,
  rankLabel,
  canPromoteTo,
  targetLabel,
} from "@/lib/grading";
import { technicalScores } from "@/lib/report-card";
import { hashToken } from "@/lib/tokens";
import { capabilityTokenFromSlug } from "@/lib/record-slug";
import { ExaminerCandidateWorkspace } from "./examiner-candidate-workspace";

export const metadata: Metadata = {
  title: "External Grading Examiner",
  robots: { index: false, follow: false },
};

export default async function ExternalExaminerPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: slug } = await params;
  const token = capabilityTokenFromSlug(slug);
  if (!token) notFound();

  const [invite] = await db
    .select({
      id: gradingExaminerInvites.id,
      gradingId: gradingExaminerInvites.gradingId,
      examinerName: gradingExaminerInvites.examinerName,
      examinerEmail: gradingExaminerInvites.examinerEmail,
      expiresAt: gradingExaminerInvites.expiresAt,
      gradingTitle: gradingEvents.title,
      gradingDate: gradingEvents.date,
      gradingLocation: gradingEvents.location,
      gradingStatus: gradingEvents.status,
      gradingSubmittedAt: gradingEvents.submittedAt,
    })
    .from(gradingExaminerInvites)
    .innerJoin(gradingEvents, eq(gradingEvents.id, gradingExaminerInvites.gradingId))
    .where(
      and(
        eq(gradingExaminerInvites.tokenHash, hashToken(token)),
        isNull(gradingExaminerInvites.revokedAt),
        gt(gradingExaminerInvites.expiresAt, new Date())
      )
    )
    .limit(1);

  if (
    !invite ||
    invite.expiresAt <= new Date() ||
    invite.gradingStatus === "published" ||
    invite.gradingStatus === "cancelled"
  ) {
    notFound();
  }

  const [candidates, examinerMarks] = await Promise.all([
    db
      .select({
        id: gradingCandidates.id,
        fromRank: gradingCandidates.fromRank,
        toBelt: gradingCandidates.toBelt,
        notExamined: gradingCandidates.notExamined,
        outcome: gradingCandidates.outcome,
        fullName: memberProfiles.fullName,
      })
      .from(gradingCandidates)
      .innerJoin(users, eq(users.id, gradingCandidates.userId))
      .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
      .where(eq(gradingCandidates.gradingId, invite.gradingId)),
    db
      .select({
        candidateId: gradingExaminerMarks.candidateId,
        scorePoomsae: gradingExaminerMarks.scorePoomsae,
        scoreKyorugi: gradingExaminerMarks.scoreKyorugi,
        scoreKyukpa: gradingExaminerMarks.scoreKyukpa,
        scoreHoshinsul: gradingExaminerMarks.scoreHoshinsul,
        scoreTheory: gradingExaminerMarks.scoreTheory,
        scoreHandTechniques: gradingExaminerMarks.scoreHandTechniques,
        scoreKicks: gradingExaminerMarks.scoreKicks,
        scoreStances: gradingExaminerMarks.scoreStances,
        scoreCombinations: gradingExaminerMarks.scoreCombinations,
        notes: gradingExaminerMarks.notes,
        submittedAt: gradingExaminerMarks.submittedAt,
        locked: gradingExaminerMarks.locked,
      })
      .from(gradingExaminerMarks)
      .where(eq(gradingExaminerMarks.inviteId, invite.id)),
  ]);

  const marksByCandidate = new Map(examinerMarks.map((row) => [row.candidateId, row] as const));
  const forms = candidates.map((candidate) => {
    const from = rankById(candidate.fromRank);
    const to = beltById(candidate.toBelt);
    if (!from || !to || !canPromoteTo(from, to)) return null;
    const promotion = buildPromotion(from, to);
    const marks = marksByCandidate.get(candidate.id);
    return {
      id: candidate.id,
      name: candidate.fullName ?? "Candidate",
      fromLabel: rankLabel(from),
      toLabel: targetLabel(from, to),
      requiredPoomsae: promotion.requiredPoomsae,
      criteria: criteriaFor(candidate.notExamined),
      initialScores: marks ? technicalScores(marks) : {},
      initialNotes: marks?.notes ?? null,
      submittedAt: marks?.submittedAt.toISOString() ?? null,
      locked: marks?.locked ?? false,
      closed: invite.gradingSubmittedAt !== null,
      disabled: candidate.outcome === "absent" || candidate.outcome === "withdrawn",
    };
  });

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="ui-card p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-red">
            External examiner access
          </p>
          <h1 className="ui-stat-value mt-1">{invite.gradingTitle}</h1>
          <p className="mt-1 text-sm text-zinc-600">
            {invite.gradingDate}
            {invite.gradingLocation && ` · ${invite.gradingLocation}`}
          </p>
          <p className="mt-4 text-sm text-zinc-600">
            Welcome, {invite.examinerName}. Choose the candidate you are examining, or open
            several score sheets together. You can filter the list by the belt candidates are
            attempting. Your marks count equally with the club’s, and are final once submitted.
          </p>
          <p className="mt-2 text-xs text-zinc-500">
            This event-only link expires {invite.expiresAt.toLocaleString()}.
          </p>
        </header>

        {forms.length === 0 ? (
          <div className="ui-card p-6 text-sm text-zinc-500">
            No candidates have been entered for this grading yet.
          </div>
        ) : (
          <ExaminerCandidateWorkspace token={token} candidates={forms.filter((form): form is NonNullable<typeof form> => form !== null)} />
        )}
      </div>
    </main>
  );
}
