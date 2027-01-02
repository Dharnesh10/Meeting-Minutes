import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { styled, alpha, useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { jwtDecode } from 'jwt-decode';
import {
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Divider,
  Tooltip,
  Box,
  Typography,
  Avatar,
  Badge,
  Collapse,
  Button,
  Stack
} from '@mui/material';
import {
  Home,
  Logout,
  PlaylistAddCheck,
  Block,
  CalendarMonth,
  ChevronLeft,
  ChevronRight,
  Add,
  EventNote,
  ExpandLess,
  ExpandMore,
  ChatBubbleOutline,
  Schedule,
  CheckCircle,
  Close,
  AssignmentOutlined,
  Menu as MenuIcon
} from '@mui/icons-material';
import API_CONFIG from '../config/api';

const drawerWidthOpen = 260;
const drawerWidthClosed = 68;

const StyledDrawer = styled(Drawer, {
  shouldForwardProp: (prop) => prop !== 'open'
})(({ theme, open }) => ({
  width: open ? drawerWidthOpen : drawerWidthClosed,
  flexShrink: 0,
  whiteSpace: 'nowrap',
  boxSizing: 'border-box',
  display: 'none',
  [theme.breakpoints.up('md')]: {
    display: 'block'
  },
  transition: theme.transitions.create('width', {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.enteringScreen
  }),
  '& .MuiDrawer-paper': {
    width: open ? drawerWidthOpen : drawerWidthClosed,
    transition: theme.transitions.create('width', {
      easing: theme.transitions.easing.sharp,
      duration: theme.transitions.duration.enteringScreen
    }),
    overflowX: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: theme.palette.background.paper,
    borderRight: `1px solid ${theme.palette.divider}`
  }
}));

const NavItemButton = styled(ListItemButton, {
  shouldForwardProp: (prop) => prop !== 'active' && prop !== 'collapsed'
})(({ theme, active, collapsed }) => {
  const isDark = theme.palette.mode === 'dark';
  return {
    borderRadius: theme.spacing(1),
    margin: theme.spacing(0.3, 0),
    padding: collapsed ? theme.spacing(0.85, 0) : theme.spacing(0.75, 1.25),
    minHeight: 38,
    justifyContent: collapsed ? 'center' : 'flex-start',
    border: '1px solid',
    borderColor: active
      ? alpha(theme.palette.primary.main, isDark ? 0.35 : 0.2)
      : 'transparent',
    backgroundColor: active
      ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.08)
      : 'transparent',
    color: active ? theme.palette.primary.main : theme.palette.text.primary,
    transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
    '&:hover': {
      backgroundColor: active
        ? alpha(theme.palette.primary.main, isDark ? 0.22 : 0.12)
        : alpha(theme.palette.primary.main, isDark ? 0.1 : 0.05)
    }
  };
});

const NestedNavItemButton = styled(ListItemButton, {
  shouldForwardProp: (prop) => prop !== 'active'
})(({ theme, active }) => {
  const isDark = theme.palette.mode === 'dark';
  return {
    borderRadius: theme.spacing(1),
    margin: theme.spacing(0.25, 0),
    padding: theme.spacing(0.6, 1.25),
    minHeight: 34,
    border: '1px solid',
    borderColor: active
      ? alpha(theme.palette.primary.main, isDark ? 0.3 : 0.18)
      : 'transparent',
    backgroundColor: active
      ? alpha(theme.palette.primary.main, isDark ? 0.14 : 0.08)
      : 'transparent',
    color: active ? theme.palette.primary.main : theme.palette.text.secondary,
    transition: 'background-color 0.15s ease, color 0.15s ease',
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, isDark ? 0.1 : 0.05),
      color: theme.palette.primary.main
    }
  };
});

