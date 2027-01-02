import { useRef, useState } from "react";

import Field from "./Field";

export const MAX_COVER_BYTES = 10 * 1024 * 1024;

interface CoverEditorProps {
  /** Current cover URL (external, or this app's own /api/editions/:id/cover path). */
  coverUrl: string;
  /** A newly chosen image that hasn't been uploaded yet — uploaded by the parent on save. */
  coverFile: File | null;
  onChange: (next: { coverUrl: string; coverFile: File | null }) => void;
}

export default function CoverEditor({ coverUrl, coverFile, onChange }: CoverEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = coverFile ? filePreview : coverUrl;

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file isn't an image.");
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setError("Image is larger than 10 MB.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setFilePreview(reader.result as string);
    reader.readAsDataURL(file);
    onChange({ coverUrl, coverFile: file });
  }

  return (
    <div className="space-y-1">
      <span className="eyebrow">Cover</span>
      <div className="flex gap-4">
        <div className="flex h-40 w-28 shrink-0 items-center justify-center overflow-hidden rounded bg-raised text-xs text-stone-400">
          {preview ? (
            <img src={preview} alt="Cover preview" className="h-full w-full object-cover" />
          ) : (
            "No cover"
          )}
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = ""; // allow re-picking the same file
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn btn-secondary"
            >
              Upload image
            </button>
            {preview && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onChange({ coverUrl: "", coverFile: null });
                }}
                className="btn btn-secondary"
              >
                Remove cover
              </button>
            )}
          </div>
          {coverFile && (
            <p className="text-xs text-stone-400">{coverFile.name} will be uploaded when you save.</p>
          )}
          {error && <p className="text-xs text-red-400">{error}</p>}
          <Field label="Or paste an image URL">
            <input
              value={coverUrl.startsWith("/api/") ? "" : coverUrl}
              placeholder={coverUrl.startsWith("/api/") ? "Using an uploaded image" : "https://…"}
              onChange={(e) => onChange({ coverUrl: e.target.value, coverFile: null })}
              className="input"
            />
          </Field>
        </div>
      </div>
    </div>
  );
}
