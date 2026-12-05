
/*
 * D1 - Automated Database Initialization
 *
 * Creates the configured organization, demo users,
 * sample clients, services, events and registrations.
 *
 * Stable IDs and insert-only operations allow the script
 * to run repeatedly without duplicating seed records
 * or overwriting existing application data.
 */

const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

// Load backend/.env regardless of the working directory.
require('dotenv').config({
  path: path.resolve(__dirname, '../.env')
});

mongoose.set('strictQuery', true);

const {
  orgs,
  users,
  clients,
  services,
  events
} = require('../models/models');

// Validate configuration before connecting to MongoDB.
function validateConfig() {
  const required = [
    'MONGO_URL',
    'PORT',
    'ORG_ID',
    'JWT_SECRET',
    'CORS_ORIGIN',
    'SEED_VIEWER_USERNAME',
    'SEED_VIEWER_PASSWORD',
    'SEED_EDITOR_USERNAME',
    'SEED_EDITOR_PASSWORD'
  ];

  const missing = required.filter(
    (key) => !process.env[key]?.trim()
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing environment variables: ${missing.join(', ')}`
    );
  }

  if (!/^[a-fA-F0-9]{24}$/.test(process.env.ORG_ID)) {
    throw new Error('ORG_ID must be a valid MongoDB ObjectId.');
  }

  if (
    process.env.SEED_VIEWER_USERNAME ===
    process.env.SEED_EDITOR_USERNAME
  ) {
    throw new Error('Demo usernames must be different.');
  }
}

// Generate repeatable IDs for organization-specific seed data.
function seedId(orgId, type, key) {
  const hash = crypto
    .createHash('sha256')
    .update(`d1:${orgId}:${type}:${key}`)
    .digest('hex')
    .slice(0, 24);

  return new mongoose.Types.ObjectId(hash);
}

// Track inserted and existing seed records.
const summary = {};

async function insertOnce(model, filter, document, label) {
  // Validate the complete document before inserting.
  const candidate = new model(document);
  await candidate.validate();

  // Only insert when the matching record does not exist.
  const result = await model.updateOne(
    filter,
    { $setOnInsert: document },
    { upsert: true, runValidators: true }
  );

  if (!summary[label]) {
    summary[label] = { created: 0, existing: 0 };
  }

  if (result.upsertedCount > 0) {
    summary[label].created++;
  } else {
    summary[label].existing++;
  }
}

// Create demo users with bcrypt-hashed passwords.
async function seedUser(orgId, username, password, role) {
  const existing = await users.findOne({
    username,
    org: orgId
  });

  if (existing) {
    const validPassword = await bcrypt.compare(
      password,
      existing.password
    );

    if (existing.role !== role || !validPassword) {
      throw new Error(
        `Existing demo account "${username}" has different credentials or role.`
      );
    }

    if (!summary.Users) {
      summary.Users = { created: 0, existing: 0 };
    }

    summary.Users.existing++;
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const id = seedId(orgId, 'user', username);

  await insertOnce(
    users,
    { _id: id, org: orgId },
    {
      _id: id,
      username,
      password: hashedPassword,
      role,
      org: orgId
    },
    'Users'
  );
}

async function initializeDatabase() {
  try {
    console.log('\nStarting D1 database initialization...');

    validateConfig();

    const orgId = new mongoose.Types.ObjectId(
      process.env.ORG_ID
    );

    await mongoose.connect(process.env.MONGO_URL, {
      serverSelectionTimeoutMS: 10000
    });

    console.log('MongoDB connection successful.');
    console.log(`Database: ${mongoose.connection.name}`);

    // 1. Create or preserve the configured organization.
    await insertOnce(
      orgs,
      { _id: orgId },
      {
        _id: orgId,
        name: 'Community Health Organization'
      },
      'Organizations'
    );

    // 2. Create the required viewer and editor accounts.
    await seedUser(
      orgId,
      process.env.SEED_VIEWER_USERNAME,
      process.env.SEED_VIEWER_PASSWORD,
      'viewer'
    );

    await seedUser(
      orgId,
      process.env.SEED_EDITOR_USERNAME,
      process.env.SEED_EDITOR_PASSWORD,
      'editor'
    );

    // 3. Create 15 fictional sample clients.
    const firstNames = [
      'James', 'Maria', 'David', 'Sarah', 'Daniel',
      'Emily', 'Michael', 'Sofia', 'Robert', 'Olivia',
      'Carlos', 'Emma', 'Anthony', 'Isabella', 'Joseph'
    ];

    const lastNames = [
      'Smith', 'Garcia', 'Johnson', 'Brown', 'Martinez',
      'Davis', 'Wilson', 'Lopez', 'Anderson', 'Thomas',
      'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee'
    ];

    const zipCodes = [
      '77002', '77004', '77005', '77006', '77007'
    ];

    const clientIds = [];

    for (let i = 0; i < 15; i++) {
      const id = seedId(orgId, 'client', i + 1);
      clientIds.push(id);

      await insertOnce(
        clients,
        { _id: id, orgs: orgId },
        {
          _id: id,
          firstName: firstNames[i],
          lastName: lastNames[i],
          email: `client${i + 1}@example.com`,
          phoneNumber: {
            primary: `713-555-${String(100 + i).padStart(4, '0')}`
          },
          address: {
            line1: `${100 + i} Sample Street`,
            city: 'Houston',
            county: 'Harris',
            zip: zipCodes[i % zipCodes.length]
          },
          orgs: [orgId]
        },
        'Clients'
      );
    }

    // 4. Create 15 representative community services.
    const serviceNames = [
      'Blood Pressure Screening',
      'Diabetes Screening',
      'Nutrition Counseling',
      'Mental Health Support',
      'Health Education',
      'Vaccination Assistance',
      'Food Assistance',
      'Housing Assistance',
      'Transportation Assistance',
      'Insurance Enrollment',
      'Physical Activity Program',
      'Family Health Counseling',
      'Preventive Care Education',
      'Community Resource Referral',
      'Wellness Consultation'
    ];

    const serviceIds = [];

    for (let i = 0; i < serviceNames.length; i++) {
      const id = seedId(orgId, 'service', i + 1);
      serviceIds.push(id);

      await insertOnce(
        services,
        { _id: id, org: orgId },
        {
          _id: id,
          name: serviceNames[i],
          description: `Sample community service: ${serviceNames[i]}.`,
          status: 'Active',
          org: orgId
        },
        'Services'
      );
    }

    // 5. Create 15 events with linked services.
    // The first five events include one sample attendee.
    for (let i = 0; i < 15; i++) {
      const id = seedId(orgId, 'event', i + 1);

      const eventDate = new Date();
      eventDate.setDate(eventDate.getDate() + i - 7);

      await insertOnce(
        events,
        { _id: id, org: orgId },
        {
          _id: id,
          org: orgId,
          name: `${serviceNames[i]} Event`,
          services: [serviceIds[i]],
          date: eventDate,
          address: {
            line1: '100 Sample Community Center',
            city: 'Houston',
            county: 'Harris',
            zip: zipCodes[i % zipCodes.length]
          },
          description: `Sample event for ${serviceNames[i]}.`,
          attendees: i < 5 ? [clientIds[i]] : []
        },
        'Events'
      );
    }

    // 6. Print initialization results without exposing secrets.
    console.log('\nDatabase initialization summary:');
    console.table(summary);

    const registrationResult = await events.aggregate([
      { $match: { org: orgId } },
      {
        $project: {
          attendeeCount: {
            $size: { $ifNull: ['$attendees', []] }
          }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$attendeeCount' }
        }
      }
    ]);

    console.log(
      'Organization registrations:',
      registrationResult[0]?.total || 0
    );

    console.log('\nDatabase initialization completed successfully.');
    console.log('Viewer account:', process.env.SEED_VIEWER_USERNAME);
    console.log('Editor account:', process.env.SEED_EDITOR_USERNAME);

  } catch (error) {
    // Avoid printing connection strings or raw database errors.
    if (
      error.message.startsWith('Missing environment variables:') ||
      error.message.startsWith('ORG_ID must') ||
      error.message.startsWith('Demo usernames') ||
      error.message.startsWith('Existing demo account')
    ) {
      console.error(error.message);
    } else {
      console.error(
        'Database initialization failed:',
        error.name
      );
      console.error(
        'Check database access, configuration and model validation.'
      );
    }

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
  }
}

initializeDatabase();
