const mongoose = require('mongoose');
const { SEVERITIES, STATUSES } = require('./constants');

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: 3, maxlength: 120 },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    severity: { type: String, enum: SEVERITIES, required: [true, 'Severity is required'] },
    status: { type: String, enum: STATUSES, default: 'Open' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolutionNotes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Short display id built from the MongoDB _id, e.g. INC-3F9A1C
incidentSchema.virtual('shortId').get(function () {
  return 'INC-' + this._id.toString().slice(-6).toUpperCase();
});

incidentSchema.index({ status: 1, severity: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
