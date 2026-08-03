'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { BottomSheet, DayChip } from '@/components/ui';
import type { Trip } from '@/lib/hooks/use-current-trip';
import { tripDays } from '@/lib/hooks/use-current-trip';

type Props = {
  open: boolean;
  onClose: () => void;
  trip: Trip | null;
  placeName: string | null; // 헤더용
  /** 지도 탭처럼 이미 어떤 Day 를 보고 있을 때 그 Day·시각으로 열린다. */
  initialDay?: number;
  initialTime?: string;
  saving?: boolean;
  onConfirm: (input: { day_no: number; time: string }) => void;
};

/**
 * 시안 06 바텀시트 — "일정에 넣기".
 * Day 칩 + HH:mm 시간 인풋 + 확인 버튼.
 */
export function AddToItinerarySheet({
  open,
  onClose,
  trip,
  placeName,
  initialDay,
  initialTime,
  saving,
  onConfirm,
}: Props) {
  const days = trip ? tripDays(trip) : [];
  const [dayNo, setDayNo] = useState<number>(initialDay ?? 0);
  const [hour, setHour] = useState(initialTime?.slice(0, 2) ?? '10');
  const [minute, setMinute] = useState(initialTime?.slice(3, 5) ?? '00');

  // 시트가 새로 열릴 때마다 초기화 (setState-during-render 패턴 — React 19 권장).
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDayNo(initialDay ?? 0);
      setHour(initialTime?.slice(0, 2) ?? '10');
      setMinute(initialTime?.slice(3, 5) ?? '00');
    }
  }

  const canSubmit = trip !== null && isValidTime(hour, minute);

  if (!trip) return null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="일정에 넣기"
      description={placeName ?? undefined}
    >
      <div className="mt-4 flex flex-col gap-4">
        <section className="flex flex-col gap-2">
          <div className="text-label font-semibold text-text-muted">날짜</div>
          <div className="flex flex-wrap gap-2">
            {days.map((d) => (
              <DayChip
                key={d.day}
                day={d.day}
                dateLabel={d.label}
                active={dayNo === d.day}
                onClick={() => setDayNo(d.day)}
              />
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="text-label font-semibold text-text-muted">시간</div>
          <div className="flex items-center gap-2">
            <div
              className={clsx(
                'flex h-13 flex-1 items-center justify-center gap-2 rounded-button border bg-card',
                isValidTime(hour, minute) ? 'border-accent' : 'border-hairline',
              )}
            >
              <input
                type="text"
                inputMode="numeric"
                value={hour}
                onChange={(e) => setHour(clampHour(e.target.value))}
                className="w-10 bg-transparent text-center text-title font-semibold tabular text-text outline-none"
                maxLength={2}
                aria-label="시"
              />
              <span className="text-h3 font-normal text-text-muted">:</span>
              <input
                type="text"
                inputMode="numeric"
                value={minute}
                onChange={(e) => setMinute(clampMinute(e.target.value))}
                className="w-10 bg-transparent text-center text-title font-semibold tabular text-text outline-none"
                maxLength={2}
                aria-label="분"
              />
            </div>
          </div>
          {!isValidTime(hour, minute) && (
            <p className="text-body-sm text-danger">시간을 00:00 ~ 23:59 로 입력하세요.</p>
          )}
        </section>
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="h-13 flex-none rounded-button border border-hairline bg-card px-6 text-body font-semibold text-text-muted disabled:opacity-60"
        >
          취소
        </button>
        <button
          type="button"
          disabled={!canSubmit || saving}
          onClick={() => onConfirm({ day_no: dayNo, time: `${padHour(hour)}:${minute}` })}
          className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
        >
          {saving ? '저장 중…' : `Day ${dayNo} · ${padHour(hour)}:${minute} 에 추가`}
        </button>
      </div>
    </BottomSheet>
  );
}

function clampHour(v: string): string {
  const digits = v.replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  const n = Number(digits);
  if (n > 23) return '23';
  return digits;
}

function clampMinute(v: string): string {
  const digits = v.replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  const n = Number(digits);
  if (n > 59) return '59';
  return digits;
}

function padHour(h: string): string {
  return String(Number(h || '0')).padStart(2, '0');
}

function isValidTime(h: string, m: string): boolean {
  if (!h || !m) return false;
  const hn = Number(h);
  const mn = Number(m);
  return Number.isFinite(hn) && Number.isFinite(mn) && hn >= 0 && hn <= 23 && mn >= 0 && mn <= 59;
}
