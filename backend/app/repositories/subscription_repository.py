from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Subscription
from app.models.enums import SubscriptionStatus


class SubscriptionRepository:
    @staticmethod
    def get_by_user_id(db: Session, user_id: int) -> Subscription | None:
        stmt = select(Subscription).where(Subscription.user_id == user_id)
        return db.scalar(stmt)

    @staticmethod
    def ensure_default(db: Session, user_id: int) -> Subscription:
        existing = SubscriptionRepository.get_by_user_id(db, user_id)
        if existing:
            return existing

        subscription = Subscription(
            user_id=user_id,
            plan="free",
            status=SubscriptionStatus.ACTIVE,
            expires_at=datetime.now(timezone.utc) + timedelta(days=365),
        )
        db.add(subscription)
        db.flush()
        db.refresh(subscription)
        return subscription
