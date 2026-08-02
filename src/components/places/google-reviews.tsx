import { Star } from 'lucide-react';
import type { PlaceReview } from '@/lib/places/api';

const SHOWN = 3;

/**
 * 구글 리뷰. 가족 코멘트(채팅 버블)와 헷갈리지 않도록 라벨을 붙이고
 * 테두리 있는 카드로 형태를 다르게 한다.
 */
export function GoogleReviews({ reviews }: { reviews: PlaceReview[] | null }) {
  if (!reviews || reviews.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 px-6 pt-6">
      <h2 className="text-h3 font-semibold text-text">구글 리뷰</h2>
      <ul className="flex flex-col gap-2">
        {reviews.slice(0, SHOWN).map((r) => (
          <li key={r.id} className="flex flex-col gap-1.5 rounded-card border border-hairline bg-card p-3.5">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-body-sm font-semibold text-text">
                {r.authorName}
              </span>
              {r.rating !== null && (
                <span className="inline-flex flex-none items-center gap-0.5 text-caption text-text tabular">
                  <Star className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} />
                  {r.rating.toFixed(1)}
                </span>
              )}
            </div>
            <p className="line-clamp-5 whitespace-pre-wrap break-words text-body-sm text-text-muted">
              {r.text}
            </p>
            {r.relativeTime && <span className="text-micro text-text-muted">{r.relativeTime}</span>}
          </li>
        ))}
      </ul>
      <p className="text-micro text-text-muted">구글 지도 이용자가 남긴 리뷰입니다.</p>
    </section>
  );
}
