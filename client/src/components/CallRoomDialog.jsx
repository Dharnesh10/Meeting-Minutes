// import React, { useState, useEffect, useRef, useCallback } from 'react';
// import axios from '../config/axios';
// import {
//   Box,
//   Typography,
//   IconButton,
//   Button,
//   Stack,
//   Avatar,
//   Chip,
//   TextField,
//   InputAdornment,
//   List,
//   ListItem,
//   ListItemAvatar,
//   ListItemText,
//   ListItemButton,
//   Paper,
//   Tooltip,
//   CircularProgress,
//   Alert,
//   Divider,
//   Badge
// } from '@mui/material';
// import {
//   Mic,
//   MicOff,
//   Videocam,
//   VideocamOff,
//   ScreenShare,
//   StopScreenShare,
//   CallEnd,
//   PersonAdd,
//   People,
//   PanTool,
//   GridView,
//   Chat,
//   OpenInNew,
//   Close,
//   Search,
//   Check,
//   Refresh,
//   Remove,
//   OpenInFull,
//   Group,
//   FiberManualRecord
// } from '@mui/icons-material';

// const DEFAULT_JITSI_DOMAIN = (import.meta.env.VITE_JITSI_DOMAIN || 'meet.jit.si')
//   .replace(/^https?:\/\//i, '')
//   .replace(/\/+$/, '');

// function loadJitsiExternalApi(domain) {
//   return new Promise((resolve, reject) => {
//     if (window.JitsiMeetExternalAPI) {
//       resolve(window.JitsiMeetExternalAPI);
//       return;
//     }

//     const scriptUrl = `https://${domain}/external_api.js`;
//     const existing = document.querySelector(`script[data-jitsi-domain="${domain}"]`);

//     if (existing) {
//       if (existing.dataset.loaded === 'true' && window.JitsiMeetExternalAPI) {
//         resolve(window.JitsiMeetExternalAPI);
//         return;
//       }
//       if (existing.dataset.failed === 'true') {
//         existing.remove();
//       } else {
//         existing.addEventListener('load', () => resolve(window.JitsiMeetExternalAPI), { once: true });
//         existing.addEventListener(
//           'error',
//           () => reject(new Error(`Could not load meeting SDK from ${domain}`)),
//           { once: true }
//         );
//         return;
//       }
//     }

//     const script = document.createElement('script');
//     script.src = scriptUrl;
//     script.async = true;
//     script.dataset.jitsiDomain = domain;

//     script.onload = () => {
//       script.dataset.loaded = 'true';
//       if (window.JitsiMeetExternalAPI) {
//         resolve(window.JitsiMeetExternalAPI);
//       } else {
//         reject(new Error('Meeting SDK loaded but JitsiMeetExternalAPI is unavailable'));
//       }
//     };

//     script.onerror = () => {
//       script.dataset.failed = 'true';
//       script.remove();
//       reject(new Error(`Failed to load meeting SDK from ${domain}`));
//     };

//     document.body.appendChild(script);
//   });
// }

// function formatDuration(totalSeconds = 0) {
//   const hrs = Math.floor(totalSeconds / 3600);
//   const mins = Math.floor((totalSeconds % 3600) / 60);
//   const secs = totalSeconds % 60;
//   if (hrs > 0) {
//     return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
//   }
//   return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
// }

// function getParticipantStatusMeta(status) {
//   switch (status) {
//     case 'joined':
//       return { label: 'Joined', color: 'success' };
//     case 'ringing':
//       return { label: 'Ringing...', color: 'warning' };
//     case 'invited':
//       return { label: 'Invited', color: 'info' };
//     case 'declined':
//       return { label: 'Declined', color: 'error' };
//     case 'left':
//       return { label: 'Left', color: 'default' };
//     default:
//       return { label: status || 'Unknown', color: 'default' };
//   }
// }

// export default function CallRoomDialog({
//   call,
//   currentUser,
//   currentUserId,
//   initialVideoMuted = false,
//   minimized = false,
//   onToggleMinimize,
//   onLeave,
//   onEndForAll,
//   onInviteUser
// }) {
//   const jitsiDomain = DEFAULT_JITSI_DOMAIN;

//   // SDK & media states
//   const [sdkState, setSdkState] = useState('loading'); // 'loading' | 'ready' | 'error'
//   const [sdkError, setSdkError] = useState('');
//   const [audioMuted, setAudioMuted] = useState(false);
//   const [videoMuted, setVideoMuted] = useState(initialVideoMuted || call?.callType === 'audio');
//   const [screenSharing, setScreenSharing] = useState(false);
//   const [handRaised, setHandRaised] = useState(false);
//   const [tileView, setTileView] = useState(false);
//   const [elapsedSeconds, setElapsedSeconds] = useState(0);
//   const [actionBusy, setActionBusy] = useState(false);

//   // People / invite side panel state
//   const [peopleOpen, setPeopleOpen] = useState(false);
//   const [searchQuery, setSearchQuery] = useState('');
//   const [searchResults, setSearchResults] = useState([]);
//   const [searching, setSearching] = useState(false);
//   const [inviteFeedback, setInviteFeedback] = useState(null); // { severity, text }
//   const [invitingIds, setInvitingIds] = useState({});

//   const jitsiContainerRef = useRef(null);
//   const apiRef = useRef(null);
//   const localParticipantIdRef = useRef('');
//   const hasExitedRef = useRef(false);
//   const currentUserRef = useRef(currentUser);
//   const initialVideoMutedRef = useRef(initialVideoMuted || call?.callType === 'audio');
//   const onLeaveRef = useRef(onLeave);

//   useEffect(() => {
//     currentUserRef.current = currentUser;
//   }, [currentUser]);

//   useEffect(() => {
//     onLeaveRef.current = onLeave;
//   }, [onLeave]);

//   // Reset per-call local states when a new call session opens
//   useEffect(() => {
//     hasExitedRef.current = false;
//     initialVideoMutedRef.current = initialVideoMuted || call?.callType === 'audio';
//     setAudioMuted(false);
//     setVideoMuted(initialVideoMutedRef.current);
//     setScreenSharing(false);
//     setHandRaised(false);
//     setTileView(false);
//     setInviteFeedback(null);
//     setSearchQuery('');
//     setPeopleOpen(false);
//   }, [call?._id, initialVideoMuted, call?.callType]);

//   // Live meeting timer
//   useEffect(() => {
//     if (!call?.startedAt) {
//       setElapsedSeconds(0);
//       return;
//     }
//     const startMs = new Date(call.startedAt).getTime();
//     const updateTimer = () => {
//       const diff = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
//       setElapsedSeconds(diff);
//     };
//     updateTimer();
//     const timer = setInterval(updateTimer, 1000);
//     return () => clearInterval(timer);
//   }, [call?.startedAt]);

//   // Initialize Jitsi Meet External API once per call room
//   useEffect(() => {
//     if (!call?._id || !call?.roomName) return;

//     let cancelled = false;
//     setSdkState('loading');
//     setSdkError('');

//     loadJitsiExternalApi(jitsiDomain)
//       .then((JitsiMeetExternalAPI) => {
//         if (cancelled || !jitsiContainerRef.current) return;

//         jitsiContainerRef.current.innerHTML = '';

//         const user = currentUserRef.current;
//         const displayName = user
//           ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Participant'
//           : 'Participant';
//         const email = user?.email || '';

//         const api = new JitsiMeetExternalAPI(jitsiDomain, {
//           roomName: call.roomName,
//           width: '100%',
//           height: '100%',
//           parentNode: jitsiContainerRef.current,
//           userInfo: {
//             displayName,
//             email
//           },
//           configOverwrite: {
//             startWithAudioMuted: false,
//             startWithVideoMuted: initialVideoMutedRef.current,
//             prejoinPageEnabled: false,
//             disableDeepLinking: true,
//             enableWelcomePage: false,
//             enableClosePage: false,
//             disableInviteFunctions: true,
//             toolbarButtons: ['settings', 'select-background', 'fullscreen', 'tileview', 'chat']
//           },
//           interfaceConfigOverwrite: {
//             SHOW_JITSI_WATERMARK: false,
//             SHOW_WATERMARK_FOR_GUESTS: false,
//             DISABLE_JOIN_LEAVE_NOTIFICATIONS: false
//           }
//         });

