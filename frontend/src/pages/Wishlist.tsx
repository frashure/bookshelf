import { Link } from "react-router-dom";

import { useUpdateEdition, useWishlist } from "../api/hooks";
import type { WishlistItem } from "../api/types";

export default function Wishlist() {
  const { data: items, isLoading } = useWishlist();

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Wishlist</h1>
      {isLoading ? (
        <p className="text-sm text-stone-500">Loading…</p>
      ) : !items?.length ? (
        <p className="text-sm text-stone-500">Nothing on your wishlist yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <WishlistRow key={item.edition.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function WishlistRow({ item }: { item: WishlistItem }) {
  const { edition, work } = item;
  const updateEdition = useUpdateEdition(edition.id);

  return (
    <li className="flex items-center gap-4 rounded-lg border border-stone-800 bg-stone-900 p-3">
      <Link
        to={`/editions/${edition.id}`}
        className="flex min-w-0 flex-1 items-center gap-4 hover:opacity-80"
      >
        {edition.cover_url && (
          <img src={edition.cover_url} alt="" className="h-16 w-11 shrink-0 rounded object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-stone-100">{work.title}</p>
          <p className="truncate text-xs text-stone-500">
            {work.authors.map((a) => a.name).join(", ") || "Unknown author"}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {edition.format.replace(/_/g, " ")}
            {edition.publisher ? ` · ${edition.publisher}` : ""}
          </p>
        </div>
      </Link>
      <button
        type="button"
        onClick={() => updateEdition.mutate({ status: "owned" })}
        disabled={updateEdition.isPending}
        className="shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-stone-950 hover:bg-amber-500 disabled:opacity-50"
      >
        {updateEdition.isPending ? "Marking…" : "Mark as owned"}
      </button>
    </li>
  );
}
