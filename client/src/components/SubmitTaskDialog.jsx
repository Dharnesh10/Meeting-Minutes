// client/src/components/SubmitTaskDialog.jsx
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
  InputAdornment,
  CircularProgress,
  Chip,
  Divider
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Close,
  Send,
  Link as LinkIcon,
  DeleteOutline,
  OpenInNew,
  CalendarToday,
  InfoOutlined,
  AssignmentTurnedInOutlined,
  Add
} from '@mui/icons-material';

const FIELD_LABEL_SX = {
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'text.primary',
  mb: 0.65,
  display: 'block'
};

const COMPACT_INPUT_SX = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 1.5,
    fontSize: '0.84rem',
    bgcolor: 'background.paper'
  },
  '& .MuiOutlinedInput-input': {
    py: 0.95,
    fontSize: '0.84rem'
  },
  '& .MuiOutlinedInput-input::placeholder': {
    fontSize: '0.8rem'
  },
  '& .MuiOutlinedInput-input::-webkit-input-placeholder': {
    fontSize: '0.8rem'
  }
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

function normalizeAndValidateUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { valid: false, error: 'Paste a link before clicking Add.' };
  if (/\s/.test(trimmed)) return { valid: false, error: 'Links cannot contain spaces.' };

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, error: 'Enter a valid URL (e.g., https://drive.google.com/...).' };
    }
    return { valid: true, url: parsed.toString(), label: trimmed };
  } catch {
    return { valid: false, error: 'Enter a valid URL (e.g., https://drive.google.com/...).' };
  }
}

