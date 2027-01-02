import { Link } from "react-router-dom";

import { useReadingList } from "../api/hooks";
import type { ReadingListItem } from "../api/types";
import Cover from "../components/Cover";
import ProgressBar from "../components/ProgressBar";
import { READING_STATUS_LABEL } from "../lib/readingStatus";

export default function ReadingList() {
  const { data: items, isLoading } = useReadingList();

  return (
    <div className="space-y-6">
      <h1 className="page-title">Reading</h1>
      {isLoading ? (
        <p className="text-sm text-stone-400">Loading…</p>
      ) : !items?.length ? (
        <p className="text-sm text-stone-400">Nothing in progress or queued right now.</p>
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
        className="card flex items-center gap-4 p-3 transition-colors hover:border-stone-600"
      >
        <Cover url={edition.cover_url} title={work.title} small className="w-14 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-medium text-stone-100">{work.title}</p>
          <p className="truncate text-sm text-stone-400">
            {work.authors.map((a) => a.name).join(", ") || "Unknown author"}
          </p>
          {log.status === "reading" && edition.page_count ? (
            <div className="mt-2 max-w-xs">
              <ProgressBar current={log.current_page ?? 0} total={edition.page_count} />
            </div>
          ) : null}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
            log.status === "reading"
              ? "bg-amber-600/20 text-amber-400"
              : "bg-stone-700/50 text-stone-300"
          }`}
        >
          {READING_STATUS_LABEL[log.status]}
        </span>
      </Link>
    </li>
  );
}
