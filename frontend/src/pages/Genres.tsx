import { Link } from "react-router-dom";

import { useGenres } from "../api/hooks";

export default function Genres() {
  const { data: genres, isLoading } = useGenres();

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Browse by genre</h1>
      {isLoading ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : !genres?.length ? (
        <p className="text-sm text-stone-500">No genres yet — add some books first.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {genres.map((genre) => (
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
