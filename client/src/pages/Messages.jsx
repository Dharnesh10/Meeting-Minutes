import React, { useState, useEffect, useRef, useCallback } from 'react';
import { jwtDecode } from 'jwt-decode';
import axios from '../config/axios';
import {
  Box,
  Paper,
  Typography,
  TextField,
  IconButton,
  Stack,
  Avatar,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  ListItemButton,
  Alert,
  CircularProgress
} from '@mui/material';
import {
  Send,
  Group,
  Settings,
  Delete,
  PersonRemove,
  PersonAdd,
  ArrowBack,
  ExitToApp,
  Check
} from '@mui/icons-material';
import MessageSidebar from '../components/MessageSidebar';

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

export default function Messages() {
  const currentUserId = getCurrentUserId();

  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [pageError, setPageError] = useState('');

  // Group management dialog
  const [manageDialogOpen, setManageDialogOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberResults, setMemberResults] = useState([]);
  const [memberSearching, setMemberSearching] = useState(false);
  const [groupActionError, setGroupActionError] = useState('');

  const messagesEndRef = useRef(null);
  const selectedConvIdRef = useRef(null);

  useEffect(() => {
    selectedConvIdRef.current = selectedConversation?._id || null;
  }, [selectedConversation?._id]);

  const fetchConversations = useCallback(async () => {
    try {
      const res = await axios.get('/messages/conversations');
      const list = Array.isArray(res.data) ? res.data : [];
      setConversations(list);

      setSelectedConversation((prev) => {
        if (!prev) return null;
        const updated = list.find((c) => c._id === prev._id);
        return updated || null;
      });
    } catch (err) {
      console.error('[Messages] Fetch conversations error:', err);
      setPageError(err.message || 'Failed to load conversations');
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  const fetchMessages = useCallback(async (convId, showLoader = false) => {
    if (!convId) return;
    if (showLoader) setLoadingMessages(true);
    try {
      const res = await axios.get(`/messages/conversations/${convId}/messages`);
      // Ignore stale responses if the user switched chats while loading
      if (selectedConvIdRef.current !== convId) return;
      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('[Messages] Fetch messages error:', err);
      if (selectedConvIdRef.current === convId) {
        setPageError(err.message || 'Failed to load messages');
      }
    } finally {
      if (showLoader && selectedConvIdRef.current === convId) {
        setLoadingMessages(false);
      }
    }
  }, []);

  // Initial load + poll conversations every 4s
  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 4000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  // Load & poll active conversation messages every 2.5s
  useEffect(() => {
    if (!selectedConversation?._id) return;
    fetchMessages(selectedConversation._id, true);
    const interval = setInterval(() => {
      fetchMessages(selectedConversation._id, false);
    }, 2500);
    return () => clearInterval(interval);
  }, [selectedConversation?._id, fetchMessages]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load users inside Manage Group dialog (loads everyone immediately when opened)
  useEffect(() => {
    if (!manageDialogOpen || !selectedConversation?.isGroup) {
      setMemberResults([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setMemberSearching(true);
      try {
        const res = await axios.get('/messages/users/search', {
          params: {
            query: memberSearch.trim(),
            includeSelf: 'false'
          }
        });
        if (!cancelled) {
          setMemberResults(Array.isArray(res.data) ? res.data : []);
        }
      } catch (err) {
        console.error('[Messages] Member search error:', err);
        if (!cancelled) {
          setGroupActionError(err.message || 'Failed to search users');
        }
      } finally {
        if (!cancelled) {
          setMemberSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [memberSearch, manageDialogOpen, selectedConversation?.isGroup]);

  const handleSelectConversation = (conv) => {
    setPageError('');
    if (selectedConversation?._id !== conv?._id) {
      setMessages([]);
    }
    setSelectedConversation(conv);
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;
    setPageError('');
    try {
      const res = await axios.post(
        `/messages/conversations/${selectedConversation._id}/messages`,
        { text: newMessage }
      );
      setMessages((prev) => [...prev, res.data]);
      setNewMessage('');
      fetchConversations();
    } catch (err) {
      console.error('[Messages] Send message error:', err);
      setPageError(err.message || 'Failed to send message');
    }
  };

  const handleAddMember = async (user) => {
    setGroupActionError('');
    try {
      const res = await axios.put(
        `/messages/conversations/${selectedConversation._id}/add-member`,
        { userId: user._id }
      );
      setSelectedConversation(res.data);
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to add member');
    }
  };

  const handleRemoveMember = async (userId) => {
    setGroupActionError('');
    try {
      const res = await axios.put(
        `/messages/conversations/${selectedConversation._id}/remove-member`,
        { userId }
      );

      if (String(userId) === currentUserId) {
        setManageDialogOpen(false);
        setSelectedConversation(null);
        setMessages([]);
      } else {
        setSelectedConversation(res.data);
      }
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to remove member');
    }
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm('Delete this group and all its messages?')) return;
    setGroupActionError('');
    try {
      await axios.delete(`/messages/conversations/${selectedConversation._id}`);
      setManageDialogOpen(false);
      setSelectedConversation(null);
      setMessages([]);
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to delete group');
    }
  };

  const isSelfConversation =
    selectedConversation?.isSelf ||
    (selectedConversation &&
      !selectedConversation.isGroup &&
      selectedConversation.participants?.length === 1);

  const otherUser =
    selectedConversation && !selectedConversation.isGroup
      ? isSelfConversation
        ? selectedConversation.participants?.[0]
        : selectedConversation.participants?.find((p) => String(p._id) !== currentUserId)
      : null;

  const isGroupAdmin =
    selectedConversation?.isGroup &&
    String(selectedConversation.admin?._id || selectedConversation.admin || '') === currentUserId;

  return (
    <Paper
      variant="outlined"
      sx={{
        display: 'flex',
        height: 'calc(100vh - 135px)',
        overflow: 'hidden',
        borderRadius: 2
      }}
    >
      {/* Separate Message Sidebar (hidden on mobile when a chat is open) */}
      <MessageSidebar
        conversations={conversations}
        selectedConversation={selectedConversation}
        onSelectConversation={handleSelectConversation}
        onConversationCreated={(conv) => {
          handleSelectConversation(conv);
          fetchConversations();
        }}
        loadingConversations={loadingConversations}
        onRefreshConversations={fetchConversations}
        sx={{
          display: {
            xs: selectedConversation ? 'none' : 'flex',
            md: 'flex'
          }
        }}
      />

      {/* Chat Area */}
      <Box
        sx={{
          flex: 1,
          display: {
            xs: selectedConversation ? 'flex' : 'none',
            md: 'flex'
          },
          flexDirection: 'column',
          minWidth: 0
        }}
      >
        {!selectedConversation ? (
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
            <Typography color="text.secondary" textAlign="center">
              Select a chat, message yourself (You), or open the People tab to start a conversation.
            </Typography>
          </Box>
        ) : (
          <>
            {/* Chat Header */}
            <Box
              sx={{
                px: { xs: 1.5, sm: 2.5 },
                py: 1.5,
                borderBottom: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 1
              }}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                <IconButton
                  onClick={() => setSelectedConversation(null)}
                  sx={{ display: { xs: 'inline-flex', md: 'none' } }}
                  size="small"
                >
                  <ArrowBack fontSize="small" />
                </IconButton>

                <Avatar
                  sx={{
                    bgcolor: isSelfConversation
                      ? 'info.main'
                      : selectedConversation.isGroup
                        ? 'secondary.main'
                        : 'primary.main'
                  }}
                >
                  {selectedConversation.isGroup ? (
                    <Group />
                  ) : (
                    otherUser?.firstName?.[0]?.toUpperCase() || 'U'
                  )}
                </Avatar>

                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" fontWeight={700} noWrap>
                    {selectedConversation.isGroup
                      ? selectedConversation.name
                      : isSelfConversation
                        ? `${otherUser?.firstName || ''} ${otherUser?.lastName || ''} (You)`
                        : `${otherUser?.firstName || ''} ${otherUser?.lastName || ''}`}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap display="block">
                    {selectedConversation.isGroup
                      ? `${selectedConversation.participants?.length || 0} members`
                      : isSelfConversation
                        ? `Message yourself • ${otherUser?.email || ''}`
                        : `${otherUser?.email || ''}${otherUser?.role ? ` • ${otherUser.role}` : ''}${
                            otherUser?.department?.code ? ` (${otherUser.department.code})` : ''
                          }`}
                  </Typography>
                </Box>
              </Stack>

              {selectedConversation.isGroup && (
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Settings sx={{ fontSize: '15px !important' }} />}
                    onClick={() => {
                    setGroupActionError('');
                    setMemberSearch('');
                    setManageDialogOpen(true);
                    }}
                    sx={{
                    flexShrink: 0,
                    px: 1.25,
                    py: 0.4,
                    minWidth: 'auto',
                    fontSize: '0.75rem',
                    lineHeight: 1.3,
                    borderRadius: 1.5,
                    '& .MuiButton-startIcon': {
                        mr: 0.5,
                        ml: -0.25,
                    },
                    }}
                >
                    Settings
                </Button>
                )}
            </Box>

            {pageError && (
              <Alert severity="error" sx={{ m: 1.5 }} onClose={() => setPageError('')}>
                {pageError}
              </Alert>
            )}

            {/* Messages Feed */}
            <Box
              sx={{
                flex: 1,
                overflowY: 'auto',
                p: 2.5,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25
              }}
            >
              {loadingMessages ? (
                <Box sx={{ m: 'auto' }}>
                  <CircularProgress size={24} />
                </Box>
              ) : messages.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ m: 'auto', textAlign: 'center' }}>
                  {isSelfConversation
                    ? 'Send notes, reminders, or drafts to yourself.'
                    : 'No messages yet. Say hello!'}
                </Typography>
              ) : (
                messages.map((msg) => {
                  const isMine = String(msg.sender?._id || msg.sender) === currentUserId;
                  return (
                    <Box
                      key={msg._id}
                      sx={{
                        alignSelf: isMine ? 'flex-end' : 'flex-start',
                        maxWidth: '72%'
                      }}
                    >
                      {!isMine && selectedConversation.isGroup && (
                        <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                          {msg.sender?.firstName} {msg.sender?.lastName}
                        </Typography>
                      )}
                      <Paper
                        elevation={0}
                        sx={{
                          px: 2,
                          py: 1,
                          borderRadius: 2,
                          bgcolor: isMine ? 'primary.main' : 'action.hover',
                          color: isMine ? 'white' : 'text.primary'
                        }}
                      >
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                          {msg.text}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            textAlign: 'right',
                            opacity: 0.75,
                            fontSize: '0.68rem',
                            mt: 0.25
                          }}
                        >
                          {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </Typography>
                      </Paper>
                    </Box>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </Box>

            {/* Message Input */}
            <Box
              sx={{
                p: 1.5,
                borderTop: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                gap: 1
              }}
            >
              <TextField
                fullWidth
                size="small"
                placeholder={isSelfConversation ? 'Write a note to yourself...' : 'Type a message...'}
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
              />
              <IconButton color="primary" onClick={handleSendMessage} disabled={!newMessage.trim()}>
                <Send />
              </IconButton>
            </Box>
          </>
        )}
      </Box>

      {/* Manage Group Dialog */}
      {selectedConversation?.isGroup && (
        <Dialog open={manageDialogOpen} onClose={() => setManageDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>{selectedConversation.name} — Group Info</DialogTitle>
          <DialogContent dividers>
            {groupActionError && (
              <Alert severity="error" sx={{ mb: 2 }} onClose={() => setGroupActionError('')}>
                {groupActionError}
              </Alert>
            )}

            {isGroupAdmin && (
              <Box sx={{ mb: 2.5 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Add Member
                </Typography>
                <TextField
                    fullWidth
                    size="small"
                    placeholder="Search by name, email, faculty ID, department..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    InputProps={{
                        endAdornment: memberSearching ? <CircularProgress size={16} /> : null
                    }}
                    sx={{
                        '& .MuiInputBase-input::placeholder': {
                        fontSize: '0.78rem',
                        },
                    }}
                    />
                <Paper variant="outlined" sx={{ mt: 1, maxHeight: 170, overflowY: 'auto' }}>
                  {!memberSearching && memberResults.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ p: 1.5, textAlign: 'center' }}>
                      No users found.
                    </Typography>
                  ) : (
                    <List dense>
                      {memberResults.map((user) => {
                        const isAlreadyInGroup = selectedConversation.participants?.some(
                          (p) => String(p._id) === String(user._id)
                        );
                        return (
                          <ListItemButton
                            key={user._id}
                            disabled={isAlreadyInGroup}
                            onClick={() => handleAddMember(user)}
                          >
                            <ListItemText
                              primary={`${user.firstName} ${user.lastName} (${user.role})`}
                              secondary={`${user.email} • ${user.facultyId || ''}${
                                user.department?.code ? ` • ${user.department.code}` : ''
                              }`}
                            />
                            {isAlreadyInGroup ? (
                              <Chip icon={<Check />} label="Member" size="small" sx={{ height: 20 }} />
                            ) : (
                              <PersonAdd fontSize="small" color="primary" />
                            )}
                          </ListItemButton>
                        );
                      })}
                    </List>
                  )}
                </Paper>
              </Box>
            )}

            <Typography variant="subtitle2" gutterBottom>
              Members ({selectedConversation.participants?.length || 0})
            </Typography>
            <List dense>
              {selectedConversation.participants?.map((member) => {
                const isMemberAdmin =
                  String(selectedConversation.admin?._id || selectedConversation.admin || '') ===
                  String(member._id);
                const isCurrentUser = String(member._id) === currentUserId;

                return (
                  <ListItem
                    key={member._id}
                    secondaryAction={
                      isGroupAdmin && !isMemberAdmin ? (
                        <IconButton
                          edge="end"
                          color="error"
                          onClick={() => handleRemoveMember(member._id)}
                        >
                          <PersonRemove fontSize="small" />
                        </IconButton>
                      ) : null
                    }
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ width: 32, height: 32, fontSize: '0.85rem' }}>
                        {member.firstName?.[0]?.toUpperCase() || 'U'}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primaryTypographyProps={{ component: 'div' }}
                      primary={
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" fontWeight={600}>
                            {member.firstName} {member.lastName}
                            {isCurrentUser ? ' (You)' : ''}
                          </Typography>
                          {isMemberAdmin && (
                            <Chip label="Admin" size="small" color="primary" sx={{ height: 18 }} />
                          )}
                        </Stack>
                      }
                      secondary={`${member.email} • ${member.facultyId || ''}${
                        member.department?.code ? ` • ${member.department.code}` : ''
                      }`}
                    />
                  </ListItem>
                );
              })}
            </List>
          </DialogContent>
          <DialogActions sx={{ justifyContent: 'space-between', px: 2.5, py: 1.5 }}>
            {isGroupAdmin ? (
              <Button color="error" startIcon={<Delete />} onClick={handleDeleteGroup}>
                Delete Group
              </Button>
            ) : (
              <Button
                color="error"
                startIcon={<ExitToApp />}
                onClick={() => handleRemoveMember(currentUserId)}
              >
                Leave Group
              </Button>
            )}
            <Button onClick={() => setManageDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      )}
    </Paper>
  );
}