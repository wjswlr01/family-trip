'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { BookingRow, ConfirmSheet, useConfirmSheet } from '@/components/ui';
import { BookingSheet } from '@/components/bookings/booking-sheet';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { formatMoney } from '@/lib/money';
import {
  createVoucherSignedUrl,
  formatBookingRange,
  removeVoucher,
  uploadVoucher,
  useBookings,
  useCreateBooking,
  useDeleteBooking,
  useUpdateBooking,
  type Booking,
  type BookingDraft,
} from '@/lib/hooks/use-bookings';

export function BookingsSection({ userId }: { userId: string }) {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const bookingsQ = useBookings(trip?.id);
  const createBooking = useCreateBooking();
  const updateBooking = useUpdateBooking();
  const deleteBooking = useDeleteBooking();
  const { ask, confirmProps } = useConfirmSheet();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bookings = bookingsQ.data ?? [];

  function openNew() {
    setEditing(null);
    setSheetOpen(true);
  }
  function openEdit(b: Booking) {
    setEditing(b);
    setSheetOpen(true);
  }

  async function onSubmit(draft: BookingDraft, file: File | null, dropVoucher: boolean) {
    if (!trip) return;
    setErrorMsg(null);
    setBusy(true);
    const oldPath = editing?.voucher_path ?? null;
    try {
      let voucherPath = dropVoucher ? null : oldPath;
      if (file) voucherPath = await uploadVoucher(trip.id, file);
      const payload = { ...draft, voucher_path: voucherPath };

      if (editing) {
        await updateBooking.mutateAsync({ id: editing.id, trip_id: trip.id, patch: payload });
      } else {
        await createBooking.mutateAsync({ ...payload, trip_id: trip.id, created_by: userId });
      }
      if (oldPath && oldPath !== voucherPath) {
        await removeVoucher(oldPath).catch(() => {});
      }
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '예약 저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!trip || !editing) return;
    const ok = await ask({ title: '이 예약을 삭제할까요?', description: editing.title });
    if (!ok) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const path = editing.voucher_path;
      await deleteBooking.mutateAsync({ id: editing.id, trip_id: trip.id });
      if (path) await removeVoucher(path).catch(() => {});
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '예약 삭제에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function onVoucherClick(path: string) {
    setErrorMsg(null);
    try {
      window.open(await createVoucherSignedUrl(path), '_blank', 'noopener');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '바우처를 열 수 없습니다.');
    }
  }

  return (
    <section className="flex flex-col px-6">
      <div className="flex items-center justify-between">
        <h2 className="text-h3 font-semibold text-text">예약함</h2>
        <button
          type="button"
          onClick={openNew}
          disabled={!trip}
          className="-mr-2 flex min-h-11 items-center gap-1 px-2 text-label font-semibold text-accent disabled:text-text-disabled"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          추가
        </button>
      </div>

      {!trip && !tripQ.isLoading ? (
        <Empty>아직 여행이 없어요.</Empty>
      ) : bookingsQ.isLoading || tripQ.isLoading ? (
        <Empty>불러오는 중…</Empty>
      ) : bookings.length === 0 ? (
        <Empty>
          항공 · 숙소 · 렌터카 · 투어 예약을 모아두세요.
          <br />
          우측 상단 <span className="text-text">추가</span> 를 눌러 등록합니다.
        </Empty>
      ) : (
        <div className="flex flex-col">
          {bookings.map((b) => (
            // 예산 화면에서 /home#booking-<id> 로 돌아오는 앵커.
            <div key={b.id} id={`booking-${b.id}`} className="scroll-mt-4">
              <BookingRow
                type={b.type}
                title={b.title}
                dateLabel={formatBookingRange(b.start_at, b.end_at)}
                refNo={b.ref_no}
                amountLabel={amountLabel(b, trip?.krw_per_aud ?? 0)}
                hasVoucher={!!b.voucher_path}
                onVoucherClick={b.voucher_path ? () => onVoucherClick(b.voucher_path!) : undefined}
                onLinkClick={
                  b.link_url ? () => window.open(b.link_url!, '_blank', 'noopener') : undefined
                }
                onEdit={() => openEdit(b)}
              />
            </div>
          ))}
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </div>
      )}

      <BookingSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
        booking={editing}
        saving={busy}
        onSubmit={onSubmit}
        onDelete={onDelete}
      />

      {/* 예약 편집 시트를 열어 둔 채 확인을 받으므로 그 위에 겹친다. */}
      <ConfirmSheet {...confirmProps} stacked />
    </section>
  );
}

function amountLabel(b: Booking, krwPerAud: number): string | null {
  if (b.amount === null) return null;
  const money = formatMoney(b.amount, b.currency, krwPerAud);
  return b.amount_note ? `${money} · ${b.amount_note}` : money;
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
      {children}
    </p>
  );
}
