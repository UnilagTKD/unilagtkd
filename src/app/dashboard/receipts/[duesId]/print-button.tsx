"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="ui-btn ui-btn-primary px-5 py-2 text-sm"
    >
      Download / Print receipt
    </button>
  );
}
