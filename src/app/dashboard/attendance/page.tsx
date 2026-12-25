import { AttendanceRing } from "@/components/portal/attendance-ring";
import { ATTENDANCE_THRESHOLDS } from "@/lib/constants";
import { PillBar } from "@/components/portal/pill-tabs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { MEMBER_PAGE_ROLES } from "@/lib/roles";
import { attendanceHistoryFor, attendanceStatsFor } from "@/lib/attendance-data";
import { getAttendancePeriod, listAttendancePeriods } from "@/lib/attendance-periods";
import { recordIdFromSlug, recordSlug } from "@/lib/record-slug";
import { recordId } from "@/lib/validation/actions";
import { describeAttendance, explainExclusions } from "@/lib/attendance";

export default async function MemberAttendancePage({ searchParams }: { searchParams: Promise<{ period?: string; member?: string }> }) {
  const user = await requireRole([...MEMBER_PAGE_ROLES]);
  const query = await searchParams;
  const userId = user.role === "coach" && query.member ? query.member : user.id;
  if (!recordId.safeParse(userId).success) notFound();
  const id = query.period ? recordIdFromSlug(query.period) : undefined;
  if (query.period && !id) notFound();
  const [period, periods] = await Promise.all([getAttendancePeriod(id ?? undefined), listAttendancePeriods()]);
  if (query.period && !period) notFound();
  const [stats, history] = period ? await Promise.all([attendanceStatsFor(userId, period.id), attendanceHistoryFor(userId, period.id)]) : [null, []];
  const memberQuery = user.role === "coach" && query.member ? `&member=${userId}` : "";
  return <div className="max-w-4xl space-y-6">
    <header><h1 className="ui-title">{memberQuery ? "Member attendance review" : "My attendance"}</h1><p className="mt-1 text-sm text-zinc-500">Attendance thresholds use only the current monitoring period. Past batches are saved for review.</p></header>
    {user.role === "coach" && <Link href="/dashboard/coach/attendance" className="text-sm font-medium text-brand-blue">&larr; Attendance periods</Link>}
    {periods.length > 0 && <PillBar label="Choose attendance period" active={query.period ? period?.id ?? "" : "current"} items={[
      { id: "current", label: "Current period", href: `/dashboard/attendance${memberQuery ? `?member=${userId}` : ""}` },
      ...periods.map((item) => ({ id: item.id, label: `${item.name}, ${item.closedAt ? "archived" : "in progress"}`, href: `/dashboard/attendance?period=${recordSlug(item.name, item.id)}${memberQuery}` })),
    ]} />}
    <section className="ui-card space-y-3 p-4 sm:p-6">
      <h2 className="font-semibold">{period?.name ?? "No period in progress"}</h2>
      {period && <p className="text-sm text-zinc-500">{period.startsOn} – {period.endsOn ?? "In progress"}{period.closedAt ? " · Saved archive, read only" : ""}</p>}
      {stats && stats.total > 0 && <AttendanceRing pct={stats.pct} threshold={ATTENDANCE_THRESHOLDS.activeMembership} />}
      <p className="text-sm">{stats ? describeAttendance(stats) : "No attendance recorded for this member in this period."}</p>
      {stats && explainExclusions(stats) && <p className="text-xs text-zinc-500">{explainExclusions(stats)}</p>}
      <ul className="divide-y divide-(--ui-line) text-sm">{history.map(item => <li key={item.sessionId} className="flex flex-wrap justify-between gap-2 py-3"><span><span className="font-medium">{item.sessionTitle}</span> <span className="ml-1 text-zinc-500 tabular-nums">{item.sessionDate}</span></span><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${item.beforeJoining || item.onLeave ? "bg-zinc-100 text-zinc-600" : item.present ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}>{item.beforeJoining ? "Excluded: before joining" : item.onLeave ? "Excluded: approved leave" : item.present ? "Present" : "Absent"}</span></li>)}</ul>
      {!history.length && <p className="text-sm text-zinc-500">No session marks in this period.</p>}
    </section>
  </div>;
}
