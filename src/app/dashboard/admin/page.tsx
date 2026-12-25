import { PillTabs } from "@/components/portal/pill-tabs";
import { ToolTiles } from "@/components/portal/tool-tiles";
import { ExcoAppointments } from "@/components/dashboard/exco-appointments";
import Link from "next/link";
import { Suspense } from "react";
import { UsersRolesTable } from "@/components/dashboard/users-roles-table";
import { db } from "@/db";
import { applications, memberProfiles, users } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { count, desc, eq } from "drizzle-orm";

export default async function AdminDashboardPage() {
  const admin = await requireRole(["admin"]);
  const [[pendingApplications], userRows] = await Promise.all([
    db
      .select({ total: count() })
      .from(applications)
      .where(eq(applications.status, "pending")),
    db
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        role: users.role,
        excoPosition: users.excoPosition,
        status: users.status,
        fullName: memberProfiles.fullName,
      })
      .from(users)
      .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
      .orderBy(desc(users.createdAt)),
  ]);

  return (
    <div className="max-w-5xl space-y-8">
      <header>
        <h1 className="ui-title">Administration</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Review membership applications and appoint registered members as coaches or
          Exco officers. Members first apply through the normal registration process.
        </p>
      </header>

      {pendingApplications.total > 0 && (
        <Link href="/dashboard/admin/verifications" className="ui-tile flex flex-wrap items-center justify-between gap-3 p-5">
          <span><span className="ui-stat-value mr-2">{pendingApplications.total}</span><span className="text-zinc-700">membership {pendingApplications.total === 1 ? "application" : "applications"} waiting for you</span></span>
          <span className="ui-btn ui-btn-primary px-5 py-2 text-sm">Review now</span>
        </Link>
      )}

      <ToolTiles label="Administration tools" tiles={[
        { href: "/dashboard/admin/verifications", title: "Verifications", description: "Approve applications, profile changes and account recovery." },
        { href: "/dashboard/coach/attendance", title: "Semester", description: "Open a new semester or conclude the current one." },
        { href: "/dashboard/exco", title: "Exco tools", description: "Dues, content, member records, leave and welfare." },
        { href: "/dashboard/treasury/admissions", title: "Registration dues", description: "Confirm or decline registration payment receipts." },
        { href: "/dashboard/admin/examiners", title: "Examiners", description: "Create and email private grading invitations." },
        { href: "/dashboard/coach/grading", title: "Gradings", description: "Create sessions and manage candidates, scoring and results." },
        { href: "/dashboard/admin/cms", title: "Website content", description: "Manage achievements, gallery and Insights." },
        { href: "/dashboard/reports", title: "Monthly summaries", description: "Review reports and manage extra recipients." },
        { href: "/dashboard/messages", title: "Contact messages", description: "Read messages sent through the public website." },
      ]} />

      <PillTabs label="People" tabs={[
        { id: "people", label: "Accounts and roles", count: userRows.length, panel: (<>
          <p className="max-w-2xl text-sm text-zinc-600">To make someone a coach, find their account here and change their role. Members keep their profile when their role changes.</p>
          <section id="accounts" className="scroll-mt-6"><UsersRolesTable rows={userRows} currentUserId={admin.id} /></section>
        </>) },
        { id: "offices", label: "Exco appointments", panel: (<Suspense fallback={<p role="status" className="text-sm text-zinc-500">Loading Exco appointments…</p>}>
        <ExcoAppointments />
      </Suspense>) },
      ]} />
    </div>
  );
}
