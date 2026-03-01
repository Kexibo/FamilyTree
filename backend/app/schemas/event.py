from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, Field

from app.models.enums import EventKind, EventType
from app.schemas.common import ORMModel


class CustomEventCreate(BaseModel):
    event_date: date | None = None
    text: str = Field(min_length=1)


class EventUpdate(BaseModel):
    text: str | None = None
    event_date: date | None = None
    override_text: str | None = None


class EventResponse(ORMModel):
    id: int
    tree_id: int
    person_id: int
    type: EventType
    event_kind: EventKind
    event_date: date | None
    text: str
    system_key: str | None
    is_deletable: bool
    override_text: str | None
    created_at: datetime
    display_text: str = ""
