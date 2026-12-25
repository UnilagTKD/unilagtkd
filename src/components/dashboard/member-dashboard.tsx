import { requireRole } from "@/lib/session";
import { db } from "@/db";
import Link from "next/link";
import { memberProfiles, dues, subCommittees, users } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ATTENDANCE_THRESHOLDS, BANK_DETAILS } from "@/lib/constants";
import { attendanceHistoryFor, attendanceStatsFor } from "@/lib/attendance-data";
import { explainExclusions, isProvisional } from "@/lib/attendance";
import { memberPhoto, memberPhotoReference } from "@/lib/member-photo";
import { ClaimPaymentButton } from "./claim-payment-button";
import { naira } from "@/lib/currency";
import { beltOf, monthsBetween, rankLabel, resolveRank, seniorityOf } from "@/lib/grading";
import { CopyButton } from "@/components/copy-button";
import { AttendanceRing } from "@/components/portal/attendance-ring";
import { BeltHero } from "@/components/portal/belt-hero";
import { BeltPath } from "@/components/portal/belt-path";
import { PillTabs } from "@/components/portal/pill-tabs";

export async function MemberDashboard({
  role,
  title,
  showSubCommittee = true,
}: {
  role: "student" | "alumni" | "coach";
  title: string;
  showSubCommittee?: boolean;
}) {
  // Exco officers are members too - their office only adds a dashboard, it does
  // not take their student one away.
  const user = await requireRole(role === "student" ? ["student", "exco"] : [role]);

  const [[profile], attendanceRows, stats, duesRows] = await Promise.all([
    db
      .select({
        fullName: memberProfiles.fullName,
        avatarUrl: memberPhotoReference(memberProfiles.avatarUrl, "profile"),
        membershipCategory: memberProfiles.membershipCategory,
        matricOrStaffNo: memberProfiles.matricOrStaffNo,
        department: memberProfiles.department,
        faculty: memberProfiles.faculty,
        levelYear: memberProfiles.levelYear,
        beltGrade: memberProfiles.beltGrade,
        rankAttainedAt: memberProfiles.rankAttainedAt,
        joinedAt: users.createdAt,
        subCommitteeName: subCommittees.name,
      })
      .from(memberProfiles)
      .innerJoin(users, eq(users.id, memberProfiles.userId))
      .leftJoin(subCommittees, eq(subCommittees.id, memberProfiles.assignedSubCommitteeId))
      .where(eq(memberProfiles.userId, user.id))
      .limit(1),
    attendanceHistoryFor(user.id),
    attendanceStatsFor(user.id),
    db.select().from(dues).where(eq(dues.userId, user.id)).orderBy(desc(dues.createdAt)),
  ]);

  const photo = await memberPhoto(user.id, profile?.avatarUrl);

  const attendancePct = stats?.pct ?? null;
  const outstandingDues = duesRows.filter((d) => !d.paid);
  const owed = outstandingDues.reduce((sum, d) => sum + Number(d.amount), 0);
  const { rank, inferred } = resolveRank(profile?.beltGrade);
  const belt = beltOf(rank);
  const heldSince = profile ? profile.rankAttainedAt ?? profile.joinedAt : null;
  const months = heldSince ? monthsBetween(new Date(heldSince), new Date()) : 0;
  const recent = attendanceRows.slice(0, 14).reverse();
  const details = [
    ["Membership category", profile?.membershipCategory?.replace("_", " ")],
    ["Matric / Staff No.", profile?.matricOrStaffNo],
    ["Department", profile?.department],
    ["Faculty", profile?.faculty],
    ["Level / Year", profile?.levelYear],
    ...(showSubCommittee ? [["Sub-committee", profile?.subCommitteeName ?? "Not yet assigned"]] : []),
  ];

  return (
    <div className="max-w-5xl space-y-6">
      <BeltHero belt={belt.id} danBars={belt.id === "black" ? rank.order - 8 : 0} senior={seniorityOf(rank) === "senior"}>
        <h1 className="text-sm font-medium text-zinc-600">{title}</h1>
        <p className="mt-2 text-4xl font-bold tracking-tighter text-brand-black sm:text-5xl">
          {profile?.beltGrade ? belt.name : "Unranked"}
        </p>
        <p className="mt-2 text-base text-zinc-700">
          {profile?.beltGrade
            ? <>{seniorityOf(rank) && <span className="capitalize">{seniorityOf(rank)}, </span>}{rank.grade}{inferred && ", assumed from your profile"}. Held for {months === 0 ? "less than a month" : months === 1 ? "1 month" : `${months} months`}.</>
            : `Everyone starts at ${rankLabel(rank)}. A coach will confirm yours.`}
        </p>
      </BeltHero>

      <div className="grid gap-6 lg:grid-cols-5 lg:grid-rows-[auto_1fr]">
        <section className="ui-card p-5 sm:p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-brand-black">Your belt path</h2>
            <Link href="/dashboard/grading" className="text-sm font-semibold text-brand-blue hover:underline">Open grading</Link>
          </div>
          <div className="mt-4"><BeltPath rankId={rank.id} months={months} /></div>
        </section>

        <div className="grid content-start gap-6 sm:grid-cols-2 lg:col-span-2 lg:row-span-2 lg:grid-cols-1">
          <section className="ui-card p-5 sm:p-6">
            <div className="flex items-center gap-5">
              <AttendanceRing pct={attendancePct} threshold={ATTENDANCE_THRESHOLDS.activeMembership} />
              <div className="min-w-0 text-sm text-zinc-600">
                <h2 className="text-lg font-semibold tracking-tight text-brand-black">Attendance</h2>
                <p className="mt-1">
                  {stats && stats.total > 0
                    ? <>{stats.present} of {stats.total} sessions{isProvisional(stats) && ", provisional"}</>
                    : "No sessions counted yet"}
                </p>
                <p className="mt-1">Stay above {ATTENDANCE_THRESHOLDS.activeMembership}% to keep active membership.</p>
              </div>
            </div>
            {recent.length > 0 && (
              <ol aria-label="Recent sessions, oldest first" className="mt-4 flex gap-1.5">
                {recent.map((a, i) => {
                  const state = a.beforeJoining || a.onLeave ? "not counted" : a.present ? "present" : "absent";
                  return (
                    <li key={i} title={`${a.sessionTitle}, ${a.sessionDate}: ${state}`}
                      className={`h-7 max-w-6 flex-1 rounded-md ${state === "present" ? "bg-brand-blue" : state === "absent" ? "bg-brand-red" : "border border-dashed border-zinc-400"}`}>
                      <span className="sr-only">{a.sessionDate}: {state}</span>
                    </li>
                  );
                })}
              </ol>
            )}
            {stats && explainExclusions(stats) && <p className="mt-3 text-sm text-zinc-600">{explainExclusions(stats)}</p>}
            <p className="mt-3 text-sm text-zinc-600">{stats?.periodName ? `Current period: ${stats.periodName}` : "No attendance period in progress"}</p>
            <Link href="/dashboard/attendance" className="mt-1 inline-block text-sm font-semibold text-brand-blue hover:underline">Review attendance</Link>
          </section>

          <section className="ui-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold tracking-tight text-brand-black">Dues</h2>
            <p className="ui-stat-value mt-2">{owed > 0 ? naira.format(owed) : "All paid"}</p>
            <p className="mt-1 text-sm text-zinc-600">
              {outstandingDues.length === 0 ? "Nothing outstanding." : `${outstandingDues.length} unpaid ${outstandingDues.length === 1 ? "charge" : "charges"}.`}
            </p>
            {outstandingDues.length > 0 && <Link href="/dashboard/payments" className="ui-btn ui-btn-primary mt-4 px-5 py-2 text-sm">Go to payments</Link>}
          </section>
        </div>

        <div className="min-w-0 lg:col-span-3">
      <PillTabs
        label="Your records"
        tabs={[
          {
            id: "sessions",
            label: "Sessions",
            count: attendanceRows.length,
            panel: (
              <section className="ui-card p-5 sm:p-6">
                <h2 className="text-lg font-semibold tracking-tight text-brand-black">Attendance history</h2>
                {attendanceRows.length === 0 ? (
                  <p className="mt-3 text-sm text-zinc-600">No attendance recorded yet. Your sessions show up here after a coach marks the register.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-(--ui-line) text-sm">
                    {attendanceRows.map((a, i) => {
                      // Excluded sessions are shown rather than hidden, so a member can
                      // see that a night they were marked has been set aside and why -
                      // silently dropping rows looks like data going missing.
                      const excluded = a.beforeJoining || a.onLeave;
                      return (
                        <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-3">
                          <span className={excluded ? "text-zinc-500" : "text-brand-black"}>
                            <span className="font-medium">{a.sessionTitle}</span> <span className="ml-1 text-zinc-500 tabular-nums">{a.sessionDate}</span>
                          </span>
                          <span className={`flex-none rounded-full px-2.5 py-0.5 text-xs font-medium ${excluded ? "bg-zinc-100 text-zinc-600" : a.present ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}>
                            {excluded ? (a.onLeave ? "Not counted, on leave" : "Not counted, before joining") : a.present ? "Present" : "Absent"}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ),
          },
          {
            id: "dues",
            label: "Dues",
            count: outstandingDues.length,
            panel: (
              <section className="ui-card p-5 sm:p-6">
                <h2 className="text-lg font-semibold tracking-tight text-brand-black">Dues and payment</h2>
                {duesRows.length === 0 ? (
                  <p className="mt-3 text-sm text-zinc-600">No dues on record.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-(--ui-line) text-sm">
                    {duesRows.map((d) => (
                      <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <span>
                          <span className="font-medium text-brand-black">{d.periodLabel}</span> <span className="ml-1 tabular-nums text-zinc-600">{naira.format(Number(d.amount))}</span>
                          {!d.paid && !d.paymentClaimed && d.paymentDeclineReason && <span className="mt-1 block text-red-700">Claim declined: {d.paymentDeclineReason}</span>}
                        </span>
                        {d.paid ? (
                          <span className="flex-none rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">Paid</span>
                        ) : d.paymentClaimed ? (
                          <span className="flex-none rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-800">Awaiting confirmation</span>
                        ) : (
                          <div className="flex-none"><ClaimPaymentButton duesId={d.id} /></div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {outstandingDues.length > 0 && (
                  <div className="mt-4 rounded-2xl bg-(--ui-page) p-4 text-sm text-zinc-600">
                    <p className="text-lg font-semibold tracking-tight text-brand-black">How to pay</p>
                    <p className="mt-2">{BANK_DETAILS.bankName}, {BANK_DETAILS.accountName}</p>
                    <p className="mt-1 flex items-center gap-3"><span className="text-lg font-semibold tabular-nums text-brand-black">{BANK_DETAILS.accountNumber}</span><CopyButton value={BANK_DETAILS.accountNumber} /></p>
                    <p className="mt-2">{BANK_DETAILS.instructions}</p>
                  </div>
                )}
              </section>
            ),
          },
          {
            id: "profile",
            label: "Profile",
            panel: (
              <section className="ui-card p-5 sm:p-6">
                <div className="flex items-center gap-4">
                  {photo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="Your profile picture" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold tracking-tight text-brand-black">{profile?.fullName ?? user.email}</h2>
                    <Link href="/dashboard/settings" className="text-sm font-semibold text-brand-blue hover:underline">Edit in settings</Link>
                  </div>
                </div>
                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                  {details.map(([label, value]) => (
                    <div key={label}><dt className="text-zinc-600">{label}</dt><dd className="font-medium text-brand-black first-letter:uppercase">{value ?? "Not provided"}</dd></div>
                  ))}
                </dl>
              </section>
            ),
          },
        ]}
      />
        </div>
      </div>
    </div>
  );
}
