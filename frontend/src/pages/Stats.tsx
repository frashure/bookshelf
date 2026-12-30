import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { useStats } from "../api/hooks";
import type { LibraryStats, StatsBreakdown } from "../api/types";

const nf = new Intl.NumberFormat();
const fmt = (n: number) => nf.format(n);

const CATEGORY_LABELS: Record<string, string> = {
  fiction: "Fiction",
  nonfiction: "Nonfiction",
  unclassified: "Unclassified",
};
const CATEGORY_COLORS: Record<string, string> = {
  fiction: "#f59e0b",
  nonfiction: "#38bdf8",
  unclassified: "#57534e",
};
const FORMAT_LABELS: Record<string, string> = {
  hardcover: "Hardcover",
  paperback: "Paperback",
  mass_market_paperback: "Mass market",
  board_book: "Board book",
  other: "Other / unknown",
};

export default function Stats() {
  const { data, isLoading, isError } = useStats();

  if (isLoading) return <p className="text-sm text-stone-500">Loading…</p>;
  if (isError || !data) return <p className="text-sm text-red-400">Couldn't load statistics.</p>;
  if (!data.totals.books) {
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">Statistics</h1>
        <p className="text-sm text-stone-400">
          Nothing to count yet. <Link to="/add" className="text-amber-500 hover:underline">Add a book</Link> and your
          numbers will show up here.
        </p>
      </div>
    );
  }

  const t = data.totals;
  const pctRead = Math.round((t.books_read / t.books) * 100);
  const pagesNote =
    t.books_with_pages < t.books ? `${t.books - t.books_with_pages} without page counts` : undefined;

  return (
    <div className="space-y-8">
      <h1 className="text-xl font-semibold">Statistics</h1>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Books in library" value={fmt(t.books)} note={`${fmt(t.editions)} editions`} />
        <Tile label="Total pages" value={fmt(t.pages)} note={pagesNote} />
        <Tile label="Books read" value={fmt(t.books_read)} note={`${pctRead}% of library`} accent />
        <Tile label="Pages read" value={fmt(t.pages_read)} accent />
      </section>

      <section className="space-y-2">
        <div className="h-3 overflow-hidden rounded-full bg-stone-800" title={`${pctRead}% read`}>
          <div className="h-full rounded-full bg-amber-500" style={{ width: `${pctRead}%` }} />
        </div>
        <p className="text-sm text-stone-400">
          {fmt(t.books_read)} of {fmt(t.books)} books read
          {t.currently_reading > 0 && ` · ${t.currently_reading} in progress`}
          {t.did_not_finish > 0 && ` · ${t.did_not_finish} set aside`}
        </p>
      </section>

      <div className="grid gap-8 md:grid-cols-2">
        <Card title="By genre" hint="A book with several genres counts in each, so bars can add up to more than your total.">
          <BarList rows={data.by_heading.slice(0, 8)} max={data.by_heading[0]?.total} />
        </Card>
        <Card title="Fiction vs nonfiction">
          <Donut data={data} />
        </Card>
        <Card title="Top specific genres">
          <BarList rows={data.by_genre.slice(0, 5)} max={data.by_genre[0]?.total} />
        </Card>
        <Card title="Top authors">
          <BarList rows={data.top_authors} max={data.top_authors[0]?.total} />
        </Card>
        <Card title="Books finished per year">
          <Years rows={data.read_by_year} />
        </Card>
        <Card title="Ratings">
          <Ratings ratings={data.ratings} />
        </Card>
        <Card title="Fun facts">
          <Facts data={data} />
        </Card>
        <Card title="Formats">
          <FormatBars rows={data.formats} />
        </Card>
      </div>
    </div>
  );
}

