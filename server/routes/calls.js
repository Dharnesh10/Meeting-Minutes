// server/routes/calls.js
const express = require('express');
const crypto = require('crypto');
const { AccessToken } = require('livekit-server-sdk');
const router = express.Router();

const auth = require('../middleware/auth');
const { User } = require('../models/user');
const Conversation = require('../models/conversation'); // adjust path if needed

function resolveModel(paths, exportName) {
  for (const modPath of paths) {
    try {
      const loaded = require(modPath);
      const model = loaded?.[exportName] || loaded?.default || loaded;
      if (model && typeof model.findOne === 'function') {
        return model;
      }
    } catch {
      // try next path
    }
  }
  return null;
}

const Message = resolveModel(['../models/message', '../models/Message'], 'Message');
const ConvModel =
  Conversation && typeof Conversation.find === 'function'
    ? Conversation
    : resolveModel(['../models/conversation', '../models/Conversation'], 'Conversation');

function buildRoomName(rawId) {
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
  return `mf-${(cleaned || 'room').slice(0, 32)}-${suffix}`;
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
    const user = await User.findById(userId).select('firstName lastName email role isActive');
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

    const roomName = buildRoomName(`${roomType}-${roomId}`);
    const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
    const roomAdmin = Boolean(
      isOwner || ['admin', 'hod'].includes(String(user.role || '').toLowerCase())
    );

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

    if (roomType === 'chat' && Message) {
      if (!joiningOnly) {
        const existingActive = await Message.findOne({
          conversation: roomId,
          'callInfo.callId': roomName,
          'callInfo.status': { $in: ['ringing', 'active'] }
        });

        if (existingActive) {
          await Message.updateOne(
            { _id: existingActive._id },
            { $set: { 'callInfo.status': 'active' }, $inc: { 'callInfo.joinedCount': 1 } }
          );
        } else {
          await Message.create({
            conversation: roomId,
            sender: userId,
            text: audioOnly ? '📞 Audio call' : '📹 Video call',
            callInfo: {
              callId: roomName,
              callType: audioOnly ? 'audio' : 'video',
              title: `${userName} started a ${audioOnly ? 'audio' : 'video'} call`,
              status: 'ringing',
              joinedCount: 1
            }
          });
        }
      } else {
        await Message.updateOne(
          {
            conversation: roomId,
            'callInfo.callId': roomName,
            'callInfo.status': { $in: ['ringing', 'active'] }
          },
          { $set: { 'callInfo.status': 'active' }, $inc: { 'callInfo.joinedCount': 1 } }
        );
      }
    }

    return res.json({
      provider: 'livekit',
      url: wsUrl,
      roomName,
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

// GET /api/calls/incoming — polled every ~2.5s by logged-in clients
router.get('/incoming', auth, async (req, res) => {
  try {
    if (!Message || !ConvModel) {
      return res.json({ call: null });
    }

    const userId = String(req.user.id || req.user._id);
    const convs = await ConvModel.find({ participants: userId }).select('_id name isGroup').lean();
    if (!convs.length) return res.json({ call: null });

    const convIds = convs.map((c) => c._id);
    const convMap = new Map(convs.map((c) => [String(c._id), c]));

    // Only surface calls started within the last 5 minutes that the user did not start
    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const callMsg = await Message.findOne({
      conversation: { $in: convIds },
      sender: { $ne: userId },
      createdAt: { $gte: fiveMinAgo },
      'callInfo.status': { $in: ['ringing', 'active'] }
    })
      .sort({ createdAt: -1 })
      .populate('sender', 'firstName lastName email')
      .lean();

    if (!callMsg?.callInfo?.callId) {
      return res.json({ call: null });
    }

    const conv = convMap.get(String(callMsg.conversation));
    const callerName =
      `${callMsg.sender?.firstName || ''} ${callMsg.sender?.lastName || ''}`.trim() ||
      callMsg.sender?.email ||
      'Someone';

    return res.json({
      call: {
        messageId: callMsg._id,
        roomId: callMsg.conversation,
        roomName: callMsg.callInfo.callId,
        callType: callMsg.callInfo.callType || 'video',
        title: conv?.isGroup ? conv.name : callerName,
        callerName,
        isGroup: Boolean(conv?.isGroup),
        status: callMsg.callInfo.status
      }
    });
  } catch (err) {
    console.error('[GET /api/calls/incoming]', err);
    return res.status(500).json({ message: 'Failed to check incoming calls' });
  }
});

// POST /api/calls/end
router.post('/end', auth, async (req, res) => {
  try {
    const { roomId, roomName } = req.body || {};
    if (!roomName) return res.status(400).json({ message: 'roomName is required' });

    if (Message) {
      const filter = { 'callInfo.callId': roomName };
      if (roomId) filter.conversation = roomId;
      await Message.updateMany(filter, { $set: { 'callInfo.status': 'ended' } });
    }

    return res.json({ ok: true, roomName });
  } catch (err) {
    console.error('[POST /api/calls/end]', err);
    return res.status(500).json({ message: err.message || 'Failed to end call' });
  }
});

module.exports = router;