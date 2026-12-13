import { ImageResponse } from 'next/og';

export const alt = "No Man's Land. Every memecoin is at war.";
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

async function font() {
  try {
    const css = await fetch('https://fonts.googleapis.com/css2?family=Big+Shoulders+Stencil+Display:wght@900&text=' + encodeURIComponent("NO MAN'S LANDEVERY MEMECOIN IS AT WAR.BULLSBEARSLIVE ON SOLANA")).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\)/)?.[1];
    return url ? await fetch(url).then((r) => r.arrayBuffer()) : null;
  } catch { return null; }
}

export default async function OG() {
  const f = await font();
  const fam = f ? 'Stencil' : 'sans-serif';
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(ellipse at 50% 120%, #3a1d14 0%, #0a0708 55%, #050505 100%)', color: '#f4efe6', fontFamily: fam }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 30, letterSpacing: 6, color: '#f2b84b' }}>LIVE ON SOLANA</div>
        <div style={{ display: 'flex', fontSize: 128, lineHeight: 0.92, marginTop: 18, letterSpacing: 2, textAlign: 'center' }}>EVERY MEMECOIN</div>
        <div style={{ display: 'flex', fontSize: 128, lineHeight: 0.92, letterSpacing: 2 }}>IS AT WAR.</div>
        <div style={{ display: 'flex', width: 860, height: 26, marginTop: 54, borderRadius: 13, overflow: 'hidden', position: 'relative' }}>
          <div style={{ width: '58%', background: 'linear-gradient(90deg,#0d3a24,#35e08a)' }} />
          <div style={{ width: 8, background: '#f2b84b', boxShadow: '0 0 30px #f2b84b' }} />
          <div style={{ flex: 1, background: 'linear-gradient(90deg,#ff4d5e,#3d1016)' }} />
        </div>
        <div style={{ display: 'flex', width: 860, justifyContent: 'space-between', marginTop: 14, fontSize: 30, letterSpacing: 4 }}>
          <span style={{ color: '#35e08a' }}>BULLS</span><span style={{ color: '#f4efe6' }}>NO MAN'S LAND</span><span style={{ color: '#ff4d5e' }}>BEARS</span>
        </div>
      </div>
    ),
    { ...size, fonts: f ? [{ name: 'Stencil', data: f, weight: 900 }] : [] }
  );
}
