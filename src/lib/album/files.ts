/**
 * 앨범 업로드 파일 규칙 — 클라이언트(선택 직후)와 서버(세션 생성 시) 가 같은 판정을 쓴다.
 *
 * 사진만 받는다. 동영상은 용량이 커 가족 드라이브를 금방 채우고, 썸네일·뷰어도 사진
 * 기준이라 양쪽에서 모두 거절한다.
 *
 * 브라우저가 MIME 을 비워 주는 경우가 있다 (데스크톱 크롬에서 .heic 등). 그때는 확장자로
 * 추론한다. 아이폰 원본(HEIC/HEIF) 을 변환 없이 그대로 받는다.
 */

/**
 * <input accept>. image/* 만 주면 iOS 사파리가 HEIC 를 JPEG 로 바꿔서 넘긴다 —
 * image/heic·image/heif 를 함께 적어야 원본 그대로 온다.
 */
export const ALBUM_ACCEPT = 'image/*,image/heic,image/heif';

/** 아이폰 ProRAW(DNG) 도 50~80MB 라 넉넉히. 드라이브 단일 파일 한도보다 한참 작다. */
export const MAX_PHOTO_BYTES = 200 * 1024 * 1024;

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
  // 형식이 비어 와도 동영상이면 "동영상은 안 돼요" 로 정확히 알려 주려고 넣어 둔다.
  mov: 'video/quicktime',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
};

export type PhotoCheck = { ok: true; mimeType: string } | { ok: false; reason: string };

export function checkPhoto(name: string, type: string, size: number): PhotoCheck {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const mimeType = type.trim().toLowerCase() || EXT_MIME[ext] || '';

  if (mimeType.startsWith('video/')) return { ok: false, reason: '동영상은 올릴 수 없어요' };
  if (!mimeType.startsWith('image/')) return { ok: false, reason: '사진 파일만 올릴 수 있어요' };
  if (!Number.isFinite(size) || size <= 0) return { ok: false, reason: '빈 파일이에요' };
  if (size > MAX_PHOTO_BYTES) return { ok: false, reason: '200MB 가 넘는 파일은 올릴 수 없어요' };
  return { ok: true, mimeType };
}
