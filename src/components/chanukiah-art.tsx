/* Drawings shared by the /chanukah page and its share-picture route. */

export const CANDLE_H = 42;
export const VIEW_W = 400;
export const VIEW_H = 320;

export type Pt = { x: number; y: number };
export type Style = {
  name: string;
  cups: Pt[]; // 8 candle cups, left to right as the viewer sees them
  shamash: Pt;
  body: (m: Metal) => JSX.Element;
};

export type Metal = { name: string; main: string; dark: string; inner: string };
export const METALS: Metal[] = [
  { name: 'Brass', main: '#c99a4a', dark: '#8a6528', inner: '#6e4f1f' },
  { name: 'Silver', main: '#c9ccd1', dark: '#7d828a', inner: '#4d5258' },
  { name: 'Gold', main: '#e8c25c', dark: '#a07a1e', inner: '#7a5a14' },
  { name: 'Copper', main: '#c77a4e', dark: '#86482a', inner: '#5e321d' },
];
// Candle paint colors. Each candle can be any of these.
export const CANDLE_COLORS = [
  { name: 'White', hex: '#f3ead8' },
  { name: 'Light blue', hex: '#a9d0f5' },
  { name: 'Blue', hex: '#4f86d9' },
  { name: 'Red', hex: '#d9534f' },
  { name: 'Orange', hex: '#f0a35e' },
  { name: 'Yellow', hex: '#f2d66b' },
  { name: 'Green', hex: '#7cc46d' },
  { name: 'Purple', hex: '#9b7fe0' },
  { name: 'Pink', hex: '#ef8fb5' },
  { name: 'Silver', hex: '#c9ccd1' },
];
export const candleHex = (c: number | undefined) => (CANDLE_COLORS[c ?? 0] ?? CANDLE_COLORS[0]).hex;
export const STYLES: Style[] = [
  {
    name: 'Classic branches',
    cups: [40, 80, 120, 160, 240, 280, 320, 360].map((x) => ({ x, y: 120 })),
    shamash: { x: 200, y: 92 },
    body: (m) => (
      <g fill="none" stroke={m.main} strokeWidth={7} strokeLinecap="round">
        {[1, 2, 3, 4].map((k) => (
          <path key={k} d={`M ${200 - 40 * k} 120 A ${40 * k} ${40 * k} 0 0 0 ${200 + 40 * k} 120`} />
        ))}
        <line x1={200} y1={92} x2={200} y2={282} />
        <path d="M 150 296 Q 200 266 250 296 Z" fill={m.main} stroke={m.dark} strokeWidth={2} />
      </g>
    ),
  },
  {
    name: 'Straight row',
    cups: Array.from({ length: 8 }, (_, i) => ({ x: 30 + i * 40, y: 170 })),
    shamash: { x: 366, y: 120 },
    body: (m) => (
      <g stroke={m.dark} strokeWidth={2} fill={m.main}>
        <rect x={14} y={170} width={320} height={14} rx={6} />
        <rect x={352} y={120} width={28} height={64} rx={6} />
        <rect x={60} y={184} width={10} height={90} />
        <rect x={290} y={184} width={10} height={90} />
        <rect x={40} y={272} width={280} height={14} rx={6} />
      </g>
    ),
  },
  {
    name: 'Wall plaque',
    cups: Array.from({ length: 8 }, (_, i) => ({ x: 52 + i * 42.3, y: 236 })),
    shamash: { x: 200, y: 140 },
    body: (m) => (
      <g stroke={m.dark} strokeWidth={2} fill={m.main}>
        <path d="M 22 290 L 22 150 Q 200 40 378 150 L 378 290 Z" opacity={0.9} />
        <path d="M 40 280 L 40 160 Q 200 66 360 160 L 360 280 Z" fill={m.inner} opacity={0.55} />
        <rect x={180} y={140} width={40} height={10} rx={4} />
        <rect x={28} y={236} width={344} height={14} rx={5} />
      </g>
    ),
  },
];

export const wick = (p: Pt): Pt => ({ x: p.x, y: p.y - CANDLE_H });

export function Flame({ at, scale = 1 }: { at: Pt; scale?: number }) {
  const s = scale;
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${s})`} className="flame">
      <ellipse cx={0} cy={-10} rx={16} ry={20} fill="url(#halo)" />
      <path d="M 0 -22 C 7 -12 7 -4 0 0 C -7 -4 -7 -12 0 -22 Z" fill="#ffcf6b" />
      <path d="M 0 -13 C 3 -8 3 -3 0 -1 C -3 -3 -3 -8 0 -13 Z" fill="#fff6d8" />
    </g>
  );
}

export function Candle({ base, lit, color = '#f3ead8', flameScale = 1 }: { base: Pt; lit: boolean; color?: string; flameScale?: number }) {
  return (
    <g>
      <rect x={base.x - 6} y={base.y - CANDLE_H} width={12} height={CANDLE_H} rx={3} fill={color} />
      <line x1={base.x} y1={base.y - CANDLE_H} x2={base.x} y2={base.y - CANDLE_H - 5} stroke="#2b1d10" strokeWidth={2} />
      {lit && <Flame at={wick(base)} scale={flameScale} />}
    </g>
  );
}

export type Lit = { id: string; night: number; style: number; metal?: number; colors?: number[]; at: number; mine?: boolean };

// A small, fully lit chanukiah for the background field.
export function MiniChanukiah({ lit, unlit = false, bodyOpacity = 0.45 }: { lit: Lit; unlit?: boolean; bodyOpacity?: number }) {
  const st = STYLES[lit.style] ?? STYLES[0];
  const n = Math.min(Math.max(lit.night, 1), 8);
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} width="100%" height="100%" overflow="visible" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="halo">
          <stop offset="0%" stopColor="#ffd27a" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#ffd27a" stopOpacity={0} />
        </radialGradient>
      </defs>
      <g opacity={bodyOpacity}>{st.body(METALS[lit.metal ?? 0] ?? METALS[0])}</g>
      {Array.from({ length: n }, (_, k) => 8 - n + k).map((i) => (
        <Candle key={i} base={st.cups[i]} lit={!unlit} flameScale={1.8} color={candleHex(lit.colors?.[i])} />
      ))}
      <Candle base={st.shamash} lit={!unlit} flameScale={1.8} color="#e6dcc6" />
    </svg>
  );
}

