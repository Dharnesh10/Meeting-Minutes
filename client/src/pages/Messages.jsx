// client/src/pages/Messages.jsx
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { jwtDecode } from 'jwt-decode';
import axios from '../config/axios';
import API_CONFIG from '../config/api';
import {
  Box,
  Paper,
  Typography,
  TextField,
  IconButton,
  Stack,
  Avatar,
  Badge,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemButton,
  Alert,
  CircularProgress,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon
} from '@mui/material';
import {
  Send,
  Group,
  Settings,
  Delete,
  PersonRemove,
  PersonAdd,
  ArrowBack,
  ExitToApp,
  Check,
  AttachFile,
  Image as ImageIcon,
  Mic,
  Stop,
  Close,
  InsertDriveFile,
  Download,
  GraphicEq,
  Reply,
  Edit,
  AddReaction,
  SentimentSatisfiedAlt,
  MoreVert,
  Call,
  Videocam,
  FiberManualRecord,
  Schedule
} from '@mui/icons-material';
import MessageSidebar from '../components/MessageSidebar';
import EmojiPickerPopover from '../components/EmojiPickerPopover';
import { useCall } from '../context/CallContext';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const PRESENCE_META = {
  available: { label: 'Available', color: '#4caf50' },
  busy: { label: 'Busy', color: '#d32f2f' },
  dnd: { label: 'Do not disturb', color: '#c62828' },
  brb: { label: 'Be right back', color: '#f59e0b' },
  away: { label: 'Away', color: '#eab308' },
  offline: { label: 'Offline', color: '#94a3b8' }
};

function getPresenceMeta(user, nowMs = Date.now()) {
  if (!user) return PRESENCE_META.offline;
  if (user.inCall || user.presence === 'busy') return PRESENCE_META.busy;
  if (user.presence === 'offline') return PRESENCE_META.offline;
  if (user.presence === 'dnd') return PRESENCE_META.dnd;
  if (user.presence === 'brb') return PRESENCE_META.brb;

  const lastSeenMs = user.lastSeen ? new Date(user.lastSeen).getTime() : 0;
  if (!lastSeenMs) return PRESENCE_META.offline;

  const idleMs = nowMs - lastSeenMs;
  if (idleMs > 10 * 60 * 1000) return PRESENCE_META.offline;
  if (idleMs > 2 * 60 * 1000 || user.presence === 'away') return PRESENCE_META.away;

  return PRESENCE_META.available;
}

function getSeenInfo(msg, currentUserId, isGroup, isSelf) {
  if (isSelf || msg?._optimistic || !Array.isArray(msg?.readBy)) return null;

  const readers = msg.readBy.filter((entry) => {
    const rid = String(entry?._id || entry || '');
    return rid && rid !== String(currentUserId);
  });

  if (readers.length === 0) return null;

  if (!isGroup) {
    return 'Seen';
  }

  const names = readers
    .map((r) => (typeof r === 'object' ? `${r.firstName || ''}`.trim() : ''))
    .filter(Boolean);

  if (names.length === 0) {
    return readers.length === 1 ? 'Seen' : `Seen by ${readers.length}`;
  }
  if (names.length === 1) return `Seen by ${names[0]}`;
  if (names.length === 2) return `Seen by ${names[0]}, ${names[1]}`;
  return `Seen by ${names[0]}, ${names[1]} +${names.length - 2}`;
}

function getCurrentUserId() {
  const stored = localStorage.getItem('userId');
  if (stored) return stored;
  try {
    const token = localStorage.getItem('token');
    if (!token) return '';
    const decoded = jwtDecode(token);
    return String(decoded.id || decoded._id || '');
  } catch {
    return '';
  }
}

function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimer(totalSeconds = 0) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatMessageTime(dateValue) {
  if (!dateValue) return '';
  return new Date(dateValue).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata'
  });
}

function getSupportedAudioMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/mp4'
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported?.(type)) || '';
}

