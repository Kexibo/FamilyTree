from __future__ import annotations

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.errors import AppHTTPException
from app.core.security import TokenError, decode_access_token
from app.db.session import get_db
from app.models import Person, Relationship, Tree, User
from app.repositories.person_repository import PersonRepository
from app.repositories.relationship_repository import RelationshipRepository
from app.repositories.tree_repository import TreeRepository
from app.repositories.user_repository import UserRepository

http_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(http_bearer),
) -> User:
    if credentials is None:
        raise AppHTTPException(401, "unauthorized", "Missing authorization token")

    try:
        payload = decode_access_token(credentials.credentials)
    except TokenError as exc:
        raise AppHTTPException(401, "unauthorized", str(exc)) from exc

    user_id = payload.get("uid")
    if user_id is None:
        raise AppHTTPException(401, "unauthorized", "Token payload is invalid")

    user = UserRepository.get_by_id(db, int(user_id))
    if user is None:
        raise AppHTTPException(401, "unauthorized", "User not found")

    return user


def require_tree_owner(db: Session, current_user: User, tree_id: int) -> Tree:
    tree = TreeRepository.get_by_id_for_owner(db, tree_id=tree_id, owner_id=current_user.id)
    if tree is None:
        raise AppHTTPException(404, "tree_not_found", "Tree not found")
    return tree


def require_person_owner(db: Session, current_user: User, person_id: int) -> Person:
    person = PersonRepository.get_by_id(db, person_id)
    if person is None:
        raise AppHTTPException(404, "person_not_found", "Person not found")

    require_tree_owner(db, current_user, person.tree_id)
    return person


def require_relationship_owner(db: Session, current_user: User, relationship_id: int) -> Relationship:
    relationship = RelationshipRepository.get_by_id(db, relationship_id)
    if relationship is None:
        raise AppHTTPException(404, "relationship_not_found", "Relationship not found")

    require_tree_owner(db, current_user, relationship.tree_id)
    return relationship
