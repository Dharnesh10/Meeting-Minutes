// client/src/pages/Calendar.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Stack,
  Button,
  Chip,
  Avatar,
  Tooltip,
  Alert,
  Divider,
  CircularProgress,
  useMediaQuery
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  ChevronLeft,
  ChevronRight,
  Today,
  Add,
  Refresh,
  CalendarMonth,
  CalendarToday,
  MeetingRoomOutlined,
  GroupOutlined,
  Schedule,
  CheckCircleOutline,
  PendingActions,
  TaskAlt,
  ArrowForward,
  FolderOpen,
  EventNote
} from '@mui/icons-material';
import API_CONFIG from '../config/api';

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'approved', label: 'Approved' },
  { value: 'pending_approval', label: 'Pending' },
  { value: 'completed', label: 'Completed' }
];

function toDateKey(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDateParts(date) {
  if (!date || Number.isNaN(date.getTime())) {
    return { month: '—', day: '—', weekday: '' };
  }
  return {
    month: date.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
    day: String(date.getDate()).padStart(2, '0'),
    weekday: date.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase()
  };
}

function getMonthGridMeta(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDayOfWeek = firstDay.getDay();
  const totalSlots = startingDayOfWeek + daysInMonth;
  const trailingDays = (7 - (totalSlots % 7)) % 7;
  return { year, month, daysInMonth, startingDayOfWeek, trailingDays };
}

function formatTime(datetime) {
  if (!datetime) return '';
  const d = new Date(datetime);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function formatShortDate(datetime) {
  if (!datetime) return '';
  const d = new Date(datetime);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short'
  });
}

