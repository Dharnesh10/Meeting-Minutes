// backend/routes/users.js
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const { User, validate, PRESENCE_VALUES } = require('../models/user');
const { Department } = require('../models/department');

function getUserId(req) {
  return req.user?.id || req.user?._id;
}

async function resolveReportsTo(userDoc) {
  const roleLower = String(userDoc.role || '').trim().toLowerCase();

  if (roleLower === 'principal') {
    return { label: 'Board / Management', role: 'Board', user: null };
  }

  if (roleLower === 'hod') {
    const principal = await User.findOne({
      role: { $regex: /^principal$/i },
      isActive: { $ne: false }
    })
      .select('firstName lastName email role')
      .lean();

    if (principal) {
      return {
        label: `${principal.firstName} ${principal.lastName} (Principal)`,
        role: 'Principal',
        user: principal
      };
    }
    return { label: 'Principal', role: 'Principal', user: null };
  }

  const deptId = userDoc.department?._id || userDoc.department;
  if (deptId && mongoose.isValidObjectId(deptId)) {
    const dept = await Department.findById(deptId)
      .populate('hod', 'firstName lastName email role')
      .populate('actingHod', 'firstName lastName email role')
      .lean();

    const activeActing =
      dept?.actingHod &&
      (!dept.actingHodUntil || new Date(dept.actingHodUntil) > new Date())
        ? dept.actingHod
        : null;
    const hodDoc = activeActing || dept?.hod || null;

    if (hodDoc) {
      return {
        label: `${hodDoc.firstName} ${hodDoc.lastName} (HOD)`,
        role: 'HOD',
        user: hodDoc
      };
    }
  }

  return { label: 'Department HOD', role: 'HOD', user: null };
}

router.post('/', async (req, res) => {
  const { error, value } = validate(req.body);
  if (error) return res.status(400).send({ message: error.details[0].message });

  const existing = await User.findOne({ email: value.email.toLowerCase() });
  if (existing) return res.status(400).send({ message: 'User already registered.' });

  const saltRounds = Number(process.env.SALT_ROUNDS) || 10;
  const passwordHash = await bcrypt.hash(value.password, saltRounds);

  const user = await User.create({
    firstName: value.firstName,
    lastName: value.lastName,
    email: value.email.toLowerCase(),
    passwordHash,
    facultyId: value.facultyId.toUpperCase(),
    department: value.department,
    role: value.role,
    position: value.position || null,
    phone: value.phone || '',
    personalEmail: value.personalEmail ? value.personalEmail.toLowerCase() : '',
    dob: value.dob || null,
    presence: 'offline',
    lastSeen: null
  });

  return res.status(201).send({
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email
  });
});

router.get('/me', auth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const user = await User.findById(userId)
      .select('-passwordHash')
      .populate('department', 'name code fullName hod actingHod actingHodUntil')
      .populate('position', 'name code hierarchyLevel')
      .lean();

    if (!user) return res.status(404).send({ message: 'User not found' });

    const reportsTo = await resolveReportsTo(user);
    return res.status(200).send({ ...user, reportsTo });
  } catch (err) {
    console.error('[GET /users/me]', err);
    return res.status(500).send({ message: 'Server error' });
  }
});

router.put('/me', auth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { personalEmail, phone, dob, statusMessage } = req.body || {};

    const update = { lastSeen: new Date() };
    if (personalEmail !== undefined) {
      update.personalEmail = String(personalEmail || '').trim().toLowerCase();
    }
    if (phone !== undefined) {
      update.phone = String(phone || '').trim();
    }
    if (dob !== undefined) {
      update.dob = dob ? new Date(dob) : null;
    }
    if (statusMessage !== undefined) {
      update.statusMessage = String(statusMessage || '').trim().slice(0, 140);
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: update },
      { new: true, runValidators: true }
    )
      .select('-passwordHash')
      .populate('department', 'name code fullName hod actingHod actingHodUntil')
      .populate('position', 'name code hierarchyLevel')
      .lean();

    if (!user) return res.status(404).send({ message: 'User not found' });

    const reportsTo = await resolveReportsTo(user);
    return res.status(200).send({ ...user, reportsTo });
  } catch (err) {
    console.error('[PUT /users/me]', err);
    return res.status(500).send({ message: 'Failed to update profile' });
  }
});

router.put('/me/password', auth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).send({ message: 'Current and new passwords are required' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).send({ message: 'New password must be at least 8 characters' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).send({ message: 'User not found' });

    const matches = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!matches) {
      return res.status(400).send({ message: 'Current password is incorrect' });
    }

    const saltRounds = Number(process.env.SALT_ROUNDS) || 10;
    user.passwordHash = await bcrypt.hash(String(newPassword), saltRounds);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return res.status(200).send({ message: 'Password updated successfully' });
  } catch (err) {
    console.error('[PUT /users/me/password]', err);
    return res.status(500).send({ message: 'Failed to update password' });
  }
});

router.put('/me/presence', auth, async (req, res) => {
  try {
    const userId = getUserId(req);
    const { presence, statusMessage, inCall, reset, preferredPresence, heartbeat } = req.body || {};

    const existing = await User.findById(userId)
      .select('presence preferredPresence inCall')
      .lean();
    if (!existing) return res.status(404).send({ message: 'User not found' });

    const update = { lastSeen: new Date() };

    if (reset) {
      const fallback = existing.preferredPresence || 'available';
      update.presence = existing.inCall ? 'busy' : fallback;
      update.statusMessage = '';
    } else {
      if (heartbeat && presence === undefined && typeof inCall !== 'boolean') {
        if (existing.inCall) {
          update.presence = 'busy';
        } else if (existing.presence === 'offline') {
          update.presence =
            existing.preferredPresence && existing.preferredPresence !== 'offline'
              ? existing.preferredPresence
              : 'available';
        }
      }

      if (presence !== undefined) {
        if (!PRESENCE_VALUES.includes(presence)) {
          return res.status(400).send({ message: 'Invalid presence status' });
        }
        update.presence = presence;
        if (presence !== 'busy' && presence !== 'brb') {
          update.preferredPresence = presence;
        }
      }

      if (
        preferredPresence &&
        ['available', 'dnd', 'away', 'offline'].includes(preferredPresence)
      ) {
        update.preferredPresence = preferredPresence;
      }

      if (statusMessage !== undefined) {
        update.statusMessage = String(statusMessage || '').trim().slice(0, 140);
      }

      if (typeof inCall === 'boolean') {
        update.inCall = inCall;
        if (inCall) {
          update.presence = 'busy';
        } else if (existing.presence === 'busy' || update.presence === 'busy') {
          update.presence = existing.preferredPresence || 'available';
        }
      }
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: update },
      { new: true }
    )
      .select('firstName lastName presence preferredPresence statusMessage inCall lastSeen')
      .lean();

    return res.status(200).send(user);
  } catch (err) {
    console.error('[PUT /users/me/presence]', err);
    return res.status(500).send({ message: 'Failed to update presence' });
  }
});

router.get('/presence', auth, async (req, res) => {
  try {
    const rawIds = String(req.query.ids || '')
      .split(',')
      .map((s) => s.trim())
      .filter((id) => mongoose.isValidObjectId(id));

    if (!rawIds.length) return res.status(200).send([]);

    const users = await User.find({ _id: { $in: rawIds } })
      .select('firstName lastName presence statusMessage inCall lastSeen')
      .lean();

    return res.status(200).send(users);
  } catch (err) {
    console.error('[GET /users/presence]', err);
    return res.status(500).send({ message: 'Failed to load presence' });
  }
});

module.exports = router;