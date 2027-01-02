import { Link } from "react-router-dom";

import { useReadingList } from "../api/hooks";
import Cover from "./Cover";
import ProgressBar from "./ProgressBar";

/** Books the user has open right now. Renders nothing when there are none. */
export default function ContinueReading() {
  const { data } = useReadingList();
  const items = data?.filter((item) => item.log.status === "reading") ?? [];
  if (!items.length) return null;

  return (
    <section className="space-y-4">
      <h2 className="section-title">Continue reading</h2>
      <ul className="-mx-4 flex scrollbar-none snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 xl:grid-cols-3">
        {items.map(({ edition, work, log }) => (
          <li key={log.id} className={`shrink-0 snap-start md:w-auto ${items.length > 1 ? "w-[85%]" : "w-full"}`}>
            <Link
              to={`/editions/${edition.id}`}
              className="card flex h-full gap-4 p-3 transition-colors hover:border-stone-600"
            >
              <Cover url={edition.cover_url} title={work.title} small className="w-16 rounded-md" />
              <div className="flex min-w-0 flex-1 flex-col justify-center">
                <p className="truncate font-display text-base font-medium">{work.title}</p>
                <p className="truncate text-sm text-stone-400">
                  {work.authors.map((a) => a.name).join(", ") || "Unknown author"}
                </p>
                <div className="mt-3">
                  {edition.page_count ? (
                    <ProgressBar current={log.current_page ?? 0} total={edition.page_count} />
                  ) : (
                    <p className="text-xs text-stone-400">{log.current_page ?? 0} pages read</p>
                  )}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
