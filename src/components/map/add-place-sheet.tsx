'use client';

import Link from 'next/link';
import { ChevronRight, Plus } from 'lucide-react';
import { BottomSheet } from '@/components/ui';
import { CATEGORY_ICON, CATEGORY_LABEL } from '@/components/places/category';
import type { SavedPlace } from '@/lib/hooks/use-places';

type Props = {
  open: boolean;
  onClose: () => void;
  dayNo: number;
  /** 저장함에 있고 아직 이 날에 없는 장소만 넘긴다. */
  candidates: SavedPlace[];
  saving: boolean;
  onAdd: (place: SavedPlace) => void;
};

/**
 * 저장함에서 그 날로 장소를 넣는다. 새 장소 검색은 저장 탭에 있으므로 링크로만 잇는다
 * — 지도 위에서 검색까지 열면 시트가 두 겹이 된다.
 */
export function AddPlaceSheet({ open, onClose, dayNo, candidates, saving, onAdd }: Props) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Day ${dayNo} 에 장소 넣기`}
      description="저장함에 있는 장소 중에서 고릅니다. 시간은 마지막 일정 다음으로 잡힙니다."
    >
      <div className="mt-4 flex max-h-[50dvh] flex-col gap-1 overflow-y-auto overscroll-contain">
        {candidates.length === 0 ? (
          <p className="rounded-card border border-dashed border-hairline p-5 text-center text-body-sm text-text-muted">
            넣을 수 있는 저장 장소가 없어요.
          </p>
        ) : (
          candidates.map((p) => {
            const Icon = CATEGORY_ICON[p.category];
            return (
              <button
                key={p.id}
                type="button"
                disabled={saving}
                onClick={() => onAdd(p)}
                className="flex items-center gap-3 rounded-card px-1 py-2.5 text-left active:bg-mute disabled:opacity-60"
              >
                <span className="grid h-9 w-9 flex-none place-items-center rounded-card bg-mute text-text-muted">
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body font-semibold text-text">{p.name}</span>
                  <span className="truncate text-caption text-text-muted">
                    {CATEGORY_LABEL[p.category]}
                    {p.address && ` · ${p.address}`}
                  </span>
                </span>
                <Plus className="h-4 w-4 flex-none text-accent" strokeWidth={1.5} />
              </button>
            );
          })
        )}
      </div>

      <Link
        href="/saved"
        className="mt-4 flex h-12 items-center justify-center gap-1 rounded-button border border-hairline text-body font-semibold text-text-muted"
      >
        저장 탭에서 새 장소 찾기
        <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
      </Link>
    </BottomSheet>
  );
}
