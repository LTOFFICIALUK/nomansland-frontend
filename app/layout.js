import { Big_Shoulders_Stencil, Barlow_Semi_Condensed, JetBrains_Mono } from 'next/font/google';
import { Header, Footer } from '@/components/Chrome';
import './globals.css';

const display = Big_Shoulders_Stencil({ subsets: ['latin'], weight: ['700', '800', '900'], variable: '--f-display' });
const body = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--f-body' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--f-mono' });

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://nomansland.fun';

export const metadata = {
  metadataBase: new URL(SITE),
  title: "No Man's Land | Every memecoin is at war",
  description: 'A live 3D battlefield for every Solana memecoin. Buys send in the Bulls, sells send in the Bears, price is the front line.',
  openGraph: { title: "No Man's Land", description: 'Every memecoin is at war. Paste any Solana CA and watch its battlefield live.', type: 'website', siteName: "No Man's Land" },
  twitter: { card: 'summary_large_image', title: "No Man's Land", description: 'Every memecoin is at war.' },
};

export const viewport = { themeColor: '#050505', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <div className="app">
          <Header />
          <main className="main">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
