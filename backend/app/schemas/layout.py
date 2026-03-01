from __future__ import annotations

from pydantic import BaseModel


class LayoutNodePosition(BaseModel):
    person_id: int
    x: float
    y: float


class AutoLayoutResponse(BaseModel):
    updated_positions: list[LayoutNodePosition]
