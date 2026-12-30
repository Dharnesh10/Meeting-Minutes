import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { jwtDecode } from 'jwt-decode';
import axios from '../config/axios';
import {
  Box,
  Typography,
  Paper,
  Stack,
  Chip,
  Button,
  IconButton,
  Popover,
  MenuItem,
  Alert,
  CircularProgress,
  Select,
  TextField,
  Tooltip,
  Avatar,
  LinearProgress,
  Divider
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  FilterList,
  CalendarToday,
  AccessTime,
  Assignment,
  Refresh,
  Close,
  CheckCircleOutline,
  PendingActions,
  TaskAlt,
  PersonOutline,
  FolderOpen,
  ArrowForward,
  LayersOutlined
} from '@mui/icons-material';
import TaskDetailsDialog from './TaskDetailsDialog';

const SORT_LABELS = {
  new_to_old: 'Newest First',
  old_to_new: 'Oldest First',
  due_date: 'Due Date'
};

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' }
];

const STATUS_LABEL_MAP = STATUS_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.label;
  return acc;
}, {});

const FIELD_LABEL_SX = {
  fontSize: '0.76rem',
  fontWeight: 600,
  color: 'text.primary',
  mb: 0.6,
  display: 'block'
};

const COMPACT_INPUT_SX = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 1.5,
    fontSize: '0.82rem',
    bgcolor: 'background.paper'
  },
  '& .MuiOutlinedInput-input': {
    py: 0.9,
    fontSize: '0.82rem'
  }
};

const COMPACT_SELECT_SX = {
  borderRadius: 1.5,
  fontSize: '0.82rem',
  bgcolor: 'background.paper',
  '& .MuiSelect-select': {
    py: 0.9,
    fontSize: '0.82rem'
  }
};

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

