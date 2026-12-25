"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/fields";
import type { achievements } from "@/db/schema";
import { createAchievement, updateAchievement } from "@/app/dashboard/actions";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

export function AchievementForm({ initial }: { initial?: typeof achievements.$inferSelect }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      const form = new FormData(e.currentTarget);
      await (initial ? (data: Parameters<typeof createAchievement>[0]) => updateAchievement(initial.id, data) : createAchievement)({
        athleteName: String(form.get("athleteName")),
        matricNo: String(form.get("matricNo") || ""),
        sex: String(form.get("sex") || ""),
        course: String(form.get("course") || ""),
        level: String(form.get("level") || ""),
        medal: form.get("medal") as "gold" | "silver" | "bronze",
        competitionName: String(form.get("competitionName")),
        competitionDate: String(form.get("competitionDate")),
        venue: String(form.get("venue") || ""),
      });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save content.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`ui-btn px-4 py-2 text-sm ${initial ? "ui-btn-quiet" : "ui-btn-primary"}`}
      >
        {initial ? "Edit" : <><span aria-hidden className="ui-plus">+</span> New Achievement</>}
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="ui-open grid gap-4 rounded-xl border border-(--ui-line) p-4 sm:grid-cols-2">
      <Field label="Athlete Name">
        <input defaultValue={initial?.athleteName ?? ""} name="athleteName" required className={inputClass} />
      </Field>
      <Field label="Matric No. (optional)">
        <input defaultValue={initial?.matricNo ?? ""} name="matricNo" className={inputClass} />
      </Field>
      <Field label="Sex">
        <Select name="sex" className={inputClass} defaultValue={initial?.sex ?? ""}>
          <option value="">-</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
        </Select>
      </Field>
      <Field label="Course">
        <input defaultValue={initial?.course ?? ""} name="course" className={inputClass} />
      </Field>
      <Field label="Level">
        <input defaultValue={initial?.level ?? ""} name="level" className={inputClass} placeholder="e.g. 300" />
      </Field>
      <Field label="Medal">
        <Select name="medal" required className={inputClass} defaultValue={initial?.medal ?? "gold"}>
          <option value="gold">Gold</option>
          <option value="silver">Silver</option>
          <option value="bronze">Bronze</option>
        </Select>
      </Field>
      <Field label="Competition Name">
        <input defaultValue={initial?.competitionName ?? ""} name="competitionName" required className={inputClass} />
      </Field>
      <Field label="Competition Date">
        <input type="date" defaultValue={initial?.competitionDate ?? ""} name="competitionDate" required className={inputClass} />
      </Field>
      <Field label="Venue" className="sm:col-span-2">
        <input defaultValue={initial?.venue ?? ""} name="venue" className={inputClass} />
      </Field>
      {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <Button
          type="submit"
          busy={submitting}
          className="ui-btn-primary px-4 py-2 text-sm"
        >
          {submitting ? "Saving..." : "Save"}
        </Button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ui-btn ui-btn-quiet px-4 py-2 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
