import Head from 'next/head';
import { useEffect, useMemo, useRef, useState } from 'react';

/* ------------------------------------------------------------------
   Chanukah — slice 1: one chanukiah, lit by tapping or dragging the shamash.
   Nothing is saved yet. Test any night with ?night=1..8
------------------------------------------------------------------- */

// Chanukah 5787 begins at sundown Friday, Dec 4 2026.
const FIRST_EVENING = { y: 2026, m: 11, d: 4 }; // month is 0-based
// Evenings run from noon to noon, so lighting late at night still counts as that night.
const NEW_NIGHT_HOUR = 12;

const CANDLE_H = 42;
const VIEW_W = 400;
const VIEW_H = 320;

type Pt = { x: number; y: number };
type Style = {
  name: string;
  cups: Pt[]; // 8 candle cups, left to right as the viewer sees them
  shamash: Pt;
  body: JSX.Element;
};

const BRASS = '#c99a4a';
const BRASS_DARK = '#8a6528';

const STYLES: Style[] = [
  {
    name: 'Classic branches',
    cups: [40, 80, 120, 160, 240, 280, 320, 360].map((x) => ({ x, y: 120 })),
    shamash: { x: 200, y: 92 },
    body: (
      <g fill="none" stroke={BRASS} strokeWidth={7} strokeLinecap="round">
        {[1, 2, 3, 4].map((k) => (
          <path key={k} d={`M ${200 - 40 * k} 120 A ${40 * k} ${40 * k} 0 0 0 ${200 + 40 * k} 120`} />
        ))}
        <line x1={200} y1={92} x2={200} y2={282} />
        <path d="M 150 296 Q 200 266 250 296 Z" fill={BRASS} stroke={BRASS_DARK} strokeWidth={2} />
      </g>
    ),
  },
  {
    name: 'Straight row',
    cups: Array.from({ length: 8 }, (_, i) => ({ x: 30 + i * 40, y: 170 })),
    shamash: { x: 366, y: 120 },
    body: (
      <g stroke={BRASS_DARK} strokeWidth={2}>
        <rect x={14} y={170} width={320} height={14} rx={6} fill={BRASS} />
        <rect x={352} y={120} width={28} height={64} rx={6} fill={BRASS} />
        <rect x={60} y={184} width={10} height={90} fill={BRASS} />
        <rect x={290} y={184} width={10} height={90} fill={BRASS} />
        <rect x={40} y={272} width={280} height={14} rx={6} fill={BRASS} />
      </g>
    ),
  },
  {
    name: 'Wall plaque',
    cups: Array.from({ length: 8 }, (_, i) => ({ x: 52 + i * 42.3, y: 236 })),
    shamash: { x: 200, y: 140 },
    body: (
      <g stroke={BRASS_DARK} strokeWidth={2}>
        <path d="M 22 290 L 22 150 Q 200 40 378 150 L 378 290 Z" fill={BRASS} opacity={0.9} />
        <path d="M 40 280 L 40 160 Q 200 66 360 160 L 360 280 Z" fill="#6e4f1f" opacity={0.55} />
        <rect x={180} y={140} width={40} height={10} rx={4} fill={BRASS} />
        <rect x={28} y={236} width={344} height={14} rx={5} fill={BRASS} />
      </g>
    ),
  },
];

function nightFor(now: Date): number {
  const start = new Date(FIRST_EVENING.y, FIRST_EVENING.m, FIRST_EVENING.d, NEW_NIGHT_HOUR);
  const days = Math.floor((now.getTime() - start.getTime()) / 86_400_000);
  return days + 1; // <1 = not yet, >8 = over
}

const wick = (p: Pt): Pt => ({ x: p.x, y: p.y - CANDLE_H });

