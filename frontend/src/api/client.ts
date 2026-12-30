import type {
  EditionCreatePayload,
  EditionDetail,
  EditionUpdatePayload,
  Genre,
  ImportSummary,
  LibraryStats,
  LookupResult,
  ReadingListItem,
  ReadingLog,
  ReadingLogInput,
  User,
  WishlistItemCreatePayload,
  WishlistItemRead,
  Work,
  WorkUpdatePayload,
} from "./types";

const API_BASE = "/api";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  // FormData bodies need the browser to set the multipart Content-Type (with its boundary).
  const isForm = options.body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    ...options,
    headers: isForm ? options.headers : { "Content-Type": "application/json", ...options.headers },
  });

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body.detail ?? message;
    } catch {
      // response had no JSON body
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

function toQuery(params?: Record<string, string | undefined>): string {
  if (!params) return "";
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== "",
  );
  if (!entries.length) return "";
  return `?${new URLSearchParams(entries).toString()}`;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ ok: boolean }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  me: () => request<User>("/auth/me"),

  lookupIsbn: (isbn: string) => request<LookupResult>(`/lookup/${encodeURIComponent(isbn)}`),

  listWorks: (params?: { search?: string; genre_id?: number }) =>
    request<Work[]>(`/works${toQuery({ search: params?.search, genre_id: params?.genre_id?.toString() })}`),
  getWork: (id: number) => request<Work>(`/works/${id}`),
  updateWork: (id: number, payload: WorkUpdatePayload) =>
    request<Work>(`/works/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteWork: (id: number) => request<void>(`/works/${id}`, { method: "DELETE" }),

  createEdition: (payload: EditionCreatePayload) =>
    request<EditionDetail>("/editions", { method: "POST", body: JSON.stringify(payload) }),
  getEdition: (id: number) => request<EditionDetail>(`/editions/${id}`),
  updateEdition: (id: number, payload: EditionUpdatePayload) =>
    request<EditionDetail>(`/editions/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteEdition: (id: number) => request<void>(`/editions/${id}`, { method: "DELETE" }),
  uploadCover: (id: number, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<{ cover_url: string }>(`/editions/${id}/cover`, { method: "POST", body });
  },

  listReadingLogs: (editionId: number) =>
    request<ReadingLog[]>(`/editions/${editionId}/reading-logs`),
  createReadingLog: (editionId: number, payload: ReadingLogInput) =>
    request<ReadingLog>(`/editions/${editionId}/reading-logs`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateReadingLog: (editionId: number, logId: number, payload: ReadingLogInput) =>
    request<ReadingLog>(`/editions/${editionId}/reading-logs/${logId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteReadingLog: (editionId: number, logId: number) =>
    request<void>(`/editions/${editionId}/reading-logs/${logId}`, { method: "DELETE" }),

  importLibrary: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<ImportSummary>("/library/import", { method: "POST", body });
  },

  listGenres: () => request<Genre[]>("/genres"),

  getStats: () => request<LibraryStats>("/stats"),

  getReadingList: () => request<ReadingListItem[]>("/reading-list"),

  listWishlist: () => request<WishlistItemRead[]>("/wishlist"),
  getWishlistItem: (id: number) => request<WishlistItemRead>(`/wishlist/${id}`),
  createWishlistItem: (payload: WishlistItemCreatePayload) =>
    request<WishlistItemRead>("/wishlist", { method: "POST", body: JSON.stringify(payload) }),
  deleteWishlistItem: (id: number) => request<void>(`/wishlist/${id}`, { method: "DELETE" }),
};
