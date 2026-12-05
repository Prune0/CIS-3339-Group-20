# Backend

This implementation is for NodeJS based on [Express](https://expressjs.com/) and [MongoDB](https://www.mongodb.com/) and uses [mongoose](https://mongoosejs.com/) as the ODM.

## Project setup

Install all dependencies.

    npm install

## Database setup (MongoDB Atlas)

The project uses a dedicated MongoDB Atlas database that exists only for this course.

1. **Cluster:** a free M0 cluster in Atlas.
2. **Database user:** a dedicated user with only the `readWrite` role on the project database. It is not an Atlas admin and is not reused anywhere else.
3. **Network access:** `0.0.0.0/0` (allow from anywhere), so graders and the deployed backend can connect. This is acceptable only because the database and user are course-only.
4. **Connection string:** set as `MONGO_URL` in `backend/.env`, with the database name after the host:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority`

`backend/.env` is committed for grading (see `.env.example` for every variable). After grading, the database user's password is rotated or the user is deleted.

On startup, `npm start` checks that `MONGO_URL`, `ORG_ID` and `JWT_SECRET` are set, connects to MongoDB, and only then starts listening. If the config is missing or the connection fails, it prints the reason and exits with a nonzero code. It never prints the connection string, because the string contains the password.

Common connection errors:

| Error | Fix |
| --- | --- |
| `bad auth : authentication failed` | Wrong user or password in `MONGO_URL`. A password with special characters (`@ : / ?`) must be URL-encoded. |
| `Server selection timed out` / `ECONNREFUSED` | Your IP isn't in Atlas Network Access, or a network blocks port 27017. |
| Connects but no data / login fails | The database name in `MONGO_URL` doesn't match the one `npm run db:init` seeded. |

## Event registration (B1)

`PUT /events/register?event=<id>&client=<id>` and `PUT /events/deregister?event=<id>&client=<id>` are editor-only. Viewers get `403`.

| Situation | Status | Body |
| --- | --- | --- |
| Registered | `200` | the updated event |
| Already registered | `200` | `{ "message": "Already registered" }` (no duplicate is added) |
| Deregistered | `200` | the updated event |
| Wasn't registered | `200` | `{ "message": "Not registered" }` |
| Event or client missing, malformed id, or in another organization | `404` | `{ "error": "Event not found" }` or `{ "error": "Client not found" }` |

Registration is one atomic update that only matches when the client is not already an attendee. Two quick clicks therefore can't add the same client twice.

### Before startup
You need to setup a MongoDB database (can be local or remote).

Make sure you have a collection named 'org' in your database that contains at least one organization with the orgid listed in your environment variable (see below).

An example document inside the org collection in the DB could look like:
```
{
    "_id" : ObjectId("64e0380b3cc28d087655693b"),
    "name" : "Community Center"
}
```

The database also needs to contain users with hashed passwords and their role. We provide a sample script to create hashed passwords. Please read more about hased password with bcrypt https://heynode.com/blog/2020-04/salt-and-hash-passwords-bcrypt/. There should be at least one user with the viewer role and one with the editor role.

An example document inside the 'users' collection in the DB could look like:
```
{
    "_id" : ObjectId("64e03e5e3cc28d0886756963"),
    "username" : "marry",
    "role" : "editor",
    "password" : "$2b$10$Vt4jS2ORVImiuyhvAbS1DO8tnEUB0buUUadpFVoho6TfJXzKbRi8a",
    "org" : ObjectId("64e0380b3cc28d087655693b")
}
```

Setup a .env file with the following variables: MONGO_URL, PORT, ORG_ID and JWT_SECRET

    MONGO_URL= that is the Mongo URL connection string
    PORT= e.g.3000
    ORG_ID = that is the orgid
    JWT_SECRET=this can be a randomly generated string. It is used to verify JWT tokens

### Start the backend

Start the backend locally with:

    npm start

Restart the process after changing backend code.

## Postman Documentation

More details about the API endpoints can be be found at <https://documenter.getpostman.com/view/25012176/2s9Y5Zv1xz>
