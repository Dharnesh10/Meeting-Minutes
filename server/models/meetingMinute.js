const mongoose = require('mongoose');

const meetingMinuteSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ScheduledMeeting',
      required: true
    },
    content: {
      type: String,
      required: true,
      trim: true
    },
    source: {
      type: String,
      enum: ['scribe', 'livekit_stt'],
      default: 'scribe',
      index: true
    },
    speakerName: {
      type: String,
      trim: true,
      default: ''
    },
    speakerIdentity: {
      type: String,
      trim: true,
      default: ''
    },
    segmentId: {
      type: String,
      trim: true,
      default: ''
    },
    isFinal: {
      type: Boolean,
      default: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    isScribe: {
      type: Boolean,
      default: false
    },
    order: {
      type: Number,
      default: 0
    },
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: {
      type: Date
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

meetingMinuteSchema.index({ meeting: 1, source: 1, createdAt: 1 });
meetingMinuteSchema.index({ meeting: 1, isDeleted: 1 });

const MeetingMinute = mongoose.model('MeetingMinute', meetingMinuteSchema);

module.exports = { MeetingMinute };