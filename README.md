# BureauFlow Frontend

The web app of BureauFlow: procurement control for small companies. It is built with Next.js and talks to the Go API in the separate `bureauflow-backend` repository.

It covers the whole purchase: budget, requisition, approval, quotations, purchase order, delivery, supplier invoice and payment. It also has suppliers, projects, members, file attachments, comments, notifications, reports and an audit log. Each page shows only what your role allows and says what to do next.

## Start

You need Docker, Node.js 22 or newer, and pnpm (`corepack enable`). Clone both repositories into the same folder.

1. In `bureauflow-backend`, start the API and Keycloak:

   ```bash
   make dev
   ```

2. Here, install the packages and create `.env` (it reads two values from the backend's `.env`; set `BACKEND_DIR` if that is elsewhere):

   ```bash
   pnpm install && pnpm setup:env
   ```

3. Start the app, then open http://localhost:3000:

   ```bash
   pnpm dev
   ```

Log in as `amira`, `bilal` or `chen`. Their password is `DEV_USER_PASSWORD` in the backend's `.env`. If you register a new user, the confirmation email arrives at http://localhost:8025.

Use Chrome or Firefox: Safari may refuse Secure cookies on `http://localhost`. Port 3000 is fixed, because Keycloak returns only to that address.

## Run everything as Docker images

To use BureauFlow instead of changing its code, run one command here. It builds the images and starts the app, API, login, file storage, virus scanner, local mailbox and monitoring:

```bash
make up
```

Port 3000 must be free, so stop `pnpm dev` first. The first start takes several minutes.

| Command       | Purpose                                                |
| ------------- | ------------------------------------------------------ |
| `make up`     | Build and start everything, and show the addresses     |
| `make status` | Show what is running                                   |
| `make logs`   | Follow the messages of the app, the API and the worker |
| `make down`   | Stop everything; data and accounts are kept            |
| `make image`  | Build only the web image                               |

| Address                | Content                                                                     |
| ---------------------- | --------------------------------------------------------------------------- |
| http://localhost:3000  | The app                                                                     |
| http://localhost:8025  | Emails and alerts                                                           |
| http://localhost:3001  | Grafana dashboard: user `admin`, `GRAFANA_PASSWORD` in the backend's `.env` |
| http://localhost:9090  | Prometheus: the numbers behind the dashboard, from the API and the worker   |
| http://localhost:16686 | Traces: how long each step of a request took                                |

Start the backend with `make up`, not with its own `make dev` or `make monitoring`: those keep accounts inside the Keycloak container, so people who registered would lose their login when it is replaced.

## Work on it

| Command                                      | Purpose                                                                                                                                                                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm test`, `pnpm coverage`                 | Unit, integration and component tests (needs the session store: `docker compose up -d --wait`)                                                                                                                                             |
| `pnpm e2e`                                   | Browser tests with real login, in your installed Chrome. Needs the backend and `pnpm theme:preview`. Each run adds test organizations to your local database. The API limits requests per person and minute, so wait a minute between runs |
| `pnpm lint`, `pnpm typecheck`, `pnpm format` | Code checks                                                                                                                                                                                                                                |
| `pnpm build`                                 | Production build                                                                                                                                                                                                                           |
| `pnpm sync-contract && pnpm generate`        | Take the backend's latest committed API contract and regenerate the types                                                                                                                                                                  |

| Path             | Content                                                        |
| ---------------- | -------------------------------------------------------------- |
| `api`            | Copy of the API contract, and the backend version it came from |
| `src/app`        | Pages and routes                                               |
| `src/features`   | Forms, menus and rules, one folder per feature                 |
| `src/components` | Shared building blocks; see the [UI guide](docs/UI_GUIDE.md)   |
| `src/server`     | Login, sessions, API access. Never sent to the browser         |
| `src/generated`  | Generated from the contract; never edit                        |
| `tests`          | All tests                                                      |

## How login works

1. Next.js sends the browser to Keycloak (authorization code with PKCE, state and nonce).
2. Keycloak sends it back, and Next.js exchanges the code for tokens and keeps them in Redis.
3. The browser gets only a random session ID in a `__Host-` cookie (Secure, HttpOnly, SameSite=Lax). Redis stores a hash of that ID.
4. The browser calls `/api/bff/...`. Next.js checks the origin, adds the token, and forwards only operations listed in the contract. The Go API checks every permission itself.

A session ends after 30 minutes without API use, or after 10 hours. Logging out also ends the Keycloak session.

## Attachments

The browser sends a file straight to the file storage with a short-lived link from the API, and downloads it the same way. A scanner checks each file first; until then nobody can download it. `FILES_ORIGIN` is the address of the storage as browsers see it. The Content-Security-Policy blocks every other address, and the storage must allow requests from `APP_URL` (CORS).

## Production image

```bash
docker build --tag bureauflow-web .
```

To publish a version, push a tag such as `v0.1.0`. GitHub builds the image, scans it for known security problems and puts it in the registry as `ghcr.io/<owner>/bureauflow-frontend/web`. The summary of the "release" run shows the finished `WEB_IMAGE=...` line for the backend's `.env.production`.

The image listens on port 3000 as a user without special rights and holds no settings or secrets. It reads these when it starts, and stops with a clear message if one is missing or unsafe:

| Variable                                              | Value                                                                             |
| ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| `APP_URL`                                             | Public address of this app, for example `https://app.example.com`                 |
| `API_URL`                                             | The API as this server reaches it; `http://api:8080/api/v1` is fine inside Docker |
| `FILES_ORIGIN`                                        | Public address of the file storage, without a path: `https://files.example.com`   |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | Keycloak: public address of the realm, client name and secret                     |
| `SESSION_REDIS_URL`                                   | Session store: `redis://` in a private network, otherwise `rediss://`             |

Put a reverse proxy with HTTPS in front of it, and limit login attempts per address there. The backend's `compose.production.yaml` runs the image together with everything else.

## Good to know

- Page addresses contain the organization, for example `/o/acme/projects`, so two tabs can show two organizations safely.
- The API allows 300 requests per person and minute. One page needs about six.
- Access tokens and refresh tokens are not encrypted inside Redis. In production, use a private Redis with a password and TLS (`rediss://`).
- CI does not run the browser tests, because they need the backend.
