/** 번역 화면의 브라우저 쪽 도우미. 서버 키를 만지지 않는다. */

/** 긴 변 상한. Vision TEXT_DETECTION 은 메뉴판·표지판이면 이 정도로 충분히 읽는다. */
const MAX_EDGE = 1600;

export type PreparedImage = { file: File; width: number; height: number };

/**
 * 보낼 사진을 만든다. 두 가지를 동시에 해결한다.
 *
 * 1) 크기 — 요청 본문이 서버·플랫폼 상한을 넘으면 JSON 아닌 응답이 돌아와 파싱에서 죽는다.
 *    아이폰 원본은 2~5MB 라 상한에 쉽게 닿으므로 긴 변을 줄인다.
 * 2) 좌표 기준 — 오버레이는 Vision 이 준 픽셀 좌표를 그 사진 크기로 나눠 쓴다. 그래서
 *    화면에 띄우는 사진은 반드시 여기서 만든 파일이어야 한다. 원본을 띄우면 EXIF 회전이
 *    걸린 사진에서 글자 자리가 어긋난다 (Vision 은 회전 전 픽셀을 본다).
 *
 * 그래서 줄일 필요가 없어도 캔버스를 한 번 거친다. 실패하면 원본과 그 크기를 돌려준다.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  try {
    // EXIF 회전을 반영해야 눕혀 찍은 사진의 글자가 세로로 서지 않는다.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { file, width: bitmap.width, height: bitmap.height };
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', 0.85);
    });
    if (!blob) return { file, width, height };

    return { file: new File([blob], 'photo.jpg', { type: 'image/jpeg' }), width, height };
  } catch {
    return { file, ...(await readSize(file)) };
  }
}

/** 캔버스를 못 쓰는 브라우저용. 좌표를 퍼센트로 바꾸려면 크기는 반드시 있어야 한다. */
function readSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('사진을 읽지 못했어요'));
    };
    img.src = url;
  });
}

/** 상태 코드만 보고 만드는 안내문. 서버가 본문을 못 보낸 경우의 마지막 방어선. */
function statusMessage(status: number, fallback: string): string {
  if (status === 401) return '다시 로그인해 주세요';
  if (status === 413) return '사진이 너무 커요. 조금 더 가까이서 다시 찍어 보세요';
  if (status === 503) return '번역 기능이 아직 준비되지 않았어요';
  return `${fallback} (오류 ${status})`;
}

/**
 * 응답을 읽어 성공이면 값을, 실패면 throw 한다.
 *
 * res.json() 을 먼저 부르면 본문 없는 500 에서 "Unexpected end of JSON input" 이 튀어나와
 * 사용자에게 아무 설명도 못 준다. 그래서 text() 로 받고 파싱은 실패해도 되는 일로 다룬다.
 */
export async function readJson<T>(res: Response, fallback: string): Promise<T> {
  const raw = await res.text().catch(() => '');

  let parsed: unknown = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }

  const body = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<
    string,
    unknown
  >;

  if (!res.ok) {
    const msg = typeof body.error === 'string' ? body.error : null;
    throw new Error(msg ?? statusMessage(res.status, fallback));
  }
  if (parsed === null) throw new Error(fallback);

  return parsed as T;
}
