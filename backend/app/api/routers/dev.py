from __future__ import annotations

from fastapi import APIRouter

from app.core.config import get_settings
from app.core.errors import AppHTTPException
from app.schemas.common import MessageResponse
from app.services.seed_service import seed_demo_data

router = APIRouter(prefix="/dev", tags=["dev"])


@router.post("/seed", response_model=MessageResponse)
def seed_demo() -> MessageResponse:
    settings = get_settings()
    if settings.app_env != "development":
        raise AppHTTPException(404, "not_found", "Endpoint is available only in development")
    seed_demo_data()
    return MessageResponse(message="Seed completed")
