import { useState } from "react";

import { ApiError } from "../api/client";
import { useUpdateEdition, useUpdateWork, useUploadCover } from "../api/hooks";
import type { AuthorInput, BookCategory, EditionDetail, EditionFormat } from "../api/types";
import { CATEGORY_OPTIONS } from "../lib/categoryOptions";
import { FORMAT_OPTIONS } from "../lib/formatOptions";
import AuthorsInput from "./AuthorsInput";
import CoverEditor from "./CoverEditor";
import Field from "./Field";
import GenreEditor from "./GenreEditor";

interface BookEditFormProps {
  edition: EditionDetail;
  onClose: () => void;
}

export default function BookEditForm({ edition, onClose }: BookEditFormProps) {
  const { work } = edition;
  const updateWork = useUpdateWork(work.id);
  const updateEdition = useUpdateEdition(edition.id);
  const uploadCover = useUploadCover();

  const savedGenres = work.genres.map((g) => g.label);
  const [form, setForm] = useState({
    title: work.title,
    subtitle: work.subtitle ?? "",
    description: work.description ?? "",
    authors: work.authors.map((a) => ({ name: a.name, bio: a.bio, birth_date: a.birth_date })) as AuthorInput[],
    category: work.category ?? null,
    genreNames: savedGenres,
    publisher: edition.publisher ?? "",
    publishedDate: edition.published_date ?? "",
    pageCount: edition.page_count?.toString() ?? "",
    format: edition.format,
    coverUrl: edition.cover_url ?? "",
    coverFile: null as File | null,
    language: edition.language ?? "",
  });
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }));

  async function save() {
    const genresChanged = form.genreNames.join("\n") !== savedGenres.join("\n");
    try {
      await Promise.all([
        updateWork.mutateAsync({
          title: form.title,
          subtitle: form.subtitle || undefined,
          description: form.description || undefined,
          authors: form.authors,
          category: form.category ?? undefined,
          genre_names: genresChanged ? form.genreNames : undefined,
        }),
        updateEdition.mutateAsync({
          publisher: form.publisher || undefined,
          published_date: form.publishedDate || undefined,
          page_count: form.pageCount ? Number(form.pageCount) : undefined,
          format: form.format,
          // null (not undefined) so clearing the field actually removes the cover.
          cover_url: form.coverUrl || null,
          language: form.language || undefined,
        }),
      ]);
      // Uploaded after the edition PATCH: the server sets cover_url itself on upload.
      if (form.coverFile) await uploadCover.mutateAsync({ editionId: edition.id, file: form.coverFile });
    } catch {
      return; // shown below from the mutation's own error
    }
    onClose();
  }

  const saving = updateWork.isPending || updateEdition.isPending || uploadCover.isPending;
  const error = updateWork.error ?? updateEdition.error ?? uploadCover.error;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="page-title">Edit book</h1>

      <section className="card space-y-4 p-4 sm:p-6">
        <h2 className="section-title">The book</h2>
        <Field label="Title">
          <input value={form.title} onChange={(e) => set({ title: e.target.value })} className="input" />
        </Field>
        <Field label="Subtitle">
          <input value={form.subtitle} onChange={(e) => set({ subtitle: e.target.value })} className="input" />
        </Field>
        <Field label="Authors">
          <AuthorsInput value={form.authors} onChange={(authors) => set({ authors })} />
        </Field>
        <Field label="Description">
          <textarea
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
            rows={5}
            className="input"
          />
        </Field>
        <Field label="Category">
          <select
            value={form.category ?? ""}
            onChange={(e) => set({ category: (e.target.value || null) as BookCategory | null })}
            className="input"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Genres" group>
          <GenreEditor value={form.genreNames} onChange={(genreNames) => set({ genreNames })} />
        </Field>
      </section>

      <section className="card space-y-4 p-4 sm:p-6">
        <h2 className="section-title">This edition</h2>
        <CoverEditor coverUrl={form.coverUrl} coverFile={form.coverFile} onChange={set} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Publisher">
            <input value={form.publisher} onChange={(e) => set({ publisher: e.target.value })} className="input" />
          </Field>
          <Field label="Published">
            <input
              value={form.publishedDate}
              onChange={(e) => set({ publishedDate: e.target.value })}
              placeholder="YYYY-MM-DD"
              className="input"
            />
          </Field>
          <Field label="Page count">
            <input
              type="number"
              value={form.pageCount}
              onChange={(e) => set({ pageCount: e.target.value })}
              className="input"
            />
          </Field>
          <Field label="Format">
            <select
              value={form.format}
              onChange={(e) => set({ format: e.target.value as EditionFormat })}
              className="input"
            >
              {FORMAT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Language code">
            <input
              value={form.language}
              onChange={(e) => set({ language: e.target.value })}
              placeholder="en"
              className="input"
            />
          </Field>
        </div>
      </section>

      {error && (
        <p className="text-sm text-red-400">{error instanceof ApiError ? error.message : "Could not save"}</p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={save} disabled={saving || !form.title.trim()} className="btn btn-primary">
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button type="button" onClick={onClose} className="btn btn-secondary">
          Cancel
        </button>
      </div>
    </div>
  );
}
