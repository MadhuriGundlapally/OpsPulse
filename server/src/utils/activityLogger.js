const Activity = require('../models/Activity');

// Writes one or more history entries in the caller's transaction when one is available.
async function logActivities(incidentId, userId, entries, session = null) {
  if (!entries.length) return true;
  await Activity.insertMany(
    entries.map((e) => ({
      incident: incidentId,
      user: userId,
      action: e.action,
      oldValue: e.oldValue || '',
      newValue: e.newValue || '',
    })),
    session ? { session } : {}
  );
  return true;
}

module.exports = { logActivities };
