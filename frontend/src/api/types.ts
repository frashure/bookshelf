export type EditionFormat =
  | "hardcover"
  | "paperback"
  | "mass_market_paperback"
  | "board_book"
  | "other";

export type MetadataSource = "google" | "open_library" | "manual";

export type ReadingStatus = "want_to_read" | "reading" | "finished" | "dnf";

export type BookCategory = "fiction" | "nonfiction";

export interface User {
  id: number;
  username: string;
}

export interface Author {
  id: number;
  name: string;
  bio?: string | null;
  birth_date?: string | null;
}

export interface AuthorInput {
  name: string;
  bio?: string | null;
  birth_date?: string | null;
}

export interface Genre {
  id: number;
  code: string | null;
  heading: string;
  label: string;
}

export interface SuggestedGenre {
  code: string;
  label: string;
  confidence: "high" | "low";
}

export interface ReadingLog {
  id: number;
  edition_id: number;
  status: ReadingStatus;
  current_page?: number | null;
  started_at?: string | null;
  finished_at?: string | null;
  rating?: number | null;
  review?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReadingLogInput {
  status?: ReadingStatus;
  current_page?: number | null;
  started_at?: string | null;
  finished_at?: string | null;
  rating?: number | null;
  review?: string | null;
}

export interface EditionSummary {
  id: number;
  isbn13?: string | null;
  isbn10?: string | null;
  publisher?: string | null;
  published_date?: string | null;
  format: EditionFormat;
  cover_url?: string | null;
  page_count?: number | null;
}

export interface WorkRef {
  id: number;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  authors: Author[];
  genres: Genre[];
  category?: BookCategory | null;
}

export interface EditionDetail {
  id: number;
  work: WorkRef;
  isbn13?: string | null;
  isbn10?: string | null;
  publisher?: string | null;
  published_date?: string | null;
  page_count?: number | null;
  format: EditionFormat;
  cover_url?: string | null;
  language?: string | null;
  metadata_source: MetadataSource;
  created_at: string;
  updated_at: string;
  reading_logs: ReadingLog[];
  sibling_editions: EditionSummary[];
}

export interface Work {
  id: number;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  open_library_work_id?: string | null;
  authors: Author[];
  genres: Genre[];
  editions: EditionSummary[];
  reading_status?: ReadingStatus | null;
  category?: BookCategory | null;
}

export interface ReadingListItem {
  edition: EditionSummary;
  work: WorkRef;
  log: ReadingLog;
}

export interface WorkMatchCandidate {
  work_id: number;
  title: string;
  match_reason: string;
}

export interface ExistingEdition {
  edition_id: number;
  work_id: number;
  title: string;
  cover_url?: string | null;
}

export interface LookupResult {
  isbn13?: string | null;
  isbn10?: string | null;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  publisher?: string | null;
  published_date?: string | null;
  page_count?: number | null;
  cover_url?: string | null;
  language?: string | null;
  authors: AuthorInput[];
  suggested_genres: SuggestedGenre[];
  category_guess?: BookCategory | null;
  format_guess: EditionFormat;
  metadata_source: MetadataSource;
  open_library_work_id?: string | null;
  raw_metadata: unknown;
  candidate_work?: WorkMatchCandidate | null;
  existing_edition?: ExistingEdition | null;
}

// Per-user wishlist entry: a denormalized snapshot, not tied to Work/Edition —
// converting it goes through AddBook again (see pages/AddBook.tsx's ?wishlistItemId=).
export interface WishlistItemRead {
  id: number;
  isbn13?: string | null;
  isbn10?: string | null;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  authors: string[];
  publisher?: string | null;
  published_date?: string | null;
  page_count?: number | null;
  format: EditionFormat;
  category?: BookCategory | null;
  cover_url?: string | null;
  language?: string | null;
  metadata_source: MetadataSource;
  raw_metadata?: unknown;
  open_library_work_id?: string | null;
  genre_names: string[];
  created_at: string;
  candidate_work?: WorkMatchCandidate | null;
}

export interface WishlistItemCreatePayload {
  isbn13?: string | null;
  isbn10?: string | null;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  authors?: string[];
  publisher?: string | null;
  published_date?: string | null;
  page_count?: number | null;
  format?: EditionFormat;
  category?: BookCategory | null;
  cover_url?: string | null;
  language?: string | null;
  metadata_source: MetadataSource;
  raw_metadata?: unknown;
  open_library_work_id?: string | null;
  genre_names?: string[];
}

export interface EditionCreatePayload {
  isbn13?: string | null;
  isbn10?: string | null;
  publisher?: string | null;
  published_date?: string | null;
  page_count?: number | null;
  format: EditionFormat;
  cover_url?: string | null;
  language?: string | null;
  metadata_source: MetadataSource;
  raw_metadata?: unknown;
  open_library_work_id?: string | null;
  link_to_work_id?: number | null;
  title?: string;
  subtitle?: string | null;
  description?: string | null;
  authors?: AuthorInput[];
  genre_names?: string[];
  category?: BookCategory | null;
  source_wishlist_item_id?: number | null;
}

export interface EditionUpdatePayload {
  publisher?: string | null;
  published_date?: string | null;
  page_count?: number | null;
  format?: EditionFormat;
  cover_url?: string | null;
  language?: string | null;
}

export interface WorkUpdatePayload {
  title?: string;
  subtitle?: string | null;
  description?: string | null;
  authors?: AuthorInput[];
  genre_names?: string[];
  category?: BookCategory | null;
}

export interface ImportSummary {
  works_added: number;
  works_matched: number;
  editions_added: number;
  editions_skipped: number;
  covers_imported: number;
  problems: { title: string; message: string }[];
}

export interface StatsBreakdown {
  name: string;
  total: number;
  read: number;
}

export interface StatsBookRef {
  edition_id: number;
  title: string;
  pages: number;
}

export interface LibraryStats {
  totals: {
    books: number;
    editions: number;
    pages: number;
    books_with_pages: number;
    books_read: number;
    pages_read: number;
    currently_reading: number;
    did_not_finish: number;
    read_this_year: number;
  };
  by_heading: StatsBreakdown[];
  by_genre: StatsBreakdown[];
  by_category: StatsBreakdown[];
  read_by_year: { year: number; count: number }[];
  ratings: { average: number | null; count: number; distribution: { rating: number; count: number }[] };
  top_authors: StatsBreakdown[];
  formats: { name: string; count: number }[];
  average_pages: number | null;
  average_days_to_finish: number | null;
  longest_read: StatsBookRef | null;
  shortest_read: StatsBookRef | null;
}
