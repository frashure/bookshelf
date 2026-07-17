import type { BookCategory } from "../api/types";

export const CATEGORY_OPTIONS: { value: BookCategory | ""; label: string }[] = [
  { value: "", label: "Unclassified" },
  { value: "fiction", label: "Fiction" },
  { value: "nonfiction", label: "Non-fiction" },
];
