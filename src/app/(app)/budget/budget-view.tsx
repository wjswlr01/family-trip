'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { CalendarDays, ChevronDown, ChevronLeft, Plus, Receipt } from 'lucide-react';
import { BudgetItemSheet } from '@/components/budget/budget-item-sheet';
import { BUDGET_CATEGORY_ICON, BUDGET_CATEGORY_LABEL } from '@/components/budget/category';
import { buildBudget, type BudgetRow, type DayGroup } from '@/lib/budget';
import { useBookings } from '@/lib/hooks/use-bookings';
import {
  useBudgetItems,
  useCreateBudgetItem,
  useDeleteBudgetItem,
  useUpdateBudgetItem,
  type BudgetCategory,
  type BudgetItem,
  type BudgetItemDraft,
} from '@/lib/hooks/use-budget-items';
import { ConfirmSheet, useConfirmSheet } from '@/components/ui';
import { tripDays, useCurrentTrip, useUpdateTrip } from '@/lib/hooks/use-current-trip';
import { useTripDayMembers } from '@/lib/hooks/use-trip-day-members';
import { formatAud, formatKrw, formatKrwFirst } from '@/lib/money';

type Tab = 'category' | 'day';

export function BudgetView({ userId }: { userId: string }) {
  const router = useRouter();
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const bookingsQ = useBookings(trip?.id);
  const itemsQ = useBudgetItems(trip?.id);
  const dayMembersQ = useTripDayMembers(trip?.id);
  const updateTrip = useUpdateTrip();
  const createItem = useCreateBudgetItem();
  const updateItem = useUpdateBudgetItem();
  const deleteItem = useDeleteBudgetItem();
  const { ask, confirmProps } = useConfirmSheet();

  const [tab, setTab] = useState<Tab>('category');
  const [open, setOpen] = useState<BudgetCategory | null>(null);
  const [openDay, setOpenDay] = useState<number | 'whole' | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 환율은 타이핑하는 즉시 화면 전체에 반영하고, 저장은 입력을 마칠 때 한 번만 한다.
  const [rateDraft, setRateDraft] = useState<string | null>(null);
  const rate =
    rateDraft !== null && Number(rateDraft) > 0 ? Number(rateDraft) : (trip?.krw_per_aud ?? 0);

  const items = itemsQ.data ?? [];
  const days = trip ? tripDays(trip) : [];
  const budget = buildBudget({
    bookings: bookingsQ.data ?? [],
    items,
    krwPerAud: rate,
    memberCount: trip?.member_count ?? 1,
    dayMembers: dayMembersQ.data ?? new Map(),
    days,
    startDate: trip?.start_date ?? '',
  });
  const loading = tripQ.isLoading || bookingsQ.isLoading || itemsQ.isLoading;

  async function commitRate() {
    if (!trip || rateDraft === null) return;
    const next = Number(rateDraft);
    setRateDraft(null);
    if (!Number.isFinite(next) || next <= 0 || next === trip.krw_per_aud) return;
    setErrorMsg(null);
    try {
      await updateTrip.mutateAsync({
        id: trip.id,
        patch: { krw_per_aud: next },
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '환율 저장에 실패했습니다.');
    }
  }

  function openRow(row: BudgetRow) {
    if (row.source === 'booking') {
      router.push(`/home#booking-${row.id}`);
      return;
    }
    const found = items.find((it) => it.id === row.id);
    if (!found) return;
    setEditing(found);
    setSheetOpen(true);
  }

  async function onSubmit(draft: BudgetItemDraft) {
    if (!trip) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      if (editing) {
        await updateItem.mutateAsync({
          id: editing.id,
          trip_id: trip.id,
          patch: draft,
        });
      } else {
        await createItem.mutateAsync({
          ...draft,
          trip_id: trip.id,
          created_by: userId,
        });
      }
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '항목 저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!trip || !editing) return;
    const ok = await ask({ title: '이 항목을 삭제할까요?', description: editing.title });
    if (!ok) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await deleteItem.mutateAsync({ id: editing.id, trip_id: trip.id });
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '항목 삭제에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col pb-[calc(var(--spacing-tabbar)+24px)]">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-hairline bg-card px-2 py-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="뒤로"
          className="grid h-11 w-11 flex-none place-items-center rounded-button text-text"
        >
          <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
        </button>
        <h1 className="min-w-0 flex-1 truncate pr-3 text-body-lg font-semibold text-text">예산</h1>
      </header>

      {!trip && !tripQ.isLoading ? (
        <Empty>아직 여행이 없어요.</Empty>
      ) : loading || !trip ? (
        <Empty>불러오는 중…</Empty>
      ) : (
        <>
          <section className="mx-6 mt-5 flex flex-col gap-3 rounded-card border border-hairline bg-card p-5">
            <div>
              <div className="text-label font-semibold text-text-muted">총 예상 비용</div>
              <div className="text-title-lg font-semibold tabular text-text">
                {formatKrw(budget.totalAud * rate)}
              </div>
              <div className="text-body font-semibold tabular text-text-muted">
                {formatAud(budget.totalAud)}
              </div>
            </div>
            <div className="flex flex-col gap-1 border-t border-hairline pt-3">
              <div className="flex items-baseline gap-2">
                <span className="text-label font-semibold text-text-muted">1인당</span>
                <span className="text-body-lg font-semibold tabular text-text">
                  {formatKrw(budget.perPersonAud * rate)}
                </span>
                <span className="text-body-sm tabular text-text-muted">
                  {formatAud(budget.perPersonAud)}
                </span>
              </div>
              <p className="text-caption text-text-muted">
                {budget.hasDayMemberOverride
                  ? `일자별 인원으로 나눈 합계 · 기간 전체 항목은 최대 ${budget.maxMemberCount}명 기준`
                  : `${trip.member_count}명 기준`}
              </p>
            </div>
            {budget.pendingCount > 0 && (
              <p className="rounded-button bg-warning-subtle px-3 py-2 text-body-sm text-warning-strong">
                금액이 아직 없는 예약 {budget.pendingCount}건은 합계에서 빠져 있어요.
              </p>
            )}
          </section>

          <section className="mx-6 mt-3 flex items-center gap-3 rounded-card border border-hairline bg-card p-4">
            <div className="min-w-0 flex-1">
              <div className="text-body font-semibold text-text">환율</div>
              <div className="text-body-sm text-text-muted">A$1 을 몇 원으로 볼지 정하세요</div>
            </div>
            <input
              type="number"
              inputMode="decimal"
              aria-label="A$1 당 원화"
              value={rateDraft ?? String(trip.krw_per_aud)}
              onChange={(e) => setRateDraft(e.target.value)}
              onBlur={commitRate}
              className="h-11 w-24 flex-none rounded-button border border-hairline bg-card px-3 text-right text-body tabular text-text outline-none focus:border-accent"
            />
            <span className="flex-none text-body text-text-muted">원</span>
          </section>

          <div className="mx-6 mt-4 flex gap-1 rounded-button bg-mute p-1">
            <TabButton active={tab === 'category'} onClick={() => setTab('category')}>
              카테고리별
            </TabButton>
            <TabButton active={tab === 'day'} onClick={() => setTab('day')}>
              일자별
            </TabButton>
          </div>

          {budget.categories.length === 0 ? (
            <Empty>
              예약에 금액을 넣거나, 아래 <span className="text-text">항목 추가</span> 로 예상 비용을
              적어보세요.
            </Empty>
          ) : tab === 'category' ? (
            <div className="mx-6 mt-3 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
              {budget.categories.map((c) => {
                const Icon = BUDGET_CATEGORY_ICON[c.category];
                const expanded = open === c.category;
                return (
                  <div key={c.category} className="border-b border-hairline last:border-b-0">
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : c.category)}
                      aria-expanded={expanded}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left"
                    >
                      <div className="grid h-9 w-9 flex-none place-items-center rounded-card bg-mute text-text">
                        <Icon className="h-4.5 w-4.5" strokeWidth={1.5} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-body font-semibold text-text">
                          {BUDGET_CATEGORY_LABEL[c.category]}
                          <span className="ml-1.5 text-body-sm font-normal tabular text-text-muted">
                            {c.rows.length}
                          </span>
                        </div>
                        {c.pendingCount > 0 && (
                          <div className="text-caption text-text-muted">
                            미정 {c.pendingCount}건
                          </div>
                        )}
                      </div>
                      <div className="flex-none text-right">
                        <div className="text-body font-semibold tabular text-text">
                          {formatKrw(c.totalAud * rate)}
                        </div>
                        <div className="text-caption tabular text-text-muted">
                          {formatAud(c.totalAud)}
                        </div>
                      </div>
                      <ChevronDown
                        className={clsx(
                          'h-4 w-4 flex-none text-text-muted transition-transform',
                          expanded && 'rotate-180',
                        )}
                        strokeWidth={1.5}
                      />
                    </button>

                    {expanded && <RowList rows={c.rows} rate={rate} showDay onOpen={openRow} />}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mx-6 mt-3 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
              {budget.days.map((g) => {
                const dayKey = g.dayNo ?? 'whole';
                const expanded = openDay === dayKey;
                return (
                  <div key={dayKey} className="border-b border-hairline last:border-b-0">
                    <button
                      type="button"
                      onClick={() => setOpenDay(expanded ? null : dayKey)}
                      aria-expanded={expanded}
                      disabled={g.rows.length === 0}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left disabled:opacity-70"
                    >
                      <div className="grid h-9 w-9 flex-none place-items-center rounded-card bg-mute text-text">
                        {g.dayNo === null ? (
                          <CalendarDays className="h-4.5 w-4.5" strokeWidth={1.5} />
                        ) : (
                          <span className="text-label font-semibold tabular">{g.dayNo}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-body font-semibold text-text">
                          {g.dayNo === null ? '기간 전체' : `Day ${g.dayNo}`}
                          {g.dateLabel && (
                            <span className="ml-1.5 text-body-sm font-normal text-text-muted">
                              {g.dateLabel}
                            </span>
                          )}
                        </div>
                        <div className="text-caption text-text-muted">{daySubtitle(g)}</div>
                      </div>
                      <div className="flex-none text-right">
                        <div
                          className={clsx(
                            'text-body font-semibold tabular',
                            g.rows.length === 0 ? 'text-text-disabled' : 'text-text',
                          )}
                        >
                          {formatKrw(g.totalAud * rate)}
                        </div>
                        {g.rows.length > 0 && (
                          <div className="text-caption tabular text-text-muted">
                            {formatAud(g.totalAud)}
                          </div>
                        )}
                      </div>
                      <ChevronDown
                        className={clsx(
                          'h-4 w-4 flex-none text-text-muted transition-transform',
                          expanded && 'rotate-180',
                          g.rows.length === 0 && 'invisible',
                        )}
                        strokeWidth={1.5}
                      />
                    </button>

                    {expanded && (
                      <>
                        <div className="flex items-baseline gap-2 border-t border-hairline bg-mute/40 px-4 pt-2.5">
                          <span className="text-caption text-text-muted">
                            1인당 ({g.memberCount}명
                            {g.dayNo === null ? ' · 최대 인원 기준' : ''})
                          </span>
                          <span className="text-body-sm font-semibold tabular text-text">
                            {formatKrw(g.perPersonAud * rate)}
                          </span>
                        </div>
                        <RowList rows={g.rows} rate={rate} onOpen={openRow} />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {errorMsg && (
            <p className="mx-6 mt-3 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
              {errorMsg}
            </p>
          )}

          <div className="px-6 pt-4">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setSheetOpen(true);
              }}
              className="flex h-13 w-full items-center justify-center gap-1.5 rounded-button bg-accent text-body-lg font-semibold text-white"
            >
              <Plus className="h-5 w-5" strokeWidth={2} />
              항목 추가
            </button>
          </div>

          <BudgetItemSheet
            open={sheetOpen}
            onClose={() => {
              setSheetOpen(false);
              setEditing(null);
            }}
            item={editing}
            days={days}
            saving={busy}
            onSubmit={onSubmit}
            onDelete={onDelete}
          />

          {/* 편집 시트를 열어 둔 채 확인을 받으므로 그 위에 겹친다. */}
          <ConfirmSheet {...confirmProps} stacked />
        </>
      )}
    </div>
  );
}

function daySubtitle(g: DayGroup): string {
  if (g.rows.length === 0) return '항목 없음';
  const parts = [`항목 ${g.rows.length}개`];
  if (g.pendingCount > 0) parts.push(`미정 ${g.pendingCount}건`);
  if (g.dayNo === null) parts.push('항공권처럼 일자에 묶이지 않는 비용');
  return parts.join(' · ');
}

function RowList({
  rows,
  rate,
  showDay = false,
  onOpen,
}: {
  rows: BudgetRow[];
  rate: number;
  showDay?: boolean;
  onOpen: (row: BudgetRow) => void;
}) {
  return (
    <ul className="border-t border-hairline bg-mute/40">
      {rows.map((row) => {
        const meta = [
          showDay && row.dayNo !== null ? `Day ${row.dayNo}` : null,
          row.nights !== null ? `${row.nights}박` : null,
          row.note,
        ].filter(Boolean);
        return (
          <li key={`${row.source}-${row.id}`}>
            <button
              type="button"
              onClick={() => onOpen(row)}
              className="flex w-full items-center gap-2 px-4 py-2.5 text-left"
            >
              {row.source === 'booking' && (
                <Receipt
                  className="h-4 w-4 flex-none text-accent"
                  strokeWidth={1.5}
                  aria-label="예약함 항목"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-body-sm text-text">{row.title}</div>
                {meta.length > 0 && (
                  <div className="truncate text-caption text-text-muted">{meta.join(' · ')}</div>
                )}
              </div>
              <span
                className={clsx(
                  'flex-none text-body-sm tabular',
                  row.amount === null ? 'text-text-muted' : 'font-semibold text-text',
                )}
              >
                {row.amount === null ? '미정' : formatKrwFirst(row.amount, row.currency, rate)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'h-11 flex-1 rounded-button text-body font-semibold transition-colors',
        active ? 'bg-card text-text' : 'text-text-muted',
      )}
    >
      {children}
    </button>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="mx-6 mt-5 rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
      {children}
    </p>
  );
}
