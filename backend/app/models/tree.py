from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Tree(Base):
    __tablename__ = "trees"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    owner = relationship("User", back_populates="trees")
    persons = relationship("Person", back_populates="tree", cascade="all, delete-orphan", passive_deletes=True)
    relationships = relationship(
        "Relationship", back_populates="tree", cascade="all, delete-orphan", passive_deletes=True
    )
    events = relationship("Event", back_populates="tree", cascade="all, delete-orphan", passive_deletes=True)
    photos = relationship("Photo", back_populates="tree", cascade="all, delete-orphan", passive_deletes=True)