//         // Ensure iframe always allows camera, mic, and screen capture
//         const iframe = api.getIFrame?.();
//         if (iframe) {
//           iframe.setAttribute(
//             'allow',
//             'camera; microphone; display-capture; fullscreen; autoplay; clipboard-write; speaker-selection'
//           );
//           iframe.style.border = '0';
//           iframe.style.width = '100%';
//           iframe.style.height = '100%';
//         }

//         apiRef.current = api;
//         setSdkState('ready');

//         api.addListener('videoConferenceJoined', (event) => {
//           if (event?.id) localParticipantIdRef.current = event.id;
//         });

//         api.addListener('audioMuteStatusChanged', ({ muted }) => {
//           setAudioMuted(Boolean(muted));
//         });

//         api.addListener('videoMuteStatusChanged', ({ muted }) => {
//           setVideoMuted(Boolean(muted));
//         });

//         api.addListener('screenSharingStatusChanged', ({ on }) => {
//           setScreenSharing(Boolean(on));
//         });

//         api.addListener('tileViewChanged', ({ enabled }) => {
//           setTileView(Boolean(enabled));
//         });

//         api.addListener('raiseHandUpdated', ({ id, handRaised: raisedValue }) => {
//           if (!localParticipantIdRef.current || id === localParticipantIdRef.current) {
//             setHandRaised(Boolean(raisedValue));
//           }
//         });

//         const handleRemoteExit = () => {
//           if (cancelled || hasExitedRef.current) return;
//           hasExitedRef.current = true;
//           onLeaveRef.current?.(call._id);
//         };

//         api.addListener('videoConferenceLeft', handleRemoteExit);
//         api.addListener('readyToClose', handleRemoteExit);
//       })
//       .catch((err) => {
//         if (cancelled) return;
//         console.error('[CallRoomDialog] Jitsi load error:', err);
//         setSdkError(err.message || 'Unable to load the video meeting room.');
//         setSdkState('error');
//       });

//     return () => {
//       cancelled = true;
//       if (apiRef.current) {
//         try {
//           apiRef.current.dispose();
//         } catch (err) {
//           console.error('[CallRoomDialog] Dispose error:', err);
//         }
//         apiRef.current = null;
//       }
//       if (jitsiContainerRef.current) {
//         jitsiContainerRef.current.innerHTML = '';
//       }
//       localParticipantIdRef.current = '';
//     };
//   }, [call?._id, call?.roomName, jitsiDomain]);

//   // Search signed-up users to invite mid-call
//   useEffect(() => {
//     if (!peopleOpen) return;

//     let cancelled = false;
//     const timer = setTimeout(async () => {
//       setSearching(true);
//       try {
//         const res = await axios.get('/messages/users/search', {
//           params: {
//             query: searchQuery.trim(),
//             includeSelf: 'false'
//           }
//         });
//         if (!cancelled) {
//           setSearchResults(Array.isArray(res.data) ? res.data : []);
//         }
//       } catch (err) {
//         console.error('[CallRoomDialog] Search users error:', err);
//         if (!cancelled) {
//           setInviteFeedback({
//             severity: 'error',
//             text: err.message || 'Failed to search users'
//           });
//         }
//       } finally {
//         if (!cancelled) setSearching(false);
//       }
//     }, 250);

//     return () => {
//       cancelled = true;
//       clearTimeout(timer);
//     };
//   }, [peopleOpen, searchQuery]);

//   const executeJitsiCommand = useCallback((command) => {
//     if (!apiRef.current) return;
//     try {
//       apiRef.current.executeCommand(command);
//     } catch (err) {
//       console.error(`[CallRoomDialog] Command ${command} failed:`, err);
//     }
//   }, []);

//   const disposeMeetingSafely = () => {
//     if (apiRef.current) {
//       try {
//         apiRef.current.dispose();
//       } catch {
//         // Ignore teardown errors
//       }
//       apiRef.current = null;
//     }
//   };

//   const handleLeave = async () => {
//     if (actionBusy || hasExitedRef.current) return;
//     hasExitedRef.current = true;
//     setActionBusy(true);
//     disposeMeetingSafely();
//     try {
//       await onLeave?.(call._id);
//     } finally {
//       setActionBusy(false);
//     }
//   };

//   const handleEndForAll = async () => {
//     if (actionBusy || hasExitedRef.current) return;
//     hasExitedRef.current = true;
//     setActionBusy(true);
//     disposeMeetingSafely();
//     try {
//       await onEndForAll?.(call._id);
//     } finally {
//       setActionBusy(false);
//     }
//   };

//   const handleInviteClick = async (user) => {
//     const uid = String(user._id);
//     if (invitingIds[uid]) return;

//     setInvitingIds((prev) => ({ ...prev, [uid]: true }));
//     setInviteFeedback(null);
//     try {
//       await onInviteUser?.(call._id, user._id);
//       setInviteFeedback({
//         severity: 'success',
//         text: `Calling ${user.firstName} ${user.lastName}...`
//       });
//     } catch (err) {
//       setInviteFeedback({
//         severity: 'error',
//         text: err.message || 'Failed to invite user'
//       });
//     } finally {
//       setInvitingIds((prev) => {
//         const next = { ...prev };
//         delete next[uid];
//         return next;
//       });
//     }
//   };

//   if (!call) return null;

//   const isHost = String(call.host?._id || call.host || '') === String(currentUserId);
//   const participants = call.participants || [];
//   const joinedCount = participants.filter((p) => p.status === 'joined').length;
//   const ringingCount = participants.filter((p) => p.status === 'ringing').length;
//   const directRoomUrl = `https://${jitsiDomain}/${encodeURIComponent(call.roomName)}`;

//   const participantById = new Map();
//   for (const p of participants) {
//     const uid = String(p.user?._id || p.user || '');
//     if (uid) participantById.set(uid, p);
//   }

//   return (
//     <>
//       {/* Main Fullscreen Container (kept mounted when minimized so camera/mic stay live) */}
//       <Box
//         sx={
//           minimized
//             ? {
//                 position: 'fixed',
//                 bottom: 0,
//                 right: 0,
//                 width: 1,
//                 height: 1,
//                 overflow: 'hidden',
//                 opacity: 0,
//                 pointerEvents: 'none',
//                 zIndex: -1
//               }
//             : {
//                 position: 'fixed',
//                 inset: 0,
//                 zIndex: 1400,
//                 display: 'flex',
//                 flexDirection: 'column',
//                 bgcolor: '#14161a',
//                 color: '#f1f5f9'
//               }
//         }
//       >
//         {/* Top Meeting Bar */}
//         <Box
//           sx={{
//             px: { xs: 1.5, sm: 2.5 },
//             py: 1,
//             bgcolor: '#1f2229',
//             borderBottom: '1px solid rgba(255,255,255,0.08)',
//             display: 'flex',
//             alignItems: 'center',
//             justifyContent: 'space-between',
//             gap: 1.5,
//             flexShrink: 0
//           }}
//         >
//           <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
//             <Avatar
//               sx={{
//                 width: 34,
//                 height: 34,
//                 bgcolor: call.isGroupCall ? 'secondary.main' : 'primary.main'
//               }}
//             >
//               {call.isGroupCall ? (
//                 <Group fontSize="small" />
//               ) : (
//                 (call.title || 'C').charAt(0).toUpperCase()
//               )}
//             </Avatar>
//             <Box sx={{ minWidth: 0 }}>
//               <Stack direction="row" spacing={1} alignItems="center">
//                 <Typography variant="subtitle2" fontWeight={700} noWrap sx={{ color: '#fff' }}>
//                   {call.title || 'Meeting Call'}
//                 </Typography>
//                 <Chip
//                   icon={<FiberManualRecord sx={{ fontSize: '10px !important', color: '#4ade80 !important' }} />}
//                   label={formatDuration(elapsedSeconds)}
//                   size="small"
//                   sx={{
//                     height: 20,
//                     fontSize: '0.7rem',
//                     bgcolor: 'rgba(255,255,255,0.08)',
//                     color: '#e2e8f0'
//                   }}
//                 />
//               </Stack>
//               <Typography variant="caption" sx={{ color: '#94a3b8' }} noWrap display="block">
//                 {joinedCount} in call
//                 {ringingCount > 0 ? ` • ${ringingCount} ringing...` : ''}
//                 {screenSharing ? ' • You are presenting' : ''}
//               </Typography>
//             </Box>
//           </Stack>

