import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import { useDeleteEdition, useEdition, useUpdateWork } from "../api/hooks";
import EditionPicker from "../components/EditionPicker";
import ProgressUpdater from "../components/ProgressUpdater";
import ReadingHistoryTimeline from "../components/ReadingHistoryTimeline";
import GenreEditor from "../components/GenreEditor";

export default function BookDetail() {
  const params = useParams<{ editionId: string }>();
  const editionId = Number(params.editionId);
  const navigate = useNavigate();
  const { data: edition, isLoading } = useEdition(editionId);
  const updateWork = useUpdateWork(edition?.work.id ?? -1);
  const deleteEdition = useDeleteEdition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (isLoading || !edition) {
    return <p className="text-sm text-stone-500">Loading…</p>;
  }

  const activeLog =
    edition.reading_logs.find((log) => log.status === "want_to_read" || log.status === "reading") ?? null;
  const historyLogs = edition.reading_logs.filter(
    (log) => log.status === "finished" || log.status === "dnf",
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-6 sm:flex-row">
        {edition.cover_url && (
          <img
            src={edition.cover_url}
            alt={edition.work.title}
            className="h-64 w-44 self-start rounded-lg object-cover shadow-lg"
          />
        )}
        <div className="flex-1 space-y-3">
          <div>
            <h1 className="text-2xl font-semibold text-stone-100">{edition.work.title}</h1>
            {edition.work.subtitle && <p className="text-stone-400">{edition.work.subtitle}</p>}
            <p className="mt-1 text-sm text-stone-400">
              {edition.work.authors.map((a) => a.name).join(", ") || "Unknown author"}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm text-stone-400 sm:grid-cols-3">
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
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-400">Progress</h2>
        <ProgressUpdater editionId={editionId} pageCount={edition.page_count} activeLog={activeLog} />
      </section>

      {edition.sibling_editions.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-400">
            Other editions you own
          </h2>
          <EditionPicker editions={edition.sibling_editions} />
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-400">
          Reading history
        </h2>
        <ReadingHistoryTimeline editionId={editionId} logs={historyLogs} />
      </section>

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
