// client/src/components/Login.jsx
import React, { useState } from 'react';
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  Alert,
  Link,
  InputAdornment,
  IconButton,
  Stack,
  Chip,
  Divider,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  CircularProgress,
  Collapse
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Visibility,
  VisibilityOff,
  EmailOutlined,
  LockOutlined,
  EventNote,
  DarkModeOutlined,
  LightModeOutlined,
  ArrowForward,
  AcUnit,
  LocalFlorist,
  WbSunny,
  Park,
  Schedule,
  Check,
  ExpandMore,
  ExpandLess
} from '@mui/icons-material';
import API_CONFIG from '../config/api';
import SeasonalBackground from './SeasonalBackground';
import { useThemeToggle } from './ThemeProvider';
import { SEASON_THEMES, getSeasonByMonth } from '../utils/seasonTheme';

// Comment out the next line to remove the Test Accounts toggle and section:
const SHOW_TEST_ACCOUNTS_TOGGLE = true;

const TEST_ACCOUNTS = [
  { role: 'Admin', email: 'admin@college.edu' },
  { role: 'HOD IT', email: 'it001@college.edu' },
  { role: 'Faculty', email: 'it002@college.edu' }
];

const FIELD_LABEL_SX = {
  fontSize: '0.76rem',
  fontWeight: 600,
  color: 'text.primary',
  mb: 0.6,
  display: 'block'
};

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
  }
};

function getSeasonIcon(seasonKey, sx = { fontSize: 15 }) {
  switch (seasonKey) {
    case 'winter':
      return <AcUnit sx={sx} />;
    case 'spring':
      return <LocalFlorist sx={sx} />;
    case 'summer':
      return <WbSunny sx={sx} />;
    case 'autumn':
      return <Park sx={sx} />;
    default:
      return <Schedule sx={sx} />;
  }
}

