from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Relationship


class RelationshipRepository:
    @staticmethod
    def list_by_tree(db: Session, tree_id: int) -> list[Relationship]:
        stmt = select(Relationship).where(Relationship.tree_id == tree_id).order_by(Relationship.created_at.asc())
        return list(db.scalars(stmt).all())

    @staticmethod
    def create(db: Session, *, tree_id: int, payload: dict) -> Relationship:
        relationship = Relationship(tree_id=tree_id, **payload)
        db.add(relationship)
        db.flush()
        db.refresh(relationship)
        return relationship

    @staticmethod
    def get_by_id(db: Session, relationship_id: int) -> Relationship | None:
        stmt = select(Relationship).where(Relationship.id == relationship_id)
        return db.scalar(stmt)

    @staticmethod
    def delete(db: Session, relationship: Relationship) -> None:
        db.delete(relationship)

    @staticmethod
    def update(relationship: Relationship, payload: dict) -> Relationship:
        for key, value in payload.items():
            setattr(relationship, key, value)
        return relationship
