// backend/models/AppSetting.js
const mongoose = require('mongoose');

const appSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'global',
      unique: true
    },
    allowPublicSignup: {
      type: Boolean,
      default: false
    },
    defaultTaskMaxDays: {
      type: Number,
      default: 30,
      min: 1,
      max: 365
    },
    autoCancelOvertimeEnabled: {
      type: Boolean,
      default: true
    },
    overtimeGraceMinutes: {
      type: Number,
      default: 30,
      min: 5,
      max: 240
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

appSettingSchema.statics.getSingleton = async function () {
  let doc = await this.findOne({ key: 'global' });
  if (!doc) {
    doc = await this.create({ key: 'global' });
  }
  return doc;
};

module.exports = mongoose.models.AppSetting || mongoose.model('AppSetting', appSettingSchema);