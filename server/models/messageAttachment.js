const mongoose = require('mongoose');

const messageAttachmentSchema = new mongoose.Schema(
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
      index: true
    },
    originalName: {
      type: String,
      required: true,
      trim: true
    },
    mimeType: {
      type: String,
      default: 'application/octet-stream'
    },
    size: {
      type: Number,
      required: true
    },
    category: {
      type: String,
      enum: ['image', 'audio', 'file'],
      default: 'file'
    },
    // Optional duration in seconds for recorded voice notes
    duration: {
      type: Number
    },
    data: {
      type: Buffer,
      required: true
    }
  },
  { timestamps: true }
);

const MessageAttachment = mongoose.model('MessageAttachment', messageAttachmentSchema);
module.exports = { MessageAttachment };