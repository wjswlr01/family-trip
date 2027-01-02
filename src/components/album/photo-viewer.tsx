'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { CalendarDays, Download, Loader2, Play, Trash2, X } from 'lucide-react';
import { Avatar } from '@/components/ui';
import { isVideoMime } from '@/lib/album/files';
import {
  MAX_SHARE_BYTES,
  downloadDirect,
  downloadedNote,
  fetchAlbumFiles,
  savesViaShareSheet,
  shareFiles,
} from '@/lib/album/save';
import { albumPlayUrl, albumThumbUrl, type AlbumPhoto } from '@/lib/hooks/use-album';
import { AlbumThumb } from './album-thumb';
import { Zoomable } from './zoomable';

type Props = {
  photos: AlbumPhoto[];
  startIndex: number;
  myId: string;
  onClose: () => void;
  /** 본인 사진일 때만 불린다. 확인(ConfirmSheet) 은 부르는 쪽이 받는다. */
  onDelete: (photo: AlbumPhoto) => void;
  /** 다른 Day 로 옮기기 — 가족 누구나. 날짜 고르기는 부르는 쪽이 띄운다. */
  onMove: (photo: AlbumPhoto) => void;
  /** 삭제 실패 등 — 뷰어가 화면을 덮고 있으니 뷰어 안에 띄운다. */
  error?: string | null;
};

/**
 * 전체 화면 사진 뷰어 — 좌우 스와이프(scroll-snap), 핀치 줌, 올린 사람·시각, 원본 다운로드.
 *
 * 화면에는 드라이브 썸네일 큰 것(긴 변 2048) 을 띄운다. 원본은 HEIC 라 브라우저마다 안
 * 보일 수 있고 수 MB 라 넘길 때마다 받기엔 무겁다. 원본은 [원본 다운로드] 로만.
 * 지금 장과 양옆 한 장씩만 받는다 — 하루치 수십 장을 한 번에 받지 않게.
 */
