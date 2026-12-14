.PHONY: help install dev build test e2e up down logs seed

help:
	@echo "install  - npm install, Prisma client, migrations"
	@echo "dev      - API + worker + admin locally (needs Postgres and Redis running)"
	@echo "build    - build everything"
	@echo "test     - unit tests"
	@echo "e2e      - whole order flow against the local database"
	@echo "up/down  - everything in Docker"
	@echo "seed     - catalog, frames and admin account"

install:
	npm install
	npm run prisma:generate
	npm run prisma:deploy

dev:
	npm run dev

build:
	npm run build

test:
	npm test

e2e:
	npm run test:e2e

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f api worker

seed:
	npm run seed
