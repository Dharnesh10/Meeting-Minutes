// client/src/pages/MeetingDetails.jsx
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
  Tabs,
  Tab,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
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
  FiberManualRecord,
  MeetingRoomOutlined,
  BusinessOutlined,
  Schedule,
  AssignmentOutlined,
  CallSplit,
  VpnKeyOutlined,
  FormatListBulleted,
  GroupOutlined,
  DescriptionOutlined,
  RecordVoiceOverOutlined,
  CheckCircleOutline,
  Refresh,
  FolderOpen,
  Search,
  EventNote,
  PeopleOutline,
  VideocamOutlined
} from '@mui/icons-material';
import EndMeetingDialog from '../components/EndMeetingDialog';
import CreateTaskDialog from '../components/CreateTaskDialog';
import API_CONFIG from '../config/api';
import { useCall } from '../context/CallContext';

function TabPanel({ children, value, index, ...other }) {
  if (value !== index) return null;
  return (
    <Box role="tabpanel" sx={{ pt: 2.25 }} {...other}>
      {children}
    </Box>
  );
}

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

function getDateParts(dt) {
  if (!dt) return { month: '—', day: '—', weekday: '' };
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return { month: '—', day: '—', weekday: '' };
  return {
    month: d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
    day: String(d.getDate()).padStart(2, '0'),
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase()
  };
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

function formatDuration(seconds = 0) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  return `${mins}m ${secs}s`;
}

function formatCountdown(diffMs) {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `Starts in ${hrs}h ${mins}m`;
  if (mins > 0) return `Starts in ${mins}m ${secs}s`;
  return `Starts in ${secs}s`;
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
        borderColor: 'divider'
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

function StatCard({ icon, label, value, accentColor }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        px: 1.65,
        py: 1.25,
        borderRadius: 2,
        bgcolor: 'background.paper',
        borderColor: 'divider',
        display: 'flex',
        alignItems: 'center',
        gap: 1.15,
        minWidth: 0
      }}
    >
      <Box
        sx={{
          width: 32,
          height: 32,
          borderRadius: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: alpha(accentColor, 0.12),
          color: accentColor,
          flexShrink: 0
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{ fontSize: '1.04rem', fontWeight: 700, lineHeight: 1.15, color: 'text.primary' }}
          noWrap
        >
          {value}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontSize: '0.71rem', display: 'block', lineHeight: 1.25 }}
          noWrap
        >
          {label}
        </Typography>
      </Box>
    </Paper>
  );
}

