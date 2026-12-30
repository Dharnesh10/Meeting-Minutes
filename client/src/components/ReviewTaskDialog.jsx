// client/src/components/ReviewTaskDialog.jsx
import React, { useState, useEffect } from 'react';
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
  Tooltip,
  Chip,
  Divider,
  Avatar,
  CircularProgress
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Close,
  CheckCircleOutline,
  CancelOutlined,
  RateReviewOutlined,
  Link as LinkIcon,
  OpenInNew,
  CalendarToday,
  History
} from '@mui/icons-material';

const FIELD_LABEL_SX = {
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'text.primary',
  mb: 0.65,
  display: 'block'
};

function formatDate(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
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

function getSafeHref(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return '';
  return `https://${trimmed}`;
}

export default function ReviewTaskDialog({ open, onClose, task, onSuccess }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [action, setAction] = useState('');
  const [submittingAction, setSubmittingAction] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setAction('');
      setSubmittingAction('');
      setReviewNotes('');
      setError('');
    }
  }, [open, task?._id]);

  const submissions = Array.isArray(task?.submissions) ? task.submissions : [];
  const submissionIndex =
    typeof task?.currentSubmission === 'number' &&
    task.currentSubmission >= 0 &&
    submissions[task.currentSubmission]
      ? task.currentSubmission
      : submissions.length - 1;
  const latestSubmission = submissionIndex >= 0 ? submissions[submissionIndex] : null;

  const handleClose = () => {
    if (loading) return;
    onClose?.();
  };

  const handleReview = async (reviewAction) => {
    if (!task?._id) {
      setError('Task information is missing.');
      return;
    }

    setAction(reviewAction);

    if (reviewAction === 'reject' && !reviewNotes.trim()) {
      setError('Please provide a reason for rejection.');
      return;
    }

    setLoading(true);
    setSubmittingAction(reviewAction);
    setError('');

    try {
      await axios.post(`/tasks/${task._id}/review`, {
        action: reviewAction,
        reviewNotes: reviewNotes.trim() || undefined
      });

      setAction('');
      setSubmittingAction('');
      setReviewNotes('');
      onClose?.();
      onSuccess?.();
    } catch (err) {
      console.error('[ReviewTask] Error:', err);
      setError(err?.response?.data?.message || err.message || 'Failed to review task');
    } finally {
      setLoading(false);
      setSubmittingAction('');
    }
  };

  const assigneeName =
    `${task?.assignedTo?.firstName || ''} ${task?.assignedTo?.lastName || ''}`.trim();
  const dueDateLabel = formatDate(task?.dueDate);
  const priorityColor = getPriorityColor(task?.priority, theme);
  const priorityLabel = task?.priority
    ? `${task.priority.charAt(0).toUpperCase()}${task.priority.slice(1).toLowerCase()}`
    : '';

  const submissionStatus = String(latestSubmission?.status || 'pending_review').toLowerCase();
  const submissionAccent =
    submissionStatus === 'approved'
      ? theme.palette.success.main
      : submissionStatus === 'rejected'
        ? theme.palette.error.main
        : theme.palette.warning.main;
  const submissionStatusLabel = submissionStatus.replace(/_/g, ' ');
  const isRejectMissingNotes = action === 'reject' && !reviewNotes.trim();

  return (
    <Dialog
      open={open}
      onClose={handleClose}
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
            <RateReviewOutlined sx={{ fontSize: 19 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
              Review Task Submission
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.73rem', display: 'block', lineHeight: 1.3 }}
            >
              Inspect the submitted proof and approve or request revisions.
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

      {/* Content */}
      <DialogContent sx={{ px: { xs: 2, sm: 2.5 }, py: 2.25 }}>
        <Stack spacing={2}>
          {/* Task Summary Box */}
          <Paper
            variant="outlined"
            sx={{
              p: 1.5,
              borderRadius: 2,
              bgcolor: 'transparent',
              borderColor: 'divider',
              borderLeftWidth: 3,
              borderLeftColor: theme.palette.primary.main
            }}
          >
            <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, lineHeight: 1.35 }}>
              {task?.title || 'Untitled Task'}
            </Typography>

            {task?.description && (
              <Typography
                color="text.secondary"
                sx={{
                  fontSize: '0.78rem',
                  lineHeight: 1.45,
                  mt: 0.45,
                  whiteSpace: 'pre-wrap'
                }}
              >
                {task.description}
              </Typography>
            )}

            {(assigneeName || dueDateLabel || priorityLabel) && (
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
                sx={{ mt: 1 }}
              >
                {assigneeName && (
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
                      height: 23,
                      fontSize: '0.7rem',
                      borderColor: 'divider',
                      bgcolor: 'transparent'
                    }}
                  />
                )}

                {dueDateLabel && (
                  <Chip
                    size="small"
                    variant="outlined"
                    icon={<CalendarToday sx={{ fontSize: '12px !important' }} />}
                    label={`Due: ${dueDateLabel}`}
                    sx={{
                      height: 23,
                      fontSize: '0.69rem',
                      borderColor: 'divider',
                      color: 'text.secondary'
                    }}
                  />
                )}

                {priorityLabel && (
                  <Box
                    sx={{
                      px: 0.9,
                      height: 23,
                      borderRadius: 4,
                      border: '1px solid',
                      borderColor: 'divider',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.55,
                      fontSize: '0.69rem',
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
                )}
              </Stack>
            )}
          </Paper>

          {error && (
            <Alert
              severity="error"
              sx={{ borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
              onClose={() => setError('')}
            >
              {error}
            </Alert>
          )}

          {/* Latest Staff Submission */}
          <Box>
            <Typography sx={FIELD_LABEL_SX}>Staff Submission</Typography>

            {latestSubmission ? (
              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  borderColor: alpha(submissionAccent, 0.3),
                  borderLeftWidth: 3,
                  borderLeftColor: submissionAccent,
                  bgcolor: alpha(submissionAccent, isDark ? 0.09 : 0.04)
                }}
              >
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1}
                  flexWrap="wrap"
                  sx={{ mb: 1 }}
                >
                  <Stack direction="row" spacing={0.7} alignItems="center">
                    <History sx={{ fontSize: 15, color: submissionAccent }} />
                    <Typography sx={{ fontSize: '0.76rem', fontWeight: 700, color: 'text.primary' }}>
                      Submission #{submissionIndex + 1}
                    </Typography>
                    <Chip
                      size="small"
                      label={submissionStatusLabel}
                      sx={{
                        height: 19,
                        fontSize: '0.64rem',
                        fontWeight: 600,
                        textTransform: 'capitalize',
                        bgcolor: alpha(submissionAccent, 0.14),
                        color: submissionAccent,
                        '& .MuiChip-label': { px: 0.75 }
                      }}
                    />
                  </Stack>

                  {latestSubmission.submittedAt && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontSize: '0.69rem' }}
                    >
                      {formatDateTime(latestSubmission.submittedAt)}
                    </Typography>
                  )}
                </Stack>

                <Typography
                  sx={{
                    fontSize: '0.82rem',
                    lineHeight: 1.5,
                    color: 'text.primary',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}
                >
                  {latestSubmission.description || 'No description provided.'}
                </Typography>

                {Array.isArray(latestSubmission.attachments) &&
                  latestSubmission.attachments.length > 0 && (
                    <Box sx={{ mt: 1.25 }}>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.6 }}
                      >
                        Attachments ({latestSubmission.attachments.length})
                      </Typography>
                      <Stack spacing={0.7}>
                        {latestSubmission.attachments.map((att, idx) => {
                          const href = getSafeHref(att.url);
                          return (
                            <Paper
                              key={`${att.url || att.filename}-${idx}`}
                              variant="outlined"
                              sx={{
                                px: 1.15,
                                py: 0.65,
                                borderRadius: 1.5,
                                bgcolor: 'background.paper',
                                borderColor: 'divider',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 0.9,
                                minWidth: 0
                              }}
                            >
                              <LinkIcon
                                sx={{ fontSize: 15, color: 'primary.main', flexShrink: 0 }}
                              />
                              <Typography
                                noWrap
                                sx={{
                                  flex: 1,
                                  minWidth: 0,
                                  fontSize: '0.76rem',
                                  color: 'text.primary'
                                }}
                              >
                                {att.filename || att.url || 'Attachment'}
                              </Typography>
                              {href && (
                                <Tooltip title="Open link">
                                  <IconButton
                                    size="small"
                                    component="a"
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    sx={{ p: 0.35, color: 'text.secondary', flexShrink: 0 }}
                                  >
                                    <OpenInNew sx={{ fontSize: 14 }} />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </Paper>
                          );
                        })}
                      </Stack>
                    </Box>
                  )}
              </Paper>
            ) : (
              <Box
                sx={{
                  py: 2.5,
                  px: 2,
                  borderRadius: 1.75,
                  border: '1px dashed',
                  borderColor: 'divider',
                  bgcolor: 'transparent',
                  textAlign: 'center'
                }}
              >
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
                  No submission details available for this task.
                </Typography>
              </Box>
            )}
          </Box>

          <Divider />

          {/* Review Notes */}
          <Box>
            <Typography component="label" htmlFor="review-task-notes" sx={FIELD_LABEL_SX}>
              {action === 'reject' ? (
                <>
                  Reason for Rejection{' '}
                  <Box component="span" sx={{ color: 'error.main' }}>
                    *
                  </Box>
                </>
              ) : (
                <>
                  Review Notes{' '}
                  <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                    (optional for approval, required to reject)
                  </Box>
                </>
              )}
            </Typography>
            <TextField
              id="review-task-notes"
              fullWidth
              size="small"
              multiline
              rows={3}
              placeholder={
                action === 'reject'
                  ? 'Explain clearly what needs to be updated or resubmitted...'
                  : 'Add any feedback or comments for the assignee...'
              }
              value={reviewNotes}
              disabled={loading}
              onChange={(e) => {
                setReviewNotes(e.target.value);
                if (error && e.target.value.trim()) setError('');
              }}
              error={isRejectMissingNotes}
              helperText={
                isRejectMissingNotes
                  ? 'A reason is required before rejecting this submission.'
                  : ''
              }
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 1.5,
                  fontSize: '0.84rem',
                  bgcolor: 'background.paper'
                },
                '& .MuiOutlinedInput-input::placeholder': {
                  fontSize: '0.8rem'
                }
              }}
            />
          </Box>
        </Stack>
      </DialogContent>

      {/* Footer */}
      <DialogActions
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.35,
          borderTop: '1px solid',
          borderColor: 'divider',
          gap: 1,
          flexWrap: 'wrap'
        }}
      >
        <Button
          size="small"
          variant="outlined"
          onClick={handleClose}
          disabled={loading}
          sx={{
            px: 1.9,
            minHeight: 34,
            minWidth: 80,
            fontSize: '0.8rem',
            fontWeight: 500,
            borderRadius: 1.5,
            textTransform: 'none',
            mr: 'auto'
          }}
        >
          Cancel
        </Button>

        <Button
          size="small"
          variant="outlined"
          color="error"
          disabled={loading}
          startIcon={
            submittingAction === 'reject' ? (
              <CircularProgress size={14} color="inherit" />
            ) : (
              <CancelOutlined sx={{ fontSize: '15px !important' }} />
            )
          }
          onClick={() => handleReview('reject')}
          sx={{
            px: 1.85,
            minHeight: 34,
            minWidth: 96,
            fontSize: '0.8rem',
            fontWeight: 600,
            borderRadius: 1.5,
            textTransform: 'none',
            '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
          }}
        >
          {submittingAction === 'reject' ? 'Rejecting...' : 'Reject'}
        </Button>

        <Button
          size="small"
          variant="contained"
          color="success"
          disabled={loading}
          startIcon={
            submittingAction === 'approve' ? (
              <CircularProgress size={14} color="inherit" />
            ) : (
              <CheckCircleOutline sx={{ fontSize: '15px !important' }} />
            )
          }
          onClick={() => handleReview('approve')}
          sx={{
            px: 2,
            minHeight: 34,
            minWidth: 108,
            fontSize: '0.8rem',
            fontWeight: 600,
            borderRadius: 1.5,
            textTransform: 'none',
            boxShadow: 'none',
            '&:hover': { boxShadow: 'none' },
            '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
          }}
        >
          {submittingAction === 'approve' ? 'Approving...' : 'Approve'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}