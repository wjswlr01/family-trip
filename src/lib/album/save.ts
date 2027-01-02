/**
 * 사진·동영상을 휴대폰 사진 앱(앨범) 에 저장 — 기기마다 가장 짧은 길이 다르다.
 *
 * - 아이폰·아이패드: 내려받은 파일은 [파일] 앱으로 가고 사진 앱에는 안 들어간다. 그래서
 *   Web Share(files) 로 공유 시트를 띄운다. 거기 있는 [이미지 저장] 한 번이면 사진 앱에 들어간다.
 * - 안드로이드: 공유 시트에 [이미지 저장] 이 없다 (카카오톡 등으로 보내기만 된다). 대신 내려받은
 *   사진·영상이 갤러리의 'Download' 앨범에 바로 나타난다. 그래서 그냥 내려받는다.
 * - 컴퓨터: 내려받는다.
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

export function isAndroid(): boolean {
  return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
}

/** 아이폰·아이패드. 아이패드 사파리는 UA 가 맥과 같아서 터치 지원 여부로 가른다. */
function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return true;
  return /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
}

/**
 * 저장에 공유 시트를 쓸 기기인가 — 아이폰·아이패드만. 안드로이드와 맥도 파일 공유 자체는
 * 지원하지만 공유 시트에 "사진 앱에 저장" 이 없어서, 지원 여부만 보고 고르면 저장할 길이 없어진다.
 */
export function savesViaShareSheet(): boolean {
  if (!isIos() || typeof navigator.share !== 'function') return false;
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

/** 안드로이드·컴퓨터·너무 큰 파일 — 파일로 바로 내려받는다. */
export function downloadDirect(item: SaveItem): void {
  const a = document.createElement('a');
  a.href = albumDownloadUrl(item.id);
  a.download = item.file_name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** 여러 개를 차례로 내려받기 시작한다. 한꺼번에 시작하면 브라우저가 일부를 버려서 간격을 둔다. */
export async function downloadAll(items: SaveItem[], onProgress?: (started: number) => void): Promise<void> {
  for (let i = 0; i < items.length; i++) {
    downloadDirect(items[i]);
    onProgress?.(i + 1);
    if (i < items.length - 1) await new Promise((r) => setTimeout(r, 700));
  }
}

/** 내려받은 것이 어디로 갔는지 — 안드로이드는 알림만 잠깐 뜨고 지나가서 찾지 못하기 쉽다. */
export function downloadedNote(count: number): string {
  const n = count > 1 ? `${count}개를 ` : '';
  if (isAndroid()) return `${n}갤러리에 저장하고 있어요. 갤러리 → 앨범 → 'Download' 에서 볼 수 있어요.`;
  // 아이폰은 너무 커서 공유 시트를 못 쓰는 영상만 여기로 온다.
  if (isIos()) return `${n}[파일] 앱의 다운로드 폴더에 저장하고 있어요.`;
  return `${n}다운로드 폴더에 저장하고 있어요.`;
}
