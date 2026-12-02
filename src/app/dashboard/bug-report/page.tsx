import { BugReportForm } from "./bug-report-form";

export default function BugReportPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-brand-black">Report a bug</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Tell us when something on the portal doesn&apos;t work as expected. Clear
          steps help the team investigate.
        </p>
      </header>
      <BugReportForm />
    </div>
  );
}
