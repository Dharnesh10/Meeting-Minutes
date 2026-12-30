// client/src/components/SeasonalBackground.jsx
import React from 'react';
import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useThemeToggle } from './ThemeProvider';
import { SEASON_THEMES } from '../utils/seasonTheme';

const SNOWFLAKES = [
  { left: '6%', size: 7, delay: '0s', duration: '18s', drift: 18 },
  { left: '14%', size: 5, delay: '-6s', duration: '22s', drift: -14 },
  { left: '24%', size: 8, delay: '-3s', duration: '20s', drift: 22 },
  { left: '34%', size: 4, delay: '-11s', duration: '25s', drift: -10 },
  { left: '46%', size: 6, delay: '-8s', duration: '19s', drift: 15 },
  { left: '58%', size: 5, delay: '-14s', duration: '23s', drift: -20 },
  { left: '69%', size: 8, delay: '-4s', duration: '17s', drift: 16 },
  { left: '78%', size: 5, delay: '-10s', duration: '21s', drift: -12 },
  { left: '86%', size: 7, delay: '-2s', duration: '24s', drift: 14 },
  { left: '93%', size: 6, delay: '-12s', duration: '19s', drift: -18 }
];

const FALLING_LEAVES = [
  { left: '8%', size: 12, delay: '0s', duration: '16s', drift: 48, alt: false },
  { left: '20%', size: 10, delay: '-7s', duration: '19s', drift: -36, alt: true },
  { left: '35%', size: 11, delay: '-3s', duration: '21s', drift: 42, alt: false },
  { left: '64%', size: 12, delay: '-9s', duration: '17s', drift: -40, alt: true },
  { left: '79%', size: 10, delay: '-5s', duration: '20s', drift: 34, alt: false },
  { left: '90%', size: 13, delay: '-12s', duration: '18s', drift: -44, alt: true }
];

const SPRING_PETALS = [
  { left: '7%', size: 10, delay: '0s', duration: '17s', drift: 40 },
  { left: '19%', size: 8, delay: '-5s', duration: '21s', drift: -32 },
  { left: '33%', size: 9, delay: '-9s', duration: '19s', drift: 28 },
  { left: '68%', size: 10, delay: '-2s', duration: '18s', drift: -34 },
  { left: '81%', size: 8, delay: '-11s', duration: '22s', drift: 30 },
  { left: '92%', size: 9, delay: '-6s', duration: '20s', drift: -26 }
];

const SUMMER_MOTES = [
  { left: '10%', bottom: '22%', size: 8, delay: '0s', duration: '11s' },
  { left: '22%', bottom: '36%', size: 6, delay: '-4s', duration: '14s' },
  { left: '38%', bottom: '18%', size: 5, delay: '-7s', duration: '13s' },
  { left: '66%', bottom: '26%', size: 7, delay: '-2s', duration: '12s' },
  { left: '78%', bottom: '42%', size: 5, delay: '-8s', duration: '15s' },
  { left: '89%', bottom: '30%', size: 9, delay: '-5s', duration: '13s' }
];

