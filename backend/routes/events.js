const express = require('express');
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
      return res.status(404).send('Event not found');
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
      return res.status(400).send('invalid searchBy');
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
      return res.status(404).send('Client not found');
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
        return res.status(404).send('Client not found');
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
      return res.status(404).send('Event not found');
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
        .send('Event references must belong to your organization');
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
          .send('Event references must belong to your organization');
      }
      const event = await events.findOneAndUpdate(
        withOrg({ _id: req.params.id }, req),
        update,
        { runValidators: true }
      );
      if (!event) {
        return res.status(404).send('Event not found');
      }
      return res.status(200).send('Event updated successfully');
    } catch (error) {
      return next(error);
    }
  }
);

router.put(
  '/register',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    const eventId = req.query.event;
    const clientId = req.query.client;
    try {
      const eventFilter = withOrg({ _id: eventId }, req);
      const event = await events.findOne(eventFilter);
      if (!event) {
        return res.status(404).send('Event not found');
      }
      if (!(await clientBelongsToOrganization(clientId, req))) {
        return res.status(404).send('Client not found');
      }
      if (event.attendees.some((id) => id.toString() === String(clientId))) {
        return res.status(400).send('Client already added to event');
      }
      await events.updateOne(eventFilter, {
        $addToSet: { attendees: clientId }
      });
      return res.status(200).send('Client added to event');
    } catch (error) {
      return next(error);
    }
  }
);

router.put(
  '/deregister',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    const eventId = req.query.event;
    const clientId = req.query.client;
    try {
      const eventFilter = withOrg({ _id: eventId }, req);
      if (!(await events.exists(eventFilter))) {
        return res.status(404).send('Event not found');
      }
      if (!(await clientBelongsToOrganization(clientId, req))) {
        return res.status(404).send('Client not found');
      }
      await events.updateOne(eventFilter, { $pull: { attendees: clientId } });
      return res.status(200).send('Client deregistered with event');
    } catch (error) {
      return next(error);
    }
  }
);
// ---------------------------------------------------------------------------
// B1: event registration
//
// Rules (see API-CONTRACTS.md):
//  - client and event must both exist in the logged-in user's org, else 404
//  - registering twice never creates a duplicate -> 200 { message: "Already registered" }
//  - deregistering someone who isn't registered -> 200 { message: "Not registered" }
//  - both routes are editor-only (403 for viewers)
//
// INTEGRATION NOTE (S1): when the S1 branch lands, replace `requireEditor`
// with `requireRole('editor')`, and `orgIdFor(req)` with the shared `withOrg`
// helper. Nothing else in these handlers needs to change.
// ---------------------------------------------------------------------------
const mongoose = require("mongoose");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// org comes from the JWT once S1 adds orgId to the token; ORG_ID until then
const orgIdFor = (req) => (req.user && req.user.orgId) || org;

// temporary stand-in for S1's requireRole('editor')
const requireEditor = (req, res, next) => {
  if (!req.user || req.user.role !== "editor") {
    return res
      .status(403)
      .json({ error: "Editor access is required for this action" });
  }
  next();
};

// Checks that both records exist in the user's org. Sends the 404 itself and
// returns false if either is missing, so the route can just `return`.
async function findEventAndClient(req, res) {
  const { event: eventId, client: clientId } = req.query;
  const orgId = orgIdFor(req);

  // a malformed id can't match anything, so treat it as not found
  // (otherwise Mongoose throws a CastError and the user sees a 500)
  const [event, client] = await Promise.all([
    isValidId(eventId)
      ? events.findOne({ _id: eventId, org: orgId }).select("_id").lean()
      : null,
    isValidId(clientId)
      ? clients.findOne({ _id: clientId, orgs: orgId }).select("_id").lean()
      : null,
  ]);

  if (!event) {
    res.status(404).json({ error: "Event not found" });
    return null;
  }
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return null;
  }
  return { eventId, clientId, orgId };
}

// API endpoint to PUT -> add attendee to event
// PUT /events/register?event=<eventId>&client=<clientId>
router.put("/register", authMiddleWare, requireEditor, async (req, res, next) => {
  try {
    const ids = await findEventAndClient(req, res);
    if (!ids) return;
    const { eventId, clientId, orgId } = ids;

    // One atomic update: it only matches if the client is NOT already in
    // attendees, so two fast clicks can't both add the client.
    const updated = await events.findOneAndUpdate(
      { _id: eventId, org: orgId, attendees: { $ne: clientId } },
      { $addToSet: { attendees: clientId } },
      { new: true }
    );

    if (!updated) {
      return res.status(200).json({ message: "Already registered" });
    }
    res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
});

// API endpoint to PUT -> remove attendee from event
// PUT /events/deregister?event=<eventId>&client=<clientId>
router.put("/deregister", authMiddleWare, requireEditor, async (req, res, next) => {
  try {
    const ids = await findEventAndClient(req, res);
    if (!ids) return;
    const { eventId, clientId, orgId } = ids;

    // only matches if the client IS currently registered
    const updated = await events.findOneAndUpdate(
      { _id: eventId, org: orgId, attendees: clientId },
      { $pull: { attendees: clientId } },
      { new: true }
    );

    if (!updated) {
      return res.status(200).json({ message: "Not registered" });
    }
    res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
});

router.delete(
  '/:id',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    try {
      const eventFilter = withOrg({ _id: req.params.id }, req);
      const event = await events.findOne(eventFilter);
      if (!event) {
        return res.status(404).send('Event not found');
      }
      if (event.attendees.length) {
        return res
          .status(400)
          .send("Event has attendees and can't be deleted.");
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
