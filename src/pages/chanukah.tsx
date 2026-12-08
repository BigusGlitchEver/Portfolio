import Head from 'next/head';
import type { GetServerSideProps } from 'next';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CANDLE_COLORS,
  CANDLE_H,
  Candle,
  Flame,
  METALS,
  MiniChanukiah,
  STYLES,
  VIEW_H,
  VIEW_W,
  candleHex,
  wick,
} from '../components/chanukiah-art';
import type { Lit, Metal, Pt, Style } from '../components/chanukiah-art';

/* ------------------------------------------------------------------
   Chanukah — slice 1: one chanukiah, lit by tapping or dragging the shamash.
   Nothing is saved yet. Test any night with ?night=1..8
------------------------------------------------------------------- */

// Chanukah 5787 begins at sundown Friday, Dec 4 2026.
const FIRST_EVENING = { y: 2026, m: 11, d: 4 }; // month is 0-based
// Evenings run from noon to noon, so lighting late at night still counts as that night.
const NEW_NIGHT_HOUR = 12;

const ALL_WHITE = Array(8).fill(0) as number[];

function ChanukiahIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <path d="M4 8a8 8 0 0 0 16 0M8 8a4 4 0 0 0 8 0M12 6v14M9 20h6" />
      <path d="M12 3.2v1.3" />
    </svg>
  );
}
function CandleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
      <rect x="9" y="10" width="6" height="11" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 3c2 2.2 2 4 0 5.5C10 7 10 5.2 12 3Z" fill="#ffcf6b" />
    </svg>
  );
}

function nightFor(now: Date): number {
  const start = new Date(FIRST_EVENING.y, FIRST_EVENING.m, FIRST_EVENING.d, NEW_NIGHT_HOUR);
  const days = Math.floor((now.getTime() - start.getTime()) / 86_400_000);
  return days + 1; // <1 = not yet, >8 = over
}

/* Gentle background music, made in the browser (no audio files): an original, slow
   melody in the Ahava Rabbah mode on D, with a soft rolling accompaniment and a low drone.
   It plays a 4-phrase tune on a loop at a steady pace so it flows. */
const BPM = 66;
const BEAT = 60 / BPM;
const D4 = 293.66;
const DEG = [0, 1, 4, 5, 7, 8, 10, 12]; // D Eb F# G A Bb C D

// Melody as [scale degree, beats]
const TUNE: [number, number][] = [
  [4, 1], [5, 1], [4, 1], [3, 1], [2, 1], [3, 0.5], [2, 0.5], [1, 1], [0, 1],
  [2, 1], [3, 1], [4, 2], [5, 1], [4, 1], [3, 1], [2, 1],
  [4, 1], [6, 1], [5, 1], [4, 1], [3, 1.5], [2, 0.5], [3, 1], [4, 1],
  [5, 1], [4, 1], [3, 1], [2, 1], [1, 1.5], [2, 0.5], [0, 2],
];
// One chord every 2 beats, as semitones above D
const CHORD = { D: [0, 7, 16, 7], Gm: [-7, 5, 12, 5], Cm: [-2, 5, 13, 5], Eb: [1, 8, 13, 8] };
const CHORDS: (keyof typeof CHORD)[] = [
  'D', 'Gm', 'D', 'D',
  'D', 'D', 'Gm', 'D',
  'Cm', 'Cm', 'Gm', 'D',
  'Gm', 'D', 'Eb', 'D',
];
const LOOP_BEATS = 32;

class MoodMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private vibrato: GainNode | null = null;
  private drones: OscillatorNode[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private loopStart = 0;
  private scheduledUntil = 0;
  playing = false;

  // Returns true if sound is running. Browsers may block sound until the first tap.
  async start(): Promise<boolean> {
    if (this.playing) return true;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.bus = ctx.createGain();
      const delay = ctx.createDelay();
      delay.delayTime.value = BEAT * 0.75;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.25;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 2200;
      this.bus.connect(tone).connect(this.master);
      tone.connect(delay);
      delay.connect(feedback).connect(delay);
      delay.connect(wet).connect(this.master);
      // shared gentle vibrato for the melody
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 4.8;
      this.vibrato = ctx.createGain();
      this.vibrato.gain.value = 7; // cents
      lfo.connect(this.vibrato);
      lfo.start();
    }
    const ctx = this.ctx!;
    try { await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]); } catch {}
    if (ctx.state !== 'running') return false;
    const now = ctx.currentTime;
    this.master!.gain.cancelScheduledValues(now);
    this.master!.gain.setValueAtTime(0.0001, now);
    this.master!.gain.exponentialRampToValueAtTime(0.55, now + 2.5);
    this.drones = [73.42, 110].map((f) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.045;
      o.connect(g).connect(this.master!);
      o.start();
      return o;
    });
    this.loopStart = now + 0.4;
    this.scheduledUntil = this.loopStart;
    this.playing = true;
    this.timer = setInterval(() => this.schedule(), 250);
    this.schedule();
    return true;
  }

  stop() {
    if (!this.playing || !this.ctx) return;
    const ctx = this.ctx;
    this.playing = false;
    if (this.timer) clearInterval(this.timer);
    this.master!.gain.cancelScheduledValues(ctx.currentTime);
    this.master!.gain.setValueAtTime(Math.max(this.master!.gain.value, 0.0001), ctx.currentTime);
    this.master!.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    const drones = this.drones;
    setTimeout(() => drones.forEach((o) => o.stop()), 900);
  }

  // Schedules whole loops a little ahead of time.
  private schedule() {
    const ctx = this.ctx!;
    while (this.scheduledUntil < ctx.currentTime + 2) {
      const t0 = this.scheduledUntil;
      let beat = 0;
      for (const [deg, len] of TUNE) {
        this.sing(D4 * Math.pow(2, DEG[deg] / 12), t0 + beat * BEAT, len * BEAT);
        beat += len;
      }
      CHORDS.forEach((name, c) => {
        CHORD[name].forEach((semi, k) => {
          this.pluck(146.83 * Math.pow(2, semi / 12), t0 + (c * 2 + k * 0.5) * BEAT);
        });
      });
      this.scheduledUntil = t0 + LOOP_BEATS * BEAT;
    }
  }

  // Smooth, connected melody note (slight overlap into the next one).
  private sing(freq: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13, t + 0.08);
    g.gain.setValueAtTime(0.13, t + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    g.connect(this.bus!);
    for (const [type, detune] of [['sine', 0], ['triangle', 4]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      this.vibrato!.connect(o.detune);
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.7);
    }
  }

  // Soft rolling accompaniment note.
  private pluck(freq: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g).connect(this.bus!);
    o.start(t);
    o.stop(t + 1.7);
  }
}



