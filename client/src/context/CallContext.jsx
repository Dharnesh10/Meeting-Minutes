import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef
} from 'react';
import { useLocation } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import axios from '../config/axios';
import API_CONFIG from '../config/api';
import {
  Dialog,
  DialogContent,
  Box,
  Typography,
  Avatar,
  Stack,
  Button,
  IconButton,
  Chip,
  Snackbar,
  Alert,
  Tooltip
} from '@mui/material';
import {
  Videocam,
  Call,
  CallEnd,
  VolumeUp,
  VolumeOff,
  Group
} from '@mui/icons-material';
import CallRoomDialog from '../components/CallRoomDialog';

const CallContext = createContext(null);

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used inside a CallProvider');
  }
  return ctx;
}

function getCurrentUserId() {
  const stored = localStorage.getItem('userId');
  if (stored) return stored;
  try {
    const token = localStorage.getItem('token');
    if (!token) return '';
    const decoded = jwtDecode(token);
    return String(decoded.id || decoded._id || '');
  } catch {
    return '';
  }
}

export function CallProvider({ children }) {
  const location = useLocation();
  const token = localStorage.getItem('token');
  const isAuthPage = location.pathname === '/login' || location.pathname === '/signup';
  const isAuthenticated = Boolean(token) && !isAuthPage;
  const currentUserId = isAuthenticated ? getCurrentUserId() : '';

  const [currentUser, setCurrentUser] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [initialVideoMuted, setInitialVideoMuted] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [incomingCalls, setIncomingCalls] = useState([]);
  const [activeConversationCalls, setActiveConversationCalls] = useState([]);
  const [startingCall, setStartingCall] = useState(false);
  const [ringtoneMuted, setRingtoneMuted] = useState(false);
  const [toast, setToast] = useState(null); // { severity, message }

  const activeCallRef = useRef(null);
  const declinedIdsRef = useRef(new Set());
  const ringtoneIntervalRef = useRef(null);
  const audioCtxRef = useRef(null);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  const showToast = useCallback((message, severity = 'info') => {
    setToast({ message, severity });
  }, []);

  // Load current user profile so Jitsi displays real name and email
  useEffect(() => {
    if (!isAuthenticated) {
      setCurrentUser(null);
      setActiveCall(null);
      setIncomingCalls([]);
      setActiveConversationCalls([]);
      return;
    }

    let cancelled = false;
    axios
      .get('/me')
      .then((res) => {
        if (!cancelled && res.data) {
          setCurrentUser(res.data);
          if (res.data._id && !localStorage.getItem('userId')) {
            localStorage.setItem('userId', String(res.data._id));
          }
        }
      })
      .catch((err) => {
        console.error('[CallContext] Failed to load /me profile:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Poll incoming ringing calls + active conversation calls
  const pollIncoming = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await axios.get('/calls/incoming');
      const incoming = Array.isArray(res.data?.incomingCalls) ? res.data.incomingCalls : [];
      const activeSummaries = Array.isArray(res.data?.activeConversationCalls)
        ? res.data.activeConversationCalls
        : [];

      const currentCallId = activeCallRef.current?._id;
      const filteredIncoming = incoming.filter(
        (c) => String(c._id) !== String(currentCallId || '') && !declinedIdsRef.current.has(String(c._id))
      );

      setIncomingCalls(filteredIncoming);
      setActiveConversationCalls(activeSummaries);
    } catch (err) {
      console.error('[CallContext] Incoming poll error:', err);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    pollIncoming();
    const interval = setInterval(pollIncoming, 3000);
    return () => clearInterval(interval);
  }, [isAuthenticated, pollIncoming]);

  // Poll active call details so participant statuses & remote "End for all" sync live
  useEffect(() => {
    const callId = activeCall?._id;
    if (!isAuthenticated || !callId) return;

    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const res = await axios.get(`/calls/${callId}`);
        if (cancelled) return;
        const updated = res.data;
        if (!updated || updated.status === 'ended') {
          setActiveCall(null);
          setMinimized(false);
          showToast('The call has ended.', 'info');
          pollIncoming();
          return;
        }
        setActiveCall(updated);
      } catch (err) {
        if (cancelled) return;
        if (err?.response?.status === 404 || /not found/i.test(err?.message || '')) {
          setActiveCall(null);
          setMinimized(false);
          pollIncoming();
        }
      }
    }, 2500);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isAuthenticated, activeCall?._id, pollIncoming, showToast]);

  // Best-effort leave notification if user closes the tab mid-call
  useEffect(() => {
    const handleUnload = () => {
      const current = activeCallRef.current;
      const authToken = localStorage.getItem('token');
      if (!current?._id || !authToken) return;

      const baseUrl = API_CONFIG.baseURL.replace(/\/+$/, '');
      try {
        fetch(`${baseUrl}/calls/${current._id}/leave`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
          keepalive: true
        });
      } catch {
        // Ignore unload network errors
      }
    };

    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, []);

  // Gentle Web Audio chime for incoming ringing calls
  const topIncomingCall = !activeCall ? incomingCalls[0] || null : null;

  useEffect(() => {
    const stopRingtone = () => {
      if (ringtoneIntervalRef.current) {
        clearInterval(ringtoneIntervalRef.current);
        ringtoneIntervalRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };

    if (!topIncomingCall || ringtoneMuted) {
      stopRingtone();
      return;
    }

    const playChime = () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;

        [523.25, 659.25].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.22);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.22);
          gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.22 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 0.35);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.22);
          osc.stop(now + idx * 0.22 + 0.38);
        });
      } catch {
        // Browser may block autoplay sound before user interaction
      }
    };

    playChime();
    ringtoneIntervalRef.current = setInterval(playChime, 2600);

    return stopRingtone;
  }, [topIncomingCall?._id, ringtoneMuted]);

  const leaveCallInternal = useCallback(async (callId) => {
    try {
      await axios.post(`/calls/${callId}/leave`);
    } catch (err) {
      console.error('[CallContext] Leave call error:', err);
    }
  }, []);

  const startCall = useCallback(
    async ({ conversationId, callType = 'video', participantIds = [], title = '' }) => {
      setStartingCall(true);
      try {
        if (activeCallRef.current?._id) {
          await leaveCallInternal(activeCallRef.current._id);
        }

        const res = await axios.post('/calls/start', {
          conversationId,
          callType,
          participantIds,
          title
        });

        const started = res.data?.call;
        if (!started?._id) {
          throw new Error('Server did not return a valid call session');
        }

        declinedIdsRef.current.delete(String(started._id));
        setInitialVideoMuted(callType === 'audio');
        setMinimized(false);
        setActiveCall(started);
        setIncomingCalls((prev) => prev.filter((c) => String(c._id) !== String(started._id)));

        if (res.data?.alreadyActive) {
          showToast('Joined the ongoing call.', 'info');
        }
        pollIncoming();
        return started;
      } catch (err) {
        console.error('[CallContext] Start call error:', err);
        showToast(err.message || 'Failed to start call', 'error');
        throw err;
      } finally {
        setStartingCall(false);
      }
    },
    [leaveCallInternal, pollIncoming, showToast]
  );

  const joinCall = useCallback(
    async (callId, { videoMuted = false } = {}) => {
      if (!callId) return null;
      setStartingCall(true);
      try {
        if (activeCallRef.current?._id && String(activeCallRef.current._id) !== String(callId)) {
          await leaveCallInternal(activeCallRef.current._id);
        }

        const res = await axios.post(`/calls/${callId}/join`);
        const joined = res.data;
        declinedIdsRef.current.delete(String(callId));
        setInitialVideoMuted(Boolean(videoMuted));
        setMinimized(false);
        setActiveCall(joined);
        setIncomingCalls((prev) => prev.filter((c) => String(c._id) !== String(callId)));
        pollIncoming();
        return joined;
      } catch (err) {
        console.error('[CallContext] Join call error:', err);
        showToast(err.message || 'Failed to join call', 'error');
        pollIncoming();
        return null;
      } finally {
        setStartingCall(false);
      }
    },
    [leaveCallInternal, pollIncoming, showToast]
  );

  const declineCall = useCallback(
    async (callId) => {
      if (!callId) return;
      declinedIdsRef.current.add(String(callId));
      setIncomingCalls((prev) => prev.filter((c) => String(c._id) !== String(callId)));
      try {
        await axios.post(`/calls/${callId}/decline`);
      } catch (err) {
        console.error('[CallContext] Decline call error:', err);
      } finally {
        pollIncoming();
      }
    },
    [pollIncoming]
  );

  const leaveCall = useCallback(
    async (callId) => {
      const targetId = callId || activeCallRef.current?._id;
      setActiveCall(null);
      setMinimized(false);
      if (targetId) {
        await leaveCallInternal(targetId);
      }
      pollIncoming();
    },
    [leaveCallInternal, pollIncoming]
  );

  const endCallForAll = useCallback(
    async (callId) => {
      const targetId = callId || activeCallRef.current?._id;
      setActiveCall(null);
      setMinimized(false);
      if (!targetId) return;
      try {
        await axios.post(`/calls/${targetId}/end`);
        showToast('Call ended for everyone.', 'info');
      } catch (err) {
        console.error('[CallContext] End call error:', err);
        showToast(err.message || 'Failed to end call', 'error');
      } finally {
        pollIncoming();
      }
    },
    [pollIncoming, showToast]
  );

  const inviteUserToCall = useCallback(async (callId, userId) => {
    const res = await axios.post(`/calls/${callId}/invite`, { userId });
    if (res.data?._id && String(activeCallRef.current?._id) === String(res.data._id)) {
      setActiveCall(res.data);
    }
    return res.data;
  }, []);

  const getActiveCallForConversation = useCallback(
    (conversationId) => {
      if (!conversationId) return null;
      return (
        activeConversationCalls.find(
          (c) => String(c.conversation) === String(conversationId)
        ) || null
      );
    },
    [activeConversationCalls]
  );

  const value = {
    activeCall,
    incomingCalls,
    activeConversationCalls,
    minimized,
    setMinimized,
    startingCall,
    currentUser,
    startCall,
    joinCall,
    declineCall,
    leaveCall,
    endCallForAll,
    inviteUserToCall,
    getActiveCallForConversation,
    refreshCallState: pollIncoming
  };

  const callerUser = topIncomingCall?.host || {};
  const callerName =
    `${callerUser.firstName || ''} ${callerUser.lastName || ''}`.trim() || 'Colleague';

  return (
    <CallContext.Provider value={value}>
      {children}

      {/* Global Incoming Call Popup (Microsoft Teams style) */}
      <Dialog
        open={Boolean(topIncomingCall)}
        onClose={(_, reason) => {
          if (reason === 'backdropClick' || reason === 'escapeKeyDown') return;
        }}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            bgcolor: '#1f2229',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.1)'
          }
        }}
      >
        {topIncomingCall && (
          <DialogContent sx={{ textAlign: 'center', py: 3.5, px: 3, position: 'relative' }}>
            <Tooltip title={ringtoneMuted ? 'Unmute ringtone' : 'Mute ringtone'}>
              <IconButton
                size="small"
                onClick={() => setRingtoneMuted((m) => !m)}
                sx={{ position: 'absolute', top: 10, right: 10, color: '#cbd5e1' }}
              >
                {ringtoneMuted ? <VolumeOff fontSize="small" /> : <VolumeUp fontSize="small" />}
              </IconButton>
            </Tooltip>

            <Avatar
              sx={{
                width: 72,
                height: 72,
                mx: 'auto',
                mb: 2,
                bgcolor: topIncomingCall.isGroupCall ? 'secondary.main' : 'primary.main',
                fontSize: '1.75rem',
                boxShadow: '0 0 0 8px rgba(102,126,234,0.22)',
                animation: 'incomingPulse 1.6s infinite'
              }}
            >
              {topIncomingCall.isGroupCall ? (
                <Group fontSize="large" />
              ) : (
                callerName.charAt(0).toUpperCase()
              )}
            </Avatar>

            <Chip
              size="small"
              icon={
                topIncomingCall.callType === 'video' ? (
                  <Videocam sx={{ fontSize: '15px !important', color: '#93c5fd !important' }} />
                ) : (
                  <Call sx={{ fontSize: '15px !important', color: '#86efac !important' }} />
                )
              }
              label={`Incoming ${topIncomingCall.callType === 'video' ? 'video' : 'audio'} call`}
              sx={{
                mb: 1.5,
                bgcolor: 'rgba(255,255,255,0.08)',
                color: '#e2e8f0',
                fontSize: '0.75rem'
              }}
            />

            <Typography variant="h6" fontWeight={700} gutterBottom>
              {topIncomingCall.isGroupCall ? topIncomingCall.title || 'Group Call' : callerName}
            </Typography>

            <Typography variant="body2" sx={{ color: '#cbd5e1', mb: 0.5 }}>
              {topIncomingCall.isGroupCall
                ? `${callerName} invited you to join`
                : callerUser.email || ''}
            </Typography>

            {(callerUser.role || callerUser.department?.code) && (
              <Typography variant="caption" sx={{ color: '#94a3b8', display: 'block', mb: 2.5 }}>
                {callerUser.role || ''}
                {callerUser.department?.code ? ` • ${callerUser.department.code}` : ''}
              </Typography>
            )}

            {incomingCalls.length > 1 && (
              <Typography variant="caption" sx={{ color: '#93c5fd', display: 'block', mb: 2 }}>
                +{incomingCalls.length - 1} more incoming call
                {incomingCalls.length - 1 > 1 ? 's' : ''}
              </Typography>
            )}

            <Stack direction="row" spacing={1.5} justifyContent="center" flexWrap="wrap" useFlexGap>
              <Button
                variant="contained"
                color="error"
                startIcon={<CallEnd />}
                onClick={() => declineCall(topIncomingCall._id)}
                sx={{ borderRadius: 5, px: 2.25 }}
              >
                Decline
              </Button>

              <Button
                variant="contained"
                color="success"
                startIcon={<Call />}
                disabled={startingCall}
                onClick={() => joinCall(topIncomingCall._id, { videoMuted: true })}
                sx={{ borderRadius: 5, px: 2.25 }}
              >
                Audio
              </Button>

              {topIncomingCall.callType === 'video' && (
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<Videocam />}
                  disabled={startingCall}
                  onClick={() => joinCall(topIncomingCall._id, { videoMuted: false })}
                  sx={{ borderRadius: 5, px: 2.25 }}
                >
                  Video
                </Button>
              )}
            </Stack>

            <style>
              {`
                @keyframes incomingPulse {
                  0% { box-shadow: 0 0 0 0 rgba(102,126,234,0.45); }
                  70% { box-shadow: 0 0 0 16px rgba(102,126,234,0); }
                  100% { box-shadow: 0 0 0 0 rgba(102,126,234,0); }
                }
              `}
            </style>
          </DialogContent>
        )}
      </Dialog>

      {/* Active Embedded Call Room (persists across route changes) */}
      {isAuthenticated && activeCall && (
        <CallRoomDialog
          call={activeCall}
          currentUser={currentUser}
          currentUserId={currentUserId}
          initialVideoMuted={initialVideoMuted}
          minimized={minimized}
          onToggleMinimize={() => setMinimized((m) => !m)}
          onLeave={leaveCall}
          onEndForAll={endCallForAll}
          onInviteUser={inviteUserToCall}
        />
      )}

      {/* Global Call Status Toast */}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3500}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {toast ? (
          <Alert severity={toast.severity} onClose={() => setToast(null)} variant="filled">
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </CallContext.Provider>
  );
}

export default CallContext;