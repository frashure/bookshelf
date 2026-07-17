import { Link } from "react-router-dom";

import type { EditionSummary } from "../api/types";

interface EditionPickerProps {
  editions: EditionSummary[];
  emptyMessage?: string;
}

export default function EditionPicker({ editions, emptyMessage = "No other editions." }: EditionPickerProps) {
  if (!editions.length) {
    return <p className="text-sm text-stone-500">{emptyMessage}</p>;
  }

  return (
    <ul className="flex flex-wrap gap-3">
      {editions.map((edition) => (
        <li key={edition.id}>
          <Link
            to={`/editions/${edition.id}`}
            className="flex items-center gap-2 rounded-lg border border-stone-800 bg-stone-900 px-3 py-2 text-sm hover:border-amber-600"
          >
            {edition.cover_url && (
              <img src={edition.cover_url} alt="" className="h-10 w-7 rounded object-cover" />
            )}
            <span>
              <span className="flex items-center gap-1.5">
                <span className="capitalize text-stone-200">{edition.format.replace(/_/g, " ")}</span>
                {edition.status === "wishlist" && (
                  <span className="rounded-full bg-stone-700 px-1.5 py-0.5 text-[10px] font-medium text-stone-300">
                    Wishlist
                  </span>
                )}
              </span>
              <span className="block text-xs text-stone-500">{edition.publisher ?? "Unknown publisher"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
