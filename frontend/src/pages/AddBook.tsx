import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import { useCreateEdition, useLookup } from "../api/hooks";
import type { AuthorInput, BookCategory, EditionFormat, EditionStatus } from "../api/types";
import BarcodeScanner from "../components/BarcodeScanner";
import Field from "../components/Field";
import GenreEditor from "../components/GenreEditor";
import WorkMatchConfirm from "../components/WorkMatchConfirm";
import { CATEGORY_OPTIONS } from "../lib/categoryOptions";
import { FORMAT_OPTIONS } from "../lib/formatOptions";

type Tab = "scan" | "manual";

interface FormState {
  title: string;
  subtitle: string;
  description: string;
  publisher: string;
  publishedDate: string;
  pageCount: string;
  format: EditionFormat;
  category: BookCategory | null;
  coverUrl: string;
  language: string;
  authors: AuthorInput[];
  genreNames: string[];
}

export default function AddBook() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("scan");
  const [manualIsbn, setManualIsbn] = useState("");
  const [activeIsbn, setActiveIsbn] = useState<string | null>(null);
  const lookup = useLookup(activeIsbn);
  const createEdition = useCreateEdition();

  const [linkDecision, setLinkDecision] = useState<"ask" | "link" | "new">("ask");
  const [form, setForm] = useState<FormState | null>(null);

  useEffect(() => {
    if (lookup.data) {
      setForm({
        title: lookup.data.title,
        subtitle: lookup.data.subtitle ?? "",
        description: lookup.data.description ?? "",
        publisher: lookup.data.publisher ?? "",
        publishedDate: lookup.data.published_date ?? "",
        pageCount: lookup.data.page_count?.toString() ?? "",
        format: lookup.data.format_guess,
        category: lookup.data.category_guess ?? null,
        coverUrl: lookup.data.cover_url ?? "",
        language: lookup.data.language ?? "",
        authors: lookup.data.authors,
        genreNames: lookup.data.suggested_genres,
      });
      setLinkDecision(lookup.data.candidate_work ? "ask" : "new");
    }
  }, [lookup.data]);

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (manualIsbn.trim()) setActiveIsbn(manualIsbn.trim());
  }

  function resetForm() {
    setForm(null);
    setActiveIsbn(null);
    setManualIsbn("");
  }

  async function handleSave(status: EditionStatus) {
    if (!form || !lookup.data) return;
    const isLinking = linkDecision === "link";
    const edition = await createEdition.mutateAsync({
      isbn13: lookup.data.isbn13 ?? undefined,
      isbn10: lookup.data.isbn10 ?? undefined,
      publisher: form.publisher || undefined,
      published_date: form.publishedDate || undefined,
      page_count: form.pageCount ? Number(form.pageCount) : undefined,
      format: form.format,
      cover_url: form.coverUrl || undefined,
      language: form.language || undefined,
      metadata_source: lookup.data.metadata_source,
      raw_metadata: lookup.data.raw_metadata,
      open_library_work_id: lookup.data.open_library_work_id ?? undefined,
      link_to_work_id: isLinking ? lookup.data.candidate_work?.work_id : undefined,
      title: isLinking ? undefined : form.title,
      subtitle: isLinking ? undefined : form.subtitle || undefined,
      description: isLinking ? undefined : form.description || undefined,
      authors: isLinking ? undefined : form.authors,
      category: isLinking ? undefined : form.category ?? undefined,
      genre_names: form.genreNames,
      status,
    });
    navigate(`/editions/${edition.id}`);
  }

  const awaitingLinkDecision = !!lookup.data?.candidate_work && linkDecision === "ask";

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-xl font-semibold">Add a book</h1>

      {!form && (
        <div className="flex gap-2">
          <TabButton active={tab === "scan"} onClick={() => setTab("scan")}>
            Scan
          </TabButton>
          <TabButton active={tab === "manual"} onClick={() => setTab("manual")}>
            Enter ISBN
          </TabButton>
        </div>
      )}

      {!form && tab === "scan" && <BarcodeScanner onDetected={setActiveIsbn} />}

      {!form && tab === "manual" && (
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            value={manualIsbn}
            onChange={(e) => setManualIsbn(e.target.value)}
            placeholder="ISBN-10 or ISBN-13"
            className="flex-1 rounded-md border border-stone-700 bg-stone-900 px-3 py-2 text-sm outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500"
          >
            Look up
          </button>
        </form>
      )}

      {lookup.isLoading && <p className="text-sm text-stone-500">Looking up metadata…</p>}
      {lookup.isError && (
        <p className="text-sm text-red-400">
          {lookup.error instanceof ApiError ? lookup.error.message : "Lookup failed"}
        </p>
      )}

      {form && lookup.data && (
        <div className="space-y-4">
          {lookup.data.candidate_work && linkDecision === "ask" && (
            <WorkMatchConfirm
              candidateTitle={lookup.data.candidate_work.title}
              onLink={() => setLinkDecision("link")}
              onCreateNew={() => setLinkDecision("new")}
            />
          )}

          <div className="flex gap-4">
            {form.coverUrl && (
              <img src={form.coverUrl} alt="" className="h-40 w-28 rounded object-cover" />
            )}
            <div className="flex-1 space-y-2">
              <Field label="Title">
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  disabled={linkDecision === "link"}
                  className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm disabled:opacity-50"
                />
              </Field>
              <Field label="Subtitle">
                <input
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  disabled={linkDecision === "link"}
                  className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm disabled:opacity-50"
                />
              </Field>
              <Field label="Authors">
                <input
                  value={form.authors.map((a) => a.name).join(", ")}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      authors: e.target.value
                        .split(",")
                        .map((name) => ({ name: name.trim() }))
                        .filter((a) => a.name),
                    })
                  }
                  disabled={linkDecision === "link"}
                  className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm disabled:opacity-50"
                />
              </Field>
            </div>
          </div>

          <Field label="Description">
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              disabled={linkDecision === "link"}
              rows={3}
              className="w-full resize-none rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm disabled:opacity-50"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Publisher">
              <input
                value={form.publisher}
                onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
              />
            </Field>
            <Field label="Published">
              <input
                value={form.publishedDate}
                onChange={(e) => setForm({ ...form, publishedDate: e.target.value })}
                className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
              />
            </Field>
            <Field label="Page count">
              <input
                type="number"
                value={form.pageCount}
                onChange={(e) => setForm({ ...form, pageCount: e.target.value })}
                className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
              />
            </Field>
            <Field label="Format">
              <select
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value as EditionFormat })}
                className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm"
              >
                {FORMAT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Category">
              <select
                value={form.category ?? ""}
                onChange={(e) =>
                  setForm({ ...form, category: (e.target.value || null) as BookCategory | null })
                }
                disabled={linkDecision === "link"}
                className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm disabled:opacity-50"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Genres">
            <GenreEditor
              value={form.genreNames}
              onChange={(genreNames) => setForm({ ...form, genreNames })}
            />
          </Field>

          {createEdition.isError && (
            <p className="text-sm text-red-400">
              {createEdition.error instanceof ApiError ? createEdition.error.message : "Could not save"}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSave("owned")}
              disabled={createEdition.isPending || awaitingLinkDecision}
              className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500 disabled:opacity-50"
            >
              {createEdition.isPending ? "Saving…" : "Save to library"}
            </button>
            <button
              type="button"
              onClick={() => handleSave("wishlist")}
              disabled={createEdition.isPending || awaitingLinkDecision}
              className="rounded-md bg-stone-700 px-4 py-2 text-sm font-medium text-stone-100 hover:bg-stone-600 disabled:opacity-50"
            >
              Add to wishlist
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-md bg-stone-800 px-4 py-2 text-sm text-stone-200 hover:bg-stone-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-sm font-medium ${
        active ? "bg-amber-600 text-stone-950" : "bg-stone-800 text-stone-300 hover:bg-stone-700"
      }`}
    >
      {children}
    </button>
  );
}
