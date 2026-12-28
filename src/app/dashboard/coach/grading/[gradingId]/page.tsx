import { recordIdFromSlug } from "@/lib/record-slug";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { MEMBER_ROLES } from "@/lib/roles";
import { db } from "@/db";
import { users, memberProfiles, dues, gradingHistory } from "@/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  awardChoices,
  gradingOptions,
  gradingStage,
  isPromoting,
  rankById,
  rankLabel,
  rankLabelWithStripe,
  resolveRank,
  suggestedAttendanceMark,
  targetLabel,
  GRADING_STATUS_LABELS,
  GRADING_STATUS_STYLES,
} from "@/lib/grading";
import { getGradingWindow, loadGradingPanel, NOT_A_GRADING_FEE } from "@/lib/grading-data";
import { attendanceStatsByUser } from "@/lib/attendance-data";
import { describeAttendance } from "@/lib/attendance";
import { technicalScores } from "@/lib/report-card";
import { AddCandidateForm } from "./add-candidate-form";
import { CandidateScoring, type PanelCandidate } from "./candidate-scoring";
import { ResultsControl } from "./results-control";
import { GradingFeeControl } from "./grading-fee-control";
import { ExternalExaminerInviteForm } from "./external-examiner-invite-form";
import { ExaminerRoster } from "./examiner-roster";
import { HeadCoachPicker } from "./head-coach-picker";

