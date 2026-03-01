from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppHTTPException
from app.models.enums import SubscriptionStatus
from app.repositories.person_repository import PersonRepository
from app.repositories.subscription_repository import SubscriptionRepository


class SubscriptionService:
    @staticmethod
    def is_active_subscription(db: Session, user_id: int) -> bool:
        subscription = SubscriptionRepository.get_by_user_id(db, user_id)
        if subscription is None:
            return False
        if subscription.status != SubscriptionStatus.ACTIVE:
            return False
        if subscription.expires_at is None:
            return True
        return subscription.expires_at > datetime.now(timezone.utc)

    @staticmethod
    def enforce_person_creation_limits(db: Session, user_id: int, tree_id: int) -> None:
        settings = get_settings()
        count = PersonRepository.count_by_tree(db, tree_id)
        if count < settings.subscription_free_person_limit:
            return
        if SubscriptionService.is_active_subscription(db, user_id):
            return
        raise AppHTTPException(
            402,
            "subscription_required",
            "Person limit exceeded for free plan. Activate subscription to continue.",
        )
