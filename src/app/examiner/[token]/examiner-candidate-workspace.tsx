"use client";

import { useMemo, useState } from "react";
import type { CriterionScores, GradingCriterionId } from "@/lib/grading";
import { ExaminerMarksForm } from "./examiner-marks-form";
import { Select } from "@/components/portal/select";

type Criterion = {
  id: GradingCriterionId;
  label: string;
  ko: string;
  description: string;
};

type CandidateForm = {
  id: string;
  name: string;
  fromLabel: string;
  toLabel: string;
  requiredPoomsae: string[];
  criteria: readonly Criterion[];
  initialScores: CriterionScores;
  initialNotes: string | null;
  submittedAt: string | null;
  locked: boolean;
  closed: boolean;
  disabled: boolean;
};

export function ExaminerCandidateWorkspace({ token, candidates }: { token: string; candidates: CandidateForm[] }) {
  const [belt, setBelt] = useState("all");
  const [openIds, setOpenIds] = useState<string[]>([]);
  const targetBelts = useMemo(
    () => [...new Set(candidates.map((candidate) => candidate.toLabel))].sort(),
    [candidates]
  );
  const filtered = candidates.filter((candidate) => belt === "all" || candidate.toLabel === belt);
  const opened = candidates.filter((candidate) => openIds.includes(candidate.id));

  function toggle(id: string) {
    setOpenIds((current) => current.includes(id) ? current.filter((candidateId) => candidateId !== id) : [...current, id]);
  }

  function openFiltered() {
    setOpenIds((current) => [...new Set([...current, ...filtered.filter((candidate) => !candidate.disabled).map((candidate) => candidate.id)])]);
  }

  return (
    <section className="space-y-6">
      <div className="ui-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-brand-black">Choose candidates to examine</h2>
            <p className="mt-1 text-sm text-zinc-600">Select one candidate, or keep multiple score sheets open for candidates testing for the same belt.</p>
          </div>
          <label className="block text-sm font-medium text-zinc-700">
            Target belt
            <Select value={belt} onChange={(event) => setBelt(event.target.value)} className="ui-field mt-1 block min-w-48 bg-white px-3 py-2 font-normal text-zinc-900">
              <option value="all">All target belts</option>
              {targetBelts.map((target) => <option key={target} value={target}>{target}</option>)}
            </Select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={openFiltered} className="ui-btn border-brand-blue bg-white text-brand-blue px-4 py-2 text-sm hover:bg-blue-50">Open all available in this group</button>
          {openIds.length > 0 && <button type="button" onClick={() => setOpenIds([])} className="ui-btn ui-btn-quiet px-4 py-2 text-sm">Close all score sheets</button>}
          <span className="self-center text-sm text-zinc-500">{openIds.length} open</span>
        </div>

        <ul className="mt-5 divide-y divide-(--ui-line) rounded-xl border border-(--ui-line)">
          {filtered.map((candidate) => {
            const selected = openIds.includes(candidate.id);
            return (
              <li key={candidate.id} className="flex items-center gap-3 p-3">
                <input id={`candidate-${candidate.id}`} type="checkbox" checked={selected} disabled={candidate.disabled} onChange={() => toggle(candidate.id)} className="h-4 w-4 accent-brand-blue" />
                <label htmlFor={`candidate-${candidate.id}`} className="min-w-0 flex-1 cursor-pointer">
                  <span className="block font-medium text-brand-black">{candidate.name}</span>
                  <span className="mt-0.5 block text-xs text-zinc-500">{candidate.fromLabel} &rarr; {candidate.toLabel}</span>
                </label>
                {candidate.disabled ? <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">Absent / withdrawn</span> : <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-brand-blue">{selected ? "Open" : candidate.locked ? "Submitted" : "Select"}</span>}
              </li>
            );
          })}
        </ul>
      </div>

      {opened.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-500">Select a candidate above to open their examination result sheet.</div>
      ) : (
        opened.map((candidate) => (
          <ExaminerMarksForm key={candidate.id} token={token} candidateId={candidate.id} candidateName={candidate.name} fromLabel={candidate.fromLabel} toLabel={candidate.toLabel} requiredPoomsae={candidate.requiredPoomsae} criteria={candidate.criteria} initialScores={candidate.initialScores} initialNotes={candidate.initialNotes} submittedAt={candidate.submittedAt} locked={candidate.locked} closed={candidate.closed} disabled={candidate.disabled} />
        ))
      )}
    </section>
  );
}
