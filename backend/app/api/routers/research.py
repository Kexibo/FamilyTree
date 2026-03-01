from __future__ import annotations

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_person_owner, require_tree_owner
from app.db.session import get_db
from app.models import User

router = APIRouter(tags=["research"])


@router.post("/research/import")
async def import_archive_file(
    tree_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_tree_owner(db, current_user, tree_id)
    return {
        "status": "queued",
        "filename": file.filename,
        "message": "OCR/NLP import pipeline placeholder",
    }


@router.get("/research/candidates/{person_id}")
def get_external_candidates(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    person = require_person_owner(db, current_user, person_id)
    return {
        "person_id": person_id,
        "sources": [
            {
                "source": "vk",
                "title": f"{person.last_name} {person.first_name}",
                "url": "https://vk.com/example",
                "confidence": 0.62,
            },
            {
                "source": "public_archive",
                "title": "Запись архива",
                "url": "https://archive.example.org/record/123",
                "confidence": 0.74,
            },
        ],
    }


@router.get("/research/duplicates/{tree_id}")
def find_duplicate_persons(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_tree_owner(db, current_user, tree_id)
    return {"tree_id": tree_id, "candidates": []}


@router.get("/research/hypotheses/{tree_id}")
def get_relationship_hypotheses(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_tree_owner(db, current_user, tree_id)
    return {"tree_id": tree_id, "hypotheses": []}


@router.get("/research/timeline/{tree_id}")
def get_family_timeline(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_tree_owner(db, current_user, tree_id)
    return {"tree_id": tree_id, "timeline": []}


@router.get("/research/sources/{person_id}")
def get_person_sources(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_person_owner(db, current_user, person_id)
    return {"person_id": person_id, "sources": []}


@router.post("/research/sources/{person_id}")
def attach_person_source(
    person_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    require_person_owner(db, current_user, person_id)
    return {"person_id": person_id, "attached": payload}