export function PhotoViewer({ photos, startIndex, myId, onClose, onDelete, onMove, error }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(startIndex);
  const [zoomed, setZoomed] = useState(false);
  // 재생 버튼을 누른 동영상. 다른 장으로 넘기면 id 가 달라져 저절로 멈춘다.
  const [playingId, setPlayingId] = useState<string | null>(null);
  // [저장] — 원본을 받는 중인 사진 id, 받아 두었지만 공유 시트를 못 띄운 파일(한 번 더 누르면 바로 뜬다).
  const [savingId, setSavingId] = useState<string | null>(null);
  const [ready, setReady] = useState<{ id: string; file: File } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // 바로 내려받은 사진 — 어디에 저장됐는지 알려 준다. 다른 장으로 넘기면 사라진다.
  const [savedNote, setSavedNote] = useState<{ id: string; text: string } | null>(null);

  const photo = photos[Math.min(index, photos.length - 1)];

  function download(target: AlbumPhoto) {
    downloadDirect(target);
    setSavedNote({ id: target.id, text: downloadedNote(1) });
  }

  /** 한 번 눌러 저장 — 아이폰은 공유 시트, 안드로이드·컴퓨터는 바로 내려받기 (lib/album/save.ts). */
  async function onSave(target: AlbumPhoto) {
    setSaveError(null);
    if (!savesViaShareSheet() || (target.size_bytes ?? 0) > MAX_SHARE_BYTES) {
      download(target);
      return;
    }
    try {
      let file = ready?.id === target.id ? ready.file : null;
      if (!file) {
        setSavingId(target.id);
        [file] = await fetchAlbumFiles([target]);
      }
      const result = await shareFiles([file]);
      if (result === 'blocked') setReady({ id: target.id, file });
      else if (result === 'unsupported') download(target);
      else setReady(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : '저장하지 못했어요');
    } finally {
      setSavingId(null);
    }
  }

  // 연 자리로 바로 — 첫 장부터 스크롤해 가는 모습이 보이지 않게 그리기 전에 맞춘다.
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollLeft = startIndex * el.clientWidth;
  }, [startIndex]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = scrollerRef.current;
      if (e.key === 'Escape') onClose();
      else if (el && e.key === 'ArrowRight') el.scrollBy({ left: el.clientWidth, behavior: 'smooth' });
      else if (el && e.key === 'ArrowLeft') el.scrollBy({ left: -el.clientWidth, behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 마지막 장을 지웠으면 닫는다.
  useEffect(() => {
    if (photos.length === 0) onClose();
  }, [photos.length, onClose]);

  if (!photo) return null;
  const mine = photo.uploaded_by === myId;

  return (
    <div className="fixed inset-0 z-50 mx-auto flex w-full max-w-app flex-col bg-contrast text-white">
      <div className="flex flex-none items-center gap-2 px-2 pt-[calc(env(safe-area-inset-top)+8px)] pb-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="grid h-11 w-11 place-items-center rounded-pill"
        >
          <X className="h-6 w-6" strokeWidth={1.5} />
        </button>
        <span className="flex-1 text-center text-body-sm tabular text-white/80">
          {Math.min(index, photos.length - 1) + 1} / {photos.length}
        </span>
        <span className="h-11 w-11" />
      </div>

      <div
        ref={scrollerRef}
        className={clsx(
          'no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory',
          zoomed ? 'overflow-hidden' : 'overflow-x-auto',
        )}
        onScroll={(e) => {
          const el = e.currentTarget;
          const next = Math.round(el.scrollLeft / el.clientWidth);
          if (next !== index) setIndex(next);
        }}
      >
        {photos.map((p, i) => (
          <div key={p.id} className="h-full w-full flex-none snap-center snap-always">
            {Math.abs(i - index) > 1 ? null : !isVideoMime(p.mime_type) ? (
              <Zoomable onZoomedChange={setZoomed}>
                <AlbumThumb photoId={p.id} size="view" alt={p.file_name} fit="contain" dark className="h-full w-full" />
              </Zoomable>
            ) : playingId === p.id && i === index ? (
              <video
                src={albumPlayUrl(p.id)}
                poster={albumThumbUrl(p.id, 'view')}
                controls
                autoPlay
                playsInline
                className="h-full w-full bg-contrast object-contain"
              />
            ) : (
              <div className="relative h-full w-full">
                <AlbumThumb photoId={p.id} size="view" alt={p.file_name} fit="contain" dark className="h-full w-full" />
                <button
                  type="button"
                  onClick={() => setPlayingId(p.id)}
                  aria-label="동영상 재생"
                  className="absolute inset-0 grid place-items-center"
                >
                  <span className="grid h-16 w-16 place-items-center rounded-pill bg-contrast/60 text-white">
                    <Play className="h-7 w-7" strokeWidth={1.75} fill="currentColor" />
                  </span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {savedNote?.id === photo.id && !saveError && (
        <p role="status" className="mx-4 mt-3 rounded-card bg-white/15 p-3 text-body-sm text-white">
          {savedNote.text}
        </p>
      )}

      {(error || saveError) && (
        <p className="mx-4 mt-3 rounded-card border border-danger-subtle-border bg-danger-subtle p-3 text-body-sm text-danger-strong">
          {error || saveError}
        </p>
      )}
      <div className="flex flex-none items-center gap-3 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <Avatar
          nickname={photo.uploader?.nickname ?? '?'}
          color={photo.uploader?.color ?? 'var(--color-text-muted)'}
          avatarUrl={photo.uploader?.avatar_url}
          size="lg"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-body-sm font-semibold">{photo.uploader?.nickname ?? '알 수 없음'}</div>
          <div className="text-caption tabular text-white/70">{uploadedAt(photo.created_at)}</div>
        </div>
        <button
          type="button"
          onClick={() => onMove(photo)}
          aria-label="날짜 옮기기"
          className="grid h-11 w-11 flex-none place-items-center rounded-button text-white/85"
        >
          <CalendarDays className="h-5 w-5" strokeWidth={1.5} />
        </button>
        {mine && (
          <button
            type="button"
            onClick={() => onDelete(photo)}
            aria-label="사진 삭제"
            className="grid h-11 w-11 flex-none place-items-center rounded-button text-white/85"
          >
            <Trash2 className="h-5 w-5" strokeWidth={1.5} />
          </button>
        )}
        <button
          type="button"
          onClick={() => void onSave(photo)}
          disabled={savingId !== null}
          className="flex h-11 flex-none items-center gap-1.5 rounded-button bg-white/15 px-3.5 text-body-sm font-semibold disabled:opacity-70"
        >
          {savingId === photo.id ? (
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
          ) : (
            <Download className="h-4 w-4" strokeWidth={1.75} />
          )}
          {savingId === photo.id ? '받는 중' : ready?.id === photo.id ? '한 번 더 눌러 저장' : '저장'}
        </button>
      </div>
    </div>
  );
}

/** "12월 24일 오후 3:12" */
function uploadedAt(iso: string): string {
  return new Date(iso).toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
