# Data Platform

A Vue 3 web application and Express API for a nonprofit organization to manage
clients, services, events, and event registrations. The backend stores data in
MongoDB and scopes client, service, and event access to the organization in the
user's authentication token.

## Prerequisites

- Node.js 24.x (verified with Node.js 24.14.0 and npm 11.17.0). The package
  manifests do not currently enforce a Node.js engine version.
- npm, included with Node.js.
- A MongoDB database that the backend can reach, either a local MongoDB
  instance or MongoDB Atlas.
- Git to clone the repository.

## Environment configuration

The course repository currently tracks `backend/.env` and `frontend/.env` for
the course/demo setup. Treat their values as exposed: do not reuse them for
another project or a production deployment, and do not copy credentials or
tokens into documentation, issues, or recordings. For a separate environment,
create private environment files from `backend/.env.example` and
`frontend/.env.example`, or configure the variables in the hosting provider's
secret settings. Rotate course credentials when they are no longer needed.

### Backend variables

| Variable | Purpose |
| --- | --- |
| `MONGO_URL` | MongoDB connection URI. Keep its credentials private. |
| `PORT` | HTTP port for the API; defaults to `3000` when unset. |
| `ORG_ID` | MongoDB ObjectId of the organization served by this backend. |
| `JWT_SECRET` | Secret used to sign and verify login tokens. Use a strong, unique value outside the course environment. |
| `CORS_ORIGIN` | Exact allowed frontend origin, including scheme and port when present; do not include a path or trailing slash. |
| `SEED_VIEWER_USERNAME` / `SEED_VIEWER_PASSWORD` | Credentials for the viewer account created by database initialization. |
| `SEED_EDITOR_USERNAME` / `SEED_EDITOR_PASSWORD` | Credentials for the editor account created by database initialization. |

### Frontend variable

| Variable | Purpose |
| --- | --- |
| `VITE_ROOT_API` | Base URL of the backend API, for example `http://localhost:3000`. Vite embeds this value when building the frontend; rebuild after changing it. It is not a place for secrets. |

## Install, initialize, and run locally

Run the backend and frontend in separate terminals from the repository root.

### 1. Install backend dependencies and seed MongoDB

```powershell
cd backend
npm ci
npm run db:init
```

`npm run db:init` uses `backend/.env` to connect to the configured database. It
creates the configured organization, demo accounts, and sample clients,
services, events, and registrations. The script is designed to be safe to run
again: existing seed records are preserved rather than duplicated or reset.
Make sure `MONGO_URL` points to the database you intend to use before running
it.

### 2. Start the backend

In the backend terminal:

```powershell
npm start
```

The API listens on the configured `PORT` (normally `http://localhost:3000`).
Startup requires `MONGO_URL`, `ORG_ID`, and `JWT_SECRET`, and waits for the
MongoDB connection before listening.

### 3. Install and start the frontend

In a second terminal:

```powershell
cd frontend
```
Follow instructions in frontend README for setup and running as a local instance.

## Hosting

### Live Services

| Service | Live URL |
| --- | --- |
| Frontend | https://group20-frontend.onrender.com |
| Backend API | https://group20-api.onrender.com |

