const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config(); // fallback to cwd .env if present

const mongoose = require('mongoose');
const { User } = require('../models/user');
const { CallSession } = require('../models/callSession');

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set in server/.env or .env');
  }

  await mongoose.connect(uri);

  const now = Date.now();
  const twoMinAgo = new Date(now - 2 * 60 * 1000);
  const tenMinAgo = new Date(now - 10 * 60 * 1000);

  const offlineRes = await User.updateMany(
    {
      presence: { $nin: ['dnd', 'offline'] },
      $or: [
        { lastSeen: { $exists: false } },
        { lastSeen: null },
        { lastSeen: { $lt: tenMinAgo } }
      ]
    },
    { $set: { presence: 'offline', inCall: false } }
  );

  const awayRes = await User.updateMany(
    {
      inCall: { $ne: true },
      presence: { $in: ['available', 'brb'] },
      lastSeen: { $lt: twoMinAgo, $gte: tenMinAgo }
    },
    { $set: { presence: 'away' } }
  );

  const activeSessions = await CallSession.find({
    status: { $in: ['ringing', 'active'] }
  })
    .select('participants.user participants.status')
    .lean();

  const activeUserIds = [];
  for (const s of activeSessions) {
    for (const p of s.participants || []) {
      if (p?.user && (p.status === 'joined' || p.status === 'ringing')) {
        activeUserIds.push(p.user);
      }
    }
  }

  const callCleanupRes = await User.updateMany(
    { inCall: true, _id: { $nin: activeUserIds } },
    { $set: { inCall: false } }
  );

  console.log({
    markedOffline: offlineRes.modifiedCount,
    markedAway: awayRes.modifiedCount,
    clearedStaleInCall: callCleanupRes.modifiedCount
  });

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});