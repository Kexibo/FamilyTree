from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Photo


class PhotoRepository:
    @staticmethod
    def list_by_person(db: Session, person_id: int) -> list[Photo]:
        stmt = select(Photo).where(Photo.person_id == person_id).order_by(Photo.created_at.desc())
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_by_id(db: Session, photo_id: int) -> Photo | None:
        stmt = select(Photo).where(Photo.id == photo_id)
        return db.scalar(stmt)

    @staticmethod
    def create(db: Session, *, tree_id: int, person_id: int, url: str, s3_key: str) -> Photo:
        photo = Photo(tree_id=tree_id, person_id=person_id, url=url, s3_key=s3_key)
        db.add(photo)
        db.flush()
        db.refresh(photo)
        return photo

    @staticmethod
    def delete(db: Session, photo: Photo) -> None:
        db.delete(photo)
