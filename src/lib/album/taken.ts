/**
 * 촬영 시각 — 올릴 때 Day 를 고르지 않고, 사진·영상이 찍힌 날짜로 자동 분류한다.
 *
 * 읽는 순서: 사진 EXIF(DateTimeOriginal) → 동영상 mvhd(creation_time) → 파일 수정 시각.
 * 아무것도 없으면 null — 부르는 쪽이 "지금" 으로 넣는다 (카톡으로 받은 사진·캡처 등).
 *
 * album_photos 에는 촬영 시각 칸이 따로 없다. 등록할 때 created_at 에 촬영 시각을 넣어
 * 탭 안 정렬과 뷰어 표시에 쓴다 (docs/intent/album-unified-upload.md).
 */

export type Taken = {
  /** 실제 시각 (ISO, UTC). created_at 에 들어간다. */
  instant: string;
  /** 찍은 곳의 달력 날짜 'YYYY-MM-DD' — 어느 Day 인지는 이걸로 정한다. */
  localDate: string;
};

const pad = (n: number) => String(n).padStart(2, '0');

function localDateOf(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 브라우저의 지금 시간대를 '+11:00' 꼴로. EXIF 에 시간대가 없을 때 쓴다. */
function browserOffset(at: Date): string {
  const min = -at.getTimezoneOffset();
  const sign = min < 0 ? '-' : '+';
  const abs = Math.abs(min);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** EXIF 'YYYY:MM:DD HH:MM:SS' (+ 선택 '+11:00') → Taken. 형식이 다르면 null. */
export function takenFromExif(wall: unknown, offset: unknown, fallbackOffset?: string): Taken | null {
  if (typeof wall !== 'string') return null;
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(wall.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  if (y === '0000') return null;
  const localDate = `${y}-${mo}-${d}`;
  const off =
    typeof offset === 'string' && /^[+-]\d{2}:\d{2}$/.test(offset.trim())
      ? offset.trim()
      : (fallbackOffset ?? browserOffset(new Date(+y, +mo - 1, +d, +h, +mi, +s)));
  const at = new Date(`${localDate}T${h}:${mi}:${s}${off}`);
  if (Number.isNaN(at.getTime())) return null;
  return { instant: at.toISOString(), localDate };
}

/** 말이 되는 촬영 시각인가 — 2000년 이후, 내일 이전. */
function plausible(at: Date): boolean {
  const t = at.getTime();
  return Number.isFinite(t) && t > Date.UTC(2000, 0, 1) && t < Date.now() + 86_400_000;
}

/** 브라우저에서 파일의 촬영 시각을 읽는다. 못 읽으면 null. */
export async function readTaken(file: File, mimeType: string): Promise<Taken | null> {
  try {
    if (mimeType.startsWith('image/')) {
      const exifr = (await import('exifr')).default;
      const tags = (await exifr.parse(file, {
        pick: ['DateTimeOriginal', 'OffsetTimeOriginal', 'CreateDate', 'OffsetTimeDigitized'],
        reviveValues: false,
      })) as Record<string, unknown> | undefined;
      const fromExif =
        takenFromExif(tags?.DateTimeOriginal, tags?.OffsetTimeOriginal) ??
        takenFromExif(tags?.CreateDate, tags?.OffsetTimeDigitized);
      if (fromExif && plausible(new Date(fromExif.instant))) return fromExif;
    } else if (mimeType.startsWith('video/')) {
      const v = await videoCreationTime(file);
      if (v && plausible(v.at)) return { instant: v.at.toISOString(), localDate: v.localDate ?? localDateOf(v.at) };
    }
  } catch {
    // 못 읽는 형식 — 아래 수정 시각으로.
  }
  // 카메라 원본은 수정 시각이 곧 촬영 시각이다. 방금 만들어진 파일(= 지금)이면 의미가 없다.
  const modified = new Date(file.lastModified);
  if (plausible(modified) && Date.now() - modified.getTime() > 60_000) {
    return { instant: modified.toISOString(), localDate: localDateOf(modified) };
  }
  return null;
}

/**
 * MP4/MOV 의 촬영 시각. 파일 전체를 읽지 않고 상자 머리만 건너뛰며 moov 를 찾는다.
 *
 * 1) 아이폰 영상: moov 안의 'com.apple.quicktime.creationdate' 값 ("2026-12-29T11:02:20+1100").
 *    아이폰 사진 앱에서 골라 올리면 iOS 가 영상을 새로 내보내는데, 이때 mvhd 의 시각은 "내보낸 시각"
 *    (= 올린 시각) 으로 바뀌고 진짜 촬영 시각은 이 값에만 남는다. 시간대까지 들어 있다.
 * 2) 그 밖(안드로이드 등): mvhd creation_time (1904-01-01 UTC 기준 초). 달력 날짜는 부르는 쪽이 정한다.
 */
export type VideoTaken = { at: Date; localDate: string | null };

async function videoCreationTime(file: File): Promise<VideoTaken | null> {
  return mp4Taken(file.size, async (pos, len) => file.slice(pos, pos + len).arrayBuffer());
}

/** 위와 같되 읽는 방법을 받는다 — 서버는 드라이브에서 구간만 받아 읽는다. */
export async function mp4Taken(
  fileSize: number,
  readBytes: (pos: number, len: number) => Promise<ArrayBuffer>,
): Promise<VideoTaken | null> {
  const read = async (pos: number, len: number) => new DataView(await readBytes(pos, len));

  const findBox = async (start: number, end: number, type: string) => {
    let pos = start;
    for (let i = 0; i < 200 && pos + 8 <= end; i++) {
      const head = await read(pos, 16);
      if (head.byteLength < 8) return null;
      let size = head.getUint32(0);
      const name = String.fromCharCode(head.getUint8(4), head.getUint8(5), head.getUint8(6), head.getUint8(7));
      let headLen = 8;
      if (size === 1) {
        if (head.byteLength < 16) return null;
        size = head.getUint32(8) * 2 ** 32 + head.getUint32(12);
        headLen = 16;
      } else if (size === 0) {
        size = end - pos;
      }
      if (size < headLen) return null;
      if (name === type) return { body: pos + headLen, end: pos + size };
      pos += size;
    }
    return null;
  };

  const moov = await findBox(0, fileSize, 'moov');
  if (!moov) return null;

  // 1) 애플 creationdate — moov 안 어디든 글자로 들어 있다. 작으면 통째로, 크면 앞뒤만 읽는다.
  const WHOLE = 4 * 1024 * 1024;
  const EDGE = 512 * 1024;
  const moovLen = moov.end - moov.body;
  const parts =
    moovLen <= WHOLE
      ? [await readBytes(moov.body, moovLen)]
      : [await readBytes(moov.body, EDGE), await readBytes(moov.end - EDGE, EDGE)];
  for (const part of parts) {
    const apple = appleCreationDate(new Uint8Array(part));
    if (apple) return apple;
  }

  // 2) mvhd
  const mvhd = await findBox(moov.body, moov.end, 'mvhd');
  if (!mvhd) return null;
  const v = await read(mvhd.body, 12);
  if (v.byteLength < 12) return null;
  const secs = v.getUint8(0) === 1 ? v.getUint32(4) * 2 ** 32 + v.getUint32(8) : v.getUint32(4);
  if (!secs) return null;
  return { at: new Date(Date.UTC(1904, 0, 1) + secs * 1000), localDate: null };
}

/** 바이트 안에서 "YYYY-MM-DDTHH:MM:SS+HHMM" 글자를 찾는다 (애플 creationdate 값). */
function appleCreationDate(bytes: Uint8Array): VideoTaken | null {
  const isDigit = (c: number) => c >= 48 && c <= 57;
  for (let i = 0; i + 24 <= bytes.length; i++) {
    // 모양: dddd-dd-ddTdd:dd:dd±dddd — 'T'(84) 가 10번째에 있는 자리만 자세히 본다.
    if (bytes[i + 10] !== 84 || bytes[i + 4] !== 45 || bytes[i + 7] !== 45) continue;
    if (!isDigit(bytes[i]) || bytes[i + 13] !== 58 || bytes[i + 16] !== 58) continue;
    const sign = bytes[i + 19];
    if (sign !== 43 && sign !== 45) continue;
    const text = String.fromCharCode(...bytes.subarray(i, i + 24));
    const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})([+-]\d{2})(\d{2})$/.exec(text);
    if (!m) continue;
    const at = new Date(`${m[1]}T${m[2]}${m[3]}:${m[4]}`);
    if (!Number.isNaN(at.getTime())) return { at, localDate: m[1] };
  }
  return null;
}

/** 'YYYY-MM-DD' 가 여행의 몇 번째 Day 인가. 여행 전이면 0, 끝난 뒤면 마지막 Day 로 붙인다. */
export function dayNoForDate(startDate: string, endDate: string, localDate: string): number {
  const utc = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  const last = Math.round((utc(endDate) - utc(startDate)) / 86_400_000);
  const n = Math.round((utc(localDate) - utc(startDate)) / 86_400_000);
  return Math.min(Math.max(n, 0), Math.max(last, 0));
}

/** 서버에서 받은 takenAt 검증 — ISO 시각이고 말이 되는 범위일 때만 돌려준다. */
export function parseTakenAt(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 40) return null;
  const at = new Date(value);
  return plausible(at) ? at.toISOString() : null;
}
