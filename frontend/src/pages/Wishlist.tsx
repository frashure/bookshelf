import { Link } from "react-router-dom";

import { useDeleteWishlistItem, useWishlist } from "../api/hooks";
import type { WishlistItemRead } from "../api/types";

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
            <WishlistRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function WishlistRow({ item }: { item: WishlistItemRead }) {
  const deleteItem = useDeleteWishlistItem();

  return (
    <li className="flex items-center gap-4 rounded-lg border border-stone-800 bg-stone-900 p-3">
      {item.cover_url && (
        <img src={item.cover_url} alt="" className="h-16 w-11 shrink-0 rounded-sm object-cover" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-100">{item.title}</p>
        <p className="truncate text-xs text-stone-500">
          {item.authors.join(", ") || "Unknown author"}
        </p>
        <p className="mt-1 text-xs text-stone-500">
          {item.format.replace(/_/g, " ")}
          {item.publisher ? ` · ${item.publisher}` : ""}
        </p>
      </div>
      <button
        type="button"
        onClick={() => deleteItem.mutate(item.id)}
        disabled={deleteItem.isPending}
        className="shrink-0 text-xs text-stone-500 hover:text-red-400 disabled:opacity-50"
      >
        Remove
      </button>
      <Link
        to={`/add?wishlistItemId=${item.id}`}
        className="shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-stone-950 hover:bg-amber-500"
      >
        Mark as owned
      </Link>
    </li>
  );
}
