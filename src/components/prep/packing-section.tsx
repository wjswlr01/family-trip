'use client';

import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Plus, Pencil } from 'lucide-react';
import { Avatar, ConfirmSheet, useConfirmSheet } from '@/components/ui';
import type { FamilyMember } from '@/app/(app)/home/family-row';
import {
  useAddPackingItem,
  useDeletePackingItem,
  usePackingItems,
  useReassignPackingItem,
  useTogglePackingCheck,
  useUpdatePackingItem,
  type PackingCategory,
  type PackingItem,
} from '@/lib/hooks/use-packing';
import { PACKING_CATEGORIES, PACKING_ICON, PACKING_LABEL } from './packing-categories';
import { PackingItemSheet } from './packing-item-sheet';

type Props = {
  tripId: string;
  userId: string;
  members: FamilyMember[];
};

export function PackingSection({ tripId, userId, members }: Props) {
  const itemsQ = usePackingItems(tripId);
  const addItem = useAddPackingItem();
  const updateItem = useUpdatePackingItem();
  const reassign = useReassignPackingItem();
  const deleteItem = useDeletePackingItem();
  const toggleCheck = useTogglePackingCheck();
  const { ask, confirmProps } = useConfirmSheet();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<PackingItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const memberById = useMemo(() => {
    const m = new Map<string, FamilyMember>();
    for (const p of members) m.set(p.id, p);
    return m;
  }, [members]);

  const grouped = useMemo(() => {
    const map = new Map<PackingCategory, PackingItem[]>();
    for (const c of PACKING_CATEGORIES) map.set(c, []);
    for (const it of itemsQ.data ?? []) {
      // 모두 챙긴 것은 각 그룹 하단으로.
      map.get(it.category)!.push(it);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        const aDone = isAllDone(a);
        const bDone = isAllDone(b);
        if (aDone !== bDone) return aDone ? 1 : -1;
        return a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);
      });
    }
    return map;
  }, [itemsQ.data]);

  async function onSubmit(input: {
    title: string;
    category: PackingCategory;
    assignee_ids: string[];
  }) {
    setErrorMsg(null);
    try {
      if (editing) {
        await updateItem.mutateAsync({
          id: editing.id,
          trip_id: tripId,
          patch: { title: input.title, category: input.category },
        });
        await reassign.mutateAsync({
          trip_id: tripId,
          packing_item_id: editing.id,
          assignee_ids: input.assignee_ids,
          existing: editing.assignees,
        });
      } else {
        await addItem.mutateAsync({
          trip_id: tripId,
          title: input.title,
          category: input.category,
          created_by: userId,
          assignee_ids: input.assignee_ids,
        });
      }
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장 실패');
    }
  }

  async function onDelete() {
    if (!editing) return;
    const ok = await ask({
      title: '준비물에서 뺄까요?',
      description: editing.title,
      confirmLabel: '준비물에서 빼기',
    });
    if (!ok) return;
    setErrorMsg(null);
    try {
      await deleteItem.mutateAsync({ id: editing.id, trip_id: tripId });
      setSheetOpen(false);
      setEditing(null);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '삭제 실패');
    }
  }

  const saving = addItem.isPending || updateItem.isPending || reassign.isPending || deleteItem.isPending;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2 px-6">
        <h2 className="flex-1 text-h3 font-semibold text-text">준비물</h2>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
          className="flex h-11 items-center gap-1 rounded-button px-2 text-body-sm font-semibold text-accent"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          추가
        </button>
      </div>

      {errorMsg && (
        <div className="mx-6 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </div>
      )}

      {itemsQ.isLoading ? (
        <p className="mx-6 rounded-card border border-dashed border-hairline p-5 text-center text-body-sm text-text-muted">
          불러오는 중…
        </p>
      ) : (itemsQ.data?.length ?? 0) === 0 ? (
        <p className="mx-6 rounded-card border border-dashed border-hairline p-5 text-center text-body-sm text-text-muted">
          아직 준비물이 없어요. 오른쪽 위 &ldquo;추가&rdquo; 로 시작해 보세요.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {PACKING_CATEGORIES.map((c) => {
            const list = grouped.get(c) ?? [];
            if (list.length === 0) return null;
            const Icon = PACKING_ICON[c];
            const doneCount = list.filter(isAllDone).length;
            return (
              <div key={c}>
                <div className="flex items-center gap-1.5 px-6 pb-2 text-label font-semibold text-text-muted">
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  {PACKING_LABEL[c]}
                  <span className="text-caption tabular text-text-disabled">
                    {doneCount}/{list.length}
                  </span>
                </div>
                <ul className="flex flex-col overflow-hidden border-y border-hairline bg-card">
                  {list.map((it) => (
                    <PackingRow
                      key={it.id}
                      item={it}
                      userId={userId}
                      memberById={memberById}
                      onToggle={(profile_id, next) => {
                        setErrorMsg(null);
                        toggleCheck.mutate(
                          {
                            trip_id: tripId,
                            packing_item_id: it.id,
                            profile_id,
                            next,
                          },
                          {
                            onError: (e) =>
                              setErrorMsg(e instanceof Error ? e.message : '체크 실패'),
                          },
                        );
                      }}
                      onEdit={() => {
                        setEditing(it);
                        setSheetOpen(true);
                      }}
                    />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      <PackingItemSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditing(null);
        }}
        members={members}
        initial={
          editing
            ? {
                title: editing.title,
                category: editing.category,
                assignee_ids: editing.assignees.map((a) => a.profile_id),
              }
            : null
        }
        saving={saving}
        onSubmit={onSubmit}
        onDelete={editing ? onDelete : undefined}
      />

      <ConfirmSheet {...confirmProps} stacked />
    </section>
  );
}

function isAllDone(it: PackingItem): boolean {
  return it.assignees.length > 0 && it.assignees.every((a) => a.checked);
}

function PackingRow({
  item,
  userId,
  memberById,
  onToggle,
  onEdit,
}: {
  item: PackingItem;
  userId: string;
  memberById: Map<string, FamilyMember>;
  onToggle: (profile_id: string, next: boolean) => void;
  onEdit: () => void;
}) {
  const allDone = isAllDone(item);
  return (
    <li
      className={clsx(
        'flex items-center gap-3 border-b border-hairline px-6 py-3 last:border-b-0',
        allDone && 'opacity-55',
      )}
    >
      <div className="min-w-0 flex-1">
        <div
          className={clsx(
            'truncate text-body font-semibold text-text',
            allDone && 'line-through',
          )}
        >
          {item.title}
        </div>
        {item.assignees.length === 0 && (
          <div className="text-caption text-text-disabled">담당자 미지정</div>
        )}
      </div>
      <div className="flex flex-none items-center gap-1.5">
        {item.assignees.map((a) => {
          const member = memberById.get(a.profile_id);
          if (!member) return null;
          const mine = a.profile_id === userId;
          const label = `${member.nickname} — ${a.checked ? '챙김' : '아직'}`;
          const inner = (
            <span
              className={clsx(
                'transition-opacity',
                !a.checked && 'grayscale opacity-45',
              )}
            >
              <Avatar
                nickname={member.nickname}
                color={member.color}
                avatarUrl={member.avatar_url}
                size="sm"
              />
            </span>
          );
          if (!mine) {
            return (
              <span
                key={a.profile_id}
                className="grid h-8 w-8 place-items-center"
                title={label}
                aria-label={label}
              >
                {inner}
              </span>
            );
          }
          return (
            <button
              key={a.profile_id}
              type="button"
              onClick={() => onToggle(a.profile_id, !a.checked)}
              className="grid h-9 w-9 place-items-center rounded-full active:bg-mute"
              aria-pressed={a.checked}
              aria-label={label}
              title={label}
            >
              {inner}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label="준비물 수정"
        className="grid h-9 w-9 flex-none place-items-center rounded-button text-text-muted"
      >
        <Pencil className="h-4 w-4" strokeWidth={1.5} />
      </button>
    </li>
  );
}
