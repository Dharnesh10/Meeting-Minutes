// client/src/components/CreateTaskDialog.jsx
import React, { useState, useEffect, useMemo } from 'react';
import axios from '../config/axios';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Alert,
  Stack,
  Box,
  Paper,
  IconButton,
  Select,
  MenuItem,
  FormControl,
  Chip,
  Avatar,
  Tooltip,
  Collapse,
  Divider,
  CircularProgress
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Close,
  Add,
  DeleteOutline,
  AssignmentOutlined,
  CalendarToday,
  ExpandMore,
  ExpandLess,
  FormatListBulleted,
  PlaylistAdd,
  InfoOutlined
} from '@mui/icons-material';

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' }
];

const FIELD_LABEL_SX = {
  fontSize: '0.76rem',
  fontWeight: 600,
  color: 'text.primary',
  mb: 0.55,
  display: 'block'
};

const COMPACT_INPUT_SX = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 1.5,
    fontSize: '0.83rem',
    bgcolor: 'background.paper'
  },
  '& .MuiOutlinedInput-input': {
    py: 0.85,
    fontSize: '0.83rem'
  },
  '& .MuiOutlinedInput-input::placeholder': {
    fontSize: '0.79rem'
  },
  '& .MuiOutlinedInput-input::-webkit-input-placeholder': {
    fontSize: '0.79rem'
  }
};

const COMPACT_SELECT_SX = {
  borderRadius: 1.5,
  fontSize: '0.83rem',
  bgcolor: 'background.paper',
  '& .MuiSelect-select': {
    py: 0.85,
    fontSize: '0.83rem',
    display: 'flex',
    alignItems: 'center'
  }
};

function createEmptyTask() {
  return {
    title: '',
    description: '',
    assignedTo: '',
    dueDate: '',
    priority: 'medium'
  };
}

function toLocalDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? `${dateStr}T00:00:00`
    : dateStr;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getInitials(user) {
  const first = user?.firstName?.[0] || '';
  const last = user?.lastName?.[0] || '';
  return `${first}${last}`.toUpperCase() || 'U';
}

