from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, Float, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import DeathDisposition, Gender


class Person(Base):
    __tablename__ = "persons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tree_id: Mapped[int] = mapped_column(ForeignKey("trees.id", ondelete="CASCADE"), index=True, nullable=False)

    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    maiden_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    middle_name: Mapped[str | None] = mapped_column(String(100), nullable=True)

    gender: Mapped[Gender] = mapped_column(
        Enum(Gender, name="gender", values_callable=lambda enum_cls: [item.value for item in enum_cls]),
        default=Gender.UNKNOWN,
        nullable=False,
    )
    birth_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    death_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    death_disposition: Mapped[DeathDisposition] = mapped_column(
        Enum(
            DeathDisposition,
            name="death_disposition",
            values_callable=lambda enum_cls: [item.value for item in enum_cls],
        ),
        default=DeathDisposition.UNKNOWN,
        nullable=False,
    )
    burial_place: Mapped[str | None] = mapped_column(String(255), nullable=True)
    place: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    contacts: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    position_x: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    position_y: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    tree = relationship("Tree", back_populates="persons")
    events = relationship("Event", back_populates="person", cascade="all, delete-orphan", passive_deletes=True)
    photos = relationship("Photo", back_populates="person", cascade="all, delete-orphan", passive_deletes=True)
