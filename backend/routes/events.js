const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const { withOrg } = require('../auth/organization');
const { events, clients, services } = require('../models/models');

async function hasOnlyOrganizationReferences(model, ids, req, field) {
  if (!Array.isArray(ids)) {
    return false;
  }
  if (!ids.length) {
    return true;
  }

  const uniqueIds = [...new Set(ids.map(String))];
  const records = await model.find(
    withOrg({ _id: { $in: uniqueIds } }, req, field)
  );
  return records.length === uniqueIds.length;
}

async function referencesBelongToOrganization(eventData, req) {
  if (eventData.services !== undefined) {
    const validServices = await hasOnlyOrganizationReferences(
      services,
      eventData.services,
      req
    );
    if (!validServices) {
      return false;
    }
  }
  if (eventData.attendees !== undefined) {
    const validAttendees = await hasOnlyOrganizationReferences(
      clients,
      eventData.attendees,
      req,
      'orgs'
    );
    if (!validAttendees) {
      return false;
    }
  }
  return true;
}

async function clientBelongsToOrganization(id, req) {
  return clients.exists(withOrg({ _id: id }, req, 'orgs'));
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const data = await events.find(withOrg({}, req)).sort({ date: -1 });
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    return res.json(event);
  } catch (error) {
    return next(error);
  }
});

router.get('/search', requireAuth, async (req, res, next) => {
  const filter = {};
  switch (req.query.searchBy) {
    case 'name':
      filter.name = { $regex: `${req.query.name}`, $options: 'i' };
      break;
    case 'date':
      filter.date = req.query.eventDate;
      break;
    default:
      return res.status(400).json({ error: 'invalid searchBy' });
  }

  try {
    return res.json(await events.find(withOrg(filter, req)));
  } catch (error) {
    return next(error);
  }
});

router.get('/client/:id', requireAuth, async (req, res, next) => {
  try {
    if (!(await clientBelongsToOrganization(req.params.id, req))) {
      return res.status(404).json({ error: 'Client not found' });
    }
    return res.json(
      await events.find(withOrg({ attendees: req.params.id }, req))
    );
  } catch (error) {
    return next(error);
  }
});

router.get(
  '/client/:id/not-registered',
  requireAuth,
  async (req, res, next) => {
    try {
      if (!(await clientBelongsToOrganization(req.params.id, req))) {
        return res.status(404).json({ error: 'Client not found' });
      }
      const eventList = await events.find(
        withOrg({ attendees: { $nin: [req.params.id] } }, req)
      );
      return res.json(eventList);
    } catch (error) {
      return next(error);
    }
  }
);

router.get('/attendees/:id', requireAuth, async (req, res, next) => {
  try {
    const event = await events.findOne(withOrg({ _id: req.params.id }, req));
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    const attendeeList = await clients.find(
      withOrg({ _id: { $in: event.attendees } }, req, 'orgs')
    );
    return res.json(attendeeList);
  } catch (error) {
    return next(error);
  }
});

router.get('/service/:id', requireAuth, async (req, res, next) => {
  try {
    const eventList = await events
      .find(withOrg({ services: { $in: [req.params.id] } }, req))
      .select({ _id: 1, name: 1, date: 1, address: { line1: 1 } })
      .lean();
    return res.json(eventList);
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const newEvent = { ...(req.body || {}), org: req.user.orgId };
    if (!(await referencesBelongToOrganization(newEvent, req))) {
      return res
        .status(400)
        .json({
          error: 'Event references must belong to your organization'
        });
    }
    await events.create(newEvent);
    return res.status(200).send('New event created successfully');
  } catch (error) {
    return next(error);
  }
});

router.put(
  '/update/:id',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    const update = { ...req.body };
    delete update.org;
    delete update._id;

    try {
      if (!(await referencesBelongToOrganization(update, req))) {
        return res
          .status(400)
          .json({
            error: 'Event references must belong to your organization'
          });
      }
      const event = await events.findOneAndUpdate(
        withOrg({ _id: req.params.id }, req),
        update,
        { runValidators: true }
      );
      if (!event) {
        return res.status(404).json({ error: 'Event not found' });
      }
      return res.status(200).send('Event updated successfully');
    } catch (error) {
      return next(error);
    }
  }
);

// ---------------------------------------------------------
// B1: Event registration and deregistration
// Integrated with S1 authentication and organization isolation.
// ---------------------------------------------------------

async function findEventAndClient(req, res) {
  const { event: eventId, client: clientId } = req.query;

  // Reject missing or malformed event IDs.
  if (
    typeof eventId !== 'string' ||
    !mongoose.Types.ObjectId.isValid(eventId)
  ) {
    res.status(404).json({ error: 'Event not found' });
    return null;
  }

  // Reject missing or malformed client IDs.
  if (
    typeof clientId !== 'string' ||
    !mongoose.Types.ObjectId.isValid(clientId)
  ) {
    res.status(404).json({ error: 'Client not found' });
    return null;
  }

  // Both records must belong to the authenticated user's org.
  const [event, client] = await Promise.all([
    events.exists(withOrg({ _id: eventId }, req)),
    clients.exists(withOrg({ _id: clientId }, req, 'orgs'))
  ]);

  if (!event) {
    res.status(404).json({ error: 'Event not found' });
    return null;
  }

  if (!client) {
    res.status(404).json({ error: 'Client not found' });
    return null;
  }

  return { eventId, clientId };
}

// Register a client for an event.
router.put(
  '/register',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      const ids = await findEventAndClient(req, res);

      if (!ids) {
        return;
      }

      const { eventId, clientId } = ids;

      // Atomic update prevents duplicate registrations.
      const updated = await events.findOneAndUpdate(
        withOrg(
          {
            _id: eventId,
            attendees: { $ne: clientId }
          },
          req
        ),
        {
          $addToSet: { attendees: clientId }
        },
        { new: true }
      );

      if (!updated) {
        if (!(await events.exists(withOrg({ _id: eventId }, req)))) {
          return res.status(404).json({ error: 'Event not found' });
        }

        return res.status(200).json({
          message: 'Already registered'
        });
      }

      return res.status(200).json(updated);
    } catch (error) {
      return next(error);
    }
  }
);

// Deregister a client from an event.
router.put(
  '/deregister',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      const ids = await findEventAndClient(req, res);

      if (!ids) {
        return;
      }

      const { eventId, clientId } = ids;

      // Only update events containing this client.
      const updated = await events.findOneAndUpdate(
        withOrg(
          {
            _id: eventId,
            attendees: clientId
          },
          req
        ),
        {
          $pull: { attendees: clientId }
        },
        { new: true }
      );

      if (!updated) {
        if (!(await events.exists(withOrg({ _id: eventId }, req)))) {
          return res.status(404).json({ error: 'Event not found' });
        }

        return res.status(200).json({
          message: 'Not registered'
        });
      }

      return res.status(200).json(updated);
    } catch (error) {
      return next(error);
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      const eventFilter = withOrg({ _id: req.params.id }, req);
      const event = await events.findOne(eventFilter);
      if (!event) {
        return res.status(404).json({ error: 'Event not found' });
      }
      if (event.attendees.length) {
        return res
          .status(400)
          .json({
            error: "Event has attendees and can't be deleted."
          });
      }
      await events.findOneAndDelete(eventFilter);
      return res.status(200).send('Event deleted successfully');
    } catch (error) {
      return next(error);
    }
  }
);

router.get('/attendance', requireAuth, async (req, res, next) => {
  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

  try {
    const attendance = await events
      .find(withOrg({ date: { $gte: twoMonthsAgo } }, req))
      .sort({ date: 1 });
    return res.json(attendance);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
