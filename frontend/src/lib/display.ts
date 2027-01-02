import type { Genre } from "../api/types";

/** "FICTION / Science Fiction / General" -> "Science Fiction"; legacy free-text labels are left alone. */
export function genreName(genre: Genre): string {
  if (!genre.code) return genre.label;
  const rest = genre.label
    .split(" / ")
    .slice(1)
    .filter((part) => part !== "General");
  return rest.join(" / ") || genre.heading;
}

/** Source dates are "1998", "1998-05" or "1998-05-21"; anything else is shown as stored. */
export function formatDate(value: string): string {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  // Built from local parts: new Date("1998-05-21") is UTC and can show the previous day.
  return new Date(Number(year), Number(month) - 1, Number(day ?? 1)).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: day ? "numeric" : undefined,
  });
}

export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(undefined, { type: "language" }).of(code) ?? code;
  } catch {
    return code; // not a valid language tag
  }
}

/** Today as YYYY-MM-DD in the user's own timezone (toISOString would give the UTC date). */
export function today(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

/** Google Books hands out 128px thumbnails; the same URL serves larger ones on request. */
export function largeCoverUrl(url: string): string {
  return url.startsWith("https://books.google.com/books/content") && !url.includes("fife=")
    ? `${url}&fife=w600`
    : url;
}
