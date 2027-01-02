import type { Work } from "../api/types";
import BookCard from "./BookCard";

interface WorkGridProps {
  works: Work[] | undefined;
  isLoading: boolean;
  emptyMessage?: string;
}

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-4 xl:grid-cols-5";

export default function WorkGrid({ works, isLoading, emptyMessage = "No books here yet." }: WorkGridProps) {
  // A Work with no editions left shouldn't normally exist (the backend deletes an
  // orphaned Work when its last Edition is removed), but this keeps the grid clean
  // if one is ever encountered rather than rendering a card with a dead link.
  const visibleWorks = works?.filter((work) => work.editions.length > 0) ?? [];

  if (isLoading) {
    return (
      <div className={GRID} role="status" aria-label="Loading books">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="space-y-3">
            <div className="skeleton aspect-2/3" />
            <div className="skeleton h-4 w-3/4" />
          </div>
        ))}
      </div>
    );
  }
  if (!visibleWorks.length) {
    return <p className="text-sm text-stone-400">{emptyMessage}</p>;
  }

  return (
    <div className={GRID}>
      {visibleWorks.map((work) => (
        <BookCard key={work.id} work={work} />
      ))}
    </div>
  );
}
