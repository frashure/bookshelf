import { Link } from "react-router-dom";

import type { EditionSummary } from "../api/types";
import Cover from "./Cover";

interface EditionPickerProps {
  editions: EditionSummary[];
  emptyMessage?: string;
}

export default function EditionPicker({ editions, emptyMessage = "No other editions." }: EditionPickerProps) {
  if (!editions.length) {
    return <p className="text-sm text-stone-400">{emptyMessage}</p>;
  }

  return (
    <ul className="flex flex-wrap gap-3">
      {editions.map((edition) => (
        <li key={edition.id}>
          <Link
            to={`/editions/${edition.id}`}
            className="card flex items-center gap-3 px-3 py-2 text-sm transition-colors hover:border-stone-600"
          >
            <Cover url={edition.cover_url} title={edition.publisher ?? "?"} small className="w-8 rounded-sm" />
            <span>
              <span className="block capitalize text-stone-200">{edition.format.replace(/_/g, " ")}</span>
              <span className="block text-xs text-stone-400">{edition.publisher ?? "Unknown publisher"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
