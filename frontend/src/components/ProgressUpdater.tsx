import { useEffect, useState } from "react";

import { useCreateReadingLog, useUpdateReadingLog } from "../api/hooks";
import type { ReadingLog } from "../api/types";

interface ProgressUpdaterProps {
  editionId: number;
  pageCount?: number | null;
  activeLog: ReadingLog | null;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ProgressUpdater({ editionId, pageCount, activeLog }: ProgressUpdaterProps) {
  const createLog = useCreateReadingLog(editionId);
  const updateLog = useUpdateReadingLog(editionId);
  const [page, setPage] = useState(activeLog?.current_page ?? 0);

  useEffect(() => {
    setPage(activeLog?.current_page ?? 0);
  }, [activeLog?.id, activeLog?.current_page]);

  if (!activeLog) {
    return (
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => createLog.mutate({ status: "reading", started_at: today() })}
          className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500"
        >
          Start reading
        </button>
        <button
          type="button"
          onClick={() => createLog.mutate({ status: "finished", finished_at: today() })}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-emerald-500"
        >
          Mark as read
        </button>
      </div>
    );
  }

  const commitPage = () => {
    updateLog.mutate({ logId: activeLog.id, payload: { current_page: page } });
  };

  return (
    <div className="space-y-3 rounded-lg border border-stone-800 bg-stone-900 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium capitalize text-stone-200">
          {activeLog.status.replace("_", " ")}
        </span>
      </div>

      {activeLog.status === "reading" ? (
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={pageCount ?? undefined}
            value={page}
            onChange={(e) => setPage(Number(e.target.value))}
            onBlur={commitPage}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="w-20 rounded-md border border-stone-700 bg-stone-950 px-2 py-1 text-sm outline-hidden focus:border-amber-500"
          />
          <span className="text-xs text-stone-500">{pageCount ? `/ ${pageCount} pages` : "pages read"}</span>
        </div>
      ) : null}

      <div className="flex gap-2">
        {activeLog.status === "want_to_read" && (
          <>
            <button
              type="button"
              onClick={() =>
                updateLog.mutate({ logId: activeLog.id, payload: { status: "reading", started_at: today() } })
              }
              className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-stone-950 hover:bg-amber-500"
            >
              Start reading
            </button>
            <button
              type="button"
              onClick={() =>
                updateLog.mutate({
                  logId: activeLog.id,
                  payload: { status: "finished", finished_at: today() },
                })
              }
              className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-stone-950 hover:bg-emerald-500"
            >
              Mark as read
            </button>
          </>
        )}
        {activeLog.status === "reading" && (
          <>
            <button
              type="button"
              onClick={() =>
                updateLog.mutate({
                  logId: activeLog.id,
                  payload: { status: "finished", finished_at: today() },
                })
              }
              className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-stone-950 hover:bg-emerald-500"
            >
              Mark finished
            </button>
            <button
              type="button"
              onClick={() => updateLog.mutate({ logId: activeLog.id, payload: { status: "dnf" } })}
              className="rounded-md bg-stone-700 px-3 py-1.5 text-sm text-stone-200 hover:bg-stone-600"
            >
              Did not finish
            </button>
          </>
        )}
      </div>
    </div>
  );
}
