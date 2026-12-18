import Head from 'next/head';

// Full-screen player page for a prototype. Portrait games are kept in a
// 9:16 phone-shaped frame on wide screens so their layout doesn't stretch.
export default function ProtoFrame({
  title,
  src,
  background = '#171a21',
  portrait = false,
  icon,
  manifest,
}: {
  title: string;
  src: string;
  background?: string;
  portrait?: boolean;
  // Home-screen icon (180px PNG) and web app manifest, used when the game is saved to a phone.
  icon?: string;
  manifest?: string;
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
        {icon && <link rel="apple-touch-icon" href={icon} />}
        {icon && <link rel="icon" type="image/png" href={icon} />}
        {manifest && <link rel="manifest" href={manifest} />}
        {(icon || manifest) && <meta name="theme-color" content={background} />}
        {(icon || manifest) && <meta name="apple-mobile-web-app-title" content={title} />}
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
