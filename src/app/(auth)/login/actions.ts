"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { memberProfiles, users } from "@/db/schema";
import { dashboardHome } from "@/lib/dashboard-home";

export type LoginResult = { ok: true; home: string; name: string } | { ok: false; error: string };

export async function loginAction(email: string, password: string): Promise<LoginResult> {
  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return { ok: false, error: "Invalid email or password." };
    }
    throw err;
  }

  // The password was right, so this reads the account that just signed in.
  const [account] = await db
    .select({ role: users.role, username: users.username, fullName: memberProfiles.fullName })
    .from(users)
    .leftJoin(memberProfiles, eq(memberProfiles.userId, users.id))
    .where(eq(users.email, email.toLowerCase().trim()))
    .limit(1);
  return {
    ok: true,
    home: account ? dashboardHome(account.role) : "/dashboard",
    name: account?.username || account?.fullName || "",
  };
}
