import { redirect } from 'next/navigation';

/**
 * 준비 탭은 앨범 탭으로 바뀌었다. 준비물 · 여행 정보는 홈 맨 아래에 있다.
 * 예전 링크·홈 화면 바로가기로 들어와도 길을 잃지 않게 홈으로 보낸다.
 */
export default function PrepPage() {
  redirect('/home');
}