export default function MeetingDetails() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const meetingId = searchParams.get('id');

  const { startCall, loading: callLoading } = useCall();

  const currentUserId = useMemo(() => getCurrentUserId(), []);
  const token = localStorage.getItem('token');

  const [currentTab, setCurrentTab] = useState(0);
  const [meeting, setMeeting] = useState(null);
  const [minutes, setMinutes] = useState([]);
  const [attendance, setAttendance] = useState([]);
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
  const [createTaskDialog, setCreateTaskDialog] = useState(false);
  const [canStartMeeting, setCanStartMeeting] = useState(false);
  const [timeUntilStart, setTimeUntilStart] = useState('');
  const [startingMeeting, setStartingMeeting] = useState(false);

  // Scribe dialog
  const [scribeDialog, setScribeDialog] = useState(false);
  const [scribeSearch, setScribeSearch] = useState('');
  const [assigningScribeId, setAssigningScribeId] = useState(null);
  const [attendees, setAttendees] = useState([]);

  // Confirmation dialog (replaces window.confirm)
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // End meeting dialog
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  // Real-time polling & lifecycle refs
  const lastUpdateRef = useRef(null);
  const pollingInterval = useRef(null);
  const heartbeatInterval = useRef(null);
  const isMeetingClosedRef = useRef(false);
  const endingMeetingRef = useRef(false);

  const isMeetingClosed = Boolean(
    meeting?.meetingEnded ||
      ['completed', 'cancelled', 'rejected'].includes(meeting?.status)
  );
  const shouldPoll = Boolean(meeting?._id && !isMeetingClosed);
  const shouldTrackAttendance = Boolean(
    meeting?._id && meeting?.meetingStarted && !isMeetingClosed
  );

  const stopTimers = useCallback(() => {
    if (heartbeatInterval.current) {
      clearInterval(heartbeatInterval.current);
      heartbeatInterval.current = null;
    }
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

  const fetchMeeting = useCallback(async () => {
    if (!meetingId || !token) return;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setMeeting(data);
        setAttendees(Array.isArray(data?.attendees) ? data.attendees : []);
      } else {
        setMeeting(null);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to load meeting');
    } finally {
      setLoading(false);
    }
  }, [meetingId, token]);

  const fetchMinutes = useCallback(async () => {
    if (!meetingId || !token) return;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        setMinutes(Array.isArray(data?.minutes) ? data.minutes : []);
        setPermissions(data?.permissions || {});
        lastUpdateRef.current = new Date().toISOString();
      }
    } catch (err) {
      console.error(err);
    }
  }, [meetingId, token]);

  const fetchAttendance = useCallback(async () => {
    if (!meetingId || !token) return;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/attendance/${meetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        setAttendance(Array.isArray(data?.attendance) ? data.attendance : []);
      }
    } catch (err) {
      console.error(err);
    }
  }, [meetingId, token]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([fetchMeeting(), fetchMinutes(), fetchAttendance()]);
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

      if (res.ok) {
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
          if (endedNow && !isMeetingClosedRef.current) {
            isMeetingClosedRef.current = true;
            stopTimers();
            setMeeting((prev) =>
              prev
                ? {
                    ...prev,
                    currentScribe: data.meetingState.currentScribe,
                    meetingStarted: data.meetingState.meetingStarted,
                    meetingEnded: true,
                    status: 'completed'
                  }
                : prev
            );
            setAttendance((prev) => prev.map((a) => ({ ...a, isCurrentlyActive: false })));
            fetchMeeting();
            fetchAttendance();
          } else {
            setMeeting((prev) =>
              prev
                ? {
                    ...prev,
                    currentScribe: data.meetingState.currentScribe,
                    meetingStarted: data.meetingState.meetingStarted,
                    meetingEnded: data.meetingState.meetingEnded
                  }
                : prev
            );
          }
        }

        if (data.timestamp) {
          lastUpdateRef.current = data.timestamp;
        }
      }
    } catch (err) {
      console.error('Polling error:', err);
    }
  }, [meetingId, token, stopTimers, fetchMeeting, fetchAttendance]);

  useEffect(() => {
    isMeetingClosedRef.current = isMeetingClosed;
    if (isMeetingClosed) {
      stopTimers();
    }
  }, [isMeetingClosed, stopTimers]);

  useEffect(() => {
    if (!meetingId) {
      navigate('/');
      return;
    }

    setLoading(true);
    setCurrentTab(0);
    setMeeting(null);
    setMinutes([]);
    setAttendance([]);
    setEditingMinute(null);
    setEditContent('');
    lastUpdateRef.current = null;
    isMeetingClosedRef.current = false;
    endingMeetingRef.current = false;
    stopTimers();

    fetchMeeting();
    fetchMinutes();
    fetchAttendance();

    return () => {
      stopTimers();
    };
  }, [meetingId, navigate, fetchMeeting, fetchMinutes, fetchAttendance, stopTimers]);

  useEffect(() => {
    if (!meetingId || !shouldPoll) {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
        pollingInterval.current = null;
      }
      return;
    }

    pollingInterval.current = setInterval(() => {
      if (isMeetingClosedRef.current) {
        stopTimers();
        return;
      }
      pollForUpdates();
      fetchAttendance();
    }, 2000);

    return () => {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
        pollingInterval.current = null;
      }
    };
  }, [meetingId, shouldPoll, pollForUpdates, fetchAttendance, stopTimers]);

  useEffect(() => {
    if (!meetingId || !token || !shouldTrackAttendance) {
      if (heartbeatInterval.current) {
        clearInterval(heartbeatInterval.current);
        heartbeatInterval.current = null;
      }
      return;
    }

    const sendHeartbeat = async () => {
      if (isMeetingClosedRef.current || endingMeetingRef.current) {
        if (heartbeatInterval.current) {
          clearInterval(heartbeatInterval.current);
          heartbeatInterval.current = null;
        }
        return;
      }

      try {
        const res = await fetch(`${API_CONFIG.baseURL}/attendance/${meetingId}/heartbeat`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });

        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.stopped) {
            isMeetingClosedRef.current = true;
            stopTimers();
            fetchMeeting();
            fetchAttendance();
          }
        }
      } catch (err) {
        console.error('Heartbeat error:', err);
      }
    };

    sendHeartbeat();
    heartbeatInterval.current = setInterval(sendHeartbeat, 5000);

    return () => {
      if (heartbeatInterval.current) {
        clearInterval(heartbeatInterval.current);
        heartbeatInterval.current = null;
      }
      if (!isMeetingClosedRef.current && !endingMeetingRef.current) {
        try {
          fetch(`${API_CONFIG.baseURL}/attendance/${meetingId}/leave`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            keepalive: true
          });
        } catch (err) {
          console.error('Leave error:', err);
        }
      }
    };
  }, [meetingId, token, shouldTrackAttendance, stopTimers, fetchMeeting, fetchAttendance]);

  useEffect(() => {
    if (!meeting || meeting.meetingStarted || meeting.status !== 'approved' || isMeetingClosed) {
      setCanStartMeeting(false);
      setTimeUntilStart('');
      return;
    }

    const checkStartTime = () => {
      const now = new Date();
      const meetingStart = new Date(meeting.meeting_datetime);
      const diff = meetingStart - now;

      if (diff <= 0) {
        setCanStartMeeting(true);
        setTimeUntilStart('');
      } else {
        setCanStartMeeting(false);
        setTimeUntilStart(formatCountdown(diff));
      }
    };

    checkStartTime();
    const interval = setInterval(checkStartTime, 1000);
    return () => clearInterval(interval);
  }, [meeting, isMeetingClosed]);

  const handleJoinCall = async (audioOnly = false) => {
    if (!meeting?._id || callLoading) return;
    try {
      await startCall({
        roomId: meeting._id,
        roomType: 'meeting',
        title: meeting.meeting_name || 'Meeting Room',
        audioOnly,
        isOwner: Boolean(permissions.isCreator)
      });
    } catch (err) {
      showError(err?.message || 'Unable to start call room.');
    }
  };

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
      message:
        'Remove the assigned scribe? You will take over as the scribe for this meeting.',
      confirmLabel: 'Remove Scribe',
      color: 'warning'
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
      showSuccess(`${data.scribe.firstName} ${data.scribe.lastName} is now the scribe.`);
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
      fetchMeeting();
      fetchMinutes();
      showSuccess('Meeting started.');
    } catch (err) {
      showError(err.message || 'Failed to start meeting');
    } finally {
      setStartingMeeting(false);
    }
  };

  const handleEndMeeting = async (completionData) => {
    endingMeetingRef.current = true;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meeting._id}/end`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });

      if (res.ok) {
        isMeetingClosedRef.current = true;
        stopTimers();

        if (completionData) {
          await fetch(`${API_CONFIG.baseURL}/meetings/${meeting._id}/complete`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(completionData)
          });
        }

        setMeeting((prev) =>
          prev ? { ...prev, meetingEnded: true, status: 'completed' } : prev
        );
        setAttendance((prev) => prev.map((a) => ({ ...a, isCurrentlyActive: false })));

        await Promise.all([fetchMeeting(), fetchMinutes(), fetchAttendance()]);
        showSuccess('Meeting ended successfully.');
      } else {
        const data = await res.json().catch(() => ({}));
        showError(data.message || 'Failed to end meeting');
      }
    } catch (err) {
      console.error('End meeting error:', err);
      showError('Failed to end meeting');
    } finally {
      endingMeetingRef.current = false;
    }
  };

  const handleCreateFollowup = () => {
    navigate(`/create-meeting?followup=${meeting._id}`);
  };

  const getStatusMeta = useCallback(
    (status) => {
      switch (status) {
        case 'approved':
          return { label: 'Approved', color: theme.palette.success.main };
        case 'pending_approval':
          return { label: 'Pending Approval', color: theme.palette.warning.main };
        case 'completed':
          return { label: 'Completed', color: theme.palette.info.main };
        case 'rejected':
          return { label: 'Rejected', color: theme.palette.error.main };
        case 'cancelled':
          return { label: 'Cancelled', color: '#64748b' };
        default:
          return {
            label: status ? String(status).replace(/_/g, ' ') : 'Scheduled',
            color: '#64748b'
          };
      }
    },
    [
      theme.palette.success.main,
      theme.palette.warning.main,
      theme.palette.info.main,
      theme.palette.error.main
    ]
  );

  const getPriorityMeta = useCallback(
    (priority) => {
      switch (String(priority || '').toLowerCase()) {
        case 'urgent':
          return { label: 'Urgent', color: theme.palette.error.main };
        case 'high':
          return { label: 'High', color: theme.palette.warning.main };
        case 'low':
          return { label: 'Low', color: '#64748b' };
        default:
          return { label: 'Medium', color: theme.palette.info.main };
      }
    },
    [theme.palette.error.main, theme.palette.warning.main, theme.palette.info.main]
  );

  const onlineUserIds = useMemo(() => {
    const set = new Set();
    if (isMeetingClosed) return set;
    for (const att of attendance) {
      if (att?.isCurrentlyActive) {
        const uid = String(att.user?._id || att.user || '');
        if (uid) set.add(uid);
      }
    }
    return set;
  }, [attendance, isMeetingClosed]);

  const onlineCount = onlineUserIds.size;

  const avgAttendance = useMemo(() => {
    if (!attendance.length) return 0;
    const sum = attendance.reduce((acc, a) => acc + (Number(a.attendancePercentage) || 0), 0);
    return sum / attendance.length;
  }, [attendance]);

  const filteredScribeCandidates = useMemo(() => {
    const q = scribeSearch.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter((att) => {
      const u = att.user || {};
      const fullName = `${u.firstName || ''} ${u.lastName || ''}`.toLowerCase();
      return (
        fullName.includes(q) ||
        String(u.facultyId || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q)
      );
    });
  }, [attendees, scribeSearch]);

  const trackBg = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)';

  const renderTabLabel = (text, count, accentColor) => (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <span>{text}</span>
      {typeof count === 'number' && (
        <Box
          component="span"
          sx={{
            px: 0.75,
            py: 0.08,
            minWidth: 20,
            borderRadius: 10,
            fontSize: '0.67rem',
            fontWeight: 700,
            lineHeight: 1.5,
            textAlign: 'center',
            bgcolor: accentColor
              ? alpha(accentColor, 0.15)
              : isDark
                ? 'rgba(255,255,255,0.1)'
                : 'rgba(15,23,42,0.08)',
            color: accentColor || 'text.secondary'
          }}
        >
          {count}
        </Box>
      )}
    </Stack>
  );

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
          Loading meeting details...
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
            The meeting may have been deleted or you do not have access to view it.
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
        ? { label: 'Ended', color: '#64748b', pulse: false }
        : { label: 'Not Started', color: theme.palette.warning.main, pulse: false };

  const approvalStatusMeta = getStatusMeta(meeting.status);
  const priorityMeta = getPriorityMeta(meeting.priority);
  const dateParts = getDateParts(meeting.meeting_datetime);
  const startTimeLabel = formatTime(meeting.meeting_datetime);
  const endDate =
    meeting.meeting_datetime && meeting.meeting_duration
      ? new Date(
          new Date(meeting.meeting_datetime).getTime() + meeting.meeting_duration * 60000
        )
      : null;
  const endTimeLabel = endDate ? formatTime(endDate) : '';
  const hostName =
    `${meeting.createdBy?.firstName || ''} ${meeting.createdBy?.lastName || ''}`.trim() ||
    'Unknown Organizer';
  const scribeName = meeting.currentScribe
    ? `${meeting.currentScribe.firstName || ''} ${meeting.currentScribe.lastName || ''}`.trim()
    : '';
  const showHostBar = Boolean(permissions.isCreator && (!isMeetingClosed || scribeName));
  const showRelated =
    Boolean(meeting?.parentMeeting) ||
    (Array.isArray(meeting?.followupMeetings) && meeting.followupMeetings.length > 0);
  const totalAgendaMinutes = Array.isArray(meeting.agenda)
    ? meeting.agenda.reduce((sum, item) => sum + (Number(item.duration) || 0), 0)
    : 0;

  return (
    <Box sx={{ maxWidth: 1280, mx: 'auto', pb: 4, minWidth: 0 }}>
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
                sx={{ fontSize: { xs: '1.05rem', sm: '1.18rem' }, fontWeight: 700, lineHeight: 1.25 }}
                noWrap
              >
                {meeting.meeting_name}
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
              {formatDateOnly(meeting.meeting_datetime)} • {startTimeLabel}
              {endTimeLabel ? ` – ${endTimeLabel}` : ''}
              {meeting.venue?.name ? ` • ${meeting.venue.name}` : ''}
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
          {meeting.status === 'approved' && !isMeetingClosed && (
            <Button
              size="small"
              variant="contained"
              startIcon={
                callLoading ? (
                  <CircularProgress size={14} color="inherit" />
                ) : (
                  <VideocamOutlined sx={{ fontSize: '16px !important' }} />
                )
              }
              disabled={callLoading}
              onClick={() => handleJoinCall(false)}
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
              Join Video Call
            </Button>
          )}

          <Chip
            size="small"
            icon={
              <FiberManualRecord
                sx={{
                  fontSize: '9px !important',
                  color: `${onlineCount > 0 ? theme.palette.success.main : '#64748b'} !important`,
                  animation: onlineCount > 0 ? 'meetingPulse 1.8s infinite' : 'none'
                }}
              />
            }
            label={`${onlineCount} online`}
            variant="outlined"
            sx={{
              height: 26,
              fontSize: '0.72rem',
              fontWeight: 600,
              borderColor:
                onlineCount > 0 ? alpha(theme.palette.success.main, 0.35) : 'divider',
              bgcolor:
                onlineCount > 0
                  ? alpha(theme.palette.success.main, isDark ? 0.12 : 0.06)
                  : 'background.paper',
              color: onlineCount > 0 ? theme.palette.success.main : 'text.secondary'
            }}
          />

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
              animation: meetingStateMeta.pulse ? 'meetingPulse 2s infinite' : 'none'
            }}
          />

          <Tooltip title="Refresh details">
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
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.25
          }}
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

              {!meeting.meetingStarted && meeting.status === 'approved' && (
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  startIcon={
                    startingMeeting ? (
                      <CircularProgress size={14} color="inherit" />
                    ) : (
                      <PlayArrow sx={{ fontSize: '16px !important' }} />
                    )
                  }
                  onClick={handleStartMeeting}
                  disabled={!canStartMeeting || startingMeeting}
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
                  {canStartMeeting ? 'Start Meeting' : timeUntilStart || 'Waiting...'}
                </Button>
              )}

              {meeting.meetingStarted && (
                <Button
                  size="small"
                  variant="contained"
                  color="error"
                  startIcon={<Stop sx={{ fontSize: '16px !important' }} />}
                  onClick={() => setEndDialogOpen(true)}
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

              {permissions.isCreator && meeting.status === 'approved' && meeting.meetingStarted && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AssignmentOutlined sx={{ fontSize: '15px !important' }} />}
                  onClick={() => setCreateTaskDialog(true)}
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
                  Create Tasks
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
        </Paper>
      )}

      {/* Navigation Tabs */}
      <Paper
        variant="outlined"
        sx={{
          px: 1,
          borderRadius: 2,
          bgcolor: 'background.paper',
          borderColor: 'divider'
        }}
      >
        <Tabs
          value={currentTab}
          onChange={(_, v) => setCurrentTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 44,
            '& .MuiTab-root': {
              minHeight: 44,
              py: 0.75,
              px: 1.75,
              fontSize: '0.82rem',
              fontWeight: 600,
              textTransform: 'none'
            }
          }}
        >
          <Tab label="Details" />
          <Tab label={renderTabLabel('Minutes', minutes.length)} />
          <Tab
            label={renderTabLabel(
              'Attendance',
              attendance.length,
              onlineCount > 0 ? theme.palette.success.main : undefined
            )}
          />
        </Tabs>
      </Paper>

      {/* Tab 0: Details */}
      <TabPanel value={currentTab} index={0}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.45fr 1fr' },
            gap: 2,
            alignItems: 'start'
          }}
        >
          <Stack spacing={2}>
            <SectionCard
              icon={<DescriptionOutlined sx={{ fontSize: 18 }} />}
              title="Meeting Overview"
              subtitle="Description, schedule window, and metadata"
              action={
                <Chip
                  size="small"
                  label={approvalStatusMeta.label}
                  sx={{
                    height: 22,
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    bgcolor: alpha(approvalStatusMeta.color, 0.13),
                    color: approvalStatusMeta.color,
                    border: '1px solid',
                    borderColor: alpha(approvalStatusMeta.color, 0.3)
                  }}
                />
              }
            >
              <Box
                sx={{
                  p: 1.5,
                  mb: 2,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: alpha(meetingStateMeta.color, isDark ? 0.3 : 0.22),
                  bgcolor: alpha(meetingStateMeta.color, isDark ? 0.08 : 0.035),
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5
                }}
              >
                <Box
                  sx={{
                    width: 56,
                    flexShrink: 0,
                    borderRadius: 1.5,
                    overflow: 'hidden',
                    border: '1px solid',
                    borderColor: alpha(meetingStateMeta.color, isDark ? 0.4 : 0.3),
                    bgcolor: 'background.paper',
                    textAlign: 'center'
                  }}
                >
                  <Box
                    sx={{
                      py: 0.25,
                      bgcolor: meetingStateMeta.color,
                      color: theme.palette.getContrastText(meetingStateMeta.color),
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      letterSpacing: '0.08em'
                    }}
                  >
                    {dateParts.month}
                  </Box>
                  <Box sx={{ py: 0.6 }}>
                    <Typography sx={{ fontSize: '1.3rem', fontWeight: 800, lineHeight: 1.05 }}>
                      {dateParts.day}
                    </Typography>
                    <Typography
                      sx={{
                        fontSize: '0.58rem',
                        fontWeight: 600,
                        letterSpacing: '0.06em',
                        color: 'text.secondary',
                        mt: 0.15
                      }}
                    >
                      {dateParts.weekday}
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.94rem', fontWeight: 700 }} noWrap>
                    {startTimeLabel || 'Time TBA'}
                    {endTimeLabel ? ` – ${endTimeLabel}` : ''}
                  </Typography>
                  <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Schedule sx={{ fontSize: 14, color: 'text.secondary' }} />
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
                        {meeting.meeting_duration || 0} min
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
                      <MeetingRoomOutlined sx={{ fontSize: 14, color: 'text.secondary' }} />
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontSize: '0.76rem' }}
                        noWrap
                      >
                        {meeting.venue?.name || 'Venue TBA'}
                        {meeting.venue?.code ? ` (${meeting.venue.code})` : ''}
                      </Typography>
                    </Stack>
                  </Stack>
                </Box>
              </Box>

              <Box sx={{ mb: 2 }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: '0.72rem', fontWeight: 600, display: 'block', mb: 0.5 }}
                >
                  Description
                </Typography>
                <Typography
                  sx={{
                    fontSize: '0.84rem',
                    lineHeight: 1.55,
                    color: meeting.meeting_description ? 'text.primary' : 'text.secondary',
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {meeting.meeting_description || 'No description provided for this meeting.'}
                </Typography>
              </Box>

              <Divider sx={{ mb: 1.75 }} />

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' },
                  gap: 1.5
                }}
              >
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.45 }}
                  >
                    Meeting Type
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={
                      meeting.meetingType ? meeting.meetingType.replace(/-/g, ' ') : 'Internal'
                    }
                    sx={{
                      height: 22,
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      textTransform: 'capitalize',
                      borderColor: 'divider'
                    }}
                  />
                </Box>

                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.45 }}
                  >
                    Priority
                  </Typography>
                  <Box
                    sx={{
                      px: 1,
                      height: 22,
                      borderRadius: 4,
                      border: '1px solid',
                      borderColor: alpha(priorityMeta.color, 0.35),
                      bgcolor: alpha(priorityMeta.color, 0.1),
                      color: priorityMeta.color,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.55,
                      fontSize: '0.7rem',
                      fontWeight: 600
                    }}
                  >
                    <Box
                      sx={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        bgcolor: priorityMeta.color
                      }}
                    />
                    {priorityMeta.label}
                  </Box>
                </Box>

                <Box sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.45 }}
                  >
                    Departments
                  </Typography>
                  {Array.isArray(meeting.departments) && meeting.departments.length > 0 ? (
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      {meeting.departments.map((dept) => (
                        <Chip
                          key={dept._id}
                          size="small"
                          variant="outlined"
                          icon={<BusinessOutlined sx={{ fontSize: '12px !important' }} />}
                          label={dept.code || dept.name}
                          sx={{ height: 22, fontSize: '0.69rem', borderColor: 'divider' }}
                        />
                      ))}
                    </Stack>
                  ) : (
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
                      —
                    </Typography>
                  )}
                </Box>
              </Box>
            </SectionCard>

            {Array.isArray(meeting.agenda) && meeting.agenda.length > 0 && (
              <SectionCard
                icon={<FormatListBulleted sx={{ fontSize: 18 }} />}
                title="Agenda"
                subtitle={`${meeting.agenda.length} talking point${
                  meeting.agenda.length !== 1 ? 's' : ''
                }`}
                action={
                  totalAgendaMinutes > 0 ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${totalAgendaMinutes} min total`}
                      sx={{ height: 22, fontSize: '0.69rem', borderColor: 'divider' }}
                    />
                  ) : null
                }
              >
                <Stack spacing={1.1}>
                  {meeting.agenda.map((item, idx) => (
                    <Paper
                      key={idx}
                      variant="outlined"
                      sx={{
                        p: 1.35,
                        borderRadius: 1.75,
                        bgcolor: 'transparent',
                        borderColor: 'divider',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1.25
                      }}
                    >
                      <Box
                        sx={{
                          width: 26,
                          height: 26,
                          borderRadius: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          bgcolor: alpha(theme.palette.primary.main, 0.12),
                          color: 'primary.main',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          flexShrink: 0,
                          mt: 0.1
                        }}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.84rem', fontWeight: 600 }}>
                          {item.title}
                        </Typography>
                        {item.description && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontSize: '0.75rem', display: 'block', mt: 0.2 }}
                          >
                            {item.description}
                          </Typography>
                        )}
                      </Box>
                      {item.duration ? (
                        <Chip
                          size="small"
                          label={`${item.duration} min`}
                          variant="outlined"
                          sx={{
                            height: 21,
                            fontSize: '0.67rem',
                            borderColor: 'divider',
                            flexShrink: 0
                          }}
                        />
                      ) : null}
                    </Paper>
                  ))}
                </Stack>
              </SectionCard>
            )}
          </Stack>

          <Stack spacing={2}>
            <SectionCard
              icon={<RecordVoiceOverOutlined sx={{ fontSize: 18 }} />}
              title="Organizer & Scribe"
              subtitle="Meeting host and designated note-taker"
            >
              <Stack spacing={1.5}>
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.65 }}
                  >
                    Host
                  </Typography>
                  <Stack direction="row" spacing={1.15} alignItems="center">
                    <Avatar
                      sx={{
                        width: 34,
                        height: 34,
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        bgcolor: 'primary.main',
                        color: '#fff'
                      }}
                    >
                      {hostName.charAt(0).toUpperCase()}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }} noWrap>
                        {hostName}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontSize: '0.72rem', display: 'block' }}
                        noWrap
                      >
                        {meeting.createdBy?.facultyId || ''}
                        {meeting.createdBy?.role ? ` • ${meeting.createdBy.role}` : ''}
                      </Typography>
                    </Box>
                  </Stack>
                </Box>

                <Divider />

                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.65 }}
                  >
                    Current Scribe
                  </Typography>
                  {meeting.currentScribe ? (
                    <Stack direction="row" spacing={1.15} alignItems="center">
                      <Avatar
                        sx={{
                          width: 32,
                          height: 32,
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          bgcolor: alpha(theme.palette.primary.main, 0.14),
                          color: 'primary.main'
                        }}
                      >
                        {scribeName.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.83rem', fontWeight: 600 }} noWrap>
                          {scribeName}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontSize: '0.72rem', display: 'block' }}
                          noWrap
                        >
                          {meeting.currentScribe.facultyId || 'Assigned Scribe'}
                        </Typography>
                      </Box>
                    </Stack>
                  ) : (
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.77rem' }}>
                      Host is currently taking minutes (no separate scribe assigned).
                    </Typography>
                  )}
                </Box>
              </Stack>
            </SectionCard>

            <SectionCard
              icon={<GroupOutlined sx={{ fontSize: 18 }} />}
              title="Attendees"
              subtitle={`${attendees.length} invited • ${onlineCount} online now`}
            >
              {attendees.length === 0 ? (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
                  No individual attendees listed.
                </Typography>
              ) : (
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                  {attendees.map((att, idx) => {
                    const u = att.user || {};
                    const uid = String(u._id || att.user || idx);
                    const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'User';
                    const isOnline = onlineUserIds.has(uid);

                    return (
                      <Tooltip
                        key={uid}
                        title={`${fullName}${u.facultyId ? ` (${u.facultyId})` : ''} • ${
                          isOnline ? 'Online' : 'Offline'
                        }`}
                      >
                        <Chip
                          size="small"
                          variant="outlined"
                          avatar={
                            <Avatar
                              sx={{
                                width: 22,
                                height: 22,
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                bgcolor: isOnline
                                  ? alpha(theme.palette.success.main, 0.16)
                                  : alpha(theme.palette.primary.main, 0.12),
                                color: isOnline ? theme.palette.success.main : 'primary.main'
                              }}
                            >
                              {fullName.charAt(0).toUpperCase()}
                            </Avatar>
                          }
                          label={
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <span>{fullName}</span>
                              {isOnline && (
                                <Box
                                  component="span"
                                  sx={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    bgcolor: theme.palette.success.main
                                  }}
                                />
                              )}
                            </Stack>
                          }
                          sx={{
                            height: 28,
                            fontSize: '0.75rem',
                            borderColor: isOnline
                              ? alpha(theme.palette.success.main, 0.35)
                              : 'divider',
                            bgcolor: 'transparent'
                          }}
                        />
                      </Tooltip>
                    );
                  })}
                </Stack>
              )}
            </SectionCard>
          </Stack>
        </Box>
      </TabPanel>

      {/* Tab 1: Minutes */}
      <TabPanel value={currentTab} index={1}>
        <SectionCard
          icon={<EditOutlined sx={{ fontSize: 18 }} />}
          title="Meeting Minutes"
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
                      ? 'This meeting has closed with no minutes recorded.'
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
                const authorName =
                  `${author.firstName || ''} ${author.lastName || ''}`.trim() || 'Participant';
                const initials =
                  `${author.firstName?.[0] || ''}${author.lastName?.[0] || ''}`.toUpperCase() ||
                  'U';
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
                      borderLeftColor: isMine ? theme.palette.primary.main : undefined
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="flex-start"
                      spacing={1}
                    >
                      <Stack direction="row" spacing={1.15} alignItems="center" sx={{ minWidth: 0 }}>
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
                          {initials}
                        </Avatar>

                        <Box sx={{ minWidth: 0 }}>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }} noWrap>
                              {authorName}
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
                              sx={{ fontSize: '0.7rem' }}
                            >
                              • {formatTime(minute.createdAt)}
                            </Typography>
                          </Stack>
                        </Box>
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

          {permissions.canTakeMinutes && !isMeetingClosed && (
            <Box sx={{ mt: 2.25 }}>
              <Divider sx={{ mb: 2 }} />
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
                      : 'Type a minute and press Enter (Shift+Enter for new line)...'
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
            </Box>
          )}

          {!permissions.canTakeMinutes && !isMeetingClosed && (
            <Alert
              severity="info"
              sx={{ mt: 2, borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
            >
              Only the host{meeting.currentScribe ? ' or assigned scribe' : ''} can record minutes.
            </Alert>
          )}

          {isMeetingClosed && (
            <Alert
              severity="warning"
              sx={{ mt: 2, borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
            >
              This meeting has ended. No further minutes can be added or edited.
            </Alert>
          )}
        </SectionCard>
      </TabPanel>

      {/* Tab 2: Attendance */}
      <TabPanel value={currentTab} index={2}>
        <Stack spacing={2}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: 1.5
            }}
          >
            <StatCard
              icon={<PeopleOutline sx={{ fontSize: 18 }} />}
              label="Total Tracked"
              value={attendance.length}
              accentColor={theme.palette.primary.main}
            />
            <StatCard
              icon={<FiberManualRecord sx={{ fontSize: 12 }} />}
              label="Online Now"
              value={onlineCount}
              accentColor={theme.palette.success.main}
            />
            <StatCard
              icon={<CheckCircleOutline sx={{ fontSize: 18 }} />}
              label="Avg. Attendance"
              value={`${avgAttendance.toFixed(1)}%`}
              accentColor={theme.palette.info.main}
            />
          </Box>

          <SectionCard
            icon={<GroupOutlined sx={{ fontSize: 18 }} />}
            title="Attendance Tracking"
            subtitle={
              isMeetingClosed
                ? 'Final attendance report (tracking stopped)'
                : 'Live presence tracking — updates every 2 seconds'
            }
          >
            {attendance.length === 0 ? (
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
                <PeopleOutline sx={{ fontSize: 34, color: 'text.disabled', mb: 0.75 }} />
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, mb: 0.35 }}>
                  No attendance data yet
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
                  {isMeetingClosed
                    ? 'No participant activity was recorded for this meeting.'
                    : 'Participants will appear here automatically once the meeting starts.'}
                </Typography>
              </Box>
            ) : (
              <TableContainer
                component={Paper}
                variant="outlined"
                sx={{
                  borderRadius: 1.75,
                  borderColor: 'divider',
                  overflowX: 'auto'
                }}
              >
                <Table size="small" sx={{ minWidth: 580 }}>
                  <TableHead>
                    <TableRow
                      sx={{
                        bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03)
                      }}
                    >
                      <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}>
                        Participant
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}>
                        Status
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}>
                        Time in Meeting
                      </TableCell>
                      <TableCell
                        sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25, minWidth: 160 }}
                      >
                        Attendance %
                      </TableCell>
                      <TableCell
                        align="right"
                        sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}
                      >
                        Sessions
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {attendance.map((att, idx) => {
                      const u = att.user || {};
                      const uid = String(u._id || att.user || idx);
                      const fullName =
                        `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Participant';
                      const initials =
                        `${u.firstName?.[0] || ''}${u.lastName?.[0] || ''}`.toUpperCase() || 'U';
                      const pct = Math.min(
                        100,
                        Math.max(0, Number(att.attendancePercentage) || 0)
                      );

                      return (
                        <TableRow
                          key={uid}
                          sx={{
                            '&:last-child td': { borderBottom: 0 },
                            '&:hover': {
                              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.06 : 0.025)
                            }
                          }}
                        >
                          <TableCell sx={{ py: 1.25 }}>
                            <Stack direction="row" spacing={1.1} alignItems="center">
                              <Avatar
                                sx={{
                                  width: 28,
                                  height: 28,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  bgcolor: alpha(theme.palette.primary.main, 0.14),
                                  color: 'primary.main'
                                }}
                              >
                                {initials}
                              </Avatar>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }} noWrap>
                                  {fullName}
                                </Typography>
                                {u.facultyId && (
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ fontSize: '0.7rem', display: 'block' }}
                                  >
                                    {u.facultyId}
                                  </Typography>
                                )}
                              </Box>
                            </Stack>
                          </TableCell>

                          <TableCell sx={{ py: 1.25 }}>
                            {!isMeetingClosed && att.isCurrentlyActive ? (
                              <Chip
                                label="Online"
                                size="small"
                                icon={
                                  <FiberManualRecord
                                    sx={{
                                      fontSize: '8px !important',
                                      color: `${theme.palette.success.main} !important`
                                    }}
                                  />
                                }
                                sx={{
                                  height: 21,
                                  fontSize: '0.67rem',
                                  fontWeight: 600,
                                  bgcolor: alpha(theme.palette.success.main, 0.13),
                                  color: theme.palette.success.main,
                                  border: '1px solid',
                                  borderColor: alpha(theme.palette.success.main, 0.3)
                                }}
                              />
                            ) : (
                              <Chip
                                label="Offline"
                                size="small"
                                variant="outlined"
                                sx={{
                                  height: 21,
                                  fontSize: '0.67rem',
                                  borderColor: 'divider',
                                  color: 'text.secondary'
                                }}
                              />
                            )}
                          </TableCell>

                          <TableCell sx={{ py: 1.25, fontSize: '0.8rem' }}>
                            {formatDuration(att.totalDuration || 0)}
                          </TableCell>

                          <TableCell sx={{ py: 1.25 }}>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <LinearProgress
                                variant="determinate"
                                value={pct}
                                sx={{
                                  flex: 1,
                                  height: 6,
                                  borderRadius: 3,
                                  bgcolor: trackBg,
                                  '& .MuiLinearProgress-bar': {
                                    borderRadius: 3,
                                    bgcolor:
                                      pct >= 75
                                        ? theme.palette.success.main
                                        : pct >= 40
                                          ? theme.palette.warning.main
                                          : theme.palette.primary.main
                                  }
                                }}
                              />
                              <Typography
                                variant="caption"
                                sx={{
                                  fontSize: '0.73rem',
                                  fontWeight: 600,
                                  minWidth: 40,
                                  textAlign: 'right'
                                }}
                              >
                                {pct.toFixed(1)}%
                              </Typography>
                            </Stack>
                          </TableCell>

                          <TableCell align="right" sx={{ py: 1.25 }}>
                            <Chip
                              size="small"
                              variant="outlined"
                              label={`${att.sessions?.length || 0}`}
                              sx={{ height: 20, fontSize: '0.68rem', borderColor: 'divider' }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </SectionCard>
        </Stack>
      </TabPanel>

      {/* Related Meetings Section */}
      {showRelated && (
        <Box sx={{ mt: 2.5 }}>
          <SectionCard
            icon={<CallSplit sx={{ fontSize: 18 }} />}
            title="Related Meetings"
            subtitle="Linked parent and follow-up meeting chain"
          >
            <Stack spacing={1.75}>
              {meeting?.parentMeeting && (
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.7 }}
                  >
                    Parent Meeting
                  </Typography>
                  <Chip
                    label={meeting.parentMeeting.meeting_name}
                    icon={<CallSplit sx={{ fontSize: '14px !important' }} />}
                    onClick={() => navigate(`/meeting-details?id=${meeting.parentMeeting._id}`)}
                    variant="outlined"
                    sx={{
                      height: 28,
                      fontSize: '0.76rem',
                      fontWeight: 500,
                      borderColor: 'divider',
                      cursor: 'pointer',
                      '&:hover': { borderColor: 'primary.main', color: 'primary.main' }
                    }}
                  />
                </Box>
              )}

              {Array.isArray(meeting?.followupMeetings) && meeting.followupMeetings.length > 0 && (
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.7 }}
                  >
                    Follow-up Meetings ({meeting.followupMeetings.length})
                  </Typography>
                  <Stack direction="row" spacing={0.85} flexWrap="wrap" useFlexGap>
                    {meeting.followupMeetings.map((fm) => {
                      const fmMeta = getStatusMeta(fm.status);
                      return (
                        <Chip
                          key={fm._id}
                          icon={<CallSplit sx={{ fontSize: '14px !important' }} />}
                          label={`${fm.meeting_name} • ${fmMeta.label}`}
                          onClick={() => navigate(`/meeting-details?id=${fm._id}`)}
                          sx={{
                            height: 28,
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            bgcolor: alpha(fmMeta.color, 0.12),
                            color: fmMeta.color,
                            border: '1px solid',
                            borderColor: alpha(fmMeta.color, 0.3),
                            '& .MuiChip-icon': { color: fmMeta.color },
                            '&:hover': {
                              bgcolor: alpha(fmMeta.color, 0.18)
                            }
                          }}
                        />
                      );
                    })}
                  </Stack>
                </Box>
              )}
            </Stack>
          </SectionCard>
        </Box>
      )}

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
                const u = att.user || {};
                const uid = u._id;
                const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'User';
                const initials =
                  `${u.firstName?.[0] || ''}${u.lastName?.[0] || ''}`.toUpperCase() || 'U';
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
                        {initials}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.83rem', fontWeight: 600 }} noWrap>
                          {fullName}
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

      {/* Confirm Action Dialog */}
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
              minWidth: 96,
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

      {/* End Meeting Dialog */}
      <EndMeetingDialog
        open={endDialogOpen}
        onClose={() => setEndDialogOpen(false)}
        onEnd={handleEndMeeting}
        onCreateFollowup={handleCreateFollowup}
        meetingName={meeting?.meeting_name}
      />

      {/* Create Task Dialog */}
      <CreateTaskDialog
        open={createTaskDialog}
        onClose={() => setCreateTaskDialog(false)}
        meeting={meeting}
        minutes={minutes}
        onSuccess={() => {
          setCreateTaskDialog(false);
          showSuccess('Task created successfully.');
        }}
      />

      <style>
        {`
          @keyframes meetingPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.6; }
          }
        `}
      </style>
    </Box>
  );
}