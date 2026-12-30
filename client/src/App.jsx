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
import { Box, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ThemeProvider, { useThemeToggle } from './components/ThemeProvider';
import SeasonalBackground from './components/SeasonalBackground';
import { CallProvider } from './context/CallContext';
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
import './App.css';

function AppContent() {
  const theme = useTheme();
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

  useEffect(() => {
    if (!token && !isLoginPage) {
      navigate('/login', { replace: true });
    } else if (token && isLoginPage) {
      navigate('/', { replace: true });
    }
  }, [token, navigate, isLoginPage]);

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
      {/* Low-opacity seasonal backdrop behind the workspace */}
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

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Box>
      </Box>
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