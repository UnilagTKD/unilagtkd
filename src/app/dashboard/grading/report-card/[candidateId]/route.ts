import { auth } from "@/auth";
import { loadReportCard } from "@/lib/grading-data";
import { renderReportCard } from "@/lib/report-card-pdf";
import { recordId } from "@/lib/validation/actions";

const notFound = () => new Response("Report card not found.", { status: 404 });

/** The filled report card as a PDF, for the member graded and for coaches and admins. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ candidateId: string }> }
) {
  const session = await auth();
  if (!session?.user) return new Response("Sign in to download this.", { status: 401 });

  const { candidateId } = await params;
  if (!recordId.safeParse(candidateId).success) return notFound();
  const card = await loadReportCard(candidateId);
  const manages = session.user.role === "coach" || session.user.role === "admin";
  // Someone else's card looks the same as one that does not exist.
  if (!card || (card.userId !== session.user.id && !manages)) return notFound();

  const pdf = await renderReportCard(card.sheet);
  const name = `${card.sheet.name} report card ${card.sheet.gradingDate}`
    .normalize("NFD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/[^A-Za-z0-9 -]/g, "")
    .trim()
    .replace(/\s+/g, "-");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
