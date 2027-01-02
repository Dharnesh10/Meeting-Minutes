// server/routes/admin.js
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

let bcrypt;
try {
  bcrypt = require('bcryptjs');
} catch {
  bcrypt = require('bcrypt');
}

const { User } = require('../models/user');
const Position = require('../models/Position');
const AuditLog = require('../models/AuditLog');
const AppSetting = require('../models/AppSetting');
const { requireAuth, requireAdmin } = require('../middleware/adminAuth');

// Safely look up existing registered Mongoose models
const getModel = (...names) => {
  for (const name of names) {
    if (mongoose.models[name]) return mongoose.models[name];
  }
  return null;
};

const getDepartmentModel = () =>
  getModel('Department') || require('../models/department').Department;
const getMeetingModel = () =>
  getModel('ScheduledMeeting', 'Meeting') || require('../models/scheduledMeeting');
const getVenueModel = () =>
  getModel('Venue') || require('../models/venue');
const getNotificationModel = () => getModel('Notification');
const getTaskModel = () => getModel('Task');
const getMinuteModel = () => getModel('MeetingMinute', 'Minute', 'Minutes');
const getAttendanceModel = () =>
  getModel('Attendance', 'UserActivity') || require('../models/userActivity');
const getConversationModel = () => getModel('Conversation', 'Chat');

const DEFAULT_POSITIONS = [
  {
    name: 'Admin',
    code: 'ADMIN',
    description: 'Full system administration access',
    hierarchyLevel: 1,
    maxPerDepartment: null,
    limitScope: 'organization',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: false, isAdmin: true },
    isSystem: true
  },
  {
    name: 'Principal',
    code: 'PR',
    description: 'Head of the organization (1 per organization)',
    hierarchyLevel: 5,
    maxPerDepartment: 1,
    limitScope: 'organization',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: true
  },
  {
    name: 'Acting Principal',
    code: 'APR',
    description: 'Temporary or demoted Principal',
    hierarchyLevel: 8,
    maxPerDepartment: null,
    limitScope: 'organization',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'HOD',
    code: 'HOD',
    description: 'Head of Department with meeting approval authority',
    hierarchyLevel: 10,
    maxPerDepartment: 1,
    limitScope: 'department',
    permissions: { canApproveMeetings: true, isHodLevel: true, isActingHod: false, isAdmin: false },
    isSystem: true
  },
  {
    name: 'Acting HOD',
    code: 'AHOD',
    description: 'Temporary or delegated Head of Department',
    hierarchyLevel: 15,
    maxPerDepartment: 1,
    limitScope: 'department',
    permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: true, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Professor',
    code: 'PROF',
    description: 'Professor',
    hierarchyLevel: 25,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Associate Professor',
    code: 'ASCPROF',
    description: 'Associate professor',
    hierarchyLevel: 30,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Assistant Professor Level 1',
    code: 'AP1',
    description: 'Assistant professor level 1',
    hierarchyLevel: 40,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Assistant Professor Level 2',
    code: 'AP2',
    description: 'Assistant professor level 2',
    hierarchyLevel: 42,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Assistant Professor Level 3',
    code: 'AP3',
    description: 'Assistant professor level 3',
    hierarchyLevel: 44,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  },
  {
    name: 'Lecturer',
    code: 'LEC',
    description: 'Lecturer / teaching faculty',
    hierarchyLevel: 55,
    maxPerDepartment: null,
    limitScope: 'department',
    permissions: { canApproveMeetings: false, isHodLevel: false, isActingHod: false, isAdmin: false },
    isSystem: false
  }
];

function parseMaxLimit(value) {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    String(value).trim().toUpperCase() === 'NA'
  ) {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 1) return null;
  return Math.floor(num);
}

function isPrincipalPosition(posDoc, roleName = '') {
  const n = String(posDoc?.name || roleName || '').trim().toLowerCase();
  return n === 'principal';
}

function isUserCurrentlyHod(userDoc) {
  if (!userDoc || userDoc.isActive === false) return false;
  if (userDoc.position?.permissions?.isHodLevel) return true;
  return /^hod$/i.test(String(userDoc.role || '').trim());
}

async function hashPassword(plainPassword) {
  const rounds = Number(process.env.SALT) || 10;
  const salt = await bcrypt.genSalt(rounds);
  return bcrypt.hash(plainPassword, salt);
}

async function writeAudit(req, action, entityType, entityId, summary, metadata = {}) {
  try {
    await AuditLog.create({
      actor: req.user._id,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      summary,
      metadata
    });
  } catch (err) {
    console.error('[Admin AuditLog] error:', err.message);
  }
}

function isValidObjectId(val) {
  return Boolean(val && mongoose.Types.ObjectId.isValid(val));
}

function isActingActiveForDept(deptDoc) {
  if (!deptDoc?.actingHod) return false;
  if (!deptDoc.actingHodUntil) return true;
  return new Date(deptDoc.actingHodUntil) > new Date();
}

function userHoldsEffectiveApproval(user, positionDoc) {
  const actingActive =
    Boolean(user.isActingHod) &&
    (!user.actingHodUntil || new Date(user.actingHodUntil) > new Date());

  return Boolean(
    positionDoc?.permissions?.canApproveMeetings ||
    positionDoc?.permissions?.isHodLevel ||
    positionDoc?.permissions?.isActingHod ||
    isPrincipalPosition(positionDoc, user.role) ||
    actingActive
  );
}

function handleUserDuplicateKeyError(res, err, fallback = {}) {
  if (err?.code !== 11000) return false;

  const keyPattern = err.keyPattern || {};
  const keyValue = err.keyValue || {};
  const dupField =
    Object.keys(keyPattern)[0] ||
    Object.keys(keyValue)[0] ||
    (typeof err.message === 'string' && err.message.includes('facultyId')
      ? 'facultyId'
      : typeof err.message === 'string' && err.message.includes('email')
        ? 'email'
        : '');

  if (dupField === 'facultyId') {
    const val = keyValue.facultyId || fallback.facultyId || '';
    res.status(409).json({
      code: 'DUPLICATE_FACULTY_ID',
      message: val
        ? `Faculty ID "${val}" is already assigned to another account. Please use a different Faculty ID.`
        : 'This Faculty ID is already assigned to another account. Please use a different Faculty ID.'
    });
    return true;
  }

  if (dupField === 'email') {
    const val = keyValue.email || fallback.email || '';
    res.status(409).json({
      code: 'DUPLICATE_EMAIL',
      message: val
        ? `Email "${val}" is already registered. Use Reset Password or Edit instead.`
        : 'This email is already registered. Use Reset Password or Edit instead.'
    });
    return true;
  }

  res.status(409).json({
    code: 'DUPLICATE_KEY',
    message: `Duplicate value for ${dupField || 'user field'}.`
  });
  return true;
}

async function ensureActingPrincipalPosition() {
  let pos = await Position.findOne({ name: /^acting principal$/i, isActive: true });
  if (!pos) {
    pos = await Position.create({
      name: 'Acting Principal',
      code: 'APR',
      description: 'Temporary or demoted Principal',
      hierarchyLevel: 8,
      maxPerDepartment: null,
      limitScope: 'organization',
      permissions: { canApproveMeetings: true, isHodLevel: false, isActingHod: false, isAdmin: false },
      isSystem: false
    });
  }
  return pos;
}

