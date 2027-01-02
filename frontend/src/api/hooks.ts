import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./client";
import type {
  EditionCreatePayload,
  EditionUpdatePayload,
  ReadingLogInput,
  WishlistItemCreatePayload,
  WorkUpdatePayload,
} from "./types";

export function useWorks(params?: { search?: string; genre_id?: number }) {
  return useQuery({
    queryKey: ["works", params ?? {}],
    queryFn: () => api.listWorks(params),
    // Keep showing the last results while the next search loads, instead of flashing empty.
    placeholderData: keepPreviousData,
  });
}

export function useWork(id: number) {
  return useQuery({
    queryKey: ["works", id],
    queryFn: () => api.getWork(id),
    enabled: Number.isFinite(id),
  });
}

export function useEdition(id: number) {
  return useQuery({
    queryKey: ["editions", id],
    queryFn: () => api.getEdition(id),
    enabled: Number.isFinite(id),
  });
}

export function useLookup(isbn: string | null) {
  return useQuery({
    queryKey: ["lookup", isbn],
    queryFn: () => api.lookupIsbn(isbn as string),
    enabled: !!isbn,
    retry: false,
  });
}

export function useStats() {
  return useQuery({ queryKey: ["stats"], queryFn: api.getStats });
}

export function useGenres() {
  return useQuery({ queryKey: ["genres"], queryFn: api.listGenres });
}

export function useReadingList() {
  return useQuery({ queryKey: ["reading-list"], queryFn: api.getReadingList });
}

export function useWishlist() {
  return useQuery({ queryKey: ["wishlist"], queryFn: api.listWishlist });
}

export function useWishlistItem(id: number) {
  return useQuery({
    queryKey: ["wishlist", id],
    queryFn: () => api.getWishlistItem(id),
    enabled: Number.isFinite(id),
  });
}

export function useCreateWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WishlistItemCreatePayload) => api.createWishlistItem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    },
  });
}

export function useDeleteWishlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteWishlistItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    },
  });
}

export function useCreateEdition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EditionCreatePayload) => api.createEdition(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["works"] });
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      // A cached lookup for this ISBN is now stale: it must report the new edition as a duplicate.
      queryClient.invalidateQueries({ queryKey: ["lookup"] });
    },
  });
}

export function useUpdateWork(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WorkUpdatePayload) => api.updateWork(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["works"] });
    },
  });
}

export function useUpdateEdition(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EditionUpdatePayload) => api.updateEdition(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editions", id] });
      queryClient.invalidateQueries({ queryKey: ["works"] });
    },
  });
}

export function useUploadCover() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ editionId, file }: { editionId: number; file: File }) => api.uploadCover(editionId, file),
    onSuccess: (_data, { editionId }) => {
      queryClient.invalidateQueries({ queryKey: ["editions", editionId] });
      queryClient.invalidateQueries({ queryKey: ["works"] });
    },
  });
}

export function useImportLibrary() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.importLibrary(file),
    // An import can add works, genres and editions, so refresh everything.
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useDeleteEdition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteEdition(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["works"] });
    },
  });
}

export function useReadingLogs(editionId: number) {
  return useQuery({
    queryKey: ["editions", editionId, "reading-logs"],
    queryFn: () => api.listReadingLogs(editionId),
    enabled: Number.isFinite(editionId),
  });
}

export function useCreateReadingLog(editionId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ReadingLogInput) => api.createReadingLog(editionId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editions", editionId] });
      queryClient.invalidateQueries({ queryKey: ["works"] });
    },
  });
}

export function useUpdateReadingLog(editionId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ logId, payload }: { logId: number; payload: ReadingLogInput }) =>
      api.updateReadingLog(editionId, logId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editions", editionId] });
      queryClient.invalidateQueries({ queryKey: ["works"] });
    },
  });
}

export function useDeleteReadingLog(editionId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (logId: number) => api.deleteReadingLog(editionId, logId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["editions", editionId] });
      queryClient.invalidateQueries({ queryKey: ["works"] });
    },
  });
}
