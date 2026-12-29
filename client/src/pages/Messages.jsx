import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  Tooltip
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
  GraphicEq
} from '@mui/icons-material';
import MessageSidebar from '../components/MessageSidebar';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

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

function triggerBlobDownload(blobUrl, filename) {
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename || 'download';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function MessageAttachmentView({ attachment, isMine, onPreviewImage }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(
    attachment.category === 'image' || attachment.category === 'audio'
  );
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  // Preload only images and voice notes; generic files download on click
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
        <Typography variant="caption" sx={{ opacity: 0.85 }}>
          {error || 'Image unavailable'}
        </Typography>
      );
    }
    return (
      <Box sx={{ mb: 0.5 }}>
        <Box
          component="img"
          src={blobUrl}
          alt={attachment.originalName}
          onClick={() => onPreviewImage({ url: blobUrl, name: attachment.originalName })}
          sx={{
            display: 'block',
            maxWidth: { xs: 210, sm: 260 },
            maxHeight: 240,
            width: '100%',
            borderRadius: 1.5,
            objectFit: 'cover',
            cursor: 'pointer'
          }}
        />
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 0.5 }}>
          <Typography variant="caption" noWrap sx={{ maxWidth: 185, opacity: 0.85, fontSize: '0.68rem' }}>
            {attachment.originalName}
          </Typography>
          <Tooltip title="Download image">
            <IconButton
              size="small"
              onClick={handleDownload}
              sx={{ color: 'inherit', p: 0.25 }}
            >
              <Download sx={{ fontSize: 15 }} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
    );
  }

  if (attachment.category === 'audio') {
    return (
      <Box sx={{ minWidth: { xs: 210, sm: 250 }, mb: 0.25 }}>
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 0.5 }}>
          <GraphicEq sx={{ fontSize: 15, opacity: 0.85 }} />
          <Typography variant="caption" sx={{ fontSize: '0.7rem', opacity: 0.9 }}>
            Voice note
            {attachment.duration ? ` • ${formatTimer(attachment.duration)}` : ''}
            {attachment.size ? ` (${formatFileSize(attachment.size)})` : ''}
          </Typography>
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
            style={{ width: '100%', height: 34, display: 'block' }}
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
        minWidth: 190,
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
      {downloading ? (
        <CircularProgress size={16} color="inherit" />
      ) : (
        <Download fontSize="small" sx={{ flexShrink: 0 }} />
      )}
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

  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [pageError, setPageError] = useState('');

  // Attachments & uploading
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFilePreviewUrl, setSelectedFilePreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  // Voice note recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceDraft, setVoiceDraft] = useState(null); // { file, url, duration }

  // Group management dialog
  const [manageDialogOpen, setManageDialogOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberResults, setMemberResults] = useState([]);
  const [memberSearching, setMemberSearching] = useState(false);
  const [groupActionError, setGroupActionError] = useState('');

  const messagesEndRef = useRef(null);
  const selectedConvIdRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);

  // MediaRecorder refs
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const recordingSecondsRef = useRef(0);
  const recordActionRef = useRef('cancel'); // 'cancel' | 'preview' | 'send'
  const voiceDraftUrlRef = useRef(null);

  useEffect(() => {
    selectedConvIdRef.current = selectedConversation?._id || null;
  }, [selectedConversation?._id]);

  useEffect(() => {
    voiceDraftUrlRef.current = voiceDraft?.url || null;
  }, [voiceDraft?.url]);

  // Revoke file preview URL when changed or unmounted
  useEffect(() => {
    return () => {
      if (selectedFilePreviewUrl) URL.revokeObjectURL(selectedFilePreviewUrl);
    };
  }, [selectedFilePreviewUrl]);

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

  // Cleanup mic/preview URLs on unmount or switching chats
  useEffect(() => {
    return () => {
      cancelActiveRecording();
      clearVoiceDraft();
    };
  }, [selectedConversation?._id, cancelActiveRecording, clearVoiceDraft]);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await axios.get('/messages/conversations');
      const list = Array.isArray(res.data) ? res.data : [];
      setConversations(list);

      setSelectedConversation((prev) => {
        if (!prev) return null;
        const updated = list.find((c) => c._id === prev._id);
        return updated || null;
      });
    } catch (err) {
      console.error('[Messages] Fetch conversations error:', err);
      setPageError(err.message || 'Failed to load conversations');
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  const fetchMessages = useCallback(async (convId, showLoader = false) => {
    if (!convId) return;
    if (showLoader) setLoadingMessages(true);
    try {
      const res = await axios.get(`/messages/conversations/${convId}/messages`);
      if (selectedConvIdRef.current !== convId) return;
      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('[Messages] Fetch messages error:', err);
      if (selectedConvIdRef.current === convId) {
        setPageError(err.message || 'Failed to load messages');
      }
    } finally {
      if (showLoader && selectedConvIdRef.current === convId) {
        setLoadingMessages(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 4000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  useEffect(() => {
    if (!selectedConversation?._id) return;
    fetchMessages(selectedConversation._id, true);
    const interval = setInterval(() => {
      fetchMessages(selectedConversation._id, false);
    }, 2500);
    return () => clearInterval(interval);
  }, [selectedConversation?._id, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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

  const handleSelectConversation = (conv) => {
    setPageError('');
    cancelActiveRecording();
    clearVoiceDraft();
    clearSelectedFile();
    if (selectedConversation?._id !== conv?._id) {
      setMessages([]);
    }
    setSelectedConversation(conv);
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
    clearVoiceDraft();
    setSelectedFile(file);

    const safeImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (safeImageTypes.includes(file.type.toLowerCase())) {
      setSelectedFilePreviewUrl(URL.createObjectURL(file));
    } else {
      setSelectedFilePreviewUrl(null);
    }
  };

  const uploadAttachment = async (
    file,
    { caption = '', isVoiceNote = false, duration = 0, convId = selectedConvIdRef.current } = {}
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

    // Normalize baseURL so a trailing slash in VITE_API_URL never creates "/api//messages/..."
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
        setMessages((prev) =>
          prev.some((m) => m._id === data._id) ? prev : [...prev, data]
        );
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
          uploadAttachment(file, { isVoiceNote: true, duration });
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
    const ok = await uploadAttachment(voiceDraft.file, {
      isVoiceNote: true,
      duration: voiceDraft.duration
    });
    if (ok) clearVoiceDraft();
  };

  const handleSendMessage = async () => {
    if (!selectedConversation || uploading) return;

    if (selectedFile) {
      const ok = await uploadAttachment(selectedFile, { caption: newMessage });
      if (ok) {
        clearSelectedFile();
        setNewMessage('');
      }
      return;
    }

    if (!newMessage.trim()) return;
    setPageError('');
    try {
      const res = await axios.post(
        `/messages/conversations/${selectedConversation._id}/messages`,
        { text: newMessage }
      );
      setMessages((prev) => [...prev, { ...res.data, attachments: res.data.attachments || [] }]);
      setNewMessage('');
      fetchConversations();
    } catch (err) {
      console.error('[Messages] Send message error:', err);
      setPageError(err.message || 'Failed to send message');
    }
  };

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

  const isGroupAdmin =
    selectedConversation?.isGroup &&
    String(selectedConversation.admin?._id || selectedConversation.admin || '') === currentUserId;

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
      {/* Hidden File & Image Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        hidden
        onChange={handleFilePicked}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleFilePicked}
      />

      {/* Separate Message Sidebar */}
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
        sx={{
          display: {
            xs: selectedConversation ? 'none' : 'flex',
            md: 'flex'
          }
        }}
      />

      {/* Chat Area */}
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
              Select a chat, message yourself (You), or open the People tab to start a conversation.
            </Typography>
          </Box>
        ) : (
          <>
            {/* Chat Header */}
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

                <Avatar
                  sx={{
                    bgcolor: isSelfConversation
                      ? 'info.main'
                      : selectedConversation.isGroup
                        ? 'secondary.main'
                        : 'primary.main'
                  }}
                >
                  {selectedConversation.isGroup ? (
                    <Group />
                  ) : (
                    otherUser?.firstName?.[0]?.toUpperCase() || 'U'
                  )}
                </Avatar>

                <Box sx={{ minWidth: 0 }}>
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
                      : isSelfConversation
                        ? `Message yourself • ${otherUser?.email || ''}`
                        : `${otherUser?.email || ''}${otherUser?.role ? ` • ${otherUser.role}` : ''}${
                            otherUser?.department?.code ? ` (${otherUser.department.code})` : ''
                          }`}
                  </Typography>
                </Box>
              </Stack>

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
            </Box>

            {pageError && (
              <Alert severity="error" sx={{ m: 1.5 }} onClose={() => setPageError('')}>
                {pageError}
              </Alert>
            )}

            {/* Messages Feed */}
            <Box
              sx={{
                flex: 1,
                overflowY: 'auto',
                p: 2.5,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25
              }}
            >
              {loadingMessages ? (
                <Box sx={{ m: 'auto' }}>
                  <CircularProgress size={24} />
                </Box>
              ) : messages.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ m: 'auto', textAlign: 'center' }}>
                  {isSelfConversation
                    ? 'Send notes, files, images, or voice memos to yourself.'
                    : 'No messages yet. Say hello!'}
                </Typography>
              ) : (
                messages.map((msg) => {
                  const isMine = String(msg.sender?._id || msg.sender) === currentUserId;
                  const attachments = msg.attachments || [];
                  const showText =
                    msg.text && !isDefaultAttachmentText(msg.text, attachments);

                  return (
                    <Box
                      key={msg._id}
                      sx={{
                        alignSelf: isMine ? 'flex-end' : 'flex-start',
                        maxWidth: '72%'
                      }}
                    >
                      {!isMine && selectedConversation.isGroup && (
                        <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                          {msg.sender?.firstName} {msg.sender?.lastName}
                        </Typography>
                      )}
                      <Paper
                        elevation={0}
                        sx={{
                          px: 1.75,
                          py: 1,
                          borderRadius: 2,
                          bgcolor: isMine ? 'primary.main' : 'action.hover',
                          color: isMine ? 'white' : 'text.primary'
                        }}
                      >
                        {attachments.length > 0 && (
                          <Stack spacing={0.75} sx={{ mb: showText ? 0.75 : 0 }}>
                            {attachments.map((att) => (
                              <MessageAttachmentView
                                key={att._id}
                                attachment={att}
                                isMine={isMine}
                                onPreviewImage={setPreviewImage}
                              />
                            ))}
                          </Stack>
                        )}
                        {showText && (
                          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                            {msg.text}
                          </Typography>
                        )}
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            textAlign: 'right',
                            opacity: 0.75,
                            fontSize: '0.68rem',
                            mt: 0.25
                          }}
                        >
                          {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </Typography>
                      </Paper>
                    </Box>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </Box>

            {/* Selected File / Image Preview Strip */}
            {selectedFile && !isRecording && !voiceDraft && (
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

            {/* Message Input / Voice Recording Bar */}
            <Box
              sx={{
                px: 1.5,
                py: 1.25,
                borderTop: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                gap: 0.75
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
                  <TextField
                    fullWidth
                    size="small"
                    placeholder={
                      selectedFile
                        ? 'Add a caption (optional)...'
                        : isSelfConversation
                          ? 'Write a note to yourself...'
                          : 'Type a message...'
                    }
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    disabled={uploading}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                  />
                  {!newMessage.trim() && !selectedFile ? (
                    <Tooltip title="Record voice note">
                      <IconButton color="primary" size="small" onClick={handleStartRecording}>
                        <Mic fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  ) : (
                    <IconButton
                      color="primary"
                      size="small"
                      onClick={handleSendMessage}
                      disabled={uploading || (!newMessage.trim() && !selectedFile)}
                    >
                      {uploading ? <CircularProgress size={18} /> : <Send fontSize="small" />}
                    </IconButton>
                  )}
                </>
              )}
            </Box>
          </>
        )}
      </Box>

      {/* Full-size Image Preview Dialog */}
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

      {/* Manage Group Dialog */}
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
                  sx={{
                    '& input::placeholder': {
                      fontSize: '11px !important'
                    },
                    '& input::-webkit-input-placeholder': {
                      fontSize: '11px !important'
                    },
                    '& .MuiOutlinedInput-input::placeholder': {
                      fontSize: '11px !important'
                    }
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
                      <Avatar sx={{ width: 32, height: 32, fontSize: '0.85rem' }}>
                        {member.firstName?.[0]?.toUpperCase() || 'U'}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primaryTypographyProps={{ component: 'div' }}
                      primary={
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" fontWeight={600}>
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