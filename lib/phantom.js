'use client';
import { useEffect, useState } from 'react';

let pubkey = null;
const subs = new Set();
const set = (k) => { pubkey = k; for (const s of subs) s(k); };

export function provider() {
  if (typeof window === 'undefined') return null;
  const p = window.phantom?.solana;
  return p?.isPhantom ? p : null;
}

export function phantomDeepLink() {
  const url = encodeURIComponent(window.location.href);
  return `https://phantom.app/ul/browse/${url}?ref=${encodeURIComponent(window.location.origin)}`;
}

export async function connect() {
  const p = provider();
  if (!p) { window.location.href = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? phantomDeepLink() : 'https://phantom.app/download'; return null; }
  const r = await p.connect();
  set(r.publicKey.toString());
  return pubkey;
}

export async function disconnect() { await provider()?.disconnect(); set(null); }

export function usePhantom() {
  const [k, setK] = useState(pubkey);
  useEffect(() => {
    subs.add(setK);
    const p = provider();
    if (p && !pubkey) p.connect({ onlyIfTrusted: true }).then((r) => set(r.publicKey.toString())).catch(() => {});
    const onChange = (pk) => set(pk ? pk.toString() : null);
    p?.on?.('accountChanged', onChange);
    p?.on?.('disconnect', () => set(null));
    return () => { subs.delete(setK); p?.off?.('accountChanged', onChange); };
  }, []);
  return k;
}

export async function signAndSend(base64Tx) {
  const p = provider();
  if (!p) throw new Error('Phantom not found');
  const { VersionedTransaction } = await import('@solana/web3.js');
  const tx = VersionedTransaction.deserialize(Uint8Array.from(atob(base64Tx), (c) => c.charCodeAt(0)));
  const { signature } = await p.signAndSendTransaction(tx);
  return signature;
}
