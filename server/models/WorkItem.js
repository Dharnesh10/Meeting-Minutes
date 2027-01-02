// server/models/WorkItem.js
const mongoose = require('mongoose');

const workItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'completed'],
      default: 'todo'
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    dueDate: { type: Date, default: null },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

workItemSchema.index({ department: 1, status: 1 });
workItemSchema.index({ owner: 1 });

module.exports = mongoose.model('WorkItem', workItemSchema);