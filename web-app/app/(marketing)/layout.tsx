import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';

export default function MarketingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0A0A0A]">
      <Header />
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  );
}
