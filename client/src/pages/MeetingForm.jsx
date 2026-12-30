import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Stack,
  Tooltip,
  Avatar,
  Alert
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  EditOutlined,
  MeetingRoomOutlined,
  BusinessOutlined,
  DescriptionOutlined,
  GroupOutlined,
  RecordVoiceOverOutlined,
  Stop,
  CallSplit,
  VpnKeyOutlined,
  EventNote,
  Close,
  CheckCircleOutline,
  AccessTime,
  Schedule
} from '@mui/icons-material';

function getDateParts(dateStr) {
  if (!dateStr) return { month: '—', day: '—', weekday: '' };
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? `${dateStr}T00:00:00`
    : dateStr;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return { month: '—', day: '—', weekday: '' };
  return {
    month: d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase(),
    day: String(d.getDate()).padStart(2, '0'),
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase()
  };
}

function formatReadableDate(dateStr) {
  if (!dateStr) return '—';
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? `${dateStr}T00:00:00`
    : dateStr;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getInitials(label = '') {
  const clean = String(label).replace(/^(mr|mrs|ms|dr)\.?\s+/i, '').trim();
  if (!clean) return 'U';
  const parts = clean.split(/[\s.@]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 1).toUpperCase();
}

function SectionCard({ icon, title, subtitle, action, children }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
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
          px: { xs: 1.75, sm: 2.25 },
          py: 1.35,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.25,
          flexWrap: 'wrap'
        }}
      >
        <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              color: 'primary.main',
              flexShrink: 0
            }}
          >
            {icon}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
              {title}
            </Typography>
            {subtitle && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.73rem', display: 'block', lineHeight: 1.3 }}
              >
                {subtitle}
              </Typography>
            )}
          </Box>
        </Stack>
        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Box>
      <Box sx={{ p: { xs: 1.75, sm: 2.25 } }}>{children}</Box>
    </Paper>
  );
}

