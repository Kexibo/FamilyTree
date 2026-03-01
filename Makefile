.PHONY: up down logs ps test backend-test frontend-test lint fmt

up:
	docker compose up --build -d

down:
	docker compose down --remove-orphans

logs:
	docker compose logs -f --tail=200

ps:
	docker compose ps

test: backend-test frontend-test

backend-test:
	docker compose run --rm backend pytest -q --cov=app --cov-report=term-missing

frontend-test:
	docker compose run --rm frontend sh -c "npm install && npm run test:ci && npm run test:e2e"

lint:
	docker compose run --rm backend sh -c "ruff check . && black --check . && mypy app"
	docker compose run --rm frontend sh -c "npm install && npm run lint && npm run format:check"

fmt:
	docker compose run --rm backend sh -c "ruff check --fix . && black ."
	docker compose run --rm frontend sh -c "npm install && npm run format"
