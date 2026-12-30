import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Alert,
  MenuItem,
  Stack,
  CircularProgress,
  Chip,
  FormControl,
  Select,
  IconButton,
  Avatar,
  Radio,
  RadioGroup,
  FormControlLabel,
  Divider,
  InputAdornment,
  Tooltip
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  AddCircleOutline,
  Business,
  Schedule,
  DeleteOutline,
  Add,
  Edit,
  Close,
  Search,
  CalendarMonth,
  AccessTime,
  LocationOn,
  Group,
  FormatListBulleted,
  CheckCircle,
  ErrorOutline,
  CallSplit,
  Info,
  ArrowBack,
  Check,
  EventNote,
  PersonAdd
} from '@mui/icons-material';
import API_CONFIG from '../config/api';

const DURATION_PRESETS = [30, 45, 60, 90, 120];

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low', dotColor: '#64748b', paletteKey: null },
  { value: 'medium', label: 'Medium', dotColor: '#0284c7', paletteKey: 'info' },
  { value: 'high', label: 'High', dotColor: '#d97706', paletteKey: 'warning' },
  { value: 'urgent', label: 'Urgent', dotColor: '#dc2626', paletteKey: 'error' }
];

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
    fontSize: '0.85rem',
    bgcolor: 'background.paper'
  },
  '& .MuiOutlinedInput-input': {
    py: 1,
    fontSize: '0.85rem'
  },
  '& .MuiOutlinedInput-input::placeholder': {
    fontSize: '0.81rem'
  },
  '& .MuiOutlinedInput-input::-webkit-input-placeholder': {
    fontSize: '0.81rem'
  }
};

const COMPACT_SELECT_SX = {
  borderRadius: 1.5,
  fontSize: '0.85rem',
  bgcolor: 'background.paper',
  '& .MuiSelect-select': {
    py: 1,
    fontSize: '0.85rem',
    display: 'flex',
    alignItems: 'center'
  }
};

function getLocalTodayDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatEndTime(dateStr, timeStr, durationMins) {
  if (!dateStr || !timeStr) return '';
  const mins = Number(durationMins);
  if (!Number.isFinite(mins) || mins < 1) return '';
  const start = new Date(`${dateStr}T${timeStr}:00`);
  if (Number.isNaN(start.getTime())) return '';
  const end = new Date(start.getTime() + mins * 60000);
  return end.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function SectionCard({ icon, title, subtitle, action, children }) {
  const theme = useTheme();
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
          px: { xs: 2, sm: 2.5 },
          py: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.03),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexWrap: 'wrap'
        }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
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
      <Box sx={{ p: { xs: 2, sm: 2.5 } }}>{children}</Box>
    </Paper>
  );
}

