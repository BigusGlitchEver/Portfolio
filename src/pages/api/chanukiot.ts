import type { NextApiRequest, NextApiResponse } from 'next';

/* Stores every lit chanukiah, one list per night.
   Uses Upstash Redis (Vercel → Storage → Upstash for Redis). Vercel adds the
   env vars itself. Without them (e.g. `npm run dev`) it keeps everything in
   memory, which is fine for testing but forgets on restart. */

export type LitChanukiah = { id: string; night: number; style: number; metal: number; colors: number[]; at: number };

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const YEAR = 2026;
const MAX_PER_NIGHT = 5000;

const memory = new Map<string, string[]>();
const memoryDevices = new Map<string, Set<string>>();

// Adds this phone to tonight's set. Returns false if it was already there.
async function claim(key: string, device: string): Promise<boolean> {
  if (!URL_) {
    const set = memoryDevices.get(key) ?? new Set<string>();
    memoryDevices.set(key, set);
    if (set.has(device)) return false;
    set.add(device);
    return true;
  }
  return (await redis(['SADD', key, device])) === 1;
}

async function redis(cmd: (string | number)[]) {
  const r = await fetch(URL_!, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error(`Redis ${r.status}`);
  return (await r.json()).result;
}

async function list(key: string): Promise<string[]> {
  if (!URL_) return memory.get(key) ?? [];
  return (await redis(['LRANGE', key, 0, -1])) ?? [];
}

async function push(key: string, value: string): Promise<number> {
  if (!URL_) {
    const l = memory.get(key) ?? [];
    l.push(value);
    memory.set(key, l);
    return l.length;
  }
  return redis(['RPUSH', key, value]);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const night = Number(req.query.night);
      if (!(night >= 1 && night <= 8)) return res.status(400).json({ error: 'bad night' });
      const items = (await list(`chanukah:${YEAR}:night:${night}`)).map((s) => JSON.parse(s));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ items });
    }

    if (req.method === 'POST') {
      const { night, style, metal = 0, colors = Array(8).fill(0), device } = req.body ?? {};
      if (!(Number.isInteger(night) && night >= 1 && night <= 8)) return res.status(400).json({ error: 'bad night' });
      const small = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 20;
      if (!small(style) || !small(metal) || !Array.isArray(colors) || colors.length !== 8 || !colors.every(small)) return res.status(400).json({ error: 'bad option' });
      const key = `chanukah:${YEAR}:night:${night}`;
      if (typeof device !== 'string' || !/^[a-z0-9]{8,40}$/.test(device)) return res.status(400).json({ error: 'bad device' });
      if ((await list(key)).length >= MAX_PER_NIGHT) return res.status(429).json({ error: 'full' });
      // one chanukiah per phone per night
      if (!(await claim(`${key}:devices`, device))) return res.status(409).json({ error: 'already lit tonight' });
      const item: LitChanukiah = { id: Math.random().toString(36).slice(2, 10), night, style, metal, colors, at: Date.now() };
      await push(key, JSON.stringify(item));
      return res.status(200).json({ item });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'server' });
  }
}
