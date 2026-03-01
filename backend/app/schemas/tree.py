from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import ORMModel


class TreeCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)


class TreeResponse(ORMModel):
    id: int
    owner_id: int
    title: str
    created_at: datetime


class TreeDetailsResponse(TreeResponse):
    persons_count: int
    relationships_count: int
