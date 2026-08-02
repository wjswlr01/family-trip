'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { BottomSheet } from '@/components/ui';
import type { PlaceCategory } from '@/lib/hooks/use-places';
import type { PlaceDetails } from '@/lib/places/api';

type Props = {
  open: boolean;
  onClose: () => void;
  details: PlaceDetails | null;
  initialCategory?: PlaceCategory;
  saving?: boolean;
  onConfirm: (input: { category: PlaceCategory; memo: string }) => void;
};

const CATEGORIES: { value: PlaceCategory; label: string }[] = [
  { value: 'food', label: '맛집' },
  { value: 'cafe', label: '카페' },
  { value: 'sight', label: '명소' },
  { value: 'etc', label: '기타' },
];

/**
 * 사용자가 검색 결과에서 하나 선택했을 때 뜨는 시트.
 * 카테고리·메모를 입력받아 places 에 저장.
 */
export function SavePlaceSheet({ open, onClose, details, initialCategory = 'etc', saving, onConfirm }: Props) {
  const [category, setCategory] = useState<PlaceCategory>(initialCategory);
  const [memo, setMemo] = useState('');

  // details 가 새로 오면 상태 초기화
  const detailsKey = details?.id ?? '';
  const [prevKey, setPrevKey] = useState<string>(detailsKey);
  if (detailsKey !== prevKey) {
    setPrevKey(detailsKey);
    setCategory(initialCategory);
    setMemo('');
  }

  if (!details) return null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="저장하기"
      description={`${details.displayName} · ${details.formattedAddress}`}
    >
      <div className="mt-4 flex flex-col gap-4">
        <section className="flex flex-col gap-2">
          <div className="text-label font-semibold text-text-muted">카테고리</div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const active = category === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCategory(c.value)}
                  className={clsx(
                    'h-11 min-w-[68px] px-4 text-body font-semibold',
                    active
                      ? 'rounded-button bg-accent text-white'
                      : 'rounded-card border border-hairline bg-card text-text',
                  )}
                  aria-pressed={active}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <div className="text-label font-semibold text-text-muted">
            메모 <span className="font-normal">(선택)</span>
          </div>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            rows={3}
            placeholder="예: 예약 필수, 저녁 6시 오픈"
            className="min-h-[76px] resize-none rounded-card border border-hairline bg-mute px-3.5 py-3 text-body text-text outline-none focus:border-accent placeholder:text-text-muted"
            maxLength={500}
          />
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
          onClick={() => onConfirm({ category, memo: memo.trim() })}
          disabled={saving}
          className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
        >
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>
    </BottomSheet>
  );
}
