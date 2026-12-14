const Incident = require('../models/Incident');
const Activity = require('../models/Activity');
const User = require('../models/User');
const { TRANSITIONS } = require('../models/constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { logActivities } = require('../utils/activityLogger');
const withTransaction = require('../utils/withTransaction');

const populateOpts = [
  { path: 'createdBy', select: 'name email' },
  { path: 'assignedTo', select: 'name email role' },
];
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sessionFindById = (Model, id, session) =>
  session ? Model.findById(id).session(session) : Model.findById(id);

// POST /api/incidents
exports.createIncident = asyncHandler(async (req, res) => {
  const { title, description, severity, assignedTo } = req.body;

  let assignee = null;
  if (assignedTo) {
    if (req.user.role !== 'Admin') throw new ApiError(403, 'Only an Admin can assign incidents.');
    assignee = await User.findById(assignedTo);
    if (!assignee) throw new ApiError(404, 'The selected assignee does not exist.');
    if (assignee.role !== 'Engineer') throw new ApiError(400, 'Incidents can only be assigned to Engineer users.');
  }
  const incident = await withTransaction(async (session) => {
    const created = await Incident.create(
      [{
        title,
        description,
        severity,
        createdBy: req.user._id,
        assignedTo: assignee ? assignee._id : null,
      }],
      session ? { session } : {}
    ).then((docs) => docs[0]);

    const entries = [{ action: 'created', newValue: `${severity} severity` }];
    if (assignee) entries.push({ action: 'assigned', oldValue: 'Unassigned', newValue: assignee.name });

    try {
      await logActivities(created._id, req.user._id, entries, session);
      return created;
    } catch (err) {
      if (session) throw err;
      await Incident.deleteOne({ _id: created._id });
      throw new ApiError(500, 'The incident could not be saved consistently. Please try again.');
    }
  });
  await incident.populate(populateOpts);
  res.status(201).json({ incident });
});

// GET /api/incidents?status=&severity=&search=&assigned=me&page=&limit=
exports.listIncidents = asyncHandler(async (req, res) => {
  const { status, severity, search, assigned } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (assigned === 'me') filter.assignedTo = req.user._id;
  if (search) {
    const term = { $regex: escapeRegex(search.trim()), $options: 'i' };
    filter.$or = [{ title: term }, { description: term }];
  }

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const [incidents, total] = await Promise.all([
    Incident.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate(populateOpts),
    Incident.countDocuments(filter),
  ]);
  res.json({ incidents, total, page, pages: Math.ceil(total / limit) || 1 });
});

// GET /api/incidents/:id
exports.getIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate(populateOpts);
  if (!incident) throw new ApiError(404, 'Incident not found.');
  res.json({ incident });
});

