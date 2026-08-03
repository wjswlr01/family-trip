export type Currency = 'AUD' | 'KRW';

/** "A$1,234" · 소수점은 있을 때만 두 자리. */
export function formatAud(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const body = Number.isInteger(rounded)
    ? rounded.toLocaleString('ko-KR')
    : rounded.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `A$${body}`;
}

/** "1,234,000원" — 원화는 소수점을 쓰지 않는다. */
export function formatKrw(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

/** 모든 금액은 원화 환산을 함께 보여 준다. 원화로 적은 금액은 환산할 게 없다. */
export function formatMoney(amount: number, currency: Currency, krwPerAud: number): string {
  if (currency === 'KRW') return formatKrw(amount);
  return `${formatAud(amount)} (${formatKrw(amount * krwPerAud)})`;
}

/**
 * 원화를 앞세운 표기 — "1,111,000원 (A$1,234)".
 * 예산 화면의 기본 표기다. 가족이 체감하는 단위가 원화이므로 원화를 먼저 읽게 한다.
 */
export function formatKrwFirst(amount: number, currency: Currency, krwPerAud: number): string {
  if (currency === 'KRW') return formatKrw(amount);
  return `${formatKrw(amount * krwPerAud)} (${formatAud(amount)})`;
}

/** 통화가 섞이므로 합계는 AUD 로 모은다. 표시용 원화는 여기에 환율을 곱해 만든다. */
export function toAud(amount: number, currency: Currency, krwPerAud: number): number {
  return currency === 'KRW' ? amount / krwPerAud : amount;
}

export function toKrw(amount: number, currency: Currency, krwPerAud: number): number {
  return currency === 'KRW' ? amount : amount * krwPerAud;
}
