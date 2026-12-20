import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'DaawatDrop: Fresh Surplus Food Rescue for Jabalpur',
  description:
    'Coordinating fresh surplus food from weddings and large gatherings to verified local NGOs across Jabalpur before it spoils.',
  icons: {
    icon: '/dd_logo.png',
  },
};

export const viewport: Viewport = { colorScheme: 'light', themeColor: '#FFFFFF' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="scroll-smooth bg-white">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} flex min-h-screen flex-col overflow-x-hidden bg-white font-sans text-[#0A0A0A] antialiased`}
      >
        <div className="flex-1">{children}</div>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  );
}
