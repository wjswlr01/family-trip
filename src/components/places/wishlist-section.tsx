'use client';

import { useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import { Avatar, ConfirmSheet, useConfirmSheet } from '@/components/ui';
import {
  useAddWishlistItem,
  useDeleteWishlistItem,
  useToggleWishlistItem,
  useWishlist,
  type WishlistItem,
} from '@/lib/hooks/use-wishlist';
import { useMyProfile } from '@/lib/hooks/use-profile';

type Props = { placeId: string; userId: string };

/**
 * "먹을 것" — 구글이 메뉴를 API 로 주지 않으므로 가족이 직접 적는 목록.
 * 체크는 누구나, 삭제는 적은 사람만 (RLS 와 동일).
 */
export function WishlistSection({ placeId, userId }: Props) {
  const listQ = useWishlist(placeId);
  const profileQ = useMyProfile(userId);
  const addItem = useAddWishlistItem();
  const toggleItem = useToggleWishlistItem();
  const deleteItem = useDeleteWishlistItem();
  const { ask, confirmProps } = useConfirmSheet();

  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const items = listQ.data ?? [];
  const me = profileQ.data ?? null;
  const eaten = items.filter((it) => it.checked).length;
  const empty = draft.trim().length === 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    // 아직 아무것도 안 적었으면 막지 말고 입력창으로 데려간다.
    if (!text) {
      inputRef.current?.focus();
      return;
    }
    setDraft('');
    setErrorMsg(null);
    try {
      await addItem.mutateAsync({ place_id: placeId, text, userId, author: me });
    } catch (err) {
      setDraft(text);
      setErrorMsg(err instanceof Error ? err.message : '추가하지 못했어요');
    }
  }

  async function onToggle(item: WishlistItem) {
    setErrorMsg(null);
    try {
      await toggleItem.mutateAsync({ id: item.id, place_id: placeId, checked: !item.checked });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '체크하지 못했어요');
    }
  }

  async function onDelete(item: WishlistItem) {
    const ok = await ask({ title: '먹을 것을 지울까요?', description: item.text });
    if (!ok) return;
    setErrorMsg(null);
    try {
      await deleteItem.mutateAsync({ id: item.id, place_id: placeId });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '삭제하지 못했어요');
    }
  }

  return (
    <section className="flex flex-col gap-2 px-6 pt-5">
      <h3 className="flex items-center gap-1.5 text-label font-semibold text-text-muted">
        <UtensilsCrossed className="h-4 w-4" strokeWidth={1.5} />
        먹을 것
        {items.length > 0 && (
          <span className="tabular font-normal">
            {eaten}/{items.length}
          </span>
        )}
      </h3>

      {items.length === 0 ? (
        <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
          여기서 먹고 싶은 걸 미리 적어두세요.
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          {items.map((item) => (
            <Row
              key={item.id}
              item={item}
              mine={item.created_by === userId}
              onToggle={() => onToggle(item)}
              onDelete={() => onDelete(item)}
            />
          ))}
        </ul>
      )}

      {errorMsg && (
        <p className="rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </p>
      )}

      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={100}
          placeholder="먹고 싶은 것을 적으세요"
          aria-label="먹을 것 입력"
          className="h-11 min-w-0 flex-1 rounded-button border border-hairline bg-mute px-3.5 text-body outline-none placeholder:text-text-disabled focus:border-accent"
        />
        {/*
          비어 있을 때 disabled 로 막으면 왜 안 눌리는지 알 수 없다. 흐리게만 두고
          누르면 입력창으로 초점을 보낸다. 저장 중일 때만 실제로 잠근다.
        */}
        <button
          type="submit"
          disabled={addItem.isPending}
          aria-disabled={empty}
          aria-label="먹을 것 추가"
          className={clsx(
            'grid h-11 w-11 flex-none place-items-center rounded-button text-white',
            empty ? 'bg-accent-disabled' : 'bg-accent',
          )}
        >
          <Plus className="h-5 w-5" strokeWidth={1.5} />
        </button>
      </form>

      <ConfirmSheet {...confirmProps} />
    </section>
  );
}

function Row({
  item,
  mine,
  onToggle,
  onDelete,
}: {
  item: WishlistItem;
  mine: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const pending = item.id.startsWith('pending-');

  return (
    <li
      className={clsx(
        'flex items-center gap-2 border-b border-hairline px-3 py-2 last:border-b-0',
        pending && 'opacity-60',
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        role="checkbox"
        aria-checked={item.checked}
        aria-label={`${item.text} 먹음 표시`}
        className={clsx(
          'grid h-6 w-6 flex-none place-items-center rounded-badge border',
          item.checked ? 'border-accent bg-accent text-white' : 'border-hairline bg-card',
        )}
      >
        {item.checked && <Check className="h-4 w-4" strokeWidth={2} />}
      </button>

      <span
        className={clsx(
          'min-w-0 flex-1 break-words text-body-sm',
          item.checked ? 'text-text-muted line-through' : 'text-text',
        )}
      >
        {item.text}
      </span>

      <Avatar
        nickname={item.author?.nickname ?? '?'}
        color={item.author?.color ?? 'var(--color-text-muted)'}
        avatarUrl={item.author?.avatar_url}
        size="sm"
        className="flex-none"
      />

      {mine && !pending && (
        <button
          type="button"
          onClick={onDelete}
          aria-label="먹을 것 삭제"
          className="grid h-8 w-8 flex-none place-items-center rounded-button text-text-muted"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
        </button>
      )}
    </li>
  );
}
