'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { Check, Trash2 } from 'lucide-react';
import { Avatar, BottomSheet, Field, TextInput } from '@/components/ui';
import type { PackingCategory } from '@/lib/hooks/use-packing';
import type { FamilyMember } from '@/app/(app)/home/family-row';
import { PACKING_CATEGORIES, PACKING_ICON, PACKING_LABEL } from './packing-categories';

type Props = {
  open: boolean;
  onClose: () => void;
  members: FamilyMember[];
  /** 편집일 때만 채워짐. null 이면 새 아이템 추가. */
  initial: {
    title: string;
    category: PackingCategory;
    assignee_ids: string[];
  } | null;
  saving?: boolean;
  onSubmit: (input: { title: string; category: PackingCategory; assignee_ids: string[] }) => void;
  onDelete?: () => void;
};

/** 준비물 추가·편집 시트. 담당자는 여러 명 선택 (전원 버튼 포함). */
export function PackingItemSheet({
  open,
  onClose,
  members,
  initial,
  saving,
  onSubmit,
  onDelete,
}: Props) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PackingCategory>('etc');
  const [assignees, setAssignees] = useState<Set<string>>(new Set());

  // 열릴 때마다 initial 로 리셋
  const openKey = open
    ? initial
      ? `edit:${initial.title}|${initial.category}|${initial.assignee_ids.join(',')}`
      : 'new'
    : '';
  const [prevKey, setPrevKey] = useState(openKey);
  if (openKey !== prevKey) {
    setPrevKey(openKey);
    if (open) {
      setTitle(initial?.title ?? '');
      setCategory(initial?.category ?? 'etc');
      setAssignees(new Set(initial?.assignee_ids ?? []));
    }
  }

  const trimmed = title.trim();
  const allSelected = members.length > 0 && members.every((m) => assignees.has(m.id));

  function toggle(id: string) {
    setAssignees((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
  function toggleAll() {
    if (allSelected) setAssignees(new Set());
    else setAssignees(new Set(members.map((m) => m.id)));
  }

  const canSubmit = trimmed.length > 0;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={initial ? '준비물 수정' : '준비물 추가'}
    >
      <div className="mt-4 flex flex-col gap-4">
        <Field label="이름">
          <TextInput
            value={title}
            onChange={setTitle}
            placeholder="예) 여권, 상비약, 멀티탭"
          />
        </Field>

        <Field label="카테고리">
          <div className="flex flex-wrap gap-2">
            {PACKING_CATEGORIES.map((c) => {
              const Icon = PACKING_ICON[c];
              const active = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  aria-pressed={active}
                  className={clsx(
                    'flex h-11 items-center gap-1.5 rounded-full px-3.5 text-label font-semibold',
                    active
                      ? 'bg-text text-white'
                      : 'border border-hairline bg-card text-text-muted',
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  {PACKING_LABEL[c]}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="담당자">
          <div className="flex items-center justify-between pt-1">
            <span className="text-caption text-text-muted">
              여러 명 선택 가능
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="text-label font-semibold text-accent"
            >
              {allSelected ? '전원 해제' : '전원 선택'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const active = assignees.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggle(m.id)}
                  aria-pressed={active}
                  className={clsx(
                    'flex h-11 items-center gap-2 rounded-full pl-1 pr-3.5 text-label font-semibold',
                    active
                      ? 'bg-text text-white'
                      : 'border border-hairline bg-card text-text',
                  )}
                >
                  <Avatar
                    nickname={m.nickname}
                    color={m.color}
                    avatarUrl={m.avatar_url}
                    size="sm"
                  />
                  {m.nickname}
                  {active && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </Field>

        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            disabled={saving}
            className="mt-1 flex h-11 items-center justify-center gap-2 rounded-button border border-danger-subtle-border bg-danger-subtle text-body font-semibold text-danger-strong disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            준비물에서 빼기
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
          onClick={() =>
            onSubmit({
              title: trimmed,
              category,
              assignee_ids: Array.from(assignees),
            })
          }
          className="h-13 flex-1 rounded-button bg-accent text-body-lg font-semibold text-white disabled:bg-accent-disabled"
        >
          {saving ? '저장 중…' : initial ? '저장' : '추가'}
        </button>
      </div>
    </BottomSheet>
  );
}