// Talks to /api/chanukiot (swapped for a pretend store in the chat preview).
const api = {
  async list(night: number): Promise<Lit[]> {
    const r = await fetch(`/api/chanukiot?night=${night}`);
    if (!r.ok) throw new Error(`list ${r.status}`);
    return (await r.json()).items;
  },
  // Returns the saved chanukiah, 'already' if this phone already lit tonight, or null on error.
  async add(night: number, style: number, metal: number, colors: number[], device: string): Promise<Lit | 'already' | null> {
    const r = await fetch('/api/chanukiot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ night, style, metal, colors, device }),
    });
    if (r.status === 409) return 'already';
    return r.ok ? (await r.json()).item : null;
  },
};

// Remembered on this device: their chanukiah design, and which lit ones are theirs.
const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key);
      return v ? (JSON.parse(v) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
};
type Design = { style: number; metal: number; colors: number[] };

// Their own lit chanukiot, kept whole on this phone (not just ids), so they always show
// even if the shared list comes back without them. pending = not in the shared list yet.
type MineItem = Lit & { pending?: boolean };
const MINE_ITEMS_KEY = 'chanukah-mine-items';
const mineItems = {
  all: () => store.get<MineItem[]>(MINE_ITEMS_KEY, []),
  put(item: MineItem) {
    store.set(MINE_ITEMS_KEY, [...mineItems.all().filter((x) => x.id !== item.id), item]);
  },
  remove(id: string) {
    store.set(MINE_ITEMS_KEY, mineItems.all().filter((x) => x.id !== id));
  },
};

// Once per visit: anything lit on this phone that the shared list doesn't have gets put in.
// Older versions of the page only kept which nights were lit plus the design, so those
// are rebuilt from that design. The server's one-per-phone-per-night rule stops doubles.
let phoneSynced = false;
async function syncFromPhone() {
  if (phoneSynced) return;
  phoneSynced = true;
  const design = store.get<Design | null>('chanukah-design', null);
  for (const night of store.get<number[]>(LIT_KEY, [])) {
    if (mineItems.all().some((x) => x.night === night) || !design) continue;
    mineItems.put({
      id: `local-legacy-${night}`, night,
      style: design.style ?? 0, metal: design.metal ?? 0,
      colors: Array.isArray(design.colors) && design.colors.length === 8 ? design.colors : Array(8).fill(0),
      at: Date.now(), pending: true,
    });
  }
  const nights = Array.from(new Set(mineItems.all().filter((x) => !x.pending).map((x) => x.night)));
  for (const night of nights) {
    const listed = await api.list(night).catch(() => null);
    if (!listed) { phoneSynced = false; continue; } // try again on the next load
    const ids = new Set(listed.map((it) => it.id));
    for (const x of mineItems.all().filter((x) => x.night === night && !x.pending && !ids.has(x.id))) mineItems.put({ ...x, pending: true });
  }
}

// Sends any of theirs that haven't reached the shared list yet.
async function sendPending() {
  for (const p of mineItems.all().filter((x) => x.pending)) {
    const r = await api.add(p.night, p.style, p.metal ?? 0, p.colors ?? Array(8).fill(0), deviceId()).catch(() => null);
    if (r === 'already') mineItems.put({ ...p, pending: false });
    else if (r) {
      mineItems.remove(p.id);
      mineItems.put({ ...r, pending: false });
      store.set('chanukah-mine', [...store.get<string[]>('chanukah-mine', []).filter((id) => id !== p.id), r.id]);
    }
  }
}

// A random id for this phone/browser, so each one lights one chanukiah per night.
function deviceId(): string {
  let id = store.get<string>('chanukah-device', '');
  if (!/^[a-z0-9]{8,40}$/.test(id)) {
    id = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 20);
    store.set('chanukah-device', id);
  }
  return id;
}
const LIT_KEY = 'chanukah-lit-2026'; // nights this phone has lit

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

// What a shared link carries: which night, the chanukiah's look, and the sharer's message.
type Invite = { night: number; id: string; style: number; metal: number; colors: number[]; message: string };
const MAX_MESSAGE = 240;
function readInvite(q: Record<string, string | string[] | undefined>): Invite | null {
  const one = (k: string) => (Array.isArray(q[k]) ? (q[k] as string[])[0] : (q[k] as string | undefined)) ?? '';
  const int = (v: string, max: number) => {
    const x = Number(v);
    return Number.isInteger(x) && x >= 0 && x < max ? x : 0;
  };
  const night = Number(one('see'));
  const id = one('c');
  if (!(night >= 1 && night <= 8) || !/^[a-z0-9-]{4,24}$/.test(id)) return null;
  const colors = one('cl').split(',').slice(0, 8).map((c) => int(c, CANDLE_COLORS.length));
  while (colors.length < 8) colors.push(0);
  return {
    night,
    id,
    style: int(one('s'), STYLES.length),
    metal: int(one('mt'), METALS.length),
    colors,
    message: one('m').slice(0, MAX_MESSAGE),
  };
}
function inviteQuery(i: Invite) {
  const q = new URLSearchParams({ see: String(i.night), c: i.id, s: String(i.style), mt: String(i.metal), cl: i.colors.join(',') });
  if (i.message.trim()) q.set('m', i.message.trim());
  return q.toString();
}

