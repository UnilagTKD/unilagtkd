import { auth } from "@/auth";
import { db } from "@/db";
import { dues, users } from "@/db/schema";
import { excoPermissions } from "@/lib/exco";
import { receiptImageSchema } from "@/lib/validation/admission";
import { recordId } from "@/lib/validation/actions";
import { eq } from "drizzle-orm";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ duesId: string }> }
) {
  const session = await auth();
  if (!session?.user) return new Response(null, { status: 404, headers });

  const { duesId } = await params;
  if (!recordId.safeParse(duesId).success) return new Response(null, { status: 404, headers });

  const [due] = await db
    .select({ receipt: dues.paymentReceiptData, userId: dues.userId })
    .from(dues)
    .where(eq(dues.id, duesId))
    .limit(1);
  if (!due?.receipt || !receiptImageSchema.safeParse(due.receipt).success) {
    return new Response(null, { status: 404, headers });
  }

  let canReview = session.user.role === "admin";
  if (session.user.id !== due.userId) {
    const [account] = await db
      .select({ position: users.excoPosition })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
    canReview ||= excoPermissions(session.user.role, account?.position ?? null).includes("dues:view");
  }
  if (session.user.id !== due.userId && !canReview) return new Response(null, { status: 404, headers });

  const mime = due.receipt.slice(5, due.receipt.indexOf(";"));
  const image = due.receipt.slice(due.receipt.indexOf(",") + 1);
  return new Response(Buffer.from(image, "base64"), {
    headers: { ...headers, "Content-Type": mime, "Content-Disposition": "inline; filename=payment-receipt" },
  });
}
