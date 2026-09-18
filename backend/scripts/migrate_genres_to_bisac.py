"""One-time backfill: match existing free-text genres.name rows to canonical BISAC
codes, merging any that collapse onto the same code (that collapsing is the whole
point — e.g. old "Sci-Fi" and "Science Fiction" rows both landing on FIC028000).

Must be run against a DB that has already had migration 0005 applied (genres.code/
heading/label/legacy_name columns exist, nullable) and before 0006 (which drops
genres.name and adds the NOT NULL/unique constraints this script's output depends on).

Usage:
    python3 scripts/migrate_genres_to_bisac.py            # dry run, prints the plan only
    python3 scripts/migrate_genres_to_bisac.py --apply    # writes the changes

Run from the backend container's /app directory (or anywhere app/ is importable).
"""
import argparse
import asyncio

from sqlalchemy import text

from app.db.session import async_session_factory
from app.services import bisac


async def main(apply: bool) -> None:
    async with async_session_factory() as db:
        rows = (await db.execute(text("SELECT id, name FROM genres ORDER BY name"))).all()

        # old genre id -> chosen BISAC code (or None for legacy fallback)
        decisions: dict[int, bisac.BisacEntry | None] = {}
        for genre_id, name in rows:
            entry = bisac.match_heading(name) or bisac.fuzzy_match(name)
            decisions[genre_id] = entry
            resolved = f"{entry.code}: {entry.label}" if entry else "UNMATCHED -> Uncategorized (legacy_name kept)"
            print(f"{name!r:50} -> {resolved}")

        # Group old ids by resolution target so duplicates (the sprawl this migration
        # exists to fix) can be merged onto one surviving row instead of violating the
        # unique index on `code` that 0006 will add.
        by_code: dict[str, list[int]] = {}
        legacy_ids: list[int] = []
        for genre_id, entry in decisions.items():
            if entry:
                by_code.setdefault(entry.code, []).append(genre_id)
            else:
                legacy_ids.append(genre_id)

        duplicate_groups = {code: ids for code, ids in by_code.items() if len(ids) > 1}
        if duplicate_groups:
            print(f"\n{len(duplicate_groups)} BISAC code(s) will merge multiple old genre rows:")
            names_by_id = dict(rows)
            for code, ids in duplicate_groups.items():
                names = [names_by_id[i] for i in ids]
                print(f"  {code}: {names} -> kept as one row")

        total_work_genres = (await db.execute(text("SELECT COUNT(*) FROM work_genres"))).scalar_one()
        print(f"\n{len(rows)} genre rows, {total_work_genres} work_genres associations before migration.")

        if not apply:
            print("\nDry run only — pass --apply to write these changes.")
            return

        name_by_id = dict(rows)
        for code, ids in by_code.items():
            entry = decisions[ids[0]]
            survivor_id, *duplicate_ids = ids
            await db.execute(
                text("UPDATE genres SET code = :code, heading = :heading, label = :label WHERE id = :id"),
                {"code": entry.code, "heading": entry.heading, "label": entry.label, "id": survivor_id},
            )
            for dup_id in duplicate_ids:
                # Repoint associations, ignoring rows that would collide with an
                # association the survivor already has (composite PK on work_genres).
                await db.execute(
                    text(
                        "UPDATE work_genres SET genre_id = :survivor_id WHERE genre_id = :dup_id "
                        "AND work_id NOT IN (SELECT work_id FROM work_genres WHERE genre_id = :survivor_id)"
                    ),
                    {"survivor_id": survivor_id, "dup_id": dup_id},
                )
                await db.execute(text("DELETE FROM work_genres WHERE genre_id = :dup_id"), {"dup_id": dup_id})
                await db.execute(text("DELETE FROM genres WHERE id = :dup_id"), {"dup_id": dup_id})

        for genre_id in legacy_ids:
            name = name_by_id[genre_id]
            await db.execute(
                text("UPDATE genres SET heading = 'Uncategorized', label = :name, legacy_name = :name WHERE id = :id"),
                {"name": name, "id": genre_id},
            )

        await db.commit()

        remaining_work_genres = (await db.execute(text("SELECT COUNT(*) FROM work_genres"))).scalar_one()
        remaining_genres = (await db.execute(text("SELECT COUNT(*) FROM genres"))).scalar_one()
        print(f"\nDone. {remaining_genres} genre rows, {remaining_work_genres} work_genres associations after.")
        if remaining_work_genres != total_work_genres:
            print(
                f"WARNING: work_genres count changed ({total_work_genres} -> {remaining_work_genres}) — "
                "investigate before proceeding to migration 0006."
            )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Write changes (default is dry-run/print-only)")
    args = parser.parse_args()
    asyncio.run(main(args.apply))