type PageProps = { origin: string; invite: Invite | null };
export const getServerSideProps: GetServerSideProps<PageProps> = async ({ req, query }) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.bigusdesign.com';
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  return { props: { origin: `${proto}://${host}`, invite: readInvite(query) } };
};

export default function ChanukahPage({ origin, invite }: PageProps) {
  const [night, setNight] = useState<number | null>(null);
  const [styleIdx, setStyleIdx] = useState(0);
  const [metalIdx, setMetalIdx] = useState(0);
  const [colors, setColors] = useState<number[]>(ALL_WHITE); // paint color of each of the 8 candles
  const [brush, setBrush] = useState(3); // the color currently picked for painting
  const [viewNight, setViewNight] = useState<number | null>(null); // which night's field is showing
  const [bigText, setBigText] = useState(false);
  const [shareNote, setShareNote] = useState('');

  const [shamashLit, setShamashLit] = useState(false);
  const [lit, setLit] = useState<Set<number>>(new Set());
  const [offset, setOffset] = useState<Pt>({ x: 0, y: 0 }); // shamash movement from home
  const [dragging, setDragging] = useState(false);
  const busy = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const [showBlessings, setShowBlessings] = useState(false);
  const [others, setOthers] = useState<Lit[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [viewing, setViewing] = useState(true); // the field of everyone's chanukiot (also the first screen)
  const [newestMine, setNewestMine] = useState<string | null>(null);
  const [mineIds, setMineIds] = useState<string[]>([]);
  const [litNights, setLitNights] = useState<number[]>([]);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareText, setShareText] = useState('');
  const [inviteOpen, setInviteOpen] = useState(!!invite);
  const [designLoaded, setDesignLoaded] = useState(false);
  const [width, setWidth] = useState(400);
  const music = useRef<MoodMusic | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);

  // Music plays as soon as someone arrives. If the browser blocks sound until the
  // person interacts, it starts on their first tap, click or key press instead.
  const musicWanted = useRef(true);
  useEffect(() => {
    music.current = new MoodMusic();
    let done = false;
    const tryStart = async (e?: Event) => {
      // a tap on the music button itself is handled by that button
      if ((e?.target as Element | null)?.closest?.('.music-btn')) return;
      if (done || !musicWanted.current || !music.current) return;
      if (await music.current.start()) {
        done = true;
        setMusicPlaying(true);
        events.forEach((ev) => window.removeEventListener(ev, tryStart));
      }
    };
    const events = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, tryStart));
    tryStart();
    return () => events.forEach((ev) => window.removeEventListener(ev, tryStart));
  }, []);
  useEffect(() => () => music.current?.stop(), []);

  async function toggleMusic(e: React.MouseEvent) {
    e.stopPropagation();
    if (!music.current) music.current = new MoodMusic();
    if (music.current.playing) {
      music.current.stop();
      musicWanted.current = false;
      setMusicPlaying(false);
    } else {
      musicWanted.current = true;
      setMusicPlaying(await music.current.start());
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
  const metal = METALS[metalIdx];

  // Larger text: remembered on this device.
  useEffect(() => {
    try { setBigText(localStorage.getItem('chanukah-big-text') === '1'); } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.style.fontSize = bigText ? '20px' : '';
    try { localStorage.setItem('chanukah-big-text', bigText ? '1' : '0'); } catch {}
    return () => { document.documentElement.style.fontSize = ''; };
  }, [bigText]);

  async function share() {
    const url = `${window.location.origin}/chanukah`;
    const data = { title: 'Light the Chanukiah', text: 'Light a chanukiah with us tonight 🕎', url };
    try {
      if (navigator.share) await navigator.share(data);
      else {
        await navigator.clipboard.writeText(url);
        setShareNote('Link copied');
        setTimeout(() => setShareNote(''), 2500);
      }
    } catch {}
  }
  // Share their own lit chanukiah: a picture of it plus a link that opens the field on it.
  // Share their own lit chanukiah: opens a small sheet where they can write their own message.
  function shareMine() {
    if (!myLatest) return;
    if (!shareText) setShareText(`I lit my chanukiah for night ${myLatest.night} of Chanukah 🕎 Come light yours with me!`);
    setShareOpen(true);
  }
  const myInviteUrl = () => {
    const m = myLatest!;
    return `${window.location.origin}/chanukah?${inviteQuery({
      night: m.night,
      id: m.id,
      style: m.style,
      metal: m.metal ?? 0,
      colors: m.colors ?? Array(8).fill(0),
      message: shareText.slice(0, MAX_MESSAGE),
    })}`;
  };
  async function sendShare() {
    const url = myInviteUrl();
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Light your chanukiah with me', text: shareText, url });
        setShareOpen(false);
      } else {
        await navigator.clipboard.writeText(`${shareText} ${url}`);
        setShareNote('Message and link copied');
        setTimeout(() => setShareNote(''), 3000);
      }
    } catch {}
  }
  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(`${shareText} ${myInviteUrl()}`);
      setShareNote('Copied');
      setTimeout(() => setShareNote(''), 2500);
    } catch {}
  }
  async function savePicture() {
    if (!myLatest) return;
    const blob = await chanukiahPicture(myLatest).catch(() => null);
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `my-chanukiah-night-${myLatest.night}.png`;
    a.click();
  }

  // Draws their chanukiah (from the one on screen) into a square picture.
  async function chanukiahPicture(mine: Lit): Promise<Blob | null> {
    const svg = document.querySelector(`[data-id="${mine.id}"] svg`) || document.querySelector('.btn-thumb svg, .my-corner svg');
    if (!svg) return null;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '800');
    clone.setAttribute('height', '640');
    clone.querySelectorAll('g[opacity]').forEach((el) => el.setAttribute('opacity', '1')); // full-strength metal in the picture
    const svgUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = svgUrl; });
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1080;
    const g = c.getContext('2d')!;
    const bg = g.createRadialGradient(540, 560, 40, 540, 560, 760);
    bg.addColorStop(0, '#5a361a');
    bg.addColorStop(0.55, '#1d120a');
    bg.addColorStop(1, '#0f0905');
    g.fillStyle = bg;
    g.fillRect(0, 0, 1080, 1080);
    const glow = g.createRadialGradient(540, 560, 0, 540, 560, 420);
    glow.addColorStop(0, 'rgba(255, 190, 100, 0.45)');
    glow.addColorStop(1, 'rgba(255, 160, 70, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 1080, 1080);
    g.drawImage(img, 140, 250, 800, 640);
    URL.revokeObjectURL(svgUrl);
    g.fillStyle = '#f4e4c6';
    g.textAlign = 'center';
    g.font = '64px Georgia, serif';
    g.fillText(`Night ${mine.night} of Chanukah`, 540, 150);
    g.font = '34px Georgia, serif';
    g.globalAlpha = 0.75;
    g.fillText('bigusdesign.com/chanukah', 540, 990);
    return new Promise((ok) => c.toBlob((b) => ok(b), 'image/png'));
  }

  const n = night !== null ? Math.min(Math.max(night, 1), 8) : 0;
  // Candles are placed from the right: night 1 uses the rightmost cup.
  const placed = useMemo(() => Array.from({ length: n }, (_, k) => 8 - n + k), [n]);
  const allLit = n > 0 && lit.size === n;
  // Rule: candles are added from the right, but the newest (leftmost) is lit first, then moving right.
  const nextCandle = placed.find((i) => !lit.has(i));
  const tonight = night !== null ? Math.min(Math.max(night, 1), 8) : 0;
  const shownNight = viewNight ?? tonight;

  // Load everyone's chanukiot for this night, and check for new ones every 20 seconds.
  useEffect(() => {
    if (!shownNight) return;
    let alive = true;
    const load = async () => {
      await syncFromPhone().catch(() => {});
      await sendPending().catch(() => {});
      const items = await api.list(shownNight).catch(() => null);
      if (!alive || !items) return;
      const kept = mineItems.all();
      const mine = new Set([...store.get<string[]>('chanukah-mine', []), ...kept.map((x) => x.id)]);
      const listed = new Set(items.map((it) => it.id));
      // Theirs that the shared list doesn't have (yet) still show, from this phone.
      const missing = kept.filter((x) => x.night === shownNight && !listed.has(x.id));
      setOthers([
        ...items.map((it) => (mine.has(it.id) ? { ...it, mine: true } : it)),
        ...missing.map(({ pending, ...x }) => ({ ...x, mine: true })),
      ]);
    };
    load();
    const t = setInterval(load, 20_000);
    return () => { alive = false; clearInterval(t); };
  }, [shownNight]);

  // When every candle is lit, save it, then show the whole field with theirs in it.
  useEffect(() => {
    if (!allLit) return;
    const t1 = setTimeout(async () => {
      setLeaving(true);
      const saved = await api.add(n, styleIdx, metalIdx, colors, deviceId()).catch(() => null);
      if (saved === null) console.warn('[chanukah] save failed, kept on this phone and will retry');
      const nights = Array.from(new Set([...store.get<number[]>(LIT_KEY, []), n]));
      store.set(LIT_KEY, nights);
      setLitNights(nights);
      if (saved !== 'already') {
        const item: Lit = saved ?? { id: `local-${Date.now()}`, night: n, style: styleIdx, metal: metalIdx, colors, at: Date.now() };
        if (shownNight === n) setOthers((prev) => [...prev, { ...item, mine: true }]);
        else setViewNight(null); // jump back to tonight so they see theirs join
        setNewestMine(item.id);
        mineItems.put({ ...item, pending: !saved });
        const ids = [...store.get<string[]>('chanukah-mine', []), item.id];
        store.set('chanukah-mine', ids);
        setMineIds(ids);
      }
      setTimeout(() => {
        reset();
        setLeaving(false);
        setViewing(true);
        window.scrollTo({ top: 0 });
      }, 900);
    }, 1800);
    return () => clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allLit]);

  // Load their saved design and their lit chanukiot from this device.
  useEffect(() => {
    const d = store.get<Design | null>('chanukah-design', null);
    if (d) {
      if (STYLES[d.style]) setStyleIdx(d.style);
      if (METALS[d.metal]) setMetalIdx(d.metal);
      if (Array.isArray(d.colors) && d.colors.length === 8) setColors(d.colors);
    }
    setMineIds(store.get<string[]>('chanukah-mine', []));
    setLitNights(store.get<number[]>(LIT_KEY, []));
    if (invite) {
      setViewNight(invite.night);
      setSharedId(invite.id);
    }
    setDesignLoaded(true);
  }, []);
  useEffect(() => {
    if (designLoaded) store.set('chanukah-design', { style: styleIdx, metal: metalIdx, colors });
  }, [designLoaded, styleIdx, metalIdx, colors]);

  // Bring their newest chanukiah into view in the field.
  useEffect(() => {
    if (!viewing || !newestMine) return;
    const t = setTimeout(() => {
      document.querySelector(`[data-id="${newestMine}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 400);
    return () => clearTimeout(t);
  }, [viewing, newestMine, others.length]);

  // Each phone lights one chanukiah per night. Once lit, these show theirs instead.
  function showMine() {
    setViewNight(null);
    const id = myLatest?.id;
    if (id) document.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  // Someone opened a shared link: bring that chanukiah into view once it has loaded.
  useEffect(() => {
    if (!sharedId || !others.some((o) => o.id === sharedId)) return;
    const t = setTimeout(() => {
      document.querySelector(`[data-id="${sharedId}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 500);
    return () => clearTimeout(t);
  }, [sharedId, others]);

  function lightAnother() {
    if (litTonight) return showMine();
    reset();
    setViewNight(null);
    setViewing(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Their own chanukiah card: in the corner, or centered when the field is empty.
  const myTonight = others.filter((o) => o.mine && o.night === tonight);
  const myLatest = myTonight[myTonight.length - 1];
  const litTonight = !!myLatest || litNights.includes(tonight);
  const fieldEmpty = others.length === 0 && !litTonight;
  const myCardLit: Lit = myLatest ?? { id: 'mine-preview', night: tonight, style: styleIdx, metal: metalIdx, colors, at: 0 };
  const myCard = viewing && n > 0 && (
    <button
      className={`my-corner ${fieldEmpty ? 'centered' : ''}`}
      onClick={lightAnother}
      aria-label={litTonight ? 'Your chanukiah tonight' : 'Light your chanukiah'}
    >
      <span className="my-label">{myLatest ? 'Yours tonight' : 'Your chanukiah'}</span>
      <span className="my-art">
        <span className="mini-glow" style={{ opacity: myLatest ? 1 : 0.35 }} />
        <MiniChanukiah lit={myCardLit} unlit={!myLatest} bodyOpacity={0.95} />
      </span>
      <span className="my-cta">{litTonight ? 'Lit tonight ✓' : 'Tap to light'}</span>
    </button>
  );

  const cols = Math.max(3, Math.floor(width / CELL_W));
  const rows = Math.ceil(others.length / cols);
  const FIELD_TOP = 170; // keeps the background clear of the title text
  const fieldH = FIELD_TOP + rows * CELL_H + 40;

  function reset() {
    setShamashLit(false);
    setLit(new Set());
    setOffset({ x: 0, y: 0 });
  }

  // Before lighting, tapping a candle paints it with the picked color.
  function paint(i: number) {
    setColors((c) => c.map((v, k) => (k === i ? brush : v)));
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
    if (!shamashLit || i !== nextCandle || busy.current || dragging) return;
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
    if (nextCandle !== undefined) {
      const w = wick(style.cups[nextCandle]);
      if (Math.hypot(flame.x - w.x, flame.y - w.y) < 16) setLit((s) => new Set(s).add(nextCandle));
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
        <meta name="theme-color" content="#1d120a" />
        <link rel="manifest" href="/chanukah/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/chanukah/icon-180.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Chanukiah" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        {invite ? (
          <>
            <meta property="og:title" content={`Night ${invite.night} of Chanukah: light yours with me`} />
            <meta property="og:description" content={invite.message || 'I lit my chanukiah. Come light yours with me!'} />
            <meta property="og:image" content={`${origin}/api/chanukiah-image?${inviteQuery({ ...invite, message: '' })}`} />
            <meta property="og:url" content={`${origin}/chanukah?${inviteQuery(invite)}`} />
          </>
        ) : (
          <>
            <meta property="og:title" content="Light the Chanukiah with us" />
            <meta property="og:description" content="Light your chanukiah and see everyone else’s glowing tonight." />
            <meta property="og:image" content={`${origin}/chanukah/share.png`} />
            <meta property="og:url" content={`${origin}/chanukah`} />
          </>
        )}
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
      </Head>

      <div className="top-tools">
        <button onClick={() => setBigText(!bigText)} aria-label="Text size" className={bigText ? 'on' : ''}>
          <span style={{ fontSize: '0.8em' }}>A</span><span style={{ fontSize: '1.15em' }}>A</span>
        </button>
        <button onClick={share}>{shareNote || 'Share'}</button>
      </div>

      <div className="glow" style={{ opacity: glow }} />

      {!viewing && (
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
      )}


      {!fieldEmpty && myCard}

      {viewing && (
        <section className={`field-view ${fieldEmpty ? 'empty' : ''}`}>
          <h1>{`Night ${n} of Chanukah`}</h1>
          <p className="count">
            {shownNight === tonight && others.length === 0
              ? 'Be the first to light tonight'
              : shownNight === tonight
              ? `${others.length} ${others.length === 1 ? 'chanukiah' : 'chanukiot'} lit tonight`
              : others.length === 0
              ? `No chanukiot were lit on night ${shownNight}`
              : `${others.length} ${others.length === 1 ? 'chanukiah' : 'chanukiot'} lit on night ${shownNight}`}
          </p>
          {fieldEmpty && myCard}
          <div className="field-grid">
            {others.map((o) => {
              const r = hash(o.id);
              return (
                <div
                  key={o.id}
                  data-id={o.id}
                  className={`mini big ${o.mine ? 'mine' : ''} ${o.id === newestMine ? 'newest' : ''} ${o.id === sharedId ? 'shared' : ''}`}
                  style={{ transform: `translate(${(r - 0.5) * 16}px, ${(hash(o.id + 'y') - 0.5) * 18}px)` }}
                >
                  <div className="mini-glow" />
                  <MiniChanukiah lit={o} />
                </div>
              );
            })}
          </div>
          {tonight > 1 && (
            <div className="nights">
              <span>See night</span>
              {Array.from({ length: tonight }, (_, k) => k + 1).map((k) => (
                <button key={k} className={k === shownNight ? 'on' : ''} onClick={() => setViewNight(k === tonight ? null : k)}>{k}</button>
              ))}
            </div>
          )}
          <div className="field-actions">
            {/* phones: their own chanukiah right next to the button (in the middle instead when the field is empty) */}
            {!fieldEmpty && (
              <button className="btn-thumb" onClick={lightAnother} aria-label="Your chanukiah" title="Your chanukiah">
                <MiniChanukiah lit={myCardLit} unlit={!myLatest} bodyOpacity={0.95} />
              </button>
            )}
            {litTonight ? (
              <button className="lit-status" onClick={shareMine} disabled={!myLatest}>
                <span>{shareNote || 'Share your chanukiah'}</span>
                <small>{tonight < 8 ? `Lit tonight ✓ · back tomorrow for night ${tonight + 1}` : 'Lit tonight ✓ · Chag Sameach!'}</small>
              </button>
            ) : (
              <button className="blessings-btn light-btn" onClick={lightAnother}>Light yours</button>
            )}
            <button
              className="music-btn"
              onClick={toggleMusic}
              aria-label={musicPlaying ? 'Pause music' : 'Play music'}
              title={musicPlaying ? 'Pause music' : 'Play music'}
            >
              {musicPlaying ? '❚❚' : '▶'}
            </button>
          </div>
        </section>
      )}

      {!viewing && (
      <div className="stage">
      <p className="count">
        {others.length === 0 && shownNight !== tonight && `No chanukiot were lit on night ${shownNight}`}
        {others.length > 0 &&
          `${others.length} ${others.length === 1 ? 'chanukiah' : 'chanukiot'} lit ${shownNight === tonight ? 'tonight' : `on night ${shownNight}`}`}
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

        {style.body(metal)}

        {style.cups.map((c, i) => (
          <rect key={`cup${i}`} x={c.x - 11} y={c.y - 4} width={22} height={9} rx={3} fill={metal.main} stroke={metal.dark} />
        ))}
        <rect x={shamashBase.x - 11} y={shamashBase.y - 4} width={22} height={9} rx={3} fill={metal.main} stroke={metal.dark} />

        {placed.map((i) => (
          <g
            key={`c${i}`}
            onClick={() => (shamashLit ? tapCandle(i) : paint(i))}
            className={shamashLit ? (i === nextCandle ? 'tappable next' : '') : 'paintable'}
          >
            <Candle base={style.cups[i]} lit={lit.has(i)} color={candleHex(colors[i])} />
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

      {!shamashLit && (
        <div className="colors-panel">
        <p className="row-title">Chanukiah style</p>
        <nav className="styles" aria-label="Chanukiah style">
          <button aria-label="Previous chanukiah style" onClick={() => { setStyleIdx((styleIdx + STYLES.length - 1) % STYLES.length); reset(); }}>‹</button>
          <span>{style.name}</span>
          <button aria-label="Next chanukiah style" onClick={() => { setStyleIdx((styleIdx + 1) % STYLES.length); reset(); }}>›</button>
        </nav>
        <p className="row-title">Chanukiah color</p>
        <div className="color-row" aria-label="Chanukiah color">
          <span className="row-icon" title="Chanukiah color"><ChanukiahIcon /></span>
          <div className="swatches">
            {METALS.map((m, i) => (
              <button key={m.name} title={m.name} aria-label={m.name} className={i === metalIdx ? 'on' : ''}
                style={{ background: `linear-gradient(135deg, ${m.main}, ${m.dark})` }} onClick={() => setMetalIdx(i)} />
            ))}
          </div>
        </div>
        <p className="row-title">Candle colors</p>
        <div className="color-row paint-row">
          <span className="row-icon" title="Candle colors"><CandleIcon /></span>
          <div className="palette" role="radiogroup" aria-label="Candle color">
            {CANDLE_COLORS.map((c, i) => (
              <button
                key={c.name}
                role="radio"
                aria-checked={i === brush}
                title={c.name}
                aria-label={c.name}
                className={i === brush ? 'on' : ''}
                style={{ background: c.hex }}
                onClick={() => setBrush(i)}
              />
            ))}
          </div>
          <button className="paint-all" onClick={() => setColors(Array(8).fill(brush))}>Paint all</button>
        </div>
        <p className="paint-help">Pick a candle color, then tap a candle to paint it</p>
        </div>
      )}

      <p className="hint">
        {!shamashLit
          ? 'Tap the shamash to light it'
          : allLit
          ? 'Chag Sameach! Your chanukiah is joining the others.'
          : lit.size === 0
          ? 'Start with the newest candle, on the left. Tap it, or drag the shamash to it.'
          : 'Now the next one to the right'}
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

      <div className="options">
        {tonight > 1 && (
          <div className="nights">
            <span>See night</span>
            {Array.from({ length: tonight }, (_, k) => k + 1).map((k) => (
              <button key={k} className={k === shownNight ? 'on' : ''} onClick={() => setViewNight(k === tonight ? null : k)}>{k}</button>
            ))}
          </div>
        )}
      </div>

      </div>
      )}

      {shareOpen && myLatest && (
        <div className="sheet-backdrop" onClick={() => setShareOpen(false)}>
          <div className="share-sheet" role="dialog" aria-label="Share your chanukiah" onClick={(e) => e.stopPropagation()}>
            <button className="close" aria-label="Close" onClick={() => setShareOpen(false)}>×</button>
            <h2>Share your chanukiah</h2>
            <div className="share-art"><MiniChanukiah lit={myLatest} bodyOpacity={1} /></div>
            <label htmlFor="share-message">Your message</label>
            <textarea
              id="share-message"
              value={shareText}
              maxLength={MAX_MESSAGE}
              rows={3}
              onChange={(e) => setShareText(e.target.value)}
            />
            <p className="share-note">Your friend sees your chanukiah and this message, with a button to light theirs.</p>
            <div className="share-buttons">
              <button className="blessings-btn" onClick={sendShare}>Share</button>
              <button className="paint-all" onClick={copyShareLink}>{shareNote || 'Copy'}</button>
              <button className="paint-all" onClick={savePicture}>Save picture</button>
            </div>
          </div>
        </div>
      )}

      {inviteOpen && invite && viewing && (
        <div className="sheet-backdrop" onClick={() => setInviteOpen(false)}>
          <div className="share-sheet invite" role="dialog" aria-label="Invitation" onClick={(e) => e.stopPropagation()}>
            <button className="close" aria-label="Close" onClick={() => setInviteOpen(false)}>×</button>
            <h2>{`A friend lit their chanukiah for night ${invite.night}`}</h2>
            <div className="share-art">
              <MiniChanukiah lit={{ id: invite.id, night: invite.night, style: invite.style, metal: invite.metal, colors: invite.colors, at: 0 }} bodyOpacity={1} />
            </div>
            {invite.message.trim() && <blockquote>{invite.message}</blockquote>}
            <div className="share-buttons">
              {invite.night === tonight && !litTonight ? (
                <button className="blessings-btn" onClick={() => { setInviteOpen(false); lightAnother(); }}>Light yours with them</button>
              ) : (
                <button className="blessings-btn" onClick={() => setInviteOpen(false)}>See everyone’s chanukiot</button>
              )}
            </div>
          </div>
        </div>
      )}

      {showBlessings && !viewing && (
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
          padding: 64px 12px 40px;
          position: relative;
          overflow-x: hidden;
          overflow-x: clip; /* clip, not hidden: stops the page from becoming its own sideways-scrolling box */
          user-select: none;
          text-shadow: 0 1px 6px rgba(0, 0, 0, 0.9);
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
        .field-view {
          z-index: 1;
          width: 100%;
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          animation: fade-in 0.8s ease-out;
        }
        @keyframes fade-in { from { opacity: 0; } }
        .field-grid {
          flex: 1;
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-content: center;
          gap: 18px 22px;
          max-width: 980px;
          min-height: 50vh;
          padding: 30px 8px 40px;
        }
        .mini.big { position: relative; width: 104px; height: 84px; opacity: 0.9; }
        .mini.big.mine { opacity: 1; }
        .mini.newest { animation: arrive 1.2s ease-out; }
        .mini.newest .mini-glow { background: radial-gradient(circle, rgba(255, 200, 110, 0.5) 0%, rgba(255, 160, 70, 0) 60%); }
        .field-actions {
          position: sticky;
          bottom: 18px;
          display: flex;
          gap: 10px;
          align-items: center;
          margin-top: 20px;
        }
        .field-view .nights { margin-top: 8px; }
        .my-corner {
          position: fixed;
          top: 10px;
          left: 10px;
          z-index: 6;
          width: 132px;
          padding: 8px 8px 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          border-radius: 16px;
          border: 1px solid rgba(255, 220, 160, 0.55);
          background: rgba(36, 22, 12, 0.88);
          color: #f4e4c6;
          font: inherit;
          cursor: pointer;
          box-shadow: 0 0 28px rgba(255, 190, 100, 0.35);
          text-shadow: none;
        }
        .my-label { font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; color: #e2b765; }
        .my-art { position: relative; width: 112px; height: 88px; display: block; }
        .my-art .mini-glow { width: 160px; height: 160px; }
        .my-cta { font-size: 0.85rem; }
        .my-corner.centered {
          position: relative;
          top: auto;
          left: auto;
          margin: 36px auto 0;
          width: 200px;
          padding: 12px 12px 16px;
        }
        .my-corner.centered .my-art { width: 176px; height: 138px; }
        .my-corner.centered .my-art .mini-glow { width: 280px; height: 280px; }
        .my-corner.centered .my-cta { font-size: 1.05rem; }
        .field-view.empty .field-grid { display: none; }
        .field-view.empty { padding-top: 40px; }
        .field-view { padding-top: 150px; }
        @media (min-width: 760px) { .field-view { padding-top: 0; } }
        .field-actions .blessings-btn { margin-bottom: 0; }
        .lit-status {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 52px;
          padding: 6px 22px;
          border-radius: 999px;
          border: 1px solid rgba(226, 183, 101, 0.6);
          background: rgba(226, 183, 101, 0.12);
          color: #f4e4c6;
          font: inherit;
          line-height: 1.25;
          cursor: pointer;
        }
        .mini.shared .mini-glow { background: radial-gradient(circle, rgba(255, 215, 130, 0.6) 0%, rgba(255, 160, 70, 0) 60%); }
        .mini.shared::after {
          content: 'Shared with you';
          position: absolute;
          left: 50%;
          bottom: -18px;
          transform: translateX(-50%);
          white-space: nowrap;
          font-size: 0.7rem;
          color: #ffe3ad;
        }
        .lit-status span { font-size: 1.05rem; color: #ffe3ad; }
        .sheet-backdrop {
          position: fixed;
          inset: 0;
          z-index: 20;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          background: rgba(10, 6, 3, 0.7);
        }
        @media (min-width: 760px) { .sheet-backdrop { align-items: center; } }
        .share-sheet {
          position: relative;
          width: min(460px, 100%);
          max-height: 92vh;
          overflow-y: auto;
          padding: 24px 20px calc(22px + env(safe-area-inset-bottom));
          border-radius: 20px 20px 0 0;
          background: #2a1a0e;
          border: 1px solid rgba(255, 220, 160, 0.3);
          display: flex;
          flex-direction: column;
          gap: 10px;
          text-shadow: none;
        }
        @media (min-width: 760px) { .share-sheet { border-radius: 20px; } }
        .share-sheet h2 { margin: 0 40px 0 0; font-weight: normal; font-size: 1.3rem; }
        .share-art { position: relative; width: 220px; height: 176px; align-self: center; }
        .share-sheet label { font-size: 0.8rem; letter-spacing: 0.06em; text-transform: uppercase; color: #e2b765; }
        .share-sheet textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid rgba(255, 220, 160, 0.35);
          background: #1d120a;
          color: #f4e4c6;
          font: inherit;
          font-size: 1rem;
          resize: vertical;
          user-select: text;
        }
        .share-note { margin: 0; font-size: 0.85rem; opacity: 0.75; }
        .share-buttons { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; justify-content: center; margin-top: 4px; }
        .share-buttons .blessings-btn { margin: 0; }
        .share-buttons .paint-all { height: 44px; }
        .invite blockquote {
          margin: 0;
          padding: 12px 16px;
          border-left: 3px solid #e2b765;
          background: rgba(255, 220, 160, 0.07);
          border-radius: 0 12px 12px 0;
          font-size: 1.05rem;
          white-space: pre-wrap;
        }
        .lit-status small { font-size: 0.8rem; opacity: 0.8; }
        .light-btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; }
        .btn-thumb { display: none; }
        /* Phone: one sticky bar at the bottom (thumb reach) with their chanukiah inside the main button */
        @media (max-width: 759px) {
          .my-corner { display: none; }
          .my-corner.centered { display: flex; }
          .field-view { padding-top: 40px; }
          .field-view { padding-bottom: 110px; }
          .field-actions {
            position: fixed;
            left: 0;
            right: 0;
            bottom: 0;
            z-index: 8;
            margin: 0;
            padding: 10px 14px calc(12px + env(safe-area-inset-bottom));
            justify-content: center;
            background: rgba(29, 18, 10, 0.92);
            border-top: 1px solid rgba(255, 220, 160, 0.25);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
          }
          .light-btn, .lit-status { flex: 1; max-width: 300px; height: 60px; }
          .btn-thumb {
            display: block;
            width: 72px;
            height: 60px;
            flex-shrink: 0;
            padding: 4px 6px;
            border-radius: 14px;
            border: 1px solid rgba(255, 220, 160, 0.55);
            background: rgba(36, 22, 12, 0.95);
            box-shadow: 0 0 16px rgba(255, 190, 100, 0.3);
            cursor: pointer;
          }
          .field-actions .music-btn { width: 52px; height: 52px; flex-shrink: 0; }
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
          .split .colors-panel, .split .options { display: none; }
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
          .split .top-tools { right: calc(42% + 12px); }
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
        .top-tools { position: absolute; top: 12px; right: 12px; display: flex; gap: 8px; z-index: 5; }
        .top-tools button {
          height: 40px;
          min-width: 44px;
          padding: 0 14px;
          border-radius: 999px;
          border: 1px solid rgba(255, 220, 160, 0.35);
          background: rgba(29, 18, 10, 0.7);
          color: #f4e4c6;
          font: inherit;
          font-size: 0.95rem;
          cursor: pointer;
        }
        .top-tools button.on { background: rgba(226, 183, 101, 0.25); }
        .options { display: flex; flex-direction: column; align-items: center; gap: 12px; margin-top: 16px; z-index: 1; }
        .swatches { display: flex; gap: 10px; }
        .swatches button {
          width: 34px;
          height: 34px;
          border-radius: 999px;
          border: 2px solid transparent;
          cursor: pointer;
          box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4);
        }
        .swatches { align-items: center; }
        .row-icon { display: inline-flex; color: #e2b765; opacity: 0.9; margin-right: 4px; }
        .colors-panel {
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 10px;
          margin: 2px 0 6px;
          padding: 12px 14px;
          border-radius: 16px;
          background: rgba(29, 18, 10, 0.75);
          border: 1px solid rgba(255, 220, 160, 0.18);
          max-width: 560px;
        }
        .row-title {
          margin: 4px 0 -4px;
          font-size: 0.72rem;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #e2b765;
          text-shadow: none;
        }
        .row-title:first-child { margin-top: 0; }
        .colors-panel .styles { opacity: 1; gap: 10px; }
        .colors-panel .styles button { width: 38px; height: 38px; font-size: 1.3rem; }
        .colors-panel .styles span { min-width: 150px; }
        .color-row { display: flex; align-items: center; gap: 10px; flex-wrap: nowrap; }
        .color-row .row-icon { width: 28px; justify-content: center; flex-shrink: 0; }
        .paint-row { flex-wrap: wrap; }
        .paint-row .palette { flex-wrap: nowrap; gap: 5px; }
        .paint-row .palette button { width: 24px; }
        .palette { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
        .palette button {
          width: 26px;
          height: 34px;
          border-radius: 7px;
          border: 2px solid transparent;
          box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
          cursor: pointer;
        }
        .palette button.on { border-color: #fff4dc; transform: translateY(-4px); box-shadow: 0 0 12px rgba(255, 220, 150, 0.6); }
        .paint-all {
          height: 34px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid rgba(255, 220, 160, 0.35);
          background: rgba(29, 18, 10, 0.85);
          color: #f4e4c6;
          font: inherit;
          font-size: 0.85rem;
          cursor: pointer;
        }
        .paint-help { align-self: center; margin: 0; font-size: 0.85rem; opacity: 0.7; }
        .swatches button.on { border-color: #f4e4c6; }
        .nights { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; justify-content: center; font-size: 0.9rem; opacity: 0.9; }
        .nights span { margin-right: 4px; }
        .nights button {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          border: 1px solid rgba(255, 220, 160, 0.35);
          background: rgba(255, 220, 160, 0.08);
          color: #f4e4c6;
          font: inherit;
          cursor: pointer;
        }
        .nights button.on { background: #e2b765; color: #1d120a; }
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
        .paintable { cursor: pointer; }
        .paintable rect:first-child { transition: fill 0.25s; }
        .tappable.next rect:first-child { filter: drop-shadow(0 0 6px rgba(255, 210, 120, 0.9)); }

        /* Hover and press feedback, so everything feels alive */
        .page button { transition: transform 0.15s ease, background-color 0.2s, box-shadow 0.2s, border-color 0.2s, filter 0.2s; }
        .page button:active { transform: scale(0.94); }
        .menorah g { transition: filter 0.2s; }
        @media (hover: hover) {
          .page button:hover { transform: translateY(-2px); filter: brightness(1.12); box-shadow: 0 0 18px rgba(255, 200, 110, 0.35); border-color: rgba(255, 220, 160, 0.7); }
          .page button:active { transform: scale(0.94); }
          .swatches button:hover { transform: scale(1.15); }
          .menorah g.paintable:hover rect:first-child { filter: drop-shadow(0 0 8px rgba(255, 240, 200, 0.9)); }
          .palette button:hover { transform: translateY(-3px) scale(1.08); }
          .menorah g.tappable:hover { filter: drop-shadow(0 0 10px rgba(255, 210, 120, 0.95)); }
          .menorah g.next:hover rect:first-child { filter: drop-shadow(0 0 12px rgba(255, 220, 140, 1)); }
          .menorah > g:last-of-type:hover { filter: drop-shadow(0 0 8px rgba(255, 220, 150, 0.8)); cursor: grab; }
          .styles span { transition: color 0.2s; }
          .styles:hover span { color: #ffe3ad; }
        }
        .flame { animation: flicker 0.18s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: bottom center; }
        @keyframes flicker { from { opacity: 0.92; } to { opacity: 1; } }
      `}</style>
    </div>
  );
}
