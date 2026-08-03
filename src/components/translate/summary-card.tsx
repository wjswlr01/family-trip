'use client';

import { AlertTriangle, Sparkles } from 'lucide-react';
import type { PhotoSummary } from '@/lib/translate/types';

const KIND_LABEL: Record<PhotoSummary['kind'], string> = {
  menu: '메뉴판',
  sign: '표지판',
  notice: '안내문',
  other: '사진',
};

type Props = { summary: PhotoSummary | null; loading: boolean };

/**
 * 사진 한 장을 통째로 읽어 정리한 카드. 줄별 번역은 잔글씨를 목록 아래에 묻어 버리는데,
 * 정작 중요한 것이 그 잔글씨(카드 수수료·서비스 차지·공휴일 할증)라서 여기서 먼저 알린다.
 * 접지 않는다 — 접어 두면 못 보고 지나간다.
 */
export function SummaryCard({ summary, loading }: Props) {
  if (loading) return <Skeleton />;
  if (!summary) return null;

  return (
    <section className="border-t border-hairline p-4">
      <h3 className="flex items-center gap-1.5 t-sm font-semibold text-text-muted">
        <Sparkles className="h-4 w-4 text-accent" strokeWidth={1.5} />
        요약
        <span className="font-normal">· {KIND_LABEL[summary.kind]}</span>
      </h3>

      <p className="pt-1.5 whitespace-pre-wrap t-md text-text">{summary.summary}</p>

      {summary.cautions.length > 0 && (
        <div className="mt-3 rounded-card bg-warning-subtle p-3">
          <h4 className="flex items-center gap-1.5 t-sm font-semibold text-warning-strong">
            <AlertTriangle className="h-4 w-4" strokeWidth={2} />
            꼭 확인하세요
          </h4>
          <ul className="flex flex-col gap-1 pt-1.5">
            {summary.cautions.map((c, i) => (
              <li key={i} className="flex gap-1.5 t-md font-semibold text-warning-strong">
                <span aria-hidden>·</span>
                <span className="min-w-0 flex-1">{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.categories.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {summary.categories.map((c, i) => (
            <li key={i}>
              <span className="block t-sm font-semibold text-text">{c.name}</span>
              <span className="block t-sm text-text-muted">{c.items.join(' · ')}</span>
            </li>
          ))}
        </ul>
      )}

      {summary.recommendations.length > 0 && (
        <div className="mt-3 rounded-card bg-accent-subtle p-3">
          <h4 className="t-sm font-semibold text-accent">이런 걸 시켜 보세요</h4>
          <ul className="flex flex-col gap-1 pt-1.5">
            {summary.recommendations.map((r, i) => (
              <li key={i} className="flex gap-1.5 t-md text-text">
                <span aria-hidden>·</span>
                <span className="min-w-0 flex-1">{r}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** 요약은 번역보다 늦게 온다. 자리를 미리 잡아 두어 화면이 튀지 않게 한다. */
function Skeleton() {
  return (
    <section className="border-t border-hairline p-4" aria-busy>
      <h3 className="flex items-center gap-1.5 t-sm font-semibold text-text-muted">
        <Sparkles className="h-4 w-4 text-accent" strokeWidth={1.5} />
        요약
        <span className="font-normal">정리하는 중…</span>
      </h3>
      <div className="flex flex-col gap-2 pt-2.5">
        <div className="h-4 w-full rounded-badge bg-mute" />
        <div className="h-4 w-full rounded-badge bg-mute" />
        <div className="h-4 w-2/3 rounded-badge bg-mute" />
      </div>
    </section>
  );
}
