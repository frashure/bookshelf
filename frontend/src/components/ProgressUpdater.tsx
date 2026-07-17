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
      <button
        type="button"
        onClick={() => createLog.mutate({ status: "reading", started_at: today() })}
        className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-stone-950 hover:bg-amber-500"
      >
        Start reading
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-stone-800 bg-stone-900 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium capitalize text-stone-200">
          {activeLog.status.replace("_", " ")}
        </span>
        {activeLog.status === "reading" && (
          <span className="text-xs text-stone-500">
            {pageCount ? `${page} / ${pageCount} pages` : `page ${page}`}
          </span>
        )}
      </div>

      {activeLog.status === "reading" && pageCount ? (
        <input
          type="range"
          min={0}
          max={pageCount}
          value={page}
          onChange={(e) => setPage(Number(e.target.value))}
          onMouseUp={() => updateLog.mutate({ logId: activeLog.id, payload: { current_page: page } })}
          onTouchEnd={() => updateLog.mutate({ logId: activeLog.id, payload: { current_page: page } })}
          className="w-full accent-amber-500"
        />
      ) : null}

      <div className="flex gap-2">
        {activeLog.status === "want_to_read" && (
          <button
            type="button"
            onClick={() =>
              updateLog.mutate({ logId: activeLog.id, payload: { status: "reading", started_at: today() } })
            }
            className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-stone-950 hover:bg-amber-500"
          >
            Start reading
          </button>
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