//           <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
//             <Tooltip title="Open meeting in a new browser tab">
//               <IconButton
//                 size="small"
//                 component="a"
//                 href={directRoomUrl}
//                 target="_blank"
//                 rel="noopener noreferrer"
//                 sx={{ color: '#cbd5e1', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }}
//               >
//                 <OpenInNew fontSize="small" />
//               </IconButton>
//             </Tooltip>
//             {onToggleMinimize && (
//               <Tooltip title="Minimize to keep chatting">
//                 <IconButton
//                   size="small"
//                   onClick={onToggleMinimize}
//                   sx={{ color: '#cbd5e1', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }}
//                 >
//                   <Remove fontSize="small" />
//                 </IconButton>
//               </Tooltip>
//             )}
//           </Stack>
//         </Box>

//         {/* Video Stage + Optional People Side Panel */}
//         <Box sx={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative' }}>
//           {/* Embedded Jitsi Video Container */}
//           <Box sx={{ flex: 1, position: 'relative', minWidth: 0, bgcolor: '#0f1115' }}>
//             <Box
//               ref={jitsiContainerRef}
//               sx={{
//                 position: 'absolute',
//                 inset: 0,
//                 width: '100%',
//                 height: '100%'
//               }}
//             />

//             {sdkState === 'loading' && (
//               <Box
//                 sx={{
//                   position: 'absolute',
//                   inset: 0,
//                   display: 'flex',
//                   flexDirection: 'column',
//                   alignItems: 'center',
//                   justifyContent: 'center',
//                   gap: 1.5,
//                   bgcolor: '#0f1115',
//                   zIndex: 2
//                 }}
//               >
//                 <CircularProgress size={32} />
//                 <Typography variant="body2" sx={{ color: '#cbd5e1' }}>
//                   Connecting camera & meeting room...
//                 </Typography>
//               </Box>
//             )}

//             {sdkState === 'error' && (
//               <Box
//                 sx={{
//                   position: 'absolute',
//                   inset: 0,
//                   display: 'flex',
//                   flexDirection: 'column',
//                   alignItems: 'center',
//                   justifyContent: 'center',
//                   gap: 2,
//                   p: 3,
//                   bgcolor: '#0f1115',
//                   zIndex: 2,
//                   textAlign: 'center'
//                 }}
//               >
//                 <Alert severity="error" sx={{ maxWidth: 460 }}>
//                   {sdkError}
//                 </Alert>
//                 <Button
//                   variant="contained"
//                   startIcon={<OpenInNew />}
//                   component="a"
//                   href={directRoomUrl}
//                   target="_blank"
//                   rel="noopener noreferrer"
//                 >
//                   Open Call in New Tab
//                 </Button>
//               </Box>
//             )}
//           </Box>

//           {/* People & Add-Participants Drawer */}
//           {peopleOpen && (
//             <Paper
//               square
//               elevation={4}
//               sx={{
//                 width: { xs: '100%', md: 330 },
//                 position: { xs: 'absolute', md: 'relative' },
//                 inset: { xs: 0, md: 'auto' },
//                 zIndex: { xs: 10, md: 1 },
//                 display: 'flex',
//                 flexDirection: 'column',
//                 height: '100%',
//                 borderLeft: '1px solid',
//                 borderColor: 'divider'
//               }}
//             >
//               <Box
//                 sx={{
//                   px: 2,
//                   py: 1.25,
//                   display: 'flex',
//                   justifyContent: 'space-between',
//                   alignItems: 'center',
//                   borderBottom: '1px solid',
//                   borderColor: 'divider'
//                 }}
//               >
//                 <Typography variant="subtitle2" fontWeight={700}>
//                   People ({participants.length})
//                 </Typography>
//                 <IconButton size="small" onClick={() => setPeopleOpen(false)}>
//                   <Close fontSize="small" />
//                 </IconButton>
//               </Box>

//               {/* Search & Add Anyone */}
//               <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
//                 <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 0.75, display: 'block' }}>
//                   Add people to this meeting
//                 </Typography>
//                 <TextField
//                   fullWidth
//                   size="small"
//                   placeholder="Search name, email, faculty ID, dept..."
//                   value={searchQuery}
//                   onChange={(e) => setSearchQuery(e.target.value)}
//                   InputProps={{
//                     startAdornment: (
//                       <InputAdornment position="start">
//                         <Search fontSize="small" />
//                       </InputAdornment>
//                     ),
//                     endAdornment: (
//                       <InputAdornment position="end">
//                         {searching && <CircularProgress size={14} />}
//                         {searchQuery && (
//                           <IconButton size="small" onClick={() => setSearchQuery('')}>
//                             <Close fontSize="small" />
//                           </IconButton>
//                         )}
//                       </InputAdornment>
//                     )
//                   }}
//                   sx={{
//                     '& input::placeholder': { fontSize: '11px !important' },
//                     '& input::-webkit-input-placeholder': { fontSize: '11px !important' },
//                     '& .MuiOutlinedInput-input::placeholder': { fontSize: '11px !important' }
//                   }}
//                 />
//                 {inviteFeedback && (
//                   <Alert
//                     severity={inviteFeedback.severity}
//                     sx={{ mt: 1, py: 0.25, fontSize: '0.78rem' }}
//                     onClose={() => setInviteFeedback(null)}
//                   >
//                     {inviteFeedback.text}
//                   </Alert>
//                 )}
//               </Box>

//               <Box sx={{ flex: 1, overflowY: 'auto' }}>
//                 {/* Clickable Search Directory */}
//                 <Box sx={{ px: 1, pt: 1 }}>
//                   <Typography variant="caption" color="text.secondary" sx={{ px: 1, fontWeight: 600 }}>
//                     {searchQuery.trim()
//                       ? `Search Results (${searchResults.length})`
//                       : `People (${searchResults.length})`}
//                   </Typography>
//                   {!searching && searchResults.length === 0 ? (
//                     <Typography variant="caption" color="text.secondary" sx={{ p: 1.5, display: 'block' }}>
//                       No users found.
//                     </Typography>
//                   ) : (
//                     <List dense>
//                       {searchResults.map((user) => {
//                         const uid = String(user._id);
//                         const existingEntry = participantById.get(uid);
//                         const status = existingEntry?.status;
//                         const isBlocked = status === 'joined' || status === 'ringing';
//                         const isBusy = Boolean(invitingIds[uid]);

//                         return (
//                           <ListItemButton
//                             key={uid}
//                             disabled={isBlocked || isBusy}
//                             onClick={() => handleInviteClick(user)}
//                             sx={{ borderRadius: 1.5, mb: 0.25 }}
//                           >
//                             <ListItemAvatar sx={{ minWidth: 40 }}>
//                               <Avatar sx={{ width: 30, height: 30, fontSize: '0.8rem' }}>
//                                 {user.firstName?.[0]?.toUpperCase() || 'U'}
//                               </Avatar>
//                             </ListItemAvatar>
//                             <ListItemText
//                               primaryTypographyProps={{ variant: 'body2', fontWeight: 600, noWrap: true }}
//                               secondaryTypographyProps={{ variant: 'caption', noWrap: true }}
//                               primary={`${user.firstName} ${user.lastName}`}
//                               secondary={`${user.email}${user.department?.code ? ` • ${user.department.code}` : ''}`}
//                             />
//                             {isBusy ? (
//                               <CircularProgress size={16} />
//                             ) : status === 'joined' ? (
//                               <Chip icon={<Check />} label="In call" size="small" color="success" sx={{ height: 20, fontSize: '0.65rem' }} />
//                             ) : status === 'ringing' ? (
//                               <Chip label="Ringing" size="small" color="warning" sx={{ height: 20, fontSize: '0.65rem' }} />
//                             ) : status === 'declined' || status === 'left' ? (
//                               <Chip
//                                 icon={<Refresh sx={{ fontSize: '12px !important' }} />}
//                                 label="Ring"
//                                 size="small"
//                                 color="primary"
//                                 variant="outlined"
//                                 sx={{ height: 22, fontSize: '0.65rem' }}
//                               />
//                             ) : (
//                               <PersonAdd fontSize="small" color="primary" />
//                             )}
//                           </ListItemButton>
//                         );
//                       })}
//                     </List>
//                   )}
//                 </Box>

