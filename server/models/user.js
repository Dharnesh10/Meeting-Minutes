// backend/models/User.js
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const passwordComplexity = require('joi-password-complexity');

const PRESENCE_VALUES = [
  'available',
  'busy',
  'dnd',
  'brb',
  'away',
  'offline'
];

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
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true
    },
    role: {
      type: String,
      required: true,
      trim: true
    },
    position: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Position',
      default: null
    },

    // Editable profile & contact details
    personalEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: ''
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    dob: {
      type: Date,
      default: null
    },

    // Microsoft Teams-style presence & activity
    presence: {
      type: String,
      enum: PRESENCE_VALUES,
      default: 'available'
    },
    preferredPresence: {
      type: String,
      enum: ['available', 'dnd', 'away', 'offline'],
      default: 'available'
    },
    statusMessage: {
      type: String,
      trim: true,
      maxlength: 140,
      default: ''
    },
    inCall: {
      type: Boolean,
      default: false
    },
    lastSeen: {
      type: Date,
      default: Date.now
    },

    // Status & soft-deactivation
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

    tokenVersion: {
      type: Number,
      default: 0
    },
    isAdmin: {
      type: Boolean,
      default: false
    },
    canApproveMeetings: {
      type: Boolean,
      default: false
    },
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

userSchema.methods.hasActiveActingHod = function () {
  if (this.isActive === false || !this.isActingHod) return false;
  if (!this.actingHodUntil) return true;
  return new Date(this.actingHodUntil) > new Date();
};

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

  return jwt.sign(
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
};

userSchema.pre('save', function () {
  if (this.isActive === false) {
    this.canApproveMeetings = false;
    this.isActingHod = false;
    this.actingHodDepartment = null;
    this.actingHodUntil = null;
    return;
  }

  if (this.role === 'Admin') {
    this.isAdmin = true;
  }

  if (this.role === 'HOD' || this.role === 'Admin' || this.hasActiveActingHod()) {
    this.canApproveMeetings = true;
  }
});

const User = mongoose.models.User || mongoose.model('User', userSchema);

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
    phone: Joi.string().allow('', null).label('Phone'),
    personalEmail: Joi.string().email().allow('', null).label('Personal Email'),
    dob: Joi.date().allow('', null).label('Date of Birth')
  });
  return schema.validate(data);
};

module.exports = { User, validate, PRESENCE_VALUES };