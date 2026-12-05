// This file contains API endpoints for interacting with the "events" collection in the MongoDB database
const express = require("express");
const router = express.Router();

const org = process.env.ORG_ID;

// Middleware for authorization. For API calls that require authorization, this middleware checks if the header of API calls have a valid security token. If no security token or invalid security token, then the API call is not made.
const authMiddleWare = require("../auth/authMiddleWare");

// importing data model schemas
const { events, clients } = require("../models/models");

// API endpoint to get all events for org
router.get("/", authMiddleWare, (req, res, next) => {
  events
    .find({ org: org }, (error, data) => {
      if (error) {
        return next(error);
      } else {
        return res.json(data);
      }
    })
    // sort by date descending
    .sort({ date: -1 });
});

// API endpoint to GET single event by ID
router.get("/id/:id", authMiddleWare, (req, res, next) => {
  events.findOne({ _id: req.params.id, org: org }, (error, data) => {
    if (error) {
      return next(error);
    } else if (!data) {
      res.status(400).send("Event not found");
    } else {
      res.json(data);
    }
  });
});

// API endpoint to GET events based on search query
// Ex: '...?name=Food&searchBy=name'
router.get("/search/", authMiddleWare, (req, res, next) => {
  const dbQuery = { org: org };
  switch (req.query.searchBy) {
    case "name":
      dbQuery.name = { $regex: `${req.query.name}`, $options: "i" };
      break;
    case "date":
      dbQuery.date = req.query.eventDate;
      break;
    default:
      return res.status(400).send("invalid searchBy");
  }
  events.find(dbQuery, (error, data) => {
    if (error) {
      return next(error);
    } else {
      res.json(data);
    }
  });
});

// API endpoint to GET events for which a client is signed up
router.get("/client/:id", authMiddleWare, (req, res, next) => {
  events.find({ attendees: req.params.id, org: org }, (error, data) => {
    if (error) {
      return next(error);
    } else {
      res.json(data);
    }
  });
});

// API endpoint to GET events for which a client is not signed up
router.get(
  "/client/:id/not-registered",
  authMiddleWare,
  async (req, res, next) => {
    try {
      const eventsNotRegistered = await events.find({
        attendees: { $nin: [req.params.id] },
        org: org,
      });
      res.json(eventsNotRegistered);
    } catch (error) {
      next(error);
    }
  }
);

// API endpoint to GET attendee details for an event
router.get("/attendees/:id", authMiddleWare, (req, res, next) => {
  events.findById(req.params.id, (error, event) => {
    if (error) {
      return next(error);
    } else {
      if (!event)
        res.status(400).send("Event not found")
      else {
        const attendeeIds = event.attendees.map((attendee) =>
          attendee.toString()
        );
        clients.find({ _id: { $in: attendeeIds } }, (error, clients) => {
          if (error) {
            return next(error);
          } else {
            res.json(clients);
          }
        });
      }
    };
  });
});

// API endpoint to GET all events for a given service
router.get("/service/:id", authMiddleWare, async (req, res, next) => {
  try {
    const eventsWithService = await events
      .find({ services: { $in: [req.params.id] }, org: org })
      .select({ _id: 1, name: 1, date: 1, address: { line1: 1 } })
      .lean();
    res.json(eventsWithService);
  } catch (error) {
    next(error);
  }
});

// API endpoint to POST new event
router.post("/", authMiddleWare, (req, res, next) => {
  const newEvent = req.body;
  newEvent.org = org;
  events.create(newEvent, (error, data) => {
    if (error) {
      return next(error);
    } else {
      res.status(200).send("New event created successfully");
    }
  });
});

// API endpoint to PUT -> update event
router.put("/update/:id", authMiddleWare, (req, res, next) => {
  events.findOneAndUpdate(
    { _id: req.params.id, org: org },
    req.body,
    (error, data) => {
      if (error) {
        return next(error);
      } else {
        res.status(200).send("Event updated successfully");
      }
    }
  );
});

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

// API endpoint to hard DELETE event by ID
router.delete("/:id", authMiddleWare, (req, res, next) => {
  events.findOne({ _id: req.params.id, org: org }, (error, data) => {
    if (error) {
      return next(error);
    } else if (!data) {
      res.status(400).send("Event not found");
    } else {
      // only delete event if no clients are signed up
      if (data.attendees.length === 0) {
        events.findOneAndDelete(
          { _id: req.params.id, org: org },
          (error, data) => {
            if (error) {
              return next(error);
            } else if (!data) {
              res.status(400).send("Event not found");
            } else {
              res.status(200).send("Event deleted successfully");
            }
          }
        );
      } else {
        res.status(400).send("Event has attendees and can't be deleted.");
      }
    }
  });
});

// GET event attendance for the past two months for dashboard
router.get("/attendance", (req, res, next) => {
  const twoMonthsAgo = new Date();
  twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
  events
    .find({ org: org, date: { $gte: twoMonthsAgo } }, (error, data) => {
      if (error) {
        return next(error);
      } else {
        res.json(data);
      }
    })
    .sort({ date: 1 });
});

module.exports = router;
