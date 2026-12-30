// client/src/components/ThemeProvider.jsx
import React, { createContext, useMemo, useState, useContext, useEffect, useCallback } from 'react';
import { createTheme, ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { SEASON_KEYS, SEASON_THEMES, resolveSeason } from '../utils/seasonTheme';

const ThemeToggleContext = createContext({
  toggleTheme: () => {},
  mode: 'light',
  season: 'winter',
  seasonOverride: 'auto',
  setSeasonOverride: () => {},
  seasonConfig: SEASON_THEMES.winter
});

export const useThemeToggle = () => useContext(ThemeToggleContext);

function getInitialMode() {
  try {
    const saved = localStorage.getItem('themeMode');
    return saved === 'dark' || saved === 'light' ? saved : 'light';
  } catch {
    return 'light';
  }
}

function getInitialSeasonOverride() {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlSeason = params.get('season');
    if (urlSeason === 'auto' || SEASON_KEYS.includes(urlSeason)) {
      return urlSeason;
    }
    const saved = localStorage.getItem('seasonOverride');
    if (saved === 'auto' || SEASON_KEYS.includes(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage/URL parsing errors
  }
  return 'auto';
}

export default function ThemeProvider({ children }) {
  const [mode, setMode] = useState(getInitialMode);
  const [seasonOverride, setSeasonOverrideState] = useState(getInitialSeasonOverride);

  const season = useMemo(() => resolveSeason(seasonOverride), [seasonOverride]);
  const seasonConfig = SEASON_THEMES[season] || SEASON_THEMES.winter;

  useEffect(() => {
    try {
      localStorage.setItem('themeMode', mode);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  const setSeasonOverride = useCallback((nextValue) => {
    const normalized =
      nextValue === 'auto' || SEASON_KEYS.includes(nextValue) ? nextValue : 'auto';
    setSeasonOverrideState(normalized);
    try {
      localStorage.setItem('seasonOverride', normalized);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const theme = useMemo(() => {
    const isDark = mode === 'dark';
    const paletteSet = isDark ? seasonConfig.dark : seasonConfig.light;
    const dividerColor = paletteSet.divider;
    const overlayShadow = isDark
      ? '0 8px 24px rgba(0, 0, 0, 0.45)'
      : '0 6px 20px rgba(15, 23, 42, 0.08)';
    const tableHeadBg = paletteSet.tableHead;
    const scrollbarThumb = isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(100, 116, 139, 0.28)';
    const scrollbarThumbHover = isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(100, 116, 139, 0.45)';

    return createTheme({
      palette: {
        mode,
        primary: paletteSet.primary,
        secondary: paletteSet.secondary,
        background: paletteSet.background,
        text: paletteSet.text,
        divider: dividerColor,
        success: {
          main: '#4caf50',
          light: '#81c784',
          dark: '#388e3c'
        },
        warning: {
          main: '#ff9800',
          light: '#ffb74d',
          dark: '#f57c00'
        },
        error: {
          main: '#f44336',
          light: '#e57373',
          dark: '#d32f2f'
        },
        info: {
          main: '#2196f3',
          light: '#64b5f6',
          dark: '#1976d2'
        }
      },
      typography: {
        fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
        h1: { fontWeight: 700, letterSpacing: '-0.02em' },
        h2: { fontWeight: 700, letterSpacing: '-0.015em' },
        h3: { fontWeight: 700, letterSpacing: '-0.01em' },
        h4: { fontWeight: 700, letterSpacing: '-0.01em' },
        h5: { fontWeight: 700, fontSize: '1.25rem' },
        h6: { fontWeight: 700, fontSize: '1.02rem' },
        subtitle1: { fontWeight: 600, fontSize: '0.92rem' },
        subtitle2: { fontWeight: 600, fontSize: '0.82rem' },
        body1: { fontWeight: 400, fontSize: '0.9rem' },
        body2: { fontWeight: 400, fontSize: '0.82rem' },
        caption: { fontSize: '0.74rem' },
        button: {
          fontWeight: 600,
          fontSize: '0.82rem',
          textTransform: 'none'
        }
      },
      // Base unit 4 keeps sx borderRadius (1.5 -> 6px, 2 -> 8px, 2.5 -> 10px) crisp
      shape: {
        borderRadius: 4
      },
      shadows: [
        'none',
        isDark ? '0 1px 2px rgba(0,0,0,0.35)' : '0 1px 2px rgba(15,23,42,0.04)',
        isDark ? '0 2px 4px rgba(0,0,0,0.38)' : '0 2px 6px rgba(15,23,42,0.05)',
        isDark ? '0 4px 8px rgba(0,0,0,0.4)' : '0 4px 10px rgba(15,23,42,0.06)',
        isDark ? '0 6px 12px rgba(0,0,0,0.42)' : '0 6px 14px rgba(15,23,42,0.07)',
        isDark ? '0 8px 16px rgba(0,0,0,0.44)' : '0 8px 18px rgba(15,23,42,0.08)',
        isDark ? '0 10px 20px rgba(0,0,0,0.45)' : '0 10px 22px rgba(15,23,42,0.09)',
        isDark ? '0 12px 24px rgba(0,0,0,0.46)' : '0 12px 26px rgba(15,23,42,0.1)',
        isDark ? '0 12px 26px rgba(0,0,0,0.48)' : '0 12px 28px rgba(15,23,42,0.1)',
        isDark ? '0 14px 28px rgba(0,0,0,0.48)' : '0 14px 30px rgba(15,23,42,0.11)',
        isDark ? '0 14px 30px rgba(0,0,0,0.5)' : '0 14px 32px rgba(15,23,42,0.11)',
        isDark ? '0 16px 32px rgba(0,0,0,0.5)' : '0 16px 34px rgba(15,23,42,0.12)',
        isDark ? '0 16px 34px rgba(0,0,0,0.52)' : '0 16px 36px rgba(15,23,42,0.12)',
        isDark ? '0 18px 36px rgba(0,0,0,0.52)' : '0 18px 38px rgba(15,23,42,0.13)',
        isDark ? '0 18px 38px rgba(0,0,0,0.54)' : '0 18px 40px rgba(15,23,42,0.13)',
        isDark ? '0 20px 40px rgba(0,0,0,0.54)' : '0 20px 42px rgba(15,23,42,0.14)',
        isDark ? '0 20px 42px rgba(0,0,0,0.56)' : '0 20px 44px rgba(15,23,42,0.14)',
        isDark ? '0 22px 44px rgba(0,0,0,0.56)' : '0 22px 46px rgba(15,23,42,0.15)',
        isDark ? '0 22px 46px rgba(0,0,0,0.58)' : '0 22px 48px rgba(15,23,42,0.15)',
        isDark ? '0 24px 48px rgba(0,0,0,0.58)' : '0 24px 50px rgba(15,23,42,0.16)',
        isDark ? '0 24px 50px rgba(0,0,0,0.6)' : '0 24px 52px rgba(15,23,42,0.16)',
        isDark ? '0 26px 52px rgba(0,0,0,0.6)' : '0 26px 54px rgba(15,23,42,0.17)',
        isDark ? '0 26px 54px rgba(0,0,0,0.62)' : '0 26px 56px rgba(15,23,42,0.17)',
        isDark ? '0 28px 56px rgba(0,0,0,0.62)' : '0 28px 58px rgba(15,23,42,0.18)',
        isDark ? '0 30px 60px rgba(0,0,0,0.64)' : '0 30px 60px rgba(15,23,42,0.18)'
      ],
      components: {
        MuiCssBaseline: {
          styleOverrides: {
            html: { colorScheme: mode },
            body: {
              WebkitFontSmoothing: 'antialiased',
              MozOsxFontSmoothing: 'grayscale',
              transition: 'background-color 0.25s ease, color 0.25s ease'
            },
            '*::-webkit-scrollbar': { width: 8, height: 8 },
            '*::-webkit-scrollbar-track': { background: 'transparent' },
            '*::-webkit-scrollbar-thumb': { backgroundColor: scrollbarThumb, borderRadius: 8 },
            '*::-webkit-scrollbar-thumb:hover': { backgroundColor: scrollbarThumbHover }
          }
        },
        MuiAppBar: {
          styleOverrides: {
            root: { borderRadius: 0, backgroundImage: 'none', boxShadow: 'none' }
          }
        },
        MuiDrawer: {
          styleOverrides: {
            paper: { borderRadius: 0, backgroundImage: 'none' }
          }
        },
        MuiPaper: {
          styleOverrides: {
            root: { borderRadius: 10, backgroundImage: 'none' },
            outlined: { borderColor: dividerColor }
          }
        },
        MuiCard: {
          defaultProps: { variant: 'outlined', elevation: 0 },
          styleOverrides: {
            root: {
              borderRadius: 10,
              backgroundImage: 'none',
              boxShadow: 'none',
              borderColor: dividerColor
            }
          }
        },
        MuiDialog: {
          styleOverrides: {
            paper: {
              borderRadius: 10,
              backgroundImage: 'none',
              border: `1px solid ${dividerColor}`,
              boxShadow: overlayShadow
            }
          }
        },
        MuiMenu: {
          styleOverrides: {
            paper: {
              borderRadius: 8,
              backgroundImage: 'none',
              border: `1px solid ${dividerColor}`,
              boxShadow: overlayShadow
            }
          }
        },
        MuiPopover: {
          styleOverrides: {
            paper: {
              borderRadius: 8,
              backgroundImage: 'none',
              border: `1px solid ${dividerColor}`,
              boxShadow: overlayShadow
            }
          }
        },
        MuiMenuItem: {
          styleOverrides: {
            root: { fontSize: '0.82rem', minHeight: 35, borderRadius: 6 }
          }
        },
        MuiButton: {
          defaultProps: { disableElevation: true },
          styleOverrides: {
            root: {
              borderRadius: 6,
              fontWeight: 600,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' }
            },
            sizeSmall: { padding: '5px 12px', minHeight: 32, fontSize: '0.78rem' },
            sizeMedium: { padding: '6px 16px', minHeight: 36, fontSize: '0.83rem' },
            sizeLarge: { padding: '8px 20px', minHeight: 40, fontSize: '0.88rem' },
            contained: { boxShadow: 'none', '&:hover': { boxShadow: 'none' } }
          }
        },
        MuiOutlinedInput: {
          styleOverrides: {
            root: { borderRadius: 6, fontSize: '0.84rem' },
            input: { '&::placeholder': { fontSize: '0.8rem' } }
          }
        },
        MuiInputLabel: {
          styleOverrides: { root: { fontSize: '0.84rem' } }
        },
        MuiChip: {
          styleOverrides: {
            root: { borderRadius: 8, fontWeight: 500 },
            sizeSmall: { fontSize: '0.72rem' }
          }
        },
        MuiTab: {
          styleOverrides: {
            root: { textTransform: 'none', fontWeight: 600, fontSize: '0.82rem', minHeight: 42 }
          }
        },
        MuiTabs: {
          styleOverrides: { root: { minHeight: 42 } }
        },
        MuiTableCell: {
          styleOverrides: {
            head: {
              fontWeight: 700,
              fontSize: '0.74rem',
              backgroundColor: tableHeadBg,
              color: paletteSet.text.secondary,
              borderBottomColor: dividerColor
            },
            body: { fontSize: '0.82rem', borderBottomColor: dividerColor }
          }
        },
        MuiAlert: {
          styleOverrides: { root: { borderRadius: 8, fontSize: '0.82rem' } }
        },
        MuiTooltip: {
          styleOverrides: {
            tooltip: { fontSize: '0.72rem', borderRadius: 6, padding: '5px 9px' }
          }
        },
        MuiLinearProgress: {
          styleOverrides: { root: { borderRadius: 6 }, bar: { borderRadius: 6 } }
        },
        MuiDivider: {
          styleOverrides: { root: { borderColor: dividerColor } }
        }
      }
    });
  }, [mode, seasonConfig]);

  const contextValue = useMemo(
    () => ({ toggleTheme, mode, season, seasonOverride, setSeasonOverride, seasonConfig }),
    [toggleTheme, mode, season, seasonOverride, setSeasonOverride, seasonConfig]
  );

  return (
    <ThemeToggleContext.Provider value={contextValue}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeToggleContext.Provider>
  );
}