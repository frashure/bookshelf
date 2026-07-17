import { Link } from "react-router-dom";

import type { Work } from "../api/types";
import { READING_STATUS_LABEL } from "../lib/readingStatus";

interface BookCardProps {
  work: Work;
}

export default function BookCard({ work }: BookCardProps) {
  const primary = work.editions[0];
  const badgeLabel =
    work.reading_status === "reading" || work.reading_status === "finished"
      ? READING_STATUS_LABEL[work.reading_status]
      : undefined;

  return (
    <Link
      to={primary ? `/editions/${primary.id}` : "#"}
      className="group flex flex-col overflow-hidden rounded-lg border border-stone-800 bg-stone-900 transition hover:border-amber-600"
    >
      <div className="relative aspect-[2/3] w-full bg-stone-800">
        {primary?.cover_url ? (
          <img src={primary.cover_url} alt={work.title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center px-2 text-center text-xs text-stone-500">
            {work.title}
          </div>
        )}
        {badgeLabel && (
          <span
            className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-medium ${
              work.reading_status === "reading"
                ? "bg-amber-600 text-stone-950"
                : "bg-emerald-600 text-stone-950"
            }`}
          >
            {badgeLabel}
          </span>
        )}
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 text-sm font-medium text-stone-100">{work.title}</h3>
        <p className="mt-0.5 truncate text-xs text-stone-500">
          {work.authors.map((a) => a.name).join(", ") || "Unknown author"}
        </p>
        {work.editions.length > 1 && (
          <span className="mt-1 inline-block rounded-full bg-stone-800 px-2 py-0.5 text-[10px] text-stone-400">
            {work.editions.length} editions
          </span>
        )}
      </div>
    </Link>
  );
}
