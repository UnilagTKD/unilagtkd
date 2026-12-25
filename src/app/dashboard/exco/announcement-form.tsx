"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Field, inputClass } from "@/components/form/fields";
import { createAnnouncement } from "../actions";
import { Select } from "@/components/portal/select";
import { Button } from "@/components/portal/button";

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
        <span aria-hidden className="ui-plus">+</span> New Announcement
      </button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="ui-open space-y-4 rounded-xl border border-(--ui-line) p-4">
      <Field label="Title">
        <input name="title" required className={inputClass} />
      </Field>
      <Field label="Message">
        <textarea name="body" required rows={3} className={inputClass} />
      </Field>
      <Field label="Audience">
        <Select name="audience" defaultValue="all" className={inputClass}>
          <option value="all">Everyone</option>
          <option value="students">Students</option>
          <option value="coaches">Coaches</option>
          <option value="exco">Exco</option>
        </Select>
      </Field>
      <div className="flex gap-3">
        <Button
          type="submit"
          busy={submitting}
          className="ui-btn-primary px-4 py-2 text-sm"
        >
          {submitting ? "Posting..." : "Post"}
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
