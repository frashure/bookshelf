import { useState } from "react";

import { useGenres } from "../api/hooks";

interface GenreEditorProps {
  value: string[];
  onChange: (names: string[]) => void;
}

export default function GenreEditor({ value, onChange }: GenreEditorProps) {
  const { data: genres } = useGenres();
  const [input, setInput] = useState("");

  function addGenre(name: string) {
    const trimmed = name.trim();
    if (!trimmed || value.some((g) => g.toLowerCase() === trimmed.toLowerCase())) return;
    onChange([...value, trimmed]);
    setInput("");
  }

  function removeGenre(name: string) {
    onChange(value.filter((g) => g !== name));
  }

  const suggestions = (genres ?? [])
    .map((g) => g.label)
    .filter((label) => !value.some((v) => v.toLowerCase() === label.toLowerCase()))
    .filter((label) => input && label.toLowerCase().includes(input.toLowerCase()))
    .slice(0, 5);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {value.map((genre) => (
          <span
            key={genre}
            className="flex items-center gap-1 rounded-full bg-stone-800 px-3 py-1 text-sm text-stone-200"
          >
            {genre}
            <button
              type="button"
              onClick={() => removeGenre(genre)}
              className="text-stone-500 hover:text-stone-300"
              aria-label={`Remove ${genre}`}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="relative">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addGenre(input);
            }
          }}
          placeholder="Add a genre…"
          className="w-full rounded-md border border-stone-700 bg-stone-950 px-3 py-1.5 text-sm outline-hidden focus:border-amber-500"
        />
        {suggestions.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full rounded-md border border-stone-700 bg-stone-900 shadow-lg">
            {suggestions.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => addGenre(name)}
                  className="block w-full px-3 py-1.5 text-left text-sm hover:bg-stone-800"
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
