# Data Platform

A Vue 3 web application and Express API for a nonprofit organization to manage clients, services, events, and event registrations. The backend stores data in MongoDB and scopes client, service, and event access to the organization in the user's authentication token.

## Prerequisites

- Node.js 24.x (verified with Node.js 24.14.0 and npm 11.17.0).
- npm, included with Node.js.
- MongoDB, either a local instance or MongoDB Atlas.
- Git to clone the repository.

## Environment Configuration

The repository includes `backend/.env` and `frontend/.env` for the course demonstration environment.

All committed credentials must be dedicated to this course project only. Do not include personal credentials, credentials reused elsewhere, production secrets, or sensitive access tokens in the repository, screenshots, reports, or presentation.

Treat committed credentials as exposed and rotate or disable them after grading. For separate environments, use the provided `.env.example` files or the hosting provider's environment settings.

### Backend Variables

| Variable | Purpose |
| --- | --- |
| `MONGO_URL` | MongoDB connection URI. |
| `PORT` | HTTP port for the backend API, normally `3000` during local development. |
| `ORG_ID` | MongoDB ObjectId of the organization served by the backend. |
| `JWT_SECRET` | Secret used to sign and verify authentication tokens. |
| `CORS_ORIGIN` | Exact frontend origin allowed to access the backend API. |
| `SEED_VIEWER_USERNAME` | Username for the seeded viewer account. |
| `SEED_VIEWER_PASSWORD` | Password for the seeded viewer account. |
| `SEED_EDITOR_USERNAME` | Username for the seeded editor account. |
| `SEED_EDITOR_PASSWORD` | Password for the seeded editor account. |

### Frontend Variables

| Variable | Purpose |
| --- | --- |
| `VITE_ROOT_API` | Base URL of the backend API. Vite embeds this value during the frontend build. |

## Install, Initialize, and Run Locally

Run the backend and frontend in separate terminals from the repository root.

### 1. Install Backend Dependencies and Initialize the Database

```powershell
cd backend
npm ci
npm run db:init
```

The database initialization command uses `backend/.env` to connect to the configured MongoDB database.

The initialization script creates:

- One organization matching the configured `ORG_ID`.
- Two demo users with bcrypt-hashed passwords.
- 15 sample clients.
- 15 sample services.
- 15 sample events.
- Five initial event registrations.

The script is idempotent, meaning it can be run multiple times without duplicating or resetting existing seed records.

The script validates its configuration, provides an initialization summary, and exits with a nonzero status if initialization fails.

Make sure `MONGO_URL` points to the intended database before running the command.

### 2. Start the Backend

In the backend terminal, run:

```powershell
npm start
```

The backend normally runs at:

http://localhost:3000

The backend establishes its MongoDB connection before accepting requests.

### 3. Install and Start the Frontend

In a separate terminal, run:

```powershell
cd frontend
npm ci
npm run dev
```

Open the URL displayed by Vite, normally:

http://localhost:5173

For local development, configure `frontend/.env` with:

```env
VITE_ROOT_API=http://localhost:3000
```

The backend's `CORS_ORIGIN` must match the frontend origin:

```env
CORS_ORIGIN=http://localhost:5173
```

## Demo Accounts

Database initialization creates the following course demonstration accounts:

| Username | Password | Role |
| --- | --- | --- |
| `admin` | `admin` | Editor |
| `user` | `user` | Viewer |

- **Editor:** Can view, create, update, and delete records and manage event registrations.
- **Viewer:** Can search and view clients, services, and events but cannot perform restricted editing operations.

Authentication and role permissions are enforced by both the frontend and backend.

These demo credentials are intended for course use only.

## Build and Verification

### Production Build

From the repository root, run:

```powershell
cd frontend
npm ci
npm run build
```

Vite generates the production frontend in `frontend/dist/`.

The build uses `VITE_ROOT_API` to determine the backend API URL. Changing this variable requires rebuilding the frontend.

### Production Preview

From the `frontend` directory, run:

```powershell
npm run preview -- --port 5173 --strictPort
```

Make sure the Vite development server is stopped before starting the production preview.

Open:

http://localhost:5173

Using port `5173` allows the production preview to work with the existing local backend CORS configuration.

Alternatively, `npm run preview` normally uses port `4173`. If using that port, update the backend's `CORS_ORIGIN` accordingly and restart the backend.

### Backend Health Check

With the backend running, execute:

