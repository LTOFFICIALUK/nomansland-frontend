'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

const FORCE_LIFE = 15 * 60; // seconds a deployed unit stays on the field

function frontFor(price, anchor, band) {
  if (!price || !anchor) return 0;
  return Math.max(-1, Math.min(1, Math.log(price / anchor) / Math.log(1 + band)));
}

const Battlefield = forwardRef(function Battlefield({ preset = 'dusk', soundOn = false, interactive = true, mobile = false, onReplay, className = '' }, ref) {
  const box = useRef(null);
  const scene = useRef(null);
  const sound = useRef(null);
  const round = useRef({ anchor: null, band: 0.08 });
  const queue = useRef([]);
  const timers = useRef([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        const { BattleScene } = await import('./BattleScene');
        if (disposed || !box.current) return;
        scene.current = new BattleScene(box.current, { interactive, mobile, preset, sound: { boom: (p) => sound.current?.boom(p), shot: () => sound.current?.shot() } });
        // anything that arrived before the scene loaded
        for (const job of queue.current.splice(0)) job();
      } catch (e) {
        console.error(e); setFailed(true);
      }
    })();
    return () => { disposed = true; timers.current.forEach(clearTimeout); scene.current?.dispose(); scene.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { scene.current?.setPreset(preset); }, [preset]);

  useEffect(() => {
    if (soundOn && !sound.current) import('./sound').then(({ createSound }) => { sound.current = createSound(); sound.current.resume(); });
    if (!soundOn && sound.current) { sound.current.close(); sound.current = null; }
  }, [soundOn]);

  const run = (fn) => { if (scene.current) fn(); else queue.current.push(fn); };

  useImperativeHandle(ref, () => ({
    // full snapshot: rebuild armies instantly from the force window
    load(state) {
      run(() => {
        const s = scene.current;
        s.clear();
        round.current = { anchor: state.round?.anchor, band: state.round?.band || 0.08 };
        const now = Date.now();
        for (const t of state.trades || []) {
          const age = (now - t.ts) / 1000;
          if (age > FORCE_LIFE) continue;
          s.deploy(t, { instant: true, life: FORCE_LIFE - age });
        }
        s.setFront(state.front ?? frontFor(state.price, round.current.anchor, round.current.band), true);
      });
    },
    // live batch: replay with real spacing compressed into the poll gap
    ingest(trades, state) {
      run(() => {
        const s = scene.current;
        if (state?.round?.anchor && !round.current.anchor) round.current = { anchor: state.round.anchor, band: state.round.band };
        const list = [...trades].sort((a, b) => a.ts - b.ts);
        if (!list.length) return;
        const span = Math.max(1, list[list.length - 1].ts - list[0].ts);
        const window = Math.min(8000, 900 * list.length + 600);
        list.forEach((t) => {
          const at = list.length === 1 ? 200 : ((t.ts - list[0].ts) / span) * window;
          timers.current.push(setTimeout(() => {
            if (!scene.current) return;
            s.deploy(t, { life: FORCE_LIFE });
            if (t.victory) {
              s.victory(t.victory.side);
              round.current.anchor = t.victory.to;
            } else if (t.priceUsd) {
              s.setFront(frontFor(t.priceUsd, round.current.anchor, round.current.band));
            }
            onReplay?.(t);
          }, at));
        });
        if (timers.current.length > 400) timers.current = timers.current.slice(-200);
      });
    },
    ticks(list) { run(() => scene.current.setTicks(list)); },
    airstrike() { run(() => scene.current.bigStrike('bull')); },
    yourUnit(side) { run(() => scene.current.deploy({ side, usd: 50, unit: 'infantry', you: true }, { life: FORCE_LIFE })); },
  }));

  return (
    <div ref={box} className={`bf-canvas ${className}`} aria-label="Live 3D battlefield">
      {failed && <div className="bf-fallback">This browser can't render the 3D battlefield. The live feed below still updates.</div>}
    </div>
  );
});

export default Battlefield;
