import { useState } from "react";

import { largeCoverUrl } from "../lib/display";

interface CoverProps {
  url?: string | null;
  title: string;
  author?: string;
  /** Sizing/rounding; the 2:3 shape is built in. */
  className?: string;
  /** Too small for text: the placeholder shows the title's first letter instead. */
  small?: boolean;
}

const PLACEHOLDERS = [
  "from-rose-900 to-rose-950",
  "from-emerald-900 to-emerald-950",
  "from-sky-900 to-sky-950",
  "from-amber-800 to-amber-950",
  "from-violet-900 to-violet-950",
  "from-teal-900 to-teal-950",
];

function placeholderFor(title: string): string {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return PLACEHOLDERS[hash % PLACEHOLDERS.length];
}

/** A book cover. Falls back from the large image to the stored one, then to a drawn placeholder. */
export default function Cover({ url, title, author, className = "", small }: CoverProps) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = url ? [largeCoverUrl(url), url].find((candidate) => !failed.includes(candidate)) : undefined;

  return (
    <div className={`relative aspect-2/3 shrink-0 overflow-hidden bg-raised shadow-cover ${className}`}>
      {src ? (
        <img
          src={src}
          alt={small ? "" : `Cover of ${title}`}
          loading="lazy"
          decoding="async"
          onError={() => setFailed((list) => [...list, src])}
          className="h-full w-full object-cover"
        />
      ) : small ? (
        <div
          aria-hidden="true"
          className={`flex h-full items-center justify-center bg-linear-to-br font-display text-lg text-white/80 ${placeholderFor(title)}`}
        >
          {title.slice(0, 1).toUpperCase()}
        </div>
      ) : (
        <div className={`flex h-full flex-col justify-between bg-linear-to-br px-4 pt-10 pb-4 pl-6 ${placeholderFor(title)}`}>
          <p className="line-clamp-5 font-display text-lg leading-tight font-semibold text-white/90">{title}</p>
          {author && <p className="line-clamp-2 text-xs text-white/70">{author}</p>}
        </div>
      )}
      {/* Spine crease and edge highlight, so flat artwork reads as a physical book. */}
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-linear-to-r from-black/25 via-white/10 via-3% to-transparent to-7% ring-1 ring-white/10 ring-inset" />
    </div>
  );
}
