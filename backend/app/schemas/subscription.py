from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel

from app.models.enums import SubscriptionStatus


class SubscriptionResponse(BaseModel):
    plan: str
    status: SubscriptionStatus
    expires_at: datetime | None
