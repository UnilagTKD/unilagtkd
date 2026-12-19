"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  appointChiefExaminer,
  deleteExternalExaminerInvite,
} from "../actions";

export function ExaminerRoster({
  gradingId,
  examiners,
}: {
  gradingId: string;
  examiners: {
    id: string;
    name: string;
    email: string;
    isChief: boolean;
    marksSubmitted: number;
  }[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!examiners.length) return null;

  async function handleDelete(examiner: (typeof examiners)[number]) {
    const confirmed = window.confirm(
      `Delete ${examiner.name} and permanently remove all ${examiner.marksSubmitted} submitted technical scores? This action cannot be undone.`
    );

    if (!confirmed) return;

    setBusyId(examiner.id);
    setError(null);

    try {
      await deleteExternalExaminerInvite(examiner.id);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete examiner and scores."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-xl border border-black/10 bg-white p-6">
      <h2 className="font-semibold text-brand-black">Examiners</h2>

      <p className="mt-1 text-sm text-zinc-500">
        Technical score submissions appear here as each examiner saves a
        report card.
      </p>

      <ul className="mt-4 divide-y divide-black/5">
        {examiners.map((examiner) => (
          <li
            key={examiner.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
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
                {examiner.email} · {examiner.marksSubmitted} technical score{" "}
                {examiner.marksSubmitted === 1
                  ? "submission"
                  : "submissions"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!examiner.isChief && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={async () => {
                    setBusyId(examiner.id);
                    setError(null);

                    try {
                      await appointChiefExaminer(gradingId, examiner.id);
                      router.refresh();
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : "Could not appoint chief examiner."
                      );
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="rounded-full border border-brand-blue px-3 py-1.5 text-xs font-semibold text-brand-blue disabled:opacity-60"
                >
                  {busyId === examiner.id
                    ? "Processing…"
                    : "Make chief examiner"}
                </button>
              )}

              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => handleDelete(examiner)}
                className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-60"
              >
                {busyId === examiner.id
                  ? "Processing…"
                  : "Delete examiner & scores"}
              </button>
            </div>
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