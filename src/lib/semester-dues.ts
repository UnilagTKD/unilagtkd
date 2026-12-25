import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clubSettings } from "@/db/schema";
export const SEMESTER_DUES_AMOUNT = "5000.00";
/** The one label every member's dues for a semester carry, e.g. "2026/2027 First Semester dues". */
export function semesterDuesLabel(semester: string): string {
  const name = semester.trim();
  return (/semester$/i.test(name) ? `${name} dues` : `${name} semester dues`).slice(0, 100);
}
export async function getSemesterDues() {
  const [setting] = await db.select().from(clubSettings).where(eq(clubSettings.key, "semester-dues"));
  return { label: typeof setting?.value.label === "string" ? setting.value.label : "Current semester", amount: SEMESTER_DUES_AMOUNT };
}
