from collections import Counter, defaultdict
from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.db.session import get_db
from app.models.author import Author
from app.models.edition import Edition
from app.models.genre import Genre
from app.models.reading_log import ReadingLog, ReadingStatus
from app.models.user import User
from app.models.work import Work, work_authors, work_genres
from app.schemas.stats import (
    BookRef,
    Breakdown,
    Count,
    LibraryStats,
    RatingBucket,
    RatingStats,
    Totals,
    YearCount,
)

router = APIRouter(prefix="/api/stats", tags=["stats"], dependencies=[Depends(get_current_user)])

_TOP_GENRES = 8
_TOP_AUTHORS = 5


def _breakdown(total: Counter, read: Counter, limit: int | None = None) -> list[Breakdown]:
    rows = sorted(total, key=lambda n: (-total[n], n))
    if limit:
        rows = rows[:limit]
    return [Breakdown(name=n, total=total[n], read=read[n]) for n in rows]


@router.get("", response_model=LibraryStats)
async def get_stats(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> LibraryStats:
    # Library facts are shared; everything "read" is scoped to the requesting user's
    # own reading logs. Column-level queries (not ORM entities) keep memory small.
    works = (
        await db.execute(
            select(Work.id, Work.title, Work.category, func.max(Edition.page_count))
            .outerjoin(Edition, Edition.work_id == Work.id)
            .group_by(Work.id)
        )
    ).all()
    pages_by_work = {w.id: (w[3] or 0) for w in works}
    category_by_work = {w.id: (w.category.value if w.category else "unclassified") for w in works}

    editions = (await db.execute(select(Edition.format))).scalars().all()
    formats = Counter(f.value for f in editions)

    genre_rows = (
        await db.execute(
            select(work_genres.c.work_id, Genre.heading, Genre.label).join(
                Genre, Genre.id == work_genres.c.genre_id
            )
        )
    ).all()
    author_rows = (
        await db.execute(
            select(work_authors.c.work_id, Author.name).join(Author, Author.id == work_authors.c.author_id)
        )
    ).all()

    logs = (
        await db.execute(
            select(
                ReadingLog.status,
                ReadingLog.started_at,
                ReadingLog.finished_at,
                ReadingLog.rating,
                Edition.id,
                Edition.work_id,
                Edition.page_count,
            )
            .join(Edition, Edition.id == ReadingLog.edition_id)
            .where(ReadingLog.user_id == current_user.id)
        )
    ).all()

    finished = [r for r in logs if r.status == ReadingStatus.FINISHED]
    read_works = {r.work_id for r in finished}
    work_title = {w.id: w.title for w in works}

    # A work's pages when read: the edition actually read, else its longest edition.
    pages_read_by_work: dict[int, int] = {}
    for r in finished:
        pages_read_by_work[r.work_id] = max(
            pages_read_by_work.get(r.work_id, 0), r.page_count or pages_by_work.get(r.work_id, 0)
        )

    # Breakdowns: a work with several genres/authors counts once in each.
    def tally(pairs: list[tuple[int, str]]) -> tuple[Counter, Counter]:
        total, read = Counter(), Counter()
        for work_id, name in set(pairs):
            total[name] += 1
            if work_id in read_works:
                read[name] += 1
        return total, read

    heading_total, heading_read = tally([(r.work_id, r.heading) for r in genre_rows])
    label_total, label_read = tally([(r.work_id, r.label) for r in genre_rows])
    author_total, author_read = tally([(r.work_id, r.name) for r in author_rows])
    cat_total, cat_read = tally([(wid, c) for wid, c in category_by_work.items()])

    today = date.today()
    years = Counter(r.finished_at.year for r in finished if r.finished_at)
    ratings = [float(r.rating) for r in logs if r.rating is not None]
    rating_counts = Counter(ratings)
    spans = [
        (r.finished_at - r.started_at).days
        for r in finished
        if r.started_at and r.finished_at and r.finished_at >= r.started_at
    ]

    with_pages = [p for p in pages_by_work.values() if p]
    candidates = {}  # one entry per work read, keeping its longest read
    for r in finished:
        pages = r.page_count or pages_by_work.get(r.work_id, 0)
        if pages and (r.work_id not in candidates or pages > candidates[r.work_id].pages):
            candidates[r.work_id] = BookRef(edition_id=r.id, title=work_title[r.work_id], pages=pages)
    ranked = sorted(candidates.values(), key=lambda b: (b.pages, b.title))

    return LibraryStats(
        totals=Totals(
            books=len(works),
            editions=len(editions),
            pages=sum(with_pages),
            books_with_pages=len(with_pages),
            books_read=len(read_works),
            pages_read=sum(pages_read_by_work.values()),
            currently_reading=sum(1 for r in logs if r.status == ReadingStatus.READING),
            did_not_finish=sum(1 for r in logs if r.status == ReadingStatus.DNF),
            read_this_year=years.get(today.year, 0),
        ),
        by_heading=_breakdown(heading_total, heading_read),
        by_genre=_breakdown(label_total, label_read, _TOP_GENRES),
        by_category=_breakdown(cat_total, cat_read),
        read_by_year=[YearCount(year=y, count=c) for y, c in sorted(years.items())],
        ratings=RatingStats(
            average=round(sum(ratings) / len(ratings), 2) if ratings else None,
            count=len(ratings),
            distribution=[
                RatingBucket(rating=v / 2, count=rating_counts.get(v / 2, 0)) for v in range(1, 11)
            ],
        ),
        top_authors=_breakdown(author_total, author_read, _TOP_AUTHORS),
        formats=[Count(name=n, count=c) for n, c in formats.most_common()],
        average_pages=round(sum(with_pages) / len(with_pages)) if with_pages else None,
        average_days_to_finish=round(sum(spans) / len(spans)) if spans else None,
        longest_read=ranked[-1] if ranked else None,
        shortest_read=ranked[0] if ranked else None,
    )
