'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarDays, Check, ImagePlus, Play } from 'lucide-react';
import { BottomSheet, ConfirmSheet, DayChip, useConfirmSheet } from '@/components/ui';
import { AlbumThumb } from '@/components/album/album-thumb';
import { PhotoViewer } from '@/components/album/photo-viewer';
import { UploadPanel } from '@/components/album/upload-panel';
import { ALBUM_ACCEPT, isVideoMime } from '@/lib/album/files';
import { tripDateRange, tripDays, useCurrentTrip, type Trip } from '@/lib/hooks/use-current-trip';
import {
  albumKey,
  moveAlbumPhoto,
  useAlbumPhotos,
  useDeleteAlbumPhoto,
  type AlbumPhoto,
  type AlbumUploader,
} from '@/lib/hooks/use-album';
import { useAlbumUpload } from '@/lib/hooks/use-album-upload';

type Props = {
  me: { id: string } & AlbumUploader;
  requestedDay: number | null;
};

export function AlbumView({ me, requestedDay }: Props) {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;

  if (tripQ.isLoading) return <FullPageNote>여행 정보를 불러오는 중…</FullPageNote>;
  if (!trip) return <FullPageNote>아직 여행이 없어요.</FullPageNote>;
  return <Album trip={trip} me={me} requestedDay={requestedDay} />;
}

