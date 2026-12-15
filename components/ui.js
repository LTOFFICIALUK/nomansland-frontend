'use client';
import { useEffect, useRef, useState } from 'react';
import { price as fmtPrice } from '@/lib/api';

// ---- line icons ----
const I = (d, vb = '0 0 24 24') => function Icon({ size = 18, className = '' }) {
  return <svg width={size} height={size} viewBox={vb} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{d}</svg>;
};
export const Icon = {
  search: I(<><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>),
  wallet: I(<><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 9h14a4 4 0 0 1 4 4" /><circle cx="16.5" cy="13.5" r="1.2" /></>),
  sound: I(<><path d="M4 10v4h4l5 4V6L8 10z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>),
  mute: I(<><path d="M4 10v4h4l5 4V6L8 10z" /><path d="m17 9 5 6M22 9l-5 6" /></>),
  sun: I(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
  chevron: I(<path d="m6 9 6 6 6-6" />),
  arrowUp: I(<path d="M12 19V5M5 12l7-7 7 7" />),
  arrowDown: I(<path d="M12 5v14M19 12l-7 7-7-7" />),
  strike: I(<><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></>),
  crosshair: I(<><circle cx="12" cy="12" r="8" /><path d="M12 2v5M12 17v5M2 12h5M17 12h5" /></>),
  flag: I(<><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>),
  copy: I(<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>),
  check: I(<path d="m5 12 5 5 9-10" />),
  x: I(<path d="M4 4l16 16M20 4 4 20" />),
  external: I(<><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>),
  move: I(<><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" /></>),
  fire: I(<path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.5-6-4-8-.5 2-1.5 3-3 3 0-3-1-6-3-8 0 3-4 6-4 13 0 4.2 3 7 7 7z" />),
};

// X logo (brand mark, drawn as a line icon)
export function XLogo({ size = 15 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.9 3h6.4l4.4 5.9zm-1.1 16.2h1.7L7.4 4.7H5.6z" /></svg>;
}

export function SolanaLogo({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 397 311" aria-label="Solana">
      <defs><linearGradient id="solg" x1="360" y1="-37" x2="141" y2="383" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#00FFA3" /><stop offset="1" stopColor="#DC1FFF" /></linearGradient></defs>
      <path fill="url(#solg)" d="M64.6 237.9a11.7 11.7 0 0 1 8.3-3.4h317.4c5.2 0 7.8 6.3 4.1 10l-62.7 62.7a11.7 11.7 0 0 1-8.3 3.4H6.1c-5.2 0-7.8-6.3-4.1-10zM64.6 3.4A12 12 0 0 1 72.9 0h317.4c5.2 0 7.8 6.3 4.1 10l-62.7 62.7a11.7 11.7 0 0 1-8.3 3.4H6.1c-5.2 0-7.8-6.3-4.1-10zM332.1 120a11.7 11.7 0 0 0-8.3-3.4H6.4c-5.2 0-7.8 6.3-4.1 10L65 189.3a11.7 11.7 0 0 0 8.3 3.4h317.4c5.2 0 7.8-6.3 4.1-10z" />
    </svg>
  );
}

// Brand mark: two opposing chevrons with the contested seam between them.
export function Mark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0b0b0c" />
      <path d="M10 18l12 14-12 14" fill="none" stroke="#f4efe6" strokeWidth="5" strokeLinecap="square" />
      <path d="M54 18 42 32l12 14" fill="none" stroke="#f4efe6" strokeWidth="5" strokeLinecap="square" />
      <path d="M32 10v6M32 22v6M32 34v6M32 46v8" stroke="#f2b84b" strokeWidth="4" strokeLinecap="square" />
    </svg>
  );
}

export function CoinLogo({ src, symbol, size = 36 }) {
  const [bad, setBad] = useState(false);
  const letter = (symbol || '?').replace(/^\$/, '').slice(0, 2).toUpperCase();
  // some coin image hosts block hotlinking, so coin art goes through an image proxy at the size shown
  const shown = src && /^https?:/.test(src) && !src.includes('unavatar.io') ? `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${size * 2}&h=${size * 2}&fit=cover&output=webp` : src;
  if (!src || bad) return <span className="coin-logo coin-logo--blank" style={{ width: size, height: size, fontSize: size * 0.36 }}>{letter}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="coin-logo" src={shown} alt={symbol || ''} width={size} height={size} onError={() => setBad(true)} loading="lazy" />;
}

export function Price({ value }) {
  const p = fmtPrice(value);
  if (p == null) return null;
  if (typeof p === 'string') return <span className="num">{p}</span>;
  return <span className="num">{p.lead}<sub>{p.zeros}</sub>{p.digits}</span>;
}

// Front gauge: -1 bears hold everything, +1 bulls broke through.
export function FrontGauge({ front = 0, bull = null, bear = null, compact = false }) {
  const x = ((front + 1) / 2) * 100;
  return (
    <div className={`gauge ${compact ? 'gauge--compact' : ''}`}>
      <div className="gauge-track">
        <div className="gauge-bull" style={{ width: `${x}%` }} />
        <div className="gauge-bear" style={{ width: `${100 - x}%` }} />
        <div className="gauge-line" style={{ left: `${x}%` }} />
        <span className="gauge-zone gauge-zone--l" /><span className="gauge-zone gauge-zone--r" />
      </div>
      {(bull != null || bear != null) && (
        <div className="gauge-labels"><span className="bull">{bull}</span><span className="bear">{bear}</span></div>
      )}
    </div>
  );
}

// Styled dropdown, never a native select.
export function Select({ value, options, onChange, icon, label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', f);
    return () => document.removeEventListener('pointerdown', f);
  }, []);
  const cur = options.find((o) => o.value === value);
  return (
    <div className={`select ${open ? 'is-open' : ''}`} ref={ref}>
      <button type="button" className="select-btn" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open} aria-label={label}>
        {icon}<span>{cur?.label}</span><Icon.chevron size={14} />
      </button>
      {open && (
        <ul className="select-menu" role="listbox">
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" onClick={() => { onChange(o.value); setOpen(false); }}>
                <span>{o.label}</span>{o.value === value && <Icon.check size={14} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CopyText({ text, className = '' }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={`copy ${className}`} onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }}>
      <span className="mono">{text}</span>{ok ? <Icon.check size={14} /> : <Icon.copy size={14} />}
    </button>
  );
}
