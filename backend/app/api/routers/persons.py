from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_person_owner, require_tree_owner
from app.core.errors import AppHTTPException
from app.db.session import get_db
from app.models import User
from app.models.enums import DeathDisposition
from app.repositories.person_repository import PersonRepository
from app.schemas.common import MessageResponse
from app.schemas.person import PersonCreate, PersonResponse, PersonUpdate
from app.services.event_generator_service import EventGeneratorService
from app.services.person_naming_service import PersonNamingService
from app.services.subscription_service import SubscriptionService

router = APIRouter(tags=["persons"])


def _validate_death_fields(*, birth_date, death_date, death_disposition, burial_place) -> None:
    if birth_date and death_date and death_date < birth_date:
        raise AppHTTPException(400, "invalid_dates", "death_date must be after birth_date")

    if death_date is None and death_disposition and death_disposition != DeathDisposition.UNKNOWN:
        raise AppHTTPException(400, "invalid_death_state", "death_disposition requires death_date")

    if death_date is None and burial_place:
        raise AppHTTPException(400, "invalid_death_state", "burial_place requires death_date")

    if death_date and death_disposition == DeathDisposition.BURIAL and not burial_place:
        raise AppHTTPException(400, "burial_place_required", "burial_place is required when disposition is burial")


@router.get("/trees/{tree_id}/persons", response_model=list[PersonResponse])
def list_persons(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[PersonResponse]:
    require_tree_owner(db, current_user, tree_id)
    persons = PersonRepository.list_by_tree(db, tree_id)
    return [PersonResponse.model_validate(person) for person in persons]


@router.post("/trees/{tree_id}/persons", response_model=PersonResponse)
def create_person(
    tree_id: int,
    payload: PersonCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PersonResponse:
    require_tree_owner(db, current_user, tree_id)
    SubscriptionService.enforce_person_creation_limits(db, current_user.id, tree_id)

    _validate_death_fields(
        birth_date=payload.birth_date,
        death_date=payload.death_date,
        death_disposition=payload.death_disposition,
        burial_place=payload.burial_place,
    )

    person = PersonRepository.create(db, tree_id, payload.model_dump())
    PersonNamingService.autofill_middle_name_from_father(db, person)
    EventGeneratorService.regenerate_tree_system_events(db, tree_id)
    db.commit()
    db.refresh(person)

    return PersonResponse.model_validate(person)


@router.patch("/persons/{person_id}", response_model=PersonResponse)
def update_person(
    person_id: int,
    payload: PersonUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PersonResponse:
    person = require_person_owner(db, current_user, person_id)
    update_payload = payload.model_dump(exclude_unset=True)

    birth_date = update_payload.get("birth_date", person.birth_date)
    death_date = update_payload.get("death_date", person.death_date)
    death_disposition = update_payload.get("death_disposition", person.death_disposition)
    burial_place = update_payload.get("burial_place", person.burial_place)
    _validate_death_fields(
        birth_date=birth_date,
        death_date=death_date,
        death_disposition=death_disposition,
        burial_place=burial_place,
    )

    PersonRepository.update(person, update_payload)
    PersonNamingService.autofill_middle_name_from_father(db, person)
    db.flush()

    EventGeneratorService.regenerate_tree_system_events(db, person.tree_id)
    db.commit()
    db.refresh(person)

    return PersonResponse.model_validate(person)


@router.delete("/persons/{person_id}", response_model=MessageResponse)
def delete_person(
    person_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    person = require_person_owner(db, current_user, person_id)
    tree_id = person.tree_id
    PersonRepository.delete(db, person)
    db.flush()
    EventGeneratorService.regenerate_tree_system_events(db, tree_id)
    db.commit()
    return MessageResponse(message="Person deleted")
