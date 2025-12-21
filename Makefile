.PHONY: help setup up down logs clean

help:
	@echo "SnapPrint Pro - Development Commands"
	@echo ""
	@echo "setup         - Initial setup (run once)"
	@echo "up            - Start all services"
	@echo "down          - Stop all services"
	@echo "logs          - View logs"
	@echo "clean         - Clean up everything"
	@echo "db-migrate    - Run database migrations"
	@echo "db-seed       - Seed database"
	@echo "db-studio     - Open Prisma Studio"

setup:
	@bash infra/scripts/setup.sh

up:
	@docker-compose up -d
	@echo "✅ Services started"
	@echo "API: http://localhost:3000"
	@echo "MinIO Console: http://localhost:9001"

down:
	@docker-compose down
	@echo "✅ Services stopped"

logs:
	@docker-compose logs -f

clean:
	@docker-compose down -v
	@rm -rf node_modules
	@rm -rf server/node_modules
	@rm -rf worker/node_modules
	@rm -rf packages/shared/node_modules
	@rm -rf apps/mobile/node_modules
	@echo "✅ Cleaned up"

db-migrate:
	@cd server && npx prisma migrate dev

db-seed:
	@cd server && npm run seed

db-studio:
	@cd server && npx prisma studio
