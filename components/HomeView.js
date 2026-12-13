'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useCallback } from 'react';
import Battlefield from './battle/Battlefield';
import { FieldHud, ForceBar } from './FieldView';
import { MarketFeed } from './Feed';
import { CaSearch } from './Chrome';
import { Icon, CoinLogo, FrontGauge, Price, SolanaLogo } from './ui';
import EmberField from './EmberField';
import { KolBoard } from './Kols';
import { api, useSocket, usd, pct, TOKEN_MINT, usePrefersMobile, mcapTicks } from '@/lib/api';

function TrendCard({ t, rank }) {
  const live = t.live;
  const m5 = t.tx?.m5;
  // live round front when tracked, otherwise the 5m price move measured against the same 8% band
  const front = live ? live.front : Math.max(-1, Math.min(1, (t.change?.m5 || 0) / 8));
  return (
    <Link href={`/${t.mint}`} className="tcard">
      <div className="tcard-top">
        <span className="tcard-rank num">{rank}</span>
        <CoinLogo src={t.image} symbol={t.symbol} size={40} />
        <div className="tcard-id">
          <b>${t.symbol}</b>
          <span>{t.tokenName}</span>
        </div>
        {live && <span className="tcard-live"><span className="live-dot" />Live</span>}
      </div>
      <FrontGauge compact front={front}
        bull={m5 ? `${m5.buys} buys` : null}
        bear={m5 ? `${m5.sells} sells` : null} />
      <div className="tcard-stats">
        {t.priceUsd != null && <span><Price value={t.priceUsd} /></span>}
        {t.change?.m5 != null && <span className={t.change.m5 >= 0 ? 'up' : 'down'}>{pct(t.change.m5)} <small>5m</small></span>}
        {t.volume?.h1 != null && <span>{usd(t.volume.h1)} <small>1h vol</small></span>}
      </div>
      {live && (
        <div className="tcard-score"><span className="bull">{live.wins.bull} Bulls</span><span>Round {live.round.number}</span><span className="bear">{live.wins.bear} Bears</span></div>
      )}
      <span className="tcard-cta">Enter battlefield <Icon.chevron size={14} className="rot" /></span>
    </Link>
  );
}

function Closest({ list }) {
  return (
    <section className="panel">
      <div className="panel-hd"><h3>Closest to breaking</h3></div>
      {list.length === 0 ? <p className="panel-empty">Rounds appear here as the live fields fill up.</p> : (
        <ul className="closest">
          {list.map((s) => {
            const side = s.front >= 0 ? 'bull' : 'bear';
            const pctLeft = Math.max(0, Math.round((1 - Math.abs(s.front)) * 100));
            return (
              <li key={s.mint}>
                <Link href={`/${s.mint}`}>
                  <CoinLogo src={s.meta?.image} symbol={s.meta?.symbol} size={30} />
                  <span className="closest-id"><b>${s.meta?.symbol}</b><small className={side}>{side === 'bull' ? 'Bulls' : 'Bears'} pushing, {pctLeft}% of the field left</small></span>
                  <span className="closest-g"><FrontGauge compact front={s.front} /></span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function HomeView() {
  const mobile = usePrefersMobile();
  const bf = useRef(null);
  const [home, setHome] = useState(null);
  const [mainState, setMainState] = useState(null);
  const [strikes, setStrikes] = useState([]);
  const [featured, setFeatured] = useState(TOKEN_MINT || null);
  const loadedFor = useRef(null);

  useEffect(() => {
    api('/api/home').then((h) => {
      setHome(h);
      setStrikes(h.strikes || []);
      if (h.main) { loadedFor.current = h.main.mint; setMainState(h.main); bf.current?.load(h.main); }
      else if (!TOKEN_MINT) {
        const hot = [...h.trending].filter((t) => t.live).sort((x, y) => (y.live.force.bullCount + y.live.force.bearCount) - (x.live.force.bullCount + x.live.force.bearCount))[0] || h.trending[0];
        if (hot) setFeatured(hot.mint);
      }
    }).catch(() => {});
    const t = setInterval(() => api('/api/home').then((h) => setHome((p) => ({ ...h, strikes: p?.strikes }))).catch(() => {}), 60_000);
    return () => clearInterval(t);
  }, []);

  useSocket(['*', ...(featured ? [featured] : [])], (m) => {
    if (m.type === 'trending') setHome((h) => (h ? { ...h, trending: m.list } : h));
    if (m.type === 'kolboard') setHome((h) => (h ? { ...h, kolBoard: m.board } : h));
    if (m.type === 'strikes') setStrikes((s) => [...m.strikes.reverse(), ...s].slice(0, 30));
    if (m.type === 'fieldstate') setHome((h) => {
      if (!h) return h;
      const closest = [m.state, ...h.closest.filter((c) => c.mint !== m.state.mint)].sort((a, b) => Math.abs(b.front) - Math.abs(a.front)).slice(0, 6);
      return { ...h, closest };
    });
    if (!featured || m.mint !== featured) return;
    if (m.type === 'snapshot' && loadedFor.current !== featured) { loadedFor.current = featured; setMainState(m.state); bf.current?.load(m.state); }
    if (m.type === 'trades') { setMainState((s) => ({ ...(s || {}), ...m.state })); bf.current?.ingest(m.trades, m.state); }
    if (m.type === 'state') setMainState((s) => ({ ...(s || {}), ...m.state }));
    if (m.type === 'airstrike') bf.current?.airstrike();
  });

  const tickKey = `${mainState?.round?.anchor}|${mainState?.meta?.mcapUsd ?? mainState?.meta?.fdvUsd}`;
  useEffect(() => { if (mainState) bf.current?.ticks(mcapTicks(mainState)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tickKey]);

  const isMain = !!TOKEN_MINT;
  return (
    <div className="home">
      <EmberField />
      <section className="hero">
        <span className="eyebrow"><SolanaLogo size={13} /> Live on Solana</span>
        <h1>Every memecoin<br />is at war.</h1>
        <p className="lede">Every buy sends in the Bulls. Every sell sends in the Bears. Price is the front line. Paste a coin and watch its war, or join it from the field with Phantom.</p>
        <CaSearch big />
      </section>

      <section className="war">
        <div className="war-hd">
          <h2>{isMain ? 'The main war' : 'Hottest battle right now'}</h2>
          {!isMain && <p>Our own war opens on this spot at launch.</p>}
        </div>
        <div className="stage stage--home">
          <Battlefield ref={bf} interactive={false} mobile={mobile} />
          {mainState && <div className="stage-top"><FieldHud state={mainState} compact /></div>}
          {mainState?.ready && <div className="stage-bottom"><ForceBar state={mainState} /></div>}
          {featured && <Link className="stage-enter btn btn--accent" href={`/${featured}`}>Enter battlefield</Link>}
        </div>
      </section>

      <section className="trending">
        <div className="sec-hd"><h2>Trending battles</h2><p>The most active fields on Solana right now.</p></div>
        <div className="tgrid">
          {(home?.trending || []).slice(0, 12).map((t, i) => <TrendCard key={t.mint} t={t} rank={i + 1} />)}
          {!home && Array.from({ length: 6 }, (_, i) => <div key={i} className="tcard tcard--load" />)}
        </div>
      </section>

      <KolBoard board={home?.kolBoard || []} count={home?.kolCount || 0} />

      <section className="duo">
        <MarketFeed items={strikes} title="Biggest strikes" showCoin empty="Strikes over $1K land here the moment they hit a live field." />
        <Closest list={home?.closest || []} />
      </section>
    </div>
  );
}
