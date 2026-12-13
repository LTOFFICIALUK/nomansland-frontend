'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import Battlefield from './battle/Battlefield';
import { PRESET_OPTIONS } from './battle/presets';
import DeployPanel from './DeployPanel';
import { MarketFeed } from './Feed';
import { WhoFighting } from './Kols';
import { Icon, CoinLogo, Price, FrontGauge, Select, CopyText, SolanaLogo } from './ui';
import { api, useSocket, usd, pct, usePrefersMobile, supplyOf, mcapAt, mcapTicks } from '@/lib/api';

export function FieldHud({ state, compact = false }) {
  const m = state?.meta || {};
  if (!state?.meta) return null;
  return (
    <div className={`hud ${compact ? 'hud--compact' : ''}`}>
      <div className="hud-coin">
        <CoinLogo src={m.image} symbol={m.symbol} size={compact ? 34 : 44} />
        <div className="hud-id">
          <span className="hud-sym">{m.symbol ? `$${m.symbol}` : ''}</span>
          {m.name && <span className="hud-name">{m.name}</span>}
        </div>
        {state?.price != null && <span className="hud-price"><Price value={state.price} /></span>}
      </div>
      <div className="hud-score">
        <span className="hud-wins bull"><b className="num">{state?.wins?.bull ?? 0}</b> Bulls</span>
        <span className="hud-round">Round {state?.round?.number ?? 1}</span>
        <span className="hud-wins bear">Bears <b className="num">{state?.wins?.bear ?? 0}</b></span>
      </div>
    </div>
  );
}

export function ForceBar({ state }) {
  const f = state?.force;
  if (!f) return null;
  const sup = supplyOf(state.meta);
  const mcNow = sup && state.price ? state.price * sup : state.meta?.mcapUsd ?? state.meta?.fdvUsd ?? null;
  const bearAt = mcapAt(state, -1), bullAt = mcapAt(state, 1);
  return (
    <div className="forcebar">
      <div className="mcrow">
        {bearAt != null && <span className="mc-end bear"><small>Bears win at</small><b className="num">{usd(bearAt)}</b></span>}
        {mcNow != null && <span className="mc-now"><small>Market cap</small><b className="num">{usd(mcNow)}</b></span>}
        {bullAt != null && <span className="mc-end bull"><small>Bulls win at</small><b className="num">{usd(bullAt)}</b></span>}
      </div>
      <FrontGauge front={state.front || 0}
        bull={<><Icon.arrowUp size={13} /> {usd(f.bullUsd) || '$0'} <span className="dim">{f.bullCount} buys</span></>}
        bear={<><span className="dim">{f.bearCount} sells</span> {usd(f.bearUsd) || '$0'} <Icon.arrowDown size={13} /></>} />
      <span className="forcebar-cap">Last {f.windowMin} minutes of trades. Round {state.round?.number ?? 1} ends at {Math.round((state.round?.band || 0.08) * 100)}% either way.</span>
    </div>
  );
}

