"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/fields";
import { createAnnouncement } from "../actions";

export function AnnouncementForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const form = new FormData(e.currentTarget);
    await createAnnouncement({
      title: String(form.get("title")),
      body: String(form.get("body")),
      audience: form.get("audience") as "all" | "students" | "coaches" | "exco",
    });
    setSubmitting(false);
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ui-btn ui-btn-primary px-4 py-2 text-sm"
      >
        + New Announcement
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-(--ui-line) p-4">
      <Field label="Title">
        <input name="title" required className={inputClass} />
      </Field>
      <Field label="Message">
        <textarea name="body" required rows={3} className={inputClass} />
      </Field>
      <Field label="Audience">
        <select name="audience" defaultValue="all" className={inputClass}>
          <option value="all">Everyone</option>
          <option value="students">Students</option>
          <option value="coaches">Coaches</option>
          <option value="exco">Exco</option>
        </select>
      </Field>
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="ui-btn ui-btn-primary px-4 py-2 text-sm"
        >
          {submitting ? "Posting..." : "Post"}
        </button>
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
