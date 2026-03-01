from __future__ import annotations

from datetime import datetime

from app.schemas.common import ORMModel


class PhotoResponse(ORMModel):
    id: int
    tree_id: int
    person_id: int
    url: str
    s3_key: str
    created_at: datetime