async function demotePreviousHod({
  previousHodId,
  newHodId,
  deptId,
  demoteToPositionId,
  reassignPendingApprovals,
  adminUser
}) {
  const Meeting = getMeetingModel();
  const Department = getDepartmentModel();
  const prevHod = await User.findById(previousHodId);
  if (!prevHod || String(prevHod._id) === String(newHodId)) return null;

  let fallbackPos = null;
  if (isValidObjectId(demoteToPositionId)) {
    fallbackPos = await Position.findById(demoteToPositionId);
  }
  if (!fallbackPos || fallbackPos.permissions?.isHodLevel) {
    fallbackPos =
      (await Position.findOne({ name: /professor/i, 'permissions.isHodLevel': { $ne: true } })) ||
      (await Position.findOne({
        'permissions.isHodLevel': false,
        'permissions.isAdmin': false,
        isActive: true
      }).sort({ hierarchyLevel: 1 }));
  }

  if (fallbackPos) {
    prevHod.position = fallbackPos._id;
    prevHod.role = fallbackPos.name;
    prevHod.isAdmin = Boolean(fallbackPos.permissions?.isAdmin);
    prevHod.canApproveMeetings = userHoldsEffectiveApproval(prevHod, fallbackPos);
  } else {
    prevHod.role = 'Lecturer';
    prevHod.canApproveMeetings = Boolean(prevHod.isActingHod);
  }

  prevHod.tokenVersion = (prevHod.tokenVersion || 0) + 1;
  await prevHod.save();

  // Always clear stale HOD pointers referencing prevHod across all departments
  await Department.updateMany({ hod: prevHod._id }, { $set: { hod: null } });

  let reassignedCount = 0;
  if (reassignPendingApprovals && Meeting && newHodId) {
    const res = await Meeting.updateMany(
      {
        status: 'pending_approval',
        approver: prevHod._id,
        ...(deptId ? { departments: deptId } : {})
      },
      { $set: { approver: newHodId } }
    );
    reassignedCount = res.modifiedCount || 0;
  }

  return {
    previousHodName: `${prevHod.firstName || ''} ${prevHod.lastName || ''}`.trim(),
    movedTo: prevHod.role,
    reassignedCount,
    changedBy: adminUser?._id
  };
}

async function demotePreviousPrincipal({
  previousPrincipalId,
  newPrincipalId,
  demoteToPositionId,
  reassignPendingApprovals,
  adminUser
}) {
  const Meeting = getMeetingModel();
  const Department = getDepartmentModel();
  const prevPrincipal = await User.findById(previousPrincipalId);
  if (!prevPrincipal || String(prevPrincipal._id) === String(newPrincipalId)) return null;

  let fallbackPos = null;
  if (isValidObjectId(demoteToPositionId)) {
    fallbackPos = await Position.findById(demoteToPositionId);
  }
  if (!fallbackPos || isPrincipalPosition(fallbackPos)) {
    fallbackPos = await ensureActingPrincipalPosition();
  }

  // Edge case: Never allow demoting an old Principal into HOD if their department
  // already has another active HOD. Fall back to Acting Principal cleanly.
  if (fallbackPos.permissions?.isHodLevel && prevPrincipal.department) {
    const dept = await Department.findById(prevPrincipal.department).populate(
      'hod',
      'firstName lastName isActive'
    );
    const otherActiveHod =
      dept?.hod &&
      dept.hod.isActive !== false &&
      String(dept.hod._id) !== String(prevPrincipal._id);

    if (otherActiveHod) {
      fallbackPos = await ensureActingPrincipalPosition();
    } else if (dept) {
      dept.hod = prevPrincipal._id;
      await dept.save();
    }
  } else {
    // If NOT moving into a valid HOD seat, clear any stale dept.hod references
    await Department.updateMany({ hod: prevPrincipal._id }, { $set: { hod: null } });
  }

  prevPrincipal.position = fallbackPos._id;
  prevPrincipal.role = fallbackPos.name;
  prevPrincipal.isAdmin = Boolean(fallbackPos.permissions?.isAdmin);
  prevPrincipal.canApproveMeetings = userHoldsEffectiveApproval(prevPrincipal, fallbackPos);
  prevPrincipal.tokenVersion = (prevPrincipal.tokenVersion || 0) + 1;
  await prevPrincipal.save();

  let reassignedCount = 0;
  if (reassignPendingApprovals && Meeting && newPrincipalId) {
    const res = await Meeting.updateMany(
      { status: 'pending_approval', approver: prevPrincipal._id },
      { $set: { approver: newPrincipalId } }
    );
    reassignedCount = res.modifiedCount || 0;
  }

  return {
    previousPrincipalName: `${prevPrincipal.firstName || ''} ${prevPrincipal.lastName || ''}`.trim(),
    movedTo: prevPrincipal.role,
    reassignedCount,
    changedBy: adminUser?._id
  };
}

// Protect all /api/admin endpoints
router.use(requireAuth, requireAdmin);

/* ==========================
- 1. OVERVIEW & GOVERNANCE
- ========================== */
router.get('/overview', async (req, res) => {
  try {
    const Department = getDepartmentModel();
    const Meeting = getMeetingModel();
    const Venue = getVenueModel();
    const Task = getTaskModel();

    const [
      totalUsers,
      activeUsers,
      deactivatedUsers,
      positionsCount,
      departments,
      venuesCount,
      totalMeetings,
      pendingMeetings,
      activeLiveMeetings,
      totalTasks,
      recentLogs
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: { $ne: false } }),
      User.countDocuments({ isActive: false }),
      Position.countDocuments({ isActive: true }),
      Department.find({})
        .populate({
          path: 'hod',
          select: 'firstName lastName email facultyId role position isActive',
          populate: { path: 'position', select: 'name permissions' }
        })
        .populate('actingHod', 'firstName lastName email facultyId isActive')
        .sort({ name: 1 })
        .lean(),
      Venue.countDocuments({}),
      Meeting.countDocuments({}),
      Meeting.countDocuments({ status: 'pending_approval' }),
      Meeting.countDocuments({ meetingStarted: true, meetingEnded: { $ne: true }, status: 'approved' }),
      Task ? Task.countDocuments({}) : Promise.resolve(0),
      AuditLog.find({})
        .populate('actor', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean()
    ]);

    const deptSummaries = await Promise.all(
      departments.map(async (dept) => {
        const [memberCount, meetingCount, deptPending] = await Promise.all([
          User.countDocuments({ department: dept._id, isActive: { $ne: false } }),
          Meeting.countDocuments({ departments: dept._id }),
          Meeting.countDocuments({ departments: dept._id, status: 'pending_approval' })
        ]);
        const validHod = dept.hod && isUserCurrentlyHod(dept.hod) ? dept.hod : null;
        const activeActing = isActingActiveForDept(dept) ? dept.actingHod : null;

        // Self-heal stale dept.hod in DB if the referenced user is no longer an HOD
        if (dept.hod && !validHod) {
          Department.updateOne({ _id: dept._id, hod: dept.hod._id }, { $set: { hod: null } }).catch(
            () => {}
          );
        }

        return {
          ...dept,
          hod: validHod,
          memberCount,
          meetingCount,
          pendingApprovals: deptPending,
          hasActiveHod: Boolean(validHod),
          hasActiveActingHod: Boolean(activeActing && activeActing.isActive !== false)
        };
      })
    );

    res.json({
      stats: {
        totalUsers,
        activeUsers,
        deactivatedUsers,
        positionsCount,
        departmentsCount: departments.length,
        venuesCount,
        totalMeetings,
        pendingMeetings,
        activeLiveMeetings,
        totalTasks
      },
      departments: deptSummaries,
      recentLogs
    });
  } catch (err) {
    console.error('[Admin GET /overview]', err);
    res.status(500).json({ message: 'Failed to load admin overview' });
  }
});

