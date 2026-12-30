// client/src/components/CallRoomDialog.jsx
import React, { useState } from 'react';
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
  Box
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { Close, VideocamOutlined, MicNoneOutlined } from '@mui/icons-material';
import { useCall } from '../context/CallContext';

export default function CallRoomDialog() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { activeCall, leaveCall, error, clearError } = useCall();
  const [callError, setCallError] = useState('');

  const open = Boolean(activeCall?.url && activeCall?.token);

  const handleClose = async () => {
    setCallError('');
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
          data-lk-theme="default"
          sx={{
            width: '100%',
            height: { xs: 460, sm: 580, md: 660 },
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