export default function Login() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const { mode, toggleTheme, season, seasonOverride, setSeasonOverride, seasonConfig } =
    useThemeToggle();

  const [data, setData] = useState({
    email: 'it001@college.edu',
    password: 'Password@123'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [seasonAnchor, setSeasonAnchor] = useState(null);
  const [showTestAccounts, setShowTestAccounts] = useState(false);

  const detectedSeason = getSeasonByMonth();
  const detectedLabel = SEASON_THEMES[detectedSeason]?.label || 'Winter';

  const handleChange = (e) => {
    setData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
    if (error) setError('');
  };

  const handleFillAccount = (email) => {
    setData({ email, password: 'Password@123' });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_CONFIG.baseURL}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.message || 'Login failed');
      }

      // Preserve appearance preferences before clearing previous user session
      const savedThemeMode = localStorage.getItem('themeMode');
      const savedSeasonOverride = localStorage.getItem('seasonOverride');

      localStorage.clear();

      if (savedThemeMode) localStorage.setItem('themeMode', savedThemeMode);
      if (savedSeasonOverride) localStorage.setItem('seasonOverride', savedSeasonOverride);

      localStorage.setItem('token', result.data);

      if (result.user) {
        if (result.user.firstName) {
          localStorage.setItem('firstName', result.user.firstName);
        }
        if (result.user.lastName) {
          localStorage.setItem('lastName', result.user.lastName);
        }
        if (result.user.email) {
          localStorage.setItem('email', result.user.email);
        }
        if (result.user.id) {
          localStorage.setItem('userId', result.user.id);
        }
        if (result.user.role) {
          localStorage.setItem('role', result.user.role);
        }
        if (result.user.facultyId) {
          localStorage.setItem('facultyId', result.user.facultyId);
        }
        localStorage.setItem(
          'canApproveMeetings',
          (result.user.canApproveMeetings || false).toString()
        );

        if (result.user.department) {
          const deptId = result.user.department._id || result.user.department;
          localStorage.setItem('departmentId', deptId);

          if (result.user.department.name) {
            localStorage.setItem('departmentName', result.user.department.name);
          }
        }
      } else if (result.firstName) {
        localStorage.setItem('firstName', result.firstName);
        localStorage.setItem('lastName', result.lastName || '');
        localStorage.setItem('email', result.email || '');
      }

      navigate('/', { replace: true });
    } catch (err) {
      console.error('Login error:', err);
      setError(err.message || 'An error occurred during login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        overflow: 'hidden'
      }}
    >
      {/* Low-opacity matte seasonal backdrop */}
      <SeasonalBackground variant="login" />

      {/* Top Controls Bar */}
      <Box
        sx={{
          position: 'relative',
          zIndex: 2,
          px: { xs: 2, sm: 3 },
          py: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5
        }}
      >
        {/* Minimal Brand Mark */}
        <Stack direction="row" spacing={1} alignItems="center">
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.14),
              color: 'primary.main'
            }}
          >
            <EventNote sx={{ fontSize: 18 }} />
          </Box>
          <Typography sx={{ fontSize: '0.92rem', fontWeight: 700, color: 'text.primary' }}>
            MeetFlow
          </Typography>
        </Stack>

        {/* Season Preview Selector + Theme Toggle */}
        <Stack direction="row" spacing={0.85} alignItems="center">
          <Button
            size="small"
            variant="outlined"
            startIcon={getSeasonIcon(season, { fontSize: '15px !important' })}
            endIcon={<ExpandMore sx={{ fontSize: '15px !important' }} />}
            onClick={(e) => setSeasonAnchor(e.currentTarget)}
            sx={{
              px: 1.35,
              minHeight: 34,
              fontSize: '0.76rem',
              fontWeight: 600,
              borderRadius: 1.5,
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.background.paper, isDark ? 0.85 : 0.9),
              backdropFilter: 'blur(6px)',
              color: 'text.primary',
              textTransform: 'none',
              '&:hover': {
                borderColor: 'primary.main',
                bgcolor: alpha(theme.palette.background.paper, 0.96)
              },
              '& .MuiButton-startIcon': { mr: 0.45, ml: -0.15, color: 'primary.main' },
              '& .MuiButton-endIcon': { ml: 0.3, mr: -0.3, color: 'text.secondary' }
            }}
          >
            {seasonOverride === 'auto'
              ? `Auto · ${seasonConfig.label}`
              : seasonConfig.label}
          </Button>

          <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
            <IconButton
              size="small"
              onClick={toggleTheme}
              sx={{
                width: 34,
                height: 34,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.5,
                bgcolor: alpha(theme.palette.background.paper, isDark ? 0.85 : 0.9),
                backdropFilter: 'blur(6px)',
                color: 'text.primary',
                '&:hover': {
                  borderColor: 'primary.main',
                  bgcolor: alpha(theme.palette.background.paper, 0.96)
                }
              }}
            >
              {mode === 'light' ? (
                <DarkModeOutlined sx={{ fontSize: 18 }} />
              ) : (
                <LightModeOutlined sx={{ fontSize: 18 }} />
              )}
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {/* Season Switcher Menu */}
      <Menu
        anchorEl={seasonAnchor}
        open={Boolean(seasonAnchor)}
        onClose={() => setSeasonAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          variant: 'outlined',
          elevation: 0,
          sx: {
            mt: 0.75,
            minWidth: 220,
            p: 0.5,
            borderRadius: 2,
            bgcolor: 'background.paper',
            borderColor: 'divider'
          }
        }}
      >
        <MenuItem
          selected={seasonOverride === 'auto'}
          onClick={() => {
            setSeasonOverride('auto');
            setSeasonAnchor(null);
          }}
          sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
        >
          <ListItemIcon sx={{ minWidth: 28, color: 'primary.main' }}>
            <Schedule sx={{ fontSize: 16 }} />
          </ListItemIcon>
          <ListItemText
            primary={`Auto (${detectedLabel})`}
            secondary="Follows current month"
            primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 600 }}
            secondaryTypographyProps={{ fontSize: '0.68rem' }}
          />
          {seasonOverride === 'auto' && <Check sx={{ fontSize: 15, color: 'primary.main' }} />}
        </MenuItem>

        <Divider sx={{ my: 0.5 }} />

        {Object.values(SEASON_THEMES).map((cfg) => {
          const isSelected = seasonOverride === cfg.key;
          return (
            <MenuItem
              key={cfg.key}
              selected={isSelected}
              onClick={() => {
                setSeasonOverride(cfg.key);
                setSeasonAnchor(null);
              }}
              sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
            >
              <ListItemIcon sx={{ minWidth: 28, color: 'primary.main' }}>
                {getSeasonIcon(cfg.key, { fontSize: 16 })}
              </ListItemIcon>
              <ListItemText
                primary={cfg.label}
                secondary={cfg.monthsLabel}
                primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: isSelected ? 600 : 500 }}
                secondaryTypographyProps={{ fontSize: '0.68rem' }}
              />
              {isSelected && <Check sx={{ fontSize: 15, color: 'primary.main' }} />}
            </MenuItem>
          );
        })}
      </Menu>

      {/* Centered Sign In Card */}
      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: 2,
          pb: 6
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            width: '100%',
            maxWidth: 420,
            borderRadius: 2.5,
            overflow: 'hidden',
            borderColor: 'divider',
            bgcolor: alpha(theme.palette.background.paper, isDark ? 0.92 : 0.94),
            backdropFilter: 'blur(8px)'
          }}
        >
          {/* Card Header Band */}
          <Box
            sx={{
              px: { xs: 2.5, sm: 3.25 },
              pt: 3,
              pb: 2.25,
              borderBottom: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.035),
              textAlign: 'center'
            }}
          >
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 2,
                mx: 'auto',
                mb: 1.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: alpha(theme.palette.primary.main, 0.14),
                color: 'primary.main'
              }}
            >
              <EventNote sx={{ fontSize: 23 }} />
            </Box>

            <Typography sx={{ fontSize: '1.22rem', fontWeight: 700, lineHeight: 1.25 }}>
              MeetFlow
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.78rem', display: 'block', mt: 0.35 }}
            >
              Sign in to manage meetings, minutes, and tasks
            </Typography>

            <Chip
              size="small"
              icon={getSeasonIcon(season, { fontSize: '13px !important' })}
              label={seasonConfig.tagline}
              sx={{
                mt: 1.35,
                height: 22,
                fontSize: '0.67rem',
                fontWeight: 600,
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                color: 'primary.main',
                border: '1px solid',
                borderColor: alpha(theme.palette.primary.main, 0.25),
                '& .MuiChip-icon': { color: 'primary.main', ml: 0.7 },
                '& .MuiChip-label': { px: 0.85 }
              }}
            />
          </Box>

          {/* Form Body */}
          <Box sx={{ px: { xs: 2.5, sm: 3.25 }, py: 2.75 }}>
            {error && (
              <Alert
                severity="error"
                sx={{ mb: 2, borderRadius: 1.75, fontSize: '0.8rem', py: 0.4 }}
                onClose={() => setError('')}
              >
                {error}
              </Alert>
            )}

            <Box component="form" onSubmit={handleSubmit}>
              <Stack spacing={1.85}>
                <Box>
                  <Typography component="label" htmlFor="login-email" sx={FIELD_LABEL_SX}>
                    Email Address
                  </Typography>
                  <TextField
                    id="login-email"
                    fullWidth
                    size="small"
                    name="email"
                    type="email"
                    placeholder="you@college.edu"
                    value={data.email}
                    onChange={handleChange}
                    required
                    disabled={loading}
                    autoComplete="email"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <EmailOutlined sx={{ fontSize: 17, color: 'text.secondary' }} />
                        </InputAdornment>
                      )
                    }}
                    sx={COMPACT_INPUT_SX}
                  />
                </Box>

                <Box>
                  <Typography component="label" htmlFor="login-password" sx={FIELD_LABEL_SX}>
                    Password
                  </Typography>
                  <TextField
                    id="login-password"
                    fullWidth
                    size="small"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={data.password}
                    onChange={handleChange}
                    required
                    disabled={loading}
                    autoComplete="current-password"
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockOutlined sx={{ fontSize: 17, color: 'text.secondary' }} />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            size="small"
                            onClick={() => setShowPassword((prev) => !prev)}
                            edge="end"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            sx={{ p: 0.4, color: 'text.secondary' }}
                          >
                            {showPassword ? (
                              <VisibilityOff sx={{ fontSize: 17 }} />
                            ) : (
                              <Visibility sx={{ fontSize: 17 }} />
                            )}
                          </IconButton>
                        </InputAdornment>
                      )
                    }}
                    sx={COMPACT_INPUT_SX}
                  />
                </Box>

                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  size="medium"
                  disabled={loading}
                  startIcon={
                    loading ? <CircularProgress size={15} color="inherit" /> : undefined
                  }
                  endIcon={
                    !loading ? <ArrowForward sx={{ fontSize: '16px !important' }} /> : undefined
                  }
                  sx={{
                    mt: 0.5,
                    minHeight: 38,
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    borderRadius: 1.5,
                    textTransform: 'none',
                    boxShadow: 'none',
                    '&:hover': { boxShadow: 'none' },
                    '& .MuiButton-endIcon': { ml: 0.5 }
                  }}
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                </Button>
              </Stack>

              <Typography
                align="center"
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 2, fontSize: '0.78rem' }}
              >
                Don&apos;t have an account?{' '}
                <Link
                  component={RouterLink}
                  to="/signup"
                  underline="hover"
                  sx={{ fontWeight: 600, color: 'primary.main' }}
                >
                  Sign Up
                </Link>
              </Typography>
            </Box>

            {/* Theme-Aware Toggleable Test Accounts */}
            {typeof SHOW_TEST_ACCOUNTS_TOGGLE !== 'undefined' && SHOW_TEST_ACCOUNTS_TOGGLE && (
              <>
                <Divider sx={{ my: 2.25 }} />

                <Box sx={{ display: 'flex', justifyContent: 'center', mb: showTestAccounts ? 1.25 : 0 }}>
                  <Button
                    type="button"
                    size="small"
                    variant="text"
                    onClick={() => setShowTestAccounts((prev) => !prev)}
                    endIcon={
                      showTestAccounts ? (
                        <ExpandLess sx={{ fontSize: '16px !important' }} />
                      ) : (
                        <ExpandMore sx={{ fontSize: '16px !important' }} />
                      )
                    }
                    sx={{
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      color: 'text.secondary',
                      textTransform: 'none',
                      py: 0.35,
                      px: 1.25,
                      borderRadius: 1.5,
                      '&:hover': {
                        color: 'primary.main',
                        bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06)
                      }
                    }}
                  >
                    {showTestAccounts ? 'Hide Test Accounts' : 'Show Test Accounts'}
                  </Button>
                </Box>

                <Collapse in={showTestAccounts} unmountOnExit>
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.75,
                      border: '1px dashed',
                      borderColor: 'divider',
                      bgcolor: 'transparent'
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ mb: 1 }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          letterSpacing: '0.05em',
                          textTransform: 'uppercase',
                          color: 'text.secondary'
                        }}
                      >
                        Test Accounts
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                        Password: <Box component="strong" sx={{ color: 'text.primary' }}>Password@123</Box>
                      </Typography>
                    </Stack>

                    <Stack spacing={0.6}>
                      {TEST_ACCOUNTS.map((acct) => {
                        const isActive = data.email === acct.email;
                        return (
                          <Box
                            key={acct.email}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleFillAccount(acct.email)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleFillAccount(acct.email);
                              }
                            }}
                            sx={{
                              px: 1.15,
                              py: 0.65,
                              borderRadius: 1.25,
                              border: '1px solid',
                              borderColor: isActive
                                ? alpha(theme.palette.primary.main, 0.35)
                                : 'divider',
                              bgcolor: isActive
                                ? alpha(theme.palette.primary.main, isDark ? 0.14 : 0.06)
                                : 'transparent',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 1,
                              cursor: 'pointer',
                              transition: 'border-color 0.14s ease, background-color 0.14s ease',
                              '&:hover': {
                                borderColor: 'primary.main',
                                bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.05)
                              }
                            }}
                          >
                            <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.primary' }}>
                              {acct.role}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ fontSize: '0.72rem' }}
                              noWrap
                            >
                              {acct.email}
                            </Typography>
                          </Box>
                        );
                      })}
                    </Stack>
                  </Box>
                </Collapse>
              </>
            )}
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}