function WinterScene({ art, isLogin }) {
  return (
    <>
      {/* Gentle drifting snowflakes */}
      <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        {SNOWFLAKES.map((flake, idx) => (
          <Box
            key={idx}
            sx={{
              position: 'absolute',
              top: '-24px',
              left: flake.left,
              width: flake.size,
              height: flake.size,
              borderRadius: '50%',
              bgcolor: art.particle,
              opacity: isLogin ? 0.65 : 0.45,
              '--drift': `${flake.drift}px`,
              animation: `seasonFall ${flake.duration} linear ${flake.delay} infinite`,
              '@media (prefers-reduced-motion: reduce)': {
                animation: 'none',
                top: `${(idx * 9) % 80}%`
              }
            }}
          />
        ))}
      </Box>

      {/* Bottom full-width rolling snow hills */}
      <Box
        component="svg"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: { xs: 110, sm: 150, md: 190 }
        }}
      >
        <path
          d="M0 110 C260 55, 520 150, 780 105 C1060 58, 1260 120, 1440 85 L1440 240 L0 240 Z"
          fill={art.hillBack}
        />
        <path
          d="M0 160 C310 115, 620 198, 940 150 C1180 115, 1340 160, 1440 138 L1440 240 L0 240 Z"
          fill={art.hillFront}
        />
      </Box>

      {/* Left evergreen pine cluster */}
      <Box
        component="svg"
        viewBox="0 0 220 220"
        sx={{
          position: 'absolute',
          bottom: { xs: 28, md: 48 },
          left: { xs: -16, md: isLogin ? 56 : 290 },
          width: { xs: 130, sm: 170, md: 205 },
          height: 'auto',
          display: { xs: isLogin ? 'block' : 'none', sm: 'block' }
        }}
      >
        <rect x="64" y="176" width="12" height="32" rx="3" fill={art.trunk} />
        <path d="M70 46 L112 120 L28 120 Z" fill={art.treeBack} />
        <path d="M70 84 L120 158 L20 158 Z" fill={art.treeBack} />
        <path d="M70 118 L124 182 L16 182 Z" fill={art.treeBack} />
        <rect x="132" y="182" width="12" height="28" rx="3" fill={art.trunk} />
        <path d="M138 78 L172 138 L104 138 Z" fill={art.treeFront} />
        <path d="M138 112 L180 168 L96 168 Z" fill={art.treeFront} />
        <path d="M138 140 L184 190 L92 190 Z" fill={art.treeFront} />
      </Box>

      {/* Right hero minimalist snowman */}
      <Box
        component="svg"
        viewBox="0 0 260 250"
        sx={{
          position: 'absolute',
          bottom: { xs: 18, md: 36 },
          right: { xs: 6, sm: 28, md: isLogin ? 76 : 44 },
          width: { xs: 145, sm: 195, md: isLogin ? 240 : 190 },
          height: 'auto'
        }}
      >
        <rect x="48" y="188" width="10" height="28" rx="2.5" fill={art.trunk} />
        <path d="M53 96 L84 148 L22 148 Z" fill={art.treeBack} />
        <path d="M53 128 L90 176 L16 176 Z" fill={art.treeBack} />
        <path d="M53 152 L92 194 L14 194 Z" fill={art.treeBack} />

        <g transform="translate(158, 218)">
          <ellipse cx="0" cy="4" rx="52" ry="9" fill={art.hillBack} />

          {/* Twig arms */}
          <path
            d="M-24 -86 L-60 -106 M-48 -99 L-56 -116 M-45 -98 L-60 -93"
            stroke={art.trunk}
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M24 -86 L62 -110 M49 -102 L54 -120 M47 -101 L63 -98"
            stroke={art.trunk}
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Bottom snowball */}
          <circle cx="0" cy="-38" r="38" fill={art.snowmanBody} />
          <path d="M12 -74 A38 38 0 0 1 12 -2 A30 38 0 0 0 12 -74 Z" fill={art.snowmanShade} />

          {/* Middle snowball */}
          <circle cx="0" cy="-90" r="27" fill={art.snowmanBody} />
          <path d="M9 -115 A27 27 0 0 1 9 -65 A21 27 0 0 0 9 -115 Z" fill={art.snowmanShade} />

          {/* Buttons */}
          <circle cx="0" cy="-95" r="2.7" fill={art.snowmanFeature} />
          <circle cx="0" cy="-83" r="2.7" fill={art.snowmanFeature} />
          <circle cx="0" cy="-71" r="2.7" fill={art.snowmanFeature} />

          {/* Head */}
          <circle cx="0" cy="-129" r="19" fill={art.snowmanBody} />
          <path d="M6 -147 A19 19 0 0 1 6 -111 A15 19 0 0 0 6 -147 Z" fill={art.snowmanShade} />

          {/* Eyes */}
          <circle cx="-6.5" cy="-133" r="2.5" fill={art.snowmanFeature} />
          <circle cx="6.5" cy="-133" r="2.5" fill={art.snowmanFeature} />

          {/* Carrot nose */}
          <polygon points="0,-129 16,-125.5 0,-122" fill={art.snowmanNose} />

          {/* Scarf */}
          <rect x="-17" y="-113" width="34" height="9" rx="4.5" fill={art.snowmanScarf} />
          <rect
            x="6"
            y="-108"
            width="8.5"
            height="24"
            rx="3.5"
            transform="rotate(-8 6 -108)"
            fill={art.snowmanScarf}
          />
          <rect
            x="-2"
            y="-106"
            width="7.5"
            height="17"
            rx="3"
            transform="rotate(6 -2 -106)"
            fill={art.snowmanScarf}
          />

          {/* Top hat */}
          <rect x="-24" y="-147" width="48" height="5.5" rx="2.75" fill={art.snowmanHat} />
          <rect x="-14.5" y="-171" width="29" height="25" rx="4" fill={art.snowmanHat} />
          <rect x="-14.5" y="-154" width="29" height="5" fill={art.snowmanScarf} />
        </g>
      </Box>
    </>
  );
}