function Album({ trip, me, requestedDay }: Props & { trip: Trip }) {
  const days = useMemo(() => tripDays(trip), [trip]);
  const [dayNo, setDayNo] = useState(() => initialDay(days, requestedDay));
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // 선택 모드 — 여러 장을 골라 한 번에 다른 Day 로 옮긴다.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  // 날짜를 고르는 시트에 올라온 사진 id 들. null 이면 닫힘.
  const [moveIds, setMoveIds] = useState<string[] | null>(null);
  const [moving, setMoving] = useState<{ done: number; total: number } | null>(null);

  const qc = useQueryClient();
  const photosQ = useAlbumPhotos(trip.id);
  const deletePhoto = useDeleteAlbumPhoto();
  const upload = useAlbumUpload(trip.id, me);
  const { ask, confirmProps } = useConfirmSheet();

  const inputRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef(new Map<number, HTMLButtonElement>());

  const counts = useMemo(() => {
    const m = new Map<number, number>();
    for (const p of photosQ.data ?? []) m.set(p.day_no, (m.get(p.day_no) ?? 0) + 1);
    return m;
  }, [photosQ.data]);

  // 이미 최신순으로 받아 온다.
  const dayPhotos = useMemo(
    () => (photosQ.data ?? []).filter((p) => p.day_no === dayNo),
    [photosQ.data, dayNo],
  );

  useEffect(() => {
    chipRefs.current.get(dayNo)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [dayNo]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.currentTarget.files;
    if (files && files.length > 0) upload.add(files, dayNo);
    // 같은 사진을 다시 골라도 change 가 오도록 비운다.
    e.currentTarget.value = '';
  }

  function toggle(id: string) {
    setSelected((old) => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function endSelecting() {
    setSelecting(false);
    setSelected(new Set());
  }

  /** 고른 사진들을 target Day 로. 드라이브 폴더도 서버가 같이 옮긴다. 4장씩 나눠 보낸다. */
  async function moveTo(target: number) {
    const ids = moveIds ?? [];
    setMoveIds(null);
    if (ids.length === 0) return;
    setErrorMsg(null);
    setMoving({ done: 0, total: ids.length });
    let failed = 0;
    let firstError = '';
    const queue = [...ids];
    const worker = async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        const photoId = id;
        try {
          await moveAlbumPhoto(photoId, target);
          qc.setQueryData<AlbumPhoto[]>(albumKey(trip.id), (old) =>
            old?.map((p) => (p.id === photoId ? { ...p, day_no: target } : p)),
          );
        } catch (e) {
          failed += 1;
          firstError ||= e instanceof Error ? e.message : '';
        }
        setMoving((m) => (m ? { ...m, done: m.done + 1 } : m));
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, ids.length) }, worker));
    setMoving(null);
    endSelecting();
    qc.invalidateQueries({ queryKey: albumKey(trip.id) });
    qc.invalidateQueries({ queryKey: ['activity', trip.id] });
    if (failed > 0) {
      setErrorMsg(`${failed}장은 옮기지 못했어요.${firstError ? ` (${firstError})` : ''} 다시 시도해 주세요.`);
    }
  }

  async function onDelete(photo: AlbumPhoto) {
    if (
      !(await ask({
        title: '이 사진을 삭제할까요?',
        description: '앨범에서 사라지고, 드라이브에서는 휴지통으로 옮겨집니다.',
      }))
    )
      return;
    setErrorMsg(null);
    try {
      await deletePhoto.mutateAsync({ id: photo.id, tripId: trip.id });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '삭제하지 못했어요');
    }
  }

  return (
    <div className="flex flex-col pb-[calc(var(--spacing-tabbar)+96px)]">
      <div className="sticky top-0 z-20 border-b border-hairline bg-card px-5 pb-2.5 pt-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="text-body-lg font-semibold text-text">앨범</h1>
            <p className="text-caption text-text-muted">
              {selecting ? '옮길 사진을 골라 주세요' : tripDateRange(trip)}
            </p>
          </div>
          {dayPhotos.length > 0 && (
            <button
              type="button"
              onClick={() => (selecting ? endSelecting() : setSelecting(true))}
              className="h-9 flex-none rounded-button px-2.5 text-body-sm font-semibold text-accent"
            >
              {selecting ? '취소' : '선택'}
            </button>
          )}
        </div>
        <div className="no-scrollbar -mx-5 mt-2.5 flex snap-x gap-2 overflow-x-auto scroll-px-5 px-5 pt-1">
          {days.map((d) => (
            <DayChip
              key={d.day}
              ref={(el) => {
                if (el) chipRefs.current.set(d.day, el);
                else chipRefs.current.delete(d.day);
              }}
              day={d.day}
              dateLabel={d.label}
              active={dayNo === d.day}
              count={counts.get(d.day)}
              onClick={() => {
                setDayNo(d.day);
                setSelected(new Set());
              }}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-3">
        <UploadPanel
          items={upload.items}
          onRetry={upload.retry}
          onDismiss={upload.dismiss}
          onClearFinished={upload.clearFinished}
        />

        {moving && (
          <p className="mx-4 rounded-card border border-hairline bg-card p-3.5 text-body-sm text-text">
            날짜 옮기는 중 · {moving.done}/{moving.total}
          </p>
        )}

        {(errorMsg || photosQ.error) && viewerIndex === null && (
          <p className="mx-4 rounded-card border border-danger-subtle-border bg-danger-subtle p-3.5 text-body-sm text-danger-strong">
            {errorMsg ?? '사진 목록을 불러오지 못했어요.'}
          </p>
        )}

        {photosQ.isLoading ? (
          <p className="py-10 text-center text-body-sm text-text-muted">불러오는 중…</p>
        ) : dayPhotos.length === 0 ? (
          <p className="mx-4 rounded-card border border-dashed border-hairline bg-card p-6 text-center text-body-sm text-text-muted">
            Day {dayNo} 에 올린 사진이 없어요.
            <br />
            오른쪽 아래 [사진·영상 올리기] 로 원본을 올려 주세요.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-0.5">
            {dayPhotos.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => (selecting ? toggle(p.id) : setViewerIndex(i))}
                  aria-label={
                    selecting
                      ? `${p.uploader?.nickname ?? ''} ${p.file_name} 선택`
                      : `${p.uploader?.nickname ?? ''} 사진 크게 보기`
                  }
                  aria-pressed={selecting ? selected.has(p.id) : undefined}
                  className="relative block w-full"
                >
                  <AlbumThumb photoId={p.id} size="grid" alt={p.file_name} className="aspect-square w-full" />
                  {isVideoMime(p.mime_type) && (
                    <span className="absolute bottom-1 left-1 grid h-6 w-6 place-items-center rounded-pill bg-contrast/70 text-white">
                      <Play className="h-3.5 w-3.5" strokeWidth={2} fill="currentColor" aria-label="동영상" />
                    </span>
                  )}
                  {selecting && (
                    <span
                      className={clsx(
                        'absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-pill border-2 border-white',
                        selected.has(p.id) ? 'bg-accent text-white' : 'bg-contrast/30 text-transparent',
                      )}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  )}
                  {selecting && selected.has(p.id) && (
                    <span className="pointer-events-none absolute inset-0 border-[3px] border-accent" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 번역 FAB(우하단) 바로 위에 쌓는다. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-app">
        <div className="mb-[calc(var(--spacing-tabbar)+84px)] flex justify-end pr-4">
          {selecting ? (
            <button
              type="button"
              disabled={selected.size === 0 || moving !== null}
              onClick={() => setMoveIds(Array.from(selected))}
              className="pointer-events-auto flex h-12 items-center gap-1.5 rounded-pill bg-accent px-4 text-body-sm font-semibold text-white shadow-fab disabled:opacity-50"
            >
              <CalendarDays className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              {selected.size}장 날짜 옮기기
            </button>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="pointer-events-auto flex h-12 items-center gap-1.5 rounded-pill bg-accent px-4 text-body-sm font-semibold text-white shadow-fab"
            >
              <ImagePlus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              사진·영상 올리기
            </button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ALBUM_ACCEPT}
        multiple
        hidden
        onChange={onPick}
      />

      {viewerIndex !== null && (
        <PhotoViewer
          photos={dayPhotos}
          startIndex={Math.min(viewerIndex, Math.max(0, dayPhotos.length - 1))}
          myId={me.id}
          onClose={() => setViewerIndex(null)}
          onDelete={onDelete}
          onMove={(photo) => setMoveIds([photo.id])}
          error={errorMsg}
        />
      )}
      <BottomSheet
        open={moveIds !== null}
        onClose={() => setMoveIds(null)}
        title={`${moveIds?.length ?? 0}장을 어느 날로 옮길까요?`}
        description="앨범과 드라이브 폴더가 함께 바뀝니다."
        stacked={viewerIndex !== null}
      >
        <div className="mt-4 grid grid-cols-2 gap-2">
          {days.map((d) => (
            <button
              key={d.day}
              type="button"
              disabled={d.day === dayNo}
              onClick={() => void moveTo(d.day)}
              className="h-12 rounded-button border border-hairline bg-card text-body-sm font-semibold text-text disabled:opacity-40"
            >
              Day {d.day} · {d.label}
            </button>
          ))}
        </div>
      </BottomSheet>
      <ConfirmSheet {...confirmProps} stacked />
    </div>
  );
}

/** ?day 가 있으면 그 Day, 여행 중이면 오늘, 아니면 Day 0. */
function initialDay(days: { day: number; date: Date }[], requested: number | null): number {
  if (requested !== null && days.some((d) => d.day === requested)) return requested;
  const now = new Date();
  const today = days.find(
    (d) =>
      d.date.getFullYear() === now.getFullYear() &&
      d.date.getMonth() === now.getMonth() &&
      d.date.getDate() === now.getDate(),
  );
  return today?.day ?? 0;
}

function FullPageNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 px-6 py-6">
      <h1 className="text-title-lg font-semibold text-text">앨범</h1>
      <p className="rounded-card border border-dashed border-hairline bg-card p-5 text-center text-body-sm text-text-muted">
        {children}
      </p>
    </div>
  );
}
