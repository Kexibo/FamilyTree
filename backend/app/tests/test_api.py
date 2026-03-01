from __future__ import annotations

from httpx import AsyncClient


async def test_register_and_login_flow(client: AsyncClient):
    payload = {"email": "auth@example.com", "password": "Password123"}

    register_response = await client.post("/api/auth/register", json=payload)
    assert register_response.status_code == 200
    register_data = register_response.json()
    assert register_data["tokens"]["access_token"]
    assert register_data["user"]["email"] == payload["email"]

    login_response = await client.post("/api/auth/login", json=payload)
    assert login_response.status_code == 200
    login_data = login_response.json()
    assert login_data["tokens"]["refresh_token"]


async def test_system_event_birth_of_child(client: AsyncClient, auth_headers: dict[str, str]):
    tree_resp = await client.post("/api/trees", headers=auth_headers, json={"title": "My tree"})
    assert tree_resp.status_code == 200
    tree_id = tree_resp.json()["id"]

    parent_resp = await client.post(
        f"/api/trees/{tree_id}/persons",
        headers=auth_headers,
        json={
            "first_name": "Ivan",
            "last_name": "Petrov",
            "gender": "male",
            "birth_date": "1975-01-01",
            "position_x": 0,
            "position_y": 0,
        },
    )
    child_resp = await client.post(
        f"/api/trees/{tree_id}/persons",
        headers=auth_headers,
        json={
            "first_name": "Alex",
            "last_name": "Petrov",
            "gender": "male",
            "birth_date": "2004-06-19",
            "position_x": 50,
            "position_y": 50,
        },
    )
    assert parent_resp.status_code == 200
    assert child_resp.status_code == 200

    parent_id = parent_resp.json()["id"]
    child_id = child_resp.json()["id"]

    rel_resp = await client.post(
        f"/api/trees/{tree_id}/relationships",
        headers=auth_headers,
        json={
            "type": "parent_child",
            "from_person_id": parent_id,
            "to_person_id": child_id,
        },
    )
    assert rel_resp.status_code == 200

    events_resp = await client.get(f"/api/persons/{parent_id}/events", headers=auth_headers)
    assert events_resp.status_code == 200
    events = events_resp.json()

    assert any(
        event["event_kind"] == "birth_of_child"
        and "Родился сын" in event["text"]
        and "В возрасте" in event["text"]
        for event in events
    )

    updated_parent = await client.get(f"/api/trees/{tree_id}/persons", headers=auth_headers)
    assert updated_parent.status_code == 200
    child = next(item for item in updated_parent.json() if item["id"] == child_id)
    assert child["middle_name"] in {"Ivan", "Ivanович", "Ivanевич"}


async def test_photo_upload_list_delete(client: AsyncClient, auth_headers: dict[str, str]):
    tree_resp = await client.post("/api/trees", headers=auth_headers, json={"title": "Photo tree"})
    tree_id = tree_resp.json()["id"]

    person_resp = await client.post(
        f"/api/trees/{tree_id}/persons",
        headers=auth_headers,
        json={
            "first_name": "Anna",
            "last_name": "Petrova",
            "gender": "female",
            "position_x": 0,
            "position_y": 0,
        },
    )
    person_id = person_resp.json()["id"]

    upload_resp = await client.post(
        f"/api/persons/{person_id}/photos",
        headers=auth_headers,
        files={"file": ("family.jpg", b"fake-image-bytes", "image/jpeg")},
    )
    assert upload_resp.status_code == 200
    photo_id = upload_resp.json()["id"]

    list_resp = await client.get(f"/api/persons/{person_id}/photos", headers=auth_headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    delete_resp = await client.delete(f"/api/photos/{photo_id}", headers=auth_headers)
    assert delete_resp.status_code == 200

    list_after_delete = await client.get(f"/api/persons/{person_id}/photos", headers=auth_headers)
    assert list_after_delete.status_code == 200
    assert len(list_after_delete.json()) == 0


async def test_auto_layout_changes_positions(client: AsyncClient, auth_headers: dict[str, str]):
    tree_resp = await client.post("/api/trees", headers=auth_headers, json={"title": "Layout tree"})
    tree_id = tree_resp.json()["id"]

    root_resp = await client.post(
        f"/api/trees/{tree_id}/persons",
        headers=auth_headers,
        json={
            "first_name": "Root",
            "last_name": "Person",
            "position_x": 1000,
            "position_y": 1000,
            "gender": "unknown",
        },
    )
    child_resp = await client.post(
        f"/api/trees/{tree_id}/persons",
        headers=auth_headers,
        json={
            "first_name": "Child",
            "last_name": "Person",
            "position_x": 1000,
            "position_y": 1000,
            "gender": "unknown",
        },
    )

    root_id = root_resp.json()["id"]
    child_id = child_resp.json()["id"]

    rel_resp = await client.post(
        f"/api/trees/{tree_id}/relationships",
        headers=auth_headers,
        json={"type": "parent_child", "from_person_id": root_id, "to_person_id": child_id},
    )
    assert rel_resp.status_code == 200

    auto_layout_resp = await client.post(f"/api/trees/{tree_id}/layout/auto", headers=auth_headers)
    assert auto_layout_resp.status_code == 200
    positions = auto_layout_resp.json()["updated_positions"]

    assert len(positions) >= 2
    child_position = next(item for item in positions if item["person_id"] == child_id)
    assert child_position["y"] > 0
