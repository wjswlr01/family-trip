'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ContributionSheet } from '@/components/budget/contribution-sheet';
import { Avatar, ConfirmSheet, useConfirmSheet } from '@/components/ui';
import type { CommentAuthor } from '@/lib/hooks/use-comments';
import type {
  Contribution,
  ContributionDraft,
} from '@/lib/hooks/use-contributions';
import { contributionsByPerson } from '@/lib/ledger';
import { formatKrw, formatKrwFirst } from '@/lib/money';

type Props = {
  trip: { id: string };
  userId: string;
  members: CommentAuthor[];
  contributions: Contribution[];
  rate: number;
  /** 1인당 각출 목표액(AUD). 없으면 목표 대비 표시 생략. */
  targetPerPersonAud: number;
  onCreate: (
    input: ContributionDraft & { trip_id: string; created_by: string },
  ) => Promise<unknown>;
  onUpdate: (input: { id: string; trip_id: string; patch: ContributionDraft }) => Promise<unknown>;
  onDelete: (input: { id: string; trip_id: string }) => Promise<unknown>;
};

export function ContributionTab({
  trip,
  userId,
  members,
  contributions,
  rate,
  targetPerPersonAud,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const { ask, confirmProps } = useConfirmSheet();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Contribution | null>(null);
  const [defaultProfileId, setDefaultProfileId] = useState<string | undefined>(userId);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const byPerson = useMemo(
    () => contributionsByPerson(contributions, rate),
    [contributions, rate],
  );

  async function submit(draft: ContributionDraft) {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (editing) {
        await onUpdate({ id: editing.id, trip_id: trip.id, patch: draft });
      } else {
        await onCreate({ ...draft, trip_id: trip.id, created_by: userId });
      }
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing) return;
    const ok = await ask({
      title: '이 입금 내역을 삭제할까요?',
      description: `${formatKrwFirst(editing.amount, editing.currency, rate)}`,
    });
    if (!ok) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      await onDelete({ id: editing.id, trip_id: trip.id });
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '삭제에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {members.length > 0 && (
        <section className="mx-6 mt-3 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          <div className="border-b border-hairline px-4 py-2.5 text-label font-semibold text-text-muted">
            사람별 합계
          </div>
          {members.map((m) => {
            const row = byPerson.find((p) => p.profile_id === m.id);
            const totalAud = row?.totalAud ?? 0;
            const pct =
              targetPerPersonAud > 0
                ? Math.min(100, Math.round((totalAud / targetPerPersonAud) * 100))
                : null;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setEditing(null);
                  setDefaultProfileId(m.id);
                  setSheetOpen(true);
                }}
                className="flex items-center gap-3 border-b border-hairline px-4 py-3 text-left last:border-b-0"
              >
                <Avatar nickname={m.nickname} color={m.color} avatarUrl={m.avatar_url} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="text-body font-semibold text-text">{m.nickname}</div>
                  {pct !== null && (
                    <>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-mute">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-0.5 text-caption text-text-muted">
                        목표 {formatKrw(targetPerPersonAud * rate)} 중 {pct}%
                      </div>
                    </>
                  )}
                </div>
                <div className="flex-none text-right">
                  <div className="text-body font-semibold tabular text-text">
                    {formatKrw(totalAud * rate)}
                  </div>
                  {row && row.count > 0 && (
                    <div className="text-caption tabular text-text-muted">
                      {row.count}건
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </section>
      )}

      <section className="mx-6 mt-3 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
        <div className="border-b border-hairline px-4 py-2.5 text-label font-semibold text-text-muted">
          최근 입금 내역
        </div>
        {contributions.length === 0 ? (
          <p className="px-4 py-6 text-center text-body-sm text-text-muted">
            아직 입금 내역이 없어요.
          </p>
        ) : (
          <ul>
            {contributions.map((c) => {
              const member = memberById.get(c.profile_id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(c);
                      setSheetOpen(true);
                    }}
                    className="flex w-full items-center gap-3 border-b border-hairline px-4 py-3 text-left last:border-b-0"
                  >
                    {member ? (
                      <Avatar
                        nickname={member.nickname}
                        color={member.color}
                        avatarUrl={member.avatar_url}
                        size="md"
                      />
                    ) : (
                      <div className="h-7 w-7 flex-none rounded-full bg-mute" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-body-sm text-text">
                        {member?.nickname ?? '알 수 없음'}
                      </div>
                      <div className="truncate text-caption text-text-muted">
                        {formatDate(c.paid_at)}
                        {c.memo ? ` · ${c.memo}` : ''}
                      </div>
                    </div>
                    <span className="flex-none text-body-sm font-semibold tabular text-text">
                      {formatKrwFirst(c.amount, c.currency, rate)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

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
            setDefaultProfileId(userId);
            setSheetOpen(true);
          }}
          className="flex h-13 w-full items-center justify-center gap-1.5 rounded-button bg-accent text-body-lg font-semibold text-white"
        >
          <Plus className="h-5 w-5" strokeWidth={2} />
          입금 추가
        </button>
      </div>

      <ContributionSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
        item={editing}
        members={members}
        defaultProfileId={defaultProfileId}
        saving={busy}
        onSubmit={submit}
        onDelete={remove}
      />

      <ConfirmSheet {...confirmProps} stacked />
    </>
  );
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${y}.${m}.${d}`;
}
