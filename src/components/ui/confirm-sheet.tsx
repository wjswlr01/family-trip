'use client';

import { useCallback, useRef, useState } from 'react';
import { BottomSheet } from './bottom-sheet';

/**
 * 확인 시트 — `window.confirm` 대신 쓴다.
 *
 * iOS 사파리는 브라우저 기본 다이얼로그를 무시하거나 막는 경우가 있어, 확인 단계에서
 * 흐름이 그대로 멈춘다(= 삭제가 아예 안 된다). 데스크톱에서만 되니 눈치채기도 어렵다.
 * 그래서 확인은 전부 앱 UI 로 받는다.
 *
 * 되돌릴 수 없는 동작 전용이라 확인 버튼은 항상 danger 색이다.
 */
export type ConfirmRequest = {
  title: string;
  description?: string;
  /** 기본 '삭제'. */
  confirmLabel?: string;
};

type Props = {
  request: ConfirmRequest | null;
  onConfirm: () => void;
  onCancel: () => void;
  /** 편집 시트를 열어 둔 채 확인을 받을 때 (BottomSheet 의 stacked 와 같다). */
  stacked?: boolean;
};

export function ConfirmSheet({ request, onConfirm, onCancel, stacked }: Props) {
  return (
    <BottomSheet
      open={request !== null}
      onClose={onCancel}
      title={request?.title}
      description={request?.description}
      stacked={stacked}
    >
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-13 flex-none rounded-button border border-hairline bg-card px-6 text-body font-semibold text-text-muted"
        >
          취소
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="h-13 flex-1 rounded-button bg-danger text-body-lg font-semibold text-white"
        >
          {request?.confirmLabel ?? '삭제'}
        </button>
      </div>
    </BottomSheet>
  );
}

/**
 * `if (!confirm(...)) return;` 을 그대로 옮겨 쓸 수 있게 프라미스로 감싼다.
 *
 *   const { ask, confirmProps } = useConfirmSheet();
 *   if (!(await ask({ title: '코멘트를 삭제할까요?' }))) return;
 *   ...
 *   <ConfirmSheet {...confirmProps} />
 */
export function useConfirmSheet() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const resolveRef = useRef<((ok: boolean) => void) | null>(null);

  const ask = useCallback((next: ConfirmRequest) => {
    // 앞 요청이 남아 있으면 취소로 닫는다 — 응답 없는 프라미스를 매달아 두지 않는다.
    resolveRef.current?.(false);
    setRequest(next);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const settle = useCallback((ok: boolean) => {
    setRequest(null);
    const resolve = resolveRef.current;
    resolveRef.current = null;
    resolve?.(ok);
  }, []);

  return {
    ask,
    confirmProps: {
      request,
      onConfirm: () => settle(true),
      onCancel: () => settle(false),
    },
  };
}
