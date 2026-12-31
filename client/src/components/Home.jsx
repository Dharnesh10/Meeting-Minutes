// client/src/components/Home.jsx
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../config/axios';
import {
  Paper,
  Typography,
  Box,
  Stack,
  IconButton,
  Tooltip,
  Alert,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Avatar,
  CircularProgress
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Schedule,
  MeetingRoomOutlined,
  Refresh,
  DeleteOutline,
  EditOutlined,
  CheckCircleOutline,
  CancelOutlined,
  PendingActions,
  MoreVert,
  BusinessOutlined,
  VisibilityOutlined,
  CallSplit,
  FilterList,
  ExpandMore,
  VpnKeyOutlined,
  Close,
  EventNote,
  LayersOutlined,
  TaskAlt,
  FolderOpen,
  Check,
  PersonOutline,
  GroupOutlined,
  ArrowForward
} from '@mui/icons-material';

const FILTER_OPTIONS = [
  { value: 'all', label: 'All Meetings' },
  { value: 'created', label: 'Created by Me' },
  { value: 'department', label: 'Department' },
  { value: 'followup', label: 'Follow-up' },
  { value: 'high_priority', label: 'High Priority' },
  { value: 'this_week', label: 'This Week' }
];

const FILTER_LABEL_MAP = FILTER_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.label;
  return acc;
}, {});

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

