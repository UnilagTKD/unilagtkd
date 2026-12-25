import { SessionTimer } from "@/components/dashboard/session-timer";
import { DebtReminder } from "@/components/dashboard/debt-reminder";
import { siteHref } from "@/lib/domains";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { getPortalAccount, getSession } from "@/lib/session";
import type { UserRole } from "@/types/next-auth";
import { ClubLogo } from "@/components/club-logo";
import { EXCO_POSITION_SHORT_LABELS } from "@/lib/exco";
import { DashboardMobileNav } from "./mobile-nav";
import { DashboardNavLinks, type DashboardNavLink } from "./nav-links";
import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/seo";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { and, eq, isNull, count } from "drizzle-orm";
export const metadata: Metadata = { title: "Member portal", robots: PRIVATE_ROBOTS };

const SHARED_MEMBER_NAV = [
  { href: "/dashboard/payments", label: "Payments" },
  { href: "/dashboard/membership-form", label: "Membership documents" },
  { href: "/dashboard/resources", label: "Resources" },
  { href: "/dashboard/bug-report", label: "Report a bug" },
];

const NAV_BY_ROLE: Record<UserRole, DashboardNavLink[]> = {
  student: [
    { href: "/dashboard/student", label: "My Dashboard" },
    ...SHARED_MEMBER_NAV,
    { href: "/dashboard/grading", label: "Grading" },
    { href: "/dashboard/leave", label: "Leave" },
    { href: "/dashboard/settings", label: "Settings" },
  ],
  alumni: [
    { href: "/dashboard/alumni", label: "My Dashboard" },
    ...SHARED_MEMBER_NAV,
    { href: "/dashboard/grading", label: "Grading" },
    { href: "/dashboard/leave", label: "Leave" },
    { href: "/dashboard/settings", label: "Settings" },
  ],
  coach: [
    { href: "/dashboard/coach", label: "Coach" },
    { href: "/dashboard/messages", label: "Contact messages" },
    ...SHARED_MEMBER_NAV,
    { href: "/dashboard/grading", label: "My grading" },
    { href: "/dashboard/leave", label: "My leave" },
    { href: "/dashboard/settings", label: "Settings" },
  ],
  admin: [
    { href: "/dashboard/admin", label: "Administration" },
    { href: "/dashboard/messages", label: "Contact messages" },
    ...SHARED_MEMBER_NAV,
    { href: "/dashboard/grading", label: "My grading" },
    { href: "/dashboard/leave", label: "My leave" },
    { href: "/dashboard/settings", label: "Settings" },
  ],
  // An exco officer is a member first: their member dashboard is unchanged and
  // their post adds a dashboard of its own, inserted below in the layout.
  exco: [
    { href: "/dashboard/student", label: "My Dashboard" },
    ...SHARED_MEMBER_NAV,
    { href: "/dashboard/grading", label: "Grading" },
    { href: "/dashboard/leave", label: "Leave" },
    { href: "/dashboard/settings", label: "Settings" },
  ],
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session?.user) {
    redirect("/login");
  }

  const navLinks = [...NAV_BY_ROLE[session.user.role]];
  const [[unread], account] = await Promise.all([
    db.select({ value: count() }).from(notifications)
      .where(and(eq(notifications.userId, session.user.id), isNull(notifications.readAt))),
    getPortalAccount(session.user.id),
  ]);
  const displayName = account?.username || account?.fullName || session.user.email;
  navLinks.splice(1, 0, { href: "/dashboard/notifications", label: `Notifications${unread.value ? ` (${unread.value})` : ""}` });
  navLinks.splice(1, 0, { href: "/dashboard/attendance", label: "My attendance" });
  const position = session.user.role === "exco" || session.user.role === "admin"
    ? account?.position ?? null
    : null;
  // An officer's post has one workspace named after the post. Its role-specific
  // tools live there rather than being repeated as separate sidebar pages.
  if (session.user.role === "exco" || session.user.role === "admin") {
    if (session.user.role === "admin" || session.user.role === "exco") navLinks.splice(1, 0, {
      href: "/dashboard/exco",
      label: session.user.role === "admin"
        ? "Exco Tools"
        : position
          ? EXCO_POSITION_SHORT_LABELS[position]
          : "Executive Committee",
    });
  }

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="flex min-h-screen bg-zinc-50">
      <aside className="sticky top-0 hidden h-screen w-64 flex-none flex-col border-r border-white/15 bg-brand-blue lg:flex print:hidden">
        <Link
          href={siteHref("/")}
          className="flex h-16 flex-none items-center gap-2 border-b border-white/15 px-6 hover:bg-white/10"
        >
          <ClubLogo size={32} />
          <span className="text-sm font-semibold text-white">UNILAG TKD</span>
        </Link>
        <DashboardNavLinks
          links={navLinks}
          className="sidebar-scroll flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-4 text-sm font-medium"
        />
        <div className="flex-none border-t border-white/15 p-4">
          <div className="mb-3 wrap-break-words text-xs text-blue-100">
            Signed in as <span className="font-medium text-white">{session.user.email}</span>
            <br />
            Role: <span className="uppercase text-blue-100">{session.user.role}</span>
          </div>
          <Link
            href={siteHref("/")}
            className="mb-2 block rounded-lg border border-white/30 px-3 py-2 text-center text-sm font-medium text-white hover:bg-white/15"
          >
            &larr; Back to site
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              className="w-full rounded-lg border border-white/30 px-3 py-2 text-sm font-medium text-white hover:bg-white/15"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <DashboardMobileNav
          navLinks={navLinks}
          email={session.user.email ?? ""}
          role={session.user.role}
          signOutAction={signOutAction}
        />
        <main id="main-content" className="min-w-0 wrap-break-words p-4 sm:p-6 lg:p-8">
          <p className="mb-4 text-lg font-semibold text-brand-black print:hidden">
            {displayName ? `Welcome, ${displayName}` : "Welcome"}
          </p>
          <SessionTimer signOutAction={signOutAction} />
          {children}
        </main>
        <DebtReminder />
      </div>
    </div>
  );
}
