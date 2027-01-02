import { useEffect, useState } from "react";

import { useCreateReadingLog, useUpdateReadingLog } from "../api/hooks";
import type { ReadingLog } from "../api/types";
import { today } from "../lib/display";
import { READING_STATUS_LABEL } from "../lib/readingStatus";
import Icon from "./Icon";
import ProgressBar from "./ProgressBar";

interface ProgressUpdaterProps {
  editionId: number;
  pageCount?: number | null;
  activeLog: ReadingLog | null;
  /** Already finished at least once, so starting again is a re-read. */
  hasFinished?: boolean;
}

export default function ProgressUpdater({ editionId, pageCount, activeLog, hasFinished }: ProgressUpdaterProps) {
  const createLog = useCreateReadingLog(editionId);
  const updateLog = useUpdateReadingLog(editionId);
  const [page, setPage] = useState(activeLog?.current_page ?? 0);
  const pending = createLog.isPending || updateLog.isPending;
  const failed = (createLog.isError || updateLog.isError) && (
    <p className="text-sm text-red-400">Couldn’t save that. Try again.</p>
  );

  useEffect(() => {
    setPage(activeLog?.current_page ?? 0);
  }, [activeLog?.id, activeLog?.current_page]);

  if (!activeLog || activeLog.status !== "reading") {
    const save = (payload: Partial<ReadingLog>) =>
      activeLog ? updateLog.mutate({ logId: activeLog.id, payload }) : createLog.mutate(payload);

    return (
      <div className="space-y-3">
        {activeLog && <p className="text-sm text-stone-300">{READING_STATUS_LABEL[activeLog.status]}</p>}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => save({ status: "reading", started_at: today() })}
            className={`btn ${hasFinished ? "btn-secondary" : "btn-primary"}`}
          >
            <Icon name="reading" className="h-4 w-4" />
            {hasFinished ? "Read again" : "Start reading"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => save({ status: "finished", finished_at: today() })}
            className="btn btn-secondary"
          >
            <Icon name="check" className="h-4 w-4" />
            Mark as read
          </button>
        </div>
        {failed}
      </div>
    );
  }

  const commitPage = () => {
    if (page !== (activeLog.current_page ?? 0)) {
      updateLog.mutate({ logId: activeLog.id, payload: { current_page: page } });
    }
  };

  return (
    <div className="max-w-md space-y-4 rounded-xl bg-black/30 p-4 ring-1 ring-white/10">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-stone-100">Currently reading</span>
        <label className="flex items-center gap-2 text-sm text-stone-300">
          Page
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={pageCount ?? undefined}
            value={page}
            onChange={(e) => setPage(Number(e.target.value))}
            onBlur={commitPage}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className="input w-20 py-1 text-right tabular-nums"
          />
          {pageCount ? `of ${pageCount}` : null}
        </label>
      </div>

      {pageCount ? <ProgressBar current={page} total={pageCount} /> : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            updateLog.mutate({ logId: activeLog.id, payload: { status: "finished", finished_at: today() } })
          }
          className="btn btn-primary"
        >
          <Icon name="check" className="h-4 w-4" />
          Mark finished
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => updateLog.mutate({ logId: activeLog.id, payload: { status: "dnf" } })}
          className="btn btn-ghost"
        >
          Did not finish
        </button>
      </div>
      {failed}
    </div>
  );
}
