// server/routes/calls.js
const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { AccessToken } = require('livekit-server-sdk');
const router = express.Router();

const auth = require('../middleware/auth');
const { User } = require('../models/user');
const { Conversation } = require('../models/conversation');
const { Message } = require('../models/message');
const { MessageMeta } = require('../models/messageMeta');
const { CallSession } = require('../models/callSession');
const { ScheduledMeeting } = require('../models/scheduledMeeting');

function buildBaseRoomPrefix(rawId) {
  const cleaned = String(rawId || 'room')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const suffix = crypto
    .createHash('sha1')
    .update(String(rawId || 'meetflow'))
    .digest('hex')
    .slice(0, 8);
  return `mf-${(cleaned || 'room').slice(0, 24)}-${suffix}`;
}

function buildUniqueRoomName(rawId) {
  const prefix = buildBaseRoomPrefix(rawId);
  const nonce = `${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
  return `${prefix}-${nonce}`;
}

function upsertParticipant(session, userId, status) {
  const uid = String(userId);
  const existing = (session.participants || []).find((p) => String(p.user) === uid);
  if (existing) {
    existing.status = status;
    if (status === 'joined') existing.joinedAt = new Date();
    if (status === 'left' || status === 'declined') existing.leftAt = new Date();
  } else {
    session.participants.push({
      user: userId,
      status,
      joinedAt: status === 'joined' ? new Date() : undefined
    });
  }
}

// POST /api/calls/token
router.post('/token', auth, async (req, res) => {
  try {
    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const wsUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !wsUrl) {
      return res.status(500).json({
        message: 'LIVEKIT_URL, LIVEKIT_API_KEY, or LIVEKIT_API_SECRET is not configured'
      });
    }

    const userId = String(req.user.id || req.user._id);
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const user = await User.findById(userObjectId).select('firstName lastName email role isActive');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isActive === false) return res.status(403).json({ message: 'Account is deactivated' });

    const {
      roomId,
      roomType = 'meeting',
      audioOnly = false,
      isOwner = false,
      joiningOnly = false
    } = req.body || {};

    if (!roomId) return res.status(400).json({ message: 'roomId is required' });

    const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
    const roomAdmin = Boolean(
      isOwner || ['admin', 'hod'].includes(String(user.role || '').toLowerCase())
    );

    let roomName = buildBaseRoomPrefix(`${roomType}-${roomId}`);
    let callSessionId = null;

    if (roomType === 'meeting' && mongoose.isValidObjectId(roomId)) {
      const meeting = await ScheduledMeeting.findById(roomId);
      if (!meeting) {
        return res.status(404).json({ message: 'Meeting not found' });
      }
      if (!meeting.meetingStarted) {
        return res.status(403).json({
          message: 'Meeting has not been started by the host yet.'
        });
      }
      if (meeting.meetingEnded || meeting.status === 'completed' || meeting.status === 'cancelled') {
        return res.status(400).json({
          message: 'This meeting has already ended.'
        });
      }

      let session = null;
      if (meeting.liveCall?.callSessionId) {
        session = await CallSession.findById(meeting.liveCall.callSessionId);
      }

      if (session && session.status !== 'ended') {
        roomName = session.roomName;
        upsertParticipant(session, userObjectId, 'joined');
        session.status = 'active';
        await session.save();
        callSessionId = String(session._id);
      } else {
        roomName = buildUniqueRoomName(`meet-${roomId}`);
        const targetIds = Array.from(
          new Set([
            ...(meeting.attendees || []).map((a) => String(a.user?._id || a.user)),
            ...(meeting.currentScribe ? [String(meeting.currentScribe)] : [])
          ])
        ).filter((uid) => uid && uid !== userId && mongoose.isValidObjectId(uid));

        session = await CallSession.create({
          host: userObjectId,
          roomName,
          callType: audioOnly ? 'audio' : 'video',
          isGroupCall: true,
          title: meeting.meeting_name,
          status: 'active',
          startedAt: new Date(),
          participants: [
            { user: userObjectId, status: 'joined', joinedAt: new Date() },
            ...targetIds.map((uid) => ({ user: uid, status: 'ringing' }))
          ]
        });

        meeting.liveCall = {
          provider: 'livekit',
          roomName,
          callSessionId: session._id,
          startedAt: new Date(),
          endedAt: null,
          ringedParticipantIds: targetIds
        };
        await meeting.save();
        callSessionId = String(session._id);
      }
    } else if (roomType === 'chat' && mongoose.isValidObjectId(roomId)) {
      const convObjectId = new mongoose.Types.ObjectId(roomId);
      const conv = await Conversation.findById(convObjectId).select('participants name isGroup');
      if (conv) {
        const callType = audioOnly ? 'audio' : 'video';
        const title = `${userName} started a ${callType} call`;
        let session = null;

        if (!joiningOnly) {
          await CallSession.updateMany(
            { conversation: conv._id, status: { $in: ['ringing', 'active'] } },
            { $set: { status: 'ended', endedAt: new Date() } }
          );

          roomName = buildUniqueRoomName(`${roomType}-${roomId}`);

          session = await CallSession.create({
            conversation: conv._id,
            host: userObjectId,
            roomName,
            callType,
            title,
            status: 'ringing',
            startedAt: new Date(),
            participants: conv.participants.map((pId) => ({
              user: pId,
              status: String(pId) === userId ? 'joined' : 'ringing',
              joinedAt: String(pId) === userId ? new Date() : undefined
            }))
          });

          const msg = await Message.create({
            conversation: conv._id,
            sender: userObjectId,
            text: audioOnly ? '📞 Audio call' : '📹 Video call'
          });

          await MessageMeta.findOneAndUpdate(
            { message: msg._id },
            {
              $setOnInsert: { conversation: conv._id, message: msg._id },
              $set: { callInfo: { callId: session._id, roomName, callType, title } }
            },
            { upsert: true, new: true, runValidators: true }
          );

          conv.lastMessage = msg._id;
          await conv.save();
        } else {
          session = await CallSession.findOne({
            conversation: conv._id,
            status: { $in: ['ringing', 'active'] }
          }).sort({ createdAt: -1 });

          if (!session) {
            return res.status(404).json({ message: 'No active call found for this conversation' });
          }

          roomName = session.roomName;
          upsertParticipant(session, userObjectId, 'joined');
          session.status = 'active';
          await session.save();
        }

        callSessionId = session?._id ? String(session._id) : null;
      }
    }

    const at = new AccessToken(apiKey, apiSecret, {
      identity: userId,
      name: userName,
      ttl: '4h'
    });

    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
      roomAdmin
    });

    const token = await at.toJwt();

    return res.json({
      provider: 'livekit',
      url: wsUrl,
      roomName,
      callSessionId,
      token,
      userName,
      userId,
      audioOnly: Boolean(audioOnly)
    });
  } catch (err) {
    console.error('[POST /api/calls/token]', err);
    return res.status(500).json({ message: err.message || 'Failed to create call token' });
  }
});

// GET /api/calls/incoming -> checks both chat calls and online scheduled meeting rings
router.get('/incoming', auth, async (req, res) => {
  try {
    const userId = String(req.user.id || req.user._id);
    if (!mongoose.isValidObjectId(userId)) return res.json({ call: null });
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);

    // 1. Check active online scheduled meetings ringing this user
    const convs = await Conversation.find({ participants: userObjectId })
      .select('_id name isGroup')
      .lean();
    const convIds = convs.map((c) => c._id);
    const convMap = new Map(convs.map((c) => [String(c._id), c]));

    const sessions = await CallSession.find({
      host: { $ne: userObjectId },
      status: { $in: ['ringing', 'active'] },
      createdAt: { $gte: fiveMinAgo },
      $or: [
        ...(convIds.length ? [{ conversation: { $in: convIds } }] : []),
        { 'participants.user': userObjectId }
      ]
    })
      .sort({ createdAt: -1 })
      .populate('host', 'firstName lastName email')
      .limit(10)
      .lean();

    const session = sessions.find((s) => {
      const myEntry = (s.participants || []).find((p) => String(p.user) === userId);
      return myEntry?.status !== 'joined' && myEntry?.status !== 'declined';
    });

    if (!session) return res.json({ call: null });

    const callerName =
      `${session.host?.firstName || ''} ${session.host?.lastName || ''}`.trim() ||
      session.host?.email ||
      'Someone';

    if (session.conversation) {
      const conv = convMap.get(String(session.conversation));
      return res.json({
        call: {
          callSessionId: String(session._id),
          roomId: String(session.conversation),
          roomType: 'chat',
          roomName: session.roomName,
          callType: session.callType || 'video',
          title: conv?.isGroup ? conv.name : callerName,
          callerName,
          isGroup: Boolean(conv?.isGroup),
          status: session.status
        }
      });
    }

    const meeting = await ScheduledMeeting.findOne({ 'liveCall.callSessionId': session._id })
      .select('_id meeting_name')
      .lean();

    if (!meeting) return res.json({ call: null });

    return res.json({
      call: {
        callSessionId: String(session._id),
        roomId: String(meeting._id),
        meetingId: String(meeting._id),
        roomType: 'meeting',
        roomName: session.roomName,
        callType: session.callType || 'video',
        title: meeting.meeting_name || session.title || 'Online Meeting',
        callerName,
        isGroup: true,
        status: session.status
      }
    });
  } catch (err) {
    console.error('[GET /api/calls/incoming]', err);
    return res.status(500).json({ message: 'Failed to check incoming calls' });
  }
});

// POST /api/calls/decline
router.post('/decline', auth, async (req, res) => {
  try {
    const userId = String(req.user.id || req.user._id);
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const { callSessionId, roomName } = req.body || {};

    const filter = {};
    if (callSessionId && mongoose.isValidObjectId(callSessionId)) {
      filter._id = new mongoose.Types.ObjectId(callSessionId);
    } else if (roomName) {
      filter.roomName = roomName;
    } else {
      return res.status(400).json({ message: 'callSessionId or roomName is required' });
    }

    const session = await CallSession.findOne(filter).sort({ createdAt: -1 });
    if (!session) return res.json({ ok: true });

    upsertParticipant(session, userObjectId, 'declined');
    await session.save();

    return res.json({ ok: true });
  } catch (err) {
    console.error('[POST /api/calls/decline]', err);
    return res.status(500).json({ message: 'Failed to decline call' });
  }
});

// POST /api/calls/leave
router.post('/leave', auth, async (req, res) => {
  try {
    const userId = String(req.user.id || req.user._id);
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const { roomId, roomName, callSessionId } = req.body || {};

    const filter = { status: { $in: ['ringing', 'active'] } };
    if (callSessionId && mongoose.isValidObjectId(callSessionId)) {
      filter._id = new mongoose.Types.ObjectId(callSessionId);
    } else if (roomName) {
      filter.roomName = roomName;
      if (roomId && mongoose.isValidObjectId(roomId)) {
        filter.conversation = new mongoose.Types.ObjectId(roomId);
      }
    } else {
      return res.status(400).json({ message: 'roomName or callSessionId is required' });
    }

    const session = await CallSession.findOne(filter).sort({ createdAt: -1 });
    if (!session) return res.json({ ok: true, ended: true, joinedCount: 0 });

    upsertParticipant(session, userObjectId, 'left');

    const joinedCount = (session.participants || []).filter((p) => p.status === 'joined').length;
    const isDirectChat = Boolean(session.conversation) && (session.participants || []).length <= 2;

    if (joinedCount === 0 && (isDirectChat || session.status === 'ringing')) {
      session.status = 'ended';
      session.endedAt = new Date();
    }

    await session.save();

    return res.json({
      ok: true,
      ended: session.status === 'ended',
      joinedCount
    });
  } catch (err) {
    console.error('[POST /api/calls/leave]', err);
    return res.status(500).json({ message: err.message || 'Failed to leave call' });
  }
});

// POST /api/calls/end
router.post('/end', auth, async (req, res) => {
  try {
    const { roomId, roomName, callSessionId } = req.body || {};
    if (!roomName && !callSessionId) {
      return res.status(400).json({ message: 'roomName or callSessionId is required' });
    }

    const filter = { status: { $in: ['ringing', 'active'] } };
    if (callSessionId && mongoose.isValidObjectId(callSessionId)) {
      filter._id = new mongoose.Types.ObjectId(callSessionId);
    } else {
      filter.roomName = roomName;
      if (roomId && mongoose.isValidObjectId(roomId)) {
        filter.conversation = new mongoose.Types.ObjectId(roomId);
      }
    }

    const result = await CallSession.updateMany(filter, {
      $set: { status: 'ended', endedAt: new Date() }
    });

    return res.json({
      ok: true,
      roomName: roomName || null,
      endedCount: result.modifiedCount ?? 0
    });
  } catch (err) {
    console.error('[POST /api/calls/end]', err);
    return res.status(500).json({ message: err.message || 'Failed to end call' });
  }
});

module.exports = router;