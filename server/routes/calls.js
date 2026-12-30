// server/routes/calls.js
const express = require('express');
const crypto = require('crypto');
const router = express.Router();

const auth = require('../middleware/auth');
const { User } = require('../models/user');

const DAILY_API_BASE = 'https://api.daily.co/v1';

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

async function dailyRequest(path, method = 'GET', body = null) {
  const apiKey = process.env.DAILY_API_KEY;
  if (!apiKey) {
    const err = new Error('DAILY_API_KEY is not configured on the server');
    err.status = 500;
    throw err;
  }

  const res = await fetch(`${DAILY_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.info || `Daily API error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function getOrCreateDailyRoom(roomName, expSeconds) {
  try {
    return await dailyRequest(`/rooms/${encodeURIComponent(roomName)}`, 'GET');
  } catch (err) {
    if (err.status !== 404) throw err;
  }

  return dailyRequest('/rooms', 'POST', {
    name: roomName,
    privacy: 'private',
    properties: {
      exp: expSeconds,
      enable_chat: true,
      enable_screenshare: true,
      start_audio_off: false,
      start_video_off: false
    }
  });
}

// POST /api/calls/token
router.post('/token', auth, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).select('firstName lastName email role isActive');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Account is deactivated' });
    }

    const { roomId, roomType = 'meeting', audioOnly = false, isOwner = false } = req.body || {};
    if (!roomId) {
      return res.status(400).json({ message: 'roomId is required' });
    }

    const roomName = buildRoomName(`${roomType}-${roomId}`);
    const nowSec = Math.floor(Date.now() / 1000);
    const expSec = nowSec + 60 * 60 * 4; // 4 hours

    const room = await getOrCreateDailyRoom(roomName, expSec);
    const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
    const ownerFlag = Boolean(
      isOwner || ['admin', 'hod'].includes(String(user.role || '').toLowerCase())
    );

    const tokenData = await dailyRequest('/meeting-tokens', 'POST', {
      properties: {
        room_name: room.name,
        user_name: userName,
        is_owner: ownerFlag,
        enable_screenshare: true,
        start_video_off: Boolean(audioOnly),
        exp: expSec
      }
    });

    return res.json({
      provider: 'daily',
      roomName: room.name,
      url: room.url,
      token: tokenData.token
    });
  } catch (err) {
    console.error('[POST /api/calls/token]', err);
    return res.status(err.status || 500).json({
      message: err.message || 'Failed to create Daily call token'
    });
  }
});

// DELETE /api/calls/rooms/:roomName (optional host cleanup)
router.delete('/rooms/:roomName', auth, async (req, res) => {
  try {
    const roomName = String(req.params.roomName || '').trim();
    if (!roomName) {
      return res.status(400).json({ message: 'roomName is required' });
    }
    await dailyRequest(`/rooms/${encodeURIComponent(roomName)}`, 'DELETE');
    return res.json({ message: 'Room deleted', roomName });
  } catch (err) {
    console.error('[DELETE /api/calls/rooms/:roomName]', err);
    return res.status(err.status || 500).json({
      message: err.message || 'Failed to delete Daily room'
    });
  }
});

module.exports = router;