//                 <Divider sx={{ my: 1 }} />

//                 {/* Current Call Participants */}
//                 <Box sx={{ px: 1, pb: 1.5 }}>
//                   <Typography variant="caption" color="text.secondary" sx={{ px: 1, fontWeight: 600 }}>
//                     In this call ({participants.length})
//                   </Typography>
//                   <List dense>
//                     {participants.map((entry) => {
//                       const pUser = entry.user || {};
//                       const uid = String(pUser._id || pUser || '');
//                       const isEntryHost = String(call.host?._id || call.host || '') === uid;
//                       const isSelf = uid === String(currentUserId);
//                       const statusMeta = getParticipantStatusMeta(entry.status);
//                       const canReinvite =
//                         !isSelf && (entry.status === 'declined' || entry.status === 'left');

//                       return (
//                         <ListItem
//                           key={uid}
//                           secondaryAction={
//                             canReinvite ? (
//                               <Tooltip title="Ring again">
//                                 <IconButton
//                                   edge="end"
//                                   size="small"
//                                   color="primary"
//                                   disabled={Boolean(invitingIds[uid])}
//                                   onClick={() => handleInviteClick(pUser)}
//                                 >
//                                   <Refresh fontSize="small" />
//                                 </IconButton>
//                               </Tooltip>
//                             ) : null
//                           }
//                         >
//                           <ListItemAvatar sx={{ minWidth: 40 }}>
//                             <Avatar sx={{ width: 30, height: 30, fontSize: '0.8rem' }}>
//                               {pUser.firstName?.[0]?.toUpperCase() || 'U'}
//                             </Avatar>
//                           </ListItemAvatar>
//                           <ListItemText
//                             primaryTypographyProps={{ component: 'div' }}
//                             secondaryTypographyProps={{ component: 'div' }}
//                             primary={
//                               <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
//                                 <Typography variant="body2" fontWeight={600} noWrap>
//                                   {pUser.firstName} {pUser.lastName}
//                                   {isSelf ? ' (You)' : ''}
//                                 </Typography>
//                                 {isEntryHost && (
//                                   <Chip label="Host" size="small" color="primary" sx={{ height: 17, fontSize: '0.62rem' }} />
//                                 )}
//                               </Stack>
//                             }
//                             secondary={
//                               <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.25 }}>
//                                 <Chip
//                                   label={statusMeta.label}
//                                   size="small"
//                                   color={statusMeta.color}
//                                   variant="outlined"
//                                   sx={{ height: 18, fontSize: '0.64rem' }}
//                                 />
//                                 {pUser.email && (
//                                   <Typography variant="caption" color="text.secondary" noWrap>
//                                     {pUser.email}
//                                   </Typography>
//                                 )}
//                               </Stack>
//                             }
//                           />
//                         </ListItem>
//                       );
//                     })}
//                   </List>
//                 </Box>
//               </Box>
//             </Paper>
//           )}
//         </Box>

//         {/* Bottom Teams-Style Control Bar */}
//         <Box
//           sx={{
//             px: { xs: 1, sm: 2.5 },
//             py: 1.25,
//             bgcolor: '#1f2229',
//             borderTop: '1px solid rgba(255,255,255,0.08)',
//             display: 'flex',
//             alignItems: 'center',
//             justifyContent: 'center',
//             gap: { xs: 0.75, sm: 1.25 },
//             flexWrap: 'wrap',
//             flexShrink: 0
//           }}
//         >
//           <Tooltip title={audioMuted ? 'Unmute microphone' : 'Mute microphone'}>
//             <span>
//               <IconButton
//                 disabled={sdkState !== 'ready'}
//                 onClick={() => executeJitsiCommand('toggleAudio')}
//                 sx={{
//                   bgcolor: audioMuted ? '#ef4444' : 'rgba(255,255,255,0.1)',
//                   color: '#fff',
//                   '&:hover': { bgcolor: audioMuted ? '#dc2626' : 'rgba(255,255,255,0.2)' }
//                 }}
//               >
//                 {audioMuted ? <MicOff fontSize="small" /> : <Mic fontSize="small" />}
//               </IconButton>
//             </span>
//           </Tooltip>

//           <Tooltip title={videoMuted ? 'Turn camera on' : 'Turn camera off'}>
//             <span>
//               <IconButton
//                 disabled={sdkState !== 'ready'}
//                 onClick={() => executeJitsiCommand('toggleVideo')}
//                 sx={{
//                   bgcolor: videoMuted ? '#ef4444' : 'rgba(255,255,255,0.1)',
//                   color: '#fff',
//                   '&:hover': { bgcolor: videoMuted ? '#dc2626' : 'rgba(255,255,255,0.2)' }
//                 }}
//               >
//                 {videoMuted ? <VideocamOff fontSize="small" /> : <Videocam fontSize="small" />}
//               </IconButton>
//             </span>
//           </Tooltip>

//           <Tooltip title={screenSharing ? 'Stop presenting' : 'Present / Share screen'}>
//             <span>
//               <IconButton
//                 disabled={sdkState !== 'ready'}
//                 onClick={() => executeJitsiCommand('toggleShareScreen')}
//                 sx={{
//                   bgcolor: screenSharing ? '#667eea' : 'rgba(255,255,255,0.1)',
//                   color: '#fff',
//                   '&:hover': { bgcolor: screenSharing ? '#5568d3' : 'rgba(255,255,255,0.2)' }
//                 }}
//               >
//                 {screenSharing ? <StopScreenShare fontSize="small" /> : <ScreenShare fontSize="small" />}
//               </IconButton>
//             </span>
//           </Tooltip>

//           <Tooltip title={handRaised ? 'Lower hand' : 'Raise hand'}>
//             <span>
//               <IconButton
//                 disabled={sdkState !== 'ready'}
//                 onClick={() => executeJitsiCommand('toggleRaiseHand')}
//                 sx={{
//                   bgcolor: handRaised ? '#f59e0b' : 'rgba(255,255,255,0.1)',
//                   color: '#fff',
//                   '&:hover': { bgcolor: handRaised ? '#d97706' : 'rgba(255,255,255,0.2)' }
//                 }}
//               >
//                 <PanTool fontSize="small" />
//               </IconButton>
//             </span>
//           </Tooltip>

//           <Tooltip title={tileView ? 'Speaker view' : 'Gallery / Tile view'}>
//             <span>
//               <IconButton
//                 disabled={sdkState !== 'ready'}
//                 onClick={() => executeJitsiCommand('toggleTileView')}
//                 sx={{
//                   bgcolor: tileView ? '#667eea' : 'rgba(255,255,255,0.1)',
//                   color: '#fff',
//                   '&:hover': { bgcolor: tileView ? '#5568d3' : 'rgba(255,255,255,0.2)' }
//                 }}
//               >
//                 <GridView fontSize="small" />
//               </IconButton>
//             </span>
//           </Tooltip>

//           <Tooltip title="Toggle meeting chat">
//             <span>
//               <IconButton
//                 disabled={sdkState !== 'ready'}
//                 onClick={() => executeJitsiCommand('toggleChat')}
//                 sx={{
//                   bgcolor: 'rgba(255,255,255,0.1)',
//                   color: '#fff',
//                   '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' }
//                 }}
//               >
//                 <Chat fontSize="small" />
//               </IconButton>
//             </span>
//           </Tooltip>

