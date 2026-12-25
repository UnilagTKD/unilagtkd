import type { UserRole } from "@/types/next-auth";

/** The page a member lands on. Exco officers are members first, so they open
 * their member dashboard, which carries their office section. */
export function dashboardHome(role: UserRole): string {
  return `/dashboard/${role === "exco" ? "student" : role}`;
}
