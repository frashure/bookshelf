import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export default function Layout({ children }: { children: ReactNode }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-800 bg-stone-950/90 px-4 py-3 backdrop-blur">
        <Link to="/" className="text-lg font-semibold tracking-tight">
          Bookshelf
        </Link>
        <nav className="flex items-center gap-3">
          <Link
            to="/add"
            className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-stone-950 hover:bg-amber-500"
          >
            Add book
          </Link>
          <button
            type="button"
            onClick={() => logout().then(() => navigate("/login"))}
            className="text-sm text-stone-400 hover:text-stone-200"
          >
            Log out
          </button>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
