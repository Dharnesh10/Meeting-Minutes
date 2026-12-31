// client/src/components/CallRoomDialog.jsx
import React, { useEffect, useRef, useState } from 'react';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import '@livekit/components-styles';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Stack,
  Typography,
  Chip,
  Alert,
  Box,
  Tooltip
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  Close,
  VideocamOutlined,
  MicNoneOutlined,
  FiberManualRecord,
  RecordVoiceOverOutlined
} from '@mui/icons-material';
import API_CONFIG from '../config/api';
import { useCall } from '../context/CallContext';

export default function CallRoomDialog() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { activeCall, leaveCall, error, clearError } = useCall();
  const [callError, setCallError] = useState('');
  const [sttActive, setSttActive] = useState(false);
  const [sttEnabled, setSttEnabled] = useState(true);
  const [lastTranscriptLine, setLastTranscriptLine] = useState('');
  const recognitionRef = useRef(null);

  const open = Boolean(activeCall?.url && activeCall?.token);
  const isMeetingCall = Boolean(open && activeCall?.roomType === 'meeting' && activeCall?.roomId);

  // Live Speech-to-Text capture for scheduled online meetings
  useEffect(() => {
    if (!isMeetingCall || !sttEnabled) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      setSttActive(false);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSttActive(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-IN';
    recognitionRef.current = recognition;

    const sendTranscriptPoint = async (spokenText) => {
      const cleaned = String(spokenText || '').trim();
      if (!cleaned) return;
      setLastTranscriptLine(cleaned);

      try {
        const token = localStorage.getItem('token');
        await fetch(`${API_CONFIG.baseURL}/minutes/${activeCall.roomId}/transcript`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            text: cleaned,
            speakerName: activeCall.userName || 'Participant',
            speakerIdentity: activeCall.userId || '',
            isFinal: true
          })
        });
      } catch {
        // Ignore transient network errors during live transcription
      }
    };

    recognition.onstart = () => setSttActive(true);
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal && result[0]?.transcript) {
          sendTranscriptPoint(result[0].transcript);
        }
      }
    };
    recognition.onerror = () => {
      setSttActive(false);
    };
    recognition.onend = () => {
      setSttActive(false);
      if (recognitionRef.current === recognition && open && sttEnabled) {
        try {
          recognition.start();
        } catch {
          // ignore restart collision
        }
      }
    };

    try {
      recognition.start();
    } catch {
      // ignore if already started
    }

    return () => {
      recognitionRef.current = null;
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      setSttActive(false);
    };
  }, [isMeetingCall, sttEnabled, open, activeCall?.roomId, activeCall?.userId, activeCall?.userName]);

  // Attendance heartbeat for every participant inside an online meeting LiveKit call
  useEffect(() => {
    if (!isMeetingCall) return;
    const token = localStorage.getItem('token');
    if (!token) return;

    const sendHeartbeat = () => {
      fetch(`${API_CONFIG.baseURL}/attendance/${activeCall.roomId}/heartbeat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      }).catch(() => {});
    };

    sendHeartbeat();
    const timer = setInterval(sendHeartbeat, 5000);

    return () => {
      clearInterval(timer);
      fetch(`${API_CONFIG.baseURL}/attendance/${activeCall.roomId}/leave`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true
      }).catch(() => {});
    };
  }, [isMeetingCall, activeCall?.roomId]);

  const handleClose = async () => {
    setCallError('');
    setLastTranscriptLine('');
    clearError?.();
    await leaveCall();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        variant: 'outlined',
        elevation: 0,
        sx: {
          borderRadius: 2.5,
          overflow: 'hidden',
          bgcolor: 'background.paper',
          borderColor: 'divider'
        }
      }}
    >
      <DialogTitle
        component="div"
        sx={{
          px: 2.25,
          py: 1.35,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5
        }}
      >
        <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              color: 'primary.main',
              flexShrink: 0
            }}
          >
            {activeCall?.audioOnly ? (
              <MicNoneOutlined sx={{ fontSize: 18 }} />
            ) : (
              <VideocamOutlined sx={{ fontSize: 18 }} />
            )}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, lineHeight: 1.2 }} noWrap>
              {activeCall?.title || 'Call Room'}
            </Typography>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.25 }} flexWrap="wrap">
              <Chip
                size="small"
                variant="outlined"
                label={activeCall?.audioOnly ? 'Audio Call' : 'Video & Screen Share'}
                sx={{ height: 19, fontSize: '0.64rem', fontWeight: 600 }}
              />
              {isMeetingCall && (
                <Tooltip title="Toggle live speech-to-text capture for this meeting">
                  <Chip
                    size="small"
                    clickable
                    onClick={() => setSttEnabled((prev) => !prev)}
                    icon={
                      sttActive ? (
                        <FiberManualRecord sx={{ fontSize: '8px !important', color: 'error.main' }} />
                      ) : (
                        <RecordVoiceOverOutlined sx={{ fontSize: '12px !important' }} />
                      )
                    }
                    label={sttEnabled ? (sttActive ? 'STT Recording' : 'STT Ready') : 'STT Paused'}
                    color={sttEnabled ? (sttActive ? 'error' : 'primary') : 'default'}
                    variant="outlined"
                    sx={{ height: 19, fontSize: '0.64rem', fontWeight: 600 }}
                  />
                </Tooltip>
              )}
              {activeCall?.roomName && (
                <Typography variant="caption" color="text.secondary" noWrap>
                  {activeCall.roomName}
                </Typography>
              )}
            </Stack>
          </Box>
        </Stack>

        <IconButton
          size="small"
          onClick={handleClose}
          sx={{
            width: 32,
            height: 32,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1.5,
            bgcolor: 'background.paper'
          }}
        >
          <Close sx={{ fontSize: 17 }} />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 1.75 }}>
        {(callError || error) && (
          <Alert
            severity="error"
            sx={{ mb: 1.5, borderRadius: 1.5, fontSize: '0.8rem' }}
            onClose={() => {
              setCallError('');
              clearError?.();
            }}
          >
            {callError || error}
          </Alert>
        )}

        {isMeetingCall && lastTranscriptLine && (
          <Box
            sx={{
              mb: 1.25,
              px: 1.5,
              py: 0.75,
              borderRadius: 1.5,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.primary.main, isDark ? 0.08 : 0.03)
            }}
          >
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              <strong>Live Caption Saved:</strong> {lastTranscriptLine}
            </Typography>
          </Box>
        )}

        <Box
          data-lk-theme="default"
          sx={{
            width: '100%',
            height: { xs: 440, sm: 540, md: 620 },
            borderRadius: 2,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: '#111'
          }}
        >
          {open && (
            <LiveKitRoom
              serverUrl={activeCall.url}
              token={activeCall.token}
              connect={true}
              audio={true}
              video={!activeCall.audioOnly}
              onDisconnected={handleClose}
              onError={(err) => setCallError(err?.message || 'Unable to connect to call room.')}
              style={{ height: '100%', width: '100%' }}
            >
              <VideoConference />
            </LiveKitRoom>
          )}
        </Box>
      </DialogContent>
    </Dialog>
  );
}