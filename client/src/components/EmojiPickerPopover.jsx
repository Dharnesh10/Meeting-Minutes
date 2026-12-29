import React, { useState, useMemo, useEffect } from 'react';
import {
  Popover,
  Box,
  Typography,
  TextField,
  InputAdornment,
  IconButton,
  Tabs,
  Tab,
  Tooltip,
  Divider,
  Stack
} from '@mui/material';
import {
  Search,
  Close,
  History,
  SentimentSatisfiedAlt,
  ThumbUp,
  Favorite,
  Celebration,
  WorkOutline,
  LocalCafe
} from '@mui/icons-material';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

const RECENT_STORAGE_KEY = 'chat_recent_emojis';
const MAX_RECENT = 16;

const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: <SentimentSatisfiedAlt sx={{ fontSize: 18 }} />,
    emojis: [
      { char: '😀', name: 'grinning happy smile' },
      { char: '😃', name: 'smiley happy joy' },
      { char: '😄', name: 'smile laugh happy' },
      { char: '😁', name: 'grin beam teeth' },
      { char: '😆', name: 'laugh squint xd' },
      { char: '😅', name: 'sweat smile relief nervous' },
      { char: '🤣', name: 'rofl laugh floor funny' },
      { char: '😂', name: 'joy laugh tears funny' },
      { char: '🙂', name: 'slightly smiling ok' },
      { char: '😉', name: 'wink flirt' },
      { char: '😊', name: 'blush smile warm' },
      { char: '😇', name: 'angel halo innocent' },
      { char: '🥰', name: 'love hearts smiling adore' },
      { char: '😍', name: 'heart eyes love crush' },
      { char: '🤩', name: 'star struck wow excited' },
      { char: '😘', name: 'kiss blowing heart' },
      { char: '😋', name: 'yum delicious tongue' },
      { char: '😜', name: 'wink tongue playful crazy' },
      { char: '🤪', name: 'zany goofy silly' },
      { char: '🤔', name: 'thinking hmm curious' },
      { char: '🫡', name: 'salute respect yes sir' },
      { char: '🤫', name: 'shush quiet secret' },
      { char: '😐', name: 'neutral meh blank' },
      { char: '🙄', name: 'eye roll annoyed' },
      { char: '😏', name: 'smirk sly' },
      { char: '😌', name: 'relieved peaceful calm' },
      { char: '😴', name: 'sleepy tired zzz' },
      { char: '🥳', name: 'party celebrate birthday' },
      { char: '😎', name: 'cool sunglasses' },
      { char: '🤓', name: 'nerd glasses study' },
      { char: '🧐', name: 'monocle inspect' },
      { char: '😮', name: 'surprised wow oh' },
      { char: '😲', name: 'astonished shocked' },
      { char: '🥺', name: 'pleading puppy eyes' },
      { char: '😢', name: 'cry sad tear' },
      { char: '😭', name: 'sob crying loud sad' },
      { char: '😤', name: 'triumph huff frustrated' },
      { char: '😠', name: 'angry mad' },
      { char: '🤯', name: 'mind blown shocked' },
      { char: '😱', name: 'scream scared omg' },
      { char: '🤝', name: 'handshake deal agree' },
      { char: '🤗', name: 'hug warm hands' }
    ]
  },
  {
    id: 'gestures',
    label: 'Hands & People',
    icon: <ThumbUp sx={{ fontSize: 18 }} />,
    emojis: [
      { char: '👍', name: 'thumbs up yes ok like good' },
      { char: '👎', name: 'thumbs down no dislike bad' },
      { char: '👌', name: 'ok hand perfect nice' },
      { char: '✌️', name: 'peace victory two' },
      { char: '🤞', name: 'crossed fingers luck hope' },
      { char: '🤟', name: 'love you gesture' },
      { char: '🤘', name: 'rock on horns' },
      { char: '👏', name: 'clap applause bravo congrats' },
      { char: '🙌', name: 'raised hands hooray praise' },
      { char: '🙏', name: 'please thank you pray namaste' },
      { char: '💪', name: 'muscle strong biceps power' },
      { char: '👋', name: 'wave hello hi bye' },
      { char: '🤚', name: 'raised hand stop' },
      { char: '✋', name: 'hand high five stop' },
      { char: '☝️', name: 'point up one' },
      { char: '👉', name: 'point right next' },
      { char: '👈', name: 'point left back' },
      { char: '👇', name: 'point down below' },
      { char: '✍️', name: 'writing note pen' },
      { char: '🫡', name: 'salute ok' },
      { char: '🙋', name: 'raise hand volunteer question' },
      { char: '🤦', name: 'facepalm oops' },
      { char: '🤷', name: 'shrug dunno maybe' },
      { char: '👀', name: 'eyes looking watch see' },
      { char: '🧠', name: 'brain smart idea think' },
      { char: '🫶', name: 'heart hands love thanks' }
    ]
  },
  {
    id: 'hearts',
    label: 'Hearts & Symbols',
    icon: <Favorite sx={{ fontSize: 18 }} />,
    emojis: [
      { char: '❤️', name: 'red heart love' },
      { char: '🧡', name: 'orange heart' },
      { char: '💛', name: 'yellow heart' },
      { char: '💚', name: 'green heart' },
      { char: '💙', name: 'blue heart' },
      { char: '💜', name: 'purple heart' },
      { char: '🖤', name: 'black heart' },
      { char: '🤍', name: 'white heart' },
      { char: '💔', name: 'broken heart sad' },
      { char: '💖', name: 'sparkling heart' },
      { char: '💯', name: 'hundred perfect score 100' },
      { char: '🔥', name: 'fire hot lit awesome' },
      { char: '⭐', name: 'star favorite' },
      { char: '🌟', name: 'glowing star shine' },
      { char: '✨', name: 'sparkles magic shiny' },
      { char: '⚡', name: 'lightning bolt fast energy' },
      { char: '✅', name: 'check mark done yes approved' },
      { char: '❌', name: 'cross wrong no cancel' },
      { char: '⚠️', name: 'warning alert caution' },
      { char: '❗', name: 'exclamation important' },
      { char: '❓', name: 'question mark ask' },
      { char: '➕', name: 'plus add' },
      { char: '💬', name: 'speech bubble chat talk' },
      { char: '🔔', name: 'bell reminder notification' },
      { char: '🚀', name: 'rocket launch fast ship' },
      { char: '🎯', name: 'target goal bullseye' }
    ]
  },
  {
    id: 'celebration',
    label: 'Celebrate',
    icon: <Celebration sx={{ fontSize: 18 }} />,
    emojis: [
      { char: '🎉', name: 'party popper congrats celebrate' },
      { char: '🎊', name: 'confetti celebration' },
      { char: '🎈', name: 'balloon birthday' },
      { char: '🎁', name: 'gift present surprise' },
      { char: '🎂', name: 'birthday cake' },
      { char: '🏆', name: 'trophy winner champion award' },
      { char: '🥇', name: 'gold medal first' },
      { char: '🥈', name: 'silver medal second' },
      { char: '🥉', name: 'bronze medal third' },
      { char: '🎵', name: 'music note song' },
      { char: '🎶', name: 'music notes melody' },
      { char: '🎤', name: 'mic microphone sing voice' },
      { char: '🎧', name: 'headphones audio listen' },
      { char: '🏏', name: 'cricket bat ball sport' },
      { char: '⚽', name: 'soccer football sport' },
      { char: '🎮', name: 'game controller play' },
      { char: '🎬', name: 'movie clapper film' },
      { char: '📸', name: 'camera photo flash' },
      { char: '🌈', name: 'rainbow color' },
      { char: '☀️', name: 'sun sunny bright morning' },
      { char: '🌙', name: 'moon night goodnight' },
      { char: '🌺', name: 'flower hibiscus' }
    ]
  },
  {
    id: 'work',
    label: 'Work & Study',
    icon: <WorkOutline sx={{ fontSize: 18 }} />,
    emojis: [
      { char: '💻', name: 'laptop computer code work' },
      { char: '🖥️', name: 'desktop monitor screen' },
      { char: '📱', name: 'phone mobile call' },
      { char: '📞', name: 'telephone call audio' },
      { char: '📹', name: 'video camera call meeting' },
      { char: '📧', name: 'email mail inbox' },
      { char: '📅', name: 'calendar schedule date meeting' },
      { char: '⏰', name: 'alarm clock time deadline' },
      { char: '⏳', name: 'hourglass waiting pending' },
      { char: '📝', name: 'memo note write minutes' },
      { char: '📋', name: 'clipboard checklist tasks' },
      { char: '📌', name: 'pushpin pin important' },
      { char: '📎', name: 'paperclip attach file' },
      { char: '📁', name: 'folder directory files' },
      { char: '📄', name: 'document page file pdf' },
      { char: '📊', name: 'chart graph analytics data' },
      { char: '📈', name: 'growth chart up trend' },
      { char: '💡', name: 'light bulb idea tip' },
      { char: '🔍', name: 'search magnifying glass find' },
      { char: '🔒', name: 'lock secure private' },
      { char: '🔑', name: 'key access password' },
      { char: '⚙️', name: 'gear settings config' },
      { char: '🎓', name: 'graduation cap college study' },
      { char: '📚', name: 'books library read' }
    ]
  },
  {
    id: 'food',
    label: 'Food & Drink',
    icon: <LocalCafe sx={{ fontSize: 18 }} />,
    emojis: [
      { char: '☕', name: 'coffee tea chai break' },
      { char: '🍵', name: 'tea green cup' },
      { char: '🥤', name: 'drink soda cup juice' },
      { char: '💧', name: 'water drop hydrate' },
      { char: '🍕', name: 'pizza slice' },
      { char: '🍔', name: 'burger' },
      { char: '🍟', name: 'fries' },
      { char: '🌮', name: 'taco' },
      { char: '🍜', name: 'noodles ramen' },
      { char: '🍛', name: 'curry rice food' },
      { char: '🍲', name: 'pot food stew' },
      { char: '🍱', name: 'bento lunch box' },
      { char: '🍦', name: 'ice cream dessert' },
      { char: '🍩', name: 'donut sweet' },
      { char: '🍫', name: 'chocolate sweet' },
      { char: '🍿', name: 'popcorn movie snack' },
      { char: '🍎', name: 'apple fruit' },
      { char: '🍌', name: 'banana fruit' },
      { char: '🥭', name: 'mango fruit' },
      { char: '🍇', name: 'grapes fruit' }
    ]
  }
];

