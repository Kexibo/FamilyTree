from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppHTTPException
from app.core.security import (
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    hash_password,
    verify_password,
)
from app.repositories.refresh_token_repository import RefreshTokenRepository
from app.repositories.subscription_repository import SubscriptionRepository
from app.repositories.user_repository import UserRepository


def _hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


class AuthService:
    @staticmethod
    def register(db: Session, email: str, password: str):
        if UserRepository.get_by_email(db, email):
            raise AppHTTPException(409, "email_exists", "User with this email already exists")

        user = UserRepository.create(db, email=email, password_hash=hash_password(password))
        SubscriptionRepository.ensure_default(db, user.id)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def login(db: Session, email: str, password: str) -> tuple[str, str]:
        user = UserRepository.get_by_email(db, email)
        if user is None or not verify_password(password, user.password_hash):
            raise AppHTTPException(401, "invalid_credentials", "Invalid email or password")

        settings = get_settings()
        jti = str(uuid4())
        refresh_token = create_refresh_token(subject=user.email, user_id=user.id, jti=jti)
        access_token = create_access_token(subject=user.email, user_id=user.id)

        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.jwt_refresh_expire_days)
        RefreshTokenRepository.create(
            db,
            user_id=user.id,
            token_hash=_hash_refresh_token(refresh_token),
            expires_at=expires_at,
        )
        db.commit()

        return access_token, refresh_token

    @staticmethod
    def refresh(db: Session, refresh_token: str) -> tuple[str, str]:
        try:
            payload = decode_refresh_token(refresh_token)
        except TokenError as exc:
            raise AppHTTPException(401, "invalid_refresh_token", str(exc)) from exc

        uid = payload.get("uid")
        email = payload.get("sub")
        if uid is None or email is None:
            raise AppHTTPException(401, "invalid_refresh_token", "Malformed refresh token")

        stored = RefreshTokenRepository.get_valid(db, _hash_refresh_token(refresh_token))
        if stored is None:
            raise AppHTTPException(401, "invalid_refresh_token", "Refresh token is revoked or expired")

        user = UserRepository.get_by_id(db, int(uid))
        if user is None:
            raise AppHTTPException(404, "user_not_found", "User not found")

        RefreshTokenRepository.revoke(db, stored)

        settings = get_settings()
        jti = str(uuid4())
        next_refresh = create_refresh_token(subject=email, user_id=user.id, jti=jti)
        next_access = create_access_token(subject=email, user_id=user.id)
        expires_at = datetime.now(timezone.utc) + timedelta(days=settings.jwt_refresh_expire_days)

        RefreshTokenRepository.create(
            db,
            user_id=user.id,
            token_hash=_hash_refresh_token(next_refresh),
            expires_at=expires_at,
        )
        db.commit()

        return next_access, next_refresh

    @staticmethod
    def logout(db: Session, refresh_token: str | None, user_id: int) -> None:
        if refresh_token:
            stored = RefreshTokenRepository.get_valid(db, _hash_refresh_token(refresh_token))
            if stored:
                RefreshTokenRepository.revoke(db, stored)
        else:
            RefreshTokenRepository.revoke_all_for_user(db, user_id)
        db.commit()