```powershell
Invoke-RestMethod http://localhost:3000/health
```

Example response:

```json
{
  "status": "ok",
  "db": "connected"
}
```

### Testing

The project does not currently have an automated test suite. The backend's `npm test` command is a placeholder, and the frontend does not define an automated test command.

Verification is performed through production builds, manual browser testing, database initialization checks, and API requests.

## Deployment

The frontend and backend are deployed separately using Render, with MongoDB Atlas providing the database.

### Live Services

| Service | Live URL |
| --- | --- |
| Frontend | https://group20-frontend.onrender.com |
| Backend API | https://group20-api.onrender.com |
| Backend Health Check | https://group20-api.onrender.com/health |

Both services deploy from the `main` branch of the GitHub repository:

https://github.com/Prune0/CIS-3339-Group-20

### Backend Deployment

Create a Render Web Service using the following configuration:

| Setting | Render Configuration |
| --- | --- |
| Service Type | Web Service |
| Branch | `main` |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |

Render supplies the `PORT` environment variable automatically.

Configure the following backend environment variables in Render:

| Variable | Configuration |
| --- | --- |
| `MONGO_URL` | Connection URI for the course MongoDB Atlas database. |
| `ORG_ID` | ObjectId matching the initialized organization in MongoDB. |
| `JWT_SECRET` | Strong, unique secret used for authentication tokens. |
| `CORS_ORIGIN` | `https://group20-frontend.onrender.com` |

Configure sensitive environment values through Render's environment settings rather than uploading private environment files.

The deployed `ORG_ID` must match the organization associated with the initialized demo accounts and sample records.

### Database Initialization for Deployment

The deployed database uses MongoDB Atlas with the database name `dataplatform`.

Before deploying against a new database, configure the backend environment variables to point to the intended database and organization.

Database initialization requires all backend environment variables listed in the Environment Configuration section, including the four `SEED_*` variables.

From a local terminal configured to access the intended database, run:

```powershell
cd backend
npm ci
npm run db:init
```

If the database has already been initialized, it does not need to be reset or manually recreated.

### Frontend Deployment

Create a Render Static Site using the following configuration:

| Setting | Render Configuration |
| --- | --- |
| Service Type | Static Site |
| Branch | `main` |
| Root Directory | `frontend` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

Configure the following frontend environment variable in Render:

| Variable | Value |
| --- | --- |
| `VITE_ROOT_API` | `https://group20-api.onrender.com` |

Do not include a trailing slash in the API URL.

Vite embeds `VITE_ROOT_API` into the frontend during the build. After changing this variable, rebuild and redeploy the frontend.

### SPA Fallback

The application uses Vue Router with browser history URLs.

Configure the following rewrite rule in the Render Static Site settings:

| Source | Destination | Action |
| --- | --- | --- |
| `/*` | `/index.html` | Rewrite |

This allows direct navigation to nested application routes and browser refreshes without receiving a hosting-level 404 response.

The repository also includes `frontend/public/_redirects` for hosting providers that support Netlify-style redirect configuration.

To verify the SPA fallback, log in, navigate to an existing client's details page, and refresh the browser.

The default Vite base path assumes the application is hosted at the domain root. Hosting under a subdirectory requires additional Vite and router configuration.

### CORS Configuration

The backend restricts cross-origin requests to the configured frontend origin.

For local development and production preview:

```env
CORS_ORIGIN=http://localhost:5173
```

For the Render deployment:

```env
CORS_ORIGIN=https://group20-frontend.onrender.com
```

Do not include a trailing slash or URL path.

The frontend must also use the correct backend URL through `VITE_ROOT_API`.

## Known Limitations

- The project does not currently have an automated test suite.
- Changes to `VITE_ROOT_API` require rebuilding the frontend.
- The backend supports one configured organization per deployment through `ORG_ID`.
- The health endpoint returns HTTP 200 even when the database is disconnected.
- Authentication tokens are stored in browser `localStorage`.
- Render's free-tier backend may experience startup delays after inactivity.
- Committed course environment credentials must be treated as exposed and must not be reused outside this project.

## Additional Project Documentation

- [Backend Setup and Database Initialization](backend/README.md)
- [D1 - Database Initialization](README-D1.md)
- [S1 - Authentication and Security](README-S1.md)
- [API Contracts](API-CONTRACTS.md)
- [Project Requirements and Task Assignments](Project-README.md)