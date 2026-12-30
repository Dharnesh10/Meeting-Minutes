// backend/models/Notification.js
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: [
      'meeting_scheduled',
      'meeting_cancelled',
      'meeting_reminder',
      'meeting_approved',
      'meeting_rejected',
      'meeting_updated',
      'task_assigned',
      'task_submitted',
      'task_approved',
      'task_rejected',
      'task_reminder'
    ],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  relatedMeeting: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ScheduledMeeting'
  },
  // Added for Task System
  relatedTask: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task'
  },
  triggeredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  read: {
    type: Boolean,
    default: false,
    index: true
  },
  deleted: {
    type: Boolean,
    default: false
  },
  metadata: {
    meetingTime: Date,
    meetingName: String,
    taskTitle: String,
    action: String
  }
}, {
  timestamps: true
});

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, deleted: 1, createdAt: -1 });

// Extracts IDs and resolves missing/fallback actor names automatically before creation
notificationSchema.statics.createNotification = async function(data) {
  try {
    const payload = { ...data };
    const rawTriggeredBy = payload.triggeredBy;

    if (payload.recipient) {
      payload.recipient = extractUserId(payload.recipient);
    }
    if (payload.triggeredBy) {
      payload.triggeredBy = extractUserId(payload.triggeredBy);
    }

    // Build title/message automatically if caller passed meeting/task context without them
    if ((!payload.title || !payload.message) && payload.type) {
      const schedulerName = await resolveSchedulerName(
        rawTriggeredBy,
        payload.meeting || null,
        payload.type
      );
      const content = getNotificationContent(
        payload.type,
        { meeting: payload.meeting, task: payload.task },
        schedulerName
      );
      payload.title = payload.title || content.title;
      payload.message = payload.message || content.message;
      payload.metadata = { ...content.metadata, ...payload.metadata };
    }

    // Backfill literal "Someone ..." message if triggeredBy can be resolved to a real user
    if (
      typeof payload.message === 'string' &&
      /^Someone\b/.test(payload.message) &&
      (rawTriggeredBy || payload.triggeredBy)
    ) {
      const schedulerName = await resolveSchedulerName(
        rawTriggeredBy,
        payload.meeting || null,
        payload.type
      );
      if (schedulerName !== 'Someone') {
        payload.message = payload.message.replace(/^Someone\b/, schedulerName);
      }
    }

    delete payload.meeting;
    delete payload.task;

    const notification = await this.create(payload);
    return notification;
  } catch (error) {
    console.error('Create notification error:', error);
    throw error;
  }
};

notificationSchema.statics.notifyAttendees = async function(
  meeting,
  type,
  triggeredBy,
  excludeUser = null
) {
  try {
    const resolvedTriggeredById =
      extractUserId(triggeredBy) ||
      (type === 'meeting_scheduled' ? extractUserId(meeting?.createdBy) : null);

    const excludeUserId = excludeUser ? extractUserId(excludeUser) : null;
    const excludeKey = excludeUserId ? excludeUserId.toString() : null;

    const rawAttendees = Array.isArray(meeting?.attendees) ? meeting.attendees : [];
    const uniqueRecipientIds = [];
    const seen = new Set();

    for (const attendee of rawAttendees) {
      const recipientId = extractUserId(attendee?.user ?? attendee);
      if (!recipientId) continue;
      const key = recipientId.toString();
      if (excludeKey && key === excludeKey) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueRecipientIds.push(recipientId);
    }

    if (uniqueRecipientIds.length === 0) {
      return [];
    }

    const schedulerName = await resolveSchedulerName(triggeredBy, meeting, type);
    const content = getNotificationContent(type, { meeting }, schedulerName);

    const notifications = uniqueRecipientIds.map(recipientId => ({
      recipient: recipientId,
      type,
      relatedMeeting: meeting?._id,
      triggeredBy: resolvedTriggeredById,
      ...content
    }));

    return await this.insertMany(notifications);
  } catch (error) {
    console.error('Notify attendees error:', error);
    throw error;
  }
};

// Helper function to safely extract a valid MongoDB ObjectId from various formats
function extractUserId(user) {
  if (!user) return null;
  if (user instanceof mongoose.Types.ObjectId) return user;
  if (typeof user === 'string') {
    const trimmed = user.trim();
    return /^[0-9a-fA-F]{24}$/.test(trimmed) ? trimmed : null;
  }
  if (typeof user === 'object') {
    if (user._id && user._id !== user) return extractUserId(user._id);
    if (user.id && user.id !== user) return extractUserId(user.id);
  }
  return null;
}

function formatUserName(user) {
  if (!user || typeof user !== 'object' || user instanceof mongoose.Types.ObjectId) {
    return '';
  }

  const fullName = [user.firstName, user.lastName]
    .filter(part => typeof part === 'string' && part.trim())
    .map(part => part.trim())
    .join(' ');
  if (fullName) return fullName;

  if (typeof user.name === 'string' && user.name.trim()) {
    return user.name.trim();
  }

  return '';
}

