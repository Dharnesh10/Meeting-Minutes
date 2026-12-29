const router = require('express').Router();
const mongoose = require('mongoose');
const crypto = require('crypto');
const authMiddleware = require('../middleware/auth');
const { CallSession } = require('../models/callSession');
const { Conversation } = require('../models/conversation');
const { Message } = require('../models/message');
const { MessageMeta } = require('../models/messageMeta');
const { User } = require('../models/user');

const USER_SELECT = 'firstName lastName email facultyId role department';
const RING_TIMEOUT_MS = 90 * 1000; // 90 seconds

function getUserId(req) {
  return String(req.user?.id || req.user?._id || '');
}

function populateCall(query) {
  return query
    .populate({
      path: 'host',
      select: USER_SELECT,
      populate: { path: 'department', select: 'name code' }
    })
    .populate({
      path: 'participants.user',
      select: USER_SELECT,
      populate: { path: 'department', select: 'name code' }
    })
    .populate({
      path: 'participants.invitedBy',
      select: 'firstName lastName email'
    })
    .populate('conversation', 'name isGroup participants');
}

function buildRoomName(seed = '') {
  const prefix = (process.env.JITSI_ROOM_PREFIX || 'MeetRoom').replace(/[^a-zA-Z0-9_-]/g, '');
  const shortSeed = String(seed).slice(-6).replace(/[^a-zA-Z0-9]/g, '');
  const random = crypto.randomBytes(6).toString('hex');
  return `${prefix}-${shortSeed || 'call'}-${random}`;
}

async function cleanupStaleCalls() {
  const cutoff = new Date(Date.now() - RING_TIMEOUT_MS);
  // End ringing calls older than 90s where nobody besides host joined
  const staleRinging = await CallSession.find({
    status: 'ringing',
    createdAt: { $lt: cutoff }
  });

  for (const call of staleRinging) {
    const joinedCount = call.participants.filter((p) => p.status === 'joined').length;
    if (joinedCount <= 1) {
      call.status = 'ended';
      call.endedAt = new Date();
      await call.save();
    } else {
      call.status = 'active';
      await call.save();
    }
  }
}

async function canAccessCall(call, userId) {
  if (!call) return false;
  if (String(call.host) === userId) return true;
  if (call.participants.some((p) => String(p.user) === userId)) return true;
  if (call.conversation) {
    const conv = await Conversation.findById(call.conversation).select('participants');
    if (conv && conv.participants.some((p) => String(p) === userId)) {
      return true;
    }
  }
  return false;
}

// 1. Start a new audio/video call (or return the already active call for this conversation)
router.post('/start', authMiddleware, async (req, res) => {
  try {
    await cleanupStaleCalls();
    const currentUserId = getUserId(req);
    const {
      conversationId,
      callType = 'video',
      participantIds = [],
      title = ''
    } = req.body;

    const normalizedType = callType === 'audio' ? 'audio' : 'video';
    let conversation = null;
    let inviteIds = new Set(
      (Array.isArray(participantIds) ? participantIds : [])
        .map((id) => String(id))
        .filter((id) => mongoose.isValidObjectId(id) && id !== currentUserId)
    );

    if (conversationId) {
      if (!mongoose.isValidObjectId(conversationId)) {
        return res.status(400).send({ message: 'Invalid conversation ID' });
      }
      conversation = await Conversation.findById(conversationId).populate(
        'participants',
        'firstName lastName'
      );
      if (!conversation) {
        return res.status(404).send({ message: 'Conversation not found' });
      }
      if (!conversation.participants.some((p) => String(p._id) === currentUserId)) {
        return res.status(403).send({ message: 'Access denied' });
      }

      // If this conversation already has a live call, join it instead of duplicating
      const existingCall = await CallSession.findOne({
        conversation: conversation._id,
        status: { $in: ['ringing', 'active'] }
      }).sort({ updatedAt: -1 });

      if (existingCall) {
        const entry = existingCall.participants.find((p) => String(p.user) === currentUserId);
        if (entry) {
          entry.status = 'joined';
          entry.joinedAt = new Date();
          entry.leftAt = undefined;
        } else {
          existingCall.participants.push({
            user: currentUserId,
            status: 'joined',
            invitedBy: existingCall.host,
            invitedAt: new Date(),
            joinedAt: new Date()
          });
        }
        const joinedCount = existingCall.participants.filter((p) => p.status === 'joined').length;
        if (joinedCount >= 2) existingCall.status = 'active';
        await existingCall.save();

        const populatedExisting = await populateCall(CallSession.findById(existingCall._id));
        return res.status(200).send({ call: populatedExisting, alreadyActive: true });
      }

      for (const member of conversation.participants) {
        const idStr = String(member._id);
        if (idStr !== currentUserId) inviteIds.add(idStr);
      }
    }

    const validInvitees = inviteIds.size
      ? await User.find({
          _id: { $in: Array.from(inviteIds) },
          isActive: { $ne: false }
        }).select('_id')
      : [];

    const now = new Date();
    const participants = [
      {
        user: currentUserId,
        status: 'joined',
        invitedBy: currentUserId,
        invitedAt: now,
        joinedAt: now
      },
      ...validInvitees.map((u) => ({
        user: u._id,
        status: 'ringing',
        invitedBy: currentUserId,
        invitedAt: now
      }))
    ];

    let callTitle = title.trim();
    if (!callTitle && conversation) {
      if (conversation.isGroup) {
        callTitle = conversation.name || 'Group Call';
      } else if (conversation.participants.length === 1) {
        callTitle = 'Personal Meeting Room';
      } else {
        const other = conversation.participants.find((p) => String(p._id) !== currentUserId);
        callTitle = other
          ? `${other.firstName} ${other.lastName}`.trim()
          : `${normalizedType === 'video' ? 'Video' : 'Audio'} Call`;
      }
    }
    if (!callTitle) {
      callTitle = normalizedType === 'video' ? 'Video Call' : 'Audio Call';
    }

    const isGroupCall = Boolean(conversation?.isGroup) || participants.length > 2;
    const isSolo = participants.length === 1;

    const call = new CallSession({
      conversation: conversation?._id,
      title: callTitle,
      roomName: buildRoomName(conversation?._id || currentUserId),
      callType: normalizedType,
      isGroupCall,
      host: currentUserId,
      status: isSolo ? 'active' : 'ringing',
      participants,
      startedAt: now
    });
    await call.save();

    // Post a call card inside the conversation so members can join from chat
    let callMessage = null;
    if (conversation) {
      const msgText =
        normalizedType === 'video' ? '📹 Video call started' : '📞 Audio call started';

      callMessage = new Message({
        conversation: conversation._id,
        sender: currentUserId,
        text: msgText
      });
      await callMessage.save();

      await MessageMeta.create({
        conversation: conversation._id,
        message: callMessage._id,
        callInfo: {
          callId: call._id,
          callType: normalizedType,
          roomName: call.roomName,
          title: callTitle
        }
      });

      conversation.lastMessage = callMessage._id;
      await conversation.save();
    }

    const populatedCall = await populateCall(CallSession.findById(call._id));
    return res.status(201).send({ call: populatedCall, callMessageId: callMessage?._id || null });
  } catch (err) {
    console.error('Start call error:', err);
    return res.status(500).send({ message: 'Failed to start call' });
  }
});

