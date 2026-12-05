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

Requirements: Node.js, npm, and access to a MongoDB database containing the organization's records.

1. Create `backend/.env` locally (do not commit it):

   ```dotenv
   MONGO_URL=mongodb+srv://<database-user>:<database-password>@<cluster>/<database>
   PORT=3000
   ORG_ID=<organization-object-id>
   JWT_SECRET=<long-random-secret>
   CORS_ORIGIN=http://localhost:5173
   ```

   Use the MongoDB URI and organization ID supplied for your deployment. `ORG_ID` is still used by the login and organization-name endpoints; data access to clients, events, and services is scoped to the organization claim in each user's JWT.

2. Ensure the MongoDB `users` collection has the assignment accounts, with bcrypt-hashed passwords and the correct organization:

   | Username | Password | Role |
   | --- | --- | --- |
   | `admin` | `admin` | `editor` |
   | `user` | `user` | `viewer` |

   User records must have an `org` field referencing the organization's ID. Never store plaintext passwords in MongoDB.

3. Configure `frontend/.env`:

   ```dotenv
   VITE_ROOT_API=http://localhost:3000
   ```

4. Start the backend and frontend in separate terminals:

   ```powershell
   cd backend
   npm install
   npm start
   ```

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open the Vite URL (normally `http://localhost:5173`) and sign in with either assignment account.

## Deployment and integration checks

- Set `MONGO_URL`, `PORT`, `ORG_ID`, `JWT_SECRET`, and `CORS_ORIGIN` in the backend deployment environment. Configure `CORS_ORIGIN` to the exact deployed frontend origin.
- Set `VITE_ROOT_API` to the deployed backend URL before building/deploying the frontend.
- Confirm requests to `/clients`, `/events`, and `/services` without a bearer token receive `401`.
- Sign in as `user`: reads should work, while create, update, delete, register, and deregister requests should receive `403`.
- Sign in as `admin`: authorized mutations should work. A record belonging to another organization should not be readable, updated, or deleted (the API returns not found).
- Confirm login failures return `Invalid username or password` without revealing whether the username exists.
- Confirm a browser request from an origin other than `CORS_ORIGIN` is not granted cross-origin access.

## Credential handling

Keep both environment files out of Git and submit deployment credentials only through the course's private submission channel. Credentials shared in chat or source control should be rotated before deployment.
