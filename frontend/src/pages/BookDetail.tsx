import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import { useDeleteEdition, useEdition, useUpdateEdition, useUpdateWork } from "../api/hooks";
import type { AuthorInput, BookCategory, EditionFormat } from "../api/types";
import EditionPicker from "../components/EditionPicker";
import Field from "../components/Field";
import GenreEditor from "../components/GenreEditor";
import ProgressUpdater from "../components/ProgressUpdater";
import ReadingHistoryTimeline from "../components/ReadingHistoryTimeline";
import { CATEGORY_OPTIONS } from "../lib/categoryOptions";
import { FORMAT_OPTIONS } from "../lib/formatOptions";

const CATEGORY_LABEL: Record<BookCategory, string> = {
  fiction: "Fiction",
  nonfiction: "Non-fiction",
};

interface EditFormState {
  title: string;
  subtitle: string;
  description: string;
  authors: AuthorInput[];
  category: BookCategory | null;
  publisher: string;
  publishedDate: string;
  pageCount: string;
  format: EditionFormat;
  coverUrl: string;
  language: string;
}

export default function BookDetail() {
  const params = useParams<{ editionId: string }>();
  const editionId = Number(params.editionId);
  const navigate = useNavigate();
  const { data: edition, isLoading } = useEdition(editionId);
  const updateWork = useUpdateWork(edition?.work.id ?? -1);
  const updateEdition = useUpdateEdition(editionId);
  const deleteEdition = useDeleteEdition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editForm, setEditForm] = useState<EditFormState | null>(null);

  if (isLoading || !edition) {
    return <p className="text-sm text-stone-500">Loading…</p>;
  }

  const activeLog =
    edition.reading_logs.find((log) => log.status === "want_to_read" || log.status === "reading") ?? null;
  const historyLogs = edition.reading_logs.filter(
    (log) => log.status === "finished" || log.status === "dnf",
  );

  function startEditing() {
    setEditForm({
      title: edition!.work.title,
      subtitle: edition!.work.subtitle ?? "",
      description: edition!.work.description ?? "",
      authors: edition!.work.authors.map((a) => ({ name: a.name, bio: a.bio, birth_date: a.birth_date })),
      category: edition!.work.category ?? null,
      publisher: edition!.publisher ?? "",
      publishedDate: edition!.published_date ?? "",
      pageCount: edition!.page_count?.toString() ?? "",
      format: edition!.format,
      coverUrl: edition!.cover_url ?? "",
      language: edition!.language ?? "",
    });
  }

  async function saveEdits() {
    if (!editForm) return;
    await Promise.all([
      updateWork.mutateAsync({
        title: editForm.title,
        subtitle: editForm.subtitle || undefined,
        description: editForm.description || undefined,
        authors: editForm.authors,
        category: editForm.category ?? undefined,
      }),
      updateEdition.mutateAsync({
        publisher: editForm.publisher || undefined,
        published_date: editForm.publishedDate || undefined,
        page_count: editForm.pageCount ? Number(editForm.pageCount) : undefined,
        format: editForm.format,
        cover_url: editForm.coverUrl || undefined,
        language: editForm.language || undefined,
      }),
    ]);
    setEditForm(null);
  }

  const saving = updateWork.isPending || updateEdition.isPending;
  const saveError = updateWork.error ?? updateEdition.error;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-6 sm:flex-row">
        {(editForm ? editForm.coverUrl : edition.cover_url) && (
          <img
            src={editForm ? editForm.coverUrl : edition.cover_url!}
            alt={edition.work.title}
            className="h-64 w-44 self-start rounded-lg object-cover shadow-lg"
          />
        )}
        <div className="flex-1 space-y-3">
          {editForm ? (
            <div className="space-y-3">
              <Field label="Title">
                <input
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                />
              </Field>
              <Field label="Subtitle">
                <input
                  value={editForm.subtitle}
                  onChange={(e) => setEditForm({ ...editForm, subtitle: e.target.value })}
                  className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                />
              </Field>
              <Field label="Authors">
                <input
                  value={editForm.authors.map((a) => a.name).join(", ")}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      authors: e.target.value
                        .split(",")
                        .map((name) => ({ name: name.trim() }))
                        .filter((a) => a.name),
                    })
                  }
                  className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                />
              </Field>
              <Field label="Category">
                <select
                  value={editForm.category ?? ""}
                  onChange={(e) =>
                    setEditForm({ ...editForm, category: (e.target.value || null) as BookCategory | null })
                  }
                  className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Description">
                <textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  rows={3}
                  className="w-full resize-none rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Publisher">
                  <input
                    value={editForm.publisher}
                    onChange={(e) => setEditForm({ ...editForm, publisher: e.target.value })}
                    className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                  />
                </Field>
                <Field label="Published">
                  <input
                    value={editForm.publishedDate}
                    onChange={(e) => setEditForm({ ...editForm, publishedDate: e.target.value })}
                    className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                  />
                </Field>
                <Field label="Page count">
                  <input
                    type="number"
                    value={editForm.pageCount}
                    onChange={(e) => setEditForm({ ...editForm, pageCount: e.target.value })}
                    className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                  />
                </Field>
                <Field label="Format">
                  <select
                    value={editForm.format}
                    onChange={(e) =>
                      setEditForm({ ...editForm, format: e.target.value as EditionFormat })
                    }
                    className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                  >
                    {FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Cover URL">
                  <input
                    value={editForm.coverUrl}
                    onChange={(e) => setEditForm({ ...editForm, coverUrl: e.target.value })}
                    className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                  />
                </Field>
                <Field label="Language">
                  <input
                    value={editForm.language}
                    onChange={(e) => setEditForm({ ...editForm, language: e.target.value })}
                    className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
                  />
                </Field>
              </div>

              {saveError && (
                <p className="text-sm text-red-400">
                  {saveError instanceof ApiError ? saveError.message : "Could not save"}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={saveEdits}
                  disabled={saving}
                  className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditForm(null)}
                  className="rounded-md bg-stone-800 px-4 py-2 text-sm text-stone-200 hover:bg-stone-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold text-stone-100">{edition.work.title}</h1>
                  {edition.work.subtitle && <p className="text-stone-400">{edition.work.subtitle}</p>}
                  <p className="mt-1 text-sm text-stone-400">
                    {edition.work.authors.map((a) => a.name).join(", ") || "Unknown author"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startEditing}
                  className="shrink-0 text-sm text-stone-500 hover:text-stone-300"
                >
                  Edit details
                </button>
              </div>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-stone-400 sm:grid-cols-3">
                <DetailRow
                  label="Category"
                  value={edition.work.category ? CATEGORY_LABEL[edition.work.category] : "—"}
                />
                <DetailRow label="Format" value={edition.format.replace(/_/g, " ")} />
                <DetailRow label="Publisher" value={edition.publisher ?? "—"} />
                <DetailRow label="Published" value={edition.published_date ?? "—"} />
                <DetailRow label="Pages" value={edition.page_count?.toString() ?? "—"} />
                <DetailRow label="ISBN-13" value={edition.isbn13 ?? "—"} />
                <DetailRow label="Language" value={edition.language ?? "—"} />
              </dl>

              <div>
                <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Genres</span>
                <GenreEditor
                  value={edition.work.genres.map((g) => g.name)}
                  onChange={(genre_names) => updateWork.mutate({ genre_names })}
                />
              </div>

              {edition.work.description && (
                <p className="text-sm leading-relaxed text-stone-300">{edition.work.description}</p>
              )}

              {edition.work.authors.some((a) => a.bio) && (
                <div className="space-y-2">
                  {edition.work.authors
                    .filter((a) => a.bio)
                    .map((author) => (
                      <p key={author.id} className="text-xs text-stone-500">
                        <span className="font-medium text-stone-400">{author.name}: </span>
                        {author.bio}
                      </p>
                    ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {edition.status === "wishlist" ? (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-400">Wishlist</h2>
          <button
            type="button"
            onClick={() => updateEdition.mutate({ status: "owned" })}
            disabled={updateEdition.isPending}
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500 disabled:opacity-50"
          >
            {updateEdition.isPending ? "Adding…" : "Add to your library"}
          </button>
        </section>
      ) : (
        <>
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-400">Progress</h2>
            <ProgressUpdater editionId={editionId} pageCount={edition.page_count} activeLog={activeLog} />
          </section>

          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-400">
              Reading history
            </h2>
            <ReadingHistoryTimeline editionId={editionId} logs={historyLogs} />
          </section>
        </>
      )}

      {edition.sibling_editions.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-400">
            Other editions
          </h2>
          <EditionPicker editions={edition.sibling_editions} />
        </section>
      )}

      <section className="border-t border-stone-800 pt-6">
        {deleteEdition.isError && (
          <p className="mb-2 text-sm text-red-400">
            {deleteEdition.error instanceof ApiError ? deleteEdition.error.message : "Could not delete"}
          </p>
        )}
        {confirmingDelete ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-stone-400">Delete this book from your library?</span>
            <button
              type="button"
              onClick={() => deleteEdition.mutate(editionId, { onSuccess: () => navigate("/") })}
              disabled={deleteEdition.isPending}
              className="rounded-md bg-red-700 px-3 py-1.5 font-medium text-stone-100 hover:bg-red-600 disabled:opacity-50"
            >
              {deleteEdition.isPending ? "Deleting…" : "Confirm delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="rounded-md bg-stone-800 px-3 py-1.5 text-stone-300 hover:bg-stone-700"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="text-sm text-stone-500 hover:text-red-400"
          >
            Delete this book
          </button>
        )}
      </section>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-stone-600">{label}</dt>
      <dd className="text-stone-300">{value}</dd>
    </div>
  );
}
