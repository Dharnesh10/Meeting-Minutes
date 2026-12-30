// client/src/pages/PendingApprovals.jsx
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  Stack,
  Button,
  Chip,
  IconButton,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Divider,
  Tooltip,
  Avatar,
  CircularProgress
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  CheckCircleOutline,
  CancelOutlined,
  Schedule,
  MeetingRoomOutlined,
  ArrowBack,
  BusinessOutlined,
  PendingActions,
  Refresh,
  Close,
  VisibilityOutlined,
  CallSplit,
  VpnKeyOutlined,
  PersonOutline,
  GroupOutlined,
  PriorityHigh,
  DateRangeOutlined
} from '@mui/icons-material';
import API_CONFIG from '../config/api';

const PRIORITY_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' }
];

function StatCard({ icon, label, value, accentColor }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        px: 1.75,
        py: 1.35,
        borderRadius: 2,
        bgcolor: 'background.paper',
        borderColor: 'divider',
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        minWidth: 0
      }}
    >
      <Box
        sx={{
          width: 34,
          height: 34,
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
          sx={{
            fontSize: '1.08rem',
            fontWeight: 700,
            lineHeight: 1.15,
            color: 'text.primary'
          }}
          noWrap
        >
          {value}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontSize: '0.72rem', display: 'block', lineHeight: 1.25 }}
          noWrap
        >
          {label}
        </Typography>
      </Box>
    </Paper>
  );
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