/* ==========================
- 2. POSITIONS (CRUD)
- ========================== */
router.get('/positions', async (req, res) => {
  try {
    let positions = await Position.find({}).sort({ hierarchyLevel: 1, name: 1 }).lean();

    if (positions.length === 0) {
      for (const def of DEFAULT_POSITIONS) {
        await Position.updateOne(
          { name: new RegExp(`^${def.name}$`, 'i') },
          { $setOnInsert: def },
          { upsert: true }
        );
      }
      positions = await Position.find({}).sort({ hierarchyLevel: 1, name: 1 }).lean();
    }

    const knownNames = new Set(positions.map((p) => String(p.name || '').trim().toLowerCase()));
    const distinctRoles = await User.distinct('role', { role: { $nin: [null, ''] } });

    const syntheticPositions = distinctRoles
      .filter((r) => !knownNames.has(String(r || '').trim().toLowerCase()))
      .map((roleName, idx) => ({
        _id: `role:${roleName}`,
        name: roleName,
        code: '',
        description: 'Existing user role (not yet in Position collection)',
        hierarchyLevel: 90 + idx,
        maxPerDepartment: null,
        limitScope: /^principal$/i.test(roleName) ? 'organization' : 'department',
        permissions: {
          canApproveMeetings: /^(hod|admin|principal|acting principal)$/i.test(roleName),
          isHodLevel: /^hod$/i.test(roleName),
          isActingHod: /acting hod/i.test(roleName),
          isAdmin: /^admin$/i.test(roleName)
        },
        isSystem: false,
        isLegacyRole: true
      }));

    const combined = [...positions, ...syntheticPositions];
    const enriched = await Promise.all(
      combined.map(async (pos) => {
        const query = pos.isLegacyRole
          ? { role: pos.name, isActive: { $ne: false } }
          : { $or: [{ position: pos._id }, { role: pos.name }], isActive: { $ne: false } };
        const userCount = await User.countDocuments(query);
        return { ...pos, userCount };
      })
    );

    res.json(enriched);
  } catch (err) {
    console.error('[Admin GET /positions]', err);
    res.status(500).json({ message: 'Failed to load positions' });
  }
});

router.post('/positions/seed-defaults', async (req, res) => {
  try {
    let created = 0;
    for (const def of DEFAULT_POSITIONS) {
      const existing = await Position.findOne({ name: new RegExp(`^${def.name}$`, 'i') });
      if (!existing) {
        await Position.create(def);
        created += 1;
      }
    }
    await writeAudit(req, 'SEED_POSITIONS', 'position', '', `Seeded ${created} default position(s)`);
    const positions = await Position.find({}).sort({ hierarchyLevel: 1, name: 1 }).lean();
    res.json({ created, positions });
  } catch (err) {
    console.error('[Admin POST /positions/seed-defaults]', err);
    res.status(500).json({ message: 'Failed to seed default positions' });
  }
});

router.post('/positions', async (req, res) => {
  try {
    const { name, code, description, hierarchyLevel, maxPerDepartment, limitScope, permissions } =
      req.body;
    const trimmedName = String(name || '').trim();
    if (!trimmedName) {
      return res.status(400).json({ message: 'Position name is required' });
    }

    const exists = await Position.findOne({ name: new RegExp(`^${trimmedName}$`, 'i') });
    if (exists) {
      return res.status(409).json({ message: 'A position with this name already exists' });
    }

    const pos = await Position.create({
      name: trimmedName,
      code: String(code || '').trim().toUpperCase(),
      description: String(description || '').trim(),
      hierarchyLevel: Number.isFinite(Number(hierarchyLevel)) ? Number(hierarchyLevel) : 50,
      maxPerDepartment: parseMaxLimit(maxPerDepartment),
      limitScope: limitScope === 'organization' ? 'organization' : 'department',
      permissions: {
        canApproveMeetings: Boolean(
          permissions?.canApproveMeetings || permissions?.isHodLevel || permissions?.isActingHod
        ),
        isHodLevel: Boolean(permissions?.isHodLevel),
        isActingHod: Boolean(permissions?.isActingHod),
        isAdmin: Boolean(permissions?.isAdmin)
      }
    });

    await writeAudit(req, 'CREATE_POSITION', 'position', pos._id, `Created position "${pos.name}"`);
    res.status(201).json(pos);
  } catch (err) {
    console.error('[Admin POST /positions]', err);
    res.status(500).json({ message: err.message || 'Failed to create position' });
  }
});

router.patch('/positions/:id', async (req, res) => {
  try {
    const pos = await Position.findById(req.params.id);
    if (!pos) return res.status(404).json({ message: 'Position not found' });

    const oldName = pos.name;
    const {
      name,
      code,
      description,
      hierarchyLevel,
      maxPerDepartment,
      limitScope,
      permissions,
      isActive
    } = req.body;

    if (typeof name === 'string' && name.trim()) {
      const duplicate = await Position.findOne({
        _id: { $ne: pos._id },
        name: new RegExp(`^${name.trim()}$`, 'i')
      });
      if (duplicate) {
        return res.status(409).json({ message: 'Another position already uses this name' });
      }
      pos.name = name.trim();
    }
    if (typeof code === 'string') pos.code = code.trim().toUpperCase();
    if (typeof description === 'string') pos.description = description.trim();
    if (hierarchyLevel !== undefined && Number.isFinite(Number(hierarchyLevel))) {
      pos.hierarchyLevel = Number(hierarchyLevel);
    }
    if (maxPerDepartment !== undefined) {
      pos.maxPerDepartment = parseMaxLimit(maxPerDepartment);
    }
    if (limitScope === 'organization' || limitScope === 'department') {
      pos.limitScope = limitScope;
    }
    if (typeof isActive === 'boolean') pos.isActive = isActive;

    if (permissions && typeof permissions === 'object') {
      pos.permissions = {
        canApproveMeetings: Boolean(
          permissions.canApproveMeetings || permissions.isHodLevel || permissions.isActingHod
        ),
        isHodLevel: Boolean(permissions.isHodLevel),
        isActingHod: Boolean(permissions.isActingHod),
        isAdmin: Boolean(permissions.isAdmin)
      };
    }

    await pos.save();

    const affectedUsers = await User.find({ $or: [{ position: pos._id }, { role: oldName }] });
    for (const u of affectedUsers) {
      u.position = pos._id;
      u.role = pos.name;
      u.isAdmin = Boolean(pos.permissions.isAdmin);
      u.canApproveMeetings = userHoldsEffectiveApproval(u, pos);
      await u.save();
    }

    await writeAudit(
      req,
      'UPDATE_POSITION',
      'position',
      pos._id,
      `Updated position "${oldName}" -> "${pos.name}" (${affectedUsers.length} user(s) synced)`
    );

    res.json(pos);
  } catch (err) {
    console.error('[Admin PATCH /positions/:id]', err);
    res.status(500).json({ message: err.message || 'Failed to update position' });
  }
});

router.delete('/positions/:id', async (req, res) => {
  try {
    const pos = await Position.findById(req.params.id);
    if (!pos) return res.status(404).json({ message: 'Position not found' });
    if (pos.isSystem) {
      return res.status(400).json({ message: 'System positions cannot be deleted' });
    }

    const activeAssigned = await User.countDocuments({
      $or: [{ position: pos._id }, { role: pos.name }],
      isActive: { $ne: false }
    });
    if (activeAssigned > 0) {
      return res.status(400).json({
        message: `Cannot delete "${pos.name}": ${activeAssigned} active user(s) hold this position. Reassign them first.`
      });
    }

    await Position.findByIdAndDelete(pos._id);
    await writeAudit(req, 'DELETE_POSITION', 'position', pos._id, `Deleted position "${pos.name}"`);
    res.json({ message: 'Position deleted', id: pos._id });
  } catch (err) {
    console.error('[Admin DELETE /positions/:id]', err);
    res.status(500).json({ message: 'Failed to delete position' });
  }
});

/* ==========================
- 3. DEPARTMENTS (CRUD + HOD)
- ========================== */
router.get('/departments', async (req, res) => {
  try {
    const Department = getDepartmentModel();
    const Meeting = getMeetingModel();

    const depts = await Department.find({})
      .populate({
        path: 'hod',
        select: 'firstName lastName email facultyId role position isActive',
        populate: { path: 'position', select: 'name permissions' }
      })
      .populate('actingHod', 'firstName lastName email facultyId role isActive')
      .sort({ name: 1 })
      .lean();

    const enriched = await Promise.all(
      depts.map(async (d) => {
        const [userCount, meetingCount, pendingApprovals] = await Promise.all([
          User.countDocuments({ department: d._id, isActive: { $ne: false } }),
          Meeting.countDocuments({ departments: d._id }),
          Meeting.countDocuments({ departments: d._id, status: 'pending_approval' })
        ]);
        const validHod = d.hod && isUserCurrentlyHod(d.hod) ? d.hod : null;
        return { ...d, hod: validHod, userCount, meetingCount, pendingApprovals };
      })
    );

    res.json(enriched);
  } catch (err) {
    console.error('[Admin GET /departments]', err);
    res.status(500).json({ message: 'Failed to load departments' });
  }
});

