'use client';

import Link from 'next/link';
import { useState } from 'react';
import clsx from 'clsx';
import {
  ChevronRight,
  Clock,
  DollarSign,
  Phone,
  Plug,
  Plus,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { BOOKING_TYPE_META, BottomSheet, ConfirmSheet, Field, TextInput, useConfirmSheet } from '@/components/ui';
import { formatBookingRange, useBookings } from '@/lib/hooks/use-bookings';
import {
  useAddEmergencyContact,
  useDeleteEmergencyContact,
  useEmergencyContacts,
  useLocalInfo,
  useTripNotes,
  useUpdateEmergencyContact,
  useUpdateLocalInfo,
  useUpdateTripNotes,
  type EmergencyContact,
  type LocalInfo,
} from '@/lib/hooks/use-trip-info';

type Props = {
  tripId: string;
  userId: string;
};

export function TravelInfoSection({ tripId, userId }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <BookingsSummary tripId={tripId} />
      <LocalInfoCard tripId={tripId} />
      <EmergencyContactsCard tripId={tripId} userId={userId} />
      <NotesCard tripId={tripId} />
    </div>
  );
}

// ---------------- 항공 · 숙소 요약 ----------------

function BookingsSummary({ tripId }: { tripId: string }) {
  const bookingsQ = useBookings(tripId);
  const bookings = bookingsQ.data ?? [];
  // 항공 · 숙소(호텔/에어비앤비) 를 요약. 렌터카·투어는 홈의 예약함에서만 본다.
  const featured = bookings.filter(
    (b) => b.type === 'flight' || b.type === 'hotel' || b.type === 'airbnb',
  );

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-6 text-h3 font-semibold text-text">항공 · 숙소</h2>
      {featured.length === 0 ? (
        <p className="mx-6 rounded-card border border-dashed border-hairline p-5 text-center text-body-sm text-text-muted">
          홈 &ldquo;예약함&rdquo; 에서 항공·숙소를 등록하면 여기에 요약돼요.
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden border-y border-hairline bg-card">
          {featured.map((b) => {
            const meta = BOOKING_TYPE_META[b.type];
            const Icon = meta.Icon;
            return (
              <li key={b.id} className="border-b border-hairline last:border-b-0">
                <Link
                  href={`/home#booking-${b.id}`}
                  className="flex items-center gap-3 px-6 py-3.5"
                >
                  <div className="grid h-9 w-9 flex-none place-items-center rounded-card bg-mute text-text">
                    <Icon className="h-4.5 w-4.5" strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-semibold text-text">{b.title}</div>
                    <div className="truncate text-caption text-text-muted">
                      {formatBookingRange(b.start_at, b.end_at)}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ---------------- 현지 정보 ----------------

const LOCAL_FIELDS: {
  key: keyof Omit<LocalInfo, 'trip_id'>;
  label: string;
  Icon: typeof Clock;
}[] = [
  { key: 'timezone_offset', label: '시차', Icon: Clock },
  { key: 'voltage', label: '전압 · 콘센트', Icon: Plug },
  { key: 'currency', label: '통화', Icon: DollarSign },
  { key: 'tipping', label: '팁 문화', Icon: Sparkles },
  { key: 'emergency_number', label: '긴급번호', Icon: Zap },
];

function LocalInfoCard({ tripId }: { tripId: string }) {
  const infoQ = useLocalInfo(tripId);
  const update = useUpdateLocalInfo();
  const [editingKey, setEditingKey] = useState<keyof Omit<LocalInfo, 'trip_id'> | null>(null);
  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const info = infoQ.data;

  function openEdit(key: keyof Omit<LocalInfo, 'trip_id'>) {
    setDraft(info?.[key] ?? '');
    setEditingKey(key);
    setErrorMsg(null);
  }

  async function onSave() {
    if (!editingKey) return;
    setErrorMsg(null);
    try {
      await update.mutateAsync({ trip_id: tripId, patch: { [editingKey]: draft.trim() } });
      setEditingKey(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장 실패');
    }
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-6 text-h3 font-semibold text-text">현지 정보</h2>
      <ul className="flex flex-col overflow-hidden border-y border-hairline bg-card">
        {LOCAL_FIELDS.map(({ key, label, Icon }) => (
          <li key={key} className="border-b border-hairline last:border-b-0">
            <button
              type="button"
              onClick={() => openEdit(key)}
              className="flex w-full items-start gap-3 px-6 py-3.5 text-left active:bg-mute"
            >
              <Icon className="mt-0.5 h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
              <div className="min-w-0 flex-1">
                <div className="text-caption font-semibold text-text-muted">{label}</div>
                <div className="text-body text-text">{info?.[key] ?? '—'}</div>
              </div>
              <ChevronRight className="mt-2 h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
            </button>
          </li>
        ))}
      </ul>

      <BottomSheet
        open={editingKey !== null}
        onClose={() => setEditingKey(null)}
        title={editingKey ? LOCAL_FIELDS.find((f) => f.key === editingKey)?.label : ''}
      >
        <div className="mt-4 flex flex-col gap-3">
          <TextInput value={draft} onChange={setDraft} />
          {errorMsg && (
            <p className="rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
              {errorMsg}
            </p>
          )}
        </div>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setEditingKey(null)}
            className="h-13 flex-none rounded-button border border-hairline bg-card px-6 text-body font-semibold text-text-muted"
          >
            취소
          </button>
          <button
            type="button"
            disabled={update.isPending}
            onClick={onSave}
            className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
          >
            {update.isPending ? '저장 중…' : '저장'}
          </button>
        </div>
      </BottomSheet>
    </section>
  );
}

// ---------------- 비상 연락처 ----------------

function EmergencyContactsCard({ tripId, userId }: { tripId: string; userId: string }) {
  const contactsQ = useEmergencyContacts(tripId);
  const add = useAddEmergencyContact();
  const update = useUpdateEmergencyContact();
  const del = useDeleteEmergencyContact();
  const { ask, confirmProps } = useConfirmSheet();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<EmergencyContact | null>(null);
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function openNew() {
    setEditing(null);
    setTitle('');
    setPhone('');
    setNote('');
    setErrorMsg(null);
    setSheetOpen(true);
  }
  function openEdit(c: EmergencyContact) {
    setEditing(c);
    setTitle(c.title);
    setPhone(c.phone ?? '');
    setNote(c.note ?? '');
    setErrorMsg(null);
    setSheetOpen(true);
  }

  async function onSave() {
    const t = title.trim();
    if (!t) return;
    setErrorMsg(null);
    try {
      if (editing) {
        await update.mutateAsync({
          id: editing.id,
          trip_id: tripId,
          patch: {
            title: t,
            phone: phone.trim() || null,
            note: note.trim() || null,
          },
        });
      } else {
        await add.mutateAsync({
          trip_id: tripId,
          title: t,
          phone: phone.trim() || null,
          note: note.trim() || null,
          created_by: userId,
        });
      }
      setSheetOpen(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장 실패');
    }
  }

  async function onDelete() {
    if (!editing) return;
    const ok = await ask({
      title: '연락처를 뺄까요?',
      description: editing.title,
      confirmLabel: '연락처 삭제',
    });
    if (!ok) return;
    try {
      await del.mutateAsync({ id: editing.id, trip_id: tripId });
      setSheetOpen(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '삭제 실패');
    }
  }

  const saving = add.isPending || update.isPending || del.isPending;
  const contacts = contactsQ.data ?? [];

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2 px-6">
        <h2 className="flex-1 text-h3 font-semibold text-text">비상 연락처</h2>
        <button
          type="button"
          onClick={openNew}
          className="flex h-11 items-center gap-1 rounded-button px-2 text-body-sm font-semibold text-accent"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          추가
        </button>
      </div>
      {contacts.length === 0 ? (
        <p className="mx-6 rounded-card border border-dashed border-hairline p-5 text-center text-body-sm text-text-muted">
          {contactsQ.isLoading ? '불러오는 중…' : '아직 등록된 연락처가 없어요.'}
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden border-y border-hairline bg-card">
          {contacts.map((c) => (
            <li key={c.id} className="border-b border-hairline last:border-b-0">
              <button
                type="button"
                onClick={() => openEdit(c)}
                className="flex w-full items-start gap-3 px-6 py-3.5 text-left active:bg-mute"
              >
                <Phone className="mt-0.5 h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-body font-semibold text-text">{c.title}</div>
                  {c.phone && (
                    <a
                      href={`tel:${c.phone.replace(/\s/g, '')}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-body-sm font-semibold text-accent tabular"
                    >
                      {c.phone}
                    </a>
                  )}
                  {c.note && <div className="text-caption text-text-muted">{c.note}</div>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? '연락처 수정' : '연락처 추가'}
      >
        <div className="mt-4 flex flex-col gap-4">
          <Field label="이름">
            <TextInput value={title} onChange={setTitle} placeholder="예) 여행자보험 24시간" />
          </Field>
          <Field label="전화번호">
            <TextInput value={phone} onChange={setPhone} type="tel" placeholder="+61-2-..." />
          </Field>
          <Field label="메모">
            <TextInput value={note} onChange={setNote} placeholder="예) 평일 09:00-17:00" />
          </Field>
          {errorMsg && (
            <p className="rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
              {errorMsg}
            </p>
          )}
          {editing && (
            <button
              type="button"
              onClick={onDelete}
              disabled={saving}
              className={clsx(
                'flex h-11 items-center justify-center gap-2 rounded-button',
                'border border-danger-subtle-border bg-danger-subtle text-body font-semibold text-danger-strong',
                'disabled:opacity-60',
              )}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              연락처 삭제
            </button>
          )}
        </div>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setSheetOpen(false)}
            disabled={saving}
            className="h-13 flex-none rounded-button border border-hairline bg-card px-6 text-body font-semibold text-text-muted"
          >
            취소
          </button>
          <button
            type="button"
            disabled={saving || title.trim().length === 0}
            onClick={onSave}
            className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
          >
            {saving ? '저장 중…' : '저장'}
          </button>
        </div>
      </BottomSheet>

      <ConfirmSheet {...confirmProps} stacked />
    </section>
  );
}

// ---------------- 메모 ----------------

function NotesCard({ tripId }: { tripId: string }) {
  const notesQ = useTripNotes(tripId);
  const update = useUpdateTripNotes();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function openEdit() {
    setDraft(notesQ.data ?? '');
    setEditing(true);
    setErrorMsg(null);
  }

  async function onSave() {
    setErrorMsg(null);
    try {
      await update.mutateAsync({ trip_id: tripId, body: draft });
      setEditing(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장 실패');
    }
  }

  const body = notesQ.data ?? '';

  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-6 text-h3 font-semibold text-text">메모</h2>
      <div className="border-y border-hairline bg-card">
        <button
          type="button"
          onClick={openEdit}
          className="w-full px-6 py-4 text-left active:bg-mute"
        >
          {body.trim() ? (
            <p className="whitespace-pre-wrap text-body text-text">{body}</p>
          ) : (
            <p className="text-body-sm text-text-disabled">준비하면서 남길 자유 메모를 적어 두세요.</p>
          )}
        </button>
      </div>

      <BottomSheet open={editing} onClose={() => setEditing(false)} title="메모">
        <div className="mt-4 flex flex-col gap-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={6}
            maxLength={2000}
            placeholder="예) 유심 어디서 살지, 짐 부치기 전 확인할 것…"
            className="w-full resize-none rounded-button border border-hairline bg-card p-3 leading-relaxed text-text outline-none focus:border-accent"
          />
          {errorMsg && (
            <p className="rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
              {errorMsg}
            </p>
          )}
        </div>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="h-13 flex-none rounded-button border border-hairline bg-card px-6 text-body font-semibold text-text-muted"
          >
            취소
          </button>
          <button
            type="button"
            disabled={update.isPending}
            onClick={onSave}
            className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
          >
            {update.isPending ? '저장 중…' : '저장'}
          </button>
        </div>
      </BottomSheet>
    </section>
  );
}

