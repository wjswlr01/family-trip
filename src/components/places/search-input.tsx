'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { autocomplete, placeDetails, type PlaceDetails, type Prediction } from '@/lib/places/api';
import { createSessionToken, type SessionToken } from '@/lib/places/session';

type Props = {
  onPick: (details: PlaceDetails) => void; // 사용자가 predictions 중 하나 선택
  placeholder?: string;
};

/**
 * 시안 05 저장한 장소 상단 검색 UI.
 *  - 300ms 디바운스
 *  - 세션 토큰 하나로 Autocomplete N번 + Place Details 1번을 묶어 과금
 *  - 선택 즉시 새 세션 토큰 발급
 */
export function PlacesSearchInput({ onPick, placeholder = '장소·주소 검색' }: Props) {
  const [query, setQuery] = useState('');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [lastFetched, setLastFetched] = useState('');
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<SessionToken>(createSessionToken());
  const abortRef = useRef<AbortController | null>(null);

  // loading 은 상태 대신 파생값: query 가 최근 fetch 완료된 값과 다르면 로딩 중.
  const trimmed = query.trim();
  const loading = trimmed !== '' && trimmed !== lastFetched;

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      abortRef.current?.abort();
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const t = setTimeout(async () => {
      try {
        const result = await autocomplete(q, sessionRef.current, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setPredictions(result);
        setError(null);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setError(e instanceof Error ? e.message : '검색 실패');
      } finally {
        if (!ctrl.signal.aborted) setLastFetched(q);
      }
    }, 300);

    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query]);

  // 쿼리가 바뀌면 이전 결과·에러가 잠깐 보이지 않도록 렌더 시점에 계산
  const shownPredictions = trimmed ? predictions : [];
  const shownError = trimmed ? error : null;

  async function onSelect(placeId: string) {
    setFetchingDetails(true);
    try {
      const details = await placeDetails(placeId, sessionRef.current);
      // 세션 소비 → 새 세션 발급
      sessionRef.current = createSessionToken();
      setQuery('');
      setPredictions([]);
      onPick(details);
    } catch (e) {
      setError(e instanceof Error ? e.message : '장소 정보 조회 실패');
    } finally {
      setFetchingDetails(false);
    }
  }

  const hasResults = shownPredictions.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-11 items-center gap-2 rounded-button border border-accent bg-mute px-3.5">
        <Search className="h-5 w-5 flex-none text-text-muted" strokeWidth={1.5} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-text-muted"
          disabled={fetchingDetails}
          aria-label="장소 검색"
        />
        {query && !loading && !fetchingDetails && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="검색어 지우기"
            className="grid h-6 w-6 flex-none place-items-center rounded-full text-text-muted"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
        {(loading || fetchingDetails) && (
          <Loader2 className="h-4 w-4 flex-none animate-spin text-text-muted" strokeWidth={2} />
        )}
      </div>

      {query.trim() && (
        <div className="overflow-hidden rounded-card bg-card">
          {hasResults ? (
            shownPredictions.map((p, i) => (
              <button
                key={p.placeId}
                type="button"
                disabled={fetchingDetails}
                onClick={() => onSelect(p.placeId)}
                className={`flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors active:bg-mute disabled:opacity-60 ${i > 0 ? 'border-t border-divider' : ''}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-body-lg font-semibold text-text truncate">{p.primary}</div>
                  {p.secondary && (
                    <div className="text-body-sm text-text-muted truncate">{p.secondary}</div>
                  )}
                </div>
              </button>
            ))
          ) : loading ? (
            <div className="px-3.5 py-3 text-body-sm text-text-muted">검색 중…</div>
          ) : shownError ? (
            <div className="px-3.5 py-3 text-body-sm text-danger-strong">{shownError}</div>
          ) : (
            <div className="px-3.5 py-3 text-body-sm text-text-muted">
              검색 결과가 없어요
            </div>
          )}
        </div>
      )}
    </div>
  );
}
