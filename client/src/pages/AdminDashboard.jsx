// client/src/pages/AdminDashboard.jsx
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
  Tabs,
  Tab,
  TextField,
  Select,
  MenuItem,
  FormControl,
  FormControlLabel,
  Switch,
  Checkbox,
  Divider,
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
  AdminPanelSettingsOutlined,
  Refresh,
  Add,
  EditOutlined,
  DeleteOutline,
  DeleteForeverOutlined,
  KeyOutlined,
  PersonAddOutlined,
  PersonOffOutlined,
  RestoreFromTrashOutlined,
  BadgeOutlined,
  BusinessOutlined,
  MeetingRoomOutlined,
  EventNote,
  HistoryOutlined,
  SettingsOutlined,
  Search,
  Close,
  Visibility,
  VisibilityOff,
  WarningAmberOutlined,
  ShieldOutlined,
  PeopleOutline,
  PendingActions,
  Stop,
  AutoAwesome,
  LayersOutlined,
  AssignmentOutlined
} from '@mui/icons-material';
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

const MEETING_STATUSES = ['pending_approval', 'approved', 'completed', 'rejected', 'cancelled'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const MEETING_TYPES = ['internal', 'external', 'department', 'inter-department', 'review'];

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function formatDateOnly(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function toDateTimeLocal(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getFullName(u) {
  const n = `${u?.firstName || ''} ${u?.lastName || ''}`.trim();
  return n || u?.email || 'Unknown';
}

function getInitials(u) {
  const f = u?.firstName?.[0] || '';
  const l = u?.lastName?.[0] || '';
  return `${f}${l}`.toUpperCase() || 'U';
}

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
  let out = '';
  for (let i = 0; i < 10; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function StatCard({ icon, label, value, accentColor }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        px: 1.65,
        py: 1.3,
        borderRadius: 2,
        bgcolor: 'background.paper',
        borderColor: 'divider',
        display: 'flex',
        alignItems: 'center',
        gap: 1.2,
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
        <Typography sx={{ fontSize: '1.08rem', fontWeight: 700, lineHeight: 1.15 }} noWrap>
          {value}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontSize: '0.71rem', display: 'block', lineHeight: 1.25 }}
          noWrap
        >
          {label}
        </Typography>
      </Box>
    </Paper>
  );
}

function SectionCard({ icon, title, subtitle, action, children, contentSx = {} }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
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
          px: { xs: 1.75, sm: 2.25 },
          py: 1.3,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1.25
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
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                {subtitle}
              </Typography>
            )}
          </Box>
        </Stack>
        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Box>
      <Box sx={{ p: { xs: 1.75, sm: 2.25 }, ...contentSx }}>{children}</Box>
    </Paper>
  );
}

