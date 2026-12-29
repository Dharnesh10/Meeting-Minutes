const router = require('express').Router();
const authMiddleware = require('../middleware/auth');
const { ScheduledMeeting } = require('../models/scheduledMeeting');
const { User } = require('../models/user');
const { Department } = require('../models/department');
const { Venue } = require('../models/venue');
const Notification = require('../models/notification');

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
    // Find meetings where this user is:
    // 1. The creator, OR
    // 2. An attendee
    // AND the meeting overlaps with the proposed time
    // AND the meeting is not cancelled/rejected
    
    const query = {
      status: { $in: ['pending_approval', 'approved'] },
      $or: [
        { createdBy: userId },
        { 'attendees.user': userId }
      ],
      $or: [
        // Meeting starts during proposed time
        { 
          meeting_datetime: { $gte: meetingStart, $lt: meetingEnd }
        },
        // Meeting ends during proposed time
        {
          meeting_end_datetime: { $gt: meetingStart, $lte: meetingEnd }
        },
        // Meeting spans the entire proposed time
        {
          meeting_datetime: { $lte: meetingStart },
          meeting_end_datetime: { $gte: meetingEnd }
        }
      ]
    };

    // Exclude current meeting if editing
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
        conflictingMeetings: conflictingMeetings.map(m => ({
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

// Get pending approval count for HODs
// Get pending approval count for HODs - UPDATED WITH OVERTIME FILTER
router.get('/pending-count', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    
    if (!user.canApproveMeetings) {
      return res.status(200).send({ count: 0 });
    }

    const now = new Date();

    // Count only meetings that are pending AND have not passed their start time
    const count = await ScheduledMeeting.countDocuments({
      status: 'pending_approval',
      approver: req.user.id,
      meeting_datetime: { $gt: now } // Only count future meetings
    });

    res.status(200).send({ count });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Get rejected and cancelled meetings
router.get('/rejected-cancelled', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate('department');

    const meetings = await ScheduledMeeting.find({
      $or: [
        { createdBy: req.user.id },
        { 'attendees.user': req.user.id },
        { departments: user.department._id }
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

// Add this to your server/routes/scheduledMeetings.js file
// Place it BEFORE the /:id routes (around line 50-100)

// Search users for meeting invitations - WITH CONFLICT DETECTION
router.get('/search/users', authMiddleware, async (req, res) => {
  try {
    const { query } = req.query;

    if (!query || query.length < 2) {
      return res.status(400).send({ message: 'Search query must be at least 2 characters' });
    }

    // Search users by name, email, or faculty ID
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

// Check if users have conflicting meetings - NEW ENDPOINT
router.post('/search/check-conflicts', authMiddleware, async (req, res) => {
  try {
    const { userIds, meetingStart, meetingEnd, excludeMeetingId } = req.body;

    if (!userIds || !meetingStart || !meetingEnd) {
      return res.status(400).send({ message: 'User IDs and meeting times are required' });
    }

    const start = new Date(meetingStart);
    const end = new Date(meetingEnd);

    // Find conflicting meetings for these users
    const conflicts = {};

    for (const userId of userIds) {
      const query = {
        status: { $in: ['pending_approval', 'approved'] },
        $or: [
          { createdBy: userId },
          { 'attendees.user': userId }
        ],
        $or: [
          { meeting_datetime: { $gte: start, $lt: end } },
          { meeting_end_datetime: { $gt: start, $lte: end } },
          { 
            meeting_datetime: { $lte: start },
            meeting_end_datetime: { $gte: end }
          }
        ]
      };

      if (excludeMeetingId) {
        query._id = { $ne: excludeMeetingId };
      }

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

// Get all meetings for logged-in user with filters - UPDATED WITH OVERTIME LOGIC
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status, role, filter } = req.query;
    const user = await User.findById(req.user.id).populate('department');
    const now = new Date();

    let query = {};

    // Base query for user's meetings
    if (role === 'created') {
      query.createdBy = req.user.id;
    } else if (role === 'attending') {
      query['attendees.user'] = req.user.id;
    } else if (role === 'pending_approval' && user.canApproveMeetings) {
      query.status = 'pending_approval';
      query.approver = req.user.id;
      // When HOD looks specifically at the pending list, only show meetings that haven't started
      query.meeting_datetime = { $gt: now };
    } else if (role === 'department') {
      query.departments = user.department._id;
    } else {
      query.$or = [
        { createdBy: req.user.id },
        { 'attendees.user': req.user.id },
        { departments: user.department._id }
      ];
    }

    // Status filter logic
    if (status) {
      query.status = status;
      
      // If user is looking at scheduled/approved, ensure we only show future ones
      if (status === 'approved') {
        query.meeting_datetime = { $gt: now };
      }
    } else {
      // DEFAULT VIEW: Exclude rejected/cancelled AND exclude overtime pending meetings
      query.status = { $nin: ['rejected', 'cancelled'] };
      
      // Do not show "Pending Approval" meetings in the main list if they are already overtime
      // They will appear in 'Rejected & Cancelled' once the cron job moves them
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { status: { $ne: 'pending_approval' } },
          { meeting_datetime: { $gt: now } }
        ]
      });
    }

    // Additional filters
    if (filter) {
      switch (filter) {
        case 'created':
          query.createdBy = req.user.id;
          break;
        case 'department':
          query.departments = user.department._id;
          break;
        case 'followup':
          query.isFollowup = true;
          break;
        case 'high_priority':
          query.priority = { $in: ['high', 'urgent'] };
          break;
        case 'this_week':
          const today = new Date();
          const weekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
          query.meeting_datetime = {
            $gte: today,
            $lte: weekFromNow
          };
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

// Create scheduled meeting - WITH ATTENDEE CONFLICT CHECKING
// FIXED CREATE MEETING ROUTE
// Replace your entire router.post('/', ...) route with this

router.post('/', authMiddleware, async (req, res) => {
  try {
    const {
      meeting_name,
      meeting_description,
      meeting_date,
      meeting_time,
      meeting_duration,
      venue,
      attendees,
      departments,
      agenda,
      meetingType,
      priority,
      isFollowup,
      parentMeetingId
    } = req.body;

    // Validation
    if (!meeting_name || !meeting_date || !meeting_time || !venue) {
      return res.status(400).send({ message: 'Required fields are missing' });
    }

    // Get user details
    const user = await User.findById(req.user.id).populate('department');
    
   // Combine date + time explicitly in IST (UTC+05:30)
    const meeting_datetime = new Date(`${meeting_date}T${meeting_time}:00+05:30`);

    // Validate future datetime
    if (meeting_datetime < new Date()) {
      return res.status(400).send({ message: 'Meeting date/time must be in the future' });
    }

    // Calculate duration and end time
    const duration = meeting_duration || 60;
    const meeting_end_datetime = new Date(meeting_datetime.getTime() + duration * 60000);

    // Check venue availability
    const venueConflicts = await ScheduledMeeting.find({
      venue: venue,
      status: { $in: ['pending_approval', 'approved'] },
      $or: [
        { meeting_datetime: { $gte: meeting_datetime, $lt: meeting_end_datetime } },
        { meeting_end_datetime: { $gt: meeting_datetime, $lte: meeting_end_datetime } },
        { 
          meeting_datetime: { $lte: meeting_datetime },
          meeting_end_datetime: { $gte: meeting_end_datetime }
        }
      ]
    });

    if (venueConflicts.length > 0) {
      return res.status(400).send({ 
        message: 'Venue is not available for the selected time slot',
        conflicts: venueConflicts
      });
    }

    // Collect all attendee IDs (individual + department members)
    let allAttendeeIds = new Set();

    if (attendees && attendees.length > 0) {
      attendees.forEach(id => allAttendeeIds.add(id.toString()));
    }

    if (departments && departments.length > 0) {
      for (const deptId of departments) {
        const deptUsers = await User.find({ 
          department: deptId,
          isActive: true 
        }).select('_id');
        
        deptUsers.forEach(u => allAttendeeIds.add(u._id.toString()));
      }
    }

    // CRITICAL CHECK: Check if creator has conflicting meetings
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

    // CRITICAL CHECK: Check if any attendees have conflicting meetings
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

    // All availability checks passed - proceed with creation

    const formattedAttendees = Array.from(allAttendeeIds).map(userId => ({
      user: userId,
      responseStatus: 'pending'
    }));

    // Validation: At least one attendee required
    if (formattedAttendees.length === 0) {
      return res.status(400).send({ 
        message: 'At least one attendee is required to create a meeting' 
      });
    }

    // Determine approver
    const department = await Department.findById(user.department._id);
    let approver = null;
    let status = 'approved';

    if (user.role !== 'HOD' && user.role !== 'Admin') {
      if (!department.hod) {
        return res.status(400).send({ 
          message: 'No HOD assigned to your department. Please contact admin.' 
        });
      }
      approver = department.hod;
      status = 'pending_approval';
    }

    // Generate unique meeting ID
    const meetingid = await generateUniqueMeetingId();

    // Create meeting
    const meeting = new ScheduledMeeting({
      meeting_name,
      meeting_description,
      meeting_host_name: `${user.firstName} ${user.lastName}`,
      createdBy: req.user.id,
      meeting_datetime,
      meeting_duration: duration,
      meeting_end_datetime,
      venue,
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

    // If this is a followup, update parent meeting
    if (isFollowup && parentMeetingId) {
      await ScheduledMeeting.findByIdAndUpdate(parentMeetingId, {
        $push: { followupMeetings: meeting._id },
        meeting_followup: true
      });
    }

    // Populate meeting for response and notifications
    await meeting.populate('createdBy', 'firstName lastName email');
    await meeting.populate('venue', 'name code');
    await meeting.populate('attendees.user', 'firstName lastName email');
    await meeting.populate('departments', 'name code');
    await meeting.populate('approver', 'firstName lastName email');

    // ⭐ SEND NOTIFICATIONS (before response)
    try {
      await Notification.notifyAttendees(
        meeting,
        'meeting_scheduled',
        req.user,
        req.user.id
      );
      console.log('✅ Notifications sent successfully');
    } catch (notifError) {
      console.error('❌ Failed to send notifications:', notifError);
      // Continue - don't fail the request if notifications fail
    }

    // ✅ SEND ONLY ONE RESPONSE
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
    return res.status(500).send({ message: 'Failed to create meeting' });
  }
});

// Complete a meeting
router.post('/:id/complete', authMiddleware, async (req, res) => {
  try {
    const { completionNotes, rating, feedback } = req.body;

    const meeting = await ScheduledMeeting.findById(req.params.id);

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    // Only creator or HOD can complete
    const user = await User.findById(req.user.id);
    const isCreator = meeting.createdBy.toString() === req.user.id;

    if (!isCreator && !user.canApproveMeetings) {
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

    await meeting.save();

    res.status(200).send({
      message: 'Meeting completed successfully',
      meeting
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});


// Update meeting - WITH CONFLICT CHECKING
// Update meeting - WITH CONFLICT CHECKING
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.id);

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    const isCreator = meeting.createdBy.toString() === req.user.id;
    const user = await User.findById(req.user.id);
    const canEdit = isCreator || user.canApproveMeetings;

    if (!canEdit) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const {
      meeting_name,
      meeting_description,
      meeting_date,
      meeting_time,
      meeting_duration,
      venue,
      attendees,
      departments,
      agenda,
      priority,
      meetingType
    } = req.body;

    if (meeting_name) meeting.meeting_name = meeting_name;
    if (meeting_description) meeting.meeting_description = meeting_description;
    if (priority) meeting.priority = priority;
    if (meetingType) meeting.meetingType = meetingType;
    if (agenda) meeting.agenda = agenda;
    if (departments) meeting.departments = departments;

    let meeting_datetime = meeting.meeting_datetime;
    let meeting_end_datetime = meeting.meeting_end_datetime;

    if (meeting_date && meeting_time) {
      meeting_datetime = new Date(`${meeting_date}T${meeting_time}:00+05:30`);
      meeting.meeting_datetime = meeting_datetime;
    }

    if (meeting_duration) {
      meeting.meeting_duration = meeting_duration;
    }

    meeting_end_datetime = new Date(
      meeting_datetime.getTime() + meeting.meeting_duration * 60000
    );
    meeting.meeting_end_datetime = meeting_end_datetime;

    // Check venue conflicts if venue or time changed
    if (venue || meeting_date || meeting_time || meeting_duration) {
      const venueToCheck = venue || meeting.venue;
      
      const venueConflicts = await ScheduledMeeting.find({
        _id: { $ne: meeting._id },
        venue: venueToCheck,
        status: { $in: ['pending_approval', 'approved'] },
        $or: [
          { meeting_datetime: { $gte: meeting_datetime, $lt: meeting_end_datetime } },
          { meeting_end_datetime: { $gt: meeting_datetime, $lte: meeting_end_datetime } },
          { 
            meeting_datetime: { $lte: meeting_datetime },
            meeting_end_datetime: { $gte: meeting_end_datetime }
          }
        ]
      });

      if (venueConflicts.length > 0) {
        return res.status(400).send({ 
          message: 'Venue is not available for the selected time slot' 
        });
      }

      if (venue) {
        meeting.venue = venue;
      }
    }

    // 1. Collect all intended attendee IDs (individual + departments)
    let allAttendeeIds = new Set();

    // Add explicitly selected attendees
    const finalAttendees = attendees || meeting.attendees.map(a => a.user.toString());
    finalAttendees.forEach(id => allAttendeeIds.add(id.toString()));

    // 2. Add department users (mirroring the logic from the POST route)
    const finalDepartments = departments || meeting.departments;
    if (finalDepartments && finalDepartments.length > 0) {
      for (const deptId of finalDepartments) {
        const deptUsers = await User.find({
          department: deptId,
          isActive: true
        }).select('_id');
        deptUsers.forEach(u => allAttendeeIds.add(u._id.toString()));
      }
    }

    const finalAttendeeIdsArray = Array.from(allAttendeeIds);

    // 3. Check for conflicts if attendees, departments, or time changed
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

    // 4. Update the attendees array while PRESERVING existing RSVP statuses
    if (attendees || departments) {
      const existingStatuses = {};
      meeting.attendees.forEach(a => {
        existingStatuses[a.user.toString()] = a.responseStatus;
      });

      meeting.attendees = finalAttendeeIdsArray.map(userId => ({
        user: userId,
        responseStatus: existingStatuses[userId.toString()] || 'pending'
      }));

      // Force Mongoose to save the subdocument array
      meeting.markModified('attendees');
    }

    await meeting.save();

    await meeting.populate('createdBy', 'firstName lastName email');
    await meeting.populate('venue', 'name code');
    await meeting.populate('attendees.user', 'firstName lastName email');

    res.status(200).send({
      message: 'Meeting updated successfully',
      meeting
    });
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

    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    // Check if user can approve
    if (!req.user.canApproveMeetings) {
      return res.status(403).json({ message: 'You do not have permission to approve meetings' });
    }

    meeting.status = 'approved';
    meeting.approver = req.user.id; // ⭐ FIX
    meeting.approvalDate = new Date();
    meeting.approvalComments = comments;
    await meeting.save();

    // Notify creator
    try {
      await Notification.create({
        recipient: meeting.createdBy._id,
        type: 'meeting_approved',
        title: 'Meeting Approved',
        message: `Your meeting "${meeting.meeting_name}" has been approved`,
        relatedMeeting: meeting._id,
        triggeredBy: req.user.id, // ⭐ FIX
        metadata: {
          meetingTime: meeting.meeting_datetime,
          meetingName: meeting.meeting_name,
          action: 'approved'
        }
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

    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    if (!req.user.canApproveMeetings) {
      return res.status(403).json({ message: 'You do not have permission to reject meetings' });
    }

    meeting.status = 'rejected';
    meeting.approver = req.user.id; // ⭐ FIX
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
        triggeredBy: req.user.id, // ⭐ FIX
        metadata: {
          meetingTime: meeting.meeting_datetime,
          meetingName: meeting.meeting_name,
          action: 'rejected'
        }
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

// Cancel meeting - ONLY BY CREATOR AFTER APPROVAL
router.post('/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const { reason } = req.body;
    
    const meeting = await ScheduledMeeting.findById(req.params.id)
      .populate('attendees.user', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName');

    if (!meeting) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    // Check if user is creator
    if (meeting.createdBy._id.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the meeting creator can cancel' });
    }

    meeting.status = 'cancelled';
    meeting.cancellationReason = reason;
    meeting.cancelledBy = req.user.id; // ⭐ FIX
    meeting.cancelledAt = new Date();
    await meeting.save();

    try {
      await Notification.notifyAttendees(
        meeting,
        'meeting_cancelled',
        req.user,
        req.user.id // ⭐ FIX
      );
    } catch (notifError) {
      console.error('Failed to send cancellation notifications:', notifError);
    }

    return res.json({ 
      message: 'Meeting cancelled successfully',
      meeting 
    });
  } catch (error) {
    console.error('Cancel meeting error:', error);
    return res.status(500).json({ message: 'Failed to cancel meeting' });
  }
});

// Delete meeting - ADD THIS IF MISSING
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.id);

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    // Only creator can delete
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ 
        message: 'Only the meeting creator can delete it' 
      });
    }

    // Cannot delete approved meetings
    if (meeting.status === 'approved') {
      return res.status(400).send({ 
        message: 'Cannot delete approved meetings. Please cancel instead.' 
      });
    }

    // Delete the meeting
    await meeting.deleteOne();

    res.status(200).send({ message: 'Meeting deleted successfully' });
  } catch (err) {
    console.error('Delete error:', err);
    res.status(500).send({ message: 'Server error' });
  }
});

// START MEETING - WITH TIME VALIDATION (NO EARLY START)
// ============================================
// REPLACE YOUR /start ROUTE WITH THIS
// server/routes/scheduledMeetings.js
// ============================================

// START MEETING - STRICT TIME VALIDATION (NO EARLY START)
router.post('/:id/start', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email');

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    // ✅ CHECK 1: Only host can start
    if (meeting.createdBy._id.toString() !== req.user.id) {
      return res.status(403).send({ 
        message: 'Only the meeting host can start the meeting' 
      });
    }

    // ✅ CHECK 2: Must be approved
    if (meeting.status !== 'approved') {
      return res.status(400).send({ 
        message: 'Meeting must be approved before starting' 
      });
    }

    // ✅ CHECK 3: Not already started
    if (meeting.meetingStarted) {
      return res.status(400).send({ 
        message: 'Meeting has already started' 
      });
    }

    // ✅ CHECK 4: Not already ended
    if (meeting.meetingEnded) {
      return res.status(400).send({ 
        message: 'Meeting has already ended' 
      });
    }

    // ✅ CRITICAL TIME VALIDATION
    const now = new Date();
    const meetingStart = new Date(meeting.meeting_datetime);
    const meetingEnd = new Date(meeting.meeting_end_datetime);
    
    console.log('=== START MEETING TIME CHECK ===');
    console.log('Server time (now):', now.toISOString(), '(', now.toString(), ')');
    console.log('Meeting scheduled:', meetingStart.toISOString(), '(', meetingStart.toString(), ')');
    console.log('Time difference (ms):', meetingStart - now);
    console.log('================================');
    
    // ✅ CHECK 5: CANNOT START EARLY - NOT EVEN 1 SECOND
    if (now < meetingStart) {
      const timeDiff = meetingStart - now;
      const minutesRemaining = Math.floor(timeDiff / (60 * 1000));
      const secondsRemaining = Math.ceil((timeDiff % (60 * 1000)) / 1000);
      
      let timeMessage;
      if (minutesRemaining > 0) {
        timeMessage = `${minutesRemaining} minute${minutesRemaining !== 1 ? 's' : ''} and ${secondsRemaining} second${secondsRemaining !== 1 ? 's' : ''}`;
      } else {
        timeMessage = `${secondsRemaining} second${secondsRemaining !== 1 ? 's' : ''}`;
      }
      
      console.log(`❌ REJECTED: Tried to start ${minutesRemaining}m ${secondsRemaining}s early`);
      
      return res.status(400).send({ 
        message: `Cannot start meeting early. Meeting starts in ${timeMessage}.`,
        canStartAt: meetingStart,
        currentTime: now,
        scheduledTime: meetingStart,
        earlyBy: timeDiff
      });
    }

    // ✅ CHECK 6: Cannot start after meeting expired
    if (now > meetingEnd) {
      console.log('❌ REJECTED: Meeting has expired');
      return res.status(400).send({ 
        message: 'Cannot start meeting after scheduled end time. Meeting has expired.',
        meetingExpired: true
      });
    }

    // ⚠️ CHECK 7: Warning if starting late (but allow within 10 min grace)
    const latestStartTime = new Date(meetingStart.getTime() + 10 * 60 * 1000);
    if (now > latestStartTime) {
      const minutesLate = Math.ceil((now - latestStartTime) / (60 * 1000));
      console.log(`⚠️ WARNING: Meeting starting ${minutesLate} minutes late: ${meeting.meeting_name}`);
    }

    // ✅ ALL CHECKS PASSED - START THE MEETING
    meeting.meetingStarted = true;
    meeting.meetingStartedAt = now;
    meeting.currentScribe = meeting.createdBy._id;
    
    await meeting.save();

    // Send notifications
    try {
      await Notification.notifyAttendees(
        meeting,
        'meeting_started',
        req.user,
        req.user.id
      );
      console.log('✅ Meeting started notifications sent');
    } catch (notifError) {
      console.error('Failed to send start notifications:', notifError);
    }

    console.log(`✅ APPROVED: Meeting started successfully`);
    console.log(`   Meeting: ${meeting.meeting_name} (ID: ${meeting.meetingid})`);
    console.log(`   Scheduled for: ${meetingStart.toISOString()}`);
    console.log(`   Actually started: ${now.toISOString()}`);

    return res.status(200).send({
      message: 'Meeting started successfully',
      meeting,
      startedAt: now,
      scheduledStart: meetingStart,
      scheduledEnd: meetingEnd
    });

  } catch (error) {
    console.error('Start meeting error:', error);
    return res.status(500).send({ message: 'Failed to start meeting' });
  }
});


// END MEETING - MANUAL END BY HOST
router.post('/:id/end', authMiddleware, async (req, res) => {
  try {
    const { notes } = req.body;

    const meeting = await ScheduledMeeting.findById(req.params.id);

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    // Only host can end meeting
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ 
        message: 'Only the meeting host can end the meeting' 
      });
    }

    // Must be started first
    if (!meeting.meetingStarted) {
      return res.status(400).send({ 
        message: 'Meeting has not been started yet' 
      });
    }

    // Check if already ended
    if (meeting.meetingEnded) {
      return res.status(400).send({ 
        message: 'Meeting has already ended' 
      });
    }

    // End the meeting
    meeting.meetingEnded = true;
    meeting.meetingEndedAt = new Date();
    
    if (notes) {
      meeting.endNotes = notes;
    }

    await meeting.save();

    console.log(`✅ Meeting ended: ${meeting.meeting_name} (ID: ${meeting.meetingid})`);

    return res.status(200).send({
      message: 'Meeting ended successfully',
      meeting
    });

  } catch (error) {
    console.error('End meeting error:', error);
    return res.status(500).send({ message: 'Failed to end meeting' });
  }
});


// EXTEND MEETING DURATION - NEW ROUTE
router.post('/:id/extend', authMiddleware, async (req, res) => {
  try {
    const { additionalMinutes } = req.body; // e.g., 15, 30, 60
    
    if (!additionalMinutes || additionalMinutes < 1) {
      return res.status(400).send({ 
        message: 'Additional minutes must be a positive number' 
      });
    }

    const meeting = await ScheduledMeeting.findById(req.params.id);

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    // Only host can extend
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ 
        message: 'Only the meeting host can extend the meeting' 
      });
    }

    // Must be started and not ended
    if (!meeting.meetingStarted) {
      return res.status(400).send({ 
        message: 'Meeting must be started before extending' 
      });
    }

    if (meeting.meetingEnded) {
      return res.status(400).send({ 
        message: 'Cannot extend an ended meeting' 
      });
    }

    // Extend the end time
    const currentEndTime = new Date(meeting.meeting_end_datetime);
    const newEndTime = new Date(currentEndTime.getTime() + additionalMinutes * 60 * 1000);
    
    meeting.meeting_end_datetime = newEndTime;
    meeting.meeting_duration += additionalMinutes;
    
    // Track extension history
    if (!meeting.extensionHistory) {
      meeting.extensionHistory = [];
    }
    meeting.extensionHistory.push({
      extendedBy: req.user.id,
      extendedAt: new Date(),
      additionalMinutes,
      newEndTime
    });

    // Reset end warning flag so another warning can be sent
    meeting.endWarningShown = false;

    await meeting.save();

    console.log(`⏱️  Meeting extended by ${additionalMinutes} minutes: ${meeting.meeting_name}`);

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