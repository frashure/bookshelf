import { Link } from "react-router-dom";

import { useReadingList } from "../api/hooks";
import type { ReadingListItem } from "../api/types";

const STATUS_LABEL: Record<string, string> = {
  reading: "Reading",
  want_to_read: "Want to read",
};

export default function ReadingList() {
  const { data: items, isLoading } = useReadingList();

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Current reading</h1>
      {isLoading ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : !items?.length ? (
        <p className="text-sm text-stone-500">Nothing in progress or queued right now.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <ReadingListRow key={item.log.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ReadingListRow({ item }: { item: ReadingListItem }) {
  const { edition, work, log } = item;

  return (
    <li>
      <Link
        to={`/editions/${edition.id}`}
        className="flex items-center gap-4 rounded-lg border border-stone-800 bg-stone-900 p-3 hover:border-amber-600"
      >
        {edition.cover_url && (
          <img src={edition.cover_url} alt="" className="h-16 w-11 shrink-0 rounded object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-stone-100">{work.title}</p>
          <p className="truncate text-xs text-stone-500">
            {work.authors.map((a) => a.name).join(", ") || "Unknown author"}
          </p>
          {log.status === "reading" && edition.page_count ? (
            <p className="mt-1 text-xs text-stone-500">
              {log.current_page ?? 0} / {edition.page_count} pages
            </p>
          ) : null}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
            log.status === "reading"
              ? "bg-amber-600/20 text-amber-400"
              : "bg-stone-700/50 text-stone-300"
          }`}
        >
          {STATUS_LABEL[log.status] ?? log.status}
        </span>
      </Link>
    </li>
  );
}
