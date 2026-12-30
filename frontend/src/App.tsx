import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider, useAuth } from "./auth/AuthContext";
import Layout from "./components/Layout";
import AddBook from "./pages/AddBook";
import BookDetail from "./pages/BookDetail";
import Backup from "./pages/Backup";
import GenreBooks from "./pages/GenreBooks";
import Genres from "./pages/Genres";
import Library from "./pages/Library";
import Login from "./pages/Login";
import ReadingList from "./pages/ReadingList";
import Stats from "./pages/Stats";
import Wishlist from "./pages/Wishlist";

function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === "loading") {
    return (
      <div className="flex h-screen items-center justify-center bg-stone-950 text-stone-400">
        Loading…
      </div>
    );
  }
  if (status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/*"
          element={
            <RequireAuth>
              <Layout>
                <Routes>
                  <Route path="/" element={<Library />} />
                  <Route path="/add" element={<AddBook />} />
                  <Route path="/editions/:editionId" element={<BookDetail />} />
                  <Route path="/genres" element={<Genres />} />
                  <Route path="/genres/:genreId" element={<GenreBooks />} />
                  <Route path="/reading" element={<ReadingList />} />
                  <Route path="/wishlist" element={<Wishlist />} />
                  <Route path="/backup" element={<Backup />} />
                  <Route path="/stats" element={<Stats />} />
                </Routes>
              </Layout>
            </RequireAuth>
          }
        />
      </Routes>
    </AuthProvider>
  );
}