Both services deploy from the `main` branch of [Prune0/CIS-3339-Group-20](https://github.com/Prune0/CIS-3339-Group-20) on Render's free tier. A free-tier service spins down after inactivity, so the first request after inactivity can take up to one minute.

### Frontend

| Setting | Render configuration |
| --- | --- |
| Service type | Static Site |
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

Set the frontend environment variable `VITE_ROOT_API` to the backend URL with no trailing slash:

| Name | Description |
| --- | --- |
| `VITE_ROOT_API` | Base URL for the backend API |

Vite bakes `VITE_*` variables into the frontend during the build, not at runtime. After changing `VITE_ROOT_API`, use a Render **Manual Deploy** to rebuild and publish the frontend.

### SPA Fallback

Configure a rewrite in the Render Static Site settings:

| Source | Destination | Action |
| --- | --- | --- |
| `/*` | `/index.html` | Rewrite |

This allows direct navigation to Vue Router paths instead of a 404 from the static host. Verify it by opening `/clientdetails/abc` directly on the frontend and pressing F5; the app should reload normally rather than showing a not-found response.

### Backend

| Setting | Render configuration |
| --- | --- |
| Service type | Web Service |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |

Render supplies `PORT` automatically, so it does not need to be set manually.

### Backend Environment Variables

| Name | Description |
| --- | --- |
| `MONGO_URL` | MongoDB connection URL for the Atlas database |
| `PORT` | HTTP port supplied automatically by Render |
| `ORG_ID` | MongoDB organization ObjectId used to scope application data |
| `JWT_SECRET` | Secret used to sign and verify JWT authentication tokens |
| `CORS_ORIGIN` | Frontend origin allowed to make cross-origin requests, with no trailing slash |

Do not commit real environment values, connection strings, or secrets.

**Code/configuration conflict:** the backend code currently calls `cors({ origin: '*' })` and does not read `CORS_ORIGIN`; it also contains no `.env.example`. The `CORS_ORIGIN` value listed above is therefore a requested deployment setting, but the current code must be changed to read it before it will take effect.

### Database

The deployed database is MongoDB Atlas with the database name `dataplatform`.

**Code/configuration conflict:** the repository currently has no `db:init` script in `backend/package.json`, no seed script in `backend`, and no `.env.example`. As a result, `npm run db:init` is not currently available and should not be reported as working until a seed script and matching package script are added.

The manual setup documented in `PROJECT-SETUP.md` describes these demo accounts:

| Username | Role |
| --- | --- |
| `john` | `viewer` |
| `marry` | `editor` |

Passwords are intentionally not reproduced here. After the database is initialized or seeded, configure `ORG_ID` to match the organization associated with these users.

### Verifying a Deployment

- [ ] The frontend page loads.
- [ ] Browser network requests go to `https://group20-api.onrender.com`, not `localhost`.
- [ ] A wrong password shows `Invalid username or password`.
- [ ] A real demo or production account logs in successfully.
- [ ] Refreshing a deep link such as `/clientdetails/abc` works.

### Acceptance Criteria

Before finalizing a deployment, verify all of the following:

- [x] From the `frontend` folder, `npm run build` exits with code `0` and has no unresolved imports. The production build was verified successfully with Vite.
- [ ] From the `frontend` folder, `npm run serve` starts the production preview locally. Open the URL printed by Vite and test the built app, not `npm run dev`.
- [ ] Set `VITE_ROOT_API=https://group20-api.onrender.com` in the Render Static Site environment and redeploy. The build reads this variable through `import.meta.env.VITE_ROOT_API`; there is no required hard-coded localhost API URL in the frontend source.
- [ ] The frontend preview and deployed frontend can reach `https://group20-api.onrender.com`. The backend must allow requests from `https://group20-frontend.onrender.com`.
- [ ] Directly open `/clientdetails/abc` and press F5. With the Render SPA rewrite `/*` -> `/index.html` (`Rewrite`) in place, the nested route reloads.
- [ ] Run the final demo from `https://group20-frontend.onrender.com`, using the production build; do not use the Vite development server.
- [ ] Record the hosting setup used here: GitHub `main`, Render Static Site for the frontend, Render Web Service for the backend, MongoDB Atlas database `dataplatform`, and the settings documented above.

**Local environment note:** [frontend/.env](frontend/.env) currently sets `VITE_ROOT_API` to a localhost URL for local development. This is not a source-code fallback: it is only the local Vite environment file. Set the deployed value in Render and manually redeploy so Vite bakes in `https://group20-api.onrender.com`.

**CORS status:** the current backend allows all origins (`origin: '*'`), so the deployed frontend can make requests to it. The requested `CORS_ORIGIN` setting is not yet enforced by the code because the backend must be changed to read `process.env.CORS_ORIGIN`.

### Redeploying

Pushes to `main` trigger automatic deploys for both Render services. Use a Render **Manual Deploy** after changing `VITE_ROOT_API` or any other environment variable that is baked into or read by a service at startup.

npm ci
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.
For local development, `frontend/.env` should set `VITE_ROOT_API` to
`http://localhost:3000`, and `backend/.env` should allow the frontend's exact
origin with `CORS_ORIGIN=http://localhost:5173`.

### Demo accounts

Database initialization creates these accounts from the configured seed
variables:

| Username | Role | Password source |
| --- | --- | --- |
| `admin` | Editor | `SEED_EDITOR_PASSWORD` in `backend/.env` |
| `user` | Viewer | `SEED_VIEWER_PASSWORD` in `backend/.env` |

Use the demo passwords only with the course database. Do not reuse them for a
real deployment.

## Build and verification

Create the production frontend from `frontend/`:

```powershell
npm run build
```

Vite writes the static site to `frontend/dist/`. The build reads
`VITE_ROOT_API` at build time. For a different backend, set the variable before
building and rebuild:

```powershell
$env:VITE_ROOT_API = "https://api.example.com"
npm run build
```

On macOS/Linux, the equivalent is:

```sh
VITE_ROOT_API=https://api.example.com npm run build
```

To serve the production build locally:

```powershell
npm run preview
```

Vite Preview normally serves on `http://localhost:4173`. Set the backend's
`CORS_ORIGIN` to that exact origin while testing the preview if it needs to make
API requests.

Check backend availability with:

```powershell
Invoke-RestMethod http://localhost:3000/health
```

The endpoint is public and reports the database state, for example
`{ "status": "ok", "db": "connected" }`.

### Automated tests

There is not currently an automated test suite. The backend's `npm test` script
is a placeholder that exits with an error, and the frontend does not define a
test script. Do not treat either as a passing test command; use the build and
manual smoke checks above.

## Deployment

Deploy the backend and frontend separately. Use the hosting provider's
environment-variable/secret settings rather than uploading `.env` files.

### Backend API

1. Deploy `backend/` as a Node.js web service.
2. Use `npm ci` as the install/build step and `npm start` as the start command.
3. Configure `MONGO_URL`, `ORG_ID`, and a unique `JWT_SECRET`. Set `PORT` if the
   host does not provide it.
4. Run `npm run db:init` once against the intended database before users log
   in. The seed command also requires `CORS_ORIGIN` and the four `SEED_*`
   variables.
5. Set `CORS_ORIGIN` to the exact deployed frontend origin, such as
   `https://your-site.example`. The backend allows only that configured origin.
6. Confirm the deployed API's `/health` endpoint responds.

### Static frontend

1. Deploy `frontend/` as a static site.
2. Set `VITE_ROOT_API` in the build environment to the deployed backend URL
   (no trailing slash).
3. Use `npm ci` to install dependencies, `npm run build` as the build command,
   and `dist` as the publish directory.
4. Configure the static host to serve `index.html` for client-side routes.
   `frontend/public/_redirects` contains `/* /index.html 200` for hosts that
   support the Netlify-style redirects file. For other hosts, add the
   equivalent SPA rewrite rule in their dashboard/configuration.
5. Set the backend's `CORS_ORIGIN` to the frontend's final HTTPS origin, then
   rebuild the frontend if its backend URL changed.

The Vue Router uses browser history URLs. The SPA fallback is required so a
direct visit or refresh on a route such as `/events` serves `index.html` rather
than a host-level 404. The default Vite base path assumes the app is hosted at
the domain root; subdirectory hosting needs additional Vite/router base
configuration.

## Known limitations

- Neither application currently has an automated test suite. The backend
  `npm test` command is only a placeholder.
- `VITE_ROOT_API` is compiled into the frontend bundle, so each environment
  needs its own build (or a future runtime-configuration mechanism).
- The backend is configured for one organization per deployment through
  `ORG_ID`. The seed data creates one organization; cross-organization
  isolation demos need a separate test organization and records.
- The health endpoint reports `"db": "disconnected"` if MongoDB disconnects,
  but currently still returns HTTP 200 with `"status": "ok"`.
- Authentication tokens are stored in browser `localStorage`; a production
  deployment should assess the XSS exposure and consider a secure,
  `HttpOnly` cookie design with appropriate CSRF protections.
- `backend/.env` is tracked for the course/demo configuration. Treat its
  values as exposed and replace/rotate them before any non-course deployment.

## Additional project documentation

- [Backend setup and database initialization](backend/README.md)
- [Database initialization notes](README-D1.md)
- [Authentication and security notes](README-S1.md)
- [API contracts](API-CONTRACTS.md)
- [Project requirements and task assignments](Project-README.md)
