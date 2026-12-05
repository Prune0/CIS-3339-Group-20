# D1: Database Initialization and Seed Data

## Overview

The D1 implementation automates MongoDB database initialization and sample data creation. It replaces manual collection setup and the standalone password hashing utility with a single initialization command.

## Prerequisites

- Node.js and npm
- Access to the course MongoDB database
- A correctly configured `backend/.env` file
- A correctly configured `frontend/.env` file

## Environment Configuration

The backend requires the following environment variables:

| Variable | Purpose |
| --- | --- |
| `MONGO_URL` | MongoDB connection string |
| `PORT` | Backend server port (3000 locally) |
| `ORG_ID` | Organization MongoDB ObjectId |
| `JWT_SECRET` | Secret used for JWT authentication |
| `CORS_ORIGIN` | Allowed frontend origin |
| `SEED_VIEWER_USERNAME` | Demo viewer username |
| `SEED_VIEWER_PASSWORD` | Demo viewer password |
| `SEED_EDITOR_USERNAME` | Demo editor username |
| `SEED_EDITOR_PASSWORD` | Demo editor password |

The frontend environment file contains:

```dotenv
VITE_ROOT_API=http://localhost:3000
```

The backend CORS origin for local frontend development is:

```dotenv
CORS_ORIGIN=http://localhost:5173
```

## Database Initialization

From the project root, run:

```powershell
cd backend
npm ci
npm run db:init
```

The initialization script validates the environment configuration, connects to MongoDB, and creates the required organization, demo accounts, and representative sample records.

No manual collection creation or password hash generation is required.

## Seed Data

| Data | Seed quantity |
| --- | ---: |
| Organization | 1 |
| Demo users | 2 |
| Clients | 15 |
| Services | 15 |
| Events | 15 |
| Initial event registrations | 5 |

Event registrations are stored in the attendees arrays of event documents.

The sample records provide enough data to demonstrate frontend searching, sorting, and pagination.

## Demo Accounts

| Username | Password | Role |
| --- | --- | --- |
| user | user | viewer |
| admin | admin | editor |

The viewer account has read-only access. The editor account can perform authorized create, update, delete, registration, and deregistration operations.

Passwords are hashed using bcrypt with 12 salt rounds before being stored in MongoDB.

## Duplicate Prevention and Data Safety

The initialization script uses deterministic ObjectIds and insert-only upsert operations to prevent duplicate seed records.

Running the initialization command multiple times does not overwrite existing sample records or create duplicate seed documents.

Existing demo accounts are checked for matching credentials and roles.

The script uses MongoDB's built-in unique `_id` indexes and Mongoose schema validation. No additional custom indexes are required by the current seed implementation.

The normal initialization command does not delete existing data. No destructive reset option is implemented.

## Start the Application

After initialization, start the backend:

```powershell
npm start
```

In a separate terminal, starting from the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the frontend at `http://localhost:5173` and sign in using either demo account.

## Error Handling

The initialization script validates required environment variables before connecting to MongoDB.

If configuration, database connectivity, or initialization fails, the script reports an error and returns a nonzero exit code.

The script displays a summary of created and existing records and closes the database connection when finished.

## Testing and Verification

The following checks have been completed:

- Successful MongoDB connection
- Sample data creation
- Demo account creation
- Bcrypt password verification
- Successful viewer and editor API logins
- Repeated initialization without duplicate seed records
- Invalid organization ID rejection
- Nonzero exit code for invalid configuration
- Verification of MongoDB `_id` indexes
- Verification of required environment configuration
- Successful initialization against a completely empty, isolated local MongoDB database
- Creation of all 48 required seed documents and 5 initial event registrations
- Independent verification of database document counts
- Successful repeated initialization with 0 new documents and 48 existing documents
- Preservation of all 5 initial event registrations

The isolated database tests were completed without modifying the shared MongoDB Atlas database.

## Implementation Files

- `backend/scripts/initDb.js` — database initialization and seed script
- `backend/package.json` — provides the `npm run db:init` command
- `backend/.env` — backend grading configuration
- `frontend/.env` — frontend API configuration

The obsolete `backend/create_hash.js` utility has been removed because password hashing is now handled automatically.