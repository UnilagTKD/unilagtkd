"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BELTS, awardableRanks, beltOf, beltPoomsae, rankById, seniorityOf, ENTRY_RANK } from "@/lib/grading";
import { placeGlide } from "./glide";

/** The whole ladder as six lengths of belt. Choosing one shows what it takes. */
export function BeltPath({ rankId, months }: { rankId: string; months: number }) {
  const rank = rankById(rankId) ?? ENTRY_RANK;
  const here = beltOf(rank).order;
  const [chosen, setChosen] = useState(Math.min(here + 1, BELTS.length - 1));
  const group = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const name = useId();
  const belt = BELTS[chosen];
  const wait = chosen > 0 ? BELTS[chosen - 1].minMonthsBeforeNext : 0;
  const forms = belt.id === "black" ? beltPoomsae(belt).slice(0, 1) : beltPoomsae(belt);

  useEffect(() => {
    const place = (instant: boolean) => {
      const target = group.current?.querySelector<HTMLElement>("label:has(:checked)");
      if (target && pill.current) placeGlide(pill.current, target, instant);
    };
    place(false);
    const onResize = () => place(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [chosen]);

  const status = chosen < here ? "Behind you" : chosen === here ? "You are here" : chosen === here + 1 ? "Next up" : "Further on";
  return (
    <div>
      <div ref={group} role="radiogroup" aria-label="Choose a belt to see what it takes" className="ui-glide-group grid grid-cols-6 gap-1">
        {BELTS.map((item, index) => (
          <label key={item.id} data-belt={item.id} className="block cursor-pointer rounded-xl px-1 py-2.5 text-center has-focus-visible:outline-2 has-focus-visible:outline-brand-blue sm:px-2">
            <input type="radio" name={name} value={item.id} checked={chosen === index} onChange={() => setChosen(index)} className="sr-only" />
            <span aria-hidden className="grid h-7 content-center gap-1">
              {(item.id === "black" ? [null] : awardableRanks(item)).map((grade) => (
                <span key={grade?.id ?? "dan"} className={`relative block overflow-hidden rounded-xs border bg-(--belt) ${item.grades.length === 2 ? "h-3" : "h-4"} ${(grade?.order ?? 9) > rank.order ? "opacity-40" : ""}`} style={{ borderColor: "var(--belt-edge)" }}>
                  {grade && seniorityOf(grade) === "senior" && <span className="absolute inset-y-0 right-1.5 w-1.5 bg-white" />}
                </span>
              ))}
            </span>
            <span className={`mt-2 block text-xs font-semibold ${chosen === index ? "text-brand-blue" : "text-zinc-600"}`}>{item.name.replace(" Belt", "")}</span>
            <span aria-hidden className={`mx-auto mt-1 block h-1.5 w-1.5 rounded-full ${index === here ? "bg-brand-red" : "bg-transparent"}`} />
          </label>
        ))}
        <span ref={pill} aria-hidden className="ui-glide bg-[#e9ebf8]" />
      </div>
      <div key={belt.id} className="ui-panel mt-4" aria-live="polite">
        <p className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-lg font-bold tracking-tight text-brand-black">{belt.name}</span>
          <span className="text-sm font-medium text-brand-blue">{status}</span>
        </p>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-zinc-600">Grades</dt><dd className="font-medium text-brand-black">{belt.id === "black" ? "1st to 9th Dan" : awardableRanks(belt).map((grade) => seniorityOf(grade) ? `${grade.grade} (${seniorityOf(grade) === "senior" ? "senior, white stripe" : "junior"})` : grade.grade).join(", ")}</dd></div>
          <div><dt className="text-zinc-600">Forms</dt><dd className="font-medium text-brand-black">{forms.length ? `${forms.join(", ")}${belt.id === "black" ? " (1st Dan)" : ""}` : "None, this is where everyone starts"}</dd></div>
        </dl>
        {chosen === here + 1 && wait > 0 && (
          <div className="mt-4">
            <p className="flex justify-between text-sm"><span className="text-zinc-600">Time at your current belt</span><span className="font-semibold tabular-nums">{months} of {wait} months</span></p>
            <div className="ui-meter mt-2"><span style={{ width: `${Math.min(100, (months / wait) * 100)}%` }} /></div>
          </div>
        )}
      </div>
    </div>
  );
}
