'use client';

import { Fragment, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  ChevronDown,
  LoaderCircle,
  MapPinPlus,
  MessageCircle,
  Pencil,
  StickyNote,
  type LucideIcon,
} from 'lucide-react';
import { AvatarStack } from '@/components/ui';
import { CATEGORY_LABEL } from '@/components/places/category';
import { MODE_ICON, VEHICLE_ICON } from '@/components/routes/icons';
import { TransitGuide } from '@/components/routes/transit-guide';
import { catColorCss, dayColorCss } from '@/lib/map/style';
import type { DaySegment } from '@/lib/hooks/use-day-routes';
import type { ItineraryItem } from '@/lib/hooks/use-itinerary';
import type { CommentSummary } from '@/lib/hooks/use-comments';
import {
  formatDistance,
  formatDuration,
  MODE_LABEL,
  transitSummary,
} from '@/lib/routes/types';

/**
 * 시트 위쪽 끝의 위치 — 스테이지 높이에 대한 비율.
 * mid 가 기본값이고 그때 지도가 화면의 35% 를 차지한다 (SPEC §3.4.1).
 */
export const SHEET_SNAPS = { map: 0.78, mid: 0.35, list: 0.1 } as const;
export type SheetSnap = keyof typeof SHEET_SNAPS;

const SNAP_ORDER: SheetSnap[] = ['list', 'mid', 'map'];

type Props = {
  dayNo: number;
  dateLabel: string;
  /** 스테이지(헤더 아래 전체) 높이. 시트 위치를 픽셀로 환산하는 기준이다. */
  stageH: number;
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  items: ItineraryItem[];
  segments: DaySegment[];
  /** 장소별 코멘트 참여자·수. 카드 하단 아바타 스택으로 표시. */
  comments?: Map<string, CommentSummary>;
  dayNote: string | undefined;
  loading: boolean;
  editing: boolean;
  onToggleEditing: () => void;
  onSelect: (item: ItineraryItem, index: number) => void;
  onSwipeDay: (delta: 1 | -1) => void;
  onAddPlace: () => void;
  onEditNote: () => void;
};

/**
 * 지도 위로 올라오는 그 날의 장소 리스트.
 * 시트 헤더를 위아래로 끌어 지도를 더 보거나 리스트를 더 볼 수 있다 (3단 스냅).
 */
