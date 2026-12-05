const express = require('express');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const { withOrg } = require('../auth/organization');
const { clients, events } = require('../models/models');

router.get('/', requireAuth, async (req, res, next) => {
  try {
    res.json(await clients.find(withOrg({}, req, 'orgs')));
  } catch (error) {
    next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const client = await clients.findOne(
      withOrg({ _id: req.params.id }, req, 'orgs')
    );
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    return res.json(client);
  } catch (error) {
    return next(error);
  }
});

router.get('/search', requireAuth, async (req, res, next) => {
  const filters = [];
  const options = 'i';

  switch (req.query.searchBy) {
    case 'name':
      if (req.query.firstName) {
        filters.push({
          firstName: { $regex: `.*${req.query.firstName}.*`, $options: options }
        });
      }
      if (req.query.lastName) {
        filters.push({
          lastName: { $regex: `.*${req.query.lastName}.*`, $options: options }
        });
      }
      break;
    case 'number':
      if (req.query.phoneNumber) {
        filters.push({
          'phoneNumber.primary': {
            $regex: `.*${req.query.phoneNumber}.*`,
            $options: options
          }
        });
      }
      break;
    default:
      return res.status(400).json({ error: 'invalid searchBy' });
  }

  try {
    res.json(
      await clients.find(
        withOrg(filters.length ? { $and: filters } : {}, req, 'orgs')
      )
    );
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    const newClient = { ...req.body, orgs: [req.user.orgId] };
    await clients.create(newClient);
    res.status(200).send('New client created successfully');
  } catch (error) {
    next(error);
  }
});

router.put(
  '/update/:id',
  requireAuth,
  requireRole('editor'),
  async (req, res, next) => {
    const update = { ...req.body };
    delete update.org;
    delete update.orgs;
    delete update._id;

    try {
      const client = await clients.findOneAndUpdate(
        withOrg({ _id: req.params.id }, req, 'orgs'),
        update,
        { runValidators: true }
      );
      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }
      return res.status(201).send('Client updated successfully');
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
      const clientFilter = withOrg({ _id: req.params.id }, req, 'orgs');
      const client = await clients.findOne(clientFilter);
      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }

      const registeredEvents = await events.find(
        withOrg({ attendees: req.params.id }, req)
      );
      if (registeredEvents.length) {
        return res
          .status(406)
          .json({
            error: "Client is signed up for events and can't be deleted."
          });
      }

      await clients.findOneAndDelete(clientFilter);
      return res.status(200).send('Client deleted successfully');
    } catch (error) {
      return next(error);
    }
  }
);

router.get('/byzip', requireAuth, async (req, res, next) => {
  try {
    const clientsByZip = await clients.aggregate([
      {
        $match: withOrg(
          { 'address.zip': { $exists: true, $ne: '' } },
          req,
          'orgs'
        )
      },
      {
        $group: {
          _id: '$address.zip',
          count: { $sum: 1 }
        }
      }
    ]);
    return res.json(clientsByZip);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