function Flame({ at, scale = 1 }: { at: Pt; scale?: number }) {
  const s = scale;
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${s})`} className="flame">
      <ellipse cx={0} cy={-10} rx={16} ry={20} fill="url(#halo)" />
      <path d="M 0 -22 C 7 -12 7 -4 0 0 C -7 -4 -7 -12 0 -22 Z" fill="#ffcf6b" />
      <path d="M 0 -13 C 3 -8 3 -3 0 -1 C -3 -3 -3 -8 0 -13 Z" fill="#fff6d8" />
    </g>
  );
}

function Candle({ base, lit, color = '#f3ead8', flameScale = 1 }: { base: Pt; lit: boolean; color?: string; flameScale?: number }) {
  return (
    <g>
      <rect x={base.x - 6} y={base.y - CANDLE_H} width={12} height={CANDLE_H} rx={3} fill={color} />
      <line x1={base.x} y1={base.y - CANDLE_H} x2={base.x} y2={base.y - CANDLE_H - 5} stroke="#2b1d10" strokeWidth={2} />
      {lit && <Flame at={wick(base)} scale={flameScale} />}
    </g>
  );
}

/* Gentle background music, made in the browser (no audio files):
   a soft drone with a slow plucked melody in the Ahava Rabbah mode on D. */
class MoodMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private drones: OscillatorNode[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextAt = 0;
  private step = 0;
  playing = false;

  // D Eb F# G A Bb C, over two octaves
  private scale = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19];

  start() {
    if (this.playing) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.bus = this.ctx.createGain();
      const delay = this.ctx.createDelay();
      delay.delayTime.value = 0.45;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.35;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.3;
      this.bus.connect(this.master);
      this.bus.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(this.master);
    }
    const ctx = this.ctx!;
    ctx.resume();
    this.master!.gain.cancelScheduledValues(ctx.currentTime);
    this.master!.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.master!.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 2);
    this.drones = [73.42, 110].map((f) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      o.connect(g).connect(this.master!);
      o.start();
      return o;
    });
    this.nextAt = ctx.currentTime + 0.5;
    this.playing = true;
    this.timer = setInterval(() => this.schedule(), 200);
  }

  stop() {
    if (!this.playing || !this.ctx) return;
    const ctx = this.ctx;
    this.playing = false;
    if (this.timer) clearInterval(this.timer);
    this.master!.gain.cancelScheduledValues(ctx.currentTime);
    this.master!.gain.setValueAtTime(this.master!.gain.value, ctx.currentTime);
    this.master!.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    const drones = this.drones;
    setTimeout(() => drones.forEach((o) => o.stop()), 700);
  }

  private schedule() {
    const ctx = this.ctx!;
    while (this.nextAt < ctx.currentTime + 0.6) {
      if (Math.random() > 0.18) {
        this.step = Math.min(this.scale.length - 1, Math.max(0, this.step + Math.floor(Math.random() * 5) - 2));
        this.pluck(293.66 * Math.pow(2, this.scale[this.step] / 12), this.nextAt);
      }
      this.nextAt += 0.7 + Math.random() * 0.7;
    }
  }

  private pluck(freq: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    o.connect(f).connect(g).connect(this.bus!);
    o.start(t);
    o.stop(t + 2.7);
  }
}

type Lit = { id: string; night: number; style: number; at: number; mine?: boolean };

// Talks to /api/chanukiot (swapped for a pretend store in the chat preview).
const api = {
  async list(night: number): Promise<Lit[]> {
    const r = await fetch(`/api/chanukiot?night=${night}`);
    return r.ok ? (await r.json()).items : [];
  },
  async add(night: number, style: number): Promise<Lit | null> {
    const r = await fetch('/api/chanukiot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ night, style }),
    });
    return r.ok ? (await r.json()).item : null;
  },
};

// A small, fully lit chanukiah for the background field.
function MiniChanukiah({ lit }: { lit: Lit }) {
  const st = STYLES[lit.style] ?? STYLES[0];
  const n = Math.min(Math.max(lit.night, 1), 8);
  return (
    <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} width="100%" height="100%" overflow="visible">
      <g opacity={0.45}>{st.body}</g>
      {Array.from({ length: n }, (_, k) => 8 - n + k).map((i) => (
        <Candle key={i} base={st.cups[i]} lit flameScale={1.8} color="#b8ad98" />
      ))}
      <Candle base={st.shamash} lit flameScale={1.8} color="#b8ad98" />
    </svg>
  );
}

// Same id always lands in the same spot: a loose grid with a little jitter.
function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}
const CELL_W = 104;
const CELL_H = 96;

const BLESSINGS = [
  {
    he: 'בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו, וְצִוָּנוּ לְהַדְלִיק נֵר חֲנֻכָּה.',
    tr: 'Baruch atah Adonai, Eloheinu melech ha’olam, asher kid’shanu b’mitzvotav, v’tzivanu l’hadlik ner Chanukah.',
    en: 'Blessed are You, Lord our God, King of the universe, who made us holy with His commandments and commanded us to light the Chanukah lights.',
    firstNightOnly: false,
  },
  {
    he: 'בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, שֶׁעָשָׂה נִסִּים לַאֲבוֹתֵינוּ, בַּיָּמִים הָהֵם בַּזְּמַן הַזֶּה.',
    tr: 'Baruch atah Adonai, Eloheinu melech ha’olam, she’asah nisim la’avoteinu, bayamim hahem bazman hazeh.',
    en: 'Blessed are You, Lord our God, King of the universe, who did miracles for our ancestors in those days, at this time.',
    firstNightOnly: false,
  },
  {
    he: 'בָּרוּךְ אַתָּה יְיָ אֱלֹהֵינוּ מֶלֶךְ הָעוֹלָם, שֶׁהֶחֱיָנוּ וְקִיְּמָנוּ וְהִגִּיעָנוּ לַזְּמַן הַזֶּה.',
    tr: 'Baruch atah Adonai, Eloheinu melech ha’olam, shehecheyanu, v’kiy’manu, v’higiyanu lazman hazeh.',
    en: 'Blessed are You, Lord our God, King of the universe, who has kept us alive, sustained us, and brought us to this time.',
    firstNightOnly: true,
  },
];

export default function ChanukahPage() {
  const [night, setNight] = useState<number | null>(null);
  const [styleIdx, setStyleIdx] = useState(0);
  const [shamashLit, setShamashLit] = useState(false);
  const [lit, setLit] = useState<Set<number>>(new Set());
  const [offset, setOffset] = useState<Pt>({ x: 0, y: 0 }); // shamash movement from home
  const [dragging, setDragging] = useState(false);
  const busy = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const [showBlessings, setShowBlessings] = useState(false);
  const [others, setOthers] = useState<Lit[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [width, setWidth] = useState(400);
  const music = useRef<MoodMusic | null>(null);
  const [musicOn, setMusicOn] = useState(true); // what the person wants
  const [musicPlaying, setMusicPlaying] = useState(false);

  // Browsers only allow sound after a tap, so the music starts on the first touch.
  useEffect(() => {
    const first = () => {
      if (!music.current) music.current = new MoodMusic();
      if (musicOn && !music.current.playing) {
        music.current.start();
        setMusicPlaying(true);
      }
    };
    window.addEventListener('pointerdown', first, { once: true });
    return () => window.removeEventListener('pointerdown', first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => music.current?.stop(), []);

  function toggleMusic(e: React.MouseEvent) {
    e.stopPropagation();
    if (!music.current) music.current = new MoodMusic();
    if (music.current.playing) {
      music.current.stop();
      setMusicOn(false);
      setMusicPlaying(false);
    } else {
      music.current.start();
      setMusicOn(true);
      setMusicPlaying(true);
    }
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const forced = Number(q.get('night'));
    setNight(forced >= 1 && forced <= 8 ? forced : nightFor(new Date()));
  }, []);

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const style = STYLES[styleIdx];
  const n = night !== null ? Math.min(Math.max(night, 1), 8) : 0;
  // Candles are placed from the right: night 1 uses the rightmost cup.
  const placed = useMemo(() => Array.from({ length: n }, (_, k) => 8 - n + k), [n]);
  const allLit = n > 0 && lit.size === n;

  // Load everyone's chanukiot for this night, and check for new ones every 20 seconds.
  useEffect(() => {
    if (!n) return;
    let alive = true;
    const load = () =>
      api.list(n).then((items) => {
        if (!alive) return;
        setOthers((prev) => {
          const mine = new Set(prev.filter((p) => p.mine).map((p) => p.id));
          return items.map((it) => (mine.has(it.id) ? { ...it, mine: true } : it));
        });
      }).catch(() => {});
    load();
    const t = setInterval(load, 20_000);
    return () => { alive = false; clearInterval(t); };
  }, [n]);

  // When every candle is lit, save it and send it to the background, then set out a fresh one.
  useEffect(() => {
    if (!allLit) return;
    const t1 = setTimeout(async () => {
      setLeaving(true);
      const saved = await api.add(n, styleIdx).catch(() => null);
      const item: Lit = saved ?? { id: `local-${Date.now()}`, night: n, style: styleIdx, at: Date.now() };
      setOthers((prev) => [...prev, { ...item, mine: true }]);
      setTimeout(() => {
        reset();
        setLeaving(false);
      }, 900);
    }, 1800);
    return () => clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allLit]);

  const cols = Math.max(3, Math.floor(width / CELL_W));
  const rows = Math.ceil(others.length / cols);
  const FIELD_TOP = 130; // keeps the background clear of the title text
  const fieldH = FIELD_TOP + rows * CELL_H + 40;

  function reset() {
    setShamashLit(false);
    setLit(new Set());
    setOffset({ x: 0, y: 0 });
  }

  function lightShamash() {
    if (shamashLit) return;
    setShamashLit(true);
  }

  // Where the shamash must move so its flame touches a candle's wick.
  const reachFor = (i: number): Pt => {
    const from = wick(style.shamash);
    const to = wick(style.cups[i]);
    return { x: to.x - from.x + 10, y: to.y - from.y - 6 };
  };

  function tapCandle(i: number) {
    if (!shamashLit || lit.has(i) || busy.current || dragging) return;
    busy.current = true;
    setOffset(reachFor(i));
    setTimeout(() => {
      setLit((s) => new Set(s).add(i));
      setTimeout(() => {
        setOffset({ x: 0, y: 0 });
        busy.current = false;
      }, 250);
    }, 450);
  }

  function toSvg(e: React.PointerEvent): Pt {
    const svg = svgRef.current!;
    const m = svg.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: p.x, y: p.y };
  }

  const dragStart = useRef<Pt>({ x: 0, y: 0 });
  function onShamashDown(e: React.PointerEvent) {
    if (!shamashLit) return lightShamash();
    if (busy.current) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = toSvg(e);
    dragStart.current = { x: p.x - offset.x, y: p.y - offset.y };
    setDragging(true);
  }
  function onShamashMove(e: React.PointerEvent) {
    if (!dragging) return;
    const p = toSvg(e);
    const o = { x: p.x - dragStart.current.x, y: p.y - dragStart.current.y };
    setOffset(o);
    const flame = { x: wick(style.shamash).x + o.x, y: wick(style.shamash).y + o.y };
    for (const i of placed) {
      if (lit.has(i)) continue;
      const w = wick(style.cups[i]);
      if (Math.hypot(flame.x - w.x, flame.y - w.y) < 16) setLit((s) => new Set(s).add(i));
    }
  }
  function onShamashUp() {
    if (!dragging) return;
    setDragging(false);
    setOffset({ x: 0, y: 0 });
  }

  const glow = shamashLit ? 0.25 + (lit.size / 8) * 0.75 : 0.08;
  const shamashBase = style.shamash;

  let message = '';
  if (night !== null && night < 1) message = 'Chanukah starts tonight. Here’s a practice chanukiah for night 1.';
  else if (night !== null && night > 8) message = 'Chanukah is over for this year. Here’s night 8 to enjoy.';

  return (
    <div className={`page ${showBlessings ? 'split' : ''}`}>
      <Head>
        <title>Light the Chanukiah</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <div className="glow" style={{ opacity: glow }} />

      <div className="field" style={{ height: fieldH }} aria-hidden>
        {others.map((o, i) => {
          const r = hash(o.id);
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = ((col + 0.5) / cols) * 100;
          const y = FIELD_TOP + row * CELL_H + (r - 0.5) * 24;
          return (
            <div
              key={o.id}
              className={`mini ${o.mine ? 'mine' : ''}`}
              style={{ left: `calc(${x}% - 40px + ${(r - 0.5) * 20}px)`, top: y }}
            >
              <div className="mini-glow" />
              <MiniChanukiah lit={o} />
            </div>
          );
        })}
      </div>

      <div className="stage">
      <p className="count">
        {others.length > 0 && `${others.length} ${others.length === 1 ? 'chanukiah' : 'chanukiot'} lit tonight`}
      </p>

      <header>
        <h1>{n ? `Night ${n} of Chanukah` : ' '}</h1>
        {message && <p className="note">{message}</p>}
      </header>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className={`menorah ${leaving ? 'leaving' : ''}`}
        onPointerMove={onShamashMove}
        onPointerUp={onShamashUp}
        onPointerCancel={onShamashUp}
      >
        <defs>
          <radialGradient id="halo">
            <stop offset="0%" stopColor="#ffd27a" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#ffd27a" stopOpacity={0} />
          </radialGradient>
        </defs>

        {style.body}

        {style.cups.map((c, i) => (
          <rect key={`cup${i}`} x={c.x - 11} y={c.y - 4} width={22} height={9} rx={3} fill={BRASS} stroke={BRASS_DARK} />
        ))}
        <rect x={shamashBase.x - 11} y={shamashBase.y - 4} width={22} height={9} rx={3} fill={BRASS} stroke={BRASS_DARK} />

        {placed.map((i) => (
          <g key={`c${i}`} onClick={() => tapCandle(i)} className={shamashLit && !lit.has(i) ? 'tappable' : ''}>
            <Candle base={style.cups[i]} lit={lit.has(i)} />
            {/* larger invisible tap target */}
            <rect x={style.cups[i].x - 18} y={style.cups[i].y - CANDLE_H - 26} width={36} height={CANDLE_H + 30} fill="transparent" />
          </g>
        ))}

        <g
          transform={`translate(${offset.x} ${offset.y})`}
          style={{ transition: dragging ? 'none' : 'transform 0.4s ease-in-out', cursor: 'grab', touchAction: 'none' }}
          onPointerDown={onShamashDown}
          className={!shamashLit ? 'tappable' : ''}
        >
          <Candle base={shamashBase} lit={shamashLit} color="#efe2c2" />
          <rect x={shamashBase.x - 20} y={shamashBase.y - CANDLE_H - 30} width={40} height={CANDLE_H + 34} fill="transparent" />
        </g>
      </svg>

      <p className="hint">
        {!shamashLit
          ? 'Tap the shamash to light it'
          : allLit
          ? 'Chag Sameach! Your chanukiah is joining the others.'
          : 'Tap each candle, or drag the shamash to them'}
      </p>

      <div className="actions">
        <button className="blessings-btn" onClick={() => setShowBlessings(!showBlessings)}>
          {showBlessings ? 'Hide blessings' : 'Blessings'}
        </button>
        <button
          className="music-btn"
          onClick={toggleMusic}
          aria-label={musicPlaying ? 'Pause music' : 'Play music'}
          title={musicPlaying ? 'Pause music' : 'Play music'}
        >
          {musicPlaying ? '❚❚' : '▶'}
        </button>
      </div>

      <nav className="styles">
        <button aria-label="Previous chanukiah" onClick={() => { setStyleIdx((styleIdx + STYLES.length - 1) % STYLES.length); reset(); }}>‹</button>
        <span>{style.name}</span>
        <button aria-label="Next chanukiah" onClick={() => { setStyleIdx((styleIdx + 1) % STYLES.length); reset(); }}>›</button>
      </nav>

      </div>

      {showBlessings && (
        <aside className="blessings-panel">
          <div className="sheet">
            <button className="close" aria-label="Close blessings" onClick={() => setShowBlessings(false)}>×</button>
            {BLESSINGS.filter((b) => !b.firstNightOnly || n === 1).map((b, i) => (
              <section key={i} className="blessing">
                {b.firstNightOnly && <p className="first-night">First night only</p>}
                <p className="he" dir="rtl" lang="he">{b.he}</p>
                <p className="tr">{b.tr}</p>
                <p className="en">{b.en}</p>
              </section>
            ))}
          </div>
        </aside>
      )}

      <style jsx>{`
        .page {
          min-height: 100vh;
          background: radial-gradient(ellipse at 50% 35%, #3a2414 0%, #1d120a 55%, #0f0905 100%);
          color: #f4e4c6;
          font-family: Georgia, 'Times New Roman', serif;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 12px 40px;
          position: relative;
          overflow-x: hidden;
          user-select: none;
        }
        .glow {
          position: absolute;
          left: 50%;
          top: 38%;
          width: 900px;
          height: 900px;
          transform: translate(-50%, -50%);
          background: radial-gradient(circle, rgba(255, 190, 100, 0.35) 0%, rgba(255, 160, 70, 0) 60%);
          pointer-events: none;
          transition: opacity 0.8s;
        }
        header { text-align: center; z-index: 1; }
        .field {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          min-height: 100%;
          pointer-events: none;
          z-index: 0;
        }
        .mini {
          position: absolute;
          width: 80px;
          height: 64px;
          opacity: 0.7;
          animation: arrive 1.2s ease-out;
        }
        .mini.mine { opacity: 0.95; }
        .mini-glow {
          position: absolute;
          left: 50%;
          top: 40%;
          width: 240px;
          height: 240px;
          transform: translate(-50%, -50%);
          background: radial-gradient(circle, rgba(255, 180, 90, 0.3) 0%, rgba(255, 150, 60, 0) 60%);
          mix-blend-mode: screen;
        }
        @keyframes arrive {
          from { opacity: 0; transform: scale(2.2) translateY(-40px); }
        }
        .count { z-index: 1; margin: 0; min-height: 1.2em; font-size: 0.95rem; opacity: 0.8; }
        .menorah { transition: opacity 0.8s, transform 0.8s; }
        .menorah.leaving { opacity: 0; transform: scale(0.4) translateY(-60px); }
        h1 { font-size: 1.8rem; font-weight: normal; margin: 8px 0; letter-spacing: 0.02em; }
        .note { opacity: 0.75; font-size: 0.95rem; margin: 0; }
        .menorah { width: min(560px, 100%); height: auto; z-index: 1; touch-action: none; }
        .hint { font-size: 1.15rem; z-index: 1; margin: 8px 0 20px; }
        .styles { display: flex; align-items: center; gap: 14px; z-index: 1; opacity: 0.85; }
        .styles button {
          background: rgba(255, 220, 160, 0.1);
          color: #f4e4c6;
          border: 1px solid rgba(255, 220, 160, 0.35);
          border-radius: 999px;
          width: 44px;
          height: 44px;
          font-size: 1.5rem;
          line-height: 1;
          cursor: pointer;
        }
        .styles span { min-width: 140px; text-align: center; }
        .blessings-btn {
          z-index: 1;
          margin-bottom: 22px;
          padding: 12px 28px;
          font: inherit;
          font-size: 1.1rem;
          color: #1d120a;
          background: #e2b765;
          border: none;
          border-radius: 999px;
          cursor: pointer;
          box-shadow: 0 0 24px rgba(255, 190, 100, 0.25);
        }
        .stage {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          z-index: 1;
        }
        .actions { display: flex; gap: 10px; align-items: center; margin-bottom: 22px; z-index: 1; }
        .actions .blessings-btn { margin-bottom: 0; }
        .music-btn {
          width: 48px;
          height: 48px;
          border-radius: 999px;
          border: 1px solid rgba(255, 220, 160, 0.45);
          background: rgba(255, 220, 160, 0.12);
          color: #f4e4c6;
          font-size: 1rem;
          cursor: pointer;
        }
        .blessings-panel {
          position: fixed;
          z-index: 10;
          background: rgba(36, 22, 12, 0.96);
          overflow-y: auto;
        }
        .sheet { position: relative; padding: 52px 22px 32px; }
        /* Phone: chanukiah on top, blessings on the bottom half */
        @media (max-width: 759px) {
          .blessings-panel {
            left: 0;
            right: 0;
            bottom: 0;
            height: 50vh;
            border-top: 1px solid rgba(255, 220, 160, 0.3);
            border-radius: 18px 18px 0 0;
          }
          .split { padding-bottom: 52vh; }
          .split .menorah { width: auto; max-width: 100%; max-height: 30vh; }
          .split h1 { font-size: 1.3rem; margin: 4px 0; }
          .split .hint { font-size: 1rem; margin: 4px 0 10px; }
          .split .styles { display: none; }
          .split .actions { margin-bottom: 8px; }
          .split .he { font-size: 1.25rem; }
        }
        /* Wider screens: chanukiah on the left, blessings on the right */
        @media (min-width: 760px) {
          .blessings-panel {
            top: 0;
            right: 0;
            bottom: 0;
            width: 42%;
            border-left: 1px solid rgba(255, 220, 160, 0.3);
          }
          .split .stage { width: 58%; align-self: flex-start; }
        }
        .close {
          position: absolute;
          top: 8px;
          right: 10px;
          width: 44px;
          height: 44px;
          font-size: 1.8rem;
          color: #f4e4c6;
          background: none;
          border: none;
          cursor: pointer;
        }
        .blessing { margin: 0 0 26px; }
        .blessing:last-child { margin-bottom: 0; }
        .first-night { margin: 0 0 6px; font-size: 0.85rem; letter-spacing: 0.06em; text-transform: uppercase; color: #e2b765; }
        .he { font-size: 1.45rem; line-height: 1.7; margin: 0 0 8px; }
        .tr { font-size: 1.05rem; font-style: italic; margin: 0 0 6px; }
        .en { font-size: 0.95rem; opacity: 0.75; margin: 0; }
      `}</style>
      <style jsx global>{`
        .tappable { cursor: pointer; animation: beckon 1.6s ease-in-out infinite; }
        @keyframes beckon { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }
        .flame { animation: flicker 0.18s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: bottom center; }
        @keyframes flicker { from { opacity: 0.92; } to { opacity: 1; } }
      `}</style>
    </div>
  );
}
