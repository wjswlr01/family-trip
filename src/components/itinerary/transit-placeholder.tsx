/**
 * 시안 02 일정의 이동 구간 자리 — Phase 4 에서 Routes API 로 채운다.
 * 지금은 정보 없음 상태를 얇게 표시.
 */
export function TransitPlaceholder() {
  return (
    <div className="flex gap-3">
      <div className="flex w-12 flex-none justify-center">
        <div className="w-px bg-text-disabled" />
      </div>
      <div className="flex-1 py-1.5 text-caption text-text-muted">
        이동 정보는 Phase 4 에서 채워집니다
      </div>
    </div>
  );
}
