const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'In Progress', 'Resolved'];

// Which status an incident may move to from its current status.
const TRANSITIONS = {
  Open: ['In Progress'],
  'In Progress': ['Resolved', 'Open'],
  Resolved: ['In Progress'], // reopen
};

const ACTIONS = ['created', 'assigned', 'severity_changed', 'status_changed', 'resolved', 'details_updated'];

module.exports = { SEVERITIES, STATUSES, TRANSITIONS, ACTIONS };
