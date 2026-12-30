import { useRef, useState } from "react";

import { ApiError } from "../api/client";
import { useImportLibrary } from "../api/hooks";

export default function Backup() {
  const importLibrary = useImportLibrary();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const summary = importLibrary.data;

  async function handleImport() {
    if (!file) return;
    await importLibrary.mutateAsync(file).catch(() => undefined); // error is shown below
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <h1 className="text-xl font-semibold">Import / Export</h1>

      <section className="space-y-3">
        <h2 className="font-medium">Export your library</h2>
        <p className="text-sm text-stone-400">
          Downloads one file with every book, author, genre and edition, including uploaded covers. Reading history and
          wishlists are personal to each account and aren&rsquo;t included.
        </p>
        <a
          href="/api/library/export"
          download
          className="inline-block rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500"
        >
          Download export
        </a>
      </section>

      <section className="space-y-3 border-t border-stone-800 pt-6">
        <h2 className="font-medium">Import a library</h2>
        <p className="text-sm text-stone-400">
          Choose a file exported from Bookshelf. Books are added if they&rsquo;re new and matched by ISBN otherwise, so
          nothing you already have is changed or deleted, and importing the same file twice is safe.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => {
              importLibrary.reset();
              setFile(e.target.files?.[0] ?? null);
            }}
            className="text-sm text-stone-300 file:mr-3 file:rounded-md file:border-0 file:bg-stone-800 file:px-3 file:py-1.5 file:text-sm file:text-stone-200 hover:file:bg-stone-700"
          />
          <button
            type="button"
            onClick={handleImport}
            disabled={!file || importLibrary.isPending}
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500 disabled:opacity-50"
          >
            {importLibrary.isPending ? "Importing…" : "Import"}
          </button>
        </div>

        {importLibrary.isError && (
          <p className="text-sm text-red-400">
            {importLibrary.error instanceof ApiError ? importLibrary.error.message : "Import failed"}
          </p>
        )}

        {summary && (
          <div className="space-y-2 rounded-lg border border-stone-800 bg-stone-900 p-4 text-sm">
            <p className="font-medium text-stone-200">Import finished</p>
            <ul className="space-y-0.5 text-stone-400">
              <li>{summary.works_added} new books added</li>
              <li>{summary.works_matched} already in your library (left unchanged)</li>
              <li>
                {summary.editions_added} editions added, {summary.editions_skipped} skipped
              </li>
              <li>{summary.covers_imported} covers imported</li>
            </ul>
            {summary.problems.length > 0 && (
              <div className="pt-2">
                <p className="font-medium text-red-400">{summary.problems.length} couldn&rsquo;t be imported</p>
                <ul className="mt-1 space-y-0.5 text-stone-400">
                  {summary.problems.map((problem, i) => (
                    <li key={i}>
                      <span className="text-stone-300">{problem.title || "(untitled)"}</span>: {problem.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
