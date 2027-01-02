// client/src/components/Navbar.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  IconButton,
  Popover,
  Menu,
  MenuItem,
  Typography,
  Box,
  Tooltip,
  Avatar,
  Badge,
  Divider,
  ListItemIcon,
  ListItemText,
  Button,
  Stack,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  NotificationsOutlined,
  ChatBubbleOutline,
  DarkModeOutlined,
  LightModeOutlined,
  Logout,
  SettingsOutlined,
  PersonOutline,
  ExpandMore,
  CheckCircleOutline,
  CancelOutlined,
  AccessTime,
  EventOutlined,
  DoneAll,
  AssignmentOutlined,
  EditNoteOutlined,
  RestartAlt,
  DoNotDisturbOn,
  RemoveCircle,
  Schedule,
  RadioButtonUnchecked
} from '@mui/icons-material';
import { jwtDecode } from 'jwt-decode';
import API_CONFIG from '../config/api';
import { useCall } from '../context/CallContext';

const DRAWER_WIDTH = 260;
const MINI_DRAWER_WIDTH = 68;

const PRESENCE_OPTIONS = [
  { key: 'available', label: 'Available', color: '#16A34A' },
  { key: 'busy', label: 'Busy', color: '#d32f2f' },
  { key: 'dnd', label: 'Do not disturb', color: '#c62828' },
  { key: 'brb', label: 'Be right back', color: '#f59e0b' },
  { key: 'away', label: 'Appear away', color: '#eab308' },
  { key: 'offline', label: 'Appear offline', color: '#94a3b8' }
];

function PresenceGlyph({ presence, size = 13 }) {
  const opt = PRESENCE_OPTIONS.find((p) => p.key === presence) || PRESENCE_OPTIONS[0];
  if (presence === 'dnd') {
    return <RemoveCircle sx={{ fontSize: size, color: opt.color }} />;
  }
  if (presence === 'brb' || presence === 'away') {
    return <Schedule sx={{ fontSize: size, color: opt.color }} />;
  }
  if (presence === 'offline') {
    return <RadioButtonUnchecked sx={{ fontSize: size, color: opt.color }} />;
  }
  if (presence === 'busy') {
    return <DoNotDisturbOn sx={{ fontSize: size, color: opt.color }} />;
  }
  return <CheckCircleOutline sx={{ fontSize: size, color: opt.color }} />;
}

function getPageTitle(pathname) {
  if (pathname === '/') return 'Home';
  if (pathname.startsWith('/edit-meeting/')) return 'Edit Meeting';
  switch (pathname) {
    case '/create-meeting':
      return 'Create Meeting';
    case '/messages':
      return 'Messages';
    case '/my-meetings/scheduled':
      return 'Scheduled Meetings';
    case '/my-meetings/completed':
      return 'Completed Meetings';
    case '/meeting-details':
      return 'Meeting Details';
    case '/rejected-meetings':
      return 'Rejected Meetings';
    case '/pending-approvals':
      return 'Pending Approvals';
    case '/tasks':
      return 'Tasks';
    case '/calendar':
      return 'Calendar';
    case '/profile':
      return 'Profile';
    case '/settings':
      return 'Settings';
    default:
      return 'Dashboard';
  }
}