function SummerScene({ art, isLogin }) {
  return (
    <>
      <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        {SUMMER_MOTES.map((mote, idx) => (
          <Box
            key={idx}
            sx={{
              position: 'absolute',
              left: mote.left,
              bottom: mote.bottom,
              width: mote.size,
              height: mote.size,
              borderRadius: '50%',
              bgcolor: art.particle,
              opacity: isLogin ? 0.45 : 0.3,
              animation: `seasonFloat ${mote.duration} ease-in-out ${mote.delay} infinite`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' }
            }}
          />
        ))}
      </Box>

      {/* Matte layered flat sun */}
      <Box
        component="svg"
        viewBox="0 0 280 280"
        sx={{
          position: 'absolute',
          top: { xs: 56, md: isLogin ? 52 : 84 },
          right: { xs: -36, sm: 24, md: isLogin ? 80 : 48 },
          width: { xs: 170, sm: 210, md: isLogin ? 250 : 185 },
          height: 'auto'
        }}
      >
        <circle cx="140" cy="140" r="118" fill={art.sunRing} opacity="0.4" />
        <circle cx="140" cy="140" r="88" fill={art.sunRing} opacity="0.65" />
        <Box
          component="g"
          sx={{
            transformOrigin: '140px 140px',
            animation: 'seasonSlowSpin 60s linear infinite',
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' }
          }}
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <line
              key={i}
              x1="140"
              y1="18"
              x2="140"
              y2="34"
              stroke={art.sunCore}
              strokeWidth="4"
              strokeLinecap="round"
              transform={`rotate(${i * 30} 140 140)`}
              opacity="0.7"
            />
          ))}
        </Box>
        <circle cx="140" cy="140" r="56" fill={art.sunCore} />
      </Box>

      {/* Minimalist matte clouds */}
      <Box
        component="svg"
        viewBox="0 0 260 90"
        sx={{
          position: 'absolute',
          top: { xs: 84, md: 108 },
          left: { xs: -20, md: isLogin ? 72 : 300 },
          width: { xs: 150, sm: 200, md: 230 },
          height: 'auto',
          display: { xs: isLogin ? 'block' : 'none', sm: 'block' },
          animation: 'seasonFloat 18s ease-in-out infinite',
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' }
        }}
      >
        <path
          d="M46 68 H164 A20 20 0 0 0 162 28 A30 30 0 0 0 108 18 A24 24 0 0 0 66 32 A18 18 0 0 0 46 68 Z"
          fill={art.cloud}
        />
        <path
          d="M150 82 H230 A14 14 0 0 0 228 54 A19 19 0 0 0 194 48 A15 15 0 0 0 170 58 A12 12 0 0 0 150 82 Z"
          fill={art.cloud}
          opacity="0.8"
        />
      </Box>

      {/* Horizon waves & warm sand dune */}
      <Box
        component="svg"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: { xs: 105, sm: 145, md: 185 }
        }}
      >
        <path
          d="M0 108 Q180 78 360 108 T720 108 T1080 108 T1440 108 L1440 240 L0 240 Z"
          fill={art.waveBack}
        />
        <path
          d="M0 148 Q180 120 360 148 T720 148 T1080 148 T1440 148 L1440 240 L0 240 Z"
          fill={art.waveMid}
        />
        <path
          d="M0 192 C360 152, 820 218, 1440 176 L1440 240 L0 240 Z"
          fill={art.duneFront}
        />
      </Box>

      {/* Minimalist sailboat */}
      <Box
        component="svg"
        viewBox="0 0 120 110"
        sx={{
          position: 'absolute',
          bottom: { xs: 56, md: 82 },
          left: { xs: 16, md: isLogin ? 130 : 320 },
          width: { xs: 64, md: 92 },
          height: 'auto',
          display: { xs: isLogin ? 'block' : 'none', sm: 'block' }
        }}
      >
        <path d="M56 16 L56 76 L92 76 Z" fill={art.sail} />
        <path d="M50 32 L50 76 L26 76 Z" fill={art.sail} opacity="0.85" />
        <path d="M16 80 H102 L88 94 H30 Z" fill={art.hull} />
      </Box>
    </>
  );
}

