import type { ReadingStatus } from "../api/types";

export const READING_STATUS_LABEL: Record<ReadingStatus, string> = {
  reading: "Reading",
  finished: "Read",
  want_to_read: "Want to read",
  dnf: "Did not finish",
};

// Mirrors the aggregate priority computed backend-side in routers/works.py:
// currently-reading always wins; otherwise "have I read this" outranks "it's queued".
export const READING_STATUS_SORT_ORDER: Record<ReadingStatus, number> = {
  reading: 0,
  finished: 1,
  want_to_read: 2,
  dnf: 3,
};