function getFullName(user) {
  return `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Unknown User';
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

export default function CreateTaskDialog({ open, onClose, meeting, minutes, onSuccess }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [tasks, setTasks] = useState([createEmptyTask()]);
  const [maxDueDate, setMaxDueDate] = useState('');
  const [maxDueSource, setMaxDueSource] = useState(''); // 'followup' | 'default'
  const [showMinutes, setShowMinutes] = useState(false);
  const [showValidation, setShowValidation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Primitive keys so 2-second polling creating new meeting object refs won't reset the form
  const meetingId = meeting?._id || '';
  const rawFollowupDate = meeting?.followupMeetings?.[0]?.meeting_datetime || '';

  const attendees = useMemo(
    () =>
      Array.isArray(meeting?.attendees)
        ? meeting.attendees.filter((att) => att?.user?._id)
        : [],
    [meeting?.attendees]
  );

  // Reset form state ONLY when opening the dialog or switching to a different meeting
  useEffect(() => {
    if (!open) return;

    setTasks([createEmptyTask()]);
    setError('');
    setShowValidation(false);
    setShowMinutes(false);
  }, [open, meetingId]);

  // Compute max due date independently without resetting user input or reference panel
  useEffect(() => {
    if (!open) return;

    const parsedFollowup = rawFollowupDate ? new Date(rawFollowupDate) : null;

    if (parsedFollowup && !Number.isNaN(parsedFollowup.getTime())) {
      setMaxDueDate(toLocalDateInputValue(parsedFollowup));
      setMaxDueSource('followup');
    } else {
      const thirtyDaysLater = new Date();
      thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
      setMaxDueDate(toLocalDateInputValue(thirtyDaysLater));
      setMaxDueSource('default');
    }
  }, [open, meetingId, rawFollowupDate]);

  const minutesList = useMemo(
    () => (Array.isArray(minutes) ? minutes.filter((m) => m?.content?.trim()) : []),
    [minutes]
  );

  const attendeeMap = useMemo(() => {
    const map = new Map();
    for (const att of attendees) {
      if (att?.user?._id) {
        map.set(String(att.user._id), att.user);
      }
    }
    return map;
  }, [attendees]);

  const isTaskComplete = (task) =>
    Boolean(
      task.title.trim() &&
        task.description.trim() &&
        task.assignedTo &&
        task.dueDate &&
        (!maxDueDate || task.dueDate <= maxDueDate)
    );

  const completeCount = useMemo(
    () => tasks.filter(isTaskComplete).length,
    [tasks, maxDueDate]
  );

  const handleClose = () => {
    if (loading) return;
    onClose?.();
  };

  const addTask = () => {
    setTasks((prev) => [...prev, createEmptyTask()]);
  };

  const removeTask = (index) => {
    setTasks((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const updateTask = (index, field, value) => {
    setTasks((prev) =>
      prev.map((task, i) => (i === index ? { ...task, [field]: value } : task))
    );
    if (error) setError('');
  };

  const handleCreateFromMinute = (minute) => {
    const content = String(minute?.content || '').trim();
    if (!content) return;
    const suggestedTitle =
      content.length > 60 ? `${content.slice(0, 57).trim()}...` : content;

    setTasks((prev) => {
      const emptyIdx = prev.findIndex(
        (t) => !t.title.trim() && !t.description.trim()
      );
      if (emptyIdx >= 0) {
        return prev.map((t, i) =>
          i === emptyIdx ? { ...t, title: suggestedTitle, description: content } : t
        );
      }
      return [
        ...prev,
        { ...createEmptyTask(), title: suggestedTitle, description: content }
      ];
    });
    if (error) setError('');
  };

  const handleSubmit = async () => {
    if (!meetingId) {
      setError('Meeting information is missing.');
      return;
    }

    const hasIncomplete = tasks.some(
      (t) => !t.title.trim() || !t.description.trim() || !t.assignedTo || !t.dueDate
    );
    if (hasIncomplete) {
      setShowValidation(true);
      setError('All tasks must have a title, description, assignee, and due date.');
      return;
    }

    const hasPastMaxDate =
      Boolean(maxDueDate) && tasks.some((t) => t.dueDate > maxDueDate);
    if (hasPastMaxDate) {
      setShowValidation(true);
      setError(
        `Due dates must be on or before ${formatReadableDate(maxDueDate)}.`
      );
      return;
    }

    setLoading(true);
    setError('');

    const payload = tasks.map((t) => ({
      title: t.title.trim(),
      description: t.description.trim(),
      assignedTo: t.assignedTo,
      dueDate: t.dueDate,
      priority: t.priority || 'medium'
    }));

    try {
      await axios.post(`/tasks/meetings/${meetingId}/tasks/bulk`, { tasks: payload });

      setTasks([createEmptyTask()]);
      setShowValidation(false);
      onClose?.();
      onSuccess?.();
    } catch (err) {
      console.error('[CreateTask] Error:', err);
      setError(err?.response?.data?.message || err.message || 'Failed to create tasks.');
    } finally {
      setLoading(false);
    }
  };

  const menuPaperProps = {
    variant: 'outlined',
    elevation: 0,
    sx: {
      mt: 0.5,
      borderRadius: 2,
      maxHeight: 260,
      bgcolor: 'background.paper',
      borderColor: 'divider'
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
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
          py: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.25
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
            <AssignmentOutlined sx={{ fontSize: 19 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                Create Tasks from Meeting
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                label={`${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}
                sx={{
                  height: 20,
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                  color: 'text.secondary',
                  '& .MuiChip-label': { px: 0.8 }
                }}
              />
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.73rem', display: 'block', lineHeight: 1.3 }}
              noWrap
            >
              {meeting?.meeting_name
                ? `Assign action items for "${meeting.meeting_name}"`
                : 'Assign action items to meeting attendees.'}
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Close">
          <span>
            <IconButton
              size="small"
              onClick={handleClose}
              disabled={loading}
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
          </span>
        </Tooltip>
      </DialogTitle>

      {/* Body */}
      <DialogContent
        sx={{
          px: { xs: 2, sm: 2.5 },
          pt: '20px !important',
          pb: 2.25,
          overflowY: 'auto'
        }}
      >
        <Stack spacing={2}>
          {error && (
            <Alert
              severity="error"
              sx={{ borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
              onClose={() => setError('')}
            >
              {error}
            </Alert>
          )}

          <Alert
            severity="info"
            icon={<InfoOutlined sx={{ fontSize: 17 }} />}
            sx={{
              borderRadius: 1.75,
              fontSize: '0.78rem',
              py: 0.4,
              '& .MuiAlert-message': { py: 0.35 }
            }}
          >
            All fields marked with * are required.
            {maxDueDate
              ? ` Due dates must be on or before ${formatReadableDate(maxDueDate)}${
                  maxDueSource === 'followup'
                    ? ' (scheduled follow-up meeting date).'
                    : ' (30-day limit).'
                }`
              : ''}
          </Alert>

          {/* Collapsible Reference Meeting Minutes */}
          {minutesList.length > 0 && (
            <Paper
              variant="outlined"
              sx={{
                borderRadius: 2,
                overflow: 'hidden',
                borderColor: 'divider',
                bgcolor: 'transparent'
              }}
            >
              <Box
                role="button"
                tabIndex={0}
                onClick={() => setShowMinutes((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setShowMinutes((prev) => !prev);
                  }
                }}
                sx={{
                  px: 1.5,
                  py: 1.05,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                  cursor: 'pointer',
                  bgcolor: alpha(theme.palette.primary.main, isDark ? 0.07 : 0.025),
                  '&:hover': {
                    bgcolor: alpha(theme.palette.primary.main, isDark ? 0.11 : 0.05)
                  }
                }}
              >
                <Stack direction="row" spacing={0.85} alignItems="center" sx={{ minWidth: 0 }}>
                  <FormatListBulleted sx={{ fontSize: 17, color: 'primary.main', flexShrink: 0 }} />
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }} noWrap>
                    Reference Meeting Minutes ({minutesList.length})
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                    {showMinutes ? 'Hide' : 'Show'}
                  </Typography>
                  {showMinutes ? (
                    <ExpandLess sx={{ fontSize: 18, color: 'text.secondary' }} />
                  ) : (
                    <ExpandMore sx={{ fontSize: 18, color: 'text.secondary' }} />
                  )}
                </Stack>
              </Box>

              <Collapse in={showMinutes} unmountOnExit>
                <Divider />
                <Box sx={{ p: 1.25, maxHeight: 190, overflowY: 'auto' }}>
                  <Stack spacing={0.75}>
                    {minutesList.map((minute, idx) => (
                      <Box
                        key={minute._id || idx}
                        sx={{
                          px: 1.15,
                          py: 0.8,
                          borderRadius: 1.5,
                          border: '1px solid',
                          borderColor: 'divider',
                          bgcolor: 'transparent',
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 1
                        }}
                      >
                        <Stack direction="row" spacing={0.9} alignItems="flex-start" sx={{ minWidth: 0 }}>
                          <Box
                            sx={{
                              minWidth: 20,
                              height: 20,
                              px: 0.4,
                              borderRadius: 0.75,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              bgcolor: alpha(theme.palette.primary.main, 0.12),
                              color: 'primary.main',
                              fontSize: '0.64rem',
                              fontWeight: 700,
                              flexShrink: 0,
                              mt: 0.1
                            }}
                          >
                            {idx + 1}
                          </Box>
                          <Typography
                            sx={{
                              fontSize: '0.77rem',
                              lineHeight: 1.45,
                              color: 'text.secondary',
                              whiteSpace: 'pre-wrap',
                              overflowWrap: 'anywhere'
                            }}
                          >
                            {minute.content}
                          </Typography>
                        </Stack>

                        <Tooltip title="Create a task from this minute">
                          <IconButton
                            size="small"
                            color="primary"
                            disabled={loading}
                            onClick={() => handleCreateFromMinute(minute)}
                            sx={{
                              width: 26,
                              height: 26,
                              border: '1px solid',
                              borderColor: alpha(theme.palette.primary.main, 0.3),
                              borderRadius: 1.25,
                              flexShrink: 0
                            }}
                          >
                            <PlaylistAdd sx={{ fontSize: 15 }} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Collapse>
            </Paper>
          )}

          {/* Task Form Cards */}
          <Stack spacing={1.75}>
            {tasks.map((task, index) => {
              const priorityColor = getPriorityColor(task.priority, theme);
              const priorityOption =
                PRIORITY_OPTIONS.find((p) => p.value === task.priority) || PRIORITY_OPTIONS[1];
              const titleMissing = showValidation && !task.title.trim();
              const descMissing = showValidation && !task.description.trim();
              const assigneeMissing = showValidation && !task.assignedTo;
              const dateMissing = showValidation && !task.dueDate;
              const dateTooLate =
                showValidation && Boolean(task.dueDate && maxDueDate && task.dueDate > maxDueDate);

              return (
                <Paper
                  key={index}
                  variant="outlined"
                  sx={{
                    p: { xs: 1.5, sm: 1.85 },
                    borderRadius: 2,
                    bgcolor: 'transparent',
                    borderColor: 'divider',
                    borderLeftWidth: 3,
                    borderLeftColor: priorityColor
                  }}
                >
                  {/* Task Card Header */}
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mb: 1.5 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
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
                      <Typography sx={{ fontSize: '0.86rem', fontWeight: 700 }}>
                        Task {index + 1}
                      </Typography>
                      <Box
                        sx={{
                          px: 0.85,
                          height: 20,
                          borderRadius: 4,
                          border: '1px solid',
                          borderColor: alpha(priorityColor, 0.32),
                          bgcolor: alpha(priorityColor, 0.1),
                          color: priorityColor,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.5,
                          fontSize: '0.65rem',
                          fontWeight: 600
                        }}
                      >
                        <Box
                          sx={{
                            width: 5,
                            height: 5,
                            borderRadius: '50%',
                            bgcolor: priorityColor
                          }}
                        />
                        {priorityOption.label}
                      </Box>
                    </Stack>

                    {tasks.length > 1 && (
                      <Tooltip title="Remove task">
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={loading}
                            onClick={() => removeTask(index)}
                            sx={{
                              width: 28,
                              height: 28,
                              border: '1px solid',
                              borderColor: 'divider',
                              borderRadius: 1.25,
                              '&:hover': {
                                borderColor: 'error.main',
                                bgcolor: alpha(theme.palette.error.main, isDark ? 0.14 : 0.06)
                              }
                            }}
                          >
                            <DeleteOutline sx={{ fontSize: 16 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    )}
                  </Stack>

                  <Stack spacing={1.5}>
                    {/* Title */}
                    <Box>
                      <Typography component="label" sx={FIELD_LABEL_SX}>
                        Task Title{' '}
                        <Box component="span" sx={{ color: 'error.main' }}>
                          *
                        </Box>
                      </Typography>
                      <TextField
                        fullWidth
                        size="small"
                        placeholder="e.g., Prepare updated lab schedule"
                        value={task.title}
                        disabled={loading}
                        error={titleMissing}
                        helperText={titleMissing ? 'Task title is required.' : ''}
                        onChange={(e) => updateTask(index, 'title', e.target.value)}
                        sx={COMPACT_INPUT_SX}
                      />
                    </Box>

                    {/* Description */}
                    <Box>
                      <Typography component="label" sx={FIELD_LABEL_SX}>
                        Description{' '}
                        <Box component="span" sx={{ color: 'error.main' }}>
                          *
                        </Box>
                      </Typography>
                      <TextField
                        fullWidth
                        size="small"
                        multiline
                        rows={2}
                        placeholder="Describe what needs to be delivered or completed..."
                        value={task.description}
                        disabled={loading}
                        error={descMissing}
                        helperText={descMissing ? 'Description is required.' : ''}
                        onChange={(e) => updateTask(index, 'description', e.target.value)}
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            borderRadius: 1.5,
                            fontSize: '0.83rem',
                            bgcolor: 'background.paper'
                          },
                          '& .MuiOutlinedInput-input::placeholder': {
                            fontSize: '0.79rem'
                          }
                        }}
                      />
                    </Box>

                    {/* Assignee, Due Date, Priority Responsive Grid */}
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: {
                          xs: '1fr',
                          sm: 'minmax(0, 1.45fr) minmax(0, 1fr) minmax(0, 0.85fr)'
                        },
                        gap: 1.5,
                        alignItems: 'start'
                      }}
                    >
                      {/* Assign To */}
                      <Box sx={{ minWidth: 0 }}>
                        <Typography component="label" sx={FIELD_LABEL_SX}>
                          Assign To{' '}
                          <Box component="span" sx={{ color: 'error.main' }}>
                            *
                          </Box>
                        </Typography>
                        <FormControl fullWidth size="small" error={assigneeMissing}>
                          <Select
                            value={task.assignedTo}
                            displayEmpty
                            disabled={loading}
                            onChange={(e) => updateTask(index, 'assignedTo', e.target.value)}
                            MenuProps={{ PaperProps: menuPaperProps }}
                            sx={COMPACT_SELECT_SX}
                            renderValue={(selected) => {
                              if (!selected) {
                                return (
                                  <Box
                                    component="span"
                                    sx={{ color: 'text.secondary', fontSize: '0.79rem' }}
                                  >
                                    Select attendee...
                                  </Box>
                                );
                              }
                              const u = attendeeMap.get(String(selected));
                              if (!u) return 'Selected user';
                              return (
                                <Stack direction="row" spacing={0.85} alignItems="center" sx={{ minWidth: 0 }}>
                                  <Avatar
                                    sx={{
                                      width: 20,
                                      height: 20,
                                      fontSize: '0.62rem',
                                      fontWeight: 700,
                                      bgcolor: alpha(theme.palette.primary.main, 0.14),
                                      color: 'primary.main',
                                      flexShrink: 0
                                    }}
                                  >
                                    {getInitials(u)}
                                  </Avatar>
                                  <Typography noWrap sx={{ fontSize: '0.82rem' }}>
                                    {getFullName(u)}
                                    {u.facultyId ? ` (${u.facultyId})` : ''}
                                  </Typography>
                                </Stack>
                              );
                            }}
                          >
                            {attendees.length === 0 ? (
                              <MenuItem disabled value="" sx={{ fontSize: '0.8rem' }}>
                                No attendees available
                              </MenuItem>
                            ) : (
                              attendees.map((att) => {
                                const u = att.user;
                                return (
                                  <MenuItem
                                    key={u._id}
                                    value={u._id}
                                    sx={{ fontSize: '0.82rem', py: 0.85, gap: 1 }}
                                  >
                                    <Avatar
                                      sx={{
                                        width: 24,
                                        height: 24,
                                        fontSize: '0.66rem',
                                        fontWeight: 700,
                                        bgcolor: alpha(theme.palette.primary.main, 0.14),
                                        color: 'primary.main',
                                        flexShrink: 0
                                      }}
                                    >
                                      {getInitials(u)}
                                    </Avatar>
                                    <Box sx={{ minWidth: 0 }}>
                                      <Typography sx={{ fontSize: '0.81rem', fontWeight: 500 }} noWrap>
                                        {getFullName(u)}
                                      </Typography>
                                      {u.facultyId && (
                                        <Typography
                                          variant="caption"
                                          color="text.secondary"
                                          sx={{ fontSize: '0.69rem', display: 'block', lineHeight: 1.15 }}
                                        >
                                          {u.facultyId}
                                        </Typography>
                                      )}
                                    </Box>
                                  </MenuItem>
                                );
                              })
                            )}
                          </Select>
                          {assigneeMissing && (
                            <Typography
                              variant="caption"
                              color="error"
                              sx={{ fontSize: '0.7rem', mt: 0.4, ml: 1.75 }}
                            >
                              Please select an assignee.
                            </Typography>
                          )}
                        </FormControl>
                      </Box>

                      {/* Due Date */}
                      <Box sx={{ minWidth: 0 }}>
                        <Typography component="label" sx={FIELD_LABEL_SX}>
                          Due Date{' '}
                          <Box component="span" sx={{ color: 'error.main' }}>
                            *
                          </Box>
                        </Typography>
                        <TextField
                          fullWidth
                          size="small"
                          type="date"
                          value={task.dueDate}
                          disabled={loading}
                          error={dateMissing || dateTooLate}
                          helperText={
                            dateMissing
                              ? 'Due date is required.'
                              : dateTooLate
                                ? `Max: ${formatReadableDate(maxDueDate)}`
                                : ''
                          }
                          onChange={(e) => updateTask(index, 'dueDate', e.target.value)}
                          inputProps={{ max: maxDueDate || undefined }}
                          sx={COMPACT_INPUT_SX}
                        />
                      </Box>

                      {/* Priority */}
                      <Box sx={{ minWidth: 0 }}>
                        <Typography component="label" sx={FIELD_LABEL_SX}>
                          Priority
                        </Typography>
                        <FormControl fullWidth size="small">
                          <Select
                            value={task.priority}
                            disabled={loading}
                            onChange={(e) => updateTask(index, 'priority', e.target.value)}
                            MenuProps={{ PaperProps: menuPaperProps }}
                            sx={COMPACT_SELECT_SX}
                            renderValue={(selected) => {
                              const opt =
                                PRIORITY_OPTIONS.find((p) => p.value === selected) ||
                                PRIORITY_OPTIONS[1];
                              const dotColor = getPriorityColor(opt.value, theme);
                              return (
                                <Stack direction="row" spacing={0.75} alignItems="center">
                                  <Box
                                    sx={{
                                      width: 7,
                                      height: 7,
                                      borderRadius: '50%',
                                      bgcolor: dotColor,
                                      flexShrink: 0
                                    }}
                                  />
                                  <Box component="span" sx={{ fontSize: '0.82rem' }}>
                                    {opt.label}
                                  </Box>
                                </Stack>
                              );
                            }}
                          >
                            {PRIORITY_OPTIONS.map((opt) => {
                              const dotColor = getPriorityColor(opt.value, theme);
                              return (
                                <MenuItem
                                  key={opt.value}
                                  value={opt.value}
                                  sx={{ fontSize: '0.82rem', gap: 1 }}
                                >
                                  <Box
                                    sx={{
                                      width: 7,
                                      height: 7,
                                      borderRadius: '50%',
                                      bgcolor: dotColor,
                                      flexShrink: 0
                                    }}
                                  />
                                  {opt.label}
                                </MenuItem>
                              );
                            })}
                          </Select>
                        </FormControl>
                      </Box>
                    </Box>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>

          {/* Add Another Task */}
          <Button
            type="button"
            variant="outlined"
            size="small"
            disabled={loading}
            startIcon={<Add sx={{ fontSize: '16px !important' }} />}
            onClick={addTask}
            sx={{
              alignSelf: 'flex-start',
              px: 1.85,
              minHeight: 34,
              fontSize: '0.79rem',
              fontWeight: 600,
              borderRadius: 1.5,
              borderStyle: 'dashed',
              borderColor: 'divider',
              bgcolor: 'transparent',
              color: 'primary.main',
              textTransform: 'none',
              '&:hover': {
                borderStyle: 'dashed',
                borderColor: 'primary.main',
                bgcolor: alpha(theme.palette.primary.main, isDark ? 0.1 : 0.04)
              },
              '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
            }}
          >
            Add Another Task
          </Button>
        </Stack>
      </DialogContent>

      {/* Footer */}
      <DialogActions
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.35,
          borderTop: '1px solid',
          borderColor: 'divider',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1
        }}
      >
        <Stack direction="row" spacing={0.65} alignItems="center">
          <CalendarToday sx={{ fontSize: 13, color: 'text.secondary' }} />
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            {completeCount} of {tasks.length} ready to assign
          </Typography>
        </Stack>

        <Stack direction="row" spacing={1}>
          <Button
            size="small"
            variant="outlined"
            onClick={handleClose}
            disabled={loading}
            sx={{
              px: 1.9,
              minHeight: 34,
              minWidth: 82,
              fontSize: '0.8rem',
              fontWeight: 500,
              borderRadius: 1.5,
              borderColor: 'divider',
              color: 'text.primary',
              textTransform: 'none'
            }}
          >
            Cancel
          </Button>

          <Button
            size="small"
            variant="contained"
            disabled={loading}
            startIcon={
              loading ? <CircularProgress size={14} color="inherit" /> : undefined
            }
            onClick={handleSubmit}
            sx={{
              px: 2.15,
              minHeight: 34,
              minWidth: 138,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' }
            }}
          >
            {loading
              ? 'Creating...'
              : `Assign ${tasks.length} Task${tasks.length > 1 ? 's' : ''}`}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}