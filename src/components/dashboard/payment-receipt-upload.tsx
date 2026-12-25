"use client";

import { useState } from "react";

const MAX_RECEIPT_BYTES = 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function PaymentReceiptUpload({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type) || file.size > MAX_RECEIPT_BYTES) {
      onChange("");
      setError("Choose a PNG, JPEG, or WebP receipt under 1MB.");
      event.currentTarget.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        onChange("");
        setError("Could not read the selected receipt. Please try again.");
        return;
      }
      onChange(reader.result);
      setError(null);
    };
    reader.onerror = () => {
      onChange("");
      setError("Could not read the selected receipt. Please try again.");
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="w-full">
      <label className="block text-xs font-medium text-zinc-600">
        Payment receipt (required; PNG, JPEG, or WebP, max 1MB)
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          required={!value}
          onChange={handleChange}
          className="mt-1 block w-full text-xs file:mr-3 file:rounded-full file:border-0 file:bg-zinc-200 file:px-3 file:py-1.5 file:font-semibold"
        />
      </label>
      {value && <p className="mt-1 text-xs text-green-700">Receipt attached.</p>}
      {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