function Tile({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-stone-800 bg-stone-900 p-4">
      <p className="text-xs tracking-wide text-stone-400 uppercase">{label}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${accent ? "text-amber-500" : "text-stone-100"}`}>
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-stone-500">{note}</p>}
    </div>
  );
}

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-stone-300">{title}</h2>
      {children}
      {hint && <p className="text-xs text-stone-500">{hint}</p>}
    </section>
  );
}

/** Horizontal bars: the full bar is books owned, the amber part is books read. */
function BarList({ rows, max }: { rows: StatsBreakdown[]; max?: number }) {
  if (!rows.length || !max) return <Empty>No data yet.</Empty>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} title={`${r.name}: ${r.read} read of ${r.total}`}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="truncate text-stone-300">{r.name}</span>
            <span className="shrink-0 text-stone-500 tabular-nums">
              {r.read}/{r.total}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-stone-800">
            <div className="h-full rounded-full bg-stone-600" style={{ width: `${(r.total / max) * 100}%` }}>
              <div className="h-full rounded-full bg-amber-500" style={{ width: `${(r.read / r.total) * 100}%` }} />
            </div>
          </div>
        </li>
      ))}
      <li className="flex gap-4 pt-1 text-xs text-stone-500">
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-500" />
          read
        </span>
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-stone-600" />
          in library
        </span>
      </li>
    </ul>
  );
}

function Donut({ data }: { data: LibraryStats }) {
  const rows = data.by_category.filter((r) => r.total > 0);
  const total = rows.reduce((s, r) => s + r.total, 0);
  if (!total) return <Empty>No data yet.</Empty>;
  const R = 40;
  const C = 2 * Math.PI * R;
  const segments = rows.map((r, i) => ({
    row: r,
    len: (r.total / total) * C,
    offset: rows.slice(0, i).reduce((sum, p) => sum + (p.total / total) * C, 0),
  }));
  return (
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 100 100" className="h-32 w-32 shrink-0 -rotate-90" role="img" aria-label="Fiction versus nonfiction">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#292524" strokeWidth="14" />
        {segments.map(({ row: r, len, offset }) => (
            <circle
              key={r.name}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={CATEGORY_COLORS[r.name] ?? "#78716c"}
              strokeWidth="14"
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-offset}
            >
              <title>{`${CATEGORY_LABELS[r.name] ?? r.name}: ${r.total}`}</title>
            </circle>
        ))}
      </svg>
      <ul className="space-y-2 text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: CATEGORY_COLORS[r.name] ?? "#78716c" }} />
            <span className="text-stone-300">{CATEGORY_LABELS[r.name] ?? r.name}</span>
            <span className="text-stone-500 tabular-nums">
              {r.total} ({Math.round((r.total / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Years({ rows }: { rows: { year: number; count: number }[] }) {
  if (!rows.length) return <Empty>Mark a book as finished with a finish date to see this.</Empty>;
  // Fill gaps so a skipped year shows as an empty bar instead of vanishing.
  const byYear = new Map(rows.map((r) => [r.year, r.count]));
  const first = rows[0].year;
  const last = rows[rows.length - 1].year;
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <div className="flex h-36 items-end gap-2">
      {years.map((y) => {
        const n = byYear.get(y) ?? 0;
        return (
          <div key={y} className="flex h-full max-w-20 min-w-0 flex-1 flex-col justify-end gap-1 text-center" title={`${y}: ${n}`}>
            <span className="text-xs text-stone-400 tabular-nums">{n}</span>
            <div className="w-full rounded-t-sm bg-amber-500" style={{ height: `${Math.max((n / max) * 100, n ? 4 : 1)}%`, opacity: n ? 1 : 0.25 }} />
            <span className="text-xs text-stone-500">{y}</span>
          </div>
        );
      })}
    </div>
  );
}

function Ratings({ ratings }: { ratings: LibraryStats["ratings"] }) {
  if (!ratings.count || ratings.average === null) return <Empty>Rate a book to see this.</Empty>;
  const max = Math.max(...ratings.distribution.map((d) => d.count));
  return (
    <div className="space-y-3">
      <p className="text-sm text-stone-300">
        <span className="text-3xl font-semibold text-amber-500 tabular-nums">{ratings.average.toFixed(1)}</span> average
        across {ratings.count} {ratings.count === 1 ? "rating" : "ratings"}
      </p>
      <div className="flex h-20 items-end gap-1">
        {ratings.distribution.map((d) => (
          <div key={d.rating} className="flex h-full flex-1 flex-col justify-end" title={`${d.rating} stars: ${d.count}`}>
            <div className="w-full rounded-t-sm bg-amber-500" style={{ height: `${(d.count / max) * 100}%`, opacity: d.count ? 1 : 0.2, minHeight: 2 }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs text-stone-500">
        <span>0.5★</span>
        <span>5★</span>
      </div>
    </div>
  );
}

function FormatBars({ rows }: { rows: { name: string; count: number }[] }) {
  if (!rows.length) return <Empty>No data yet.</Empty>;
  const max = rows[0].count;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-stone-300">{FORMAT_LABELS[r.name] ?? r.name}</span>
            <span className="text-stone-500 tabular-nums">{r.count}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-stone-800">
            <div className="h-full rounded-full bg-sky-400" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Facts({ data }: { data: LibraryStats }) {
  const { totals: t } = data;
  const facts: ReactNode[] = [];
  if (t.read_this_year) facts.push(<>You've finished <b>{t.read_this_year}</b> {t.read_this_year === 1 ? "book" : "books"} this year.</>);
  if (data.average_pages) facts.push(<>The average book on your shelf is <b>{fmt(data.average_pages)}</b> pages.</>);
  if (data.longest_read)
    facts.push(
      <>
        Longest read: <Link to={`/editions/${data.longest_read.edition_id}`} className="text-amber-500 hover:underline">{data.longest_read.title}</Link> ({fmt(data.longest_read.pages)} pages).
      </>,
    );
  if (data.shortest_read && data.shortest_read.edition_id !== data.longest_read?.edition_id)
    facts.push(
      <>
        Shortest read: <Link to={`/editions/${data.shortest_read.edition_id}`} className="text-amber-500 hover:underline">{data.shortest_read.title}</Link> ({fmt(data.shortest_read.pages)} pages).
      </>,
    );
  if (data.average_days_to_finish !== null)
    facts.push(<>It takes you about <b>{data.average_days_to_finish}</b> {data.average_days_to_finish === 1 ? "day" : "days"} to finish a book.</>);
  if (t.pages_read >= 500) {
    // ~0.1 mm of paper per page is a rough rule of thumb (a 400-page paperback is ~25 mm thick).
    const cm = Math.round((t.pages_read * 0.0625) / 10);
    if (cm >= 1) facts.push(<>Stacked up, the pages you've read would be roughly <b>{cm} cm</b> of paper thick.</>);
  }
  if (!facts.length) return <Empty>Finish a book and some fun facts will appear.</Empty>;
  return (
    <ul className="space-y-2 text-sm text-stone-300">
      {facts.map((f, i) => (
        <li key={i}>{f}</li>
      ))}
    </ul>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-stone-500">{children}</p>;
}
