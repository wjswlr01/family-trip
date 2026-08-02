'use client';

import { useRef, useState } from 'react';
import clsx from 'clsx';
import { FileText, Paperclip, Trash2, X } from 'lucide-react';
import {
  BottomSheet,
  BOOKING_TYPE_META,
  CurrencyToggle,
  Field,
  TextInput,
  type BookingType,
} from '@/components/ui';
import type { Currency } from '@/lib/money';
import {
  isoToLocalInput,
  localInputToIso,
  type Booking,
  type BookingDraft,
} from '@/lib/hooks/use-bookings';

type Props = {
  open: boolean;
  onClose: () => void;
  /** null 이면 새 예약 추가 */
  booking: Booking | null;
  saving?: boolean;
  onSubmit: (draft: BookingDraft, voucherFile: File | null, removeVoucher: boolean) => void;
  onDelete: () => void;
};

const TYPES = Object.keys(BOOKING_TYPE_META) as BookingType[];

export function BookingSheet({ open, onClose, booking, saving, onSubmit, onDelete }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [type, setType] = useState<BookingType>('flight');
  const [title, setTitle] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [refNo, setRefNo] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dropVoucher, setDropVoucher] = useState(false);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('AUD');
  const [amountNote, setAmountNote] = useState('');

  // 시트가 열리거나 편집 대상이 바뀔 때 초기화 (setState-during-render — React 19 권장)
  const openKey = open ? (booking?.id ?? 'new') : '';
  const [prevOpenKey, setPrevOpenKey] = useState(openKey);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (open) {
      setType(booking?.type ?? 'flight');
      setTitle(booking?.title ?? '');
      setStartAt(isoToLocalInput(booking?.start_at ?? null));
      setEndAt(isoToLocalInput(booking?.end_at ?? null));
      setRefNo(booking?.ref_no ?? '');
      setLinkUrl(booking?.link_url ?? '');
      setFile(null);
      setDropVoucher(false);
      setAmount(booking?.amount != null ? String(booking.amount) : '');
      setCurrency(booking?.currency ?? 'AUD');
      setAmountNote(booking?.amount_note ?? '');
    }
  }

  const startIso = localInputToIso(startAt);
  const linkOk = !linkUrl.trim() || /^https?:\/\//i.test(linkUrl.trim());
  // 아직 예약 전이면 금액을 비워 둘 수 있다. 적었다면 0 이상의 숫자여야 한다.
  const parsedAmount = amount.trim() ? Number(amount.trim()) : null;
  const amountOk = parsedAmount === null || (Number.isFinite(parsedAmount) && parsedAmount >= 0);
  const canSubmit = title.trim().length > 0 && startIso !== null && linkOk && amountOk;

  const existingVoucher = booking?.voucher_path && !dropVoucher ? booking.voucher_path : null;

  function submit() {
    if (!canSubmit || !startIso) return;
    onSubmit(
      {
        type,
        title: title.trim(),
        start_at: startIso,
        end_at: localInputToIso(endAt),
        ref_no: refNo.trim() || null,
        link_url: linkUrl.trim() || null,
        voucher_path: null, // 실제 경로는 호출부에서 업로드 후 채운다
        amount: parsedAmount,
        currency,
        amount_note: amountNote.trim() || null,
      },
      file,
      dropVoucher,
    );
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={booking ? '예약 수정' : '예약 추가'}
      description="시각은 모두 현지 시각으로 입력하세요"
    >
      <div className="mt-4 flex max-h-[60vh] flex-col gap-4 overflow-y-auto pb-1">
        <Field label="유형">
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => {
              const { label, Icon } = BOOKING_TYPE_META[t];
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  aria-pressed={active}
                  className={clsx(
                    'flex h-11 flex-none items-center gap-1.5 rounded-button px-3.5 text-label font-semibold transition-colors',
                    active
                      ? 'bg-accent text-white'
                      : 'border border-hairline bg-card text-text-muted',
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  {label}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="제목">
          <TextInput
            value={title}
            onChange={setTitle}
            placeholder="예: JQ48 인천(ICN) → 시드니(SYD)"
          />
        </Field>

        <Field label="시작 일시">
          <TextInput type="datetime-local" value={startAt} onChange={setStartAt} />
        </Field>

        <Field label="종료 일시 (선택)">
          <TextInput type="datetime-local" value={endAt} onChange={setEndAt} />
        </Field>

        <Field label="예약번호 (선택)">
          <TextInput value={refNo} onChange={setRefNo} placeholder="예: ABC123" />
        </Field>

        <Field label="확인 링크 (선택)">
          <TextInput
            type="url"
            value={linkUrl}
            onChange={setLinkUrl}
            placeholder="https://…"
            invalid={!linkOk}
          />
          {!linkOk && (
            <p className="text-body-sm text-danger">https:// 로 시작하는 주소를 입력하세요.</p>
          )}
        </Field>

        <Field label="금액 (선택 · 예약 전이면 비워 두세요)">
          <div className="flex gap-2">
            <TextInput
              type="number"
              value={amount}
              onChange={setAmount}
              placeholder="0"
              invalid={!amountOk}
              className="flex-1"
            />
            <CurrencyToggle value={currency} onChange={setCurrency} />
          </div>
          {!amountOk && <p className="text-body-sm text-danger">0 이상의 숫자를 입력하세요.</p>}
        </Field>

        <Field label="금액 메모 (선택)">
          <TextInput
            value={amountNote}
            onChange={setAmountNote}
            placeholder="예: 1인당, 총액, 보증금 별도"
          />
        </Field>

        <Field label="바우처 (선택 · PDF·이미지)">
          {file ? (
            <VoucherChip label={file.name} onRemove={() => setFile(null)} />
          ) : existingVoucher ? (
            <VoucherChip
              label={existingVoucher.split('/').pop() ?? '첨부된 바우처'}
              onRemove={() => setDropVoucher(true)}
            />
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-13 items-center justify-center gap-2 rounded-button border border-dashed border-hairline bg-card text-body font-semibold text-text-muted"
            >
              <Paperclip className="h-4 w-4" strokeWidth={1.5} />
              파일 선택
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFile(f);
              e.target.value = '';
            }}
          />
        </Field>

        {booking && (
          <button
            type="button"
            onClick={onDelete}
            disabled={saving}
            className="flex h-11 items-center justify-center gap-2 rounded-button border border-danger-subtle-border bg-danger-subtle text-body font-semibold text-danger-strong disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            예약 삭제
          </button>
        )}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="h-13 flex-none rounded-button border border-hairline bg-card px-6 text-body font-semibold text-text-muted disabled:opacity-60"
        >
          취소
        </button>
        <button
          type="button"
          disabled={!canSubmit || saving}
          onClick={submit}
          className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
        >
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>
    </BottomSheet>
  );
}

function VoucherChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <div className="flex h-13 items-center gap-2 rounded-button border border-hairline bg-card px-3.5">
      <FileText className="h-4 w-4 flex-none text-success" strokeWidth={1.5} />
      <span className="min-w-0 flex-1 truncate text-body text-text">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label="바우처 제거"
        className="grid h-9 w-9 flex-none place-items-center rounded-full text-text-muted"
      >
        <X className="h-4 w-4" strokeWidth={2} />
      </button>
    </div>
  );
}
