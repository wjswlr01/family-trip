'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { ConfirmSheet, DayChip, useConfirmSheet } from '@/components/ui';
import { AlbumThumb } from '@/components/album/album-thumb';
import { PhotoViewer } from '@/components/album/photo-viewer';
import { UploadPanel } from '@/components/album/upload-panel';
import { ALBUM_ACCEPT } from '@/lib/album/files';
import { tripDateRange, tripDays, useCurrentTrip, type Trip } from '@/lib/hooks/use-current-trip';
import {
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
        <h1 className="text-body-lg font-semibold text-text">앨범</h1>
        <p className="text-caption text-text-muted">{tripDateRange(trip)}</p>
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
              onClick={() => setDayNo(d.day)}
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
            오른쪽 아래 [사진 올리기] 로 원본을 올려 주세요.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-0.5">
            {dayPhotos.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setViewerIndex(i)}
                  aria-label={`${p.uploader?.nickname ?? ''} 사진 크게 보기`}
                  className="block w-full"
                >
                  <AlbumThumb photoId={p.id} size="grid" alt={p.file_name} className="aspect-square w-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 번역 FAB(우하단) 바로 위에 쌓는다. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-app">
        <div className="mb-[calc(var(--spacing-tabbar)+84px)] flex justify-end pr-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="pointer-events-auto flex h-12 items-center gap-1.5 rounded-pill bg-accent px-4 text-body-sm font-semibold text-white shadow-fab"
          >
            <ImagePlus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            사진 올리기
          </button>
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
          error={errorMsg}
        />
      )}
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
