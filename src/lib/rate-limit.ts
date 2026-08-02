// IP 기반 in-memory rate limit.
// ⚠️ Vercel 서버리스는 인스턴스별로 메모리가 분리되어 완전 차단은 불가능.
// 무차별 대입을 "완화" 하는 용도로만 사용하며, 실제 위협 수준이 높아지면
// Upstash / Vercel KV 등 공유 저장소 기반으로 교체할 것.

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number };

export function checkRateLimit(
  key: string,
  { max, windowMs }: { max: number; windowMs: number },
): RateLimitResult {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || now > entry.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (entry.count >= max) {
    return { ok: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { ok: true };
}
