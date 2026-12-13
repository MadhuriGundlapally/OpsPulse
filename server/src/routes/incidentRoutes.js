const router = require('express').Router();
const { body, param, query } = require('express-validator');
const c = require('../controllers/incidentController');
const { protect, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { SEVERITIES, STATUSES } = require('../models/constants');

const idParam = param('id').isMongoId().withMessage('Invalid incident id');

const listRules = [
  query('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  query('severity').optional().isIn(SEVERITIES).withMessage(`Severity must be one of: ${SEVERITIES.join(', ')}`),
];

const createRules = [
  body('title').trim().isLength({ min: 3, max: 120 }).withMessage('Title must be 3-120 characters'),
  body('description').trim().isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters'),
  body('severity').isIn(SEVERITIES).withMessage(`Severity must be one of: ${SEVERITIES.join(', ')}`),
  body('assignedTo').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid assignee id'),
];

const updateRules = [
  idParam,
  body('title').optional().trim().isLength({ min: 3, max: 120 }).withMessage('Title must be 3-120 characters'),
  body('description').optional().trim().isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters'),
  body('severity').optional().isIn(SEVERITIES).withMessage(`Severity must be one of: ${SEVERITIES.join(', ')}`),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('assignedTo').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid assignee id'),
  body('resolutionNotes').optional().trim().isLength({ max: 1000 }).withMessage('Resolution notes can be at most 1000 characters'),
];

router.use(protect);

router.route('/').get(listRules, validate, c.listIncidents).post(createRules, validate, c.createIncident);

router
  .route('/:id')
  .get(idParam, validate, c.getIncident)
  .put(updateRules, validate, c.updateIncident)
  .delete(requireRole('Admin'), idParam, validate, c.deleteIncident);

// History is read-only: there is deliberately no PUT/DELETE route for activities.
router.get('/:id/activities', idParam, validate, c.getActivities);

module.exports = router;
