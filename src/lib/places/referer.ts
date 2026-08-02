/**
 * NEXT_PUBLIC_GOOGLE_MAPS_API_KEY 는 HTTP referrer 제한이 걸린 브라우저 키다.
 * 서버에서 fetch 하면 Referer 가 비어 Google 이 403 으로 막는다
 * ("Requests from referer <empty> are blocked").
 *
 * 그래서 이 요청을 실제로 띄운 페이지의 주소를 그대로 실어 보낸다. 우회가 아니라
 * 사실 그대로다 — 우리 앱 페이지에서 시작된 요청이고, 그 도메인은 어차피 허용
 * 목록에 있어야 브라우저 쪽 Places 호출도 동작한다.
 */
export function callerReferer(req: Request): string {
  const referer = req.headers.get('referer');
  if (referer) return referer;
  const origin = req.headers.get('origin');
  if (origin) return `${origin}/`;
  return `${new URL(req.url).origin}/`;
}