//           <Tooltip title="People & Add Participants">
//             <IconButton
//               onClick={() => setPeopleOpen((prev) => !prev)}
//               sx={{
//                 bgcolor: peopleOpen ? '#667eea' : 'rgba(255,255,255,0.1)',
//                 color: '#fff',
//                 '&:hover': { bgcolor: peopleOpen ? '#5568d3' : 'rgba(255,255,255,0.2)' }
//               }}
//             >
//               <Badge badgeContent={participants.length} color="info" max={99}>
//                 <People fontSize="small" />
//               </Badge>
//             </IconButton>
//           </Tooltip>

//           {isHost && (
//             <Button
//               size="small"
//               variant="outlined"
//               disabled={actionBusy}
//               onClick={handleEndForAll}
//               sx={{
//                 ml: { xs: 0, sm: 0.75 },
//                 px: 1.5,
//                 py: 0.65,
//                 fontSize: '0.78rem',
//                 borderRadius: 5,
//                 color: '#fca5a5',
//                 borderColor: 'rgba(248,113,113,0.5)',
//                 '&:hover': {
//                   borderColor: '#f87171',
//                   bgcolor: 'rgba(239,68,68,0.15)'
//                 }
//               }}
//             >
//               End for all
//             </Button>
//           )}

//           <Button
//             size="small"
//             variant="contained"
//             color="error"
//             startIcon={<CallEnd sx={{ fontSize: '18px !important' }} />}
//             disabled={actionBusy}
//             onClick={handleLeave}
//             sx={{
//               ml: { xs: 0, sm: 0.5 },
//               px: 2,
//               py: 0.7,
//               fontSize: '0.82rem',
//               borderRadius: 5
//             }}
//           >
//             Leave
//           </Button>
//         </Box>
//       </Box>

//       {/* Minimized Floating Call Dock */}
//       {minimized && (
//         <Paper
//           elevation={10}
//           sx={{
//             position: 'fixed',
//             bottom: 18,
//             right: 18,
//             zIndex: 1400,
//             width: { xs: 'calc(100% - 36px)', sm: 340 },
//             px: 1.75,
//             py: 1.25,
//             borderRadius: 3,
//             bgcolor: '#1f2229',
//             color: '#fff',
//             border: '1px solid rgba(255,255,255,0.12)',
//             display: 'flex',
//             alignItems: 'center',
//             gap: 1.25
//           }}
//         >
//           <Avatar
//             sx={{
//               width: 36,
//               height: 36,
//               bgcolor: call.isGroupCall ? 'secondary.main' : 'primary.main',
//               flexShrink: 0
//             }}
//           >
//             {call.isGroupCall ? (
//               <Group fontSize="small" />
//             ) : (
//               (call.title || 'C').charAt(0).toUpperCase()
//             )}
//           </Avatar>

//           <Box sx={{ flex: 1, minWidth: 0 }}>
//             <Typography variant="body2" fontWeight={700} noWrap>
//               {call.title || 'Active Call'}
//             </Typography>
//             <Stack direction="row" spacing={0.5} alignItems="center">
//               <FiberManualRecord sx={{ fontSize: 9, color: '#4ade80' }} />
//               <Typography variant="caption" sx={{ color: '#cbd5e1' }}>
//                 {formatDuration(elapsedSeconds)} • {joinedCount} in call
//               </Typography>
//             </Stack>
//           </Box>

//           <Tooltip title={audioMuted ? 'Unmute' : 'Mute'}>
//             <IconButton
//               size="small"
//               onClick={() => executeJitsiCommand('toggleAudio')}
//               sx={{ color: audioMuted ? '#f87171' : '#e2e8f0' }}
//             >
//               {audioMuted ? <MicOff fontSize="small" /> : <Mic fontSize="small" />}
//             </IconButton>
//           </Tooltip>

//           <Tooltip title={videoMuted ? 'Camera on' : 'Camera off'}>
//             <IconButton
//               size="small"
//               onClick={() => executeJitsiCommand('toggleVideo')}
//               sx={{ color: videoMuted ? '#f87171' : '#e2e8f0' }}
//             >
//               {videoMuted ? <VideocamOff fontSize="small" /> : <Videocam fontSize="small" />}
//             </IconButton>
//           </Tooltip>

//           <Tooltip title="Return to call">
//             <IconButton size="small" onClick={onToggleMinimize} sx={{ color: '#e2e8f0' }}>
//               <OpenInFull fontSize="small" />
//             </IconButton>
//           </Tooltip>

//           <Tooltip title="Leave call">
//             <IconButton
//               size="small"
//               onClick={handleLeave}
//               sx={{
//                 bgcolor: '#ef4444',
//                 color: '#fff',
//                 '&:hover': { bgcolor: '#dc2626' }
//               }}
//             >
//               <CallEnd fontSize="small" />
//             </IconButton>
//           </Tooltip>
//         </Paper>
//       )}
//     </>
//   );
// }


import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from '../config/axios';
import {
  Box,
  Typography,
  IconButton,
  Button,
  Stack,
  Avatar,
  Chip,
  TextField,
  InputAdornment,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemButton,
  Paper,
  Tooltip,
  CircularProgress,
  Alert,
  Divider,
  Badge
} from '@mui/material';
import {
  CallEnd,
  PersonAdd,
  People,
  OpenInNew,
  ContentCopy,
  Close,
  Search,
  Check,
  Refresh,
  Remove,
  OpenInFull,
  Group,
  Videocam,
  Call,
  FiberManualRecord
} from '@mui/icons-material';

// const DEFAULT_JITSI_DOMAIN = (import.meta.env.VITE_JITSI_DOMAIN || 'meet.jit.si')
//   .replace(/^https?:\/\//i, '')
//   .replace(/\/+$/, '');

function formatDuration(totalSeconds = 0) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getParticipantStatusMeta(status) {
  switch (status) {
    case 'joined':
      return { label: 'Joined', color: 'success' };
    case 'ringing':
      return { label: 'Ringing...', color: 'warning' };
    case 'invited':
      return { label: 'Invited', color: 'info' };
    case 'declined':
      return { label: 'Declined', color: 'error' };
    case 'left':
      return { label: 'Left', color: 'default' };
    default:
      return { label: status || 'Unknown', color: 'default' };
  }
}

// function buildMeetRoomUrl(domain, roomName, { startVideoMuted = false, displayName = '' } = {}) {
//   const hashParts = [
//     'config.prejoinPageEnabled=false',
//     'config.disableDeepLinking=true',
//     'config.startWithAudioMuted=false',
//     `config.startWithVideoMuted=${startVideoMuted ? 'true' : 'false'}`
//   ];

//   if (displayName) {
//     hashParts.push(`userInfo.displayName=${encodeURIComponent(JSON.stringify(displayName))}`);
//   }

//   return `https://${domain}/${encodeURIComponent(roomName)}#${hashParts.join('&')}`;
// }

const DEFAULT_JITSI_DOMAIN = 'meet.jit.si';

function normalizeJitsiDomain(domain) {
  const value = String(domain || DEFAULT_JITSI_DOMAIN).trim();

  try {
    const parsed = new URL(
      value.startsWith('http') ? value : `https://${value}`
    );

    return parsed.hostname;
  } catch {
    return DEFAULT_JITSI_DOMAIN;
  }
}

const JITSI_DOMAIN = normalizeJitsiDomain(
  import.meta.env.VITE_JITSI_DOMAIN
);

function buildMeetRoomUrl(roomName) {
  const room = String(roomName || '').trim();

  if (!room) {
    throw new Error('Meeting room name is missing.');
  }

  return `https://${JITSI_DOMAIN}/${encodeURIComponent(room)}`;
}

