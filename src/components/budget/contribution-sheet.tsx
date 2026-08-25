'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { Trash2 } from 'lucide-react';
import { Avatar, BottomSheet, CurrencyToggle, Field, TextInput } from '@/components/ui';
import type { Contribution, ContributionDraft } from '@/lib/hooks/use-contributions';
import type { CommentAuthor } from '@/lib/hooks/use-comments';
import type { Currency } from '@/lib/money';

type Props = {
  open: boolean;
  onClose: () => void;
  /** null 이면 새 입금 추가 */
  item: Contribution | null;
  members: CommentAuthor[];
  defaultProfileId?: string;
  saving?: boolean;
  onSubmit: (draft: ContributionDraft) => void;
  onDelete: () => void;
};

export function ContributionSheet({
  open,
  onClose,
  item,
  members,
  defaultProfileId,
  saving,
  onSubmit,
  onDelete,
}: Props) {
  const [profileId, setProfileId] = useState<string>(defaultProfileId ?? members[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('KRW');
  const [paidAt, setPaidAt] = useState(today());
  const [memo, setMemo] = useState('');

  const openKey = open ? (item?.id ?? `new-${defaultProfileId ?? ''}`) : '';
  const [prevOpenKey, setPrevOpenKey] = useState(openKey);
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (open) {
      setProfileId(item?.profile_id ?? defaultProfileId ?? members[0]?.id ?? '');
      setAmount(item ? String(item.amount) : '');
      setCurrency(item?.currency ?? 'KRW');
      setPaidAt(item?.paid_at ?? today());
      setMemo(item?.memo ?? '');
    }
  }

  const parsed = amount.trim() ? Number(amount.trim()) : null;
  const amountOk = parsed !== null && Number.isFinite(parsed) && parsed > 0;
  const canSubmit = !!profileId && amountOk && !!paidAt;

  function submit() {
    if (!canSubmit || parsed === null) return;
    onSubmit({
      profile_id: profileId,
      amount: parsed,
      currency,
      paid_at: paidAt,
      memo: memo.trim() || null,
    });
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={item ? '입금 수정' : '입금 추가'}
      description="공동 자금에 넣은 돈을 기록하세요"
    >
      <div className="mt-4 flex max-h-[60vh] flex-col gap-4 overflow-y-auto pb-1">
        <Field label="누가">
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const active = profileId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setProfileId(m.id)}
                  aria-pressed={active}
                  className={clsx(
                    'flex h-11 flex-none items-center gap-2 rounded-button px-3 text-label font-semibold transition-colors',
                    active
                      ? 'bg-accent text-white'
                      : 'border border-hairline bg-card text-text-muted',
                  )}
                >
                  <Avatar
                    nickname={m.nickname}
                    color={m.color}
                    avatarUrl={m.avatar_url}
                    size="sm"
                  />
                  {m.nickname}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="금액">
          <div className="flex gap-2">
            <TextInput
              type="number"
              value={amount}
              onChange={setAmount}
              placeholder="0"
              invalid={!!amount.trim() && !amountOk}
              className="flex-1"
            />
            <CurrencyToggle value={currency} onChange={setCurrency} />
          </div>
        </Field>

        <Field label="입금일">
          <TextInput type="date" value={paidAt} onChange={setPaidAt} />
        </Field>

        <Field label="메모 (선택)">
          <TextInput value={memo} onChange={setMemo} placeholder="예: 항공권 예약금 몫" />
        </Field>

        {item && (
          <button
            type="button"
            onClick={onDelete}
            disabled={saving}
            className="flex h-11 items-center justify-center gap-2 rounded-button border border-danger-subtle-border bg-danger-subtle text-body font-semibold text-danger-strong disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            입금 삭제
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

function today(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
