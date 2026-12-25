"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/form/fields";
import { submitBugReport } from "./actions";

export function BugReportForm() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);

    try {
      const result = await submitBugReport({
        title: String(formData.get("title") || ""),
        page: String(formData.get("page") || ""),
        severity: String(formData.get("severity") || "medium"),
        description: String(formData.get("description") || ""),
        steps: String(formData.get("steps") || ""),
        expected: String(formData.get("expected") || ""),
        actual: String(formData.get("actual") || ""),
      });
      if (result.ok) {
        formElement.reset();
        setSubmitted(true);
      } else {
        setError(result.error);
      }
    } catch {
      setError("The report could not be submitted. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-900">
        Thanks for reporting this. The club team has received your report.
        <button
          type="button"
          onClick={() => setSubmitted(false)}
          className="mt-3 block font-medium underline"
        >
          Submit another report
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-black/10 bg-white p-5 sm:p-6">
      <Field label="Short summary">
        <input name="title" required minLength={5} maxLength={180} className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Where did it happen? (optional)">
          <input
            name="page"
            maxLength={500}
            placeholder="Page or feature, e.g. Payments"
            className={inputClass}
          />
        </Field>
        <Field label="Impact">
          <select name="severity" defaultValue="medium" className={inputClass}>
            <option value="low">Low — minor inconvenience</option>
            <option value="medium">Medium — feature is partly affected</option>
            <option value="high">High — cannot use an important feature</option>
          </select>
        </Field>
      </div>
      <Field label="What happened?">
        <textarea
          name="description"
          required
          minLength={20}
          maxLength={5000}
          rows={4}
          className={inputClass}
          placeholder="Describe the issue and what you were trying to do."
        />
      </Field>
      <Field label="Steps to reproduce (optional)">
        <textarea name="steps" maxLength={3000} rows={3} className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What did you expect? (optional)">
          <textarea name="expected" maxLength={2000} rows={3} className={inputClass} />
        </Field>
        <Field label="What happened instead? (optional)">
          <textarea name="actual" maxLength={2000} rows={3} className={inputClass} />
        </Field>
      </div>
      <p className="text-xs text-zinc-500">
        Your account name and email are attached so the team can follow up. Don&apos;t
        include passwords, payment-card details, or other sensitive information.
      </p>
      {error && <p role="alert" className="text-sm text-brand-red">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="rounded-full bg-brand-red px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-red-dark disabled:opacity-60"
      >
        {submitting ? "Sending..." : "Submit bug report"}
      </button>
    </form>
  );
}
