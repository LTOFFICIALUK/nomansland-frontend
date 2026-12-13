import { notFound } from 'next/navigation';
import FieldView from '@/components/FieldView';

const isMint = (s) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
const API = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export async function generateMetadata({ params }) {
  const { mint } = await params;
  if (!isMint(mint)) return {};
  try {
    const r = await fetch(`${API}/api/search/${mint}`, { next: { revalidate: 600 } });
    const m = await r.json();
    if (m?.symbol) return { title: `$${m.symbol} battlefield | No Man's Land`, description: `The live war for $${m.symbol}. Buys send in the Bulls, sells send in the Bears.` };
  } catch {}
  return { title: "Battlefield | No Man's Land" };
}

export default async function Page({ params }) {
  const { mint } = await params;
  if (!isMint(mint)) notFound();
  return <FieldView mint={mint} />;
}