function formatDate(dateValue) {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function formatTime(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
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

export default function Tasks() {
  const theme = useTheme();
  const currentUserId = useMemo(() => getCurrentUserId(), []);

  const [allTasks, setAllTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [sortBy, setSortBy] = useState('new_to_old');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState({ from: '', to: '' });

  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [detailsDialog, setDetailsDialog] = useState(false);
  const [filterAnchor, setFilterAnchor] = useState(null);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = { sort: sortBy };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (dateRange.from) params.fromDate = dateRange.from;
      if (dateRange.to) params.toDate = dateRange.to;

      const response = await axios.get('/tasks/all-tasks', { params });
      const list = Array.isArray(response.data) ? response.data : [];
      setAllTasks(list);
      setError('');
    } catch (err) {
      console.error('[Tasks] Fetch error:', err);
      setError(err.message || 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [sortBy, statusFilter, dateRange.from, dateRange.to]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const getStatusMeta = useCallback(
    (task) => {
      const latestSubmission = task?.submissions?.[task.currentSubmission];

      if (task?.status === 'completed' || latestSubmission?.status === 'approved') {
        return {
          key: 'completed',
          label: 'C',
          text: 'Completed',
          color: theme.palette.success.main
        };
      }
      if (task?.status === 'rejected' || latestSubmission?.status === 'rejected') {
        return {
          key: 'rejected',
          label: 'NC',
          text: 'Not Completed',
          color: theme.palette.error.main
        };
      }
      if (task?.status === 'submitted' || latestSubmission?.status === 'pending_review') {
        return {
          key: 'submitted',
          label: 'P',
          text: 'Pending Review',
          color: theme.palette.warning.main
        };
      }
      if (task?.status === 'in_progress') {
        return {
          key: 'in_progress',
          label: 'IP',
          text: 'In Progress',
          color: theme.palette.info.main
        };
      }
      return {
        key: 'not_started',
        label: 'NS',
        text: 'Not Started',
        color: '#64748b'
      };
    },
    [theme.palette.success.main, theme.palette.error.main, theme.palette.warning.main, theme.palette.info.main]
  );

  const summary = useMemo(() => {
    let totalTasks = 0;
    let completedTasks = 0;
    let pendingTasks = 0;
    let myTaskCount = 0;

    for (const meetingData of allTasks) {
      const tasks = Array.isArray(meetingData?.tasks) ? meetingData.tasks : [];
      totalTasks += tasks.length;
      for (const task of tasks) {
        const meta = getStatusMeta(task);
        if (meta.key === 'completed') completedTasks += 1;
        if (meta.key === 'submitted') pendingTasks += 1;
        if (
          currentUserId &&
          String(task.assignedTo?._id || task.assignedTo || '') === currentUserId
        ) {
          myTaskCount += 1;
        }
      }
    }

    return {
      meetings: allTasks.length,
      totalTasks,
      completedTasks,
      pendingTasks,
      myTaskCount
    };
  }, [allTasks, currentUserId, getStatusMeta]);

  const activeFilterCount =
    (sortBy !== 'new_to_old' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (dateRange.from ? 1 : 0) +
    (dateRange.to ? 1 : 0);

  const handleResetFilters = () => {
    setSortBy('new_to_old');
    setStatusFilter('all');
    setDateRange({ from: '', to: '' });
  };

  const handleViewTasks = (meetingData) => {
    setSelectedMeeting(meetingData);
    setDetailsDialog(true);
  };

  // Keep the open dialog synced when fetchTasks reloads updated data
  const activeDialogMeeting = useMemo(() => {
    if (!selectedMeeting) return null;
    const targetId = selectedMeeting.meeting?._id;
    if (!targetId) return selectedMeeting;
    return allTasks.find((m) => m.meeting?._id === targetId) || selectedMeeting;
  }, [allTasks, selectedMeeting]);

  const trackBg =
    theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)';

  const renderTaskCard = (meetingData) => {
    const meeting = meetingData?.meeting || {};
    const tasks = Array.isArray(meetingData?.tasks) ? meetingData.tasks : [];

    const myTask = currentUserId
      ? tasks.find((t) => String(t.assignedTo?._id || t.assignedTo || '') === currentUserId)
      : null;
    const myTaskMeta = myTask ? getStatusMeta(myTask) : null;

    let completedCount = 0;
    let pendingCount = 0;
    let inProgressCount = 0;
    let rejectedCount = 0;

    for (const t of tasks) {
      const m = getStatusMeta(t);
      if (m.key === 'completed') completedCount += 1;
      else if (m.key === 'submitted') pendingCount += 1;
      else if (m.key === 'in_progress') inProgressCount += 1;
      else if (m.key === 'rejected') rejectedCount += 1;
    }

    const completionPercent =
      tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

    const creatorName = `${meeting.createdBy?.firstName || ''} ${
      meeting.createdBy?.lastName || ''
    }`.trim();
    const meetingTimeLabel = formatTime(meeting.meeting_datetime);

    return (
      <Paper
        key={meeting._id || meetingData.meetingId}
        variant="outlined"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 2.5,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          borderColor: myTaskMeta ? alpha(myTaskMeta.color, 0.42) : 'divider',
          borderTopWidth: myTaskMeta ? 3 : 1,
          borderTopColor: myTaskMeta ? myTaskMeta.color : 'divider',
          transition: 'border-color 0.18s ease, transform 0.18s ease',
          '&:hover': {
            borderColor: myTaskMeta ? myTaskMeta.color : 'primary.main',
            transform: 'translateY(-1px)'
          }
        }}
      >
        {/* Top Metadata Band */}
        <Box
          sx={{
            px: 2,
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: myTaskMeta
              ? alpha(myTaskMeta.color, theme.palette.mode === 'dark' ? 0.1 : 0.05)
              : alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.025),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1
          }}
        >
          <Chip
            size="small"
            variant="outlined"
            label={`ID: ${meetingData.meetingId || '—'}`}
            sx={{
              height: 22,
              fontSize: '0.69rem',
              fontWeight: 600,
              borderColor: 'divider',
              bgcolor: 'background.paper',
              color: 'text.secondary'
            }}
          />

          {myTaskMeta ? (
            <Tooltip title={`Your task status: ${myTaskMeta.text}`}>
              <Chip
                size="small"
                label={`You: ${myTaskMeta.text}`}
                sx={{
                  height: 22,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  bgcolor: alpha(myTaskMeta.color, 0.14),
                  color: myTaskMeta.color,
                  border: '1px solid',
                  borderColor: alpha(myTaskMeta.color, 0.35),
                  '& .MuiChip-label': { px: 1 }
                }}
              />
            </Tooltip>
          ) : (
            <Chip
              size="small"
              label={`${tasks.length} task${tasks.length !== 1 ? 's' : ''}`}
              sx={{
                height: 22,
                fontSize: '0.68rem',
                fontWeight: 500,
                bgcolor: 'transparent',
                color: 'text.secondary',
                border: '1px solid',
                borderColor: 'divider'
              }}
            />
          )}
        </Box>

        {/* Body */}
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', flex: 1 }}>
          <Typography
            sx={{
              fontSize: '0.94rem',
              fontWeight: 700,
              lineHeight: 1.35,
              mb: 1.5,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              minHeight: '2.55em'
            }}
          >
            {meetingData.meetingName || 'Untitled Meeting'}
          </Typography>

          <Stack spacing={0.85} sx={{ mb: 1.75 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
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
                {creatorName ? (
                  creatorName.charAt(0).toUpperCase()
                ) : (
                  <PersonOutline sx={{ fontSize: 14 }} />
                )}
              </Avatar>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.78rem' }}
                noWrap
              >
                {creatorName || 'Unknown Organizer'}
              </Typography>
            </Stack>

            <Stack
              direction="row"
              spacing={1.5}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
            >
              <Stack direction="row" spacing={0.65} alignItems="center">
                <CalendarToday sx={{ fontSize: 14, color: 'text.secondary' }} />
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
                  {formatDate(meeting.meeting_datetime)}
                </Typography>
              </Stack>

              {meetingTimeLabel && (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <AccessTime sx={{ fontSize: 14, color: 'text.secondary' }} />
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.76rem' }}
                  >
                    {meetingTimeLabel}
                  </Typography>
                </Stack>
              )}
            </Stack>
          </Stack>

          {/* Task Completion Progress */}
          <Box sx={{ mt: 'auto', mb: 1.75 }}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 0.6 }}
            >
              <Typography
                variant="caption"
                sx={{ fontSize: '0.74rem', fontWeight: 600, color: 'text.primary' }}
              >
                {completedCount} of {tasks.length} completed
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.72rem', fontWeight: 600 }}
              >
                {completionPercent}%
              </Typography>
            </Stack>

            <LinearProgress
              variant="determinate"
              value={completionPercent}
              sx={{
                height: 6,
                borderRadius: 3,
                bgcolor: trackBg,
                '& .MuiLinearProgress-bar': {
                  borderRadius: 3,
                  bgcolor:
                    completionPercent === 100
                      ? theme.palette.success.main
                      : theme.palette.primary.main
                }
              }}
            />

            {(pendingCount > 0 || inProgressCount > 0 || rejectedCount > 0) && (
              <Stack
                direction="row"
                spacing={0.75}
                flexWrap="wrap"
                useFlexGap
                sx={{ mt: 1 }}
              >
                {pendingCount > 0 && (
                  <Chip
                    size="small"
                    label={`${pendingCount} pending`}
                    sx={{
                      height: 20,
                      fontSize: '0.67rem',
                      fontWeight: 500,
                      bgcolor: alpha(theme.palette.warning.main, 0.12),
                      color: theme.palette.warning.main,
                      '& .MuiChip-label': { px: 0.8 }
                    }}
                  />
                )}
                {inProgressCount > 0 && (
                  <Chip
                    size="small"
                    label={`${inProgressCount} in progress`}
                    sx={{
                      height: 20,
                      fontSize: '0.67rem',
                      fontWeight: 500,
                      bgcolor: alpha(theme.palette.info.main, 0.12),
                      color: theme.palette.info.main,
                      '& .MuiChip-label': { px: 0.8 }
                    }}
                  />
                )}
                {rejectedCount > 0 && (
                  <Chip
                    size="small"
                    label={`${rejectedCount} incomplete`}
                    sx={{
                      height: 20,
                      fontSize: '0.67rem',
                      fontWeight: 500,
                      bgcolor: alpha(theme.palette.error.main, 0.12),
                      color: theme.palette.error.main,
                      '& .MuiChip-label': { px: 0.8 }
                    }}
                  />
                )}
              </Stack>
            )}
          </Box>

          <Button
            variant={myTaskMeta ? 'contained' : 'outlined'}
            size="small"
            fullWidth
            endIcon={<ArrowForward sx={{ fontSize: '15px !important' }} />}
            onClick={() => handleViewTasks(meetingData)}
            sx={{
              py: 0.65,
              minHeight: 34,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' },
              '& .MuiButton-endIcon': { ml: 0.5 }
            }}
          >
            View Tasks
          </Button>
        </Box>
      </Paper>
    );
  };

  return (
    <Box sx={{ maxWidth: 1280, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Page Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        spacing={1.5}
        sx={{ mb: 2.25, flexWrap: 'wrap', gap: 1.25 }}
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
            <Assignment sx={{ fontSize: 20 }} />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
              Tasks
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.78rem', display: 'block' }}
            >
              Track action items across meetings. Cards with your assigned tasks are highlighted.
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
          <Tooltip title="Refresh tasks">
            <span>
              <IconButton
                size="small"
                onClick={fetchTasks}
                disabled={loading}
                sx={{
                  width: 34,
                  height: 34,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  '&:hover': { bgcolor: 'action.hover' }
                }}
              >
                <Refresh sx={{ fontSize: 18 }} />
              </IconButton>
            </span>
          </Tooltip>

          <Button
            size="small"
            variant={activeFilterCount > 0 ? 'contained' : 'outlined'}
            startIcon={<FilterList sx={{ fontSize: '16px !important' }} />}
            onClick={(e) => setFilterAnchor(e.currentTarget)}
            sx={{
              px: 1.6,
              py: 0.55,
              minHeight: 34,
              minWidth: 'auto',
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' },
              '& .MuiButton-startIcon': { mr: 0.55, ml: -0.25 }
            }}
          >
            Filter & Sort{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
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
          icon={<LayersOutlined sx={{ fontSize: 18 }} />}
          label="Meetings"
          value={summary.meetings}
          accentColor={theme.palette.primary.main}
        />
        <StatCard
          icon={<PendingActions sx={{ fontSize: 18 }} />}
          label="Total Tasks"
          value={summary.totalTasks}
          accentColor={theme.palette.info.main}
        />
        <StatCard
          icon={<CheckCircleOutline sx={{ fontSize: 18 }} />}
          label="Completed"
          value={summary.completedTasks}
          accentColor={theme.palette.success.main}
        />
        <StatCard
          icon={<TaskAlt sx={{ fontSize: 18 }} />}
          label="Your Tasks"
          value={summary.myTaskCount}
          accentColor={theme.palette.warning.main}
        />
      </Box>

      {/* Quick Status Filter Pills + Active Date/Sort Chips */}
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
            flexWrap: { xs: 'nowrap', md: 'wrap' },
            pb: { xs: 0.25, md: 0 }
          }}
        >
          {STATUS_OPTIONS.map((opt) => {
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

        {activeFilterCount > 0 && (
          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
            {sortBy !== 'new_to_old' && (
              <Chip
                size="small"
                variant="outlined"
                label={`Sort: ${SORT_LABELS[sortBy] || sortBy}`}
                onDelete={() => setSortBy('new_to_old')}
                sx={{ height: 24, fontSize: '0.71rem' }}
              />
            )}
            {dateRange.from && (
              <Chip
                size="small"
                variant="outlined"
                label={`From: ${dateRange.from}`}
                onDelete={() => setDateRange((prev) => ({ ...prev, from: '' }))}
                sx={{ height: 24, fontSize: '0.71rem' }}
              />
            )}
            {dateRange.to && (
              <Chip
                size="small"
                variant="outlined"
                label={`To: ${dateRange.to}`}
                onDelete={() => setDateRange((prev) => ({ ...prev, to: '' }))}
                sx={{ height: 24, fontSize: '0.71rem' }}
              />
            )}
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
                textTransform: 'none'
              }}
            >
              Clear all
            </Button>
          </Stack>
        )}
      </Paper>

      {/* Filter & Sort Popover */}
      <Popover
        anchorEl={filterAnchor}
        open={Boolean(filterAnchor)}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          variant: 'outlined',
          elevation: 0,
          sx: {
            mt: 0.75,
            width: { xs: 'calc(100vw - 32px)', sm: 300 },
            borderRadius: 2,
            p: 2,
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <Typography sx={{ fontSize: '0.88rem', fontWeight: 700 }}>Filter & Sort</Typography>
          <IconButton size="small" onClick={() => setFilterAnchor(null)} sx={{ p: 0.4 }}>
            <Close sx={{ fontSize: 16 }} />
          </IconButton>
        </Stack>

        <Stack spacing={1.75}>
          <Box>
            <Typography component="label" sx={FIELD_LABEL_SX}>
              Sort By
            </Typography>
            <Select
              fullWidth
              size="small"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              sx={COMPACT_SELECT_SX}
            >
              <MenuItem value="new_to_old" sx={{ fontSize: '0.82rem' }}>
                Newest First
              </MenuItem>
              <MenuItem value="old_to_new" sx={{ fontSize: '0.82rem' }}>
                Oldest First
              </MenuItem>
              <MenuItem value="due_date" sx={{ fontSize: '0.82rem' }}>
                Due Date
              </MenuItem>
            </Select>
          </Box>

          <Box>
            <Typography component="label" sx={FIELD_LABEL_SX}>
              Status
            </Typography>
            <Select
              fullWidth
              size="small"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={COMPACT_SELECT_SX}
            >
              {STATUS_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: '0.82rem' }}>
                  {opt.value === 'all' ? 'All Status' : opt.label}
                </MenuItem>
              ))}
            </Select>
          </Box>

          <Box>
            <Typography component="label" sx={FIELD_LABEL_SX}>
              Date Range
            </Typography>
            <Stack spacing={1.1}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="From"
                value={dateRange.from}
                onChange={(e) => setDateRange((prev) => ({ ...prev, from: e.target.value }))}
                InputLabelProps={{ shrink: true }}
                sx={COMPACT_INPUT_SX}
              />
              <TextField
                fullWidth
                size="small"
                type="date"
                label="To"
                value={dateRange.to}
                onChange={(e) => setDateRange((prev) => ({ ...prev, to: e.target.value }))}
                InputLabelProps={{ shrink: true }}
                sx={COMPACT_INPUT_SX}
              />
            </Stack>
          </Box>

          <Divider />

          <Stack direction="row" spacing={1}>
            <Button
              fullWidth
              size="small"
              variant="outlined"
              onClick={handleResetFilters}
              sx={{
                minHeight: 32,
                fontSize: '0.78rem',
                borderRadius: 1.5,
                textTransform: 'none'
              }}
            >
              Reset
            </Button>
            <Button
              fullWidth
              size="small"
              variant="contained"
              onClick={() => setFilterAnchor(null)}
              sx={{
                minHeight: 32,
                fontSize: '0.78rem',
                borderRadius: 1.5,
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { boxShadow: 'none' }
              }}
            >
              Done
            </Button>
          </Stack>
        </Stack>
      </Popover>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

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
            Loading tasks...
          </Typography>
        </Box>
      ) : allTasks.length === 0 ? (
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
          <Typography sx={{ fontSize: '0.92rem', fontWeight: 600, mb: 0.5 }}>
            No tasks found
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.78rem', display: 'block', mb: activeFilterCount > 0 ? 2 : 0 }}
          >
            {activeFilterCount > 0
              ? `No meetings match your current filters${
                  statusFilter !== 'all' ? ` (${STATUS_LABEL_MAP[statusFilter]})` : ''
                }.`
              : 'Tasks created from completed or scheduled meetings will appear here.'}
          </Typography>
          {activeFilterCount > 0 && (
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
          )}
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
          {allTasks.map((meetingData) => renderTaskCard(meetingData))}
        </Box>
      )}

      {activeDialogMeeting && (
        <TaskDetailsDialog
          open={detailsDialog}
          onClose={() => setDetailsDialog(false)}
          meetingData={activeDialogMeeting}
          onRefresh={fetchTasks}
        />
      )}
    </Box>
  );
}