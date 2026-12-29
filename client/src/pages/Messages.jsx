import React, { useState, useEffect, useRef } from 'react';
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
  Divider,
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
  Alert
} from '@mui/material';
import {
  Send,
  Group,
  Settings,
  Delete,
  PersonRemove,
  PersonAdd
} from '@mui/icons-material';
import MessageSidebar from '../components/MessageSidebar';

export default function Messages() {
  const currentUserId = localStorage.getItem('userId');
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [manageDialogOpen, setManageDialogOpen] = useState(false);

  // Add member inside group management
  const [memberSearch, setMemberSearch] = useState('');
  const [memberResults, setMemberResults] = useState([]);
  const [groupActionError, setGroupActionError] = useState('');

  const messagesEndRef = useRef(null);

  const fetchConversations = async () => {
    try {
      const res = await axios.get('/messages/conversations');
      setConversations(res.data);
      if (selectedConversation) {
        const updated = res.data.find((c) => c._id === selectedConversation._id);
        if (updated) setSelectedConversation(updated);
      }
    } catch (err) {
      console.error('Fetch conversations error:', err);
    }
  };

  const fetchMessages = async (convId) => {
    try {
      const res = await axios.get(`/messages/conversations/${convId}/messages`);
      setMessages(res.data);
    } catch (err) {
      console.error('Fetch messages error:', err);
    }
  };

  // Initial load + poll conversations every 4s
  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 4000);
    return () => clearInterval(interval);
  }, []);

  // Poll active conversation messages every 2.5s
  useEffect(() => {
    if (!selectedConversation?._id) return;
    fetchMessages(selectedConversation._id);
    const interval = setInterval(() => fetchMessages(selectedConversation._id), 2500);
    return () => clearInterval(interval);
  }, [selectedConversation?._id]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Search users to add to existing group
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (memberSearch.trim().length < 2) {
        setMemberResults([]);
        return;
      }
      try {
        const res = await axios.get('/messages/users/search', {
          params: { query: memberSearch }
        });
        setMemberResults(res.data);
      } catch (err) {
        console.error(err);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [memberSearch]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;
    try {
      const res = await axios.post(`/messages/conversations/${selectedConversation._id}/messages`, {
        text: newMessage
      });
      setMessages((prev) => [...prev, res.data]);
      setNewMessage('');
      fetchConversations();
    } catch (err) {
      console.error('Send message error:', err);
    }
  };

  const handleAddMember = async (user) => {
    setGroupActionError('');
    try {
      const res = await axios.put(`/messages/conversations/${selectedConversation._id}/add-member`, {
        userId: user._id
      });
      setSelectedConversation(res.data);
      setMemberSearch('');
      setMemberResults([]);
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to add member');
    }
  };

  const handleRemoveMember = async (userId) => {
    setGroupActionError('');
    try {
      const res = await axios.put(`/messages/conversations/${selectedConversation._id}/remove-member`, {
        userId
      });
      setSelectedConversation(res.data);
      fetchConversations();
    } catch (err) {
      setGroupActionError(err.message || 'Failed to remove member');
    }
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm('Delete this group and all its messages?')) return;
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

  const otherUser =
    selectedConversation && !selectedConversation.isGroup
      ? selectedConversation.participants?.find((p) => p._id !== currentUserId)
      : null;

  const isGroupAdmin =
    selectedConversation?.isGroup &&
    (selectedConversation.admin?._id === currentUserId ||
      selectedConversation.admin === currentUserId);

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
      {/* Separate Message Sidebar */}
      <MessageSidebar
        conversations={conversations}
        selectedConversation={selectedConversation}
        onSelectConversation={setSelectedConversation}
        onConversationCreated={(conv) => {
          setSelectedConversation(conv);
          fetchConversations();
        }}
      />

      {/* Chat Area */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {!selectedConversation ? (
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Typography color="text.secondary">
              Select a conversation or search for a colleague to start chatting
            </Typography>
          </Box>
        ) : (
          <>
            {/* Chat Header */}
            <Box
              sx={{
                px: 2.5,
                py: 1.5,
                borderBottom: '1px solid',
                borderColor: 'divider',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Avatar sx={{ bgcolor: selectedConversation.isGroup ? 'secondary.main' : 'primary.main' }}>
                  {selectedConversation.isGroup ? (
                    <Group />
                  ) : (
                    otherUser?.firstName?.[0]?.toUpperCase() || 'U'
                  )}
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" fontWeight={700}>
                    {selectedConversation.isGroup
                      ? selectedConversation.name
                      : `${otherUser?.firstName || ''} ${otherUser?.lastName || ''}`}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {selectedConversation.isGroup
                      ? `${selectedConversation.participants?.length || 0} members`
                      : `${otherUser?.email || ''} • ${otherUser?.role || ''} ${
                          otherUser?.department?.code ? `(${otherUser.department.code})` : ''
                        }`}
                  </Typography>
                </Box>
              </Stack>

              {selectedConversation.isGroup && (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Settings />}
                  onClick={() => setManageDialogOpen(true)}
                >
                  Manage Group
                </Button>
              )}
            </Box>

            {/* Messages Feed */}
            <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {messages.map((msg) => {
                const isMine = msg.sender?._id === currentUserId;
                return (
                  <Box
                    key={msg._id}
                    sx={{
                      alignSelf: isMine ? 'flex-end' : 'flex-start',
                      maxWidth: '70%'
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
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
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
              })}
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
                placeholder="Type a message..."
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

      {/* Manage Group Dialog (Add/Remove Members + Delete Group) */}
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
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Add Member
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search by name, email, or faculty ID..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                />
                {memberResults.length > 0 && (
                  <Paper variant="outlined" sx={{ mt: 1, maxHeight: 160, overflowY: 'auto' }}>
                    <List dense>
                      {memberResults.map((user) => (
                        <ListItemButton key={user._id} onClick={() => handleAddMember(user)}>
                          <ListItemText
                            primary={`${user.firstName} ${user.lastName} (${user.role})`}
                            secondary={`${user.email} • ${user.facultyId} • ${user.department?.code || ''}`}
                          />
                          <PersonAdd fontSize="small" color="primary" />
                        </ListItemButton>
                      ))}
                    </List>
                  </Paper>
                )}
              </Box>
            )}

            <Typography variant="subtitle2" gutterBottom>
              Members ({selectedConversation.participants?.length || 0})
            </Typography>
            <List dense>
              {selectedConversation.participants?.map((member) => {
                const isMemberAdmin =
                  selectedConversation.admin?._id === member._id ||
                  selectedConversation.admin === member._id;

                return (
                  <ListItem
                    key={member._id}
                    secondaryAction={
                      isGroupAdmin && !isMemberAdmin ? (
                        <IconButton edge="end" color="error" onClick={() => handleRemoveMember(member._id)}>
                          <PersonRemove fontSize="small" />
                        </IconButton>
                      ) : null
                    }
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ width: 32, height: 32 }}>
                        {member.firstName?.[0]?.toUpperCase()}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" fontWeight={600}>
                            {member.firstName} {member.lastName}
                          </Typography>
                          {isMemberAdmin && <Chip label="Admin" size="small" color="primary" sx={{ height: 18 }} />}
                        </Stack>
                      }
                      secondary={`${member.email} • ${member.facultyId || ''} ${
                        member.department?.code ? `• ${member.department.code}` : ''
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
              <Box />
            )}
            <Button onClick={() => setManageDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      )}
    </Paper>
  );
}