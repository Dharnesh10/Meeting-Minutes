// backend/models/Position.js
const mongoose = require('mongoose');

const positionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      default: ''
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    hierarchyLevel: {
      type: Number,
      default: 50 // Lower number = higher authority (e.g., Admin=1, HOD=10, Acting HOD=15, Prof=30)
    },
    permissions: {
      canApproveMeetings: { type: Boolean, default: false },
      isHodLevel: { type: Boolean, default: false },
      isActingHod: { type: Boolean, default: false },
      isAdmin: { type: Boolean, default: false }
    },
    limitScope: {
      type: String,
      enum: ['department', 'organization'],
      default: 'department'
    },
    maxPerDepartment: {
      type: Number,
      default: null, // null = N/A (unlimited). Used as org limit when limitScope === 'organization'
      min: 1
    },
    isSystem: {
      type: Boolean,
      default: false
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.models.Position || mongoose.model('Position', positionSchema);