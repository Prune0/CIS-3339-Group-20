# Data Platform Project Setup

This project has been developed over time by students in the CIS 4339 course.

The current iteration is based on development done by:
* Jeremy Griffith and Edwin Charly in Spring of 2023
* Elliot Farmer Garcia, Agatha	Molski and Chris Blanco in Fall of 2022.

## Requirements

This project uses NodeJS, VUEJS and MongoDB.

## Backend Node Application
```
cd backend
```
Follow instructions in backend README for setup and running as a local instance.

## Frontend Vue 3 Application
```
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

