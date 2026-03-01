from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models import User
from app.models.enums import SubscriptionStatus
from app.repositories.subscription_repository import SubscriptionRepository
from app.schemas.subscription import SubscriptionResponse

router = APIRouter(prefix="/billing", tags=["billing"])


@router.get("/subscription", response_model=SubscriptionResponse)
def get_subscription(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    subscription = SubscriptionRepository.ensure_default(db, current_user.id)
    db.commit()
    db.refresh(subscription)
    return SubscriptionResponse(
        plan=subscription.plan,
        status=subscription.status,
        expires_at=subscription.expires_at,
    )


@router.post("/subscribe-placeholder", response_model=SubscriptionResponse)
def subscribe_placeholder(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    subscription = SubscriptionRepository.ensure_default(db, current_user.id)
    subscription.status = SubscriptionStatus.ACTIVE
    subscription.plan = "pro"
    subscription.expires_at = datetime.now(timezone.utc) + timedelta(days=365)
    db.commit()
    db.refresh(subscription)
    return SubscriptionResponse(
        plan=subscription.plan,
        status=subscription.status,
        expires_at=subscription.expires_at,
    )
