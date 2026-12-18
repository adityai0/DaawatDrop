import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'DaawatDrop — Zero Waste for Winter Feasts',
  description:
    'Real-time winter surplus food rescue orchestrated on AWS for Jabalpur using Step Functions, DynamoDB, and SNS.',
  icons: {
    icon: '/dd_logo.png',
  },
};

export const viewport: Viewport = { colorScheme: 'light', themeColor: '#F9FCFA' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="scroll-smooth bg-[#F9FCFA]">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} flex min-h-screen flex-col overflow-x-hidden bg-[#F9FCFA] font-sans text-[#141815] antialiased`}
      >
        <Navbar />
        <div className="flex-1">{children}</div>
        <Footer />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  );
}
