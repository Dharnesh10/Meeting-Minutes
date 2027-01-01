import React, { useState, useEffect, useMemo } from 'react';
import { jwtDecode } from 'jwt-decode';
import { alpha } from '@mui/material/styles';
import axios from '../config/axios';
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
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
  Check,
  Call,
  Videocam,
  VideoCall,
  FiberManualRecord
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
  conversations = [],
  selectedConversation,
  onSelectConversation,
  onConversationCreated,
  loadingConversations = false,
  onRefreshConversations,
  activeConversationCalls = [],
  activeCallId = null,
  onJoinCall,
  onCallUser,
  onStartInstantMeet,
  sx = {}
}) {
  const currentUserId = getCurrentUserId();

  // 0 = Chats, 1 = People
  const [activeTab, setActiveTab] = useState(0);

  // Search people to start a direct/self chat or call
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

  const totalUnreadChats = useMemo(
    () => conversations.filter((c) => Number(c?.unreadCount || 0) > 0).length,
    [conversations]
  );

  const activeCallsByConversation = useMemo(() => {
    const map = new Map();
    for (const call of activeConversationCalls || []) {
      if (call?.conversation) {
        map.set(String(call.conversation), call);
      }
    }
    return map;
  }, [activeConversationCalls]);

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
    if (creatingGroup) return;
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
      <Box
        sx={{
          px: 2,
          pt: 2,
          pb: 1,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 0.75
        }}
      >
        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
          <Typography variant="h6" fontWeight={700} noWrap>
            Messages
          </Typography>
          {totalUnreadChats > 0 && (
            <Chip
              label={`${totalUnreadChats} unread`}
              size="small"
              color="primary"
              sx={{
                height: 20,
                fontSize: '0.68rem',
                fontWeight: 700,
                bgcolor: (theme) =>
                  theme.palette.mode === 'dark' ? 'primary.dark' : '#1e3a8a',
                color: '#fff'
              }}
            />
          )}
          {onRefreshConversations && (
            <Tooltip title="Refresh chats">
              <IconButton size="small" onClick={onRefreshConversations}>
                <Refresh fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>

        <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
          {onStartInstantMeet && (
            <Tooltip title="Start instant video meeting">
              <IconButton
                size="small"
                color="primary"
                onClick={onStartInstantMeet}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 1.5,
                  p: 0.55
                }}
              >
                <VideoCall fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title="Create Group">
            <Button
              size="small"
              variant="contained"
              startIcon={<GroupAdd sx={{ fontSize: '15px !important' }} />}
              onClick={() => setGroupDialogOpen(true)}
              sx={{
                px: 1.25,
                py: 0.5,
                minWidth: 'auto',
                fontSize: '0.75rem',
                lineHeight: 1.3,
                borderRadius: 1.5,
                '& .MuiButton-startIcon': {
                  mr: 0.5,
                  ml: -0.25
                }
              }}
            >
              Group
            </Button>
          </Tooltip>
        </Stack>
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
          sx={{
            '& input::placeholder': { fontSize: '11px !important' },
            '& input::-webkit-input-placeholder': { fontSize: '11px !important' },
            '& .MuiOutlinedInput-input::placeholder': { fontSize: '11px !important' }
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
                  const showCallActions = Boolean(onCallUser && !isSelfUser);

                  return (
                    <ListItem
                      key={user._id}
                      disablePadding
                      sx={{ mb: 0.5 }}
                      secondaryAction={
                        showCallActions ? (
                          <Stack direction="row" spacing={0.25}>
                            <Tooltip title={`Audio call ${user.firstName}`}>
                              <IconButton
                                size="small"
                                color="success"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onCallUser(user, 'audio');
                                }}
                              >
                                <Call sx={{ fontSize: 16 }} />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title={`Video call ${user.firstName}`}>
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onCallUser(user, 'video');
                                }}
                              >
                                <Videocam sx={{ fontSize: 17 }} />
                              </IconButton>
                            </Tooltip>
                          </Stack>
                        ) : null
                      }
                    >
                      <ListItemButton
                        onClick={() => handleStartDirectChat(user)}
                        sx={{
                          borderRadius: 1.5,
                          alignItems: 'flex-start',
                          pr: showCallActions ? 8.5 : 1.5
                        }}
                      >
                        <ListItemAvatar sx={{ mt: 0.5, minWidth: 48 }}>
                          <Avatar
                            sx={{
                              bgcolor: isSelfUser ? 'info.main' : 'primary.main',
                              width: 36,
                              height: 36,
                              fontSize: '0.9rem'
                            }}
                          >
                            {user.firstName?.[0]?.toUpperCase() || 'U'}
                          </Avatar>
                        </ListItemAvatar>
                        <ListItemText
                          primaryTypographyProps={{ component: 'div' }}
                          secondaryTypographyProps={{ component: 'div' }}
                          primary={
                            <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
                              <Typography variant="subtitle2" fontWeight={600} noWrap>
                                {user.firstName} {user.lastName}
                                {isSelfUser ? ' (You)' : ''}
                              </Typography>
                              {isSelfUser && (
                                <Chip
                                  label="Self"
                                  size="small"
                                  color="info"
                                  variant="outlined"
                                  sx={{ height: 17, fontSize: '0.62rem' }}
                                />
                              )}
                              {user.role && (
                                <Chip
                                  label={user.role}
                                  size="small"
                                  sx={{ height: 17, fontSize: '0.62rem' }}
                                />
                              )}
                            </Stack>
                          }
                          secondary={
                            <Stack spacing={0.2} sx={{ mt: 0.25 }}>
                              <Typography variant="caption" color="text.secondary" noWrap>
                                {user.email}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" noWrap>
                                {user.facultyId || 'No ID'}
                                {user.department?.name
                                  ? ` • ${user.department.name}${user.department.code ? ` (${user.department.code})` : ''}`
                                  : ''}
                              </Typography>
                            </Stack>
                          }
                        />
                      </ListItemButton>
                    </ListItem>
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
                const unreadCount = Number(conv.unreadCount || 0);
                const hasUnread = !isSelf && unreadCount > 0;
                const isSelected = selectedConversation?._id === conv._id;
                const liveCall = activeCallsByConversation.get(String(conv._id)) || null;
                const isUserInLiveCall =
                  Boolean(liveCall && activeCallId && String(activeCallId) === String(liveCall._id));

                const rightPadding = liveCall && onJoinCall ? 9 : hasUnread ? 6.5 : 1.5;

                return (
                  <ListItem
                    key={conv._id}
                    disablePadding
                    sx={{ mb: 0.5 }}
                    secondaryAction={
                      liveCall && onJoinCall ? (
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          {hasUnread && (
                            <Box
                              component="span"
                              sx={{
                                minWidth: 20,
                                height: 20,
                                px: 0.65,
                                borderRadius: 999,
                                bgcolor: (theme) =>
                                  theme.palette.mode === 'dark' ? 'primary.main' : '#1e3a8a',
                                color: '#fff',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                            >
                              {unreadCount > 99 ? '99+' : unreadCount}
                            </Box>
                          )}
                          <Button
                            size="small"
                            variant="contained"
                            color={isUserInLiveCall ? 'info' : 'success'}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJoinCall(liveCall);
                            }}
                            sx={{
                              px: 1.1,
                              py: 0.3,
                              minWidth: 'auto',
                              fontSize: '0.7rem',
                              lineHeight: 1.25,
                              borderRadius: 4
                            }}
                          >
                            {isUserInLiveCall ? 'Return' : 'Join'}
                          </Button>
                        </Stack>
                      ) : hasUnread ? (
                        <Box
                          component="span"
                          sx={{
                            minWidth: 22,
                            height: 22,
                            px: 0.7,
                            borderRadius: 999,
                            bgcolor: (theme) =>
                              theme.palette.mode === 'dark' ? 'primary.main' : '#1e3a8a',
                            color: '#fff',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </Box>
                      ) : null
                    }
                  >
                    <ListItemButton
                      selected={isSelected}
                      onClick={() => onSelectConversation(conv)}
                      sx={{
                        borderRadius: 1.5,
                        pr: rightPadding,
                        bgcolor: (theme) =>
                          hasUnread
                            ? alpha(
                                theme.palette.primary.main,
                                theme.palette.mode === 'dark' ? 0.16 : 0.07
                              )
                            : 'transparent',
                        '&.Mui-selected': {
                          bgcolor: (theme) =>
                            alpha(
                              theme.palette.primary.main,
                              theme.palette.mode === 'dark' ? 0.24 : 0.13
                            )
                        }
                      }}
                    >
                      <ListItemAvatar>
                        <Avatar
                          sx={{
                            bgcolor: isSelf
                              ? 'info.main'
                              : conv.isGroup
                                ? 'secondary.main'
                                : hasUnread
                                  ? '#1e3a8a'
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
                          <Stack direction="row" spacing={0.6} alignItems="center">
                            <Typography
                              variant="subtitle2"
                              noWrap
                              sx={{
                                fontWeight: hasUnread ? 800 : 600,
                                color: (theme) =>
                                  hasUnread
                                    ? theme.palette.mode === 'dark'
                                      ? '#93c5fd'
                                      : '#1e3a8a'
                                    : 'text.primary'
                              }}
                            >
                              {title}
                            </Typography>
                            {isSelf && (
                              <Chip
                                label="Self"
                                size="small"
                                color="info"
                                variant="outlined"
                                sx={{ height: 18, fontSize: '0.62rem', flexShrink: 0 }}
                              />
                            )}
                            {liveCall && (
                              <Chip
                                icon={
                                  <FiberManualRecord
                                    sx={{
                                      fontSize: '8px !important',
                                      color: 'success.main',
                                      animation: 'sidebarCallPulse 1.4s infinite'
                                    }}
                                  />
                                }
                                label={liveCall.joinedCount > 0 ? `Live ${liveCall.joinedCount}` : 'Live'}
                                size="small"
                                color="success"
                                variant="outlined"
                                sx={{ height: 18, fontSize: '0.62rem', flexShrink: 0 }}
                              />
                            )}
                          </Stack>
                        }
                        secondary={
                          <Typography
                            variant="caption"
                            noWrap
                            display="block"
                            sx={{
                              fontWeight: hasUnread ? 700 : 400,
                              color: (theme) =>
                                hasUnread
                                  ? theme.palette.mode === 'dark'
                                    ? '#bfdbfe'
                                    : '#1e40af'
                                  : 'text.secondary'
                            }}
                          >
                            {subtitle}
                          </Typography>
                        }
                      />
                    </ListItemButton>
                  </ListItem>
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
            size="small"
            placeholder="Group Name *"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            sx={{
              mb: 2,
              '& input::placeholder': { fontSize: '11px !important' },
              '& input::-webkit-input-placeholder': { fontSize: '11px !important' },
              '& .MuiOutlinedInput-input::placeholder': { fontSize: '11px !important' }
            }}
          />

          <TextField
            fullWidth
            size="small"
            placeholder="Search members (name, email, faculty ID, department)..."
            value={groupUserSearch}
            onChange={(e) => setGroupUserSearch(e.target.value)}
            InputProps={{
              endAdornment: groupSearching ? <CircularProgress size={16} /> : null
            }}
            sx={{
              mb: 1.5,
              '& input::placeholder': { fontSize: '11px !important' },
              '& input::-webkit-input-placeholder': { fontSize: '11px !important' },
              '& .MuiOutlinedInput-input::placeholder': { fontSize: '11px !important' }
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

      <style>
        {`
          @keyframes sidebarCallPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.35; }
          }
        `}
      </style>
    </Box>
  );
}