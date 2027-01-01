const router = require('express').Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const { ScheduledMeeting } = require('../models/scheduledMeeting');
const { MeetingMinute } = require('../models/meetingMinute');
const { CallSession } = require('../models/callSession');
const { User } = require('../models/user');
const { Department } = require('../models/department');
const { Venue } = require('../models/venue');
const Notification = require('../models/notification');
const { generateDualMeetingSummaries } = require('../services/aiMeetingSummarizer');

function buildMeetingRoomName(meetingId) {
  const hash = crypto.createHash('sha1').update(String(meetingId)).digest('hex').slice(0, 8);
  const nonce = `${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
  return `mf-meet-${String(meetingId).slice(-10)}-${hash}-${nonce}`;
}

async function runAndSaveAiSummaries(meetingId) {
  try {
    const meeting = await ScheduledMeeting.findById(meetingId);
    if (!meeting) return null;

    meeting.aiSummaries = {
      ...(meeting.aiSummaries || {}),
      status: 'processing',
      error: ''
    };
    await meeting.save();

    const [scribeMinutes, transcriptEntries] = await Promise.all([
      MeetingMinute.find({ meeting: meetingId, isDeleted: false, source: { $in: ['scribe', null] } })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      MeetingMinute.find({ meeting: meetingId, isDeleted: false, source: 'livekit_stt' })
        .sort({ createdAt: 1 })
        .lean()
    ]);

    const { scribeSummary, transcriptSummary } = await generateDualMeetingSummaries({
      meeting,
      scribeMinutes,
      transcriptEntries
    });

    meeting.aiSummaries = {
      status: 'completed',
      error: '',
      scribeSummary,
      transcriptSummary
    };
    await meeting.save();
    return meeting.aiSummaries;
  } catch (err) {
    console.error('[AI SUMMARY ERROR]:', err.message);
    await ScheduledMeeting.findByIdAndUpdate(meetingId, {
      $set: { 'aiSummaries.status': 'failed', 'aiSummaries.error': err.message || 'Summarization failed' }
    });
    return null;
  }
}

// Generate unique meeting ID
async function generateUniqueMeetingId() {
  let meetingid;
  let exists = true;

  while (exists) {
    meetingid = Math.floor(100000 + Math.random() * 900000);
    const existing = await ScheduledMeeting.findOne({ meetingid });
    exists = !!existing;
  }

  return meetingid;
}

// Check if users have conflicting meetings
async function checkUserAvailability(userIds, meetingStart, meetingEnd, excludeMeetingId = null) {
  const conflicts = [];

  for (const userId of userIds) {
    const query = {
      status: { $in: ['pending_approval', 'approved'] },
      $and: [
        {
          $or: [
            { createdBy: userId },
            { 'attendees.user': userId }
          ]
        },
        {
          $or: [
            { meeting_datetime: { $gte: meetingStart, $lt: meetingEnd } },
            { meeting_end_datetime: { $gt: meetingStart, $lte: meetingEnd } },
            { meeting_datetime: { $lte: meetingStart }, meeting_end_datetime: { $gte: meetingEnd } }
          ]
        }
      ]
    };

    if (excludeMeetingId) {
      query._id = { $ne: excludeMeetingId };
    }

    const conflictingMeetings = await ScheduledMeeting.find(query)
      .populate('createdBy', 'firstName lastName email facultyId')
      .populate('attendees.user', 'firstName lastName email facultyId')
      .select('meeting_name meeting_datetime meeting_end_datetime meetingid createdBy');

    if (conflictingMeetings.length > 0) {
      const user = await User.findById(userId).select('firstName lastName email facultyId');
      conflicts.push({
        user: {
          _id: user._id,
          name: `${user.firstName} ${user.lastName}`,
          email: user.email,
          facultyId: user.facultyId
        },
        conflictingMeetings: conflictingMeetings.map((m) => ({
          meetingId: m.meetingid,
          name: m.meeting_name,
          startTime: m.meeting_datetime,
          endTime: m.meeting_end_datetime,
          host: `${m.createdBy.firstName} ${m.createdBy.lastName}`
        }))
      });
    }
  }

  return conflicts;
}

// Pending approval count for HODs
router.get('/pending-count', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user?.canApproveMeetings) {
      return res.status(200).send({ count: 0 });
    }

    const now = new Date();
    const count = await ScheduledMeeting.countDocuments({
      status: 'pending_approval',
      approver: req.user.id,
      meeting_datetime: { $gt: now }
    });

    res.status(200).send({ count });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Rejected and cancelled meetings
router.get('/rejected-cancelled', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('department');
    const meetings = await ScheduledMeeting.find({
      $or: [
        { createdBy: req.user.id },
        { 'attendees.user': req.user.id },
        ...(user?.department?._id ? [{ departments: user.department._id }] : [])
      ],
      status: { $in: ['rejected', 'cancelled'] }
    })
      .populate('createdBy', 'firstName lastName email facultyId')
      .populate('venue', 'name code')
      .populate('attendees.user', 'firstName lastName email facultyId')
      .populate('departments', 'name code')
      .populate('approver', 'firstName lastName email')
      .populate('cancelledBy', 'firstName lastName email')
      .sort({ updatedAt: -1 });

    res.status(200).send(meetings);
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Search users for meeting invitations
router.get('/search/users', authMiddleware, async (req, res) => {
  try {
    const { query } = req.query;
    if (!query || query.length < 2) {
      return res.status(400).send({ message: 'Search query must be at least 2 characters' });
    }

    const users = await User.find({
      isActive: true,
      $or: [
        { firstName: { $regex: query, $options: 'i' } },
        { lastName: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
        { facultyId: { $regex: query, $options: 'i' } }
      ]
    })
      .populate('department', 'name code')
      .select('firstName lastName email facultyId department role')
      .limit(10);

    res.status(200).send(users);
  } catch (err) {
    console.error('User search error:', err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Conflict check endpoint
router.post('/search/check-conflicts', authMiddleware, async (req, res) => {
  try {
    const { userIds, meetingStart, meetingEnd, excludeMeetingId } = req.body;
    if (!userIds || !meetingStart || !meetingEnd) {
      return res.status(400).send({ message: 'User IDs and meeting times are required' });
    }

    const start = new Date(meetingStart);
    const end = new Date(meetingEnd);
    const conflicts = {};

    for (const userId of userIds) {
      const query = {
        status: { $in: ['pending_approval', 'approved'] },
        $and: [
          {
            $or: [
              { createdBy: userId },
              { 'attendees.user': userId }
            ]
          },
          {
            $or: [
              { meeting_datetime: { $gte: start, $lt: end } },
              { meeting_end_datetime: { $gt: start, $lte: end } },
              { meeting_datetime: { $lte: start }, meeting_end_datetime: { $gte: end } }
            ]
          }
        ]
      };

      if (excludeMeetingId) query._id = { $ne: excludeMeetingId };

      const userConflicts = await ScheduledMeeting.find(query)
        .select('meeting_name meetingid meeting_datetime')
        .limit(1);

      if (userConflicts.length > 0) {
        conflicts[userId] = {
          hasConflict: true,
          meetingName: userConflicts[0].meeting_name,
          meetingId: userConflicts[0].meetingid,
          meetingTime: userConflicts[0].meeting_datetime
        };
      } else {
        conflicts[userId] = { hasConflict: false };
      }
    }

    res.status(200).send(conflicts);
  } catch (err) {
    console.error('Conflict check error:', err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Get all meetings
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status, role, filter } = req.query;
    const user = await User.findById(req.user.id).populate('department');
    const now = new Date();

    let query = {};

    if (role === 'created') {
      query.createdBy = req.user.id;
    } else if (role === 'attending') {
      query['attendees.user'] = req.user.id;
    } else if (role === 'pending_approval' && user?.canApproveMeetings) {
      query.status = 'pending_approval';
      query.approver = req.user.id;
      query.meeting_datetime = { $gt: now };
    } else if (role === 'department' && user?.department?._id) {
      query.departments = user.department._id;
    } else {
      query.$or = [
        { createdBy: req.user.id },
        { 'attendees.user': req.user.id },
        ...(user?.department?._id ? [{ departments: user.department._id }] : [])
      ];
    }

    if (status) {
      query.status = status;
      if (status === 'approved') {
        query.meeting_datetime = { $gt: now };
      }
    } else {
      query.status = { $nin: ['rejected', 'cancelled'] };
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { status: { $ne: 'pending_approval' } },
          { meeting_datetime: { $gt: now } }
        ]
      });
    }

    if (filter) {
      switch (filter) {
        case 'created':
          query.createdBy = req.user.id;
          break;
        case 'department':
          if (user?.department?._id) query.departments = user.department._id;
          break;
        case 'followup':
          query.isFollowup = true;
          break;
        case 'high_priority':
          query.priority = { $in: ['high', 'urgent'] };
          break;
        case 'this_week': {
          const today = new Date();
          const weekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
          query.meeting_datetime = { $gte: today, $lte: weekFromNow };
          break;
        }
        default:
          break;
      }
    }

    const meetings = await ScheduledMeeting.find(query)
      .populate('createdBy', 'firstName lastName email facultyId role')
      .populate('venue', 'name code capacity')
      .populate('attendees.user', 'firstName lastName email facultyId department role')
      .populate('departments', 'name code')
      .populate('approver', 'firstName lastName email role')
      .populate('parentMeeting', 'meeting_name meetingid')
      .populate('currentScribe', 'firstName lastName email')
      .sort({ meeting_datetime: 1 });

    res.status(200).send(meetings);
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Get single meeting
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email facultyId role department')
      .populate('venue', 'name code capacity facilities floor building')
      .populate('attendees.user', 'firstName lastName email facultyId department role')
      .populate('departments', 'name code fullName')
      .populate('approver', 'firstName lastName email role')
      .populate('currentScribe', 'firstName lastName email facultyId')
      .populate('parentMeeting', 'meeting_name meetingid meeting_datetime')
      .populate('followupMeetings', 'meeting_name meetingid meeting_datetime status')
      .populate('actionItems.assignedTo', 'firstName lastName email')
      .populate('decisions.madeBy', 'firstName lastName email')
      .populate('completedBy', 'firstName lastName email')
      .populate('cancelledBy', 'firstName lastName email');

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    res.status(200).send(meeting);
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Create scheduled meeting (online default; venue required only when offline)
router.post('/', authMiddleware, async (req, res) => {
  try {
    const {
      meeting_name,
      meeting_description,
      meeting_date,
      meeting_time,
      meeting_duration,
      meetingMode = 'online',
      venue = null,
      attendees,
      departments,
      agenda,
      meetingType,
      priority,
      isFollowup,
      parentMeetingId
    } = req.body;

    const normalizedMode = meetingMode === 'offline' ? 'offline' : 'online';

    if (!meeting_name || !meeting_date || !meeting_time) {
      return res.status(400).send({ message: 'Required fields are missing' });
    }
    if (normalizedMode === 'offline' && !venue) {
      return res.status(400).send({ message: 'Venue is required for offline meetings' });
    }

    const user = await User.findById(req.user.id).populate('department');
    const meeting_datetime = new Date(`${meeting_date}T${meeting_time}:00+05:30`);

    if (meeting_datetime < new Date()) {
      return res.status(400).send({ message: 'Meeting date/time must be in the future' });
    }

    const duration = meeting_duration || 60;
    const meeting_end_datetime = new Date(meeting_datetime.getTime() + duration * 60000);

    // Build full attendee set first so offline venue capacity checks have the exact count
    const allAttendeeIds = new Set();
    if (attendees && attendees.length > 0) {
      attendees.forEach((id) => allAttendeeIds.add(id.toString()));
    }
    if (departments && departments.length > 0) {
      for (const deptId of departments) {
        const deptUsers = await User.find({ department: deptId, isActive: true }).select('_id');
        deptUsers.forEach((u) => allAttendeeIds.add(u._id.toString()));
      }
    }

    if (normalizedMode === 'offline' && venue) {
      const venueDoc = await Venue.findById(venue).select('name code capacity');
      if (!venueDoc) {
        return res.status(404).send({ message: 'Selected venue not found' });
      }

      const totalParticipants = allAttendeeIds.size;
      if (Number(venueDoc.capacity) > 0 && totalParticipants > Number(venueDoc.capacity)) {
        return res.status(400).send({
          message: `Selected venue "${venueDoc.name}" has a capacity of ${venueDoc.capacity}, which is not enough for ${totalParticipants} participant(s). Please choose a larger venue or switch to Online mode.`
        });
      }

      const activeInVenue = await ScheduledMeeting.findOne({
        venue,
        meetingMode: 'offline',
        meetingStarted: true,
        meetingEnded: { $ne: true },
        status: 'approved'
      }).select('meeting_name meeting_host_name');

      if (activeInVenue) {
        return res.status(400).send({
          message: `Venue "${venueDoc.name}" is currently occupied by an active meeting: "${activeInVenue.meeting_name}". Please select another venue.`
        });
      }

      const venueConflicts = await ScheduledMeeting.find({
        venue,
        meetingMode: 'offline',
        status: { $in: ['pending_approval', 'approved'] },
        $or: [
          { meeting_datetime: { $gte: meeting_datetime, $lt: meeting_end_datetime } },
          { meeting_end_datetime: { $gt: meeting_datetime, $lte: meeting_end_datetime } },
          { meeting_datetime: { $lte: meeting_datetime }, meeting_end_datetime: { $gte: meeting_end_datetime } }
        ]
      });

      if (venueConflicts.length > 0) {
        return res.status(400).send({
          message: 'Venue is not available for the selected time slot',
          conflicts: venueConflicts
        });
      }
    }

    const creatorConflicts = await checkUserAvailability(
      [req.user.id],
      meeting_datetime,
      meeting_end_datetime
    );

    if (creatorConflicts.length > 0) {
      return res.status(400).send({
        message: 'You cannot create this meeting because you have a conflicting meeting at this time!',
        conflictType: 'creator',
        conflicts: creatorConflicts[0].conflictingMeetings
      });
    }

    const attendeeConflicts = await checkUserAvailability(
      Array.from(allAttendeeIds),
      meeting_datetime,
      meeting_end_datetime
    );

    if (attendeeConflicts.length > 0) {
      return res.status(400).send({
        message: 'Some attendees have conflicting meetings at this time',
        conflictType: 'attendees',
        conflicts: attendeeConflicts
      });
    }

    const formattedAttendees = Array.from(allAttendeeIds).map((userId) => ({
      user: userId,
      responseStatus: 'pending'
    }));

    if (formattedAttendees.length === 0) {
      return res.status(400).send({ message: 'At least one attendee is required to create a meeting' });
    }

    const department = await Department.findById(user.department._id);
    let approver = null;
    let status = 'approved';

    if (user.role !== 'HOD' && user.role !== 'Admin') {
      if (!department?.hod) {
        return res.status(400).send({ message: 'No HOD assigned to your department. Please contact admin.' });
      }
      approver = department.hod;
      status = 'pending_approval';
    }

    const meetingid = await generateUniqueMeetingId();

    const meeting = new ScheduledMeeting({
      meeting_name,
      meeting_description,
      meetingMode: normalizedMode,
      meeting_host_name: `${user.firstName} ${user.lastName}`,
      createdBy: req.user.id,
      meeting_datetime,
      meeting_duration: duration,
      meeting_end_datetime,
      venue: normalizedMode === 'offline' ? venue : null,
      attendees: formattedAttendees,
      departments: departments || [],
      agenda: agenda || [],
      meetingid,
      status,
      approver,
      meetingType: meetingType || 'internal',
      priority: priority || 'medium',
      isFollowup: isFollowup || false,
      parentMeeting: parentMeetingId || null
    });

    await meeting.save();

    if (isFollowup && parentMeetingId) {
      await ScheduledMeeting.findByIdAndUpdate(parentMeetingId, {
        $push: { followupMeetings: meeting._id },
        meeting_followup: true
      });
    }

    await meeting.populate('createdBy', 'firstName lastName email');
    await meeting.populate('venue', 'name code');
    await meeting.populate('attendees.user', 'firstName lastName email');
    await meeting.populate('departments', 'name code');
    await meeting.populate('approver', 'firstName lastName email');

    try {
      await Notification.notifyAttendees(meeting, 'meeting_scheduled', req.user, req.user.id);
    } catch (notifError) {
      console.error('Failed to send notifications:', notifError);
    }

    return res.status(201).send({
      message: status === 'pending_approval'
        ? 'Meeting created and sent for approval'
        : 'Meeting created successfully',
      meeting,
      requiresApproval: status === 'pending_approval',
      totalAttendees: formattedAttendees.length,
      isFollowup: isFollowup || false
    });
  } catch (error) {
    console.error('Create meeting error:', error);
    return res.status(500).send({ message: error.message || 'Failed to create meeting' });
  }
});

// Complete a meeting + trigger dual AI summarization
router.post('/:id/complete', authMiddleware, async (req, res) => {
  try {
    const { completionNotes, rating, feedback } = req.body;
    const meeting = await ScheduledMeeting.findById(req.params.id);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });

    const user = await User.findById(req.user.id);
    const isCreator = meeting.createdBy.toString() === req.user.id;
    if (!isCreator && !user?.canApproveMeetings) {
      return res.status(403).send({ message: 'Only the creator or HOD can complete meetings' });
    }
    if (meeting.status === 'cancelled') {
      return res.status(400).send({ message: 'Cannot complete a cancelled meeting' });
    }

    meeting.status = 'completed';
    meeting.meetingEnded = true;
    meeting.meetingEndedAt = new Date();
    meeting.completionNotes = completionNotes;
    meeting.completedBy = req.user.id;
    if (rating) meeting.rating = rating;
    if (feedback) meeting.feedback = feedback;

    if (meeting.liveCall?.callSessionId) {
      await CallSession.updateOne(
        { _id: meeting.liveCall.callSessionId },
        { $set: { status: 'ended', endedAt: new Date() } }
      );
      meeting.liveCall.endedAt = new Date();
    }

    await meeting.save();

    const aiSummaries = await runAndSaveAiSummaries(meeting._id);

    res.status(200).send({
      message: 'Meeting completed successfully',
      meeting,
      aiSummaries
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Update meeting
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.id);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });

    const isCreator = meeting.createdBy.toString() === req.user.id;
    const user = await User.findById(req.user.id);
    if (!isCreator && !user?.canApproveMeetings) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const {
      meeting_name,
      meeting_description,
      meeting_date,
      meeting_time,
      meeting_duration,
      meetingMode,
      venue,
      attendees,
      departments,
      agenda,
      priority,
      meetingType
    } = req.body;

    if (meeting_name) meeting.meeting_name = meeting_name;
    if (meeting_description !== undefined) meeting.meeting_description = meeting_description;
    if (priority) meeting.priority = priority;
    if (meetingType) meeting.meetingType = meetingType;
    if (agenda) meeting.agenda = agenda;
    if (departments) meeting.departments = departments;

    if (meetingMode === 'online' || meetingMode === 'offline') {
      meeting.meetingMode = meetingMode;
    }

    let meeting_datetime = meeting.meeting_datetime;
    if (meeting_date && meeting_time) {
      meeting_datetime = new Date(`${meeting_date}T${meeting_time}:00+05:30`);
      meeting.meeting_datetime = meeting_datetime;
    }
    if (meeting_duration) meeting.meeting_duration = meeting_duration;

    const meeting_end_datetime = new Date(
      meeting_datetime.getTime() + meeting.meeting_duration * 60000
    );
    meeting.meeting_end_datetime = meeting_end_datetime;

    const allAttendeeIds = new Set();
    const finalAttendees = attendees || meeting.attendees.map((a) => a.user.toString());
    finalAttendees.forEach((id) => allAttendeeIds.add(id.toString()));

    const finalDepartments = departments || meeting.departments;
    if (finalDepartments && finalDepartments.length > 0) {
      for (const deptId of finalDepartments) {
        const deptUsers = await User.find({ department: deptId, isActive: true }).select('_id');
        deptUsers.forEach((u) => allAttendeeIds.add(u._id.toString()));
      }
    }

    if (meeting.meetingMode === 'online') {
      meeting.venue = null;
    } else {
      const venueToCheck = venue || meeting.venue;
      if (!venueToCheck) {
        return res.status(400).send({ message: 'Venue is required for offline meetings' });
      }

      const venueDoc = await Venue.findById(venueToCheck).select('name code capacity');
      if (!venueDoc) {
        return res.status(404).send({ message: 'Selected venue not found' });
      }

      const totalParticipants = allAttendeeIds.size;
      if (Number(venueDoc.capacity) > 0 && totalParticipants > Number(venueDoc.capacity)) {
        return res.status(400).send({
          message: `Selected venue "${venueDoc.name}" has a capacity of ${venueDoc.capacity}, which is not enough for ${totalParticipants} participant(s). Please choose a larger venue or switch to Online mode.`
        });
      }

      const activeInVenue = await ScheduledMeeting.findOne({
        _id: { $ne: meeting._id },
        venue: venueToCheck,
        meetingMode: 'offline',
        meetingStarted: true,
        meetingEnded: { $ne: true },
        status: 'approved'
      }).select('meeting_name');

      if (activeInVenue) {
        return res.status(400).send({
          message: `Venue "${venueDoc.name}" is currently occupied by an active meeting: "${activeInVenue.meeting_name}". Please select another venue.`
        });
      }

      const venueConflicts = await ScheduledMeeting.find({
        _id: { $ne: meeting._id },
        venue: venueToCheck,
        meetingMode: 'offline',
        status: { $in: ['pending_approval', 'approved'] },
        $or: [
          { meeting_datetime: { $gte: meeting_datetime, $lt: meeting_end_datetime } },
          { meeting_end_datetime: { $gt: meeting_datetime, $lte: meeting_end_datetime } },
          { meeting_datetime: { $lte: meeting_datetime }, meeting_end_datetime: { $gte: meeting_end_datetime } }
        ]
      });
      if (venueConflicts.length > 0) {
        return res.status(400).send({ message: 'Venue is not available for the selected time slot' });
      }
      if (venue) meeting.venue = venue;
    }

    const finalAttendeeIdsArray = Array.from(allAttendeeIds);
    if (attendees || departments || meeting_date || meeting_time || meeting_duration) {
      const attendeeConflicts = await checkUserAvailability(
        finalAttendeeIdsArray,
        meeting_datetime,
        meeting_end_datetime,
        meeting._id
      );
      if (attendeeConflicts.length > 0) {
        return res.status(400).send({
          message: 'Some attendees have conflicting meetings at this time',
          conflicts: attendeeConflicts
        });
      }
    }

    if (attendees || departments) {
      const existingStatuses = {};
      meeting.attendees.forEach((a) => {
        existingStatuses[a.user.toString()] = a.responseStatus;
      });
      meeting.attendees = finalAttendeeIdsArray.map((userId) => ({
        user: userId,
        responseStatus: existingStatuses[userId.toString()] || 'pending'
      }));
      meeting.markModified('attendees');
    }

    await meeting.save();
    await meeting.populate('createdBy', 'firstName lastName email');
    await meeting.populate('venue', 'name code');
    await meeting.populate('attendees.user', 'firstName lastName email');

    res.status(200).send({ message: 'Meeting updated successfully', meeting });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Approve meeting
router.post('/:id/approve', authMiddleware, async (req, res) => {
  try {
    const { comments } = req.body;
    const meeting = await ScheduledMeeting.findById(req.params.id)
      .populate('createdBy', 'firstName lastName');
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
    if (!req.user.canApproveMeetings) {
      return res.status(403).json({ message: 'You do not have permission to approve meetings' });
    }

    meeting.status = 'approved';
    meeting.approver = req.user.id;
    meeting.approvalDate = new Date();
    meeting.approvalComments = comments;
    await meeting.save();

    try {
      await Notification.create({
        recipient: meeting.createdBy._id,
        type: 'meeting_approved',
        title: 'Meeting Approved',
        message: `Your meeting "${meeting.meeting_name}" has been approved`,
        relatedMeeting: meeting._id,
        triggeredBy: req.user.id,
        metadata: { meetingTime: meeting.meeting_datetime, meetingName: meeting.meeting_name, action: 'approved' }
      });
    } catch (notifError) {
      console.error('Failed to send approval notification:', notifError);
    }

    return res.json({ message: 'Meeting approved', meeting });
  } catch (error) {
    console.error('Approve meeting error:', error);
    return res.status(500).json({ message: 'Failed to approve meeting' });
  }
});

// Reject meeting
router.post('/:id/reject', authMiddleware, async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }

    const meeting = await ScheduledMeeting.findById(req.params.id)
      .populate('createdBy', 'firstName lastName');
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
    if (!req.user.canApproveMeetings) {
      return res.status(403).json({ message: 'You do not have permission to reject meetings' });
    }

    meeting.status = 'rejected';
    meeting.approver = req.user.id;
    meeting.approvalDate = new Date();
    meeting.rejectionReason = reason;
    await meeting.save();

    try {
      await Notification.create({
        recipient: meeting.createdBy._id,
        type: 'meeting_rejected',
        title: 'Meeting Rejected',
        message: `Your meeting "${meeting.meeting_name}" has been rejected`,
        relatedMeeting: meeting._id,
        triggeredBy: req.user.id,
        metadata: { meetingTime: meeting.meeting_datetime, meetingName: meeting.meeting_name, action: 'rejected' }
      });
    } catch (notifError) {
      console.error('Failed to send rejection notification:', notifError);
    }

    return res.json({ message: 'Meeting rejected', meeting });
  } catch (error) {
    console.error('Reject meeting error:', error);
    return res.status(500).json({ message: 'Failed to reject meeting' });
  }
});

// Cancel meeting
router.post('/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const { reason } = req.body;
    const meeting = await ScheduledMeeting.findById(req.params.id)
      .populate('attendees.user', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName');
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
    if (meeting.createdBy._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the meeting creator can cancel' });
    }

    meeting.status = 'cancelled';
    meeting.cancellationReason = reason;
    meeting.cancelledBy = req.user.id;
    meeting.cancelledAt = new Date();
    await meeting.save();

    try {
      await Notification.notifyAttendees(meeting, 'meeting_cancelled', req.user, req.user.id);
    } catch (notifError) {
      console.error('Failed to send cancellation notifications:', notifError);
    }

    return res.json({ message: 'Meeting cancelled successfully', meeting });
  } catch (error) {
    console.error('Cancel meeting error:', error);
    return res.status(500).json({ message: 'Failed to cancel meeting' });
  }
});

// Delete meeting
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.id);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting creator can delete it' });
    }
    if (meeting.status === 'approved') {
      return res.status(400).send({ message: 'Cannot delete approved meetings. Please cancel instead.' });
    }

    await meeting.deleteOne();
    res.status(200).send({ message: 'Meeting deleted successfully' });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Start meeting -> rings all participants via LiveKit CallSession when meetingMode === 'online'
router.post('/:id/start', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email');
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy._id.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting host can start the meeting' });
    }
    if (meeting.status !== 'approved') {
      return res.status(400).send({ message: 'Meeting must be approved before starting' });
    }
    if (meeting.meetingStarted) {
      return res.status(400).send({ message: 'Meeting has already started' });
    }
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Meeting has already ended' });
    }

    const now = new Date();
    const meetingStart = new Date(meeting.meeting_datetime);
    const meetingEnd = new Date(meeting.meeting_end_datetime);

    if (now < meetingStart) {
      const timeDiff = meetingStart - now;
      const minutesRemaining = Math.floor(timeDiff / (60 * 1000));
      const secondsRemaining = Math.ceil((timeDiff % (60 * 1000)) / 1000);
      const timeMessage = minutesRemaining > 0
        ? `${minutesRemaining} minute${minutesRemaining !== 1 ? 's' : ''} and ${secondsRemaining} second${secondsRemaining !== 1 ? 's' : ''}`
        : `${secondsRemaining} second${secondsRemaining !== 1 ? 's' : ''}`;
      return res.status(400).send({
        message: `Cannot start meeting early. Meeting starts in ${timeMessage}.`,
        canStartAt: meetingStart,
        currentTime: now,
        scheduledTime: meetingStart,
        earlyBy: timeDiff
      });
    }

    if (now > meetingEnd) {
      return res.status(400).send({
        message: 'Cannot start meeting after scheduled end time. Meeting has expired.',
        meetingExpired: true
      });
    }

    meeting.meetingStarted = true;
    meeting.meetingStartedAt = now;
    if (!meeting.currentScribe) {
      meeting.currentScribe = meeting.createdBy._id;
    }

    let ringedCount = 0;
    if (meeting.meetingMode !== 'offline') {
      const hostId = String(meeting.createdBy._id);
      const targetIds = Array.from(
        new Set([
          ...(meeting.attendees || []).map((a) => String(a.user?._id || a.user)),
          ...(meeting.currentScribe ? [String(meeting.currentScribe)] : [])
        ])
      ).filter((uid) => uid && uid !== hostId && mongoose.isValidObjectId(uid));

      const roomName = buildMeetingRoomName(meeting._id);
      const session = await CallSession.create({
        host: meeting.createdBy._id,
        roomName,
        callType: 'video',
        isGroupCall: true,
        title: meeting.meeting_name,
        status: 'ringing',
        startedAt: now,
        participants: [
          { user: meeting.createdBy._id, status: 'joined', joinedAt: now },
          ...targetIds.map((uid) => ({ user: uid, status: 'ringing' }))
        ]
      });

      meeting.liveCall = {
        provider: 'livekit',
        roomName,
        callSessionId: session._id,
        startedAt: now,
        endedAt: null,
        ringedParticipantIds: targetIds
      };
      ringedCount = targetIds.length;
    }

    await meeting.save();

    try {
      await Notification.notifyAttendees(meeting, 'meeting_reminder', req.user, req.user.id);
    } catch (notifError) {
      console.error('Failed to send start notifications:', notifError);
    }

    return res.status(200).send({
      message: 'Meeting started successfully',
      meeting,
      ringedCount,
      startedAt: now,
      scheduledStart: meetingStart,
      scheduledEnd: meetingEnd
    });
  } catch (error) {
    console.error('Start meeting error:', error);
    return res.status(500).send({ message: 'Failed to start meeting' });
  }
});

// End meeting -> ends LiveKit CallSession + runs dual AI summarization
router.post('/:id/end', authMiddleware, async (req, res) => {
  try {
    const { notes } = req.body;
    const meeting = await ScheduledMeeting.findById(req.params.id);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting host can end the meeting' });
    }
    if (!meeting.meetingStarted) {
      return res.status(400).send({ message: 'Meeting has not been started yet' });
    }
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Meeting has already ended' });
    }

    meeting.meetingEnded = true;
    meeting.meetingEndedAt = new Date();
    meeting.status = 'completed';
    if (notes) meeting.endNotes = notes;

    if (meeting.liveCall?.callSessionId) {
      await CallSession.updateOne(
        { _id: meeting.liveCall.callSessionId },
        { $set: { status: 'ended', endedAt: new Date() } }
      );
      meeting.liveCall.endedAt = new Date();
    }

    await meeting.save();
    const aiSummaries = await runAndSaveAiSummaries(meeting._id);

    return res.status(200).send({
      message: 'Meeting ended successfully',
      meeting,
      aiSummaries
    });
  } catch (error) {
    console.error('End meeting error:', error);
    return res.status(500).send({ message: 'Failed to end meeting' });
  }
});

// Extend meeting duration
router.post('/:id/extend', authMiddleware, async (req, res) => {
  try {
    const { additionalMinutes } = req.body;
    if (!additionalMinutes || additionalMinutes < 1) {
      return res.status(400).send({ message: 'Additional minutes must be a positive number' });
    }

    const meeting = await ScheduledMeeting.findById(req.params.id);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting host can extend the meeting' });
    }
    if (!meeting.meetingStarted) {
      return res.status(400).send({ message: 'Meeting must be started before extending' });
    }
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Cannot extend an ended meeting' });
    }

    const currentEndTime = new Date(meeting.meeting_end_datetime);
    const newEndTime = new Date(currentEndTime.getTime() + additionalMinutes * 60 * 1000);
    meeting.meeting_end_datetime = newEndTime;
    meeting.meeting_duration += additionalMinutes;
    meeting.endWarningShown = false;
    await meeting.save();

    return res.status(200).send({
      message: `Meeting extended by ${additionalMinutes} minutes`,
      newEndTime,
      meeting
    });
  } catch (error) {
    console.error('Extend meeting error:', error);
    return res.status(500).send({ message: 'Failed to extend meeting' });
  }
});

module.exports = router;