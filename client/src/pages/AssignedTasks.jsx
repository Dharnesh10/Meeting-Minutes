import React, { useState, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableContainer,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  Chip,
  Avatar,
  IconButton,
  Tooltip,
  Divider,
  TextField,
  InputAdornment
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AssignmentOutlined,
  AssignmentIndOutlined,
  RateReviewOutlined,
  CheckCircleOutline,
  CalendarToday,
  Close,
  Search,
  LayersOutlined,
  FolderOpen
} from '@mui/icons-material';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'pending', label: 'Pending Review' },
  { value: 'completed', label: 'Completed' }
];

function formatDate(dateStr) {
  if (!dateStr) return '—';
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

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return parts[0]?.[0]?.toUpperCase() || 'U';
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

const AssignedTasks = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  // Dummy tasks
  const [tasklist] = useState([
    {
      id: 1,
      task: 'Prepare Report',
      description: 'Prepare the monthly financial report',
      assignto: 'John Doe',
      date: '2024-10-19',
      status: 'assigned'
    },
    {
      id: 2,
      task: 'Schedule Meeting',
      description: 'Set up project kickoff meeting',
      assignto: 'Jane Smith',
      date: '2024-10-20',
      status: 'pending'
    },
    {
      id: 3,
      task: 'Finalize Document',
      description: 'Complete and submit final draft',
      assignto: 'Michael Lee',
      date: '2024-10-21',
      status: 'completed'
    }
  ]);

  const [selectedTask, setSelectedTask] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const handleOpen = (task) => setSelectedTask(task);
  const handleClose = () => setSelectedTask(null);

  const getStatusMeta = (status) => {
    switch (status) {
      case 'assigned':
        return {
          label: 'Assigned',
          actionLabel: 'Assigned',
          muiColor: 'info',
          color: theme.palette.info.main,
          icon: <AssignmentIndOutlined sx={{ fontSize: '13px !important' }} />,
          headerIcon: <AssignmentIndOutlined sx={{ fontSize: 19 }} />
        };
      case 'pending':
        return {
          label: 'Pending Review',
          actionLabel: 'Review',
          muiColor: 'warning',
          color: theme.palette.warning.main,
          icon: <RateReviewOutlined sx={{ fontSize: '13px !important' }} />,
          headerIcon: <RateReviewOutlined sx={{ fontSize: 19 }} />
        };
      case 'completed':
        return {
          label: 'Completed',
          actionLabel: 'Completed',
          muiColor: 'success',
          color: theme.palette.success.main,
          icon: <CheckCircleOutline sx={{ fontSize: '13px !important' }} />,
          headerIcon: <CheckCircleOutline sx={{ fontSize: 19 }} />
        };
      default:
        return {
          label: status || 'Unknown',
          actionLabel: status || 'View',
          muiColor: 'primary',
          color: '#64748b',
          icon: <AssignmentOutlined sx={{ fontSize: '13px !important' }} />,
          headerIcon: <AssignmentOutlined sx={{ fontSize: 19 }} />
        };
    }
  };

  const summary = useMemo(() => {
    let assigned = 0;
    let pending = 0;
    let completed = 0;
    for (const item of tasklist) {
      if (item.status === 'assigned') assigned += 1;
      else if (item.status === 'pending') pending += 1;
      else if (item.status === 'completed') completed += 1;
    }
    return { total: tasklist.length, assigned, pending, completed };
  }, [tasklist]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasklist.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item.task || '').toLowerCase().includes(q) ||
        String(item.description || '').toLowerCase().includes(q) ||
        String(item.assignto || '').toLowerCase().includes(q)
      );
    });
  }, [tasklist, statusFilter, searchQuery]);

  const hasActiveFilter = statusFilter !== 'all' || searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setStatusFilter('all');
    setSearchQuery('');
  };

  const renderActionButton = (task, { inDialog = false } = {}) => {
    const meta = getStatusMeta(task.status);
    const isCompleted = task.status === 'completed';

    return (
      <Button
        size="small"
        variant={isCompleted ? 'contained' : 'outlined'}
        color={meta.muiColor}
        disabled={isCompleted}
        onClick={
          inDialog
            ? undefined
            : (e) => {
                e.stopPropagation();
                handleOpen(task);
              }
        }
        sx={{
          px: inDialog ? 1.9 : 1.5,
          minHeight: inDialog ? 34 : 30,
          minWidth: inDialog ? 104 : 92,
          fontSize: inDialog ? '0.8rem' : '0.75rem',
          fontWeight: 600,
          borderRadius: 1.5,
          textTransform: 'none',
          boxShadow: 'none',
          '&:hover': { boxShadow: 'none' }
        }}
      >
        {meta.actionLabel}
      </Button>
    );
  };

  const selectedMeta = selectedTask ? getStatusMeta(selectedTask.status) : null;

  return (
    <Box sx={{ maxWidth: 1120, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Page Header */}
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2.25 }}>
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
          <AssignmentOutlined sx={{ fontSize: 20 }} />
        </Box>

        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
              Assigned Tasks
            </Typography>
            <Chip
              size="small"
              label={`${summary.total} Total`}
              sx={{
                height: 21,
                fontSize: '0.67rem',
                fontWeight: 600,
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                color: 'primary.main',
                '& .MuiChip-label': { px: 0.9 }
              }}
            />
          </Stack>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontSize: '0.78rem', display: 'block', mt: 0.15 }}
          >
            View assigned tasks, review pending items, and inspect task details.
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
          mb: 2
        }}
      >
        <StatCard
          icon={<LayersOutlined sx={{ fontSize: 18 }} />}
          label="Total Tasks"
          value={summary.total}
          accentColor={theme.palette.primary.main}
        />
        <StatCard
          icon={<AssignmentIndOutlined sx={{ fontSize: 18 }} />}
          label="Assigned"
          value={summary.assigned}
          accentColor={theme.palette.info.main}
        />
        <StatCard
          icon={<RateReviewOutlined sx={{ fontSize: 18 }} />}
          label="Pending Review"
          value={summary.pending}
          accentColor={theme.palette.warning.main}
        />
        <StatCard
          icon={<CheckCircleOutline sx={{ fontSize: 18 }} />}
          label="Completed"
          value={summary.completed}
          accentColor={theme.palette.success.main}
        />
      </Box>

      {/* Filter Chips & Search Bar */}
      {tasklist.length > 0 && (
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
            placeholder="Search task, assignee, description..."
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

      {/* Task Table / Empty States */}
      {!tasklist.length ? (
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
            No assigned tasks
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
            Tasks assigned from meetings will appear here.
          </Typography>
        </Box>
      ) : filteredTasks.length === 0 ? (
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
            No matching tasks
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
        <Paper
          variant="outlined"
          sx={{
            borderRadius: 2.5,
            overflow: 'hidden',
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }}
        >
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 640 }}>
              <TableHead>
                <TableRow
                  sx={{
                    bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03)
                  }}
                >
                  <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25, width: 56 }}>
                    #
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}>
                    Task
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}>
                    Assigned To
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}>
                    Due Date
                  </TableCell>
                  <TableCell sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25 }}>
                    Status
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontSize: '0.74rem', fontWeight: 700, py: 1.25, width: 128 }}
                  >
                    Action
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {filteredTasks.map((task, index) => {
                  const meta = getStatusMeta(task.status);
                  return (
                    <TableRow
                      key={task.id}
                      hover
                      onClick={() => handleOpen(task)}
                      sx={{
                        cursor: 'pointer',
                        '&:last-child td': { borderBottom: 0 },
                        '&:hover': {
                          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.07 : 0.03)
                        }
                      }}
                    >
                      <TableCell sx={{ py: 1.35 }}>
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
                            fontWeight: 700
                          }}
                        >
                          {String(index + 1).padStart(2, '0')}
                        </Box>
                      </TableCell>

                      <TableCell sx={{ py: 1.35, maxWidth: 300 }}>
                        <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, lineHeight: 1.3 }}>
                          {task.task}
                        </Typography>
                        {task.description && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            noWrap
                            sx={{ fontSize: '0.73rem', display: 'block', mt: 0.15 }}
                          >
                            {task.description}
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell sx={{ py: 1.35 }}>
                        <Stack direction="row" spacing={0.9} alignItems="center">
                          <Avatar
                            sx={{
                              width: 26,
                              height: 26,
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              bgcolor: alpha(theme.palette.primary.main, 0.12),
                              color: 'primary.main',
                              flexShrink: 0
                            }}
                          >
                            {getInitials(task.assignto)}
                          </Avatar>
                          <Typography sx={{ fontSize: '0.8rem', fontWeight: 500 }} noWrap>
                            {task.assignto}
                          </Typography>
                        </Stack>
                      </TableCell>

                      <TableCell sx={{ py: 1.35 }}>
                        <Stack direction="row" spacing={0.65} alignItems="center">
                          <CalendarToday sx={{ fontSize: 13, color: 'text.secondary' }} />
                          <Typography
                            variant="caption"
                            sx={{ fontSize: '0.78rem', color: 'text.secondary', whiteSpace: 'nowrap' }}
                          >
                            {formatDate(task.date)}
                          </Typography>
                        </Stack>
                      </TableCell>

                      <TableCell sx={{ py: 1.35 }}>
                        <Chip
                          size="small"
                          icon={meta.icon}
                          label={meta.label}
                          sx={{
                            height: 22,
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            bgcolor: alpha(meta.color, 0.13),
                            color: meta.color,
                            border: '1px solid',
                            borderColor: alpha(meta.color, 0.3),
                            '& .MuiChip-icon': { color: `${meta.color} !important`, ml: 0.7 },
                            '& .MuiChip-label': { px: 0.85 }
                          }}
                        />
                      </TableCell>

                      <TableCell align="right" sx={{ py: 1.35 }}>
                        {renderActionButton(task)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Task Details Dialog */}
      <Dialog
        open={Boolean(selectedTask)}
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
        <DialogTitle
          component="div"
          sx={{
            px: { xs: 2, sm: 2.5 },
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: selectedMeta
              ? alpha(selectedMeta.color, isDark ? 0.1 : 0.045)
              : alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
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
                bgcolor: selectedMeta
                  ? alpha(selectedMeta.color, 0.14)
                  : alpha(theme.palette.primary.main, 0.12),
                color: selectedMeta ? selectedMeta.color : 'primary.main',
                flexShrink: 0
              }}
            >
              {selectedMeta ? selectedMeta.headerIcon : <AssignmentOutlined sx={{ fontSize: 19 }} />}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.98rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                Task Details
              </Typography>
              {selectedMeta && (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                  {selectedMeta.label}
                </Typography>
              )}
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

        <DialogContent sx={{ px: { xs: 2, sm: 2.5 }, py: 2.25 }}>
          {selectedTask && selectedMeta && (
            <Stack spacing={2}>
              {/* Task & Description Summary Card */}
              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  bgcolor: 'transparent',
                  borderColor: 'divider',
                  borderLeftWidth: 3,
                  borderLeftColor: selectedMeta.color
                }}
              >
                <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, lineHeight: 1.35 }}>
                  {selectedTask.task}
                </Typography>
                {selectedTask.description && (
                  <Typography
                    color="text.secondary"
                    sx={{
                      fontSize: '0.82rem',
                      lineHeight: 1.5,
                      mt: 0.5,
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    {selectedTask.description}
                  </Typography>
                )}
              </Paper>

              <Divider />

              {/* Metadata Grid */}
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
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.5 }}
                  >
                    Assigned To
                  </Typography>
                  <Stack direction="row" spacing={0.85} alignItems="center">
                    <Avatar
                      sx={{
                        width: 26,
                        height: 26,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        bgcolor: alpha(theme.palette.primary.main, 0.12),
                        color: 'primary.main'
                      }}
                    >
                      {getInitials(selectedTask.assignto)}
                    </Avatar>
                    <Typography sx={{ fontSize: '0.84rem', fontWeight: 500 }}>
                      {selectedTask.assignto}
                    </Typography>
                  </Stack>
                </Box>

                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.5 }}
                  >
                    Due Date
                  </Typography>
                  <Stack direction="row" spacing={0.65} alignItems="center" sx={{ height: 26 }}>
                    <CalendarToday sx={{ fontSize: 14, color: 'text.secondary' }} />
                    <Typography sx={{ fontSize: '0.84rem', fontWeight: 500 }}>
                      {formatDate(selectedTask.date)}
                    </Typography>
                  </Stack>
                </Box>

                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.5 }}
                  >
                    Status
                  </Typography>
                  <Chip
                    size="small"
                    icon={selectedMeta.icon}
                    label={selectedMeta.label}
                    sx={{
                      height: 23,
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      bgcolor: alpha(selectedMeta.color, 0.13),
                      color: selectedMeta.color,
                      border: '1px solid',
                      borderColor: alpha(selectedMeta.color, 0.3),
                      '& .MuiChip-icon': { color: `${selectedMeta.color} !important`, ml: 0.7 },
                      '& .MuiChip-label': { px: 0.85 }
                    }}
                  />
                </Box>

                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: '0.71rem', fontWeight: 600, display: 'block', mb: 0.5 }}
                  >
                    Task ID
                  </Typography>
                  <Typography sx={{ fontSize: '0.84rem', fontWeight: 600 }}>
                    #{selectedTask.id}
                  </Typography>
                </Box>
              </Box>
            </Stack>
          )}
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
              fontSize: '0.8rem',
              fontWeight: 500,
              borderRadius: 1.5,
              borderColor: 'divider',
              color: 'text.primary',
              textTransform: 'none',
              mr: 'auto'
            }}
          >
            Close
          </Button>
          {selectedTask && renderActionButton(selectedTask, { inDialog: true })}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default AssignedTasks;