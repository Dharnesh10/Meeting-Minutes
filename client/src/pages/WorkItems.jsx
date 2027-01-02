// client/src/pages/WorkItems.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Button,
  IconButton,
  Chip,
  Avatar,
  TextField,
  Select,
  MenuItem,
  FormControl,
  Alert,
  Tooltip,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  InputAdornment
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Add,
  EditOutlined,
  DeleteOutline,
  Search,
  Refresh,
  Close,
  AssignmentOutlined,
  CheckCircleOutline,
  HourglassTopOutlined,
  RadioButtonUnchecked
} from '@mui/icons-material';
import { jwtDecode } from 'jwt-decode';
import API_CONFIG from '../config/api';

const FIELD_LABEL_SX = {
  fontSize: '0.75rem',
  fontWeight: 600,
  color: 'text.primary',
  mb: 0.5,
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
  }
};

const COMPACT_SELECT_SX = {
  borderRadius: 1.5,
  fontSize: '0.83rem',
  bgcolor: 'background.paper',
  '& .MuiSelect-select': {
    py: 0.85,
    fontSize: '0.83rem'
  }
};

const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' }
];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' }
];

function getFullName(u) {
  const n = `${u?.firstName || ''} ${u?.lastName || ''}`.trim();
  return n || u?.email || 'Unknown';
}