async function fetchUserNameById(userId) {
  const validId = extractUserId(userId);
  if (!validId) return '';

  try {
    const User = mongoose.models.User || mongoose.model('User');
    const userDoc = await User.findById(validId)
      .select('firstName lastName name')
      .lean();
    return formatUserName(userDoc);
  } catch (error) {
    console.error('[Notification] Failed to resolve user name:', error.message);
    return '';
  }
}

async function resolveSchedulerName(triggeredBy, meeting = null, type = '') {
  // 1. Direct lookup if triggeredBy is already populated
  const directName = formatUserName(triggeredBy);
  if (directName) return directName;

  // 2. DB lookup by ID (handles ObjectId, string ID, or JWT payload without name fields)
  const triggeredById = extractUserId(triggeredBy);
  if (triggeredById) {
    const dbName = await fetchUserNameById(triggeredById);
    if (dbName) return dbName;
  }

  // 3. Fallback to meeting.createdBy if triggeredBy is missing (or on meeting_scheduled)
  const canFallbackToCreator =
    Boolean(meeting?.createdBy) &&
    (!triggeredById || type === 'meeting_scheduled');

  if (canFallbackToCreator) {
    const creatorDirectName = formatUserName(meeting.createdBy);
    if (creatorDirectName) return creatorDirectName;

    const creatorDbName = await fetchUserNameById(meeting.createdBy);
    if (creatorDbName) return creatorDbName;
  }

  return 'Someone';
}

function getNotificationContent(type, data = {}, schedulerName = 'Someone') {
  const actorName =
    typeof schedulerName === 'string' && schedulerName.trim()
      ? schedulerName.trim()
      : formatUserName(schedulerName) || 'Someone';

  // Handle both Meeting and Task data contexts
  const meetingName = data.meeting?.meeting_name || data.task?.meetingName || 'Meeting';
  const taskTitle = data.task?.title || 'a task';

  switch (type) {
    case 'meeting_scheduled':
      return {
        title: 'New Meeting Scheduled',
        message: `${actorName} scheduled "${meetingName}"`,
        metadata: { meetingTime: data.meeting?.meeting_datetime, meetingName, action: 'scheduled' }
      };
    case 'meeting_cancelled':
      return {
        title: 'Meeting Cancelled',
        message: `${actorName} cancelled "${meetingName}"`,
        metadata: { meetingName, action: 'cancelled' }
      };
    case 'meeting_approved':
      return {
        title: 'Meeting Approved',
        message: `${actorName} approved "${meetingName}"`,
        metadata: { meetingTime: data.meeting?.meeting_datetime, meetingName, action: 'approved' }
      };
    case 'meeting_rejected':
      return {
        title: 'Meeting Rejected',
        message: `${actorName} rejected "${meetingName}"`,
        metadata: { meetingName, action: 'rejected' }
      };
    case 'meeting_updated':
      return {
        title: 'Meeting Updated',
        message: `${actorName} updated "${meetingName}"`,
        metadata: { meetingTime: data.meeting?.meeting_datetime, meetingName, action: 'updated' }
      };
    case 'meeting_reminder':
      return {
        title: 'Meeting Reminder',
        message: `Reminder: "${meetingName}" is starting soon`,
        metadata: { meetingTime: data.meeting?.meeting_datetime, meetingName, action: 'reminder' }
      };

    // Task Specific Notifications
    case 'task_assigned':
      return {
        title: 'New Task Assigned',
        message: `${actorName} assigned you: "${taskTitle}"`,
        metadata: { taskTitle, meetingName, action: 'assigned' }
      };
    case 'task_submitted':
      return {
        title: 'Task Submitted for Review',
        message: `${actorName} submitted proof for "${taskTitle}"`,
        metadata: { taskTitle, meetingName, action: 'submitted' }
      };
    case 'task_approved':
      return {
        title: 'Task Approved',
        message: `Your task "${taskTitle}" has been approved`,
        metadata: { taskTitle, meetingName, action: 'approved' }
      };
    case 'task_rejected':
      return {
        title: 'Task Rejected',
        message: `Your task "${taskTitle}" was rejected. Please check notes.`,
        metadata: { taskTitle, meetingName, action: 'rejected' }
      };
    case 'task_reminder':
      return {
        title: 'Task Reminder',
        message: `Reminder: Please complete task "${taskTitle}"`,
        metadata: { taskTitle, meetingName, action: 'reminder' }
      };

    default:
      return {
        title: 'Update',
        message: `Notification from ${actorName}`,
        metadata: { action: 'general' }
      };
  }
}

module.exports = mongoose.model('Notification', notificationSchema);