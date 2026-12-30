import { useState } from "react";

import { useWorks } from "../api/hooks";
import WorkGrid from "../components/WorkGrid";
import WorkList from "../components/WorkList";

type ViewMode = "grid" | "list";
const VIEW_STORAGE_KEY = "bookshelf:library-view";

function loadStoredView(): ViewMode {
  return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
}

export default function Library() {
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>(loadStoredView);
  const { data: works, isLoading } = useWorks({ search: search || undefined });

  function changeView(next: ViewMode) {
    setView(next);
    localStorage.setItem(VIEW_STORAGE_KEY, next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title or author…"
          className="w-full max-w-sm rounded-md border border-stone-700 bg-stone-900 px-3 py-2 text-sm outline-hidden focus:border-amber-500"
        />
        <div className="flex gap-1 rounded-md bg-stone-900 p-1">
          <ViewToggleButton active={view === "grid"} onClick={() => changeView("grid")}>
            Grid
          </ViewToggleButton>
          <ViewToggleButton active={view === "list"} onClick={() => changeView("list")}>
            List
          </ViewToggleButton>
        </div>
      </div>
      {view === "grid" ? (
        <WorkGrid works={works} isLoading={isLoading} emptyMessage="No books yet — add your first one." />
      ) : (
        <WorkList works={works} isLoading={isLoading} emptyMessage="No books yet — add your first one." />
      )}
    </div>
  );
}

function ViewToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-3 py-1 text-sm ${
        active ? "bg-stone-700 text-stone-100" : "text-stone-400 hover:text-stone-200"
      }`}
    >
      {children}
    </button>
  );
}