// PUT /api/incidents/:id
exports.updateIncident = asyncHandler(async (req, res) => {
  const existing = await Incident.findById(req.params.id);
  if (!existing) throw new ApiError(404, 'Incident not found.');

  const isAdmin = req.user.role === 'Admin';
  const isAssignee = existing.assignedTo && existing.assignedTo.equals(req.user._id);
  if (!isAdmin && !isAssignee) {
    throw new ApiError(403, 'Only an Admin or the assigned engineer can update this incident.');
  }

  const { title, description, severity, status, assignedTo, resolutionNotes } = req.body;
  let oldUser = null;
  let newUser = null;

  // Assignment: Admin only and assignees must be Engineers.
  if (assignedTo !== undefined) {
    if (!isAdmin) throw new ApiError(403, 'Only an Admin can assign incidents.');
    const currentId = existing.assignedTo ? String(existing.assignedTo) : null;
    const newId = assignedTo || null;
    if (newId) {
      newUser = await User.findById(newId);
      if (!newUser) throw new ApiError(404, 'The selected assignee does not exist.');
      if (newUser.role !== 'Engineer') {
        throw new ApiError(400, 'Incidents can only be assigned to Engineer users.');
      }
    }
    if (newId !== currentId) {
      oldUser = currentId ? await User.findById(currentId) : null;
    }
  }
  const incident = await withTransaction(async (session) => {
    const live = await sessionFindById(Incident, req.params.id, session);
    if (!live) throw new ApiError(404, 'Incident not found.');

    const liveIsAdmin = req.user.role === 'Admin';
    const liveIsAssignee = live.assignedTo && live.assignedTo.equals(req.user._id);
    if (!liveIsAdmin && !liveIsAssignee) {
      throw new ApiError(403, 'Only an Admin or the assigned engineer can update this incident.');
    }

    const entries = [];
    const previous = live.toObject();

    if (assignedTo !== undefined) {
      const currentId = live.assignedTo ? String(live.assignedTo) : null;
      const newId = assignedTo || null;
      if (newId !== currentId) {
        live.assignedTo = newUser ? newUser._id : null;
        entries.push({
          action: 'assigned',
          oldValue: oldUser ? oldUser.name : 'Unassigned',
          newValue: newUser ? newUser.name : 'Unassigned',
        });
      }
    }

    if (title !== undefined && title !== live.title) {
      entries.push({ action: 'details_updated', newValue: 'title' });
      live.title = title;
    }
    if (description !== undefined && description !== live.description) {
      entries.push({ action: 'details_updated', newValue: 'description' });
      live.description = description;
    }
    if (resolutionNotes !== undefined && resolutionNotes !== live.resolutionNotes) {
      entries.push({ action: 'details_updated', newValue: 'resolution notes' });
      live.resolutionNotes = resolutionNotes;
    }

    if (severity !== undefined && severity !== live.severity) {
      entries.push({ action: 'severity_changed', oldValue: live.severity, newValue: severity });
      live.severity = severity;
    }

    // Status: only allowed transitions, and resolving needs notes.
    if (status !== undefined && status !== live.status) {
      const allowed = TRANSITIONS[live.status];
      if (!allowed.includes(status)) {
        throw new ApiError(
          400,
          `Cannot move an incident from "${live.status}" to "${status}". Allowed: ${allowed.join(', ')}.`
        );
      }
      if (status === 'Resolved' && !(live.resolutionNotes || '').trim()) {
        throw new ApiError(400, 'Resolution notes are required to resolve an incident.');
      }

      entries.push({
        action: status === 'Resolved' ? 'resolved' : 'status_changed',
        oldValue: live.status,
        newValue: status,
      });
      live.status = status;

      if (live.status === 'In Progress' && previous.status === 'Resolved') {
        live.resolutionNotes = '';
      }
    }

    await live.save(session ? { session } : {});
    try {
      await logActivities(live._id, req.user._id, entries, session);
    } catch (err) {
      if (session) throw err;

      await Incident.updateOne(
        { _id: live._id },
        {
          $set: {
            title: previous.title,
            description: previous.description,
            severity: previous.severity,
            status: previous.status,
            assignedTo: previous.assignedTo,
            resolutionNotes: previous.resolutionNotes,
          },
        }
      );
      throw new ApiError(500, 'The incident change could not be saved consistently. Please try again.');
    }
    return live;
  });
  await incident.populate(populateOpts);
  res.json({ incident });
});

// DELETE /api/incidents/:id  (Admin only, also removes the incident's history)
exports.deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) throw new ApiError(404, 'Incident not found.');

  await withTransaction(async (session) => {
    await Activity.deleteMany(
      { incident: incident._id },
      session ? { session } : {}
    );
    await Incident.deleteOne(
      { _id: incident._id },
      session ? { session } : {}
    );
  });

  res.json({ message: 'Incident and its activity history were deleted.' });
});

// GET /api/incidents/:id/activities  (read-only)
exports.getActivities = asyncHandler(async (req, res) => {
  const exists = await Incident.exists({ _id: req.params.id });
  if (!exists) throw new ApiError(404, 'Incident not found.');
  const activities = await Activity.find({ incident: req.params.id })
    .sort({ timestamp: -1, _id: -1 })
    .populate('user', 'name role');
  res.json({ activities });
});
