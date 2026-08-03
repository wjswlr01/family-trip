'use client';

import { useEffect } from 'react';
import clsx from 'clsx';

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  ariaLabel?: string;
  /**
   * 이미 열려 있는 다른 시트 **위에** 겹쳐 띄운다 (예: 편집 시트 위의 삭제 확인).
   * 아래 시트를 덮도록 z 를 올리고, 스크롤 잠금은 건너뛴다 — 이 시트가 닫힐 때
   * 잠금을 풀면 아직 열려 있는 아래 시트 뒤로 본문이 다시 스크롤된다.
   */
  stacked?: boolean;
};

/**
 * 바텀시트 — 시안 §"바텀시트":
 *  - radius-sheet(24) 상단만
 *  - 그랩바 40×4 #DDDDDD 상단
 *  - 스크림 #222222 42% (var(--color-scrim))
 *  - 상단 패딩 8 / 하단 세이프에어리어 26
 *  - shadow-sheet
 *  - ESC 로 닫힘 + scrim 클릭으로 닫힘
 */
export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  ariaLabel,
  stacked = false,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    if (stacked) return () => window.removeEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, stacked]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      className={clsx('fixed inset-0 flex justify-center', stacked ? 'z-[60]' : 'z-50')}
    >
      {/* Scrim */}
      <button
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-scrim"
      />
      {/* Sheet */}
      <div
        className={clsx(
          'relative mt-auto w-full max-w-app bg-card',
          'rounded-t-sheet shadow-sheet',
          'pb-[calc(env(safe-area-inset-bottom)+26px)] pt-2',
          'animate-in slide-in-from-bottom duration-200',
        )}
      >
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-text-disabled" />
        {(title || description) && (
          <div className="flex flex-col gap-1.5 px-6">
            {title && <div className="text-h3 font-semibold text-text">{title}</div>}
            {description && <div className="text-body-sm text-text-muted">{description}</div>}
          </div>
        )}
        <div className="px-6">{children}</div>
        {footer && <div className="mt-5 px-6">{footer}</div>}
      </div>
    </div>
  );
}
