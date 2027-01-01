const router = require('express').Router();
const mongoose = require('mongoose');
const path = require('path');
const multer = require('multer');
const authMiddleware = require('../middleware/auth');
const { Conversation } = require('../models/conversation');
const { Message } = require('../models/message');
const { MessageAttachment } = require('../models/messageAttachment');
const { MessageMeta } = require('../models/messageMeta');
const { CallSession } = require('../models/callSession');
const { User } = require('../models/user');
const { Department } = require('../models/department');

const USER_SELECT = 'firstName lastName email facultyId role department';
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (safely below MongoDB's 16 MB doc limit)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES }
});

// Only serve safe raster images inline; SVGs/HTML stay as forced downloads to prevent XSS
const SAFE_INLINE_IMAGES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp'
]);

function getUserId(req) {
  return String(req.user?.id || req.user?._id || '');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeMimeType(mimeType = '') {
  return mimeType.split(';')[0].trim().toLowerCase() || 'application/octet-stream';
}

function getAttachmentCategory(mimeType = '', isVoiceNote = false) {
  if (isVoiceNote) return 'audio';
  const base = normalizeMimeType(mimeType);
  if (SAFE_INLINE_IMAGES.has(base)) return 'image';
  if (base.startsWith('audio/')) return 'audio';
  return 'file';
}

function getFallbackMessageText(category, originalName, isVoiceNote = false) {
  if (isVoiceNote) return '🎤 Voice message';
  if (category === 'image') return `📷 ${originalName}`;
  if (category === 'audio') return `🎵 ${originalName}`;
  return `📎 ${originalName}`;
}

function isDefaultAttachmentText(text, attachment) {
  if (!attachment) return false;
  return (
    text === '🎤 Voice message' ||
    text === `📷 ${attachment.originalName}` ||
    text === `📎 ${attachment.originalName}` ||
    text === `🎵 ${attachment.originalName}`
  );
}

function sanitizeFileName(name = 'file') {
  return path.basename(name).replace(/[\r\n"]/g, '_').slice(0, 200) || 'file';
}

function handleSingleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).send({ message: 'File exceeds the 10 MB size limit' });
    }
    return res.status(400).send({ message: err.message || 'Invalid file upload' });
  });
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

async function resolveValidReplyTarget(replyToRaw, conversationId) {
  if (!replyToRaw || typeof replyToRaw !== 'string' || !replyToRaw.trim()) {
    return null;
  }
  const replyToId = replyToRaw.trim();
  if (!mongoose.isValidObjectId(replyToId)) {
    return { error: 'Invalid reply target ID' };
  }
  const target = await Message.findOne({
    _id: replyToId,
    conversation: conversationId
  }).select('_id');
  if (!target) {
    return { error: 'The message you are replying to no longer exists' };
  }
  return { targetId: target._id };
}

