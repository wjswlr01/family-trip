// Next.js 가 서버 부팅 시 한 번 호출한다.
// env.ts 를 import 하면 필수 환경 변수 누락 여부를 곧바로 검사하고
// 문제가 있으면 어떤 변수가 없는지 나열해 던진다.
// (개별 라우트가 처음 호출될 때까지 기다리지 않고 부팅 로그에서 확인 가능)
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('@/lib/env');
  }
}
