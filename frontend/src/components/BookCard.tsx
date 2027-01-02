import { Link } from "react-router-dom";

import type { Work } from "../api/types";
import { READING_STATUS_LABEL } from "../lib/readingStatus";
import Cover from "./Cover";
import Icon from "./Icon";

export default function BookCard({ work }: { work: Work }) {
  const primary = work.editions[0];
  const author = work.authors.map((a) => a.name).join(", ") || "Unknown author";
  const status = work.reading_status;

  return (
    <Link to={primary ? `/editions/${primary.id}` : "#"} className="group block rounded-lg">
      <div className="relative transition-transform duration-200 ease-out group-hover:-translate-y-1.5">
        <Cover url={primary?.cover_url} title={work.title} author={author} className="w-full rounded-md" />
        {(status === "reading" || status === "finished") && (
          <span
            className={`absolute top-2 right-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium shadow-md ${
              status === "reading" ? "bg-amber-500 text-stone-950" : "bg-stone-950/80 text-emerald-300"
            }`}
          >
            {status === "finished" && <Icon name="check" className="h-3 w-3" />}
            {READING_STATUS_LABEL[status]}
          </span>
        )}
      </div>
      <h3 className="mt-3 line-clamp-2 font-display text-base leading-snug font-medium text-stone-100 transition-colors group-hover:text-amber-400">
        {work.title}
      </h3>
      <p className="mt-0.5 truncate text-sm text-stone-400">{author}</p>
      {work.editions.length > 1 && <p className="mt-0.5 text-xs text-stone-400">{work.editions.length} editions</p>}
    </Link>
  );
}
