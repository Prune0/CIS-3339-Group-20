# S1: Authentication, Roles, and Organization Isolation

This branch implements the S1 backend security requirements for clients, events, and services.

## What changed

- Added reusable `requireAuth` and `requireRole('editor')` middleware.
- Login JWTs now include the user's organization ID. Requests without a valid token or organization claim receive `401`.
- Added a shared `withOrg` helper and applied it to client, event, and service reads, updates, deletes, aggregations, and related-record lookups. The organization comes from the verified JWT, not request data.
- Create and update routes prevent request bodies from assigning a different organization. Event creation and updates also verify that referenced services and attendees belong to the same organization.
- All mutations require an authenticated editor. Authenticated viewers can read data but receive `403` for mutations.
- Restricted CORS to `CORS_ORIGIN` and made login failures return the same `401` message for an unknown username and a wrong password.
- Protected the client ZIP-code and event attendance dashboard endpoints with authentication and organization scoping.

## Local setup

Requirements: Node.js, npm, and access to the course MongoDB database.

1. Verify that `backend/.env` contains the required grading
   configuration. See [D1 Documentation](README-D1.md) for
   the complete list of environment variables.

2. Install backend dependencies, initialize the database,
   and start the backend:

   ```powershell
   cd backend
   npm ci
   npm run db:init
   npm start
   ```

   The initialization script automatically creates the
   organization and demo accounts with bcrypt-hashed passwords.

   | Username | Password | Role |
   | --- | --- | --- |
   | admin | admin | editor |
   | user | user | viewer |

3. Verify that `frontend/.env` contains:

   ```dotenv
   VITE_ROOT_API=http://localhost:3000
   ```

4. Start the frontend in a separate terminal from the
   project root:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open `http://localhost:5173` and sign in with either
   assignment account.

## Deployment and integration checks

- Set `MONGO_URL`, `PORT`, `ORG_ID`, `JWT_SECRET`, and `CORS_ORIGIN` in the backend deployment environment. Configure `CORS_ORIGIN` to the exact deployed frontend origin.
- Set `VITE_ROOT_API` to the deployed backend URL before building/deploying the frontend.
- Confirm requests to `/clients`, `/events`, and `/services` without a bearer token receive `401`.
- Sign in as `user`: reads should work, while create, update, delete, register, and deregister requests should receive `403`.
- Sign in as `admin`: authorized mutations should work. A record belonging to another organization should not be readable, updated, or deleted (the API returns not found).
- Confirm login failures return `Invalid username or password` without revealing whether the username exists.
- Confirm a browser request from an origin other than `CORS_ORIGIN` is not granted cross-origin access.