// This is the main file for the backend

// import functionalities
const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');

const cors = require('cors');
// allow using a .env file
require('dotenv').config(); //require the dotenv

// creates a new instance of express application
const app = express();

// add cors header to the server
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || false
  })
);

// suppress mongoose warning to prepare for new version
mongoose.set('strictQuery', false);

// declare port number for the api
const PORT = process.env.PORT || 3000;

// setup and access request body
app.use(express.json());
app.use(morgan('dev'));

// setup middle ware for routes
app.use('/clients', require('./routes/clients'));
app.use('/events', require('./routes/events'));
app.use('/org', require('./routes/org'));
app.use('/services', require('./routes/services'));
app.use('/users', require('./routes/users'));

// Public health check: no authentication is required.
app.get('/health', (req, res) => {
  const db =
    mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';

  res.status(200).json({
    status: 'ok',
    db
  });
});

// ---------------------------------------------------------------------------
// MongoDB connection
// Checks the config first, connects, and only then starts listening, so the
// API never runs "up" against a database it can't reach.
// ---------------------------------------------------------------------------
const REQUIRED_ENV = ['MONGO_URL', 'ORG_ID', 'JWT_SECRET'];
const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(
    `Missing required environment variable(s): ${missing.join(', ')}.\n` +
      'Check backend/.env (see backend/.env.example).'
  );
  process.exit(1);
}

// log connection state changes (helps when the Atlas connection drops)
mongoose.connection.on('disconnected', () =>
  console.warn('MongoDB disconnected')
);
mongoose.connection.on('reconnected', () =>
  console.log('MongoDB reconnected')
);

mongoose
  .connect(process.env.MONGO_URL, { serverSelectionTimeoutMS: 10000 })
  .then((conn) => {
    // host and database name only: never print the connection string,
    // it contains the password
    const { host, name } = conn.connection;
    console.log(`Database connection Success! (${host}/${name})`);
    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Mongo Connection Error:', err.message);
    console.error(
      'Check MONGO_URL in backend/.env, and that your IP is allowed in Atlas Network Access.'
    );
    process.exit(1);
  });

// A route with no registered handler is a 404.
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Centralized error handler. Keep internal and database details out of responses.
app.use((err, req, res, next) => {
  let statusCode = err.statusCode || err.status;

  if (err.name === 'ValidationError' || err.name === 'CastError') {
    statusCode = 400;
  } else if (err.code === 11000) {
    statusCode = 400;
  }

  statusCode =
    Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 600
      ? statusCode
      : 500;

  if (statusCode === 500) {
    console.error('Unhandled server error');
  }

  let message;
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    message = 'Invalid request';
  } else if (err.code === 11000) {
    message = 'Record already exists';
  } else if (
    statusCode !== 500 &&
    typeof err.message === 'string' &&
    err.message
  ) {
    message = err.message;
  } else if (statusCode === 404) {
    message = 'Resource not found';
  } else {
    message = 'Internal server error';
  }

  res.status(statusCode).json({ error: message });
});

module.exports = app;
