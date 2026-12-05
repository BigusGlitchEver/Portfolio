import type { NextApiRequest, NextApiResponse } from 'next';
import { ImageResponse } from 'next/og';
import { renderToStaticMarkup } from 'react-dom/server';
import { MiniChanukiah, METALS, STYLES, CANDLE_COLORS } from '../../components/chanukiah-art';

/* The link-preview picture for a shared chanukiah (what shows in texts and WhatsApp).
   Everything it needs is in the link itself, so it works without looking anything up:
   /api/chanukiah-image?see=<night>&s=<style>&mt=<metal>&cl=<8 candle colors> */

const int = (v: unknown, max: number) => {
  const x = Number(v);
  return Number.isInteger(x) && x >= 0 && x < max ? x : 0;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const night = Math.min(Math.max(int(req.query.see, 9), 1), 8);
  const style = int(req.query.s, STYLES.length);
  const metal = int(req.query.mt, METALS.length);
  const colors = String(req.query.cl ?? '')
    .split(',')
    .slice(0, 8)
    .map((c) => int(c, CANDLE_COLORS.length));
  while (colors.length < 8) colors.push(0);

  const svg = renderToStaticMarkup(
    <MiniChanukiah lit={{ id: 'share', night, style, metal, colors, at: 0 }} bodyOpacity={1} />,
  )
    .replace('width="100%"', 'width="600"')
    .replace('height="100%"', 'height="480"');
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

  const image = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 40,
          background: 'radial-gradient(circle at 35% 55%, #6a3f1c 0%, #2a180b 45%, #0f0905 100%)',
          color: '#f4e4c6',
          fontFamily: 'serif',
        }}
      >
        <img src={src} width={600} height={480} alt="" />
        <div style={{ display: 'flex', flexDirection: 'column', width: 460 }}>
          <div style={{ fontSize: 34, color: '#e2b765' }}>{`Night ${night} of Chanukah`}</div>
          <div style={{ fontSize: 62, lineHeight: 1.1, marginTop: 14 }}>I lit my chanukiah.</div>
          <div style={{ fontSize: 62, lineHeight: 1.1 }}>Light yours with me!</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
  const png = Buffer.from(await image.arrayBuffer());
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.status(200).send(png);
}
