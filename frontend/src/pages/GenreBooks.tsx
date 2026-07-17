import { Link, useParams } from "react-router-dom";

import { useWorks } from "../api/hooks";
import WorkGrid from "../components/WorkGrid";

export default function GenreBooks() {
  const params = useParams<{ genreName: string }>();
  const genreName = decodeURIComponent(params.genreName ?? "");
  const { data: works, isLoading } = useWorks({ genre: genreName });

  return (
    <div className="space-y-6">
      <div>
        <Link to="/genres" className="text-sm text-stone-500 hover:text-stone-300">
          ← All genres
        </Link>
        <h1 className="mt-1 text-xl font-semibold">{genreName}</h1>
      </div>
      <WorkGrid works={works} isLoading={isLoading} emptyMessage="No books in this genre yet." />
    </div>
  );
}
