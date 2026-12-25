"use server";

import { z } from "zod";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { rateLimit } from "@/lib/shared-rate-limit";
import { securityLog } from "@/lib/security-log";
import { getPortalAccount, requireRole } from "@/lib/session";

const bugReportSchema = z.object({
  title: z.string().trim().min(5, "Describe the issue in a few words").max(180),
  page: z.string().trim().max(500).optional(),
  severity: z.enum(["low", "medium", "high"]),
  description: z.string().trim().min(20, "Add a few details about what happened").max(5000),
  steps: z.string().trim().max(3000).optional(),
  expected: z.string().trim().max(2000).optional(),
  actual: z.string().trim().max(2000).optional(),
});

export type BugReportResult = { ok: true } | { ok: false; error: string };

export async function submitBugReport(input: unknown): Promise<BugReportResult> {
  const user = await requireRole(["student", "alumni", "coach", "exco", "admin"]);
  if (!(await rateLimit(`bug-report:${user.id}`, 5, 60 * 60_000)).allowed) {
    return { ok: false, error: "You have submitted several reports recently. Please try again later." };
  }

  const parsed = bugReportSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return { ok: false, error: firstIssue?.message ?? "Check the report details and try again." };
  }
  if (!user.email) {
    return { ok: false, error: "Your account email is unavailable. Please contact support." };
  }

  const account = await getPortalAccount(user.id);
  const { title, page, severity, description, steps, expected, actual } = parsed.data;
  const details = [
    `Severity: ${severity}`,
    page ? `Page: ${page}` : null,
    "",
    "Description:",
    description,
    steps ? `\nSteps to reproduce:\n${steps}` : null,
    expected ? `\nExpected result:\n${expected}` : null,
    actual ? `\nActual result:\n${actual}` : null,
  ]
    .filter((part): part is string => part !== null)
    .join("\n");

  try {
    await db.insert(contactMessages).values({
      name: account?.fullName || user.name || user.email,
      email: user.email,
      subject: `[Bug report] ${title}`.slice(0, 255),
      message: details,
    });
    return { ok: true };
  } catch {
    securityLog("bug_report_submit_failed", { actorId: user.id });
    return { ok: false, error: "The report could not be submitted. Please try again." };
  }
}
