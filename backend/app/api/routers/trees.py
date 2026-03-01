from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_tree_owner
from app.db.session import get_db
from app.models import User
from app.repositories.tree_repository import TreeRepository
from app.schemas.common import MessageResponse
from app.schemas.tree import TreeCreate, TreeDetailsResponse, TreeResponse

router = APIRouter(prefix="/trees", tags=["trees"])


@router.get("", response_model=list[TreeResponse])
def list_trees(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[TreeResponse]:
    trees = TreeRepository.list_by_owner(db, current_user.id)
    return [TreeResponse.model_validate(tree) for tree in trees]


@router.post("", response_model=TreeResponse)
def create_tree(
    payload: TreeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TreeResponse:
    tree = TreeRepository.create(db, owner_id=current_user.id, title=payload.title)
    db.commit()
    db.refresh(tree)
    return TreeResponse.model_validate(tree)


@router.get("/{tree_id}", response_model=TreeDetailsResponse)
def get_tree(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TreeDetailsResponse:
    tree = require_tree_owner(db, current_user, tree_id)
    persons_count, relationships_count = TreeRepository.get_counts(db, tree.id)
    data = TreeDetailsResponse.model_validate(tree).model_dump()
    data.update({"persons_count": persons_count, "relationships_count": relationships_count})
    return TreeDetailsResponse(**data)


@router.delete("/{tree_id}", response_model=MessageResponse)
def delete_tree(
    tree_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    tree = require_tree_owner(db, current_user, tree_id)
    TreeRepository.delete(db, tree)
    db.commit()
    return MessageResponse(message="Tree deleted")
