import { useState } from "react";
import { Link } from "react-router-dom";

import { useWorks } from "../api/hooks";
import type { ReadingStatus, Work } from "../api/types";
import ContinueReading from "../components/ContinueReading";
import Icon from "../components/Icon";
import WorkGrid from "../components/WorkGrid";
import WorkList from "../components/WorkList";
import { READING_STATUS_LABEL } from "../lib/readingStatus";

type ViewMode = "grid" | "list";
type SortMode = "title" | "author" | "recent";
type StatusFilter = "all" | "unread" | ReadingStatus;

const VIEW_STORAGE_KEY = "bookshelf:library-view";
const SORT_STORAGE_KEY = "bookshelf:library-sort";

const SORT_LABEL: Record<SortMode, string> = {
  title: "Title",
  author: "Author",
  recent: "Recently added",
};

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "reading", label: READING_STATUS_LABEL.reading },
  { value: "want_to_read", label: READING_STATUS_LABEL.want_to_read },
  { value: "finished", label: READING_STATUS_LABEL.finished },
  { value: "unread", label: "Not started" },
  { value: "dnf", label: READING_STATUS_LABEL.dnf },
];

const SORTERS: Record<SortMode, (a: Work, b: Work) => number> = {
  title: (a, b) => a.title.localeCompare(b.title),
  author: (a, b) =>
    (a.authors[0]?.name ?? "").localeCompare(b.authors[0]?.name ?? "") || a.title.localeCompare(b.title),
  // Ids are handed out in insertion order.
  recent: (a, b) => b.id - a.id,
};

function loadStoredView(): ViewMode {
  return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
}

function loadStoredSort(): SortMode {
  const stored = localStorage.getItem(SORT_STORAGE_KEY);
  return stored === "title" || stored === "author" ? stored : "recent";
}

function matches(work: Work, filter: StatusFilter): boolean {
  return filter === "all" || (work.reading_status ?? "unread") === filter;
}

export default function Library() {
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>(loadStoredView);
  const [sort, setSort] = useState<SortMode>(loadStoredSort);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const { data, isLoading, isError } = useWorks({ search: search.trim() || undefined });

  const works = data?.filter((work) => work.editions.length > 0) ?? [];
  const shown = works.filter((work) => matches(work, filter)).sort(SORTERS[sort]);
  const searching = search.trim() !== "";

  function changeView(next: ViewMode) {
    setView(next);
    localStorage.setItem(VIEW_STORAGE_KEY, next);
  }

  function changeSort(next: SortMode) {
    setSort(next);
    localStorage.setItem(SORT_STORAGE_KEY, next);
  }

  if (!isLoading && !isError && !works.length && !searching) return <EmptyLibrary />;

  const emptyMessage = searching ? `Nothing matches “${search.trim()}”.` : "No books with this status.";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Your library</h1>
          <p className="mt-1 text-sm text-stone-400" aria-live="polite">
            {data ? `${works.length} ${works.length === 1 ? "book" : "books"}${searching ? " found" : ""}` : " "}
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or author…"
            aria-label="Search by title or author"
            className="input pl-9"
          />
        </div>
      </div>

      {!searching && filter === "all" && <ContinueReading />}

      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="-mx-4 flex max-w-[100vw] scrollbar-none gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:px-0">
            {FILTERS.map(({ value, label }) => {
              const count = works.filter((work) => matches(work, value)).length;
              if (!count && value !== "all" && value !== filter) return null;
              const active = value === filter;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(value)}
                  className={`chip shrink-0 transition-colors ${
                    active ? "bg-stone-100 font-medium text-stone-950" : "hover:bg-white/14"
                  }`}
                >
                  {label}
                  <span className={`text-xs tabular-nums ${active ? "text-stone-400" : "text-stone-400"}`}>{count}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {/* The list view sorts by clicking its column headers. */}
            {view === "grid" && (
              <select
                aria-label="Sort by"
                value={sort}
                onChange={(e) => changeSort(e.target.value as SortMode)}
                className="input w-auto"
              >
                {(Object.keys(SORT_LABEL) as SortMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {SORT_LABEL[mode]}
                  </option>
                ))}
              </select>
            )}
            <div className="segmented">
              <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => changeView("grid")}>
                <Icon name="grid" className="h-4 w-4" />
              </button>
              <button type="button" aria-label="List view" aria-pressed={view === "list"} onClick={() => changeView("list")}>
                <Icon name="list" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {isError ? (
          <p className="text-sm text-red-400">Couldn’t load your library. Reload the page to try again.</p>
        ) : view === "grid" ? (
          <WorkGrid works={shown} isLoading={isLoading} emptyMessage={emptyMessage} />
        ) : (
          <WorkList works={shown} isLoading={isLoading} emptyMessage={emptyMessage} />
        )}
      </section>
    </div>
  );
}

function EmptyLibrary() {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <Icon name="logo" className="h-12 w-12 text-amber-500" />
      <h1 className="page-title mt-6">Your shelf is empty</h1>
      <p className="mt-2 max-w-sm text-stone-400">
        Scan a barcode or type an ISBN, and the title, author and cover are filled in for you.
      </p>
      <Link to="/add" className="btn btn-primary mt-6">
        <Icon name="plus" className="h-4 w-4" />
        Add your first book
      </Link>
    </div>
  );
}
