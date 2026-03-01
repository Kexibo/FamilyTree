from __future__ import annotations

from fastapi import APIRouter

from app.api.routers import auth, billing, board, dev, events, persons, photos, relationships, research, trees

api_router = APIRouter(prefix="/api")

api_router.include_router(auth.router)
api_router.include_router(trees.router)
api_router.include_router(persons.router)
api_router.include_router(relationships.router)
api_router.include_router(events.router)
api_router.include_router(photos.router)
api_router.include_router(board.router)
api_router.include_router(billing.router)
api_router.include_router(dev.router)
api_router.include_router(research.router)


@api_router.get("/health", tags=["health"])
def healthcheck():
    return {"status": "ok"}
