'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { checkPhoto } from '@/lib/album/files';
import { dayNoForDate, readTaken } from '@/lib/album/taken';
import { albumErrorMessage, albumKey, type AlbumPhoto, type AlbumUploader } from './use-album';

/**
 * 앨범 업로드 큐.
 *
 *  1) /api/album/upload-session → 드라이브 resumable 업로드 URL
 *  2) 그 URL 로 원본을 직접 PUT (XHR — fetch 는 업로드 진행률을 주지 않는다)
 *  3) /api/album/complete → album_photos 등록
 *
 * 원본을 그대로 올린다 (축소 없음). 동시에 3장씩. 실패한 장만 다시 시도할 수 있고,
 * 드라이브엔 올라갔는데 등록만 실패했으면 다시 올리지 않고 등록만 다시 한다.
 */

const CONCURRENCY = 3;

export type UploadStatus = 'queued' | 'uploading' | 'registering' | 'done' | 'failed';

export type UploadItem = {
  key: string;
  file: File;
  dayNo: number;
  /** 읽어 낸 촬영 시각 (ISO). 못 읽었으면 null — 올린 시각으로 등록된다. */
  takenAt: string | null;
  status: UploadStatus;
  /** 0~1. 드라이브로 보낸 바이트 비율. */
  progress: number;
  error: string | null;
  /** 드라이브 업로드까지 끝났으면 채워진다 — 재시도 때 등록만 다시 한다. */
  fileId: string | null;
};

