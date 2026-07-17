import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Cookie, HTTPException, status

from app.core.config import get_settings

_JWT_ALGORITHM = "HS256"


def verify_admin_password(plain_password: str) -> bool:
    settings = get_settings()
    return secrets.compare_digest(plain_password, settings.admin_password)


def create_session_token() -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": "admin",
        "iat": now,
        "exp": now + timedelta(seconds=settings.session_max_age_seconds),
    }
    return jwt.encode(payload, settings.session_secret, algorithm=_JWT_ALGORITHM)


def require_session(
    session_cookie: str | None = Cookie(default=None, alias=get_settings().session_cookie_name),
) -> None:
    settings = get_settings()
    if not session_cookie:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    try:
        jwt.decode(session_cookie, settings.session_secret, algorithms=[_JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired session") from exc
