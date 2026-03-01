from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models import User
from app.repositories.user_repository import UserRepository
from app.core.errors import AppHTTPException
from app.schemas.auth import (
    AuthResponse,
    AuthTokensResponse,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    UserResponse,
)
from app.schemas.common import MessageResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    user = AuthService.register(db, payload.email, payload.password)
    access_token, refresh_token = AuthService.login(db, payload.email, payload.password)
    return AuthResponse(
        user=UserResponse.model_validate(user),
        tokens=AuthTokensResponse(access_token=access_token, refresh_token=refresh_token),
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    access_token, refresh_token = AuthService.login(db, payload.email, payload.password)
    user = UserRepository.get_by_email(db, payload.email)
    if user is None:
        raise AppHTTPException(404, "user_not_found", "User not found")
    return AuthResponse(
        user=UserResponse.model_validate(user),
        tokens=AuthTokensResponse(access_token=access_token, refresh_token=refresh_token),
    )


@router.post("/refresh", response_model=AuthTokensResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)) -> AuthTokensResponse:
    access_token, refresh_token = AuthService.refresh(db, payload.refresh_token)
    return AuthTokensResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/logout", response_model=MessageResponse)
def logout(
    payload: LogoutRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    AuthService.logout(db, payload.refresh_token, current_user.id)
    return MessageResponse(message="Logged out")


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)