// 2. Poll incoming ringing calls + active calls across user's conversations
router.get('/incoming', authMiddleware, async (req, res) => {
  try {
    await cleanupStaleCalls();
    const currentUserId = getUserId(req);
    const ringCutoff = new Date(Date.now() - RING_TIMEOUT_MS);

    const [incomingCalls, userConversations] = await Promise.all([
      populateCall(
        CallSession.find({
          status: { $in: ['ringing', 'active'] },
          participants: {
            $elemMatch: {
              user: currentUserId,
              status: 'ringing',
              invitedAt: { $gte: ringCutoff }
            }
          }
        }).sort({ updatedAt: -1 })
      ),
      Conversation.find({ participants: currentUserId }).select('_id').lean()
    ]);

    const convIds = userConversations.map((c) => c._id);
    const activeConversationCalls = convIds.length
      ? await CallSession.find({
          conversation: { $in: convIds },
          status: { $in: ['ringing', 'active'] }
        })
          .select('conversation title callType roomName status host participants startedAt')
          .populate('host', 'firstName lastName')
          .lean()
      : [];

    const activeSummaries = activeConversationCalls.map((call) => ({
      _id: call._id,
      conversation: String(call.conversation),
      title: call.title,
      callType: call.callType,
      roomName: call.roomName,
      status: call.status,
      host: call.host,
      joinedCount: call.participants.filter((p) => p.status === 'joined').length,
      participantCount: call.participants.length
    }));

    return res.status(200).send({
      incomingCalls,
      activeConversationCalls: activeSummaries
    });
  } catch (err) {
    console.error('Incoming calls poll error:', err);
    return res.status(500).send({ message: 'Failed to check calls' });
  }
});

// 3. Get single call session details (for live participant status updates)
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid call ID' });
    }

    const rawCall = await CallSession.findById(req.params.id);
    if (!rawCall) {
      return res.status(404).send({ message: 'Call not found' });
    }
    if (!(await canAccessCall(rawCall, currentUserId))) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const populated = await populateCall(CallSession.findById(rawCall._id));
    return res.status(200).send(populated);
  } catch (err) {
    console.error('Fetch call error:', err);
    return res.status(500).send({ message: 'Failed to fetch call' });
  }
});

