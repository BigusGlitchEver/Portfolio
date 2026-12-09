import Head from 'next/head';

// Full-screen player page for a prototype. Portrait games are kept in a
// 9:16 phone-shaped frame on wide screens so their layout doesn't stretch.
export default function ProtoFrame({
  title,
  src,
  background = '#171a21',
  portrait = false,
}: {
  title: string;
  src: string;
  background?: string;
  portrait?: boolean;
}) {
  return (
    <div
      style={{
        height: '100vh',
        width: '100vw',
        background: '#171a21',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Head>
        <title>{`${title} — Prototype`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <iframe
        src={src}
        title={title}
        allow="autoplay; fullscreen; gamepad"
        style={{
          border: 'none',
          background,
          width: portrait ? 'min(100vw, calc(100vh * 9 / 16))' : '100%',
          height: portrait ? 'min(100vh, calc(100vw * 16 / 9))' : '100%',
        }}
      />
    </div>
  );
}
