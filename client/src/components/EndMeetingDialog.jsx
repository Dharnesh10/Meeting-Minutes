// client/src/components/EndMeetingDialog.jsx
import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Rating,
  Typography,
  Box,
  Stack,
  Chip,
  Divider,
  Alert,
  Checkbox,
  FormControlLabel,
  IconButton,
  Tooltip,
  Paper
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  CheckCircle,
  CheckCircleOutline,
  RadioButtonUnchecked,
  Close,
  CallSplit,
  Star,
  StarBorder,
  ArrowBack,
  ArrowForward,
  InfoOutlined
} from '@mui/icons-material';

const RATING_LABELS = {
  0: 'Not rated',
  1: 'Poor',
  2: 'Below Average',
  3: 'Average',
  4: 'Good',
  5: 'Excellent'
};

const FIELD_LABEL_SX = {
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'text.primary',
  mb: 0.65,
  display: 'block'
};

const MULTILINE_INPUT_SX = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 1.5,
    fontSize: '0.84rem',
    bgcolor: 'background.paper'
  },
  '& .MuiOutlinedInput-input::placeholder': {
    fontSize: '0.8rem'
  }
};

export default function EndMeetingDialog({
  open,
  onClose,
  onEnd,
  onCreateFollowup,
  meetingName
}) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [step, setStep] = useState(1); // 1: Choose action, 2: End meeting form
  const [action, setAction] = useState(''); // 'end' or 'followup'

  // End meeting form state
  const [completionNotes, setCompletionNotes] = useState('');
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(-1);
  const [feedback, setFeedback] = useState('');
  const [hasUnfinishedItems, setHasUnfinishedItems] = useState(false);

  const resetState = () => {
    setStep(1);
    setAction('');
    setCompletionNotes('');
    setRating(0);
    setHoverRating(-1);
    setFeedback('');
    setHasUnfinishedItems(false);
  };

  useEffect(() => {
    if (open) {
      resetState();
    }
  }, [open]);

  const handleClose = () => {
    resetState();
    onClose?.();
  };

  const handleNext = () => {
    if (action === 'followup') {
      onCreateFollowup?.();
      handleClose();
    } else if (action === 'end') {
      setStep(2);
    }
  };

  const handleEndMeeting = () => {
    onEnd?.({
      completionNotes: completionNotes.trim(),
      rating: rating || 0,
      feedback: feedback.trim()
    });
    handleClose();
  };

  const handleOptionKeyDown = (e, value) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setAction(value);
    }
  };

  const activeRatingValue = hoverRating !== -1 ? hoverRating : rating;
  const headerAccent =
    step === 1 && action === 'followup'
      ? theme.palette.primary.main
      : theme.palette.success.main;

  const optionCards = [
    {
      value: 'end',
      title: 'End Meeting',
      description: 'Meeting objectives are complete. Mark it finished and optionally record notes and a rating.',
      accent: theme.palette.success.main,
      icon: <CheckCircleOutline sx={{ fontSize: 19 }} />
    },
    {
      value: 'followup',
      title: 'Create Follow-up Meeting',
      badge: 'Follow-up',
      description: 'Need more discussion? End this meeting and schedule a linked follow-up session.',
      accent: theme.palette.primary.main,
      icon: <CallSplit sx={{ fontSize: 19 }} />
    }
  ];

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
          bgcolor: alpha(headerAccent, isDark ? 0.09 : 0.035),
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
              bgcolor: alpha(headerAccent, 0.13),
              color: headerAccent,
              flexShrink: 0
            }}
          >
            {step === 1 && action === 'followup' ? (
              <CallSplit sx={{ fontSize: 19 }} />
            ) : (
              <CheckCircleOutline sx={{ fontSize: 19 }} />
            )}
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: '1rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                {step === 1 ? 'End Meeting' : 'Complete Meeting'}
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                label={`Step ${step} of 2`}
                sx={{
                  height: 20,
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  borderColor: 'divider',
                  color: 'text.secondary',
                  bgcolor: 'background.paper',
                  '& .MuiChip-label': { px: 0.8 }
                }}
              />
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.73rem', display: 'block', lineHeight: 1.3 }}
            >
              {step === 1
                ? 'Choose whether to conclude this session or schedule a follow-up.'
                : 'Add optional completion notes, a rating, and feedback.'}
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Close">
          <IconButton
            size="small"
            onClick={handleClose}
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

      {step === 1 ? (
        <>
          <DialogContent
            sx={{
              px: { xs: 2, sm: 2.5 },
              pt: '20px !important',
              pb: 2.25
            }}
          >
            <Stack spacing={2}>
              {meetingName && (
                <Paper
                  variant="outlined"
                  sx={{
                    px: 1.5,
                    py: 1.15,
                    borderRadius: 1.75,
                    bgcolor: 'transparent',
                    borderColor: 'divider',
                    borderLeftWidth: 3,
                    borderLeftColor: headerAccent
                  }}
                >
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.69rem', fontWeight: 600, display: 'block', mb: 0.15 }}
                  >
                    Meeting
                  </Typography>
                  <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, lineHeight: 1.35 }}>
                    {meetingName}
                  </Typography>
                </Paper>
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
                Has this meeting concluded, or do you need to schedule a follow-up session?
              </Alert>

              <Stack spacing={1.25}>
                {optionCards.map((opt) => {
                  const isSelected = action === opt.value;
                  return (
                    <Paper
                      key={opt.value}
                      variant="outlined"
                      role="button"
                      tabIndex={0}
                      onClick={() => setAction(opt.value)}
                      onKeyDown={(e) => handleOptionKeyDown(e, opt.value)}
                      sx={{
                        p: 1.65,
                        borderRadius: 2,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1.35,
                        borderColor: isSelected ? alpha(opt.accent, 0.5) : 'divider',
                        borderLeftWidth: isSelected ? 3 : 1,
                        borderLeftColor: isSelected ? opt.accent : undefined,
                        bgcolor: isSelected
                          ? alpha(opt.accent, isDark ? 0.11 : 0.045)
                          : 'transparent',
                        transition: 'border-color 0.15s ease, background-color 0.15s ease',
                        '&:hover': {
                          borderColor: alpha(opt.accent, 0.5),
                          bgcolor: alpha(opt.accent, isDark ? 0.08 : 0.03)
                        },
                        '&:focus-visible': {
                          outline: `2px solid ${alpha(opt.accent, 0.5)}`,
                          outlineOffset: 1
                        }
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
                          bgcolor: alpha(opt.accent, isSelected ? 0.18 : 0.1),
                          color: isSelected ? opt.accent : 'text.secondary',
                          flexShrink: 0,
                          mt: 0.1
                        }}
                      >
                        {opt.icon}
                      </Box>

                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                          <Typography
                            sx={{
                              fontSize: '0.89rem',
                              fontWeight: 700,
                              color: isSelected ? opt.accent : 'text.primary',
                              lineHeight: 1.3
                            }}
                          >
                            {opt.title}
                          </Typography>
                          {opt.badge && (
                            <Chip
                              size="small"
                              label={opt.badge}
                              sx={{
                                height: 19,
                                fontSize: '0.64rem',
                                fontWeight: 600,
                                bgcolor: alpha(theme.palette.primary.main, 0.12),
                                color: 'primary.main',
                                '& .MuiChip-label': { px: 0.75 }
                              }}
                            />
                          )}
                        </Stack>
                        <Typography
                          color="text.secondary"
                          sx={{ fontSize: '0.78rem', lineHeight: 1.45, mt: 0.35 }}
                        >
                          {opt.description}
                        </Typography>
                      </Box>

                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          mt: 0.4,
                          color: isSelected ? opt.accent : 'text.disabled'
                        }}
                      >
                        {isSelected ? (
                          <CheckCircle sx={{ fontSize: 19 }} />
                        ) : (
                          <RadioButtonUnchecked sx={{ fontSize: 19 }} />
                        )}
                      </Box>
                    </Paper>
                  );
                })}
              </Stack>
            </Stack>
          </DialogContent>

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
              sx={{
                px: 1.9,
                minHeight: 34,
                minWidth: 84,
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
              disabled={!action}
              color={action === 'followup' ? 'primary' : 'success'}
              startIcon={
                action === 'followup' ? (
                  <CallSplit sx={{ fontSize: '15px !important' }} />
                ) : undefined
              }
              endIcon={
                action !== 'followup' ? (
                  <ArrowForward sx={{ fontSize: '15px !important' }} />
                ) : undefined
              }
              onClick={handleNext}
              sx={{
                px: 2.1,
                minHeight: 34,
                minWidth: 126,
                fontSize: '0.8rem',
                fontWeight: 600,
                borderRadius: 1.5,
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { boxShadow: 'none' },
                '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 },
                '& .MuiButton-endIcon': { ml: 0.45, mr: -0.2 }
              }}
            >
              {action === 'followup' ? 'Create Follow-up' : 'Continue'}
            </Button>
          </DialogActions>
        </>
      ) : (
        <>
          <DialogContent
            sx={{
              px: { xs: 2, sm: 2.5 },
              pt: '20px !important',
              pb: 2.25
            }}
          >
            <Stack spacing={2}>
              {/* Completion Notes */}
              <Box>
                <Typography component="label" htmlFor="end-completion-notes" sx={FIELD_LABEL_SX}>
                  Meeting Summary / Completion Notes
                </Typography>
                <TextField
                  id="end-completion-notes"
                  size="small"
                  multiline
                  rows={4}
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Summarize key outcomes, decisions, and next steps..."
                  fullWidth
                  sx={MULTILINE_INPUT_SX}
                />
              </Box>

              <Divider />

              {/* Rating */}
              <Box>
                <Typography component="label" sx={FIELD_LABEL_SX}>
                  How would you rate this meeting?
                </Typography>
                <Paper
                  variant="outlined"
                  sx={{
                    px: 1.5,
                    py: 1.1,
                    borderRadius: 1.75,
                    bgcolor: 'transparent',
                    borderColor: 'divider',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1.25
                  }}
                >
                  <Rating
                    value={rating}
                    onChange={(_, newValue) => setRating(newValue ?? 0)}
                    onChangeActive={(_, newHover) => setHoverRating(newHover)}
                    size="medium"
                    icon={<Star fontSize="inherit" />}
                    emptyIcon={<StarBorder fontSize="inherit" />}
                    sx={{
                      fontSize: '1.55rem',
                      '& .MuiRating-iconFilled': { color: theme.palette.warning.main },
                      '& .MuiRating-iconHover': { color: theme.palette.warning.main },
                      '& .MuiRating-iconEmpty': { color: 'text.disabled' }
                    }}
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={RATING_LABELS[activeRatingValue] || 'Not rated'}
                    sx={{
                      height: 22,
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      borderColor:
                        activeRatingValue > 0
                          ? alpha(theme.palette.warning.main, 0.35)
                          : 'divider',
                      bgcolor:
                        activeRatingValue > 0
                          ? alpha(theme.palette.warning.main, 0.1)
                          : 'transparent',
                      color:
                        activeRatingValue > 0 ? theme.palette.warning.main : 'text.secondary'
                    }}
                  />
                </Paper>
              </Box>

              {/* Feedback */}
              <Box>
                <Typography component="label" htmlFor="end-additional-feedback" sx={FIELD_LABEL_SX}>
                  Additional Feedback{' '}
                  <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                    (optional)
                  </Box>
                </Typography>
                <TextField
                  id="end-additional-feedback"
                  size="small"
                  multiline
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Share any additional thoughts or suggestions..."
                  fullWidth
                  sx={MULTILINE_INPUT_SX}
                />
              </Box>

              {/* Unfinished Items Checkbox */}
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Checkbox
                    size="small"
                    checked={hasUnfinishedItems}
                    onChange={(e) => setHasUnfinishedItems(e.target.checked)}
                    sx={{ p: 0.6, mr: 0.5 }}
                  />
                }
                label={
                  <Typography sx={{ fontSize: '0.81rem', color: 'text.primary' }}>
                    This meeting has unfinished action items or discussions
                  </Typography>
                }
              />

              {hasUnfinishedItems && (
                <Alert
                  severity="warning"
                  sx={{
                    borderRadius: 1.75,
                    fontSize: '0.78rem',
                    py: 0.4,
                    '& .MuiAlert-message': { py: 0.35 }
                  }}
                >
                  Consider creating a follow-up meeting to address remaining items. You can do this from the meeting details page after ending.
                </Alert>
              )}
            </Stack>
          </DialogContent>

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
              startIcon={<ArrowBack sx={{ fontSize: '15px !important' }} />}
              onClick={() => setStep(1)}
              sx={{
                px: 1.65,
                minHeight: 34,
                fontSize: '0.8rem',
                fontWeight: 500,
                borderRadius: 1.5,
                borderColor: 'divider',
                color: 'text.primary',
                textTransform: 'none',
                mr: 'auto',
                '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
              }}
            >
              Back
            </Button>

            <Button
              size="small"
              variant="outlined"
              onClick={handleClose}
              sx={{
                px: 1.8,
                minHeight: 34,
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
              color="success"
              startIcon={<CheckCircleOutline sx={{ fontSize: '15px !important' }} />}
              onClick={handleEndMeeting}
              sx={{
                px: 2.1,
                minHeight: 34,
                minWidth: 128,
                fontSize: '0.8rem',
                fontWeight: 600,
                borderRadius: 1.5,
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { boxShadow: 'none' },
                '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
              }}
            >
              End Meeting
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}