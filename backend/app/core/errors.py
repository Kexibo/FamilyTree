from __future__ import annotations

from fastapi import HTTPException


class AppHTTPException(HTTPException):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        self.code = code
        self.message = message
        super().__init__(status_code=status_code, detail={"code": code, "message": message})
