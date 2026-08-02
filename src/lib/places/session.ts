// Places (New) session token 관리.
//
// 세션 = "타이핑 시작 → 장소 선택" 하나의 사이클.
// 같은 세션 토큰으로 Autocomplete N번 + Place Details 1번을 보내면
// Google 이 한 세션으로 묶어 과금한다 (Autocomplete Session 요금제 적용).
//
// 사용:
//   const session = createSessionToken();
//   ...autocomplete N번...
//   ...details 1번 with same session...
//   consumeSession();  // 세션 종료 → 다음 검색은 새 토큰
//
// UUID v4 는 crypto.randomUUID() 로 생성. 브라우저·Node 모두 지원.

export type SessionToken = string;

export function createSessionToken(): SessionToken {
  return crypto.randomUUID();
}