export default function SubmitTaskDialog({ open, onClose, task, onSuccess }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [newLink, setNewLink] = useState('');
  const [linkError, setLinkError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setDescription('');
      setAttachments([]);
      setNewLink('');
      setLinkError('');
      setError('');
    }
  }, [open, task?._id]);

  const handleClose = () => {
    if (loading) return;
    onClose?.();
  };

  const handleAddLink = () => {
    const result = normalizeAndValidateUrl(newLink);
    if (!result.valid) {
      setLinkError(result.error);
      return;
    }

    if (attachments.some((att) => att.url === result.url)) {
      setLinkError('This link has already been added.');
      return;
    }

    setAttachments((prev) => [
      ...prev,
      { type: 'link', url: result.url, filename: result.label }
    ]);
    setNewLink('');
    setLinkError('');
  };

  const handleRemoveLink = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!task?._id) {
      setError('Task information is missing.');
      return;
    }

    if (!description.trim()) {
      setError('Please provide a description of what you completed.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await axios.post(`/tasks/${task._id}/submit`, {
        description: description.trim(),
        attachments
      });

      setDescription('');
      setAttachments([]);
      setNewLink('');
      setLinkError('');
      onClose?.();
      onSuccess?.();
    } catch (err) {
      console.error('[SubmitTask] Error:', err);
      setError(err?.response?.data?.message || err.message || 'Failed to submit task');
    } finally {
      setLoading(false);
    }
  };

  const priorityColor = getPriorityColor(task?.priority, theme);
  const priorityLabel = task?.priority
    ? `${task.priority.charAt(0).toUpperCase()}${task.priority.slice(1).toLowerCase()}`
    : '';
  const dueDateLabel = formatDate(task?.dueDate);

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
            <AssignmentTurnedInOutlined sx={{ fontSize: 19 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
              Submit Task Proof
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.73rem', display: 'block', lineHeight: 1.3 }}
            >
              Summarize your work and attach supporting links for review.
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
            {(dueDateLabel || priorityLabel) && (
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
                sx={{ mt: 1 }}
              >
                {dueDateLabel && (
                  <Chip
                    size="small"
                    variant="outlined"
                    icon={<CalendarToday sx={{ fontSize: '12px !important' }} />}
                    label={`Due: ${dueDateLabel}`}
                    sx={{
                      height: 22,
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
                      height: 22,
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

          {/* Description Input */}
          <Box>
            <Typography component="label" htmlFor="submit-task-description" sx={FIELD_LABEL_SX}>
              Description of Completion{' '}
              <Box component="span" sx={{ color: 'error.main' }}>
                *
              </Box>
            </Typography>
            <TextField
              id="submit-task-description"
              fullWidth
              size="small"
              multiline
              rows={4}
              placeholder="Explain what you completed, key results, and anything the reviewer should check..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError('');
              }}
              disabled={loading}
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

          <Divider />

          {/* Attachments */}
          <Box>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 0.65 }}
            >
              <Typography component="label" htmlFor="submit-task-link" sx={{ ...FIELD_LABEL_SX, mb: 0 }}>
                Proof Links{' '}
                <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                  (optional)
                </Box>
              </Typography>
              {attachments.length > 0 && (
                <Chip
                  size="small"
                  label={`${attachments.length} added`}
                  sx={{
                    height: 20,
                    fontSize: '0.67rem',
                    fontWeight: 600,
                    bgcolor: alpha(theme.palette.primary.main, 0.12),
                    color: 'primary.main',
                    '& .MuiChip-label': { px: 0.85 }
                  }}
                />
              )}
            </Stack>

            <Stack direction="row" spacing={1} alignItems="flex-start">
              <TextField
                id="submit-task-link"
                fullWidth
                size="small"
                placeholder="https://drive.google.com/... or screenshot/document URL"
                value={newLink}
                disabled={loading}
                error={Boolean(linkError)}
                helperText={linkError || ''}
                onChange={(e) => {
                  setNewLink(e.target.value);
                  if (linkError) setLinkError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddLink();
                  }
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <LinkIcon sx={{ fontSize: 17, color: 'text.secondary' }} />
                    </InputAdornment>
                  )
                }}
                sx={COMPACT_INPUT_SX}
              />

              <Button
                type="button"
                variant="outlined"
                size="small"
                disabled={loading || !newLink.trim()}
                startIcon={<Add sx={{ fontSize: '16px !important' }} />}
                onClick={handleAddLink}
                sx={{
                  px: 1.65,
                  height: 36,
                  minWidth: 'auto',
                  flexShrink: 0,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  borderRadius: 1.5,
                  textTransform: 'none',
                  '& .MuiButton-startIcon': { mr: 0.4, ml: -0.25 }
                }}
              >
                Add
              </Button>
            </Stack>

            {attachments.length > 0 ? (
              <Stack spacing={0.85} sx={{ mt: 1.25 }}>
                {attachments.map((att, idx) => (
                  <Paper
                    key={`${att.url}-${idx}`}
                    variant="outlined"
                    sx={{
                      px: 1.25,
                      py: 0.75,
                      borderRadius: 1.5,
                      bgcolor: 'transparent',
                      borderColor: 'divider',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      minWidth: 0
                    }}
                  >
                    <LinkIcon
                      sx={{ fontSize: 16, color: 'primary.main', flexShrink: 0 }}
                    />
                    <Typography
                      noWrap
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        fontSize: '0.78rem',
                        color: 'text.primary'
                      }}
                    >
                      {att.filename || att.url}
                    </Typography>

                    <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                      <Tooltip title="Open link">
                        <IconButton
                          size="small"
                          component="a"
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          sx={{ p: 0.45, color: 'text.secondary' }}
                        >
                          <OpenInNew sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Remove link">
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={loading}
                            onClick={() => handleRemoveLink(idx)}
                            sx={{ p: 0.45 }}
                          >
                            <DeleteOutline sx={{ fontSize: 16 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            ) : (
              <Box
                sx={{
                  mt: 1.25,
                  py: 1.5,
                  px: 2,
                  borderRadius: 1.5,
                  border: '1px dashed',
                  borderColor: 'divider',
                  bgcolor: 'transparent',
                  textAlign: 'center'
                }}
              >
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                  No proof links added yet. Paste a Drive, GitHub, document, or screenshot URL above.
                </Typography>
              </Box>
            )}
          </Box>

          <Alert
            severity="info"
            icon={<InfoOutlined sx={{ fontSize: 17 }} />}
            sx={{
              borderRadius: 1.75,
              fontSize: '0.77rem',
              py: 0.4,
              '& .MuiAlert-message': { py: 0.35 }
            }}
          >
            Include screenshots, final documents, or links to completed work so the host can review it quickly.
          </Alert>
        </Stack>
      </DialogContent>

      {/* Footer */}
      <DialogActions
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.35,
          borderTop: '1px solid',
          borderColor: 'divider',
          gap: 1
        }}
      >
        <Button
          size="small"
          variant="outlined"
          onClick={handleClose}
          disabled={loading}
          sx={{
            px: 2,
            minHeight: 34,
            minWidth: 84,
            fontSize: '0.8rem',
            fontWeight: 500,
            borderRadius: 1.5,
            textTransform: 'none'
          }}
        >
          Cancel
        </Button>

        <Button
          size="small"
          variant="contained"
          disabled={loading || !description.trim()}
          startIcon={
            loading ? (
              <CircularProgress size={14} color="inherit" />
            ) : (
              <Send sx={{ fontSize: '14px !important' }} />
            )
          }
          onClick={handleSubmit}
          sx={{
            px: 2.25,
            minHeight: 34,
            minWidth: 152,
            fontSize: '0.8rem',
            fontWeight: 600,
            borderRadius: 1.5,
            textTransform: 'none',
            boxShadow: 'none',
            '&:hover': { boxShadow: 'none' },
            '& .MuiButton-startIcon': { mr: 0.55, ml: -0.2 }
          }}
        >
          {loading ? 'Submitting...' : 'Submit for Review'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}