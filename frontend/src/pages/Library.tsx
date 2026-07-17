import { useState } from "react";

import { useWorks } from "../api/hooks";
import BookCard from "../components/BookCard";

export default function Library() {
  const [search, setSearch] = useState("");
  const { data: works, isLoading } = useWorks({ search: search || undefined });
  // A Work with no editions left shouldn't normally exist (the backend deletes an
  // orphaned Work when its last Edition is removed), but this keeps the grid clean
  // if one is ever encountered rather than rendering a card with a dead link.
  const visibleWorks = works?.filter((work) => work.editions.length > 0) ?? [];

  return (
    <div className="space-y-6">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search your library…"
        className="w-full max-w-sm rounded-md border border-stone-700 bg-stone-900 px-3 py-2 text-sm outline-none focus:border-amber-500"
      />
      {isLoading ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : !visibleWorks.length ? (
        <p className="text-sm text-stone-500">No books yet — add your first one.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visibleWorks.map((work) => (
            <BookCard key={work.id} work={work} />
          ))}
        </div>
      )}
    </div>
  );
}
