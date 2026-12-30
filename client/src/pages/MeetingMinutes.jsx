// client/src/pages/MeetingMinutes.jsx
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  Stack,
  Chip,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Divider,
  Tooltip,
  CircularProgress,
  InputAdornment
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  EditOutlined,
  DeleteOutline,
  Send,
  Close,
  PersonAddOutlined,
  PersonRemoveOutlined,
  PlayArrow,
  Stop,
  ArrowBack,
  Check,
  AccessTime,
  DescriptionOutlined,
  RecordVoiceOverOutlined,
  GroupOutlined,
  Refresh,
  Search,
  FolderOpen,
  EventNote,
  VpnKeyOutlined,
  InfoOutlined
} from '@mui/icons-material';
import API_CONFIG from '../config/api';

function getCurrentUserId() {
  const stored = localStorage.getItem('userId');
  if (stored) return String(stored);
  try {
    const token = localStorage.getItem('token');
    if (!token) return '';
    const decoded = jwtDecode(token);
    return String(decoded.id || decoded._id || '');
  } catch {
    return '';
  }
}

function formatTime(date) {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function formatDateOnly(date) {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getInitials(user) {
  const f = user?.firstName?.[0] || '';
  const l = user?.lastName?.[0] || '';
  return `${f}${l}`.toUpperCase() || 'U';
}

function getFullName(user, fallback = 'Participant') {
  const name = `${user?.firstName || ''} ${user?.lastName || ''}`.trim();
  return name || fallback;
}

function SectionCard({ icon, title, subtitle, action, children, contentSx = {} }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2.5,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        borderColor: 'divider',
        minWidth: 0
      }}
    >
      <Box
        sx={{
          px: { xs: 1.75, sm: 2.25 },
          py: 1.35,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.25,
          flexWrap: 'wrap'
        }}
      >
        <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              color: 'primary.main',
              flexShrink: 0
            }}
          >
            {icon}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
              {title}
            </Typography>
            {subtitle && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.73rem', display: 'block', lineHeight: 1.3 }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
        </Stack>
        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Box>
      <Box sx={{ p: { xs: 1.75, sm: 2.25 }, ...contentSx }}>{children}</Box>
    </Paper>
  );
}

