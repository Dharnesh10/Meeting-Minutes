// client/src/pages/WorkItems.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Button,
  IconButton,
  Avatar,
  TextField,
  Select,
  MenuItem,
  FormControl,
  Alert,
  Tooltip,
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
  Search,
  Refresh,
  Close,
  MenuBookOutlined,
  DeleteOutline,
  CalendarTodayOutlined,
  FlagOutlined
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
    borderRadius: 1,
    fontSize: '0.83rem',
    bgcolor: 'background.paper'
  },
  '& .MuiOutlinedInput-input': {
    py: 0.85,
    fontSize: '0.83rem'
  }
};

const COMPACT_SELECT_SX = {
  borderRadius: 1,
  fontSize: '0.83rem',
  bgcolor: 'background.paper',
  '& .MuiSelect-select': {
    py: 0.85,
    fontSize: '0.83rem'
  }
};

const COLUMNS = [
  { value: 'new', label: 'New', dotColor: '#b2b2b2', cardBorder: '#009ccc' },
  { value: 'active', label: 'Active', dotColor: '#0078d4', cardBorder: '#009ccc' },
  { value: 'closed', label: 'Closed', dotColor: '#339933', cardBorder: '#009ccc' }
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
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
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

function StateDot({ status, size = 8 }) {
  const meta = COLUMNS.find((c) => c.value === status) || COLUMNS[0];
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

  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters: default to user's own department
  const [deptFilter, setDeptFilter] = useState('my_dept');
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  // Dialog states
  const [dialog, setDialog] = useState({ open: false, mode: 'create', item: null, readOnly: false });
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
  }, [token, deptFilter, search]);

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
    setDialog({ open: true, mode: 'create', item: null, readOnly: false });
  };

  const openCardDialog = (item) => {
    const isOwner = String(item.owner?._id || item.owner) === currentUserId;
    setForm({
      title: item.title || '',
      description: item.description || '',
      priority: item.priority || 'medium',
      status: ['new', 'active', 'closed'].includes(item.status) ? item.status : 'new',
      dueDate: toDateInput(item.dueDate)
    });
    setDialog({ open: true, mode: 'edit', item, readOnly: !isOwner });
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

      setDialog({ open: false, mode: 'create', item: null, readOnly: false });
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
      setDialog({ open: false, mode: 'create', item: null, readOnly: false });
      notifySuccess('Work item deleted.');
      await fetchItems();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const boardBg = isDark ? '#1b1d21' : '#f4f4f4';
  const dividerColor = isDark ? alpha('#fff', 0.12) : '#e1e1e1';
  const cardBg = isDark ? '#25282e' : '#ffffff';
  const actionBtnBg = isDark ? '#2e3239' : '#eaeaea';
  const actionBtnHover = isDark ? '#3a3f47' : '#dedede';

  return (
    <Box sx={{ maxWidth: 1400, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Top Toolbar */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap={1.5}
        sx={{ mb: 1.5 }}
      >
        <Typography sx={{ fontSize: '1.1rem', fontWeight: 700 }}>
          Work Items
        </Typography>

        <Stack direction="row" spacing={1} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 185 }}>
            <Select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              sx={{
                borderRadius: 1,
                fontSize: '0.8rem',
                bgcolor: 'background.paper',
                '& .MuiSelect-select': { py: 0.65 }
              }}
            >
              <MenuItem value="my_dept">My Department</MenuItem>
              <MenuItem value="mine">My Items</MenuItem>
              <MenuItem value="all">All Departments</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d._id} value={d._id}>
                  {d.name} ({d.code})
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Tooltip title="Refresh">
            <span>
              <IconButton
                size="small"
                onClick={fetchItems}
                disabled={loading}
                sx={{
                  width: 32,
                  height: 32,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1,
                  bgcolor: 'background.paper'
                }}
              >
                <Refresh sx={{ fontSize: 17 }} />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 1.5, borderRadius: 1 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 1.5, borderRadius: 1 }} onClose={() => setSuccess('')}>
          {success}
        </Alert>
      )}

      {/* Azure DevOps Style 3-Column Board */}
      <Box
        sx={{
          border: '1px solid',
          borderColor: dividerColor,
          bgcolor: boardBg,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
          minHeight: 420
        }}
      >
        {COLUMNS.map((col, colIdx) => {
          const colItems = groupedByState[col.value] || [];

          return (
            <Box
              key={col.value}
              sx={{
                borderRight: {
                  xs: 'none',
                  md: colIdx < COLUMNS.length - 1 ? `1px solid ${dividerColor}` : 'none'
                },
                borderBottom: {
                  xs: colIdx < COLUMNS.length - 1 ? `1px solid ${dividerColor}` : 'none',
                  md: 'none'
                },
                display: 'flex',
                flexDirection: 'column',
                minWidth: 0
              }}
            >
              {/* Column Title Row */}
              <Box
                sx={{
                  px: 1.5,
                  py: 1,
                  borderBottom: `1px solid ${dividerColor}`,
                  bgcolor: isDark ? '#202226' : '#f8f8f8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <Stack direction="row" spacing={0.85} alignItems="center">
                  <Typography
                    sx={{
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: isDark ? '#e5e7eb' : '#323130'
                    }}
                  >
                    {col.label}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: '0.76rem',
                      color: isDark ? '#9ca3af' : '#605e5c'
                    }}
                  >
                    {colItems.length}
                  </Typography>
                </Stack>
              </Box>

              {/* "+ New item" + search button row in the "New" column */}
              {col.value === 'new' && (
                <Box sx={{ px: 1.25, pt: 1.25, pb: 0.5 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                    <Button
                      size="small"
                      startIcon={<Add sx={{ fontSize: '16px !important', color: isDark ? '#d1d5db' : '#605e5c' }} />}
                      onClick={() => openCreateDialog('new')}
                      sx={{
                        textTransform: 'none',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        color: isDark ? '#f3f4f6' : '#201f1e',
                        bgcolor: actionBtnBg,
                        '&:hover': { bgcolor: actionBtnHover },
                        borderRadius: '2px',
                        px: 1.25,
                        py: 0.45,
                        minHeight: 30,
                        boxShadow: 'none'
                      }}
                    >
                      New item
                    </Button>

                    <Tooltip title="Search items">
                      <IconButton
                        size="small"
                        onClick={() => setShowSearch((prev) => !prev)}
                        sx={{
                          width: 30,
                          height: 30,
                          borderRadius: '2px',
                          bgcolor: actionBtnBg,
                          '&:hover': { bgcolor: actionBtnHover },
                          color: isDark ? '#d1d5db' : '#605e5c'
                        }}
                      >
                        <Search sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  </Stack>

                  {showSearch && (
                    <TextField
                      fullWidth
                      size="small"
                      autoFocus
                      placeholder="Filter work items..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Search sx={{ fontSize: 15, color: 'text.secondary' }} />
                          </InputAdornment>
                        ),
                        endAdornment: search ? (
                          <InputAdornment position="end">
                            <IconButton size="small" onClick={() => setSearch('')}>
                              <Close sx={{ fontSize: 14 }} />
                            </IconButton>
                          </InputAdornment>
                        ) : null
                      }}
                      sx={{ mt: 1, ...COMPACT_INPUT_SX }}
                    />
                  )}
                </Box>
              )}

              {/* Column Cards */}
              <Stack spacing={1.25} sx={{ p: 1.25, flex: 1 }}>
                {loading && colIdx === 0 ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress size={20} />
                  </Box>
                ) : colItems.length === 0 ? null : (
                  colItems.map((item) => {
                    const colMeta = COLUMNS.find((c) => c.value === item.status) || COLUMNS[0];
                    const due = formatDate(item.dueDate);

                    return (
                      <Paper
                        key={item._id}
                        onClick={() => openCardDialog(item)}
                        sx={{
                          p: 1.35,
                          pl: 1.5,
                          borderRadius: '3px',
                          bgcolor: cardBg,
                          border: `1px solid ${isDark ? '#3a3f47' : '#e6e6e6'}`,
                          borderLeft: `4px solid ${colMeta.cardBorder}`,
                          boxShadow: isDark
                            ? '0 1px 3px rgba(0,0,0,0.35)'
                            : '0 1px 2px rgba(0,0,0,0.08)',
                          cursor: 'pointer',
                          transition: 'box-shadow 0.15s ease',
                          '&:hover': {
                            boxShadow: isDark
                              ? '0 3px 8px rgba(0,0,0,0.5)'
                              : '0 3px 8px rgba(0,0,0,0.14)'
                          }
                        }}
                      >
                        {/* Heading (bold) + Description (normal) */}
                        <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mb: 1 }}>
                          <MenuBookOutlined
                            sx={{
                              fontSize: 16,
                              color: '#009ccc',
                              mt: '2px',
                              flexShrink: 0
                            }}
                          />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography
                              sx={{
                                fontSize: '0.84rem',
                                fontWeight: 700,
                                lineHeight: 1.35,
                                color: isDark ? '#f3f4f6' : '#201f1e',
                                wordBreak: 'break-word'
                              }}
                            >
                              {item.title}
                            </Typography>
                            {item.description && (
                              <Typography
                                sx={{
                                  fontSize: '0.79rem',
                                  fontWeight: 400,
                                  lineHeight: 1.35,
                                  color: isDark ? '#d1d5db' : '#4b5563',
                                  mt: 0.35,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                  wordBreak: 'break-word'
                                }}
                              >
                                {item.description}
                              </Typography>
                            )}
                          </Box>
                        </Stack>

                        {/* State dot + label (and subtle owner/dept/due meta) */}
                        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                          <Stack direction="row" spacing={0.75} alignItems="center">
                            <StateDot status={item.status} size={8} />
                            <Typography
                              sx={{
                                fontSize: '0.78rem',
                                color: isDark ? '#d1d5db' : '#323130'
                              }}
                            >
                              {colMeta.label}
                            </Typography>
                          </Stack>

                          <Stack direction="row" spacing={0.65} alignItems="center">
                            {due && (
                              <Tooltip title={`Due ${due}`}>
                                <CalendarTodayOutlined sx={{ fontSize: 12, color: 'text.secondary' }} />
                              </Tooltip>
                            )}
                            {item.department?.code && (
                              <Typography
                                sx={{
                                  fontSize: '0.66rem',
                                  fontWeight: 600,
                                  color: 'text.secondary'
                                }}
                              >
                                {item.department.code}
                              </Typography>
                            )}
                            <Tooltip title={getFullName(item.owner)}>
                              <Avatar
                                sx={{
                                  width: 20,
                                  height: 20,
                                  fontSize: '0.58rem',
                                  fontWeight: 700,
                                  bgcolor: alpha('#009ccc', 0.16),
                                  color: '#0078d4'
                                }}
                              >
                                {getInitials(item.owner)}
                              </Avatar>
                            </Tooltip>
                          </Stack>
                        </Stack>
                      </Paper>
                    );
                  })
                )}
              </Stack>
            </Box>
          );
        })}
      </Box>

      {/* Create / Edit / View Dialog */}
      <Dialog
        open={dialog.open}
        onClose={() => !busy && setDialog({ open: false, mode: 'create', item: null, readOnly: false })}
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
          <Stack direction="row" spacing={0.85} alignItems="center">
            <MenuBookOutlined sx={{ fontSize: 18, color: '#009ccc' }} />
            <Typography sx={{ fontSize: '0.95rem', fontWeight: 700 }}>
              {dialog.mode === 'create'
                ? 'New work item'
                : dialog.readOnly
                  ? 'View work item'
                  : 'Edit work item'}
            </Typography>
          </Stack>
          <IconButton
            size="small"
            onClick={() => setDialog({ open: false, mode: 'create', item: null, readOnly: false })}
          >
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.35}>
            {dialog.readOnly && (
              <Alert severity="info" sx={{ py: 0.25, fontSize: '0.78rem' }}>
                Owned by <strong>{getFullName(dialog.item?.owner)}</strong> ({dialog.item?.department?.name || '—'}). Read-only.
              </Alert>
            )}

            <Box>
              <Typography sx={FIELD_LABEL_SX}>Title *</Typography>
              <TextField
                fullWidth
                size="small"
                disabled={dialog.readOnly}
                autoFocus={dialog.mode === 'create'}
                placeholder="Enter work item title..."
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
                disabled={dialog.readOnly}
                multiline
                rows={3}
                placeholder="Add details..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>State</Typography>
                <FormControl fullWidth size="small" disabled={dialog.readOnly}>
                  <Select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    sx={COMPACT_SELECT_SX}
                  >
                    {COLUMNS.map((c) => (
                      <MenuItem key={c.value} value={c.value}>
                        <Stack direction="row" spacing={0.85} alignItems="center">
                          <StateDot status={c.value} />
                          <span>{c.label}</span>
                        </Stack>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Priority</Typography>
                <FormControl fullWidth size="small" disabled={dialog.readOnly}>
                  <Select
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                    sx={COMPACT_SELECT_SX}
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        <Stack direction="row" spacing={0.65} alignItems="center">
                          <FlagOutlined sx={{ fontSize: 13, color: opt.color }} />
                          <span>{opt.label}</span>
                        </Stack>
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
                disabled={dialog.readOnly}
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{
            px: 2.5,
            py: 1.35,
            borderTop: '1px solid',
            borderColor: 'divider',
            justifyContent: dialog.mode === 'edit' && !dialog.readOnly ? 'space-between' : 'flex-end'
          }}
        >
          {dialog.mode === 'edit' && !dialog.readOnly && (
            <Button
              size="small"
              color="error"
              startIcon={<DeleteOutline sx={{ fontSize: '16px !important' }} />}
              onClick={() => setDeleteDialog({ open: true, item: dialog.item })}
              sx={{ textTransform: 'none' }}
            >
              Delete
            </Button>
          )}
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setDialog({ open: false, mode: 'create', item: null, readOnly: false })}
              sx={{ textTransform: 'none' }}
            >
              {dialog.readOnly ? 'Close' : 'Cancel'}
            </Button>
            {!dialog.readOnly && (
              <Button
                size="small"
                variant="contained"
                disabled={busy || !form.title.trim()}
                onClick={submitForm}
                sx={{
                  textTransform: 'none',
                  bgcolor: '#0078d4',
                  '&:hover': { bgcolor: '#106ebe' }
                }}
              >
                {busy ? 'Saving...' : dialog.mode === 'create' ? 'Save & Create' : 'Save'}
              </Button>
            )}
          </Stack>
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