async function enrichMessages(messages) {
  if (!messages || !messages.length) return [];

  const plainMessages = messages.map((msg) =>
    typeof msg.toObject === 'function' ? msg.toObject() : msg
  );
  const messageIds = plainMessages.map((m) => m._id);

  const [allAttachments, allMetas] = await Promise.all([
    MessageAttachment.find({ message: { $in: messageIds } })
      .select('-data')
      .lean(),
    MessageMeta.find({ message: { $in: messageIds } })
      .populate('reactions.user', 'firstName lastName email')
      .lean()
  ]);

  const attachmentsByMessage = new Map();
  for (const att of allAttachments) {
    const key = String(att.message);
    if (!attachmentsByMessage.has(key)) attachmentsByMessage.set(key, []);
    attachmentsByMessage.get(key).push(att);
  }

  const metaByMessage = new Map();
  const replyIdsSet = new Set();
  const callIdsSet = new Set();

  for (const meta of allMetas) {
    metaByMessage.set(String(meta.message), meta);
    if (meta.replyTo) replyIdsSet.add(String(meta.replyTo));
    if (meta.callInfo?.callId) callIdsSet.add(String(meta.callInfo.callId));
  }

  const replyIds = Array.from(replyIdsSet);
  const callIds = Array.from(callIdsSet);

  const [replyMessages, replyAttachments, callSessions] = await Promise.all([
    replyIds.length
      ? Message.find({ _id: { $in: replyIds } })
          .populate('sender', 'firstName lastName email facultyId')
          .lean()
      : [],
    replyIds.length
      ? MessageAttachment.find({ message: { $in: replyIds } })
          .select('message originalName category size duration')
          .lean()
      : [],
    callIds.length
      ? CallSession.find({ _id: { $in: callIds } })
          .select('status callType roomName title participants host startedAt endedAt')
          .lean()
      : []
  ]);

  const replyAttsByMsg = new Map();
  for (const att of replyAttachments) {
    const key = String(att.message);
    if (!replyAttsByMsg.has(key)) replyAttsByMsg.set(key, []);
    replyAttsByMsg.get(key).push(att);
  }

  const replyMsgMap = new Map();
  for (const rMsg of replyMessages) {
    replyMsgMap.set(String(rMsg._id), rMsg);
  }

  const callMap = new Map();
  for (const session of callSessions) {
    callMap.set(String(session._id), session);
  }

  return plainMessages.map((msg) => {
    const msgKey = String(msg._id);
    const meta = metaByMessage.get(msgKey) || null;
    const attachments = attachmentsByMessage.get(msgKey) || [];

    let replyTo = null;
    if (meta?.replyTo) {
      const rMsg = replyMsgMap.get(String(meta.replyTo));
      if (rMsg) {
        replyTo = {
          _id: rMsg._id,
          text: rMsg.text,
          sender: rMsg.sender || null,
          attachments: replyAttsByMsg.get(String(rMsg._id)) || [],
          isDeleted: false
        };
      } else {
        replyTo = {
          _id: null,
          text: 'Original message was deleted',
          sender: null,
          attachments: [],
          isDeleted: true
        };
      }
    } else if (meta?.hadReply) {
      replyTo = {
        _id: null,
        text: 'Original message was deleted',
        sender: null,
        attachments: [],
        isDeleted: true
      };
    }

    let callInfo = null;
    if (meta?.callInfo?.callId) {
      const session = callMap.get(String(meta.callInfo.callId));
      callInfo = {
        ...meta.callInfo,
        status: session?.status || 'ended',
        joinedCount: session
          ? session.participants.filter((p) => p.status === 'joined').length
          : 0,
        participantCount: session ? session.participants.length : 0,
        host: session?.host || null,
        startedAt: session?.startedAt || null,
        endedAt: session?.endedAt || null
      };
    }

    const reactions = (meta?.reactions || []).filter((r) => r && r.emoji && r.user);

    return {
      ...msg,
      attachments,
      replyTo,
      hadReply: Boolean(meta?.hadReply),
      editedAt: meta?.editedAt || null,
      reactions,
      callInfo
    };
  });
}

async function deleteMessageAndCleanup(message, conversation) {
  const msgId = message._id;

  await Promise.all([
    MessageAttachment.deleteMany({ message: msgId }),
    MessageMeta.deleteOne({ message: msgId }),
    MessageMeta.updateMany(
      { replyTo: msgId },
      { $set: { replyTo: null, hadReply: true } }
    )
  ]);

  await message.deleteOne();

  let newLastMessageId = conversation.lastMessage || null;
  if (String(conversation.lastMessage || '') === String(msgId)) {
    const latest = await Message.findOne({ conversation: conversation._id })
      .sort({ createdAt: -1 })
      .select('_id');
    newLastMessageId = latest ? latest._id : null;
    conversation.set('lastMessage', latest ? latest._id : undefined);
    await conversation.save();
  }

  return newLastMessageId;
}

// Helper: get conversation IDs where the user is a participant (excluding self-only chats)
async function getUserConversationIds(userId) {
  if (!mongoose.isValidObjectId(userId)) return [];
  const userObjId = new mongoose.Types.ObjectId(userId);
  const convs = await Conversation.find({
    participants: userObjId,
    $expr: { $gt: [{ $size: '$participants' }, 1] }
  }).select('_id').lean();
  return convs.map((c) => c._id);
}

