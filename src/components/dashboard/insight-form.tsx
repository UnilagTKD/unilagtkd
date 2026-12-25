"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/fields";
import { PhotoUpload } from "@/components/form/photo-upload";
import type { insights } from "@/db/schema";
import { createInsight, updateInsight } from "@/app/dashboard/actions";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

export function InsightForm({ initial }: { initial?: typeof insights.$inferSelect }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState(initial?.coverImageUrl ?? "");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      const form = new FormData(e.currentTarget);
      await (initial ? (data: Parameters<typeof createInsight>[0]) => updateInsight(initial.id, data) : createInsight)({
        title: String(form.get("title")),
        excerpt: String(form.get("excerpt")),
        body: String(form.get("body")),
        coverImageUrl,
        category: form.get("category") as "training" | "competition" | "club_news" | "wellness",
        authorName: String(form.get("authorName") || ""),
      });
      setOpen(false);
      setCoverImageUrl(initial?.coverImageUrl ?? "");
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
        onClick={() => { setCoverImageUrl(initial?.coverImageUrl ?? ""); setError(null); setOpen(true); }}
        className={`ui-btn px-4 py-2 text-sm ${initial ? "ui-btn-quiet" : "ui-btn-primary"}`}
      >
        {initial ? "Edit" : <><span aria-hidden className="ui-plus">+</span> New Post</>}
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="ui-open grid gap-4 rounded-xl border border-(--ui-line) p-4 sm:grid-cols-2">
      <Field label="Title" className="sm:col-span-2">
        <input defaultValue={initial?.title ?? ""} name="title" required className={inputClass} />
      </Field>
      <Field label="Category">
        <Select name="category" className={inputClass} defaultValue={initial?.category ?? "club_news"}>
          <option value="training">Training</option>
          <option value="competition">Competition</option>
          <option value="club_news">Club News</option>
          <option value="wellness">Wellness</option>
        </Select>
      </Field>
      <Field label="Author (optional)">
        <input defaultValue={initial?.authorName ?? ""} name="authorName" className={inputClass} />
      </Field>
      <Field label="Cover Image (optional)" className="sm:col-span-2">
        <PhotoUpload
          value={coverImageUrl}
          onChange={setCoverImageUrl}
          itemLabel="Cover Image"
          previewAlt="Cover image preview"
          previewClassName="object-cover"
          noValueLabel={"No cover\nimage"}
          helpText="Shown at the top of the post. Under 2MB."
        />
      </Field>
      <Field label="Excerpt" className="sm:col-span-2">
        <textarea defaultValue={initial?.excerpt ?? ""} name="excerpt" required rows={2} className={inputClass} />
      </Field>
      <Field label="Body" className="sm:col-span-2">
        <textarea defaultValue={initial?.body ?? ""} name="body" required rows={6} className={inputClass} />
      </Field>
      {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <Button
          type="submit"
          busy={submitting}
          className="ui-btn-primary px-4 py-2 text-sm"
        >
          {submitting ? "Saving..." : initial ? "Save changes" : "Publish"}
        </Button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setCoverImageUrl("");
          }}
          className="ui-btn ui-btn-quiet px-4 py-2 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
