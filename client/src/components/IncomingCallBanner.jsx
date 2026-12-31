// client/src/components/IncomingCallBanner.jsx
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  DialogContent,
  Stack,
  Typography,
  Avatar,
  Button,
  Chip,
  Box
} from '@mui/material';
import { Call, CallEnd, Videocam, GroupsOutlined } from '@mui/icons-material';
import API_CONFIG from '../config/api';
import { useCall } from '../context/CallContext';

function playRingTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // Browser autoplay policy may block until user interacts with page
  }
}

function getDismissKey(call) {
  return String(call?.callSessionId || call?.roomName || '');
}

export default function IncomingCallBanner() {
  const navigate = useNavigate();
  const { activeCall, startCall } = useCall();
  const [incoming, setIncoming] = useState(null);
  const dismissedIdsRef = useRef(new Set());
  const ringIntervalRef = useRef(null);

  useEffect(() => {
    const poll = async () => {
      const token = localStorage.getItem('token');
      if (!token || activeCall?.token) {
        setIncoming(null);
        return;
      }

      try {
        const res = await fetch(`${API_CONFIG.baseURL}/calls/incoming`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        const call = data?.call;
        const key = getDismissKey(call);

        if (call && key && !dismissedIdsRef.current.has(key)) {
          setIncoming(call);
        } else {
          setIncoming(null);
        }
      } catch {
        // Ignore transient network errors while polling
      }
    };

    poll();
    const timer = setInterval(poll, 2500);
    return () => clearInterval(timer);
  }, [activeCall?.token]);

  useEffect(() => {
    if (!incoming) {
      if (ringIntervalRef.current) {
        clearInterval(ringIntervalRef.current);
        ringIntervalRef.current = null;
      }
      return;
    }

    playRingTone();
    ringIntervalRef.current = setInterval(playRingTone, 2400);

    return () => {
      if (ringIntervalRef.current) {
        clearInterval(ringIntervalRef.current);
        ringIntervalRef.current = null;
      }
    };
  }, [incoming]);

  const handleAccept = async () => {
    if (!incoming) return;
    const call = incoming;
    const key = getDismissKey(call);
    if (key) dismissedIdsRef.current.add(key);
    setIncoming(null);

    const isMeeting = call.roomType === 'meeting' || Boolean(call.meetingId);
    const targetRoomId = isMeeting ? (call.meetingId || call.roomId) : call.roomId;

    await startCall({
      roomId: targetRoomId,
      roomType: isMeeting ? 'meeting' : 'chat',
      title: call.title || call.callerName || (isMeeting ? 'Online Meeting' : 'Call'),
      audioOnly: call.callType === 'audio',
      joiningOnly: true
    });

    if (isMeeting && targetRoomId) {
      navigate(`/meeting-details?id=${targetRoomId}`);
    }
  };

  const handleDecline = async () => {
    if (!incoming) return;
    const call = incoming;
    const key = getDismissKey(call);
    if (key) dismissedIdsRef.current.add(key);
    setIncoming(null);

    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_CONFIG.baseURL}/calls/decline`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          callSessionId: call.callSessionId,
          roomName: call.roomName
        })
      });
    } catch {
      // Ignore network errors on decline
    }
  };

  const isMeetingCall = incoming?.roomType === 'meeting' || Boolean(incoming?.meetingId);

  return (
    <Dialog open={Boolean(incoming)} maxWidth="xs" fullWidth>
      <DialogContent sx={{ textAlign: 'center', py: 3.5 }}>
        <Avatar
          sx={{
            width: 64,
            height: 64,
            mx: 'auto',
            mb: 1.5,
            bgcolor: isMeetingCall ? 'primary.main' : 'success.main',
            fontSize: '1.5rem'
          }}
        >
          {isMeetingCall ? (
            <GroupsOutlined sx={{ fontSize: 32 }} />
          ) : (
            incoming?.callerName?.[0]?.toUpperCase() || 'C'
          )}
        </Avatar>

        {isMeetingCall && (
          <Chip
            size="small"
            color="primary"
            variant="outlined"
            label="Online Meeting Started"
            sx={{ mb: 1, height: 22, fontSize: '0.68rem', fontWeight: 600 }}
          />
        )}

        <Typography variant="h6" fontWeight={700}>
          {isMeetingCall ? incoming?.title || 'Online Meeting' : incoming?.callerName || 'Incoming Call'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {isMeetingCall
            ? `${incoming?.callerName || 'Host'} started the meeting. Join now to participate.`
            : `Incoming ${incoming?.callType === 'audio' ? 'audio' : 'video'} call${
                incoming?.isGroup && incoming?.title ? ` in ${incoming.title}` : ''
              }...`}
        </Typography>

        <Stack direction="row" spacing={2} justifyContent="center">
          <Button
            variant="contained"
            color="error"
            startIcon={<CallEnd />}
            onClick={handleDecline}
            sx={{ borderRadius: 5, px: 3 }}
          >
            Decline
          </Button>
          <Button
            variant="contained"
            color="success"
            startIcon={incoming?.callType === 'audio' ? <Call /> : <Videocam />}
            onClick={handleAccept}
            sx={{ borderRadius: 5, px: 3 }}
          >
            {isMeetingCall ? 'Join Meet' : 'Accept'}
          </Button>
        </Stack>
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="caption" color="text.secondary">
            Make sure browser sound is allowed to hear the ring.
          </Typography>
        </Box>
      </DialogContent>
    </Dialog>
  );
}