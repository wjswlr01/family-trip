import clsx from 'clsx';
import {
  type LucideIcon,
  Plane,
  Car,
  Building2,
  Home,
  Ticket,
  FileText,
  AlertTriangle,
} from 'lucide-react';

export type BookingType = 'flight' | 'rentcar' | 'hotel' | 'airbnb' | 'tour';

type Props = {
  type: BookingType;
  title: string;
  dateLabel: string; // "1.9 10:00 픽업 – 1.16 08:00 반납 · 시드니공항"
  refNo?: string | null;
  /** "A$1,234 (1,111,000원) · 1인당" — 금액 미입력이면 넘기지 않는다. */
  amountLabel?: string | null;
  hasVoucher?: boolean;
  linkLabel?: string; // 기본: "예약 내역 보기"
  onLinkClick?: () => void;
  onVoucherClick?: () => void;
  onEdit?: () => void;
};

export const BOOKING_TYPE_META: Record<BookingType, { label: string; Icon: LucideIcon }> = {
  flight: { label: '항공', Icon: Plane },
  rentcar: { label: '렌터카', Icon: Car },
  hotel: { label: '호텔', Icon: Building2 },
  airbnb: { label: '에어비앤비', Icon: Home },
  tour: { label: '투어', Icon: Ticket },
};

/**
 * 예약 카드 — 시안 §"예약 카드":
 *  - 타입 아이콘 44×44 / radius-card / bg-mute
 *  - 배지 행: 타입(중립) + 바우처 상태(있음=success, 없음=warning)
 *  - 제목 16·600, 날짜 14·400
 *  - 하단 "예약 내역 보기" 13·600 accent (44 히트 영역)
 *  - 카드 자체는 border-hairline top/border 로 구분 (홈 세로 목록)
 */
export function BookingRow({
  type,
  title,
  dateLabel,
  refNo,
  amountLabel,
  hasVoucher = false,
  linkLabel = '예약 내역 보기',
  onLinkClick,
  onVoucherClick,
  onEdit,
}: Props) {
  const { label, Icon } = BOOKING_TYPE_META[type];
  return (
    <div className="flex gap-3 border-t border-hairline py-4">
      <div className="grid h-11 w-11 flex-none place-items-center rounded-card bg-mute text-text">
        <Icon className="h-5 w-5" strokeWidth={1.5} />
      </div>
      <div className="min-w-0 flex-1 flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className="rounded-badge bg-mute px-1.5 py-0.5 text-micro font-semibold text-text-muted">
            {label}
          </span>
          {hasVoucher ? (
            <button
              type="button"
              onClick={onVoucherClick}
              className="inline-flex items-center gap-1 rounded-badge bg-success-subtle px-1.5 py-0.5 text-micro font-semibold text-success"
            >
              <FileText className="h-3 w-3" strokeWidth={2} />
              PDF
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-badge bg-danger-subtle px-1.5 py-0.5 text-micro font-normal text-danger">
              <AlertTriangle className="h-3 w-3" strokeWidth={2} />
              바우처 없음
            </span>
          )}
        </div>
        <div className="text-body-lg font-semibold leading-snug text-text line-clamp-2">
          {title}
        </div>
        <div className="text-body-sm text-text-muted">{dateLabel}</div>
        {refNo && (
          <div className="text-body-sm text-text-muted tabular">예약번호 {refNo}</div>
        )}
        {amountLabel && (
          <div className="text-body-sm font-semibold text-text tabular">{amountLabel}</div>
        )}
        {(onLinkClick || onEdit) && (
          <div className="-my-2 mt-0.5 flex items-center gap-4">
            {onLinkClick && (
              <button
                type="button"
                onClick={onLinkClick}
                className={clsx('text-label font-semibold text-accent', 'min-h-11 py-2')}
              >
                {linkLabel}
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="min-h-11 py-2 text-label font-semibold text-text-muted"
              >
                수정
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
