from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.models.enums import RelationshipType
from app.schemas.common import ORMModel


class RelationshipCreate(BaseModel):
    type: RelationshipType
    from_person_id: int
    to_person_id: int
    meta: dict[str, Any] | None = None


class RelationshipUpdate(BaseModel):
    meta: dict[str, Any] | None = None


class RelationshipResponse(ORMModel):
    id: int
    tree_id: int
    type: RelationshipType
    from_person_id: int
    to_person_id: int
    meta: dict[str, Any] | None
    created_at: datetime
