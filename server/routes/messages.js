const router = require('express').Router();
const mongoose = require('mongoose');
const authMiddleware = require('../middleware/auth');
const { Conversation } = require('../models/conversation');
const { Message } = require('../models/message');
const { User } = require('../models/user');
const { Department } = require('../models/department');

const USER_SELECT = 'firstName lastName email facultyId role department';

function getUserId(req) {
  return String(req.user?.id || req.user?._id || '');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function populateConversation(query) {
  return query
    .populate({
      path: 'participants',
      select: USER_SELECT,
      populate: { path: 'department', select: 'name code' }
    })
    .populate('admin', 'firstName lastName email')
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'firstName lastName' }
    });
}

async function getOrCreateSelfConversation(userId) {
  const userObjId = new mongoose.Types.ObjectId(userId);

  let selfConv = await populateConversation(
    Conversation.findOne({
      isGroup: false,
      participants: { $size: 1, $all: [userObjId] }
    }).sort({ updatedAt: -1 })
  );

  if (!selfConv) {
    selfConv = new Conversation({
      isGroup: false,
      participants: [userObjId]
    });
    await selfConv.save();
    selfConv = await populateConversation(Conversation.findById(selfConv._id));
  }

  return selfConv;
}

// 1. Search or browse users (supports full name, email, facultyId, role, department)
router.get('/users/search', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const rawQuery = typeof req.query.query === 'string' ? req.query.query.trim() : '';
    const includeSelf = req.query.includeSelf === 'true';

    // Match active users and legacy docs without an explicit isActive flag
    const filter = {
      isActive: { $ne: false }
    };

    if (!includeSelf && currentUserId) {
      filter._id = { $ne: currentUserId };
    }

    if (rawQuery.length > 0) {
      const terms = rawQuery.split(/\s+/).filter(Boolean);
      const termConditions = [];

      for (const term of terms) {
        const regex = new RegExp(escapeRegex(term), 'i');

        const matchingDepartments = await Department.find({
          $or: [{ name: regex }, { code: regex }]
        }).select('_id');
        const deptIds = matchingDepartments.map((d) => d._id);

        const orGroup = [
          { firstName: regex },
          { lastName: regex },
          { email: regex },
          { facultyId: regex },
          { role: regex }
        ];

        if (deptIds.length > 0) {
          orGroup.push({ department: { $in: deptIds } });
        }

        termConditions.push({ $or: orGroup });
      }

      if (termConditions.length > 0) {
        filter.$and = termConditions;
      }
    }

    const users = await User.find(filter)
      .populate('department', 'name code')
      .select(USER_SELECT)
      .sort({ firstName: 1, lastName: 1 })
      .limit(50);

    return res.status(200).send(users);
  } catch (err) {
    console.error('User search error:', err);
    return res.status(500).send({ message: 'Failed to search users' });
  }
});

// 2. Get all conversations for logged-in user (auto-creates & pins self chat at top)
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    await getOrCreateSelfConversation(currentUserId);

    const allConversations = await populateConversation(
      Conversation.find({ participants: currentUserId })
    ).sort({ updatedAt: -1 });

    // Guard against duplicate self-chats from concurrent calls (e.g., React StrictMode in dev)
    let seenSelf = false;
    const conversations = allConversations.filter((conv) => {
      const isSelf = !conv.isGroup && conv.participants?.length === 1;
      if (!isSelf) return true;
      if (seenSelf) return false;
      seenSelf = true;
      return true;
    });

    conversations.sort((a, b) => {
      const aSelf = !a.isGroup && a.participants?.length === 1 ? 1 : 0;
      const bSelf = !b.isGroup && b.participants?.length === 1 ? 1 : 0;
      if (aSelf !== bSelf) return bSelf - aSelf;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });

    return res.status(200).send(conversations);
  } catch (err) {
    console.error('Fetch conversations error:', err);
    return res.status(500).send({ message: 'Failed to load conversations' });
  }
});

// 3. Start or open a 1-on-1 direct chat (or self chat if targeting yourself)
router.post('/conversations/direct', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { email, userId } = req.body;

    if (userId && !mongoose.isValidObjectId(userId)) {
      return res.status(400).send({ message: 'Invalid user ID' });
    }

    const targetUser = userId
      ? await User.findById(userId)
      : await User.findOne({ email: email?.toLowerCase().trim() });

    if (!targetUser || targetUser.isActive === false) {
      return res.status(404).send({ message: 'User not found with that email' });
    }

    // If user selected themselves, return their pinned self conversation
    if (targetUser._id.toString() === currentUserId) {
      const selfConv = await getOrCreateSelfConversation(currentUserId);
      return res.status(200).send(selfConv);
    }

    let conversation = await populateConversation(
      Conversation.findOne({
        isGroup: false,
        isSelf: { $ne: true },
        participants: { $all: [currentUserId, targetUser._id],$size: 2 }
      })
    );

    if (!conversation) {
      conversation = new Conversation({
        isGroup: false,
        isSelf: false,
        participants: [currentUserId, targetUser._id]
      });
      await conversation.save();
      conversation = await populateConversation(Conversation.findById(conversation._id));
    }

    return res.status(200).send(conversation);
  } catch (err) {
    console.error('Direct chat error:', err);
    return res.status(500).send({ message: 'Failed to start conversation' });
  }
});

