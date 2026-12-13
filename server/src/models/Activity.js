const mongoose = require('mongoose');
const { ACTIONS } = require('./constants');

// History records are write-once: fields are immutable and the API has no update/delete route for them.
const activitySchema = new mongoose.Schema(
  {
    incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true, index: true, immutable: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    action: { type: String, enum: ACTIONS, required: true, immutable: true },
    oldValue: { type: String, default: '', immutable: true },
    newValue: { type: String, default: '', immutable: true },
  },
  { timestamps: { createdAt: 'timestamp', updatedAt: false } }
);

module.exports = mongoose.model('Activity', activitySchema);
