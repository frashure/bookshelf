from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.core.config import get_settings
from app.core.security import create_session_token, require_session, verify_admin_password
from app.schemas.auth import LoginRequest

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login")
async def login(payload: LoginRequest, response: Response) -> dict:
    if not verify_admin_password(payload.password):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect password")

    settings = get_settings()
    response.set_cookie(
        key=settings.session_cookie_name,
        value=create_session_token(),
        max_age=settings.session_max_age_seconds,
        httponly=True,
        samesite="lax",
        secure=settings.session_cookie_secure,
    )
    return {"ok": True}


@router.post("/logout")
async def logout(response: Response) -> dict:
    response.delete_cookie(get_settings().session_cookie_name)
    return {"ok": True}


@router.get("/me", dependencies=[Depends(require_session)])
async def me() -> dict:
    return {"ok": True}
