# Bookshelf

A self-hosted personal book library. Scan or type an ISBN, and Bookshelf fills in the title, authors, genres, page count and cover. Then track what you own, what you're reading and what you want to read.

## Features

- **Add books by ISBN** with a barcode scanner (camera) or by typing. Metadata comes from Google Books, with Open Library filling any gaps (cover, genres).
- **Duplicate check:** looking up a book you already own tells you before you fill in a form.
- **Genres** use BISAC subject headings, and you can browse the library by genre.
- **Covers:** fetched automatically and stored on your server, or upload, replace or remove your own.
- **Search** by title or author.
- **Reading tracking:** status, dates, page progress, rating and review per user.
- **Wishlist** that converts into a library book when you buy it.
- **Statistics:** totals, pages read, genre and author breakdowns, books per year, ratings and fun facts.
- **Export / import:** back up the whole library (books, genres, covers) as a zip and merge it into another instance.
- **Multiple users** who share one library, each with their own reading history.
- **Installable PWA** with a mobile-friendly layout.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Python 3.14, FastAPI, SQLAlchemy 2 (async) + asyncpg, Alembic |
| Database | PostgreSQL 16 |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query |
| Serving | nginx (serves the frontend, proxies `/api/`) |
| Packaging | Docker Compose |

## Quick start

You need Docker with the Compose plugin.

```bash
cp .env.example .env
# edit .env: set ADMIN_PASSWORD (or INITIAL_USERS) and SESSION_SECRET
docker compose up -d --build
```

Open <http://localhost:8081> and sign in. The database schema is created and migrated automatically when the backend starts.

### Configuration (`.env`)

| Variable | Required | Purpose |
|---|---|---|
| `ADMIN_PASSWORD` | yes | Password for a single `admin` account, created on first start. Used only if `INITIAL_USERS` is empty. |
| `INITIAL_USERS` | no | Several accounts, as `alice:pw1,bob:pw2`. Existing users are never overwritten, so this can't rotate passwords. |
| `SESSION_SECRET` | yes | Secret used to sign session cookies. Generate one with `python3 -c "import secrets; print(secrets.token_hex(32))"`. |
| `GOOGLE_BOOKS_API_KEY` | no | Raises your Google Books quota. Lookups work without it, but may hit rate limits (HTTP 429), in which case Open Library is used. |
| `DB_HOST`, `BACKEND_HOST`, `BACKEND_PORT`, `CORS_ORIGINS` | no | Only for unusual network setups, such as containers sharing one network namespace. See `.env.example`. |

`.env` is git-ignored. Never commit it.

### Ports

| Port | Service |
|---|---|
| 8081 | Web app (nginx) |
| 8000 | Backend API (direct access, useful for debugging) |

## Development

Run the database and backend in Docker and the frontend with hot reload:

```bash
docker compose up -d db backend
cd frontend
npm ci
npm run dev
```

Other frontend commands: `npm run build` (type-check and build), `npm run lint`.

Backend code is in `backend/app/` (`routers/`, `services/`, `models/`, `schemas/`). Interactive API docs are at <http://localhost:8000/docs>. There is no automated test suite yet.

### Database migrations

Alembic migrations live in `backend/alembic/versions/` and run on every backend start (`alembic upgrade head`). To create one after changing a model:

```bash
docker compose exec backend alembic revision --autogenerate -m "describe change"
```

## Upgrading an older database

Genres were moved from free text to BISAC codes in two migration steps (0005, then 0006). A database that still has the old free-text genres needs a backfill **between** them, otherwise the backend fails to start with `column "heading" ... contains null values`. Back up first, then:

```bash
docker compose stop backend
docker compose exec -T db pg_dump -U bookshelf bookshelf > bookshelf-backup.sql
docker compose run --rm backend alembic upgrade 0005
docker compose run --rm -e PYTHONPATH=/app backend python scripts/migrate_genres_to_bisac.py          # dry run
docker compose run --rm -e PYTHONPATH=/app backend python scripts/migrate_genres_to_bisac.py --apply
docker compose up -d backend
```

Fresh installs don't need this.

## Backups and moving libraries

Use **Import / Export** in the app for a library backup. The export is a zip containing `library.json` and the stored cover images. Importing merges: books already present (matched by ISBN, then Open Library id, then title and author) are skipped, and nothing is deleted or overwritten. Reading history and wishlists aren't included.

For a full backup that includes users and reading history, save both the database and the cover files. A database dump alone doesn't contain the covers:

```bash
docker compose exec -T db pg_dump -U bookshelf bookshelf > bookshelf-backup.sql
docker compose exec -T backend tar -C /data/covers -cf - . > bookshelf-covers.tar
```

`docker compose down -v` deletes both volumes, and with them your library and covers.

Imports of large libraries are held partly in memory. If you limit the backend container's memory, allow around 256 MB.

## Cover storage

Covers are kept as files in the `covers-data` volume, mounted at the path in `COVERS_DIR`. When a book or wishlist item is saved with a cover from another site, the backend downloads a copy, so browsing your library doesn't contact Google or Open Library. Covers that couldn't be downloaded keep their original link and are retried when the backend restarts.

If you use your own compose file, give the backend both settings. Without `COVERS_DIR`, covers stay linked to their original site and uploads are refused:

```yaml
services:
  backend:
    environment:
      COVERS_DIR: /data/covers
    volumes:
      - covers-data:/data/covers

volumes:
  covers-data:
```

Don't set `COVERS_DIR` without the volume: the files would be lost when the container is recreated.

## Updating a running install

```bash
git pull
docker compose up -d --build --force-recreate
```

Make sure the right branch is checked out before building. Rebuilt images only take effect once the containers are recreated. The PWA caches the frontend, so reload twice to pick up a new version.

## Deploying over Tailscale

The compose file is for local use. For a tailnet deployment, run the containers in a Tailscale sidecar's network namespace (`network_mode: service:<ts-container>`) and set `DB_HOST=localhost` and `BACKEND_HOST=localhost` in `.env`. `.env.example` documents the related variables. A personal `docker-compose-tailscale.yml` is git-ignored.

## Data sources

Book data comes from [Google Books](https://developers.google.com/books) and [Open Library](https://openlibrary.org/developers/api). Subject headings follow [BISAC](https://www.bisg.org/complete-bisac-subject-headings-list).
