'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Trash2 } from 'lucide-react';
import { BottomSheet, DayChip } from '@/components/ui';
import { tripDays, type Trip } from '@/lib/hooks/use-current-trip';

type Props = {
  open: boolean;
  onClose: () => void;
  trip: Trip | null;
  placeName: string | null;
  initial: { day_no: number; time: string; note: string }; // 편집 시작값
  saving?: boolean;
  onSubmit: (input: { day_no: number; time: string; note: string }) => void;
  onDelete: () => void;
  /** 열자마자 메모로 초점을 보낸다 — 메모를 고치러 들어온 경우. */
  focusNote?: boolean;
};

/**
 * 시안 06 바텀시트의 편집 버전.
 * 이미 배치된 itinerary_item 의 Day/시간 을 수정하거나 삭제.
 */
export function ItineraryItemSheet({
  open,
  onClose,
  trip,
  placeName,
  initial,
  saving,
  onSubmit,
  onDelete,
  focusNote,
}: Props) {
  const days = trip ? tripDays(trip) : [];
  const [dayNo, setDayNo] = useState(initial.day_no);
  const [hour, setHour] = useState(() => initial.time.split(':')[0] ?? '10');
  const [minute, setMinute] = useState(() => initial.time.split(':')[1] ?? '00');
  const [note, setNote] = useState(initial.note);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  // 시트가 새로 열리거나 편집 대상이 바뀔 때 초기화
  //   (setState-during-render 패턴 — React 19 권장)
  const openKey = open ? `${initial.day_no}|${initial.time}|${initial.note}` : '';
  const [prevOpenKey, setPrevOpenKey] = useState(openKey);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (open) {
      setDayNo(initial.day_no);
      const [h = '10', m = '00'] = initial.time.split(':');
      setHour(h);
      setMinute(m);
      setNote(initial.note);
    }
  }

  useEffect(() => {
    if (open && focusNote) noteRef.current?.focus();
  }, [open, focusNote]);

  const canSubmit = trip !== null && isValidTime(hour, minute);
  const dirty =
    dayNo !== initial.day_no ||
    `${padHour(hour)}:${minute}` !== initial.time ||
    note.trim() !== initial.note.trim();

  if (!trip) return null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="일정 수정"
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
          <div
            className={clsx(
              'flex h-13 items-center justify-center gap-2 rounded-button border bg-card',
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
        </section>

        {/* 그날 그 장소 계획 — 같은 장소를 다른 날에 또 넣으면 메모는 각각이다. */}
        <section className="flex flex-col gap-2">
          <div className="text-label font-semibold text-text-muted">메모</div>
          <textarea
            ref={noteRef}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="예) 창가 자리로 예약, 굴 먼저 시키기"
            aria-label="장소 메모"
            className="w-full resize-none rounded-button border border-hairline bg-card px-3 py-2.5 text-body text-text outline-none placeholder:text-text-disabled focus:border-accent"
          />
        </section>

        <button
          type="button"
          onClick={onDelete}
          disabled={saving}
          className="mt-2 flex h-11 items-center justify-center gap-2 rounded-button border border-danger-subtle-border bg-danger-subtle text-body font-semibold text-danger-strong disabled:opacity-60"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
          일정에서 빼기
        </button>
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
          disabled={!canSubmit || !dirty || saving}
          onClick={() => onSubmit({ day_no: dayNo, time: `${padHour(hour)}:${minute}`, note })}
          className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
        >
          {saving ? '저장 중…' : `Day ${dayNo} · ${padHour(hour)}:${minute} 로 저장`}
        </button>
      </div>
    </BottomSheet>
  );
}

function clampHour(v: string): string {
  const digits = v.replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  const n = Number(digits);
  return n > 23 ? '23' : digits;
}
function clampMinute(v: string): string {
  const digits = v.replace(/\D/g, '').slice(0, 2);
  if (!digits) return '';
  const n = Number(digits);
  return n > 59 ? '59' : digits;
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