export default function FieldView({ mint }) {
  const mobile = usePrefersMobile();
  const bf = useRef(null);
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [feed, setFeed] = useState([]);
  const [preset, setPreset] = useState('dusk');
  const [soundOn, setSoundOn] = useState(false);
  const [banner, setBanner] = useState(null);
  const [feeBps, setFeeBps] = useState(0);
  const loaded = useRef(false);

  useEffect(() => { api('/api/health').then((h) => setFeeBps(h.feeLive ? h.feeBps : 0)).catch(() => {}); }, []);

  useEffect(() => {
    loaded.current = false; setState(null); setFeed([]); setError(null);
    api(`/api/field/${mint}`).then((s) => {
      if (loaded.current) return;
      loaded.current = true;
      setState(s);
      setFeed([...(s.trades || [])].reverse().slice(0, 60));
      bf.current?.load(s);
    }).catch((e) => setError(e.message));
  }, [mint]);

  const onReplay = useCallback((t) => {
    setFeed((f) => {
      const items = [t];
      if (t.victory) items.unshift({ id: 'v' + t.id, kind: 'victory', side: t.victory.side, round: t.victory.round });
      return [...items, ...f].slice(0, 80);
    });
    if (t.victory) {
      setBanner(t.victory.side);
      setTimeout(() => setBanner(null), 4200);
    }
  }, []);

  useSocket([mint], (m) => {
    if (m.mint !== mint) return;
    if (m.type === 'snapshot' && !loaded.current) {
      loaded.current = true; setState(m.state); setFeed([...(m.state.trades || [])].reverse().slice(0, 60)); bf.current?.load(m.state);
    } else if (m.type === 'trades') {
      setState((s) => ({ ...(s || {}), ...m.state, trades: s?.trades }));
      bf.current?.ingest(m.trades, m.state);
    } else if (m.type === 'state') {
      setState((s) => ({ ...(s || {}), ...m.state, trades: s?.trades }));
    } else if (m.type === 'airstrike') {
      bf.current?.airstrike();
      setFeed((f) => [{ id: 'a' + m.strike.signature, kind: 'airstrike', sol: m.strike.sol }, ...f]);
    }
  });

  const tickKey = `${state?.round?.anchor}|${state?.meta?.mcapUsd ?? state?.meta?.fdvUsd}`;
  useEffect(() => { if (state) bf.current?.ticks(mcapTicks(state)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tickKey]);

  const m = state?.meta || {};
  return (
    <div className="field-page">
      <section className="stage">
        <Battlefield ref={bf} preset={preset} soundOn={soundOn} mobile={mobile} onReplay={onReplay} />
        <div className="stage-top"><FieldHud state={state} /></div>
        <div className="stage-tools">
          <Select label="Lighting" value={preset} onChange={setPreset} options={PRESET_OPTIONS} icon={<Icon.sun size={15} />} />
          <button type="button" className={`tool ${soundOn ? 'on' : ''}`} onClick={() => setSoundOn((v) => !v)} aria-label={soundOn ? 'Mute' : 'Sound on'}>{soundOn ? <Icon.sound size={16} /> : <Icon.mute size={16} />}</button>
        </div>
        {!mobile && <div className="stage-hint"><Icon.move size={14} /> Drag or WASD to move. Ctrl + scroll to zoom.</div>}
        <div className="stage-bottom">{state?.ready ? <ForceBar state={state} /> : !error && <div className="stage-wait">Mobilising {m.symbol ? `$${m.symbol}` : 'this coin'}. First trades land in a few seconds.</div>}</div>
        {banner && <div className={`victory victory--${banner}`}><span>{banner === 'bull' ? 'Bulls' : 'Bears'} break through</span><small>Round won. New round starting.</small></div>}
        {error && <div className="stage-error"><p>{error === 'coin not indexed yet' ? 'This coin is still being indexed. Try again in a minute.' : error}</p></div>}
      </section>

      <div className="field-info">
        {state?.meta && (
          <div className="stats">
            {(() => { const sup = supplyOf(m); const v = sup && state.price ? state.price * sup : m.mcapUsd ?? m.fdvUsd; return v != null ? <div className="stat"><span>Market cap</span><b className="num">{usd(v)}</b></div> : null; })()}
            {m.liquidityUsd != null && <div className="stat"><span>Liquidity</span><b className="num">{usd(m.liquidityUsd)}</b></div>}
            {m.volume?.h24 != null && <div className="stat"><span>24h volume</span><b className="num">{usd(m.volume.h24)}</b></div>}
            {m.change?.h24 != null && <div className="stat"><span>24h</span><b className={`num ${m.change.h24 >= 0 ? 'up' : 'down'}`}>{pct(m.change.h24)}</b></div>}
            {m.dex && <div className="stat"><span>Pool</span><b className="cap">{m.dex.replace(/-/g, ' ')}</b></div>}
          </div>
        )}
        <div className="ca-row"><SolanaLogo size={14} /><CopyText text={mint} /></div>
      </div>

      <div className="field-grid">
        <DeployPanel mint={mint} meta={state?.meta} feeBps={feeBps} onDeployed={({ side }) => bf.current?.yourUnit(side)} />
        <div className="field-col">
          <WhoFighting generals={state?.generals || []} />
          <MarketFeed items={feed} empty="Trades appear here as they hit the chain." />
        </div>
      </div>
    </div>
  );
}
