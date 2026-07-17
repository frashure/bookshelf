import type { Work } from "../api/types";
import BookCard from "./BookCard";

interface WorkGridProps {
  works: Work[] | undefined;
  isLoading: boolean;
  emptyMessage?: string;
}

export default function WorkGrid({ works, isLoading, emptyMessage = "No books here yet." }: WorkGridProps) {
  // A Work with no editions left shouldn't normally exist (the backend deletes an
  // orphaned Work when its last Edition is removed), but this keeps the grid clean
  // if one is ever encountered rather than rendering a card with a dead link.
  const visibleWorks = works?.filter((work) => work.editions.length > 0) ?? [];

  if (isLoading) {
    return <p className="text-sm text-stone-500">Loading…</p>;
  }
  if (!visibleWorks.length) {
    return <p className="text-sm text-stone-500">{emptyMessage}</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {visibleWorks.map((work) => (
        <BookCard key={work.id} work={work} />
      ))}
    </div>
  );
}
