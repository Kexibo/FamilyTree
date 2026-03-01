from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_person_owner, require_tree_owner
from app.core.errors import AppHTTPException
from app.db.session import get_db
from app.models import User
from app.models.enums import EventType, RelationshipType
from app.repositories.event_repository import EventRepository
from app.repositories.relationship_repository import RelationshipRepository
from app.schemas.common import MessageResponse
from app.schemas.event import CustomEventCreate, EventResponse, EventUpdate
from app.services.event_generator_service import EventGeneratorService

router = APIRouter(tags=["events"])


def _to_event_response(event) -> EventResponse:
    payload = EventResponse.model_validate(event).model_dump()
    payload["display_text"] = event.override_text or event.text
    return EventResponse(**payload)


def _extract_relationship_id(system_key: str | None) -> int | None:
    if not system_key:
        return None
    # marriage:{relationship_id}:{person_id}
    parts = system_key.split(":")
    if len(parts) != 3 or parts[0] != "marriage":
        return None
    if not parts[1].isdigit():
        return None
    return int(parts[1])


@router.get("/persons/{person_id}/events", response_model=list[EventResponse])
def list_events(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[EventResponse]:
    person = require_person_owner(db, current_user, person_id)
    EventGeneratorService.regenerate_tree_system_events(db, person.tree_id)
    db.commit()
    events = EventRepository.list_by_person(db, person_id)
    return [_to_event_response(event) for event in events]


@router.post("/persons/{person_id}/events", response_model=EventResponse)
def create_custom_event(
    person_id: int,
    payload: CustomEventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> EventResponse:
    person = require_person_owner(db, current_user, person_id)
    event = EventRepository.create_custom(
        db,
        tree_id=person.tree_id,
        person_id=person_id,
        text=payload.text,
        event_date=payload.event_date,
    )
    db.commit()
    db.refresh(event)
    return _to_event_response(event)


@router.patch("/events/{event_id}", response_model=EventResponse)
def patch_event(
    event_id: int,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> EventResponse:
    event = EventRepository.get_by_id(db, event_id)
    if event is None:
        raise AppHTTPException(404, "event_not_found", "Event not found")

    require_tree_owner(db, current_user, event.tree_id)

    if event.type == EventType.SYSTEM:
        if payload.text is not None:
            raise AppHTTPException(
                400,
                "invalid_update",
                "System event does not allow text updates",
            )
        relationship_id = _extract_relationship_id(event.system_key)
        if payload.event_date is not None and relationship_id is not None:
            relationship = RelationshipRepository.get_by_id(db, relationship_id)
            if relationship and relationship.type == RelationshipType.SPOUSE:
                meta = dict(relationship.meta or {})
                status = str(meta.get("status", "")).lower()
                is_divorce_event = status == "divorced" or bool(meta.get("divorce_date")) or ("развод" in (event.text or "").lower())
                if is_divorce_event:
                    meta["divorce_date"] = payload.event_date.isoformat()
                    meta["divorce_year"] = payload.event_date.year
                else:
                    meta["marriage_date"] = payload.event_date.isoformat()
                    meta["marriage_year"] = payload.event_date.year
                relationship.meta = meta
                EventGeneratorService.regenerate_tree_system_events(db, relationship.tree_id)
                db.commit()
                updated = EventRepository.get_by_id(db, event_id)
                if updated is None:
                    raise AppHTTPException(404, "event_not_found", "Event not found")
                if payload.event_date is not None and payload.override_text is None:
                    updated.override_text = None
                if payload.override_text is not None:
                    updated.override_text = payload.override_text
                db.commit()
                db.refresh(updated)
                return _to_event_response(updated)
            raise AppHTTPException(400, "invalid_update", "Only spouse events can update event_date")
        if payload.event_date is not None:
            raise AppHTTPException(400, "invalid_update", "System event date cannot be updated")
        event.override_text = payload.override_text
    else:
        if payload.text is not None:
            event.text = payload.text
        if payload.event_date is not None:
            event.event_date = payload.event_date
        if payload.override_text is not None:
            event.override_text = payload.override_text

    db.commit()
    db.refresh(event)
    return _to_event_response(event)


@router.delete("/events/{event_id}", response_model=MessageResponse)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    event = EventRepository.get_by_id(db, event_id)
    if event is None:
        raise AppHTTPException(404, "event_not_found", "Event not found")

    require_tree_owner(db, current_user, event.tree_id)

    if not event.is_deletable:
        raise AppHTTPException(400, "cannot_delete_event", "Event is not deletable")

    EventRepository.delete(db, event)
    db.commit()
    return MessageResponse(message="Event deleted")
