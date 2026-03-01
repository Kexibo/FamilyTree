# Architecture

## Overview

The system uses a layered backend and feature-based frontend.

- **Backend**: FastAPI + SQLAlchemy repositories/services + PostgreSQL + MinIO
- **Frontend**: React + TanStack Query + board feature modules
- **Infra**: Docker Compose + Nginx reverse proxy

## Backend Layers

- `app/api/routers`: HTTP layer and request/response mapping
- `app/services`: domain logic (`EventGeneratorService`, `LayoutService`, auth, seed)
- `app/repositories`: DB access primitives
- `app/models`: SQLAlchemy entities
- `app/schemas`: Pydantic request/response models

### Critical Services

- **EventGeneratorService**
  - Recomputes system events for a tree
  - Upserts by `system_key`
  - Preserves `override_text`
  - Removes stale auto events

- **LayoutService**
  - Reads `parent_child` edges
  - Builds level graph
  - Places nodes on grid
  - Persists positions

- **SubscriptionService**
  - Enforces free-plan person limit
  - Allows over-limit creation only for active subscriptions

## Data Model

### Core Entities

- `User(id, email, password_hash, role, created_at)`
- `Subscription(user_id, plan, status, expires_at)`
- `Tree(id, owner_id, title, created_at)`
- `Person(id, tree_id, first_name, last_name, middle_name, gender, birth_date, death_date, notes, contacts, position_x, position_y, ...)`
- `Relationship(id, tree_id, type, from_person_id, to_person_id, meta, created_at)`
- `Event(id, tree_id, person_id, type, event_kind, event_date, text, system_key, is_deletable, override_text, created_at)`
- `Photo(id, tree_id, person_id, url, s3_key, created_at)`
- `RefreshToken(id, user_id, token_hash, expires_at, revoked_at, created_at)`

### Constraints and Indexing

- Unique user email
- Unique relationship by `(tree_id, type, from_person_id, to_person_id)`
- Unique event system key by `(tree_id, system_key)`
- FK cascades from tree/person down to dependent entities
- Indexes on tree/person relationship traversal columns and event lookup columns

## Frontend Architecture

### Structure

- `src/app`: providers and routing
- `src/pages`: `TreePage`, `LoginPage`, `RegisterPage`, `BillingPage`
- `src/features/board`: board canvas, toolbar, pan/zoom, line rendering
- `src/features/person-card`: card UI and contextual add buttons
- `src/features/side-panel`: profile/events/photos tabs
- `src/shared`: ui-kit, hooks, API client, utilities
- `src/entities`: domain types

### State Strategy

- **Server state**: TanStack Query
- **UI state**: local React state (selection, hover, panel/tab state, connection mode)
- **Optimistic position update**: local cache write first
- **Debounced persistence**: position PATCH batched by debounce hook

## Sequence Examples

### Person Move

1. Drag person card on board
2. UI updates query cache immediately
3. Debounced call to `PATCH /api/persons/{id}/position`
4. Status badge switches `Сохраняется` -> `Сохранено`

### Relationship Creation

1. Create relation via toolbar mode or contextual action
2. Backend saves relation
3. `EventGeneratorService` regenerates system events
4. Frontend refetches relations/events

## Security

- Access token in `Authorization: Bearer`
- Refresh token rotation with server-side storage/revocation
- Tree ownership checks on all tree-scoped endpoints

## Deployment Topology

- `nginx`: serves SPA and proxies `/api` to backend
- `backend`: FastAPI with Alembic migration on startup
- `postgres`: primary relational DB
- `minio`: S3-compatible object store
- `frontend`: build container that produces static assets for nginx volume
