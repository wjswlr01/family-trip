import 'server-only';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createFolder, trashFile } from './client';

/**
 * 소유자 드라이브의 앨범 폴더:  {여행 제목}/Day 0 (12.23) … Day 9 (01.01)
 *
 * 처음 필요할 때 만들고 album_folders 에 id 를 남겨 재사용한다. album_folders 는
 * 서버(service_role) 만 쓰는 표라 admin 클라이언트로 다룬다.
 *
 * 사진 12장을 한꺼번에 고르면 업로드 세션 요청 12건이 동시에 같은 Day 폴더를 찾는다.
 *  - 같은 프로세스: 진행 중인 생성을 키로 공유한다.
 *  - 프로세스 간: 부분 유니크 인덱스가 두 번째 insert 를 막는다. 진 쪽은 자기가 만든
 *    드라이브 폴더를 휴지통에 넣고 이긴 쪽 id 를 쓴다.
 */

type Trip = { id: string; title: string; start_date: string };

const inflight = new Map<string, Promise<string>>();

export async function ensureDayFolder(trip: Trip, dayNo: number): Promise<string> {
  const rootId = await ensure(trip.id, null, () => createFolder(trip.title));
  return ensure(trip.id, dayNo, () => createFolder(dayFolderName(trip.start_date, dayNo), rootId));
}

/** "Day 0 (12.23)" — Day 0 = 출국일(start_date). 드라이브에서 이름순 정렬이 Day 순서가 되게 0 채움. */
export function dayFolderName(startDate: string, dayNo: number): string {
  const [y, m, d] = startDate.split('-').map(Number);
  const date = new Date(y!, (m ?? 1) - 1, (d ?? 1) + dayNo);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `Day ${dayNo} (${mm}.${dd})`;
}

function ensure(tripId: string, dayNo: number | null, create: () => Promise<string>): Promise<string> {
  const key = `${tripId}:${dayNo ?? 'root'}`;
  let job = inflight.get(key);
  if (!job) {
    job = findOrCreate(tripId, dayNo, create).finally(() => inflight.delete(key));
    inflight.set(key, job);
  }
  return job;
}

async function findOrCreate(
  tripId: string,
  dayNo: number | null,
  create: () => Promise<string>,
): Promise<string> {
  const existing = await find(tripId, dayNo);
  if (existing) return existing;

  const folderId = await create();
  const { error } = await createSupabaseAdminClient()
    .from('album_folders')
    .insert({ trip_id: tripId, day_no: dayNo, drive_folder_id: folderId });
  if (!error) return folderId;

  // 23505 = 다른 인스턴스가 먼저 등록했다.
  if (error.code === '23505') {
    const winner = await find(tripId, dayNo);
    if (winner) {
      await trashFile(folderId).catch(() => {});
      return winner;
    }
  }
  throw new Error(`album folder save failed: ${error.message}`);
}

async function find(tripId: string, dayNo: number | null): Promise<string | null> {
  let q = createSupabaseAdminClient()
    .from('album_folders')
    .select('drive_folder_id')
    .eq('trip_id', tripId);
  q = dayNo === null ? q.is('day_no', null) : q.eq('day_no', dayNo);
  const { data, error } = await q.maybeSingle();
  if (error) throw new Error(`album folder lookup failed: ${error.message}`);
  return (data?.drive_folder_id as string | undefined) ?? null;
}
