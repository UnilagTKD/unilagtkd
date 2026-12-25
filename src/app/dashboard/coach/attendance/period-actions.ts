"use server";
import { auth } from "@/auth";
import { db } from "@/db";
import { revalidatePath } from "next/cache";
import { AttendancePeriodError, startAttendancePeriod, endAttendancePeriod } from "@/lib/attendance-period-lifecycle";
import { securityLog } from "@/lib/security-log";
import { rateLimit } from "@/lib/shared-rate-limit";
import { clubSettings } from "@/db/schema";

/** Coaches and admins open and conclude semesters. */
async function coach() {
  const session = await auth();
  if (session?.user.role !== "coach" && session?.user.role !== "admin") throw new Error("Not authorized.");
  if (!(await rateLimit(`attendance-period:${session.user.id}`, 20, 60_000)).allowed) throw new Error("Too many requests. Please try again later.");
  return session.user;
}
export async function openAttendancePeriod(input: unknown) {
  const user = await coach();
  try {
    const period = await db.transaction(async tx => {
      const started = await startAttendancePeriod(tx, user.id, input);
      // The semester being run is also the one new dues and registrations use.
      await tx.insert(clubSettings).values({ key: "semester-dues", value: { label: started.name } })
        .onConflictDoUpdate({ target: clubSettings.key, set: { value: { label: started.name } } });
      return started;
    }, { isolationLevel: "read committed" });
    revalidatePath("/dashboard", "layout");
    revalidatePath("/register");
    securityLog("attendance_period_opened", { actorId: user.id, targetId: period.id });
    return { ok: true as const, id: period.id };
  } catch (error) { return { ok: false as const, error: error instanceof AttendancePeriodError ? error.message : "Could not start this attendance period. Check the name and start date." }; }
}
export async function closeAttendancePeriod(periodId: string, endsOn: string) {
  const user = await coach();
  try {
    await db.transaction(tx => endAttendancePeriod(tx, user.id, periodId, endsOn), { isolationLevel: "read committed" });
    revalidatePath("/dashboard", "layout");
    securityLog("attendance_period_closed", { actorId: user.id, targetId: periodId });
    return { ok: true as const };
  } catch (error) { return { ok: false as const, error: error instanceof AttendancePeriodError ? error.message : "Could not close this attendance period." }; }
}
