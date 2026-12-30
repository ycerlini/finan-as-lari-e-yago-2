import type { Metadata, Viewport } from 'next';
import { Shell } from '@/components/Shell';
import './globals.css';
import './santander-ios-dark.css';

export const metadata: Metadata = {
  title: 'Finanças do casal',
  appleWebApp: { capable: true, title: 'Finanças', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};
export const viewport: Viewport = { themeColor: '#0B0F17', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
