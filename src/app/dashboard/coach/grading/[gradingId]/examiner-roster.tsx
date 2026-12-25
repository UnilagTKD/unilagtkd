"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ReasonButton } from "@/components/dashboard/reason-button";
import { expectOk } from "@/lib/expect-ok";
import { appointChiefExaminer, removeExternalExaminer } from "../actions";
import { Button } from "@/components/portal/button";

export function ExaminerRoster({
  gradingId,
  examiners,
  readOnly,
}: {
  gradingId: string;
  readOnly: boolean;
  examiners: {
    id: string;
    name: string;
    email: string;
    isChief: boolean;
    expired: boolean;
    marksSubmitted: number;
  }[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!examiners.length) return null;

  return (
    <section className="ui-card p-6">
      <h2 className="text-lg font-semibold tracking-tight text-brand-black">Examiners</h2>
      <p className="mt-1 text-sm text-zinc-500">
        Every examiner here has to mark every candidate before results can go out. The chief
        examiner&apos;s name is printed on the report cards.
      </p>

      <ul className="mt-4 divide-y divide-(--ui-line)">
        {examiners.map((examiner) => (
          <li key={examiner.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-medium text-brand-black">
                {examiner.name}
                {examiner.isChief && (
                  <span className="ml-1 rounded-full bg-brand-red/10 px-2 py-0.5 text-xs text-brand-red">
                    Chief examiner
                  </span>
                )}
              </p>
              <p className="text-xs text-zinc-500">
                {examiner.email} · {examiner.marksSubmitted} marked
                {examiner.expired && !readOnly && " · link expired"}
              </p>
            </div>

            {!readOnly && (
              <div className="flex flex-wrap items-center gap-2">
                {!examiner.isChief && (
                  <Button busy={busyId === examiner.id}
                    type="button"
                    disabled={busyId !== null}
                    onClick={async () => {
                      setBusyId(examiner.id);
                      setError(null);
                      try {
                        expectOk(await appointChiefExaminer(gradingId, examiner.id));
                        router.refresh();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : "Could not appoint chief examiner.");
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="ui-btn-quiet px-3 py-1.5 text-xs"
                  >
                    {busyId === examiner.id ? "Working..." : "Make chief examiner"}
                  </Button>
                )}
                <ReasonButton
                  label="Remove"
                  prompt={`Remove ${examiner.name}? Their link stops working and their marks no longer count, but stay on file.`}
                  confirmLabel="Remove examiner"
                  action={(reason) => removeExternalExaminer(examiner.id, reason)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="mt-3 text-sm text-brand-red">
          {error}
        </p>
      )}
    </section>
  );
}