// 1. Get total unread message count across ALL chats (for Sidebar red badge)
router.get('/unread-count', authMiddleware, async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const userId = getUserId(req);
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(200).send({ totalUnread: 0 });
    }

    const userObjId = new mongoose.Types.ObjectId(userId);
    const conversationIds = await getUserConversationIds(userId);
    if (!conversationIds.length) {
      return res.status(200).send({ totalUnread: 0 });
    }

    const totalUnread = await Message.countDocuments({
      conversation: { $in: conversationIds },
      sender: { $ne: userObjId },
      readBy: { $ne: userObjId }
    });

    return res.status(200).send({ totalUnread });
  } catch (err) {
    console.error('Unread count error:', err);
    return res.status(500).send({ message: 'Server error' });
  }
});

// 2. Mark all messages in a conversation as read when user opens the chat
router.put('/:conversationId/read', authMiddleware, async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!mongoose.isValidObjectId(req.params.conversationId)) {
      return res.status(400).send({ message: 'Invalid conversation ID' });
    }

    const userObjId = new mongoose.Types.ObjectId(userId);
    await Message.updateMany(
      {
        conversation: req.params.conversationId,
        sender: { $ne: userObjId },
        readBy: { $ne: userObjId }
      },
      { $addToSet: { readBy: userObjId } }
    );

    return res.status(200).send({ success: true });
  } catch (err) {
    console.error('Mark read error:', err);
    return res.status(500).send({ message: 'Server error' });
  }
});

// 1. Search or browse users (supports full name, email, facultyId, role, department)
router.get('/users/search', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const rawQuery = typeof req.query.query === 'string' ? req.query.query.trim() : '';
    const includeSelf = req.query.includeSelf === 'true';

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

    const userObjId = new mongoose.Types.ObjectId(currentUserId);
    const nonSelfConvIds = conversations
      .filter((c) => !(!c.isGroup && c.participants?.length === 1))
      .map((c) => c._id);

    const unreadCountsByConv = new Map();
    if (nonSelfConvIds.length > 0) {
      const counts = await Message.aggregate([
        {
          $match: {
            conversation: { $in: nonSelfConvIds },
            sender: { $ne: userObjId },
            readBy: { $ne: userObjId }
          }
        },
        {
          $group: {
            _id: '$conversation',
            count: { $sum: 1 }
          }
        }
      ]);
      for (const row of counts) {
        unreadCountsByConv.set(String(row._id), row.count);
      }
    }

    const withUnread = conversations.map((conv) => {
      const plain = typeof conv.toObject === 'function' ? conv.toObject() : conv;
      return {
        ...plain,
        unreadCount: unreadCountsByConv.get(String(plain._id)) || 0
      };
    });

    res.set('Cache-Control', 'no-store');
    return res.status(200).send(withUnread);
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

    if (targetUser._id.toString() === currentUserId) {
      const selfConv = await getOrCreateSelfConversation(currentUserId);
      return res.status(200).send(selfConv);
    }

    let conversation = await populateConversation(
      Conversation.findOne({
        isGroup: false,
        participants: { $all: [currentUserId, targetUser._id], $size: 2 }
      })
    );

    if (!conversation) {
      conversation = new Conversation({
        isGroup: false,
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

    await Promise.all([
      MessageAttachment.deleteMany({ conversation: group._id }),
      MessageMeta.deleteMany({ conversation: group._id }),
      CallSession.deleteMany({ conversation: group._id }),
      Message.deleteMany({ conversation: group._id })
    ]);
    await group.deleteOne();

    return res.status(200).send({ message: 'Group deleted successfully' });
  } catch (err) {
    console.error('Delete group error:', err);
    return res.status(500).send({ message: 'Failed to delete group' });
  }
});

// 8. Get messages for a conversation (enriched with attachments, replies, edits, reactions, callInfo)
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

    const userObjId = new mongoose.Types.ObjectId(currentUserId);
    // Mark incoming messages in this conversation as read when loaded
    await Message.updateMany(
      {
        conversation: req.params.id,
        sender: { $ne: userObjId },
        readBy: { $ne: userObjId }
      },
      { $addToSet: { readBy: userObjId } }
    );

    const messages = await Message.find({ conversation: req.params.id })
      .populate('sender', 'firstName lastName email facultyId')
      .populate('readBy', 'firstName lastName')
      .sort({ createdAt: 1 })
      .lean();

    const enrichedMessages = await enrichMessages(messages);
    return res.status(200).send(enrichedMessages);
  } catch (err) {
    console.error('Fetch messages error:', err);
    return res.status(500).send({ message: 'Failed to load messages' });
  }
});

