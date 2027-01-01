// client/src/pages/Profile.jsx
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  TextField,
  Button,
  Avatar,
  Stack,
  Chip,
  Divider,
  Alert,
  CircularProgress
} from '@mui/material';
import { LockOutlined, SaveOutlined } from '@mui/icons-material';
import axios from '../config/axios';

function formatDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [personalEmail, setPersonalEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let active = true;
    axios
      .get('/users/me')
      .then((res) => {
        if (!active) return;
        const data = res.data;
        setProfile(data);
        setPersonalEmail(data.personalEmail || '');
        setPhone(data.phone || '');
        setDob(formatDateInput(data.dob));
        setStatusMessage(data.statusMessage || '');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load profile');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await axios.put('/users/me', {
        personalEmail,
        phone,
        dob: dob || null,
        statusMessage
      });
      setProfile(res.data);
      window.dispatchEvent(new CustomEvent('presence:updated', { detail: res.data }));
      setSuccess('Profile updated.');
    } catch (err) {
      setError(err.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  const fullName = `${profile?.firstName || ''} ${profile?.lastName || ''}`.trim() || 'User';
  const deptName = profile?.department?.fullName || profile?.department?.name || '—';
  const reportsToLabel = profile?.reportsTo?.label || '—';
  const lastSeenLabel = profile?.lastSeen
    ? new Date(profile.lastSeen).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
    : '—';

  return (
    <Box sx={{ maxWidth: 960, mx: 'auto' }}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 2.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} sx={{ mb: 2.5 }}>
          <Avatar sx={{ width: 64, height: 64, bgcolor: 'primary.main', fontSize: '1.4rem', fontWeight: 700 }}>
            {fullName.charAt(0).toUpperCase()}
          </Avatar>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" fontWeight={700}>
              {fullName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {profile?.email}
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 0.75 }}>
              <Chip size="small" label={profile?.role || 'Faculty'} color="primary" variant="outlined" />
              <Chip size="small" label={`ID: ${profile?.facultyId || '—'}`} variant="outlined" />
              <Chip size="small" label={`Status: ${profile?.inCall ? 'Busy (In call)' : profile?.presence || 'available'}`} />
            </Stack>
          </Box>
        </Stack>

        <Divider sx={{ mb: 2.5 }} />

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>
            {success}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSave}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
            Organization Details (Read-only)
          </Typography>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Name"
                value={fullName}
                InputProps={{ readOnly: true, endAdornment: <LockOutlined fontSize="small" color="disabled" /> }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Work Email"
                value={profile?.email || ''}
                InputProps={{ readOnly: true, endAdornment: <LockOutlined fontSize="small" color="disabled" /> }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Department"
                value={deptName}
                InputProps={{ readOnly: true, endAdornment: <LockOutlined fontSize="small" color="disabled" /> }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Position"
                value={profile?.position?.name || profile?.role || ''}
                InputProps={{ readOnly: true, endAdornment: <LockOutlined fontSize="small" color="disabled" /> }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Faculty ID"
                value={profile?.facultyId || ''}
                InputProps={{ readOnly: true, endAdornment: <LockOutlined fontSize="small" color="disabled" /> }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Reports To"
                value={reportsToLabel}
                InputProps={{ readOnly: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Last Seen"
                value={lastSeenLabel}
                InputProps={{ readOnly: true }}
              />
            </Grid>
          </Grid>

          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.5 }}>
            Contact & Personal Details (Editable)
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                type="email"
                label="Personal Email"
                value={personalEmail}
                onChange={(e) => setPersonalEmail(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Date of Birth"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Status Message"
                value={statusMessage}
                onChange={(e) => setStatusMessage(e.target.value)}
                inputProps={{ maxLength: 140 }}
              />
            </Grid>
          </Grid>

          <Stack direction="row" justifyContent="flex-end" sx={{ mt: 3 }}>
            <Button
              type="submit"
              variant="contained"
              startIcon={<SaveOutlined />}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}