export function useAlbumUpload(tripId: string | null | undefined, me: { id: string } & AlbumUploader) {
  const qc = useQueryClient();
  const [items, setItems] = useState<UploadItem[]>([]);
  const running = useRef(new Set<string>());
  // 완료 행에 붙일 내 프로필 — runOne 의 의존성에 넣으면 프로필이 다시 올 때마다 큐가 흔들린다.
  const meRef = useRef(me);
  useEffect(() => {
    meRef.current = me;
  });

  const patch = useCallback((key: string, next: Partial<UploadItem>) => {
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...next } : it)));
  }, []);

  const runOne = useCallback(
    async (item: UploadItem) => {
      if (!tripId) return;
      running.current.add(item.key);
      try {
        let fileId = item.fileId;
        if (!fileId) {
          patch(item.key, { status: 'uploading', progress: 0, error: null });
          fileId = await sendToDrive(tripId, item, (progress) => patch(item.key, { progress }));
          patch(item.key, { fileId, progress: 1 });
        }
        patch(item.key, { status: 'registering', error: null });
        const res = await fetch('/api/album/complete', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ tripId, dayNo: item.dayNo, fileId, takenAt: item.takenAt }),
        });
        if (!res.ok) throw new Error(await albumErrorMessage(res, '앨범에 등록하지 못했어요'));
        const row = (await res.json()) as Omit<AlbumPhoto, 'uploader'>;
        const { nickname, color, avatar_url } = meRef.current;
        const uploader = { nickname, color, avatar_url };
        qc.setQueryData<AlbumPhoto[]>(albumKey(tripId), (old) =>
          old?.some((p) => p.id === row.id) ? old : [{ ...row, uploader }, ...(old ?? [])],
        );
        patch(item.key, { status: 'done' });
      } catch (e) {
        patch(item.key, {
          status: 'failed',
          error: e instanceof Error ? e.message : '업로드하지 못했어요',
        });
      } finally {
        running.current.delete(item.key);
      }
    },
    [patch, qc, tripId],
  );

  // 대기 중인 것을 동시 CONCURRENCY 장까지 꺼내 돌린다. 하나가 끝날 때마다 items 가 바뀌어 다시 돈다.
  useEffect(() => {
    const free = CONCURRENCY - running.current.size;
    if (free <= 0) return;
    const next = items.filter((it) => it.status === 'queued' && !running.current.has(it.key)).slice(0, free);
    for (const it of next) void runOne(it);
  }, [items, runOne]);

  // 한 묶음이 다 끝나면 서버 기준으로 맞추고 활동 알림도 갱신한다.
  const busy = items.some((it) => it.status === 'queued' || it.status === 'uploading' || it.status === 'registering');
  const hadItems = items.length > 0;
  useEffect(() => {
    if (busy || !hadItems || !tripId) return;
    qc.invalidateQueries({ queryKey: albumKey(tripId) });
    qc.invalidateQueries({ queryKey: ['activity', tripId] });
  }, [busy, hadItems, qc, tripId]);

  /**
   * 고른 파일을 큐에 넣는다. Day 는 고르지 않는다 — 장마다 촬영 시각을 읽어 그 날짜의 Day 로 보낸다.
   * 촬영 시각을 못 읽은 것은 오늘 날짜의 Day 로. 사진·영상이 아닌 것은 바로 실패로 보여 준다.
   */
  const add = useCallback(async (files: FileList | File[], trip: { start_date: string; end_date: string }) => {
    const list = Array.from(files);
    const stamp = Date.now();
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const added: UploadItem[] = await Promise.all(
      list.map(async (file, i) => {
        const check = checkPhoto(file.name, file.type, file.size);
        const taken = check.ok ? await readTaken(file, check.mimeType) : null;
        return {
          key: `${stamp}-${i}-${file.name}`,
          file,
          dayNo: dayNoForDate(trip.start_date, trip.end_date, taken?.localDate ?? today),
          takenAt: taken?.instant ?? null,
          status: check.ok ? 'queued' : 'failed',
          progress: 0,
          error: check.ok ? null : check.reason,
          fileId: null,
        } satisfies UploadItem;
      }),
    );
    setItems((old) => [...old.filter((it) => it.status !== 'done'), ...added]);
  }, []);

  /** 실패한 장만 다시. 사진이 아니라서 실패한 것은 다시 해도 같으니 건너뛴다. */
  const retry = useCallback((key?: string) => {
    setItems((list) =>
      list.map((it) =>
        it.status === 'failed' &&
        (key === undefined || it.key === key) &&
        checkPhoto(it.file.name, it.file.type, it.file.size).ok
          ? { ...it, status: 'queued', error: null }
          : it,
      ),
    );
  }, []);

  const dismiss = useCallback((key: string) => {
    setItems((list) => list.filter((it) => it.key !== key));
  }, []);

  const clearFinished = useCallback(() => {
    setItems((list) => list.filter((it) => it.status !== 'done'));
  }, []);

  return { items, add, retry, dismiss, clearFinished, busy };
}

async function sendToDrive(
  tripId: string,
  item: UploadItem,
  onProgress: (ratio: number) => void,
): Promise<string> {
  const check = checkPhoto(item.file.name, item.file.type, item.file.size);
  if (!check.ok) throw new Error(check.reason);

  const res = await fetch('/api/album/upload-session', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      tripId,
      dayNo: item.dayNo,
      fileName: item.file.name,
      size: item.file.size,
      mimeType: check.mimeType,
    }),
  });
  if (!res.ok) throw new Error(await albumErrorMessage(res, '업로드를 시작하지 못했어요'));
  const { uploadUrl, mimeType } = (await res.json()) as { uploadUrl: string; mimeType: string };

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    // 세션을 만들 때 알린 형식과 같게. 브라우저가 형식을 비워 둔 HEIC 도 이 값으로 간다.
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status !== 200 && xhr.status !== 201) {
        reject(new Error(`드라이브 업로드 실패 (${xhr.status})`));
        return;
      }
      try {
        const id = (JSON.parse(xhr.responseText) as { id?: string }).id;
        if (id) resolve(id);
        else reject(new Error('드라이브 응답에 파일 id 가 없어요'));
      } catch {
        reject(new Error('드라이브 응답을 읽지 못했어요'));
      }
    };
    xhr.onerror = () => reject(new Error('네트워크 오류로 업로드하지 못했어요'));
    xhr.send(item.file);
  });
}