// 9. Send a text message (supports optional replyTo)
router.post('/conversations/:id/messages', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { text, replyTo } = req.body;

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

    const replyResolution = await resolveValidReplyTarget(replyTo, req.params.id);
    if (replyResolution?.error) {
      return res.status(400).send({ message: replyResolution.error });
    }

    const message = new Message({
      conversation: req.params.id,
      sender: currentUserId,
      text: text.trim(),
      readBy: [currentUserId]
    });
    await message.save();

    if (replyResolution?.targetId) {
      await MessageMeta.create({
        conversation: req.params.id,
        message: message._id,
        replyTo: replyResolution.targetId,
        hadReply: true
      });
    }

    conversation.lastMessage = message._id;
    await conversation.save();

    await message.populate('sender', 'firstName lastName email facultyId');
    const [enriched] = await enrichMessages([message]);
    return res.status(201).send(enriched);
  } catch (err) {
    console.error('Send message error:', err);
    return res.status(500).send({ message: 'Failed to send message' });
  }
});

// 10. Upload any file, image, or voice note (supports optional caption, replyTo, duration)
router.post(
  '/conversations/:id/messages/attachment',
  authMiddleware,
  handleSingleUpload,
  async (req, res) => {
    try {
      const currentUserId = getUserId(req);

      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).send({ message: 'Invalid conversation ID' });
      }
      if (!req.file) {
        return res.status(400).send({ message: 'No file uploaded' });
      }

      const conversation = await Conversation.findById(req.params.id);
      if (!conversation) {
        return res.status(404).send({ message: 'Conversation not found' });
      }
      if (!conversation.participants.some((p) => p.toString() === currentUserId)) {
        return res.status(403).send({ message: 'Access denied' });
      }

      const replyResolution = await resolveValidReplyTarget(req.body.replyTo, req.params.id);
      if (replyResolution?.error) {
        return res.status(400).send({ message: replyResolution.error });
      }

      const originalName = sanitizeFileName(req.file.originalname);
      const mimeType = normalizeMimeType(req.file.mimetype);
      const isVoiceNote = req.body.isVoiceNote === 'true';
      const category = getAttachmentCategory(mimeType, isVoiceNote);
      const parsedDuration = Number(req.body.duration);
      const duration =
        Number.isFinite(parsedDuration) && parsedDuration > 0
          ? Math.round(parsedDuration)
          : undefined;

      const caption = typeof req.body.caption === 'string' ? req.body.caption.trim() : '';
      const messageText = caption || getFallbackMessageText(category, originalName, isVoiceNote);

      const message = new Message({
        conversation: req.params.id,
        sender: currentUserId,
        text: messageText,
        readBy: [currentUserId]
      });
      await message.save();

      const attachment = new MessageAttachment({
        conversation: req.params.id,
        message: message._id,
        originalName,
        mimeType,
        size: req.file.size,
        category,
        duration,
        data: req.file.buffer
      });
      await attachment.save();

      if (replyResolution?.targetId) {
        await MessageMeta.create({
          conversation: req.params.id,
          message: message._id,
          replyTo: replyResolution.targetId,
          hadReply: true
        });
      }

      conversation.lastMessage = message._id;
      await conversation.save();

      await message.populate('sender', 'firstName lastName email facultyId');
      const [enriched] = await enrichMessages([message]);
      return res.status(201).send(enriched);
    } catch (err) {
      console.error('Upload attachment error:', err);
      return res.status(500).send({ message: 'Failed to upload attachment' });
    }
  }
);

