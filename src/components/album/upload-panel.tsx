'use client';

import clsx from 'clsx';
import { CircleCheck, CircleAlert, RotateCw, X } from 'lucide-react';
import type { UploadItem } from '@/lib/hooks/use-album-upload';

type Props = {
  items: UploadItem[];
  onRetry: (key?: string) => void;
  onDismiss: (key: string) => void;
  onClearFinished: () => void;
};

/** 장별 업로드 진행률. 실패한 장은 그 줄에서 다시 시도하거나 목록에서 뺀다. */
export function UploadPanel({ items, onRetry, onDismiss, onClearFinished }: Props) {
  if (items.length === 0) return null;

  const done = items.filter((it) => it.status === 'done').length;
  const failed = items.filter((it) => it.status === 'failed').length;
  const busy = items.length - done - failed;

  return (
    <section className="mx-4 flex flex-col gap-2 rounded-card border border-hairline bg-card p-3.5">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-body-sm font-semibold text-text">
          {busy > 0 ? `올리는 중 · ${done}/${items.length}` : `${done}장 올렸어요 · ${daySummary(items)}`}
          {failed > 0 && <span className="text-danger-strong"> · 실패 {failed}</span>}
        </h2>
        {failed > 0 && (
          <button
            type="button"
            onClick={() => onRetry()}
            className="flex h-9 items-center gap-1 rounded-button px-2 text-label font-semibold text-accent"
          >
            <RotateCw className="h-3.5 w-3.5" strokeWidth={2} />
            실패한 것 다시
          </button>
        )}
        {busy === 0 && failed === 0 && (
          <button
            type="button"
            onClick={onClearFinished}
            aria-label="닫기"
            className="grid h-9 w-9 place-items-center rounded-button text-text-muted"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
        {items.map((it) => (
          <li key={it.key} className="flex items-center gap-2.5">
            <StatusIcon item={it} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span className="truncate text-label text-text">{it.file.name}</span>
                <span className="flex-none text-micro text-text-muted tabular">
                  Day {it.dayNo} · {formatBytes(it.file.size)}
                </span>
              </div>
              {it.status === 'failed' ? (
                <p className="text-caption text-danger-strong">{it.error}</p>
              ) : (
                <div className="mt-1 h-1 overflow-hidden rounded-pill bg-hairline">
                  <div
                    className={clsx(
                      'h-full rounded-pill transition-[width]',
                      it.status === 'done' ? 'bg-success' : 'bg-accent',
                    )}
                    style={{ width: `${Math.round((it.status === 'done' ? 1 : it.progress) * 100)}%` }}
                  />
                </div>
              )}
            </div>
            {it.status === 'failed' && (
              <>
                <button
                  type="button"
                  onClick={() => onRetry(it.key)}
                  aria-label={`${it.file.name} 다시 시도`}
                  className="grid h-9 w-9 flex-none place-items-center rounded-button text-accent"
                >
                  <RotateCw className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(it.key)}
                  aria-label={`${it.file.name} 목록에서 빼기`}
                  className="grid h-9 w-9 flex-none place-items-center rounded-button text-text-muted"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatusIcon({ item }: { item: UploadItem }) {
  if (item.status === 'done') return <CircleCheck className="h-4 w-4 flex-none text-success" strokeWidth={1.75} />;
  if (item.status === 'failed') return <CircleAlert className="h-4 w-4 flex-none text-danger" strokeWidth={1.75} />;
  return (
    <span className="w-8 flex-none text-right text-micro font-semibold text-accent tabular">
      {item.status === 'queued'
        ? '대기'
        : item.status === 'registering'
          ? '등록'
          : `${Math.round(item.progress * 100)}%`}
    </span>
  );
}

function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(n / 1024))}KB`;
}

/** 올린 것이 어느 Day 로 들어갔는지 — "Day 4 12장, Day 5 3장". 찍은 날짜로 자동 분류되므로 알려 준다. */
function daySummary(items: UploadItem[]): string {
  const m = new Map<number, number>();
  for (const it of items) if (it.status === 'done') m.set(it.dayNo, (m.get(it.dayNo) ?? 0) + 1);
  return Array.from(m.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([day, n]) => `Day ${day} ${n}장`)
    .join(', ');
}
