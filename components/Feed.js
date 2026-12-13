'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usd, ago, UNIT_LABEL, avatar } from '@/lib/api';
import { Icon, CoinLogo } from './ui';

const UNIT_ICON = { infantry: Icon.crosshair, tank: Icon.move, helicopter: Icon.strike, jet: Icon.strike, bomber: Icon.fire };

function useTick(ms = 5000) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}

export function MarketFeed({ items, title = 'Market feed', showCoin = false, empty }) {
  useTick();
  return (
    <section className="panel feed">
      <div className="panel-hd"><h3>{title}</h3><span className="live-dot" aria-hidden="true" /></div>
      {items.length === 0 ? (
        <p className="panel-empty">{empty}</p>
      ) : (
        <ul className="feed-list">
          {items.map((t) => {
            const U = UNIT_ICON[t.unit] || Icon.crosshair;
            const side = t.kind === 'victory' ? t.side : t.side === 'buy' ? 'bull' : 'bear';
            return (
              <li key={t.id + (t.mint || '')} className={`feed-item feed-item--${side} ${t.unit && t.unit !== 'infantry' ? 'is-big' : ''} ${t.deployed ? 'is-deployed' : ''} ${t.kol ? 'is-kol' : ''}`}>
                {t.kind === 'victory' ? (
                  <>
                    <span className="feed-ic"><Icon.flag size={16} /></span>
                    <span className="feed-main"><b>{side === 'bull' ? 'Bulls' : 'Bears'} win round {t.round}</b><span className="feed-sub">Field resets around the new price</span></span>
                  </>
                ) : t.kind === 'airstrike' ? (
                  <>
                    <span className="feed-ic"><Icon.fire size={16} /></span>
                    <span className="feed-main"><b>Buyback airstrike</b><span className="feed-sub">{t.sol.toFixed(3)} SOL of fees bought and burned</span></span>
                  </>
                ) : (
                  <>
                    {showCoin ? <Link href={`/${t.mint}`} className="feed-coin"><CoinLogo src={t.image} symbol={t.symbol} size={26} /></Link>
                      : t.kol ? <span className="feed-ic feed-ic--kol"><CoinLogo src={avatar(t.kol.x)} symbol={t.kol.name} size={32} /></span>
                      : <span className="feed-ic"><U size={16} /></span>}
                    <span className="feed-main">
                      {t.kol
                        ? <b>General {t.kol.name} joins the {side === 'bull' ? 'Bulls' : 'Bears'}{t.kol.x && <a className="feed-x" href={`https://x.com/${t.kol.x}`} target="_blank" rel="noreferrer"> @{t.kol.x}</a>}</b>
                        : <b>{showCoin && t.symbol ? `$${t.symbol} ` : ''}{side === 'bull' ? 'Bulls' : 'Bears'} deploy {UNIT_LABEL[t.unit] || 'Infantry'}</b>}
                      <a className="feed-sub mono" href={`https://solscan.io/tx/${t.sig}`} target="_blank" rel="noreferrer">{t.wallet}</a>
                      {t.deployed && <span className="feed-tag">via No Man's Land</span>}
                    </span>
                    <span className="feed-amt"><span className="num">{usd(t.usd)}</span><span className="feed-ago">{ago(t.ts)}</span></span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