export function DaySheet({
  dayNo,
  dateLabel,
  stageH,
  snap,
  onSnapChange,
  items,
  segments,
  comments,
  dayNote,
  loading,
  editing,
  onToggleEditing,
  onSelect,
  onSwipeDay,
  onAddPlace,
  onEditNote,
}: Props) {
  const [dragTop, setDragTop] = useState<number | null>(null);
  const dragRef = useRef<{ startY: number; startTop: number } | null>(null);

  const snapTop = SHEET_SNAPS[snap] * stageH;
  const top = dragTop ?? snapTop;

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = { startY: e.clientY, startTop: snapTop };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragRef.current;
    if (!d) return;
    const min = SHEET_SNAPS.list * stageH;
    const max = SHEET_SNAPS.map * stageH;
    setDragTop(Math.min(max, Math.max(min, d.startTop + (e.clientY - d.startY))));
  }

  function onPointerUp() {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    const ratio = (dragTop ?? d.startTop) / (stageH || 1);
    const nearest = SNAP_ORDER.reduce((best, s) =>
      Math.abs(SHEET_SNAPS[s] - ratio) < Math.abs(SHEET_SNAPS[best] - ratio) ? s : best,
    );
    setDragTop(null);
    if (nearest !== snap) onSnapChange(nearest);
  }

  // 가로 스와이프로 Day 를 넘긴다. 세로 스크롤은 그대로 두려고 touch 이벤트를 쓴다.
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  // touchend 뒤에 click 이 따라온다. 스와이프였다면 카드가 열리지 않게 막는다.
  const swipedRef = useRef(false);

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    swipeRef.current = t ? { x: t.clientX, y: t.clientY } : null;
    swipedRef.current = false;
  }

  function onTouchEnd(e: React.TouchEvent) {
    const start = swipeRef.current;
    const t = e.changedTouches[0];
    swipeRef.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swipedRef.current = true;
    onSwipeDay(dx < 0 ? 1 : -1);
  }

  function select(item: ItineraryItem, index: number) {
    if (swipedRef.current) return;
    onSelect(item, index);
  }

  return (
    <div
      className="absolute inset-x-0 bottom-0 flex flex-col rounded-t-sheet border-t border-hairline bg-card shadow-sheet"
      style={{
        // 스테이지를 아직 못 재기 전 첫 페인트에서는 비율을 그대로 CSS 로 준다.
        top: stageH ? top : `${SHEET_SNAPS.mid * 100}%`,
        transition: dragTop === null ? 'top 200ms ease-out' : 'none',
      }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="flex-none cursor-grab touch-none pt-2 active:cursor-grabbing"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-text-disabled" />
        <div className="flex items-center gap-2 px-5 pb-2 pt-2.5">
          <span className="text-body-lg font-semibold text-text">
            Day {dayNo} · {dateLabel}
          </span>
          <button
            type="button"
            onClick={onToggleEditing}
            className={clsx(
              'ml-auto h-9 flex-none rounded-button px-3 text-label font-semibold',
              editing ? 'bg-accent text-white' : 'bg-mute text-text-muted',
            )}
          >
            {editing ? '완료' : '편집'}
          </button>
        </div>
      </div>

      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="flex-1 overflow-y-auto overscroll-contain px-5 pb-24"
      >
        {dayNote && <p className="pb-2.5 text-body-sm text-text-muted">{dayNote}</p>}

        {loading ? (
          <EmptyNote>불러오는 중…</EmptyNote>
        ) : items.length === 0 ? (
          <EmptyNote>
            이 날에 배치된 장소가 없어요.
            <br />
            아래 <span className="text-text">장소 추가</span> 로 넣어 보세요.
          </EmptyNote>
        ) : (
          <div className="flex flex-col">
            {items.map((it, i) => (
              <Fragment key={it.id}>
                <PlaceRow
                  item={it}
                  index={i}
                  dayNo={dayNo}
                  editing={editing}
                  summary={comments?.get(it.place_id)}
                  onClick={() => select(it, i)}
                />
                {segments[i] && <SegmentRow segment={segments[i]} />}
              </Fragment>
            ))}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onAddPlace}
            className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-button bg-accent-subtle text-body font-semibold text-accent"
          >
            <MapPinPlus className="h-4 w-4" strokeWidth={1.5} />
            장소 추가
          </button>
          <button
            type="button"
            onClick={onEditNote}
            className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-button border border-hairline bg-card text-body font-semibold text-text-muted"
          >
            <StickyNote className="h-4 w-4" strokeWidth={1.5} />
            {/* 이 버튼은 Day 전체의 개요를 고친다. 장소별 메모(item.note)와 헷갈리지 않게. */}
            {dayNote ? '타이틀 수정' : '타이틀 추가'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PlaceRow({
  item,
  index,
  dayNo,
  editing,
  summary,
  onClick,
}: {
  item: ItineraryItem;
  index: number;
  dayNo: number;
  editing: boolean;
  summary: CommentSummary | undefined;
  onClick: () => void;
}) {
  const place = item.place;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-card px-1 py-2.5 text-left active:bg-mute"
    >
      <span
        className="grid h-7 w-7 flex-none place-items-center rounded-pill text-caption font-semibold text-white tabular"
        style={{ backgroundColor: dayColorCss(dayNo) }}
      >
        {index + 1}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-body font-semibold text-text">{place.name}</span>
          <span className="ml-auto flex-none text-caption tabular text-text-muted">
            {item.time.slice(0, 5)}
          </span>
        </span>
        <span className="truncate text-caption text-text-muted">
          {/* 카테고리는 지도 위 필터 칩과 같은 색·굵기로 — 주소와 같은 회색이면 눈에 안 걸린다. */}
          <span className="font-semibold" style={{ color: catColorCss(place.category) }}>
            {CATEGORY_LABEL[place.category]}
          </span>
          {place.address && ` · ${place.address}`}
        </span>
        {item.note ? (
          <span className="text-caption text-text line-clamp-2">{item.note}</span>
        ) : (
          <span className="text-caption text-text-disabled">메모 추가</span>
        )}
        {/* 코멘트 참여자·수 — 카드만 훑어도 누가 한마디 남겼는지 보이도록. */}
        {summary && (summary.members.length > 0 || summary.count > 0) && (
          <span className="mt-1 flex items-center gap-1.5">
            {summary.members.length > 0 && (
              <AvatarStack members={summary.members} size="sm" max={3} />
            )}
            {summary.count > 0 && (
              <span className="inline-flex items-center gap-0.5 text-micro text-text-muted">
                <MessageCircle className="h-3 w-3" strokeWidth={1.5} />
                {summary.count}
              </span>
            )}
          </span>
        )}
      </span>
      {editing && <Pencil className="h-4 w-4 flex-none text-accent" strokeWidth={1.5} />}
    </button>
  );
}

/**
 * 카드와 카드 사이의 구간 정보 — "648m · 버스 333 22분". 지도 라벨 칩을 없애고
 * 그 내용(노선명까지)을 여기로 옮겼다. 대중교통은 탭하면 탑승 안내가 펼쳐진다.
 */
function SegmentRow({ segment }: { segment: DaySegment }) {
  const [open, setOpen] = useState(false);
  const summary = segment.mode === 'transit' ? transitSummary(segment.transitLines) : null;
  const Icon: LucideIcon = summary ? VEHICLE_ICON[summary.kind] : MODE_ICON[segment.mode];
  const label = summary?.text ?? MODE_LABEL[segment.mode];
  const expandable = segment.status === 'ready' && segment.transitSteps.length > 0;

  const line = (
    <div className="flex items-center gap-1.5 py-0.5 text-caption text-text-muted">
      <span className="h-4 w-px flex-none bg-text-disabled" />
      {segment.status === 'loading' ? (
        <>
          <LoaderCircle className="h-3.5 w-3.5 flex-none animate-spin" strokeWidth={1.5} />
          이동 정보 계산 중…
        </>
      ) : segment.status === 'error' ? (
        <span>{segment.errorMsg ?? '이동 정보를 불러오지 못했어요'}</span>
      ) : (
        <>
          <Icon className="h-3.5 w-3.5 flex-none" strokeWidth={1.5} />
          <span className="min-w-0 truncate tabular">
            {segment.distanceM !== null && `${formatDistance(segment.distanceM)} · `}
            {label} {formatDuration(segment.durationSec ?? 0)}
          </span>
          {segment.estimated && (
            <span
              className="flex-none rounded-badge bg-warning-subtle px-1 text-micro text-warning-strong"
              title="여행일 시간표가 아직 공개되지 않아 같은 요일·시각으로 추정한 값입니다"
            >
              예상
            </span>
          )}
          {expandable && (
            <ChevronDown
              className={clsx('h-3.5 w-3.5 flex-none transition-transform', open && 'rotate-180')}
              strokeWidth={1.5}
            />
          )}
        </>
      )}
    </div>
  );

  if (!expandable) return <div className="pl-4">{line}</div>;

  return (
    <div className="pl-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full text-left"
      >
        {line}
      </button>
      <div className="collapsible" data-open={open}>
        <div>
          <div className="pb-1 pl-3">
            <TransitGuide steps={segment.transitSteps} estimated={segment.estimated} />
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-card border border-dashed border-hairline p-5 text-center text-body-sm text-text-muted">
      {children}
    </p>
  );
}
