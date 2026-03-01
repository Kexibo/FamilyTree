# FamilyTree Board

Production-ready monorepo for a genealogy app (MyHeritage-style) with a Miro-like board UI.

## Stack

- Frontend: TypeScript, React 18, Vite, TailwindCSS, Framer Motion, TanStack Query, axios
- Backend: Python 3.12, FastAPI, SQLAlchemy 2, PostgreSQL, Alembic, JWT (access+refresh)
- Storage: MinIO (S3-compatible) for photos
- Infra: Docker Compose, Nginx reverse proxy
- Tests: pytest/httpx/testcontainers, Vitest/RTL, Playwright

## Key Features

- Infinite board with pan/zoom, drag-and-drop person cards, animated relationship lines
- Persisted card coordinates in DB + optimistic UI + debounced save
- Auto layout endpoint for tree positioning (`/api/trees/{id}/layout/auto`)
- Relationship types: `parent_child`, `spouse`
- Side panel with tabs: Profile, Events, Photos
- System events generated on backend with override text support
- JWT auth with refresh token rotation
- Subscription-ready architecture with person-limit gate
- S3 photo upload/list/delete
- OpenAPI docs at `/docs`

## Repository Structure

```text
backend/             # FastAPI app, Alembic, tests
frontend/            # React app + unit/integration/e2e tests
infra/nginx/         # Nginx config
docs/                # Architecture docs
.github/workflows/   # CI
```

## Quick Start

1. Build and run everything:

```bash
docker compose up --build
```

2. Open:

- App: http://localhost
- API docs: http://localhost/docs
- OpenAPI JSON: http://localhost/openapi.json
- MinIO console: http://localhost:9001

3. Demo account (when `SEED_DEMO=true`):

- Email: `demo@example.com`
- Password: `demo12345`

## Environment Variables

See `.env.example`.

Most important:

- `DATABASE_URL`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `S3_ENDPOINT_URL`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_PUBLIC_BASE_URL`
- `SUBSCRIPTION_FREE_PERSON_LIMIT`
- `SEED_DEMO`

## API Surface

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`

### Trees

- `GET /api/trees`
- `POST /api/trees`
- `GET /api/trees/{tree_id}`
- `DELETE /api/trees/{tree_id}`

### Persons

- `GET /api/trees/{tree_id}/persons`
- `POST /api/trees/{tree_id}/persons`
- `PATCH /api/persons/{person_id}`
- `DELETE /api/persons/{person_id}`

### Relationships

- `GET /api/trees/{tree_id}/relationships`
- `POST /api/trees/{tree_id}/relationships`
- `DELETE /api/relationships/{relationship_id}`

### Events

- `GET /api/persons/{person_id}/events`
- `POST /api/persons/{person_id}/events`
- `PATCH /api/events/{event_id}`
- `DELETE /api/events/{event_id}`

### Photos

- `POST /api/persons/{person_id}/photos`
- `GET /api/persons/{person_id}/photos`
- `DELETE /api/photos/{photo_id}`

### Board

- `PATCH /api/persons/{person_id}/position`
- `POST /api/trees/{tree_id}/layout/auto`

## System Event Generation

`EventGeneratorService` recalculates system events for tree updates and upserts by `system_key`:

- Birth of child (`birth_of_child`) for parent on `parent_child` relationship
- Marriage (`marriage`) for spouse relations
- Death (`death`) when `death_date` is set

Rules:

- System events are non-deletable (`is_deletable=false`)
- `override_text` is preserved across regeneration
- Stale system events are removed when source data changes

Triggers are wired into endpoints that modify:

- persons (create/update/delete)
- relationships (create/delete)

## Testing

### Backend

```bash
cd backend
pip install -r requirements-dev.txt
pytest -q --cov=app --cov-report=term-missing
```

Included tests:

- register/login token flow
- system event generation after parent-child relation
- photo upload/list/delete
- auto-layout position update

### Frontend

```bash
cd frontend
npm install
npm run test:ci
npm run test:e2e
```

Included tests:

- unit: age rendering (alive/deceased), deceased card dimming
- integration: side panel opens on card click
- e2e:
  - login -> create tree -> add persons -> connect relation -> see line + event
  - drag card -> position update API call

## Developer Commands

```bash
make up
make logs
make down
make test
make lint
make fmt
```

## cURL Examples

### 1) Register

```bash
curl -X POST http://localhost/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"Password123"}'
```

### 2) Login

```bash
curl -X POST http://localhost/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"Password123"}'
```

### 3) Create Tree

```bash
curl -X POST http://localhost/api/trees \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H 'Content-Type: application/json' \
  -d '{"title":"My Family"}'
```

### 4) Create Person

```bash
curl -X POST http://localhost/api/trees/1/persons \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H 'Content-Type: application/json' \
  -d '{"first_name":"Ivan","last_name":"Petrov","gender":"male"}'
```

### 5) Create Parent-Child Relationship

```bash
curl -X POST http://localhost/api/trees/1/relationships \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H 'Content-Type: application/json' \
  -d '{"type":"parent_child","from_person_id":1,"to_person_id":2}'
```

### 6) Upload Photo

```bash
curl -X POST http://localhost/api/persons/2/photos \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -F "file=@/path/to/photo.jpg"
```

### 7) Auto Layout

```bash
curl -X POST http://localhost/api/trees/1/layout/auto \
  -H "Authorization: Bearer <ACCESS_TOKEN>"
```

## Notes

- Tree ownership is enforced for all tree-scoped resources.
- Deleting tree cascades to persons, relationships, events, photos.
- Dev seed endpoint: `POST /api/dev/seed` (development only).
