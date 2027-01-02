import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError } from "../api/client";
import { useDeleteEdition, useEdition } from "../api/hooks";
import type { BookCategory, EditionDetail } from "../api/types";
import BookEditForm from "../components/BookEditForm";
import Cover from "../components/Cover";
import EditionPicker from "../components/EditionPicker";
import Icon from "../components/Icon";
import ProgressUpdater from "../components/ProgressUpdater";
import ReadingHistoryTimeline from "../components/ReadingHistoryTimeline";
import { formatDate, genreName, languageName } from "../lib/display";
import { FORMAT_OPTIONS } from "../lib/formatOptions";

const CATEGORY_LABEL: Record<BookCategory, string> = {
  fiction: "Fiction",
  nonfiction: "Non-fiction",
};

export default function BookDetail() {
  const params = useParams<{ editionId: string }>();
  const { data: edition, isError, error } = useEdition(Number(params.editionId));
  const [editing, setEditing] = useState(false);

  function showEditor(open: boolean) {
    setEditing(open);
    window.scrollTo(0, 0);
  }

  if (isError && !edition) {
    return (
      <div className="space-y-3">
        <h1 className="page-title">Book unavailable</h1>
        <p className="text-stone-400">{error instanceof ApiError ? error.message : "Could not load this book."}</p>
        <Link to="/" className="btn btn-secondary">
          Back to library
        </Link>
      </div>
    );
  }
  if (!edition) {
    return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading book" />;
  }
  if (editing) {
    return <BookEditForm edition={edition} onClose={() => showEditor(false)} />;
  }
  return <BookView edition={edition} onEdit={() => showEditor(true)} />;
}

function BookView({ edition, onEdit }: { edition: EditionDetail; onEdit: () => void }) {
  const { work } = edition;
  const author = work.authors.map((a) => a.name).join(", ") || "Unknown author";
  const activeLog =
    edition.reading_logs.find((log) => log.status === "want_to_read" || log.status === "reading") ?? null;
  const historyLogs = edition.reading_logs.filter((log) => log.status === "finished" || log.status === "dnf");
  const bios = work.authors.filter((a) => a.bio);

  // Only what's known: blanks and the catch-all "other" format say nothing useful.
  const details: [string, string | null | undefined][] = [
    ["Pages", edition.page_count ? edition.page_count.toLocaleString() : null],
    [
      "Format",
      edition.format === "other" ? null : FORMAT_OPTIONS.find((opt) => opt.value === edition.format)?.label,
    ],
    ["Published", edition.published_date && formatDate(edition.published_date)],
    ["Publisher", edition.publisher],
    ["Language", edition.language && languageName(edition.language)],
    ["ISBN", edition.isbn13 ?? edition.isbn10],
  ];
  const knownDetails = details.filter(([, value]) => value);

  return (
    <div className="space-y-10">
      <section className="relative isolate -mx-4 -mt-6 overflow-hidden px-4 pt-8 pb-8 md:mx-0 md:mt-0 md:rounded-3xl md:bg-surface md:p-10 md:ring-1 md:ring-line">
        {edition.cover_url && (
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <img src={edition.cover_url} alt="" className="h-full w-full scale-125 object-cover opacity-45 blur-3xl" />
            <div className="absolute inset-0 bg-linear-to-b from-canvas/40 to-canvas md:bg-linear-to-r md:from-canvas/30 md:to-canvas/85" />
          </div>
        )}

        <button type="button" onClick={onEdit} className="btn btn-ghost absolute top-3 right-3 px-3 text-stone-300">
          <Icon name="edit" className="h-4 w-4" />
          Edit
        </button>

        <div className="flex flex-col items-center gap-8 md:flex-row md:items-start md:gap-10">
          <Cover url={edition.cover_url} title={work.title} author={author} className="w-44 rounded-lg md:w-60" />

          <div className="w-full min-w-0 flex-1 space-y-6 md:pt-4">
            <div className="text-center md:pr-20 md:text-left">
              {work.category && <p className="text-sm text-amber-400">{CATEGORY_LABEL[work.category]}</p>}
              <h1 className="mt-1 font-display text-3xl leading-tight font-semibold tracking-tight text-balance text-stone-50 md:text-5xl">
                {work.title}
              </h1>
              {work.subtitle && <p className="mt-2 text-lg text-balance text-stone-300">{work.subtitle}</p>}
              <p className="mt-3 text-stone-300">by {author}</p>
            </div>

            {work.genres.length > 0 && (
              <ul className="flex flex-wrap justify-center gap-2 md:justify-start" aria-label="Genres">
                {work.genres.map((genre) => (
                  <li key={genre.id}>
                    <Link to={`/genres/${genre.id}`} title={genre.label} className="chip chip-link">
                      {genreName(genre)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className={activeLog?.status === "reading" ? "" : "flex justify-center md:justify-start"}>
              <ProgressUpdater
                editionId={edition.id}
                pageCount={edition.page_count}
                activeLog={activeLog}
                hasFinished={historyLogs.some((log) => log.status === "finished")}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-10">
          {(work.description || bios.length > 0) && (
            <section className="space-y-4">
              <h2 className="section-title">About</h2>
              {work.description && (
                <p className="max-w-prose leading-relaxed whitespace-pre-line text-stone-300">{work.description}</p>
              )}
              {bios.map((a) => (
                <p key={a.id} className="max-w-prose text-sm leading-relaxed text-stone-400">
                  <span className="font-medium text-stone-200">{a.name}: </span>
                  {a.bio}
                </p>
              ))}
            </section>
          )}

          <section className="space-y-4">
            <h2 className="section-title">Reading history</h2>
            <ReadingHistoryTimeline editionId={edition.id} logs={historyLogs} />
          </section>

          {edition.sibling_editions.length > 0 && (
            <section className="space-y-4">
              <h2 className="section-title">Other editions you own</h2>
              <EditionPicker editions={edition.sibling_editions} />
            </section>
          )}
        </div>

        <aside className="space-y-6">
          {knownDetails.length > 0 && (
            <section className="card p-5">
              <h2 className="section-title">Details</h2>
              <dl className="mt-3 divide-y divide-line text-sm">
                {knownDetails.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-stone-400">{label}</dt>
                    <dd className="min-w-0 text-right break-words text-stone-100">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <DeleteBook editionId={edition.id} />
        </aside>
      </div>
    </div>
  );
}

function DeleteBook({ editionId }: { editionId: number }) {
  const navigate = useNavigate();
  const deleteEdition = useDeleteEdition();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="btn btn-ghost hover:text-red-400">
        Delete this book
      </button>
    );
  }
  return (
    <div className="card space-y-3 p-5 text-sm">
      <p className="text-stone-200">Delete this book and its reading history? This can’t be undone.</p>
      {deleteEdition.isError && (
        <p className="text-red-400">
          {deleteEdition.error instanceof ApiError ? deleteEdition.error.message : "Could not delete"}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => deleteEdition.mutate(editionId, { onSuccess: () => navigate("/") })}
          disabled={deleteEdition.isPending}
          className="btn btn-danger"
        >
          {deleteEdition.isPending ? "Deleting…" : "Delete"}
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="btn btn-secondary">
          Keep it
        </button>
      </div>
    </div>
  );
}