// 4. Join / accept a call
router.post('/:id/join', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid call ID' });
    }

    const call = await CallSession.findById(req.params.id);
    if (!call) {
      return res.status(404).send({ message: 'Call not found' });
    }
    if (call.status === 'ended') {
      return res.status(400).send({ message: 'This call has already ended' });
    }
    if (!(await canAccessCall(call, currentUserId))) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const now = new Date();
    const entry = call.participants.find((p) => String(p.user) === currentUserId);
    if (entry) {
      entry.status = 'joined';
      entry.joinedAt = now;
      entry.leftAt = undefined;
    } else {
      call.participants.push({
        user: currentUserId,
        status: 'joined',
        invitedBy: call.host,
        invitedAt: now,
        joinedAt: now
      });
    }

    if (call.participants.filter((p) => p.status === 'joined').length >= 1) {
      call.status = 'active';
    }
    if (call.participants.length > 2) {
      call.isGroupCall = true;
    }

    await call.save();
    const populated = await populateCall(CallSession.findById(call._id));
    return res.status(200).send(populated);
  } catch (err) {
    console.error('Join call error:', err);
    return res.status(500).send({ message: 'Failed to join call' });
  }
});

// 5. Decline an incoming call
router.post('/:id/decline', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid call ID' });
    }

    const call = await CallSession.findById(req.params.id);
    if (!call) {
      return res.status(404).send({ message: 'Call not found' });
    }

    const entry = call.participants.find((p) => String(p.user) === currentUserId);
    if (entry) {
      entry.status = 'declined';
      entry.leftAt = new Date();
    }

    // For a 1-on-1 call where the sole callee declined before joining, end the call
    const otherRingingOrJoined = call.participants.some(
      (p) =>
        String(p.user) !== String(call.host) &&
        (p.status === 'ringing' || p.status === 'joined')
    );
    if (!call.isGroupCall && call.participants.length <= 2 && !otherRingingOrJoined) {
      call.status = 'ended';
      call.endedAt = new Date();
    }

    await call.save();
    const populated = await populateCall(CallSession.findById(call._id));
    return res.status(200).send(populated);
  } catch (err) {
    console.error('Decline call error:', err);
    return res.status(500).send({ message: 'Failed to decline call' });
  }
});

// 6. Leave a call (ends the call if nobody remains joined)
router.post('/:id/leave', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid call ID' });
    }

    const call = await CallSession.findById(req.params.id);
    if (!call) {
      return res.status(404).send({ message: 'Call not found' });
    }

    const entry = call.participants.find((p) => String(p.user) === currentUserId);
    if (entry) {
      entry.status = 'left';
      entry.leftAt = new Date();
    }

    const stillJoined = call.participants.some((p) => p.status === 'joined');
    const hostCancelledBeforeAnswer =
      String(call.host) === currentUserId && call.status === 'ringing';

    if (!stillJoined || hostCancelledBeforeAnswer) {
      call.status = 'ended';
      call.endedAt = new Date();
    }

    await call.save();
    const populated = await populateCall(CallSession.findById(call._id));
    return res.status(200).send(populated);
  } catch (err) {
    console.error('Leave call error:', err);
    return res.status(500).send({ message: 'Failed to leave call' });
  }
});

// 7. End call for everyone (host only)
router.post('/:id/end', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid call ID' });
    }

    const call = await CallSession.findById(req.params.id);
    if (!call) {
      return res.status(404).send({ message: 'Call not found' });
    }
    if (String(call.host) !== currentUserId) {
      return res.status(403).send({ message: 'Only the call host can end the call for everyone' });
    }

    const now = new Date();
    call.status = 'ended';
    call.endedAt = now;
    for (const p of call.participants) {
      if (p.status === 'joined' || p.status === 'ringing') {
        p.status = 'left';
        p.leftAt = now;
      }
    }

    await call.save();
    const populated = await populateCall(CallSession.findById(call._id));
    return res.status(200).send(populated);
  } catch (err) {
    console.error('End call error:', err);
    return res.status(500).send({ message: 'Failed to end call' });
  }
});

// 8. Mid-call invite: search & click any signed-up user to add them to the meeting
router.post('/:id/invite', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { userId } = req.body;

    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(userId)) {
      return res.status(400).send({ message: 'Invalid call or user ID' });
    }

    const call = await CallSession.findById(req.params.id);
    if (!call) {
      return res.status(404).send({ message: 'Call not found' });
    }
    if (call.status === 'ended') {
      return res.status(400).send({ message: 'This call has already ended' });
    }
    if (!(await canAccessCall(call, currentUserId))) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const userToInvite = await User.findById(userId).select('_id isActive');
    if (!userToInvite || userToInvite.isActive === false) {
      return res.status(404).send({ message: 'User not found' });
    }

    const now = new Date();
    const existing = call.participants.find((p) => String(p.user) === String(userId));
    if (existing) {
      if (existing.status !== 'joined') {
        existing.status = 'ringing';
        existing.invitedBy = currentUserId;
        existing.invitedAt = now;
        existing.leftAt = undefined;
      }
    } else {
      call.participants.push({
        user: userId,
        status: 'ringing',
        invitedBy: currentUserId,
        invitedAt: now
      });
    }

    if (call.participants.length > 2) {
      call.isGroupCall = true;
    }

    await call.save();
    const populated = await populateCall(CallSession.findById(call._id));
    return res.status(200).send(populated);
  } catch (err) {
    console.error('Invite to call error:', err);
    return res.status(500).send({ message: 'Failed to invite user to call' });
  }
});

module.exports = router;