import { useState } from "react";

import type { AuthorInput } from "../api/types";

interface AuthorsInputProps {
  value: AuthorInput[];
  onChange: (authors: AuthorInput[]) => void;
  disabled?: boolean;
}

/** Comma-separated author names. Keeps the raw text locally: deriving it from the parsed list
 * on every keystroke would strip the space or comma the user just typed. */
export default function AuthorsInput({ value, onChange, disabled }: AuthorsInputProps) {
  const [text, setText] = useState(() => value.map((a) => a.name).join(", "));

  function handleChange(next: string) {
    setText(next);
    onChange(
      next
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
        .map((name) => value.find((a) => a.name === name) ?? { name }),
    );
  }

  return (
    <input
      value={text}
      onChange={(e) => handleChange(e.target.value)}
      disabled={disabled}
      placeholder="Separate names with commas"
      className="input"
    />
  );
}
