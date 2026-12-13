import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="nf"><h1>Off the map</h1><p>That isn't a Solana contract address.</p><Link className="btn btn--accent" href="/">Back to the war</Link></div>
  );
}