function formatTime(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function getTimingBadge(dt) {
  if (!dt) return null;
  const start = new Date(dt);
  if (Number.isNaN(start.getTime())) return null;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const diffDays = Math.round((startOfTarget - startOfToday) / 86400000);

  if (diffDays === 0) return { label: 'Today', tone: 'active' };
  if (diffDays === 1) return { label: 'Tomorrow', tone: 'active' };
  if (diffDays > 1 && diffDays <= 7) return { label: `In ${diffDays}d`, tone: 'upcoming' };
  if (diffDays < 0) {
    return {
      label: diffDays === -1 ? 'Yesterday' : `${Math.abs(diffDays)}d ago`,
      tone: 'neutral'
    };
  }
  return { label: 'Upcoming', tone: 'upcoming' };
}

function isWithinNext7Days(dt) {
  if (!dt) return false;
  const start = new Date(dt);
  if (Number.isNaN(start.getTime())) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endWindow = new Date(startOfToday.getTime() + 7 * 86400000);
  return start >= startOfToday && start < endWindow;
}

export default function PendingApprovals() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');

  const [approvalDialog, setApprovalDialog] = useState({
    open: false,
    meeting: null,
    action: ''
  });
  const [approvalComments, setApprovalComments] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const token = localStorage.getItem('token');

  const showSuccess = useCallback((msg) => {
    setSuccess(msg);
    setTimeout(() => {
      setSuccess((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }, []);

  const fetchPendingMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_CONFIG.baseURL}/meetings?role=pending_approval&status=pending_approval`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setMeetings(Array.isArray(data) ? data : []);
        setError('');
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Failed to fetch pending approvals');
      }
    } catch (err) {
      console.error('[PendingApprovals] Fetch error:', err);
      setError('Connection error while loading approvals.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPendingMeetings();
  }, [fetchPendingMeetings]);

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

  const getTimingChipColors = (tone) => {
    switch (tone) {
      case 'active':
        return {
          color: theme.palette.primary.main,
          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.16 : 0.1),
          borderColor: alpha(theme.palette.primary.main, 0.32)
        };
      case 'upcoming':
        return {
          color: theme.palette.info.main,
          bgcolor: alpha(theme.palette.info.main, isDark ? 0.14 : 0.1),
          borderColor: alpha(theme.palette.info.main, 0.3)
        };
      default:
        return {
          color: theme.palette.text.secondary,
          bgcolor: 'background.paper',
          borderColor: theme.palette.divider
        };
    }
  };

  const summary = useMemo(() => {
    let urgentOrHigh = 0;
    let thisWeek = 0;
    for (const m of meetings) {
      const p = String(m.priority || '').toLowerCase();
      if (p === 'urgent' || p === 'high') urgentOrHigh += 1;
      if (isWithinNext7Days(m.meeting_datetime)) thisWeek += 1;
    }
    return {
      total: meetings.length,
      urgentOrHigh,
      thisWeek
    };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    if (priorityFilter === 'all') return meetings;
    return meetings.filter(
      (m) => String(m.priority || 'medium').toLowerCase() === priorityFilter
    );
  }, [meetings, priorityFilter]);

  const openDialog = (meeting, action) => {
    setApprovalDialog({ open: true, meeting, action });
    setApprovalComments('');
    setRejectionReason('');
    setDialogError('');
  };

  const closeDialog = () => {
    if (actionBusy) return;
    setApprovalDialog({ open: false, meeting: null, action: '' });
    setDialogError('');
  };

  const handleAction = async () => {
    const targetMeeting = approvalDialog.meeting;
    if (!targetMeeting?._id || actionBusy) return;

    const isApprove = approvalDialog.action === 'approve';
    const endpoint = isApprove ? 'approve' : 'reject';
    const body = isApprove
      ? { comments: approvalComments.trim() }
      : { reason: rejectionReason.trim() };

    if (!isApprove && !rejectionReason.trim()) {
      setDialogError('A rejection reason is required.');
      return;
    }

    setActionBusy(true);
    setDialogError('');
    try {
      const res = await fetch(
        `${API_CONFIG.baseURL}/meetings/${targetMeeting._id}/${endpoint}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(body)
        }
      );

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return;
      }

      if (res.ok) {
        setMeetings((prev) => prev.filter((m) => m._id !== targetMeeting._id));
        setApprovalDialog({ open: false, meeting: null, action: '' });
        setApprovalComments('');
        setRejectionReason('');
        setError('');
        showSuccess(
          isApprove
            ? `"${targetMeeting.meeting_name}" approved.`
            : `"${targetMeeting.meeting_name}" rejected.`
        );
      } else {
        const data = await res.json().catch(() => ({}));
        setDialogError(data.message || 'Action failed. Please try again.');
      }
    } catch (err) {
      console.error('[PendingApprovals] Action error:', err);
      setDialogError('Network error. Please check your connection.');
    } finally {
      setActionBusy(false);
    }
  };

  const pendingCount = meetings.length;
  const pendingAccent = pendingCount > 0 ? theme.palette.warning.main : '#64748b';
  const isApproveDialog = approvalDialog.action === 'approve';
  const dialogAccent = isApproveDialog ? theme.palette.success.main : theme.palette.error.main;

  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Page Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        flexWrap="wrap"
        gap={1.5}
        sx={{ mb: 2.25 }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Tooltip title="Back">
            <IconButton
              size="small"
              onClick={() => navigate(-1)}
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
            <PendingActions sx={{ fontSize: 20 }} />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                Approvals Queue
              </Typography>
              <Chip
                size="small"
                label={`${pendingCount} Pending`}
                sx={{
                  height: 21,
                  fontSize: '0.67rem',
                  fontWeight: 600,
                  bgcolor: alpha(pendingAccent, 0.14),
                  color: pendingCount > 0 ? theme.palette.warning.main : 'text.secondary',
                  border: '1px solid',
                  borderColor: alpha(pendingAccent, 0.32),
                  '& .MuiChip-label': { px: 0.9 }
                }}
              />
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.78rem', display: 'block', mt: 0.15 }}
            >
              Review and approve or reject meetings awaiting your decision.
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Refresh approvals">
          <span>
            <IconButton
              size="small"
              onClick={fetchPendingMeetings}
              disabled={loading}
              sx={{
                width: 34,
                height: 34,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.5,
                bgcolor: 'background.paper',
                color: 'text.primary',
                '&:hover': { bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06) }
              }}
            >
              <Refresh sx={{ fontSize: 18 }} />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>

      {/* Summary Strip */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
          gap: 1.5,
          mb: 2
        }}
      >
        <StatCard
          icon={<PendingActions sx={{ fontSize: 18 }} />}
          label="Pending Requests"
          value={summary.total}
          accentColor={theme.palette.warning.main}
        />
        <StatCard
          icon={<PriorityHigh sx={{ fontSize: 18 }} />}
          label="Urgent / High"
          value={summary.urgentOrHigh}
          accentColor={theme.palette.error.main}
        />
        <StatCard
          icon={<DateRangeOutlined sx={{ fontSize: 18 }} />}
          label="Next 7 Days"
          value={summary.thisWeek}
          accentColor={theme.palette.info.main}
        />
      </Box>

      {/* Quick Priority Filters */}
      {meetings.length > 0 && (
        <Paper
          variant="outlined"
          sx={{
            px: 1.5,
            py: 1.1,
            mb: 2.25,
            borderRadius: 2,
            bgcolor: 'background.paper',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1
          }}
        >
          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            sx={{
              overflowX: 'auto',
              maxWidth: '100%',
              flexWrap: { xs: 'nowrap', sm: 'wrap' },
              pb: { xs: 0.25, sm: 0 }
            }}
          >
            {PRIORITY_FILTERS.map((opt) => {
              const isActive = priorityFilter === opt.value;
              return (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  size="small"
                  clickable
                  onClick={() => setPriorityFilter(opt.value)}
                  color={isActive ? 'primary' : 'default'}
                  variant={isActive ? 'filled' : 'outlined'}
                  sx={{
                    height: 26,
                    fontSize: '0.74rem',
                    fontWeight: isActive ? 600 : 500,
                    borderColor: isActive ? undefined : 'divider',
                    flexShrink: 0
                  }}
                />
              );
            })}
          </Stack>

          {priorityFilter !== 'all' && (
            <Button
              size="small"
              onClick={() => setPriorityFilter('all')}
              sx={{
                px: 1,
                py: 0.25,
                minHeight: 24,
                minWidth: 'auto',
                fontSize: '0.73rem',
                fontWeight: 600,
                textTransform: 'none'
              }}
            >
              Show all
            </Button>
          )}
        </Paper>
      )}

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

      {/* Content */}
      {loading ? (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 1.5,
            py: 8
          }}
        >
          <CircularProgress size={22} />
          <Typography sx={{ fontSize: '0.86rem', color: 'text.secondary' }}>
            Loading pending requests...
          </Typography>
        </Box>
      ) : meetings.length === 0 ? (
        <Box
          sx={{
            py: 6,
            px: 3,
            borderRadius: 2.5,
            border: '1px dashed',
            borderColor: 'divider',
            bgcolor: 'transparent',
            textAlign: 'center'
          }}
        >
          <CheckCircleOutline
            sx={{ fontSize: 40, color: theme.palette.success.main, mb: 1 }}
          />
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700, mb: 0.4 }}>
            All caught up!
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.79rem' }}>
            There are no meetings currently awaiting your approval.
          </Typography>
        </Box>
      ) : filteredMeetings.length === 0 ? (
        <Box
          sx={{
            py: 5,
            px: 3,
            borderRadius: 2.5,
            border: '1px dashed',
            borderColor: 'divider',
            bgcolor: 'transparent',
            textAlign: 'center'
          }}
        >
          <Typography sx={{ fontSize: '0.9rem', fontWeight: 600, mb: 0.4 }}>
            No {priorityFilter} priority requests
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.78rem', display: 'block', mb: 1.75 }}
          >
            Try switching back to see all {meetings.length} pending request
            {meetings.length !== 1 ? 's' : ''}.
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setPriorityFilter('all')}
            sx={{
              px: 2,
              minHeight: 32,
              fontSize: '0.78rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Show All Pending
          </Button>
        </Box>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              md: 'repeat(2, minmax(0, 1fr))'
            },
            gap: 2
          }}
        >
          {filteredMeetings.map((meeting) => {
            const priorityMeta = getPriorityMeta(meeting.priority);
            const dateParts = getDateParts(meeting.meeting_datetime);
            const timingBadge = getTimingBadge(meeting.meeting_datetime);
            const timingColors = timingBadge ? getTimingChipColors(timingBadge.tone) : null;
            const startTimeLabel = formatTime(meeting.meeting_datetime);
            const endDate =
              meeting.meeting_datetime && meeting.meeting_duration
                ? new Date(
                    new Date(meeting.meeting_datetime).getTime() +
                      meeting.meeting_duration * 60000
                  )
                : null;
            const endTimeLabel = endDate ? formatTime(endDate) : '';
            const requesterName =
              `${meeting.createdBy?.firstName || ''} ${
                meeting.createdBy?.lastName || ''
              }`.trim() || 'Unknown Requester';
            const attendeeCount = Array.isArray(meeting.attendees)
              ? meeting.attendees.length
              : 0;

            return (
              <Paper
                key={meeting._id}
                variant="outlined"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: 2.5,
                  overflow: 'hidden',
                  bgcolor: 'background.paper',
                  borderColor: 'divider',
                  transition: 'border-color 0.18s ease',
                  '&:hover': {
                    borderColor: alpha(theme.palette.warning.main, 0.55)
                  }
                }}
              >
                {/* Top Metadata Band */}
                <Box
                  sx={{
                    px: 1.75,
                    py: 1,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    bgcolor: alpha(theme.palette.warning.main, isDark ? 0.1 : 0.045),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1
                  }}
                >
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                    <Chip
                      size="small"
                      label="Approval Pending"
                      sx={{
                        height: 22,
                        fontSize: '0.67rem',
                        fontWeight: 600,
                        bgcolor: alpha(theme.palette.warning.main, 0.14),
                        color: theme.palette.warning.main,
                        border: '1px solid',
                        borderColor: alpha(theme.palette.warning.main, 0.32),
                        '& .MuiChip-label': { px: 0.9 }
                      }}
                    />
                    {meeting.meetingid && (
                      <Chip
                        size="small"
                        variant="outlined"
                        icon={<VpnKeyOutlined sx={{ fontSize: '11px !important' }} />}
                        label={`#${meeting.meetingid}`}
                        sx={{
                          height: 21,
                          fontSize: '0.65rem',
                          fontWeight: 500,
                          borderColor: 'divider',
                          color: 'text.secondary',
                          bgcolor: 'background.paper',
                          '& .MuiChip-label': { px: 0.65 },
                          '& .MuiChip-icon': { ml: 0.5, mr: -0.25, color: 'text.secondary' }
                        }}
                      />
                    )}
                  </Stack>

                  <Box
                    sx={{
                      px: 0.9,
                      height: 22,
                      borderRadius: 4,
                      border: '1px solid',
                      borderColor: alpha(priorityMeta.color, 0.35),
                      bgcolor: alpha(priorityMeta.color, 0.1),
                      color: priorityMeta.color,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      fontSize: '0.66rem',
                      fontWeight: 600,
                      flexShrink: 0
                    }}
                  >
                    <Box
                      sx={{
                        width: 5,
                        height: 5,
                        borderRadius: '50%',
                        bgcolor: priorityMeta.color
                      }}
                    />
                    {priorityMeta.label}
                  </Box>
                </Box>

                {/* Schedule Hero Block */}
                <Box sx={{ px: 1.75, pt: 1.6 }}>
                  <Box
                    sx={{
                      p: 1.35,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: alpha(theme.palette.warning.main, isDark ? 0.28 : 0.2),
                      bgcolor: alpha(theme.palette.warning.main, isDark ? 0.08 : 0.035),
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5
                    }}
                  >
                    {/* Calendar Date Tile */}
                    <Box
                      sx={{
                        width: 56,
                        flexShrink: 0,
                        borderRadius: 1.5,
                        overflow: 'hidden',
                        border: '1px solid',
                        borderColor: alpha(theme.palette.warning.main, isDark ? 0.42 : 0.32),
                        bgcolor: 'background.paper',
                        textAlign: 'center'
                      }}
                    >
                      <Box
                        sx={{
                          py: 0.25,
                          bgcolor: theme.palette.warning.main,
                          color: theme.palette.getContrastText(theme.palette.warning.main),
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          lineHeight: 1.25
                        }}
                      >
                        {dateParts.month}
                      </Box>
                      <Box sx={{ py: 0.6, px: 0.5 }}>
                        <Typography
                          sx={{
                            fontSize: '1.3rem',
                            fontWeight: 800,
                            lineHeight: 1.05,
                            color: 'text.primary'
                          }}
                        >
                          {dateParts.day}
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: '0.59rem',
                            fontWeight: 600,
                            letterSpacing: '0.06em',
                            color: 'text.secondary',
                            mt: 0.15,
                            lineHeight: 1.1
                          }}
                        >
                          {dateParts.weekday}
                        </Typography>
                      </Box>
                    </Box>

                    {/* Time Window, Duration & Venue */}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack
                        direction="row"
                        spacing={0.6}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                        sx={{ mb: 0.55 }}
                      >
                        {timingBadge && timingColors && (
                          <Chip
                            size="small"
                            label={timingBadge.label}
                            sx={{
                              height: 19,
                              fontSize: '0.64rem',
                              fontWeight: 600,
                              border: '1px solid',
                              borderColor: timingColors.borderColor,
                              bgcolor: timingColors.bgcolor,
                              color: timingColors.color,
                              '& .MuiChip-label': { px: 0.75 }
                            }}
                          />
                        )}
                        {meeting.meeting_duration ? (
                          <Chip
                            size="small"
                            icon={<Schedule sx={{ fontSize: '11px !important' }} />}
                            label={`${meeting.meeting_duration} min`}
                            sx={{
                              height: 19,
                              fontSize: '0.64rem',
                              fontWeight: 500,
                              bgcolor: 'background.paper',
                              border: '1px solid',
                              borderColor: 'divider',
                              color: 'text.secondary',
                              '& .MuiChip-label': { px: 0.65 },
                              '& .MuiChip-icon': { ml: 0.5, mr: -0.25, color: 'text.secondary' }
                            }}
                          />
                        ) : null}
                      </Stack>

                      <Typography
                        sx={{
                          fontSize: '0.92rem',
                          fontWeight: 700,
                          lineHeight: 1.25,
                          color: 'text.primary'
                        }}
                        noWrap
                      >
                        {startTimeLabel || 'Time TBA'}
                        {endTimeLabel ? ` – ${endTimeLabel}` : ''}
                      </Typography>

                      <Stack
                        direction="row"
                        spacing={0.55}
                        alignItems="center"
                        sx={{ mt: 0.4, minWidth: 0 }}
                      >
                        <MeetingRoomOutlined
                          sx={{ fontSize: 14, color: 'text.secondary', flexShrink: 0 }}
                        />
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontSize: '0.75rem', fontWeight: 500 }}
                          noWrap
                        >
                          {meeting.venue?.name || 'Venue TBA'}
                          {meeting.venue?.code ? ` (${meeting.venue.code})` : ''}
                        </Typography>
                      </Stack>
                    </Box>
                  </Box>
                </Box>

                {/* Card Body */}
                <Box
                  sx={{
                    p: 1.75,
                    pt: 1.45,
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    minWidth: 0
                  }}
                >
                  {/* Type & Follow-up Tags */}
                  <Stack
                    direction="row"
                    spacing={0.6}
                    alignItems="center"
                    flexWrap="wrap"
                    useFlexGap
                    sx={{ mb: 0.9 }}
                  >
                    <Chip
                      size="small"
                      variant="outlined"
                      label={
                        meeting.meetingType
                          ? meeting.meetingType.replace(/-/g, ' ')
                          : 'Internal'
                      }
                      sx={{
                        height: 20,
                        fontSize: '0.65rem',
                        fontWeight: 600,
                        textTransform: 'capitalize',
                        borderColor: 'divider',
                        color: 'text.secondary',
                        '& .MuiChip-label': { px: 0.8 }
                      }}
                    />
                    {meeting.isFollowup && (
                      <Chip
                        size="small"
                        icon={<CallSplit sx={{ fontSize: '12px !important' }} />}
                        label="Follow-up"
                        sx={{
                          height: 20,
                          fontSize: '0.65rem',
                          fontWeight: 600,
                          bgcolor: alpha(theme.palette.primary.main, 0.12),
                          color: 'primary.main',
                          '& .MuiChip-label': { px: 0.7 }
                        }}
                      />
                    )}
                  </Stack>

                  {/* Title */}
                  <Typography
                    onClick={() => navigate(`/meeting-details?id=${meeting._id}`)}
                    sx={{
                      fontSize: '0.98rem',
                      fontWeight: 700,
                      lineHeight: 1.35,
                      mb: 0.5,
                      cursor: 'pointer',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      '&:hover': { color: 'primary.main' }
                    }}
                  >
                    {meeting.meeting_name}
                  </Typography>

                  {/* Description */}
                  {meeting.meeting_description && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        fontSize: '0.78rem',
                        lineHeight: 1.45,
                        mb: 1.35,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}
                    >
                      {meeting.meeting_description}
                    </Typography>
                  )}

                  {/* Footer Metadata & Actions pinned to bottom */}
                  <Box sx={{ mt: 'auto' }}>
                    <Divider sx={{ mb: 1.25 }} />

                    {/* Requester */}
                    <Stack direction="row" spacing={0.85} alignItems="center" sx={{ minWidth: 0 }}>
                      <Avatar
                        sx={{
                          width: 24,
                          height: 24,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          bgcolor: alpha(theme.palette.primary.main, 0.12),
                          color: 'primary.main',
                          flexShrink: 0
                        }}
                      >
                        {requesterName ? (
                          requesterName.charAt(0).toUpperCase()
                        ) : (
                          <PersonOutline sx={{ fontSize: 13 }} />
                        )}
                      </Avatar>
                      <Typography
                        variant="caption"
                        sx={{ fontSize: '0.76rem', color: 'text.secondary' }}
                        noWrap
                      >
                        Requested by{' '}
                        <Box component="strong" sx={{ color: 'text.primary', fontWeight: 600 }}>
                          {requesterName}
                        </Box>
                      </Typography>
                      {meeting.createdBy?.facultyId && (
                        <Chip
                          size="small"
                          label={meeting.createdBy.facultyId}
                          variant="outlined"
                          sx={{
                            height: 18,
                            fontSize: '0.64rem',
                            borderColor: 'divider',
                            color: 'text.secondary',
                            flexShrink: 0,
                            '& .MuiChip-label': { px: 0.65 }
                          }}
                        />
                      )}
                    </Stack>

                    {/* Departments & Attendee Count */}
                    {((Array.isArray(meeting.departments) && meeting.departments.length > 0) ||
                      attendeeCount > 0) && (
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        flexWrap="wrap"
                        gap={0.75}
                        sx={{ mt: 1 }}
                      >
                        <Stack
                          direction="row"
                          spacing={0.5}
                          alignItems="center"
                          flexWrap="wrap"
                          useFlexGap
                        >
                          {Array.isArray(meeting.departments) && meeting.departments.length > 0 && (
                            <>
                              <BusinessOutlined
                                sx={{ fontSize: 14, color: 'text.secondary', mr: 0.15 }}
                              />
                              {meeting.departments.map((dept) => (
                                <Chip
                                  key={dept._id || dept.code || dept.name}
                                  label={dept.code || dept.name}
                                  size="small"
                                  variant="outlined"
                                  sx={{
                                    height: 19,
                                    fontSize: '0.64rem',
                                    borderColor: 'divider',
                                    color: 'text.secondary',
                                    '& .MuiChip-label': { px: 0.7 }
                                  }}
                                />
                              ))}
                            </>
                          )}
                        </Stack>

                        {attendeeCount > 0 && (
                          <Stack
                            direction="row"
                            spacing={0.4}
                            alignItems="center"
                            sx={{ color: 'text.secondary' }}
                          >
                            <GroupOutlined sx={{ fontSize: 14 }} />
                            <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>
                              {attendeeCount} {attendeeCount === 1 ? 'attendee' : 'attendees'}
                            </Typography>
                          </Stack>
                        )}
                      </Stack>
                    )}

                    {/* Action Buttons */}
                    <Divider sx={{ my: 1.35 }} />
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Tooltip title="View meeting details">
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<VisibilityOutlined sx={{ fontSize: '15px !important' }} />}
                          onClick={() => navigate(`/meeting-details?id=${meeting._id}`)}
                          sx={{
                            px: 1.35,
                            minHeight: 32,
                            minWidth: 'auto',
                            fontSize: '0.76rem',
                            fontWeight: 500,
                            borderRadius: 1.5,
                            borderColor: 'divider',
                            color: 'text.secondary',
                            textTransform: 'none',
                            flexShrink: 0,
                            '&:hover': {
                              borderColor: 'primary.main',
                              color: 'primary.main'
                            },
                            '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
                          }}
                        >
                          Details
                        </Button>
                      </Tooltip>

                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        fullWidth
                        startIcon={<CancelOutlined sx={{ fontSize: '15px !important' }} />}
                        onClick={() => openDialog(meeting, 'reject')}
                        sx={{
                          minHeight: 32,
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          borderRadius: 1.5,
                          textTransform: 'none',
                          '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
                        }}
                      >
                        Reject
                      </Button>

                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        fullWidth
                        startIcon={<CheckCircleOutline sx={{ fontSize: '15px !important' }} />}
                        onClick={() => openDialog(meeting, 'approve')}
                        sx={{
                          minHeight: 32,
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          borderRadius: 1.5,
                          textTransform: 'none',
                          boxShadow: 'none',
                          '&:hover': { boxShadow: 'none' },
                          '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
                        }}
                      >
                        Approve
                      </Button>
                    </Stack>
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </Box>
      )}

      {/* Approve / Reject Action Dialog */}
      <Dialog
        open={approvalDialog.open}
        onClose={closeDialog}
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
            bgcolor: alpha(dialogAccent, isDark ? 0.1 : 0.045),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            {isApproveDialog ? (
              <CheckCircleOutline sx={{ fontSize: 20, color: 'success.main' }} />
            ) : (
              <CancelOutlined sx={{ fontSize: 20, color: 'error.main' }} />
            )}
            <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>
              {isApproveDialog ? 'Finalize Approval' : 'Specify Rejection Reason'}
            </Typography>
          </Stack>
          <IconButton size="small" onClick={closeDialog} disabled={actionBusy} sx={{ p: 0.4 }}>
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 2.25, pt: 2, pb: 1.5 }}>
          {approvalDialog.meeting?.meeting_name && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mb: 1.5, fontSize: '0.78rem' }}
            >
              Meeting:{' '}
              <Box component="strong" sx={{ color: 'text.primary' }}>
                {approvalDialog.meeting.meeting_name}
              </Box>
            </Typography>
          )}

          {dialogError && (
            <Alert
              severity="error"
              sx={{ mb: 1.5, borderRadius: 1.5, fontSize: '0.78rem', py: 0.3 }}
              onClose={() => setDialogError('')}
            >
              {dialogError}
            </Alert>
          )}

          {isApproveDialog ? (
            <TextField
              autoFocus
              fullWidth
              size="small"
              multiline
              rows={3}
              label="Optional Comments"
              placeholder="Add any approval notes..."
              value={approvalComments}
              disabled={actionBusy}
              onChange={(e) => setApprovalComments(e.target.value)}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 1.5,
                  fontSize: '0.84rem',
                  bgcolor: 'background.paper'
                }
              }}
            />
          ) : (
            <TextField
              autoFocus
              fullWidth
              size="small"
              multiline
              rows={3}
              label="Why is this meeting rejected?"
              placeholder="Explain clearly why this request cannot be approved..."
              required
              value={rejectionReason}
              disabled={actionBusy}
              onChange={(e) => {
                setRejectionReason(e.target.value);
                if (dialogError && e.target.value.trim()) setDialogError('');
              }}
              error={!rejectionReason.trim() && Boolean(dialogError)}
              helperText={
                !rejectionReason.trim() && dialogError
                  ? 'Please enter a reason before rejecting.'
                  : ''
              }
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 1.5,
                  fontSize: '0.84rem',
                  bgcolor: 'background.paper'
                }
              }}
            />
          )}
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
            onClick={closeDialog}
            disabled={actionBusy}
            sx={{
              px: 1.75,
              minHeight: 34,
              fontSize: '0.8rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Cancel
          </Button>

          <Button
            size="small"
            variant="contained"
            color={isApproveDialog ? 'success' : 'error'}
            disabled={actionBusy || (!isApproveDialog && !rejectionReason.trim())}
            onClick={handleAction}
            sx={{
              px: 2,
              minHeight: 34,
              minWidth: 148,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' }
            }}
          >
            {actionBusy ? (
              <CircularProgress size={16} color="inherit" />
            ) : isApproveDialog ? (
              'Confirm Approval'
            ) : (
              'Confirm Rejection'
            )}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}