function AutumnScene({ art, isLogin }) {
  return (
    <>
      <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        {FALLING_LEAVES.map((leaf, idx) => (
          <Box
            key={idx}
            component="svg"
            viewBox="0 0 24 24"
            sx={{
              position: 'absolute',
              top: '-28px',
              left: leaf.left,
              width: leaf.size * 1.6,
              height: leaf.size * 1.6,
              opacity: isLogin ? 0.65 : 0.42,
              '--drift': `${leaf.drift}px`,
              animation: `seasonLeafFall ${leaf.duration} linear ${leaf.delay} infinite`,
              '@media (prefers-reduced-motion: reduce)': {
                animation: 'none',
                top: `${14 + idx * 11}%`
              }
            }}
          >
            <path
              d="M12 2 C18 7, 21 13, 12 22 C3 13, 6 7, 12 2 Z"
              fill={leaf.alt ? art.particleAlt : art.particle}
            />
          </Box>
        ))}
      </Box>

      {/* Top-right arching autumn branch */}
      <Box
        component="svg"
        viewBox="0 0 320 180"
        sx={{
          position: 'absolute',
          top: { xs: 28, md: isLogin ? 0 : 52 },
          right: 0,
          width: { xs: 170, sm: 230, md: 285 },
          height: 'auto'
        }}
      >
        <path
          d="M320 22 C250 48, 195 72, 118 96 M215 62 C192 92, 178 106, 152 126"
          stroke={art.branch}
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="122" cy="95" rx="14" ry="8" transform="rotate(-24 122 95)" fill={art.canopyOne} />
        <ellipse cx="154" cy="124" rx="12" ry="7" transform="rotate(30 154 124)" fill={art.canopyTwo} />
        <ellipse cx="190" cy="68" rx="13" ry="7.5" transform="rotate(-40 190 68)" fill={art.canopyThree} />
        <ellipse cx="232" cy="54" rx="14" ry="8" transform="rotate(18 232 54)" fill={art.canopyTwo} />
        <ellipse cx="268" cy="36" rx="13" ry="7" transform="rotate(-14 268 36)" fill={art.canopyOne} />
      </Box>

      {/* Bottom warm rolling hills */}
      <Box
        component="svg"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: { xs: 105, sm: 145, md: 185 }
        }}
      >
        <path
          d="M0 116 C320 64, 620 156, 980 100 C1200 66, 1340 112, 1440 94 L1440 240 L0 240 Z"
          fill={art.hillBack}
        />
        <path
          d="M0 164 C350 120, 680 202, 1020 152 C1220 122, 1360 156, 1440 140 L1440 240 L0 240 Z"
          fill={art.hillFront}
        />
      </Box>

      {/* Left autumn tree cluster */}
      <Box
        component="svg"
        viewBox="0 0 220 220"
        sx={{
          position: 'absolute',
          bottom: { xs: 28, md: 46 },
          left: { xs: -18, md: isLogin ? 56 : 288 },
          width: { xs: 125, sm: 165, md: 195 },
          height: 'auto',
          display: { xs: isLogin ? 'block' : 'none', sm: 'block' }
        }}
      >
        <rect x="64" y="138" width="9" height="68" rx="3" fill={art.trunk} />
        <circle cx="68" cy="112" r="34" fill={art.canopyTwo} />
        <rect x="134" y="148" width="9" height="60" rx="3" fill={art.trunk} />
        <circle cx="138" cy="126" r="28" fill={art.canopyOne} />
      </Box>

      {/* Right autumn tree cluster */}
      <Box
        component="svg"
        viewBox="0 0 240 240"
        sx={{
          position: 'absolute',
          bottom: { xs: 22, md: 40 },
          right: { xs: -10, sm: 22, md: isLogin ? 68 : 40 },
          width: { xs: 135, sm: 185, md: isLogin ? 225 : 175 },
          height: 'auto'
        }}
      >
        <rect x="82" y="156" width="9" height="64" rx="3" fill={art.trunk} />
        <circle cx="86" cy="130" r="31" fill={art.canopyThree} />
        <rect x="160" y="130" width="11" height="90" rx="3.5" fill={art.trunk} />
        <circle cx="165" cy="96" r="44" fill={art.canopyOne} />
        <circle cx="144" cy="112" r="28" fill={art.canopyTwo} />
      </Box>
    </>
  );
}

