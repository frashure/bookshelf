import { useDeleteReadingLog, useUpdateReadingLog } from "../api/hooks";
import type { ReadingLog } from "../api/types";
import StarRating from "./StarRating";

interface ReadingHistoryTimelineProps {
  editionId: number;
  logs: ReadingLog[];
}

export default function ReadingHistoryTimeline({ editionId, logs }: ReadingHistoryTimelineProps) {
  const updateLog = useUpdateReadingLog(editionId);
  const deleteLog = useDeleteReadingLog(editionId);

  if (!logs.length) {
    return <p className="text-sm text-stone-500">No reading history yet.</p>;
  }

  const sorted = [...logs].sort((a, b) => (b.started_at ?? "").localeCompare(a.started_at ?? ""));

  return (
    <ul className="space-y-4">
      {sorted.map((log) => (
        <li key={log.id} className="rounded-lg border border-stone-800 bg-stone-900 p-4">
          <div className="flex items-center justify-between text-sm text-stone-400">
            <span className="capitalize">{log.status.replace("_", " ")}</span>
            <span>
              {log.started_at ?? "—"} → {log.finished_at ?? "—"}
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
            onBlur={(e) => {
              if (e.target.value !== (log.review ?? "")) {
                updateLog.mutate({ logId: log.id, payload: { review: e.target.value } });
              }
            }}
            rows={2}
            className="mt-2 w-full resize-none rounded-md border border-stone-700 bg-stone-950 px-3 py-2 text-sm outline-hidden focus:border-amber-500"
          />
          <button
            type="button"
            onClick={() => deleteLog.mutate(log.id)}
            className="mt-2 text-xs text-stone-500 hover:text-red-400"
          >
            Delete entry
          </button>
        </li>
      ))}
    </ul>
  );
}
