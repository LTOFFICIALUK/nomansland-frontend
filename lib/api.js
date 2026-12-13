'use client';
import { useEffect, useRef, useState } from 'react';

export const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8099').replace(/\/$/, '');
export const WS_URL = API.replace(/^http/, 'ws') + '/ws';
export const TOKEN_MINT = (process.env.NEXT_PUBLIC_TOKEN_MINT || '').trim();
export const X_HANDLE = (process.env.NEXT_PUBLIC_X_HANDLE || '').trim();

export async function api(path, init) {
  const r = await fetch(API + path, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

export const isMint = (s) => typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());

// One shared socket per tab, with resubscribe on reconnect.
let sock = null;
const handlers = new Set();
const wanted = new Set();
let retry = 0;

function connect() {
  if (typeof window === 'undefined') return;
  if (sock && (sock.readyState === 0 || sock.readyState === 1)) return;
  sock = new WebSocket(WS_URL);
  sock.onopen = () => { retry = 0; for (const s of wanted) sock.send(JSON.stringify({ sub: s })); };
  sock.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } for (const h of handlers) h(m); };
  sock.onclose = () => { sock = null; if (handlers.size) setTimeout(connect, Math.min(8000, 800 * 2 ** retry++)); };
  sock.onerror = () => { try { sock.close(); } catch {} };
}

export function useSocket(subs, onMessage) {
  const ref = useRef(onMessage);
  ref.current = onMessage;
  const key = subs.join(',');
  useEffect(() => {
    const h = (m) => ref.current(m);
    handlers.add(h);
    for (const s of subs) wanted.add(s);
    connect();
    if (sock && sock.readyState === 1) for (const s of subs) sock.send(JSON.stringify({ sub: s }));
    return () => {
      handlers.delete(h);
      for (const s of subs) { wanted.delete(s); if (sock && sock.readyState === 1 && s !== '*') sock.send(JSON.stringify({ unsub: s })); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

export function usePrefersMobile() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 760px)');
    const f = () => setM(q.matches);
    f(); q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return m;
}

// ---------- formatting ----------
export function usd(n, opts = {}) {
  if (n == null || !Number.isFinite(n)) return null;
  const a = Math.abs(n);
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return '$' + (n / 1e3).toFixed(opts.k ?? 1) + 'K';
  if (a >= 1) return '$' + n.toFixed(2);
  return '$' + n.toFixed(2);
}

export function price(n) {
  if (n == null || !Number.isFinite(n)) return null;
  if (n >= 1) return '$' + n.toFixed(4);
  const s = n.toExponential(3);
  const [m, e] = s.split('e');
  const zeros = -Number(e) - 1;
  if (zeros >= 4) {
    const digits = (Number(m) * 1000).toFixed(0);
    return { lead: '$0.0', zeros, digits };
  }
  return '$' + n.toPrecision(4);
}

export function pct(n) {
  if (n == null || !Number.isFinite(n)) return null;
  return (n > 0 ? '+' : '') + n.toFixed(Math.abs(n) >= 100 ? 0 : 1) + '%';
}

export function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  return Math.floor(s / 3600) + 'h';
}

export const UNIT_LABEL = { infantry: 'Infantry', tank: 'Tank', helicopter: 'Helicopter strike', jet: 'Jet strike', bomber: 'Bombing run' };

// Supply from the indexer's own market cap / price, so every MC figure is derived from real data.
export function supplyOf(meta) {
  const mc = meta?.mcapUsd ?? meta?.fdvUsd;
  return mc && meta?.priceUsd ? mc / meta.priceUsd : null;
}
export function mcapAt(state, f) {
  const sup = supplyOf(state?.meta);
  const a = state?.round?.anchor, b = state?.round?.band || 0.08;
  if (!sup || !a) return null;
  return a * Math.pow(1 + b, f) * sup;
}
export function mcapTicks(state) {
  const out = [];
  for (const f of [-1, -0.5, 0, 0.5, 1]) {
    const v = mcapAt(state, f);
    if (v == null) return [];
    out.push({ f, text: usd(v), major: f === -1 || f === 1, color: f === 1 ? '#35e08a' : f === -1 ? '#ff4d5e' : null });
  }
  return out;
}

export const avatar = (x) => (x ? `https://unavatar.io/x/${x}` : null);
