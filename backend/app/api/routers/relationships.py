from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_relationship_owner, require_tree_owner
from app.core.errors import AppHTTPException
from app.db.session import get_db
from app.models import User
from app.models.enums import RelationshipType
from app.repositories.person_repository import PersonRepository
from app.repositories.relationship_repository import RelationshipRepository
from app.schemas.common import MessageResponse
from app.schemas.relationship import RelationshipCreate, RelationshipResponse, RelationshipUpdate
from app.services.event_generator_service import EventGeneratorService
from app.services.person_naming_service import PersonNamingService

router = APIRouter(tags=["relationships"])


def _build_parent_graph(db: Session, tree_id: int) -> dict[int, set[int]]:
    graph: dict[int, set[int]] = {}
    for item in RelationshipRepository.list_by_tree(db, tree_id):
        if item.type != RelationshipType.PARENT_CHILD:
            continue
        graph.setdefault(item.to_person_id, set()).add(item.from_person_id)
    return graph


def _is_ancestor(parent_graph: dict[int, set[int]], ancestor_id: int, descendant_id: int) -> bool:
    stack = [descendant_id]
    visited: set[int] = set()
    while stack:
        current = stack.pop()
        if current in visited:
            continue
        visited.add(current)
        for parent_id in parent_graph.get(current, set()):
            if parent_id == ancestor_id:
                return True
            stack.append(parent_id)
    return False


@router.get("/trees/{tree_id}/relationships", response_model=list[RelationshipResponse])
def list_relationships(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[RelationshipResponse]:
    require_tree_owner(db, current_user, tree_id)
    items = RelationshipRepository.list_by_tree(db, tree_id)
    return [RelationshipResponse.model_validate(item) for item in items]


@router.post("/trees/{tree_id}/relationships", response_model=RelationshipResponse)
def create_relationship(
    tree_id: int,
    payload: RelationshipCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RelationshipResponse:
    require_tree_owner(db, current_user, tree_id)

    from_person = PersonRepository.get_by_id(db, payload.from_person_id)
    to_person = PersonRepository.get_by_id(db, payload.to_person_id)
    if not from_person or not to_person:
        raise AppHTTPException(404, "person_not_found", "Person not found")

    if from_person.tree_id != tree_id or to_person.tree_id != tree_id:
        raise AppHTTPException(400, "invalid_tree", "Relationship members must belong to selected tree")

    if payload.from_person_id == payload.to_person_id:
        raise AppHTTPException(400, "invalid_relationship", "from_person_id and to_person_id must differ")

    if payload.type == RelationshipType.SPOUSE:
        parent_graph = _build_parent_graph(db, tree_id)
        if _is_ancestor(parent_graph, payload.from_person_id, payload.to_person_id) or _is_ancestor(
            parent_graph, payload.to_person_id, payload.from_person_id
        ):
            raise AppHTTPException(400, "invalid_relationship", "Spouse relationship cannot be between ancestor and descendant")

    try:
        relationship = RelationshipRepository.create(db, tree_id=tree_id, payload=payload.model_dump())
    except IntegrityError as exc:
        db.rollback()
        raise AppHTTPException(409, "relationship_exists", "Relationship already exists") from exc

    if payload.type == RelationshipType.PARENT_CHILD:
        PersonNamingService.autofill_middle_name_from_father(db, to_person)

    EventGeneratorService.regenerate_tree_system_events(db, tree_id)
    db.commit()
    db.refresh(relationship)

    return RelationshipResponse.model_validate(relationship)


@router.delete("/relationships/{relationship_id}", response_model=MessageResponse)
def delete_relationship(
    relationship_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    relationship = require_relationship_owner(db, current_user, relationship_id)
    tree_id = relationship.tree_id
    RelationshipRepository.delete(db, relationship)
    db.flush()
    EventGeneratorService.regenerate_tree_system_events(db, tree_id)
    db.commit()
    return MessageResponse(message="Relationship deleted")


@router.patch("/relationships/{relationship_id}", response_model=RelationshipResponse)
def update_relationship(
    relationship_id: int,
    payload: RelationshipUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RelationshipResponse:
    relationship = require_relationship_owner(db, current_user, relationship_id)
    RelationshipRepository.update(relationship, payload.model_dump(exclude_unset=True))
    db.flush()
    EventGeneratorService.regenerate_tree_system_events(db, relationship.tree_id)
    db.commit()
    db.refresh(relationship)
    return RelationshipResponse.model_validate(relationship)