router.post('/departments', async (req, res) => {
  try {
    const Department = getDepartmentModel();
    const { name, fullName, code, description } = req.body;
    const trimmedName = String(name || '').trim();
    const trimmedCode = String(code || '').trim().toUpperCase();

    if (!trimmedName || !trimmedCode) {
      return res.status(400).json({ message: 'Department name and code are required' });
    }

    const exists = await Department.findOne({
      $or: [
        { name: new RegExp(`^${trimmedName}$`, 'i') },
        { code: new RegExp(`^${trimmedCode}$`, 'i') }
      ]
    });
    if (exists) {
      return res.status(409).json({ message: 'Department name or code already exists' });
    }

    const dept = await Department.create({
      name: trimmedName,
      fullName: String(fullName || trimmedName).trim(),
      code: trimmedCode,
      description: String(description || '').trim(),
      isActive: true
    });

    await writeAudit(
      req,
      'CREATE_DEPARTMENT',
      'department',
      dept._id,
      `Created department "${dept.name}" (${dept.code})`
    );
    res.status(201).json(dept);
  } catch (err) {
    console.error('[Admin POST /departments]', err);
    res.status(500).json({ message: err.message || 'Failed to create department' });
  }
});

router.patch('/departments/:id', async (req, res) => {
  try {
    const Department = getDepartmentModel();
    const dept = await Department.findById(req.params.id);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    const { name, fullName, code, description, isActive } = req.body;
    if (typeof name === 'string' && name.trim()) dept.name = name.trim();
    if (typeof fullName === 'string' && fullName.trim()) dept.fullName = fullName.trim();
    if (typeof code === 'string' && code.trim()) dept.code = code.trim().toUpperCase();
    if (typeof description === 'string') dept.description = description.trim();
    if (typeof isActive === 'boolean') dept.isActive = isActive;

    await dept.save();
    await writeAudit(
      req,
      'UPDATE_DEPARTMENT',
      'department',
      dept._id,
      `Updated department "${dept.name}" (${dept.code})`
    );
    res.json(dept);
  } catch (err) {
    console.error('[Admin PATCH /departments/:id]', err);
    res.status(500).json({ message: err.message || 'Failed to update department' });
  }
});

router.post('/departments/:id/set-hod', async (req, res) => {
  try {
    const Department = getDepartmentModel();
    const {
      userId,
      confirmReplaceHod = false,
      demoteToPositionId = null,
      reassignPendingApprovals = true
    } = req.body;

    const dept = await Department.findById(req.params.id).populate(
      'hod',
      'firstName lastName email facultyId isActive'
    );
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    if (!userId) {
      if (dept.hod) {
        await demotePreviousHod({
          previousHodId: dept.hod._id,
          newHodId: null,
          deptId: dept._id,
          demoteToPositionId,
          reassignPendingApprovals: false,
          adminUser: req.user
        });
      }
      dept.hod = null;
      await dept.save();
      await writeAudit(req, 'REMOVE_HOD', 'department', dept._id, `Removed HOD from ${dept.name}`);
      return res.json({ message: 'HOD removed', department: dept });
    }

    const newHod = await User.findById(userId);
    if (!newHod || newHod.isActive === false) {
      return res.status(404).json({ message: 'Target user not found or deactivated' });
    }

    const existingHod =
      dept.hod && dept.hod.isActive !== false && String(dept.hod._id) !== String(newHod._id)
        ? dept.hod
        : null;

    if (existingHod && !confirmReplaceHod) {
      return res.status(409).json({
        code: 'HOD_EXISTS',
        message: `${dept.name} already has an HOD (${existingHod.firstName} ${existingHod.lastName}). Confirm to replace them.`,
        currentHod: existingHod,
        department: { _id: dept._id, name: dept.name, code: dept.code }
      });
    }

    let demotionSummary = null;
    if (existingHod) {
      demotionSummary = await demotePreviousHod({
        previousHodId: existingHod._id,
        newHodId: newHod._id,
        deptId: dept._id,
        demoteToPositionId,
        reassignPendingApprovals,
        adminUser: req.user
      });
    }

    // Clear newHod from any previous department's hod slot
    await Department.updateMany(
      { _id: { $ne: dept._id }, hod: newHod._id },
      { $set: { hod: null } }
    );

    const hodPos = await Position.findOne({ 'permissions.isHodLevel': true, isActive: true }).sort({
      hierarchyLevel: 1
    });

    newHod.department = dept._id;
    if (hodPos) {
      newHod.position = hodPos._id;
      newHod.role = hodPos.name;
    } else {
      newHod.role = 'HOD';
    }
    newHod.canApproveMeetings = true;
    if (String(newHod.actingHodDepartment || '') === String(dept._id)) {
      newHod.isActingHod = false;
      newHod.actingHodDepartment = null;
      newHod.actingHodUntil = null;
      dept.actingHod = null;
      dept.actingHodUntil = null;
    }
    newHod.tokenVersion = (newHod.tokenVersion || 0) + 1;
    await newHod.save();

    dept.hod = newHod._id;
    await dept.save();

    await writeAudit(
      req,
      existingHod ? 'REPLACE_HOD' : 'ASSIGN_HOD',
      'department',
      dept._id,
      `Set ${newHod.firstName} ${newHod.lastName} as HOD of ${dept.name}`,
      demotionSummary || {}
    );

    res.json({ message: 'HOD updated', department: dept, demotionSummary });
  } catch (err) {
    console.error('[Admin POST /departments/:id/set-hod]', err);
    res.status(500).json({ message: err.message || 'Failed to update department HOD' });
  }
});

/* ==========================
- 4. USERS (ADMIN SIGNUP, EDIT, PROFILE, PASSWORD, DEACTIVATE/RESTORE, ACTING HOD)
- ========================== */
router.get('/users', async (req, res) => {
  try {
    const { search = '', department = '', position = '', status = 'all' } = req.query;
    const filter = {};

    if (status === 'active') filter.isActive = { $ne: false };
    else if (status === 'deactivated') filter.isActive = false;

    if (isValidObjectId(department)) filter.department = department;
    if (isValidObjectId(position)) filter.position = position;

    if (search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { firstName: rx },
        { lastName: rx },
        { email: rx },
        { facultyId: rx },
        { role: rx }
      ];
    }

    const users = await User.find(filter)
      .select('-passwordHash')
      .populate('department', 'name code hod actingHod actingHodUntil')
      .populate('position', 'name code permissions hierarchyLevel maxPerDepartment limitScope')
      .populate('actingHodDepartment', 'name code')
      .sort({ isActive: -1, createdAt: -1 })
      .lean();

    res.json(users);
  } catch (err) {
    console.error('[Admin GET /users]', err);
    res.status(500).json({ message: 'Failed to load users' });
  }
});

