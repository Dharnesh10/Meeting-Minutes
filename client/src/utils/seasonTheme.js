// client/src/utils/seasonTheme.js
export const SEASON_KEYS = ['winter', 'spring', 'summer', 'autumn'];

// JavaScript Date.prototype.getMonth() indices: 0 = Jan ... 11 = Dec
// Swap indices 2, 3, 4 to 'summer' if you prefer Indian seasonal months.
export const MONTH_TO_SEASON = {
  0: 'winter',   // Jan
  1: 'winter',   // Feb
  2: 'spring',   // Mar
  3: 'spring',   // Apr
  4: 'spring',   // May
  5: 'summer',   // Jun
  6: 'summer',   // Jul
  7: 'summer',   // Aug
  8: 'autumn',   // Sep
  9: 'autumn',   // Oct
  10: 'autumn',  // Nov
  11: 'winter'   // Dec
};

export const SEASON_THEMES = {
  winter: {
    key: 'winter',
    label: 'Winter',
    monthsLabel: 'Dec – Feb',
    tagline: 'Winter Edition',
    light: {
      primary: { main: '#5268c9', light: '#7b8fe0', dark: '#3e52a8', contrastText: '#ffffff' },
      secondary: { main: '#64748b', contrastText: '#ffffff' },
      background: { default: '#f2f5fb', paper: '#ffffff' },
      text: { primary: '#1e293b', secondary: '#5f6f86' },
      divider: '#dce4f0',
      tableHead: '#f6f8fc'
    },
    dark: {
      primary: { main: '#8ea4f8', light: '#b0c0fb', dark: '#667eea', contrastText: '#0f172a' },
      secondary: { main: '#94a3b8', contrastText: '#0f172a' },
      background: { default: '#0e121b', paper: '#151b26' },
      text: { primary: '#e2e8f0', secondary: '#94a3b8' },
      divider: '#252f42',
      tableHead: '#1c2433'
    },
    art: {
      light: {
        hillBack: '#c8d6ed',
        hillFront: '#dce6f5',
        treeBack: '#7e93b3',
        treeFront: '#5d7394',
        trunk: '#6c7a8d',
        snowmanBody: '#f8fafc',
        snowmanShade: '#d5e0ef',
        snowmanHat: '#39465c',
        snowmanScarf: '#be6456',
        snowmanNose: '#d47c3a',
        snowmanFeature: '#2f3b4f',
        particle: '#8fa6cc'
      },
      dark: {
        hillBack: '#1f2b42',
        hillFront: '#283652',
        treeBack: '#2d3f5e',
        treeFront: '#384d70',
        trunk: '#435572',
        snowmanBody: '#d9e3f2',
        snowmanShade: '#a4b5d1',
        snowmanHat: '#232d40',
        snowmanScarf: '#c97668',
        snowmanNose: '#d9894c',
        snowmanFeature: '#1e2636',
        particle: '#9eb6de'
      }
    }
  },
  spring: {
    key: 'spring',
    label: 'Spring',
    monthsLabel: 'Mar – May',
    tagline: 'Spring Edition',
    light: {
      primary: { main: '#3c7f6c', light: '#5fa08c', dark: '#2c6454', contrastText: '#ffffff' },
      secondary: { main: '#b86e82', contrastText: '#ffffff' },
      background: { default: '#f3f8f6', paper: '#ffffff' },
      text: { primary: '#1e293b', secondary: '#5a6f69' },
      divider: '#d8e6e0',
      tableHead: '#f5faf8'
    },
    dark: {
      primary: { main: '#7cc2ac', light: '#a0d6c5', dark: '#549c86', contrastText: '#0c1f1a' },
      secondary: { main: '#d99aad', contrastText: '#211116' },
      background: { default: '#0e1513', paper: '#151e1b' },
      text: { primary: '#e2ece8', secondary: '#92a8a0' },
      divider: '#253530',
      tableHead: '#1b2723'
    },
    art: {
      light: {
        hillBack: '#bddbcf',
        hillFront: '#d6e9e1',
        stem: '#5c8f7c',
        branch: '#7a635b',
        petalMain: '#d98ea2',
        petalSoft: '#e8b6c4',
        blossomCenter: '#d8a64d',
        particle: '#d98ea2'
      },
      dark: {
        hillBack: '#1f362e',
        hillFront: '#28453b',
        stem: '#508270',
        branch: '#6e5c55',
        petalMain: '#c97f93',
        petalSoft: '#a8697b',
        blossomCenter: '#d4a34c',
        particle: '#d48da1'
      }
    }
  },
  summer: {
    key: 'summer',
    label: 'Summer',
    monthsLabel: 'Jun – Aug',
    tagline: 'Summer Edition',
    light: {
      primary: { main: '#2a7b9b', light: '#549cb8', dark: '#1e5f7a', contrastText: '#ffffff' },
      secondary: { main: '#c98a2e', contrastText: '#ffffff' },
      background: { default: '#f7f5ef', paper: '#ffffff' },
      text: { primary: '#1e293b', secondary: '#616d78' },
      divider: '#e3dfd3',
      tableHead: '#faf8f2'
    },
    dark: {
      primary: { main: '#72bdd8', light: '#99d1e5', dark: '#4898b5', contrastText: '#0b1d26' },
      secondary: { main: '#e2b15d', contrastText: '#231908' },
      background: { default: '#0f1419', paper: '#161d24' },
      text: { primary: '#e6ebf0', secondary: '#96a5b4' },
      divider: '#26323e',
      tableHead: '#1c2630'
    },
    art: {
      light: {
        sunCore: '#e0a03e',
        sunRing: '#edd09c',
        waveBack: '#bad8e6',
        waveMid: '#cfe4ee',
        duneFront: '#e7d9bf',
        cloud: '#dfebf0',
        sail: '#f5f2eb',
        hull: '#5a7d8f',
        particle: '#d99e3f'
      },
      dark: {
        sunCore: '#d49a3d',
        sunRing: '#4e4228',
        waveBack: '#1f3947',
        waveMid: '#264657',
        duneFront: '#3c3426',
        cloud: '#24313d',
        sail: '#b9cad6',
        hull: '#4f6d80',
        particle: '#e0ad58'
      }
    }
  },
  autumn: {
    key: 'autumn',
    label: 'Autumn',
    monthsLabel: 'Sep – Nov',
    tagline: 'Autumn Edition',
    light: {
      primary: { main: '#a64f2f', light: '#c87353', dark: '#833a20', contrastText: '#ffffff' },
      secondary: { main: '#b8832d', contrastText: '#ffffff' },
      background: { default: '#faf5f0', paper: '#ffffff' },
      text: { primary: '#29211d', secondary: '#6f6159' },
      divider: '#e8ddd3',
      tableHead: '#fcf8f4'
    },
    dark: {
      primary: { main: '#e08e6b', light: '#ebb095', dark: '#bf6c49', contrastText: '#21120c' },
      secondary: { main: '#d8a657', contrastText: '#21180a' },
      background: { default: '#13100e', paper: '#1c1714' },
      text: { primary: '#eee6df', secondary: '#ad9f94' },
      divider: '#302722',
      tableHead: '#241e1a'
    },
    art: {
      light: {
        hillBack: '#e2c5ab',
        hillFront: '#eedbc9',
        trunk: '#6e5244',
        canopyOne: '#c46a42',
        canopyTwo: '#d49546',
        canopyThree: '#a64e32',
        branch: '#7d5d4e',
        particle: '#c46a42',
        particleAlt: '#d49546'
      },
      dark: {
        hillBack: '#36271f',
        hillFront: '#453126',
        trunk: '#5d473b',
        canopyOne: '#9b5435',
        canopyTwo: '#ad7a38',
        canopyThree: '#7d3b27',
        branch: '#6e5346',
        particle: '#cf7a52',
        particleAlt: '#d49f4f'
      }
    }
  }
};

export function getSeasonByMonth(monthIndex = new Date().getMonth()) {
  return MONTH_TO_SEASON[monthIndex] || 'winter';
}

export function resolveSeason(override) {
  if (override && SEASON_KEYS.includes(override)) {
    return override;
  }
  return getSeasonByMonth();
}