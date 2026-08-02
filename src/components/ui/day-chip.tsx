'use client';

import clsx from 'clsx';

type Props = {
  day: number;
  dateLabel?: string; // "1.9 금"
  active?: boolean;
  onClick?: () => void;
  ref?: React.Ref<HTMLButtonElement>;
};

/**
 * Day 칩 — 시안 §"데이 칩":
 *  - 높이 44 고정 (탭 타깃), 좌우 24 패딩, 칩 간격 8
 *  - 활성: accent 채움 + 흰 텍스트 + radius-button(10)
 *  - 비활성: 흰 배경 + hairline + radius-card(12)
 *  - 2줄: Day N / 날짜·요일
 */
export function DayChip({ day, dateLabel, active = false, onClick, ref }: Props) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={clsx(
        'flex h-11 flex-none flex-col items-center justify-center px-6 transition-colors',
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
    </button>
  );
}