// Admin Signup (create new user)
router.post('/users', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const cleanFacultyId = String(req.body?.facultyId || '').trim().toUpperCase();

  try {
    const Department = getDepartmentModel();
    const {
      firstName,
      lastName,
      password,
      departmentId,
      positionId,
      role,
      phone,
      confirmReplaceHod = false,
      confirmReplacePrincipal = false,
      demoteToPositionId = null,
      reassignPendingApprovals = true
    } = req.body;

    const cleanFirst = String(firstName || '').trim();
    const cleanLast = String(lastName || '').trim();

    if (!cleanFirst || !cleanLast || !cleanEmail || !password) {
      return res.status(400).json({
        message: 'First name, last name, email, and password are required'
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const existingUser = await User.findOne({ email: cleanEmail }).select('firstName lastName email');
    if (existingUser) {
      return res.status(409).json({
        code: 'DUPLICATE_EMAIL',
        message: `Email "${cleanEmail}" is already registered to ${existingUser.firstName} ${existingUser.lastName}. Use Reset Password or Edit instead.`
      });
    }

    const posDoc = isValidObjectId(positionId)
      ? await Position.findById(positionId)
      : role
        ? await Position.findOne({ name: new RegExp(`^${String(role).trim()}$`, 'i') })
        : null;

    const deptDoc = isValidObjectId(departmentId)
      ? await Department.findById(departmentId).populate('hod', 'firstName lastName email facultyId isActive')
      : null;

    if (!deptDoc) {
      return res.status(400).json({ message: 'Department is required' });
    }

    if (!cleanFacultyId) {
      return res.status(400).json({ message: 'Faculty / Staff ID is required' });
    }

    const existingFaculty = await User.findOne({ facultyId: cleanFacultyId }).select(
      'firstName lastName email facultyId'
    );
    if (existingFaculty) {
      return res.status(409).json({
        code: 'DUPLICATE_FACULTY_ID',
        message: `Faculty ID "${cleanFacultyId}" is already assigned to ${existingFaculty.firstName} ${existingFaculty.lastName} (${existingFaculty.email}).`
      });
    }

    const isPromotingToHod = Boolean(posDoc?.permissions?.isHodLevel);
    const isPromotingToPrincipal = isPrincipalPosition(posDoc, role);

    const existingHod =
      isPromotingToHod && deptDoc.hod && deptDoc.hod.isActive !== false ? deptDoc.hod : null;
    if (existingHod && !confirmReplaceHod) {
      return res.status(409).json({
        code: 'HOD_EXISTS',
        message: `${deptDoc.name} already has an HOD (${existingHod.firstName} ${existingHod.lastName}). Confirm to replace them.`,
        currentHod: existingHod,
        department: { _id: deptDoc._id, name: deptDoc.name, code: deptDoc.code }
      });
    }

    const existingPrincipal = isPromotingToPrincipal
      ? await User.findOne({
          isActive: { $ne: false },
          $or: [
            ...(posDoc?._id ? [{ position: posDoc._id }] : []),
            { role: /^principal$/i }
          ]
        }).select('firstName lastName email facultyId role department')
      : null;

    if (existingPrincipal && !confirmReplacePrincipal) {
      return res.status(409).json({
        code: 'PRINCIPAL_EXISTS',
        message: `Organization already has a Principal (${existingPrincipal.firstName} ${existingPrincipal.lastName}). Confirm to demote them to Acting Principal.`,
        currentPrincipal: existingPrincipal
      });
    }

    if (!isPromotingToHod && !isPromotingToPrincipal && posDoc && posDoc.maxPerDepartment != null) {
      const limitFilter = {
        isActive: { $ne: false },
        position: posDoc._id,
        ...(posDoc.limitScope === 'organization' ? {} : { department: deptDoc._id })
      };
      const existingCount = await User.countDocuments(limitFilter);
      if (existingCount >= posDoc.maxPerDepartment) {
        const scopeLabel = posDoc.limitScope === 'organization' ? 'organization' : deptDoc.name;
        return res.status(409).json({
          code: 'POSITION_LIMIT_REACHED',
          message: `"${posDoc.name}" limit reached for ${scopeLabel} (${posDoc.maxPerDepartment} max).`
        });
      }
    }

    const hashedPassword = await hashPassword(password);
    const effectiveRole = posDoc ? posDoc.name : String(role || 'Lecturer').trim();
    const newUser = await User.create({
      firstName: cleanFirst,
      lastName: cleanLast,
      email: cleanEmail,
      passwordHash: hashedPassword,
      facultyId: cleanFacultyId,
      phone: String(phone || '').trim() || undefined,
      department: deptDoc._id,
      position: posDoc ? posDoc._id : null,
      role: effectiveRole,
      isAdmin: Boolean(posDoc?.permissions?.isAdmin || effectiveRole.toLowerCase() === 'admin'),
      canApproveMeetings: Boolean(
        posDoc?.permissions?.canApproveMeetings ||
        posDoc?.permissions?.isHodLevel ||
        isPromotingToPrincipal ||
        effectiveRole.toLowerCase() === 'hod'
      ),
      isActive: true,
      tokenVersion: 0
    });

    if (isPromotingToHod) {
      if (existingHod) {
        await demotePreviousHod({
          previousHodId: existingHod._id,
          newHodId: newUser._id,
          deptId: deptDoc._id,
          demoteToPositionId,
          reassignPendingApprovals,
          adminUser: req.user
        });
      }
      deptDoc.hod = newUser._id;
      await deptDoc.save();
    }

    let principalDemotionSummary = null;
    if (isPromotingToPrincipal && existingPrincipal) {
      principalDemotionSummary = await demotePreviousPrincipal({
        previousPrincipalId: existingPrincipal._id,
        newPrincipalId: newUser._id,
        demoteToPositionId,
        reassignPendingApprovals,
        adminUser: req.user
      });
    }

    await writeAudit(
      req,
      existingPrincipal ? 'REPLACE_PRINCIPAL_AND_CREATE_USER' : 'CREATE_USER',
      'user',
      newUser._id,
      `Created user ${cleanFirst} ${cleanLast} (${cleanEmail}) as ${effectiveRole}`,
      principalDemotionSummary || {}
    );

    const safeUser = await User.findById(newUser._id)
      .select('-passwordHash')
      .populate('department', 'name code')
      .populate('position', 'name code permissions maxPerDepartment limitScope')
      .lean();

    res.status(201).json(safeUser);
  } catch (err) {
    if (handleUserDuplicateKeyError(res, err, { email: cleanEmail, facultyId: cleanFacultyId })) {
      return;
    }
    console.error('[Admin POST /users]', err);
    res.status(500).json({ message: err.message || 'Failed to create user' });
  }
});

// Edit user (name, email, facultyId, department, position + HOD/Principal replacement & limit enforcement)
router.patch('/users/:id', async (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const cleanFacultyId = String(req.body?.facultyId || '').trim().toUpperCase();

  try {
    const Department = getDepartmentModel();
    const user = await User.findById(req.params.id).populate('position');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const {
      firstName,
      lastName,
      phone,
      departmentId,
      positionId,
      role,
      confirmReplaceHod = false,
      confirmReplacePrincipal = false,
      demoteToPositionId = null,
      reassignPendingApprovals = true
    } = req.body;

    const targetDeptId = departmentId !== undefined ? departmentId : user.department;
    const targetDept = isValidObjectId(targetDeptId)
      ? await Department.findById(targetDeptId).populate('hod', 'firstName lastName email facultyId isActive')
      : null;

    const targetPos =
      positionId !== undefined && isValidObjectId(positionId)
        ? await Position.findById(positionId)
        : user.position;

    const willBeHod = Boolean(targetPos?.permissions?.isHodLevel);
    const willBePrincipal = isPrincipalPosition(targetPos, role || user.role);

    if (willBeHod && !targetDept) {
      return res.status(400).json({ message: 'Select a department when assigning the HOD position' });
    }

    const existingHod =
      willBeHod &&
      targetDept?.hod &&
      targetDept.hod.isActive !== false &&
      String(targetDept.hod._id) !== String(user._id)
        ? targetDept.hod
        : null;

    if (existingHod && !confirmReplaceHod) {
      return res.status(409).json({
        code: 'HOD_EXISTS',
        message: `${targetDept.name} already has an HOD (${existingHod.firstName} ${existingHod.lastName}). Confirm to replace them.`,
        currentHod: existingHod,
        department: { _id: targetDept._id, name: targetDept.name, code: targetDept.code }
      });
    }

    const existingPrincipal = willBePrincipal
      ? await User.findOne({
          _id: { $ne: user._id },
          isActive: { $ne: false },
          $or: [
            ...(targetPos?._id ? [{ position: targetPos._id }] : []),
            { role: /^principal$/i }
          ]
        }).select('firstName lastName email facultyId role department')
      : null;

    if (existingPrincipal && !confirmReplacePrincipal) {
      return res.status(409).json({
        code: 'PRINCIPAL_EXISTS',
        message: `Organization already has a Principal (${existingPrincipal.firstName} ${existingPrincipal.lastName}). Confirm to demote them to Acting Principal.`,
        currentPrincipal: existingPrincipal
      });
    }

    if (!willBeHod && !willBePrincipal && targetPos && targetPos.maxPerDepartment != null) {
      const limitFilter = {
        _id: { $ne: user._id },
        isActive: { $ne: false },
        position: targetPos._id,
        ...(targetPos.limitScope === 'organization'
          ? {}
          : targetDept
            ? { department: targetDept._id }
            : {})
      };
      const existingCount = await User.countDocuments(limitFilter);
      if (existingCount >= targetPos.maxPerDepartment) {
        const scopeLabel =
          targetPos.limitScope === 'organization'
            ? 'organization'
            : targetDept?.name || 'department';
        return res.status(409).json({
          code: 'POSITION_LIMIT_REACHED',
          message: `"${targetPos.name}" limit reached for ${scopeLabel} (${targetPos.maxPerDepartment} max).`
        });
      }
    }

    if (cleanEmail && cleanEmail !== user.email) {
      const dup = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } }).select(
        'firstName lastName'
      );
      if (dup) {
        return res.status(409).json({
          code: 'DUPLICATE_EMAIL',
          message: `Email "${cleanEmail}" is already used by ${dup.firstName} ${dup.lastName}.`
        });
      }
      user.email = cleanEmail;
    }

    if (cleanFacultyId && cleanFacultyId !== user.facultyId) {
      const dupFaculty = await User.findOne({
        facultyId: cleanFacultyId,
        _id: { $ne: user._id }
      }).select('firstName lastName email');
      if (dupFaculty) {
        return res.status(409).json({
          code: 'DUPLICATE_FACULTY_ID',
          message: `Faculty ID "${cleanFacultyId}" is already assigned to ${dupFaculty.firstName} ${dupFaculty.lastName} (${dupFaculty.email}).`
        });
      }
      user.facultyId = cleanFacultyId;
    }

    if (typeof firstName === 'string' && firstName.trim()) user.firstName = firstName.trim();
    if (typeof lastName === 'string' && lastName.trim()) user.lastName = lastName.trim();
    if (typeof phone === 'string') user.phone = phone.trim();

    if (departmentId !== undefined && targetDept) {
      user.department = targetDept._id;
    }

    if (targetPos) {
      user.position = targetPos._id;
      user.role = targetPos.name;
      user.isAdmin = Boolean(targetPos.permissions?.isAdmin);
    }

    // Clear stale dept.hod pointers if user is no longer an HOD, or moved departments
    if (!willBeHod) {
      await Department.updateMany({ hod: user._id }, { $set: { hod: null } });
    } else if (targetDept) {
      await Department.updateMany(
        { _id: { $ne: targetDept._id }, hod: user._id },
        { $set: { hod: null } }
      );
    }

    if (willBeHod && targetDept) {
      if (existingHod) {
        await demotePreviousHod({
          previousHodId: existingHod._id,
          newHodId: user._id,
          deptId: targetDept._id,
          demoteToPositionId,
          reassignPendingApprovals,
          adminUser: req.user
        });
      }
      targetDept.hod = user._id;
      if (String(targetDept.actingHod || '') === String(user._id)) {
        targetDept.actingHod = null;
        targetDept.actingHodUntil = null;
        user.isActingHod = false;
        user.actingHodDepartment = null;
        user.actingHodUntil = null;
      }
      await targetDept.save();
    }

    let principalDemotionSummary = null;
    if (willBePrincipal && existingPrincipal) {
      principalDemotionSummary = await demotePreviousPrincipal({
        previousPrincipalId: existingPrincipal._id,
        newPrincipalId: user._id,
        demoteToPositionId,
        reassignPendingApprovals,
        adminUser: req.user
      });
    }

    user.canApproveMeetings = userHoldsEffectiveApproval(user, targetPos) || willBePrincipal;
    await user.save();

    await writeAudit(
      req,
      existingPrincipal
        ? 'REPLACE_PRINCIPAL_AND_UPDATE_USER'
        : existingHod
          ? 'REPLACE_HOD_AND_UPDATE_USER'
          : 'UPDATE_USER',
      'user',
      user._id,
      `Updated user ${user.firstName} ${user.lastName} (${user.role})`,
      principalDemotionSummary || {}
    );

    const updated = await User.findById(user._id)
      .select('-passwordHash')
      .populate('department', 'name code')
      .populate('position', 'name code permissions maxPerDepartment limitScope')
      .populate('actingHodDepartment', 'name code')
      .lean();

    res.json(updated);
  } catch (err) {
    if (handleUserDuplicateKeyError(res, err, { email: cleanEmail, facultyId: cleanFacultyId })) {
      return;
    }
    console.error('[Admin PATCH /users/:id]', err);
    res.status(500).json({ message: err.message || 'Failed to update user' });
  }
});

