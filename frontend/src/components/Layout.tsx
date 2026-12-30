import { useEffect, useRef, useState, type ReactNode } from "react";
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
            <SidebarLink to="/stats">Statistics</SidebarLink>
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
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-800 bg-stone-950/90 px-4 py-3 backdrop-blur-sm md:hidden">
          <Link to="/" className="text-lg font-semibold tracking-tight">
            Bookshelf
          </Link>
          <MobileMenu username={user?.username} onLogout={handleLogout} />
        </header>

        <main className="flex-1 px-4 pt-6 pb-28 md:mx-auto md:pb-6 md:w-full md:max-w-5xl">{children}</main>
      </div>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 items-end border-t border-stone-800 bg-stone-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
      >
        <TabLink to="/" end label="Home" icon="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />
        <TabLink to="/genres" label="Genres" icon="M4 6h16M4 12h16M4 18h10" />
        <Link to="/add" aria-label="Add book" className="flex flex-col items-center gap-1 pb-2 text-xs font-medium text-amber-500">
          <span className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-stone-950 shadow-lg shadow-black/50">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          Add
        </Link>
        <TabLink to="/reading" label="Reading" icon="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V19.5" />
        <TabLink to="/wishlist" label="Wishlist" icon="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
      </nav>
    </div>
  );
}

function TabLink({ to, end, label, icon }: { to: string; end?: boolean; label: string; icon: string }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center gap-1 py-2 text-xs ${isActive ? "text-amber-500" : "text-stone-400"}`
      }
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={icon} />
      </svg>
      {label}
    </NavLink>
  );
}

function MobileMenu({ username, onLogout }: { username?: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const item = "block w-full px-4 py-3 text-left text-sm text-stone-200 hover:bg-stone-800";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-md text-stone-300 hover:bg-stone-900"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-lg border border-stone-800 bg-stone-900 shadow-xl">
          {username && <p className="border-b border-stone-800 px-4 py-2 text-xs text-stone-500">Signed in as {username}</p>}
          <Link to="/stats" onClick={() => setOpen(false)} className={item}>
            Statistics
          </Link>
          <Link to="/backup" onClick={() => setOpen(false)} className={item}>
            Import / Export
          </Link>
          <button type="button" onClick={onLogout} className={item}>
            Log out
          </button>
        </div>
      )}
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