function formatNotificationTime(date) {
  if (!date) return '';
  const now = new Date();
  const notifDate = new Date(date);
  if (Number.isNaN(notifDate.getTime())) return '';

  const diffMs = now - notifDate;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  return notifDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function syncStoredUserPresence(data) {
  if (!data) return;
  try {
    const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
    const nextUser = {
      ...storedUser,
      presence: data.presence ?? storedUser.presence ?? 'available',
      statusMessage:
        typeof data.statusMessage === 'string'
          ? data.statusMessage
          : storedUser.statusMessage || '',
      inCall: typeof data.inCall === 'boolean' ? data.inCall : storedUser.inCall,
      lastSeen: data.lastSeen ?? storedUser.lastSeen
    };
    localStorage.setItem('user', JSON.stringify(nextUser));
  } catch {
    // Ignore storage errors
  }
}

export default function Navbar({ sidebarOpen, toggleTheme, themeMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { activeCall } = useCall();

  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const [profileAnchor, setProfileAnchor] = useState(null);
  const [statusMenuAnchor, setStatusMenuAnchor] = useState(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [name, setName] = useState('User');
  const [email, setEmail] = useState('');
  const [presence, setPresence] = useState('available');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusDraft, setStatusDraft] = useState('');

  const token = localStorage.getItem('token');
  const pageTitle = getPageTitle(location.pathname);
  const isMessagesPage = location.pathname === '/messages';
  const effectivePresence = activeCall ? 'busy' : presence;
  const currentPresenceOption =
    PRESENCE_OPTIONS.find((p) => p.key === effectivePresence) || PRESENCE_OPTIONS[0];

  const applyPresenceData = useCallback((data) => {
    if (!data) return;
    if (data.presence) setPresence(data.presence);
    if (typeof data.statusMessage === 'string') setStatusMessage(data.statusMessage);
    syncStoredUserPresence(data);
  }, []);

  useEffect(() => {
    const activeToken = localStorage.getItem('token');
    if (!activeToken) return;

    try {
      const decoded = jwtDecode(activeToken);
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      const firstName =
        decoded.firstName || storedUser.firstName || localStorage.getItem('firstName') || '';
      const lastName =
        decoded.lastName || storedUser.lastName || localStorage.getItem('lastName') || '';

      const fullName = [firstName, lastName].filter(Boolean).join(' ');
      setName(fullName || decoded.name || 'User');
      setEmail(decoded.email || storedUser.email || '');
      if (storedUser.presence) setPresence(storedUser.presence);
      if (typeof storedUser.statusMessage === 'string') setStatusMessage(storedUser.statusMessage);
    } catch (error) {
      console.error('Navbar token error:', error);
    }
  }, [location.pathname]);

  const fetchMePresence = useCallback(async () => {
    const activeToken = localStorage.getItem('token');
    if (!activeToken) return;
    try {
      const res = await fetch(`${API_CONFIG.baseURL}/users/me`, {
        headers: { Authorization: `Bearer ${activeToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        applyPresenceData(data);
      }
    } catch {
      // Ignore transient errors
    }
  }, [applyPresenceData]);

  const updatePresence = useCallback(
    async (payload, { emitEvent = true, useKeepalive = false } = {}) => {
      const activeToken = localStorage.getItem('token');
      if (!activeToken) return;
      try {
        const res = await fetch(`${API_CONFIG.baseURL}/users/me/presence`, {
          method: 'PUT',
          keepalive: useKeepalive,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeToken}`
          },
          body: JSON.stringify(payload)
        });
        if (res.ok && !useKeepalive) {
          const data = await res.json();
          applyPresenceData(data);
          if (emitEvent) {
            window.dispatchEvent(new CustomEvent('presence:updated', { detail: data }));
          }
        }
      } catch (err) {
        if (!useKeepalive) {
          console.error('Failed to update presence:', err);
        }
      }
    },
    [applyPresenceData]
  );

  useEffect(() => {
    const onPresenceUpdated = (e) => {
      if (e.detail) {
        applyPresenceData(e.detail);
      } else {
        fetchMePresence();
      }
    };
    window.addEventListener('presence:updated', onPresenceUpdated);
    return () => window.removeEventListener('presence:updated', onPresenceUpdated);
  }, [applyPresenceData, fetchMePresence]);

  const fetchNotifications = useCallback(async () => {
    const activeToken = localStorage.getItem('token');
    if (!activeToken) return;

    try {
      const res = await fetch(`${API_CONFIG.baseURL}/notifications`, {
        headers: { Authorization: `Bearer ${activeToken}` }
      });

      if (res.ok) {
        const data = await res.json();
        setNotifications(Array.isArray(data?.notifications) ? data.notifications : []);
        setUnreadCount(typeof data?.unreadCount === 'number' ? data.unreadCount : 0);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    }
  }, []);

  useEffect(() => {
    if (!token) return;

    updatePresence({ heartbeat: true }, { emitEvent: true });
    const heartbeatTimer = setInterval(() => {
      updatePresence({ heartbeat: true }, { emitEvent: true });
    }, 60000);

    const onPageHide = () => {
      if (document.visibilityState === 'hidden') {
        updatePresence({ presence: 'offline' }, { emitEvent: false, useKeepalive: true });
      }
    };

    window.addEventListener('pagehide', onPageHide);
    return () => {
      clearInterval(heartbeatTimer);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [token, updatePresence]);

  useEffect(() => {
    if (!token) return;
    fetchMePresence();
    fetchNotifications();
    const presenceInterval = setInterval(fetchMePresence, 15000);
    const notificationInterval = setInterval(fetchNotifications, 30000);
    return () => {
      clearInterval(presenceInterval);
      clearInterval(notificationInterval);
    };
  }, [token, fetchMePresence, fetchNotifications]);

  const handleClose = () => {
    setNotificationAnchor(null);
    setProfileAnchor(null);
    setStatusMenuAnchor(null);
  };

  const handleNotificationItemClick = async (notification) => {
    const activeToken = localStorage.getItem('token');
    try {
      if (!notification.read && activeToken) {
        const res = await fetch(`${API_CONFIG.baseURL}/notifications/${notification._id}/read`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${activeToken}` }
        });

        if (res.ok) {
          setNotifications((prev) =>
            prev.map((n) => (n._id === notification._id ? { ...n, read: true } : n))
          );
          setUnreadCount((prev) => Math.max(0, prev - 1));
        }
      }

      const meetingId = notification.relatedMeeting?._id || notification.relatedMeeting;
      if (meetingId) {
        navigate(`/meeting-details?id=${meetingId}`);
      }

      handleClose();
    } catch (error) {
      console.error('Error handling notification click:', error);
    }
  };

  const handleMarkAllRead = async () => {
    const activeToken = localStorage.getItem('token');
    if (!activeToken) return;

    try {
      const res = await fetch(`${API_CONFIG.baseURL}/notifications/read-all`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${activeToken}` }
      });

      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const handleLogout = async () => {
    await updatePresence({ presence: 'offline' }, { emitEvent: true });
    handleClose();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const getNotificationVisual = (type) => {
    switch (type) {
      case 'meeting_scheduled':
        return { icon: <EventOutlined sx={{ fontSize: 16 }} />, color: theme.palette.primary.main };
      case 'meeting_approved':
      case 'task_approved':
        return { icon: <CheckCircleOutline sx={{ fontSize: 16 }} />, color: theme.palette.success.main };
      case 'meeting_cancelled':
      case 'meeting_rejected':
      case 'task_rejected':
        return { icon: <CancelOutlined sx={{ fontSize: 16 }} />, color: theme.palette.error.main };
      case 'meeting_reminder':
      case 'task_reminder':
        return { icon: <AccessTime sx={{ fontSize: 16 }} />, color: theme.palette.warning.main };
      case 'task_assigned':
      case 'task_submitted':
        return { icon: <AssignmentOutlined sx={{ fontSize: 16 }} />, color: theme.palette.info.main };
      default:
        return { icon: <EventOutlined sx={{ fontSize: 16 }} />, color: theme.palette.primary.main };
    }
  };

  const iconButtonSx = (active = false) => ({
    width: 34,
    height: 34,
    borderRadius: 1.5,
    border: '1px solid',
    borderColor: active ? alpha(theme.palette.primary.main, 0.35) : 'divider',
    bgcolor: active
      ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08)
      : 'background.paper',
    color: active ? 'primary.main' : 'text.primary',
    transition: 'all 0.15s ease',
    '&:hover': {
      borderColor: 'primary.main',
      bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06)
    }
  });

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        width: {
          xs: '100%',
          md: sidebarOpen
            ? `calc(100% - ${DRAWER_WIDTH}px)`
            : `calc(100% - ${MINI_DRAWER_WIDTH}px)`
        },
        ml: {
          xs: 0,
          md: sidebarOpen ? `${DRAWER_WIDTH}px` : `${MINI_DRAWER_WIDTH}px`
        },
        transition: theme.transitions.create(['margin', 'width'], {
          easing: theme.transitions.easing.sharp,
          duration: theme.transitions.duration.enteringScreen
        }),
        backgroundColor: alpha(theme.palette.background.paper, isDark ? 0.88 : 0.9),
        backdropFilter: 'blur(10px)',
        borderBottom: '1px solid',
        borderColor: 'divider',
        color: 'text.primary'
      }}
    >
      <Toolbar
        sx={{
          justifyContent: 'space-between',
          minHeight: { xs: '64px !important', md: '70px !important' },
          px: { xs: 2, md: 3 },
          gap: 1.5
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontSize: { xs: '0.95rem', sm: '1.02rem' },
              fontWeight: 700,
              lineHeight: 1.25,
              color: 'text.primary'
            }}
            noWrap
          >
            {pageTitle}
          </Typography>
        </Box>

        <Stack direction="row" spacing={0.85} alignItems="center" sx={{ flexShrink: 0 }}>
          <Tooltip title={themeMode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
            <IconButton onClick={toggleTheme} size="small" sx={iconButtonSx(false)}>
              {themeMode === 'light' ? (
                <DarkModeOutlined sx={{ fontSize: 18 }} />
              ) : (
                <LightModeOutlined sx={{ fontSize: 18 }} />
              )}
            </IconButton>
          </Tooltip>

          {/* <Tooltip title="Messages">
            <IconButton
              size="small"
              onClick={() => navigate('/messages')}
              sx={iconButtonSx(isMessagesPage)}
            >
              <ChatBubbleOutline sx={{ fontSize: 17 }} />
            </IconButton>
          </Tooltip> */}

          <Tooltip title="Notifications">
            <IconButton
              size="small"
              onClick={(e) => setNotificationAnchor(e.currentTarget)}
              sx={iconButtonSx(Boolean(notificationAnchor))}
            >
              <Badge
                badgeContent={unreadCount}
                color="error"
                max={99}
                sx={{
                  '& .MuiBadge-badge': {
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    height: 16,
                    minWidth: 16,
                    px: 0.4
                  }
                }}
              >
                <NotificationsOutlined sx={{ fontSize: 18 }} />
              </Badge>
            </IconButton>
          </Tooltip>

          <Divider
            orientation="vertical"
            flexItem
            sx={{ mx: 0.4, my: 0.75, display: { xs: 'none', sm: 'block' } }}
          />

          <Tooltip title="Account & Status">
            <Box
              component="button"
              type="button"
              onClick={(e) => setProfileAnchor(e.currentTarget)}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: { xs: 0.4, sm: 0.9 },
                py: 0.4,
                minHeight: 38,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: profileAnchor ? alpha(theme.palette.primary.main, 0.4) : 'divider',
                bgcolor: profileAnchor
                  ? alpha(theme.palette.primary.main, isDark ? 0.14 : 0.06)
                  : 'background.paper',
                color: 'text.primary',
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'all 0.15s ease',
                '&:hover': {
                  borderColor: 'primary.main',
                  bgcolor: alpha(theme.palette.primary.main, isDark ? 0.1 : 0.05)
                }
              }}
            >
              <Badge
                overlap="circular"
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                badgeContent={
                  <Box
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      bgcolor: currentPresenceOption.color,
                      border: '2px solid',
                      borderColor: 'background.paper'
                    }}
                  />
                }
              >
                <Avatar
                  sx={{
                    width: 28,
                    height: 28,
                    bgcolor: 'primary.main',
                    color: '#fff',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    flexShrink: 0
                  }}
                >
                  {name?.charAt(0).toUpperCase() || 'U'}
                </Avatar>
              </Badge>

              <Box
                sx={{
                  display: { xs: 'none', sm: 'flex' },
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  justifyContent: 'center',
                  minWidth: 0,
                  maxWidth: 132
                }}
              >
                <Typography
                  noWrap
                  sx={{
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    lineHeight: 1.2,
                    color: 'text.primary',
                    width: '100%',
                    textAlign: 'left'
                  }}
                >
                  {name}
                </Typography>
                <Typography
                  noWrap
                  sx={{
                    fontSize: '0.67rem',
                    lineHeight: 1.2,
                    color: 'text.secondary',
                    mt: 0.1
                  }}
                >
                  {activeCall ? 'In a call' : currentPresenceOption.label}
                </Typography>
              </Box>

              <ExpandMore
                sx={{
                  fontSize: 16,
                  color: 'text.secondary',
                  display: { xs: 'none', sm: 'block' },
                  transform: profileAnchor ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.15s ease'
                }}
              />
            </Box>
          </Tooltip>
        </Stack>

        {/* Notifications Popover */}
        <Popover
          anchorEl={notificationAnchor}
          open={Boolean(notificationAnchor)}
          onClose={handleClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          PaperProps={{
            variant: 'outlined',
            elevation: 0,
            sx: {
              mt: 1,
              width: { xs: 'calc(100vw - 24px)', sm: 380 },
              maxWidth: 400,
              borderRadius: 2.5,
              overflow: 'hidden',
              bgcolor: 'background.paper',
              borderColor: 'divider'
            }
          }}
        >
          <Box
            sx={{
              px: 2,
              py: 1.35,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 1,
              borderBottom: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03)
            }}
          >
            <Stack direction="row" spacing={0.85} alignItems="center">
              <Typography sx={{ fontSize: '0.9rem', fontWeight: 700 }}>Notifications</Typography>
              {unreadCount > 0 && (
                <Chip
                  size="small"
                  label={`${unreadCount} new`}
                  sx={{
                    height: 20,
                    fontSize: '0.67rem',
                    fontWeight: 600,
                    bgcolor: alpha(theme.palette.primary.main, 0.12),
                    color: 'primary.main',
                    '& .MuiChip-label': { px: 0.85 }
                  }}
                />
              )}
            </Stack>

            {notifications.length > 0 && unreadCount > 0 && (
              <Button
                size="small"
                startIcon={<DoneAll sx={{ fontSize: '14px !important' }} />}
                onClick={handleMarkAllRead}
                sx={{
                  px: 1,
                  py: 0.25,
                  minHeight: 26,
                  minWidth: 'auto',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  borderRadius: 1.25,
                  textTransform: 'none',
                  '& .MuiButton-startIcon': { mr: 0.4, ml: -0.2 }
                }}
              >
                Mark all read
              </Button>
            )}
          </Box>

          {notifications.length > 0 ? (
            <Box sx={{ maxHeight: 380, overflowY: 'auto' }}>
              {notifications.map((notification, idx) => {
                const visual = getNotificationVisual(notification.type);
                const isUnread = !notification.read;

                return (
                  <Box
                    key={notification._id}
                    onClick={() => handleNotificationItemClick(notification)}
                    sx={{
                      px: 2,
                      py: 1.35,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 1.25,
                      cursor: 'pointer',
                      borderBottom: idx < notifications.length - 1 ? '1px solid' : 'none',
                      borderColor: 'divider',
                      bgcolor: isUnread
                        ? alpha(theme.palette.primary.main, isDark ? 0.1 : 0.04)
                        : 'transparent',
                      '&:hover': {
                        bgcolor: alpha(theme.palette.primary.main, isDark ? 0.15 : 0.07)
                      }
                    }}
                  >
                    <Box
                      sx={{
                        width: 30,
                        height: 30,
                        borderRadius: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        bgcolor: alpha(visual.color, 0.12),
                        color: visual.color,
                        flexShrink: 0,
                        mt: 0.15
                      }}
                    >
                      {visual.icon}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontSize: '0.8rem',
                          fontWeight: isUnread ? 600 : 400,
                          lineHeight: 1.38,
                          color: 'text.primary',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {notification.message}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontSize: '0.7rem', display: 'block', mt: 0.3 }}
                      >
                        {formatNotificationTime(notification.createdAt)}
                      </Typography>
                    </Box>
                    {isUnread && (
                      <Box
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          bgcolor: 'primary.main',
                          flexShrink: 0,
                          mt: 1
                        }}
                      />
                    )}
                  </Box>
                );
              })}
            </Box>
          ) : (
            <Box sx={{ py: 5, px: 3, textAlign: 'center' }}>
              <NotificationsOutlined sx={{ fontSize: 34, color: 'text.disabled', mb: 0.75 }} />
              <Typography sx={{ fontSize: '0.86rem', fontWeight: 600, mb: 0.25 }}>
                No notifications yet
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                You&apos;ll be notified when meetings or tasks update.
              </Typography>
            </Box>
          )}
        </Popover>

        {/* Profile & Teams Presence Menu */}
        <Menu
          anchorEl={profileAnchor}
          open={Boolean(profileAnchor)}
          onClose={handleClose}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          PaperProps={{
            variant: 'outlined',
            elevation: 0,
            sx: {
              mt: 1,
              width: 268,
              borderRadius: 2,
              overflow: 'hidden',
              bgcolor: 'background.paper',
              borderColor: 'divider'
            }
          }}
        >
          <Box
            sx={{
              px: 1.75,
              py: 1.35,
              display: 'flex',
              alignItems: 'center',
              gap: 1.25,
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03)
            }}
          >
            <Avatar
              sx={{
                width: 36,
                height: 36,
                bgcolor: 'primary.main',
                color: '#fff',
                fontSize: '0.86rem',
                fontWeight: 700,
                flexShrink: 0
              }}
            >
              {name?.charAt(0).toUpperCase() || 'U'}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.85rem', fontWeight: 700, lineHeight: 1.25 }} noWrap>
                {name}
              </Typography>
              {email && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: '0.71rem', display: 'block' }}
                  noWrap
                >
                  {email}
                </Typography>
              )}
              <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.4 }}>
                <PresenceGlyph presence={effectivePresence} size={12} />
                <Typography variant="caption" fontWeight={600} sx={{ fontSize: '0.7rem' }} noWrap>
                  {activeCall ? 'Busy (In call)' : currentPresenceOption.label}
                </Typography>
              </Stack>
            </Box>
          </Box>

          <Divider />

          <Box sx={{ p: 0.6 }}>
            <MenuItem
              onClick={(e) => setStatusMenuAnchor(e.currentTarget)}
              sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
            >
              <ListItemIcon sx={{ minWidth: 30 }}>
                <PresenceGlyph presence={effectivePresence} size={16} />
              </ListItemIcon>
              <ListItemText
                primary={activeCall ? 'Busy (In call)' : currentPresenceOption.label}
                secondary={statusMessage || 'Change status'}
                primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.69rem', noWrap: true }}
              />
              <ExpandMore sx={{ fontSize: 16, color: 'text.secondary', transform: 'rotate(-90deg)' }} />
            </MenuItem>

            <MenuItem
              onClick={() => {
                setStatusDraft(statusMessage);
                setStatusDialogOpen(true);
                setProfileAnchor(null);
              }}
              sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
            >
              <ListItemIcon sx={{ minWidth: 30, color: 'text.secondary' }}>
                <EditNoteOutlined sx={{ fontSize: 18 }} />
              </ListItemIcon>
              <ListItemText
                primary="Set status message"
                primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 500 }}
              />
            </MenuItem>
          </Box>

          <Divider />

          <Box sx={{ p: 0.6 }}>
            <MenuItem
              onClick={() => {
                navigate('/profile');
                handleClose();
              }}
              sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
            >
              <ListItemIcon sx={{ minWidth: 30, color: 'text.secondary' }}>
                <PersonOutline sx={{ fontSize: 18 }} />
              </ListItemIcon>
              <ListItemText
                primary="Profile"
                primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 500 }}
              />
            </MenuItem>

            <MenuItem
              onClick={() => {
                navigate('/settings');
                handleClose();
              }}
              sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
            >
              <ListItemIcon sx={{ minWidth: 30, color: 'text.secondary' }}>
                <SettingsOutlined sx={{ fontSize: 18 }} />
              </ListItemIcon>
              <ListItemText
                primary="Settings"
                primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 500 }}
              />
            </MenuItem>
          </Box>

          <Divider />

          <Box sx={{ p: 0.6 }}>
            <MenuItem
              onClick={handleLogout}
              sx={{
                borderRadius: 1.25,
                minHeight: 36,
                px: 1.25,
                color: 'error.main',
                '&:hover': { bgcolor: alpha(theme.palette.error.main, isDark ? 0.14 : 0.08) }
              }}
            >
              <ListItemIcon sx={{ minWidth: 30, color: 'error.main' }}>
                <Logout sx={{ fontSize: 18 }} />
              </ListItemIcon>
              <ListItemText
                primary="Logout"
                primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 500 }}
              />
            </MenuItem>
          </Box>
        </Menu>

        {/* Teams Presence Picker Submenu */}
        <Menu
          anchorEl={statusMenuAnchor}
          open={Boolean(statusMenuAnchor)}
          onClose={() => setStatusMenuAnchor(null)}
          anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          PaperProps={{
            variant: 'outlined',
            elevation: 0,
            sx: { width: 220, borderRadius: 2, p: 0.6 }
          }}
        >
          {PRESENCE_OPTIONS.map((opt) => (
            <MenuItem
              key={opt.key}
              selected={effectivePresence === opt.key}
              onClick={() => {
                updatePresence({ presence: opt.key }, { emitEvent: true });
                handleClose();
              }}
              sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
            >
              <ListItemIcon sx={{ minWidth: 28 }}>
                <PresenceGlyph presence={opt.key} size={15} />
              </ListItemIcon>
              <ListItemText primary={opt.label} primaryTypographyProps={{ fontSize: '0.82rem' }} />
            </MenuItem>
          ))}
          <Divider sx={{ my: 0.5 }} />
          <MenuItem
            onClick={() => {
              updatePresence({ reset: true }, { emitEvent: true });
              handleClose();
            }}
            sx={{ borderRadius: 1.25, minHeight: 36, px: 1.25 }}
          >
            <ListItemIcon sx={{ minWidth: 28 }}>
              <RestartAlt sx={{ fontSize: 16 }} />
            </ListItemIcon>
            <ListItemText primary="Reset status" primaryTypographyProps={{ fontSize: '0.82rem' }} />
          </MenuItem>
        </Menu>

        {/* Status Message Dialog */}
        <Dialog open={statusDialogOpen} onClose={() => setStatusDialogOpen(false)} maxWidth="xs" fullWidth>
          <DialogTitle>Set status message</DialogTitle>
          <DialogContent>
            <TextField
              fullWidth
              size="small"
              autoFocus
              placeholder="e.g., In department review, back at 3 PM"
              value={statusDraft}
              onChange={(e) => setStatusDraft(e.target.value)}
              inputProps={{ maxLength: 140 }}
              sx={{ mt: 1 }}
            />
          </DialogContent>
          <DialogActions>
            <Button
              size="small"
              onClick={() => {
                updatePresence({ statusMessage: '' }, { emitEvent: true });
                setStatusDialogOpen(false);
              }}
            >
              Clear
            </Button>
            <Button size="small" onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={() => {
                updatePresence({ statusMessage: statusDraft }, { emitEvent: true });
                setStatusDialogOpen(false);
              }}
            >
              Save
            </Button>
          </DialogActions>
        </Dialog>
      </Toolbar>
    </AppBar>
  );
}