// Admin edit user profile & presence fields (Profiles tab)
router.patch('/users/:id/profile', async (req, res) => {
  try {
    const { personalEmail, phone, dob, statusMessage, presence, inCall } = req.body || {};
    const update = {};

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
    if (presence !== undefined) {
      update.presence = String(presence).trim();
    }
    if (typeof inCall === 'boolean') {
      update.inCall = inCall;
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true }
    )
      .select('-passwordHash')
      .populate('department', 'name code fullName')
      .populate('position', 'name code hierarchyLevel permissions maxPerDepartment limitScope')
      .lean();

    if (!user) return res.status(404).json({ message: 'User not found' });

    await writeAudit(
      req,
      'ADMIN_UPDATE_PROFILE',
      'user',
      user._id,
      `Updated profile fields for ${user.firstName} ${user.lastName} (${user.email})`
    );

    return res.status(200).json(user);
  } catch (err) {
    console.error('[Admin PATCH /users/:id/profile]', err);
    return res.status(500).json({ message: err.message || 'Failed to update profile' });
  }
});

// Reset / Update user password + invalidate existing tokens
router.patch('/users/:id/password', async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.passwordHash = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await writeAudit(
      req,
      'RESET_PASSWORD',
      'user',
      user._id,
      `Reset password for ${user.firstName} ${user.lastName} (${user.email}) and revoked active sessions`
    );

    res.json({ message: 'Password updated and previous sessions invalidated' });
  } catch (err) {
    console.error('[Admin PATCH /users/:id/password]', err);
    res.status(500).json({ message: 'Failed to update password' });
  }
});

// Assign / Update / Revoke Acting HOD
router.post('/users/:id/acting-hod', async (req, res) => {
  try {
    const Department = getDepartmentModel();
    const { enabled, departmentId, actingHodUntil } = req.body;

    const user = await User.findById(req.params.id).populate('position');
    if (!user || user.isActive === false) {
      return res.status(404).json({ message: 'Active user not found' });
    }

    if (!enabled) {
      if (user.actingHodDepartment) {
        await Department.updateOne(
          { _id: user.actingHodDepartment, actingHod: user._id },
          { $set: { actingHod: null, actingHodUntil: null } }
        );
      }
      user.isActingHod = false;
      user.actingHodDepartment = null;
      user.actingHodUntil = null;
      user.canApproveMeetings = userHoldsEffectiveApproval(user, user.position);
      await user.save();

      await writeAudit(
        req,
        'REVOKE_ACTING_HOD',
        'user',
        user._id,
        `Revoked Acting HOD role from ${user.firstName} ${user.lastName}`
      );
      return res.json({ message: 'Acting HOD revoked' });
    }

    const deptId = departmentId || user.department;
    if (!isValidObjectId(deptId)) {
      return res.status(400).json({ message: 'Valid department is required' });
    }

    const dept = await Department.findById(deptId);
    if (!dept) return res.status(404).json({ message: 'Department not found' });

    const expiryDate = actingHodUntil ? new Date(actingHodUntil) : null;
    if (expiryDate && Number.isNaN(expiryDate.getTime())) {
      return res.status(400).json({ message: 'Invalid Acting HOD expiry date' });
    }

    if (dept.actingHod && String(dept.actingHod) !== String(user._id)) {
      const prevActing = await User.findById(dept.actingHod).populate('position');
      if (prevActing) {
        prevActing.isActingHod = false;
        prevActing.actingHodDepartment = null;
        prevActing.actingHodUntil = null;
        prevActing.canApproveMeetings = userHoldsEffectiveApproval(prevActing, prevActing.position);
        await prevActing.save();
      }
    }

    dept.actingHod = user._id;
    dept.actingHodUntil = expiryDate;
    await dept.save();

    user.isActingHod = true;
    user.actingHodDepartment = dept._id;
    user.actingHodUntil = expiryDate;
    user.canApproveMeetings = true;
    await user.save();

    await writeAudit(
      req,
      'ASSIGN_ACTING_HOD',
      'user',
      user._id,
      `Assigned ${user.firstName} ${user.lastName} as Acting HOD of ${dept.name}`,
      { actingHodUntil: expiryDate }
    );

    res.json({ message: 'Acting HOD updated' });
  } catch (err) {
    console.error('[Admin POST /users/:id/acting-hod]', err);
    res.status(500).json({ message: err.message || 'Failed to update Acting HOD' });
  }
});

