/**
 * 앨범 업로드 파일 규칙 — 클라이언트(선택 직후)와 서버(세션 생성 시) 가 같은 판정을 쓴다.
 *
 * 사진과 동영상을 받는다. 원본을 그대로 소유자 드라이브에 올린다 (변환·축소 없음).
 * 동영상은 용량이 커서 한도를 따로 둔다.
 *
 * 브라우저가 MIME 을 비워 주는 경우가 있다 (데스크톱 크롬에서 .heic 등). 그때는 확장자로
 * 추론한다. 아이폰 원본(HEIC/HEIF) 을 변환 없이 그대로 받는다.
 */

/**
 * <input accept>. image/* 만 주면 iOS 사파리가 HEIC 를 JPEG 로 바꿔서 넘긴다 —
 * image/heic·image/heif 를 함께 적어야 원본 그대로 온다.
 */
export const ALBUM_ACCEPT = 'image/*,image/heic,image/heif,video/*';

/** 아이폰 ProRAW(DNG) 도 50~80MB 라 넉넉히. 드라이브 단일 파일 한도보다 한참 작다. */
export const MAX_PHOTO_BYTES = 200 * 1024 * 1024;

/** 아이폰 4K 영상 몇 분 분량. 한 번에 PUT 하므로 너무 크면 모바일 망에서 끊긴다. */
export const MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024;

const EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  dng: 'image/x-adobe-dng',
  mov: 'video/quicktime',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
};

export type PhotoCheck = { ok: true; mimeType: string } | { ok: false; reason: string };

export function isVideoMime(mimeType: string | null | undefined): boolean {
  return !!mimeType && mimeType.toLowerCase().startsWith('video/');
}

export function checkPhoto(name: string, type: string, size: number): PhotoCheck {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const mimeType = type.trim().toLowerCase() || EXT_MIME[ext] || '';

  const video = mimeType.startsWith('video/');
  if (!video && !mimeType.startsWith('image/')) {
    return { ok: false, reason: '사진·동영상 파일만 올릴 수 있어요' };
  }
  if (!Number.isFinite(size) || size <= 0) return { ok: false, reason: '빈 파일이에요' };
  if (video && size > MAX_VIDEO_BYTES) return { ok: false, reason: '2GB 가 넘는 동영상은 올릴 수 없어요' };
  if (!video && size > MAX_PHOTO_BYTES) return { ok: false, reason: '200MB 가 넘는 파일은 올릴 수 없어요' };
  return { ok: true, mimeType };
}
