import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { ApiError } from "../api/client";
import { useCreateEdition, useCreateWishlistItem, useLookup, useUploadCover, useWishlistItem } from "../api/hooks";
import type { AuthorInput, BookCategory, EditionFormat } from "../api/types";
import BarcodeScanner from "../components/BarcodeScanner";
import CoverEditor from "../components/CoverEditor";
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
  coverFile: File | null;
  language: string;
  authors: AuthorInput[];
  genreNames: string[];
}

export default function AddBook() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const wishlistItemIdParam = searchParams.get("wishlistItemId");
  const wishlistItemId = wishlistItemIdParam ? Number(wishlistItemIdParam) : NaN;
  // Converting a wishlist item into a real shared library entry re-runs this same
  // form/dedup flow, pre-filled from the saved snapshot instead of a fresh lookup —
  // the shared library may have changed since the item was wishlisted.
  const isConverting = Number.isFinite(wishlistItemId);

  const [tab, setTab] = useState<Tab>("scan");
  const [manualIsbn, setManualIsbn] = useState("");
  const [activeIsbn, setActiveIsbn] = useState<string | null>(null);
  const lookup = useLookup(isConverting ? null : activeIsbn);
  const wishlistItem = useWishlistItem(isConverting ? wishlistItemId : NaN);
  const createEdition = useCreateEdition();
  const uploadCover = useUploadCover();
  const [coverUploadFailure, setCoverUploadFailure] = useState<{ editionId: number; message: string } | null>(null);
  const createWishlistItem = useCreateWishlistItem();

  const [linkDecision, setLinkDecision] = useState<"ask" | "link" | "new">("ask");
  const [form, setForm] = useState<FormState | null>(null);

  const existingEdition = isConverting ? null : lookup.data?.existing_edition ?? null;

  useEffect(() => {
    if (!isConverting && lookup.data && !lookup.data.existing_edition) {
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
        coverFile: null,
        language: lookup.data.language ?? "",
        authors: lookup.data.authors,
        genreNames: lookup.data.suggested_genres.map((g) => g.label),
      });
      setLinkDecision(lookup.data.candidate_work ? "ask" : "new");
    }
  }, [isConverting, lookup.data]);

  useEffect(() => {
    if (isConverting && wishlistItem.data) {
      const item = wishlistItem.data;
      setForm({
        title: item.title,
        subtitle: item.subtitle ?? "",
        description: item.description ?? "",
        publisher: item.publisher ?? "",
        publishedDate: item.published_date ?? "",
        pageCount: item.page_count?.toString() ?? "",
        format: item.format,
        category: item.category ?? null,
        coverUrl: item.cover_url ?? "",
        coverFile: null,
        language: item.language ?? "",
        // Wishlist items only ever store author names, not bio/birth_date enrichment.
        authors: item.authors.map((name) => ({ name })),
        genreNames: item.genre_names,
      });
      setLinkDecision(item.candidate_work ? "ask" : "new");
    }
  }, [isConverting, wishlistItem.data]);

  const activeSource = isConverting ? wishlistItem.data : lookup.data;
  const isLoadingSource = isConverting ? wishlistItem.isLoading : lookup.isLoading;
  const sourceError = isConverting ? wishlistItem.error : lookup.error;
  const isSourceError = isConverting ? wishlistItem.isError : lookup.isError;

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (manualIsbn.trim()) setActiveIsbn(manualIsbn.trim());
  }

  function resetForm() {
    if (isConverting) {
      navigate("/wishlist");
      return;
    }
    setForm(null);
    setActiveIsbn(null);
    setManualIsbn("");
  }

  async function handleSaveToLibrary() {
    if (!form || !activeSource) return;
    const isLinking = linkDecision === "link";
    const edition = await createEdition.mutateAsync({
      isbn13: activeSource.isbn13 ?? undefined,
      isbn10: activeSource.isbn10 ?? undefined,
      publisher: form.publisher || undefined,
      published_date: form.publishedDate || undefined,
      page_count: form.pageCount ? Number(form.pageCount) : undefined,
      format: form.format,
      cover_url: form.coverUrl || undefined,
      language: form.language || undefined,
      metadata_source: activeSource.metadata_source,
      raw_metadata: activeSource.raw_metadata,
      open_library_work_id: activeSource.open_library_work_id ?? undefined,
      link_to_work_id: isLinking ? activeSource.candidate_work?.work_id : undefined,
      title: isLinking ? undefined : form.title,
      subtitle: isLinking ? undefined : form.subtitle || undefined,
      description: isLinking ? undefined : form.description || undefined,
      authors: isLinking ? undefined : form.authors,
      category: isLinking ? undefined : form.category ?? undefined,
      genre_names: form.genreNames,
      source_wishlist_item_id: isConverting ? wishlistItemId : undefined,
    });
    if (form.coverFile) {
      try {
        await uploadCover.mutateAsync({ editionId: edition.id, file: form.coverFile });
      } catch (err) {
        // The book is saved by now, so stay here (re-saving would hit the duplicate check)
        // and point at the new book instead of silently dropping the upload.
        const message = err instanceof ApiError ? err.message : "Upload failed";
        setCoverUploadFailure({ editionId: edition.id, message });
        return;
      }
    }
    navigate(`/editions/${edition.id}`);
  }

  async function handleAddToWishlist() {
    if (!form || !lookup.data) return;
    await createWishlistItem.mutateAsync({
      isbn13: lookup.data.isbn13 ?? undefined,
      isbn10: lookup.data.isbn10 ?? undefined,
      title: form.title,
      subtitle: form.subtitle || undefined,
      description: form.description || undefined,
      authors: form.authors.map((a) => a.name),
      publisher: form.publisher || undefined,
      published_date: form.publishedDate || undefined,
      page_count: form.pageCount ? Number(form.pageCount) : undefined,
      format: form.format,
      category: form.category ?? undefined,
      cover_url: form.coverUrl || undefined,
      language: form.language || undefined,
      metadata_source: lookup.data.metadata_source,
      raw_metadata: lookup.data.raw_metadata,
      open_library_work_id: lookup.data.open_library_work_id ?? undefined,
      genre_names: form.genreNames,
    });
    navigate("/wishlist");
  }

  const awaitingLinkDecision = !!activeSource?.candidate_work && linkDecision === "ask";
  const saveError = createEdition.error ?? createWishlistItem.error;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-xl font-semibold">{isConverting ? "Add to your library" : "Add a book"}</h1>

      {!isConverting && !form && !existingEdition && (
        <div className="flex gap-2">
          <TabButton active={tab === "scan"} onClick={() => setTab("scan")}>
            Scan
          </TabButton>
          <TabButton active={tab === "manual"} onClick={() => setTab("manual")}>
            Enter ISBN
          </TabButton>
        </div>
      )}

      {!isConverting && !form && !existingEdition && tab === "scan" && <BarcodeScanner onDetected={setActiveIsbn} />}

      {!isConverting && !form && !existingEdition && tab === "manual" && (
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <input
            value={manualIsbn}
            onChange={(e) => setManualIsbn(e.target.value)}
            placeholder="ISBN-10 or ISBN-13"
            className="flex-1 rounded-md border border-stone-700 bg-stone-900 px-3 py-2 text-sm outline-hidden focus:border-amber-500"
          />
          <button
            type="submit"
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500"
          >
            Look up
          </button>
        </form>
      )}

      {isLoadingSource && <p className="text-sm text-stone-500">Looking up metadata…</p>}
      {isSourceError && (
        <p className="text-sm text-red-400">
          {sourceError instanceof ApiError ? sourceError.message : "Lookup failed"}
        </p>
      )}

      {existingEdition && (
        <div className="flex gap-4 rounded-lg border border-amber-700/50 bg-amber-950/30 p-4 text-sm">
          {existingEdition.cover_url && (
            <img src={existingEdition.cover_url} alt="" className="h-20 w-14 shrink-0 rounded-sm object-cover" />
          )}
          <div className="space-y-3">
            <p className="text-stone-200">
              <span className="font-semibold">{existingEdition.title}</span> is already in your library.
            </p>
            <div className="flex gap-2">
              <Link
                to={`/editions/${existingEdition.edition_id}`}
                className="rounded-md bg-amber-600 px-3 py-1.5 font-medium text-stone-950 hover:bg-amber-500"
              >
                View book
              </Link>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-md bg-stone-800 px-3 py-1.5 text-stone-200 hover:bg-stone-700"
              >
                Scan another
              </button>
            </div>
          </div>
        </div>
      )}

      {form && activeSource && !existingEdition && (
        <div className="space-y-4">
          {activeSource.candidate_work && linkDecision === "ask" && (
            <WorkMatchConfirm
              candidateTitle={activeSource.candidate_work.title}
              onLink={() => setLinkDecision("link")}
              onCreateNew={() => setLinkDecision("new")}
            />
          )}

          <div className="flex gap-4">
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

          <CoverEditor
            coverUrl={form.coverUrl}
            coverFile={form.coverFile}
            onChange={({ coverUrl, coverFile }) => setForm({ ...form, coverUrl, coverFile })}
          />

          <Field label="Genres">
            <GenreEditor
              value={form.genreNames}
              onChange={(genreNames) => setForm({ ...form, genreNames })}
            />
          </Field>

          {coverUploadFailure && (
            <p className="text-sm text-red-400">
              The book was saved, but the cover upload failed: {coverUploadFailure.message}.{" "}
              <Link className="underline" to={`/editions/${coverUploadFailure.editionId}`}>
                Open the book
              </Link>{" "}
              to try again.
            </p>
          )}
          {saveError && (
            <p className="text-sm text-red-400">
              {saveError instanceof ApiError ? saveError.message : "Could not save"}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveToLibrary}
              disabled={createEdition.isPending || awaitingLinkDecision}
              className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500 disabled:opacity-50"
            >
              {createEdition.isPending ? "Saving…" : "Save to library"}
            </button>
            {!isConverting && (
              <button
                type="button"
                onClick={handleAddToWishlist}
                disabled={createWishlistItem.isPending || awaitingLinkDecision}
                className="rounded-md bg-stone-700 px-4 py-2 text-sm font-medium text-stone-100 hover:bg-stone-600 disabled:opacity-50"
              >
                {createWishlistItem.isPending ? "Saving…" : "Add to wishlist"}
              </button>
            )}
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
