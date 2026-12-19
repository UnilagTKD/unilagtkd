import { requireRole } from "@/lib/session";
import { db } from "@/db";
import { gradingEvents } from "@/db/schema";
import { inArray, desc } from "drizzle-orm";
import { ExternalExaminerInviteForm } from "@/app/dashboard/coach/grading/[gradingId]/external-examiner-invite-form";

export default async function ExaminersPage() {
  await requireRole(["admin"]);
  const events = await db.select({ id: gradingEvents.id, title: gradingEvents.title, date: gradingEvents.date }).from(gradingEvents).where(inArray(gradingEvents.status, ["scheduled", "in_progress"])).orderBy(desc(gradingEvents.date));
  return (
    <div className="max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Examiner invitations</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Create a private examiner invitation for a scheduled or in-progress grading.
          Examiners receive access to that grading only, without general dashboard permissions.
        </p>
      </header>
      {events.map((event) => (
        <section key={event.id} className="rounded-xl border border-black/10 bg-white p-6">
          <h2 className="mb-3 font-semibold">{event.title} · {event.date}</h2>
          <ExternalExaminerInviteForm gradingId={event.id} />
        </section>
      ))}
      {!events.length && (
        <section role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-6">
          <h2 className="font-semibold text-blue-950">No grading sessions available yet</h2>
          <p className="mt-2 text-sm text-blue-900">
            Examiner invitations must be attached to a grading session. Ask a Coach to open
            the grading period and create a session in Coach → Grading. The Coach can set
            the grading fee while creating it. Once its status is Scheduled or In Progress,
            it will appear here; refresh this page to invite the examiner.
          </p>
        </section>
      )}
    </div>
  );
}
