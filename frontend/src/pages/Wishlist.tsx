import { Link } from "react-router-dom";

import { useDeleteWishlistItem, useWishlist } from "../api/hooks";
import type { WishlistItemRead } from "../api/types";
import Cover from "../components/Cover";

export default function Wishlist() {
  const { data: items, isLoading } = useWishlist();

  return (
    <div className="space-y-6">
      <h1 className="page-title">Wishlist</h1>
      {isLoading ? (
        <p className="text-sm text-stone-400">Loading…</p>
      ) : !items?.length ? (
        <p className="text-sm text-stone-400">Nothing on your wishlist yet.</p>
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
    <li className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-3">
      <Cover url={item.cover_url} title={item.title} small className="w-14 rounded-md" />
      <div className="min-w-40 flex-1">
        <p className="truncate font-display text-base font-medium text-stone-100">{item.title}</p>
        <p className="truncate text-sm text-stone-400">
          {item.authors.join(", ") || "Unknown author"}
        </p>
        <p className="mt-1 text-xs text-stone-400">
          {item.format.replace(/_/g, " ")}
          {item.publisher ? ` · ${item.publisher}` : ""}
        </p>
      </div>
      <button
        type="button"
        onClick={() => deleteItem.mutate(item.id)}
        disabled={deleteItem.isPending}
        className="shrink-0 text-xs text-stone-400 hover:text-red-400 disabled:opacity-50"
      >
        Remove
      </button>
      <Link
        to={`/add?wishlistItemId=${item.id}`}
        className="btn btn-primary shrink-0"
      >
        Mark as owned
      </Link>
    </li>
  );
}