// 11. Download / stream an attachment (participant check required)
router.get('/attachments/:attachmentId', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);

    if (!mongoose.isValidObjectId(req.params.attachmentId)) {
      return res.status(400).send({ message: 'Invalid attachment ID' });
    }

    const attachment = await MessageAttachment.findById(req.params.attachmentId);
    if (!attachment) {
      return res.status(404).send({ message: 'Attachment not found' });
    }

    const conversation = await Conversation.findById(attachment.conversation);
    if (!conversation || !conversation.participants.some((p) => p.toString() === currentUserId)) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const asciiName = attachment.originalName.replace(/[^\x20-\x7E]|["\\]/g, '_');
    const encodedName = encodeURIComponent(attachment.originalName);
    const disposition =
      attachment.category === 'image' || attachment.category === 'audio' ? 'inline' : 'attachment';

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', attachment.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`
    );

    return res.status(200).send(attachment.data);
  } catch (err) {
    console.error('Fetch attachment error:', err);
    return res.status(500).send({ message: 'Failed to load attachment' });
  }
});

// 12. Edit a message (sender only; supports editing captions on attachment messages)
router.put('/conversations/:id/messages/:messageId', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const { text } = req.body;

    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !mongoose.isValidObjectId(req.params.messageId)
    ) {
      return res.status(400).send({ message: 'Invalid conversation or message ID' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).send({ message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => p.toString() === currentUserId)) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const message = await Message.findOne({
      _id: req.params.messageId,
      conversation: req.params.id
    });
    if (!message) {
      return res.status(404).send({ message: 'Message not found' });
    }
    if (String(message.sender) !== currentUserId) {
      return res.status(403).send({ message: 'You can only edit your own messages' });
    }

    const existingMeta = await MessageMeta.findOne({ message: message._id }).select('callInfo');
    if (existingMeta?.callInfo?.callId) {
      return res.status(400).send({ message: 'Call messages cannot be edited' });
    }

    const attachments = await MessageAttachment.find({ message: message._id })
      .select('originalName category')
      .lean();

    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (!trimmed && attachments.length === 0) {
      return res.status(400).send({ message: 'Message text cannot be empty' });
    }

    const nextText = trimmed
      ? trimmed
      : getFallbackMessageText(
          attachments[0].category,
          attachments[0].originalName,
          attachments[0].category === 'audio' &&
            attachments[0].originalName.startsWith('voice-note-')
        );

    message.text = nextText;
    await message.save();

    await MessageMeta.findOneAndUpdate(
      { message: message._id },
      {
        $set: { editedAt: new Date() },
        $setOnInsert: {
          conversation: req.params.id,
          message: message._id
        }
      },
      { upsert: true, new: true }
    );

    await message.populate('sender', 'firstName lastName email facultyId');
    const [enriched] = await enrichMessages([message]);
    return res.status(200).send(enriched);
  } catch (err) {
    console.error('Edit message error:', err);
    return res.status(500).send({ message: 'Failed to edit message' });
  }
});

// 13. Delete a message along with its attachments, voice notes, and metadata (sender only)
router.delete('/conversations/:id/messages/:messageId', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);

    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !mongoose.isValidObjectId(req.params.messageId)
    ) {
      return res.status(400).send({ message: 'Invalid conversation or message ID' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).send({ message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => p.toString() === currentUserId)) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const message = await Message.findOne({
      _id: req.params.messageId,
      conversation: req.params.id
    });
    if (!message) {
      return res.status(404).send({ message: 'Message not found' });
    }
    if (String(message.sender) !== currentUserId) {
      return res.status(403).send({ message: 'You can only delete your own messages' });
    }

    const newLastMessageId = await deleteMessageAndCleanup(message, conversation);
    return res.status(200).send({
      message: 'Message deleted',
      deletedMessageId: String(req.params.messageId),
      lastMessage: newLastMessageId
    });
  } catch (err) {
    console.error('Delete message error:', err);
    return res.status(500).send({ message: 'Failed to delete message' });
  }
});