export default function CallRoomDialog({
  call,
  currentUser,
  currentUserId,
  initialVideoMuted = false,
  minimized = false,
  onToggleMinimize,
  onLeave,
  onEndForAll,
  onInviteUser
}) {
  const jitsiDomain = DEFAULT_JITSI_DOMAIN;

  const [popupState, setPopupState] = useState('idle'); // 'idle' | 'open' | 'blocked' | 'closed'
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [actionBusy, setActionBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // People / invite side panel state (open by default so users can invite right away)
  const [peopleOpen, setPeopleOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState(null); // { severity, text }
  const [invitingIds, setInvitingIds] = useState({});

  const popupRef = useRef(null);
  const openedCallIdRef = useRef(null);
  const hasExitedRef = useRef(false);
  const copyTimerRef = useRef(null);

  const displayName = currentUser
    ? `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || currentUser.email || ''
    : '';
  const startVideoMuted = Boolean(initialVideoMuted || call?.callType === 'audio');

  const directRoomUrl = call?.roomName
    ? buildMeetRoomUrl(jitsiDomain, call.roomName, { startVideoMuted, displayName })
    : '';
  const shareableRoomUrl = call?.roomName
    ? `https://${jitsiDomain}/${encodeURIComponent(call.roomName)}`
    : '';

  const closePopupWindow = useCallback(() => {
    try {
      if (popupRef.current && !popupRef.current.closed) {
        popupRef.current.close();
      }
    } catch {
      // Ignore cross-origin window close errors
    }
    popupRef.current = null;
  }, []);

  const openMeetingWindow = useCallback(() => {
    if (!call?._id || !directRoomUrl) return;

    // Reuse & focus existing popup if it is still open
    try {
      if (popupRef.current && !popupRef.current.closed) {
        popupRef.current.focus();
        setPopupState('open');
        return;
      }
    } catch {
      // Fall through to opening a fresh window
    }

    const width = Math.min(1180, window.screen?.availWidth ? window.screen.availWidth - 80 : 1120);
    const height = Math.min(760, window.screen?.availHeight ? window.screen.availHeight - 80 : 720);
    const left = Math.max(0, Math.round(((window.screen?.availWidth || width) - width) / 2));
    const top = Math.max(0, Math.round(((window.screen?.availHeight || height) - height) / 2));

    const features = [
      `width=${width}`,
      `height=${height}`,
      `left=${left}`,
      `top=${top}`,
      'menubar=no',
      'toolbar=no',
      'location=yes',
      'status=no',
      'resizable=yes',
      'scrollbars=yes'
    ].join(',');

    const win = window.open(directRoomUrl, `meet_call_${call._id}`, features);
    if (!win) {
      popupRef.current = null;
      setPopupState('blocked');
      return;
    }

    popupRef.current = win;
    setPopupState('open');
    try {
      win.focus();
    } catch {
      // Ignore focus errors
    }
  }, [call?._id, directRoomUrl]);

  // Reset per-call state & auto-launch the popup once per call session
  useEffect(() => {
    if (!call?._id || !directRoomUrl) return;

    hasExitedRef.current = false;
    setInviteFeedback(null);
    setSearchQuery('');
    setPeopleOpen(true);

    if (openedCallIdRef.current !== call._id) {
      openedCallIdRef.current = call._id;
      openMeetingWindow();
    }
  }, [call?._id, directRoomUrl, openMeetingWindow]);

  // Track whether the popup window is still open
  useEffect(() => {
    const watcher = setInterval(() => {
      if (!popupRef.current) return;
      try {
        if (popupRef.current.closed) {
          popupRef.current = null;
          setPopupState('closed');
        }
      } catch {
        // Ignore cross-origin read errors
      }
    }, 1000);

    return () => clearInterval(watcher);
  }, []);

  // Cleanup copy timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Live meeting timer
  useEffect(() => {
    if (!call?.startedAt) {
      setElapsedSeconds(0);
      return;
    }
    const startMs = new Date(call.startedAt).getTime();
    const updateTimer = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [call?.startedAt]);

  // Search signed-up users to invite mid-call
  useEffect(() => {
    if (!peopleOpen) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await axios.get('/messages/users/search', {
          params: {
            query: searchQuery.trim(),
            includeSelf: 'false'
          }
        });
        if (!cancelled) {
          setSearchResults(Array.isArray(res.data) ? res.data : []);
        }
      } catch (err) {
        console.error('[CallRoomDialog] Search users error:', err);
        if (!cancelled) {
          setInviteFeedback({
            severity: 'error',
            text: err.message || 'Failed to search users'
          });
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [peopleOpen, searchQuery]);

  const handleCopyLink = async () => {
    if (!shareableRoomUrl) return;
    try {
      await navigator.clipboard.writeText(shareableRoomUrl);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setInviteFeedback({
        severity: 'error',
        text: 'Could not copy link automatically. Please copy it from the meeting window.'
      });
    }
  };

  const handleLeave = async () => {
    if (actionBusy || hasExitedRef.current) return;
    hasExitedRef.current = true;
    setActionBusy(true);
    closePopupWindow();
    try {
      await onLeave?.(call._id);
    } finally {
      setActionBusy(false);
    }
  };

  const handleEndForAll = async () => {
    if (actionBusy || hasExitedRef.current) return;
    hasExitedRef.current = true;
    setActionBusy(true);
    closePopupWindow();
    try {
      await onEndForAll?.(call._id);
    } finally {
      setActionBusy(false);
    }
  };

  const handleInviteClick = async (user) => {
    const uid = String(user._id);
    if (invitingIds[uid]) return;

    setInvitingIds((prev) => ({ ...prev, [uid]: true }));
    setInviteFeedback(null);
    try {
      await onInviteUser?.(call._id, user._id);
      setInviteFeedback({
        severity: 'success',
        text: `Calling ${user.firstName} ${user.lastName}...`
      });
    } catch (err) {
      setInviteFeedback({
        severity: 'error',
        text: err.message || 'Failed to invite user'
      });
    } finally {
      setInvitingIds((prev) => {
        const next = { ...prev };
        delete next[uid];
        return next;
      });
    }
  };

  if (!call) return null;

  const isHost = String(call.host?._id || call.host || '') === String(currentUserId);
  const participants = call.participants || [];
  const joinedCount = participants.filter((p) => p.status === 'joined').length;
  const ringingCount = participants.filter((p) => p.status === 'ringing').length;

  const participantById = new Map();
  for (const p of participants) {
    const uid = String(p.user?._id || p.user || '');
    if (uid) participantById.set(uid, p);
  }

  const popupStatusLabel =
    popupState === 'open'
      ? 'Meeting window open'
      : popupState === 'blocked'
        ? 'Popup blocked by browser'
        : popupState === 'closed'
          ? 'Meeting window closed'
          : 'Ready to launch';

  const popupStatusColor =
    popupState === 'open'
      ? 'success'
      : popupState === 'blocked'
        ? 'warning'
        : 'default';

  const openButtonLabel =
    popupState === 'open'
      ? 'Focus Meeting Window'
      : popupState === 'closed'
        ? 'Reopen Meeting Window'
        : 'Open Meeting Window';

  return (
    <>
      {/* Main Fullscreen Call Control View */}
      {!minimized && (
        <Box
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: 1400,
            display: 'flex',
            flexDirection: 'column',
            bgcolor: '#14161a',
            color: '#f1f5f9'
          }}
        >
          {/* Top Meeting Bar */}
          <Box
            sx={{
              px: { xs: 1.5, sm: 2.5 },
              py: 1,
              bgcolor: '#1f2229',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1.5,
              flexShrink: 0
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
              <Avatar
                sx={{
                  width: 34,
                  height: 34,
                  bgcolor: call.isGroupCall ? 'secondary.main' : 'primary.main'
                }}
              >
                {call.isGroupCall ? (
                  <Group fontSize="small" />
                ) : (
                  (call.title || 'C').charAt(0).toUpperCase()
                )}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="subtitle2" fontWeight={700} noWrap sx={{ color: '#fff' }}>
                    {call.title || 'Meeting Call'}
                  </Typography>
                  <Chip
                    icon={
                      <FiberManualRecord
                        sx={{ fontSize: '10px !important', color: '#4ade80 !important' }}
                      />
                    }
                    label={formatDuration(elapsedSeconds)}
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: '0.7rem',
                      bgcolor: 'rgba(255,255,255,0.08)',
                      color: '#e2e8f0'
                    }}
                  />
                </Stack>
                <Typography variant="caption" sx={{ color: '#94a3b8' }} noWrap display="block">
                  {joinedCount} in call
                  {ringingCount > 0 ? ` • ${ringingCount} ringing...` : ''}
                  {` • ${jitsiDomain}`}
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
              <Tooltip title="Open / focus meeting window">
                <IconButton
                  size="small"
                  onClick={openMeetingWindow}
                  sx={{ color: '#cbd5e1', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }}
                >
                  <OpenInNew fontSize="small" />
                </IconButton>
              </Tooltip>
              {onToggleMinimize && (
                <Tooltip title="Minimize to keep chatting">
                  <IconButton
                    size="small"
                    onClick={onToggleMinimize}
                    sx={{ color: '#cbd5e1', '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' } }}
                  >
                    <Remove fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          </Box>

          {/* Center Launch Stage + People Side Panel */}
          <Box sx={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative' }}>
            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                p: { xs: 2, sm: 4 },
                overflowY: 'auto'
              }}
            >
              <Paper
                elevation={0}
                sx={{
                  maxWidth: 460,
                  width: '100%',
                  p: { xs: 2.5, sm: 3.5 },
                  borderRadius: 3,
                  bgcolor: '#1f2229',
                  color: '#f1f5f9',
                  border: '1px solid rgba(255,255,255,0.1)',
                  textAlign: 'center'
                }}
              >
                <Avatar
                  sx={{
                    width: 64,
                    height: 64,
                    mx: 'auto',
                    mb: 2,
                    bgcolor: call.isGroupCall ? 'secondary.main' : 'primary.main'
                  }}
                >
                  {call.callType === 'audio' ? (
                    <Call fontSize="large" />
                  ) : (
                    <Videocam fontSize="large" />
                  )}
                </Avatar>

                <Chip
                  size="small"
                  color={popupStatusColor}
                  label={popupStatusLabel}
                  variant={popupState === 'open' ? 'filled' : 'outlined'}
                  sx={{
                    mb: 1.5,
                    fontSize: '0.72rem',
                    color: popupState === 'closed' || popupState === 'idle' ? '#cbd5e1' : undefined
                  }}
                />

                <Typography variant="h6" fontWeight={700} gutterBottom sx={{ color: '#fff' }}>
                  {call.title || (call.callType === 'audio' ? 'Audio Call' : 'Video Call')}
                </Typography>

                <Typography variant="body2" sx={{ color: '#94a3b8', mb: 2.5 }}>
                  {popupState === 'blocked'
                    ? 'Your browser blocked the automatic popup. Click the button below to launch the meeting window.'
                    : 'Camera, microphone, and screen-sharing controls open in the separate meeting window. Keep this screen open (or minimize it) to invite people and manage the call.'}
                </Typography>

                {popupState === 'blocked' && (
                  <Alert severity="warning" sx={{ mb: 2, textAlign: 'left' }}>
                    Allow popups for this site in your browser address bar, or click{' '}
                    <strong>Open Meeting Window</strong> below.
                  </Alert>
                )}

                <Stack spacing={1.25}>
                  <Button
                    fullWidth
                    variant="contained"
                    color="primary"
                    startIcon={<OpenInNew />}
                    onClick={openMeetingWindow}
                    sx={{ py: 1.15, borderRadius: 2.5 }}
                  >
                    {openButtonLabel}
                  </Button>

                  <Stack direction="row" spacing={1}>
                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      startIcon={copied ? <Check /> : <ContentCopy />}
                      onClick={handleCopyLink}
                      sx={{
                        py: 0.8,
                        borderRadius: 2,
                        color: '#e2e8f0',
                        borderColor: 'rgba(255,255,255,0.2)',
                        '&:hover': {
                          borderColor: 'rgba(255,255,255,0.4)',
                          bgcolor: 'rgba(255,255,255,0.06)'
                        }
                      }}
                    >
                      {copied ? 'Copied!' : 'Copy Link'}
                    </Button>

                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      component="a"
                      href={directRoomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{
                        py: 0.8,
                        borderRadius: 2,
                        color: '#e2e8f0',
                        borderColor: 'rgba(255,255,255,0.2)',
                        '&:hover': {
                          borderColor: 'rgba(255,255,255,0.4)',
                          bgcolor: 'rgba(255,255,255,0.06)'
                        }
                      }}
                    >
                      Open in Tab
                    </Button>
                  </Stack>
                </Stack>

                <Typography variant="caption" sx={{ display: 'block', mt: 2, color: '#64748b' }}>
                  Note: Public {jitsiDomain} may ask the first person starting the room to sign in
                  as moderator inside the meeting window.
                </Typography>
              </Paper>
            </Box>

            {/* People & Add-Participants Drawer */}
            {peopleOpen && (
              <Paper
                square
                elevation={4}
                sx={{
                  width: { xs: '100%', md: 330 },
                  position: { xs: 'absolute', md: 'relative' },
                  inset: { xs: 0, md: 'auto' },
                  zIndex: { xs: 10, md: 1 },
                  display: 'flex',
                  flexDirection: 'column',
                  height: '100%',
                  borderLeft: '1px solid',
                  borderColor: 'divider'
                }}
              >
                <Box
                  sx={{
                    px: 2,
                    py: 1.25,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderBottom: '1px solid',
                    borderColor: 'divider'
                  }}
                >
                  <Typography variant="subtitle2" fontWeight={700}>
                    People ({participants.length})
                  </Typography>
                  <IconButton size="small" onClick={() => setPeopleOpen(false)}>
                    <Close fontSize="small" />
                  </IconButton>
                </Box>

                {/* Search & Add Anyone */}
                <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography
                    variant="caption"
                    fontWeight={600}
                    color="text.secondary"
                    sx={{ mb: 0.75, display: 'block' }}
                  >
                    Add people to this meeting
                  </Typography>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Search name, email, faculty ID, dept..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Search fontSize="small" />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
                          {searching && <CircularProgress size={14} />}
                          {searchQuery && (
                            <IconButton size="small" onClick={() => setSearchQuery('')}>
                              <Close fontSize="small" />
                            </IconButton>
                          )}
                        </InputAdornment>
                      )
                    }}
                    sx={{
                      '& input::placeholder': { fontSize: '11px !important' },
                      '& input::-webkit-input-placeholder': { fontSize: '11px !important' },
                      '& .MuiOutlinedInput-input::placeholder': { fontSize: '11px !important' }
                    }}
                  />
                  {inviteFeedback && (
                    <Alert
                      severity={inviteFeedback.severity}
                      sx={{ mt: 1, py: 0.25, fontSize: '0.78rem' }}
                      onClose={() => setInviteFeedback(null)}
                    >
                      {inviteFeedback.text}
                    </Alert>
                  )}
                </Box>

                <Box sx={{ flex: 1, overflowY: 'auto' }}>
                  <Box sx={{ px: 1, pt: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ px: 1, fontWeight: 600 }}>
                      {searchQuery.trim()
                        ? `Search Results (${searchResults.length})`
                        : `People (${searchResults.length})`}
                    </Typography>
                    {!searching && searchResults.length === 0 ? (
                      <Typography variant="caption" color="text.secondary" sx={{ p: 1.5, display: 'block' }}>
                        No users found.
                      </Typography>
                    ) : (
                      <List dense>
                        {searchResults.map((user) => {
                          const uid = String(user._id);
                          const existingEntry = participantById.get(uid);
                          const status = existingEntry?.status;
                          const isBlocked = status === 'joined' || status === 'ringing';
                          const isBusy = Boolean(invitingIds[uid]);

                          return (
                            <ListItemButton
                              key={uid}
                              disabled={isBlocked || isBusy}
                              onClick={() => handleInviteClick(user)}
                              sx={{ borderRadius: 1.5, mb: 0.25 }}
                            >
                              <ListItemAvatar sx={{ minWidth: 40 }}>
                                <Avatar sx={{ width: 30, height: 30, fontSize: '0.8rem' }}>
                                  {user.firstName?.[0]?.toUpperCase() || 'U'}
                                </Avatar>
                              </ListItemAvatar>
                              <ListItemText
                                primaryTypographyProps={{ variant: 'body2', fontWeight: 600, noWrap: true }}
                                secondaryTypographyProps={{ variant: 'caption', noWrap: true }}
                                primary={`${user.firstName} ${user.lastName}`}
                                secondary={`${user.email}${
                                  user.department?.code ? ` • ${user.department.code}` : ''
                                }`}
                              />
                              {isBusy ? (
                                <CircularProgress size={16} />
                              ) : status === 'joined' ? (
                                <Chip
                                  icon={<Check />}
                                  label="In call"
                                  size="small"
                                  color="success"
                                  sx={{ height: 20, fontSize: '0.65rem' }}
                                />
                              ) : status === 'ringing' ? (
                                <Chip
                                  label="Ringing"
                                  size="small"
                                  color="warning"
                                  sx={{ height: 20, fontSize: '0.65rem' }}
                                />
                              ) : status === 'declined' || status === 'left' ? (
                                <Chip
                                  icon={<Refresh sx={{ fontSize: '12px !important' }} />}
                                  label="Ring"
                                  size="small"
                                  color="primary"
                                  variant="outlined"
                                  sx={{ height: 22, fontSize: '0.65rem' }}
                                />
                              ) : (
                                <PersonAdd fontSize="small" color="primary" />
                              )}
                            </ListItemButton>
                          );
                        })}
                      </List>
                    )}
                  </Box>

                  <Divider sx={{ my: 1 }} />

                  <Box sx={{ px: 1, pb: 1.5 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ px: 1, fontWeight: 600 }}>
                      In this call ({participants.length})
                    </Typography>
                    <List dense>
                      {participants.map((entry) => {
                        const pUser = entry.user || {};
                        const uid = String(pUser._id || pUser || '');
                        const isEntryHost = String(call.host?._id || call.host || '') === uid;
                        const isSelf = uid === String(currentUserId);
                        const statusMeta = getParticipantStatusMeta(entry.status);
                        const canReinvite =
                          !isSelf && (entry.status === 'declined' || entry.status === 'left');

                        return (
                          <ListItem
                            key={uid}
                            secondaryAction={
                              canReinvite ? (
                                <Tooltip title="Ring again">
                                  <IconButton
                                    edge="end"
                                    size="small"
                                    color="primary"
                                    disabled={Boolean(invitingIds[uid])}
                                    onClick={() => handleInviteClick(pUser)}
                                  >
                                    <Refresh fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                              ) : null
                            }
                          >
                            <ListItemAvatar sx={{ minWidth: 40 }}>
                              <Avatar sx={{ width: 30, height: 30, fontSize: '0.8rem' }}>
                                {pUser.firstName?.[0]?.toUpperCase() || 'U'}
                              </Avatar>
                            </ListItemAvatar>
                            <ListItemText
                              primaryTypographyProps={{ component: 'div' }}
                              secondaryTypographyProps={{ component: 'div' }}
                              primary={
                                <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
                                  <Typography variant="body2" fontWeight={600} noWrap>
                                    {pUser.firstName} {pUser.lastName}
                                    {isSelf ? ' (You)' : ''}
                                  </Typography>
                                  {isEntryHost && (
                                    <Chip
                                      label="Host"
                                      size="small"
                                      color="primary"
                                      sx={{ height: 17, fontSize: '0.62rem' }}
                                    />
                                  )}
                                </Stack>
                              }
                              secondary={
                                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.25 }}>
                                  <Chip
                                    label={statusMeta.label}
                                    size="small"
                                    color={statusMeta.color}
                                    variant="outlined"
                                    sx={{ height: 18, fontSize: '0.64rem' }}
                                  />
                                  {pUser.email && (
                                    <Typography variant="caption" color="text.secondary" noWrap>
                                      {pUser.email}
                                    </Typography>
                                  )}
                                </Stack>
                              }
                            />
                          </ListItem>
                        );
                      })}
                    </List>
                  </Box>
                </Box>
              </Paper>
            )}
          </Box>

          {/* Bottom Control Bar */}
          <Box
            sx={{
              px: { xs: 1, sm: 2.5 },
              py: 1.25,
              bgcolor: '#1f2229',
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: { xs: 0.75, sm: 1.25 },
              flexWrap: 'wrap',
              flexShrink: 0
            }}
          >
            <Button
              size="small"
              variant="contained"
              color="primary"
              startIcon={<OpenInNew sx={{ fontSize: '16px !important' }} />}
              onClick={openMeetingWindow}
              sx={{
                px: 1.75,
                py: 0.65,
                fontSize: '0.78rem',
                borderRadius: 5
              }}
            >
              {popupState === 'open' ? 'Focus window' : 'Open window'}
            </Button>

            <Tooltip title="Copy room link">
              <IconButton
                onClick={handleCopyLink}
                sx={{
                  bgcolor: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' }
                }}
              >
                {copied ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
              </IconButton>
            </Tooltip>

            <Tooltip title="People & Add Participants">
              <IconButton
                onClick={() => setPeopleOpen((prev) => !prev)}
                sx={{
                  bgcolor: peopleOpen ? '#667eea' : 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  '&:hover': { bgcolor: peopleOpen ? '#5568d3' : 'rgba(255,255,255,0.2)' }
                }}
              >
                <Badge badgeContent={participants.length} color="info" max={99}>
                  <People fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>

            {isHost && (
              <Button
                size="small"
                variant="outlined"
                disabled={actionBusy}
                onClick={handleEndForAll}
                sx={{
                  ml: { xs: 0, sm: 0.5 },
                  px: 1.5,
                  py: 0.65,
                  fontSize: '0.78rem',
                  borderRadius: 5,
                  color: '#fca5a5',
                  borderColor: 'rgba(248,113,113,0.5)',
                  '&:hover': {
                    borderColor: '#f87171',
                    bgcolor: 'rgba(239,68,68,0.15)'
                  }
                }}
              >
                End for all
              </Button>
            )}

            <Button
              size="small"
              variant="contained"
              color="error"
              startIcon={<CallEnd sx={{ fontSize: '18px !important' }} />}
              disabled={actionBusy}
              onClick={handleLeave}
              sx={{
                px: 2,
                py: 0.7,
                fontSize: '0.82rem',
                borderRadius: 5
              }}
            >
              Leave
            </Button>
          </Box>
        </Box>
      )}

      {/* Minimized Floating Call Dock */}
      {minimized && (
        <Paper
          elevation={10}
          sx={{
            position: 'fixed',
            bottom: 18,
            right: 18,
            zIndex: 1400,
            width: { xs: 'calc(100% - 36px)', sm: 340 },
            px: 1.75,
            py: 1.25,
            borderRadius: 3,
            bgcolor: '#1f2229',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.12)',
            display: 'flex',
            alignItems: 'center',
            gap: 1.25
          }}
        >
          <Avatar
            sx={{
              width: 36,
              height: 36,
              bgcolor: call.isGroupCall ? 'secondary.main' : 'primary.main',
              flexShrink: 0
            }}
          >
            {call.isGroupCall ? (
              <Group fontSize="small" />
            ) : (
              (call.title || 'C').charAt(0).toUpperCase()
            )}
          </Avatar>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={700} noWrap>
              {call.title || 'Active Call'}
            </Typography>
            <Stack direction="row" spacing={0.5} alignItems="center">
              <FiberManualRecord sx={{ fontSize: 9, color: '#4ade80' }} />
              <Typography variant="caption" sx={{ color: '#cbd5e1' }}>
                {formatDuration(elapsedSeconds)} • {joinedCount} in call
              </Typography>
            </Stack>
          </Box>

          <Tooltip title={popupState === 'open' ? 'Focus meeting window' : 'Open meeting window'}>
            <IconButton size="small" onClick={openMeetingWindow} sx={{ color: '#e2e8f0' }}>
              <OpenInNew fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Expand call controls">
            <IconButton size="small" onClick={onToggleMinimize} sx={{ color: '#e2e8f0' }}>
              <OpenInFull fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title="Leave call">
            <IconButton
              size="small"
              onClick={handleLeave}
              sx={{
                bgcolor: '#ef4444',
                color: '#fff',
                '&:hover': { bgcolor: '#dc2626' }
              }}
            >
              <CallEnd fontSize="small" />
            </IconButton>
          </Tooltip>
        </Paper>
      )}
    </>
  );
}