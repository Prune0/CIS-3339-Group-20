const mongoose = require('mongoose');

function withOrg(filter, req, field = 'org') {
  return {
    ...filter,
    [field]: new mongoose.Types.ObjectId(req.user.orgId)
  };
}

module.exports = { withOrg };
