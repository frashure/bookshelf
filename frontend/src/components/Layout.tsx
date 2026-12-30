import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export default function Layout({ children }: { children: ReactNode }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => logout().then(() => navigate("/login"));

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 md:flex">
      <aside className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-stone-800 md:px-4 md:py-6">
        <div className="space-y-6">
          <Link to="/" className="block text-lg font-semibold tracking-tight">
            Bookshelf
          </Link>
          <Link
            to="/add"
            className="block rounded-md bg-amber-600 px-3 py-2 text-center text-sm font-medium text-stone-950 hover:bg-amber-500"
          >
            Add book
          </Link>
          <nav className="space-y-1">
            <SidebarLink to="/" end>
              Home
            </SidebarLink>
            <SidebarLink to="/genres">Browse by Genre</SidebarLink>
            <SidebarLink to="/reading">Current Reading</SidebarLink>
            <SidebarLink to="/wishlist">Wishlist</SidebarLink>
            <SidebarLink to="/backup">Import / Export</SidebarLink>
          </nav>
        </div>
        <div className="space-y-2">
          {user && <p className="text-xs text-stone-500">Signed in as {user.username}</p>}
          <button
            type="button"
            onClick={handleLogout}
            className="text-left text-sm text-stone-400 hover:text-stone-200"
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-stone-800 bg-stone-950/90 px-3 py-2 backdrop-blur-sm md:hidden">
          <Link to="/" className="shrink-0 text-base font-semibold tracking-tight">
            Bookshelf
          </Link>
          <nav className="flex items-center gap-1 overflow-x-auto text-xs whitespace-nowrap">
            <MobileNavLink to="/" end>
              Home
            </MobileNavLink>
            <MobileNavLink to="/genres">Genres</MobileNavLink>
            <MobileNavLink to="/reading">Reading</MobileNavLink>
            <MobileNavLink to="/wishlist">Wishlist</MobileNavLink>
            <MobileNavLink to="/backup">Backup</MobileNavLink>
            <Link
              to="/add"
              className="shrink-0 rounded-md bg-amber-600 px-2 py-1 font-medium text-stone-950 hover:bg-amber-500"
            >
              Add
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="shrink-0 px-1 text-stone-400 hover:text-stone-200"
            >
              Log out
            </button>
          </nav>
        </header>

        <main className="flex-1 px-4 py-6 md:mx-auto md:w-full md:max-w-5xl">{children}</main>
      </div>
    </div>
  );
}

function SidebarLink({ to, end, children }: { to: string; end?: boolean; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `block rounded-md px-3 py-2 text-sm ${
          isActive ? "bg-stone-800 text-stone-100" : "text-stone-400 hover:bg-stone-900 hover:text-stone-200"
        }`
      }
    >
      {children}
    </NavLink>
  );
}

function MobileNavLink({ to, end, children }: { to: string; end?: boolean; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `shrink-0 rounded-md px-2 py-1 ${isActive ? "bg-stone-800 text-stone-100" : "text-stone-400"}`
      }
    >
      {children}
    </NavLink>
  );
}
