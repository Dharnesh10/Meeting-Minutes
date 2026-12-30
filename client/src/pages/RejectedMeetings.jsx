// client/src/pages/RejectedMeetings.jsx
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Stack,
  Alert,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress,
  Divider,
  Tooltip,
  Avatar,
  TextField,
  InputAdornment
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  ArrowBack,
  Block,
  CancelOutlined,
  Schedule,
  MeetingRoomOutlined,
  ErrorOutline,
  VisibilityOutlined,
  Refresh,
  Close,
  VpnKeyOutlined,
  PersonOutline,
  BusinessOutlined,
  Search,
  LayersOutlined,
  TimerOffOutlined,
  FolderOpen,
  CalendarToday
} from '@mui/icons-material';
import API_CONFIG from '../config/api';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'auto_cancelled', label: 'Auto-Cancelled' },
  { value: 'cancelled', label: 'Cancelled' }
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

function formatDateOnly(dt) {
  if (!dt) return '—';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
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

function getMeetingCategory(meeting) {
  if (meeting?.status === 'rejected') return 'rejected';
  const isOvertime = Boolean(
    meeting?.cancellationReason?.toLowerCase().includes('overtime')
  );
  return isOvertime ? 'auto_cancelled' : 'cancelled';
}

function getReasonText(meeting) {
  if (!meeting) return 'No reason provided';
  const raw =
    meeting.status === 'rejected'
      ? meeting.rejectionReason
      : meeting.cancellationReason;
  return raw?.trim() || 'No reason provided';
}

export default function RejectedMeetings() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [detailsDialog, setDetailsDialog] = useState(false);

  const token = localStorage.getItem('token');

  const fetchRejectedMeetings = useCallback(async () => {
    if (!token) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/rejected-cancelled`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to load meetings');
      }

      const data = await res.json();
      setMeetings(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      console.error('[RejectedMeetings] Fetch error:', err);
      setError(err.message || 'Failed to load meetings');
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    fetchRejectedMeetings();
  }, [fetchRejectedMeetings]);

  const getCategoryMeta = useCallback(
    (category) => {
      switch (category) {
        case 'rejected':
          return {
            label: 'Rejected by HOD',
            reasonLabel: 'HOD Feedback',
            color: theme.palette.error.main,
            icon: <Block sx={{ fontSize: '13px !important' }} />,
            headerIcon: <Block sx={{ fontSize: 19 }} />
          };
        case 'auto_cancelled':
          return {
            label: 'Auto-Cancelled',
            reasonLabel: 'Auto-Cancellation Detail',
            color: theme.palette.warning.main,
            icon: <TimerOffOutlined sx={{ fontSize: '13px !important' }} />,
            headerIcon: <TimerOffOutlined sx={{ fontSize: 19 }} />
          };
        default:
          return {
            label: 'Cancelled',
            reasonLabel: 'Cancellation Detail',
            color: '#64748b',
            icon: <CancelOutlined sx={{ fontSize: '13px !important' }} />,
            headerIcon: <CancelOutlined sx={{ fontSize: 19 }} />
          };
      }
    },
    [theme.palette.error.main, theme.palette.warning.main]
  );

  const summary = useMemo(() => {
    let rejected = 0;
    let autoCancelled = 0;
    let cancelled = 0;
    for (const m of meetings) {
      const cat = getMeetingCategory(m);
      if (cat === 'rejected') rejected += 1;
      else if (cat === 'auto_cancelled') autoCancelled += 1;
      else cancelled += 1;
    }
    return {
      total: meetings.length,
      rejected,
      autoCancelled,
      cancelled
    };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return meetings.filter((m) => {
      if (statusFilter !== 'all' && getMeetingCategory(m) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const organizer = `${m.createdBy?.firstName || ''} ${m.createdBy?.lastName || ''}`.toLowerCase();
      const idStr = String(m.meetingid || m._id?.slice(-6) || '').toLowerCase();
      const reason = getReasonText(m).toLowerCase();
      return (
        String(m.meeting_name || '').toLowerCase().includes(q) ||
        organizer.includes(q) ||
        idStr.includes(q) ||
        reason.includes(q)
      );
    });
  }, [meetings, statusFilter, searchQuery]);

  const hasActiveFilter = statusFilter !== 'all' || searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setStatusFilter('all');
    setSearchQuery('');
  };

  const handleViewDetails = (meeting) => {
    setSelectedMeeting(meeting);
    setDetailsDialog(true);
  };

  const selectedCategory = selectedMeeting ? getMeetingCategory(selectedMeeting) : 'cancelled';
  const selectedMeta = getCategoryMeta(selectedCategory);
  const selectedStartLabel = formatTime(selectedMeeting?.meeting_datetime);
  const selectedEndDate =
    selectedMeeting?.meeting_datetime && selectedMeeting?.meeting_duration
      ? new Date(
          new Date(selectedMeeting.meeting_datetime).getTime() +
            selectedMeeting.meeting_duration * 60000
        )
      : null;
  const selectedEndLabel = selectedEndDate ? formatTime(selectedEndDate) : '';
  const selectedOrganizer =
    `${selectedMeeting?.createdBy?.firstName || ''} ${
      selectedMeeting?.createdBy?.lastName || ''
    }`.trim();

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
            <Block sx={{ fontSize: 20 }} />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                Rejected &amp; Cancelled
              </Typography>
              <Chip
                size="small"
                label={`${summary.total} Total`}
                sx={{
                  height: 21,
                  fontSize: '0.67rem',
                  fontWeight: 600,
                  bgcolor: alpha(theme.palette.error.main, summary.total > 0 ? 0.12 : 0.06),
                  color: summary.total > 0 ? theme.palette.error.main : 'text.secondary',
                  border: '1px solid',
                  borderColor: alpha(theme.palette.error.main, summary.total > 0 ? 0.3 : 0.18),
                  '& .MuiChip-label': { px: 0.9 }
                }}
              />
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.78rem', display: 'block', mt: 0.15 }}
            >
              Review meetings that were rejected by an HOD or cancelled.
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Refresh meetings">
          <span>
            <IconButton
              size="small"
              onClick={fetchRejectedMeetings}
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
          icon={<LayersOutlined sx={{ fontSize: 18 }} />}
          label="Total Records"
          value={summary.total}
          accentColor={theme.palette.primary.main}
        />
        <StatCard
          icon={<Block sx={{ fontSize: 17 }} />}
          label="Rejected by HOD"
          value={summary.rejected}
          accentColor={theme.palette.error.main}
        />
        <StatCard
          icon={<TimerOffOutlined sx={{ fontSize: 18 }} />}
          label="Auto-Cancelled"
          value={summary.autoCancelled}
          accentColor={theme.palette.warning.main}
        />
        <StatCard
          icon={<CancelOutlined sx={{ fontSize: 18 }} />}
          label="Cancelled"
          value={summary.cancelled}
          accentColor="#64748b"
        />
      </Box>

      {/* Filter Chips & Search */}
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
            alignItems: { xs: 'stretch', md: 'center' },
            justifyContent: 'space-between',
            flexDirection: { xs: 'column', md: 'row' },
            gap: 1.1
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
            {hasActiveFilter && (
              <Button
                size="small"
                onClick={handleResetFilters}
                sx={{
                  px: 1,
                  py: 0.25,
                  minHeight: 24,
                  minWidth: 'auto',
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  flexShrink: 0
                }}
              >
                Clear
              </Button>
            )}
          </Stack>

          <TextField
            size="small"
            placeholder="Search name, ID, organizer, reason..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ fontSize: 16, color: 'text.secondary' }} />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearchQuery('')} sx={{ p: 0.3 }}>
                    <Close sx={{ fontSize: 14 }} />
                  </IconButton>
                </InputAdornment>
              ) : null
            }}
            sx={{
              width: { xs: '100%', md: 270 },
              flexShrink: 0,
              '& .MuiOutlinedInput-root': {
                borderRadius: 1.5,
                fontSize: '0.8rem',
                bgcolor: 'background.paper'
              },
              '& .MuiOutlinedInput-input': {
                py: 0.7,
                fontSize: '0.8rem'
              },
              '& .MuiOutlinedInput-input::placeholder': {
                fontSize: '0.76rem'
              }
            }}
          />
        </Paper>
      )}

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {/* Meetings Grid */}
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
            Loading meetings...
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
          <FolderOpen sx={{ fontSize: 38, color: 'text.disabled', mb: 1 }} />
          <Typography sx={{ fontSize: '0.94rem', fontWeight: 600, mb: 0.4 }}>
            No rejected or cancelled meetings
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
            Any meeting rejected by an HOD or cancelled will appear here for reference.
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
            No matching meetings
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.78rem', display: 'block', mb: 1.75 }}
          >
            Try adjusting your status filter or search query.
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={handleResetFilters}
            sx={{
              px: 2,
              minHeight: 32,
              fontSize: '0.78rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Reset Filters
          </Button>
        </Box>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(3, minmax(0, 1fr))'
            },
            gap: 2
          }}
        >
          {filteredMeetings.map((meeting) => {
            const category = getMeetingCategory(meeting);
            const meta = getCategoryMeta(category);
            const dateParts = getDateParts(meeting.meeting_datetime);
            const startTimeLabel = formatTime(meeting.meeting_datetime);
            const endDate =
              meeting.meeting_datetime && meeting.meeting_duration
                ? new Date(
                    new Date(meeting.meeting_datetime).getTime() +
                      meeting.meeting_duration * 60000
                  )
                : null;
            const endTimeLabel = endDate ? formatTime(endDate) : '';
            const organizerName =
              `${meeting.createdBy?.firstName || ''} ${
                meeting.createdBy?.lastName || ''
              }`.trim() || 'Unknown Organizer';
            const displayId = meeting.meetingid || meeting._id?.slice(-6) || '—';
            const reasonText = getReasonText(meeting);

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
                  transition: 'border-color 0.18s ease, transform 0.18s ease',
                  '&:hover': {
                    borderColor: alpha(meta.color, 0.6),
                    transform: 'translateY(-1px)'
                  }
                }}
              >
                {/* Top Status & ID Band */}
                <Box
                  sx={{
                    px: 1.75,
                    py: 1,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                    bgcolor: alpha(meta.color, isDark ? 0.1 : 0.045),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1
                  }}
                >
                  <Chip
                    size="small"
                    icon={meta.icon}
                    label={meta.label}
                    sx={{
                      height: 22,
                      fontSize: '0.67rem',
                      fontWeight: 600,
                      bgcolor: alpha(meta.color, 0.14),
                      color: meta.color,
                      border: '1px solid',
                      borderColor: alpha(meta.color, 0.32),
                      '& .MuiChip-icon': { color: `${meta.color} !important`, ml: 0.7 },
                      '& .MuiChip-label': { px: 0.85 }
                    }}
                  />

                  <Chip
                    size="small"
                    variant="outlined"
                    icon={<VpnKeyOutlined sx={{ fontSize: '11px !important' }} />}
                    label={`#${displayId}`}
                    sx={{
                      height: 21,
                      fontSize: '0.65rem',
                      fontWeight: 500,
                      borderColor: 'divider',
                      color: 'text.secondary',
                      bgcolor: 'background.paper',
                      flexShrink: 0,
                      '& .MuiChip-label': { px: 0.65 },
                      '& .MuiChip-icon': { ml: 0.5, mr: -0.25, color: 'text.secondary' }
                    }}
                  />
                </Box>

                {/* Schedule Hero Block */}
                <Box sx={{ px: 1.75, pt: 1.6 }}>
                  <Box
                    sx={{
                      p: 1.3,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: alpha(meta.color, isDark ? 0.28 : 0.2),
                      bgcolor: alpha(meta.color, isDark ? 0.08 : 0.035),
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.4
                    }}
                  >
                    <Box
                      sx={{
                        width: 54,
                        flexShrink: 0,
                        borderRadius: 1.5,
                        overflow: 'hidden',
                        border: '1px solid',
                        borderColor: alpha(meta.color, isDark ? 0.42 : 0.3),
                        bgcolor: 'background.paper',
                        textAlign: 'center'
                      }}
                    >
                      <Box
                        sx={{
                          py: 0.24,
                          bgcolor: meta.color,
                          color: theme.palette.getContrastText(meta.color),
                          fontSize: '0.6rem',
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          lineHeight: 1.25
                        }}
                      >
                        {dateParts.month}
                      </Box>
                      <Box sx={{ py: 0.55, px: 0.4 }}>
                        <Typography
                          sx={{
                            fontSize: '1.25rem',
                            fontWeight: 800,
                            lineHeight: 1.05,
                            color: 'text.primary'
                          }}
                        >
                          {dateParts.day}
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: '0.57rem',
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

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontSize: '0.88rem',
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
                        spacing={1}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                        sx={{ mt: 0.45 }}
                      >
                        {meeting.meeting_duration ? (
                          <Stack direction="row" spacing={0.4} alignItems="center">
                            <Schedule sx={{ fontSize: 13, color: 'text.secondary' }} />
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ fontSize: '0.73rem' }}
                            >
                              {meeting.meeting_duration} min
                            </Typography>
                          </Stack>
                        ) : null}

                        {meeting.venue?.name && (
                          <Stack
                            direction="row"
                            spacing={0.4}
                            alignItems="center"
                            sx={{ minWidth: 0 }}
                          >
                            <MeetingRoomOutlined
                              sx={{ fontSize: 13, color: 'text.secondary', flexShrink: 0 }}
                            />
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ fontSize: '0.73rem' }}
                              noWrap
                            >
                              {meeting.venue.name}
                            </Typography>
                          </Stack>
                        )}
                      </Stack>
                    </Box>
                  </Box>
                </Box>

                {/* Card Body */}
                <Box
                  sx={{
                    p: 1.75,
                    pt: 1.4,
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    minWidth: 0
                  }}
                >
                  <Typography
                    onClick={() => handleViewDetails(meeting)}
                    sx={{
                      fontSize: '0.96rem',
                      fontWeight: 700,
                      lineHeight: 1.35,
                      mb: 0.85,
                      cursor: 'pointer',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      '&:hover': { color: 'primary.main' }
                    }}
                  >
                    {meeting.meeting_name || 'Untitled Meeting'}
                  </Typography>

                  <Stack
                    direction="row"
                    spacing={0.85}
                    alignItems="center"
                    sx={{ mb: 1.4, minWidth: 0 }}
                  >
                    <Avatar
                      sx={{
                        width: 22,
                        height: 22,
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        bgcolor: alpha(theme.palette.primary.main, 0.12),
                        color: 'primary.main',
                        flexShrink: 0
                      }}
                    >
                      {organizerName ? (
                        organizerName.charAt(0).toUpperCase()
                      ) : (
                        <PersonOutline sx={{ fontSize: 13 }} />
                      )}
                    </Avatar>
                    <Typography
                      variant="caption"
                      sx={{ fontSize: '0.76rem', color: 'text.secondary' }}
                      noWrap
                    >
                      {organizerName}
                    </Typography>
                  </Stack>

                  {/* Theme-Aware Reason Box */}
                  <Box
                    sx={{
                      p: 1.25,
                      borderRadius: 1.75,
                      border: '1px solid',
                      borderColor: alpha(meta.color, 0.28),
                      borderLeftWidth: 3,
                      borderLeftColor: meta.color,
                      bgcolor: alpha(meta.color, isDark ? 0.1 : 0.045),
                      mb: 1.5
                    }}
                  >
                    <Stack direction="row" spacing={0.65} alignItems="center" sx={{ mb: 0.4 }}>
                      <ErrorOutline sx={{ color: meta.color, fontSize: 14, flexShrink: 0 }} />
                      <Typography
                        variant="caption"
                        sx={{
                          color: meta.color,
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em'
                        }}
                      >
                        {meta.reasonLabel}
                      </Typography>
                    </Stack>
                    <Typography
                      sx={{
                        fontSize: '0.79rem',
                        fontStyle: 'italic',
                        lineHeight: 1.45,
                        color: 'text.primary',
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        wordBreak: 'break-word'
                      }}
                    >
                      &ldquo;{reasonText}&rdquo;
                    </Typography>
                  </Box>

                  {/* Footer Action pinned to bottom */}
                  <Box sx={{ mt: 'auto' }}>
                    <Divider sx={{ mb: 1.25 }} />
                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      startIcon={<VisibilityOutlined sx={{ fontSize: '15px !important' }} />}
                      onClick={() => handleViewDetails(meeting)}
                      sx={{
                        minHeight: 32,
                        fontSize: '0.78rem',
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
                        '& .MuiButton-startIcon': { mr: 0.5, ml: -0.2 }
                      }}
                    >
                      View Details
                    </Button>
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </Box>
      )}

      {/* Details Dialog */}
      <Dialog
        open={detailsDialog}
        onClose={() => setDetailsDialog(false)}
        maxWidth="sm"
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
            px: { xs: 2, sm: 2.5 },
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(selectedMeta.color, isDark ? 0.1 : 0.045),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.25
          }}
        >
          <Stack direction="row" spacing={1.15} alignItems="center" sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 1.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(selectedMeta.color, 0.14),
                color: selectedMeta.color,
                flexShrink: 0
              }}
            >
              {selectedMeta.headerIcon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.98rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                Meeting Details
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                {selectedMeta.label}
              </Typography>
            </Box>
          </Stack>

          <Tooltip title="Close">
            <IconButton
              size="small"
              onClick={() => setDetailsDialog(false)}
              sx={{
                width: 32,
                height: 32,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.5,
                bgcolor: 'background.paper',
                flexShrink: 0
              }}
            >
              <Close sx={{ fontSize: 17 }} />
            </IconButton>
          </Tooltip>
        </DialogTitle>

        <DialogContent sx={{ px: { xs: 2, sm: 2.5 }, py: 2.25 }}>
          {selectedMeeting && (
            <Stack spacing={2}>
              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                >
                  Meeting Name
                </Typography>
                <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography sx={{ fontSize: '0.98rem', fontWeight: 700 }}>
                    {selectedMeeting.meeting_name || 'Untitled Meeting'}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`#${selectedMeeting.meetingid || selectedMeeting._id?.slice(-6) || '—'}`}
                    sx={{ height: 20, fontSize: '0.66rem', borderColor: 'divider', color: 'text.secondary' }}
                  />
                </Stack>
              </Box>

              <Divider />

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 1.5
                }}
              >
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                  >
                    Date &amp; Time
                  </Typography>
                  <Stack direction="row" spacing={0.65} alignItems="center">
                    <CalendarToday sx={{ fontSize: 14, color: 'text.secondary' }} />
                    <Typography sx={{ fontSize: '0.82rem' }}>
                      {formatDateOnly(selectedMeeting.meeting_datetime)}
                      {selectedStartLabel ? ` • ${selectedStartLabel}` : ''}
                      {selectedEndLabel ? ` – ${selectedEndLabel}` : ''}
                    </Typography>
                  </Stack>
                </Box>

                {selectedOrganizer && (
                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                    >
                      Organizer
                    </Typography>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Avatar
                        sx={{
                          width: 22,
                          height: 22,
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          bgcolor: alpha(theme.palette.primary.main, 0.12),
                          color: 'primary.main'
                        }}
                      >
                        {selectedOrganizer.charAt(0).toUpperCase()}
                      </Avatar>
                      <Typography sx={{ fontSize: '0.82rem' }}>
                        {selectedOrganizer}
                        {selectedMeeting.createdBy?.facultyId
                          ? ` (${selectedMeeting.createdBy.facultyId})`
                          : ''}
                      </Typography>
                    </Stack>
                  </Box>
                )}

                {selectedMeeting.venue?.name && (
                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                    >
                      Venue
                    </Typography>
                    <Stack direction="row" spacing={0.65} alignItems="center">
                      <MeetingRoomOutlined sx={{ fontSize: 15, color: 'text.secondary' }} />
                      <Typography sx={{ fontSize: '0.82rem' }}>
                        {selectedMeeting.venue.name}
                        {selectedMeeting.venue.code ? ` (${selectedMeeting.venue.code})` : ''}
                      </Typography>
                    </Stack>
                  </Box>
                )}

                {selectedMeeting.meeting_duration ? (
                  <Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                    >
                      Duration
                    </Typography>
                    <Stack direction="row" spacing={0.65} alignItems="center">
                      <Schedule sx={{ fontSize: 15, color: 'text.secondary' }} />
                      <Typography sx={{ fontSize: '0.82rem' }}>
                        {selectedMeeting.meeting_duration} min
                      </Typography>
                    </Stack>
                  </Box>
                ) : null}

                {Array.isArray(selectedMeeting.departments) &&
                  selectedMeeting.departments.length > 0 && (
                    <Box sx={{ gridColumn: { xs: '1 / -1', sm: '1 / -1' } }}>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.45 }}
                      >
                        Departments
                      </Typography>
                      <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                        {selectedMeeting.departments.map((dept) => (
                          <Chip
                            key={dept._id || dept.code || dept.name}
                            size="small"
                            variant="outlined"
                            icon={<BusinessOutlined sx={{ fontSize: '12px !important' }} />}
                            label={dept.code || dept.name}
                            sx={{ height: 22, fontSize: '0.7rem', borderColor: 'divider' }}
                          />
                        ))}
                      </Stack>
                    </Box>
                  )}
              </Box>

              {selectedMeeting.meeting_description && (
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                  >
                    Description
                  </Typography>
                  <Typography
                    sx={{ fontSize: '0.82rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}
                  >
                    {selectedMeeting.meeting_description}
                  </Typography>
                </Box>
              )}

              {/* Full Reason Box */}
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: alpha(selectedMeta.color, 0.32),
                  borderLeftWidth: 3,
                  borderLeftColor: selectedMeta.color,
                  bgcolor: alpha(selectedMeta.color, isDark ? 0.1 : 0.045)
                }}
              >
                <Stack direction="row" spacing={0.65} alignItems="center" sx={{ mb: 0.5 }}>
                  <ErrorOutline sx={{ color: selectedMeta.color, fontSize: 16 }} />
                  <Typography
                    variant="caption"
                    sx={{
                      color: selectedMeta.color,
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em'
                    }}
                  >
                    {selectedMeta.reasonLabel}
                  </Typography>
                </Stack>
                <Typography
                  sx={{
                    fontSize: '0.84rem',
                    fontStyle: 'italic',
                    lineHeight: 1.5,
                    color: 'text.primary',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}
                >
                  &ldquo;{getReasonText(selectedMeeting)}&rdquo;
                </Typography>
              </Box>
            </Stack>
          )}
        </DialogContent>

        <DialogActions
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1.35,
            borderTop: '1px solid',
            borderColor: 'divider'
          }}
        >
          <Button
            size="small"
            variant="outlined"
            onClick={() => setDetailsDialog(false)}
            sx={{
              px: 2.25,
              minHeight: 34,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}