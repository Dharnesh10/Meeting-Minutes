import React, { useState, useEffect } from 'react';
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
  Tooltip
} from '@mui/material';
import {
  Search,
  GroupAdd,
  Group,
  Close,
  Email,
  Badge as BadgeIcon,
  Business
} from '@mui/icons-material';

export default function MessageSidebar({
  conversations,
  selectedConversation,
  onSelectConversation,
  onConversationCreated
}) {
  const currentUserId = localStorage.getItem('userId');

  // Search people to start a direct chat
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Create Group Dialog state
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupUserSearch, setGroupUserSearch] = useState('');
  const [groupSearchResults, setGroupSearchResults] = useState([]);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [groupError, setGroupError] = useState('');

  // Search users for direct chat
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        return;
      }
      setSearching(true);
      try {
        const res = await axios.get('/messages/users/search', {
          params: { query: searchQuery }
        });
        setSearchResults(res.data);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Search users inside Create Group dialog
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (groupUserSearch.trim().length < 2) {
        setGroupSearchResults([]);
        return;
      }
      try {
        const res = await axios.get('/messages/users/search', {
          params: { query: groupUserSearch }
        });
        setGroupSearchResults(res.data);
      } catch (err) {
        console.error('Group user search error:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [groupUserSearch]);

  const handleStartDirectChat = async (user) => {
    try {
      const res = await axios.post('/messages/conversations/direct', {
        email: user.email
      });
      setSearchQuery('');
      setSearchResults([]);
      onConversationCreated(res.data);
    } catch (err) {
      console.error('Start direct chat error:', err);
    }
  };

  const handleAddGroupMember = (user) => {
    if (!selectedMembers.some((m) => m._id === user._id)) {
      setSelectedMembers((prev) => [...prev, user]);
    }
    setGroupUserSearch('');
    setGroupSearchResults([]);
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

    try {
      const res = await axios.post('/messages/conversations/group', {
        name: groupName,
        participantIds: selectedMembers.map((m) => m._id)
      });
      setGroupDialogOpen(false);
      setGroupName('');
      setSelectedMembers([]);
      setGroupError('');
      onConversationCreated(res.data);
    } catch (err) {
      setGroupError(err.message || 'Failed to create group');
    }
  };

  const getOtherParticipant = (conv) =>
    conv.participants?.find((p) => p._id !== currentUserId);

  return (
    <Box
      sx={{
        width: { xs: '100%', md: 340 },
        borderRight: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        bgcolor: 'background.paper'
      }}
    >
      {/* Header */}
      <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6" fontWeight={700}>
          Messages
        </Typography>
        <Tooltip title="Create Group">
          <Button
            size="small"
            variant="contained"
            startIcon={<GroupAdd />}
            onClick={() => setGroupDialogOpen(true)}
            sx={{ py: 0.6, px: 1.5, fontSize: '0.8rem' }}
          >
            New Group
          </Button>
        </Tooltip>
      </Box>

      {/* Search Users Bar */}
      <Box sx={{ px: 2, pb: 1.5 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Search name, email, or faculty ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" />
              </InputAdornment>
            ),
            endAdornment: searchQuery && (
              <IconButton size="small" onClick={() => setSearchQuery('')}>
                <Close fontSize="small" />
              </IconButton>
            )
          }}
        />
      </Box>

      <Divider />

      {/* Search Results OR Conversations List */}
      <Box sx={{ flex: 1, overflowY: 'auto' }}>
        {searchQuery.trim().length >= 2 ? (
          <Box sx={{ p: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ px: 1.5, py: 0.5, display: 'block' }}>
              {searching ? 'Searching users...' : `People found (${searchResults.length})`}
            </Typography>
            {searchResults.length === 0 && !searching ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
                No users found matching "{searchQuery}"
              </Typography>
            ) : (
              <List dense>
                {searchResults.map((user) => (
                  <ListItemButton
                    key={user._id}
                    onClick={() => handleStartDirectChat(user)}
                    sx={{ borderRadius: 1.5, mb: 0.5, alignItems: 'flex-start' }}
                  >
                    <ListItemAvatar>
                      <Avatar sx={{ bgcolor: 'primary.main', width: 38, height: 38 }}>
                        {user.firstName?.[0]?.toUpperCase()}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                          <Typography variant="subtitle2" fontWeight={600}>
                            {user.firstName} {user.lastName}
                          </Typography>
                          <Chip label={user.role} size="small" sx={{ height: 18, fontSize: '0.65rem' }} />
                        </Stack>
                      }
                      secondary={
                        <Stack spacing={0.25} sx={{ mt: 0.25 }}>
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {user.email}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {user.facultyId}
                            {user.department?.code ? ` • ${user.department.name} (${user.department.code})` : ''}
                          </Typography>
                        </Stack>
                      }
                    />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Box>
        ) : (
          <List sx={{ p: 1 }}>
            {conversations.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
                No conversations yet. Search for a colleague above or create a group.
              </Typography>
            ) : (
              conversations.map((conv) => {
                const other = !conv.isGroup ? getOtherParticipant(conv) : null;
                const title = conv.isGroup
                  ? conv.name
                  : `${other?.firstName || ''} ${other?.lastName || ''}`.trim() || 'User';
                const subtitle = conv.lastMessage?.text
                  ? `${conv.isGroup ? `${conv.lastMessage.sender?.firstName}: ` : ''}${conv.lastMessage.text}`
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
                      <Avatar sx={{ bgcolor: conv.isGroup ? 'secondary.main' : 'primary.main' }}>
                        {conv.isGroup ? <Group /> : title.charAt(0).toUpperCase()}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primary={
                        <Typography variant="subtitle2" fontWeight={600} noWrap>
                          {title}
                        </Typography>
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
      <Dialog open={groupDialogOpen} onClose={() => setGroupDialogOpen(false)} maxWidth="sm" fullWidth>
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
            label="Search & Add Members (name, email, or faculty ID)"
            value={groupUserSearch}
            onChange={(e) => setGroupUserSearch(e.target.value)}
            sx={{ mb: 1.5 }}
          />

          {groupSearchResults.length > 0 && (
            <Paper variant="outlined" sx={{ maxHeight: 180, overflowY: 'auto', mb: 2 }}>
              <List dense>
                {groupSearchResults.map((user) => (
                  <ListItemButton key={user._id} onClick={() => handleAddGroupMember(user)}>
                    <ListItemText
                      primary={`${user.firstName} ${user.lastName} (${user.role})`}
                      secondary={`${user.email} • ${user.facultyId} • ${user.department?.code || ''}`}
                    />
                  </ListItemButton>
                ))}
              </List>
            </Paper>
          )}

          {selectedMembers.length > 0 && (
            <Stack direction="row" flexWrap="wrap" gap={1}>
              {selectedMembers.map((member) => (
                <Chip
                  key={member._id}
                  label={`${member.firstName} ${member.lastName} (${member.email})`}
                  onDelete={() =>
                    setSelectedMembers((prev) => prev.filter((m) => m._id !== member._id))
                  }
                />
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGroupDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateGroup}>
            Create Group
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}