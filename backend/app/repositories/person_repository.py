from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Person


class PersonRepository:
    @staticmethod
    def list_by_tree(db: Session, tree_id: int) -> list[Person]:
        stmt = select(Person).where(Person.tree_id == tree_id).order_by(Person.created_at.asc())
        return list(db.scalars(stmt).all())

    @staticmethod
    def create(db: Session, tree_id: int, payload: dict[str, Any]) -> Person:
        person = Person(tree_id=tree_id, **payload)
        db.add(person)
        db.flush()
        db.refresh(person)
        return person

    @staticmethod
    def get_by_id(db: Session, person_id: int) -> Person | None:
        stmt = select(Person).where(Person.id == person_id)
        return db.scalar(stmt)

    @staticmethod
    def update(person: Person, payload: dict[str, Any]) -> Person:
        for key, value in payload.items():
            setattr(person, key, value)
        return person

    @staticmethod
    def delete(db: Session, person: Person) -> None:
        db.delete(person)

    @staticmethod
    def count_by_tree(db: Session, tree_id: int) -> int:
        stmt = select(func.count(Person.id)).where(Person.tree_id == tree_id)
        return db.scalar(stmt) or 0
