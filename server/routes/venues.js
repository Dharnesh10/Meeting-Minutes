const router = require('express').Router();
const authMiddleware = require('../middleware/auth');
const { Venue } = require('../models/venue');
const { ScheduledMeeting } = require('../models/scheduledMeeting');
const { User } = require('../models/user');

function parseIstDate(rawValue) {
  const raw = String(rawValue || '').trim();
  if (!raw) return new Date(NaN);
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(raw);
  const normalized = hasOffset ? raw : `${raw.replace(' ', 'T')}+05:30`;
  return new Date(normalized);
}

// Get all active venues enriched with live active-meeting occupancy state
router.get('/', authMiddleware, async (req, res) => {
  try {
    const [venues, activeMeetings] = await Promise.all([
      Venue.find({ isActive: true }).sort({ name: 1 }).lean(),
      ScheduledMeeting.find({
        meetingMode: 'offline',
        meetingStarted: true,
        meetingEnded: { $ne: true },
        status: 'approved',
        venue: { $ne: null }
      })
        .select('venue meeting_name meeting_host_name')
        .lean()
    ]);

    const activeByVenue = new Map(
      activeMeetings.map((m) => [
        String(m.venue),
        {
          meetingName: m.meeting_name || 'Active Meeting',
          hostName: m.meeting_host_name || ''
        }
      ])
    );

    const enrichedVenues = venues.map((venue) => {
      const activeInfo = activeByVenue.get(String(venue._id));
      return {
        ...venue,
        isActiveMeeting: Boolean(activeInfo),
        activeMeetingName: activeInfo?.meetingName || '',
        activeMeetingHost: activeInfo?.hostName || ''
      };
    });

    res.status(200).send(enrichedVenues);
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Check venue availability - FIXED TO EXCLUDE CURRENT MEETING WHEN EDITING
router.post('/check-availability', authMiddleware, async (req, res) => {
  try {
    const { venueId, startTime, duration, excludeMeetingId } = req.body;

    if (!venueId || !startTime || !duration) {
      return res.status(400).send({ message: 'Venue, start time, and duration are required' });
    }

    const activeQuery = {
      venue: venueId,
      meetingMode: 'offline',
      meetingStarted: true,
      meetingEnded: { $ne: true },
      status: 'approved'
    };
    if (excludeMeetingId) {
      activeQuery._id = { $ne: excludeMeetingId };
    }

    const activeMeeting = await ScheduledMeeting.findOne(activeQuery)
      .select('meeting_name meeting_host_name meeting_datetime meeting_end_datetime');

    if (activeMeeting) {
      return res.status(200).send({
        available: false,
        isActiveMeeting: true,
        activeMeetingName: activeMeeting.meeting_name,
        conflicts: [
          {
            meeting_name: activeMeeting.meeting_name,
            meeting_datetime: activeMeeting.meeting_datetime,
            meeting_end_datetime: activeMeeting.meeting_end_datetime,
            host: activeMeeting.meeting_host_name || 'Host'
          }
        ]
      });
    }

    const startDate = parseIstDate(startTime);
    const endDate = new Date(startDate.getTime() + duration * 60000);

    // Build query to find conflicting meetings
    const query = {
      venue: venueId,
      status: { $in: ['pending_approval', 'approved'] },
      $or: [
        {
          // Meeting starts during this time slot
          meeting_datetime: { $gte: startDate, $lt: endDate }
        },
        {
          // Meeting ends during this time slot
          meeting_end_datetime: { $gt: startDate, $lte: endDate }
        },
        {
          // Meeting spans this entire time slot
          meeting_datetime: { $lte: startDate },
          meeting_end_datetime: { $gte: endDate }
        }
      ]
    };

    // CRITICAL FIX: Exclude the current meeting when editing
    if (excludeMeetingId) {
      query._id = { $ne: excludeMeetingId };
    }

    const conflicts = await ScheduledMeeting.find(query)
      .populate('createdBy', 'firstName lastName');

    if (conflicts.length > 0) {
      return res.status(200).send({
        available: false,
        isActiveMeeting: false,
        conflicts: conflicts.map((m) => ({
          meeting_name: m.meeting_name,
          meeting_datetime: m.meeting_datetime,
          meeting_end_datetime: m.meeting_end_datetime,
          host: `${m.createdBy?.firstName || ''} ${m.createdBy?.lastName || ''}`.trim()
        }))
      });
    }

    res.status(200).send({ available: true, isActiveMeeting: false });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Get available venues for a time slot
router.post('/available', authMiddleware, async (req, res) => {
  try {
    const { startTime, duration } = req.body;

    if (!startTime || !duration) {
      return res.status(400).send({ message: 'Start time and duration are required' });
    }

    const startDate = parseIstDate(startTime);
    const endDate = new Date(startDate.getTime() + duration * 60000);

    const [allVenues, bookedVenues, activeMeetings] = await Promise.all([
      Venue.find({ isActive: true }).lean(),
      ScheduledMeeting.distinct('venue', {
        status: { $in: ['pending_approval', 'approved'] },
        $or: [
          { meeting_datetime: { $gte: startDate, $lt: endDate } },
          { meeting_end_datetime: { $gt: startDate, $lte: endDate } },
          { meeting_datetime: { $lte: startDate }, meeting_end_datetime: { $gte: endDate } }
        ]
      }),
      ScheduledMeeting.find({
        meetingMode: 'offline',
        meetingStarted: true,
        meetingEnded: { $ne: true },
        status: 'approved',
        venue: { $ne: null }
      })
        .select('venue meeting_name')
        .lean()
    ]);

    const bookedVenueIds = new Set(bookedVenues.filter(Boolean).map((v) => String(v)));
    const activeByVenue = new Map(
      activeMeetings.map((m) => [String(m.venue), m.meeting_name || 'Active Meeting'])
    );

    const availableVenues = allVenues.map((venue) => {
      const id = String(venue._id);
      const activeMeetingName = activeByVenue.get(id) || '';
      const isActiveMeeting = Boolean(activeMeetingName);
      return {
        ...venue,
        isActiveMeeting,
        activeMeetingName,
        isAvailable: !bookedVenueIds.has(id) && !isActiveMeeting
      };
    });

    res.status(200).send(availableVenues);
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

// Create venue (Admin only)
router.post('/', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.role !== 'Admin') {
      return res.status(403).send({ message: 'Access denied. Admin only.' });
    }

    const { name, code, capacity, facilities, floor, building } = req.body;

    const venue = new Venue({
      name,
      code,
      capacity,
      facilities,
      floor,
      building
    });

    await venue.save();

    res.status(201).send({
      message: 'Venue created successfully',
      venue
    });
  } catch (err) {
    console.error(err);
    if (err.code === 11000) {
      return res.status(400).send({ message: 'Venue already exists' });
    }
    res.status(500).send({ message: 'Server error' });
  }
});

// Update venue
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.role !== 'Admin') {
      return res.status(403).send({ message: 'Access denied. Admin only.' });
    }

    const { name, code, capacity, facilities, floor, building, isActive } = req.body;

    const venue = await Venue.findByIdAndUpdate(
      req.params.id,
      { name, code, capacity, facilities, floor, building, isActive },
      { new: true }
    );

    if (!venue) {
      return res.status(404).send({ message: 'Venue not found' });
    }

    res.status(200).send({
      message: 'Venue updated successfully',
      venue
    });
  } catch (err) {
    console.error(err);
    res.status(500).send({ message: 'Server error' });
  }
});

module.exports = router;