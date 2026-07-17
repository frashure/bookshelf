import { useState } from "react";
import { Link } from "react-router-dom";

import { useGenres } from "../api/hooks";

export default function Genres() {
  const { data: genres, isLoading } = useGenres();
  const [search, setSearch] = useState("");
  const filtered = genres?.filter((g) => g.name.toLowerCase().includes(search.toLowerCase())) ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Browse by genre</h1>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search genres…"
        className="w-full max-w-sm rounded-md border border-stone-700 bg-stone-900 px-3 py-2 text-sm outline-none focus:border-amber-500"
      />
      {isLoading ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : !filtered.length ? (
        <p className="text-sm text-stone-500">
          {genres?.length ? "No genres match your search." : "No genres yet — add some books first."}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {filtered.map((genre) => (
            <Link
              key={genre.id}
              to={`/genres/${encodeURIComponent(genre.name)}`}
              className="rounded-full bg-stone-800 px-4 py-1.5 text-sm text-stone-200 hover:bg-stone-700"
            >
              {genre.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