function SpringScene({ art, isLogin }) {
  return (
    <>
      <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        {SPRING_PETALS.map((petal, idx) => (
          <Box
            key={idx}
            sx={{
              position: 'absolute',
              top: '-24px',
              left: petal.left,
              width: petal.size,
              height: petal.size * 1.4,
              borderRadius: '60% 60% 60% 20%',
              bgcolor: art.particle,
              opacity: isLogin ? 0.55 : 0.35,
              '--drift': `${petal.drift}px`,
              animation: `seasonLeafFall ${petal.duration} linear ${petal.delay} infinite`,
              '@media (prefers-reduced-motion: reduce)': {
                animation: 'none',
                top: `${12 + idx * 12}%`
              }
            }}
          />
        ))}
      </Box>

      {/* Top-right arching blossom branch */}
      <Box
        component="svg"
        viewBox="0 0 320 180"
        sx={{
          position: 'absolute',
          top: { xs: 28, md: isLogin ? 0 : 52 },
          right: 0,
          width: { xs: 170, sm: 230, md: 285 },
          height: 'auto'
        }}
      >
        <path
          d="M320 26 C248 52, 188 78, 108 104 M218 64 C194 94, 174 110, 146 130"
          stroke={art.branch}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        {[
          { x: 112, y: 102, r: 10, fill: art.petalMain },
          { x: 150, y: 128, r: 8.5, fill: art.petalSoft },
          { x: 188, y: 74, r: 11, fill: art.petalSoft },
          { x: 234, y: 54, r: 10, fill: art.petalMain },
          { x: 274, y: 38, r: 9, fill: art.petalSoft }
        ].map((b, i) => (
          <g key={i} transform={`translate(${b.x}, ${b.y})`}>
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy={-b.r * 0.6}
                rx={b.r * 0.48}
                ry={b.r * 0.62}
                transform={`rotate(${deg})`}
                fill={b.fill}
              />
            ))}
            <circle cx="0" cy="0" r={b.r * 0.25} fill={art.blossomCenter} />
          </g>
        ))}
      </Box>

      {/* Bottom rolling sage meadow hills */}
      <Box
        component="svg"
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        sx={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          width: '100%',
          height: { xs: 105, sm: 145, md: 185 }
        }}
      >
        <path
          d="M0 120 C300 72, 640 154, 980 104 C1210 70, 1340 112, 1440 96 L1440 240 L0 240 Z"
          fill={art.hillBack}
        />
        <path
          d="M0 166 C340 124, 680 198, 1020 152 C1220 124, 1360 158, 1440 142 L1440 240 L0 240 Z"
          fill={art.hillFront}
        />
      </Box>

      {/* Right botanical sprouts & blossoms */}
      <Box
        component="svg"
        viewBox="0 0 220 200"
        sx={{
          position: 'absolute',
          bottom: { xs: 16, md: 30 },
          right: { xs: 4, sm: 24, md: isLogin ? 76 : 42 },
          width: { xs: 120, sm: 165, md: isLogin ? 200 : 155 },
          height: 'auto'
        }}
      >
        <path
          d="M72 190 Q70 130 58 84 M70 142 Q46 132 38 112 M72 126 Q94 114 102 96"
          stroke={art.stem}
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="44" cy="118" rx="14" ry="7" transform="rotate(30 44 118)" fill={art.stem} />
        <ellipse cx="94" cy="102" rx="14" ry="7" transform="rotate(-32 94 102)" fill={art.stem} />
        <g transform="translate(58, 80)">
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-9"
              rx="6.5"
              ry="9"
              transform={`rotate(${deg})`}
              fill={art.petalMain}
            />
          ))}
          <circle cx="0" cy="0" r="3.5" fill={art.blossomCenter} />
        </g>

        <path
          d="M148 190 Q150 138 164 104 M150 150 Q128 140 122 124"
          stroke={art.stem}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="128" cy="130" rx="12" ry="6" transform="rotate(28 128 130)" fill={art.stem} />
        <g transform="translate(164, 100)">
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-7.5"
              rx="5.5"
              ry="7.5"
              transform={`rotate(${deg})`}
              fill={art.petalSoft}
            />
          ))}
          <circle cx="0" cy="0" r="3" fill={art.blossomCenter} />
        </g>
      </Box>
    </>
  );
}

