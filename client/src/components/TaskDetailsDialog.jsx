import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { jwtDecode } from 'jwt-decode';
import axios from '../config/axios';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Tabs,
  Tab,
  Box,
  Typography,
  Paper,
  Chip,
  Stack,
  Divider,
  Alert,
  IconButton,
  Tooltip,
  LinearProgress,
  CircularProgress,
  Avatar
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Close,
  PlayArrow,
  Send,
  CheckCircle,
  NotificationsActive,
  History,
  Assignment,
  CalendarToday,
  Refresh,
  FolderOpen,
  TaskAlt,
  ErrorOutline,
  RateReview
} from '@mui/icons-material';
import SubmitTaskDialog from './SubmitTaskDialog';
import ReviewTaskDialog from './ReviewTaskDialog';

function TabPanel({ children, value, index }) {
  if (value !== index) return null;
  return (
    <Box role="tabpanel" sx={{ pt: 2, pb: 0.5 }}>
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

function formatDateTime(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function getPriorityColor(priority, theme) {
  switch (String(priority || '').toLowerCase()) {
    case 'urgent':
      return theme.palette.error.main;
    case 'high':
      return theme.palette.warning.main;
    case 'medium':
      return theme.palette.info.main;
    default:
      return '#64748b';
  }
}

export default function TaskDetailsDialog({ open, onClose, meetingData, onRefresh }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const currentUserId = useMemo(() => getCurrentUserId(), []);

  const [currentTab, setCurrentTab] = useState(0);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitDialog, setSubmitDialog] = useState(false);
  const [reviewDialog, setReviewDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [startingTaskId, setStartingTaskId] = useState(null);
  const [remindingTaskId, setRemindingTaskId] = useState(null);
  const [feedback, setFeedback] = useState(null); // { severity, text }

  const meetingId = meetingData?.meeting?._id || '';
  const creatorId = String(
    meetingData?.meeting?.createdBy?._id || meetingData?.meeting?.createdBy || ''
  );
  const isHost = Boolean(currentUserId && creatorId && creatorId === currentUserId);

  const fetchTasks = useCallback(async () => {
    if (!meetingId) {
      setTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get(`/tasks/meetings/${meetingId}/tasks`);
      setTasks(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      console.error('[TaskDetails] Fetch error:', err);
      setFeedback({
        severity: 'error',
        text: err.message || 'Failed to load tasks for this meeting.'
      });
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    if (open) {
      setCurrentTab(0);
      setFeedback(null);
      fetchTasks();
    }
  }, [open, meetingId, fetchTasks]);

  const handleStartTask = async (taskId) => {
    setStartingTaskId(taskId);
    setFeedback(null);
    try {
      await axios.patch(`/tasks/${taskId}/status`, { status: 'in_progress' });
      await fetchTasks();
      onRefresh?.();
      setFeedback({ severity: 'success', text: 'Task marked as In Progress.' });
    } catch (err) {
      console.error('[TaskDetails] Start task error:', err);
      setFeedback({ severity: 'error', text: err.message || 'Failed to start task.' });
    } finally {
      setStartingTaskId(null);
    }
  };

  const handleSubmitClick = (task) => {
    setSelectedTask(task);
    setSubmitDialog(true);
  };

  const handleReviewClick = (task) => {
    setSelectedTask(task);
    setReviewDialog(true);
  };

  const handleRemindUser = async (task) => {
    setRemindingTaskId(task._id);
    setFeedback(null);
    try {
      await axios.post(`/tasks/${task._id}/remind`);
      const name = `${task.assignedTo?.firstName || ''} ${task.assignedTo?.lastName || ''}`.trim();
      setFeedback({
        severity: 'success',
        text: `Reminder sent to ${name || 'the assignee'}.`
      });
    } catch (err) {
      console.error('[TaskDetails] Remind error:', err);
      setFeedback({ severity: 'error', text: err.message || 'Failed to send reminder.' });
    } finally {
      setRemindingTaskId(null);
    }
  };

  const getStatusMeta = useCallback(
    (task) => {
      const latestSubmission = task?.submissions?.[task.currentSubmission];
      if (task?.status === 'completed' || latestSubmission?.status === 'approved') {
        return { key: 'completed', label: 'Completed', color: theme.palette.success.main };
      }
      if (task?.status === 'rejected' || latestSubmission?.status === 'rejected') {
        return { key: 'rejected', label: 'Rejected', color: theme.palette.error.main };
      }
      if (task?.status === 'submitted' || latestSubmission?.status === 'pending_review') {
        return { key: 'submitted', label: 'Pending Review', color: theme.palette.warning.main };
      }
      if (task?.status === 'in_progress') {
        return { key: 'in_progress', label: 'In Progress', color: theme.palette.info.main };
      }
      return { key: 'not_started', label: 'Not Started', color: '#64748b' };
    },
    [
      theme.palette.success.main,
      theme.palette.error.main,
      theme.palette.warning.main,
      theme.palette.info.main
    ]
  );

  const isMyTask = useCallback(
    (task) =>
      Boolean(
        currentUserId && String(task?.assignedTo?._id || task?.assignedTo || '') === currentUserId
      ),
    [currentUserId]
  );

  const myTasks = useMemo(() => tasks.filter((t) => isMyTask(t)), [tasks, isMyTask]);

  const reviewTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status === 'submitted' &&
          Array.isArray(t.submissions) &&
          t.submissions.some((s) => s.status === 'pending_review')
      ),
    [tasks]
  );

  const notCompletedTasks = useMemo(
    () =>
      tasks
        .filter((t) => ['not_started', 'in_progress', 'rejected', 'submitted'].includes(t.status))
        .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)),
    [tasks]
  );

  const completedCount = useMemo(
    () => tasks.filter((t) => getStatusMeta(t).key === 'completed').length,
    [tasks, getStatusMeta]
  );

  const overdueCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.dueDate &&
          new Date(t.dueDate) < new Date() &&
          getStatusMeta(t).key !== 'completed'
      ).length,
    [tasks, getStatusMeta]
  );

  const completionPercent =
    tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const trackBg = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)';

  const renderTabLabel = (text, count, accentColor) => (
    <Stack direction="row" spacing={0.75} alignItems="center">
      <span>{text}</span>
      <Box
        component="span"
        sx={{
          px: 0.75,
          py: 0.1,
          minWidth: 20,
          borderRadius: 10,
          fontSize: '0.68rem',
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
    </Stack>
  );

  const renderEmptyState = (title, subtitle, icon) => (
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
      <Box sx={{ mb: 0.75, color: 'text.disabled' }}>{icon}</Box>
      <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, mb: 0.35 }}>{title}</Typography>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
        {subtitle}
      </Typography>
    </Box>
  );

  const renderTaskCard = (task, { highlightIfMine = false } = {}) => {
    const statusMeta = getStatusMeta(task);
    const isMine = isMyTask(task);
    const canStart = isMine && task.status === 'not_started';
    const canSubmit = isMine && ['not_started', 'in_progress', 'rejected'].includes(task.status);
    const canReview =
      isHost &&
      task.status === 'submitted' &&
      Array.isArray(task.submissions) &&
      task.submissions.some((s) => s.status === 'pending_review');
    const hasActions = canStart || canSubmit || canReview;
    const isOverdue =
      Boolean(task.dueDate) &&
      new Date(task.dueDate) < new Date() &&
      statusMeta.key !== 'completed';
    const priorityColor = getPriorityColor(task.priority, theme);
    const assigneeName =
      `${task.assignedTo?.firstName || ''} ${task.assignedTo?.lastName || ''}`.trim() ||
      'Unassigned';
    const priorityLabel = task.priority
      ? `${task.priority.charAt(0).toUpperCase()}${task.priority.slice(1).toLowerCase()}`
      : 'Normal';

    return (
      <Paper
        key={task._id}
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2 },
          borderRadius: 2,
          bgcolor: 'background.paper',
          borderColor:
            highlightIfMine && isMine
              ? alpha(theme.palette.primary.main, 0.38)
              : 'divider',
          borderLeftWidth: highlightIfMine && isMine ? 3 : 1,
          borderLeftColor:
            highlightIfMine && isMine ? theme.palette.primary.main : undefined
        }}
      >
        {/* Title + Status */}
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="flex-start"
          spacing={1.25}
          sx={{ mb: 0.75 }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, lineHeight: 1.35 }}>
                {task.title}
              </Typography>
              {highlightIfMine && isMine && (
                <Chip
                  label="My Task"
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    bgcolor: alpha(theme.palette.primary.main, 0.12),
                    color: 'primary.main',
                    '& .MuiChip-label': { px: 0.85 }
                  }}
                />
              )}
            </Stack>
          </Box>

          <Chip
            size="small"
            label={statusMeta.label}
            sx={{
              height: 22,
              fontSize: '0.69rem',
              fontWeight: 600,
              flexShrink: 0,
              bgcolor: alpha(statusMeta.color, 0.13),
              color: statusMeta.color,
              border: '1px solid',
              borderColor: alpha(statusMeta.color, 0.3),
              '& .MuiChip-label': { px: 1 }
            }}
          />
        </Stack>

        {/* Description */}
        {task.description && (
          <Typography
            component="div"
            color="text.secondary"
            sx={{
              fontSize: '0.8rem',
              lineHeight: 1.45,
              mb: 1.25,
              whiteSpace: 'pre-wrap'
            }}
          >
            {task.description}
          </Typography>
        )}

        {/* Metadata Chips */}
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
          <Chip
            size="small"
            variant="outlined"
            avatar={
              <Avatar
                sx={{
                  width: 18,
                  height: 18,
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'primary.main'
                }}
              >
                {assigneeName.charAt(0).toUpperCase()}
              </Avatar>
            }
            label={assigneeName}
            sx={{
              height: 24,
              fontSize: '0.72rem',
              borderColor: 'divider',
              bgcolor: 'transparent'
            }}
          />

          <Chip
            size="small"
            variant="outlined"
            icon={
              isOverdue ? (
                <ErrorOutline sx={{ fontSize: '13px !important', color: `${theme.palette.error.main} !important` }} />
              ) : (
                <CalendarToday sx={{ fontSize: '12px !important' }} />
              )
            }
            label={`Due: ${formatDate(task.dueDate)}${isOverdue ? ' (Overdue)' : ''}`}
            sx={{
              height: 24,
              fontSize: '0.72rem',
              fontWeight: isOverdue ? 600 : 400,
              borderColor: isOverdue ? alpha(theme.palette.error.main, 0.4) : 'divider',
              bgcolor: isOverdue ? alpha(theme.palette.error.main, 0.08) : 'transparent',
              color: isOverdue ? theme.palette.error.main : 'text.secondary'
            }}
          />

          <Box
            sx={{
              px: 1,
              height: 24,
              borderRadius: 4,
              border: '1px solid',
              borderColor: 'divider',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.6,
              fontSize: '0.71rem',
              fontWeight: 500,
              color: 'text.secondary'
            }}
          >
            <Box
              sx={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                bgcolor: priorityColor,
                flexShrink: 0
              }}
            />
            {priorityLabel}
          </Box>
        </Stack>

        {/* Submissions History */}
        {Array.isArray(task.submissions) && task.submissions.length > 0 && (
          <Box sx={{ mt: 1.5 }}>
            <Stack spacing={0.75}>
              {task.submissions.map((submission, idx) => {
                const subAccent =
                  submission.status === 'approved'
                    ? theme.palette.success.main
                    : submission.status === 'rejected'
                      ? theme.palette.error.main
                      : theme.palette.warning.main;
                const subStatusLabel = String(submission.status || 'pending').replace(/_/g, ' ');

                return (
                  <Box
                    key={submission._id || idx}
                    sx={{
                      px: 1.25,
                      py: 0.85,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: alpha(subAccent, 0.28),
                      borderLeftWidth: 3,
                      borderLeftColor: subAccent,
                      bgcolor: alpha(subAccent, isDark ? 0.1 : 0.04)
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                      flexWrap="wrap"
                    >
                      <Stack direction="row" spacing={0.65} alignItems="center">
                        <History sx={{ fontSize: 14, color: subAccent }} />
                        <Box
                          component="span"
                          sx={{ fontSize: '0.73rem', fontWeight: 700, color: 'text.primary' }}
                        >
                          Submission #{idx + 1}
                        </Box>
                        <Box
                          component="span"
                          sx={{
                            fontSize: '0.67rem',
                            fontWeight: 600,
                            textTransform: 'capitalize',
                            color: subAccent
                          }}
                        >
                          • {subStatusLabel}
                        </Box>
                      </Stack>
                      <Box
                        component="span"
                        sx={{ fontSize: '0.68rem', color: 'text.secondary' }}
                      >
                        {formatDateTime(submission.submittedAt)}
                      </Box>
                    </Stack>

                    {submission.reviewNotes && (
                      <Box
                        sx={{
                          mt: 0.45,
                          fontSize: '0.75rem',
                          color: 'text.secondary',
                          lineHeight: 1.4
                        }}
                      >
                        <Box component="strong" sx={{ color: 'text.primary' }}>
                          Review:
                        </Box>{' '}
                        {submission.reviewNotes}
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Stack>
          </Box>
        )}

        {/* Action Buttons */}
        {hasActions && (
          <>
            <Divider sx={{ my: 1.25 }} />
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {canStart && (
                <Button
                  size="small"
                  variant="outlined"
                  disabled={startingTaskId === task._id}
                  startIcon={
                    startingTaskId === task._id ? (
                      <CircularProgress size={13} color="inherit" />
                    ) : (
                      <PlayArrow sx={{ fontSize: '15px !important' }} />
                    )
                  }
                  onClick={() => handleStartTask(task._id)}
                  sx={{
                    px: 1.5,
                    minHeight: 31,
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    '& .MuiButton-startIcon': { mr: 0.4, ml: -0.25 }
                  }}
                >
                  Start Task
                </Button>
              )}

              {canSubmit && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Send sx={{ fontSize: '14px !important' }} />}
                  onClick={() => handleSubmitClick(task)}
                  sx={{
                    px: 1.6,
                    minHeight: 31,
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    boxShadow: 'none',
                    '&:hover': { boxShadow: 'none' },
                    '& .MuiButton-startIcon': { mr: 0.5, ml: -0.25 }
                  }}
                >
                  Submit Proof
                </Button>
              )}

              {canReview && (
                <Button
                  size="small"
                  variant="contained"
                  color="success"
                  startIcon={<CheckCircle sx={{ fontSize: '15px !important' }} />}
                  onClick={() => handleReviewClick(task)}
                  sx={{
                    px: 1.6,
                    minHeight: 31,
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    boxShadow: 'none',
                    '&:hover': { boxShadow: 'none' },
                    '& .MuiButton-startIcon': { mr: 0.45, ml: -0.25 }
                  }}
                >
                  Review
                </Button>
              )}
            </Stack>
          </>
        )}
      </Paper>
    );
  };

  const renderNotCompletedCard = (task) => {
    const statusMeta = getStatusMeta(task);
    const isMine = isMyTask(task);
    const isOverdue = Boolean(task.dueDate) && new Date(task.dueDate) < new Date();
    const assigneeName =
      `${task.assignedTo?.firstName || ''} ${task.assignedTo?.lastName || ''}`.trim() ||
      'Unassigned';
    const isSendingReminder = remindingTaskId === task._id;

    return (
      <Paper
        key={task._id}
        variant="outlined"
        sx={{
          px: 2,
          py: 1.5,
          borderRadius: 2,
          display: 'flex',
          alignItems: { xs: 'flex-start', sm: 'center' },
          justifyContent: 'space-between',
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 1.25,
          bgcolor: isOverdue
            ? alpha(theme.palette.error.main, isDark ? 0.1 : 0.04)
            : 'background.paper',
          borderColor: isOverdue
            ? alpha(theme.palette.error.main, 0.35)
            : 'divider',
          borderLeftWidth: isOverdue ? 3 : 1,
          borderLeftColor: isOverdue ? theme.palette.error.main : undefined
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ mb: 0.65 }}
          >
            <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, lineHeight: 1.3 }}>
              {task.title}
            </Typography>
            <Chip
              size="small"
              label={statusMeta.label}
              sx={{
                height: 20,
                fontSize: '0.67rem',
                fontWeight: 600,
                bgcolor: alpha(statusMeta.color, 0.13),
                color: statusMeta.color,
                border: '1px solid',
                borderColor: alpha(statusMeta.color, 0.3),
                '& .MuiChip-label': { px: 0.85 }
              }}
            />
            {isMine && (
              <Chip
                label="My Task"
                size="small"
                sx={{
                  height: 20,
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'primary.main',
                  '& .MuiChip-label': { px: 0.85 }
                }}
              />
            )}
          </Stack>

          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Stack direction="row" spacing={0.65} alignItems="center">
              <Avatar
                sx={{
                  width: 20,
                  height: 20,
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'primary.main'
                }}
              >
                {assigneeName.charAt(0).toUpperCase()}
              </Avatar>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                {assigneeName}
              </Typography>
            </Stack>

            <Stack direction="row" spacing={0.5} alignItems="center">
              {isOverdue ? (
                <ErrorOutline sx={{ fontSize: 14, color: theme.palette.error.main }} />
              ) : (
                <CalendarToday sx={{ fontSize: 13, color: 'text.secondary' }} />
              )}
              <Typography
                variant="caption"
                sx={{
                  fontSize: '0.75rem',
                  fontWeight: isOverdue ? 600 : 400,
                  color: isOverdue ? theme.palette.error.main : 'text.secondary'
                }}
              >
                Due: {formatDate(task.dueDate)}
                {isOverdue ? ' (Overdue)' : ''}
              </Typography>
            </Stack>
          </Stack>
        </Box>

        {isHost && !isMine && (
          <Tooltip title="Send reminder notification">
            <span>
              <Button
                size="small"
                variant="outlined"
                disabled={isSendingReminder}
                startIcon={
                  isSendingReminder ? (
                    <CircularProgress size={13} color="inherit" />
                  ) : (
                    <NotificationsActive sx={{ fontSize: '15px !important' }} />
                  )
                }
                onClick={() => handleRemindUser(task)}
                sx={{
                  px: 1.4,
                  minHeight: 30,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  borderRadius: 1.5,
                  textTransform: 'none',
                  flexShrink: 0,
                  '& .MuiButton-startIcon': { mr: 0.45, ml: -0.25 }
                }}
              >
                Remind
              </Button>
            </span>
          </Tooltip>
        )}
      </Paper>
    );
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          variant: 'outlined',
          elevation: 0,
          sx: {
            borderRadius: 2.5,
            overflow: 'hidden',
            bgcolor: 'background.paper',
            borderColor: 'divider',
            maxHeight: '88vh'
          }
        }}
      >
        {/* Header */}
        <DialogTitle
          component="div"
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1.65,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5
          }}
        >
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 1.75,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                color: 'primary.main',
                flexShrink: 0
              }}
            >
              <Assignment sx={{ fontSize: 19 }} />
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{ fontSize: '1.02rem', fontWeight: 700, lineHeight: 1.25 }}
                noWrap
              >
                {meetingData?.meetingName || 'Meeting Tasks'}
              </Typography>
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                flexWrap="wrap"
                sx={{ mt: 0.25 }}
              >
                {meetingData?.meetingId && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`ID: ${meetingData.meetingId}`}
                    sx={{
                      height: 19,
                      fontSize: '0.66rem',
                      fontWeight: 600,
                      borderColor: 'divider',
                      bgcolor: 'background.paper',
                      color: 'text.secondary'
                    }}
                  />
                )}
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.73rem' }}>
                  {tasks.length} task{tasks.length !== 1 ? 's' : ''} • {completedCount} completed
                  {overdueCount > 0 ? ` • ${overdueCount} overdue` : ''}
                </Typography>
              </Stack>
            </Box>
          </Stack>

          <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
            <Tooltip title="Refresh tasks">
              <span>
                <IconButton
                  size="small"
                  onClick={fetchTasks}
                  disabled={loading}
                  sx={{
                    width: 32,
                    height: 32,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1.5,
                    bgcolor: 'background.paper'
                  }}
                >
                  <Refresh sx={{ fontSize: 17 }} />
                </IconButton>
              </span>
            </Tooltip>

            <Tooltip title="Close">
              <IconButton
                size="small"
                onClick={onClose}
                sx={{
                  width: 32,
                  height: 32,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper'
                }}
              >
                <Close sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </DialogTitle>

        {/* Body */}
        <DialogContent sx={{ px: { xs: 2, sm: 2.5 }, pt: 2, pb: 2, overflowY: 'auto' }}>
          {feedback && (
            <Alert
              severity={feedback.severity}
              sx={{ mb: 1.75, borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
              onClose={() => setFeedback(null)}
            >
              {feedback.text}
            </Alert>
          )}

          {/* Slim Overall Progress Bar */}
          {!loading && tasks.length > 0 && (
            <Box sx={{ mb: 1.75 }}>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{ mb: 0.55 }}
              >
                <Typography
                  variant="caption"
                  sx={{ fontSize: '0.73rem', fontWeight: 600, color: 'text.primary' }}
                >
                  Overall progress ({completedCount} of {tasks.length} completed)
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
            </Box>
          )}

          {/* Tabs */}
          <Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
            <Tabs
              value={currentTab}
              onChange={(_, v) => setCurrentTab(v)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{
                minHeight: 40,
                '& .MuiTab-root': {
                  minHeight: 40,
                  py: 0.75,
                  px: 1.5,
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  textTransform: 'none'
                }
              }}
            >
              <Tab label={renderTabLabel('All Tasks', tasks.length)} />
              {isHost && (
                <Tab
                  label={renderTabLabel(
                    'Pending Review',
                    reviewTasks.length,
                    reviewTasks.length > 0 ? theme.palette.warning.main : undefined
                  )}
                />
              )}
              <Tab
                label={renderTabLabel(
                  'Not Completed',
                  notCompletedTasks.length,
                  overdueCount > 0 ? theme.palette.error.main : undefined
                )}
              />
            </Tabs>
          </Box>

          {loading ? (
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 1.25,
                py: 6
              }}
            >
              <CircularProgress size={20} />
              <Typography sx={{ fontSize: '0.84rem', color: 'text.secondary' }}>
                Loading tasks...
              </Typography>
            </Box>
          ) : (
            <>
              {/* All Tasks Tab */}
              <TabPanel value={currentTab} index={0}>
                {tasks.length === 0 ? (
                  renderEmptyState(
                    'No tasks for this meeting',
                    'Action items assigned from this meeting will appear here.',
                    <FolderOpen sx={{ fontSize: 34 }} />
                  )
                ) : (
                  <Stack spacing={1.5}>
                    {tasks.map((t) => renderTaskCard(t, { highlightIfMine: true }))}
                  </Stack>
                )}
              </TabPanel>

              {/* Pending Review Tab (Host Only) */}
              {isHost && (
                <TabPanel value={currentTab} index={1}>
                  {reviewTasks.length === 0 ? (
                    renderEmptyState(
                      'No tasks pending review',
                      'Submitted proofs awaiting your approval will show up here.',
                      <RateReview sx={{ fontSize: 34 }} />
                    )
                  ) : (
                    <Stack spacing={1.5}>
                      {reviewTasks.map((t) => renderTaskCard(t, { highlightIfMine: false }))}
                    </Stack>
                  )}
                </TabPanel>
              )}

              {/* Not Completed Tab */}
              <TabPanel value={currentTab} index={isHost ? 2 : 1}>
                {notCompletedTasks.length === 0 ? (
                  renderEmptyState(
                    'All tasks completed',
                    'Every assigned task for this meeting has been marked complete.',
                    <TaskAlt sx={{ fontSize: 34, color: 'success.main' }} />
                  )
                ) : (
                  <Stack spacing={1.25}>
                    {notCompletedTasks.map((t) => renderNotCompletedCard(t))}
                  </Stack>
                )}
              </TabPanel>
            </>
          )}
        </DialogContent>

        {/* Footer */}
        <DialogActions
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1.35,
            borderTop: '1px solid',
            borderColor: 'divider',
            justifyContent: 'space-between',
            gap: 1
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
            {myTasks.length > 0
              ? `${myTasks.length} task${myTasks.length !== 1 ? 's' : ''} assigned to you`
              : isHost
                ? 'Viewing as meeting host'
                : 'Read-only view'}
          </Typography>

          <Button
            variant="outlined"
            size="small"
            onClick={onClose}
            sx={{
              px: 2,
              minHeight: 34,
              minWidth: 84,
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

      {selectedTask && (
        <>
          <SubmitTaskDialog
            open={submitDialog}
            onClose={() => setSubmitDialog(false)}
            task={selectedTask}
            onSuccess={() => {
              fetchTasks();
              onRefresh?.();
            }}
          />
          <ReviewTaskDialog
            open={reviewDialog}
            onClose={() => setReviewDialog(false)}
            task={selectedTask}
            onSuccess={() => {
              fetchTasks();
              onRefresh?.();
            }}
          />
        </>
      )}
    </>
  );
}