# Docker Configuration (Phase 10)

This directory contains production container definitions and reverse-proxy routing for EnterpriseOne:

- `backend.Dockerfile` — Multi-stage Maven (`maven:3.9.9-eclipse-temurin-21`) + non-root Java 21 JRE runtime with OpenPDF/POI font support (`fontconfig`) and `/api/v1/health` healthcheck.
- `frontend.Dockerfile` — Multi-stage Node 22 Vite build + Nginx 1.27 Alpine SPA server.
- `nginx.conf` — Serves React Router routes cleanly (`try_files`) and reverse-proxies `/api/`, `/swagger-ui`, and `/v3/api-docs` to the `backend:8080` service.
- `docker-compose.yml` — Orchestrates **MySQL 8.4**, **Redis 7**, **EnterpriseOne Spring Boot API**, and **Nginx Frontend** with health checks and persistent named volumes.

## Launch Commands

From the repository root (`/Users/nsk/Projects/enterprise-one`):

```bash
cp .env.example .env
# Edit .env to set secure DB_PASSWORD, MYSQL_ROOT_PASSWORD, JWT_SECRET, and BOOTSTRAP_ADMIN_PASSWORD
docker compose -f docker/docker-compose.yml --env-file .env up -d --build
```

Stop and retain persistent volumes (`mysql_data`, `redis_data`):

```bash
docker compose -f docker/docker-compose.yml down
```
