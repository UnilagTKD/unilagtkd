import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { dashboardHome } from "@/lib/dashboard-home";

export default async function DashboardIndexPage() {
  const session = await getSession();

  if (!session?.user) {
    redirect("/login");
  }

  redirect(dashboardHome(session.user.role));
}
