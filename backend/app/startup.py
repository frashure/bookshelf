from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import async_session_factory
from app.models.reading_log import ReadingLog
from app.models.user import User


def _parse_initial_users() -> list[tuple[str, str]]:
    """"alice:pass1,bob:pass2" from INITIAL_USERS, falling back to a single "admin"
    account from the legacy ADMIN_PASSWORD so an existing .env keeps working unmodified.
    """
    settings = get_settings()
    if settings.initial_users:
        pairs = []
        for entry in settings.initial_users.split(","):
            entry = entry.strip()
            if not entry or ":" not in entry:
                continue
            username, password = entry.split(":", 1)
            pairs.append((username.strip(), password))
        return pairs
    if settings.admin_password:
        return [("admin", settings.admin_password)]
    return []


async def seed_users_and_backfill() -> None:
    """Create any missing configured users (never overwrites an existing password),
    then attribute any pre-existing reading logs from before multi-user (user_id IS
    NULL) to the first configured user.
    """
    pairs = _parse_initial_users()
    if not pairs:
        return

    async with async_session_factory() as db:
        first_user_id: int | None = None
        for username, password in pairs:
            existing = (
                await db.execute(select(User).where(User.username == username))
            ).scalar_one_or_none()
            if existing is None:
                user = User(username=username, password_hash=hash_password(password))
                db.add(user)
                await db.flush()
                if first_user_id is None:
                    first_user_id = user.id
            elif first_user_id is None:
                first_user_id = existing.id

        if first_user_id is not None:
            unassigned = (
                await db.execute(select(ReadingLog).where(ReadingLog.user_id.is_(None)))
            ).scalars()
            for log in unassigned:
                log.user_id = first_user_id

        await db.commit()
