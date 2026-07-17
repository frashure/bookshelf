import { useState } from "react";

import { useWorks } from "../api/hooks";
import BookCard from "../components/BookCard";

export default function Library() {
  const [search, setSearch] = useState("");
  const { data: works, isLoading } = useWorks({ search: search || undefined });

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
      ) : !works?.length ? (
        <p className="text-sm text-stone-500">No books yet — add your first one.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {works.map((work) => (
            <BookCard key={work.id} work={work} />
          ))}
        </div>
      )}
    </div>
  );
}
