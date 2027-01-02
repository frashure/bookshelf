import { useState } from "react";
import { Link } from "react-router-dom";

import { useWorks } from "../api/hooks";
import type { Genre, Work } from "../api/types";
import Cover from "../components/Cover";
import Icon from "../components/Icon";
import { genreName } from "../lib/display";

// Free-text genres from before BISAC (or that matched nothing) are stored under this heading.
const UNCATEGORIZED = "Uncategorized";

interface GenreGroup {
  heading: string;
  /** Distinct books: one filed under two genres of the same heading counts once. */
  works: Work[];
  genres: { genre: Genre; count: number }[];
}

/** Built from the library itself, so only genres that have books appear. */
function groupByHeading(works: Work[]): GenreGroup[] {
  const groups = new Map<string, { works: Set<Work>; genres: Map<number, { genre: Genre; count: number }> }>();
  for (const work of works) {
    for (const genre of work.genres) {
      let group = groups.get(genre.heading);
      if (!group) groups.set(genre.heading, (group = { works: new Set(), genres: new Map() }));
      group.works.add(work);
      const entry = group.genres.get(genre.id) ?? { genre, count: 0 };
      entry.count += 1;
      group.genres.set(genre.id, entry);
    }
  }
  return [...groups]
    .map(([heading, group]) => ({
      heading,
      works: [...group.works],
      genres: [...group.genres.values()].sort(
        (a, b) => b.count - a.count || genreName(a.genre).localeCompare(genreName(b.genre)),
      ),
    }))
    .sort(
      (a, b) =>
        Number(a.heading === UNCATEGORIZED) - Number(b.heading === UNCATEGORIZED) ||
        b.works.length - a.works.length ||
        a.heading.localeCompare(b.heading),
    );
}

export default function Genres() {
  const { data, isLoading, isError } = useWorks();
  const [search, setSearch] = useState("");

  const groups = groupByHeading(data?.filter((work) => work.editions.length > 0) ?? []);
  const query = search.trim().toLowerCase();
  const shown = groups
    .map((group) =>
      // A match on the heading keeps the whole group; otherwise only the matching genres.
      group.heading.toLowerCase().includes(query)
        ? group
        : { ...group, genres: group.genres.filter(({ genre }) => genre.label.toLowerCase().includes(query)) },
    )
    .filter((group) => group.genres.length > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="page-title">Genres</h1>
        {groups.length > 0 && (
          <div className="relative w-full sm:w-80">
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search genres…"
              aria-label="Search genres"
              className="input pl-9"
            />
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading genres">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton h-44 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-red-400">Couldn’t load your genres. Reload the page to try again.</p>
      ) : !shown.length ? (
        <p className="text-sm text-stone-400">
          {query ? `No genres match “${search.trim()}”.` : "Genres appear here once your books have them."}
        </p>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          {shown.map((group) => (
            <GenreCard key={group.heading} group={group} />
          ))}
        </div>
      )}
    </div>
  );
}

function GenreCard({ group }: { group: GenreGroup }) {
  const { heading, works, genres } = group;
  // Real artwork first; a fan of drawn placeholders says little.
  const covers = [...works]
    .sort((a, b) => Number(!!b.editions[0].cover_url) - Number(!!a.editions[0].cover_url))
    .slice(0, 3);

  return (
    <section className="card space-y-5 p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="section-title">{heading === UNCATEGORIZED ? "Other tags" : heading}</h2>
          <p className="mt-0.5 text-sm text-stone-400">
            {works.length} {works.length === 1 ? "book" : "books"}
          </p>
        </div>
        <div className="flex shrink-0 -space-x-5">
          {covers.map((work) => (
            <Link
              key={work.id}
              to={`/editions/${work.editions[0].id}`}
              aria-label={work.title}
              title={work.title}
              className="relative rounded-md transition-transform duration-200 hover:z-10 hover:-translate-y-1 focus-visible:z-10"
            >
              <Cover url={work.editions[0].cover_url} title={work.title} small className="w-14 rounded-md" />
            </Link>
          ))}
        </div>
      </div>
      <ul className="flex flex-wrap gap-2">
        {genres.map(({ genre, count }) => {
          const name = genreName(genre);
          return (
            <li key={genre.id} className="max-w-full">
              <Link to={`/genres/${genre.id}`} title={genre.label} className="chip chip-link max-w-full">
                {/* "HISTORY / General" shortens to just its heading, which the card already says. */}
                <span className="truncate">{name === heading ? "General" : name}</span>
                <span className="text-xs text-stone-400 tabular-nums">{count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
