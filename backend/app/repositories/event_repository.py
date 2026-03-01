from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Event
from app.models.enums import EventKind, EventType


class EventRepository:
    @staticmethod
    def list_by_person(db: Session, person_id: int) -> list[Event]:
        stmt = (
            select(Event)
            .where(Event.person_id == person_id)
            .order_by(Event.event_date.asc().nulls_last(), Event.created_at.asc())
        )
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_by_id(db: Session, event_id: int) -> Event | None:
        stmt = select(Event).where(Event.id == event_id)
        return db.scalar(stmt)

    @staticmethod
    def create_custom(db: Session, *, tree_id: int, person_id: int, text: str, event_date) -> Event:
        event = Event(
            tree_id=tree_id,
            person_id=person_id,
            type=EventType.CUSTOM,
            event_kind=EventKind.CUSTOM,
            event_date=event_date,
            text=text,
            system_key=None,
            is_deletable=True,
        )
        db.add(event)
        db.flush()
        db.refresh(event)
        return event

    @staticmethod
    def list_system_by_tree(db: Session, tree_id: int) -> list[Event]:
        stmt = select(Event).where(Event.tree_id == tree_id, Event.type == EventType.SYSTEM)
        return list(db.scalars(stmt).all())

    @staticmethod
    def delete(db: Session, event: Event) -> None:
        db.delete(event)
