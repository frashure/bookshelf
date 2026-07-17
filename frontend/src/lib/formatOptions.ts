import type { EditionFormat } from "../api/types";

export const FORMAT_OPTIONS: { value: EditionFormat; label: string }[] = [
  { value: "hardcover", label: "Hardcover" },
  { value: "paperback", label: "Paperback" },
  { value: "mass_market_paperback", label: "Mass market paperback" },
  { value: "board_book", label: "Board book" },
  { value: "other", label: "Other" },
];
