import { useState } from "react";
import { Link } from "react-router-dom";

import type { Work } from "../api/types";
import { READING_STATUS_LABEL, READING_STATUS_SORT_ORDER } from "../lib/readingStatus";
import Cover from "./Cover";

type SortColumn = "title" | "author" | "status";
type SortDirection = "asc" | "desc";

interface WorkListProps {
  works: Work[] | undefined;
  isLoading: boolean;
  emptyMessage?: string;
}

export default function WorkList({ works, isLoading, emptyMessage = "No books here yet." }: WorkListProps) {
  const [sortColumn, setSortColumn] = useState<SortColumn>("title");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  // Same as WorkGrid: a Work with no editions shouldn't normally exist (the backend
  // deletes an orphaned Work when its last Edition is removed), guarded defensively here too.
  const visibleWorks = works?.filter((work) => work.editions.length > 0) ?? [];

  if (isLoading) {
    return <div className="skeleton h-64" role="status" aria-label="Loading books" />;
  }
  if (!visibleWorks.length) {
    return <p className="text-sm text-stone-400">{emptyMessage}</p>;
  }

  function toggleSort(column: SortColumn) {
    if (column === sortColumn) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  }

  const sorted = [...visibleWorks].sort((a, b) => {
    const cmp = compare(a, b, sortColumn);
    return sortDirection === "asc" ? cmp : -cmp;
  });

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-line text-left text-xs text-stone-400">
          <SortHeader label="Title" column="title" active={sortColumn} direction={sortDirection} onClick={toggleSort} />
          <SortHeader label="Author" column="author" active={sortColumn} direction={sortDirection} onClick={toggleSort} />
          <SortHeader label="Status" column="status" active={sortColumn} direction={sortDirection} onClick={toggleSort} />
        </tr>
      </thead>
      <tbody>
        {sorted.map((work) => {
          const primary = work.editions[0];
          return (
            <tr key={work.id} className="border-b border-line/60 transition-colors hover:bg-white/4">
              <td className="py-2 pr-4">
                <Link
                  to={primary ? `/editions/${primary.id}` : "#"}
                  className="flex items-center gap-3 font-display text-base text-stone-100 hover:text-amber-400"
                >
                  <Cover url={primary?.cover_url} title={work.title} small className="w-9 rounded-sm" />
                  {work.title}
                </Link>
              </td>
              <td className="py-2 pr-4 text-stone-400">
                {work.authors.map((a) => a.name).join(", ") || "—"}
              </td>
              <td className="py-2 whitespace-nowrap text-stone-400">
                {work.reading_status ? READING_STATUS_LABEL[work.reading_status] : "—"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function compare(a: Work, b: Work, column: SortColumn): number {
  if (column === "status") {
    const orderOf = (w: Work) => (w.reading_status ? READING_STATUS_SORT_ORDER[w.reading_status] : 4);
    return orderOf(a) - orderOf(b);
  }
  const key = (w: Work) =>
    column === "title" ? w.title.toLowerCase() : (w.authors[0]?.name ?? "").toLowerCase();
  return key(a).localeCompare(key(b));
}

function SortHeader({
  label,
  column,
  active,
  direction,
  onClick,
}: {
  label: string;
  column: SortColumn;
  active: SortColumn;
  direction: SortDirection;
  onClick: (column: SortColumn) => void;
}) {
  const isActive = active === column;
  return (
    <th className="py-2 pr-4 font-medium">
      <button
        type="button"
        onClick={() => onClick(column)}
        className="flex items-center gap-1 hover:text-stone-300"
      >
        {label}
        {isActive && <span>{direction === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );
}
