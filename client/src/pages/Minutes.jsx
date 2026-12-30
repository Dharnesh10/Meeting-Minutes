import React, { useState, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  IconButton,
  Stack,
  Chip,
  Tooltip,
  LinearProgress
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Add,
  EditOutlined,
  DeleteOutline,
  Check,
  Close,
  DescriptionOutlined,
  FormatListBulleted,
  CheckCircleOutline,
  Schedule,
  ErrorOutline,
  HelpOutline,
  EventNote,
  LayersOutlined
} from '@mui/icons-material';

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

const MinutesPage = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [minutes, setMinutes] = useState([
    'TIME TABLE ALTERATION FOR FIRST YEARS',
    'PROJECT REVIEW',
    'VENUE CHANGE'
  ]);

  const toBeDiscussed = useMemo(
    () => [
      { title: 'TIME TABLE ALTERATION FOR FIRST YEARS', status: 'COMPLETED' },
      { title: 'PROJECT REVIEW', status: 'ONGOING' },
      { title: 'VENUE CHANGE', status: 'NOT ASSIGNED' }
    ],
    []
  );

  const [newMinute, setNewMinute] = useState('');
  const [editingIndex, setEditingIndex] = useState(null);
  const [editValue, setEditValue] = useState('');

  const addMinute = () => {
    const trimmed = newMinute.trim();
    if (!trimmed) return;
    setMinutes((prev) => [...prev, trimmed]);
    setNewMinute('');
  };

  const startEdit = (index, currentText) => {
    setEditingIndex(index);
    setEditValue(currentText);
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditValue('');
  };

  const saveEdit = () => {
    const trimmed = editValue.trim();
    if (editingIndex === null || !trimmed) return;
    setMinutes((prev) => prev.map((item, idx) => (idx === editingIndex ? trimmed : item)));
    cancelEdit();
  };

  const deleteMinute = (index) => {
    setMinutes((prev) => prev.filter((_, idx) => idx !== index));
    if (editingIndex === index) {
      cancelEdit();
    } else if (editingIndex !== null && index < editingIndex) {
      setEditingIndex((prev) => prev - 1);
    }
  };

  const getStatusMeta = (status) => {
    switch (status) {
      case 'COMPLETED':
        return {
          label: 'Completed',
          color: theme.palette.success.main,
          icon: <CheckCircleOutline sx={{ fontSize: '13px !important' }} />
        };
      case 'ONGOING':
        return {
          label: 'Ongoing',
          color: theme.palette.warning.main,
          icon: <Schedule sx={{ fontSize: '13px !important' }} />
        };
      case 'NOT ASSIGNED':
        return {
          label: 'Not Assigned',
          color: theme.palette.error.main,
          icon: <ErrorOutline sx={{ fontSize: '13px !important' }} />
        };
      default:
        return {
          label: status || 'Unknown',
          color: '#64748b',
          icon: <HelpOutline sx={{ fontSize: '13px !important' }} />
        };
    }
  };

  const summary = useMemo(() => {
    let completed = 0;
    let ongoing = 0;
    let unassigned = 0;
    for (const item of toBeDiscussed) {
      if (item.status === 'COMPLETED') completed += 1;
      else if (item.status === 'ONGOING') ongoing += 1;
      else if (item.status === 'NOT ASSIGNED') unassigned += 1;
    }
    return {
      completed,
      ongoing,
      unassigned,
      completionPct:
        toBeDiscussed.length > 0 ? Math.round((completed / toBeDiscussed.length) * 100) : 0
    };
  }, [toBeDiscussed]);

  const trackBg = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(15, 23, 42, 0.08)';

  return (
    <Box sx={{ maxWidth: 1040, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Page Header */}
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.25}
        sx={{ mb: 2.25 }}
      >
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
          <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
            Minutes
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.78rem', display: 'block', mt: 0.15 }}
          >
            Record discussion notes and track topics to be discussed.
          </Typography>
        </Box>
      </Stack>

      {/* Summary Strip */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))'
          },
          gap: 1.5,
          mb: 2.25
        }}
      >
        <StatCard
          icon={<LayersOutlined sx={{ fontSize: 18 }} />}
          label="Recorded Minutes"
          value={minutes.length}
          accentColor={theme.palette.primary.main}
        />
        <StatCard
          icon={<CheckCircleOutline sx={{ fontSize: 18 }} />}
          label="Completed"
          value={summary.completed}
          accentColor={theme.palette.success.main}
        />
        <StatCard
          icon={<Schedule sx={{ fontSize: 18 }} />}
          label="Ongoing"
          value={summary.ongoing}
          accentColor={theme.palette.warning.main}
        />
        <StatCard
          icon={<ErrorOutline sx={{ fontSize: 18 }} />}
          label="Not Assigned"
          value={summary.unassigned}
          accentColor={theme.palette.error.main}
        />
      </Box>

      <Stack spacing={2.25}>
        {/* Top Panel - Minutes */}
        <SectionCard
          icon={<DescriptionOutlined sx={{ fontSize: 18 }} />}
          title="Minutes"
          subtitle="Add, edit, or remove recorded meeting points"
          action={
            <Chip
              size="small"
              label={`${minutes.length} recorded`}
              variant="outlined"
              sx={{
                height: 23,
                fontSize: '0.71rem',
                fontWeight: 600,
                borderColor: 'divider',
                color: 'text.secondary'
              }}
            />
          }
        >
          {/* Add Minute Row */}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ mb: 2 }}
          >
            <TextField
              fullWidth
              size="small"
              placeholder="Add a new minute point..."
              value={newMinute}
              onChange={(e) => setNewMinute(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addMinute();
                }
              }}
              sx={COMPACT_INPUT_SX}
            />
            <Button
              variant="contained"
              size="small"
              startIcon={<Add sx={{ fontSize: '16px !important' }} />}
              onClick={addMinute}
              disabled={!newMinute.trim()}
              sx={{
                px: 2.2,
                minHeight: 36,
                minWidth: { xs: '100%', sm: 92 },
                flexShrink: 0,
                fontSize: '0.8rem',
                fontWeight: 600,
                borderRadius: 1.5,
                textTransform: 'none',
                boxShadow: 'none',
                '&:hover': { boxShadow: 'none' },
                '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
              }}
            >
              Add
            </Button>
          </Stack>

          {/* Minutes List */}
          {minutes.length === 0 ? (
            <Box
              sx={{
                py: 4,
                px: 2.5,
                borderRadius: 2,
                border: '1px dashed',
                borderColor: 'divider',
                bgcolor: 'transparent',
                textAlign: 'center'
              }}
            >
              <DescriptionOutlined sx={{ fontSize: 32, color: 'text.disabled', mb: 0.6 }} />
              <Typography sx={{ fontSize: '0.86rem', fontWeight: 600, mb: 0.25 }}>
                No minutes added yet
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                Type a note above and press Enter or click Add.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.1} sx={{ maxHeight: 360, overflowY: 'auto', pr: 0.25 }}>
              {minutes.map((minute, i) => {
                const isEditing = editingIndex === i;

                return (
                  <Paper
                    key={i}
                    variant="outlined"
                    sx={{
                      px: 1.5,
                      py: 1.15,
                      borderRadius: 1.75,
                      bgcolor: 'transparent',
                      borderColor: isEditing
                        ? alpha(theme.palette.primary.main, 0.45)
                        : 'divider',
                      display: 'flex',
                      flexDirection: { xs: 'column', sm: 'row' },
                      alignItems: { xs: 'stretch', sm: 'center' },
                      justifyContent: 'space-between',
                      gap: 1.15,
                      minWidth: 0
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={1.2}
                      alignItems="center"
                      sx={{ flex: 1, minWidth: 0 }}
                    >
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
                        {String(i + 1).padStart(2, '0')}
                      </Box>

                      {isEditing ? (
                        <TextField
                          fullWidth
                          size="small"
                          autoFocus
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              saveEdit();
                            } else if (e.key === 'Escape') {
                              cancelEdit();
                            }
                          }}
                          sx={COMPACT_INPUT_SX}
                        />
                      ) : (
                        <Typography
                          sx={{
                            fontSize: '0.84rem',
                            fontWeight: 500,
                            lineHeight: 1.45,
                            color: 'text.primary',
                            overflowWrap: 'anywhere',
                            wordBreak: 'break-word'
                          }}
                        >
                          {minute}
                        </Typography>
                      )}
                    </Stack>

                    {isEditing ? (
                      <Stack
                        direction="row"
                        spacing={0.75}
                        justifyContent="flex-end"
                        sx={{ flexShrink: 0 }}
                      >
                        <Button
                          size="small"
                          variant="contained"
                          disabled={!editValue.trim()}
                          startIcon={<Check sx={{ fontSize: '14px !important' }} />}
                          onClick={saveEdit}
                          sx={{
                            px: 1.35,
                            minHeight: 30,
                            minWidth: 'auto',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            borderRadius: 1.25,
                            textTransform: 'none',
                            boxShadow: 'none',
                            '&:hover': { boxShadow: 'none' },
                            '& .MuiButton-startIcon': { mr: 0.35, ml: -0.2 }
                          }}
                        >
                          Save
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Close sx={{ fontSize: '14px !important' }} />}
                          onClick={cancelEdit}
                          sx={{
                            px: 1.25,
                            minHeight: 30,
                            minWidth: 'auto',
                            fontSize: '0.75rem',
                            fontWeight: 500,
                            borderRadius: 1.25,
                            borderColor: 'divider',
                            color: 'text.secondary',
                            textTransform: 'none',
                            '& .MuiButton-startIcon': { mr: 0.3, ml: -0.2 }
                          }}
                        >
                          Cancel
                        </Button>
                      </Stack>
                    ) : (
                      <Stack
                        direction="row"
                        spacing={0.65}
                        alignItems="center"
                        justifyContent="flex-end"
                        sx={{ flexShrink: 0 }}
                      >
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<EditOutlined sx={{ fontSize: '14px !important' }} />}
                          onClick={() => startEdit(i, minute)}
                          sx={{
                            px: 1.25,
                            minHeight: 29,
                            minWidth: 'auto',
                            fontSize: '0.74rem',
                            fontWeight: 500,
                            borderRadius: 1.25,
                            borderColor: 'divider',
                            color: 'text.primary',
                            textTransform: 'none',
                            '&:hover': {
                              borderColor: 'primary.main',
                              color: 'primary.main',
                              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.1 : 0.04)
                            },
                            '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
                          }}
                        >
                          Edit
                        </Button>
                        <Tooltip title="Delete minute">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => deleteMinute(i)}
                            sx={{
                              width: 29,
                              height: 29,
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
                        </Tooltip>
                      </Stack>
                    )}
                  </Paper>
                );
              })}
            </Stack>
          )}
        </SectionCard>

        {/* Bottom Panel - To Be Discussed */}
        <SectionCard
          icon={<FormatListBulleted sx={{ fontSize: 18 }} />}
          title="To Be Discussed"
          subtitle="Track current status of planned discussion items"
          action={
            <Chip
              size="small"
              label={`${summary.completed} / ${toBeDiscussed.length} completed`}
              sx={{
                height: 23,
                fontSize: '0.71rem',
                fontWeight: 600,
                bgcolor: alpha(theme.palette.success.main, 0.12),
                color: theme.palette.success.main,
                border: '1px solid',
                borderColor: alpha(theme.palette.success.main, 0.28)
              }}
            />
          }
        >
          {/* Slim Progress Bar */}
          <Box sx={{ mb: 1.75 }}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 0.55 }}
            >
              <Typography
                variant="caption"
                sx={{ fontSize: '0.72rem', fontWeight: 600, color: 'text.primary' }}
              >
                Discussion progress
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: '0.72rem', fontWeight: 600 }}
              >
                {summary.completionPct}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={summary.completionPct}
              sx={{
                height: 6,
                borderRadius: 3,
                bgcolor: trackBg,
                '& .MuiLinearProgress-bar': {
                  borderRadius: 3,
                  bgcolor:
                    summary.completionPct === 100
                      ? theme.palette.success.main
                      : theme.palette.primary.main
                }
              }}
            />
          </Box>

          {/* Topics List */}
          <Stack spacing={1.1}>
            {toBeDiscussed.map((item, i) => {
              const meta = getStatusMeta(item.status);
              return (
                <Paper
                  key={`${item.title}-${i}`}
                  variant="outlined"
                  sx={{
                    px: 1.5,
                    py: 1.15,
                    borderRadius: 1.75,
                    bgcolor: 'transparent',
                    borderColor: 'divider',
                    borderLeftWidth: 3,
                    borderLeftColor: meta.color,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 1,
                    minWidth: 0
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={1.2}
                    alignItems="center"
                    sx={{ flex: 1, minWidth: 0 }}
                  >
                    <Box
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: 1,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: alpha(meta.color, 0.12),
                        color: meta.color,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        flexShrink: 0
                      }}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </Box>
                    <Typography
                      sx={{
                        fontSize: '0.84rem',
                        fontWeight: 500,
                        lineHeight: 1.4,
                        color: 'text.primary',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word'
                      }}
                    >
                      {item.title}
                    </Typography>
                  </Stack>

                  <Chip
                    size="small"
                    icon={meta.icon}
                    label={meta.label}
                    sx={{
                      height: 22,
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      flexShrink: 0,
                      ml: { xs: 4.5, sm: 0 },
                      bgcolor: alpha(meta.color, 0.13),
                      color: meta.color,
                      border: '1px solid',
                      borderColor: alpha(meta.color, 0.3),
                      '& .MuiChip-icon': { color: `${meta.color} !important`, ml: 0.7 },
                      '& .MuiChip-label': { px: 0.85 }
                    }}
                  />
                </Paper>
              );
            })}
          </Stack>
        </SectionCard>
      </Stack>
    </Box>
  );
};

export default MinutesPage;