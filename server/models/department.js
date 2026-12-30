// backend/models/Department.js
const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
      // Examples: IT, CS, CB, MA, PH
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      default: function () {
        return this.name;
      }
      // Examples: Information Technology, Computer Science, etc.
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    hod: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    actingHod: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    actingHodUntil: {
      type: Date,
      default: null
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  { timestamps: true }
);

// Fallback so creating a department with only { name, code } never fails validation
departmentSchema.pre('validate', function (next) {
  if ((!this.fullName || !this.fullName.trim()) && this.name) {
    this.fullName = this.name.trim();
  }
  next();
});

// Check whether the department currently has an unexpired Acting HOD
departmentSchema.methods.hasActiveActingHod = function () {
  if (!this.actingHod) return false;
  if (!this.actingHodUntil) return true;
  return new Date(this.actingHodUntil) > new Date();
};

const Department =
  mongoose.models.Department || mongoose.model('Department', departmentSchema);

module.exports = { Department };