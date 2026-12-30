// backend/models/User.js
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const passwordComplexity = require('joi-password-complexity');

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true
    },
    lastName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true
    },

    // Faculty-specific fields
    facultyId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
      // Example: IT001, CS045, MA012
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true
    },
    // Enum removed so admin-created positions save cleanly
    role: {
      type: String,
      required: true,
      trim: true
      // Existing defaults: HOD, Professor, Associate Professor,
      // Assistant Professor Level 1/2/3, Lecturer, Admin
    },
    // Reference to dynamic Position document managed in Admin Console
    position: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Position',
      default: null
    },

    // Contact details
    phone: {
      type: String,
      trim: true
    },

    // Status & soft-deactivation (preserves meeting/chat history)
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    deactivatedAt: {
      type: Date,
      default: null
    },
    deactivatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    // Incremented on password reset / deactivation / role changes to revoke old JWTs
    tokenVersion: {
      type: Number,
      default: 0
    },

    // Permissions
    isAdmin: {
      type: Boolean,
      default: false
    },
    canApproveMeetings: {
      type: Boolean,
      default: false
    },

    // Acting HOD override (independent of permanent position)
    isActingHod: {
      type: Boolean,
      default: false
    },
    actingHodDepartment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null
    },
    actingHodUntil: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

userSchema.index({ department: 1, isActive: 1 });
userSchema.index({ role: 1, isActive: 1 });

// Check whether an Acting HOD override is currently active and unexpired
userSchema.methods.hasActiveActingHod = function () {
  if (this.isActive === false || !this.isActingHod) return false;
  if (!this.actingHodUntil) return true;
  return new Date(this.actingHodUntil) > new Date();
};

// Generate auth token with live privilege flags and tokenVersion
userSchema.methods.generateAuthToken = function () {
  const actingActive = this.hasActiveActingHod();
  const effectiveIsAdmin = Boolean(this.isAdmin || this.role === 'Admin');
  const effectiveCanApprove = Boolean(
    this.isActive !== false &&
      (this.canApproveMeetings ||
        actingActive ||
        this.role === 'HOD' ||
        this.role === 'Admin')
  );
  const departmentId =
    this.department && this.department._id ? this.department._id : this.department;
  const actingDeptId =
    this.actingHodDepartment && this.actingHodDepartment._id
      ? this.actingHodDepartment._id
      : this.actingHodDepartment;

  const token = jwt.sign(
    {
      id: this._id,
      email: this.email,
      role: this.role,
      department: departmentId,
      facultyId: this.facultyId,
      canApproveMeetings: effectiveCanApprove,
      isAdmin: effectiveIsAdmin,
      isActingHod: actingActive,
      actingHodDepartment: actingActive ? actingDeptId : null,
      tokenVersion: this.tokenVersion || 0
    },
    process.env.JWTPRIVATEKEY,
    { expiresIn: '7d' }
  );
  return token;
};

// Sync privilege flags cleanly on save while allowing demotions and deactivation
userSchema.pre('save', function (next) {
  if (this.isActive === false) {
    this.canApproveMeetings = false;
    this.isActingHod = false;
    this.actingHodDepartment = null;
    this.actingHodUntil = null;
    return next();
  }

  if (this.role === 'Admin') {
    this.isAdmin = true;
  }

  if (this.role === 'HOD' || this.role === 'Admin' || this.hasActiveActingHod()) {
    this.canApproveMeetings = true;
  }

  next();
});

const User = mongoose.models.User || mongoose.model('User', userSchema);

// Validation function (preserved for existing signup/validation callers)
const validate = (data) => {
  const schema = Joi.object({
    firstName: Joi.string().trim().required().label('First Name'),
    lastName: Joi.string().trim().required().label('Last Name'),
    email: Joi.string().email().required().label('Email'),
    password: passwordComplexity().required().label('Password'),
    facultyId: Joi.string().trim().required().label('Faculty ID'),
    department: Joi.string().required().label('Department'),
    role: Joi.string().trim().required().label('Role'),
    position: Joi.string().allow('', null).label('Position'),
    phone: Joi.string().allow('', null).label('Phone')
  });
  return schema.validate(data);
};

module.exports = { User, validate };