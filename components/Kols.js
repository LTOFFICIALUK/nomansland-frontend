'use client';
import Link from 'next/link';
import { usd, ago, avatar } from '@/lib/api';
import { CoinLogo, FrontGauge, Icon, XLogo } from './ui';

// Generals who have taken a side in the current round of one battlefield.
export function WhoFighting({ generals = [] }) {
  return (
    <section className="panel who">
      <div className="panel-hd"><h3>Who's fighting</h3><span className="panel-note">This round</span></div>
      {generals.length === 0 ? (
        <p className="panel-empty">Tracked KOLs show up here the moment one takes a side in this round.</p>
      ) : (
        <ul className="who-list">
          {generals.map((g) => (
            <li key={g.wallet} className={`who-item who-item--${g.side}`}>
              <CoinLogo src={avatar(g.x)} symbol={g.name} size={38} />
              <span className="who-main">
                <b>{g.name}</b>
                {g.x ? <a href={`https://x.com/${g.x}`} target="_blank" rel="noreferrer" className="who-x"><XLogo size={11} /> @{g.x}</a> : <span className="who-x mono">{g.wallet}</span>}
              </span>
              <span className="who-side">
                <span className={g.side}>{g.side === 'bull' ? 'Bulls' : 'Bears'}</span>
                <span className="num">{usd(g.usd)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Coins tracked KOLs are fighting over right now, across all of Solana.
export function KolBoard({ board = [], count = 0 }) {
  return (
    <section className="kolboard">
      <div className="sec-hd">
        <h2>Generals on the move</h2>
        <p>{count ? `${count} tracked KOL wallets, live. ` : ''}The coins they are fighting over in the last 2 hours.</p>
      </div>
      {board.length === 0 ? (
        <p className="panel-empty center">The board fills as tracked KOLs trade.</p>
      ) : (
        <div className="kgrid">
          {board.map((e) => {
            const total = e.buys + e.sells;
            const front = total ? (e.buys - e.sells) / total : 0;
            return (
              <Link key={e.mint} href={`/${e.mint}`} className="kcard">
                <div className="kcard-top">
                  <CoinLogo src={e.meta?.image} symbol={e.meta?.symbol} size={40} />
                  <div className="tcard-id">
                    <b>{e.meta?.symbol ? `$${e.meta.symbol}` : 'Unnamed coin'}</b>
                    <span>{e.kols.length} {e.kols.length === 1 ? 'general' : 'generals'} in the fight</span>
                  </div>
                  <span className="kcard-ago">{ago(e.last)}</span>
                </div>
                <div className="kcard-faces">
                  {e.kols.slice(0, 7).map((k) => (
                    <span key={k.wallet} className={`face face--${k.side === 'buy' ? 'bull' : 'bear'}`} title={`${k.name} ${k.side === 'buy' ? 'with the Bulls' : 'with the Bears'}`}>
                      <CoinLogo src={avatar(k.x)} symbol={k.name} size={30} />
                    </span>
                  ))}
                  {e.kols.length > 7 && <span className="face-more">+{e.kols.length - 7}</span>}
                </div>
                <div className="kcard-names">{e.kols.slice(0, 3).map((k) => k.name).join(', ')}{e.kols.length > 3 ? ` and ${e.kols.length - 3} more` : ''}</div>
                <FrontGauge compact front={front}
                  bull={e.buys ? `${e.buys} ${e.buys === 1 ? 'buy' : 'buys'} ${usd(e.buyUsd)}` : null}
                  bear={e.sells ? `${usd(e.sellUsd)} ${e.sells} ${e.sells === 1 ? 'sell' : 'sells'}` : null} />
                <span className="tcard-cta">{e.live ? 'Battle live' : 'Open battlefield'} <Icon.chevron size={14} className="rot" /></span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
