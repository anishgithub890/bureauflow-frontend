# Runs all of BureauFlow on this computer as Docker images. To work on the code, use "pnpm dev" instead.
.DEFAULT_GOAL := help
BACKEND_DIR ?= ../bureauflow-backend
WEB_PORT ?= 3000
export BACKEND_DIR WEB_PORT
APP := docker compose --file compose.yaml --file compose.app.yaml
BACKEND_FILES := $(abspath $(BACKEND_DIR))/compose.yaml:$(CURDIR)/compose.keycloak.yaml
BACKEND := COMPOSE_FILE=$(BACKEND_FILES) docker compose --profile monitoring
BACKEND_MAKE := COMPOSE_FILE=$(BACKEND_FILES) $(MAKE) --no-print-directory -C $(BACKEND_DIR)

.PHONY: help up down image status logs port-free

help: ## List commands
	@awk -F':.*## ' '/^[a-z-]+:.*## /{printf "  make %-8s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

up: port-free ## Build the images and start everything: app, API, login, files, email, dashboards
	@$(BACKEND_MAKE) monitoring
	@sh scripts/setup-env.sh
	$(APP) up --build --detach --wait
	@$(MAKE) --no-print-directory addresses

down: ## Stop everything (data and accounts are kept)
	$(APP) down
	@$(BACKEND_MAKE) down

image: ## Build only the web image
	docker build --tag bureauflow-web:local .

status: ## Show what is running
	@$(APP) ps --all --format 'table {{.Service}}\t{{.Status}}'
	@$(BACKEND) ps --all --format 'table {{.Service}}\t{{.Status}}'

logs: ## Follow the messages of the app, the API and the worker (stop with Ctrl+C)
	@trap 'kill 0' INT TERM; $(APP) logs --follow --tail 20 web & $(BACKEND) logs --follow --tail 20 api worker & wait

.PHONY: addresses
addresses:
	@echo ""
	@echo "BureauFlow is running:"
	@echo "  App         http://localhost:$(WEB_PORT)     users: chen, bilal, amira (DEV_USER_PASSWORD)"
	@echo "  Emails      http://localhost:8025"
	@echo "  Grafana     http://localhost:3001     user: admin (GRAFANA_PASSWORD)"
	@echo "  Prometheus  http://localhost:9090"
	@echo "  Traces      http://localhost:16686"
	@echo "  Login admin http://localhost:8081/admin  user: admin (KEYCLOAK_ADMIN_PASSWORD)"
	@echo "The passwords are in $(BACKEND_DIR)/.env"

# "pnpm dev" uses the same port. Our own container may keep it, so "make up" can be repeated.
port-free:
	@if nc -z localhost $(WEB_PORT) 2>/dev/null && [ -z "$$($(APP) ps --quiet web 2>/dev/null)" ]; then \
	  echo "Port $(WEB_PORT) is in use, probably by \"pnpm dev\". Stop that with Ctrl+C in its terminal, then run make up again." >&2; exit 1; fi