// 4. Create a new group
router.post('/conversations/group', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { name, participantIds = [] } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).send({ message: 'Group name is required' });
    }

    const uniqueMembers = Array.from(
      new Set([currentUserId, ...participantIds.map((id) => String(id))])
    );

    if (uniqueMembers.length < 2) {
      return res.status(400).send({ message: 'Add at least one member to create a group' });
    }

    const group = new Conversation({
      name: name.trim(),
      isGroup: true,
      isSelf: false,
      participants: uniqueMembers,
      admin: currentUserId
    });

    await group.save();
    const populatedGroup = await populateConversation(Conversation.findById(group._id));

    return res.status(201).send(populatedGroup);
  } catch (err) {
    console.error('Create group error:', err);
    return res.status(500).send({ message: 'Failed to create group' });
  }
});

// 5. Add member to group (admin only)
router.put('/conversations/:id/add-member', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { userId, email } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid group ID' });
    }
    if (userId && !mongoose.isValidObjectId(userId)) {
      return res.status(400).send({ message: 'Invalid user ID' });
    }

    const group = await Conversation.findById(req.params.id);
    if (!group || !group.isGroup) {
      return res.status(404).send({ message: 'Group not found' });
    }
    if (group.admin?.toString() !== currentUserId) {
      return res.status(403).send({ message: 'Only the group admin can add members' });
    }

    const userToAdd = userId
      ? await User.findById(userId)
      : await User.findOne({ email: email?.toLowerCase().trim() });

    if (!userToAdd || userToAdd.isActive === false) {
      return res.status(404).send({ message: 'User not found' });
    }

    const alreadyMember = group.participants.some(
      (p) => p.toString() === userToAdd._id.toString()
    );
    if (!alreadyMember) {
      group.participants.push(userToAdd._id);
      await group.save();
    }

    const populatedGroup = await populateConversation(Conversation.findById(group._id));
    return res.status(200).send(populatedGroup);
  } catch (err) {
    console.error('Add member error:', err);
    return res.status(500).send({ message: 'Failed to add member' });
  }
});

// 6. Remove member from group (admin removes anyone; non-admin can leave)
router.put('/conversations/:id/remove-member', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { userId } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid group ID' });
    }

    const group = await Conversation.findById(req.params.id);
    if (!group || !group.isGroup) {
      return res.status(404).send({ message: 'Group not found' });
    }

    const targetId = String(userId || '');
    const isAdmin = group.admin?.toString() === currentUserId;
    const isRemovingSelf = targetId === currentUserId;

    if (!isAdmin && !isRemovingSelf) {
      return res.status(403).send({ message: 'Only the group admin can remove members' });
    }
    if (targetId === group.admin?.toString()) {
      return res.status(400).send({ message: 'Admin cannot be removed. Delete the group instead.' });
    }

    group.participants = group.participants.filter((p) => p.toString() !== targetId);
    await group.save();

    const populatedGroup = await populateConversation(Conversation.findById(group._id));
    return res.status(200).send(populatedGroup);
  } catch (err) {
    console.error('Remove member error:', err);
    return res.status(500).send({ message: 'Failed to remove member' });
  }
});

// 7. Delete group (admin only; cannot delete direct or self chats)
router.delete('/conversations/:id', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid group ID' });
    }

    const group = await Conversation.findById(req.params.id);
    if (!group || !group.isGroup) {
      return res.status(404).send({ message: 'Group not found' });
    }
    if (group.admin?.toString() !== currentUserId) {
      return res.status(403).send({ message: 'Only the group admin can delete this group' });
    }

    await Message.deleteMany({ conversation: group._id });
    await group.deleteOne();

    return res.status(200).send({ message: 'Group deleted successfully' });
  } catch (err) {
    console.error('Delete group error:', err);
    return res.status(500).send({ message: 'Failed to delete group' });
  }
});

// 8. Get messages for a conversation
router.get('/conversations/:id/messages', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid conversation ID' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).send({ message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => p.toString() === currentUserId)) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const messages = await Message.find({ conversation: req.params.id })
      .populate('sender', 'firstName lastName email facultyId')
      .sort({ createdAt: 1 });

    return res.status(200).send(messages);
  } catch (err) {
    console.error('Fetch messages error:', err);
    return res.status(500).send({ message: 'Failed to load messages' });
  }
});

// 9. Send a message
router.post('/conversations/:id/messages', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { text } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({ message: 'Invalid conversation ID' });
    }
    if (!text || !text.trim()) {
      return res.status(400).send({ message: 'Message text is required' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).send({ message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => p.toString() === currentUserId)) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const message = new Message({
      conversation: req.params.id,
      sender: currentUserId,
      text: text.trim()
    });
    await message.save();

    conversation.lastMessage = message._id;
    await conversation.save();

    await message.populate('sender', 'firstName lastName email facultyId');
    return res.status(201).send(message);
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).send({ message: 'Failed to send message' });
  }
});

module.exports = router;