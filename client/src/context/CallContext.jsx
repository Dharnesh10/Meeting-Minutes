// client/src/context/CallContext.jsx
import React, { createContext, useContext, useState, useCallback } from 'react';
import API_CONFIG from '../config/api';

const CallContext = createContext(null);

export function CallProvider({ children }) {
  const [activeCall, setActiveCall] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const startCall = useCallback(
    async ({ roomId, roomType = 'meeting', title = 'Call', audioOnly = false, isOwner = false }) => {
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
          body: JSON.stringify({ roomId, roomType, audioOnly, isOwner })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.message || 'Unable to start call');
        }

        const session = {
          provider: 'daily',
          roomId,
          roomType,
          roomName: data.roomName,
          title,
          url: data.url,
          token: data.token,
          audioOnly: Boolean(audioOnly)
        };
        setActiveCall(session);
        return session;
      } catch (err) {
        setError(err.message || 'Unable to start call');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const endCall = useCallback(async ({ deleteRoomOnServer = false } = {}) => {
    const current = activeCall;
    setActiveCall(null);
    setError('');

    if (deleteRoomOnServer && current?.roomName) {
      try {
        const token = localStorage.getItem('token');
        await fetch(`${API_CONFIG.baseURL}/calls/rooms/${encodeURIComponent(current.roomName)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch {
        // Ignore cleanup errors on leave
      }
    }
  }, [activeCall]);

  return (
    <CallContext.Provider
      value={{
        activeCall,
        loading,
        error,
        startCall,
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