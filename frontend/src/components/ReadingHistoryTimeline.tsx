import { useDeleteReadingLog, useUpdateReadingLog } from "../api/hooks";
import type { ReadingLog } from "../api/types";
import { formatDate } from "../lib/display";
import { READING_STATUS_LABEL } from "../lib/readingStatus";
import StarRating from "./StarRating";

interface ReadingHistoryTimelineProps {
  editionId: number;
  logs: ReadingLog[];
}

export default function ReadingHistoryTimeline({ editionId, logs }: ReadingHistoryTimelineProps) {
  const updateLog = useUpdateReadingLog(editionId);
  const deleteLog = useDeleteReadingLog(editionId);

  if (!logs.length) {
    return <p className="text-sm text-stone-400">No reading history yet.</p>;
  }

  const sorted = [...logs].sort((a, b) => (b.started_at ?? "").localeCompare(a.started_at ?? ""));

  return (
    <ul className="space-y-4">
      {sorted.map((log) => (
        <li key={log.id} className="card p-4">
          <div className="flex items-center justify-between text-sm text-stone-400">
            <span className="font-medium text-stone-100">{READING_STATUS_LABEL[log.status]}</span>
            <span>
              {[log.started_at, log.finished_at].map((d) => d && formatDate(d)).filter(Boolean).join(" → ")}
            </span>
          </div>
          <div className="mt-2">
            <StarRating
              value={log.rating}
              onChange={(rating) => updateLog.mutate({ logId: log.id, payload: { rating } })}
            />
          </div>
          <textarea
            defaultValue={log.review ?? ""}
            placeholder="Write a review…"
            aria-label="Review"
            onBlur={(e) => {
              if (e.target.value !== (log.review ?? "")) {
                updateLog.mutate({ logId: log.id, payload: { review: e.target.value } });
              }
            }}
            rows={2}
            className="input mt-2 resize-none"
          />
          <button
            type="button"
            onClick={() => deleteLog.mutate(log.id)}
            className="mt-2 text-xs text-stone-400 hover:text-red-400"
          >
            Delete entry
          </button>
        </li>
      ))}
    </ul>
  );
}
