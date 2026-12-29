const mongoose = require('mongoose');

const reactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    emoji: {
      type: String,
      required: true,
      trim: true
    }
  },
  { _id: false }
);

const callInfoSchema = new mongoose.Schema(
  {
    callId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CallSession',
      required: true
    },
    callType: {
      type: String,
      enum: ['audio', 'video'],
      default: 'video'
    },
    roomName: {
      type: String,
      required: true,
      trim: true
    },
    title: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { _id: false }
);

const messageMetaSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true
    },
    message: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      required: true,
      unique: true,
      index: true
    },
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null
    },
    hadReply: {
      type: Boolean,
      default: false
    },
    editedAt: {
      type: Date,
      default: null
    },
    reactions: [reactionSchema],
    callInfo: {
      type: callInfoSchema,
      default: undefined
    }
  },
  { timestamps: true }
);

const MessageMeta = mongoose.model('MessageMeta', messageMetaSchema);
module.exports = { MessageMeta };