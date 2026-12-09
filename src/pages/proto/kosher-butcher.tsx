import Head from 'next/head';

// The game is a 9:16 portrait build. On wide screens keep it in a phone-shaped
// frame so its layout doesn't stretch; on phones it fills the screen.
export default function KosherButcherPlay() {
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
        <title>Kosher Butcher — Prototype</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <iframe
        src="/proto/games/kosher-butcher/index.html"
        title="Kosher Butcher"
        allow="autoplay; fullscreen"
        style={{
          border: 'none',
          width: 'min(100vw, calc(100vh * 9 / 16))',
          height: 'min(100vh, calc(100vw * 16 / 9))',
          background: '#29211c',
        }}
      />
    </div>
  );
}