// 14. Delete a single attachment (removes whole message if no caption or other files remain)
router.delete(
  '/conversations/:id/messages/:messageId/attachments/:attachmentId',
  authMiddleware,
  async (req, res) => {
    try {
      const currentUserId = getUserId(req);

      if (
        !mongoose.isValidObjectId(req.params.id) ||
        !mongoose.isValidObjectId(req.params.messageId) ||
        !mongoose.isValidObjectId(req.params.attachmentId)
      ) {
        return res.status(400).send({ message: 'Invalid ID' });
      }

      const conversation = await Conversation.findById(req.params.id);
      if (!conversation) {
        return res.status(404).send({ message: 'Conversation not found' });
      }
      if (!conversation.participants.some((p) => p.toString() === currentUserId)) {
        return res.status(403).send({ message: 'Access denied' });
      }

      const message = await Message.findOne({
        _id: req.params.messageId,
        conversation: req.params.id
      });
      if (!message) {
        return res.status(404).send({ message: 'Message not found' });
      }
      if (String(message.sender) !== currentUserId) {
        return res.status(403).send({ message: 'You can only delete your own attachments' });
      }

      const attachment = await MessageAttachment.findOne({
        _id: req.params.attachmentId,
        message: message._id,
        conversation: req.params.id
      }).select('originalName category');
      if (!attachment) {
        return res.status(404).send({ message: 'Attachment not found' });
      }

      await MessageAttachment.deleteOne({ _id: attachment._id });

      const remainingCount = await MessageAttachment.countDocuments({ message: message._id });
      const wasOnlyAttachmentWithoutCaption =
        remainingCount === 0 && isDefaultAttachmentText(message.text, attachment);

      if (wasOnlyAttachmentWithoutCaption) {
        const newLastMessageId = await deleteMessageAndCleanup(message, conversation);
        return res.status(200).send({
          deletedAttachmentId: String(attachment._id),
          deletedMessage: true,
          deletedMessageId: String(message._id),
          lastMessage: newLastMessageId
        });
      }

      await message.populate('sender', 'firstName lastName email facultyId');
      const [enriched] = await enrichMessages([message]);
      return res.status(200).send({
        deletedAttachmentId: String(attachment._id),
        deletedMessage: false,
        message: enriched
      });
    } catch (err) {
      console.error('Delete attachment error:', err);
      return res.status(500).send({ message: 'Failed to delete attachment' });
    }
  }
);

// 15. Toggle an emoji reaction on a message
router.post('/conversations/:id/messages/:messageId/reactions', authMiddleware, async (req, res) => {
  try {
    const currentUserId = getUserId(req);
    const rawEmoji = typeof req.body.emoji === 'string' ? req.body.emoji.trim() : '';

    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !mongoose.isValidObjectId(req.params.messageId)
    ) {
      return res.status(400).send({ message: 'Invalid conversation or message ID' });
    }
    if (!rawEmoji || rawEmoji.length > 16) {
      return res.status(400).send({ message: 'Valid emoji is required' });
    }

    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).send({ message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => p.toString() === currentUserId)) {
      return res.status(403).send({ message: 'Access denied' });
    }

    const message = await Message.findOne({
      _id: req.params.messageId,
      conversation: req.params.id
    });
    if (!message) {
      return res.status(404).send({ message: 'Message not found' });
    }

    let meta = await MessageMeta.findOne({ message: message._id });
    if (!meta) {
      try {
        meta = new MessageMeta({
          conversation: req.params.id,
          message: message._id,
          reactions: [{ user: currentUserId, emoji: rawEmoji }]
        });
        await meta.save();
      } catch (err) {
        // Handle rare concurrent reaction creation
        if (err.code !== 11000) throw err;
        meta = await MessageMeta.findOne({ message: message._id });
        const idx = meta.reactions.findIndex(
          (r) => String(r.user?._id || r.user) === currentUserId && r.emoji === rawEmoji
        );
        if (idx >= 0) {
          meta.reactions.splice(idx, 1);
        } else {
          meta.reactions.push({ user: currentUserId, emoji: rawEmoji });
        }
        await meta.save();
      }
    } else {
      const idx = meta.reactions.findIndex(
        (r) => String(r.user?._id || r.user) === currentUserId && r.emoji === rawEmoji
      );
      if (idx >= 0) {
        meta.reactions.splice(idx, 1);
      } else {
        meta.reactions.push({ user: currentUserId, emoji: rawEmoji });
      }
      await meta.save();
    }

    await message.populate('sender', 'firstName lastName email facultyId');
    const [enriched] = await enrichMessages([message]);
    return res.status(200).send(enriched);
  } catch (err) {
    console.error('Toggle reaction error:', err);
    return res.status(500).send({ message: 'Failed to update reaction' });
  }
});

module.exports = router;