function loadRecentEmojis() {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => typeof item === 'string' && item.length > 0 && item.length <= 16).slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function saveRecentEmoji(emoji) {
  try {
    const current = loadRecentEmojis();
    const updated = [emoji, ...current.filter((e) => e !== emoji)].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [emoji];
  }
}

export default function EmojiPickerPopover({
  anchorEl,
  open,
  onClose,
  onSelect,
  closeOnSelect = true,
  showQuickBar = false,
  activeEmojis = [],
  anchorOrigin = { vertical: 'top', horizontal: 'left' },
  transformOrigin = { vertical: 'bottom', horizontal: 'left' }
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryIndex, setCategoryIndex] = useState(0);
  const [recentEmojis, setRecentEmojis] = useState(() => loadRecentEmojis());

  useEffect(() => {
    if (open) {
      setRecentEmojis(loadRecentEmojis());
      setSearchQuery('');
    }
  }, [open]);

  const activeSet = useMemo(() => new Set(activeEmojis || []), [activeEmojis]);

  const allUniqueEmojis = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const cat of EMOJI_CATEGORIES) {
      for (const item of cat.emojis) {
        if (!seen.has(item.char)) {
          seen.add(item.char);
          list.push(item);
        }
      }
    }
    return list;
  }, []);

  const displayedEmojis = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return EMOJI_CATEGORIES[categoryIndex]?.emojis || [];
    }
    return allUniqueEmojis.filter(
      (item) => item.name.toLowerCase().includes(q) || item.char.includes(q)
    );
  }, [searchQuery, categoryIndex, allUniqueEmojis]);

  const handlePick = (emoji) => {
    const updated = saveRecentEmoji(emoji);
    setRecentEmojis(updated);
    onSelect?.(emoji);
    if (closeOnSelect) {
      onClose?.();
    }
  };

  return (
    <Popover
      open={Boolean(open && anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={anchorOrigin}
      transformOrigin={transformOrigin}
      PaperProps={{
        sx: {
          width: { xs: 'calc(100vw - 24px)', sm: 328 },
          maxWidth: 340,
          borderRadius: 2.5,
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'divider'
        }
      }}
    >
      {/* Optional Quick Reactions Strip */}
      {showQuickBar && (
        <>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ px: 1.25, py: 0.9, bgcolor: 'action.hover' }}
          >
            {QUICK_REACTIONS.map((emoji) => {
              const isSelected = activeSet.has(emoji);
              return (
                <IconButton
                  key={emoji}
                  size="small"
                  onClick={() => handlePick(emoji)}
                  sx={{
                    fontSize: '1.25rem',
                    width: 38,
                    height: 38,
                    borderRadius: 2,
                    bgcolor: isSelected ? 'primary.main' : 'transparent',
                    color: 'inherit',
                    transition: 'transform 0.12s ease',
                    '&:hover': {
                      bgcolor: isSelected ? 'primary.dark' : 'action.selected',
                      transform: 'scale(1.16)'
                    }
                  }}
                >
                  {emoji}
                </IconButton>
              );
            })}
          </Stack>
          <Divider />
        </>
      )}

      {/* Search Bar */}
      <Box sx={{ p: 1.25, pb: 0.75 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Search emojis..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search sx={{ fontSize: 16, color: 'text.secondary' }} />
              </InputAdornment>
            ),
            endAdornment: searchQuery ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearchQuery('')}>
                  <Close sx={{ fontSize: 15 }} />
                </IconButton>
              </InputAdornment>
            ) : null
          }}
          sx={{
            '& input': { fontSize: '0.82rem', py: 0.75 },
            '& input::placeholder': { fontSize: '11px !important' },
            '& input::-webkit-input-placeholder': { fontSize: '11px !important' },
            '& .MuiOutlinedInput-input::placeholder': { fontSize: '11px !important' }
          }}
        />
      </Box>

      {/* Category Tabs (hidden while actively searching) */}
      {!searchQuery.trim() && (
        <Tabs
          value={categoryIndex}
          onChange={(_, idx) => setCategoryIndex(idx)}
          variant="fullWidth"
          sx={{
            minHeight: 36,
            borderBottom: '1px solid',
            borderColor: 'divider',
            '& .MuiTab-root': {
              minWidth: 0,
              minHeight: 36,
              py: 0.5,
              px: 0.5
            }
          }}
        >
          {EMOJI_CATEGORIES.map((cat) => (
            <Tab
              key={cat.id}
              icon={
                <Tooltip title={cat.label}>
                  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                    {cat.icon}
                  </Box>
                </Tooltip>
              }
            />
          ))}
        </Tabs>
      )}

      {/* Scrollable Emoji Grid */}
      <Box sx={{ height: 224, overflowY: 'auto', p: 1 }}>
        {/* Recent Row */}
        {!searchQuery.trim() && recentEmojis.length > 0 && categoryIndex === 0 && (
          <Box sx={{ mb: 1 }}>
            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ px: 0.5, mb: 0.5 }}>
              <History sx={{ fontSize: 13, color: 'text.secondary' }} />
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                Recent
              </Typography>
            </Stack>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(8, 1fr)',
                gap: 0.25
              }}
            >
              {recentEmojis.slice(0, 8).map((emoji) => {
                const isSelected = activeSet.has(emoji);
                return (
                  <IconButton
                    key={`recent-${emoji}`}
                    size="small"
                    onClick={() => handlePick(emoji)}
                    sx={{
                      fontSize: '1.25rem',
                      width: 34,
                      height: 34,
                      borderRadius: 1.5,
                      bgcolor: isSelected ? 'action.selected' : 'transparent',
                      '&:hover': { bgcolor: 'action.hover', transform: 'scale(1.12)' },
                      transition: 'transform 0.1s ease'
                    }}
                  >
                    {emoji}
                  </IconButton>
                );
              })}
            </Box>
            <Divider sx={{ my: 0.75 }} />
          </Box>
        )}

        <Typography
          variant="caption"
          color="text.secondary"
          fontWeight={600}
          sx={{ px: 0.5, mb: 0.5, display: 'block' }}
        >
          {searchQuery.trim()
            ? `Results (${displayedEmojis.length})`
            : EMOJI_CATEGORIES[categoryIndex]?.label}
        </Typography>

        {displayedEmojis.length === 0 ? (
          <Typography variant="caption" color="text.secondary" sx={{ p: 3, display: 'block', textAlign: 'center' }}>
            No emojis matching "{searchQuery.trim()}"
          </Typography>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(8, 1fr)',
              gap: 0.25
            }}
          >
            {displayedEmojis.map((item) => {
              const isSelected = activeSet.has(item.char);
              return (
                <Tooltip key={`${item.char}-${item.name}`} title={item.name.split(' ')[0]} enterDelay={450}>
                  <IconButton
                    size="small"
                    onClick={() => handlePick(item.char)}
                    sx={{
                      fontSize: '1.25rem',
                      width: 34,
                      height: 34,
                      borderRadius: 1.5,
                      bgcolor: isSelected ? 'action.selected' : 'transparent',
                      '&:hover': { bgcolor: 'action.hover', transform: 'scale(1.12)' },
                      transition: 'transform 0.1s ease'
                    }}
                  >
                    {item.char}
                  </IconButton>
                </Tooltip>
              );
            })}
          </Box>
        )}
      </Box>
    </Popover>
  );
}