export default async function GradingPanelPage({
  params,
}: {
  params: Promise<{ gradingId: string }>;
}) {
  const viewer = await requireRole(["coach", "admin"]);
  const { gradingId: slug } = await params;
  const gradingId = recordIdFromSlug(slug);
  if (!gradingId) notFound();

  const panel = await loadGradingPanel(gradingId);
  if (!panel) notFound();
  const { grading, examiners, charges } = panel;
  const coachOptions = (
    await db
      .select({ id: users.id, name: memberProfiles.fullName, email: users.email })
      .from(users)
      .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
      .where(and(eq(users.role, "coach"), eq(users.status, "active")))
  ).map((coach) => ({ id: coach.id, name: coach.name ?? coach.email }));
  const stage = gradingStage(grading.status, grading.submittedAt);
  const readOnly = stage !== "scheduled" && stage !== "in_progress";

  const [{ state: windowState }, roster, duesRows, attendanceByUser, history, [submitter]] =
    await Promise.all([
      getGradingWindow(),
      readOnly
        ? []
        : db
            .select({
              id: users.id,
              email: users.email,
              status: users.status,
              joinedAt: users.createdAt,
              fullName: memberProfiles.fullName,
              beltGrade: memberProfiles.beltGrade,
              rankAttainedAt: memberProfiles.rankAttainedAt,
            })
            .from(users)
            .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
            .where(inArray(users.role, [...MEMBER_ROLES])),
      readOnly
        ? []
        : db
            .select({
              userId: dues.userId,
              outstanding: sql<number>`count(${dues.id})`.mapWith(Number),
            })
            .from(dues)
            .where(and(eq(dues.paid, false), NOT_A_GRADING_FEE))
            .groupBy(dues.userId),
      attendanceStatsByUser(),
      db
        .select()
        .from(gradingHistory)
        .where(eq(gradingHistory.gradingId, gradingId))
        .orderBy(desc(gradingHistory.createdAt))
        .limit(200),
      grading.submittedBy
        ? db
            .select({ name: memberProfiles.fullName })
            .from(memberProfiles)
            .where(eq(memberProfiles.userId, grading.submittedBy))
        : [],
    ]);

  const outstandingByUser = new Map(duesRows.map((d) => [d.userId, d.outstanding]));
  const enteredIds = new Set(panel.candidates.map((c) => c.userId));
  const nameByUser = new Map(panel.candidates.map((c) => [c.userId, c.name]));
  const feePaidCount = charges.filter((c) => c.paid).length;

  // Everyone not already entered, with their options judged as at the grading
  // date rather than today - a candidate entered in advance still has to clear
  // time-in-grade by the day they are examined.
  const available = roster
    .filter((m) => !enteredIds.has(m.id) && m.id !== viewer.id)
    .map((m) => {
      const resolved = resolveRank(m.beltGrade);
      const stats = attendanceByUser.get(m.id);

      return {
        id: m.id,
        name: m.fullName ?? m.email,
        currentRank: rankLabel(resolved.rank),
        rankInferred: resolved.inferred,
        options: gradingOptions({
          currentRank: resolved.rank,
          status: m.status,
          sessionsRecorded: stats?.total ?? 0,
          attendancePct: stats?.pct ?? null,
          attendanceCountsFrom: stats?.countsFrom,
          outstandingDues: outstandingByUser.get(m.id) ?? 0,
          rankAttainedAt: m.rankAttainedAt,
          joinedAt: m.joinedAt,
          asOf: new Date(grading.date),
        }).map((o) => ({
          targetBeltId: o.target.id,
          targetLabel: targetLabel(resolved.rank, o.target),
          isDouble: o.isDouble,
          eligible: o.eligible,
          blockers: o.blockers.map((b) => b.message),
        })),
      };
    })
    .filter((m) => m.options.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));

  const candidates = panel.candidates.map((c): PanelCandidate => {
    const stats = attendanceByUser.get(c.userId);
    const awarded = rankById(c.awardedRank);
    const scores = technicalScores(c);
    // With a head coach, the form holds the viewer's own marks; otherwise the club's single set.
    const mine = c.behaviourMarks.find((mark) => mark.coachId === viewer.id);
    const behaviour = panel.headCoach ? (mine?.scores ?? {}) : c.behaviour;
    return {
      id: c.id,
      name: c.name,
      fromLabel: c.from ? rankLabelWithStripe(c.from) : c.fromRank,
      toLabel: c.from && c.to ? targetLabel(c.from, c.to) : c.toBelt,
      poomsae: c.promotion?.requiredPoomsae ?? [],
      awardChoices: c.promotion ? awardChoices(c.promotion.from).map((rank) => rank.id) : [],
      onlyAward: c.promotion?.awardable.length === 1 ? c.promotion.awardable[0].id : null,
      externallyCertified: awarded?.externallyCertified ?? false,
      valid: c.promotion !== null,
      isDouble: c.promotion?.isDouble ?? false,
      outcome: c.outcome,
      awardedRankId: c.awardedRank,
      awardedLabel: awarded && isPromoting(c.outcome) ? rankLabelWithStripe(awarded) : null,
      notes: c.examinerNotes ?? "",
      decision: c.decision,
      overrideReason: c.eligibilityOverrideReason,
      feeOwing: c.charge !== null && !c.charge.paid,
      feeNote: c.feeNote,
      certificateNo: c.externalCertificateNo,
      attendance: {
        label: stats ? describeAttendance(stats) : "no sessions recorded",
        suggested: suggestedAttendanceMark(stats?.pct ?? null),
      },
      notExamined: c.notExamined,
      scores,
      behaviouralScores: behaviour,
      headCoach: panel.headCoach,
      viewerId: viewer.id,
      viewerIsCoach: viewer.role === "coach",
      behaviourMarks: c.behaviourMarks.map((mark) => ({
        coachId: mark.coachId,
        coachName: mark.coachName,
        isHead: mark.isHead,
        scores: mark.scores,
      })),
      examinerMarks: c.examinerMarks.map((mark) => ({
        id: mark.id,
        examinerName: mark.examinerName,
        submittedAt: mark.submittedAt.toISOString(),
        notes: mark.notes,
        locked: mark.locked,
        scores: mark.scores,
      })),
      hasMarks:
        c.examinerMarks.length > 0 ||
        [...Object.values(scores), ...Object.values(behaviour)].some((mark) => mark !== null),
      isSelf: c.userId === viewer.id,
    };
  });
  const passing = panel.candidates.filter((c) => isPromoting(c.outcome)).length;
  const now = new Date();

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <Link
          href="/dashboard/coach/grading"
          className="text-xs font-medium text-brand-red hover:underline"
        >
          &larr; All gradings
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="ui-title">{grading.title}</h1>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${GRADING_STATUS_STYLES[stage]}`}
          >
            {GRADING_STATUS_LABELS[stage]}
          </span>
        </div>
        <p className="text-sm text-zinc-500">
          {grading.date}
          {grading.location && ` · ${grading.location}`}
        </p>
        {grading.notes && <p className="mt-2 text-sm text-zinc-600">{grading.notes}</p>}
      </div>

      <div className="ui-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-brand-black">Grading Fee</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Charged to each candidate when they are entered, and settled through the
              normal payments flow.
            </p>
          </div>
          <GradingFeeControl gradingId={gradingId} fee={grading.fee} readOnly={readOnly} />
        </div>

        {charges.length > 0 && (
          <div className="mt-4">
            <div className="text-xs font-medium text-zinc-500">
              {feePaidCount} of {charges.length} paid
            </div>
            <ul className="mt-2 divide-y divide-(--ui-line) text-sm">
              {charges.map((c) => (
                <li
                  key={c.userId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span className="text-brand-black">{nameByUser.get(c.userId) ?? "Former candidate"}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500">
                      NGN {Number(c.amount).toLocaleString()}
                    </span>
                    {c.paid ? (
                      <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                        Paid{c.receiptNo ? " \u00b7 " + c.receiptNo : ""}
                      </span>
                    ) : c.paymentClaimed ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        Claimed, awaiting Treasurer
                      </span>
                    ) : (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
                        Unpaid
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>


      {grading.status === "cancelled" && (
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
          This grading was cancelled. No promotions were applied.
        </div>
      )}

      <ResultsControl
        gradingId={gradingId}
        stage={stage}
        problems={panel.problems}
        passing={passing}
        submittedByName={submitter?.name ?? null}
        canApprove={grading.submittedBy !== viewer.id && !enteredIds.has(viewer.id)}
        canReopen={!enteredIds.has(viewer.id)}
      />

      <HeadCoachPicker
        gradingId={gradingId}
        current={panel.headCoach}
        coaches={coachOptions}
        readOnly={readOnly}
      />

      {!readOnly && <ExternalExaminerInviteForm gradingId={gradingId} />}
      <ExaminerRoster
        gradingId={gradingId}
        readOnly={readOnly}
        examiners={examiners.map((examiner) => ({
          id: examiner.id,
          name: examiner.examinerName,
          email: examiner.examinerEmail,
          isChief: examiner.isChiefExaminer,
          expired: examiner.expiresAt <= now,
          marksSubmitted: panel.candidates.filter((c) =>
            c.examinerMarks.some((mark) => mark.inviteId === examiner.id && mark.locked)
          ).length,
        }))}
      />

      {!readOnly && (
        <div className="ui-card p-6">
          <h2 className="text-lg font-semibold tracking-tight text-brand-black">Enter Candidates</h2>
          {windowState.open ? (
            <>
              <p className="mt-1 text-sm text-zinc-500">
                Choose what they are testing for. Someone who does not meet the requirements can
                still go in, but you have to say why.
              </p>
              <AddCandidateForm gradingId={gradingId} members={available} />
            </>
          ) : (
            <p className="mt-2 text-sm text-zinc-500">
              {windowState.label} Candidates can only be entered while a grading period is
              open. Marking and publishing still work.
            </p>
          )}
        </div>
      )}

      <div className="ui-card p-6">
        <h2 className="text-lg font-semibold tracking-tight text-brand-black">
          Candidates ({candidates.length})
        </h2>

        {candidates.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            Nobody has been entered for this grading yet.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {candidates.map((c) => (
              <CandidateScoring
                key={c.id}
                candidate={c}
                readOnly={readOnly}
                published={stage === "published"}
                approving={stage === "submitted" && grading.submittedBy !== viewer.id}
              />
            ))}
          </div>
        )}
      </div>

      {history.length > 0 && (
        <details className="ui-card p-6">
          <summary className="cursor-pointer text-lg font-semibold tracking-tight text-brand-black">
            History
          </summary>
          <ul className="mt-4 divide-y divide-(--ui-line) text-sm">
            {history.map((entry) => (
              <li key={entry.id} className="py-2">
                <div className="text-brand-black">{entry.summary}</div>
                <div className="text-xs text-zinc-500">
                  {entry.actorName} ·{" "}
                  {entry.createdAt.toLocaleString("en-NG", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Africa/Lagos",
                  })}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
