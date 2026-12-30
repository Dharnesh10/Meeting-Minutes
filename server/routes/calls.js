// server/routes/calls.js
const express = require('express');
const crypto = require('crypto');
const { AccessToken } = require('livekit-server-sdk');
const router = express.Router();

const auth = require('../middleware/auth');
const { User } = require('../models/user');

function resolveMessageModel() {
  const candidates = [
    '../models/message',
    '../models/Message'
  ];

  for (const modPath of candidates) {
    try {
      const loaded = require(modPath);
      const model = loaded?.Message || loaded?.default || loaded;
      if (model && typeof model.findOne === 'function') {
        return model;
      }
    } catch {
      // Try next candidate path
    }
  }
  return null;
}

const Message = resolveMessageModel();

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
        message: 'LIVEKIT_URL, LIVEKIT_API_KEY, or LIVEKIT_API_SECRET is not configured on the server'
      });
    }

    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).select('firstName lastName email role isActive');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    const {
      roomId,
      roomType = 'meeting',
      audioOnly = false,
      isOwner = false,
      joiningOnly = false
    } = req.body || {};

    if (!roomId) {
      return res.status(400).json({ message: 'roomId is required' });
    }

    const roomName = buildRoomName(`${roomType}-${roomId}`);
    const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
    const roomAdmin = Boolean(
      isOwner || ['admin', 'hod'].includes(String(user.role || '').toLowerCase())
    );

    const at = new AccessToken(apiKey, apiSecret, {
      identity: String(userId),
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
            { $inc: { 'callInfo.joinedCount': 1 } }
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
              status: 'active',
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
          { $inc: { 'callInfo.joinedCount': 1 } }
        );
      }
    }

    return res.json({
      provider: 'livekit',
      url: wsUrl,
      roomName,
      token,
      userName,
      userId: String(userId),
      audioOnly: Boolean(audioOnly)
    });
  } catch (err) {
    console.error('[POST /api/calls/token]', err);
    return res.status(500).json({
      message: err.message || 'Failed to create LiveKit call token'
    });
  }
});

// POST /api/calls/end
router.post('/end', auth, async (req, res) => {
  try {
    const { roomId, roomName } = req.body || {};
    if (!roomName) {
      return res.status(400).json({ message: 'roomName is required' });
    }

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