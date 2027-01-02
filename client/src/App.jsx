// client/src/App.jsx
import React, { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation
} from 'react-router-dom';
import { Box, Stack, Chip, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { AdminPanelSettingsOutlined, DashboardOutlined } from '@mui/icons-material';
import ThemeProvider, { useThemeToggle } from './components/ThemeProvider';
import SeasonalBackground from './components/SeasonalBackground';
import { CallProvider } from './context/CallContext';
import CallRoomDialog from './components/CallRoomDialog';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Home from './components/Home';
import CreateMeeting from './pages/CreateMeeting';
import MeetingDetails from './pages/MeetingDetails';
import Tasks from './components/Tasks';
import RejectedMeetings from './pages/RejectedMeetings';
import Calendar from './components/Calendar';
import Login from './components/Login';
import PendingApprovals from './pages/PendingApprovals';
import Messages from './pages/Messages';
import AdminDashboard from './pages/AdminDashboard';
import IncomingCallBanner from './components/IncomingCallBanner';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import WorkItems from './pages/WorkItems';
import './App.css';

function readRole() {
  try {
    return String(localStorage.getItem('role') || '').toLowerCase();
  } catch {
    return '';
  }
}

function AppContent() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);
  const { toggleTheme, mode } = useThemeToggle();

  let token = null;
  try {
    token = localStorage.getItem('token');
  } catch {
    token = null;
  }

  const isLoginPage = location.pathname === '/login';
  const isAdmin = readRole() === 'admin';

  // For Admins: 'admin' shows the full Admin Control Center right on login;
  // 'workspace' lets them peek at the regular Home/meeting views without leaving.
  const [adminView, setAdminView] = useState('admin');

  useEffect(() => {
    if (!token && !isLoginPage) {
      navigate('/login', { replace: true });
    } else if (token && isLoginPage) {
      navigate('/', { replace: true });
    }
  }, [token, navigate, isLoginPage]);

  useEffect(() => {
    if (isAdmin) {
      setAdminView('admin');
    }
  }, [token, isAdmin]);

  useEffect(() => {
    setSidebarOpen(!isMobile);
  }, [isMobile]);

  if (isLoginPage) {
    return (
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </Box>
    );
  }

  if (!token) {
    return null;
  }

  const showEmbeddedAdmin = isAdmin && adminView === 'admin';

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'flex',
        minHeight: '100vh',
        bgcolor: 'background.default',
        overflowX: 'clip'
      }}
    >
      <SeasonalBackground variant="app" />

      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <Box
        component="main"
        sx={{
          position: 'relative',
          zIndex: 1,
          flexGrow: 1,
          minWidth: 0,
          minHeight: '100vh',
          bgcolor: 'transparent',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <Navbar
          sidebarOpen={sidebarOpen}
          toggleTheme={toggleTheme}
          themeMode={mode}
          isMobile={isMobile}
        />

        {/* Exact spacer matching fixed Navbar height (64px mobile / 70px desktop) */}
        <Box sx={{ height: { xs: 64, md: 70 }, flexShrink: 0 }} />

        <Box
          sx={{
            flexGrow: 1,
            minWidth: 0,
            px: { xs: 2, sm: 2.5, md: 3 },
            py: { xs: 2.5, md: 3 },
            overflowX: 'clip'
          }}
        >
          {isAdmin && (
            <Stack
              direction="row"
              spacing={0.75}
              alignItems="center"
              sx={{ maxWidth: 1320, mx: 'auto', mb: 2 }}
            >
              <Chip
                size="small"
                clickable
                icon={<AdminPanelSettingsOutlined sx={{ fontSize: '15px !important' }} />}
                label="Admin Controls"
                color={showEmbeddedAdmin ? 'primary' : 'default'}
                variant={showEmbeddedAdmin ? 'filled' : 'outlined'}
                onClick={() => {
                  setAdminView('admin');
                  if (location.pathname !== '/') navigate('/');
                }}
                sx={{
                  height: 28,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  borderColor: 'divider',
                  bgcolor: showEmbeddedAdmin
                    ? undefined
                    : alpha(theme.palette.background.paper, isDark ? 0.85 : 0.92)
                }}
              />
              <Chip
                size="small"
                clickable
                icon={<DashboardOutlined sx={{ fontSize: '15px !important' }} />}
                label="Meetings View"
                color={!showEmbeddedAdmin ? 'primary' : 'default'}
                variant={!showEmbeddedAdmin ? 'filled' : 'outlined'}
                onClick={() => setAdminView('workspace')}
                sx={{
                  height: 28,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  borderColor: 'divider',
                  bgcolor: !showEmbeddedAdmin
                    ? undefined
                    : alpha(theme.palette.background.paper, isDark ? 0.85 : 0.92)
                }}
              />
            </Stack>
          )}

          {showEmbeddedAdmin ? (
            <AdminDashboard />
          ) : (
            <Routes>
              <Route path="/" element={<Home type="all" />} />
              <Route path="/my-meetings/scheduled" element={<Home type="scheduled" />} />
              <Route path="/my-meetings/completed" element={<Home type="completed" />} />

              <Route path="/create-meeting" element={<CreateMeeting />} />
              <Route path="/edit-meeting/:id" element={<CreateMeeting />} />
              <Route path="/meeting-details" element={<MeetingDetails />} />
              <Route path="/tasks" element={<Tasks />} />
              <Route path="/rejected-meetings" element={<RejectedMeetings />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/pending-approvals" element={<PendingApprovals />} />
              <Route path="/messages" element={<Messages />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/work-items" element={<WorkItems />} />
              <Route
                path="/admin"
                element={
                  isAdmin ? (
                    <AdminDashboard />
                  ) : (
                    <Navigate to="/" replace />
                  )
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </Box>
      </Box>

      <CallRoomDialog />
      <IncomingCallBanner />
    </Box>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <CallProvider>
          <AppContent />
        </CallProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}