export default function MeetingMinutes() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const meetingId = searchParams.get('id');

  const token = localStorage.getItem('token');
  const currentUserId = useMemo(() => getCurrentUserId(), []);

  const [meeting, setMeeting] = useState(null);
  const [minutes, setMinutes] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [newMinute, setNewMinute] = useState('');
  const [addingMinute, setAddingMinute] = useState(false);
  const [editingMinute, setEditingMinute] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [startingMeeting, setStartingMeeting] = useState(false);

  const [scribeDialog, setScribeDialog] = useState(false);
  const [scribeSearch, setScribeSearch] = useState('');
  const [assigningScribeId, setAssigningScribeId] = useState(null);
  const [attendees, setAttendees] = useState([]);

  // Confirmation dialog (replaces window.confirm)
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Polling refs
  const lastUpdateRef = useRef(null);
  const pollingInterval = useRef(null);
  const isMeetingClosedRef = useRef(false);

  const isMeetingClosed = Boolean(
    meeting?.meetingEnded ||
      ['completed', 'cancelled', 'rejected'].includes(meeting?.status)
  );
  const shouldPoll = Boolean(meeting && meetingId && !isMeetingClosed);

  const stopPolling = useCallback(() => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
      pollingInterval.current = null;
    }
  }, []);

  const showSuccess = useCallback((msg, duration = 3000) => {
    setSuccess(msg);
    setTimeout(() => {
      setSuccess((prev) => (prev === msg ? '' : prev));
    }, duration);
  }, []);

  const showError = useCallback((msg, duration = 5000) => {
    setError(msg);
    setTimeout(() => {
      setError((prev) => (prev === msg ? '' : prev));
    }, duration);
  }, []);

  const fetchMinutes = useCallback(async () => {
    if (!meetingId || !token) return;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return;
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to load meeting minutes');
      }

      const data = await res.json();
      setMeeting(data.meeting || null);
      setMinutes(Array.isArray(data.minutes) ? data.minutes : []);
      setPermissions(data.permissions || {});
      lastUpdateRef.current = new Date().toISOString();
      setError('');
    } catch (err) {
      console.error('[MeetingMinutes] Fetch error:', err);
      setError(err.message || 'Failed to load meeting minutes');
    } finally {
      setLoading(false);
    }
  }, [meetingId, token]);

  const fetchAttendees = useCallback(async () => {
    if (!meetingId || !token) return;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        setAttendees(Array.isArray(data?.attendees) ? data.attendees : []);
      }
    } catch (err) {
      console.error('[MeetingMinutes] Fetch attendees error:', err);
    }
  }, [meetingId, token]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([fetchMinutes(), fetchAttendees()]);
    } finally {
      setRefreshing(false);
    }
  };

  const pollForUpdates = useCallback(async () => {
    if (!meetingId || !token || !lastUpdateRef.current || isMeetingClosedRef.current) return;
    try {
      const res = await fetch(
        `${API_CONFIG.baseURL}/minutes/${meetingId}/poll?lastUpdate=${encodeURIComponent(
          lastUpdateRef.current
        )}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) return;

      const data = await res.json();

      if (Array.isArray(data.updates) && data.updates.length > 0) {
        setMinutes((prev) => {
          const updated = [...prev];
          data.updates.forEach((newMin) => {
            const index = updated.findIndex((m) => m._id === newMin._id);
            if (index >= 0) {
              updated[index] = newMin;
            } else {
              updated.push(newMin);
            }
          });
          return updated.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        });
      }

      if (Array.isArray(data.deleted) && data.deleted.length > 0) {
        setMinutes((prev) => prev.filter((m) => !data.deleted.includes(m._id)));
      }

      if (data.meetingState) {
        const endedNow = Boolean(data.meetingState.meetingEnded);
        setMeeting((prev) =>
          prev
            ? {
                ...prev,
                currentScribe: data.meetingState.currentScribe,
                meetingStarted: data.meetingState.meetingStarted,
                meetingEnded: data.meetingState.meetingEnded,
                ...(endedNow ? { status: 'completed' } : {})
              }
            : prev
        );
        if (endedNow) {
          isMeetingClosedRef.current = true;
          stopPolling();
        }
      }

      // Sync permissions dynamically (e.g., when host assigns/removes a scribe)
      if (data.permissions) {
        setPermissions(data.permissions);
      }

      if (data.timestamp) {
        lastUpdateRef.current = data.timestamp;
      }
    } catch (err) {
      console.error('[MeetingMinutes] Polling error:', err);
    }
  }, [meetingId, token, stopPolling]);

  useEffect(() => {
    isMeetingClosedRef.current = isMeetingClosed;
    if (isMeetingClosed) {
      stopPolling();
    }
  }, [isMeetingClosed, stopPolling]);

  useEffect(() => {
    if (!meetingId) {
      navigate('/');
      return;
    }

    setLoading(true);
    setMeeting(null);
    setMinutes([]);
    setAttendees([]);
    setEditingMinute(null);
    setEditContent('');
    lastUpdateRef.current = null;
    isMeetingClosedRef.current = false;
    stopPolling();

    fetchMinutes();
    fetchAttendees();

    return () => {
      stopPolling();
    };
  }, [meetingId, navigate, fetchMinutes, fetchAttendees, stopPolling]);

  useEffect(() => {
    if (!shouldPoll) {
      stopPolling();
      return;
    }

    pollingInterval.current = setInterval(() => {
      if (isMeetingClosedRef.current) {
        stopPolling();
        return;
      }
      pollForUpdates();
    }, 2000);

    return () => {
      stopPolling();
    };
  }, [shouldPoll, pollForUpdates, stopPolling]);

  const handleAddMinute = async () => {
    if (!newMinute.trim() || !meeting?.meetingStarted || isMeetingClosed || addingMinute) {
      return;
    }

    setAddingMinute(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ content: newMinute.trim() })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to add minute');
      }

      setNewMinute('');
      if (data.minute) {
        setMinutes((prev) =>
          prev.some((m) => m._id === data.minute._id) ? prev : [...prev, data.minute]
        );
      }
      showSuccess('Minute added successfully.');
    } catch (err) {
      showError(err.message || 'Failed to add minute');
    } finally {
      setAddingMinute(false);
    }
  };

  const handleEditMinute = (minute) => {
    setEditingMinute(minute);
    setEditContent(minute.content || '');
  };

  const handleUpdateMinute = async () => {
    if (!editContent.trim() || !editingMinute?._id || savingEdit || isMeetingClosed) return;

    const trimmed = editContent.trim();
    const targetId = editingMinute._id;
    setSavingEdit(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/${targetId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ content: trimmed })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to update minute');
      }

      setMinutes((prev) =>
        prev.map((m) =>
          m._id === targetId ? (data.minute ? data.minute : { ...m, content: trimmed }) : m
        )
      );
      setEditingMinute(null);
      setEditContent('');
      showSuccess('Minute updated successfully.');
    } catch (err) {
      showError(err.message || 'Failed to update minute');
    } finally {
      setSavingEdit(false);
    }
  };

  const requestDeleteMinute = (minuteId) => {
    setConfirmDialog({
      type: 'delete_minute',
      id: minuteId,
      title: 'Delete Minute',
      message: 'Are you sure you want to delete this meeting minute? This cannot be undone.',
      confirmLabel: 'Delete',
      color: 'error'
    });
  };

  const requestRemoveScribe = () => {
    setConfirmDialog({
      type: 'remove_scribe',
      title: 'Remove Current Scribe',
      message: 'Remove the current scribe? You will take over as the scribe again.',
      confirmLabel: 'Remove Scribe',
      color: 'warning'
    });
  };

  const requestEndMeeting = () => {
    setConfirmDialog({
      type: 'end_meeting',
      title: 'End Meeting',
      message:
        'End this meeting now? No further minutes can be added or edited afterward.',
      confirmLabel: 'End Meeting',
      color: 'error'
    });
  };

  const handleConfirmAction = async () => {
    if (!confirmDialog || confirmBusy) return;
    setConfirmBusy(true);
    try {
      if (confirmDialog.type === 'delete_minute') {
        const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/${confirmDialog.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || 'Failed to delete minute');
        }

        setMinutes((prev) => prev.filter((m) => m._id !== confirmDialog.id));
        if (editingMinute?._id === confirmDialog.id) {
          setEditingMinute(null);
          setEditContent('');
        }
        showSuccess('Minute deleted successfully.');
      } else if (confirmDialog.type === 'remove_scribe') {
        const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/scribe/remove`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Failed to remove scribe');
        }

        setMeeting((prev) => (prev ? { ...prev, currentScribe: null } : prev));
        fetchMinutes();
        showSuccess('Scribe removed. You are now the scribe.');
      } else if (confirmDialog.type === 'end_meeting') {
        const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/end`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Failed to end meeting');
        }

        isMeetingClosedRef.current = true;
        stopPolling();
        setMeeting((prev) =>
          prev ? { ...prev, meetingEnded: true, status: 'completed' } : prev
        );
        setEditingMinute(null);
        setEditContent('');
        fetchMinutes();
        showSuccess('Meeting ended.');
      }
      setConfirmDialog(null);
    } catch (err) {
      showError(err.message || 'Action failed');
      setConfirmDialog(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleApproveScribe = async (userId) => {
    if (assigningScribeId || isMeetingClosed) return;
    setAssigningScribeId(userId);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/scribe/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ userId })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to approve scribe');
      }

      setScribeDialog(false);
      setScribeSearch('');
      setMeeting((prev) => (prev ? { ...prev, currentScribe: data.scribe } : prev));
      fetchMinutes();
      showSuccess(`${getFullName(data.scribe)} is now the scribe.`);
    } catch (err) {
      showError(err.message || 'Failed to approve scribe');
    } finally {
      setAssigningScribeId(null);
    }
  };

  const handleStartMeeting = async () => {
    if (startingMeeting || isMeetingClosed) return;
    setStartingMeeting(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/start`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to start meeting');
      }

      setMeeting((prev) => (prev ? { ...prev, meetingStarted: true } : prev));
      fetchMinutes();
      showSuccess('Meeting started.');
    } catch (err) {
      showError(err.message || 'Failed to start meeting');
    } finally {
      setStartingMeeting(false);
    }
  };

  const filteredScribeCandidates = useMemo(() => {
    const q = scribeSearch.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter((att) => {
      const u = att?.user || {};
      return (
        getFullName(u, '').toLowerCase().includes(q) ||
        String(u.facultyId || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q)
      );
    });
  }, [attendees, scribeSearch]);

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 1.5,
          minHeight: 360
        }}
      >
        <CircularProgress size={22} />
        <Typography sx={{ fontSize: '0.88rem', color: 'text.secondary' }}>
          Loading meeting minutes...
        </Typography>
      </Box>
    );
  }

  if (!meeting) {
    return (
      <Box sx={{ maxWidth: 600, mx: 'auto', py: 6, textAlign: 'center' }}>
        <Paper
          variant="outlined"
          sx={{
            p: 4,
            borderRadius: 2.5,
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }}
        >
          <FolderOpen sx={{ fontSize: 38, color: 'text.disabled', mb: 1 }} />
          <Typography sx={{ fontSize: '1rem', fontWeight: 700, mb: 0.5 }}>
            Meeting not found
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5 }}>
            The meeting may have been removed or you do not have access to its minutes.
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ArrowBack sx={{ fontSize: '16px !important' }} />}
            onClick={() => navigate('/')}
            sx={{
              px: 2,
              minHeight: 34,
              fontSize: '0.8rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Back to Home
          </Button>
        </Paper>
      </Box>
    );
  }

  const meetingStateMeta =
    meeting.meetingStarted && !isMeetingClosed
      ? { label: 'In Progress', color: theme.palette.success.main, pulse: true }
      : isMeetingClosed
        ? { label: 'Meeting Ended', color: '#64748b', pulse: false }
        : { label: 'Not Started', color: theme.palette.warning.main, pulse: false };

  const startTimeLabel = formatTime(meeting.meeting_datetime);
  const endDate =
    meeting.meeting_datetime && meeting.meeting_duration
      ? new Date(
          new Date(meeting.meeting_datetime).getTime() + meeting.meeting_duration * 60000
        )
      : null;
  const endTimeLabel = endDate ? formatTime(endDate) : '';
  const currentScribeId = String(meeting.currentScribe?._id || meeting.currentScribe || '');
  const scribeName = meeting.currentScribe ? getFullName(meeting.currentScribe, 'Scribe') : '';
  const showHostBar = Boolean(permissions.isCreator && (!isMeetingClosed || scribeName));

  return (
    <Box sx={{ maxWidth: 1240, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Page Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        flexWrap="wrap"
        gap={1.5}
        sx={{ mb: 2.25 }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
          <Tooltip title="Back to Home">
            <IconButton
              size="small"
              onClick={() => navigate('/')}
              sx={{
                width: 34,
                height: 34,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.5,
                bgcolor: 'background.paper',
                flexShrink: 0,
                '&:hover': { bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06) }
              }}
            >
              <ArrowBack sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              color: 'primary.main',
              flexShrink: 0
            }}
          >
            <EventNote sx={{ fontSize: 20 }} />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography
                sx={{
                  fontSize: { xs: '1.05rem', sm: '1.16rem' },
                  fontWeight: 700,
                  lineHeight: 1.25
                }}
                noWrap
              >
                {meeting.meeting_name || 'Meeting Minutes'}
              </Typography>
              {meeting.meetingid && (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<VpnKeyOutlined sx={{ fontSize: '12px !important' }} />}
                  label={`#${meeting.meetingid}`}
                  sx={{
                    height: 20,
                    fontSize: '0.67rem',
                    fontWeight: 600,
                    borderColor: 'divider',
                    color: 'text.secondary',
                    bgcolor: 'background.paper',
                    '& .MuiChip-label': { px: 0.7 },
                    '& .MuiChip-icon': { ml: 0.5, mr: -0.25, color: 'text.secondary' }
                  }}
                />
              )}
            </Stack>

            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.77rem', display: 'block', mt: 0.2 }}
            >
              {formatDateOnly(meeting.meeting_datetime)}
              {startTimeLabel ? ` • ${startTimeLabel}` : ''}
              {endTimeLabel ? ` – ${endTimeLabel}` : ''}
              {meeting.meeting_duration ? ` (${meeting.meeting_duration} min)` : ''}
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
          <Chip
            size="small"
            icon={
              <AccessTime
                sx={{
                  fontSize: '13px !important',
                  color: `${meetingStateMeta.color} !important`
                }}
              />
            }
            label={meetingStateMeta.label}
            sx={{
              height: 26,
              fontSize: '0.72rem',
              fontWeight: 600,
              bgcolor: alpha(meetingStateMeta.color, 0.13),
              color: meetingStateMeta.color,
              border: '1px solid',
              borderColor: alpha(meetingStateMeta.color, 0.32),
              animation: meetingStateMeta.pulse ? 'minutesPulse 2s infinite' : 'none'
            }}
          />

          <Tooltip title="Refresh minutes">
            <span>
              <IconButton
                size="small"
                onClick={handleManualRefresh}
                disabled={refreshing}
                sx={{
                  width: 34,
                  height: 34,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper',
                  '&:hover': { bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06) }
                }}
              >
                {refreshing ? <CircularProgress size={16} /> : <Refresh sx={{ fontSize: 18 }} />}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      {/* Alerts */}
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}
      {success && (
        <Alert
          severity="success"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setSuccess('')}
        >
          {success}
        </Alert>
      )}

      {/* Host Controls Bar */}
      {showHostBar && (
        <Paper
          variant="outlined"
          sx={{
            px: { xs: 1.75, sm: 2 },
            py: 1.35,
            mb: 2.25,
            borderRadius: 2.5,
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
            gap={1.25}
          >
            {!isMeetingClosed && (
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    mr: 0.5
                  }}
                >
                  Host Controls
                </Typography>

                {!meeting.meetingStarted && (
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    disabled={startingMeeting}
                    startIcon={
                      startingMeeting ? (
                        <CircularProgress size={14} color="inherit" />
                      ) : (
                        <PlayArrow sx={{ fontSize: '16px !important' }} />
                      )
                    }
                    onClick={handleStartMeeting}
                    sx={{
                      px: 1.65,
                      minHeight: 33,
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      borderRadius: 1.5,
                      textTransform: 'none',
                      boxShadow: 'none',
                      '&:hover': { boxShadow: 'none' },
                      '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
                    }}
                  >
                    Start Meeting
                  </Button>
                )}

                {meeting.meetingStarted && (
                  <Button
                    size="small"
                    variant="contained"
                    color="error"
                    startIcon={<Stop sx={{ fontSize: '16px !important' }} />}
                    onClick={requestEndMeeting}
                    sx={{
                      px: 1.65,
                      minHeight: 33,
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      borderRadius: 1.5,
                      textTransform: 'none',
                      boxShadow: 'none',
                      '&:hover': { boxShadow: 'none' },
                      '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
                    }}
                  >
                    End Meeting
                  </Button>
                )}

                {permissions.canApproveScribe &&
                  (!meeting.currentScribe ? (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PersonAddOutlined sx={{ fontSize: '15px !important' }} />}
                      onClick={() => {
                        setScribeSearch('');
                        setScribeDialog(true);
                      }}
                      sx={{
                        px: 1.5,
                        minHeight: 33,
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        borderRadius: 1.5,
                        textTransform: 'none',
                        '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
                      }}
                    >
                      Assign Scribe
                    </Button>
                  ) : (
                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      startIcon={<PersonRemoveOutlined sx={{ fontSize: '15px !important' }} />}
                      onClick={requestRemoveScribe}
                      sx={{
                        px: 1.5,
                        minHeight: 33,
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        borderRadius: 1.5,
                        textTransform: 'none',
                        '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
                      }}
                    >
                      Remove Scribe
                    </Button>
                  ))}
              </Stack>
            )}

            {scribeName && (
              <Chip
                size="small"
                icon={<RecordVoiceOverOutlined sx={{ fontSize: '14px !important' }} />}
                label={`Scribe: ${scribeName}`}
                sx={{
                  height: 26,
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  bgcolor: alpha(theme.palette.primary.main, isDark ? 0.14 : 0.08),
                  color: 'primary.main',
                  border: '1px solid',
                  borderColor: alpha(theme.palette.primary.main, 0.28)
                }}
              />
            )}
          </Stack>

          {scribeName && permissions.isHost && !isMeetingClosed && (
            <Alert
              severity="info"
              icon={<InfoOutlined sx={{ fontSize: 17 }} />}
              sx={{
                mt: 1.35,
                borderRadius: 1.5,
                fontSize: '0.77rem',
                py: 0.3,
                '& .MuiAlert-message': { py: 0.3 }
              }}
            >
              <strong>{scribeName}</strong> is currently assigned as scribe. You cannot take minutes until the scribe is removed.
            </Alert>
          )}
        </Paper>
      )}

      {/* Main Content Grid */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 300px' },
          gap: 2,
          alignItems: 'start'
        }}
      >
        {/* Minutes Column */}
        <SectionCard
          icon={<EditOutlined sx={{ fontSize: 18 }} />}
          title={`Meeting Minutes (${minutes.length})`}
          subtitle={
            isMeetingClosed
              ? 'Final recorded minutes (read-only)'
              : meeting.meetingStarted
                ? 'Live collaborative log — updates automatically'
                : 'Minutes open once the meeting starts'
          }
          action={
            permissions.canTakeMinutes && !isMeetingClosed ? (
              <Chip
                size="small"
                label={meeting.currentScribe ? 'Scribe access' : 'Host access'}
                sx={{
                  height: 22,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'primary.main'
                }}
              />
            ) : null
          }
        >
          {minutes.length === 0 ? (
            <Box
              sx={{
                py: 5,
                px: 2.5,
                borderRadius: 2,
                border: '1px dashed',
                borderColor: 'divider',
                bgcolor: 'transparent',
                textAlign: 'center'
              }}
            >
              <DescriptionOutlined sx={{ fontSize: 34, color: 'text.disabled', mb: 0.75 }} />
              <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, mb: 0.35 }}>
                No minutes recorded yet
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
                {permissions.canTakeMinutes
                  ? meeting.meetingStarted && !isMeetingClosed
                    ? 'Add the first discussion point below.'
                    : isMeetingClosed
                      ? 'This meeting closed with no recorded minutes.'
                      : 'Start the meeting to begin capturing minutes.'
                  : 'Recorded points will appear here in real time.'}
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.25}>
              {minutes.map((minute, index) => {
                const author = minute.createdBy || {};
                const authorId = String(author._id || author || '');
                const isMine = Boolean(currentUserId && authorId === currentUserId);
                const isEditingThis = editingMinute?._id === minute._id;

                return (
                  <Paper
                    key={minute._id}
                    variant="outlined"
                    sx={{
                      p: { xs: 1.5, sm: 1.75 },
                      borderRadius: 2,
                      bgcolor: 'transparent',
                      borderColor: isMine
                        ? alpha(theme.palette.primary.main, 0.35)
                        : 'divider',
                      borderLeftWidth: isMine ? 3 : 1,
                      borderLeftColor: isMine ? theme.palette.primary.main : undefined,
                      minWidth: 0
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="flex-start"
                      spacing={1}
                    >
                      <Stack
                        direction="row"
                        spacing={1.1}
                        alignItems="center"
                        sx={{ minWidth: 0, flex: 1 }}
                      >
                        <Box
                          sx={{
                            width: 24,
                            height: 24,
                            borderRadius: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: alpha(theme.palette.primary.main, 0.12),
                            color: 'primary.main',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            flexShrink: 0
                          }}
                        >
                          {String(index + 1).padStart(2, '0')}
                        </Box>

                        <Avatar
                          sx={{
                            width: 26,
                            height: 26,
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            bgcolor: alpha(theme.palette.primary.main, 0.14),
                            color: 'primary.main',
                            flexShrink: 0
                          }}
                        >
                          {getInitials(author)}
                        </Avatar>

                        <Stack
                          direction="row"
                          spacing={0.7}
                          alignItems="center"
                          flexWrap="wrap"
                          useFlexGap
                          sx={{ minWidth: 0 }}
                        >
                          <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }} noWrap>
                            {getFullName(author)}
                          </Typography>
                          {minute.isScribe && (
                            <Chip
                              label="Scribe"
                              size="small"
                              sx={{
                                height: 18,
                                fontSize: '0.62rem',
                                fontWeight: 600,
                                bgcolor: alpha(theme.palette.primary.main, 0.12),
                                color: 'primary.main',
                                '& .MuiChip-label': { px: 0.7 }
                              }}
                            />
                          )}
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontSize: '0.7rem', whiteSpace: 'nowrap' }}
                          >
                            • {formatTime(minute.createdAt)}
                          </Typography>
                        </Stack>
                      </Stack>

                      {isMine && permissions.canTakeMinutes && !isEditingThis && !isMeetingClosed && (
                        <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                          <Tooltip title="Edit minute">
                            <IconButton
                              size="small"
                              onClick={() => handleEditMinute(minute)}
                              sx={{ p: 0.45, color: 'text.secondary' }}
                            >
                              <EditOutlined sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete minute">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => requestDeleteMinute(minute._id)}
                              sx={{ p: 0.45 }}
                            >
                              <DeleteOutline sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      )}
                    </Stack>

                    <Box sx={{ pl: { xs: 0, sm: 4.5 }, mt: 1 }}>
                      {isEditingThis && !isMeetingClosed ? (
                        <Box>
                          <TextField
                            fullWidth
                            size="small"
                            multiline
                            rows={2}
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            autoFocus
                            disabled={savingEdit}
                            sx={{
                              '& .MuiOutlinedInput-root': {
                                borderRadius: 1.5,
                                fontSize: '0.84rem',
                                bgcolor: 'background.paper'
                              }
                            }}
                          />
                          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                            <Button
                              size="small"
                              variant="contained"
                              disabled={savingEdit || !editContent.trim()}
                              startIcon={
                                savingEdit ? (
                                  <CircularProgress size={13} color="inherit" />
                                ) : (
                                  <Check sx={{ fontSize: '15px !important' }} />
                                )
                              }
                              onClick={handleUpdateMinute}
                              sx={{
                                px: 1.5,
                                minHeight: 30,
                                fontSize: '0.76rem',
                                fontWeight: 600,
                                borderRadius: 1.5,
                                textTransform: 'none',
                                boxShadow: 'none',
                                '&:hover': { boxShadow: 'none' }
                              }}
                            >
                              Save
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              disabled={savingEdit}
                              startIcon={<Close sx={{ fontSize: '15px !important' }} />}
                              onClick={() => {
                                setEditingMinute(null);
                                setEditContent('');
                              }}
                              sx={{
                                px: 1.4,
                                minHeight: 30,
                                fontSize: '0.76rem',
                                borderRadius: 1.5,
                                textTransform: 'none'
                              }}
                            >
                              Cancel
                            </Button>
                          </Stack>
                        </Box>
                      ) : (
                        <Typography
                          sx={{
                            fontSize: '0.85rem',
                            lineHeight: 1.55,
                            whiteSpace: 'pre-wrap',
                            overflowWrap: 'anywhere',
                            wordBreak: 'break-word',
                            color: 'text.primary'
                          }}
                        >
                          {minute.content}
                        </Typography>
                      )}
                    </Box>
                  </Paper>
                );
              })}
            </Stack>
          )}

          {/* Add New Minute Composer */}
          {permissions.canTakeMinutes && !isMeetingClosed && (
            <Box sx={{ mt: 2.25 }}>
              <Divider sx={{ mb: 2 }} />
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  color: 'text.primary',
                  display: 'block',
                  mb: 0.75
                }}
              >
                Add New Minute
              </Typography>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.1}
                alignItems={{ xs: 'stretch', sm: 'flex-end' }}
              >
                <TextField
                  fullWidth
                  size="small"
                  multiline
                  rows={2}
                  placeholder={
                    !meeting.meetingStarted
                      ? 'Start the meeting to record minutes...'
                      : 'Type a minute and press Enter or click Add...'
                  }
                  value={newMinute}
                  onChange={(e) => setNewMinute(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleAddMinute();
                    }
                  }}
                  disabled={!meeting.meetingStarted || addingMinute}
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 1.75,
                      fontSize: '0.84rem',
                      bgcolor: 'background.paper'
                    },
                    '& .MuiOutlinedInput-input::placeholder': {
                      fontSize: '0.8rem'
                    }
                  }}
                />
                <Button
                  variant="contained"
                  size="small"
                  startIcon={
                    addingMinute ? (
                      <CircularProgress size={14} color="inherit" />
                    ) : (
                      <Send sx={{ fontSize: '15px !important' }} />
                    )
                  }
                  onClick={handleAddMinute}
                  disabled={!newMinute.trim() || !meeting.meetingStarted || addingMinute}
                  sx={{
                    px: 2,
                    minHeight: 36,
                    minWidth: 96,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    flexShrink: 0,
                    boxShadow: 'none',
                    '&:hover': { boxShadow: 'none' },
                    '& .MuiButton-startIcon': { mr: 0.5, ml: -0.2 }
                  }}
                >
                  Add
                </Button>
              </Stack>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.7rem', mt: 0.75, display: 'block' }}
              >
                Press Enter to send, Shift+Enter for a new line.
              </Typography>
            </Box>
          )}

          {!permissions.canTakeMinutes && !isMeetingClosed && (
            <Alert
              severity="info"
              sx={{ mt: 2, borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
            >
              Only the host{meeting.currentScribe ? ' or assigned scribe' : ''} can take minutes.
            </Alert>
          )}

          {isMeetingClosed && (
            <Alert
              severity="warning"
              sx={{ mt: 2, borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
            >
              Meeting has ended. No more minutes can be added or edited.
            </Alert>
          )}
        </SectionCard>

        {/* Attendees Side Card */}
        <SectionCard
          icon={<GroupOutlined sx={{ fontSize: 18 }} />}
          title="Attendees"
          subtitle={`${attendees.length} invited`}
          contentSx={{ p: { xs: 1.25, sm: 1.5 } }}
        >
          {attendees.length === 0 ? (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', py: 2, textAlign: 'center', fontSize: '0.76rem' }}
            >
              No attendees listed.
            </Typography>
          ) : (
            <Stack spacing={0.75}>
              {attendees.map((attendee, idx) => {
                const u = attendee?.user || {};
                const uid = String(u._id || attendee?.user || idx);
                const isScribe = Boolean(currentScribeId && uid === currentScribeId);
                return (
                  <Box
                    key={uid}
                    sx={{
                      px: 1.15,
                      py: 0.85,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: isScribe
                        ? alpha(theme.palette.primary.main, 0.32)
                        : 'divider',
                      bgcolor: isScribe
                        ? alpha(theme.palette.primary.main, isDark ? 0.12 : 0.05)
                        : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.1,
                      minWidth: 0
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 28,
                        height: 28,
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        bgcolor: isScribe
                          ? 'primary.main'
                          : alpha(theme.palette.primary.main, 0.14),
                        color: isScribe ? '#fff' : 'primary.main',
                        flexShrink: 0
                      }}
                    >
                      {getInitials(u)}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.81rem', fontWeight: 600 }} noWrap>
                        {getFullName(u)}
                      </Typography>
                      {u.facultyId && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontSize: '0.69rem', display: 'block' }}
                          noWrap
                        >
                          {u.facultyId}
                        </Typography>
                      )}
                    </Box>
                    {isScribe && (
                      <Chip
                        size="small"
                        label="Scribe"
                        sx={{
                          height: 18,
                          fontSize: '0.62rem',
                          fontWeight: 600,
                          bgcolor: alpha(theme.palette.primary.main, 0.14),
                          color: 'primary.main',
                          flexShrink: 0,
                          '& .MuiChip-label': { px: 0.7 }
                        }}
                      />
                    )}
                  </Box>
                );
              })}
            </Stack>
          )}
        </SectionCard>
      </Box>

      {/* Assign Scribe Dialog */}
      <Dialog
        open={scribeDialog}
        onClose={() => !assigningScribeId && setScribeDialog(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          variant: 'outlined',
          elevation: 0,
          sx: {
            borderRadius: 2.5,
            overflow: 'hidden',
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }
        }}
      >
        <DialogTitle
          component="div"
          sx={{
            px: 2.25,
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <PersonAddOutlined sx={{ fontSize: 19, color: 'primary.main' }} />
            <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Assign Scribe</Typography>
          </Stack>
          <IconButton
            size="small"
            disabled={Boolean(assigningScribeId)}
            onClick={() => setScribeDialog(false)}
            sx={{ p: 0.4 }}
          >
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 2 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mb: 1.5, fontSize: '0.76rem', lineHeight: 1.45 }}
          >
            Select an attendee to take meeting minutes. You will pause taking minutes until you remove the scribe.
          </Typography>

          <TextField
            fullWidth
            size="small"
            placeholder="Search attendee by name, ID, or role..."
            value={scribeSearch}
            onChange={(e) => setScribeSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ fontSize: 17, color: 'text.secondary' }} />
                </InputAdornment>
              ),
              endAdornment: scribeSearch ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setScribeSearch('')} sx={{ p: 0.3 }}>
                    <Close sx={{ fontSize: 15 }} />
                  </IconButton>
                </InputAdornment>
              ) : null
            }}
            sx={{
              mb: 1.5,
              '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.82rem' }
            }}
          />

          <Paper
            variant="outlined"
            sx={{
              borderRadius: 1.75,
              maxHeight: 280,
              overflowY: 'auto',
              borderColor: 'divider'
            }}
          >
            {filteredScribeCandidates.length === 0 ? (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', p: 3, textAlign: 'center', fontSize: '0.78rem' }}
              >
                No matching attendees found.
              </Typography>
            ) : (
              filteredScribeCandidates.map((att, idx) => {
                const u = att?.user || {};
                const uid = u._id;
                const isBusy = assigningScribeId === uid;

                return (
                  <Box
                    key={uid || idx}
                    onClick={() => uid && !assigningScribeId && handleApproveScribe(uid)}
                    sx={{
                      px: 1.5,
                      py: 1.1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1.25,
                      cursor: assigningScribeId ? 'default' : 'pointer',
                      borderBottom:
                        idx < filteredScribeCandidates.length - 1 ? '1px solid' : 'none',
                      borderColor: 'divider',
                      '&:hover': {
                        bgcolor: alpha(theme.palette.primary.main, isDark ? 0.1 : 0.05)
                      }
                    }}
                  >
                    <Stack direction="row" spacing={1.15} alignItems="center" sx={{ minWidth: 0 }}>
                      <Avatar
                        sx={{
                          width: 30,
                          height: 30,
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          bgcolor: alpha(theme.palette.primary.main, 0.14),
                          color: 'primary.main'
                        }}
                      >
                        {getInitials(u)}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.83rem', fontWeight: 600 }} noWrap>
                          {getFullName(u)}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontSize: '0.71rem', display: 'block' }}
                          noWrap
                        >
                          {u.facultyId || ''}
                          {u.role ? ` • ${u.role}` : ''}
                        </Typography>
                      </Box>
                    </Stack>

                    {isBusy ? (
                      <CircularProgress size={16} />
                    ) : (
                      <PersonAddOutlined sx={{ fontSize: 17, color: 'primary.main' }} />
                    )}
                  </Box>
                );
              })
            )}
          </Paper>
        </DialogContent>

        <DialogActions
          sx={{
            px: 2.25,
            py: 1.25,
            borderTop: '1px solid',
            borderColor: 'divider'
          }}
        >
          <Button
            size="small"
            variant="outlined"
            disabled={Boolean(assigningScribeId)}
            onClick={() => setScribeDialog(false)}
            sx={{
              px: 2,
              minHeight: 32,
              fontSize: '0.78rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirmation Dialog (Delete Minute / Remove Scribe / End Meeting) */}
      <Dialog
        open={Boolean(confirmDialog)}
        onClose={() => !confirmBusy && setConfirmDialog(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          variant: 'outlined',
          elevation: 0,
          sx: {
            borderRadius: 2.5,
            overflow: 'hidden',
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }
        }}
      >
        <DialogTitle
          component="div"
          sx={{
            px: 2.25,
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>
            {confirmDialog?.title}
          </Typography>
          <IconButton
            size="small"
            disabled={confirmBusy}
            onClick={() => setConfirmDialog(null)}
            sx={{ p: 0.4 }}
          >
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 2.25, py: 2 }}>
          <Typography sx={{ fontSize: '0.84rem' }}>{confirmDialog?.message}</Typography>
        </DialogContent>

        <DialogActions
          sx={{
            px: 2.25,
            py: 1.35,
            borderTop: '1px solid',
            borderColor: 'divider',
            gap: 1
          }}
        >
          <Button
            size="small"
            variant="outlined"
            disabled={confirmBusy}
            onClick={() => setConfirmDialog(null)}
            sx={{
              px: 1.75,
              minHeight: 33,
              fontSize: '0.79rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            color={confirmDialog?.color || 'error'}
            disabled={confirmBusy}
            onClick={handleConfirmAction}
            sx={{
              px: 2,
              minHeight: 33,
              minWidth: 104,
              fontSize: '0.79rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' }
            }}
          >
            {confirmBusy ? (
              <CircularProgress size={15} color="inherit" />
            ) : (
              confirmDialog?.confirmLabel
            )}
          </Button>
        </DialogActions>
      </Dialog>

      <style>
        {`
          @keyframes minutesPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.6; }
          }
        `}
      </style>
    </Box>
  );
}