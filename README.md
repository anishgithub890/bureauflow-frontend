# BureauFlow Frontend

The web app of BureauFlow: procurement control for small companies. It is built with Next.js and talks to the Go API in the separate `bureauflow-backend` repository.

**Status:** slice 1 of 5. You can log in and out, create or choose an organization, and see a menu that matches your permissions. The pages behind the menu come next: members and projects, budgets, requisitions, then approvals.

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

## Work on it

| Command                                      | Purpose                                                                                                                                                                                                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`, `pnpm coverage`                 | Unit, integration and component tests (needs the session store: `docker compose up -d --wait`)                                                                                                                                                       |
| `pnpm e2e`                                   | Browser tests with real login, in your installed Chrome. Needs the backend and `pnpm theme:preview`. Each run adds test organizations to your local database. Run it at most once a minute, because the API limits new organizations and invitations |
| `pnpm lint`, `pnpm typecheck`, `pnpm format` | Code checks                                                                                                                                                                                                                                          |
| `pnpm build`                                 | Production build                                                                                                                                                                                                                                     |
| `pnpm sync-contract && pnpm generate`        | Take the backend's latest committed API contract and regenerate the types                                                                                                                                                                            |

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

## Good to know

- Page addresses contain the organization, for example `/o/acme/projects`, so two tabs can show two organizations safely.
- The API cannot yet tell a member their own permissions. Until it can, the menu asks for one row of each list and hides a section if the API answers 403.
- Access tokens and refresh tokens are not encrypted inside Redis. In production, use a private Redis with a password and TLS (`rediss://`).
- In production, set the values from `.env.example` with `https` addresses, and limit login attempts per address at the reverse proxy.
- CI does not run the browser tests, because they need the backend.