export default function AdminDashboard() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const token = localStorage.getItem('token');

  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Data stores
  const [overview, setOverview] = useState({ stats: {}, departments: [], recentLogs: [] });
  const [users, setUsers] = useState([]);
  const [positions, setPositions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [venues, setVenues] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [settings, setSettings] = useState({
    allowPublicSignup: false,
    defaultTaskMaxDays: 30,
    autoCancelOvertimeEnabled: true,
    overtimeGraceMinutes: 30
  });

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userDeptFilter, setUserDeptFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [meetingSearch, setMeetingSearch] = useState('');
  const [meetingStatusFilter, setMeetingStatusFilter] = useState('all');
  const [profileSearch, setProfileSearch] = useState('');
  const [profileDeptFilter, setProfileDeptFilter] = useState('all');

  // Dialog states
  const [userDialog, setUserDialog] = useState({ open: false, mode: 'create', user: null });
  const [userForm, setUserForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    facultyId: '',
    departmentId: '',
    positionId: ''
  });
  const [showUserPw, setShowUserPw] = useState(false);

  const [pwDialog, setPwDialog] = useState({ open: false, user: null, newPassword: '', show: false });

  const [actingDialog, setActingDialog] = useState({
    open: false,
    user: null,
    enabled: true,
    departmentId: '',
    actingHodUntil: ''
  });

  const [deactivateDialog, setDeactivateDialog] = useState({
    open: false,
    user: null,
    cancelUpcomingHostedMeetings: true,
    archiveChats: true,
    reassignPendingTo: ''
  });

  const [hodConflict, setHodConflict] = useState({
    open: false,
    info: null,
    demoteToPositionId: '',
    reassignPendingApprovals: true,
    retry: null
  });

  const [posDialog, setPosDialog] = useState({ open: false, mode: 'create', position: null });
  const [posForm, setPosForm] = useState({
    name: '',
    code: '',
    description: '',
    hierarchyLevel: 50,
    isUnlimited: true,
    maxPerDepartment: '',
    limitScope: 'department',
    canApproveMeetings: false,
    isHodLevel: false,
    isActingHod: false,
    isAdmin: false
  });

  const [deptDialog, setDeptDialog] = useState({ open: false, mode: 'create', dept: null });
  const [deptForm, setDeptForm] = useState({ name: '', code: '', description: '', isActive: true });

  const [setHodDialog, setSetHodDialog] = useState({ open: false, dept: null, userId: '' });

  const [venueDialog, setVenueDialog] = useState({ open: false, mode: 'create', venue: null });
  const [venueForm, setVenueForm] = useState({
    name: '',
    code: '',
    building: '',
    capacity: '',
    description: '',
    isActive: true
  });

  const [meetingDialog, setMeetingDialog] = useState({ open: false, meeting: null });
  const [meetingForm, setMeetingForm] = useState({
    meeting_name: '',
    meeting_description: '',
    meeting_datetime: '',
    meeting_duration: 60,
    venue: '',
    departments: [],
    priority: 'medium',
    meetingType: 'internal',
    status: 'approved',
    meetingStarted: false,
    meetingEnded: false,
    createdBy: '',
    approver: '',
    currentScribe: '',
    rejectionReason: '',
    cancellationReason: ''
  });

  const [deleteMeetingDialog, setDeleteMeetingDialog] = useState({
    open: false,
    meeting: null,
    includeRelated: true
  });

  const [purgeDialog, setPurgeDialog] = useState({
    open: false,
    status: 'all',
    includeRelated: true,
    confirmText: ''
  });

  const [profileDialog, setProfileDialog] = useState({ open: false, user: null });
  const [profileForm, setProfileForm] = useState({
    personalEmail: '',
    phone: '',
    dob: '',
    statusMessage: '',
    presence: 'available',
    inCall: false
  });

  const notifySuccess = useCallback((msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess((prev) => (prev === msg ? '' : prev)), 4000);
  }, []);

  const apiFetch = useCallback(
    async (path, options = {}) => {
      const res = await fetch(`${API_CONFIG.baseURL}/admin${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {})
        }
      });

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        throw new Error('Unauthorized');
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data.message || `Request failed (${res.status})`);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    },
    [token]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, us, ps, ds, vs, ms, logs, cfg] = await Promise.all([
        apiFetch('/overview'),
        apiFetch('/users'),
        apiFetch('/positions'),
        apiFetch('/departments'),
        apiFetch('/venues'),
        apiFetch('/meetings'),
        apiFetch('/audit-logs?limit=80'),
        apiFetch('/settings')
      ]);
      setOverview(ov);
      setUsers(Array.isArray(us) ? us : []);
      setPositions(Array.isArray(ps) ? ps : []);
      setDepartments(Array.isArray(ds) ? ds : []);
      setVenues(Array.isArray(vs) ? vs : []);
      setMeetings(Array.isArray(ms) ? ms : []);
      setAuditLogs(Array.isArray(logs) ? logs : []);
      if (cfg) setSettings(cfg);
    } catch (err) {
      setError(err.message || 'Failed to load admin console');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeUsers = useMemo(
    () => users.filter((u) => u.isActive !== false),
    [users]
  );

  const approverCandidates = useMemo(
    () => activeUsers.filter((u) => u.canApproveMeetings || u.role === 'HOD' || u.role === 'Admin'),
    [activeUsers]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userStatusFilter === 'active' && u.isActive === false) return false;
      if (userStatusFilter === 'deactivated' && u.isActive !== false) return false;
      if (userDeptFilter !== 'all' && String(u.department?._id || '') !== userDeptFilter) {
        return false;
      }
      if (!q) return true;
      return (
        getFullName(u).toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.facultyId || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userDeptFilter, userStatusFilter]);

  const filteredMeetings = useMemo(() => {
    const q = meetingSearch.trim().toLowerCase();
    return meetings.filter((m) => {
      if (meetingStatusFilter !== 'all' && m.status !== meetingStatusFilter) return false;
      if (!q) return true;
      return (
        String(m.meeting_name || '').toLowerCase().includes(q) ||
        String(m.meetingid || '').toLowerCase().includes(q) ||
        getFullName(m.createdBy).toLowerCase().includes(q)
      );
    });
  }, [meetings, meetingSearch, meetingStatusFilter]);

  const filteredProfiles = useMemo(() => {
    const q = profileSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (profileDeptFilter !== 'all' && String(u.department?._id || '') !== profileDeptFilter) {
        return false;
      }
      if (!q) return true;
      return (
        getFullName(u).toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.personalEmail || '').toLowerCase().includes(q) ||
        String(u.facultyId || '').toLowerCase().includes(q) ||
        String(u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, profileSearch, profileDeptFilter]);

  const defaultDemotePositionId = useMemo(() => {
    const senior = positions.find((p) => /senior professor/i.test(p.name));
    if (senior) return senior._id;
    const nonHod = positions.find((p) => !p.permissions?.isHodLevel && !p.permissions?.isAdmin);
    return nonHod?._id || '';
  }, [positions]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'approved':
        return theme.palette.success.main;
      case 'pending_approval':
        return theme.palette.warning.main;
      case 'completed':
        return theme.palette.info.main;
      case 'rejected':
        return theme.palette.error.main;
      default:
        return '#64748b';
    }
  };

  /* ----- User handlers ----- */
  const openCreateUser = () => {
    setShowUserPw(false);
    setUserForm({
      firstName: '',
      lastName: '',
      email: '',
      password: generateTempPassword(),
      facultyId: '',
      departmentId: departments[0]?._id || '',
      positionId: defaultDemotePositionId
    });
    setUserDialog({ open: true, mode: 'create', user: null });
  };

  const openEditUser = (u) => {
    const userPosId = String(u.position?._id || u.position || '');
    const userRole = String(u.role || '').trim().toLowerCase();

    const matchedPos =
      positions.find((p) => String(p._id) === userPosId) ||
      positions.find((p) => String(p.name || '').trim().toLowerCase() === userRole);

    setShowUserPw(false);
    setUserForm({
      firstName: u.firstName || '',
      lastName: u.lastName || '',
      email: u.email || '',
      password: '',
      facultyId: u.facultyId || '',
      departmentId: String(u.department?._id || u.department || ''),
      positionId: matchedPos ? String(matchedPos._id) : u.role ? `role:${u.role}` : ''
    });
    setUserDialog({ open: true, mode: 'edit', user: u });
  };

  const submitUser = async (override = null) => {
    setBusy(true);
    setError('');

    const isCreate = userDialog.mode === 'create';
    const rawPos = String(userForm.positionId || '');
    const isLegacyRoleValue = rawPos.startsWith('role:');
    const selectedPos = !isLegacyRoleValue
      ? positions.find((p) => String(p._id) === rawPos)
      : null;

    const body = {
      firstName: userForm.firstName.trim(),
      lastName: userForm.lastName.trim(),
      email: userForm.email.trim(),
      facultyId: userForm.facultyId.trim(),
      departmentId: userForm.departmentId || null,
      ...(isLegacyRoleValue
        ? { role: rawPos.slice(5) }
        : {
            positionId: rawPos || null,
            ...(selectedPos?.name ? { role: selectedPos.name } : {})
          }),
      ...(isCreate ? { password: userForm.password } : {}),
      ...(override || {})
    };

    try {
      await apiFetch(isCreate ? '/users' : `/users/${userDialog.user._id}`, {
        method: isCreate ? 'POST' : 'PATCH',
        body: JSON.stringify(body)
      });
      setUserDialog({ open: false, mode: 'create', user: null });
      setHodConflict({
        open: false,
        info: null,
        demoteToPositionId: '',
        reassignPendingApprovals: true,
        retry: null
      });
      notifySuccess(isCreate ? 'User account created.' : 'User account updated.');
      await loadAll();
    } catch (err) {
      if (err.status === 409 && err.data?.code === 'PRINCIPAL_EXISTS') {
        const actingPrincipalPos = positions.find((p) =>
          /^acting principal$/i.test(String(p.name || '').trim())
        );
        setHodConflict({
          open: true,
          info: {
            ...err.data,
            type: 'principal',
            currentHod: err.data.currentPrincipal,
            department: { name: 'Organization' }
          },
          demoteToPositionId: actingPrincipalPos?._id || '',
          reassignPendingApprovals: true,
          retry: (overridePayload) =>
            submitUser({
              ...overridePayload,
              confirmReplacePrincipal: true
            })
        });
      } else if (err.status === 409 && err.data?.code === 'HOD_EXISTS') {
        setHodConflict({
          open: true,
          info: { ...err.data, type: 'hod' },
          demoteToPositionId: defaultDemotePositionId,
          reassignPendingApprovals: true,
          retry: (overridePayload) => submitUser(overridePayload)
        });
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const submitPasswordReset = async () => {
    if (!pwDialog.user?._id || pwDialog.newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/users/${pwDialog.user._id}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ newPassword: pwDialog.newPassword })
      });
      setPwDialog({ open: false, user: null, newPassword: '', show: false });
      notifySuccess('Password reset and existing sessions revoked.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitActingHod = async () => {
    if (!actingDialog.user?._id) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${actingDialog.user._id}/acting-hod`, {
        method: 'POST',
        body: JSON.stringify({
          enabled: actingDialog.enabled,
          departmentId: actingDialog.departmentId || null,
          actingHodUntil: actingDialog.actingHodUntil || null
        })
      });
      setActingDialog({ open: false, user: null, enabled: true, departmentId: '', actingHodUntil: '' });
      notifySuccess(actingDialog.enabled ? 'Acting HOD assigned.' : 'Acting HOD revoked.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitDeactivate = async () => {
    if (!deactivateDialog.user?._id) return;
    setBusy(true);
    try {
      await apiFetch(`/users/${deactivateDialog.user._id}/deactivate`, {
        method: 'POST',
        body: JSON.stringify({
          cancelUpcomingHostedMeetings: deactivateDialog.cancelUpcomingHostedMeetings,
          archiveChats: deactivateDialog.archiveChats,
          reassignPendingTo: deactivateDialog.reassignPendingTo || null
        })
      });
      setDeactivateDialog({
        open: false,
        user: null,
        cancelUpcomingHostedMeetings: true,
        archiveChats: true,
        reassignPendingTo: ''
      });
      notifySuccess('User deactivated. Historical meetings and chats remain preserved.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const restoreUser = async (u) => {
    setBusy(true);
    try {
      await apiFetch(`/users/${u._id}/restore`, { method: 'POST' });
      notifySuccess(`${getFullName(u)} restored.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  /* ----- Profile handlers (Admin Profiles tab) ----- */
  const openEditProfile = (u) => {
    setProfileForm({
      personalEmail: u.personalEmail || '',
      phone: u.phone || '',
      dob: toDateInput(u.dob),
      statusMessage: u.statusMessage || '',
      presence: u.presence || 'available',
      inCall: Boolean(u.inCall)
    });
    setProfileDialog({ open: true, user: u });
  };

  const submitProfileEdit = async () => {
    if (!profileDialog.user?._id) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/users/${profileDialog.user._id}/profile`, {
        method: 'PATCH',
        body: JSON.stringify({
          personalEmail: profileForm.personalEmail.trim(),
          phone: profileForm.phone.trim(),
          dob: profileForm.dob || null,
          statusMessage: profileForm.statusMessage.trim(),
          presence: profileForm.presence,
          inCall: Boolean(profileForm.inCall)
        })
      });
      setProfileDialog({ open: false, user: null });
      notifySuccess(`Updated profile for ${getFullName(profileDialog.user)}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  /* ----- Position handlers ----- */
  const openPosDialog = (pos = null) => {
    if (pos) {
      const hasLimit = pos.maxPerDepartment !== null && pos.maxPerDepartment !== undefined;
      setPosForm({
        name: pos.name || '',
        code: pos.code || '',
        description: pos.description || '',
        hierarchyLevel: pos.hierarchyLevel ?? 50,
        isUnlimited: !hasLimit,
        maxPerDepartment: hasLimit ? String(pos.maxPerDepartment) : '',
        limitScope: pos.limitScope || 'department',
        canApproveMeetings: Boolean(pos.permissions?.canApproveMeetings),
        isHodLevel: Boolean(pos.permissions?.isHodLevel),
        isActingHod: Boolean(pos.permissions?.isActingHod),
        isAdmin: Boolean(pos.permissions?.isAdmin)
      });
      setPosDialog({ open: true, mode: 'edit', position: pos });
    } else {
      setPosForm({
        name: '',
        code: '',
        description: '',
        hierarchyLevel: 45,
        isUnlimited: true,
        maxPerDepartment: '',
        limitScope: 'department',
        canApproveMeetings: false,
        isHodLevel: false,
        isActingHod: false,
        isAdmin: false
      });
      setPosDialog({ open: true, mode: 'create', position: null });
    }
  };

  const submitPosition = async () => {
    setBusy(true);
    setError('');
    try {
      const isCreate = posDialog.mode === 'create';
      const parsedLimit = posForm.isUnlimited
        ? null
        : Math.max(1, Number(posForm.maxPerDepartment) || 1);

      await apiFetch(isCreate ? '/positions' : `/positions/${posDialog.position._id}`, {
        method: isCreate ? 'POST' : 'PATCH',
        body: JSON.stringify({
          name: posForm.name,
          code: posForm.code,
          description: posForm.description,
          hierarchyLevel: Number(posForm.hierarchyLevel),
          maxPerDepartment: parsedLimit,
          limitScope: posForm.limitScope,
          permissions: {
            canApproveMeetings: posForm.canApproveMeetings,
            isHodLevel: posForm.isHodLevel,
            isActingHod: posForm.isActingHod,
            isAdmin: posForm.isAdmin
          }
        })
      });
      setPosDialog({ open: false, mode: 'create', position: null });
      notifySuccess(isCreate ? 'Position created.' : 'Position updated and linked users synced.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const deletePosition = async (pos) => {
    setBusy(true);
    try {
      await apiFetch(`/positions/${pos._id}`, { method: 'DELETE' });
      notifySuccess(`Position "${pos.name}" deleted.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const seedDefaultPositions = async () => {
    setBusy(true);
    try {
      const res = await apiFetch('/positions/seed-defaults', { method: 'POST' });
      notifySuccess(`Seeded ${res.created} default position(s).`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  /* ----- Department handlers ----- */
  const submitDepartment = async () => {
    setBusy(true);
    setError('');
    try {
      const isCreate = deptDialog.mode === 'create';
      await apiFetch(isCreate ? '/departments' : `/departments/${deptDialog.dept._id}`, {
        method: isCreate ? 'POST' : 'PATCH',
        body: JSON.stringify(deptForm)
      });
      setDeptDialog({ open: false, mode: 'create', dept: null });
      notifySuccess(isCreate ? 'Department added.' : 'Department updated.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitSetHod = async (hodOverride = null) => {
    if (!setHodDialog.dept?._id) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/departments/${setHodDialog.dept._id}/set-hod`, {
        method: 'POST',
        body: JSON.stringify({
          userId: setHodDialog.userId || null,
          ...(hodOverride || {})
        })
      });
      setSetHodDialog({ open: false, dept: null, userId: '' });
      setHodConflict({ open: false, info: null, demoteToPositionId: '', reassignPendingApprovals: true, retry: null });
      notifySuccess('Department HOD updated.');
      await loadAll();
    } catch (err) {
      if (err.status === 409 && err.data?.code === 'HOD_EXISTS') {
        setHodConflict({
          open: true,
          info: { ...err.data, type: 'hod' },
          demoteToPositionId: defaultDemotePositionId,
          reassignPendingApprovals: true,
          retry: (overridePayload) => submitSetHod(overridePayload)
        });
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  /* ----- Venue handlers ----- */
  const submitVenue = async () => {
    setBusy(true);
    setError('');
    try {
      const isCreate = venueDialog.mode === 'create';
      await apiFetch(isCreate ? '/venues' : `/venues/${venueDialog.venue._id}`, {
        method: isCreate ? 'POST' : 'PATCH',
        body: JSON.stringify(venueForm)
      });
      setVenueDialog({ open: false, mode: 'create', venue: null });
      notifySuccess(isCreate ? 'Venue added.' : 'Venue updated.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  /* ----- Meeting handlers ----- */
  const openEditMeeting = (m) => {
    setMeetingForm({
      meeting_name: m.meeting_name || '',
      meeting_description: m.meeting_description || '',
      meeting_datetime: toDateTimeLocal(m.meeting_datetime),
      meeting_duration: m.meeting_duration || 60,
      venue: m.venue?._id || '',
      departments: Array.isArray(m.departments) ? m.departments.map((d) => d._id || d) : [],
      priority: m.priority || 'medium',
      meetingType: m.meetingType || 'internal',
      status: m.status || 'approved',
      meetingStarted: Boolean(m.meetingStarted),
      meetingEnded: Boolean(m.meetingEnded),
      createdBy: m.createdBy?._id || '',
      approver: m.approver?._id || '',
      currentScribe: m.currentScribe?._id || '',
      rejectionReason: m.rejectionReason || '',
      cancellationReason: m.cancellationReason || ''
    });
    setMeetingDialog({ open: true, meeting: m });
  };

  const submitMeetingOverride = async () => {
    if (!meetingDialog.meeting?._id) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/meetings/${meetingDialog.meeting._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...meetingForm,
          meeting_datetime: meetingForm.meeting_datetime
            ? new Date(meetingForm.meeting_datetime).toISOString()
            : undefined,
          meeting_duration: Number(meetingForm.meeting_duration) || 60
        })
      });
      setMeetingDialog({ open: false, meeting: null });
      notifySuccess('Meeting updated.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const forceEndMeeting = async (m) => {
    setBusy(true);
    try {
      await apiFetch(`/meetings/${m._id}/force-end`, { method: 'POST' });
      notifySuccess(`Force-ended "${m.meeting_name}".`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteSingleMeeting = async () => {
    if (!deleteMeetingDialog.meeting?._id) return;
    setBusy(true);
    try {
      await apiFetch(
        `/meetings/${deleteMeetingDialog.meeting._id}?includeRelated=${deleteMeetingDialog.includeRelated}`,
        { method: 'DELETE' }
      );
      setDeleteMeetingDialog({ open: false, meeting: null, includeRelated: true });
      notifySuccess('Meeting deleted.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmPurgeMeetings = async () => {
    if (purgeDialog.confirmText !== 'DELETE ALL MEETINGS') return;
    setBusy(true);
    try {
      const res = await apiFetch('/meetings', {
        method: 'DELETE',
        body: JSON.stringify({
          confirmText: purgeDialog.confirmText,
          status: purgeDialog.status,
          includeRelated: purgeDialog.includeRelated
        })
      });
      setPurgeDialog({ open: false, status: 'all', includeRelated: true, confirmText: '' });
      notifySuccess(res.message || 'Meetings deleted.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  /* ----- Settings handler ----- */
  const saveSettings = async () => {
    setBusy(true);
    try {
      const updated = await apiFetch('/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings)
      });
      setSettings(updated);
      notifySuccess('System settings saved.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const menuPaperProps = {
    variant: 'outlined',
    elevation: 0,
    sx: { mt: 0.5, borderRadius: 2, maxHeight: 280, bgcolor: 'background.paper', borderColor: 'divider' }
  };

  const isPrincipalConflict = hodConflict.info?.type === 'principal';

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
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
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
            <AdminPanelSettingsOutlined sx={{ fontSize: 21 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={0.85} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                Admin Control Center
              </Typography>
              <Chip
                size="small"
                icon={<ShieldOutlined sx={{ fontSize: '12px !important' }} />}
                label="Administrator"
                sx={{
                  height: 21,
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  bgcolor: alpha(theme.palette.primary.main, 0.12),
                  color: 'primary.main'
                }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
              Manage users, credentials, positions, HOD &amp; Principal assignments, departments, venues, and meetings.
            </Typography>
          </Box>
        </Stack>

        <Tooltip title="Refresh admin data">
          <span>
            <IconButton
              size="small"
              onClick={loadAll}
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

      {/* Navigation Tabs */}
      <Paper
        variant="outlined"
        sx={{ px: 1, mb: 2.25, borderRadius: 2, bgcolor: 'background.paper', borderColor: 'divider' }}
      >
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 44,
            '& .MuiTab-root': { minHeight: 44, px: 1.5, fontSize: '0.81rem', fontWeight: 600, textTransform: 'none' }
          }}
        >
          <Tab label="Overview" />
          <Tab label={`Users (${users.length})`} />
          <Tab label={`Positions (${positions.length})`} />
          <Tab label={`Departments (${departments.length})`} />
          <Tab label={`Meetings (${meetings.length})`} />
          <Tab label={`Venues (${venues.length})`} />
          <Tab label="Audit Log" />
          <Tab label="Settings" />
          <Tab label={`Profiles (${users.length})`} />
        </Tabs>
      </Paper>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1.5, py: 8 }}>
          <CircularProgress size={22} />
          <Typography sx={{ fontSize: '0.86rem', color: 'text.secondary' }}>
            Loading admin data...
          </Typography>
        </Box>
      ) : (
        <>
          {/* TAB 0: OVERVIEW */}
          {tab === 0 && (
            <Stack spacing={2.25}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                  gap: 1.5
                }}
              >
                <StatCard icon={<PeopleOutline sx={{ fontSize: 18 }} />} label="Active Users" value={overview.stats.activeUsers || 0} accentColor={theme.palette.primary.main} />
                <StatCard icon={<PersonOffOutlined sx={{ fontSize: 18 }} />} label="Deactivated" value={overview.stats.deactivatedUsers || 0} accentColor="#64748b" />
                <StatCard icon={<BusinessOutlined sx={{ fontSize: 18 }} />} label="Departments" value={overview.stats.departmentsCount || 0} accentColor={theme.palette.info.main} />
                <StatCard icon={<BadgeOutlined sx={{ fontSize: 18 }} />} label="Positions" value={overview.stats.positionsCount || 0} accentColor={theme.palette.secondary.main} />
                <StatCard icon={<LayersOutlined sx={{ fontSize: 18 }} />} label="Total Meetings" value={overview.stats.totalMeetings || 0} accentColor={theme.palette.primary.main} />
                <StatCard icon={<PendingActions sx={{ fontSize: 18 }} />} label="Pending Approvals" value={overview.stats.pendingMeetings || 0} accentColor={theme.palette.warning.main} />
                <StatCard icon={<MeetingRoomOutlined sx={{ fontSize: 18 }} />} label="Venues" value={overview.stats.venuesCount || 0} accentColor={theme.palette.success.main} />
                <StatCard icon={<AssignmentOutlined sx={{ fontSize: 18 }} />} label="Tasks" value={overview.stats.totalTasks || 0} accentColor={theme.palette.info.main} />
              </Box>

              <SectionCard
                icon={<BusinessOutlined sx={{ fontSize: 18 }} />}
                title="Department Governance"
                subtitle="HOD coverage, Acting HODs, and pending approvals per department"
                contentSx={{ p: 0 }}
              >
                <TableContainer sx={{ overflowX: 'auto' }}>
                  <Table size="small" sx={{ minWidth: 680 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell>Department</TableCell>
                        <TableCell>HOD</TableCell>
                        <TableCell>Acting HOD</TableCell>
                        <TableCell align="right">Users</TableCell>
                        <TableCell align="right">Meetings</TableCell>
                        <TableCell align="right">Pending</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(overview.departments || []).map((d) => (
                        <TableRow key={d._id} hover>
                          <TableCell>
                            <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }}>{d.name}</Typography>
                            <Typography variant="caption" color="text.secondary">{d.code}</Typography>
                          </TableCell>
                          <TableCell>
                            {d.hasActiveHod ? (
                              <Typography sx={{ fontSize: '0.8rem', fontWeight: 500 }}>{getFullName(d.hod)}</Typography>
                            ) : (
                              <Chip size="small" label="Missing HOD" color="warning" variant="outlined" sx={{ height: 20, fontSize: '0.66rem' }} />
                            )}
                          </TableCell>
                          <TableCell>
                            {d.hasActiveActingHod ? (
                              <Box>
                                <Typography sx={{ fontSize: '0.79rem' }}>{getFullName(d.actingHod)}</Typography>
                                {d.actingHodUntil && (
                                  <Typography variant="caption" color="text.secondary">
                                    Until {formatDateOnly(d.actingHodUntil)}
                                  </Typography>
                                )}
                              </Box>
                            ) : (
                              <Typography variant="caption" color="text.secondary">—</Typography>
                            )}
                          </TableCell>
                          <TableCell align="right">{d.memberCount}</TableCell>
                          <TableCell align="right">{d.meetingCount}</TableCell>
                          <TableCell align="right">{d.pendingApprovals}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </SectionCard>

              <SectionCard
                icon={<HistoryOutlined sx={{ fontSize: 18 }} />}
                title="Recent Admin Activity"
                subtitle="Latest governance actions across MeetFlow"
              >
                {overview.recentLogs?.length ? (
                  <Stack spacing={1}>
                    {overview.recentLogs.map((log) => (
                      <Box
                        key={log._id}
                        sx={{
                          px: 1.35,
                          py: 0.9,
                          borderRadius: 1.5,
                          border: '1px solid',
                          borderColor: 'divider',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 1
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontSize: '0.81rem', fontWeight: 500 }}>{log.summary}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            by {getFullName(log.actor)} • {log.action}
                          </Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          {formatDateTime(log.createdAt)}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Typography variant="caption" color="text.secondary">No admin activity recorded yet.</Typography>
                )}
              </SectionCard>
            </Stack>
          )}

          {/* TAB 1: USERS */}
          {tab === 1 && (
            <SectionCard
              icon={<PeopleOutline sx={{ fontSize: 18 }} />}
              title="Users & Accounts"
              subtitle="Admin-managed signup, password resets, position/HOD/Principal changes, and soft deactivation"
              action={
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<PersonAddOutlined sx={{ fontSize: '15px !important' }} />}
                  onClick={openCreateUser}
                  sx={{ minHeight: 33, fontSize: '0.78rem' }}
                >
                  Add User
                </Button>
              }
            >
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} sx={{ mb: 2 }}>
                <TextField
                  size="small"
                  placeholder="Search name, email, faculty ID, position..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search sx={{ fontSize: 16, color: 'text.secondary' }} />
                      </InputAdornment>
                    )
                  }}
                  sx={{ flex: 1, ...COMPACT_INPUT_SX }}
                />
                <FormControl size="small" sx={{ minWidth: 160 }}>
                  <Select value={userDeptFilter} onChange={(e) => setUserDeptFilter(e.target.value)} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    <MenuItem value="all">All Departments</MenuItem>
                    {departments.map((d) => (
                      <MenuItem key={d._id} value={d._id}>{d.name} ({d.code})</MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 140 }}>
                  <Select value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    <MenuItem value="all">All Status</MenuItem>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="deactivated">Deactivated</MenuItem>
                  </Select>
                </FormControl>
              </Stack>

              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1.75, overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 780 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>User</TableCell>
                      <TableCell>Department</TableCell>
                      <TableCell>Position &amp; Privileges</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredUsers.map((u) => {
                      const inactive = u.isActive === false;
                      return (
                        <TableRow key={u._id} hover sx={{ opacity: inactive ? 0.72 : 1 }}>
                          <TableCell>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Avatar sx={{ width: 28, height: 28, fontSize: '0.7rem', fontWeight: 700, bgcolor: alpha(theme.palette.primary.main, 0.14), color: 'primary.main' }}>
                                {getInitials(u)}
                              </Avatar>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }} noWrap>
                                  {getFullName(u)}{inactive ? ' (Deactivated)' : ''}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                  {u.email}{u.facultyId ? ` • ${u.facultyId}` : ''}
                                </Typography>
                              </Box>
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Typography sx={{ fontSize: '0.8rem' }}>
                              {u.department ? `${u.department.name} (${u.department.code})` : '—'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              <Chip size="small" label={u.position?.name || u.role || 'Faculty'} variant="outlined" sx={{ height: 20, fontSize: '0.66rem' }} />
                              {u.canApproveMeetings && (
                                <Chip size="small" label="Can Approve" color="success" sx={{ height: 20, fontSize: '0.64rem', bgcolor: alpha(theme.palette.success.main, 0.14), color: theme.palette.success.main }} />
                              )}
                              {u.isActingHod && !inactive && (
                                <Chip
                                  size="small"
                                  label={`Acting HOD${u.actingHodDepartment?.code ? ` (${u.actingHodDepartment.code})` : ''}`}
                                  sx={{ height: 20, fontSize: '0.64rem', bgcolor: alpha(theme.palette.warning.main, 0.15), color: theme.palette.warning.main }}
                                />
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={inactive ? 'Deactivated' : 'Active'}
                              sx={{
                                height: 20,
                                fontSize: '0.65rem',
                                fontWeight: 600,
                                bgcolor: alpha(inactive ? '#64748b' : theme.palette.success.main, 0.14),
                                color: inactive ? 'text.secondary' : theme.palette.success.main
                              }}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.4} justifyContent="flex-end">
                              <Tooltip title="Edit user / position">
                                <IconButton size="small" onClick={() => openEditUser(u)}><EditOutlined sx={{ fontSize: 16 }} /></IconButton>
                              </Tooltip>
                              {!inactive && (
                                <>
                                  <Tooltip title="Assign / revoke Acting HOD">
                                    <IconButton
                                      size="small"
                                      color={u.isActingHod ? 'warning' : 'default'}
                                      onClick={() =>
                                        setActingDialog({
                                          open: true,
                                          user: u,
                                          enabled: true,
                                          departmentId: u.actingHodDepartment?._id || u.department?._id || '',
                                          actingHodUntil: toDateInput(u.actingHodUntil)
                                        })
                                      }
                                    >
                                      <ShieldOutlined sx={{ fontSize: 16 }} />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Reset password">
                                    <IconButton
                                      size="small"
                                      onClick={() => setPwDialog({ open: true, user: u, newPassword: '', show: false })}
                                    >
                                      <KeyOutlined sx={{ fontSize: 16 }} />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Deactivate user (preserves history)">
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() =>
                                        setDeactivateDialog({
                                          open: true,
                                          user: u,
                                          cancelUpcomingHostedMeetings: true,
                                          archiveChats: true,
                                          reassignPendingTo: ''
                                        })
                                      }
                                    >
                                      <PersonOffOutlined sx={{ fontSize: 16 }} />
                                    </IconButton>
                                  </Tooltip>
                                </>
                              )}
                              {inactive && (
                                <Tooltip title="Restore account">
                                  <IconButton size="small" color="success" onClick={() => restoreUser(u)}>
                                    <RestoreFromTrashOutlined sx={{ fontSize: 17 }} />
                                  </IconButton>
                                </Tooltip>
                              )}
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </SectionCard>
          )}

          {/* TAB 2: POSITIONS */}
          {tab === 2 && (
            <SectionCard
              icon={<BadgeOutlined sx={{ fontSize: 18 }} />}
              title="Positions & Privilege Matrix"
              subtitle="Define academic or administrative positions, department or organization headcount limits, and privileges"
              action={
                <Stack direction="row" spacing={1}>
                  <Button size="small" variant="outlined" startIcon={<AutoAwesome sx={{ fontSize: '15px !important' }} />} onClick={seedDefaultPositions} disabled={busy}>
                    Seed Defaults
                  </Button>
                  <Button size="small" variant="contained" startIcon={<Add sx={{ fontSize: '16px !important' }} />} onClick={() => openPosDialog(null)}>
                    Add Position
                  </Button>
                </Stack>
              }
            >
              {positions.length === 0 ? (
                <Box sx={{ p: 4, border: '1px dashed', borderColor: 'divider', borderRadius: 2, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, mb: 0.5 }}>No positions configured yet</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                    Click &ldquo;Seed Defaults&rdquo; to add Admin, Principal, Acting Principal, HOD, Acting HOD, Professor, and Lecturer.
                  </Typography>
                </Box>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1.75, overflowX: 'auto' }}>
                  <Table size="small" sx={{ minWidth: 760 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell>Position</TableCell>
                        <TableCell>Hierarchy</TableCell>
                        <TableCell>Limit / Scope</TableCell>
                        <TableCell>Privileges</TableCell>
                        <TableCell align="right">Active Users</TableCell>
                        <TableCell align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {positions.map((pos) => (
                        <TableRow key={pos._id} hover>
                          <TableCell>
                            <Typography sx={{ fontSize: '0.83rem', fontWeight: 600 }}>{pos.name}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {pos.code ? `${pos.code} • ` : ''}{pos.description || '—'}
                            </Typography>
                          </TableCell>
                          <TableCell>Level {pos.hierarchyLevel}</TableCell>
                          <TableCell>
                            {pos.maxPerDepartment != null ? (
                              <Chip
                                size="small"
                                label={`${pos.maxPerDepartment} / ${pos.limitScope === 'organization' ? 'org' : 'dept'}`}
                                variant="outlined"
                                sx={{ height: 20, fontSize: '0.66rem', fontWeight: 600 }}
                              />
                            ) : (
                              <Chip
                                size="small"
                                label="N/A (Unlimited)"
                                sx={{
                                  height: 20,
                                  fontSize: '0.65rem',
                                  bgcolor: alpha(theme.palette.info.main, 0.12),
                                  color: theme.palette.info.main
                                }}
                              />
                            )}
                          </TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                              {pos.permissions?.isAdmin && <Chip size="small" label="Admin" color="primary" sx={{ height: 20, fontSize: '0.64rem' }} />}
                              {pos.permissions?.isHodLevel && <Chip size="small" label="HOD Level" sx={{ height: 20, fontSize: '0.64rem', bgcolor: alpha(theme.palette.warning.main, 0.14), color: theme.palette.warning.main }} />}
                              {pos.permissions?.isActingHod && <Chip size="small" label="Acting HOD" sx={{ height: 20, fontSize: '0.64rem', bgcolor: alpha(theme.palette.info.main, 0.14), color: theme.palette.info.main }} />}
                              {pos.permissions?.canApproveMeetings && <Chip size="small" label="Can Approve" sx={{ height: 20, fontSize: '0.64rem', bgcolor: alpha(theme.palette.success.main, 0.14), color: theme.palette.success.main }} />}
                              {!pos.permissions?.isAdmin && !pos.permissions?.canApproveMeetings && !pos.permissions?.isHodLevel && !pos.permissions?.isActingHod && (
                                <Typography variant="caption" color="text.secondary">Standard</Typography>
                              )}
                            </Stack>
                          </TableCell>
                          <TableCell align="right">{pos.userCount || 0}</TableCell>
                          <TableCell align="right">
                            <IconButton size="small" onClick={() => openPosDialog(pos)}><EditOutlined sx={{ fontSize: 16 }} /></IconButton>
                            {!pos.isSystem && (
                              <Tooltip title="Delete position">
                                <IconButton size="small" color="error" onClick={() => deletePosition(pos)}>
                                  <DeleteOutline sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </SectionCard>
          )}

          {/* TAB 3: DEPARTMENTS */}
          {tab === 3 && (
            <SectionCard
              icon={<BusinessOutlined sx={{ fontSize: 18 }} />}
              title="Departments"
              subtitle="Add departments and assign or replace each department's HOD"
              action={
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Add sx={{ fontSize: '16px !important' }} />}
                  onClick={() => {
                    setDeptForm({ name: '', code: '', description: '', isActive: true });
                    setDeptDialog({ open: true, mode: 'create', dept: null });
                  }}
                >
                  Add Department
                </Button>
              }
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                  gap: 1.5
                }}
              >
                {departments.map((d) => (
                  <Paper key={d._id} variant="outlined" sx={{ p: 1.75, borderRadius: 2, bgcolor: 'transparent' }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1} sx={{ mb: 1 }}>
                      <Box>
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <Typography sx={{ fontSize: '0.94rem', fontWeight: 700 }}>{d.name}</Typography>
                          <Chip size="small" variant="outlined" label={d.code} sx={{ height: 19, fontSize: '0.64rem' }} />
                        </Stack>
                        {d.description && (
                          <Typography variant="caption" color="text.secondary">{d.description}</Typography>
                        )}
                      </Box>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setDeptForm({
                            name: d.name || '',
                            code: d.code || '',
                            description: d.description || '',
                            isActive: d.isActive !== false
                          });
                          setDeptDialog({ open: true, mode: 'edit', dept: d });
                        }}
                      >
                        <EditOutlined sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Stack>

                    <Divider sx={{ my: 1 }} />
                    <Stack spacing={0.6} sx={{ mb: 1.25 }}>
                      <Typography variant="caption" color="text.secondary">
                        HOD: <Box component="strong" sx={{ color: 'text.primary' }}>{d.hod ? getFullName(d.hod) : 'Not assigned'}</Box>
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Acting HOD:{' '}
                        <Box component="strong" sx={{ color: 'text.primary' }}>
                          {d.actingHod ? `${getFullName(d.actingHod)}${d.actingHodUntil ? ` (until ${formatDateOnly(d.actingHodUntil)})` : ''}` : 'None'}
                        </Box>
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {d.userCount || 0} active users • {d.meetingCount || 0} meetings • {d.pendingApprovals || 0} pending approvals
                      </Typography>
                    </Stack>

                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setSetHodDialog({ open: true, dept: d, userId: d.hod?._id || '' })}
                      sx={{ minHeight: 30, fontSize: '0.75rem' }}
                    >
                      Set / Change HOD
                    </Button>
                  </Paper>
                ))}
              </Box>
            </SectionCard>
          )}

          {/* TAB 4: MEETINGS */}
          {tab === 4 && (
            <SectionCard
              icon={<EventNote sx={{ fontSize: 18 }} />}
              title="All Meetings Override"
              subtitle="Edit any field, force-end stuck sessions, or delete meetings regardless of status"
              action={
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteForeverOutlined sx={{ fontSize: '16px !important' }} />}
                  onClick={() => setPurgeDialog({ open: true, status: 'all', includeRelated: true, confirmText: '' })}
                >
                  Delete All Meetings
                </Button>
              }
            >
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ mb: 2 }}>
                <TextField
                  size="small"
                  placeholder="Search meeting title, ID, organizer..."
                  value={meetingSearch}
                  onChange={(e) => setMeetingSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search sx={{ fontSize: 16, color: 'text.secondary' }} />
                      </InputAdornment>
                    )
                  }}
                  sx={{ flex: 1, ...COMPACT_INPUT_SX }}
                />
                <FormControl size="small" sx={{ minWidth: 165 }}>
                  <Select value={meetingStatusFilter} onChange={(e) => setMeetingStatusFilter(e.target.value)} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    <MenuItem value="all">All Statuses</MenuItem>
                    {MEETING_STATUSES.map((s) => (
                      <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>
                        {s.replace(/_/g, ' ')}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>

              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1.75, overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 800 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Meeting</TableCell>
                      <TableCell>Date &amp; Time</TableCell>
                      <TableCell>Host</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredMeetings.map((m) => {
                      const statusColor = getStatusColor(m.status);
                      const isLive = Boolean(m.meetingStarted && !m.meetingEnded && m.status === 'approved');
                      return (
                        <TableRow key={m._id} hover>
                          <TableCell>
                            <Typography sx={{ fontSize: '0.83rem', fontWeight: 600 }}>{m.meeting_name}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {m.meetingid ? `#${m.meetingid} • ` : ''}{m.venue?.name || 'Venue TBA'}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                            {formatDateTime(m.meeting_datetime)} ({m.meeting_duration || 0}m)
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.79rem' }}>
                            {getFullName(m.createdBy)}{m.createdBy?.isActive === false ? ' (Deactivated)' : ''}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={String(m.status || '').replace(/_/g, ' ')}
                              sx={{
                                height: 20,
                                fontSize: '0.65rem',
                                fontWeight: 600,
                                textTransform: 'capitalize',
                                bgcolor: alpha(statusColor, 0.14),
                                color: statusColor
                              }}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.4} justifyContent="flex-end">
                              {isLive && (
                                <Tooltip title="Force-end live meeting">
                                  <IconButton size="small" color="warning" onClick={() => forceEndMeeting(m)}>
                                    <Stop sx={{ fontSize: 16 }} />
                                  </IconButton>
                                </Tooltip>
                              )}
                              <Tooltip title="Edit any meeting value">
                                <IconButton size="small" onClick={() => openEditMeeting(m)}>
                                  <EditOutlined sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete meeting">
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => setDeleteMeetingDialog({ open: true, meeting: m, includeRelated: true })}
                                >
                                  <DeleteOutline sx={{ fontSize: 16 }} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </SectionCard>
          )}

          {/* TAB 5: VENUES */}
          {tab === 5 && (
            <SectionCard
              icon={<MeetingRoomOutlined sx={{ fontSize: 18 }} />}
              title="Venues & Rooms"
              subtitle="Manage conference rooms, seminar halls, capacity, and availability"
              action={
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Add sx={{ fontSize: '16px !important' }} />}
                  onClick={() => {
                    setVenueForm({ name: '', code: '', building: '', capacity: '', description: '', isActive: true });
                    setVenueDialog({ open: true, mode: 'create', venue: null });
                  }}
                >
                  Add Venue
                </Button>
              }
            >
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
                {venues.map((v) => (
                  <Paper key={v._id} variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'transparent' }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                      <Box>
                        <Typography sx={{ fontSize: '0.88rem', fontWeight: 700 }}>{v.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {v.code ? `${v.code}` : ''}{v.building ? ` • ${v.building}` : ''}{v.capacity ? ` • Cap ${v.capacity}` : ''}
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setVenueForm({
                            name: v.name || '',
                            code: v.code || '',
                            building: v.building || '',
                            capacity: v.capacity || '',
                            description: v.description || '',
                            isActive: v.isActive !== false
                          });
                          setVenueDialog({ open: true, mode: 'edit', venue: v });
                        }}
                      >
                        <EditOutlined sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Stack>
                    <Chip
                      size="small"
                      label={v.isActive === false ? 'Maintenance / Inactive' : 'Available'}
                      sx={{
                        mt: 1,
                        height: 20,
                        fontSize: '0.64rem',
                        bgcolor: alpha(v.isActive === false ? theme.palette.warning.main : theme.palette.success.main, 0.14),
                        color: v.isActive === false ? theme.palette.warning.main : theme.palette.success.main
                      }}
                    />
                  </Paper>
                ))}
              </Box>
            </SectionCard>
          )}

          {/* TAB 6: AUDIT LOG */}
          {tab === 6 && (
            <SectionCard
              icon={<HistoryOutlined sx={{ fontSize: 18 }} />}
              title="Audit Log"
              subtitle="Track user changes, password resets, HOD/Principal replacements, and meeting deletions"
            >
              {auditLogs.length === 0 ? (
                <Typography variant="caption" color="text.secondary">No audit entries yet.</Typography>
              ) : (
                <Stack spacing={1}>
                  {auditLogs.map((log) => (
                    <Box key={log._id} sx={{ p: 1.35, borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
                      <Stack direction="row" justifyContent="space-between" flexWrap="wrap" gap={0.5}>
                        <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }}>{log.summary}</Typography>
                        <Typography variant="caption" color="text.secondary">{formatDateTime(log.createdAt)}</Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Actor: {getFullName(log.actor)} • Action: {log.action} • Entity: {log.entityType}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </SectionCard>
          )}

          {/* TAB 7: SETTINGS */}
          {tab === 7 && (
            <SectionCard
              icon={<SettingsOutlined sx={{ fontSize: 18 }} />}
              title="Governance & App Settings"
              subtitle="Control registration access and global meeting automation rules"
            >
              <Stack spacing={2} sx={{ maxWidth: 560 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(settings.allowPublicSignup)}
                      onChange={(e) => setSettings((prev) => ({ ...prev, allowPublicSignup: e.target.checked }))}
                    />
                  }
                  label={
                    <Box>
                      <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>Allow public self-signup</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Keep OFF so only Admin can create new accounts and set passwords.
                      </Typography>
                    </Box>
                  }
                />

                <FormControlLabel
                  control={
                    <Switch
                      checked={Boolean(settings.autoCancelOvertimeEnabled)}
                      onChange={(e) => setSettings((prev) => ({ ...prev, autoCancelOvertimeEnabled: e.target.checked }))}
                    />
                  }
                  label={
                    <Box>
                      <Typography sx={{ fontSize: '0.85rem', fontWeight: 600 }}>Auto-cancel overtime unstarted meetings</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Automatically mark unstarted meetings cancelled after the grace window.
                      </Typography>
                    </Box>
                  }
                />

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
                  <Box>
                    <Typography sx={FIELD_LABEL_SX}>Default Max Task Days</Typography>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      value={settings.defaultTaskMaxDays ?? 30}
                      onChange={(e) => setSettings((prev) => ({ ...prev, defaultTaskMaxDays: e.target.value }))}
                      sx={COMPACT_INPUT_SX}
                    />
                  </Box>
                  <Box>
                    <Typography sx={FIELD_LABEL_SX}>Overtime Grace (minutes)</Typography>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      value={settings.overtimeGraceMinutes ?? 30}
                      onChange={(e) => setSettings((prev) => ({ ...prev, overtimeGraceMinutes: e.target.value }))}
                      sx={COMPACT_INPUT_SX}
                    />
                  </Box>
                </Box>

                <Box>
                  <Button variant="contained" size="small" disabled={busy} onClick={saveSettings}>
                    {busy ? 'Saving...' : 'Save Settings'}
                  </Button>
                </Box>
              </Stack>
            </SectionCard>
          )}

          {/* TAB 8: ALL PROFILES */}
          {tab === 8 && (
            <SectionCard
              icon={<PeopleOutline sx={{ fontSize: 18 }} />}
              title="All User Profiles"
              subtitle="View and edit personal details, contact info, status messages, and presence for every account"
            >
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ mb: 2 }}>
                <TextField
                  size="small"
                  placeholder="Search name, work/personal email, phone, faculty ID..."
                  value={profileSearch}
                  onChange={(e) => setProfileSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search sx={{ fontSize: 16, color: 'text.secondary' }} />
                      </InputAdornment>
                    )
                  }}
                  sx={{ flex: 1, ...COMPACT_INPUT_SX }}
                />
                <FormControl size="small" sx={{ minWidth: 170 }}>
                  <Select
                    value={profileDeptFilter}
                    onChange={(e) => setProfileDeptFilter(e.target.value)}
                    sx={COMPACT_SELECT_SX}
                    MenuProps={{ PaperProps: menuPaperProps }}
                  >
                    <MenuItem value="all">All Departments</MenuItem>
                    {departments.map((d) => (
                      <MenuItem key={d._id} value={d._id}>
                        {d.name} ({d.code})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>

              <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 1.75, overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 880 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>User</TableCell>
                      <TableCell>Contact (Personal / Phone)</TableCell>
                      <TableCell>DOB</TableCell>
                      <TableCell>Dept &amp; Position</TableCell>
                      <TableCell>Presence &amp; Status</TableCell>
                      <TableCell align="right">Edit</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredProfiles.map((u) => (
                      <TableRow key={u._id} hover>
                        <TableCell>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Avatar
                              sx={{
                                width: 28,
                                height: 28,
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                bgcolor: alpha(theme.palette.primary.main, 0.14),
                                color: 'primary.main'
                              }}
                            >
                              {getInitials(u)}
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography sx={{ fontSize: '0.82rem', fontWeight: 600 }} noWrap>
                                {getFullName(u)}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                                {u.email}{u.facultyId ? ` • ${u.facultyId}` : ''}
                              </Typography>
                            </Box>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Typography sx={{ fontSize: '0.79rem' }}>{u.personalEmail || '—'}</Typography>
                          <Typography variant="caption" color="text.secondary">{u.phone || '—'}</Typography>
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.79rem', whiteSpace: 'nowrap' }}>
                          {formatDateOnly(u.dob)}
                        </TableCell>
                        <TableCell>
                          <Typography sx={{ fontSize: '0.79rem' }}>{u.department?.code || '—'}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {u.position?.name || u.role || '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Stack spacing={0.25}>
                            <Chip
                              size="small"
                              label={u.inCall ? 'Busy (In call)' : u.presence || 'offline'}
                              sx={{ height: 20, fontSize: '0.65rem', textTransform: 'capitalize', width: 'fit-content' }}
                            />
                            {u.statusMessage && (
                              <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 180 }}>
                                “{u.statusMessage}”
                              </Typography>
                            )}
                          </Stack>
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title="Edit profile">
                            <IconButton size="small" onClick={() => openEditProfile(u)}>
                              <EditOutlined sx={{ fontSize: 16 }} />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </SectionCard>
          )}
        </>
      )}

      {/* --- CREATE / EDIT USER DIALOG --- */}
      <Dialog open={userDialog.open} onClose={() => !busy && setUserDialog({ open: false, mode: 'create', user: null })} maxWidth="sm" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ fontSize: '0.98rem', fontWeight: 700 }}>
            {userDialog.mode === 'create' ? 'Add New User (Admin Signup)' : 'Edit User Account'}
          </Typography>
          <IconButton size="small" onClick={() => setUserDialog({ open: false, mode: 'create', user: null })}><Close sx={{ fontSize: 17 }} /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.5}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>First Name *</Typography>
                <TextField fullWidth size="small" value={userForm.firstName} onChange={(e) => setUserForm((p) => ({ ...p, firstName: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Last Name *</Typography>
                <TextField fullWidth size="small" value={userForm.lastName} onChange={(e) => setUserForm((p) => ({ ...p, lastName: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.4fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Email *</Typography>
                <TextField fullWidth size="small" type="email" value={userForm.email} onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Faculty / Staff ID</Typography>
                <TextField fullWidth size="small" placeholder="IT006" value={userForm.facultyId} onChange={(e) => setUserForm((p) => ({ ...p, facultyId: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
            </Box>

            {userDialog.mode === 'create' && (
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Initial Password *</Typography>
                <Stack direction="row" spacing={1}>
                  <TextField
                    fullWidth
                    size="small"
                    type={showUserPw ? 'text' : 'password'}
                    value={userForm.password}
                    onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton size="small" onClick={() => setShowUserPw((v) => !v)}>
                            {showUserPw ? <VisibilityOff sx={{ fontSize: 16 }} /> : <Visibility sx={{ fontSize: 16 }} />}
                          </IconButton>
                        </InputAdornment>
                      )
                    }}
                    sx={COMPACT_INPUT_SX}
                  />
                  <Button size="small" variant="outlined" onClick={() => setUserForm((p) => ({ ...p, password: generateTempPassword() }))}>
                    Generate
                  </Button>
                </Stack>
              </Box>
            )}

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Department</Typography>
                <FormControl fullWidth size="small">
                  <Select value={userForm.departmentId} displayEmpty onChange={(e) => setUserForm((p) => ({ ...p, departmentId: e.target.value }))} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    <MenuItem value="">No Department</MenuItem>
                    {departments.map((d) => <MenuItem key={d._id} value={d._id}>{d.name} ({d.code})</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Position</Typography>
                <FormControl fullWidth size="small">
                  <Select value={userForm.positionId} displayEmpty onChange={(e) => setUserForm((p) => ({ ...p, positionId: e.target.value }))} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    <MenuItem value="">Select Position</MenuItem>
                    {positions.map((pos) => <MenuItem key={pos._id} value={pos._id}>{pos.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setUserDialog({ open: false, mode: 'create', user: null })}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy} onClick={() => submitUser(null)}>
            {busy ? 'Saving...' : userDialog.mode === 'create' ? 'Create Account' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* --- ADMIN EDIT PROFILE DIALOG --- */}
      <Dialog
        open={profileDialog.open}
        onClose={() => !busy && setProfileDialog({ open: false, user: null })}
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
            Edit Profile — {getFullName(profileDialog.user)}
          </Typography>
          <IconButton size="small" onClick={() => setProfileDialog({ open: false, user: null })}>
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.35}>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Personal Email</Typography>
              <TextField
                fullWidth
                size="small"
                type="email"
                value={profileForm.personalEmail}
                onChange={(e) => setProfileForm((p) => ({ ...p, personalEmail: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Phone</Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                  sx={COMPACT_INPUT_SX}
                />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Date of Birth</Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  value={profileForm.dob}
                  onChange={(e) => setProfileForm((p) => ({ ...p, dob: e.target.value }))}
                  sx={COMPACT_INPUT_SX}
                />
              </Box>
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Presence Status</Typography>
              <FormControl fullWidth size="small">
                <Select
                  value={profileForm.presence}
                  onChange={(e) => setProfileForm((p) => ({ ...p, presence: e.target.value }))}
                  sx={COMPACT_SELECT_SX}
                >
                  <MenuItem value="available">Available</MenuItem>
                  <MenuItem value="busy">Busy</MenuItem>
                  <MenuItem value="dnd">Do not disturb</MenuItem>
                  <MenuItem value="brb">Be right back</MenuItem>
                  <MenuItem value="away">Away</MenuItem>
                  <MenuItem value="offline">Offline</MenuItem>
                </Select>
              </FormControl>
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Status Message</Typography>
              <TextField
                fullWidth
                size="small"
                inputProps={{ maxLength: 140 }}
                value={profileForm.statusMessage}
                onChange={(e) => setProfileForm((p) => ({ ...p, statusMessage: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={profileForm.inCall}
                  onChange={(e) => setProfileForm((p) => ({ ...p, inCall: e.target.checked }))}
                />
              }
              label={<Typography sx={{ fontSize: '0.8rem' }}>In Call flag</Typography>}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setProfileDialog({ open: false, user: null })}>
            Cancel
          </Button>
          <Button size="small" variant="contained" disabled={busy} onClick={submitProfileEdit}>
            {busy ? 'Saving...' : 'Save Profile'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* --- HOD / PRINCIPAL CONFLICT CONFIRMATION DIALOG --- */}
      <Dialog open={hodConflict.open} onClose={() => !busy && setHodConflict((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.warning.main, isDark ? 0.1 : 0.05), display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningAmberOutlined sx={{ fontSize: 20, color: 'warning.main' }} />
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>
            {isPrincipalConflict ? 'Organization Already Has a Principal' : 'Department Already Has an HOD'}
          </Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.5}>
            <Alert severity="warning" sx={{ fontSize: '0.79rem', py: 0.4 }}>
              <strong>{isPrincipalConflict ? 'Organization' : hodConflict.info?.department?.name}</strong> currently has{' '}
              <strong>{getFullName(hodConflict.info?.currentHod)}</strong> as{' '}
              <strong>{isPrincipalConflict ? 'Principal' : 'HOD'}</strong>. Are you sure you want to replace them?
            </Alert>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>
                {isPrincipalConflict ? 'Demote previous Principal to' : 'Move previous HOD to position'}
              </Typography>
              <FormControl fullWidth size="small">
                <Select
                  value={hodConflict.demoteToPositionId}
                  onChange={(e) => setHodConflict((p) => ({ ...p, demoteToPositionId: e.target.value }))}
                  sx={COMPACT_SELECT_SX}
                >
                  {positions
                    .filter((pos) =>
                      isPrincipalConflict
                        ? !/^principal$/i.test(String(pos.name || '').trim())
                        : !pos.permissions?.isHodLevel
                    )
                    .map((pos) => <MenuItem key={pos._id} value={pos._id}>{pos.name}</MenuItem>)}
                </Select>
              </FormControl>
            </Box>
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={hodConflict.reassignPendingApprovals}
                  onChange={(e) => setHodConflict((p) => ({ ...p, reassignPendingApprovals: e.target.checked }))}
                />
              }
              label={
                <Typography sx={{ fontSize: '0.8rem' }}>
                  {isPrincipalConflict
                    ? 'Transfer pending meeting approvals to the new Principal'
                    : 'Transfer pending meeting approvals to the new HOD'}
                </Typography>
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setHodConflict((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button
            size="small"
            variant="contained"
            color="warning"
            disabled={busy}
            onClick={() =>
              hodConflict.retry?.({
                confirmReplaceHod: !isPrincipalConflict,
                confirmReplacePrincipal: isPrincipalConflict,
                demoteToPositionId: hodConflict.demoteToPositionId || null,
                reassignPendingApprovals: hodConflict.reassignPendingApprovals
              })
            }
          >
            {isPrincipalConflict ? 'Yes, Replace Principal' : 'Yes, Replace HOD'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* --- RESET PASSWORD DIALOG --- */}
      <Dialog open={pwDialog.open} onClose={() => !busy && setPwDialog({ open: false, user: null, newPassword: '', show: false })} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Reset Password</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
            Updating password for <strong>{pwDialog.user?.email}</strong> will immediately sign out their active sessions.
          </Typography>
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth
              size="small"
              type={pwDialog.show ? 'text' : 'password'}
              placeholder="New password (min 6 chars)"
              value={pwDialog.newPassword}
              onChange={(e) => setPwDialog((p) => ({ ...p, newPassword: e.target.value }))}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => setPwDialog((p) => ({ ...p, show: !p.show }))}>
                      {pwDialog.show ? <VisibilityOff sx={{ fontSize: 16 }} /> : <Visibility sx={{ fontSize: 16 }} />}
                    </IconButton>
                  </InputAdornment>
                )
              }}
              sx={COMPACT_INPUT_SX}
            />
            <Button size="small" variant="outlined" onClick={() => setPwDialog((p) => ({ ...p, newPassword: generateTempPassword(), show: true }))}>
              Generate
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setPwDialog({ open: false, user: null, newPassword: '', show: false })}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy || pwDialog.newPassword.length < 6} onClick={submitPasswordReset}>
            Update Password
          </Button>
        </DialogActions>
      </Dialog>

      {/* --- ACTING HOD DIALOG --- */}
      <Dialog open={actingDialog.open} onClose={() => !busy && setActingDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Acting HOD Assignment</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.5}>
            <Typography variant="caption" color="text.secondary">
              User: <strong>{getFullName(actingDialog.user)}</strong>
            </Typography>
            <FormControlLabel
              control={<Switch checked={actingDialog.enabled} onChange={(e) => setActingDialog((p) => ({ ...p, enabled: e.target.checked }))} />}
              label={<Typography sx={{ fontSize: '0.82rem' }}>{actingDialog.enabled ? 'Acting HOD Enabled' : 'Revoke Acting HOD'}</Typography>}
            />
            {actingDialog.enabled && (
              <>
                <Box>
                  <Typography sx={FIELD_LABEL_SX}>Department</Typography>
                  <FormControl fullWidth size="small">
                    <Select value={actingDialog.departmentId} onChange={(e) => setActingDialog((p) => ({ ...p, departmentId: e.target.value }))} sx={COMPACT_SELECT_SX}>
                      {departments.map((d) => <MenuItem key={d._id} value={d._id}>{d.name} ({d.code})</MenuItem>)}
                    </Select>
                  </FormControl>
                </Box>
                <Box>
                  <Typography sx={FIELD_LABEL_SX}>Valid Until (optional)</Typography>
                  <TextField
                    fullWidth
                    size="small"
                    type="date"
                    value={actingDialog.actingHodUntil}
                    onChange={(e) => setActingDialog((p) => ({ ...p, actingHodUntil: e.target.value }))}
                    sx={COMPACT_INPUT_SX}
                  />
                </Box>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setActingDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy} onClick={submitActingHod}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* --- DEACTIVATE USER DIALOG --- */}
      <Dialog open={deactivateDialog.open} onClose={() => !busy && setDeactivateDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.error.main, isDark ? 0.1 : 0.045) }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Deactivate Account</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.25}>
            <Typography sx={{ fontSize: '0.83rem' }}>
              Deactivate <strong>{getFullName(deactivateDialog.user)}</strong>? They will be logged out and unable to sign in, while completed meetings, minutes, attendance, and chat messages stay in history.
            </Typography>
            <FormControlLabel
              control={<Checkbox size="small" checked={deactivateDialog.cancelUpcomingHostedMeetings} onChange={(e) => setDeactivateDialog((p) => ({ ...p, cancelUpcomingHostedMeetings: e.target.checked }))} />}
              label={<Typography sx={{ fontSize: '0.79rem' }}>Cancel upcoming unstarted meetings hosted by them</Typography>}
            />
            <FormControlLabel
              control={<Checkbox size="small" checked={deactivateDialog.archiveChats} onChange={(e) => setDeactivateDialog((p) => ({ ...p, archiveChats: e.target.checked }))} />}
              label={<Typography sx={{ fontSize: '0.79rem' }}>Deactivate active 1:1 chats (history preserved)</Typography>}
            />
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Reassign pending approvals to (optional)</Typography>
              <FormControl fullWidth size="small">
                <Select value={deactivateDialog.reassignPendingTo} displayEmpty onChange={(e) => setDeactivateDialog((p) => ({ ...p, reassignPendingTo: e.target.value }))} sx={COMPACT_SELECT_SX}>
                  <MenuItem value="">Leave unchanged</MenuItem>
                  {approverCandidates
                    .filter((c) => c._id !== deactivateDialog.user?._id)
                    .map((c) => <MenuItem key={c._id} value={c._id}>{getFullName(c)} ({c.role})</MenuItem>)}
                </Select>
              </FormControl>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setDeactivateDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button size="small" variant="contained" color="error" disabled={busy} onClick={submitDeactivate}>Deactivate</Button>
        </DialogActions>
      </Dialog>

      {/* --- POSITION DIALOG --- */}
      <Dialog open={posDialog.open} onClose={() => !busy && setPosDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>{posDialog.mode === 'create' ? 'Add Position' : 'Edit Position'}</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.35}>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Position Name *</Typography>
              <TextField fullWidth size="small" placeholder="e.g., Assistant Professor" value={posForm.name} onChange={(e) => setPosForm((p) => ({ ...p, name: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Code</Typography>
                <TextField fullWidth size="small" placeholder="ASST" value={posForm.code} onChange={(e) => setPosForm((p) => ({ ...p, code: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Hierarchy Level</Typography>
                <TextField fullWidth size="small" type="number" value={posForm.hierarchyLevel} onChange={(e) => setPosForm((p) => ({ ...p, hierarchyLevel: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Description</Typography>
              <TextField fullWidth size="small" value={posForm.description} onChange={(e) => setPosForm((p) => ({ ...p, description: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Limit Scope</Typography>
              <FormControl fullWidth size="small" sx={{ mb: 1 }}>
                <Select
                  value={posForm.limitScope}
                  onChange={(e) => setPosForm((p) => ({ ...p, limitScope: e.target.value }))}
                  sx={COMPACT_SELECT_SX}
                >
                  <MenuItem value="department">Per Department</MenuItem>
                  <MenuItem value="organization">Per Organization (Global)</MenuItem>
                </Select>
              </FormControl>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                <Typography sx={{ ...FIELD_LABEL_SX, mb: 0 }}>
                  {posForm.limitScope === 'organization' ? 'Max People Per Organization' : 'Max People Per Department'}
                </Typography>
                <FormControlLabel
                  sx={{ mr: 0 }}
                  control={
                    <Checkbox
                      size="small"
                      checked={posForm.isUnlimited}
                      onChange={(e) =>
                        setPosForm((p) => ({
                          ...p,
                          isUnlimited: e.target.checked,
                          maxPerDepartment: e.target.checked ? '' : p.maxPerDepartment || '1'
                        }))
                      }
                    />
                  }
                  label={<Typography sx={{ fontSize: '0.76rem', fontWeight: 600 }}>N/A (Unlimited)</Typography>}
                />
              </Stack>
              <TextField
                fullWidth
                size="small"
                type="number"
                disabled={posForm.isUnlimited}
                placeholder={posForm.isUnlimited ? 'N/A — Unlimited people allowed' : 'e.g., 1'}
                value={posForm.isUnlimited ? '' : posForm.maxPerDepartment}
                onChange={(e) => setPosForm((p) => ({ ...p, maxPerDepartment: e.target.value }))}
                inputProps={{ min: 1 }}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
            <Divider />
            <FormControlLabel control={<Switch size="small" checked={posForm.isHodLevel} onChange={(e) => setPosForm((p) => ({ ...p, isHodLevel: e.target.checked, canApproveMeetings: e.target.checked ? true : p.canApproveMeetings }))} />} label={<Typography sx={{ fontSize: '0.8rem' }}>HOD Level (1 per department)</Typography>} />
            <FormControlLabel control={<Switch size="small" checked={posForm.isActingHod} onChange={(e) => setPosForm((p) => ({ ...p, isActingHod: e.target.checked, canApproveMeetings: e.target.checked ? true : p.canApproveMeetings }))} />} label={<Typography sx={{ fontSize: '0.8rem' }}>Acting HOD Level</Typography>} />
            <FormControlLabel control={<Switch size="small" checked={posForm.canApproveMeetings} onChange={(e) => setPosForm((p) => ({ ...p, canApproveMeetings: e.target.checked }))} />} label={<Typography sx={{ fontSize: '0.8rem' }}>Can Approve Meetings</Typography>} />
            <FormControlLabel control={<Switch size="small" checked={posForm.isAdmin} onChange={(e) => setPosForm((p) => ({ ...p, isAdmin: e.target.checked }))} />} label={<Typography sx={{ fontSize: '0.8rem' }}>Administrator Privileges</Typography>} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setPosDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy || !posForm.name.trim()} onClick={submitPosition}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* --- DEPARTMENT DIALOG --- */}
      <Dialog open={deptDialog.open} onClose={() => !busy && setDeptDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>{deptDialog.mode === 'create' ? 'Add Department' : 'Edit Department'}</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.35}>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Department Name *</Typography>
              <TextField fullWidth size="small" placeholder="e.g., Information Technology" value={deptForm.name} onChange={(e) => setDeptForm((p) => ({ ...p, name: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Department Code *</Typography>
              <TextField fullWidth size="small" placeholder="e.g., IT" value={deptForm.code} onChange={(e) => setDeptForm((p) => ({ ...p, code: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Description</Typography>
              <TextField fullWidth size="small" multiline rows={2} value={deptForm.description} onChange={(e) => setDeptForm((p) => ({ ...p, description: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setDeptDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy || !deptForm.name.trim() || !deptForm.code.trim()} onClick={submitDepartment}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* --- SET HOD DIALOG --- */}
      <Dialog open={setHodDialog.open} onClose={() => !busy && setSetHodDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Set HOD — {setHodDialog.dept?.name}</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Typography sx={FIELD_LABEL_SX}>Select User</Typography>
          <FormControl fullWidth size="small">
            <Select value={setHodDialog.userId} displayEmpty onChange={(e) => setSetHodDialog((p) => ({ ...p, userId: e.target.value }))} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
              <MenuItem value="">Remove Current HOD</MenuItem>
              {activeUsers.map((u) => (
                <MenuItem key={u._id} value={u._id}>
                  {getFullName(u)} ({u.department?.code || 'No Dept'} • {u.role})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setSetHodDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy} onClick={() => submitSetHod(null)}>Update HOD</Button>
        </DialogActions>
      </Dialog>

      {/* --- VENUE DIALOG --- */}
      <Dialog open={venueDialog.open} onClose={() => !busy && setVenueDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>{venueDialog.mode === 'create' ? 'Add Venue' : 'Edit Venue'}</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.35}>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Venue Name *</Typography>
              <TextField fullWidth size="small" placeholder="e.g., Seminar Hall A" value={venueForm.name} onChange={(e) => setVenueForm((p) => ({ ...p, name: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Code</Typography>
                <TextField fullWidth size="small" placeholder="SHA" value={venueForm.code} onChange={(e) => setVenueForm((p) => ({ ...p, code: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Capacity</Typography>
                <TextField fullWidth size="small" type="number" value={venueForm.capacity} onChange={(e) => setVenueForm((p) => ({ ...p, capacity: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
            </Box>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Building / Block</Typography>
              <TextField fullWidth size="small" value={venueForm.building} onChange={(e) => setVenueForm((p) => ({ ...p, building: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>
            <FormControlLabel control={<Switch size="small" checked={venueForm.isActive} onChange={(e) => setVenueForm((p) => ({ ...p, isActive: e.target.checked }))} />} label={<Typography sx={{ fontSize: '0.8rem' }}>Available for booking</Typography>} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setVenueDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy || !venueForm.name.trim()} onClick={submitVenue}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* --- FULL MEETING OVERRIDE DIALOG --- */}
      <Dialog open={meetingDialog.open} onClose={() => !busy && setMeetingDialog({ open: false, meeting: null })} maxWidth="md" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.98rem', fontWeight: 700 }}>Admin Edit Meeting</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.5}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.6fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Meeting Title</Typography>
                <TextField fullWidth size="small" value={meetingForm.meeting_name} onChange={(e) => setMeetingForm((p) => ({ ...p, meeting_name: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Status</Typography>
                <FormControl fullWidth size="small">
                  <Select value={meetingForm.status} onChange={(e) => setMeetingForm((p) => ({ ...p, status: e.target.value }))} sx={COMPACT_SELECT_SX}>
                    {MEETING_STATUSES.map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>{s.replace(/_/g, ' ')}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
            </Box>

            <Box>
              <Typography sx={FIELD_LABEL_SX}>Description</Typography>
              <TextField fullWidth size="small" multiline rows={2} value={meetingForm.meeting_description} onChange={(e) => setMeetingForm((p) => ({ ...p, meeting_description: e.target.value }))} sx={COMPACT_INPUT_SX} />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.3fr 0.7fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Date &amp; Time</Typography>
                <TextField fullWidth size="small" type="datetime-local" value={meetingForm.meeting_datetime} onChange={(e) => setMeetingForm((p) => ({ ...p, meeting_datetime: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Duration (min)</Typography>
                <TextField fullWidth size="small" type="number" value={meetingForm.meeting_duration} onChange={(e) => setMeetingForm((p) => ({ ...p, meeting_duration: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Venue</Typography>
                <FormControl fullWidth size="small">
                  <Select value={meetingForm.venue} displayEmpty onChange={(e) => setMeetingForm((p) => ({ ...p, venue: e.target.value }))} sx={COMPACT_SELECT_SX}>
                    <MenuItem value="">No Venue</MenuItem>
                    {venues.map((v) => <MenuItem key={v._id} value={v._id}>{v.name}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Priority</Typography>
                <FormControl fullWidth size="small">
                  <Select value={meetingForm.priority} onChange={(e) => setMeetingForm((p) => ({ ...p, priority: e.target.value }))} sx={COMPACT_SELECT_SX}>
                    {PRIORITIES.map((pr) => <MenuItem key={pr} value={pr} sx={{ textTransform: 'capitalize' }}>{pr}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Meeting Type</Typography>
                <FormControl fullWidth size="small">
                  <Select value={meetingForm.meetingType} onChange={(e) => setMeetingForm((p) => ({ ...p, meetingType: e.target.value }))} sx={COMPACT_SELECT_SX}>
                    {MEETING_TYPES.map((t) => <MenuItem key={t} value={t} sx={{ textTransform: 'capitalize' }}>{t}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Departments</Typography>
                <FormControl fullWidth size="small">
                  <Select multiple value={meetingForm.departments} onChange={(e) => setMeetingForm((p) => ({ ...p, departments: e.target.value }))} sx={COMPACT_SELECT_SX}>
                    {departments.map((d) => <MenuItem key={d._id} value={d._id}>{d.code}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Host / Creator</Typography>
                <FormControl fullWidth size="small">
                  <Select value={meetingForm.createdBy} onChange={(e) => setMeetingForm((p) => ({ ...p, createdBy: e.target.value }))} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    {users.map((u) => <MenuItem key={u._id} value={u._id}>{getFullName(u)}{u.isActive === false ? ' (Deactivated)' : ''}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Approver</Typography>
                <FormControl fullWidth size="small">
                  <Select value={meetingForm.approver} displayEmpty onChange={(e) => setMeetingForm((p) => ({ ...p, approver: e.target.value }))} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    <MenuItem value="">None</MenuItem>
                    {users.map((u) => <MenuItem key={u._id} value={u._id}>{getFullName(u)}{u.isActive === false ? ' (Deactivated)' : ''}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Scribe</Typography>
                <FormControl fullWidth size="small">
                  <Select value={meetingForm.currentScribe} displayEmpty onChange={(e) => setMeetingForm((p) => ({ ...p, currentScribe: e.target.value }))} sx={COMPACT_SELECT_SX} MenuProps={{ PaperProps: menuPaperProps }}>
                    <MenuItem value="">None</MenuItem>
                    {users.map((u) => <MenuItem key={u._id} value={u._id}>{getFullName(u)}{u.isActive === false ? ' (Deactivated)' : ''}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>
            </Box>

            <Stack direction="row" spacing={2}>
              <FormControlLabel control={<Switch size="small" checked={meetingForm.meetingStarted} onChange={(e) => setMeetingForm((p) => ({ ...p, meetingStarted: e.target.checked }))} />} label={<Typography sx={{ fontSize: '0.8rem' }}>Started</Typography>} />
              <FormControlLabel control={<Switch size="small" checked={meetingForm.meetingEnded} onChange={(e) => setMeetingForm((p) => ({ ...p, meetingEnded: e.target.checked }))} />} label={<Typography sx={{ fontSize: '0.8rem' }}>Ended</Typography>} />
            </Stack>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Rejection Reason</Typography>
                <TextField fullWidth size="small" value={meetingForm.rejectionReason} onChange={(e) => setMeetingForm((p) => ({ ...p, rejectionReason: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
              <Box>
                <Typography sx={FIELD_LABEL_SX}>Cancellation Reason</Typography>
                <TextField fullWidth size="small" value={meetingForm.cancellationReason} onChange={(e) => setMeetingForm((p) => ({ ...p, cancellationReason: e.target.value }))} sx={COMPACT_INPUT_SX} />
              </Box>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setMeetingDialog({ open: false, meeting: null })}>Cancel</Button>
          <Button size="small" variant="contained" disabled={busy} onClick={submitMeetingOverride}>Save Override</Button>
        </DialogActions>
      </Dialog>

      {/* --- SINGLE DELETE MEETING DIALOG --- */}
      <Dialog open={deleteMeetingDialog.open} onClose={() => !busy && setDeleteMeetingDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700 }}>Delete Meeting</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Typography sx={{ fontSize: '0.84rem', mb: 1.25 }}>
            Permanently delete <strong>{deleteMeetingDialog.meeting?.meeting_name}</strong>?
          </Typography>
          <FormControlLabel
            control={<Checkbox size="small" checked={deleteMeetingDialog.includeRelated} onChange={(e) => setDeleteMeetingDialog((p) => ({ ...p, includeRelated: e.target.checked }))} />}
            label={<Typography sx={{ fontSize: '0.79rem' }}>Also delete linked minutes, attendance, notifications &amp; tasks</Typography>}
          />
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setDeleteMeetingDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button size="small" variant="contained" color="error" disabled={busy} onClick={confirmDeleteSingleMeeting}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* --- BULK DELETE ALL MEETINGS DIALOG --- */}
      <Dialog open={purgeDialog.open} onClose={() => !busy && setPurgeDialog((p) => ({ ...p, open: false }))} maxWidth="xs" fullWidth>
        <DialogTitle component="div" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.error.main, isDark ? 0.12 : 0.05) }}>
          <Typography sx={{ fontSize: '0.96rem', fontWeight: 700, color: 'error.main' }}>Danger Zone: Delete Meetings</Typography>
        </DialogTitle>
        <DialogContent sx={{ px: 2.5, pt: '20px !important', pb: 2 }}>
          <Stack spacing={1.5}>
            <Alert severity="error" sx={{ fontSize: '0.78rem', py: 0.4 }}>
              This permanently removes matching meetings regardless of status (including completed and approved).
            </Alert>
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Scope</Typography>
              <FormControl fullWidth size="small">
                <Select value={purgeDialog.status} onChange={(e) => setPurgeDialog((p) => ({ ...p, status: e.target.value }))} sx={COMPACT_SELECT_SX}>
                  <MenuItem value="all">ALL meetings (every status)</MenuItem>
                  {MEETING_STATUSES.map((s) => <MenuItem key={s} value={s} sx={{ textTransform: 'capitalize' }}>Only {s.replace(/_/g, ' ')}</MenuItem>)}
                </Select>
              </FormControl>
            </Box>
            <FormControlLabel
              control={<Checkbox size="small" checked={purgeDialog.includeRelated} onChange={(e) => setPurgeDialog((p) => ({ ...p, includeRelated: e.target.checked }))} />}
              label={<Typography sx={{ fontSize: '0.79rem' }}>Also delete linked minutes, attendance, notifications &amp; tasks</Typography>}
            />
            <Box>
              <Typography sx={FIELD_LABEL_SX}>Type <strong>DELETE ALL MEETINGS</strong> to confirm</Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="DELETE ALL MEETINGS"
                value={purgeDialog.confirmText}
                onChange={(e) => setPurgeDialog((p) => ({ ...p, confirmText: e.target.value }))}
                sx={COMPACT_INPUT_SX}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.35, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button size="small" variant="outlined" onClick={() => setPurgeDialog((p) => ({ ...p, open: false }))}>Cancel</Button>
          <Button
            size="small"
            variant="contained"
            color="error"
            disabled={busy || purgeDialog.confirmText !== 'DELETE ALL MEETINGS'}
            onClick={confirmPurgeMeetings}
          >
            Purge Meetings
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}