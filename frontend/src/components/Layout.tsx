import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate, useNavigationType } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import Icon, { type IconName } from "./Icon";

export default function Layout({ children }: { children: ReactNode }) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  // New pages start at the top; on back/forward the browser restores the old position itself.
  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  const handleLogout = () => logout().then(() => navigate("/login"));

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-line px-4 py-6 md:flex">
        <div className="space-y-6">
          <Brand />
          <Link to="/add" className="btn btn-primary w-full">
            <Icon name="plus" className="h-4 w-4" />
            Add book
          </Link>
          <nav aria-label="Primary" className="space-y-1">
            <SidebarLink to="/" end icon="home">
              Library
            </SidebarLink>
            <SidebarLink to="/genres" icon="genres">
              Genres
            </SidebarLink>
            <SidebarLink to="/reading" icon="reading">
              Reading
            </SidebarLink>
            <SidebarLink to="/wishlist" icon="wishlist">
              Wishlist
            </SidebarLink>
            <SidebarLink to="/stats" icon="stats">
              Statistics
            </SidebarLink>
            <SidebarLink to="/backup" icon="transfer">
              Import / Export
            </SidebarLink>
          </nav>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
          {user && <p className="truncate pl-3 text-sm text-stone-400">{user.username}</p>}
          <button type="button" onClick={handleLogout} className="btn btn-ghost px-3">
            <Icon name="logout" className="h-4 w-4" />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-canvas/85 px-4 py-2.5 backdrop-blur-md md:hidden">
          <Brand />
          <MobileMenu username={user?.username} onLogout={handleLogout} />
        </header>

        <main className="flex-1 px-4 pt-6 pb-28 md:mx-auto md:w-full md:max-w-6xl md:px-8 md:py-8">
          {/* Keyed by path: replays the entrance and resets page state between two books. */}
          <div key={pathname} className="page-enter">
            {children}
          </div>
        </main>
      </div>

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 items-end border-t border-line bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <TabLink to="/" end label="Library" icon="home" />
        <TabLink to="/genres" label="Genres" icon="genres" />
        <Link
          to="/add"
          aria-label="Add book"
          className="flex flex-col items-center gap-1 pb-2 text-xs font-medium text-stone-300"
        >
          <span className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-500 text-stone-950 shadow-lg ring-4 shadow-black/50 ring-canvas">
            <Icon name="plus" className="h-7 w-7" />
          </span>
          Add
        </Link>
        <TabLink to="/reading" label="Reading" icon="reading" />
        <TabLink to="/wishlist" label="Wishlist" icon="wishlist" />
      </nav>
    </div>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight md:px-3">
      <Icon name="logo" className="h-5 w-5 text-amber-500" />
      Bookshelf
    </Link>
  );
}

interface NavItemProps {
  to: string;
  end?: boolean;
  icon: IconName;
}

function SidebarLink({ to, end, icon, children }: NavItemProps & { children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          isActive ? "bg-amber-500/12 text-amber-400" : "text-stone-400 hover:bg-white/6 hover:text-stone-100"
        }`
      }
    >
      <Icon name={icon} />
      {children}
    </NavLink>
  );
}

function TabLink({ to, end, label, icon }: NavItemProps & { label: string }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-col items-center gap-1 py-2 text-xs transition-colors ${isActive ? "text-amber-400" : "text-stone-400"}`
      }
    >
      <Icon name={icon} className="h-6 w-6" />
      {label}
    </NavLink>
  );
}

function MobileMenu({ username, onLogout }: { username?: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const item = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-stone-200 hover:bg-white/8";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-lg text-stone-300 hover:bg-white/8"
      >
        <Icon name={open ? "close" : "menu"} className="h-6 w-6" />
      </button>
      {open && (
        <div className="page-enter absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-raised shadow-2xl">
          {username && (
            <p className="border-b border-white/8 px-4 py-2.5 text-xs text-stone-400">Signed in as {username}</p>
          )}
          <Link to="/stats" onClick={() => setOpen(false)} className={item}>
            <Icon name="stats" />
            Statistics
          </Link>
          <Link to="/backup" onClick={() => setOpen(false)} className={item}>
            <Icon name="transfer" />
            Import / Export
          </Link>
          <button type="button" onClick={onLogout} className={item}>
            <Icon name="logout" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
