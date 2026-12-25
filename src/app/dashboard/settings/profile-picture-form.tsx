"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PhotoUpload } from "@/components/form/photo-upload";
import { updateOwnProfilePicture } from "./actions";
import { Button } from "@/components/portal/button";

export function ProfilePictureForm({ initialPicture }: { initialPicture: string }) {
  const router = useRouter();
  const [picture, setPicture] = useState(initialPicture);
  const [changed, setChanged] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function savePicture() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const result = await updateOwnProfilePicture(picture);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setChanged(false);
      setSaved(true);
      router.refresh();
    } catch {
      setError("Could not update your picture. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="ui-card space-y-3 p-4 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-brand-black">Profile picture</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Change your picture here. It updates immediately and does not require profile
          detail approval.
        </p>
      </div>
      <PhotoUpload
        value={picture}
        onChange={(value) => {
          setPicture(value);
          setChanged(true);
          setSaved(false);
          setError(null);
        }}
        onUploadingChange={setUploading}
        itemLabel="picture"
        previewAlt="Profile picture preview"
        noValueLabel={"No picture\nselected"}
        helpText="PNG, JPEG, or WebP image under 2MB."
      />
      {error && <p role="alert" className="text-sm text-brand-red">{error}</p>}
      {saved && <p role="status" className="text-sm text-green-700">Profile picture updated.</p>}
      <Button busy={saving} saved={saved}
        type="button"
        onClick={savePicture}
        disabled={!changed || uploading || saving}
        className="ui-btn-primary px-6 py-2.5 text-sm"
      >
        {saving ? "Saving..." : "Save picture"}
      </Button>
    </section>
  );
}
