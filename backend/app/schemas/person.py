from __future__ import annotations

from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, Field

from app.models.enums import DeathDisposition, Gender
from app.schemas.common import ORMModel


class PersonCreate(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    maiden_name: str | None = Field(default=None, max_length=150)
    middle_name: str | None = Field(default=None, max_length=100)
    gender: Gender = Gender.UNKNOWN
    birth_date: date | None = None
    death_date: date | None = None
    death_disposition: DeathDisposition = DeathDisposition.UNKNOWN
    burial_place: str | None = Field(default=None, max_length=255)
    place: str | None = Field(default=None, max_length=255)
    notes: str | None = None
    contacts: dict[str, Any] | None = None
    position_x: float = 0.0
    position_y: float = 0.0


class PersonUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    maiden_name: str | None = Field(default=None, max_length=150)
    middle_name: str | None = Field(default=None, max_length=100)
    gender: Gender | None = None
    birth_date: date | None = None
    death_date: date | None = None
    death_disposition: DeathDisposition | None = None
    burial_place: str | None = Field(default=None, max_length=255)
    place: str | None = Field(default=None, max_length=255)
    notes: str | None = None
    contacts: dict[str, Any] | None = None
    position_x: float | None = None
    position_y: float | None = None


class PersonPositionUpdate(BaseModel):
    x: float
    y: float


class PersonResponse(ORMModel):
    id: int
    tree_id: int
    first_name: str
    last_name: str
    maiden_name: str | None
    middle_name: str | None
    gender: Gender
    birth_date: date | None
    death_date: date | None
    death_disposition: DeathDisposition
    burial_place: str | None
    place: str | None
    notes: str | None
    contacts: dict[str, Any] | None
    position_x: float
    position_y: float
    created_at: datetime
    updated_at: datetime
