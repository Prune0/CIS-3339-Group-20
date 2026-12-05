# Data Platform Project Setup

This project has been developed over time by students in the CIS 4339 course.

The current iteration is based on development done by:
* Jeremy Griffith and Edwin Charly in Spring of 2023
* Elliot Farmer Garcia, Agatha	Molski and Chris Blanco in Fall of 2022.

## Requirements

This project uses NodeJS, VUEJS and MongoDB.

## Backend Node Application

Install the backend dependencies, initialize the database,
and start the backend:

```powershell
cd backend
npm ci
npm run db:init
npm start
```

The database initialization command automatically creates
the required organization, demo accounts, and sample data.
It is safe to run multiple times without duplicating seed records.

For detailed instructions, see:

- [Backend Setup](backend/README.md)
- [D1: Database Initialization](README-D1.md)
- [S1: Authentication and Security](README-S1.md)

## Frontend Vue 3 Application
```
cd frontend
```
Follow instructions in frontend README for setup and running as a local instance.


