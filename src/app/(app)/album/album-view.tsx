'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { CalendarDays, Check, Download, ImagePlus, Play } from 'lucide-react';
import { BottomSheet, ConfirmSheet, DayChip, useConfirmSheet } from '@/components/ui';
import { AlbumThumb } from '@/components/album/album-thumb';
import { PhotoViewer } from '@/components/album/photo-viewer';
import { UploadPanel } from '@/components/album/upload-panel';
import { ALBUM_ACCEPT, isVideoMime } from '@/lib/album/files';
import {
  MAX_SHARE_BYTES,
  MAX_SHARE_COUNT,
  downloadAll,
  downloadedNote,
  fetchAlbumFiles,
  savesViaShareSheet,
  shareFiles,
  totalBytes,
} from '@/lib/album/save';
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
  // 여러 장 저장 — 원본을 받는 동안의 진행, 다 받은 파일(공유 시트는 한 번 더 눌러야 뜬다).
  const [fetching, setFetching] = useState<{ done: number; total: number } | null>(null);
  const [readyFiles, setReadyFiles] = useState<File[] | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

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

  // 탭 안에서는 찍은 시간순 (created_at 에 촬영 시각이 들어 있다 — lib/album/taken.ts).
  const dayPhotos = useMemo(
    () =>
      (photosQ.data ?? [])
        .filter((p) => p.day_no === dayNo)
        .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.file_name.localeCompare(b.file_name)),
    [photosQ.data, dayNo],
  );

  // 이 탭에 사진을 올린 사람들 — 테두리 색이 누구인지 알려 주는 범례.
  const uploaders = useMemo(() => {
    const m = new Map<string, { nickname: string; color: string; count: number }>();
    for (const p of dayPhotos) {
      const u = m.get(p.uploaded_by);
      if (u) u.count += 1;
      else m.set(p.uploaded_by, { nickname: p.uploader?.nickname ?? '?', color: p.uploader?.color ?? '#999999', count: 1 });
    }
    return Array.from(m.values()).sort((a, b) => b.count - a.count);
  }, [dayPhotos]);

  const [showTools] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('tools'),
  );
  // 통합 올리기 이전 사진을 촬영 시각으로 다시 정리 (관리용 — 주소에 ?tools=1 일 때만 버튼이 보인다).
  const [resort, setResort] = useState<{ done: number; total: number; moved: number; failed: number } | null>(null);
  async function resortAll() {
    const ids = (photosQ.data ?? []).map((p) => p.id);
    const state = { done: 0, total: ids.length, moved: 0, failed: 0 };
    setResort({ ...state });
    for (let i = 0; i < ids.length; i += 25) {
      const chunk = ids.slice(i, i + 25);
      try {
        const res = await fetch('/api/album/resort', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ tripId: trip.id, ids: chunk }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const r = (await res.json()) as { moved: number; failed: number };
        state.moved += r.moved;
        state.failed += r.failed;
      } catch {
        state.failed += chunk.length;
      }
      state.done += chunk.length;
      setResort({ ...state });
    }
    qc.invalidateQueries({ queryKey: albumKey(trip.id) });
  }

  useEffect(() => {
    chipRefs.current.get(dayNo)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [dayNo]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.currentTarget.files;
    if (files && files.length > 0) void upload.add(files, trip);
    // 같은 사진을 다시 골라도 change 가 오도록 비운다.
    e.currentTarget.value = '';
  }

  function toggle(id: string) {
    setReadyFiles(null);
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
    setReadyFiles(null);
  }

  /**
   * 고른 사진들을 휴대폰 사진 앱에 저장. 원본을 다 받으면 공유 시트를 띄운다 —
   * 받는 데 시간이 걸려 바로 못 띄우면 버튼이 [N장 앨범에 저장] 으로 바뀌고 한 번 더 누르면 뜬다.
   */
  async function saveSelected() {
    setErrorMsg(null);
    setSavedNote(null);
    if (readyFiles) {
      const result = await shareFiles(readyFiles);
      if (result === 'shared') endSelecting();
      else if (result === 'unsupported') setErrorMsg('이 기기에서는 한 번에 저장할 수 없어요. 한 장씩 열어 저장해 주세요.');
      return;
    }
    const items = dayPhotos.filter((p) => selected.has(p.id));
    if (items.length === 0) return;
    if (!savesViaShareSheet()) {
      // 안드로이드·컴퓨터 — 하나씩 차례로 내려받는다 (안드로이드는 갤러리에 바로 나타난다).
      endSelecting();
      setSavedNote(
        items.length > 1
          ? `${downloadedNote(items.length)} '여러 파일 다운로드' 를 물으면 [허용] 을 눌러 주세요.`
          : downloadedNote(1),
      );
      await downloadAll(items);
      return;
    }
    if (items.length > MAX_SHARE_COUNT || totalBytes(items) > MAX_SHARE_BYTES) {
      setErrorMsg(`한 번에 ${MAX_SHARE_COUNT}장, 400MB 까지 저장할 수 있어요. 나눠서 골라 주세요.`);
      return;
    }
    setFetching({ done: 0, total: items.length });
    try {
      const files = await fetchAlbumFiles(items, (done) => setFetching({ done, total: items.length }));
      const result = await shareFiles(files);
      if (result === 'shared') endSelecting();
      else if (result === 'unsupported') setErrorMsg('이 기기에서는 한 번에 저장할 수 없어요. 한 장씩 열어 저장해 주세요.');
      else setReadyFiles(files);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '저장하지 못했어요');
    } finally {
      setFetching(null);
    }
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
              {selecting ? '저장하거나 옮길 사진을 골라 주세요' : tripDateRange(trip)}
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
                setReadyFiles(null);
                setSavedNote(null);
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

        {showTools && (
          <div className="mx-4 flex items-center gap-2 rounded-card border border-hairline bg-card p-3.5 text-body-sm text-text">
            <span className="min-w-0 flex-1">
              {resort
                ? `촬영 시각으로 정리 · ${resort.done}/${resort.total} · 날짜 바뀜 ${resort.moved} · 실패 ${resort.failed}`
                : `전체 ${photosQ.data?.length ?? 0}장을 촬영 시각으로 다시 정리`}
            </span>
            <button
              type="button"
              disabled={resort !== null && resort.done < resort.total}
              onClick={() => void resortAll()}
              className="h-9 flex-none rounded-button bg-accent px-3 text-label font-semibold text-white disabled:opacity-50"
            >
              정리 시작
            </button>
          </div>
        )}

        {uploaders.length > 0 && (
          <ul className="mx-4 flex flex-wrap gap-x-3 gap-y-1 text-caption text-text-muted">
            {uploaders.map((u) => (
              <li key={u.nickname + u.color} className="flex items-center gap-1">
                <span className="h-3 w-3 rounded-[3px] border-2" style={{ borderColor: u.color }} />
                {u.nickname} {u.count}
              </li>
            ))}
          </ul>
        )}

        {savedNote && !selecting && (
          <p role="status" className="mx-4 rounded-card border border-hairline bg-card p-3.5 text-body-sm text-text">
            {savedNote}
          </p>
        )}

        {fetching && (
          <p className="mx-4 rounded-card border border-hairline bg-card p-3.5 text-body-sm text-text">
            원본 받는 중 · {fetching.done}/{fetching.total}
          </p>
        )}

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
            오른쪽 아래 [사진·영상 올리기] 로 올리면 찍은 날짜에 맞춰 들어가요.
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
                  {/* 올린 사람의 개인색 테두리 */}
                  <span
                    className="pointer-events-none absolute inset-0 border-[3px]"
                    style={{ borderColor: p.uploader?.color ?? 'transparent' }}
                  />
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
                    <span className="pointer-events-none absolute inset-0 border-[5px] border-accent" />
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
            <div className="pointer-events-auto flex items-center gap-2">
              {!readyFiles && (
                <button
                  type="button"
                  disabled={selected.size === 0 || moving !== null || fetching !== null}
                  onClick={() => setMoveIds(Array.from(selected))}
                  className="flex h-12 items-center gap-1.5 rounded-pill border border-hairline bg-card px-4 text-body-sm font-semibold text-text shadow-fab disabled:opacity-50"
                >
                  <CalendarDays className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  날짜 옮기기
                </button>
              )}
              <button
                type="button"
                disabled={selected.size === 0 || moving !== null || fetching !== null}
                onClick={() => void saveSelected()}
                className="flex h-12 items-center gap-1.5 rounded-pill bg-accent px-4 text-body-sm font-semibold text-white shadow-fab disabled:opacity-50"
              >
                <Download className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                {readyFiles ? `${readyFiles.length}장 앨범에 저장` : `${selected.size}장 저장`}
              </button>
            </div>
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
