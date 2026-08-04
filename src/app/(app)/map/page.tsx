import { redirect } from 'next/navigation';

/**
 * "지도" 탭은 "스케줄" 로 이름·경로가 바뀌었다. 이전 URL 로 들어오는 진입점을
 * 그대로 새 경로로 보낸다 — 북마크·외부 링크가 죽지 않게.
 */
export default function MapRedirect() {
  redirect('/schedule');
}
