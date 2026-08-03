'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { SendHorizontal, Trash2 } from 'lucide-react';
import { Avatar, ConfirmSheet, useConfirmSheet } from '@/components/ui';
import { relativeTime } from '@/lib/relative-time';
import {
  useAddComment,
  useComments,
  useDeleteComment,
  type Comment,
} from '@/lib/hooks/use-comments';
import { useMyProfile } from '@/lib/hooks/use-profile';

type Props = {
  placeId: string;
  tripId: string;
  userId: string;
};

/**
 * 가족 코멘트. 채팅 버블 — 본인 것은 우측 정렬 + accent 배경.
 *
 * 입력창은 목록 바로 아래에 둔다. 코멘트가 화면 중간으로 올라오면서(가족 의견 우선)
 * 화면 하단 고정 입력창은 상관없는 섹션 위를 덮게 되고, 자리를 비워 두려고 넣은
 * 아래 여백이 문서 중간에 빈 칸으로 남는다.
 */
export function CommentSection({ placeId, tripId, userId }: Props) {
  const commentsQ = useComments(placeId);
  const profileQ = useMyProfile(userId);
  const addComment = useAddComment();
  const deleteComment = useDeleteComment();
  const { ask, confirmProps } = useConfirmSheet();

  const [draft, setDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const comments = commentsQ.data ?? [];
  const me = profileQ.data;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !me) return;
    setDraft('');
    setErrorMsg(null);
    try {
      await addComment.mutateAsync({ place_id: placeId, trip_id: tripId, body, author: me });
    } catch (err) {
      setDraft(body);
      setErrorMsg(err instanceof Error ? err.message : '코멘트를 남기지 못했어요');
    }
  }

  async function onDelete(c: Comment) {
    const ok = await ask({
      title: '코멘트를 삭제할까요?',
      description: c.body.length > 40 ? `${c.body.slice(0, 40)}…` : c.body,
    });
    if (!ok) return;
    setErrorMsg(null);
    try {
      await deleteComment.mutateAsync({ id: c.id, place_id: placeId, trip_id: tripId });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '코멘트를 삭제하지 못했어요');
    }
  }

  return (
    <section className="flex flex-col gap-3 px-6">
      <h2 className="text-h3 font-semibold text-text">
        가족 코멘트
        {comments.length > 0 && (
          <span className="ml-1.5 text-body-sm font-normal text-text-muted tabular">
            {comments.length}
          </span>
        )}
      </h2>

      {commentsQ.isLoading ? (
        <p className="text-body-sm text-text-muted">코멘트를 불러오는 중…</p>
      ) : comments.length === 0 ? (
        <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
          아직 코멘트가 없어요. 가족에게 하고 싶은 말을 남겨보세요.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {comments.map((c) => (
            <Bubble
              key={c.id}
              comment={c}
              mine={c.author_id === userId}
              onDelete={() => onDelete(c)}
            />
          ))}
        </ul>
      )}

      {errorMsg && (
        <p className="rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </p>
      )}

      <form
        onSubmit={onSubmit}
        className="flex items-center gap-2 rounded-card border border-hairline bg-card p-2.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={500}
          placeholder="코멘트 남기기"
          aria-label="코멘트 입력"
          className="h-11 min-w-0 flex-1 rounded-button bg-mute px-3.5 text-body outline-none placeholder:text-text-muted"
        />
        <button
          type="submit"
          disabled={!draft.trim() || !me || addComment.isPending}
          aria-label="코멘트 보내기"
          className="grid h-11 w-11 flex-none place-items-center rounded-button bg-accent text-white disabled:bg-accent-disabled"
        >
          <SendHorizontal className="h-5 w-5" strokeWidth={1.5} />
        </button>
      </form>

      <ConfirmSheet {...confirmProps} />
    </section>
  );
}

function Bubble({
  comment,
  mine,
  onDelete,
}: {
  comment: Comment;
  mine: boolean;
  onDelete: () => void;
}) {
  const author = comment.author;
  const pending = comment.id.startsWith('pending-');

  return (
    <li className={clsx('flex gap-2', mine ? 'flex-row-reverse' : 'flex-row')}>
      {!mine && (
        <Avatar
          nickname={author?.nickname ?? '?'}
          color={author?.color ?? 'var(--color-text-muted)'}
          avatarUrl={author?.avatar_url}
          size="md"
          className="mt-4 flex-none"
        />
      )}

      <div className={clsx('flex min-w-0 flex-col gap-1', mine ? 'items-end' : 'items-start')}>
        <span className="text-micro text-text-muted">
          {mine ? '나' : (author?.nickname ?? '알 수 없음')} · {relativeTime(comment.created_at)}
        </span>
        <div className={clsx('flex items-center gap-1.5', mine && 'flex-row-reverse')}>
          <p
            className={clsx(
              'max-w-[248px] whitespace-pre-wrap break-words rounded-card px-3 py-2 text-body-sm',
              mine ? 'bg-accent-subtle text-text' : 'border border-hairline bg-card text-text',
              pending && 'opacity-60',
            )}
          >
            {comment.body}
          </p>
          {mine && !pending && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="코멘트 삭제"
              className="grid h-8 w-8 flex-none place-items-center rounded-button text-text-muted"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </li>
  );
}
