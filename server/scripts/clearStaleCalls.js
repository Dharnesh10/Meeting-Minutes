// server/scripts/clearStaleCalls.js
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config(); // fallback if .env is in cwd

const mongoose = require('mongoose');
const { User } = require('../models/user');
const { CallSession } = require('../models/callSession');

// Optional: pass user IDs via CLI args (`node server/scripts/clearStaleCalls.js <id1> <id2>`),
// or leave empty to clear all open call sessions.
const targetIds = process.argv
  .slice(2)
  .filter((id) => mongoose.isValidObjectId(id))
  .map((id) => new mongoose.Types.ObjectId(id));

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set in server/.env or .env');
  }

  await mongoose.connect(uri);
  const now = new Date();

  const sessionFilter = {
    status: { $in: ['ringing', 'active'] },
    ...(targetIds.length ? { 'participants.user': { $in: targetIds } } : {})
  };

  const sessions = await CallSession.find(sessionFilter);
  const affectedUserIds = new Set(targetIds.map((id) => String(id)));

  for (const session of sessions) {
    for (const p of session.participants || []) {
      if (p?.user && (p.status === 'joined' || p.status === 'ringing')) {
        if (!targetIds.length || affectedUserIds.has(String(p.user))) {
          p.status = 'left';
          p.leftAt = now;
        }
        affectedUserIds.add(String(p.user));
      }
    }
    session.status = 'ended';
    session.endedAt = now;
    await session.save();
  }

  const userIdsToReset = Array.from(affectedUserIds)
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  const userUpdateFilter = userIdsToReset.length
    ? { _id: { $in: userIdsToReset } }
    : { inCall: true };

  const userRes = await User.updateMany(userUpdateFilter, {
    $set: { inCall: false }
  });

  console.log({
    endedSessions: sessions.length,
    usersCleared: userRes.modifiedCount
  });

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});