'use client';

import clsx from 'clsx';

type Props = {
  day: number;
  dateLabel?: string; // "1.9 금"
  active?: boolean;
  /** 우상단 개수 배지 (앨범의 사진 수). 0 이면 숨긴다. */
  count?: number;
  onClick?: () => void;
  ref?: React.Ref<HTMLButtonElement>;
};

/**
 * Day 칩 — 시안 §"데이 칩":
 *  - 높이 44 고정 (탭 타깃), 좌우 24 패딩, 칩 간격 8
 *  - 활성: accent 채움 + 흰 텍스트 + radius-button(10)
 *  - 비활성: 흰 배경 + hairline + radius-card(12)
 *  - 2줄: Day N / 날짜·요일
 *  - count 를 주면 우상단에 작은 개수 배지 (앨범)
 */
export function DayChip({ day, dateLabel, active = false, count, onClick, ref }: Props) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={clsx(
        'relative flex h-11 flex-none flex-col items-center justify-center px-6 transition-colors',
        active
          ? 'rounded-button bg-accent text-white'
          : 'rounded-card bg-card text-text border border-hairline',
      )}
      aria-pressed={active}
    >
      <span className="text-label font-semibold leading-none">Day {day}</span>
      {dateLabel && (
        <span
          className={clsx(
            'text-micro font-normal leading-tight mt-0.5',
            active ? 'text-white/85' : 'text-text-muted',
          )}
        >
          {dateLabel}
        </span>
      )}
      {!!count && (
        <span
          className={clsx(
            'absolute right-1.5 top-1 min-w-4 rounded-pill px-1 text-center text-micro font-semibold leading-4 tabular',
            active ? 'bg-white/25 text-white' : 'bg-accent-subtle text-accent',
          )}
          aria-label={`사진 ${count}장`}
        >
          {count}
        </span>
      )}
    </button>
  );
}
