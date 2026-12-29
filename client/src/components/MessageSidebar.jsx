import React, { useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';
import axios from '../config/axios';
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  IconButton,
  List,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Divider,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  Alert,
  Paper,
  Tooltip,
  CircularProgress,
  Tabs,
  Tab
} from '@mui/material';
import {
  Search,
  GroupAdd,
  Group,
  Close,
  Refresh,
  Check
} from '@mui/icons-material';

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

export default function MessageSidebar({
  conversations,
  selectedConversation,
  onSelectConversation,
  onConversationCreated,
  loadingConversations = false,
  onRefreshConversations,
  sx = {}
}) {
  const currentUserId = getCurrentUserId();

  // 0 = Chats, 1 = People
  const [activeTab, setActiveTab] = useState(0);

  // Search people to start a direct or self chat
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [chatError, setChatError] = useState('');

  // Create Group dialog state
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupUserSearch, setGroupUserSearch] = useState('');
  const [groupSearchResults, setGroupSearchResults] = useState([]);
  const [groupSearching, setGroupSearching] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [groupError, setGroupError] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);

  const showUserList = activeTab === 1 || searchQuery.trim().length > 0;

  // Fetch matching users when searching OR when People tab is active
  useEffect(() => {
    if (!showUserList) {
      setSearchResults([]);
      setSearchError('');
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError('');
      try {
        const res = await axios.get('/messages/users/search', {
          params: {
            query: searchQuery.trim(),
            includeSelf: 'true'
          }
        });
        if (!Array.isArray(res.data)) {
          throw new Error('Unexpected response from server. Check your API URL.');
        }
        if (!cancelled) {
          setSearchResults(res.data);
        }
      } catch (err) {
        console.error('[MessageSidebar] Search error:', err);
        if (!cancelled) {
          setSearchResults([]);
          setSearchError(err.message || 'Failed to load users');
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, showUserList]);

  // Load users inside Create Group dialog (loads everyone immediately when opened)
  useEffect(() => {
    if (!groupDialogOpen) {
      setGroupSearchResults([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setGroupSearching(true);
      try {
        const res = await axios.get('/messages/users/search', {
          params: {
            query: groupUserSearch.trim(),
            includeSelf: 'false'
          }
        });
        if (!Array.isArray(res.data)) {
          throw new Error('Unexpected response from server. Check your API URL.');
        }
        if (!cancelled) {
          setGroupSearchResults(res.data);
        }
      } catch (err) {
        console.error('[MessageSidebar] Group user search error:', err);
        if (!cancelled) {
          setGroupError(err.message || 'Failed to load users');
        }
      } finally {
        if (!cancelled) {
          setGroupSearching(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [groupUserSearch, groupDialogOpen]);

  const handleStartDirectChat = async (user) => {
    setChatError('');
    try {
      const res = await axios.post('/messages/conversations/direct', {
        userId: user._id,
        email: user.email
      });
      setSearchQuery('');
      setActiveTab(0);
      onConversationCreated(res.data);
    } catch (err) {
      console.error('[MessageSidebar] Start direct chat error:', err);
      setChatError(err.message || 'Failed to open chat');
    }
  };

  const handleToggleGroupMember = (user) => {
    setSelectedMembers((prev) => {
      const exists = prev.some((m) => m._id === user._id);
      if (exists) {
        return prev.filter((m) => m._id !== user._id);
      }
      return [...prev, user];
    });
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      setGroupError('Please enter a group name');
      return;
    }
    if (selectedMembers.length === 0) {
      setGroupError('Please add at least one member');
      return;
    }

    setCreatingGroup(true);
    setGroupError('');
    try {
      const res = await axios.post('/messages/conversations/group', {
        name: groupName.trim(),
        participantIds: selectedMembers.map((m) => m._id)
      });
      setGroupDialogOpen(false);
      setGroupName('');
      setGroupUserSearch('');
      setSelectedMembers([]);
      setActiveTab(0);
      onConversationCreated(res.data);
    } catch (err) {
      console.error('[MessageSidebar] Create group error:', err);
      setGroupError(err.message || 'Failed to create group');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleCloseGroupDialog = () => {
    setGroupDialogOpen(false);
    setGroupError('');
    setGroupUserSearch('');
  };

  const getOtherParticipant = (conv) =>
    conv.participants?.find((p) => String(p._id) !== currentUserId);

  return (
    <Box
      sx={{
        width: { xs: '100%', md: 340 },
        flexShrink: 0,
        borderRight: { xs: 'none', md: '1px solid' },
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.paper',
        ...sx
      }}
    >
      {/* Header */}
      <Box sx={{ px: 2, pt: 2, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Typography variant="h6" fontWeight={700}>
            Messages
          </Typography>
          {onRefreshConversations && (
            <Tooltip title="Refresh chats">
              <IconButton size="small" onClick={onRefreshConversations}>
                <Refresh fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
        <Tooltip title="Create Group">
          <Button
            size="small"
            variant="contained"
            startIcon={<GroupAdd />}
            onClick={() => setGroupDialogOpen(true)}
            sx={{ py: 0.6, px: 1.5, fontSize: '0.78rem' }}
          >
            New Group
          </Button>
        </Tooltip>
      </Box>

      {/* Search Bar */}
      <Box sx={{ px: 2, pb: 1 }}>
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
                {searching && <CircularProgress size={16} sx={{ mr: searchQuery ? 0.5 : 0 }} />}
                {searchQuery && (
                  <IconButton size="small" onClick={() => setSearchQuery('')}>
                    <Close fontSize="small" />
                  </IconButton>
                )}
              </InputAdornment>
            )
          }}
        />
      </Box>

      {/* Tabs: Chats vs People */}
      <Tabs
        value={activeTab}
        onChange={(_, v) => setActiveTab(v)}
        variant="fullWidth"
        sx={{ minHeight: 38, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <Tab label={`Chats (${conversations.length})`} sx={{ minHeight: 38, py: 0.5, fontSize: '0.82rem' }} />
        <Tab label="People" sx={{ minHeight: 38, py: 0.5, fontSize: '0.82rem' }} />
      </Tabs>

      {chatError && (
        <Alert severity="error" sx={{ m: 1 }} onClose={() => setChatError('')}>
          {chatError}
        </Alert>
      )}

      {/* Search / People List OR Conversations List */}
      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {showUserList ? (
          <Box sx={{ p: 1 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ px: 1.5, py: 0.5, display: 'block', fontWeight: 600 }}
            >
              {searching
                ? 'Searching users...'
                : searchQuery.trim()
                  ? `People matching "${searchQuery.trim()}" (${searchResults.length})`
                  : `All Users (${searchResults.length})`}
            </Typography>

            {searchError && (
              <Alert severity="error" sx={{ m: 1 }}>
                {searchError}
              </Alert>
            )}

            {!searching && !searchError && searchResults.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                No users found{searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}.
              </Typography>
            ) : (
              <List dense>
                {searchResults.map((user) => {
                  const isSelfUser = String(user._id) === currentUserId;
                  return (
                    <ListItemButton
                      key={user._id}
                      onClick={() => handleStartDirectChat(user)}
                      sx={{ borderRadius: 1.5, mb: 0.5, alignItems: 'flex-start' }}
                    >
                      <ListItemAvatar sx={{ mt: 0.5 }}>
                        <Avatar
                          sx={{
                            bgcolor: isSelfUser ? 'info.main' : 'primary.main',
                            width: 38,
                            height: 38,
                            fontSize: '0.95rem'
                          }}
                        >
                          {user.firstName?.[0]?.toUpperCase() || 'U'}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primaryTypographyProps={{ component: 'div' }}
                        secondaryTypographyProps={{ component: 'div' }}
                        primary={
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                            <Typography variant="subtitle2" fontWeight={600}>
                              {user.firstName} {user.lastName}
                              {isSelfUser ? ' (You)' : ''}
                            </Typography>
                            {isSelfUser && (
                              <Chip
                                label="Self"
                                size="small"
                                color="info"
                                variant="outlined"
                                sx={{ height: 18, fontSize: '0.65rem' }}
                              />
                            )}
                            {user.role && (
                              <Chip
                                label={user.role}
                                size="small"
                                sx={{ height: 18, fontSize: '0.65rem' }}
                              />
                            )}
                          </Stack>
                        }
                        secondary={
                          <Stack spacing={0.2} sx={{ mt: 0.25 }}>
                            <Typography variant="caption" color="text.secondary" noWrap>
                              {user.email}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {user.facultyId || 'No ID'}
                              {user.department?.name
                                ? ` • ${user.department.name}${user.department.code ? ` (${user.department.code})` : ''}`
                                : ''}
                            </Typography>
                          </Stack>
                        }
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            )}
          </Box>
        ) : loadingConversations && conversations.length === 0 ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
            <CircularProgress size={24} />
          </Box>
        ) : (
          <List sx={{ p: 1 }}>
            {conversations.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                No conversations yet. Switch to the People tab or create a group.
              </Typography>
            ) : (
              conversations.map((conv) => {
                const isSelf =
                  conv.isSelf || (!conv.isGroup && conv.participants?.length === 1);
                const other = !conv.isGroup
                  ? isSelf
                    ? conv.participants?.[0]
                    : getOtherParticipant(conv)
                  : null;
                const baseName =
                  `${other?.firstName || ''} ${other?.lastName || ''}`.trim() || 'User';
                const title = conv.isGroup
                  ? conv.name
                  : isSelf
                    ? `${baseName} (You)`
                    : baseName;
                const subtitle = conv.lastMessage?.text
                  ? `${conv.isGroup && conv.lastMessage.sender?.firstName ? `${conv.lastMessage.sender.firstName}: ` : ''}${conv.lastMessage.text}`
                  : isSelf
                    ? 'Message yourself'
                    : conv.isGroup
                      ? `${conv.participants?.length || 0} members`
                      : other?.email || '';
                const isSelected = selectedConversation?._id === conv._id;

                return (
                  <ListItemButton
                    key={conv._id}
                    selected={isSelected}
                    onClick={() => onSelectConversation(conv)}
                    sx={{ borderRadius: 1.5, mb: 0.5 }}
                  >
                    <ListItemAvatar>
                      <Avatar
                        sx={{
                          bgcolor: isSelf
                            ? 'info.main'
                            : conv.isGroup
                              ? 'secondary.main'
                              : 'primary.main'
                        }}
                      >
                        {conv.isGroup ? <Group /> : baseName.charAt(0).toUpperCase()}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primaryTypographyProps={{ component: 'div' }}
                      secondaryTypographyProps={{ component: 'div' }}
                      primary={
                        <Stack direction="row" spacing={0.75} alignItems="center">
                          <Typography variant="subtitle2" fontWeight={600} noWrap>
                            {title}
                          </Typography>
                          {isSelf && (
                            <Chip
                              label="Self"
                              size="small"
                              color="info"
                              variant="outlined"
                              sx={{ height: 18, fontSize: '0.65rem', flexShrink: 0 }}
                            />
                          )}
                        </Stack>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary" noWrap display="block">
                          {subtitle}
                        </Typography>
                      }
                    />
                  </ListItemButton>
                );
              })
            )}
          </List>
        )}
      </Box>

      {/* Create Group Dialog */}
      <Dialog open={groupDialogOpen} onClose={handleCloseGroupDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Group</DialogTitle>
        <DialogContent dividers>
          {groupError && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setGroupError('')}>
              {groupError}
            </Alert>
          )}

          <TextField
            fullWidth
            label="Group Name *"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            size="small"
            label="Search members (name, email, faculty ID, department)"
            value={groupUserSearch}
            onChange={(e) => setGroupUserSearch(e.target.value)}
            sx={{ mb: 1.5 }}
            InputProps={{
              endAdornment: groupSearching ? <CircularProgress size={16} /> : null
            }}
          />

          {selectedMembers.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                Selected Members ({selectedMembers.length})
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                {selectedMembers.map((member) => (
                  <Chip
                    key={member._id}
                    size="small"
                    label={`${member.firstName} ${member.lastName} (${member.email})`}
                    onDelete={() =>
                      setSelectedMembers((prev) => prev.filter((m) => m._id !== member._id))
                    }
                  />
                ))}
              </Stack>
            </Box>
          )}

          <Paper variant="outlined" sx={{ maxHeight: 220, overflowY: 'auto' }}>
            {!groupSearching && groupSearchResults.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                No users found.
              </Typography>
            ) : (
              <List dense>
                {groupSearchResults.map((user) => {
                  const isAdded = selectedMembers.some((m) => m._id === user._id);
                  return (
                    <ListItemButton
                      key={user._id}
                      selected={isAdded}
                      onClick={() => handleToggleGroupMember(user)}
                    >
                      <ListItemAvatar>
                        <Avatar sx={{ width: 32, height: 32, fontSize: '0.85rem' }}>
                          {user.firstName?.[0]?.toUpperCase() || 'U'}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={`${user.firstName} ${user.lastName} (${user.role})`}
                        secondary={`${user.email} • ${user.facultyId || ''}${
                          user.department?.code ? ` • ${user.department.code}` : ''
                        }`}
                      />
                      {isAdded && (
                        <Chip
                          icon={<Check />}
                          label="Added"
                          size="small"
                          color="primary"
                          sx={{ height: 22 }}
                        />
                      )}
                    </ListItemButton>
                  );
                })}
              </List>
            )}
          </Paper>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseGroupDialog} disabled={creatingGroup}>
            Cancel
          </Button>
          <Button variant="contained" onClick={handleCreateGroup} disabled={creatingGroup}>
            {creatingGroup ? 'Creating...' : 'Create Group'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}