export default function CreateMeeting() {
  const theme = useTheme();
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = !!id;
  const [searchParams] = useSearchParams();
  const followupMeetingId = searchParams.get('followup');
  const isFollowupMode = !!followupMeetingId;

  const [formData, setFormData] = useState({
    meeting_name: '',
    meeting_description: '',
    meeting_date: '',
    meeting_time: '',
    meeting_duration: 60,
    venue: '',
    meetingType: 'internal',
    priority: 'medium',
    selectedUsers: [],
    selectedDepartments: [],
    agenda: []
  });

  const [departments, setDepartments] = useState([]);
  const [venues, setVenues] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [userSearching, setUserSearching] = useState(false);
  const [loading, setLoading] = useState(isEditMode || isFollowupMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [venueAvailability, setVenueAvailability] = useState(null);
  const [checkingVenue, setCheckingVenue] = useState(false);

  const token = localStorage.getItem('token');

  useEffect(() => {
    if (isFollowupMode) {
      loadParentMeetingData();
    } else if (isEditMode) {
      loadMeetingData();
    }
    fetchDepartments();
    fetchVenues();
  }, [id, followupMeetingId]);

  useEffect(() => {
    if (formData.meeting_date && formData.meeting_time && formData.venue) {
      checkVenueAvailability();
    } else {
      setVenueAvailability(null);
    }
  }, [formData.meeting_date, formData.meeting_time, formData.meeting_duration, formData.venue]);

  useEffect(() => {
    if (userSearch.trim().length < 2) {
      setSearchResults([]);
      setUserSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setUserSearching(true);
      try {
        const res = await fetch(
          `${API_CONFIG.baseURL}/meetings/search/users?query=${encodeURIComponent(userSearch.trim())}`,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        const data = await res.json();
        if (!cancelled) {
          setSearchResults(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setUserSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [userSearch, token]);

  const loadMeetingData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) throw new Error('Failed to load meeting data');

      const meeting = await res.json();
      const meetingDateTime = new Date(meeting.meeting_datetime);
      const formattedDate = meetingDateTime.toISOString().split('T')[0];
      const formattedTime = meetingDateTime.toTimeString().slice(0, 5);

      const selectedUsers = (meeting.attendees || []).map((a) => ({
        _id: a.user._id || a.user,
        firstName: a.user.firstName || '',
        lastName: a.user.lastName || '',
        facultyId: a.user.facultyId || '',
        email: a.user.email || '',
        department: a.user.department || null,
        role: a.user.role || ''
      }));

      setFormData({
        meeting_name: meeting.meeting_name,
        meeting_description: meeting.meeting_description || '',
        meeting_date: formattedDate,
        meeting_time: formattedTime,
        meeting_duration: meeting.meeting_duration || 60,
        venue: meeting.venue?._id || '',
        meetingType: meeting.meetingType || 'internal',
        priority: meeting.priority || 'medium',
        selectedUsers,
        selectedDepartments: meeting.departments?.map((d) => d._id) || [],
        agenda: meeting.agenda || []
      });

      setLoading(false);
    } catch (err) {
      console.error('Load meeting error:', err);
      setError('Failed to load meeting data');
      setLoading(false);
    }
  };

  const loadParentMeetingData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/${followupMeetingId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) throw new Error('Failed to load parent meeting data');

      const parentMeeting = await res.json();

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const formattedDate = tomorrow.toISOString().split('T')[0];

      const meetingDateTime = new Date(parentMeeting.meeting_datetime);
      const formattedTime = meetingDateTime.toTimeString().slice(0, 5);

      setFormData({
        meeting_name: `Follow-up: ${parentMeeting.meeting_name}`,
        meeting_description: parentMeeting.meeting_description
          ? `Follow-up discussion: ${parentMeeting.meeting_description}`
          : 'Follow-up meeting to continue discussion',
        meeting_date: formattedDate,
        meeting_time: formattedTime,
        meeting_duration: parentMeeting.meeting_duration,
        venue: parentMeeting.venue?._id || '',
        meetingType: parentMeeting.meetingType || 'internal',
        priority: parentMeeting.priority || 'medium',
        selectedUsers:
          parentMeeting.attendees?.map((a) => ({
            _id: a.user._id || a.user,
            firstName: a.user.firstName || '',
            lastName: a.user.lastName || '',
            facultyId: a.user.facultyId || '',
            email: a.user.email || '',
            department: a.user.department || null,
            role: a.user.role || ''
          })) || [],
        selectedDepartments: parentMeeting.departments?.map((d) => d._id) || [],
        agenda: []
      });

      setLoading(false);
    } catch (err) {
      console.error('Load parent meeting error:', err);
      setError('Failed to load parent meeting data');
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/departments`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setDepartments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchVenues = async () => {
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/venues`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setVenues(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  };

  const checkVenueAvailability = async () => {
    if (!formData.venue || !formData.meeting_date || !formData.meeting_time) return;

    setCheckingVenue(true);
    try {
      const startTime = `${formData.meeting_date}T${formData.meeting_time}:00`;

      const res = await fetch(`${API_CONFIG.baseURL}/venues/check-availability`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          venueId: formData.venue,
          startTime,
          duration: formData.meeting_duration,
          excludeMeetingId: isEditMode ? id : null
        })
      });

      const data = await res.json();
      setVenueAvailability(data);
    } catch (err) {
      console.error(err);
    } finally {
      setCheckingVenue(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'meeting_duration' ? (value === '' ? '' : parseInt(value, 10)) : value
    }));
  };

  const addUserToMeeting = (user) => {
    const userId = user._id || user.id;
    if (!formData.selectedUsers.find((u) => (u._id || u.id) === userId)) {
      setFormData((prev) => ({
        ...prev,
        selectedUsers: [...prev.selectedUsers, user]
      }));
    }
    setUserSearch('');
    setSearchResults([]);
  };

  const removeUser = (userId) => {
    setFormData((prev) => ({
      ...prev,
      selectedUsers: prev.selectedUsers.filter((u) => (u._id || u.id) !== userId)
    }));
  };

  const addAgendaItem = () => {
    setFormData((prev) => ({
      ...prev,
      agenda: [...prev.agenda, { title: '', description: '', duration: 10 }]
    }));
  };

  const updateAgendaItem = (index, field, value) => {
    setFormData((prev) => {
      const newAgenda = [...prev.agenda];
      newAgenda[index] = { ...newAgenda[index], [field]: value };
      return { ...prev, agenda: newAgenda };
    });
  };

  const removeAgendaItem = (index) => {
    setFormData((prev) => ({
      ...prev,
      agenda: prev.agenda.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    if (!token) {
      window.location.href = '/login';
      return;
    }

    if (formData.selectedUsers.length === 0 && formData.selectedDepartments.length === 0) {
      setError('Please add at least one attendee or select a department');
      setSaving(false);
      return;
    }

    if (venueAvailability && !venueAvailability.available) {
      setError('Selected venue is not available for this time slot');
      setSaving(false);
      return;
    }

    if (Number(formData.meeting_duration) < 15) {
      setError('Meeting duration must be at least 15 minutes');
      setSaving(false);
      return;
    }

    try {
      // Preserve local timezone
      const localDateTime = new Date(`${formData.meeting_date}T${formData.meeting_time}:00`);

      const year = localDateTime.getFullYear();
      const month = String(localDateTime.getMonth() + 1).padStart(2, '0');
      const day = String(localDateTime.getDate()).padStart(2, '0');
      const hours = String(localDateTime.getHours()).padStart(2, '0');
      const minutes = String(localDateTime.getMinutes()).padStart(2, '0');

      const meeting_date = `${year}-${month}-${day}`;
      const meeting_time = `${hours}:${minutes}`;

      console.log('📅 Creating meeting - Input:', formData.meeting_time, '→ Sending:', meeting_time);

      const payload = {
        meeting_name: formData.meeting_name,
        meeting_description: formData.meeting_description,
        meeting_date,
        meeting_time,
        meeting_duration: formData.meeting_duration,
        venue: formData.venue,
        meetingType: formData.meetingType,
        priority: formData.priority,
        attendees: formData.selectedUsers.map((u) => u._id || u.id).filter(Boolean),
        departments: formData.selectedDepartments,
        agenda: formData.agenda.filter((a) => a.title),
        isFollowup: isFollowupMode,
        parentMeetingId: followupMeetingId || null
      };

      const url = isEditMode
        ? `${API_CONFIG.baseURL}/meetings/${id}`
        : `${API_CONFIG.baseURL}/meetings`;

      const method = isEditMode ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.status === 401) {
        localStorage.clear();
        window.location.href = '/login';
        return;
      }

      if (!res.ok) {
        throw new Error(data.message || 'Failed to save meeting');
      }

      if (isEditMode) {
        setSuccess('Meeting updated successfully');
      } else if (isFollowupMode) {
        await fetch(`${API_CONFIG.baseURL}/minutes/${followupMeetingId}/end`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        });

        setSuccess('Follow-up meeting created successfully');
      } else {
        if (data.requiresApproval) {
          setSuccess(`Meeting created - ID: ${data.meeting.meetingid}. Sent for approval.`);
        } else {
          setSuccess(`Meeting created and approved - ID: ${data.meeting.meetingid}`);
        }
      }

      setTimeout(() => {
        if (isEditMode) {
          navigate(`/meeting-details?id=${id}`);
          window.location.reload();
        } else {
          navigate('/');
        }
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to save meeting');
      setSaving(false);
    }
  };

  const endTimeLabel = useMemo(
    () => formatEndTime(formData.meeting_date, formData.meeting_time, formData.meeting_duration),
    [formData.meeting_date, formData.meeting_time, formData.meeting_duration]
  );

  const totalAgendaMinutes = useMemo(
    () => formData.agenda.reduce((sum, item) => sum + (Number(item.duration) || 0), 0),
    [formData.agenda]
  );

  const agendaExceedsDuration =
    Number(formData.meeting_duration) > 0 && totalAgendaMinutes > Number(formData.meeting_duration);

  const selectedParticipantsCount =
    formData.selectedUsers.length + formData.selectedDepartments.length;

  const departmentMap = useMemo(() => {
    const map = new Map();
    for (const d of departments) {
      map.set(d._id, d);
    }
    return map;
  }, [departments]);

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: 320,
          gap: 1.5
        }}
      >
        <CircularProgress size={22} />
        <Typography sx={{ fontSize: '0.88rem', color: 'text.secondary' }}>
          Loading meeting data...
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 920, mx: 'auto', pb: 4, minWidth: 0 }}>
      {/* Page Header */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1.5}
        sx={{ mb: 2.5, flexWrap: 'wrap', gap: 1.25 }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <Tooltip title="Back to meetings">
            <IconButton
              size="small"
              onClick={() => navigate(-1)}
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.5,
                bgcolor: 'background.paper',
                p: 0.75
              }}
            >
              <ArrowBack sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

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
            {isEditMode ? (
              <Edit sx={{ fontSize: 20 }} />
            ) : isFollowupMode ? (
              <CallSplit sx={{ fontSize: 20 }} />
            ) : (
              <AddCircleOutline sx={{ fontSize: 21 }} />
            )}
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.25 }}
              noWrap
            >
              {isEditMode
                ? 'Edit Meeting'
                : isFollowupMode
                  ? 'Create Follow-up Meeting'
                  : 'Schedule New Meeting'}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.78rem', display: 'block' }}
            >
              {isEditMode
                ? 'Update the details, venue, or participants below.'
                : isFollowupMode
                  ? 'Pre-filled from the parent meeting. Adjust fields as needed.'
                  : 'Complete the sections below to schedule your meeting and notify attendees.'}
            </Typography>
          </Box>
        </Stack>

        {(isEditMode || isFollowupMode) && (
          <Chip
            size="small"
            color="primary"
            variant="outlined"
            label={isEditMode ? 'Edit Mode' : 'Follow-up'}
            sx={{ height: 24, fontSize: '0.72rem', fontWeight: 600 }}
          />
        )}
      </Stack>

      {/* Alerts */}
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {success && (
        <Alert
          severity="success"
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
          onClose={() => setSuccess('')}
        >
          {success}
        </Alert>
      )}

      {isFollowupMode && (
        <Alert
          severity="info"
          icon={<Info sx={{ fontSize: 18 }} />}
          sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem', py: 0.5 }}
        >
          Creating a follow-up meeting linked to the parent meeting.
        </Alert>
      )}

      <form onSubmit={handleSubmit}>
        <Stack spacing={2.25}>
          {/* 1. Basics */}
          <SectionCard
            icon={<EventNote sx={{ fontSize: 18 }} />}
            title="Basics"
            subtitle="Title, purpose, category, and priority"
          >
            <Stack spacing={2}>
              <Box>
                <Typography component="label" htmlFor="meeting_name" sx={FIELD_LABEL_SX}>
                  Meeting Name{' '}
                  <Box component="span" sx={{ color: 'error.main' }}>
                    *
                  </Box>
                </Typography>
                <TextField
                  id="meeting_name"
                  name="meeting_name"
                  size="small"
                  value={formData.meeting_name}
                  onChange={handleChange}
                  required
                  fullWidth
                  placeholder="e.g., Department Review Meeting"
                  sx={COMPACT_INPUT_SX}
                />
              </Box>

              <Box>
                <Typography component="label" htmlFor="meeting_description" sx={FIELD_LABEL_SX}>
                  Description
                </Typography>
                <TextField
                  id="meeting_description"
                  name="meeting_description"
                  size="small"
                  value={formData.meeting_description}
                  onChange={handleChange}
                  multiline
                  rows={3}
                  fullWidth
                  placeholder="Brief overview of the meeting purpose and expected outcomes"
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 1.5,
                      fontSize: '0.85rem',
                      bgcolor: 'background.paper'
                    },
                    '& .MuiOutlinedInput-input::placeholder': {
                      fontSize: '0.81rem'
                    }
                  }}
                />
              </Box>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: '1fr 1.35fr' },
                  gap: 2,
                  alignItems: 'start'
                }}
              >
                <Box>
                  <Typography component="label" sx={FIELD_LABEL_SX}>
                    Meeting Type{' '}
                    <Box component="span" sx={{ color: 'error.main' }}>
                      *
                    </Box>
                  </Typography>
                  <FormControl fullWidth required size="small">
                    <Select
                      name="meetingType"
                      value={formData.meetingType}
                      onChange={handleChange}
                      displayEmpty
                      sx={COMPACT_SELECT_SX}
                    >
                      <MenuItem value="internal" sx={{ fontSize: '0.85rem' }}>
                        Internal
                      </MenuItem>
                      <MenuItem value="departmental" sx={{ fontSize: '0.85rem' }}>
                        Departmental
                      </MenuItem>
                      <MenuItem value="inter-departmental" sx={{ fontSize: '0.85rem' }}>
                        Inter-Departmental
                      </MenuItem>
                      <MenuItem value="external" sx={{ fontSize: '0.85rem' }}>
                        External
                      </MenuItem>
                    </Select>
                  </FormControl>
                </Box>

                <Box>
                  <Typography component="label" sx={FIELD_LABEL_SX}>
                    Priority Level
                  </Typography>
                  <RadioGroup
                    row
                    name="priority"
                    value={formData.priority}
                    onChange={handleChange}
                    sx={{ gap: 0.9, flexWrap: 'wrap' }}
                  >
                    {PRIORITY_OPTIONS.map((opt) => {
                      const selected = formData.priority === opt.value;
                      const accent = opt.paletteKey
                        ? theme.palette[opt.paletteKey].main
                        : opt.dotColor;

                      return (
                        <FormControlLabel
                          key={opt.value}
                          value={opt.value}
                          sx={{ m: 0 }}
                          control={
                            <Radio
                              sx={{
                                position: 'absolute',
                                opacity: 0,
                                width: 0,
                                height: 0,
                                pointerEvents: 'none'
                              }}
                            />
                          }
                          label={
                            <Box
                              sx={{
                                px: 1.4,
                                py: 0.72,
                                borderRadius: 1.5,
                                border: '1px solid',
                                borderColor: selected ? accent : 'divider',
                                bgcolor: selected ? alpha(accent, 0.1) : 'background.paper',
                                color: selected ? accent : 'text.secondary',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 0.75,
                                fontSize: '0.8rem',
                                fontWeight: selected ? 600 : 500,
                                lineHeight: 1.2,
                                transition: 'all 0.15s ease',
                                '&:hover': {
                                  borderColor: accent,
                                  bgcolor: alpha(accent, 0.06)
                                }
                              }}
                            >
                              <Box
                                sx={{
                                  width: 7,
                                  height: 7,
                                  borderRadius: '50%',
                                  bgcolor: accent,
                                  flexShrink: 0
                                }}
                              />
                              {opt.label}
                            </Box>
                          }
                        />
                      );
                    })}
                  </RadioGroup>
                </Box>
              </Box>
            </Stack>
          </SectionCard>

          {/* 2. Logistics & Timings */}
          <SectionCard
            icon={<Schedule sx={{ fontSize: 18 }} />}
            title="Logistics & Timings"
            subtitle="Date, time window, duration, and venue availability"
            action={
              endTimeLabel ? (
                <Chip
                  size="small"
                  icon={<AccessTime sx={{ fontSize: '14px !important' }} />}
                  label={`Ends at ${endTimeLabel}`}
                  variant="outlined"
                  sx={{ height: 24, fontSize: '0.73rem', fontWeight: 500 }}
                />
              ) : null
            }
          >
            <Stack spacing={2}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' },
                  gap: 2
                }}
              >
                <Box>
                  <Typography component="label" htmlFor="meeting_date" sx={FIELD_LABEL_SX}>
                    Date{' '}
                    <Box component="span" sx={{ color: 'error.main' }}>
                      *
                    </Box>
                  </Typography>
                  <TextField
                    id="meeting_date"
                    name="meeting_date"
                    type="date"
                    size="small"
                    value={formData.meeting_date}
                    onChange={handleChange}
                    required
                    fullWidth
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <CalendarMonth sx={{ fontSize: 17, color: 'text.secondary' }} />
                        </InputAdornment>
                      )
                    }}
                    InputLabelProps={{ shrink: true }}
                    inputProps={{ min: getLocalTodayDate() }}
                    sx={COMPACT_INPUT_SX}
                  />
                </Box>

                <Box>
                  <Typography component="label" htmlFor="meeting_time" sx={FIELD_LABEL_SX}>
                    Start Time{' '}
                    <Box component="span" sx={{ color: 'error.main' }}>
                      *
                    </Box>
                  </Typography>
                  <TextField
                    id="meeting_time"
                    name="meeting_time"
                    type="time"
                    size="small"
                    value={formData.meeting_time}
                    onChange={handleChange}
                    required
                    fullWidth
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <AccessTime sx={{ fontSize: 17, color: 'text.secondary' }} />
                        </InputAdornment>
                      )
                    }}
                    InputLabelProps={{ shrink: true }}
                    sx={COMPACT_INPUT_SX}
                  />
                </Box>

                <Box>
                  <Typography component="label" htmlFor="meeting_duration" sx={FIELD_LABEL_SX}>
                    Duration (minutes){' '}
                    <Box component="span" sx={{ color: 'error.main' }}>
                      *
                    </Box>
                  </Typography>
                  <TextField
                    id="meeting_duration"
                    name="meeting_duration"
                    type="number"
                    size="small"
                    value={formData.meeting_duration}
                    onChange={handleChange}
                    required
                    fullWidth
                    placeholder="60"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Schedule sx={{ fontSize: 17, color: 'text.secondary' }} />
                        </InputAdornment>
                      )
                    }}
                    inputProps={{ min: 15, step: 15 }}
                    sx={COMPACT_INPUT_SX}
                  />
                </Box>
              </Box>

              {/* Quick Duration Presets */}
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.73rem', mr: 0.25 }}>
                  Quick duration:
                </Typography>
                {DURATION_PRESETS.map((mins) => {
                  const isActive = Number(formData.meeting_duration) === mins;
                  return (
                    <Chip
                      key={mins}
                      label={mins >= 60 && mins % 60 === 0 ? `${mins / 60} hr` : `${mins} min`}
                      size="small"
                      clickable
                      onClick={() => setFormData((prev) => ({ ...prev, meeting_duration: mins }))}
                      color={isActive ? 'primary' : 'default'}
                      variant={isActive ? 'filled' : 'outlined'}
                      sx={{
                        height: 23,
                        fontSize: '0.72rem',
                        fontWeight: isActive ? 600 : 500
                      }}
                    />
                  );
                })}
              </Stack>

              <Divider />

              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.65 }}>
                  <Typography component="label" sx={{ ...FIELD_LABEL_SX, mb: 0 }}>
                    Venue{' '}
                    <Box component="span" sx={{ color: 'error.main' }}>
                      *
                    </Box>
                  </Typography>
                  {checkingVenue && (
                    <Stack direction="row" spacing={0.6} alignItems="center">
                      <CircularProgress size={12} />
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                        Checking availability...
                      </Typography>
                    </Stack>
                  )}
                </Stack>

                <FormControl fullWidth required size="small">
                  <Select
                    name="venue"
                    value={formData.venue}
                    onChange={handleChange}
                    displayEmpty
                    startAdornment={
                      <InputAdornment position="start">
                        <LocationOn sx={{ fontSize: 17, color: 'text.secondary' }} />
                      </InputAdornment>
                    }
                    sx={COMPACT_SELECT_SX}
                    renderValue={(selected) => {
                      if (!selected) {
                        return (
                          <Box component="span" sx={{ color: 'text.disabled', fontSize: '0.83rem' }}>
                            Choose a venue
                          </Box>
                        );
                      }
                      const match = venues.find((v) => v._id === selected);
                      if (!match) return selected;
                      return `${match.name} (${match.code}) • Capacity: ${match.capacity}`;
                    }}
                  >
                    <MenuItem value="" disabled sx={{ fontSize: '0.85rem' }}>
                      Choose a venue
                    </MenuItem>
                    {venues.map((v) => (
                      <MenuItem
                        key={v._id}
                        value={v._id}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1.5,
                          fontSize: '0.85rem'
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography component="span" sx={{ fontSize: '0.84rem', fontWeight: 500 }}>
                            {v.name}
                          </Typography>{' '}
                          <Typography component="span" color="text.secondary" sx={{ fontSize: '0.76rem' }}>
                            ({v.code})
                          </Typography>
                        </Box>
                        <Chip
                          label={`Cap ${v.capacity}`}
                          size="small"
                          variant="outlined"
                          sx={{ height: 20, fontSize: '0.68rem', flexShrink: 0 }}
                        />
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {venueAvailability && !checkingVenue && (
                  <Alert
                    severity={venueAvailability.available ? 'success' : 'error'}
                    icon={
                      venueAvailability.available ? (
                        <CheckCircle sx={{ fontSize: 18 }} />
                      ) : (
                        <ErrorOutline sx={{ fontSize: 18 }} />
                      )
                    }
                    sx={{
                      mt: 1.25,
                      borderRadius: 1.5,
                      py: 0.4,
                      fontSize: '0.8rem'
                    }}
                  >
                    {venueAvailability.available ? (
                      'Venue is available for the selected time slot.'
                    ) : (
                      <>
                        <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }}>
                          Venue is already booked during this time:
                        </Typography>
                        {venueAvailability.conflicts?.map((c, i) => (
                          <Typography key={i} sx={{ fontSize: '0.76rem', mt: 0.25 }}>
                            • {c.meeting_name} — hosted by {c.host}
                          </Typography>
                        ))}
                      </>
                    )}
                  </Alert>
                )}
              </Box>
            </Stack>
          </SectionCard>

          {/* 3. Participants */}
          <SectionCard
            icon={<Group sx={{ fontSize: 18 }} />}
            title="Participants"
            subtitle="Add individual attendees or entire departments (at least one required)"
            action={
              <Chip
                size="small"
                color={selectedParticipantsCount > 0 ? 'primary' : 'default'}
                variant={selectedParticipantsCount > 0 ? 'filled' : 'outlined'}
                label={
                  selectedParticipantsCount > 0
                    ? `${selectedParticipantsCount} selected`
                    : 'Required'
                }
                sx={{ height: 23, fontSize: '0.71rem', fontWeight: 600 }}
              />
            }
          >
            <Stack spacing={2}>
              <Box>
                <Typography component="label" htmlFor="user_search" sx={FIELD_LABEL_SX}>
                  Search & Add Attendees
                </Typography>
                <TextField
                  id="user_search"
                  fullWidth
                  size="small"
                  placeholder="Type at least 2 characters (name, email, or faculty ID)..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search sx={{ fontSize: 17, color: 'text.secondary' }} />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        {userSearching && <CircularProgress size={15} sx={{ mr: userSearch ? 0.5 : 0 }} />}
                        {userSearch && (
                          <IconButton size="small" onClick={() => setUserSearch('')} sx={{ p: 0.35 }}>
                            <Close sx={{ fontSize: 15 }} />
                          </IconButton>
                        )}
                      </InputAdornment>
                    )
                  }}
                  sx={COMPACT_INPUT_SX}
                />

                {searchResults.length > 0 && (
                  <Paper
                    variant="outlined"
                    sx={{
                      mt: 1,
                      borderRadius: 1.5,
                      maxHeight: 210,
                      overflowY: 'auto',
                      bgcolor: 'background.paper'
                    }}
                  >
                    {searchResults.map((user, idx) => {
                      const uid = user._id || user.id;
                      const alreadyAdded = formData.selectedUsers.some((u) => (u._id || u.id) === uid);
                      return (
                        <Box
                          key={uid}
                          onClick={() => !alreadyAdded && addUserToMeeting(user)}
                          sx={{
                            px: 1.5,
                            py: 1,
                            cursor: alreadyAdded ? 'default' : 'pointer',
                            opacity: alreadyAdded ? 0.65 : 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1.25,
                            borderBottom: idx < searchResults.length - 1 ? '1px solid' : 'none',
                            borderColor: 'divider',
                            '&:hover': {
                              bgcolor: alreadyAdded ? 'transparent' : 'action.hover'
                            }
                          }}
                        >
                          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                            <Avatar
                              sx={{
                                width: 30,
                                height: 30,
                                fontSize: '0.78rem',
                                bgcolor: 'primary.main',
                                flexShrink: 0
                              }}
                            >
                              {user.firstName?.[0]?.toUpperCase() || 'U'}
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography sx={{ fontSize: '0.83rem', fontWeight: 600 }} noWrap>
                                {user.firstName} {user.lastName}
                              </Typography>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                noWrap
                                display="block"
                                sx={{ fontSize: '0.72rem' }}
                              >
                                {user.facultyId || user.email}
                                {user.department?.name ? ` • ${user.department.name}` : ''}
                              </Typography>
                            </Box>
                          </Stack>

                          {alreadyAdded ? (
                            <Chip
                              icon={<Check sx={{ fontSize: '13px !important' }} />}
                              label="Added"
                              size="small"
                              color="success"
                              variant="outlined"
                              sx={{ height: 22, fontSize: '0.68rem', flexShrink: 0 }}
                            />
                          ) : (
                            <PersonAdd sx={{ fontSize: 17, color: 'primary.main', flexShrink: 0 }} />
                          )}
                        </Box>
                      );
                    })}
                  </Paper>
                )}

                {userSearch.trim().length >= 2 && !userSearching && searchResults.length === 0 && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.75, fontSize: '0.75rem' }}
                  >
                    No matching users found for "{userSearch.trim()}".
                  </Typography>
                )}

                {formData.selectedUsers.length > 0 && (
                  <Box sx={{ mt: 1.5 }}>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mb: 0.75, fontSize: '0.73rem', fontWeight: 600 }}
                    >
                      Selected Attendees ({formData.selectedUsers.length})
                    </Typography>
                    <Stack direction="row" flexWrap="wrap" gap={0.75}>
                      {formData.selectedUsers.map((user) => (
                        <Chip
                          key={user._id || user.id}
                          size="small"
                          avatar={
                            <Avatar
                              sx={{
                                width: 22,
                                height: 22,
                                fontSize: '0.68rem',
                                bgcolor: alpha(theme.palette.primary.main, 0.16),
                                color: 'primary.main'
                              }}
                            >
                              {user.firstName?.[0]?.toUpperCase() || 'U'}
                            </Avatar>
                          }
                          label={`${user.firstName} ${user.lastName}${
                            user.facultyId ? ` (${user.facultyId})` : ''
                          }`}
                          onDelete={() => removeUser(user._id || user.id)}
                          variant="outlined"
                          sx={{
                            height: 28,
                            fontSize: '0.76rem',
                            bgcolor: 'background.paper',
                            borderColor: 'divider'
                          }}
                        />
                      ))}
                    </Stack>
                  </Box>
                )}
              </Box>

              <Divider />

              <Box>
                <Typography component="label" sx={FIELD_LABEL_SX}>
                  Or Include Entire Departments
                </Typography>
                <FormControl fullWidth size="small">
                  <Select
                    multiple
                    value={formData.selectedDepartments}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, selectedDepartments: e.target.value }))
                    }
                    displayEmpty
                    startAdornment={
                      <InputAdornment position="start">
                        <Business sx={{ fontSize: 17, color: 'text.secondary' }} />
                      </InputAdornment>
                    }
                    sx={COMPACT_SELECT_SX}
                    renderValue={(selected) => {
                      if (selected.length === 0) {
                        return (
                          <Box component="span" sx={{ color: 'text.disabled', fontSize: '0.83rem' }}>
                            Select one or more departments
                          </Box>
                        );
                      }
                      return (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, py: 0.25 }}>
                          {selected.map((deptId) => {
                            const dept = departmentMap.get(deptId);
                            return (
                              <Chip
                                key={deptId}
                                size="small"
                                label={dept ? `${dept.code || dept.name}` : 'Department'}
                                sx={{ height: 21, fontSize: '0.7rem' }}
                              />
                            );
                          })}
                        </Box>
                      );
                    }}
                  >
                    {departments.map((dept) => {
                      const isChecked = formData.selectedDepartments.includes(dept._id);
                      return (
                        <MenuItem
                          key={dept._id}
                          value={dept._id}
                          sx={{
                            fontSize: '0.84rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}
                        >
                          <Box>
                            {dept.name}{' '}
                            <Typography component="span" color="text.secondary" sx={{ fontSize: '0.75rem' }}>
                              ({dept.code})
                            </Typography>
                          </Box>
                          {isChecked && <Check sx={{ fontSize: 16, color: 'primary.main' }} />}
                        </MenuItem>
                      );
                    })}
                  </Select>
                </FormControl>
              </Box>
            </Stack>
          </SectionCard>

          {/* 4. Agenda Points */}
          <SectionCard
            icon={<FormatListBulleted sx={{ fontSize: 18 }} />}
            title="Agenda Points"
            subtitle="Optional talking points and estimated minutes"
            action={
              <Stack direction="row" spacing={1} alignItems="center">
                {formData.agenda.length > 0 && (
                  <Chip
                    size="small"
                    color={agendaExceedsDuration ? 'warning' : 'default'}
                    variant="outlined"
                    label={`${totalAgendaMinutes} / ${formData.meeting_duration || 0} min`}
                    sx={{ height: 23, fontSize: '0.71rem', fontWeight: 500 }}
                  />
                )}
                <Button
                  type="button"
                  startIcon={<Add sx={{ fontSize: '15px !important' }} />}
                  onClick={addAgendaItem}
                  variant="outlined"
                  size="small"
                  sx={{
                    px: 1.4,
                    py: 0.45,
                    minHeight: 30,
                    minWidth: 'auto',
                    fontSize: '0.78rem',
                    lineHeight: 1.25,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    '& .MuiButton-startIcon': { mr: 0.4, ml: -0.25 }
                  }}
                >
                  Add item
                </Button>
              </Stack>
            }
          >
            {formData.agenda.length === 0 ? (
              <Box
                sx={{
                  py: 3,
                  px: 2,
                  borderRadius: 1.75,
                  border: '1px dashed',
                  borderColor: 'divider',
                  textAlign: 'center',
                  bgcolor: 'transparent'
                }}
              >
                <Typography sx={{ fontSize: '0.82rem', color: 'text.secondary', mb: 1 }}>
                  No agenda items added yet. Adding points helps keep the meeting on track.
                </Typography>
                <Button
                  type="button"
                  size="small"
                  startIcon={<Add sx={{ fontSize: '15px !important' }} />}
                  onClick={addAgendaItem}
                  sx={{
                    px: 1.5,
                    py: 0.45,
                    minHeight: 30,
                    fontSize: '0.78rem',
                    textTransform: 'none'
                  }}
                >
                  Add first agenda item
                </Button>
              </Box>
            ) : (
              <Stack spacing={1.25}>
                {formData.agenda.map((item, index) => (
                  <Paper
                    key={index}
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      borderRadius: 1.75,
                      bgcolor: 'transparent',
                      borderColor: 'divider'
                    }}
                  >
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: {
                          xs: 'auto 1fr auto',
                          sm: '28px 1.1fr 1.35fr 84px 34px'
                        },
                        gap: 1.25,
                        alignItems: 'center'
                      }}
                    >
                      <Box
                        sx={{
                          width: 26,
                          height: 26,
                          borderRadius: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          bgcolor: alpha(theme.palette.primary.main, 0.1),
                          color: 'primary.main',
                          fontSize: '0.72rem',
                          fontWeight: 700
                        }}
                      >
                        {String(index + 1).padStart(2, '0')}
                      </Box>

                      <TextField
                        placeholder="Agenda title"
                        value={item.title}
                        onChange={(e) => updateAgendaItem(index, 'title', e.target.value)}
                        fullWidth
                        size="small"
                        sx={COMPACT_INPUT_SX}
                      />

                      <Box sx={{ gridColumn: { xs: '1 / 3', sm: 'auto' } }}>
                        <TextField
                          placeholder="Brief description (optional)"
                          value={item.description}
                          onChange={(e) => updateAgendaItem(index, 'description', e.target.value)}
                          fullWidth
                          size="small"
                          sx={COMPACT_INPUT_SX}
                        />
                      </Box>

                      <TextField
                        placeholder="Min"
                        type="number"
                        value={item.duration}
                        onChange={(e) =>
                          updateAgendaItem(
                            index,
                            'duration',
                            e.target.value === '' ? '' : parseInt(e.target.value, 10)
                          )
                        }
                        fullWidth
                        size="small"
                        inputProps={{ min: 5 }}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              <Typography sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
                                m
                              </Typography>
                            </InputAdornment>
                          )
                        }}
                        sx={{
                          ...COMPACT_INPUT_SX,
                          gridColumn: { xs: '3 / 4', sm: 'auto' }
                        }}
                      />

                      <Tooltip title="Remove item">
                        <IconButton
                          color="error"
                          onClick={() => removeAgendaItem(index)}
                          size="small"
                          sx={{
                            justifySelf: 'center',
                            p: 0.6,
                            gridRow: { xs: 1, sm: 'auto' },
                            gridColumn: { xs: 3, sm: 'auto' }
                          }}
                        >
                          <DeleteOutline sx={{ fontSize: 18 }} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Paper>
                ))}

                {agendaExceedsDuration && (
                  <Typography variant="caption" color="warning.main" sx={{ fontSize: '0.74rem' }}>
                    Note: Agenda items total {totalAgendaMinutes} min, which exceeds the{' '}
                    {formData.meeting_duration} min meeting duration.
                  </Typography>
                )}
              </Stack>
            )}
          </SectionCard>

          {/* Footer Action Bar */}
          <Paper
            variant="outlined"
            sx={{
              px: { xs: 2, sm: 2.5 },
              py: 1.5,
              borderRadius: 2.5,
              bgcolor: 'background.paper',
              borderColor: 'divider',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1.5
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                fontSize: '0.76rem',
                display: { xs: 'none', sm: 'block' }
              }}
            >
              {formData.meeting_date && formData.meeting_time
                ? `${formatShortDate(formData.meeting_date)} • ${formData.meeting_time} (${
                    formData.meeting_duration || 0
                  } min)`
                : 'Select date and time'}
              {selectedParticipantsCount > 0
                ? ` • ${selectedParticipantsCount} participant group(s)/user(s)`
                : ''}
            </Typography>

            <Stack
              direction="row"
              spacing={1.25}
              justifyContent="flex-end"
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              <Button
                type="button"
                variant="outlined"
                onClick={() => navigate('/')}
                disabled={saving}
                size="small"
                sx={{
                  flex: { xs: 1, sm: 'initial' },
                  px: 2.25,
                  py: 0.7,
                  minHeight: 36,
                  minWidth: 96,
                  fontSize: '0.84rem',
                  fontWeight: 500,
                  borderRadius: 1.5,
                  textTransform: 'none'
                }}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                variant="contained"
                size="small"
                disabled={saving || (venueAvailability && !venueAvailability.available)}
                sx={{
                  flex: { xs: 1, sm: 'initial' },
                  px: 2.5,
                  py: 0.7,
                  minHeight: 36,
                  minWidth: 152,
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  borderRadius: 1.5,
                  textTransform: 'none',
                  boxShadow: 'none',
                  '&:hover': {
                    boxShadow: 'none'
                  }
                }}
              >
                {saving ? (
                  <>
                    <CircularProgress size={16} sx={{ mr: 1 }} color="inherit" />
                    {isEditMode ? 'Updating...' : 'Creating...'}
                  </>
                ) : isEditMode ? (
                  'Update Meeting'
                ) : (
                  'Schedule Meeting'
                )}
              </Button>
            </Stack>
          </Paper>
        </Stack>
      </form>
    </Box>
  );
}