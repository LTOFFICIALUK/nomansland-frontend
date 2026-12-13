'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon, Mark, XLogo, SolanaLogo, CopyText } from './ui';
import { usePhantom, connect, disconnect } from '@/lib/phantom';
import { isMint, TOKEN_MINT, X_HANDLE } from '@/lib/api';

export function CaSearch({ big = false, autoFocus = false }) {
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  const router = useRouter();
  const go = (e) => {
    e.preventDefault();
    const s = v.trim();
    if (!isMint(s)) { setErr('Paste a Solana contract address'); return; }
    setErr('');
    router.push('/' + s);
  };
  return (
    <form className={`search ${big ? 'search--big' : ''}`} onSubmit={go} role="search">
      <Icon.search size={big ? 20 : 16} />
      <input value={v} onChange={(e) => { setV(e.target.value); setErr(''); }} placeholder={big ? 'Paste any Solana CA to open its battlefield' : 'Paste a CA'} spellCheck={false} autoComplete="off" aria-label="Contract address" autoFocus={autoFocus} />
      <button type="submit" className="search-go">{big ? 'Open battlefield' : 'Go'}</button>
      {err && <span className="search-err">{err}</span>}
    </form>
  );
}

export function Header() {
  const pk = usePhantom();
  const [menu, setMenu] = useState(false);
  return (
    <header className="hdr">
      <div className="hdr-in">
        <Link href="/" className="brand" aria-label="No Man's Land home">
          <Mark size={30} />
          <span className="brand-word">NO MAN'S LAND</span>
        </Link>
        <div className="hdr-search"><CaSearch /></div>
        <div className="hdr-right">
          {pk ? (
            <div className="wallet">
              <button type="button" className="btn btn--ghost" onClick={() => setMenu((m) => !m)}><Icon.wallet size={16} /><span className="mono wallet-key">{pk}</span></button>
              {menu && <div className="wallet-menu"><button type="button" onClick={() => { disconnect(); setMenu(false); }}>Disconnect Phantom</button></div>}
            </div>
          ) : (
            <button type="button" className="btn btn--accent" onClick={() => connect().catch(() => {})}><Icon.wallet size={16} />Connect Phantom</button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="ftr">
      <div className="ftr-in">
        <span className="ftr-brand"><Mark size={20} /> No Man's Land <span className="ftr-chain"><SolanaLogo size={12} /> Solana</span></span>
        <span className="ftr-ca">
          <span className="ftr-label">CA</span>
          {TOKEN_MINT ? <CopyText text={TOKEN_MINT} /> : <span className="mono ftr-pending">pending launch</span>}
        </span>
        {X_HANDLE && (
          <a className="ftr-x" href={`https://x.com/${X_HANDLE}`} target="_blank" rel="noreferrer"><XLogo /> @{X_HANDLE}</a>
        )}
      </div>
    </footer>
  );
}
