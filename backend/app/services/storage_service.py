from __future__ import annotations

from functools import lru_cache
import json
from uuid import uuid4

import boto3
from botocore.exceptions import ClientError

from app.core.config import get_settings


@lru_cache
def get_s3_client():
    settings = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        region_name=settings.s3_region,
        aws_access_key_id=settings.s3_access_key,
        aws_secret_access_key=settings.s3_secret_key,
    )


def reset_s3_client() -> None:
    get_s3_client.cache_clear()


def ensure_bucket_exists() -> None:
    settings = get_settings()
    client = get_s3_client()
    try:
        client.head_bucket(Bucket=settings.s3_bucket)
    except ClientError:
        client.create_bucket(Bucket=settings.s3_bucket)
    policy = {
        "Version": "2012-10-17",
        "Statement": [
            {
                "Sid": "PublicReadGetObject",
                "Effect": "Allow",
                "Principal": "*",
                "Action": ["s3:GetObject"],
                "Resource": [f"arn:aws:s3:::{settings.s3_bucket}/*"],
            }
        ],
    }
    client.put_bucket_policy(Bucket=settings.s3_bucket, Policy=json.dumps(policy))


def build_photo_key(tree_id: int, person_id: int, filename: str) -> str:
    safe_name = filename.replace(" ", "_") if filename else "photo"
    return f"trees/{tree_id}/persons/{person_id}/{uuid4()}-{safe_name}"


def upload_photo(file_bytes: bytes, key: str, content_type: str | None = None) -> str:
    settings = get_settings()
    client = get_s3_client()
    extra = {"ContentType": content_type} if content_type else {}
    client.put_object(Bucket=settings.s3_bucket, Key=key, Body=file_bytes, ACL="public-read", **extra)
    return f"{settings.s3_public_base_url}/{key}"


def delete_photo(key: str) -> None:
    settings = get_settings()
    client = get_s3_client()
    client.delete_object(Bucket=settings.s3_bucket, Key=key)


def set_photo_public(key: str) -> None:
    settings = get_settings()
    client = get_s3_client()
    try:
        client.put_object_acl(Bucket=settings.s3_bucket, Key=key, ACL="public-read")
    except ClientError:
        # Some S3-compatible providers may not support object ACLs.
        return
