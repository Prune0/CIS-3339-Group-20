const express = require('express');
const router = express.Router();

const { requireAuth, requireRole } = require('../auth/authMiddleWare');
const { withOrg } = require('../auth/organization');
const { services, events } = require('../models/models');

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const serviceList = await services
      .find(withOrg({}, req))
      .sort({ updatedAt: -1 });
    return res.json(serviceList);
  } catch (error) {
    return next(error);
  }
});

router.get('/id/:id', requireAuth, async (req, res, next) => {
  try {
    const service = await services.findOne(
      withOrg({ _id: req.params.id }, req)
    );
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }
    return res.json(service);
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
    case 'description':
      filter.description = {
        $regex: `${req.query.description}`,
        $options: 'i'
      };
      break;
    default:
      return res.status(400).json({ error: 'invalid searchBy' });
  }

  try {
    return res.json(await services.find(withOrg(filter, req)));
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireAuth, requireRole('editor'), async (req, res, next) => {
  try {
    await services.create({ ...req.body, org: req.user.orgId });
    return res.status(200).send('New service created successfully');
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
      const service = await services.findOneAndUpdate(
        withOrg({ _id: req.params.id }, req),
        update,
        { runValidators: true }
      );
      if (!service) {
        return res.status(404).json({ error: 'Service not found' });
      }
      return res.status(201).send('Service updated successfully');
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
      const serviceFilter = withOrg({ _id: req.params.id }, req);
      const service = await services.findOne(serviceFilter);
      if (!service) {
        return res.status(404).json({ error: 'Service not found' });
      }

      const serviceEvents = await events.find(
        withOrg({ services: req.params.id }, req)
      );
      if (serviceEvents.length) {
        return res
          .status(400)
          .json({
            error: 'Service can not be deleted since it is being used by events.'
          });
      }

      await services.findOneAndDelete(serviceFilter);
      return res.status(200).send('Service deleted successfully');
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;
