import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: '가족여행',
  description: '가족 전용 프라이빗 여행 앱',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // maximumScale 을 두지 않는다 — 사진 번역의 작은 글씨를 핀치 줌으로 키워 봐야 한다.
  themeColor: '#F7F7F7',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-dvh bg-bg font-sans text-text">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
