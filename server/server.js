// server/server.js
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const authMiddleware = require('./middleware/auth');
const { User } = require('./models/user');
const userActivityModel = require('./models/userActivity');
const UserActivity = userActivityModel.UserActivity || userActivityModel;

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const departmentRoutes = require('./routes/departments');
const venueRoutes = require('./routes/venues');
const scheduledMeetingRoutes = require('./routes/scheduledMeetings');
const meetingMinutesRoutes = require('./routes/meetingMinutes');
const userActivityRoutes = require('./routes/userActivity');
const notificationRoutes = require('./routes/notifications');
const taskRoutes = require('./routes/tasks');
// from 2027
const messageRoutes = require('./routes/messages');
const callRoutes = require('./routes/calls');
const adminRoutes = require('./routes/admin');

// Unified auto-complete service
const { startAutoCompleteMeetingService } = require('./services/autoCompleteMeeting');

const app = express();

// Middleware
const corsOptions = {
  origin: [
    'https://meeting-minutes-red.vercel.app',
    'http://localhost:5173',
    'http://localhost:3000'
  ],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/meetings', scheduledMeetingRoutes);
app.use('/api/minutes', meetingMinutesRoutes);
app.use('/api/attendance', userActivityRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/tasks', taskRoutes);
// from 2027
app.use('/api/messages', messageRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/admin', adminRoutes);

// Get current user info (live privileges + passwordHash excluded)
app.get('/api/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId)
      .select('-passwordHash')
      .populate('department', 'name code hod actingHod actingHodUntil')
      .populate('position', 'name code permissions hierarchyLevel')
      .populate('actingHodDepartment', 'name code');

    if (!user) {
      return res.status(404).send({ message: 'User not found' });
    }

    if (user.isActive === false) {
      return res.status(403).send({
        message: 'Your account has been deactivated. Contact an administrator.'
      });
    }

    const actingActive =
      typeof user.hasActiveActingHod === 'function'
        ? user.hasActiveActingHod()
        : Boolean(
            user.isActingHod &&
              (!user.actingHodUntil || new Date(user.actingHodUntil) > new Date())
          );

    const payload = user.toObject();
    payload.isAdmin = Boolean(
      user.isAdmin ||
        user.position?.permissions?.isAdmin ||
        String(user.role || '').toLowerCase() === 'admin'
    );
    payload.isActingHod = actingActive;
    payload.canApproveMeetings = Boolean(
      user.canApproveMeetings ||
        user.position?.permissions?.canApproveMeetings ||
        user.position?.permissions?.isHodLevel ||
        actingActive
    );

    return res.status(200).send(payload);
  } catch (err) {
    console.error('[/api/me] error:', err);
    return res.status(500).send({ message: 'Server error' });
  }
});

// Health check
app.get('/health', (req, res) => res.status(200).send({ status: 'OK' }));

// 404 & Error Handlers
app.use((req, res) => res.status(404).send({ message: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send({ message: 'Something went wrong!' });
});

// Database connection & background services
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/meeting-system';
const PORT = process.env.PORT || 5000;

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log('✅ MongoDB connected successfully');

    // Start unified auto-complete service after DB is ready
    startAutoCompleteMeetingService();

    // Attendance heartbeat cleanup (every 30s)
    setInterval(async () => {
      if (mongoose.connection.readyState !== 1) return;
      try {
        const staleThreshold = new Date(Date.now() - 30000);
        await UserActivity.updateMany(
          { isCurrentlyActive: true, lastHeartbeat: { $lt: staleThreshold } },
          { $set: { isCurrentlyActive: false } }
        );
      } catch (err) {
        console.error('Stale cleanup error:', err);
      }
    }, 30000);
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err);
  });

  // Attendance heartbeat cleanup (every 30s)
    setInterval(async () => {
      if (mongoose.connection.readyState !== 1) return;
      try {
        const now = Date.now();
        const activityStaleThreshold = new Date(now - 30000);
        const awayThreshold = new Date(now - 2 * 60 * 1000);
        const offlineThreshold = new Date(now - 10 * 60 * 1000);

        await Promise.all([
          UserActivity.updateMany(
            { isCurrentlyActive: true, lastHeartbeat: { $lt: activityStaleThreshold } },
            { $set: { isCurrentlyActive: false } }
          ),
          // Downgrade idle Available/BRB users to Away after 2 minutes
          User.updateMany(
            {
              inCall: { $ne: true },
              presence: { $in: ['available', 'brb'] },
              lastSeen: { $lt: awayThreshold, $gte: offlineThreshold }
            },
            { $set: { presence: 'away' } }
          ),
          // Downgrade inactive users (except explicit DND) to Offline after 10 minutes
          User.updateMany(
            {
              presence: { $nin: ['dnd', 'offline'] },
              $or: [
                { lastSeen: { $lt: offlineThreshold } },
                { lastSeen: { $exists: false } },
                { lastSeen: null }
              ]
            },
            { $set: { presence: 'offline', inCall: false } }
          )
        ]);
      } catch (err) {
        console.error('Stale cleanup error:', err);
      }
    }, 30000);

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log('⏱️  Auto-cleanup running every 60 seconds');
});

module.exports = app;