# todo-app

A minimal, self-contained to-do application: an Express + SQLite + JWT API and a Vite React client.
It is independent from the legacy `backend/` and `frontend/` projects in this repository and needs no
external services.

```
todo-app/
  server/   Node + Express + TypeScript API, SQLite storage (better-sqlite3)
  client/   React + TypeScript single page app (Vite)
```

## Requirements

- Node.js 18+ (developed on Node 20) and npm

## Backend (`todo-app/server`)

```bash
cd todo-app/server
npm install
cp .env.sample .env      # optional; defaults work out of the box
npm run dev              # http://localhost:3001
```

For a compiled run: `npm run build && npm start`.

### Environment variables

| Variable         | Default                 | Purpose                                        |
| ---------------- | ----------------------- | ---------------------------------------------- |
| `PORT`           | `3001`                  | API port                                       |
| `JWT_SECRET`     | `dev-secret-change-me`  | Secret used to sign JWTs                       |
| `JWT_EXPIRES_IN` | `7d`                    | Token lifetime                                 |
| `DATABASE_FILE`  | `data.db`               | SQLite file (relative to `todo-app/server`)    |
| `CORS_ORIGIN`    | `http://localhost:5173` | Browser origin allowed to call the API         |

The SQLite file is created automatically on first start and is git-ignored.

### Database schema

- `users(id, email UNIQUE, password_hash)`
- `todos(id, user_id → users.id, title, completed, created_at)`

### Endpoints

| Method   | Path             | Auth   | Description                            |
| -------- | ---------------- | ------ | -------------------------------------- |
| `GET`    | `/health`        | no     | `{ "status": "ok" }`                   |
| `POST`   | `/auth/register` | no     | Create a user, returns `{ token, user }` |
| `POST`   | `/auth/login`    | no     | Sign in, returns `{ token, user }`     |
| `GET`    | `/todos`         | Bearer | List the caller's todos                |
| `POST`   | `/todos`         | Bearer | Create a todo from `{ title }`         |
| `PATCH`  | `/todos/:id`     | Bearer | Update `{ title?, completed? }`        |
| `DELETE` | `/todos/:id`     | Bearer | Delete a todo (`204`)                  |

Passwords are hashed with `bcrypt`; protected routes require an `Authorization: Bearer <token>` header,
or an `X-Auth-Token: <token>` header when `Authorization` is unavailable (see `VITE_AUTH_HEADER` below).

### Tests

```bash
cd todo-app/server
npm test
```

Jest + supertest cover health, register, duplicate register, login (success and failure), auth
enforcement, and the create/list/toggle/delete todo flow against a temporary SQLite file.

## Frontend (`todo-app/client`)

```bash
cd todo-app/client
npm install
cp .env.sample .env      # optional; defaults to http://localhost:3001
npm run dev              # http://localhost:5173
```

| Variable       | Default                 | Purpose               |
| -------------- | ----------------------- | --------------------- |
| `VITE_API_URL` | `http://localhost:3001` | Base URL of the API. Set it to an empty string to call the API same-origin through the Vite proxy. |
| `VITE_AUTH_HEADER` | `authorization` | Header carrying the JWT. Set to `x-auth-token` when the app is served behind a proxy that uses HTTP Basic auth — browsers do not attach the proxy credentials to requests that already set `Authorization`. |

The page shows a combined login/register form; after authenticating, the JWT is stored in
`localStorage` and sent as a Bearer token for adding, toggling, and deleting todos.

## Quick manual check

With both servers running:

```bash
curl http://localhost:3001/health
TOKEN=$(curl -s -X POST http://localhost:3001/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"me@example.com","password":"secret123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
curl -s -X POST http://localhost:3001/todos -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'
curl -s http://localhost:3001/todos -H "Authorization: Bearer $TOKEN"
```