function getTimingBadge(dt, durationMins, status) {
  if (!dt) return null;
  const start = new Date(dt);
  if (Number.isNaN(start.getTime())) return null;

  if (status === 'completed') return { label: 'Finished', tone: 'neutral' };
  if (status === 'cancelled') return { label: 'Cancelled', tone: 'neutral' };
  if (status === 'rejected') return { label: 'Rejected', tone: 'neutral' };

  const now = new Date();
  const durationMs = (Number(durationMins) || 0) * 60000;
  const end = new Date(start.getTime() + durationMs);

  if (status === 'approved' && durationMs > 0 && now >= start && now <= end) {
    return { label: 'In Progress', tone: 'live' };
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const diffDays = Math.round((startOfTarget - startOfToday) / 86400000);

  if (diffDays === 0) {
    const diffMs = start.getTime() - now.getTime();
    if (diffMs > 0 && diffMs < 60 * 60 * 1000) {
      const mins = Math.max(1, Math.round(diffMs / 60000));
      return { label: `In ${mins}m`, tone: 'active' };
    }
    return { label: 'Today', tone: 'active' };
  }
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

export default function Home({ type = 'all' }) {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortFilter, setSortFilter] = useState('all');
  const [userRole, setUserRole] = useState('');
  const [canApprove, setCanApprove] = useState(false);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [userName, setUserName] = useState(localStorage.getItem('firstName') || 'User');

  // Approval dialog
  const [approvalDialog, setApprovalDialog] = useState({
    open: false,
    meeting: null,
    action: ''
  });
  const [approvalComments, setApprovalComments] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvalBusy, setApprovalBusy] = useState(false);

  // Cancel dialog
  const [cancelDialog, setCancelDialog] = useState({ open: false, meeting: null });
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);

  // Delete confirmation dialog
  const [deleteDialog, setDeleteDialog] = useState({ open: false, meeting: null });
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Menus
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [filterAnchor, setFilterAnchor] = useState(null);

  const fetchPendingApprovalCount = useCallback(async () => {
    try {
      const response = await axios.get('/meetings/pending-count');
      setPendingApprovalCount(typeof response.data?.count === 'number' ? response.data.count : 0);
    } catch (err) {
      console.error('[Home] fetchPendingApprovalCount error:', err);
    }
  }, []);

  const fetchUserInfo = useCallback(async () => {
    try {
      const response = await axios.get('/me');
      const data = response.data || {};
      setUserRole(data.role || '');
      setCanApprove(Boolean(data.canApproveMeetings));

      if (data.firstName && !localStorage.getItem('firstName')) {
        localStorage.setItem('firstName', data.firstName);
        setUserName(data.firstName);
      } else {
        setUserName(data.firstName || localStorage.getItem('firstName') || 'User');
      }

      if (data.canApproveMeetings) {
        fetchPendingApprovalCount();
      }
    } catch (err) {
      console.error('[Home] fetchUserInfo error:', err);
      setUserName(localStorage.getItem('firstName') || 'User');
    }
  }, [fetchPendingApprovalCount]);

  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    try {
      let queryParams = '';

      switch (type) {
        case 'scheduled':
          queryParams = '?status=approved';
          break;
        case 'completed':
          queryParams = '?status=completed';
          break;
        case 'cancelled':
          queryParams = '?status=cancelled';
          break;
        case 'all':
        default:
          queryParams = '';
          break;
      }

      if (sortFilter !== 'all') {
        queryParams += queryParams ? '&' : '?';
        queryParams += `filter=${sortFilter}`;
      }

      const response = await axios.get(`/meetings${queryParams}`);
      setMeetings(Array.isArray(response.data) ? response.data : []);
      setError('');
    } catch (err) {
      console.error('[Home] fetchMeetings error:', err);
      setError(err.message || 'Failed to load meetings');
    } finally {
      setLoading(false);
    }
  }, [type, sortFilter]);

  useEffect(() => {
    fetchUserInfo();
    fetchMeetings();
  }, [fetchUserInfo, fetchMeetings]);

  useEffect(() => {
    if (!canApprove) return;
    const interval = setInterval(fetchPendingApprovalCount, 30000);
    return () => clearInterval(interval);
  }, [canApprove, fetchPendingApprovalCount]);

  const getStatusMeta = useCallback(
    (status) => {
      switch (status) {
        case 'approved':
          return { label: 'Approved', color: theme.palette.success.main };
        case 'pending_approval':
          return { label: 'Approval Pending', color: theme.palette.warning.main };
        case 'completed':
          return { label: 'Completed', color: theme.palette.info.main };
        case 'rejected':
          return { label: 'Rejected', color: theme.palette.error.main };
        case 'cancelled':
          return { label: 'Cancelled', color: '#64748b' };
        default:
          return {
            label: status ? status.replace(/_/g, ' ') : 'Unknown',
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

  const getTimingChipColors = (tone) => {
    switch (tone) {
      case 'live':
        return {
          color: theme.palette.success.main,
          bgcolor: alpha(theme.palette.success.main, isDark ? 0.16 : 0.12),
          borderColor: alpha(theme.palette.success.main, 0.35)
        };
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
    let approved = 0;
    let pending = 0;
    let completed = 0;
    for (const m of meetings) {
      if (m.status === 'approved') approved += 1;
      else if (m.status === 'pending_approval') pending += 1;
      else if (m.status === 'completed') completed += 1;
    }
    return {
      total: meetings.length,
      approved,
      pending,
      completed
    };
  }, [meetings]);

  const getPageTitle = () => {
    switch (type) {
      case 'scheduled':
        return 'Scheduled Meetings';
      case 'completed':
        return 'Completed Meetings';
      case 'cancelled':
        return 'Cancelled Meetings';
      default:
        return `Welcome, ${userName}`;
    }
  };

  const getPageSubtitle = () => {
    switch (type) {
      case 'scheduled':
        return 'Upcoming approved meetings and room schedules.';
      case 'completed':
        return 'Finished meetings, minutes, and follow-up links.';
      case 'cancelled':
        return 'Meetings that have been cancelled.';
      default:
        return 'Overview of your scheduled, pending, and completed meetings.';
    }
  };

  const handleCardClick = (meetingId, event) => {
    if (
      event.target.closest('button') ||
      event.target.closest('.MuiIconButton-root') ||
      event.target.closest('.MuiButton-root')
    ) {
      return;
    }
    navigate(`/meeting-details?id=${meetingId}`);
  };

  const handleMenuOpen = (event, meeting) => {
    event.stopPropagation();
    setMenuAnchor(event.currentTarget);
    setSelectedMeeting(meeting);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setSelectedMeeting(null);
  };

  const handleEdit = (meeting) => {
    handleMenuClose();
    if (meeting?._id) navigate(`/edit-meeting/${meeting._id}`);
  };

  const openCancelDialog = (meeting) => {
    handleMenuClose();
    setCancelReason('');
    setCancelDialog({ open: true, meeting });
  };

  const handleConfirmCancel = async () => {
    const meeting = cancelDialog.meeting;
    if (!meeting?._id || !cancelReason.trim()) return;

    setCancelBusy(true);
    try {
      await axios.post(`/meetings/${meeting._id}/cancel`, { reason: cancelReason.trim() });
      setCancelDialog({ open: false, meeting: null });
      setCancelReason('');
      fetchMeetings();
      setError('');
    } catch (err) {
      console.error('[Home] handleCancel error:', err);
      setError(err.message || 'Failed to cancel meeting');
    } finally {
      setCancelBusy(false);
    }
  };

  const openDeleteDialog = (meeting) => {
    handleMenuClose();
    setDeleteDialog({ open: true, meeting });
  };

  const handleConfirmDelete = async () => {
    const meeting = deleteDialog.meeting;
    if (!meeting?._id) return;

    setDeleteBusy(true);
    try {
      await axios.delete(`/meetings/${meeting._id}`);
      setMeetings((prev) => prev.filter((m) => m._id !== meeting._id));
      setDeleteDialog({ open: false, meeting: null });
      setError('');
      if (canApprove) fetchPendingApprovalCount();
    } catch (err) {
      console.error('[Home] handleDelete error:', err);
      setError(err.message || 'Failed to delete meeting');
    } finally {
      setDeleteBusy(false);
    }
  };

  const openApprovalDialog = (meeting, action, event) => {
    event.stopPropagation();
    setApprovalDialog({ open: true, meeting, action });
    setApprovalComments('');
    setRejectionReason('');
  };

  const closeApprovalDialog = () => {
    if (approvalBusy) return;
    setApprovalDialog({ open: false, meeting: null, action: '' });
  };

  const handleApprove = async () => {
    if (!approvalDialog.meeting?._id) return;
    setApprovalBusy(true);
    try {
      await axios.post(`/meetings/${approvalDialog.meeting._id}/approve`, {
        comments: approvalComments
      });
      setApprovalDialog({ open: false, meeting: null, action: '' });
      fetchMeetings();
      fetchPendingApprovalCount();
      setError('');
    } catch (err) {
      console.error('[Home] handleApprove error:', err);
      setError(err.message || 'Failed to approve meeting');
    } finally {
      setApprovalBusy(false);
    }
  };

  const handleReject = async () => {
    if (!approvalDialog.meeting?._id) return;
    if (!rejectionReason.trim()) {
      setError('Please provide a reason for rejection');
      return;
    }

    setApprovalBusy(true);
    try {
      await axios.post(`/meetings/${approvalDialog.meeting._id}/reject`, {
        reason: rejectionReason.trim()
      });
      setApprovalDialog({ open: false, meeting: null, action: '' });
      fetchMeetings();
      fetchPendingApprovalCount();
      setError('');
    } catch (err) {
      console.error('[Home] handleReject error:', err);
      setError(err.message || 'Failed to reject meeting');
    } finally {
      setApprovalBusy(false);
    }
  };

  const hasPendingBadge = pendingApprovalCount > 0;
  const pendingAccent = hasPendingBadge ? theme.palette.warning.main : '#64748b';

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
            <EventNote sx={{ fontSize: 20 }} />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                {getPageTitle()}
              </Typography>
              {userRole && (
                <Chip
                  label={userRole}
                  size="small"
                  sx={{
                    height: 21,
                    fontSize: '0.67rem',
                    fontWeight: 600,
                    bgcolor: alpha(theme.palette.primary.main, 0.12),
                    color: 'primary.main',
                    '& .MuiChip-label': { px: 0.9 }
                  }}
                />
              )}
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.78rem', display: 'block', mt: 0.15 }}
            >
              {getPageSubtitle()}
            </Typography>
          </Box>
        </Stack>

        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
          sx={{
            width: { xs: '100%', sm: 'auto' },
            justifyContent: { xs: 'flex-start', sm: 'flex-end' }
          }}
        >
          {canApprove && (
            <Tooltip title="Review pending approvals">
              <Button
                size="small"
                variant="outlined"
                startIcon={<PendingActions sx={{ fontSize: '16px !important' }} />}
                onClick={() => navigate('/pending-approvals')}
                sx={{
                  px: 1.35,
                  py: 0.45,
                  minHeight: 34,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  borderRadius: 1.5,
                  textTransform: 'none',
                  borderColor: alpha(pendingAccent, hasPendingBadge ? 0.45 : 0.3),
                  bgcolor: alpha(pendingAccent, isDark ? 0.12 : hasPendingBadge ? 0.08 : 0.04),
                  color: hasPendingBadge ? theme.palette.warning.main : 'text.secondary',
                  '&:hover': {
                    borderColor: pendingAccent,
                    bgcolor: alpha(pendingAccent, isDark ? 0.18 : 0.12)
                  },
                  '& .MuiButton-startIcon': { mr: 0.5, ml: -0.2 }
                }}
              >
                Approvals Pending
                <Box
                  component="span"
                  sx={{
                    ml: 0.85,
                    px: 0.75,
                    py: 0.08,
                    minWidth: 20,
                    borderRadius: 10,
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    lineHeight: 1.45,
                    textAlign: 'center',
                    bgcolor: hasPendingBadge
                      ? theme.palette.warning.main
                      : isDark
                        ? 'rgba(255,255,255,0.12)'
                        : 'rgba(15,23,42,0.08)',
                    color: hasPendingBadge ? '#fff' : 'text.secondary'
                  }}
                >
                  {pendingApprovalCount}
                </Box>
              </Button>
            </Tooltip>
          )}

          <Tooltip title="Refresh meetings">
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
            variant={sortFilter !== 'all' ? 'contained' : 'outlined'}
            startIcon={<FilterList sx={{ fontSize: '16px !important' }} />}
            endIcon={<ExpandMore sx={{ fontSize: '16px !important' }} />}
            onClick={(e) => setFilterAnchor(e.currentTarget)}
            sx={{
              px: 1.5,
              py: 0.5,
              minHeight: 34,
              minWidth: 'auto',
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' },
              '& .MuiButton-startIcon': { mr: 0.5, ml: -0.2 },
              '& .MuiButton-endIcon': { ml: 0.35, mr: -0.35 }
            }}
          >
            {sortFilter === 'all' ? 'Filter' : FILTER_LABEL_MAP[sortFilter] || 'Filter'}
          </Button>
        </Stack>
      </Stack>

      {/* Summary Strip (on All Meetings view) */}
      {type === 'all' && (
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
            label="Total Meetings"
            value={summary.total}
            accentColor={theme.palette.primary.main}
          />
          <StatCard
            icon={<CheckCircleOutline sx={{ fontSize: 18 }} />}
            label="Approved"
            value={summary.approved}
            accentColor={theme.palette.success.main}
          />
          <StatCard
            icon={<PendingActions sx={{ fontSize: 18 }} />}
            label="Pending Approval"
            value={summary.pending}
            accentColor={theme.palette.warning.main}
          />
          <StatCard
            icon={<TaskAlt sx={{ fontSize: 18 }} />}
            label="Completed"
            value={summary.completed}
            accentColor={theme.palette.info.main}
          />
        </Box>
      )}

      {/* Quick Filter Chips Row */}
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
          {FILTER_OPTIONS.map((opt) => {
            const isActive = sortFilter === opt.value;
            return (
              <Chip
                key={opt.value}
                label={opt.value === 'all' ? 'All' : opt.label}
                size="small"
                clickable
                onClick={() => setSortFilter(opt.value)}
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

        {sortFilter !== 'all' && (
          <Button
            size="small"
            onClick={() => setSortFilter('all')}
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
            Reset filter
          </Button>
        )}
      </Paper>

      {/* Filter Dropdown Menu */}
      <Menu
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
            minWidth: 195,
            borderRadius: 2,
            p: 0.5,
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }
        }}
      >
        {FILTER_OPTIONS.map((opt, idx) => {
          const isSelected = sortFilter === opt.value;
          return (
            <React.Fragment key={opt.value}>
              <MenuItem
                selected={isSelected}
                onClick={() => {
                  setSortFilter(opt.value);
                  setFilterAnchor(null);
                }}
                sx={{
                  borderRadius: 1.25,
                  minHeight: 34,
                  px: 1.25,
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 1.5
                }}
              >
                <Typography sx={{ fontSize: '0.8rem', fontWeight: isSelected ? 600 : 500 }}>
                  {opt.label}
                </Typography>
                {isSelected && <Check sx={{ fontSize: 15, color: 'primary.main' }} />}
              </MenuItem>
              {idx === 0 && <Divider sx={{ my: 0.5 }} />}
            </React.Fragment>
          );
        })}
      </Menu>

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
          <Typography sx={{ fontSize: '0.92rem', fontWeight: 600, mb: 0.4 }}>
            No meetings found
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.78rem', display: 'block', mb: sortFilter !== 'all' ? 2 : 0 }}
          >
            {sortFilter !== 'all'
              ? `No meetings match "${FILTER_LABEL_MAP[sortFilter]}".`
              : type === 'completed'
                ? 'No completed meetings yet.'
                : type === 'scheduled'
                  ? 'No upcoming scheduled meetings.'
                  : type === 'cancelled'
                    ? 'No cancelled meetings.'
                    : 'Schedule your first meeting to get started.'}
          </Typography>
          {sortFilter !== 'all' && (
            <Button
              size="small"
              variant="outlined"
              onClick={() => setSortFilter('all')}
              sx={{
                px: 2,
                minHeight: 32,
                fontSize: '0.78rem',
                borderRadius: 1.5,
                textTransform: 'none'
              }}
            >
              Show All Meetings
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
          {meetings.map((meeting) => {
            const statusMeta = getStatusMeta(meeting.status);
            const statusContrast = theme.palette.getContrastText(statusMeta.color);
            const priorityMeta = getPriorityMeta(meeting.priority);
            const showPriority = meeting.priority && meeting.priority !== 'medium';
            const dateParts = getDateParts(meeting.meeting_datetime);
            const timingBadge = getTimingBadge(
              meeting.meeting_datetime,
              meeting.meeting_duration,
              meeting.status
            );
            const timingColors = timingBadge ? getTimingChipColors(timingBadge.tone) : null;
            const creatorName = `${meeting.createdBy?.firstName || ''} ${
              meeting.createdBy?.lastName || ''
            }`.trim();
            const startTimeLabel = formatTime(meeting.meeting_datetime);
            const endDate =
              meeting.meeting_datetime && meeting.meeting_duration
                ? new Date(
                    new Date(meeting.meeting_datetime).getTime() +
                      meeting.meeting_duration * 60000
                  )
                : null;
            const endTimeLabel = endDate ? formatTime(endDate) : '';
            const attendeeCount = Array.isArray(meeting.attendees)
              ? meeting.attendees.length
              : 0;
            const showApprovalActions =
              meeting.status === 'pending_approval' && meeting.approver && canApprove;

            return (
              <Paper
                key={meeting._id}
                variant="outlined"
                onClick={(e) => handleCardClick(meeting._id, e)}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: 2.5,
                  overflow: 'hidden',
                  bgcolor: 'background.paper',
                  borderColor: 'divider',
                  cursor: 'pointer',
                  transition: 'border-color 0.18s ease, transform 0.18s ease',
                  '&:hover': {
                    borderColor: 'primary.main',
                    transform: 'translateY(-1px)',
                    '& .meeting-card-arrow': {
                      color: 'primary.main',
                      transform: 'translateX(2px)'
                    }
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
                    bgcolor: alpha(statusMeta.color, isDark ? 0.1 : 0.045),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1
                  }}
                >
                  <Chip
                    size="small"
                    label={statusMeta.label}
                    sx={{
                      height: 22,
                      fontSize: '0.67rem',
                      fontWeight: 600,
                      bgcolor: alpha(statusMeta.color, 0.14),
                      color: statusMeta.color,
                      border: '1px solid',
                      borderColor: alpha(statusMeta.color, 0.32),
                      '& .MuiChip-label': { px: 0.9 }
                    }}
                  />

                  <Stack direction="row" spacing={0.6} alignItems="center" sx={{ flexShrink: 0 }}>
                    {showPriority && (
                      <Box
                        sx={{
                          px: 0.85,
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
                          fontWeight: 600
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
                    )}

                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuOpen(e, meeting)}
                      sx={{
                        p: 0.4,
                        color: 'text.secondary',
                        '&:hover': {
                          color: 'text.primary',
                          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.14 : 0.08)
                        }
                      }}
                    >
                      <MoreVert sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Stack>
                </Box>

                {/* Main Schedule Hero Block (Replaces /meeting.png) */}
                <Box sx={{ px: 1.75, pt: 1.65 }}>
                  <Box
                    sx={{
                      p: 1.4,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: alpha(statusMeta.color, isDark ? 0.28 : 0.2),
                      bgcolor: alpha(statusMeta.color, isDark ? 0.08 : 0.035),
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5
                    }}
                  >
                    {/* Calendar Date Tile */}
                    <Box
                      sx={{
                        width: 58,
                        flexShrink: 0,
                        borderRadius: 1.5,
                        overflow: 'hidden',
                        border: '1px solid',
                        borderColor: alpha(statusMeta.color, isDark ? 0.42 : 0.3),
                        bgcolor: 'background.paper',
                        textAlign: 'center'
                      }}
                    >
                      <Box
                        sx={{
                          py: 0.28,
                          bgcolor: statusMeta.color,
                          color: statusContrast,
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          lineHeight: 1.25
                        }}
                      >
                        {dateParts.month}
                      </Box>
                      <Box sx={{ py: 0.65, px: 0.5 }}>
                        <Typography
                          sx={{
                            fontSize: '1.35rem',
                            fontWeight: 800,
                            lineHeight: 1.05,
                            color: 'text.primary'
                          }}
                        >
                          {dateParts.day}
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: '0.6rem',
                            fontWeight: 600,
                            letterSpacing: '0.06em',
                            color: 'text.secondary',
                            mt: 0.2,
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
                        sx={{ mb: 0.65 }}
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
                          color: 'text.primary',
                          letterSpacing: '-0.01em'
                        }}
                        noWrap
                      >
                        {startTimeLabel || 'Time TBA'}
                        {endTimeLabel ? ` – ${endTimeLabel}` : ''}
                      </Typography>

                      <Stack direction="row" spacing={0.55} alignItems="center" sx={{ mt: 0.45, minWidth: 0 }}>
                        {meeting.meetingMode === 'offline' ? (
                          <>
                            <MeetingRoomOutlined sx={{ fontSize: 14, color: 'text.secondary', flexShrink: 0 }} />
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem', fontWeight: 500 }} noWrap>
                              {meeting.venue?.name || 'Venue TBA'}
                              {meeting.venue?.code ? ` (${meeting.venue.code})` : ''}
                            </Typography>
                          </>
                        ) : (
                          <>
                            <Schedule sx={{ fontSize: 14, color: 'primary.main', flexShrink: 0 }} />
                            <Typography variant="caption" color="primary.main" sx={{ fontSize: '0.75rem', fontWeight: 600 }} noWrap>
                              Online • LiveKit Call
                            </Typography>
                          </>
                        )}
                      </Stack>
                    </Box>
                  </Box>
                </Box>

                {/* Card Body */}
                <Box
                  sx={{
                    p: 1.75,
                    pt: 1.5,
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    minWidth: 0
                  }}
                >
                  {/* Type, Follow-up & Meeting ID Tags */}
                  <Stack
                    direction="row"
                    spacing={0.6}
                    alignItems="center"
                    flexWrap="wrap"
                    useFlexGap
                    sx={{ mb: 1 }}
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
                    {meeting.meetingid && (
                      <Chip
                        size="small"
                        icon={<VpnKeyOutlined sx={{ fontSize: '11px !important' }} />}
                        label={`#${meeting.meetingid}`}
                        variant="outlined"
                        sx={{
                          height: 20,
                          fontSize: '0.65rem',
                          fontWeight: 500,
                          borderColor: 'divider',
                          color: 'text.secondary',
                          ml: 'auto',
                          '& .MuiChip-label': { px: 0.65 },
                          '& .MuiChip-icon': { ml: 0.5, mr: -0.25, color: 'text.secondary' }
                        }}
                      />
                    )}
                  </Stack>

                  {/* Title */}
                  <Typography
                    sx={{
                      fontSize: '0.98rem',
                      fontWeight: 700,
                      lineHeight: 1.35,
                      mb: 0.55,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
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
                        mb: 1.5,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}
                    >
                      {meeting.meeting_description}
                    </Typography>
                  )}

                  {/* Footer pinned to bottom for equal-height alignment */}
                  <Box sx={{ mt: 'auto' }}>
                    <Divider sx={{ mb: 1.25 }} />

                    {/* Organizer + Details Arrow */}
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                    >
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
                          {creatorName ? (
                            creatorName.charAt(0).toUpperCase()
                          ) : (
                            <PersonOutline sx={{ fontSize: 13 }} />
                          )}
                        </Avatar>
                        <Typography
                          variant="caption"
                          sx={{ fontSize: '0.78rem', color: 'text.primary', fontWeight: 600 }}
                          noWrap
                        >
                          {creatorName || 'Unknown Organizer'}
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

                      <ArrowForward
                        className="meeting-card-arrow"
                        sx={{
                          fontSize: 16,
                          color: 'text.disabled',
                          flexShrink: 0,
                          transition: 'transform 0.18s ease, color 0.18s ease'
                        }}
                      />
                    </Stack>

                    {/* Departments & Optional Attendee Count */}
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
                        <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
                          {Array.isArray(meeting.departments) && meeting.departments.length > 0 && (
                            <>
                              <BusinessOutlined
                                sx={{ fontSize: 14, color: 'text.secondary', mr: 0.15 }}
                              />
                              {meeting.departments.map((dept) => (
                                <Chip
                                  key={dept._id}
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
                          <Stack direction="row" spacing={0.4} alignItems="center" sx={{ color: 'text.secondary' }}>
                            <GroupOutlined sx={{ fontSize: 14 }} />
                            <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>
                              {attendeeCount} {attendeeCount === 1 ? 'attendee' : 'attendees'}
                            </Typography>
                          </Stack>
                        )}
                      </Stack>
                    )}

                    {/* HOD Approval Actions */}
                    {showApprovalActions && (
                      <Box sx={{ pt: 1.4 }}>
                        <Divider sx={{ mb: 1.25 }} />
                        <Stack direction="row" spacing={1}>
                          <Button
                            size="small"
                            variant="contained"
                            color="success"
                            fullWidth
                            startIcon={<CheckCircleOutline sx={{ fontSize: '15px !important' }} />}
                            onClick={(e) => openApprovalDialog(meeting, 'approve', e)}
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
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            fullWidth
                            startIcon={<CancelOutlined sx={{ fontSize: '15px !important' }} />}
                            onClick={(e) => openApprovalDialog(meeting, 'reject', e)}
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
                        </Stack>
                      </Box>
                    )}
                  </Box>
                </Box>
              </Paper>
            );
          })}
        </Box>
      )}

      {/* Card Action Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        PaperProps={{
          variant: 'outlined',
          elevation: 0,
          sx: {
            mt: 0.5,
            minWidth: 175,
            borderRadius: 2,
            p: 0.5,
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }
        }}
      >
        <MenuItem
          onClick={() => {
            const targetId = selectedMeeting?._id;
            handleMenuClose();
            if (targetId) navigate(`/meeting-details?id=${targetId}`);
          }}
          sx={{ borderRadius: 1.25, minHeight: 35, px: 1.25 }}
        >
          <ListItemIcon sx={{ minWidth: 28, color: 'text.secondary' }}>
            <VisibilityOutlined sx={{ fontSize: 17 }} />
          </ListItemIcon>
          <ListItemText
            primary="View Details"
            primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 500 }}
          />
        </MenuItem>

        {selectedMeeting?.status === 'pending_approval' && (
          <MenuItem
            onClick={() => handleEdit(selectedMeeting)}
            sx={{ borderRadius: 1.25, minHeight: 35, px: 1.25 }}
          >
            <ListItemIcon sx={{ minWidth: 28, color: 'text.secondary' }}>
              <EditOutlined sx={{ fontSize: 17 }} />
            </ListItemIcon>
            <ListItemText
              primary="Edit"
              primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 500 }}
            />
          </MenuItem>
        )}

        {selectedMeeting?.status === 'approved' && userRole !== 'HOD' && (
          <MenuItem
            onClick={() => openCancelDialog(selectedMeeting)}
            sx={{ borderRadius: 1.25, minHeight: 35, px: 1.25, color: 'error.main' }}
          >
            <ListItemIcon sx={{ minWidth: 28, color: 'error.main' }}>
              <CancelOutlined sx={{ fontSize: 17 }} />
            </ListItemIcon>
            <ListItemText
              primary="Cancel Meeting"
              primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 500 }}
            />
          </MenuItem>
        )}

        {selectedMeeting?.status === 'pending_approval' && (
          <MenuItem
            onClick={() => openDeleteDialog(selectedMeeting)}
            sx={{ borderRadius: 1.25, minHeight: 35, px: 1.25, color: 'error.main' }}
          >
            <ListItemIcon sx={{ minWidth: 28, color: 'error.main' }}>
              <DeleteOutline sx={{ fontSize: 17 }} />
            </ListItemIcon>
            <ListItemText
              primary="Delete"
              primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 500 }}
            />
          </MenuItem>
        )}
      </Menu>

      {/* Approve / Reject Meeting Dialog */}
      <Dialog
        open={approvalDialog.open}
        onClose={closeApprovalDialog}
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
            bgcolor: alpha(
              approvalDialog.action === 'approve'
                ? theme.palette.success.main
                : theme.palette.error.main,
              isDark ? 0.1 : 0.045
            ),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            {approvalDialog.action === 'approve' ? (
              <CheckCircleOutline sx={{ fontSize: 20, color: 'success.main' }} />
            ) : (
              <CancelOutlined sx={{ fontSize: 20, color: 'error.main' }} />
            )}
            <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>
              {approvalDialog.action === 'approve' ? 'Approve Meeting' : 'Reject Meeting'}
            </Typography>
          </Stack>
          <IconButton size="small" onClick={closeApprovalDialog} disabled={approvalBusy} sx={{ p: 0.4 }}>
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

          {approvalDialog.action === 'approve' ? (
            <TextField
              fullWidth
              size="small"
              multiline
              rows={3}
              label="Comments (optional)"
              placeholder="Add any approval notes..."
              value={approvalComments}
              onChange={(e) => setApprovalComments(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.84rem' } }}
            />
          ) : (
            <TextField
              fullWidth
              size="small"
              multiline
              rows={3}
              label="Reason for rejection"
              placeholder="Explain why this meeting cannot be approved..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              required
              error={!rejectionReason.trim() && approvalDialog.action === 'reject'}
              helperText={
                !rejectionReason.trim() && approvalDialog.action === 'reject'
                  ? 'A reason is required to reject a meeting.'
                  : ''
              }
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.84rem' } }}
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
            onClick={closeApprovalDialog}
            disabled={approvalBusy}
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
            color={approvalDialog.action === 'approve' ? 'success' : 'error'}
            disabled={
              approvalBusy ||
              (approvalDialog.action === 'reject' && !rejectionReason.trim())
            }
            onClick={approvalDialog.action === 'approve' ? handleApprove : handleReject}
            sx={{
              px: 2,
              minHeight: 34,
              minWidth: 96,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' }
            }}
          >
            {approvalBusy ? (
              <CircularProgress size={16} color="inherit" />
            ) : approvalDialog.action === 'approve' ? (
              'Approve'
            ) : (
              'Reject'
            )}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Cancel Meeting Dialog */}
      <Dialog
        open={cancelDialog.open}
        onClose={() => !cancelBusy && setCancelDialog({ open: false, meeting: null })}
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
            bgcolor: alpha(theme.palette.error.main, isDark ? 0.1 : 0.045),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <CancelOutlined sx={{ fontSize: 20, color: 'error.main' }} />
            <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Cancel Meeting</Typography>
          </Stack>
          <IconButton
            size="small"
            disabled={cancelBusy}
            onClick={() => setCancelDialog({ open: false, meeting: null })}
            sx={{ p: 0.4 }}
          >
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 2.25, pt: 2, pb: 1.5 }}>
          {cancelDialog.meeting?.meeting_name && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mb: 1.5, fontSize: '0.78rem' }}
            >
              Meeting:{' '}
              <Box component="strong" sx={{ color: 'text.primary' }}>
                {cancelDialog.meeting.meeting_name}
              </Box>
            </Typography>
          )}
          <TextField
            fullWidth
            size="small"
            multiline
            rows={3}
            label="Reason for cancellation"
            placeholder="Share why this meeting is being cancelled..."
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            required
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.5, fontSize: '0.84rem' } }}
          />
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
            disabled={cancelBusy}
            onClick={() => setCancelDialog({ open: false, meeting: null })}
            sx={{
              px: 1.75,
              minHeight: 34,
              fontSize: '0.8rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Keep Meeting
          </Button>
          <Button
            size="small"
            variant="contained"
            color="error"
            disabled={cancelBusy || !cancelReason.trim()}
            onClick={handleConfirmCancel}
            sx={{
              px: 2,
              minHeight: 34,
              minWidth: 112,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' }
            }}
          >
            {cancelBusy ? <CircularProgress size={16} color="inherit" /> : 'Cancel Meeting'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialog.open}
        onClose={() => !deleteBusy && setDeleteDialog({ open: false, meeting: null })}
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
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Delete Meeting</Typography>
          <IconButton
            size="small"
            disabled={deleteBusy}
            onClick={() => setDeleteDialog({ open: false, meeting: null })}
            sx={{ p: 0.4 }}
          >
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 2.25, py: 2 }}>
          <Typography sx={{ fontSize: '0.84rem' }}>
            Are you sure you want to delete{' '}
            <Box component="strong">{deleteDialog.meeting?.meeting_name || 'this meeting'}</Box>?
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
            This action cannot be undone.
          </Typography>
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
            disabled={deleteBusy}
            onClick={() => setDeleteDialog({ open: false, meeting: null })}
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
            color="error"
            disabled={deleteBusy}
            onClick={handleConfirmDelete}
            sx={{
              px: 2,
              minHeight: 34,
              minWidth: 88,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' }
            }}
          >
            {deleteBusy ? <CircularProgress size={16} color="inherit" /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}