import type { Metadata } from 'next';
// Claude Fable 5.2, 2026-12-27: fonts are now files in app/fonts (next/font/local). The old code used next/font/google, which
// downloaded all three fonts from Google on every build, and a failed download ("An error occurred in next/font") killed the build.
import localFont from 'next/font/local';
import Link from 'next/link';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { Footer } from './components/Footer';
import { WebSiteJsonLd, OrganizationJsonLd } from './components/JsonLd';

// --- Fonts ---
// Same CSS variable names, display and weights (400 to 700 covers 400/500/600/700) as the Google config. Each file is the
// fontsource variable latin subset (weight axis only), so one file serves every weight. Licenses sit beside the files.
const fraunces = localFont({
  src: [{ path: './fonts/fraunces-latin-wght-normal.woff2', weight: '400 700', style: 'normal' }],
  variable: '--font-fraunces',
  display: 'swap',
  fallback: ['Georgia', 'serif'],
});

const inter = localFont({
  src: [{ path: './fonts/inter-latin-wght-normal.woff2', weight: '400 700', style: 'normal' }],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

const dmSans = localFont({
  src: [{ path: './fonts/dm-sans-latin-wght-normal.woff2', weight: '400 700', style: 'normal' }],
  variable: '--font-dm-sans',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

// --- Metadata ---
export const metadata: Metadata = {
  metadataBase: new URL('https://legalaimcp.com'),
  title: {
    template: '%s | LegalAIMCP',
    default: 'LegalAIMCP — AI Integrations for Law Firms',
  },
  description:
    'The curated directory of AI-powered integrations for law firms. Find MCP servers for contract review, case management, legal research, and more.',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://legalaimcp.com',
    siteName: 'LegalAIMCP',
    title: 'LegalAIMCP — AI Integrations for Law Firms',
    description:
      'The curated directory of AI-powered integrations for law firms. Find MCP servers for contract review, case management, legal research, and more.',
  },
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: 'TnOf7EIAGpLLCO0LgtZ3IbCPM1GSm5q1BhMZ78IlApM',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${dmSans.variable}`}>
      <body className="bg-warm-white text-charcoal font-body">
        {/* JSON-LD structured data */}
        <WebSiteJsonLd />
        <OrganizationJsonLd />

        {/* Sticky header nav */}
        <header className="sticky top-0 z-50 bg-warm-white/95 backdrop-blur-sm border-b border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            {/* Left: Wordmark */}
            <Link
              href="/"
              className="font-display text-lg sm:text-xl font-bold text-navy shrink-0"
            >
              LegalAIMCP
            </Link>

            {/* Right: Desktop nav (lg+) */}
            <nav className="hidden lg:flex items-center gap-6">
              <Link
                href="/servers"
                className="font-sans text-sm text-charcoal hover:text-gold-text transition-colors"
              >
                Browse
              </Link>
              {/* Our own MCP server. Sits second because it is the only
                  first-party tool on the site — everything else here is a
                  pointer to someone else's product. */}
              <Link
                href="/mcp"
                className="font-sans text-sm text-charcoal hover:text-gold-text transition-colors"
              >
                MCP Server
              </Link>
              <Link
                href="/submit"
                className="font-sans text-sm text-charcoal hover:text-gold-text transition-colors"
              >
                Submit a Tool
              </Link>
              <Link
                href="/blog"
                className="font-sans text-sm text-charcoal hover:text-gold-text transition-colors"
              >
                Blog
              </Link>
              <Link
                href="/workflow-plan"
                className="font-sans text-sm text-charcoal hover:text-gold-text transition-colors"
              >
                Free workflow plan
              </Link>
              <Link
                href="/claude-setup-for-law-firms"
                className="font-sans text-sm font-semibold text-gold-text underline decoration-1 underline-offset-2 hover:text-navy transition-colors"
              >
                Get setup help
              </Link>
            </nav>

            {/* Right: Mobile/tablet nav (< lg) */}
            <nav className="flex lg:hidden items-center gap-3">
              <Link
                href="/servers"
                className="font-sans text-sm text-charcoal hover:text-gold-text transition-colors"
              >
                Browse
              </Link>
              <Link
                href="/claude-setup-for-law-firms"
                className="font-sans text-xs font-semibold text-gold-text underline decoration-1 underline-offset-2 whitespace-nowrap"
              >
                Get setup help
              </Link>
            </nav>
          </div>
        </header>

        {children}

        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