export default function SeasonalBackground({ variant = 'app' }) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { season } = useThemeToggle();

  const seasonConfig = SEASON_THEMES[season] || SEASON_THEMES.winter;
  const art = isDark ? seasonConfig.art.dark : seasonConfig.art.light;
  const isLogin = variant === 'login';

  const baseOpacity = isLogin ? (isDark ? 0.34 : 0.42) : isDark ? 0.14 : 0.18;

  return (
    <Box
      aria-hidden="true"
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        opacity: baseOpacity,
        transition: 'opacity 0.35s ease',
        '@keyframes seasonFall': {
          '0%': { transform: 'translate3d(0, -10px, 0)' },
          '100%': { transform: 'translate3d(var(--drift, 16px), 108vh, 0)' }
        },
        '@keyframes seasonLeafFall': {
          '0%': { transform: 'translate3d(0, -10px, 0) rotate(0deg)' },
          '50%': { transform: 'translate3d(var(--drift, 32px), 52vh, 0) rotate(160deg)' },
          '100%': { transform: 'translate3d(0, 108vh, 0) rotate(320deg)' }
        },
        '@keyframes seasonFloat': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' }
        },
        '@keyframes seasonSlowSpin': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' }
        }
      }}
    >
      {season === 'winter' && <WinterScene art={art} isLogin={isLogin} />}
      {season === 'summer' && <SummerScene art={art} isLogin={isLogin} />}
      {season === 'autumn' && <AutumnScene art={art} isLogin={isLogin} />}
      {season === 'spring' && <SpringScene art={art} isLogin={isLogin} />}
    </Box>
  );
}