export default function Sidebar({ open, setOpen }) {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isExpanded = open || isMobile;

  const [name, setName] = useState('User');
  const [email, setEmail] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [meetingsOpen, setMeetingsOpen] = useState(() =>
    location.pathname.startsWith('/my-meetings')
  );
  const [totalUnread, setTotalUnread] = useState(0);

  const fetchUnread = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setTotalUnread(0);
      return;
    }

    try {
      const res = await fetch(`${API_CONFIG.baseURL}/messages/unread-count`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const count = Number(
          data?.totalUnread ?? data?.unreadCount ?? data?.count ?? 0
        );
        setTotalUnread(Number.isFinite(count) ? count : 0);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 10000);
    window.addEventListener('messages:unread-updated', fetchUnread);

    return () => {
      clearInterval(interval);
      window.removeEventListener('messages:unread-updated', fetchUnread);
    };
  }, [fetchUnread, location.pathname]);

  // Sync user details from localStorage / JWT
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const decoded = jwtDecode(token);
      const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
      const firstName =
        storedUser.firstName || localStorage.getItem('firstName') || decoded.firstName || '';
      const lastName =
        storedUser.lastName || localStorage.getItem('lastName') || decoded.lastName || '';

      const fullName = [firstName, lastName].filter(Boolean).join(' ');
      setName(fullName || decoded.name || 'User');
      setEmail(decoded.email || storedUser.email || '');
    } catch (error) {
      console.error('Failed to decode token:', error);
    }
  }, [location.pathname]);

  const fetchPendingCount = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API_CONFIG.baseURL}/meetings/pending-count`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPendingCount(data.count || 0);
      }
    } catch (err) {
      console.error('Error fetching pending count:', err);
    }
  }, []);

  useEffect(() => {
    fetchPendingCount();
  }, [navigate, fetchPendingCount]);

  // Auto-expand "My Meetings" if user navigates directly to a nested route
  useEffect(() => {
    if (location.pathname.startsWith('/my-meetings')) {
      setMeetingsOpen(true);
    }
  }, [location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const menuItems = [
    { text: 'Home', icon: <Home sx={{ fontSize: 19 }} />, path: '/' },
    {
      text: 'Messages',
      icon: <ChatBubbleOutline sx={{ fontSize: 19 }} />,
      path: '/messages',
      badge: totalUnread
    },
    {
      text: 'My Meetings',
      icon: <EventNote sx={{ fontSize: 19 }} />,
      submenu: [
        {
          text: 'Scheduled',
          icon: <Schedule sx={{ fontSize: 16 }} />,
          path: '/my-meetings/scheduled'
        },
        {
          text: 'Completed',
          icon: <CheckCircle sx={{ fontSize: 16 }} />,
          path: '/my-meetings/completed'
        },
        { 
          text: 'Rejected', 
          icon: <Block sx={{ fontSize: 16 }} />, 
          path: '/rejected-meetings' 
        }
      ]
    },
    { text: 'Tasks', icon: <PlaylistAddCheck sx={{ fontSize: 19 }} />, path: '/tasks' },
    {text: 'Work Items', icon: <AssignmentOutlined sx={{ fontSize: 19 }} />, path: '/work-items'},
    { text: 'Calendar', icon: <CalendarMonth sx={{ fontSize: 19 }} />, path: '/calendar' }
  ];

  const handleItemClick = () => {
    if (isMobile) setOpen(false);
  };

  const handleSubmenuToggle = () => {
    if (!isExpanded) {
      setOpen(true);
      setMeetingsOpen(true);
      return;
    }
    setMeetingsOpen((prev) => !prev);
  };

  const createMeetingActive = isActive('/create-meeting');

  const drawerContent = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.paper'
      }}
    >
      {/* Profile & Toggle Header */}
      <Box
        sx={{
          px: isExpanded ? 1.75 : 1,
          py: isExpanded ? 1.5 : 1.5,
          minHeight: 70,
          display: 'flex',
          flexDirection: isExpanded ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: isExpanded ? 'space-between' : 'center',
          gap: isExpanded ? 1 : 1.25,
          borderBottom: '1px solid',
          borderColor: 'divider',
          flexShrink: 0
        }}
      >
        {isExpanded ? (
          <>
            <Stack
              direction="row"
              spacing={1.25}
              alignItems="center"
              sx={{ minWidth: 0, flex: 1 }}
            >
              <Avatar
                sx={{
                  width: 36,
                  height: 36,
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  bgcolor: 'primary.main',
                  color: '#fff',
                  flexShrink: 0
                }}
              >
                {name.charAt(0).toUpperCase()}
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                  sx={{ fontSize: '0.86rem', fontWeight: 700, lineHeight: 1.25 }}
                  noWrap
                >
                  {name}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontSize: '0.72rem', display: 'block', lineHeight: 1.3 }}
                  noWrap
                >
                  {email}
                </Typography>
              </Box>
            </Stack>

            <Tooltip title={isMobile ? 'Close menu' : 'Collapse sidebar'} placement="right">
              <IconButton
                onClick={() => setOpen(false)}
                size="small"
                sx={{
                  width: 28,
                  height: 28,
                  flexShrink: 0,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper',
                  color: 'text.secondary',
                  '&:hover': {
                    color: 'text.primary',
                    borderColor: 'primary.main',
                    bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06)
                  }
                }}
              >
                {isMobile ? (
                  <Close sx={{ fontSize: 16 }} />
                ) : (
                  <ChevronLeft sx={{ fontSize: 18 }} />
                )}
              </IconButton>
            </Tooltip>
          </>
        ) : (
          <>
            <Tooltip title={`${name}${email ? ` (${email})` : ''}`} placement="right" arrow>
              <Avatar
                sx={{
                  width: 34,
                  height: 34,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  bgcolor: 'primary.main',
                  color: '#fff'
                }}
              >
                {name.charAt(0).toUpperCase()}
              </Avatar>
            </Tooltip>

            <Tooltip title="Expand sidebar" placement="right" arrow>
              <IconButton
                onClick={() => setOpen(true)}
                size="small"
                sx={{
                  width: 28,
                  height: 28,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  bgcolor: 'background.paper',
                  color: 'text.secondary',
                  '&:hover': {
                    color: 'text.primary',
                    borderColor: 'primary.main',
                    bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.06)
                  }
                }}
              >
                <ChevronRight sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>

      {/* Primary Action: Create Meeting */}
      <Box sx={{ px: isExpanded ? 1.5 : 1.25, pt: 1.75, pb: 0.75, flexShrink: 0 }}>
        {isExpanded ? (
          <Button
            component={Link}
            to="/create-meeting"
            onClick={handleItemClick}
            variant="contained"
            fullWidth
            size="small"
            startIcon={<Add sx={{ fontSize: '17px !important' }} />}
            sx={{
              minHeight: 36,
              px: 1.5,
              py: 0.65,
              fontSize: '0.81rem',
              fontWeight: 600,
              lineHeight: 1.25,
              borderRadius: 1.5,
              textTransform: 'none',
              boxShadow: 'none',
              outline: createMeetingActive
                ? `2px solid ${alpha(theme.palette.primary.main, 0.35)}`
                : 'none',
              outlineOffset: 1,
              '&:hover': { boxShadow: 'none' },
              '& .MuiButton-startIcon': { mr: 0.55, ml: -0.25 }
            }}
          >
            Create Meeting
          </Button>
        ) : (
          <Tooltip title="Create Meeting" placement="right" arrow>
            <IconButton
              component={Link}
              to="/create-meeting"
              onClick={handleItemClick}
              sx={{
                width: 38,
                height: 38,
                mx: 'auto',
                display: 'flex',
                borderRadius: 1.5,
                bgcolor: 'primary.main',
                color: '#fff',
                outline: createMeetingActive
                  ? `2px solid ${alpha(theme.palette.primary.main, 0.35)}`
                  : 'none',
                outlineOffset: 1,
                '&:hover': { bgcolor: 'primary.dark' }
              }}
            >
              <Add sx={{ fontSize: 19 }} />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Scrollable Navigation Links */}
      <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', px: isExpanded ? 1.5 : 1.15, py: 0.5 }}>
        {isExpanded && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              display: 'block',
              px: 1.25,
              pt: 0.75,
              pb: 0.5,
              fontSize: '0.66rem',
              fontWeight: 700,
              letterSpacing: '0.07em',
              textTransform: 'uppercase'
            }}
          >
            Menu
          </Typography>
        )}

        <List disablePadding>
          {menuItems.map((item) => {
            if (item.submenu) {
              const submenuActive = item.submenu.some((sub) =>
                location.pathname.includes(sub.path)
              );

              return (
                <React.Fragment key={item.text}>
                  <Tooltip title={!isExpanded ? item.text : ''} placement="right" arrow>
                    <NavItemButton
                      onClick={handleSubmenuToggle}
                      active={submenuActive ? 1 : 0}
                      collapsed={!isExpanded ? 1 : 0}
                    >
                      <ListItemIcon
                        sx={{
                          minWidth: isExpanded ? 30 : 0,
                          color: 'inherit',
                          justifyContent: 'center'
                        }}
                      >
                        {item.icon}
                      </ListItemIcon>
                      {isExpanded && (
                        <>
                          <ListItemText
                            primary={item.text}
                            primaryTypographyProps={{
                              fontSize: '0.83rem',
                              fontWeight: submenuActive ? 600 : 500,
                              noWrap: true
                            }}
                          />
                          {meetingsOpen ? (
                            <ExpandLess sx={{ fontSize: 17, color: 'text.secondary' }} />
                          ) : (
                            <ExpandMore sx={{ fontSize: 17, color: 'text.secondary' }} />
                          )}
                        </>
                      )}
                    </NavItemButton>
                  </Tooltip>

                  <Collapse in={meetingsOpen && isExpanded} timeout="auto" unmountOnExit>
                    <List
                      component="div"
                      disablePadding
                      sx={{
                        ml: 2.5,
                        pl: 1.25,
                        my: 0.25,
                        borderLeft: '1px solid',
                        borderColor: 'divider'
                      }}
                    >
                      {item.submenu.map((subItem) => {
                        const subActive = isActive(subItem.path);
                        return (
                          <NestedNavItemButton
                            key={subItem.text}
                            component={Link}
                            to={subItem.path}
                            onClick={handleItemClick}
                            active={subActive ? 1 : 0}
                          >
                            <ListItemIcon
                              sx={{
                                minWidth: 26,
                                color: 'inherit'
                              }}
                            >
                              {subItem.icon}
                            </ListItemIcon>
                            <ListItemText
                              primary={subItem.text}
                              primaryTypographyProps={{
                                fontSize: '0.79rem',
                                fontWeight: subActive ? 600 : 500,
                                noWrap: true
                              }}
                            />
                          </NestedNavItemButton>
                        );
                      })}
                    </List>
                  </Collapse>
                </React.Fragment>
              );
            }

            const itemActive = isActive(item.path);
            const badgeValue =
              item.badge !== undefined ? item.badge : item.pendingBadge ? pendingCount : 0;

            return (
              <Tooltip
                key={item.text}
                title={!isExpanded ? item.text : ''}
                placement="right"
                arrow
              >
                <NavItemButton
                  component={Link}
                  to={item.path}
                  active={itemActive ? 1 : 0}
                  collapsed={!isExpanded ? 1 : 0}
                  onClick={handleItemClick}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: isExpanded ? 30 : 0,
                      color: 'inherit',
                      justifyContent: 'center',
                      overflow: 'visible'
                    }}
                  >
                    {!isExpanded && badgeValue > 0 ? (
                      <Badge
                        badgeContent={badgeValue}
                        color="error"
                        max={99}
                        sx={{
                          '& .MuiBadge-badge': {
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            minWidth: 17,
                            height: 17
                          }
                        }}
                      >
                        {item.icon}
                      </Badge>
                    ) : (
                      item.icon
                    )}
                  </ListItemIcon>
                  {isExpanded && (
                    <>
                      <ListItemText
                        primary={item.text}
                        primaryTypographyProps={{
                          fontSize: '0.83rem',
                          fontWeight: itemActive ? 600 : 500,
                          noWrap: true
                        }}
                      />
                      {badgeValue > 0 && (
                        <Box
                          component="span"
                          sx={{
                            ml: 'auto',
                            px: 0.7,
                            minWidth: 20,
                            height: 20,
                            borderRadius: 999,
                            bgcolor: 'error.main',
                            color: '#fff',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {badgeValue > 99 ? '99+' : badgeValue}
                        </Box>
                      )}
                    </>
                  )}
                </NavItemButton>
              </Tooltip>
            );
          })}
        </List>
      </Box>

      {/* Footer Logout */}
      <Divider />
      <Box sx={{ px: isExpanded ? 1.5 : 1.15, py: 1, flexShrink: 0 }}>
        <Tooltip title={!isExpanded ? 'Logout' : ''} placement="right" arrow>
          <ListItemButton
            onClick={handleLogout}
            sx={{
              borderRadius: 1,
              px: isExpanded ? 1.25 : 0,
              py: 0.75,
              minHeight: 38,
              justifyContent: isExpanded ? 'flex-start' : 'center',
              color: 'error.main',
              border: '1px solid transparent',
              transition: 'background-color 0.15s ease, border-color 0.15s ease',
              '&:hover': {
                bgcolor: alpha(theme.palette.error.main, isDark ? 0.14 : 0.08),
                borderColor: alpha(theme.palette.error.main, isDark ? 0.3 : 0.18)
              }
            }}
          >
            <ListItemIcon
              sx={{
                minWidth: isExpanded ? 30 : 0,
                color: 'error.main',
                justifyContent: 'center'
              }}
            >
              <Logout sx={{ fontSize: 19 }} />
            </ListItemIcon>
            {isExpanded && (
              <ListItemText
                primary="Logout"
                primaryTypographyProps={{
                  fontSize: '0.83rem',
                  fontWeight: 500,
                  color: 'error.main',
                  noWrap: true
                }}
              />
            )}
          </ListItemButton>
        </Tooltip>
      </Box>
    </Box>
  );

  return (
    <>
      {/* Mobile Temporary Drawer */}
      <Drawer
        variant="temporary"
        open={open && isMobile}
        onClose={() => setOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            boxSizing: 'border-box',
            width: drawerWidthOpen,
            borderRight: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper'
          }
        }}
      >
        {drawerContent}
      </Drawer>

      {/* Desktop Permanent Collapsible Drawer */}
      <StyledDrawer variant="permanent" open={open}>
        {drawerContent}
      </StyledDrawer>

      {/* Mobile Floating Open Button (placed bottom-left to stay clear of minimized call dock) */}
      {!open && isMobile && (
        <Tooltip title="Open menu" placement="right">
          <IconButton
            onClick={() => setOpen(true)}
            sx={{
              position: 'fixed',
              bottom: 20,
              left: 20,
              zIndex: 1200,
              width: 42,
              height: 42,
              borderRadius: 2,
              bgcolor: 'background.paper',
              color: 'text.primary',
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: 2,
              display: { xs: 'flex', md: 'none' },
              '&:hover': {
                bgcolor: 'background.paper',
                borderColor: 'primary.main',
                boxShadow: 4
              }
            }}
          >
            <MenuIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
      )}
    </>
  );
}