// Soft-delete / Deactivate user
router.post('/users/:id/deactivate', async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot deactivate your own admin account' });
    }

    const Department = getDepartmentModel();
    const Meeting = getMeetingModel();
    const Conversation = getConversationModel();

    const {
      cancelUpcomingHostedMeetings = true,
      archiveChats = true,
      reassignPendingTo = null
    } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.isActive = false;
    user.deactivatedAt = new Date();
    user.deactivatedBy = req.user._id;
    user.canApproveMeetings = false;
    user.isActingHod = false;
    user.actingHodDepartment = null;
    user.actingHodUntil = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await Department.updateMany({ hod: user._id }, { $set: { hod: null } });
    await Department.updateMany(
      { actingHod: user._id },
      { $set: { actingHod: null, actingHodUntil: null } }
    );

    let cancelledMeetings = 0;
    if (cancelUpcomingHostedMeetings && Meeting) {
      const mRes = await Meeting.updateMany(
        {
          createdBy: user._id,
          status: { $in: ['pending_approval', 'approved'] },
          meetingStarted: { $ne: true },
          meetingEnded: { $ne: true }
        },
        {
          $set: {
            status: 'cancelled',
            cancellationReason: `Host account (${user.firstName} ${user.lastName}) deactivated by Admin`
          }
        }
      );
      cancelledMeetings = mRes.modifiedCount || 0;
    }

    let reassignedApprovals = 0;
    if (isValidObjectId(reassignPendingTo) && Meeting) {
      const rRes = await Meeting.updateMany(
        { status: 'pending_approval', approver: user._id },
        { $set: { approver: reassignPendingTo } }
      );
      reassignedApprovals = rRes.modifiedCount || 0;
    }

    let archivedChats = 0;
    if (archiveChats && Conversation) {
      const cRes = await Conversation.updateMany(
        { participants: user._id },
        { $set: { isActive: false, archivedAt: new Date() } }
      );
      archivedChats = cRes.modifiedCount || 0;
    }

    await writeAudit(
      req,
      'DEACTIVATE_USER',
      'user',
      user._id,
      `Deactivated ${user.firstName} ${user.lastName} (${user.email}); history preserved`,
      { cancelledMeetings, reassignedApprovals, archivedChats }
    );

    res.json({
      message: 'User deactivated; history preserved',
      cancelledMeetings,
      reassignedApprovals,
      archivedChats
    });
  } catch (err) {
    console.error('[Admin POST /users/:id/deactivate]', err);
    res.status(500).json({ message: 'Failed to deactivate user' });
  }
});

// Restore a deactivated user
router.post('/users/:id/restore', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).populate('position');
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.isActive = true;
    user.deactivatedAt = null;
    user.deactivatedBy = null;
    user.canApproveMeetings = Boolean(
      user.position?.permissions?.canApproveMeetings ||
      user.position?.permissions?.isHodLevel ||
      user.role === 'HOD' ||
      user.role === 'Admin' ||
      /^principal$/i.test(user.role || '')
    );
    await user.save();

    await writeAudit(
      req,
      'RESTORE_USER',
      'user',
      user._id,
      `Restored account for ${user.firstName} ${user.lastName} (${user.email})`
    );

    res.json({ message: 'User account restored' });
  } catch (err) {
    console.error('[Admin POST /users/:id/restore]', err);
    res.status(500).json({ message: 'Failed to restore user' });
  }
});

/* ==========================
- 5. VENUES / ROOMS (CRUD)
- ========================== */
router.get('/venues', async (req, res) => {
  try {
    const Venue = getVenueModel();
    const venues = await Venue.find({}).sort({ name: 1 }).lean();
    res.json(venues);
  } catch (err) {
    console.error('[Admin GET /venues]', err);
    res.status(500).json({ message: 'Failed to load venues' });
  }
});

router.post('/venues', async (req, res) => {
  try {
    const Venue = getVenueModel();
    const { name, code, building, capacity, description } = req.body;
    if (!String(name || '').trim()) {
      return res.status(400).json({ message: 'Venue name is required' });
    }

    const venue = await Venue.create({
      name: String(name).trim(),
      code: String(code || '').trim().toUpperCase(),
      building: String(building || '').trim(),
      capacity: capacity ? Number(capacity) : undefined,
      description: String(description || '').trim(),
      isActive: true
    });

    await writeAudit(req, 'CREATE_VENUE', 'venue', venue._id, `Added venue "${venue.name}"`);
    res.status(201).json(venue);
  } catch (err) {
    console.error('[Admin POST /venues]', err);
    res.status(500).json({ message: err.message || 'Failed to create venue' });
  }
});

router.patch('/venues/:id', async (req, res) => {
  try {
    const Venue = getVenueModel();
    const venue = await Venue.findById(req.params.id);
    if (!venue) return res.status(404).json({ message: 'Venue not found' });

    const { name, code, building, capacity, description, isActive } = req.body;
    if (typeof name === 'string' && name.trim()) venue.name = name.trim();
    if (typeof code === 'string') venue.code = code.trim().toUpperCase();
    if (typeof building === 'string') venue.building = building.trim();
    if (capacity !== undefined) venue.capacity = capacity ? Number(capacity) : undefined;
    if (typeof description === 'string') venue.description = description.trim();
    if (typeof isActive === 'boolean') venue.isActive = isActive;

    await venue.save();
    await writeAudit(req, 'UPDATE_VENUE', 'venue', venue._id, `Updated venue "${venue.name}"`);
    res.json(venue);
  } catch (err) {
    console.error('[Admin PATCH /venues/:id]', err);
    res.status(500).json({ message: err.message || 'Failed to update venue' });
  }
});

/* ==========================
- 6. MEETINGS (FULL OVERRIDE, FORCE-END, SINGLE & BULK DELETE)
- ========================== */
router.get('/meetings', async (req, res) => {
  try {
    const Meeting = getMeetingModel();
    const { search = '', status = 'all' } = req.query;
    const filter = {};

    if (status !== 'all') filter.status = status;
    if (search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ meeting_name: rx }, { meeting_description: rx }, { meetingid: rx }];
    }

    const meetings = await Meeting.find(filter)
      .populate('createdBy', 'firstName lastName email facultyId isActive')
      .populate('approver', 'firstName lastName email facultyId isActive')
      .populate('currentScribe', 'firstName lastName facultyId isActive')
      .populate('venue', 'name code')
      .populate('departments', 'name code')
      .sort({ meeting_datetime: -1 })
      .lean();

    res.json(meetings);
  } catch (err) {
    console.error('[Admin GET /meetings]', err);
    res.status(500).json({ message: 'Failed to load meetings' });
  }
});

