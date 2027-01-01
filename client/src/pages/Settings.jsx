// client/src/pages/Settings.jsx
import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Divider,
  Switch,
  FormControlLabel,
  TextField,
  Button,
  Alert,
  Grid,
  Card,
  CardActionArea,
  MenuItem
} from '@mui/material';
import { LockResetOutlined, PaletteOutlined } from '@mui/icons-material';
import axios from '../config/axios';
import { useThemeToggle } from '../components/ThemeProvider';
import { SEASON_KEYS, SEASON_THEMES } from '../utils/seasonTheme';

export default function Settings() {
  const { mode, toggleTheme, seasonOverride, setSeasonOverride } = useThemeToggle();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const [defaultPresence, setDefaultPresence] = useState('available');
  const [presenceSaved, setPresenceSaved] = useState('');

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwLoading(true);
    try {
      await axios.put('/users/me/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess('Password updated.');
    } catch (err) {
      setPwError(err.message || 'Failed to update password');
    } finally {
      setPwLoading(false);
    }
  };

  const handleDefaultPresenceSave = async (nextVal) => {
    setDefaultPresence(nextVal);
    setPresenceSaved('');
    try {
      const res = await axios.put('/users/me/presence', {
        preferredPresence: nextVal,
        presence: nextVal
      });
      window.dispatchEvent(new CustomEvent('presence:updated', { detail: res.data }));
      setPresenceSaved('Default status preference saved.');
    } catch {
      setPresenceSaved('Could not save status preference.');
    }
  };

  return (
    <Box sx={{ maxWidth: 920, mx: 'auto' }}>
      <Stack spacing={2.5}>
        {/* Appearance & Login Theme */}
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 2.5 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
            <PaletteOutlined color="primary" fontSize="small" />
            <Typography variant="h6" fontWeight={700}>
              Appearance & Theme
            </Typography>
          </Stack>

          <FormControlLabel
            control={<Switch checked={mode === 'dark'} onChange={toggleTheme} />}
            label={mode === 'dark' ? 'Dark Mode' : 'Light Mode'}
            sx={{ mb: 2 }}
          />

          <Divider sx={{ mb: 2 }} />

          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            Seasonal Theme (Login & App Edition)
          </Typography>
          <Grid container spacing={1.5}>
            {['auto', ...SEASON_KEYS].map((key) => {
              const isAuto = key === 'auto';
              const cfg = isAuto ? SEASON_THEMES.winter : SEASON_THEMES[key];
              const selected = seasonOverride === key;
              return (
                <Grid item xs={6} sm={4} md={2.4} key={key}>
                  <Card
                    variant="outlined"
                    sx={{
                      borderColor: selected ? 'primary.main' : 'divider',
                      borderWidth: selected ? 2 : 1
                    }}
                  >
                    <CardActionArea onClick={() => setSeasonOverride(key)} sx={{ p: 1.25 }}>
                      <Stack direction="row" spacing={0.5} sx={{ mb: 0.75 }}>
                        <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: cfg.light.primary.main }} />
                        <Box sx={{ width: 14, height: 14, borderRadius: '50%', bgcolor: cfg.light.secondary.main }} />
                      </Stack>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {isAuto ? 'Auto' : cfg.label}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {isAuto ? 'By month' : cfg.monthsLabel}
                      </Typography>
                    </CardActionArea>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        </Paper>

        {/* Presence Default */}
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 2.5 }}>
          <Typography variant="h6" fontWeight={700} sx={{ mb: 1.5 }}>
            Presence & Availability
          </Typography>
          {presenceSaved && (
            <Alert severity="info" sx={{ mb: 1.5 }} onClose={() => setPresenceSaved('')}>
              {presenceSaved}
            </Alert>
          )}
          <TextField
            select
            size="small"
            label="Default Status"
            value={defaultPresence}
            onChange={(e) => handleDefaultPresenceSave(e.target.value)}
            sx={{ width: 260 }}
          >
            <MenuItem value="available">Available</MenuItem>
            <MenuItem value="dnd">Do not disturb</MenuItem>
            <MenuItem value="away">Appear away</MenuItem>
            <MenuItem value="offline">Appear offline</MenuItem>
          </TextField>
        </Paper>

        {/* Update Password */}
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 2.5 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
            <LockResetOutlined color="primary" fontSize="small" />
            <Typography variant="h6" fontWeight={700}>
              Update Password
            </Typography>
          </Stack>

          {pwError && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setPwError('')}>
              {pwError}
            </Alert>
          )}
          {pwSuccess && (
            <Alert severity="success" sx={{ mb: 2 }} onClose={() => setPwSuccess('')}>
              {pwSuccess}
            </Alert>
          )}

          <Box component="form" onSubmit={handlePasswordChange}>
            <Grid container spacing={2} sx={{ maxWidth: 460 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="Current Password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="New Password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <Button type="submit" variant="contained" disabled={pwLoading}>
                  {pwLoading ? 'Updating...' : 'Update Password'}
                </Button>
              </Grid>
            </Grid>
          </Box>
        </Paper>
      </Stack>
    </Box>
  );
}