import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 준비 탭은 앨범 탭으로 바뀌었다. 준비물 · 여행 정보는 홈 맨 아래에 있다.
  // 예전 링크·홈 화면 바로가기로 들어와도 길을 잃지 않게 홈으로 보낸다.
  // permanent: false(307) — 308 은 브라우저가 영구히 기억해 나중에 /prep 을 다시 쓸 수 없다.
  async redirects() {
    return [{ source: '/prep', destination: '/home', permanent: false }];
  },
  images: {
    // Supabase Storage 공개 URL (프로필 아바타 등)
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
  },
};

export default nextConfig;
