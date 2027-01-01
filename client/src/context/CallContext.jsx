// client/src/context/CallContext.jsx
import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import API_CONFIG from '../config/api';

const CallContext = createContext(null);

async function syncCallPresence(inCall) {
  try {
    const token = localStorage.getItem('token');
    if (!token) return;
    const res = await fetch(`${API_CONFIG.baseURL}/users/me/presence`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ inCall })
    });
    if (res.ok) {
      const data = await res.json();
      window.dispatchEvent(new CustomEvent('presence:updated', { detail: data }));
    }
  } catch {
    // Ignore presence sync errors
  }
}

export function CallProvider({ children }) {
  const [activeCall, setActiveCall] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const activeCallRef = useRef(null);

  const setCallState = useCallback((next) => {
    activeCallRef.current = next;
    setActiveCall(next);
  }, []);

  const startCall = useCallback(
    async ({
      roomId,
      roomType = 'meeting',
      title = 'Call',
      audioOnly = false,
      isOwner = false,
      joiningOnly = false
    }) => {
      setLoading(true);
      setError('');
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_CONFIG.baseURL}/calls/token`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ roomId, roomType, audioOnly, isOwner, joiningOnly })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Unable to start call');
        }

        const session = {
          provider: 'livekit',
          roomId,
          roomType,
          roomName: data.roomName,
          callSessionId: data.callSessionId || null,
          url: data.url,
          token: data.token,
          userName: data.userName,
          userId: data.userId,
          title,
          audioOnly: Boolean(audioOnly)
        };
        setCallState(session);
        await syncCallPresence(true);
        return session;
      } catch (err) {
        setError(err.message || 'Unable to start call');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [setCallState]
  );

  const leaveCall = useCallback(async () => {
    const current = activeCallRef.current;
    setCallState(null);
    setError('');
    await syncCallPresence(false);

    if (current?.roomType === 'chat' && (current?.callSessionId || current?.roomName)) {
      try {
        const token = localStorage.getItem('token');
        await fetch(`${API_CONFIG.baseURL}/calls/leave`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            roomId: current.roomId,
            roomName: current.roomName,
            callSessionId: current.callSessionId
          })
        });
      } catch {
        // Ignore cleanup errors on disconnect
      }
    }
  }, [setCallState]);

  const endCall = useCallback(
    async ({ markEndedOnServer = false } = {}) => {
      const current = activeCallRef.current;
      setCallState(null);
      setError('');
      await syncCallPresence(false);

      if (markEndedOnServer && (current?.callSessionId || current?.roomName)) {
        try {
          const token = localStorage.getItem('token');
          await fetch(`${API_CONFIG.baseURL}/calls/end`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              roomId: current.roomType === 'chat' ? current.roomId : undefined,
              roomName: current.roomName,
              callSessionId: current.callSessionId
            })
          });
        } catch {
          // Ignore cleanup errors on disconnect
        }
      }
    },
    [setCallState]
  );

  return (
    <CallContext.Provider
      value={{
        activeCall,
        loading,
        error,
        startCall,
        leaveCall,
        endCall,
        clearError: () => setError('')
      }}
    >
      {children}
    </CallContext.Provider>
  );
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used inside CallProvider');
  }
  return ctx;
}