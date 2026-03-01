from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import EventKind, EventType


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (UniqueConstraint("tree_id", "system_key", name="uq_tree_system_key"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tree_id: Mapped[int] = mapped_column(ForeignKey("trees.id", ondelete="CASCADE"), index=True, nullable=False)
    person_id: Mapped[int] = mapped_column(ForeignKey("persons.id", ondelete="CASCADE"), index=True, nullable=False)
    type: Mapped[EventType] = mapped_column(
        Enum(EventType, name="event_type", values_callable=lambda enum_cls: [item.value for item in enum_cls]),
        nullable=False,
    )
    event_kind: Mapped[EventKind] = mapped_column(
        Enum(EventKind, name="event_kind", values_callable=lambda enum_cls: [item.value for item in enum_cls]),
        nullable=False,
    )
    event_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    system_key: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    is_deletable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    override_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    tree = relationship("Tree", back_populates="events")
    person = relationship("Person", back_populates="events")
