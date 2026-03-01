#!/usr/bin/env sh
set -e

alembic upgrade head
python -m app.seed

exec uvicorn app.main:app --host ${BACKEND_HOST:-0.0.0.0} --port ${BACKEND_PORT:-8000}
