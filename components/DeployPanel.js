'use client';
import { useEffect, useState } from 'react';
import { api, usd } from '@/lib/api';
import { usePhantom, connect, signAndSend } from '@/lib/phantom';
import { Icon, SolanaLogo, CoinLogo } from './ui';

const SOL_PRESETS = [0.1, 0.25, 0.5, 1];
const PCT_PRESETS = [25, 50, 75, 100];

export default function DeployPanel({ mint, meta, onDeployed, feeBps = 0 }) {
  const pk = usePhantom();
  const [side, setSide] = useState('buy');
  const [amount, setAmount] = useState('0.1');
  const [bal, setBal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const loadBal = () => pk && api(`/api/balance?wallet=${pk}&mint=${mint}`).then(setBal).catch(() => {});
  useEffect(() => { setBal(null); loadBal(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [pk, mint]);
  useEffect(() => { setAmount(side === 'buy' ? '0.1' : ''); setMsg(null); }, [side]);

  const sym = meta?.symbol ? `$${meta.symbol}` : 'tokens';

  async function go() {
    setMsg(null);
    if (!pk) { await connect().catch(() => {}); return; }
    const a = Number(amount);
    if (!(a > 0)) { setMsg({ err: true, text: side === 'buy' ? 'Enter how much SOL to deploy' : `Enter how many ${sym} to send in` }); return; }
    setBusy(true);
    try {
      setMsg({ text: 'Building your deployment' });
      const r = await api('/api/swap', { method: 'POST', body: JSON.stringify({ mint, side, amount: a, wallet: pk }) });
      setMsg({ text: 'Confirm in Phantom' });
      const sig = await signAndSend(r.tx);
      setMsg({ ok: true, text: side === 'buy' ? 'Bulls reinforced. Your unit is on the field.' : 'Bears reinforced. Your unit is on the field.', sig });
      api('/api/deployed', { method: 'POST', body: JSON.stringify({ signature: sig, mint, wallet: pk, side }) }).catch(() => {});
      onDeployed?.({ side: side === 'buy' ? 'bull' : 'bear', sig });
      setTimeout(loadBal, 4000);
    } catch (e) {
      const t = /reject|cancel/i.test(e.message) ? 'Deployment cancelled in Phantom' : e.message;
      setMsg({ err: true, text: t });
    } finally { setBusy(false); }
  }

  return (
    <section className="panel deploy">
      <div className="panel-hd"><h3>Join the fight</h3><span className="panel-note">Phantom</span></div>
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={side === 'buy'} className={`seg-btn seg-btn--bull ${side === 'buy' ? 'on' : ''}`} onClick={() => setSide('buy')}><Icon.arrowUp size={16} />Deploy for Bulls</button>
        <button type="button" role="tab" aria-selected={side === 'sell'} className={`seg-btn seg-btn--bear ${side === 'sell' ? 'on' : ''}`} onClick={() => setSide('sell')}><Icon.arrowDown size={16} />Deploy for Bears</button>
      </div>
      <label className="amt">
        <span className="amt-unit">{side === 'buy' ? <><SolanaLogo size={16} /> SOL</> : <><CoinLogo src={meta?.image} symbol={meta?.symbol} size={18} /> {sym}</>}</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="0.0" aria-label="Amount" />
      </label>
      <div className="presets">
        {side === 'buy'
          ? SOL_PRESETS.map((v) => <button type="button" key={v} onClick={() => setAmount(String(v))} className={Number(amount) === v ? 'on' : ''}>{v} SOL</button>)
          : PCT_PRESETS.map((p) => <button type="button" key={p} disabled={!bal?.tokens} onClick={() => bal?.tokens && setAmount(String(+(bal.tokens * p / 100).toFixed(6)))}>{p}%</button>)}
      </div>
      {pk && bal && (
        <p className="bal">Balance <span className="num">{side === 'buy' ? `${bal.sol.toFixed(4)} SOL` : `${bal.tokens.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${sym}`}</span></p>
      )}
      <button type="button" className={`btn btn--deploy btn--${side === 'buy' ? 'bull' : 'bear'}`} disabled={busy} onClick={go}>
        {!pk ? <><Icon.wallet size={18} />Connect Phantom</> : busy ? 'Deploying' : side === 'buy' ? 'Deploy for Bulls' : 'Deploy for Bears'}
      </button>
      {msg && (
        <p className={`deploy-msg ${msg.err ? 'is-err' : ''} ${msg.ok ? 'is-ok' : ''}`}>
          {msg.text}{msg.sig && <> <a href={`https://solscan.io/tx/${msg.sig}`} target="_blank" rel="noreferrer">View on Solscan <Icon.external size={12} /></a></>}
        </p>
      )}
      <p className="deploy-fine">Buying deploys for the Bulls, selling deploys for the Bears. Routed by Jupiter.{feeBps > 0 && ` A ${feeBps / 100}% fee on deployments buys back and burns our token.`}</p>
    </section>
  );
}
