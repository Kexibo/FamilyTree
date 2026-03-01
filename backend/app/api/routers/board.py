from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_person_owner, require_tree_owner
from app.db.session import get_db
from app.models import User
from app.repositories.person_repository import PersonRepository
from app.schemas.layout import AutoLayoutResponse, LayoutNodePosition
from app.schemas.person import PersonPositionUpdate, PersonResponse
from app.services.layout_service import LayoutService

router = APIRouter(tags=["board"])


@router.patch("/persons/{person_id}/position", response_model=PersonResponse)
def update_person_position(
    person_id: int,
    payload: PersonPositionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PersonResponse:
    person = require_person_owner(db, current_user, person_id)
    PersonRepository.update(person, {"position_x": payload.x, "position_y": payload.y})
    db.commit()
    db.refresh(person)
    return PersonResponse.model_validate(person)


@router.post("/trees/{tree_id}/layout/auto", response_model=AutoLayoutResponse)
def run_auto_layout(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AutoLayoutResponse:
    require_tree_owner(db, current_user, tree_id)
    updated = LayoutService.auto_layout(db, tree_id)
    db.commit()
    return AutoLayoutResponse(
        updated_positions=[LayoutNodePosition(person_id=pid, x=x, y=y) for pid, x, y in updated]
    )