function getInitials(u) {
  const f = u?.firstName?.[0] || '';
  const l = u?.lastName?.[0] || '';
  return `${f}${l}`.toUpperCase() || 'U';
}

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function WorkItems() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const token = localStorage.getItem('token');

  const currentUserId = useMemo(() => {
    try {
      const decoded = token ? jwtDecode(token) : {};
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      return String(decoded.id || decoded._id || storedUser._id || storedUser.id || '');
    } catch {
      return '';
    }
  }, [token]);

  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters: default to user's own department
  const [deptFilter, setDeptFilter] = useState('my_dept');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Dialog states
  const [dialog, setDialog] = useState({ open: false, mode: 'create', item: null });
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'medium',
    status: 'todo',
    dueDate: ''
  });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, item: null });

  const notifySuccess = useCallback((msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess((prev) => (prev === msg ? '' : prev)), 3500);
  }, []);

  const fetchDepartments = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/departments`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDepartments(Array.isArray(data) ? data : []);
      }
    } catch {
      // Non-blocking: department filter still supports my_dept, mine, all
    }
  }, [token]);

  const fetchItems = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (deptFilter) params.set('department', deptFilter);
      if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await fetch(`${API_CONFIG.baseURL}/work-items?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to load work items');
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load work items');
    } finally {
      setLoading(false);
    }
  }, [token, deptFilter, statusFilter, search]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  useEffect(() => {
    const timer = setTimeout(fetchItems, 200);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  const openCreateDialog = () => {
    setForm({
      title: '',
      description: '',
      priority: 'medium',
      status: 'todo',
      dueDate: ''
    });
    setDialog({ open: true, mode: 'create', item: null });
  };

  const openEditDialog = (item) => {
    setForm({
      title: item.title || '',
      description: item.description || '',
      priority: item.priority || 'medium',
      status: item.status || 'todo',
      dueDate: toDateInput(item.dueDate)
    });
    setDialog({ open: true, mode: 'edit', item });
  };

  const submitForm = async () => {
    if (!form.title.trim()) {
      setError('Title is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const isCreate = dialog.mode === 'create';
      const url = isCreate
        ? `${API_CONFIG.baseURL}/work-items`
        : `${API_CONFIG.baseURL}/work-items/${dialog.item._id}`;

      const res = await fetch(url, {
        method: isCreate ? 'POST' : 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim(),
          priority: form.priority,
          status: form.status,
          dueDate: form.dueDate || null
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to save work item');

      setDialog({ open: false, mode: 'create', item: null });
      notifySuccess(isCreate ? 'Work item created.' : 'Work item updated.');
      await fetchItems();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteDialog.item?._id) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/work-items/${deleteDialog.item._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to delete work item');

      setDeleteDialog({ open: false, item: null });
      notifySuccess('Work item deleted.');
      await fetchItems();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const getStatusMeta = (status) => {
    switch (status) {
      case 'completed':
        return {
          label: 'Completed',
          color: theme.palette.success.main,
          icon: <CheckCircleOutline sx={{ fontSize: '13px !important' }} />
        };
      case 'in_progress':
        return {
          label: 'In Progress',
          color: theme.palette.warning.main,
          icon: <HourglassTopOutlined sx={{ fontSize: '13px !important' }} />
        };
      default:
        return {
          label: 'To Do',
          color: theme.palette.info.main,
          icon: <RadioButtonUnchecked sx={{ fontSize: '12px !important' }} />
        };
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return theme.palette.error.main;
      case 'low':
        return '#64748b';
      default:
        return theme.palette.warning.main;
    }
  };

  const menuPaperProps = {
    variant: 'outlined',
    elevation: 0,
    sx: { mt: 0.5, borderRadius: 2, maxHeight: 280, bgcolor: 'background.paper', borderColor: 'divider' }
  };

  return (
    <Box sx={{ maxWidth: 1320, mx: 'auto', pb: 5, minWidth: 0 }}>
      {/* Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        flexWrap="wrap"
        gap={1.5}
        sx={{ mb: 2.25 }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center">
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
            <AssignmentOutlined sx={{ fontSize: 21 }} />
          </Box>
          <Box>
            <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }}>
              Work Items
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
              Track your own work items and view progress across your department or others.
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          <Tooltip title="Refresh work items">
            <span>
              <IconButton
                size="small"
                onClick={fetchItems}
                disabled={loading}
                sx={{
                  width: 34,
                  height: 34,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper'
                }}
              >
                <Refresh sx={{ fontSize: 18 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Button
            size="small"
            variant="contained"
            startIcon={<Add sx={{ fontSize: '16px !important' }} />}
            onClick={openCreateDialog}
            sx={{ minHeight: 34, fontSize: '0.8rem', borderRadius: 1.5, textTransform: 'none' }}
          >
            New Work Item
          </Button>
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      {/* Filter Bar & List */}
      <Paper
        variant="outlined"
        sx={{
          borderRadius: 2.5,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          borderColor: 'divider'
        }}
      >
        <Box
          sx={{
            p: { xs: 1.75, sm: 2 },
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.primary.main, isDark ? 0.06 : 0.02)
          }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25}>
            <TextField
              size="small"
              placeholder="Search title or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search sx={{ fontSize: 16, color: 'text.secondary' }} />
                  </InputAdornment>
                )
              }}
              sx={{ flex: 1, ...COMPACT_INPUT_SX }}
            />
            <FormControl size="small" sx={{ minWidth: 195 }}>
              <Select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                sx={COMPACT_SELECT_SX}
                MenuProps={{ PaperProps: menuPaperProps }}
              >
                <MenuItem value="my_dept">My Department (Default)</MenuItem>
                <MenuItem value="mine">My Items Only</MenuItem>
                <MenuItem value="all">All Departments</MenuItem>
                {departments.map((d) => (
                  <MenuItem key={d._id} value={d._id}>
                    {d.name} ({d.code})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 150 }}>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                sx={COMPACT_SELECT_SX}
                MenuProps={{ PaperProps: menuPaperProps }}
              >
                <MenuItem value="all">All Statuses</MenuItem>
                {STATUS_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5, py: 7 }}>
            <CircularProgress size={22} />
            <Typography sx={{ fontSize: '0.86rem', color: 'text.secondary' }}>
              Loading work items...
            </Typography>
          </Box>
        ) : items.length === 0 ? (
          <Box sx={{ py: 7, px: 3, textAlign: 'center' }}>
            <AssignmentOutlined sx={{ fontSize: 38, color: 'text.disabled', mb: 1 }} />
            <Typography sx={{ fontSize: '0.92rem', fontWeight: 600, mb: 0.4 }}>
              No work items found
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.75 }}>
              Create a new work item or switch the department filter to browse other teams.
            </Typography>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Add sx={{ fontSize: '15px !important' }} />}
              onClick={openCreateDialog}
              sx={{ textTransform: 'none' }}
            >
              Add Work Item
            </Button>
          </Box>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 780 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Work Item</TableCell>
                  <TableCell>Owner</TableCell>
                  <TableCell>Department</TableCell>
                  <TableCell>Priority</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Due Date</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((item) => {
                  const isOwner = String(item.owner?._id || item.owner) === currentUserId;
                  const statusMeta = getStatusMeta(item.status);
                  const priorityColor = getPriorityColor(item.priority);

                  return (
                    <TableRow key={item._id} hover>
                      <TableCell sx={{ maxWidth: 320 }}>
                        <Typography sx={{ fontSize: '0.84rem', fontWeight: 600 }} noWrap>
                          {item.title}
                        </Typography>
                        {item.description && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              display: '-webkit-box',
                              WebkitLineClamp: 1,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}
                          >
                            {item.description}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.85} alignItems="center">
                          <Avatar
                            sx={{
                              width: 26,
                              height: 26,
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              bgcolor: alpha(theme.palette.primary.main, 0.14),
                              color: 'primary.main'
                            }}
                          >
                            {getInitials(item.owner)}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: '0.8rem', fontWeight: 500 }} noWrap>
                              {getFullName(item.owner)}
                              {isOwner ? ' (You)' : ''}
                            </Typography>
                            {item.owner?.role && (
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.68rem' }}>
                                {item.owner.role}
                              </Typography>
                            )}
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={item.department?.code || '—'}
                          sx={{ height: 20, fontSize: '0.66rem', fontWeight: 600 }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={item.priority || 'medium'}
                          sx={{
                            height: 20,
                            fontSize: '0.65rem',
                            fontWeight: 600,
                            textTransform: 'capitalize',
                            bgcolor: alpha(priorityColor, 0.13),
                            color: priorityColor
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          icon={statusMeta.icon}
                          label={statusMeta.label}
                          sx={{
                            height: 21,
                            fontSize: '0.66rem',
                            fontWeight: 600,
                            bgcolor: alpha(statusMeta.color, 0.14),
                            color: statusMeta.color,
                            '& .MuiChip-icon': { color: statusMeta.color }
                          }}
                        />
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.79rem', whiteSpace: 'nowrap' }}>
                        {formatDate(item.dueDate)}
                      </TableCell>
                      <TableCell align="right">
                        {isOwner ? (
                          <Stack direction="row" spacing={0.4} justifyContent="flex-end">
                            <Tooltip title="Edit">
                              <IconButton size="small" onClick={() => openEditDialog(item)}>
                                <EditOutlined sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => setDeleteDialog({ open: true, item })}
                              >
                                <DeleteOutline sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.disabled">
                            View only
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialog.open}
        onClose={() => !busy && setDialog({ open: false, mode: 'create', item: null })}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle
          component="div"
          sx={{
            px: 2.5,
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>
            {dialog.mode === 'create' ? 'New Work Item' : 'Edit Work Item'}
          </Typography>
          <IconButton
            size="small"
            onClick={() => setDialog({ open: false, mode: 'create', item: null })}
          >
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.35}>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Title *</Typography>
              <TextField
                fullWidth
                size="small"
                autoFocus
                placeholder="e.g., Prepare semester lab manual"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                inputProps={{ maxLength: 140 }}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Description</Typography>
              <TextField
                fullWidth
                size="small"
                multiline
                rows={3}
                placeholder="Optional details or notes..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Priority</Typography>
                <FormControl fullWidth size="small">
                  <Select
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                    sx={COMPACT_SELECT_SX}
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Status</Typography>
                <FormControl fullWidth size="small">
                  <Select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    sx={COMPACT_SELECT_SX}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Due Date (optional)</Typography>
              <TextField
                fullWidth
                size="small"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setDialog({ open: false, mode: 'create', item: null })}
          >
            Cancel
          </Button>
          <Button
            size="small"
            variant="contained"
            disabled={busy || !form.title.trim()}
            onClick={submitForm}
          >
            {busy ? 'Saving...' : dialog.mode === 'create' ? 'Create' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialog.open}
        onClose={() => !busy && setDeleteDialog({ open: false, item: null })}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Delete Work Item</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Typography sx={{ fontSize: '0.84rem' }}>
            Delete <strong>{deleteDialog.item?.title}</strong>? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setDeleteDialog({ open: false, item: null })}
          >
            Cancel
          </Button>
          <Button size="small" variant="contained" color="error" disabled={busy} onClick={confirmDelete}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}