import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.routers import (
    auth,
    covers,
    editions,
    genres,
    library,
    lookup,
    reading,
    reading_list,
    stats,
    wishlist,
    works,
)
from app.services.cover_fetch import localize_all, move_database_covers
from app.startup import seed_users_and_backfill


@asynccontextmanager
async def lifespan(app: FastAPI):
    await seed_users_and_backfill()
    await move_database_covers()
    # In the background: it waits on other sites, and the app is usable meanwhile.
    localizing = asyncio.create_task(localize_all())
    yield
    localizing.cancel()


app = FastAPI(title="Bookshelf", lifespan=lifespan)

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(lookup.router)
app.include_router(works.router)
app.include_router(editions.router)
app.include_router(covers.router)
app.include_router(library.router)
app.include_router(reading.router)
app.include_router(reading_list.router)
app.include_router(wishlist.router)
app.include_router(genres.router)
app.include_router(stats.router)


@app.get("/api/health")
async def health() -> dict:
    return {"status": "ok"}
