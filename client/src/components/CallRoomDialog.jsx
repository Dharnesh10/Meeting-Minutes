// client/src/components/CallRoomDialog.jsx
import React, { useEffect, useRef, useState } from 'react';
import DailyIframe from '@daily-co/daily-js';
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
  CircularProgress
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { Close, VideocamOutlined, MicNoneOutlined } from '@mui/icons-material';
import { useCall } from '../context/CallContext';

export default function CallRoomDialog() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { activeCall, endCall, error, clearError } = useCall();

  // State-backed ref so the effect re-runs as soon as the Dialog portal attaches the DOM node
  const [containerEl, setContainerEl] = useState(null);
  const callFrameRef = useRef(null);
  const [callError, setCallError] = useState('');
  const [joining, setJoining] = useState(false);

  const open = Boolean(activeCall?.url && activeCall?.token);

  useEffect(() => {
    if (!open || !containerEl) return;

    let cancelled = false;
    setCallError('');
    setJoining(true);

    // Ensure any stale iframe from a previous call or StrictMode pass is cleared
    if (callFrameRef.current) {
      try {
        callFrameRef.current.destroy();
      } catch {
        // Ignore cleanup errors
      }
      callFrameRef.current = null;
    }
    containerEl.innerHTML = '';

    let callFrame;
    try {
      callFrame = DailyIframe.createFrame(containerEl, {
        showLeaveButton: true,
        showFullscreenButton: true,
        iframeStyle: {
          width: '100%',
          height: '100%',
          border: '0',
          borderRadius: '8px'
        }
      });
      callFrameRef.current = callFrame;
    } catch (err) {
      setJoining(false);
      setCallError(err?.message || 'Unable to initialize the video frame.');
      return;
    }

    const handleJoined = () => {
      if (!cancelled) setJoining(false);
    };

    const handleLeftMeeting = () => {
      if (!cancelled) {
        setJoining(false);
        endCall();
      }
    };

    const handleError = (ev) => {
      if (!cancelled) {
        setJoining(false);
        setCallError(ev?.errorMsg || ev?.error?.msg || 'Unable to connect to the call room.');
      }
    };

    callFrame.on('joined-meeting', handleJoined);
    callFrame.on('left-meeting', handleLeftMeeting);
    callFrame.on('error', handleError);

    callFrame
      .join({
        url: activeCall.url,
        token: activeCall.token,
        startVideoOff: Boolean(activeCall.audioOnly)
      })
      .then(() => {
        if (!cancelled) setJoining(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setJoining(false);
          setCallError(err?.message || 'Failed to join Daily call room.');
        }
      });

    return () => {
      cancelled = true;
      if (callFrame) {
        callFrame.off('joined-meeting', handleJoined);
        callFrame.off('left-meeting', handleLeftMeeting);
        callFrame.off('error', handleError);
        callFrame.destroy().catch(() => {});
      }
      if (callFrameRef.current === callFrame) {
        callFrameRef.current = null;
      }
    };
  }, [open, containerEl, activeCall?.url, activeCall?.token, activeCall?.audioOnly, endCall]);

  const handleClose = () => {
    setCallError('');
    setJoining(false);
    clearError?.();
    if (callFrameRef.current) {
      callFrameRef.current.leave().catch(() => {});
      callFrameRef.current.destroy().catch(() => {});
      callFrameRef.current = null;
    }
    endCall();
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
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.25 }}>
              <Chip
                size="small"
                variant="outlined"
                label={activeCall?.audioOnly ? 'Audio Call' : 'Video & Screen Share'}
                sx={{ height: 19, fontSize: '0.64rem', fontWeight: 600 }}
              />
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

        <Box
          sx={{
            position: 'relative',
            width: '100%',
            height: { xs: 420, sm: 540, md: 620 },
            borderRadius: 2,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.default'
          }}
        >
          {joining && !callError && (
            <Stack
              alignItems="center"
              justifyContent="center"
              spacing={1.25}
              sx={{
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                bgcolor: 'background.default'
              }}
            >
              <CircularProgress size={26} />
              <Typography variant="caption" color="text.secondary">
                Connecting to call room...
              </Typography>
            </Stack>
          )}

          <Box
            ref={setContainerEl}
            sx={{
              width: '100%',
              height: '100%'
            }}
          />
        </Box>
      </DialogContent>
    </Dialog>
  );
}