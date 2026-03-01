from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Person, Relationship, Tree


class TreeRepository:
    @staticmethod
    def list_by_owner(db: Session, owner_id: int) -> list[Tree]:
        stmt = select(Tree).where(Tree.owner_id == owner_id).order_by(Tree.created_at.desc())
        return list(db.scalars(stmt).all())

    @staticmethod
    def create(db: Session, *, owner_id: int, title: str) -> Tree:
        tree = Tree(owner_id=owner_id, title=title)
        db.add(tree)
        db.flush()
        db.refresh(tree)
        return tree

    @staticmethod
    def get_by_id_for_owner(db: Session, tree_id: int, owner_id: int) -> Tree | None:
        stmt = select(Tree).where(Tree.id == tree_id, Tree.owner_id == owner_id)
        return db.scalar(stmt)

    @staticmethod
    def delete(db: Session, tree: Tree) -> None:
        db.delete(tree)

    @staticmethod
    def get_counts(db: Session, tree_id: int) -> tuple[int, int]:
        persons_stmt = select(func.count(Person.id)).where(Person.tree_id == tree_id)
        relationships_stmt = select(func.count(Relationship.id)).where(Relationship.tree_id == tree_id)
        persons_count = db.scalar(persons_stmt) or 0
        relationships_count = db.scalar(relationships_stmt) or 0
        return persons_count, relationships_count
