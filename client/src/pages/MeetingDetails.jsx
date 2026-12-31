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
  VideocamOutlined,
  AutoAwesome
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

function AiSummaryCard({ title, summary, isClosed, onRegenerate, regenerating }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const hasContent = Boolean(
    summary?.overview ||
      summary?.discussionPoints?.length ||
      summary?.decisions?.length ||
      summary?.actionItems?.length ||
      summary?.pendingItems?.length ||
      summary?.conclusion
  );

  return (
    <Paper
      variant="outlined"
      sx={{
        mt: 2.25,
        p: 2.25,
        borderRadius: 2,
        borderColor: alpha(theme.palette.primary.main, 0.3),
        bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03)
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
        <Stack direction="row" spacing={0.8} alignItems="center">
          <AutoAwesome sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography sx={{ fontSize: '0.92rem', fontWeight: 700 }}>{title}</Typography>
          {summary?.model && (
            <Chip size="small" variant="outlined" label={summary.model} sx={{ height: 20, fontSize: '0.64rem' }} />
          )}
        </Stack>

        {onRegenerate && (
          <Button
            size="small"
            variant="outlined"
            disabled={regenerating}
            startIcon={regenerating ? <CircularProgress size={13} /> : <AutoAwesome sx={{ fontSize: '14px !important' }} />}
            onClick={onRegenerate}
            sx={{ minHeight: 28, fontSize: '0.73rem', textTransform: 'none' }}
          >
            {regenerating ? 'Summarizing...' : 'Generate / Refresh AI Summary'}
          </Button>
        )}
      </Stack>

      {!hasContent ? (
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
          {isClosed
            ? 'Click "Generate / Refresh AI Summary" to create the structured AI meeting minutes.'
            : 'The final AI summary for this tab will be generated automatically once the meeting is completed.'}
        </Typography>
      ) : (
        <Stack spacing={1.75}>
          {summary.overview && (
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 0.4 }}>1. Meeting Overview</Typography>
              <Typography sx={{ fontSize: '0.83rem', lineHeight: 1.55 }}>{summary.overview}</Typography>
            </Box>
          )}

          {summary.discussionPoints?.length > 0 && (
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 0.4 }}>2. Discussion Points</Typography>
              <Stack spacing={0.35}>
                {summary.discussionPoints.map((pt, i) => (
                  <Typography key={i} sx={{ fontSize: '0.82rem', lineHeight: 1.5 }}>• {pt}</Typography>
                ))}
              </Stack>
            </Box>
          )}

          {summary.decisions?.length > 0 && (
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 0.4 }}>3. Decisions Taken</Typography>
              <Stack spacing={0.35}>
                {summary.decisions.map((d, i) => (
                  <Typography key={i} sx={{ fontSize: '0.82rem', lineHeight: 1.5 }}>• {d}</Typography>
                ))}
              </Stack>
            </Box>
          )}

          {summary.actionItems?.length > 0 && (
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 0.6 }}>4. Action Items</Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1.5 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, fontSize: '0.74rem' }}>Responsible</TableCell>
                      <TableCell sx={{ fontWeight: 700, fontSize: '0.74rem' }}>Task</TableCell>
                      <TableCell sx={{ fontWeight: 700, fontSize: '0.74rem' }}>Deadline</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {summary.actionItems.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell sx={{ fontSize: '0.79rem', fontWeight: 600 }}>{item.responsible || 'Unassigned'}</TableCell>
                        <TableCell sx={{ fontSize: '0.79rem' }}>{item.task}</TableCell>
                        <TableCell sx={{ fontSize: '0.79rem' }}>{item.deadline || 'TBD'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {summary.pendingItems?.length > 0 && (
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 0.4 }}>5. Pending Items</Typography>
              <Stack spacing={0.35}>
                {summary.pendingItems.map((p, i) => (
                  <Typography key={i} sx={{ fontSize: '0.82rem', lineHeight: 1.5 }}>• {p}</Typography>
                ))}
              </Stack>
            </Box>
          )}

          {summary.conclusion && (
            <Box>
              <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, mb: 0.4 }}>6. Conclusion</Typography>
              <Typography sx={{ fontSize: '0.83rem', lineHeight: 1.55 }}>{summary.conclusion}</Typography>
            </Box>
          )}
        </Stack>
      )}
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
        <Typography sx={{ fontSize: '1.04rem', fontWeight: 700, lineHeight: 1.15, color: 'text.primary' }} noWrap>
          {value}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.71rem', display: 'block', lineHeight: 1.25 }} noWrap>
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
  const [transcript, setTranscript] = useState([]);
  const [aiSummaries, setAiSummaries] = useState({ status: 'idle' });
  const [regeneratingSummary, setRegeneratingSummary] = useState(false);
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

  const [scribeDialog, setScribeDialog] = useState(false);
  const [scribeSearch, setScribeSearch] = useState('');
  const [assigningScribeId, setAssigningScribeId] = useState(null);
  const [attendees, setAttendees] = useState([]);

  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [endDialogOpen, setEndDialogOpen] = useState(false);

  const lastUpdateRef = useRef(null);
  const pollingInterval = useRef(null);
  const heartbeatInterval = useRef(null);
  const isMeetingClosedRef = useRef(false);
  const endingMeetingRef = useRef(false);

  const isMeetingClosed = Boolean(
    meeting?.meetingEnded ||
      ['completed', 'cancelled', 'rejected'].includes(meeting?.status)
  );
  const isOfflineMeeting = meeting?.meetingMode === 'offline';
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
    setTimeout(() => setSuccess((prev) => (prev === msg ? '' : prev)), duration);
  }, []);

  const showError = useCallback((msg, duration = 5000) => {
    setError(msg);
    setTimeout(() => setError((prev) => (prev === msg ? '' : prev)), duration);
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
        if (data?.aiSummaries) setAiSummaries(data.aiSummaries);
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
        setTranscript(Array.isArray(data?.transcript) ? data.transcript : []);
        if (data?.aiSummaries) setAiSummaries(data.aiSummaries);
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

  const handleRegenerateSummaries = async () => {
    if (!meetingId || regeneratingSummary) return;
    setRegeneratingSummary(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/summarize`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to generate AI summaries');
      if (data.aiSummaries) setAiSummaries(data.aiSummaries);
      showSuccess('AI summaries updated for both Scribe Minutes and LiveKit Transcript.');
    } catch (err) {
      showError(err.message || 'Failed to generate AI summaries');
    } finally {
      setRegeneratingSummary(false);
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
            if (index >= 0) updated[index] = newMin;
            else updated.push(newMin);
          });
          return updated.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        });
      }

      if (Array.isArray(data.transcriptUpdates) && data.transcriptUpdates.length > 0) {
        setTranscript((prev) => {
          const updated = [...prev];
          data.transcriptUpdates.forEach((entry) => {
            const idx = updated.findIndex((t) => t._id === entry._id);
            if (idx >= 0) updated[idx] = entry;
            else updated.push(entry);
          });
          return updated;
        });
      }

      if (data.aiSummaries) {
        setAiSummaries(data.aiSummaries);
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
        }
      }

      if (data.timestamp) lastUpdateRef.current = data.timestamp;
    } catch (err) {
      console.error('Polling error:', err);
    }
  }, [meetingId, token, stopTimers, fetchMeeting, fetchAttendance]);

  useEffect(() => {
    isMeetingClosedRef.current = isMeetingClosed;
    if (isMeetingClosed) stopTimers();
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
    setTranscript([]);
    setAttendance([]);
    lastUpdateRef.current = null;
    isMeetingClosedRef.current = false;
    endingMeetingRef.current = false;
    stopTimers();

    fetchMeeting();
    fetchMinutes();
    fetchAttendance();
    return () => stopTimers();
  }, [meetingId, navigate, fetchMeeting, fetchMinutes, fetchAttendance, stopTimers]);

  useEffect(() => {
    if (!meetingId || !shouldPoll) return;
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
    if (!meetingId || !token || !shouldTrackAttendance) return;
    const sendHeartbeat = async () => {
      if (isMeetingClosedRef.current || endingMeetingRef.current) return;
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
    };
  }, [meetingId, token, shouldTrackAttendance, stopTimers, fetchMeeting, fetchAttendance]);

  useEffect(() => {
    if (!meeting || meeting.meetingStarted || meeting.status !== 'approved' || isMeetingClosed) {
      setCanStartMeeting(false);
      setTimeUntilStart('');
      return;
    }
    const checkStartTime = () => {
      const diff = new Date(meeting.meeting_datetime) - new Date();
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

  const handleStartMeeting = async () => {
    if (startingMeeting || isMeetingClosed) return;
    setStartingMeeting(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/${meetingId}/start`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to start meeting');

      setMeeting((prev) => (prev ? { ...prev, meetingStarted: true, liveCall: data.meeting?.liveCall } : prev));
      fetchMinutes();
      showSuccess(
        isOfflineMeeting
          ? 'Meeting started.'
          : `Meeting started and ringed ${data.ringedCount || 0} participant(s).`
      );
      if (!isOfflineMeeting) {
        await handleJoinCall(false);
      }
    } catch (err) {
      showError(err.message || 'Failed to start meeting');
    } finally {
      setStartingMeeting(false);
    }
  };

  const handleAddMinute = async () => {
    if (!newMinute.trim() || !meeting?.meetingStarted || isMeetingClosed || addingMinute) return;
    setAddingMinute(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: newMinute.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add minute');
      setNewMinute('');
      if (data.minute) setMinutes((prev) => [...prev, data.minute]);
      showSuccess('Scribe minute added.');
    } catch (err) {
      showError(err.message || 'Failed to add minute');
    } finally {
      setAddingMinute(false);
    }
  };

  const handleUpdateMinute = async () => {
    if (!editContent.trim() || !editingMinute?._id || savingEdit || isMeetingClosed) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/${editingMinute._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: editContent.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update minute');
      setMinutes((prev) => prev.map((m) => (m._id === editingMinute._id ? data.minute || m : m)));
      setEditingMinute(null);
      setEditContent('');
      showSuccess('Minute updated.');
    } catch (err) {
      showError(err.message || 'Failed to update minute');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmDialog || confirmBusy) return;
    setConfirmBusy(true);
    try {
      if (confirmDialog.type === 'delete_minute') {
        await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/${confirmDialog.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        setMinutes((prev) => prev.filter((m) => m._id !== confirmDialog.id));
        showSuccess('Minute deleted.');
      } else if (confirmDialog.type === 'remove_scribe') {
        await fetch(`${API_CONFIG.baseURL}/minutes/${meetingId}/scribe/remove`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
        setMeeting((prev) => (prev ? { ...prev, currentScribe: null } : prev));
        fetchMinutes();
        showSuccess('Scribe removed.');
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
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to approve scribe');
      setScribeDialog(false);
      setMeeting((prev) => (prev ? { ...prev, currentScribe: data.scribe } : prev));
      fetchMinutes();
      showSuccess(`${data.scribe.firstName} ${data.scribe.lastName} is now the scribe.`);
    } catch (err) {
      showError(err.message || 'Failed to approve scribe');
    } finally {
      setAssigningScribeId(null);
    }
  };

  const handleEndMeeting = async (completionData) => {
    endingMeetingRef.current = true;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/${meeting._id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(completionData || {})
      });
      if (res.ok) {
        const data = await res.json();
        isMeetingClosedRef.current = true;
        stopTimers();
        if (data.aiSummaries) setAiSummaries(data.aiSummaries);
        setMeeting((prev) => (prev ? { ...prev, meetingEnded: true, status: 'completed' } : prev));
        setAttendance((prev) => prev.map((a) => ({ ...a, isCurrentlyActive: false })));
        await Promise.all([fetchMeeting(), fetchMinutes(), fetchAttendance()]);
        showSuccess('Meeting completed and dual AI summaries generated.');
      }
    } finally {
      endingMeetingRef.current = false;
    }
  };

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
    return attendance.reduce((acc, a) => acc + (Number(a.attendancePercentage) || 0), 0) / attendance.length;
  }, [attendance]);

  const filteredScribeCandidates = useMemo(() => {
    const q = scribeSearch.trim().toLowerCase();
    if (!q) return attendees;
    return attendees.filter((att) => {
      const u = att.user || {};
      return `${u.firstName || ''} ${u.lastName || ''}`.toLowerCase().includes(q);
    });
  }, [attendees, scribeSearch]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress size={22} />
      </Box>
    );
  }

  if (!meeting) {
    return (
      <Box sx={{ maxWidth: 600, mx: 'auto', py: 6, textAlign: 'center' }}>
        <FolderOpen sx={{ fontSize: 38, color: 'text.disabled', mb: 1 }} />
        <Typography fontWeight={700}>Meeting not found</Typography>
        <Button size="small" variant="outlined" startIcon={<ArrowBack />} onClick={() => navigate('/')} sx={{ mt: 2 }}>
          Back to Home
        </Button>
      </Box>
    );
  }

  const approvalStatusMeta =
    meeting.status === 'approved'
      ? { label: 'Approved', color: theme.palette.success.main }
      : meeting.status === 'completed'
        ? { label: 'Completed', color: theme.palette.info.main }
        : { label: String(meeting.status || '').replace(/_/g, ' '), color: theme.palette.warning.main };

  const dateParts = getDateParts(meeting.meeting_datetime);
  const startTimeLabel = formatTime(meeting.meeting_datetime);
  const scribeName = meeting.currentScribe
    ? `${meeting.currentScribe.firstName || ''} ${meeting.currentScribe.lastName || ''}`.trim()
    : '';
  const trackBg = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)';

  return (
    <Box sx={{ maxWidth: 1280, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Header */}
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1.5} sx={{ mb: 2 }}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <IconButton size="small" onClick={() => navigate('/')} sx={{ border: '1px solid', borderColor: 'divider' }}>
            <ArrowBack fontSize="small" />
          </IconButton>
          <Box>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap">
              <Typography sx={{ fontSize: '1.15rem', fontWeight: 700 }}>{meeting.meeting_name}</Typography>
              <Chip
                size="small"
                icon={isOfflineMeeting ? <MeetingRoomOutlined sx={{ fontSize: '13px !important' }} /> : <VideocamOutlined sx={{ fontSize: '13px !important' }} />}
                label={isOfflineMeeting ? `Offline • ${meeting.venue?.name || 'Venue'}` : 'Online • LiveKit'}
                color={isOfflineMeeting ? 'default' : 'primary'}
                variant="outlined"
                sx={{ height: 22, fontSize: '0.68rem', fontWeight: 600 }}
              />
              {meeting.meetingid && (
                <Chip size="small" variant="outlined" icon={<VpnKeyOutlined sx={{ fontSize: '12px !important' }} />} label={`#${meeting.meetingid}`} sx={{ height: 20, fontSize: '0.66rem' }} />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {formatDateOnly(meeting.meeting_datetime)} • {startTimeLabel}
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={0.85} alignItems="center">
          {!isOfflineMeeting && meeting.status === 'approved' && !isMeetingClosed && (
            <Tooltip
              title={
                !meeting.meetingStarted
                  ? 'Waiting for the host to start the meeting'
                  : 'Join the live video call'
              }
            >
              <span>
                <Button
                  size="small"
                  variant="contained"
                  startIcon={
                    callLoading ? (
                      <CircularProgress size={14} color="inherit" />
                    ) : (
                      <VideocamOutlined />
                    )
                  }
                  disabled={!meeting.meetingStarted || callLoading}
                  onClick={() => handleJoinCall(false)}
                  sx={{ textTransform: 'none' }}
                >
                  {meeting.meetingStarted ? 'Join LiveKit Call' : 'Waiting for Host'}
                </Button>
              </span>
            </Tooltip>
          )}
          <Chip size="small" label={`${onlineCount} online`} variant="outlined" />
          <IconButton size="small" onClick={handleManualRefresh} disabled={refreshing} sx={{ border: '1px solid', borderColor: 'divider' }}>
            {refreshing ? <CircularProgress size={16} /> : <Refresh fontSize="small" />}
          </IconButton>
        </Stack>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>{success}</Alert>}

      {/* Host Controls */}
      {permissions.isCreator && (
        <Paper variant="outlined" sx={{ px: 2, py: 1.25, mb: 2, borderRadius: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            {!isMeetingClosed && !meeting.meetingStarted && meeting.status === 'approved' && (
              <Button size="small" variant="contained" color="success" startIcon={<PlayArrow />} disabled={!canStartMeeting || startingMeeting} onClick={handleStartMeeting}>
                {canStartMeeting ? (isOfflineMeeting ? 'Start Meeting' : 'Start Meeting & Ring All') : timeUntilStart || 'Waiting...'}
              </Button>
            )}
            {!isMeetingClosed && meeting.meetingStarted && (
              <Button size="small" variant="contained" color="error" startIcon={<Stop />} onClick={() => setEndDialogOpen(true)}>
                End &amp; Summarize
              </Button>
            )}
            {!isMeetingClosed && meeting.meetingStarted && (
              <Button size="small" variant="outlined" startIcon={<AssignmentOutlined />} onClick={() => setCreateTaskDialog(true)}>
                Create Tasks
              </Button>
            )}
            {!isMeetingClosed && permissions.canApproveScribe && (!meeting.currentScribe ? (
              <Button size="small" variant="outlined" startIcon={<PersonAddOutlined />} onClick={() => setScribeDialog(true)}>
                Assign Scribe
              </Button>
            ) : (
              <Button size="small" variant="outlined" color="warning" startIcon={<PersonRemoveOutlined />} onClick={() => setConfirmDialog({ type: 'remove_scribe', title: 'Remove Scribe', message: 'Remove the assigned scribe?', confirmLabel: 'Remove', color: 'warning' })}>
                Remove Scribe
              </Button>
            ))}
          </Stack>
          {scribeName && <Chip size="small" icon={<RecordVoiceOverOutlined sx={{ fontSize: '14px !important' }} />} label={`Scribe: ${scribeName}`} />}
        </Paper>
      )}

      {/* 4 Tabs: Details | Scribe Minutes (+ AI) | LiveKit Transcript (+ AI) | Attendance */}
      <Paper variant="outlined" sx={{ px: 1, borderRadius: 2 }}>
        <Tabs value={currentTab} onChange={(_, v) => setCurrentTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="Details" />
          <Tab label={`Scribe Minutes (${minutes.length})`} />
          <Tab label={`LiveKit Transcript & AI (${transcript.length})`} />
          <Tab label={`Attendance (${attendance.length})`} />
        </Tabs>
      </Paper>

      {/* Tab 0: Details */}
      <TabPanel value={currentTab} index={0}>
        <SectionCard icon={<DescriptionOutlined sx={{ fontSize: 18 }} />} title="Meeting Overview" action={<Chip size="small" label={approvalStatusMeta.label} />}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2 }}>
            <Box sx={{ width: 54, borderRadius: 1.5, border: '1px solid', borderColor: 'divider', textAlign: 'center', overflow: 'hidden' }}>
              <Box sx={{ bgcolor: 'primary.main', color: '#fff', fontSize: '0.62rem', fontWeight: 700, py: 0.2 }}>{dateParts.month}</Box>
              <Typography sx={{ fontSize: '1.25rem', fontWeight: 800, py: 0.4 }}>{dateParts.day}</Typography>
            </Box>
            <Box>
              <Typography fontWeight={700}>{startTimeLabel || 'Time TBA'} • {meeting.meeting_duration || 60} min</Typography>
              <Typography variant="caption" color="text.secondary">
                {isOfflineMeeting ? `Venue: ${meeting.venue?.name || 'TBA'}` : 'Online LiveKit Meeting (all participants ringed on start)'}
              </Typography>
            </Box>
          </Stack>
          <Typography sx={{ fontSize: '0.85rem', whiteSpace: 'pre-wrap' }}>
            {meeting.meeting_description || 'No description provided.'}
          </Typography>
        </SectionCard>
      </TabPanel>

      {/* Tab 1: Scribe Minutes + Scribe AI Summary */}
      <TabPanel value={currentTab} index={1}>
        <SectionCard icon={<EditOutlined sx={{ fontSize: 18 }} />} title="Scribe Minutes" subtitle="Points entered manually by the scribe/host">
          {minutes.length === 0 ? (
            <Typography variant="body2" color="text.secondary">No scribe minutes recorded yet.</Typography>
          ) : (
            <Stack spacing={1.1}>
              {minutes.map((m, idx) => (
                <Paper key={m._id} variant="outlined" sx={{ p: 1.5, borderRadius: 1.75 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                    <Typography variant="caption" fontWeight={700}>
                      #{idx + 1} • {m.createdBy?.firstName} {m.createdBy?.lastName} • {formatTime(m.createdAt)}
                    </Typography>
                    {permissions.canTakeMinutes && !isMeetingClosed && (
                      <Stack direction="row" spacing={0.25}>
                        <IconButton size="small" onClick={() => { setEditingMinute(m); setEditContent(m.content); }}>
                          <EditOutlined sx={{ fontSize: 15 }} />
                        </IconButton>
                        <IconButton size="small" color="error" onClick={() => setConfirmDialog({ type: 'delete_minute', id: m._id, title: 'Delete Minute', message: 'Delete this minute?', confirmLabel: 'Delete', color: 'error' })}>
                          <DeleteOutline sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Stack>
                    )}
                  </Stack>
                  {editingMinute?._id === m._id ? (
                    <Stack direction="row" spacing={1}>
                      <TextField fullWidth size="small" value={editContent} onChange={(e) => setEditContent(e.target.value)} />
                      <Button size="small" variant="contained" onClick={handleUpdateMinute} disabled={savingEdit}><Check /></Button>
                      <Button size="small" variant="outlined" onClick={() => setEditingMinute(null)}><Close /></Button>
                    </Stack>
                  ) : (
                    <Typography sx={{ fontSize: '0.85rem', whiteSpace: 'pre-wrap' }}>{m.content}</Typography>
                  )}
                </Paper>
              ))}
            </Stack>
          )}

          {permissions.canTakeMinutes && !isMeetingClosed && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 2 }}>
              <TextField
                fullWidth
                size="small"
                multiline
                maxRows={4}
                placeholder={
                  !meeting.meetingStarted
                    ? 'Start meeting to add minutes...'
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
              />
              <Button variant="contained" size="small" startIcon={<Send />} onClick={handleAddMinute} disabled={!newMinute.trim() || !meeting.meetingStarted || addingMinute}>
                Add
              </Button>
            </Stack>
          )}

          <AiSummaryCard
            title="Final AI Summary — Scribe Minutes"
            summary={aiSummaries?.scribeSummary}
            isClosed={isMeetingClosed}
            onRegenerate={handleRegenerateSummaries}
            regenerating={regeneratingSummary}
          />
        </SectionCard>
      </TabPanel>

      {/* Tab 2: LiveKit Speech-to-Text Points + Transcript AI Summary */}
      <TabPanel value={currentTab} index={2}>
        <SectionCard icon={<RecordVoiceOverOutlined sx={{ fontSize: 18 }} />} title="LiveKit Speech-to-Text Points" subtitle="Spoken points captured live during the online meeting call">
          {transcript.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No speech-to-text transcript points recorded yet.
            </Typography>
          ) : (
            <Stack spacing={1}>
              {transcript.map((entry, idx) => (
                <Paper key={entry._id} variant="outlined" sx={{ p: 1.35, borderRadius: 1.75 }}>
                  <Typography variant="caption" fontWeight={700} color="primary.main">
                    #{idx + 1} • {entry.speakerName || 'Participant'} • {formatTime(entry.createdAt)}
                  </Typography>
                  <Typography sx={{ fontSize: '0.84rem', mt: 0.35 }}>{entry.content}</Typography>
                </Paper>
              ))}
            </Stack>
          )}

          <AiSummaryCard
            title="Final AI Summary — LiveKit Speech-to-Text"
            summary={aiSummaries?.transcriptSummary}
            isClosed={isMeetingClosed}
            onRegenerate={handleRegenerateSummaries}
            regenerating={regeneratingSummary}
          />
        </SectionCard>
      </TabPanel>

      {/* Tab 3: Attendance */}
      <TabPanel value={currentTab} index={3}>
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
            <StatCard icon={<PeopleOutline sx={{ fontSize: 18 }} />} label="Tracked" value={attendance.length} accentColor={theme.palette.primary.main} />
            <StatCard icon={<FiberManualRecord sx={{ fontSize: 12 }} />} label="Online Now" value={onlineCount} accentColor={theme.palette.success.main} />
            <StatCard icon={<CheckCircleOutline sx={{ fontSize: 18 }} />} label="Avg. Attendance" value={`${avgAttendance.toFixed(1)}%`} accentColor={theme.palette.info.main} />
          </Box>
          <SectionCard icon={<GroupOutlined sx={{ fontSize: 18 }} />} title="Attendance">
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Participant</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Time</TableCell>
                    <TableCell>Attendance %</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {attendance.map((att, i) => {
                    const pct = Math.min(100, Math.max(0, Number(att.attendancePercentage) || 0));
                    return (
                      <TableRow key={att._id || i}>
                        <TableCell>{att.user?.firstName} {att.user?.lastName}</TableCell>
                        <TableCell>{!isMeetingClosed && att.isCurrentlyActive ? 'Online' : 'Offline'}</TableCell>
                        <TableCell>{formatDuration(att.totalDuration || 0)}</TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <LinearProgress variant="determinate" value={pct} sx={{ flex: 1, height: 6, borderRadius: 3, bgcolor: trackBg }} />
                            <Typography variant="caption">{pct.toFixed(1)}%</Typography>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </SectionCard>
        </Stack>
      </TabPanel>

      {/* Assign Scribe Dialog */}
      <Dialog open={scribeDialog} onClose={() => setScribeDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Assign Scribe</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            size="small"
            placeholder="Search attendee..."
            value={scribeSearch}
            onChange={(e) => setScribeSearch(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
            sx={{ mb: 1.5 }}
          />
          {filteredScribeCandidates.map((att) => {
            const u = att.user || {};
            return (
              <Box key={u._id} onClick={() => handleApproveScribe(u._id)} sx={{ p: 1, borderRadius: 1, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', '&:hover': { bgcolor: 'action.hover' } }}>
                <Typography variant="body2">{u.firstName} {u.lastName}</Typography>
                {assigningScribeId === u._id ? <CircularProgress size={16} /> : <PersonAddOutlined fontSize="small" />}
              </Box>
            );
          })}
        </DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => setScribeDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Dialog */}
      <Dialog open={Boolean(confirmDialog)} onClose={() => setConfirmDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{confirmDialog?.title}</DialogTitle>
        <DialogContent><Typography variant="body2">{confirmDialog?.message}</Typography></DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => setConfirmDialog(null)}>Cancel</Button>
          <Button size="small" variant="contained" color={confirmDialog?.color || 'error'} onClick={handleConfirmAction} disabled={confirmBusy}>
            {confirmDialog?.confirmLabel}
          </Button>
        </DialogActions>
      </Dialog>

      <EndMeetingDialog
        open={endDialogOpen}
        onClose={() => setEndDialogOpen(false)}
        onEnd={handleEndMeeting}
        onCreateFollowup={() => navigate(`/create-meeting?followup=${meeting._id}`)}
        meetingName={meeting.meeting_name}
      />

      <CreateTaskDialog
        open={createTaskDialog}
        onClose={() => setCreateTaskDialog(false)}
        meeting={meeting}
        minutes={minutes}
        onSuccess={() => {
          setCreateTaskDialog(false);
          showSuccess('Tasks created.');
        }}
      />
    </Box>
  );
}