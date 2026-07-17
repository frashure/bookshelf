from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.routers import auth, editions, genres, lookup, reading, reading_list, wishlist, works

app = FastAPI(title="Bookshelf")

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
app.include_router(reading.router)
app.include_router(reading_list.router)
app.include_router(wishlist.router)
app.include_router(genres.router)


@app.get("/api/health")
async def health() -> dict:
    return {"status": "ok"}
