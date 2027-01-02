import { Link, useParams } from "react-router-dom";

import { useGenres, useWorks } from "../api/hooks";
import WorkGrid from "../components/WorkGrid";
import { genreName } from "../lib/display";

export default function GenreBooks() {
  const params = useParams<{ genreId: string }>();
  const genreId = Number(params.genreId);
  const { data: genres } = useGenres();
  const { data: works, isLoading } = useWorks({ genre_id: genreId });
  const genre = genres?.find((g) => g.id === genreId);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/genres" className="text-sm text-stone-400 hover:text-stone-300">
          ← All genres
        </Link>
        <h1 className="page-title mt-1">{genre ? genreName(genre) : "Genre"}</h1>
      </div>
      <WorkGrid works={works} isLoading={isLoading} emptyMessage="No books in this genre yet." />
    </div>
  );
}