const Details = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [openConfirm, setOpenConfirm] = useState(false);
  const [status, setStatus] = useState('active');
  const [endedNotice, setEndedNotice] = useState(false);

  // Dummy data
  const meetingdetails = {
    meetingid: '12345',
    title: 'Project Review',
    mid: '87654',
    dept: 'IT Department',
    host: 'Mr. Asdf',
    date: '2024-10-21',
    time: '11:00 AM',
    minutetaker: 'Jane Doe',
    venue: 'Seminar Hall',
    description:
      'This meeting is to review the progress of the Q4 project milestones, discuss blockers, and assign new tasks. Please prepare the required documents beforehand.',
    members: ['john.doe@bitsaty.com', 'jane.smith@bitsaty.com', 'alex@bitsaty.com'],
    status
  };

  const isCompleted = meetingdetails.status === 'completed';
  const statusColor = isCompleted ? theme.palette.info.main : theme.palette.success.main;
  const statusLabel = isCompleted ? 'Completed' : 'Active';
  const dateParts = getDateParts(meetingdetails.date);

  const handleConfirmEnd = () => {
    setStatus('completed');
    setOpenConfirm(false);
    setEndedNotice(true);
  };

  return (
    <Box sx={{ maxWidth: 1080, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Page Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        flexWrap="wrap"
        gap={1.5}
        sx={{ mb: 2.25 }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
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
              <Typography
                sx={{ fontSize: { xs: '1.05rem', sm: '1.16rem' }, fontWeight: 700, lineHeight: 1.25 }}
                noWrap
              >
                {meetingdetails.title}
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                icon={<VpnKeyOutlined sx={{ fontSize: '11px !important' }} />}
                label={`MID: ${meetingdetails.mid}`}
                sx={{
                  height: 20,
                  fontSize: '0.67rem',
                  fontWeight: 600,
                  borderColor: 'divider',
                  color: 'text.secondary',
                  bgcolor: 'background.paper',
                  '& .MuiChip-label': { px: 0.7 },
                  '& .MuiChip-icon': { ml: 0.5, mr: -0.25, color: 'text.secondary' }
                }}
              />
              <Chip
                size="small"
                icon={
                  isCompleted ? (
                    <CheckCircleOutline
                      sx={{ fontSize: '13px !important', color: `${statusColor} !important` }}
                    />
                  ) : (
                    <AccessTime
                      sx={{ fontSize: '13px !important', color: `${statusColor} !important` }}
                    />
                  )
                }
                label={statusLabel}
                sx={{
                  height: 21,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  bgcolor: alpha(statusColor, 0.13),
                  color: statusColor,
                  border: '1px solid',
                  borderColor: alpha(statusColor, 0.32),
                  '& .MuiChip-label': { px: 0.85 }
                }}
              />
            </Stack>

            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.77rem', display: 'block', mt: 0.2 }}
            >
              {meetingdetails.dept} • {formatReadableDate(meetingdetails.date)} •{' '}
              {meetingdetails.time} • {meetingdetails.venue}
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Edit meeting">
          <IconButton
            size="small"
            color="primary"
            sx={{
              width: 34,
              height: 34,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1.5,
              bgcolor: 'background.paper',
              flexShrink: 0,
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06)
              }
            }}
          >
            <EditOutlined sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      </Stack>

      {endedNotice && (
        <Alert
          severity="success"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setEndedNotice(false)}
        >
          Meeting marked as completed.
        </Alert>
      )}

      {/* Main Content Grid */}
      <Stack spacing={2.25}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr' },
            gap: 2,
            alignItems: 'start'
          }}
        >
          {/* Left Column: Overview & Description */}
          <SectionCard
            icon={<DescriptionOutlined sx={{ fontSize: 18 }} />}
            title="Meeting Overview"
            subtitle="Schedule, venue, description, and reference IDs"
          >
            {/* Schedule Hero Strip */}
            <Box
              sx={{
                p: 1.45,
                mb: 2,
                borderRadius: 2,
                border: '1px solid',
                borderColor: alpha(statusColor, isDark ? 0.3 : 0.22),
                bgcolor: alpha(statusColor, isDark ? 0.08 : 0.035),
                display: 'flex',
                alignItems: 'center',
                gap: 1.5
              }}
            >
              <Box
                sx={{
                  width: 56,
                  flexShrink: 0,
                  borderRadius: 1.5,
                  overflow: 'hidden',
                  border: '1px solid',
                  borderColor: alpha(statusColor, isDark ? 0.42 : 0.3),
                  bgcolor: 'background.paper',
                  textAlign: 'center'
                }}
              >
                <Box
                  sx={{
                    py: 0.25,
                    bgcolor: statusColor,
                    color: theme.palette.getContrastText(statusColor),
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    lineHeight: 1.25
                  }}
                >
                  {dateParts.month}
                </Box>
                <Box sx={{ py: 0.6 }}>
                  <Typography sx={{ fontSize: '1.3rem', fontWeight: 800, lineHeight: 1.05 }}>
                    {dateParts.day}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: '0.58rem',
                      fontWeight: 600,
                      letterSpacing: '0.06em',
                      color: 'text.secondary',
                      mt: 0.15
                    }}
                  >
                    {dateParts.weekday}
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={0.6} alignItems="center" sx={{ mb: 0.35 }}>
                  <Schedule sx={{ fontSize: 15, color: 'text.secondary' }} />
                  <Typography sx={{ fontSize: '0.94rem', fontWeight: 700 }} noWrap>
                    {meetingdetails.time}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={0.55} alignItems="center" sx={{ minWidth: 0 }}>
                  <MeetingRoomOutlined sx={{ fontSize: 14, color: 'text.secondary', flexShrink: 0 }} />
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.78rem', fontWeight: 500 }}
                    noWrap
                  >
                    {meetingdetails.venue}
                  </Typography>
                </Stack>
              </Box>
            </Box>

            {/* Description */}
            <Box sx={{ mb: 2 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.72rem', fontWeight: 600, display: 'block', mb: 0.65 }}
              >
                Description
              </Typography>
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 1.75,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'transparent',
                  maxHeight: 180,
                  overflowY: 'auto'
                }}
              >
                <Typography sx={{ fontSize: '0.84rem', lineHeight: 1.55, color: 'text.primary' }}>
                  {meetingdetails.description}
                </Typography>
              </Box>
            </Box>

            <Divider sx={{ mb: 1.75 }} />

            {/* Reference Metadata Grid */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                gap: 1.5
              }}
            >
              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                >
                  Meeting ID
                </Typography>
                <Typography sx={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  #{meetingdetails.meetingid}
                </Typography>
              </Box>

              <Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.35 }}
                >
                  MID
                </Typography>
                <Typography sx={{ fontSize: '0.84rem', fontWeight: 600 }}>
                  {meetingdetails.mid}
                </Typography>
              </Box>

              <Box sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.4 }}
                >
                  Department
                </Typography>
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<BusinessOutlined sx={{ fontSize: '12px !important' }} />}
                  label={meetingdetails.dept}
                  sx={{
                    height: 22,
                    fontSize: '0.7rem',
                    fontWeight: 500,
                    borderColor: 'divider'
                  }}
                />
              </Box>
            </Box>
          </SectionCard>

          {/* Right Column: People */}
          <Stack spacing={2}>
            <SectionCard
              icon={<RecordVoiceOverOutlined sx={{ fontSize: 18 }} />}
              title="Host & Minute Taker"
              subtitle="Meeting organizer and assigned scribe"
            >
              <Stack spacing={1.5}>
                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.6 }}
                  >
                    Host
                  </Typography>
                  <Stack direction="row" spacing={1.15} alignItems="center">
                    <Avatar
                      sx={{
                        width: 32,
                        height: 32,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        bgcolor: 'primary.main',
                        color: '#fff',
                        flexShrink: 0
                      }}
                    >
                      {getInitials(meetingdetails.host)}
                    </Avatar>
                    <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }} noWrap>
                      {meetingdetails.host}
                    </Typography>
                  </Stack>
                </Box>

                <Divider />

                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.7rem', fontWeight: 600, display: 'block', mb: 0.6 }}
                  >
                    Minute Taker
                  </Typography>
                  <Stack direction="row" spacing={1.15} alignItems="center">
                    <Avatar
                      sx={{
                        width: 32,
                        height: 32,
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        bgcolor: alpha(theme.palette.primary.main, 0.14),
                        color: 'primary.main',
                        flexShrink: 0
                      }}
                    >
                      {getInitials(meetingdetails.minutetaker)}
                    </Avatar>
                    <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }} noWrap>
                      {meetingdetails.minutetaker}
                    </Typography>
                  </Stack>
                </Box>
              </Stack>
            </SectionCard>

            <SectionCard
              icon={<GroupOutlined sx={{ fontSize: 18 }} />}
              title="Members"
              subtitle={`${meetingdetails.members.length} invited`}
            >
              <Box
                sx={{
                  p: 1.35,
                  borderRadius: 1.75,
                  border: '1px dashed',
                  borderColor: 'divider',
                  bgcolor: 'transparent',
                  maxHeight: 170,
                  overflowY: 'auto'
                }}
              >
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {meetingdetails.members.map((member, i) => (
                    <Chip
                      key={`${member}-${i}`}
                      size="small"
                      variant="outlined"
                      avatar={
                        <Avatar
                          sx={{
                            width: 20,
                            height: 20,
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            bgcolor: alpha(theme.palette.primary.main, 0.14),
                            color: 'primary.main'
                          }}
                        >
                          {getInitials(member)}
                        </Avatar>
                      }
                      label={member}
                      sx={{
                        height: 26,
                        fontSize: '0.73rem',
                        borderColor: 'divider',
                        bgcolor: 'transparent'
                      }}
                    />
                  ))}
                </Stack>
              </Box>
            </SectionCard>
          </Stack>
        </Box>

        {/* Footer Action Bar */}
        <Paper
          variant="outlined"
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1.4,
            borderRadius: 2.5,
            bgcolor: 'background.paper',
            borderColor: 'divider',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.25
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.76rem', display: { xs: 'none', sm: 'block' } }}
          >
            {isCompleted
              ? 'This meeting has been marked as completed.'
              : 'Active meeting — schedule a follow-up or end it when done.'}
          </Typography>

          <Stack
            direction="row"
            spacing={1.25}
            justifyContent="flex-end"
            sx={{ width: { xs: '100%', sm: 'auto' } }}
          >
            <Button
              size="small"
              variant="outlined"
              color="primary"
              startIcon={<CallSplit sx={{ fontSize: '15px !important' }} />}
              sx={{
                flex: { xs: 1, sm: 'initial' },
                px: 2,
                minHeight: 34,
                minWidth: 118,
                fontSize: '0.8rem',
                fontWeight: 600,
                borderRadius: 1.5,
                textTransform: 'none',
                '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
              }}
            >
              Follow Up
            </Button>

            <Button
              size="small"
              variant="contained"
              color="error"
              disabled={isCompleted}
              startIcon={<Stop sx={{ fontSize: '16px !important' }} />}
              onClick={() => setOpenConfirm(true)}
              sx={{
                flex: { xs: 1, sm: 'initial' },
                px: 2,
                minHeight: 34,
                minWidth: 132,
                fontSize: '0.8rem',
                fontWeight: 600,
                borderRadius: 1.5,
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { boxShadow: 'none' },
                '& .MuiButton-startIcon': { mr: 0.45, ml: -0.2 }
              }}
            >
              {isCompleted ? 'Meeting Ended' : 'End Meeting'}
            </Button>
          </Stack>
        </Paper>
      </Stack>

      {/* End Meeting Confirmation Dialog */}
      <Dialog
        open={openConfirm}
        onClose={() => setOpenConfirm(false)}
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
            <Stop sx={{ fontSize: 19, color: 'error.main' }} />
            <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>
              End Meeting
            </Typography>
          </Stack>
          <IconButton size="small" onClick={() => setOpenConfirm(false)} sx={{ p: 0.4 }}>
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 2.25, py: 2 }}>
          <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, mb: 0.5 }}>
            Are you sure you want to end &ldquo;{meetingdetails.title}&rdquo;?
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
            Once ended, the meeting status will be marked as completed.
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
            onClick={() => setOpenConfirm(false)}
            sx={{
              px: 1.8,
              minHeight: 34,
              fontSize: '0.8rem',
              borderRadius: 1.5,
              textTransform: 'none'
            }}
          >
            Close
          </Button>
          <Button
            size="small"
            variant="contained"
            color="error"
            onClick={handleConfirmEnd}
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
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Details;