from __future__ import annotations

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_person_owner, require_tree_owner
from app.core.errors import AppHTTPException
from app.db.session import get_db
from app.models import User
from app.repositories.photo_repository import PhotoRepository
from app.schemas.common import MessageResponse
from app.schemas.photo import PhotoResponse
from app.services.storage_service import build_photo_key, delete_photo, set_photo_public, upload_photo

router = APIRouter(tags=["photos"])


@router.post("/persons/{person_id}/photos", response_model=PhotoResponse)
def upload_person_photo(
    person_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PhotoResponse:
    person = require_person_owner(db, current_user, person_id)
    file_bytes = file.file.read()
    if not file_bytes:
        raise AppHTTPException(400, "empty_file", "Uploaded file is empty")

    key = build_photo_key(person.tree_id, person.id, file.filename or "photo")
    public_url = upload_photo(file_bytes, key, file.content_type)

    photo = PhotoRepository.create(db, tree_id=person.tree_id, person_id=person.id, url=public_url, s3_key=key)
    db.commit()
    db.refresh(photo)

    return PhotoResponse.model_validate(photo)


@router.get("/persons/{person_id}/photos", response_model=list[PhotoResponse])
def list_person_photos(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[PhotoResponse]:
    require_person_owner(db, current_user, person_id)
    photos = PhotoRepository.list_by_person(db, person_id)
    for photo in photos:
        set_photo_public(photo.s3_key)
    return [PhotoResponse.model_validate(photo) for photo in photos]


@router.delete("/photos/{photo_id}", response_model=MessageResponse)
def delete_person_photo(
    photo_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    photo = PhotoRepository.get_by_id(db, photo_id)
    if photo is None:
        raise AppHTTPException(404, "photo_not_found", "Photo not found")

    require_tree_owner(db, current_user, photo.tree_id)
    delete_photo(photo.s3_key)
    PhotoRepository.delete(db, photo)
    db.commit()

    return MessageResponse(message="Photo deleted")