function formatFullDate(date) {
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function getInitials(user) {
  const first = user?.firstName?.[0] || '';
  const last = user?.lastName?.[0] || '';
  return `${first}${last}`.toUpperCase() || 'U';
}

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

export default function Calendar() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const token = localStorage.getItem('token');

  const fetchMeetings = useCallback(async () => {
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/meetings`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return;
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to fetch meetings');
      }

      const data = await res.json();
      setMeetings(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      console.error('[Calendar] Fetch meetings error:', err);
      setError(err.message || 'Failed to load meetings');
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  const getStatusMeta = useCallback(
    (status) => {
      switch (status) {
        case 'approved':
          return { label: 'Approved', color: theme.palette.success.main };
        case 'pending_approval':
          return { label: 'Pending', color: theme.palette.warning.main };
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

  // Filter meetings by status once, then group by local YYYY-MM-DD key
  const meetingsByDate = useMemo(() => {
    const map = new Map();
    for (const meeting of meetings) {
      if (statusFilter !== 'all' && meeting.status !== statusFilter) continue;
      const key = toDateKey(meeting.meeting_datetime);
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(meeting);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.meeting_datetime) - new Date(b.meeting_datetime));
    }
    return map;
  }, [meetings, statusFilter]);

  // All filtered meetings inside the currently viewed month
  const monthMeetings = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    return meetings
      .filter((m) => {
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        const d = new Date(m.meeting_datetime);
        if (Number.isNaN(d.getTime())) return false;
        return d.getFullYear() === year && d.getMonth() === month;
      })
      .sort((a, b) => new Date(a.meeting_datetime) - new Date(b.meeting_datetime));
  }, [meetings, currentDate, statusFilter]);

  // Summary counts (thisMonth reflects viewed month; status counts reflect all fetched meetings)
  const stats = useMemo(() => {
    const viewedYear = currentDate.getFullYear();
    const viewedMonth = currentDate.getMonth();
    let thisMonth = 0;
    let approved = 0;
    let pending = 0;
    let completed = 0;

    for (const m of meetings) {
      const d = new Date(m.meeting_datetime);
      if (!Number.isNaN(d.getTime()) && d.getFullYear() === viewedYear && d.getMonth() === viewedMonth) {
        thisMonth += 1;
      }
      if (m.status === 'approved') approved += 1;
      else if (m.status === 'pending_approval') pending += 1;
      else if (m.status === 'completed') completed += 1;
    }

    return { thisMonth, approved, pending, completed };
  }, [meetings, currentDate]);

  const navigateMonth = (direction) => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + direction, 1));
  };

  const goToToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  const todayKey = toDateKey(new Date());
  const selectedKey = toDateKey(selectedDate);
  const selectedDayMeetings = selectedKey ? meetingsByDate.get(selectedKey) || [] : [];
  const selectedParts = getDateParts(selectedDate);
  const isSelectedToday = Boolean(selectedKey && selectedKey === todayKey);

  // Fallback list in the side panel when the selected day has no meetings
  const suggestedMonthMeetings = useMemo(() => {
    if (selectedDayMeetings.length > 0 || monthMeetings.length === 0) return [];
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const isViewingCurrentMonth =
      currentDate.getFullYear() === now.getFullYear() &&
      currentDate.getMonth() === now.getMonth();

    if (isViewingCurrentMonth) {
      const upcoming = monthMeetings.filter((m) => new Date(m.meeting_datetime) >= startOfToday);
      if (upcoming.length > 0) return upcoming.slice(0, 4);
    }
    return monthMeetings.slice(0, 4);
  }, [selectedDayMeetings.length, monthMeetings, currentDate]);

  const { year, month, daysInMonth, startingDayOfWeek, trailingDays } =
    getMonthGridMeta(currentDate);
  const monthLabel = currentDate.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric'
  });
  const monthShortLabel = currentDate.toLocaleDateString('en-IN', { month: 'long' });

  const renderAgendaItem = (meeting, { showDate = false } = {}) => {
    const statusMeta = getStatusMeta(meeting.status);
    const startTimeLabel = formatTime(meeting.meeting_datetime);
    const endDate =
      meeting.meeting_datetime && meeting.meeting_duration
        ? new Date(new Date(meeting.meeting_datetime).getTime() + meeting.meeting_duration * 60000)
        : null;
    const endTimeLabel = endDate ? formatTime(endDate) : '';
    const hostName = `${meeting.createdBy?.firstName || ''} ${meeting.createdBy?.lastName || ''}`.trim();
    const attendeeCount = Array.isArray(meeting.attendees) ? meeting.attendees.length : 0;

    return (
      <Paper
        key={meeting._id}
        variant="outlined"
        onClick={() => navigate(`/meeting-details?id=${meeting._id}`)}
        sx={{
          p: 1.4,
          borderRadius: 2,
          cursor: 'pointer',
          bgcolor: 'transparent',
          borderColor: 'divider',
          borderLeftWidth: 3,
          borderLeftColor: statusMeta.color,
          transition: 'border-color 0.15s ease, background-color 0.15s ease',
          '&:hover': {
            borderColor: alpha(statusMeta.color, 0.55),
            bgcolor: alpha(statusMeta.color, isDark ? 0.08 : 0.03),
            '& .agenda-arrow': {
              color: 'primary.main',
              transform: 'translateX(2px)'
            }
          }
        }}
      >
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          sx={{ mb: 0.75 }}
        >
          <Stack direction="row" spacing={0.6} alignItems="center" sx={{ minWidth: 0 }}>
            <Schedule sx={{ fontSize: 13.5, color: 'primary.main', flexShrink: 0 }} />
            <Typography
              sx={{ fontSize: '0.78rem', fontWeight: 700, color: 'primary.main' }}
              noWrap
            >
              {showDate ? `${formatShortDate(meeting.meeting_datetime)} • ` : ''}
              {startTimeLabel || 'Time TBA'}
              {endTimeLabel ? ` – ${endTimeLabel}` : ''}
            </Typography>
          </Stack>

          <Chip
            size="small"
            label={statusMeta.label}
            sx={{
              height: 19,
              fontSize: '0.63rem',
              fontWeight: 600,
              flexShrink: 0,
              bgcolor: alpha(statusMeta.color, 0.13),
              color: statusMeta.color,
              border: '1px solid',
              borderColor: alpha(statusMeta.color, 0.3),
              '& .MuiChip-label': { px: 0.75 }
            }}
          />
        </Stack>

        <Typography
          sx={{
            fontSize: '0.88rem',
            fontWeight: 700,
            lineHeight: 1.32,
            mb: 0.65,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}
        >
          {meeting.meeting_name || 'Untitled Meeting'}
        </Typography>

        <Stack spacing={0.55}>
          <Stack direction="row" spacing={0.55} alignItems="center" sx={{ minWidth: 0 }}>
            <MeetingRoomOutlined sx={{ fontSize: 13.5, color: 'text.secondary', flexShrink: 0 }} />
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.73rem' }}
              noWrap
            >
              {meeting.venue?.name || 'Venue TBA'}
              {meeting.venue?.code ? ` (${meeting.venue.code})` : ''}
            </Typography>
          </Stack>

          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Stack direction="row" spacing={0.7} alignItems="center" sx={{ minWidth: 0 }}>
              <Avatar
                sx={{
                  width: 19,
                  height: 19,
                  fontSize: '0.58rem',
                  fontWeight: 700,
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'primary.main',
                  flexShrink: 0
                }}
              >
                {getInitials(meeting.createdBy)}
              </Avatar>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }} noWrap>
                {hostName || 'Unknown'}
              </Typography>
            </Stack>

            <Stack direction="row" spacing={0.9} alignItems="center" sx={{ flexShrink: 0 }}>
              <Stack direction="row" spacing={0.35} alignItems="center" sx={{ color: 'text.secondary' }}>
                <GroupOutlined sx={{ fontSize: 13 }} />
                <Typography variant="caption" sx={{ fontSize: '0.69rem' }}>
                  {attendeeCount}
                </Typography>
              </Stack>
              {meeting.meeting_duration ? (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.69rem' }}>
                  {meeting.meeting_duration}m
                </Typography>
              ) : null}
              <ArrowForward
                className="agenda-arrow"
                sx={{
                  fontSize: 14,
                  color: 'text.disabled',
                  transition: 'color 0.15s ease, transform 0.15s ease'
                }}
              />
            </Stack>
          </Stack>
        </Stack>
      </Paper>
    );
  };

  return (
    <Box sx={{ maxWidth: 1280, mx: 'auto', pb: 4, minWidth: 0 }}>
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
            <CalendarMonth sx={{ fontSize: 20 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
              Meeting Calendar
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.78rem', display: 'block', mt: 0.15 }}
            >
              Browse monthly schedules and select any day to view its meetings.
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
          <Tooltip title="Refresh calendar">
            <span>
              <IconButton
                size="small"
                onClick={fetchMeetings}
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

          <Button
            size="small"
            variant="contained"
            startIcon={<Add sx={{ fontSize: '16px !important' }} />}
            onClick={() => navigate('/create-meeting')}
            sx={{
              px: 1.65,
              minHeight: 34,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' },
              '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
            }}
          >
            Create Meeting
          </Button>
        </Stack>
      </Stack>

      {/* Summary Stats */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))'
          },
          gap: 1.5,
          mb: 2
        }}
      >
        <StatCard
          icon={<CalendarToday sx={{ fontSize: 17 }} />}
          label="This Month"
          value={stats.thisMonth}
          accentColor={theme.palette.primary.main}
        />
        <StatCard
          icon={<CheckCircleOutline sx={{ fontSize: 18 }} />}
          label="Approved"
          value={stats.approved}
          accentColor={theme.palette.success.main}
        />
        <StatCard
          icon={<PendingActions sx={{ fontSize: 18 }} />}
          label="Pending"
          value={stats.pending}
          accentColor={theme.palette.warning.main}
        />
        <StatCard
          icon={<TaskAlt sx={{ fontSize: 18 }} />}
          label="Completed"
          value={stats.completed}
          accentColor={theme.palette.info.main}
        />
      </Box>

      {/* Month Navigation & Status Filter Toolbar */}
      <Paper
        variant="outlined"
        sx={{
          px: 1.5,
          py: 1.15,
          mb: 2.25,
          borderRadius: 2,
          bgcolor: 'background.paper',
          borderColor: 'divider',
          display: 'flex',
          alignItems: { xs: 'stretch', md: 'center' },
          justifyContent: 'space-between',
          flexDirection: { xs: 'column', md: 'row' },
          gap: 1.25
        }}
      >
        <Stack
          direction="row"
          spacing={0.85}
          alignItems="center"
          justifyContent={{ xs: 'space-between', sm: 'flex-start' }}
        >
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Tooltip title="Previous month">
              <IconButton
                size="small"
                onClick={() => navigateMonth(-1)}
                sx={{
                  width: 30,
                  height: 30,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper',
                  '&:hover': { bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06) }
                }}
              >
                <ChevronLeft sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>

            <Typography
              sx={{
                minWidth: { xs: 142, sm: 168 },
                textAlign: 'center',
                fontSize: { xs: '0.9rem', sm: '0.96rem' },
                fontWeight: 700
              }}
            >
              {monthLabel}
            </Typography>

            <Tooltip title="Next month">
              <IconButton
                size="small"
                onClick={() => navigateMonth(1)}
                sx={{
                  width: 30,
                  height: 30,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper',
                  '&:hover': { bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06) }
                }}
              >
                <ChevronRight sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          </Stack>

          <Button
            size="small"
            variant="outlined"
            startIcon={<Today sx={{ fontSize: '15px !important' }} />}
            onClick={goToToday}
            sx={{
              px: 1.35,
              minHeight: 30,
              minWidth: 'auto',
              fontSize: '0.76rem',
              fontWeight: 600,
              borderRadius: 1.5,
              borderColor: 'divider',
              color: 'text.primary',
              textTransform: 'none',
              '&:hover': {
                borderColor: 'primary.main',
                color: 'primary.main',
                bgcolor: alpha(theme.palette.primary.main, isDark ? 0.1 : 0.04)
              },
              '& .MuiButton-startIcon': { mr: 0.4, ml: -0.15 }
            }}
          >
            Today
          </Button>
        </Stack>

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
          {STATUS_FILTERS.map((opt) => {
            const isActive = statusFilter === opt.value;
            return (
              <Chip
                key={opt.value}
                label={opt.label}
                size="small"
                clickable
                onClick={() => setStatusFilter(opt.value)}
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
      </Paper>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {/* Main Layout: Full-Width Calendar Grid + Selected Day Agenda */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.65fr) minmax(320px, 1fr)' },
          gap: 2,
          alignItems: 'start'
        }}
      >
        {/* Left: Calendar Grid Card */}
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
              px: { xs: 1.5, sm: 2 },
              py: 1.25,
              borderBottom: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
              <EventNote sx={{ fontSize: 18, color: 'primary.main' }} />
              <Typography sx={{ fontSize: '0.9rem', fontWeight: 700 }} noWrap>
                {monthLabel}
              </Typography>
            </Stack>
            <Chip
              size="small"
              variant="outlined"
              label={`${monthMeetings.length} in ${monthShortLabel}`}
              sx={{
                height: 22,
                fontSize: '0.68rem',
                fontWeight: 600,
                borderColor: 'divider',
                bgcolor: 'background.paper',
                color: 'text.secondary'
              }}
            />
          </Box>

          <Box sx={{ p: { xs: 1, sm: 1.75 } }}>
            {loading ? (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: 1.5,
                  py: 10
                }}
              >
                <CircularProgress size={22} />
                <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
                  Loading schedule...
                </Typography>
              </Box>
            ) : (
              <>
                {/* Weekday Header Row */}
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                    gap: { xs: 0.5, sm: 0.75 },
                    mb: 0.75
                  }}
                >
                  {WEEK_DAYS.map((day) => (
                    <Box
                      key={day}
                      sx={{
                        textAlign: 'center',
                        py: 0.45,
                        fontSize: { xs: '0.64rem', sm: '0.72rem' },
                        fontWeight: 700,
                        letterSpacing: '0.03em',
                        color: 'text.secondary',
                        textTransform: 'uppercase'
                      }}
                    >
                      {isMobile ? day.slice(0, 2) : day}
                    </Box>
                  ))}
                </Box>

                {/* Month Day Cells */}
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                    gap: { xs: 0.5, sm: 0.75 }
                  }}
                >
                  {/* Leading Blank Slots */}
                  {Array.from({ length: startingDayOfWeek }).map((_, idx) => (
                    <Box
                      key={`lead-${idx}`}
                      sx={{
                        minHeight: { xs: 50, sm: 76, md: 86 },
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: alpha(theme.palette.divider, 0.45),
                        bgcolor: 'transparent'
                      }}
                    />
                  ))}

                  {/* Actual Month Days */}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const day = idx + 1;
                    const cellDate = new Date(year, month, day);
                    const cellKey = toDateKey(cellDate);
                    const dayMeetings = meetingsByDate.get(cellKey) || [];
                    const isToday = cellKey === todayKey;
                    const isSelected = cellKey === selectedKey;
                    const hasMeetings = dayMeetings.length > 0;

                    return (
                      <Box
                        key={cellKey}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedDate(cellDate)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedDate(cellDate);
                          }
                        }}
                        sx={{
                          minHeight: { xs: 50, sm: 76, md: 86 },
                          p: { xs: 0.5, sm: 0.75 },
                          borderRadius: 1.5,
                          border: '1px solid',
                          borderColor: isSelected
                            ? 'primary.main'
                            : isToday
                              ? alpha(theme.palette.primary.main, 0.55)
                              : 'divider',
                          bgcolor: isSelected
                            ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08)
                            : hasMeetings
                              ? alpha(theme.palette.primary.main, isDark ? 0.07 : 0.025)
                              : 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          minWidth: 0,
                          overflow: 'hidden',
                          transition: 'border-color 0.14s ease, background-color 0.14s ease',
                          '&:hover': {
                            borderColor: 'primary.main',
                            bgcolor: alpha(theme.palette.primary.main, isDark ? 0.14 : 0.06)
                          },
                          '&:focus-visible': {
                            outline: `2px solid ${alpha(theme.palette.primary.main, 0.5)}`,
                            outlineOffset: 1
                          }
                        }}
                      >
                        {/* Day Number + Desktop Count */}
                        <Stack
                          direction="row"
                          justifyContent={{ xs: 'center', sm: 'space-between' }}
                          alignItems="center"
                          sx={{ width: '100%' }}
                        >
                          <Box
                            sx={{
                              minWidth: { xs: 22, sm: 23 },
                              height: { xs: 22, sm: 23 },
                              borderRadius: '50%',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: { xs: '0.74rem', sm: '0.76rem' },
                              fontWeight: isToday || isSelected ? 700 : 500,
                              bgcolor: isToday ? 'primary.main' : 'transparent',
                              color: isToday
                                ? theme.palette.getContrastText(theme.palette.primary.main)
                                : isSelected
                                  ? 'primary.main'
                                  : 'text.primary'
                            }}
                          >
                            {day}
                          </Box>

                          {!isMobile && hasMeetings && (
                            <Box
                              component="span"
                              sx={{
                                px: 0.55,
                                minWidth: 18,
                                height: 17,
                                borderRadius: 10,
                                fontSize: '0.62rem',
                                fontWeight: 700,
                                lineHeight: 1.4,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                bgcolor: alpha(theme.palette.primary.main, 0.14),
                                color: 'primary.main'
                              }}
                            >
                              {dayMeetings.length}
                            </Box>
                          )}
                        </Stack>

                        {/* Meeting Preview Pills (Desktop/Tablet) or Status Dots (Mobile) */}
                        {hasMeetings &&
                          (isMobile ? (
                            <Stack
                              direction="row"
                              spacing={0.35}
                              justifyContent="center"
                              alignItems="center"
                              sx={{ mt: 0.35 }}
                            >
                              {dayMeetings.slice(0, 3).map((m) => {
                                const meta = getStatusMeta(m.status);
                                return (
                                  <Box
                                    key={m._id}
                                    sx={{
                                      width: 5,
                                      height: 5,
                                      borderRadius: '50%',
                                      bgcolor: meta.color,
                                      flexShrink: 0
                                    }}
                                  />
                                );
                              })}
                              {dayMeetings.length > 3 && (
                                <Typography
                                  sx={{ fontSize: '0.55rem', fontWeight: 700, lineHeight: 1, color: 'text.secondary' }}
                                >
                                  +
                                </Typography>
                              )}
                            </Stack>
                          ) : (
                            <Stack spacing={0.35} sx={{ mt: 0.4, minWidth: 0 }}>
                              {dayMeetings.slice(0, 2).map((m) => {
                                const meta = getStatusMeta(m.status);
                                return (
                                  <Box
                                    key={m._id}
                                    sx={{
                                      px: 0.55,
                                      py: 0.2,
                                      borderRadius: 0.75,
                                      bgcolor: alpha(meta.color, isDark ? 0.18 : 0.12),
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 0.45,
                                      minWidth: 0
                                    }}
                                  >
                                    <Box
                                      sx={{
                                        width: 5,
                                        height: 5,
                                        borderRadius: '50%',
                                        bgcolor: meta.color,
                                        flexShrink: 0
                                      }}
                                    />
                                    <Typography
                                      noWrap
                                      sx={{
                                        fontSize: '0.63rem',
                                        fontWeight: 600,
                                        lineHeight: 1.25,
                                        color: 'text.primary'
                                      }}
                                    >
                                      {m.meeting_name || 'Meeting'}
                                    </Typography>
                                  </Box>
                                );
                              })}
                              {dayMeetings.length > 2 && (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ fontSize: '0.61rem', fontWeight: 600, pl: 0.25, lineHeight: 1.1 }}
                                >
                                  +{dayMeetings.length - 2} more
                                </Typography>
                              )}
                            </Stack>
                          ))}
                      </Box>
                    );
                  })}

                  {/* Trailing Blank Slots */}
                  {Array.from({ length: trailingDays }).map((_, idx) => (
                    <Box
                      key={`trail-${idx}`}
                      sx={{
                        minHeight: { xs: 50, sm: 76, md: 86 },
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: alpha(theme.palette.divider, 0.45),
                        bgcolor: 'transparent'
                      }}
                    />
                  ))}
                </Box>

                {/* Status Legend */}
                <Divider sx={{ my: 1.5 }} />
                <Stack
                  direction="row"
                  spacing={1.75}
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ px: 0.25 }}
                >
                  {[
                    { label: 'Approved', color: theme.palette.success.main },
                    { label: 'Pending', color: theme.palette.warning.main },
                    { label: 'Completed', color: theme.palette.info.main },
                    { label: 'Rejected', color: theme.palette.error.main },
                    { label: 'Cancelled', color: '#64748b' }
                  ].map((item) => (
                    <Stack key={item.label} direction="row" spacing={0.55} alignItems="center">
                      <Box
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          bgcolor: item.color
                        }}
                      />
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                        {item.label}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </>
            )}
          </Box>
        </Paper>

        {/* Right: Selected Day Agenda Panel */}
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
          {/* Date Header */}
          <Box
            sx={{
              px: 1.75,
              py: 1.35,
              borderBottom: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
              display: 'flex',
              alignItems: 'center',
              gap: 1.35
            }}
          >
            <Box
              sx={{
                width: 48,
                flexShrink: 0,
                borderRadius: 1.5,
                overflow: 'hidden',
                border: '1px solid',
                borderColor: alpha(theme.palette.primary.main, isDark ? 0.42 : 0.3),
                bgcolor: 'background.paper',
                textAlign: 'center'
              }}
            >
              <Box
                sx={{
                  py: 0.2,
                  bgcolor: 'primary.main',
                  color: theme.palette.getContrastText(theme.palette.primary.main),
                  fontSize: '0.58rem',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  lineHeight: 1.25
                }}
              >
                {selectedParts.month}
              </Box>
              <Box sx={{ py: 0.45 }}>
                <Typography sx={{ fontSize: '1.12rem', fontWeight: 800, lineHeight: 1.05 }}>
                  {selectedParts.day}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" spacing={0.7} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                  {formatFullDate(selectedDate)}
                </Typography>
                {isSelectedToday && (
                  <Chip
                    size="small"
                    label="Today"
                    sx={{
                      height: 18,
                      fontSize: '0.62rem',
                      fontWeight: 700,
                      bgcolor: alpha(theme.palette.primary.main, 0.14),
                      color: 'primary.main',
                      '& .MuiChip-label': { px: 0.7 }
                    }}
                  />
                )}
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.73rem' }}>
                {selectedDayMeetings.length} meeting{selectedDayMeetings.length !== 1 ? 's' : ''}
                {statusFilter !== 'all' ? ' matching filter' : ' scheduled'}
              </Typography>
            </Box>
          </Box>

          {/* Agenda Content */}
          <Box sx={{ p: 1.75 }}>
            {loading ? (
              <Box sx={{ py: 5, textAlign: 'center' }}>
                <CircularProgress size={20} />
              </Box>
            ) : selectedDayMeetings.length > 0 ? (
              <Stack spacing={1.25} sx={{ maxHeight: { lg: 490 }, overflowY: 'auto', pr: 0.25 }}>
                {selectedDayMeetings.map((meeting) => renderAgendaItem(meeting))}
              </Stack>
            ) : (
              <Stack spacing={2}>
                <Box
                  sx={{
                    py: 3.5,
                    px: 2,
                    borderRadius: 2,
                    border: '1px dashed',
                    borderColor: 'divider',
                    bgcolor: 'transparent',
                    textAlign: 'center'
                  }}
                >
                  <FolderOpen sx={{ fontSize: 32, color: 'text.disabled', mb: 0.65 }} />
                  <Typography sx={{ fontSize: '0.86rem', fontWeight: 600, mb: 0.25 }}>
                    No meetings on this day
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.74rem', display: 'block', mb: 1.5 }}
                  >
                    {statusFilter !== 'all'
                      ? 'Try switching the status filter or pick another highlighted date.'
                      : 'Select a highlighted date on the calendar or schedule a new meeting.'}
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Add sx={{ fontSize: '15px !important' }} />}
                    onClick={() => navigate('/create-meeting')}
                    sx={{
                      px: 1.6,
                      minHeight: 31,
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      borderRadius: 1.5,
                      textTransform: 'none',
                      '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
                    }}
                  >
                    Schedule Meeting
                  </Button>
                </Box>

                {suggestedMonthMeetings.length > 0 && (
                  <Box>
                    <Divider sx={{ mb: 1.5 }} />
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                        textTransform: 'uppercase',
                        display: 'block',
                        mb: 1
                      }}
                    >
                      Other meetings in {monthShortLabel}
                    </Typography>
                    <Stack spacing={1.1}>
                      {suggestedMonthMeetings.map((meeting) =>
                        renderAgendaItem(meeting, { showDate: true })
                      )}
                    </Stack>
                  </Box>
                )}
              </Stack>
            )}
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}