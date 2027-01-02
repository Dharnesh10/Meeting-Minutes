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
  InputAdornment,
  ToggleButtonGroup,
  ToggleButton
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
  ViewListOutlined,
  ViewKanbanOutlined,
  FlagOutlined,
  CalendarTodayOutlined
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

// Azure DevOps style states
const STATES = [
  { value: 'new', label: 'New', dotColor: '#64748b' },
  { value: 'active', label: 'Active', dotColor: '#0078d4' },
  { value: 'closed', label: 'Closed', dotColor: '#107c10' }
];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low', color: '#64748b' },
  { value: 'medium', label: 'Medium', color: '#d97706' },
  { value: 'high', label: 'High', color: '#dc2626' }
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

function getShortId(item) {
  const dept = item?.department?.code || 'WI';
  const tail = String(item?._id || '').slice(-4).toUpperCase();
  return `${dept}-${tail || '0000'}`;
}

function StateDot({ status, size = 8 }) {
  const meta = STATES.find((s) => s.value === status) || STATES[0];
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block',
        width: size,
        height: size,
        borderRadius: '50%',
        bgcolor: meta.dotColor,
        flexShrink: 0
      }}
    />
  );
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

  const [viewMode, setViewMode] = useState('list'); // 'list' | 'board'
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
    status: 'new',
    dueDate: ''
  });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, item: null });

  const notifySuccess = useCallback((msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess((prev) => (prev === msg ? '' : prev)), 3000);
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
      // Non-blocking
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

  const groupedByState = useMemo(() => {
    const map = { new: [], active: [], closed: [] };
    for (const item of items) {
      const key = map[item.status] ? item.status : 'new';
      map[key].push(item);
    }
    return map;
  }, [items]);

  const openCreateDialog = (defaultStatus = 'new') => {
    setForm({
      title: '',
      description: '',
      priority: 'medium',
      status: defaultStatus,
      dueDate: ''
    });
    setDialog({ open: true, mode: 'create', item: null });
  };

  const openEditDialog = (item) => {
    setForm({
      title: item.title || '',
      description: item.description || '',
      priority: item.priority || 'medium',
      status: ['new', 'active', 'closed'].includes(item.status) ? item.status : 'new',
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

  const handleQuickStateChange = async (item, nextStatus) => {
    if (!item?._id || item.status === nextStatus) return;
    setError('');
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/work-items/${item._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to update state');

      setItems((prev) => prev.map((it) => (it._id === item._id ? data : it)));
      notifySuccess(`Moved to ${STATES.find((s) => s.value === nextStatus)?.label || nextStatus}.`);
    } catch (err) {
      setError(err.message);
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

  const getPriorityMeta = (priority) =>
    PRIORITY_OPTIONS.find((p) => p.value === priority) || PRIORITY_OPTIONS[1];

  const menuPaperProps = {
    variant: 'outlined',
    elevation: 0,
    sx: { mt: 0.5, borderRadius: 2, maxHeight: 280, bgcolor: 'background.paper', borderColor: 'divider' }
  };

  return (
    <Box sx={{ maxWidth: 1380, mx: 'auto', pb: 5, minWidth: 0 }}>
      {/* DevOps-style Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        flexWrap="wrap"
        gap={1.5}
        sx={{ mb: 2 }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 1.75,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha('#0078d4', 0.12),
              color: '#0078d4',
              flexShrink: 0
            }}
          >
            <AssignmentOutlined sx={{ fontSize: 20 }} />
          </Box>
          <Box>
            <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.2 }}>
              Work Items
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
              {groupedByState.new.length} New • {groupedByState.active.length} Active • {groupedByState.closed.length} Closed
            </Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <ToggleButtonGroup
            size="small"
            exclusive
            value={viewMode}
            onChange={(_, v) => v && setViewMode(v)}
            sx={{
              height: 34,
              bgcolor: 'background.paper',
              '& .MuiToggleButton-root': { px: 1.2, textTransform: 'none', fontSize: '0.76rem', fontWeight: 600 }
            }}
          >
            <ToggleButton value="list">
              <ViewListOutlined sx={{ fontSize: 16, mr: 0.5 }} /> List
            </ToggleButton>
            <ToggleButton value="board">
              <ViewKanbanOutlined sx={{ fontSize: 16, mr: 0.5 }} /> Board
            </ToggleButton>
          </ToggleButtonGroup>

          <Tooltip title="Refresh">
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
            onClick={() => openCreateDialog('new')}
            sx={{
              minHeight: 34,
              fontSize: '0.8rem',
              fontWeight: 600,
              borderRadius: 1.5,
              textTransform: 'none',
              bgcolor: '#0078d4',
              '&:hover': { bgcolor: '#106ebe' }
            }}
          >
            New Work Item
          </Button>
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 1.75, borderRadius: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 1.75, borderRadius: 2 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      {/* Compact DevOps Filter Toolbar */}
      <Paper
        variant="outlined"
        sx={{
          p: 1.25,
          mb: 2,
          borderRadius: 2,
          bgcolor: 'background.paper',
          borderColor: 'divider'
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} alignItems={{ md: 'center' }}>
          <TextField
            size="small"
            placeholder="Filter by keyword..."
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
              <MenuItem value="mine">My Items</MenuItem>
              <MenuItem value="all">All Departments</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d._id} value={d._id}>
                  {d.name} ({d.code})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              sx={COMPACT_SELECT_SX}
              MenuProps={{ PaperProps: menuPaperProps }}
            >
              <MenuItem value="all">All States</MenuItem>
              {STATES.map((st) => (
                <MenuItem key={st.value} value={st.value}>
                  <Stack direction="row" spacing={0.85} alignItems="center">
                    <StateDot status={st.value} />
                    <span>{st.label}</span>
                  </Stack>
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5, py: 8 }}>
          <CircularProgress size={22} />
          <Typography sx={{ fontSize: '0.86rem', color: 'text.secondary' }}>
            Loading work items...
          </Typography>
        </Box>
      ) : viewMode === 'list' ? (
        /* ---------- LIST VIEW (DevOps style table) ---------- */
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden', borderColor: 'divider' }}>
          {items.length === 0 ? (
            <Box sx={{ py: 7, px: 3, textAlign: 'center' }}>
              <AssignmentOutlined sx={{ fontSize: 38, color: 'text.disabled', mb: 1 }} />
              <Typography sx={{ fontSize: '0.92rem', fontWeight: 600, mb: 0.4 }}>
                No work items in this view
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Click &ldquo;New Work Item&rdquo; or switch the department filter.
              </Typography>
            </Box>
          ) : (
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 820 }}>
                <TableHead>
                  <TableRow sx={{ bgcolor: alpha(theme.palette.text.primary, isDark ? 0.04 : 0.025) }}>
                    <TableCell sx={{ fontSize: '0.73rem', fontWeight: 700, width: 100 }}>ID</TableCell>
                    <TableCell sx={{ fontSize: '0.73rem', fontWeight: 700 }}>Title</TableCell>
                    <TableCell sx={{ fontSize: '0.73rem', fontWeight: 700, width: 170 }}>Assigned To</TableCell>
                    <TableCell sx={{ fontSize: '0.73rem', fontWeight: 700, width: 130 }}>State</TableCell>
                    <TableCell sx={{ fontSize: '0.73rem', fontWeight: 700, width: 95 }}>Dept</TableCell>
                    <TableCell sx={{ fontSize: '0.73rem', fontWeight: 700, width: 95 }}>Priority</TableCell>
                    <TableCell sx={{ fontSize: '0.73rem', fontWeight: 700, width: 115 }}>Due Date</TableCell>
                    <TableCell align="right" sx={{ fontSize: '0.73rem', fontWeight: 700, width: 85 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item) => {
                    const isOwner = String(item.owner?._id || item.owner) === currentUserId;
                    const pMeta = getPriorityMeta(item.priority);
                    const stateMeta = STATES.find((s) => s.value === item.status) || STATES[0];

                    return (
                      <TableRow key={item._id} hover>
                        <TableCell sx={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'text.secondary' }}>
                          {getShortId(item)}
                        </TableCell>
                        <TableCell sx={{ maxWidth: 340 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <AssignmentOutlined sx={{ fontSize: 15, color: '#0078d4', flexShrink: 0 }} />
                            <Box sx={{ minWidth: 0 }}>
                              <Typography
                                sx={{
                                  fontSize: '0.83rem',
                                  fontWeight: 600,
                                  cursor: isOwner ? 'pointer' : 'default',
                                  '&:hover': isOwner ? { color: '#0078d4', textDecoration: 'underline' } : {}
                                }}
                                noWrap
                                onClick={() => isOwner && openEditDialog(item)}
                              >
                                {item.title}
                              </Typography>
                              {item.description && (
                                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.7rem' }}>
                                  {item.description}
                                </Typography>
                              )}
                            </Box>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <Avatar
                              sx={{
                                width: 22,
                                height: 22,
                                fontSize: '0.62rem',
                                fontWeight: 700,
                                bgcolor: alpha('#0078d4', 0.14),
                                color: '#0078d4'
                              }}
                            >
                              {getInitials(item.owner)}
                            </Avatar>
                            <Typography sx={{ fontSize: '0.79rem' }} noWrap>
                              {getFullName(item.owner)}
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          {isOwner ? (
                            <Select
                              size="small"
                              variant="standard"
                              disableUnderline
                              value={stateMeta.value}
                              onChange={(e) => handleQuickStateChange(item, e.target.value)}
                              sx={{ fontSize: '0.79rem', fontWeight: 600 }}
                              MenuProps={{ PaperProps: menuPaperProps }}
                            >
                              {STATES.map((st) => (
                                <MenuItem key={st.value} value={st.value} sx={{ fontSize: '0.8rem' }}>
                                  <Stack direction="row" spacing={0.85} alignItems="center">
                                    <StateDot status={st.value} />
                                    <span>{st.label}</span>
                                  </Stack>
                                </MenuItem>
                              ))}
                            </Select>
                          ) : (
                            <Stack direction="row" spacing={0.75} alignItems="center">
                              <StateDot status={stateMeta.value} />
                              <Typography sx={{ fontSize: '0.79rem' }}>{stateMeta.label}</Typography>
                            </Stack>
                          )}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            variant="outlined"
                            label={item.department?.code || '—'}
                            sx={{ height: 19, fontSize: '0.65rem', fontWeight: 600 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.4} alignItems="center">
                            <FlagOutlined sx={{ fontSize: 13, color: pMeta.color }} />
                            <Typography sx={{ fontSize: '0.76rem', color: pMeta.color, fontWeight: 600 }}>
                              {pMeta.label}
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.77rem', whiteSpace: 'nowrap', color: 'text.secondary' }}>
                          {formatDate(item.dueDate)}
                        </TableCell>
                        <TableCell align="right">
                          {isOwner ? (
                            <Stack direction="row" spacing={0.25} justifyContent="flex-end">
                              <Tooltip title="Edit">
                                <IconButton size="small" onClick={() => openEditDialog(item)}>
                                  <EditOutlined sx={{ fontSize: 15 }} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => setDeleteDialog({ open: true, item })}
                                >
                                  <DeleteOutline sx={{ fontSize: 15 }} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          ) : (
                            <Typography variant="caption" color="text.disabled">
                              —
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
      ) : (
        /* ---------- BOARD VIEW (New / Active / Closed columns) ---------- */
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
            gap: 1.75,
            alignItems: 'start'
          }}
        >
          {STATES.map((col) => {
            const colItems = groupedByState[col.value] || [];
            return (
              <Paper
                key={col.value}
                variant="outlined"
                sx={{
                  borderRadius: 2,
                  borderColor: 'divider',
                  bgcolor: alpha(theme.palette.text.primary, isDark ? 0.03 : 0.018),
                  overflow: 'hidden'
                }}
              >
                {/* Column Header */}
                <Box
                  sx={{
                    px: 1.5,
                    py: 1.1,
                    borderTop: `3px solid ${col.dotColor}`,
                    borderBottom: '1px solid',
                    borderBottomColor: 'divider',
                    bgcolor: 'background.paper',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <Stack direction="row" spacing={0.85} alignItems="center">
                    <StateDot status={col.value} size={9} />
                    <Typography sx={{ fontSize: '0.86rem', fontWeight: 700 }}>{col.label}</Typography>
                    <Chip
                      size="small"
                      label={colItems.length}
                      sx={{ height: 19, fontSize: '0.66rem', fontWeight: 700 }}
                    />
                  </Stack>
                  <Tooltip title={`Add to ${col.label}`}>
                    <IconButton size="small" onClick={() => openCreateDialog(col.value)}>
                      <Add sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>
                </Box>

                {/* Column Cards */}
                <Stack spacing={1.25} sx={{ p: 1.25, minHeight: 160 }}>
                  {colItems.length === 0 ? (
                    <Typography variant="caption" color="text.disabled" sx={{ textAlign: 'center', py: 3 }}>
                      No {col.label.toLowerCase()} items
                    </Typography>
                  ) : (
                    colItems.map((item) => {
                      const isOwner = String(item.owner?._id || item.owner) === currentUserId;
                      const pMeta = getPriorityMeta(item.priority);

                      return (
                        <Paper
                          key={item._id}
                          variant="outlined"
                          sx={{
                            p: 1.35,
                            borderRadius: 1.5,
                            borderLeft: `4px solid ${col.dotColor}`,
                            borderColor: 'divider',
                            bgcolor: 'background.paper',
                            '&:hover': { borderColor: col.dotColor }
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={0.5} sx={{ mb: 0.6 }}>
                            <Typography sx={{ fontSize: '0.69rem', fontFamily: 'monospace', color: 'text.secondary' }}>
                              {getShortId(item)}
                            </Typography>
                            <Chip
                              size="small"
                              variant="outlined"
                              label={item.department?.code || '—'}
                              sx={{ height: 17, fontSize: '0.6rem', fontWeight: 600 }}
                            />
                          </Stack>

                          <Typography
                            sx={{
                              fontSize: '0.84rem',
                              fontWeight: 600,
                              lineHeight: 1.35,
                              mb: item.description ? 0.5 : 1,
                              cursor: isOwner ? 'pointer' : 'default'
                            }}
                            onClick={() => isOwner && openEditDialog(item)}
                          >
                            {item.title}
                          </Typography>

                          {item.description && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden',
                                mb: 1
                              }}
                            >
                              {item.description}
                            </Typography>
                          )}

                          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} sx={{ mt: 0.5 }}>
                            <Stack direction="row" spacing={0.65} alignItems="center" sx={{ minWidth: 0 }}>
                              <Avatar
                                sx={{
                                  width: 21,
                                  height: 21,
                                  fontSize: '0.6rem',
                                  fontWeight: 700,
                                  bgcolor: alpha('#0078d4', 0.14),
                                  color: '#0078d4'
                                }}
                              >
                                {getInitials(item.owner)}
                              </Avatar>
                              <Typography variant="caption" noWrap sx={{ fontSize: '0.73rem' }}>
                                {getFullName(item.owner)}
                              </Typography>
                            </Stack>

                            <Stack direction="row" spacing={0.5} alignItems="center">
                              <FlagOutlined sx={{ fontSize: 13, color: pMeta.color }} />
                              {item.dueDate && (
                                <Stack direction="row" spacing={0.3} alignItems="center">
                                  <CalendarTodayOutlined sx={{ fontSize: 11, color: 'text.secondary' }} />
                                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                                    {formatDate(item.dueDate)}
                                  </Typography>
                                </Stack>
                              )}
                            </Stack>
                          </Stack>

                          {isOwner && (
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              sx={{ mt: 1, pt: 0.85, borderTop: '1px solid', borderColor: 'divider' }}
                            >
                              <Select
                                size="small"
                                variant="standard"
                                disableUnderline
                                value={col.value}
                                onChange={(e) => handleQuickStateChange(item, e.target.value)}
                                sx={{ fontSize: '0.73rem', fontWeight: 600 }}
                              >
                                {STATES.map((st) => (
                                  <MenuItem key={st.value} value={st.value} sx={{ fontSize: '0.76rem' }}>
                                    Move to {st.label}
                                  </MenuItem>
                                ))}
                              </Select>
                              <Stack direction="row" spacing={0.25}>
                                <IconButton size="small" onClick={() => openEditDialog(item)}>
                                  <EditOutlined sx={{ fontSize: 14 }} />
                                </IconButton>
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => setDeleteDialog({ open: true, item })}
                                >
                                  <DeleteOutline sx={{ fontSize: 14 }} />
                                </IconButton>
                              </Stack>
                            </Stack>
                          )}
                        </Paper>
                      );
                    })
                  )}
                </Stack>
              </Paper>
            );
          })}
        </Box>
      )}

      {/* Create / Edit Work Item Dialog */}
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
            {dialog.mode === 'create' ? 'New Work Item' : `Edit ${getShortId(dialog.item)}`}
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
                placeholder="Enter title..."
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
                placeholder="Add details or acceptance notes..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>State</Typography>
                <FormControl fullWidth size="small">
                  <Select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    sx={COMPACT_SELECT_SX}
                  >
                    {STATES.map((st) => (
                      <MenuItem key={st.value} value={st.value}>
                        <Stack direction="row" spacing={0.85} alignItems="center">
                          <StateDot status={st.value} />
                          <span>{st.label}</span>
                        </Stack>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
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
            sx={{ bgcolor: '#0078d4', '&:hover': { bgcolor: '#106ebe' } }}
          >
            {busy ? 'Saving...' : dialog.mode === 'create' ? 'Save & Create' : 'Save Changes'}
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