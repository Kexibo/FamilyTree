from __future__ import annotations

import os
import time
from uuid import uuid4

import boto3
import pytest
from httpx import ASGITransport, AsyncClient
from testcontainers.core.container import DockerContainer
from testcontainers.postgres import PostgresContainer

from app.core.config import clear_settings_cache
from app.db import session as db_session
from app.db.base import Base
from app.main import create_app
from app.services.storage_service import reset_s3_client


@pytest.fixture(scope="session")
def postgres_url() -> str:
    with PostgresContainer("postgres:16-alpine", username="app", password="app", dbname="familytree") as postgres:
        url = postgres.get_connection_url().replace("postgresql+psycopg2://", "postgresql+psycopg://")
        if url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        yield url


@pytest.fixture(scope="session")
def minio_endpoint() -> str:
    container = (
        DockerContainer("minio/minio:RELEASE.2025-01-20T14-49-07Z")
        .with_env("MINIO_ROOT_USER", "minioadmin")
        .with_env("MINIO_ROOT_PASSWORD", "minioadmin")
        .with_exposed_ports(9000)
        .with_command("server /data")
    )

    container.start()
    try:
        host = container.get_container_host_ip()
        port = container.get_exposed_port(9000)
        endpoint = f"http://{host}:{port}"

        s3 = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id="minioadmin",
            aws_secret_access_key="minioadmin",
            region_name="us-east-1",
        )
        for _ in range(20):
            try:
                s3.create_bucket(Bucket="family-photos")
                break
            except Exception as exc:  # noqa: BLE001
                if "BucketAlreadyOwnedByYou" in str(exc):
                    break
                time.sleep(0.5)

        yield endpoint
    finally:
        container.stop()


@pytest.fixture(scope="session")
def app(postgres_url: str, minio_endpoint: str):
    os.environ["DATABASE_URL"] = postgres_url
    os.environ["S3_ENDPOINT_URL"] = minio_endpoint
    os.environ["S3_PUBLIC_BASE_URL"] = "http://localhost/minio/family-photos"
    os.environ["S3_ACCESS_KEY"] = "minioadmin"
    os.environ["S3_SECRET_KEY"] = "minioadmin"
    os.environ["S3_BUCKET"] = "family-photos"
    os.environ["SEED_DEMO"] = "false"
    os.environ["JWT_ACCESS_SECRET"] = "test-access"
    os.environ["JWT_REFRESH_SECRET"] = "test-refresh"

    clear_settings_cache()
    reset_s3_client()
    db_session.reconfigure_database(postgres_url)

    Base.metadata.drop_all(bind=db_session.engine)
    Base.metadata.create_all(bind=db_session.engine)

    return create_app()


@pytest.fixture
async def client(app):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


@pytest.fixture
async def auth_headers(client: AsyncClient) -> dict[str, str]:
    register_payload = {"email": f"user-{uuid4().hex[:8]}@example.com", "password": "Password123"}
    await client.post("/api/auth/register", json=register_payload)

    login_resp = await client.post("/api/auth/login", json=register_payload)
    access_token = login_resp.json()["tokens"]["access_token"]

    return {"Authorization": f"Bearer {access_token}"}
