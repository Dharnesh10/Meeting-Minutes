// server/routes/workItems.js
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const authMiddleware = require('../middleware/auth');
const WorkItem = require('../models/WorkItem');
const { User } = require('../models/user');

const ALLOWED_STATUSES = ['new', 'active', 'closed'];
const ALLOWED_PRIORITIES = ['low', 'medium', 'high'];

router.use(authMiddleware);

// GET /api/work-items?department=<id|all|mine|my_dept>&status=<status>&search=<q>
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { department, status = 'all', search = '' } = req.query;

    const currentUser = await User.findById(userId).select('department').lean();
    if (!currentUser) return res.status(404).json({ message: 'User not found' });

    const filter = {};

    // Department scope: default to user's own department
    if (!department || department === 'my_dept') {
      filter.department = currentUser.department;
    } else if (department === 'mine') {
      filter.owner = userId;
    } else if (department !== 'all' && mongoose.Types.ObjectId.isValid(department)) {
      filter.department = department;
    }

    if (status && status !== 'all' && ALLOWED_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { description: rx }];
    }

    const items = await WorkItem.find(filter)
      .populate('owner', 'firstName lastName email facultyId role')
      .populate('department', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    res.json(items);
  } catch (err) {
    console.error('[GET /work-items]', err);
    res.status(500).json({ message: 'Failed to load work items' });
  }
});

// POST /api/work-items
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const currentUser = await User.findById(userId).select('department').lean();
    if (!currentUser?.department) {
      return res.status(400).json({ message: 'User must belong to a department' });
    }

    const { title, description, priority, status, dueDate } = req.body;
    if (!String(title || '').trim()) {
      return res.status(400).json({ message: 'Title is required' });
    }

    const validStatus = ALLOWED_STATUSES.includes(status) ? status : 'new';
    const validPriority = ALLOWED_PRIORITIES.includes(priority) ? priority : 'medium';

    const item = await WorkItem.create({
      title: String(title).trim(),
      description: String(description || '').trim(),
      priority: validPriority,
      status: validStatus,
      dueDate: dueDate ? new Date(dueDate) : null,
      owner: userId,
      department: currentUser.department,
      completedAt: validStatus === 'closed' ? new Date() : null
    });

    const populated = await WorkItem.findById(item._id)
      .populate('owner', 'firstName lastName email facultyId role')
      .populate('department', 'name code')
      .lean();

    res.status(201).json(populated);
  } catch (err) {
    console.error('[POST /work-items]', err);
    res.status(500).json({ message: 'Failed to create work item' });
  }
});

// PATCH /api/work-items/:id (owner only)
router.patch('/:id', async (req, res) => {
  try {
    const userId = String(req.user.id || req.user._id);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid work item ID' });
    }

    const item = await WorkItem.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Work item not found' });

    if (String(item.owner) !== userId) {
      return res.status(403).json({ message: 'You can only edit your own work items' });
    }

    const { title, description, priority, status, dueDate } = req.body;
    if (typeof title === 'string' && title.trim()) item.title = title.trim();
    if (typeof description === 'string') item.description = description.trim();
    if (ALLOWED_PRIORITIES.includes(priority)) item.priority = priority;
    if (dueDate !== undefined) item.dueDate = dueDate ? new Date(dueDate) : null;

    if (ALLOWED_STATUSES.includes(status)) {
      item.status = status;
      item.completedAt = status === 'closed' ? new Date() : null;
    }

    await item.save();

    const populated = await WorkItem.findById(item._id)
      .populate('owner', 'firstName lastName email facultyId role')
      .populate('department', 'name code')
      .lean();

    res.json(populated);
  } catch (err) {
    console.error('[PATCH /work-items/:id]', err);
    res.status(500).json({ message: 'Failed to update work item' });
  }
});

// DELETE /api/work-items/:id (owner only)
router.delete('/:id', async (req, res) => {
  try {
    const userId = String(req.user.id || req.user._id);
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid work item ID' });
    }

    const item = await WorkItem.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Work item not found' });

    if (String(item.owner) !== userId) {
      return res.status(403).json({ message: 'You can only delete your own work items' });
    }

    await WorkItem.findByIdAndDelete(item._id);
    res.json({ message: 'Work item deleted', id: item._id });
  } catch (err) {
    console.error('[DELETE /work-items/:id]', err);
    res.status(500).json({ message: 'Failed to delete work item' });
  }
});

module.exports = router;