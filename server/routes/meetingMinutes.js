const router = require('express').Router();
const crypto = require('crypto');
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const { MeetingMinute } = require('../models/meetingMinute');
const { ScheduledMeeting } = require('../models/scheduledMeeting');
const { CallSession } = require('../models/callSession');
const { User } = require('../models/user');
const { generateDualMeetingSummaries } = require('../services/aiMeetingSummarizer');

function buildMeetingRoomName(meetingId) {
  const hash = crypto.createHash('sha1').update(String(meetingId)).digest('hex').slice(0, 8);
  const nonce = `${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
  return `mf-meet-${String(meetingId).slice(-10)}-${hash}-${nonce}`;
}

async function generateAndPersistSummaries(meetingId) {
  const meeting = await ScheduledMeeting.findById(meetingId);
  if (!meeting) return null;

  meeting.aiSummaries = {
    ...(meeting.aiSummaries || {}),
    status: 'processing',
    error: ''
  };
  await meeting.save();

  const [scribeMinutes, transcriptEntries] = await Promise.all([
    MeetingMinute.find({
      meeting: meetingId,
      isDeleted: false,
      source: { $in: ['scribe', null] }
    })
      .sort({ order: 1, createdAt: 1 })
      .lean(),
    MeetingMinute.find({
      meeting: meetingId,
      isDeleted: false,
      source: 'livekit_stt'
    })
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
}

// Get all scribe minutes, livekit transcript points, AI summaries, and permissions
router.get('/:meetingId', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.meetingId)
      .populate('createdBy')
      .populate('currentScribe')
      .populate('attendees.user');

    if (!meeting) {
      return res.status(404).send({ message: 'Meeting not found' });
    }

    const [minutes, transcript] = await Promise.all([
      MeetingMinute.find({
        meeting: req.params.meetingId,
        isDeleted: false,
        source: { $in: ['scribe', null] }
      })
        .populate('createdBy', 'firstName lastName email')
        .sort({ order: 1, createdAt: 1 }),
      MeetingMinute.find({
        meeting: req.params.meetingId,
        isDeleted: false,
        source: 'livekit_stt'
      })
        .populate('createdBy', 'firstName lastName email')
        .sort({ createdAt: 1 })
    ]);

    const isCreator = meeting.createdBy._id.toString() === req.user.id;
    const isScribe = meeting.currentScribe && meeting.currentScribe._id.toString() === req.user.id;
    const isAttendee = meeting.attendees.some((a) => a.user._id.toString() === req.user.id);

    const canTakeMinutes =
      meeting.meetingStarted &&
      !meeting.meetingEnded &&
      ((isCreator && !meeting.currentScribe) || (isCreator && isScribe) || isScribe);

    const permissions = {
      canTakeMinutes,
      isCreator,
      isScribe,
      canApproveScribe: isCreator && !meeting.meetingEnded,
      canView: isCreator || isScribe || isAttendee,
      meetingStarted: meeting.meetingStarted
    };

    res.status(200).send({
      minutes,
      transcript,
      aiSummaries: meeting.aiSummaries || { status: 'idle' },
      permissions,
      meetingState: {
        currentScribe: meeting.currentScribe,
        meetingStarted: meeting.meetingStarted,
        meetingEnded: meeting.meetingEnded,
        status: meeting.status,
        meetingMode: meeting.meetingMode || 'online',
        liveCall: meeting.liveCall || null
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Save a live speech-to-text point from the LiveKit call
router.post('/:meetingId/transcript', authMiddleware, async (req, res) => {
  try {
    const { text, speakerName = '', speakerIdentity = '', segmentId = '', isFinal = true } = req.body || {};
    const cleaned = String(text || '').trim();
    if (!cleaned) {
      return res.status(400).send({ message: 'Transcript text is required' });
    }

    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Meeting has ended' });
    }

    let entry = null;
    if (segmentId) {
      entry = await MeetingMinute.findOne({
        meeting: meeting._id,
        source: 'livekit_stt',
        segmentId
      });
    }

    if (entry) {
      entry.content = cleaned;
      entry.isFinal = Boolean(isFinal);
      if (speakerName) entry.speakerName = speakerName;
      await entry.save();
    } else {
      const last = await MeetingMinute.findOne({ meeting: meeting._id }).sort({ order: -1 });
      entry = await MeetingMinute.create({
        meeting: meeting._id,
        content: cleaned,
        source: 'livekit_stt',
        speakerName: speakerName || 'Participant',
        speakerIdentity: speakerIdentity || req.user.id,
        segmentId,
        isFinal: Boolean(isFinal),
        createdBy: req.user.id,
        isScribe: false,
        order: last ? last.order + 1 : 1
      });
    }

    return res.status(201).send({ entry });
  } catch (err) {
    console.error('[POST /api/minutes/:meetingId/transcript]', err);
    return res.status(500).send({ message: 'Failed to save transcript point' });
  }
});

// Manually generate / refresh both AI summaries (Scribe Minutes + LiveKit STT Transcript)
router.post('/:meetingId/summarize', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });

    const aiSummaries = await generateAndPersistSummaries(meeting._id);
    return res.status(200).send({ aiSummaries });
  } catch (err) {
    console.error('[POST /api/minutes/:meetingId/summarize]', err);
    return res.status(500).send({ message: err.message || 'Failed to generate AI summaries' });
  }
});

// Add a new scribe minute
router.post('/:meetingId', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).send({ message: 'Content is required' });
    }

    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (!meeting.meetingStarted) {
      return res.status(400).send({ message: 'Cannot add minutes before the meeting has started' });
    }
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Cannot add minutes to ended meeting' });
    }

    const isCreator = meeting.createdBy.toString() === req.user.id;
    const isScribe = meeting.currentScribe && meeting.currentScribe.toString() === req.user.id;
    const canTakeMinutes = (isCreator && !meeting.currentScribe) || isScribe;

    if (!canTakeMinutes) {
      if (!isCreator && !isScribe) {
        return res.status(403).send({ message: 'Only the meeting host or assigned scribe can take minutes' });
      }
      if (isCreator && meeting.currentScribe && !isScribe) {
        return res.status(403).send({ message: 'A scribe has been assigned. Only the scribe can take minutes now.' });
      }
      return res.status(403).send({ message: 'You do not have permission to take minutes' });
    }

    const lastMinute = await MeetingMinute.findOne({ meeting: req.params.meetingId }).sort({ order: -1 });
    const order = lastMinute ? lastMinute.order + 1 : 1;

    const minute = new MeetingMinute({
      meeting: req.params.meetingId,
      content: content.trim(),
      source: 'scribe',
      createdBy: req.user.id,
      isScribe: Boolean(isScribe),
      order
    });

    await minute.save();
    await minute.populate('createdBy', 'firstName lastName email');

    res.status(201).send({ minute });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Update a scribe minute
router.put('/:meetingId/:minuteId', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).send({ message: 'Content is required' });
    }

    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Cannot edit minutes after meeting has ended' });
    }

    const minute = await MeetingMinute.findById(req.params.minuteId);
    if (!minute) return res.status(404).send({ message: 'Minute not found' });
    if (minute.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'You can only edit your own minutes' });
    }

    minute.content = content.trim();
    await minute.save();
    res.status(200).send({ minute });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Delete a scribe minute
router.delete('/:meetingId/:minuteId', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Cannot delete minutes after meeting has ended' });
    }

    const minute = await MeetingMinute.findById(req.params.minuteId);
    if (!minute) return res.status(404).send({ message: 'Minute not found' });
    if (minute.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'You can only delete your own minutes' });
    }

    minute.isDeleted = true;
    minute.deletedAt = new Date();
    minute.deletedBy = req.user.id;
    await minute.save();

    res.status(200).send({ message: 'Minute deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Approve scribe
router.post('/:meetingId/scribe/approve', authMiddleware, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).send({ message: 'User ID is required' });

    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting creator can approve a scribe' });
    }
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Cannot change scribe after meeting has ended' });
    }

    const isAttendee = meeting.attendees.some((a) => a.user.toString() === userId);
    if (!isAttendee) {
      return res.status(400).send({ message: 'User must be an attendee to become scribe' });
    }

    meeting.currentScribe = userId;
    meeting.scribeApprovedAt = new Date();
    await meeting.save();

    const scribe = await User.findById(userId).select('firstName lastName email');
    res.status(200).send({ message: 'Scribe approved successfully', scribe });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Remove scribe
router.post('/:meetingId/scribe/remove', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting creator can remove a scribe' });
    }
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Cannot change scribe after meeting has ended' });
    }

    meeting.currentScribe = null;
    meeting.scribeApprovedAt = null;
    await meeting.save();
    res.status(200).send({ message: 'Scribe removed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Start meeting -> rings all participants if online
router.post('/:meetingId/start', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting creator can start the meeting' });
    }
    if (meeting.status !== 'approved') {
      return res.status(400).send({
        message: 'Meeting must be approved by HOD before it can be started',
        currentStatus: meeting.status
      });
    }
    if (meeting.meetingStarted) {
      return res.status(400).send({ message: 'Meeting has already been started' });
    }

    const now = new Date();
    const meetingTime = new Date(meeting.meeting_datetime);
    const meetingEndTime = new Date(meeting.meeting_end_datetime);
    const allowedStartTime = new Date(meetingTime.getTime() - 15 * 60000);
    const graceEndTime = new Date(meetingEndTime.getTime() + 60 * 60000);

    if (now < allowedStartTime) {
      const minutesUntil = Math.ceil((allowedStartTime - now) / 60000);
      return res.status(400).send({
        message: `Meeting can only be started 15 minutes before scheduled time. Please wait ${minutesUntil} minutes.`,
        scheduledTime: meetingTime,
        currentTime: now
      });
    }

    if (now > graceEndTime) {
      meeting.status = 'cancelled';
      meeting.cancellationReason = 'Meeting not started by the user! Meeting cancelled due to overtime.';
      meeting.cancelledBy = req.user.id;
      meeting.cancelledAt = now;
      await meeting.save();
      return res.status(400).send({
        message: 'Meeting time has expired. The meeting has been automatically cancelled.'
      });
    }

    meeting.meetingStarted = true;
    meeting.meetingStartedAt = now;

    if (meeting.meetingMode !== 'offline') {
      const hostId = String(meeting.createdBy);
      const targetIds = Array.from(
        new Set([
          ...(meeting.attendees || []).map((a) => String(a.user?._id || a.user)),
          ...(meeting.currentScribe ? [String(meeting.currentScribe)] : [])
        ])
      ).filter((uid) => uid && uid !== hostId && mongoose.isValidObjectId(uid));

      const roomName = buildMeetingRoomName(meeting._id);
      const session = await CallSession.create({
        host: meeting.createdBy,
        roomName,
        callType: 'video',
        isGroupCall: true,
        title: meeting.meeting_name,
        status: 'ringing',
        startedAt: now,
        participants: [
          { user: meeting.createdBy, status: 'joined', joinedAt: now },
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
    }

    await meeting.save();

    res.status(200).send({
      message: 'Meeting started successfully',
      meeting
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// End meeting -> ends CallSession & triggers dual AI summarization
router.post('/:meetingId/end', authMiddleware, async (req, res) => {
  try {
    const meeting = await ScheduledMeeting.findById(req.params.meetingId);
    if (!meeting) return res.status(404).send({ message: 'Meeting not found' });
    if (meeting.createdBy.toString() !== req.user.id) {
      return res.status(403).send({ message: 'Only the meeting creator can end the meeting' });
    }
    if (meeting.status === 'cancelled') {
      return res.status(400).send({ message: 'Cannot end a cancelled meeting' });
    }
    if (meeting.meetingEnded) {
      return res.status(400).send({ message: 'Meeting has already been ended' });
    }

    meeting.meetingEnded = true;
    meeting.meetingEndedAt = new Date();
    meeting.status = 'completed';

    if (meeting.liveCall?.callSessionId) {
      await CallSession.updateOne(
        { _id: meeting.liveCall.callSessionId },
        { $set: { status: 'ended', endedAt: new Date() } }
      );
      meeting.liveCall.endedAt = new Date();
    }

    await meeting.save();
    const aiSummaries = await generateAndPersistSummaries(meeting._id);

    res.status(200).send({
      message: 'Meeting ended successfully',
      meeting,
      aiSummaries
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Poll for updates (scribe minutes, transcript points, AI summary state)
router.get('/:meetingId/poll', authMiddleware, async (req, res) => {
  try {
    const { lastUpdate } = req.query;
    const lastUpdateDate = lastUpdate ? new Date(lastUpdate) : new Date(0);

    const [updates, transcriptUpdates, deleted, meeting] = await Promise.all([
      MeetingMinute.find({
        meeting: req.params.meetingId,
        isDeleted: false,
        source: { $in: ['scribe', null] },
        updatedAt: { $gt: lastUpdateDate }
      })
        .populate('createdBy', 'firstName lastName email')
        .sort({ order: 1 }),
      MeetingMinute.find({
        meeting: req.params.meetingId,
        isDeleted: false,
        source: 'livekit_stt',
        updatedAt: { $gt: lastUpdateDate }
      })
        .populate('createdBy', 'firstName lastName email')
        .sort({ createdAt: 1 }),
      MeetingMinute.find({
        meeting: req.params.meetingId,
        isDeleted: true,
        deletedAt: { $gt: lastUpdateDate }
      }).select('_id'),
      ScheduledMeeting.findById(req.params.meetingId)
        .select('currentScribe meetingStarted meetingEnded status meetingMode liveCall aiSummaries')
        .populate('currentScribe', 'firstName lastName email')
    ]);

    res.status(200).send({
      updates,
      transcriptUpdates,
      deleted: deleted.map((d) => d._id.toString()),
      aiSummaries: meeting?.aiSummaries || null,
      meetingState: {
        currentScribe: meeting?.currentScribe || null,
        meetingStarted: meeting?.meetingStarted || false,
        meetingEnded: meeting?.meetingEnded || false,
        status: meeting?.status || '',
        meetingMode: meeting?.meetingMode || 'online',
        liveCall: meeting?.liveCall || null
      },
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

module.exports = router;