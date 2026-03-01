from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import RefreshToken


class RefreshTokenRepository:
    @staticmethod
    def create(db: Session, *, user_id: int, token_hash: str, expires_at: datetime) -> RefreshToken:
        entry = RefreshToken(user_id=user_id, token_hash=token_hash, expires_at=expires_at)
        db.add(entry)
        db.flush()
        db.refresh(entry)
        return entry

    @staticmethod
    def get_valid(db: Session, token_hash: str) -> RefreshToken | None:
        stmt = select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.revoked_at.is_(None),
            RefreshToken.expires_at > datetime.now(timezone.utc),
        )
        return db.scalar(stmt)

    @staticmethod
    def revoke(db: Session, refresh_token: RefreshToken) -> None:
        refresh_token.revoked_at = datetime.now(timezone.utc)

    @staticmethod
    def revoke_all_for_user(db: Session, user_id: int) -> None:
        stmt = select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        for token in db.scalars(stmt).all():
            token.revoked_at = datetime.now(timezone.utc)
