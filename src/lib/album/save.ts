/**
 * 사진·동영상을 휴대폰 사진 앱(앨범) 에 저장 — 기기의 공유 시트를 바로 띄운다.
 *
 * 웹 페이지가 사진 앱에 직접 쓰는 방법은 없다. 가장 짧은 길이 Web Share(files) 다:
 * 공유 시트가 뜨고 거기서 [이미지 저장] 한 번이면 사진 앱에 들어간다. 여러 장도 한 번에 된다.
 * (전에는 다운로드 → 미리보기 → 더 보기 → 공유 → 저장 순서였다.)
 *
 * 공유 시트는 사용자가 누른 직후에만 띄울 수 있다. 원본을 받는 데 시간이 걸려 그 사이
 * 허용 시간이 지나면 'blocked' 를 돌려준다 — 부르는 쪽이 받아 둔 파일로 한 번 더 누르게 한다.
 */
import { albumDownloadUrl } from '@/lib/hooks/use-album';

export type SaveItem = {
  id: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
};

/** 한 번에 메모리에 올려 공유할 수 있는 합계. 이보다 크면 일반 다운로드로 돌린다. */
export const MAX_SHARE_BYTES = 400 * 1024 * 1024;
export const MAX_SHARE_COUNT = 50;

export function totalBytes(items: SaveItem[]): number {
  return items.reduce((sum, it) => sum + (it.size_bytes ?? 0), 0);
}

/** 이 기기·브라우저가 파일 공유를 지원하는가 (아이폰 사파리·안드로이드 크롬은 지원, 데스크톱은 대개 아님). */
export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] });
  } catch {
    return false;
  }
}

/** 원본을 받아 File 로. 3개씩 나눠 받는다. */
export async function fetchAlbumFiles(
  items: SaveItem[],
  onProgress?: (done: number) => void,
): Promise<File[]> {
  const files = new Array<File>(items.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    for (let i = next++; i < items.length; i = next++) {
      const it = items[i];
      const res = await fetch(albumDownloadUrl(it.id));
      if (!res.ok) throw new Error('원본을 받지 못했어요');
      const blob = await res.blob();
      files[i] = new File([blob], it.file_name, {
        type: it.mime_type || blob.type || 'application/octet-stream',
      });
      done += 1;
      onProgress?.(done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
  return files;
}

export type ShareResult = 'shared' | 'cancelled' | 'blocked' | 'unsupported';

export async function shareFiles(files: File[]): Promise<ShareResult> {
  try {
    if (!navigator.canShare?.({ files })) return 'unsupported';
    await navigator.share({ files });
    return 'shared';
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'AbortError') return 'cancelled';
    if (name === 'NotAllowedError') return 'blocked';
    return 'unsupported';
  }
}

/** 공유를 못 쓰는 기기·너무 큰 파일 — 예전처럼 파일로 내려받는다. */
export function downloadDirect(item: SaveItem): void {
  const a = document.createElement('a');
  a.href = albumDownloadUrl(item.id);
  a.download = item.file_name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