function getAudioExtension(mimeType = '') {
  const lower = mimeType.toLowerCase();
  if (lower.includes('mp4') || lower.includes('aac')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  return 'webm';
}

function isDefaultAttachmentText(text, attachments) {
  if (!attachments?.length) return false;
  const att = attachments[0];
  return (
    text === '🎤 Voice message' ||
    text === `📷 ${att.originalName}` ||
    text === `📎 ${att.originalName}` ||
    text === `🎵 ${att.originalName}`
  );
}

function getMessagePreviewText(msg) {
  if (!msg) return '';
  if (msg.isDeleted) return 'Original message was deleted';
  if (msg.callInfo?.callId) {
    return msg.callInfo.callType === 'audio' ? '📞 Audio call' : '📹 Video call';
  }
  const hasAtt = Array.isArray(msg.attachments) && msg.attachments.length > 0;
  if (hasAtt && (!msg.text || isDefaultAttachmentText(msg.text, msg.attachments))) {
    const att = msg.attachments[0];
    if (att.category === 'image') return `📷 ${att.originalName}`;
    if (att.category === 'audio') return `🎤 Voice note${att.duration ? ` (${formatTimer(att.duration)})` : ''}`;
    return `📎 ${att.originalName}`;
  }
  return msg.text || '';
}

function groupReactions(reactions = [], currentUserId) {
  const map = new Map();
  for (const r of reactions) {
    if (!r?.emoji) continue;
    const uid = String(r.user?._id || r.user || '');
    if (!uid) continue;
    const name =
      uid === currentUserId
        ? 'You'
        : `${r.user?.firstName || ''} ${r.user?.lastName || ''}`.trim() || 'Someone';

    if (!map.has(r.emoji)) {
      map.set(r.emoji, {
        emoji: r.emoji,
        count: 0,
        names: [],
        reactedByMe: false
      });
    }
    const entry = map.get(r.emoji);
    entry.count += 1;
    if (!entry.names.includes(name)) entry.names.push(name);
    if (uid === currentUserId) entry.reactedByMe = true;
  }
  return Array.from(map.values());
}

function triggerBlobDownload(blobUrl, filename) {
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename || 'download';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function MessageAttachmentView({
  attachment,
  isMine,
  deleting,
  onPreviewImage,
  onDeleteAttachment
}) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(
    attachment.category === 'image' || attachment.category === 'audio'
  );
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (attachment.category !== 'image' && attachment.category !== 'audio') return;

    let active = true;
    let objectUrl = null;
    setLoading(true);
    setError('');

    axios
      .get(`/messages/attachments/${attachment._id}`, { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(res.data);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setError('Could not load attachment');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment._id, attachment.category]);

  const handleDownload = async () => {
    if (blobUrl) {
      triggerBlobDownload(blobUrl, attachment.originalName);
      return;
    }

    setDownloading(true);
    setError('');
    try {
      const res = await axios.get(`/messages/attachments/${attachment._id}`, {
        responseType: 'blob'
      });
      const tempUrl = URL.createObjectURL(res.data);
      triggerBlobDownload(tempUrl, attachment.originalName);
      setTimeout(() => URL.revokeObjectURL(tempUrl), 1000);
    } catch {
      setError('Download failed');
    } finally {
      setDownloading(false);
    }
  };

  if (attachment.category === 'image') {
    if (loading) {
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}>
          <CircularProgress size={16} color="inherit" />
          <Typography variant="caption">Loading image...</Typography>
        </Box>
      );
    }
    if (error || !blobUrl) {
      return (
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            {error || 'Image unavailable'}
          </Typography>
          {isMine && onDeleteAttachment && (
            <Tooltip title="Delete image">
              <IconButton
                size="small"
                disabled={deleting}
                onClick={() => onDeleteAttachment(attachment)}
                sx={{ color: 'inherit', p: 0.25 }}
              >
                <Delete sx={{ fontSize: 15 }} />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      );
    }
    return (
      <Box sx={{ mb: 0.25, maxWidth: '100%' }}>
        <Box
          component="img"
          src={blobUrl}
          alt={attachment.originalName}
          onClick={() => onPreviewImage({ url: blobUrl, name: attachment.originalName })}
          sx={{
            display: 'block',
            maxWidth: { xs: 200, sm: 260 },
            maxHeight: 240,
            width: '100%',
            borderRadius: 1.5,
            objectFit: 'cover',
            cursor: 'pointer'
          }}
        />
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mt: 0.5, gap: 0.5, minWidth: 0 }}
        >
          <Typography
            variant="caption"
            noWrap
            sx={{ flex: 1, minWidth: 0, opacity: 0.85, fontSize: '0.68rem' }}
          >
            {attachment.originalName}
          </Typography>
          <Stack direction="row" spacing={0.25} alignItems="center" sx={{ flexShrink: 0 }}>
            <Tooltip title="Download image">
              <IconButton size="small" onClick={handleDownload} sx={{ color: 'inherit', p: 0.25 }}>
                <Download sx={{ fontSize: 15 }} />
              </IconButton>
            </Tooltip>
            {isMine && onDeleteAttachment && (
              <Tooltip title="Delete image">
                <IconButton
                  size="small"
                  disabled={deleting}
                  onClick={() => onDeleteAttachment(attachment)}
                  sx={{ color: 'inherit', p: 0.25 }}
                >
                  {deleting ? (
                    <CircularProgress size={13} color="inherit" />
                  ) : (
                    <Delete sx={{ fontSize: 15 }} />
                  )}
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </Stack>
      </Box>
    );
  }

  if (attachment.category === 'audio') {
    return (
      <Box sx={{ minWidth: { xs: 185, sm: 245 }, maxWidth: '100%', mb: 0.25 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
            <GraphicEq sx={{ fontSize: 15, opacity: 0.85, flexShrink: 0 }} />
            <Typography variant="caption" noWrap sx={{ fontSize: '0.7rem', opacity: 0.9 }}>
              Voice note
              {attachment.duration ? ` • ${formatTimer(attachment.duration)}` : ''}
              {attachment.size ? ` (${formatFileSize(attachment.size)})` : ''}
            </Typography>
          </Stack>
          {isMine && onDeleteAttachment && (
            <Tooltip title="Delete voice note">
              <IconButton
                size="small"
                disabled={deleting}
                onClick={() => onDeleteAttachment(attachment)}
                sx={{ color: 'inherit', p: 0.25, ml: 0.5, flexShrink: 0 }}
              >
                {deleting ? (
                  <CircularProgress size={13} color="inherit" />
                ) : (
                  <Delete sx={{ fontSize: 15 }} />
                )}
              </IconButton>
            </Tooltip>
          )}
        </Stack>
        {loading ? (
          <CircularProgress size={16} color="inherit" />
        ) : error || !blobUrl ? (
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            {error || 'Audio unavailable'}
          </Typography>
        ) : (
          <audio
            controls
            src={blobUrl}
            style={{ width: '100%', maxWidth: '100%', height: 34, display: 'block' }}
          />
        )}
      </Box>
    );
  }

  return (
    <Box
      onClick={handleDownload}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        p: 1,
        mb: 0.25,
        borderRadius: 1.5,
        cursor: 'pointer',
        minWidth: { xs: 170, sm: 210 },
        maxWidth: '100%',
        bgcolor: isMine ? 'rgba(255,255,255,0.16)' : 'background.paper',
        border: isMine ? '1px solid rgba(255,255,255,0.28)' : '1px solid',
        borderColor: isMine ? undefined : 'divider',
        '&:hover': {
          bgcolor: isMine ? 'rgba(255,255,255,0.24)' : 'action.selected'
        }
      }}
    >
      <InsertDriveFile fontSize="small" sx={{ flexShrink: 0 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="caption" fontWeight={600} noWrap display="block">
          {attachment.originalName}
        </Typography>
        <Typography variant="caption" sx={{ fontSize: '0.68rem', opacity: 0.8 }}>
          {formatFileSize(attachment.size)}
        </Typography>
      </Box>
      <Stack direction="row" spacing={0.25} alignItems="center" sx={{ flexShrink: 0 }}>
        {downloading ? (
          <CircularProgress size={15} color="inherit" />
        ) : (
          <Download fontSize="small" />
        )}
        {isMine && onDeleteAttachment && (
          <Tooltip title="Delete file">
            <IconButton
              size="small"
              disabled={deleting}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteAttachment(attachment);
              }}
              sx={{ color: 'inherit', p: 0.25 }}
            >
              {deleting ? (
                <CircularProgress size={13} color="inherit" />
              ) : (
                <Delete sx={{ fontSize: 16 }} />
              )}
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      {error && (
        <Typography variant="caption" color="error" sx={{ fontSize: '0.65rem' }}>
          {error}
        </Typography>
      )}
    </Box>
  );
}

export default function Messages() {
  const currentUserId = getCurrentUserId();
  const { activeCall, leaveCall, loading: callLoading, startCall } = useCall();

  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [pageError, setPageError] = useState('');

  // Profile card popup for direct chat header / group members
  const [profileCardUser, setProfileCardUser] = useState(null);

  // Attachments & uploading
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFilePreviewUrl, setSelectedFilePreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  // Voice note recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceDraft, setVoiceDraft] = useState(null);

  // Reply / Edit / Delete / Highlight states
  const [replyingTo, setReplyingTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);

  // Emoji pickers & message action menu
  const [composerEmojiAnchor, setComposerEmojiAnchor] = useState(null);
  const [reactionPicker, setReactionPicker] = useState({ anchorEl: null, messageId: null });
  const [actionMenu, setActionMenu] = useState({ anchorEl: null, message: null });
  const [hoveredMsgId, setHoveredMsgId] = useState(null);

  // Group management dialog
  const [manageDialogOpen, setManageDialogOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberResults, setMemberResults] = useState([]);
  const [memberSearching, setMemberSearching] = useState(false);
  const [groupActionError, setGroupActionError] = useState('');

  const messagesCacheRef = useRef(new Map());
  const messageFetchSeqRef = useRef(0);
  const inFlightMsgFetchRef = useRef(false);
  const inFlightConvFetchRef = useRef(false);
  const messagesEndRef = useRef(null);
  const selectedConvIdRef = useRef(null);
  const replyingToRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const messageNodeRefs = useRef({});
  const highlightTimerRef = useRef(null);
  const shouldScrollBottomRef = useRef(false);
  const prevMessageCountRef = useRef(0);
  const prevLastMsgIdRef = useRef(null);

  // MediaRecorder refs
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const recordingSecondsRef = useRef(0);
  const recordActionRef = useRef('cancel');
  const voiceDraftUrlRef = useRef(null);

  useEffect(() => {
    selectedConvIdRef.current = selectedConversation?._id || null;
  }, [selectedConversation?._id]);

  useEffect(() => {
    replyingToRef.current = replyingTo;
  }, [replyingTo]);

  useEffect(() => {
    voiceDraftUrlRef.current = voiceDraft?.url || null;
  }, [voiceDraft?.url]);

  useEffect(() => {
    return () => {
      if (selectedFilePreviewUrl) URL.revokeObjectURL(selectedFilePreviewUrl);
    };
  }, [selectedFilePreviewUrl]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const stopMediaTracks = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const clearVoiceDraft = useCallback(() => {
    if (voiceDraftUrlRef.current) {
      URL.revokeObjectURL(voiceDraftUrlRef.current);
      voiceDraftUrlRef.current = null;
    }
    setVoiceDraft(null);
  }, []);

  const clearSelectedFile = useCallback(() => {
    setSelectedFile(null);
    setSelectedFilePreviewUrl(null);
  }, []);

  const cancelActiveRecording = useCallback(() => {
    recordActionRef.current = 'cancel';
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopMediaTracks();
      setIsRecording(false);
      setRecordingSeconds(0);
      recordingSecondsRef.current = 0;
    }
    audioChunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      cancelActiveRecording();
      clearVoiceDraft();
    };
  }, [selectedConversation?._id, cancelActiveRecording, clearVoiceDraft]);

  const fetchConversations = useCallback(async () => {
    if (inFlightConvFetchRef.current) return;
    inFlightConvFetchRef.current = true;
    try {
      const res = await axios.get('/messages/conversations');
      const list = Array.isArray(res.data) ? res.data : [];
      setConversations(list);

      setSelectedConversation((prev) => {
        if (!prev) return null;
        const updated = list.find((c) => c._id === prev._id);
        if (!updated) return null;
        const prevUnread = Number(prev.unreadCount || 0);
        const updatedUnread = Number(updated.unreadCount || 0);
        const prevLastId = String(prev.lastMessage?._id || prev.lastMessage || '');
        const nextLastId = String(updated.lastMessage?._id || updated.lastMessage || '');
        if (
          prevUnread === updatedUnread &&
          prevLastId === nextLastId &&
          prev.updatedAt === updated.updatedAt &&
          (prev.participants?.length || 0) === (updated.participants?.length || 0)
        ) {
          return prev;
        }
        return updated;
      });
    } catch (err) {
      console.error('[Messages] Fetch conversations error:', err);
      setPageError(err.message || 'Failed to load conversations');
    } finally {
      inFlightConvFetchRef.current = false;
      setLoadingConversations(false);
    }
  }, []);

  const fetchMessages = useCallback(async (convId, showLoader = false) => {
    if (!convId) return;
    const convKey = String(convId);
    const hasCache = messagesCacheRef.current.has(convKey);

    if (showLoader && !hasCache) {
      setLoadingMessages(true);
    }
    if (!showLoader && inFlightMsgFetchRef.current) return;

    const seq = ++messageFetchSeqRef.current;
    inFlightMsgFetchRef.current = true;

    try {
      const res = await axios.get(`/messages/conversations/${convId}/messages`);
      if (seq !== messageFetchSeqRef.current || selectedConvIdRef.current !== convId) return;

      const serverList = Array.isArray(res.data) ? res.data : [];
      messagesCacheRef.current.set(convKey, serverList);

      setMessages((prev) => {
        const pending = prev.filter((m) => m._optimistic);
        if (!pending.length) return serverList;

        const serverIds = new Set(serverList.map((m) => String(m._id)));
        const serverKeys = new Set(
          serverList.map(
            (m) => `${String(m.sender?._id || m.sender || '')}:${m.text || ''}`
          )
        );
        const stillPending = pending.filter(
          (p) =>
            !p._failed &&
            !serverIds.has(String(p._id)) &&
            !serverKeys.has(
              `${String(p.sender?._id || p.sender || '')}:${p.text || ''}`
            )
        );
        return [...serverList, ...stillPending];
      });
      window.dispatchEvent(new Event('messages:unread-updated'));
    } catch (err) {
      console.error('[Messages] Fetch messages error:', err);
      if (seq === messageFetchSeqRef.current && selectedConvIdRef.current === convId && !hasCache) {
        setPageError(err.message || 'Failed to load messages');
      }
    } finally {
      inFlightMsgFetchRef.current = false;
      if (showLoader && seq === messageFetchSeqRef.current && selectedConvIdRef.current === convId) {
        setLoadingMessages(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 5000);
    const onPresenceUpdated = () => fetchConversations();
    window.addEventListener('presence:updated', onPresenceUpdated);
    return () => {
      clearInterval(interval);
      window.removeEventListener('presence:updated', onPresenceUpdated);
    };
  }, [fetchConversations]);

  useEffect(() => {
    const convId = selectedConversation?._id;
    if (!convId) return;
    fetchMessages(convId, false);
    const interval = setInterval(() => {
      fetchMessages(convId, false);
    }, 2500);
    return () => clearInterval(interval);
  }, [selectedConversation?._id, fetchMessages]);

  useEffect(() => {
    const lastId = messages.length ? messages[messages.length - 1]._id : null;
    const grew = messages.length > prevMessageCountRef.current;

    if (
      shouldScrollBottomRef.current ||
      (grew && lastId && lastId !== prevLastMsgIdRef.current)
    ) {
      messagesEndRef.current?.scrollIntoView({
        behavior: shouldScrollBottomRef.current ? 'auto' : 'smooth'
      });
      if (messages.length > 0) {
        shouldScrollBottomRef.current = false;
      }
    }

    prevMessageCountRef.current = messages.length;
    prevLastMsgIdRef.current = lastId;
  }, [messages]);

  useEffect(() => {
    if (!manageDialogOpen || !selectedConversation?.isGroup) {
      setMemberResults([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setMemberSearching(true);
      try {
        const res = await axios.get('/messages/users/search', {
          params: {
            query: memberSearch.trim(),
            includeSelf: 'false'
          }
        });
        if (!cancelled) {
          setMemberResults(Array.isArray(res.data) ? res.data : []);
        }
      } catch (err) {
        console.error('[Messages] Member search error:', err);
        if (!cancelled) {
          setGroupActionError(err.message || 'Failed to search users');
        }
      } finally {
        if (!cancelled) {
          setMemberSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [memberSearch, manageDialogOpen, selectedConversation?.isGroup]);

  const handleSelectConversation = async (conv) => {
    if (!conv?._id) return;
    const convKey = String(conv._id);
    const isSameConv = String(selectedConversation?._id || '') === convKey;

    setPageError('');
    cancelActiveRecording();
    clearVoiceDraft();
    clearSelectedFile();
    setReplyingTo(null);
    setEditingMessage(null);
    setNewMessage('');
    setReactionPicker({ anchorEl: null, messageId: null });
    setActionMenu({ anchorEl: null, message: null });
    setComposerEmojiAnchor(null);
    shouldScrollBottomRef.current = true;

    const cached = messagesCacheRef.current.get(convKey);
    if (cached) {
      setMessages(cached);
      setLoadingMessages(false);
      prevMessageCountRef.current = cached.length;
      prevLastMsgIdRef.current = cached.length ? cached[cached.length - 1]._id : null;
    } else if (!isSameConv) {
      setMessages([]);
      setLoadingMessages(true);
      prevMessageCountRef.current = 0;
      prevLastMsgIdRef.current = null;
    }

    selectedConvIdRef.current = conv._id;
    setSelectedConversation(conv);

    if (!cached) {
      fetchMessages(conv._id, true);
    }

    if (Number(conv.unreadCount) > 0) {
      setConversations((prev) =>
        prev.map((c) => (c._id === conv._id ? { ...c, unreadCount: 0 } : c))
      );
      try {
        await axios.put(`/messages/${conv._id}/read`);
        window.dispatchEvent(new Event('messages:unread-updated'));
      } catch (err) {
        console.error('[Messages] Mark read error:', err);
      }
    }
  };

  const focusComposer = () => {
    requestAnimationFrame(() => {
      messageInputRef.current?.focus();
    });
  };

  const handleStartReply = (msg) => {
    setEditingMessage(null);
    setReplyingTo(msg);
    focusComposer();
  };

  const handleStartEdit = (msg) => {
    if (!msg || msg.callInfo?.callId || msg._optimistic) return;
    cancelActiveRecording();
    clearVoiceDraft();
    clearSelectedFile();
    setReplyingTo(null);
    setEditingMessage(msg);
    const hasAtt = Array.isArray(msg.attachments) && msg.attachments.length > 0;
    const prefill =
      hasAtt && isDefaultAttachmentText(msg.text, msg.attachments) ? '' : msg.text || '';
    setNewMessage(prefill);
    focusComposer();
  };

  const handleCancelEdit = () => {
    setEditingMessage(null);
    setNewMessage('');
  };

  const handleJumpToMessage = (targetId) => {
    if (!targetId) return;
    const node = messageNodeRefs.current[targetId];
    if (!node) return;
    node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(targetId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedMsgId(null);
    }, 1800);
  };

  const handleInsertEmoji = (emoji) => {
    const input = messageInputRef.current;
    if (!input) {
      setNewMessage((prev) => prev + emoji);
      return;
    }
    const start = input.selectionStart ?? newMessage.length;
    const end = input.selectionEnd ?? newMessage.length;
    const nextValue = newMessage.slice(0, start) + emoji + newMessage.slice(end);
    setNewMessage(nextValue);

    requestAnimationFrame(() => {
      input.focus();
      const cursorPos = start + emoji.length;
      try {
        input.setSelectionRange(cursorPos, cursorPos);
      } catch {
        // Ignore selection errors on unsupported input types
      }
    });
  };

  const handleToggleReaction = async (messageId, emoji) => {
    if (!selectedConversation?._id || !messageId || !emoji) return;
    setPageError('');
    try {
      const res = await axios.post(
        `/messages/conversations/${selectedConversation._id}/messages/${messageId}/reactions`,
        { emoji }
      );
      const updated = res.data;
      if (updated?._id) {
        setMessages((prev) => {
          const next = prev.map((m) => (m._id === updated._id ? updated : m));
          messagesCacheRef.current.set(String(selectedConversation._id), next);
          return next;
        });
      }
    } catch (err) {
      console.error('[Messages] Reaction error:', err);
      setPageError(err.message || 'Failed to update reaction');
    }
  };

  const requestDeleteMessage = (msg) => {
    if (!msg?._id) return;
    if (msg._optimistic) {
      setMessages((prev) => prev.filter((m) => m._id !== msg._id));
      return;
    }
    setDeleteConfirm({
      type: 'message',
      messageId: msg._id,
      label: msg.attachments?.length
        ? 'Delete this message and its attachment?'
        : 'Delete this message?'
    });
  };

  const requestDeleteAttachment = (messageId, attachment) => {
    if (!messageId || !attachment?._id) return;
    const kind =
      attachment.category === 'image'
        ? 'image'
        : attachment.category === 'audio'
          ? 'voice note'
          : 'file';
    setDeleteConfirm({
      type: 'attachment',
      messageId,
      attachmentId: attachment._id,
      label: `Delete this ${kind} (${attachment.originalName})?`
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm || !selectedConversation?._id) return;
    setDeletingBusy(true);
    setPageError('');
    try {
      if (deleteConfirm.type === 'message') {
        const res = await axios.delete(
          `/messages/conversations/${selectedConversation._id}/messages/${deleteConfirm.messageId}`
        );
        const deletedId = res.data?.deletedMessageId || deleteConfirm.messageId;
        setMessages((prev) => {
          const next = prev.filter((m) => m._id !== deletedId);
          messagesCacheRef.current.set(String(selectedConversation._id), next);
          return next;
        });
        if (editingMessage?._id === deletedId) handleCancelEdit();
        if (replyingTo?._id === deletedId) setReplyingTo(null);
      } else {
        setDeletingAttachmentId(deleteConfirm.attachmentId);
        const res = await axios.delete(
          `/messages/conversations/${selectedConversation._id}/messages/${deleteConfirm.messageId}/attachments/${deleteConfirm.attachmentId}`
        );
        if (res.data?.deletedMessage) {
          const deletedId = res.data?.deletedMessageId || deleteConfirm.messageId;
          setMessages((prev) => {
            const next = prev.filter((m) => m._id !== deletedId);
            messagesCacheRef.current.set(String(selectedConversation._id), next);
            return next;
          });
          if (editingMessage?._id === deletedId) handleCancelEdit();
          if (replyingTo?._id === deletedId) setReplyingTo(null);
        } else if (res.data?.message?._id) {
          const updated = res.data.message;
          setMessages((prev) => {
            const next = prev.map((m) => (m._id === updated._id ? updated : m));
            messagesCacheRef.current.set(String(selectedConversation._id), next);
            return next;
          });
        }
      }
      setDeleteConfirm(null);
      fetchConversations();
    } catch (err) {
      console.error('[Messages] Delete error:', err);
      setPageError(err.message || 'Failed to delete');
      setDeleteConfirm(null);
    } finally {
      setDeletingBusy(false);
      setDeletingAttachmentId(null);
    }
  };

  const handleFilePicked = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setPageError('File is larger than 10 MB. Please choose a smaller file.');
      return;
    }

    setPageError('');
    setEditingMessage(null);
    clearVoiceDraft();
    setSelectedFile(file);

    const safeImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (safeImageTypes.includes(file.type.toLowerCase())) {
      setSelectedFilePreviewUrl(URL.createObjectURL(file));
    } else {
      setSelectedFilePreviewUrl(null);
    }
    focusComposer();
  };

  const uploadAttachment = async (
    file,
    {
      caption = '',
      isVoiceNote = false,
      duration = 0,
      replyToId = '',
      convId = selectedConvIdRef.current
    } = {}
  ) => {
    if (!convId || !file) return false;

    const token = localStorage.getItem('token');
    if (!token) {
      localStorage.clear();
      window.location.href = '/login';
      return false;
    }

    const formData = new FormData();
    formData.append('file', file);
    if (caption.trim()) formData.append('caption', caption.trim());
    if (isVoiceNote) formData.append('isVoiceNote', 'true');
    if (duration > 0) formData.append('duration', String(duration));
    if (replyToId) formData.append('replyTo', replyToId);

    const baseUrl = API_CONFIG.baseURL.replace(/\/+$/, '');
    const uploadUrl = `${baseUrl}/messages/conversations/${convId}/messages/attachment`;

    setUploading(true);
    setPageError('');
    try {
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return false;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || `Failed to upload file (${res.status})`);
      }

      if (selectedConvIdRef.current === convId) {
        shouldScrollBottomRef.current = true;
        setMessages((prev) => {
          const next = prev.some((m) => m._id === data._id) ? prev : [...prev, data];
          messagesCacheRef.current.set(String(convId), next);
          return next;
        });
      }
      fetchConversations();
      return true;
    } catch (err) {
      console.error('[Messages] Upload error:', err, 'URL:', uploadUrl);
      setPageError(err.message || 'Failed to send attachment');
      return false;
    } finally {
      setUploading(false);
    }
  };

  const handleStartRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setPageError('Voice recording is not supported in this browser (or requires HTTPS).');
      return;
    }

    setPageError('');
    setEditingMessage(null);
    clearSelectedFile();
    clearVoiceDraft();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      recordingSecondsRef.current = 0;
      setRecordingSeconds(0);
      recordActionRef.current = 'preview';

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const action = recordActionRef.current;
        const duration = recordingSecondsRef.current;
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const chunks = audioChunksRef.current;

        stopMediaTracks();
        setIsRecording(false);
        setRecordingSeconds(0);
        recordingSecondsRef.current = 0;
        audioChunksRef.current = [];

        if (action === 'cancel' || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: finalMime });
        if (blob.size > MAX_FILE_SIZE_BYTES) {
          setPageError('Voice note exceeds the 10 MB limit.');
          return;
        }

        const ext = getAudioExtension(finalMime);
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: finalMime });

        if (action === 'send') {
          const replyId = replyingToRef.current?._id || '';
          uploadAttachment(file, { isVoiceNote: true, duration, replyToId: replyId }).then((ok) => {
            if (ok) setReplyingTo(null);
          });
        } else {
          const url = URL.createObjectURL(blob);
          setVoiceDraft({ file, url, duration });
        }
      };

      recorder.start();
      setIsRecording(true);
      recordingTimerRef.current = setInterval(() => {
        recordingSecondsRef.current += 1;
        setRecordingSeconds(recordingSecondsRef.current);
      }, 1000);
    } catch (err) {
      console.error('[Messages] Microphone error:', err);
      stopMediaTracks();
      setIsRecording(false);
      setPageError('Microphone access was denied or no microphone was found.');
    }
  };

  const stopRecordingWithAction = (action) => {
    recordActionRef.current = action;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSendVoiceDraft = async () => {
    if (!voiceDraft) return;
    const replyId = replyingTo?._id || '';
    const ok = await uploadAttachment(voiceDraft.file, {
      isVoiceNote: true,
      duration: voiceDraft.duration,
      replyToId: replyId
    });
    if (ok) {
      clearVoiceDraft();
      setReplyingTo(null);
    }
  };

  const handleSendMessage = async () => {
    if (!selectedConversation || uploading || savingEdit) return;

    if (editingMessage) {
      const hasAtt = Array.isArray(editingMessage.attachments) && editingMessage.attachments.length > 0;
      if (!newMessage.trim() && !hasAtt) {
        setPageError('Message text cannot be empty');
        return;
      }
      setSavingEdit(true);
      setPageError('');
      try {
        const res = await axios.put(
          `/messages/conversations/${selectedConversation._id}/messages/${editingMessage._id}`,
          { text: newMessage }
        );
        const updated = res.data;
        if (updated?._id) {
          setMessages((prev) => {
            const next = prev.map((m) => (m._id === updated._id ? updated : m));
            messagesCacheRef.current.set(String(selectedConversation._id), next);
            return next;
          });
        }
        setEditingMessage(null);
        setNewMessage('');
        fetchConversations();
      } catch (err) {
        console.error('[Messages] Edit error:', err);
        setPageError(err.message || 'Failed to edit message');
      } finally {
        setSavingEdit(false);
      }
      return;
    }

    if (selectedFile) {
      const ok = await uploadAttachment(selectedFile, {
        caption: newMessage,
        replyToId: replyingTo?._id || ''
      });
      if (ok) {
        clearSelectedFile();
        setNewMessage('');
        setReplyingTo(null);
      }
      return;
    }

    const trimmed = newMessage.trim();
    if (!trimmed) return;

    const convId = selectedConversation._id;
    const replySnapshot = replyingTo;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimisticMsg = {
      _id: tempId,
      _optimistic: true,
      conversation: convId,
      sender: { _id: currentUserId },
      text: trimmed,
      attachments: [],
      replyTo: replySnapshot
        ? {
            _id: replySnapshot._id,
            text: replySnapshot.text,
            sender: replySnapshot.sender,
            attachments: replySnapshot.attachments || [],
            isDeleted: false
          }
        : null,
      reactions: [],
      createdAt: new Date().toISOString()
    };

    messageFetchSeqRef.current += 1;

    setPageError('');
    setNewMessage('');
    setReplyingTo(null);
    shouldScrollBottomRef.current = true;
    setMessages((prev) => [...prev, optimisticMsg]);

    setConversations((prev) =>
      prev.map((c) =>
        c._id === convId
          ? {
              ...c,
              updatedAt: optimisticMsg.createdAt,
              lastMessage: {
                _id: tempId,
                text: trimmed,
                sender: { _id: currentUserId }
              }
            }
          : c
      )
    );

    try {
      const payload = { text: trimmed };
      if (replySnapshot?._id) payload.replyTo = replySnapshot._id;

      const res = await axios.post(
        `/messages/conversations/${convId}/messages`,
        payload
      );
      const saved = res.data;

      setMessages((prev) => {
        const idx = prev.findIndex((m) => m._id === tempId);
        let next;
        if (idx >= 0) {
          next = [...prev];
          next[idx] = saved;
        } else if (prev.some((m) => m._id === saved._id)) {
          next = prev;
        } else {
          next = [...prev, saved];
        }
        messagesCacheRef.current.set(
          String(convId),
          next.filter((m) => !m._optimistic)
        );
        return next;
      });
      fetchConversations();
    } catch (err) {
      console.error('[Messages] Send message error:', err);
      setMessages((prev) => prev.map((m) => (m._id === tempId ? { ...m, _failed: true } : m)));
      setPageError(err.message || 'Failed to send message');
    }
  };

  // LiveKit call handlers
  const handleStartConversationCall = async (callType) => {
    if (!selectedConversation || callLoading) return;
    const title = selectedConversation.isGroup
      ? selectedConversation.name
      : isSelfConversation
        ? 'Personal Meeting Room'
        : `${otherUser?.firstName || ''} ${otherUser?.lastName || ''}`.trim() || 'Call';
    try {
      await startCall({
        roomId: selectedConversation._id,
        roomType: 'chat',
        title,
        audioOnly: callType === 'audio',
        joiningOnly: false
      });
      fetchMessages(selectedConversation._id, false);
      fetchConversations();
    } catch (err) {
      setPageError(err?.message || 'Failed to start call');
    }
  };

  const handleJoinExistingCall = async (callId, callType = 'video', targetConv = selectedConversation) => {
    if (activeCall?.url && activeCall?.token) {
      return;
    }
    if (!targetConv) return;
    try {
      await startCall({
        roomId: targetConv._id,
        roomType: 'chat',
        title: targetConv.name || 'Call Room',
        audioOnly: callType === 'audio',
        joiningOnly: true
      });
      fetchMessages(targetConv._id, false);
      fetchConversations();
    } catch (err) {
      setPageError(err?.message || 'Failed to join call');
    }
  };

  const handleSidebarJoinCall = (liveCall) => {
    if (!liveCall) return;
    const convId = liveCall.conversation || liveCall.roomId;
    const conv = conversations.find((c) => String(c._id) === String(convId));
    if (conv) {
      handleSelectConversation(conv);
      handleJoinExistingCall(liveCall._id || liveCall.callId, liveCall.callType, conv);
    }
  };

  const handleCallUserFromSidebar = async (user, callType) => {
    try {
      const res = await axios.post('/messages/conversations/direct', {
        userId: user._id,
        email: user.email
      });
      const conv = res.data;
      handleSelectConversation(conv);
      await startCall({
        roomId: conv._id,
        roomType: 'chat',
        title: `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Call',
        audioOnly: callType === 'audio',
        joiningOnly: false
      });
      fetchConversations();
      fetchMessages(conv._id, false);
    } catch (err) {
      console.error('[Messages] Direct call from sidebar error:', err);
      setPageError(err.message || 'Failed to start call');
    }
  };

  const handleStartInstantMeet = async () => {
    try {
      await startCall({
        roomId: `instant-${currentUserId || 'room'}-${Date.now()}`,
        roomType: 'meeting',
        title: 'Instant Meeting',
        audioOnly: false,
        joiningOnly: false
      });
    } catch (err) {
      setPageError(err?.message || 'Failed to start instant meeting');
    }
  };

  // Group management handlers
  const handleAddMember = async (user) => {
    setGroupActionError('');
    try {
      const res = await axios.put(
        `/messages/conversations/${selectedConversation._id}/add-member`,
        { userId: user._id }
      );
      setSelectedConversation(res.data);
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to add member');
    }
  };

  const handleRemoveMember = async (userId) => {
    setGroupActionError('');
    try {
      const res = await axios.put(
        `/messages/conversations/${selectedConversation._id}/remove-member`,
        { userId }
      );

      if (String(userId) === currentUserId) {
        setManageDialogOpen(false);
        setSelectedConversation(null);
        setMessages([]);
      } else {
        setSelectedConversation(res.data);
      }
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to remove member');
    }
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm('Delete this group and all its messages?')) return;
    setGroupActionError('');
    try {
      await axios.delete(`/messages/conversations/${selectedConversation._id}`);
      setManageDialogOpen(false);
      setSelectedConversation(null);
      setMessages([]);
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to delete group');
    }
  };

  const isSelfConversation =
    selectedConversation?.isSelf ||
    (selectedConversation &&
      !selectedConversation.isGroup &&
      selectedConversation.participants?.length === 1);

  const otherUser =
    selectedConversation && !selectedConversation.isGroup
      ? isSelfConversation
        ? selectedConversation.participants?.[0]
        : selectedConversation.participants?.find((p) => String(p._id) !== currentUserId)
      : null;

  const otherPresence = otherUser ? getPresenceMeta(otherUser) : null;

  const isGroupAdmin =
    selectedConversation?.isGroup &&
    String(selectedConversation.admin?._id || selectedConversation.admin || '') === currentUserId;

  const lastSeenMyMsgId = useMemo(() => {
    if (isSelfConversation) return null;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      const isMineMsg = String(m.sender?._id || m.sender) === currentUserId;
      if (!isMineMsg || m._optimistic || m.isDeleted) continue;
      const seenLabel = getSeenInfo(
        m,
        currentUserId,
        selectedConversation?.isGroup,
        isSelfConversation
      );
      if (seenLabel) return m._id;
    }
    return null;
  }, [messages, currentUserId, isSelfConversation, selectedConversation?.isGroup]);

  const latestActiveCallMsg = [...messages]
    .reverse()
    .find(
      (m) =>
        m?.callInfo?.callId &&
        (m.callInfo.status === 'ringing' || m.callInfo.status === 'active')
    );

  const conversationLiveCall =
    selectedConversation && latestActiveCallMsg
      ? {
          _id: latestActiveCallMsg.callInfo.callId,
          conversation: selectedConversation._id,
          callType: latestActiveCallMsg.callInfo.callType || 'video',
          joinedCount: latestActiveCallMsg.callInfo.joinedCount || 1
        }
      : null;

  const isInConversationLiveCall = Boolean(
    conversationLiveCall &&
      activeCall?.roomType === 'chat' &&
      String(activeCall.roomId) === String(selectedConversation?._id)
  );

  const reactionTargetMsg = reactionPicker.messageId
    ? messages.find((m) => m._id === reactionPicker.messageId)
    : null;
  const activeReactionEmojis = reactionTargetMsg
    ? (reactionTargetMsg.reactions || [])
        .filter((r) => String(r.user?._id || r.user || '') === currentUserId)
        .map((r) => r.emoji)
    : [];

  return (
    <Paper
      variant="outlined"
      sx={{
        display: 'flex',
        height: 'calc(100vh - 135px)',
        overflow: 'hidden',
        borderRadius: 2
      }}
    >
      <input ref={fileInputRef} type="file" hidden onChange={handleFilePicked} />
      <input ref={imageInputRef} type="file" accept="image/*" hidden onChange={handleFilePicked} />

      <MessageSidebar
        conversations={conversations}
        selectedConversation={selectedConversation}
        onSelectConversation={handleSelectConversation}
        onConversationCreated={(conv) => {
          handleSelectConversation(conv);
          fetchConversations();
        }}
        loadingConversations={loadingConversations}
        onRefreshConversations={fetchConversations}
        activeConversationCalls={conversationLiveCall ? [conversationLiveCall] : []}
        activeCallId={conversationLiveCall?._id || null}
        onJoinCall={handleSidebarJoinCall}
        onCallUser={handleCallUserFromSidebar}
        onStartInstantMeet={handleStartInstantMeet}
        sx={{
          display: {
            xs: selectedConversation ? 'none' : 'flex',
            md: 'flex'
          }
        }}
      />

      <Box
        sx={{
          flex: 1,
          display: {
            xs: selectedConversation ? 'flex' : 'none',
            md: 'flex'
          },
          flexDirection: 'column',
          minWidth: 0
        }}
      >
        {!selectedConversation ? (
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
            <Typography color="text.secondary" textAlign="center">
              Select a chat, message yourself (You), or open the People tab to start a conversation or call.
            </Typography>
          </Box>
        ) : (
          <>
            <Box
              sx={{
                px: { xs: 1.5, sm: 2.5 },
                py: 1.5,
                borderBottom: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 1
              }}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                <IconButton
                  onClick={() => setSelectedConversation(null)}
                  sx={{ display: { xs: 'inline-flex', md: 'none' } }}
                  size="small"
                >
                  <ArrowBack fontSize="small" />
                </IconButton>

                {!selectedConversation.isGroup && otherUser ? (
                  <Tooltip title={otherPresence?.label || 'Available'}>
                    <Badge
                      overlap="circular"
                      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                      onClick={() => setProfileCardUser(otherUser)}
                      sx={{ cursor: 'pointer' }}
                      badgeContent={
                        <Box
                          sx={{
                            width: 11,
                            height: 11,
                            borderRadius: '50%',
                            bgcolor: otherPresence?.color || '#4caf50',
                            border: '2px solid',
                            borderColor: 'background.paper'
                          }}
                        />
                      }
                    >
                      <Avatar
                        sx={{
                          bgcolor: isSelfConversation ? 'info.main' : 'primary.main'
                        }}
                      >
                        {otherUser?.firstName?.[0]?.toUpperCase() || 'U'}
                      </Avatar>
                    </Badge>
                  </Tooltip>
                ) : (
                  <Avatar sx={{ bgcolor: 'secondary.main' }}>
                    <Group />
                  </Avatar>
                )}

                <Box
                  onClick={() => otherUser && setProfileCardUser(otherUser)}
                  sx={{ minWidth: 0, cursor: otherUser ? 'pointer' : 'default' }}
                >
                  <Typography variant="subtitle1" fontWeight={700} noWrap>
                    {selectedConversation.isGroup
                      ? selectedConversation.name
                      : isSelfConversation
                        ? `${otherUser?.firstName || ''} ${otherUser?.lastName || ''} (You)`
                        : `${otherUser?.firstName || ''} ${otherUser?.lastName || ''}`}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap display="block">
                    {selectedConversation.isGroup
                      ? `${selectedConversation.participants?.length || 0} members`
                      : `${otherPresence?.label || 'Available'}${
                          otherUser?.statusMessage ? ` • ${otherUser.statusMessage}` : ''
                        } • ${otherUser?.email || ''}${
                          otherUser?.role ? ` • ${otherUser.role}` : ''
                        }${otherUser?.department?.code ? ` (${otherUser.department.code})` : ''}`}
                  </Typography>
                </Box>
              </Stack>

              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                {!isSelfConversation && (
                  <Tooltip title="Start audio call">
                    <span>
                      <IconButton
                        size="small"
                        color="success"
                        disabled={callLoading}
                        onClick={() => handleStartConversationCall('audio')}
                        sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}
                      >
                        <Call fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                )}

                <Tooltip title={isSelfConversation ? 'Start personal meeting room' : 'Start video call'}>
                  <span>
                    <IconButton
                      size="small"
                      color="primary"
                      disabled={callLoading}
                      onClick={() => handleStartConversationCall('video')}
                      sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}
                    >
                      <Videocam fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>

                {selectedConversation.isGroup && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Settings sx={{ fontSize: '15px !important' }} />}
                    onClick={() => {
                      setGroupActionError('');
                      setMemberSearch('');
                      setManageDialogOpen(true);
                    }}
                    sx={{
                      flexShrink: 0,
                      ml: 0.25,
                      px: 1.25,
                      py: 0.4,
                      minWidth: 'auto',
                      fontSize: '0.75rem',
                      lineHeight: 1.3,
                      borderRadius: 1.5,
                      '& .MuiButton-startIcon': {
                        mr: 0.5,
                        ml: -0.25
                      }
                    }}
                  >
                    Settings
                  </Button>
                )}
              </Stack>
            </Box>

            {conversationLiveCall && (
              <Box
                sx={{
                  px: 2,
                  py: 0.9,
                  bgcolor: 'rgba(76, 175, 80, 0.12)',
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                  <FiberManualRecord
                    sx={{
                      fontSize: 10,
                      color: 'success.main',
                      animation: 'voicePulse 1.3s infinite',
                      flexShrink: 0
                    }}
                  />
                  <Typography variant="caption" fontWeight={600} noWrap>
                    Ongoing {conversationLiveCall.callType === 'audio' ? 'audio' : 'video'} call
                    {conversationLiveCall.joinedCount > 0
                      ? ` • ${conversationLiveCall.joinedCount} joined`
                      : ''}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.75}>
                  <Button
                    size="small"
                    variant="contained"
                    color="info"
                    onClick={() =>
                      handleJoinExistingCall(conversationLiveCall._id, conversationLiveCall.callType)
                    }
                    sx={{
                      px: 1.5,
                      py: 0.35,
                      minWidth: 'auto',
                      fontSize: '0.72rem',
                      lineHeight: 1.2,
                      borderRadius: 4,
                      flexShrink: 0
                    }}
                  >
                    {isInConversationLiveCall ? 'In Call' : 'Join'}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={async () => {
                      await leaveCall();
                      fetchMessages(selectedConversation._id, false);
                      fetchConversations();
                    }}
                    sx={{
                      px: 1.25,
                      py: 0.35,
                      minWidth: 'auto',
                      fontSize: '0.72rem',
                      lineHeight: 1.2,
                      borderRadius: 4,
                      flexShrink: 0
                    }}
                  >
                    Leave
                  </Button>
                </Stack>
              </Box>
            )}

            {pageError && (
              <Alert severity="error" sx={{ m: 1.5 }} onClose={() => setPageError('')}>
                {pageError}
              </Alert>
            )}

            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                overflowY: 'auto',
                overflowX: 'hidden',
                px: { xs: 1.5, sm: 2.5 },
                py: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25
              }}
            >
              {loadingMessages && messages.length === 0 ? (
                <Box sx={{ m: 'auto' }}>
                  <CircularProgress size={24} />
                </Box>
              ) : messages.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ m: 'auto', textAlign: 'center' }}>
                  {isSelfConversation
                    ? 'Send notes, files, images, emojis, or voice memos to yourself.'
                    : 'No messages yet. Say hello or start a call!'}
                </Typography>
              ) : (
                messages.map((msg) => {
                  const isMine = String(msg.sender?._id || msg.sender) === currentUserId;
                  const attachments = msg.attachments || [];
                  const isCallMessage = Boolean(msg.callInfo?.callId);
                  const isCallLive =
                    isCallMessage &&
                    (msg.callInfo.status === 'ringing' || msg.callInfo.status === 'active');
                  const isUserInThisCall = Boolean(
                    isCallMessage &&
                      activeCall?.roomType === 'chat' &&
                      String(activeCall.roomId) === String(selectedConversation._id)
                  );
                  const showText =
                    !isCallMessage &&
                    msg.text &&
                    !isDefaultAttachmentText(msg.text, attachments);
                  const groupedReactions = groupReactions(msg.reactions, currentUserId);
                  const isHighlighted = highlightedMsgId === msg._id;
                  const isHovered = hoveredMsgId === msg._id;
                  const isActionOpen = actionMenu.message?._id === msg._id;
                  const isReactOpen = reactionPicker.messageId === msg._id;
                  const showQuickActions = isHovered || isActionOpen || isReactOpen;
                  const isLastSeenMyMsg = isMine && msg._id === lastSeenMyMsgId;
                  const seenLabel = isLastSeenMyMsg
                    ? getSeenInfo(msg, currentUserId, selectedConversation?.isGroup, isSelfConversation)
                    : null;

                  return (
                    <Box
                      key={msg._id}
                      ref={(el) => {
                        if (el) messageNodeRefs.current[msg._id] = el;
                        else delete messageNodeRefs.current[msg._id];
                      }}
                      onMouseEnter={() => setHoveredMsgId(msg._id)}
                      onMouseLeave={() => setHoveredMsgId(null)}
                      sx={{
                        width: '100%',
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isMine ? 'flex-end' : 'flex-start',
                        borderRadius: 2,
                        px: 0.5,
                        py: 0.25,
                        bgcolor: isHighlighted ? 'rgba(102, 126, 234, 0.16)' : 'transparent',
                        transition: 'background-color 0.45s ease'
                      }}
                    >
                      {!isMine && selectedConversation.isGroup && (
                        <Typography variant="caption" color="text.secondary" sx={{ ml: 1, mb: 0.25 }}>
                          {msg.sender?.firstName} {msg.sender?.lastName}
                        </Typography>
                      )}

                      <Box
                        sx={{
                          width: '100%',
                          minWidth: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'flex-start',
                          flexDirection: isMine ? 'row-reverse' : 'row',
                          gap: 0.5
                        }}
                      >
                        <Paper
                          elevation={0}
                          sx={{
                            px: 1.5,
                            py: 0.9,
                            borderRadius: 2,
                            minWidth: isCallMessage ? { xs: 200, sm: 230 } : 0,
                            maxWidth: {
                              xs: 'calc(100% - 36px)',
                              sm: 'min(68%, calc(100% - 140px))'
                            },
                            bgcolor: msg._failed
                              ? 'error.main'
                              : isMine
                                ? 'primary.main'
                                : 'action.hover',
                            color: isMine || msg._failed ? 'white' : 'text.primary'
                          }}
                        >
                          {msg.replyTo && (
                            <Box
                              onClick={() =>
                                !msg.replyTo.isDeleted &&
                                msg.replyTo._id &&
                                handleJumpToMessage(msg.replyTo._id)
                              }
                              sx={{
                                mb: 0.75,
                                px: 1,
                                py: 0.5,
                                minWidth: 0,
                                maxWidth: '100%',
                                borderRadius: 1,
                                borderLeft: '3px solid',
                                borderColor: isMine ? 'rgba(255,255,255,0.75)' : 'primary.main',
                                bgcolor: isMine ? 'rgba(0,0,0,0.16)' : 'background.paper',
                                cursor: !msg.replyTo.isDeleted && msg.replyTo._id ? 'pointer' : 'default'
                              }}
                            >
                              {!msg.replyTo.isDeleted && (
                                <Typography
                                  variant="caption"
                                  fontWeight={700}
                                  display="block"
                                  noWrap
                                  sx={{
                                    fontSize: '0.68rem',
                                    color: isMine ? 'rgba(255,255,255,0.92)' : 'primary.main'
                                  }}
                                >
                                  {String(msg.replyTo.sender?._id || msg.replyTo.sender || '') ===
                                  currentUserId
                                    ? 'You'
                                    : `${msg.replyTo.sender?.firstName || ''} ${msg.replyTo.sender?.lastName || ''}`.trim() ||
                                      'User'}
                                </Typography>
                              )}
                              <Typography
                                variant="caption"
                                noWrap
                                display="block"
                                sx={{
                                  fontSize: '0.72rem',
                                  opacity: 0.85,
                                  fontStyle: msg.replyTo.isDeleted ? 'italic' : 'normal',
                                  maxWidth: '100%'
                                }}
                              >
                                {getMessagePreviewText(msg.replyTo)}
                              </Typography>
                            </Box>
                          )}

                          {isCallMessage ? (
                            <Stack spacing={1}>
                              <Stack direction="row" spacing={1.25} alignItems="center">
                                <Avatar
                                  sx={{
                                    width: 36,
                                    height: 36,
                                    bgcolor: isMine
                                      ? 'rgba(255,255,255,0.2)'
                                      : isCallLive
                                        ? 'success.main'
                                        : 'action.selected',
                                    color: isMine ? 'white' : isCallLive ? 'white' : 'text.primary'
                                  }}
                                >
                                  {msg.callInfo.callType === 'audio' ? (
                                    <Call fontSize="small" />
                                  ) : (
                                    <Videocam fontSize="small" />
                                  )}
                                </Avatar>
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                  <Typography variant="body2" fontWeight={700} noWrap>
                                    {msg.callInfo.title ||
                                      (msg.callInfo.callType === 'audio'
                                        ? 'Audio call'
                                        : 'Video call')}
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    sx={{ opacity: 0.85, display: 'block', fontSize: '0.7rem' }}
                                  >
                                    {isCallLive
                                      ? msg.callInfo.joinedCount > 0
                                        ? `Live • ${msg.callInfo.joinedCount} in call`
                                        : 'Ringing...'
                                      : 'Call ended'}
                                  </Typography>
                                </Box>
                              </Stack>

                              {isCallLive ? (
                                <Button
                                  size="small"
                                  variant="contained"
                                  color={isUserInThisCall ? 'info' : 'success'}
                                  onClick={() =>
                                    handleJoinExistingCall(
                                      msg.callInfo.callId,
                                      msg.callInfo.callType
                                    )
                                  }
                                  sx={{
                                    py: 0.45,
                                    px: 1.5,
                                    fontSize: '0.75rem',
                                    borderRadius: 2
                                  }}
                                >
                                  {isUserInThisCall ? 'Return to call' : 'Join call'}
                                </Button>
                              ) : (
                                <Chip
                                  label="Ended"
                                  size="small"
                                  sx={{
                                    alignSelf: 'flex-start',
                                    height: 20,
                                    fontSize: '0.68rem',
                                    bgcolor: isMine ? 'rgba(255,255,255,0.2)' : 'action.selected',
                                    color: 'inherit'
                                  }}
                                />
                              )}
                            </Stack>
                          ) : (
                            <>
                              {attachments.length > 0 && (
                                <Stack spacing={0.75} sx={{ mb: showText ? 0.75 : 0, maxWidth: '100%' }}>
                                  {attachments.map((att) => (
                                    <MessageAttachmentView
                                      key={att._id}
                                      attachment={att}
                                      isMine={isMine}
                                      deleting={deletingAttachmentId === att._id}
                                      onPreviewImage={setPreviewImage}
                                      onDeleteAttachment={(targetAtt) =>
                                        requestDeleteAttachment(msg._id, targetAtt)
                                      }
                                    />
                                  ))}
                                </Stack>
                              )}

                              {showText && (
                                <Typography
                                  variant="body2"
                                  sx={{
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-word',
                                    overflowWrap: 'anywhere'
                                  }}
                                >
                                  {msg.text}
                                </Typography>
                              )}
                            </>
                          )}

                          <Stack
                            direction="row"
                            spacing={0.4}
                            justifyContent="flex-end"
                            alignItems="center"
                            sx={{
                              opacity: 0.75,
                              fontSize: '0.66rem',
                              lineHeight: 1.2,
                              whiteSpace: 'nowrap',
                              mt: 0.35
                            }}
                          >
                            {msg._failed ? (
                              <Typography variant="caption" sx={{ fontSize: '0.66rem' }}>
                                Failed to send
                              </Typography>
                            ) : msg._optimistic ? (
                              <Schedule sx={{ fontSize: 11 }} />
                            ) : null}
                            <Typography variant="caption" sx={{ fontSize: '0.66rem' }}>
                              {msg.editedAt ? '(edited) ' : ''}
                              {formatMessageTime(msg.createdAt)}
                            </Typography>
                          </Stack>
                        </Paper>

                        <Stack
                          direction={isMine ? 'row-reverse' : 'row'}
                          spacing={0.15}
                          alignItems="center"
                          sx={{
                            flexShrink: 0,
                            opacity: showQuickActions ? 1 : 0.45,
                            transition: 'opacity 0.15s ease'
                          }}
                        >
                          <Tooltip title="More">
                            <IconButton
                              size="small"
                              sx={{ p: 0.35 }}
                              onClick={(e) =>
                                setActionMenu({ anchorEl: e.currentTarget, message: msg })
                              }
                            >
                              <MoreVert sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>

                          <Box
                            sx={{
                              display: { xs: 'none', sm: 'flex' },
                              flexDirection: isMine ? 'row-reverse' : 'row',
                              alignItems: 'center',
                              visibility: showQuickActions ? 'visible' : 'hidden',
                              pointerEvents: showQuickActions ? 'auto' : 'none'
                            }}
                          >
                            <Tooltip title="React">
                              <IconButton
                                size="small"
                                sx={{ p: 0.4 }}
                                onClick={(e) =>
                                  setReactionPicker({
                                    anchorEl: e.currentTarget,
                                    messageId: msg._id
                                  })
                                }
                              >
                                <AddReaction sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Reply">
                              <IconButton
                                size="small"
                                sx={{ p: 0.4 }}
                                onClick={() => handleStartReply(msg)}
                              >
                                <Reply sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                            {isMine && !isCallMessage && !msg._optimistic && (
                              <Tooltip title="Edit">
                                <IconButton
                                  size="small"
                                  sx={{ p: 0.4 }}
                                  onClick={() => handleStartEdit(msg)}
                                >
                                  <Edit sx={{ fontSize: 15 }} />
                                </IconButton>
                              </Tooltip>
                            )}
                            {isMine && (
                              <Tooltip title="Delete">
                                <IconButton
                                  size="small"
                                  color="error"
                                  sx={{ p: 0.4 }}
                                  onClick={() => requestDeleteMessage(msg)}
                                >
                                  <Delete sx={{ fontSize: 15 }} />
                                </IconButton>
                              </Tooltip>
                            )}
                          </Box>
                        </Stack>
                      </Box>

                      {groupedReactions.length > 0 && (
                        <Stack
                          direction="row"
                          spacing={0.5}
                          flexWrap="wrap"
                          useFlexGap
                          sx={{
                            mt: 0.4,
                            mx: 0.5,
                            justifyContent: isMine ? 'flex-end' : 'flex-start'
                          }}
                        >
                          {groupedReactions.map((entry) => (
                            <Tooltip key={entry.emoji} title={entry.names.join(', ')}>
                              <Chip
                                size="small"
                                clickable
                                onClick={() => handleToggleReaction(msg._id, entry.emoji)}
                                label={`${entry.emoji} ${entry.count}`}
                                variant={entry.reactedByMe ? 'filled' : 'outlined'}
                                color={entry.reactedByMe ? 'primary' : 'default'}
                                sx={{
                                  height: 22,
                                  fontSize: '0.72rem',
                                  borderRadius: 3,
                                  '& .MuiChip-label': { px: 0.9 }
                                }}
                              />
                            </Tooltip>
                          ))}
                        </Stack>
                      )}

                      {seenLabel && (
                        <Typography
                          variant="caption"
                          sx={{
                            mt: 0.25,
                            mr: 0.75,
                            fontSize: '0.68rem',
                            fontWeight: 500,
                            color: 'text.secondary',
                            alignSelf: 'flex-end',
                            lineHeight: 1.2
                          }}
                        >
                          {seenLabel}
                        </Typography>
                      )}
                    </Box>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </Box>

            {editingMessage && (
              <Box
                sx={{
                  px: 2,
                  py: 0.9,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'action.hover',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25
                }}
              >
                <Edit fontSize="small" color="primary" />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="caption" fontWeight={700} color="primary" display="block">
                    Editing message
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap display="block">
                    {getMessagePreviewText(editingMessage)}
                  </Typography>
                </Box>
                <IconButton size="small" onClick={handleCancelEdit}>
                  <Close fontSize="small" />
                </IconButton>
              </Box>
            )}

            {replyingTo && !editingMessage && (
              <Box
                sx={{
                  px: 2,
                  py: 0.9,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'action.hover',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25,
                  borderLeft: '3px solid',
                  borderLeftColor: 'primary.main'
                }}
              >
                <Reply fontSize="small" color="primary" />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="caption" fontWeight={700} color="primary" display="block">
                    Replying to{' '}
                    {String(replyingTo.sender?._id || replyingTo.sender || '') === currentUserId
                      ? 'yourself'
                      : `${replyingTo.sender?.firstName || ''} ${replyingTo.sender?.lastName || ''}`.trim() ||
                        'User'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap display="block">
                    {getMessagePreviewText(replyingTo)}
                  </Typography>
                </Box>
                <IconButton size="small" onClick={() => setReplyingTo(null)}>
                  <Close fontSize="small" />
                </IconButton>
              </Box>
            )}

            {selectedFile && !isRecording && !voiceDraft && !editingMessage && (
              <Box
                sx={{
                  px: 2,
                  py: 1,
                  borderTop: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'action.hover',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.25
                }}
              >
                {selectedFilePreviewUrl ? (
                  <Box
                    component="img"
                    src={selectedFilePreviewUrl}
                    alt={selectedFile.name}
                    sx={{ width: 42, height: 42, borderRadius: 1, objectFit: 'cover', flexShrink: 0 }}
                  />
                ) : (
                  <InsertDriveFile color="primary" fontSize="small" />
                )}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="caption" fontWeight={600} noWrap display="block">
                    {selectedFile.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                    {formatFileSize(selectedFile.size)}
                  </Typography>
                </Box>
                <IconButton size="small" onClick={clearSelectedFile} disabled={uploading}>
                  <Close fontSize="small" />
                </IconButton>
              </Box>
            )}

            <Box
              sx={{
                px: 1.5,
                py: 1.25,
                borderTop: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                gap: 0.5
              }}
            >
              {isRecording ? (
                <>
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      bgcolor: 'error.main',
                      ml: 1,
                      animation: 'voicePulse 1s infinite'
                    }}
                  />
                  <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                    Recording {formatTimer(recordingSeconds)}
                  </Typography>
                  <Tooltip title="Cancel">
                    <IconButton color="error" size="small" onClick={() => stopRecordingWithAction('cancel')}>
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Stop & preview">
                    <IconButton size="small" onClick={() => stopRecordingWithAction('preview')}>
                      <Stop fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Send voice note">
                    <IconButton color="primary" size="small" onClick={() => stopRecordingWithAction('send')}>
                      <Send fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </>
              ) : voiceDraft ? (
                <>
                  <audio
                    controls
                    src={voiceDraft.url}
                    style={{ flex: 1, height: 36, minWidth: 0 }}
                  />
                  <Tooltip title="Discard voice note">
                    <IconButton color="error" size="small" onClick={clearVoiceDraft} disabled={uploading}>
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Send voice note">
                    <IconButton
                      color="primary"
                      size="small"
                      onClick={handleSendVoiceDraft}
                      disabled={uploading}
                    >
                      {uploading ? <CircularProgress size={18} /> : <Send fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                </>
              ) : (
                <>
                  {!editingMessage && (
                    <>
                      <Tooltip title="Attach any file (max 10 MB)">
                        <IconButton
                          size="small"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading}
                        >
                          <AttachFile fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Send image">
                        <IconButton
                          size="small"
                          onClick={() => imageInputRef.current?.click()}
                          disabled={uploading}
                        >
                          <ImageIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                  <Tooltip title="Emoji">
                    <IconButton
                      size="small"
                      onClick={(e) => setComposerEmojiAnchor(e.currentTarget)}
                      disabled={uploading || savingEdit}
                    >
                      <SentimentSatisfiedAlt fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <TextField
                    fullWidth
                    size="small"
                    inputRef={messageInputRef}
                    placeholder={
                      editingMessage
                        ? editingMessage.attachments?.length
                          ? 'Edit caption (leave blank to clear)...'
                          : 'Edit message...'
                        : selectedFile
                          ? 'Add a caption (optional)...'
                          : isSelfConversation
                            ? 'Write a note to yourself...'
                            : 'Type a message...'
                    }
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    disabled={uploading || savingEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        if (editingMessage) handleCancelEdit();
                        else if (replyingTo) setReplyingTo(null);
                      } else if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                  />
                  {!editingMessage && !newMessage.trim() && !selectedFile ? (
                    <Tooltip title="Record voice note">
                      <IconButton color="primary" size="small" onClick={handleStartRecording}>
                        <Mic fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  ) : (
                    <Tooltip title={editingMessage ? 'Save edit' : 'Send'}>
                      <span>
                        <IconButton
                          color="primary"
                          size="small"
                          onClick={handleSendMessage}
                          disabled={
                            uploading ||
                            savingEdit ||
                            (!editingMessage && !newMessage.trim() && !selectedFile) ||
                            (editingMessage &&
                              !newMessage.trim() &&
                              !editingMessage.attachments?.length)
                          }
                        >
                          {uploading || savingEdit ? (
                            <CircularProgress size={18} />
                          ) : editingMessage ? (
                            <Check fontSize="small" />
                          ) : (
                            <Send fontSize="small" />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>
                  )}
                </>
              )}
            </Box>
          </>
        )}
      </Box>

      <Menu
        anchorEl={actionMenu.anchorEl}
        open={Boolean(actionMenu.anchorEl && actionMenu.message)}
        onClose={() => setActionMenu({ anchorEl: null, message: null })}
      >
        <MenuItem
          onClick={() => {
            const anchor = actionMenu.anchorEl;
            const msgId = actionMenu.message?._id;
            setActionMenu({ anchorEl: null, message: null });
            if (anchor && msgId) {
              setReactionPicker({ anchorEl: anchor, messageId: msgId });
            }
          }}
        >
          <ListItemIcon>
            <AddReaction fontSize="small" />
          </ListItemIcon>
          React
        </MenuItem>
        <MenuItem
          onClick={() => {
            const msg = actionMenu.message;
            setActionMenu({ anchorEl: null, message: null });
            if (msg) handleStartReply(msg);
          }}
        >
          <ListItemIcon>
            <Reply fontSize="small" />
          </ListItemIcon>
          Reply
        </MenuItem>
        {actionMenu.message &&
          String(actionMenu.message.sender?._id || actionMenu.message.sender) === currentUserId &&
          !actionMenu.message.callInfo?.callId &&
          !actionMenu.message._optimistic && (
            <MenuItem
              onClick={() => {
                const msg = actionMenu.message;
                setActionMenu({ anchorEl: null, message: null });
                handleStartEdit(msg);
              }}
            >
              <ListItemIcon>
                <Edit fontSize="small" />
              </ListItemIcon>
              {actionMenu.message.attachments?.length ? 'Edit caption' : 'Edit'}
            </MenuItem>
          )}
        {actionMenu.message &&
          String(actionMenu.message.sender?._id || actionMenu.message.sender) === currentUserId && (
            <MenuItem
              sx={{ color: 'error.main' }}
              onClick={() => {
                const msg = actionMenu.message;
                setActionMenu({ anchorEl: null, message: null });
                requestDeleteMessage(msg);
              }}
            >
              <ListItemIcon sx={{ color: 'error.main' }}>
                <Delete fontSize="small" />
              </ListItemIcon>
              Delete
            </MenuItem>
          )}
      </Menu>

      <EmojiPickerPopover
        anchorEl={composerEmojiAnchor}
        open={Boolean(composerEmojiAnchor)}
        onClose={() => setComposerEmojiAnchor(null)}
        onSelect={handleInsertEmoji}
        closeOnSelect={false}
        showQuickBar={false}
      />

      <EmojiPickerPopover
        anchorEl={reactionPicker.anchorEl}
        open={Boolean(reactionPicker.anchorEl && reactionPicker.messageId)}
        onClose={() => setReactionPicker({ anchorEl: null, messageId: null })}
        onSelect={(emoji) => {
          if (reactionPicker.messageId) {
            handleToggleReaction(reactionPicker.messageId, emoji);
          }
        }}
        closeOnSelect={true}
        showQuickBar={true}
        activeEmojis={activeReactionEmojis}
      />

      {/* View Profile Card Dialog */}
      <Dialog
        open={Boolean(profileCardUser)}
        onClose={() => setProfileCardUser(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={700}>Profile</Typography>
          <IconButton size="small" onClick={() => setProfileCardUser(null)}>
            <Close fontSize="small" />
          </IconButton>
        </DialogTitle>
        {profileCardUser && (
          <DialogContent dividers>
            <Stack spacing={1.25}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Avatar sx={{ width: 52, height: 52, bgcolor: 'primary.main', fontWeight: 700 }}>
                  {profileCardUser.firstName?.[0]?.toUpperCase() || 'U'}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" fontWeight={700} noWrap>
                    {profileCardUser.firstName} {profileCardUser.lastName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" noWrap>
                    {profileCardUser.email}
                  </Typography>
                  <Chip
                    size="small"
                    label={
                      profileCardUser.inCall
                        ? 'Busy (In call)'
                        : getPresenceMeta(profileCardUser).label
                    }
                    sx={{ mt: 0.5, height: 20, fontSize: '0.7rem' }}
                  />
                </Box>
              </Stack>
              {profileCardUser.statusMessage && (
                <Typography variant="body2" color="text.secondary">
                  “{profileCardUser.statusMessage}”
                </Typography>
              )}
              <Typography variant="body2">
                <strong>Faculty ID:</strong> {profileCardUser.facultyId || '—'}
              </Typography>
              <Typography variant="body2">
                <strong>Department:</strong>{' '}
                {profileCardUser.department?.fullName || profileCardUser.department?.name || '—'}
              </Typography>
              <Typography variant="body2">
                <strong>Position:</strong>{' '}
                {profileCardUser.position?.name || profileCardUser.role || '—'}
              </Typography>
              {profileCardUser.phone && (
                <Typography variant="body2">
                  <strong>Phone:</strong> {profileCardUser.phone}
                </Typography>
              )}
              {profileCardUser.lastSeen && (
                <Typography variant="caption" color="text.secondary">
                  Last seen: {new Date(profileCardUser.lastSeen).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </Typography>
              )}
            </Stack>
          </DialogContent>
        )}
        <DialogActions>
          <Button size="small" onClick={() => setProfileCardUser(null)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(deleteConfirm)}
        onClose={() => !deletingBusy && setDeleteConfirm(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ pb: 1 }}>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography variant="body2">{deleteConfirm?.label}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
            This cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => setDeleteConfirm(null)} disabled={deletingBusy}>
            Cancel
          </Button>
          <Button
            size="small"
            color="error"
            variant="contained"
            onClick={handleConfirmDelete}
            disabled={deletingBusy}
          >
            {deletingBusy ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
          <Typography variant="subtitle2" noWrap sx={{ pr: 2 }}>
            {previewImage?.name}
          </Typography>
          <IconButton size="small" onClick={() => setPreviewImage(null)}>
            <Close fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ display: 'flex', justifyContent: 'center', bgcolor: 'action.hover' }}>
          {previewImage && (
            <Box
              component="img"
              src={previewImage.url}
              alt={previewImage.name}
              sx={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain' }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button
            size="small"
            startIcon={<Download fontSize="small" />}
            onClick={() => previewImage && triggerBlobDownload(previewImage.url, previewImage.name)}
          >
            Download
          </Button>
          <Button size="small" onClick={() => setPreviewImage(null)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {selectedConversation?.isGroup && (
        <Dialog open={manageDialogOpen} onClose={() => setManageDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>{selectedConversation.name} — Group Info</DialogTitle>
          <DialogContent dividers>
            {groupActionError && (
              <Alert severity="error" sx={{ mb: 2 }} onClose={() => setGroupActionError('')}>
                {groupActionError}
              </Alert>
            )}

            {isGroupAdmin && (
              <Box sx={{ mb: 2.5 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Add Member
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search by name, email, faculty ID, department..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  InputProps={{
                    endAdornment: memberSearching ? <CircularProgress size={16} /> : null
                  }}
                />
                <Paper variant="outlined" sx={{ mt: 1, maxHeight: 170, overflowY: 'auto' }}>
                  {!memberSearching && memberResults.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ p: 1.5, textAlign: 'center' }}>
                      No users found.
                    </Typography>
                  ) : (
                    <List dense>
                      {memberResults.map((user) => {
                        const isAlreadyInGroup = selectedConversation.participants?.some(
                          (p) => String(p._id) === String(user._id)
                        );
                        return (
                          <ListItemButton
                            key={user._id}
                            disabled={isAlreadyInGroup}
                            onClick={() => handleAddMember(user)}
                          >
                            <ListItemText
                              primary={`${user.firstName} ${user.lastName} (${user.role})`}
                              secondary={`${user.email} • ${user.facultyId || ''}${
                                user.department?.code ? ` • ${user.department.code}` : ''
                              }`}
                            />
                            {isAlreadyInGroup ? (
                              <Chip icon={<Check />} label="Member" size="small" sx={{ height: 20 }} />
                            ) : (
                              <PersonAdd fontSize="small" color="primary" />
                            )}
                          </ListItemButton>
                        );
                      })}
                    </List>
                  )}
                </Paper>
              </Box>
            )}

            <Typography variant="subtitle2" gutterBottom>
              Members ({selectedConversation.participants?.length || 0})
            </Typography>
            <List dense>
              {selectedConversation.participants?.map((member) => {
                const isMemberAdmin =
                  String(selectedConversation.admin?._id || selectedConversation.admin || '') ===
                  String(member._id);
                const isCurrentUser = String(member._id) === currentUserId;

                return (
                  <ListItem
                    key={member._id}
                    secondaryAction={
                      isGroupAdmin && !isMemberAdmin ? (
                        <IconButton
                          edge="end"
                          color="error"
                          onClick={() => handleRemoveMember(member._id)}
                        >
                          <PersonRemove fontSize="small" />
                        </IconButton>
                      ) : null
                    }
                  >
                    <ListItemAvatar>
                      <Avatar
                        onClick={() => setProfileCardUser(member)}
                        sx={{ width: 32, height: 32, fontSize: '0.85rem', cursor: 'pointer' }}
                      >
                        {member.firstName?.[0]?.toUpperCase() || 'U'}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primaryTypographyProps={{ component: 'div' }}
                      primary={
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography
                            variant="body2"
                            fontWeight={600}
                            onClick={() => setProfileCardUser(member)}
                            sx={{ cursor: 'pointer' }}
                          >
                            {member.firstName} {member.lastName}
                            {isCurrentUser ? ' (You)' : ''}
                          </Typography>
                          {isMemberAdmin && (
                            <Chip label="Admin" size="small" color="primary" sx={{ height: 18 }} />
                          )}
                        </Stack>
                      }
                      secondary={`${member.email} • ${member.facultyId || ''}${
                        member.department?.code ? ` • ${member.department.code}` : ''
                      }`}
                    />
                  </ListItem>
                );
              })}
            </List>
          </DialogContent>
          <DialogActions sx={{ justifyContent: 'space-between', px: 2.5, py: 1.5 }}>
            {isGroupAdmin ? (
              <Button color="error" startIcon={<Delete />} onClick={handleDeleteGroup}>
                Delete Group
              </Button>
            ) : (
              <Button
                color="error"
                startIcon={<ExitToApp />}
                onClick={() => handleRemoveMember(currentUserId)}
              >
                Leave Group
              </Button>
            )}
            <Button onClick={() => setManageDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      )}

      <style>
        {`
          @keyframes voicePulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.35; }
          }
        `}
      </style>
    </Paper>
  );
}