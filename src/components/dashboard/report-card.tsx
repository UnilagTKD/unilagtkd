import {
  BEHAVIOURAL_CRITERIA,
  GRADING_CRITERIA,
  MAX_CRITERION_SCORE,
  PERFORMANCE_BANDS,
  type ResultLine,
  type SectionTotal,
} from "@/lib/grading";
import { formatMark, gradedRankParts, sheetDate, type ReportSheet } from "@/lib/report-card";

function MarksTable({
  title,
  criteria,
  lines,
  total,
}: {
  title: string;
  criteria: readonly { id: string; label: string; ko?: string }[];
  lines: ResultLine[];
  total: SectionTotal | null;
}) {
  const cell = "px-2 py-2 text-center tabular-nums sm:px-3";
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="bg-zinc-800 text-white">
          <th scope="col" className="px-3 py-2 text-left font-semibold">
            {title}
          </th>
          <th scope="col" className="w-20 px-2 py-2 font-medium sm:w-32">
            Score /{MAX_CRITERION_SCORE}
          </th>
          <th scope="col" className="w-20 px-2 py-2 font-medium sm:w-32">
            Aggregate
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-(--ui-line)">
        {criteria.map((criterion) => {
          const line = lines.find((l) => l.id === criterion.id);
          return (
            <tr key={criterion.id}>
              <th scope="row" className="px-3 py-2 text-left font-normal text-brand-black">
                {criterion.label}
                {criterion.ko && <span className="text-zinc-500"> ({criterion.ko})</span>}
              </th>
              {line?.notExamined ? (
                <td colSpan={2} className={`${cell} text-xs text-zinc-500`}>
                  Not examined
                </td>
              ) : (
                <>
                  <td className={cell}>{line?.score == null ? "–" : formatMark(line.score)}</td>
                  <td className={cell}>{line?.aggregate == null ? "–" : formatMark(line.aggregate)}</td>
                </>
              )}
            </tr>
          );
        })}
      </tbody>
      {total && (
        <tfoot>
          <tr className="border-t-2 border-zinc-800 font-semibold">
            <th scope="row" className="px-3 py-2 text-left">
              Total
            </th>
            <td className={cell}>
              {formatMark(total.score)}/{total.max}
            </td>
            <td className={cell}>
              {formatMark(total.aggregate)}/{total.max}
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}

/** The club's report card on screen. The PDF uses the same sheet. */
export function ReportCard({ sheet }: { sheet: ReportSheet }) {
  const graded = gradedRankParts(sheet);
  const facts: [string, string][] = [
    ["Name", sheet.name],
    ["Age", sheet.age === null ? "–" : String(sheet.age)],
    ["Present rank", sheet.presentRank],
    ["Rank attempting", sheet.rankAttempting],
  ];
  return (
    <div className="space-y-5">
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="border-b border-(--ui-line) pb-1">
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="font-medium text-brand-black">{value}</dd>
          </div>
        ))}
      </dl>

      <MarksTable title="Technical" criteria={GRADING_CRITERIA} lines={sheet.technical} total={sheet.technicalTotal} />
      <MarksTable title="Behavioural" criteria={BEHAVIOURAL_CRITERIA} lines={sheet.behavioural} total={sheet.behaviouralTotal} />

      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-semibold text-brand-black">Overall performance</h4>
          {sheet.percentage !== null && (
            <span className="text-lg font-semibold tabular-nums">{sheet.percentage}%</span>
          )}
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {PERFORMANCE_BANDS.map((band) => {
            const chosen = band.id === sheet.band;
            return (
              <li
                key={band.id}
                className={`rounded-lg border px-3 py-2 ${
                  chosen
                    ? "border-zinc-800 bg-zinc-800 font-semibold text-white"
                    : "border-(--ui-line) text-zinc-500"
                }`}
              >
                {band.label}
                {chosen && <span className="sr-only"> (awarded)</span>}
              </li>
            );
          })}
        </ul>
        {sheet.trial && (
          <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <span className="font-semibold">Passed on trial.</span> The marks were below the pass mark,
            but the panel decided to promote. See the remarks for what to work on.
          </p>
        )}
        {sheet.withheld && (
          <p className="mt-2 text-sm text-zinc-600">
            The marks reached a pass, but the panel decided not to promote this time. See the remarks.
          </p>
        )}
      </div>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-zinc-500">Graded rank</dt>
          <dd className="font-medium text-brand-black">
            {sheet.awardedRankId ? `${graded.grade}, ${graded.belt} Belt` : "Not promoted"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Chief examiner</dt>
          <dd className="font-medium text-brand-black">{sheet.chiefExaminer ?? "–"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-zinc-500">Examiner&apos;s remarks</dt>
          <dd className="whitespace-pre-line text-brand-black">{sheet.remarks ?? "None"}</dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Date</dt>
          <dd className="font-medium text-brand-black">{sheetDate(sheet.gradingDate)}</dd>
        </div>
      </dl>
    </div>
  );
}
