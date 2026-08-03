'use client';

import { useState } from 'react';
import { BottomSheet } from '@/components/ui';

type Props = {
  open: boolean;
  onClose: () => void;
  dayNo: number;
  dateLabel: string;
  initial: string;
  saving: boolean;
  onSubmit: (body: string) => void;
};

/** 그 날의 한 줄 타이틀 (day_notes) — "이 날은 무슨 날인지". 비우고 저장하면 지워진다. */
export function DayNoteSheet({
  open,
  onClose,
  dayNo,
  dateLabel,
  initial,
  saving,
  onSubmit,
}: Props) {
  const [body, setBody] = useState(initial);

  // 시트가 새로 열릴 때 초기화 (setState-during-render 패턴 — React 19 권장).
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setBody(initial);
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="이 날의 타이틀"
      description={`Day ${dayNo} · ${dateLabel}`}
    >
      <div className="mt-4 flex flex-col gap-2">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="예) 본다이~쿠지 해안 산책"
          aria-label="이 날의 타이틀"
          className="w-full resize-none rounded-button border border-hairline bg-card px-3 py-2.5 text-body text-text outline-none placeholder:text-text-disabled focus:border-accent"
        />
        <p className="text-caption text-text-muted">비우고 저장하면 타이틀이 지워집니다.</p>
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
          disabled={saving || body.trim() === initial.trim()}
          onClick={() => onSubmit(body)}
          className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
        >
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>
    </BottomSheet>
  );
}
