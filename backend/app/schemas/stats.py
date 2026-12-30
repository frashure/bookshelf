from pydantic import BaseModel


class Count(BaseModel):
    name: str
    count: int


class Breakdown(BaseModel):
    name: str
    total: int
    read: int


class YearCount(BaseModel):
    year: int
    count: int


class RatingBucket(BaseModel):
    rating: float
    count: int


class BookRef(BaseModel):
    edition_id: int
    title: str
    pages: int


class Totals(BaseModel):
    books: int
    editions: int
    pages: int
    books_with_pages: int
    books_read: int
    pages_read: int
    currently_reading: int
    did_not_finish: int
    read_this_year: int


class RatingStats(BaseModel):
    average: float | None
    count: int
    distribution: list[RatingBucket]


class LibraryStats(BaseModel):
    totals: Totals
    by_heading: list[Breakdown]
    by_genre: list[Breakdown]
    by_category: list[Breakdown]
    read_by_year: list[YearCount]
    ratings: RatingStats
    top_authors: list[Breakdown]
    formats: list[Count]
    average_pages: int | None
    average_days_to_finish: int | None
    longest_read: BookRef | None
    shortest_read: BookRef | None