router.patch('/meetings/:id', async (req, res) => {
  try {
    const Meeting = getMeetingModel();
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });

    const allowedFields = [
      'meeting_name',
      'meeting_description',
      'meeting_datetime',
      'meeting_duration',
      'venue',
      'departments',
      'priority',
      'meetingType',
      'status',
      'meetingStarted',
      'meetingEnded',
      'createdBy',
      'approver',
      'currentScribe',
      'rejectionReason',
      'cancellationReason',
      'attendees'
    ];

    const changedKeys = [];
    for (const key of allowedFields) {
      if (req.body[key] === undefined) continue;
      if (key === 'meeting_datetime') {
        const parsed = new Date(req.body[key]);
        if (!Number.isNaN(parsed.getTime())) {
          meeting[key] = parsed;
          changedKeys.push(key);
        }
      } else if (key === 'meeting_duration') {
        const num = Number(req.body[key]);
        if (Number.isFinite(num) && num > 0) {
          meeting[key] = num;
          changedKeys.push(key);
        }
      } else if (['venue', 'createdBy', 'approver', 'currentScribe'].includes(key)) {
        meeting[key] = req.body[key] || null;
        changedKeys.push(key);
      } else {
        meeting[key] = req.body[key];
        changedKeys.push(key);
      }
    }

    await meeting.save();
    await writeAudit(
      req,
      'ADMIN_EDIT_MEETING',
      'meeting',
      meeting._id,
      `Edited meeting "${meeting.meeting_name}" (${changedKeys.join(', ')})`,
      { changedKeys }
    );

    const updated = await Meeting.findById(meeting._id)
      .populate('createdBy', 'firstName lastName email facultyId isActive')
      .populate('approver', 'firstName lastName email facultyId isActive')
      .populate('currentScribe', 'firstName lastName facultyId isActive')
      .populate('venue', 'name code')
      .populate('departments', 'name code')
      .lean();

    res.json(updated);
  } catch (err) {
    console.error('[Admin PATCH /meetings/:id]', err);
    res.status(500).json({ message: err.message || 'Failed to update meeting' });
  }
});

router.post('/meetings/:id/force-end', async (req, res) => {
  try {
    const Meeting = getMeetingModel();
    const Attendance = getAttendanceModel();
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });

    const endedAt = new Date();
    meeting.meetingStarted = true;
    meeting.meetingEnded = true;
    meeting.status = 'completed';
    await meeting.save();

    if (Attendance && typeof Attendance.updateMany === 'function') {
      await Attendance.updateMany(
        { meeting: meeting._id, isCurrentlyActive: true },
        { $set: { isCurrentlyActive: false, lastHeartbeat: endedAt } }
      );
    }

    await writeAudit(
      req,
      'FORCE_END_MEETING',
      'meeting',
      meeting._id,
      `Force-ended meeting "${meeting.meeting_name}"`
    );
    res.json({ message: 'Meeting force-ended', meeting });
  } catch (err) {
    console.error('[Admin POST /meetings/:id/force-end]', err);
    res.status(500).json({ message: 'Failed to force-end meeting' });
  }
});

router.delete('/meetings/:id', async (req, res) => {
  try {
    const Meeting = getMeetingModel();
    const Notification = getNotificationModel();
    const Minute = getMinuteModel();
    const Attendance = getAttendanceModel();
    const Task = getTaskModel();

    const includeRelated = req.query.includeRelated !== 'false';
    const meeting = await Meeting.findByIdAndDelete(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });

    if (includeRelated) {
      await Promise.all([
        Minute ? Minute.deleteMany({ meeting: meeting._id }) : Promise.resolve(),
        Attendance && typeof Attendance.deleteMany === 'function'
          ? Attendance.deleteMany({ meeting: meeting._id })
          : Promise.resolve(),
        Notification ? Notification.deleteMany({ relatedMeeting: meeting._id }) : Promise.resolve(),
        Task ? Task.deleteMany({ meeting: meeting._id }) : Promise.resolve()
      ]);
    }

    await writeAudit(
      req,
      'DELETE_MEETING',
      'meeting',
      meeting._id,
      `Deleted meeting "${meeting.meeting_name}" (status was "${meeting.status}")`,
      { includeRelated }
    );

    res.json({ message: 'Meeting deleted', id: meeting._id });
  } catch (err) {
    console.error('[Admin DELETE /meetings/:id]', err);
    res.status(500).json({ message: 'Failed to delete meeting' });
  }
});

router.delete('/meetings', async (req, res) => {
  try {
    const Meeting = getMeetingModel();
    const Notification = getNotificationModel();
    const Minute = getMinuteModel();
    const Attendance = getAttendanceModel();
    const Task = getTaskModel();

    const { confirmText, status = 'all', includeRelated = true } = req.body || {};
    if (confirmText !== 'DELETE ALL MEETINGS') {
      return res.status(400).json({
        message: 'Confirmation phrase mismatch. Type "DELETE ALL MEETINGS" exactly.'
      });
    }

    const filter = status && status !== 'all' ? { status } : {};
    const targetIds = await Meeting.find(filter).distinct('_id');

    if (targetIds.length === 0) {
      return res.json({ deletedCount: 0, message: 'No meetings matched the filter' });
    }

    const delRes = await Meeting.deleteMany({ _id: { $in: targetIds } });

    if (includeRelated) {
      await Promise.all([
        Minute ? Minute.deleteMany({ meeting: { $in: targetIds } }) : Promise.resolve(),
        Attendance && typeof Attendance.deleteMany === 'function'
          ? Attendance.deleteMany({ meeting: { $in: targetIds } })
          : Promise.resolve(),
        Notification ? Notification.deleteMany({ relatedMeeting: { $in: targetIds } }) : Promise.resolve(),
        Task ? Task.deleteMany({ meeting: { $in: targetIds } }) : Promise.resolve()
      ]);
    }

    await writeAudit(
      req,
      'BULK_DELETE_MEETINGS',
      'meeting',
      '',
      `Purged ${delRes.deletedCount} meeting(s) (scope: ${status})`,
      { deletedCount: delRes.deletedCount, status, includeRelated }
    );

    res.json({ deletedCount: delRes.deletedCount, message: `Deleted ${delRes.deletedCount} meetings` });
  } catch (err) {
    console.error('[Admin DELETE /meetings]', err);
    res.status(500).json({ message: 'Failed to delete meetings' });
  }
});

/* ==========================
- 7. AUDIT LOGS & SETTINGS
- ========================== */
router.get('/audit-logs', async (req, res) => {
  try {
    const { entityType = 'all', limit = 60 } = req.query;
    const filter = entityType !== 'all' ? { entityType } : {};
    const logs = await AuditLog.find(filter)
      .populate('actor', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(Math.min(200, Math.max(10, Number(limit) || 60)))
      .lean();
    res.json(logs);
  } catch (err) {
    console.error('[Admin GET /audit-logs]', err);
    res.status(500).json({ message: 'Failed to load audit logs' });
  }
});

router.get('/settings', async (req, res) => {
  try {
    const settings = await AppSetting.getSingleton();
    res.json(settings);
  } catch (err) {
    console.error('[Admin GET /settings]', err);
    res.status(500).json({ message: 'Failed to load settings' });
  }
});

router.patch('/settings', async (req, res) => {
  try {
    const settings = await AppSetting.getSingleton();
    const {
      allowPublicSignup,
      defaultTaskMaxDays,
      autoCancelOvertimeEnabled,
      overtimeGraceMinutes
    } = req.body;

    if (typeof allowPublicSignup === 'boolean') settings.allowPublicSignup = allowPublicSignup;
    if (defaultTaskMaxDays !== undefined) {
      settings.defaultTaskMaxDays = Math.min(365, Math.max(1, Number(defaultTaskMaxDays) || 30));
    }
    if (typeof autoCancelOvertimeEnabled === 'boolean') {
      settings.autoCancelOvertimeEnabled = autoCancelOvertimeEnabled;
    }
    if (overtimeGraceMinutes !== undefined) {
      settings.overtimeGraceMinutes = Math.min(240, Math.max(5, Number(overtimeGraceMinutes) || 30));
    }
    settings.updatedBy = req.user._id;
    await settings.save();

    await writeAudit(
      req,
      'UPDATE_SETTINGS',
      'setting',
      settings._id,
      `Updated system settings (publicSignup=${settings.allowPublicSignup})`
    );
    res.json(settings);
  } catch (err) {
    console.error('[Admin PATCH /settings]', err);
    res.status(500).json({ message: 'Failed to update settings' });
  }
});

module.exports = router;