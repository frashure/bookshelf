export type EditionFormat =
  | "hardcover"
  | "paperback"
  | "mass_market_paperback"
  | "board_book"
  | "other";

export type MetadataSource = "google" | "open_library" | "manual";

export type ReadingStatus = "want_to_read" | "reading" | "finished" | "dnf";

export type BookCategory = "fiction" | "nonfiction";

export type EditionStatus = "owned" | "wishlist";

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
  name: string;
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
  status: EditionStatus;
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
  status: EditionStatus;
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

export interface WishlistItem {
  edition: EditionSummary;
  work: WorkRef;
}

export interface WorkMatchCandidate {
  work_id: number;
  title: string;
  match_reason: string;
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
  suggested_genres: string[];
  category_guess?: BookCategory | null;
  format_guess: EditionFormat;
  metadata_source: MetadataSource;
  open_library_work_id?: string | null;
  raw_metadata: unknown;
  candidate_work?: WorkMatchCandidate | null;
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
  status?: EditionStatus;
}

export interface EditionUpdatePayload {
  publisher?: string | null;
  published_date?: string | null;
  page_count?: number | null;
  format?: EditionFormat;
  cover_url?: string | null;
  language?: string | null;
  status?: EditionStatus;
}

export interface WorkUpdatePayload {
  title?: string;
  subtitle?: string | null;
  description?: string | null;
  authors?: AuthorInput[];
  genre_names?: string[];
  category?: BookCategory | null;
}
