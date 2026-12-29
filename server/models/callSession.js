const mongoose = require('mongoose');

const callParticipantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: ['invited', 'ringing', 'joined', 'declined', 'left'],
      default: 'ringing'
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    invitedAt: {
      type: Date,
      default: Date.now
    },
    joinedAt: {
      type: Date
    },
    leftAt: {
      type: Date
    }
  },
  { _id: false }
);

const callSessionSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation'
    },
    title: {
      type: String,
      trim: true,
      default: ''
    },
    roomName: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    callType: {
      type: String,
      enum: ['audio', 'video'],
      default: 'video'
    },
    isGroupCall: {
      type: Boolean,
      default: false
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: ['ringing', 'active', 'ended'],
      default: 'ringing',
      index: true
    },
    participants: [callParticipantSchema],
    startedAt: {
      type: Date,
      default: Date.now
    },
    endedAt: {
      type: Date
    }
  },
  { timestamps: true }
);

callSessionSchema.index({ 'participants.user': 1, status: 1, updatedAt: -1 });
callSessionSchema.index({ conversation: 1, status: 1 });

const CallSession = mongoose.model('CallSession', callSessionSchema);
module.exports = { CallSession };