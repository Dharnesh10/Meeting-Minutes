const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      default: ''
    },
    isGroup: {
      type: Boolean,
      default: false
    },
    isSelf: {
      type: Boolean,
      default: false
    },
    // Leave unset (undefined) on direct and group chats so the sparse unique index skips them
    selfUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      }
    ],
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message'
    }
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ selfUser: 1 }, { unique: true, sparse: true });

const Conversation = mongoose.model('Conversation', conversationSchema);
module.exports = { Conversation };